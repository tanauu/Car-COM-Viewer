#!/usr/bin/env node
// Writes a log through the viewer's own trim writers (the same code as "Trim log"), for checking the result with
// other tools (tests/gen/blf_check.py uses python-can).
//   node tests/gen/blf_export.js SOURCE.asc|.blf OUT.blf [start end] [--reset] [--marker t:title:comment ...]
const fs = require('fs'), path = require('path');
const { loadCore, ROOT } = require('../lib');

(async () => {
  const a = process.argv.slice(2), C = loadCore(path.join(ROOT, 'Car_COM_Viewer_v2.4.html'));
  const [src, out] = a, nums = a.slice(2).filter(x => /^-?[\d.]+$/.test(x)).map(Number), reset = a.includes('--reset');
  const markers = []; for (let i = 0; i < a.length; i++) if (a[i] === '--marker') { const [t, title, comment] = a[i + 1].split(':'); markers.push({ t: +t, title, comment: comment || '', group: 'General', color: '#2a7fd6' }); }
  const b = fs.readFileSync(src), f = new File([b], path.basename(src));
  const S = /\.blf$/i.test(src) ? await C.parseBLF(f) : await C.parseASC(f);
  const t0 = nums.length >= 2 ? nums[0] : S.t0, t1 = nums.length >= 2 ? nums[1] : S.t1, sel = C.trimPick(S, t0, t1);
  const parts = /\.asc$/i.test(out) ? await C.ascWrite(S, sel, { reset, base: t0 }) : await C.blfWrite(S, sel, { reset, base: t0, markers });
  fs.writeFileSync(out, Buffer.from(await new Blob(parts).arrayBuffer()));
  console.log(`${path.basename(out)}: ${sel.can.length} CAN + ${sel.eth.length} Ethernet frames, ${t0}-${t1} s${reset ? ', reset' : ''}, ${markers.length} markers`);
})().catch(e => { console.error(e); process.exit(1); });
