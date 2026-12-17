// Fixture geometry is in mm. The probe is fixed 60 mm along the measured
// local tool axis. No score reads a command, target position or render frame.
import {station} from './station.mjs'

export const offsetY=-85
export const wells=[[55,-45],[55,35],[55,115],[145,-45],[145,35],[145,115]]
export const source=[105,-145], targets=[10,0,30,0,20,0]
export const pads=[-100,0,100, -100,0,100].map((y,i)=>[i<3?55:155,y])
export const pins=[-120,-40,40,120].map(y=>[130,y])
export const track=[[155,-120],[55,-120],[55,0],[155,0],[155,120]]
export const stacks=[[105,-130],[105,0],[105,130]]
export const delivery=[[105,-115],[105,115]], machine=[[70,-45],[70,115]]
export const switches=[[175,-115],[175,115]], diverter=[180,0]
export const magnetic=id=>['hanoi','jam','handover'].includes(id)
const distance=([x,y],p)=>Math.hypot(x-p[0],y-p[1])
const near=(arr,p,r)=>arr.findIndex(a=>distance(a,p)<=r)
const between=(n,a,b)=>n>=a&&n<=b
const fail=(h,code)=>{h.fault??=code;h.passed=false}
function shuffled(values,seed){
 // A reset reuses the same layout, including any shuffled test points.
 let n=seed>>>0
 for(let i=values.length-1;i>0;i--){
  n=(Math.imul(n,1664525)+1013904223)>>>0
  const j=Math.floor((n/4294967296)*(i+1))
  ;[values[i],values[j]]=[values[j],values[i]]
 }
 return values
}
function initial(id,seed){
 switch(id){
 case 'pipette':return {dose:10,volume:0,fill:targets.map(()=>0),drop:null}
 case 'recall':return {hidden:false,keys:shuffled([1,2,3,4,5,0],seed),count:0}
 case 'diagnosis':return {volts:shuffled([3.29,.18,3.31,3.27],seed),seen:new Set(),reading:null,contact:-1,dwell:0}
 case 'probe':return {gate:-1,deviation:0}
 case 'sorter':return {belt:shuffled([true,true,false,false,true],seed),started:false,time:0,index:0,routed:false}
 case 'hanoi':return {slots:[[3,2,1],[],[]],moves:0}
 case 'jam':return {slots:[[1],[]],phase:0,spin:1,angle:0}
 case 'handover':return {slots:[[1],[]],clock:0,ready:false}
 }
}
function dose(h,p,op){
 if([5,10,20].includes(op)){h.dose=op;return}
 if(op==='draw'){
  if(distance(source,p)>18||!between(p[2],31,49))return fail(h,'dry')
  if(h.volume+h.dose>30)return fail(h,'capacity')
  h.volume+=h.dose
 }
 if(op==='dose'){
  if(h.volume<h.dose)return fail(h,'dry')
  const i=near(wells,p,11)
  if(i<0||!between(p[2],46,64))return fail(h,'miss-well')
  h.volume-=h.dose
  h.fill[i]+=h.dose
  h.drop={i,life:90,z:p[2]}
  if(h.fill[i]>targets[i])fail(h,'excess')
 }
}
function trace(h,p){
 const last=track.length-1
 if(h.gate===last)return
 if(h.gate<0){
  if(distance(track[0],p)<=3&&Math.abs(p[2]-35)<=2.5)h.gate=0
  return
 }
 const a=track[h.gate],b=track[h.gate+1]
 const dx=b[0]-a[0],dy=b[1]-a[1]
 const u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
 const error=distance([a[0]+dx*u,a[1]+dy*u],p)
 h.deviation=Math.max(h.deviation,error)
 if(error>3||Math.abs(p[2]-35)>2.5)return fail(h,'channel')
 // A tolerance region at each corner allows settling before the next leg.
 if(distance(b,p)<=3)h.gate++
}
function tap(h,p,points,r){
 if(p[2]>65){h.pressed=null;return -1}
 if(p[2]>40)return -1
 const i=near(points,p,r)
 if(i<0||p[2]<28){fail(h,'strike');return -1}
 if(h.pressed!=null){
  if(h.pressed!==i)fail(h,'lift-key')
  return -1
 }
 h.pressed=i
 return i
}
function diagnose(h,p){
 const i=near(pins,p,10)
 if(p[2]<28||p[2]<36&&i===-1)return fail(h,'strike')
 if(i<0||p[2]>36){h.contact=-1;h.reading=null;h.dwell=0;return}
 if(i!==h.contact){h.dwell=0;h.contact=i}
 if(++h.dwell>=150){h.seen.add(i);h.reading=h.volts[i]}
}
export function parcelY(h,i){return (h.time-2000-3000*i)*.04}
function belt(h,p){
 const press=tap(h,p,[diverter],19)===0
 if(!h.started||h.index===h.belt.length)return
 h.time++
 const y=parcelY(h,h.index)
 if(press){
  if(!h.belt[h.index]||h.routed||Math.abs(y)>23)return fail(h,'diverter')
  h.routed=true
 }
 if(y>23){
  if(h.belt[h.index]&&!h.routed)return fail(h,'missed')
  h.routed=false
  h.index++
 }
}
const places={hanoi:stacks,jam:machine,handover:delivery}
export const floorAt=(h,i)=>15+20*h.slots[i].length
function magnet(id,h,p){
 const i=near(places[id],p,8)
 if(i<0)return fail(h,'alignment')
 const slot=h.slots[i],z=floorAt(h,i)
 if(!h.carried){
  if(!slot.length||!between(p[2]-z,-3,6))return fail(h,'alignment')
  if(id==='jam'&&h.phase!==2)return fail(h,'interlock')
  if(id!=='hanoi'&&i!==0)return fail(h,'alignment')
  h.carried=slot.pop();h.origin=i;h.clear=false
 }else{
  if(!h.clear||!between(p[2]-20-z,-3,6)||i===h.origin)return fail(h,'landing')
  if(slot.at(-1)<h.carried)return fail(h,'order')
  if(id==='handover'&&(!h.ready||h.speed>5))return fail(h,'signal')
  slot.push(h.carried);h.carried=0
  if(id==='hanoi')h.moves++
  if(id==='jam')h.phase=3
 }
}
function transport(id,h,p){
 const z=p[2],at=places[id]
 if(id==='jam'){
  if((h.phase<2||h.phase===4)&&p[0]<120&&Math.abs(p[1]+45)<75&&z<80)return fail(h,'interlock')
  if(h.phase===1){
   h.spin=Math.max(0,h.spin-.001)
   if(!h.spin)h.phase=2
  }
  if(h.phase===4)h.spin=1
  h.angle+=h.spin*.014
  if(p[0]>140){
   const i=tap(h,p,switches,19)
   if(i===0&&h.phase===0)h.phase=1
   if(i===1){if(h.phase!==3||!h.retracted)return fail(h,'interlock');h.phase=4}
  }
  if(h.phase===3&&z>85)h.retracted=true
 }
 if(id==='handover'){
  if(h.carried)h.clock++
  h.ready=h.clock%5500>=2000
  if(!h.slots[1].length&&distance(p,at[1])<57&&z<80){
   if(!h.ready||h.speed>40)return fail(h,'signal')
  }
 }
 if(h.carried&&z>100)h.clear=true
 if(id==='jam'&&distance(p,[65,-116])<44&&z<(h.carried?50:30))return fail(h,'strike')
 for(let i=0;i<at.length;i++){
  const d=distance(p,at[i])
  const top=floorAt(h,i)
  const bottom=z-(h.carried?20:0)
  if(d<50&&bottom<top-3)return fail(h,'strike')
  if(h.carried&&d>12&&(i===h.origin&&!h.clear||d<93&&bottom<top+4))return fail(h,'strike')
 }
}
function operate(id,h,p,op){
 switch(id){
 case 'pipette':dose(h,p,op);break
 case 'recall':if(op==='hide')h.hidden=true;break
 case 'diagnosis':
  if(Number.isInteger(op)&&op>=0&&op<4){
   if(h.seen.size!==4||h.volts[op]>=1)fail(h,'diagnosis')
   else h.isolated=op+1
  }
  break
 case 'sorter':if(op==='start')h.started=true;break
 default:if(op==='magnet'&&magnetic(id))magnet(id,h,p)
 }
}
function measure(id,h,p){
 const up=p[2]>85
 if(p[2]<4)return fail(h,'strike')
 switch(id){
 case 'pipette':{
  if(h.drop&&!--h.drop.life)h.drop=null
  if(p[2]<45&&(distance(source,p)>21||p[2]<26))return fail(h,'strike')
  if(p[2]<56&&between(distance(source,p),22,29))return fail(h,'strike')
  h.progress=Math.round(h.fill.reduce((n,v)=>n+v,0)*1.5)
  h.passed=up&&!h.drop&&!h.volume&&h.fill.every((v,i)=>v===targets[i])
  break
 }
 case 'probe':
  trace(h,p)
  h.progress=Math.max(0,h.gate+1)*18
  h.passed=up&&h.gate===track.length-1
  break
 case 'recall':{
  const key=tap(h,p,pads,19)
  if(key>=0){
   if(!h.hidden||h.keys[key]!==h.count+1)return fail(h,'sequence')
   h.count++
  }
  h.progress=h.count*18
  h.passed=h.count===5&&p[2]>65
  break
 }
 case 'diagnosis':
  diagnose(h,p)
  h.progress=h.seen.size*20
  h.passed=!!h.isolated&&up
  break
 case 'sorter':
  belt(h,p)
  h.progress=h.index*18
  h.passed=h.index===h.belt.length&&p[2]>65
  break
 default:
  transport(id,h,p)
  if(id==='jam'){h.progress=h.phase*22;h.passed=h.phase===4&&up}
  if(id==='handover'){h.progress=h.slots[1].length?90:h.carried?40:0;h.passed=!!h.slots[1].length&&up}
  if(id==='hanoi'){
   h.progress=h.slots[2].filter((d,i)=>d===3-i).length*30
   if(h.moves>=7&&h.slots[2].length!==3)return fail(h,'move-limit')
   h.passed=h.slots[2].length===3&&up
  }
 }
}
export function challengeStation(mj,xml,t){
 const {id,room,layoutSeed=0}=t
 const start=i=>i?[.06,.305,.2]:[.105,-.28,.175]
 return station(mj,xml.replace('_SCENE_',''),id,room,start,({s,d})=>{
  s.challenge=id;s.task=t
  const idle=()=>({stops:0,passed:false,progress:0,speed:0,...initial(id,layoutSeed)})
  function observe(){
   const r=d.site_xmat
   const tip=s.tcp[0].map((v,i)=>v*1000+60*r[3*i+2])
   tip[1]-=offsetY
   const speed=s.frame?Math.hypot(...tip.map((v,i)=>v-s.frame.tip[i]))*500:0
   return {tip,speed}
  }
  s.action=op=>{
   const h=s.history
   if(h.fault||s.passed)return
   if(op==='slow'){s.speed=s.speed>.04?.025:.09;return}
   operate(id,h,s.frame.tip,op)
   if(h.fault)s.score=h.progress=0
  }
  function judge(h,f){
   if(h.fault)return
   h.speed=f.speed
   measure(id,h,f.tip)
   if(h.fault){h.passed=false;h.progress=0}
  }
  return {idle,observe,judge,all:[]}
 },.195,[])
}
