// Run with Node 22+ from a checkout. Uses the same versioned WASM pack as the site.
import assert from 'node:assert/strict';
import {simulator,read} from '../tools/runtime.mjs';
import {spawn} from './engine.mjs';
import {tasks,rooms,skills} from './tasks.mjs';
import {example} from './demo.mjs';
import {library,resolve,subsets,summary,csv,runURL} from './library.mjs';

const {mj,catalog,dispose}=await simulator();
const all=library(catalog);
assert.equal(all.length,100);
assert.equal(new Set(all.map(t=>t.id)).size,100);
for(const t of all){
 assert(rooms[t.room]&&t.skills.every(k=>skills[k])&&t.family&&t.rule&&t.title,t.id)
}
assert.deepEqual(['core','motion','table','desk'].map(pool=>subsets(all,{pool}).length),[48,42,6,4]);
assert.equal(subsets(all,{set:'everyday'}).length,6);
assert.equal(subsets(all,{set:'sampler'}).length,7);
assert.equal(subsets(all,{skill:'flex'}).length,6);
assert.deepEqual(subsets(all,{room:'factory',skill:'flex'}).map(t=>t.id),['rag']);
assert.deepEqual(resolve(all,new URL(runURL(all,'zh')).searchParams.get('ids')),all);
assert.deepEqual(resolve(all,'bad-id,pour'),[]);
const set=resolve(all,'fold,fold,desk-select,table-breakfast,cups');
const r=summary(set,[{status:'submitted',score:100,seconds:7,panel:'drag'},{status:'skipped'},{status:'submitted',score:33,panel:'xyz',seconds:10}]);
assert.deepEqual([r.total,r.passed,r.submitted,r.skipped,r.pending],[4,1,2,1,1]);
assert.equal(r.skill.flex.passed,1);assert.equal(r.room.kitchen.total,2);
assert.equal(csv(r.rows).split('\r\n').length,5);
assert.equal(csv([{name:'a,"b"'}]),'\ufeff"name"\r\n"a,""b"""');
console.log('OK',all.length,'unique layouts,',new Set(all.map(t=>t.family)).size,'families, filters, sharing and reporting');
const source=read('src/panda.xml.in');
for(const t of tasks){
 const s=spawn(mj,source,t.id);
 try{
  s.step(250);
  assert(!s.passed,t.id+' passed on idle');
  const play=example(s);
  for(let i=0;i<2400&&!play();i++)s.step(5);
  assert(s.passed&&s.score===100,t.id+' did not complete ('+s.score+')');
  if(t.kind==='pour')assert(Math.abs(s.volume+s.remaining+s.spill-240)<1e-6,t.id+' unaccounted water');
  if(t.kind==='fold')assert(!s.cloth.held.some(Boolean)&&s.cloth.coverage>.87);
  if(t.kind==='drawer')assert(s.peak>0&&s.open<.004);
  if(t.kind==='seal'||t.kind==='ink')assert(s.marks.length>20);
  if(t.kind==='insert')assert(s.depth>=.044);
  if(t.kind==='wipe')assert(s.clean>=.95);
  if(!t.variant){
   s.reset();assert(!s.passed);
   if(t.kind==='pour')s.command(.025,-.18,.193,74);
   if(t.kind==='fold')s.release();
   if(t.kind==='seal')s.command(.124,0,.057,0,true);
   if(t.kind==='insert')s.command(.134,.055,.093,-36);
   if(t.kind==='wipe')s.command(.20,.05,.13);
   if(t.kind==='ink')s.command(.05,.05,.038);
   if(t.kind==='drawer')s.command(.28,-.01,.066);
   s.step(1500);assert(!s.passed,'Invalid action passed '+t.id);
   if(t.kind==='pour')assert(s.spill>5);
   if(t.kind==='wipe')assert.equal(s.clean,0)
  }
 }finally{s.dispose()}
}
dispose();console.log('OK',tasks.length,'idle tests and demonstrations, plus 7 negative controls');
