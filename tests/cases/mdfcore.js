// v2.5 MDF（ASAM MDF 3 / 4）の読み込み（中核だけを Node で）。
//   tests/fixtures/ref/*.json（asammdf で読んだ値。special_* は作った側の値）と、名前・単位・説明・ECU・件数・時刻・物理値・無効なサンプルを比べる。
//   あわせて、ファイルの見分け・壊れたファイル・安全な式の計算・Worker で動く形になっていることを確かめる
const fs = require('fs'), path = require('path'), vm = require('vm');
const FX = path.join(__dirname, '..', 'fixtures');

const close = (a, b) => {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a === 'number' && typeof b === 'number')
    return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)) || Math.abs(a - b) <= Math.abs(b) * 1.2e-7; // float32 の値は 7 桁
  return String(a) === String(b);
};
const r6 = x => x == null ? 'null' : (+x.toFixed(6)).toString();

module.exports = async t => {
  const L = t.core().MDFL;
  // 1) 参照と比べる
  for (const rf of fs.readdirSync(path.join(FX, 'ref')).sort()) {
    const ref = JSON.parse(fs.readFileSync(path.join(FX, 'ref', rf)));
    const p = rf.startsWith('versions_') ? path.join(FX, 'versions', rf.slice(9).replace('.json', ref.version < '4' ? '.dat' : '.mf4')) : path.join(FX, ref.file);
    let h; try { h = await L.mdfOpen(new Uint8Array(fs.readFileSync(p))); } catch (e) { t.log(rf, 'OPEN ERROR', e.code, e.message); continue; }
    const { info, F } = h, bad = []; let ok = 0;
    for (const c of ref.channels) {
      const G = info.groups[c.group], C = G && G.chans[c.index], n0 = bad.length;
      if (!C) { bad.push(`${c.name}: no channel`); continue; }
      if (C.name !== c.name) bad.push(`${c.name}: name ${C.name}`);
      if (c.unsupported) { // 読めないことを確かめる（理由が付いていること）
        if (!C.unsup && !G.zipUnsup && !G.err) { try { await L.mdfRead(F, info, G.g, [C.c]); bad.push(`${c.name}: expected unsupported`); } catch (e) { } }
        if (bad.length === n0) ok++; continue;
      }
      if (G.notTime && c.master && c.master !== 'time') { if (!C.unsup) bad.push(c.name + ': non-time master not flagged'); else ok++; continue; }
      if ((C.unit || '') !== (c.unit || '')) bad.push(`${c.name}: unit ${C.unit}≠${c.unit}`);
      if ((C.comment || '') !== (c.comment || '')) bad.push(`${c.name}: comment ${C.comment}≠${c.comment}`);
      if (c.source != null && (C.ecu || '') !== c.source && !/inserted by Python/.test(c.source)) bad.push(`${c.name}: ecu ${C.ecu}≠${c.source}`);
      let r; try { r = await L.mdfRead(F, info, G.g, [C.c]); } catch (e) { bad.push(`${c.name}: read error ${e.message}`); continue; }
      const s = r.ch[0];
      if (r.n !== c.n) bad.push(`${c.name}: n ${r.n}≠${c.n}`);
      let e1 = -1; for (let i = 0; i < Math.min(r.n, c.n); i++) if (!close(r.t[i], c.t[i])) { e1 = i; break; }
      if (e1 >= 0) bad.push(`${c.name}: t[${e1}] ${r.t[e1]}≠${c.t[e1]}`);
      const vm_ = s.vals ? new Map(s.vals) : null, phys = i => vm_ && vm_.has(s.v[i]) ? vm_.get(s.v[i]) : s.v[i];
      const invR = new Set(c.invalid || []);
      let e2 = -1; for (let i = 0; i < Math.min(r.n, c.n); i++) { if (invR.has(i)) continue; if (!close(phys(i), c.phys[i])) { e2 = i; break; } }
      if (e2 >= 0) bad.push(`${c.name}: v[${e2}] ${phys(e2)}≠${c.phys[e2]}`);
      const inv = []; if (s.inv) for (let i = 0; i < r.n; i++) if (s.inv[i]) inv.push(i);
      if (JSON.stringify(inv) !== JSON.stringify(c.invalid || [])) bad.push(`${c.name}: invalid ${inv.length}≠${(c.invalid || []).length}`);
      if (c.precision_loss && !r.lost) bad.push(`${c.name}: no 64-bit precision warning`);
      if (bad.length === n0) ok++;
    }
    const ev = (ref.events || []).every((e, k) => info.events[k] && info.events[k].name === e.name && close(info.events[k].t, e.t));
    t.log(`${rf.padEnd(30)} ${info.format} ${info.ver} groups=${info.groups.length} ok=${ok}/${ref.channels.length} events=${info.events.length}/${(ref.events || []).length}${ev ? '' : ' (DIFF)'} t=${r6(info.t0)}..${r6(info.t1)} src=${ref.source || 'asammdf'}`);
    for (const b of bad.slice(0, 6)) t.log('   NG', b);
  }

  // 2) ファイルの見分け（拡張子でなく中身）
  const hdr = (id, ver, num) => { const u = new Uint8Array(64); u.set(Buffer.from(id.padEnd(8))); u.set(Buffer.from(ver.padEnd(8)), 8); new DataView(u.buffer).setUint16(28, num, true); return u; };
  for (const [nm, u] of [['not_mdf.dat', new Uint8Array(fs.readFileSync(path.join(FX, 'not_mdf.dat')))], ['short (10 bytes)', new Uint8Array(10)], ['MDF 5.00', hdr('MDF', '5.00', 500)],
    ['MDF 3.30', hdr('MDF', '3.30', 330)], ['MDF 4.20', hdr('MDF', '4.20', 420)], ['UnFinMF 4.10', hdr('UnFinMF', '4.10', 410)], ['MDF 2.10', hdr('MDF', '2.10', 210)]]) {
    const s = L.mdfSniff(u); t.log('sniff', nm.padEnd(16), s ? `ver=${s.ver} major=${s.major} unfinalized=${s.unfinalized}` : 'not MDF');
  }
  for (const nm of ['not_mdf.dat']) { try { await L.mdfOpen(new Uint8Array(fs.readFileSync(path.join(FX, nm)))); t.log('open', nm, 'ok?'); } catch (e) { t.log('open', nm, '→', e.code); } }
  { const u = hdr('MDF', '5.00', 500); try { await L.mdfOpen(u); t.log('open MDF 5.00 ok?'); } catch (e) { t.log('open MDF 5.00 →', e.code, e.ver || ''); } }

  // 3) 壊れたファイル: 読める部分は読み、壊れた部分は理由を付けて飛ばす
  for (const nm of ['sample_corrupted.dat', 'special_mdf4_badlinks.mf4', 'special_mdf4_zstd.mf4', 'special_mdf4_canraw.mf4', 'special_mdf4_canonly.mf4']) {
    const { info, F } = await L.mdfOpen(new Uint8Array(fs.readFileSync(path.join(FX, nm))));
    const out = [];
    for (const G of info.groups) {
      const C = G.chans.filter(c => !c.master);
      let st = G.bus ? 'bus log (not supported)' : G.err || (G.zipUnsup ? 'zip ' + G.zipUnsup : C.some(c => c.unsup) ? C.find(c => c.unsup).unsup : '');
      if (!st) { try { const r = await L.mdfRead(F, info, G.g, C.map(c => c.c)); st = `read ${r.n}`; } catch (e) { st = `error ${e.code}: ${e.message}`; } }
      out.push(`g${G.g} ${C.map(c => c.name).join(',')}: ${st.replace(/\d{6,}/g, 'N')}`);
    }
    t.log(nm, `warn=${info.warn.length}`); for (const o of out) t.log('   ', o);
  }

  // 4) 式: eval・Function を使わない自前の計算。関数や変数でないものは受け付けない
  for (const f of ['X*0.1+sqrt(X)', '(X1*0.5+3)/2-sin(X1/10)', '2^3^2', 'X>5 ? 1 : -1', 'max(X,3)+abs(-2)', 'X%3', 'pow(2,10)', 'constructor', 'X.constructor', 'alert(1)', 'this', '1+', 'X;1']) {
    let r; try { const fn = L.mdfFormula(f); r = [fn(4), fn(16)].map(v => +(+v).toFixed(6)).join(', '); } catch (e) { r = 'rejected (' + e.code + ')'; }
    t.log('formula', f.padEnd(26), '→', r);
  }

  // 5) Worker で動く形: mdfLib の関数の中だけで完結している（外の変数を使わない）
  {
    const html = fs.readFileSync(t.html, 'utf8'), a = html.indexOf('<script>') + 8, core = html.slice(a, html.indexOf('</script>', a));
    const lib = core.slice(core.indexOf('function mdfLib('), core.indexOf('const MDFL=mdfLib();'));
    const ctx = vm.createContext({ DecompressionStream, Blob, TextDecoder, Response, BigInt, DataView, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array, Math, Number, String, Array, Map, Set, Object, Error, Promise, JSON, RegExp, Date, Symbol, Infinity, NaN, parseInt, parseFloat, isNaN, isFinite });
    vm.runInContext(lib + ';this.L=mdfLib();', ctx);
    const { info, F } = await ctx.L.mdfOpen(new Uint8Array(fs.readFileSync(path.join(FX, 'sample_mdf4_deflate.mf4'))));
    const r = await ctx.L.mdfRead(F, info, 1, [1]);
    t.log('isolated mdfLib (as in the Worker):', info.format, info.ver, 'groups', info.groups.length, 'read', r.n, 'samples', 'eval/Function in source:', /\beval\s*\(|new Function|Function\s*\(/.test(lib));
  }
};
