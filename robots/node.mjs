import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const get=name=>JSON.parse(gunzipSync(readFileSync(new URL('packs/'+name+'.gz',import.meta.url))))
export const {manifest,rigs}=get('rigs')
export function loadAssets(mj){
 for(const part of new Set(Object.values(rigs).flatMap(r=>r.parts)))for(const [file,b] of Object.entries(get(part)))mj.FS.writeFile('/working/assets/'+file,Buffer.from(b,'base64'))
}

