import test from 'node:test';
import assert from 'node:assert/strict';
import { createFx, validateRates, convert, CACHE_KEY } from '../extension/fx-core.mjs';
const now = Date.parse('2026-12-04T01:00:00Z');
// Synthetic data ONLY; never used in the live extension.
const rows = [{date:'2026-12-03',base:'KRW',quote:'USD',rate:0.0007},{date:'2026-12-02',base:'KRW',quote:'JPY',rate:0.105}];
const setup = (fetchFn, initial = {}, time = () => now) => {
 const state = {...initial};
 const storage = {get: async k => ({[k]:state[k]}), set: async v => Object.assign(state,v)};
 return {state, get:createFx({fetchFn, storage, now:time, sleep:async()=>{}})};
};
const response = data => ({ok:true,json:async()=>data});
test('valid two currencies and KRW conversion',()=>assert.deepEqual(convert(32000,validateRates(rows,now)),{KRW:32000,USD:'22.40',JPY:3360}));
test('reject missing, duplicate, wrong base, zero, string, impossible/future/old date',()=>{
 for(const bad of [[rows[0]],[rows[0],rows[0]], [{...rows[0],base:'USD'},rows[1]],[{...rows[0],rate:0},rows[1]],[{...rows[0],rate:'0.1'},rows[1]],[{...rows[0],date:'2026-11-31'},rows[1]],[{...rows[0],date:'2026-12-05'},rows[1]],[{...rows[0],date:'2026-11-26'},rows[1]]]) assert.throws(()=>validateRates(bad,now));
});
test('fetch, store, 24h cache, and duplicate concurrent call',async()=>{
 let calls=0; const {state,get}=setup(async()=>{calls++;return response(rows)});
 const [a,b]=await Promise.all([get(),get()]); assert.equal(a.status,'LIVE');assert.equal(b.status,'LIVE');assert.equal(calls,1);assert.ok(state[CACHE_KEY]);assert.equal((await get()).status,'CACHE');assert.equal(calls,1);
});
test('failed API retries twice and falls back to valid cache',async()=>{
 let calls=0;const old=validateRates(rows,now-86400000);const {get,state}=setup(async()=>{calls++;throw Error('offline')},{[CACHE_KEY]:old});
 const result=await get();assert.equal(result.status,'STALE_CACHE');assert.equal(calls,3);assert.deepEqual(state[CACHE_KEY],old);
});
test('expired cache -> KRW only',async()=>{
 const old=validateRates(rows,now); const {get}=setup(async()=>{throw Error('offline')},{[CACHE_KEY]:old},()=>now+8*86400000);const result=await get();assert.equal(result.status,'KRW_ONLY');assert.deepEqual(convert(32000,result.snapshot),{KRW:32000,USD:null,JPY:null});
});
test('malformed new data does not overwrite cache',async()=>{
 const old=validateRates(rows,now-86400000);const {state,get}=setup(async()=>response([{...rows[0],rate:-1},rows[1]]),{[CACHE_KEY]:old});assert.equal((await get()).status,'STALE_CACHE');assert.deepEqual(state[CACHE_KEY],old);
});
test('HTTP 404 does not retry',async()=>{let calls=0;const {get}=setup(async()=>{calls++;return {ok:false,status:404}});assert.equal((await get()).status,'KRW_ONLY');assert.equal(calls,1)});
test('manual refresh cooldown',async()=>{let calls=0;const {get}=setup(async()=>{calls++;return response(rows)});assert.equal((await get({force:true})).status,'LIVE');assert.equal((await get({force:true})).status,'CACHE_THROTTLED');assert.equal(calls,1)});
