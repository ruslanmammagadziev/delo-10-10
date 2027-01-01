// One mounted driving HUD per round. Never replace a captured steering button
// when the other player's position, the timer or a checkpoint changes.
window.KubachiDuel=function(T,world,p,cam,trip,motion,ui){
  const {b,list,row,para,sheet,html,toast,close,place,hold,round,play}=ui;
  const $=id=>document.getElementById(id);
  const games=KubachiRounds(T,world,p,cam,trip,motion,ui);
  const pack=window.KubachiRacePack(T,world,p,cam);
  const sprint=window.KubachiMayak?.(T,world,p,cam,trip,motion,ui,pack);
  const cup=window.KubachiSeries?.(T,world,p,cam,trip,ui,sprint);
  const racing=d=>d.mode==='Mayak'||cup?.has(d.mode);
  const state=()=>trip.state?.duel;
  const my=()=>trip.state?.me;
  const role=(d,id)=>games.has(d.mode)?games.role(d,id):!d.cop?'Гонщик':id===d.cop?'Патруль':'Угонщик';
  const title=d=>cup?.has(d.mode)?cup.title(d):d.mode==='Mayak'?'Отель → Маяк':games.has(d.mode)?games.games[d.mode][0]:d.cop?'Перехват':'Гонка по Кубачи';
  const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const request=(action,mode)=>trip.send({duel:{id:state()?.id,action,mode,stage:state()?.stage,
    ...(mode==='Custom'?{track:ui.chosenTrack()}: {})}});
  let original,roundId,taking=false,taken=false,retry=0,recovered=0,confirm=0;
  // «Один» means a full grid straight away, without a visit to the settings.
  let bots=false;
  const active=()=>!!original;
  const quick=d=>['race','Night','Slide'].includes(d.mode);
  const entry=(d,id)=>d.cars?.[id]??(d.mode==='Night'?10:d.mode==='Slide'?0:2);
  let picker;
  const night=k=>k==='Night'||k==='Slide';

  function menu(){
    const d=state();
    if(d&&d.phase!=='done')return list(b('duelLobby',title(d)+' · '+(d.phase==='invite'?'Лобби':'Идёт матч'),'main'));
    const tile=(id,text,detail)=>b('duel'+id,'<span>'+text+'</span><small>'+detail+'</small>');
    const group=(title,keys)=>'<h4>'+title+'</h4><div class="mode-grid">'+keys.map(k=>k==='Race'?tile('Race','Гонка по селу','2–4 игрока'):tile(k,games.games[k][0],night(k)?'1–4 игрока':games.pair(k)?'Вдвоём':'2–4 игрока')).join('')+'</div>';
    const fold=(title,caption,body)=>'<details class="air-fold" name="company-games"><summary><span>'+title+'<small>'+caption+'</small></span></summary>'+body+'</details>';
    return fold('Гонки и кубки','Трассы, спринт и ночные заезды',(cup?.banner()||'')+(sprint?.banner()||'')+group('Ночные заезды',['Night','Slide']))+
      fold('За рулём','Погони, дерби и игры на машинах','<h4>Перехват · выбери сторону</h4><div class="mode-grid">'+tile('Cop','Патруль','УАЗ-469')+tile('Run','Угонщик','ВАЗ-2107')+'</div>'+
        group('Другие режимы',['Race','Tag','Derby','Nav','Guest']))+
      fold('По селу','Игры пешком и задания вдвоём',group('Выбери игру',['Trail','Crown','Spy','Shadow','Mask','Kin']));
  }
  function panel(){
    const d=state(),me=my();
    if(!d)return ui.friends();
    if(cup?.has(d.mode))return cup.panel(d,me);
    if(d.mode==='Mayak')return sprint.panel(d,me);
    const mine=d.members.includes(me),host=d.host===me,extra=games.has(d.mode),full=d.members.length===(d.cop||games.pair(d.mode)?2:4);
    const result=d.phase==='done';
    const roster=d.members.map((id,i)=>'<div><span>'+html(d.names[id])+(id===me?' · ты':'')+(quick(d)?'<small> · '+ui.cars[entry(d,id)]+'</small>':'')+'</span><b>'+
      (result&&extra&&d.grid?(d.winner===id||d.victors?.includes(id)?'★ ':'')+games.summary(d,id):result&&(d.winner===id||d.victors?.includes(id))?'Победа':d.cop||extra?role(d,id):result?(d.points?.[id]||0)+' / '+d.gates.length:'№ '+(i+1))+'</b></div>').join('');
    const board='<div class="vs-grid">'+roster+'</div>';
    const over='<span class="round-name">'+title(d)+'</span> / '+d.round;
    if(result){
      const reason=(games.endings[d.reason]||'')+(d.reason==='tag'?html(d.names[d.it]):'')||{quit:'Игрок вышел',offline:'Потеряна связь с игроком',cancel:'Приглашение отменено',timeout:'Время вышло',caught:'Патруль задержал угонщика',escaped:'Угонщик ушёл от патруля',finish:'Финиш'}[d.reason];
      const joint=d.victors?.length===d.members.length;
      const winner=d.victors?.length===1?'Выиграл игрок '+html(d.names[d.victors[0]]):'';
      return sheet(d.practice?(d.winner?'Тренировка пройдена':reason):d.victors?.length?joint?'Вместе справились!':d.victors.includes(me)?'Победа!':winner||'Матч окончен':d.winner?(d.winner===me?'Победа!':html(d.names[d.winner])+' побеждает'):reason,
        (d.winner||d.victors?.length?para(reason+' · '+(Math.max(0,d.end-d.start)/1000).toFixed(1)+' с'):'')+board+(night(d.mode)?ui.record(d):'')+
        list(mine&&d.reason!=='cancel'?b('duelAgain',d.cop||games.pair(d.mode)?'Реванш · поменяться ролями':extra?'Ещё раунд':'Гонка ещё раз','main'):'',b('duelBack','В село'))+(mine&&d.grid?b('phCup','Кубок недели　›','more-rounds'):'')+games.kinLog(d), 'duel',over);
    }
    if(d.phase!=='invite')return sheet(title(d),board+para('Матч уже идёт. Следующий заезд можно начать после финиша.'),'duel',over);
    const seat=mine?role(d,me):extra?games.games[d.mode][d.prefer===d.host?3:2]:!d.cop?'Гонщик':d.cop==='guest'?'Патруль':'Угонщик';
    const rules=extra?games.games[d.mode][1]:d.cop?'Угонщик забирает красную семёрку и уходит от погони 2 минуты. Патрулю нужно прижать её, замедлить до 12 км/ч и удержаться рядом 2,4 с. У обоих есть форсаж.':
      'Пройди 12 ворот по порядку и финишируй первым. '+pack.tip+' Возврат на трассу стоит 2,5 с.';
    const solo=night(d.mode)&&d.members.length===1;
    const pick={car:entry(d,me),pick:picker===d.id};
    const wheels=mine&&quick(d)?'<div class="mk-lobby">'+b('duelQuickCars','Сменить авто · '+ui.cars[pick.car]+'　⌄','rd-choice')+
      ui.raceDesk.picker(pick,'duelQuick')+'<div class="rd-tune">'+
      b('duelQuickBuild','Тюнинг · '+RaceGarage.cost(d.builds?.[me]?.[0]||[0,0,0,0])+'/10')+b('duelQuickLook','Кузов и салон')+'</div></div>':'';
    sheet(mine||!full?(night(d.mode)?title(d):'Твоя роль · '+seat):'Места заняты',para(rules)+wheels+board+(night(d.mode)?ui.record(d):'')+
      list(!mine&&!full?b('duelJoin','Участвовать','main'):'',
        host?b('duelGo',solo?'Тренировка · без Кубка':d.members.length<2?'Ждём друзей':'На старт','main',!solo&&d.members.length<2):mine?para('Даёт старт · '+html(d.names[d.host])):'',
        !full?b('share','Позвать друзей',d.members.length<2&&!solo?'main':''):'',
        mine?b('duelQuit',host?'Отменить матч':'Покинуть состав'):b('duelBack','В село')),'duel',over);
  }
  function act(id){
    const mode=cup?.has(id.slice(4))||games.has(id.slice(4))?id.slice(4):{duelMayak:'Mayak',duelSolo:'Mayak',duelPair:'Mayak',duelCop:'cop',duelRace:'race',duelRun:'run'}[id];
    if(id==='duelLobby')return panel();
    if(id==='duelCupBank')return ui.bank();
    if(id==='duelBack')return close();
    if(id==='duelQuit'){
      if(active()&&confirm<performance.now()){confirm=performance.now()+2500;return}
      return request('quit');
    }
    if(active()){
      const d=state();
      if(games.has(d.mode))return games.handle(id,request);
      if(id==='duelTake'&&d.phase==='grid'&&!taken&&!taking&&world.orderCar(0)){
        taking=true;
        const from={x:p.x,z:p.z};
        seat(d);
        ui.take(from,()=>{taking=false;taken=true});
      }
      if(d.phase==='live'&&trip.now()>=d.start){
        if(id==='duelBoost'&&d.cop)request('boost');
        if(id==='duelNitro'&&racing(d))return sprint.fire(d);
        if(id==='duelReset'&&!d.cop)request('reset');
      }
      return;
    }
    if(ui.blocked())return toast('Сначала заверши текущее дело и выйди на улицу');
    if(mode==='Custom'&&!ui.chosenTrack())return ui.trackList();
    if(mode&&!trip.state)return ui.enter(null,id);
    if(mode||id==='duelAgain'){
      if(trip.state.duel&&trip.state.duel.phase!=='done')return panel();
      bots=id==='duelSolo'||(id==='duelOutlaw'||id==='duelTrophy')&&!trip.state.peers.length;ui.pairing=id==='duelPair';
      sheet('Собираем игроков…',para('Подключаемся к старту'),'duel');
      return request(mode?'open':'again',mode);
    }
    if(cup?.has(state()?.mode)&&(id==='duelGo'||id.startsWith('duelCk')))return cup.edit(id,state(),my());
    if(state()?.mode==='Mayak'&&(id==='duelGo'||id.startsWith('duelMk')))return sprint.edit(id,state(),my());
    if(id.startsWith('duelQuick')){
      const d=state();
      if(!d||!quick(d)||d.phase!=='invite'||!d.members.includes(my()))return;
      if(id==='duelQuickCars'){picker=picker===d.id?null:d.id;return panel()}
      if(id==='duelQuickBuild'||id==='duelQuickLook'){
        const me=my(),model=entry(d,me),trim=d.trim?.[me]||ui.styling.look(model),engine=id==='duelQuickBuild';
        picker=null;
        const finish=value=>{
          const latest=state();
          if(!latest||latest.id!==d.id||latest.phase!=='invite'||!latest.members.includes(me))return close();
          panel();
          if(!value||entry(latest,me)!==model)return;
          const [paint,stripe,kit]=engine?trim:value;
          trip.send({duel:{id:d.id,action:'chassis',car:model,paint,stripe,kit,build:engine?value[0]:undefined}});
        };
        return engine?ui.raceDesk.open({car:model,builds:d.builds?.[me]||[[0,0,0,0]]},[{name:title(d),noBoost:true}],finish):
          ui.styling.open(model,trim,true,finish);
      }
      if(!/^duelQuickCar(?:[0-9]|1[01])$/.test(id))return;
      const car=+id.slice('duelQuickCar'.length),[paint,stripe,kit]=ui.styling.look(car);
      picker=null;return trip.send({duel:{id:d.id,action:'chassis',car,paint,stripe,kit}});
    }
    if(id==='duelJoin')request('join');
    if(id==='duelGo')request('go');
  }
  function seat(d){
    const [x,z,a,car]=d.grid[my()];
    Object.assign(p,{x,z,a,car,stolen:!!d.cop,patrolRide:!!d.cop&&car===7,paint:d.cop?(car===7?0:1):[1,2,3,0][d.members.indexOf(my())]});
    if(racing(d)||quick(d)&&d.trim?.[my()])[p.paint,p.livery,p.kit=0]=d.trim[my()];
    cam.yaw=a;cam.driver=false;motion.reset();trip.send();
  }
  function start(d){
    const [x,z,a,car]=d.grid[my()];
    original=Object.fromEntries('x z a hero look car paint park stolen patrolRide livery kit scars damage disabled engineDead flatMask loanDamage footY raceSetup nitro'.split(' ').map(k=>[k,p[k]]));
    roundId=d.id+':'+(d.stage||0);retry=recovered=confirm=0;
    taken=!d.cop||car!==0||d.phase==='live'||d.ready.includes(my());
    ui.clear();close();$('tags').replaceChildren();
    for(const c of motion.traffic().slice())motion.remove(c);
    Object.assign(p,{duelling:true,raceSetup:null,nitro:false,car:-1,patrolRide:false,stolen:false,damage:null,scars:[],flatMask:0,disabled:false,engineDead:false,loanDamage:null,livery:0,kit:0,patrol:null,wanted:0,roadTrap:null});
    if(car>=0)world.orderCar(car);
    if(taken){
      place(x,z,a);seat(d);
      if(quick(d))p.raceSetup=RaceGarage.setup(d.builds?.[my()]?.[0]||[0,0,0,0],car);
      if(racing(d)){
        if(d.builds?.[my()])p.raceSetup=RaceGarage.setup(d.builds[my()][d.stage||0],car);
        sprint.course(cup?.path(d)||window.MayakTrack);
        if(d.mode==='Outlaw'){
          p.nightRound=true;
          for(const car of [0,1,3,7])world.orderCar(car);
        }
        if(d.mode==='Breakout')world.orderCar(7);
        if(d.phase==='live'&&d.meters[my()]>5){
          const [X,Z,A]=(cup?.path(d)||window.MayakTrack).at(d.meters[my()]);
          p.car=-1;place(X,Z,A);p.car=car;motion.reset();trip.send();
        }
      }
    }
    else place(x-1.84*Math.sin(a),z+1.84*Math.cos(a),a-Math.PI/2);
    if(games.has(d.mode))games.init(d);
    play.className='';play.innerHTML='';
  }
  function restore(){
    if(!original)return;
    const o=original;original=null;roundId=null;
    if(gate)gate.visible=false;
    sprint?.clear();sprint?.course(window.MayakTrack,false);games.exit();
    p.duelling=false;p.car=-1;play.className='';
    place(o.x,o.z,o.a,o.footY);
    Object.assign(p,o);motion.reset();cam.yaw=p.a;
    play.innerHTML='';trip.send();
  }
  function receive(r,prev){
    const d=r?.duel,old=prev?.duel,mine=d?.members.includes(r.me);
    if(mine&&['grid','live','pause'].includes(d.phase)){
      if(roundId!==d.id+':'+(d.stage||0)){restore();start(d)}
      return true;
    }
    const had=active();
    if(had){
      restore();
      if(d?.phase==='live'||d?.phase==='grid')toast('Заезд продолжается у остальных игроков');
    }
    if(!d){if(ui.opened==='duel')close();return false}
    if(d.phase==='done'&&(had||mine&&old?.phase==='invite'&&ui.opened==='duel')){panel();return true}
    if(d.phase==='invite'){
      if(bots&&(d.mode==='Mayak'||d.mode==='Outlaw'||d.mode==='Trophy')&&d.host===r.me){
        bots=false;
        if(!d.bots?.length&&d.members.length===1)trip.send({duel:{action:'bots',id:d.id,count:3,level:1}});
      }
      if(ui.opened==='duel'&&old?.id===d.id&&old?.members.includes(r.me)&&!mine){ui.friends();return true}
      if(ui.opened==='duel'||ui.opened==='friends'&&old?.id!==d.id||mine&&old?.id!==d.id){panel();return true}
      if(prev&&old?.id!==d.id)toast(title(d)+' · открой «Гонки», чтобы принять вызов',5200);
    }
    return false;
  }
  let gate;
  function mark(d,i,heading){
    if(gate)gate.visible=false;
    const q=d.gates?.[i];
    if(!q)return;
    const [x,z]=q,y=world.ground(x,z);
    if(y==null)return;
    if(!gate){
      gate=new T.Group();
      const box=new T.BoxGeometry(1,1,1);
      function bar(parent,x,y,w,h,color,opacity=1){
        const o=new T.Mesh(box,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}));
        o.position.set(x,y,0);o.scale.set(w,h,.18);parent.add(o);return o;
      }
      for(const side of [-1,1]){
        const stand=new T.Group();gate.add(stand);
        bar(stand,0,1,.22,6,0xffcf64);
        bar(stand,0,1.4,1.15,5,0xffca50,.19);
        for(let j=0;j<3;j++)bar(stand,0,2+j*.52,.51,.18,0xfff7c9).rotation.z=side*.4;
      }
      bar(gate,0,4.1,11,.15,0xffd76f,.8);
      const flag=new T.Group();gate.add(flag);
      for(let j=0;j<20;j++)for(let k=0;k<2;k++)bar(flag,(j-9.5)*.55,4.45+.55*k,.55,.55,(j+k)%2?0xffffff:0x16262d);
      world.scene.add(gate);
    }
    const prev=d.gates[i-1]||d.grid[my()],a=heading??Math.atan2(z-prev[1],x-prev[0]);
    gate.position.set(x,y,z);gate.rotation.y=-a-Math.PI/2;gate.visible=true;
    for(const s of [-1,1]){
      const side=gate.children[s===-1?0:1],off=s*5.4;
      const floor=(world.ground(x-Math.sin(a)*off,z+Math.cos(a)*off)??y)-y;
      side.position.x=off;
      // Keep both tops fixed to the crossbar even across a steep camber.
      const base=Math.min(2,floor)-.45;
      for(const o of side.children.slice(0,2)){
        o.scale.y=4.13-base;o.position.y=(base+4.13)*.5;
      }
    }
    gate.children[3].visible=i===d.gates.length-1;
    const nightGate=d.mode==='Night'||d.mode==='Outlaw';
    if(nightGate!==gate.night){
      gate.night=nightGate;
      for(const side of gate.children.slice(0,2)){
        side.children[0].material.color.setHex(nightGate?0x68edff:0xffcf64);
        side.children[1].material.color.setHex(nightGate?0x44bfff:0xffca50);
      }
      gate.children[2].material.color.setHex(nightGate?0x91efff:0xffd76f);
    }
  }
  function step(dt,f,u,brake,peers){
    const d=state(),me=my(),now=trip.now(),[x,z,a]=d.grid[me],n=d.points[me]||0;
    const extra=games.has(d.mode);
    const allLoaded=(d.mode!=='Outlaw'||[0,1,3,7].every(car=>world.orderCar(car)))&&(!racing(d)||world.ready(x,z))&&(!extra||games.ready())&&d.members.every(id=>d.grid[id][3]<0||world.orderCar(d.grid[id][3]));
    if(d.phase==='grid'&&taken&&allLoaded&&!d.ready.includes(me)&&performance.now()>retry){
      retry=performance.now()+1200;request('ready');
    }
    if(d.phase==='pause'){
      if(gate)gate.visible=false;
      sprint.clear();p.speed=0;EngineSound.stop();return [];
    }
    if(racing(d)){
      const traffic=sprint.step(d,dt,f,u,brake,peers,mark);
      return d.mode==='Breakout'?traffic.concat(cup.pursuit(d)):traffic;
    }
    if(extra){
      p.raceHit=null;
      const field=games.move(d,dt,f,u,brake,peers,mark);
      if(d.mode==='Tag'||d.mode==='Derby'||d.mode==='Night')pack.after(dt);
      return field;
    }
    mark(d,n);
    if(!taken)return [{pid:'laneDuel',car:0,x,z,a,inside:0,look:2,profile:0,paint:1,speed:0}];
    const back=d.recovery[me]||0;
    if(back>recovered){
      recovered=back;pack.reset();
      const [X,Z]=d.gates[n-1]||[x,z],next=d.gates[n];
      const angle=Math.atan2(next[1]-Z,next[0]-X);
      p.car=-1;place(X,Z,angle);p.car=d.grid[me][3];motion.reset();
    }
    if(now>=d.start&&now<d.until&&now-back>=2500){
      const motor=now-d.boost[me]<3000?3:d.cop===me?1:0;
      const field=peers.filter(q=>d.members.includes(q.pid)&&q.car>=0&&(d.cop||
        q.car===d.grid[q.pid]?.[3]&&now-(d.recovery[q.pid]||0)>2500));
      if(!d.cop)pack.step(dt,field.filter(q=>(d.points[q.pid]||0)===n),0,null,Infinity,
        !brake&&f>0&&(p.airY==null||p.supported));
      motion.step(dt,f,u,motor,0,brake,field);
      if(!d.cop)pack.after(dt);
      EngineSound.update({driving:true,onGround:p.airY==null||p.supported,speed:p.speed,vmax:19+motor*2,throttle:Math.abs(f),braking:brake||f*p.speed<0},dt);
      if(!ui.drag)cam.yaw+=Math.atan2(Math.sin(p.a-cam.yaw),Math.cos(p.a-cam.yaw))*Math.min(1,dt*5);
    }
    return [];
  }
  function hud(peers){
    const d=state(),me=my(),now=trip.now(),cop=me===d.cop,n=d.points[me]||0;
    if(cup?.has(d.mode))return cup.hud(d,me,confirm);
    if(d.mode==='Mayak')return sprint.hud(d,confirm);
    if(games.has(d.mode))return games.hud(d,peers,confirm);
    const other=peers.find(u=>d.members.includes(u.pid)),q=d.cop?other&&[other.x,other.z]:d.gates[n];
    if(!$('vs-top')){
      play.innerHTML='<div id="vs-top"><div class="vs-card"><strong id="vs-clock"></strong><span id="vs-goal"></span><div id="vs-line"><i></i></div></div>'+
        round('openChat','Чат с друзьями','chat')+b('duelQuit','Выйти')+'</div><div id="vs-way"><span>↑</span><b></b></div><div id="vs-count"></div>'+KubachiPace.html+(d.cop?'':pack.html)+
        '<div id="wheel">'+b('duelTake','Угнать семёрку','main')+
        b(d.cop?'duelBoost':'duelReset',d.cop?'Форсаж':'На трассу',d.cop?'main':'')+hold('h','Дрифт','drift')+'</div>'+
        '<div id="hudbot"><div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+round('horn','Сигнал · H','horn')+'<div class="rack">'+hold('s','Тормоз','brake')+hold('w','Газ','throttle')+'</div></div></div>';
    }
    const grid=d.phase==='grid',run=!grid&&now>=d.start,freeze=(d.recovery[me]||0)+2500-now;
    const wait=Math.ceil(((d.cop?(d.boost[me]||0)+18000:(d.recovery[me]||0)+6000)-now)/1000);
    const bind=(el,s)=>{if(el.textContent!==s)el.textContent=s};
    const [take,boost,drift]=$('wheel').children;
    take.hidden=taken;take.disabled=!world.orderCar(0);
    drift.hidden=boost.hidden=$('hudbot').hidden=!taken;
    boost.disabled=!run||wait>0;
    bind(boost,(d.cop?wait>15?'Форсаж ⚡':'Форсаж':'На трассу')+(wait>0?' · '+wait:''));
    bind($('vs-top').lastChild,confirm>performance.now()?'Сдаться?':'Выйти');
    bind($('vs-clock'),(grid?'Старт':clock(Math.max(0,Math.ceil((d.until-Math.max(now,d.start))/1000)))));KubachiPace.set(p,taken?{course:d.gates,next:n,peers,world}:null);
    let info;
    if(d.cop){
      info=d.lock?'Задержание · '+Math.floor(d.lock/24)+'%':cop?'Прижми семёрку':'Уходи от УАЗа';
    }else{
      const rank=d.places?.[me];
      info=(!run?'Старт':rank?rank+'/'+d.members.length+' место':'Вровень')+' · '+(n===d.gates.length-1?'Финиш':'Ворота '+(n+1)+'/'+d.gates.length);
    }
    bind($('vs-goal'),trip.waiting||other?.stale?'Восстанавливаем связь…':info);
    $('vs-line').firstChild.style.width=(d.cop?d.lock/24:100*n/d.gates.length)+'%';
    const message=grid?!taken?'Забери машину':!d.ready.includes(me)?'Подготовка…':cop?'Ждём угона':'Ждём соперников':
      !run?String(Math.ceil((d.start-now)/1000)):freeze>0?'Возврат · '+Math.ceil(freeze/1000):now<d.start+850?'Поехали!':now>d.until?'Финиш':'';
    bind($('vs-count'),message);
    $('vs-count').classList.toggle('digit',message.length===1);
    // The gate itself is the sign. The pointer helps only when it is out of view.
    const way=$('vs-way');way.hidden=!q||grid||!d.cop&&Math.cos(Math.atan2(q[1]-p.z,q[0]-p.x)-cam.yaw)>.8;
    if(!d.cop)pack.hud($('pack'),!message&&way.hidden);
    if(q){
      const dx=q[0]-p.x,dz=q[1]-p.z;
      way.firstChild.style.transform='rotate('+(Math.atan2(dz,dx)-cam.yaw)+'rad)';
      const m=Math.round(Math.hypot(dx,dz));
      bind(way.lastChild,(d.cop?(cop?'ВАЗ':'УАЗ')+' · ':'')+m+' м');
    }
  }
  // Public challenges use the same physical road, gantries and overtaking feedback.
  // They never create or modify a private trip.
  const publicRoad={
    pack,begin(path){sprint.course(path,false);pack.reset()},
    draw(m){sprint.signs(m,mark,{grid:{},mode:'Village'})},
    clear(){if(gate)gate.visible=false;sprint.clear();sprint.course(window.MayakTrack,false)}
  };
  return {publicRoad,menu,panel,active,act,step,hud,receive,
    get course(){const d=state();return d&&active()&&racing(d)?cup?.path(d)||window.MayakTrack:null},
    mode:k=>title({mode:k,cop:k==='chase'})};
};
