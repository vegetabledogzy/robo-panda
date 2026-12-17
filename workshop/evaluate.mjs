// The host owns selection, browser and scoring. Policies receive only frames.
import {sample,protocol,blindURL} from './blind.mjs'
import {parseArgs} from 'node:util'
import {randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {root,read} from '../tools/runtime.mjs'
import {perform,validate,viewport} from '../agent/actions.mjs'
import {library,resolve,subsets,version,summary,csv} from './library.mjs'

export function selectTasks(a){
 const catalog=new Function('en','bi',read('src/catalog.js')+'\n'+read('src/task-en.js')+'\nreturn catalog')(a.lang==='en',(x,y)=>a.lang==='en'?y:x)
 const all=library(catalog,a.lang==='en')
 const list=a.ids?resolve(all,a.ids):subsets(all,{room:a.room,skill:a.skill,set:a.set||(a.pool?'all':'main'),pool:a.pool})
 if(!list.length)throw Error('Unknown or empty task selection')
 return a.count!=null?sample(list,a.count):list
}
export function framePacket(session,frame,png){
 return {session,frame,...viewport,png:png.toString('base64')}
}
export async function pool(list,width,run){
 const rows=[]
 let index=0
 async function next(worker){
  while(index<list.length){
   const i=index++
   rows[i]=await run(list[i],worker,i)
  }
 }
 await Promise.all(Array.from({length:Math.min(width,list.length)},(_,i)=>next(i)))
 return rows
}

const origin='http://robo-panda.localhost'
export function localAssets(){
 const mime={bin:'application/octet-stream',webp:'image/webp',jpg:'image/jpeg',css:'text/css',html:'text/html',js:'text/javascript',mjs:'text/javascript',svg:'image/svg+xml',gz:'application/octet-stream'}
 const cache=new Map(),allow=new Set(['sim.html','media/mark.svg','extra/desk.mjs','extra/scans.mjs','tabletop/scene.mjs','practice/materials.js','practice/prints.js','src/web.css','src/loader.js','src/catalog.js','src/task-en.js','src/lang.js'])
 for(const dir of ['workshop','workshop/service','workshop/textures','extra/models','robots/packs']){
  for(const f of readdirSync(new URL(dir+'/',root),{withFileTypes:true})){
   if(f.isFile()&&/\.(html|js|css|mjs|jpg|webp|bin|gz|glb\.gz)$/.test(f.name))allow.add(dir+'/'+f.name)
  }
 }
 return async route=>{
  const u=new URL(route.request().url()),file=u.pathname.slice(1)
  if(u.origin!==origin||!allow.has(file))return route.abort()
  if(!cache.has(file))cache.set(file,readFileSync(new URL(file,root)))
  return route.fulfill({contentType:mime[file.split('.').pop()],body:cache.get(file)})
 }
}
async function trial(browser,route,t,a){
 const session=randomUUID()
 let ctx,actions=0
 try{
  ctx=await browser.newContext({viewport,deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false})
  await ctx.route('**/*',route)
  const page=await ctx.newPage()
  const url=origin+'/workshop/index.html'+new URL(blindURL([t],a.lang,{agent:'1',robot:a.robot,hand:a.hand})).search
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const embedded=['core','desk','table'].includes(t.source)
  const panel=embedded?page.frameLocator('#stage iframe'):page
  await panel.locator('.hands').waitFor({state:'visible',timeout:60000})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  const finish=panel.locator(embedded?'#finish':'#submit')
  const until=Date.now()+300000
  const result=async()=>{
   const cell=page.locator('#rows tr td:nth-child(5)')
   if(!await cell.count())return null
   const score=Number(await cell.textContent())
   if(!Number.isFinite(score))throw Error('Missing practice score')
   const sensors=JSON.parse(await page.locator('#rows tr').first().getAttribute('data-sensors')||'{}')
   const resets=Number(await page.locator('#rows tr td:nth-child(7)').textContent())
   return {status:'submitted',score,session,actions,resets,...sensors,seconds:Math.round((Date.now()+300000-until)/1000)}
  }
  const fail=status=>({status,session,actions,score:0})
  while(actions<500){
   if(Date.now()>=until)return fail('timeout')
   if(page.url()!==url)return fail('interrupted')
   const graded=await result()
   if(graded)return graded
   const png=await page.screenshot({type:'png',timeout:15000})
   // A mouse submission can complete between the first check and capture.
   const submitted=await result()
   if(submitted)return submitted
   if(page.url()!==url)return fail('interrupted')
   let action
   try{
    const signal=AbortSignal.timeout(Math.max(1,until-Date.now()))
    const response=await fetch(process.env.PANDA_AGENT,{method:'POST',redirect:'error',signal,
     headers:{'content-type':'application/json'},
     body:JSON.stringify(framePacket(session,actions,png))})
    if(!response.ok)throw Error('Agent HTTP error')
    action=await response.json()
   }catch{return fail(Date.now()>=until?'timeout':'agent-error')}
   try{validate(action)}catch{return fail('invalid-action')}
   if(Date.now()>=until)return fail('timeout')
   actions++
   if(action.type==='done'){
    await finish.click({timeout:5000})
    await page.locator('#rows tr').waitFor({state:'attached',timeout:5000})
    return await result()
   }
   await perform(page.mouse,action)
  }
  return await result()||fail('action-limit')
 }catch(error){
  return {status:'host-error',score:0,session,actions,error:error.message.slice(0,220)}
 }finally{await ctx?.close()}
}
async function main(){
 const {values:a}=parseArgs({options:{robot:{type:'string',default:'panda'},hand:{type:'string',default:'parallel'},count:{type:'string'},plan:{type:'boolean'},set:{type:'string'},ids:{type:'string'},lang:{type:'string',default:'zh'},pool:{type:'string'},room:{type:'string'},skill:{type:'string'},workers:{type:'string',default:'1'}}})
 const w=Number(a.workers),list=selectTasks(a)
 if(!Number.isInteger(w)||w<1||w>16||!['zh','en'].includes(a.lang))throw Error('Use --workers 1..16 and --lang zh|en')
 const def=JSON.parse(read('robots/catalog.json'))
 if(!Object.hasOwn(def.arms,a.robot)||!Object.hasOwn(def.hands,a.hand))throw Error('Unknown hardware')
 const options={protocol,version,robot:a.robot,hand:a.hand,lang:a.lang,workers:Math.min(w,list.length),ids:list.map(t=>t.id)}
 if(a.plan){console.log(JSON.stringify(options));return}
 if(!process.env.PANDA_AGENT)throw Error('Set PANDA_AGENT or pass --plan')
 const {chromium}=await import('playwright-core')
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})})
 const route=localAssets()
 try{
  const records=await pool(list,w,async t=>{
   const row=await trial(browser,route,t,a)
   console.log(t.id,row.status,row.score)
   return {actions:0,session:'',error:'',panel:'universal',robot:a.robot,hand:a.hand,...row}
  })
  const report=summary(list,records)
  for(const row of report.rows)row.version=protocol+' / '+version
  const dir=new URL('.local/workshop/'+randomUUID()+'/',root)
  mkdirSync(dir,{recursive:true})
  writeFileSync(new URL('results.json',dir),JSON.stringify({...options,...report},null,2))
  writeFileSync(new URL('results.csv',dir),csv(report.rows))
  console.log(report.passed+'/'+report.total,fileURLToPath(dir))
  if(records.some(r=>r.status==='host-error'))process.exitCode=1
 }finally{await browser.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
