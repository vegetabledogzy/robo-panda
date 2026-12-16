// Run from the repository root with node workshop/service/check.mjs.
import assert from 'node:assert/strict'
import {simulator,read} from '../../tools/runtime.mjs'
import {assess,create} from './bench.mjs'
const {mj,dispose}=await simulator()
const source=read('src/panda.xml.in')
function trial(kind,run){
  const s=create(mj,source,kind)
  try{
    const by=(axis,mm,n=700,arm=2)=>{s.move(arm,axis,mm/1000);s.step(n)}
    const z=mm=>by(2,mm)
    const advance=()=>by(0,240,1730)
    const hold=()=>{z(-80);s.grip(2,1);s.step(350);assert.equal(s.frame.mask,15)}
    const lift=()=>{hold();z(80);assert(s.history.carrying)}
    const deliver=()=>{lift();advance();assert(s.history.across)}
    run(s,{by,z,advance,hold,lift,deliver})
  }finally{s.dispose()}
}
try{
  trial('pair',(s,{by,z,advance,hold,lift,deliver})=>{
    s.step(1700)
    assert(!s.history.passed && !s.history.grasped && s.frame.onDeck)
    assert.throws(()=>s.move(2,2,NaN))
    assert.throws(()=>s.grip(1,Infinity))
    assert.equal(s.move(2,2,.0005),.0005)
    s.step(200)
    assert(Math.abs(s.tcp[0][2]-.1205)<.001)
    s.reset()
    // Exact sequence available on the default panel. No write to body states.
    const button=(axis,x)=>by(axis,x,340)
    for(let j=0;j<2;j++)button(2,-40)
    s.grip(2,1);s.step(380)
    for(let j=0;j<2;j++)button(2,40)
    for(let j=0;j<6;j++)button(0,40)
    for(let j=0;j<2;j++)button(2,-40)
    assert(s.history.landed && !s.history.passed)
    s.grip(2,0);s.step(400)
    assert(!s.history.passed,'Must withdraw')
    for(let j=0;j<2;j++)button(2,40)
    s.step(400)
    assert(s.history.passed && s.history.stops===0)
    console.log('PASS · two cups, 16 moves, tilt',s.history.peakTilt.toFixed(2),'deg')
    const final={...s.frame},h={...s.history}
    // Valid placement alone, a single frame on the mat, or support by a
    // finger must never satisfy the handover condition.
    for(const override of [{onDeck:false},{clear:false},{rest:false},{placed:false},{onMat:false}]){
      assess(h,{...final,...override});assert(!h.passed && !h.settled)
    }
    for(let i=0;i<299;i++)assess(h,final)
    assert(!h.passed)
    assess(h,final);assert(h.passed)
    for(const flag of ['across','landed']){
      const fake={...h,[flag]:false};assess(fake,final);assert(!fake.passed)
    }
    for(const event of [{shift:.015},{cupHit:true},{cupTilt:16},{hardLanding:true},{railHit:true,impact:true}]){
      const fault={...h}
      assess(fault,{...final,...event})
      for(let i=0;i<420;i++)assess(fault,final)
      assert(!fault.passed)
    }
    console.log('PASS · false landings, incomplete hold, disturbed cup and impact rejected')
    s.reset();assert(!s.history.grasped && !s.history.passed && !s.history.strike)
    hold();by(0,120,1050)
    assert(!s.history.across && !s.history.passed && s.frame.x<.145)
    assert(s.history.strike || s.history.stops>0)
    console.log('PASS · rail blocks dragging on table')
    s.reset();deliver();s.grip(2,0);s.step(700);z(80)
    assert((s.history.lost||s.history.dropped)&&!s.history.passed)
    console.log('PASS · releasing in midair rejected')
    s.reset();z(-80);s.grip(0,1);s.step(500)
    assert.equal(s.frame.mask,3);by(2,110,1100,0)
    assert(!s.history.carrying && !s.history.across && !s.history.passed)
    console.log('PASS · one hand rejected, cup displacement', (s.history.peakShift*1000).toFixed(2),'mm')
  })
  trial('offset',(s,{by,z,deliver})=>{
    by(1,20,370,0);by(1,-20,370,1);by(0,40)
    deliver()
    s.speed=.035
    z(-80);s.step(1000)
    s.grip(2,0);s.step(500);z(80);s.step(1200)
    assert(s.history.passed)
    console.log('PASS · different pick points, single asymmetric load, released and settled')
  })
}finally{dispose()}
