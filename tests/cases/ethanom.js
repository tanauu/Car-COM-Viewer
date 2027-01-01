// 異常検出の Ethernet：testdata/ethernet_anomaly に仕込んだもの（SOME/IP エラー応答・応答なし、SD、DoIP の NACK と診断、
// TCP の再送・欠け、組み立ての欠け）が見つかり、正常なものが出ないこと。ASC と BLF で同じ、SOME/IP の応答待ちの設定、
// 前からある Ethernet のテストデータでの結果、画面の一覧・Ethernet タブへのジャンプ・設定の保存・英語表示
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { TD, loadLog, toggleLang } = require('../lib');

// 見つかるべきもの（種類@時刻 発信元）。それ以外は出てはいけない
const WANT = ['doipnack@3.011 1001→0E81', 'doipnack@3.601 1001→0E80', 'doipnack@3.901 ', 'sd@0.61 1234.0001', 'sierr@1.003 1234.0001', 'sierr@1.104 1234.0003',
  'sinoresp@2 1234.0002', 'sinoresp@2.1 1234.0004', 'noresp@3.2 0E80→1001', 'nofinal@3.31 1001→0E80', 'nrc@3.41 1001→0E80', 'nofinal@3.72 1002→0E80',
  'sd@4.05 1234.0001', 'tcp@5.02 ', 'asm@5.03 ', 'tcp@5.04 ', 'asm@6.1 ', 'asm@6.3 ', 'sd@1.08 3000.0001'];

module.exports = async t => {
  const C = t.core();
  // データはリポジトリにあるが、作り方（tests/gen/eth_anom.py）から作り直しても同じになること
  const dir = path.join(t.tmp, 'ethanom');
  execFileSync('python3', [path.join(__dirname, '..', 'gen', 'eth_anom.py'), dir]);
  for (const n of ['eth_anomaly.asc', 'eth_anomaly.blf'])
    t.log(`${n} regenerated:`, fs.readFileSync(path.join(dir, n)).equals(fs.readFileSync(TD('ethernet_anomaly', n))) ? 'same' : 'DIFFERS');

  const run = async (f, o = {}) => {
    const b = fs.readFileSync(f), S = f.endsWith('.blf') ? await C.parseBLF(new File([b], 'x.blf')) : await C.parseASC(new File([b], 'x.asc'));
    const EA = C.ethAnalyze(S.eth, null);
    return C.ethAnoms(S.eth, EA, null, { ...o, end: S.t1 });
  };
  const line = a => `${a.sev} ${a.kind.padEnd(8)} ${a.t.toFixed(6)} ${a.ch} ${(a.idt || '-').padEnd(12)} ${(a.name || '-').padEnd(26)} ${a.text[0]} | ${a.text[1]} | ${a.cnt} @#${a.fi.map(i => i + 1).join(',#')}`;
  const A = await run(TD('ethernet_anomaly', 'eth_anomaly.asc'));
  t.log('--- eth_anomaly.asc (' + A.length + ')\n' + A.map(line).join('\n'));
  const got = A.map(a => `${a.kind}@${+a.t.toFixed(6)} ${a.idt}`), miss = WANT.filter(w => !got.includes(w)), extra = got.filter(g => !WANT.includes(g));
  t.log(miss.length || extra.length ? `NOT as expected: missing ${miss.join(', ') || 'none'} / extra ${extra.join(', ') || 'none'}` : `--- ${WANT.length} / ${WANT.length} as expected, nothing extra`);
  const B = await run(TD('ethernet_anomaly', 'eth_anomaly.blf'));
  t.log('BLF same as ASC:', JSON.stringify(B.map(line)) === JSON.stringify(A.map(line)));

  // SOME/IP の応答待ち: 2 秒なら 1.5 秒後の応答は数えない、0.001 秒なら 5 ms の応答も数える。DoIP の待ちには効かない
  for (const t3 of [2, 0.001]) t.log(`SOME/IP wait ${t3} s:`, (await run(TD('ethernet_anomaly', 'eth_anomaly.asc'), { t3 })).filter(a => a.kind === 'sinoresp').map(a => `${a.idt} x${a.cnt} @${a.ts.join(',')}`).join(' / '));
  t.log('DoIP first wait 0.01 s:', (await run(TD('ethernet_anomaly', 'eth_anomaly.asc'), { t1: 0.01 })).filter(a => a.kind === 'noresp').map(a => `${a.idt} @${a.t}`).join(' / '));

  // 前からある Ethernet のテストデータ（仕込んであった誤り・再送が出る）
  for (const n of ['eth.asc', 'reassembly.asc', 'decode_report.asc'])
    t.log(`--- ${n}\n` + ((await run(TD('ethernet', n))).map(line).join('\n') || 'none'));

  // 画面
  const p = await t.page({ width: 1440, height: 860 });
  await loadLog(p, TD('ethernet_anomaly', 'eth_anomaly.asc')); await p.waitForTimeout(300);
  t.log('badge:', await p.textContent('nav button[data-t=anom] .n'));
  await p.click('nav button[data-t=anom]');
  const table = () => p.evaluate(() => [...document.querySelectorAll('#anom tbody tr')].map(r => [...r.children].map(c => c.innerText.trim()).join(' | ')));
  t.log('count:', await p.textContent('#aCount'), '| waits', await p.inputValue('#aT1'), await p.inputValue('#aT2'), await p.inputValue('#aT3'));
  t.log('--- screen\n' + (await table()).join('\n'));
  t.log('kind options:', await p.evaluate(() => [...document.querySelectorAll('#aKind option')].map(o => o.textContent).join(', ')));
  const row = async kind => { const j = await p.evaluate(k => [...document.querySelectorAll('#anom tbody tr')].find(r => r.children[1].innerText.trim() === k).dataset.j, kind); await p.click(`#anom tr[data-j="${j}"]`); };
  await row('SOME/IP 応答なし');
  t.log('detail:', (await p.textContent('#adet')).replace(/\s+/g, ' ').slice(0, 260));
  t.log('buttons:', await p.evaluate(() => [...document.querySelectorAll('#adet button')].map(b => b.textContent).join(', ')));
  const sel = () => p.evaluate(() => [document.querySelector('nav button[aria-selected=true]').dataset.t, document.querySelector('#xdet h2') ? document.querySelector('#xdet h2').textContent : 'none',
    (document.querySelector('#xF .vrw.sel') || { innerText: 'no row' }).innerText.replace(/\s+/g, ' ').slice(0, 70)]);
  await p.selectOption('#xProto', '2').catch(() => {}); // 絞り込みがあっても外して表示する
  await p.click('nav button[data-t=anom]'); await p.click('#aEth'); await p.waitForTimeout(100);
  t.log('Ethernet tab (1st):', (await sel()).join(' | '));
  await p.click('nav button[data-t=anom]'); await p.click('#adet .aocc button:nth-child(2)'); await p.waitForTimeout(100);
  t.log('Ethernet tab (2nd time):', (await sel()).join(' | '));
  await p.click('nav button[data-t=anom]');
  // SOME/IP の応答待ちを 2 秒に → 保存して、読み直しても残る
  await p.$eval('#aT3', e => { e.value = '2'; e.dispatchEvent(new Event('change')); }); await p.waitForTimeout(100);
  t.log('SOME/IP wait 2 s:', (await table()).filter(r => r.includes('SOME/IP 応答なし')).join(' / '), '|', await p.textContent('#aCount'));
  await p.reload(); await p.waitForTimeout(200);
  t.log('after reload, waits:', await p.inputValue('#aT1'), await p.inputValue('#aT2'), await p.inputValue('#aT3'));
  await p.$eval('#aT3', e => { e.value = '0'; e.dispatchEvent(new Event('change')); });
  t.log('invalid SOME/IP wait (0) → kept:', await p.inputValue('#aT3'));
  await toggleLang(p); await p.click('nav button[data-t=anom]');
  t.log('en:', await p.evaluate(() => [...document.querySelectorAll('#t-anom .bar label')].map(l => l.textContent.replace(/\s+/g, ' ').trim()).join(' | ')));
  await p.evaluate(() => localStorage.removeItem('canla-adiag'));
  await loadLog(p, TD('ethernet_anomaly', 'eth_anomaly.asc')); await p.waitForTimeout(300); await p.click('nav button[data-t=anom]');
  t.log('--- en\n' + (await table()).slice(0, 8).join('\n'));
  await p.click('#anom tbody tr'); t.log('en detail:', (await p.textContent('#adet')).replace(/\s+/g, ' ').slice(0, 200));
};
