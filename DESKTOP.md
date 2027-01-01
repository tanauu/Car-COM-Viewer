# VehBusLens Desktop

The Windows and macOS editions of VehBusLens (formerly Car COM Viewer). 旧製品名：Car COM Viewer

[日本語](#起動方法) · [English](#quick-start) · [Car COM Viewer からの移行](#car-com-viewer-からの移行) · [Upgrading from Car COM Viewer](#upgrading-from-car-com-viewer) · [README](README.md)

## Windows x64 ポータブル版

Pythonをインストールせずに使う場合は、[v2.5 リリース](https://github.com/tanauu/VehBusLens/releases/tag/v2.5)から **VehBusLens-v2.5-Windows-x64.zip** をダウンロードしてください（GitHubへのログインは不要です）。最新の開発版は、GitHubにログインし、[Windowsビルド一覧](https://github.com/tanauu/VehBusLens/actions/workflows/windows-x64.yml)で成功した実行を開いてください。Artifacts から **VehBusLens-v2.5-Windows-x64** をダウンロードします（canalizerブランチの実行は「Branch: canalizer」で絞り込めます）。ソースコードのZIPとは別です。

1. ZIPを右クリックして「すべて展開」を選びます。
2. 展開した `VehBusLens` フォルダの **VehBusLens.exe** を起動します。同じ場所にある `_internal` は移動しないでください。
3. DB管理で `_internal/testdata/graph/many.dbc` を追加し、`_internal/testdata/graph/many.asc` を開くと動作を確認できます。

タスクバーとエクスプローラーには VehBusLens のアイコンが表示されます（プロパティの「詳細」の製品名も VehBusLens）。このビルドは未署名です。GitHub Actionsの成果物には保存期限があります。

## Windows x64 portable build

Download **VehBusLens-v2.5-Windows-x64.zip** (no GitHub sign-in needed) from the [v2.5 release](https://github.com/tanauu/VehBusLens/releases/tag/v2.5). For development builds, sign in to GitHub and open a successful [Windows build](https://github.com/tanauu/VehBusLens/actions/workflows/windows-x64.yml). Under Artifacts, download **VehBusLens-v2.5-Windows-x64** (filter the runs by branch `canalizer`). Extract the entire ZIP and run **VehBusLens.exe** in the `VehBusLens` folder, next to its `_internal` folder. The taskbar and Explorer show the VehBusLens icon. The sample files are under `_internal/testdata`. This unsigned build includes Python and Qt. Build artifacts expire.

## 起動方法

Python 3.12（64ビット）を推奨します。ZIPを展開し、`app.py` のあるフォルダでターミナルを開いてください。初回はPySide6とQt WebEngineをダウンロードします。

### Windows（PowerShell）

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

### macOSでFinderから起動する場合

[v2.5 リリース](https://github.com/tanauu/VehBusLens/releases/tag/v2.5)の **VehBusLens-v2.5-macOS.zip**（[macOSの検証ビルド](https://github.com/tanauu/VehBusLens/actions/workflows/macos-test.yml)の Artifacts と同じ）は、下の手順で作るアプリと同じものです。展開して「VehBusLens.app」をダブルクリックします。Finder・Dock・メニューバーには VehBusLens と表示されます。[uv](https://docs.astral.sh/uv/) のインストールが必要で、初回起動時に uv が Python と依存パッケージを取得します。

このアプリはAppleの開発者署名・公証を受けていないため、ダウンロードしたものを初めて開くと「Appleは、“VehBusLens.app”にMacに損害を与えたり、プライバシーを侵害する可能性のあるマルウェアが含まれていないことを検証できませんでした。」と表示されます。「完了」を押してから、次のどちらかで開いてください。

- **システム設定から（macOS 15以降はこの方法）**: 「システム設定」→「プライバシーとセキュリティ」を開き、下の「セキュリティ」にある「“VehBusLens.app”は開いていません」の「このまま開く」を押します。Macのパスワード（またはTouch ID）を入力し、もう一度表示される確認で「このまま開く」を選びます。2回目からは普通に起動します。macOS 14以前は、アプリを右クリック→「開く」でも開けます。
- **ターミナルから**: アプリを置いたフォルダで `xattr -dr com.apple.quarantine "VehBusLens.app"` を実行してから、ダブルクリックします。ダウンロードの印（隔離属性）を消すだけで、アプリの中身は変えません。

ZIPの中身は、このリポジトリの `make_macos_app.py` が作るものと同じです（起動用のシェルスクリプト、`app.py`、HTML、アイコン）。気になる場合は、下の方法で自分のMacでアプリを作ると、ダウンロードしたものではないためこの表示は出ません。


uv と Python 3.12 を利用できるMacでは、プロジェクト直下で一度だけ `python3 make_macos_app.py` を実行します。作成された `VehBusLens.app` をダブルクリックしてください。Dockにも追加できます。アプリにはその時点のソースをコピーします。更新時は出力先を指定して新しいアプリを作成できます。例は `python3 make_macos_app.py ViewerNew.app` です。初回の依存パッケージ取得にはインターネット接続が必要です。

### macOS / Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

2回目からは最後の1行だけで起動できます。Linuxではデスクトップ環境とQtのシステムライブラリが必要です。[Ubuntuのテスト設定](.github/workflows/python-desktop.yml)も参照してください。

## まず波形を表示する

1. 「DB管理」から `testdata/graph/many.dbc` を追加し、ダイアログを閉じます。
2. 「ログを開く」で `testdata/graph/many.asc` を選びます。4,800フレームの架空ログです。
3. 「グラフ」で `VehSpeed` と `EngRpm` を検索し、候補をクリックして追加します。波形をクリックして「この時刻をトレースで」を押します。
4. 「エクスポート」でフィルタ後のトレースをCSVに保存できます。保存場所はOSのダイアログで選びます。

Ethernetは `testdata/ethernet/eth.arxml` と `testdata/ethernet/eth.blf` で試せます。[詳しい解析例](README.ja.md)にあるオンラインデモは別の統合ログを使っています。

## デスクトップ操作

WindowsとLinuxはCtrl、macOSはCommandを押しながら次のキーを使います。

| キー | 操作 |
| --- | --- |
| 1 / 2 / 3 | トレース / 拡張ID / ID統計 |
| 4 / 5 | 異常検出 / グラフ |
| 6 / 7 | 診断 / Ethernet |
| + / − / 0 | 画面の拡大 / 縮小 / 等倍 |

Pythonがウィンドウ、保存先、ショートカットを管理します。描画と解析は同梱の `VehBusLens_v2.5.html` をQt WebEngineで実行します。HTMLは `app.py` と同じ場所に置いてください。外部ブラウザやローカルサーバーは不要です。

### v2.5: 計測データ（ETAS INCA の MDF 3 / MDF 4）

「ログを開く」やドロップで `.mf4`・`.dat`・`.mdf` を開けます。操作はブラウザ版と同じです（[README](README.ja.md#14-計測データetas-inca-の-mdf-3--mdf-4)、詳細は [docs/v2.5.md](docs/v2.5.md)）。読み込みは Qt WebEngine の中の Worker で行い、Python は使いません。CSV は OS の保存ダイアログで保存します。Windows 版の `_internal/testdata/mdf` にサンプル（`drive_sample.mf4`・`drive_sample.dat`）があります。大きなファイルではグラフに追加した信号の値だけをメモリに置きます（1 ms の信号 1 本・1 時間でおよそ 30 MB）。

### v2.4: マーカーとログ切り出し

ブラウザ版と同じ操作です（[README](README.ja.md#4-イベントマーカー)）。デスクトップ版では次の点が異なります。

- 切り出したBLF・ASC・CSV・ZIP、マーカーのJSON・CSVは、OSの保存ダイアログで保存先を選びます。入力したログは上書きしません。
- 書き終わると「保存先のフォルダを開く」でエクスプローラー／Finderを開けます。
- 「範囲ごとに別ファイル」では、ファイルごとに保存ダイアログが開きます。範囲が多いときはZIPが便利です。
- ショートカット M、Shift+←/→、Enter、Delete、Esc はブラウザ版と同じです（Ctrl／Commandは不要）。

Qtの専用プロファイルにDBや作業状態が保存されることがあります。共用PCでは「エクスポート」からブラウザの保存を消してください。ログを閉じるだけでは設定は残ります。

## Car COM Viewer からの移行

v2.4 で製品名を Car COM Viewer から VehBusLens に変えました。解析の機能とファイルの形式は変わっていません。

- **作業ファイル・マーカー**: Car COM Viewer で保存した作業ファイル（JSON）、マーカーの JSON・CSV（`"app": "Car COM Viewer"`、`# Car COM Viewer markers`）はそのまま開けます。新しく保存するファイルには VehBusLens と書かれます。形式の版（`v: 1`）は同じなので、新しいファイルも Car COM Viewer v2.4 で開けます。
- **デスクトップ版の設定**: VehBusLens を初めて起動したとき、Car COM Viewer の設定（ウィンドウの大きさと位置、最後に使った保存先）と、Qt のブラウザ保存領域（登録した DB、自動保存された作業状態、チャンネル割り当て、グラフ・フィルタ、表示言語、カテゴリ名など）を一度だけコピーします。
  - 古い設定とデータは消さず、変更もしません。VehBusLens 側にすでに設定がある場合は上書きしません。
  - 2 回目以降の起動ではコピーしません（設定の `migration/done` で記録）。
  - コピーに失敗したとき（空き容量不足など）は、古い保存領域をそのまま使って起動します。
- **ブラウザ版（HTML）**: 保存先はブラウザがファイルの場所（オリジン）ごとに管理するので、HTML のファイル名が変わっても同じ PC・同じブラウザなら引き継がれます。

自動で引き継げなかったときは、両方のアプリを終了してから、古いフォルダを新しい名前でコピーしてください（新しいフォルダがすでにある場合は、先に別名に変えて退避します）。

| OS | 設定 | 保存領域（DB・作業状態など） |
| --- | --- | --- |
| Windows | レジストリ `HKEY_CURRENT_USER\Software\tanauu\Car COM Viewer` → `…\tanauu\VehBusLens` | `%APPDATA%\tanauu\Car COM Viewer\QtWebEngine\car-com-viewer` → `%APPDATA%\tanauu\VehBusLens\QtWebEngine\vehbuslens` |
| macOS | `~/Library/Preferences/com.tanauu.Car COM Viewer.plist` → `com.tanauu.VehBusLens.plist` | `~/Library/Application Support/tanauu/Car COM Viewer/QtWebEngine/car-com-viewer` → `…/tanauu/VehBusLens/QtWebEngine/vehbuslens` |
| Linux | `~/.config/tanauu/Car COM Viewer.conf` → `VehBusLens.conf` | `~/.local/share/tanauu/Car COM Viewer/QtWebEngine/car-com-viewer` → `…/tanauu/VehBusLens/QtWebEngine/vehbuslens` |

どうしても引き継げないときは、Car COM Viewer の「エクスポート」→「作業をファイルに保存」（DB の中身を入れる）で保存し、VehBusLens で開いてください。macOS の起動記録は `~/Library/Logs/VehBusLens/launcher.log` に変わりました（以前の `~/Library/Logs/Car COM Viewer/` は残ります）。

## Quick start

Extract the branch ZIP, open a terminal in the folder containing `app.py` and run the commands above for your OS. Use 64-bit Python 3.12. Only the last command is needed on subsequent launches. Switch languages with the flag button.

Open `testdata/graph/many.dbc` in **DB manager**, then load `testdata/graph/many.asc`. Search for `VehSpeed` in **Graph**, add it, select a time and jump to the trace. Use **Export** to save the filtered CSV.

The Python window hosts the unchanged v2.5 HTML/JavaScript engine in Qt WebEngine. Keep both files together. No external browser or web server is needed. The dedicated profile can retain databases and workspace state. Clear saved work from the Export menu on shared machines.

v2.5 opens ETAS INCA measurement files (`.mf4`, `.dat`, `.mdf`) as in the browser ([README](README.md#14-measurement-data-etas-inca-mdf-3--mdf-4), [docs/v2.5.md](docs/v2.5.md)); reading runs in a worker inside Qt WebEngine, without Python, and CSV files go through the system save dialog. The Windows build has samples in `_internal/testdata/mdf`. Only the signals on the graph are kept in memory (about 30 MB per hour of a 1 ms signal).

v2.4 event markers and **Trim Log** work as in the browser ([README](README.md#4-event-markers)). Trimmed BLF, ASC, CSV and ZIP files and marker files are saved through the system save dialog; the input log is never overwritten. After a trim, **Open the folder** shows the file in Explorer or Finder. With **one file per range**, each file gets its own save dialog, so use ZIP for many ranges.

**VehBusLens-v2.5-macOS.zip** in the [v2.5 release](https://github.com/tanauu/VehBusLens/releases/tag/v2.5) contains `VehBusLens.app`, the same app bundle that `make_macos_app.py` creates. Finder, the Dock and the menu bar show VehBusLens. It is not signed or notarized by Apple, so macOS says it cannot verify that the app is free of malware. Click Done, then open **System Settings → Privacy & Security**, and under Security click **Open Anyway** next to "VehBusLens.app" was blocked; confirm with your password and **Open Anyway** again (on macOS 14 and earlier, right-click the app and choose Open). Alternatively run `xattr -dr com.apple.quarantine "VehBusLens.app"` in its folder, which removes only the download mark. An app you build yourself with `python3 make_macos_app.py` is not downloaded, so it opens without this message.

## Upgrading from Car COM Viewer

VehBusLens is the new name of Car COM Viewer from v2.4. Analysis features and file formats are unchanged.

- **Workspaces and markers**: workspace JSON files and marker JSON/CSV files saved by Car COM Viewer (`"app": "Car COM Viewer"`, `# Car COM Viewer markers`) open unchanged. New files say VehBusLens. The format version (`v: 1`) is the same, so Car COM Viewer v2.4 opens the new files too.
- **Desktop settings**: on its first start, VehBusLens copies the Car COM Viewer settings (window size and position, last export folder) and the Qt browser storage (registered databases, the automatically saved workspace, channel assignments, graph and filter settings, language, category names) once.
  - The old settings and data are neither changed nor deleted. Settings that VehBusLens already has are not overwritten.
  - Later starts do not copy again (recorded as `migration/done` in the settings).
  - If copying fails (for example, a full disk), VehBusLens starts with the old storage folder where it is.
- **Browser edition (HTML)**: the browser keeps saved work per site (origin), so a renamed HTML file on the same computer and browser still finds it.

If the automatic copy could not run, quit both applications and copy the old folders to the new names in the table above (move an existing new folder aside first). As a last resort, save the work in Car COM Viewer with **Export → Save work to a file…** including the database contents, and open that file in VehBusLens. The macOS launch log is now `~/Library/Logs/VehBusLens/launcher.log` (the old `~/Library/Logs/Car COM Viewer/` stays).

## Tests

Run `python desktop_smoke.py` with the virtual environment active on a desktop. `python tests/desktop_migration.py` checks the move from Car COM Viewer in an isolated test folder (it never touches your real settings). It uses test fixtures and an isolated profile, and writes `desktop-test.png` in the current folder. It also writes a trimmed BLF through the save dialog and checks the "Open the folder" request. CI uses Xvfb on Linux.

[MIT](LICENSE)
