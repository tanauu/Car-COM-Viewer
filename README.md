<p align="center"><img src="VehBusLens.png" width="96" height="96" alt="VehBusLens icon"></p>

<h1 align="center">VehBusLens</h1>

<h3 align="center">Automotive Network &amp; Signal Analyzer</h3>

<p align="center"><b>See the signals. Understand the vehicle.</b></p>

<p align="center">
<a href="https://github.com/tanauu/VehBusLens/releases/tag/v2.5"><img src="https://img.shields.io/badge/version-v2.5-0b4a8b" alt="Version v2.5"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2e7d32" alt="MIT License"></a>
<img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Web-4fb3e8" alt="Platform: Windows, macOS, Web">
</p>

<p align="center"><b>English</b> · <a href="README.ja.md">日本語</a></p>

VehBusLens is a lightweight, offline automotive network and signal analyzer for CAN, CAN FD and Automotive Ethernet. Open a BLF or ASC log, plot signals, pick a moment on the graph and check the original bytes in the trace. Decode with DBC or AUTOSAR ARXML, or read an undefined bit field yourself. From v2.5 it also opens ETAS INCA measurement files (ASAM MDF 3 `.dat` and MDF 4 `.mf4`) in the same graph ([section 14](#14-measurement-data-etas-inca-mdf-3--mdf-4)).

Formerly known as Car COM Viewer.

## 1. Online Demo / Download

<p align="center"><a href="https://tanauu.github.io/VehBusLens/?lang=en&amp;view=graph"><b>▶ Open the online demo</b></a> — runs in the browser, nothing to install</p>

| Platform | Download | Notes |
| --- | --- | --- |
| Windows x64 | [VehBusLens-v2.5-Windows-x64.zip](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens-v2.5-Windows-x64.zip) | Extract and run `VehBusLens/VehBusLens.exe`. Python is not needed |
| macOS | [VehBusLens-v2.5-macOS.zip](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens-v2.5-macOS.zip) | Extract and open `VehBusLens.app` (needs [uv](https://docs.astral.sh/uv/); see [DESKTOP.md](DESKTOP.md#quick-start)) |
| Web (one HTML file) | [VehBusLens_v2.5.html](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens_v2.5.html) | Open in Chrome or Edge. Works offline |
| Sample data | [VehBusLens-v2.5-SampleData.zip](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens-v2.5-SampleData.zip) | Logs, DBC/ARXML, MDF measurements, markers and workspaces used in this README |

All files: [v2.5 release](https://github.com/tanauu/VehBusLens/releases/tag/v2.5) · Changes: [CHANGELOG.md](CHANGELOG.md) · Desktop details: [DESKTOP.md](DESKTOP.md)

The demo opens five signals from a synthetic 30-second recording. Each walkthrough link reopens the same recording in a different view. Save work you want to keep as JSON before following another link.

| Goal | How to start |
| --- | --- |
| Reproduce the demo locally | Save [drive.asc](https://tanauu.github.io/VehBusLens/drive.asc), [many.dbc](https://tanauu.github.io/VehBusLens/many.dbc) and [eth.arxml](https://tanauu.github.io/VehBusLens/eth.arxml). Open the two databases and the recording in the standalone viewer. |
| Inspect your own log | Open the downloaded HTML in Chrome or Edge, or start the desktop app. Drop in your log and use **DB manager** to assign the correct database to each channel. |

Processing runs on your computer; logs are never uploaded. The standalone viewer requests optional Google Fonts when online (the desktop app does not). For sensitive recordings, use a local copy offline and follow your organization's data rules.

Files and settings from Car COM Viewer keep working: workspaces, marker JSON/CSV, databases and the language are carried over (see [DESKTOP.md](DESKTOP.md#upgrading-from-car-com-viewer)).

## 2. Signal Graph Analysis

[Open the graph](https://tanauu.github.io/VehBusLens/?lang=en&view=graph) to compare vehicle speed, engine speed, throttle, gear and brake state on one timeline. Start by comparing engine speed and vehicle speed around a gear change.

![Five signals on the driving timeline with a cursor at 12.500 seconds](docs/screenshots/graph-en.png)

- Click to place the cursor, drag over an interval to zoom in and double-click to fit the full recording.
- Choose **Place B** to inspect the minimum, maximum and mean between two cursors. **Hide table ▴** folds the table away and keeps cursor B; the choice is remembered.
- Type `Torque` in **Search signals** and select the result. Drag signals to reorder them or switch between lines and state bands.

## 3. CAN Trace Analysis

At the initial **12.500 s** cursor, select **Show this time in trace** or [open the selected frame](https://tanauu.github.io/VehBusLens/?lang=en&view=trace). The payload of `0x200 Powertrain` on channel 1 is `20 23 09 36 10 82 3B 4F`.

![Trace selection and decoded Powertrain details](docs/screenshots/trace-en.png)

| Signal | Bytes | Little-endian calculation | Display |
| --- | --- | --- | --- |
| VehSpeed | `20 23` | 8992 × 0.01 | 89.92 km/h |
| EngRpm | `09 36` | 13833 × 0.25 | 3458.3 rpm (rounded from 3458.25) |

Enter `200` in the ID filter and use the arrow keys to compare adjacent frames. Select **Graph** beside `OilP` to add oil pressure. You can also filter by ID range, excluded ID, channel, direction, frame type or payload pattern such as `?? 22 F1 90`.

## 4. Event Markers

Markers are named, colored points in time: "IG ON", "Brake ON", "CAN Timeout". They stay in place while you zoom, appear on every graph lane and in the trace, and travel with the workspace file. They are separate from cursors A and B.

![Seven event markers on the driving recording and the marker panel](docs/screenshots/markers-en.png)

To try it with the sample files, open `testdata/graph/many.dbc` and `testdata/graph/many.asc`, then choose **Export → Import Markers (JSON / CSV)** and select `testdata/markers/many_markers.json`. Or [open the demo with seven markers](https://tanauu.github.io/VehBusLens/?lang=en&view=markers) and [trim around CAN Timeout](https://tanauu.github.io/VehBusLens/?lang=en&view=trim).

| Add a marker | How |
| --- | --- |
| At cursor A or B | Press **M** (cursor A), or right-click the graph and choose **Add a marker at cursor B** |
| At any time | Right-click the graph or a trace row, or choose **＋ Add Marker** and type the time (6 decimals) |
| From analysis results | **Markers → Make markers from analysis results**: signal condition intervals, anomalies, UDS/OBD replies, Ethernet records or the current trace search. The count is shown before anything is created |

- Each marker has a title, a multi-line comment, a category, a color, created and updated times, and **visible** and **locked** flags. Locked markers cannot be moved, edited or deleted.
- Categories: General (blue), Normal (green), Warning (orange), Error (red), Review (purple), Other (grey). Rename them or change their colors under **Markers → Category names and colours**.
- Graph: dashed lines in the marker color, with flags and names in a strip above the lanes. Labels move to a second row or are shortened instead of overlapping. Hover for details, double-click to edit, drag a flag to move it.
- Trace: the frame at the marker time (or the nearest frame) gets a ⚑ flag and the marker color. When a filter hides that frame, the jump says so and keeps the original time.
- **⚑ Markers** opens the panel: sort, category filter, search, previous and next, Δt between two checked markers, duplicate, delete, delete all (with confirmation), and jump to the graph or the trace.
- **Export → Export Markers (JSON / CSV)** saves JSON or CSV. The file records the log name, size, frame count and duration. Importing onto a different log shows a warning before anything changes.
- Markers are saved in the workspace JSON. Workspaces from v2.3 open unchanged. **Graph PNG** can include or leave out the markers.
- BLF files written by **Trim Log** carry the markers as GLOBAL_MARKER objects. When such a BLF is opened, its markers are loaded too.

| Key (graph and trace) | Action |
| --- | --- |
| M | Add a marker at cursor A (or at the selected trace row) |
| Shift + → / Shift + ← | Next / previous marker |
| Enter | Edit the selected marker |
| Delete | Delete the selected marker (unless locked) |
| Esc | Close the menu, dialog or panel |

Shortcuts are ignored while you type in a text field.

## 5. Log Trimming & Extraction

**✂ Trim Log** writes part of the open log as a new file. The original file is never changed, and the log is not read again.

![Trim dialog around the CAN Timeout marker with the range shaded on the graph](docs/screenshots/trim-en.png)

| Range | Description |
| --- | --- |
| Start / End | Type the times |
| Cursor A–B | Between the two graph cursors |
| Visible range | The time range shown on the graph |
| Marker to marker | Between two markers |
| Around marker | Before and after one or more markers. Presets 1, 5, 10, 30 and 60 s, or any value |
| Around frame | Before and after the selected trace row |
| Signal condition | Each interval where the trace condition is true |
| Full range | The whole log, for example to change the format or keep only some frames |

The boundary frames are included at both ends. Ranges beyond the log are clamped, and the dialog shows the range that will be written. Overlapping ranges can be merged.

| Frames to write | Formats and time |
| --- | --- |
| All frames, current filter result, selected CAN IDs, selected channels, CAN only (classic), CAN FD only, Ethernet only, frames with the graph signals | **BLF** (binary, zlib compressed), **ASC** and **CSV**. Timestamps can stay as in the original or start at 0 s. An optional JSON side file records the range, settings and markers |

- Before writing, the dialog shows the original and new duration, frame counts, IDs, channels, the estimated size and a warning for anything that cannot be kept. The range is shaded on the graph.
- Kept in ASC and BLF: timestamp, ID, 11/29-bit, channel, DLC, payload, Rx/Tx, CAN FD, BRS, ESI, error frames, remote frames, Ethernet frames and their order.
- With several ranges, write one file per range, or a ZIP. File names are numbered or use the marker title. A `list.csv` with each file and its range is added.
- Writing shows progress and can be cancelled. Afterwards you can continue, open the trimmed log (keeping the databases, graph signals and markers), or, in the desktop app, open the folder.
- The BLF writer is real binary BLF, not a renamed ASC. Tests read the files back with [python-can](https://github.com/hardbyte/python-can) and compare every frame with the source (`tests/gen/blf_check.py`).

Limits:

- ASC and CSV store microseconds (6 decimals). BLF keeps the nanosecond timestamps of the source.
- Side information the viewer does not read is written as 0: bit timing, frame length in ns, CRC, Ethernet FCS, and error codes and positions.
- Transmit requests (TxRq) and unsupported objects (LIN, FlexRay, …) were left out when the log was read, so they are not written. The dialog lists them.
- A browser without CompressionStream writes an uncompressed BLF. It is valid, only larger.
- CSV is for spreadsheets. The viewer cannot open it again; use ASC or BLF for that.

## 6. Signal-based Filtering

[Open the filtered graph](https://tanauu.github.io/VehBusLens/?lang=en&view=filter) to find intervals above 100 km/h with the brake off. To reproduce the result, enter this expression in **Signal condition** on the Trace tab and press Enter.

```text
VehSpeed > 100 and Brake == 0
```

The two intervals run from **4.640 to 8.701 s** and **11.001 to 11.080 s**, totaling 4.140 seconds. The trace keeps only frames in matching intervals. The graph shades those intervals. Use the condition arrows to jump between them. Clear the expression and press Enter to reset.

![Highlighted intervals where both conditions are true](docs/screenshots/filter-en.png)

## 7. Custom Signal Decoding

[Open the custom signal editor](https://tanauu.github.io/VehBusLens/?lang=en&view=custom). ID `0x321` has no DBC definition. It carries a copy of vehicle speed every 100 ms so you can check your decoding against a known signal.

| Start bit | Length | Byte order | Sign | Factor | Offset | Name / unit |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 16 | Intel | unsigned | 0.01 | 0 | `SpeedCopy [km/h]` |

Add the signal to the graph and compare it with `VehSpeed`, sampled every 10 ms. Frame `0x321` at 12.503 s and frame `0x200` at 12.500 s both decode to 89.92 km/h.

![Custom bit field and scaling settings](docs/screenshots/custom-en.png)

## 8. CAN Statistics & Bus Load

[Open ID statistics](https://tanauu.github.io/VehBusLens/?lang=en&view=stats) to compare frame intervals and jitter by channel and identifier. Click a row to isolate that ID in the trace. Channel 2 carries 12-byte CAN FD frames on `0x420`.

Select a 10 ms, 100 ms or 1 s window to compare bus load. Estimates depend on nominal and FD data bit rates. Check both against the recording setup.

<details>
<summary>View channel load and timing by ID</summary>

![Channel load and CAN timing statistics](docs/screenshots/stats-en.png)

</details>

## 9. Workspace Management

[Open the save dialog](https://tanauu.github.io/VehBusLens/?lang=en&view=workspace) or select **Export → Save work to a file…**. The JSON stores signal selections, the time range, cursors, filters and database assignments.

- Database contents are excluded by default. Include them only when the recipient may receive the original definitions.
- Use **Open a work file**, then reopen the original log and any required databases. The JSON does not contain the recording.
- The standalone viewer also saves work in the browser. The online demo disables automatic workspace restoration.

<details>
<summary>View the database sharing options</summary>

![Workspace export settings](docs/screenshots/workspace-en.png)

</details>

## 10. Export Functions

[Open the export menu](https://tanauu.github.io/VehBusLens/?lang=en&view=export). To create a smaller log, filter the trace to ID `200`, export it as ASC and reopen the result.

| Content | Formats |
| --- | --- |
| Filtered CAN trace | ASC, CSV |
| Graph | PNG image (markers optional), CSV values |
| Part of the log (Trim Log) | BLF, ASC, CSV, JSON side file, ZIP |
| Markers | JSON, CSV |
| ID statistics, diagnostics, visible Ethernet records | CSV |
| Workspace (with markers) | JSON |

## 11. Supported Protocols

| Layer | What v2.5 reads or displays |
| --- | --- |
| Recording | Vector ASC and BLF, including supported Ethernet frame records. Writes ASC and BLF (CAN, CAN FD, error, Ethernet, markers) |
| Measurement data | ASAM MDF 3.00–3.30 (`.dat`, `.mdf`) and MDF 4.00–4.20 (`.mf4`) from ETAS INCA and other tools: signals, units, ECU, rasters, conversions, events. Read only |
| CAN / CAN FD | 11-bit and 29-bit identifiers, timing, bus-load estimates and signal plots |
| DBC / AUTOSAR ARXML | CAN definitions, cluster mapping, container and multiplexed I-PDUs |
| ISO-TP / UDS / OBD | Normal addressing, reassembled payloads, services, negative replies and pending responses |
| Ethernet / IP | VLAN, IPv4 and IPv6, UDP, TCP, fragment and sequence checks |
| SOME/IP / SD / TP | Requests, replies, service offers, subscriptions and segment reassembly |
| DoIP | Routing activation, diagnostic messages and negative acknowledgements |

## 12. UDS / OBD / J1939 / Ethernet

| View | Try it in the recording |
| --- | --- |
| [UDS / OBD](https://tanauu.github.io/VehBusLens/?lang=en&view=diag) | Compare the OBD speed request at 2.006 s with the VIN request at 12.506 s. The latter receives NRC `0x78`, followed by a reassembled ISO-TP positive response at 12.726 s. |
| [Extended ID](https://tanauu.github.io/VehBusLens/?lang=en&view=ext) | Inspect `18FEF180`. The J1939-style breakdown shows PGN `FEF1` and source address `80`. Filter by PGN, SA or DA. |
| [SOME/IP](https://tanauu.github.io/VehBusLens/?lang=en&view=eth) | Select `1234.8001` to inspect VehicleSpeed decoded with ARXML. This synthetic signal is independent of the CAN speed signal. |
| [DoIP](https://tanauu.github.io/VehBusLens/?lang=en&view=doip) | Compare requests, replies and acknowledgements. Use **Decode report** to investigate records that could not be decoded. |

<details>
<summary>View diagnostic traffic and Ethernet details</summary>

![Diagnostic requests and replies](docs/screenshots/diag-en.png)

![SOME/IP message details](docs/screenshots/eth-en.png)

</details>

## 13. Automatic Anomaly Detection

[Review flagged events](https://tanauu.github.io/VehBusLens/?lang=en&view=anom) and cross-check the negative response `7F 22 31` at 20.026 s against Diagnostics. This optional view also flags gaps and timeouts. Verify findings against the trace. Identical SOME/IP identifiers and addresses across channels can be matched together, and a late StopOffer can hide an earlier TTL expiry.

## 14. Measurement Data (ETAS INCA MDF 3 / MDF 4)

New in v2.5. **Open log** accepts `.mf4`, `.dat` and `.mdf` (detected from the file header, not the extension). The graph tab opens with a signal list instead of the DBC selection. Try it with [`testdata/mdf/drive_sample.mf4`](testdata/mdf/README.md).

- **Find signals** by name, description, unit or ECU (not case-sensitive), and filter by **ECU / device** and **Raster** (5 ms, 10 ms, 100 ms, Event…). Click several signals, then **Add to graph**; double-click adds one at once.
- Signals with the same name from another ECU or raster stay separate and are labelled `Name (ECU · raster)`. Greyed-out signals cannot be shown; the reason appears when you point at them.
- Each signal keeps its own sample times; nothing is resampled. Invalid samples are gaps, not zeros. Between samples the cursor shows the previous value, and after the last sample no value. Statistics between A and B use the original samples.
- Value-to-text signals such as a gear show `D` in the band and `3 (D)` at the cursor. MDF 4 events become markers of the category **MDF event**.
- **Export → Graph values as CSV**: whole file, visible range, A–B or between two markers, in the long layout `Time[s],Signal,Value,Unit,ECU` or the wide layout `Time[s],EngineSpeed[rpm],…` (empty cells where a signal has no sample).
- Workspaces remember the file, the signals (by DG/CG/CN, name, ECU and raster), view, cursors and markers, but not the file itself; open the same file again to restore.
- Reading runs in a background worker with progress and **Cancel**. 900 MB files with 1000 signals open in under a second; only the signals you add are read.
- CAN-only views (trace, statistics, diagnostics, Ethernet, anomalies) and **Trim log** are disabled for MDF files. Bus logging (raw CAN frames) inside MF4, writing MDF and opening several files at once are not supported.

Versions, data types, conversions, limits and measurements: [docs/v2.5.md](docs/v2.5.md).

## 15. License

[MIT License](LICENSE) © 2026 tanauu
