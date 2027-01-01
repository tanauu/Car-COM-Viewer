# Changelog / 変更履歴

## v2.5 — ETAS INCA measurement data (MDF 3 / MDF 4) / 計測データ（MDF）の表示

Web (`VehBusLens_v2.5.html`), Windows x64 and macOS. Japanese and English. Works offline; no new external dependencies (MDF reading is in the HTML; asammdf is used only to make test data). Details: [docs/v2.5.md](docs/v2.5.md).

### Added / 追加

- Open **ASAM MDF 3** (`.dat`, `.mdf`; 3.00–3.30) and **MDF 4** (`.mf4`; 4.00–4.20, 4.3 best effort) from **Open log** or by dropping. Detected from the file header, not the extension; non-MDF `.dat`, unsupported versions and broken files give a message and keep the current file.
  MDF 3・MDF 4 を開く。拡張子でなく中身で見分け、MDF でない `.dat`・未対応の版・壊れたファイルは知らせを出して今のファイルのまま。
- MDF signals live in their own measurement store, never as pseudo CAN frames. Signal list in the graph panel: search (name, description, unit, ECU; Japanese too), ECU / device and raster filters, multi-select, same-name signals kept apart as `Name (ECU · raster)`, unsupported signals greyed out with the reason.
  信号の一覧（検索・ECU・ラスタ・複数選択・同じ名前の区別・未対応の理由）。CAN のフレームにはしない。
- Reading: sorted/unsorted records, VLSD, invalidation bits, DT/DZ/DL/HL, Deflate and transposed Deflate, MDF 4.2 column storage (LD/DV/DI); integers 1–64 bit LE/BE, float, strings; linear, rational, polynomial, tables, value/range-to-text, bit fields and formulas (own parser, no `eval`).
- Graph: each signal on its own time axis (no resampling), gaps for invalid samples, no value after the last sample, text bands for enums and strings, 256-sample min/max aggregate for long signals. Cursors A/B and interval statistics from the original samples.
  信号ごとの時刻のまま表示。無効なサンプルは線を切る。統計は元のサンプルから。
- MDF 4 EV events become markers of the new category **MDF event** (`source: "mdf"` in marker JSON).
- CSV for MDF: whole file, visible range, A–B or between markers; long (`Time[s],Signal,Value,Unit,ECU`) or wide (`Time[s],EngineSpeed[rpm],…`, empty cells by default); UTF-8 with BOM.
- Large files: header and channel list only on open, values per channel group on demand in a Web Worker with progress and cancel, 768 MB value cache, up to 50 signals on the graph. 900 MB / 1000 signals opens in about 0.3 s.
- Workspaces store the MDF identity and the graph signals (DG/CG/CN, name, ECU, raster), not the file.
- Sample measurements `testdata/mdf/` (also in the Windows build); offline MDF demo `node scripts/build-demo.cjs mdf`.
- Tests: `mdfcore` (values vs asammdf 8.8.35 for MDF 3.00–4.20, edge cases, broken files, formulas), `mdf` (browser UI); MDF in `desktop_smoke.py`; generators in `tests/gen/mdf_*.py`.

### Changed / 変更

- File name `VehBusLens_v2.5.html`; title, header and desktop builds say v2.5 (Windows version 2.5.0.0, macOS 2.5).
- For MDF files the CAN/Ethernet-only tabs, export entries and **Trim log** are disabled with a tooltip; the graph tab opens after loading.
- The marker categories gain **MDF event** (7 instead of 6).

### Not supported / 対応していないもの

Bus logging (raw CAN/LIN/FlexRay/Ethernet frames) inside MF4, writing or trimming MDF, several MDF files at once, A2L, computed signals, arrays and structures, Zstandard/LZ4 compression, text-to-value and text-to-text conversions.

## v2.4 — Renamed to VehBusLens / 製品名を VehBusLens に変更

Car COM Viewer has been renamed to **VehBusLens** — Automotive Network & Signal Analyzer. Analysis features, file formats and the icon are unchanged.
製品名を Car COM Viewer から **VehBusLens** に変えました。解析機能・ファイル形式・アイコンは変わりません。

- Files / ファイル名: `Car_COM_Viewer_v2.4.html` → `VehBusLens_v2.4.html`, `CarCOMViewer.exe` → `VehBusLens.exe`, `Car COM Viewer.app` → `VehBusLens.app`, icons `CarCOMViewer.*` → `VehBusLens.*`. Downloads `VehBusLens-v2.4-Windows-x64.zip`, `VehBusLens-v2.4-macOS.zip`, `VehBusLens-v2.4-SampleData.zip`.
- Header: icon, **VehBusLens**, `v2.4` and the subtitle (hidden on narrow screens). Title "VehBusLens v2.4", or "VehBusLens v2.4 — <log>" with a log, in the browser, Windows and macOS.
  ヘッダーにアイコン・名前・版・副題（狭い画面では副題を隠す）。題名は「VehBusLens v2.4」、ログを開くと「VehBusLens v2.4 — ファイル名」。
- Windows: version resource (ProductName, FileDescription, OriginalFilename, InternalName), AppUserModelID `tanauu.VehBusLens`. macOS: bundle `io.github.tanauu.vehbuslens`, menu bar name VehBusLens, log in `~/Library/Logs/VehBusLens`.
- Compatibility / 互換: workspaces and marker JSON/CSV written by Car COM Viewer open unchanged; new files say VehBusLens with the same format version. The desktop app copies the Car COM Viewer settings and browser storage once on its first start, without changing or deleting them (see [DESKTOP.md](DESKTOP.md#upgrading-from-car-com-viewer)).
  旧名の作業ファイル・マーカーをそのまま開ける。デスクトップ版は初回起動時に Car COM Viewer の設定と保存領域を一度だけコピー（元は消さない）。
- Web page: `<meta name="application-name">`, description and Open Graph tags. Repository `tanauu/VehBusLens`, demo <https://tanauu.github.io/VehBusLens/>.
- Tests: `tests/cases/rename.js`, `tests/desktop_migration.py` (Linux, Windows and macOS in CI); old-name marker files kept in `testdata/markers/legacy/`.
- Header: navy-to-blue gradient with translucent buttons; "Open log" in white. Same in light and dark mode. Icon and layout unchanged.
  ヘッダーを濃紺から青へのグラデーションにし、ボタンを半透明に（「ログを開く」は白）。ライト・ダークとも同じ。アイコンと配置は変わらない。
- Fixed / 修正: the marker panel now scrolls as a whole when its sections don't fit, so "Category names and colours" and "Reset" can be reached on low screens (test `mkpanel`).
  マーカー管理のパネルで、低い画面でも「カテゴリーの名前と色」と「既定に戻す」まで下にスクロールできるようにした。

## v2.4 — Event markers and log trimming / イベントマーカーとログの切り出し (as Car COM Viewer)

Web (`Car_COM_Viewer_v2.4.html`), Windows x64 and macOS. Japanese and English. Works offline; no new external dependencies.

### Added / 追加

**Event markers / イベントマーカー**

- Markers with time (6 decimals), title, multi-line comment, category, color, created / updated time, visible and locked flags.
  時刻（小数6桁）・名前・複数行のコメント・分類・色・作成／更新日時・表示・ロックを持つマーカー。
- Six categories (General, Normal, Warning, Error, Review, Other) with editable names and colors.
  6つの分類（一般・正常・注意・異常・確認事項・その他）。名前と色は変更可能。
- Add at cursor A / B, from the graph or trace context menu, with **＋ Add Marker**, by typing a time, or with the **M** key.
  カーソルA・B、グラフ・トレースの右クリック、「＋ マーカー追加」、時刻の入力、**M** キーで追加。
- Graph: dashed line on every lane, flag strip with labels that never overlap, hover details, double-click to edit, drag to move (not when locked), category show / hide.
  グラフ: すべての段に破線、重ならないラベルの帯、ポイントで詳細、ダブルクリックで編集、ドラッグで移動（ロック中は不可）、分類ごとの表示切り替え。
- Trace: ⚑ flag and row color, tooltip, jump to the graph; nearest frame when no frame is at the marker time; a notice when a filter hides the frame.
  トレース: ⚑ と行の色、ツールチップ、グラフへの移動。ちょうどのフレームが無ければいちばん近いフレーム、フィルターで隠れているときは知らせる。
- Marker panel: sort, category filter, search, previous / next, Δt, duplicate, delete, delete all with confirmation, jump, trim around a marker.
  マーカー管理: 並べ替え・分類の絞り込み・検索・前／次・Δt・複製・削除・確認付きのすべて削除・移動・前後の切り出し。
- Shortcuts: M, Shift + → / ←, Enter, Delete, Esc (ignored while typing).
  ショートカット: M、Shift + → / ←、Enter、Delete、Esc（入力中は無効）。
- Markers from analysis results: signal condition, anomalies, UDS / OBD, Ethernet, trace search (count shown and confirmed first).
  解析結果から作成: 信号の条件・異常候補・UDS／OBD・Ethernet・トレース検索（先に件数を確認）。
- Saved in the workspace; JSON and CSV export / import with the log identity (name, size, frame count, duration) and a warning for another log. Graph PNG with or without markers.
  作業ファイルに保存。ログの同一性（名前・サイズ・フレーム数・長さ）付きのJSON・CSVの出力と読み込み、別のログなら警告。グラフのPNGにマーカーを入れるか選択。

**Log trimming / ログの切り出し**

- Ranges: Start / End, Cursor A–B, Visible range, Marker to marker, Around marker (1 / 5 / 10 / 30 / 60 s or custom), Around frame, Signal condition, Full range. Both boundaries included; clamped to the log; overlaps can be merged.
  範囲: 開始・終了、カーソルA–B、表示範囲、マーカー間、マーカーの前後（1／5／10／30／60秒・任意）、フレームの前後、信号の条件、ログ全体。両端を含み、ログの中に収め、重なりはまとめられる。
- Frames: all, current filter result, selected IDs, selected channels, CAN only, CAN FD only, Ethernet only, frames with the graph signals.
  対象: 全フレーム、フィルターの結果、指定ID、指定チャンネル、CANだけ、CAN FDだけ、Ethernetだけ、グラフの信号を含むフレーム。
- Formats: binary BLF (zlib), ASC, CSV, plus an optional JSON side file with the range, settings and markers. Original or reset timestamps.
  形式: バイナリBLF（zlib）・ASC・CSV、範囲・設定・マーカーのJSON。時刻は元のまま／0秒から。
- BLF keeps ID, 11 / 29 bit, channel, DLC, payload, Rx / Tx, CAN FD, BRS, ESI, error and remote frames, Ethernet frames, order and nanosecond timestamps, and writes markers as GLOBAL_MARKER. Markers in a BLF are read back.
  BLFはID・標準／拡張・チャンネル・DLC・データ・Rx／Tx・CAN FD・BRS・ESI・エラー・リモート・Ethernet・並び順・ns の時刻を保ち、マーカーを GLOBAL_MARKER として書く。BLFのマーカーも読み込む。
- Preview with durations, frame / ID / channel counts, estimated size, excluded data and warnings; range shading on the graph.
  書く前の確認（長さ・フレーム数・ID数・チャンネル数・推定サイズ・除外・警告）とグラフの色付け。
- Several ranges: one file each or a ZIP, numbered or marker-named, with `list.csv`. Progress and cancel.
  複数の範囲: 範囲ごとのファイルかZIP、連番かマーカー名、`list.csv` 付き。進み具合と取り消し。
- After writing: continue, open the trimmed log (databases, graph signals and markers kept), or open the folder (desktop).
  書いた後: 続ける、切り出したログを開く（DB・信号・マーカーを保つ）、フォルダを開く（デスクトップ版）。

**Desktop / デスクトップ版**

- .blf and .zip files through the save dialog; **Open the folder** after a trim.
  .blf・.zip を保存ダイアログで保存。切り出し後に「保存先のフォルダを開く」。
- macOS build artifact `Car-COM-Viewer-v2.4-macOS`; Windows artifact renamed `Car-COM-Viewer-v2.4-Windows-x64`.
  macOSのビルド成果物 `Car-COM-Viewer-v2.4-macOS`、Windowsは `Car-COM-Viewer-v2.4-Windows-x64` に改名。

**Tests and samples / テストと見本**

- `tests/cases/markers.js`, `tests/cases/trim.js`, `testdata/trim/trim_mix.asc`, `testdata/markers/*`.
- `tests/gen/blf_check.py`: python-can reads every BLF the viewer writes and compares it frame by frame with the source (CI job `blf-check`).
  python-can で書いたBLFを読み、元のログとフレームごとに比較（CIの `blf-check`）。
- Online demo: seven markers (IG ON, Acceleration Start, Gear Change, High Speed, Brake ON, CAN Timeout, Recovery), `?view=markers` and `?view=trim`. The demo log now has a 1.5 s gap of Chassis (0x220) for the CAN Timeout marker.
  オンラインデモ: 7つのマーカーと `?view=markers`・`?view=trim`。CAN Timeout のため、デモのログで Chassis（0x220）が1.5秒止まるようにした。

### Changed / 変更

- `Car_COM_Viewer_v2.3.html` → `Car_COM_Viewer_v2.4.html`. Workspaces from v2.3 open unchanged (no markers).
  v2.3の作業ファイルはそのまま開ける（マーカーなし）。
- The A–B statistics table under the graph can be folded with **Hide table ▴** while cursor B stays; the choice is remembered.
  グラフの下の A–B 区間の表を「表を隠す ▴」でたためる（B は残る。状態は記憶）。
- The graph toolbar has **Add Marker**, **Markers** and **Trim Log**. The marker strip above the lanes appears only when there are markers.
  グラフの上に「マーカー追加」「マーカー管理」「ログ切り出し」。段の上のマーカーの帯は、マーカーがあるときだけ表示。

### Known limitations / 既知の制限

See [docs/v2.4.md](docs/v2.4.md#known-limitations--既知の制限).

## v2.3 and earlier / v2.3 以前

See the [releases](https://github.com/tanauu/VehBusLens/releases) and [docs/v2.3.md](docs/v2.3.md).
