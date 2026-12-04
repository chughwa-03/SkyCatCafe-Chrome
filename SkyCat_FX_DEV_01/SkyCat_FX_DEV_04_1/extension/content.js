(() => {
  'use strict';
  const home = new URL('https://chughwa-03.github.io/SkyCatCafe-Chrome/');
  if (location.origin !== home.origin ||
      !['','index.html','index(order).html','goods.html'].some(p => decodeURIComponent(location.pathname) === home.pathname + p) ||
      window.top !== window) return;
  let busy = false;
  async function refresh() {
    if (busy) return;
    busy = true;
    let result;
    try {
      result = await chrome.runtime.sendMessage({type:'SKYCAT_FX_DEV02_GET'});
      if (!result) throw new Error('NO_RESPONSE');
    } catch { result = {status:'KRW_ONLY',snapshot:null}; }
    finally { busy = false; }
    document.dispatchEvent(new CustomEvent('skycat:fx-dev02:rates', {
      detail: JSON.stringify(result)
    }));
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local' && Object.hasOwn(changes,'skycat.dev.fx.v1')) refresh();
  });
  refresh();
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  setInterval(refresh, 3600000);
})();
