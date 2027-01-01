# 回帰テスト

`VehBusLens_v2.5.html` を実際にブラウザ（Chromium）で開いてログや DB を読み込み、表示や計算の結果を
`tests/expected/*.txt`（正解）と比べます。ツールを直したあとに実行して、ほかの機能が壊れていないかを確かめます。

## 準備（初回だけ）

Node.js 18 以降と Python 3 が必要です。リポジトリのフォルダで次を実行します。

```bash
npm install
```

```bash
npx playwright install chromium
```

## 実行

```bash
npm test
```

（`node tests/run.js` と同じです。）すべて一致すれば「すべて正解と一致」と出ます。違うところがあると、
テスト名と違う行（正解と結果）を表示し、結果の全文を保存した場所を示します。全部で 2 分ほどかかります。

| 使い方 | 内容 |
|---|---|
| `node tests/run.js graph eth` | 名前を指定して一部だけ実行 |
| `node tests/run.js --html 別の.html` | 別のファイル（古い版など）を対象にする |
| `node tests/run.js --update` | 今の結果を正解として保存する |

**`--update` は、結果の違いが意図どおり（機能を変えた・直した）と確かめてから使ってください。**
保存した `tests/expected/*.txt` の差分は、git で確認してからコミットします。

## テスト項目

ツールの機能と、それを確かめるテストの対応です。機能を足したら、ここに行を足し、テストも足します。

| 機能 | 自動テスト |
|---|---|
| ログの読み込み（ASC・BLF、ASC の書き方の違い、進み具合、中止） | `blf`、`ascfmt`、`loading` |
| DB の読み込み（DBC・ARXML、進み具合、中止） | `dbload`、`lenfield`、`container` |
| 壊れたファイル・違うファイル | `broken`（BLF は `blf`） |
| トレース（信号の解読・マルチプレクス・キー操作・時刻へ・詳細・ビット表示） | `trace`、`tracenav` |
| フィルタ（ID・範囲・除外・上位桁・名前・データ） | `filters`、`tracenav` |
| 信号の条件 | `cond` |
| 拡張ID（J1939 の分解と絞り込み） | `ext`、`filters` |
| ID統計・バス負荷 | `trace`、`busload` |
| 異常検出（CAN・診断） | `anomaly`、`diagresp` |
| 異常検出（Ethernet：SOME/IP・SD・DoIP・TCP・組み立て） | `ethanom` |
| グラフ（範囲・カーソル・区間統計・検索・パネル・段の高さ） | `graph`、`layout` |
| 診断（UDS/OBD・ISO-TP） | `trace`、`filters` |
| Ethernet（SOME/IP・DoIP・組み立て・長さフィールド） | `eth`、`reassembly`、`lenfield` |
| エクスポート（トレースの CSV・ASC、ID統計・診断・Ethernet の CSV、グラフの CSV・PNG） | `export`、`exportall` |
| 作業の保存と復元、ログを閉じる | `workspace`、`closelog` |
| 画面の配置 | `layout` |
| 英語表示 | `i18n`（ほかのテストでも一部） |
| 速さ（200 万フレーム） | `perf` |
| イベントマーカー（追加・編集・削除・ロック・グラフとトレースの表示・パネル・ショートカット・作業ファイル・JSON/CSV・解析結果から・1000 件） | `markers` |
| マーカー管理のパネルが低い画面でも下までスクロールできる（カテゴリーの名前と色・既定に戻す） | `mkpanel` |
| ログの切り出し（範囲・出力の対象・ASC/BLF/CSV/JSON・時刻・境界・ZIP・まとめて・取り消し・開き直し） | `trim`、`markers`、`gen/blf_check.py`（python-can） |
| 製品名 VehBusLens（題名・ヘッダー・meta・旧名が画面に残らない・旧名のマーカー JSON/CSV と古い作業ファイルを読める・新しいファイルの名前） | `rename` |
| 計測データ MDF 3 / MDF 4 の読み込み（版・ブロック・データ型・変換・圧縮・無効なサンプル・イベント・壊れたファイル・見分け・式・Worker で動くこと）。値は asammdf で読んだ参照と比べる | `mdfcore` |
| 計測データの画面（開く・エラー・タブ・信号の一覧・検索・ECU・ラスタ・同じ名前・グラフ・カーソル・区間統計・文字の値・イベントのマーカー・CSV 縦長／横長・作業の保存と復元・英語・CAN との切り替え） | `mdf`、デスクトップ版は `desktop_smoke.py` |
| デスクトップ版の移行（Car COM Viewer の設定・保存領域を一度だけコピー、上書きしない、失敗したら元のまま使う） | `python tests/desktop_migration.py [旧 HTML]`（Qt のテスト用フォルダで実行。CI で Linux・Windows・macOS） |

### 手で確かめる項目

自動テストは Chromium だけで、ファイルは `setInputFiles` で渡します。次は版を上げる前に手で確かめます。

| 項目 | 確かめること |
|---|---|
| ブラウザ | Chrome と Edge で開き、ログと DB を読み込める |
| ドラッグして開く | ログ・DB・作業ファイルを画面にドラッグして開ける |
| 実機のログ | 実際の CAN・Ethernet のログで、件数・信号の値・診断の表示が自然か |
| 保存したファイル | CSV を Excel で開ける（文字化けしない）、書き出した ASC・BLF を CANalyzer などで開ける（BLF は CI で python-can による確認あり） |
| 見た目 | 文字の重なり・はみ出しがない（1366 px と 900 px、日本語と英語） |

### 回すタイミング

- ツールを直したら、コミットの前に `npm test` で全部回す。
- 結果が変わったら、意図どおり（機能を変えた・直した）と確かめてから `--update` で正解を更新し、`tests/expected/` の差分も一緒にコミットする。
- 版を上げる前（v2.4 など）に、上の「手で確かめる項目」もする。

## テストの中身

| 名前 | 確かめること | 使うデータ |
|---|---|---|
| `anomaly` | 異常検出：`testdata/anomaly` に仕込んだ 12 種類（途切れ・送信停止・途中から開始・早すぎる送信・長さの変化・DB と違う長さ・エラーフレーム・範囲外の値・バス負荷・否定応答・応答なし・ISO-TP の誤り）が見つかり、余計なものが出ないか（SNA・NRC 0x78・応答不要の要求は除く）。重要度・種類の絞り込み、トレース（ID の絞り込み・時刻のボタン）とグラフへのジャンプ、英語表示、DB を外したとき、ログを閉じたとき | `testdata/anomaly/*` |
| `diagresp` | 異常検出の診断の「応答なし」「最終応答なし」：要求と応答を ECU（要求 ID と組になる応答 ID）ごとに対応付けて判定するか。2 ECU で片方だけ応答、同じ ECU の連続要求で 1 件欠け、別 Ch、29bit、機能アドレス（複数応答・一部・なし）、NRC 0x78 のあとの最終応答あり／なし／複数回／別 ECU の 78、5 秒の境界、初回と 78 のあとの待ちを別々に変える、待ちの途中でログが終わる、応答不要の要求、応答不要＋ NRC 0x78（38 通り）。画面の表示と待ち時間の設定（記憶・不正な値・英語） | テスト内で作る |
| `ethanom` | 異常検出の Ethernet：`testdata/ethernet_anomaly` に仕込んだ 19 件（SOME/IP のエラー応答・応答なし、SD の TTL 切れ・SubscribeEventgroupNack・StopOffer、DoIP の NACK と Routing Activation の拒否、DoIP の診断の否定応答・応答なし・最終応答なし（機能アドレスも）、TCP の再送・欠け、SOME/IP-TP・IP フラグメント・TCP の組み立ての欠け）が見つかり、正常なもの（すぐの応答、RequestNoReturn、TTL 内の更新・無期限、Ack、成功・確認要の Routing Activation、応答不要、78 のあとの最終応答、NACK を返された要求、そろった組み立て、ログの終わりで切れたもの）が出ないか。ASC と BLF で同じか、作り方から作り直しても同じか。SOME/IP の応答待ち（別の設定）の効き方、前からある Ethernet のテストデータの結果、画面の一覧・種類・Ethernet タブへのジャンプ・設定の保存・英語表示 | `testdata/ethernet_anomaly`、`testdata/ethernet` |
| `exportall` | エクスポートの残り：トレースの ASC（書き出したものを読み直すと元と同じフレームになるか。11bit・29bit・RTR・エラーフレーム・CAN FD・Tx/Rx・複数 Ch）、トレースの CSV（書いたフレームと一致するか）、フィルタ後だけが出るか、診断の CSV（診断 ID の絞り込みも）、Ethernet の CSV（フレーム・SOME/IP・DoIP）、Ethernet がないときの知らせ | `gen/kinds.js` で実行時に作る、`data/test.*`、`testdata/ethernet` |
| `ascfmt` | ASC の書き方の違い：同じフレームを 16 進／10 進 × 絶対時刻／相対時刻の 4 通りで書き、どれも書いたフレームと同じに読めるか（CAN FD の DLC 9〜15、BRS・ESI、FD の行のエラーフレーム、送信要求は数えない） | `gen/kinds.js` で実行時に作る |
| `tracenav` | トレースの操作：矢印キー・PageUp/PageDown・Home/End で選ぶ行と、その行が見えているか。「時刻へ」（範囲の外・数でない値・フィルタ中）。詳細の信号の値（ASC から計算した値と比べる）とビット表示、29bit・CAN FD 64 バイト・RTR・エラーフレーム・DB なしの詳細、「グラフ」ボタン、英語表示 | `data/long.*`、`gen/kinds.js` |
| `ext` | 拡張ID タブ：29bit だけが出るか、J1939 の分解（優先度・PGN・DA・SA）が別に計算した値と一致するか（PDU1/PDU2 の境目、DP・EDP、優先度 0 と 7、DA FF）。PGN・SA・DA・Ch・ID・名前の絞り込みの件数、DB の名前、詳細、英語の見出し | テスト内で作る |
| `perf` | 速さ：200 万フレーム（約 130 MB）の ASC を作り、読み込み 30 秒・異常検出 3 秒・ID のフィルタ 3 秒・信号の条件 5 秒・グラフへの追加 3 秒の中で終わるか。実際の秒数は `PERF_SHOW=1 node tests/run.js perf` で見られる | テスト内で作る |
| `broken` | 壊れたファイル・違うファイル：空・途中で切れた・ゴミの行・CRLF・見出しなし・ログでないファイルの ASC、書き間違いのある DBC・DBC でないファイル、XML でない・途中で切れた・AUTOSAR でない ARXML。ページのエラーにならず知らせが出るか、読める所は読むか、読めないときに前のログ・DB が残るか | テスト内で作る |
| `blf` | BLF の読み込み（圧縮・非圧縮・混在・途中で切れたもの・BLF でないもの）。読み込みの区切りの大きさを変えても同じ結果か、進み具合が正しく増えるか。同じフレームを書いた ASC と BLF が同じ結果になるか | `gen/blf.py` で実行時に作る |
| `trace` | マルチプレクス信号、ID統計、診断の解読と応答時間 | `data/test.*` |
| `filters` | トレース・拡張ID・診断の ID フィルタ（範囲・除外・名前・上位桁の `*`）、PGN、ID統計の並べ替え | `data/filter.*`、`data/ext.asc` |
| `busload` | バス負荷：フレームのビット数（参照実装 `gen/canbits.py` の結果 `data/canbits.json` と比べる）、ログからのビットレート推定、ID統計タブの表（平均は参照実装の値と一致することを確認済み）、グラフ・検索・信号の条件での利用 | `testdata/graph`、`data/canbits.json` |
| `export` | グラフの保存：値の CSV（表示範囲・カーソル A〜B の区間とも、ASC から計算した値と完全一致）、PNG（形式と大きさ、カーソル表のぶん高くなること）、エクスポートメニューから、隠した信号を含めないこと | `data/long.*` |
| `lenfield` | SOME/IP の長さフィールドの大きさ：ARXML の変換設定（設定なし・1 種類だけ・2 種類＋要素ごとの割り当て）どおりに作ったデータを読めること、構造体の長さフィールドによる読み飛ばし、共用体、DB管理の表示（日本語・英語） | `data/lf_*.arxml` |
| `reassembly` | 組み立て：SOME/IP-TP（順不同・欠け、TP の応答の応答時間）、TCP をまたぐ SOME/IP（再送・欠けのあとの読み直し）、IPv4・IPv6 のフラグメント（順不同・欠け）。タブの表示、詳細、「未解読の内訳」 | `gen/eth_asm.py` → `testdata/ethernet/reassembly.asc` |
| `loading` | 読み込みの進み具合と中止：約 30 MB の ASC を作り、途中で「中止」・Esc・別のファイルを開く。中止したら前のログのまま、最後まで読めば件数が合うこと | テスト内で作る |
| `dbload` | DB（ARXML・DBC）の読み込みの表示と中止：フレーム 4,000 個の ARXML を作り、段階（ファイル → XML の解析 → 参照の整理 → 定義の取り出し）と % が出ること、複数ファイルの「n / m ファイル目」、中止すると何も追加しないこと、画面を止めずに読んだ結果が一気に読んだ結果と同じこと | テスト内で作る |
| `layout` | 画面の配置：カスタム信号は名前なしならビット位置の名前だけ、名前を入れたら末尾の [..] が単位（CSV の見出しにも単位）。ヘッダーの情報が 1 行に収まり、ポイントで全部見えるか（1366・900 px）。グラフの左パネルの表示／隠す（広い画面では記憶、狭い画面ではグラフの上に重ねて出し、信号がまだ無ければ開いた状態）。通知が右下に出て、「前回の作業」の案内と重ならないか | `data/long.*`、`testdata/ethernet/eth.*` |
| `workspace` | 作業の保存と復元：DB 2 件（Ch と順番を変更）・フィルタ・グラフ 4 信号（非表示・バス負荷を含む）・表示範囲・カーソル・タブを作り、開き直して「復元」→ ログを開くと同じ画面に戻るか。英語の案内、別のログでの信号の引き継ぎ。「破棄」・DB の全削除・「ブラウザの保存を消す」で DB の中身までブラウザから消えるか。作業ファイルの保存（確認画面、DB の中身を入れる・入れない）と読み込み（ログの前・後どちらでも。中身なしのときは足りない DB の案内と、そろったら復元、「DB なしで続ける」）、ほかの JSON を断ること、ARXML の Ethernet 信号 | `data/long.*`、`testdata/graph/many.*`、`testdata/ethernet/eth.*` |
| `cond` | 信号の条件：成り立つ区間の数と長さ（ASC から別に計算した値と一致することを確認済み）、トレースの絞り込み、前後への移動、書き間違いの知らせ方、Ethernet の信号 | `testdata/graph`、`testdata/ethernet` |
| `closelog` | ログを閉じる：ファイル名の横の × でログなしの状態に戻るか（各タブの件数・表・ID統計・バス負荷・グラフの選択肢が空になる）。DB・フィルタは残り、グラフの信号は次に開いたログで表示されるか。閉じた状態の自動保存とリロード後の復元、英語表示、Ethernet だけのログ | `testdata/graph/many.*`、`testdata/ethernet/eth.*` |
| `container` | Container PDU の詳細表示と、グラフの各信号の値（別に計算した正解 `data/cont_exp.json` と比べる）。ARXML を分けたときの読み込み | `testdata/container`、`data/*.arxml` |
| `graph` | 範囲バー、2本カーソルと区間統計（ASC から計算した値も並べて出す）、段の高さ、表示中リストの操作、信号の検索 | `data/long.*`、`testdata/graph` |
| `i18n` | 英語表示で日本語が残らないか（ログの中身は除く）、言語の記憶 | 上のデータ、`testdata/ethernet` |
| `trim` | 切り出しの中身（ブラウザを使わない）：`testdata/trim/trim_mix.asc`（CAN・29bit・RTR・CAN FD 64 バイト・BRS・ESI・エラーフレーム・Ethernet が混ざったログ）と既存のログを ASC・BLF に書いて読み直し、元と同じフレーム・フラグ・順番になるか。両端を含む範囲、時刻を 0 秒から、範囲のはみ出し・重なり、FD だけ・29bit だけ・Ethernet だけ、BLF のマーカー（日本語）、ZIP（CRC）、マーカーの JSON・CSV（引用符・改行・BOM）、ログの同一性、日付 | `testdata/trim`、`testdata/graph`、`testdata/ethernet` |
| `markers` | マーカーの画面：M キー・グラフの右クリック・ツールバー・時刻の入力で追加、入力中は M が効かない、コメントの HTML を表示しない、拡大しても位置が合う、ダブルクリックで編集、ドラッグで移動、ロック中は移動・削除できない、Shift+←/→・Enter・Esc、トレースの ⚑ とフィルターで隠れたときの知らせ、パネル（複製・検索・分類・すべて削除の確認）、JSON・CSV の出力と読み込み（別のログの警告、置き換え）、作業ファイルの保存と復元（v2.3 の作業ファイルも）、1000 件、解析結果から作る、PNG。切り出し：A–B を ASC に（プレビュー・読み直し）、フィルター＋時刻 0 の BLF（マーカーと JSON 付き）、切り出したログを開く（DB・信号・マーカーを保つ）、5 区間をマーカー名で ZIP、Esc で取り消し、英語表示 | `testdata/graph/many.*`、`testdata/workspace/many_work.json` |
| `mkpanel` | マーカー管理のパネルで「解析結果から」「出力・読み込み」「カテゴリーの名前と色」をすべて開き、1440×900・1280×720・1366×640 の画面で最後のカテゴリーと「既定に戻す」まで届くか、一覧が 150px 以上残るか、届いた欄で名前を変えられるか | `testdata/graph/many.*`、`testdata/markers/many_markers.json` |
| `eth` | Ethernet：コンテナあり・なしの BLF と ASC で同じ結果か、SOME/IP の信号、DoIP、タブの表示と検索、グラフへの追加、「未解読の内訳」 | `testdata/ethernet`、`gen/eth.py` |
| `mdfcore` | MDF の読み込み（ブラウザを使わない）：`fixtures/ref/*.json` と、チャンネルごとに名前・単位・説明・ECU・件数・時刻・物理値・無効なサンプル・64 bit の警告・イベントを比べる（asammdf の参照 19 件、作った側の値 7 件。MDF 3.00〜4.30）。MDF でないファイル・版 5・途中で切れた・壊れたリンク・ループ・大きすぎる圧縮・Zstandard・CAN の生のフレームの扱い。式（eval を使わない計算と、受け付けないもの）。`mdfLib` が外の変数なしで動く（Worker と同じ） | `fixtures/` |
| `mdf` | MDF の画面：中身で見分ける（拡張子の大文字・別の拡張子）、エラーの知らせ、使えないタブ・メニュー、一覧・検索（日本語も）・ECU・ラスタ、複数選択・ダブルクリック・重複しない、カーソル A・B と区間統計、サンプルの間・最後の後・無効な区間の値、文字の値、イベントのマーカー、CSV（縦長・横長・前の値で埋める・全体・A–B・マーカー間、BOM）、同じ名前の信号、未対応の信号の理由、作業の保存と復元（ファイルを入れない）、英語、CAN のログとの切り替えと閉じる | `fixtures/`、`data/long.asc` |

## ファイル

- `run.js`：実行と比較。読み込み時間のように毎回変わる値は、比べる前にそろえます。
- `lib.js`：共通の部品（ページを開く、DB・ログを読み込む、残っている日本語を探す など）。
- `cases/*.js`：テスト本体。`t.log(...)` で書いた行が結果になります。テストを足すときは、ここにファイルを作り、`--update` で正解を作ります。
- `data/`：テスト用の小さなログと DB。
- `gen/`：テストデータを作るスクリプト。
  - `blf.py`：`blf` テストの BLF と ASC（実行時に一時フォルダへ作ります）
  - `eth.py`：`testdata/ethernet` の `eth.blf`・`eth.asc` と、コンテナを使わない `eth_raw.blf`
  - `eth_report.py`：`testdata/ethernet/decode_report.asc`
  - `canbits.py`：CAN フレームのビット数の参照実装と、その結果 `data/canbits.json`
  - `trim_mix.py`：`testdata/trim/trim_mix.asc`（切り出しのテスト用の混ざったログ）
  - `blf_export.js`：ツールの書き出し処理で BLF・ASC を書く（`node tests/gen/blf_export.js 元.asc 出力.blf [開始 終了] [--reset] [--marker 時刻:名前:コメント]`）
  - `blf_check.py`：書いた BLF を python-can（別の実装）で読み、元のログとフレームごとに比べる（Ethernet とマーカーは構造を直接読む）。`pip install python-can` のあと `python3 tests/gen/blf_check.py 元.asc 出力.blf [--range 開始 終了] [--offset 秒]`
  - `marker_samples.js`：`testdata/markers/` のマーカーの見本
  - `kinds.js`：いろいろな種類のフレームと、それを ASC の 4 つの書き方で書く関数（`ascfmt`・`exportall`・`tracenav` で使う）
  - `mdf_fixtures.py`：`fixtures/` の MDF（INCA に似せた 12 信号の MDF 3.30・MDF 4.10、圧縮、DL/HL、多ラスタ、同じ名前、変換、無効なサンプル、日本語、壊れたファイル、版ごと 3.00〜4.20）。asammdf（LGPL、開発のときだけ使う。ツールには入れない）で作る。`pip install asammdf numpy` のあと `python3 tests/gen/mdf_fixtures.py`
  - `mdf_reference.py`：asammdf で `fixtures/` を読み、`fixtures/ref/*.json` に値を書く
  - `mdf_special.py`：asammdf では作れない形をバイト単位で作り、正解も書く（並べ替えていないレコード、VLSD、64 bit、ビッグエンディアン、入れ子の変換、MDF 4.2 の列形式、Zstandard、CAN の生のフレーム、壊れたリンク）
  - `mdf_perf.py`：速さを測る大きな MDF（例 `--mb 900 --signals 1000 [--format dat] [--deflate]`）。`fixtures/perf/` に書く（リポジトリには入れない）
- `fixtures/`：MDF のテストデータ（すべて合成）と参照の値 `ref/`。
- `expected/`：正解。
