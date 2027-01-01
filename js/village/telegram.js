// Параметр запуска управляет только навигацией и целью дружеского вызова.
window.KubachiTG = (() => {
  let app,native=false;
  // The SDK may load after the game. Telegram also sends the start parameter
  // in the URL and in the launch data. Only use these hints for navigation.
  const query=new URLSearchParams(location.search);
  const hash=new URLSearchParams((location.hash||'').slice(1));
  const param=query.get('tgWebAppStartParam')||window.Telegram?.WebApp?.initDataUnsafe?.start_param||
    hash.get('tgWebAppStartParam')||new URLSearchParams(hash.get('tgWebAppData')||'').get('start_param')||'';
  const goal=/^dance_([1-9]|[12]\d|30)$/.test(param)?Number(param.slice(6)):0;
  // The branded host forwards the unchanged start parameter to the existing Mini App.
  function inviteLink(start){
    if(typeof start!=='string'||!/^[A-Za-z0-9_-]{1,512}$/.test(start))throw Error('Invalid invitation code');
    return 'https://kubachi-rp.vercel.app/i/'+start;
  }
  const support=v=>native&&app.isVersionAtLeast(v);
  let onBack;
  function insets(){
    for(const side of ['top','bottom','left','right']){
      const n=(app.safeAreaInset?.[side]||0)+(app.contentSafeAreaInset?.[side]||0);
      document.documentElement.style.setProperty('--kubachi-'+side,n+'px');
    }
  }
  let refused=false;
  const webFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  const nativeFull=()=>!refused&&support('8.0')&&!!app.requestFullscreen;
  const fullscreen=()=>!!(native&&app.isFullscreen)||webFull();
  const canFull=()=>!!(nativeFull()||document.fullscreenEnabled||document.webkitFullscreenEnabled||fullscreen());
  function syncFull(){
    if(native)insets();
    for(const button of document.querySelectorAll?.('.rc-full,[data-go="fullscreen"]')||[]){
      const exit=fullscreen(),label=exit?'Выйти из полного экрана':'На весь экран';
      button.hidden=!canFull();
      button.setAttribute('aria-label',label);
      button.title=label;
      if(button.getAttribute?.('role')==='switch'){
        button.setAttribute('aria-checked',String(exit));
        button.querySelector('span').textContent=exit?'Вкл':'Выкл';
      }else if(button.dataset.go)button.textContent=label;
      else button.querySelector('path')?.setAttribute('d',exit?'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6':'M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5');
    }
  }
  async function toggleFull(){
    try{
      const el=document.documentElement;
      if(webFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
      else if(native&&app.isFullscreen)app.exitFullscreen();
      else if(nativeFull())app.requestFullscreen();
      else if(canFull())await (el.requestFullscreen||el.webkitRequestFullscreen).call(el);
      else return false;
      syncFull();return true;
    }catch{return false}
  }
  if(typeof document!=='undefined'){
    document.addEventListener?.('fullscreenchange',syncFull);
    document.addEventListener?.('webkitfullscreenchange',syncFull);
  }
  // Медленная загрузка SDK не должна задерживать первый кадр игры.
  function attach(){
    if(native)return;
    app=window.Telegram?.WebApp;
    if(!app||(!app.initData&&app.platform==='unknown'))return;
    native=true;
    app.ready();
    app.expand();
    if(support('7.7'))app.disableVerticalSwipes();
    if(support('8.0')){
      insets();
      // Telegram can minimize the Mini App without hiding the WebView.
      app.onEvent('deactivated',()=>window.dispatchEvent(new Event('kubachi-pause')));
      app.onEvent('activated',()=>window.dispatchEvent(new Event('kubachi-resume')));
      app.onEvent('safeAreaChanged',insets);
      app.onEvent('contentSafeAreaChanged',insets);
      app.onEvent('fullscreenChanged',syncFull);
      app.onEvent('fullscreenFailed',e=>{if(e?.error==='UNSUPPORTED')refused=true;syncFull()});
      if(app.isOrientationLocked)app.unlockOrientation?.();
      if(nativeFull()&&!fullscreen())toggleFull();
      syncFull();
    }
    if(support('6.1'))app.BackButton.onClick(()=>onBack?.());
    back(onBack);
  }
  function back(fn){
    onBack=fn;
    if(support('6.1'))fn?app.BackButton.show():app.BackButton.hide();
  }
  function share(hits){
    if(!Number.isInteger(hits)||hits<1||hits>30)return;
    const params=new URLSearchParams({url:inviteLink('dance_'+hits),
      text:'Лезгинка на свадьбе в Кубачи! Мой результат — '+hits+'. Сможешь побить?'});
    const link='https://t.me/share/url?'+params;
    if(support('6.1'))app.openTelegramLink(link);
    else window.open(link,'_blank','noopener,noreferrer');
  }
  function pulse(){if(support('6.1'))app.HapticFeedback.impactOccurred('light');}
  attach();
  return {param,goal,inviteLink,testDrive:param==='tesla'||param==='drive'||param==='gate'||param==='chase',chapter:({story:'next',square:'square',wedding:'yard',tower:'tower',__proto__:null})[param]||null,openMap:param==='map',back,share,pulse,attach,canFull,syncFull,toggleFull,fullscreen};
})();
