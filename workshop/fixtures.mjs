import {sleeve} from './daylight.mjs'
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
   block(x,y,4,w-5,d-5,8,rubber,3)
   block(x,y,(h+6)/2,w,d,h-6,c,4)
   for(const i of [-1,1])for(const j of [-1,1]){
    const a=x+i*(w/2-9),b=y+j*(d/2-9)
    cyl(a,b,h+.25,3.4,.8,metal)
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
  block(0,0,64,16,83,11,rubber,3,tool)
  if(magnetic(id)){
   cyl(0,0,11,14,22,metal,tool)
   for(const i of [3,9,15])cyl(0,0,i,14.5,3,i===9?orange:coal,tool)
   cyl(0,0,29,8,17,al,tool)
  }else if(id==='pipette'){
   cyl(0,0,28,6,19,ivory,tool)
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
   const glass=mat('#f4f0ea',.13,.1,{transparent:true,opacity:.24,depthWrite:false})
   const dye=mat('#ff762e',.15,.06)
   cyl(a,b,5,39,10,rubber);rim(a,b,10,33,2,metal)
   cyl(a,b,31,28,50,glass).castShadow=false
   cyl(a,b,29,24,40,dye)
   rim(a,b,56,26.5,1.6,ivory);rim(a,b,49,23.4,.75,orange)
   for(let i=0;i<6;i++)block(a+28,b,15+6*i,.8,i%2?5:9,.7,ivory,0)
   print('S',a,b,49.3,19,'#fff7ed')
   deck(103,35,193,248,35,ivory)
   block(103,35,36,172,226,2,al,1)
   const bead=put(new T.SphereGeometry(2.6,16,10),dye,0,0,0,root)
   listeners.push(()=>{
    const d=s.history.drop
    bead.visible=!!d
    if(d)bead.position.set(...wells[d.i],38+(d.z-38)*(d.life/90))
   })
   wells.forEach(([x,y],i)=>{
    cyl(x,y,39,24,5,coal);cyl(x,y,42,21,3,ivory)
    cyl(x,y,44,16,1,metal);rim(x,y,44,19,1.45,ivory)
    const fill=cyl(x,y,44.6,15,.5,dye)
    rim(x,y,44.4,15.5,.6,coal)
    print('AB'[Math.floor(i/3)]+(i%3+1),x+33,y,37.2,12)
    listeners.push(()=>{
     const v=s.history.fill[i]
     fill.visible=!!v;fill.scale.x=fill.scale.y=Math.min(1,Math.sqrt(v/30))
    })
   })
  }
  if(id==='recall'){
   deck(105,0,201,301,21,al)
   pads.forEach(([x,y],i)=>{
    block(x,y,23,79,79,8,ink,4)
    const key=group(x,y)
    block(0,0,32,68,68,16,ivory,7,key)
    const label=print(String(s.history.keys[i]||''),0,0,40.4,33,'#352f2b',key)
    listeners.push(()=>{
     label.visible=!s.history.hidden
     key.position.z=s.history.pressed===i?-5:0
    })
   })
  }
  if(id==='probe'){
   deck(105,0,190,327,29,al)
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
    cyl(0,0,0,30,12,metal,rotor);cyl(0,0,9,11,9,ink,rotor)
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6
     block(Math.cos(a)*31,Math.sin(a)*31,0,13,8,10,al,1,rotor).rotation.z=a
    }
    block(19,0,7,17,5,2,orange,0,rotor)
    listeners.push(()=>rotor.rotation.z=s.history.angle)
    switches.forEach(([x,y],i)=>{
     cyl(x,y,22,31,22,al);cyl(x,y,34,26,12,i?ivory:orange)
     print(i?'RUN':'STOP',x,y,40.3,11)
    })
    for(let j=-8;j<=8;j++)block(128,j*17,11,9,7,1,gold,0).rotation.z=.4
   }
   positions.forEach(([x,y],i)=>{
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
