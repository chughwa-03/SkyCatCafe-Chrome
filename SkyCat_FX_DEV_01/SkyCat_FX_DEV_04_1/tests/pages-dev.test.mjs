import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {HOME,allowedPage} from '../extension/chrome-core.mjs';
import {createApiReader} from '../extension/api-core.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('Pages HTTPS project path requests only the ten JSON files',async()=>{
 const calls=[];let saved;
 const reader=createApiReader({base:new URL('api/',HOME).href,storage:{read:async()=>saved,write:async v=>{saved=v}},fetcher:async url=>{assert(url.startsWith(HOME+'api/'));const file=url.split('/').at(-1);calls.push(file);return new Response(read('site/api/'+file));},retries:0});
 assert.equal((await reader.check()).status,'VERIFIED');assert.equal(calls.length,11);assert.equal((await reader.check()).status,'VERIFIED_CACHE');assert.equal(calls.length,12);assert.equal((await reader.get('goods')).items.length,83);
});
test('manifest exact project scope, no localhost host permission, admin and other projects rejected',()=>{
 const m=JSON.parse(read('extension/manifest.json'));assert.deepEqual(m.permissions,['storage','alarms','notifications']);assert.deepEqual(m.host_permissions,['https://api.frankfurter.dev/*','https://chughwa-03.github.io/*']);assert.deepEqual(m.content_scripts[0].matches,[HOME+'*']);assert(allowedPage(HOME+'index%28order%29.html'));assert(!allowedPage(HOME+'admin.html'));assert(!allowedPage('https://chughwa-03.github.io/chunghwa-SkyCatCafe/'));
});
test('shared DEV locale survives new page contexts without touching existing LIVE keys',()=>{
 const local=new Map([['skycat:locale:v1','ja'],['skycat:goods:v2:state','LIVE_SENTINEL']]);const session=new Map();const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))});
 const page=()=>{const context=vm.createContext({localStorage:storage(local),sessionStorage:storage(session),addEventListener(){}});vm.runInContext(read('site/skycat-locale.js'),context);return context.SkyCatLocale;};
 assert.equal(page().read(),'ko');for(const lang of ['en','ja','ko']){page().save(lang);assert.equal(page().read(),lang);}
 assert.equal(local.get('skycat:locale:v1'),'ja');assert.equal(local.get('skycat:goods:v2:state'),'LIVE_SENTINEL');assert.match(read('site/goods.js'),/let lang=sharedLocale\?\.read\(\) \|\| 'ko'/);assert.match(read('site/inder(order_Java).js'),/SkyCatLocale\?\.read\(\)/);
});
