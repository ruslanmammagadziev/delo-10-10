// Shared village. A visit is scoped to one signed player and one public session.
// Neighbours participate in local collisions. Private activities keep their own roster.
window.KubachiLiveWorld=function({ui,cloud,p,trip,social,el,b,html,icon,sheet,toast,opened,close,go,spots,names,cars,place,blocked,tg}){
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), gap=u=>u.away||selfOutside()?Infinity:p.inside&&p.inside===u.inside?
    Math.hypot(u.ix-p.ix,u.iz-p.iz):dist(p,u);
  const ownKey='kubachi.live.seq.'+cloud.profile;
  let seq=0,gen=0,seat='',self='',clock=0,rev=0,seen=0,lastSync=0,due=0,busy=false,inflight=false;
  let lastTalk,gesture='',gestureAt=0,roster=[],blockedList=[],page='',focus='',notice=0,painted='',refreshAt=0;
  let moving=false,misses=0,held=false,operation=0,arrival='';
  let started=false,anonymous=false,paused=false,away=false,joining=false,welcomed=false,named=false,retryAt=0,tries=0;
  let listing=false,after=0,inbox=[],sending=false,offMap=false,profile=false,canShare=false;
  let shuttle=null,busLag=0,busStamp=0;
  const unread=new Set(),guests=new Map();
  const active=()=>!!seat,now=()=>Date.now()+clock,muted=()=>['hidden','solo'].includes(social.policy);
  const radio=social.radio;
  radio?.bind(()=>seat&&!muted()&&performance.now()-seen<4500?{room:seat,me:seat,peers:roster
    .filter(u=>u.talk&&!u.far&&u.inside===(p.inside||0)&&!u.away&&!u.stale&&!selfOutside()&&gap(u)<30&&now()-u.at<3500)
    .sort((a,b)=>gap(a)-gap(b)).slice(0,9).map(u=>({...u,radioKey:u.talk}))}:null);
  const modes=['Общее село','С друзьями','Один'];
  const words={wave:'Машет рукой',race:'Зовёт на гонку',ride:'Зовёт прокатиться',tea:'Ждёт в Мархарае',photo:'Зовёт на фото',tower:'Идёт к башне',show:'Зовёт на автосходку',fire:'Зовёт на встречу села',horn:'Сигналит у отеля'};
  const byId=id=>guests.get(id);
  const selfOutside=()=>p.inside&&p.inside!==10&&p.inside!==8||blocked();
  const here=u=>!u.far&&!selfOutside()&&(!u.together||festival?.driving)&&!u.riding&&!u.away&&u.inside===(p.inside||0);
  const liveId='liveWorld';
  function next(save=false){
    try{if(save)seq=Math.max(seq,Number(localStorage.getItem(ownKey))||0)}catch{}
    seq=Math.max(seq+1,Date.now());
    if(save)try{localStorage.setItem(ownKey,String(seq))}catch{}
    return seq;
  }
  function area(u){
    if(u.away||!Number.isFinite(u.x)||!Number.isFinite(u.z))return '';
    if(u.inside===8)return names[5];
    if(u.inside===10)return names[1];
    let best=Infinity,title='';
    for(const i of [0,1,2,3,4,5,6,7,8,9,10,11,12,17]){
      if(!spots[i]||!names[i])continue;
      const d=(spots[i][0]-u.x)**2+(spots[i][1]-u.z)**2;
      if(d<best){best=d;title=names[i]}
    }
    return best>160000?'Окрестности села':title;
  }
  const visit=(data,keep=false)=>cloud.api('live',{directory:true,compact:true,pack:1,enroll:true,...data},keep);
  function pose(){
    offMap=!!selfOutside();
    if(offMap)return {away:true};
    const indoors=p.inside===10||p.inside===8;
    const busyStreet=!indoors&&roster.some(u=>!u.away&&!u.far&&dist(u,p)<134);
    const park=p.park;
    return {fall:p.car<0&&p.hit?.fall?[p.hit.age,p.hit.side,Number(!!p.hit.forward)]:undefined,
      feastCamera:p.feastCamera||undefined,fest:p.fest||undefined,onFootHerd:p.car<0&&!!p.herd,busLag:p.serviceBus?.lag||0,district:busyStreet?p.readDistrict?.(true):undefined,people:busyStreet?p.people:undefined,
      park:park&&{x:park.x,z:park.z,a:park.a,car:park.car,kit:park.kit,paint:park.paint,livery:park.livery,hood:park.hood,scars:park.scars,flatMask:park.flatMask},
      instrument:p.instrument,scars:p.scars,flatMask:p.flatMask,disabled:p.disabled,emote:p.emote,sos:p.park?.salvage?'bog':p.wanted?'police':undefined,
      horse:p.horse||undefined,talk:p.villageKey,band:p.bandKey,riding:!!p.ride,x:p.x,z:p.z,a:p.a,car:p.car,paint:p.paint||0,kit:p.kit||0,livery:p.livery||0,hero:p.hero,look:p.look,run:!!p.run,
      speed:p.speed||0,lift:p.lift||0,inside:indoors?p.inside:0,lower:p.lower||undefined,dish:p.dish||undefined,ix:indoors?p.ix:0,iz:indoors?p.iz:0,
      sitting:!!p.sitting,action:p.action==='dance'?'dance':'',gesture,gestureAt};
  }
  const msg=e=>({private:'Сначала выбери доступ «По запросу» или «Можно зайти»',closed:'Встреча завершена. Можно войти снова.',
    already:'Сначала выйди из закрытой компании',expired:'Игрок уже ушёл или ответил',later:'Слишком часто. Попробуй чуть позже',
    busy:'Повторяем вход…',telegram:'Перезапусти игру в Telegram',consent:'Подтверди вход в общее село'}[e?.message]||'Нет ответа от села. Попробуй ещё раз');
  function reset(){
    if(radio?.street())radio.stop();
    festival?.clear();gen++;seat=self=gesture='';gestureAt=seen=rev=lastSync=misses=0;busy=inflight=moving=false;
    roster=[];guests.clear();blockedList=[];painted='';p.liveWave=false;
    joining=sending=false;inbox=[];unread.clear();after=0;hideAlert();mail?.reset();
  }
  function leave(silent=false,server=true){
    if(!silent)paused=true;
    const was=seat,wasEntering=busy&&!was;
    reset();
    if(was&&server)visit({action:'leave',seat:was,seq:next(true)},true).catch(()=>{});
    if(!silent&&(was||wasEntering)){if(opened()===liveId)close();toast('Ты вышел из общего села')}
  }
  function receive(v,sent,initial=false){
    if(!v?.seat||!Array.isArray(v.peers)||!initial&&seat!==v.seat)return;
    const t=performance.now(),dt=t-sent,continuous=seen&&t-seen<4500;
    if(v.seq<rev)return;
    if(v.shuttle!==undefined)shuttle=v.shuttle;
    if(Number.isFinite(v.busLag)&&v.now>=busStamp){busLag=v.busLag;busStamp=v.now}
    rev=v.seq;seq=Math.max(seq,rev);seat=v.seat;self=v.name;seen=t;misses=0;
    clock=v.now+Math.min(dt/2,1200)-Date.now();blockedList=v.blocked||[];
    if(typeof v.listing==='boolean')listing=v.listing;
    named=!!v.named;profile=!!v.profile;canShare=!!v.canShare;
    const changed=[],arrivals=[];
    if(v.outlying?.length)for(const [pid,name,at,x,z,car,a,speed,riding,handle,fest,debut] of v.outlying){
      v.peers.push({pid,name,at,far:true,fest,debut,x:x/10,z:z/10,car,a:a/100,speed:speed/10,riding:!!riding,handle:handle||undefined,lift:0});
    }
    roster=v.peers.map(q=>{
      const prev=byId(q.pid),old=prev?.net;
      const u=prev&&!q.away&&!old?.away&&!q.far&&!old?.far?prev:{...q,publicGuest:true,peer:true};
      if(!initial&&!prev&&!q.together&&continuous)arrivals.push(q);
      if(q.relation==='incoming'&&prev?.relation!=='incoming')changed.push(q.name+' предлагает дружбу');
      if(q.relation==='friend'&&prev&&prev.relation!=='friend'){changed.push('Вы теперь друзья! Открой «Мои друзья»');social.refresh()}
      if(q.gesture&&words[q.gesture]&&q.gestureAt!==old?.gestureAt&&v.now-q.gestureAt<5000){
        const all=q.gesture==='show'||q.gesture==='fire';
        if(all||here(q)&&gap(q)<22)changed.push(q.name+' · '+words[q.gesture]);
        if(q.gesture==='horn'&&here(q)&&gap(q)<38)ui?.playHorn(q);
      }
      if(!old||q.far||old.far||q.away||old.away||q.inside!==old.inside||q.car!==old.car||dist(old,q)>Math.max(14,.05*(q.at-old.at)+6)){
        Object.assign(u,q);u.vx=u.vz=0;
      }else if(q.at>old.at){
        const seconds=Math.max(.035,(q.at-old.at)/1000);
        const vx=(q.x-old.x)/seconds,vz=(q.z-old.z)/seconds;
        const max=q.horse?13:q.car<0?11:62,scale=Math.min(1,max/Math.max(.001,Math.hypot(vx,vz)));
        u.vx=vx*scale;u.vz=vz*scale;
      }
      Object.assign(u,{net:q,feastCamera:q.feastCamera||0,fest:q.fest||0,horse:q.horse||0,minibus:q.car===8&&shuttle?.[0]===q.pid,district:q.district,instrument:q.instrument,park:q.park,emote:q.emote,scars:q.scars,flatMask:q.flatMask,disabled:q.disabled,sos:q.sos,name:q.name,partyPid:q.partyPid,together:!!trip.state?.village&&!!q.together,riding:q.riding,talk:q.talk,handle:q.handle,hero:q.hero,look:q.look,paint:q.paint,kit:q.kit||0,livery:q.livery||0,sitting:q.sitting,lower:q.lower,dish:q.dish,relation:q.relation,friendCode:q.friendCode,
        gesture:q.gesture,gestureAt:q.gestureAt,at:q.at,remote:true});
      return u;
    });
    guests.clear();for(const u of roster)guests.set(u.pid,u);
    receiveNotes(v);mail?.receive(v);
    festival?.receive(v);
    if(!changed.length&&arrivals.length){
      const visible=arrivals.filter(u=>cloud.notifyVillage?.(u)??true);
      const guest=visible.find(u=>u.relation==='friend')||visible[0];
      if(guest)changed.push(visible.length>1?'В селе новые игроки · '+visible.length:guest.name+(guest.debut?' впервые в селе':' заходит в село'));
    }
    if(changed.length&&t>notice&&!opened()&&!festival?.driving){toast(changed[0],2500);notice=t+3700}
    const welcome=document.querySelector?.('#rc-welcome [data-go="liveWorld"]');
    if(welcome)welcome.dataset.online=roster.length?String(1+roster.length):'';
    if(initial&&roster.length&&!selfOutside()&&!p.inside&&p.car<0&&!p.lift&&!p.speed&&Math.hypot(p.x-spots[0][0],p.z-spots[0][1])<.4){
      const [x,z,a]=spots[0];
      // Only resolve an overlap at the default spawn. Never warp a driver or a returning visitor.
      const free=(dx,dz)=>!roster.some(r=>!r.away&&!r.inside&&Math.hypot(r.x-x-dx,r.z-z-dz)<.85);
      if(!free(0,0)){
        for(let i=0;i<35;i++){
          const n=((v.spawn??v.slot??1)+i)%35,dx=[0,1,-1,2,-2,3,-3][n%7]*1.23,dz=Math.floor(n/7)*1.18;
          if(free(dx,dz)&&(!ui?.world?.pass||ui.world.pass(p,x+dx,z+dz))){place(x+dx,z+dz,a);break}
        }
      }
    }
  }
  const privateTrip=()=>trip.state?!trip.state.village:!!social.pendingReturn;
  const canArrive=()=>started&&!paused&&!away&&cloud.ready&&['ask','open'].includes(social.policy)&&
    !document.hidden&&!privateTrip();
  function retry(){
    tries++;retryAt=performance.now()+Math.min(30000,1100*2**Math.min(5,tries-1));
  }
  async function enter(auto=false){
    if(busy||seat)return;
    if(!cloud.ready)return go('telegram');
    if(privateTrip()||!social.policy&&trip.remembered())return social.open();
    if(muted())return social.act('so:privacy');
    if(!started&&selfOutside())return toast('Выйди на улицу и заверши текущее занятие');
    // Background entry must not close a phone, map or story opened during the request.
    const run=++gen,start=performance.now(),order=next(true),cancel=next(true);
    paused=false;joining=auto;busy=true;draw();
    try{
      const data=await visit({...(auto||started?{action:'arrive',anonymous}:{action:'enter',consent:true}),seq:order,visits:true,pose:pose(),festival:festival?.poll(true)});
      if(gen!==run||privateTrip()||document.hidden||!started&&selfOutside()||muted()||(auto?!canArrive():opened()!==liveId)){
        if(data?.seat)visit({action:'leave',seat:data.seat,forget:muted(),seq:cancel},true).catch(()=>{});
        return;
      }
      receive(data,start,true);
      if(!seat)throw Error('closed');
      anonymous=false;due=retryAt=tries=0;
      if(opened()===liveId&&page==='work')return;
      if(opened()===liveId&&page==='start')page='list';
      if(!auto)close();
      if(!welcomed||!auto){
        welcomed=true;arrival='В селе тебя видят как «'+self+'»'+(roster.length?' · Онлайн '+(roster.length+1):'');
        if(listing&&cloud.village){
          try{
            const key=ownKey+'.residents';
            if(!localStorage.getItem(key)){
              arrival+=' · Карточка остаётся в «Жителях». Скрыть её можно в разделе «Доступ».';
              localStorage.setItem(key,'1');
            }
          }catch{}
        }
        if(!opened())toast(arrival,arrival.length>65?5800:2600);
      }
      festival?.entered();
    }catch(e){
      if(gen===run){
        retry();
        if(e.message==='private'||e.message==='already')social.refresh();
        if(!auto)toast(msg(e));
      }
    }finally{if(gen===run){joining=busy=false;draw()}}
  }
  let heartbeat;
  function sync(t){
    if(inflight)return heartbeat;
    return heartbeat=updatePresence(t);
  }
  async function updatePresence(t){
    const run=gen,order=operation;inflight=true;lastSync=t;
    try{
      const data=await visit({action:'sync',seq:next(),seat,after,pose:pose(),festival:festival?.poll()});
      if(run===gen&&order===operation)receive(data,t);
    }catch(e){
      if(run!==gen||order!==operation)return;
      if(['private','closed','already','telegram'].includes(e.message)){
        leave(true,false);retry();
        if(e.message==='private'||e.message==='already')social.refresh();
        if(!started||e.message==='telegram')toast(msg(e));
        return;
      }
      misses++;
    }finally{
      if(gen===run){
        inflight=false;
        const fast=!offMap&&(moving||roster.some(u=>!u.away&&!u.far&&Math.abs(u.net.speed)>.2));
        // Mounted racers get positions from liveRace. Keep the separate
        // village heartbeat for presence, messages and voice only.
        const interval=festival?.driving?(festival.race?.horse?850:185):!roster.length?1300:fast?235:590;
        due=order!==operation?0:misses?performance.now()+Math.min(4500,450*misses):t+interval;
      }
    }
  }
  const wrap=d=>Math.atan2(Math.sin(d),Math.cos(d));
  function sample(u,dt,t){
    const q=u.net,age=Math.max(0,(t-q.at)*.001);
    u.sweepFrom={x:u.x,z:u.z,a:u.a,ix:u.ix,iz:u.iz,lift:u.lift};
    u.voiceLevel=radio?.level?.(u.pid)||0;
    u.time=q.at;u.sampleAge=u.captureAge=age;u.to=q;u.v=q.speed;
    const car=q.car>=0,coast=Math.abs(q.speed)>.15?Math.min(car?.34:.24,age):0;
    const s=1-Math.exp(-dt*(car?13:16));
    u.x+=(q.x+u.vx*coast-u.x)*s;u.z+=(q.z+u.vz*coast-u.z)*s;
    u.ix+=((q.ix||0)-u.ix)*s;u.iz+=((q.iz||0)-u.iz)*s;
    u.a+=wrap(q.a-u.a)*s;u.speed+=((age>1.3?0:q.speed)-u.speed)*s;u.run=age<1.3&&!!q.run;
    u.lift+=(q.lift-u.lift)*s;
    u.action=q.action||(!car&&q.gesture==='wave'&&t-q.gestureAt<2700?'wave':'');
    if(!car&&q.fall&&q.fall[0]+age<3.35){
      u.hit={age:q.fall[0]+age,fall:true,side:q.fall[1],forward:!!q.fall[2]};
    }else delete u.hit;
    u.stale=age>2.5;
    if(ui?.world?.ground&&q.car<0&&!q.inside)u.footY=(ui.world.ground(u.x,u.z)??0)+u.lift;
  }
  function tick(t,dt){
    if(opened()===liveId&&t>refreshAt&&!held){refreshAt=t+500;draw()}
    if(document.hidden||away)return;
    if(!seat){
      if(muted())paused=false;
      if(!busy&&t>=retryAt&&canArrive())enter(true);
      return;
    }
    if(privateTrip()||!started&&selfOutside()||muted()){
      leave(true,!trip.state);return;
    }
    const at=now();
    festival?.tick(t,dt);
    const channel=p.bandKey||p.villageKey;
    if(channel!==lastTalk){lastTalk=channel;due=0}
    if(gesture&&(selfOutside()||at-gestureAt>6500)){gesture='';gestureAt=0;due=0}
    p.liveWave=gesture==='wave'&&at-gestureAt<2700&&p.car<0&&!p.action&&!p.hit;
    if(t-seen>12000){
      roster=[];guests.clear();unread.clear();hideAlert();
      if(t-seen>60000){leave(true);retry();return}
    }
    const walking=Math.abs(p.speed)>.2;
    if(moving!==walking||offMap!==!!selfOutside()){moving=walking;due=0}
    if(!inflight&&!busy&&!sending&&t>=due&&t-lastSync>110)sync(t);
    for(const u of roster)if(!u.away&&!u.far)sample(u,dt,at);
  }
  // Give simultaneous arrivals distinct lanes at the door and in the aisle.
  // Use real poses only to skip occupied spots, never move a walking visitor.
  function arrivalPoint(base,inside){
    if(!seat)return base;
    const [x,z,a]=base,slot=roster.filter(u=>u.pid<seat).length;
    for(let i=0;i<12;i++){
      const n=(slot+i)%12,lane=[0,1,-1,2][n%4],row=Math.floor(n/4);
      const dx=inside?[0,1,-1,2][Math.floor(n/3)]*.93:Math.sin(a)*lane*1.05+Math.cos(a)*row;
      const dz=inside?[0,.86,-.86][n%3]:-Math.cos(a)*lane*1.05+Math.sin(a)*row;
      const occupied=roster.some(({net:u})=>!u.away&&!!u.inside===inside&&
        Math.hypot((inside?u.ix:u.x)-x-dx,(inside?u.iz:u.z)-z-dz)<.79);
      if(!occupied)return [x+dx,z+dz,a];
    }
    return base;
  }
  const nearby=()=>roster.filter(u=>here(u)&&gap(u)<(p.inside?35:174)&&now()-u.at<10000).sort((a,b)=>gap(a)-gap(b));
  function prompt(){
    if(!seat||p.ride||p.car>=0||p.action||p.climb||p.inside||p.hit||p.lift)return;
    const u=roster.filter(v=>here(v)&&!v.stale&&gap(v)<3.15&&Math.abs(v.speed)<1.9).sort((a,b)=>gap(a)-gap(b))[0];
    if(u)return ['lv:person:'+u.pid,u.relation==='incoming'?'Заявка':u.relation==='friend'?'Друг':'Знакомство'];
  }
  // The venue rotates on the server clock, even if players open different games.
  const meets=[
    [5,'Автосходка','Покажи машину у отеля. Кто первым бросит вызов до Маяка?','race'],
    [1,'Кофе в Мархарае','Собираемся внутри за кофе. Помаши тому, кого узнал.','tea'],
    [2,'Вечер у башни','Встречаемся у входа, чтобы сделать общее фото.','tower'],
    [13,'Выходи в круг','Встреться с другими игроками на танцплощадке базара.','wave'],
    [17,'Пробег от моста','Соберите колонну и проедьте от моста до отеля.','ride']
  ];
  const event=()=>meets[Math.floor(now()/900000)%meets.length];
  function eventButton(){
    if(selfOutside())return '';
    if(festival)return festival.cards();
    const [i,title]=event(),mins=15-Math.floor(now()/60000)%15;
    const n=roster.filter(u=>Math.hypot(u.x-spots[i][0],u.z-spots[i][1])<23).length;
    return entry('event',title,names[i]+' · ещё '+mins+' мин'+(n?' · на месте '+n:''),'flag');
  }
  const entry=(id,title,hint,image='people',cls='')=>b('lv:'+id,
    '<i>'+icon(image,22)+'</i><span><strong>'+html(title)+'</strong><small>'+html(hint)+'</small></span><em>›</em>','lv-line '+cls);
  const button=(id,title,cls='')=>b('lv:'+id,title,cls,busy);
  const label=u=>u.together?'В твоей компании':u.riding?'Пассажир':u.away?'В игре':u.stale?'Связь с задержкой':u.action==='dance'?'Танцует':u.gesture&&now()-u.gestureAt<6600?words[u.gesture]:
    u.inside===8?(u.lower?'В спа':'В ресторане отеля'):u.inside?'В Мархарае':u.car>=0?cars[u.car]:u.horse?'Верхом':'Пешком';
  const distText=u=>u.away||selfOutside()?'Онлайн':Math.ceil(gap(u))+'\u00a0м';
  const desc=u=>(u.relation==='incoming'?'Хочет дружить':u.relation==='sent'?'Заявка отправлена':label(u))+(u.away||selfOutside()?'':' · '+distText(u));
  const hint=()=>trip.state&&!trip.state.village?'Моя компания · '+(trip.state.peers.length+1)+' / 10':seat?'Онлайн · '+(roster.length+1)+(messages()?'　✉ '+messages():''):
    social.policy==='solo'?'Играю один':social.policy==='hidden'?'Невидимка':joining?'Подключаемся…':'Село и друзья';
  const phone=()=>b('liveWorld','<i>'+icon('people',22)+'</i><span><strong>Живые Кубачи</strong><small>'+hint()+'</small></span><b>›</b>','lv-door');
  const note=text=>'<p class="lv-note">'+text+'</p>';
  function workEntry(){
    if(!cloud.ready)return note('Для профессий нужен вход через Telegram.')+b('telegram','Открыть в Telegram','main');
    if(privateTrip()||!social.policy&&trip.remembered())return note('Профессии доступны в общем селе. Сначала выйди из закрытой компании. Заходить в игру заново не нужно.')+
      (trip.state?b('askLeave','Выйти из компании…','main'):button('friends','К компании','main'));
    if(muted())return note('Для смены нужно быть видимым в общем селе. В разделе «Доступ» выбери «По запросу» или «Можно зайти», затем снова открой «Кубачи RP».')+button('privacy','Изменить доступ','main');
    if(!started&&selfOutside())return note('Выйди на улицу и заверши текущее занятие.')+b('close','Вернуться в игру');
    return note('Профессии доступны в общем селе. Другие игроки увидят твоё имя и место на карте.')+
      button('enter',busy?'Подключаемся…':focus==='cabs'?'Войти и вызвать такси':'Войти и выбрать профессию','main');
  }
  function modesPage(){
    if(!cloud.ready)return note('Открой основную игру в Telegram для встречи с другими игроками.')+b('telegram','Открыть в Telegram','main')+b('close','Играть одному');
    const resume=privateTrip()||!social.policy&&trip.remembered();
    const disabled=muted()||resume||!started&&selfOutside();
    const message=resume?'Заверши поездку в компании перед входом.':muted()?'Сейчас ты скрыт от других игроков.':!started&&selfOutside()?'Доступно на улице и в Мархарае.':'Видны имя, герой и место на карте. Псевдоним можно выбрать в разделе «Доступ». Рация доступна в компании.';
    const call=resume?button('friends','К компании','main'):muted()?button('privacy','Изменить доступ','main'):disabled?b('close','Вернуться в игру'):button('enter',busy?'Подключаемся…':'Войти в общее село','main');
    return '<div class="lv-modes"><section class="lv-poster"><div><small><i></i> ОБЩИЙ МИР</small><strong>'+modes[0]+'</strong></div></section>'+
      note(message)+'<div class="lv-choices">'+call+(!resume?entry('friends',modes[1],'Компания до десяти человек','people'):'')+
      (resume?'':entry('solo',modes[2],social.policy==='solo'?'Приглашения отключены':'Скрыть статус и отключить приглашения','hero'))+'</div></div>';
  }
  // Keep the conversation in memory and scoped to the two current visits.
  // Refresh only the log so that a new pose never replaces an active input.
  let alert,alertTimer;
  function hideAlert(){
    if(alert){clearTimeout(alertTimer);alert.remove();alert=null}
  }
  function announce(u){
    if(opened()||festival?.driving||document.hidden||!document.body)return;
    hideAlert();
    const item=document.createElement('button');
    alert=item;item.dataset.peer=u.pid;item.className='lv-alert';
    item.innerHTML='<i>'+icon('people',20)+'</i><span>'+html(u.name)+'</span><b>Ответить　›</b>';
    item.setAttribute('aria-label','Новое сообщение от '+u.name+'. Ответить');
    item.onclick=()=>{hideAlert();if(!opened()&&byId(u.pid)&&!festival?.driving)show('chat',u.pid)};
    document.body.appendChild(item);
    alertTimer=setTimeout(hideAlert,5500);
  }
  function receiveNotes(v){
    const floor=Math.floor(v.now/1000)-600;
    inbox=inbox.filter(n=>n.stamp>=floor&&byId(n.peer));
    for(const id of unread)if(!byId(id)||!inbox.some(m=>m.peer===id&&!m.mine))unread.delete(id);
    if(alert&&(!(unread.has(alert.dataset.peer)||mail?.has(alert.dataset.peer))||opened()))hideAlert();
    const seen=new Set(inbox.map(n=>n.key));
    let incoming;
    for(const n of v.notes||[]){
      const mine=n.sender===seat,peer=mine?n.recipient:n.sender,key=n.sender+':'+n.stamp;
      if(!byId(peer)||seen.has(key)||n.stamp<floor||(!mine&&n.recipient!==seat))continue;
      inbox.push({key,peer,mine,stamp:n.stamp,body:n.body});seen.add(key);
      if(!mine&&!(page==='chat'&&opened()===liveId&&peer===focus)){
        unread.add(peer);incoming=byId(peer);
      }
    }
    after=Math.floor(v.now/1000);
    if(inbox.length>256)inbox=inbox.slice(-256);
    if(incoming)announce(incoming);
    if(page==='chat'&&opened()===liveId)draw();
  }
  function chat(box){
    const u=byId(focus);
    if(!u)return false;
    unread.delete(focus);hideAlert();
    let form=box.querySelector?.('#lv-write');
    if(!form){
      painted='';
      box.innerHTML='<div class="lv-head">'+button('person:'+focus,'‹ Профиль')+
        '<strong dir="auto"></strong>'+button('list','Все')+'</div>'+
        '<div id="lv-log" role="log" aria-live="polite"></div>'+
        '<form id="lv-write"><input type="text" aria-label="Личное сообщение" maxlength="240" autocomplete="off" placeholder="Напиши сообщение" enterkeyhint="send">'+
        '<button type="submit" class="main">Отправить</button></form>'+
        '<small class="lv-info">Личный чат · сообщения видны до 10 минут</small>';
      form=box.querySelector('#lv-write');
      form.onsubmit=e=>{e.preventDefault();sendNote(form)};
    }
    box.querySelector('.lv-head strong').textContent=u.name;
    const log=box.querySelector('#lv-log'),rows=inbox.filter(m=>m.peer===focus);
    const key=rows.map(n=>n.key).join('/');
    if(log.dataset.messages!==key){
      const bottom=!log.dataset.messages||log.scrollHeight-log.scrollTop-log.clientHeight<45;
      log.dataset.messages=key;
      log.innerHTML=rows.length?rows.map(m=>'<div class="lv-bubble'+(m.mine?' mine':'')+'" dir="auto">'+html(m.body)+'</div>').join(''):
        '<p>Здесь можно познакомиться или договориться, где встретиться.</p>';
      if(bottom||rows.at(-1)?.mine)log.scrollTop=log.scrollHeight;
    }
    form.querySelector('button').disabled=sending;
    return true;
  }
  async function sendNote(form){
    const input=form.querySelector('input'),text=input.value.trim(),peer=focus,run=gen;
    if(!text||sending||busy||!seat||!byId(peer))return;
    sending=true;operation++;
    const start=performance.now();draw();
    try{
      const data=await visit({action:'say',seat,peer,text,after});
      if(run!==gen)return;
      if(input.value.trim()===text)input.value='';
      receive(data,start);
    }catch(e){if(run===gen)toast(e.message==='later'?'Подожди секунду перед отправкой':msg(e))}
    finally{if(run===gen){sending=false;due=0;draw()}}
  }
  const mail=window.KubachiSquareChat?.({cloud,seat:()=>seat,byId,html,entry,button,toast,opened:()=>opened()===liveId,announce,show,hideAlert});
  const waiting=id=>unread.has(id)||mail?.has(id),messages=()=>unread.size+(mail?.count||0);
  const rowFor=u=>'<div class="lf-peer">'+entry((waiting(u.pid)?'chat:':'person:')+u.pid,u.name,
    (waiting(u.pid)?'Новое сообщение · ':'')+desc(u),u.car>=0?'auto':'hero',
    waiting(u.pid)||u.relation==='incoming'?'lv-new':'')+'</div>';
  function village(all=false){
    const down=performance.now()-seen>3800;
    const rank=u=>waiting(u.pid)?0:u.relation==='incoming'?1:u.relation==='friend'?2:here(u)&&gap(u)<24?3:4;
    const sorted=roster.slice().sort((a,b)=>rank(a)-rank(b)||gap(a)-gap(b));
    if(all)return button('list','‹ К игрокам','lv-sub')+sorted.map(rowFor).join('');
    return '<div class="lv-self"><i></i><strong>'+html(self)+'</strong><span>'+(down?'Нет связи':'Онлайн · '+(roster.length+1))+'</span>'+b('lv:options','Доступ','lv-exit')+'</div>'+
      (roster.length?'<section class="lv-neighbours">'+sorted.slice(0,3).map(rowFor).join('')+
        '</section>':
        note(down?'Проверяем соединение':'Ты здесь первым. Остальные появятся на карте, как только зайдут в игру.'))+
      '<div class="lv-duo">'+b('residents',icon('people',18)+' Жители Кубачи')+b('map',icon('map',18)+' На карте')+'</div>'+
      (mail?.available?mail.tabs():'')+
      '<div class="lv-duo">'+b('nb:offers','Приглашения')+button('plus','Общение　›')+'</div>'+
      (festival?.race?.members.some(v=>v.pid===seat)?b('lf:race','Вернуться к заезду','main'):'');
  }
  function moreWays(){
    return button('list','‹ К игрокам','lv-sub')+b('nb:circle','Недавние встречи','lv-sub')+
      (radio?button('talk',radio.street()?'Голос рядом · включён':'Голос рядом　›','lv-sub'):'')+
      '<div class="lv-commands"><div class="lv-duo">'+button('wave',icon('hand',18)+' Привет')+button('gestures','Позвать　›')+'</div>'+
      '</div>'+
      eventButton()+
      (blockedList.length?button('muted','Скрытые игроки · '+blockedList.length,'lv-sub'):'');
  }
  function options(){
    return '<div class="lv-self"><i></i><strong>'+html(self)+'</strong></div>'+
      note(named?'В общем селе видно твоё имя из Telegram, героя и место на карте.':'Другим игрокам виден псевдоним, герой и место на карте.')+
      button('display',named?'Показывать псевдоним':'Показывать имя из Telegram','main')+
      (named&&canShare?button('profile',profile?'Скрыть ссылку на Telegram':'Показать мой @ник всему селу')+note('Ссылка видна до выхода из села. Её можно скрыть в любой момент.'):'')+
      note('В «Жителях Кубачи» остаются игровое имя, портрет, время визита и достижения. После выхода тебе могут написать. Скрыть карточку и историю можно в любой момент.')+
      button('listing',listing?'Скрывать мои визиты':'Показывать мои визиты и карточку')+
      button('privacy','Доступ для друзей')+button('leave','Выйти до следующего запуска')+
      button('solo','Всегда играть одному')+button('list','Назад','lv-sub');
  }
  function contact(u){
    if(!u)return note('Игрок вышел из общего села.')+button('list','К остальным');
    const rel=u.relation,can=rel==='friend';
    const header='<div class="lv-self lf-person"><i></i><strong>'+html(u.name)+'</strong><span>'+distText(u)+'</span></div>'+
      note(html([label(u),area(u)].filter(Boolean).join(' · ')));
    if(page!=='extras')return header+(ui.rideButton?.(u)||'')+
      (!u.away?'<div class="lf-invite">'+b('lf:quick:'+u.pid,'Позвать на гонку','lf-road')+b('lf:horses:'+u.pid,'Позвать на скачки','lf-ride')+'</div>':'')+
      (u.sos?b('nb:tools:'+u.pid,'Помочь соседу','main'):'')+
      '<div class="lv-duo">'+button('chat:'+u.pid,waiting(u.pid)?'Ответить':'Написать')+button('extras:'+u.pid,rel==='incoming'?'Заявка и ещё':'Ещё　›')+'</div>';
    return header+button('person:'+u.pid,'‹ К игроку','lv-sub')+b('residents:'+u.pid,'Карточка жителя')+
      (!u.away?b('lf:moon:'+u.pid,'Позвать на ночную гонку')+b('nb:tools:'+u.pid,'Действия рядом　›'):'')+
      (u.handle?button('telegram:'+u.pid,'Telegram · @'+html(u.handle)):'')+
      (!u.away?'<div class="lv-duo">'+button('track:'+u.pid,'Показать путь')+button('meet:'+u.pid,'Подойти к игроку')+'</div>':'')+
      (u.together?button('friends','Ваша компания'):can?button('invite:'+u.pid,'Позвать в компанию','main')+note('Останетесь в общем селе. Можно ехать в одной машине или зайти в дом.'):
      note('Можно переписываться без заявки. Друзья могут приглашать друг друга в компанию.')+
      (rel==='incoming'?button('accept:'+u.pid,'Принять заявку','main')+button('dismiss:'+u.pid,'Отклонить'):
      rel==='sent'?note('Заявка отправлена')+button('dismiss:'+u.pid,'Отменить заявку'):button('request:'+u.pid,'Предложить дружбу','main')))+

      button('block:'+u.pid,'Скрыть друг от друга','lv-sub');
  }
  function draw(force=false){
    if(opened()!==liveId)return;
    const box=el.querySelector('#lv-pane');if(!box)return;
    if(!seat&&page!=='work')page='start';
    if(seat&&mail?.draw(box,page,focus))return;
    if(page==='chat'&&seat&&chat(box))return;
    const [i,title,brief,signal]=event();
    const body=page==='work'?workEntry():page==='start'?modesPage():festival&&festival.handles(page)?festival.page(page):page==='plus'?moreWays():['person','chat','extras'].includes(page)?contact(byId(focus)):
      page==='talk'?note('В радиусе 30 м слышны игроки, которые тоже включили голос. Отойди, и звук стихнет. В доме слышно только свою компанию.')+
        note('Удерживай микрофон для разговора. После отпускания передача прекращается. Прямое соединение может раскрыть IP-адрес собеседнику.')+
        note('Открытый микрофон передаёт голос всем подключённым рядом, пока ты в игре. Нажми на микрофон для отключения. Меню и сворачивание прерывают передачу.')+
        button('openMic','Говорить без удержания')+button('listen',radio?.street()?'Выключить голос':'Включить голос рядом','main')+button('list','Назад'):
      page==='options'?options():page==='people'?village(true):
      page==='muted'?blockedList.map(u=>entry('unblock:'+u.pid,u.name,'Снова видеть друг друга')).join('')+button('list','Назад'):
      page==='gestures'?note('Те, кто рядом, увидят твой сигнал.')+
        [['race','До Маяка?','flag'],['ride','Прокатимся?','auto'],['tea','На кофе!','cup'],['photo','Соберёмся для фото','camera'],['tower','К башне!','map']].map(([k,l,ic])=>button(k,icon(ic,20)+' '+l)).join('')+button('list','Назад','lv-sub'):
      page==='event'?'<h3>'+title+'</h3>'+note(brief)+note(names[i]+' · '+Math.round(Math.hypot(p.x-spots[i][0],p.z-spots[i][1]))+' м')+
        b('mark'+i,'Показать путь','main')+button(signal,'Позвать остальных')+b('phCamera','Сделать фото')+button('list','Назад','lv-sub'):village();
    if(!force&&painted===body)return;
    if(held&&!force)return;
    const cur=box.closest('.sheet'),top=cur?.scrollTop||0;
    const key=box.contains(document.activeElement)&&document.activeElement.dataset?.go;
    painted=body;box.innerHTML=body;
    if(key)Array.from(box.querySelectorAll('button')).find(n=>n.dataset.go===key)?.focus({preventScroll:true});
    if(cur)cur.scrollTop=top;
  }
  function show(to=seat?'list':'start',id){
    page=to;focus=id;held=false;hideAlert();
    const notify=document.getElementById('notify');
    if(notify&&(arrival&&notify.textContent===arrival||festival?.handles(to)||to!=='start'&&/ · Зовёт |^Сбор на гонку · |^Село собирается · /.test(notify.textContent)))notify.hidden=true;
    arrival='';
    const title=to==='work'?'Кубачи RP':festival?.handles(to)?festival.title(to):to==='talk'?'Голос рядом':to==='rooms'?'Переписки':to==='commons'?'Чат села':to==='chat'||to==='thread'?'Личные сообщения':to==='options'?'Доступ к профилю':to==='people'?'Все игроки':to==='person'?'Игрок':to==='extras'?'Действия':to==='gestures'?'Сигналы':to==='muted'?'Скрытые игроки':to==='event'?'Встреча в селе':to==='plus'?'Общение':'Друзья';
    const tabs=to==='list'||to==='start'?ui?.friendTabs?.('liveWorld')||'':'';
    sheet(to==='person'?'':title,tabs+'<div id="lv-pane"></div>',liveId,tabs?'Кубачи RP':'Кубачи　/　Друзья');
    if(to!=='start'&&to!=='list')tg.back(()=>to==='chat'||to==='extras'?show('person',id):show());
    draw(true);
  }
  async function act(id){
    const [,op,target]=id.split(':');
    if(id===liveId||op==='list'){festival?.cancelRedirect();return show()}
    if(op==='work'&&!seat)return show('work',target);
    if(op==='event'&&festival&&seat)return festival.act('lf:event');
    if(op==='leave'){leave();return}
    if(op==='friends')return social.open();
    if(op==='privacy')return social.act('so:privacy');
    if(busy||sending)return;
    if(op==='solo'){
      if(social.policy==='solo'){close();return}
      busy=true;draw();
      try{await cloud.api('social',{action:'policy',policy:'solo'});paused=true;leave(true,false);social.refresh();if(opened()===liveId)close();toast('Играешь один · приглашения выключены')}
      catch(e){toast(msg(e))}finally{busy=false;draw()}return;
    }
    if(op==='enter')return enter();
    if(!seat)return show();
    if(op==='openMic')return radio?.openMic();
    if(op==='listen'){if(radio?.street()){radio.stop();return show()}return radio?.enable(true)}
    if(['talk','gestures','event','person','plus','extras','muted','chat','people','options','rooms','thread','commons'].includes(op))return show(op,target);
    if(['prevRooms','nextRooms','older','refreshMail'].includes(op))return mail?.act(op);
    if(['meet','track','telegram'].includes(op)){
      const u=byId(target);
      if(!u)return toast('Игрок уже вышел');
      if(op==='telegram'){
        if(!/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(u.handle||''))return toast('Игрок скрыл профиль');
        const link='https://t.me/'+u.handle;
        if(window.Telegram?.WebApp?.openTelegramLink)window.Telegram.WebApp.openTelegramLink(link);
        else window.open(link,'_blank','noopener,noreferrer');
        return;
      }
      return ui?.meetGuest(u,op==='track');
    }
    if(words[op]){
      if(selfOutside())return toast('Выйди в село, чтобы передать сигнал');
      const t=now();
      if(t-gestureAt<2200)return toast('Сигнал уже виден');
      gesture=op;gestureAt=Math.round(t);due=0;close();toast(op==='wave'?'Ты передаёшь привет':'Сигнал отправлен');return;
    }
    if(op==='invite'){
      const u=byId(target);
      if(!u?.friendCode)return social.open();
      // The friend code exists only after mutual approval.
      return social.act('so:invite:'+u.friendCode,false,true);
    }
    if(!['request','accept','dismiss','block','unblock','display','profile','listing'].includes(op))return;
    const run=gen,start=performance.now();operation++;busy=true;draw(true);
    try{
      const v=await visit({action:op,seat,peer:target,after,...(op==='display'?{named:!named}:op==='profile'?{show:!profile}:op==='listing'?{show:!listing}:{})});
      if(run!==gen)return;
      receive(v,start);due=0;
      if(op==='profile'){toast(profile?'Ссылка видна игрокам':'Ссылка скрыта');return}
      if(op==='listing'){toast(listing?'Визиты видны в «Жителях Кубачи»':'История визитов скрыта');return}
      if(op==='display'){toast('Теперь тебя видят как «'+self+'»');return}
      if(op==='accept'){social.refresh();toast('Вы друзья! Теперь можно играть в компании')}
      if(op==='request')toast('Заявка отправлена');
      if(op==='block')toast('Вы больше не видите друг друга в общем селе');
      if(opened()===liveId&&!['request','accept'].includes(op))show();
    }catch(e){if(gen===run)toast(msg(e))}
    finally{if(gen===run){busy=false;draw(true)}}
  }
  el.addEventListener('pointerdown',()=>{if(opened()===liveId)held=true});
  for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,()=>{held=false});
  window.addEventListener('pagehide',()=>{away=true;leave(true)});
  window.addEventListener('pageshow',()=>{away=false;retryAt=due=0});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)retryAt=due=0});
  window.addEventListener('online',()=>{retryAt=due=0});
  async function submit(request){
    if(!seat||busy)return;
    const run=gen;operation++;busy=true;
    const syncAction=async festival=>{
      const start=performance.now();
      const data=await visit({action:'sync',seat,after,pose:pose(),seq:next(),festival});
      if(run!==gen)return;
      receive(data,start);return data.event;
    };
    try{
      try{
        const reply=await syncAction(request);
        if(reply)return reply;
      }catch(e){
        if(['private','closed','already','telegram'].includes(e.message))throw e;
      }
      // The reply may have been lost after the server committed the action.
      // Check the authenticated board once, without resending the change.
      if(run!==gen)return;
      const data=await syncAction({op:'view'});
      if(run!==gen||!data)return;
      if(data.cycle!==request.cycle)return {error:'round'};
      const saved=request.op==='park'?data.cars?.some(c=>c.pid===seat):
        request.op==='vote'?data.cars?.some(c=>c.pid===request.peer&&c.mine):
        request.op==='withdraw'?data.model==null:data.helped;
      if(saved)return data;
      toast('Действие не подтверждено. Попробуй ещё раз');
    }catch(e){if(run===gen)toast(msg(e))}
    finally{if(gen===run){busy=false;due=0;draw()}}
  }
  const festival=ui?window.KubachiFestival({...ui,cloud,p,trip,opened,close,go,spots,names,cars,place,tg,b,html,icon,toast,
    now,submit,byId,show,draw,refreshSeat:()=>sync(performance.now()),seat:()=>seat,self:()=>self,roster:()=>roster.filter(u=>!u.away),
    current:()=>opened()===liveId?page:'',wake:()=>{due=0},signal:key=>{gesture=key;gestureAt=Math.round(now());due=0}}):null;
  return {festival,get pendingWork(){return opened()===liveId&&page==='work'?focus||'auto':''},start(hideName=false){started=true;anonymous=hideName;retryAt=0},cancelEntry(){festival?.cancelRedirect();if(!seat&&busy&&!joining)reset()},act,tick,phone,leave,prompt,nearby,caption:label,list:()=>show(),get active(){return active()},
    arrivalPoint,byId,area,get connected(){return active()&&performance.now()-seen<12000},
    get busLag(){return seat&&now()-busStamp<2300?busLag:0},
    get shuttle(){return seat&&shuttle?.[1]>now()?shuttle:null},
    dispatch:mode=>visit({action:'shuttle',seat,mode}),
    visits:()=>visit({action:'visits',seat}),clock:now,wake(){due=0},get seat(){return seat},get people(){return roster},get count(){return seat?roster.length+1:0},get requests(){return !!messages()||roster.some(u=>u.relation==='incoming')}};
};
