// Run on the Linux CI runner with the same host and routes as local evaluation.
// No model or agent endpoint. Screenshots are for review, not scoring.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {localAssets} from './evaluate.mjs'
// Without a suite argument the local command still runs every check.
const suite=process.argv[2]??'all'
assert.ok(['all','lighting','controls','assembly','frames'].includes(suite),'Unknown browser suite')
const run=name=>suite==='all'||suite===name
const dir='.local/practice-views/'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 page.setDefaultTimeout(120000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{
  const message=m.text()
  if(m.type()==='error'||message.includes('Using fallback'))errors.push(message.slice(0,750))
 })
 const requests=[]
 page.on('request',r=>requests.push(new URL(r.url()).pathname))
 await page.route('**/*',localAssets())
 const open=async (id,look='')=>{
  const start=Date.now()
  requests.length=0
  await page.goto('http://robo-panda.localhost/workshop/index.html?lang=en&ids='+id+look)
  await page.locator('#field canvas').waitFor()
  console.log('Controls visible',id,Date.now()-start,'ms')
  await page.waitForLoadState('networkidle')
  const parts=requests.filter(p=>/\/start-[0-9a-f]+-\d+\.bin$/.test(p))
  assert.equal(parts.length,5,requests.join(', '))
  assert.equal(new Set(parts).size,5)
  assert(!requests.some(p=>/\.(step|zip|blend)$/.test(p)||p.endsWith('/sources.json')))
  const priority=await page.evaluate(()=>{
   const res=performance.getEntriesByType('resource')
   const boot=res.filter(r=>/start-[0-9a-f]+-\d+\.bin$/.test(r.name))
   const assets=res.filter(r=>r.name.includes('/workshop/textures/'))
   return {bytes:boot.reduce((n,r)=>n+r.encodedBodySize,0),first:Math.min(...assets.map(r=>r.startTime)),complete:Math.max(...boot.map(r=>r.responseEnd))}
  })
  console.log('Startup before detail',id,priority)
  assert(priority.bytes<2800000&&priority.first>=priority.complete-1)
  assert(!requests.some(p=>p.endsWith('/start-v1.gz')||p.includes('/unitree_')))
  assert(!requests.some(p=>p.endsWith('/sim.html')||p.endsWith('.jpg')))
  assert(requests.some(p=>p.endsWith('.webp')))
  assert.equal(requests.filter(p=>p.endsWith('/assembly-v1.gz')).length,id==='gpu-insert'?1:0)
  const size=await page.evaluate(()=>performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0))
  console.log('Initial resources',id,size,'bytes')
 }
 const shot=async name=>{await page.screenshot({path:dir+name+'.jpg',quality:91});console.log('Captured',name)}
 const labels=async()=>{
  const bad=await page.locator('#field .switch button,#equipment select').evaluateAll(nodes=>
   nodes.filter(node=>{
    const rect=node.getBoundingClientRect()
    return node.scrollWidth>node.clientWidth+1||rect.left<0||rect.right>innerWidth+1
   }).map(node=>node.textContent))
  assert.deepEqual(bad,[])
 }
 if(run('lighting')){
  // Keep the same viewport, task, rig and initial camera for lighting review.
  // Keep these screenshots out of the agent's observation and the score.
  await open('pour','&look=classic')
  await page.locator('#pourState').filter({hasText:'Pitcher on the table'}).waitFor()
  await shot('pour-classic')
  await open('pour')
  await page.locator('#pourState').filter({hasText:'Pitcher on the table'}).waitFor()
  assert.deepEqual(await page.locator('.hc-jogs button:disabled,.hc-grip button:disabled,.hands input:disabled').allTextContents(),[])
  await shot('full')
  await labels()
  await page.setViewportSize({width:390,height:844})
  await labels()
  await shot('mobile')
 }
 await page.setViewportSize({width:1152,height:760})
 for(const file of ['tasks.html','src/site.js']){
  await page.route(url=>url.pathname==='/'+file,r=>r.fulfill({path:file}))
 }
 await page.route(url=>url.pathname==='/workshop/',r=>r.fulfill({path:'workshop/index.html'}))
 if(run('controls')){
  // Only this catalog test serves editorial images. Keep the blind runner's
  // asset allowlist and task isolation unchanged.
  await page.route(/^http:\/\/robo-panda\.localhost\/media\/tasks\/[a-z0-9-]+\.webp$/,r=>
   r.fulfill({path:new URL(r.request().url()).pathname.slice(1),contentType:'image/webp'}))
  await page.goto('http://robo-panda.localhost/tasks.html?lang=en')
  await page.locator('#cards article').first().waitFor()
  const group=page.locator('#group')
  for(const [set,n] of [['',28],['archive',87],['challenge',8]]){
   await group.selectOption(set)
   assert.equal(await page.locator('#cards article').count(),n)
  }
  await page.goto('http://robo-panda.localhost/workshop/index.html?lang=en&ids=recall&blind=1')
  const hide=page.getByRole('button',{name:'Hide digits'})
  await hide.click()
  assert(await hide.isDisabled())
  assert.equal(await page.locator('#metrics,.tips').count(),0)
  await page.locator('#retry').click()
  await hide.waitFor()
  assert(await hide.isEnabled())
  await page.goto('http://robo-panda.localhost/tasks.html?lang=en&skill=fluid')
  const hardware=page.locator('#hardware select')
  await hardware.nth(0).selectOption('ur5e')
  await hardware.nth(1).selectOption('dex3')
  const water=page.locator('#cards article').filter({hasText:'Fill the glass about halfway.'})
  const picture=water.locator('img')
  await picture.scrollIntoViewIfNeeded()
  await picture.evaluate(img=>img.decode())
  await water.locator('.still').click()
  assert.match(await page.locator('#rule').innerText(),/Fill the glass about halfway/)
  for(const link of await page.locator('dialog a').all()){
   const params=new URL(await link.evaluate(a=>a.href)).searchParams
   assert.equal(params.get('robot'),'ur5e');assert.equal(params.get('hand'),'dex3')
  }
  await page.locator('#closePreview').click()
  for(const link of await water.locator('a').all()){
   const query=new URL(await link.evaluate(a=>a.href)).searchParams
   assert.equal(query.get('robot'),'ur5e');assert.equal(query.get('hand'),'dex3')
  }
  await water.locator('h2 a').click()
  await page.locator('#field canvas').waitFor()
  assert.match(await page.locator('#panel').innerText(),/Fill the glass about halfway/)
  assert.equal(await page.locator('#metrics,#demo,.tips,#volumeScale').count(),0)
  assert.equal(await page.locator('.hc-pose').count(),1)
  assert.equal(await page.locator('.hc-pose button:disabled').count(),0)
  await shot('blind-dex3')
  const reset=page.getByRole('button',{name:'Reset',exact:true})
  const taskURL=page.url()
  await page.getByRole('button',{name:'Right',exact:true}).click()
  await reset.click()
  await page.locator('#field canvas').waitFor()
  assert.equal(page.url(),taskURL)
  assert.equal(await page.locator('.hc-arm button').first().getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('.hc-pose').count(),1)
  assert.equal(await page.locator('#metrics,#demo,.tips').count(),0)
  await page.locator('#submit').click()
  await page.locator('#rows tr').first().waitFor()
  assert.equal(await page.locator('#rows tr td:nth-child(7)').innerText(),'1')
  assert.equal(await page.locator('#retry').isVisible(),false)
  console.log('PASS blind Reset keeps the selected hardware and records a single reset')
  await page.goto('http://robo-panda.localhost/workshop/service/desktop.html?mode=pour&lang=zh')
  await page.locator('#field canvas').waitFor()
  assert.equal(await page.locator('#task option').count(),6)
  assert.deepEqual(await page.locator('#equipment select').evaluateAll(nodes=>nodes.map(n=>n.value)),['ur5e','dex3'])
  assert.equal(await page.locator('#metrics,#demo,.tips').count(),0)
  await page.getByRole('button',{name:'重置',exact:true}).click()
  await page.locator('#field canvas').waitFor()
  assert.deepEqual(await page.locator('#equipment select').evaluateAll(nodes=>nodes.map(n=>n.value)),['ur5e','dex3'])
  await page.locator('#mode').click()
  await page.locator('#pourState').filter({hasText:'水壶在桌上'}).waitFor()
  await shot('pour-set')
 }
 if(run('assembly')){
  await open('gpu-insert')
  await labels()
  // Switch the view via normal DOM click handlers. Avoid waiting for
  // several expensive SwiftShader frames for each camera-only transition.
  const activate=locator=>locator.evaluate(b=>{if(b.disabled)throw Error('Inactive '+b.textContent);b.click()})
  await activate(page.locator('#field .switch button').nth(2))
  const wrist=page.locator('.wrist-toggle')
  const inset=page.locator('.wrist-frame:visible')
  assert.equal(await inset.count(),0)
  await activate(wrist)
  await inset.waitFor()
  assert.match(await inset.innerText(),/Left/)
  await shot('wrist')
  await activate(inset.locator('.wrist-angle'))
  await activate(inset.locator('.wrist-size'))
  await page.locator('#field.wrist-full').waitFor()
  await shot('wrist-angled')
  await activate(wrist)
  await inset.waitFor({state:'hidden'})
  await labels()
  const jogs=page.locator('.hc-jogs button')
  await jogs.nth(4).click()
  await jogs.nth(4).click()
  await page.locator('.motion-note[data-level="blocked"]').filter({hasText:'Z+'}).waitFor()
  await shot('card-stop')
  await jogs.nth(5).click()
  await page.waitForFunction(()=>{
   const height=document.querySelector('.hc-height')?.textContent.match(/Actual ([0-9.]+)/)
   return height&&Number(height[1])>132&&document.querySelector('.motion-note').hidden
  })
  await shot('card-raised')
  await page.locator('#submit').click()
  const report=page.locator('#rows tr').first()
  await report.waitFor()
  const result=JSON.parse(await report.getAttribute('data-sensors'))
  assert.equal(result.reason,'no-grip')
  assert(result.stops>=1&&!result.fault)
  console.log('PASS two downward jogs, retreat and incomplete report')
  await open('vise-clamp')
  await labels()
  await shot('workcell')
 }
 if(run('frames')){
  // Render by physics time. Software WebGL on a shared runner can take
  // seconds per frame, which makes wall-clock screenshots nondeterministic.
  await page.route('**/sample.html',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'}))
  await page.goto('http://robo-panda.localhost/workshop/sample.html')
  await page.setViewportSize({width:1152,height:812})
  await page.evaluate(async()=>{
   const {ready}=await import('./runtime.mjs')
   const {openTask}=await import('./controls.mjs')
   const {view}=await import('./view.mjs')
   const {example}=await import('./demo.mjs')
   const {jobs}=await import('./industry.mjs')
   const {tasks}=await import('./tasks.mjs')
   const {materialsReady}=await import('./surfaces.mjs')
   const rt=await ready(),canvas=document.querySelector('canvas')
   let s,vis,go
   window.start=async id=>{
    vis?.dispose();s?.dispose()
    const task=tasks.find(t=>t.id===id)||{id,source:'station',family:jobs[id]?.family||'gpu'}
    const state=openTask(task,rt)
    s=state.s;vis=view(rt.T,canvas,s,state.skin)
    if(s.id==='pour'||s.id==='seal')go=example(s)
    await materialsReady()
    vis.render()
   }
   window.sampleHand=async hand=>{
    vis.dispose();s.dispose()
    const {prepareScene}=await import('./robots.mjs')
    const {trial}=await import('./specimen.mjs')
    const task=trial((a,b)=>b)
    const runtime=await prepareScene(Promise.resolve(rt),task,{robot:'panda',hand})
    const state=openTask(task,runtime)
    s=state.s;vis=view(rt.T,canvas,s,state.skin)
    state.c.jog(2,-.11);s.step(800)
    state.c.grip(1);s.step(350);state.c.jog(2,.07);s.step(600)
    if(!s.frame.held||s.frame.lift<.04)throw Error('Missed grasp '+hand)
    await materialsReady()
   }
   window.capture=(time,cam)=>{
    while(s.time<time&&!go())s.step(5)
    vis.camera(cam);vis.render()
    return {jpg:canvas.toDataURL('image/jpeg',.94).split(',')[1],ml:s.volume,score:s.score,time:s.time}
   }
   await window.start('pour')
  })
  const snap=async(name,time=0,cam=0)=>{
   const {jpg,...values}=await page.evaluate(([time,cam])=>window.capture(time,cam),[time,cam])
   await writeFile(dir+name+'.jpg',Buffer.from(jpg,'base64'))
   console.log('Captured',name,values)
   return values
  }
  assert.ok((await snap('pour',8.8)).ml>40)
  assert.equal((await snap('finish',16)).score,100)
  await snap('side',0,2)
  for(const [id,name] of [['measure','lab'],['gpu-insert','repair'],['vise-clamp','vise'],['valve-turn','valve'],['spring-test','spring'],['seal','seal-lifted']]){
   await page.evaluate(id=>window.start(id),id)
   await page.waitForLoadState('networkidle')
   await snap(name)
   if(id==='seal'){
    await snap('seal',1.5)
    await snap('seal-side',1.5,2)
    await snap('seal-top',1.5,1)
   }
  }
  for(const hand of ['dex3','dex5']){
   await page.evaluate(hand=>window.sampleHand(hand),hand)
   await snap(hand)
  }
  requests.length=0
  await page.goto('http://robo-panda.localhost/workshop/index.html?lang=en&v=practice-5.1&ids=lift')
  await page.frameLocator('iframe').locator('.hc-jogs').first().waitFor()
  assert(requests.some(p=>p.endsWith('/shell-v1.gz')))
  assert(!requests.some(p=>p.endsWith('/sim.html')))
  console.log('PASS compact core practice frame')
 }
 assert.deepEqual(errors,[])
 console.log('PASS browser suite',suite)
}finally{
 for(const error of errors)console.error(error)
 await browser.close()
}
