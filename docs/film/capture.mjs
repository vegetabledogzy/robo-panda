// Export a simulated instant in world space, with neither a browser nor an agent.
// Run from the repository root. Blender reads the packet in studio.py.
import {writeFileSync, mkdirSync} from 'node:fs'
import {archive,read,simulator} from '../../tools/runtime.mjs'
import {openTask} from '../../workshop/controls.mjs'
import {tasks} from '../../workshop/tasks.mjs'
import {view} from '../../workshop/view.mjs'
import {example} from '../../workshop/demo.mjs'
import {loadAssets,rigs} from '../../robots/node.mjs'
import {register} from '../../workshop/robots.mjs'
const dir='.local/film/'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'three.mjs',archive().files.three)
const lib=await import('../../.local/film/three.mjs')
const {mj}=await simulator()
loadAssets(mj)
const key=process.argv[2]||'panda-parallel'
const t=tasks.find(t=>t.id==='pour')
const {s,skin}=openTask(t,{mj,modelSource:key==='panda-parallel'?read('src/panda.xml.in'):register(key,rigs[key])})
const go=example(s)
const ml=Number(process.argv[3]||35)
for(let i=0;i<2000&&s.volume<ml&&!go();i++)s.step(5)
console.log(key,s.time,s.volume,s.tilt)
if(s.volume<ml)throw Error('Demo did not reach the recorded level')
let world
class Renderer {
 shadowMap={}
 setSize(){} setPixelRatio(){} dispose(){} setRenderTarget(){}
 getPixelRatio(){return 1}
 getDrawingBufferSize(v){return v.set(1600,900)}
 render(scene,camera){world=scene;camera.updateMatrixWorld();scene.updateMatrixWorld(true)}
}
const T={...lib,WebGLRenderer:Renderer,PMREMGenerator:class{
 fromScene(){return {texture:new lib.Texture(),dispose(){}}}
 dispose(){}
}}
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>brush})},ResizeObserver:class{observe(){}disconnect(){}},location:{search:'?agent=1'},devicePixelRatio:1})
const v=view(T,{clientWidth:1600,clientHeight:900},s,skin)
v.camera(0);v.render()
const shapes=[],chunks=[]
let offset=0
function pack(a){let b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);offset+=b.byteLength;return [offset-b.length,a.length]}
world.traverseVisible(o=>{
 if(!o.isMesh||!o.material.visible||o.isInstancedMesh)return
 const g=o.geometry,m=o.material,p=g.attributes.position
 if(!p||m.isMeshBasicMaterial||!p.count)return
 const pos=p.clone().applyMatrix4(o.matrixWorld)
 const norm=g.attributes.normal?.clone().applyNormalMatrix(new lib.Matrix3().getNormalMatrix(o.matrixWorld))
 const faces=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)
 if(!pos.array.every(Number.isFinite))throw Error('Nonfinite geometry')
 shapes.push({i:shapes.length,kind:m.uniforms?.kind?.value??-1,name:o.name,type:g.type,physical:!!m.isMeshPhysicalMaterial,
   color:m.color?.toArray(),texture:!!m.map,metal:m.metalness,rough:m.roughness,position:pack(pos.array),normal:norm&&pack(norm.array),faces:pack(faces)})
})
writeFileSync(dir+'scene.bin',Buffer.concat(chunks))
writeFileSync(dir+'scene.json',JSON.stringify({time:s.time,ml:s.volume,rig:key,shapes},null,1))
console.log('Exported',shapes.length,'meshes in',offset,'bytes')
v.dispose()
