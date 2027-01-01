#!/usr/bin/env python3
"""読み込みの速さを測るための大きな MDF を作る（合成データ。リポジトリには入れない）。

    python3 tests/gen/mdf_perf.py --mb 100 --signals 1000                 # tests/fixtures/perf/perf_100mb.mf4
    python3 tests/gen/mdf_perf.py --mb 900 --signals 1000 --format dat    # MDF 3.30
    python3 tests/gen/mdf_perf.py --mb 500 --deflate                      # DZ（転置 Deflate）に入れる

INCA の計測に似せて、ラスタ（1 ms / 5 ms / 10 ms / 100 ms / 1000 ms）ごとにチャンネルグループを分け、
信号の 6 割を int16（線形変換）、3 割を float32、1 割を 1 bit（値→文字）にする。
データは 4 MiB ずつの DT（または DZ）に分けて DL でつなぐ（INCA が書くファイルと同じ作り）。
書き出しは少しずつ行うので、大きなファイルでもメモリは少ししか使わない。
"""
import argparse, math, os, struct, zlib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'fixtures', 'perf')
RASTERS = [(0.001, 0.02), (0.005, 0.10), (0.010, 0.48), (0.100, 0.30), (1.000, 0.10)]  # (周期, 信号の割合)
ECUS = ['ECM', 'MCU', 'BMS', 'VCU', 'TCU', 'ESP', 'EPS', 'OBC']
CHUNK = 4 << 20


def pad8(b):
    return b + b'\0' * (-len(b) % 8)


class W4:
    """MDF4 のブロックを後ろへ書き足していく"""
    def __init__(self, f):
        self.f = f

    def pos(self):
        return self.f.tell()

    def blk(self, kind, links, data=b''):
        a = self.pos()
        n = 24 + 8 * len(links) + len(data)
        self.f.write(pad8(kind.encode() + b'\0' * 4 + struct.pack('<QQ', n, len(links)) + b''.join(struct.pack('<Q', l) for l in links) + data))
        return a

    def tx(self, s):
        return self.blk('##TX', [], s.encode('utf-8') + b'\0')


def plan(nsig):
    groups, k = [], 0
    for gi, (step, share) in enumerate(RASTERS):
        n = max(1, round(nsig * share)) if gi < len(RASTERS) - 1 else nsig - k
        for j in range(0, n, 250):  # 1 グループは 250 信号まで
            m = min(250, n - j)
            groups.append({'step': step, 'ecu': ECUS[len(groups) % len(ECUS)], 'sig': list(range(k + j, k + j + m))})
        k += n
    for g in groups:
        kinds = []
        for s in g['sig']:
            r = (s * 7919) % 10
            kinds.append('i16' if r < 6 else 'f32' if r < 9 else 'bit')
        g['kinds'] = kinds
        g['size'] = 8 + sum(2 if t == 'i16' else 4 if t == 'f32' else 0 for t in kinds) + (len([t for t in kinds if t == 'bit']) + 7) // 8
    return groups


def duration_for(groups, mb):
    per_s = sum(g['size'] / g['step'] for g in groups)
    return mb * 1e6 / per_s


def records(g, i0, i1, dur_rows):
    """i0..i1 行目のレコードを numpy で作る"""
    n = i1 - i0
    idx = np.arange(i0, i1, dtype=np.float64)
    t = idx * g['step']
    cols = [t.astype('<f8').view(np.uint8).reshape(n, 8)]
    bits = []
    for s, kind in zip(g['sig'], g['kinds']):
        ph = (s % 97) * 0.1
        if kind == 'i16':
            v = (np.sin(t * (0.2 + (s % 13) * 0.05) + ph) * 12000 + (s % 50) * 100).astype('<i2')
            cols.append(v.view(np.uint8).reshape(n, 2))
        elif kind == 'f32':
            v = (np.cos(t * (0.1 + (s % 7) * 0.03) + ph) * 50 + s).astype('<f4')
            cols.append(v.view(np.uint8).reshape(n, 4))
        else:
            bits.append(((t * (0.5 + (s % 5) * 0.1) + ph).astype(np.int64) & 1).astype(np.uint8))
    if bits:
        nb = (len(bits) + 7) // 8
        by = np.zeros((n, nb), np.uint8)
        for j, b in enumerate(bits):
            by[:, j // 8] |= (b << (j % 8)).astype(np.uint8)
        cols.append(by)
    return np.ascontiguousarray(np.concatenate(cols, axis=1)).tobytes()


def write_mf4(path, groups, dur, deflate):
    with open(path, 'wb') as f:
        w = W4(f)
        f.write(b'MDF     4.10    VBLperf ' + b'\0' * 4 + struct.pack('<H', 410) + b'\0' * 34)
        hd = w.blk('##HD', [0] * 6, struct.pack('<QhhBBBBdd', 1798707600_000_000_000, 540, 0, 2, 0, 0, 0, 0.0, 0.0))
        info = []
        for g in groups:
            rows = int(dur / g['step'])
            per = max(1, CHUNK // g['size'])
            blocks = []
            for i0 in range(0, rows, per):
                data = records(g, i0, min(rows, i0 + per), rows)
                if deflate:
                    cols = g['size']
                    nr = len(data) // cols
                    tr = np.frombuffer(data, np.uint8).reshape(nr, cols).T.tobytes()
                    comp = zlib.compress(tr, 1)
                    blocks.append(w.blk('##DZ', [], b'DT' + struct.pack('<BxIQQ', 1, cols, len(data), len(comp)) + comp))
                else:
                    blocks.append(w.blk('##DT', [], data))
            dl = w.blk('##DL', [0] + blocks, struct.pack('<B3xIQ', 1, len(blocks), per * g['size'])) if len(blocks) > 1 else (blocks[0] if blocks else 0)
            info.append((g, rows, dl))
        dgs = []
        for gi, (g, rows, dl) in enumerate(info):
            si = w.blk('##SI', [w.tx(g['ecu']), w.tx('ETK'), 0], struct.pack('<BBB5x', 1, 0, 0))
            acq = w.tx(f"{g['ecu']} {round(g['step'] * 1000)}ms")
            cns = []
            off, bit = 8, 0
            nbits = len([k for k in g['kinds'] if k == 'bit'])
            bit_base = g['size'] - (nbits + 7) // 8
            unit = w.tx('unit')
            cc_i16 = w.blk('##CC', [0, 0, 0, 0], struct.pack('<BBHHHdd', 1, 0, 0, 0, 2, 0, 0) + struct.pack('<dd', 0, 0.01))
            cc_bit = w.blk('##CC', [0, 0, 0, 0, w.tx('OFF'), w.tx('ON'), 0], struct.pack('<BBHHHdd', 7, 0, 0, 3, 2, 0, 0) + struct.pack('<dd', 0, 1))
            for s, kind in zip(g['sig'], g['kinds']):
                name = w.tx(f'Sig{s:04d}_{g["ecu"]}')
                if kind == 'i16':
                    fields = (0, 0, 2, 0, off, 16); cc = cc_i16; off += 2  # 2: 符号付き LE
                elif kind == 'f32':
                    fields = (0, 0, 4, 0, off, 32); cc = 0; off += 4
                else:
                    fields = (0, 0, 0, bit % 8, bit_base + bit // 8, 1); cc = cc_bit; bit += 1
                cns.append((name, cc, fields, unit if kind == 'i16' else 0))
            nxt = 0
            for name, cc, (ct, sync, dt, bo, by, nb), un in reversed(cns):
                nxt = w.blk('##CN', [nxt, 0, name, si, cc, 0, un, 0], struct.pack('<BBBBIIIIBBHdddddd', ct, sync, dt, bo, by, nb, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0))
            tcn = w.blk('##CN', [nxt, 0, w.tx('time'), 0, 0, 0, w.tx('s'), 0], struct.pack('<BBBBIIIIBBHdddddd', 2, 1, 4, 0, 0, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0))
            cg = w.blk('##CG', [0, tcn, acq, si, 0, 0], struct.pack('<QQHH4xII', 0, rows, 0, 0, g['size'], 0))
            dgs.append((cg, dl))
        nxt = 0
        for cg, dl in reversed(dgs):
            nxt = w.blk('##DG', [nxt, cg, dl, 0], struct.pack('<B7x', 0))
        f.seek(hd + 24)
        f.write(struct.pack('<Q', nxt))


def s_(txt, n):
    b = txt.encode('latin-1')[:n]
    return b + b'\0' * (n - len(b))


def write_dat(path, groups, dur):
    with open(path, 'wb') as f:
        def blk(kind, tail):
            a = f.tell(); f.write(kind.encode() + struct.pack('<H', 4 + len(tail)) + tail); return a
        def tx(t):
            return blk('TX', t.encode('latin-1') + b'\0')
        f.write(b'MDF     3.30    VBLperf ' + struct.pack('<HHHH', 0, 0, 330, 0) + b'\0' * 32)
        hd = blk('HD', struct.pack('<IIIH', 0, 0, 0, len(groups)) + s_('01:01:2027', 10) + s_('09:00:00', 8) + s_('VehBusLens', 32) + s_('perf', 32) + s_('mdf', 32) + s_('perf', 32)
                 + struct.pack('<QhH', 1798707600_000_000_000, 9, 0) + s_('Local PC Reference Time', 32))
        dgs = []
        for g in groups:
            rows = int(dur / g['step'])
            per = max(1, CHUNK // g['size'])
            data_at = f.tell()
            for i0 in range(0, rows, per):
                f.write(records(g, i0, min(rows, i0 + per), rows))
            ce = blk('CE', struct.pack('<HHI', 2, 1, 0) + s_(g['ecu'] + ' via ETK', 80) + s_(g['ecu'], 32))
            cc_lin = blk('CC', struct.pack('<Hdd', 0, 0, 0) + s_('unit', 20) + struct.pack('<HH', 0, 2) + struct.pack('<dd', 0, 0.01))
            cc_txt = blk('CC', struct.pack('<Hdd', 0, 0, 0) + s_('', 20) + struct.pack('<HH', 11, 2) + struct.pack('<d', 0) + s_('OFF', 32) + struct.pack('<d', 1) + s_('ON', 32))
            cc_t = blk('CC', struct.pack('<Hdd', 0, 0, 0) + s_('s', 20) + struct.pack('<HH', 0, 2) + struct.pack('<dd', 0, 1))
            nbits = len([k for k in g['kinds'] if k == 'bit'])
            bit_base = g['size'] - (nbits + 7) // 8
            cns, off, bit = [], 8, 0
            for s, kind in zip(g['sig'], g['kinds']):
                if kind == 'i16':
                    cns.append((f'Sig{s:04d}_{g["ecu"]}', cc_lin, off * 8, 16, 1)); off += 2
                elif kind == 'f32':
                    cns.append((f'Sig{s:04d}_{g["ecu"]}', 0, off * 8, 32, 2)); off += 4
                else:
                    cns.append((f'Sig{s:04d}_{g["ecu"]}', cc_txt, bit_base * 8 + bit, 1, 0)); bit += 1
            nxt = 0
            for name, cc, bitpos, nb, dt in reversed(cns):
                nxt = blk('CN', struct.pack('<IIIIIH', nxt, cc, ce, 0, 0, 0) + s_(name, 32) + s_(name, 128)
                          + struct.pack('<HHHHdddIIH', bitpos % 65536, nb, dt, 0, 0, 0, 0, 0, 0, 0))
            tcn = blk('CN', struct.pack('<IIIIIH', nxt, cc_t, 0, 0, 0, 1) + s_('time', 32) + s_('', 128) + struct.pack('<HHHHdddIIH', 0, 64, 3, 0, 0, 0, 0, 0, 0, 0))
            cg = blk('CG', struct.pack('<IIIHHHII', 0, tcn, tx(f"{g['ecu']} {round(g['step'] * 1000)}ms"), 0, len(cns) + 1, g['size'], rows, 0))
            dgs.append((cg, data_at))
        nxt = 0
        for cg, data_at in reversed(dgs):
            nxt = blk('DG', struct.pack('<IIIIHHI', nxt, cg, 0, data_at, 1, 0, 0))
        f.seek(hd + 4)
        f.write(struct.pack('<I', nxt))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--mb', type=float, default=100, help='おおよその大きさ（MB）')
    ap.add_argument('--signals', type=int, default=1000)
    ap.add_argument('--format', choices=['mf4', 'dat'], default='mf4')
    ap.add_argument('--deflate', action='store_true', help='MF4 のデータを転置 Deflate で圧縮する')
    ap.add_argument('--out', default=None, help='書き出すファイル（既定: tests/fixtures/perf/perf_<MB>mb.<format>）')
    a = ap.parse_args()
    groups = plan(a.signals)
    dur = duration_for(groups, a.mb)
    if a.format == 'dat':
        # MDF3 の bit 位置は 16 bit（8 KB のレコードまで）。大きいレコードは分ける
        for g in groups:
            assert g['size'] < 8192, 'record too large for MDF3'
    os.makedirs(OUT, exist_ok=True)
    path = a.out or os.path.join(OUT, f'perf_{int(a.mb)}mb{"_dz" if a.deflate else ""}.{a.format}')
    if a.format == 'mf4':
        write_mf4(path, groups, dur, a.deflate)
    else:
        write_dat(path, groups, dur)
    print(f'{path}: {os.path.getsize(path) / 1e6:,.1f} MB, {a.signals} signals in {len(groups)} groups, {dur:,.1f} s')


if __name__ == '__main__':
    main()
