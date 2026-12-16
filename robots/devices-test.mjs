import {simulator,read} from '../tools/runtime.mjs'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {localModel} from './probe.mjs'
import {fileURLToPath} from 'node:url'
import {openDevice} from './device.mjs'
const sim=await simulator()
try{
 for(const file of readdirSync(new URL('urdf/',import.meta.url)).filter(f=>f.endsWith('.urdf'))){
  const hand=openDevice(sim.mj,localModel(fileURLToPath(new URL('urdf/'+file,import.meta.url))))
  try{
   const limits=JSON.parse(read('robots/limits.json'))[file]
   assert.equal(hand.joints.length,Object.keys(limits).length)
   assert(hand.m.nmesh>0)
   for(const {name,range} of hand.joints){
    const spec=limits[name]
    assert.deepEqual(range.map(x=>x*spec.direction).sort((a,b)=>a-b),spec.urdf)
   }
   console.log('PASS URDF joints and mesh references',file)
  }finally{hand.dispose()}
 }
 const r=openDevice(sim.mj,{xml:read('robots/mobile.xml'),drive:{left:'left',right:'right',radius:.06,track:.252}})
 try{
  r.step(150);r.velocity(.21,0)
  const a=r.step(500)
  assert(a.qpos[0]>.14&&a.qpos[0]<.22&&Math.abs(a.qpos[1])<.003)
  r.velocity(0,.85)
  const b=r.step(500),yaw=2*Math.atan2(b.qpos[6],b.qpos[3])
  assert(yaw>.5&&yaw<1)
  console.log('PASS drive',a.qpos[0].toFixed(3),'m, turn',yaw.toFixed(3),'rad')
  r.velocity(5,0);assert.equal(r.d.ctrl[0],9)
  assert.throws(()=>r.command({left:0,unknown:1}));assert.equal(r.d.ctrl[0],9)
  r.reset();assert.equal(r.d.time,0)
 }finally{r.dispose()}
 // Preserve all six original actuator force ranges in native device mode.
 const dir=new URL('./source/universal_robots_ur5e/',import.meta.url)
 const assets=Object.fromEntries(readdirSync(new URL('assets/',dir)).map(n=>['assets/'+n,readFileSync(new URL('assets/'+n,dir))]))
 const arm=openDevice(sim.mj,{xml:readFileSync(new URL('ur5e.xml',dir),'utf8'),assets})
 try{
  assert.equal(arm.joints.length,6)
  assert(arm.joints.every(j=>j.range&&j.type==='hinge'))
  assert.deepEqual(arm.motors.map(a=>a.force[1]),[150,150,150,28,28,28])
  arm.command({elbow:999});assert.equal(arm.d.ctrl[2],arm.motors[2].input[1])
  arm.command({elbow:0,shoulder_pan:.15})
  const actual=arm.step(320)
  assert(actual.qpos[0]>.08&&actual.qpos[0]<.20)
  assert(actual.effort.every((u,i)=>Math.abs(u)<=arm.motors[i].force[1]))
  console.log('PASS native UR5e joints, clamping and motor force bounds')
 }finally{arm.dispose()}
 const urdf='<robot name="probe"><link name="base"/><link name="knuckle"><inertial><mass value="0.1"/><inertia ixx="0.001" iyy="0.001" izz="0.001" ixy="0" ixz="0" iyz="0"/></inertial></link><joint name="bend" type="revolute"><axis xyz="0 1 0"/><parent link="base"/><child link="knuckle"/><limit lower="-0.31" upper="1.12" effort="1" velocity="2"/></joint></robot>'
 const p=openDevice(sim.mj,{xml:urdf})
 try{assert.deepEqual(p.joints[0].range,[-.31,1.12]);assert.equal(p.motors.length,0);console.log('PASS passive URDF import')}finally{p.dispose()}
}finally{sim.dispose()}
