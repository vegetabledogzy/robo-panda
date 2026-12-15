let renderer,scene,cam,eyeCam,parts=[],widgets=[],area,eyes,scale=1,yaw,angle,objects,table,armParts,marks=[];
const canvas=$('gl'),field=$('field'),vec=(...a)=>new T.Vector3(...a);
function construct(){
 renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
 renderer.outputEncoding=T.sRGBEncoding;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.62;
 renderer.autoClear=false;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 scene=new T.Scene();scene.background=new T.Color(0x304044);cam=new T.OrthographicCamera(-1,1,1,-1,.01,16);cam.up.set(0,0,1);eyeCam=cam.clone();renderer.shadowMap.autoUpdate=false;
 const room=new T.Scene();room.background=new T.Color(.23,.24,.25);
 for(const [x,y,z,w,h,v] of [[1,-3,3,3,2,3],[-3,1,2,.9,4,4],[3,2,1,2,4,1.5],[0,0,4,3,3,2]]){
  let panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(v,v,v),side:T.DoubleSide}));panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel)
 }
 const env=new T.PMREMGenerator(renderer);scene.environment=env.fromScene(room,.04).texture;env.dispose();
 let light=new T.DirectionalLight(0xfff7ea,1.55);light.position.set(.9,-.6,2.6);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-1,right:1,bottom:-1,top:1,near:.1,far:5});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.0006;light.shadow.bias=-.0001;scene.add(light);
 const rim=new T.DirectionalLight(0xb9e1ff,1.03);rim.position.set(-1,2,2);scene.add(rim);
 function put(geo,mat,x,y,z){
  let o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);return o
 }
 bench();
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
 armParts=parts.length;
 if(armParts<100)throw Error('机械臂网格不完整');
}
function mesh(parent,geo,color,p,kind=''){
 const mat=kind==='ink'?new T.MeshBasicMaterial({color,toneMapped:false}):new T.MeshStandardMaterial({color,roughness:kind==='metal'?.34:.57,metalness:kind==='metal'?.53:.055,envMapIntensity:kind==='floor'?.14:.39});
 if(kind==='block'||kind==='cap')mat.color.multiplyScalar(.58);
 const o=new T.Mesh(geo,mat);o.position.set(...p);o.castShadow=kind!=='ink';o.receiveShadow=true;parent.add(o);return o
}
function plate(group,x,y,z,w,h,b,c,f){return mesh(group,new T.BoxGeometry(w,h,b),c,[x,y,z],f)}
function disk(group,x,y,z,r,b,c,f){
 let g=new T.CylinderGeometry(r,r,b,48);g.rotateX(Math.PI/2);return mesh(group,g,c,[x,y,z],f)
}
function ring(group,x,y,z,r,b,c){return mesh(group,new T.RingGeometry(r-b,r,72),c,[x,y,z],'ink')}
function bench(){
 table=new T.Group();scene.add(table);objects=new T.Group();scene.add(objects);
 plate(table,0,0,-.16,10,10,.03,'#172330','floor');plate(table,-.05,0,-.052,1.15,1.47,.103,'#182535','metal');
 const pl=document.createElement('canvas');pl.width=2464;pl.height=1920;
 const g=pl.getContext('2d');g.scale(1600,1600);g.translate(.77,.6);
 g.fillStyle='#334453';g.fillRect(-1,-1,2,2);
 function outline(x,y,w,h,r,stroke,l,fill){
  g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
 }
 outline(0,0,1.42,1.1,.035,'#4f6170',.002,'#283743');
 outline(0,.055,.839,.63,.043,'#516777',.002,'#304354');
 outline(0,.055,.826,.617,.038,'#192c3b',.002,'#374c5c');
 for(let i=-8;i<=8;i++)for(let j=-5;j<=6;j++){
  let x=i*.05,y=.05*j+.05;g.beginPath();g.arc(x,y,i%2||j%2?.00085:.00125,0,7);g.fillStyle='#627b8b';g.fill()
 }
 for(let s of [-1,1])for(let i=-36;i<=36;i++){
  g.fillStyle=i%5?'#566d7d':'#97a7b5';g.fillRect(i*.01,.346*s+.053,.00095,s*(i%5?.006:.012));
 }
 g.fillStyle='#859aa6';g.font='bold 28px monospace';g.textAlign='center';g.scale(.000625,.000625);
 g.fillText('P A N D A     /     D O J O',0,682);
 const tex=new T.CanvasTexture(pl);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;
 // The top of the image faces the robot pedestals.
 const surface=new T.Mesh(new T.PlaneGeometry(1.54,1.2),new T.MeshStandardMaterial({map:tex,roughness:.81,metalness:.12,envMapIntensity:.27}));
 surface.position.set(-.05,0,-.00022);surface.rotation.z=Math.PI/2;surface.receiveShadow=true;table.add(surface);
 for(let s of [-1,1]){
  const y=s*.243;
  disk(table,-.315,y,.0003,.115,.001,'#202d39','metal');ring(table,-.315,y,.001,.114,.002,'#677f91');
  for(let a of [0,1,2,3,4,5])disk(table,-.315+.101*Math.sin(a*Math.PI/3),y+.101*Math.cos(a*Math.PI/3),.0014,.006,.002,'#8596a1','metal');
  for(let t of [-1,1])disk(table,.345*t-.05,s*.48,.0005,.008,.001,'#889ba9','metal');
  if(batch)continue;
  const color=s<0?'#5ee6c4':'#87b9ff',v=home(s<0?0:1);
  ring(table,v[0],v[1],.0006,.052,.0018,color);
  for(let a of [-1,1])for(let b of [0,1])plate(table,v[0]+(b?.052:0)*a,v[1]+(!b?.052:0)*a,.00062,b?.013:.002,b?.002:.013,.0003,color,'ink')
 }
}
function bevel(sz){
 const [x,y,z]=sz,s=new T.Shape(),r=Math.min(.0023,x*.12,y*.12,z*.14);
 s.moveTo(-x+r,-y+r);s.lineTo(x-r,-y+r);s.lineTo(x-r,y-r);s.lineTo(-x+r,y-r);s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth:2*(z-r),bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:3});g.translate(0,0,-z+r);return g
}
function rebuild(){
 objects.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
 objects.clear();parts.length=armParts;widgets=[];marks=[];
 for(let b of items){
  let j=m.body_geomadr[b.id];
  for(let g of b.g){
   if(g.style==='collision'){j++;continue}
   let geo;
   if(g.type==='box')geo=g.style==='block'||g.style==='shell'?bevel(g.size):new T.BoxGeometry(...g.size.map(v=>2*v));
   else{geo=new T.CylinderGeometry(g.size[0],g.size[0],2*g.size[1],48);geo.rotateX(Math.PI/2)}
   let o=mesh(objects,geo,g.color,[0,0,0],g.style);
   o.matrixAutoUpdate=false;parts.push([j++,o]);o.userData.item=b.p;widgets.push(o)
  }
 }
 if(trial.k===1){
  for(let i=0;i<4;i++){
   const room=new T.Group();objects.add(room);marks.push([i,room]);
   if(i===3){
    disk(room,0,0,.009,.048,.018,'#172331','metal');ring(room,0,0,.0183,.046,.003,'#ffb93f')
   }else{
    plate(room,0,0,.00015,.101,.101,.0005,i===2?'#326760':'#657b8f');
    for(let s of [-1,1])for(let t of [-1,1])for(let a of [0,1])plate(room,s*(a?.047:.037),t*(a?.037:.047),.0005,a?.003:.022,a?.022:.003,.0003,i===2?'#77ffce':'#c2d9ed','ink')
   }
   for(let o of room.children){o.userData.item=i;widgets.push(o)}
  }
 }
 if(trial.k===3){
  const group=new T.Group();objects.add(group);marks.push([3,group]);
  for(let j of [-1,0,1])for(let s of [-1,1])for(let a of [0,1])plate(group,a?s*.023:0,j*.09+(!a?s*.023:0),.0641,a?.002:.048,a?.048:.002,.00028,'#9af3ec','ink')
 }
}
function resizeScene(){
 const r=canvas.getBoundingClientRect();
 if(canvas.clientWidth&&canvas.clientHeight)renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
 const rect=el=>{const q=el.getBoundingClientRect();return [Math.round(q.left-r.left),Math.round(r.bottom-q.bottom),Math.round(q.width),Math.round(q.height)]};
 area=rect(field);eyes=[rect($('eye0')),rect($('eye1'))];
 const width=area[2],height=area[3];
 yaw=view===1?0:trial.yaw;
 angle=view===1?Math.PI/2-.0001:view===2?.33:trial.angle;
 const center=view===0?[-.099,0,.215]:view===1?[.088,0,0]:[.105,0,.125];
 scale=Math.max(1,Math.min((width-55)/(view===0?1.24:.855),(height-85)/(view===0?1.125:view===1?.58:.47))*(view===0?trial.zoom:1));
 const f=vec(Math.cos(yaw),Math.sin(yaw),Math.tan(angle)).normalize();
 cam.position.copy(vec(...center).addScaledVector(f,3));cam.lookAt(...center);
 cam.left=(-width*.5+22)/scale;cam.right=(width*.5+22)/scale;cam.top=(height*.5-1)/scale;cam.bottom=(-height*.5-1)/scale;
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
function render(){
 const x=d.geom_xpos,r=d.geom_xmat;
 for(const [i,o] of parts){
  let j=3*i,k=i*9;
  o.matrix.set(r[k],r[k+1],r[k+2],x[j],r[k+3],r[k+4],r[k+5],x[j+1],r[k+6],r[k+7],r[k+8],x[j+2],0,0,0,1);
  o.matrixWorldNeedsUpdate=true
 }
 for(const [i,o] of marks)o.position.set(...trial.p[i],0);
 renderer.setScissorTest(true);renderer.shadowMap.needsUpdate=true;
 function draw(r,c){renderer.setViewport(...r);renderer.setScissor(...r);renderer.clear();renderer.render(scene,c)}
 draw(area,cam);
 if(mode==='live'||mode==='paused'||mode==='done'){
  const tcp=d.site_xpos;
  for(let i=0;i<2;i++){
   const r=eyes[i];if(!r[3])continue;
   const j=i*3,x=tcp[j],y=tcp[j+1],z=tcp[j+2],span=.108;
   eyeCam.left=-span;eyeCam.right=span;eyeCam.top=span*r[3]/r[2];eyeCam.bottom=-eyeCam.top;
   eyeCam.near=.001;eyeCam.far=.75;eyeCam.up.set(-Math.cos(yaw),-Math.sin(yaw),0);
   eyeCam.position.set(x,y,z+.037);eyeCam.lookAt(x,y,z-.1);eyeCam.updateProjectionMatrix();
   draw(r,eyeCam)
  }
 }
 renderer.setScissorTest(false)
}
function pick(e){
 const rc=field.getBoundingClientRect(),mouse=new T.Vector2(2*(e.clientX-rc.left)/rc.width-1,1-2*(e.clientY-rc.top)/rc.height);
 const ray=new T.Raycaster();ray.setFromCamera(mouse,cam);
 const hit=ray.intersectObjects(widgets,false)[0];
 if(hit)return hit.object.userData.item;
 let closest=-1,radius=24;
 trial.p.forEach((p,i)=>{
  const w=vec(...p,.022).project(cam),d=Math.hypot((w.x-mouse.x)*rc.width/2,(w.y-mouse.y)*rc.height/2);
  if(d<radius){radius=d;closest=i}
 });return closest
}
