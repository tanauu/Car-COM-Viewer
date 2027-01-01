// ログの切り出し（中核）: 範囲の両端を含むか、書き出した ASC・BLF を読み直して同じフレーム（時刻・Ch・ID・29bit・方向・
// FD/BRS/ESI・RTR・エラー・データ・Ethernet・CAN と Ethernet の並び）になるか、時刻のリセット、範囲外の指定、
// BLF のマーカー（GLOBAL_MARKER）、ZIP、マーカーの JSON・CSV、作業ファイルの識別情報
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { TD } = require('../lib');

const fileOf = (f, nm) => new File([fs.readFileSync(f)], nm || path.basename(f));
const asFile = async (parts, nm) => new File([await new Blob(parts).arrayBuffer()], nm);

// 1 件ずつの文字列（元の並び）
async function dump(C, S) {
  const o = [];
  await C.trimEach(S, C.trimPick(S, -1e9, 1e9), (k, i) => {
    if (k) { const E = S.eth; o.push(['ETH', E.t[i].toFixed(6), E.ch[i], E.dir[i] ? 'Tx' : 'Rx', C.hx(E.bytes(i)).replace(/ /g, '')].join(' ')); }
    else o.push([S.t[i].toFixed(6), S.ch[i], S.id[i].toString(16), S.fl[i], S.dlc[i], S.len[i], C.hx(S.bytes(i))].join(' '));
  });
  return o;
}
const same = (a, b) => { let bad = 0, first = ''; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { if (!bad) first = ` first #${i}: ${a[i]} | ${b[i]}`; bad++; } return bad ? `DIFF ${bad}${first}` : 'same'; };
const kinds = S => { const F = { ext: 1, tx: 2, fd: 4, brs: 8, esi: 16, rtr: 32, err: 64 }, c = {}; for (let i = 0; i < S.n; i++) for (const [k, v] of Object.entries(F)) if (S.fl[i] & v) c[k] = (c[k] || 0) + 1; return JSON.stringify(c); };

// 無圧縮 ZIP を読む（中央ディレクトリから）
function unzip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let e = buf.length - 22; while (dv.getUint32(e, true) !== 0x06054b50) e--;
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
  for (let k = 0; k < n; k++) {
    const crc = dv.getUint32(p + 16, true), size = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true), flag = dv.getUint16(p + 8, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)), ln = dv.getUint16(off + 26, true), xl = dv.getUint16(off + 28, true);
    const data = buf.subarray(off + 30 + ln + xl, off + 30 + ln + xl + size);
    out.push({ name, size, utf8: !!(flag & 0x800), crcOk: zlib.crc32 ? zlib.crc32(data) === crc : 'n/a', data }); p += 46 + nl;
  }
  return out;
}

module.exports = async t => {
  const C = t.core();
  const mix = TD('trim', 'trim_mix.asc');
  const S = await C.parseASC(fileOf(mix));
  t.log('source:', S.n, 'CAN +', S.eth.n, 'ETH,', S.t0.toFixed(6), '-', S.t1.toFixed(6), 's, kinds', kinds(S), 'date', S.meta.date);
  const ref = await dump(C, S);

  // 1) 全体を ASC・BLF・CSV に書き出して読み直す
  for (const fmt of ['asc', 'blf']) {
    const sel = C.trimPick(S, S.t0, S.t1), parts = fmt === 'asc' ? await C.ascWrite(S, sel, {}) : await C.blfWrite(S, sel, {});
    const f = await asFile(parts, 'x.' + fmt), S2 = fmt === 'asc' ? await C.parseASC(f) : await C.parseBLF(f);
    t.log(`full ${fmt}: frames ${S2.n} + ${S2.eth ? S2.eth.n : 0}, kinds ${kinds(S2)}, order ${same(ref, await dump(C, S2))}, date ${S2.meta.date}, skipped ${S2.meta.skipped || 0}`);
  }
  {
    const csv = (await C.csvWrite(S, C.trimPick(S, 0.5, 0.52), { name: i => S.id[i] === 0x100 ? 'Speed, "x"' : '' })).join('');
    t.log('csv 0.5-0.52 s:'); for (const l of csv.trim().split('\r\n')) t.log('  ' + l.slice(0, 150));
  }

  // 2) 範囲の両端のフレームを含む（1.000000 s と 2.000000 s ちょうどのフレームがある）
  {
    const sel = C.trimPick(S, 1, 2), ts = [...sel.can].map(i => S.t[i]);
    t.log(`range 1-2 s: CAN ${sel.can.length} (first ${Math.min(...ts).toFixed(6)}, last ${Math.max(...ts).toFixed(6)}), ETH ${sel.eth.length}`);
    let cnt = 0; for (let i = 0; i < S.n; i++) if (S.t[i] >= 1 && S.t[i] <= 2) cnt++; t.log('  linear count', cnt);
    const f = await asFile(await C.blfWrite(S, sel, {}), 'r.blf'), S2 = await C.parseBLF(f), d2 = await dump(C, S2);
    const sub = ref.filter(l => { const v = +l.replace(/^ETH /, '').split(' ')[0]; return v >= 1 - 1e-9 && v <= 2 + 1e-9; });
    t.log('  blf re-read', S2.n, '+', S2.eth.n, same(sub, d2));
  }

  // 3) 時刻のリセット（開始 = 0 s、日時はその分進む）
  for (const fmt of ['asc', 'blf']) {
    const o = { reset: true, base: 2.5 }, sel = C.trimPick(S, 2.5, 3.5), f = await asFile(fmt === 'asc' ? await C.ascWrite(S, sel, o) : await C.blfWrite(S, sel, o), 'z.' + fmt);
    const S2 = fmt === 'asc' ? await C.parseASC(f) : await C.parseBLF(f);
    const sub = ref.filter(l => { const v = +l.replace(/^ETH /, '').split(' ')[0]; return v >= 2.5 - 1e-9 && v <= 3.5 + 1e-9; })
      .map(l => l.replace(/^(ETH )?([\d.]+)/, (m, e, v) => (e || '') + (+v - 2.5).toFixed(6)));
    t.log(`reset ${fmt}: first ${S2.t0.toFixed(6)} last ${S2.t1.toFixed(6)} date ${S2.meta.date} ${same(sub, await dump(C, S2))}`);
  }

  // 4) 範囲外の指定はログの範囲に合わせる。重なる区間はまとめる
  t.log('clamp -5..3:', JSON.stringify(C.trimClamp(-5, 3, S.t0, S.t1)), ' 20..30:', JSON.stringify(C.trimClamp(20, 30, S.t0, S.t1)));
  t.log('merge:', JSON.stringify(C.trimMerge([{ a: 5, b: 6, label: 'c' }, { a: 1, b: 3, label: 'a' }, { a: 2.5, b: 4, label: 'b' }, { a: 4, b: 4.5, label: 'd' }]).map(r => [r.a, r.b, r.src || [r.label]])));

  // 5) 絞り込み: CAN FD だけ / 29bit だけ / Ethernet だけ
  for (const [nm, o] of [['fd only', { canOk: i => !!(S.fl[i] & 4), eth: false }], ['ext only', { canOk: i => !!(S.fl[i] & 1), eth: false }], ['eth only', { can: false }]]) {
    const sel = C.trimPick(S, S.t0, S.t1, o), S2 = await C.parseBLF(await asFile(await C.blfWrite(S, sel, {}), 'f.blf'));
    t.log(`${nm}: ${sel.can.length} + ${sel.eth.length} -> re-read ${S2.n} + ${S2.eth ? S2.eth.n : 0}, kinds ${kinds(S2)}`);
  }

  // 6) BLF のマーカー（GLOBAL_MARKER）: 日本語・改行・記号もそのまま
  {
    const mk = [{ t: 1.5, title: 'IG ON', comment: 'イグニッション ON\n2 行目 <b>&"', group: '一般', color: '#2a7fd6' }, { t: 3.25, title: '異常', comment: '', group: 'Error', color: '#e5482d' }, { t: 9, title: 'out', comment: 'range', group: '', color: '' }];
    const sel = C.trimPick(S, 1, 4), S2 = await C.parseBLF(await asFile(await C.blfWrite(S, sel, { markers: mk.filter(m => m.t >= 1 && m.t <= 4) }), 'm.blf'));
    t.log('blf markers:', JSON.stringify(S2.meta.markers), 'frames', S2.n, 'skipped', S2.meta.skipped || 0);
  }

  // 7) ZIP（無圧縮、UTF-8 の名前、CRC）
  {
    const files = [{ name: 'a.blf', parts: [new Uint8Array([1, 2, 3, 4, 5])] }, { name: '切り出し_002.asc', parts: ['date x\n', 'end\n'] }, { name: 'list.csv', parts: ['\uFEFFno,file\r\n1,a.blf\r\n'] }];
    const z = new Uint8Array(await new Blob(C.zipParts(files, new Date(2026, 11, 3, 16, 9, 0))).arrayBuffer());
    t.log('zip:', unzip(z).map(e => `${e.name} ${e.size} B utf8=${e.utf8} crc=${e.crcOk} ${JSON.stringify(Buffer.from(e.data).toString('utf8').slice(0, 20))}`).join(' | '));
  }

  // 8) マーカーの JSON・CSV（往復、壊れた行、別のログの識別情報）
  {
    const L = [C.mkNorm({ id: 1, time: 0.5, title: 'IG ON', comment: '行1\n行2, "引用"', category: 'normal', color: '#00AA00', visible: true, locked: true, created: '2026-12-01T00:00:00Z', updated: '2026-12-02T00:00:00Z' }),
      C.mkNorm({ id: 2, time: '2.000001', title: '<script>alert(1)</script>', comment: '', category: '注意', color: 'red', visible: 0 }),
      C.mkNorm({ id: 7, time: 9.5, title: 'CAN Timeout', category: 'Error' })];
    t.log('norm:', JSON.stringify(L.map(m => [m.id, m.t, m.title, m.cat, m.color, m.vis, m.lock])));
    t.log('norm bad:', JSON.stringify([C.mkNorm({ time: 'x' }), C.mkNorm(null), C.mkNorm({ t: Infinity }), C.mkNorm({ time: 1, category: 'nope' }).cat]));
    const id = { name: 'trim_mix.asc', size: 1234, frames: S.n, eth: S.eth.n, duration: 9.995 };
    const csv = C.mkToCsv(L, id), back = C.mkFromCsv(csv + 'abc,not-a-time\r\n');
    t.log('csv:', JSON.stringify(csv.split('\r\n').slice(0, 3)));
    t.log('csv back:', JSON.stringify(back.list.map(m => [m.id, m.t, m.title, m.comment, m.cat, m.lock])), 'bad', back.bad.length, 'log', JSON.stringify(back.logId));
    const js = C.mkToJson(L, C.MK_CATS, id), jb = C.mkFromJson(js);
    t.log('json back:', JSON.stringify(jb.list.map(m => [m.id, m.t, m.title, m.comment, m.cat, m.vis, m.lock])) === JSON.stringify(L.map(m => [m.id, m.t, m.title, m.comment, m.cat, m.vis, m.lock])) ? 'same' : 'DIFF', 'cats', jb.cats.length);
    let err = ''; try { C.mkFromJson('{"app":"x"}'); } catch (e) { err = e.message; } t.log('json not markers:', err);
    t.log('logSame:', C.logSame(id, { ...id }), C.logSame(id, { ...id, size: 99 }), C.logSame(id, { name: 'trim_mix.asc' }), C.logSame(null, id));
  }

  // 9) 日付の読み書き
  t.log('dates:', C.ascDate(C.logDate('2026-12-03 16:09:00.000')), '|', C.ascDate(C.logDate('Thu Dec 3 04:09:00.000 pm 2026') + 2500), '|', C.logDate('nonsense'));
};
