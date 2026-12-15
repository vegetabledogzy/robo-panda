// Host-only runner. Each new context receives one private assignment.
// The agent sees only same-sized screenshots and a random session ID.
import {chromium} from 'playwright-core';
import {createHash,randomUUID,randomInt} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {viewport,validate,perform} from '../agent/actions.mjs';
import {appHash,budget,limit} from '../agent/standard.mjs';
import {desk,props} from './desk.mjs';

const {values:args}=parseArgs({options:{
  workers:{type:'string',default:'2'},rounds:{type:'string',default:'1'},
  lang:{type:'string',default:'en'},panel:{type:'string',default:'drag'},
  smoke:{type:'boolean'},model:{type:'string'},strict:{type:'boolean',default:false}
}});
const {lang,panel,smoke,strict}=args,workers=Number(args.workers),rounds=Number(args.rounds);
const model=args.model ?? (strict ? undefined : 'local');
const endpoint=process.env.PANDA_AGENT;
if(!Number.isInteger(workers)||workers<1||workers>16||!Number.isInteger(rounds)||rounds<1||rounds>100||
   !['en','zh'].includes(lang)||!['drag','xyz'].includes(panel))throw Error('Expected 1–16 workers, 1–100 rounds, en|zh, drag|xyz');
if(!smoke&&(!endpoint||!/^https?:$/.test(new URL(endpoint).protocol)))throw Error('Set PANDA_AGENT to your agent URL, or run --smoke');
if(!smoke&&!model)throw Error('Pass --model NAME for a strict evaluation');
const files=new Map(),revision=strict ? createHash('sha256') : null;
for(const file of ['sim.html','agent/standard.mjs','agent/actions.mjs','src/loader.js','practice/materials.js','practice/prints.js',
  'extra/desk.mjs','extra/scans.mjs','extra/run.html','extra/evaluate.mjs',...props.map(p=>'extra/models/'+p.model+'.glb.gz')]){
  const data=readFileSync(new URL('../'+file,import.meta.url));
  if(strict&&file==='sim.html'&&createHash('sha256').update(data).digest('hex')!==appHash)throw Error('Simulator mismatch');
  revision?.update(file).update(data);
  files.set('/'+file,data);
}
const tasks=desk((zh,en)=>en).cases.map(c=>c.id);
const jobs=Array.from({length:smoke?1:rounds},(_,i)=>{
  const list=tasks.map((id,index)=>({id,k:index+4,round:i+1}));
  for(let j=list.length-1;j>0;j--){const k=randomInt(j+1);[list[j],list[k]]=[list[k],list[j]]}
  return list;
}).flat();
const origin='https://extra.invalid',url=origin+'/extra/run.html?by=agent&lang='+lang+'&panel='+panel;
const config={protocol:'robo-panda-extra-1',version:'extra-1.0',strict,revision:revision?.digest('hex')??null,model,lang,panel,rounds,workers,budget,limit,viewport};
if(strict&&config.revision!==readFileSync(new URL('revision.sha256',import.meta.url),'utf8').trim())
  throw Error('Extra evaluator, rules or assets changed. Restore the published Extra revision.');
const dir=new URL('../.local/extra-reports/'+randomUUID()+'/',import.meta.url);
const save=(name,value)=>writeFileSync(new URL(name+'.json',dir),JSON.stringify(value,null,2)+'\n',{flag:'wx'});
if(!smoke){mkdirSync(dir,{recursive:true});save('plan',{...config,jobs});console.log(dir.pathname)}
const browser=await chromium.launch({channel:'chrome',headless:true});
async function evaluate(ctx,{id,k}){
  const session=randomUUID(),page=await ctx.newPage(),report=Promise.withResolvers();
  page.setDefaultTimeout(60000);
  // Bind the draw in memory. There is no browser parameter for choosing a task.
  const launch=files.get('/extra/run.html').toString().replace('main().catch(failed);',
    'batch.count=1;drawTrial=()=>makeTrial('+k+',3,true);checkpoint=()=>false;'+
    // Render once per observation. The original simulation loop, action timing
    // and wall clock keep running while the policy works.
    'const paint=render;render=()=>{};window.renderFrame=()=>new Promise(ready=>'+
    'requestAnimationFrame(()=>{paint();requestAnimationFrame(()=>ready())}));'+
    'report=()=>{baseReport();window.receiveReport(batch)};main().catch(failed);');
  await page.exposeFunction('receiveReport',report.resolve);
  await ctx.route('**/*',route=>{
    const u=new URL(route.request().url()),p=u.pathname;
    if(u.origin!==origin||!files.has(p))return route.abort();
    const contentType=p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.gz')?'application/octet-stream':'text/javascript';
    return route.fulfill({contentType,body:p==='/extra/run.html'?launch:files.get(p)});
  });
  await page.goto(url);
  await page.locator('#finish').waitFor({state:'visible'});
  await page.locator('#loading').waitFor({state:'hidden'});
  const abort=new AbortController(),timeout=AbortSignal.timeout((limit+12)*1000);
  const signal=AbortSignal.any([abort.signal,timeout]);
  const fail=status=>({status,score:0});
  const verdict=report.promise.then(b=>{
    const r=b.results?.[0];
    if(b.protocol!==config.protocol||b.version!==config.version||b.panel!==panel||b.limit!==limit||
      b.operator!=='agent'||b.count!==1||b.results.length!==1||r.id!==id||r.judgeVersion!==b.version||
      ![0,100].includes(r.score)||b.engine!=='MuJoCo 3.3.8')throw Error('Mismatched result');
    if(!b.complete||!b.uninterrupted||r.pauses||r.restores||r.resets)return fail('interrupted');
    return {status:'graded',score:r.score,seconds:r.seconds,simSeconds:r.simSeconds,end:r.end,reason:r.result};
  });
  const trace=[];
  async function drive(){
    for(let frame=0;frame<budget;frame++){
      if(page.url()!==url||await page.locator('#hold').isVisible())return fail('interrupted');
      await page.evaluate(()=>window.renderFrame());
      const png=await page.screenshot({type:'png'});
      if(signal.aborted)return;
      let action;
      try{
        if(smoke)action=frame?{type:'done'}:{type:'click',x:440,y:425};
        else{
          const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal,
            body:JSON.stringify({session,frame,...viewport,png:png.toString('base64')})});
          if(!response.ok)throw Error();
          action=await response.json();
        }
      }catch{return fail('agent-error')}
      if(signal.aborted)return;
      try{validate(action)}catch{return fail('invalid-action')}
      trace.push({image:createHash('sha256').update(png).digest('hex'),action});
      if(action.type==='done'){await page.locator('#finish').click();return verdict}
      await perform(page.mouse,action);
    }
    return fail('action-limit');
  }
  try{
    const deadline=new Promise((_,reject)=>timeout.addEventListener('abort',()=>reject(Error('Host timeout')),{once:true}));
    const row=await Promise.race([drive(),verdict,deadline]);
    return {...row,trace,session};
  }finally{abort.abort()}
}
const results=[];let next=0;
async function worker(){
  while(next<jobs.length){
    const i=next++,job=jobs[i];let ctx,row;
    try{
      ctx=await browser.newContext({viewport,deviceScaleFactor:1,locale:'en-US',serviceWorkers:'block'});
      row=await evaluate(ctx,job);
    }catch(e){console.error(e.message);row={status:'host-error',score:0}}
    finally{await ctx?.close().catch(()=>{})}
    results[i]={...job,...row};
    if(!smoke)save(String(i+1),results[i]);
    console.log('Extra',i+1,'/',jobs.length,row.status);
  }
}
try{await Promise.all(Array.from({length:Math.min(workers,jobs.length)},worker))}finally{await browser.close()}
if(smoke){
  if(results.some(r=>r.status!=='graded'||r.score!==0||r.trace.length!==2))throw Error('Smoke check failed');
  console.log('All four isolated Extra sessions submitted. Smoke only.');
}else{
  const tally=rows=>({passed:rows.filter(r=>r.score===100).length,attempts:rows.length});
  const valid=results.every(r=>r.status!=='host-error');
  const totals={...tally(results),byTask:Object.fromEntries(tasks.map(id=>[id,tally(results.filter(r=>r.id===id))]))};
  save('report',{...config,chrome:browser.version(),valid,totals,results});
  if(!valid)throw Error('Host error. Do not use this run for comparison.');
  console.log(totals);
}
