import {sleeve,softReceiver} from './daylight.mjs'
import {offsetY,wells,source,pads,pins,track,stacks,delivery,machine,switches,diverter,magnetic,parcelY} from './instruments.mjs'

// The fixture's local coordinates use the same millimetres as the gauges.
// Animation listeners only read state, including on wrist and room cameras.
export function challengeSkin(s){
 return ({T,scene,cam,put,ring,disk,plane,box,mat,sheet,metal,rubber,brass,listeners})=>{
  const id=s.id,root=new T.Group()
  scene.add(root)
  root.scale.setScalar(.001)
  root.position.y=offsetY*.001
  const ivory=mat('#faf6eb',.31),coal=mat('#343337',.38,.25),orange=mat('#df591f',.32),ink=mat('#292832',.46)
  const gold=mat('#e0a94b',.27,.55),al=mat('#bdc2c5',.31,.59),wine=mat('#894944',.42),slate=mat('#495574',.42)
  // Metal fittings share the same environment reflections as the robot.
  const chrome=mat('#d1caca',.22,.83),edge=mat('#8b8b87',.37,.58)
  const enamel=mat('#ebe8df',.26,.08),amber=mat('#fa7021',.22,.04)
  const recess=mat('#18181c',.65,.09)
  for(const finish of [ivory,al,enamel,coal])softReceiver(T,finish)
  function turned(x,y,z,profile,material,parent=root){
   const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64)
   return put(g.rotateX(Math.PI/2),material,x,y,z,parent)
  }
  // A soft occlusion skirt under the base and bezels. It is fixed to
  // the part in table coordinates, including when changing cameras.
  const shadows=new Map()
  function shade(x,y,z,w,d,round=false,parent=root){
   if(!shadows.has(round)){
    const {map,c}=sheet(128)
    c.fillStyle='#1e1008'
    for(let i=0;i<12;i++){
     c.globalAlpha=.075
     const pad=2+i*1.3
     c.beginPath()
     if(round)c.arc(64,64,64-pad,0,Math.PI*2)
     else c.roundRect(pad,pad,128-2*pad,128-2*pad,9)
     c.fill()
    }
    shadows.set(round,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
   }
   plane(x,y,z,w,d,shadows.get(round),parent).receiveShadow=false
  }
  function block(x,y,z,w,d,h,c,r=2,g=root){
   return r?put(sleeve(T,w,d,h,Math.min(w/2,d/2,h/2,r)),c,x,y,z,g):box(x,y,z,w,d,h,c,g)
  }
  const cyl=(x,y,z,r,h,c,g=root,top=r)=>disk(x,y,z,r,h,c,g,top)
  const rim=(x,y,z,r,b,c,g=root)=>ring(x,y,z,r,b,c,g)
  function group(x=0,y=0,z=0){
   const g=new T.Group()
   root.add(g);g.position.set(x,y,z);return g
  }
  function print(text,x,y,z,size=12,color='#242225',g=root){
   const {c,map}=sheet(256)
   c.fillStyle=color;c.font='bold '+Math.min(155,380/text.length)+'px sans-serif'
   c.textAlign='center';c.textBaseline='middle';c.fillText(text,128,135)
   const w=size*Math.max(2.2,.94*text.length)
   const p=plane(x,y,z,w,w,mat('#ffffff',.54,0,{map,transparent:true,alphaTest:.4}),g)
   p.rotation.z=Math.PI/2
   return p
  }
  function deck(x,y,w,d,h,c){
   shade(x,y,.12,w+36,d+50)
   block(x,y,4,w-5,d-5,8,rubber,3)
   block(x,y,5.3,w-1,d-1,1.3,chrome,.6)
   block(x,y,(h+6)/2,w,d,h-6,c,4)
   for(const i of [-1,1])for(const j of [-1,1]){
    const a=x+i*(w/2-9),b=y+j*(d/2-9)
    cyl(a,b,h+.1,4,.4,recess)
    cyl(a,b,h+.38,3.3,.56,chrome)
    block(a,b,h+.7,1,4,.4,coal,0).rotation.z=.55
   }
  }
  const tool=group(),q=new T.Matrix4()
  // Local +Z points up the handle, opposite to the measured TCP axis.
  const barrel=id==='pipette'?9:11
  cyl(0,0,55,barrel,36,coal,tool)
  cyl(0,0,72,barrel+1,4,metal,tool)
  cyl(0,0,40,barrel+.5,4,orange,tool)
  for(let j=0;j<5;j++)rim(0,0,46+j*4,barrel,.5,metal,tool)
  block(0,0,64,16,83,11,coal,3,tool)
  for(const sign of [-1,1]){
   block(0,sign*30,64,18,17,14,metal,2,tool)
   const bolt=cyl(9.3,sign*30,64,3,1.8,recess,tool)
   bolt.rotation.y=Math.PI/2
   cyl(10,sign*30,64,1.7,1.5,chrome,tool).rotation.y=Math.PI/2
  }
  if(magnetic(id)){
   cyl(0,0,11,14,22,metal,tool)
   for(const i of [3,9,15])cyl(0,0,i,14.5,3,i===9?orange:coal,tool)
   cyl(0,0,29,8,17,al,tool)
  }else if(id==='pipette'){
   turned(0,0,0,[[3.8,18],[5.3,18],[6,21],[7,32],[7.6,33],[7.6,37],[6,38]],enamel,tool)
   cyl(0,0,19,5.8,1.6,chrome,tool)
   for(let i=0;i<5;i++)block(7,i%2?-.6:0,23+i*2,.7,i%2?2:4,.32,coal,0,tool)
   cyl(0,0,10,1.2,20,mat('#ebeffe',.2,.06,{transparent:true,opacity:.52}),tool,5.8)
   const liquid=cyl(0,0,0,1,16,orange,tool,4)
   listeners.push(()=>{
    liquid.scale.z=s.history.volume/30;liquid.position.z=8*liquid.scale.z
    liquid.visible=s.history.volume>0
   })
  }else{
   cyl(0,0,27,4.6,22,metal,tool)
   cyl(0,0,8,1.6,16,brass,tool,2.6)
   rim(0,0,17,4.5,.55,coal,tool)
  }
  listeners.push(()=>{
   const r=s.d.site_xmat
   tool.position.fromArray(s.frame.tip)
   tool.quaternion.setFromRotationMatrix(q.set(r[0],-r[1],-r[2],0,r[3],-r[4],-r[5],0,r[6],-r[7],-r[8],0,0,0,0,1))
  })
  if(id==='pipette'){
   const [a,b]=source
   const glass=mat('#f4f0ea',.095,.26,{transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide})
   const lip=mat('#fff8ee',.12,.6,{transparent:true,opacity:.65})
   shade(a,b,.2,104,104,true)
   const dye=mat('#ff762e',.15,.06)
   cyl(a,b,5,39,10,rubber);rim(a,b,10,33,2,metal)
   turned(a,b,0,[[0,8],[25,8],[27,9],[28,12],[28,52],[29,54],[28,56],[25,56],[25,13],[0,13]],glass).castShadow=false
   turned(a,b,0,[[0,12],[22,12],[24,14],[24,49],[23,49.5],[21,49],[0,49]],dye)
   rim(a,b,56,26.5,1.3,lip);rim(a,b,49,23.4,.68,amber)
   rim(a,b,9,28,1,chrome)
   rim(a,b,5,39,.9,brass)
   for(let i=0;i<6;i++)block(a+28,b,15+6*i,.8,i%2?5:9,.7,ivory,0)
   print('S',a,b,49.3,19,'#fff7ed')
   deck(103,35,193,248,35,ivory)
   block(103,35,35.7,174,227,1.6,edge,.7)
   block(103,35,36.6,172,225,1.1,al,.5)
   block(199.5,35,19,1.6,80,11,coal,.7)
   const stamp=print('30 µL',200.4,35,19,8,'#faf4ea')
   stamp.rotateX(Math.PI/2)
   const bead=put(new T.SphereGeometry(2.6,16,10),dye,0,0,0,root)
   listeners.push(()=>{
    const d=s.history.drop
    bead.visible=!!d
    if(d)bead.position.set(...wells[d.i],38+(d.z-38)*(d.life/90))
   })
   wells.forEach(([x,y],i)=>{
    shade(x,y,37.22,64,64,true)
    // One continuous turned porcelain wall, including the inner chamfer.
    cyl(x,y,38.6,23.7,2.6,coal)
    turned(x,y,0,[[22,39],[22,40],[21.4,41],[21.4,43],[21,44.5],[20.5,45],[17,45],[16,44],[15.5,41],[15.5,39],[0,39]],enamel)
    rim(x,y,40,21.8,.75,chrome)
    rim(x,y,44.9,19.4,.35,brass)
    cyl(x,y,39,15.4,.4,edge)
    const fill=turned(x,y,0,[[14.8,-1],[15.3,0],[14.6,.62],[13,.12],[.1,0]],dye)
    print('AB'[Math.floor(i/3)]+(i%3+1),x+33,y,37.38,12)
    listeners.push(()=>{
     const v=s.history.fill[i]
     fill.visible=!!v;fill.position.z=39+Math.min(v,30)*.16
    })
   })
  }
  if(id==='recall'){
   deck(105,0,201,301,21,al)
   pads.forEach(([x,y],i)=>{
    shade(x,y,21.1,96,96)
    block(x,y,23,79,79,8,ink,4)
    block(x,y,25,74,74,5,chrome,2)
    block(x,y,26,72,72,6,rubber,2)
    const key=group(x,y)
    block(0,0,32,68,68,16,enamel,7,key)
    block(0,0,30,68.2,68.2,1.5,edge,.7,key)
    const label=print(String(s.history.keys[i]||''),0,0,40.4,33,'#352f2b',key)
    listeners.push(()=>{
     label.visible=!s.history.hidden
     key.position.z=s.history.pressed===i?-5:0
    })
   })
  }
  if(id==='probe'){
   deck(105,0,190,327,29,al)
   for(const [x,y] of track){
    cyl(x,y,29.4,10,.9,coal)
    cyl(x,y,29.9,6,1,chrome)
    rim(x,y,31,5,.8,brass)
   }
   for(let j=0;j<=4;j++)print(String(j*60),173,-120+j*60,29.3,5)
   const path=track.map(([x,y])=>new T.Vector3(x,y,30))
   for(const [r,c,z] of [[9,coal,24],[3.7,brass,30],[.9,orange,33.1]]){
    for(const [i,p] of path.entries()){
     cyl(p.x,p.y,z,r,1.8,c)
     if(i){
      const a=path[i-1]
      const line=new T.LineCurve3(new T.Vector3(a.x,a.y,z),new T.Vector3(p.x,p.y,z))
      put(new T.TubeGeometry(line,1,r,16),c,0,0,0,root)
     }
    }
   }
   for(let i=0;i<=48;i++)block(184,-120+i*5,29.3,i%5?4:9,.72,.4,coal,0)
   for(const [i,name] of [[0,'S'],[4,'E']])print(name,155,track[i][1]+(i?19:-19),29.3,14)
  }
  if(id==='diagnosis'){
   deck(101,0,167,348,26,slate)
   pins.forEach(([x,y],i)=>{
    for(let j=-3;j<=3;j++){
     block(95,y+6*j,26.5,57,1.3,.6,brass,0)
     for(const a of [42,76])block(a,y+6*j,28,10,3,3,al,.7)
    }
    block(59,y,31,31,47,9,ink,2)
    cyl(50,y-15,35.8,2,.7,metal)
    print('U'+(i+1),59,y,35.8,9,'#d9d3cb')
    cyl(x,y,29,14,6,gold);rim(x,y,26.5,19,1,ivory)
    print('P'+(i+1),163,y,26.5,12,'#fffbee')
    const led=cyl(92,y+25,28,3,4,ivory)
    listeners.push(()=>led.material=s.history.isolated===i+1?orange:s.history.contact===i?gold:ivory)
   })
  }
  if(id==='sorter'){
   deck(65,0,126,377,19,metal)
   block(65,0,22,101,373,8,ink)
   for(let i=-11;i<=11;i++)block(65,16*i,27,99,15,4,coal,1)
   for(const x of [10,120]){
    block(x,0,30,9,375,19,al)
    block(x,0,40,10,4,2,ivory)
   }
   block(65,0,29.5,102,3,1,ivory,0)
   const parcels=s.history.belt.map((hot,i)=>{
    const p=group()
    block(0,0,19,63,54,38,hot?orange:al,4,p)
    block(0,0,38.3,61,6,1,hot?gold:coal,0,p)
    block(9,13,38.3,28,13,.8,ivory,0,p)
    for(let j=0;j<7;j++)block(9,8.5+j*1.5,38.9,16,.45+j%2*.45,.5,ink,0,p)
    return p
   })
   listeners.push(()=>parcels.forEach((p,i)=>{
    const h=s.history,y=parcelY(h,i)
    p.visible=Math.abs(y)<=166&&!(i<h.index&&h.belt[i])
    p.position.set(h.index===i&&h.routed?65-(23+y)*2:65,y,29)
   }))
   const [x,y]=diverter
   cyl(x,y,14,33,28,coal);rim(x,y,27,30,2,metal)
   const key=cyl(x,y,33,26,14,orange)
   listeners.push(()=>key.position.z=s.history.pressed===0?28:33)
  }
  if(magnetic(id)){
   const jam=id==='jam',stack=id==='hanoi'
   const positions=stack?stacks:jam?machine:delivery
   if(jam){
    deck(116,0,205,347,10,coal)
    const rotor=group(65,-116,17)
    shade(65,-116,10.3,88,88,true)
    cyl(0,0,0,30,12,metal,rotor);cyl(0,0,9,11,9,ink,rotor)
    rim(0,0,6,26.2,1.25,chrome,rotor)
    rim(0,0,12.7,10,.8,brass,rotor)
    cyl(0,0,14,7,2,chrome,rotor)
    put(new T.CylinderGeometry(3,3,1,6).rotateX(Math.PI/2),recess,0,0,15,rotor)
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6
     if(i%2)cyl(Math.cos(a)*18,Math.sin(a)*18,6,4,1,recess,rotor)
     block(Math.cos(a)*31,Math.sin(a)*31,0,13,8,10,al,1,rotor).rotation.z=a
    }
    block(19,0,7,17,5,2,orange,0,rotor)
    listeners.push(()=>rotor.rotation.z=s.history.angle)
    switches.forEach(([x,y],i)=>{
     shade(x,y,10.1,81,81,true)
     cyl(x,y,20,32,18,edge);rim(x,y,27,29,3,chrome)
     cyl(x,y,29,27,2,recess)
     const key=group(x,y)
     turned(0,0,0,[[24,24],[25,26],[25,36],[24,39],[21,40],[0,40]],i?ivory:orange,key)
     print(i?'RUN':'STOP',0,0,40.3,11,'#231d1e',key)
     const led=cyl(x,y+(i?-1:1)*42,12,3.5,4,amber)
     listeners.push(()=>{
      key.position.z=s.history.pressed===i?-5:0
      led.material=(i?s.history.spin>0:s.history.spin===0)?amber:ink
     })
    })
    for(let j=-8;j<=8;j++)block(128,j*17,11,9,7,1,gold,0).rotation.z=.4
   }
   positions.forEach(([x,y],i)=>{
    if(jam)shade(x,y,10.2,104,104,true)
    cyl(x,y,8,jam?43:57,12,coal);cyl(x,y,14,jam?40:54,2,al)
    rim(x,y,14.5,jam?39:51,1.8,brass)
    if(stack){
     block(x+66,y,4,23,39,8,ink,3)
     print('ABC'[i],x+66,y,8.3,14,'#f9f6ee')
    }else if(i)print(jam?'OUT':'TRAY',x,y,15.3,17)
   })
   if(id==='handover'){
    block(30,115,11,31,100,22,ink)
    const ready=print('READY',30,115,22.2,16,'#ffcb64')
    const wait=print('WAIT',30,115,22.3,15,'#fff9ef')
    listeners.push(()=>{ready.visible=s.history.ready;wait.visible=!ready.visible})
   }
   for(let i=1;i<=(stack?3:1);i++){
    const disc=group()
    if(stack){
     const r=15+i*11
     cyl(0,0,0,r,19,[null,orange,ivory,wine][i],disc)
     rim(0,0,6,r-.5,.8,al,disc)
    }else{
     block(0,0,0,48,64,20,jam?orange:ivory,5,disc)
     block(0,0,1,48.6,64.6,4,jam?ink:orange,2,disc)
     if(jam)for(const q of [-1,1])for(let j=-1;j<=1;j++)block(8*j,q*23,9.8,4,1.5,.8,wine,.38,disc)
    }
    cyl(0,0,9.6,13,1,rubber,disc);rim(0,0,10,12,.65,metal,disc)
    listeners.push(()=>{
     const h=s.history
     if(h.carried===i){
      disc.position.fromArray(s.frame.tip);disc.position.z-=10
     }else for(const [j,slot] of h.slots.entries()){
      const k=slot.indexOf(i)
      if(k>=0)disc.position.set(...positions[j],25+20*k)
     }
    })
   }
  }
  return {camera(mode,w,h){
   const alt=[.89,Math.PI/2,.31][mode],height=Math.max(mode===1?.367:.404,.555*h/w),width=height*w/h
   Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
   const y=offsetY/1000,z=.078
   cam.position.set(.105+2*Math.cos(alt),y,z+2*Math.sin(alt))
   cam.up.set(-Math.sin(alt),0,Math.cos(alt));cam.lookAt(.105,y,z);cam.updateProjectionMatrix()
   return {height,width,alt}
  }}
 }
}
