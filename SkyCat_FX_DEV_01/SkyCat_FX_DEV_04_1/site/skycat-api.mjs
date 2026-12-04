import {createApiReader, CACHE_KEY} from './skycat-api-core.mjs';
// Same-origin read-only DEV catalog. Separate from existing shopping data.
const root=new URL('./',import.meta.url);
const allowed=['http://127.0.0.1:8765/','https://chughwa-03.github.io/SkyCatCafe-Chrome/'].includes(root.href) && location.origin===root.origin && ['','index.html','index(order).html','goods.html','admin.html'].some(p=>decodeURIComponent(location.pathname)===root.pathname+p);
let dbPromise;
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open('skycat-chrome-dev-public-api-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('snapshots');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('IDB_BLOCKED'));}).catch(e=>{dbPromise=undefined;throw e;});return dbPromise;}
const compare=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return (x[0]-y[0])||(x[1]-y[1])||(x[2]-y[2]);};
const storage={
 async read(){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('snapshots','readonly'),q=tx.objectStore('snapshots').get(CACHE_KEY);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});},
 async write(value){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('snapshots','readwrite'),s=tx.objectStore('snapshots'),q=s.get(CACHE_KEY);let problem;tx.oncomplete=()=>resolve();tx.onabort=()=>reject(problem||tx.error||Error('IDB_ABORT'));q.onsuccess=()=>{try{const old=q.result?.raws?.['version.json'],next=value.raws['version.json'];if(old){let prior;try{prior=JSON.parse(old).dataVersion;}catch{}if(typeof prior==='string'&&/^\d+\.\d+\.\d+$/.test(prior)){const order=compare(JSON.parse(next).dataVersion,prior);if(order<0||order===0&&old!==next)throw Error('IDB_VERSION_CONFLICT');}}s.put(value,CACHE_KEY);}catch(e){problem=e;tx.abort();}};});}
};
if(allowed){
 const reader=createApiReader({base:new URL('api/',root).href,storage});
 const check=async()=>{const result=await reader.check();console.info('[SKYCAT DEV04.1 API]',result);return result;};
 // No DOM injection or product changes. These read-only methods are for later feature integration and QA.
 globalThis.SkyCatPublicApi=Object.freeze({check,status:reader.status,get:reader.get});
 check().catch(e=>console.warn('[SKYCAT DEV04.1 API]',e.message));
}
