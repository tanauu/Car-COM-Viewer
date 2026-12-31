const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for (const lang of ['en','ja']) {
      const p=await browser.newPage({viewport:{width:1440,height:900}});
      const errors=[];
      p.on('pageerror', e=>{console.error(e);errors.push(e.message)});
      p.on('console', m=>{if(m.type()==='error') console.error(m.text())});
      await p.addInitScript(l=>localStorage.setItem('canla-lang',l),lang);
      await p.goto(pathToFileURL('_site/index.html').href);
      p.setDefaultTimeout(9000);
      await p.waitForSelector('#t-graph.on #gc');
      await p.waitForSelector('#toast',{state:'hidden'});
      const list=await p.innerText('#gList');
      for(const sig of ['VehSpeed','EngRpm','Throttle','Gear','Brake']) assert.ok(list.includes(sig),list);
      const snap=name=>p.screenshot({path:'_site/'+name+'-'+lang+'.png',animations:'disabled'});
      await snap('graph');
      await p.click('#gToTrace');
      await p.waitForSelector('#trace .vrw.sel');
      const detail=await p.innerText('#detail');
      console.log(detail);
      assert.match(detail,/12\.500/);
      assert.match(detail,/VehSpeed/);
      assert.match(detail,/89\.92/);
      await snap('trace');
      await p.click('nav [data-t=graph]');
      await p.click('nav [data-t=trace]');
      await p.waitForSelector('#trace .vrw.sel');
      await p.fill('#fId','200');
      await p.waitForTimeout(500);
      assert.ok((await p.locator('#trace .vrw').count())>0);
      await p.click('nav [data-t=anom]');
      await p.waitForSelector('#t-anom.on');
      assert.deepEqual(errors,[]);
      await p.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
