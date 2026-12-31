// Run from the repository root. The downloadable application stays unchanged.
const fs = require('node:fs');
const app = fs.readFileSync('Car_COM_Viewer_v2.4.html','utf8');
// Combine synthetic recordings only. Keep the original CAN timeline intact.
const read = path => fs.readFileSync('testdata/'+path,'utf8').split(/\r?\n/);
const original = read('graph/many.asc');
const frames = original.filter(s=>/^\s*\d+\.\d+\s/.test(s));
const hex = n=>n.toString(16).padStart(2,'0').toUpperCase();
function add(t,body){frames.push(t.toFixed(6)+' '+body)}
function can(t,id,bytes,dir='Rx'){
  add(t,'1 '+id+' '+dir+' d 8 '+bytes.padEnd(23,' 00'));
}
// Every 100 ms, repeat vehicle speed on a DB-free ID, send a broadcast
// with an extended identifier, and include a 12-byte FD frame on Ch2.
let k=0;
for(const row of frames.slice()){
  const [time,,id,,,,lo,hi]=row.trim().split(/\s+/);
  if(id!=='200'||k++%10)continue;
  const t=Number(time), seq=hex(((k-1)/10)%256);
  can(t+.003,'321',lo+' '+hi+' '+seq);
  can(t+.004,'18FEF180x','FF FF FF FF FF FF FF FF');
  add(t+.005,'CANFD 2 Rx 420 1 0 9 12 '+lo+' '+hi+' '+seq+' 00 01 02 03 04 05 06 07 08');
}
// Tester and ECU: OBD speed, UDS session, pending then multi-frame VIN, NRC.
can(2.006,'7DF','02 01 0D','Tx');
const row=frames.find(x=>x.trim().startsWith('2.000000 ')).trim().split(/\s+/);
can(2.026,'7E8','03 41 0D '+hex(Math.round(parseInt(row[7]+row[6],16)/100)));
can(6.006,'7E0','02 10 03','Tx');
can(6.026,'7E8','06 50 03 00 32 01 F4');
can(12.506,'7E0','03 22 F1 90','Tx');
can(12.536,'7E8','03 7F 22 78');
const vin=Array.from(Buffer.from('TEST1234567890123'),hex);
can(12.706,'7E8','10 14 62 F1 90 '+vin.slice(0,3).join(' '));
can(12.707,'7E0','30 00 00','Tx');
can(12.716,'7E8','21 '+vin.slice(3,10).join(' '));
can(12.726,'7E8','22 '+vin.slice(10).join(' '));
can(20.006,'7E0','03 22 F1 FF','Tx');
can(20.026,'7E8','03 7F 22 31');
for(const line of read('ethernet/eth.asc')){
  const m=line.trim().match(/^([\d.]+)\s+(ETH .+)$/);
  if(m) add(Number(m[1])+1,m[2]);
}
// Event markers demo: Chassis (220) stops between 9.5 s and 11.0 s, so the
// "CAN Timeout" marker matches a real gap (the anomaly tab finds it too).
for(let i=frames.length-1;i>=0;i--){const [time,,id]=frames[i].trim().split(/\s+/);if(id==='220'&&+time>9.5&&+time<11)frames.splice(i,1);}
frames.sort((a,b)=>parseFloat(a)-parseFloat(b));
const log=[...original.slice(0,3),...frames,'End TriggerBlock',''].join('\n');
fs.mkdirSync('_site',{recursive:true});
fs.writeFileSync('_site/drive.asc',log);
fs.copyFileSync('testdata/graph/many.dbc','_site/many.dbc');
fs.copyFileSync('testdata/ethernet/eth.arxml','_site/eth.arxml');
const data = name => fs.readFileSync('_site/'+name,'base64');
const marker = '\n}\n</script>\n</body>';
if (!app.includes(marker)) throw Error('Viewer initialization changed');
const start = `
window.addEventListener('load', async () => {
  const params = new URLSearchParams(location.search);
  if (['ja','en'].includes(params.get('lang'))) { LANG=params.get('lang'); applyLang(); }
  const sample = (b64, name) => new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], name);
  await loadDbc([sample('${data('many.dbc')}', 'many.dbc'), sample('${data('eth.arxml')}', 'eth.arxml')], {quiet:true});
  await loadLog(sample('${data('drive.asc')}', 'drive.asc'));
  if (!S || FILE !== 'drive.asc') return;
  sampleDbc = true;
  const signals = gIndex();
  for (const name of ['VehSpeed','EngRpm','Throttle','Gear','Brake']) {
    const e = signals.find(item => item.o && item.o.name === name);
    if (!e) throw Error('Missing signal '+name);
    addSeries(+e.m, e.o, e.mn+'.'+name);
  }
  // Event markers at the moments the demo signals change (Ignition, Gear, VehSpeed, Brake, the Chassis gap)
  for (const [t, title, cat, comment] of [
    [0.901, 'IG ON', 'normal', 'Ignition 0 → 1'],
    [2.001, 'Acceleration Start', 'general', 'Gear 0 → 1, VehSpeed rising'],
    [4.001, 'Gear Change', 'general', 'Gear 2 → 3'],
    [4.640, 'High Speed', 'review', 'VehSpeed ≥ 100 km/h'],
    [8.701, 'Brake ON', 'warning', 'Brake 0 → 1'],
    [9.512, 'CAN Timeout', 'error', 'Chassis (0x220) stops for 1.5 s'],
    [11.002, 'Recovery', 'normal', 'Chassis (0x220) is sent again, Brake 1 → 0'],
  ]) mkNew({t, title, cat, comment});
  mkChanged();
  G.cur = 12.5;
  $('#fJump').value = G.cur.toFixed(6);
  jumpTime(G.cur);
  G.lane = 0;
  markLane();
  showTab('graph');
  gSide(!gNarrow());
  drawG();
  const mode=params.get('view');
  if (mode==='filter') {
    $('#fCond').value='VehSpeed > 100 and Brake == 0';
    condUpdate(); applyFilter(); G.cur=4.64; $('#fJump').value='4.640000'; drawG();
  } else if (mode==='custom') {
    const msg=STATS.find(r=>r.id===0x321);
    $('#gMsg').value=String(msg.key); fillSig(); $('#gSig').value='c'; togC();
    $('#cStart').value='0'; $('#cLen').value='16'; $('#cOrd').value='1';
    $('#cSgn').value='0'; $('#cFac').value='0.01'; $('#cOff').value='0';
    $('#cName').value='SpeedCopy [km/h]'; gSide(true);
  } else if (mode==='trace') jumpTime(12.5);
  else if (mode==='workspace') wsSaveAsk();
  else if (mode==='export') $('#bExp').click();
  else if (mode==='markers') { setView(0, 14, false); MK.sel = MK.list.find(m => m.title === 'CAN Timeout').id; mkOpen(true); drawG(); }
  else if (mode==='trim') { setView(5, 16, false); trOpen({mode:'am', mks:[MK.list.find(m => m.title === 'CAN Timeout').id]}); }
  else if (['stats','ext','diag','anom','eth','doip'].includes(mode)) {
    showTab(mode==='doip'?'eth':mode);
    if (mode==='eth'||mode==='doip') setXM(mode==='eth'?'s':'d');
  }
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
