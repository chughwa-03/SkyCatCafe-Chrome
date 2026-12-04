import {createApiReader,CACHE_KEY} from './api-core.mjs';
import { createFx, convert, URL as FX_API_URL } from './fx-core.mjs';
import { createChromeController, allowedMessage, HOME, ALARM } from './chrome-core.mjs';
const getRates=createFx({storage:chrome.storage.local});
const controller=createChromeController({api:chrome,getRates});
const publicApi=createApiReader({base:new URL('api/',HOME).href,storage:{read:async()=> (await chrome.storage.local.get(CACHE_KEY))[CACHE_KEY],write:v=>chrome.storage.local.set({[CACHE_KEY]:v})}});
const apiCheck=async()=>{const r=await publicApi.check();console.log('[SKYCAT DEV04.1 API]',r);return r;};
const run=p=>p.catch(e=>console.error('[SKYCAT DEV04.1]',e));
// Register listeners synchronously before asynchronous initialization.
chrome.action.onClicked.addListener(()=>{run(controller.openHome());});
chrome.runtime.onInstalled.addListener(()=>{run(controller.cycle('installed'));run(apiCheck());});
chrome.runtime.onStartup.addListener(()=>{run(controller.cycle('startup'));run(apiCheck());});
chrome.alarms.onAlarm.addListener(alarm=>{run(controller.onAlarm(alarm));if(alarm.name===ALARM)run(apiCheck());});
chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(!allowedMessage(message,sender,chrome.runtime.id))return false;
  getRates().then(r=>sendResponse({status:r.status,snapshot:r.snapshot})).catch(()=>sendResponse({status:'KRW_ONLY',snapshot:null}));
  return true;
});
// A worker wake restores a missing alarm, without forcing a network request.
run(controller.ensureAlarm());
globalThis.skycatFxTest=async()=>{console.log('[SKYCAT FX DEV] GET',FX_API_URL);const r=await getRates({force:true});console.log('[SKYCAT FX DEV] status:',r.status);if(r.snapshot)console.table(Object.entries(r.snapshot.rates).map(([quote,row])=>({base:'KRW',quote,...row})));const sample=convert(32000,r.snapshot);console.table([sample]);console.log(r.status==='LIVE'?'LIVE_FETCH_PASS':'LIVE_FETCH_NOT_VERIFIED');return {...r,sample};};
globalThis.skycatChromeStatus=()=>controller.status();
globalThis.skycatChromeCheck=()=>controller.cycle('manual');
globalThis.skycatAlarmTest=()=>controller.scheduleTest();
globalThis.skycatNotifyTest=()=>controller.testNotification();
globalThis.skycatSeasonAlerts=value=>controller.setSeasonEnabled(value);
globalThis.skycatApiCheck=apiCheck;
globalThis.skycatApiStatus=()=>publicApi.status();
globalThis.skycatApiGet=name=>publicApi.get(name);
console.log('[SKYCAT DEV04.1] 준비 완료. await skycatApiCheck()');
