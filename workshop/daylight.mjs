// Visualization for practice only. The r151 renderer and the glass shader
// use the same Z-up directions and radiances, in linear RGB.
export const daylight = (blind,search=location.search) => {
 const p=new URLSearchParams(search)
 return !blind && p.get('agent')!=='1' && p.get('look')!=='classic'
}
const panels=[
 [-1.5,-2.5,2.15,2.05,2.9, [5.2,4.85,4.15]], // large window
 [-2.85,.79,1.8,.31,2.85, [3.75,4.56,5.3]],
 [-1.12,2.7,1.16,.78,3.35, [1.76,2.35,2.97]],
 [1.7,-2.6,.78,.31,2.98, [2.8,2.59,2.24]],
 [2.8,1.32,1.4,1.92,2.7, [.77,.83,.89]],
 [0,0,-2.2,6,6, [.38,.265,.16]] // reflected worktop
]
export function windowLight(T,room){
 for(const obj of room.children){obj.geometry.dispose();obj.material.dispose()}
 room.clear()
 room.background=new T.Color(.108,.139,.166)
 for(const [x,y,z,w,h,c] of panels){
   const mat=new T.MeshBasicMaterial({color:new T.Color(...c),side:T.DoubleSide})
   const p=new T.Mesh(new T.PlaneGeometry(w,h),mat)
   p.position.set(x,y,z)
   if(x!==0||y!==0)p.up.set(0,0,1)
   p.lookAt(0,0,0)
   room.add(p)
 }
}
// Mirror the rectangular lights in transparent surfaces without another pass.
function number(x){return x.toFixed(5)}
export function glassLight(){
 return `
float panel(vec3 r,vec3 p,vec2 size) {
 vec3 n=normalize(p);
 vec3 up=abs(n.z)>.99?vec3(0.,1.,0.):vec3(0.,0.,1.);
 vec3 u=normalize(cross(up,n)), v=cross(n,u);
 vec3 hit=r*length(p)/max(.001,dot(n,r));
 vec2 delta=abs(vec2(dot(hit,u),dot(hit,v)))-.5*size;
 return step(.02,dot(n,r))*(1.-smoothstep(-.05,.07,max(delta.x,delta.y)));
}
vec3 studio(vec3 r) {
 vec3 c=vec3(.108,.139,.166);
 ${panels.map(([x,y,z,w,h,c])=>'c=mix(c,vec3('+c.map(number)+'),panel(r,vec3('+[x,y,z].map(number)+'),vec2('+[w,h].map(number)+')));').join('\n ')}
 return c;
}`
}
export function lightRig(T,scene,renderer){
 for(const l of scene.children){
  if(l.isHemisphereLight)l.intensity=.29
  if(!l.isDirectionalLight)continue
  if(l.castShadow){
   l.position.set(-1.07,-1.64,2.48)
   l.color.setRGB(1,.928,.815)
   l.intensity=1.92
   l.shadow.normalBias=.00046
   l.shadow.bias=-.000078
  }else{
   l.position.set(.45,2.1,1.9)
   l.color.setRGB(.69,.82,1)
   l.intensity=.80
  }
 }
 renderer.toneMappingExposure=.79
}
// Filter the receiver plane only. Shadow-map depth is linear in this
// orthographic light. A larger blocker gap spreads the penumbra, while
// contact edges stay sharp. Fixed taps do not flicker between video frames.
export function softReceiver(T,mat,oak=false){
 const src=T.ShaderChunk.shadowmap_pars_fragment
 const at='if ( frustumTest ) {'
 if(!src.includes(at))return
 const previous=mat.onBeforeCompile
 const key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-daylight-2'+(oak?'-oak':'')
 mat.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer)
  if(oak){
   // Keep some indirect light in the grain. The scan is dark red in linear RGB.
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    '#include <map_fragment>\n diffuseColor.rgb = diffuseColor.rgb * vec3(.61,.81,.91) + vec3(.058,.043,.031);')
  }
  const chunk=src.replace(at,at+`
   #if defined( SHADOWMAP_TYPE_PCF_SOFT )
   vec2 pixel=1.0/shadowMapSize;
   float gap=0.0, blockers=0.0;
   vec2 axis=vec2(1.,0.);
   mat2 rot=mat2(-.737369,.67549,-.67549,-.737369);
   for(int i=0;i<6;i++){
     vec2 p=shadowCoord.xy+axis*pixel*float(i)*1.65;
     float d=shadowCoord.z-unpackRGBAToDepth(texture2D(shadowMap,p));
     if(d>0.00015){gap+=d;blockers+=1.;}
     axis=rot*axis;
   }
   float width=clamp(1.0+gap*330.0/max(blockers,1.),1.1,9.);
   float lit=0.;
   for(int i=0;i<16;i++){
     vec2 offset=axis*pixel*width*sqrt((float(i)+.5)*.0625);
     lit+=texture2DCompare(shadowMap,shadowCoord.xy+offset,shadowCoord.z);
     axis=rot*axis;
   }
   return lit*.0625;
   #endif
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',chunk)
 }
}

// A rounded rectangular sleeve within the existing contact envelope. Project
// the faces of a subdivided unit box onto the rounded edges in local space.
export function sleeve(T,w,d,h,r){
 const g=new T.BoxGeometry(2,2,2,7,7,7)
 const {position,normal}=g.attributes
 const inner=new T.Vector3(w/2-r,d/2-r,h/2-r)
 const p=new T.Vector3(),n=new T.Vector3()
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i)
  n.copy(p)
  for(const axis of ['x','y','z']){
   const v=p[axis],sign=Math.sign(v)
   p[axis]=sign*inner[axis]
   n[axis]=sign*Math.max(0,(Math.abs(v)*7-1)/6)
  }
  n.normalize()
  p.addScaledVector(n,r)
  position.setXYZ(i,p.x,p.y,p.z)
  normal.setXYZ(i,n.x,n.y,n.z)
 }
 return g
}
