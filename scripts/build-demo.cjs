// Build a stand-alone demo with a synthetic recording. Run from the repo root.
//   node scripts/build-demo.cjs        CAN/Ethernet demo (eth_anomaly.asc, anomaly tab) -> _site/index.html (the published demo)
//   node scripts/build-demo.cjs mdf    MDF demo (testdata/mdf/drive_sample.mf4, graph with 6 signals) -> _site/mdf.html
// Every demo embeds its file, so the page works offline. Add a demo by adding an entry to DEMOS.
const fs = require('node:fs'), path = require('node:path');
const DEMOS = {
  can: { file: 'testdata/ethernet_anomaly/eth_anomaly.asc', out: 'index.html', after: `document.querySelector('nav button[data-t=anom]').click();` },
  mdf: {
    file: 'testdata/mdf/drive_sample.mf4', out: 'mdf.html',
    // after loading: pick six signals in the signal list and add them to the graph
    after: `const want = ['VehicleSpeed','EngineSpeed','MotorTorqueAct','BatteryCurrent','SOC','Gear'];
  const wait = setInterval(() => { const rows = [...document.querySelectorAll('#mdList .mdr')]; if (!rows.length) return; clearInterval(wait);
    for (const r of rows) if (want.includes(r.querySelector('b').textContent)) r.click();
    document.querySelector('#mdAdd').click(); }, 100);`,
  },
};
const kind = process.argv[2] || 'can', D = DEMOS[kind];
if (!D) throw Error(`Unknown demo "${kind}" (${Object.keys(DEMOS).join(', ')})`);
const app = fs.readFileSync('VehBusLens_v2.5.html', 'utf8');
const sample = fs.readFileSync(D.file, 'base64');
const startup = `<script>
window.addEventListener("load", () => {
  const data = Uint8Array.from(atob("${sample}"), c => c.charCodeAt(0));
  const files = new DataTransfer();
  files.items.add(new File([data], '${path.basename(D.file)}'));
  const input = document.querySelector('#iLog');
  input.files = files.files;
  input.dispatchEvent(new Event('change'));
  ${D.after}
});
</script>`;
const demo = app.replace(/^<link [^\n]*fonts\.google[^\n]*/gm, '')
  .replace('</body>', startup + '</body>');
if (demo === app || !demo.includes(startup) || demo.includes('fonts.googleapis.com')) throw Error('Check HTML template');
fs.mkdirSync('_site', {recursive:true});
fs.writeFileSync(path.join('_site', D.out), demo);
