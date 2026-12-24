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
  const mixed=()=>active()&&game().escorts?.length>0;
  const wait=()=>Math.max(0,Math.ceil(((game()?.calls?.[trip.state?.me]||0)+9000-(trip.state?.now||Date.now()))/1000));
  function cover(){
    if(!mixed()||guest())return;
    const s=leader()?p.patrol:remote;
    if(s?.target===trip.state.me)return toast('Патруль уже за тобой');
    if(wait())return toast('Сигнал через '+wait()+' с');
    if(!s?.units.some(u=>(u[0]===1||u[0]===2)&&Math.hypot(u[1]-p.x,u[2]-p.z)<35))return toast('Подъедь к УАЗу ближе 35 м');
    send('cover');
  }
  const send=(action,extra)=>trip.send({chase:{id:game()?.id,action,...extra}});
  const start=[59.596,-17.549,-2.5823];
  let current='',running=false,remote,deadline=0,lastResult='',driverId;
  const tracks=new Map();
  function panel(){
    const r=trip.state,g=game();
    if(!r)return ui.friends();
    if(!open())return sheet('Чужие ключи',para('Угони семёрку. Друзья могут сесть рядом или прикрывать на своих машинах. Если едете колонной, за вами сразу выезжает УАЗ.')+
      para('Соберитесь у красной семёрки. Начать может любой участник поездки.')+
      row(b('convoyOpen','Собраться у машины','main'),b('close','Назад')));
    const names=g.members.map(id=>id===r.me?'ты':r.peers.find(u=>u.pid===id)?.name||'друг');
    const title=leader()?'Ты за рулём':'За рулём '+names[0];
    const text=document.createElement('span');text.textContent=title+(names.length>1?' · '+names.slice(1).join(', '):' · Ждём друзей');
    const waiting=g.phase==='invite';
    sheet('Чужие ключи',para(text.innerHTML)+(waiting?para('Сбор · 5 минут. На своей машине подрежь УАЗ или нажми «На меня» в радиусе 35 м, пока друга не задержали. Пассажир может дать ложный след.'):para('Продержитесь 12 секунд вне поля зрения патруля.'))+
      list(waiting&&!member()?b('convoyOwn','Прикрыть на своей · '+ui.model(),'main'):'',
        waiting&&!member()?b('convoyJoin','Сесть с друзьями'):'',
        waiting&&leader()&&r.mine?b('share','Пригласить в Telegram'):'',
        waiting&&leader()&&g.members.length>1?b('convoyGo','Угнать вместе','main'):'',
        guest()&&!g.decoy?b('convoyDecoy','Ложный след · 3 с','main'):'',
        member()?b('convoyLeave',leader()?'Отменить выезд':'Покинуть экипаж'):'',
        b('close','Назад')),'convoy');
  }
  function act(id){
    if(id==='convoy')return panel();
    if(!trip.state)return ui.friends();
    if(id==='convoyOwn'&&!ui.available())return toast('Сначала почини свою машину в гараже');
    if((id==='convoyJoin'||id==='convoyOwn'||id==='convoyOpen')&&blocked())return toast('Закончи задание или погоню и выйди на улицу');
    const action={convoyOpen:'open',convoyJoin:'join',convoyOwn:'join',convoyGo:'go',convoyDecoy:'decoy',convoyLeave:'leave'}[id];
    if(!action)return;
    close();send(action,id==='convoyOwn'?{own:true}:{});
  }
  function reset(stay=false){
    if(!stay&&driverId&&p.ride===driverId){p.ride='';p.speed=p.lift=0;p.chopper=null;p.wanted=0}
    if(current){removeBait();p.wanted=0;p.chopper=null}
    driverId=remote=null;current='';running=false;tracks.clear();
  }
  function receive(r,prev){
    const g=r?.chase,old=prev?.chase;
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
        arrest(g.stars,g.fine,{...source,x:g.x,z:g.z,a:g.a,car:g.car,paint:g.paint,inside:0,speed:0,ride:'',pid:undefined,stolen:true});
      }else if(spectator)toast('Погоня окончена · задержали '+(source?.name||'друга'));
      else if(g?.phase==='escape'&&!leader(g))toast('Ушли от полиции · экипаж в безопасности');
      else if(g?.phase==='cancel')toast('Совместная погоня завершена');
      return;
    }
    if(g.id!==current){
      reset();current=g.id;driverId=g.driver;
      if(g.phase==='invite'){
        scenario(true);
        if(leader()&&r.mine&&!r.peers.length)panel();
        if(escort()){
          removeBait();
          ui.park(g.escorts.indexOf(r.me));
          toast('Машина прикрытия · жди сигнала к старту');
        }else if(!leader()){
          const [x,z,a]=start,k=g.members.indexOf(r.me);
          const side=k===3?1.84:-1.84,back=k===1?0:-1.4;
          place(x-Math.sin(a)*side+back*Math.cos(a),z+Math.cos(a)*side+back*Math.sin(a),a+(side<0?1:-1)*Math.PI/2);
          toast('Ждём водителя · у тебя один ложный след');
        }
      }
    }
    if(g.phase==='invite'){
      if(g.members.length>1&&leader())toast('Экипаж готов · '+g.members.length+'/4');
      return;
    }
    if(!running){
      running=true;close();deadline=performance.now()+4600;
      if(leader()){
        // A reloaded tab cannot safely resume an old simulation.
        if(old?.id!==g.id||!steal(true)){send('cancel');return}
      }else if(escort()){
        if(p.car<0){send('leave');return}
        law.clear();trip.send();toast('Подрежь УАЗ или подай сигнал «На меня»');
      }else{
        removeBait();law.clear();p.car=-1;p.stolen=false;p.ride=g.driver;p.action='';p.speed=0;
        trip.send();toast('Вы в одной машине · отвлеки патруль в нужный момент');
      }
    }
    if(leader()&&g.offence&&g.offence!==old?.offence)law.raise('Нарушение напарника');
    if(g.decoy&&!old?.decoy){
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
    const bystander=!p.ride&&!member()&&game()?.phase==='live';
    if(!bystander&&!guest()&&!escort()&&!p.ride){
      remote=null;tracks.clear();return;
    }
    const driver=peers.find(u=>u.pid===(bystander||escort()?game().driver:p.ride));
    if(guest()&&driver?.car>=0)deadline=performance.now()+4600;
    if(guest()&&performance.now()>deadline){send('leave');reset();return}
    const snapshot=driver?.patrol;
    if(escort()&&snapshot?.target&&snapshot.target!==remote?.target&&remote?.target)
      toast(snapshot.target===trip.state.me?'Прикрытие сработало · УАЗ за тобой':'Друг увёл патруль');
    remote=bystander?null:snapshot;
    if(!snapshot){tracks.clear();if(!bystander){p.chopper=null;p.wanted=0}return}
    const updated=new Set();
    for(const [i,x,z,a,speed,hit] of snapshot.units){
      const u=tracks.get(i)||{pid:'chase'+i,police:['officer','uaz','uaz','tank'][i],car:i?7:-1,inside:0,paint:0,look:2,x,z,a};
      const k=Math.hypot(x-u.x,z-u.z)>15?1:1-Math.exp(-dt*12);
      u.x+=(x-u.x)*k;u.z+=(z-u.z)*k;u.a+=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a))*k;
      u.speed=speed;
      if(escort()&&i&&dt>0){u.sway=u.spin=0;motion.impact(p,u)}
      u.hit=hit>=0?{age:hit,fall:true,side:1}:null;
      updated.add(i);tracks.set(i,u);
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
    if(remote.hidden>.75)return 'Скрыться · '+Math.ceil(12-remote.hidden)+' с';
    return remote.diversion?'Ложный след':mixed()?(remote.target===trip.state.me?'Патруль за тобой':'Прикрой друга'):'Общая погоня';
  }
  function prompt(){
    const g=game();
    if(g?.phase!=='invite')return;
    if(!member())return ['convoy','Погоня · принять'];
    if(leader())return g.members.length>1?['convoyGo','Угнать вместе · '+g.members.length]:['convoy',trip.state.mine?'Пригласить друзей':'Ждём друзей'];
    return ['convoy','В экипаже · '+g.members.length];
  }
  return {act,prompt,panel,active,open,leader,guest,escort,cover,wait,mixed,member,receive,settle,sample,label,
    cars:()=>Array.from(tracks.values()),get remote(){return remote}};
};
