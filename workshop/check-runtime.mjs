// Compare the delivered runtime to the original standalone app, using the
// actual native model compiler and a contact-driven sequence in each.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {simulator,archive,root,read} from '../tools/runtime.mjs'
import {unpack,practicePack} from './runtime.mjs'
import {prepareRig} from './robots.mjs'
import {openTask} from './controls.mjs'
import {manifest} from '../robots/node.mjs'
const bytes=readFileSync(new URL('workshop/start-v1.gz',root))
const raw=gunzipSync(bytes)
const files=unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
const {files:original}=archive()
assert(bytes.length<4_200_000)
assert(Buffer.from(files.wasm).equals(Buffer.from(original.engine.toString().match(/base64Decode\('(AGFzb[A-Za-z0-9+/=]+)'\)/)[1],'base64')))
for(const [key,data] of Object.entries(original)){
 if(key.endsWith('.obj')&&!key.includes('collision')&&!key.endsWith('finger_0.obj'))continue
 if(key!=='engine'&&key!=='model.xml')assert(data.equals(files[key]),key)
}
const modelSource=new TextDecoder().decode(files['model.xml'])
assert.equal(modelSource.replaceAll('.msh"','.obj"'),read('src/panda.xml.in'))
// Every visual triangle must keep exactly the same three points and order.
let faces=0
for(const [path,data] of Object.entries(files)){
 if(!path.endsWith('.msh'))continue
 const n=new Int32Array(data.buffer,0,1)[0],p=new Float32Array(data.buffer,16,3*n)
 const normal=new Float32Array(data.buffer,16+12*n,3*n)
 const str=original[path.replace('.msh','.obj')].toString()
 const pos=[],norm=[]
 let j=0
 for(const line of str.split('\n')){
  if(line.startsWith('v '))pos.push(line.slice(2).trim().split(/\s+/).map(Math.fround))
  if(line.startsWith('vn '))norm.push(line.slice(3).trim().split(/\s+/).map(Number))
  if(!line.startsWith('f '))continue
  faces++
  for(const triplet of line.slice(2).trim().split(/\s+/)){
   const [v,,k]=triplet.split('/')
   const a=pos[v-1],b=norm[k-1]
   assert(p[j]===a[0]&&p[j+1]===a[1]&&p[j+2]===a[2],path)
   assert(Math.hypot(normal[j]-b[0],normal[j+1]-b[1],normal[j+2]-b[2])<.00101,path)
   j+=3
  }
 }
 assert.equal(j,p.length)
}
assert.equal(faces,133902)
console.log('PASS',faces,'visual triangles, original collision assets and WASM')
// The web version may only remove the DWARF and name sections. Check
// the bytes independent of the build script, then exercise this engine.
function executable(bytes){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 let offset=8
 function read(){
  let out=0,bit=0,x
  do{x=dv.getUint8(offset++);out|=(x&127)<<bit;bit+=7}while(x>=128)
  return out
 }
 const keep=[bytes.subarray(0,8)]
 while(offset<bytes.byteLength){
  const start=offset,tag=dv.getUint8(offset++),size=read(),end=offset+size
  const length=tag?0:read()
  const label=new TextDecoder().decode(bytes.subarray(offset,offset+length))
  if(!/^(name$|[.]debug_)/.test(label))keep.push(bytes.subarray(start,end))
  offset=end
 }
 return Buffer.concat(keep)
}
let online
const webBytes=Number(read('workshop/runtime.mjs').match(/packedBytes=(\d+)/)[1])
assert(webBytes<bytes.length*.7)
const savedFetch=globalThis.fetch
globalThis.document={getElementById:()=>null}
for(const mode of ['parallel','truncated','unavailable','corrupt']){
 let calls=0,fallback=0,last=0
 globalThis.fetch=async url=>{
  if(url.pathname.endsWith('start-v1.gz')){fallback++;return new Response(bytes)}
  const i=Number(url.pathname.slice(-5,-4))
  calls++
  await new Promise(r=>setTimeout(r,10-2*i))
  const data=readFileSync(url)
  if(i===2&&mode==='corrupt')data[17]^=1
  if(i===0&&mode==='unavailable')return new Response('',{status:404})
  return new Response(i===1&&mode==='truncated'?data.subarray(0,13):data)
 }
 const delivered=await practicePack((n,total)=>{
  if(mode==='parallel'&&n){assert(n>=last&&n<=total&&total===webBytes);last=n}
 })
 assert.equal(calls,5)
 assert.equal(fallback,mode==='parallel'?0:1)
 if(!fallback){
  online=delivered
  assert.equal(last,webBytes)
  assert(executable(files.wasm).equals(delivered.wasm))
  assert(WebAssembly.validate(delivered.wasm))
  for(const [key,data] of Object.entries(files)){
   if(key!=='wasm')assert(Buffer.from(data).equals(delivered[key]),key)
  }
 }else assert.deepEqual(delivered.wasm,files.wasm)
}
globalThis.fetch=savedFetch
console.log('PASS web bytes',webBytes,'vs full',bytes.length,'with identical executable and expanded meshes, out-of-order and corrupt-part fallback')
const ref=await simulator()
const url=new URL('.local/start-engine.mjs',root)
writeFileSync(url,files.engine)
const mj=await (await import(url)).default({wasmBinary:online.wasm}),fs=mj.FS
fs.mkdir('/working');fs.mount(mj.MEMFS,{root:'.'},'/working');fs.mkdir('/working/assets')
for(const [key,value] of Object.entries(online))if(key.startsWith('assets/'))fs.writeFile('/working/'+key,value)
const t={id:'vise-clamp',source:'station',family:'vise'}
const a=openTask(t,{mj:ref.mj,modelSource:read('src/panda.xml.in')}).s
const b=openTask(t,{mj,modelSource}).s
try{
 assert.equal(a.m.nmeshface,b.m.nmeshface)
 for(const [axis,value,ticks] of [[null,0,500],[6,1,500],[2,-.04,500],[1,.04,600],[1,.04,600],[1,.04,600],[1,-.04,500],[2,.04,800]]){
  for(const s of [a,b]){
   if(axis===6)s.grip(0,value)
   else if(axis!=null)s.move(0,axis,value)
   s.step(ticks)
  }
  assert.deepEqual(a.d.qpos,b.d.qpos)
  assert.deepEqual(a.d.qvel,b.d.qvel)
  assert.deepEqual(a.history,b.history)
 }
 assert(a.passed&&b.passed)
 console.log('PASS matched joint trajectories, contact load and grade',b.frame.press.toFixed(3),'N')
}finally{a.dispose();b.dispose();ref.dispose()}
globalThis.document={getElementById(id){
 if(id==='pack')return {textContent:bytes.toString('base64')}
 if(id.startsWith('robot-'))return {textContent:readFileSync(new URL('robots/packs/'+id.slice(6)+'.gz',root)).toString('base64')}
}}
const embedded=await practicePack()
assert.deepEqual(embedded['model.xml'],files['model.xml'])
for(const robot of Object.keys(manifest.arms))for(const hand of Object.keys(manifest.hands)){
 const xml=await prepareRig(mj,modelSource,{robot,hand})
 const s=openTask(t,{mj,modelSource:xml}).s
 try{s.step(30);assert(!s.passed&&!s.history.fault)}finally{s.dispose()}
}
console.log('PASS embedded runtime and all arm / hand combinations')
