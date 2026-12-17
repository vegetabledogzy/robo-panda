import {sample,blindURL,blindList,protocol,handoff,objective} from './blind.mjs'
import {framePacket} from './evaluate.mjs'
import {spillLimit} from './volume.mjs'
import {example} from './demo.mjs'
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
import {unpack,assemblyGeometry,wood,benchFinish} from './surfaces.mjs'
import {gunzipSync} from 'node:zlib'
import {daylight,windowLight,glassLight,softReceiver,lightRig,sleeve} from './daylight.mjs'
import {view} from './view.mjs'
import {wristCamera,wristLayout} from './wrist.mjs'

const catalogRows=selectTasks({lang:'en',set:'all'})
assert.equal(catalogRows.length,115)
const query=url=>new URL(url).searchParams
const equipment={robot:'ur5e',hand:'dex3'}
const waterRows=catalogRows.filter(t=>t.family==='pour')
assert.equal(waterRows.length,6)
const hardwareLink=query(blindURL(waterRows,'zh',equipment))
assert.deepEqual(blindList(catalogRows,hardwareLink),waterRows)
for(const [field,value] of Object.entries(equipment))assert.equal(hardwareLink.get(field),value)
const shuffled=blindList(catalogRows,query(blindURL('all','en')))
assert.equal(new Set(shuffled).size,28)
assert.deepEqual(new Set(shuffled.map(t=>t.id)),new Set(selectTasks({}).map(t=>t.id)))
assert.equal(selectTasks({lang:'en',count:'4',set:'field'}).length,4)
assert.equal(selectTasks({lang:'en',set:'all'}).length,115)
assert.throws(()=>sample(catalogRows,116))
assert.equal(blindList(catalogRows,new URLSearchParams('count=all')).length,107)
assert.equal(blindList(catalogRows,query(blindURL(29,'zh'))).length,0)
assert.equal(selectTasks({set:'archive'}).length,87)
assert.deepEqual(selectTasks({ids:'obj-juice'}).map(t=>t.id),['obj-juice'])
assert.deepEqual(blindList(catalogRows,query(blindURL(shuffled,'zh'))),shuffled)
assert.deepEqual(blindList(catalogRows,new URLSearchParams('pack=invalid')),[])
assert.deepEqual(blindList(catalogRows,new URLSearchParams('count=0')),[])
assert.deepEqual(blindList(catalogRows,new URLSearchParams('protocol=bad')),[])
for(const t of catalogRows){
 const url=blindURL([t],'en')
 assert.equal(query(url).get('protocol'),protocol)
 assert.equal(blindList(catalogRows,query(url))[0],t)
 assert.ok(objective(t,(a,b)=>b))
 if(t.family==='pour'){
  assert.equal(objective(t,(a,b)=>b),t.goal[1])
  assert(!t.rule.includes('±')&&!t.rule.includes('Spill'))
 }
}
assert(!/pour|seal|tip|roll|ids=/i.test(handoff(blindURL(selectTasks({lang:'en',ids:'pour,seal'}),'en'),true)))
assert.deepEqual(Object.keys(framePacket('abc',0,Buffer.from('PNG'))),['session','frame','width','height','png'])
console.log('PASS blind handoffs across all tasks, water bands and frame allowlist')
const list=selectTasks({lang:'en',pool:'station'})
assert.deepEqual(list.map(t=>t.id),['vise-clamp','valve-turn','spring-test','gpu-insert','gpu-remove','cafe-pair','cafe-offset'])
assert.equal(selectTasks({lang:'zh',set:'all',skill:'fit',room:'bench'}).filter(t=>t.family==='gpu').length,2)
let busy=0,peak=0
const rows=await pool(list,2,async(t,w,i)=>{
 peak=Math.max(peak,++busy)
 await new Promise(resolve=>setTimeout(resolve,i?2:15))
 busy--
 return {status:'submitted',score:i%2?0:100,test:t.id}
})
assert.equal(peak,2)
assert.deepEqual(rows.map(r=>r.test),list.map(t=>t.id))
assert.equal(summary(list,rows).passed,4)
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
assert(patched.includes('const pack=host.pack;')&&patched.includes('wasmBinary:pack.wasm'))
assert(patched.includes('await host.prepare(mj,')&&patched.includes('host.drawRobot(T,m,scene,parts)'))
compile(patched.replace('main().catch(failed)',()=>injection))
console.log('PASS embedded practice adapter and simulator syntax')

const origins=JSON.parse(read('workshop/textures/sources.json')).assets
const {readdirSync}=await import('node:fs')
assert.deepEqual(origins.flatMap(a=>a.files).sort(),readdirSync(new URL('workshop/textures/',root)).filter(n=>/\.(webp|gz|jpg)$/.test(n)).sort())
for(const a of origins){
 if(a.origin==='third-party'){
  assert.equal(a.license,'CC0-1.0')
  assert.match(a.source,/^https:\/\/polyhaven\.com\/a\//)
 }else{
  assert.equal(a.author,'robo-panda')
  assert(read('workshop/fabrication/assembly.py').includes('part("card")'))
 }
}
console.log('PASS provenance for all',origins.flatMap(a=>a.files).length,'workshop texture files')
const three=new URL('.local/practice-three.mjs',root)
writeFileSync(three,archive().files.three)
const lib=await import(three)
{
 const bytes=await asset('workshop/textures/assembly-v1.gz')
 assert(bytes.byteLength<256*1024)
 const buf=gunzipSync(bytes)
 const {meshes,material}=assemblyGeometry(lib,buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 for(const [name,bounds] of Object.entries({
  card:[-84,-14,-10,84,14,108],tray:[-46,-32,0,46,32,23],dock:[-121,-76,0,121,76,12],socket:[-58,-14,12,58,14,28]
 })){
  const geo=meshes[name]
  const {position:p,color,normal,uv}=geo.attributes
  geo.computeBoundingBox()
  assert([...geo.boundingBox.min.toArray(),...geo.boundingBox.max.toArray()].every((x,i)=>Math.abs(x*1000-bounds[i])<.06))
  assert(geo.index.array.every(i=>i<p.count))
  assert(uv.array.every(x=>x>0&&x<=1))
  assert(normal.array.every(Number.isFinite))
  assert(color.array.some(x=>x<.87)&&color.array.every(x=>x>0&&x<=1))
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000
   if(name==='card'&&z>74.001)assert(Math.abs(x)<=32.01&&Math.abs(y)<=12.01)
   if(name==='socket'&&z>18.001&&Math.abs(x)<51.99&&Math.abs(x+23)>1.501)
    assert(Math.abs(y)>=3.699,'part intrudes into insertion channel')
  }
  geo.dispose()
 }
 material.map.dispose();material.dispose()
 console.log('PASS machined assembly, grip and slot dimensions, palette and ambient occlusion')
}
for(const name of ['board','mug','saucer','meter','journal','book','spoon','wrench','driver','ratchet','spanner','viseFrame','viseJaw','viseBar','viseBoss']){
 const bytes=gunzipSync(await asset('workshop/textures/'+name+'.mesh.gz'))
 const geo=unpack(lib,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite))
 assert(geo.index.array.every(i=>i<geo.attributes.position.count))
 geo.computeBoundingBox()
 if(name==='board'){
  assert(geo.boundingBox.max.z>.052&&geo.boundingBox.max.z<.054)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++)if(pos.getZ(i)>.0122&&Math.abs(pos.getX(i)-.12)<.089)
   assert(Math.abs(pos.getY(i)-.1)>=.020,'connector obstructed by a board component')
 }else if(name.startsWith('vise'))assert(geo.boundingBox.max.z-geo.boundingBox.min.z>.003&&geo.boundingBox.max.z<.5)
 else assert(Math.abs(geo.boundingBox.min.z)<1e-6&&Math.abs(geo.boundingBox.max.z-1)<1e-6)
 geo.dispose()
}
for(const key of ['board','tea','binder','meter','spoon','oak','bench','vise','driver','wrench','spanner','ratchet']){
 for(const slot of ['arm','nor_gl',['oak','bench'].includes(key)?'Diffuse':'diff']){
  const data=await asset('workshop/textures/'+key+'_'+slot+'.jpg')
  assert.equal(data.readUInt16BE(0),0xffd8)
  const webp=await asset('workshop/textures/'+key+'_'+slot+'.webp')
  assert.equal(webp.toString('ascii',8,12),'WEBP')
 }
}
console.log('PASS 15 meshes and 36 material maps')
let meshes=0,world
class Renderer{
 shadowMap={}
 setSize(){} setPixelRatio(){} dispose(){} setRenderTarget(){}
 getPixelRatio(){return 1}
 setViewport(){} setScissorTest(){} setScissor(){}
 getDrawingBufferSize(v){return v.set(900,640)}
 render(scene,camera){
  world=scene;camera.updateMatrixWorld();scene.updateMatrixWorld()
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
// Lighting changes are opt-in by context. Agent renders and blind sessions
// always keep the baseline, even with an explicit look in the URL.
{
 assert.ok(daylight(false,'?ids=pour'))
 for(const [blind,search] of [[true,''],[true,'?look=daylight'],[false,'?agent=1'],[false,'?look=classic']]){
  assert.equal(daylight(blind,search),false)
 }
 const room=new T.Scene()
 windowLight(T,room)
 assert.equal(room.children.length,6)
 assert.equal(glassLight().match(/panel\(r,/g).length,room.children.length)
 const key=new T.DirectionalLight(),rim=new T.DirectionalLight(),renderer={}
 key.castShadow=true
 room.add(key,rim)
 lightRig(T,room,renderer)
 assert.ok(key.color.r>key.color.b&&rim.color.b>rim.color.r)
 assert.ok(renderer.toneMappingExposure>0)
 // This test has no image decoder. The first frame must already have an
 // albedo texture and the same map bindings as the high-resolution scan.
 const keys=new Set()
 for(const mode of ['classic','practice','bench']){
  const m=new T.MeshStandardMaterial(),oak=mode!=='bench'
  if(oak)wood(T,m,mode==='practice')
  else benchFinish(T,m)
  if(mode==='practice')softReceiver(T,m,true)
  keys.add(m.customProgramCacheKey())
  assert.ok(m.map.isDataTexture&&m.normalMap&&m.roughnessMap===m.metalnessMap)
  const {width,height,data}=m.map.image
  assert.equal(width,oak?64:32);assert.equal(height,width)
  assert.ok(m.map.flipY&&m.map.encoding===T.sRGBEncoding)
  assert.deepEqual(m.map.repeat.toArray(),oak?[.77,1.17]:[1,1])
  const reds=data.filter((_,i)=>i%4===0)
  assert.ok(new Set(reds).size>4)
  if(oak){
   const red=reds.reduce((a,b)=>a+b,0)/reds.length
   assert.ok(red>30&&red<95&&reds.every((r,i)=>r>data[4*i+2]))
  }
  const shader={fragmentShader:T.ShaderLib.standard.fragmentShader}
  m.onBeforeCompile(shader,renderer)
  assert.ok(shader.fragmentShader.includes('reflectedLight.directSpecular *='))
  assert.equal((shader.fragmentShader.match(/diffuseColor.rgb = diffuseColor.rgb/g)||[]).length,oak?1:0)
  let disposed=0
  for(const map of [m.map,m.normalMap,m.roughnessMap])map.addEventListener('dispose',()=>disposed++)
  m.dispose();assert.equal(disposed,3)
 }
 assert.equal(keys.size,3)
 console.log('PASS first-frame worktop maps, independent lighting, specular limits and disposal')
 const cap=sleeve(T,.100,.036,.006,.0024)
 cap.computeBoundingBox()
 const extents=cap.boundingBox.getSize(new T.Vector3())
 assert.ok(extents.distanceTo(new T.Vector3(.100,.036,.006))<1e-7)
 cap.dispose()
 const original=T.ShaderChunk.shadowmap_pars_fragment
 for(const oak of [false,true]){
  const material=new T.MeshStandardMaterial()
  const shader={fragmentShader:'#include <map_fragment>\n#include <shadowmap_pars_fragment>'}
  softReceiver(T,material,oak)
  material.onBeforeCompile(shader,renderer)
  assert.ok(shader.fragmentShader.includes('blockers'))
  assert.equal(shader.fragmentShader.includes('diffuseColor.rgb = diffuseColor.rgb'),oak)
  assert.equal(T.ShaderChunk.shadowmap_pars_fragment,original)
  material.dispose()
 }
}
// Simulated wrist is driven exclusively by the measured pose. A stale
// controller goal cannot change the view. Check both drag axes after yaw.
for(const side of [0,1])for(const a of [0,.4,-1.1]){
 const c=Math.cos(a),k=Math.sin(a)
 const d={site_xpos:[.12,-.1,.15,.13,.08,.09],site_xmat:Array(18).fill(0)}
 d.site_xmat.splice(9*side,9,c,k,0,k,-c,0,0,0,-1)
 const eye=wristCamera(T),cam=eye.follow(d,side,216,160)
 const tip=new T.Vector3().fromArray(d.site_xpos,3*side)
 assert(Math.abs(cam.position.z-tip.z-.037)<1e-9)
 const xy=tip.clone().project(cam)
 assert(Math.hypot(xy.x,xy.y)<1e-8)
 for(const oblique of [false,true]){
  eye.follow(d,side,216,160,oblique)
  const [dx,dy]=eye.delta(7,-3),start=tip.clone().project(cam)
  const to=tip.clone().add(new T.Vector3(dx,dy,0)).project(cam)
  assert(Math.hypot((to.x-start.x)*108-7,(to.y-start.y)*80-3)<1e-6)
 }
}
for(const [w,h] of [[315,260],[390,330],[1090,810]]){
 const [l,r]=wristLayout(w,h,2,null)
 assert(l.x+l.w<r.x&&r.x+r.w<w&&l.y+l.h<h)
 assert.equal(wristLayout(w,h,1,0)[0].side,1)
}
console.log('PASS measured wrist position, yaw, drag, offset angle and dual layout')
const sim=await simulator()
loadAssets(sim.mj)
const motions=selectTasks({lang:'en',pool:'motion'}).filter(t=>!t.variant)
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
Object.assign(globalThis,{
 document:{createElement:()=>({getContext:()=>brush})},
 ResizeObserver:class{observe(){}disconnect(){}},location:{search:'?agent=1'},devicePixelRatio:2
})
try{
 for(const t of [...list.slice(0,4),list[5],trial((a,b)=>b),...motions,...catalogRows.filter(t=>t.source==='challenge')]){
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
   const before=s.d.qpos.slice()
   for(const paired of [0,1,2]){
    const inset=wristLayout(900,640,paired,null)
    vis.wrists(inset);vis.render()
    const rect=inset[0]
    assert(vis.dragAt(rect.x+20,640-rect.y-30)(3,2).every(Number.isFinite))
    vis.wrists([{...wristLayout(900,640,paired,1)[0],oblique:true}]);vis.render()
   }
   vis.wrists([]);vis.render()
   assert.deepEqual(s.d.qpos,before,'a camera changed the physics')
   assert(c.bounds(2)&&[0,1,2,3,4,5,6].every(j=>Number.isFinite(c.read(c.active,j))))
   if(['seal','ink','insert'].includes(t.id)){
    const ring=world.getObjectByName('tool-reticle')
    assert(ring.material.depthTest&&!ring.material.depthWrite&&!ring.castShadow)
    assert.equal(ring.geometry.type,'RingGeometry')
    if(t.id==='seal'){
     const nib=world.getObjectByName('seal-nib')
     const projection=()=>{
      vis.render()
      const end=nib.localToWorld(new T.Vector3(0,0,nib.geometry.parameters.height/2))
      assert(end.distanceTo(new T.Vector3(...s.nozzle.tip))<1e-8)
      assert(ring.visible&&Math.hypot(end.x-ring.position.x,end.y-ring.position.y)<1e-8)
      assert(ring.position.z>s.nozzle.top&&ring.position.z<s.nozzle.top+.0001)
      return ring.position.z
     }
     const z=projection()
     s.blind=true;vis.render();assert.equal(ring.visible,false);s.blind=false
     c.jog(2,-1);s.step(600)
     assert(s.nozzle.clearance>0&&s.nozzle.clearance<.003)
     for(let i=0;i<4;i++){vis.camera(i);assert.equal(projection(),z)}
     c.jog(0,.15);s.step(800);vis.render()
     assert(!ring.visible,'reticle floats beyond the plate')
     s.reset();assert.equal(projection(),z)
     console.log('PASS depth-tested plate projection, lift, edge and reset')
    }
   }
   if(t.id==='pour'){
    assert(c.bounds(6)&&c.bounds(4));assert.equal(c.jog(5,-2),-85*Math.PI/180)
    c.stop();assert(Math.abs(c.read(0,5))<.001)
    const surface=world.getObjectByName('jug-surface'),jet=world.getObjectByName('stream')
    const height=()=>{
     vis.render()
     const a=surface.geometry.attributes.position
     let lo=Infinity,hi=-Infinity
     for(let i=0;i<a.count;i++){
      const z=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(surface.matrixWorld).z
      lo=Math.min(lo,z);hi=Math.max(hi,z)
     }
     assert(hi-lo<.000001,'free surface must be horizontal')
     return hi
    }
    function lift(){
     const go=example(s)
     while(s.time<3.4){go();s.step(5)}
     assert(s.lifted)
    }
    lift()
    const full=height()
    s.command(.114,-.135,.24,35);s.step(500)
    const start=height();assert(jet.visible)
    for(let i=0;i<160;i++){
     s.step(50)
     assert(Math.abs(s.remaining+s.volume+s.spill+s.drops.reduce((sum,p)=>sum+p.ml,0)-240)<1e-6)
     if(i===40){assert(height()<start-.001);assert(!jet.visible&&s.drops.some(p=>p.bead))}
    }
    const rest=height()
    assert(rest<start-.002&&s.flow===0&&!s.drops.length&&!jet.visible)
    const left=s.remaining
    s.step(500);assert.equal(s.remaining,left)
    assert(Math.abs(s.splats.reduce((a,p)=>a+p[2],0)-s.spill)<1e-6)
    s.command(.114,-.135,.24,85);s.step(1250)
    assert(s.remaining<left-55&&s.flow>0)
    s.command(.114,-.135,.24,0);s.step(1100)
    assert(height()<full-.012&&!jet.visible)
    s.reset()
    assert(!s.lifted&&s.rig.released(0)&&s.spill===0&&s.remaining===240)
    lift();assert(Math.abs(height()-full)<.00001)
    // Losing the score must not disable any physical command. Reproduce
    // the steep spill, move back from a stop and release the loaded handle.
    c.jog(5,-2);s.step(1450)
    assert(s.spill>spillLimit&&!s.passed)
    const heightOfJug=()=>s.d.xpos[3*s.fluid.jug+2]
    const raised=heightOfJug(),leftArm=s.arms[0]
    c.grip(0);s.step(500)
    assert(s.rig.released(0)&&heightOfJug()<raised-.06,'Open must drop the jug')
    assert.equal(leftArm.grip,0)
    c.jog(5,2);c.jog(3,1);c.jog(4,.15);s.step(1150)
    c.grip(1);s.step(350)
    assert(!s.rig.released(0)&&heightOfJug()<.15&&!s.passed,'closing in air must not reattach the jug')
    assert(Math.abs(s.remaining+s.volume+s.spill+s.drops.reduce((a,p)=>a+p.ml,0)-240)<1e-6)
    c.select(2);c.grip(0);s.step(350)
    assert(s.rig.released(0)&&s.rig.released(1))
    c.select(0);s.reset()
    for(let axis=0;axis<3;axis++){
     c.jog(axis,2);assert.equal(c.jog(axis,.01),0)
     assert.equal(c.limit,axis);assert.equal(c.jog(axis,-.01),-.01);assert.equal(c.limit,null)
    }
    s.reset()
    console.log('PASS spill, actual release under gravity, empty close, two-arm open and limit reversal')
    console.log('PASS measured 35° drain, discrete drops, cutoff, restart, upright level and reset')
   }
   console.log('PASS geometry and cameras',t.id)
  }finally{vis?.dispose();s.dispose()}
 }
}finally{sim.dispose()}
