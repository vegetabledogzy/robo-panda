import {writeFileSync,renameSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {root,read,archive,modules} from './runtime.mjs';

const {files,encoded} = archive();
let pack = encoded;
const model = Buffer.from(read('src/panda.xml.in'));
if (!model.equals(files['model.xml'])) {
  files['model.xml'] = model;
  const index = Buffer.from(JSON.stringify(Object.entries(files).map(([k,v])=>[k,v.length])));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(index.length);
  pack = gzipSync(Buffer.concat([size,index,...Object.values(files)]),{level:6}).toString('base64');
}
let html = read('src/shell.html');
for (const k of modules) html=html.replace('__'+k.toUpperCase()+'__',()=>read('src/'+k+'.js'));
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// The standalone app contains no Extra assets. Keep their attribution in the
// repository without changing the bytes pinned by both benchmark runners.
const coreNotice = read('NOTICE.md').split(/(?=^## )/m)
  .filter(section => !section.startsWith('## Extra 01\n')).join('');
const notices = [coreNotice,read('licenses/three-MIT.txt'),read('licenses/Apache-2.0.txt')].join('\n');
html=html.replace('__PACK__',()=>pack).replace(/<\/body>(?=\s*<\/html>\s*$)/,()=>'<template id="licenses">'+escape(notices)+'</template></body>');
if (process.argv.includes('--check')) {
  if (read('sim.html')!==html) throw Error('sim.html is stale. Run node tools/build.mjs');
} else {
  writeFileSync(new URL('sim.html.tmp',root),html);
  renameSync(new URL('sim.html.tmp',root),new URL('sim.html',root));
}
console.log('Standalone MuJoCo app verified',Buffer.byteLength(html),'bytes');
