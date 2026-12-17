import {jobs} from './industry.mjs';
import {tasks,classify,rooms,skills} from './tasks.mjs';
import {mainIDs,primary,challenges} from './challenges.mjs'
export const version='practice-5.5';
// Share links keep the ordered task selection. Local scores use the
// current version and hardware key, even for links from a prior release.
export const acceptsVersion=v=>v==null||['practice-1','practice-2','practice-3','practice-4','practice-5','practice-5.0','practice-5.1','practice-5.2','practice-5.3','practice-5.4',version].includes(v);
export const fieldTasks=Object.freeze(['vise-clamp','valve-turn','spring-test','pour','wipe','fold','cabinet','insert','seal','gpu-insert','cafe-offset']);
export function library(base,english=false){
 const tr=(a,b)=>english?b:a;
 const core=base.map(c=>({...classify(c),source:'core',family:c.type==='classic'?c.id:c.type}));
 const extended=tasks.map(c=>({...c,source:'motion',family:c.kind,title:tr(...c.title),rule:tr(...c.goal)}));
 const station=[
  ['gpu-insert','bench','fit','gpu','装入显卡','Install a graphics card',
   '把左侧支架上的显卡插进右侧主板，松爪后抬手。','Move the card from the left rack to the motherboard on the right. Release and lift away.'],
  ['gpu-remove','bench','fit','gpu','取出显卡','Remove a graphics card',
   '从右侧主板垂直拔出显卡，放稳在左侧支架上。','Lift the card out of the motherboard on the right and seat it in the rack on the left.'],
  ['cafe-pair','kitchen','pair','carry','端两杯茶','Serve two cups of tea',
   '双手端稳托盘，越过挡条，放到前面的垫子上再松手抬起。','Carry both cups over the rail. Set the tray on the front mat, release and lift away.'],
  ['cafe-offset','kitchen','pair','carry','端一盘偏重的茶','Carry an uneven load',
   '分别对准两个把手，端起偏重的托盘。越过挡条，放稳再松手抬起。','Line up both hands with the handles. Lift the uneven load over the rail, set it on the mat and withdraw.']
 ].map(([id,room,skill,family,zh,en,a,b])=>({
  id,source:'station',room,skills:[skill],family,title:tr(zh,en),rule:tr(a,b),
  hint:family==='gpu'?['用侧视图让指尖对准顶部带细纹的夹块，夹稳后竖直提起。碰到槽边时先抬起，再用小步长对齐。','Use Side to center the pads on the ribbed top block. Grip and lift vertically. If the edge catches, lift and realign with smaller steps.']:
   ['夹住两侧把手后选双臂，两手会一起移动。','Grip both handles. Select Both to move the hands together.']
 }));
 for(const [id,t] of Object.entries(jobs)){
  station.push({id,source:'station',room:t.room,skills:[t.skill],family:t.family,title:tr(...t.title),rule:tr(...t.rule),hint:t.hint})
 }
 const table=['breakfast','condiments','place-setting','tea-clear','shelf','space-cookie'].map(id=>{
  const c=core.find(t=>t.id===id);
  return {...c,source:'table',id:'table-'+id,room:'kitchen',title:c.title+tr(' · 有干扰物',' · Clutter'),rule:c.rule+tr(' 周围杂物留在原位。',' Leave other items in place.')}
 });
 const desk=[
  ['select','按款取货','Pick the edition','按要求取出指定蜡笔盒，另一盒和校车留在原位。','Lift the specified crayon box. Leave the other box and bus in place.'],
  ['sequence','分步收纳','Pack in order','按顺序把两盒蜡笔放入指定托盘。','Pack each box in its assigned tray in order.'],
  ['exchange','调换陈列','Exchange boxes','交换两个托盘中的蜡笔盒，校车留在原位。','Swap the boxes without moving the bus.'],
  ['cleanup','收好手工桌','Clear the desk','先将校车停在中盘，再按顺序收好蜡笔盒。','Park the bus in the middle before filing the boxes in order.']
 ].map(([id,a,b,c,d])=>({source:'desk',id:'desk-'+id,title:tr(a,b),rule:tr(c,d),room:'art',skills:['pnp'],family:'desk'}));
 return [...station.slice(4),...extended.slice(0,7),...station.slice(0,4),...table.slice(0,1),...desk.slice(0,1),...extended.slice(7),...table.slice(1),...desk.slice(1),...core,...challenges(english)]
}
export function resolve(all,ids){
 const map=new Map(all.map(c=>[c.id,c]));
 const keys=[...new Set(ids.split(',').filter(Boolean))];
 return keys.every(k=>map.has(k))?keys.map(k=>map.get(k)):[]
}
export function subsets(all,filter){
 const {skill,room,pool,q='',set}=filter;
 return (set==='main'?primary(all):all).filter(c=>(!skill||c.skills.includes(skill))&&(!room||room===c.room)&&
  (!pool||pool===c.source||c.source==='core'&&pool===String(c.suite))&&
  (!set||set==='all'||set==='main'||set==='archive'&&!mainIDs.includes(c.id)||set==='legacy'&&c.source!=='challenge'||set==='industrial'&&Object.hasOwn(jobs,c.id)||set==='field'&&fieldTasks.includes(c.id)||set==='everyday'&&c.source==='core'&&c.variant||set==='sampler'&&c.source==='motion'&&!c.variant)&&
  [c.id,c.title,c.rule,c.group,c.source,c.family,c.room,...rooms[c.room],...c.skills,...c.skills.flatMap(k=>skills[k])].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
}
export function runURL(rows,lang,hardware){
 const query=hardware?'&'+new URLSearchParams(hardware):''
 return new URL('./?lang='+lang+'&v='+version+'&ids='+rows.map(c=>c.id).join(',')+query,import.meta.url).href
}
export async function copy(btn,value){
 const old=btn.textContent;
 try{await navigator.clipboard.writeText(value)}
 catch{window.prompt(bi('复制以下内容','Copy this text'),value);return}
 btn.textContent=bi('已复制','Copied');
 setTimeout(()=>{if(btn.textContent===bi('已复制','Copied'))btn.textContent=old},1600)
}
export const pretty={challenge:['新挑战','New challenges'],station:['操作工位','Workstations'],motion:['连续操作','Manipulation'],core:['基础操作','Core'],table:['餐桌','Tabletop'],desk:['手工桌','Art desk']};
export function summary(list,records){
 const count=(r)=>({total:r.length,submitted:r.filter(x=>x.status==='submitted').length,passed:r.filter(x=>x.status==='submitted'&&x.score===100).length,skipped:r.filter(x=>x.status==='skipped').length,pending:r.filter(x=>x.status==='pending').length});
 const rows=list.map((t,i)=>({order:i+1,version,source:t.source,id:t.id,room:t.room,skills:t.skills.join('|'),family:t.family,title:t.title,status:'pending',score:'',seconds:'',resets:0,...records[i]}));
 const group=key=>Object.fromEntries([...new Set(rows.flatMap(key))].map(k=>[k,count(rows.filter(t=>key(t).includes(k)))]));
 return {...count(rows),source:group(t=>[t.source]),room:group(t=>[t.room]),skill:group(t=>t.skills.split('|')),rows}
}
export function csv(rows){
 const quote=s=>'"'+String(s).replaceAll('"','""')+'"',cols=[...new Set(rows.flatMap(row=>Object.keys(row)))];
 return '\ufeff'+[cols,...rows.map(t=>cols.map(c=>t[c]??''))].map(row=>row.map(quote).join(',')).join('\r\n')
}
