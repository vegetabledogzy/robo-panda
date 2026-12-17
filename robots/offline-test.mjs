import {base64} from '../workshop/runtime.mjs'
import {simulator,read} from '../tools/runtime.mjs'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const pouring=process.argv.includes('--pour')
const html=readFileSync('.local/counter-serve/'+(pouring?'robo-panda-pour.html':'robo-panda-dev.html'),'utf8')
assert.equal(html.includes('data-pouring="1"'),pouring)
assert(!html.includes('<script src=')&&!html.includes('rel="preload"'))
assert(Buffer.from(html.match(/id="pack" type="application\/octet-stream">([^<]+)/)[1],'base64').equals(readFileSync('workshop/start-v1.gz')))
assert.equal([...html.matchAll(/id="asset-[^"]+\.webp"/g)].length,36)
const code=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1])
const {imports}=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1])
const entry=html.match(/<script type="module">import "(.*?)"/)[1]
for(const lang of ['zh','en']){
 const nodes={},labels=[],gear=[]
 for(const [,id,textContent] of html.matchAll(/id="(robot-[\w-]+)">([^<]+)<\/script>/g))nodes[id]={textContent}
 nodes.equipment={append(o){gear.push(o)}}
 const document={documentElement:{dataset:{pouring:pouring?'1':'0'}},getElementById:id=>nodes[id]??={add(){},querySelector(){},querySelectorAll:()=>[]},
  createElement:()=>({childElementCount:1,add(){},setAttribute(){},append(o){labels.push(o.value)}})}
 const context=vm.createContext({Blob,Response,DecompressionStream,atob,URL,URLSearchParams,location:{search:'?lang='+lang},document,Option:class{constructor(text,value){this.value=value}},console})
 for(const js of code)vm.runInContext(js,context)
 const modules={}
 for(const [id,path] of Object.entries(imports)){
  const source=Buffer.from(path.split(',')[1],'base64').toString('utf8')
  const script=new vm.SourceTextModule(source,{context,identifier:id})
  modules[id]=script
 }
 let tried=false
 modules['panda/workshop/runtime.mjs']=new vm.SyntheticModule(['ready','base64'],function(){this.setExport('base64',base64);this.setExport('ready',()=>{tried=true;return new Promise(()=>{})})},{context})
 await modules[entry].link(id=>modules[id])
 await modules[entry].evaluate()
 assert.equal(labels.length,pouring?6:50);assert.equal(new Set(labels).size,labels.length)
 assert.equal(nodes.task.value,pouring?'pour':'grasp-check')
 assert.deepEqual(gear.map(x=>x.value),pouring?['ur5e','dex3']:['panda','leap']);assert(tried)
 if(pouring){
  assert(!nodes.mode.hidden)
  const before=nodes.mode.textContent
  nodes.mode.onclick()
  assert.notEqual(nodes.mode.textContent,before)
 }
 const sim=await simulator()
 try{
  const {prepareRig,prepareScene}=modules['panda/workshop/robots.mjs'].namespace
  const tasks=modules['panda/workshop/tasks.mjs'].namespace.tasks
  const pour=tasks.find(t=>t.id==='pour')
  const cfg={robot:'ur5e',hand:'dex3'}
  const runtime=await prepareScene(Promise.resolve({mj:sim.mj,modelSource:read('src/panda.xml.in')}),{...pour,source:'motion'},cfg)
  const run=modules['panda/workshop/controls.mjs'].namespace.openTask(pour,runtime)
  try{
   assert.equal(run.s.rig.id,'ur5e-dex3')
   for(const arm of [0,1]){
    run.c.select(arm)
    assert(run.c.enabled()&&run.s.rig.released(arm))
   }
   assert(!run.s.lifted&&!run.s.contact)
  }finally{run.s.dispose()}
  const wipe=tasks.find(t=>t.id==='wipe')
  const tool=await prepareScene(Promise.resolve({mj:sim.mj,modelSource:read('src/panda.xml.in')}),wipe,cfg)
  assert(tool.modelSource.includes('model="ur5e-dex3-tool"'))
  const modelSource=await prepareRig(sim.mj,read('src/panda.xml.in'),lang==='zh'?{robot:'panda',hand:'leap'}:{robot:'ur5e',hand:'allegro'})
  const t=modules['panda/workshop/specimen.mjs'].namespace.trial((a,b)=>b)
  const {s,c}=modules['panda/workshop/controls.mjs'].namespace.openTask(t,{mj:sim.mj,modelSource})
  try{assert(c.dex&&c.enabled());c.digit(1,.25);s.step(80);assert(c.axes().length===16&&!s.passed)}finally{s.dispose()}
 }finally{sim.dispose()}
 console.log('PASS offline module links & startup menu',lang,labels.length,document.title)
}

