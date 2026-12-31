// The timetable is a shared world object, never a member of local traffic.
window.KubachiShuttle=({p,world,live,motion,pedestrians,law,trip,toast,sheet,para,b,close,board,drop,steal,doorSpot,free})=>{
  const bus={pid:'@bus',minibus:true,car:8,paint:0,look:3,hero:1,inside:0,kind:'bus',sway:0,spin:0,vy:0};
  const now=()=>live.active?live.clock():Date.now();
  const aboard=()=>p.ride===bus.pid;
  let visible=false,request=false,pending=false,hold=0,renew=0,owned=false,departed=false;
  let lastTime=0,lastTick=0;
  function release(){
    if(owned&&live.active)live.dispatch('release').catch(()=>{});
    owned=false;hold=renew=0;
  }
  // A requested stop is not permission to drop a passenger at an
  // intersection. Only an explicit second action here opens the doors.
  let still=0,roadExit=0,retry=0;
  const stopped=()=>still>=.32;
  function unload(force=false){
    const spot=doorSpot(bus);
    if(!spot&&!force)return false;
    request=false;roadExit=retry=0;
    brake=max(brake,1.35);
    drop(spot||p.rideOrigin);
    return true;
  }
  function exit(force=false){
    if(!aboard())return;
    if(force)return unload(true);
    if(!bus.wait&&!stopped()&&!still&&!(notice>.45&&pace<.7)){
      request=!request;
      return toast(request?'Выйдешь на остановке «'+bus.next+'»':'Едем дальше');
    }
    if((bus.wait||stopped())&&unload())return;
    // Come to a full standstill and check both kerbs again if a door
    // is temporarily obstructed. Never leave anyone inside another body.
    roadExit=3.5;retry=.15;brake=max(brake,.6);
    toast(still||bus.wait?'У двери тесно · ищем место для выхода':'Останавливаемся для выхода');
  }
  // Keep a cursor on the measured route. Traffic can slow or stop the
  // vehicle, but the next frame must never put it ahead of the collision.
  const {hypot,abs,sin,cos,min,max,sqrt}=Math;
  const clamp=(n,a,b)=>min(b,max(a,n));
  const [,length,width,height]=world.atlas.garage[8].map(n=>n/1000);
  let cursor=0,pace=0,notice=0,horn=0,brake=0;
  // The slope of the reported delay distinguishes a stopped bus from
  // one travelling normally but late. Extrapolate only between fresh packets.
  let reported=0,reportedAt=0,lagRate=0;
  function estimateLag(lag,time,reset){
    if(reset||!lag){
      reported=lag;reportedAt=time;lagRate=0;
    }else if(lag!==reported){
      const span=(time-reportedAt)*.001;
      lagRate=span>.01&&span<.9?clamp((lag-reported)/span,-.14,1):0;
      reported=lag;reportedAt=time;
    }
    const age=clamp((time-reportedAt)*.001,0,1);
    if(age>.52)lagRate=0;
    return lag+age*lagRate;
  }
  // Cache one forward sweep per frame for all nearby bodies. A pedestrian
  // round the bend may be several lane widths off the current tangent.
  let path,blocking,signal=0;
  bus.waitingFor=q=>blocking===q&&notice>.35&&pace<.65;
  // The passing driver already checks traffic and the ground. Keep
  // pedestrians and other players out of its short reversing corridor.
  let onFoot=[],visitors=[];
  bus.rearClear=c=>{
    const a=cos(c.a),b=sin(c.a);
    const near=q=>{
      if(!q||q===c||q.ride||q.inside||q.stale||q.away)return false;
      const x=q.x-c.x,z=q.z-c.z,d=x*a+z*b;
      return d<0&&d>-8&&abs(z*a-x*b)<(q.car>=0?3.5:2.36);
    };
    return !near(p)&&!near(p.park)&&!onFoot.some(near)&&!visitors.some(near)&&!p.cattle?.some(near);
  };
  function ahead(preview=0){
    if(path&&path.at(-1)?.d>=preview)return path;
    path=[];
    let last=bus,d=0;
    const horizon=min(42,max(9,preview,pace*.55+pace*pace/8.3+7));
    for(let t=0;t<5500&&d<horizon;){
      const q=Shuttle.sample(cursor+t);
      d+=hypot(q.x-last.x,q.z-last.z);
      path.push({x:q.x,z:q.z,u:cos(q.a),v:sin(q.a),a:q.a,d});
      if(q.wait)break;
      t+=min(380,1400/max(1,q.speed));last=q;
    }
    return path;
  }
  // A patrol approaching on a bend needs the road under its own
  // wheels, rather than a straight line between the two bumpers.
  bus.approach=c=>{
    const route=ahead(40);
    let closest=3.7,index=-1;
    for(let i=1;i<route.length;i++){
      const s=route[i],d=hypot(s.x-c.x,s.z-c.z);
      if(d<closest&&cos(s.a-c.a)<-.73){closest=d;index=i}
    }
    if(index<0)return;
    const points=[];
    for(let i=index;i>=0;i--){
      const s=route[i],last=points.at(-1);
      if(!last||hypot(last[0]-s.x,last[1]-s.z)>1)points.push([s.x,s.z]);
    }
    points.push([bus.x-9*cos(bus.a),bus.z-9*sin(bus.a)]);
    return points;
  };
  function curveLimit(q,l,w,spec){
    const speed=q.hit||!Number.isFinite(q.speed)?0:q.speed;
    for(const s of ahead()){
      const dx=q.x-s.x,dz=q.z-s.z,f=dx*s.u+dz*s.v;
      if(f>l+w+length*.5+1.6||f<-1)continue;
      const a=Number.isFinite(q.a)?q.a-s.a:0,b=sin(a),c=cos(a);
      const gap=s.d+f-length*.5-l*abs(c)-w*abs(b);
      if(gap<-.8&&!(spec&&s===path[0]&&f>length*.45))continue;
      const side=dz*s.u-dx*s.v,margin=width*.5+l*abs(b)+w*abs(c)+(spec&&c<-.75?-.13:.16);
      const predicted=side+speed*b*clamp(gap/max(.5,pace-speed*c),0,1.1);
      if(abs(predicted)>margin&&abs(side)>margin)continue;
      if(abs(predicted)>margin+.6&&abs(speed*b)>1&&gap>2)continue;
      if(spec&&q.lane&&c<-.56&&gap<6.4&&(q.back||pace<.7))return 0;
      const closing=spec&&q.lane&&c<-.6?clamp(-speed*c*.92,0,4.5):0;
      const room=max(0,gap-(spec?1.46:1.05)-closing),lead=spec?max(0,speed*c):0;
      return min(lead+room*1.94,sqrt(lead*lead+8.5*room));
    }
  }
  function clearance(q,animal=false){
    if(!q||q===bus||q.stale||q.ride||q.riding||q.busSeat||q.inside||q.climb||q.sitting||q.away||q.hover)return;
    const x=q.x-bus.x,z=q.z-bus.z;
    if(!Number.isFinite(x+z)||x*x+z*z>1600)return;
    const spec=!animal&&q.car>=0?world.atlas.garage[q.car]:null;
    const y=world.ground(q.x,q.z);
    if(y==null||(q.footY??q.airY??(y+(q.lift||0)))>y+height-.12)return;
    const l=spec?spec[1]/2000:animal?1.13:.23,w=spec?spec[2]/2000:animal?.51:.23;
    return curveLimit(q,l,w,spec);
  }
  function advance(dt,time,others,traffic,people,lag){
    const start=Shuttle.sample(cursor),clockStep=min(.09,max(0,(time-lastTime)*.001));
    const h=dt?clockStep:0,behind=max(0,(time-cursor)*.001-h);
    path=null;
    let safe=Infinity,obstacle;
    function consider(q,animal){
      const limit=clearance(q,animal);
      if(limit<safe){safe=limit;obstacle=q}
    }
    if(!aboard()&&!p.ride)consider(p);
    if(p.car<0)consider(p.park);
    for(const q of others){
      consider(q);
      if(q.car<0)consider(q.park);
    }
    for(const q of traffic)consider(q);
    for(const q of people)if(q.car<0&&!q.peer)consider(q);
    for(const q of p.cattle||[])consider(q,true);
    notice=!start.wait&&(safe<pace+.2||safe<start.speed)?notice+h:0;
    blocking=notice?obstacle:null;
    horn=max(0,horn-h);signal=max(0,signal-h);brake=max(0,brake-h);
    if(roadExit>0)brake=max(brake,.3);
    if(notice>.34&&safe<1.1){
      if(!horn&&(pace>1.7||notice>1.3)){
        window.EngineSound?.horn?.(bus,hypot(bus.x-p.x,bus.z-p.z));horn=7;
        motion.honk?.(bus,people);
      }
      // Only local pedestrians can decide to yield. Use the actual
      // bend at their feet, not the current heading of the shuttle.
      if(!signal&&notice>.65&&pace<2.6&&blocking?.car<0&&people.includes(blocking)&&pedestrians){
        signal=.42;
        pedestrians.yieldToBus(blocking,bus,ahead(),[...others,...traffic,...people,p,p.park,...(p.cattle||[])],
          (x,z)=>curveLimit({x,z,speed:0},.39,.39,null)==null);
      }
    }
    // Nearby players report only a delay, never coordinates or a new route.
    // Catch up on clear road gradually, and keep a real dwell at each stop.
    const behindOther=lag-behind;
    const cruise=1+min(.14,behind*.24)+(lag>0?clamp(-behindOther*.55,0,.1):0);
    // The world echoes the largest delay, which may be our own. Never
    // let a report at/behind our phase keep the bus stopped after release.
    const follow=clamp((behindOther-.01)/.058,0,1);
    let rate=lag>0?clamp(cruise+(1-lagRate-cruise)*follow-behindOther*2.1,0,cruise):cruise;
    if(!start.wait){
      const target=start.speed*rate;
      const goal=brake>0?0:notice>.23?min(target,safe):target;
      const next=clamp(goal,max(0,pace-7.5*h),pace+2.65*h);
      rate=start.speed>.025?min(cruise,next/start.speed):brake||safe<.1?0:rate;
    }else rate=lag>0?clamp(1-behindOther*2.1,.76,1.31):1+min(.31,behind*.58);
    const previous=cursor;
    cursor=min(time,cursor+h*rate*1000);
    const route=Shuttle.sample(cursor);
    pace=route.speed*rate;
    const old=bus.sweepFrom={x:bus.x,z:bus.z,a:bus.a,y:bus.roadY};
    // Ease out a real impact displacement behind the wheel. A clamped
    // correction stops even a pinned bus from phasing through an obstacle.
    const error=hypot(old.x-start.x,old.z-start.z);
    const k=min(1,h*1.35/max(.001,error));
    if(error>.01){
      route.x+=(old.x-start.x)*(1-k);route.z+=(old.z-start.z)*(1-k);
    }
    if(error>1.6||!world.pass(bus,route.x,route.z)){
      cursor=previous;pace=0;
      if(error>1.6&&world.pass(bus,old.x+(start.x-old.x)*k,old.z+(start.z-old.z)*k))
        return {...start,x:old.x+(start.x-old.x)*k,z:old.z+(start.z-old.z)*k,a:old.a,speed:0};
      return {...start,x:old.x,z:old.z,a:old.a,speed:0};
    }
    route.speed=pace;
    return route;
  }
  bus.contact=(force,person,driver)=>{
    brake=max(brake,person?3.6:clamp(.58+force*.1,.6,2.5));
    pace=0;bus.speed=0;
    const distance=hypot(p.x-bus.x,p.z-bus.z);
    if(!driver&&distance<24&&(person||force>2.4))window.EngineSound?.impact?.(person?'person':'car',min(force,11)/(1+distance*.09));
  };
  function tick(dt,enabled,peers,traffic=[],people=[]){
    const stamp=performance.now(),delta=stamp-lastTick,expected=lastTime+delta;
    let time=now();
    if((visible||aboard())&&Math.abs(time-expected)<1800){
      time=expected+Math.max(-delta*.08,Math.min(delta*.08,time-expected));
    }
    lastTick=stamp;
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
      departed=true;visible=false;blocking=null;return;
    }
    const others=live.active?peers.concat(live.nearby()):peers;
    let lag=(live.busLag||0)*.001;
    for(const u of others)if(!u.stale&&!u.busSeat&&u.district?.busLag>0&&hypot(u.x-p.x,u.z-p.z)<143)
      lag=max(lag,u.district.busLag*.001);
    onFoot=people;visitors=others;
    const continuing=visible||aboard();
    lag=estimateLag(lag,time,!continuing);
    if(!continuing)cursor=time-lag*1000;
    const at=Shuttle.sample(cursor);
    const d=hypot(at.x-p.x,at.z-p.z);
    // Never reinsert the scheduled car on top of a witness after a theft.
    if(d>176)departed=false;
    const was=visible;
    if(d<240&&!was&&d>=184)world.orderCar(8);
    visible=enabled&&!departed&&!p.inside&&(d<184||aboard())&&world.orderCar(8)&&world.ready(at.x,at.z);
    if(!visible&&!aboard()){lastTime=time;return}
    if(was||aboard()){
      Object.assign(bus,advance(dt,time,others,traffic,people,lag));
    }else{
      delete bus.sweepFrom;
      path=null;blocking=null;notice=signal=horn=brake=still=0;pace=at.speed;
      Object.assign(bus,at,{spin:0,sway:0});
    }
    lastTime=time;
    bus.lag=Math.round(max(0,time-cursor));
    const r=motion.surface(bus);
    if(r)Object.assign(bus,{roadY:r.height,roadPitch:r.pitch,roadRoll:r.roll});
    const from=bus.sweepFrom;
    still=from&&bus.speed<.11&&hypot(bus.x-from.x,bus.z-from.z)<=dt*.13?still+dt:0;
    if(aboard()){
      if(!world.ready(bus.x,bus.z))world.request(bus.x,bus.z);
      retry=max(0,retry-dt);
      if((request&&bus.wait||roadExit&&(bus.wait||stopped()))&&!retry){
        if(unload()){toast(bus.stop?'Остановка · '+bus.stop:'Вышли из маршрутки');return}
        retry=.2;
      }
      if(roadExit>0&&(roadExit-=dt)<=0){
        roadExit=0;toast('Выход перекрыт · попробуй ещё раз или дождись остановки');
      }
      const label=document.getElementById('bus-next');
      if(label){
        const note=roadExit?'Проверяем выход':bus.wait?'Стоянка · '+Math.ceil(bus.wait)+' с':stopped()?'Стоим · можно выйти':request?'Выходим через '+bus.eta+' с':'Дальше · '+bus.eta+' с';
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
    const info=bus.wait?bus.stop+' · стоянка ещё '+Math.ceil(bus.wait)+' с':stopped()?'Временно стоим · можно выйти':'В пути';
    sheet('Кубачи — Махачкала',para(info)+para('Следующая остановка · <b>'+bus.next+'</b>')+
      (aboard()?b('busExit',bus.wait||stopped()?'Выйти здесь':request?'Отменить выход':'Выйти на следующей','main'):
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
      request=false;roadExit=retry=0;board(bus);return;
    }
    if(id!=='busTake')return;
    if(aboard()&&bus.wait&&!unload())return toast('Сначала освободи выход из маршрутки');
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
