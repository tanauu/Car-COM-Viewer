# Car COM Viewer Desktop

[日本語](#起動方法) · [English](#quick-start) · [Download ZIP](https://github.com/tanauu/Car-COM-Viewer/archive/refs/heads/python-desktop.zip)

## 起動方法

Python 3.12（64ビット）を推奨します。ZIPを展開し、`app.py` のあるフォルダでターミナルを開いてください。初回はPySide6とQt WebEngineをダウンロードします。

### Windows（PowerShell）

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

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
