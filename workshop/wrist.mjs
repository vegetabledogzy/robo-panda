// A virtual fingertip camera. Only the measured tool frame enters the
// projection. Nothing here can read a target, command a grasp or grade a task.
export function wristCamera(T){
 const cam=new T.OrthographicCamera(-1,1,1,-1,.001,.85)
 const tip=new T.Vector3(),forward=new T.Vector3(),across=new T.Vector3(),down=new T.Vector3(),aim=new T.Vector3()
 let scale=0
 function follow(d,side,w,h,oblique=false){
  const m=d.site_xmat,i=side*9
  tip.fromArray(d.site_xpos,3*side)
  forward.set(m[i],m[i+3],m[i+6])
  across.set(-m[i+1],-m[i+4],-m[i+7])
  down.set(m[i+2],m[i+5],m[i+8])
  // The straight view uses the benchmark's 216 mm span and 37 mm standoff.
  // The offset view looks past the fingers towards the insertion edge.
  scale=Math.max((oblique?.252:.216)/w,(oblique?.172:.14)/h)
  cam.left=-scale*w/2;cam.right=-cam.left
  cam.bottom=-scale*h/2;cam.top=-cam.bottom
  cam.position.copy(tip).addScaledVector(down,oblique?-.068:-.037)
  aim.copy(tip).addScaledVector(down,oblique?.06:.1)
  if(oblique)cam.position.addScaledVector(forward,.122).addScaledVector(across,.055)
  cam.up.copy(forward).negate()
  cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  return cam
 }
 function delta(dx,dy){
  // Invert the projection of world XY onto screen right/up. Avoid extreme
  // drag gain on an almost horizontal wrist. Z always remains a separate jog.
  const e=cam.matrixWorld.elements
  const det=e[0]*e[5]-e[1]*e[4]
  const k=scale/((Math.sign(det)||1)*Math.max(.35,Math.abs(det)))
  return [(dx*e[5]+dy*e[1])*k,(-dy*e[0]-dx*e[4])*k]
 }
 return {cam,follow,delta}
}

// All sizes below are CSS pixels. The scissor and pointer hit areas share
// one rectangle even on HiDPI displays and when the panel changes width.
export function wristLayout(width,height,side,expanded){
 const paired=side===2
 if(expanded!==null)return [{x:0,y:0,w:width,h:height,side:paired?expanded:side,full:true}]
 const gap=width<520?8:14
 const w=Math.min(300,Math.round(Math.max(148,width*.29)),Math.floor((width-3*gap)/2),Math.floor((height-104)*1.38))
 const h=Math.round(w*.74)
 return (paired?[0,1]:[side]).map(i=>({x:paired&&!i?gap:width-w-gap,y:gap,w,h,side:i,full:false}))
}

export function wristPanel(field,tabs,bi,c,vis,make,button){
 let enabled=false,expanded=null,angled=false,previous=''
 const toggle=button(tabs,bi('腕部','Wrist'),()=>{
  enabled=!enabled;expanded=null;sync()
 },'wrist-toggle')
 toggle.setAttribute('aria-pressed','false')
 const frames=[0,1].map(i=>{
  const frame=make(field,'div','','wrist-frame')
  frame.hidden=true
  const bar=make(frame,'div','','wrist-bar')
  const name=bi(i?'右腕':'左腕',i?'Right':'Left')
  make(bar,'span',name)
  const angle=button(bar,'',()=>{angled=!angled;sync()},'wrist-angle')
  const size=button(bar,'',()=>{expanded=expanded===null?i:null;sync()},'wrist-size')
  make(frame,'i','','wrist-center')
  return {frame,name,angle,size}
 })
 function sync(){
  const {width,height}=vis.size()
  const state=[enabled,c.side,expanded,angled,width,height].join('/')
  if(previous===state)return
  previous=state
  toggle.setAttribute('aria-pressed',String(enabled))
  const rects=enabled?wristLayout(width,height,c.side,expanded):[]
  const full=enabled&&expanded!==null
  field.classList.toggle('with-wrist',enabled)
  field.classList.toggle('wrist-full',full)
  for(const {frame} of frames)frame.hidden=true
  for(const r of rects){
   const {frame,name,angle,size}=frames[r.side]
   frame.hidden=false
   frame.classList.toggle('angled',angled)
   Object.assign(frame.style,{left:r.x+'px',bottom:r.y+'px',width:r.w+'px',height:r.h+'px'})
   angle.textContent=angled?bi('正看','Straight'):bi('斜看','Tilt')
   angle.setAttribute('aria-pressed',String(angled))
   size.textContent=full?'↙':'↗'
   size.title=full?bi('缩小','Minimize'):bi('放大','Expand')
   size.setAttribute('aria-label',size.title+' '+name)
   r.oblique=angled
  }
  vis.wrists(rects)
 }
 return {sync,restore(){expanded=null;sync()}}
}
