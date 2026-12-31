# Car COM Viewer Desktop

[日本語](#起動方法) · [English](#quick-start) · [Download ZIP](https://github.com/tanauu/Car-COM-Viewer/archive/refs/heads/python-desktop.zip)

## Windows x64 ポータブル版

Pythonをインストールせずに使う場合は、GitHubにログインし、[Windowsビルド一覧](https://github.com/tanauu/Car-COM-Viewer/actions/workflows/windows-x64.yml)で成功した実行を開いてください。Artifacts から **Car-COM-Viewer-v2.3-Windows-x64** をダウンロードします。ソースコードのZIPとは別です。

1. ZIPを右クリックして「すべて展開」を選びます。
2. 展開したフォルダの **CarCOMViewer.exe** を起動します。同じ場所にある `_internal` は移動しないでください。
3. DB管理で `_internal/testdata/graph/many.dbc` を追加し、`_internal/testdata/graph/many.asc` を開くと動作を確認できます。

このビルドは未署名です。GitHub Actionsの成果物には保存期限があります。

## Windows x64 portable build

Sign in to GitHub and open a successful [Windows build](https://github.com/tanauu/Car-COM-Viewer/actions/workflows/windows-x64.yml). Under Artifacts, download **Car-COM-Viewer-v2.3-Windows-x64**. Extract the entire ZIP and run **CarCOMViewer.exe** next to its `_internal` folder. The sample files are under `_internal/testdata`. This unsigned build includes Python and Qt. Build artifacts expire.

## 起動方法

Python 3.12（64ビット）を推奨します。ZIPを展開し、`app.py` のあるフォルダでターミナルを開いてください。初回はPySide6とQt WebEngineをダウンロードします。

### Windows（PowerShell）

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

### macOSでFinderから起動する場合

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

Pythonがウィンドウ、保存先、ショートカットを管理します。描画と解析は同梱の `Car_COM_Viewer_v2.3.html` をQt WebEngineで実行します。HTMLは `app.py` と同じ場所に置いてください。外部ブラウザやローカルサーバーは不要です。

Qtの専用プロファイルにDBや作業状態が保存されることがあります。共用PCでは「エクスポート」からブラウザの保存を消してください。ログを閉じるだけでは設定は残ります。

## Quick start

Extract the branch ZIP, open a terminal in the folder containing `app.py` and run the commands above for your OS. Use 64-bit Python 3.12. Only the last command is needed on subsequent launches. Switch languages with the flag button.

Open `testdata/graph/many.dbc` in **DB manager**, then load `testdata/graph/many.asc`. Search for `VehSpeed` in **Graph**, add it, select a time and jump to the trace. Use **Export** to save the filtered CSV.

The Python window hosts the unchanged v2.3 HTML/JavaScript engine in Qt WebEngine. Keep both files together. No external browser or web server is needed. The dedicated profile can retain databases and workspace state. Clear saved work from the Export menu on shared machines.

## Tests

Run `python desktop_smoke.py` with the virtual environment active on a desktop. It uses test fixtures and an isolated profile, and writes `desktop-test.png` in the current folder. CI uses Xvfb on Linux.

[MIT](LICENSE)
