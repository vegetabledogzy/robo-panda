// End-to-end browser checks for the public launchers, independent of GitHub Pages.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {root} from '../tools/runtime.mjs';
const origin='https://panda.invalid';
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    const file=url.pathname.slice(1)+(url.pathname.endsWith('/')?'index.html':'');
    const contentType={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',
      jpg:'image/jpeg',gz:'application/octet-stream',svg:'image/svg+xml'}[file.split('.').pop()];
    if(!contentType)return route.abort();
    const data=await readFile(new URL(file,root));
    // A harmless local edit used to prevent all three launchers from running.
    const body=file==='sim.html'?Buffer.concat([data,Buffer.from('\n<!-- rebuilt -->')]):data;
    return route.fulfill({body,contentType});
  });
  const fit=async()=>{
    await page.locator('#loading').waitFor({state:'hidden'});
    assert.ok(await page.locator('#rule').innerText());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
    for(const id of ['#field','#panel','#eye0','#eye1','#finish']){
      const r=await page.locator(id).boundingBox();
      assert.ok(r&&r.width>0&&r.x>=0&&r.x+r.width<=390,id+' clipped');
    }
  };
  await page.goto(origin+'/extra/?lang=en');
  await page.selectOption('[name=panel]','xyz');
  await page.click('#agent');
  await page.waitForSelector('#jog');
  await fit();
  for(let n=1;n<=4;n++){
    await page.getByText(new RegExp('Blind\\s+'+n+' / 4')).waitFor();
    await page.locator('#loading').waitFor({state:'hidden'});
    await page.click('#finish');
  }
  await page.waitForSelector('#report[open]');
  assert.match(await page.innerText('#score'),/0 \/ 4/);
  assert.equal(new Set(await page.locator('#scores tr:not(:first-child) td:first-child').evaluateAll(
    cells=>cells.map(cell=>cell.textContent.slice(2)))).size,4);
  console.log('PASS narrow Extra XYZ, four unique goals and no-op report');
  await page.goto(origin+'/practice/?lang=zh&task=breakfast&start=1');
  await page.waitForSelector('#panel');
  await fit();
  console.log('PASS narrow practice drag controls');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(origin+'/parallel.html?lang=en');
  await page.click('#start');
  for(let i=0;i<2;i++)await page.frameLocator('iframe').nth(i).locator('#finish').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS unranked parallel preview with rebuilt simulator');
}finally{await browser.close()}
