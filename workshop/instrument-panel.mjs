import {magnetic} from './instruments.mjs'

export function instrumentPanel(s,panel,add,button,bi){
 const id=s.id, card=add(panel,'div','','instrument')
 const readout=add(card,'output')
 const actions=add(card,'div','','row')
 const controls=[]
 function key(name,action,active){
  const b=button(actions,name,()=>{s.action(action);update()})
  controls.push({b,active})
  return b
 }
 let once
 if(id==='pipette'){
  for(const n of [5,10,20])key(n+' μL',n,h=>h.dose===n)
  key(bi('吸取','Draw'),'draw');key(bi('排液','Dose'),'dose')
 }
 if(id==='recall')once=key(bi('隐藏编号','Hide digits'),'hide')
 if(id==='sorter')once=key(bi('启动输送带','Start belt'),'start')
 if(id==='diagnosis')for(let i=0;i<4;i++)key(bi('隔离 ','Isolate ')+(i+1),i,h=>h.isolated===i+1)
 if(magnetic(id)){
  key(bi('磁头','Magnet'),'magnet',h=>!!h.carried)
  if(id==='handover')key(bi('低速','Slow'),'slow',()=>s.speed<.04)
 }
 function update(){
  const h=s.history
  const info=[bi('左工具高度 ','Left tip ')+s.frame.tip[2].toFixed(1)+' mm']
  if(id==='pipette')info.push(h.volume+' / 30 μL')
  if(id==='diagnosis')info.push(h.reading==null?'— V':h.reading.toFixed(2)+' V')
  if(id==='handover')info.push(h.ready?'READY':'WAIT',Math.round(s.speed*1000)+' mm/s')
  if(id==='jam')info.push(bi('转速 ','Rotor ')+Math.round(100*h.spin)+'%')
  if(id==='sorter')info.push(h.index===h.belt.length?'END':h.started?'ON':'OFF')
  if(id==='hanoi')info.push(h.moves+' / 7')
  if(id==='probe')info.push(h.gate<0?'S':h.gate===4?'E':'●')
  if(once)once.disabled=!!(h.hidden||h.started)
  for(const {b,active} of controls)if(active)b.setAttribute('aria-pressed',String(active(h)))
  const line=info.join(' · ')
  if(readout.textContent!==line)readout.textContent=line
 }
 update()
 return update
}
export function meterText(s,bi){
 const h=s.history
 switch(s.id){
 case 'pipette':return 'A1 / B2 / A3　'+[0,4,2].map(i=>h.fill[i]).join(' / ')+' μL'
 case 'recall':return bi('顺序触碰 ','Taps ')+h.count+' / 5'
 case 'probe':return bi('最大偏移 ','Max offset ')+h.deviation.toFixed(2)+' mm'
 case 'diagnosis':return bi('已测 ','Measured ')+h.seen.size+' / 4'
 case 'sorter':return bi('已分拣 ','Sorted ')+h.index+' / '+h.belt.length
 case 'hanoi':return bi('目标座 ','On C ')+h.slots[2].length+' / 3'
 case 'jam':return bi('联锁阶段 ','Stage ')+h.phase+' / 4'
 case 'handover':return h.slots[1].length?bi('已放下','Delivered'):h.carried?bi('运送中','Carrying'):bi('待取物','Awaiting pickup')
 }
}
export function instrumentReport(s){
 const h=s.history
 const row={layoutSeed:s.task.layoutSeed,tipHeightMm:+s.frame.tip[2].toFixed(2)}
 switch(s.id){
 case 'pipette':return {...row,wellUL:h.fill.join('|'),tipUL:h.volume}
 case 'diagnosis':return {...row,tested:h.seen.size,isolated:h.isolated||0}
 case 'hanoi':return {...row,moves:h.moves,discsOnC:h.slots[2].length}
 case 'probe':return {...row,gate:h.gate,offsetMm:+h.deviation.toFixed(3)}
 case 'sorter':return {...row,sorted:h.index}
 case 'recall':return {...row,sequenceLength:h.count}
 case 'handover':return {...row,delivered:!!h.slots[1].length}
 case 'jam':return {...row,interlockPhase:h.phase}
 }
}
