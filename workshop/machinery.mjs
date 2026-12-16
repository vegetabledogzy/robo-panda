import {vice} from './industry.mjs'
import {detail} from './surfaces.mjs'
import {attachBody} from './props.mjs'

// Sketch dimensions are SI. Only the simulation transforms can move a part.
export function industrialView(s){
 return ({T,scene,cam,put,box,disk,mat,ring,sheet,metal,brass,rubber,dark,listeners})=>{
  const unit=s.industry,pi=Math.PI
  function group(body){
   const g=new T.Group();scene.add(g)
   listeners.push(attachBody(g,s.d,body))
   return g
  }
  const base=group(unit.mount),head=group(unit.handle)
  const iron=mat('#3e4b50',.41,.68),alloy=mat('#ccd3d0',.34,.79),blue=mat('#155978',.31,.36)
  const copper=mat('#ad6a35',.29,.74),enamel=mat('#b44522',.29,.37)
  const ivory=mat('#eee6cf',.48,.12),steel=mat('#797f80',.23,.84)
  const drum=(r,h,n=48)=>new T.CylinderGeometry(r,r,h,n).rotateX(pi/2)
  function lathe(points,m,g){
   return put(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),64).rotateX(pi/2),m,0,0,0,g)
  }
  function screw(g,x,y,z,r=.0048){
   disk(x,y,z+.00035,r*1.25,.0007,dark,g)
   disk(x,y,z+.00135,r,.002,alloy,g)
   put(drum(r*.55,.0004,6),rubber,x,y,z+.0024,g)
  }
  // A single local texture per finish, including the contact shadow of
  // the pedestal. Keep it independent of camera position and frame time.
  function milled(w,d,r,stamp){
   const {map,c}=sheet(512)
   let seed=2741
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
   c.fillStyle='#626769';c.fillRect(0,0,512,512)
   for(let i=0;i<5600;i++){
    c.globalAlpha=.013+.085*rand()
    c.fillStyle=rand()>.45?'#191818':'#e7ded2'
    c.fillRect(rand()*512,rand()*512,rand()*126+1,.45+rand()*.7)
   }
   c.lineWidth=.65
   for(let i=0;i<140;i++){
    const x=rand()*512,y=rand()*512
    c.strokeStyle=rand()>.35?'#d6d2c9':'#151617'
    c.globalAlpha=.025+rand()*.2
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*38-19,y+rand()*49-24);c.stroke()
   }
   c.globalAlpha=1
   c.save();c.translate(256,256);c.scale(512/w,512/d)
   const shade=c.createRadialGradient(0,0,r*.82,0,0,r*1.52)
   shade.addColorStop(0,'rgba(8,8,9,.83)');shade.addColorStop(.41,'rgba(9,9,10,.30)');shade.addColorStop(1,'rgba(9,9,10,0)')
   c.fillStyle=shade;c.fillRect(-w/2,-d/2,w,d);c.restore()
   c.save();c.translate(430,324);c.rotate(-Math.PI/2)
   c.font='bold 13px monospace';c.fillStyle='#bbbcb8';c.fillText(stamp,0,0);c.restore()
   return mat('#ffffff',.48,.63,{map,envMapIntensity:.68})
  }
  function plate(w,d,h,stamp,r){

   const shape=new T.Shape(),a=w/2,b=d/2,k=.008
   shape.moveTo(-a+k,-b)
   for(const [x,y] of [[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k],[-a+k,-b]])shape.lineTo(x,y)
   const slab=new T.ExtrudeGeometry(shape,{depth:h-.002,bevelThickness:.001,bevelSize:.001,bevelSegments:2,steps:1})
   const p=slab.attributes.position,uv=slab.attributes.uv
   for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/w,.5+p.getY(i)/d)
   put(slab,milled(w,d,r,stamp),0,0,.001,base)
   for(const x of [-a+.014,a-.014])for(const y of [-b+.014,b-.014])screw(base,x,y,h)
   for(const x of [-a+.016,a-.016]){
    const groove=box(x,0,h+.00012,.0095,d-.081,.00024,rubber,base)
    groove.castShadow=false
    box(x+.004,0,h+.00024,.0008,d-.081,.00014,steel,base)
   }
  }
  function dial(radius,z,marks,span,from,label,major,ok){
   const {map,c}=sheet(768)
   c.translate(384,384)
   c.font='600 49px Arial';c.textAlign='center';c.textBaseline='middle'
   for(let j=0;j<=marks;j++){
    const a=from+j*span/marks,large=j%major===0
    c.fillStyle=ok(j)?'#cb632c':'#eeeae1'
    c.save();c.rotate(a)
    c.fillRect(-3,-342,large?8:4,large?42:22)
    c.restore()
    if(large)c.fillText(label(j),Math.sin(a)*266,-Math.cos(a)*266)
   }
   const paint=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
   const o=put(new T.PlaneGeometry(radius*2,radius*2),paint,0,0,z,base)
   o.rotation.z=pi/2;o.castShadow=false
  }
  if(unit.family==='vise'){
   const jaw=group(unit.jaw),stock=group(unit.stock),shared={}
   // Preserve the glTF's common datum for the casting and moving jaw.
   // The bar and boss use the spindle centre in their own body frame.
   const mount=(key,parent,proxy)=>{
    const g=new T.Group();parent.add(g)
    detail(T,g,proxy,key,vice.scale,vice.scale,vice.scale,shared)
   }
   const fixed=new T.Group(),sliding=new T.Group(),hub=new T.Group(),bar=new T.Group()
   base.add(fixed);jaw.add(sliding);head.add(hub,bar)
   box(0,0,.04,.133,.132,.08,blue,fixed)
   box(vice.fixed-.019,0,.105,.038,.089,.059,blue,fixed)
   box(vice.moving+.015,0,.093,.030,.089,.079,blue,sliding)
   disk(0,0,0,.011,.021,steel,hub).rotation.y=pi/2
   disk(0,0,.035,.004,.134,alloy,bar)
   for(const z of [-.029,.099])put(new T.SphereGeometry(.006,20,14),alloy,0,0,z,bar)
   mount('viseFrame',base,fixed);mount('viseJaw',jaw,sliding)
   mount('viseBoss',head,hub);mount('viseBar',head,bar)
   // Parallels support the blank under gravity before the jaws contact it.
   box(.089,0,vice.bed-.005,.037,.078,.010,steel,base)
   box(0,0,-.003,.208,.177,.006,milled(.208,.177,.068,'8 mm / rev'),base)
   for(const x of [-.09,.09])for(const y of [-.075,.075])screw(base,x,y,0)
   box(0,0,0,vice.stock,.066,.040,alloy,stock)
   for(const y of [-.021,.021]){
    disk(0,y,.02009,.0046,.00018,dark,stock)
    ring(0,y,.02024,.0048,.00039,steel,stock)
   }
   box(0,0,.02012,.016,.002,.00023,blue,stock)
  }else if(unit.family==='valve'){
   plate(.198,.248,.016,'90 DEG',.043)
   // Flanged pipe with an isolated manual lever and angle witness ring.
   disk(0,0,.045,.017,.204,copper,base).rotation.x=pi/2
   for(const sign of [-1,1]){
    for(const [y,r,h,m] of [[.047,.025,.016,brass],[.064,.020,.017,steel],[.099,.027,.013,iron],[.107,.025,.004,alloy],[.11,.016,.003,rubber]]){
     disk(0,sign*y,.045,r,h,m,base).rotation.x=pi/2
    }
    put(drum(.024,.018,6),brass,0,sign*.078,.045,base).rotation.x=pi/2
    for(const v of [-1,1])for(const w of [-1,1]){
     put(drum(.003,.004,6),metal,v*.015,sign*.110,.045+w*.015,base).rotation.x=pi/2
    }
   }
   lathe([[0,.016],[.038,.016],[.04,.019],[.04,.026],[.034,.03],[.034,.059],[.04,.067],[.04,.076],[.037,.079],[0,.079]],brass,base)
   disk(0,0,.078,.060,.007,iron,base)
   ring(0,0,.081,.058,.0011,alloy,base)
   disk(0,0,.085,.022,.010,metal,base)
   put(drum(.016,.007,6),brass,0,0,.092,base)
   for(const z of [.025,.03,.058,.067])ring(0,0,z,.035,.0009,copper,base)
   dial(.062,.0819,36,-pi/2,0,j=>String(j*2.5),12,j=>j>=33)
   disk(0,0,-.020,.009,.023,steel,head)
   const bar=new T.Shape()
   bar.moveTo(-.046,-.009)
   bar.lineTo(.043,-.009);bar.quadraticCurveTo(.047,-.009,.047,-.005)
   bar.lineTo(.047,.005);bar.quadraticCurveTo(.047,.009,.043,.009)
   bar.lineTo(-.046,.009);bar.lineTo(-.047,.008);bar.lineTo(-.047,-.008);bar.closePath()
   put(new T.ExtrudeGeometry(bar,{depth:.026,bevelThickness:.002,bevelSize:.002,bevelSegments:4,steps:1}),enamel,0,0,-.013,head)
   for(const sign of [-1,1])for(let j=0;j<6;j++)
    box(.019+.004*j,sign*.011,-.001,.0012,.00055,.019,enamel,head)
   ring(0,0,.0152,.009,.00052,metal,head)
   box(-.03,0,.01515,.033,.003,.0003,ivory,head)
   box(-.046,0,.01528,.003,.012,.0003,ivory,head)
   put(drum(.008,.003,6),metal,0,0,.016,head)
   disk(0,0,.0178,.004,.0009,rubber,head)
  }else{
   plate(.204,.216,.018,'1.20 N/mm',.041)
   lathe([[0,.018],[.042,.018],[.042,.022],[.036,.025],[.036,.04],[.041,.042],[.041,.048],[.039,.05],[0,.05]],blue,base)
   for(let i=0;i<6;i++){
    const a=i*pi/3
    screw(base,.034*Math.cos(a),.034*Math.sin(a),.05,.0037)
   }
   ring(0,0,.049,.027,.0014,metal,base)
   disk(0,0,.064,.011,.035,dark,base)
   for(const z of [.026,.039])ring(0,0,z,.0363,.0006,steel,base)
   for(const z of [-.003,-.001,.001,.003])ring(0,0,z,.0289,.00036,metal,head)
   disk(0,0,-.026,.008,.041,alloy,head)
   // The visible spring follows the actual slider displacement without
   // changing the wire diameter. Update the buffer only when the plate moves.
   const turns=5,steps=180,sides=10
   const wire=put(new T.PlaneGeometry(1,1,sides,steps),alloy,0,0,0,base)
   wire.frustumCulled=false;wire.material.side=T.DoubleSide
   let last=Infinity
   listeners.push(()=>{
    const stroke=s.frame.travel
    if(Math.abs(stroke-last)<.00001)return
    last=stroke
    const a=wire.geometry.attributes.position
    for(let j=0;j<=steps;j++)for(let i=0;i<=sides;i++){
     const u=i*2*pi/sides,b=j/steps,angle=turns*2*pi*b,r=.019+.00185*Math.cos(u)
     a.setXYZ(j*(sides+1)+i,r*Math.cos(angle),r*Math.sin(angle),.052+b*(.045-stroke)+.00185*Math.sin(u))
    }
    a.needsUpdate=true;wire.geometry.computeVertexNormals()
   })
   lathe([[0,-.007],[.028,-.007],[.029,-.006],[.029,.005],[.027,.007],[0,.007]],steel,head)
   disk(0,0,.0072,.022,.0005,rubber,head)
   ring(0,0,.0073,.018,.00057,brass,head)
   for(const sign of [-1,1])box(0,0,.00752,.012,.00072,.00016,ivory,head).rotation.z=sign*pi/4
  }
  return {camera(mode,w,h){
   const yaw=mode===1?0:mode===2?.065:unit.family==='vise'?.32:-.32,alt=[.67,pi/2,.19][mode]
   const height=Math.max(.346,.51*h/w),width=height*w/h
   Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
   const [x,y,z]=unit.family==='vise'?[.112,-.012,.107]:[.121,-.038,.09]
   cam.position.set(x+2*Math.cos(alt)*Math.cos(yaw),y+2*Math.cos(alt)*Math.sin(yaw),z+2*Math.sin(alt))
   cam.up.set(-Math.sin(alt)*Math.cos(yaw),-Math.sin(alt)*Math.sin(yaw),Math.cos(alt))
   cam.lookAt(x,y,z);cam.updateProjectionMatrix()
   return {height,width,alt,yaw}
  }}
 }
}
