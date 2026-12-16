// The policy only receives the existing screenshot contract, never a DOM or simulator API.
import {chromium} from 'playwright-core';
import {createHash,randomUUID,randomInt} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {perform,validate,viewport} from '../agent/actions.mjs';
import {goals} from '../tabletop/scene.mjs';

const {values:a}=parseArgs({options:{
  native:{type:'string'},trace:{type:'string'},smoke:{type:'boolean'},
  lang:{type:'string',default:'en'},panel:{type:'string',default:'drag'},
  rounds:{type:'string',default:'1'},model:{type:'string',default:'local'}
}});
const endpoint=process.env.PANDA_AGENT;
if(!['en','zh'].includes(a.lang)||!['drag','xyz'].includes(a.panel))throw Error('Choose en|zh and drag|xyz');
if(!a.smoke&&!endpoint)throw Error('Set PANDA_AGENT or pass --smoke');
const rounds=Number(a.rounds);
if(!Number.isInteger(rounds)||rounds<1)throw Error('Use a positive number of rounds');
const origin='https://tabletop.invalid';
const local=new Map(['tabletop/index.html','tabletop/console.css','tabletop/scene.mjs','practice/materials.js',
  'practice/prints.js','src/loader.js','sim.html','media/mark.svg'].map(p=>['/'+p,new URL('../'+p,import.meta.url)]));
const url=a.native||origin+'/tabletop/index.html?by=agent&'+new URLSearchParams({lang:a.lang,panel:a.panel});
const save=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2)+'\n');
const browser=await chromium.launch({channel:'chrome',headless:true});
async function table(page,goal){
  const original=readFileSync(local.get('/tabletop/index.html'),'utf8');
  // Private one-task draw. Render the full controls and all three cameras once per screenshot.
  const entry=original.replace('main().catch(failed);',`
    batch.count=1;
    drawTrial=()=>makeTrial(taskIds.indexOf('${goal}'),3,true);
    const paint=render;render=()=>{};
    window.paintOnce=()=>new Promise(resolve=>requestAnimationFrame(()=>{paint();requestAnimationFrame(()=>resolve())}));
    report=()=>{baseReport();window.tabletopReport=batch};
    main().catch(failed);`);
  await page.route('**/*',route=>{
    const u=new URL(route.request().url()),p=u.pathname;
    if(u.origin!==origin||!local.has(p))return route.abort();
    const contentType=p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.svg')?'image/svg+xml':'text/javascript';
    return route.fulfill({body:p==='/tabletop/index.html'?entry:readFileSync(local.get(p)),contentType});
  });
}
async function play(page,goal){
  const session=randomUUID(),trace=[];
  const fail=status=>({session,trace,status,success:false});
  page.setDefaultTimeout(60000);
  page.on('pageerror',err=>console.error(err.message));
  if(!a.native)await table(page,goal);
  await page.goto(url);
  if(!a.native){
    await page.locator('#finish').waitFor();
    await page.locator('#loading').waitFor({state:'hidden'});
  }
  const stop=AbortSignal.timeout(300000);
  for(let frame=0;frame<=500;frame++){
    if(page.url()!==url)return fail('interrupted');
    if(a.native){
      await page.waitForSelector('body[data-ready]:not([data-ready=no])');
      const state=await page.getAttribute('body','data-ready');
      if(state==='error')throw Error(await page.innerText('#status'));
      if(state==='done')return {session,trace,status:'graded'};
    }else{
      const report=await page.evaluate(()=>window.tabletopReport);
      if(report){
        const r=report.results[0];
        if(report.protocol!=='robo-panda-tabletop-1'||r.id!==goal)throw Error('Unexpected Tabletop episode');
        if(!report.complete||!report.uninterrupted)return fail('interrupted');
        return {session,trace,status:'graded',success:r.score===100,result:r};
      }
      if(await page.locator('#hold').isVisible())return fail('interrupted');
      await page.evaluate(()=>window.paintOnce());
    }
    if(frame===500||stop.aborted)return fail('budget');
    const png=await page.screenshot({type:'png'});
    if(!frame){const b=(await page.screenshot({type:'jpeg',quality:90})).toString('base64');for(let j=0;j<b.length;j+=1800)console.log('PIC',a.native?'arms':'desk'+a.lang,j,b.slice(j,j+1800))}
    let action;
    if(a.smoke){
      const clicks=a.native?['#sync','#key2p','#view1'].slice():[a.panel==='xyz'?'#xPlus':'#views button:last-child'];
      if(a.native&&!await page.locator('#sync').count())clicks.shift();
      if(a.native&&!await page.locator('#key2p').count())clicks[0]='#motions button:first-child';
      if(a.native&&!await page.locator('#view1').count())clicks.pop();
      if(frame<clicks.length){
        const item=clicks[frame];
        const r=await page.locator(item).boundingBox();
        if(!r)throw Error('Missing control '+item);
        action={type:'click',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
      }else{
        if(a.native&&!(await page.innerText('#counter')).match(/[1-9]\d*\s*\//))throw Error('No motion');
        action={type:'done'};
      }
    }else{
      try{
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
          redirect:'error',signal:stop,body:JSON.stringify({session,frame,...viewport,png:png.toString('base64')})});
        if(!response.ok)throw Error();
        action=validate(await response.json());
      }catch{return fail('agent-error')}
    }
    trace.push({image:createHash('sha256').update(png).digest('hex'),action});
    if(!a.native&&await page.evaluate(()=>!!window.tabletopReport))continue;
    if(action.type==='done')await page.click('#finish');
    else await perform(page.mouse,action);
  }
}
async function run(goal){
  const page=await browser.newPage({viewport,deviceScaleFactor:1,serviceWorkers:'block'});
  try{return await play(page,goal)}finally{await page.close()}
}
try{
  if(a.native){
    const row=await run();
    save(a.trace,row);
    if(row.status!=='graded')process.exitCode=2;
  }else{
    const dir='.local/tabletop/'+randomUUID();
    mkdirSync(dir,{recursive:true});
    const report={protocol:'robo-panda-tabletop-1',model:a.model,lang:a.lang,panel:a.panel,
      scheduled:rounds*goals.length,valid:false,smoke:!!a.smoke,episodes:[]};
    const out=dir+'/report.json';
    console.log(out);save(out,report);
    for(let round=1;round<=rounds;round++){
      const order=['breakfast'];
      for(let i=order.length-1;i>0;i--){const j=randomInt(i+1);[order[i],order[j]]=[order[j],order[i]]}
      for(const goal of order){
        const row=await run(goal);
        console.log(round,goal,row.status,row.success,row.result?.result);
        report.episodes.push({round,goal,...row});
        save(out,report);
        if(a.smoke&&(row.status!=='graded'||row.success))throw Error('Unexpected smoke result');
      }
    }
    report.valid=!a.smoke;
    report.success_rate=report.episodes.filter(r=>r.success).length/report.scheduled;
    save(out,report);
    console.log('Passed',report.success_rate*100+'%',out);
  }
}finally{await browser.close()}
