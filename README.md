# Car COM Viewer

**English** · [日本語](README.ja.md) · [v2.3](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.3) · [MIT](LICENSE)

Plot signals from a BLF or ASC recording in a desktop browser. Pick a point on the graph and inspect the corresponding CAN frame, raw bytes and decoded values in the trace.

**[Try the live demo](https://tanauu.github.io/Car-COM-Viewer/)** · [Download the viewer](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_v2.3.html) · [Sample ASC](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/graph/many.asc) · [Matching DBC](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/graph/many.dbc)

## 1. Compare signals on the graph

The demo loads 4,800 synthetic frames over 30 seconds. Vehicle speed, engine speed, throttle, gear and brake state share a time axis.

![Vehicle speed, engine speed, throttle, gear and brake state on a shared timeline](docs/screenshots/graph-en.png)

- Click a waveform to move the cursor. Drag across an interval to zoom in.
- Add cursor B to compare the minimum, maximum and mean across an interval.
- Search for `Torque` and select the result to add another signal.

## 2. Check the original frame in the trace

The demo starts at **12.500 s**. Click **Show this time in trace** to select `0x200 Powertrain` on channel 1. If you moved the cursor, enter `12.5` in the trace time field and press Enter.

![Powertrain frame selected in the trace with decoded signals](docs/screenshots/trace-en.png)

The payload is `20 23 09 36 10 82 3B 4F`. Read the first two pairs of bytes as little-endian integers and apply the DBC scale factors to check the graph.

| Signal | Bytes | Raw | Physical value |
| --- | --- | ---: | ---: |
| VehSpeed | `20 23` | 8992 | 89.92 km/h |
| EngRpm | `09 36` | 13833 | 3458.25 rpm (displayed as 3458.3) |

Enter `200` in the ID filter and use the arrow keys to compare successive frames. Click **Graph** beside `OilP` in the details panel to plot oil pressure.

## Open your own recording

1. Save the standalone HTML file and open it in Chrome or Edge. No installation is required. Use the flag button to switch languages.
2. Drop a BLF or ASC file into the window. The trace shows timestamps, IDs and data even without a database.
3. Add a DBC or ARXML, check its channel assignment, then choose signals from the trace details or the graph search box.

Processing runs locally. The standard viewer requests optional Google Fonts when online. For sensitive logs, use a local copy offline and follow your organization's data rules. Settings and workspaces may persist in the browser.

### Optional checks

Use **Anomalies** to flag message gaps or delayed responses for investigation. See the [Ethernet example](testdata/ethernet_anomaly/README.md).

## Format and protocol coverage

| Layer | What v2.3 reads or displays |
| --- | --- |
| Recording | Vector ASC and BLF, including supported Ethernet frame records |
| CAN / CAN FD | 11-bit and 29-bit identifiers, timing, bus-load estimates and signal plots |
| DBC / AUTOSAR ARXML | CAN definitions, cluster mapping, container and multiplexed I-PDUs |
| ISO-TP / UDS / OBD | Normal addressing, reassembled payloads, services, negative replies and pending responses |
| Ethernet / IP | VLAN, IPv4 and IPv6, UDP, TCP, fragment and sequence checks |
| SOME/IP / SD / TP | Requests, replies, service offers, subscriptions and segment reassembly |
| DoIP | Routing activation, diagnostic messages and negative acknowledgements |

**Limits.** This is an offline viewer. Database coverage depends on the supplied definitions. Cross-check findings against the raw trace. Identical SOME/IP identifiers and addresses on different channels can be matched together. A late StopOffer can hide an earlier TTL expiry.

## Demo and development

Run `node scripts/drive-demo.cjs` from the repository root and open `_site/index.html` for a self-contained example using only synthetic data. [Release notes](docs/v2.3.md) · [Regression tests](tests/README.md)

[MIT License](LICENSE) © 2026 tanauu
