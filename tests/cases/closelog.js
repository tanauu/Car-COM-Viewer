// 読み込んだログを閉じる：ファイル名の横の × でログなしの状態に戻る。DB・フィルタは残り、
// グラフの信号は次に開いたログで表示される。自動保存・リロード後の復元・英語表示・Ethernet だけのログ
const { TD, loadDb, loadLog, waitToast, addSignal, toggleLang, jpLeft } = require('../lib');

const state = p => p.evaluate(() => {
  const tx = s => document.querySelector(s).textContent.replace(/\s+/g, ' ').trim();
  const vis = [...document.querySelectorAll('#trace .vrw')].filter(r => r.offsetParent).length;
  return [`info: ${tx('#info')} | close button ${document.querySelector('#bClose') ? 'shown' : 'none'}`,
    `tabs: ${[...document.querySelectorAll('nav [role=tab]')].map(b => b.dataset.t + '=' + (b.querySelector('.n').textContent || '-')).join(' ')}`,
    `trace rows: ${vis} | count "${tx('#fCount')}" | stats "${tx('#stats').slice(0, 30)}" | bus "${tx('#busload').slice(0, 20)}"`,
    `filters: fId=${document.querySelector('#fId').value} | db ${tx('#nDb')} | ch options ${document.querySelector('#fCh').options.length}`,
    `graph: ${tx('#gList').slice(0, 110)} | msg options ${document.querySelector('#gMsg').options.length}`].join('\n');
});
const stored = p => p.evaluate(() => new Promise(res => {
  const r = indexedDB.open('canla', 1);
  r.onsuccess = () => {
    const tx = r.result.transaction('kv', 'readonly'), s = tx.objectStore('kv').get('state');
    tx.oncomplete = () => { r.result.close(); const st = s.result; res(st ? `log=${st.log} signals=${st.g.ser.length}` : 'none'); };
  };
}));

module.exports = async t => {
  const p = await t.page({ width: 1366, height: 860 });
  t.log('start:', await p.textContent('#info'), '| close button', await p.$('#bClose') ? 'shown' : 'none');
  await loadDb(p, TD('graph', 'many.dbc'));
  await loadLog(p, TD('graph', 'many.asc'));
  await p.fill('#fId', '200,210'); await p.press('#fId', 'Enter');
  // フィルタが効くまで待つ（以前はタイミング次第で、効く前の件数を記録していた）
  await p.waitForFunction(() => /^3,300 \//.test(document.querySelector('#fCount').textContent.trim()));
  await p.click('nav button[data-t=graph]');
  await addSignal(p, 'Powertrain', 'VehSpeed'); await addSignal(p, 'Body', 'Gear');
  t.log('title of ×:', await p.getAttribute('#bClose', 'title'));
  t.log('info title:', await p.getAttribute('#info', 'title'));
  t.log('--- open\n' + await state(p));

  // 閉じる
  t.log('toast:', await waitToast(p, () => p.click('#bClose')));
  t.log('--- closed\n' + await state(p));
  for (const tb of ['trace', 'ext', 'stats', 'diag', 'eth', 'graph']) await p.click(`nav button[data-t=${tb}]`);
  t.log('export without a log:', await waitToast(p, async () => { await p.click('#bExp'); await p.click('#menu button[data-x=csv]'); }));
  await p.waitForTimeout(2000); t.log('auto-saved:', await stored(p));

  // 英語表示
  await toggleLang(p);
  t.log('en:', await p.textContent('#info'), '|', (await p.textContent('#gList')).trim(), '| japanese left:', (await jpLeft(p)).join(' ; ') || 'none');
  await toggleLang(p);

  // 次のログを開くと、閉じる前の信号を表示する
  t.log('reopen:', await loadLog(p, TD('graph', 'many.asc')));
  t.log('--- reopened\n' + await state(p));

  // 閉じた状態でリロード → 復元すると、DB と信号が戻り、ログを開くと同じ画面
  await waitToast(p, () => p.click('#bClose')); await p.waitForTimeout(2000);
  await p.reload(); await p.waitForSelector('#wsYes'); await p.click('#wsYes'); await p.waitForTimeout(300);
  t.log('restored while closed:', (await p.textContent('#wsb')).replace(/\s+/g, ' ').replace(/\([^()]*\d:\d\d[^()]*\)/, '(date)'));
  await loadLog(p, TD('graph', 'many.asc'));
  t.log('--- after restore and open\n' + await state(p));

  // Ethernet だけのログ
  const q = await t.page({ width: 1366, height: 860 });
  await loadDb(q, TD('ethernet', 'eth.arxml')); await loadLog(q, TD('ethernet', 'eth.blf'));
  await q.click('nav button[data-t=eth]');
  t.log('eth before:', (await q.textContent('#xCount')).trim(), '| tab', await q.textContent('nav button[data-t=eth]'));
  await waitToast(q, () => q.click('#bClose'));
  await q.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); // 表の描き直しを待つ
  t.log('eth after:', `"${(await q.textContent('#xCount')).trim()}"`, '| tab', await q.textContent('nav button[data-t=eth]'), '| rows', (await q.$$('#t-eth .vrw')).length, '| detail', (await q.textContent('#xdet')).slice(0, 30));
};
