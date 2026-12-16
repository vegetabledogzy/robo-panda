import {layout as B} from './bench.mjs'

// Shapes in the contact region follow the dimensions in bench.mjs.
// The bevels, fasteners, cup glaze, weave and printing are visual details.
export function counter(s){
 return ({T,scene,renderer,cam,light,rim,put,box,ring,disk,plane,mat,sheet,rand,metal,rubber,brass,dark,listeners})=>{
  const tau=2*Math.PI
  renderer.toneMappingExposure=.665
  light.position.set(.48,-1.38,2.03)
  light.intensity=1.65
  rim.intensity=.77
  light.shadow.mapSize.set(1024,1024)
  Object.assign(light.shadow.camera,{left:-.72,right:.72,top:.72,bottom:-.72})
  light.shadow.camera.updateProjectionMatrix()
  function slab(x,y,z,sx,sy,sz,r,m,parent=scene){
    const w=sx/2,h=sy/2,p=new T.Shape()
    p.moveTo(-w+r,-h);p.lineTo(w-r,-h);p.quadraticCurveTo(w,-h,w,-h+r)
    p.lineTo(w,h-r);p.quadraticCurveTo(w,h,w-r,h)
    p.lineTo(-w+r,h);p.quadraticCurveTo(-w,h,-w,h-r)
    p.lineTo(-w,-h+r);p.quadraticCurveTo(-w,-h,-w+r,-h)
    const b=Math.min(.00085,sz*.2)
    const geo=new T.ExtrudeGeometry(p,{depth:sz-2*b,bevelEnabled:true,bevelSize:b*.63,
      bevelThickness:b,bevelSegments:3,curveSegments:6,steps:1})
    const uv=geo.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/sx+.5,uv.getY(i)/sy+.5)
    return put(geo,m,x,y,z-sz/2+b,parent)
  }
  function finish(col,kind,rough=.55){
    const {map,c}=sheet(768)
    c.fillStyle=col;c.fillRect(0,0,768,768)
    if(kind==='wood'){
      for(let j=0;j<1900;j++){
        const y=rand()*768,a=rand()*30
        c.beginPath();c.strokeStyle=rand()>.5?'#fcc492':'#190f07'
        c.globalAlpha=rand()*.23;c.lineWidth=rand()*1.7
        for(let i=0;i<=780;i+=12)c.lineTo(i,y+3*Math.sin(i*.014+y*.036)+a*Math.sin(i*.004+y*.023)*.23)
        c.stroke()
      }
    }else if(kind==='weave'){
      c.globalAlpha=.21
      for(let i=0;i<768;i+=3){
        c.fillStyle='#071c18';c.fillRect(0,i,768,1)
        c.fillStyle='#b6b298';c.fillRect(i,0,1,768)
      }
      c.globalAlpha=.65;c.strokeStyle='#e6d6b7';c.lineWidth=2;c.setLineDash([5,6])
      c.strokeRect(26,15,716,738)
      c.setLineDash([]);c.beginPath();c.arc(384,384,124,0,tau);c.stroke()
      c.fillStyle='#fffbef';c.translate(384,384);c.rotate(-Math.PI/2);c.scale(1,2.2)
      c.font="500 21px 'Helvetica Neue',Arial";c.textAlign='center';c.fillText('P I C K U P',0,9)
      c.setTransform(1,0,0,1,0,0)
    }
    for(let j=0;j<(kind==='glaze'?800:42000);j++){
      const r=kind==='glaze'?rand()*3:rand()*1.7
      c.globalAlpha=rand()*(kind==='glaze'?.44:.13);c.fillStyle=rand()>.65?'#fff8e8':'#1b0d03'
      c.fillRect(rand()*768,rand()*768,r,r)
    }
    return mat('#ffffff',rough,.015,{map,bumpMap:map,bumpScale:.00018})
  }
  const oak=finish('#885436','wood'),coffee=finish('#593525','wood')
  const enamel=finish('#f6f1e4','glaze',.205),jade=finish('#41706a','glaze',.23)
  const clay=mat('#a9734c',.65),gold=mat('#d29556',.31,.65),graphite=mat('#293431',.36,.31)
  const brushed=mat('#969994',.38,.79)
  const felt=finish('#245049','weave',.83)
  // Counter extension, stainless edge and screwed-down divider.
  slab(.04,0,-.011,1.13,1.7,.02205,.014,finish('#b4a891','stone'))
  slab(B.rail,0,B.sill/2,B.halfRail*2,.6,B.sill,.004,brushed)
  slab(B.rail,0,B.sill+.00024,.010,.546,.00055,.004,graphite)
  for(const i of [-1,1]){
    disk(B.rail,i*.285,B.sill+.00021,.0045,.0006,metal)
    box(B.rail,i*.285,B.sill+.00055,.001,.005,.0002,dark)
    slab(.055,.403*i,.00075,.79,.012,.0015,.002,brushed)
    slab(.055,.393*i,.0005,.79,.003,.001,.001,coffee)
  }
  slab(B.start,0,B.mat*.5,.188,.446,B.mat,.014,finish('#837d70','stone'))
  slab(B.end,0,B.mat*.5,.188,.446,B.mat,.014,felt)
  const tray=new T.Group()
  scene.add(tray)
  slab(0,0,.006,.144,.226,.012,.009,oak,tray)
  for(const i of [-1,1]){
    slab(i*.069,0,.016,.006,.226,.008,.002,coffee,tray)
    slab(0,i*.11,.016,.133,.006,.008,.003,coffee,tray)
    slab(0,.151*i,.009,.042,.094,.010,.007,graphite,tray)
    slab(0,B.handle*i,.022,.034,.032,.021,.004,brushed,tray)
    slab(0,B.handle*i,.045,.034,.032,.034,.004,graphite,tray)
    for(let k=0;k<6;k++)for(let side of [-1,1])
      box(0,i*B.handle+.0161*side,.031+.005*k,.029,.0004,.0017,rubber,tray)
    disk(0,i*B.handle,.0621,.010,.0005,brass,tray)
    disk(0,i*B.handle,.0625,.0077,.0004,graphite,tray)
    for(let j of [-1,1]){
      disk(j*.011,i*.132,.0141,.0036,.0007,metal,tray)
      disk(j*.011,i*.132,.0145,.0015,.0003,rubber,tray)
    }
  }
  function follow(group,id){
    group.matrixAutoUpdate=false
    listeners.push(()=>{
      const p=s.d.xpos,r=s.d.xmat,i=id*9,j=id*3
      group.matrix.set(r[i],r[i+1],r[i+2],p[j],r[i+3],r[i+4],r[i+5],p[j+1],r[i+6],r[i+7],r[i+8],p[j+2],0,0,0,1)
      group.matrixWorldNeedsUpdate=true
    })
  }
  follow(tray,s.tray)
  s.cups.forEach(([, , ,r,h],i)=>{
    const g=new T.Group();scene.add(g)
    const body=i||s.kind==='offset'?jade:enamel
    const path=[[0,.002],[.70,.002],[.72,.0015],[.76,.0025],[.76,.004],[.80,.005],[.84,.006],
      [.88,.009],[.9,.014],[.94,h*.5],[.975,h*.81],[1,h-.003],[1,h-.0018],[.985,h-.0004],
      [.961,h],[.946,h],[.923,h-.0006],[.915,h-.002],[.89,h*.68],[.821,.018],
      [.803,.013],[.785,.010],[.74,.008],[.64,.007],[0,.007]]
    const profile=path.map(([u,v])=>new T.Vector2(r*u,v))
    put(new T.LatheGeometry(profile,96).rotateX(Math.PI/2),body,0,0,0,g)
    ring(0,0,.002,r*.71,.002,clay,g)
    ring(0,0,h-.004,.999*r,.00048,gold,g)
    ring(0,0,h-.006,.996*r,.00027,gold,g)
    follow(g,s.objects[i])
  })
  function camera(mode,w,h){
    const alt=[.86,Math.PI/2,.245][mode]
    const height=Math.max([.486,.492,.338][mode],(mode===0?.865:.68)*h/w),width=height*w/h
    Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
    const x=.143,z=mode===2?.112:.079
    cam.position.set(x+2*Math.cos(alt),0,z+2*Math.sin(alt));cam.up.set(-Math.sin(alt),0,Math.cos(alt))
    cam.lookAt(x,0,z);cam.updateProjectionMatrix()
    return {height,width,alt}
  }
  return {camera}
 }
}
