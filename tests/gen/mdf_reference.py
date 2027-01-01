#!/usr/bin/env python3
"""asammdf で MDF を読み、参照値（信号名・単位・説明・ECU・サンプル数・時刻・値・無効サンプル）を JSON に書く。
VehBusLens の MDF 読み込み（tests/cases/mdf*.js）は、この値と比べる。

    python3 tests/gen/mdf_reference.py        # tests/fixtures/*.dat|*.mf4 → tests/fixtures/ref/*.json

group はファイルの中の順番（データグループ → チャンネルグループの順に数えた番号。asammdf の group と同じ）、
index はチャンネルグループの中のチャンネルの順番（マスターも数える）。
"""
import glob, json, math, os, sys
import numpy as np
from asammdf import MDF, set_global_option

set_global_option('ignore_invalidation_bits', False)  # 無効サンプルを参照に残す

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fixtures')
OUT = os.path.join(HERE, 'ref')


def num(x):
    x = float(x)
    if math.isnan(x):
        return None
    return float(f'{x:.15g}')


def vals(a):
    if a.dtype.kind in 'SU':
        return [v.decode('utf-8', 'replace') if isinstance(v, bytes) else str(v) for v in a.tolist()]
    if a.dtype.kind == 'O':
        return [v.decode('utf-8', 'replace') if isinstance(v, bytes) else (num(v) if isinstance(v, (int, float, np.number)) else str(v)) for v in a.tolist()]
    if a.dtype.kind in 'iu':
        return [int(v) for v in a.tolist()]
    return [num(v) for v in a.tolist()]


def raw_invalid(path, grp, ch):
    """並び替え済み・非圧縮のグループについて、レコードの後ろの無効ビットを直接読む"""
    cg = grp.channel_group
    rs = cg.samples_byte_nr + cg.invalidation_bytes_nr
    data = b''
    with open(path, 'rb') as f:
        for b in grp.data_blocks:
            if b.block_type != 0:
                return []
            f.seek(b.address)
            data += f.read(b.original_size)
    a = np.frombuffer(data[:len(data) // rs * rs], np.uint8).reshape(-1, rs)
    pos = ch.pos_invalidation_bit
    bits = (a[:, cg.samples_byte_nr + pos // 8] >> (pos % 8)) & 1
    return [int(i) for i in np.flatnonzero(bits)]


def dump(path):
    out = {'file': os.path.basename(path), 'channels': [], 'events': []}
    with MDF(path) as m:
        out['version'] = m.version
        for gi, grp in enumerate(m.groups):
            cg = grp.channel_group
            for ci, ch in enumerate(grp.channels):
                if getattr(ch, 'channel_type', 0) in (2, 3) or (m.version < '4.00' and ch.channel_type == 1):
                    continue  # マスター（時刻など）
                try:
                    s = m.get(group=gi, index=ci, raw=False, ignore_invalidation_bits=True)
                    r = m.get(group=gi, index=ci, raw=True, ignore_invalidation_bits=False)
                except Exception as e:  # asammdf が読めない信号は参照に入れない
                    out['channels'].append({'group': gi, 'index': ci, 'name': ch.name, 'error': str(e)})
                    continue
                src = s.source.name if s.source else ''
                inv = []
                if r.invalidation_bits is not None:
                    inv = [int(i) for i in np.flatnonzero(np.asarray(r.invalidation_bits))]
                elif m.version >= '4.00' and (ch.flags & 2) and cg.invalidation_bytes_nr:
                    inv = raw_invalid(path, grp, ch)  # asammdf 8.8 が無効ビットを返さないときは、レコードから直接読む
                ent = {'group': gi, 'index': ci, 'name': ch.name, 'unit': s.unit, 'comment': s.comment, 'source': src,
                       'acq': str(getattr(cg, 'acq_name', '') or ''), 'n': int(len(s.timestamps)),
                       't': [num(v) for v in s.timestamps.tolist()], 'phys': vals(s.samples), 'raw': vals(np.asarray(r.samples)), 'invalid': inv}
                if m.version >= '4.00':
                    ent['master'] = {0: 'none', 1: 'time', 2: 'angle', 3: 'distance', 4: 'index'}.get(grp.channels[0].sync_type if grp.channels else 1, '?')
                    for c0 in grp.channels:
                        if c0.channel_type in (2, 3):
                            ent['master'] = {0: 'none', 1: 'time', 2: 'angle', 3: 'distance', 4: 'index'}.get(c0.sync_type, '?')
                out['channels'].append(ent)
        if m.version >= '4.00':
            for ev in getattr(m, 'events', []) or []:
                out['events'].append({'name': ev.name, 'comment': ev.comment, 't': num(ev.value), 'type': int(ev.event_type)})
    return out


def main(files):
    os.makedirs(OUT, exist_ok=True)
    for p in files:
        try:
            d = dump(p)
        except Exception as e:
            print(f'{os.path.basename(p):32s} asammdf cannot read: {e}')
            continue
        name = os.path.relpath(p, HERE).replace(os.sep, '_')
        with open(os.path.join(OUT, os.path.splitext(name)[0] + '.json'), 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{name:32s} {len(d["channels"]):3d} channels, {sum(c.get("n", 0) for c in d["channels"]):7,d} samples, {len(d["events"])} events')


if __name__ == '__main__':
    fs = sys.argv[1:] or sorted(glob.glob(os.path.join(HERE, '*.dat')) + glob.glob(os.path.join(HERE, '*.mf4')) + glob.glob(os.path.join(HERE, 'versions', '*')))
    # special_* は mdf_special.py が期待値を書く（asammdf が読めない・止まるものを含む）
    main([f for f in fs if 'corrupted' not in f and 'not_mdf' not in f and 'special_' not in os.path.basename(f)])
