import {primary} from './challenges.mjs'
import {launchPicker,readHardware} from './robots.mjs'
import {blindURL,handoff} from './blind.mjs'
import {library,copy} from './library.mjs'
const $=id=>document.getElementById(id)
const all=primary(library(catalog,en)),hw=readHardware(new URLSearchParams(location.search))
function applyHardware(){
 const params=new URLSearchParams(location.search)
 for(const a of document.querySelectorAll('#launch,#choose,#browse,#reel-practice[href*="workshop/"],#tiles a,#tryHand,#pourSet,a[href*="/tasks.html"]')){
  const url=new URL(a.href)
  for(const [k,v] of Object.entries(hw)){
   if((a.id==='tryHand'||a.id==='pourSet')&&!params.has(k))continue
   url.searchParams.set(k,v)
  }
  a.href=url.href
 }
}
if(en)for(const node of document.querySelectorAll('[data-en]'))node.textContent=node.dataset.en
if($('projectFilm'))$('projectFilm').href='film/?play=1&lang='+(en?'en':'zh')
$('taskTotal').textContent=bi(all.length+' 项任务',all.length+' tasks')
$('compare').href='compare/?lang='+locale
function reveal(){
 const target=$(location.hash.slice(1))
 if(target?.tagName==='DETAILS')target.open=true
 if(target)target.scrollIntoView()
}
window.addEventListener('hashchange',reveal)
$('tour').href='tabletop/guide.html?lang='+locale

$('learn').href='tabletop/learn.html?lang='+locale
$('pourSet').href='workshop/service/desktop.html?mode=pour&lang='+locale
$('tryHand').href='workshop/service/desktop.html?lang='+locale
$('bibCopy').onclick=()=>copy($('bibCopy'),$('bib').textContent)
const sizes=[...$('size').querySelectorAll('button')]
sizes.at(-1).textContent=bi('全部 '+all.length,'All '+all.length)
function choose(button){
 for(const b of sizes)b.setAttribute('aria-pressed',String(button===b))
 $('launch').href=blindURL(button.dataset.count,locale,hw)
}
for(const b of sizes)b.onclick=()=>choose(b)
choose(sizes[0])
$('share').onclick=()=>copy($('share'),handoff($('launch').href,en))
for(const [id,zh,title] of [
 ['pipette','微量分液','Dose a well plate'],['gpu-insert','装入显卡','Install a graphics card'],['fold','对折短袖','Fold a T-shirt'],
 ['sorter','传送带分拣','Sort moving parcels'],['diagnosis','电路板排障','Diagnose a circuit board'],['handover','辅助递送','Assist a recipient']]){
 const a=document.createElement('a')
 a.href=blindURL([all.find(t=>t.id===id)],locale,hw)
 const visual=document.createElement('img'),b=document.createElement('strong')
 visual.loading='lazy'
 visual.decoding='async'
 visual.width=704;visual.height=440
 visual.src='media/tasks/'+id+'.webp';visual.alt=''
 b.textContent=bi(zh,title)
 a.append(visual,b);$('tiles').append(a)
}

applyHardware()
launchPicker($('hardware'),hw,bi,applyHardware)
if(location.hash)reveal()
