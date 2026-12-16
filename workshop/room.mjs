// Background only, beyond the table. Three batches built on first wide view.
// Reachable objects and fixtures live in the MuJoCo scene instead.
export function roomSet(T,scene,room){
 const group=new T.Group();scene.add(group)
 const metal='#596568',iron='#344044',birch='#b69773',white='#e2e2d9',blue='#405e67',brass='#aa8651'
 const technical=['bench','lab','factory'].includes(room)
 const lab=room==='lab',art=room==='art',cloth=room==='laundry'
 const enamel=technical?lab?'#708f8d':'#4f686d':art?'#977e64':cloth?'#acb5ac':'#819187'
 const batches=[[],[],[]]
 function part(i,x,y,z,w,l,h,color,theta=0){
  const m=new T.Matrix4().makeRotationX(theta)
  m.scale(new T.Vector3(w,l,h));m.setPosition(x,y,z)
  batches[i].push([m,new T.Color(color).convertSRGBToLinear()])
 }
 const box=(...args)=>part(0,...args)
 const jar=(x,y,z,r,h,col)=>part(1,x,y,z,r,r,h,col)
 box(0,0,-.766,6,7,.03,'#8c8980')
 box(-1.32,0,.4,.08,7,3.4,technical?'#b7c3c1':'#d5d0c2')
 for(let i=-7;i<=7;i++){
  const y=i*.412
  box(-1.04,y,-.338,.46,.41,.77,iron)
  for(let k=0;k<3;k++){
   const z=-.095-k*.228
   box(-.795,y,z,.03,.404,.222,enamel)
   box(-.772,y,z+.064,.019,.168,.012,metal)
  }
 }
 box(-1.02,0,.075,.54,5.99,.047,technical?'#87918f':birch)
 for(const x of [-.43,.5])for(const y of [-.79,.79]){
  box(x,y,-.398,.055,.055,.683,metal);box(x,y,-.735,.073,.073,.03,iron)
 }
 for(const y of [-.79,.79])box(.035,y,-.088,1.02,.05,.06,iron)
 if(technical&&!lab){
  // Slotted rails, steel parts bins, test instrument and supply reels.
  box(-1.231,0,.58,.062,2.44,.88,'#526467')
  for(let k=0;k<17;k++)box(-1.194,0,.188+k*.047,.01,2.4,.005,iron)
  for(let i=-6;i<7;i++)for(let j=0;j<2;j++){
   const y=i*.174,z=.57+j*.154
   box(-1.138,y,z,.138,.159,.107,i===-2&&j?brass:blue)
   box(-1.065,y,z-.019,.01,.078,.025,white)
   box(-1.134,y,z+.054,.117,.139,.003,iron)
  }
  box(-1.044,.39,.231,.242,.389,.261,'#cdcec8')
  box(-.917,.353,.238,.014,.213,.165,'#1d3035')
  for(let i=0;i<6;i++)box(-.912,.51,.165+i*.026,.023,.042,.014,metal)
  for(let i=0;i<3;i++){
   const y=-.615+i*.173
   jar(-1,y,.165,.064,.128,i===2?metal:'#ad714e')
   for(const z of [.108,.23])jar(-1,y,z,.074,.014,iron)
  }
 }else{
  // Recess with a frosted pane and daylight through the blind.
  part(2,-1.25,-.4,.64,.03,1.06,.94,'#dee7e5')
  for(let j=0;j<14;j++)box(-1.205,-.4,.28+j*.062,.083,1.08,.009,white,-.001)
  for(const y of [-.955,.155])box(-1.183,y,.65,.13,.034,1.08,white)
  for(const z of [.17,1.111])box(-1.17,-.4,z,.19,1.22,.028,white)
  for(const z of [.365,.686,.999]){
   box(-1.114,.742,z,.295,1.018,.032,art?birch:enamel)
   for(let i=0;i<5;i++){
    const y=.35+i*.182,h=.122+.039*((i*7+Math.round(z*100))%4)
    if(cloth){
     for(let j=0;j<3;j++)box(-1.09,y,z+.039+j*.046,.2,.169,.045,j===1?'#b5b4ac':white)
    }else{
     const col=lab?i%2?'#805635':white:art?[blue,white,brass,'#953e34',iron][i]:i%2?'#8b745a':white
     jar(-1.055,y,z+.016+h/2,.059,h,col)
     jar(-1.055,y,z+.016+h,.055,.021,lab?blue:birch)
     box(-.996,y,z+.016+h/2,.006,.056,.043,'#e7e4d9')
    }
   }
  }
  for(let j=0;j<4;j++){
   const y=-.71+.119*j
   jar(-.902,y,.189,.052,.18,j%2?metal:white)
   if(art||lab)for(let k=-2;k<=2;k++)box(-.902,y+.014*k,.313,.008,.008,.209,art?birch:blue,k*.109)
   else jar(-.902,y,.283,.056,.015,brass)
  }
 }
 batches.forEach((entries,i)=>{
  if(!entries.length)return
  const geometry=i===1?new T.CylinderGeometry(1,1,1,24).rotateX(Math.PI/2):new T.BoxGeometry()
  const obj=new T.InstancedMesh(geometry,i===2?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.67,metalness:.09}),entries.length)
  entries.forEach(([m,c],k)=>{obj.setMatrixAt(k,m);obj.setColorAt(k,c)})
  obj.receiveShadow=true;obj.frustumCulled=false;group.add(obj)
 })
 return group
}
