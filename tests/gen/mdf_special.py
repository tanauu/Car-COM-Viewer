#!/usr/bin/env python3
"""asammdf が書かない作りの MDF を、ここで直接バイトから組み立てる（期待値も一緒に書く）。

    python3 tests/gen/mdf_special.py     # tests/fixtures/special_*.dat|mf4 と tests/fixtures/ref/special_*.json

  special_mdf3_unsorted.dat   MDF 3.30。1 つのデータグループに 2 つのチャンネルグループ（レコード ID 付きで交互に並ぶ）。
                              長い名前（TX）、INCA 風の名前（信号\\デバイス:1）、CE（ECU 情報・Vector CAN）、ビッグエンディアン、
                              ビットの途中から始まる 4 bit・12 bit 符号付き、多項式・式・範囲→文字・1:1 の変換
  special_mdf4_unsorted.mf4   MDF 4.10。レコード ID 1 バイトで 2 グループが交互＋可変長（VLSD）の文字列チャンネル、
                              64 bit 整数（2^53 を超える値を含む）、ビッグエンディアンの 12 bit 符号付き、固定長の文字列、
                              値→文字（入れ子の変換つき）、ビットフィールド→文字
  special_mdf420_column.mf4   MDF 4.20 の列指向: マスターだけのグループと、別グループのマスターを使う（remote master）列が 2 つ。
                              LD → DV＋DI（無効データ）、DZ に入った DV
  special_mdf4_zstd.mf4       片方のグループのデータが Zstandard 圧縮（未対応）。もう片方は読める
  special_mdf4_canraw.mf4     計測信号＋CAN のバスログ（CAN_DataFrame, bus event）が混在
  special_mdf4_canonly.mf4    CAN のバスログだけ
  special_mdf4_badlinks.mf4   CN のリストが輪になっている・DL が自分を指す・リンクがファイルの外・展開後の大きさが巨大な DZ
"""
import json, math, os, struct, zlib

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fixtures')
REF = os.path.join(OUT, 'ref')


class B:
    """ブロック。build(A) が中身のバイト列を返す（A(block) でほかのブロックの位置を得る）。大きさは位置に依らない"""
    def __init__(self, build):
        self.build = build
        self.addr = 0


def layout(blocks, start=64, align=8):
    pos = start
    for b in blocks:
        b.addr = pos
        n = len(b.build(lambda x: 0))
        pos += (n + align - 1) // align * align if align > 1 else n
    out = bytearray()
    for b in blocks:
        data = b.build(lambda x: x if isinstance(x, int) else (x.addr if x is not None else 0))
        while len(out) + 64 < b.addr:
            out += b'\0'
        out += data
    return bytes(out)


# ---------- MDF4 ----------
def v4(kind, links, data=b''):
    def build(A):
        body = b''.join(struct.pack('<Q', A(l)) for l in links) + data
        n = 24 + len(body)
        return kind.encode() + b'\0' * 4 + struct.pack('<QQ', n, len(links)) + body
    return B(build)


def id4(ver):
    return b'MDF     ' + f'{ver:<8}'.encode() + b'VBLtest ' + b'\0' * 4 + struct.pack('<H', int(ver.replace('.', ''))) + b'\0' * 30 + b'\0' * 4


def tx4(s):
    return v4('##TX', [], s.encode('utf-8') + b'\0')


def hd4(dg, ev=None, start_ns=1767225600_000_000_000):
    return v4('##HD', [dg, 0, 0, 0, ev, 0], struct.pack('<QhhBBBBdd', start_ns, 540, 0, 2, 0, 0, 0, 0.0, 0.0))


def dg4(nxt, cg, data, rec_id=0):
    return v4('##DG', [nxt, cg, data, 0], struct.pack('<B7x', rec_id))


def cg4(nxt, cn, acq, si, rec_id, cycles, nbytes, inval=0, flags=0, master=None):
    links = [nxt, cn, acq, si, 0, 0] + ([master] if flags & 0x08 else [])
    return v4('##CG', links, struct.pack('<QQHH4xII', rec_id, cycles, flags, 0, nbytes, inval))


def cn4(nxt, name, cc=None, unit=None, comment=None, si=None, data=None, cn_type=0, sync=0, dtype=0, bit_off=0, byte_off=0, bits=8, flags=0, inval_pos=0):
    return v4('##CN', [nxt, 0, name, si, cc, data, unit, comment],
              struct.pack('<BBBBIIIIBBHdddddd', cn_type, sync, dtype, bit_off, byte_off, bits, flags, inval_pos, 0, 0, 0, 0, 0, 0, 0, 0, 0))


def cc4(ctype, vals, refs=(), unit=None, name=None, fmt='d'):
    return v4('##CC', [name, unit, 0, 0] + list(refs),
              struct.pack('<BBHHHdd', ctype, 0, 0, len(refs), len(vals), 0, 0) + b''.join(struct.pack('<' + fmt, v) for v in vals))


def si4(name, path='INCA'):
    return v4('##SI', [tx4(name), tx4(path), 0], struct.pack('<BBB5x', 1, 0, 0))


def raw4(kind, data):
    return v4(kind, [], data)


def dz4(org, data, zip_type=0, param=0, fake_len=None):
    if zip_type == 1:  # 転置
        cols = param
        rows = len(data) // cols
        t = bytes(data[r * cols + c] for c in range(cols) for r in range(rows)) + data[rows * cols:]
        comp = zlib.compress(t)
    elif zip_type == 0:
        comp = zlib.compress(data)
    else:
        comp = b'\x28\xb5\x2f\xfd' + data[:16]  # Zstandard の頭だけ（読めない前提）
    olen = len(data) if fake_len is None else fake_len
    return v4('##DZ', [], org.encode() + struct.pack('<BxIQQ', zip_type, param, olen, len(comp)) + comp)


def write(name, blocks, ver):
    data = id4(ver) + layout(blocks)
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(data)
    print(f'{name:32s} {len(data):>9,d} bytes')


def ref(name, ver, channels, events=(), extra=None):
    d = {'file': name, 'version': ver, 'channels': channels, 'events': list(events), 'source': 'generator'}
    if extra:
        d.update(extra)
    with open(os.path.join(REF, os.path.splitext(name)[0] + '.json'), 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))


def ch(group, index, name, t, phys, raw=None, unit='', source='', comment='', invalid=(), **kw):
    e = {'group': group, 'index': index, 'name': name, 'unit': unit, 'comment': comment, 'source': source, 'n': len(t),
         't': [float(f'{x:.15g}') for x in t], 'phys': phys, 'raw': raw if raw is not None else phys, 'invalid': list(invalid)}
    e.update(kw)
    return e


def sx(v, bits):
    return v - (1 << bits) if v & (1 << (bits - 1)) else v


# ---------- MDF 3 ----------
def v3(kind, build_tail):
    def build(A):
        tail = build_tail(A)
        return kind.encode() + struct.pack('<H', 4 + len(tail)) + tail
    return B(build)


def id3(ver='3.30'):
    return b'MDF     ' + f'{ver:<8}'.encode() + b'VBLtest ' + struct.pack('<HHHH', 0, 0, int(ver.replace('.', '')), 0) + b'\0' * 28 + b'\0' * 4


def s(txt, n):
    b = txt.encode('latin-1')[:n]
    return b + b'\0' * (n - len(b))


def tx3(t):
    return v3('TX', lambda A: t.encode('latin-1') + b'\0')


def hd3(dg, ndg):
    return v3('HD', lambda A: struct.pack('<IIIH', A(dg), 0, 0, ndg) + s('01:01:2027', 10) + s('09:00:00', 8) + s('VehBusLens', 32) + s('test', 32) + s('mdf', 32) + s('unsorted', 32)
              + struct.pack('<QhH', 1798707600_000_000_000, 9, 0) + s('Local PC Reference Time', 32))


def dg3(nxt, cg, data, ncg, nrec):
    return v3('DG', lambda A: struct.pack('<IIIIHHI', A(nxt), A(cg), 0, A(data), ncg, nrec, 0))


def cg3(nxt, cn, rec_id, nch, size, nrec, comment=None):
    return v3('CG', lambda A: struct.pack('<IIIHHHII', A(nxt), A(cn), A(comment), rec_id, nch, size, nrec, 0))


def cn3(nxt, short, cc=None, ce=None, ctype=0, desc='', bit=0, bits=8, dtype=0, longname=None, byte_off=0, comment=None):
    return v3('CN', lambda A: struct.pack('<IIIIIH', A(nxt), A(cc), A(ce), 0, A(comment), ctype) + s(short, 32) + s(desc, 128)
              + struct.pack('<HHHHdddIIH', bit, bits, dtype, 0, 0, 0, 0, A(longname), 0, byte_off))


def cc3(ctype, params=b'', n=0, unit=''):
    return v3('CC', lambda A: struct.pack('<Hdd', 0, 0, 0) + s(unit, 20) + struct.pack('<HH', ctype, n) + (params(A) if callable(params) else params))


def ce3_dim(module, addr, desc, ecu):
    return v3('CE', lambda A: struct.pack('<HHI', 2, module, addr) + s(desc, 80) + s(ecu, 32))


def ce3_can(canid, chan, msg, sender):
    return v3('CE', lambda A: struct.pack('<HII', 19, canid, chan) + s(msg, 36) + s(sender, 36))


def mdf3_unsorted():
    name = 'special_mdf3_unsorted.dat'
    n1, n2 = 50, 20
    t1 = [i * 0.01 for i in range(n1)]
    t2 = [0.005 + i * 0.025 for i in range(n2)]
    # グループ 1（ECM, 10 ms）: 時刻 double / nmot (uint16, linear 0.25) / 4 bit の値（bit 4 から）/ 12 bit 符号付き（bit 8 から）/ ビッグエンディアン uint16（式）
    rec1 = []
    for i, t in enumerate(t1):
        nmot = 3200 + i * 7
        nib = i % 16
        s12 = ((i * 97) % 4096)
        be = 1000 + i * 3
        b = struct.pack('<d', t) + struct.pack('<H', nmot) + bytes([(nib << 4) | 0x0A]) + struct.pack('<H', s12 | (0xF << 12)) + struct.pack('>H', be)
        rec1.append(b)  # 8 + 2 + 1 + 2 + 2 = 15 bytes
    # グループ 2（CAN, 25 ms）: 時刻 / 範囲→文字 / 多項式 / 1:1（CC なし）
    rec2 = []
    for i, t in enumerate(t2):
        rec2.append(struct.pack('<d', t) + bytes([i * 5 % 100]) + struct.pack('<h', i * 10 - 50) + struct.pack('<f', i * 0.5))  # 8+1+2+4 = 15
    # 交互に並べる（時刻の順）
    recs = sorted([(t, 1, r) for t, r in zip(t1, rec1)] + [(t, 2, r) for t, r in zip(t2, rec2)], key=lambda x: (x[0], x[1]))
    data = b''.join(bytes([rid]) + r for _, rid, r in recs)
    blk_data = B(lambda A: data)
    lin = lambda off, fac, unit: cc3(0, struct.pack('<dd', off, fac), 2, unit)
    txt_default = tx3('Overheat')
    rng_txt = [tx3('Cold'), tx3('Normal'), tx3('Hot')]
    cc_rng = cc3(12, lambda A: struct.pack('<ddI', 0, 0, A(txt_default)) + b''.join(struct.pack('<ddI', lo, hi, A(tb)) for (lo, hi), tb in zip([(0, 29), (30, 69), (70, 89)], rng_txt)), 4)
    # 多項式: phys = (P2 - P4*(x - P5 - P6)) / (P3*(x - P5 - P6) - P1)
    P = (-1.0, 100.0, 0.0, -2.0, 0.0, 0.0)  # phys = (100 - (-2)(x)) / (0*x - (-1)) = 100 + 2x
    cc_poly = cc3(6, struct.pack('<6d', *P), 6, 'kPa')
    cc_form = cc3(10, s('X1*0.1+sqrt(X1)', 256), 0, 'V')
    ce_ecm = ce3_dim(1, 0x1000, 'Engine control module via ETK', 'ECM_ETK')
    ce_can = ce3_can(0x123, 1, 'BrakeMsg', 'ESP')
    long_nmot = tx3('nmot_w\\ETKC:1')
    long_be = tx3('Very_Long_Measurement_Name_For_BigEndian_Channel_Over_32_Chars\\ETKC:1')
    # CN（グループ 1）
    c1_be = cn3(None, 'BigEndianVal', cc_form, ce_ecm, bit=13 * 8, bits=16, dtype=9, longname=long_be, desc='Big endian uint16 with formula')
    c1_s12 = cn3(c1_be, 'Signed12', lin(0, 1, 'cnt'), ce_ecm, bit=11 * 8, bits=12, dtype=1, desc='12-bit signed at bit 88')
    c1_nib = cn3(c1_s12, 'Nibble', None, ce_ecm, bit=10 * 8 + 4, bits=4, dtype=0, desc='4 bits from bit 84')
    c1_nmot = cn3(c1_nib, 'nmot_w', lin(0, 0.25, 'rpm'), ce_ecm, bit=8 * 8, bits=16, dtype=0, longname=long_nmot, desc='Engine speed')
    c1_t = cn3(c1_nmot, 'time', lin(0, 1, 's'), None, ctype=1, bits=64, dtype=3)
    # CN（グループ 2）
    c2_f = cn3(None, 'Raw32', None, ce_can, bit=11 * 8, bits=32, dtype=2, desc='float32 without conversion')
    c2_p = cn3(c2_f, 'Pressure', cc_poly, ce_can, bit=9 * 8, bits=16, dtype=1, desc='polynomial')
    c2_r = cn3(c2_p, 'TempClass', cc_rng, ce_can, bit=8 * 8, bits=8, dtype=0, desc='range to text')
    c2_t = cn3(c2_r, 'time', lin(0, 1, 's'), None, ctype=1, bits=64, dtype=3)
    cg2 = cg3(None, c2_t, 2, 4, 15, n2, tx3('CAN 25ms'))
    cg1 = cg3(cg2, c1_t, 1, 5, 15, n1, tx3('ECM 10ms'))
    dg = dg3(None, cg1, blk_data, 2, 1)
    hd = hd3(dg, 1)
    data_all = id3() + layout_collect([hd, dg, cg1, cg2, c1_t, c2_t, blk_data], [])
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(data_all)
    print(f'{name:32s} {len(data_all):>9,d} bytes')
    ecm = 'ECM_ETK'
    chans = [
        ch(0, 1, 'nmot_w\\ETKC:1', t1, [(3200 + i * 7) * 0.25 for i in range(n1)], [3200 + i * 7 for i in range(n1)], 'rpm', ecm, comment='Engine speed', display='nmot_w', device='ETKC:1'),
        ch(0, 2, 'Nibble', t1, [i % 16 for i in range(n1)], unit='', source=ecm, comment='4 bits from bit 84'),
        ch(0, 3, 'Signed12', t1, [sx((i * 97) % 4096, 12) for i in range(n1)], unit='cnt', source=ecm, comment='12-bit signed at bit 88'),
        ch(0, 4, 'Very_Long_Measurement_Name_For_BigEndian_Channel_Over_32_Chars\\ETKC:1', t1, [(1000 + i * 3) * 0.1 + math.sqrt(1000 + i * 3) for i in range(n1)], [1000 + i * 3 for i in range(n1)], 'V', ecm, comment='Big endian uint16 with formula'),
        ch(1, 1, 'TempClass', t2, ['Cold' if v <= 29 else 'Normal' if v <= 69 else 'Hot' if v <= 89 else 'Overheat' for v in [i * 5 % 100 for i in range(n2)]], [i * 5 % 100 for i in range(n2)], '', 'ESP', comment='range to text'),
        ch(1, 2, 'Pressure', t2, [100 + 2 * (i * 10 - 50) for i in range(n2)], [i * 10 - 50 for i in range(n2)], 'kPa', 'ESP', comment='polynomial'),
        ch(1, 3, 'Raw32', t2, [i * 0.5 for i in range(n2)], unit='', source='ESP', comment='float32 without conversion'),
    ]
    ref(name, '3.30', chans, extra={'groups': [{'acq': 'ECM 10ms', 'raster': '10 ms'}, {'acq': 'CAN 25ms', 'raster': '25 ms'}], 'unsorted': True})


def layout_collect(blocks, cns):
    """blocks に、まだ入っていない参照先（cn3 に渡した CC など）を足してから並べる"""
    seen, order = set(), []
    def add(b):
        if b is None or isinstance(b, int) or id(b) in seen:
            return
        seen.add(id(b)); order.append(b)
    for b in blocks:
        add(b)
    # build を呼んで参照を拾う
    refs = []
    def grab(x):
        if isinstance(x, B):
            refs.append(x)
        return 0
    i = 0
    while i < len(order):
        refs.clear(); order[i].build(grab)
        for r in refs:
            add(r)
        i += 1
    return layout(order)



def write4(name, ver, roots):
    """roots から辿れるブロックをすべて並べて書く"""
    data = id4(ver) + layout_collect(roots, [])
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(data)
    print(f'{name:32s} {len(data):>9,d} bytes')


def mdf4_unsorted():
    name = 'special_mdf4_unsorted.mf4'
    n1, n2 = 40, 16
    t1 = [i * 0.01 for i in range(n1)]
    t2 = [0.003 + i * 0.025 for i in range(n2)]
    big = [2 ** 53 + 1 + i * 2 if i % 3 == 0 else i * 1000 for i in range(n1)]   # 2^53 を超える値（精度が落ちる）
    i64 = [-(2 ** 40) + i * 12345 for i in range(n1)]
    s12 = [((i * 211) % 4096) for i in range(n1)]
    fixed = [f'S{i:03d}' for i in range(n1)]
    # レコード（グループ 1, ID 1）: time f64 | big u64 | i64 | 12 bit 符号付き BE（byte 24 の bit 0 から 2 バイト）| 固定長文字列 4 バイト | 値→文字の元 u8 | ビットフィールド u8
    r1 = []
    for i, t in enumerate(t1):
        be = struct.pack('>H', s12[i])  # 上位 4 bit は 0
        r1.append(struct.pack('<dQq', t, big[i], i64[i]) + be + fixed[i].encode() + bytes([i % 5, (i % 4) | ((i % 2) << 4)]))  # 8+8+8+2+4+1+1 = 32
    # グループ 2（ID 2）: time f64 | 文字列（VLSD）の位置 u64 … VLSD の中身はグループ 3（ID 3）の可変長レコード
    words = ['Start', 'Idle', 'Drive', '走行中', 'Stop', '', 'Error: overheat', 'Drive']
    strs = [words[i % len(words)] for i in range(n2)]
    offs, acc = [], 0
    for sv in strs:
        offs.append(acc); acc += 4 + len(sv.encode('utf-8'))
    r2 = [struct.pack('<dQ', t, offs[i]) for i, t in enumerate(t2)]
    recs = sorted([(t, 1, r) for t, r in zip(t1, r1)] + [(t, 2, r) for t, r in zip(t2, r2)], key=lambda x: (x[0], x[1]))
    data = bytearray()
    vl_i = 0
    for t, rid, r in recs:
        data += bytes([rid]) + r
        if rid == 2:  # VLSD のレコード（ID 3, 長さ u32 + 中身）
            b = strs[vl_i].encode('utf-8'); data += bytes([3]) + struct.pack('<I', len(b)) + b; vl_i += 1
    dt = raw4('##DT', bytes(data))
    si_ecm, si_tcu = si4('ECM'), si4('TCU')
    cc_txt_in = cc4(1, [10.0, 0.5])  # 入れ子: 値→「数値」の変換（線形）
    cc_vtab = cc4(7, [0, 1, 2, 3], refs=[tx4('Off'), tx4('Low'), tx4('Mid'), cc_txt_in, tx4('High')])  # 3 → 入れ子（10+0.5*3=11.5）、それ以外 → High
    # ビットフィールド: 下位 2 bit の名前＋bit 4 のフラグ
    bf0 = cc4(7, [0, 1, 2, 3], refs=[tx4('Mode=0'), tx4('Mode=1'), tx4('Mode=2'), tx4('Mode=3'), tx4('')])
    bf1 = cc4(7, [0x10], refs=[tx4('Flag'), tx4('')])
    cc_bits = cc4(11, [0x03, 0x10], refs=[bf0, bf1], fmt='Q')
    cn_bits = cn4(None, tx4('BitField'), cc=cc_bits, si=si_ecm, dtype=0, byte_off=31, bits=8, comment=tx4('bitfield to text'))
    cn_vt = cn4(cn_bits, tx4('Mode'), cc=cc_vtab, si=si_ecm, dtype=0, byte_off=30, bits=8, comment=tx4('value to text with nested conversion'))
    cn_fix = cn4(cn_vt, tx4('FixedString'), si=si_ecm, dtype=7, byte_off=26, bits=32, comment=tx4('fixed-length UTF-8'))
    cn_s12 = cn4(cn_fix, tx4('BE12'), cc=cc4(1, [0, 0.5]), unit=tx4('deg'), si=si_ecm, dtype=3, byte_off=24, bit_off=0, bits=12, comment=tx4('big-endian 12-bit signed'))
    cn_i64 = cn4(cn_s12, tx4('Int64'), si=si_ecm, dtype=2, byte_off=16, bits=64, comment=tx4('int64'))
    cn_big = cn4(cn_i64, tx4('BigCounter'), si=si_ecm, dtype=0, byte_off=8, bits=64, comment=tx4('uint64 above 2^53'))
    cn_t1 = cn4(cn_big, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64)
    # VLSD: グループ 3 を指す
    cg3_ = cg4(None, None, None, None, 3, n2, acc & 0xFFFFFFFF, acc >> 32, flags=0x01)
    cn_str = cn4(None, tx4('StatusText'), si=si_tcu, data=cg3_, cn_type=1, dtype=7, byte_off=8, bits=64, comment=tx4('variable-length string'))
    cn_t2 = cn4(cn_str, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64)
    cg2_ = cg4(cg3_, cn_t2, tx4('TCU 25ms'), si_tcu, 2, n2, 16)
    cg1_ = cg4(cg2_, cn_t1, tx4('ECM 10ms'), si_ecm, 1, n1, 32)
    dg = dg4(None, cg1_, dt, rec_id=1)
    write4(name, '4.10', [hd4(dg), dg, cg1_, cg2_, cg3_])

    def s12v(v):
        return sx(v, 12) * 0.5
    def vt(v):
        return {0: 'Off', 1: 'Low', 2: 'Mid', 3: '11.5'}.get(v, 'High')
    def bf(i):
        parts = [f'Mode={i % 4}'] + (['Flag'] if i % 2 else [])
        return '|'.join(parts)
    chans = [
        ch(0, 1, 'BigCounter', t1, big, big, '', 'ECM', 'uint64 above 2^53', precision_loss=[i for i in range(n1) if big[i] > 2 ** 53]),
        ch(0, 2, 'Int64', t1, i64, i64, '', 'ECM', 'int64'),
        ch(0, 3, 'BE12', t1, [s12v(v) for v in s12], [sx(v, 12) for v in s12], 'deg', 'ECM', 'big-endian 12-bit signed'),
        ch(0, 4, 'FixedString', t1, fixed, fixed, '', 'ECM', 'fixed-length UTF-8'),
        # ASAM の定め: 値→文字の行が変換ブロックを指すときは、その変換の結果（数値）になる。
        # asammdf 8.8 は、数値と文字が混ざると文字を NaN にする（ここは ASAM の定めに合わせる）
        ch(0, 5, 'Mode', t1, [vt(i % 5) for i in range(n1)], [i % 5 for i in range(n1)], '', 'ECM', 'value to text with nested conversion'),
        ch(0, 6, 'BitField', t1, [bf(i) for i in range(n1)], [(i % 4) | ((i % 2) << 4) for i in range(n1)], '', 'ECM', 'bitfield to text'),
        ch(1, 1, 'StatusText', t2, strs, strs, '', 'TCU', 'variable-length string'),
    ]
    ref(name, '4.10', chans, extra={'groups': [{'acq': 'ECM 10ms', 'raster': '10 ms'}, {'acq': 'TCU 25ms', 'raster': '25 ms'}], 'unsorted': True})


def mdf420_column():
    name = 'special_mdf420_column.mf4'
    n = 30
    t = [i * 0.02 for i in range(n)]
    a = [i * 1.5 - 10 for i in range(n)]      # float64, DV を 2 つに分けて LD から
    b = [(i * 37) % 256 for i in range(n)]    # uint8, DZ（転置）に入った DV
    inv_a = [i for i in range(n) if 10 <= i < 14]
    # マスターだけのグループ
    dt_t = raw4('##DT', b''.join(struct.pack('<d', x) for x in t))
    cn_t = cn4(None, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64)
    cg_m = cg4(None, cn_t, tx4('Master 20ms'), None, 0, n, 8)
    # 列 a: LD → DV×2 ＋ DI×2
    dv1 = raw4('##DV', b''.join(struct.pack('<d', x) for x in a[:12]))
    dv2 = raw4('##DV', b''.join(struct.pack('<d', x) for x in a[12:]))
    di1 = raw4('##DI', bytes([1 if i in inv_a else 0 for i in range(12)]))
    di2 = raw4('##DI', bytes([1 if i in inv_a else 0 for i in range(12, n)]))
    ld = v4('##LD', [0, dv1, dv2, di1, di2], struct.pack('<IIQQ', 0x80000002, 2, 0, 12))  # bit 1: 各 DV の先頭サンプル番号, bit 31: DI あり
    si = si4('ECM')
    cn_a = cn4(None, tx4('ColumnA'), unit=tx4('Nm'), si=si, dtype=4, bits=64, flags=0x02, inval_pos=0, comment=tx4('column with invalid samples'))
    cg_a = cg4(None, cn_a, tx4('Column A'), si, 0, n, 8, inval=1, flags=0x08, master=cg_m)
    # 列 b: DZ（DV を転置 Deflate）
    dz_b = dz4('DV', bytes(b), zip_type=1, param=1)
    cn_b = cn4(None, tx4('ColumnB'), si=si, dtype=0, bits=8, comment=tx4('column in a DZ block'))
    cg_b = cg4(None, cn_b, tx4('Column B'), si, 0, n, 1, flags=0x08, master=cg_m)
    dg_b = dg4(None, cg_b, dz_b)
    dg_a = dg4(dg_b, cg_a, ld)
    dg_m = dg4(dg_a, cg_m, dt_t)
    write4(name, '4.20', [hd4(dg_m), dg_m, dg_a, dg_b])
    ref(name, '4.20', [
        ch(1, 0, 'ColumnA', t, a, a, 'Nm', 'ECM', 'column with invalid samples', invalid=inv_a),
        ch(2, 0, 'ColumnB', t, b, b, '', 'ECM', 'column in a DZ block'),
    ], extra={'column': True})


def simple_group(ecu, nm, n, step, rid=0, data_block=None, flags=0):
    t = [i * step for i in range(n)]
    v = [i * 2 for i in range(n)]
    rec = b''.join(struct.pack('<dH', x, y) for x, y in zip(t, v))
    si = si4(ecu)
    cn_v = cn4(None, tx4(nm), si=si, dtype=0, byte_off=8, bits=16, comment=tx4(nm))
    cn_t = cn4(cn_v, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64)
    cg = cg4(None, cn_t, tx4(f'{ecu} {int(step * 1000)}ms'), si, rid, n, 10, flags=flags)
    return cg, rec, t, v


def mdf4_zstd():
    name = 'special_mdf4_zstd.mf4'
    cg1, r1, t1, v1 = simple_group('ECM', 'Readable', 20, 0.01)
    cg2, r2, t2, v2 = simple_group('BMS', 'ZstdSignal', 20, 0.1)
    dg2 = dg4(None, cg2, dz4('DT', r2, zip_type=3))
    dg1 = dg4(dg2, cg1, raw4('##DT', r1))
    write4(name, '4.30', [hd4(dg1), dg1, dg2])
    ref(name, '4.30', [ch(0, 1, 'Readable', t1, v1, v1, '', 'ECM', 'Readable'),
                       {'group': 1, 'index': 1, 'name': 'ZstdSignal', 'unsupported': 'compression'}])


def can_group(n=10):
    """CAN のバスログ（CAN_DataFrame, bus event）。中身は ID と 8 バイトのデータ"""
    t = [i * 0.01 for i in range(n)]
    rec = b''.join(struct.pack('<dI', x, 0x100 + i) + bytes(range(8)) for i, x in enumerate(t))
    si = v4('##SI', [tx4('CAN1'), tx4('CAN'), 0], struct.pack('<BBB5x', 2, 2, 0))  # bus / CAN
    cn_f = cn4(None, tx4('CAN_DataFrame'), si=si, dtype=10, byte_off=8, bits=12 * 8, comment=tx4('CAN frames'))
    cn_t = cn4(cn_f, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64)
    cg = cg4(None, cn_t, tx4('CAN1'), si, 0, n, 20, flags=0x06)
    return cg, rec


def mdf4_canraw():
    cg1, r1, t1, v1 = simple_group('ECM', 'Measured', 20, 0.01)
    cgc, rc = can_group()
    dgc = dg4(None, cgc, raw4('##DT', rc))
    dg1 = dg4(dgc, cg1, raw4('##DT', r1))
    write4('special_mdf4_canraw.mf4', '4.10', [hd4(dg1), dg1, dgc])
    ref('special_mdf4_canraw.mf4', '4.10', [ch(0, 1, 'Measured', t1, v1, v1, '', 'ECM', 'Measured')], extra={'buslog': 1})
    cgc, rc = can_group()
    dgc = dg4(None, cgc, raw4('##DT', rc))
    write4('special_mdf4_canonly.mf4', '4.10', [hd4(dgc), dgc])
    ref('special_mdf4_canonly.mf4', '4.10', [], extra={'buslog': 1})


def mdf4_badlinks():
    name = 'special_mdf4_badlinks.mf4'
    # グループ 1: 正常（読める）
    cg1, r1, t1, v1 = simple_group('ECM', 'Good', 20, 0.01)
    # グループ 2: CN のリストが輪（2 つ目の next が 1 つ目を指す）
    si = si4('BMS')
    loop_a = cn4(None, tx4('LoopA'), si=si, dtype=0, byte_off=8, bits=16)
    loop_t = cn4(loop_a, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64)
    loop_a_fixed = cn4(loop_t, tx4('LoopA'), si=si, dtype=0, byte_off=8, bits=16)  # next → time（輪）
    cg2 = cg4(None, None, tx4('BMS loop'), si, 0, 20, 10)
    cg2.build = cg4(None, loop_t, tx4('BMS loop'), si, 0, 20, 10).build
    loop_t.build = cn4(loop_a_fixed, tx4('time'), unit=tx4('s'), cn_type=2, sync=1, dtype=4, bits=64).build
    # グループ 3: DL が自分自身を次に指す
    dl_self = v4('##DL', [0, 0], struct.pack('<B3xIQ', 1, 1, 200))
    dt3 = raw4('##DT', r1[:200])
    dl_self.build = (lambda dl, dt: (lambda A: v4('##DL', [dl, dt], struct.pack('<B3xIQ', 1, 1, 200)).build(A)))(dl_self, dt3)
    cg3_, _, _, _ = simple_group('MCU', 'SelfList', 20, 0.01)
    # グループ 4: データのリンクがファイルの外
    cg4_, _, _, _ = simple_group('VCU', 'OutOfFile', 20, 0.01)
    # グループ 5: 展開後の大きさが 64 GiB だと書いてある DZ
    cg5_, r5, _, _ = simple_group('TCU', 'ZipBomb', 20, 0.01)
    dz5 = dz4('DT', r5, zip_type=0, fake_len=64 << 30)
    dg5 = dg4(None, cg5_, dz5)
    dg4_ = dg4(dg5, cg4_, 0x7FFFFFFFF0)
    dg3_ = dg4(dg4_, cg3_, dl_self)
    dg2 = dg4(dg3_, cg2, raw4('##DT', r1))
    dg1 = dg4(dg2, cg1, raw4('##DT', r1))
    write4(name, '4.10', [hd4(dg1), dg1, dg2, dg3_, dg4_, dg5])
    ref(name, '4.10', [ch(0, 1, 'Good', t1, v1, v1, '', 'ECM', 'Good')], extra={'bad': ['LoopA', 'SelfList', 'OutOfFile', 'ZipBomb']})


def main():
    os.makedirs(REF, exist_ok=True)
    mdf3_unsorted()
    mdf4_unsorted()
    mdf420_column()
    mdf4_zstd()
    mdf4_canraw()
    mdf4_badlinks()


if __name__ == '__main__':
    main()
