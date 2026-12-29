// 速さ：200 万フレーム（60 ID、約 12 分、約 130 MB）の ASC をテストの中で作り、決めた時間内に終わるか。
// 読み込み・異常検出・ID のフィルタ・信号の条件・グラフへの信号の追加。
// 時間は PC によって違うので、結果には「時間内か」だけを書く（実際の秒数は SLOW のときと、環境変数 PERF_SHOW=1 のときに出す）。
// 目安（このテストを作った環境）：読み込み 6 秒、異常検出 0.2 秒、フィルタ 0.1 秒以下、条件 0.1 秒、グラフ 0.2 秒
const fs = require('fs'), path = require('path');
const { loadDb, loadLog, addSignal } = require('../lib');

const LIMIT = { load: 30, anomaly: 3, filter: 3, cond: 5, graph: 3 }; // 秒
const N = 2_000_000;

function makeAsc(file) {
  // ID 0x100〜0x13B（60 個）、周期 10・20・50・100 ms。0x100 は信号のある Engine
  const ids = Array.from({ length: 60 }, (_, k) => [0x100 + k, [0.01, 0.02, 0.05, 0.1][k % 4]]);
  const rate = ids.reduce((s, [, p]) => s + 1 / p, 0), T = N / rate;
  const fd = fs.openSync(file, 'w');
  fs.writeSync(fd, 'date Mon Dec 28 09:00:00.000 am 2026\nbase hex  timestamps absolute\ninternal events logged\nBegin Triggerblock\n');
  // 時刻順に並べる：10 ms ごとの枠で、その枠に来る ID を書く
  let n = 0, buf = [];
  for (let s = 0; n < N; s++) {
    const t0 = s * 0.01;
    for (const [k, [id, per]] of ids.entries()) {
      if (s % Math.round(per / 0.01)) continue;
      const tt = t0 + k * 0.0001, v = ((s + k) & 255).toString(16).toUpperCase().padStart(2, '0');
      buf.push(`${tt.toFixed(6).padStart(11)} 1  ${id.toString(16).toUpperCase()}             Rx   d 8 ${v} ${v} 30 40 00 00 00 00`);
      if (++n >= N) break;
    }
    if (buf.length >= 50000) { fs.writeSync(fd, buf.join('\n') + '\n'); buf = []; }
  }
  fs.writeSync(fd, buf.join('\n') + '\nEnd TriggerBlock\n'); fs.closeSync(fd);
  return T;
}

module.exports = async t => {
  const src = path.join(t.tmp, 'big.asc'), dbc = path.join(t.tmp, 'big.dbc');
  makeAsc(src);
  fs.writeFileSync(dbc, 'VERSION ""\n\nBO_ 256 Engine: 8 ECU\n SG_ Speed : 0|8@1+ (1,0) [0|255] "km/h" Vector__XXX\n SG_ Load : 8|8@1+ (1,0) [0|100] "%" Vector__XXX\n');
  t.log('file:', Math.round(fs.statSync(src).size / 1e6 / 10) * 10, 'MB');
  const res = (k, s) => (process.env.PERF_SHOW && console.log(k, s.toFixed(2), 's'), t.log(`${k.padEnd(8)} within ${LIMIT[k]} s:`, s <= LIMIT[k] ? 'yes' : `SLOW (${s.toFixed(1)} s)`));

  const p = await t.page();
  p.setDefaultTimeout(120000);
  await loadDb(p, dbc);
  let a = Date.now();
  const toast = await loadLog(p, src);
  res('load', (Date.now() - a) / 1000);
  t.log('loaded:', toast.replace(/ [\d.]+ 秒/, ' N 秒'), '|', await p.textContent('#fCount'));

  // 異常検出（「再検出」の時間）。Engine.Load は 0〜100 % なので範囲外が見つかる
  await p.waitForFunction(() => document.querySelector('#nAnom').textContent !== '', null, { timeout: 60000 });
  const ms = await p.evaluate(() => { const t0 = performance.now(); document.querySelector('#aRun').click(); return performance.now() - t0; });
  res('anomaly', ms / 1000);
  t.log('anomaly:', await p.textContent('#aCount'));

  // ID のフィルタ（入力から 250 ms 待ってから絞るので、その分を引く）
  a = Date.now();
  await p.fill('#fId', '100 13B'); await p.waitForFunction(() => !/^2,000,000 \//.test(document.querySelector('#fCount').textContent));
  res('filter', (Date.now() - a - 250) / 1000);
  t.log('filter:', await p.textContent('#fCount'));
  await p.fill('#fId', ''); await p.waitForFunction(() => /^2,000,000 \//.test(document.querySelector('#fCount').textContent));

  // 信号の条件
  a = Date.now();
  await p.fill('#fCond', 'Speed > 200'); await p.press('#fCond', 'Enter');
  await p.waitForFunction(() => document.querySelector('#fCondInfo').textContent !== '');
  res('cond', (Date.now() - a) / 1000);
  t.log('cond:', await p.textContent('#fCondInfo'));
  await p.fill('#fCond', ''); await p.press('#fCond', 'Enter');

  // グラフに信号を追加して描く
  await p.click('nav button[data-t=graph]');
  a = Date.now();
  await addSignal(p, 'Engine', 'Speed');
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  res('graph', (Date.now() - a) / 1000);
  t.log('graph:', (await p.textContent('#gList')).replace(/\s+/g, ' ').trim());
};
