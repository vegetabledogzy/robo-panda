// Run from the repository root. No external downloads or installed packages.
// The portable simulator remains the pinned source of truth for these bytes.
import assert from 'node:assert/strict'
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {archive,read,root,digest} from '../tools/runtime.mjs'

const {files}=archive()
const model=read('src/panda.xml.in')
assert(files['model.xml'].equals(Buffer.from(model)))
const original=files.engine.toString()
const embedded=/base64Decode\('(AGFzb[A-Za-z0-9+/=]+)'\)/
const wasm=Buffer.from(original.match(embedded)[1],'base64')
assert(WebAssembly.validate(wasm))
// Use the generated module's wasmBinary argument, avoiding 10 MB of base64 JS.
const engine=Buffer.from(original.replace(embedded,"Module['wasmBinary']"))
const bundle={engine,wasm,three:files.three}
const visual=[],collision=new Set([...model.matchAll(/<geom[^>]*mesh="([^"]+)"[^>]*class="collision"/g)].map(m=>m[1]))

// The drawing meshes have an almost separate vertex per triangle corner.
// Index equal position triples, retain winding and rebuild near-flat normals.
// Preserve the authored normals explicitly wherever the difference between
// the original and the geometric normal exceeds 0.001 (about 0.06 degrees).
function mesh(bytes){
 const positions=[],normals=[],faces=[]
 for(const line of bytes.toString().split('\n')){
  if(line.startsWith('v '))positions.push(line.slice(2).trim())
  else if(line.startsWith('vn '))normals.push(line.slice(3).trim().split(/\s+/).map(Number))
  else if(line.startsWith('f ')){
   const f=line.slice(2).trim().split(/\s+/)
   assert.equal(f.length,3)
   for(const part of f){
    const [v,uv,n]=part.split('/')
    assert(v===n&&!uv)
    faces.push(Number(v)-1)
   }
  }
 }
 assert(positions.length&&positions.length===normals.length)
 const index=new Map(),v=[],extra=[],flags=[]
 const ids=positions.map(p=>{
  if(!index.has(p)){
   index.set(p,index.size)
   v.push(...p.split(/\s+/).map(Math.fround))
  }
  return index.get(p)
 })
 assert(index.size<=65535&&v.length===3*index.size&&v.every(Number.isFinite))
 const triangles=faces.map(i=>ids[i])
 for(let j=0;j<faces.length;j+=3){
  const a=3*triangles[j],b=3*triangles[j+1],c=3*triangles[j+2]
  const ax=v[b]-v[a],ay=v[b+1]-v[a+1],az=v[b+2]-v[a+2]
  const bx=v[c]-v[a],by=v[c+1]-v[a+1],bz=v[c+2]-v[a+2]
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,r=1/Math.hypot(x,y,z)
  let mask=0
  for(let i=0;i<3;i++){
   const n=normals[faces[j+i]]
   if(!(Math.hypot(n[0]-x*r,n[1]-y*r,n[2]-z*r)<.001)){
    mask|=1<<i
    extra.push(...n)
   }
  }
  flags.push(mask)
 }
 const buf=t=>Buffer.from(t.buffer)
 return Buffer.concat([buf(Uint32Array.of(index.size,faces.length,extra.length)),
  buf(Float32Array.from(v)),buf(Float32Array.from(extra)),buf(Uint16Array.from(triangles)),Buffer.from(flags)])
}

for(const [path,data] of Object.entries(files)){
 if(!path.startsWith('assets/'))continue
 const file=path.slice(7)
 const name=file.slice(0,-4)
 if(file.endsWith('.obj')&&!collision.has(name)&&model.includes('<mesh file="'+file+'"')){
  visual.push(name)
  bundle['assets/'+name+'.msh']=mesh(data)
 }else bundle[path]=data
}
assert(visual.length>0&&!visual.includes('finger_0'))
bundle['model.xml']=Buffer.from(model.replace(/file="(\w+)\.obj"/g,(s,n)=>visual.includes(n)?'file="'+n+'.msh"':s))
for(const k of ['LICENSE.txt','SOURCE.txt'])bundle[k]=files[k]
const dir=Buffer.from(JSON.stringify(Object.entries(bundle).map(([name,data])=>[name,data.length])))
const header=Buffer.alloc(4)
header.writeUInt32LE(dir.length)
const raw=Buffer.concat([header,dir,...Object.values(bundle)])
// Reuse the mobile rules at build time. The pinned Extra loader stays intact.
const mobile=read('src/loader.js').match(/style\.textContent = \`([\s\S]*?)\`;/)?.[1]
assert(mobile?.includes('@media'))
const page=read('sim.html').replace('</head>','<style>'+mobile+'</style></head>').replace(/(<script id="pack"[^>]+>)[A-Za-z0-9+/=]+(<\/script>)/,'$1$2')
assert(page.length<600000)
const out=new URL('workshop/start-v1.gz',root)
const shell=new URL('workshop/shell-v1.gz',root)
if(process.argv.includes('--check')){

 assert(gunzipSync(readFileSync(out)).equals(raw),'Rebuild the practice runtime')
 assert(gunzipSync(readFileSync(shell)).equals(Buffer.from(page)),'Rebuild the practice shell')
}else{
 const compact=gzipSync(raw,{level:9})
 writeFileSync(out,compact)
 writeFileSync(shell,gzipSync(page,{level:9}))
 console.log('Practice runtime',compact.length,'bytes',digest(compact))
}
// Keep the full archive for offline use and recovery. Only the web parts
// omit the optional symbol table and DWARF metadata. Retain every code,
// data, relocation and licensing section byte for byte.
function webWasm(bytes){
 const parts=[bytes.subarray(0,8)]
 let i=8
 function varint(){
  let n=0,shift=0,c
  do{c=bytes[i++];n|=(c&127)<<shift;shift+=7}while(c&128)
  return n
 }
 while(i<bytes.length){
  const start=i,id=bytes[i++],size=varint(),end=i+size
  assert(end<=bytes.length)
  const length=id?0:varint(),name=bytes.toString('utf8',i,i+length)
  if(name!=='name'&&!name.startsWith('.debug_'))parts.push(bytes.subarray(start,end))
  i=end
 }
 const wasm=Buffer.concat(parts)
 assert(WebAssembly.validate(wasm))
 return wasm
}
// Group like float bytes before DEFLATE. First-use vertex ordering lets
// zero introduce a vertex and small distances refer to recent vertices.
function webMesh(bytes){
 const count=bytes.readUInt32LE(0),n=bytes.readUInt32LE(4)
 const first=12+12*count+4*bytes.readUInt32LE(8)
 const out=Buffer.from(bytes),order=new Map()
 for(let i=0;i<n;i++){
  const src=bytes.readUInt16LE(first+2*i)
  let code=0
  if(order.has(src))code=order.size-order.get(src)
  else{
   for(let j=0;j<12;j++)out[12+j*count+order.size]=bytes[12+src*12+j]
   order.set(src,order.size)
  }
  out[first+i]=code&255;out[first+n+i]=code>>>8
 }
 assert.equal(order.size,count)
 return out
}
const fast=Object.entries(bundle).map(([name,data])=>name.endsWith('.msh')?
 [name+'2',webMesh(data)]:[name,name==='wasm'?webWasm(data):data])
const names=Buffer.from(JSON.stringify(fast.map(([name,data])=>[name,data.length])))
const prefix=Buffer.alloc(4);prefix.writeUInt32LE(names.length)
const stream=Buffer.concat([prefix,names,...fast.map(item=>item[1])])
// Audit checked-in bytes without depending on the local zlib version.
const config=read('workshop/runtime.mjs').match(/const build='([0-9a-f]{8})'/)[1]
const part=(id,i)=>new URL('workshop/start-'+id+'-'+i+'.bin',root)
const payload=process.argv.includes('--check')?
 Buffer.concat(Array.from({length:5},(_,i)=>readFileSync(part(config,i)))):gzipSync(stream,{level:9})
assert(gunzipSync(payload).equals(stream))
assert(payload.length<2800000,'Network budget exceeded')
console.log('Practice on the wire',payload.length,'bytes')
const build=digest(payload).slice(0,8)
const offset=i=>Math.floor(i*payload.length/5)
for(let i=0;i<5;i++){
 const dst=part(build,i)
 const piece=payload.subarray(offset(i),offset(i+1))
 if(process.argv.includes('--check'))assert(readFileSync(dst).equals(piece))
 else writeFileSync(dst,piece)
}
for(const name of ['workshop/runtime.mjs','workshop/index.html','workshop/service/desktop.html']){
 const old=read(name)
 const updated=old.replace(/start-[0-9a-f]{8}-/g,'start-'+build+'-')
  .replace(/const build='[0-9a-f]{8}',packedBytes=\d+/, "const build='"+build+"',packedBytes="+payload.length)
 if(process.argv.includes('--check'))assert.equal(old,updated,'Stale preloads in '+name)
 else if(old!==updated)writeFileSync(new URL(name,root),updated)
}
console.log(visual.length,'visual meshes,',raw.length,'bytes expanded,',wasm.length,'bytes unmodified WASM')
