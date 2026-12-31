#!/usr/bin/env python3
"""Makes testdata/trim/trim_mix.asc: a small log with every kind of frame the
log trimming has to keep (classic CAN 11 / 29 bit, remote frames, CAN FD with
BRS / ESI and 64 data bytes, error frames, Rx / Tx, two CAN channels and an
Ethernet channel interleaved with the CAN frames).

Frames sit exactly on 1.000000 s, 2.000000 s, ... so that the tests can check
that both boundary frames of a range are included.

usage: python3 tests/gen/trim_mix.py [output.asc]
"""
import os
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'testdata', 'trim', 'trim_mix.asc')
FD_LEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64]


def hx(b):
    return ' '.join(f'{x:02X}' for x in b)


def main():
    lines = ['date Thu Dec 3 04:09:00.000 pm 2026', 'base hex  timestamps absolute', 'internal events logged',
             'Begin Triggerblock Thu Dec 3 04:09:00.000 pm 2026', '   0.000000 Start of measurement']
    rows = []
    for k in range(0, 1000):           # 0.000 .. 9.990 s, every 10 ms
        t = k * 0.01
        n = k % 256
        # classic 11 bit, channel 1, Rx: counter + speed
        rows.append((t, f'{t:11.6f} 1  100             Rx   d 8 {hx([n, (n * 3) & 255, 0x10, 0x20, 0x30, 0x40, 0x50, k >> 8])}'))
        if k % 2 == 0:                  # 29 bit, channel 2, Tx
            rows.append((t + 0.001, f'{t + 0.001:11.6f} 2  18DAF110x       Tx   d 8 {hx([0x02, 0x3E, 0x00, n, 0, 0, 0, 0])}'))
        if k % 5 == 0:                  # CAN FD, BRS on, 64 bytes, channel 1
            ln = FD_LEN[15]
            data = [(n + i) & 255 for i in range(ln)]
            rows.append((t + 0.002, f'{t + 0.002:11.6f} CANFD   1 Rx        123                              1 0 f {ln:2d} {hx(data)}        0    0        0        0        0        0        0        0'))
        if k % 7 == 0:                  # CAN FD 29 bit, ESI on, BRS off, 12 bytes, channel 2, Tx
            data = [(0xA0 + i + n) & 255 for i in range(12)]
            rows.append((t + 0.003, f'{t + 0.003:11.6f} CANFD   2 Tx        1ABCDE0x                         0 1 9 12 {hx(data)}        0    0        0        0        0        0        0        0'))
        if k % 50 == 25:                # remote frame
            rows.append((t + 0.004, f'{t + 0.004:11.6f} 1  321             Rx   r 4'))
        if k % 100 == 60:               # error frame
            rows.append((t + 0.005, f'{t + 0.005:11.6f} 2  ErrorFrame'))
        if k % 4 == 1:                  # Ethernet (UDP to 239.0.0.1:30490), channel 1, interleaved
            pl = [0x00, 0x01, 0x80, 0x01, 0, 0, 0, 16, 0, 1, 0, 1, 1, 1, 2, 0, n, k >> 8, 0, 0]
            udp = [0x75, 0x30, 0x77, 0x1A, 0, 8 + len(pl), 0, 0] + pl
            ip = [0x45, 0, 0, 20 + len(udp), 0, k & 255, 0, 0, 64, 17, 0, 0, 192, 168, 0, 10, 239, 0, 0, 1] + udp
            eth = [0x01, 0x00, 0x5E, 0, 0, 1, 0x02, 0, 0, 0, 0, 0x0A, 0x08, 0x00] + ip
            eth += [0] * max(0, 60 - len(eth))
            rows.append((t + 0.0005, f'{t + 0.0005:11.6f} ETH 1 {"Tx" if k % 8 == 1 else "Rx"} {len(eth)}:{"".join(f"{x:02X}" for x in eth)}'))
    rows.sort(key=lambda r: r[0])
    lines += [r[1] for r in rows]
    lines.append('End TriggerBlock')
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with open(OUT, 'w', newline='\n') as f:
        f.write('\n'.join(lines) + '\n')
    print(OUT, len(rows), 'frames')


if __name__ == '__main__':
    main()
