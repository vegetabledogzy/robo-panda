import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,perform} from '../agent/actions.mjs';

const drag={type:'drag',x:2,y:4,toX:35,toY:16};
test('rejects code, URLs, extra fields and out-of-range coordinates',()=>{
  for (const v of [null, [], {},'ok',{type:'eval'},{type:'navigate',url:'https://example.org'},
    {type:'click',x:2},{type:'click',x:0,y:900},{type:'done',key:'Tab'},
    {...drag,x:-1},{...drag,y:0.4},{...drag,toX:1440},{...drag,toY:'7'},
    {...drag,toX:2,toY:5},{type:'wait',ms:5001},{type:'wait',ms:NaN}])
    assert.throws(()=>validate(v));
});
test('left drag reaches the endpoint and releases',async()=>{
  const out=[], mouse={move:(x,y)=>out.push([x,y]),down:o=>out.push('down '+o.button),up:o=>out.push('up '+o.button)};
  assert.equal(await perform(mouse,drag,()=>{}),true);
  assert.deepEqual(out.slice(0,2),[[2,4],'down left']);
  assert.deepEqual(out.slice(-2),[[35,16],'up left']);
  mouse.move=x=>{if(x!==2) throw Error('interrupt');};
  await assert.rejects(perform(mouse,drag,()=>{}),/interrupt/);
  assert.equal(out.at(-1),'up left');
});
test('click, wait and done', async()=>{
  let out=[];
  const mouse={click:(x,y,o)=>out.push([x,y,o.button])};
  for(const a of [{type:'click',x:1439,y:899},{type:'wait',ms:1500}])
    await perform(mouse,a,ms=>out.push(ms));
  assert.deepEqual(out,[[1439,899,'left'],450,1500]);
  assert.equal(await perform(mouse,{type:'done'}),false);
});
