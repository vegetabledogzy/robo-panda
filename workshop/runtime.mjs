// Same engine and collision files as sim.html. Only rendering meshes use
// the compact representation. All three practice views share this archive.
async function unzip(bytes){
 const a=new Uint8Array(bytes)
 // Some servers have already applied Content-Encoding: gzip.
 if(a[0]!==31||a[1]!==139)return bytes
 return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
export function base64(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
 const raw=atob(s),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return bytes
}
// Expand packed, indexed drawing vertices into MuJoCo's native MSH layout.
// The binary model keeps one normal per corner so hard edges remain sharp.
function mesh(data,web=false){
 const buf=data.slice().buffer
 const [count,n,extras]=new Uint32Array(buf,0,3)
 const start=12+count*12+extras*4
 if(n%3||start+2*n+n/3!==buf.byteLength)throw Error('Invalid drawing mesh')
 const v=new Float32Array(buf,12,count*3),extra=new Float32Array(buf,12+count*12,extras)
 const idx=new Uint16Array(buf,start,n),flags=new Uint8Array(buf,start+2*n)
 if(web){
  const flat=new Uint8Array(buf,12,count*12)
  for(let j=0;j<12;j++)for(let i=0;i<count;i++)flat[i*12+j]=data[12+j*count+i]
  let used=0
  for(let i=0;i<n;i++){
   const code=data[start+i]|(data[start+n+i]<<8)
   if(code>used)throw Error('Invalid drawing index')
   idx[i]=code?used-code:used++
  }
  if(used!==count)throw Error('Incomplete drawing vertices')
 }
 const out=new ArrayBuffer(16+28*n)
 new Int32Array(out,0,4).set([n,n,0,n/3])
 const p=new Float32Array(out,16,3*n),normal=new Float32Array(out,16+12*n,3*n)
 const face=new Int32Array(out,16+24*n,n)
 for(let i=0;i<n;i++){
  const j=3*idx[i]
  face[i]=i;p[3*i]=v[j];p[3*i+1]=v[j+1];p[3*i+2]=v[j+2]
 }
 let e=0
 for(let i=0;i<n/3;i++){
  const a=9*i
  const ax=p[a+3]-p[a],ay=p[a+4]-p[a+1],az=p[a+5]-p[a+2]
  const bx=p[a+6]-p[a],by=p[a+7]-p[a+1],bz=p[a+8]-p[a+2]
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,r=1/Math.sqrt(x*x+y*y+z*z)
  for(let j=0;j<3;j++){
   const k=a+3*j
   if(flags[i]&(1<<j)){
    normal[k]=extra[e++];normal[k+1]=extra[e++];normal[k+2]=extra[e++]
   }else{
    normal[k]=x*r;normal[k+1]=y*r;normal[k+2]=z*r
   }
  }
 }
 return new Uint8Array(out)
}
export function unpack(raw){
 const n=new DataView(raw).getUint32(0,true),files=Object.create(null)
 let pos=4+n
 for(const [name,len] of JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)))){
  const data=new Uint8Array(raw,pos,len)
  if(name.endsWith('.msh2'))files[name.slice(0,-1)]=mesh(data,true)
  else files[name]=name.endsWith('.msh')?mesh(data):data
  pos+=len
 }
 if(pos!==raw.byteLength||!files.wasm||!files.engine)throw Error('Incomplete practice runtime')
 return files
}
async function binary(file,progress){
 const response=await fetch(new URL(file,import.meta.url),{priority:'high',cache:'force-cache'})
 if(!response.ok)throw Error(file+' HTTP '+response.status)
 if(!progress||!response.body)return unzip(await response.arrayBuffer())
 const total=Number(response.headers.get('content-length'))||0
 let n=0,prev=-1
 const track=new TransformStream({transform(bytes,c){
  n+=bytes.length;c.enqueue(bytes)
  if((n>>16)!==prev){progress(n,total);prev=n>>16}
 }})
 return unzip(await new Response(response.body.pipeThrough(track)).arrayBuffer())
}
// Ordinary immutable files work on static hosts without Range support.
// A failed request falls back to the original archive. Offline pages skip I/O.
const build='31912137',packedBytes=2611401,partCount=5
async function parallelPack(progress){
 const stop=new AbortController(),packed=new Uint8Array(packedBytes)
 const offset=i=>Math.floor(packedBytes*i/partCount)
 let received=0,prev=-1
 try{
  await Promise.all(Array.from({length:partCount},async(_,i)=>{
   const url=new URL('./start-'+build+'-'+i+'.bin',import.meta.url)
   const res=await fetch(url,{priority:'high',cache:'force-cache',signal:stop.signal})
   if(!res.ok)throw Error('HTTP '+res.status)
   let cursor=offset(i)
   const end=offset(i+1)
   const append=chunk=>{
    if(cursor+chunk.byteLength>end)throw Error('Oversized part')
    packed.set(chunk,cursor);cursor+=chunk.byteLength;received+=chunk.byteLength
    if((received>>16)!==prev||received===packedBytes){
     prev=received>>16;progress?.(received,packedBytes)
    }
   }
   if(res.body){
    const reader=res.body.getReader()
    for(;;){
     const {done,value}=await reader.read()
     if(done)break
     append(value)
    }
   }else append(new Uint8Array(await res.arrayBuffer()))
   if(cursor!==end)throw Error('Truncated part')
  }))
  if(packed[0]!==31||packed[1]!==139)throw Error('Invalid practice archive')
  return unpack(await unzip(packed.buffer))
 }catch(error){
  stop.abort()
  console.warn('Using single practice archive',error.message)
  return unpack(await binary('./start-v1.gz',progress))
 }
}
export async function practiceShell(){
 return new TextDecoder().decode(await binary('./shell-v1.gz'))
}
export async function practicePack(progress){
 const embedded=document.getElementById('pack')
 const files=embedded?unpack(await unzip(base64(embedded.textContent.trim()).buffer)):await parallelPack(progress)
 progress?.(0,0)
 return files
}
async function load(bytes){
 const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}))
 try{return await import(url)}finally{URL.revokeObjectURL(url)}
}
let runtime
export function ready(progress){
 if(!runtime)runtime=initialize(progress).catch(e=>{runtime=null;throw e})
 return runtime
}
async function initialize(progress){
 const pack=await practicePack(progress)
 const [engine,T]=await Promise.all([load(pack.engine),load(pack.three)])
 const mj=await engine.default({wasmBinary:pack.wasm}),fs=mj.FS
 fs.mkdir('/working');fs.mount(mj.MEMFS,{root:'.'},'/working');fs.mkdir('/working/assets')
 for(const [path,data] of Object.entries(pack))if(path.startsWith('assets/'))fs.writeFile('/working/'+path,data)
 return {mj,T,modelSource:new TextDecoder().decode(pack['model.xml'])}
}
