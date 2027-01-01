// 拡張ID タブ：29bit のフレームだけが出て、J1939 の分解（優先度・PGN・DA・SA）が別に計算した値と一致するか。
// PDU1（PF < F0：DA あり）と PDU2（PF ≥ F0：DA なし）の境目、DP・EDP ビット、優先度 0 と 7、DA FF（全体あて）。
// PGN・SA・DA・Ch・ID の絞り込みの件数（別に数えた値と比べる）、DB の名前、詳細、英語の見出し
const fs = require('fs'), path = require('path');
const { loadDb, loadLog, toggleLang } = require('../lib');

// ID（29bit）と Ch。11bit も混ぜる（拡張ID タブには出ない）
const IDS = [
  [1, 0x18DAF110], [1, 0x18DA10F1], [2, 0x18DB33F1], [1, 0x18FEF100], [2, 0x0CF00400], [1, 0x1CEFFF21],
  [1, 0x18F00131], [2, 0x19FEF200], [1, 0x1AE8FFF9], [1, 0x00EA00FE], [2, 0x1FFFFFFF], [1, 0x18EAFFFE],
];
const STD = [[1, 0x100], [2, 0x7DF]];
const j1939 = id => {
  const pf = id >> 16 & 255, ps = id >> 8 & 255, base = (id >> 24 & 3) << 16 | pf << 8;
  return { p: id >> 26 & 7, pgn: pf < 240 ? base : base | ps, da: pf < 240 ? ps : null, sa: id & 255 };
};
const H = (v, w) => v.toString(16).toUpperCase().padStart(w, '0');

module.exports = async t => {
  // 12 個の 29bit ID を 3 周、11bit を 2 周（ID ごとに 10 ms ずらす）
  const fr = []; let tm = 0.001;
  for (let k = 0; k < 3; k++) for (const [ch, id] of IDS.concat(k < 2 ? STD : [])) { fr.push([tm, ch, id, id > 0x7FF]); tm += 0.001; }
  const asc = ['date Mon Dec 28 09:00:00.000 am 2026', 'base hex  timestamps absolute', 'Begin Triggerblock']
    .concat(fr.map(([tt, ch, id, x]) => `${tt.toFixed(6).padStart(11)} ${ch}  ${(H(id, x ? 0 : 3) + (x ? 'x' : '')).padEnd(15)} Rx   d 8 ${H(id & 255, 2)} 00 00 00 00 00 00 00`), ['End TriggerBlock']).join('\n') + '\n';
  const src = path.join(t.tmp, 'j1939.asc'); fs.writeFileSync(src, asc);
  // DB：PGN FEF1（送信元 00）と、DA 付きの診断 18DAF110 に名前
  const dbc = path.join(t.tmp, 'j1939.dbc');
  fs.writeFileSync(dbc, 'VERSION ""\n\nBO_ 2566844672 EEC2: 8 ECU\n SG_ Pedal : 8|8@1+ (0.4,0) [0|100] "%" Vector__XXX\n\nBO_ 2564485392 DiagResp: 8 ECU\n SG_ Pci : 0|8@1+ (1,0) [0|255] "" Vector__XXX\n');

  const p = await t.page();
  await loadDb(p, dbc); await loadLog(p, src);
  await p.click('nav button[data-t=ext]');
  const x29 = fr.filter(f => f[3]);
  t.log('count:', await p.textContent('#eCount'), '| 29bit frames in the log:', x29.length, '| 11bit:', fr.length - x29.length);
  t.log('columns:', await p.evaluate(() => [...document.querySelectorAll('#ext .vh > div')].map(d => d.textContent).join(' | ')));
  // 1 周目の 12 行を、別に計算した分解と比べる
  const rowsNow = () => p.evaluate(() => [...document.querySelectorAll('#ext .vrw')].map(r => [...r.children].map(c => c.innerText.trim())));
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const R = (await rowsNow()).slice(0, IDS.length);
  t.log('rows drawn:', R.length);
  for (const [i, r] of R.entries()) {
    const [ch, id] = IDS[i], j = j1939(id);
    const want = [String(ch), H(id, 8) + 'x', String(j.p), H(j.pgn, 5), j.da == null ? '—' : H(j.da, 2), H(j.sa, 2)];
    const got = [r[3], r[4], r[5], r[6], r[7], r[8]];
    t.log(got.join(' '), r[9] ? `name ${r[9]}` : '', JSON.stringify(got) === JSON.stringify(want) ? 'ok' : 'DIFFERS, want ' + want.join(' '));
  }

  // 絞り込み：別に数えた件数と比べる
  const hexList = s => s.split(/[,\s]+/).filter(Boolean).map(v => parseInt(v, 16));
  const cases = [
    ['PGN FEF1', { ePgn: 'FEF1' }, j => j.pgn === 0xFEF1],
    ['PGN DA00', { ePgn: 'DA00' }, j => j.pgn === 0xDA00],
    ['PGN EA00, F001', { ePgn: 'EA00, F001' }, j => j.pgn === 0xEA00 || j.pgn === 0xF001],
    ['PGN 1FEF2 (DP)', { ePgn: '1FEF2' }, j => j.pgn === 0x1FEF2],
    ['SA F1', { eSa: 'F1' }, j => j.sa === 0xF1],
    ['SA 00,FE', { eSa: '00,FE' }, j => j.sa === 0 || j.sa === 0xFE],
    ['DA F1', { eDa: 'F1' }, j => j.da === 0xF1],
    ['DA FF', { eDa: 'FF' }, j => j.da === 0xFF],
    ['PGN DA00 + SA 10', { ePgn: 'DA00', eSa: '10' }, j => j.pgn === 0xDA00 && j.sa === 0x10],
    ['Ch 2', { eCh: '2' }, (j, ch) => ch === 2],
    ['ID 18DA*', { eId: '18DA*' }, (j, ch, id) => id >>> 16 === 0x18DA],
    ['ID !18DA* !18DB*', { eId: '!18DA* !18DB*' }, (j, ch, id) => id >>> 16 !== 0x18DA && id >>> 16 !== 0x18DB],
    ['ID name:EEC2', { eId: 'name:EEC2' }, (j, ch, id) => id === 0x18FEF100],
    ['ID EEC2 (= hex ID)', { eId: 'EEC2' }, () => false],   // 16 進と読める名前は ID として扱う（name: を付ける）
    ['ID Diag (name)', { eId: 'Diag' }, (j, ch, id) => id === 0x18DAF110],
  ];
  for (const [label, set, fn] of cases) {
    for (const [k, v] of Object.entries(set)) k === 'eCh' ? await p.selectOption('#eCh', v) : (await p.fill('#' + k, v), await p.press('#' + k, 'Enter'));
    await p.waitForTimeout(350);
    const want = x29.filter(([, ch, id]) => fn(j1939(id), ch, id)).length;
    const got = (await p.textContent('#eCount')).split(' ')[0];
    t.log(label.padEnd(18), got, +got === want ? 'ok' : 'DIFFERS, want ' + want);
    for (const k of Object.keys(set)) k === 'eCh' ? await p.selectOption('#eCh', '') : (await p.fill('#' + k, ''), await p.press('#' + k, 'Enter'));
    await p.waitForTimeout(350);
  }

  // 詳細（PDU1 と PDU2）
  for (const n of [2, 9]) {
    await p.click(`#ext .vrw:nth-child(${n})`); await p.waitForTimeout(100);
    t.log(`detail row ${n}:`, await p.evaluate(() => [...document.querySelectorAll('#edetail h2, #edetail .hint.mono')].map(e => e.textContent.trim()).join(' | ')));
  }
  await toggleLang(p);
  t.log('en columns:', await p.evaluate(() => [...document.querySelectorAll('#ext .vh > div')].map(d => d.textContent).join(' | ')), '|', await p.textContent('#eCount'));
};
