import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSimulator} from '../src/loader.js';
import {preview,simulator} from '../agent/standard.mjs';

test('compressed or missing lengths and split UTF-8 need no version gate', async t=>{
  const text='新版本 · MuJoCo', data=new TextEncoder().encode(text);
  for(const headers of [{},{'content-encoding':'gzip','content-length':'5'},{'content-length':String(data.length)}]){
    const chunks=[];
    t.mock.method(globalThis,'fetch',async url=>{
      assert.ok(url.pathname.endsWith('/sim.html'));
      return new Response(new ReadableStream({start(c){
        c.enqueue(data.slice(0,2));c.enqueue(data.slice(2));c.close();
      }}),{headers});
    });
    assert.equal(await loadSimulator((...args)=>chunks.push(args)),text);
    assert.deepEqual(chunks.at(-1),[data.length,headers['content-encoding']?0:Number(headers['content-length']||0)]);
    assert.equal(await loadSimulator(),text);
    t.mock.restoreAll();
  }
});
test('failed downloads still give a retryable error',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:404}));
  await assert.rejects(loadSimulator(),/HTTP 404/);
});
test('only a strict host requires a pinned simulator',async()=>{
  const changed='const runQuery=""; main().catch(failed)\n';
  const build=preview(changed);
  assert.match(build('lift','xyz','zh'),/taskIds.indexOf\('lift'\)/);
  await assert.rejects(simulator(Buffer.from(changed)),/does not match/);
});
