<p align="center"><img src="VehBusLens.png" width="96" height="96" alt="VehBusLens のアイコン"></p>

<h1 align="center">VehBusLens</h1>

<h3 align="center">Automotive Network &amp; Signal Analyzer</h3>

<p align="center"><b>信号を可視化し、車両の動きを理解する。</b></p>

<p align="center">
<a href="https://github.com/tanauu/VehBusLens/releases/tag/v2.5"><img src="https://img.shields.io/badge/version-v2.5-0b4a8b" alt="Version v2.5"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2e7d32" alt="MIT License"></a>
<img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Web-4fb3e8" alt="Platform: Windows, macOS, Web">
</p>

<p align="center"><a href="README.md">English</a> · <b>日本語</b></p>

VehBusLensは、CAN・CAN FD・車載Ethernetのログをオフラインで解析する軽量なツールです。BLF・ASCを開き、グラフで見つけた変化をトレースの元データと照合できます。DBC・AUTOSAR ARXMLによるデコードと、DB未定義のデータをビット単位で読む方法の両方に対応しています。v2.5からは ETAS INCA の計測ファイル（ASAM MDF 3 の `.dat`、MDF 4 の `.mf4`）も同じグラフで見られます（[14章](#14-計測データetas-inca-の-mdf-3--mdf-4)）。

旧製品名：Car COM Viewer

## 1. オンラインデモとダウンロード

<p align="center"><a href="https://tanauu.github.io/VehBusLens/?lang=ja&amp;view=graph"><b>▶ オンラインデモを開く</b></a>（ブラウザだけで動きます。インストール不要）</p>

| 対象 | ダウンロード | 補足 |
| --- | --- | --- |
| Windows x64 | [VehBusLens-v2.5-Windows-x64.zip](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens-v2.5-Windows-x64.zip) | 展開して `VehBusLens/VehBusLens.exe` を起動。Pythonは不要です |
| macOS | [VehBusLens-v2.5-macOS.zip](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens-v2.5-macOS.zip) | 展開して `VehBusLens.app` を開きます（[uv](https://docs.astral.sh/uv/)が必要。[DESKTOP.md](DESKTOP.md#起動方法)） |
| Web（HTML 1ファイル） | [VehBusLens_v2.5.html](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens_v2.5.html) | ChromeまたはEdgeで開きます。オフラインで動きます |
| サンプルデータ | [VehBusLens-v2.5-SampleData.zip](https://github.com/tanauu/VehBusLens/releases/download/v2.5/VehBusLens-v2.5-SampleData.zip) | このREADMEで使うログ・DBC/ARXML・MDF計測ファイル・マーカー・作業ファイル |

すべてのファイル：[v2.5 リリース](https://github.com/tanauu/VehBusLens/releases/tag/v2.5)　｜　変更履歴：[CHANGELOG.md](CHANGELOG.md)　｜　デスクトップ版の詳細：[DESKTOP.md](DESKTOP.md)

デモは約30秒の架空ログを読み込み、車速など5信号を表示します。各節のデモリンクは、同じログを指定の画面で開き直します。作業を残したいときは先にJSONで保存してください。

| 使い方 | 手順 |
| --- | --- |
| デモを手元で再現 | [drive.asc](https://tanauu.github.io/VehBusLens/drive.asc)、[many.dbc](https://tanauu.github.io/VehBusLens/many.dbc)、[eth.arxml](https://tanauu.github.io/VehBusLens/eth.arxml)を保存し、通常版でDBの2ファイルとログを開きます。 |
| 自分のログを解析 | 保存したHTMLをPCのChromeまたはEdgeで開くか、デスクトップ版を起動してログをドロップします。「DB管理」で定義ファイルを追加し、対象チャンネルを確認します。 |

解析はお使いのPCの中で行い、ログを外部に送信しません。通常版はオンライン時にGoogle Fontsを読み込みます（デスクトップ版は読み込みません）。機密ログは社内規定に従い、ローカルに保存した通常版をオフラインで使ってください。

Car COM Viewerのファイルと設定はそのまま使えます。作業ファイル・マーカーのJSON/CSV・登録したDB・表示言語を引き継ぎます（[DESKTOP.md](DESKTOP.md#car-com-viewer-からの移行)）。

## 2. 信号のグラフ解析

[グラフを開く](https://tanauu.github.io/VehBusLens/?lang=ja&view=graph)と、車速・エンジン回転数・スロットル開度・ギア・ブレーキが同じ時間軸に並びます。まず、ギアが変わる前後で回転数と車速がどう動くか比べてみてください。

![走行ログの5信号と12.500秒のカーソル](docs/screenshots/graph-ja.png)

- 波形をクリックしてカーソルを置き、範囲をドラッグして拡大します。ダブルクリックで全体に戻ります。
- 「B を置く」で2本目のカーソルを追加し、区間の最小値・最大値・平均値を確認します。「表を隠す ▴」で、Bを残したまま表だけをたためます（次回も同じ状態で開きます）。
- 「信号を検索」に `Torque` と入力し、候補を選んで追加します。信号はドラッグで並べ替えられ、線と帯の表示を切り替えられます。

## 3. CANトレース解析

初期位置の **12.500秒** で「この時刻をトレースで」を押すか、[該当フレームを開きます](https://tanauu.github.io/VehBusLens/?lang=ja&view=trace)。Ch 1の `0x200 Powertrain` のデータは `20 23 09 36 10 82 3B 4F` です。

![トレースの選択行とデコードした信号](docs/screenshots/trace-ja.png)

| 信号 | 先頭からのバイト列 | リトルエンディアンでの計算 | 画面表示 |
| --- | --- | --- | --- |
| VehSpeed | `20 23` | 8992 × 0.01 | 89.92 km/h |
| EngRpm | `09 36` | 13833 × 0.25 | 3458.3 rpm（丸め前は3458.25） |

ID欄に `200` を入力し、上下キーで前後のフレームを比較します。詳細欄の `OilP` の「グラフ」を押すと、油圧も波形に追加できます。ID範囲、除外、Ch、Rx/Tx、CAN FD、データパターン（例 `?? 22 F1 90`）でも絞り込めます。

## 4. イベントマーカー

マーカーは「IG ON」「Brake ON」「CAN Timeout」のように、名前と色を付けた時刻の印です。拡大しても位置がずれず、グラフのすべての段とトレースに表示され、作業ファイルにも保存されます。カーソルA・Bとは別に扱います。

![走行ログの7つのマーカーとマーカー管理](docs/screenshots/markers-ja.png)

サンプルで試すには、`testdata/graph/many.dbc` と `testdata/graph/many.asc` を開き、「エクスポート」→「マーカー読込（JSON・CSV）」で `testdata/markers/many_markers.json` を選びます。[7つのマーカー付きのデモ](https://tanauu.github.io/VehBusLens/?lang=ja&view=markers)や、[CAN Timeoutの前後の切り出し](https://tanauu.github.io/VehBusLens/?lang=ja&view=trim)も開けます。

| 追加の方法 | 操作 |
| --- | --- |
| カーソルA・Bの位置 | **M** キー（カーソルA）、またはグラフを右クリックして「カーソル B の位置にマーカーを追加」 |
| 好きな時刻 | グラフかトレースの行を右クリック、または「＋ マーカー追加」で時刻（小数6桁）を入力 |
| 解析結果から | 「マーカー管理」→「解析結果からマーカーを作る」。信号の条件の成立区間、異常候補、UDS・OBDの応答、Ethernet、今のトレース検索から作ります。作る前に件数を確認します |

- 各マーカーは名前、複数行のコメント、分類、色、作成・更新日時、「表示」「ロック」を持ちます。ロックしたマーカーは移動・編集・削除できません。
- 分類は 一般（青）・正常（緑）・注意（オレンジ）・異常（赤）・確認事項（紫）・その他（灰）です。名前と色は「マーカー管理」→「カテゴリーの名前と色」で変えられます。
- グラフ: マーカーの色の破線と、段の上の帯に旗と名前を表示します。名前が重なるときは2段目に移すか短くします。ポイントで詳細、ダブルクリックで編集、旗のドラッグで移動します。
- トレース: マーカーの時刻のフレーム（無ければいちばん近いフレーム）に ⚑ と色を付けます。フィルターでそのフレームが隠れているときは、移動時にその旨を表示し、元の時刻を保ちます。
- 「⚑ マーカー管理」: 並べ替え、分類の絞り込み、検索、前・次、チェックした2つの間の Δt、複製、削除、すべて削除（確認あり）、グラフ・トレースへの移動ができます。
- 「エクスポート」→「マーカー出力（JSON）」「マーカー出力（CSV）」でJSONかCSVに保存します。ファイルにはログの名前・サイズ・フレーム数・長さを記録し、別のログに読み込むときは変更の前に警告します。
- マーカーは作業ファイル（JSON）に保存されます。v2.3の作業ファイルもそのまま開けます。グラフのPNGにマーカーを入れるかどうかも選べます。
- 「ログ切り出し」で書いたBLFには、マーカーを GLOBAL_MARKER として入れます。そのBLFを開くとマーカーも読み込みます。

| キー（グラフ・トレース） | 操作 |
| --- | --- |
| M | カーソルA（トレースでは選択行）の時刻にマーカーを追加 |
| Shift + → / Shift + ← | 次 / 前のマーカー |
| Enter | 選択中のマーカーを編集 |
| Delete | 選択中のマーカーを削除（ロック中は不可） |
| Esc | メニュー・ダイアログ・パネルを閉じる |

文字の入力中はショートカットが働きません。

## 5. ログの切り出し・抽出

「✂ ログ切り出し」は、開いているログの一部を新しいファイルに書きます。元のファイルは変更せず、ログを読み直すこともありません。

![CAN Timeoutマーカーの前後を切り出す画面と、グラフ上の範囲](docs/screenshots/trim-ja.png)

| 範囲 | 内容 |
| --- | --- |
| 開始・終了を入力 | 時刻を入力 |
| カーソル A–B | グラフの2本のカーソルの間 |
| グラフの表示範囲 | グラフに表示中の時間 |
| マーカーとマーカーの間 | 2つのマーカーの間 |
| マーカーの前後 | 1つまたは複数のマーカーの前後。1・5・10・30・60秒、または任意の秒数 |
| 選んだフレームの前後 | トレースで選んだ行の前後 |
| 信号の条件の成立区間 | トレースの「信号の条件」が成り立つ区間ごと |
| ログ全体 | 形式の変換や、一部のフレームだけ残すとき |

両端のフレームを含みます。ログの外にはみ出した範囲はログの中に収め、実際に書く範囲を表示します。重なる区間はまとめられます。

| 書くフレーム | 形式と時刻 |
| --- | --- |
| 全フレーム、今のフィルターの結果、指定したCAN ID、指定したチャンネル、CANだけ（クラシック）、CAN FDだけ、Ethernetだけ、グラフの信号を含むフレーム | **BLF**（バイナリ、zlib圧縮）・**ASC**・**CSV**。時刻は元のまま、または先頭を0秒にできます。範囲・設定・マーカーを記録したJSONも付けられます |

- 書く前に、元と切り出し後の長さ、フレーム数、ID数、チャンネル数、推定サイズ、保てない情報の警告を表示し、グラフに範囲を色付けします。
- ASCとBLFで保つ内容: 時刻、ID、標準・拡張、チャンネル、DLC、データ、Rx/Tx、CAN FD、BRS、ESI、エラーフレーム、リモートフレーム、Ethernetのフレームと並び順。
- 範囲が複数あるときは、範囲ごとのファイルかZIPにできます。ファイル名は連番かマーカー名です。各ファイルと範囲を書いた `list.csv` も付けます。
- 書いている間は進み具合を表示し、取り消せます。書き終わったら、続けて切り出す、切り出したログを開く（DB・グラフの信号・マーカーはそのまま）、デスクトップ版では保存先のフォルダを開く、を選べます。
- BLFは拡張子を変えたASCではなく、本物のバイナリBLFです。テストでは [python-can](https://github.com/hardbyte/python-can) で読み直し、すべてのフレームを元のログと比べています（`tests/gen/blf_check.py`）。

制限:

- ASCとCSVの時刻はマイクロ秒（小数6桁）までです。BLFは元のナノ秒の時刻を保ちます。
- このツールが読まない付帯情報は0で書きます: ビットタイミング、フレームの長さ（ns）、CRC、EthernetのFCS、エラーの種類と位置。
- 送信要求（TxRq）と未対応のオブジェクト（LIN・FlexRayなど）は読み込みのときに除いているため、書きません。ダイアログに件数を表示します。
- CompressionStreamの無いブラウザでは、圧縮しないBLFを書きます。正しい形式ですが大きくなります。
- CSVは表計算向けで、このツールでは開き直せません。開き直すならASCかBLFにしてください。

## 6. 信号条件で区間を探す

[条件を設定したグラフ](https://tanauu.github.io/VehBusLens/?lang=ja&view=filter)で、車速が100 km/hを超え、ブレーキがOFFの区間を探します。自分で設定するにはトレースの「信号の条件」に次の式を入力し、Enterを押します。

```text
VehSpeed > 100 and Brake == 0
```

該当区間は **4.640〜8.701秒** と **11.001〜11.080秒** の2か所、合計4.140秒です。トレースには区間内のフレームだけが残り、グラフでは背景に色が付きます。条件の矢印で区間を移動できます。解除するときは式を消してEnterを押します。

![信号条件が成立した区間を示すグラフ](docs/screenshots/filter-ja.png)

## 7. DB未定義の信号を読み取る

[カスタム信号の設定を開く](https://tanauu.github.io/VehBusLens/?lang=ja&view=custom)と、DBCに定義のない `0x321` が選択されています。このIDには比較用に100 msごとの車速を記録しています。

| 開始ビット | 長さ | バイト順 | 符号 | 係数 | オフセット | 名前 / 単位 |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 16 | Intel | unsigned | 0.01 | 0 | `SpeedCopy [km/h]` |

「グラフに追加」を押し、10 ms周期の `VehSpeed` と比較します。12.503秒の `0x321` は12.500秒の `0x200` と同じ89.92 km/hです。

![カスタム信号のビット位置とスケール設定](docs/screenshots/custom-ja.png)

## 8. CANのID統計とバス負荷

[ID統計を開く](https://tanauu.github.io/VehBusLens/?lang=ja&view=stats)と、同じCh・IDの周期やジッタを比較できます。行を押すと該当IDのトレースに移動します。Ch 2の `0x420` は12バイトのCAN FDです。

バス負荷は10 ms・100 ms・1秒の集計窓を選べます。実車ログでは公称ビットレートとFDのデータビットレートを確認してください。負荷は設定に基づく推定値です。

<details>
<summary>チャンネル別の負荷とID統計を見る</summary>

![チャンネルごとの負荷とID別の周期](docs/screenshots/stats-ja.png)

</details>

## 9. 作業環境の保存・復元

[保存ダイアログを開く](https://tanauu.github.io/VehBusLens/?lang=ja&view=workspace)か、「エクスポート」から「作業をファイルに保存」を選びます。信号、表示範囲、カーソル、フィルタ、DBの割り当てをJSONに保存できます。

- 共有時は「DB の中身を入れない」が初期値です。DBを含める場合は、相手に原本を渡してよいか確認してください。
- 「作業ファイルを開く」でJSONを読み込み、必要なDBと元ログを開きます。ログ本体はJSONに含まれません。
- 通常版はブラウザへの自動保存にも対応します。デモでは自動復元を無効にしています。

<details>
<summary>DBを含めるか選択する画面</summary>

![作業ファイルの保存設定](docs/screenshots/workspace-ja.png)

</details>

## 10. エクスポート

[出力メニューを開く](https://tanauu.github.io/VehBusLens/?lang=ja&view=export)。例えばトレースでIDを `200` に絞ってからASCに出力すると、対象メッセージだけを別のログとして再解析できます。

| 対象 | 形式 |
| --- | --- |
| フィルタ後のCANトレース | ASC・CSV |
| グラフ | PNG画像（マーカーの有無を選択）・CSV数値 |
| ログの一部（ログ切り出し） | BLF・ASC・CSV・JSON・ZIP |
| マーカー | JSON・CSV |
| ID統計、診断結果、表示中のEthernet | CSV |
| 作業環境（マーカーを含む） | JSON |

## 11. 対応プロトコルとファイル形式

| 対象 | v2.5で確認できる内容 |
| --- | --- |
| 記録形式 | Vector ASC・BLF、対応するEthernetフレーム。ASC・BLFの書き出し（CAN・CAN FD・エラー・Ethernet・マーカー） |
| 計測データ | ASAM MDF 3.00〜3.30（`.dat`・`.mdf`）と MDF 4.00〜4.20（`.mf4`）。ETAS INCA などの計測ファイルの信号・単位・ECU・ラスタ・変換・イベント。読み込みのみ |
| CAN / CAN FD | 標準・拡張ID、周期、バス負荷の推定、信号波形 |
| DBC / AUTOSAR ARXML | CAN信号定義、クラスタ割り当て、Container・Multiplexed I-PDU |
| ISO-TP / UDS / OBD | 通常アドレッシング、ペイロード再構成、サービス、否定応答、応答保留 |
| Ethernet / IP | VLAN、IPv4・IPv6、UDP、TCP、断片やシーケンスの確認 |
| SOME/IP / SD / TP | 要求と応答、サービス提供・購読、セグメント再構成 |
| DoIP | ルーティング有効化、診断メッセージ、NACK |

## 12. UDS・OBD・J1939・Ethernetの解析

| 画面 | サンプルで試すこと |
| --- | --- |
| [UDS・OBD](https://tanauu.github.io/VehBusLens/?lang=ja&view=diag) | 2.006秒のOBD車速要求、12.506秒のVIN要求を確認します。後者はNRC `0x78` のあと、12.726秒にISO-TPで組み立てた肯定応答が表示されます。 |
| [拡張ID](https://tanauu.github.io/VehBusLens/?lang=ja&view=ext) | `18FEF180` のPGN `FEF1` と送信元 `80` を確認します。J1939形式でのID分解と絞り込みに対応します。 |
| [SOME/IP](https://tanauu.github.io/VehBusLens/?lang=ja&view=eth) | `1234.8001` のVehicleSpeedを選んでARXMLのデコード結果を確認します。CAN側とは別の架空信号です。 |
| [DoIP](https://tanauu.github.io/VehBusLens/?lang=ja&view=doip) | 要求・応答やACKを確認します。「未解読の内訳」ではデコードできなかった理由を確認できます。 |

<details>
<summary>診断とEthernetの画面を見る</summary>

![診断要求と応答](docs/screenshots/diag-ja.png)

![SOME/IPのメッセージ詳細](docs/screenshots/eth-ja.png)

</details>

## 13. 異常の自動検出（補助機能）

[異常候補を見る](https://tanauu.github.io/VehBusLens/?lang=ja&view=anom)。20.026秒の否定応答 `7F 22 31` を診断タブと照合します。応答待ちや通信の途切れも調べられます。複数Chで同じ識別子を使う場合の応答の取り違えや、遅いStopOfferによるTTL満了の見逃しがあり得るため、元フレームで確認してください。

## 14. 計測データ（ETAS INCA の MDF 3 / MDF 4）

v2.5 の新機能です。「ログを開く」で `.mf4`・`.dat`・`.mdf` を開けます（拡張子でなくファイルの先頭で見分けます）。グラフのタブが開き、左に DB の選択の代わりに信号の一覧が出ます。[`testdata/mdf/drive_sample.mf4`](testdata/mdf/README.md) で試せます。

- **信号を検索**（名前・説明・単位・ECU。大文字と小文字は区別しない）し、「ECU・機器」と「ラスタ」（5 ms・10 ms・100 ms・Event など）で絞り込みます。クリックで複数選んで「グラフに追加」。ダブルクリックで 1 件をすぐ追加。
- 同じ名前でも ECU やラスタが違う信号は別に並び、`名前 (ECU · ラスタ)` と表示します。灰色の信号は表示できず、ポイントすると理由が出ます。
- 信号ごとのサンプルの時刻をそのまま使い、1 つの周期にそろえません。無効なサンプルは 0 でなく線の切れ目です。サンプルの間ではカーソルに直前の値、最後のサンプルの後は値なし。A〜B の統計は元のサンプルから計算します。
- ギアなど値→文字の信号は帯に `D`、カーソルに `3 (D)`。MDF 4 のイベントは分類「MDF イベント」のマーカーになります。
- 「エクスポート」→「グラフの値をCSV」: 全体・表示範囲・A〜B・マーカーの間を、縦長 `Time[s],Signal,Value,Unit,ECU` か横長 `Time[s],EngineSpeed[rpm],…`（サンプルのない所は空欄）で保存。
- 作業ファイルはファイルの名前と、信号（DG/CG/CN・名前・ECU・ラスタ）・表示範囲・カーソル・マーカーを覚えます。計測ファイル自体は入れないので、復元するときは同じファイルを開き直してください。
- 読み込みは裏の Worker で行い、進み具合と「中止」が出ます。1000 信号・900 MB のファイルも 1 秒以内に開き、グラフに追加した信号だけを読みます。
- MDF では CAN 用の画面（トレース・ID統計・診断・Ethernet・異常検出）と「ログ切り出し」は使えません。MF4 の中のバスのログ（生の CAN フレーム）、MDF の書き出し、複数ファイルを同時に開くことには対応していません。

対応バージョン・データ型・変換・制限・測定結果: [docs/v2.5.md](docs/v2.5.md)。

## 15. ライセンス

[MIT License](LICENSE) © 2026 tanauu
