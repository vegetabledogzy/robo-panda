import {ready} from '../workshop/runtime.mjs'
import {simulation,viewport} from './scene.mjs'
import {reconstruct,sample,tracker} from './depth.mjs'

const el=id=>document.getElementById(id)
const mm=v=>Math.round(v*1000)
function select(id,i){
  Array.from(el(id).children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
}
function tabs(id,fn){
  Array.from(el(id).children).forEach((button,i)=>button.onclick=()=>{select(id,i);fn(i)})
}

async function run(){
  const runtime=await ready()
  let state=simulation(runtime)
  let scene=viewport(runtime.T,el('scene'),state,el('tags'))
  let side=0, source=0, paused=false, epoch=0, track, frame, timer, files=[], index=0
  let snapshot, angle=0
  let lastUpdate, hz, simulationTime=0
  const layers={}
  for(const name of ['surface','cloud','proxy']){
    const sync=()=>{layers[name]=el(name).checked}
    el(name).onchange=sync
    sync()
  }
  function status(message=''){
    const label=['模拟 RGB-D','本机 RGB-D','本地回放'][source]
    el('source').textContent=label+' · '+(message?'已中断':paused?'已暂停':frame?frame.width+' × '+frame.height:'等待数据')
    el('source').classList.toggle('off',paused||!!message)
    el('message').hidden=!message
    el('message').textContent=message
    el('pause').textContent=paused?(source===2 && index===files.length?'重新播放':'继续采集'):'暂停采集'
    el('save').disabled=!frame
    el('freeze').disabled=!frame || !snapshot?.boxes.length
  }
  function display(boxes){
    el('count').textContent=boxes.length
    el('objects').replaceChildren()
    for(const b of [...boxes].sort((a,b)=>a.id-b.id)){
      const row=document.createElement('div')
      row.className='object'
      const chip=document.createElement('i')
      chip.style.background='rgb('+b.rgb+')'
      const name=document.createElement('span')
      name.append(chip,'#'+b.id)
      row.title='中心坐标 (mm)　'+b.center.map(mm).join(', ')
      row.append(name,b.dimensions.map(mm).join(' × '))
      const speed=document.createElement('span')
      speed.textContent=b.velocity?mm(Math.hypot(...b.velocity)):'—'
      row.append(speed)
      el('objects').append(row)
    }
  }
  async function tick(token){
    if(paused || token!==epoch)return
    const start=performance.now()
    try{
      let input
      if(source===0){
        simulationTime+=lastUpdate?Math.max(1,start-lastUpdate):100
        input=sample(simulationTime)
      }else if(source===1){
        const response=await fetch('./frame.json',{cache:'no-store',signal:AbortSignal.timeout(2000)})
        if(!response.ok)throw Error('未收到相机帧，请检查本机采集服务和标定文件。')
        input=await response.json()
      }else{
        input=JSON.parse(await files[index].text())
      }
      if(token!==epoch)return
      if(source===1 && frame?.timeMs===input.timeMs){
        if(performance.now()-lastUpdate>1000)throw Error('相机帧超过 1 秒没有更新')
        timer=setTimeout(()=>tick(token),100)
        return
      }
      const begin=performance.now()
      const result=reconstruct(input)
      track(result)
      const cost=performance.now()-begin
      snapshot=result
      scene.update(result)
      display(result.boxes)
      frame=input
      if(lastUpdate)hz=.8*(hz??1000/(start-lastUpdate))+.2*1000/(start-lastUpdate)
      lastUpdate=start
      el('points').textContent=result.points.length.toLocaleString()
      el('cost').textContent=cost.toFixed(1)+' ms'
      el('rate').textContent=hz?hz.toFixed(1)+' Hz':'—'
      if(source===2 && ++index===files.length)paused=true
      status()
      if(!paused)timer=setTimeout(()=>tick(token),Math.max(0,100-(performance.now()-start)))
    }catch(e){
      if(token!==epoch)return
      paused=true
      scene.clear()
      frame=null
      display([])
      for(const id of ['points','cost','rate'])el(id).textContent='—'
      status(e.message)
    }
  }
  function start(i){
    clearTimeout(timer)
    source=i
    select('sources',i)
    track=tracker()
    index=0
    paused=false
    lastUpdate=hz=frame=null
    scene.clear()
    display([])
    for(const id of ['points','cost','rate'])el(id).textContent='—'
    status()
    tick(++epoch)
  }
  tabs('sources',i=>{
    if(i===2){select('sources',source);el('file').click()}
    else start(i)
  })
  el('file').onchange=e=>{
    if(!e.target.files.length)return
    files=Array.from(e.target.files).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))
    e.target.value=''
    start(2)
  }
  el('pause').onclick=()=>{
    if(paused && (source!==0 || !frame)){
      if(source!==2 || index===files.length || !frame)return start(source)
    }
    paused=!paused
    clearTimeout(timer)
    epoch++
    lastUpdate=hz=null
    el('rate').textContent='—'
    status()
    if(!paused)tick(epoch)
  }
  el('save').onclick=()=>{
    if(!frame)return
    const data=JSON.stringify(frame,(_,value)=>ArrayBuffer.isView(value)?Array.from(value):value)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
    a.download='frame-'+Math.round(frame.timeMs)+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  const initialNote=el('note').textContent
  el('freeze').onclick=()=>{
    const freeze=!state.blocks.length
    const next=simulation(runtime,freeze?snapshot.boxes:[])
    paused=true
    clearTimeout(timer)
    epoch++
    scene.dispose()
    state.dispose()
    state=next
    scene=viewport(runtime.T,el('scene'),state,el('tags'))
    scene.select(side)
    scene.view(angle)
    scene.update(snapshot)
    for(const button of document.querySelectorAll('#sources button,#pause,.layers input'))button.disabled=freeze
    el('freeze').textContent=freeze?'退出试抓，返回深度帧':'冻结当前帧并试抓'
    el('note').textContent=freeze?'试抓仅在仿真中运行。用俯视图对准方块，下降夹爪，合拢后再抬升。尺寸和速度栏保留冻结时的读数。':initialNote
    el('rate').textContent='—'
    status()
    if(freeze)el('source').textContent='冻结帧 · 物理仿真'
    readings()
  }
  tabs('views',i=>{angle=i;scene.view(i)})
  tabs('arms',i=>{side=i;scene.select(i);readings()})
  el('height').oninput=e=>state.move(side,2,e.target.valueAsNumber/1000-state.arms[side].goal[2])
  el('grip').oninput=e=>state.grip(side,e.target.valueAsNumber/100)
  el('reset').onclick=()=>{state.reset();readings()}
  for(const id of ['tcp','goal'])for(let k=0;k<3;k++)el(id).append(document.createElement('span'))
  const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
  let previous=performance.now(),remainder=0
  function draw(now){
    remainder+=Math.min(50,Math.max(0,now-previous))
    previous=now
    const steps=Math.floor(remainder/2)
    state.step(steps)
    remainder-=steps*2
    scene.render(layers)
    readings()
    requestAnimationFrame(draw)
  }
  function readings(){
    const {goal,grip}=state.arms[side]
    el('height').value=mm(goal[2])
    el('grip').value=Math.round(grip*100)
    write(el('heightValue'),mm(goal[2])+' mm')
    write(el('gripValue'),Math.round(grip*100)+'%')
    for(let j=0;j<3;j++){
      write(el('goal').children[j],String(mm(goal[j])))
      write(el('tcp').children[j],String(mm(state.tcp[side][j])))
    }
  }
  start(0)
  draw(previous)
}
run().catch(e=>{el('source').textContent='无法启动 · '+e.message;console.error(e)})
