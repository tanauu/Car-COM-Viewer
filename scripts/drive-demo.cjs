// Run from the repository root. The downloadable application stays unchanged.
const fs = require('node:fs');
const app = fs.readFileSync('Car_COM_Viewer_v2.3.html','utf8');
const data = name => fs.readFileSync('testdata/graph/many.'+name,'base64');
const marker = '\n}\n</script>\n</body>';
if (!app.includes(marker)) throw Error('Viewer initialization changed');
const start = `
window.addEventListener('load', async () => {
  const sample = (b64, name) => new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], name);
  await loadDbc([sample('${data('dbc')}', 'many.dbc')], {quiet:true});
  await loadLog(sample('${data('asc')}', 'many.asc'));
  if (!S || FILE !== 'many.asc') return;
  sampleDbc = true;
  const signals = gIndex();
  for (const name of ['VehSpeed','EngRpm','Throttle','Gear','Brake']) {
    const e = signals.find(item => item.o && item.o.name === name);
    if (!e) throw Error('Missing signal '+name);
    addSeries(+e.m, e.o, e.mn+'.'+name);
  }
  G.cur = 12.5;
  $('#fJump').value = G.cur.toFixed(6);
  jumpTime(G.cur);
  G.lane = 0;
  markLane();
  showTab('graph');
  gSide(!gNarrow());
  drawG();
  // On the sample, the Trace tab follows the graph cursor too.
  document.querySelector('nav [data-t=trace]').addEventListener('click', ev => {
    if (sampleDbc && G.cur != null && $('#t-graph').classList.contains('on')) { ev.stopPropagation(); jumpTime(G.cur); }
  });
});
`;
const demo = app.replace(/^<link [^\n]*fonts\.google[^\n]*/gm,'')
  .replace('IDBH=await idbOpen()', 'IDBH=null')
  .replace('</head>', '<style>#gToTrace{background:#124573;color:white;font-weight:600}</style></head>')
  .replace(marker, () => start+marker);
fs.mkdirSync('_site',{recursive:true});
fs.writeFileSync('_site/index.html',demo);
