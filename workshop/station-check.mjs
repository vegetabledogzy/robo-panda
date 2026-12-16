import assert from 'node:assert/strict'
import {simulator,read} from '../tools/runtime.mjs'
import {library,csv,summary} from './library.mjs'
import {openTask,readings} from './controls.mjs'
import {assessCard} from './gpu.mjs'
import {mount} from './hand.mjs'

// Exercise the same button listeners used in the DOM. No browser or GPU.
function buttons(c){
 const list=[]
 globalThis.document={createElement(type){
   const node={type,classList:{add(){}},setAttribute(){},append(){}}
   if(type==='button')list.push(node)
   return node
 }}
 try{mount(document.createElement('div'),c,(_,en)=>en,{},()=>[0,0])}finally{delete globalThis.document}
 return name=>{
  const b=list.find(x=>x.textContent===name)
  assert(b&&!b.disabled,'Missing or disabled '+name)
  b.onclick()
 }
}
const sim=await simulator()
const all=library(sim.catalog,true)
try{
 const jobs=all.filter(t=>['vise','valve','spring'].includes(t.family))
 assert.equal(jobs.length,3)
 const rows=[{}]
 for(const t of jobs){
  const {s,c}=openTask(t,{mj:sim.mj,modelSource:read('src/panda.xml.in')})
  try{
   const hit=buttons(c),act=(name,n=500)=>{hit(name);s.step(n)}
   const down='Z− Lower',up='Z+ Raise',right='Y+ Right'
   const reset=()=>{s.reset();hit(40);s.step(500);assert(!s.passed&&!s.history.fault)}
   const close=()=>act('Close')
   const yaw=(a,n)=>{c.jog(3,a*Math.PI/180);s.step(n)}
   reset()
   if(t.family==='vise'){
    const ready=()=>{close();act(down)}
    ready()
    for(let j=0;j<3;j++)act(right,600)
    assert(!s.passed&&s.frame.press>=5&&s.frame.centered)
    assert(Math.abs(s.frame.travel-.008*s.frame.angle/360)<.0001)
    act('Y− Left');act(up,800);s.step(1400)
    assert(s.passed&&s.frame.compression.every(v=>v>=5))
    rows.push(readings(s))
    reset();ready();hit(10)
    for(let j=0;j<15;j++)act(right,200)
    assert.equal(s.history.fault,'overload')
    hit(40);act('Y− Left');act(up,850);assert(!s.passed)
    reset();act(down);act(right);act('Y− Left');act(up)
    assert(s.frame.press<1&&!s.passed)
   }else if(t.family==='valve'){
    yaw(90,950)
    assert(s.history.engaged===0&&s.frame.angle<1&&!s.passed)
    reset();act(right);act(down);close()
    assert(s.frame.held)
    yaw(45,700);assert(!s.passed&&s.frame.angle>35&&s.frame.angle<53)
    yaw(45,900);act('Open');assert(!s.passed)
    act(up);assert(s.passed&&s.frame.angle>=82&&s.frame.clear)
    rows.push(readings(s))
    reset();act(right);act(down);close();yaw(45,700);act('Open');act(up,900)
    assert(!s.passed&&s.frame.angle<82)
   }else{
    const touch=()=>{close();act(right);act(down);hit(10);act(down);hit(2)}
    const withdraw=()=>{hit(40);act(up,900)}
    touch();act(down)
    assert(s.history.loaded&&!s.passed)
    assert(Math.abs(1200*s.frame.travel-s.frame.load)<.1)
    withdraw();assert(s.passed&&Math.abs(s.frame.travel)<.0005)
    rows.push(readings(s))
    reset();touch();act(down,145);withdraw()
    assert(s.history.longest>0&&!s.history.loaded&&!s.passed)
    reset();touch();hit(40);act(down);withdraw()
    assert(s.history.fault==='overload'&&!s.passed)
   }
   console.log('PASS contact, withdrawal and negative controls',t.id,rows.at(-1))
   reset()
  }finally{s.dispose()}
 }
 const table=csv(summary([all.find(t=>t.id==='pour'),...jobs],rows).rows)
 for(const key of ['peakForceN','clampN','valveDeg','strokeMm','holdMs'])assert(table.split('\n')[0].includes(key))
 for(const id of ['gpu-insert','gpu-remove','cafe-pair','cafe-offset']){
  const {s,c}=openTask(all.find(t=>t.id===id),{mj:sim.mj,modelSource:read('src/panda.xml.in')})
  try{
   const hit=buttons(c)
   function act(label,n=1,steps=400){
    for(let i=0;i<n;i++){hit(label);s.step(steps)}
   }
   s.step(300);assert(!s.passed)
   assert.equal(s.props.length,5)
   if(s.card){
    const across=s.side?'Y− Left':'Y+ Right'
    const lift=()=>{act('Z− Lower');act('Close');assert(s.frame.held);act('Z+ Raise');assert(s.history.cleared)}
    lift();act(across,5);assert(s.history.aligned)
    act('Z− Lower');assert(s.frame.inside&&!s.passed)
    act('Open');assert(!s.passed,'hand has not withdrawn')
    act('Z+ Raise',1,850)
    assert(s.passed&&s.score===100&&s.history.stops===0)
    const h={...s.history}
    for(const change of [{inside:false},{onTarget:false},{still:false},{withdrawn:false},{badImpact:true},{tipped:true},{directTouch:true}]){
     const trial={...h};assessCard(trial,{...s.frame,...change});assert(!trial.passed)
    }
    console.log('PASS',id,(s.frame.depth*1000).toFixed(2),'mm',s.frame.lean.toFixed(3),'deg')
    s.reset();lift()
    if(s.side){
     act(across,5);act('Open');act('Z+ Raise');assert(s.history.lost&&!s.passed)
    }else{
     act(across,5);hit(10);act('X+ Forward');act('Z− Lower',4)
     assert(!s.frame.onTarget&&!s.history.seated)
     act('Open');act('Z+ Raise',4);assert(!s.passed)
    }
   }else{
    if(id==='cafe-offset'){
     hit('Left');hit(10);act('Y+ Right',2);hit('Right');act('Y− Left',2)
     hit('Both');hit(40);act('X+ Forward')
    }
    const gap=s.arms[1].goal[1]-s.arms[0].goal[1]
    act('Z− Lower',2);act('Close');act('Z+ Raise',2);act('X+ Forward',6);act('Z− Lower',2)
    act('Open');act('Z+ Raise',2);s.step(700)
    assert.equal(s.arms[1].goal[1]-s.arms[0].goal[1],gap)
    assert(s.passed&&s.score===100,JSON.stringify(s.history))
    console.log('PASS',id,s.history.peakTilt.toFixed(3),'deg')
   }
  }finally{s.dispose()}
 }
}finally{sim.dispose()}
