import {launchPicker,readHardware} from './robots.mjs'
import {blindURL,handoff} from './blind.mjs'
import {rooms,skills,tasks} from './tasks.mjs';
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
$('intro').textContent=bi('每题都能盲测或练习。勾选多题后，点「复制给 Agent」发到新会话。','Every task supports blind testing and practice. Select tasks and paste “Copy for Agent” into a fresh session.')
$('sample').textContent=bi('随机盲测 1 题','One random task')
$('formal').textContent=bi('盲测大厅 ↗','Blind tests ↗')
$('practice').textContent=bi('练习','Practice')
$('reset').textContent=bi('重置筛选','Reset filters');
$('link').textContent=bi('复制给 Agent','Copy for Agent');
$('all').textContent=bi('全选当前','Select all shown');
$('clear').textContent=bi('清空已选','Clear selection');
for(const [key,title] of [['field',bi('实际操作 · 11 题','Practical tasks · 11')],['industrial',bi('工业工位 · 3 题','Industrial · 3')],['',bi('全部题目 · '+all.length,'All tasks · '+all.length)],['sampler',bi('快速体验 · 7 题','Sampler · 7')],...Object.entries(pretty).map(([k,v])=>[k,bi(...v)+' · '+all.filter(t=>t.source===k).length]),['everyday',bi('日常挑战 · 6','Everyday · 6')],...suites.map((s,i)=>[String(i),s+(i===3?'':' Lite')])])group.add(new Option(title,key));
group.value=p.get('set')??p.get('pool')??(['pick','room','skill','q'].some(k=>p.has(k))?'':'field');if(group.selectedIndex<0)group.selectedIndex=0;
q.value=p.get('q')||'';
for(const [name,values] of [['skill',skills],['room',rooms]]){
 add($(name),'span',name==='skill'?bi('动作','Skill'):bi('场景','Room'));
 for(const [k,v] of [['',['全部','All']],...Object.entries(values)]){
  const b=add($(name),'button',bi(...v)+(k==='pnp'?' · PnP':''));
  b.value=k;b.onclick=()=>{filters[name]=filters[name]===k?'':k;expand();render()}
 }
}
function selected(){return pick.size?[...pick]:shown}
function refresh(){
 const rows=selected();
 const families=new Set(rows.map(t=>t.family)).size;
 $('count').textContent=(pick.size?bi('已选 '+pick.size+' 题','Selected '+pick.size):bi('共 '+shown.length+' 题',shown.length+' tasks'))+' · '+families+bi(' 种题型',families===1?' type':' types');
 $('start').textContent=bi('盲测 '+rows.length+' 题 →','Blind test · '+rows.length+' →');
 $('start').setAttribute('aria-disabled',String(!rows.length));$('practice').setAttribute('aria-disabled',String(!rows.length))
 if(rows.length){$('start').href=blindURL(rows,locale,hw);$('practice').href=runURL(rows,locale,hw)}
 else for(const key of ['practice','start'])$(key).removeAttribute('href')
 $('link').disabled=!rows.length;$('all').disabled=!shown.length;$('clear').hidden=!pick.size;
 for(const [k,v] of Object.entries({...filters,pick:[...pick].map(t=>t.id).join(',')}))if(v)p.set(k,v);else p.delete(k);
 if(!filters.set&&!filters.pool)p.set('set','');
 history.replaceState(null,'',u)
}
function render(){
 $('sample').href=blindURL(1,locale,hw)
 $('formal').href='bench.html?lang='+locale+'&'+new URLSearchParams(hw)+'#start-panel'
 for(const k of ['skill','room'])for(const b of $(k).querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===filters[k]));
 const set=['everyday','sampler','field','industrial'].includes(group.value)?group.value:'';
 Object.assign(filters,{q:q.value,set,pool:set?'':group.value});
 const cards=$('cards');cards.replaceChildren();shown=subsets(all,filters);
 if(!shown.length)add(cards,'p',bi('这组条件下没有任务，试试重置筛选。','No matches. Try resetting the filters.'),'empty');
 for(const t of shown){
  const card=add(cards,'article','','task'),url=blindURL([t],locale,hw);
  if(t.source==='motion'&&!t.variant||['desk-select','table-breakfast'].includes(t.id)){
   const link=add(card,'a','','still');link.href=url;link.setAttribute('aria-label',t.title);
   if(t.source==='motion'){
    link.style.backgroundImage='url(workshop/scenes.webp)';link.style.backgroundPosition='center '+(tasks.findIndex(c=>c.id===t.id)*100/6)+'%'
   }else{const img=add(link,'img');img.alt='';img.src=t.source==='table'?'tabletop/breakfast.jpg':'extra/desk.jpg'}
  }
  const meta=add(card,'div','','row meta'),choice=add(meta,'label'),check=add(choice,'input');
  check.type='checkbox';check.setAttribute('aria-label',bi('选择 ','Select ')+t.title);check.checked=pick.has(t);
  check.onchange=()=>{check.checked?pick.add(t):pick.delete(t);refresh()};
  add(choice,'span',bi(...rooms[t.room]));
  add(meta,'span',t.skills.map(k=>bi(...skills[k])).join(' · '));
  add(add(card,'h2',null),'a',t.title).href=url;
  add(card,'p',t.rule);
  const foot=add(card,'div','','links row');
  add(foot,'small',(t.source==='core'?suites[t.suite]:bi(...pretty[t.source]))+' / '+t.id);
  const actions=add(foot,'div','','row')
  add(actions,'a',bi('练习','Practice')).href=runURL([t],locale,hw)
  add(actions,'a',bi('盲测 →','Blind →')).href=url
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
