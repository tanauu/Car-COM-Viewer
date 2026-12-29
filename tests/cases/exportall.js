// エクスポートの残り：トレースの CSV・ASC、診断の CSV、Ethernet の CSV（フレーム・SOME/IP・DoIP）。
// - 書き出した ASC を読み直すと、元と同じフレームになるか（11bit・29bit・RTR・エラーフレーム・CAN FD・Tx/Rx・複数 Ch）
// - フィルタ後のフレームだけが書き出されるか
// - トレースの CSV が gen/kinds.js のフレームから作った正解と一致するか
// （グラフの CSV・PNG と ID統計の CSV は export テスト）
const fs = require('fs'), path = require('path');
const { DATA, TD, loadDb, loadLog, waitToast } = require('../lib');
const { FRAMES, writeAsc } = require('../gen/kinds');

async function download(p, x) {
  await p.click('#bExp');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click(`#menu button[data-x=${x}]`)]);
  return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8') };
}
const menuToast = (p, x) => waitToast(p, async () => { await p.click('#bExp'); await p.click(`#menu button[data-x=${x}]`); });

module.exports = async t => {
  const C = t.core();
  const src = path.join(t.tmp, 'kinds.asc'); fs.writeFileSync(src, writeAsc(FRAMES));
  const parse = async f => C.parseASC(new File([fs.readFileSync(f)], path.basename(f)));
  const dump = S => Array.from({ length: S.n }, (_, i) => [S.t[i].toFixed(6), S.ch[i], S.id[i], S.fl[i], S.dlc[i], S.len[i], C.hx(S.bytes(i))].join(' '));

  const p = await t.page();
  await loadDb(p, DATA('test.dbc'));
  await loadLog(p, src);

  // トレースの ASC：全部 → 読み直す
  let r = await download(p, 'asc');
  const out = path.join(t.tmp, r.name); fs.writeFileSync(out, r.text);
  const A = dump(await parse(src)), B = dump(await parse(out));
  t.log('asc:', r.name, `${B.length} frames`, '| read back = original:', JSON.stringify(A) === JSON.stringify(B));
  if (JSON.stringify(A) !== JSON.stringify(B)) A.forEach((l, i) => { if (l !== B[i]) t.log('   ', l, '/', B[i]); });
  t.log('asc header:', r.text.split('\n').slice(1, 4).join(' / '));
  t.log('asc CAN FD line:', r.text.split('\n').find(l => / 300 /.test(l) && l.includes('CANFD')).replace(/\s+/g, ' ').slice(0, 80));

  // トレースの CSV：全部
  r = await download(p, 'csv');
  const lines = r.text.split('\n');
  const dirOf = f => f.kind === 'e' || f.kind === 'fde' ? 'Rx' : f.dir;
  const typOf = f => f.kind === 'e' || f.kind === 'fde' ? 'ERR' : f.kind === 'fd' ? (f.brs ? 'FD+BRS' : 'FD') : f.kind === 'r' ? 'RTR' : 'CAN';
  t.log('csv:', r.name, lines.length - 1, 'rows |', lines[0]);
  t.log(lines.slice(1).join('\n'));
  // 正解：時刻・Ch・ID・ext・方向・種別・データは書いたフレームと同じか（名前は上の行で確かめる）
  const want = FRAMES.filter(f => f.kind !== 'txrq');
  const bad = want.filter((f, i) => {
    const c = (lines[i + 1] || '').split(',');
    const isE = f.kind === 'e' || f.kind === 'fde', data = f.kind === 'd' || f.kind === 'fd' ? C.hx(new Uint8Array(f.data)) : '';
    return c[0] !== f.t.toFixed(6) || +c[1] !== f.ch || c[2] !== (isE ? '' : f.id.toString(16).toUpperCase().padStart(f.ext ? 8 : 3, '0')) ||
      c[3] !== (f.ext ? '1' : '0') || c[4] !== dirOf(f) || c[5] !== typOf(f) || c[8] !== data;
  });
  t.log('csv = written frames (time, ch, id, ext, dir, type, data):', bad.length ? 'DIFFERS ' + bad.map(f => f.t).join(',') : 'yes');

  // フィルタ後（ID 300 と 29bit の 1ABCDEF0x、Ch1）
  await p.fill('#fId', '300 1ABCDEF0x'); await p.press('#fId', 'Enter');
  await p.selectOption('#fCh', '1');
  t.log('filtered trace:', await p.textContent('#fCount'));
  r = await download(p, 'asc'); const fo = path.join(t.tmp, 'f_' + r.name); fs.writeFileSync(fo, r.text);
  t.log('filtered asc:', dump(await parse(fo)).map(l => l.split(' ').slice(0, 3).join(' ')).join(' ; '));
  r = await download(p, 'csv');
  t.log('filtered csv:', r.text.split('\n').slice(1).map(l => l.split(',').slice(0, 3).join(' ')).join(' ; '));
  await p.fill('#fId', ''); await p.press('#fId', 'Enter'); await p.selectOption('#fCh', '');

  // Ethernet がないログ
  t.log('eth export without Ethernet:', await menuToast(p, 'eth'));

  // 診断の CSV（tests/data/test.asc）
  await loadLog(p, DATA('test.asc'));
  r = await download(p, 'diag');
  t.log('diag csv:', r.name, r.text.split('\n').length - 1, 'rows');
  t.log(r.text);
  // 診断タブの ID 絞り込みが効くか
  await p.click('nav button[data-t=diag]');
  await p.fill('#dIds', '7E0,7E8'); await p.press('#dIds', 'Enter'); await p.waitForTimeout(100);
  r = await download(p, 'diag');
  t.log('diag csv (7E0,7E8 only):', r.text.split('\n').slice(1).map(l => l.split(',').slice(0, 3).join(' ')).join(' ; '));

  // Ethernet の CSV（3 つの表示ごと）
  await loadDb(p, TD('ethernet', 'eth.arxml'));
  await loadLog(p, TD('ethernet', 'eth.blf'));
  await p.click('nav button[data-t=eth]');
  for (const m of ['f', 's', 'd']) {
    await p.click(`#eMode button[data-m=${m}]`); await p.waitForTimeout(200);
    r = await download(p, 'eth');
    const L = r.text.split('\n');
    t.log(`eth csv (${m}):`, r.name, L.length - 1, 'rows | count', await p.textContent('#xCount'));
    t.log(L.slice(0, 4).join('\n'));
    t.log('  html left:', /<[a-z]|&amp;|&lt;/.test(r.text));
  }
  // Ethernet だけのログでトレースの ASC（CAN フレームはない）
  t.log('trace asc of an Ethernet log:', (await download(p, 'asc')).text.split('\n').filter(l => /^\s*\d/.test(l)).length, 'lines with a time');
};
