// トレースの操作：矢印キー・PageUp/PageDown・Home/End で選ぶ行が動き、選んだ行が見えているか。
// 「時刻へ」（範囲の外・数でない値・フィルタ中）。詳細の信号の値（ASC から計算した値と比べる）とビット表示、
// 29bit（J1939 の分解）・CAN FD 64 バイト・RTR・エラーフレーム・DB なしの詳細、詳細の「グラフ」ボタン、英語表示
const fs = require('fs'), path = require('path');
const { DATA, loadDb, loadLog, toggleLang } = require('../lib');
const { FRAMES, writeAsc } = require('../gen/kinds');

const frame = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
// 選ばれている行：番号・時刻と、画面に見えているか
const sel = p => p.evaluate(() => {
  const r = document.querySelector('#trace .vrw.sel'), sc = document.querySelector('#trace .vb');
  const det = (document.querySelector('#detail .det .hint.mono:not(:first-of-type), #detail .det p.mono, #detail .det .hint.mono') || {}).textContent || '';
  const t = (/t=([\d.]+)/.exec(det) || [])[1];
  if (!r) return `t=${t} (row not drawn)`;
  const a = r.getBoundingClientRect(), b = sc.getBoundingClientRect();
  const vis = a.top >= b.top - 1 && a.bottom <= b.bottom + 1; // 見出しはスクロールの外
  return `#${r.children[0].innerText.trim()} t=${r.children[1].innerText.trim()} detail t=${t} ${vis ? 'visible' : 'NOT VISIBLE'}`;
});

module.exports = async t => {
  const ROWS = fs.readFileSync(DATA('long.asc'), 'utf8').split('\n').map(l => l.trim().split(/\s+/)).filter(x => x[2] === '300');
  const p = await t.page({ width: 1366, height: 760 });
  await loadDb(p, DATA('long.dbc')); await loadLog(p, DATA('long.asc'));
  t.log('rows:', await p.textContent('#fCount'));

  // キー操作
  await p.click('#trace .vrw:nth-child(3)'); await frame(p); t.log('click 3rd row:', await sel(p));
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) await p.keyboard.press(k); await frame(p); t.log(`${k}${n > 1 ? ' x' + n : ''}:`, await sel(p)); };
  await key('ArrowDown', 3); await key('ArrowUp'); await key('PageDown'); await key('PageDown', 40);
  await key('End'); await key('ArrowDown'); await key('PageUp'); await key('Home'); await key('ArrowUp');

  // 時刻へ
  const jump = async v => { await p.fill('#fJump', v); await p.press('#fJump', 'Enter'); await frame(p); t.log(`jump ${JSON.stringify(v)}:`, await sel(p)); };
  await jump('10.005'); await jump('10.01'); await jump('999'); await jump('-1'); await jump('abc'); await jump('15');
  // フィルタ中（データが A8 で始まるフレームだけ）
  await p.fill('#fData', 'A8'); await p.waitForTimeout(400); t.log('filter data A8:', await p.textContent('#fCount'));
  await jump('20');
  await p.fill('#fData', ''); await p.waitForTimeout(400);

  // 詳細：信号の値とビット（ASC の行から計算）
  await jump('12.34');
  const tsel = (/t=([\d.]+)/.exec(await sel(p)) || [])[1], R = ROWS.find(x => (+x[0]).toFixed(6) === tsel);
  const want = `Speed ${parseInt(R[6], 16)} km/h | Rpm ${parseInt(R[7], 16) * 25} rpm | Flag ${parseInt(R[8], 16)}`;
  const det = await p.evaluate(() => {
    const d = document.querySelector('#detail');
    const sig = [...d.querySelectorAll('table tr')].slice(1).map(r => r.children[0].innerText.trim() + ' ' + r.children[1].innerText.trim()).join(' | ');
    const cells = [...d.querySelectorAll('.bits > div')].map(c => c.textContent);
    const bits = []; for (let k = 10; k + 9 < cells.length + 1; k += 10) bits.push(cells.slice(k, k + 10).join(' '));
    return { head: d.querySelector('h2').textContent, info: d.querySelector('.hint.mono').textContent, sig, bits, on: d.querySelectorAll('.bits .on').length, ascii: d.querySelector('p.mono:last-child, .det > p.hint.mono:last-of-type').textContent };
  });
  t.log('detail:', det.head, '|', det.info);
  t.log('  signals:', det.sig, '|', det.sig.replace(/\s+/g, ' ') === want ? 'matches ASC' : 'DIFFERS, want ' + want);
  t.log('  bits:\n    ' + det.bits.join('\n    '));
  const ones = R.slice(6, 14).reduce((s, h) => s + parseInt(h, 16).toString(2).split('').filter(c => c === '1').length, 0);
  t.log('  lit bits:', det.on, ones === det.on ? '= ones in the data' : 'DIFFERS ' + ones, '|', det.ascii);
  // 詳細の「グラフ」ボタン
  await p.click('#detail button[data-g="1"]');
  t.log('graph button:', await p.$eval('nav button[aria-selected=true]', e => e.dataset.t), '|', (await p.textContent('#gList')).replace(/\s+/g, ' ').trim());

  // いろいろなフレームの詳細（DB なし）
  const src = path.join(t.tmp, 'kinds.asc'); fs.writeFileSync(src, writeAsc(FRAMES));
  await p.click('#bDbc'); await p.click('#dbList button[data-x="0"]'); await p.keyboard.press('Escape');
  await loadLog(p, src); await p.click('nav button[data-t=trace]');
  const detailAt = async (tm, label) => {
    await p.fill('#fJump', tm); await p.press('#fJump', 'Enter'); await frame(p);
    const d = await p.evaluate(() => {
      const d = document.querySelector('#detail');
      return [d.querySelector('h2').textContent, ...[...d.querySelectorAll('.hint.mono')].map(e => e.textContent), `bit rows ${d.querySelectorAll('.bits > div').length / 10 - 1}`,
        (d.querySelector('p.hint:not(.mono)') || {}).textContent || ''].filter(Boolean).join(' | ');
    });
    t.log(`${label}:`, d.slice(0, 260));
  };
  await detailAt('0.02', '29bit'); await detailAt('0.07', 'FD 29bit'); await detailAt('0.08', 'FD 64 B'); await detailAt('0.03', 'RTR'); await detailAt('0.04', 'error frame');
  await toggleLang(p); await detailAt('0.01', 'en 11bit'); await toggleLang(p);
};
