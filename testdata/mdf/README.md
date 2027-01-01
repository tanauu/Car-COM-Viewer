# MDF（ETAS INCA の計測データ）のサンプル / MDF sample measurements

架空のデータです（実車の計測ではありません）。`tests/gen/mdf_fixtures.py`（asammdf、開発時だけ使用）で作りました。
Synthetic data, not a real vehicle. Made with `tests/gen/mdf_fixtures.py` (asammdf, used only during development).

| File / ファイル | 内容 / Content |
|---|---|
| `drive_sample.mf4` | MDF 4.10、20 秒、12 信号（VehicleSpeed、EngineSpeed、Accelerator、MotorTorqueReq/Act、BatteryCurrent/Voltage、SOC、MotorTemperature、Brake、Gear P/R/N/D、Ignition）、ラスタ 5 / 10 / 100 / 1000 ms、ECU は ECM・MCU・BMS・VCU・CAN。イベント（EV）3 件: IG ON 0.2 s、Brake ON 13.2 s、Stop 19.5 s |
| `drive_sample.dat` | 同じ信号の MDF 3.30（INCA の `.dat` と同じ形式。イベントなし） / the same signals as MDF 3.30 (no events) |

## 手順 / Steps

1. `VehBusLens_v2.5.html` を開き、「ログを開く」で `drive_sample.mf4` を選ぶ（ドロップでもよい）。グラフのタブが開き、左に信号の一覧が出る。
   Open `VehBusLens_v2.5.html`, choose `drive_sample.mf4` with **Open log** (or drop it). The graph tab opens with the signal list.
2. 「ECU・機器」で BMS を選ぶと、BatteryCurrent・BatteryVoltage・SOC だけになる。「ラスタ」で 5 ms を選ぶと MotorTorqueReq・MotorTorqueAct。
3. VehicleSpeed・EngineSpeed・Gear をクリックして「グラフに追加（3 件）」。Gear は帯になり P・R・N・D が書かれる。上に IG ON・Brake ON・Stop のマーカー（分類「MDF イベント」）。
4. グラフをクリックしてカーソル A、Shift＋クリックで B。下の表に A・B の値、Δ、区間の最小・最大・平均・件数。
5. 「エクスポート」→「グラフの値をCSV」で範囲（全体・表示範囲・A–B・マーカーの間）と形式（縦長・横長）を選んで保存。

ほかの形（同じ名前の信号、無効なサンプル、圧縮、列形式、壊れたファイルなど）は `tests/fixtures/` にあります（[tests/README.md](../../tests/README.md)）。
More cases (duplicate names, invalid samples, compression, column layout, broken files) are in `tests/fixtures/`.
