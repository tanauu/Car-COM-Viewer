// 壊れたファイル・違うファイル：ページのエラーにならず、知らせが出て、読める所は読むか。
// ASC：空・途中で切れた・End TriggerBlock なし・ゴミの行・データが DLC より短い・CRLF・見出しなし・ASC でない文字・画像。
// DBC：書き間違いの行・DBC でない文字・空。ARXML：XML でない・途中で切れた XML・ARXML でない XML・フレームなし。
// 読めなかったときに、前に読んだログ・DB が残るか
const fs = require('fs'), path = require('path');
const { DATA, loadDb, loadLog, waitToast } = require('../lib');

const GOOD = ['date Mon Dec 28 09:00:00.000 am 2026', 'base hex  timestamps absolute', 'Begin Triggerblock',
  '   0.010000 1  100             Rx   d 8 01 02 03 04 05 06 07 08',
  '   0.020000 1  200             Rx   d 8 11 12 13 14 15 16 17 18',
  '   0.030000 1  100             Rx   d 8 01 02 03 04 05 06 07 09'];

module.exports = async t => {
  const w = (name, body) => { const f = path.join(t.tmp, name); fs.writeFileSync(f, body); return f; };
  const p = await t.page();
  const state = async () => `info "${(await p.textContent('#info')).replace(/\s+/g, ' ').trim().slice(0, 60)}" | trace ${await p.textContent('#fCount')}`;
  const tryLog = async (label, file) => {
    let toast; try { toast = await loadLog(p, file); } catch (e) { toast = 'NO MESSAGE'; }
    t.log(`${label.padEnd(26)} ${toast.replace(/ [\d.]+ 秒/, ' N 秒')} | ${await state()}`);
  };

  // --- ASC
  await tryLog('empty', w('empty.asc', ''));
  await tryLog('good (3 frames)', w('good.asc', GOOD.join('\n') + '\nEnd TriggerBlock\n'));
  await tryLog('not an ASC (text)', w('readme.asc', '# メモ\nこれはログではありません。\nhello world\n'));
  await tryLog('not an ASC (image)', w('image.asc', Buffer.from('89504E470D0A1A0A0000000D49484452000000100000001008060000001FF3FF61', 'hex')));
  await tryLog('cut in the middle', w('cut.asc', GOOD.join('\n') + '\n   0.040000 1  300             Rx   d 8 21 22'));
  await tryLog('cut in the time', w('cut2.asc', GOOD.join('\n') + '\n   0.05'));
  await tryLog('no End TriggerBlock', w('noend.asc', GOOD.join('\n') + '\n'));
  await tryLog('no header', w('nohead.asc', GOOD.slice(3).join('\n') + '\n'));
  await tryLog('CRLF', w('crlf.asc', GOOD.join('\r\n') + '\r\nEnd TriggerBlock\r\n'));
  await tryLog('junk lines', w('junk.asc', [...GOOD.slice(0, 4), 'xxxx yyyy', '   1.5 abc def', '   0.015000 1  ZZZ  Rx d 8 01', '   0.016000 1  101  Rx d x 01',
    '\u0000\u0001\u0002 binary', 'a'.repeat(100000), '   0.017000', '   0.018000 1', ...GOOD.slice(4), 'End TriggerBlock'].join('\n') + '\n'));
  await tryLog('data shorter than DLC', w('short.asc', [...GOOD.slice(0, 3), '   0.010000 1  100             Rx   d 8 01 02 03', 'End TriggerBlock'].join('\n') + '\n'));
  t.log('  short frame:', await p.evaluate(() => [...document.querySelector('#trace .vrw').children].map(c => c.innerText.trim()).filter(Boolean).slice(-3).join(' | ')));
  // 読めないファイルのあと、前のログが残るか
  await tryLog('good again', w('good2.asc', GOOD.join('\n') + '\nEnd TriggerBlock\n'));
  await tryLog('empty after a good log', w('empty2.asc', ''));
  await tryLog('wrong extension (.txt)', w('log.txt', GOOD.join('\n') + '\n'));

  // --- DB
  const tryDb = async (label, file) => {
    let toast; try { toast = await waitToast(p, () => p.setInputFiles('#iDbc', file)); } catch (e) { toast = 'NO MESSAGE'; }
    const list = await p.evaluate(() => [...document.querySelectorAll('#dbList .dbr, #dbList tr, #dbList li')].map(e => e.innerText.replace(/\s+/g, ' ').trim().split(' 全Ch')[0]).filter(Boolean).slice(0, 4).join(' / '));
    await p.keyboard.press('Escape');
    t.log(`${label.padEnd(26)} ${toast} | DB ${await p.textContent('#nDb')} | ${list.slice(0, 160)}`);
  };
  await tryDb('dbc: good', DATA('long.dbc'));
  await tryDb('dbc: empty', w('empty.dbc', ''));
  await tryDb('dbc: not a DBC', w('notes.dbc', 'これは DBC ではありません\nfoo bar\n'));
  await tryDb('dbc: errors', w('bad.dbc', ['VERSION ""', 'BO_ abc Bad: 8 ECU', ' SG_ Orphan : 0|8@1+ (1,0) [0|255] "" X',
    'BO_ 300 Good: 8 ECU', ' SG_ A : 0|8@1+ (1,0) [0|255] "" X', ' SG_ Broken : 8|@1+ (1,0) "" X', ' SG_ B : 16|8@1+ (0.5,10) [0|100] "u" X',
    ' SG_ C : 24|8@9+ (1,0) [0|1] "" X', 'BO_ 301 NoSig: 8 ECU', 'VAL_ 300 A 0 "zero" 1 ;', 'VAL_ 999 Z 0 "x" ;', 'CM_ SG_ 300 A "unterminated', 'BA_ "GenMsgCycleTime" BO_ 300 100;'].join('\n') + '\n'));
  await tryDb('arxml: not XML', w('notxml.arxml', 'hello, this is not XML'));
  await tryDb('arxml: cut XML', w('cut.arxml', fs.readFileSync(DATA('one.arxml'), 'utf8').slice(0, 1500)));
  await tryDb('arxml: other XML', w('page.xml', '<?xml version="1.0"?><html><body><p>not AUTOSAR</p></body></html>'));
  await tryDb('arxml: no frames', w('empty.arxml', '<?xml version="1.0"?><AUTOSAR xmlns="http://autosar.org/schema/r4.0"><AR-PACKAGES/></AUTOSAR>'));
  await tryDb('arxml: empty file', w('zero.arxml', ''));

  // 書き間違いのある DBC で、読めた信号は使えるか（ID 300 = 0x12C）
  await tryLog('log for bad.dbc', w('b.asc', [...GOOD.slice(0, 3), '   0.010000 1  12C             Rx   d 8 05 06 14 01 00 00 00 00', 'End TriggerBlock'].join('\n') + '\n'));
  await p.click('#trace .vrw');
  t.log('  detail:', await p.evaluate(() => [...document.querySelectorAll('#detail h2, #detail table tr')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | ')));
};
