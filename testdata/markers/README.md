# Marker samples / マーカーの見本

| File | Log | Markers |
| --- | --- | --- |
| `many_markers.json`, `many_markers.csv` | `testdata/graph/many.asc` (+ `many.dbc`) | 5: IG ON 0.901, Acceleration Start 2.001, Gear Change 4.001, High Speed 4.640, Brake ON 8.701 |
| `drive_markers.json`, `drive_markers.csv` | `drive.asc` of the online demo (`node scripts/drive-demo.cjs` writes it to `_site/`) | the same 5 + CAN Timeout 9.512 (Chassis 0x220 stops) and Recovery 11.002 |

The times are where the sample signals change (Ignition, Gear, VehSpeed ≥ 100 km/h, Brake). Open the log, then **Export → Import Markers (JSON / CSV)**. Loading a file onto another log shows a warning first, because the files record the log name, size, frame count and duration. Remade with `node tests/gen/marker_samples.js`.

時刻はサンプルの信号が変わるところです（Ignition、Gear、VehSpeed ≥ 100 km/h、Brake）。ログを開いてから「エクスポート」→「マーカー読込（JSON・CSV）」で読み込みます。ファイルにはログの名前・サイズ・フレーム数・長さが入っているため、別のログに読み込むと先に警告します。`node tests/gen/marker_samples.js` で作り直せます。

CSV columns: `id,time_s,title,comment,category,color,visible,locked,created,updated` (UTF-8 with BOM; the first line `# VehBusLens markers,…` holds the log identity and may be removed).

`legacy/` keeps the same samples as written by Car COM Viewer (`"app": "Car COM Viewer"`, `# Car COM Viewer markers`), the product's former name. VehBusLens reads them unchanged; `tests/cases/rename.js` checks that.
