const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../site/skycat-currency.js'),'utf8');
const fixed=Date.parse('2026-12-04T01:00:18.738Z');
class FixedDate extends Date{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}}
const snap={base:'KRW',source:'Frankfurter v2',fetchedAt:new Date(fixed).toISOString(),rates:{JPY:{date:'2026-12-04',rate:.12142},USD:{date:'2026-12-03',rate:.00075496}}};
function boot(origin='http://127.0.0.1:8765',pathname='/'){
 const handlers=new Map(),events=[];
 const ctx={Date:FixedDate,location:{origin,pathname},document:{addEventListener(n,fn){handlers.set(n,fn)},dispatchEvent(e){events.push(e.type)}},Event:class{constructor(type){this.type=type}}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {api:ctx.SkyCatCurrency,events,send(data){handlers.get('skycat:fx-dev02:rates')?.({detail:JSON.stringify(data)})}};
}
test('legacy without extension',()=>{const {api}=boot();assert.match(api.note('en'),/ECB/);assert.equal(api.format(32000,'ko'),'32,000원')});
test('live two published dates and original KRW',()=>{const {api,send,events}=boot();send({status:'LIVE',snapshot:snap});assert.equal(api.format(32000,'en'),'$24.16');assert.equal(api.value(32000,'ja'),3885);assert.equal(api.value(32000,'ko'),32000);assert.match(api.note('en'),/USD 2026-12-03 \/ JPY 2026-12-04/);assert.equal(events.length,1);send({status:'LIVE',snapshot:snap});assert.equal(events.length,1)});
test('invalid data and backwards date do not overwrite',()=>{const {api,send,events}=boot();send({status:'LIVE',snapshot:snap});for(const rate of [0,-1,'2']){const s=structuredClone(snap);s.rates.USD.rate=rate;send({status:'LIVE',snapshot:s})}const s=structuredClone(snap);s.rates.USD.date='2026-12-02';send({status:'LIVE',snapshot:s});assert.equal(api.rate('en'),.00075496);assert.equal(events.length,1)});
test('expired cache rejected',()=>{const {api,send}=boot();const s=structuredClone(snap);s.rates.USD.date='2026-11-26';send({status:'STALE_CACHE',snapshot:s});assert.match(api.note('en'),/ECB/)});
test('KRW only and budget units match',()=>{const {api,send}=boot();send({status:'KRW_ONLY',snapshot:null});assert.equal(api.displayLang('en'),'ko');assert.equal(api.value(32000,'en'),32000);assert.equal(api.format(32000,'ja'),'32,000원');assert.equal(api.toKRW(32000,'en'),32000);assert.match(api.note('en'),/KRW/)});
test('valid cache explicitly labelled',()=>{const {api,send}=boot();send({status:'CACHE',snapshot:snap});assert.match(api.note('en'),/Cached/);assert.equal(api.value(32000,'ja'),3885)});
test('public site ignores DEV bridge',()=>{const {api,send,events}=boot('https://chughwa-03.github.io');send({status:'LIVE',snapshot:snap});assert.match(api.note('en'),/ECB/);assert.equal(events.length,0)});

test('HTTPS DEV bridge accepts exact project pages and preserves KRW',()=>{for(const p of ['', 'index.html','index(order).html','goods.html']){const {api,send}=boot('https://chughwa-03.github.io','/SkyCatCafe-Chrome/'+p);assert.equal(api.format(32000,'en'),'32,000원');send({status:'LIVE',snapshot:snap});assert.equal(api.format(32000,'en'),'$24.16');assert.equal(api.value(32000,'ko'),32000);}});
test('official and other projects ignore DEV bridge',()=>{for(const p of ['/chunghwa-SkyCatCafe/','/SkyCatCafe-Chrome-other/','/SkyCatCafe-Chrome/admin.html']){const {api,send,events}=boot('https://chughwa-03.github.io',p);send({status:'LIVE',snapshot:snap});assert.equal(events.length,0);}});
