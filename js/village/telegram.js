// Параметр ссылки — только цель для дружеского вызова. Награды зависят от самой игры.
window.KubachiTG = (() => {
  let app,native=false;
  const param=new URLSearchParams(location.search).get('tgWebAppStartParam')||window.Telegram?.WebApp?.initDataUnsafe?.start_param||'';
  const goal=/^dance_([1-9]|[12]\d|30)$/.test(param)?Number(param.slice(6)):0;
  const url='https://t.me/delo1010_bot/delo';
  const support=v=>native&&app.isVersionAtLeast(v);
  let onBack;
  function insets(){
    for(const side of ['top','bottom','left','right']){
      const n=(app.safeAreaInset?.[side]||0)+(app.contentSafeAreaInset?.[side]||0);
      document.documentElement.style.setProperty('--kubachi-'+side,n+'px');
    }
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
      app.onEvent('safeAreaChanged',insets);
      app.onEvent('contentSafeAreaChanged',insets);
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
    const params=new URLSearchParams({url:url+'?startapp=dance_'+hits,
      text:'Лезгинка на свадьбе в Кубачи! Мой результат — '+hits+'. Сможешь побить?'});
    const link='https://t.me/share/url?'+params;
    if(support('6.1'))app.openTelegramLink(link);
    else window.open(link,'_blank','noopener,noreferrer');
  }
  function pulse(){if(support('6.1'))app.HapticFeedback.impactOccurred('light');}
  attach();
  return {goal,back,share,pulse,attach};
})();
