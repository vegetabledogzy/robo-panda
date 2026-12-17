import {judgePour,spillLimit} from './volume.mjs'
import {feedback} from './feedback.mjs'
// Run with Node 22+ from a checkout. Uses the same versioned WASM pack as the site.
import assert from 'node:assert/strict';
import {simulator,read} from '../tools/runtime.mjs';
import {spawn} from './engine.mjs';
import {tasks,rooms,skills} from './tasks.mjs';
import {cupState,jugState,vessels,depthFor} from './pour.mjs';
import {example} from './demo.mjs';
import {library,acceptsVersion,resolve,subsets,summary,csv,runURL} from './library.mjs';

const {mj,catalog,dispose}=await simulator();
const all=library(catalog);
assert.equal(all.length,115);
for(const v of [null,'practice-1','practice-5.1','practice-5.2','practice-5.3','practice-5.4',new URL(runURL(all,'zh')).searchParams.get('v')])assert(acceptsVersion(v))
assert(!acceptsVersion('practice-unknown'))
const main=subsets(all,{set:'main'}),archive=subsets(all,{set:'archive'})
assert.equal(main.length,28)
assert.equal(archive.length,87)
assert.equal(new Set([...main,...archive]).size,all.length)
assert.equal(subsets(all,{set:'legacy'}).length,107)
assert.equal(main.filter(t=>t.source==='challenge').length,8)
const field=subsets(all,{set:'field'});
assert.equal(field.length,11);
assert.deepEqual(subsets(all,{set:'industrial'}).map(t=>t.id),['vise-clamp','valve-turn','spring-test']);
assert.equal(new Set(field.map(t=>t.family)).size,11);
assert.deepEqual(field.filter(t=>t.skills.includes('pnp')).map(t=>t.id),['pour']);
const upright=jugState(0,240)
assert(Math.abs(upright.level-.00024/(Math.PI*vessels.jugRadius**2))<1e-10)
assert.equal(jugState(Math.PI/9,240).head,0)
const inverted=jugState(Math.PI,100)
assert(inverted.head>.024&&inverted.cz>0&&jugState(Math.PI,0).head===0)
assert(Math.abs(jugState(1.571,120).head-jugState(1.570,120).head)<.0002)
assert(jugState(35*Math.PI/180,240).head>0&&jugState(35*Math.PI/180,190).head===0)
assert.equal(cupState(.037,[0,0,1],120).level,depthFor(.037,120))
assert(cupState(.037,[0,Math.sin(1.35),Math.cos(1.35)],120).capacity<120)
assert.equal(cupState(.037,[0,0,-1],120).capacity,0)
assert.equal(new Set(all.map(t=>t.id)).size,115);
for(const t of all){
 assert(rooms[t.room]&&t.skills.every(k=>skills[k])&&t.family&&t.rule&&t.title,t.id)
}
assert.deepEqual(['core','motion','table','desk','station'].map(pool=>subsets(all,{pool}).length),[48,42,6,4,7]);
assert.equal(subsets(all,{set:'everyday'}).length,6);
assert.equal(subsets(all,{set:'sampler'}).length,7);
assert.equal(subsets(all,{skill:'flex'}).length,6);
assert.deepEqual(subsets(all,{room:'factory',skill:'flex'}).map(t=>t.id),['rag']);
assert.deepEqual(resolve(all,new URL(runURL(all,'zh')).searchParams.get('ids')),all);
assert.deepEqual(resolve(all,'bad-id,pour'),[]);
const set=resolve(all,'fold,fold,desk-select,table-breakfast,cups');
const r=summary(set,[{status:'submitted',score:100,seconds:7,panel:'drag'},{status:'skipped'},{status:'submitted',score:33,panel:'xyz',seconds:10}]);
assert.deepEqual([r.total,r.passed,r.submitted,r.skipped,r.pending],[4,1,2,1,1]);
assert.equal(r.skill.flex.passed,1);assert.equal(r.room.kitchen.total,2);
assert.equal(csv(r.rows).split('\r\n').length,5);
assert.equal(csv([{name:'a,"b"'}]),'\ufeff"name"\r\n"a,""b"""');
console.log('OK',all.length,'unique layouts,',new Set(all.map(t=>t.family)).size,'families, filters, sharing and reporting');
const pours=tasks.filter(t=>t.kind==='pour')
assert.equal(pours.length,6)
for(const task of pours){
 const {minMl,maxMl,ml}=task
 assert(0<minMl&&minMl<ml&&ml<maxMl&&ml<=vessels.initialMl)
 assert(!task.goal.some(text=>/±|–|spill|洒出/.test(text)))
 if(typeof task.amount==='number'){
  assert.deepEqual([minMl,maxMl],[task.amount*.75,task.amount*1.25])
 }else{
  const height=volume=>depthFor(task.rim??.037,volume)/(vessels.rimHeight-vessels.floor)
  const f={quarter:.25,third:1/3,half:.5,full:1}[task.amount]
  assert(Math.abs(height(minMl)-(f===1?.85:f-.1))<1e-6)
  assert(Math.abs(height(maxMl)-Math.min(f+.1,1))<1e-6)
 }
 const state={task,arms:[],id:'pour',lifted:true,volume:ml,spill:12,tilt:12,cup:{tilt:0},drops:[],flow:0}
 for(const volume of [minMl,ml,maxMl]){
  const outcome=judgePour({...state,volume})
  assert(outcome.complete&&outcome.value===1)
 }
 for(const [change,reason] of [[{volume:0},'volume'],[{lifted:false},'no-lift'],[{flow:10},'pouring'],[{spill:60},'spill'],[{cup:{tilt:80}},'upright']]){
  const test={...state,...change}
  assert.equal(judgePour(test).complete,false)
  if(!test.lifted)assert.equal(judgePour(test).value,0)
  assert.equal(feedback(test).reason,reason)
 }
}
console.log('PASS broad water targets, full credit throughout each band and consistent feedback')
const source=read('src/panda.xml.in');
for(const t of tasks){
 const s=spawn(mj,source,t.id);
 try{
  if(t.kind==='pour'){
   assert(s.arms.every((arm,i)=>!arm.grip&&s.rig.released(i)))
   assert(!s.lifted&&!s.contact&&Math.abs(s.d.xpos[s.fluid.jug*3+2]-.062)<.001)
   assert(s.cup.tilt<.2&&Math.hypot(s.cup.base[0]-(t.cx??.13),s.cup.base[1]-(t.cy??.104))<.001,t.id+' cup moved during initialization');
   assert(Math.abs(s.payloadKg-.458)<1e-6&&Math.abs(s.receiverKg-.116)<1e-6)
  }
  s.step(250);
  for(const p of s.props){
   const [x,y,z]=s.d.xpos.subarray(3*p.id,3*p.id+3)
   assert(Math.hypot(x-p.x,y-p.y,z-p.z)<.003,t.id+' '+p.key+' moved before controls')
  }
  assert(!s.passed,t.id+' passed on idle');
  const play=example(s);
  for(let i=0;i<2400&&!play();i++)s.step(5);
  assert(s.passed&&s.score===100,t.id+' did not complete ('+s.score+')');
  if(t.kind==='pour')assert(s.lifted&&Math.abs(s.volume+s.remaining+s.spill-240)<1e-6,t.id+' unaccounted water');
  if(t.kind==='fold')assert(!s.cloth.held.some(Boolean)&&s.cloth.coverage>.87);
  if(t.kind==='drawer')assert(s.peak>0&&s.open<.004);
  if(t.kind==='seal'||t.kind==='ink')assert(s.marks.length>20);
  if(t.id==='seal'){
   s.reset()
   const [x,y]=s.task.start
   s.command(x,y,0);s.step(600)
   assert(s.nozzle.clearance>0&&s.nozzle.clearance<.003)
   const jaws=s.rig.groups[0].qs.map(q=>s.d.qpos[q])
   assert(jaws.every(q=>q>=.016&&q<.0162),'holder must seat between both pads')
   // Apply an unsafe target below the GUI limit to exercise the actual contact solver.
   s.arms[0].goal[2]=.050
   for(let k=0;k<100;k++){s.step(5);assert(s.nozzle.clearance>=0)}
   s.valve=true;s.step(150)
   assert(s.contact&&!s.drawing&&s.marks.length===0,'cannot lay a bead under load')
   s.command(x,y,.085);s.step(500);s.valve=true;s.step(100)
   assert(!s.drawing&&s.marks.length===0,'cannot dispense from height')
   s.command(.284,y,.057);s.step(650);s.valve=true;s.step(100)
   assert(!s.nozzle.over&&!s.drawing&&s.marks.length===0,'cannot draw in air')
   console.log('PASS seal clamp, below-surface command, excessive height and off-plate')
  }
  if(t.kind==='insert'){
   assert(s.depth>=.044&&s.seatLoad>.05)
   if(t.id==='insert'){
    s.command(.131,.052,.094,0);s.step(650)
    assert(s.depth>.044&&!s.passed&&s.seatLoad===0,'a key hovering above the seat cannot pass')
    s.command(.131,.052,.16,0);s.step(650)
    s.command(.146,.052,.16,0);s.step(410)
    s.command(.146,.052,.091,0);s.step(850)
    assert(s.depth<.044&&!s.passed,'a blocked corner cannot pass')
   }
  }
  if(t.kind==='wipe')assert(s.clean>=.95);
  if(t.id==='wipe'){
   const mug=s.props.find(p=>p.key==='mug')
   const offset=()=>Math.hypot(s.d.xpos[3*mug.id]-mug.x,s.d.xpos[3*mug.id+1]-mug.y)
   assert(offset()<.003,'Demo hit the mug')
   s.reset();s.command(.08,-.188,.043);s.step(450);s.command(.247,-.188,.043);s.step(700)
   assert(offset()>.025&&!s.passed,'Cup must move when hit by the cleaning pad')
   console.log('PASS cup stayed put during cleaning, moved',Math.round(offset()*1000),'mm on contact')
  }
  if(!t.variant){
   s.reset();assert(!s.passed);
   if(t.kind==='pour'){
    // Closing and tilting an empty hand cannot operate the freestanding pitcher.
    const height=()=>s.d.xpos[s.fluid.jug*3+2]
    s.arms[0].grip=1;s.command(.004,-.115,.219,65);s.step(950)
    assert(!s.lifted&&s.spill===0&&s.volume===0&&Math.abs(height()-.062)<.001)
    function pickup(){
     s.reset()
     const go=example(s)
     while(s.time<3.4){go();s.step(5)}
     assert(s.lifted&&height()>.15&&s.volume===0&&s.spill===0)
    }
    pickup()
    s.command(.13,-.13,.17);s.step(430);s.command(.13,.1,.17);s.step(740)
    assert(Math.hypot(s.cup.base[0]-t.cx,s.cup.base[1]-t.cy)>.025&&!s.passed,'cup not responding to impact')
    pickup()
    s.command(.13,-.043,.24);s.step(650)
    assert.equal(s.volume+s.spill+s.drops.length,0)
    s.command(.13,-.043,.24,24);s.step(500)
    assert(Math.abs(s.tilt-24)<2&&s.flow===0&&s.volume===0)
    s.command(.13,-.043,.24,70);s.step(850)
    assert(s.flow>0&&s.volume>0&&s.tilt>60&&!s.passed)
    assert(Math.abs(s.m.body_mass[s.fluid.payload]-s.remaining*.001)<1e-6)
    assert(Math.abs(s.m.body_mass[s.fluid.fill]-s.volume*.001)<1e-6)
    assert(Math.abs(s.volume+s.remaining+s.spill+s.drops.reduce((sum,p)=>sum+p.ml,0)-240)<1e-6)
    const before=s.volume
    s.step(100);assert(s.volume>before&&s.flow>0,'tilt must persist until commanded back')
    s.command(.13,-.043,.24,0);s.step(800)
    assert(s.tilt<1&&!s.drops.length&&s.flow===0)
    pickup();s.command(.13,-.043,.24);s.step(650)
    s.command(.13,-.043,.24,80);s.step(4500)
    assert(!s.passed&&s.volume>t.maxMl&&s.tilt>70,'no automatic cutoff or return')
    pickup();s.command(.05,-.175,.24,0,false,38);s.step(650)
    assert(Math.abs(s.heading-38)<2)
    s.command(.05,-.175,.24,74,false,38)
   }
   if(t.kind==='fold'){
    const heights=s.arms.map(a=>a.goal[2]);s.release();
    assert.deepEqual(s.arms.map(a=>a.goal[2]),heights,'opening the grippers must not move the arms')
   }
   if(t.kind==='seal')s.command(.124,0,.057,0,true);
   if(t.kind==='insert')s.command(.134,.055,.093,-36);
   if(t.kind==='wipe')s.command(.20,.05,.13);
   if(t.kind==='ink')s.command(.05,.05,.038);
   if(t.kind==='drawer')s.command(.28,-.01,.066);
   s.step(1500);assert(!s.passed,'Invalid action passed '+t.id);
   if(t.kind==='pour')assert(s.spill>spillLimit);
   if(t.kind==='wipe')assert.equal(s.clean,0)
  }
 }finally{s.dispose()}
}
dispose();console.log('OK',tasks.length,'idle tests and demonstrations, plus 7 negative controls');
