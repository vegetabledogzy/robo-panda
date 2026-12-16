// The checked-in standalone HTML doubles as the offline dependency archive.
// No npm install, network access or implicit execution of code from the page.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

export const root = new URL('../', import.meta.url);
export const read = name => readFileSync(new URL(name, root), 'utf8');
export const modules = ['lang','sim-ui','catalog','task-en','scene','lite','motion','judge','display','session','input'];
export const digest = data => createHash('sha256').update(data).digest('hex');
export function archive() {
  const match = read('sim.html').match(/id="pack" type="application\/octet-stream">([a-z0-9+/=]+)</i);
  if (!match) throw Error('Missing dependency pack. Restore sim.html from Git.');
  const raw = gunzipSync(Buffer.from(match[1], 'base64'), {maxOutputLength: 64*1024*1024});
  const offset = 4 + raw.readUInt32LE(0);
  const directory = JSON.parse(raw.subarray(4, offset).toString());
  const files = Object.create(null);
  let pos = offset;
  for (const [name, size] of directory) {
    if (!Number.isSafeInteger(size) || size < 0 || files[name] || pos+size>raw.length) throw Error('Bad pack');
    files[name] = raw.subarray(pos,pos+size);
    pos += size;
  }
  const lock = JSON.parse(read('tools/assets.lock.json'));
  for (const [name, data] of Object.entries(files)) {
    if (name !== 'model.xml' && lock[name] !== digest(data)) throw Error('Unverified dependency: '+name);
  }
  if (pos!==raw.length || !files['model.xml'] || Object.keys(files).length!==Object.keys(lock).length+1)
    throw Error('Incomplete dependency pack');
  return {files, encoded:match[1]};
}

export async function simulator(extension) {
  const {files} = archive();
  mkdirSync(new URL('.local/',root),{recursive:true});
  const moduleURL = new URL('.local/mujoco.mjs',root);
  writeFileSync(moduleURL, files.engine);
  const {default:init} = await import(moduleURL.href);
  const mj = await init();
  const fs = mj.FS;
  fs.mkdir('/working');
  fs.mount(mj.MEMFS,{root:'.'},'/working');
  fs.mkdir('/working/assets');
  for(const [name,data] of Object.entries(files)) {
    if (name.startsWith('assets/')) fs.writeFile('/working/'+name,data);
  }
  // Only project sources are evaluated. The module is shared with the browser.
  const code = ['lang','catalog','task-en','scene','lite','motion','judge'].map(k=>read('src/'+k+'.js')).join('\n');
  const api = new Function('mj','source','extension', `"use strict"; let m,d;
    ${code}
    modelSource = source;
    if(typeof extension==='function'){
      const kit=extension({bi,rand,shuffled,pantry,taskIds,catalog,layout:liteLayout,specs:liteSpecs});
      const sample=observeLite;
      liteLayout=kit.layout;liteSpecs=kit.specs;
      observeLite=(hits,x)=>{sample(hits,x);kit.observe(trial,stats)};
    }else if(extension){
      liteLayout=extension.layout;
      liteSpecs=extension.specs;
      observeLite=()=>extension.observe(trial,stats,items,d);
      judgeLite=()=>extension.judge(trial,stats);
    }
    return {catalog,taskIds,drawTrial,parseRun,objective,summary,prepare, makeTrial, issue, home, advance, verdict, sceneXML, atHome,
      state: () => ({m,d,trial,arms,items,stats,tick}),
      dispose: () => {d?.delete();m?.delete()}};
  `)(mj, read('src/panda.xml.in'), extension);
  return {mj,...api};
}
