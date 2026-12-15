// Trusted evaluator. The model service sees one PNG per request and returns one mouse action.
import { chromium } from 'playwright-core';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash, createPrivateKey, createPublicKey, randomUUID, sign, verify } from 'node:crypto';
import { perform, validate, viewport } from './actions.mjs';
import { standard, simulator, preview, deck, outcome, summarize, limit, budget } from './standard.mjs';

const {values:opt}=parseArgs({options:{
  workers:{type:'string',default:'2'}, rounds:{type:'string',default:'1'},
  lang:{type:'string',default:'zh'}, panel:{type:'string',default:'drag'},
  model:{type:'string'}, challenge:{type:'string'}, smoke:{type:'boolean'}, verify:{type:'string'}, public:{type:'string'},
  strict:{type:'boolean'}
}});
const workers=Number(opt.workers), rounds=Number(opt.rounds), {lang,panel,challenge}=opt;
const strict=Boolean(opt.strict || opt.verify || challenge || (!opt.smoke && process.env.PANDA_SIGN_KEY));
const model=opt.model ?? (strict ? undefined : 'local');
const read=path=>readFileSync(new URL(path,import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
let revision=null;
if(strict){
  const lock=read('rules.lock.json');
  for(const [file,hash] of Object.entries(JSON.parse(lock))){
    if(sha(read(file))!==hash)throw Error('Locked file changed: '+file);
  }
  revision=sha(lock);
}
const bytes=read('../sim.html');
const app=strict ? await simulator(bytes) : preview(bytes.toString('utf8'));
function key(file,load){
  const k=load(readFileSync(file));
  if(k.asymmetricKeyType!=='ed25519')throw Error('Expected an Ed25519 key');
  return k;
}
if(opt.verify){
  if(!opt.public||!challenge)throw Error('Supply --public TRUSTED_KEY.pem --challenge EXPECTED_ID');
  const bytes=readFileSync(opt.verify);
  if(!verify(null,bytes,key(opt.public,createPublicKey),readFileSync(opt.verify+'.sig')))throw Error('Invalid signature');
  const r=JSON.parse(bytes);
  if(r.standard!==standard||r.revision!==revision||r.challenge!==challenge||r.summary.hostErrors||
     !isDeepStrictEqual(summarize(r.results,r.rounds),r.summary))throw Error('Incompatible result');
  console.log('Verified',r.model,r.panel,r.lang,r.challenge,r.summary);
  process.exit(0);
}
if(!Number.isInteger(workers)||workers<1||workers>16||!Number.isInteger(rounds)||rounds<1||rounds>100||
   !['zh','en'].includes(lang)||!['drag','xyz'].includes(panel))throw Error('workers 1..16, rounds 1..100, lang zh|en, panel drag|xyz');
const endpoint=process.env.PANDA_AGENT;
if(!opt.smoke&&!endpoint)throw Error('Set PANDA_AGENT to your agent URL, or run --smoke');
if(!opt.smoke&&!model)throw Error('Pass --model NAME for a strict evaluation');
if(!opt.smoke&&!/^https?:$/.test(new URL(endpoint).protocol))throw Error('Expected an HTTP(S) endpoint');
const signingKey=!opt.smoke&&process.env.PANDA_SIGN_KEY?key(process.env.PANDA_SIGN_KEY,createPrivateKey):null;
if(signingKey&&!challenge)throw Error('Signed evaluation needs an independent --challenge ID');

const run=randomUUID(), dir=new URL('../.local/reports/'+run+'/',import.meta.url);
const jobs=Array.from({length:opt.smoke?1:rounds},(_,i)=>deck().map(id=>({round:i+1,id}))).flat();
if(opt.smoke)jobs.length=workers;
const config={standard,strict,revision,run,challenge,model,workers,rounds,panel,lang,limit,budget,viewport};
const save=(name,value)=>writeFileSync(new URL(name,dir),JSON.stringify(value,null,2)+'\n',{flag:'wx'});
if(!opt.smoke){
  mkdirSync(dir,{recursive:true});
  save('plan.json',{...config,jobs});
  console.error('Plan saved',dir.pathname);
}
async function act(request,signal){
  if(opt.smoke)return request.frame===0?{type:'click',x:400,y:360}:{type:'done'};
  const response=await fetch(endpoint,{method:'POST',redirect:'error',signal,
    headers:{'content-type':'application/json'},body:JSON.stringify(request)});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
}

const browser=await chromium.launch({channel:'chrome',headless:true});
async function episode(ctx,id){
  const session=randomUUID(), url='https://robo-panda.invalid/';
  const page=await ctx.newPage();
  // Software WebGL can stall screenshot capture under load. This is an I/O
  // watchdog only. The simulator's 300-second clock keeps running.
  page.setDefaultTimeout(60000);
  // Serve only the in-memory app. The isolated page never contacts the model.
  await ctx.route('**/*',route=>route.request().url()===url?
    route.fulfill({contentType:'text/html; charset=utf-8',body:app(id,panel,lang)}):route.abort());
  const report=Promise.withResolvers();
  await page.exposeFunction('receiveReport',report.resolve);
  await page.goto(url);
  await page.locator('#loading').waitFor({state:'hidden'});
  const verdict=report.promise.then(batch=>outcome(batch,id,panel));
  const trace=[],abort=new AbortController(),halt=AbortSignal.timeout((limit+10)*1000);
  const signal=AbortSignal.any([abort.signal,halt]);
  const deadline=new Promise((_,reject)=>halt.addEventListener('abort',()=>reject(Error('Watchdog expired')),{once:true}));
  async function drive(){
    for(let frame=0;frame<budget;frame++){
      if(await page.locator('#hold').isVisible())return {status:'interrupted',score:0};
      if(page.url()!==url||page.isClosed())throw Error('Lost simulation');
      const png=await page.screenshot({type:'png'});
      if(signal.aborted)return;
      const request={session,frame,...viewport,png:png.toString('base64')};
      let action;
      try{action=await act(request,signal)}catch{return {status:'agent-error',score:0}}
      if(signal.aborted)return;
      try{validate(action)}catch{return {status:'invalid-action',score:0}}
      trace.push({image:sha(png),action});
      if(action.type==='done'){
        await page.locator('#finish').click();
        return verdict;
      }
      await perform(page.mouse,action);
    }
    return {status:'action-limit',score:0};
  }
  try{
    const row=await Promise.race([verdict,drive(),deadline]);
    if(opt.smoke&&(row.status!=='graded'||row.score!==0||trace.length!==2))throw Error('Smoke check failed');
    return {...row,session,trace};
  }finally{abort.abort()}
}

let cursor=0;
const results=new Array(jobs.length);
async function worker(){
  while(cursor<jobs.length){
    const i=cursor++, job=jobs[i];
    let ctx, result;
    try{
      ctx=await browser.newContext({viewport,deviceScaleFactor:1,locale:'en-US',serviceWorkers:'block'});
      result=await episode(ctx,job.id);
    }catch(error){
      console.error('Environment',i+1,error.message);
      result={status:'host-error',score:0};
    }finally{await ctx?.close().catch(()=>{})}
    results[i]={...job,...result};
    if(!opt.smoke)save((i+1)+'.json',results[i]);
    console.error('Episode',i+1,'of',jobs.length,result.status);
  }
}
try{await Promise.all(Array.from({length:workers},worker))}finally{await browser.close()}
if(opt.smoke){
  if(results.some(r=>r.status!=='graded'))throw Error('Parallel smoke failed');
  console.log('PASS',workers,'independent pages. Smoke only, no benchmark score.');
}else{
  const summary=summarize(results,rounds);
  const bytes=Buffer.from(JSON.stringify({...config,chrome:browser.version(),results,summary},null,2)+'\n');
  writeFileSync(new URL('report.json',dir),bytes,{flag:'wx'});
  if(signingKey&&!summary.hostErrors){
    writeFileSync(new URL('report.json.sig',dir),sign(null,bytes,signingKey),{flag:'wx'});
  }
  console.log(summary,dir.pathname);
  if(summary.hostErrors)process.exitCode=1;
}
