import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {simulator,read} from '../tools/runtime.mjs'
import {register,rigID} from '../workshop/robots.mjs'
import {trial} from '../workshop/specimen.mjs'
import {tasks} from '../workshop/tasks.mjs'
import {example} from '../workshop/demo.mjs'
import {jobs} from '../workshop/industry.mjs'
import {openTask} from '../workshop/controls.mjs'
import {loadAssets,rigs,manifest} from './node.mjs'
const sim=await simulator(),{mj}=sim
loadAssets(mj)
const mm=x=>Math.round(x*10000)/10
const measurements=[]
const pours=tasks.filter(t=>t.kind==='pour'&&(process.argv.includes('--all-pours')||!t.variant))
const sourceLimits=JSON.parse(read('robots/limits.json'))
assert(Object.values(sourceLimits).every(hand=>Object.keys(hand).length>0))
try{
 for(const robot of Object.keys(manifest.arms))for(const hand of Object.keys(manifest.hands)){
  const key=rigID({robot,hand}),modelSource=register(key,rigs[key])
  const {s,c}=openTask(trial((a,b)=>b),{mj,modelSource})
  try{
   const {m,d}=s
   assert(!s.passed&&!s.frame.held&&Math.abs(s.frame.lift)<.0002)
   const position=()=>Array.from(d.xpos.subarray(3*s.sample,3*s.sample+3))
   const origin=position()
   assert(Math.hypot(...origin.map((x,i)=>x-[.12,-.13,.035][i]))<.0002)
   assert.equal(s.rig.dex,hand!=='parallel')
   if(c.dex){
    const [a,b]=s.rig.groups
    for(const [i,g] of s.rig.groups.entries()){
     const limit=sourceLimits[manifest.hands[hand].urdf[i]]
     for(const axis of g.axes){
      const x=Object.values(limit).find(u=>u.joint===axis.name)
      assert.deepEqual([axis.lo,axis.hi],x.command)
      if(x.velocityRadS)assert(axis.rate<=x.velocityRadS*.002+1e-10)
      if(x.effortNm)assert(m.actuator_forcelimited[axis.motor]&&m.actuator_forcerange[2*axis.motor+1]<=x.effortNm)
     }
    }
    for(const ax of [...a.axes,...b.axes])assert(d.qpos[ax.q]>=ax.lo-.01&&d.qpos[ax.q]<=ax.hi+.01)
    for(const g of [a,b])for(const links of g.links){
     assert(links.some(axis=>axis.tip)&&links.some(axis=>!axis.tip),'Missing curl or flex')
    }
    const ix=a.links[1][2]??a.links[1][1],old=d.qpos[ix.q],index=a.axes.indexOf(ix)
    c.joint(index,100)
    assert.equal(c.target(index),ix.hi)
    s.step(1)
    assert(Math.abs(d.ctrl[ix.motor]-old)<.006)
    s.step(130)
    assert(d.qpos[ix.q]-old>.1)
    assert(Math.abs(d.ctrl[b.axes[index].motor]-b.axes[index].rest)<1e-6)
    c.joint(index,-100)
    assert.equal(c.target(index),ix.lo)
    c.grip(0);s.reset()
    c.select(2);c.digit(1,.5,true)
    assert.equal(c.positions(0,true)[1],.5);assert.equal(c.positions(1,true)[1],.5)
    assert.equal(c.positions(0)[1],0)
    c.select(0);c.grip(0);s.reset()
   }
   // Monitor all hinge joints throughout the motion. Soft constraints
   // can deviate from commanded bounds, so keep the two values separate.
   let maxTravelExcessRad=0,peakSpeedRadS=0
   const joints=Array.from({length:m.njnt},(_,i)=>i).filter(i=>m.jnt_type[i]===3&&m.jnt_limited[i])
   const indices=joints.map(i=>[m.jnt_qposadr[i],m.jnt_dofadr[i],m.jnt_range[2*i],m.jnt_range[2*i+1]])
   function advance(n){
    for(let i=0;i<n;i++){
     s.step(1)
     const q=d.qpos,v=d.qvel
     for(const [pos,vel,lo,hi] of indices){
      maxTravelExcessRad=Math.max(maxTravelExcessRad,lo-q[pos],q[pos]-hi)
      peakSpeedRadS=Math.max(peakSpeedRadS,Math.abs(v[vel]))
     }
    }
   }
   c.jog(2,-.11);advance(800)
   assert(!s.passed)
   c.grip(1);advance(350)
   const before=position()
   c.jog(2,.07);advance(600)
   const raised=position(),lift=mm(s.frame.lift),mask=s.frame.mask
   console.log(key,'lift',lift,'mm, mask',mask,'stops',s.history.stops)
   assert.equal(s.history.stops,0)
   assert((mask&3)===3&&!s.frame.support&&lift>40,key+' contact')
   assert(Math.hypot(raised[0]-origin[0],raised[1]-origin[1])<.012,key+' excessive lateral drift')
   assert(raised[2]-before[2]>.04,key+' follows tool')
   advance(650)
   assert(s.passed&&s.frame.held,key+' hold')
   c.grip(0);advance(700)
   assert(!s.frame.held&&s.frame.lift<.002,key+' release')
   assert([...d.qpos,...d.qvel].every(Number.isFinite))
   measurements.push({robot,hand,peakSpeedRadS:+peakSpeedRadS.toFixed(4),maxTravelExcessRad:+maxTravelExcessRad.toFixed(6),liftMm:lift,xyShiftMm:mm(Math.hypot(raised[0]-origin[0],raised[1]-origin[1])),held:!!s.passed,released:!s.frame.held})
  }finally{s.dispose()}
  for(const pour of pours){
   const {s:water,c:control}=openTask(pour,{mj,modelSource})
   try{
    assert(!water.lifted&&!water.passed&&water.rig.released(0)&&water.rig.released(1),key+' empty hands')
    for(const side of [1,0]){
     control.select(side)
     assert.equal(control.enabled(),hand!=='parallel',key+' hand '+side)
    }
    const play=example(water)
    for(let i=0;i<2100&&!play();i++)water.step(5)
    assert(water.lifted&&water.passed,key+' pickup and '+pour.id)
    console.log('PASS',key,'pickup and',pour.id)
   }finally{water.dispose()}
  }
  for(const [id,t] of Object.entries(jobs)){
   const {s,c}=openTask({source:'station',id,family:t.family},{mj,modelSource})
   try{
    s.step(300)
    const label=key+' '+id
    assert(!s.passed&&!s.history.fault&&!s.frame.contact&&!s.history.peak,label+' initial contact')
    assert(!s.history.engaged&&Math.abs(s.frame.pos)<.001,label+' passive motion')
    const z=s.tcp[0][2]
    c.jog(2,.01);s.step(300)
    assert(Math.abs(s.tcp[0][2]-z-.01)<.001&&!s.history.peak,label+' clear approach')
   }finally{s.dispose()}
  }
  if(hand==='dex3'){
   const {s,c}=openTask({source:'station',id:'gpu-insert',family:'gpu'},{mj,modelSource})
   try{
    // A long finger can hit the card before the wrist reaches its
    // setpoint. The history must survive both release and withdrawal.
    c.jog(2,-.04);s.step(450)
    assert(s.history.stops&&s.history.fault&&!s.passed)
    const stop=s.tcp[0][2]
    c.grip(0);c.jog(2,.045);s.step(410)
    assert(s.tcp[0][2]>stop+.04&&s.rig.released(0)&&s.history.fault)
    s.reset()
    // Start from a new approach. Use the exact 5° increments of the GUI.
    c.jog(1,.01);s.step(200);c.jog(2,-.014);s.step(450)
    c.grip(1);s.step(350)
    for(const name of ['thumb2','index1','middle1']){
     const j=c.axes().findIndex(a=>a.name===name)
     for(let i=0;i<2;i++){c.joint(j,(name==='thumb2'?1:-1)*Math.PI/36);s.step(120)}
    }
    c.jog(2,.06);s.step(500)
    assert(s.frame.held&&s.frame.raised&&!s.history.fault&&!s.passed)
    console.log('PASS',key,'card contact, retreat and fingertip lift')
   }finally{s.dispose()}
  }
  if(hand!=='parallel'){
   const fixed=key+'-tool'
   const {s,c}=openTask({source:'motion',id:'wipe',kind:'wipe'},{mj,modelSource:register(fixed,rigs[fixed])})
   try{assert(!c.enabled());c.select(1);assert(c.enabled());s.step(40);assert(!s.passed)}
   finally{s.dispose()}
  }
 }
 const report={model:'simulation-only',fixture:'grasp-check',massGrams:48,stepSeconds:.002,cycle:[['zMm',-110,800],['close',1,350],['zMm',70,600],['hold',1,650],['open',0,700]],measurements}
 if(process.argv.includes('--report'))writeFileSync(new URL('grasp-results.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(measurements))
}finally{sim.dispose()}
