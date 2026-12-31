// 製品名 VehBusLens（v2.4 で Car COM Viewer から改名）: タブの題名（ログなし・ありで変わる）、ヘッダーの名前・版・副題
// （狭い画面では副題を隠す、高さは変わらない）、meta、画面とエクスポートに旧名が残っていないこと（日本語・英語）、
// 旧名の書き出したマーカー JSON・CSV と古い作業ファイルをそのまま読めること、新しく書き出すものは新しい名前になること
const fs = require('fs'), path = require('path');
const { TD, loadDb, loadLog, waitToast, toggleLang } = require('../lib');

const OLD = /car[ _-]?com[ _-]?viewer|carcomviewer|drivelens/i;
const head = p => p.evaluate(() => {
  const h = document.querySelector('header'), bs = document.querySelector('header .bs');
  return `header ${h.offsetHeight}px | "${document.querySelector('header h1').innerText.replace(/\s+/g, ' ').trim()}"` +
    ` | subtitle ${bs.offsetParent ? 'shown' : 'hidden'} | aria "${document.querySelector('header h1').getAttribute('aria-label')}"`;
});
// 画面の文字・属性・タブの題名に旧名が無いか
const oldLeft = p => p.evaluate(src => {
  const re = new RegExp(src, 'i'), r = [];
  if (re.test(document.title)) r.push('title: ' + document.title);
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) if (re.test(n.nodeValue) && !n.parentElement.closest('script,style')) r.push(n.nodeValue.trim().slice(0, 60));
  for (const el of document.querySelectorAll('*')) for (const a of el.getAttributeNames()) if (a !== 'src' && re.test(el.getAttribute(a))) r.push('@' + a + ': ' + el.getAttribute(a).slice(0, 60));
  return r.length ? r.join(' / ') : 'none';
}, OLD.source);
const marks = p => p.evaluate(() => ccvState().MK.list.map(m => `${m.t.toFixed(3)} ${m.title}`).join(', '));
async function dl(p, fn) { const d = p.waitForEvent('download'); await fn(); const x = await d; const f = path.join(require('os').tmpdir(), 'vbl-' + process.pid + '-' + x.suggestedFilename()); await x.saveAs(f); const s = fs.readFileSync(f, 'utf8'); fs.rmSync(f); return { name: x.suggestedFilename(), s }; }

module.exports = async t => {
  const p = await t.page({ width: 1400, height: 860 });
  t.log('title (no log):', await p.title());
  t.log(await p.evaluate(() => ['application-name', 'description'].map(n => n + '=' + document.querySelector(`meta[name="${n}"]`).content).join('\n')));
  t.log(await p.evaluate(() => [...document.querySelectorAll('meta[property^="og:"]')].map(m => m.getAttribute('property') + '=' + m.content).join('\n')));
  t.log('favicon:', await p.evaluate(() => { const l = document.querySelector('link[rel~=icon]'); return l.type + ' ' + (l.href.startsWith('data:image/png;base64,') ? 'embedded' : l.href); }));
  t.log('external requests in the page:', await p.evaluate(() => [...document.querySelectorAll('script[src],link[href]:not([rel~=icon]),img[src]')].map(e => e.src || e.href).filter(u => !u.startsWith('data:') && !/^https:\/\/fonts\.(googleapis|gstatic)\.com/.test(u)).join(', ') || 'none (web fonts only, optional)'));
  t.log('wide:', await head(p));
  t.log('old name on screen (ja):', await oldLeft(p));

  await loadDb(p, TD('graph', 'many.dbc'));
  t.log(await loadLog(p, TD('graph', 'many.asc')));
  t.log('title (log):', await p.title());

  // 旧名で書き出したマーカー（JSON・CSV）を読み込む
  for (const f of ['many_markers_car_com_viewer.json', 'many_markers_car_com_viewer.csv']) {
    const head1 = fs.readFileSync(TD('markers', 'legacy', f), 'utf8').split('\n').slice(0, 2).join(' ').replace(/^\uFEFF/, '').slice(0, 40);
    await p.setInputFiles('#iMk', TD('markers', 'legacy', f)); await p.waitForSelector('#mka button');
    t.log(`legacy ${f} (${head1.trim()}…):`, await p.evaluate(() => document.querySelector('#mka').innerText.replace(/\s+/g, ' ')));
    t.log('  ', await waitToast(p, () => p.click('#mka button.pri')));
    t.log('  markers:', await marks(p));
    await p.evaluate(() => { ccvState().MK.list = []; mkChanged(); });
  }
  // 新しく書き出すマーカーは新しい名前
  await p.setInputFiles('#iMk', TD('markers', 'many_markers.json')); await p.waitForSelector('#mka button');
  await p.click('#mka button.pri'); await p.waitForTimeout(100);
  await p.click('nav [data-t=graph]'); await p.click('#gMkList'); await p.waitForTimeout(100);
  await p.click('#mkp summary:has-text("出力")');
  const j = await dl(p, () => p.click('#mkEJ'));
  const J = JSON.parse(j.s), S0 = JSON.parse(fs.readFileSync(TD('markers', 'many_markers.json'), 'utf8'));
  t.log('export json:', j.name, '| app', J.app, '| kind', J.kind, '| v', J.v, '| markers', J.markers.map(m => m.time + ' ' + m.title).join(', '),
    '| same markers as the sample:', JSON.stringify(J.markers.map(m => [m.time, m.title, m.category])) === JSON.stringify(S0.markers.map(m => [m.time, m.title, m.category])) ? 'yes' : 'no');
  const c = await dl(p, () => p.click('#mkEC'));
  t.log('export csv:', c.name, '|', c.s.split('\r\n')[0].replace(/^\uFEFF/, ''));

  // 古い作業ファイル（v2.3 以前の形）と、新しく保存した作業ファイル
  t.log('old workspace:', await waitToast(p, () => p.setInputFiles('#iWs', TD('workspace', 'many_work.json'))));
  await p.waitForTimeout(300);
  t.log('  after:', await p.evaluate(() => `tab ${document.querySelector('nav button[aria-selected=true]').dataset.t} | graph ${[...document.querySelectorAll('#gList .ser')].length} signals | fId=${document.querySelector('#fId').value}`));
  await p.click('#bExp'); await p.click('#menu button[data-x=wsave]');
  if (await p.evaluate(() => document.querySelector('#wsd').style.display === 'flex')) { await p.check('#wsd input[name=wsdb][value="0"]'); }
  const w = await dl(p, async () => { if (await p.evaluate(() => document.querySelector('#wsd').style.display === 'flex')) await p.click('#wsdOk'); });
  const W = JSON.parse(w.s);
  t.log('new workspace:', w.name, '| app', W.app, '| product', W.product, '| v', W.v);
  const wf = path.join(t.tmp, 'new_work.json'); fs.writeFileSync(wf, w.s);
  t.log('  reopen:', await waitToast(p, () => p.setInputFiles('#iWs', wf)));
  const W2 = { ...W, app: 'VehBusLens' }; fs.writeFileSync(wf, JSON.stringify(W2));
  t.log('  with app=VehBusLens:', await waitToast(p, () => p.setInputFiles('#iWs', wf)));
  t.log('  not a work file:', await waitToast(p, () => p.setInputFiles('#iWs', TD('workspace', 'not_work.json'))));

  // ログの書き出し（ASC の先頭、付帯情報の JSON）に旧名が無い
  const core = t.core();
  t.log('trim note source:', /APP_NAME\} \$\{APP_VER\}: trimmed/.test(fs.readFileSync(t.html, 'utf8')) ? 'uses the product name' : 'MISSING', '|', core.APP_NAME, core.APP_VER);

  t.log('old name on screen after work (ja):', await oldLeft(p));
  await toggleLang(p);
  t.log('en:', await head(p), '| title', await p.title());
  t.log('old name on screen (en):', await oldLeft(p));

  // 狭い画面: 副題は隠れ、名前と版は残る
  for (const width of [1024, 600]) {
    const q = await t.page({ width, height: 700 });
    t.log(`${width}px:`, await head(q));
  }
};
