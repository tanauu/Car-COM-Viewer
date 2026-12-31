// マーカー管理のパネル: 下の折りたたみ（解析結果から・出力・カテゴリーの名前と色）をすべて開いても、低い画面で
// 最後のカテゴリーと「既定に戻す」までスクロールで届くか。一覧の高さは保たれるか
const { TD, loadDb, loadLog } = require('../lib');

module.exports = async t => {
  for (const [width, height] of [[1440, 900], [1280, 720], [1366, 640]]) {
    const p = await t.page({ width, height });
    await loadDb(p, TD('graph', 'many.dbc')); await loadLog(p, TD('graph', 'many.asc'));
    await p.setInputFiles('#iMk', TD('markers', 'many_markers.json')); await p.waitForSelector('#mka button'); await p.click('#mka button.pri');
    await p.click('nav [data-t=graph]'); await p.click('#gMkList'); await p.waitForTimeout(150);
    for (const s of ['解析結果から', '出力・読み込み', 'カテゴリーの名前と色']) await p.click(`#mkp summary:has-text("${s}")`);
    const reset = p.locator('#mkp .mkd2[data-d=cOpen] button').last();
    await reset.scrollIntoViewIfNeeded();
    t.log(`${width}x${height}:`, await p.evaluate(() => {
      const d = document.querySelector('#mkp'), dr = d.getBoundingClientRect(), rows = d.querySelectorAll('.mkcats > div');
      const btn = [...d.querySelectorAll('.mkd2[data-d=cOpen] button')].pop(), br = btn.getBoundingClientRect(), last = rows[rows.length - 1].getBoundingClientRect();
      const inside = r => r.top >= dr.top - 1 && r.bottom <= dr.bottom + 1;
      return `${rows.length} categories | last row ${inside(last) ? 'reachable' : 'CUT OFF'} | "${btn.textContent}" ${inside(br) ? 'reachable' : 'CUT OFF'} | list ≥ 150px: ${d.querySelector('.mkl').clientHeight >= 150}`;
    }));
    // 色を変えると反映される（届いた欄が操作できる）
    await p.locator('#mkp input[data-ce=other]').fill('Other (edited)'); await p.locator('#mkp input[data-ce=other]').press('Tab');
    t.log('  edited:', await p.evaluate(() => ccvState().MK.cats.find(c => c.k === 'other').en));
  }
};
