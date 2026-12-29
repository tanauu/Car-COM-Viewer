// ASC の書き方の違い（ブラウザなし、中核だけ）：同じフレームを 16 進／10 進 × 絶対時刻／相対時刻の 4 通りで書き、
// どれも同じ結果になるか、書いたフレーム（gen/kinds.js）と一致するかを見る。
// 11bit・29bit・RTR・データ長 0・エラーフレーム（CAN と CAN FD の行）・送信要求（TxRq は数えない）・CAN FD（BRS・ESI・DLC 9〜15）・複数 Ch
const fs = require('fs'), path = require('path');
const { FRAMES, writeAsc } = require('../gen/kinds');

module.exports = async t => {
  const C = t.core();
  const dump = S => {
    const r = [];
    for (let i = 0; i < S.n; i++) {
      const f = S.fl[i], k = f & C.F_ERR ? 'err' : f & C.F_RTR ? 'rtr' : f & C.F_FD ? 'fd' : 'can';
      r.push([S.t[i].toFixed(6), S.ch[i], k === 'err' ? '-' : C.fmtId(S.id[i], f & C.F_EXT), f & C.F_TX ? 'Tx' : 'Rx', k,
        f & C.F_FD ? `brs=${f & 8 ? 1 : 0}` : '', `dlc=${S.dlc[i]}`, `len=${S.len[i]}`, C.hx(S.bytes(i))].join(' '));
    }
    return r;
  };
  // 書いたフレームから作る正解（送信要求は除く）
  const want = FRAMES.filter(f => f.kind !== 'txrq').map(f => {
    const k = f.kind === 'e' || f.kind === 'fde' ? 'err' : f.kind === 'r' ? 'rtr' : f.kind === 'fd' ? 'fd' : 'can';
    const len = k === 'fd' || k === 'can' ? f.data.length : 0;
    return [f.t.toFixed(6), f.ch, k === 'err' ? '-' : C.fmtId(f.id, f.ext), k === 'err' ? 'Rx' : f.dir, k,
      k === 'fd' ? `brs=${f.brs}` : '', `dlc=${k === 'fd' ? f.dlc : k === 'rtr' ? f.dlc : k === 'err' ? 0 : len}`, `len=${len}`,
      C.hx(new Uint8Array(len ? f.data : []))].join(' ');
  });
  let first = null;
  for (const hex of [true, false]) for (const relative of [false, true]) {
    const nm = `${hex ? 'hex' : 'dec'}_${relative ? 'relative' : 'absolute'}.asc`, fp = path.join(t.tmp, nm);
    fs.writeFileSync(fp, writeAsc(FRAMES, { hex, relative }));
    const S = await C.parseASC(new File([fs.readFileSync(fp)], nm));
    const d = dump(S);
    const bad = d.map((l, i) => l === want[i] ? null : `#${i}: ${l} / want ${want[i]}`).filter(Boolean);
    t.log(nm.padEnd(18), `${S.n} frames`, '| ESI on 1ABCDEF0x:', (S.fl[d.findIndex(l => l.includes("1ABCDEF0x"))] & 16) ? 1 : 0,
      '| channels', [...S.chans].join(','), '|', d.length === want.length && !bad.length ? 'matches the written frames' : 'DIFFERS');
    for (const b of bad.slice(0, 5)) t.log('   ', b);
    if (!first) { first = d; t.log('--- frames\n' + d.join('\n')); }
    else t.log('   same as hex_absolute:', JSON.stringify(d) === JSON.stringify(first));
  }
};
