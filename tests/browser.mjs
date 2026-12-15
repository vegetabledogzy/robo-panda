// Optional integration test for an installed Chrome. Reads no page state.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const child=spawn(process.execPath,['agent/bridge.mjs','tubes','1','--base64'],{stdio:['pipe','pipe','inherit']});
const status=new Promise(resolve=>child.on('exit',resolve));
const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
const receive=async()=>{
  const line=await lines.next();
  assert.ok(!line.done,'No frame. Check the preceding Chrome error.');
  return JSON.parse(line.value);
};
const send=a=>child.stdin.write(JSON.stringify(a)+'\n');
const timeout=setTimeout(()=>child.kill(),120000);
try {
  const start=await receive();
  const png=Buffer.from(start.png,'base64');
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.equal(png.readUInt32BE(16),1440);
  assert.equal(png.readUInt32BE(20),900);
  send({type:'unknown'});assert.ok((await receive()).error);
  send({type:'drag',x:380,y:400,toX:460,toY:420});
  const second=await receive();
  assert.equal(second.frame,1);assert.ok(start.png!==second.png);
  send({type:'wait',ms:800});assert.equal((await receive()).frame,2);
  send({type:'done'});assert.equal((await receive()).done,true);
  child.stdin.end();
  assert.equal(await status,0);
  console.log('PASS screenshot, validation, drag, wait and shutdown');
} finally {clearTimeout(timeout);if(child.exitCode===null)child.kill();}
