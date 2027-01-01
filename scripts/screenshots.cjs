const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch(process.env.USE_CHROME ? {channel:'chrome'} : {});
  try {
    fs.mkdirSync('docs/screenshots',{recursive:true});
    for (const lang of ['en','ja']) {
      const page = await browser.newPage({viewport:{width:1440,height:900}});
      await page.addInitScript(l => localStorage.setItem('canla-lang',l),lang);
      await page.goto(pathToFileURL('_site/index.html').href);
      const rows = page.locator('#anom tbody tr');
      await page.waitForFunction(() => document.querySelectorAll('#anom tbody tr').length === 19);
      assert.match(await rows.first().innerText(), /RoutingActivationResponse/);
      await rows.first().click();
      const snap = async name => {
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        await page.screenshot({path:'docs/screenshots/'+name+'-'+lang+'.png',animations:'disabled'});
      };
      await snap('anomalies');
      await page.click('#aEth');
      await page.waitForSelector('#t-eth.on');
      await snap('ethernet');
      await page.click('nav button[data-t=anom]');
      await page.fill('#aT3','2');
      await page.locator('#aT3').dispatchEvent('change');
      await page.waitForFunction(() => document.querySelectorAll('#anom tbody tr').length === 18);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
