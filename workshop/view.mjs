// Rendering follows measured bodies and tool sites in metres, Z up.
export function view(T,canvas,s){
 const {m,d,id,task:t}=s,parts=[],listeners=[];
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 renderer.outputEncoding=T.sRGBEncoding;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.69;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,12);
 scene.background=new T.Color(.235,.265,.276);
  const room=new T.Scene();room.background=new T.Color(.23,.24,.25);
 for(const [x,y,z,w,h,v] of [[1,-3,3,3,2,3],[-3,1,2,.9,4,4],[3,2,1,2,4,1.5],[0,0,4,3,3,2]]){
  let panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(v,v,v),side:T.DoubleSide}));panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel)
 }
 const env=new T.PMREMGenerator(renderer);scene.environment=env.fromScene(room,.04).texture;env.dispose();
 let light=new T.DirectionalLight(0xfff7ea,1.55);light.position.set(.9,-.6,2.6);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-1,right:1,bottom:-1,top:1,near:.1,far:5});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.0006;light.shadow.bias=-.0001;scene.add(light);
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

 function mat(color,roughness=.58,metalness=.03,opt={}){
  return new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness,metalness,envMapIntensity:.48,...opt})
 }
 const metal=mat('#a8b3b7',.31,.76),rubber=mat('#20272b'),brass=mat('#d3a354',.27,.62),white=mat('#e6e4da',.29),dark=mat('#354347',.4,.47);
 const tool=new T.Group();scene.add(tool);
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
 const industrial=['insert','seal'].includes(id)||['factory','lab'].includes(t.room);
 const top=industrial?grain('#627776'):grain(t.room==='laundry'?'#d5c9b6':'#c19973',true);
 box(.035,0,-.028,1.14,1.73,.056,top);
 for(const y of [-.243,.243])disk(-.315,y,.001,.099,.005,dark);
 if(industrial){
  for(let i=-4;i<=6;i++)for(let j=-10;j<=10;j++){
   if(i>-2&&i<6&&Math.abs(j)<6)continue;
   disk(i*.065,j*.065,.00041,.004,.0008,rubber)
  }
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
  listeners.push(()=>g.position.x=s.open)
 }
 if(id==='fold'){
  box(.115,0,.00065,.474,.563,.0013,grain('#e8dfcf'));
  for(let i=-11;i<=11;i++)box(.114,.022*i,.0016,.0015,.011,.0003,dark);
  const {c,map}=sheet(512);
  const dye=['#2e5068','#b79569','#537571','#b66d53','#375474','#777f83'][t.variant];
  c.fillStyle=dye;c.fillRect(0,0,512,512);c.fillStyle='#f6efdc';
  for(let x=0;x<512;x+=3){c.globalAlpha=.12;c.fillRect(x,0,1,512);c.fillRect(0,x,512,1)}
  c.globalAlpha=.81;
  for(let k of [10,16,495,501])c.fillRect(0,k,512,2);
  if(t.half){for(let k of [119,126,385,392])c.fillRect(k,0,3,512)}
  else{
   c.strokeStyle='#e5e7de';c.lineWidth=9;c.beginPath();c.arc(256,0,47,0,Math.PI);c.stroke();
   c.lineWidth=2;c.strokeRect(318,101,53,65)
  }
  const {vertices,triangles}=s.cloth,geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(vertices.length*3),3);
  geo.setIndex(triangles);geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(vertices.flatMap(q=>[q.j/24,1-q.i/20]),2));
  const shirt=put(geo,mat('#ffffff',.95,0,{map,side:T.DoubleSide}));shirt.frustumCulled=false;
  listeners.push(()=>{for(const q of s.cloth.vertices)pos.setXYZ(q.n,q.x,q.y,q.z);pos.needsUpdate=true;geo.computeVertexNormals()})
 }
 if(id==='pour'){
  const r=t.rim||.037,x=t.cx||.13,y=t.cy||.104;
  const glass=mat('#a6e0ec',.12,.08,{transparent:true,opacity:.23,side:T.DoubleSide,depthWrite:false});
  const clear=mat('#d6eff5',.16,.19,{transparent:true,opacity:.78}),water=mat('#468aa4',.2,.15,{transparent:true,opacity:.7});
  disk(x,y,.002,r+.016,.004,industrial?rubber:grain('#51483d'));
  const cup=put(new T.CylinderGeometry(r,r*.86,.093,72,1,true).rotateX(Math.PI/2),glass,x,y,.0515);
  cup.castShadow=false;cup.renderOrder=3;
  ring(x,y,.098,r,.0018,clear);ring(x,y,.007,r*.86,.0023,clear);
  for(let i=1;i<=9;i++)box(x+.86*r+.014*r*i,y,.008+i*.009,.001,i%3?.007:.015,.001,dark);
  const fill=disk(x,y,.009,.85*r,1,water,scene,r*.96);
  const body=mat('#e9e6dc',.21,.09);
  const shape=[[0,-.062],[.035,-.062],[.043,-.058],[.049,-.038],[.047,.014],[.049,.025],[.046,.025],[.043,.014],[.045,-.04],[.036,-.056],[0,-.056]];
  const jug=put(new T.LatheGeometry(shape.map(p=>new T.Vector2(...p)),72).rotateX(Math.PI/2),body,.085,0,0,tool);
  jug.material.side=T.DoubleSide;
  ring(.085,0,.025,.0475,.0016,brass,tool);
  const handle=new T.CatmullRomCurve3([[.05,0,.017],[.005,0,.018],[0,0,-.018],[.012,0,-.045],[.046,0,-.04]].map(v=>new T.Vector3(...v)));
  put(new T.TubeGeometry(handle,38,.006,10),body,0,0,0,tool);
  const level=disk(.085,0,0,.042,.004,water,tool);
  const drops=Array.from({length:33},()=>put(new T.SphereGeometry(1,10,8),water));
  const spill=disk(0,0,.0007,.001,.001,water);
  listeners.push(()=>{
   const h=.00042*s.volume;fill.visible=h>0;fill.scale.z=h;fill.position.z=.009+h/2;
   level.position.z=-.046+.056*s.remaining/240;level.rotation.x=s.tilt*Math.PI/180;
   level.visible=s.remaining>0;level.scale.y=1-.67*Math.sin(s.tilt*Math.PI/180);
   drops.forEach((o,i)=>{const a=s.drops[i];o.visible=!!a;if(a){o.position.set(a.x,a.y,a.z);let w=.001+Math.cbrt(a.ml)*.004;o.scale.set(w,w,.006)}});
   spill.visible=s.spill>0;if(s.splats.length){spill.position.set(...s.splats.at(-1),.0007);spill.scale.x=8*Math.sqrt(s.spill);spill.scale.y=5*Math.sqrt(s.spill)}
  })
 }

 if(['ink','seal','wipe'].includes(id)){
  const {map,c}=sheet(1024),ink=id==='ink',seal=id==='seal';
  const layer=plane(.124,0,seal?.0104:ink?.0013:.0003,.62,.62,mat('#ffffff',.48,.01,{map,transparent:true,depthWrite:false}));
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
    box(.124,0,.005,.252,.4,.01,metal);
    for(let a of [-1,1])for(let b of [-1,1])disk(.124+.116*a,.187*b,.01,.005,.001,dark);
    disk(0,0,.001,.013,.038,dark,tool);
    disk(0,0,-.023,.004,.015,brass,tool,.011);
    disk(0,0,-.036,.0016,.012,metal,tool);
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
 let height=1,width=1,mode=0,alt=0;
 const guide=ring(0,0,.002,id==='insert'?.019:.01,.0012,mat('#e87929'));
 guide.visible=['ink','seal','insert','pour'].includes(id);guide.castShadow=false;guide.material.depthTest=false;guide.renderOrder=6;
 function camera(v=mode){
  mode=v;const w=canvas.clientWidth||600,h=canvas.clientHeight||500;
  renderer.setSize(w,h,false);
  alt=[.88,Math.PI/2,.4][mode];height=Math.max(mode===1?.47:.54,.715*h/w);width=height*w/h;
  Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2});
  const focus=id==='pour'?.132:.083;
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
  guide.position.set(a,b,h-.043);if(id==='insert')guide.position.z=h-.077;
  if(id==='pour')guide.position.set(a+.085,b+.084,.099);
  for(const update of listeners)update();
  renderer.render(scene,cam)
 }
 return {render,camera,delta(dx,dy){return[dy*height/canvas.clientHeight/Math.sin(alt),dx*width/canvas.clientWidth]},
 dispose(){
  ro.disconnect();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});
  scene.environment.dispose();renderer.dispose()
 }}
}

