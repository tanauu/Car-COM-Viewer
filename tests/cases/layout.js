// 画面の配置：カスタム信号の名前と単位、ヘッダーの 1 行表示、通知と「前回の作業」の案内が重ならないこと、
// グラフの左パネル（広い画面では畳んで記憶、狭い画面ではグラフの上に重ねて出す）
const { DATA, TD, loadDb, loadLog, waitToast } = require('../lib');

const box = (p, sel) => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; });
const shown = (p, sel) => p.$eval(sel, e => !e.hidden && getComputedStyle(e).display !== 'none');
const side = async p => `panel ${await shown(p, '.gside') ? 'shown' : 'hidden'} | button ${await shown(p, '#gSide') ? 'shown' : 'hidden'} pressed=${await p.getAttribute('#gSide', 'aria-pressed')} | graph width ${(await box(p, '#gwrap')).right - (await box(p, '#gwrap')).left}`;

module.exports = async t => {
  // カスタム信号：名前なしならビット位置の名前だけ（単位なし）、名前を入れたら末尾の [..] が単位
  const p = await t.page({ width: 1366, height: 860 });
  await loadLog(p, DATA('long.asc'));
  await p.click('nav button[data-t=graph]');
  await p.selectOption('#gSig', 'c'); await p.click('#gAdd');
  await p.fill('#cStart', '8'); await p.fill('#cName', 'Byte1 [rpm]'); await p.click('#gAdd');
  t.log('custom signals:', await p.evaluate(() => [...document.querySelectorAll('#gList .ser .lb')].map(e => e.textContent).join(' / ')));
  const dl = p.waitForEvent('download'); await p.click('#gCsv');
  t.log('csv header (name [unit]):', require('fs').readFileSync(await (await dl).path(), 'utf8').split('\n')[0]);

  // ヘッダー：情報は 1 行（高さが 1 行分）で、ポイントすると全部見える
  await loadDb(p, TD('ethernet', 'eth.arxml')); await loadLog(p, TD('ethernet', 'eth.blf'));
  for (const w of [1366, 900]) {
    await p.setViewportSize({ width: w, height: 860 }); await p.waitForTimeout(100);
    const h = await box(p, 'header'), i = await box(p, '#info');
    t.log(`header ${w}px: height ${h.h} | info one line ${i.h <= 20 ? 'yes' : 'NO (' + i.h + ')'} | clipped ${await p.$eval('#info', e => e.scrollWidth > e.clientWidth)}`);
  }
  t.log('info title:', await p.getAttribute('#info', 'title'));

  // グラフの左パネル：広い画面
  await p.setViewportSize({ width: 1366, height: 860 }); await p.click('nav button[data-t=trace]');
  t.log('trace tab:', await side(p));
  await p.click('nav button[data-t=graph]'); t.log('graph tab:', await side(p));
  await p.click('#gSide'); t.log('hide:', await side(p), '| stored', await p.evaluate(() => localStorage.getItem('canla-gside')));
  await p.reload(); await loadLog(p, DATA('long.asc')); await p.click('nav button[data-t=graph]');
  t.log('after reopen:', await side(p));
  await p.click('#gSide'); t.log('show:', await side(p));

  // 狭い画面：パネルはグラフの上に重ねて出す。信号がまだ無ければ開いた状態で始まる。× で閉じる
  const q = await t.page({ width: 800, height: 760 });
  await loadLog(q, DATA('long.asc')); await q.click('nav button[data-t=graph]');
  const over = async () => { const s = await box(q, '.gside'), g = await box(q, '#gwrap'); return `panel ${await shown(q, '.gside') ? 'over the graph ' + (s.left < g.right && s.right > g.left ? 'yes' : 'NO') : 'hidden'} | graph width ${g.right - g.left}`; };
  t.log('narrow, no signals:', await over());
  await q.selectOption('#gSig', 'c'); await q.click('#gAdd');
  await q.click('#gSideX'); t.log('narrow, closed:', await over());
  await q.click('#gSide'); t.log('narrow, opened:', await over());
  await q.click('#gSide'); t.log('narrow, toggled:', await over());
  const n = await box(q, 'nav'), b = await box(q, '#gSide');
  t.log('button inside the tab bar:', b.top >= n.top && b.bottom <= n.bottom && b.right <= 800 ? 'yes' : 'NO');

  // 通知：右下に出る。「前回の作業」の案内が出ているときは、その上に出て重ならない
  const r = await t.page({ width: 900, height: 700 });
  await loadDb(r, DATA('long.dbc')); await r.waitForTimeout(2000);
  await r.reload(); await r.waitForSelector('#wsYes');
  await waitToast(r, () => r.setInputFiles('#iLog', DATA('long.asc')));
  const ts = await box(r, '#toast'), ws = await box(r, '#wsb');
  t.log('toast at the right:', ts.right >= 900 - 20 ? 'yes' : 'NO', '| above the banner:', ts.bottom <= ws.top ? 'yes' : 'NO');
};
