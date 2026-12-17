const el = id => document.getElementById(id)
const camerasFor = data => data.corners.d455 ? ['head','waist','d455'] : ['head','waist']
function bytes(str) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(str)
  const raw=atob(str), out=new Uint8Array(raw.length)
  for (let i=0;i<raw.length;i++) out[i]=raw.charCodeAt(i)
  return out
}
async function unpack(str) {
  const stream = new Blob([bytes(str)]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

// Map sampled pixels to packed SDK coordinates. Missing neighbours break the surface.
export function surfaceData(view) {
  const {width:w, height:h, unitMm=1} = view
  const xyz = new Int16Array(bytes(view.xyz).buffer)
  const rgb = bytes(view.rgb)
  const pixels = new Uint32Array(bytes(view.pixels).buffer)
  if (xyz.length !== 3*pixels.length || rgb.length !== xyz.length) throw Error('RGB-D 数据尺寸不符')
  const lookup=new Int32Array(w*h).fill(-1)
  const count=pixels.length, extra=view.detail?.points||0
  const points=new Uint32Array(count+extra), indices=new Uint32Array(count*6)
  const position=new Float32Array(points.length*3), color=new Float32Array(position.length)
  let length=0
  function triangle(a,b,c) {
    if (a<0 || b<0 || c<0) return
    for (let i=0;i<3;i++) {
      const x=xyz[3*a+i], y=xyz[3*b+i], z=xyz[3*c+i]
      if (Math.max(x,y,z)-Math.min(x,y,z)>25/unitMm) return
    }
    indices[length++]=a; indices[length++]=b; indices[length++]=c
  }
  for (let k=0;k<pixels.length;k++) {
    const i=pixels[k]
    lookup[i]=k
    points[k]=k
    if (i>=w && i%w) {
      triangle(lookup[i-w-1],lookup[i-1],k)
      triangle(lookup[i-w-1],k,lookup[i-w])
    }
  }
  const linear = Float32Array.from({length:256},(_,v) =>
    v<=10 ? v/3294.6 : ((v/255+.055)/1.055)**2.4)
  function copy(vertices,colors,offset) {
    for (let i=0;i<vertices.length;i++) {
      position[offset+i]=vertices[i]*unitMm/1000
      color[offset+i]=linear[colors[i]]
    }
  }
  copy(xyz,rgb,0)
  if (extra) {
    copy(new Int16Array(bytes(view.detail.xyz).buffer),bytes(view.detail.rgb),xyz.length)
    for (let k=count;k<points.length;k++) points[k]=k
  }
  return {position,color,points,triangles:indices.subarray(0,length)}
}

function matrix(node, values) {
  node.matrix.set(...values)
  node.matrixAutoUpdate=false
  node.matrixWorldNeedsUpdate=true
}

// This display mesh is isolated from measurement and control. Direct users
// back to individual camera samples for point picking.
function fusedSurface(T,sdk,corners) {
  const group=new T.Group()
  group.visible=false
  sdk.add(group)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0,side:T.DoubleSide})
  const photo=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  const external=photo.clone()
  const offset={value:0}
  // Break ties between overlapping depth samples in favour of the sensor
  // looking from this direction. Only the projected depth changes, by at
  // most 12 mm. Screen coordinates, measured geometry and picking stay fixed.
  external.onBeforeCompile=shader=>{
    shader.uniforms.depthOffset=offset
    shader.vertexShader='uniform float depthOffset;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      gl_Position.z -= projectionMatrix[3][2]*depthOffset/max(.01,gl_Position.w+depthOffset);`)
  }
  const layers=[photo,external]
  const mesh=new T.Mesh(new T.BufferGeometry(),mat)
  const texture=new T.Texture()
  texture.flipY=false
  texture.encoding=T.sRGBEncoding
  texture.anisotropy=4
  const desk=new T.Mesh(new T.PlaneGeometry(.67,.8),new T.MeshBasicMaterial({
    map:texture,toneMapped:false,side:T.DoubleSide
  }))
  const edge=new T.Mesh(new T.BoxGeometry(.670,.800,.012),
    new T.MeshStandardMaterial({color:0x513c32,roughness:.85}))
  edge.position.set(.515,0,-.0062)
  desk.position.x=.515
  group.add(mesh,desk,edge)
  let serial=0, common=null, oblique=false
  const eye=new T.Vector3(), target=new T.Vector3(), axis=new T.Vector3()
  const inverse=new T.Matrix4()
  function selectView(pitch,position,focus) {
    if (!common) return
    // Hysteresis avoids flickering at the boundary between the two views.
    oblique=pitch<(oblique ? .64 : .58)
    if (mesh.material===layers && position && corners?.d455) {
      inverse.copy(sdk.matrix).invert()
      target.copy(focus).applyMatrix4(inverse)
      eye.copy(position).applyMatrix4(inverse).sub(target).normalize()
      const score=name=>axis.set(...corners[name][0]).sub(target).normalize().dot(eye)
      const front=Math.max(score('head'),score('waist'))
      const diff=score('d455')-front
      offset.value=-.012*Math.max(-1,Math.min(1,diff*2))
      // When looking from the third camera, keep both other angles as
      // support where that camera lacks depth.
      if (diff>0) {
        mesh.geometry.setDrawRange(0,mesh.geometry.index.count)
        return
      }
    }
    const [start,end]=common
    const g=mesh.geometry
    if (oblique) g.setDrawRange(start*3,g.index.count-start*3)
    else g.setDrawRange(0,end*3)
  }
  const linear = Float32Array.from({length:256},(_,v) =>
    v<=10 ? v/3294.6 : ((v/255+.055)/1.055)**2.4)
  function update(m) {
    const stamp=++serial
    if (!m) { group.visible=false;return }
    const xyz=new Int16Array(bytes(m.xyz).buffer), rgb=bytes(m.rgb)
    const index=new (m.bits===16?Uint16Array:Uint32Array)(bytes(m.index).buffer)
    if (xyz.length!==m.vertices*3 || rgb.length!==xyz.length || index.length!==m.triangles*3)
      throw Error('融合网格数据不完整')
    const pts=new Float32Array(xyz.length), colors=new Float32Array(xyz.length)
    for (let j=0;j<xyz.length;j++) {pts[j]=xyz[j]*.0001; colors[j]=linear[rgb[j]]}
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(pts,3))
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.setIndex(new T.BufferAttribute(index,1))
    mesh.material=m.native ? photo : mat
    if (!m.native) g.computeVertexNormals()
    mesh.geometry.dispose()
    mesh.geometry=g
    common=m.native?.common
    const n=m.native?.externalTriangles
    if (common && n) {
      const first=common[0]*3, after=first+n*3
      if (after>common[1]*3 || common[1]*3>index.length) throw Error('第三路网格范围错误')
      g.addGroup(0,first,0)
      g.addGroup(first,n*3,1)
      g.addGroup(after,index.length-after,0)
      mesh.material=layers
    }
    desk.position.z=m.table/1000
    edge.position.z=m.table/1000-.0062
    const image=new Image()
    image.onload=()=>{
      if (stamp!==serial) return
      texture.image=image
      texture.needsUpdate=true
      if (group.visible) group.redraw?.()
    }
    image.src='data:image/jpeg;base64,'+m.texture
  }
  return {group,update,selectView}
}

export async function world(T, data) {
  const cameras=camerasFor(data)
  T.ColorManagement.enabled=true
  const scene = new T.Scene(), robot = new T.Group(), sdk = new T.Group()
  const frusta = new T.Group(), boxes = new T.Group(), axes = new T.AxesHelper(.18)
  const fusion=data.fusion ? fusedSurface(T,sdk,data.corners) : null
  scene.add(robot,sdk)
  robot.visible=sdk.visible=false
  sdk.add(frusta,boxes,axes)
  const lights = new T.HemisphereLight(0xe8f5ff,0x91a3b6,.62)
  lights.position.set(0,0,4)
  scene.add(lights)
  for (const [x,y,z,power] of [[3,-4,6,.76],[-3,4,3,.43]]) {
    const sun=new T.DirectionalLight(0xffffff,power)
    sun.position.set(x,y,z)
    scene.add(sun)
  }
  const grid=new T.GridHelper(5,50,0x7197ab,0x517085)
  grid.rotation.x=Math.PI/2
  grid.material.transparent=true
  grid.material.opacity=.38
  const floor=new T.Group()
  floor.add(grid)
  scene.add(floor)
  if (!data.demo) for (let i=0;i<12;i++) {
    const shade=new T.Mesh(new T.CircleGeometry(.25+i*.014,64),
      new T.MeshBasicMaterial({color:0x03121f,transparent:true,opacity:.065,depthWrite:false}))
    shade.position.set(-.05,0,.002)
    floor.add(shade)
  }

  const solid = color => new T.MeshStandardMaterial({color,roughness:.56,metalness:.12,side:T.DoubleSide})
  const white=solid(0xd6e4ed), light=solid(0xb6c9d7), dark=solid(0x304558), teal=solid(0x2da99b)
  const links = {}
  await Promise.all(Object.entries(data.meshes).map(async ([name,str])=>{
    const vertices = new Float32Array(await unpack(str))
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(vertices,3))
    geo.computeVertexNormals()
    const material = name==='gripper_connection' ? teal :
      /^(wheel|pw|Camera|Radar|link_at|gripper_left|gripper_right)/.test(name) ? dark :
      /^(link_1|link_3|link_a1|link_a4|link_a6)$/.test(name) ? light : white
    const link=new T.Mesh(geo, material)
    link.name=name
    links[name]=link
    robot.add(link)
  }))

  if (data.demo) {
    // Original schematic parallel jaws. No vendor meshes or installation parameters.
    links.link_at=new T.Group()
    robot.add(links.link_at)
    for (const [i,x] of [0,-.054,.054].entries()) {
      const geo=i ? new T.BoxGeometry(.012,.03,.064) : new T.BoxGeometry(.124,.043,.04)
      geo.translate(x,0,i ? .052 : 0)
      const mesh=new T.Mesh(geo,i?teal:white)
      mesh.name='gripper_demo'+i
      links[mesh.name]=mesh
      robot.add(mesh)
    }
  }

  const shared=new T.Points(new T.BufferGeometry(),
    new T.PointsMaterial({color:0x54ffdb,size:data.demo ? .004 : .008,sizeAttenuation:true}))
  const pairs=[[shared,'overlap','waist','头腰共视']]
  if (data.corners.d455) {
    const external=new T.Points(new T.BufferGeometry(),
      new T.PointsMaterial({color:0x86baff,size:.007,sizeAttenuation:true}))
    pairs.push([external,'d455Overlap','d455','头部与 D455 共视'])
    sdk.add(external)
  }
  const marker=new T.Mesh(new T.SphereGeometry(.006,16,12),
    new T.MeshBasicMaterial({color:0xffb734,depthTest:false}))
  marker.renderOrder=10
  marker.visible=false
  sdk.add(shared,marker)
  const views={}
  const geometry=(geo,key,arr)=>geo.setAttribute(key,new T.BufferAttribute(arr,3))
  for (const [i,name] of cameras.entries()) {
    const context={vertexColors:true,toneMapped:false}
    const cloud = new T.Points(new T.BufferGeometry(),
      new T.PointsMaterial({...context,size:data.demo ? .003 : .005,sizeAttenuation:true}))
    const surface = new T.Mesh(new T.BufferGeometry(),
      new T.MeshBasicMaterial({...context,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1}))
    const [eye,...corners]=data.corners[name], lines=[]
    corners.forEach((p,k)=>lines.push(...eye,...p,...p,...corners[(k+1)%4]))
    const frustum=new T.LineSegments(geometry(new T.BufferGeometry(),'position',new Float32Array(lines)),
      new T.LineBasicMaterial({color:[0x56ebcf,0xffba68,0x86baff][i]}))
    frusta.add(frustum)
    sdk.add(cloud,surface)
    views[name]={cloud,surface,frustum}
  }
  const boxEdge = new T.EdgesGeometry(new T.BoxGeometry(1,1,1))
  const boxMat = new T.LineBasicMaterial({color:0xffbe65})
  let frame, rawFrame
  function prepareRaw() {
    if (rawFrame===frame) return
    const f=rawFrame=frame
    for (const [node,key] of pairs) {
      node.geometry.dispose()
      const mutual=f[key] ? new Float32Array(bytes(f[key].xyz).buffer) : new Float32Array()
      node.geometry=geometry(new T.BufferGeometry(),'position',mutual)
    }
    for (const name of cameras) {
      const view=f.views?.[name]
      if (!view) continue
      const {position,color,points,triangles}=surfaceData(view)
      const {cloud,surface}=views[name]
      for (const [node,idx] of [[cloud,points],[surface,triangles]]) {
        node.geometry.dispose()
        node.geometry=geometry(geometry(new T.BufferGeometry(),'position',position),'color',color)
        node.geometry.setIndex(new T.BufferAttribute(idx,1))
      }
    }
  }
  function setFrame(f) {
    frame=f
    fusion?.update(f.fusion)
    robot.visible=sdk.visible=true
    for (const [name,values] of Object.entries(f.links)) matrix(links[name],values)
    matrix(sdk,f.sdk)
    if (data.demo) for (let i=0;i<3;i++) matrix(links['gripper_demo'+i],f.links.link_at)
    for (const [name,link] of Object.entries(links)) {
      if (/^gripper_(left|right)/.test(name)) link.visible=f.opening!=null
    }
    marker.visible=false
    boxes.clear()
    for (const [x,u,y,v,z] of f.boxes || []) {
      const edge=new T.LineSegments(boxEdge,boxMat)
      edge.scale.set((u-x)/1000,(v-y)/1000,(z-f.table)/1000)
      edge.position.set((x+u)/2000,(y+v)/2000,(z+f.table)/2000)
      boxes.add(edge)
    }
  }
  function show(layers,selected) {
    robot.visible=!!frame && layers.robot
    const fused=!!(fusion && frame?.fusion && layers.fusion)
    if (frame && (layers.cloud || layers.shared || (layers.surface && !fused))) prepareRaw()
    if (fusion) fusion.group.visible=fused
    const jaws=frame?.fusion?.jawPreview
    if (jaws) for (const [name,values] of Object.entries(jaws.links)) {
      links[name].visible=fused
      if (fused) matrix(links[name],values)
    }
    axes.visible=layers.axes
    for (const [node,key,name] of pairs)
      node.visible=layers.shared && !!frame?.[key]?.count && selected.head && selected[name]
    boxes.visible=layers.boxes && !!frame?.views && selected.head && selected.waist
    frusta.visible=layers.frusta && !!frame?.views
    for (const name of cameras) {
      const {cloud,surface,frustum}=views[name]
      const active=selected[name] && !!frame?.views?.[name]
      cloud.visible=active && layers.cloud
      surface.visible=active && layers.surface && !fused
      frustum.visible=active
    }
  }
  function pick(ray) {
    const sources=cameras.map(n=>views[n].cloud).filter(o=>o.visible)
    ray.params.Points.threshold=.008
    let hit=ray.intersectObjects(pairs.map(([node])=>node).filter(o=>o.visible),false)[0]
    if (!hit) {
      ray.params.Points.threshold=.003
      hit=ray.intersectObjects(sources,false)[0]
    }
    marker.visible=!!hit
    if (!hit) return null
    marker.position.fromBufferAttribute(hit.object.geometry.attributes.position,hit.index)
    return {xyz:marker.position.toArray().map(v=>(v*1000).toFixed(1)),
      source:pairs.find(([node])=>hit.object===node)?.[3] || '单路采样'}
  }
  function tip() {
    const v=new T.Vector3(0,0,.08)
    return frame ? v.applyMatrix4(links.link_at.matrix) : new T.Vector3(.3,0,.9)
  }
  const grip=Object.values(links).filter(m=>m.name.startsWith('gripper_'))
  const ghost=new T.Group(), guide=new T.MeshBasicMaterial({
    color:0x53ffe0,transparent:true,opacity:.32,depthTest:false,depthWrite:false})
  for (const part of grip) {
    const clone=new T.Mesh(part.geometry,guide)
    clone.renderOrder=12
    ghost.add(clone)
  }
  const handle=new T.Mesh(new T.SphereGeometry(.009,20,16),
    new T.MeshBasicMaterial({color:0xffb64a,depthTest:false,transparent:true,depthWrite:false}))
  handle.renderOrder=14
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffb64a,depthTest:false,transparent:true,depthWrite:false}))
  line.renderOrder=13
  scene.add(ghost,handle,line)
  const center=()=>{
    if (!frame?.pads) return tip()
    const [a,b]=frame.pads
    return new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.0005).applyMatrix4(links.link_at.matrix)
  }
  const armParts=Object.values(links).filter(m=>/^link_a/.test(m.name))
  const solvedArm=new T.Group()
  const trace=guide.clone()
  trace.opacity=.13
  for (const part of armParts) {
    const clone=new T.Mesh(part.geometry,trace)
    clone.renderOrder=11
    solvedArm.add(clone)
  }
  scene.add(solvedArm)
  function preview(on,delta=null,leg=null,turn=null,solved=null,padPath=null,fingers=null) {
    if (fingers) {
      handle.visible=line.visible=solvedArm.visible=false
      ghost.visible=on && robot.visible
      ghost.position.set(0,0,0)
      ghost.quaternion.identity()
      ghost.children.forEach((m,i)=>{
        const values=fingers[grip[i].name]
        m.visible=!!values
        if (values) matrix(m,values)
      })
      return
    }
    handle.visible=on && robot.visible
    ghost.visible=line.visible=handle.visible && !!(delta || turn)
    solvedArm.visible=ghost.visible && !!solved
    if (!handle.visible) return
    handle.position.copy(center())
    if (!ghost.visible) return
    const basis=new T.Matrix4().extractRotation(sdk.matrix)
    const marker=handle.position
    const start=marker.clone()
    ghost.quaternion.identity()
    ghost.position.set(0,0,0)
    if (turn) {
      if (turn.pivot==='wrist' && frame.wristCenter) {
        marker.set(...frame.wristCenter).multiplyScalar(.001).applyMatrix4(links.link_at.matrix)
      }
      const local=new T.Matrix4().copy(sdk.matrix).invert().multiply(links.link_at.matrix)
      const rpy=frame.rpy || new T.Euler().setFromRotationMatrix(local,'ZYX').toArray().slice(0,3)
      const a=new T.Euler(...rpy,'ZYX')
      const b=a.clone()
      b[{roll:'x',pitch:'y',yaw:'z'}[turn.axis]]+=turn.deg*Math.PI/180
      // Fixed XYZ Euler increments in the SDK frame, about the chosen pivot.
      const rotate=basis.clone().multiply(new T.Matrix4().makeRotationFromEuler(b))
        .multiply(new T.Matrix4().makeRotationFromEuler(a).transpose()).multiply(basis.clone().transpose())
      ghost.quaternion.setFromRotationMatrix(rotate)
      ghost.position.copy(marker).sub(marker.clone().applyQuaternion(ghost.quaternion))
    } else {
      ghost.position.set(...delta).multiplyScalar(.001).applyMatrix3(new T.Matrix3().setFromMatrix4(basis))
    }
    const end=start.clone().applyQuaternion(ghost.quaternion).add(ghost.position)
    if (solved) {
      // The SDK's joint solution drives a separate FK preview. Never mutate
      // the measured meshes or their raycasting geometry.
      ghost.position.set(0,0,0)
      ghost.quaternion.identity()
      solvedArm.children.forEach((m,i)=>{
        const values=solved[armParts[i].name]
        m.visible=!!values
        if (values) matrix(m,values)
      })
    }
    ghost.children.forEach((m,i)=>{
      m.visible=grip[i].visible
      const values=solved?.[grip[i].name]
      if (values) matrix(m,values)
      else {
        m.matrix.copy(grip[i].matrix)
        m.matrixAutoUpdate=false
        m.matrixWorldNeedsUpdate=true
      }
    })
    line.geometry.dispose()
    const path=padPath?.map(p=>new T.Vector3(...p).multiplyScalar(.001).applyMatrix4(sdk.matrix))
    line.geometry=new T.BufferGeometry().setFromPoints(path || [start,end])
    if (!turn) marker.copy(end)
    if (leg) marker.set(...leg).multiplyScalar(.001)
      .applyMatrix3(new T.Matrix3().setFromMatrix4(basis)).add(start)
  }
  function hit(ray) {
    if (!handle.visible) return false
    return ray.ray.distanceToPoint(handle.position)<.014 ||
      ray.intersectObjects(grip.filter(m=>m.visible),false).length>0
  }
  preview(false)
  function armOnly(on) {
    for (const [name,link] of Object.entries(links))
      if (!/^(link_a|gripper_)/.test(name)) link.visible=!on
  }
  function headView(on) {
    floor.visible=!on
    armOnly(on)
  }
  return {scene,setFrame,show,pick,tip,preview,center,hit,armOnly,headView,demo:data.demo,fusion}
}

// The SDK base may rotate relative to the URDF world. Convert the complete ray.
// For Z use a vertical plane facing the camera, for XY a horizontal one.
export function dragPlane(T,sdk,origin,ray,axis) {
  const inverse=new T.Matrix4().set(...sdk).invert()
  const local=r=>r.clone().applyMatrix4(inverse)
  const normal=axis==='xy' ? new T.Vector3(0,0,1) : local(ray).direction.setZ(0).normalize()
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,origin.clone().applyMatrix4(inverse))
  function intersect(r) {
    const v=local(r)
    if (Math.abs(v.direction.dot(normal))<.12) return null
    return v.intersectPlane(plane,new T.Vector3())
  }
  const start=intersect(ray)
  if (!start) return null
  return r=>{
    const point=intersect(r)
    if (!point) return null
    const v=point.sub(start).multiplyScalar(1000)
    return axis==='xy' ? [Math.round(v.x),Math.round(v.y),0] : [0,0,Math.round(v.z)]
  }
}

// The RGB optical frame is +Y down, +Z forward. Three looks along -Z.
// The 3D geometry and pointer unprojection share one off-axis frustum.
export function headProjection(T,camera,head,sdk,w,h,zoom=1,x=0,y=0) {
  const pose=new T.Matrix4().set(...sdk)
    .multiply(new T.Matrix4().set(...head.transform))
    .multiply(new T.Matrix4().makeScale(1,-1,-1))
  pose.decompose(camera.position,camera.quaternion,camera.scale)
  camera.updateMatrixWorld(true)
  const scale=Math.min(w/head.width,h/head.height)*zoom
  const width=head.width*scale,height=head.height*scale
  const left=(w-width)/2+x,top=(h-height)/2+y
  const [[fx,,cx],[,fy,cy]]=head.k
  const u=left+cx*scale,v=top+cy*scale
  const sx=camera.near/(scale*fx),sy=camera.near/(scale*fy)
  camera.projectionMatrix.makePerspective(-u*sx,(w-u)*sx,v*sy,-(h-v)*sy,camera.near,camera.far)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return {width,height,left,top}
}

// Fit the reconstructed work area once. Retain the optical position and
// orientation, even when the table is at the edge of the sensor field.
function headFraming(T,camera,model,head,frame) {
  headProjection(T,camera,head,frame.sdk,head.width,head.height)
  const sdk=new T.Matrix4().set(...frame.sdk)
  const xs=[],ys=[],target=new T.Vector3(),p=new T.Vector3()
  // Fit actual measured surfaces, excluding unobserved tabletop extensions,
  // isolated outliers and changes of view caused by new frames during a drag.
  for (const view of Object.values(frame.views || {})) {
    const xyz=new Int16Array(bytes(view.xyz).buffer)
    for (let i=0;i<xyz.length;i+=12) {
      p.fromArray(xyz,i).multiplyScalar(view.unitMm*.001).applyMatrix4(sdk)
      target.add(p)
      p.project(camera)
      xs.push(p.x*head.width/2)
      ys.push(-p.y*head.height/2)
    }
  }
  if (!xs.length) return null
  target.divideScalar(xs.length)
  xs.sort((a,b)=>a-b)
  ys.sort((a,b)=>a-b)
  const low=Math.floor(xs.length*.01),high=xs.length-low-1
  const bounds=new T.Box2(new T.Vector2(xs[low],ys[low]),new T.Vector2(xs[high],ys[high]))
  for (const point of [model.center(),model.tip()]) {
    const q=point.project(camera)
    if (q.z>=-1 && q.z<=1) bounds.expandByPoint(new T.Vector2(q.x*head.width/2,-q.y*head.height/2))
  }
  return {target,size:bounds.getSize(new T.Vector2()),center:bounds.getCenter(new T.Vector2())}
}

function viewport(T, model, jog, head) {
  const canvas=el('scene')
  const hint=document.querySelector('.hint'),normalHint=hint.textContent
  let fromHead=false,crop=null,zoom=1,offsetX=0,offsetY=0,azimuth=0,elevation=0
  el('headView').hidden=!head
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.outputEncoding=T.sRGBEncoding
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
  const camera=new T.PerspectiveCamera(36,1,.01,15)
  camera.up.set(0,0,1)
  const focus = new T.Vector3()
  let yaw,pitch,distance,follow=false
  function draw() {
    model.preview(jog.active(),jog.delta,jog.leg,jog.turn,jog.solved,jog.padPath,jog.fingers)
    const w=canvas.clientWidth,h=canvas.clientHeight
    if (!w || !h) return
    if (fromHead) {
      if (!jog.frame) return
      crop ??= headFraming(T,camera,model,head,jog.frame)
      if (crop) {
        const {center,size,target}=crop
        const base=Math.min(w/head.width,h/head.height)
        const fit=Math.min(.89*w/size.x,.72*h/size.y,4*base)*zoom
        const scale=fit/base
        headProjection(T,camera,head,jog.frame.sdk,w,h,scale,
          offsetX-center.x*fit,offsetY-center.y*fit)
        // Orbit the actual 3D geometry. A preset reset restores the optical pose.
        const right=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion)
        const rotation=new T.Quaternion().setFromAxisAngle(camera.up,azimuth)
          .multiply(new T.Quaternion().setFromAxisAngle(right,elevation))
        camera.position.sub(target).applyQuaternion(rotation).add(target)
        camera.quaternion.premultiply(rotation)
        camera.updateMatrixWorld(true)
        const view=camera.position.clone().sub(target).normalize()
        model.fusion?.selectView(Math.asin(view.z),camera.position,target)
      } else headProjection(T,camera,head,jog.frame.sdk,w,h)
      renderer.render(model.scene,camera)
      return
    }
    if (follow) focus.copy(jog.active()?model.center():model.tip())
    const scale=Math.min(1,camera.aspect/.88)
    let r=distance/scale
    if (follow && jog.delta && !drag?.plane) {
      const shift=new T.Vector3(...jog.delta).multiplyScalar(.001)
        .applyMatrix3(new T.Matrix3().setFromMatrix4(new T.Matrix4().set(...jog.frame.sdk)))
      focus.addScaledVector(shift,.5)
      r=Math.max(r,(.35+2*shift.length())/scale)
    }
    camera.position.set(r*Math.cos(yaw)*Math.cos(pitch),r*Math.sin(yaw)*Math.cos(pitch),r*Math.sin(pitch)).add(focus)
    camera.lookAt(focus)
    model.fusion?.selectView(pitch,camera.position,focus)
    renderer.render(model.scene,camera)
  }
  function preset(i) {
    if (drag?.plane) return
    const next=i===6 && !!head
    if (next!==fromHead) {
      fromHead=next
      canvas.parentElement.classList.toggle('head',fromHead)
      el('robotLabel').textContent=fromHead?'机械臂':'机身'
      hint.textContent=fromHead?'拖空白旋转三维场景　右键平移　滚轮缩放　点「头部视角」复位':normalHint
      model.headView(fromHead)
      if (!fromHead) camera.updateProjectionMatrix()
    }
    crop=null
    zoom=1
    offsetX=offsetY=azimuth=elevation=0
    follow=i===4
    const demoPresets=[[.5,0,.043,-.92,.76,1.22],[.5,0,.11,-.95,.61,.87],
      [.5,0,.10,-Math.PI/2,1.569,1],[.5,0,.12,-Math.PI/2,.11,1],[0,0,0,-.7,.28,.56]]
    const presets=[[.19,0,.77,-1.03,.33,3.0],[.4,-.06,.89,-.82,.66,1.88],
      [.35,0,.78,-Math.PI/2,1.569,2.25],[.19,0,.77,-Math.PI/2,.04,2.95],[0,0,0,-.7,.28,.58]]
    if (model.fusion) {
      model.armOnly(i!==0)
      el('robotLabel').textContent=i===0?'机身':'机械臂'
      presets[1]=[.55,-.073,.80,2.74,.89,1.16]
      presets[2]=[.515,-.073,.78,0,1.569,1.21]
      presets[3]=[.515,-.073,.84,2.59,.45,1.05]
      const target=jog.frame?.scene?.regions.find(r=>r.views.length>=2 && r.state!=='near_tool')
      if (target) {
        const pt=new T.Vector3(...target.center_mm).multiplyScalar(.001)
          .applyMatrix4(new T.Matrix4().set(...jog.frame.sdk))
        const [low,high]=target.bounds_mm
        const size=Math.max(...high.map((v,k)=>v-low[k]))
        presets[5]=[pt.x,pt.y,pt.z,2.77,.86,Math.max(.45,Math.min(1.45,size*.0035))]
      } else presets[5]=presets[1]
    }
    const [x,y,z,a,b,d]=model.demo ? demoPresets[i] : presets[fromHead?0:i]
    focus.set(x,y,z)
    yaw=a;pitch=follow && jog.axis==='xy'?1.08:b;distance=d
    Array.from(el('angles').children).forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)))
    draw()
  }
  Array.from(el('angles').children).forEach((btn,i)=>btn.onclick=()=>preset(i))
  let drag
  function pointer(e) {
    const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
    return ray
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if (drag || !e.isPrimary) return
    const pan=e.button===2||e.shiftKey
    let plane=null
    if (jog.active() && jog.axis==='xy' && !pan && e.button===0 && model.hit(pointer(e))) {
      plane=dragPlane(T,jog.frame.sdk,model.center(),pointer(e).ray,jog.axis)
      if (!plane) return jog.note('这个视角难以判断方向，切到夹爪视角重试')
      if (!jog.begin()) return
    }
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0,pan,plane}
  }
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{
    if (drag?.plane) jog.cancel()
    drag=null
  }
  canvas.onpointermove=e=>{
    if (!drag || drag.id!==e.pointerId) return
    if (drag.plane) return jog.move(drag.plane(pointer(e).ray))
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.travel+=Math.hypot(dx,dy)
    drag.x=e.clientX;drag.y=e.clientY
    if (fromHead && !drag.pan) {
      azimuth-=dx*.006
      elevation=Math.max(-.6,Math.min(1.32,elevation-dy*.006))
    } else if (fromHead) {
      offsetX+=dx
      offsetY+=dy
    } else if (drag.pan) {
      follow=false
      const delta=new T.Vector3(-dx,dy,0).applyQuaternion(camera.quaternion)
      focus.addScaledVector(delta,distance*.65/canvas.clientHeight)
    } else {
      yaw-=dx*.006
      pitch=Math.max(-.2,Math.min(1.569,pitch+dy*.006))
    }
    draw()
  }
  canvas.onpointerup=e=>{
    if (!drag || drag.id!==e.pointerId) return
    const last=drag
    drag=null
    if (last.plane) return jog.release(last.plane(pointer(e).ray))
    if (last.pan || last.travel>4) return
    const picked=model.pick(pointer(e))
    el('probe').hidden=!picked
    if (picked) el('probe').textContent=picked.source+
      ' · 点击时 SDK 坐标 ['+picked.xyz.join(', ')+'] mm'
    draw()
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    if (drag?.plane) return
    if (fromHead) {
      const rect=canvas.getBoundingClientRect()
      const next=Math.max(.65,Math.min(6,zoom*Math.exp(-.001*e.deltaY)))
      offsetX+=(1-next/zoom)*(e.clientX-rect.left-rect.width/2-offsetX)
      offsetY+=(1-next/zoom)*(e.clientY-rect.top-rect.height/2-offsetY)
      zoom=next
    } else distance=Math.max(.3,Math.min(6,distance*Math.exp(.001*e.deltaY)))
    draw()
  }
  new ResizeObserver(()=>{
    camera.aspect=canvas.clientWidth/canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    draw()
  }).observe(canvas)
  if (model.fusion) model.fusion.group.redraw=draw
  preset(head ? 6 : model.fusion ? 1 : 0)
  jog.draw=draw
  jog.zoom=()=>{if (!fromHead) preset(head?6:4)}
  return draw
}

function status(text,off=false) {
  el('mode').textContent=text
  el('mode').classList.toggle('off',off)
}

async function boot() {
  const data=JSON.parse(el('data').textContent)
  const cameras=camerasFor(data)
  el('data').remove()
  const url=URL.createObjectURL(new Blob([await unpack(data.three)],{type:'text/javascript'}))
  let T
  try { T=await import(url) } finally { URL.revokeObjectURL(url) }
  if (data.demo) {
    document.body.classList.add('demo')
    document.title='双视角 RGB-D · 合成重建'
    document.querySelector('h1').textContent='双视角 RGB-D 重建'
    el('robot').checked=el('shared').checked=false
    el('robotLabel').textContent='示意夹爪'
    el('tableTruth').textContent=data.tableTruth.toFixed(1)+' mm'
    el('demoDetails').hidden=false
    el('angles').children[0].textContent='全景'
    el('angles').children[1].textContent='近景'
  }
  if (data.corners.d455) {
    el('cameraTitle').textContent='三路 RGB-D'
    el('pairTitle').textContent='头部 × 腰部共视'
    el('externalStats').hidden=false
    const row=document.querySelector('.cameras')
    row.classList.add('triple')
    const btn=row.firstElementChild.cloneNode(true)
    btn.dataset.camera='d455'
    btn.firstElementChild.alt='外部 D455 RGB'
    btn.lastElementChild.textContent='D455'
    row.append(btn)
  }
  if (data.fusion) {
    el('fusionToggle').hidden=el('meshPanel').hidden=false
    el('closeup').hidden=el('trackPanel').hidden=!!data.control
    el('sceneLink').hidden=!data.live
    el('fusion').checked=true
    el('cloud').checked=el('shared').checked=false
    document.querySelector('.hint').textContent='拖动旋转　右键平移　滚轮缩放　打开点云可测量实测点'
    el('surface').parentElement.lastChild.textContent='原始表面'
  }
  if (data.control) el('shared').checked=false
  const model=await world(T,data)
  const jog=gripper(data)
  const draw=viewport(T,model,jog,data.headCamera)
  const selected=Object.fromEntries(cameras.map(k=>[k,true]))
  const layers=document.querySelectorAll('.layers input')
  const buttons=document.querySelectorAll('[data-camera]')
  let current,updates=0,interval=performance.now()
  function updateLayers() {
    model.show(Object.fromEntries(Array.from(layers,input=>[input.id,input.checked])),selected)
    const count=cameras.reduce((n,name)=>{
      const v=current?.views?.[name]
      return n+(selected[name] && v?v.points+(v.detail?.points||0):0)
    },0)
    el('count').textContent=count.toLocaleString()+' 点'
    function agreement(id,common,name) {
      const on=!!common?.count && selected.head && selected[name]
      el(id).textContent=on ? common.count+' 点 / '+common.medianGap.toFixed(1)+' mm':'—'
      return on
    }
    const pair=agreement('agreement',current?.overlap,'waist')
    const external=agreement('externalAgreement',current?.d455Overlap,'d455')
    el('shared').disabled=!(pair || external)
    if (data.fusion) {
      const m=current?.fusion
      if (m?.jawPreview) el('grip').textContent=el('fusion').checked ?
        '约 '+m.jawPreview.estimate+'% · 视觉估计':'无开度反馈'
      el('surface').disabled=!!m && el('fusion').checked
      const third=!!m?.native?.externalHeight
      el('meshTitle').textContent=third?'三视角 RGB-D':m?.native?'原生 1280×800':'融合网格 · 2 mm 体素'
      if (m?.native && el('fusion').checked) el('count').textContent=(third?'三路 ':'双路 ')+m.native.pixels.toLocaleString()+' 像素'
      el('meshStats').textContent=m ? m.triangles.toLocaleString()+' 面'+(third?' · D455 '+m.native.externalTriangles.toLocaleString():m.native?.common?' · 双视角':''):'—'
      el('meshState').textContent=m ? (el('fusion').checked ?
        'CUDA 网格 '+m.ms+' ms · 仅显示':'原始观测 · 勾选融合模型返回') :
        (current?.fusionNotice || '等待相机同步和桌面估计')
      if (m?.completion && el('fusion').checked) {
        const c=m.completion, n=Object.values(c.points).reduce((a,b)=>a+b,0)
        el('meshState').textContent+=' · '+c.model+' '+c.ms+' ms · '+(m.native?'补深度 ':'补点 ')+n.toLocaleString()
      } else if (current?.completionNotice) el('meshState').textContent+=' · '+current.completionNotice
    }
    draw()
  }
  layers.forEach(input=>input.onchange=updateLayers)
  if (data.fusion) el('fusion').onchange=()=>{
    if (el('fusion').checked) {
      document.querySelectorAll('[data-layer]').forEach(input=>input.checked=true)
      buttons.forEach(btn=>{
        selected[btn.dataset.camera]=true
        btn.setAttribute('aria-pressed','true')
      })
      el('cloud').checked=el('shared').checked=false
    }
    updateLayers()
  }
  buttons.forEach(btn=>btn.onclick=()=>{
    if (data.fusion) {
      el('fusion').checked=false
      el('surface').checked=true
    }
    const name=btn.dataset.camera
    selected[name]=!selected[name]
    btn.setAttribute('aria-pressed',String(selected[name]))
    updateLayers()
  })
  el('joints').innerHTML=Array.from({length:6},(_,i)=>
    '<div class="joint">J'+(i+1)+'<span class="track"><i></i></span><b>—</b></div>').join('')
  function cells(id,names,values,units) {
    el(id).innerHTML=names.map((n,i)=>'<div class="cell">'+n+'<b>'+
      (values?values[i].toFixed(1)+(units?.[i]||''):'—')+'</b></div>').join('')
  }
  function display(f) {
    current=f
    jog.frame=f
    jog.syncHeight()
    if (data.live) {
      const now=performance.now()
      updates++
      if (now-interval>=1000) {
        el('rate').textContent='三维更新 '+(1000*updates/(now-interval)).toFixed(1)+' Hz'
        updates=0
        interval=now
      }
    }
    if (data.corners.d455) {
      const rgbOnly=!!f.externalPreview
      const external=document.querySelector('[data-camera="d455"]')
      external.disabled=rgbOnly
      external.lastElementChild.textContent=rgbOnly?'D455 · 预览':'D455'
      el('cameraTitle').textContent=rgbOnly?'双路 RGB-D + 外部预览':f.views?.d455?'三路 RGB-D':'双路 RGB-D'
    }
    el('bias').textContent=f.views && f.headCorrected?'头部深度修正 413–709 mm':''
    const extra=cameras.reduce((n,k)=>n+(f.views?.[k]?.detail?.points||0),0)
    el('quality').textContent=f.views && f.buildMs!=null ? (f.backend==='fast'?'快速':f.backend)+' · '+f.buildMs+' ms'+
      (extra?' · 夹爪 +'+extra+' 点':''):'—'
    if (data.demo) {
      el('demoHeight').textContent=f.table.toFixed(1)+' mm'
      el('ball').textContent='['+f.sphere.join(', ')+'] mm'
    }
    if (data.fusion && !data.control) displayRegions(f.scene)
    if (!data.live) el('probe').hidden=true
    model.setFrame(f)
    buttons.forEach(btn=>{
      const view=f.views?.[btn.dataset.camera],img=btn.firstElementChild
      if (view) img.src='data:image/jpeg;base64,'+view.jpg
      else if (btn.dataset.camera==='d455' && f.externalPreview) img.src='data:image/jpeg;base64,'+f.externalPreview
      else img.removeAttribute('src')
    })
    cells('xyz',['X','Y','Z'],f.xyz)
    cells('external',['升降','腰部','偏航','俯仰'],f.axes,[' mm','°','°','°'])
    el('skew').textContent=f.views?.d455 ?
      '三路接收差'+(f.estimatedSkew?'约 ':' ')+f.threeSkew.toFixed(1)+' ms':
      f.views?(data.control?'头腰时差 ':'两路接收差 ')+f.skew.toFixed(1)+' ms':'无图像'
    if (data.corners.d455) {
      el('externalState').textContent=f.views?.d455 ?
        'D455 · '+f.views.d455.points.toLocaleString()+' 点 · '+f.externalMs+' ms':
        f.externalNotice || '等待同步图像'
      el('externalState').classList.toggle('off',!f.views?.d455)
    }
    el('error').textContent=f.error!=null?f.error.toFixed(2)+' mm':'工具或用户坐标系未确认'
    el('grip').textContent=f.opening!=null?f.opening+'% · '+(data.control?'指令估计，无回读':data.live?'手动估计':'历史命令'):'无开度反馈'
    el('table').textContent=f.table!=null?f.table.toFixed(1)+' mm':'—'
    f.joints.forEach((v,i)=>{
      const row=el('joints').children[i], bar=row.querySelector('i')
      const w=Math.min(50,Math.abs(v)/360*50)
      bar.style.left=(v<0?50-w:50)+'%'
      bar.style.width=w+'%'
      row.querySelector('b').textContent=v.toFixed(2)+'°'
    })
    el('info').textContent=f.notice||''
    if (data.live && !data.control) {
      const s=f.status
      const alert=s.emergency_stop||s.protective_stop||s.error_code||s.on_soft_limit
      status(alert?'只读 · 控制器告警':'设备反馈 · 只读',!!alert)
      el('source').textContent=[s.powered_on?'已上电':'未上电',s.enabled?'已使能':'未使能',
        '状态码 '+s.error_code,f.lag!=null?'图像与 SDK 请求相差约 '+f.lag+' ms':''].filter(Boolean).join('　')
    }
    updateLayers()
  }
  if (!data.live) {
    status(data.demo?'合成数据 · 离线演示':'录制回放 · 未连接设备')
    el('source').textContent=data.demo ?
      '切换两路图像，观察遮挡区域如何变化。点击点云读取坐标，播放三帧观察红球移动。示意夹爪仅用于拖动预览。' : data.session+'　快照按顺序等间隔展示。夹指位置按历史命令估计，低于 10% 时使用最近的观测。'
    const slider=el('timeline'),frames=data.frames
    slider.max=frames.length-1
    el('playback').hidden=frames.length<2
    function seek(i) {
      jog.cancel()
      slider.value=i
      el('number').textContent=(i+1)+' / '+frames.length
      display(frames[i])
    }
    let timer
    function pause() {
      clearInterval(timer)
      timer=null
      el('play').textContent='播放'
    }
    jog.pause=pause
    el('play').onclick=()=>{
      if (timer) return pause()
      if (+slider.value===frames.length-1) seek(0)
      el('play').textContent='暂停'
      timer=setInterval(()=>{
        seek(+slider.value+1)
        if (+slider.value===frames.length-1) pause()
      },1050)
    }
    slider.oninput=()=>{pause();seek(+slider.value)}
    seek(0)
    return
  }
  if (data.control) return connect(jog,display,buttons,cameraPanel(buttons,selected,updateLayers))
  status('只读 · 等待反馈',true)
  async function poll() {
    try {
      const headers=current?.fusion?.native ? {'X-Lumi-After':String(current.sample)} : {}
      const response=await fetch('/twin/lumi.json',{headers,cache:'no-store',signal:AbortSignal.timeout(1200)})
      if (response.status===204) return setTimeout(poll,0)
      if (!response.ok) throw Error('HTTP '+response.status)
      const frame=await response.json()
      if (frame.unavailable) throw Error(frame.unavailable)
      if (current && current.sample===frame.sample) return setTimeout(poll,35)
      if ((jog.delta || jog.turn) && (!frame.xyz || frame.xyz.some((v,i)=>Math.abs(v-current.xyz[i])>.5))) jog.cancel()
      display(frame)
    } catch (err) {
      jog.cancel()
      if (data.fusion) displayRegions(null)
      status('反馈中断 · 只读',true)
      el('info').textContent=err.message+(current?' · 已冻结上次数据':'')
      return setTimeout(poll,150)
    }
    setTimeout(poll,current?.fusion?.native ? 0 : 35)
  }
  poll()
}

if (typeof document!=='undefined') boot().catch(err=>{
  status('加载失败',true)
  el('info').textContent=err.message+' · 请使用支持 WebGL 的本机 Chrome'
  console.error(err)
})

// Preview stays local in replay and read-only modes. Only the dedicated control
// socket can exchange a checked delta for a one-use confirmation ticket.
export function gripper(data) {
  const confirm=el('confirm'),cancel=el('cancel'),stop=el('stop')
  const modes=Array.from(el('tools').children)
  const range=el('heightRange'),mm=el('heightMm')
  const rotation={roll:'横滚',pitch:'俯仰',yaw:'偏航'}
  const pivot=el('pivot'),ik=el('ikStatus'),tilt=el('allowTilt')
  const jaws={open:el('gripOpen'),close:el('gripClose')}
  const jawName={open:'张开',close:'闭合'}
  el('gripTools').hidden=!data.control
  tilt.onchange=()=>jog.cancel()
  function angles(turn) {
    for (const axis of Object.keys(rotation)) {
      const deg=turn?.axis===axis?turn.deg:0
      el(axis).value=String(deg)
      el(axis+'Value').textContent=(deg>0?'+':'')+deg+'°'
    }
  }
  let timer, ticket, phase='idle', start, request=0, remaining=null, resume=null
  function height(value,editing=false) {
    if (Math.abs(value)>=Number(range.max)) {
      const span=Math.max(2*Number(range.max),Math.abs(value)+100)
      range.min=String(-span)
      range.max=String(span)
    }
    range.value=String(value)
    if (!editing) mm.value=String(value)
  }
  const jog={
    axis:'view',ready:!data.control,monitor:false,delta:null,leg:null,turn:null,solved:null,frame:null,
    draw(){},pause(){},send(){},
    active(){return (this.axis!=='view' || !!this.grip) && !!this.frame?.xyz && (this.ready || this.monitor) && el('robot').checked},
    note(text){el('jogNote').textContent=text},
    syncHeight() {
      if (data.control) {
        for (const [name,button] of Object.entries(jaws)) {
          button.disabled=phase==='moving' || !(this.ready || this.monitor) || this.frame?.opening==null
          button.setAttribute('aria-pressed',String(this.grip===name))
        }
        el('gripEstimate').textContent=this.grip && phase==='moving'?'等待发送结果':
          this.frame?.opening==null?'等待画面':'估计 '+this.frame.opening+'% · 无回读'
      }
      el('tiltOption').hidden=!data.control || !['xy','z'].includes(this.axis)
      tilt.disabled=phase==='moving'
      el('rotationTools').hidden=this.axis!=='rotate'
      if (this.axis==='rotate') {
        const disabled=!this.active() || phase==='moving'
        for (const axis of Object.keys(rotation)) el(axis).disabled=disabled
        pivot.disabled=disabled || !this.frame?.wristCenter
      }
      const active=this.axis==='z'
      el('heightTools').hidden=!active
      if (!active) return
      range.disabled=mm.disabled=!this.active() || phase==='moving'
      const z=this.frame?.xyz?.[2]
      el('heightValue').textContent=Number.isFinite(z)?'法兰 Z '+(this.goalZ??(z+(this.delta?.[2]||0))).toFixed(1)+' mm':'等待反馈'
    },
    cancel(text='') {
      resume=null
      if (phase==='moving') return
      if (phase!=='idle' && !this.monitor) this.send('cancel')
      clearTimeout(timer)
      phase='idle'
      ticket=this.delta=this.leg=this.turn=this.solved=this.grip=this.fingers=remaining=null
      angles(null)
      this.padPath=this.goalZ=null
      el('routeInfo').textContent=''
      ik.textContent=''
      ik.dataset.state=''
      el('waypoint').textContent=''
      height(0)
      this.syncHeight()
      confirm.hidden=cancel.hidden=true
      el('target').hidden=true
      this.note(text || (this.axis==='view' ? '选择平移拖动夹爪，或用升降滑条调高度' :
        this.axis==='z'?'拖动滑条或输入位移，正值向上，负值向下。到端点松手可扩展量程。':'按住橙色圆点或夹爪拖动，松手预览'))
      this.draw()
    },
    begin(grip=null) {
      if (phase==='moving' || !(this.ready || this.monitor) || !this.frame?.xyz || (!grip && !this.active())) return false
      this.pause()
      this.cancel()
      this.grip=grip
      start=this.frame.xyz
      phase='dragging'
      if (!this.monitor) this.send('begin')
      return true
    },
    target(xyz) {
      if (this.turn) {
        const {axis,deg,pivot}=this.turn
        el('delta').textContent=(pivot==='pad'?'绕指垫中心':'绕腕心')+' · '+rotation[axis]+' '+(deg>0?'+':'')+deg+'°'
      } else {
        const [x,y,z]=this.delta
        el('delta').textContent='ΔX '+x+'　ΔY '+y+'　ΔZ '+z+' mm'
      }
      el('goal').textContent=xyz?'目标法兰  ['+xyz.map(n=>n.toFixed(1)).join(', ')+'] mm':''
      el('target').hidden=false
    },
    move(delta) {
      if (phase!=='dragging') return
      if (!delta || delta.length!==3 || !delta.every(Number.isSafeInteger)) {
        this.delta=null
        el('target').hidden=true
        this.note('位移无效，请换个视角或输入整数毫米')
      } else {
        this.delta=delta
        this.target(start.map((v,i)=>v+delta[i]))
        this.syncHeight()
        this.note(data.control && tilt.checked?'预览中 · 优先保持指垫目标位置':'预览中 · 保持姿态和夹爪开度')
      }
      this.draw()
    },
    release(delta) {
      if (phase!=='dragging') return
      this.move(delta)
      if (!this.delta || !delta.some(Boolean)) return this.cancel('未选中有效位移，请重新拖动')
      if (this.axis==='z') height(delta[2])
      this.solve({delta,allowTilt:tilt.checked})
    },
    solve(fields) {
      phase='preview'
      cancel.hidden=false
      if (!data.control) return this.note('仅预览 · 不会发送控制指令')
      this.note(this.grip?'正在检查 F100 开合条件…':'正在求末端解并检查可行路线…')
      this.send(this.monitor?'rehearse':'prepare',{...fields,request:++request})
    },
    offer(m,label,note) {
      this.draw()
      if (this.monitor || !this.ready || !m.ticket) {
        this.note('未使能 · 仅预览。使能后请重新选择。')
        return
      }
      ticket=m.ticket
      confirm.textContent=label
      confirm.hidden=false
      this.note(note+' · 8 秒内有效')
      timer=setTimeout(()=>this.cancel('预览已过期，请重新选择'),7800)
    },
    prepared(m) {
      if (phase!=='preview' || !this.active() || m.rev!==this.rev || m.request!==request) return
      if (this.grip) {
        if (m.grip!==this.grip || m.opening!==(this.grip==='open'?100:0) || !m.fingers) return
        this.fingers=m.fingers
        const name=jawName[this.grip]
        el('delta').textContent='F100 '+name+' · 目标 '+m.opening+'%'
        el('goal').textContent='仅夹指动作，机械臂保持原位'
        el('target').hidden=false
        el('routeInfo').textContent='青色为估计目标，发出后无法撤回。请看实拍确认结果。'
        return this.offer(m,'确认'+name+'夹爪',this.grip==='open'?
          '确认释放区域可放置物体，手已离开':'确认手已离开夹指范围')
      }
      if (this.turn) {
        if (!m.turn || ['axis','deg','pivot'].some(k=>this.turn[k]!==m.turn[k])) return
      } else if (!m.delta || !this.delta || !m.delta.every((v,i)=>v===this.delta[i])) return
      if (!m.ik || !m.ik.samples || m.ik.joints?.length!==6 || !m.ik.joints.every(Number.isFinite))
        return this.cancel('未收到完整逆解，已取消')
      this.target(m.xyz)
      this.goalZ=m.xyz[2]
      this.syncHeight()
      this.leg=m.leg
      this.solved=m.solvedLinks
      this.padPath=m.padPath
      if (m.adjustment) {
        const change=m.adjustment.map((v,i)=>['横滚','俯仰','偏航'][i]+(v>0?'+':'')+v+'°').join('  ')
        el('routeInfo').textContent='保持指垫目标 · '+change
      } else if (m.method==='关节绕行') el('routeInfo').textContent='已改用弯曲路线，请检查橙色轨迹'
      ik.textContent=(m.method||'直达')+' · SDK 逆解通过 · '+m.ik.samples+' 个路径点 · '+m.ik.ms+' ms'
      ik.title='终点关节角 '+m.ik.joints.map((q,i)=>'J'+(i+1)+' '+q+'°').join('  ')
      const multiple=m.segments>1
      if (multiple) {
        remaining={xyz:m.requestedXYZ||m.xyz,waypoint:m.waypoint,axis:this.axis}
        el('waypoint').textContent='本段法兰  ['+m.waypoint.map(n=>n.toFixed(1)).join(', ')+'] mm'
      }
      const label=multiple?'仅确认本段 · '+Math.hypot(...m.leg).toFixed(1)+' mm':m.adjustment?'确认微调并移动':m.method==='关节绕行'?'确认绕行':this.turn?'确认旋转 '+this.turn.deg+'°':'确认移动机械臂'
      this.offer(m,label,(multiple?'共 '+m.segments+' 段，橙点为本段终点。每段需确认。':'')+'核对路径无人且无障碍')
    },
    rejected(m) {
      if (phase!=='preview' || m.request!==request) return
      ticket=null
      confirm.hidden=true
      ik.dataset.state='error'
      ik.textContent=this.grip?'夹爪检查未通过 · 不执行':'路径未通过 · 不执行'
      el('target').hidden=false
      this.note(m.error)
    },
    result(text,reply) {
      if (this.grip && reply?.completed) text+=' · 无开度或夹持反馈，请看实拍核实'
      const next=phase==='moving' && reply?.completed && remaining
      phase='idle'
      this.cancel(text)
      if (next) resume={...next,rev:reply.rev}
    },
    feedback() {
      this.syncHeight()
      if (!resume || !this.ready) return
      const next=resume
      resume=null
      if (next.rev!==this.rev || next.axis!==this.axis || !this.active()) return
      const pos=this.frame.xyz
      if (Math.hypot(...pos.map((x,i)=>x-next.waypoint[i]))>2)
        return this.cancel('本段到位偏差过大，请复核后重新拖动')
      const delta=next.xyz.map((x,i)=>(i===2)===(this.axis==='z')?Math.round(x-pos[i]):0)
      // A fresh preview has no authority to execute. A new ticket and a
      // separate click are required even if the previous move succeeded.
      if (delta.some(Boolean) && this.begin()) this.release(delta)
    }
  }
  pivot.onchange=()=>jog.cancel()
  for (const axis of Object.keys(rotation)) {
    const input=el(axis)
    input.oninput=()=>{
      if (jog.axis!=='rotate') return
      const deg=Number(input.value)
      if ((phase!=='dragging' || jog.turn?.axis!==axis) && !jog.begin()) return
      jog.turn={axis,deg,pivot:pivot.value}
      angles(jog.turn)
      jog.target(null)
      jog.note('旋转预览 · 夹爪开度保持不变')
      jog.draw()
    }
    input.onchange=()=>{
      if (phase!=='dragging' || jog.turn?.axis!==axis) return
      if (!jog.turn.deg) return jog.cancel()
      jog.solve({turn:jog.turn})
    }
    input.onpointercancel=()=>jog.cancel()
  }
  for (const input of [range,mm]) {
    input.oninput=()=>{
      if (jog.axis!=='z') return
      const raw=input.value
      if (phase!=='dragging' && !jog.begin()) return
      input.value=raw
      const value=raw===''?NaN:Number(raw)
      if (!Number.isSafeInteger(value)) return jog.move(null)
      if (input===mm) height(value,true)
      else mm.value=raw
      jog.move([0,0,value])
    }
    input.onchange=()=>{if (phase==='dragging') jog.release(jog.delta)}
    input.onpointercancel=()=>jog.cancel()
  }
  modes.forEach(btn=>btn.onclick=()=>{
    if (phase==='moving') return
    jog.axis=btn.dataset.axis
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    jog.pause()
    jog.cancel()
    if (jog.axis!=='view') {
      if (!el('robot').checked) el('robot').click()
      jog.zoom()
      if (!jog.active()) jog.note('等待已确认的法兰位姿和可用画面')
    }
  })
  el('robot').addEventListener('change',()=>jog.cancel())
  cancel.onclick=()=>jog.cancel()
  if (data.control) {
    for (const [name,button] of Object.entries(jaws)) button.onclick=()=>{
      if (button.disabled) return
      if (!el('robot').checked) el('robot').click()
      if (!jog.begin(name)) return
      jog.syncHeight()
      el('delta').textContent='F100 '+jawName[name]
      el('goal').textContent=''
      jog.solve({grip:name})
    }
    el('authority').textContent='实体机械臂 · 20 mm/s'
    stop.hidden=false
    confirm.onclick=()=>{
      if (!ticket || phase!=='preview' || !jog.ready || document.hidden) return
      clearTimeout(timer)
      confirm.hidden=cancel.hidden=true
      phase='moving'
      jog.ready=false
      jog.syncHeight()
      jog.note(jog.grip?'已确认 · 请观察夹指，等待发送结果':'已确认 · 等待控制器检查及回读')
      jog.send('confirm',{ticket})
      ticket=null
    }
    stop.onclick=()=>{
      jog.send('stop')
      jog.ready=false
      jog.result('已请求停止 · 请核实设备状态，必要时使用实体急停')
    }
  }
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape') data.control ? stop.click() : jog.cancel()
  })
  return jog
}

// The side stream is visual only. Its availability and image decode never
// determine whether the calibrated pair has been acknowledged.
function cameraPanel(buttons,selected,updateLayers) {
  document.body.classList.add('control')
  document.title='Lumi · 机械臂控制与三路实拍'
  const row=document.querySelector('.cameras')
  const side=buttons[0].cloneNode(true)
  side.dataset.camera='d455'
  side.firstElementChild.alt='外部 D455 彩色画面'
  row.append(side)
  const choices=[...buttons,side]
  const names={head:'头部',waist:'腰部',d455:'外部 D455'}
  const zoom=el('cameraZoom'),large=zoom.querySelector('img')
  let main=side
  el('cameraTitle').textContent='三路实拍'
  el('cameraHint').textContent='点小图切换主画面，点主画面放大'
  el('cameraLayers').hidden=el('zoomFeed').hidden=el('divider').hidden=false
  el('cameraLayers').querySelectorAll('[data-layer]').forEach(input=>{
    input.onchange=()=>{
      el('fusion').checked=false
      el('surface').checked=true
      selected[input.dataset.layer]=input.checked
      updateLayers()
    }
  })
  function mirror(){
    if (zoom.hidden) return
    const src=main.firstElementChild.getAttribute('src')
    if (src) large.src=src
    else large.removeAttribute('src')
    el('zoomName').textContent=names[main.dataset.camera]+(src?' · 实拍':' · 等待画面')
  }
  function enlarge(show) {
    zoom.hidden=!show
    el('zoomFeed').textContent=show?'返回三维':'放大画面'
    if (show) {
      mirror()
      if (innerWidth<=820) zoom.scrollIntoView({block:'center'})
    } else large.removeAttribute('src')
  }
  function choose(btn) {
    main=btn
    choices.forEach(b=>{
      b.toggleAttribute('data-main',b===btn)
      b.setAttribute('aria-pressed',String(b===btn))
      b.title=names[b.dataset.camera]+(b===btn?' · 切换放大':' · 设为主画面')
    })
    mirror()
  }
  for (const b of choices) {
    b.lastElementChild.textContent=names[b.dataset.camera]
    b.onclick=()=>b===main ? enlarge(zoom.hidden) : choose(b)
  }
  choose(main)
  el('zoomFeed').onclick=()=>enlarge(zoom.hidden)
  el('closeZoom').onclick=large.onclick=()=>enlarge(false)
  el('tools').addEventListener('click',()=>enlarge(false))
  const divider=el('divider'),root=document.querySelector('main')
  const width=()=>Math.round(document.querySelector('aside').getBoundingClientRect().width)
  function size(px) {
    if (px==null) root.style.removeProperty('--rail')
    else root.style.setProperty('--rail',Math.round(px)+'px')
    divider.setAttribute('aria-valuetext',width()+' 像素')
  }
  divider.onpointerdown=e=>{if(e.button===0)divider.setPointerCapture(e.pointerId)}
  divider.onpointermove=e=>{
    if(divider.hasPointerCapture(e.pointerId))size(root.getBoundingClientRect().right-e.clientX)
  }
  divider.ondblclick=()=>size(null)
  divider.onkeydown=e=>{
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault()
      size(width()+(e.key==='ArrowLeft'?24:-24))
    }
    if (e.key==='Home') size(null)
  }
  function update(jpg,note) {
    const img=side.firstElementChild
    if (jpg) img.src='data:image/jpeg;base64,'+jpg
    else img.removeAttribute('src')
    side.lastElementChild.textContent=jpg?names.d455:'D455 · 等待画面'
    el('sideStatus').textContent=jpg?'D455 · 彩色预览':note || '等待 D455'
    el('sideStatus').classList.toggle('off',!jpg)
    el('cameraTitle').textContent=jpg?'三路实拍':'双路实拍'
    mirror()
  }
  function clear(){
    for (const btn of buttons) btn.firstElementChild.removeAttribute('src')
    update(null,'画面暂停')
  }
  return {update,clear}
}

function connect(jog,display,buttons,panel) {
  const token=location.hash.slice(1)
  history.replaceState(null,'',location.pathname)
  status('等待相机画面',true)
  el('source').textContent='现场监护 · 逐段确认 · 无全臂动态避障。运动中三维姿态冻结，请观察实时画面。Esc 请求停止，紧急情况使用实体急停。'
  const ws=new WebSocket('ws://'+location.host+'/video')
  let last=performance.now(), visible=!document.hidden && document.hasFocus()
  jog.send=(type,fields={})=>{
    if (ws.readyState!==WebSocket.OPEN) return
    ws.send(JSON.stringify({type,seq:jog.seq,rev:jog.rev,...fields}))
  }
  ws.onopen=()=>{
    jog.send('hello',{token})
    if (!visible) jog.send('visible',{value:false})
  }
  function focus() {
    const active=!document.hidden && document.hasFocus()
    if (active===visible) return
    visible=active
    if (!visible) panel.clear()
    jog.ready=jog.monitor=false
    jog.cancel()
    jog.send('visible',{value:visible})
  }
  window.addEventListener('blur',focus)
  window.addEventListener('focus',focus)
  document.addEventListener('visibilitychange',focus)
  window.addEventListener('pagehide',()=>ws.close())
  const watchdog=setInterval(()=>{
    if (visible && performance.now()-last>1200) {
      jog.ready=jog.monitor=false
      panel.clear()
      jog.cancel('等待新画面 · 拖动暂不可用')
      status('反馈中断 · 已冻结',true)
    }
  },300)
  ws.onclose=()=>{
    panel.clear()
    clearInterval(watchdog)
    jog.ready=jog.monitor=false
    jog.result('连接已断开 · 请核实设备状态，重新启动控制会话')
    status('控制断开 · 已冻结',true)
  }
  ws.onmessage=async e=>{
    try {
      const m=JSON.parse(e.data)
      if (m.error && m.request!=null) return jog.rejected(m)
      if (m.error || m.result) return jog.result(m.error || m.result,m)
      if (m.type==='prepared') return jog.prepared(m)
      if (m.type!=='frame' || !visible) return
      const moved=(jog.delta || jog.turn || jog.grip) && m.frame && jog.frame && (
        m.frame.opening!==jog.frame.opening ||
        Math.hypot(...m.frame.xyz.map((x,i)=>x-jog.frame.xyz[i]))>.5 ||
        m.frame.joints.some((x,i)=>Math.abs(x-jog.frame.joints[i])>.057))
      if (moved) jog.cancel('实测起点变化，请重新拖动')
      const monitor=!!(m.monitor && m.frame && !m.stopped && !m.busy)
      if ((!m.ready && !monitor) || monitor!==jog.monitor || m.rev!==jog.rev) {
        jog.ready=false
        jog.cancel()
      }
      if (!m.frame) el('rate').textContent='三维冻结'
      if (m.frame) display(m.frame)
      else buttons.forEach(btn=>{
        const jpg=m.images?.[btn.dataset.camera],img=btn.firstElementChild
        if (jpg) img.src='data:image/jpeg;base64,'+jpg
        else img.removeAttribute('src')
      })
      panel.update(m.side,m.sideNote)
      if (m.frame || m.images) await Promise.all(Array.from(buttons,b=>b.firstElementChild.decode()))
      await new Promise(requestAnimationFrame)
      if (!visible || ws.readyState!==WebSocket.OPEN) return
      const wasReady=jog.ready
      jog.monitor=monitor
      el('authority').textContent=monitor?'未使能 · 仅预览':'实体机械臂 · 20 mm/s'
      jog.seq=m.seq
      jog.rev=m.rev
      jog.ready=!!(m.ready && m.frame && !m.stopped && !m.busy)
      last=performance.now()
      status(m.stopped?'控制已停止':m.busy?'执行中 · 三维冻结':jog.ready?'机械臂控制 · 需确认':monitor?'未使能 · 仅预览':'控制暂不可用',true)
      el('info').textContent=m.stopped||m.reason||(m.busy?'请观察实时画面，等待执行回读':m.frame?.notice||'')
      jog.send('ack')
      jog.feedback()
      if ((monitor || jog.ready!==wasReady) && jog.axis!=='view') jog.draw()
    } catch (err) {
      if (!visible || ws.readyState!==WebSocket.OPEN) return
      el('info').textContent='画面无法确认 · '+err.message
      jog.send('stop')
      ws.close()
    }
  }
}

function displayRegions(scene) {
  const list=el('regions')
  const state={new:'新出现',moving:'移动中',settling:'待确认',stationary:'位置稳定',uncertain:'证据不足'}
  list.replaceChildren()
  const targets=scene?.regions.filter(r=>r.state!=='near_tool' && r.views.length>=2) || []
  el('trackCount').textContent=scene ? targets.length+' 个多视角区域' : '无新鲜数据'
  for (const obj of targets) {
    const row=document.createElement('div'), title=document.createElement('span')
    row.dataset.track=obj.id
    row.dataset.state=obj.state
    const label=obj.labels?.join(' / ') || '未分类'
    title.textContent='#'+obj.id+' '+label+' · '+state[obj.state]
    const pos=document.createElement('output')
    pos.textContent='['+obj.center_mm.map(Math.round).join(', ')+']'
    row.append(title,pos)
    list.appendChild(row)
  }
  const semantics=scene?.semantics
  el('semantics').textContent=semantics ? semantics.model+' · '+semantics.inference_ms+' ms' : '三维几何观测'
  el('uncertain').textContent=scene ?
    '区域中心 · SDK 基座 mm　单路或近工具区域 '+(scene.regions.length-targets.length)+
    '　暂时丢失 '+scene.lost_ids.length+'　邻近物体可能合并，遮挡区域未知。' :
    '等待新观测，不能判断遮挡区是否有物体。'
}
