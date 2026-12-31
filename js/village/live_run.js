// One opt-in, unranked heat per public village. Never borrow a private seat,
// modify the garage, accept a wager, or expose a player's social profile.
window.KubachiLiveRun=function(ui){
  const {p,world,cam,cloud,drive,road,seat,byId,now,show,draw,current,canMove,toast,play,hold,round,b,html,close,place,
    clearHUD,clearTraffic,cars,carPhoto,roster,h}=ui;
  const routes=RaceSpec.tracks(CupRoutes,MayakTrack),pack=road.pack;
  const $=id=>document.getElementById(id);
  const {max,min,abs,atan2,sin,cos,ceil,floor}=Math;
  const km=n=>(n/1000).toFixed(2).replace('.',',')+' км';
  const time=n=>floor(n/60000)+':'+String(floor(n/1000)%60).padStart(2,'0')+','+String(floor(n/10)%100).padStart(2,'0');
  let race=null,summary=null,following=null,lastInvite='',finishedId='',route=1,selected=0,busy=false,pending=false,next=0,sequence=0,request=0,session=0,lastReply=0;
  const protectedUntil=new Map();
  let original=null,track,progress=0,warning=false,wake=0,recovery=0,back=0,confirm=0,previous=0,ended=false,failed=0;
  const member=()=>race?.members.find(u=>u.pid===seat()&&!u.left),watch=()=>current()==='race';
  const rank=r=>r.members.slice().sort((a,b)=>(a.finish||Infinity)-(b.finish||Infinity)||b.m-a.m||a.slot-b.slot);
  function card(){
    const r=summary||race;
    const hint=!r?'С игроками села':r.phase==='lobby'?'На старт · '+(r.count||r.members.length)+'/12':r.phase==='done'?'Итоги заезда':'Идёт заезд';
    return b('lf:race','<strong>Гонка</strong><small>'+hint+'</small>','lf-game lf-speed');
  }
  function choose(){
    const car=selected;
    return '<div class="lf-choice">'+b('lf:prev','‹').replace('<button','<button aria-label="Предыдущая машина"')+
      '<div><img alt="" src="'+carPhoto(car)+'"><strong>'+cars[car]+'</strong></div>'+
      b('lf:next','›').replace('<button','<button aria-label="Следующая машина"')+'</div>';
  }
  const button=(id,label,primary=false,off=false)=>b('lf:'+id,label,primary?'main':'',off||busy);
  const desc=text=>'<p class="lv-note">'+text+'</p>';
  function page(){
    if(!race){
      if(summary)return desc('Проверяем состав заезда…')+button('refresh','Обновить');
      return '<div class="lf-cover"><small>ОТ 2 ДО 12 ИГРОКОВ</small><strong>Открытый заезд</strong></div>'+
        '<div class="lf-paths">'+routes.map((r,i)=>b('lf:route:'+i,'<strong>'+r.name+'</strong><small>'+km(r.length)+' · '+r.gates.length+' ворот</small>',
           i===route?'lf-pick':'').replace('<button','<button aria-pressed="'+(i===route)+'"')).join('')+'</div>'+
        choose()+button('create','Позвать село на старт',true)+
        desc('Машина выдаётся на заезд. У всех одинаковый предел скорости. Машины могут столкнуться. Без ставок и износа. Для старта нужен ещё один игрок.');
    }
    const r=race,me=member(),host=r.host===seat(),done=r.phase==='done',wait=r.phase==='lobby';
    const rows=rank(r).map((u,i)=>'<div class="lf-row"><img src="'+carPhoto(u.car)+'" alt=""><span><strong>'+
      html(u.name)+(u.pid===seat()?' · ты':'')+'</strong><small>'+cars[u.car]+(u.pid===r.host&&wait?' · организатор':'')+'</small></span><b>'+
      (u.finish?(i+1)+'. '+time(u.finish-r.startAt):wait?'':r.phase==='grid'?u.ready?'Готов':'В пути':done?'—':Math.round(u.m)+' м')+'</b></div>').join('');
    const winner=r.members.find(u=>u.pid===r.winner);
    const status=wait?'Сбор · '+r.members.length+' / 12':done?winner?winner.pid===seat()?'Победа!':'Победил '+html(winner.name):'Заезд окончен':r.phase==='grid'?'На старте':'На трассе';
    return '<div class="lf-cover"><small>'+routes[r.route].name+' · '+km(routes[r.route].length)+'</small><strong>'+status+'</strong></div>'+
      (wait&&!me?choose()+button('join','Встать на старт',true):'')+
      (wait&&host?button('start',r.members.length>1?'Начать гонку':'Ждём соперника',true,r.members.length<2):'')+
      (wait&&me?desc((host?'Сбор виден всему селу.':'Организатор даст старт после сбора.')+' Можно закрыть окно и ждать на улице.'):!wait&&!done?desc('Места закрыты. Следи за заездом в таблице.'):'' )+
      '<div class="lf-list">'+rows+'</div>'+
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
    original=Object.fromEntries('x z a car paint kit livery park stolen patrolRide damage scars disabled engineDead flatMask loanDamage footY marketDemo raceSetup nitro'.split(' ').map(k=>[k,p[k]]));
    close();clearTraffic();clearHUD();track=routes[race.route];road.begin(track);
    protectedUntil.clear();
    back=0;warning=false;confirm=previous=recovery=0;ended=false;
    Object.assign(p,{duelling:true,raceSetup:RaceGarage.setup([2,0,1,1],u.car),nitro:false,patrolRide:false,stolen:false,
      damage:null,scars:[],flatMask:0,disabled:false,engineDead:false,loanDamage:null,marketDemo:false,
      paint:h.paint?.[u.car]||0,livery:h.livery?.[u.car]||0,kit:h.kits?.[u.car]||0});
    for(const v of race.members)world.orderCar(v.car);
    EngineSound.preload(u.car);
    move(3+floor(u.slot/2)*7.2,u.slot%2?1.48:-1.48);
  }
  function restore(){
    if(!original)return;
    const o=original;original=null;road.clear();p.duelling=false;p.car=-1;cam.driver=false;
    EngineSound.stop();place(o.x,o.z,o.a,o.footY);Object.assign(p,o);drive.reset();clearHUD();ui.wake();
  }
  function read(r){
    const playing=!!original;
    race=r;
    summary=r&&{id:r.id,phase:r.phase,route:r.route,count:r.members.length,joined:!!member()};
    const me=member();
    if(me&&['grid','live'].includes(r.phase)){
      if(!playing)begin();
      if(original&&me.back>back){
        back=me.back;recovery=now()+1000;move(me.m,0);
      }
    }else if(playing){
      restore();
      if(r&&me)show('race');else toast('Сбор завершён. Ты снова в селе');
    }
    if(watch())draw();
  }
  const error=e=>({expired:'Сбор уже закончился',already:'В селе уже объявили заезд',busy:'Все места заняты',
    private:'Эта гонка сейчас недоступна',host:'Старт даёт организатор',few:'Ждём ещё одного участника',started:'Заезд уже начался',
    closed:'Сеанс завершён',car:'Выбери другую машину'}[e.message]);
  async function send(action){
    if(!seat()||busy||action==='sync'&&pending)return;
    const id=race?.id||summary?.id;
    if(!id&&action!=='create')return;
    const token=++request,epoch=session,at=performance.now();
    const cmd=action!=='sync';pending=true;busy=cmd;
    if(cmd&&watch())draw();
    sequence=max(Date.now(),sequence+1);
    const ready=!!original&&world.ready(p.x,p.z);
    const pose=ready?{x:p.x,z:p.z,a:p.a,speed:p.speed||0,car:p.car}:undefined;
    try{
      const data=await cloud.api('liveRace',{action,id,seat:seat(),seq:sequence,route,car:selected,pose,ready,shot:action==='nitro'?(member()?.fuel?.used||0)+1:undefined});
      if(epoch!==session||token!==request)return;
      lastReply=performance.now();failed=0;
      read(data.race);
      if(action==='leave'){if(watch())close();toast('Ты вышел из заезда')}
      if(['join','create'].includes(action)&&!original&&!watch())show('race');
      if(action==='create'){lastInvite=race.id;ui.signal('race')}
    }catch(e){
      if(epoch!==session||token!==request)return;
      failed++;
      // The race HUD already pauses the car and shows one connection status.
      const reason=error(e);
      if((cmd||failed===3)&&(reason||!original))toast(reason||'Проверяем связь с гонкой…');
      if(['expired','private','closed'].includes(e.message))read(null);
      if(e.message==='already')ui.wake();
    }finally{
      if(epoch===session&&token===request){
        pending=busy=false;
        next=at+(failed?min(3000,failed*500):original?260:watch()?780:1200);
        if(watch()&&cmd)draw(true);
      }
    }
  }
  function receive(v){
    if(watch()&&race?.phase==='done'){
      following=v.race&&v.race.id!==race.id?v.race:null;
      return;
    }
    following=null;
    const item=v.race?.id===finishedId?null:v.race;
    if(!original&&!pending&&(!race||!member()||race.phase==='done')){
      if(race&&item?.id!==race.id)race=null;
      summary=item;
    }
    if(item?.phase==='lobby'&&!item.joined&&lastInvite!==item.id&&!original&&!ui.opened()){
      lastInvite=item.id;toast('Сбор на гонку · '+routes[item.route].name+' · «Вместе»',3000);
    }
  }
  function tick(t){
    if(race?.phase!=='done'&&(member()||watch()&&(race||summary))&&t>=next&&!pending)send('sync');
    if(original&&t-lastReply>17500){clear();toast('Связь с заездом потеряна. Ты снова в селе')}
  }
  function clear(){session++;pending=busy=false;race=summary=following=null;failed=next=0;lastInvite=finishedId='';restore()}
  function act(op,arg){
    if(op==='race'){
      selected=p.car>=0?p.car:h.auto||0;show('race');next=0;ui.wake();return;
    }
    if(op==='route'){route=Number(arg);draw(true);return}
    if(op==='prev'||op==='next'){selected=(selected+(op==='prev'?11:1))%12;draw(true);return}
    if(op==='return'){close();return}
    if(op==='again'){
      route=race?.route??1;finishedId=race?.id;request++;busy=pending=false;
      summary=following;following=race=null;next=0;show('race');ui.wake();return;
    }
    if(op==='nitro'){
      const u=member();
      if(!original||!u||u.finish||race.phase!=='live'||p.speed<=2||warning||now()<recovery||
         RaceGarage.gauge(u.fuel,1,now()).wait)return;
      return send('nitro');
    }
    if(op==='quit'){
      if(now()>confirm){confirm=now()+2600;return}
      return send('leave');
    }
    if(op==='refresh')return send('sync');
    if(['join','create','start'].includes(op)&&(!canMove()||p.inside))return toast('Выйди на улицу и заверши текущее занятие');
    return send(op);
  }
  const racers=()=>roster().filter(v=>v.car>=0&&!v.inside&&race.members.some(m=>m.pid===v.pid&&m.car===v.car));
  function step(dt,gas,steer,brake){
    const u=member(),t=now();
    p.nitro=!!u.fuel&&t-u.fuel.at<RaceGarage.duration;
    const meter=track.project(p.x,p.z,u.m);
    warning=meter.gap>track.edge||meter.m<0;
    progress=warning?u.m:meter.m;road.draw(progress);
    if(!race.startAt||race.phase!=='live'||t<race.startAt||t>=race.until||t<recovery||u.finish||performance.now()-lastReply>2300){
      p.speed=0;pack.reset();EngineSound.stop();return;
    }
    for(const rival of race.members){
      const car=byId(rival.pid);
      if(!car||car.lastReturn===rival.back)continue;
      if(rival.back)protectedUntil.set(rival.pid,t+1900);
      car.lastReturn=rival.back;
    }
    const meters=Object.fromEntries(race.members.map(v=>[v.pid,v.m])),near=racers().filter(q=>!q.stale&&abs(meters[q.pid]-progress)<32);
    const riding=!brake&&!warning&&gas>0;
    wake=riding?track.slipstream(p,near,meters,progress,dt,wake):0;
    pack.step(dt,near,progress,meters,track.length-progress,riding);
    // Only the active field participates, with a grace period at the grid and on recovery.
    const field=t<race.startAt+1250||t<recovery+900?[]:near.filter(v=>{
      const rival=race.members.find(m=>m.pid===v.pid);
      return !v.far&&!v.riding&&!rival.finish&&v.sampleAge<.85&&t>=(protectedUntil.get(v.pid)||0);
    });
    drive.step(dt,gas,steer,wake,0,brake,field);
    pack.after(dt);
    EngineSound.update({driving:true,car:p.car,onGround:p.airY==null||p.supported,speed:p.speed,vmax:RaceGarage.top(p.raceSetup,wake,p.nitro,p.passRush),throttle:abs(gas),braking:brake||gas*p.speed<0},dt);
    if(!ui.drag())cam.yaw+=atan2(sin(p.a-cam.yaw),cos(p.a-cam.yaw))*min(1,dt*5);
  }
  function hud(){
    if(!$('lf-time')){
      play.className='circuit';
      play.innerHTML='<div id="vs-top"><div class="vs-card"><strong id="lf-position"></strong><span id="lf-time"></span><div id="vs-line"><i></i></div></div>'+
        b('lf:quit','Выйти')+'</div><div id="vs-count"><span id="lf-count"></span></div>'+KubachiPace.html+pack.html+
        '<div id="wheel">'+round('lf:reset','На трассу','rescue')+b('lf:nitro','Нитро','rd-nitro')+'<button data-hold="h">Дрифт</button></div>'+
        '<div id="hudbot"><div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+
        round('horn','Сигнал · H','horn')+'<div class="rack">'+hold('s','Тормоз','down')+hold('w','Газ','up')+'</div></div></div>';
    }
    const me=member(),r=race,t=now(),until=r.startAt-t,pause=performance.now()-lastReply>2300;
    KubachiNitro.draw(play.querySelector('.rd-nitro'),play,p,me.fuel,t,r.phase==='live'&&!pause&&!me.finish&&!warning&&t>=recovery&&t<r.until);
    const place=rank(r).indexOf(me)+1;
    const message=t<confirm?'Ещё раз для выхода':pause?'Ждём связь':me.finish?'Финиш · '+time(me.finish-r.startAt):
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
  return {act,page,card,receive,clear,tick,step,hud,get driving(){return !!original},get race(){return race},get summary(){return summary}};
};
