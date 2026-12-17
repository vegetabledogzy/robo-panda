import {timeline} from './timeline.mjs'
import {ready} from '../../workshop/runtime.mjs'
import {view} from '../../workshop/view.mjs'
import {materialsReady} from '../../workshop/surfaces.mjs'
import {offsetY} from '../../workshop/instruments.mjs'
import {replay} from './replay.mjs'

const screen=document.querySelector('#scene'),frame=document.querySelector('#frame'),ctx=frame.getContext('2d')
const status=document.querySelector('output')
const all=['pipette','jam','probe','recall']
const samples={
 pipette:[0,3.3,14.7,20.8,32.4,39.56,46],
 jam:[1.6,3.43,14.8,18.2,24.1,28.4,29.5],
 probe:[1,9,12,17,19.65,25],
 recall:[-1,3.9,9.2,21.5,25.9,32.5]
}
// Camera positions in the fixture frame. Positive yaw looks in from the right.
function shot(id,t){
 switch(id){
 case 'pipette':
  if(t<1.22)return [104,-18,59,535,44,14]
  if(t<5.9)return [102,-114,58,256,20,-12]
  if(t<12.9)return [112,-14,65,521,52,9]
  if(t<15.26)return [59,-28,53,201,30,13]
  if(t<18.76)return [115,14,60,431,54,-12]
  if(t<21.3)return [140,36,63,254,25,-17]
  if(t<30.5)return [115,-18,66,526,40,11]
  if(t<33.5)return [114,-113,55,228,14,-16]
  if(t<37.9)return [110,-4,61,533,46,-6]
  if(t<40.8)return [52,93,56,203,29,-9]
  return [108,-12,62,519,51,14]
 case 'jam':
  if(t<2.45)return [120,0,49,510,45,10]
  if(t<6)return [125,-90,44,267,37,-15]
  if(t<13.55)return [117,0,48,524,50,-11]
  if(t<16.8)return [71,-58,56,242,22,-11]
  if(t<23)return [100,4,53,490,29,15]
  if(t<25.6)return [76,104,47,221,24,-17]
  return [120,0,51,528,48,6]
 case 'probe':
  if(t<7.95)return [110,0,48,519,44,-9]
  if(t<11)return [113,-111,52,229,32,13]
  if(t<16)return [112,0,41,500,64,0]
  if(t<18.26)return [109,3,47,235,32,-18]
  return [106,0,50,479,47,10]
 case 'recall':
  if(t<2.68)return [114,0,49,507,58,0]
  if(t<4.48)return [151,-86,57,238,33,-13]
  if(t<20.62)return [111,0,52,496,51,7]
  if(t<22.63)return [147,-8,56,230,28,18]
  return [110,0,49,490,54,-4]
 }
}
function direct({T,light,renderer},camera,id,t){
 const [x,y,z,w,pitch,angle]=shot(id,t)
 const a=pitch*Math.PI/180,b=angle*Math.PI/180
 const focus=new T.Vector3(x*.001,(y+offsetY)*.001,z*.001)
 const distance=w*.001*9/16/(2*Math.tan(camera.fov*Math.PI/360))
 camera.position.set(Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)).multiplyScalar(distance).add(focus)
 camera.up.set(0,0,1);camera.lookAt(focus);camera.updateMatrixWorld()
}
const pad=n=>String(n).padStart(3,'0')
function data({s,last,submitted,cursor},take){
 const h=s.history,id=s.id
 let left='Ready'
 if(last){
  const k=last.key
  if(/^([XYZ])/.test(k))left=k.slice(0,2)+'   '+last.step+' mm'
  else if(k==='Dose'||k==='Draw')left=k+'   '+last.amount+' μL'
  else if(k==='Magnet')left=h.carried?'Magnet on':'Magnet off'
  else if(k==='Submit task')left='Submitted'
  else left=isNaN(+k)?k:'Step   '+k+' mm'
 }
 const right={
  pipette:()=>['WELL VOLUMES', 'A1    '+h.fill[0]+'      B2    '+h.fill[4]+'      A3    '+h.fill[2]+'  μL'],
  jam:()=>['INTERLOCK', ['Running','Stopping','Stopped','Cleared','Restarted'][h.phase]+'     '+Math.round(h.spin*100)+'%'],
  probe:()=>['MAX OFFSET',h.deviation.toFixed(2)+'  /  3 mm'],
  recall:()=>['MEMORY',h.hidden?h.count+'  /  5 taps':'Observe']
 }[id]()
 const w=frame.width,y=frame.height
 const fade=ctx.createLinearGradient(0,y-202,0,y)
 fade.addColorStop(0,'rgba(12,10,8,0)');fade.addColorStop(.55,'rgba(12,10,8,.61)');fade.addColorStop(1,'rgba(12,10,8,.85)')
 ctx.fillStyle=fade;ctx.fillRect(0,y-202,w,202)
 ctx.textAlign='left';ctx.fillStyle='#ff9159';ctx.fillRect(58,y-115,5,77)
 ctx.font='600 17px Menlo, monospace';ctx.fillStyle='#f2dacc'
 ctx.fillText('INPUT   '+pad(cursor)+' / '+pad(take.events.length),82,y-99)
 ctx.textAlign='right';ctx.fillText(submitted?'RESULT':right[0],w-58,y-99)
 ctx.font='600 37px system-ui';ctx.fillStyle='#fff'
 ctx.fillText(submitted?s.score+' / 100':right[1],w-58,y-44)
 ctx.textAlign='left';ctx.fillText(left,82,y-44)
}
const runtime=await ready(),{T}=runtime
async function produce(id,proof){
 const take=await (await fetch('../../media/agent/takes/'+id+'.json')).json()
 const run=replay(take,runtime),first=take.events[0].tick
 const camera=new T.PerspectiveCamera(18,16/9,.01,5)
 let kit
 const vis=view(T,screen,run.s,k=>{
  kit=k
  const setup=run.skin(k)
  return setup
 })
 const {renderer,light,rim,scene}=kit
 renderer.setPixelRatio(1.25)
 vis.camera(0)
 const render=renderer.render.bind(renderer)
 renderer.render=(world,cam)=>render(world,world===scene?camera:cam)
 renderer.toneMappingExposure=.82
 light.position.set(.6,-1.2,2.2);light.intensity=1.68
 light.target.position.set(.105,-.085,.02);scene.add(light.target)
 light.shadow.mapSize.set(2048,2048)
 Object.assign(light.shadow.camera,{left:-.36,right:.36,bottom:-.36,top:.36})
 light.shadow.camera.updateProjectionMatrix()
 light.shadow.normalBias=.00015
 rim.position.set(-.32,1.05,1.32);rim.intensity=1
 await materialsReady()
 const times=proof?samples[id]:timeline(id,(run.end-first)/500)
 try{
  for(let i=0;i<times.length;i++){
   const t=times[i],tick=first+Math.round(500*t)
   const state=run.advance(tick)
   direct(kit,camera,id,t)
   vis.render()
   ctx.drawImage(screen,0,0,frame.width,frame.height)
   data(state,take)
   const b=await new Promise(resolve=>frame.toBlob(resolve,'image/jpeg',.963))
   const result=await fetch('/frames/'+(proof?'proof':'video')+'/'+id+'/'+i,{method:'POST',body:b})
   if(!result.ok)throw Error('Could not save frame '+i)
   if(proof||i%15===0)status.textContent=id+'  '+(i+1)+' / '+times.length
  }
  run.advance(Math.max(run.end,run.s.ticks))
 }finally{vis.dispose();run.s.dispose()}
}
async function start(preview){
 const btns=[...document.querySelectorAll('button')]
 btns.forEach(b=>b.disabled=true)
 try{
  const ids=new URLSearchParams(location.search).get('ids')?.split(',')||all
  for(const id of ids)if(all.includes(id))await produce(id,preview)
  status.textContent='Complete'
 }catch(e){status.textContent=e.message;console.error(e)}
 finally{btns.forEach(b=>b.disabled=false)}
}
document.querySelector('#proof').onclick=()=>start(true)
document.querySelector('#film').onclick=()=>start(false)
status.textContent='Ready'
