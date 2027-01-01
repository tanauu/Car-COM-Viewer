// 異常検出の診断の「応答なし」「最終応答なし」：要求と応答を ECU（要求 ID と組になる応答 ID）ごとに対応付けて判定するか。
// 中核（diagDecode → diagNoResp）に小さな合成ログを入れて、期待どおりかを見る。最後に画面でも 2 ECU の例と待ち時間の設定を確かめる。
// 以前は Ch と SID だけで応答を探したので、7E1 への要求に 7E8 の応答が当たり「応答なし」を見逃していた
const fs = require('fs'), path = require('path');
const { loadLog, toggleLang } = require('../lib');

const RQ = '02 10 03', POS = '06 50 03 00 32 01 F4', P78 = '03 7F 10 78';
// ログ：[時刻, Ch, ID（29bit は末尾 x）, データ]。end の時刻に診断でないフレームを置いてログの長さを決める
function asc(frames, end = 6) {
  const all = frames.concat([[end, 1, '100', '00']]).sort((a, b) => a[0] - b[0]);
  return ['date Mon Dec 28 09:00:00.000 am 2026', 'base hex  timestamps absolute', 'Begin Triggerblock']
    .concat(all.map(([t, ch, id, d]) => { const b = d.split(' '); while (b.length < 8) b.push('AA'); return `${t.toFixed(6).padStart(11)} ${ch}  ${id.padEnd(15)} Rx   d 8 ${b.join(' ')}`; }), ['End TriggerBlock']).join('\n') + '\n';
}

const CASES = [
  // 1. 報告の例
  ['2 ECUs: 7E0 answered, 7E1 not', [[0, 1, '7E0', RQ], [0.1, 1, '7E1', RQ], [0.2, 1, '7E8', POS]], {}, ['noresp 7E1 @0.1']],
  // 2.
  ['1 ECU answered', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', POS]], {}, []],
  ['1 ECU not answered', [[0, 1, '7E0', RQ]], {}, ['noresp 7E0 @0']],
  ['2 ECUs both answered', [[0, 1, '7E0', RQ], [0.1, 1, '7E1', RQ], [0.2, 1, '7E8', POS], [0.3, 1, '7E9', POS]], {}, []],
  ['2 ECUs neither answered', [[0, 1, '7E0', RQ], [0.1, 1, '7E1', RQ]], {}, ['noresp 7E0 @0', 'noresp 7E1 @0.1']],
  ['same ECU, 2nd of 3 missing', [[0, 1, '7E0', '03 22 F1 90'], [0.01, 1, '7E8', '05 62 F1 90 41 42'], [1, 1, '7E0', '03 22 F1 90'],
    [2, 1, '7E0', '03 22 F1 90'], [2.01, 1, '7E8', '05 62 F1 90 41 42']], {}, ['noresp 7E0 @1']],
  ['answer on another Ch', [[0, 1, '7E0', RQ], [0.2, 2, '7E8', POS], [0.3, 2, '7E0', RQ], [0.4, 2, '7E8', POS]], {}, ['noresp 7E0 @0']],
  // 3.
  ['29bit: 2 ECUs, one answered', [[0, 1, '18DA10F1x', RQ], [0.1, 1, '18DAF110x', POS], [0.2, 1, '18DA20F1x', RQ], [0.3, 1, '18DAF110x', POS]], {}, ['noresp 18DA20F1x @0.2']],
  ['functional 7DF: 2 answers', [[0, 1, '7DF', RQ], [0.05, 1, '7E8', POS], [0.06, 1, '7E9', POS]], {}, []],
  ['functional 7DF: 1 answer', [[0, 1, '7DF', RQ], [0.05, 1, '7E8', POS]], {}, []],
  ['functional 7DF: no answer', [[0, 1, '7DF', RQ]], {}, []],
  ['functional 29bit 18DB33F1', [[0, 1, '18DB33F1x', RQ], [0.05, 1, '18DAF110x', POS]], {}, []],
  // 4.
  ['78 then final', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', P78], [3, 1, '7E8', POS]], {}, []],
  ['78, no final', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', P78]], {}, ['nofinal 7E8 @0.05']],
  ['78 x3 then final (each < 5 s)', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', P78], [4, 1, '7E8', P78], [8, 1, '7E8', P78], [12, 1, '7E8', POS]], { end: 14 }, []],
  ['78 x2, the 2nd final too late', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', P78], [4, 1, '7E8', P78], [9.5, 1, '7E8', POS]], { end: 14 }, ['nofinal 7E8 @4']],
  ['functional: 78 from 7E9 only, no final', [[0, 1, '7DF', RQ], [0.05, 1, '7E8', P78], [1, 1, '7E8', POS], [0.06, 1, '7E9', P78]], {}, ['nofinal 7E9 @0.06']],
  ['physical: 7E0 78+final, 7E1 78 only', [[0, 1, '7E0', RQ], [0.1, 1, '7E1', RQ], [0.2, 1, '7E8', P78], [0.3, 1, '7E9', P78], [1, 1, '7E8', POS]], {}, ['nofinal 7E9 @0.3']],
  ['78 from another ECU does not count', [[0, 1, '7E0', RQ], [0.05, 1, '7E9', P78]], {}, ['noresp 7E0 @0']],
  // 5.
  ['answer at exactly 5.000 s', [[0, 1, '7E0', RQ], [5, 1, '7E8', POS]], {}, []],
  ['answer at 5.001 s', [[0, 1, '7E0', RQ], [5.001, 1, '7E8', POS]], {}, ['noresp 7E0 @0']],
  ['first wait 0.1 s, answer at 0.2 s', [[0, 1, '7E0', RQ], [0.2, 1, '7E8', POS]], { t1: 0.1 }, ['noresp 7E0 @0']],
  ['first wait 0.3 s, answer at 0.2 s', [[0, 1, '7E0', RQ], [0.2, 1, '7E8', POS]], { t1: 0.3 }, []],
  ['78 wait 1 s, final 2 s after 78', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', P78], [2.05, 1, '7E8', POS]], { t2: 1 }, ['nofinal 7E8 @0.05']],
  ['78 wait 3 s, final 2 s after 78', [[0, 1, '7E0', RQ], [0.05, 1, '7E8', P78], [2.05, 1, '7E8', POS]], { t2: 3 }, []],
  ['first wait 0.01 s does not change the 78 wait', [[0, 1, '7E0', RQ], [0.005, 1, '7E8', P78], [4, 1, '7E8', POS]], { t1: 0.01 }, []],
  ['log ends during the first wait', [[2, 1, '7E0', RQ]], {}, []],
  ['log ends during the first wait (t1 3 s)', [[2, 1, '7E0', RQ]], { t1: 3 }, ['noresp 7E0 @2']],
  ['log ends during the 78 wait', [[0, 1, '7E0', RQ], [4, 1, '7E8', P78]], {}, []],
  ['log ends exactly at the deadline', [[1, 1, '7E0', RQ]], {}, ['noresp 7E0 @1']],
  ['suppress bit 3E 80: no answer needed', [[0, 1, '7E0', '02 3E 80']], {}, []],
  ['3E 00 without answer', [[0, 1, '7E0', '02 3E 00']], {}, ['noresp 7E0 @0']],
  // 応答不要（0x80）＋ NRC 0x78：78 を返すと肯定応答の抑止が解除される（AUTOSAR DCM SWS_Dcm_00203）ので、最終応答を待つ
  ['suppress bit 10 83: no answer needed', [[0, 1, '7E0', '02 10 83']], {}, []],
  ['suppress bit 10 83 + 78 + final', [[0, 1, '7E0', '02 10 83'], [0.05, 1, '7E8', '03 7F 10 78'], [1, 1, '7E8', '06 50 03 00 32 01 F4']], {}, []],
  ['suppress bit 10 83 + 78, no final', [[0, 1, '7E0', '02 10 83'], [0.05, 1, '7E8', '03 7F 10 78']], {}, ['nofinal 7E8 @0.05']],
  ['suppress bit 10 83 + NRC 31 (final)', [[0, 1, '7E0', '02 10 83'], [0.05, 1, '7E8', '03 7F 10 31']], {}, []],
  ['suppress bit + 78, log ends in the wait', [[0, 1, '7E0', '02 10 83'], [4, 1, '7E8', '03 7F 10 78']], {}, []],
  ['functional 7DF 10 83: 7E8 78 + final, 7E9 78 only', [[0, 1, '7DF', '02 10 83'], [0.05, 1, '7E8', '03 7F 10 78'], [0.06, 1, '7E9', '03 7F 10 78'], [1, 1, '7E8', '06 50 03 00 32 01 F4']], {}, ['nofinal 7E9 @0.06']],
];

module.exports = async t => {
  const C = t.core();
  const R = C.parseIdList('7DF,7E0-7EF,18DA0000-18DBFFFF');
  let bad = 0;
  for (const [label, fr, o, want] of CASES) {
    const S = await C.parseASC(new File([asc(fr, o.end)], 'x.asc'));
    const D = C.diagDecode(S, R);
    const got = C.diagNoResp(D, S.t1, o).map(x => { const s = x.r || x.q; return `${x.kind} ${C.fmtId(s.id, s.ext)} @${+s.t.toFixed(6)}`; });
    const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++;
    t.log(`${label.padEnd(46)} ${(o.t1 || o.t2) ? `[t1 ${o.t1 ?? 5} s, t2 ${o.t2 ?? 5} s] ` : ''}${got.length ? got.join(', ') : 'none'}${ok ? '' : '  DIFFERS, want ' + (want.join(', ') || 'none')}`);
  }
  t.log(`--- ${CASES.length - bad} / ${CASES.length} as expected`);

  // 対応付け（診断タブの応答時間）は変わらない
  const S = await C.parseASC(new File([asc(CASES[0][1])], 'x.asc'));
  t.log('response time:', C.diagDecode(S, R).map(d => `${C.fmtId(d.id, d.ext)} ${d.kind}${d.dt != null ? ' ' + d.dt.toFixed(1) + ' ms' : ''}${d.rs ? ' answers ' + d.rs.length : ''}`).join(' | '));

  // 画面：報告の例と、待ち時間の設定
  const f = path.join(t.tmp, 'two_ecu.asc'); fs.writeFileSync(f, asc(CASES[0][1]));
  const p = await t.page();
  await loadLog(p, f); await p.waitForTimeout(200);
  await p.click('nav button[data-t=anom]');
  const table = () => p.evaluate(() => [...document.querySelectorAll('#anom tbody tr')].map(r => [...r.children].map(c => c.innerText.trim()).filter(Boolean).join(' | ')).join(' / ') || 'none');
  t.log('screen:', await table(), '| waits', await p.inputValue('#aT1'), await p.inputValue('#aT2'));
  await p.fill('#aT1', '0.15'); await p.press('#aT1', 'Enter'); await p.$eval('#aT1', e => e.dispatchEvent(new Event('change')));
  await p.waitForTimeout(100);
  t.log('first wait 0.15 s:', await table());
  await p.click('#anom tbody tr'); t.log('criteria:', (await p.textContent('#adet')).replace(/\s+/g, ' ').slice(0, 120));
  await p.reload(); await p.waitForTimeout(200);
  t.log('after reload, waits:', await p.inputValue('#aT1'), await p.inputValue('#aT2'));
  await p.$eval('#aT2', e => { e.value = '-1'; e.dispatchEvent(new Event('change')); });
  t.log('invalid 78 wait (-1) → kept:', await p.inputValue('#aT2'));
  await toggleLang(p); await p.click('nav button[data-t=anom]');
  t.log('en:', await p.evaluate(() => [...document.querySelectorAll('#t-anom .bar label')].map(l => l.textContent.replace(/\s+/g, ' ').trim()).join(' | ')));
  await p.evaluate(() => localStorage.removeItem('canla-adiag'));
};
