// Generate a tiny, synchronous mip for the first frame. Run with Node and ffmpeg.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
const data={}
for(const [name,size] of [['oak',64],['bench',32]]){
 const src='workshop/textures/'+name+'_Diffuse.webp'
 const bytes=execFileSync('ffmpeg',['-v','error','-i',src,'-vf','scale='+size+':'+size+':flags=area','-pix_fmt','rgb24','-f','rawvideo','-'])
 const values=Array.from({length:size*size},(_,i)=>[...bytes.subarray(3*i,3*i+3)])
 // Palette preserves the scan's hue better than fixed RGB bit allocation.
 const palette=Array.from({length:32},(_,i)=>values[(i*103+13)%values.length])
 const map=new Uint8Array(values.length)
 for(let pass=0;pass<12;pass++){
  const sum=palette.map(()=>[0,0,0,0])
  for(const [i,rgb] of values.entries()){
   let best=Infinity
   for(const [k,p] of palette.entries()){
    const d=(p[0]-rgb[0])**2+(p[1]-rgb[1])**2+(p[2]-rgb[2])**2
    if(d<best){map[i]=k;best=d}
   }
   const row=sum[map[i]]
   for(let j=0;j<3;j++)row[j]+=rgb[j]
   row[3]++
  }
  for(const [i,[r,g,b,n]] of sum.entries())if(n)palette[i]=[r,g,b].map(x=>Math.round(x/n))
 }
 data[name]=Buffer.concat([Buffer.from(palette.flat()),map]).toString('base64')
}
const file='workshop/surfaces.mjs',source=readFileSync(file,'utf8')
const result=source.replace(/^const previewMips=.*$/m,'const previewMips='+JSON.stringify(data))
if(!result.includes('const previewMips='))throw Error('Missing inline texture slot')
writeFileSync(file,result)
