// Only send poses to the signed game endpoint, never through a shared URL.
window.KubachiTrip=function(cloud,player,onChange,toast,radio){
  const storage='kubachi.trip.v1.'+cloud.profile;
  function remembered(){
    try{return cloud.ready?JSON.parse(localStorage.getItem(storage)):null}catch{return null}
  }
  function remember(){
    if(!cloud.ready)return;
    try{
      if(!room){localStorage.removeItem(storage);return}
      const {x,z,a}=player;
      localStorage.setItem(storage,JSON.stringify(player.climb?{room,x:101.25,z:92.3,a:1.25}:{room,x,z,a,surface:player.supportY}));
    }catch{}
  }
  async function resume(place){
    const prev=remembered();
    if(!prev||room||busy||![prev.x,prev.z,prev.a].every(Number.isFinite))return;
    room=prev.room;place(prev.x,prev.z,prev.a,prev.surface);clearTimeout(timer);await sync();
  }
  let room,state,busy=false,timer,offset=0,errors=0,event={},serial=0,kick=false;
  const view=new Map();
  // Room snapshots are timestamped on arrival. Prefer the lowest RTT samples
  // so a slow SQL transaction doesn't shift a passenger's music mid-phrase.
  let radioOffset=0;
  const delays=[];
  const radioNow=()=>Date.now()+radioOffset;
  const clock=()=>((Date.now()+offset-(state?.started||0))%30000+30000)%30000/1000;
  // The joint animation loops every 30 seconds. Keep the full room time
  // for music, including when a friend joins a performance in progress.
  const songTime=()=>state?.started?Math.max(0,(Date.now()+offset-state.started)/1000):null;
  let sequence=0,probing=false;
  const nextSample=()=>sequence=Math.max(sequence+1,Date.now());
  // One lightweight in-flight request at most. A normal fast round trip
  // cancels the timer before it fires. The signed sync is still authoritative.
  async function sample(run){
    if(probing||run!==serial||!room||document.hidden||!state?.peers.length||errors>1)return;
    if(!player.ride&&!player.speed&&!state.peers.some(u=>u.run||u.car>=0)&&player.car<0)return;
    probing=true;
    const t=Date.now();
    try{
      const {x,z,a,car,ride,inside,run:moving,seq,velocity,walk,flight}=pose();
      const r=await cloud.api('tripPulse',{room,pose:{x,z,a,car,ride,inside,run:moving,seq,velocity,walk,flight}});
      if(run!==serial||!state||!r.poses)return;
      const poses=[];
      for(const f of r.poses){
        const old=view.get(f.pid),base=old?.to;
        if(!base||base.ride||base.inside||base.action||base.reaction||base.orchardSeat||
           f.car!==base.car||!f.seq||f.seq<=(base.seq||0)||f.at<=base.at)continue;
        poses.push({...base,...f,walk:f.walk,flight:f.flight,travelSpeed:Math.abs(f.velocity?.[0]||0)});
      }
      updateView(poses,r.now,t,state.me,false);
    }catch{/* Main sync handles retries and reports connection status. */}
    finally{if(run===serial)probing=false}
  }
  function pose(){
    const {x,z,a,car,look,action,speed,paint,inside,ride}=player;
    const packet={seq:nextSample(),x,z,a,car,look,action,run:Math.abs(speed)>.15,paint,inside,ride};
    if(!ride){
      packet.velocity=[speed||0,car>=0?player.sway||0:0].map(v=>Math.round(v*100)/100);
      if(inside===22){
        packet.visit=player.visit;packet.guestSeat=player.guestSeat||0;packet.guestTray=player.guestTray||0;
        if(player.guestSip)packet.guestSip=player.guestSip;
      }
      if(inside&&inside!==10)packet.roomPos=[player.ix||0,player.iz||0];
      if(player.bump?.age<.55)packet.shoulder=[player.bump.age,player.bump.side,player.bump.force];
      if(car>=0){packet.stolen=!!player.stolen;packet.livery=player.livery||0;if(player.kit)packet.kit=player.kit;packet.disabled=!!player.disabled}
    }
    if(car>=0&&!inside&&!ride&&player.hornAt>radioNow()-1400)packet.hornAt=player.hornAt;
    if(car>=0&&!inside&&!ride&&radio){
      const fm=radio.snapshot(radioNow());
      if(fm)packet.fm=fm;
    }
    if(player.court)packet.court=player.court;
    if(!inside&&player.kinDrivers?.length)packet.kinDrivers=player.kinDrivers;
    if(player.errand)packet.errand=player.errand;
    if(player.gardenPull>0&&!inside&&car<0)packet.gardenPull=1;
    if(player.orchardSeat&&!inside&&car<0&&!ride)packet.orchardSeat=player.orchardSeat;
    if(packet.orchardSeat&&player.teaAt)packet.teaAt=player.teaAt;
    if(player.wellLid&&!inside&&car<0&&!player.ride)packet.wellLid=1;
    if(packet.wellLid&&player.drawAt)packet.drawAt=player.drawAt;
    if(packet.wellLid&&player.bucketFull)packet.bucketFull=1;
    if(player.duelling&&car===0&&player.drifting)packet.sliding=true;
    if(car>=0&&player.flatMask)packet.flatMask=player.flatMask;
    if(car===7&&player.stolen&&player.patrolRide)packet.patrolRide=true;
    const crash=player.incident?.report();
    if(crash)packet.incident=crash;
    if(car>=0&&player.scars?.length)packet.scars=player.scars;
    if(car>=0&&player.damage)packet.damage=player.damage;
    if(player.park&&!ride&&car<0&&!inside){
      const {x,z,a,car,paint,roadPitch,roadRoll,scars,damage,hood,livery,kit}=player.park;
      packet.park={x,z,a,car,paint,stolen:player.park.stolen,disabled:player.park.stolen?!!player.park.loanDamage?.fault:!!player.park.disabled,patrolRide:player.park.patrolRide,flatMask:player.park.flatMask,roadPitch,roadRoll,scars,damage,hood,livery,kit};
    }
    if(player.patrol&&!player.ride)packet.patrol=player.patrol;
    if(player.car>=0&&!player.ride)packet.travelSpeed=Math.round(Math.abs(player.speed||0)*10)/10;
    if(inside===10&&player.cafe){
      const {table,drink,round,reply}=player.cafe;
      packet.cafe={table,drink,round,reply,seen:player.cafe.seen,sip:player.cafe.sip,ix:table?0:player.ix,iz:table?0:player.iz};
    }
    if(player.hit&&player.car<0&&!player.ride&&!player.inside){
      const {age,side,fall,forward}=player.hit;
      packet.reaction=[age,side,!!fall,!!forward];
    }
    if(player.hero)packet.hero=player.hero;
    if(player.hero&&player.heroName)packet.heroName=player.heroName;
    if(player.action==='dance'&&!player.duet)packet.dancePick=player.dancePick;
    for(const key of ['duet','offer','pass','prank','reply'])if(player[key])packet[key]=player[key];
    if(car>=0&&!inside&&!ride&&player.lift>.015){
      // Relative height is independent of origin changes between map sectors.
      packet.flight=[Math.min(150,player.lift),player.flightPitch||0,player.flightRoll||0];
    }
    if(car<0&&!inside&&!ride&&player.footY!=null)
      packet.walk=[player.footY,player.lift||0];
    return packet;
  }
  function updateView(poses,serverTime,t,me,previous){
    const now=performance.now();
    for(const p of poses){
      const old=view.get(p.pid);
      // Repeated polls of one pose must not restart its motion clock.
      if(old&&p.at!=null&&old.at>=p.at)continue;
      const dt=old?Math.max(.025,Math.min(1.3,((p.at-old.at)||(now-old.time))/1000)):.15;
      const jump=!old||p.visit!==old.visit||p.guestSeat!==old.guestSeat||p.orchardSeat!==old.orchardSeat||p.inside!==old.inside||p.car!==old.car||p.ride!==old.ride||
        Math.hypot(old.to.x-p.x,old.to.z-p.z)>Math.max(6,(p.car>=0?48:15)*dt+2);
      const from=jump?p:old;
      const delay=Math.max(0,(serverTime-(p.at||serverTime)+(Date.now()-t)*.5)/1000);
      const speed=p.velocity?.[0]??p.travelSpeed??(p.run?4:0),sway=p.velocity?.[1]||0;
      const silence=Math.max(0,(serverTime-(p.at||serverTime))/1000);
      const cadence=jump ? .14 : Math.min(1.16,Math.max(.075,(old.cadence||.14)*.4+.6*dt));
      const u={...p,peer:true,remote:true,time:now,dt,delay,silence,cadence,v:speed,slide:sway,speed,sway,x:from.x,z:from.z,a:from.a,to:p,
        ix:jump?p.roomPos?.[0]??1.1:old.ix,iz:jump?p.roomPos?.[1]??0:old.iz};
      if(!jump&&dt<.6){
        const turn=p.a-old.to.a;
        u.turnRate=Math.max(-2.4,Math.min(2.4,Math.atan2(Math.sin(turn),Math.cos(turn))/dt));
      }
      if(p.cafe){
        const snap=jump||old.cafe?.table!==p.cafe.table;
        u.ix=snap?p.cafe.ix:old.ix;u.iz=snap?p.cafe.iz:old.iz;
      }
      if(!jump&&old.bump)u.bump=old.bump;
      if(!jump&&p.run&&old.to.run&&dt<1.12){
        const turn=p.a-old.to.a;
        const dx=p.x-old.to.x,dz=p.z-old.to.z;
        const along=dx*Math.cos(p.a)+dz*Math.sin(p.a);
        if(Math.abs(speed-old.v)<1.2&&Math.cos(turn)>.987&&Math.abs(sway)<1&&
           Math.abs(along-speed*dt)<Math.max(.48,Math.abs(speed)*dt*.46)){
          u.steady=Math.min(1,(old.steady||0)+.5);
        }
      }
      if(p.shoulder&&(!u.bump||u.bump.age>.55)){
        const [age,side,force]=p.shoulder;
        u.bump={age:age+delay,side,force,runner:true};
      }
      if(p.car>=0){
        u.remote=true;
        if(!old||old.car!==p.car||jump){
          u.x=p.x;u.z=p.z;u.a=p.a;
        }
      }else if(p.reaction){
        const [age,side,fall,forward]=p.reaction;
        u.hit={age,side,fall,forward};
      }
      if(p.car>=0&&(p.flight||old?.lift>.002)){
        const prev=jump||old.car!==p.car?p:old;
        u.lift=prev.lift??prev.flight?.[0]??0;
        u.flightPitch=prev.flightPitch??p.flight?.[1]??0;
        u.flightRoll=prev.flightRoll??p.flight?.[2]??0;
      }
      if(p.walk){
        u.footY=from.footY??p.walk[0];u.lift=from.walk?from.lift??p.walk[1]:p.walk[1];
        u.supportY=u.footY-u.lift;
      }
      view.set(p.pid,u);
      if(!player.duelling&&p.ride===me&&old?.ride!==me)toast(p.name+' теперь пассажир');
      if(!player.duelling&&!old&&previous&&previous.duel?.phase!=='invite')toast(p.name+' теперь с нами');
    }
  }
  function accept(r,t){
    offset=r.now-(Date.now()+t)/2;
    if(state?.room!==r.room)delays.length=0;
    delays.push({rtt:Date.now()-t,offset});
    if(delays.length>32)delays.shift();
    const best=delays.slice().sort((a,b)=>a.rtt-b.rtt).slice(0,4);
    radioOffset=best.reduce((s,d)=>s+d.offset,0)/best.length;
    const previous=state;room=r.room;state=r;if(!previous)remember();
    updateView(r.peers,r.now,t,r.me,previous);
    for(const pid of view.keys())if(!r.peers.some(p=>p.pid===pid))view.delete(pid);
    // A spectator's menu must stay mounted while other drivers bank points.
    const spectator=r.duel?.phase==='live'&&previous?.duel?.phase==='live'&&r.duel.id===previous.duel.id&&
      !r.duel.members.includes(r.me)&&!previous.duel.members.includes(r.me)&&r.duel.members.length===previous.duel.members.length;
    if(!previous||(!spectator&&r.duel?.rev!==previous.duel?.rev)||r.chase?.rev!==previous.chase?.rev||r.chase?.phase!==previous.chase?.phase||
      r.chase?.members.length!==previous.chase?.members.length||r.team?.rev!==previous.team?.rev||r.stage!==previous.stage||r.ending!==previous.ending||r.cargo!==previous.cargo||r.peers.length!==previous.peers.length)onChange(r,previous);
  }
  function cancel(){
    const old=room;
    serial++;clearTimeout(timer);state=room=null;event={};view.clear();probing=busy=kick=false;errors=0;player.ride='';
    remember();if(old)onChange(null,old);
    return old;
  }
  function schedule(ms){clearTimeout(timer);if(room&&!document.hidden)timer=setTimeout(sync,ms)}
  async function sync(){
    if(!room||document.hidden)return;
    if(busy){kick=true;return}
    busy=true;
    const run=serial,t=Date.now(),sent=event;
    const half=state?.peers.length?setTimeout(()=>sample(run),Math.min(460,Math.max(190,(delays.at(-1)?.rtt||0)*.48))):null;
    event={};
    try{
      const r=await cloud.api('tripSync',{room,pose:pose(),...sent});
      if(run!==serial)return;
      errors=0;
      accept(r,t);
      if(sent.duel){
        const {action,id}=sent.duel,d=r.duel;
        if(action==='go'&&d?.phase==='invite')toast(window.RaceSpec?.modes[d.mode]?'Проверь готовность и взносы участников':d.mode==='Mayak'?'Сверьте модель и подтвердите готовность':'Проверь, что все на связи, на улице и без розыска');
        if(action==='join'&&!d?.members.includes(r.me))toast('Войти не получилось. Проверь свободные места и статус матча');
        if(action==='open'&&sent.duel.mode==='Custom'&&(d?.mode!=='Custom'||id===d.id||d.phase==='done')){
          toast('Не удалось открыть гонку. Проверь версию трассы и статус комнаты');
          onChange({...r,trackRejected:true},r);
        }else if(['open','again'].includes(action)&&id===d?.id)toast('Не удалось открыть матч. Заверши текущее дело и попробуй ещё раз');
      }
      if(sent.chase&&sent.chase.action==='go'&&r.chase?.phase==='invite')toast('Пусть все подойдут к машине и подтвердят посадку');
      if(sent.team&&sent.team.rev===r.team?.rev&&!String(sent.team.value).startsWith('dance'))toast('Проверь роль и место задания. Попробуй ещё раз.');
      if(sent.stage&&r.stage<sent.stage&&sent.stage!==7)toast('Подойди к месту задания и повтори');
    }catch(e){
      if(run!==serial)return;
      if(e.message==='closed'||e.message==='telegram'){
        cancel();toast('Поездка закончилась. Ты в одиночной игре.');return;
      }
      event={...sent,...event};
      if(++errors===2)toast('Потеряна связь с друзьями. Подключаемся…');
    }finally{
      clearTimeout(half);
      if(run===serial){
        busy=false;
        const motion=player.speed||player.ride||player.action||state?.peers.some(p=>p.run||p.action);
        const inAir=player.hit||player.lift>.02||player.action==='jump'||state?.peers.some(p=>p.flight||p.reaction||p.walk?.[1]>.02);
        const close=state?.peers.some(u=>Math.hypot(u.x-player.x,u.z-player.z)<14);
        const driving=player.car>=0||state?.peers.some(u=>u.car>=0);
        const interval=['grid','live'].includes(state?.duel?.phase)||state?.chase?.phase==='live'||inAir||driving&&motion?110:
          motion||close?145:state?.chase?.phase==='invite'?240:460;
        schedule(errors?Math.min(2200,100*2**Math.min(5,errors-1)):kick?0:
          (state?.peers.length||['grid','live'].includes(state?.duel?.phase))?Math.max(16,interval-(Date.now()-t)):1100);
        kick=false;
      }
    }
  }
  function send(update={}){
    if(!room)return;
    if(update.team&&event.team)return;
    if(Object.keys(update).length)event={...event,...update};
    if(busy)kick=true;else schedule(0);
  }
  async function enter(invite){
    if(!cloud.ready||room||busy)return;
    const run=++serial,t=Date.now();
    busy=true;
    try{
      const r=await cloud.api(invite?'tripJoin':'tripOpen',{invite,pose:pose()});
      if(run!==serial)return;
      accept(r,t);schedule(500);return r;
    }finally{if(run===serial)busy=false}
  }
  function leave(){
    const old=cancel();if(old)cloud.api('tripLeave',{room:old},true).catch(()=>{});
  }
  function frame(dt){
    const list=[...view.values()];
    for(const u of list){
      if(u.bump&&(u.bump.age+=dt)>1)delete u.bump;
      u.sweepFrom={x:u.x,z:u.z,a:u.a,ix:u.ix,iz:u.iz};
      if(u.hit&&(u.hit.age+=dt)>(u.hit.fall?3.35:.84))delete u.hit;
      // Arrival age and transit latency are different clocks. An 800 ms
      // round trip is common on mobile. A late *new* pose must still move.
      const elapsed=Math.max(0,(performance.now()-u.time)*.001);
      const gap=u.cadence;
      u.stale=elapsed+u.silence>Math.max(2.1,2.65*gap);
      const horizon=Math.max(.38,Math.min(1.14,gap*1.45+.08));
      const coast=Math.min(1,Math.max(0,(elapsed+u.silence-horizon)/.26));
      const moving=u.stale?0:1-coast;
      u.speed=u.v*moving;u.sway=u.slide*moving;
      u.travelSpeed=(u.to.travelSpeed||0)*moving;
      u.run=!!u.to.run&&moving>.1;
      const follow=gap>.24?Math.max(3.4,2.35/gap):u.car>=0?10:17;
      const k=1-Math.exp(-dt*follow);
      if(u.roomPos){u.ix+=(u.roomPos[0]-u.ix)*k;u.iz+=(u.roomPos[1]-u.iz)*k}
      if(u.cafe&&!u.cafe.table){
        u.ix+=(u.cafe.ix-u.ix)*k;u.iz+=(u.cafe.iz-u.iz)*k;
      }
      // Use bounded motion between updates. On a gap, settle at the last
      // projected position instead of reversing towards the old packet.
      // Compensate the upload leg only after consecutive steady samples.
      // A brake, impact or corner immediately removes the extra lead.
      const steady=u.steady||0;
      const advance=steady*Math.min(.43,Math.max(0,u.delay-.14)*.94);
      const lead=u.inside||u.hit||u.ride||u.to.action==='dance'||!u.to.run?0:
        Math.min(.87+.39*steady,Math.min(.31,u.delay)+advance+Math.min(horizon,elapsed));
      const da=u.car>=0?(u.turnRate||0)*Math.min(.34,lead):0;
      const a=u.to.a+da,mid=u.to.a+da*.5;
      const dx=lead*(u.v*Math.cos(mid)-u.slide*Math.sin(mid));
      const dz=lead*(u.v*Math.sin(mid)+u.slide*Math.cos(mid));
      const ex=u.to.x+dx-u.x,ez=u.to.z+dz-u.z;
      const distance=Math.hypot(ex,ez);
      const cap=u.car>=0?Math.max(10,1.47*Math.abs(u.speed)+5):Math.max(6,Math.abs(u.speed)*1.5);
      const blend=u.stale?0:Math.min(k,dt*cap/(distance||1));
      u.x+=ex*blend;u.z+=ez*blend;
      u.a+=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a))*k;
      if(u.to.walk){
        const [height,lift]=u.to.walk;
        const falling=height<u.footY;
        u.footY+=(height-u.footY)*k;u.lift+=(lift-u.lift)*k;
        u.supportY=u.footY-u.lift;
        const weight=Math.min(1,u.lift*4);
        u.jumpPose=u.action==='jump'||weight>.03?{crouch:0,land:0,up:falling?0:weight,fall:falling?weight:0}:null;
      }else if(u.lift!=null){
        const flight=u.to.flight;
        u.lift+=((flight?.[0]||0)-u.lift)*k;
        if(flight){
          u.flightPitch+=(flight[1]-u.flightPitch)*k;
          u.flightRoll+=(flight[2]-u.flightRoll)*k;
        }else if(u.lift<.009)u.lift=0;
      }
    }
    // The room's seat order is the same on every screen, including after escape.
    const g=state?.chase;
    player.passengers=null;
    const bySeat=new Map();
    const passenger=(pid,u)=>{
      if(!u.ride)return;
      const driver=u.ride===state?.me?player:view.get(u.ride);
      if(!driver||driver.car<0||driver.ride||driver.inside)return;
      // Passenger position is derived from the driver's current frame,
      // not a second independent stream that is one trip behind.
      if(u!==player){
        u.x=driver.x;u.z=driver.z;u.a=driver.a;
        u.speed=driver.speed;u.lift=driver.lift||0;
      }
      if(!bySeat.has(driver))bySeat.set(driver,[]);
      bySeat.get(driver).push({pid,look:u.look,hero:u.hero});
    };
    if(state)passenger(state.me,player);
    for(const u of list){u.passengers=null;passenger(u.pid,u)}
    for(const [driver,occupants] of bySeat)
      driver.passengers=occupants.sort((a,b)=>a.pid<b.pid?-1:a.pid===b.pid?0:1);
    const d=state?.duel;
    if(d?.mode==='Nav'&&['grid','live'].includes(d.phase)){
      const driver=d.lead===state.me?player:view.get(d.lead);
      const nav=d.mate===state.me?player:view.get(d.mate);
      if(driver&&nav)driver.passengers=[{look:nav.look,hero:nav.hero}];
    }
    if(g&&(g.phase==='live'||g.phase==='escape')){
      const find=id=>id===state.me?player:view.get(id);
      const driver=find(g.driver);
      if(driver?.car===0)driver.passengers=g.members.slice(1).filter(id=>!g.escorts?.includes(id)).map(id=>{
        const u=find(id);
        return u&&(g.phase==='live'||u.ride===g.driver)?{look:u.look,hero:u.hero}:null;
      });
    }
    return list;
  }
  function link(yard=false){return state?.invite?'https://t.me/delo1010_bot/delo?startapp='+(yard?'yard_':'trip_')+state.invite:''}
  function share(yard=false){
    if(!link())return;
    const url='https://t.me/share/url?'+new URLSearchParams({url:link(yard),text:player.inside===22?'Мы у соседей за чаем в Кубачи. Заходи к нам!':player.inside===21?'Заходи в дом в Кубачи! Давай обустроим его вместе.':yard?'Жду в общем дворе в Кубачи! Будем строить дом, накроем стол и сыграем в домино.':state.duel?.phase==='invite'?(state.duel.mode==='Custom'?(state.duel.series?'Кубок «'+state.duel.cupName+'» · этапов '+state.duel.series.length:'Гонка по моей трассе «'+state.duel.custom.name+'»')+(state.duel.stake?' · взнос '+state.duel.stake+' ✦':'')+'. Встречаемся в Кубачи!':state.duel.mode==='Grand'?'Кубок Кубачи! Пять трасс, одна машина для всех. Жду на старте.':!state.duel.cop&&state.duel.mode&&state.duel.mode!=='race'?'Сыграем вместе в Кубачи? Жду тебя в игре!':state.duel.cop?'Погоня один на один в Кубачи. Кто кого?':'Гонка по Кубачи на Приорах. Встречаемся на старте!'):state.chase?.phase==='invite'?'«Чужие ключи» в Кубачи. Садись в красную семёрку, уходим от патруля вместе!':player.inside===10?'Заходи в Мархарай! Выпьем кофе вместе в Кубачи.':'Поехали в Кубачи! Встретимся на площади, найдём застёжку и станцуем лезгинку.'});
    if(window.Telegram?.WebApp?.openTelegramLink)window.Telegram.WebApp.openTelegramLink(url);
    else window.open(url,'_blank','noopener,noreferrer');
  }
  window.addEventListener('pagehide',()=>{if(room)remember()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);if(room)remember()}else send()});
  window.addEventListener('online',()=>send());
  window.addEventListener('pageshow',e=>{if(e.persisted)send()});
  return {radioNow,now:()=>Date.now()+offset,enter,leave,frame,send,clock,songTime,link,share,resume,remembered,get state(){return state},get waiting(){return !!errors}};
};
