# Car COM Viewer Desktop · Python

**[Python版の起動方法](DESKTOP.md#起動方法)** · [Python版ソースZIP](https://github.com/tanauu/Car-COM-Viewer/archive/refs/heads/python-desktop.zip)

このブランチではv2.3をPySide6の専用ウィンドウで開けます。以下のオンラインデモとHTMLの配布リンクはブラウザ版です。

[English](README.md) · **日本語**

ブラウザでBLF・ASCを開き、グラフで見つけた変化をトレースの元データと照合できます。DBC・AUTOSAR ARXMLによるデコードと、DB未定義のデータをビット単位で読む方法の両方に対応しています。

## 1. オンラインデモとダウンロード

**[走行デモを開く](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=graph)**　｜　[通常版のHTMLをダウンロード](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_v2.3.html)　｜　[v2.3 リリース](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.3)

デモは約30秒の架空ログを読み込み、車速など5信号を表示します。各節のデモリンクは、同じログを指定の画面で開き直します。作業を残したいときは先にJSONで保存してください。

| 使い方 | 手順 |
| --- | --- |
| デモを手元で再現 | [drive.asc](https://tanauu.github.io/Car-COM-Viewer/drive.asc)、[many.dbc](https://tanauu.github.io/Car-COM-Viewer/many.dbc)、[eth.arxml](https://tanauu.github.io/Car-COM-Viewer/eth.arxml)を保存し、通常版でDBの2ファイルとログを開きます。 |
| 自分のログを解析 | 保存したHTMLをPCのChromeまたはEdgeで開き、ログをドロップします。「DB管理」で定義ファイルを追加し、対象チャンネルを確認します。 |

解析はブラウザ内で行います。通常版はオンライン時にGoogle Fontsを読み込みます。機密ログは社内規定に従い、ローカルに保存した通常版をオフラインで使ってください。

## 2. 信号のグラフ解析

[グラフを開く](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=graph)と、車速・エンジン回転数・スロットル開度・ギア・ブレーキが同じ時間軸に並びます。まず、ギアが変わる前後で回転数と車速がどう動くか比べてみてください。

![走行ログの5信号と12.500秒のカーソル](docs/screenshots/graph-ja.png)

- 波形をクリックしてカーソルを置き、範囲をドラッグして拡大します。ダブルクリックで全体に戻ります。
- 「B を置く」で2本目のカーソルを追加し、区間の最小値・最大値・平均値を確認します。
- 「信号を検索」に `Torque` と入力し、候補を選んで追加します。信号はドラッグで並べ替えられ、線と帯の表示を切り替えられます。

## 3. CANトレース解析

初期位置の **12.500秒** で「この時刻をトレースで」を押すか、[該当フレームを開きます](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=trace)。Ch 1の `0x200 Powertrain` のデータは `20 23 09 36 10 82 3B 4F` です。

![トレースの選択行とデコードした信号](docs/screenshots/trace-ja.png)

| 信号 | 先頭からのバイト列 | リトルエンディアンでの計算 | 画面表示 |
| --- | --- | --- | --- |
| VehSpeed | `20 23` | 8992 × 0.01 | 89.92 km/h |
| EngRpm | `09 36` | 13833 × 0.25 | 3458.3 rpm（丸め前は3458.25） |

ID欄に `200` を入力し、上下キーで前後のフレームを比較します。詳細欄の `OilP` の「グラフ」を押すと、油圧も波形に追加できます。ID範囲、除外、Ch、Rx/Tx、CAN FD、データパターン（例 `?? 22 F1 90`）でも絞り込めます。

## 4. 信号条件で区間を探す

[条件を設定したグラフ](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=filter)で、車速が100 km/hを超え、ブレーキがOFFの区間を探します。自分で設定するにはトレースの「信号の条件」に次の式を入力し、Enterを押します。

```text
VehSpeed > 100 and Brake == 0
```

該当区間は **4.640〜8.701秒** と **11.001〜11.080秒** の2か所、合計4.140秒です。トレースには区間内のフレームだけが残り、グラフでは背景に色が付きます。条件の矢印で区間を移動できます。解除するときは式を消してEnterを押します。

![信号条件が成立した区間を示すグラフ](docs/screenshots/filter-ja.png)

## 5. DB未定義の信号を読み取る

[カスタム信号の設定を開く](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=custom)と、DBCに定義のない `0x321` が選択されています。このIDには比較用に100 msごとの車速を記録しています。

| 開始ビット | 長さ | バイト順 | 符号 | 係数 | オフセット | 名前 / 単位 |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 16 | Intel | unsigned | 0.01 | 0 | `SpeedCopy [km/h]` |

「グラフに追加」を押し、10 ms周期の `VehSpeed` と比較します。12.503秒の `0x321` は12.500秒の `0x200` と同じ89.92 km/hです。

![カスタム信号のビット位置とスケール設定](docs/screenshots/custom-ja.png)

## 6. CANのID統計とバス負荷

[ID統計を開く](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=stats)と、同じCh・IDの周期やジッタを比較できます。行を押すと該当IDのトレースに移動します。Ch 2の `0x420` は12バイトのCAN FDです。

バス負荷は10 ms・100 ms・1秒の集計窓を選べます。実車ログでは公称ビットレートとFDのデータビットレートを確認してください。負荷は設定に基づく推定値です。

<details>
<summary>チャンネル別の負荷とID統計を見る</summary>

![チャンネルごとの負荷とID別の周期](docs/screenshots/stats-ja.png)

</details>

## 7. 作業環境の保存・復元

[保存ダイアログを開く](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=workspace)か、「エクスポート」から「作業をファイルに保存」を選びます。信号、表示範囲、カーソル、フィルタ、DBの割り当てをJSONに保存できます。

- 共有時は「DB の中身を入れない」が初期値です。DBを含める場合は、相手に原本を渡してよいか確認してください。
- 「作業ファイルを開く」でJSONを読み込み、必要なDBと元ログを開きます。ログ本体はJSONに含まれません。
- 通常版はブラウザへの自動保存にも対応します。デモでは自動復元を無効にしています。

<details>
<summary>DBを含めるか選択する画面</summary>

![作業ファイルの保存設定](docs/screenshots/workspace-ja.png)

</details>

## 8. エクスポート

[出力メニューを開く](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=export)。例えばトレースでIDを `200` に絞ってからASCに出力すると、対象メッセージだけを別のログとして再解析できます。

| 対象 | 形式 |
| --- | --- |
| フィルタ後のCANトレース | ASC・CSV |
| グラフ | PNG画像・CSV数値 |
| ID統計、診断結果、表示中のEthernet | CSV |
| 作業環境 | JSON |

## 9. 対応プロトコルとファイル形式

| 対象 | v2.3で確認できる内容 |
| --- | --- |
| 記録形式 | Vector ASC・BLF、対応するEthernetフレーム |
| CAN / CAN FD | 標準・拡張ID、周期、バス負荷の推定、信号波形 |
| DBC / AUTOSAR ARXML | CAN信号定義、クラスタ割り当て、Container・Multiplexed I-PDU |
| ISO-TP / UDS / OBD | 通常アドレッシング、ペイロード再構成、サービス、否定応答、応答保留 |
| Ethernet / IP | VLAN、IPv4・IPv6、UDP、TCP、断片やシーケンスの確認 |
| SOME/IP / SD / TP | 要求と応答、サービス提供・購読、セグメント再構成 |
| DoIP | ルーティング有効化、診断メッセージ、NACK |

## 10. UDS・OBD・J1939・Ethernetの解析

| 画面 | サンプルで試すこと |
| --- | --- |
| [UDS・OBD](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=diag) | 2.006秒のOBD車速要求、12.506秒のVIN要求を確認します。後者はNRC `0x78` のあと、12.726秒にISO-TPで組み立てた肯定応答が表示されます。 |
| [拡張ID](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=ext) | `18FEF180` のPGN `FEF1` と送信元 `80` を確認します。J1939形式でのID分解と絞り込みに対応します。 |
| [SOME/IP](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=eth) | `1234.8001` のVehicleSpeedを選んでARXMLのデコード結果を確認します。CAN側とは別の架空信号です。 |
| [DoIP](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=doip) | 要求・応答やACKを確認します。「未解読の内訳」ではデコードできなかった理由を確認できます。 |

<details>
<summary>診断とEthernetの画面を見る</summary>

![診断要求と応答](docs/screenshots/diag-ja.png)

![SOME/IPのメッセージ詳細](docs/screenshots/eth-ja.png)

</details>

## 11. 異常の自動検出（補助機能）

[異常候補を見る](https://tanauu.github.io/Car-COM-Viewer/?lang=ja&view=anom)。20.026秒の否定応答 `7F 22 31` を診断タブと照合します。応答待ちや通信の途切れも調べられます。複数Chで同じ識別子を使う場合の応答の取り違えや、遅いStopOfferによるTTL満了の見逃しがあり得るため、元フレームで確認してください。

## 12. ライセンス

[MIT License](LICENSE) © 2026 tanauu
