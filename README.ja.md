# Car COM Viewer

[English](README.md) · **日本語** · [リリース](https://github.com/tanauu/Car-COM-Viewer/releases) · [MIT](LICENSE)

CANと車載Ethernetの記録をブラウザで解析できます。BLF・ASCのトレース表示、DBC・AUTOSAR ARXMLを使った波形表示、診断応答の確認に対応しています。インストールやCANインターフェースは不要です。

**[ブラウザでデモを試す](https://tanauu.github.io/Car-COM-Viewer/)** · [通常版をダウンロード](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_v2.3.html) · [オフラインデモ](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/Car_COM_Viewer_demo.html)

デモは架空の通信ログを自動で開きます。「異常検出」タブの数字は情報を除いた18行、一覧は情報を含む19行です。

![異常検出の一覧とDoIPの拒否応答の詳細](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/anomalies-ja.png)

## ログを開く

1. [v2.3のHTMLをダウンロード](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/Car_COM_Viewer_v2.3.html)し、保存したファイルをPCのChromeまたはEdgeで開きます。国旗ボタンで日本語と英語を切り替えられます。
2. ログを画面にドロップします。CAN信号の波形を見るときはDBCまたはARXMLも追加し、「DB管理」で対象チャンネルを確認します。
3. 「異常検出」で気になる行を選ぶと、詳細から元のフレームへ移動できます。

解析処理はブラウザ内で行います。通常版はオンライン時にGoogle Fontsを読み込みます。機密ログは社内規定に従ってオフラインで扱ってください。設定や保存した作業内容がブラウザに残ることがあります。

## サンプルで応答遅延を見分ける

[架空のASCログ](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/ethernet_anomaly/eth_anomaly.asc)または[同じ内容のBLF](https://github.com/tanauu/Car-COM-Viewer/raw/refs/heads/canalizer/testdata/ethernet_anomaly/eth_anomaly.blf)を開きます。DBは不要です。「異常検出」で絞り込みを解除し、応答待ちを順に5秒、5秒、1秒にすると、**エラー3行・警告15行・情報1行の計19行**が表示されます。

| 時刻 | 確認する行 | 読み取れること |
| --- | --- | --- |
| 1.003秒 | `1234.0001` | サーバーが `E_NOT_READY` を返しています。 |
| 2.100秒 | `1234.0004` | 要求から1秒以内に応答がありません。 |
| 3.601秒 | DoIP `1001→0E80` | 「Ethernet タブで表示」で宛先に到達できないことを示すNACK 06を確認できます。 |

「SOME/IP 応答待ち」を2秒にすると、`1234.0004` の警告が消えて計18行になります。応答が遅れた例です。一方、`1234.0002` の未応答2件は1行にまとまって残ります。設定は保存されるので確認後に1秒へ戻してください。

[サンプルの構成](testdata/ethernet_anomaly/README.md) · [期待結果](tests/expected/ethanom.txt)

<details>
<summary>Ethernetタブで元フレームを確認する画面</summary>

![Ethernetのフレーム詳細](https://github.com/tanauu/Car-COM-Viewer/releases/download/v2.3/ethernet-ja.png)

</details>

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

リポジトリ直下で `node scripts/build-demo.cjs` を実行し、`_site/index.html` を開くと、架空ログを組み込んだデモを試せます。[リリースノート](docs/v2.3.md) · [回帰テスト](tests/README.md)

[MITライセンス](LICENSE) © 2026 tanauu
