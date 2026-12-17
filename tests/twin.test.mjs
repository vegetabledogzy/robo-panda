import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reconstruct,sample,tracker} from '../twin/depth.mjs'
import {simulation} from '../twin/scene.mjs'
import {simulator,read} from '../tools/runtime.mjs'

test('metric depth, invalid pixels, discontinuities and world transform',()=>{
  const input={width:3,height:2,cx:1,cy:0,fx:100,fy:100,scale:.001,
    worldFromCamera:[0,1,0,.12,1,0,0,0,0,0,-1,.8],timeMs:0,depth:[800,800,0,800,800,750]}
  const f=reconstruct(input)
  assert.equal(f.points.length,5)
  assert.equal(f.indices.length,6)
  assert(Math.abs(f.xyz[0]-.12)<1e-6)
  assert(Math.abs(f.xyz[1]+.008)<1e-6)
  assert(Math.abs(f.xyz[17]-.05)<1e-6)
  assert.throws(()=>reconstruct({...input,fx:0}))
  assert.throws(()=>reconstruct({...input,depth:[1]}))
  assert.throws(()=>reconstruct({...input,worldFromCamera:[1,0,0,0,0,1,0,0,0,0,-1,0]}))
})

test('tracks three tabletop objects from depth alone, rejects old frames, clears stale identities',()=>{
  const track=tracker()
  const input=sample(0)
  delete input.rgb
  const boxes=track(reconstruct(input))
  assert.equal(boxes.length,3)
  const orange=boxes.find(b=>b.center[1]<-.1)
  assert(Math.abs(orange.dimensions[2]-.078)<1e-6)
  const moved=track(reconstruct(sample(100))).find(b=>b.id===orange.id)
  assert(moved.center[0]>orange.center[0])
  assert(moved.velocity[0]>0)
  assert.throws(()=>track(reconstruct(sample(100))))
  assert(!track(reconstruct(sample(1200))).some(b=>b.id===orange.id))
  input.depth.fill(0)
  assert.deepEqual(reconstruct(input).boxes,[])
})

test('MuJoCo: no practice props, independent bounded arm motion and reset',async()=>{
  const runtime=await simulator()
  const s=simulation({...runtime,modelSource:read('src/panda.xml.in')})
  try{
    assert.equal(s.props.length,0)
    const origin=s.tcp[0][0],right=s.tcp[1].slice()
    s.move(0,0,.045)
    s.step(500)
    assert(Math.abs(s.tcp[0][0]-origin-.045)<.002)
    assert(Math.abs(s.tcp[1][0]-right[0])<.002)
    s.move(1,2,2)
    assert.equal(s.arms[1].goal[2],.235)
    s.reset()
    assert(Math.abs(s.tcp[0][0]-origin)<.001)
  }finally{s.dispose();runtime.dispose()}
})

test('frozen depth boxes can be lifted and released by simulated contact alone',async()=>{
  const runtime=await simulator()
  const boxes=reconstruct(sample(0)).boxes
  const i=boxes.findIndex(b=>b.center[1]<-.1)
  const [x,y]=boxes[i].center
  const s=simulation({...runtime,modelSource:read('src/panda.xml.in')},boxes)
  try{
    const height=()=>s.d.xpos[s.blocks[i]*3+2]
    const rest=height()
    s.move(0,0,x-.07)
    s.move(0,1,y+.25)
    s.step(1100)
    s.move(0,2,-.125)
    s.step(1000)
    s.grip(0,1)
    s.step(350)
    s.move(0,2,.105)
    s.step(900)
    assert(height()>rest+.09)
    s.grip(0,0)
    s.step(500)
    assert(Math.abs(height()-rest)<.002)
  }finally{s.dispose();runtime.dispose()}
})
