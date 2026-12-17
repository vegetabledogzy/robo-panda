// Check the public examples against the live task definitions without a GPU.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {selectTasks} from '../../workshop/evaluate.mjs'

const root=new URL('../../',import.meta.url)
const read=path=>readFileSync(new URL(path,root),'utf8')
const tasks=selectTasks({lang:'en'})
const ids=new Set(selectTasks({lang:'en',set:'all'}).map(t=>t.id))
const pages=['README.md','docs/README.md','docs/README.zh-CN.md','docs/film/README.md','docs/UPDATES.md','film/index.html','compare/index.html']
const site=new URL('https://vegetabledogzy.github.io/robo-panda/')
let checked=0
for(const page of pages){
 const here=new URL(page,root)
 for(const [,raw] of read(page).matchAll(/(?:\]\(|(?:src|href)=")([^"\s)]+)/g)){
  const link=new URL(raw.replaceAll('&amp;','&'),here)
  if(link.href.startsWith(site.href)){
   const relative=link.pathname.slice(site.pathname.length)
   assert.ok(existsSync(new URL(relative||'index.html',root)),page+' → '+relative)
  }else if(link.protocol==='file:'){
   assert.ok(existsSync(link),page+' → '+raw)
  }else continue
  for(const id of link.searchParams.get('ids')?.split(',')??[])assert.ok(ids.has(id),page+' → '+id)
  checked++
 }
}
const front=read('README.md')
assert.ok(front.includes(tasks.length+' manipulation tasks'), 'Review headline count')
assert.ok(front.includes('src="film/pour.jpg"'))
const film=read('film/index.html')
const chapters=Array.from(film.matchAll(/data-t="([\d.]+)"/g),m=>Number(m[1]))
const seconds=stamp=>stamp.split(':').reduce((sum,v)=>sum*60+Number(v),0)
const cues=lang=>Array.from(read('film/'+lang+'.vtt').matchAll(/^([\d:.]+) --> ([\d:.]+)/gm),m=>[seconds(m[1]),seconds(m[2])])
const en=cues('en')
assert.deepEqual(en,cues('zh'))
assert.equal(en[0][0],0)
assert.equal(en.at(-1)[1],45)
assert.equal(chapters.length,4)
for(const [i,[start,end]] of en.entries()){
 assert.ok(end>start)
 if(i)assert.equal(en[i-1][1],start)
}
for(const [i,t] of chapters.entries()){
 assert.ok(en.some(([start])=>start===t))
 if(i)assert.ok(t>chapters[i-1])
}
for(const key of ['pour','side','repair','dex5']){
 const pair=['classic','daylight'].map(look=>readFileSync(new URL('compare/'+key+'-'+look+'.jpg',root)))
 for(const file of pair)assert.equal(file.readUInt16BE(0),0xffd8)
 assert.ok(!pair[0].equals(pair[1]),key+' has duplicate images')
}
console.log('PASS',checked,'local and project links,',ids.size,'tasks,',chapters.length,'chapters and',en.length,'bilingual cues')
