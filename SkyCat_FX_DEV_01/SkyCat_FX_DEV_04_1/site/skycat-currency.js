/* V26.1 — The one source for customer-facing exchange rates. All stored values are KRW. */
(function(root){
  'use strict';
  const legacyDate='2026-11-17';
  const legacySource='https://www.ecb.europa.eu/stats/exchange/eurofxref/shared/pdf/2026/11/20261117.pdf';
  const legacyRates=Object.freeze({ko:1,en:1.0989/1468.36,ja:175.05/1468.36});
  const codes=Object.freeze({ko:'KRW',en:'USD',ja:'JPY'});
  let path='';try{path=decodeURIComponent(root.location?.pathname||'');}catch{}
  const isPagesDev=root.location?.origin==='https://chughwa-03.github.io' && /^\/SkyCatCafe-Chrome\/(?:index\.html|index\(order\)\.html|goods\.html)?$/.test(path);
  let state = {status:isPagesDev?'KRW_ONLY':'LEGACY', snapshot:null};
  const DAY = 86400000;
  const day = value => {
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
    const ms=Date.parse(value+'T00:00:00Z');
    return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms/DAY:NaN;
  };
  function validSnapshot(s, now=Date.now()){
    if(s?.base!=='KRW'||s.source!=='Frankfurter v2')return false;
    const ts=Date.parse(s.fetchedAt);
    if(!Number.isFinite(ts)||ts>now)return false;
    const today=day(new Date(now+9*3600000).toISOString().slice(0,10));
    return ['USD','JPY'].every(c=>{
      const row=s.rates?.[c],age=today-day(row?.date);
      return Number.isFinite(row?.rate)&&row.rate>0&&Number.isFinite(age)&&age>=0&&age<=7;
    });
  }
  function snapshot(){return validSnapshot(state.snapshot)?state.snapshot:null;}
  function displayLang(lang){
    return state.status!=='LEGACY'&&!snapshot()?'ko':(['ko','en','ja'].includes(lang)?lang:'ko');
  }
  function activeRates(){
    const s=snapshot();
    return state.status==='LEGACY'?legacyRates:s?{ko:1,en:s.rates.USD.rate,ja:s.rates.JPY.rate}:{ko:1,en:1,ja:1};
  }
  function rate(lang){return activeRates()[displayLang(lang)]||1;}
  function applyResult(result){
    if(!result||!['LIVE','CACHE','STALE_CACHE','CACHE_THROTTLED','KRW_ONLY'].includes(result.status))return false;
    if(result.status!=='KRW_ONLY'&&!validSnapshot(result.snapshot))return false;
    const before=snapshot();
    if(before&&result.status!=='KRW_ONLY'&&['USD','JPY'].some(c=>result.snapshot.rates[c].date<before.rates[c].date))return false;
    const next={status:result.status,snapshot:result.status==='KRW_ONLY'?null:JSON.parse(JSON.stringify(result.snapshot))};
    if(JSON.stringify(state)===JSON.stringify(next))return false;
    state=next;
    return true;
  }
  function value(krw,lang){
    const precision=displayLang(lang)==='en'?100:1;
    return Math.round(Number(krw)*rate(lang)*precision)/precision;
  }
  function toKRW(amount,lang){return Math.round(Number(amount)/rate(lang));}
  function format(krw,lang='ko'){
    const amount=value(krw,lang);
    lang=displayLang(lang);
    if(lang==='en')return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amount);
    if(lang==='ja')return new Intl.NumberFormat('ja-JP',{style:'currency',currency:'JPY'}).format(amount);
    return amount.toLocaleString('ko-KR')+'원';
  }
  function text(raw,lang){
    if(typeof raw!=='string'||lang==='ko')return raw;
    return raw.replace(/₩\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:KRW|ウォン|원)/g,(_,a,b)=>format(Number((a||b).replace(/,/g,'')),lang));
  }
  function note(lang){
    const s=snapshot();
    if(state.status==='LEGACY'){
      if(lang==='en')return 'USD estimate · ECB reference rate '+legacyDate+' · Rounded totals may differ. Demo only; base prices remain KRW.';
      if(lang==='ja')return '日本円換算（目安）・ECB基準 '+legacyDate+'・端数処理により合計に差が生じる場合があります。体験用・基準価格は韓国ウォン。';
      return '기준 통화 KRW · 영어·일본어 가격은 '+legacyDate+' ECB 기준 환산 금액입니다.';
    }
    if(!s)return lang==='en'?'Exchange rate unavailable · Prices shown in KRW.':lang==='ja'?'為替情報を取得できません・韓国ウォン表示。':'환율 사용 불가 · 원화 기준 가격을 표시합니다.';
    const cached=state.status!=='LIVE';
    const dates='USD '+s.rates.USD.date+' / JPY '+s.rates.JPY.date;
    if(lang==='en')return 'Frankfurter v2 · '+dates+' · '+(cached?'Cached reference rates':'Reference rates')+' · Estimate only; base prices remain KRW.';
    if(lang==='ja')return 'Frankfurter v2・'+dates+'・'+(cached?'保存済み参考レート':'参考レート')+'・基準価格は韓国ウォン。';
    return 'Frankfurter v2 · '+dates+' · '+(cached?'저장된 참고 환율':'참고 환율')+' · 기준 가격 KRW 유지';
  }
  function updateNote(doc,lang){const el=doc.getElementById('skycat-currency-note');if(el)el.textContent=note(lang);}
  const api=Object.freeze({
    get date(){const s=snapshot();return state.status==='LEGACY'?legacyDate:s?.rates.USD.date??null;},
    get source(){return state.status==='LEGACY'?legacySource:snapshot()?.source??null;},
    get rates(){return Object.freeze({...activeRates()});},
    codes,rate,value,toKRW,format,text,note,updateNote,displayLang
  });
  // DEV only: public rate data (not a privilege or authentication boundary).
  if((isPagesDev||root.location?.origin==='http://127.0.0.1:8765')&&root.document?.addEventListener){
    root.document.addEventListener('skycat:fx-dev02:rates',event=>{
      if(typeof event.detail!=='string'||event.detail.length>4096)return;
      try {
        if(applyResult(JSON.parse(event.detail)))
          root.document.dispatchEvent(new Event('skycat:fx-dev02:changed'));
      }catch{}
    });
  }
  root.SkyCatCurrency=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
