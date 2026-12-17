import {mainIDs} from './challenges.mjs'
import {launchPicker,readHardware} from './robots.mjs'
import {blindURL,handoff} from './blind.mjs'
import {rooms,skills} from './tasks.mjs';
import {library,resolve,subsets,runURL,pretty,copy} from './library.mjs';
const all=library(catalog,en),u=new URL(location.href),p=u.searchParams,$=id=>document.getElementById(id),group=$('group'),q=$('search');
const hw=readHardware(p)
launchPicker($('hardware'),hw,bi,()=>{
 for(const [k,v] of Object.entries(hw))p.set(k,v)
 render()
})
const pick=new Set(resolve(all,p.get('pick')||''));
let shown=[];
const filters={room:Object.hasOwn(rooms,p.get('room'))?p.get('room'):'',skill:Object.hasOwn(skills,p.get('skill'))?p.get('skill'):''};
function add(parent,tag,value,cls=''){
 const el=document.createElement(tag);el.textContent=value||'';el.className=cls;parent.append(el);return el
}
$('intro').textContent=bi('点击示意图查看目标，实际布局以试题为准。','Select an illustration for the goal. Layouts vary.')
$('guide').textContent=bi('上手指南','Guide')
$('guide').href='tabletop/guide.html?lang='+locale
$('closePreview').setAttribute('aria-label',bi('关闭','Close'))
$('tryOne').textContent=bi('练习','Practice')
$('testOne').textContent=bi('盲测 →','Blind test →')
const preview=$('preview')
preview.addEventListener('click',event=>{
 if(event.target===preview)preview.close()
})
function enlarge(t,url,practice,img){
 preview.querySelector('img').src=img.src
 $('previewTitle').textContent=t.title
 $('rule').textContent=t.rule
 $('tags').textContent=[bi(...rooms[t.room]),...t.skills.map(k=>bi(...skills[k])),t.id].join(' · ')
 $('tryOne').href=practice
 $('testOne').href=url
 preview.showModal()
 preview.scrollTop=0
}
$('sample').textContent=bi('随机一题','Random task')
$('formal').textContent=bi('盲测设置','Test settings')
$('practice').textContent=bi('练习','Practice')
$('reset').textContent=bi('重置','Reset');
$('link').textContent=bi('复制给 Agent','Copy for Agent');
$('all').textContent=bi('全选','Select all');
$('clear').textContent=bi('清空','Clear');
for(const [key,title] of [['',bi('精选任务 · '+mainIDs.length,'Main · '+mainIDs.length)],['challenge',bi('新挑战 · 8','New challenges · 8')],['archive',bi('归档 · ','Archive · ')+(all.length-mainIDs.length)],['all',bi('完整题库 · ','Entire library · ')+all.length],['legacy',bi('旧版 · 107','Legacy · 107')],['field',bi('实际操作 · 11 题','Practical tasks · 11')],['industrial',bi('工业工位 · 3 题','Industrial · 3')],['sampler',bi('快速体验 · 7 题','Sampler · 7')],...Object.entries(pretty).filter(([k])=>k!=='challenge').map(([k,v])=>[k,bi(...v)+' · '+all.filter(t=>t.source===k).length]),['everyday',bi('日常挑战 · 6','Everyday · 6')],...suites.map((s,i)=>[String(i),s+(i===3?'':' Lite')])])group.add(new Option(title,key));
group.value=p.get('set')||p.get('pool')||'';if(group.selectedIndex<0)group.selectedIndex=0;
q.value=p.get('q')||'';
for(const [name,values] of [['skill',skills],['room',rooms]]){
 const label=name==='skill'?bi('所有动作','All skills'):bi('所有场景','All rooms')
 const menu=$(name)
 menu.setAttribute('aria-label',label)
 menu.add(new Option(label,''))
 for(const [k,v] of Object.entries(values))menu.add(new Option(bi(...v),k))
 menu.value=filters[name]
 menu.onchange=()=>{filters[name]=menu.value;expand();render()}
}
function selected(){return pick.size?[...pick]:shown}
function refresh(){
 const rows=selected();
 $('count').textContent=pick.size?bi('已选 '+pick.size+' 题','Selected '+pick.size):bi('共 '+shown.length+' 题',shown.length+(shown.length===1?' task':' tasks'))
 $('start').textContent=bi('盲测 '+rows.length+' 题 →','Blind test · '+rows.length+' →');
 $('start').setAttribute('aria-disabled',String(!rows.length));$('practice').setAttribute('aria-disabled',String(!rows.length))
 if(rows.length){$('start').href=blindURL(rows,locale,hw);$('practice').href=runURL(rows,locale,hw)}
 else for(const key of ['practice','start'])$(key).removeAttribute('href')
 $('link').disabled=!rows.length;$('all').disabled=!shown.length;$('clear').hidden=!pick.size;
 for(const [k,v] of Object.entries({...filters,pick:[...pick].map(t=>t.id).join(',')}))if(v)p.set(k,v);else p.delete(k);
 if(filters.set==='main')p.delete('set');
 history.replaceState(null,'',u)
}
function render(){
 $('sample').href=blindURL(1,locale,hw)
 $('formal').href='bench.html?lang='+locale+'&'+new URLSearchParams(hw)+'#start-panel'
 for(const k of ['skill','room'])$(k).value=filters[k]
 const set=!group.value?'main':['archive','all','legacy','everyday','sampler','field','industrial'].includes(group.value)?group.value:'';
 Object.assign(filters,{q:q.value,set,pool:set?'':group.value});
 const cards=$('cards');cards.replaceChildren();shown=subsets(all,filters);
 if(!shown.length)add(cards,'p',bi('这组条件下没有任务，试试重置筛选。','No matches. Try resetting the filters.'),'empty');
 for(const t of shown){
  const card=add(cards,'article','','task'),url=blindURL([t],locale,hw);
  const practice=runURL([t],locale,hw)
  const visual=add(card,'button','','still')
  visual.setAttribute('aria-label',bi('查看目标 · ','View goal · ')+t.title)
  const img=add(visual,'img')
  img.alt='';img.width=704;img.height=440
  img.decoding='async';img.loading='lazy'
  img.src='media/tasks/'+t.id+'.webp'
  visual.onclick=()=>enlarge(t,url,practice,img)
  const choice=add(card,'label'),check=add(choice,'input')
  check.type='checkbox';check.setAttribute('aria-label',bi('选择 ','Select ')+t.title);check.checked=pick.has(t)
  check.onchange=()=>{check.checked?pick.add(t):pick.delete(t);refresh()}
  add(add(card,'h2'),'a',t.title).href=url
  // Keep each goal available to browser search and assistive technology.
  const rule=add(card,'p',t.rule)
  rule.id='goal-'+t.id;rule.className='sr-only'
  visual.setAttribute('aria-describedby',rule.id)
  const foot=add(card,'div','','links row')
  add(foot,'button',bi('任务目标','Goal')).onclick=visual.onclick
  const actions=add(foot,'div','','row')
  add(actions,'a',bi('练习','Practice')).href=practice
  add(actions,'a',bi('盲测 →','Blind test →')).href=url
 }
 refresh()
}
function expand(){if(['field','industrial'].includes(group.value))group.value=''}
q.oninput=()=>{expand();render()};
group.onchange=render;
$('link').onclick=e=>copy(e.currentTarget,handoff($('start').href,en));
$('all').onclick=()=>{shown.forEach(t=>pick.add(t));render()};
$('clear').onclick=()=>{pick.clear();render()};
$('reset').onclick=()=>{filters.skill=filters.room=group.value=q.value='';render()};
render()
