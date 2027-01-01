// いろいろな種類のフレーム（11bit・29bit・RTR・エラーフレーム・CAN FD・Tx/Rx・複数 Ch）と、
// それを ASC の 4 つの書き方（16 進／10 進 × 絶対時刻／相対時刻）で書く関数。
// ascfmt テスト（書き方の違い）と exportall テスト（ASC 書き出しの読み直し）で使う。
const FD_LEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64];
const bytes = (n, s) => Array.from({ length: n }, (_, k) => (s + k * 7) & 255);

// t: 秒、ch、id、ext、dir、kind: d（データ）| r（RTR）| e（エラーフレーム）| fd | fde（FD の行のエラーフレーム）| txrq
const FRAMES = [
  { t: 0.010000, ch: 1, id: 0x100, dir: 'Rx', kind: 'd', data: bytes(8, 0x10) },
  { t: 0.012500, ch: 1, id: 0x7FF, dir: 'Tx', kind: 'd', data: [0xA1, 0xB2, 0xC3] },
  { t: 0.020000, ch: 2, id: 0x18FEF100, ext: 1, dir: 'Rx', kind: 'd', data: bytes(8, 0x80) },
  { t: 0.030000, ch: 1, id: 0x123, dir: 'Rx', kind: 'r', dlc: 4 },
  { t: 0.031000, ch: 1, id: 0x000, dir: 'Rx', kind: 'd', data: [] },
  { t: 0.040000, ch: 1, kind: 'e' },
  { t: 0.050000, ch: 1, id: 0x555, dir: 'Tx', kind: 'txrq', data: [1, 2] },   // 送信要求：読み込まない
  { t: 0.050200, ch: 1, id: 0x555, dir: 'Tx', kind: 'd', data: [1, 2] },
  { t: 0.060000, ch: 2, id: 0x200, dir: 'Rx', kind: 'fd', brs: 1, esi: 0, dlc: 13, data: bytes(32, 0x20) },
  { t: 0.070000, ch: 1, id: 0x1ABCDEF0, ext: 1, dir: 'Tx', kind: 'fd', brs: 0, esi: 1, dlc: 9, data: bytes(12, 0x30) },
  { t: 0.080000, ch: 1, id: 0x300, dir: 'Rx', kind: 'fd', brs: 1, esi: 0, dlc: 15, data: bytes(64, 0x40) },
  { t: 0.090000, ch: 2, id: 0x301, dir: 'Rx', kind: 'fd', brs: 0, esi: 0, dlc: 8, data: bytes(8, 0x50) },
  { t: 0.095000, ch: 3, kind: 'fde' },
  { t: 1.250000, ch: 3, id: 0x7E0, dir: 'Tx', kind: 'd', data: [0x02, 0x10, 0x03, 0, 0, 0, 0, 0] },
  { t: 1.260000, ch: 3, id: 0x7E8, dir: 'Rx', kind: 'd', data: [0x06, 0x50, 0x03, 0x00, 0x32, 0x01, 0xF4, 0] },
];
for (const f of FRAMES) if (f.kind === 'fd' && FD_LEN[f.dlc] !== f.data.length) throw new Error('DLC と長さが合わない');

// ASC の文字列。hex: 16 進（false なら 10 進）、relative: 前の行からの時間
function writeAsc(frames, { hex = true, relative = false } = {}) {
  const n = v => hex ? v.toString(16).toUpperCase() : String(v);
  const b = v => hex ? v.toString(16).toUpperCase().padStart(2, '0') : String(v);
  const L = ['date Mon Dec 28 09:00:00.000 am 2026', `base ${hex ? 'hex' : 'dec'}  timestamps ${relative ? 'relative' : 'absolute'}`,
    'internal events logged', '// version 13.0.0', 'Begin Triggerblock Mon Dec 28 09:00:00.000 am 2026', '   0.000000 Start of measurement'];
  let last = 0;
  for (const f of frames) {
    const tt = relative ? f.t - last : f.t; last = f.t;
    const t = tt.toFixed(6).padStart(11);
    const id = f.id != null ? n(f.id) + (f.ext ? 'x' : '') : '';
    if (f.kind === 'e') L.push(`${t} ${f.ch}  ErrorFrame`);
    else if (f.kind === 'fde') L.push(`${t} CANFD ${String(f.ch).padStart(3)} Rx ErrorFrame`);
    else if (f.kind === 'r') L.push(`${t} ${f.ch}  ${id.padEnd(15)} ${f.dir}   r ${f.dlc}`);
    else if (f.kind === 'fd')   // 10 進の DLC は 10 進で書く（9 を超えると 16 進と違う）
      L.push(`${t} CANFD ${String(f.ch).padStart(3)} ${f.dir}        ${id.padEnd(32)} ${f.brs} ${f.esi} ${hex ? f.dlc.toString(16) : f.dlc} ${String(f.data.length).padStart(2)} ${f.data.map(b).join(' ')}        0    0        0        0        0        0        0        0`);
    else L.push(`${t} ${f.ch}  ${id.padEnd(15)} ${f.kind === 'txrq' ? 'TxRq' : f.dir}   d ${f.data.length} ${f.data.map(b).join(' ')}`.trimEnd());
  }
  L.push('End TriggerBlock');
  return L.join('\n') + '\n';
}

module.exports = { FRAMES, writeAsc, FD_LEN };
