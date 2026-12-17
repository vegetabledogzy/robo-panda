// Build the task list from the same sources used by the evaluator and browser.
import {selectTasks} from '../../workshop/evaluate.mjs'
import {mkdirSync,writeFileSync,readdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root=new URL('../../',import.meta.url)
const tasks=selectTasks({set:'all',lang:'zh'})
const ids=tasks.map(t=>t.id)
assert.equal(new Set(ids).size,ids.length)
assert.deepEqual(ids,selectTasks({set:'all',lang:'en'}).map(t=>t.id))
if(process.argv.includes('--prepare')){
 const dir=new URL('.local/gallery/',root)
 mkdirSync(dir,{recursive:true})
 writeFileSync(new URL('tasks.json',dir),JSON.stringify(tasks))
 console.log('Prepared',ids.length,'gallery entries')
}else{
 const dir=new URL('media/tasks/',root)
 assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.webp')).sort(),ids.map(id=>id+'.webp').sort())
 let total=0,largest=0
 const hashes=new Set()
 for(const id of ids){
  const b=readFileSync(new URL(id+'.webp',dir))
  assert.equal(b.toString('ascii',0,4),'RIFF',id)
  assert.equal(b.readUInt32LE(4)+8,b.length,id)
  assert.equal(b.toString('ascii',8,12),'WEBP',id)
  // Cycles can add a VP8X header and export metadata. Compare the coded
  // picture so metadata differences never pass as separate illustrations.
  let frame
  for(let i=12;i+8<=b.length;){
   const size=b.readUInt32LE(i+4)
   assert.ok(i+8+size<=b.length,id)
   if(b.toString('ascii',i,i+4)==='VP8 ')frame=b.subarray(i+8,i+8+size)
   i+=8+size+(size&1)
  }
  assert.ok(frame&&frame.length>=10,id+' VP8 frame')
  const w=frame.readUInt16LE(6)&16383,h=frame.readUInt16LE(8)&16383
  assert.ok(w>=600&&w*5===h*8,id+' dimensions')
  const hash=createHash('sha256').update(frame).digest('hex')
  assert.ok(!hashes.has(hash),id+' repeats an illustration')
  hashes.add(hash)
  largest=Math.max(largest,b.length)
  total+=b.length
 }
 console.log('Verified',ids.length,'unique task illustrations.',total,'bytes, largest',largest)
}

