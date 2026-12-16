import {boardParts} from './board.mjs'
import {detail,fitAssembly} from './surfaces.mjs'
import {slot} from './gpu.mjs'
import {attachBody} from './props.mjs'

export function electronics(s){
 return ({T,scene,cam,put,mat,box,disk,ring,plane,sheet,rand,metal,rubber,dark,listeners})=>{
  const pcb=mat('#153833',.48,.24),edge=mat('#2e4c42',.37)
  const nylon=mat('#151b1f',.63),cap=mat('#3d494d',.38,.25),blue=mat('#476578',.39,.35)
  // One circuit map per board. Fine pads and silkscreen share the same draw call.
  function circuit(base){
    const {map,c}=sheet(512)
    c.fillStyle=base;c.fillRect(0,0,512,512)
    for(let i=0;i<16;i++){
      const x=rand()*510,y=rand()*510,dir=rand()>.5?1:-1
      c.strokeStyle=i%2?'#547066':'#3d6257';c.lineWidth=1.25
      for(let k=0;k<11;k++){
        const u=x+4*k;c.beginPath();c.moveTo(u,y);c.lineTo(u,y+dir*65)
        c.lineTo(u+54,y+dir*119);c.lineTo(u+54,y+dir*218);c.stroke()
      }
    }
    for(let j=0;j<24;j++){
      const x=rand()*490,y=rand()*480
      c.fillStyle='#121e22';c.fillRect(x-2,y-2,27,25);c.fillStyle='#a3a69a'
      for(let i=0;i<5;i++)for(const h of [-6,24])c.fillRect(x+5*i,y+h,2,4)
    }
    c.strokeStyle='#dbdfd3';c.lineWidth=1;c.strokeRect(9,9,494,494)
    c.font='bold 12px monospace';c.fillStyle='#d8dfcf';c.fillText('REV 1.2     J1     PCIe',24,221)
    return mat('#ffffff',.51,.19,{map})
  }
  const repeated=new Map()
  function array(parent,material,x,y,z,w,h,d){
   if(!repeated.has(parent))repeated.set(parent,new Map())
   const list=repeated.get(parent)
   if(!list.has(material))list.set(material,[])
   list.get(material).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
  }
  const {x,board:y,cradle,halfGap}=slot
  // Keep controls and contacts available while the CC0 board streams in.
  // The component proxy and the collision boxes use the same bounds.
  const fallback=new T.Group();scene.add(fallback)
  box(x,.153,.00545,.226,.2304,.0109,nylon)
  box(x,.153,.01146,.225,.2304,.00108,pcb,fallback)
  plane(x,.153,.01202,.225,.2304,circuit('#1b3f36'),fallback)
  for(const [x0,y0,x1,y1,z] of boardParts)
   array(fallback,z>30?cap:nylon,(x0+x1)/2000,(y0+y1)/2000,(z+12)/2000,(x1-x0)/1000,(y1-y0)/1000,(z-12)/1000)
  detail(T,scene,fallback,'board',1,1,1)
  // GPU scene is operable even without the optional high-detail asset.
  const targets=[]
  function proxy(name,parent,u=0,v=0){
   const group=new T.Group()
   group.position.set(u,v,0)
   parent.add(group)
   targets.push([name,group])
   return group
  }
  box(0,0,.006,.242,.152,.012,dark,proxy('dock',scene,x,cradle))
  for(const v of [y,cradle]){
   const socket=v===y?nylon:blue,g=proxy('socket',scene,x,v)
   box(0,0,.015,.11,.028,.006,socket,g)
   for(const sign of [-1,1]){
    box(0,sign*(halfGap+.004),.023,.112,.008,.010,socket,g)
    box(sign*.055,0,.023,.006,.008,.010,socket,g)
   }
   box(-.023,0,.022,.003,.008,.008,metal,g)
  }
  const body=new T.Group()
  scene.add(body)
  listeners.push(attachBody(body,s.d,s.card))
  const g=proxy('card',body)
  box(0,0,.037,.168,.028,.074,cap,g)
  box(0,0,.091,.064,.024,.034,rubber,g)
  for(const [offset,width] of [[-.038,.022],[.014,.07]])
   box(offset,0,-.005,width,.002,.01,edge,g)
  for(const sign of [-1,1]){
   disk(sign*.04,.013,.037,.033,.0022,nylon,g).rotation.x=Math.PI/2
   ring(sign*.04,.014,.037,.033,.0006,metal,g).rotation.x=Math.PI/2
   disk(sign*.04,.014,.037,.009,.001,dark,g).rotation.x=Math.PI/2
  }
  const tray=scene.getObjectByName('fastener-tray')
  if(tray)targets.push(['tray',tray])
  fitAssembly(T,targets,dark)
  for(const [parent,types] of repeated)for(const [material,list] of types){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,list.length)
    list.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.frustumCulled=false;mesh.receiveShadow=true;parent.add(mesh)
  }
  return {camera(mode,w,h){
   const alt=[.69,Math.PI/2,.225][mode],yaw=[.59,0,0][mode]
   const height=Math.max([.48,.38,.32][mode],[.79,.49,.48][mode]*h/w),width=height*w/h
   Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
   const z=mode===1?.03:.078
   cam.position.set(x+2*Math.cos(alt)*Math.cos(yaw),2*Math.cos(alt)*Math.sin(yaw),z+2*Math.sin(alt))
   cam.up.set(-Math.sin(alt)*Math.cos(yaw),-Math.sin(alt)*Math.sin(yaw),Math.cos(alt))
   cam.lookAt(x,0,z);cam.updateProjectionMatrix()
   return {height,width,alt,yaw}
  }}
 }
}
