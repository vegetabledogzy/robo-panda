// Standalone device API. Inputs are local MJCF or URDF and in-memory assets.
// A device does not have to expose arms, a wrist, fingers, or even motors.
let next=0
export function openDevice(mj,{xml,assets={},drive}){
 const fs=mj.FS,base='/working/device-'+(++next),files=[],dirs=new Set()
 function put(path,data){
  const parts=path.split('/')
  if(!parts.every(t=>/^[\w.-]+$/.test(t)&&!['.','..'].includes(t)))throw Error('Invalid device path')
  let dir=base
  for(const name of parts.slice(0,-1)){
   dir+='/'+name
   if(!dirs.has(dir)){fs.mkdir(dir);dirs.add(dir)}
  }
  files.push(base+'/'+path);fs.writeFile(files.at(-1),data)
 }
 fs.mkdir(base);dirs.add(base)
 let m
 try{
  for(const [name,bytes] of Object.entries(assets))put(name,bytes)
  put('device.xml',xml)
  m=mj.MjModel.loadFromXML(base+'/device.xml')
  if(!m)throw Error('MuJoCo could not compile the device')
 }finally{
  for(const path of files.reverse())if(fs.analyzePath(path).exists)fs.unlink(path)
  for(const dir of [...dirs].reverse())fs.rmdir(dir)
 }
 const d=new mj.MjData(m)
 const label=(type,i)=>mj.mj_id2name(m,type,i)||'#'+i
 const motors=Array.from({length:m.nu},(_,i)=>({name:label(19,i),
  input:m.actuator_ctrllimited[i]?Array.from(m.actuator_ctrlrange.slice(2*i,2*i+2)):null,
  force:m.actuator_forcelimited[i]?Array.from(m.actuator_forcerange.slice(2*i,2*i+2)):null}))
 const joints=Array.from({length:m.njnt},(_,i)=>({name:label(3,i),type:['free','ball','slide','hinge'][m.jnt_type[i]],
   range:m.jnt_limited[i]?Array.from(m.jnt_range.slice(2*i,2*i+2)):null}))
 function command(values){
  const changes=Object.entries(values).map(([name,value])=>{
   const i=motors.findIndex(u=>u.name===name)
   if(i<0||!Number.isFinite(value))throw Error('Unknown actuator or invalid input '+name)
   const range=motors[i].input
   if(!range)throw Error('Explicit controller limits needed for '+name)
   return [i,Math.max(range[0],Math.min(value,range[1]))]
  })
  for(const [i,value] of changes)d.ctrl[i]=value
 }
 function velocity(v,w){
  if(!(drive?.radius>0&&drive.track>0&&drive.left!==drive.right))throw Error('No differential drive')
  const left=(v-w*drive.track/2)/drive.radius,right=(v+w*drive.track/2)/drive.radius
  command({[drive.left]:left,[drive.right]:right})
 }
 function reset(){mj.mj_resetData(m,d);mj.mj_forward(m,d)}
 function step(n=1){
  if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid step count')
  for(let j=0;j<n;j++)mj.mj_step(m,d)
  return {time:d.time,qpos:Array.from(d.qpos),qvel:Array.from(d.qvel),effort:Array.from(d.actuator_force)}
 }
 reset()
 return {m,d,joints,motors,command,velocity,step,reset,dispose(){d.delete();m.delete()}}
}
