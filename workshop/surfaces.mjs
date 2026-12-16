// CC0 asset sources and axis conversions are listed in textures/README.md.
// Decode once per document. Each view owns its own GPU objects.
import {propsFor,organizer} from './props.mjs'
const cache=new Map()
const atlas={board:'board',viseFrame:'vise',viseBar:'vise',viseBoss:'vise',viseJaw:'vise',wrench:'wrench',spanner:'spanner',ratchet:'ratchet',driver:'driver',mug:'tea',saucer:'tea',meter:'meter',journal:'binder',book:'binder',spoon:'spoon'}
function load(name){
 if(!cache.has(name)){
  const promise=(async()=>{
   const src=document.getElementById('asset-'+name)?.textContent||new URL('./textures/'+name,import.meta.url).href
   if(name.endsWith('.webp')){
    const img=new Image()
    img.fetchPriority='low'
    img.src=src
    try{await img.decode()}catch(e){
     if(src.startsWith('data:'))throw e
     img.src=src.replace(/\.webp$/,'.jpg')
     await img.decode()
    }
    return img
   }
   const res=await fetch(src,{priority:'low'})
   if(!res.ok)throw Error(name+' '+res.status)
   const bytes=await res.arrayBuffer()
   if(new DataView(bytes).getUint16(0)!==0x1f8b)return bytes
   return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  })()
  cache.set(name,promise)
  promise.catch(()=>cache.delete(name))
 }
 return cache.get(name)
}
// Start this layout's assets alongside the simulator download. Image errors
// leave the matching proxy visible, without interrupting the control loop.
const slots=key=>[['oak','bench'].includes(key)?'Diffuse':'diff','nor_gl','arm'].map(field=>key+'_'+field+'.webp')
export function prime(t){
 if(typeof Image==='undefined')return
 const kind=t.kind||(t.family==='carry'?'carry':t.id)
 const list=propsFor(t.room,kind,t)
 if(kind==='drawer')list.push(...organizer(t.room))
 if(t.family==='gpu')list.push({key:'board'})
 if(t.id==='vise-clamp')for(const key of ['viseFrame','viseJaw','viseBoss','viseBar'])list.push({key})
 const paths=new Set(['vise-clamp','valve-turn','spring-test','gpu-insert','gpu-remove'].includes(t.id)?slots('bench'):[])
 if(t.family==='gpu')paths.add('assembly-v1.gz')
 if(['kitchen','home'].includes(t.room))for(const file of slots('oak'))paths.add(file)
 for(const {key} of list)if(Object.hasOwn(atlas,key)){
  paths.add(key+'.mesh.gz')
  for(const file of slots(atlas[key]))paths.add(file)
 }
 return Promise.allSettled([...paths].map(load))
}
export async function materialsReady(){
 await Promise.all([...cache.values()])
 await new Promise(resolve=>requestAnimationFrame(resolve))
}
export function unpack(T,bytes){
 const [n,count]=new Uint32Array(bytes,0,2)
 if(8+32*n+2*count!==bytes.byteLength)throw Error('Invalid mesh length')
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(bytes,8,3*n),3))
 geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(bytes,8+12*n,3*n),3))
 geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(bytes,8+24*n,2*n),2))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes,8+32*n,count),1))
 return geo
}
async function maps(T,key){
 const oak=key==='oak'
 const [d,n,a]=await Promise.all(slots(key).map(load))
 const tex=image=>{
  const m=new T.Texture(image)
  m.flipY=oak||key==='bench';m.anisotropy=4;m.wrapS=m.wrapT=T.RepeatWrapping
  if(oak)m.repeat.set(.77,1.17)
  m.needsUpdate=true
  return m
 }
 const map=tex(d),normalMap=tex(n),roughnessMap=tex(a)
 map.encoding=T.sRGBEncoding
 return {map,normalMap,roughnessMap,metalnessMap:roughnessMap}
}
function release(maps){
 for(const key of ['map','normalMap','roughnessMap'])maps[key]?.dispose()
}
function protect(material){
 let live=true
 material.addEventListener('dispose',()=>{
  if(live){live=false;release(material)}
 })
 return ()=>live
}
export function benchFinish(T,material){
 if(typeof Image==='undefined')return
 const live=protect(material)
 maps(T,'bench').then(set=>{
  if(!live())return release(set)
  material.map?.dispose()
  Object.assign(material,set,{roughness:.91,metalness:.7,envMapIntensity:.62,needsUpdate:true})
  material.normalScale.set(.38,.38)
 }).catch(e=>console.warn('Using fallback metal',e))
}
export function wood(T,material){
 if(typeof Image==='undefined')return
 const live=protect(material)
 maps(T,'oak').then(set=>{
  if(!live())return release(set)
  material.map?.dispose()
  Object.assign(material,set,{roughness:.92,metalness:0,envMapIntensity:.47,needsUpdate:true})
  material.normalScale.set(.29,.29)
  // Satin finish softens the high-frequency grain in the work area.
  material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    '#include <map_fragment>\n diffuseColor.rgb = diffuseColor.rgb * vec3(.67,.89,1.02) + vec3(.052,.042,.032);')
  }
 }).catch(e=>console.warn('Using fallback worktop',e))
}
export function detail(T,g,proxy,key,w,d,h,shared){
 if(typeof Image==='undefined'||!Object.hasOwn(atlas,key))return
 const mat=shared?.mat??new T.MeshStandardMaterial({roughness:.93,metalness:1,envMapIntensity:.65,side:T.DoubleSide})
 const images=shared?.images??maps(T,atlas[key])
 if(shared)Object.assign(shared,{mat,images})
 const live=protect(mat)
 // Keep the same parent transform and physical envelope during loading.
 const mesh=new T.Mesh(new T.BufferGeometry(),mat)
 mesh.visible=false;mesh.castShadow=mesh.receiveShadow=true
 g.add(mesh)
 Promise.all([load(key+'.mesh.gz'),images]).then(([bytes,set])=>{
  if(!live())return release(set)
  mesh.geometry.dispose()
  mesh.geometry=unpack(T,bytes)
  // The red channel of each packed ARM map stores baked ambient occlusion.
  // Reuse the existing buffer and texture across the scanned props.
  mesh.geometry.setAttribute('uv2',mesh.geometry.getAttribute('uv'))
  mat.aoMap=set.roughnessMap
  mat.aoMapIntensity=key==='board'?.76:.54
  Object.assign(mat,set,{needsUpdate:true})
  mesh.scale.set(w,d,h)
  mesh.name=key+'-detail'
  mesh.visible=true;proxy.visible=false
 }).catch(e=>console.warn('Using fallback '+key,e))
}

// One optional request, shared by both card tasks. The original controller
// and body transforms remain in use while the CAD meshes stream in.
export function assemblyGeometry(T,buffer){
 const dv=new DataView(buffer),length=dv.getUint32(0,true)
 const {parts,finishes}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
 const meshes={}
 let offset=4+length
 for(const name of parts){
  const n=dv.getUint32(offset,true),size=dv.getUint32(offset+4,true)
  const end=offset+8+32*n+2*size
  const geo=unpack(T,buffer.slice(offset,end))
  const uv=geo.getAttribute('uv'),rgb=new Float32Array(3*n)
  // V carries the Blender visibility bake in the part's own frame.
  for(let i=0;i<n;i++)rgb.fill(uv.getY(i),i*3,i*3+3)
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  meshes[name]=geo
  offset=end
 }
 if(offset!==buffer.byteLength||!meshes.card||!meshes.socket||!meshes.dock||!meshes.tray)throw Error('Invalid assembly')
 const palette=Object.values(finishes)
 function swatch(values){
  const tex=new T.DataTexture(new Uint8Array(values.flat()),palette.length,1,T.RGBAFormat)
  tex.minFilter=tex.magFilter=T.NearestFilter
  tex.needsUpdate=true
  return tex
 }
 const map=swatch(palette.map(([hex])=>[...hex.match(/../g).map(v=>parseInt(v,16)),255]))
 map.encoding=T.sRGBEncoding
 const pbr=swatch(palette.map(([,r,m])=>[255,Math.round(255*r),Math.round(255*m),255]))
 const material=new T.MeshStandardMaterial({map,roughnessMap:pbr,metalnessMap:pbr,
   vertexColors:true,metalness:1,roughness:1,envMapIntensity:.91,side:T.DoubleSide})
 material.addEventListener('dispose',()=>pbr.dispose())
 return {meshes,material}
}
export function fitAssembly(T,targets,lifetime){
 if(typeof Image==='undefined')return
 let live=true
 lifetime.addEventListener('dispose',()=>{live=false})
 load('assembly-v1.gz').then(buffer=>{
  if(!live)return
  const {meshes,material}=assemblyGeometry(T,buffer)
  for(const [name,proxy] of targets){
   const mesh=new T.Mesh(meshes[name],material)
   mesh.name='cad-'+name
   mesh.castShadow=mesh.receiveShadow=true
   mesh.position.copy(proxy.position)
   proxy.parent.add(mesh)
   proxy.visible=false
  }
 }).catch(e=>console.warn('Using fallback assembly',e))
}
