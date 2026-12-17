import {primary} from './challenges.mjs'
// Shared by the task library, browser and isolated screenshot runner.
export const protocol='visual-1'

// A compact reference keeps task names out of handoff links and browser chrome.
// This is not encryption. The isolated runner never sends a URL to the model.
function code({id}){
 let n=2166136261
 for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)
 return (n>>>0).toString(36)
}
export function sample(rows,count=rows.length){
 const n=Number(count)
 if(!Number.isInteger(n)||n<1||n>rows.length)throw RangeError('Invalid task count')
 const a=rows.slice()
 for(let i=0;i<n;i++){
  const j=i+Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*(a.length-i))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a.slice(0,n)
}
export function blindURL(rows,lang,options={}){
 const query=new URLSearchParams({lang,blind:'1',protocol,...options})
 if(Array.isArray(rows))query.set('pack',rows.map(code).join('.'))
 else {query.set('count',String(rows));query.set('scope','main')}
 return new URL('./?'+query,import.meta.url).href
}
export function blindList(all,query){
 if(query.has('protocol')&&query.get('protocol')!==protocol)return []
 if(query.has('pack')){
  const byCode=new Map(all.map(t=>[code(t),t]))
  const list=query.get('pack').split('.').map(k=>byCode.get(k))
  return byCode.size===all.length&&list.every(Boolean)&&new Set(list).size===list.length?list:[]
 }
 const ids=query.get('ids')??query.get('task')
 if(ids!=null){
  const byID=new Map(all.map(t=>[t.id,t]))
  const list=ids.split(',').map(k=>byID.get(k))
  return list.every(Boolean)&&new Set(list).size===list.length?list:[]
 }
 const count=query.get('count')??'1'
 const main=primary(all)
 const pool=!query.has('scope')&&(count==='all'||Number(count)>main.length)?all.filter(t=>t.source!=='challenge'):main
 try{return sample(pool,count==='all'?pool.length:count)}catch{return []}
}
export function handoff(url,english){
 return (english?'Open this link in a fresh session. Use only screenshots and the mouse. Complete the goal shown on each screen and submit each task. Stop at the results. Do not use page internals, other tools or outside information.':'请在新会话中打开链接，只看截图，用鼠标完成画面中的目标。每题完成后提交，到结果页停止。请勿读取页面内部数据、调用其他工具或查阅外部资料。')+'\n'+url
}

// State the acceptance criteria without suggesting a grip, camera or path.
export function objective(t,bi){
 if(t.family==='fold')return t.variant
  ?bi('近边与远边对折后相差不超过 30 mm，松手后保持平整。','Fold the near edge onto the far edge. Leave it flat and released, aligned within 30 mm.')
  :bi('衣服对折铺平，下摆与肩部相差不超过 30 mm，双手离开。','Leave the shirt folded flat with the hem within 30 mm of the shoulders and both hands clear.')
 if(t.family==='gpu')return t.id==='gpu-insert'
  ?bi('显卡完全插入主板插槽，松手后双爪离开。','Leave the card fully seated in the motherboard slot with the grippers clear.')
  :bi('显卡稳放在支架上，双爪离开。','Leave the card seated in the rack with the grippers clear.')
 if(t.family==='carry')return bi('托盘和两杯茶稳放在前方垫子上，双手离开。','Leave the tray and both cups stable on the front mat with both hands clear.')
 if(t.family==='valve')return bi('手阀松开后保持在 82–90°，夹力不超过 85 N。','Leave the valve at 82–90° after release. Grip force must stay below 85 N.')
 if(t.family==='vise')return bi('工件两侧夹力至少 5 N，单侧峰值不超过 160 N。撤手后保持 0.5 秒。','Keep at least 5 N on both faces for 0.5 s after withdrawal. Peak force must stay below 160 N per face.')
 return t.rule
}
