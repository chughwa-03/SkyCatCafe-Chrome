export const HOME = 'https://chughwa-03.github.io/SkyCatCafe-Chrome/';
export const ALARM = 'skycat.dev03.hourly';
export const TEST_ALARM = 'skycat.dev03.test-once';
export const STATE_KEY = 'skycat.dev03.chrome.v1';
export function allowedPage(raw) {
  try { const u = new URL(raw); return u.origin === new URL(HOME).origin &&
    ['', 'index.html', 'index(order).html', 'goods.html'].some(p => decodeURIComponent(u.pathname) === new URL(HOME).pathname + p); }
  catch { return false; }
}
export function allowedMessage(message, sender, id) {
  return message?.type === 'SKYCAT_FX_DEV02_GET' && Object.keys(message).length === 1 &&
    sender.id === id && sender.frameId === 0 && allowedPage(sender.url);
}
export function seasonAt(ms) {
  const d = new Date(ms + 9*3600000), m = d.getUTCMonth()+1, y = d.getUTCFullYear();
  return m <= 2 ? `${y-1}-winter` : m <= 5 ? `${y}-spring` : m <= 8 ? `${y}-summer` : m <= 11 ? `${y}-autumn` : `${y}-winter`;
}
const SEASON_KO = {spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'};
export function createChromeController({api, getRates, now=Date.now, log=console}) {
  const storage=api.storage.local;
  let tail=Promise.resolve();
  const serial=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
  const read=async()=>{
    const v=(await storage.get(STATE_KEY))[STATE_KEY]||{};
    return {...v,seasonEnabled:v.seasonEnabled===true,seasonKey:typeof v.seasonKey==='string'?v.seasonKey:null,
      history:Array.isArray(v.history)?v.history.filter(x=>typeof x==='string').slice(-32):[]};
  };
  const write=v=>storage.set({[STATE_KEY]:v});
  let alarmPending;
  function ensureAlarm(){
    if(alarmPending)return alarmPending;
    alarmPending=(async()=>{const existing=await api.alarms.get(ALARM);
      if (!existing || existing.periodInMinutes!==60) await api.alarms.create(ALARM,{delayInMinutes:60,periodInMinutes:60});
      return api.alarms.get(ALARM);})().finally(()=>{alarmPending=undefined;});
    return alarmPending;
  }
  async function notify(id,title,message){
    try {if (await api.notifications.getPermissionLevel()!=='granted') return 'BLOCKED';
      await api.notifications.create(id,{type:'basic',iconUrl:api.runtime.getURL('icons/icon-128.png'),title,message});return 'REQUESTED';}
    catch(e){log.warn('NOTIFICATION_ERROR',String(e));return 'ERROR';}
  }
  async function cycle(reason='manual'){
    return serial(async()=>{
      await ensureAlarm();
      let result;
      try {result=await getRates();} catch(e){result={status:'KRW_ONLY',snapshot:null,error:String(e)};}
      const v=await read(), current=seasonAt(now());
      const id='season:'+current, previous=v.seasonKey;
      if(!previous || seasonOrder(current)>seasonOrder(previous))v.seasonKey=current;
      v.lastCheck={reason,at:new Date(now()).toISOString(),fxStatus:result.status,error:result.error||null};
      // First run is baseline; opt-out never sends backlogged notifications.
      // Persist event before OS notification to prioritize no duplicate on restart.
      const changed=previous && previous!==current;
      const forward=changed && seasonOrder(current)>seasonOrder(previous);
      const shouldNotify=forward && v.seasonEnabled && !v.history.includes(id);
      if(shouldNotify) v.history=[...v.history,id].slice(-32);
      await write(v);
      if(shouldNotify){v.lastSeasonNotification=await notify(id,'SKY CAT CAFE · 시즌 변경',`${SEASON_KO[current.split('-')[1]]} 시즌이 시작되었습니다.`);await write(v);}
      log.log('[SKYCAT DEV03] CHECK',v.lastCheck,'season',current);
      return {state:v,fxStatus:result.status};
    });
  }
  function seasonOrder(key){const [y,s]=key.split('-');return Number(y)*4+['spring','summer','autumn','winter'].indexOf(s);}
  function setSeasonEnabled(value){if(typeof value!=='boolean')throw Error('BOOLEAN_REQUIRED');return serial(async()=>{const v=await read();v.seasonEnabled=value;const current=seasonAt(now());if(!v.seasonKey||seasonOrder(current)>seasonOrder(v.seasonKey))v.seasonKey=current;await write(v);return v;});}
  function testNotification(){return serial(async()=>{
    const v=await read();const t=now();if(Number.isFinite(v.lastTestAt)&&t-v.lastTestAt<60000)return {status:'THROTTLED'};
    v.lastTestAt=t;await write(v);const status=await notify('skycat.dev03.test','SKY CAT CAFE · 테스트 알림','Chrome 알림 기능 테스트입니다. 실제 신규 굿즈 공지가 아닙니다.');
    return {status};
  });}
  async function scheduleTest(){return serial(async()=>{const existing=await api.alarms.get(TEST_ALARM);if(!existing)await api.alarms.create(TEST_ALARM,{delayInMinutes:1});return api.alarms.get(TEST_ALARM);});}
  async function onAlarm(alarm){if(alarm.name===ALARM)return cycle('hourly-alarm');if(alarm.name===TEST_ALARM)return cycle('test-alarm');}
  async function status(){return {version:api.runtime.getManifest().version,alarm:await api.alarms.get(ALARM),testAlarm:await api.alarms.get(TEST_ALARM),state:await read(),notificationPermission:await api.notifications.getPermissionLevel()};}
  function openHome(){return api.tabs.create({url:HOME});}
  return {ensureAlarm,cycle,setSeasonEnabled,testNotification,scheduleTest,onAlarm,status,openHome};
}
