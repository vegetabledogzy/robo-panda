import {launchPicker,readHardware} from './robots.mjs'
import {blindURL,handoff} from './blind.mjs'
import {library,copy} from './library.mjs'
const $=id=>document.getElementById(id)
const all=library(catalog,en),hw=readHardware(new URLSearchParams(location.search))
function applyHardware(){
 const params=new URLSearchParams(location.search)
 for(const a of document.querySelectorAll('#launch,#choose,#browse,#tiles a,#tryHand,#pourSet,a[href^="tasks.html"]')){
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
$('introCopy').textContent=bi('让 Agent 看画面、用鼠标操作机械臂。从倒一杯水到给法兰点胶，'+all.length+' 个任务都可以盲测。','Give an agent a screen and a mouse to operate the arms. All '+all.length+' tasks support blind testing, from pouring water to sealing a flange.')
$('browse').textContent=bi('按场景选题 →','Browse tasks →')
$('tour').href='tabletop/guide.html?lang='+locale
$('learn').textContent=bi('跟着练一次 →','Guided practice →')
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
for(const [id,zh,title,room,roomEn,picture] of [
 ['pour','倒一杯水','Pour water','厨房','Kitchen',0],['seal','法兰点胶','Seal a flange','工厂','Factory',6],
 ['fold','对折短袖','Fold a T-shirt','洗衣房','Laundry',2],['ink','毛笔描圆','Brush circle','画室','Studio',4],
 ['gauge','量规入槽','Fit a gauge','实验室','Lab',5],['wipe','擦掉咖啡渍','Wipe up coffee','起居室','Living room',1]]){
 const a=document.createElement('a')
 a.className='tile';a.href=blindURL([all.find(t=>t.id===id)],locale)
 const visual=document.createElement('span'),b=document.createElement('strong'),tag=document.createElement('small')
 visual.style.backgroundPosition='50% '+(picture*100/6)+'%'
 b.textContent=bi(zh,title);tag.textContent=bi(room,roomEn)+' ↗';a.append(visual,b,tag);$('tiles').append(a)
}

applyHardware()
launchPicker($('hardware'),hw,bi,applyHardware)
