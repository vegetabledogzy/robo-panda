import {actuate} from './robots.mjs'
import {classify} from './tasks.mjs'
import {surroundings,bindProps,propXML} from './props.mjs'
import {drawProps} from './objects.mjs'

// Practice-only adapter. Neither the blind model nor its roster of judged
// items is modified. Keep unrelated contacts distinct from robot contacts.
export function workspace(id){
 const state={bind(mj,m,d,source){state.rig=actuate(mj,m,d,source);return state.rig},ids:new Set(),props:[],update(){},plan:[]}
 state.model=(xml,trial,items,definition)=>{
  const room=id.startsWith('desk-')?'art':id.startsWith('table-')?'kitchen':classify(definition).room
  state.room=room
  state.plan=surroundings(room,id,trial,items)
  const parked=state.plan.map(p=>({...p,x:p.x+1.4}))
  return xml.replace('</worldbody>',propXML(parked)+'</worldbody>')
 }
 state.reset=(mj,m,d)=>{
  state.props=bindProps(mj,m,state.plan)
  state.ids=new Set(state.props.map(p=>p.id))
  for(const p of state.props){
   const j=m.body_jntadr[p.id],q=m.jnt_qposadr[j],v=m.jnt_dofadr[j]
   d.qpos.set(m.qpos0.subarray(q,q+7),q);d.qpos[q]=p.x
   d.qvel.fill(0,v,v+6);d.qacc_warmstart.fill(0,v,v+6)
  }
 }
 state.attach=(T,scene,d)=>{
  const listeners=[]
  const mat=(color,r=.58,m=.02,extra={})=>new T.MeshStandardMaterial({
    color:new T.Color(color).convertSRGBToLinear(),roughness:r,metalness:m,envMapIntensity:.54,...extra
  })
  const put=(geometry,material,x,y,z,parent)=>{
   const o=new T.Mesh(geometry,material)
   o.castShadow=o.receiveShadow=true;o.position.set(x,y,z);parent.add(o);return o
  }
  function sheet(n){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=n
   const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;map.anisotropy=2
   return {map,c:canvas.getContext('2d')}
  }
  const box=(x,y,z,w,l,h,m,g)=>put(new T.BoxGeometry(w,l,h),m,x,y,z,g)
  drawProps({T,scene,put,box,mat,sheet,metal:mat('#b1b8ba',.3,.7),brass:mat('#ca9e58',.3,.68),
    rubber:mat('#1e272c'),dark:mat('#384347',.39,.33),listeners},{props:state.props,d})
  state.update=()=>{for(const sync of listeners)sync()}
  state.update()
 }
 return state
}
// Hook into the practice copy of the loaded simulator only.
export function adapt(source){
 const replacements=[
  ["fingerIds=['Lleft_finger','Lright_finger','Rleft_finger','Rright_finger'].map(bodyId)",'fingerIds=host.surface.bind(mj,m,d,modelSource)'],
  ['if(!next||next.nmesh!==67||next.nu!==8)', 'if(!next||!next.nmesh||!next.nu)'],
  ['mj.mj_resetData(m,d);','mj.mj_resetData(m,d);host.surface.rig.reset();'],
  ['parked=d.qpos.slice(0,24)','parked=d.qpos.slice(0,host.surface.rig.robotEnd)'],
  ['d.ctrl[i*4]=a.grip','host.surface.rig.drive(i,a)'],
  ['d.qpos[i*12+7]>.036','host.surface.rig.released(i)'],
  ['const xml=sceneXML(t,items);','const xml=host.surface.model(sceneXML(t,items),t,items,catalog[t.k]);'],
  ['function setProps(){','function setProps(){host.surface.reset(mj,m,d);'],
  ['}else prop.robot=true;', '}else if(host.surface.ids.has(other))prop.rest.push(-2);else prop.robot=true;']
 ]
 for(const [a,b] of replacements){
   if(!source.includes(a))throw Error('Practice model version mismatch')
   source=source.replace(a,b)
 }
 return source
}
