import {timeline} from './timeline.mjs'
import {replay} from './replay.mjs'
import {simulator,read} from '../../tools/runtime.mjs'
const sim=await simulator()
try{
 for(const id of ['pipette','jam','probe','recall']){
  const take=JSON.parse(read('media/agent/takes/'+id+'.json'))
  const run=replay(take,{mj:sim.mj,modelSource:read('src/panda.xml.in')})
  try{
   const first=take.events[0].tick
   const frames=timeline(id,(run.end-first)/500)
   let cursor=0,state
   for(const t of frames){
    const tick=first+Math.round(500*t)
    state=run.advance(tick)
    // One video frame spans 20 physical ticks. Catch any edit that
    // skips over an input, even when the resulting score still matches.
    if(state.cursor!==cursor){
     if(state.cursor!==cursor+1||tick-state.last.tick>=20)throw Error('Missing input frame '+id+' '+cursor)
     cursor=state.cursor
    }
   }
   if(!state.submitted||take.id!==id||cursor!==take.events.length)throw Error('Incomplete take')
   console.log(id,cursor,'inputs',state.s.score,'/ 100',frames.length,'frames',frames.length/25,'s')
  }finally{run.s.dispose()}
 }
}finally{sim.dispose()}
