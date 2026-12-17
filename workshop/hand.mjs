// Task-independent controls. Only selected arm setpoints and hardware limits
// are visible here. No object poses, success tests, IDs or per-task macros.
const clip=(v,l,h)=>Math.max(l,Math.min(h,v))
const degree=Math.PI/180
export function controller(config){
 const {arms,limits,changed=()=>{}}=config
 const selected=()=>c.side===2?[0,1]:[c.side]
 function read(i,j){
   const a=arms[i]
   return j===6?a.grip:j<3?a.goal[j]:a.wrist?a.wrist[j-3]:a.goal[j]
 }
 function bounds(j){
   let lo=-Infinity,hi=Infinity
   for(const i of selected()){
     const r=limits(i,j)
     if(!r)return null
     lo=Math.max(lo,r[0]-read(i,j));hi=Math.min(hi,r[1]-read(i,j))
   }
   return lo<=hi?[lo,hi]:null
 }
 function jog(axis,n){
   if(!Number.isFinite(n)||!Number.isInteger(axis)||axis<0||axis>5)return 0
   const r=bounds(axis)
   if(!r)return 0
   const delta=clip(n,...r)
   c.limit=Math.abs(n-delta)>1e-8?axis:null
   if(!delta)return 0
   for(const i of selected()){
     const a=arms[i]
     if(a.wrist)a.paired=c.side===2
     if(axis>=3&&a.wrist)a.wrist[axis-3]+=delta
     else a.goal[axis]+=delta
   }
   changed()
   return delta
 }
 function grip(v){
   if(!bounds(6)||!Number.isFinite(v))return
   c.limit=null
   for(const i of selected()){
     const q=clip(v,0,1)
     if(config.rig?.dex)arms[i].digits=arms[i].curls=arms[i].angles=null
     if(config.grip)config.grip(i,q)
     else arms[i].grip=q
   }
   changed()
 }
 const rig=config.rig
 const enabled=()=>!!rig?.dex&&!!bounds(6)&&selected().every(i=>rig.groups[i].links)
 const axes=()=>rig?.groups[c.active].axes??[]
 const count=rig?.groups.find(g=>g.links)?.links.length||0
 function digit(j,pct,tip=false){
   if(!enabled()||!Number.isInteger(j)||j<0||j>=count||!Number.isFinite(pct))return
   for(const i of selected()){
    const a=arms[i]
    a.digits??=Array(count).fill(a.grip);a.curls??=Array(count).fill(a.grip)
    ;(tip?a.curls:a.digits)[j]=clip(pct,0,1)
    for(const ax of rig.groups[i].links[j])if(ax.tip===tip&&a.angles)delete a.angles[ax.name]
    const grip=Math.min(a.digits[0],Math.max(...a.digits.slice(1)))
    if(config.grip)config.grip(i,grip)
    else a.grip=grip
   }
   changed()
 }
 function posture(values){
   if(!enabled())return
   for(let j=0;j<count;j++){digit(j,values[j]??0);digit(j,values[j]??0,true)}
 }
 function joint(index,delta){
   if(!enabled()||!Number.isInteger(index)||!axes()[index]||!Number.isFinite(delta))return
   for(const i of selected()){
    const a=arms[i],axis=rig.groups[i].axes[index]
    a.angles??={}
    a.angles[axis.name]=clip(rig.target(a,axis)+delta,axis.lo,axis.hi)
   }
   changed()
 }
 const c={height:config.height,dex:!!rig?.dex,digit,posture,joint,axes,count,enabled,
  actual(j){return rig.actual(axes()[j])},
  target(j){return rig.target(arms[c.active],axes()[j])},
  positions(i,tip=false){return (tip?arms[i].curls:arms[i].digits)||Array(count).fill(arms[i].grip)},side:config.side??0,step:config.step??10,jog,read,grip,bounds,
   get active(){return c.side===1?1:0},
   select(i){if([0,1,2].includes(i)){c.limit=null;c.side=i;config.select?.(i)}},
   drag(dx,dy){const f=c.step<=2?.2:1;jog(0,dx*f);jog(1,dy*f)},
   tool:config.tool,stop(){c.limit=null;if(config.stop)config.stop()
    else for(const a of arms)a.goal.splice(0,a.now.length,...a.now)
    changed()
   }}
 return c
}
export function mount(element,c,bi,surface,delta,mapAt,blind=false){
 const el=(parent,tag,txt='')=>{const n=document.createElement(tag);n.textContent=txt;parent.append(n);return n}
 const row=(cls='')=>{const r=el(element,'div');r.className=cls;return r}
 const btn=(r,name,act)=>{const b=el(r,'button',name);b.type='button';b.onclick=()=>{act();update()};return b}
 const pressed=(a,i)=>a.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 element.classList.add('hands')
 const sel=row('hc-arm')
 const hands=[bi('左臂','Left'),bi('右臂','Right'),bi('双臂','Both')].map((v,i)=>btn(sel,v,()=>c.select(i)))
 const steps=row('hc-steps'),sizes=[.5,2,10,40]
 el(steps,'span',bi('步长 mm','Step mm'))
 const choices=sizes.map(n=>btn(steps,n,()=>c.step=n))
 const jogs=row('hc-jogs')
 const labels=[bi('向后','Back'),bi('向前','Forward'),bi('向左','Left'),bi('向右','Right'),bi('下降','Lower'),bi('抬升','Raise')]
 const dirs=labels.map((v,i)=>btn(jogs,['X− ','X+ ','Y− ','Y+ ','Z− ','Z+ '][i]+v,()=>c.jog(i>>1,(i%2?1:-1)*c.step*.001)))
 const grasp=row('hc-grip')
 const open=btn(grasp,bi('松开','Open'),()=>c.grip(0)),close=btn(grasp,bi('夹紧','Close'),()=>c.grip(1))
 const stop=btn(grasp,bi('停止移动','Stop'),()=>c.stop())
 const fingers=[]
 if(c.dex){
  const r=row('hc-pose')
  const hold=(label,v)=>{
   const b=btn(r,label,()=>c.posture(v))
   fingers.push(()=>{b.disabled=!c.enabled()})
  }
  hold(bi('对捏','Pinch'),[1,1])
  hold(bi('三指合','Tripod'),[1,1,1])
  hold(bi('伸食指','Point'),Array.from({length:c.count},(_,i)=>i===1?0:.92))
  const detail=el(element,'details')
  detail.className='hc-digits'
  const title=el(detail,'summary')
  el(detail,'small',blind?bi('目标角度','Target angles'):bi('关节角度　实测 / 目标','Angles · Measured / target'))
  const selector=el(detail,'div');selector.className='hc-chips'
  let finger=0
  const names=[bi('拇指','Thumb'),bi('食指','Index'),bi('中指','Middle'),bi('无名指','Ring'),bi('小指','Little')]
  const buttons=Array.from({length:c.count},(_,j)=>btn(selector,names[j]||String(j+1),()=>finger=j))
  fingers.push(()=>{
   r.hidden=detail.hidden=!c.enabled()
   title.textContent=bi('逐指与关节','Fingers & joints')
   pressed(buttons,finger)
  })
  for(const tip of [false,true]){
   const name=tip?bi('指尖弯曲','Curl'):bi('指根合拢','Flex')
   const line=el(detail,'label');el(line,'span',name)
   const nudge=n=>c.digit(finger,c.positions(c.active,tip)[finger]+n,tip)
   const minus=btn(line,'−',()=>nudge(-.1)),v=el(line,'input'),plus=btn(line,'+',()=>nudge(.1))
   for(const b of [minus,plus])b.setAttribute('aria-label',name+' '+b.textContent)
   v.type='range';v.min=0;v.max=100;v.step=1;v.setAttribute('aria-label',name)
   v.oninput=()=>{c.digit(finger,Number(v.value)/100,tip);update()}
   fingers.push(()=>{
    const value=Math.round(c.positions(c.active,tip)[finger]*100)
    v.value=value;v.disabled=!c.enabled()
    minus.disabled=plus.disabled=v.disabled
   })
  }
  const exact=el(detail,'div')
  let previous=''
  const fields=[]
  fingers.push(()=>{
   const id=c.active+'-'+finger
   if(previous!==id){
    exact.replaceChildren();fields.length=0;previous=id
    c.axes().forEach((axis,k)=>{
     if(axis.j!==finger)return
     const line=el(exact,'label')
     el(line,'span',axis.name)
     const a=btn(line,'−5°',()=>c.joint(k,-5*degree)),out=el(line,'output'),b=btn(line,'+5°',()=>c.joint(k,5*degree))
     a.setAttribute('aria-label',axis.name+' −5°');b.setAttribute('aria-label',axis.name+' +5°')
     fields.push(()=>{
      const target=Math.round(c.target(k)/degree)+'°'
      const reading=blind?target:Math.round(c.actual(k)/degree)+'° / '+target
      if(out.textContent!==reading)out.textContent=reading
      out.title=[axis.lo,axis.hi].map(x=>Math.round(x/degree)+'°').join(' – ')
      a.disabled=b.disabled=!c.enabled()
     })
    })
   }
   for(const fn of fields)fn()
  })
  update.measure=()=>{if(detail.open)for(const fn of fields)fn()}
 }
 const detail=el(element,'details')
 el(detail,'summary',bi('高度、腕部和夹爪','Height, wrist and grip'))
 const axes=[bi('高度','Height'),bi('偏航','Yaw'),bi('俯仰','Pitch'),bi('滚转','Roll'),bi('闭合','Closure')]
 const sliders=axes.map((name,i)=>{
   const line=el(detail,'label'),tag=el(line,'span',name),v=el(line,'input'),out=el(line,'output')
   const axis=i+2,k=i===0?1000:i===4?100:1/degree
   v.type='range';v.step=i===0?.5:1;v.setAttribute('aria-label',name)
   v.oninput=()=>{if(axis===6)c.grip(+v.value/k);else c.jog(axis,+v.value/k-c.read(c.active,axis));update()}
   return ()=>{
     const r=c.bounds(axis),val=c.read(c.active,axis)
     v.disabled=!r
     if(!r){out.textContent='—';return}
     v.min=Math.round((val+r[0])*k*10)/10;v.max=Math.round((val+r[1])*k*10)/10;v.value=val*k
     out.textContent=(Math.round(val*k*10)/10)+[' mm','°','°','°','%'][i]
   }
 })
 const tool=btn(detail,bi('工具开关','Tool switch'),()=>c.tool?.toggle())
 tool.hidden=!c.tool
 const info=el(element,'small')
 info.className='hc-height'
 if(blind)info.remove()
 const fingersMeasure=update.measure
 function heights(){
   if(blind)return
   const h=c.side===2?[0,1]:[c.side]
   const mm=fn=>h.map(i=>Math.round(10000*fn(i))/10).join(' / ')
   const actual=c.height?bi('实际 ','Actual ')+mm(c.height)+' · ':''
   const line=actual+bi('目标高度 ','Target Z ')+mm(i=>c.read(i,2))+' mm'+(c.step<=2?bi('　慢拖 ×0.2',' · Fine ×0.2'):'')
   const msg=c.limit==null?line:['X','Y','Z',...axes.slice(1)][c.limit]+bi(' 已到行程边界，可反向移动',' at travel limit · reverse to move')
   if(info.textContent!==msg)info.textContent=msg
 }
 update.measure=()=>{fingersMeasure?.();if(c.height)heights()}
 function update(){
   pressed(hands,c.side);pressed(choices,sizes.indexOf(c.step))
   dirs.forEach((b,i)=>{const r=c.bounds(i>>1);b.disabled=!r})
   open.disabled=close.disabled=!c.bounds(6)
   if(c.tool)tool.setAttribute('aria-pressed',String(c.tool.on()))
   for(const sync of sliders)sync()
   for(const sync of fingers)sync()
   heights()
 }
 let drag,project=delta
 surface.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||drag||element.hidden)return
   project=mapAt?.(e.offsetX,e.offsetY)??delta
   e.preventDefault();surface.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]
 }
 surface.onpointermove=e=>{
   if(!drag||e.pointerId!==drag[0]||element.hidden)return
   c.drag(...project(e.clientX-drag[1],e.clientY-drag[2]))
   drag=[e.pointerId,e.clientX,e.clientY];update()
 }
 surface.onpointerup=surface.onlostpointercapture=surface.onpointercancel=e=>{if(drag?.[0]===e.pointerId)drag=null}
 update()
 return update
}
export const wristBounds=[[-90,90],[-36,36],[-36,36]].map(pair=>pair.map(v=>degree*v))
export function driver(s,defaults){
 const free=!!s.move
 const rotations=defaults.rotation
 const ranges=free?[[-.087,.334],[-.315,s.crossReach],[.024,.235]]:
    [[-.057,.303],[-.272,.277],[defaults.low??.02,defaults.high??.22]]
 return controller({arms:s.arms,rig:s.rig,height:i=>s.tcp[i][2],side:defaults.side,step:defaults.step,stop:s.stop,
   limits(i,j){
     if(j===6)return [0,1]
     if(j>=3)return (!free&&(!i||s.fluid)?rotations?.[j-3]:null)??wristBounds[j-3]
     if(i&&j===1)return free?[-s.crossReach,.315]:[-.277,.35]
     if(i&&!free&&j===2)return [.02,.25]
     return ranges[j]
   },
   grip(i,v){s.arms[i].grip=v;if(s.cloth&&v<.35)s.cloth.held[i]=false},
   tool:defaults.trigger?{on:()=>s.valve,toggle:()=>s.valve=!s.valve}:null
 })
}
