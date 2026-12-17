const el = id => document.getElementById(id)
const cameras = ['head','waist']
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

export async function world(T, data) {
  T.ColorManagement.enabled=true
  const scene = new T.Scene(), robot = new T.Group(), sdk = new T.Group()
  const frusta = new T.Group(), boxes = new T.Group(), axes = new T.AxesHelper(.18)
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
  scene.add(grid)
  if (!data.demo) for (let i=0;i<12;i++) {
    const shade=new T.Mesh(new T.CircleGeometry(.25+i*.014,64),
      new T.MeshBasicMaterial({color:0x03121f,transparent:true,opacity:.065,depthWrite:false}))
    shade.position.set(-.05,0,.002)
    scene.add(shade)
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
      new T.LineBasicMaterial({color:i?0xffba68:0x56ebcf}))
    frusta.add(frustum)
    sdk.add(cloud,surface)
    views[name]={cloud,surface,frustum}
  }
  const boxEdge = new T.EdgesGeometry(new T.BoxGeometry(1,1,1))
  const boxMat = new T.LineBasicMaterial({color:0xffbe65})
  let frame
  function setFrame(f) {
    frame=f
    robot.visible=sdk.visible=true
    for (const [name,values] of Object.entries(f.links)) matrix(links[name],values)
    matrix(sdk,f.sdk)
    if (data.demo) for (let i=0;i<3;i++) matrix(links['gripper_demo'+i],f.links.link_at)
    for (const [name,link] of Object.entries(links)) {
      if (/^gripper_(left|right)/.test(name)) link.visible=f.opening!=null
    }
    marker.visible=false
    shared.geometry.dispose()
    const mutual=f.overlap ? new Float32Array(bytes(f.overlap.xyz).buffer) : new Float32Array()
    shared.geometry=geometry(new T.BufferGeometry(),'position',mutual)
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
    axes.visible=layers.axes
    shared.visible=layers.shared && !!frame?.overlap?.count && cameras.every(n=>selected[n])
    boxes.visible=layers.boxes && !!frame?.views && cameras.every(n=>selected[n])
    frusta.visible=layers.frusta && !!frame?.views
    for (const name of cameras) {
      const {cloud,surface,frustum}=views[name]
      const active=selected[name] && !!frame?.views?.[name]
      cloud.visible=active && layers.cloud
      surface.visible=active && layers.surface
      frustum.visible=active
    }
  }
  function pick(ray) {
    const sources=cameras.map(n=>views[n].cloud).filter(o=>o.visible)
    ray.params.Points.threshold=shared.visible ? .008 : .005
    let hit=shared.visible && ray.intersectObject(shared,false)[0]
    if (!hit) {
      ray.params.Points.threshold=.003
      hit=ray.intersectObjects(sources,false)[0]
    }
    marker.visible=!!hit
    if (!hit) return null
    marker.position.fromBufferAttribute(hit.object.geometry.attributes.position,hit.index)
    return {xyz:marker.position.toArray().map(v=>(v*1000).toFixed(1)),shared:hit.object===shared}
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
    new T.MeshBasicMaterial({color:0xffb64a,depthTest:false}))
  handle.renderOrder=14
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffb64a,depthTest:false}))
  line.renderOrder=13
  scene.add(ghost,handle,line)
  const center=()=>{
    if (!frame?.pads) return tip()
    const [a,b]=frame.pads
    return new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.0005).applyMatrix4(links.link_at.matrix)
  }
  function preview(on,delta=null) {
    handle.visible=on && robot.visible
    ghost.visible=line.visible=handle.visible && !!delta
    if (!handle.visible) return
    handle.position.copy(center())
    if (!delta) return
    ghost.position.set(...delta).multiplyScalar(.001).applyMatrix3(new T.Matrix3().setFromMatrix4(sdk.matrix))
    ghost.children.forEach((m,i)=>{
      m.visible=grip[i].visible
      m.matrix.copy(grip[i].matrix)
      m.matrixAutoUpdate=false
      m.matrixWorldNeedsUpdate=true
    })
    line.geometry.dispose()
    line.geometry=new T.BufferGeometry().setFromPoints([center(),handle.position.add(ghost.position)])
  }
  function hit(ray) {
    if (!handle.visible) return false
    return ray.ray.distanceToPoint(handle.position)<.014 ||
      ray.intersectObjects(grip.filter(m=>m.visible),false).length>0
  }
  preview(false)
  return {scene,setFrame,show,pick,tip,preview,center,hit,demo:data.demo}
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

function viewport(T, model, jog) {
  const canvas=el('scene')
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.outputEncoding=T.sRGBEncoding
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
  const camera=new T.PerspectiveCamera(36,1,.01,15)
  camera.up.set(0,0,1)
  const focus = new T.Vector3()
  let yaw,pitch,distance,follow=false
  function draw() {
    model.preview(jog.active(),jog.delta)
    if (follow) focus.copy(jog.active()?model.center():model.tip())
    const scale=Math.min(1,camera.aspect/.88)
    const r=distance/scale
    camera.position.set(r*Math.cos(yaw)*Math.cos(pitch),r*Math.sin(yaw)*Math.cos(pitch),r*Math.sin(pitch)).add(focus)
    camera.lookAt(focus)
    renderer.render(model.scene,camera)
  }
  function preset(i) {
    if (drag?.plane) return
    follow=i===4
    const demoPresets=[[.5,0,.043,-.92,.76,1.22],[.5,0,.11,-.95,.61,.87],
      [.5,0,.10,-Math.PI/2,1.569,1],[.5,0,.12,-Math.PI/2,.11,1],[0,0,0,-.7,.28,.56]]
    const [x,y,z,a,b,d]=model.demo ? demoPresets[i] : [[.19,0,.77,-1.03,.33,3.0],[.4,-.06,.89,-.82,.66,1.88],
      [.35,0,.78,-Math.PI/2,1.569,2.25],[.19,0,.77,-Math.PI/2,.04,2.95],[0,0,0,-.7,.28,.58]][i]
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
    if (jog.active() && !pan && e.button===0 && model.hit(pointer(e))) {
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
    if (drag.pan) {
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
    if (picked) el('probe').textContent=(picked.shared?'共视融合':'单路采样')+
      ' · 点击时 SDK 坐标 ['+picked.xyz.join(', ')+'] mm'
    draw()
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    if (drag?.plane) return
    distance=Math.max(.3,Math.min(6,distance*Math.exp(.001*e.deltaY)))
    draw()
  }
  new ResizeObserver(()=>{
    camera.aspect=canvas.clientWidth/canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    draw()
  }).observe(canvas)
  preset(0)
  jog.draw=draw
  jog.zoom=()=>preset(4)
  return draw
}

function status(text,off=false) {
  el('mode').textContent=text
  el('mode').classList.toggle('off',off)
}

async function boot() {
  const data=JSON.parse(el('data').textContent)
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
  const model=await world(T,data)
  const jog=gripper(data)
  const draw=viewport(T,model,jog)
  const selected={head:true,waist:true}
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
    const common=current?.overlap
    el('agreement').textContent=common?.count && selected.head && selected.waist ?
      common.count+' 点 / '+common.medianGap.toFixed(1)+' mm':'—'
    el('shared').disabled=!(common?.count && selected.head && selected.waist)
    draw()
  }
  layers.forEach(input=>input.onchange=updateLayers)
  buttons.forEach(btn=>btn.onclick=()=>{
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
    if (data.live) {
      const now=performance.now()
      updates++
      if (now-interval>=1000) {
        el('rate').textContent='三维更新 '+(1000*updates/(now-interval)).toFixed(1)+' Hz'
        updates=0
        interval=now
      }
    }
    el('bias').textContent=f.views && f.headCorrected?'头部深度修正 413–709 mm':''
    const extra=cameras.reduce((n,k)=>n+(f.views?.[k]?.detail?.points||0),0)
    el('quality').textContent=f.views && f.buildMs!=null ? (f.backend==='fast'?'快速':f.backend)+' · '+f.buildMs+' ms'+
      (extra?' · 夹爪 +'+extra+' 点':''):'—'
    if (data.demo) {
      el('demoHeight').textContent=f.table.toFixed(1)+' mm'
      el('ball').textContent='['+f.sphere.join(', ')+'] mm'
    }
    if (!data.live) el('probe').hidden=true
    model.setFrame(f)
    buttons.forEach(btn=>{
      const view=f.views?.[btn.dataset.camera],img=btn.firstElementChild
      if (view) img.src='data:image/jpeg;base64,'+view.jpg
      else img.removeAttribute('src')
    })
    cells('xyz',['X','Y','Z'],f.xyz)
    cells('external',['升降','腰部','偏航','俯仰'],f.axes,[' mm','°','°','°'])
    el('skew').textContent=f.views?'两路接收差 '+f.skew.toFixed(1)+' ms':'无图像'
    el('error').textContent=f.error!=null?f.error.toFixed(2)+' mm':'工具或用户坐标系未确认'
    el('grip').textContent=f.opening!=null?f.opening+'% · '+(data.live?'手动估计':'历史命令'):'无开度反馈'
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
      status(alert?'只读 · 控制器告警':'真机反馈 · 只读',!!alert)
      el('source').textContent=[s.powered_on?'已上电':'未上电',s.enabled?'已使能':'未使能',
        '状态码 '+s.error_code,f.lag!=null?'图像与 SDK 请求相差约 '+f.lag+' ms':''].filter(Boolean).join('　')
    }
    updateLayers()
  }
  if (!data.live) {
    status(data.demo?'合成数据 · 离线演示':'录制回放 · 未连接真机')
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
  if (data.control) return connect(jog,display,buttons)
  status('只读 · 等待反馈',true)
  async function poll() {
    try {
      const response=await fetch('/twin/lumi.json',{cache:'no-store',signal:AbortSignal.timeout(1200)})
      if (!response.ok) throw Error('HTTP '+response.status)
      const frame=await response.json()
      if (frame.unavailable) throw Error(frame.unavailable)
      if (current && current.sample===frame.sample) return setTimeout(poll,35)
      if (jog.delta && (!frame.xyz || frame.xyz.some((v,i)=>Math.abs(v-current.xyz[i])>.5))) jog.cancel()
      display(frame)
    } catch (err) {
      jog.cancel()
      status('反馈中断 · 只读',true)
      el('info').textContent=err.message+(current?' · 已冻结上次数据':'')
    }
    setTimeout(poll,35)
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
  let timer, ticket, phase='idle', start
  const jog={
    axis:'view',ready:!data.control,delta:null,frame:null,
    draw(){},pause(){},send(){},
    active(){return this.axis!=='view' && !!this.frame?.xyz && this.ready && el('robot').checked},
    note(text){el('jogNote').textContent=text},
    cancel(text='') {
      if (phase==='moving') return
      if (phase!=='idle') this.send('cancel')
      clearTimeout(timer)
      phase='idle'
      ticket=this.delta=null
      confirm.hidden=cancel.hidden=true
      el('target').hidden=true
      this.note(text || (this.axis==='view' ? '选择平移或升降，查看夹爪近景' : '按住橙色圆点或夹爪拖动，松手预览'))
      this.draw()
    },
    begin() {
      if (phase==='moving' || !this.active()) return false
      this.pause()
      this.cancel()
      start=this.frame.xyz
      phase='dragging'
      this.send('begin')
      return true
    },
    target(xyz) {
      const [x,y,z]=this.delta
      el('delta').textContent='ΔX '+x+'　ΔY '+y+'　ΔZ '+z+' mm'
      el('goal').textContent='目标法兰  ['+xyz.map(n=>n.toFixed(1)).join(', ')+'] mm'
      el('target').hidden=false
    },
    move(delta) {
      if (phase!=='dragging') return
      if (!delta || Math.hypot(...delta)>30) {
        this.delta=null
        el('target').hidden=true
        this.note('超出单次 30 mm 限制，请往回拖')
      } else {
        this.delta=delta
        this.target(start.map((v,i)=>v+delta[i]))
        this.note('预览中 · 保持姿态和夹爪开度')
      }
      this.draw()
    },
    release(delta) {
      if (phase!=='dragging') return
      this.move(delta)
      if (!this.delta || !delta.some(Boolean)) return this.cancel('未选中有效位移，请重新拖动')
      phase='preview'
      cancel.hidden=false
      this.note(data.control?'正在检查工作区和桌面间隙':'仅预览 · 不会向真机发送动作')
      this.send('prepare',{delta})
    },
    prepared(m) {
      if (phase!=='preview' || !this.ready || m.rev!==this.rev ||
          !m.delta.every((v,i)=>v===this.delta[i])) return
      ticket=m.ticket
      this.target(m.xyz)
      confirm.hidden=false
      this.note('核对目标，确认路径无人且无障碍 · 8 秒内有效')
      timer=setTimeout(()=>this.cancel('预览已过期，请重新拖动'),7800)
    },
    result(text) {
      phase='idle'
      this.cancel(text)
    }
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
    el('authority').textContent='真机 · 20 mm/s'
    stop.hidden=false
    confirm.onclick=()=>{
      if (!ticket || phase!=='preview' || !jog.ready || document.hidden) return
      clearTimeout(timer)
      confirm.hidden=cancel.hidden=true
      phase='moving'
      jog.ready=false
      jog.note('已确认 · 等待控制器检查及回读')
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

function connect(jog,display,buttons) {
  const token=location.hash.slice(1)
  history.replaceState(null,'',location.pathname)
  status('真机 · 等待双路图像',true)
  el('source').textContent='现场监护 · 单步 ≤ 30 mm · 无全臂动态避障。运动中三维姿态冻结，请观察双路实拍。Esc 请求停止，紧急情况使用实体急停。'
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
    jog.ready=false
    jog.cancel()
    jog.send('visible',{value:visible})
  }
  window.addEventListener('blur',focus)
  window.addEventListener('focus',focus)
  document.addEventListener('visibilitychange',focus)
  window.addEventListener('pagehide',()=>ws.close())
  const watchdog=setInterval(()=>{
    if (visible && performance.now()-last>1200) {
      jog.ready=false
      jog.cancel('等待新画面 · 拖动暂不可用')
      status('反馈中断 · 已冻结',true)
    }
  },300)
  ws.onclose=()=>{
    clearInterval(watchdog)
    jog.ready=false
    jog.result('连接已断开 · 请核实真机状态，重新启动控制会话')
    status('控制断开 · 已冻结',true)
  }
  ws.onmessage=async e=>{
    try {
      const m=JSON.parse(e.data)
      if (m.error || m.result) return jog.result(m.error || m.result)
      if (m.type==='prepared') return jog.prepared(m)
      if (m.type!=='frame' || !visible) return
      const moved=jog.delta && m.frame && jog.frame && (
        Math.hypot(...m.frame.xyz.map((x,i)=>x-jog.frame.xyz[i]))>.5 ||
        m.frame.joints.some((x,i)=>Math.abs(x-jog.frame.joints[i])>.057))
      if (moved) jog.cancel('实测起点变化，请重新拖动')
      if (!m.ready || m.rev!==jog.rev) {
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
      if (m.frame || m.images) await Promise.all(Array.from(buttons,b=>b.firstElementChild.decode()))
      await new Promise(requestAnimationFrame)
      if (!visible || ws.readyState!==WebSocket.OPEN) return
      const wasReady=jog.ready
      jog.seq=m.seq
      jog.rev=m.rev
      jog.ready=!!(m.ready && m.frame && !m.stopped && !m.busy)
      last=performance.now()
      status(m.stopped?'真机 · 已停止':m.busy?'执行中 · 三维冻结':jog.ready?'真机 · 需确认':'真机 · 暂不可用',true)
      el('info').textContent=m.stopped||m.reason||(m.busy?'请观察双路实拍，等待执行回读':m.frame?.notice||'')
      jog.send('ack')
      if (jog.ready!==wasReady && jog.axis!=='view') jog.draw()
    } catch (err) {
      el('info').textContent='画面无法确认 · '+err.message
      jog.send('stop')
      ws.close()
    }
  }
}
