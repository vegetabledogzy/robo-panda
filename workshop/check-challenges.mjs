// Exercise real arm targets. Nothing writes the measured poses or task state.
import assert from 'node:assert/strict'
import {simulator,read} from '../tools/runtime.mjs'
import {challenges} from './challenges.mjs'
import {challengeStation,offsetY,wells,source,pads,pins,track,diverter,stacks,delivery,machine,switches} from './instruments.mjs'
import {register} from './robots.mjs'
import {loadAssets,rigs} from '../robots/node.mjs'
import {driver} from './hand.mjs'
const {mj,dispose}=await simulator()
const rig=process.argv[2]
if(rig)loadAssets(mj)
const xml=rig?register(rig,rigs[rig]):read('src/panda.xml.in')
for(const t of challenges(true)){
 const s=challengeStation(mj,xml,{...t,layoutSeed:82})
 const c=driver(s,{side:0})
 const h=()=>s.history
 const op=k=>s.action(k)
 function move(i,v,n){
  const d=(v+(i===2?60:i===1?offsetY:0))/1000-c.read(0,i)
  c.jog(i,d)
  s.step(n??Math.ceil(Math.abs(d)/s.speed*500)+110)
 }
 const z=v=>move(2,v)
 const xy=([x,y])=>{move(0,x);move(1,y)}
 const tap=p=>{xy(p);z(35);z(105)}
 const failed=code=>{
  assert.equal(h().fault,code,t.id)
  assert.equal(s.score,0)
  s.reset()
  assert(!s.passed&&!s.score&&!h().fault)
 }
 const carry=(arr,a,b)=>{
  xy(arr[a]);z(17+h().slots[a].length*20);op('magnet')
  z(125);xy(arr[b]);z(37+h().slots[b].length*20);op('magnet');z(125)
 }
 try{
  s.step(90)
  assert(!s.passed&&!s.score)
  switch(t.id){
  case 'pipette':
   op('draw');failed('dry')
   xy(source);z(40);op(20);op('draw');op('draw');failed('capacity')
   xy(source);z(40);op('draw');z(105);xy(wells[1]);z(55);op('dose');failed('excess')
   xy(source);z(40);op('draw');z(105);op('dose');failed('miss-well')
   for(const [i,n] of [[0,10],[4,20],[2,30]]){
    xy(source);z(40)
    op(10)
    for(let j=0;j<n;j+=10)op('draw')
    z(105);xy(wells[i]);z(55)
    for(let j=0;j<n;j+=10)op('dose')
    z(105)
   }
   break
  case 'recall':{
   const keys=h().keys.slice()
   tap(pads[keys.indexOf(1)]);failed('sequence')
   op('hide');tap(pads[keys.indexOf(2)]);failed('sequence')
   assert.deepEqual(h().keys,keys)
   op('hide')
   for(let i=1;i<=5;i++)tap(pads[keys.indexOf(i)])
   break
  }
  case 'diagnosis':{
   op(0);failed('diagnosis')
   let suspect
   for(const [i,p] of pins.entries()){
    xy(p);z(35);s.step(155)
    assert(h().reading!=null)
    if(h().reading<1)suspect=i
    z(105);assert.equal(h().reading,null)
   }
   op(suspect);s.step(1)
   break
  }
  case 'probe':
   tap(track[0]);failed('channel')
   xy(track[0]);z(35);move(1,track[0][1]+5);failed('channel')
   xy(track[0]);z(35)
   for(const p of track.slice(1))xy(p)
   z(105)
   break
  case 'hanoi':
   carry(stacks,0,1);carry(stacks,0,1);failed('order')
   for(const [a,b] of [[0,2],[0,1],[2,1],[0,2],[1,0],[1,2],[0,2]])carry(stacks,a,b)
   assert.equal(h().moves,7)
   break
  case 'jam':
   tap(switches[1]);failed('interlock')
   xy(machine[0]);z(55);failed('interlock')
   tap(switches[0]);s.step(1001)
   carry(machine,0,1)
   tap(switches[1])
   break
  case 'handover':
   xy(delivery[1]);z(65);failed('signal')
   xy(delivery[0]);z(37);op('magnet');z(115);xy(delivery[1])
   s.step((2100-h().clock%5500+5500)%5500)
   op('slow');z(37);op('magnet');z(105)
   break
  case 'sorter':
   xy(diverter);op('start');z(35);failed('diverter')
   op('start');s.step(15000);failed('missed')
   xy(diverter);z(75);op('start')
   for(const [i,orange] of h().belt.entries()){
    s.step(1750+i*3000-h().time)
    if(orange){z(35);z(75)}
   }
   s.step(1200)
   break
  }
  assert.equal(s.score,100,t.id+' '+JSON.stringify([s.frame,h()]))
  s.reset()
  assert(!s.passed&&!s.score)
  console.log('OK',t.id)
 }finally{s.dispose()}
}
dispose()
