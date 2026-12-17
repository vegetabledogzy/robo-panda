// Build a network-free practice page. Preserve the legacy cafe export.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {read,root,archive} from '../../tools/runtime.mjs'
const {files}=archive()
const encoded=readFileSync(new URL('workshop/start-v1.gz',root)).toString('base64')
if(!files['model.xml'].equals(Buffer.from(read('src/panda.xml.in'))))throw Error('Build sim.html first')
const to64=(content,mime='text/javascript')=>'data:'+mime+';base64,'+Buffer.from(content).toString('base64')
const imports={}
function embed(url){
 const id='panda/'+url.href.slice(root.href.length)
 if(Object.hasOwn(imports,id))return id
 imports[id]=null
 const code=readFileSync(url,'utf8').replace(/(\bfrom\s*)['"](\.\.?\/[^'"]+)['"]/g,
     (_,prefix,relative)=>prefix+JSON.stringify(embed(new URL(relative,url))))
 imports[id]=to64(code)
 return id
}
const entry=embed(new URL('service.mjs',import.meta.url))
const notices=read('sim.html').match(/<template id="licenses">[\s\S]*?<\/template>/)[0]
const asset=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const packed=['rigs',...new Set(Object.values(JSON.parse(read('robots/catalog.json'))).flatMap(x=>typeof x==='object'?Object.values(x).map(p=>p.folder).filter(Boolean):[]))]
const devices=packed.map(n=>'<script type="application/octet-stream" id="robot-'+n+'">'+readFileSync(new URL('robots/packs/'+n+'.gz',root)).toString('base64')+'</script>').join('')
const licenseFiles=['wonik_allegro/LICENSE','leap_hand/LICENSE','leap_hand/LICENSE.urdf','universal_robots_ur5e/LICENSE','unitree_dex3_1/LICENSE','unitree_dex5_1/LICENSE']
const textures=new URL('workshop/textures/',root)
const assets=readdirSync(textures).filter(n=>/\.(webp|gz)$/.test(n)).sort().map(n=>
 '<script type="application/octet-stream" id="asset-'+n+'">'+to64(readFileSync(new URL(n,textures)),n.endsWith('.webp')?'image/webp':'application/octet-stream')+'</script>').join('')
const legal='<template id="robot-licenses">'+['robots/NOTICE.md','workshop/textures/README.md',...licenseFiles.map(p=>'robots/source/'+p)].map(p=>read(p).replaceAll('&','&amp;').replaceAll('<','&lt;')).join('\n')+'</template>'
const pouring=process.argv.includes('--pour')
const file=pouring?'robo-panda-pour.html':'robo-panda-dev.html'
const html=asset('desktop.html')
 // The single file embeds these assets and does not use HTTP cache keys.
 .replace(/(run\.css|service\.mjs)\?rev=[a-f0-9]+"/g,'$1"')
 .replace('<html ',pouring?'<html data-pouring="1" ':'<html ')
 .replace(/<link rel="(?:preload|modulepreload)"[^>]*>/g,'')
 .replaceAll('../../media/mark.svg',to64(read('media/mark.svg'),'image/svg+xml'))
 .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+asset(file)+'</style>')
 .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>'+asset(file)+'</script>')
 .replace('<script type="module" src="./service.mjs"></script>',()=>notices+legal+devices+assets+
   '<script id="pack" type="application/octet-stream">'+encoded+'</script>'+
   '<script type="importmap">'+JSON.stringify({imports})+'</script>'+
   '<script type="module">import "'+entry+'"</script>')
const output=new URL('.local/counter-serve/',root)
mkdirSync(output,{recursive:true})
writeFileSync(new URL(file,output),html)
console.log('Built .local/counter-serve/'+file,Buffer.byteLength(html),'bytes,',Object.keys(imports).length,'modules')
