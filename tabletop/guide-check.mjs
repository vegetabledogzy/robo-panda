// Optional browser regression, separate from scoring and the agent action loop.
// Run from the repository root with Chrome installed: node tabletop/guide-check.mjs
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';

const origin='https://practice.invalid';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({permissions:['clipboard-read','clipboard-write']});
  page.setDefaultTimeout(90000);
  page.on('pageerror',err=>console.error(err.message));
  const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',jpg:'image/jpeg',svg:'image/svg+xml'};
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),path=url.pathname.slice(1);
    const contentType=types[path.split('.').pop()];
    if(url.origin!==origin||!contentType||!existsSync(path))return route.abort();
    return route.fulfill({body:readFileSync(path),contentType});
  });
  async function fits(){
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  for(const lang of ['en','zh']){
    await page.setViewportSize({width:1440,height:900});
    await page.goto(origin+'/bench.html?lang='+lang);
    await page.click('#controller [data-v=xyz]');
    await page.click('#howmany [data-v="6"]');
    await page.selectOption('#limit','120');
    await page.click('#share');
    const prompt=await page.evaluate(()=>navigator.clipboard.readText());
    assert(prompt.includes(await page.locator('#launch').evaluate(a=>a.href)));
    assert(prompt.includes('XYZ')&&!prompt.includes('learn.html'));
    await page.click('#who [data-v=human]');
    assert(await page.isHidden('#share')&&await page.isVisible('#humanLink'));
    await page.click('#tour');
    await page.waitForURL('**/guide.html?lang='+lang);
    await fits();
    await page.waitForFunction(()=>document.querySelector('#preview')?.naturalWidth>0);
    await page.setViewportSize({width:390,height:844});
    await fits();
    for(const [i,btn] of (await page.locator('#steps button').all()).entries()){
      await btn.click();
      assert.equal(await page.getAttribute('#focus','data-n'),String(i+1));
      assert.equal(await page.locator('#steps [aria-pressed=true]').count(),1);
    }
    await page.click('#handoff summary');
    await page.click('#give');
    const value=await page.evaluate(()=>navigator.clipboard.readText());
    assert(value.includes('lang='+lang+'&panel=xyz&by=agent')&&!value.includes('learn.html'));
    console.log(lang,'lobby and guide passed');
  }

  await page.setViewportSize({width:1280,height:800});
  await page.click('#try');
  await page.waitForSelector('#yPlus.next');
  assert(await page.isHidden('#finish')&&await page.isHidden('#nextLink'));
  assert(await page.locator('#rule').evaluate(el=>el.getBoundingClientRect().top<innerHeight/3));
  for(const [button,n] of [['yPlus',3],['zMinus',4],['jawClose',1],['zPlus',2]]){
    for(let i=0;i<n;i++)await page.locator('#'+button+'.next').click();
  }
  await page.waitForSelector('#nextLink');
  assert.equal(await page.innerText('#rule'),'抓取成功！');
  assert.equal(await page.locator('button.next').count(),0);
  assert.equal(await page.locator('#nextLink').evaluate(a=>a.href),origin+'/tabletop/?lang=zh&panel=xyz');
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>/^pd:(blind|tabletop):/.test(k)).length),0);
  console.log('Guided lift passed without a blind checkpoint');
}finally{
  await browser.close();
}
