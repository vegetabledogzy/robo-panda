import {detail} from './surfaces.mjs'
import {attachBody} from './props.mjs'
// Compact parametric props. Use millimetres below, with the local XY plane at the foot.
export function drawProps({T,scene,put,box,mat,sheet,metal,rubber,brass,dark,listeners},s){
 const glaze=mat('#e3dfcf',.21),paper=mat('#e0dac8',.82),green=mat('#385458',.74),navy=mat('#17354b',.32),
 orange=mat('#bc622f',.59),al=mat('#c8cac6',.27,.65),glass=mat('#151e24',.16,.29),amber=mat('#6f3923',.2)
 const contact=sheet(64)
 const fade=contact.c.createRadialGradient(32,32,0,32,32,32)
 fade.addColorStop(0,'rgba(30,19,10,.41)');fade.addColorStop(.55,'rgba(30,19,10,.22)');fade.addColorStop(1,'rgba(30,19,10,0)')
 contact.c.fillStyle=fade;contact.c.fillRect(0,0,64,64)
 const soft=new T.MeshBasicMaterial({map:contact.map,transparent:true,depthWrite:false})
 for(const {id,key,a,b,h,x,y,z,mounted} of s.props||[]){
  const g=new T.Group();scene.add(g)
  if(mounted)g.position.set(x,y,z)
  else{
   listeners.push(attachBody(g,s.d,id))
   const shade=put(new T.PlaneGeometry(a*3.34,b*3.34),soft,0,0,0,scene)
   shade.castShadow=shade.receiveShadow=false
   listeners.push(()=>{
    const e=g.matrix.elements
    shade.position.set(e[12],e[13],z+.00048)
    shade.rotation.z=Math.atan2(e[1],e[0])
    shade.visible=Math.abs(e[14]-z)<.012
   })
  }
  const model=new T.Group();model.scale.setScalar(.001);g.add(model)
  const block=(x,y,z,w,l,t,m)=>box(x,y,z,w,l,t,m,model)
  const disc=(x,y,z,r,d,m)=>put(new T.CylinderGeometry(r,r,d,28).rotateX(Math.PI/2),m,x,y,z,model)
  const turn=(pairs,m)=>put(new T.LatheGeometry(pairs.map(([r,z])=>new T.Vector2(r,z)),40).rotateX(Math.PI/2),m,0,0,0,model)
  const lid=(r,z,height,material)=>turn([[r-2,z],[r,z+1],[r,z+height-1],[r-2,z+height],[0,z+height]],material)
  const A=a*1000,B=b*1000,H=h*1000
  detail(T,g,model,key,2*a,2*b,h)
  const index=id%3
  const page=(x,y,z,w,l,paint)=>{
   const {map,c}=sheet(256)
   paint(c)
   const p=put(new T.PlaneGeometry(l,w),mat('#ffffff',.67,.01,{map}),x,y,z,model)
   p.rotation.z=Math.PI/2;p.castShadow=false
  }
  const dye=['#775b4b','#455f6a','#e4d4ad','#6c8076']
  const paint=['#923d30','#ca833c','#e0b841','#456957','#375370','#703d4d','#433f39','#b49776']
  const line=(x,y,z,l,r,m)=>{const p=disc(x,y,z,r,l,m);p.rotation.y=Math.PI/2;return p}
  if(key==='mug'||key==='rinse'){
   const mug=key==='mug',clay=mug?glaze:mat('#869b93',.28,.03)
   turn([[0,1.5],[A-8,1.5],[A-7,0],[A-5,0],[A-4,4],[A-2,8],[A, H-2],[A-.5,H],[A-2,H],[A-3,H-1],[A-4,9],[A-6,6],[0,6]],clay)
   turn([[A-.2,H-10],[A,H-7]],mug?navy:green)
   disc(0,0,6.5,A-6,1,mat(mug?'#64331c':'#505647',.24))
   if(mug){
    const path=new T.CatmullRomCurve3([[0,-30,H-7],[0,-46,H-7],[0,-48,H-14],[0,-40,22],[0,-29,19]].map(p=>new T.Vector3(...p)))
    put(new T.TubeGeometry(path,24,4.6,9),clay,0,0,0,model)
    turn([[A-3.98,12],[A-3.85,14]],amber)
   }else{
    for(let j=0;j<3;j++){
     const b=disc(-11+12*j,5*j-4,49,3.7,54,j===2?amber:navy)
     b.rotation.x=.15*j-.19
    }
   }
  }else if(key==='book'||key==='swatch'){
   const book=key==='book'
   block(0,0,H/2,A*2,B*2,H,book?green:paper)
   if(book){
    for(const sign of [-1,1]){
     block(0,sign*41,5,129,78,8,paper)
     block(0,sign*41,9.7,129,78,.8,glaze)
    }
   }
   page(0,0,H+.26,A*2-3,B*2-3,c=>{
    c.fillStyle='#ede6d2';c.fillRect(0,0,256,256)
    if(book){
     for(let i=0;i<2;i++){
      const x=10+128*i
      c.fillStyle='#433e35';c.fillRect(x,21,48,3)
      for(let j=0;j<21;j++){
       if(j===6||j===15)continue
       c.fillStyle=j===12?'#be8c54':'#7a7971'
       c.fillRect(x,35+9*j,72+Math.sin(j*7+i)*17+14,1.55)
      }
     }
     const shade=c.createLinearGradient(108,0,148,0)
     shade.addColorStop(0,'#62523200');shade.addColorStop(.5,'#54432676');shade.addColorStop(1,'#62523200')
     c.fillStyle=shade;c.fillRect(108,0,40,256)
     c.fillStyle='#8c4330';c.fillRect(184,0,8,78)
    }else for(let j=0;j<8;j++){
     c.fillStyle=paint[j]
     for(let i=0;i<16;i++){
       c.globalAlpha=.15+i*.043
       c.fillRect(22+(j%2)*116+i*5,17+Math.floor(j/2)*58+Math.sin(i*9)*4,7,28)
     }
    }
   })
  }else if(key==='palette'){
   block(0,0,5,130,82,10,green);block(0,0,10,127,79,2,glaze)
   page(0,0,11.12,124,76,c=>{
    c.fillStyle='#ece8dc';c.fillRect(0,0,256,256)
    for(let j=0;j<8;j++){
     const x=36+60*(j%4),y=29+198*Math.floor(j/4)
     c.globalAlpha=1;c.fillStyle='#8d8172';c.fillRect(x-21,y-22,42,44)
     c.fillStyle=paint[j];c.fillRect(x-18,y-19,36,38)
     for(let i=0;i<24;i++){
      c.globalAlpha=.028+.16*i/24;c.beginPath()
      c.ellipse(x+Math.sin(i*9)*10,93+Math.floor(j/4)*61+Math.sin(i*12)*12,9+i*.67,6,i*.13,0,7);c.fill()
     }
    }
   })
  }else if(key==='pen'||key==='brush'||key==='pipette'){
   const brush=key==='brush',pip=key==='pipette',end=A-(pip?46:28)
   line((end-A)/2,0,B,A+end,B-.7,pip?glaze:brush?amber:navy)
   line(end+5,0,B,10,B,metal)
   if(pip){
    line(end+22,0,B,24,3.6,dark);line(end+40,0,B,12,1.55,glaze)
    line(-50,0,B,11,B,navy)
   }else{
    const tip=put(new T.CylinderGeometry(.38,B-1,18,16),brush?dark:metal,end+19,0,B,model)
    tip.rotation.z=-Math.PI/2
    if(!brush)block(-44,0,9,39,2,2,metal)
   }
  }else if(['wrench','spanner','ratchet'].includes(key)){
   block(0,0,H/2,A*1.55,B*.83,H*.65,metal)
   for(const sign of [-1,1])disc(sign*A*.78,0,H/2,B,H,metal)
  }else if(key==='spoon'){
   block(-14,0,4,104,6,2,metal)
   const o=put(new T.SphereGeometry(1,30,12,0,2*Math.PI,Math.PI/2,Math.PI/2),mat('#bfc5c5',.19,.89,{side:T.DoubleSide}),46,0,6,model)
   o.scale.set(21,5,13);o.rotation.x=Math.PI/2
  }else if(key==='peg'){
   for(const sign of [-1,1])block(0,0,7+sign*3,68,12,5,mat('#bf9764',.72)).rotation.y=-sign*.04
   disc(5,0,7,4,13,metal).rotation.x=Math.PI/2
   block(5,0,13,2,13,1.7,metal)
  }else if(key==='towels'){
   for(let j=0;j<3;j++){
    const cloth=mat(dye[(j+index)%4],.93,.01)
    const z=8+j*15
    block(0,0,z,139,90,14,cloth)
    for(const sign of [-1,1]){
     line(0,sign*45,z,139,7,cloth)
     block(sign*60,0,z+7,3,91,.45,paper)
     block(sign*55,0,z+7,1.5,91,.45,paper)
    }
   }
   page(0,0,45.4,137,91,c=>{
    c.fillStyle=dye[(index+2)%4];c.fillRect(0,0,256,256)
    c.fillStyle='#fff8e7';c.globalAlpha=.11
    for(let i=0;i<256;i+=3){c.fillRect(0,i,256,1);c.fillRect(i,0,1,256)}
    c.globalAlpha=.72;for(const y of [12,20,236,244])c.fillRect(0,y,256,3)
   })
  }else if(key==='samples'){
   block(0,0,3,108,62,6,dark)
   for(const u of [-49,49])block(u,0,14,4,58,24,metal)
   block(0,0,25,108,62,5,al)
   for(let i=-2;i<=2;i++)for(const j of [-1,1]){
    const u=20*i,v=14*j
    disc(u,v,27,7.2,41,amber);disc(u,v,27.6,8.4,1,dark)
    disc(u,v,36,7.35,11,paper);disc(u,v,44,7.5,2,al)
    disc(u,v,49.5,7.9,8,i===-1?orange:navy)
    disc(u,v,53.6,6,.6,al);disc(u,v,54,3.6,.45,rubber)
   }
  }else if(key==='caliper'){
   block(0,7,2,168,14,4,metal)
   for(const x of [-77,-26]){
    block(x,-6,3,6,26,5,metal);block(x+2,-17,3,9,3,5,metal)
   }
   block(-22,7,5,31,21,5,rubber);block(-21,7,8,19,11,.4,mat('#959d88'))
   page(34,7,4.1,91,11,c=>{
    c.fillStyle='#bbc0bf';c.fillRect(0,0,256,256);c.fillStyle='#383e40'
    for(let i=0;i<51;i++)c.fillRect(0,i*5, i%5?85:165,2)
   })
  }else if(key==='journal'||key==='mobile'){
   const book=key==='journal',cover=book?green:dark
   const leaf=(w,l,z,depth,material,r)=>{
    const shape=new T.Shape()
    shape.moveTo(r-w,-l);shape.lineTo(w-r,-l);shape.quadraticCurveTo(w,-l,w,r-l);shape.lineTo(w,l-r)
    shape.quadraticCurveTo(w,l,w-r,l);shape.lineTo(r-w,l);shape.quadraticCurveTo(-w,l,-w,l-r)
    shape.lineTo(-w,r-l);shape.quadraticCurveTo(-w,-l,r-w,-l)
    put(new T.ExtrudeGeometry(shape,{depth,curveSegments:4,bevelEnabled:false}),material,0,0,z,model)
   }
   leaf(A,B,0,H-1,cover,book?4:9)
   if(book){
    leaf(A-.2,B-.4,1,H-2,paper,4);leaf(A,B,H-1,1,green,4)
    block(0,35,H+.4,131,4,.8,rubber);block(0,-42,H/2,127,3,H,green)
    block(-41,0,H+.2,23,29,.4,paper)
    for(let j=0;j<3;j++)block(-46+4*j,0,H+.5,.65,18,.3,dark)
   }else{
    leaf(A-1.7,B-1.7,H-1,1,glass,8);block(-57,0,H+.15,4,15,.3,rubber);disc(-57,4,H+.4,1.7,.5,navy)
    block(21,-B,5,19,1,2,metal)
   }
  }else if(key==='meter'){
   block(0,0,10,119,65,20,orange);block(0,0,20,112,59,3,rubber)
   block(-32,0,22,33,48,1,mat('#9ca895'));disc(12,0,22,17,1,dark);block(12,0,23,26,7,2,rubber).rotation.z=.68
   for(const y of [-14,14])disc(45,y,22,5,2,y<0?orange:metal)
  }else if(key==='parts'){
   model.name='fastener-tray'
   block(0,0,9,92,64,18,metal);block(0,0,18,88,60,2,rubber)
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    disc(j*28,k*19,20,5,3,(j+k)%2?brass:al);block(j*28,k*19,21.6,7,1.2,.5,dark).rotation.z=k+j
   }
   for(const x of [-14,14])block(x,0,20,1,60,6,al)
  }else if(key==='driver'){
   for(const [x,r,w,m] of [[-30,10.8,76,rubber],[-60,11,6,orange],[6,9,11,orange],[40,3,61,metal],[69,2.5,6,dark]])
    disc(x,0,11,r,w,m).rotation.y=Math.PI/2
  }else if(key==='saucer'){
   turn([[0,1],[24,0],[28,3],[46,13],[48,16],[47,17],[43,15],[26,7],[20,6],[0,6]],glaze)
   turn([[43,15.2],[44,15.7]],navy)
  }else if(key==='reel'){
   turn([[15,0],[33,0],[34,2],[34,24],[33,26],[15,26],[15,0]],green)
   turn([[14,0],[16,0],[16,26.2],[14,26.2],[14,0]],paper)
  }else if(key==='mill'){
   turn([[0,0],[23,0],[24,4],[22,9],[17,14],[13,53],[20,62],[20,65],[0,65]],amber)
   disc(0,0,66,19,2,brass);turn([[0,67],[16,67],[22,73],[23,83],[19,91],[9,96],[0,96]],amber);disc(0,0,99,5,6,brass)
  }else{
   const tin=key==='tin',flask=key==='thermos',r=A-1,end=H-(flask?25:11)
   const wall=tin?al:flask?green:mat('#522e20',.18,.09)
   turn([[0,1],[r-4,0],[r-2,.3],[r,2],[r,4],[r,end-9],[r-.8,end-6],
    [r-(tin?0:4),end-3],[r-(tin?0:4),end],[0,end]],wall)
   if(!flask){
    const lab=s.task?.room==='lab'
    const {map,c}=sheet(512)
    c.fillStyle=tin?'#e7dec9':'#e6e3d8';c.fillRect(0,0,512,512)
    c.fillStyle=tin?'#263f36':'#433d36'
    c.fillRect(0,18,512,4);c.fillRect(0,490,512,5)
    c.textAlign='center';c.font='600 39px Arial'
    c.fillText(lab?'SAMPLE':tin?'SENCHA':'EARL GREY',256,177)
    c.font='24px Arial';c.fillText(lab?'LOT   0'+(index+2):tin?'GREEN TEA':'BLACK TEA',256,240)
    c.fillRect(183,294,146,2)
    c.font='22px Arial';c.fillText(lab?'100 mL':tin?'60 g':'80 g',256,379)
    const band=put(new T.CylinderGeometry(r+.12,r+.12,end*.62,64,1,true,.22,2.7).rotateX(Math.PI/2),
     mat('#ffffff',.81,0,{map}),0,0,end*.49,model)
    band.castShadow=false
   }
   disc(0,0,end,r-3,4,dark)
   const cap=flask?al:tin?mat('#72716a',.36,.74):mat('#252726',.45,.24)
   lid(A,end+1,H-end-1,cap)
   turn([[A-5,H+.15],[A-4,H+.65],[A-3,H+.63],[A-2,H]],cap)
   if(!flask){
    const ridges=new T.InstancedMesh(new T.BoxGeometry(.65,.68,H-end-4),cap,84)
    const matrix=new T.Matrix4()
    for(let i=0;i<84;i++){
     const a=i*Math.PI/42
     ridges.setMatrixAt(i,matrix.makeRotationZ(a).setPosition(A*Math.cos(a),A*Math.sin(a),(end+H)/2))
    }
    model.add(ridges)
   }
  }
 }
}
