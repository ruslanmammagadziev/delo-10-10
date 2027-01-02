// Membership is server-owned. Poll invitations out of band so a slow inbox
// never blocks movement packets, the passenger clock or direct connections.
window.KubachiTogether=function({cloud,tg,trip,p,el,html,b,icon,sheet,toast,opened,show,place,arrival,scene,back,close,names=[],go,nearby,findFriend}){
  let book,waiting,watch,loading,busy=false,error='',profile,token='',view='',serial=0,held=false,muted='',previous='';
  let lastTick=0,lastMark='',recorded='';
  const notices=new Set();let nextNotice=0;
  const rally=()=>{
    const r=trip.state;
    const source=r&&[...r.peers,p].filter(u=>u.rally&&u.rally[1]>trip.now()-180000).sort((a,b)=>b.rally[1]-a.rally[1])[0];
    return source&&{spot:source.rally[0],at:source.rally[1],name:source===p?'Ты':source.name};
  };
  function tick(t){
    radio?.tick(t);
    if(t-lastTick<650)return;
    lastTick=t;
    const signal=rally();
    if(signal&&signal.at!==lastMark){
      lastMark=signal.at;
      if(signal.name!=='Ты'&&opened()!=='map')toast(signal.name+' зовёт · '+names[signal.spot]+' · открой карту');
    }
    const plan=book?.people.find(u=>u.meeting?.ok&&u.meeting.at>Date.now()&&u.meeting.at-Date.now()<=300000&&!notices.has(u.meeting.ref));
    if(plan&&Date.now()>=nextNotice&&!privateMode()){
      notices.add(plan.meeting.ref);nextNotice=Date.now()+5000;toast(plan.name+' · скоро встреча · '+names[plan.meeting.spot]);
    }
  }
  const radio=window.KubachiTalk?.({p,trip,cloud,toast,opened,close,icon});
  const policy={ask:'По запросу',open:'Можно зайти',solo:'Играю один',hidden:'Невидимка'};
  const spots={cafe:'В Мархарае',ride:'В машине',village:'В селе',home:'Дома',yard:'Во дворе',race:'В гонке',deal:'Выполняет дело',chase:'В погоне',wedding:'На свадьбе',tower:'У башни',bazaar:'На базаре'};
  const alert=document.createElement('div');alert.className='so-alert';alert.hidden=true;alert.setAttribute('role','status');
  document.body.appendChild(alert);
  const api=(action,args={})=>cloud.api('social',{action,scene:scene(),...args});
  const btn=(id,t,c='',off=false)=>b('so:'+id,t,c,off);
  const actions=(...a)=>'<div class="so-actions">'+a.join('')+'</div>';
  const main=(id,label)=>btn(id,label,'main');
  const current=()=>opened()==='friends'&&el.querySelector('#so-book');
  const privateMode=()=>['solo','hidden'].includes(book?.policy);
  const activeRace=()=>['live','grid','pause'].includes(trip.state?.duel?.phase);
  const lookup=code=>book?.people.find(u=>u.code===code);
  const incoming=()=>book?.calls.find(x=>!x.out&&x.kind!=='auto'&&!(x.kind==='queue'&&activeRace()));
  const visibleResume=()=>!trip.state&&book?.resume;
  const pending=()=>book?.people.find(u=>u.relation==='incoming');
  const line=(u,sub,extra='',id='')=>{
    const seed=Array.from(u.name).reduce((a,c)=>a+c.codePointAt(0),0);
    const inner='<span class="so-avatar a'+seed%5+(u.online?' live':'')+'">'+html(Array.from(u.name)[0]||'?')+'</span>'+
      '<span class="so-who"><strong>'+html(u.name)+'</strong><small>'+html(sub)+'</small></span>';
    return '<div class="so-person">'+(id?btn(id,inner,'so-id'):inner)+extra+'</div>';
  };
  const entry=(x,hint)=>'<div class="so-card">'+line(x,hint)+actions(main('yes:'+x.ref,x.kind==='invite'?'Я иду':'Принять'),btn('no:'+x.ref,'Позже'))+'</div>';
  const summ=x=>x.kind==='invite'?'Зовёт в компанию':x.kind==='queue'?'Ждёт следующего старта':'Хочет к тебе в компанию';
  const ask=u=>'<div class="so-card">'+line(u,'Заявка в друзья')+actions(main('accept:'+u.code,'Принять'),btn('decline:'+u.code,'Отклонить'))+'</div>';
  // Panorama above the first invitation. Reuse it for the share preview.
  const village=(()=>{
    let houses='';
    for(let i=0;i<34;i++){
      const x=i%17*20-6,y=81+Math.sin(i%17*.46)*8+Math.floor(i/17)*12,h=10+i*13%8;
      houses+='<g transform="translate('+x+' '+y+')"><path fill="'+(i%3?'#d1ac7c':'#fbe1af')+'" d="M0 0v-'+h+'h19V0Z"/><path fill="#405353" d="M13 0v-'+h+'h6V0Z"/><path fill="'+(i%5?'#283c3a':'#a35b45')+'" d="M-1 -'+h+'l6 -4h9l6 4Z"/><path stroke="#654c3c" stroke-width="2.5" d="M4 -'+(h-2)+'v4m5 -4v4"/></g>';
    }
    return '<div class="so-view" aria-hidden="true"><svg viewBox="0 0 330 105" preserveAspectRatio="xMidYMid slice"><circle cx="266" cy="35" r="24" fill="#ffe7ad"/><path fill="#7e6a66" d="M0 48L42 31L66 41L130 12L203 53L239 37L257 44L296 18L330 28V105H0Z"/><path fill="#455e63" d="M0 34L56 52L103 43L150 61L210 49L255 60L300 32L330 26V110H0Z"/><path fill="#29444a" d="M0 55L47 73L114 66L200 62L261 70L330 49V110H0Z"/><path fill="#d5aa72" d="M79 80L81 24h4v4h4v-4h4v4h4v-4h4l2 56Z"/><path fill="#4a4741" d="M96 28h1v-4h4l2 56h-7ZM88 34h2v5h-2ZM88 46h2v5h-2Z"/><path fill="none" stroke="#26282a" stroke-width="1.7" d="M174 21q4 0 7 3q2 -5 7 -5m9 -5q4 0 6 3q2 -4 5 -4"/>'+houses+'<path fill="#1e292a" d="M0 85L57 97L101 88L170 99L221 86L272 92L330 85V110H0Z"/></svg></div>';
  })();
  function empty(){
    const locals=nearby?.()||[];
    if(!locals.length)return '<div class="so-zero">'+village+'<strong>Здесь появятся друзья</strong><small>Пригласи друга в Telegram или познакомься с игроком во вкладке «В селе».</small></div>';
    return '<h4>Сейчас рядом</h4><div class="list">'+locals.map(u=>b('lv:person:'+u.pid,
      icon(u.car>=0?'auto':'hero',19)+html(u.name)+'　›')).join('')+'</div>';
  }
  const loadFail=()=>'<div class="so-warning">Нет связи со списком друзей'+btn('refresh','Повторить')+'</div>';
  function card(u){
    const c=u.code,out=book.calls.find(x=>x.out&&x.code===c),full=u.count>=10,here=trip.state;
    if(book.policy==='solo')return '';
    const hint=u.online?spots[u.scene]+(u.count>1?' · '+u.count+'/10':''):'Не в сети';
    const title=line(u,hint,icon('right',16),'info:'+c);
    if(out)return '<div class="so-card">'+title+actions(btn('no:'+out.ref,out.kind==='queue'?'В очереди · отменить':out.kind==='invite'?'Приглашение отправлено · отменить':'Ждём ответа · отменить'))+'</div>';
    if(!u.online||privateMode())return '<div class="so-card idle">'+title+'</div>';
    let join='';
    if(!here)join=u.scene==='race'?main('queue:'+c,'На следующий старт'):full?btn('info:'+c,'Мест нет'):u.access==='open'?main('join:'+c,'К другу'):main('ask:'+c,'Можно к тебе?');
    const invite=here&&here.peers.length>=3?'':btn('invite:'+c,'Позвать',here?'main':'');
    return '<div class="so-card">'+title+(join||invite?actions(join,invite):'')+'</div>';
  }
  const time=at=>new Date(at).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'})+' мск';
  function appointment(u,detail=false){
    const g=u.meeting;if(!g)return '';
    const mine=g.by===book.code;
    return '<div class="so-card so-plan"><strong>'+(detail?'Встреча':'Встреча · '+html(u.name))+'</strong><span>'+html(names[g.spot])+' · '+time(g.at)+'</span>'+
      actions(g.ok?b('mark'+g.spot,'К месту встречи','main'):mine?'<small>Ждём ответа</small>':main('confirm:'+u.code,'Я приду'),
        btn('drop:'+u.code,mine||g.ok?'Отменить':'Позже'))+'</div>';
  }
  function content(){
    if(!book)return error?loadFail():'<div class="so-wait">Смотрим, кто в селе…</div>';
    const r=trip.state,v=visibleResume(),people=book.people;
    const calls=book.calls.filter(x=>!x.out&&x.kind!=='auto'&&!(x.kind==='queue'&&activeRace()));
    const exclude=u=>!u.together&&!r?.peers.some(p=>p.pid===u.pid)&&!calls.some(x=>x.code===u.code);
    const friends=people.filter(u=>exclude(u)&&u.relation==='friend').sort((a,b)=>Number(!!b.online)-Number(!!a.online));
    const known=people.filter(u=>u.relation==='known'||u.relation==='sent');
    const compact=r?.peers.length&&view!=='invite';
    const sent=book.calls.filter(x=>x.out&&(compact||!friends.some(u=>u.code===x.code)));
    const controls='<div class="so-controls">'+btn('privacy',icon('tune',16)+policy[book.policy])+btn('share',icon('people',17)+'Позвать в Telegram')+'</div>';
    const fallback=!r&&!v&&trip.remembered();
    if(book.policy==='solo')return controls+'<div class="so-wait">Ты играешь один. Приглашения выключены. Чтобы увидеть друзей, измени доступ.</div>';
    return (error?loadFail():'')+(view==='invite'&&r?actions(btn('open','К компании','so-back')):'')+
      (v||fallback?'<div class="so-card so-resume"><small>'+html(v?.driver?'За рулём · '+v.driver:v?.names?.join(' · ')||'Твоя компания')+'</small>'+actions(main('resume',v?.ride?'Вернуться в машину':v?.wheel?'Вернуться за руль':'Вернуться к друзьям'),btn('forget','Выйти'))+'</div>':'')+
      controls+sent.map(x=>'<div class="so-card">'+line(x,'Ждём ответа',btn('no:'+x.ref,'Отменить'))+'</div>').join('')+calls.map(x=>entry(x,summ(x))).join('')+people.filter(u=>u.relation==='incoming').map(ask).join('')+
      people.filter(u=>u.meeting).map(u=>appointment(u)).join('')+
      (privateMode()?'<div class="so-wait">Статус скрыт. Чтобы встречаться, измени доступ.</div>':'')+
      (r?.peers.length&&view!=='invite'?'':!friends.length&&(!r||view==='invite')&&!pending()&&!calls.length&&!sent.length&&!v?(r?'':empty()):'')+
      (!compact&&friends.length?friends.map(card).join(''):'')+
      (!compact&&known.length?actions(btn('known','Играли вместе · '+known.length+'　›')):'')+
      (compact&&r.peers.length<3?actions(btn('inviteList','Позвать ещё')):'')+
      (compact?actions(b('map','Карта'),btn('history','Друзья'),radio?btn('talk','Рация'):''):'');
  }
  function draw(force=false){
    const dest=current();
    if(dest&&(!held||force)){
      const text=content();
      if(text!==dest._body){dest.innerHTML=text;dest._body=text}
    }
    const a=privateMode()?null:incoming()||pending()||visibleResume();
    const key=a&&(a.ref||a.code||a.room);
    alert.hidden=!a||muted===key||!!opened()||activeRace()||document.hidden;
    if(!alert.hidden&&key!==previous){
      previous=key;
      const name=a.name&&Array.from(a.name).slice(0,19).join('')+(Array.from(a.name).length>19?'…':'');
      const title=a.ref?name+' · '+summ(a):a.code?name+' · заявка в друзья':a.ride?'Вернуться в машину':a.wheel?'Вернуться за руль':'Вернуться к друзьям';
      alert.innerHTML=btn(a.room?'resume':'open',html(title),'so-ping')+'<button data-skip aria-label="Скрыть">×</button>';
    }
  }
  alert.onclick=e=>{
    if(e.target.closest('[data-skip]')){muted=previous;alert.hidden=true}
    else if(e.target.closest('[data-go]'))act(e.target.closest('[data-go]').dataset.go);
  };
  el.addEventListener('pointerdown',()=>{held=true});
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,()=>{held=false});
  const message=e=>({closed:'Компания уже недоступна или все места заняты',expired:'Запрос уже закрыт',private:'Друг сейчас недоступен',
    already:'Сначала выйди из текущей компании',later:'Этому игроку пока нельзя отправить заявку',
    denied:'Нужно приглашение друга',busy:'Подключение уже идёт',telegram:'Перезапусти игру из Telegram'}[e?.message]||'Проверь интернет и повтори');
  const schedule=delay=>{clearTimeout(watch);if(!document.hidden&&cloud.ready)watch=setTimeout(poll,delay)};
  function poll(){
    if(!cloud.ready||document.hidden)return;
    if(loading||busy)return schedule(900);
    const rev=serial;
    const r=trip.state;
    const stamp=r&&r.peers.length?[r.room,book?.people.filter(u=>u.relation==='friend'&&u.together).map(u=>u.code).sort().join(','),r.peers.map(u=>u.pid+u.ride).sort().join(','),p.ride,r.duel?.phase,r.team?.status,r.deal?.status,r.chase?.phase].join('/'):'';
    loading=api('list',{initial:!book,record:!!stamp&&stamp!==recorded}).then(async v=>{
      if(rev!==serial||!v.people||!v.calls)return;
      // Crossed requests have one responder. Otherwise both clients
      // would create a different room before seeing the other's reply.
      v.calls=v.calls.filter(x=>x.out||!['ask','invite'].includes(x.kind)||v.code<x.code||
        !v.calls.some(y=>y.out&&y.kind===x.kind&&y.code===x.code));
      recorded=stamp;book=v;error='';
      draw();
      if(!privateMode()){
        const auto=book.calls.find(x=>!x.out&&x.kind==='auto'&&
          (book.code<x.code||!book.calls.some(y=>y.out&&y.kind==='auto'&&y.code===x.code)));
        if(auto&&book.policy==='open'&&!activeRace()&&!(!trip.state&&book.resume)){
          await act('so:yes:'+auto.ref,true);
        }else if(waiting&&!trip.state){
          const ready=book.calls.find(x=>!x.out&&x.kind==='invite'&&x.code===waiting.code);
          if(ready&&waiting.until>Date.now()&&current())await act('so:yes:'+ready.ref);
          else if(waiting.until<=Date.now()||!book.calls.some(x=>x.ref===waiting.ref))waiting=null;
        }
      }
    }).catch(()=>{if(rev===serial){error='offline';draw()}}).finally(()=>{
      loading=null;
      schedule(waiting?800:current()||book?.policy==='open'?2700:book?.people?.length?5000:9000);
    });
    return loading;
  }
  function refresh(){serial++;error='';schedule(10)}
  function open(inviting=false){
    view=inviting?'invite':'';
    show(0);draw(true);
    if(!busy)poll();
  }
  function page(title,body){
    sheet(title,'<div class="so-page">'+body+actions(btn('open','К друзьям','so-back'))+'</div>','social','Кубачи　/　Друзья');
    tg.back(()=>open());alert.hidden=true;
  }
  function privacy(){
    page('Кто может зайти',Object.entries(policy).map(([v,t],i)=>btn('policy:'+v,'<span>'+t+'<small>'+
      ['Встреча только с твоего согласия','Друзья могут зайти без вопроса','Скрыть статус и отключить приглашения','Скрыть статус и смотреть, кто играет'][i]+'</small></span>'+(book.policy===v?'✓':''),book.policy===v?'so-option chosen':'so-option')).join('')+
      '<small>Смена доступа не выгоняет тех, кто уже с тобой.</small>');
  }
  async function ensure(village=false){
    if(trip.state)return trip.state;
    if(book?.resume)throw Error('already');
    const r=await trip.enter(null,null,null,village);if(!r)throw Error('busy');return r;
  }
  async function join(code,ref){
    if(trip.state){
      const r=trip.state;
      if(r.peers.length||r.duel&&r.duel.phase!=='done'||['live','invite'].includes(r.team?.status)||['live','invite'].includes(r.deal?.status)||['live','invite'].includes(r.chase?.phase))throw Error('already');
      await trip.leave();
    }
    const r=await trip.enter(null,code,ref);if(!r)throw Error('busy');
    waiting=null;arrival(r,r.friendSeat);
  }
  async function share(){
    const app=window.Telegram?.WebApp;
    if(app?.shareMessage&&app.isVersionAtLeast?.('8.0')){
      try{
        const card=await api('card');
        if(card.id){app.shareMessage(card.id);return}
      }catch{}
    }
    const url=window.KubachiTG.inviteLink('pal_'+book.pass);
    const path='https://t.me/share/url?'+new URLSearchParams({url,text:'Давай вместе в Кубачи! Добавь меня в друзья или загляни на одну встречу.'});
    if(app?.openTelegramLink)app.openTelegramLink(path);
    else window.open(path,'_blank','noopener,noreferrer');
  }
  async function profilePage(pass){
    token=pass;
    try{
      profile=await api('profile',{pass});
      page('Встреча в Кубачи',line(profile,'Приглашает поиграть')+
        (profile.friend?actions(main('open','Вы уже друзья')):profile.incoming?ask(profile):profile.sent?'<p>Заявка уже отправлена</p>':actions(main('request','Добавить в друзья')))+
        actions(btn('once','Попроситься на одну встречу'))+'<small>Твоё имя увидит пригласивший. Встреча не добавляет в друзья автоматически.</small>');
    }catch{page('Приглашение закрыто','<p>Попроси друга отправить новую карточку.</p>')}
  }
  function info(u){
    if(!u)return open();
    const player=findFriend?.(u.code);
    page('Друг',line(u,u.online?spots[u.scene]:'Не в сети')+
      (player?actions(b('lf:quick:'+player.pid,'На гонку','main'),b('lf:horses:'+player.pid,'На скачки','main'))+
        actions(b('lv:chat:'+player.pid,'Написать'),b('lv:person:'+player.pid,'К игроку')):'')+
      (appointment(u,true)||actions(main('plan:'+u.code,'Договориться о встрече')))+
      actions(btn('journal:'+u.code,'Наши поездки'),btn('share','Позвать в Telegram'))+
      actions(btn('removeAsk:'+u.code,'Убрать из друзей','so-back')));
  }
  function known(){
    page('Играли вместе',book.people.filter(u=>['known','sent'].includes(u.relation)).map(u=>line(u,u.relation==='sent'?'Заявка отправлена':'Знакомый',
      u.relation==='sent'?btn('cancel:'+u.code,'Отменить'):btn('request:'+u.code,'Добавить'))).join(''));
  }
  function sharePage(){
    page('Позвать в Кубачи','<div class="so-zero">'+village+'<strong>Встречаемся в селе</strong><small>Друг сможет ответить позже, даже после окончания игры.</small></div>'+
      actions(main('send','Выбрать чат в Telegram'))+'<p>Карточка открывает твой профиль с именем. Для входа в компанию потребуется согласие.</p>'+actions(btn('rotateAsk','Отозвать старые карточки','so-back')));
  }
  async function act(id,auto=false,village=false){
    const [,op,value]=id.split(':');
    if(op==='open')return open();
    if(op==='inviteList')return open(true);
    if(op==='refresh')return refresh();
    if(op==='privacy')return privacy();
    if(op==='info')return info(lookup(value));
    if(op==='known')return known();
    if(op==='talk'){
      if(!radio)return;
      if(radio.onPatrol?.())return page('Рация патруля','<p>Ты на связи с патрулём. При переходе на частоту компании связь с патрулём отключится.</p>'+actions(main('listen','Перейти к компании'),btn('silence','Выключить')));
      return page('Рация',radio.enabled()&&!radio.street?.()?'<p>Удерживай микрофон, чтобы говорить с участниками, включившими рацию. Отпусти, чтобы выключить микрофон.</p>'+
        '<p>'+(radio.near()?'Ты слышишь только тех, кто рядом.':'Ты слышишь всю компанию.')+' Тебя слышат участники с включённой рацией.</p>'+
        actions(btn('near',radio.near()?'Всю компанию':'Только рядом'),btn('silence','Выключить')):
        '<p>Голосовая связь с участниками этой компании. Для разговора удерживай микрофон. При выходе связь отключится.</p>'+
        '<p>Прямое соединение может раскрыть IP другим участникам и сервису Google STUN. Игра не записывает разговор.</p>'+actions(main('listen','Включить рацию')));
    }
    if(op==='listen')return radio?.enable();
    if(op==='near'){radio?.toggle();return act('so:talk')}
    if(op==='silence'){radio?.stop();return open()}
    if(op==='history')return page('Друзья',book.people.filter(u=>u.relation==='friend').map(u=>line(u,u.online?spots[u.scene]:'Не в сети',icon('right',18),'info:'+u.code)).join('')||'<p>Добавь друзей, чтобы сохранить историю ваших поездок.</p>');
    if(op==='rally'&&trip.state&&names[+value]){
      p.rally=[+value,Math.round(trip.now())];trip.send();go('mark'+value);toast('Сбор · '+names[+value]+' · метка на 3 минуты');return;
    }
    if(op==='plan'){
      const date=new Date(Date.now()+4*3600000).toISOString().slice(0,16);
      return page('Назначить встречу',line(lookup(value),'По московскому времени')+
        '<label>Где<select id="so-spot" class="so-date">'+[1,5,0,2,3,13,17].map(n=>'<option value="'+n+'">'+names[n]+'</option>').join('')+
        '</select></label><label>Когда<input type="datetime-local" class="so-date" id="so-when" value="'+date+'"></label><small>В ближайшие семь дней. Напомним в игре за пять минут.</small>'+actions(main('savePlan:'+value,'Позвать')));
    }
    if(op==='share')return sharePage();
    if(op==='send')return book?share():refresh();
    if(op==='rotateAsk')return page('Закрыть приглашения?','<p>Ранее отправленные карточки перестанут работать. Друзья останутся.</p>'+actions(main('rotate','Отозвать')));
    if(op==='removeAsk')return page('Убрать из друзей?',line(lookup(value),'Доступ к твоему статусу закроется')+actions(main('remove:'+value,'Убрать')));
    if(busy)return;
    busy=true;serial++;clearTimeout(watch);
    const start=opened();
    try{
      if(op==='journal'){
        const s=await api('journal',{code:value});
        if(opened()!==start)return;
        page('Наши поездки',line(lookup(value),'Вместе в селе · '+s.visits)+
          '<p>В скольких встречах вы успели…</p>'+[['Поехать в одной машине',s.rides],['Выйти на старт',s.races],['Взяться за дело',s.deals],['Уйти в погоню',s.chases]].map(([t,n])=>'<p class="so-stat">'+t+'<b>'+n+'</b></p>').join(''));
      }else if(op==='savePlan'){
        const at=Date.parse(el.querySelector('#so-when').value+':00+03:00');
        if(!Number.isFinite(at)||at<Date.now()+30000||at>Date.now()+604800000)return toast('Выбери время в ближайшие семь дней');
        await api('plan',{code:value,spot:+el.querySelector('#so-spot').value,at});open();
      }else if(op==='drop'||op==='confirm'){
        await api(op,{code:value,ref:lookup(value).meeting.ref});if(start==='social')open();
      }else if(op==='resume'){
        const source=book?.resume;
        if(!source&&!trip.remembered())throw Error('closed');
        const r=await trip.resume(place,source);
        if(r){if(opened()===start)close();toast(r.ride?'Снова в машине':'Снова вместе')}
      }else if(op==='forget'){
        await trip.forget(book?.resume);book.resume=null;
      }else if(op==='no'){
        waiting=null;await api('dismiss',{ref:value});
      }else if(op==='yes'||op==='invite'){
        const x=op==='yes'?book.calls.find(c=>c.ref===value&&!c.out):null;
        if(op==='yes'&&!x)throw Error('expired');
        if(x?.kind==='invite')await join(x.code,x.ref);
        else{
          await ensure(village);
          await api('invite',{code:x?.code||value,ref:x?.ref});
          if(!auto)toast('Приглашение отправлено');
        }
      }else if(['queue','ask','join','once'].includes(op)){
        const u=op==='once'?profile:lookup(value);
        if(op==='join'&&u.hasRoom)await join(value);
        else{
          const r=await api(op==='join'?'auto':op==='once'?'ask':op,op==='once'?{pass:token}:{code:value});
          if(op!=='queue'&&!r.crossed)waiting={code:u.code,ref:r.ref,until:Date.now()+25000};
          if(op==='once')open();
          toast(op==='join'?'Встречаемся…':op==='queue'?'Друг увидит запрос после финиша':'Запрос отправлен');
        }
      }else{
        await api(op,op==='policy'?{policy:value}:op==='request'&&!value?{pass:token}:{code:value});
        if(op==='rotate')toast('Старые карточки отозваны');
        if(op==='request')toast('Заявка отправлена');
        if(start==='social')open();
      }
    }catch(e){if(!auto)toast(message(e))}
    finally{busy=false;refresh()}
  }
  function start(){
    if(!cloud.ready)return;
    document.addEventListener('visibilitychange',()=>document.hidden?clearTimeout(watch):schedule(50));
    window.addEventListener('online',refresh);window.addEventListener('pageshow',refresh);
    poll();
  }
  return {radio,act,start,refresh,draw,open,profilePage,tick,rally,get policy(){return book?.policy},get pendingReturn(){return !!book?.resume},get inviting(){return view==='invite'}};
};
