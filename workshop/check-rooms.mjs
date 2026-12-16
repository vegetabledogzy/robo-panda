import assert from 'node:assert/strict'
import {simulator,read} from '../tools/runtime.mjs'
import {register} from './robots.mjs'
import {loadAssets,rigs} from '../robots/node.mjs'
import {workspace,adapt} from './surround.mjs'
import {library} from './library.mjs'
import {desk} from '../extra/desk.mjs'
import {install} from '../tabletop/scene.mjs'

// Use the project renderer's real task registration and physics adapter,
// with no browser or remote model. Check all fixed layouts, including extras.
const sim=await simulator()
const hardwareID=process.argv[2]
if(hardwareID)loadAssets(sim.mj)
const source=hardwareID?register(hardwareID,rigs[hardwareID]):read('src/panda.xml.in')
const all=library(sim.catalog).filter(t=>['core','desk','table'].includes(t.source))
assert.equal(all.length,58)
const code=adapt(['lang','catalog','task-en','scene','lite','motion','judge'].map(k=>read('src/'+k+'.js')).join('\n'))
const client=read('workshop/scene.html')
const installJS=client.slice(client.indexOf('  let practiceSeed'),client.indexOf('  let previousDraw'))
const make=new Function('mj','host','source','taskID','name',`"use strict";let m,d
 ${code.replace('crypto.getRandomValues(new Uint32Array(1))[0]/4294967296','nextPractice()')}
 modelSource=source
 function rebuild(){}function render(){}
 ${installJS}
 prepare(makeTrial(taskIds.indexOf(name),1))
 return {m,d,advance,trial,items,stats,verdict}
`)
let count=0,min=10
try{
 for(const t of all){
  const surface=workspace(t.id)
  const host={id:t.id,surface,desk:t.source==='desk'?desk:undefined,install:t.source==='table'?install:undefined}
  const {m,d,advance,stats,trial}=make(sim.mj,host,source,t.id,t.id.replace(/^table-/,''))
  try{
   assert(trial.k>=0,t.id)
   for(let i=0;i<80;i++)advance()
   assert(!stats.bad,t.id+' '+stats.bad)
   assert(surface.props.length>=2,t.id+' did not find room for surrounding props')
   min=Math.min(min,surface.props.length)
   for(const p of surface.props){
    const [x,y,z]=d.xpos.subarray(3*p.id,3*p.id+3)
    assert(Math.hypot(x-p.x,y-p.y,z-p.z)<.002,t.id+' '+p.key+' moved before controls were enabled')
    count++
   }
   const contact=d.contact
   for(let i=0;i<d.ncon;i++){
    const f=contact.get(i),a=m.geom_bodyid[f.geom1],b=m.geom_bodyid[f.geom2]
    f.delete()
    assert(!(a&&b&&(surface.ids.has(a)||surface.ids.has(b))),t.id+' unexpected contact')
   }
   contact.delete()
  }finally{d.delete();m.delete()}
 }
 console.log('PASS',all.length,'practice layouts,',count,'free accessories, minimum',min,'per layout')
}finally{sim.dispose()}
