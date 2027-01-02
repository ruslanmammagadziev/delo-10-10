// The signed launch string stays in memory and goes only to the same-origin game API.
window.KubachiCloud=(()=>{
  // Standalone test drives never load a player profile, even on signed Telegram launches.
  if(window.KubachiTG?.testDrive)return {active:false,ready:false,boot:Promise.resolve(null),flush(){},label:'Тест-драйв без сохранений'};
  const hash=new URLSearchParams(location.hash.slice(1));
  const launch=()=>window.Telegram?.WebApp?.initData||hash.get('tgWebAppData')||'';
  const start=new URLSearchParams(location.search).get('tgWebAppStartParam')||window.Telegram?.WebApp?.initDataUnsafe?.start_param||'';
  const invitation=/^home_[A-Za-z0-9_-]{24}$/.test(start)?start.slice(5):'';
  const base='kubachi.first-day.v1';
  let account,rev=0,key,writing=false,pending='',timer,conflict=false,backup,ready=false;
  let label='На этом устройстве';
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  function status(text){
    label=text;
    for(const el of document.querySelectorAll('[data-cloud]'))el.textContent=text;
  }
  async function api(op,args={},keepalive=false){
    const timing=op==='live'||op==='liveRace'||op==='tripSync'||op==='tripPulse';
    const since=timing?Date.now():0;
    let ok=false;
    // A one-shot action may include a large scene/vehicle load on mobile.
    const action=op==='live'&&args.action==='sync'&&args.festival?.op&&args.festival.op!=='view';
    const riding=op==='liveRace'&&args.action==='sync'&&args.horse&&args.reins;
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),action?12000:riding?5500:(op==='live'||op==='liveRace')&&args.action==='sync'?3000:op==='tripPulse'?1600:op==='tripSync'&&!args.chase&&!args.team&&!args.deal&&!args.stage&&!args.cargo?2400:10000);
    try{
      const r=await fetch('/api/kubachi',{method:'POST',cache:'no-store',credentials:'omit',keepalive,
        signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...args,op,init:launch()})});
      const body=await r.json();
      if(!r.ok)throw Error(body.error||'unavailable');
      ok=true;return body;
    }finally{
      clearTimeout(timeout);
      if(timing)window.KubachiCloud?.onSync?.(Date.now()-since,ok);
    }
  }
  function remember(){
    if(key)put(key,JSON.stringify({rev,pending}));
  }
  function queue(state){
    if(!ready)return;
    if(conflict){status('Есть другая версия · выбери в настройках');return;}
    pending=JSON.stringify(state);remember();
    status('Сохраняем…');
    clearTimeout(timer);timer=setTimeout(flush,480);
  }
  async function flush(){
    if(!pending||writing||conflict||!ready)return;
    writing=true;const sent=pending;
    let retry=0;
    try{
      const result=await api('save',{rev,state:JSON.parse(sent)},sent.length<32000);
      rev=result.rev;
      if(pending===sent)pending='';
      remember();if(!pending)status('На сервере ✓');
    }catch(e){
      if(e.message==='conflict'){
        conflict=true;status('Есть другая версия · выбери в настройках');
      }else{
        status('Ждём сеть · копия на устройстве');retry=12000;
      }
    }finally{
      writing=false;
      if(!conflict&&pending)timer=setTimeout(flush,retry||400);
    }
  }
  const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  async function load(){
    if(!launch()&&hash.has('tgWebAppVersion')){
      for(let i=0;i<20&&!launch();i++)await new Promise(r=>setTimeout(r,100));
    }
    if(!launch())return;
    try{
      account=await api('load');
      key=base+'.tg.'+account.profile;
      rev=account.rev;
      try{backup=JSON.parse(read(key))}catch{}
      ready=true;
      if(account.village){
        let pendingPulse=false;
        const pulse=async()=>{
          if(pendingPulse||document.hidden)return;
          pendingPulse=true;
          try{await api('activity')}catch{}finally{pendingPulse=false}
        };
        window.setInterval?.(pulse,20000);document.addEventListener('visibilitychange',pulse);
      }
      let state=account.state;
      if(backup?.pending){
        if(backup.rev===rev){state=JSON.parse(backup.pending);queue(state)}
        else if(stable(JSON.parse(backup.pending))!==stable(state)){
          conflict=true;status('Есть другая версия · выбери в настройках');
        }else remember();
      }
      if(!state&&!conflict){
        // Import a pre-online local save once, for the first verified account on this device.
        if(!read(base+'.owner')||read(base+'.owner')===account.profile){
          try{state=JSON.parse(read(base))}catch{}
          put(base+'.owner',account.profile);
          if(state)queue(state);
        }
      }
      if(!pending&&!conflict)status('На сервере ✓');
      return state||{};
    }catch{
      ready=false;status('Сервер недоступен · перезапусти игру');return {};
    }
  }
  async function resolve(local){
    if(!conflict)return;
    const snapshot=JSON.parse(read(key)||'{}');
    if(local&&snapshot.pending){
      const latest=await api('load');
      await api('save',{rev:latest.rev,state:JSON.parse(snapshot.pending)});
    }
    put(key,'');location.reload();
  }
  function invite(code){
    const params=new URLSearchParams({url:window.KubachiTG.inviteLink('home_'+code),
      text:'Заходи ко мне в гости в Кубачи! Ссылка для одного друга, пока я дома.'});
    window.Telegram.WebApp.openTelegramLink('https://t.me/share/url?'+params);
  }
  window.addEventListener('online',flush);
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  async function transfer(op,args,state,apply){
    if(!ready||writing||conflict)throw Error('wait');
    await flush();
    if(writing||conflict||pending)throw Error('wait');
    writing=true;
    try{
      const before=state.silver;
      let result;
      try{
        result=await api(op,{...args,rev});
      }catch(err){
        // A reply may be lost after the server committed the transfer.
        // Only reconcile the next revision with the expected exact debit.
        if(op==='taxiPay'||op==='taxiCollect'){
          // Look up this exact transaction only. Never replay a fare on a new trip.
          try{result=await api('taxiStatus',{opId:args.opId,rev})}catch{throw err}
        }else if((op==='marketTrade'&&args.ref||op==='supply')&&err.message!=='declined'&&err.message!=='conflict'){
          // Replies are idempotent on the transaction reference and original revision.
          result=await api(op,{...args,rev});
        }else{
          if(op!=='cupPay'||err.message==='declined')throw err;
          const latest=await api('load');
          if(latest.rev!==rev+1||latest.state?.silver!==before-args.stake)throw err;
          result={rev:latest.rev,delta:-args.stake};
        }
      }
      rev=result.rev;state.silver+=result.delta;
      apply?.(result);
      queue(state);
    }finally{writing=false;if(pending)flush()}
  }
  async function taxi(op,args,state){
    if(!ready||conflict)throw Error('wait');
    // Do not lose an automatic drop-off to a periodic profile save.
    for(let i=0;writing&&i<50;i++)await new Promise(r=>setTimeout(r,80));
    if(writing||conflict)throw Error('wait');
    queue(state);
    let response;
    await transfer(op,args,state,r=>{response=r});
    return response;
  }
  return {api,invite,invitation,transfer,taxi,boot:load(),queue,flush,resolve,
    get dealMail(){return account?.dealMail||[]},
    get trophies(){return account?.trophies||[]},
    async refreshTrophies(){
      const owner=account;
      const {trophies=[]}=await api('nightList');
      // A late podium refresh must not overwrite the next race's receipt.
      if(!owner||owner!==account)return [];
      if(trophies.length>=(owner.trophies?.length||0))owner.trophies=trophies;
      return owner.trophies;
    },
    get village(){return account?.village},
    get alerts(){return read(key+'.alerts')||'all'},
    set alerts(mode){if(key&&['all','friends','off'].includes(mode))put(key+'.alerts',mode)},
    notifyVillage(u){return this.alerts==='all'||this.alerts==='friends'&&u?.relation==='friend'},
    get profile(){return account?.profile},get active(){return !!launch()},get ready(){return ready},get label(){return label},
    get conflict(){return conflict},get saved(){return ready&&!conflict&&!pending&&!writing}};
})();
