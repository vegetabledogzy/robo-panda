// Deterministic motion playback from trusted clicks in the practice UI.
// Event positions and scores are comparisons only. They never drive the robot.
import {openTask,readings} from '../../workshop/controls.mjs'
import {challenges} from '../../workshop/challenges.mjs'
const jog=['X− Back','X+ Forward','Y− Left','Y+ Right','Z− Lower','Z+ Raise']
const actions={'Hide digits':'hide',Magnet:'magnet',Draw:'draw',Dose:'dose','10 μL':10,'20 μL':20}
export function replay(take,runtime){
 const t=challenges(true).find(t=>t.id===take.id)
 const {s,c,skin}=openTask({...t,layoutSeed:take.seed},runtime)
 let cursor=0,submitted=false,last
 function advance(tick){
  if(tick<s.ticks)throw Error('Non-monotonic playback')
  while(cursor<take.events.length&&take.events[cursor].tick<=tick){
   const e=take.events[cursor++],key=e.key
   s.step(e.tick-s.ticks)
   if(e.tip.some((x,j)=>Math.abs(x-s.frame.tip[j])>.002)||s.score!==e.score)
    throw Error([t.id,cursor,e.tick,'drift',s.frame.tip,e.tip,s.score,e.score].join(' '))
   const i=jog.indexOf(key)
   if(i>=0)c.jog(i>>1,(i%2?1:-1)*c.step*.001)
   else if(['0.5','2','10','40'].includes(key))c.step=Number(key)
   else if(Object.hasOwn(actions,key))s.action(actions[key])
   else if(key==='Submit task'){
    if(cursor!==take.events.length||!s.passed||s.score!==100||!take.passed||take.score!==s.score)throw Error('Submission mismatch')
    const r=readings(s)
    for(const k in take.metrics)if(r[k]!==take.metrics[k])throw Error('Reading mismatch '+k)
    submitted=true
   }else throw Error('Unsupported control '+key)
   last={...e,step:c.step,amount:s.history.dose}
  }
  if(!submitted)s.step(tick-s.ticks)
  return {s,last,submitted,cursor}
 }
 return {advance,s,skin,end:take.events.at(-1).tick}
}
