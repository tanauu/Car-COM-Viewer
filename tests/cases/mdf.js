// v2.5 MDF の画面: 開く（中身で見分ける）・エラー・タブ・信号の一覧（検索・ECU・ラスタ・同じ名前）・グラフ・カーソルと区間統計・
// 無効なサンプル・文字の値・マーカー（MDF のイベント）・CSV（縦長・横長、範囲）・作業の保存と復元・英語表示・CAN のログとの切り替え
const fs = require('fs'), path = require('path');
const { DATA, loadLog, waitToast, jpLeft, toggleLang } = require('../lib');
const FX = (...p) => path.join(__dirname, '..', 'fixtures', ...p);
const frame = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const st = p => p.evaluate(() => { const { MD, G } = ccvState(); return MD ? { n: MD.sigs.length, ser: G.ser.length } : null; });
const rowsText = p => p.evaluate(() => [...document.querySelectorAll('#mdList .mdr')].map(r => r.querySelector('b').textContent + ' | ' + r.querySelector('.mdm').textContent));
// 一覧で名前が一致する行をクリックして選ぶ
async function pick(p, ...names) {
  for (const n of names) {
    const i = await p.evaluate(n => [...document.querySelectorAll('#mdList .mdr')].findIndex(r => r.querySelector('b').textContent === n), n);
    if (i < 0) throw new Error('信号が一覧にない: ' + n);
    await p.click(`#mdList .mdr >> nth=${i}`);
  }
}
const norm = x => x.replace(/（[\d.]+ 秒）/g, '（N 秒）').replace(/\([\d.]+ s\)/g, '(N s)');
const add = async p => norm(await waitToast(p, () => p.click('#mdAdd')));
const at = (p, t) => p.evaluate(t => ccvState().G.ser.map(s => { const v = valAt(s, t); return `${s.label}=${v == null ? '—' : fmtV(s, v)}`; }).join(' ; '), t);
const values = p => p.evaluate(() => [...document.querySelectorAll('#gstat tbody tr')].map(r => [...r.children].map(c => c.innerText.trim()).join(' | ')));
async function csv(t, p, range, mode, fill) {
  await p.click('#bExp'); await p.click('#menu button[data-x=gcsv]');
  await p.check(`#mka input[name=mdr][value=${range}]`); await p.check(`#mka input[name=mdm][value=${mode}]`); if (fill) await p.check('#mdFill');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#mka .dbbox button:nth-last-child(2)')]);
  const f = path.join(t.tmp, d.suggestedFilename()); await d.saveAs(f); const buf = fs.readFileSync(f);
  return { name: d.suggestedFilename(), bom: buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, lines: buf.toString('utf8').replace(/^\uFEFF/, '').split('\r\n').filter(Boolean) };
}

module.exports = async t => {
  const p = await t.page({ width: 1440, height: 900 });
  // 1) 見分けとエラー（前のファイルはそのまま）
  fs.writeFileSync(path.join(t.tmp, 'v500.mf4'), Buffer.concat([Buffer.from('MDF     5.00    TEST    '), Buffer.alloc(40)]));
  fs.writeFileSync(path.join(t.tmp, 'text.mf4'), 'this is not an MDF file, only text ............................................');
  fs.copyFileSync(FX('sample_mdf4.mf4'), path.join(t.tmp, 'SAMPLE.MF4'));       // 拡張子の大文字・小文字
  fs.copyFileSync(FX('sample_mdf3.dat'), path.join(t.tmp, 'measure.bin'));      // 拡張子でなく中身で見分ける
  for (const f of [FX('not_mdf.dat'), path.join(t.tmp, 'v500.mf4'), path.join(t.tmp, 'text.mf4'), FX('special_mdf4_canonly.mf4')])
    t.log('open', path.basename(f).padEnd(24), '→', await loadLog(p, f), '| open:', JSON.stringify(await st(p)));
  t.log('open measure.bin (MDF3 inside) →', (await loadLog(p, path.join(t.tmp, 'measure.bin'))).replace(/を [\d.]+ 秒で/, 'を N 秒で'));
  t.log('open SAMPLE.MF4 →', await loadLog(p, path.join(t.tmp, 'SAMPLE.MF4')));

  // 2) タブ・ボタン・メニュー（MDF で使えないものは理由を出す）
  t.log('tab:', await p.evaluate(() => document.querySelector('.tab.on').id), '| disabled:', await p.evaluate(() => [...document.querySelectorAll('nav [role=tab][aria-disabled=true]')].map(b => b.dataset.t).join(',')));
  t.log('trace tab click →', await waitToast(p, () => p.click('nav [data-t=trace]', { force: true })), '| tab:', await p.evaluate(() => document.querySelector('.tab.on').id));
  t.log('menu disabled:', await p.evaluate(() => [...document.querySelectorAll('#menu button[aria-disabled=true]')].map(b => b.dataset.x).join(',')), '| trim title:', await p.getAttribute('#gTrim', 'title'));
  t.log('info:', await p.evaluate(() => [...document.querySelectorAll('#info > span')].slice(0, 5).map(s => s.innerText.replace('×', '').trim()).join(' / ')));
  t.log('CAN panel hidden:', await p.isHidden('#canSel'), '| MDF panel shown:', await p.isVisible('#mdp'));

  // 3) 信号の一覧: 検索（大文字・小文字を区別しない、複数語）、ECU、ラスタ
  t.log('list:', (await rowsText(p)).length, 'rows |', await p.textContent('#mdN'));
  t.log('ECU:', await p.evaluate(() => [...document.querySelectorAll('#mdEcu option')].map(o => o.textContent).join(', ')));
  t.log('raster:', await p.evaluate(() => [...document.querySelectorAll('#mdRas option')].map(o => o.textContent).join(', ')));
  for (const q of ['speed', 'MOTOR torque', 'battery', 'zzz']) { await p.fill('#mdQ', q); t.log(`search "${q}":`, (await rowsText(p)).map(r => r.split(' | ')[0]).join(', ') || '(none)'); }
  await p.fill('#mdQ', '');
  await p.selectOption('#mdEcu', 'BMS'); t.log('ECU BMS:', (await rowsText(p)).join(' ; '));
  await p.selectOption('#mdEcu', ''); await p.selectOption('#mdRas', '5 ms'); t.log('raster 5 ms:', (await rowsText(p)).map(r => r.split(' | ')[0]).join(', '));
  await p.selectOption('#mdRas', '');

  // 4) グラフに追加（複数選択、ダブルクリック、重複しない）
  await pick(p, 'VehicleSpeed', 'EngineSpeed', 'Gear');
  t.log('selected:', await p.textContent('#mdN'), '| button:', await p.textContent('#mdAdd'));
  t.log('add →', await add(p));
  await p.dblclick('#mdList .mdr >> nth=9'); await p.waitForFunction(() => ccvState().G.ser.length === 4);
  t.log('double-click added:', await p.evaluate(() => ccvState().G.ser.at(-1).label));
  await p.click('#mdList .mdr >> nth=0', { force: true }); // 表示中の信号は選べない
  t.log('click on a shown signal: selected', await p.textContent('#mdN'));
  t.log('series:', await p.evaluate(() => ccvState().G.ser.map(s => `${s.label} [${s.unit}] n=${s.t.length} ${s.dig ? 'digital' : 'line'} ${s.ecu}/${s.raster}`).join(' ; ')));
  t.log('graph list:', await p.evaluate(() => [...document.querySelectorAll('#gList .ser .lb')].map(e => e.textContent).join(', ')));

  // 5) カーソル A・B と区間統計（元のサンプルから）。B は最後のサンプルの後ろ → 値なし
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 5; G.cur2 = 12.5; drawG(); }); await frame(p);
  t.log('cursor head:', await p.evaluate(() => document.querySelector('#gstat .gsh, #gstat').innerText.split('\n').slice(0, 3).join(' / ')));
  for (const r of await values(p)) t.log('  ', r);
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 19.9951; G.cur2 = 25; drawG(); }); await frame(p);
  t.log('after the end:', (await values(p)).map(r => r.split(' | ').slice(0, 4).join(' | ')).join(' ; '));
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 3.1234; G.cur2 = null; drawG(); }); await frame(p);
  t.log('values at 3.1234 s (previous sample):', await at(p, 3.1234));
  t.log('values at -1 s / 19.996 s (outside):', await at(p, -1), '/', await at(p, 19.996));

  // 6) マーカー: MDF のイベント（EV）はカテゴリ「MDF イベント」で入る。手で足したものと区別できる
  t.log('markers:', await p.evaluate(() => ccvState().MK.list.map(m => `${m.t}s ${m.title} [${m.cat}${m.src ? ' src=' + m.src : ''}]`).join(' ; ')));
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 10; drawG(); });
  await p.click('#gMkAdd'); await p.waitForSelector('#mkd #mkOk'); await p.fill('#mkTi', 'manual'); await p.click('#mkOk'); await frame(p);
  t.log('markers + manual:', await p.evaluate(() => ccvState().MK.list.map(m => `${m.title}:${m.cat}${m.src ? '/' + m.src : ''}`).join(', ')), '| count', await p.textContent('#nMk'));

  // 7) CSV: 縦長・横長（空欄が既定、前の値で埋めることもできる）、範囲（全体・A–B・マーカー間）
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 1; G.cur2 = 1.03; drawG(); });
  let c = await csv(t, p, 'ab', 'long'); t.log('csv', c.name, 'bom', c.bom, 'rows', c.lines.length); for (const l of c.lines.slice(0, 7)) t.log('  ', l);
  c = await csv(t, p, 'ab', 'wide'); t.log('csv', c.name, 'rows', c.lines.length); for (const l of c.lines.slice(0, 5)) t.log('  ', l);
  c = await csv(t, p, 'ab', 'wide', true); t.log('csv fill:', c.lines.slice(1, 4).join(' ; '));
  c = await csv(t, p, 'full', 'long'); t.log('csv full long rows', c.lines.length, '| last', c.lines.at(-1));
  c = await csv(t, p, 'mk', 'wide'); t.log('csv markers', c.name, 'rows', c.lines.length, '| first', c.lines[1], '| last', c.lines.at(-1));

  // 8) 同じ名前の信号（ECU・ラスタ違い）は区別して並ぶ
  t.log('dup open →', await loadLog(p, FX('sample_duplicate_names.mf4')));
  await p.fill('#mdQ', 'temperature'); t.log('dup list:', (await rowsText(p)).join(' ; '));
  await p.check('#mdAll'); t.log('dup add →', await add(p)); t.log('dup labels:', await p.evaluate(() => ccvState().G.ser.map(s => s.label).join(', ')));
  c = await csv(t, p, 'full', 'wide'); t.log('dup csv header:', c.lines[0]);

  // 9) 未対応の信号は理由が分かる・選べない。無効なサンプルは値なし（線を切る、統計に入れない）
  t.log('multiraster →', await loadLog(p, FX('sample_multiraster.mf4')));
  t.log('unsupported rows:', await p.evaluate(() => [...document.querySelectorAll('#mdList .mdr.ng')].map(r => r.querySelector('b').textContent + ': ' + r.querySelector('.ngr').textContent).join(' ; ')));
  t.log('click unsupported →', await waitToast(p, () => p.click('#mdList .mdr.ng', { force: true })));
  t.log('invalid →', await loadLog(p, FX('sample_invalid_data.mf4')));
  await p.check('#mdAll'); t.log('invalid add →', await add(p));
  await p.evaluate(() => { const { G } = ccvState(); G.cur = 2.5; G.cur2 = 5; drawG(); }); await frame(p);
  for (const r of await values(p)) t.log('  ', r);
  t.log('values at 2.99 / 3.5 (invalid) / 4.6 s:', await at(p, 2.99), '/', await at(p, 3.5), '/', await at(p, 4.6));

  // 10) 文字の値（値→文字の変換、文字列、日本語）
  t.log('unsorted →', await loadLog(p, FX('special_mdf4_unsorted.mf4')));
  await p.check('#mdAll'); t.log('add →', await add(p));
  t.log('values at 0.31 s:', await at(p, 0.31));

  // 11) 日本語の信号名・説明の検索
  t.log('japanese →', await loadLog(p, FX('sample_japanese.mf4')));
  for (const q of ['温度', 'モード', '車速', 'インバータ']) { await p.fill('#mdQ', q); t.log(`search "${q}":`, (await rowsText(p)).join(' ; ')); }

  // 12) 作業の保存と復元（計測ファイルは入れない。開き直すと信号・表示・カーソル・マーカーが戻る）
  await loadLog(p, FX('sample_mdf4.mf4'));
  await pick(p, 'SOC', 'BatteryVoltage'); await add(p);
  await p.evaluate(() => { const { G } = ccvState(); G.ser[1].hid = true; G.ser[0].col = '#123456'; G.v0 = 2; G.v1 = 9; G.cur = 3; G.cur2 = 6; renderGList(); drawG(); });
  const [d] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('#bExp'); await p.click('#menu button[data-x=wsave]'); await p.waitForTimeout(200); const b = await p.$('#mka .dbbox button.pri'); if (b) await b.click(); })()]);
  const wf = path.join(t.tmp, 'ws.json'); await d.saveAs(wf); const ws = JSON.parse(fs.readFileSync(wf, 'utf8'));
  t.log('workspace: log', ws.log, '| mdf', JSON.stringify({ ...ws.mdf, lm: undefined, start: undefined }), '| ser', JSON.stringify(ws.g.ser.map(s => [s.m, s.name, s.ecu, s.raster, s.col, s.hid])), '| view', ws.g.v0, ws.g.v1, ws.g.cur, ws.g.cur2, '| file inside:', /"data"|base64/.test(fs.readFileSync(wf, 'utf8')));
  const q = await t.page({ width: 1440, height: 900 });
  t.log('restore (file first):', await waitToast(q, () => q.setInputFiles('#iWs', wf)));
  t.log('banner:', (await q.textContent('#wsb')).replace(/\s+/g, ' ').trim());
  t.log('then open →', await loadLog(q, FX('sample_mdf4.mf4')));
  t.log('restored:', await q.evaluate(() => { const { G, MK } = ccvState(); return JSON.stringify({ ser: G.ser.map(s => [s.label, s.col, s.hid]), v: [G.v0, G.v1], cur: [G.cur, G.cur2], mk: MK.list.length }); }));

  // 13) 英語の表示
  await p.evaluate(() => { document.querySelector('#toast').textContent = ''; }); await toggleLang(p); await frame(p);
  t.log('en info:', await p.evaluate(() => [...document.querySelectorAll('#info > span')].slice(1, 4).map(s => s.innerText.trim()).join(' / ')), '| tab title:', await p.getAttribute('nav [data-t=trace]', 'title'));
  t.log('en panel:', await p.evaluate(() => document.querySelector('#mdp').innerText.split('\n').slice(0, 4).join(' / ')), '|', await p.textContent('#mdAdd'));
  t.log('en japanese left:', (await jpLeft(p)).filter(x => !/SOC|Battery|Vehicle|ECM|BMS|MCU|VCU|IG ON|Brake|Stop/.test(x)).join(' ; ') || 'none');
  await toggleLang(p);

  // 14) CAN のログに切り替える／戻る（片方を開くともう片方は閉じる）
  t.log('CAN →', await loadLog(p, DATA('long.asc')), '|', JSON.stringify(await st(p)), '| disabled tabs', await p.evaluate(() => document.querySelectorAll('nav [aria-disabled=true]').length), '| CAN panel', await p.isVisible('#canSel'));
  t.log('MDF again →', await loadLog(p, FX('sample_mdf4.mf4')), '| CAN log open:', await p.evaluate(() => !!ccvState().S));
  t.log('close →', await waitToast(p, () => p.click('#bClose')), '|', JSON.stringify(await st(p)), '| disabled tabs', await p.evaluate(() => document.querySelectorAll('nav [aria-disabled=true]').length));
};
