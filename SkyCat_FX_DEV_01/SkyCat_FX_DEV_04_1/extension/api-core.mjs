// DEV04: public snapshot reader; never mutates existing commerce or private state.
export const FILES=Object.freeze(['menu','goods','seasons','characters','events','notices','store','collections','rewards'].map(x=>x+'.json'));
export const CACHE_KEY='skycat.dev04.public-api.v1';
const MAX_BYTES=1024*1024, SCHEMA='1.0';
const enc=new TextEncoder();
const fail=(s)=>{throw new Error(s);};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4096;
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const arr=x=>Array.isArray(x);
const semver=x=>typeof x==='string'&&/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT/.test(x)&&Number.isFinite(Date.parse(x));
const localized=(x,complete=true)=>obj(x)&&Object.keys(x).length===3&&text(x.ko)&&['en','ja'].every(k=>text(x[k])||(!complete&&x[k]===null));
const asset=x=>x===null||typeof x==='string'&&/^(?:assets\/[a-zA-Z0-9_/-]+\.(?:webp|png|jpg|svg)|skycat-mascot\.png)$/.test(x)&&!x.includes('..');
const require=(ok,msg)=>{if(!ok)fail(msg);};
const eqSet=(a,b)=>arr(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
const parse=raw=>{require(typeof raw==='string'&&enc.encode(raw).length<=MAX_BYTES,'SIZE');return JSON.parse(raw);};
export async function sha256(raw){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof raw==='string'?enc.encode(raw):raw)),n=>n.toString(16).padStart(2,'0')).join('');}
function manifest(raw){const m=parse(raw);require(obj(m)&&m.schemaVersion===SCHEMA&&semver(m.dataVersion)&&date(m.updatedAt)&&semver(m.webVersion)&&semver(m.extensionVersion)&&semver(m.minSupportedExtensionVersion),'MANIFEST');require(eqSet(m.endpoints,['version.json',...FILES])&&obj(m.hashes)&&eqSet(Object.keys(m.hashes),FILES)&&FILES.every(f=>/^[a-f0-9]{64}$/.test(m.hashes[f])),'MANIFEST_FILES');return m;}
function list(d,filename){require(arr(d.items),'ITEMS:'+filename);const ids=new Set();for(const r of d.items){require(obj(r)&&typeof r.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(r.id)&&!ids.has(r.id),'ID:'+filename);ids.add(r.id);}return ids;}
const seasons=['spring','summer','autumn','winter'];
const versionCmp=(a,b)=>{const aa=a.split('.').map(Number),bb=b.split('.').map(Number);return (aa[0]-bb[0])||(aa[1]-bb[1])||(aa[2]-bb[2]);};
export async function validateSnapshot(raws){
 require(obj(raws)&&eqSet(Object.keys(raws),['version.json',...FILES]),'SNAPSHOT_FILES');const m=manifest(raws['version.json']);const d={};
 for(const f of FILES){require(await sha256(raws[f])===m.hashes[f],'HASH:'+f);const x=parse(raws[f]);require(obj(x)&&x.schemaVersion===SCHEMA&&x.dataVersion===m.dataVersion&&x.updatedAt===m.updatedAt,'ENVELOPE:'+f);d[f.slice(0,-5)]=x;}
 const ids={};for(const n of Object.keys(d).filter(x=>x!=='store'))ids[n]=list(d[n],n);
 require(d.menu.items.length===32&&d.goods.items.length===83,'CATALOG_COUNT');
 require(eqSet([...ids.seasons],seasons),'SEASONS');require(d.characters.items.length===8,'CHARACTERS');
 for(const x of d.menu.items){require(localized(x.name)&&localized(x.description)&&int(x.price,1)&&x.currency==='KRW'&&x.status==='active'&&x.season==='common'&&asset(x.image)&&x.image!==null&&obj(x.options),'MENU:'+x.id);}
 require(arr(d.menu.sets)&&d.menu.sets.every(x=>localized(x.name)&&int(x.discountKRW)&&arr(x.menuIds)&&x.menuIds.every(id=>ids.menu.has(id))),'SETS');
 const original=d.goods.items.filter(x=>x.season==='common');require(original.length===51,'ORIGINAL_GOODS');
 for(const x of d.goods.items){const planned=x.status==='planned';require(['active','inactive','planned'].includes(x.status)&&localized(x.name,!planned)&&localized(x.description,!planned)&&int(x.price,1)&&x.currency==='KRW'&&['common',...seasons].includes(x.season)&&ids.collections.has(x.collectionId)&&(x.characterId===null||ids.characters.has(x.characterId))&&asset(x.image)&&obj(x.imagePosition)&&int(x.imagePosition.x,0,100)&&int(x.imagePosition.y,0,100)&&arr(x.components)&&x.components.every(id=>ids.goods.has(id)&&id!==x.id),'GOODS:'+x.id);require(planned?x.demoStock===null&&x.image===null:x.image!==null&&int(x.demoStock),'GOODS_STATUS:'+x.id);}
 for(const s of seasons)require(d.goods.items.filter(x=>x.season===s&&x.status==='planned').length===8,'SEASON_COUNT:'+s);
 for(const x of d.seasons.items)require(localized(x.name)&&x.timezone==='Asia/Seoul'&&ids.characters.has(x.characterId)&&x.enabled===true&&x.theme?.applyWebRedesign===false,'SEASON:'+x.id);
 for(const x of d.characters.items)require(localized(x.name)&&localized(x.description)&&asset(x.image)&&asset(x.pixelImage)&&(x.baseCharacterId===null||ids.characters.has(x.baseCharacterId)),'CHARACTER:'+x.id);
 for(const x of d.events.items)require(localized(x.title,false)&&localized(x.description,false)&&x.enabled===false&&ids.seasons.has(x.season)&&arr(x.relatedGoodsIds)&&x.relatedGoodsIds.every(id=>ids.goods.has(id))&&arr(x.relatedMenuIds)&&x.relatedMenuIds.every(id=>ids.menu.has(id))&&(x.rewardId===null||ids.rewards.has(x.rewardId)),'EVENT:'+x.id);
 for(const x of d.notices.items)require(localized(x.title)&&localized(x.content)&&x.notify===false,'NOTICE:'+x.id);
 const store=d.store.data;require(obj(store)&&localized(store.name)&&localized(store.description)&&localized(store.slogan)&&store.demoMode===true&&store.baseCurrency==='KRW'&&eqSet(store.languages,['ko','en','ja'])&&store.contact===null&&asset(store.logo),'STORE');
 require(d.collections.items.length===6,'COLLECTION_COUNT');for(const x of d.collections.items){require(localized(x.name)&&eqSet(x.goodsIds,d.goods.items.filter(g=>x.season==='all'||x.season===g.season).map(g=>g.id))&&(x.badgeId===null||ids.rewards.has(x.badgeId)),'COLLECTION:'+x.id);}
 for(const x of d.goods.items)require(d.collections.items.find(c=>c.id===x.collectionId)?.goodsIds.includes(x.id),'GOODS_COLLECTION:'+x.id);
 for(const x of d.rewards.items)require(localized(x.name,false)&&localized(x.description,false)&&int(x.requiredCount,1)&&x.enabled===false&&(x.collectionId===null||ids.collections.has(x.collectionId)),'REWARD:'+x.id);
 const r=d.rewards,shop=r.petShop?.items;require(r.petShop?.enabled===false&&arr(shop)&&shop.length===64&&new Set(shop.map(x=>x.id)).size===64&&shop.reduce((a,x)=>a+x.priceCC,0)===10640,'PET_SHOP');
 for(const x of shop)require(/^[FTDCB]\d{2}$/.test(x.id)&&localized(x.name,false)&&localized(x.description,false)&&int(x.priceCC)&&x.enabled===false&&x.status==='planned'&&['common',...seasons].includes(x.season)&&['food','toy','furniture','clothing','background'].includes(x.category)&&x.consumable===(x.category==='food')&&asset(x.assetRef)&&(x.category==='clothing'?['head','neck','body','back'].includes(x.slot):x.slot===null)&&(x.category!=='food'||int(x.effect?.satiety,1,100)),'PET_ITEM:'+x.id);
 for(const [cat,n] of Object.entries({food:12,toy:12,furniture:16,clothing:16,background:8}))require(shop.filter(x=>x.category===cat).length===n,'SHOP_COUNT:'+cat);
 for(const s of seasons)require(shop.filter(x=>x.season===s).length===7,'SHOP_SEASON:'+s);
 require(r.petEconomy?.initialCC===300&&r.petEconomy.levelUpCC===50&&r.petEconomy.enabled===false,'ECONOMY');const g=r.miniGameRules;require(g?.dailyLimit===5&&g.dailyMaxCC===500&&g.resetTime==='09:00'&&g.timezone==='Asia/Seoul'&&g.enabled===false&&g.carryOver===false&&arr(g.games)&&g.games.length===5&&new Set(g.games.map(x=>x.id)).size===5&&g.games.every(x=>x.enabled===false&&x.minCC===10&&int(x.maxCC,10,100)&&x.scoreFormula===null),'GAME_RULES');
 return {manifest:m,data:d};
}
export function createApiReader({base,storage,fetcher=globalThis.fetch,now=Date.now,timeoutMs=10000,retries=2,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
 const root=new URL(base);require(root.pathname.endsWith('/api/')&&!root.search&&!root.hash,'BASE');let pending,active,last={status:'NOT_CHECKED',dataVersion:null};
 async function request(file){require(['version.json',...FILES].includes(file),'FILE');let error;for(let i=0;i<=retries;i++){
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{const res=await fetcher(new URL(file,root).href,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});if(!res.ok){const e=new Error('HTTP_'+res.status+':'+file);e.retry=[429,500,502,503,504].includes(res.status);throw e;}const bytes=new Uint8Array(await res.arrayBuffer());require(bytes.byteLength<=MAX_BYTES,'SIZE:'+file);const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);require(await sha256(bytes)===await sha256(raw),'UTF8:'+file);return raw;}
  catch(e){error=e;if(e.retry===false||i===retries)break;}finally{clearTimeout(timer);}await delay(250*2**i);
 }throw error;}
 async function restore(){if(active)return active;try{const record=await storage.read();if(record){const checked=await validateSnapshot(record.raws);active={raws:record.raws,...checked};}}catch{}return active;}
 function check(){if(pending)return pending;pending=(async()=>{await restore();const start=now();try{const first=await request('version.json'),m=manifest(first);if(active){require(versionCmp(m.dataVersion,active.manifest.dataVersion)>=0,'VERSION_ROLLBACK');if(m.dataVersion===active.manifest.dataVersion){require(first===active.raws['version.json'],'VERSION_REUSED');last={status:'VERIFIED_CACHE',dataVersion:m.dataVersion,checkedAt:new Date(now()).toISOString(),durationMs:now()-start,verifiedFiles:10,networkFiles:1,error:null};return {...last};}}
 const parts=await Promise.allSettled(FILES.map(request));const failed=parts.find(x=>x.status==='rejected');if(failed)throw failed.reason;const raws={'version.json':first,...Object.fromEntries(FILES.map((f,i)=>[f,parts[i].value]))};const verified=await validateSnapshot(raws);require(await request('version.json')===first,'VERSION_CHANGED_DURING_FETCH');await storage.write({raws});active={raws,...verified};last={status:'VERIFIED',dataVersion:m.dataVersion,checkedAt:new Date(now()).toISOString(),durationMs:now()-start,verifiedFiles:10,networkFiles:11,error:null};return {...last};
 }catch(e){last={status:active?'STALE_CACHE':'BASELINE',dataVersion:active?.manifest.dataVersion??null,checkedAt:new Date(now()).toISOString(),durationMs:now()-start,verifiedFiles:active?10:0,networkFiles:null,error:String(e?.message||e)};return {...last};}})().finally(()=>pending=undefined);return pending;}
 async function get(name){require(['version',...FILES.map(x=>x.slice(0,-5))].includes(name),'DATASET');await restore();return active?structuredClone(name==='version'?active.manifest:active.data[name]):null;}
 return {check,get,status:()=>({...last})};
}
