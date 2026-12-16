// Offline conversion of the asset set listed in source/sources.json.
// Only use on the specified OBJ sources with one-based, positive indices.
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
export function reduceObj(raw){
 const v=[],faces=[]
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
 for(const row of raw.split('\n')){
  if(row.startsWith('v ')){
   const p=row.trim().split(/\s+/).slice(1,4).map(Number)
   for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}
   v.push(p)
  }
  if(row.startsWith('f ')){
   const idx=row.trim().split(/\s+/).slice(1).map(q=>parseInt(q,10)-1)
   for(let j=2;j<idx.length;j++)faces.push([idx[0],idx[j-1],idx[j]])
  }
 }
 if(!v.length||!faces.length)throw Error('Missing triangles')
 // Preserve small meshes (including LEAP fingertip collision geometry).
 if(v.length<950)return {p:v,f:faces}
 let size=Math.max(...lo.map((x,i)=>hi[i]-x))/50
 for(let pass=0;pass<8;pass++){
  const reps=new Map(),p=[],seen=new Set(),f=[]
  const ids=v.map(a=>{
   const key=a.map((x,i)=>Math.floor((x-lo[i])/size)).join()
   if(!reps.has(key)){reps.set(key,p.length);p.push([0,0,0,0])}
   const i=reps.get(key),u=p[i]
   for(let j=0;j<3;j++)u[j]+=a[j]
   u[3]++
   return i
  })
  for(const q of faces){
   const t=q.map(i=>ids[i])
   if(new Set(t).size<3)continue
   const k=t.slice().sort().join()
   if(seen.has(k))continue
   seen.add(k);f.push(t)
  }
  if(p.length>1200&&pass<7){size*=1.3;continue}
  return {p:p.map(u=>u.slice(0,3).map(x=>+((x/u[3]).toFixed(7)))),f}
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {p,f}=reduceObj(readFileSync(process.argv[2],'utf8'))
 process.stdout.write(p.map(v=>'v '+v.join(' ')+'\n').join('')+f.map(t=>'f '+t.map(x=>x+1).join(' ')+'\n').join(''))
}
