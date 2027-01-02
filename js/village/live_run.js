// One opt-in, unranked heat per public village. Never borrow a private seat,
// modify the garage, accept a wager, or expose a player's social profile.
window.KubachiLiveRun=function(ui){
  const {p,world,cam,cloud,drive,road,seat,byId,now,show,draw,current,canMove,toast,play,hold,round,b,html,close,place,
    clearHUD,clearTraffic,cars,carPhoto,roster,h}=ui;
  const routes=RaceSpec.tracks(CupRoutes,MayakTrack),pack=road.pack;
  const trails=RaceSpec.bridle(MayakTrack),ride=KubachiRideRace(ui);
  let mounted=false,coat=1,trail=0;
  const pathFor=r=>(r.horse?trails:routes)[r.route];
  const photo=i=>'/highland/horse-'+i+'.webp?v=1';
  const color=i=>KubachiHorses.coats[i][0];
  const capacity=r=>r?.horse?6:12;
  const $=id=>document.getElementById(id);
  const {max,min,abs,atan2,sin,cos,ceil,floor}=Math;
  const km=n=>(n/1000).toFixed(2).replace('.',',')+' км';
  const time=n=>floor(n/60000)+':'+String(floor(n/1000)%60).padStart(2,'0')+','+String(floor(n/10)%100).padStart(2,'0');
  let race=null,summary=null,following=null,lastInvite='',finishedId='',route=1,selected=0,busy=false,pending=false,next=0,sequence=0,request=0,session=0,lastReply=0;
  const protectedUntil=new Map();
  let sentAt=0;
  // Keep just the unacknowledged bends. The server checks every segment
  // with the same track and speed constraints used during ordinary play.
  const pathSamples=[];
  const graceMs=6200;
  let original=null,track,progress=0,warning=false,wake=0,recovery=0,back=0,confirm=0,previous=0,ended=false,failed=0;
  const member=()=>race?.members.find(u=>u.pid===seat()&&!u.left),watch=()=>current()==='race';
  const rank=r=>r.members.slice().sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.m-a.m||a.slot-b.slot);
  function card(){
    const r=summary||race;
    const hint=!r?'С игроками села':r.phase==='lobby'?'На старт · '+(r.count||r.members.length)+'/'+capacity(r):r.phase==='done'?'Итоги заезда':'Идёт заезд';
    return b('lf:race','<strong>'+(r?.horse?'Скачки':'Гонка')+'</strong><small>'+hint+'</small>','lf-game lf-speed');
  }
  function choose(){
    if(race?race.horse:mounted)return '<div class="lf-choice eq-choice">'+button('prev','‹').replace('<button','<button aria-label="Предыдущая масть"')+
      '<div><img alt="" src="'+photo(coat)+'"><strong>'+color(coat)+'</strong></div>'+
      button('next','›').replace('<button','<button aria-label="Следующая масть"')+'</div>';
    const car=member()?.car??selected;
    return '<div class="lf-choice">'+button('prev','‹').replace('<button','<button aria-label="Предыдущая машина"')+
      '<div><img alt="" src="'+carPhoto(car)+'"><strong>'+cars[car]+'</strong></div>'+
      button('next','›').replace('<button','<button aria-label="Следующая машина"')+'</div>';
  }
  const standard=[2,0,1,1];
  let editing='';
  function paddock(me){
    const spent=RaceGarage.cost(me.build||standard);
    return '<div class="lf-garage">'+choose()+'<div class="lv-duo">'+
      button('build','Тюнинг · '+spent+'/10')+button('look','Кузов и салон')+'</div></div>';
  }
  function configure(op){
    const me=member();
    if(!me||race.horse||race.phase!=='lobby'||busy)return;
    const {id}=race,car=me.car,build=me.build||standard,trim=me.trim||ui.styling.look(car);
    const track=pathFor(race);
    const finish=result=>{
      editing='';
      if(original||race?.id!==id||race.phase!=='lobby'||member()?.car!==car)return close();
      show('race');
      if(!result){next=0;return}
      return send('join',null,{car,build:op==='build'?result[0]:build,trim:op==='look'?result:trim});
    };
    editing=id;next=0;
    if(op==='look')ui.styling.open(car,trim,true,finish);
    else ui.raceDesk.open({car,builds:[build]},[{track,name:track.name}],finish);
  }
  const button=(id,label,primary=false,off=false)=>b('lf:'+id,label,primary?'main':'',off||busy);
  const desc=text=>'<p class="lv-note">'+text+'</p>';
  let target='',night=false,bots=0,expanded=false,notice=null,ignored='',calledAt=0,botCars=[];
  const switcher=(options,value)=>'<div class="lf-switch">'+options.map(([id,label,val])=>
    b('lf:'+id,label,val===value?'lf-pick':'',busy).replace('<button','<button aria-pressed="'+(val===value)+'"')).join('')+'</div>';
  function fillGrid(n){
    return '<div class="lf-bots"><strong>Боты</strong>'+switcher([0,1,2,3].map(i=>['bots:'+i,i?'+ '+i:'Нет',i]),n)+'</div>';
  }
  const passenger=u=>u.together&&u.partyPid&&p.passengers?.some(v=>v?.pid===u.partyPid);
  let invitationMode='quick';
  function players(){
    const heat=race||summary,waiting=heat?.phase==='lobby';
    if(outgoing)return waitingForFriend();
    if(heat&&!waiting&&heat.phase!=='done')return desc('Заезд уже начался. Новый можно собрать после финиша.')+button('race','К заезду');
    const priority=u=>passenger(u)?0:u.together?1:2;
    const choices=roster().filter(u=>!waiting||!heat.members?.some(v=>v.pid===u.pid))
      .sort((a,b)=>priority(a)-priority(b)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
    const mode=waiting?(heat.horse?'horses':heat.night?'moon':'quick'):invitationMode;
    const options=[['quick','Спринт'],['moon','Ночной'],['horses','Скачки']];
    const list=choices.map(u=>{
      const sent=waiting&&heat.called?.includes(u.pid);
      const hint=passenger(u)?'Пассажир':u.together?'В компании':u.relation==='friend'?'Друг':'';
      return button(mode+':'+u.pid,'<span>'+html(u.name)+(hint?' · '+hint:'')+'</span><b>'+(sent?'Позвали':'Позвать')+'</b>',false,sent);
    }).join('');
    return (waiting?desc('Идёт сбор · '+pathFor(heat).name):switcher(options.map(([key,label])=>['mode:'+key,label,key]),mode))+
      (list?'<div class="lf-guests"><strong>В сети · '+choices.length+'</strong>'+list+'</div>':
        desc(waiting?'Все доступные игроки уже в заезде.':'Пока других игроков в селе нет. Можно начать с ботами.'))+
      button(waiting?'race':'setup:'+mode,waiting?'К заезду':'Открытый заезд и боты');
  }
  function neighbours(r){
    const choices=roster().filter(u=>!r.members.some(m=>m.pid===u.pid));
    if(r.members.filter(m=>!m.bot).length>=capacity(r))return desc('Все места заняты.');
    if(!choices.length)return desc('Новые игроки смогут присоединиться до старта.');
    const priority=u=>u.pid===target?-1:passenger(u)?0:1;
    choices.sort((a,b)=>priority(a)-priority(b)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
    return '<div class="lf-guests"><strong>Позвать ещё · '+choices.length+'</strong>'+
      choices.slice(0,expanded?choices.length:4).map(u=>{
        const sent=r.called?.includes(u.pid);
        return button('call:'+u.pid,'<span>'+html(u.name)+(u.relation==='friend'?' · Друг':'')+'</span><b>'+(sent?'Позвали':'Позвать +')+'</b>',false,sent);
      }).join('')+(choices.length>4?button('expand',expanded?'Свернуть':'Все игроки'):'')+'</div>';
  }
  let outgoing=null,custom=false,more=false,opening='',dismissed='';
  function raceKit(i){
    if(i.horse)return {coat:p.horse||coat};
    const eligible=routes[i.route].models,car=p.car>=0?p.car:h.auto||0;
    return {car:eligible.includes(car)?car:eligible[0]};
  }
  function leaveWait(message){
    if(!outgoing)return;
    outgoing=null;
    if(watch()||current()==='players')close();
    if(message)toast(message);
  }
  // After suspension the village may still hold the seat while the race
  // requires a fresher heartbeat. Only a rejected request can be replayed.
  async function raceRequest(payload,token){
    try{return await cloud.api('liveRace',payload)}
    catch(e){
      if(e.message!=='closed'||!ui.refreshSeat||token!==request||payload.seat!==seat())throw e;
      await ui.refreshSeat();
      if(token!==request||payload.seat!==seat())throw e;
      return cloud.api('liveRace',payload);
    }
  }
  async function challenge(action,item){
    if(!seat()||busy||original||!item)return;
    if(['invite','accept'].includes(action)&&(!canMove(true)||p.ride||p.inside))return toast(p.ride?'Сначала выйди из машины':'Выйди на улицу и заверши текущее занятие');
    const token=++request,epoch=session;
    busy=pending=true;
    if(watch())draw(true);
    if(notice)notice.hidden=true;
    sequence=max(Date.now(),sequence+1);
    try{
      const res=await raceRequest({action,id:item.id,to:item.to,horse:item.horse,night:item.night,
        route:item.route,seq:sequence,seat:seat(),...raceKit(item)},token);
      if(epoch!==session||token!==request)return;
      lastReply=performance.now();failed=0;
      if(action==='invite'){
        outgoing=res.invite;target='';dismissed='';show('race');
      }else if(action==='cancel'){
        dismissed=item.id;leaveWait('Приглашение отменено');
      }else{
        ignored=item.id;dismiss();
        if(action==='accept'){
          if(ui.opened())close();
          target='';expanded=more=false;read(res.race);
          if(!original)show('race');
        }
      }
    }catch(e){
      if(epoch!==session||token!==request)return;
      if(['expired','private','closed','absent','already'].includes(e.message)){
        dismiss();leaveWait();dismissed=item.id;
      }
      toast(error(e)||'Связь прервалась. Попробуй ещё раз');
    }finally{
      if(epoch===session&&token===request){
        pending=busy=false;next=0;ui.wake();
        if(watch())draw(true);
      }
    }
  }
  function dismiss(){
    notice?.remove();notice=null;
  }
  function positionCall(){
    const parent=$('pause-menu')||document.body;
    if(notice.parentNode!==parent)parent.append(notice);
    notice.hidden=!!(busy||document.hidden||original||p.inside||!canMove(true)||(!notice.direct&&ui.opened()));
    const hint=notice.hint;
    const label=p.ride?'Выйти из машины и принять':notice.routeLabel;
    if(!(p.ride&&notice.waitDoor>performance.now())&&hint.textContent!==label)hint.textContent=label;
  }
  function offer(item){
    if(notice&&(!item||item.id!==notice.ref||item.phase!=='lobby'||item.joined||!item.from||!byId(item.from)))dismiss();
    if(!item?.from||item.phase!=='lobby'||item.joined||original||notice||ignored===item.id||busy||!document.body||!byId(item.from))return;
    if(!item.direct&&(ui.opened()||performance.now()<calledAt)||document.hidden||!canMove(true)||p.inside)return;
    const source=byId(item.from);
    const el=notice=document.createElement('section');
    el.className='lf-call'+(item.night?' lf-moon':'');el.ref=item.id;el.direct=item.direct;
    el.setAttribute('role','status');
    el.setAttribute('aria-label',item.horse?'Приглашение на скачки':'Приглашение на гонку');
    el.innerHTML='<div><strong>'+html(source.name)+(item.horse?' зовёт на скачки':' зовёт на гонку')+'</strong><small>'+(item.horse?'Верхом':item.night?'Ночь':'Спринт')+' · '+pathFor(item).name+'</small></div>'+
      '<button class="lf-go" aria-keyshortcuts="Y" aria-label="Принять">✓</button><button aria-keyshortcuts="N" aria-label="Отклонить">×</button>';
    el.hint=el.querySelector('small');el.routeLabel=el.hint.textContent;
    if(!world.device?.phone)for(const btn of el.querySelectorAll('button')){
      const tag=document.createElement('kbd');tag.textContent=btn.getAttribute('aria-keyshortcuts');btn.append(tag);
    }
    el.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(!btn||notice!==el||busy)return;
      e.stopPropagation();
      const yes=btn.classList.contains('lf-go');
      if(yes&&p.ride){
        if(!ui.exitForRace()){
          el.hint.textContent='Дождись остановки и свободной двери';
          el.waitDoor=performance.now()+2200;
          return;
        }
        ui.wake();
      }
      if(item.direct)return challenge(yes?'accept':'decline',item);
      ignored=item.id;dismiss();
      if(!yes)calledAt=performance.now()+30000;
      if(yes&&summary?.id===item.id&&!ui.opened()){
        target='';mounted=!!item.horse;coat=p.horse||coat;selected=raceKit(item).car??0;
        if(!canMove()||p.inside)return act('race');
        send('join');
      }
    });
    el.until=performance.now()+(item.direct?max(0,item.until-now()):24000);
    positionCall();ui.tg.pulse?.();
  }
  function waitingForFriend(){
    const name=html(byId(outgoing.to)?.name||'Игрок');
    return '<div class="lf-cover'+(outgoing.horse?' eq-cover" style="--coat:url('+photo(p.horse||coat)+')':outgoing.night?' lf-moon':'')+'"><small>'+pathFor(outgoing).name+'</small><strong>'+
      (outgoing.horse?'Скачки':outgoing.night?'Ночная гонка':'Спринт')+'</strong></div>'+
      '<div class="lf-wait"><i></i><b>'+name+'</b><span>Ждём ответа</span></div>'+
      desc('Можешь вернуться в село. Когда придёт ответ, сбор откроется сам.')+button('cancel','Отменить приглашение');
  }
  function setup(){
    return button('custom',(mounted?color(coat):cars[selected])+'　·　Боты '+bots+'　›');
  }
  function gridTools(r){
    const n=r.bots||0,limit=min(3,capacity(r)-r.members.length+n);
    return '<div class="lf-stepper">'+button('bots:'+max(0,n-1),'−',false,!n).replace('<button','<button aria-label="Убрать бота"')+
      '<strong>Боты · '+n+'</strong>'+button('bots:'+min(3,n+1),'+',false,n>=limit).replace('<button','<button aria-label="Добавить бота"')+'</div>';
  }
  function page(){
    if(outgoing)return waitingForFriend();
    if(!race){
      if(custom&&!summary)return choose()+fillGrid(bots)+button('custom','Готово',true);
      if(summary)return desc('Проверяем состав заезда…')+button('refresh','Обновить');
      const guest=target&&byId(target);
      const modes=switcher([['day','Спринт',0],['night','Ночной',1],['saddle','Скачки',2]],mounted?2:+night);
      if(mounted)return '<div class="lf-cover eq-cover" style="--coat:url('+photo(coat)+')"><small>ДО 6 ВСАДНИКОВ</small><strong>Скачки</strong></div>'+
        modes+'<div class="lf-paths">'+trails.map((v,i)=>b('lf:trail:'+i,'<strong>'+v.name+'</strong><small>'+Math.round(v.length)+' м · '+v.flags.length+' ворот</small>',trail===i?'lf-pick':'',busy).replace('<button','<button aria-pressed="'+(trail===i)+'"')).join('')+'</div>'+
        setup()+button('create',guest?'Позвать · '+html(guest.name):bots?'Собрать заезд':'Позвать игроков онлайн',true,!!target&&!guest)+
        (target&&!guest?button('horses','Игрок вышел · Собрать открытый заезд'):desc('Конь сам берёт повороты. Веди его между золотыми флажками, чтобы вернуть силы и ускориться. На прямой зажми «Галоп».'));
      return '<div class="lf-cover'+(night?' lf-moon':'')+'"><small>БЕЗ СТАВОК · ДО 12 МАШИН</small><strong>Открытый заезд</strong></div>'+
        modes+
        '<div class="lf-paths">'+routes.map((r,i)=>b('lf:route:'+i,'<strong>'+r.name+'</strong><small>'+km(r.length)+' · '+r.gates.length+' ворот</small>',
           i===route?'lf-pick':'').replace('<button','<button aria-pressed="'+(i===route)+'"')).join('')+'</div>'+
        setup()+button('create',guest?'Позвать · '+html(guest.name):'Позвать игроков онлайн',true,!!target&&!guest)+
        (target&&!guest?button('race','Игрок вышел · Собрать открытый заезд'):desc('Сбор открыт всему селу. Можно позвать ещё игроков до старта. Боты уступают места людям.'));
    }
    const r=race,me=member(),host=r.host===seat(),done=r.phase==='done',wait=r.phase==='lobby';
    const tuning=wait&&r.members.some(u=>u.tuning);
    const rows=(wait?r.members:rank(r)).map((u,i)=>'<div class="lf-row"><img src="'+(r.horse?photo(u.coat):carPhoto(u.car))+'" alt=""><span><strong>'+
      html(u.name)+(u.pid===seat()?' · ты':'')+'</strong><small>'+(r.horse?color(u.coat):cars[u.car])+(u.tuning?' · в мастерской':u.pid===r.host&&wait?' · организатор':'')+'</small></span><b>'+
      (u.finish?(i+1)+'. '+time(u.finish-r.startAt):wait?'':r.phase==='grid'?u.ready?'Готов':'В пути':done?'—':Math.round(u.m)+' м')+'</b></div>').join('');
    const winner=r.members.find(u=>u.pid===r.winner);
    const status=wait?'Сбор · '+r.members.length+' / '+capacity(r):done?winner?winner.pid===seat()?'Победа!':'Победил '+html(winner.name):'Заезд окончен':r.phase==='grid'?'На старте':'На трассе';
    const source=summary?.from&&byId(summary.from),plusOne=target&&byId(target)&&!r.members.some(m=>m.pid===target)&&r.members.filter(m=>!m.bot).length<capacity(r)-1;
    return '<div class="lf-cover'+(r.horse?' eq-cover" style="--coat:url('+photo(winner?.coat||me?.coat||coat)+')':r.night?' lf-moon':'')+'"><small>'+(r.horse?'Скачки':r.night?'Ночь':'Спринт')+' · '+pathFor(r).name+' · '+(r.horse?Math.round(pathFor(r).length)+' м':km(pathFor(r).length))+'</small><strong>'+status+'</strong></div>'+
      (wait&&!me?(source?desc(html(source.name)+(r.horse?' зовёт на скачки':' зовёт на гонку')):'')+choose()+button('join',r.members.filter(m=>!m.bot).length>=capacity(r)?'Все места заняты':plusOne?'Войти и позвать · '+html(byId(target).name):'Погнали!',true,r.members.filter(m=>!m.bot).length>=capacity(r)):'')+
      (wait&&me&&!r.horse?paddock(me):'')+
      (wait&&host?gridTools(r)+button('start',tuning?'Ждём настройки авто':r.members.length>1?r.horse?'Начать скачки':'Начать гонку':'Ждём соперника',true,tuning||r.members.length<2):'')+
      (wait&&me&&r.horse?button('coat','Сменить масть · '+color(me.coat)):'')+
      (wait&&me?desc(host?'Сбор виден всему селу.':'Организатор даст старт после сбора.'):!wait&&!done?desc('Места закрыты. Следи за заездом в таблице.'):'' )+
      '<div class="lf-list">'+rows+'</div>'+(wait&&me?button('more',more?'Скрыть список':'Позвать игроков онлайн')+(more?neighbours(r):''):'')+
      (done?button('again',following?'К следующему заезду':'Собрать новый заезд',true)+button('return','В село'):me&&wait?button('leave','Снять заявку'):button('return','В село'));
  }
  function move(m,offset){
    const mine=member(),[x,z,a]=track.at(m,offset);
    p.car=-1;place(x,z,a);p.car=mine.car;drive.reset();cam.yaw=a;
    clearHUD();progress=m;wake=0;pack.reset();ui.wake();
  }
  function begin(){
    const u=member();
    if(original||!u)return;
    if(!canMove()||p.inside){
      queueMicrotask(()=>{if(race&&member()&&!original)send('leave')});
      toast('Для старта выйди на улицу и заверши текущее занятие');return;
    }
    dismiss();botCars=[];
    original=Object.fromEntries('nightRound horse supportY run x z a car paint kit livery park stolen patrolRide damage scars disabled engineDead flatMask loanDamage footY marketDemo raceSetup nitro'.split(' ').map(k=>[k,p[k]]));
    close();clearTraffic();clearHUD();track=pathFor(race);
    protectedUntil.clear();
    pathSamples.length=0;back=0;warning=false;confirm=previous=recovery=0;ended=false;
    if(track.horse){
      EngineSound.stop();
      Object.assign(p,{duelling:true,car:-1,nightRound:false,patrolRide:false,raceSetup:null,marketDemo:false,nitro:false});
      ride.begin(track,u);ui.wake();return;
    }
    road.begin(track);
    const [paint,livery,kit]=u.trim||ui.styling.look(u.car);
    Object.assign(p,{nightRound:!!race.night,horse:0,duelling:true,raceSetup:RaceGarage.setup(u.build||standard,u.car),nitro:false,patrolRide:false,stolen:false,
      damage:null,scars:[],flatMask:0,disabled:false,engineDead:false,loanDamage:null,marketDemo:false,
      paint,livery,kit});
    for(const v of race.members)world.orderCar(v.car);
    EngineSound.preload(u.car);
    move(3+floor(u.slot/2)*7.2,u.slot%2?1.48:-1.48);
  }
  function restore(){
    if(!original)return;
    const o=original;original=null;botCars=[];if(track.horse)ride.clear();else road.clear();p.duelling=false;p.car=-1;cam.driver=false;
    EngineSound.stop();place(o.x,o.z,o.a,o.footY);Object.assign(p,o);drive.reset();clearHUD();ui.wake();
  }
  function read(r){
    const playing=!!original;
    race=r;
    const from=summary?.id===r?.id?summary?.from:null;
    summary=r&&{id:r.id,horse:r.horse,phase:r.phase,route:r.route,count:r.members.length,joined:!!member(),from};
    const me=member();
    if(me&&['grid','live'].includes(r.phase)){
      if(!playing)begin();
      if(original&&track.horse)ride.read(me);
      else if(original&&me.back>back){
        pathSamples.length=0;back=me.back;recovery=now()+1000;move(me.m,0);
      }
    }else if(playing){
      restore();
      if(r&&me)show('race');else toast('Сбор завершён. Ты снова в селе');
    }
    if(watch())draw();
  }
  const error=e=>({invited:'Один из вас уже ждёт ответа на приглашение',slow:'Подожди секунду перед следующим вызовом',absent:'Игрок уже в гонке или вышел',expired:'Сбор уже закончился',already:'В селе уже объявили заезд',busy:'Все места заняты',
    private:'Эта гонка сейчас недоступна',host:'Старт даёт организатор',few:'Ждём ещё одного участника',started:'Заезд уже начался',
    tuning:'Подожди, пока участники настроят машины',build:'Проверь сборку. На тюнинг даётся 10 очков',closed:'Сеанс завершён',car:'Выбери другую машину'}[e.message]);
  async function send(action,to,configuration){
    if(!seat()||busy||action==='sync'&&pending)return;
    const id=race?.id||summary?.id;
    if(!id&&action!=='create')return;
    const token=++request,epoch=session,at=performance.now();
    const cmd=action!=='sync';pending=true;busy=cmd;sentAt=at;
    if(cmd&&watch())draw();
    sequence=max(Date.now(),sequence+1);
    const ready=!!original&&world.ready(p.x,p.z);
    const pose=ready&&!track.horse?{x:p.x,z:p.z,a:p.a,speed:p.speed||0,car:p.car}:undefined;
    try{
      const options=action==='create'?{night,bots,to:target||undefined,openCall:!target}:
        action==='join'?configuration||{to:target||undefined}:action==='call'?{to}:action==='bots'?{bots}:{};
      if(action==='sync'&&id===editing&&['engineering','styling'].includes(ui.opened()))options.tuning=true;
      const horse=action==='create'?mounted:!!(race||summary)?.horse;
      if(horse)Object.assign(options,{horse,coat,route:action==='create'?trail:(race||summary).route,reins:original?ride.packet():undefined});
      if(pose&&action==='sync'&&at-lastReply>800){
        const bends=pathSamples.filter(([t])=>at-t>=100&&at-t<=graceMs);
        if(bends.length)options.bends=bends.map(([t,x,z])=>[Math.round(at-t),x,z]);
      }
      const data=await raceRequest({action,id,seat:seat(),seq:sequence,route,car:selected,pose,ready,...options,
        shot:action==='nitro'?(member()?.fuel?.used||0)+1:undefined},token);
      if(epoch!==session||token!==request)return;
      while(pathSamples.length&&pathSamples[0][0]<=at)pathSamples.shift();
      lastReply=performance.now();failed=0;
      read(data.race);
      if(action==='sync'&&opening&&race?.id===opening&&member()&&!original){
        opening='';expanded=more=false;
        if(!watch()){
          if(ui.opened())close();
          show('race');
        }
      }
      if(action==='leave'){if(watch())close();toast('Ты вышел из заезда')}
      if(['join','create'].includes(action)&&!original&&!watch())show('race');
      if(action==='create'&&race){lastInvite=race.id;ui.wake()}
      if(action==='join'||action==='create'){dismiss();target=''}
      if(action==='call')ui.wake();
    }catch(e){
      if(epoch!==session||token!==request)return;
      failed++;
      // During the grace window the driver still has control.
      const reason=error(e);
      if((cmd||failed===3)&&(reason||!original))toast(reason||'Проверяем связь с гонкой…');
      if(['expired','private','closed'].includes(e.message))read(null);
      if(e.message==='already')ui.wake();
    }finally{
      if(epoch===session&&token===request){
        pending=busy=false;
        // Back off from completion, so a slow, failed fetch cannot trigger
        // an immediate retry by every rider on the same frame.
        next=failed&&original?
          performance.now()+min(1500,failed*240)+Math.random()*150:
          at+(failed?min(3000,failed*500):original?260:watch()?780:1200);
        if(watch()&&cmd)draw(true);
      }
    }
  }
  function receive(v){
    const invitation=v.invite,own=invitation?.from===seat()&&invitation.id!==dismissed;
    if(!pending&&!original){
      if(own&&!invitation.declined)outgoing=invitation;
      if(outgoing){
        if(v.race?.joined&&v.race.id===outgoing.id)outgoing=null;
        else if(own&&invitation.declined){
          dismissed=invitation.id;leaveWait('Игрок отклонил приглашение');
        }else if(v.race&&v.race.phase!=='done')leaveWait('В селе уже собирается другой заезд');
      }
      if(v.race?.joined&&v.race.phase!=='done'&&v.race.id!==finishedId&&(!member()||race?.id!==v.race.id)){
        dismiss();race=null;summary=v.race;opening=v.race.id;
        if(performance.now()>=next)send('sync');
        return;
      }
    }
    const direct=invitation?.to===seat()&&!invitation.declined?{...invitation,phase:'lobby',direct:true}:null;
    if(watch()&&race?.phase==='done'&&!direct){
      following=v.race&&v.race.id!==race.id?v.race:null;
      return;
    }
    following=null;
    const item=v.race?.id===finishedId?null:v.race;
    if(!original&&!pending&&(!race||!member()||race.phase==='done')){
      if(race&&item?.id!==race.id){race=null;if(watch())next=0}
      summary=item;
      if(watch()&&!race)draw();
    }
    offer(direct||item);
    if(!item?.from&&item?.phase==='lobby'&&!item.joined&&lastInvite!==item.id&&!original&&!ui.opened()){
      lastInvite=item.id;
      const host=byId(item.organizer);
      if(cloud.notifyVillage?.(host)??true)toast((host?host.name+' собирает участников на ':'Сбор на ')+(item.horse?'скачки':'гонку')+' · '+pathFor(item).name,3000);
    }
  }
  function leaveRide(message){
    // Leaving is local even while a sync is stalled. The higher sequence
    // supersedes in-flight input. Ignore stale summaries for this heat.
    const id=race.id,who=seat();
    sequence=max(Date.now(),sequence+1);
    clear();finishedId=id;
    if(who)cloud.api('liveRace',{action:'leave',seat:who,id,seq:sequence},true).catch(()=>{});
    toast(message);
  }
  function tick(t){
    if(notice){
      positionCall();
      if(performance.now()>notice.until){ignored=notice.ref;calledAt=performance.now()+8000;dismiss()}
    }
    if(outgoing&&outgoing.until<=now()&&!pending)leaveWait('Игрок не успел ответить');
    if(original){
      if(track.horse&&t-lastReply>=RaceSpec.rideBuffer*50)return leaveRide('Связь не восстановилась. Ты снова в селе');
      // Some suspended WebViews leave a fetch pending past its abort.
      // Retire only movement polls. A late result cannot rewind the rider.
      if(pending&&!busy&&t-sentAt>7000){request++;pending=false;next=0}
    }
    if(!outgoing&&race?.phase!=='done'&&(member()||watch()&&(race||summary))&&t>=next&&!pending)send('sync');
    if(original&&!track.horse&&t-lastReply>17500){clear();toast('Связь с заездом потеряна. Ты снова в селе')}
  }
  function clear(){dismiss();outgoing=null;custom=more=false;opening=dismissed=target=ignored='';mounted=night=expanded=false;bots=calledAt=0;session++;pending=busy=false;race=summary=following=null;failed=next=0;lastInvite=finishedId='';restore()}
  function act(op,arg){
    if(op==='players'){invitationMode='quick';show('players');ui.wake();return}
    if(op==='setup'){
      night=arg==='moon';route=night?2:1;
      return act(arg==='horses'?'horses':'race');
    }
    if(op==='mode'&&['quick','moon','horses'].includes(arg)){invitationMode=arg;return draw(true)}
    if(op==='build'||op==='look')return configure(op);
    if(op==='custom'){custom=!custom;return draw(true)}
    if(op==='more'){more=!more;expanded=false;return draw(true)}
    if(op==='cancel')return challenge('cancel',outgoing);
    if(arg&&['quick','horses','moon'].includes(op)){
      if(busy)return;
      if(outgoing)return show('race');
      if(!canMove(true)||p.ride||p.inside)return toast(p.ride?'Сначала выйди из машины':'Выйди на улицу и заверши текущее занятие');
      const horse=op==='horses',heat=race||summary;
      if(heat&&heat.phase!=='done'){
        if(heat.phase!=='lobby'||!!heat.horse!==horse||op==='moon'&&!heat.night){
          show('race');next=0;return toast('В селе уже идёт другой заезд');
        }
        if(member()){
          show('race');
          if(!race.called?.includes(arg)&&!race.members.some(v=>v.pid===arg))return send('call',arg);
          return;
        }
        target=arg;coat=p.horse||coat;selected=raceKit(heat).car??0;
        return send('join');
      }
      if(heat)finishedId=heat.id;
      summary=following=race=null;target='';custom=more=false;
      return challenge('invite',{to:arg,horse,night:op==='moon',route:horse?0:op==='moon'?2:1});
    }
    if(op==='coat'&&race?.horse&&member()){coat=member().coat%6+1;return send('join')}
    if(op==='trail'){trail=Number(arg);return draw(true)}
    if(op==='day'||op==='night'||op==='saddle'){mounted=op==='saddle';night=op==='night';return draw(true)}
    if(op==='expand'){expanded=!expanded;return draw(true)}
    if(op==='bots'){
      bots=Number(arg);
      if(race)return send('bots');
      return draw(true);
    }
    if(op==='call')return send('call',arg);
    if(op==='race'||op==='quick'||op==='horses'){
      mounted=op==='horses';coat=p.horse||coat;
      target=arg||'';
      expanded=more=custom=false;
      selected=p.car>=0?p.car:h.auto||0;
      if(race?.phase==='done'&&(target||mounted)){
        const requestHorse=mounted;
        act('again');
        mounted=requestHorse;draw(true);return;
      }
      if(!race&&summary?.phase==='done'&&(target||mounted)){finishedId=summary.id;summary=null}
      const heat=race||summary;
      if(heat&&!!heat.horse!==mounted&&(target||mounted)){
        target='';show('race');next=0;
        toast(heat.horse?'Сейчас в селе скачки. Автогонку можно собрать после финиша':'Сейчас в селе автогонка. Скачки можно собрать после финиша',4200);
        return;
      }
      if(race?.phase==='lobby'&&member()&&target&&!race.called?.includes(target)&&!race.members.some(v=>v.pid===target)){
        show('race');return send('call',target);
      }
      show('race');next=0;ui.wake();return;
    }
    if(op==='route'){route=Number(arg);draw(true);return}
    if(op==='prev'||op==='next'){
      if(race?race.horse:mounted){coat=(coat+(op==='prev'?4:6))%6+1;return draw(true)}
      const models=routes[race?.route??route].models,me=member();
      const car=models[(models.indexOf(me?.car??selected)+(op==='prev'?-1:1)+models.length)%models.length];
      if(me&&race.phase==='lobby')return send('join',null,{car,build:me.build||standard,trim:ui.styling.look(car)});
      selected=car;draw(true);return}
    if(op==='return'){close();return}
    if(op==='again'){
      if(race){
        mounted=!!race.horse;night=!!race.night;bots=race.bots||0;
        if(mounted)trail=race.route;else route=race.route;
      }
      finishedId=race?.id;request++;busy=pending=false;
      summary=following;following=race=null;next=0;show('race');ui.wake();return;
    }
    if(op==='nitro'){
      const u=member();
      if(!original||!u||u.finish||race.phase!=='live'||p.speed<=2||warning||now()<recovery||
         !p.raceSetup.nitro||RaceGarage.gauge(u.fuel,p.raceSetup.nitro,now()).wait)return;
      return send('nitro');
    }
    if(op==='quit'){
      if(now()>confirm){confirm=now()+2600;return}
      if(original&&track.horse)return leaveRide('Ты вышел из скачек');
      return send('leave');
    }
    if(op==='refresh')return send('sync');
    if(op==='start'&&ui.trip?.state?.peers.some(v=>v.ride===ui.trip.state.me))return toast('Дождись, пока пассажиры выйдут из машины');
    if(['join','create','start'].includes(op)&&(!canMove()||p.inside))return toast('Выйди на улицу и заверши текущее занятие');
    return send(op);
  }
  const racers=()=>roster().filter(v=>v.car>=0&&!v.inside&&race.members.some(m=>m.pid===v.pid&&m.car===v.car));
  function traffic(t){
    if(!race.bots)return [];
    const field=[];
    for(const u of race.members){
      if(!u.bot)continue;
      const i=u.bot-1,elapsed=race.startAt?t-race.startAt:0;
      const {m,side,speed}=RaceSpec.pacer(track,i,u.slot).sample(elapsed);
      const [cx,cz]=track.at(m),[ax,az]=track.at(max(0,m-1.6)),[bx,bz]=track.at(min(track.length,m+1.6));
      const a=atan2(bz-az,bx-ax),x=cx-side*sin(a),z=cz+side*cos(a);
      u.m=m;
      const prev=botCars.find(v=>v.pid===u.pid);
      if(u.finish||Math.hypot(x-p.x,z-p.z)>180)continue;
      field.push({x,z,a,speed,car:u.car,travelSpeed:speed,name:u.name,hero:i%2,look:[2,0,3][i],profile:0,
        pid:u.pid,peer:true,inside:0,run:speed>0,paint:[4,5,2][i],livery:i+1,sampleAge:0,
        sweepFrom:prev&&{x:prev.x,z:prev.z,a:prev.a}});
    }
    return field;
  }
  function step(dt,gas,steer,brake){
    const u=member(),t=now();
    if(track.horse){
      botCars=ride.step(race,u,t,dt,gas,steer,brake);
      return;
    }
    botCars=traffic(t);
    p.nitro=!!u.fuel&&t-u.fuel.at<RaceGarage.duration;
    const meter=track.project(p.x,p.z,u.m);
    warning=meter.gap>track.edge||meter.m<0;
    progress=warning?u.m:meter.m;road.draw(progress);
    if(!race.startAt||race.phase!=='live'||t<race.startAt||t>=race.until||t<recovery||u.finish||performance.now()-lastReply>graceMs){
      p.speed=0;pack.reset();EngineSound.stop();return;
    }
    for(const rival of race.members){
      const car=byId(rival.pid);
      if(!car||car.lastReturn===rival.back)continue;
      if(rival.back)protectedUntil.set(rival.pid,t+1900);
      car.lastReturn=rival.back;
    }
    const meters=Object.fromEntries(race.members.map(v=>[v.pid,v.m])),near=racers().concat(botCars).filter(q=>!q.stale&&abs(meters[q.pid]-progress)<32);
    const riding=!brake&&!warning&&gas>0;
    wake=riding?track.slipstream(p,near,meters,progress,dt,wake):0;
    pack.step(dt,near,progress,meters,track.length-progress,riding);
    // Only the active field participates, with a grace period at the grid and on recovery.
    const field=t<race.startAt+1250||t<recovery+900?[]:near.filter(v=>{
      const rival=race.members.find(m=>m.pid===v.pid);
      return !v.far&&!v.riding&&!rival.finish&&v.sampleAge<.85&&t>=(protectedUntil.get(v.pid)||0);
    });
    drive.step(dt,gas,steer,wake,0,brake,field);
    const stamp=performance.now();
    if(!pathSamples.length||stamp-pathSamples.at(-1)[0]>=250){
      pathSamples.push([stamp,p.x,p.z]);
      if(pathSamples.length>25)pathSamples.shift();
    }
    pack.after(dt);
    EngineSound.update({driving:true,car:p.car,onGround:p.airY==null||p.supported,speed:p.speed,vmax:RaceGarage.top(p.raceSetup,wake,p.nitro,p.passRush),throttle:abs(gas),braking:brake||gas*p.speed<0},dt);
    if(!ui.drag())cam.yaw+=atan2(sin(p.a-cam.yaw),cos(p.a-cam.yaw))*min(1,dt*5);
  }
  function hud(){
    if(track.horse)return ride.hud(race,member(),now(),confirm,performance.now()-lastReply>2300,rank,time);
    if(!$('lf-time')){
      play.className='circuit';
      play.innerHTML='<div id="vs-top"><div class="vs-card"><strong id="lf-position"></strong><span id="lf-time"></span><div id="vs-line"><i></i></div></div>'+
        b('lf:quit','Выйти')+'</div><div id="vs-count"><span id="lf-count"></span></div>'+KubachiPace.html+pack.html+
        '<div id="wheel">'+round('lf:reset','На трассу','rescue')+(p.raceSetup.nitro?b('lf:nitro','Нитро','rd-nitro'):'')+hold('h','Дрифт','drift')+'</div>'+
        '<div id="hudbot"><div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+
        round('horn','Сигнал · H','horn')+'<div class="rack">'+hold('s','Тормоз','brake')+hold('w','Газ','throttle')+'</div></div></div>';
    }
    const me=member(),r=race,t=now(),until=r.startAt-t,pause=performance.now()-lastReply>2300;
    KubachiNitro.draw(play.querySelector('.rd-nitro'),play,p,me.fuel,t,r.phase==='live'&&!pause&&!me.finish&&!warning&&t>=recovery&&t<r.until);
    const place=rank(r).indexOf(me)+1;
    const message=t<confirm?'Ещё раз для выхода':pause?(performance.now()-lastReply>graceMs?'Ждём связь':'Восстанавливаем связь…'):me.finish?'Финиш · '+time(me.finish-r.startAt):
      !r.startAt?'На старте '+r.members.filter(m=>m.ready).length+' / '+r.members.length:
      until>0?String(ceil(until/1000)):t<recovery?'На трассу':r.phase==='grid'?'Старт…':until> -880?'Марш!':warning?'Вернись на дорогу':'';
    const fill=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
    fill('lf-position',place+' / '+r.members.length+'　·　'+max(0,Math.round(track.length-progress))+' м');
    fill('lf-time',me.finish?'Ждём остальных · '+max(0,ceil((r.until-t)/1000))+' с':time(r.startAt?max(0,t-r.startAt):0)+'　'+track.name);
    fill('lf-count',message);$('vs-count').hidden=!message;
    $('vs-count').classList.toggle('lf-notice',message.length>4);
    $('vs-line').firstChild.style.width=min(100,max(0,100*progress/track.length))+'%';
    if(previous!==message&&(message==='Марш!'||/^[123]$/.test(message)))ui.tg.pulse?.();
    previous=message;KubachiPace.set(p,{path:track,progress,world,drivers:r.members,me:me.pid});pack.hud($('pack'),!message&&!me.finish);
  }
  return {act,page,players,card,receive,clear,tick,step,hud,get traffic(){return botCars},get driving(){return !!original},get course(){return original?track:null},get race(){return race},get summary(){return summary}};
};
