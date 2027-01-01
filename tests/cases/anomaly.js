// 異常の自動検出：testdata/anomaly に仕込んだ 12 種類が見つかり、余計なものが出ないこと（SNA の値は除く）。
// 重要度・種類の絞り込み、トレース・グラフへのジャンプ、英語表示、DB を外したとき、ログを閉じたとき
const { TD, loadDb, loadLog, waitToast, toggleLang, jpLeft } = require('../lib');

const table = p => p.evaluate(() => [...document.querySelectorAll('#anom tbody tr')].map(r => [...r.children].map(c => c.innerText.trim()).join(' | ')));
const frame = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

module.exports = async t => {
  const p = await t.page({ width: 1366, height: 860 });
  await loadDb(p, TD('anomaly', 'anomaly.dbc'));
  await loadLog(p, TD('anomaly', 'anomaly.asc'));
  await p.waitForTimeout(300); // 読み込みのあと自動で調べる
  t.log('badge after loading:', await p.textContent('nav button[data-t=anom] .n'));
  await p.click('nav button[data-t=anom]');
  t.log('count:', await p.textContent('#aCount'));
  t.log('--- all\n' + (await table(p)).join('\n'));

  // 絞り込み
  await p.selectOption('#aSev', '3'); t.log('errors only:', (await table(p)).map(r => r.split(' | ')[1]).join(', '));
  await p.selectOption('#aSev', ''); await p.selectOption('#aKind', 'range'); t.log('kind range:', (await table(p)).length, 'row');
  t.log('kind options:', await p.evaluate(() => [...document.querySelectorAll('#aKind option')].map(o => o.textContent).join(', ')));
  await p.selectOption('#aKind', '');

  // 詳細とジャンプ：途切れ → この ID に絞ってトレースで
  const row = async kind => { const j = await p.evaluate(k => [...document.querySelectorAll('#anom tbody tr')].find(r => r.children[1].innerText.trim() === k).dataset.j, kind); await p.click(`#anom tr[data-j="${j}"]`); };
  await row('途切れ');
  t.log('detail:', (await p.textContent('#adet')).replace(/\s+/g, ' ').slice(0, 160));
  t.log('times:', await p.evaluate(() => [...document.querySelectorAll('#adet .aocc button')].map(b => b.textContent).join(', ')));
  await p.click('#aOnly'); await frame(p);
  t.log('trace:', await p.$eval('nav button[aria-selected=true]', e => e.dataset.t), '| filter', await p.inputValue('#fId'), '| selected', await p.evaluate(() => { const r = document.querySelector('#trace .vrw.sel'); return r ? [...r.children].slice(1, 5).map(c => c.innerText.trim()).join(' ') : 'none'; }));
  await p.fill('#fId', ''); await p.press('#fId', 'Enter');
  // 発生時刻のボタン → トレースのその時刻
  await p.click('nav button[data-t=anom]'); await row('エラーフレーム');
  await p.click('#adet .aocc button:nth-child(3)'); await frame(p);
  t.log('time button:', await p.evaluate(() => { const r = document.querySelector('#trace .vrw.sel'); return r ? [...r.children].slice(1, 6).map(c => c.innerText.trim()).join(' ') : 'none'; }));
  // 範囲外の値 → グラフ
  await p.click('nav button[data-t=anom]'); await row('範囲外の値'); await p.click('#aGraph');
  t.log('graph:', await p.$eval('nav button[aria-selected=true]', e => e.dataset.t), '|', (await p.textContent('#gList')).replace(/\s+/g, ' ').trim(), '| range', await p.inputValue('#gT0'), '~', await p.inputValue('#gT1'));
  await p.click('nav button[data-t=anom]'); await row('バス負荷が高い'); await p.click('#aGraph');
  t.log('graph (bus load):', (await p.textContent('#gList')).replace(/\s+/g, ' ').trim());

  // 英語表示
  await p.click('nav button[data-t=anom]'); await row('否定応答');
  await toggleLang(p);
  t.log('en count:', await p.textContent('#aCount'));
  t.log('en rows:\n' + (await table(p)).map(r => r.split(' | ').slice(0, 2).concat(r.split(' | ').slice(6)).join(' | ')).join('\n'));
  t.log('en detail:', (await p.textContent('#adet')).replace(/\s+/g, ' ').slice(0, 120));
  // グラフのバス負荷の名前は追加したときの言語のまま（既存の動き）、通知は前の文のまま
  const jp = (await jpLeft(p)).filter(x => !/バス負荷|件を .* 秒で読込/.test(x));
  t.log('japanese left:', jp.join(' ; ') || 'none');
  await toggleLang(p);

  // DB を外す → DB が要るもの（範囲外・DB と違う長さ）が消え、長さの変化として出る
  await p.click('#bDbc'); await p.click('#dbList button[data-x="0"]'); await p.keyboard.press('Escape');
  await p.click('nav button[data-t=anom]'); await frame(p);
  t.log('without DB:', (await table(p)).map(r => r.split(' | ')[1] + ' ' + r.split(' | ')[4]).join(', '));

  // ログを閉じる
  await waitToast(p, () => p.click('#bClose'));
  t.log('closed:', await p.textContent('#anom'), '| badge', `"${await p.textContent('nav button[data-t=anom] .n')}"`);
};
