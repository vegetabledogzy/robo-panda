import {prime} from '../surfaces.mjs'
import {trial} from '../specimen.mjs'
import {pickerFor,prepareScene,readHardware} from '../robots.mjs'
import {ready} from '../runtime.mjs'
import {setup} from '../controls.mjs'
import {library} from '../library.mjs'
import {rooms} from '../tasks.mjs'

const $=id=>document.getElementById(id),field=$('stage'),picker=$('task')
const params=new URLSearchParams(location.search)
const all=library(catalog,en).filter(t=>['motion','station'].includes(t.source))
all.unshift(trial(bi))
for(const key of ['bench','kitchen','home','laundry','lab','art','factory']){
 const group=document.createElement('optgroup');group.label=bi(...rooms[key])
 for(const t of all.filter(t=>t.room===key))group.append(new Option(t.title,t.id))
 picker.add(group)
}
picker.value=all.find(t=>t.id===params.get('id'))?.id||'grasp-check'
const hw=readHardware(params)
if(!params.has('hand')&&picker.value==='grasp-check')hw.hand='leap'
const equipment=pickerFor($('equipment'),hw,bi,show).catch(e=>console.warn('Could not load equipment list',e))
let token=0,controller
async function show(){
 const t=all.find(t=>t.id===picker.value),n=++token
 controller?.dispose();controller=null
 document.title=t.title+' · robo-panda'
 field.className='empty';field.textContent=bi('正在准备机械臂…','Preparing the robot…')
 $('last').textContent=''
 try{
  const init=ready((bytes,total)=>{
   if(token===n)field.textContent=bytes?'MuJoCo · '+(bytes/1e6).toFixed(1)+(total?' / '+(total/1e6).toFixed(1):'')+' MB':bi('正在初始化场景…','Preparing the scene…')
  })
  prime(t)
  const runtime=await prepareScene(await init,t,hw)
  if(n!==token)return
  controller=setup(field,t,runtime,(score,seconds)=>{
    controller.pause(true)
    $('last').textContent=score+' / 100 · '+seconds+' s'
    const b=$('submit')
    b.textContent=(score===100?bi('通过','Passed'):bi('未通过','Failed'))+' · '+score+' / 100 · '+bi('再试一次','Retry')
    b.onclick=show
    for(const el of field.querySelectorAll('.hands button, .hands input, #demo'))el.disabled=true
    field.querySelector('canvas').style.pointerEvents='none'
   },show)
 }catch(e){if(n===token)field.textContent=e.message}
}
picker.onchange=show
$('retry').onclick=show;$('retry').textContent=bi('重试','Retry')
$('lang').textContent=bi('English','中文')
$('lang').onclick=()=>{
 const url=new URL(location.href)
 url.searchParams.set('robot',hw.robot);url.searchParams.set('hand',hw.hand)
 url.searchParams.set('lang',bi('en','zh'));url.searchParams.set('id',picker.value)
 location.replace(url)
}
show()
await equipment
