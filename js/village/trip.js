// Only send poses to the signed game endpoint, never through a shared URL.
window.KubachiTrip=function(cloud,player,onChange,toast){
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
  const clock=()=>((Date.now()+offset-(state?.started||0))%30000+30000)%30000/1000;
  // The joint animation loops every 30 seconds. Keep the full room time
  // for music, including when a friend joins a performance in progress.
  const songTime=()=>state?.started?Math.max(0,(Date.now()+offset-state.started)/1000):null;
  function pose(){
    const {x,z,a,car,look,action,speed,paint,inside,ride}=player;
    const packet={x,z,a,car,look,action,run:Math.abs(speed)>.15,paint,inside,ride};
    if(car>=0&&player.flatMask)packet.flatMask=player.flatMask;
    if(car===7&&player.stolen&&player.patrolRide)packet.patrolRide=true;
    const crash=player.incident?.report();
    if(crash)packet.incident=crash;
    if(car>=0&&player.scars?.length)packet.scars=player.scars;
    if(car>=0&&player.damage)packet.damage=player.damage;
    if(player.park&&!ride&&car<0&&!inside){
      const {x,z,a,car,paint,roadPitch,roadRoll,scars,damage,hood,livery}=player.park;
      packet.park={x,z,a,car,paint,patrolRide:player.park.patrolRide,flatMask:player.park.flatMask,roadPitch,roadRoll,scars,damage,hood,livery};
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
  function accept(r,t){
    offset=r.now-(Date.now()+t)/2;
    const previous=state;room=r.room;state=r;if(!previous)remember();
    const now=performance.now();
    for(const p of r.peers){
      const old=view.get(p.pid);
      const dt=old?Math.max(.16,Math.min(1.3,(now-old.time)/1000)):.5;
      const jump=!old||p.inside!==old.inside||Math.hypot(old.x-p.x,old.z-p.z)>19;
      const from=jump?p:old;
      const u={...p,time:now,dt,x:from.x,z:from.z,a:from.a,to:p,ix:1.1,iz:0};
      if(p.cafe){
        const snap=jump||old.cafe?.table!==p.cafe.table;
        u.ix=snap?p.cafe.ix:old.ix;u.iz=snap?p.cafe.iz:old.iz;
      }
      if(!jump&&old.bump)u.bump=old.bump;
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
      if(p.ride===r.me&&old?.ride!==r.me)toast(p.name+' теперь пассажир');
      if(!old&&previous)toast(p.name+' теперь с нами');
    }
    for(const pid of view.keys())if(!r.peers.some(p=>p.pid===pid))view.delete(pid);
    if(!previous||r.chase?.rev!==previous.chase?.rev||r.chase?.phase!==previous.chase?.phase||
      r.chase?.members.length!==previous.chase?.members.length||r.team?.rev!==previous.team?.rev||r.stage!==previous.stage||r.ending!==previous.ending||r.cargo!==previous.cargo||r.peers.length!==previous.peers.length)onChange(r,previous);
  }
  function cancel(){
    const old=room;
    serial++;clearTimeout(timer);state=room=null;event={};view.clear();busy=kick=false;errors=0;player.ride='';
    remember();if(old)onChange(null,old);
    return old;
  }
  function schedule(ms){clearTimeout(timer);if(room&&!document.hidden)timer=setTimeout(sync,ms)}
  async function sync(){
    if(!room||document.hidden)return;
    if(busy){kick=true;return}
    busy=true;
    const run=serial,t=Date.now(),sent=event;
    try{
      const r=await cloud.api('tripSync',{room,pose:pose(),...sent});
      if(run!==serial)return;
      errors=0;
      if(event===sent)event={};
      accept(r,t);
      if(sent.chase&&sent.chase.action==='go'&&r.chase?.phase==='invite')toast('Пусть все подойдут к машине и подтвердят посадку');
      if(sent.team&&sent.team.rev===r.team?.rev&&!String(sent.team.value).startsWith('dance'))toast('Проверь роль и место задания. Попробуй ещё раз.');
      if(sent.stage&&r.stage<sent.stage&&sent.stage!==7)toast('Подойди к месту задания и повтори');
    }catch(e){
      if(run!==serial)return;
      if(e.message==='closed'||e.message==='telegram'){
        cancel();toast('Поездка закончилась. Ты в одиночной игре.');return;
      }
      if(++errors===2)toast('Потеряна связь с друзьями. Подключаемся…');
    }finally{
      if(run===serial){
        busy=false;
        const motion=player.speed||player.ride||player.action||state?.peers.some(p=>p.run||p.action);
        const inAir=player.hit||player.lift>.02||player.action==='jump'||state?.peers.some(p=>p.flight||p.reaction||p.walk?.[1]>.02);
        schedule(errors?Math.min(9000,1200*errors):kick?0:state?.peers.length?Math.max(60,(state.chase?.phase==='live'||player.patrol||state.peers.some(u=>u.patrol||u.incident)?155:state.chase?.phase==='invite'?390:inAir?165:motion?325:920)-(Date.now()-t)):1800);kick=false;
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
      if(u.car>=0)u.sweepFrom={x:u.x,z:u.z,a:u.a};
      if(u.hit&&(u.hit.age+=dt)>(u.hit.fall?3.35:.84))delete u.hit;
      const k=Math.min(1,dt*2.6/u.dt);
      if(u.cafe&&!u.cafe.table){
        u.ix+=(u.cafe.ix-u.ix)*k;u.iz+=(u.cafe.iz-u.iz)*k;
      }
      u.x+=(u.to.x-u.x)*k;u.z+=(u.to.z-u.z)*k;
      u.a+=Math.atan2(Math.sin(u.to.a-u.a),Math.cos(u.to.a-u.a))*k;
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
  function link(){return state?.invite?'https://t.me/delo1010_bot/delo?startapp=trip_'+state.invite:''}
  function share(){
    if(!link())return;
    const url='https://t.me/share/url?'+new URLSearchParams({url:link(),text:state.chase?.phase==='invite'?'«Чужие ключи» в Кубачи. Садись в красную семёрку, уходим от патруля вместе!':player.inside===10?'Заходи в Мархарай! Выпьем кофе вместе в Кубачи.':'Поехали в Кубачи! Встретимся на площади, найдём застёжку и станцуем лезгинку.'});
    if(window.Telegram?.WebApp?.openTelegramLink)window.Telegram.WebApp.openTelegramLink(url);
    else window.open(url,'_blank','noopener,noreferrer');
  }
  window.addEventListener('pagehide',()=>{if(room)remember()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);if(room)remember()}else send()});
  window.addEventListener('online',()=>send());
  return {enter,leave,frame,send,clock,songTime,link,share,resume,remembered,get state(){return state},get waiting(){return !!errors}};
};
