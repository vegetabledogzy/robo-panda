import {boardParts} from './board.mjs'
import {detail} from './surfaces.mjs'
import {slot} from './gpu.mjs'
import {attachBody} from './props.mjs'

export function electronics(s){
 return ({T,scene,cam,put,mat,box,disk,ring,plane,sheet,rand,metal,brass,rubber,dark,listeners})=>{
  const pcb=mat('#153833',.48,.24),edge=mat('#2e4c42',.37),nickel=mat('#858d90',.3,.72)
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
  for(const v of [y,cradle]){
   const board=v===y
   if(!board){
    box(x,v,.006,.242,.152,.012,dark)
    plane(x,v,.0121,.229,.14,nylon)
    for(const a of [-1,1])array(scene,cap,x,v+a*.055,.01225,.214,.001,.0002)
   }
   for(const i of [-1,1])for(const j of [-1,1]){
    const u=x+(board?.106:.111)*i,w=board?.153+.106*j:v+.066*j
    disk(u,w,.0125,.004,.001,metal);array(scene,rubber,u,w,.0131,.005,.001,.0003)
   }
   const socket=board?nylon:blue
   box(x,v,.015,.11,.028,.006,socket)
   for(const sign of [-1,1]){
    box(x,v+sign*(halfGap+.004),.023,.112,.008,.010,socket)
    box(x+sign*.055,v,.023,.006,.008,.010,socket)
    array(scene,metal,x,v+sign*.011,.0278,.107,.001,.00055)
    for(let i=0;i<48;i++)if(i!==12)array(scene,brass,x-.047+.002*i,v+sign*.0039,.02765,.0012,.00085,.00045)
   }
   box(x-.023,v,.022,.003,.008,.008,board?metal:cap)
  }
  // Retainer ears are part of the existing end stops.
  for(const v of [y,cradle])for(const side of [-1,1]){
   array(scene,cap,x+.055*side,v,.025,.0058,.0082,.0063)
   array(scene,nickel,x+.055*side,v,.0282,.003,.006,.0005)
  }
  const g=new T.Group();scene.add(g);listeners.push(attachBody(g,s.d,s.card))
  box(0,-.0128,.037,.168,.0024,.074,edge,g)
  plane(0,-.0141,.037,.166,.072,circuit('#233736'),g).rotation.x=Math.PI/2
  for(const [offset,width,count] of [[-.038,.022,11],[.014,.07,35]]){
    box(offset,0,-.005,width,.002,.01,pcb,g)
    for(let i=0;i<count;i++)for(const sign of [-1,1])
     array(g,brass,offset-width/2+.001+.002*i,.00103*sign,-.005,.00145,.00012,.0084)
  }
  // Extruded dual-fan cowl with clipped corners and open bores. All
  // dimensions fit the 168 × 28 × 74 mm collision envelope.
  box(0,-.0094,.037,.165,.004,.073,nylon,g)
  for(let i=0;i<78;i++)array(g,nickel,-.080+i*.00208,-.002,.037,.00063,.011,.0735)
  const graphite=mat('#3f4a50',.28,.65),aluminium=mat('#c1c6c6',.29,.82)
  const shroud=new T.Shape()
  shroud.moveTo(-.076,.001)
  for(const [a,b] of [[.076,.001],[.082,.007],[.082,.067],[.076,.073],[-.076,.073],[-.082,.067],[-.082,.007]])shroud.lineTo(a,b)
  shroud.closePath()
  for(const u of [-.04,.04]){
   const hole=new T.Path()
   hole.absarc(u,.037,.0335,0,2*Math.PI,true)
   shroud.holes.push(hole)
  }
  const cowl=new T.ExtrudeGeometry(shroud,{depth:.0082,bevelEnabled:true,bevelSize:.00048,bevelThickness:.00048,bevelSegments:2,curveSegments:36})
  put(cowl,graphite,0,.01345,0,g).rotation.x=Math.PI/2
  // Swept impeller blades with changing pitch from hub to outer edge.
  const vtx=[],tri=[]
  for(let j=0;j<11;j++)for(let k=0;k<=12;k++){
   const t=k/12,r=.0087+.0233*t,phi=2*Math.PI*j/11+.55*t*t
   for(let l=0;l<=3;l++){
    const a=phi+(l/3-.5)*(.39+.08*t),n=vtx.length/3
    vtx.push(r*Math.cos(a),.0086+.004*(l/3-.5)*(1.55-t)+.00065*Math.sin(l*Math.PI/3),r*Math.sin(a))
    if(k&&l)tri.push(n-5,n-1,n,n-5,n,n-4)
   }
  }
  const impeller=new T.BufferGeometry()
  impeller.setAttribute('position',new T.Float32BufferAttribute(vtx,3))
  impeller.setIndex(tri);impeller.computeVertexNormals()
  const blades=mat('#20272e',.33,.27,{side:T.DoubleSide})
  for(const sign of [-1,1]){
   const u=.040*sign
   put(impeller,blades,u,0,.037,g)
   ring(u,.0132,.037,.034,.00063,nickel,g).rotation.x=Math.PI/2
   disk(u,.008,.037,.0097,.01,nylon,g).rotation.x=Math.PI/2
   disk(u,.0131,.037,.008,.0004,graphite,g).rotation.x=Math.PI/2
   ring(u,.0133,.037,.0065,.00024,aluminium,g).rotation.x=Math.PI/2
   box(.083*sign,0,.037,.002,.028,.074,nickel,g)
   for(const z of [.009,.065]){
    disk(.074*sign,.0137,z,.0021,.00055,aluminium,g).rotation.x=Math.PI/2
    array(g,nylon,.074*sign,.014,z,.0028,.0001,.0005)
   }
  }
  // Fixed pickup saddle with contrasting edges, grip ribs and recessed bolts.
  box(0,0,.091,.064,.0228,.034,graphite,g)
  for(const sign of [-1,1]){
   array(g,aluminium,.029*sign,0,.091,.005,.024,.034)
   array(g,rubber,0,sign*.01156,.091,.052,.0004,.031)
   for(let i=0;i<20;i++)array(g,cap,-.02375+.0025*i,sign*.01186,.091,.00085,.00024,.026)
   disk(.020*sign,0,.1077,.0039,.00065,aluminium,g)
   put(new T.CylinderGeometry(.002,.002,.0004,6),nylon,.020*sign,0,.1079,g).rotation.x=Math.PI/2
   for(const h of [-1,1])array(g,aluminium,0,h*.01186,.091+sign*.012,.018,.00027,.001)
  }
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
