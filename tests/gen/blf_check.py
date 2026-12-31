#!/usr/bin/env python3
"""Independent check of BLF files written by VehBusLens (formerly Car COM Viewer).

Reads the source log and the BLF written by the viewer with python-can
(an independent BLF/ASC implementation) and compares every CAN / CAN FD /
error frame: time, channel, ID, extended flag, remote flag, FD, BRS, ESI,
direction, DLC and data.  python-can does not decode Ethernet, so Ethernet
frames (ETHERNET_FRAME_EX, type 120) and markers (GLOBAL_MARKER, type 96)
are read by the small parser below, which follows Vector's object layout and
shares no code with the viewer.

usage: python3 blf_check.py SOURCE(.asc|.blf) WRITTEN.blf [--range START END] [--offset SECONDS]
  --range   compare with the source frames from START to END (both included)
  --offset  the written times are the source times minus SECONDS (Reset)
prints a summary line per frame type and exits 1 on any difference.
"""
import struct
import sys
import zlib

import can


def eth_from_asc(path):
    out = []
    for line in open(path, encoding='latin-1'):
        tk = line.split()
        if len(tk) >= 5 and tk[1].upper() == 'ETH':
            ln, _, data = tk[4].partition(':')
            out.append((round(float(tk[0]), 6), int(tk[2]), tk[3] == 'Tx', data.upper()))
    return out


def blf_objects(path, strict=True):
    """Yield (type, timestamp_s, payload) for every object inside the containers.
    strict: the file must be exactly as the viewer writes it (used for the written file)."""
    raw = open(path, 'rb').read()
    assert raw[:4] == b'LOGG', 'no LOGG signature'
    hsize = struct.unpack_from('<L', raw, 4)[0]
    pos, inner = hsize, bytearray()
    while pos + 16 <= len(raw):
        sig, hs, hv, size, typ = struct.unpack_from('<4sHHLL', raw, pos)
        assert sig == b'LOBJ', f'bad object at {pos}'
        if typ == 10:
            method, usize = struct.unpack_from('<H6xL4x', raw, pos + 16)
            data = raw[pos + 32:pos + size]
            data = zlib.decompress(data) if method == 2 else data
            assert len(data) == usize or not strict, 'container size mismatch'
            inner += data
        pos += size + size % 4
    p = 0
    while p + 32 <= len(inner):
        sig, hs, hv, size, typ = struct.unpack_from('<4sHHLL', inner, p)
        if sig != b'LOBJ' and not strict:
            p += 1
            continue
        assert sig == b'LOBJ', f'bad inner object at {p}'
        flags, _, _, ts = struct.unpack_from('<LHHQ', inner, p + 16)
        yield typ, ts * (1e-5 if flags == 1 else 1e-9), bytes(inner[p + hs:p + size])
        p += size


def main():
    src, out = sys.argv[1], sys.argv[2]
    off = float(sys.argv[sys.argv.index('--offset') + 1]) if '--offset' in sys.argv else 0.0
    rng = None
    if '--range' in sys.argv:
        k = sys.argv.index('--range')
        rng = (float(sys.argv[k + 1]) - 1e-9, float(sys.argv[k + 2]) + 1e-9)
    inr = lambda t: rng is None or rng[0] <= t <= rng[1]
    txrq = 0
    if src.lower().endswith('.asc'):
        # The viewer leaves out transmit requests (TxRq) when it reads a log, so compare without them.
        import io
        lines = open(src, encoding='latin-1').read().splitlines(True)
        keep = [x for x in lines if ' TxRq ' not in x]
        txrq = len(lines) - len(keep)
        reader = can.ASCReader(io.StringIO(''.join(keep)))
    else:
        reader = can.BLFReader(src)
    a = [m for m in reader]
    b_reader = can.BLFReader(out)
    b = [m for m in b_reader]
    t0a = 0.0 if src.lower().endswith('.asc') else reader.start_timestamp
    t0b = b_reader.start_timestamp

    def key(m, t0, shift):
        return (round(m.timestamp - t0 - shift, 6), m.channel, m.is_error_frame,
                None if m.is_error_frame else (m.arbitration_id, m.is_extended_id, m.is_remote_frame, m.is_fd,
                                               m.bitrate_switch, m.error_state_indicator, m.is_rx, m.dlc, bytes(m.data).hex()))
    # Our reader drops TxRq lines; python-can's ASC reader does too.
    ka = [key(m, t0a, off) for m in a if inr(m.timestamp - t0a)]
    kb = [key(m, t0b, 0.0) for m in b]
    bad = sum(1 for x, y in zip(ka, kb) if x != y) + abs(len(ka) - len(kb))
    kinds = {}
    for m in b:
        k = 'error' if m.is_error_frame else 'fd' if m.is_fd else 'remote' if m.is_remote_frame else 'ext' if m.is_extended_id else 'std'
        kinds[k] = kinds.get(k, 0) + 1
    print(f'python-can CAN frames: source {len(ka)}, written {len(kb)}, kinds {dict(sorted(kinds.items()))}, '
          f'differences {bad}' + (f' (source TxRq lines left out: {txrq})' if txrq else ''))
    if bad:
        for x, y in zip(ka, kb):
            if x != y:
                print('  first difference\n   source ', x, '\n   written', y)
                break

    def eth_ex(ts, pl):
        ch, = struct.unpack_from('<H', pl, 4)
        dr, ln = struct.unpack_from('<HH', pl, 20)
        return (round(ts, 6), ch, dr == 1, pl[32:32 + ln].hex().upper())

    eth, marks = [], []
    for typ, ts, pl in blf_objects(out):
        if typ == 120:
            eth.append(eth_ex(ts, pl))
        elif typ == 96:
            gl, nl, cl = struct.unpack_from('<LLL', pl, 16)
            s = pl[40:]
            marks.append((round(ts, 6), s[gl:gl + nl].decode('utf-8'), s[gl + nl:gl + nl + cl].decode('utf-8')))
    if src.lower().endswith('.asc'):
        se = [(round(t - off, 6), c, d, h) for t, c, d, h in eth_from_asc(src) if inr(t)]
        ebad = sum(1 for x, y in zip(se, eth) if x != y) + abs(len(se) - len(eth))
        print(f'Ethernet frames: source {len(se)}, written {len(eth)}, differences {ebad}')
        bad += ebad
    else:
        src_types = {}
        se = []
        for typ, ts, pl in blf_objects(src, strict=False):
            src_types[typ] = src_types.get(typ, 0) + 1
            if typ == 120 and inr(ts):
                t, c, d, h = eth_ex(ts, pl)
                se.append((round(t - off, 6), c, d, h))
        other = {k: v for k, v in src_types.items() if k in (71, 72, 103, 113)}  # other Ethernet object types
        if other:
            print(f'Ethernet frames written: {len(eth)} (source has other Ethernet objects {other}: not compared here)')
        else:
            ebad = sum(1 for x, y in zip(se, eth) if x != y) + abs(len(se) - len(eth))
            print(f'Ethernet frames: source {len(se)}, written {len(eth)}, differences {ebad}')
            bad += ebad
    print(f'markers: {len(marks)}' + ''.join(f'\n  {t:.6f} {n!r} {c!r}' for t, n, c in marks[:20]))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
