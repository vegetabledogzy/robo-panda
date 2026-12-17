import {view} from '../workshop/view.mjs'
import {station} from '../workshop/station.mjs'

export function simulation({mj,modelSource}, objects=[]) {
  // A snapshot is a new model. Never overwrite live free-joint poses with camera data.
  const xml=objects.map(({center,dimensions},i)=>{
    const half=dimensions.map(x=>x/2)
    return '<body name="block'+i+'" pos="'+center.join(' ')+'"><freejoint/>'+
      '<geom type="box" size="'+half.join(' ')+'" mass=".08" friction="1 .005 .0001"/></body>'
  }).join('')
  return station(mj,modelSource.replace('_SCENE_',xml),'twin','lab',
    i=>[.07,i?.25:-.25,.18],
    ({s,body})=>{
      s.blocks=objects.map((_,i)=>body('block'+i))
      return {all:s.blocks,observe:()=>null,idle:()=>({stops:0}),judge(){}}
    },.12)
}

export function viewport(T, canvas, state, tags) {
  let altitude=.69, yaw=-.19, zoom=1, selected=0, current
  let cloud, surface, marker, camera
  const boxes=[]
  const visual=view(T,canvas,state,({scene,cam,box,mat})=>{
    camera=cam
    scene.background=new T.Color('#294349').convertSRGBToLinear()
    const grid=new T.GridHelper(.9,18,0x9abab9,0x9abab9)
    grid.rotation.x=Math.PI/2
    grid.position.set(.04,0,.004)
    grid.material.transparent=true
    grid.material.opacity=.35
    scene.add(grid)
    const layer={vertexColors:true,toneMapped:false}
    cloud=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({...layer,size:2.5,sizeAttenuation:false}))
    surface=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({...layer,side:T.DoubleSide}))
    for(const o of [cloud,surface]){
      o.frustumCulled=false
      o.position.z=.001
      scene.add(o)
    }
    cloud.position.z=.002
    for(let i=0;i<16;i++){
      const body=box(0,0,0,1,1,1,mat('#ffffff',.5,.05,state.blocks.length?{}:{transparent:true,opacity:.56,depthWrite:false}))
      const edge=new T.LineSegments(new T.EdgesGeometry(body.geometry),new T.LineBasicMaterial({toneMapped:false}))
      body.add(edge)
      const tag=document.createElement('div')
      tag.className='tag'
      tags.append(tag)
      body.visible=false
      tag.hidden=true
      boxes.push({body,edge,tag})
    }
    marker=new T.Mesh(new T.TorusGeometry(.034,.0028,8,48),new T.MeshBasicMaterial({color:0xffbf45,toneMapped:false}))
    scene.add(marker)
    return {camera(mode,w,h){
      const height=Math.max(1.30,1.28*h/w)/zoom, width=height*w/h
      const z=.305
      Object.assign(cam,{left:-width/2,right:width/2,bottom:-height/2,top:height/2})
      cam.position.set(2*Math.cos(altitude)*Math.cos(yaw),2*Math.cos(altitude)*Math.sin(yaw),z+2*Math.sin(altitude))
      cam.up.set(-Math.sin(altitude)*Math.cos(yaw),-Math.sin(altitude)*Math.sin(yaw),Math.cos(altitude))
      cam.lookAt(0,0,z)
      cam.updateProjectionMatrix()
      return {height,width,alt:altitude,yaw}
    }}
  })
  const linear=Float32Array.from({length:256},(_,v)=>new T.Color(v/255,0,0).convertSRGBToLinear().r)
  function update(frame) {
    current=frame
    // Share buffers between mesh and points, reallocating only on resolution changes.
    if(cloud.geometry.attributes.position?.array.length!==frame.xyz.length) {
      const position=new T.BufferAttribute(new Float32Array(frame.xyz.length),3)
      const color=new T.BufferAttribute(new Float32Array(frame.xyz.length),3)
      for(const o of [cloud,surface]){
        o.geometry.dispose()
        o.geometry=new T.BufferGeometry()
        o.geometry.setAttribute('position',position)
        o.geometry.setAttribute('color',color)
        o.geometry.setIndex(new T.BufferAttribute(new Uint32Array(frame.xyz.length/3*(o===cloud?1:6)),1))
      }
    }
    const {position,color}=cloud.geometry.attributes
    position.array.set(frame.xyz)
    for(let i=0;i<color.array.length;i++) color.array[i]=linear[frame.colors[i]]
    position.needsUpdate=color.needsUpdate=true
    for(const [o,indices] of [[cloud,frame.points],[surface,frame.indices]]){
      o.geometry.index.array.set(indices)
      o.geometry.index.needsUpdate=true
      o.geometry.setDrawRange(0,indices.length)
    }
    frame.boxes.forEach(({center,dimensions,rgb,id},i)=>{
      const {body,edge,tag}=boxes[i]
      body.position.fromArray(center)
      body.scale.fromArray(dimensions)
      body.material.color.setRGB(...rgb.map(v=>linear[v]))
      edge.material.color.copy(body.material.color)
      tag.textContent='#'+id
      tag.style.borderColor='rgb('+rgb+')'
    })
  }
  const point=new T.Vector3()
  function render(layers){
    marker.position.fromArray(state.arms[selected].goal)
    const frozen=state.blocks.length>0
    cloud.visible=!frozen && !!current && layers.cloud
    surface.visible=!frozen && !!current && layers.surface
    boxes.forEach(({body,tag},i)=>{
      body.visible=(frozen || layers.proxy) && !!current?.boxes[i]
      tag.hidden=!body.visible
      const id=state.blocks[i]
      if(id!==undefined){
        body.position.fromArray(state.d.xpos,id*3)
        const q=state.d.xquat, k=id*4
        body.quaternion.set(q[k+1],q[k+2],q[k+3],q[k])
      }
    })
    visual.render()
    const {width,height}=visual.size()
    for(const {body,tag} of boxes) if(body.visible){
      point.copy(body.position)
      point.z+=body.scale.z/2+.018
      point.project(camera)
      tag.style.left=(1+point.x)*width/2+'px'
      tag.style.top=(1-point.y)*height/2+'px'
    }
  }
  let drag
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || ![0,2].includes(e.button)) return
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,rotate:e.button===2,id:e.pointerId}
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointermove=e=>{
    if(!drag || drag.id!==e.pointerId) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.x=e.clientX
    drag.y=e.clientY
    if(drag.rotate){
      yaw-=dx*.006
      altitude=Math.min(Math.PI/2,Math.max(.22,altitude+dy*.006))
      visual.camera()
    }else{
      const [x,y]=visual.delta(dx,dy)
      state.move(selected,0,x)
      state.move(selected,1,y)
    }
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom=Math.min(3,Math.max(.7,zoom*Math.exp(-.001*e.deltaY)))
    visual.camera()
  }
  return {render,update,dispose(){visual.dispose();tags.replaceChildren()},clear(){current=null},select(i){selected=i},view(i){
    altitude=[.69,Math.PI/2,.26][i]
    yaw=i?0:-.19
    zoom=i===1?1.3:1
    visual.camera()
  }}
}
