// Trip members reserve a single vehicle. Its driver owns the physics tick.
// Passengers interpolate the same patrol poses rather than spawning another chase.
window.KubachiConvoy=function(trip,p,world,law,motion,ui){
  const {close,toast,b,list,row,para,sheet,place,scenario,steal,removeBait,arrest,blocked}=ui;
  const game=()=>trip.state?.chase;
  const member=(g=game())=>!!g?.members.includes(trip.state?.me);
  const leader=(g=game())=>!!g&&g.driver===trip.state?.me;
  const open=(g=game())=>g?.phase==='invite'||g?.phase==='live';
  const active=()=>game()?.phase==='live'&&member();
  const guest=()=>active()&&!leader();
  const send=(action,extra)=>trip.send({chase:{id:game()?.id,action,...extra}});
  const start=[59.596,-17.549,-2.5823];
  let current='',running=false,remote,deadline=0,lastResult='',driverId;
  const tracks=new Map();
  function panel(){
    const r=trip.state,g=game();
    if(!r)return ui.friends();
    if(!open())return sheet('Чужие ключи',para('Ты за рулём. Друзья садятся в ту же машину и могут один раз отвлечь патруль на три секунды. При задержании штраф платит водитель.')+
      para('Соберитесь у красной семёрки. Начать может любой участник поездки.')+
      row(b('convoyOpen','Собраться у машины','main'),b('close','Назад')));
    const names=g.members.map(id=>id===r.me?'ты':r.peers.find(u=>u.pid===id)?.name||'друг');
    const title=leader()?'Ты за рулём':'За рулём '+names[0];
    const text=document.createElement('span');text.textContent=title+(names.length>1?' · '+names.slice(1).join(', '):' · Ждём друзей');
    const waiting=g.phase==='invite';
    sheet('Чужие ключи',para(text.innerHTML)+(waiting?para('На сбор у машины есть 5 минут. Один из пассажиров может отвлечь патруль на 3 секунды. Штраф платит водитель.'):para('Продержитесь 12 секунд вне поля зрения патруля.'))+
      list(waiting&&!member()?b('convoyJoin','Сесть с друзьями','main'):'',
        waiting&&leader()&&r.mine?b('share','Пригласить в Telegram'):'',
        waiting&&leader()&&g.members.length>1?b('convoyGo','Угнать вместе','main'):'',
        guest()&&!g.decoy?b('convoyDecoy','Ложный след · 3 с','main'):'',
        member()?b('convoyLeave',leader()?'Отменить выезд':'Покинуть экипаж'):'',
        b('close','Назад')),'convoy');
  }
  function act(id){
    if(id==='convoy')return panel();
    if(!trip.state)return ui.friends();
    if((id==='convoyJoin'||id==='convoyOpen')&&blocked())return toast('Закончи задание или погоню и выйди на улицу');
    const action={convoyOpen:'open',convoyJoin:'join',convoyGo:'go',convoyDecoy:'decoy',convoyLeave:'leave'}[id];
    if(!action)return;
    close();send(action);
  }
  function reset(stay=false){
    if(!stay&&driverId&&p.ride===driverId){p.ride='';p.speed=p.lift=0;p.chopper=null;p.wanted=0}
    if(current)removeBait();
    driverId=remote=null;current='';running=false;tracks.clear();
  }
  function receive(r,prev){
    const g=r?.chase,old=prev?.chase;
    if(!g||!member(g)||!open(g)){
      const joined=!!current;
      const spectator=running&&r&&g?.id===current&&g.phase==='caught'&&g.driver!==r.me;
      const source=spectator&&r.peers.find(u=>u.pid===g.driver);
      reset(g?.phase==='escape'&&g.id===current&&g.members.includes(r.me));
      if(!joined||!r)return;
      if(open(g)&&!member(g)){toast('Ты покинул экипаж');return}
      if(g?.phase==='caught'&&source&&lastResult!==g.id){
        lastResult=g.id;
        arrest(g.stars,g.fine,{...source,x:g.x,z:g.z,a:g.a,car:g.car,paint:g.paint,inside:0,speed:0,ride:'',pid:undefined,stolen:true});
      }else if(g?.phase==='escape'&&!leader(g))toast('Ушли от полиции · экипаж в безопасности');
      else if(g?.phase==='cancel')toast('Совместная погоня завершена');
      return;
    }
    if(g.id!==current){
      reset();current=g.id;driverId=g.driver;
      if(g.phase==='invite'){
        scenario(true);
        if(leader()&&r.mine&&!r.peers.length)panel();
        if(!leader()){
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
      }else{
        removeBait();law.clear();p.car=-1;p.stolen=false;p.ride=g.driver;p.action='';p.speed=0;
        trip.send();toast('Вы в одной машине · отвлеки патруль в нужный момент');
      }
    }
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
    if(!bystander&&!guest()&&!p.ride){
      remote=null;tracks.clear();return;
    }
    const driver=peers.find(u=>u.pid===(bystander?game().driver:p.ride));
    if(guest()&&driver?.car>=0)deadline=performance.now()+4600;
    if(guest()&&performance.now()>deadline){send('leave');reset();return}
    const snapshot=driver?.patrol;
    remote=bystander?null:snapshot;
    if(!snapshot){tracks.clear();if(!bystander){p.chopper=null;p.wanted=0}return}
    const updated=new Set();
    for(const [i,x,z,a,speed,hit] of snapshot.units){
      const u=tracks.get(i)||{pid:'chase'+i,police:['officer','uaz','uaz','tank'][i],car:i?7:-1,inside:0,paint:0,look:2,x,z,a};
      const k=Math.hypot(x-u.x,z-u.z)>15?1:1-Math.exp(-dt*12);
      u.x+=(x-u.x)*k;u.z+=(z-u.z)*k;u.a+=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a))*k;
      u.speed=speed;u.hit=hit>=0?{age:hit,fall:true,side:1}:null;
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
    if(remote.arrest>0)return 'Задержание · '+Math.ceil(remote.arrest*100/2.6)+'%';
    if(remote.hidden>.75)return 'Скрыться · '+Math.ceil(12-remote.hidden)+' с';
    return remote.diversion?'Ложный след':'Общая погоня';
  }
  function prompt(){
    const g=game();
    if(g?.phase!=='invite')return;
    if(!member())return ['convoy','Погоня · принять'];
    if(leader())return g.members.length>1?['convoyGo','Угнать вместе · '+g.members.length]:['convoy',trip.state.mine?'Пригласить друзей':'Ждём друзей'];
    return ['convoy','В экипаже · '+g.members.length];
  }
  return {act,prompt,panel,active,open,leader,guest,member,receive,settle,sample,label,
    cars:()=>Array.from(tracks.values()),get remote(){return remote}};
};
