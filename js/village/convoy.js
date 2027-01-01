// The lead car runs one pursuit for its passengers and independently driven escorts.
// Passengers interpolate the same patrol poses rather than spawning another chase.
window.KubachiConvoy=function(trip,p,world,law,motion,ui){
  const {close,toast,b,list,row,para,sheet,place,scenario,steal,removeBait,arrest,blocked}=ui;
  const game=()=>trip.state?.chase;
  const member=(g=game())=>!!g?.members.includes(trip.state?.me);
  const leader=(g=game())=>!!g&&g.driver===trip.state?.me;
  const open=(g=game())=>g?.phase==='invite'||g?.phase==='live';
  const active=()=>game()?.phase==='live'&&member();
  const escort=()=>!!game()?.escorts?.includes(trip.state?.me)&&open();
  const guest=()=>active()&&!leader()&&!escort();
  const started=()=>!!(active()&&(leader()?p.patrol:remote)?.units?.length||active()&&firstContact);
  const mixed=()=>active()&&game().escorts?.length>0;
  const cooldown=()=>Math.max(0,Math.ceil(((game()?.decoyAt||0)+35000-(trip.state?.now||Date.now()))/1000));
  const decoyLabel=()=>!started()?'Ждём водителя':cooldown()?'Ложный след · '+cooldown()+' с':'Ложный след';
  const wait=()=>Math.max(0,Math.ceil(((game()?.calls?.[trip.state?.me]||0)+9000-(trip.state?.now||Date.now()))/1000));
  function cover(){
    if(!mixed()||guest())return;
    if(!started())return toast('Ждём старта погони');
    const s=leader()?p.patrol:remote;
    if(s?.target===trip.state.me)return toast('Патруль уже за тобой');
    if(wait())return toast('Сигнал через '+wait()+' с');
    if(!s?.units.some(u=>(u[0]===1||u[0]===2||u[0]===3)&&Math.hypot(u[1]-p.x,u[2]-p.z)<35))return toast('Подъедь к УАЗу ближе 35 м');
    send('cover');
  }
  const send=(action,extra)=>trip.send({chase:{id:game()?.id,action,...extra}});
  const start=[59.596,-17.549,-2.5823];
  let current='',running=false,remote,firstContact=false,deadline=0,lastResult='',driverId;
  const tracks=new Map();
  function ready(id){
    const r=trip.state,g=game();
    const u=id===r.me?p:r.peers.find(v=>v.pid===id);
    const own=g.escorts.includes(id);
    return !!u&&!u.ride&&!u.inside&&(id===r.me||r.now-u.at<6500)&&
      (own?u.car>=0&&!u.flight&&!u.hover:u.car===-1)&&
      Math.hypot(u.x-start[0],u.z-start[1])<(own?29:4.6);
  }
  const canStart=()=>game().members.length>1&&game().members.every(ready);
  function refresh(){
    const el=document.getElementById('crewSeats'),g=game();
    if(!el||el.dataset.trip!==g?.id)return;
    if(g.phase==='live'){
      const trigger=el.parentNode.querySelector('[data-go="convoyDecoy"]');
      if(trigger){
        trigger.disabled=!started()||!!cooldown();
        if(trigger.textContent!==decoyLabel())trigger.textContent=decoyLabel();
      }
      return;
    }
    if(g.phase!=='invite')return;
    for(const row of el.children){
      const status=row.lastChild,ok=ready(row.dataset.seat);
      const text=ok?'На месте':'Ждём у машины';
      if(status.textContent!==text)status.textContent=text;
    }
    const go=el.parentNode.querySelector('[data-go="convoyGo"]');
    if(go)go.disabled=!canStart();
    const back=el.parentNode.querySelector('[data-go="convoyBack"]');
    if(back)back.hidden=ready(trip.state.me);
  }
  function panel(){
    const r=trip.state,g=game();
    if(!r)return ui.friends();
    if(!open())return sheet('Угон с друзьями',para('2–4 игрока · красная семёрка у базара')+
      para('1. Ты за рулём. Нажми «К машине», чтобы всем пришло приглашение в игре.')+
      para('2. Друг выбирает место пассажира или прикрытие на своей машине. К месту встречи вы попадёте автоматически.')+
      para('3. Нажми «Угнать вместе». Две минуты объезжайте посты. Сорвите погоню и спрячьтесь до конца поиска.')+
      row(b('convoyOpen','К машине','main'),b('close','Назад')),'convoy');
    const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const waiting=g.phase==='invite';
    const role=id=>id===g.driver?'Водитель':g.escorts.includes(id)?'Прикрытие':'Пассажир';
    const seats=g.members.map(id=>{
      const mate=r.peers.find(u=>u.pid===id);
      const name=id===r.me?'Ты':escape(mate?.heroName||mate?.name||'Друг');
      return '<p data-seat="'+id+'">'+name+' · '+role(id)+' <b>'+(waiting?'':mate?.disabled?'Заглох':'')+'</b></p>';
    }).join('');
    const message=waiting?(!member()?'Выбери роль. Пассажир раз в 35 секунд сбивает патруль со следа на 3 секунды. Прикрытие отвлекает УАЗ на себя.':
      leader()?(g.members.length>1?'Дождись всех у машины и нажми «Угнать вместе».':'Позови друга. Он увидит «Угон вместе» в меню «Вместе».'):
      'Ты в экипаже. Водитель даст старт, когда все будут на месте.'):
      (guest()?'Нажми «Ложный след», когда патруль почти догнал водителя. Экипаж может повторить приём через 35 секунд.':
        mixed()?'Подрежь УАЗ или нажми «На меня» ближе 35 м от него. Не дай задержать напарника.':'Сверни за дома и продержись до конца отсчёта без свидетелей.');
    sheet(waiting?'Сбор у семёрки':'Погоня продолжается',
      '<div id="crewSeats" data-trip="'+g.id+'">'+seats+'</div>'+para(message)+
      list(waiting&&!member()?b('convoyJoin','Пассажир · ложный след','main'):'',
        waiting&&!member()?b('convoyOwn','Прикрыть на своей · '+ui.model()):'',
        waiting&&member()?b('convoyBack','Вернуться к машине'):'',
        waiting?b('share','Позвать друзей',g.members.length===1?'main':''):'',
        waiting&&leader()&&g.members.length>1?b('convoyGo','Угнать вместе','main',!canStart()):'',
        guest()?b('convoyDecoy',decoyLabel(),'main',!started()||!!cooldown()):'',
        !waiting?b('close','К погоне','main'):'',
        member()?b('convoyLeave',leader()?'Прекратить выезд':'Покинуть экипаж'):'',
        waiting?b('close','К машине'):''
      ),'convoy');
    refresh();
  }
  function act(id){
    if(id==='convoy')return panel();
    if(id==='convoyDecoy'&&cooldown())return toast(decoyLabel());
    if(id==='convoyDecoy'&&!started())return toast('Ждём старта погони');
    if(!trip.state)return ui.friends();
    if(id==='convoyBack'&&member()&&game().phase==='invite'){
      current='';receive(trip.state);close();trip.send();return;
    }
    if(id==='convoyGo'&&(!leader()||!canStart()))return panel();
    if(id==='convoyOwn'&&!ui.available())return toast('Сначала почини свою машину в гараже');
    if((id==='convoyJoin'||id==='convoyOwn'||id==='convoyOpen')&&blocked())return toast('Закончи задание или погоню и выйди на улицу');
    const action={convoyOpen:'open',convoyJoin:'join',convoyOwn:'join',convoyGo:'go',convoyDecoy:'decoy',convoyLeave:'leave'}[id];
    if(!action)return;
    close();send(action,id==='convoyOwn'?{own:true}:{});
  }
  function reset(stay=false){
    firstContact=false;
    if(!stay&&driverId&&p.ride===driverId){p.ride='';p.rideConfirmed=false;p.rideVehicle=null;p.speed=p.lift=0;p.chopper=null;p.wanted=0}
    if(current){removeBait();p.wanted=0;p.chopper=null}
    driverId=remote=null;current='';running=false;tracks.clear();
  }
  function receive(r,prev){
    const g=r?.chase,old=prev?.chase;
    if(g?.phase==='invite'&&g.id!==old?.id&&!member(g))toast('Тебя зовут на угон · Вместе → Угон вместе',4800);
    if(!g||!member(g)||!open(g)){
      const joined=!!current;
      const victim=g?.target||g?.driver;
      const spectator=running&&r&&g?.id===current&&g.phase==='caught'&&victim!==r.me;
      const source=spectator&&r.peers.find(u=>u.pid===victim);
      const ownArrest=running&&g?.phase==='caught'&&victim===r?.me&&victim!==g.driver;
      reset(g?.phase==='escape'&&g.id===current&&g.members.includes(r.me));
      if(!joined||!r)return;
      if(open(g)&&!member(g)){toast('Ты покинул экипаж');return}
      if(ownArrest){lastResult=g.id;ui.caught(g.stars);return}
      if(g?.phase==='caught'&&source&&lastResult!==g.id&&victim===g.driver&&!old?.escorts?.includes(r.me)){
        lastResult=g.id;
        arrest(g.stars,g.fine,{...source,x:g.x,z:g.z,a:g.a,car:g.car,paint:g.paint,inside:0,speed:0,ride:'',pid:undefined,stolen:true,stopTakes:g.stopTakes});
      }else if(spectator)toast('Погоня окончена · под стражей — '+(source?.heroName||source?.name||'напарник'));
      else if(g?.phase==='escape'&&!leader(g))toast('Ушли от полиции · экипаж в безопасности');
      else if(g?.phase==='cancel')toast('Совместная погоня завершена');
      return;
    }
    if(g.id!==current){
      reset();current=g.id;driverId=g.driver;
      if(g.phase==='invite'){
        scenario(true);
        if(leader())panel();
        if(escort()){
          removeBait();
          ui.park(g.escorts.indexOf(r.me));
          toast('Машина прикрытия · жди сигнала к старту');
        }else if(!leader()){
          const [x,z,a]=start,k=g.members.indexOf(r.me);
          const side=k===3?1.84:-1.84,back=k===1?0:-1.4;
          place(x-Math.sin(a)*side+back*Math.cos(a),z+Math.cos(a)*side+back*Math.sin(a),a+(side<0?1:-1)*Math.PI/2);
          toast('Ждём водителя · ты сможешь дать ложный след');
        }
      }
    }
    if(g.phase==='invite'){
      if(g.members.length>1&&leader()&&old?.members.length!==g.members.length)toast('В экипаже · '+g.members.length+'/4');
      if(g.id!==old?.id||!old?.members.includes(r.me))trip.send();
      return;
    }
    if(!running){
      running=true;close();deadline=performance.now()+4600;
      if(leader()){
        // A reloaded tab cannot safely resume an old simulation.
        if(old?.id!==g.id||!steal(true)){send('cancel');return}
      }else if(escort()){
        if(p.car<0){send('leave');return}
        law.clear();trip.send();toast('Ждём водителя у машины');
      }else{
        removeBait();law.clear();p.car=-1;p.stolen=false;p.ride=g.driver;p.rideVehicle=null;p.rideConfirmed=false;p.action='';p.speed=0;
        trip.send();toast('Ждём водителя');
      }
    }
    if(leader()&&g.offence&&g.offence!==old?.offence)law.raise('Нарушение напарника');
    if(g.decoy&&g.decoyAt!==old?.decoyAt){
      if(leader())law.distract();
      else toast('Ложный след · патруль отвлечён на 3 секунды');
    }
  }
  function settle(phase,extra){
    if(active()&&leader()&&lastResult!==current){
      lastResult=current;send(phase,extra);
    }
  }
  function sample(dt,peers){
    p.convoyHeli=null;
    if(active()&&leader()&&p.patrol?.units?.length)firstContact=true;
    const bystander=!p.ride&&!member()&&game()?.phase==='live';
    if(!bystander&&!guest()&&!escort()&&!p.ride){
      remote=null;tracks.clear();return;
    }
    const driver=peers.find(u=>u.pid===(bystander||escort()?game().driver:p.ride));
    if(guest()&&!driver?.stale&&driver?.car>=0)deadline=performance.now()+4600;
    if(guest()&&performance.now()>deadline){send('leave');reset();return}
    const snapshot=driver?.patrol;
    if(escort()&&snapshot?.target&&snapshot.target!==remote?.target&&remote?.target)
      toast(snapshot.target===trip.state.me?'Прикрытие сработало · УАЗ за тобой':'Друг увёл патруль');
    remote=bystander?null:snapshot;
    if(!snapshot){tracks.clear();if(!bystander){p.chopper=null;p.wanted=0}return}
    if(active()&&!firstContact&&snapshot.units.length){
      firstContact=true;
      toast(escort()?'Старт · подрежь УАЗ или нажми «На меня»':'Старт · отвлеки патруль кнопкой «Ложный след»');
    }
    const updated=new Set();
    function replica(u,x,z,a){
      const jump=Math.hypot(x-u.x,z-u.z)>8;
      const k=jump?1:1-Math.exp(-dt*12);
      u.sweepFrom=jump?{x,z,a}:{x:u.x,z:u.z,a:u.a};
      u.x+=(x-u.x)*k;u.z+=(z-u.z)*k;u.a+=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a))*k;
      u.remote=true;u.sway=u.spin=0;u.sampleAge=driver.sampleAge||0;
      u.patrolBody=!p.ride&&!driver.stale&&(u.car<0||world.orderCar?.(u.car)!==false);
    }
    for(const [i,x,z,a,speed,hit] of snapshot.units){
      const u=tracks.get(i)||{pid:'chase'+i,police:['officer','uaz','uaz','uaz'][i],car:i?7:-1,inside:0,paint:0,look:2,x,z,a};
      replica(u,x,z,a);
      u.speed=speed;u.travelSpeed=Math.abs(speed);u.door=i===2?snapshot.door||0:0;
      u.hit=hit>=0?{age:hit,fall:true,side:1}:null;
      updated.add(i);tracks.set(i,u);
    }
    if(snapshot.officer){
      const [x,z,a,speed,exit,throwing,signal,hit]=snapshot.officer;
      const o=tracks.get(4)||{x,z,a,car:-1,look:2,inside:0,pid:'post-peer',police:'officer'};
      replica(o,x,z,a);
      Object.assign(o,{speed,exit,throwing,signal,hit:hit>=0?{age:hit,fall:true,side:1}:null});
      tracks.set(4,o);updated.add(4);
    }
    for(const i of tracks.keys())if(!updated.has(i))tracks.delete(i);
    if(bystander){
      if(snapshot.heli){
        const [x,y,z,a,tx,ty,tz]=snapshot.heli;
        p.convoyHeli={x,y,z,a,tx,ty,tz};
      }
      return;
    }
    p.wanted=snapshot.level;
    if(snapshot.heli){
      const [x,y,z,a,tx,ty,tz]=snapshot.heli;p.chopper={x,y,z,a,tx,ty,tz};
    }else p.chopper=null;
  }
  function label(){
    if(!remote)return 'Ждём водителя';
    if(remote.arrest>0)return (mixed()&&remote.target!==trip.state.me?'Ловят друга · ':'Задержание · ')+Math.ceil(remote.arrest*100/2.6)+'%';
    const status=window.KubachiPursuitLabel(remote);if(status)return status;
    return remote.diversion?'Ложный след':mixed()?(remote.target===trip.state.me?'Патруль за тобой':'Прикрой друга'):'Общая погоня';
  }
  function prompt(){
    const g=game();
    if(g?.phase!=='invite')return;
    if(!member())return ['convoy','Угон · выбрать роль'];
    if(!ready(trip.state.me))return ['convoyBack','К машине'];
    if(leader())return canStart()?['convoyGo','Угнать вместе · '+g.members.length]:['convoy',trip.state.mine?'Пригласить друзей':'Ждём друзей'];
    return ['convoy','В экипаже · '+g.members.length];
  }
  return {act,prompt,panel,refresh,active,started,cooldown,decoyLabel,open,leader,guest,escort,cover,wait,mixed,member,receive,settle,sample,label,
    cars:()=>Array.from(tracks.values()),get remote(){return remote}};
};
