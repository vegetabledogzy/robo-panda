import {depthFor,vessels} from './pour.mjs';
// Rendering only. Volumes, hits, tool poses and spill still come from the task.
export function liquid({T,s,renderer,scene,cam,tool,put,r,x,y}){
 const vec=(...a)=>new T.Vector3(...a), tau=Math.PI*2;
 const under=new T.WebGLRenderTarget(4,4,{depthBuffer:true}),viewport=new T.Vector2();
 const axis=vec(),center=vec(x,y,.009),clock={value:0},drive={value:0};
 const materials=Array.from({length:6},(_,k)=>new T.ShaderMaterial({
  uniforms:{under:{value:under.texture},viewport:{value:viewport},kind:{value:k},axis:{value:axis},center:{value:center},when:clock,strength:drive},
  depthWrite:k===2,transparent:true,side:[1,2,5].includes(k)?T.DoubleSide:T.FrontSide,
  vertexShader:`varying vec3 N,P;varying vec2 tex;
    void main(){vec4 p=modelMatrix*vec4(position,1.);P=p.xyz;N=mat3(modelMatrix)*normal;
    tex=uv;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform sampler2D under;
uniform vec2 viewport;
uniform float kind;
uniform float when;
uniform float strength;
uniform vec3 axis;
uniform vec3 center;
varying vec3 P,N;
varying vec2 tex;
float band(float x,float a,float w,float blur) {
 return 1.-smoothstep(w,w+blur,abs(x-a));
}
vec3 studio(vec3 r) {
 float h=r.z;
 vec3 base=mix(vec3(.034,.053,.067),vec3(.57,.58,.55),smoothstep(-.32,.50,h));
 base=mix(base,vec3(.64,.43,.28),1.-smoothstep(-.43,-.24,h));
 float right=band(r.y,.78,.070,.055)*(1.-smoothstep(.12,.7,r.x));
 float left=band(r.y,-.62,.136,.043)*smoothstep(-.24,.12,r.z);
 float strip=band(r.x,.57,.029,.015)*smoothstep(-.31,.05,h);
 float rail=band(r.y,.23,.016,.015)*smoothstep(-.6,-.07,-r.x);
 float key=band(r.x,-.55,.19,.08)*band(r.z,.72,.19,.09);
 float dark=band(r.y,.53,.115,.03)*smoothstep(-.58,-.17,h);
 return base*(1.-dark*.94)+vec3(1.,.966,.88)*(3.4*left+6.*strip+3.2*key)+vec3(.79,.93,1.)*(6.*right+7.*rail);
}
void main() {
 vec3 v=normalize(axis), n=normalize(N);
 if(dot(n,v)<0.) n=-n;
 vec2 uv=gl_FragCoord.xy/viewport;
 vec2 ns=(viewMatrix*vec4(n,0.)).xy;
 float nv=clamp(dot(n,v),.0,1.);
 float f=pow(1.-nv,4.);
 vec3 refl=studio(reflect(-v,n));
 vec3 color;
 float alpha=1.;
 if(kind<.5){
  // Thin glass, the second contour and reflections are most visible at grazing angles.
  vec3 sky=studio(reflect(-v,vec3(-n.x,-n.y,n.z)));
  vec3 back=texture2D(under,clamp(uv-ns*.018,.001,.999)).rgb;
  color=vec3(.017,.043,.052)+(.26+f*.23)*(refl+.17*sky)+.18*back;
  alpha=.115+.68*f+min(.39,refl.g*.114);
 } else if(kind<1.5){
  // Air/water boundary with Fresnel reflections from softboxes.
  vec3 b=texture2D(under,clamp(uv-ns*.062,.002,.998)).rgb;
  vec3 pool=mix(b*vec3(.33,.47,.49),vec3(.108,.185,.207),.61);
  color=mix(pool,refl*vec3(.47,.63,.69),.062+.74*f);
  color+=vec3(.01,.048,.049)+.05*max(dot(n,normalize(vec3(-1.,.1,.7))),0.);
  float gl=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.81,.33,.48)))),32.);
  color+=vec3(.47,.80,.83)*gl;
  alpha=.69;
 } else if(kind<2.5){
  // Two refractions through the moving stream, with a thin reflected edge.
  vec3 enter=refract(-v,n,.7502);
  vec3 other=normalize(n-2.*dot(n,enter)*enter);
  vec3 exitRay=refract(enter,-other,1.333);
  vec2 bent=(viewMatrix*vec4(exitRay+v,0.)).xy;
  vec3 b=texture2D(under,clamp(uv+bent*vec2(.118,.15),.003,.997)).rgb;
  vec3 l=studio(exitRay);
  float stripe=band(nv,.815,.031,.061)+band(nv,.42,.038,.05);
  float flutter=.5+.5*sin(P.z*970.+when*25.+sin(P.z*421.+when*19.)*2.+n.x*5.);
  vec3 light=mix(b,vec3(.43,.71,.81),.43+.23*flutter);
  float edge=band(nv,.47+.084*flutter,.028,.075);
  color=mix(light,vec3(.015,.043,.052),.67*edge+.42*stripe);
  color=mix(color,refl,.077+.64*f);
  color+=vec3(.98,1.,1.)*(.89*band(nv,.947-.018*flutter,.012,.035)+.48*band(nv,.63,.018,.039));
  color*=.83+.21*flutter;
  color=mix(color,b*vec3(.9,1.,1.04),.105);
  alpha=.85;
 } else if(kind<3.5){
  // View through the water column and the far wall of the glass.
  float y=(P.z-center.z);
  vec2 off=vec2(ns.x*.071,ns.y*.043);
  vec3 b=texture2D(under,clamp(uv-off,.002,.998)).rgb;
  vec3 tr=studio(normalize(-v+vec3(2.25*ns.x*ns.x,.3*ns.x,.27)));
  float c=.5+.5*cos(P.y*473.+sin(when*6.+P.z*49.)*.58+P.z*79.);
  color=mix(b*vec3(.75,.91,1.),vec3(.108,.194,.227),.39)+vec3(.023,.046,.044)*strength*c;
  color+=vec3(.045,.085,.094)*band(nv,.61,.092,.17);
  color=mix(color,refl,.039+.53*f);
  color*=.61+.39*smoothstep(.009,.017,P.z);
  color+=.19*band(y,-.001,.00014,.0011);
  float thin=sin(P.y*328.+P.z*103.+strength*sin(when*4.-P.z*107.))*.5+.5;
  float floorLight=1.-smoothstep(.007,.024,P.z);
  color+=vec3(.096,.15,.14)*floorLight*pow(thin,2.);
  color+=vec3(.31,.39,.42)*band(nv,.80+.055*thin,.005,.043)*floorLight;
  alpha=.72;
 }else if(kind<4.5){
  color=.28*refl+vec3(.009,.021,.027)+vec3(.71,.92,1.)*(f+.91*pow(max(.0,dot(n,normalize(vec3(1.,-.52,.74)))),16.));
  alpha=.89;
 }else{
  vec3 b=texture2D(under,clamp(uv-ns*.029,.001,.998)).rgb;
  color=vec3(.015,.031,.035)+b*.24+refl*(.16+.39*f)+.38*band(nv,.72,.024,.065);
  alpha=.77;
 }
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}`
 }));
 function obj(g,k,order,parent=scene){
  const m=put(g,materials[k],0,0,0,parent);
  m.castShadow=m.receiveShadow=m.frustumCulled=false;m.renderOrder=order;m.layers.set(1);return m
 }
 const group=new T.Group(),origin=vec(x,y,vessels.base),frame=new T.Matrix4();
 scene.add(group);
 const cyl=(a,b,h)=>new T.CylinderGeometry(a,b,h,128,1,true).rotateX(Math.PI/2);
 const rad=z=>r*(.86+.14*(z-.005)/.093);
 const glass=obj(cyl(r,.86*r,.093),0,18);glass.position.set(x,y,.0515);
 const ring=(a,w,h,k=5,order=19)=>{
  const m=obj(new T.TorusGeometry(a,w,16,144),k,order);m.position.set(x,y,h);group.add(m);return m
 };
 ring(r-.00025,.00092,.098);
 ring(.86*r,.00126,.00615,5,4);
 ring(.86*r-.0012,.00075,.009,5,4);
 const floor=obj(new T.CircleGeometry(.86*r,128),0,3);floor.position.set(x,y,.0085);
 const side=obj(cyl(r,.86*r,1),3,6);
 const meniscus=ring(1,.00001,0,5,10);
 const glassMark=document.createElement('canvas');glassMark.width=512;glassMark.height=1024;
 const g=glassMark.getContext('2d');
 g.fillStyle='rgba(25,41,44,.94)';g.font='500 42px Helvetica,Arial,sans-serif';
 g.textAlign='left';g.textBaseline='middle';
 const byVolume=ml=>depthFor(r,ml);
 for(let ml=10;ml<300;ml+=10){
   const h=byVolume(ml);if(h>=.084)break;
   const z=(.098-(.009+h))/.093*1024;
   const w=ml%50===0?114:ml%20===0?72:42;
   g.fillRect(148-w,z-3.3,w,6.6);if(ml%50===0)g.fillText(String(ml),172,z+2);
 }
 const ink=new T.CanvasTexture(glassMark);ink.encoding=T.sRGBEncoding;ink.anisotropy=4;
 const scale=put(new T.CylinderGeometry(r+.00019,.86*r+.00019,.093,48,1,true,.035,1.24).rotateX(Math.PI/2),
   new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false,side:T.DoubleSide}),x,y,.0515);
 scale.castShadow=scale.receiveShadow=false;scale.layers.set(1);scale.renderOrder=21;
 const grid=(u,v)=>new T.PlaneGeometry(1,1,u,v);
 const surf=obj(grid(144,42),1,8);
 // Parameterized fluid surfaces are deformed in place to keep the meshes coherent between frames.
 function surface(m,nu,nv,fn){
  const a=m.geometry.attributes.position;
  let k=0;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)a.setXYZ(k++,...fn(i/nu,j/nv));
  a.needsUpdate=true;m.geometry.computeVertexNormals()
 }
 const top=obj(grid(50,14),1,4,tool);
 const jet=obj(grid(28,56),2,7);
 const ball=new T.SphereGeometry(1,14,10);
 const bubbles=Array.from({length:49},()=>obj(ball,4,11));
 const sphere=(i,x,y,z,w,b=1)=>{const m=bubbles[i];m.visible=true;m.position.set(x,y,z);m.scale.set(w,w,w*b)};
 group.add(glass,scale,floor,side,surf,meniscus,...bubbles.slice(0,48));
 let lastFlow=-1,prevTime=-1,impact=-1,hits=[],relative=[],prevFill=-1;
 const sat=u=>Math.max(0,Math.min(1,u));
 function update(){
  const {time:t,tilt,volume,drops}=s,ang=tilt*Math.PI/180;
  if(t<prevTime||s.ticks===0){lastFlow=impact=-1;hits=[];relative=[];prevFill=-1}
  prevTime=t;clock.value=t;
  const m=s.cup.matrix,base=s.cup.base;
  frame.set(m[0],m[1],m[2],0,m[3],m[4],m[5],0,m[6],m[7],m[8],0,0,0,0,1);
  group.quaternion.setFromRotationMatrix(frame);
  group.position.set(...base).sub(origin.clone().applyQuaternion(group.quaternion));
  const local=p=>group.worldToLocal(p.clone());
  const H=byVolume(volume),h=.009+H,R=rad(h)-.0015;center.z=h;
  const C=Math.cos(ang),S=Math.sin(ang);
  const lip=vec(...s.lip);
  const pouring=s.flow>.005;
  if(pouring)lastFlow=t;
  for(let m of bubbles)m.visible=false;
  // Free surface in the kettle lies in a horizontal plane, clipped to the cavity.
  top.visible=s.remaining>0;
  const depth=Math.min(-.054+.064*s.remaining/240,.024*C-.046*S);
  const high=.0447,low=-.0447;
  let l=Math.max(low,(-.055*C-depth)/Math.max(.00001,S)),u=Math.min(high,(.0245*C-depth)/Math.max(.00001,S));
  if(u>l&&C>.01){
   surface(top,50,14,(i,j)=>{
    const a=l+(u-l)*j,b=(depth+S*a)/C;
    return [.085+(i*2-1)*Math.sqrt(Math.max(0,.0447**2-a*a)),a,b]
   })
  }else top.visible=false;
  const isReceiving=volume>0&&t-lastFlow<.18&&lastFlow>=0;
  const first=drops[0],newest=drops[drops.length-1];
  if(isReceiving&&volume!==prevFill&&volume>0)impact=t;
  prevFill=volume;
  const A=sat(1-(t-impact)*1.93)*sat(H/.003);
  drive.value=A;
  const trace=[];
  if(pouring&&newest){
   const yaw=s.heading*Math.PI/180;
   trace.push(vec(lip.x+.0038*Math.sin(yaw),lip.y-.0038*Math.cos(yaw),lip.z+.00092));
   trace.push(lip)
  }
  for(let i=drops.length-1;i>=0;i--){const p=drops[i];trace.push(vec(p.x,p.y,p.z))}
  const near=first&&local(vec(first.x,first.y,first.z));
  const add=near&&near.z<.116&&near.z>.087&&Math.hypot(near.x-x,near.y-y)<r+.005&&s.cup.tilt<45;
  let hitX=x,hitY=y;
  if(add){
   const p=first;
   const speed=-p.vz;
   const flight=(Math.sqrt(speed*speed+19.62*Math.max(0,p.z-h-base[2]+vessels.base))-speed)/9.81;
   const stop=Math.min(flight+.002,(p.z-.099<.003||volume>0)?flight+.002:0);
   if(stop>0)for(let j=1;j<=9;j++){
    let u=stop*j/9;
    trace.push(vec(p.x+p.vx*u,p.y+p.vy*u,p.z+p.vz*u-4.905*u*u))
   }
   hitX=p.x+flight*p.vx;hitY=p.y+flight*p.vy;
   relative=[hitX,hitY];
   hits=trace.map(p=>p.clone())
  }else if(relative.length){[hitX,hitY]=relative}
  if(!trace.length&&lastFlow>=0&&t-lastFlow<.182&&hits.length){
   for(const p of hits)if(p.z<h+Math.max(0,.18-(t-lastFlow))*1.15)trace.push(p)
  }
  // A counted packet has crossed the rim. The visual extension inside the
  // beaker bends along its inner wall without changing the measured volume.
  if(add||(!drops.length&&trace.length)){
   for(const world of trace){
    const pt=local(world);
    if(pt.z>.107)continue;
    const u=pt.x-x,v=pt.y-y,d=Math.hypot(u,v);
    const guard=rad(Math.min(.098,pt.z))-.0056;
    const soften=.005, edge=guard-soften;
    if(d>edge){
     const dst=edge+soften*Math.tanh((d-edge)/soften);
     const w=sat((.107-pt.z)/.014);
     const ratio=1-(1-dst/d)*w*w*(3-2*w);
     pt.x=x+u*ratio;pt.y=y+v*ratio;world.copy(group.localToWorld(pt))
    }
   }
   if(trace.length&&local(trace.at(-1)).z<=h+.004){
    const pt=local(trace.at(-1));hitX=pt.x;hitY=pt.y;relative=[hitX,hitY]
   }
  }
  const dr=Math.hypot(hitX-x,hitY-y);
  if(dr>R-.003){const gain=(R-.003)/dr;hitX=x+(hitX-x)*gain;hitY=y+(hitY-y)*gain}
  jet.visible=trace.length>=2;
  if(jet.visible){
   const curve=new T.CatmullRomCurve3(trace);
   const flux=Math.min(78,Math.max(2,(newest?.ml||.18)*100));
   const a=jet.geometry.attributes.position;
   let k=0;
   for(let j=0;j<=56;j++){
    const v=j/56,q=curve.getPointAt(v),d=curve.getTangentAt(v);
    const along=vec(1,0,0),across=vec().crossVectors(d,along).normalize();
    along.crossVectors(across,d).normalize();
    const fall=Math.max(0,lip.z-q.z),velocity=Math.sqrt(.19+19.62*fall);
    const tau0=(velocity-.4359)/9.81;
    const phase=tau0*163-t*28,turn=tau0*208-t*23;
    const radius=Math.min(.0073,Math.sqrt(flux*.000001/Math.PI/velocity))*(.858+.084*Math.sin(phase)+.067*Math.cos(turn)+.029*Math.sin(2*phase+turn));
    const tail=(!pouring?sat(9*v+.09):1)*(q.z>h+.008?.94+.06*sat((1-v)*19):1);
    q.x+=.00075*Math.sin(phase)*v;q.y+=.00061*Math.sin(turn)*v;
    for(let i=0;i<=28;i++){
      const ang=i/28*tau;
      const a0=ang+Math.sin(v*5+t)*.6;
      const w=radius*tail*(1+.13*Math.cos(2*a0+turn*.52)+.083*Math.cos(3*a0+phase)+.049*Math.sin(6*a0-.66*turn));
      const pt=q.clone().addScaledVector(along,Math.cos(ang)*w).addScaledVector(across,Math.sin(ang)*w);
      a.setXYZ(k++,pt.x,pt.y,pt.z)
    }
   }
   a.needsUpdate=true;jet.geometry.computeVertexNormals()
  }
  if(!pouring&&newest&&t-lastFlow<.14){
    sphere(48,newest.x,newest.y,newest.z,.0016,1.52);
  }
  surf.visible=side.visible=meniscus.visible=H>.00008;
  if(surf.visible){
   const a=side.geometry.attributes.position;
   for(let i=0;i<129;i++){
    const theta=tau*i/128;
    a.setXYZ(i,x+R*Math.sin(theta),y-R*Math.cos(theta),h);
    const b=rad(.009)-.0015;
    a.setXYZ(i+129,x+b*Math.sin(theta),y-b*Math.cos(theta),.009)
   }
   a.needsUpdate=true;side.geometry.computeVertexNormals();
   meniscus.scale.set(R,R,38);meniscus.position.set(x,y,h+.0006);
   surface(surf,144,42,(i,j)=>{
    const theta=i*tau,rx=R*(1-j),a=rx*Math.cos(theta),b=rx*Math.sin(theta);
    const d=Math.hypot(x+a-hitX,y+b-hitY);
    const shift=.0023*Math.sin(238*a+149*b+t*12)*Math.sin(218*b+8*t);
    const ripples=A*(.00084*Math.sin((d+shift)*584-t*21+.41*Math.sin(theta*3-t*4))+.00065*Math.sin(d*896-t*18+.77*Math.sin(theta*5+t*6))+.00046*Math.sin(419*a-456*b+t*19))*Math.exp(-d*31);
    const dent=A*(-.0037*Math.exp(-d*d/2.7e-5)+.00142*Math.exp(-((d-.006)**2)/1e-5));
    const edge=.0011*Math.exp(-j*33);
    const slope=(m[6]*a+m[7]*b)/Math.max(.1,m[8]);
    return [x+a,y+b,Math.max(.009,h-slope+edge+(ripples+dent)*sat(j*6)*sat(H/.005))]
   });
   if(A>.01)for(let i=0;i<48;i++){
    const life=(t*(1.26+(i%9)*.12)+i*.61803)%1;
    const th=i*2.4+life*1.5;
    const dist=.0025+.013*life*(.48+.52*(i%7)/6);
    const bx=hitX+dist*Math.cos(th),by=hitY+dist*Math.sin(th);
    if(Math.hypot(bx-x,by-y)>R-.002)continue;
    const width=(.00046+.00106*(i%11)/10)*Math.sqrt(A)*Math.sin(life*Math.PI)**.45;
    const dz=i<24?-(1-life)*Math.min(.022,H*.7):i<43?.0011+.0014*Math.sin(th):.0083*Math.sin(life*Math.PI);
    sphere(i,bx,by,h+dz,width,i<31?1.15:.91)
   }
  }
 }
 function background(){
  renderer.getDrawingBufferSize(viewport);under.setSize(viewport.x,viewport.y);
  axis.copy(cam.getWorldDirection(vec())).negate();
  cam.layers.disable(1);
  renderer.setRenderTarget(under);renderer.render(scene,cam);renderer.setRenderTarget(null);
  cam.layers.enable(1)
 }
 return {update,background,dispose:()=>under.dispose()}
}
