import {daylight,windowLight,lightRig,softReceiver,sleeve} from './daylight.mjs'
import {vessels} from './pour.mjs'
import {wristCamera} from './wrist.mjs'
import {roomSet} from './room.mjs'
import {drawRobot} from './robots.mjs'
import {organizer} from './props.mjs'
import {drawProps} from './objects.mjs'
import {wood,benchFinish} from './surfaces.mjs'
import {liquid} from './water.mjs';
// Rendering follows measured bodies and tool sites in metres, Z up.
export function view(T,canvas,s,skin){
 const {m,d,id,task:t}=s,parts=[],listeners=[];
 if(canvas?.parentElement)canvas.parentElement.style.backgroundColor=['kitchen','home'].includes(t.room)?'#694f40':'#536166'
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 const lean=new URLSearchParams(location.search).get('agent')==='1'
 const daylightOn=daylight(s.blind)
 renderer.setPixelRatio(Math.min(devicePixelRatio,lean?1:daylightOn?1.5:1.25));
 renderer.outputEncoding=T.sRGBEncoding;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.69;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,12);
 scene.background=new T.Color(.235,.265,.276);
  const room=new T.Scene();room.background=new T.Color(.23,.24,.25);
 for(const [x,y,z,w,h,v] of [[1,-3,3,3,2,3],[-3,1,2,.9,4,4],[3,2,1,2,4,1.5],[0,0,4,3,3,2]]){
  let panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(v,v,v),side:T.DoubleSide}));panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel)
 }
 if(daylightOn)windowLight(T,room)
 const env=new T.PMREMGenerator(renderer);const lighting=env.fromScene(room,.04);scene.environment=lighting.texture;env.dispose();
 room.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
 let light=new T.DirectionalLight(0xfff7ea,1.55);light.position.set(.9,-.6,2.6);light.castShadow=true;light.shadow.mapSize.set(1536,1536);Object.assign(light.shadow.camera,{left:-.76,right:.76,bottom:-.76,top:.76,near:.1,far:5});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.0006;light.shadow.bias=-.0001;scene.add(light);
 const rim=new T.DirectionalLight(0xb9e1ff,1.03);rim.position.set(-1,2,2);scene.add(rim);

 function put(geo,mat,x=0,y=0,z=0,parent=scene){
  let o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;parent.add(o);return o
 }
  let geos=new Map(),mats=new Map();
 const faces=m.mesh_face,vertices=m.mesh_vert,indexN=m.mesh_facenormal,normals=m.mesh_normal;
 for(let i=0;i<m.ngeom;i++){
  if(m.geom_group[i]===2){
   const k=m.geom_dataid[i],a=m.geom_matid[i];
   if(!geos.has(k)){
    const v=m.mesh_vertadr[k],f=m.mesh_faceadr[k]*3,n=m.mesh_facenum[k]*3,b=m.mesh_normaladr[k];
    const pos=new Float32Array(n*3),nor=new Float32Array(n*3);
    for(let j=0;j<n;j++){
     let u=3*(v+faces[f+j]),o=3*(b+indexN[f+j]);
     for(let t=0;t<3;t++){pos[j*3+t]=vertices[u+t];nor[j*3+t]=normals[o+t]}
    }
    let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));geos.set(k,geo)
   }
   if(!mats.has(a)){
    const rgb=a<0?[.95,.95,.95]:Array.from(m.mat_rgba.slice(a*4,a*4+3)),dark=Math.max(...rgb)<.5,color=new T.Color().setRGB(...rgb).convertSRGBToLinear();
    mats.set(a,new T.MeshPhysicalMaterial({color,roughness:dark?.49:.30,metalness:dark?.24:.06,clearcoat:dark?.06:.27,clearcoatRoughness:.26,envMapIntensity:.68,side:T.DoubleSide}))
   }
   const obj=put(geos.get(k),mats.get(a),0,0,0);obj.castShadow=true;obj.matrixAutoUpdate=false;parts.push([i,obj])
  }
 }

 drawRobot(T,m,scene,parts)
 function mat(color,roughness=.58,metalness=.03,opt={}){
  return new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness,metalness,envMapIntensity:.48,...opt})
 }
 const metal=mat('#a8b3b7',.31,.76),rubber=mat('#20272b'),brass=mat('#d3a354',.27,.62),white=mat('#e6e4da',.29),dark=mat('#354347',.4,.47);
 const wristFrame=new T.Matrix4(),tool=new T.Group();scene.add(tool);
 const box=(x,y,z,w,h,b,c,g)=>put(new T.BoxGeometry(w,h,b),c,x,y,z,g);
 function disk(x,y,z,r,b,c,g,top=r){return put(new T.CylinderGeometry(top,r,b,64).rotateX(Math.PI/2),c,x,y,z,g)}
 const ring=(x,y,z,r,b,c,g)=>put(new T.TorusGeometry(r,b,8,60),c,x,y,z,g);
 const plane=(x,y,z,w,h,c,g)=>{let p=put(new T.PlaneGeometry(w,h),c,x,y,z,g);p.castShadow=false;return p};
 function sheet(n=768){
  const a=document.createElement('canvas');a.width=a.height=n;
  const map=new T.CanvasTexture(a);map.encoding=T.sRGBEncoding;map.anisotropy=4;
  return {map,c:a.getContext('2d')}
 }
 let seed=513;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
 function grain(color,wood=false){
  let {c,map}=sheet();
  c.fillStyle=color;c.fillRect(0,0,768,768);
  for(let i=0;i<(wood?5300:48000);i++){
   c.fillStyle=rand()>.47?'#361f0d':'#ffffff';c.globalAlpha=.015+rand()*.076;
   c.fillRect(rand()*768,rand()*768,wood?rand()*285:2,wood?rand()*2:2)
  }
  if(wood)for(let i=0;i<7;i++){c.globalAlpha=.16;c.fillStyle='#503a20';c.fillRect(0,111*i,768,1)}
  return mat('#ffffff',wood?.57:.83,.03,{map})
 }
 const industrial=['bench','factory','lab'].includes(t.room)
 const underlay=({lab:'#829d9c',bench:'#4e6667',factory:'#657171',art:'#ad8967',home:'#ae805d',laundry:'#c8bfae',kitchen:'#be936b'})[t.room]||'#b89771'
 function worktop(){
  const oak=['kitchen','home'].includes(t.room)
  if(oak||s.industry||s.card||s.challenge){
   const surface=mat('#ffffff')
   if(oak)wood(T,surface,daylightOn)
   else {
    benchFinish(T,surface)
    if(s.challenge){
     // Keep the scanned scratches and roughness. Neutralize the blue
     // paint on the fixture tables at both preview and full resolution.
     const finish=surface.onBeforeCompile,key=surface.customProgramCacheKey()
     surface.customProgramCacheKey=()=>key+'-graphite'
     surface.onBeforeCompile=shader=>{
      finish(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
       '#include <map_fragment>\n diffuseColor.rgb = vec3(1.07,1.0,.94) * dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));')
     }
    }
   }
   if(daylightOn)softReceiver(T,surface,oak)
   return surface
  }
  const {map,c}=sheet()
  c.fillStyle=underlay;c.fillRect(0,0,768,768)
  if(industrial||t.room==='laundry'){
   for(let i=0;i<11500;i++){
    c.fillStyle=i%2?'#222725':'#ffffff';c.globalAlpha=.01+rand()*.08
    c.fillRect(rand()*768,rand()*768,1+rand()*3,1.25)
   }
   c.lineWidth=.7
   for(let i=0;i<140;i++){
    const x=rand()*768,y=rand()*768
    c.globalAlpha=rand()*.14;c.strokeStyle=i%2?'#f0efea':'#17231f'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*52,y+14*rand()-7);c.stroke()
   }
  }else{
   // Anisotropic oak grain and staggered board joints. Avoid per-frame noise.
   for(let j=0;j<10;j++){
    const y0=j*79,phase=rand()*6.28
    c.fillStyle=j%2?'#874b28':'#ecdab4';c.globalAlpha=rand()*.13;c.fillRect(0,y0,768,79)
    for(let i=0;i<176;i++){
     const y=y0+rand()*79,x=rand()*880-112
     c.strokeStyle=rand()>.45?'#59341b':'#ffedc9';c.globalAlpha=.028+rand()*.12;c.lineWidth=.28+rand()*1.2
     c.beginPath()
     const span=40+rand()*332
     for(let k=x;k<x+span;k+=12){
      const v=y+Math.sin(phase+k*.022+y*.036)*1.4+2.1*Math.sin(phase+.013*k-.014*y)
      if(k===x)c.moveTo(k,v);else c.lineTo(k,v)
     }
     c.stroke()
    }
    c.globalAlpha=.21;c.fillStyle='#452611';c.fillRect(0,y0,768,.82)
   }
  }
  if(t.room==='art'){
   // Pigment marks on the backing table, clear of the paper.
   for(let k=0;k<14;k++){
    const x=214+rand()*332,y=(k%2?158:515)+rand()*70
    c.fillStyle=['#805126','#285558','#783926','#dcc9a6'][k%4]
    for(let i=0;i<26;i++){
     c.globalAlpha=rand()*.47
     c.beginPath();c.arc(x+rand()*23,y+rand()*15,rand()*1.7+.23,0,Math.PI*2);c.fill()
    }
   }
  }
  const surface=mat('#ffffff',industrial?.68:.59,industrial?.12:.02,{map})
  if(daylightOn)softReceiver(T,surface)
  return surface
 }
 const top=box(.035,0,-.028,1.14,1.73,.056,worktop())
 if(daylightOn)top.castShadow=false
 for(const y of [-.243,.243])disk(-.315,y,.001,.099,.005,dark)
 if(t.room==='factory'){
  const holes=[]
  for(let i=-4;i<=6;i++)for(let j=-10;j<=10;j++){
   if(i>-2&&i<6&&Math.abs(j)<6)continue
   holes.push(new T.Matrix4().makeTranslation(i*.065,j*.065,.00041))
  }
  const sockets=new T.InstancedMesh(new T.CircleGeometry(.004,16),rubber,holes.length)
  holes.forEach((m,i)=>sockets.setMatrixAt(i,m));scene.add(sockets)
 }
 const x0=t.ix??.131,y0=t.iy??.052;
 if(id==='insert'){
  const g=new T.Group();g.position.set(x0,y0,0);scene.add(g);
  const c=t.clearance||.004;
  box(0,0,.008,.189,.24,.016,dark,g);
  for(let a of [-1,1]){
   box((.047+c/2)*a,0,.04,.068-c,.21,.048,metal,g);
   box(0,(.0555+c/2)*a,.04,.026+2*c,.099-c,.048,metal,g);
   for(let b of [-1,1]){
    disk(a*.063,b*.087,.064,.009,.001,dark,g);
    disk(a*.063,b*.087,.0647,.0064,.001,metal,g);
    put(new T.CylinderGeometry(.0032,.0032,.001,6).rotateX(Math.PI/2),rubber,a*.063,b*.087,.0653,g)
   }
   box(.043*a,0,.0641,.027,.001,.0002,dark,g);
   box(0,.046*a,.0641,.001,.033,.0002,dark,g)
  }
  box(0,0,-.046,.026,.012,.06,brass,tool);
  box(0,0,-.007,.032,.017,.018,dark,tool);
  for(let a of [-1,1])box(0,a*.0061,-.039,.024,.00025,.001,rubber,tool)
 }
 if(id==='drawer'){
  const g=new T.Group();g.position.y=t.shift||0;scene.add(g);
  const panel=industrial?mat('#486367',.35,.55):grain('#986444',true),front=industrial?metal:grain('#c59361',true);
  box(-.082,g.position.y,.116,.28,.385,.014,panel);
  box(-.215,g.position.y,.057,.012,.378,.11,panel);
  for(let a of [-1,1]){
   box(-.085,g.position.y+a*.184,.055,.283,.012,.11,panel);
   box(-.045,.162*a,.046,.222,.009,.077,metal,g);
   box(-.045,.17*a,.034,.222,.008,.02,dark,g);
  }
  box(-.05,0,.012,.23,.33,.01,front,g);
  box(-.04,.052,.041,.195,.005,.049,panel,g);
  box(.071,0,.057,.018,.35,.104,front,g);
  box(.0804,0,.085,.001,.115,.018,rubber,g);
  box(.081,0,.092,.002,.116,.004,metal,g);
  box(0,0,-.022,.044,.046,.032,rubber,tool);box(0,0,-.003,.027,.026,.014,metal,tool);
  drawProps({T,scene:g,put,box,mat,sheet,metal,rubber,brass,dark,listeners},{props:organizer(t.room)})
  listeners.push(()=>g.position.x=s.open)
 }
 if(id==='fold'){
  box(.115,0,.00065,.474,.563,.0013,grain('#e8dfcf'));
  for(let i=-11;i<=11;i++)box(.114,.022*i,.0016,.0015,.011,.0003,dark);
  const {c,map}=sheet(512);
  const dye=['#2e5068','#b79569','#537571','#b66d53','#375474','#777f83'][t.variant];
  c.fillStyle=dye;c.fillRect(0,0,512,512);c.fillStyle='#f6efdc';
  for(let x=0;x<512;x+=3){c.globalAlpha=.12;c.fillRect(x,0,1,512);c.fillRect(0,x,512,1)}
  for(let i=0;i<4200;i++){
   c.fillStyle=i%2?'#fff7dc':'#161b18';c.globalAlpha=.04+rand()*.07
   c.fillRect(rand()*512,rand()*512,rand()*8,rand()*3)
  }
  c.globalAlpha=.72;c.fillStyle='#f4eedf'
  for(let k of [10,16,495,501])c.fillRect(0,k,512,2)
  c.strokeStyle='#e2ded4';c.setLineDash([3,2]);c.lineWidth=1.3
  c.strokeRect(114,6,284,497);c.setLineDash([])
  if(t.half){for(let k of [119,126,385,392])c.fillRect(k,0,3,512)}
  else{
   c.strokeStyle='#e5e7de';c.lineWidth=9;c.beginPath();c.arc(256,0,47,0,Math.PI);c.stroke();
   c.lineWidth=2.5;c.beginPath();c.arc(256,0,57,0,Math.PI);c.stroke()
   c.beginPath();c.moveTo(311,102);c.lineTo(371,102);c.lineTo(369,154);c.lineTo(341,168);c.lineTo(313,154);c.closePath();c.stroke()
   c.fillStyle='#d9ddd9';c.fillRect(312,107,58,2)
  }
  const {vertices,triangles}=s.cloth,geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(vertices.length*3),3);
  geo.setIndex(triangles);geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(vertices.flatMap(q=>[q.j/24,1-q.i/20]),2));
  const shirt=put(geo,mat('#ffffff',.95,0,{map,side:T.DoubleSide}));shirt.frustumCulled=false;
  listeners.push(()=>{for(const q of s.cloth.vertices)pos.setXYZ(q.n,q.x,q.y,q.z);pos.needsUpdate=true;geo.computeVertexNormals()})
 }
 let waterPass;
 if(id==='pour'){
  const r=t.rim||.037,x=t.cx||.13,y=t.cy||.104;
  disk(x,y,.002,r+.016,.004,industrial?rubber:grain('#554437'));
  ring(x,y,.004,r+.0135,.00045,brass);
  const grip=mat('#3c3938',.59),steel=mat('#c3c7c4',.23,.82),h=vessels.gripZ
  // Keep the visible bridge and rubber sleeve aligned with the contact shapes.
  if(daylightOn){
   grip.roughness=.44
   put(sleeve(T,.100,.028,.034,.003),grip,0,0,h,tool)
   put(sleeve(T,.100,.036,.006,.0024),grip,0,0,h+.019,tool)
   for(const side of [-1,1]){
    disk(.042*side,0,h+.02195,.0038,.0001,steel,tool)
    box(.042*side,0,h+.022,.0048,.0008,.0001,dark,tool)
   }
   for(let i=-6;i<=6;i++)box(i*.005,0,h+.022,.001,.027,.0003,grip,tool)
  }else{
   box(0,0,h,.100,.028,.034,grip,tool)
   box(0,0,h+.019,.100,.036,.006,grip,tool)
  }
  for(const side of [-1,1]){
   const post=new T.LineCurve3(new T.Vector3(side*.037,0,.005),new T.Vector3(side*.046,0,h))
   put(new T.TubeGeometry(post,1,.004,16),steel,0,0,0,tool)
   box(side*.044,0,h,.006,.029,.035,steel,tool)
   for(let j=-5;j<=5;j++)box(.006*j,side*.014,h,.001,.0007,.023,rubber,tool)
  }
  ring(0,0,.005,.038,.0019,steel,tool)
  waterPass=liquid({T,s,renderer,scene,cam,tool,put,r,x,y,daylightOn});
  listeners.push(waterPass.update)
 }

 if(['ink','seal','wipe'].includes(id)){
  const {map,c}=sheet(1024),ink=id==='ink',seal=id==='seal';
  const layer=plane(.124,0,seal?s.nozzle.top+.00005:ink?.0013:.0003,.62,.62,mat('#ffffff',.48,.01,{map,transparent:true,depthWrite:false}));
  layer.rotation.z=Math.PI/2;
  c.translate(512,512);c.scale(1024/.62,1024/.62);c.translate(0,-.124);
  if(id==='wipe'){
   box(0,0,-.035,.07,.106,.01,grain('#527679'),tool);
   box(0,0,-.026,.066,.102,.009,grain('#e7dabd'),tool);
   box(0,0,-.018,.052,.086,.007,white,tool);
   disk(0,0,-.005,.016,.024,metal,tool);
   let ver=-1;
   listeners.push(()=>{
    if(ver===s.dirtyVersion)return;ver=s.dirtyVersion;
    c.clearRect(-.31,-.186,.62,.62);
    c.fillStyle=({art:'#173d81',factory:'#1f2519',lab:'#85362d'})[t.room]||'#51240a';
    for(const [x,y,k,r] of s.dirt)if(k>0){
     c.globalAlpha=.24*k;c.beginPath();c.arc(y,x,r*1.48,0,2*Math.PI);c.fill()
    }
    map.needsUpdate=true
   })
  }else{
   if(ink){
    box(.124,0,.00053,.344,.49,.001,grain('#f4edda'));
    disk(0,0,.012,.007,.05,grain('#68341e',true),tool);
    disk(0,0,-.016,.006,.009,brass,tool);
    disk(0,0,-.029,.001,.024,rubber,tool,.006);
   }else{
    const finishes={metal,dark,brass}
    for(const {name,finish,index} of s.nozzle.parts){
     // Share the collision shapes and world transforms, including any wrist deflection.
     const [u,v,w]=m.geom_size.subarray(3*index,3*index+3)
     const o=w?box(0,0,0,2*u,2*v,2*w,finishes[finish]):disk(0,0,0,u,2*v,finishes[finish])
     o.name='seal-'+name;o.matrixAutoUpdate=false;parts.push([index,o])
    }
    for(let a of [-1,1])for(let b of [-1,1])disk(.124+.116*a,.187*b,s.nozzle.top,.005,.0002,dark);
   }
   let n=-1;
   listeners.push(()=>{
    if(s.marks.length===n)return;
    if(n<0||n>s.marks.length){
     c.clearRect(-.31,-.186,.62,.62);
     c.lineCap='round';c.lineJoin='round';c.beginPath();
     for(const [x,y] of s.path)c.lineTo(y,x);
     if(!['wave','spiral','arc'].includes(t.id))c.closePath();
     c.strokeStyle=ink?'#aba395':'#465455';c.lineWidth=ink?.002:.012;c.stroke();
     if(seal){c.strokeStyle='#222d30';c.lineWidth=.007;c.stroke()}
     n=0
    }
    c.strokeStyle=ink?'#1c2830':'#db8b3b';
    for(;n<s.marks.length;n++){
     const [x,y,w,cont]=s.marks[n],p=cont?s.marks[n-1]:[x,y];
     c.lineWidth=2*w;c.beginPath();c.moveTo(p[1],p[0]);c.lineTo(y,x);c.stroke();
    }
    map.needsUpdate=true
   })
  }
 }
 // Optional fixtures use measured body transforms, with no control access.
 const kit={T,scene,renderer,cam,light,rim,put,box,ring,disk,plane,mat,sheet,rand,grain,metal,rubber,brass,dark,listeners}
 drawProps(kit,s)
 const settings=skin?.(kit)
 if(daylightOn)lightRig(T,scene,renderer)
 if(lean)light.shadow.mapSize.set(768,768)
 let height=1,width=1,mode=0,alt=0,yaw=0;
 // A thin reticle on the receiving surface. Never draw through an opaque tool.
 const radius=id==='insert'?.019:.010
 const guide=put(new T.RingGeometry(radius-.0011,radius+.0011,64),
   new T.MeshBasicMaterial({color:0xf28b32,transparent:true,opacity:.92,depthTest:true,depthWrite:false}))
 guide.name='tool-reticle';guide.castShadow=guide.receiveShadow=false
 guide.visible=['ink','seal','insert'].includes(id)
 guide.renderOrder=1 // above the translucent path texture, still depth-tested
 let background,screenW=600,screenH=500,windows=[]
 const eyes=[]
 function wrists(rectangles){
  windows=rectangles
  for(const r of windows)eyes[r.side]??=wristCamera(T)
 }
 function camera(v=mode){
  mode=v;const w=canvas.clientWidth||600,h=canvas.clientHeight||500;
  screenW=w;screenH=h;renderer.setSize(w,h,false);
  if(background)background.visible=mode===3
  if(mode===3){
   background??=roomSet(T,scene,t.room)
   alt=.487;yaw=-.225;height=Math.max(1.27,1.98*h/w);width=height*w/h
   Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
   cam.position.set(-.09+3*Math.cos(alt)*Math.cos(yaw),3*Math.cos(alt)*Math.sin(yaw),.245+3*Math.sin(alt))
   cam.up.set(0,0,1);cam.lookAt(-.09,0,.245);cam.updateProjectionMatrix();return
  }
  yaw=0
  if(settings){
    const result=settings.camera(mode,w,h)
    ;({height,width,alt,yaw=0}=result)
    return
  }
  alt=[.88,Math.PI/2,.4][mode];height=Math.max(mode===1?.47:id==='pour'?.482:.54,(mode===0?(id==='pour'?.731:.805):.68)*h/w);width=height*w/h;
  Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2});
  const focus=id==='pour'?.115:.083;
  cam.position.set(.117+2*Math.cos(alt),0,focus+2*Math.sin(alt));cam.up.set(-Math.sin(alt),0,Math.cos(alt));
  cam.lookAt(.117,0,focus);cam.updateProjectionMatrix()
 }
 const ro=new ResizeObserver(()=>camera());ro.observe(canvas);camera();
 function render(){
   const x=d.geom_xpos,r=d.geom_xmat;
 for(const [i,o] of parts){
  let j=3*i,k=i*9;
  o.matrix.set(r[k],r[k+1],r[k+2],x[j],r[k+3],r[k+4],r[k+5],x[j+1],r[k+6],r[k+7],r[k+8],x[j+2],0,0,0,1);
  o.matrixWorldNeedsUpdate=true
 }

  const [a,b,h]=s.tcp[0];tool.position.set(a,b,h);
  tool.rotation.set(-s.tilt*Math.PI/180,0,id==='insert'?Math.atan2(d.site_xmat[3],d.site_xmat[0]):0);
  if(s.nozzle){
   const {tip,top}=s.nozzle
   guide.position.set(tip[0],tip[1],top+.00008)
   guide.visible=s.nozzle.onPlate(radius+.0011)
  }else if(id==='ink'){
   guide.position.set(a,b,.00135)
   guide.visible=Math.abs(a-.124)<=.172-radius-.0011&&Math.abs(b)<=.245-radius-.0011
  }else if(id==='insert'){
   guide.position.set(a,b,h-.076)
  }
  if(id==='pour'){
   const j=s.fluid.jug,m=d.xmat.subarray(9*j,9*j+9);
   tool.position.fromArray(d.xpos,3*j)
   tool.quaternion.setFromRotationMatrix(wristFrame.set(
    m[0],m[1],m[2],0,m[3],m[4],m[5],0,m[6],m[7],m[8],0,0,0,0,1))
  }
  if(s.blind)guide.visible=false
  for(const update of listeners)update();
  if(!windows[0]?.full){
   waterPass?.background()
   renderer.render(scene,cam)
  }
  if(!windows.length)return
  // All views use one context and one shadow pass, without stepping MuJoCo.
  const shadows=renderer.shadowMap
  const auto=shadows.autoUpdate
  try{
   if(!windows[0].full)shadows.autoUpdate=false
   for(const r of windows){
    const eye=eyes[r.side].follow(d,r.side,r.w,r.h,r.oblique)
    waterPass?.background(eye,r)
    renderer.setViewport(r.x,r.y,r.w,r.h)
    renderer.setScissor(r.x,r.y,r.w,r.h)
    renderer.setScissorTest(true)
    renderer.render(scene,eye)
    renderer.setScissorTest(false)
   }
  }finally{
   renderer.setScissorTest(false);renderer.setViewport(0,0,screenW,screenH)
   shadows.autoUpdate=auto
  }
 }
 return {render,camera,wrists,size:()=>({width:screenW,height:screenH}),
 dragAt(x,y){
  const r=windows.find(r=>x>=r.x&&x<=r.x+r.w&&screenH-y>=r.y&&screenH-y<=r.y+r.h)
  if(r){
   const eye=eyes[r.side]
   eye.follow(d,r.side,r.w,r.h,r.oblique)
   return eye.delta
  }
  return this.delta
 },
 delta(dx,dy){const u=dx*width/canvas.clientWidth,v=dy*height/canvas.clientHeight/Math.sin(alt)
 return [v*Math.cos(yaw)-u*Math.sin(yaw),v*Math.sin(yaw)+u*Math.cos(yaw)]},
 dispose(){
  waterPass?.dispose();ro.disconnect();scene.traverse(o=>{if(o.isInstancedMesh)o.dispose?.();if(o.geometry)o.geometry.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});
  lighting.dispose();light.shadow.map?.dispose();renderer.dispose()
 }}
}
