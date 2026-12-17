// Fractional requests refer to the visible waterline in the tapered glass.
// The simulation still tracks every drop in mL. Only the task accepts a band.
import {vessels,volumeAt} from './pour.mjs'

const levels={
 quarter:[.25,'倒到杯子的四分之一左右。','Fill the glass about a quarter of the way.'],
 third:[1/3,'给洗笔杯倒约三分之一杯水。','Fill the brush cup about a third of the way.'],
 half:[.5,'倒半杯水，差不多就行。','Fill the glass about halfway.'],
 full:[1,'把杯子倒满，杯口留一点空也可以。','Fill the glass. A little room at the top is fine.']
}
export function pourTarget({amount,rim=.037}){
 if(typeof amount==='number'){
  const d=Math.max(15,amount*.25)
  return {ml:amount,minMl:amount-d,maxMl:amount+d,
   goal:['倒入约 '+amount+' mL 水。','Pour about '+amount+' mL of water.']}
 }
 const [level,zh,en]=levels[amount]
 const at=h=>volumeAt(rim,vessels.floor+h*(vessels.rimHeight-vessels.floor))
 const full=level===1
 return {goal:[zh,en],ml:at(full?.92:level),minMl:at(full?.85:level-.1),maxMl:at(full?1:level+.1)}
}
export const spillLimit=30
export function judgePour(s){
 const {minMl,maxMl}=s.task
 const miss=Math.max(0,minMl-s.volume,s.volume-maxMl)
 const excess=Math.max(0,s.spill-spillLimit)
 const value=s.lifted?Math.max(0,1-miss/minMl-excess/65):0
 const reason=excess>1e-8?'spill':!s.lifted?'no-lift':miss>1e-8?'volume':
  s.cup.tilt>15||s.tilt>=90?'upright':s.flow>=1||s.drops.length?'pouring':''
 return {value,complete:!reason,reason}
}
