#!/usr/bin/env node
// Makes the sample marker files in testdata/markers/ with the viewer's own writers (same format as "Export Markers").
//   node scripts/drive-demo.cjs && node tests/gen/marker_samples.js
// many_markers.*  : for testdata/graph/many.asc (events of the sample signals)
// drive_markers.* : for the online demo log _site/drive.asc (same events plus the Chassis gap)
const fs = require('fs'), path = require('path');
const { loadCore, ROOT } = require('../lib');
const C = loadCore(path.join(ROOT, 'Car_COM_Viewer_v2.4.html'));
const OUT = path.join(ROOT, 'testdata', 'markers');
const EVENTS = [
  [0.901, 'IG ON', 'normal', 'Ignition 0 → 1 / イグニッション ON'],
  [2.001, 'Acceleration Start', 'general', 'Gear 0 → 1, VehSpeed rising / 加速開始'],
  [4.001, 'Gear Change', 'general', 'Gear 2 → 3 / 変速'],
  [4.640, 'High Speed', 'review', 'VehSpeed ≥ 100 km/h / 高速域'],
  [8.701, 'Brake ON', 'warning', 'Brake 0 → 1 / ブレーキ ON'],
];
const GAP = [[9.512, 'CAN Timeout', 'error', 'Chassis (0x220) stops for 1.5 s / Chassis の送信停止'], [11.002, 'Recovery', 'normal', 'Chassis (0x220) is sent again / 復帰']];

async function make(log, name, events) {
  const b = fs.readFileSync(log), S = await C.parseASC(new File([b], path.basename(log)));
  const id = { name: path.basename(log), size: b.length, frames: S.n, eth: S.eth ? S.eth.n : 0, duration: +(S.t1 - S.t0).toFixed(6) };
  const at = '2026-12-31T00:00:00.000Z';
  const list = events.map(([t, title, cat, comment], k) => C.mkNorm({ id: k + 1, time: t, title, comment, category: cat, created: at, updated: at }));
  fs.writeFileSync(path.join(OUT, name + '.json'), C.mkToJson(list, C.MK_CATS, id) + '\n');
  fs.writeFileSync(path.join(OUT, name + '.csv'), C.mkToCsv(list, id));
  console.log(name, list.length, 'markers for', id.name, JSON.stringify(id));
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await make(path.join(ROOT, 'testdata', 'graph', 'many.asc'), 'many_markers', EVENTS);
  const drive = path.join(ROOT, '_site', 'drive.asc');
  if (fs.existsSync(drive)) await make(drive, 'drive_markers', EVENTS.concat(GAP));
  else console.log('skip drive_markers: run node scripts/drive-demo.cjs first');
})();
