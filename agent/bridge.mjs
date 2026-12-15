// This host owns a fresh local simulation. Never attach to a user's browser profile.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { perform, viewport } from './actions.mjs';
const flags = process.argv.slice(2);
const [task='blind',level=task==='blind'?'3':'1',...extra] = flags.filter(a=>!a.startsWith('--'));
const blind=task==='blind';
if ((blind ? !['1','3','4','6','12','36','42','48'].includes(level) : (!['stack','swap','cover','tubes'].includes(task) || !['1','2','3'].includes(level))) ||
    extra.length || flags.some(a=>a.startsWith('--')&&!['--shuffle','--base64','--show','--xyz'].includes(a)))
  throw Error('node agent/bridge.mjs blind 1|3|4|6|12|36|42|48 OR stack|swap|cover|tubes 1|2|3 [--shuffle] [--xyz] [--base64] [--show]');
const url = new URL('../sim.html',import.meta.url);
url.search = new URLSearchParams(blind?{blind:1,n:level,by:"agent"}:{task,level,shuffle:flags.includes('--shuffle')?'1':'0',start:'1'});
if(flags.includes('--xyz'))url.searchParams.set('panel','xyz');
const path = '.local/frame-'+process.pid+'.png';
const imagePath = new URL('../'+path,import.meta.url);
const inline = flags.includes('--base64');
const send = data => process.stdout.write(JSON.stringify(data)+'\n');
const browser = await chromium.launch({channel:'chrome',headless:!flags.includes('--show')});
try {
  const context = await browser.newContext({viewport,deviceScaleFactor:1,acceptDownloads:blind,serviceWorkers:'block'});
  await context.route('**/*',route => route.request().url()===url.href ? route.continue() : route.abort());
  const page = await context.newPage();
  context.on('page',other=>{ if (other!==page) other.close().catch(()=>{}); });
  await page.goto(url.href,{waitUntil:'load'});
  // Startup check only. No DOM observations are provided to the policy.
  await page.locator('#loading').waitFor({state:'hidden',timeout:45000});
  if (!inline) await mkdir(new URL('.',imagePath),{recursive:true});
  let seq=0;
  async function frame() {
    if (page.url()!==url.href) throw Error('Left simulation');
    const png=await page.screenshot({type:'png',timeout:15000});
    if (!inline) await writeFile(imagePath,png);
    send({frame:seq++,...viewport,...(inline ? {png:png.toString('base64')} : {path})});
  }
  // Only the host, after the agent sends done, can save the built-in report.
  async function saveReport(){
    if(!blind || !await page.locator('#report').isVisible())return;
    const dir=new URL('../.local/reports/',import.meta.url);
    await mkdir(dir,{recursive:true});
    const pending=page.waitForEvent('download',{timeout:8000});
    await page.locator('#json').click();
    const result=await pending;
    const name='blind-'+Date.now()+'-'+process.pid+'.json';
    await result.saveAs(fileURLToPath(new URL(name,dir)));
    console.error('Saved .local/reports/'+name);
  }
  await frame();
  const input = createInterface({input:process.stdin,terminal:false});
  try {
    let count=0;
    for await (const line of input) {
      if (++count>500*(blind?Number(level):1)) { send({error:'Round limit reached'}); break; }
      if (line.length>512) { send({error:'Action too long'}); continue; }
      if (page.url()!==url.href) throw Error('Left simulation');
      let go;
      try { go=await perform(page.mouse,JSON.parse(line)); }
      catch (err) { send({error:err.message.slice(0,120)}); continue; }
      if (!go) {await saveReport();send({done:true});break;}
      await frame();
    }
  } finally { input.close(); }
} finally { await browser.close(); }
