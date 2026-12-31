// Build a stand-alone demo with the synthetic recording. Run from the repo root.
const fs = require('node:fs');
const app = fs.readFileSync('Car_COM_Viewer_v2.3.html', 'utf8');
const sample = fs.readFileSync('testdata/ethernet_anomaly/eth_anomaly.asc','base64');
const startup = `<script>
window.addEventListener("load", () => {
  const data = Uint8Array.from(atob("${sample}"), c => c.charCodeAt(0));
  const files = new DataTransfer();
  files.items.add(new File([data], 'eth_anomaly.asc'));
  const input = document.querySelector('#iLog');
  input.files = files.files;
  input.dispatchEvent(new Event('change'));
  document.querySelector('nav button[data-t=anom]').click();
});
</script>`;
const demo = app.replace(/^<link [^\n]*fonts\.google[^\n]*/gm, '')
  .replace('</body>', startup + '</body>');
if (demo === app || !demo.includes(startup) || demo.includes('fonts.googleapis.com')) throw Error('Check HTML template');
fs.mkdirSync('_site', {recursive:true});
fs.writeFileSync('_site/index.html',demo);
