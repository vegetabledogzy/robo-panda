// Inspect a trusted local robot model without rendering or enabling a policy.
import {readFileSync} from 'node:fs'
import {resolve,dirname,extname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {simulator} from '../tools/runtime.mjs'
import {openDevice} from './device.mjs'

export function localModel(path){
 const base=dirname(resolve(path)),assets={}
 let xml=readFileSync(path,'utf8')
 const urdf=extname(path)==='.urdf'
 if(urdf){
  // MuJoCo strips URDF directories. Resolve the explicit local files first.
  xml=xml.replace(/<mesh\b([^>]*?)filename="([^"]+)"/g,(_,attrs,file)=>{
   const name=basename(file),bytes=readFileSync(resolve(base,file))
   if(assets[name]&&!assets[name].equals(bytes))throw Error('Ambiguous name '+name)
   assets[name]=bytes
   return '<mesh'+attrs+'filename="'+name+'"'
  })
  if(!xml.includes('<mujoco'))xml=xml.replace(/<robot\b[^>]*>/,tag=>tag+'<mujoco><compiler discardvisual="false" balanceinertia="true"/></mujoco>')
 }else{
  const dir=xml.match(/meshdir="([^"]+)"/)?.[1]||'.'
  for(const [,file] of xml.matchAll(/<mesh\b[^>]*?\bfile="([^"]+)"/g)){
   const item=[dir,file].join('/').split('/').filter(k=>k&&k!=='.').join('/')
   assets[item]=readFileSync(resolve(base,item))
  }
 }
 return {xml,assets}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const paths=process.argv.slice(2)
 if(!paths.length)throw Error('Specify a local MJCF or URDF')
 const sim=await simulator()
 try{
  for(const path of paths){
   const robot=openDevice(sim.mj,localModel(path))
   try{
    console.log(JSON.stringify({path,joints:robot.joints,actuators:robot.motors,meshes:robot.m.nmesh}))
   }finally{robot.dispose()}
  }
 }finally{sim.dispose()}
}
