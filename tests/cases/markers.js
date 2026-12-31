// イベントマーカーとログ切り出し（画面）: 追加（M キー・グラフの右クリック・トレースの右クリック・カーソル A）、編集、ロック、
// 削除（確認）、前後への移動（Shift+←/→）、グラフの位置（拡大しても時刻どおり）、トレースの旗と「フィルターで非表示」、
// 1000 件の速さ、コメントを安全に表示（HTML を動かさない）、JSON・CSV の出力と読み込み（別のログの警告）、作業ファイル
// （新しい形と、マーカーの無い古い形）、ログ切り出し（ASC・BLF、絞り込みの結果だけ、リセット、まとめて ZIP、中止、
// 切り出したログを開く: DB・マーカーを引き継ぐ）、英語表示
const fs = require('fs'), path = require('path');
const { TD, loadDb, loadLog, waitToast, addSignal, toggleLang, jpLeft } = require('../lib');

const st = p => p.evaluate(() => { const { MK } = ccvState(); return MK.list.map(m => `#${m.id} ${m.t.toFixed(6)} ${JSON.stringify(m.title)} ${m.cat}${m.color ? ' ' + m.color : ''}${m.lock ? ' locked' : ''}${m.vis ? '' : ' hidden'}`).join(' | ') || '(none)'; });
const toastText = p => p.textContent('#toast');
// マーカーの編集画面に入れて保存
async function fillMk(p, o) {
  await p.waitForSelector('#mkd #mkOk');
  if (o.t != null) await p.fill('#mkT', String(o.t));
  if (o.title != null) await p.fill('#mkTi', o.title);
  if (o.comment != null) await p.fill('#mkCm', o.comment);
  if (o.cat) await p.selectOption('#mkCat', o.cat);
  if (o.lock) await p.check('#mkL');
  await p.click('#mkOk'); await p.waitForTimeout(80);
}
const menu = p => p.evaluate(() => [...document.querySelectorAll('#cmenu button')].map(b => b.textContent + (b.disabled ? ' (off)' : '')));
async function pick(p, re) { const items = await menu(p), k = items.findIndex(x => re.test(x)); if (k < 0) throw new Error('no menu item ' + re + ' in ' + items.join(' / ')); await p.locator('#cmenu button').nth(k).click(); }
async function dl(p, fn, file) { const d = p.waitForEvent('download'); await fn(); const x = await d; if (file) await x.saveAs(file); return { name: x.suggestedFilename(), file }; }

module.exports = async t => {
  const p = await t.page({ width: 1400, height: 860 });
  await loadDb(p, TD('graph', 'many.dbc'));
  t.log(await loadLog(p, TD('graph', 'many.asc')));
  await p.click('nav [data-t=graph]'); await p.waitForTimeout(200);
  await addSignal(p, '200', 'VehSpeed');
  t.log('strip before markers:', await p.evaluate(() => document.querySelector('#gmk').style.display || 'default'));

  // 1) M キー（カーソル A の位置）、カーソル A・B、直接入力
  await p.evaluate(() => { ccvState().G.cur = 2; ccvState().G.cur2 = 8; drawG(); });
  await p.keyboard.press('m'); await fillMk(p, { title: 'IG ON', comment: 'イグニッション ON\n2 行目', cat: 'normal' });
  const gb = await p.locator('#gc').boundingBox();
  await p.mouse.click(gb.x + gb.width / 2, gb.y + 40, { button: 'right' });
  t.log('graph menu:', JSON.stringify(await menu(p)));
  await pick(p, /カーソル B/); await fillMk(p, { title: 'Brake ON', cat: 'warning' });
  await p.mouse.click(gb.x + gb.width / 2, gb.y + 40, { button: 'right' }); await pick(p, /ここにマーカー/); await fillMk(p, { t: '4.5', title: '<img src=x onerror=window.__x=1>', comment: '<b>"太字"</b> & 記号', cat: 'review' });
  await p.click('#gMkAdd'); await fillMk(p, { t: '12.25', title: 'CAN Timeout', cat: 'error', lock: true });
  // 入力欄では M が効かない
  await p.click('#gT0'); await p.keyboard.press('m'); t.log('M in input opens editor:', await p.evaluate(() => document.querySelector('#mkd').style.display === 'flex'));
  await p.click('#gc', { position: { x: 5, y: 5 } }).catch(() => {});
  t.log('markers:', await st(p));
  t.log('strip:', await p.evaluate(() => document.querySelector('#gmk').style.display), 'xss:', await p.evaluate(() => window.__x || 0));

  // 2) グラフの位置: 拡大・移動しても線は時刻どおり。帯の名前は重ならない
  const pos = () => p.evaluate(() => { const { MK, G } = ccvState(); return MK.list.filter(m => m.t >= G.v0 && m.t <= G.v1).map(m => `${m.title.slice(0, 8)}@${(G.mkgeo.find(g => g.m === m) || {}).x === Math.round(G.geo.L + (m.t - G.v0) / (G.v1 - G.v0) * (G.geo.R - G.geo.L)) + .5 ? 'ok' : 'NG'}`).join(' ') + ` rows=${(G.mkgeo || []).map(g => g.row).join('')}`; });
  t.log('fit:', await pos());
  await p.evaluate(() => setView(4, 5, false)); t.log('zoom 4-5 s:', await pos());
  await p.evaluate(() => setView(1.9, 2.1, false)); t.log('zoom 1.9-2.1 s:', await pos());
  await p.evaluate(() => fitAll());

  // 3) 編集（帯でダブルクリック）、ロック中は動かせない・消せない
  await p.evaluate(() => drawG());
  const geo = await p.evaluate(() => ccvState().G.mkgeo.map(g => ({ x: g.x, row: g.row, t: g.m.title })));
  const sb = await p.locator('#gmk').boundingBox(), ig = geo.find(g => g.t === 'IG ON');
  await p.mouse.dblclick(sb.x + ig.x + 3, sb.y + (ig.row ? 20 : 6)); await fillMk(p, { title: 'IG ON (edited)' });
  const lk = geo.find(g => g.t === 'CAN Timeout');
  await p.mouse.move(sb.x + lk.x + 2, sb.y + (lk.row ? 20 : 6)); await p.mouse.down(); await p.mouse.move(sb.x + lk.x - 80, sb.y + 6, { steps: 4 }); await p.mouse.up();
  t.log('drag locked:', await toastText(p));
  await p.evaluate(() => { const { MK } = ccvState(); MK.sel = MK.list.find(m => m.lock).id; }); await p.keyboard.press('Delete'); t.log('delete locked:', await toastText(p));
  // ドラッグで時刻を変える
  const bk = (await p.evaluate(() => ccvState().G.mkgeo.map(g => ({ x: g.x, row: g.row, t: g.m.title })))).find(g => g.t === 'Brake ON');
  await p.mouse.move(sb.x + bk.x + 2, sb.y + (bk.row ? 20 : 6)); await p.mouse.down(); await p.mouse.move(sb.x + bk.x + 40, sb.y + 8, { steps: 5 }); await p.mouse.up();
  t.log('drag Brake ON moved later:', await p.evaluate(() => ccvState().MK.list.find(m => m.title === 'Brake ON').t > 8));
  await p.evaluate(() => { const m = ccvState().MK.list.find(m => m.title === 'Brake ON'); m.t = 8; mkChanged(); });

  // 4) 前後への移動（Shift+←/→）と Enter・Esc
  await p.evaluate(() => { const { MK } = ccvState(); MK.sel = null; ccvState().G.cur = 3; });
  const selT = () => p.evaluate(() => { const { MK } = ccvState(), m = MK.list.find(x => x.id === MK.sel); return m ? m.title.slice(0, 12) : '-'; });
  const seq = []; for (const k of ['Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowLeft']) { await p.keyboard.press(k); seq.push(await selT()); }
  t.log('next/prev:', seq.join(' → '), '| last toast:', await toastText(p));
  await p.keyboard.press('Enter'); t.log('Enter opens editor:', await p.evaluate(() => document.querySelector('#mkd').style.display === 'flex'));
  await p.keyboard.press('Escape'); t.log('Esc closes:', await p.evaluate(() => document.querySelector('#mkd').style.display !== 'flex'));

  // 5) トレース: 旗・説明・フィルターで隠れたフレーム、行の右クリック
  await p.click('nav [data-t=trace]'); await p.waitForTimeout(150);
  await p.evaluate(() => { const m = ccvState().MK.list.find(m => m.title === 'IG ON (edited)'); mkGo(m, 'trace'); });
  await p.waitForTimeout(150);
  const row = () => p.evaluate(() => { const r = document.querySelector('#trace .vrw.sel'); return r ? `${r.children[1].textContent} flag=${r.querySelector('.mkf') ? r.querySelector('.mkf').textContent : '-'} title=${JSON.stringify((r.title || '').split('\n')[0])}` : 'no row'; });
  t.log('trace row:', await row());
  await p.fill('#fId', '210'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  await p.evaluate(() => { const m = ccvState().MK.list.find(m => m.title === 'IG ON (edited)'); mkGo(m, 'trace'); }); await p.waitForTimeout(150);
  t.log('filtered:', await toastText(p)); t.log('  row:', await row());
  await p.fill('#fId', ''); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const r5 = p.locator('#trace .vrw').nth(5); await r5.click({ button: 'right' });
  t.log('trace menu:', JSON.stringify(await menu(p)));
  await pick(p, /この行にマーカー/); await fillMk(p, { title: '行のマーカー', cat: 'other' });
  t.log('after trace add:', await st(p));

  // 6) 削除（確認）・複製・パネル
  await p.click('nav [data-t=graph]'); await p.click('#gMkList'); await p.waitForTimeout(100);
  t.log('panel rows:', await p.evaluate(() => [...document.querySelectorAll('#mkp tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()).join(' | ')));
  await p.locator('#mkp tr', { hasText: '行のマーカー' }).locator('button[data-a=m]').click();
  t.log('row menu:', JSON.stringify(await menu(p)));
  await pick(p, /^複製/);
  await p.fill('#mkQ', 'コピー'); await p.waitForTimeout(350);
  t.log('search コピー:', await p.evaluate(() => document.querySelectorAll('#mkp tbody tr').length));
  await p.fill('#mkQ', ''); await p.waitForTimeout(350);
  await p.click('#mkDelAll'); t.log('confirm:', await p.evaluate(() => document.querySelector('#mka').innerText.replace(/\s+/g, ' ')));
  await p.click('#mka button:has-text("キャンセル")'); t.log('after cancel:', (await st(p)).split(' | ').length);
  await p.selectOption('#mkF', 'error'); t.log('filter error:', await p.evaluate(() => document.querySelectorAll('#mkp tbody tr').length)); await p.selectOption('#mkF', '');
  await p.locator('#mkp tr', { hasText: 'コピー' }).locator('button[data-a=m]').click(); await pick(p, /^削除/);

  // 7) JSON・CSV の出力
  const mj = path.join(t.tmp, 'm.json'), mc = path.join(t.tmp, 'm.csv');
  await p.click('#mkp summary:has-text("出力")');
  t.log('export json:', (await dl(p, () => p.click('#mkEJ'), mj)).name);
  t.log('export csv:', (await dl(p, () => p.click('#mkEC'), mc)).name);
  const J = JSON.parse(fs.readFileSync(mj, 'utf8'));
  t.log('json:', J.kind, J.v, JSON.stringify(J.log), J.markers.map(m => `${m.time} ${m.title} ${m.category}`).join(' / '));
  t.log('csv lines:', fs.readFileSync(mc, 'utf8').split('\r\n').length, JSON.stringify(fs.readFileSync(mc, 'utf8').split('\r\n')[1]));

  // 8) 作業ファイル: マーカーごと保存 → 消す → 開いて戻る
  const wf = path.join(t.tmp, 'w.json');
  await p.click('#bExp'); await p.click('#menu button[data-x=wsave]');
  if (await p.evaluate(() => document.querySelector('#wsd').style.display === 'flex')) await dl(p, () => p.click('#wsdOk'), wf); else throw new Error('no ws dialog');
  const W = JSON.parse(fs.readFileSync(wf, 'utf8'));
  t.log('work file mk:', W.mk.list.length, JSON.stringify(W.mk.log));
  await p.evaluate(() => { ccvState().MK.list = []; mkChanged(); });
  t.log(await waitToast(p, () => p.setInputFiles('#iWs', wf)));
  t.log('restored:', await st(p));
  // 古い作業ファイル（マーカーなし）を開いてもマーカーはそのまま
  t.log(await waitToast(p, () => p.setInputFiles('#iWs', TD('workspace', 'many_work.json'))));
  t.log('after old work file:', (await st(p)).split(' | ').length, 'markers');

  // 9) 読み込み: 別のログのマーカー（警告）、壊れた行
  const other = path.join(t.tmp, 'other.csv');
  fs.writeFileSync(other, '\uFEFF# Car COM Viewer markers,name=other.blf,size=99,frames=10,eth=0,duration=1\r\nid,time_s,title,comment,category\r\n1,1.5,"他のログ","a\nb",Warning\r\n2,abc,bad,,\r\n');
  await p.setInputFiles('#iMk', other); await p.waitForSelector('#mka button');
  t.log('import dialog:', await p.evaluate(() => document.querySelector('#mka').innerText.replace(/\s+/g, ' ')));
  await p.click('#mka button.pri'); await p.waitForTimeout(100);
  t.log('import:', await toastText(p), '|', (await st(p)).split(' | ').filter(x => x.includes('他のログ')).join());
  await p.setInputFiles('#iMk', mj); await p.waitForSelector('#mka button');
  t.log('same log dialog has warning:', await p.evaluate(() => document.querySelector('#mka').innerText.includes('別のログ')));
  await p.click('#mka button:has-text("置き換える")'); await p.waitForTimeout(100);
  t.log('replaced:', await st(p));

  // 10) 1000 件: 追加・描画・移動が速いか
  const perf = await p.evaluate(async () => {
    const t0 = performance.now(), L = []; for (let k = 0; k < 1000; k++) L.push({ t: 0.5 + k * 0.0299, title: 'M' + k, cat: ['general', 'normal', 'warning', 'error', 'review', 'other'][k % 6] });
    mkAddMany(L); const t1 = performance.now(); for (let k = 0; k < 20; k++) { setView(0.5 + k, 2.5 + k, false); } fitAll(); const t2 = performance.now();
    showTab('trace'); mkTraceMap(); const t3 = performance.now(); showTab('graph');
    return { n: ccvState().MK.list.length, add: t1 - t0 < 1500, draw20: t2 - t1 < 3000, trace: t3 - t2 < 500, rows: ccvState().G.mkgeo.length > 0 };
  });
  t.log('1000 markers:', JSON.stringify(perf));
  await p.evaluate(() => { const { MK } = ccvState(); MK.list = MK.list.filter(m => !/^M\d+$/.test(m.title)); mkChanged(); });

  // 10b) 解析結果からまとめて作る（件数を見せて確かめる）: 信号の条件・異常検出・トレースの表示中の行
  for (const [src, prep] of [['cond', async () => { await p.click('nav [data-t=trace]'); await p.fill('#fCond', 'VehSpeed > 80'); await p.waitForTimeout(600); }], ['anom', null], ['trace', async () => { await p.fill('#fId', '210'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); }]]) {
    if (prep) await prep();
    const n0 = await p.evaluate(() => ccvState().MK.list.length);
    await p.evaluate(s => { ccvState().mkFrom(s); }, src); await p.waitForTimeout(200);
    const dlg = await p.evaluate(() => { const d = document.querySelector('#mka'); return d.style.display === 'flex' ? d.innerText.replace(/\s+/g, ' ') : 'no dialog: ' + document.querySelector('#toast').textContent; });
    if (dlg.startsWith('no dialog')) { t.log(`from ${src}:`, dlg); continue; }
    await p.click('#mka button.pri'); await p.waitForTimeout(150);
    t.log(`from ${src}:`, dlg, '| added', (await p.evaluate(() => ccvState().MK.list.length)) - n0);
    await p.evaluate(n => { const { MK } = ccvState(); MK.list.sort((a, b) => a.id - b.id); MK.list = MK.list.slice(0, n); mkChanged(); }, n0);
  }
  await p.fill('#fCond', ''); await p.fill('#fId', ''); await p.keyboard.press('Enter'); await p.waitForTimeout(500); await p.click('nav [data-t=graph]');

  // 11) PNG にマーカーを入れる・入れない
  for (const on of [true, false]) { await p.evaluate(v => { ccvState().MK.png = v; }, on); const f = path.join(t.tmp, 'g.png'); await dl(p, () => p.evaluate(() => graphPng()), f); const b = fs.readFileSync(f); t.log(`png markers=${on}: height ${b.readUInt32BE(20)}`); }

  // 12) ログ切り出し: カーソル A–B を ASC に（元の時刻）、プレビュー、範囲の網掛け
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 2; G.cur2 = 4; drawG(); });
  await p.click('#gTrim'); await p.selectOption('#trMode', 'ab'); await p.click('#trFmt button[data-f=asc]');
  await p.uncheck('#trSide');
  t.log('preview:', await p.evaluate(() => [...document.querySelectorAll('#trp .trst tr')].map(r => r.innerText.replace(/\s+/g, ' ')).join(' | ')));
  t.log('warnings:', await p.evaluate(() => [...document.querySelectorAll('#trp .trwl li')].map(l => l.textContent).join(' | ') || '-'));
  t.log('shading:', await p.evaluate(() => JSON.stringify(ccvState().TRIM.prev.map(r => [r.a, r.b]))));
  const ta = path.join(t.tmp, 'ab.asc'); t.log('write asc:', (await dl(p, () => p.click('#trGo'), ta)).name);
  await p.waitForSelector('#trOpen');
  const C = t.core(), A = await C.parseASC(new File([fs.readFileSync(ta)], 'ab.asc'));
  t.log('  re-read:', A.n, 'frames', A.t0.toFixed(6), '-', A.t1.toFixed(6), A.meta.date);

  // 13) 絞り込みの結果だけ・リセット・BLF（マーカー入り）
  await p.click('#trCont'); await p.click('nav [data-t=trace]'); await p.fill('#fId', '200'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); await p.click('nav [data-t=graph]');
  await p.click('#gTrim'); await p.selectOption('#trMode', 'se'); await p.fill('#trA', '1'); await p.fill('#trB', '5'); await p.locator('#trB').blur(); await p.waitForTimeout(100);
  await p.selectOption('#trOut', 'filter'); await p.click('#trFmt button[data-f=blf]'); await p.check('#trp input[name=trTs][value="1"]'); await p.check('#trMk'); await p.check('#trSide');
  const tb = path.join(t.tmp, 'f.blf');
  const d1 = p.waitForEvent('download'), d2 = p.waitForEvent('download', { predicate: d => d.suggestedFilename().endsWith('.json') });
  await p.click('#trGo'); const x1 = await d1; await x1.saveAs(tb); const x2 = await d2; const side = path.join(t.tmp, 'side.json'); await x2.saveAs(side);
  const B = await C.parseBLF(new File([fs.readFileSync(tb)], 'f.blf'));
  let ids = new Set(); for (let i = 0; i < B.n; i++) ids.add(B.id[i].toString(16));
  t.log('filter+reset blf:', x1.suggestedFilename(), B.n, 'frames ids', [...ids].join(','), B.t0.toFixed(6), '-', B.t1.toFixed(6), B.meta.date, 'markers', JSON.stringify((B.meta.markers || []).map(m => [+m.t.toFixed(6), m.title])));
  const SJ = JSON.parse(fs.readFileSync(side, 'utf8'));
  t.log('side json:', x2.suggestedFilename(), SJ.trim.range.start, SJ.trim.range.end, SJ.trim.timestamps, SJ.trim.offset, SJ.trim.frames, SJ.markers.map(m => m.time + ' ' + m.title).join(' / '));
  // 切り出したログを開く: DB・グラフの信号・マーカーを引き継ぐ
  await waitToast(p, () => p.click('#trOpen'));
  await p.waitForTimeout(300);
  t.log('opened:', await p.evaluate(() => document.querySelector('#info').innerText.replace(/\s+/g, ' ').slice(0, 60)), '| markers', await st(p), '| graph', await p.evaluate(() => ccvState().G.ser.map(s => s.sig.name).join(',')));
  // 元のログに戻すとマーカーも戻る
  await p.click('nav [data-t=trace]'); await p.fill('#fId', ''); await p.fill('#fCond', ''); await p.keyboard.press('Enter'); await loadLog(p, TD('graph', 'many.asc'));
  t.log('back to many.asc:', (await st(p)).split(' | ').length, 'markers');

  // 14) まとめて: マーカー 3 件の前後 ±1 s を ZIP（重なりはまとめない）、範囲外は合わせる
  await p.click('nav [data-t=graph]'); await p.click('#gTrim'); await p.selectOption('#trMode', 'am'); await p.click('#trMAll');
  await p.click('#trp button[data-pp="1"]'); await p.uncheck('#trMerge'); await p.check('#trp input[name=trNm][value=marker]'); await p.check('#trp input[name=trPack][value=zip]');
  await p.click('#trp input[name=trTs][value="0"]'); await p.click('#trFmt button[data-f=asc]');
  t.log('batch list:', await p.evaluate(() => [...document.querySelectorAll('#trp .trlist div')].map(d => d.textContent).join(' | ')));
  const zf = path.join(t.tmp, 'b.zip'); t.log('zip:', (await dl(p, () => p.click('#trGo'), zf)).name);
  const zb = fs.readFileSync(zf); let k = 0, names = []; while ((k = zb.indexOf(Buffer.from([0x50, 0x4b, 1, 2]), k)) >= 0) { const nl = zb.readUInt16LE(k + 28); names.push(zb.subarray(k + 46, k + 46 + nl).toString('utf8')); k += 46; }
  t.log('  files:', names.join(', '));
  await p.click('#trCont');

  // 15) 中止（Esc）: 書き出し中に止めると何も保存しない
  await p.evaluate(() => { const T = ccvState().TRIM; T.mode = 'full'; });
  await p.click('#gTrim'); await p.selectOption('#trMode', 'full'); await p.click('#trFmt button[data-f=blf]');
  let got = 0; p.on('download', () => got++);
  await p.evaluate(() => { const o = blfWrite; window.__slow = true; });
  await p.evaluate(() => { document.querySelector('#trGo').click(); });
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  t.log('cancel:', await toastText(p), 'downloads', got);
  await p.click('#trX2');

  // 16) 英語表示
  await toggleLang(p);
  await p.click('#gMkList'); await p.waitForTimeout(100);
  t.log('en panel head:', await p.evaluate(() => document.querySelector('#mkp .mkh').innerText.replace(/\s+/g, ' ')));
  t.log('en buttons:', await p.evaluate(() => ['#gMkAdd', '#gMkList', '#gTrim'].map(s => document.querySelector(s).innerText.replace(/\s+/g, ' ').trim()).join(' / ')));
  t.log('en JP left:', JSON.stringify((await jpLeft(p)).filter(x => !/IG ON|行のマーカー|イグニッション|太字|他のログ|バス負荷|書き出しを中止/.test(x))));
  await toggleLang(p);
};
