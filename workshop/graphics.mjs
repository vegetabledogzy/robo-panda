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
  for(const v of [y,cradle]){
   const board=v===y
   box(x,v,.006,.242,.152,.012,board?pcb:dark)
   if(board)plane(x,v,.0121,.241,.151,circuit('#193b37'))
   else{
    plane(x,v,.0121,.229,.14,nylon)
    for(const a of [-1,1])array(scene,cap,x,v+a*.055,.01225,.214,.001,.0002)
   }
   for(const i of [-1,1])for(const j of [-1,1]){
    const u=x+.111*i,w=v+.066*j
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
  box(.035,.146,.017,.042,.044,.01,nickel)
  for(let i=0;i<13;i++)array(scene,nickel,.016+i*.00315,.146,.034,.00125,.044,.024)
  box(.206,.15,.026,.038,.036,.028,metal)
  for(let i=0;i<3;i++)array(scene,rubber,.2252,.139+.011*i,.026,.0005,.007,.014)
  for(let i=0;i<6;i++){
    const u=.032+i*.034
    array(scene,nylon,u,.054,.0135,.021,.026,.003)
    array(scene,cap,u,.054,.0151,.015,.018,.0004)
  }
  for(let i=0;i<8;i++)array(scene,metal,.074+.013*i,.154,.014,.008,.017,.004)
  const g=new T.Group();scene.add(g);listeners.push(attachBody(g,s.d,s.card))
  box(0,-.0128,.037,.168,.0024,.074,edge,g)
  plane(0,-.0141,.037,.166,.072,circuit('#233736'),g).rotation.x=Math.PI/2
  for(const [offset,width,count] of [[-.038,.022,11],[.014,.07,35]]){
    box(offset,0,-.005,width,.002,.01,pcb,g)
    for(let i=0;i<count;i++)for(const sign of [-1,1])
     array(g,brass,offset-width/2+.001+.002*i,.00103*sign,-.005,.00145,.00012,.0084)
  }
  box(0,-.004,.037,.166,.015,.074,nylon,g)
  for(let i=0;i<64;i++)array(g,nickel,-.080+i*.00253,-.003,.037,.00135,.014,.0738)
  for(const sign of [-1,1]){
    const u=.041*sign
    disk(u,.004,.037,.036,.004,rubber,g).rotation.x=Math.PI/2
    ring(u,.011,.037,.033,.0015,cap,g).rotation.x=Math.PI/2
    for(let j=0;j<11;j++){
     const a=j*Math.PI*2/11
     const blade=put(new T.SphereGeometry(1,12,6),cap,u+.020*Math.cos(a),.009,.037+.020*Math.sin(a),g)
     blade.scale.set(.013,.002,.004);blade.rotation.y=-a-.32
    }
    disk(u,.010,.037,.01,.008,nylon,g).rotation.x=Math.PI/2
    disk(u,.0141,.037,.005,.00025,metal,g).rotation.x=Math.PI/2
    box(.082*sign,0,.037,.004,.028,.074,nickel,g)
  }
  box(0,0,.091,.064,.024,.034,rubber,g)
  for(const sign of [-1,1]){
   array(g,blue,.029*sign,0,.091,.005,.0241,.0341)
   for(let i=0;i<16;i++)array(g,cap,-.0225+.003*i,sign*.012,.091,.001,.00025,.024)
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
