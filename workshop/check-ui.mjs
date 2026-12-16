// DOM-independent checks. The real Three geometry and transforms run here.
// No graphics context, Chrome instance or agent endpoint required.
import {strict as assert} from 'node:assert'
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {read,archive,root,simulator} from '../tools/runtime.mjs'
import {pool,localAssets,selectTasks} from './evaluate.mjs'
import {summary} from './library.mjs'
import {register} from './robots.mjs'
import {rigs,loadAssets} from '../robots/node.mjs'
import {trial} from './specimen.mjs'
import {openTask} from './controls.mjs'
import {adapt} from './surround.mjs'
import {view} from './view.mjs'

const list=selectTasks({lang:'en',pool:'station'})
assert.deepEqual(list.map(t=>t.id),['gpu-insert','gpu-remove','cafe-pair','cafe-offset'])
assert.equal(selectTasks({lang:'zh',skill:'fit',room:'bench'}).filter(t=>t.family==='gpu').length,2)
let busy=0,peak=0
const rows=await pool(list,2,async(t,w,i)=>{
 peak=Math.max(peak,++busy)
 await new Promise(resolve=>setTimeout(resolve,i?2:15))
 busy--
 return {status:'submitted',score:i%2?0:100,test:t.id}
})
assert.equal(peak,2)
assert.deepEqual(rows.map(r=>r.test),list.map(t=>t.id))
assert.equal(summary(list,rows).passed,2)
const route=localAssets()
const get=url=>route({request:()=>({url:()=>url}),fulfill:r=>r.body,abort:()=>null})
const asset=path=>get('http://robo-panda.localhost/'+path)
assert.strictEqual(await asset('sim.html'),await asset('sim.html'))
for(const path of ['workshop/index.html','workshop/hand.css','extra/models/bus.glb.gz','workshop/service/counter.mjs'])assert((await asset(path)).length>50)
assert.equal(await asset('.local/mujoco.mjs'),null)
assert.equal(await get('https://example.com/sim.html'),null)
console.log('PASS local asset cache, two-worker scheduling, ordering, reports')

function compile(code){
 const result=spawnSync(process.execPath,['--check','--input-type=module'],{input:code,encoding:'utf8'})
 assert.equal(result.status,0,result.stderr?.slice(0,480))
}
const adapter=read('workshop/scene.html').split('<script type="module">')[1].split('</script>')[0]
compile(adapter)
const injection=adapter.split(".replace('main().catch(failed)',()=>\x60")[1].split('\x60);')[0]
const entry=read('sim.html').split('<script type="module">')[1].split('</script>')[0]
assert(entry.includes('main().catch(failed)')&&injection.includes('host.hand.mount'))
const patch=adapter.slice(adapter.indexOf('const entry=adapt('),adapter.indexOf("if(!entry.includes("))
const patched=new Function('adapt','node',patch+';return entry')(adapt,{textContent:entry})
assert(patched.includes('await host.prepare(mj,')&&patched.includes('host.drawRobot(T,m,scene,parts)'))
compile(patched.replace('main().catch(failed)',()=>injection))
console.log('PASS embedded practice adapter and simulator syntax')

const three=new URL('.local/practice-three.mjs',root)
writeFileSync(three,archive().files.three)
const lib=await import(three)
let meshes=0
class Renderer{
 shadowMap={}
 setSize(){} setPixelRatio(){} dispose(){} setRenderTarget(){}
 getDrawingBufferSize(v){return v.set(900,640)}
 render(scene,camera){
  camera.updateMatrixWorld();scene.updateMatrixWorld()
  assert(camera.matrixWorld.elements.every(Number.isFinite))
  scene.traverse(o=>{
   if(!o.isMesh)return
   meshes++
   assert(o.matrixWorld.elements.every(Number.isFinite))
   assert(o.geometry.attributes.position?.count>0)
   if(!o.geometry.index&&o.geometry.attributes.normal)assert(o.geometry.attributes.normal.array.every(Number.isFinite))
   if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite))
  })
 }
}
const T={...lib,WebGLRenderer:Renderer,PMREMGenerator:class{
 fromScene(){return {texture:new T.Texture(),dispose(){}}}
 dispose(){}
}}
const sim=await simulator()
loadAssets(sim.mj)
const motions=selectTasks({lang:'en',pool:'motion'}).filter(t=>!t.variant)
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
Object.assign(globalThis,{
 document:{createElement:()=>({getContext:()=>brush})},
 ResizeObserver:class{observe(){}disconnect(){}},location:{search:'?agent=1'},devicePixelRatio:2
})
try{
 for(const t of [...list.slice(0,1),list[2],trial((a,b)=>b),...motions]){
  const key=({'gpu-insert':'ur5e-allegro','grasp-check':'panda-leap','cafe-pair':'ur5e-leap',wipe:'panda-allegro-tool'})[t.id]
  const {s,c,skin}=openTask(t,{mj:sim.mj,modelSource:key?register(key,rigs[key]):read('src/panda.xml.in')})
  let vis
  try{
   const canvas={clientWidth:900,clientHeight:640}
   vis=view(T,canvas,s,skin)
   const count=meshes
   for(let i=0;i<4;i++){
    vis.camera(i);vis.render()
    assert(vis.delta(3,-4).every(Number.isFinite))
    if(i===1)assert(Math.abs(vis.delta(3,0)[0])<1e-10)
   }
   assert(meshes>count)
   assert(c.bounds(2)&&[0,1,2,3,4,5,6].every(j=>Number.isFinite(c.read(c.active,j))))
   if(t.id==='pour'){
    assert(!c.bounds(6));assert.equal(c.jog(5,-2),-85*Math.PI/180)
    c.stop();assert(Math.abs(c.read(0,5))<.001)
   }
   console.log('PASS geometry and cameras',t.id)
  }finally{vis?.dispose();s.dispose()}
 }
}finally{sim.dispose()}
