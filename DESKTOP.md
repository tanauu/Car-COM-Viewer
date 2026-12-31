# Car COM Viewer Desktop

[日本語](#起動方法) · [English](#quick-start) · [Download ZIP](https://github.com/tanauu/Car-COM-Viewer/archive/refs/heads/python-desktop.zip)

## Windows x64 ポータブル版

Pythonをインストールせずに使う場合は、[v2.4 リリース](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.4)から **Car-COM-Viewer-v2.4-Windows-x64.zip** をダウンロードしてください。最新の開発版は、GitHubにログインし、[Windowsビルド一覧](https://github.com/tanauu/Car-COM-Viewer/actions/workflows/windows-x64.yml)で成功した実行を開いてください。Artifacts から **Car-COM-Viewer-v2.4-Windows-x64** をダウンロードします（v2.4ブランチの実行は「Branch: v2.4」で絞り込めます）。ソースコードのZIPとは別です。

1. ZIPを右クリックして「すべて展開」を選びます。
2. 展開したフォルダの **CarCOMViewer.exe** を起動します。同じ場所にある `_internal` は移動しないでください。
3. DB管理で `_internal/testdata/graph/many.dbc` を追加し、`_internal/testdata/graph/many.asc` を開くと動作を確認できます。

このビルドは未署名です。GitHub Actionsの成果物には保存期限があります。

## Windows x64 portable build

Download **Car-COM-Viewer-v2.4-Windows-x64.zip** from the [v2.4 release](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.4). For development builds, sign in to GitHub and open a successful [Windows build](https://github.com/tanauu/Car-COM-Viewer/actions/workflows/windows-x64.yml). Under Artifacts, download **Car-COM-Viewer-v2.4-Windows-x64** (filter the runs by branch `v2.4`). Extract the entire ZIP and run **CarCOMViewer.exe** next to its `_internal` folder. The sample files are under `_internal/testdata`. This unsigned build includes Python and Qt. Build artifacts expire.

## 起動方法

Python 3.12（64ビット）を推奨します。ZIPを展開し、`app.py` のあるフォルダでターミナルを開いてください。初回はPySide6とQt WebEngineをダウンロードします。

### Windows（PowerShell）

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

### macOSでFinderから起動する場合

[v2.4 リリース](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.4)の **Car-COM-Viewer-v2.4-macOS.zip**（[macOSの検証ビルド](https://github.com/tanauu/Car-COM-Viewer/actions/workflows/macos-test.yml)の Artifacts と同じ）は、下の手順で作るアプリと同じものです。展開して「Car COM Viewer.app」をダブルクリックします。[uv](https://docs.astral.sh/uv/) のインストールが必要で、初回起動時に uv が Python と依存パッケージを取得します。

このアプリはAppleの開発者署名・公証を受けていないため、ダウンロードしたものを初めて開くと「Appleは、“Car COM Viewer.app”にMacに損害を与えたり、プライバシーを侵害する可能性のあるマルウェアが含まれていないことを検証できませんでした。」と表示されます。「完了」を押してから、次のどちらかで開いてください。

- **システム設定から（macOS 15以降はこの方法）**: 「システム設定」→「プライバシーとセキュリティ」を開き、下の「セキュリティ」にある「“Car COM Viewer.app”は開いていません」の「このまま開く」を押します。Macのパスワード（またはTouch ID）を入力し、もう一度表示される確認で「このまま開く」を選びます。2回目からは普通に起動します。macOS 14以前は、アプリを右クリック→「開く」でも開けます。
- **ターミナルから**: アプリを置いたフォルダで `xattr -dr com.apple.quarantine "Car COM Viewer.app"` を実行してから、ダブルクリックします。ダウンロードの印（隔離属性）を消すだけで、アプリの中身は変えません。

ZIPの中身は、このリポジトリの `make_macos_app.py` が作るものと同じです（起動用のシェルスクリプト、`app.py`、HTML、アイコン）。気になる場合は、下の方法で自分のMacでアプリを作ると、ダウンロードしたものではないためこの表示は出ません。


uv と Python 3.12 を利用できるMacでは、プロジェクト直下で一度だけ `python3 make_macos_app.py` を実行します。作成された `CarCOMViewer.app` をダブルクリックしてください。Dockにも追加できます。アプリにはその時点のソースをコピーします。更新時は出力先を指定して新しいアプリを作成できます。例は `python3 make_macos_app.py ViewerNew.app` です。初回の依存パッケージ取得にはインターネット接続が必要です。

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

Pythonがウィンドウ、保存先、ショートカットを管理します。描画と解析は同梱の `Car_COM_Viewer_v2.4.html` をQt WebEngineで実行します。HTMLは `app.py` と同じ場所に置いてください。外部ブラウザやローカルサーバーは不要です。

### v2.4: マーカーとログ切り出し

ブラウザ版と同じ操作です（[README](README.ja.md#4-イベントマーカー)）。デスクトップ版では次の点が異なります。

- 切り出したBLF・ASC・CSV・ZIP、マーカーのJSON・CSVは、OSの保存ダイアログで保存先を選びます。入力したログは上書きしません。
- 書き終わると「保存先のフォルダを開く」でエクスプローラー／Finderを開けます。
- 「範囲ごとに別ファイル」では、ファイルごとに保存ダイアログが開きます。範囲が多いときはZIPが便利です。
- ショートカット M、Shift+←/→、Enter、Delete、Esc はブラウザ版と同じです（Ctrl／Commandは不要）。

Qtの専用プロファイルにDBや作業状態が保存されることがあります。共用PCでは「エクスポート」からブラウザの保存を消してください。ログを閉じるだけでは設定は残ります。

## Quick start

Extract the branch ZIP, open a terminal in the folder containing `app.py` and run the commands above for your OS. Use 64-bit Python 3.12. Only the last command is needed on subsequent launches. Switch languages with the flag button.

Open `testdata/graph/many.dbc` in **DB manager**, then load `testdata/graph/many.asc`. Search for `VehSpeed` in **Graph**, add it, select a time and jump to the trace. Use **Export** to save the filtered CSV.

The Python window hosts the unchanged v2.4 HTML/JavaScript engine in Qt WebEngine. Keep both files together. No external browser or web server is needed. The dedicated profile can retain databases and workspace state. Clear saved work from the Export menu on shared machines.

v2.4 event markers and **Trim Log** work as in the browser ([README](README.md#4-event-markers)). Trimmed BLF, ASC, CSV and ZIP files and marker files are saved through the system save dialog; the input log is never overwritten. After a trim, **Open the folder** shows the file in Explorer or Finder. With **one file per range**, each file gets its own save dialog, so use ZIP for many ranges.

**Car-COM-Viewer-v2.4-macOS.zip** in the [v2.4 release](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.4) contains the same app bundle that `make_macos_app.py` creates. It is not signed or notarized by Apple, so macOS says it cannot verify that the app is free of malware. Click Done, then open **System Settings → Privacy & Security**, and under Security click **Open Anyway** next to "Car COM Viewer.app" was blocked; confirm with your password and **Open Anyway** again (on macOS 14 and earlier, right-click the app and choose Open). Alternatively run `xattr -dr com.apple.quarantine "Car COM Viewer.app"` in its folder, which removes only the download mark. An app you build yourself with `python3 make_macos_app.py` is not downloaded, so it opens without this message.

## Tests

Run `python desktop_smoke.py` with the virtual environment active on a desktop. It uses test fixtures and an isolated profile, and writes `desktop-test.png` in the current folder. It also writes a trimmed BLF through the save dialog and checks the "Open the folder" request. CI uses Xvfb on Linux.

[MIT](LICENSE)
