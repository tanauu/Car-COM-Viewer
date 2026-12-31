# Trim test log / 切り出しのテスト用ログ

`trim_mix.asc` (made by `python3 tests/gen/trim_mix.py`): 2,123 frames in 10 s on two CAN channels and one Ethernet channel.

| Kind | Frames |
| --- | ---: |
| CAN classic, 11-bit | 1,000 |
| 29-bit identifiers | 643 (of which in CAN FD: 143) |
| CAN FD (DLC 9–15, up to 64 bytes) | 343, BRS 200, ESI 143 |
| Remote frames | 20 |
| Error frames | 10 |
| Ethernet | 250 |
| Tx | 643 CAN + 125 Ethernet |

Frames lie exactly on whole seconds so that the inclusive range boundaries can be tested. Used by `tests/cases/trim.js` and the `blf-check` CI job:

```bash
node tests/gen/blf_export.js testdata/trim/trim_mix.asc out.blf 1 2.5 --reset
python3 tests/gen/blf_check.py testdata/trim/trim_mix.asc out.blf --range 1 2.5 --offset 1
```

`blf_check.py` needs `pip install python-can`. It compares every CAN, CAN FD and error frame read by python-can with the source, and reads Ethernet frames and markers from the BLF structures.
