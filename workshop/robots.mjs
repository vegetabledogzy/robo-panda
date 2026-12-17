// Runtime contract shared by all practice scenes. Robot packages are data,
// not executable plugins. Optional mesh sets are decoded once per WASM FS.
import {base64} from './runtime.mjs'
const resources=new Map(),loaded=new WeakMap(),assemblies=new Map()
export function hardware(p={}){
 return {robot:p.robot??'panda',hand:p.hand??'parallel'}
}
export function readHardware(p){
 return hardware({robot:p.get('robot')??undefined,hand:p.get('hand')??undefined})
}
export async function resource(name){
 if(!/^[a-z0-9_-]+$/.test(name))throw Error('Invalid package name')
 if(!resources.has(name))resources.set(name,(async()=>{
   const tag=document.getElementById('robot-'+name)
   let b
   if(tag)b=base64(tag.textContent.trim())
   else{
    const res=await fetch(new URL('../robots/packs/'+name+'.gz',import.meta.url))
    if(!res.ok)throw Error('Missing robot package '+name)
    b=new Uint8Array(await res.arrayBuffer())
   }
   // A static host can send .gz files with Content-Encoding already decoded.
   if(b[0]!==31||b[1]!==139)return JSON.parse(new TextDecoder().decode(b))
   return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 })().catch(e=>{resources.delete(name);throw e}))
 return resources.get(name)
}
export function register(id,rig){
 assemblies.set(id,rig)
 return rig.xml
}
export function rigID(config={},fixed=false){
 const {robot,hand}=hardware(config)
 return robot+'-'+hand+(fixed&&hand!=='parallel'?'-tool':'')
}
export async function prepareRig(mj,source,config,fixed=false){
 const id=rigID(config,fixed)
 if(id==='panda-parallel')return source
 const rig=(await resource('rigs')).rigs[id]
 if(!rig)throw Error('Unavailable assembly '+id)
 if(!loaded.has(mj))loaded.set(mj,new Set())
 const fs=loaded.get(mj)
 await Promise.all(rig.parts.map(async name=>{
  if(fs.has(name))return
  const files=await resource(name)
  for(const [file,data] of Object.entries(files)){
   if(!/^[a-zA-Z0-9_.-]+$/.test(file))throw Error('Invalid asset name')
   mj.FS.writeFile('/working/assets/'+file,base64(data))
  }
  fs.add(name)
 }))
 // Other configurations may reference a subset of the same Panda links.
 // Never rewrite a collision mesh or an unrelated robot's assets.
 if(source.includes('.msh"')){
  const xml=rig.xml.replace(/file="(\w+)\.obj"/g,(file,name)=>{
   const native='file="'+name+'.msh"'
   return source.includes(native)?native:file
  })
  return register(id,{...rig,xml})
 }
 return register(id,rig)
}
export function assemble(source,config){
 if(!config)return source
 const id=rigID(config,config.fixed)
 if(id==='panda-parallel')return source
 const rig=assemblies.get(id)
 if(!rig)throw Error('Load the selected assembly first')
 return rig.xml
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
export function actuate(mj,m,d,source=''){
 const id=source.match(/<mujoco model="([^"]+)"/)?.[1]
 const rig=assemblies.get(id)
 const find=(type,n)=>{
  const j=mj.mj_name2id(m,type,n)
  if(j<0)throw Error('Missing model component '+n)
  return j
 }
 const body=n=>find(1,n),joint=n=>find(3,n)
 const fingers=new Map(),axes=[],devices=rig?.devices??[null,null]
 const groups=devices.map((spec,i)=>{
  const p=i?'R':'L'
  if(!spec){
   for(const [k,n] of ['left_finger','right_finger'].entries())fingers.set(body(p+n),2*i+k)
   const qs=[1,2].map(k=>m.jnt_qposadr[joint(p+'finger_joint'+k)])
   return {grip:find(19,p+'GRIP'),qs}
  }
  const prefix=p+'_'+p+'_ee_'
  const links=spec.digits.map((digit,j)=>{
   for(const name of digit.pads)fingers.set(body(prefix+name),2*i+(j===0?0:1))
   return digit.joints.map((name,k)=>{
    const jnt=joint(prefix+name)
    let motor=-1
    for(let u=0;u<m.nu;u++)if(m.actuator_trntype[u]===0&&m.actuator_trnid[2*u]===jnt){motor=u;break}
    if(motor<0)throw Error('Unactuated joint '+name)
    const q=m.jnt_qposadr[jnt]
    const lo=Math.max(m.jnt_range[2*jnt],m.actuator_ctrlrange[2*motor])
    const hi=Math.min(m.jnt_range[2*jnt+1],m.actuator_ctrlrange[2*motor+1])
    if(!(lo<hi)||!m.jnt_limited[jnt]||m.actuator_trnid[2*motor]!==jnt)
     throw Error('Invalid position drive '+name)
    const [rest,close]=spec.mount[i].posture?.[name]??[digit.open[k],digit.closed[k]]
    if(![rest,close].every(v=>v>=lo&&v<=hi))throw Error('Invalid posture '+name)
    const ax={name,motor,q,lo,hi,rest,close,tip:k>=Math.min(2,digit.joints.length-1),j,rate:Math.min(spec.commandRate,spec.mount[i].rates?.[name]||spec.velocity||Infinity)*0.002}
    axes.push(ax)
    return ax
   })
  })
  return {links,axes:links.flat()}
 })
 function reset(){
  for(const a of axes)d.qpos[a.q]=d.ctrl[a.motor]=a.rest
 }
 function target(a,axis){
  const n=axis.j
  const t=axis.tip?a.curls?.[n]:a.digits?.[n]
  return clamp(a.angles?.[axis.name]??(axis.rest+(axis.close-axis.rest)*(t??a.grip)),axis.lo,axis.hi)
 }
 function drive(i,a){
  const g=groups[i],ctrl=d.ctrl
  if(!g.axes){ctrl[g.grip]=a.grip;return}
  for(const axis of g.axes){
   const u=ctrl[axis.motor]
   ctrl[axis.motor]=clamp(u+clamp(target(a,axis)-u,-axis.rate,axis.rate),axis.lo,axis.hi)
  }
 }
 function released(i){
  const g=groups[i],q=d.qpos
  return g.axes?g.axes.every(j=>Math.abs(q[j.q]-j.rest)<.16):g.qs.every(j=>q[j]>.036)
 }
 return {id,dex:!!axes.length,groups,drive,target,reset,released,actual:axis=>d.qpos[axis.q],
  robotEnd:m.jnt_qposadr[joint('Rdepth')]+1,indexOf:b=>fingers.get(b)??-1}
}

export function drawRobot(T,m,scene,parts){
 // Show the mechanical risers under longer wrist attachments.
 for(let i=0;i<m.ngeom;i++){
  if(m.geom_group[i]!==1||m.geom_type[i]!==5)continue
  const a=m.geom_size.subarray(3*i,3*i+3)
  const obj=new T.Mesh(new T.CylinderGeometry(a[0],a[0],2*a[1],36).rotateX(Math.PI/2),
    new T.MeshStandardMaterial({color:0x444c50,roughness:.33,metalness:.52}))
  obj.castShadow=obj.receiveShadow=true;obj.matrixAutoUpdate=false
  scene.add(obj);parts.push([i,obj])
 }
}

export async function prepareScene(initializing,t,selection){
 const config=hardware(selection)
 // Free manipulation always uses the selected hands. Only flange tools need the mount.
 const fixed=t.mountedTool===true
 // Overlap only the selected rig's optional parts with the main download.
 const id=rigID(config,fixed)
 const parts=id==='panda-parallel'?null:resource('rigs').then(({rigs})=>
  Promise.all((rigs[id]?.parts||[]).map(resource)))
 const [runtime]=await Promise.all([initializing,parts])
 const modelSource=await prepareRig(runtime.mj,runtime.modelSource,config,fixed)
 return {...runtime,modelSource}
}
export async function pickerFor(node,hw,bi,change,locked=false){
 const {manifest}=await resource('rigs')
 for(const [field,items,label] of [['robot',manifest.arms,bi('机械臂','Arm')],['hand',manifest.hands,bi('手型','Hand')]]){
  const input=document.createElement('select')
  for(const [value,entry] of Object.entries(items))input.add(new Option(bi(entry.label,entry.en||entry.label),value))
  input.setAttribute('aria-label',label)
  input.title=node.id==='equipment'?label+bi(' · 更换会重置当前题',' · Changing resets this task'):label
  if(!Object.hasOwn(items,hw[field]))throw Error('Unknown '+field+' '+hw[field])
  input.value=hw[field];input.disabled=locked
  input.onchange=()=>{hw[field]=input.value;change()}
  node.append(input)
 }
}


// Carry the selected hardware in the link, including links copied to another session.
export function launchPicker(node,hw,bi,refresh){
 const save=()=>{
  const url=new URL(location.href)
  for(const [k,v] of Object.entries(hw))url.searchParams.set(k,v)
  history.replaceState(history.state,'',url)
  refresh()
 }
 const title=document.createElement('span')
 title.textContent=bi('设备','Hardware')
 node.append(title)
 pickerFor(node,hw,bi,save).catch(e=>{node.hidden=true;console.warn(e)})
}
