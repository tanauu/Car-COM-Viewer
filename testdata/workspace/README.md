# 作業ファイル（保存・開く）のテストデータ

「エクスポート → 作業ファイルを開く」で、作業の状態が元に戻るかを確かめるためのファイルです。ログと DB は、ほかのフォルダのテストデータを使います。

| ファイル | 内容 | 一緒に使うログ・DB |
|---|---|---|
| `many_work_withdb.json` | DB の中身を**入れて**保存した作業。ファイルだけで DB も戻る | `../graph/many.asc` |
| `many_work.json` | 上と同じ作業を、DB の中身を**入れずに**保存したもの | `../graph/many.dbc`、`../graph/many.asc` |
| `eth_work.json` | Ethernet の作業（DB の中身なし）。SOME/IP の信号をグラフに入れ、Ethernet タブは SOME/IP 表示 | `../ethernet/eth.arxml`、`../ethernet/eth.blf` |
| `not_work.json` | このツールの作業ファイルではない JSON（断られることの確認用） | なし |

`many_work*.json` に入っている作業:

- DB: `many.dbc`（Ch 全て）
- トレースのフィルタ: ID `200,210`、信号の条件 `VehSpeed > 80`
- グラフの信号 6 本: VehSpeed・EngRpm・Throttle（線）、Brake・Gear（帯）、Steer（非表示）
- 表示範囲 5〜15 秒、カーソル A 8 秒・B 12 秒
- 開いているタブ: グラフ

## 手順と期待される結果

各手順は、ツールを開き直してから（「前回の作業があります」が出たら「破棄」を押して）始めてください。

### 1. DB の中身入り（`many_work_withdb.json`）

1. 「エクスポート」→「作業ファイルを開く」で `many_work_withdb.json` を選ぶ（画面へのドラッグ＆ドロップでも可）。
2. 「DB 1 件とフィルタを復元しました」と出て、DB管理の数字が 1 になる。画面の下に「many.asc を開くと、グラフの信号 6 件と表示範囲が戻ります」と出る。
3. 「ログを開く」で `../graph/many.asc` を開く。
4. グラフタブに戻り、上の作業がすべてそろう。トレースタブの件数は「1,275 / 4,800 件」。

### 2. DB の中身なし（`many_work.json`）

1. `many_work.json` を開く。「必要な DB: many.dbc」と出る。
2. 画面下の「DB を読み込む」で `../graph/many.dbc` を読み込む。Ch と順番が当てはまり、案内が「many.asc を開くと…」に変わる。
3. `../graph/many.asc` を開く。結果は 1 と同じになる。

### 3. DB なしで続ける（`many_work.json`）

1. `many_work.json` を開き、画面下の「DB なしで続ける」を押す。
2. `../graph/many.asc` を開く。DB管理は 0 のまま。
3. グラフの信号 6 本・表示範囲・カーソルは戻る（信号の定義は作業ファイルに入っているので、DB がなくても描ける）。
4. 信号の条件 `VehSpeed > 80` は DB がないと使えないため、トレースの件数は ID のフィルタだけの「3,300 / 4,800 件」になる。

### 4. Ethernet（`eth_work.json`）

1. `eth_work.json` を開く。「必要な DB: eth.arxml」と出る。
2. `../ethernet/eth.arxml` を読み込み、`../ethernet/eth.blf` を開く。
3. Ethernet タブが SOME/IP 表示で開き（149 件）、グラフタブに Batt_PDU.BattVolt と Chg_PDU.ChgState が入っている。

### 5. ほかの JSON（`not_work.json`）

1. `not_work.json` を開く。
2. 「このツールの作業ファイルではありません」と出て、何も変わらない。
