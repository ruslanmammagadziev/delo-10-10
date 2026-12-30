// The timetable is a shared world object, never a member of local traffic.
window.KubachiShuttle=({p,world,live,motion,law,trip,toast,sheet,para,b,close,board,drop,steal,doorSpot,free})=>{
  const bus={pid:'@bus',minibus:true,car:8,paint:0,look:3,hero:1,inside:0,peer:true,courseBody:true,kind:'bus'};
  const now=()=>live.active?live.clock():Date.now();
  const aboard=()=>p.ride===bus.pid;
  let visible=false,request=false,pending=false,hold=0,renew=0,owned=false,departed=false;
  let lastTime=0,lastTick=0;
  function release(){
    if(owned&&live.active)live.dispatch('release').catch(()=>{});
    owned=false;hold=renew=0;
  }
  function exit(force=false){
    if(!aboard())return;
    if(!force&&!bus.wait){
      request=!request;
      return toast(request?'Выйдешь на остановке «'+bus.next+'»':'Едем дальше');
    }
    const spot=doorSpot(bus);
    if(!spot&&!force){request=true;return toast('У двери тесно. Попробуем на следующей остановке')}
    request=false;drop(spot||p.rideOrigin);
  }
  function tick(dt,enabled,peers){
    const stamp=performance.now(),delta=stamp-lastTick,expected=lastTime+delta;
    let time=now();
    if((visible||aboard())&&Math.abs(time-expected)<1800){
      time=expected+Math.max(-delta*.08,Math.min(delta*.08,time-expected));
    }
    lastTime=time;lastTick=stamp;
    const driver=p.minibus&&p.car===8&&p.stolen;
    if(!driver&&p.minibus){delete p.minibus;release()}
    if(driver&&owned&&live.active&&time>=renew){
      renew=time+5000;
      live.dispatch('hold').then(r=>{
        if(!owned)return;
        if(r.until)hold=r.until;else renew=0;
      }).catch(()=>{});
    }
    if(driver&&owned&&time>=hold){
      delete p.minibus;owned=false;toast('Связь прервалась · рейс возобновлён');
    }
    const away=driver||(!pending&&live.shuttle)||peers.some(u=>u.car===8&&u.minibus&&!u.stale);
    if(away){
      if(aboard()){exit(true);toast('Рейс прерван · водитель вышел')}
      departed=true;visible=false;return;
    }
    const at=Shuttle.sample(time);
    const d=Math.hypot(at.x-p.x,at.z-p.z);
    // Never reinsert the scheduled car on top of a witness after a theft.
    if(d>176)departed=false;
    const was=visible;
    if(d<240&&!was&&d>=184)world.orderCar(8);
    visible=enabled&&!departed&&!p.inside&&(d<184||aboard())&&world.orderCar(8)&&world.ready(at.x,at.z);
    if(!visible&&!aboard())return;
    if(was&&Math.hypot(bus.x-at.x,bus.z-at.z)<4)bus.sweepFrom={x:bus.x,z:bus.z,a:bus.a};else delete bus.sweepFrom;
    Object.assign(bus,at);
    const r=motion.surface(bus);
    if(r)Object.assign(bus,{roadY:r.height,roadPitch:r.pitch,roadRoll:r.roll});
    if(aboard()){
      if(!world.ready(at.x,at.z))world.request(at.x,at.z);
      if(request&&bus.wait&&doorSpot(bus)){exit();toast('Остановка · '+bus.stop);return}
      const label=document.getElementById('bus-next');
      if(label){
        const note=bus.wait?'Стоянка · '+Math.ceil(bus.wait)+' с':request?'Выходим через '+bus.eta+' с':'Дальше · '+bus.eta+' с';
        if(label.firstChild.textContent!==note)label.firstChild.textContent=note;
        label.lastChild.textContent=bus.stop||bus.next;
      }
    }
  }
  const available=()=>visible&&bus.wait>.2&&free()&&law.canTake(bus,true);
  function prompt(){
    if(available())return ['bus','Маршрутка'];
  }
  function menu(){
    if(!aboard()&&!available())return toast('Подойди к двери на остановке');
    const info=bus.wait?bus.stop+' · стоянка ещё '+Math.ceil(bus.wait)+' с':'В пути';
    sheet('Кубачи — Махачкала',para(info)+para('Следующая остановка · <b>'+bus.next+'</b>')+
      (aboard()?b('busExit',bus.wait?'Выйти здесь':request?'Отменить выход':'Выйти на следующей','main'):
        b('busBoard','Сесть пассажиром','main'))+
      (bus.wait?para('За угон маршрутки полиция объявит розыск.')+b('busTake','Выгнать водителя и сесть за руль'):''),
      'bus','Сельская маршрутка');
  }
  async function act(id){
    if(id==='bus')return menu();
    if(pending)return;
    close();
    if(id==='busExit')return exit();
    if(id==='busBoard'){
      if(!available())return toast('Маршрутка уже отъехала');
      request=false;board(bus);return;
    }
    if(id!=='busTake')return;
    if(aboard()&&bus.wait)exit();
    if(!available())return toast('Дождись остановки у двери');
    if(live.active){
      pending=true;
      try{
        const answer=await live.dispatch('take');
        if(!answer.until)return toast('Место водителя занято или ты далеко от двери');
        hold=answer.until;renew=now()+5000;owned=true;
      }catch{return toast('Не удалось занять место водителя')}
      finally{pending=false}
    }
    if(!available()||!steal(bus)){release();return}
    p.minibus=true;p.kit=p.livery=0;visible=false;departed=true;
    trip.send();live.wake();
  }
  return {bus,aboard,tick,prompt,act,exit,get visible(){return visible}};
};
