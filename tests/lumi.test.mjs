import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surfaceData} from '../twin/lumi.mjs'

const encode = v => Buffer.from(v.buffer).toString('base64')
function view(pixels, z) {
  return {width:2,height:2,pixels:encode(Uint32Array.from(pixels)),
    xyz:encode(Int16Array.from(pixels.flatMap(i=>[300+i%2,10+(i>>1),i===3?z:-300]))),
    rgb:encode(Uint8Array.from(pixels.flatMap(()=>[255,127,0])))}
}

test('Lumi organized point cloud retains holes, RGB order and metric SDK axes',()=>{
  const frame=surfaceData(view([0,1,2,3],-300))
  assert.equal(frame.points.length,4)
  assert.equal(frame.triangles.length,6)
  assert(Math.abs(frame.position[2]+.3)<1e-6)
  assert.equal(frame.color[0],1)
  assert.equal(frame.color[2],0)
  assert.equal(surfaceData(view([0,1,3],-300)).triangles.length,3)
  assert.equal(surfaceData(view([0,1,2,3],-200)).triangles.length,0)
})

import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {dragPlane,gripper,headProjection,world} from '../twin/lumi.mjs'

test('submillimeter scene and local extra points obey metric depth edges',()=>{
  const raw=view([0,1,2,3],-299)
  const xyz=new Int16Array(new Uint8Array(Buffer.from(raw.xyz,'base64')).buffer)
  raw.xyz=encode(xyz.map(v=>v*10+1))
  raw.unitMm=.1
  raw.detail={points:1,xyz:encode(new Int16Array([2005,-105,-3010])),rgb:encode(new Uint8Array([0,0,255]))}
  const f=surfaceData(raw)
  assert.equal(f.points.length,5)
  assert.equal(f.triangles.length,6)
  assert(Math.abs(f.position[0]-.3001)<1e-6)
  assert(Math.abs(f.position.at(-3)-.2005)<1e-6)
  assert.equal(f.color.at(-1),1)
})

async function three() {
  const pack=gunzipSync(readFileSync(new URL('../workshop/start-v1.gz',import.meta.url)))
  let at=4+pack.readUInt32LE(0)
  for (const [name,len] of JSON.parse(pack.subarray(4,at))) {
    if (name==='three') return import('data:text/javascript;base64,'+pack.subarray(at,at+len).toString('base64'))
    at+=len
  }
  assert.fail('missing Three.js')
}

test('head view and pointer use the same calibrated RGB pixels after zoom, pan and resize',async()=>{
  const T=await three()
  const sdk=new T.Matrix4().makeRotationZ(.42).setPosition(.1,-.3,.9)
  const optical=new T.Matrix4().makeRotationX(2.5).setPosition(.23,.18,.5)
  const rows=m=>m.clone().transpose().toArray()
  const head={width:1280,height:800,k:[[610,0,644],[0,607,388],[0,0,1]],transform:rows(optical)}
  const camera=new T.PerspectiveCamera(36,1,.01,15)
  const point=new T.Vector3(.09,-.03,.5).applyMatrix4(optical).applyMatrix4(sdk)
  for(const [w,h,zoom] of [[900,960,1],[1300,600,1.8]]){
    const rect=headProjection(T,camera,head,rows(sdk),w,h,zoom,18,-30)
    const scale=Math.min(w/1280,h/800)*zoom
    const u=rect.left+scale*(644+610*.09/.5)
    const v=rect.top+scale*(388-607*.03/.5)
    const ndc=point.clone().project(camera)
    assert(Math.abs((ndc.x+1)*w/2-u)<1e-8)
    assert(Math.abs((1-ndc.y)*h/2-v)<1e-8)
    const ray=new T.Raycaster()
    ray.setFromCamera({x:u*2/w-1,y:1-v*2/h},camera)
    assert(ray.ray.distanceToPoint(point)<1e-9)
  }
})

test('drag geometry recovers millimetres after an arbitrary base transform',async()=>{
  const T=await three()
  const base=new T.Matrix4().makeRotationZ(.71).setPosition(.2,-.4,.65)
  const sdk=base.clone().transpose().toArray()
  const center=new T.Vector3(.42,-.2,.01).applyMatrix4(base)
  const eye=new T.Vector3(1.1,-1.8,1.9)
  function ray(x,y,z) {
    const p=new T.Vector3(.42+x/1000,-.2+y/1000,.01+z/1000).applyMatrix4(base)
    return new T.Ray(eye,p.sub(eye).normalize())
  }
  const xy=dragPlane(T,sdk,center,ray(0,0,0),'xy')
  const z=dragPlane(T,sdk,center,ray(0,0,0),'z')
  assert.deepEqual(xy(ray(-13,15,0)),[-13,15,0])
  assert.deepEqual(z(ray(0,0,-19)),[0,0,-19])
  const parallel=new T.Ray(eye,new T.Vector3(1,0,0))
  assert.equal(dragPlane(T,sdk,center,parallel,'xy'),null)
})

test('drag release does not execute and one click consumes a single ticket',()=>{
  const elem=()=>({hidden:true,dataset:{},setAttribute(){},addEventListener(){}})
  const dom=Object.fromEntries(['confirm','cancel','stop','robot','target','goal','delta','authority','jogNote','heightTools','heightRange','heightMm','heightValue','waypoint','rotationTools','roll','pitch','yaw',
    'rollValue','pitchValue','yawValue','pivot','ikStatus','allowTilt','tiltOption','routeInfo',
    'gripTools','gripOpen','gripClose','gripEstimate'].map(k=>[k,elem()]))
  dom.pivot.value='pad'
  const ik={samples:11,joints:[1,2,3,4,5,6],ms:3}
  dom.tools={children:['xy','z','rotate'].map(axis=>({...elem(),dataset:{axis}}))}
  dom.heightRange.max='250'
  dom.robot.checked=true
  globalThis.document={getElementById:k=>dom[k]}
  globalThis.window=elem()
  try {
    for (const control of [false,true]) {
      const jog=gripper({control}),sent=[]
      Object.assign(jog,{ready:true,rev:4,frame:{xyz:[100,100,100]},zoom(){},send:(type,fields)=>{if(control)sent.push([type,fields])}})
      dom.tools.children[0].onclick()
      assert(jog.begin())
      jog.release([1,2,0])
      assert.equal(dom.confirm.hidden,true)
      assert(dom.goal.textContent.includes('101.0, 102.0, 100.0'))
      if (!control) {
        assert.deepEqual(sent,[])
        continue
      }
      assert.deepEqual(sent.map(m=>m[0]),['begin','prepare'])
      jog.prepared({ik,ticket:'t1',rev:4,delta:[1,2,0],xyz:[101,102,100],request:1,leg:[1,2,0],segments:1})
      assert.equal(dom.confirm.hidden,false)
      assert.equal(dom.confirm.textContent,'确认移动机械臂')
      dom.confirm.onclick()
      dom.confirm.onclick()
      assert.deepEqual(sent.slice(2),[['confirm',{ticket:'t1'}]])
      jog.result('ok')
      jog.ready=true
      jog.begin()
      jog.release([240,0,0])
      assert.equal(sent.at(-1)[0],'prepare')
      const prepared={ik,ticket:'t2',rev:4,delta:[240,0,0],xyz:[340,100,100],leg:[120,0,0],segments:2,waypoint:[220,100,100]}
      jog.prepared({...prepared,request:1})
      assert(dom.confirm.hidden)
      jog.prepared({...prepared,request:2})
      assert(!dom.confirm.hidden)
      dom.confirm.onclick()
      jog.result('success',{completed:true,rev:5})
      Object.assign(jog,{rev:5,ready:true,frame:{xyz:[221,100,100]}})
      jog.feedback()
      assert.equal(sent.at(-1)[0],'prepare')
      assert.deepEqual(sent.at(-1)[1].delta,[119,0,0])
      assert(dom.confirm.hidden)
      dom.tools.children[1].onclick()
      dom.heightRange.value='-250'
      dom.heightRange.oninput()
      assert.equal(sent.at(-1)[0],'begin')
      dom.heightRange.onchange()
      assert.deepEqual(sent.at(-1)[1].delta,[0,0,-250])
      assert(Number(dom.heightRange.max)>250)
      jog.cancel()
      jog.ready=false
      jog.monitor=true
      const count=sent.length
      dom.heightMm.value='880'
      dom.heightMm.oninput()
      dom.heightMm.onchange()
      assert.deepEqual(jog.delta,[0,0,880])
      assert.equal(sent.length,count+1)
      assert.equal(sent.at(-1)[0],'rehearse')
      assert(dom.confirm.hidden)
      dom.tools.children[2].onclick()
      dom.yaw.value='5.5'
      dom.yaw.oninput()
      dom.yaw.onchange()
      const turn={axis:'yaw',deg:5.5,pivot:'pad'}
      assert.deepEqual(sent.at(-1)[1].turn,turn)
      jog.prepared({ik,turn,request:sent.at(-1)[1].request,rev:5,ticket:null,xyz:[200,110,88]})
      assert(dom.confirm.hidden)
      assert(dom.ikStatus.textContent.includes('逆解通过'))
      jog.cancel()
      jog.monitor=false
      jog.ready=true
      dom.roll.value='-3'
      dom.roll.oninput()
      dom.roll.onchange()
      const pending=sent.at(-1)[1]
      assert.equal(pending.turn.deg,-3)
      assert.equal(dom.yaw.value,'0')
      jog.prepared({...pending,rev:5,xyz:[220,90,75],ticket:'t3'})
      assert(dom.confirm.hidden)
      assert.equal(sent.filter(([name])=>name==='confirm').length,2)
      jog.cancel()
      jog.axis='view'
      jog.frame.opening=100
      jog.syncHeight()
      dom.gripClose.onclick()
      assert.equal(sent.at(-1)[0],'prepare')
      assert.equal(sent.at(-1)[1].grip,'close')
      const close={...sent.at(-1)[1],rev:5,ticket:'g1',opening:0,fingers:{gripper_left1:[]}}
      jog.prepared({...close,grip:'open'})
      assert(dom.confirm.hidden)
      jog.prepared(close)
      assert(!dom.confirm.hidden)
      assert.equal(dom.confirm.textContent,'确认闭合夹爪')
      dom.gripOpen.onclick()
      assert(dom.confirm.hidden)
      jog.prepared(close)
      assert(dom.confirm.hidden)
      jog.prepared({...sent.at(-1)[1],rev:5,ticket:'g2',opening:100,fingers:{gripper_left1:[]}})
      assert.equal(dom.confirm.textContent,'确认张开夹爪')
      dom.confirm.onclick()
      dom.confirm.onclick()
      assert.deepEqual(sent.at(-1),['confirm',{ticket:'g2'}])
      assert.equal(sent.filter(([name])=>name==='confirm').length,3)
      assert(dom.gripOpen.disabled && dom.gripClose.disabled)
    }
  } finally {
    delete globalThis.document
    delete globalThis.window
  }
})

test('recorded F100 ghost moves alone while the measured pose stays fixed',async t=>{
  let html
  try { html=readFileSync(new URL('../.local/Lumi.html',import.meta.url),'utf8') }
  catch { return t.skip('requires the local export') }
  const data=JSON.parse(html.split('id="data">')[1].split('</script>')[0])
  const T=await three()
  const model=await world(T,data)
  const f=data.frames[0]
  model.setFrame(f)
  model.preview(true)
  model.scene.updateMatrixWorld(true)
  const center=model.center()
  const ray=new T.Raycaster(center.clone().add(new T.Vector3(0,0,.3)),new T.Vector3(0,0,-1))
  assert(model.hit(ray))
  const grip=model.scene.getObjectByName('gripper_base')
  const actual=grip.matrixWorld.clone()
  model.preview(true,[6,8,0])
  model.scene.updateMatrixWorld(true)
  const clones=[]
  model.scene.traverse(m=>{if(m!==grip && m.geometry===grip.geometry)clones.push(m)})
  assert.equal(clones.length,1)
  const p=m=>new T.Vector3().setFromMatrixPosition(m.matrixWorld)
  assert(Math.abs(p(clones[0]).distanceTo(p(grip))-.01)<1e-7)
  assert(grip.matrixWorld.equals(actual))
  model.preview(false)
  assert(!model.hit(ray))
})

test('public offline example contains the current UI and three synthetic dual views',async()=>{
  const read=name=>readFileSync(new URL('../twin/'+name,import.meta.url),'utf8')
  const html=read('demo/index.html')
  assert(html.includes(read('lumi.mjs')))
  assert(html.includes(read('lumi.css')))
  assert(html.includes("connect-src 'none'"))
  const data=JSON.parse(html.split('id="data">')[1].split('</script>')[0])
  assert(data.demo && !data.control && !data.live)
  assert.deepEqual(data.meshes,{})
  assert.equal(data.frames.length,3)
  const model=await world(await three(),data)
  for(const frame of data.frames) {
    assert.deepEqual(Object.keys(frame.views),['head','waist'])
    assert(frame.overlap.count>1500)
    model.setFrame(frame)
    model.show({robot:true,surface:true,cloud:true,shared:true},{head:true,waist:true})
    model.preview(true,[2,3,0])
    model.scene.updateMatrixWorld(true)
    assert(model.center().toArray().every(Number.isFinite))
  }
})
