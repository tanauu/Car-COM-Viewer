# Car COM Viewer

**English** · [日本語](README.ja.md) · [Releases](https://github.com/tanauu/Car-COM-Viewer/releases) · [MIT](LICENSE)

Inspect CAN and Automotive Ethernet recordings in a desktop browser. Open a Vector BLF or ASC file, plot signals from DBC or AUTOSAR ARXML, and follow a diagnostic timeout back to its frame. No installation or CAN interface is required.

**[Try the live demo](https://tanauu.github.io/Car-COM-Viewer/)** · [Download v2.3](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_v2.3.html) · [Offline demo](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_demo.html)

The demo opens a synthetic log. The Anomalies badge counts 18 errors and warnings. The table also includes one informational row.

![Anomalies and DoIP refusal details](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/anomalies-en.png)

## Start with a recording

1. [Download the v2.3 HTML file](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/Car_COM_Viewer_v2.3.html) and open the saved file in Chrome or Edge. Use the flag button to switch from Japanese to English.
2. Drop a log onto the window. For CAN signal plots, also drop the matching DBC or ARXML and check channel assignments in the database panel.
3. Inspect the trace or open **Anomalies**. Select a finding to see its details and jump to the underlying frames.

Log processing runs locally. The original HTML requests optional Google Fonts when online. For sensitive logs, use a local copy offline and follow your organization's data rules. Browser settings and saved workspaces may persist between sessions.

## Try the Ethernet example

Use the [synthetic ASC](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/ethernet_anomaly/eth_anomaly.asc) or [equivalent BLF](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/ethernet_anomaly/eth_anomaly.blf). No database is needed. With all filters cleared and wait times of 5, 5 and 1 seconds, **Anomalies** shows 19 grouped findings (3 errors, 15 warnings, 1 informational).

| Time | What to inspect | Interpretation |
| --- | --- | --- |
| 1.003 s | `1234.0001` | The server replied with `E_NOT_READY`. |
| 2.100 s | `1234.0004` | The reply missed the one-second deadline. |
| 3.601 s | DoIP `1001→0E80` | Select **Show in the Ethernet tab** to inspect NACK 06 (target unreachable). |

Change **SOME/IP wait** to 2 seconds. The row for `1234.0004` disappears and 18 rows remain. The two unanswered requests for `1234.0002` still share one row. Reset the wait to 1 second when finished. [Fixture details](testdata/ethernet_anomaly/README.md) · [Expected results](tests/expected/ethanom.txt)

<details>
<summary>Inspect the original frame in the Ethernet tab</summary>

![Ethernet frame details](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/ethernet-en.png)

</details>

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

Run `node scripts/build-demo.cjs` from the repository root and open `_site/index.html` for a self-contained example using only synthetic data. [Release notes](docs/v2.3.md) · [Regression tests](tests/README.md)

[MIT License](LICENSE) © 2026 tanauu
