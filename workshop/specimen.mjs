// Unranked hardware check. The specimen has no coupling to either arm.
import {station} from './station.mjs'
export function trial(bi){
 return {id:'grasp-check',room:'bench',family:'specimen',source:'station',skills:['pnp'],
  title:bi('试手 · 提起试件','Hand check · Lift the sample'),
  rule:bi('把 48 克的试件提起至少 40 毫米，夹稳半秒。','Lift the 48 g sample at least 40 mm and hold for half a second.'),
  hint:['先用左臂下降 110 毫米，再合拢手指。确认接触后上抬。换手会重新开始。','Lower the left arm by 110 mm. Close the fingers, check contact, then lift. Changing hardware restarts the test.']}
}
export function specimen(mj,source){
 const sample='<body name="sample" pos=".12 -.13 .035"><freejoint/><geom type="box" size=".065 .015 .035" mass=".048" friction="1 .005 .0001" solref=".005 1"/></body>'
 return station(mj,source.replace('_SCENE_',sample),'grasp-check','bench',i=>[.12,i?.12:-.12,.16],({s,m,d,body})=>{
  const id=s.sample=body('sample'),geom=m.body_geomadr[id],v=m.jnt_dofadr[m.body_jntadr[id]]
  function observe(){
   const forces=d.efc_force,contacts=d.contact,ids=m.geom_bodyid
   let mask=0,support=false
   for(let i=0;i<d.ncon;i++){
    const c=contacts.get(i),a=c.geom1,b=c.geom2,row=c.efc_address
    c.delete()
    if(row<0||forces[row]<.005||(a!==geom&&b!==geom))continue
    const other=ids[a===geom?b:a],pad=s.rig.indexOf(other)
    if(pad>=0&&forces[row]>.025)mask|=1<<pad
    if(!other||other>id)support=true
   }
   contacts.delete()
   return {mask,held:(mask&3)===3||(mask&12)===12,support,lift:d.xpos[id*3+2]-.035,
    speed:Math.hypot(...d.qvel.subarray(v,v+3))}
  }
  return {all:[id],observe,idle:()=>({stable:0,stops:0}),judge(h,f){
   h.stable=f.held&&!f.support&&f.lift>=.04&&f.speed<.02?h.stable+1:0
   if(h.stable>=250)h.passed=true
  }}
 })
}
export function specimenSkin(s){
 return ({T,scene,box,mat,listeners,sheet,cam})=>{
  const g=new T.Group();scene.add(g)
  const shell=mat('#c3ac86',.8),ink=mat('#303834'),edge=mat('#ae956e')
  box(0,0,0,.13,.03,.07,shell,g)
  for(const x of [-.045,.045])box(x,0,0,.005,.0301,.0701,edge,g)
  const {c,map}=sheet(256)
  c.fillStyle='#f5f2e7';c.fillRect(0,0,256,256)
  c.fillStyle='#1d2927';c.font='bold 40px monospace';c.fillText('S-048',18,74)
  c.font='26px monospace';c.fillText('48 g',18,114)
  for(let i=22;i<232;i+=7)c.fillRect(i,150,1+(i*17)%4,62)
  const tag=new T.Mesh(new T.PlaneGeometry(.022,.026),mat('#ffffff',.7,0,{map}))
  tag.position.set(.0651,0,.002);tag.rotation.order='ZYX';tag.rotation.z=Math.PI/2;tag.rotation.x=Math.PI/2;g.add(tag)
  box(0,0,.0351,.0003,.03,.0001,ink,g)
  listeners.push(()=>{
   const i=s.sample,d=s.d
   g.position.fromArray(d.xpos,3*i)
   const [w,x,y,z]=d.xquat.subarray(4*i,4*i+4)
   g.quaternion.set(x,y,z,w)
  })
  return {camera(mode,w,h){
   const alt=[.62,Math.PI/2,.22][mode],yaw=mode===2?1.18:.0
   const height=Math.max(.48,.68*h/w),width=height*w/h
   Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
   cam.position.set(.12+2*Math.cos(alt)*Math.cos(yaw),-.09+2*Math.cos(alt)*Math.sin(yaw),.155+2*Math.sin(alt))
   cam.up.set(-Math.sin(alt)*Math.cos(yaw),-Math.sin(alt)*Math.sin(yaw),Math.cos(alt))
   cam.lookAt(.12,-.09,.155);cam.updateProjectionMatrix()
   return {height,width,alt,yaw}
  }}
 }
}
