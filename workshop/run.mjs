import {blindURL,blindList,protocol,objective} from './blind.mjs'
import {explain} from './feedback.mjs'
import {ready} from './runtime.mjs'
import {pickerFor,prepareScene,readHardware} from './robots.mjs'
import {library,resolve,version,acceptsVersion,summary,pretty,csv,copy,runURL} from './library.mjs';
import {rooms,skills} from './tasks.mjs';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),all=library(catalog,en);
const agent=params.get('agent')==='1',blind=agent||params.get('blind')==='1'
const list=blind?blindList(all,params):resolve(all,params.get('ids')??params.get('task')??'pipette,sorter,diagnosis,handover,recall,probe,jam,hanoi')
const format=blind?protocol+' / '+version:version
const root=$('stage'),results=$('results'),hw=readHardware(params)
const shareURL=()=>blind?blindURL(list,locale,hw):runURL(list,locale,hw)
let link=shareURL(),key='robo-panda:'+link
if(blind&&list.length&&!agent){
 // Pin the sampled order on reload. Each fresh launch starts a separate run.
 const run=history.state?.run??crypto.randomUUID()
 history.replaceState({run},'',link)
 key+=':'+run
}
let current,iframe,epoch=0,records=[],resets=0,layoutSeed;
document.documentElement.lang=en?'en':'zh-CN';
const set=(id,zh,english)=>$(id).textContent=bi(zh,english);
set('back','← 任务库','← Tasks');set('skip','跳过','Skip');set('report','看结果','Results');set('retry','重置','Reset');
$('retry').title=bi('重置当前题','Reset current task');
set('csv','下载 CSV','Download CSV');set('copy','复制汇报','Copy results');set('share','复制题组链接','Copy set link');set('breakTitle','逐题结果','Task results');
set('note','练习结果仅保存在当前浏览器。按全部选题计算通过率，跳过和待做都不算通过。动作标签可能重叠。演示不计分，正式盲测另计。','Practice only. Results stay in this browser. All selected tasks count in the denominator. Skipped and pending tasks do not pass. Skills may overlap. Demos and blind tests are separate.');
$('back').href='../tasks.html?lang='+locale;
if(blind){
 set('note','每题首次提交计分。','Only the first submission counts for each task.')
 $('last').hidden=true
 for(const key of ['back','skip','report'])$(key).hidden=true
}
if(document.referrer){
 const u=new URL(document.referrer);
 if(u.origin===location.origin&&u.pathname===new URL('../tasks.html',location.href).pathname)$('back').href=u.href
}
function updateBack(){
 const u=new URL($('back').href,location.href)
 for(const [k,v] of Object.entries(hw))u.searchParams.set(k,v)
 $('back').href=u.href
}
updateBack()
function element(parent,tag,value){
 const el=document.createElement(tag);el.textContent=value;parent.append(el);return el
}
function save(){if(agent)return;try{sessionStorage.setItem(key,JSON.stringify({records,resets,layoutSeed}))}catch{}}
try{
 const state=JSON.parse(sessionStorage.getItem(key));
 if(!agent&&state&&performance.getEntriesByType('navigation')[0]?.type==='reload'){records=state.records;resets=state.resets;layoutSeed=state.layoutSeed}
}catch{}
function record(status,score='',seconds='',panel='',sensors={}){
 if(records.length>=list.length||status==='submitted'&&current?.demo)return;
 const t=list[records.length];
 records.push({status,score,seconds,resets,panel,...hw,...sensors});
 if(!blind)$('last').textContent=t.title+' · '+(status==='skipped'?bi('跳过','Skipped'):score===100?bi('通过','Passed'):bi('未通过','Failed'));
 layoutSeed=undefined;resets=0;save();load()
}
function retry(){
 if(records.length>=list.length)return
 if(!current?.demo)resets++
 save();load()
}
function dispose(){++epoch;current?.dispose();current=null;iframe=null;root.replaceChildren()}
function showReport(visible){
 if(blind&&!visible&&records.length===list.length)return
 if(blind&&visible&&records.length!==list.length)return
 $('equipment').hidden=visible||blind
 $('back').hidden=blind&&!visible
 root.hidden=visible;results.hidden=agent||!visible;
 $('retry').hidden=visible
 for(const key of ['skip','report'])$(key).hidden=blind||visible;
 current?.pause(visible);
 if(!visible)return;
 window.scrollTo(0,0);
 const r=summary(list,records),percent=(100*r.passed/list.length).toFixed(1)+'%',end=records.length===list.length;
 $('where').textContent=blind?bi('盲测结果','Blind results'):bi('练习结果','Practice results');
 const configurations=[...new Set(records.map(t=>t.robot+' + '+t.hand))]
 $('protocol').textContent=['robo-panda',format,locale,...configurations].join(' / ');
 $('total').textContent=bi('通过 ','Passed ')+r.passed+' / '+list.length+'　'+percent;
 const desc=bi('已提交 '+r.submitted+'　跳过 '+r.skipped+'　待做 '+r.pending,'Submitted '+r.submitted+' · Skipped '+r.skipped+' · Pending '+r.pending);
 $('details').textContent=desc;
 $('resume').textContent=end?bi('再做一遍','Run again'):bi('继续','Continue');
 if(blind)$('resume').textContent=bi('回任务库','Task library')
 $('resume').onclick=()=>{
  if(end&&blind){location.assign($('back').href);return}
  if(end){records=[];resets=0;$('last').textContent='';save();load()}
  else{showReport(false);$('where').textContent=counter()}
 };
 const breakdown=$('breakdown'),lines=[];breakdown.replaceChildren();
 for(const [key,label,dictionary] of [['source',bi('来源','Source'),pretty],['room',bi('场景','Room'),rooms],['skill',bi('动作','Skills'),skills]]){
  const line=element(breakdown,'div','');element(line,'b',label);
  const parts=Object.entries(r[key]).map(([k,v])=>bi(...dictionary[k])+' '+v.passed+'/'+v.total);
  for(const text of parts)element(line,'span',text);
  lines.push(label+'  '+parts.join(' · '))
 }
 $('share').onclick=()=>copy($('share'),link);
 const totalResets=r.rows.reduce((n,t)=>n+t.resets,0);
 const text=[$('protocol').textContent,$('total').textContent,desc+bi('　重置 ',' · Resets ')+totalResets,...lines,link].join('\n');
 $('copy').onclick=()=>copy($('copy'),text);
 $('csv').onclick=()=>{
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([csv(r.rows.map(t=>({...t,version:format,language:locale,link:blind?link:t.robot?runURL(list,locale,{robot:t.robot,hand:t.hand}):link})))],{type:'text/csv;charset=utf-8;'}));
  a.href=url;a.download='robo-panda-'+(blind?protocol:version)+'-'+r.rows.length+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
 };
 $('cols').replaceChildren();$('rows').replaceChildren();const h=element($('cols'),'tr','');
 for(const v of ['#',bi('任务','Task'),'ID',bi('结果','Status'),bi('得分','Score'),bi('耗时','Time'),bi('重置','Resets'),bi('设备','Hardware')])element(h,'th',v);
 for(const t of r.rows){
  const tr=element($('rows'),'tr',''),pass=t.score===100;
  if(t.reason!==undefined||t.peakForceN!==undefined)tr.dataset.sensors=JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k])=>['peakForceN','clampN','travelMm','valveDeg','strokeMm','holdMs','fault','reason','stops','depthMm','tiltDeg','layoutSeed','tipHeightMm','wellUL','tipUL','tested','isolated','moves','discsOnC','gate','offsetMm','sorted','sequenceLength','delivered','interlockPhase'].includes(k))));
  const state=t.status==='pending'?bi('待做','Pending'):t.status==='skipped'?bi('跳过','Skipped'):pass?bi('通过','Passed'):bi('未通过','Failed');
  for(const v of [t.order,t.title,t.id,state,t.score===''?'—':t.score,t.seconds===''?'—':t.seconds+' s',t.resets,t.robot?t.robot+' / '+t.hand:'—'])element(tr,'td',v);
  if(pass)tr.children[3].className='good'
  else if(t.reason)element(tr.children[3],'small',' · '+explain(t.reason,bi))

 }
}
const counter=()=>records.length+1+' / '+list.length;
async function load(){
 dispose();
 if(records.length===list.length){showReport(true);return}
 const token=epoch,t=list[records.length];
 showReport(false);$('where').textContent=counter();document.title=blind?'robo-panda':t.title+' · robo-panda';
 root.className='';window.scrollTo(0,0);
 if(t.source==='challenge'){
  if(layoutSeed==null){layoutSeed=crypto.getRandomValues(new Uint32Array(1))[0];save()}
  t.layoutSeed=layoutSeed
 }
 if(['core','table','desk'].includes(t.source)){
  const f=document.createElement('iframe');
  // One draw per question. Resetting must not reroll a blind layout.
  if(blind){
   if(layoutSeed==null){layoutSeed=crypto.getRandomValues(new Uint32Array(1))[0];save()}
   f.dataset.layoutSeed=String(layoutSeed)
  }
  f.title=t.title;f.src='scene.html?rev=83ff40a&lang='+locale+'&id='+encodeURIComponent(t.id)+'&'+new URLSearchParams(hw)+(params.get('look')==='classic'?'&look=classic':'')+(blind?'&blind=1':'')+(agent?'&agent=1':'');iframe=f;root.append(f);return
 }
 root.className='empty';
 const loading=element(root,'div','')
 const status=element(loading,'p',bi('正在准备机械臂…','Loading the arms…'))
 const bar=element(loading,'progress','')
 bar.setAttribute('aria-label',bi('加载进度','Loading progress'))
 const delay=element(loading,'div','')
 delay.hidden=true
 element(delay,'p',bi('一段时间没有下载进度，可以继续等待或重新加载。','No recent progress. Wait or reload to retry.'))
 const reload=element(delay,'button',bi('重新加载','Reload'))
 reload.className='btn'
 reload.onclick=()=>location.reload()
 let timer
 function watch(){
  clearTimeout(timer)
  delay.hidden=true
  timer=setTimeout(()=>{if(epoch===token)delay.hidden=false},15000)
 }
 watch()
 function update(bytes,total){
  if(epoch!==token)return
  watch()
  if(!bytes){status.textContent=bi('正在初始化场景…','Preparing the scene…');bar.removeAttribute('value');return}
  const mb=n=>(n/1e6).toFixed(1)
  status.textContent='MuJoCo　'+mb(bytes)+(total?' / '+mb(total):'')+' MB'
  if(total){bar.max=total;bar.value=bytes}
 }
 try{
  const init=ready(update)
  const [{setup},runtime]=await Promise.all([import('./controls.mjs'),prepareScene(init,t,hw)])
  if(epoch!==token)return;
  current=setup(root,blind?{...t,rule:objective(t,bi)}:t,runtime,(score,seconds,panel,sensors)=>record('submitted',score,seconds,panel,sensors),retry,blind);
  if(root.hidden)current.pause(true)
 }catch(e){
  if(epoch!==token)return;
  console.error(e)
  root.className='empty'
  status.textContent=bi('场景未能加载。','Could not load the scene.')
  delay.hidden=false
  delay.firstElementChild.textContent=e.message
  bar.remove()
  root.replaceChildren(loading)
 }finally{clearTimeout(timer)}
}
window.addEventListener('message',e=>{
 const m=e.data;
 if(e.origin!==location.origin||!iframe||e.source!==iframe.contentWindow||m?.type!=='robo-result'||m.id!==list[records.length]?.id)return;
 if(Number.isFinite(m.score)&&Number.isFinite(m.seconds))record('submitted',m.score,m.seconds,'universal')
});
if(!blind)pickerFor($('equipment'),hw,bi,()=>{
 const url=new URL(location.href)
 for(const [k,v] of Object.entries(hw))url.searchParams.set(k,v)
 history.replaceState(null,'',url)
 updateBack();link=shareURL();key='robo-panda:'+link
 retry()
},agent).catch(e=>console.warn('Could not load equipment list',e))
$('retry').onclick=retry
if(!blind){$('skip').onclick=()=>record('skipped');$('report').onclick=()=>showReport(true)}
if(list.length&&acceptsVersion(params.get('v'))){save();load()}
else{
 $('back').hidden=false;root.className='empty';root.textContent=bi('题组链接已失效，请返回任务库重新选题。','Unknown tasks or version. Pick a new set in Tasks.');
 for(const key of ['skip','retry','report'])$(key).hidden=true
}
