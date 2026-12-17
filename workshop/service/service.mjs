import {trial} from '../specimen.mjs'
import {pickerFor,prepareScene,readHardware} from '../robots.mjs'
import {ready} from '../runtime.mjs'
import {setup} from '../controls.mjs'
import {library} from '../library.mjs'
import {rooms} from '../tasks.mjs'

const $=id=>document.getElementById(id),field=$('stage'),picker=$('task')
const params=new URLSearchParams(location.search)
const pouring=params.get('mode')==='pour'||document.documentElement.dataset?.pouring==='1'
const all=library(catalog,en).filter(t=>pouring?t.family==='pour':['motion','station'].includes(t.source))
if(!pouring)all.unshift(trial(bi))
let blind=pouring&&params.get('blind')!=='0'
for(const key of ['bench','kitchen','home','laundry','lab','art','factory']){
 const group=document.createElement('optgroup');group.label=bi(...rooms[key])
 for(const t of all.filter(t=>t.room===key))group.append(new Option(t.title,t.id))
 if(!pouring||group.childElementCount)picker.add(group)
}
picker.value=all.find(t=>t.id===params.get('id'))?.id||all[0].id
const hw=readHardware(params)
if(pouring){
 document.documentElement.dataset.pouring='1'
 if(!params.has('robot'))hw.robot='ur5e'
 if(!params.has('hand'))hw.hand='dex3'
 const mode=$('mode')
 mode.hidden=false
 mode.onclick=()=>{blind=!blind;show()}
}
if(!params.has('hand')&&picker.value==='grasp-check')hw.hand='leap'
const equipment=pickerFor($('equipment'),hw,bi,show).catch(e=>console.warn('Could not load equipment list',e))
let token=0,controller
async function show(){
 const t=all.find(t=>t.id===picker.value),n=++token
 controller?.dispose();controller=null
 if(pouring)$('mode').textContent=blind?bi('切换到练习','Practice mode'):bi('切换到盲测','Blind mode')
 document.title=t.title+' · robo-panda'
 field.className='empty';field.textContent=bi('正在准备机械臂…','Preparing the robot…')
 $('last').textContent=''
 try{
  const init=ready((bytes,total)=>{
   if(token===n)field.textContent=bytes?'MuJoCo · '+(bytes/1e6).toFixed(1)+(total?' / '+(total/1e6).toFixed(1):'')+' MB':bi('正在初始化场景…','Preparing the scene…')
  })
  const runtime=await prepareScene(init,t,hw)
  if(n!==token)return
  controller=setup(field,t,runtime,(score,seconds)=>{
    // A local result is a snapshot. The operator can still release,
    // withdraw or take a new reading. Reset restores the initial scene.
    $('last').textContent=(score===100?bi('通过','Passed'):bi('未通过','Failed'))+' · '+score+' / 100 · '+seconds+' s'
   },show,blind)
 }catch(e){if(n===token)field.textContent=e.message}
}
picker.onchange=show
$('retry').onclick=show;$('retry').textContent=bi('重置','Reset')
$('retry').title=bi('重置当前题','Reset current task')
$('lang').textContent=bi('English','中文')
$('lang').onclick=()=>{
 const url=new URL(location.href)
 url.searchParams.set('robot',hw.robot);url.searchParams.set('hand',hw.hand)
 url.searchParams.set('lang',bi('en','zh'));url.searchParams.set('id',picker.value)
 if(pouring)url.searchParams.set('blind',blind?'1':'0')
 location.replace(url)
}
show()
await equipment
