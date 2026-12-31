# Car COM Viewer Desktop · Python

**[Desktop setup and launch instructions](DESKTOP.md#quick-start)** · [Download Python source ZIP](https://github.com/tanauu/Car-COM-Viewer/archive/refs/heads/python-desktop.zip)

This branch runs the v2.4 viewer (`Car_COM_Viewer_v2.4.html`) in a PySide6 desktop window. v2.4 adds [event markers](#4-event-markers) and [log trimming](#5-log-trimming--extraction); see [CHANGELOG.md](CHANGELOG.md). The demo and HTML downloads below are the browser editions.

**English** · [日本語](README.ja.md)

Open a BLF or ASC log in a desktop browser. Plot signals, pick a moment on the graph, then check the original CAN bytes in the trace. Load DBC or AUTOSAR ARXML definitions, or decode a bit field yourself.

## 1. Online Demo / Download

**[Open the driving demo](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=graph)** · [Download the standalone HTML](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.4/Car_COM_Viewer_v2.4.html) · [v2.4 release](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.4) (Windows x64 and macOS downloads, sample files)

The demo opens five signals from a synthetic 30-second recording. Each walkthrough link reopens the same recording in a different view. Save work you want to keep as JSON before following another link.

| Goal | How to start |
| --- | --- |
| Reproduce the demo locally | Save [drive.asc](https://tanauu.github.io/Car-COM-Viewer/drive.asc), [many.dbc](https://tanauu.github.io/Car-COM-Viewer/many.dbc) and [eth.arxml](https://tanauu.github.io/Car-COM-Viewer/eth.arxml). Open the two databases and the recording in the standalone viewer. |
| Inspect your own log | Open the downloaded HTML in Chrome or Edge. Drop in your log and use **DB manager** to assign the correct database to each channel. |

Processing runs in your browser. The standalone viewer requests optional Google Fonts when online. For sensitive recordings, use a local copy offline and follow your organization's data rules.

## 2. Signal Graph Analysis

[Open the graph](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=graph) to compare vehicle speed, engine speed, throttle, gear and brake state on one timeline. Start by comparing engine speed and vehicle speed around a gear change.

![Five signals on the driving timeline with a cursor at 12.500 seconds](docs/screenshots/graph-en.png)

- Click to place the cursor, drag over an interval to zoom in and double-click to fit the full recording.
- Choose **Place B** to inspect the minimum, maximum and mean between two cursors. **Hide table ▴** folds the table away and keeps cursor B; the choice is remembered.
- Type `Torque` in **Search signals** and select the result. Drag signals to reorder them or switch between lines and state bands.

## 3. CAN Trace Analysis

At the initial **12.500 s** cursor, select **Show this time in trace** or [open the selected frame](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=trace). The payload of `0x200 Powertrain` on channel 1 is `20 23 09 36 10 82 3B 4F`.

![Trace selection and decoded Powertrain details](docs/screenshots/trace-en.png)

| Signal | Bytes | Little-endian calculation | Display |
| --- | --- | --- | --- |
| VehSpeed | `20 23` | 8992 × 0.01 | 89.92 km/h |
| EngRpm | `09 36` | 13833 × 0.25 | 3458.3 rpm (rounded from 3458.25) |

Enter `200` in the ID filter and use the arrow keys to compare adjacent frames. Select **Graph** beside `OilP` to add oil pressure. You can also filter by ID range, excluded ID, channel, direction, frame type or payload pattern such as `?? 22 F1 90`.

## 4. Event Markers

Markers are named, colored points in time: "IG ON", "Brake ON", "CAN Timeout". They stay in place while you zoom, appear on every graph lane and in the trace, and travel with the workspace file. They are separate from cursors A and B.

![Seven event markers on the driving recording and the marker panel](docs/screenshots/markers-en.png)

To try it with the sample files, open `testdata/graph/many.dbc` and `testdata/graph/many.asc`, then choose **Export → Import Markers (JSON / CSV)** and select `testdata/markers/many_markers.json`. Or [open the demo with seven markers](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=markers) and [trim around CAN Timeout](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=trim).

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

[Open the filtered graph](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=filter) to find intervals above 100 km/h with the brake off. To reproduce the result, enter this expression in **Signal condition** on the Trace tab and press Enter.

```text
VehSpeed > 100 and Brake == 0
```

The two intervals run from **4.640 to 8.701 s** and **11.001 to 11.080 s**, totaling 4.140 seconds. The trace keeps only frames in matching intervals. The graph shades those intervals. Use the condition arrows to jump between them. Clear the expression and press Enter to reset.

![Highlighted intervals where both conditions are true](docs/screenshots/filter-en.png)

## 7. Custom Signal Decoding

[Open the custom signal editor](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=custom). ID `0x321` has no DBC definition. It carries a copy of vehicle speed every 100 ms so you can check your decoding against a known signal.

| Start bit | Length | Byte order | Sign | Factor | Offset | Name / unit |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 16 | Intel | unsigned | 0.01 | 0 | `SpeedCopy [km/h]` |

Add the signal to the graph and compare it with `VehSpeed`, sampled every 10 ms. Frame `0x321` at 12.503 s and frame `0x200` at 12.500 s both decode to 89.92 km/h.

![Custom bit field and scaling settings](docs/screenshots/custom-en.png)

## 8. CAN Statistics & Bus Load

[Open ID statistics](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=stats) to compare frame intervals and jitter by channel and identifier. Click a row to isolate that ID in the trace. Channel 2 carries 12-byte CAN FD frames on `0x420`.

Select a 10 ms, 100 ms or 1 s window to compare bus load. Estimates depend on nominal and FD data bit rates. Check both against the recording setup.

<details>
<summary>View channel load and timing by ID</summary>

![Channel load and CAN timing statistics](docs/screenshots/stats-en.png)

</details>

## 9. Workspace Management

[Open the save dialog](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=workspace) or select **Export → Save work to a file…**. The JSON stores signal selections, the time range, cursors, filters and database assignments.

- Database contents are excluded by default. Include them only when the recipient may receive the original definitions.
- Use **Open a work file**, then reopen the original log and any required databases. The JSON does not contain the recording.
- The standalone viewer also saves work in the browser. The online demo disables automatic workspace restoration.

<details>
<summary>View the database sharing options</summary>

![Workspace export settings](docs/screenshots/workspace-en.png)

</details>

## 10. Export Functions

[Open the export menu](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=export). To create a smaller log, filter the trace to ID `200`, export it as ASC and reopen the result.

| Content | Formats |
| --- | --- |
| Filtered CAN trace | ASC, CSV |
| Graph | PNG image (markers optional), CSV values |
| Part of the log (Trim Log) | BLF, ASC, CSV, JSON side file, ZIP |
| Markers | JSON, CSV |
| ID statistics, diagnostics, visible Ethernet records | CSV |
| Workspace (with markers) | JSON |

## 11. Supported Protocols

| Layer | What v2.4 reads or displays |
| --- | --- |
| Recording | Vector ASC and BLF, including supported Ethernet frame records. Writes ASC and BLF (CAN, CAN FD, error, Ethernet, markers) |
| CAN / CAN FD | 11-bit and 29-bit identifiers, timing, bus-load estimates and signal plots |
| DBC / AUTOSAR ARXML | CAN definitions, cluster mapping, container and multiplexed I-PDUs |
| ISO-TP / UDS / OBD | Normal addressing, reassembled payloads, services, negative replies and pending responses |
| Ethernet / IP | VLAN, IPv4 and IPv6, UDP, TCP, fragment and sequence checks |
| SOME/IP / SD / TP | Requests, replies, service offers, subscriptions and segment reassembly |
| DoIP | Routing activation, diagnostic messages and negative acknowledgements |

## 12. UDS / OBD / J1939 / Ethernet

| View | Try it in the recording |
| --- | --- |
| [UDS / OBD](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=diag) | Compare the OBD speed request at 2.006 s with the VIN request at 12.506 s. The latter receives NRC `0x78`, followed by a reassembled ISO-TP positive response at 12.726 s. |
| [Extended ID](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=ext) | Inspect `18FEF180`. The J1939-style breakdown shows PGN `FEF1` and source address `80`. Filter by PGN, SA or DA. |
| [SOME/IP](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=eth) | Select `1234.8001` to inspect VehicleSpeed decoded with ARXML. This synthetic signal is independent of the CAN speed signal. |
| [DoIP](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=doip) | Compare requests, replies and acknowledgements. Use **Decode report** to investigate records that could not be decoded. |

<details>
<summary>View diagnostic traffic and Ethernet details</summary>

![Diagnostic requests and replies](docs/screenshots/diag-en.png)

![SOME/IP message details](docs/screenshots/eth-en.png)

</details>

## 13. Automatic Anomaly Detection

[Review flagged events](https://tanauu.github.io/Car-COM-Viewer/?lang=en&view=anom) and cross-check the negative response `7F 22 31` at 20.026 s against Diagnostics. This optional view also flags gaps and timeouts. Verify findings against the trace. Identical SOME/IP identifiers and addresses across channels can be matched together, and a late StopOffer can hide an earlier TTL expiry.

## 14. License

[MIT License](LICENSE) © 2026 tanauu
