// Run on the Linux CI runner with the same host and routes as local evaluation.
// No model or agent endpoint. Screenshots are for review, not scoring.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {localAssets} from './evaluate.mjs'
const dir='.local/practice-views/'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 page.setDefaultTimeout(90000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{
  const message=m.text()
  if(m.type()==='error'||message.includes('Using fallback'))errors.push(message.slice(0,750))
 })
 await page.route('**/*',localAssets())
 const open=async id=>{
  await page.goto('http://robo-panda.localhost/workshop/index.html?lang=en&ids='+id)
  await page.locator('#field canvas').waitFor()
  await page.waitForLoadState('networkidle')
 }
 const shot=name=>page.screenshot({path:dir+name+'.jpg',quality:91})
 const labels=async()=>{
  const bad=await page.locator('#field .switch button,#equipment select').evaluateAll(nodes=>
   nodes.filter(node=>{
    const rect=node.getBoundingClientRect()
    return node.scrollWidth>node.clientWidth+1||rect.left<0||rect.right>innerWidth+1
   }).map(node=>node.textContent))
  assert.deepEqual(bad,[])
 }
 await open('pour')
 await page.locator('#pourState').filter({hasText:/0.0 mL/}).waitFor()
 await shot('full')
 await labels()
 await page.setViewportSize({width:390,height:844})
 await labels()
 await shot('mobile')
 await page.setViewportSize({width:1440,height:850})
 await page.click('#demo')
 await page.waitForFunction(()=>Number(document.querySelector('#metrics p').innerText.match(/[\d.]+/)[0])>=42)
 await shot('pour')
 await page.waitForFunction(()=>document.querySelector('#dragTip')?.innerText.includes('complete'))
 await shot('finish')
 await page.getByRole('button',{name:'Side',exact:true}).click()
 await shot('side')
 assert.match(await page.locator('#metrics').innerText,/100 \/ 100/)
 await open('measure')
 await shot('lab')
 await open('gpu-insert')
 await shot('repair')
 assert.deepEqual(errors,[])
 console.log('PASS English labels, fluid demo, kitchen, laboratory and repair desk')
}finally{
 for(const error of errors)console.error(error)
 await browser.close()
}
