# Car COM Viewer

[English](README.md) · **日本語** · [v2.3](https://github.com/tanauu/Car-COM-Viewer/releases/tag/v2.3) · [MIT](LICENSE)

ブラウザでBLF・ASCログを開き、DBCやARXMLでデコードした信号をグラフに表示します。波形で気になる時刻を選ぶと、トレースで元のCANフレームと物理値を照合できます。

**[オンラインデモを開く](https://tanauu.github.io/Car-COM-Viewer/)**　｜　[通常版をダウンロード](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_v2.3.html)　｜　[サンプルASC](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/graph/many.asc)・[DBC](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/graph/many.dbc)

## 1. グラフで信号の変化を比べる

デモでは30秒間・4,800フレームの架空の走行ログを読み込み、車速、エンジン回転数、スロットル開度、ギア、ブレーキを同じ時間軸に並べています。

![車速と回転数、スロットル開度、ギア、ブレーキを同じ時間軸で表示したグラフ](docs/screenshots/graph-ja.png)

- 波形をクリックするとカーソルが移動します。範囲をドラッグすると拡大し、「全体表示」で元に戻ります。
- 「B を置く」で2本目のカーソルを追加し、区間内の最小値・最大値・平均値を確認できます。
- 「信号を検索」に `Torque` と入力して候補を選ぶと、トルクも比較できます。

## 2. トレースで元のデータを確かめる

デモを開いた直後のカーソルは **12.500秒** です。「この時刻をトレースで」を押すと、Ch 1の `0x200 Powertrain` が選択されます。カーソルを動かした後は、トレースの「時刻へ」に `12.5` と入力してEnterを押してください。

![トレースで選択したPowertrainフレームとデコードした信号](docs/screenshots/trace-ja.png)

このフレームのデータは `20 23 09 36 10 82 3B 4F` です。DBCの定義に従って先頭から2バイトずつをリトルエンディアンで読むと、グラフの値と照合できます。

| 信号 | データ | raw値 | 物理値 |
| --- | --- | ---: | ---: |
| VehSpeed | `20 23` | 8992 | 89.92 km/h |
| EngRpm | `09 36` | 13833 | 3458.25 rpm（画面表示は3458.3） |

ID欄に `200` を入力すると、このメッセージだけを追えます。上下キーで前後のフレームを選び、詳細欄の `OilP` の「グラフ」を押すと油圧の波形も追加できます。

## 手元のログを解析する

1. 通常版のHTMLを保存して、PCのChromeまたはEdgeで開きます。インストールは不要です。
2. BLFまたはASCをドロップします。DBがなくても時刻、ID、データをトレースで確認できます。
3. DBCまたはARXMLを追加し、「DB管理」でチャンネルを確認します。トレースの信号詳細やグラフの検索欄から、表示する信号を選びます。

解析はブラウザ内で行います。通常版はオンライン時にGoogle Fontsを読み込みます。機密ログは社内規定に従ってオフラインで扱ってください。設定や作業内容がブラウザに残る場合があります。

### 補助機能

「異常検出」では通信の途切れや応答遅延の候補を探せます。[Ethernetの解析例](testdata/ethernet_anomaly/README.md)も用意しています。

## 対応形式・プロトコル

| 対象 | v2.3で確認できる内容 |
| --- | --- |
| 記録形式 | Vector ASC・BLF、対応するEthernetフレーム |
| CAN / CAN FD | 標準・拡張ID、周期、バス負荷の推定、信号波形 |
| DBC / AUTOSAR ARXML | CAN信号定義、クラスタ割り当て、Container・Multiplexed I-PDU |
| ISO-TP / UDS / OBD | 通常アドレッシング、ペイロード再構成、サービス、否定応答、応答保留 |
| Ethernet / IP | VLAN、IPv4・IPv6、UDP、TCP、断片やシーケンスの確認 |
| SOME/IP / SD / TP | 要求と応答、サービス提供・購読、セグメント再構成 |
| DoIP | ルーティング有効化、診断メッセージ、NACK |

**判定上の注意**　本ツールは記録済みログの解析用です。デコード範囲はDB定義に依存します。複数チャンネルで同じアドレスと識別子を使うと、別チャンネルのSOME/IP応答と対応付く場合があります。また、TTL満了後のStopOfferによって満了を見逃す場合があります。異常候補は元のトレースと照合してください。

## デモと開発

リポジトリ直下で `node scripts/drive-demo.cjs` を実行し、`_site/index.html` を開くと、架空ログを組み込んだデモを試せます。[リリースノート](docs/v2.3.md) · [回帰テスト](tests/README.md)

[MITライセンス](LICENSE) © 2026 tanauu
