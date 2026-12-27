// A same-car road sprint. Visual choices are local until acknowledged in the room.
window.KubachiMayak=function(T,world,p,cam,trip,motion,ui){
  const {raceDesk:desk,b,row,list,para,sheet,html,place,play,hold,round,cars,carPhoto}=ui;
  const {max,min,abs,sin,cos,atan2,ceil,floor,round:nearest}=Math;
  let path=window.MayakTrack;
  const colors=['#adb6bb','#aa3937','#50799e','#687f51','#cdab71','#32363d','#7a405e'];
  const names=['Заводская','Вишня','Байкал','Олива','Шампань','Графит','Слива'];
  const stripe=['Без полос','Крем','Графит','Медь'];
  const $=id=>document.getElementById(id);
  const price=v=>v==null?'—':(v/1000).toFixed(2).replace('.',',')+' с';
  const km=v=>(v/1000).toFixed(2).replace('.',',')+' км';
  const route='Отель → Маяк';
  const dist=n=>n>=1000?km(n):nearest(max(0,n))+' м';
  const banner=()=>b('duelMayak','<span><strong>'+route+'</strong><small>С друзьями или ботами</small></span><b>'+km(path.length)+'　›</b>','mayak-invite');
  let draft,lights,wake=0,lastStrip=-1,progress=0,warning=false,freeze=0;
  function preview(car,paint,livery,kit){
    const canvas=$('mk-car');
    if(!canvas||!world.previewTrim)return;
    const poll=()=>{
      if(!canvas.isConnected)return;
      try{
        if(!world.previewTrim(canvas,car,paint,livery,kit))return setTimeout(poll,180);
      }catch{return} // Keep the garage image on devices without offscreen rendering.
      canvas.hidden=false;canvas.previousElementSibling.hidden=true;
    };
    poll();
  }
  function panel(d,me){
    const host=me===d.host,mine=d.members.includes(me);
    const won=d.winner===me;
    if(d.phase==='done'){
      const order=d.members.slice().sort((a,b)=>d.places?.[a]-d.places?.[b]||(d.meters?.[b]||0)-(d.meters?.[a]||0));
      const board=order.map((pid,i)=>'<div><span>'+(d.finish?.[pid]?i+1+'. ':'')+html(d.names[pid])+(pid===me?' · ты':'')+'</span><b>'+
        (d.finish?.[pid]?price(d.finish[pid]):d.grid?dist(path.length-d.meters[pid])+' до финиша':'—')+'</b></div>').join('');
      const reason={timeout:'Время вышло',cancel:'Заезд отменён',quit:'Участник вышел',offline:'Потеряна связь'}[d.reason];
      return sheet(reason||(d.practice?'Финиш тренировки':won?'Победа!':html(d.names[d.winner]||'')+' на первом месте'),
        '<div class="vs-grid">'+board+'</div>'+(d.finish?.[me]?ui.record(d):'')+
        list(mine&&d.reason!=='cancel'?b('duelAgain','Реванш','main'):'',b('duelBack','В село')),
        'duel',route+' · '+cars[d.model]);
    }
    if(d.phase!=='invite')return sheet(route,para('Заезд уже идёт. После финиша можно присоединиться к реваншу.'),'duel');
    if(draft?.id!==d.id||!draft.member&&mine){
      const [paint,stripe,kit=0]=d.trim[me]||[1,0];
      draft={id:d.id,member:mine,builds:desk.plan(d,me),car:d.model,paint,stripe,kit};
    }
    if(!host)draft.car=d.model;
    const {car,paint}=draft,solo=d.members.length===1;
    const ok=car===d.model&&d.members.every(id=>id===me||d.bots?.includes(id)||d.signed.includes(id));
    const participants=d.members.map((pid,i)=>{
      const [tone,band]=pid===me?[paint,draft.stripe]:d.trim[pid];
      const state=d.bots?.includes(pid)?desk.botTitle(d,pid,0):pid===d.host?'Ведущий':car===d.model&&d.signed.includes(pid)?'Готов':'Настраивает';
      return '<div><i class="mk-paint" style="--paint:'+KubachiTrim.colors[KubachiTrim.paint(tone,pid===me?draft.kit:d.trim[pid][2])]+';--line:'+['transparent','#ffebc3','#14171c','#dc8348'][band]+'"></i><span>'+html(d.names[pid])+(pid===me?' · ты':'')+'</span><small>' +state+'</small>'+(pid!==me?'<button data-go="duelMkPeek'+i+'" class="cc-peek" aria-label="Посмотреть тюнинг">›</button>':'')+'</div>';
    }).join('');
    const tuning=mine?desk.controls(d,me,'duelMk',draft):desk.guests(d);
    const arrows=host?[b('duelMkPrev','‹'),b('duelMkNext','›')]:['',''];
    const action=!mine?(desk.space(d)?b('duelJoin',d.members.length===4?'Занять место ИИ':'Войти в гонку','main'):para('Все места заняты')):
      host?b('duelGo',solo?'Пробный заезд':ok?'Дать старт':'Ждём готовности','main',!ok):
      b('duelMkSign',d.signed.includes(me)?'Готово · ждём старта':'Я готов','main',d.signed.includes(me));
    sheet(route,'<div class="mk-lobby"><div class="mk-car">'+arrows[0]+'<div><img alt="" src="'+carPhoto(car)+'"><canvas width="456" height="200" id="mk-car" hidden></canvas><strong>'+cars[car]+'</strong></div>'+arrows[1]+'</div>'+
      '<div class="mk-note">'+(host?'Ты выбираешь модель':'Общая модель')+' · по 10 очков</div>'+
      tuning+(d.bots?.length?action:'')+'<div class="mk-grid">'+participants+'</div>'+(d.bots?.length?'':action)+
      (mine&&trip.state.mine&&desk.space(d)?row(b('share','Пригласить'),b('copy','Ссылка')):'')+
      para('Через базар и родник к Верхней мечети. Толкайся или пристройся сзади для разгона. За срезку по склону вернём на трассу.')+
      (solo?para('Одному доступна тренировка без награды.'):'')+
      (mine?b('duelQuit',host?'Отменить':'Покинуть гонку'):'')+'</div>','duel','Спринт · '+km(path.length)+' · '+d.members.length+'/4');
    preview(car,paint,draft.stripe,draft.kit);
  }
  function edit(id,d,me){
    if(!draft||draft.id!==d.id||d.phase!=='invite')return;
    if(/^duelMkPeek[0-3]$/.test(id)){
      const pid=d.members[+id.at(-1)];
      if(!d.trim[pid])return;
      return ui.styling.open(d.model,d.trim[pid],true,()=>{
        const current=trip.state?.duel;
        if(current?.id!==d.id)return ui.close();
        panel(current,me);
      },d.names[pid]||'Соперник',desk.specs(d.builds?.[pid]?.[0]));
    }
    if(!d.members.includes(me))return;
    if(id.startsWith('duelMkBot'))return desk.adjust(id,d);
    if(id==='duelMkBuild'){
      if(d.signed.includes(me))edit('duelMkTune',d,me);
      return desk.open(draft,[{track:path,name:route}],plan=>{
        const next=trip.state?.duel;
        if(next?.id!==d.id||next.phase!=='invite'||!next.members.includes(me))return ui.close();
        if(!plan)return panel(next,me);
        draft.builds=plan;
        edit('duelMkTune',next,me);
      });
    }
    if(id==='duelMkLook'){
      const car=draft.car;
      if(d.signed.includes(me))edit('duelMkTune',d,me);
      return ui.styling.open(car,[draft.paint,draft.stripe,draft.kit],true,recipe=>{
        const latest=trip.state?.duel;
        if(!latest||latest.id!==d.id||latest.phase!=='invite')return ui.close();
        if(!recipe||latest.model!==car)return panel(latest,me);
        [draft.paint,draft.stripe,draft.kit]=recipe;
        edit('duelMkTune',latest,me);
      });
    }
    let action='tune';
    if(id==='duelGo')action='go';
    else if(id==='duelMkSign')action='sign';
    else if(/^duelMkP\d$/.test(id))draft.paint=Number(id.at(-1));
    else if(/^duelMkS\d$/.test(id))draft.stripe=Number(id.at(-1));
    else if(id==='duelMkPrev'||id==='duelMkNext'){
      const list=path.models;
      draft.car=list[(list.indexOf(draft.car)+(id==='duelMkNext'?1:-1)+list.length)%list.length];
    }else if(id!=='duelMkTune')return;
    if(action==='tune')panel({...d,signed:d.signed.filter(pid=>pid!==me)},me);
    trip.send({duel:{id:d.id,action,car:draft.car,paint:draft.paint,stripe:draft.stripe,kit:draft.kit,builds:draft.builds}});
  }
  // Two short lines of light along the edges and chevrons on the turn-in.
  // Refresh on distance travelled, not on every render frame.
  let gatePoints=path.gates.map(s=>path.at(s));
  function course(track){path=track;gatePoints=path.gates.map(s=>path.at(s))}
  function signs(m,mark,d){
    const next=path.gates.findIndex(s=>s>m+1);
    const i=next<0?path.gates.length-1:next;
    mark({...d,gates:gatePoints},i,gatePoints[i][2]);
    const station=max(0,floor(m/5));
    if(station===lastStrip)return;
    if(!lights){
      lights=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),160);
      lights.frustumCulled=false;world.scene.add(lights);
    }
    let count=0,loaded=true;
    const tone=new T.Color(),obj=new T.Object3D();
    function unit(x,y,z,a,w,h,l,color){
      obj.position.set(x,y,z);obj.rotation.y=-a;obj.scale.set(w,h,l);obj.updateMatrix();
      lights.setMatrixAt(count,obj.matrix);lights.setColorAt(count++,tone.setHex(color));
    }
    for(let k=max(0,station-2);k<station+26&&k*5<path.length;k++){
      const s=k*5,[x,z,a]=path.at(s);
      const bend=path.turns.find(t=>t.s>=s-4&&t.s<=s+25);
      for(const side of [-1,1]){
        const [X,Z]=path.at(s,side*5);
        const y=world.ground(X,Z);
        if(y==null){loaded=false;continue}
        const color=bend?0xff9838:0x88eeff;
        unit(X,y+.32,Z,a,.086,.93,.096,0x202e3b);
        unit(X,y+.72,Z,a,.15,.25,.16,color);
      }
      const floor=world.ground(x,z);
      if(floor!=null&&k%2===0){
        for(const side of [-1,1])unit(x-side*.24*sin(a),floor+.139,z+side*.24*cos(a),a-side*.68,.78,.035,.115,bend?0xffbc61:0xa7efff);
      }
    }
    lights.count=count;lights.instanceMatrix.needsUpdate=true;
    if(lights.instanceColor)lights.instanceColor.needsUpdate=true;
    lastStrip=loaded?station:-1;
  }
  // Extrapolate at most one missed network sample. Follow the course arc,
  // including during interpolation, instead of cutting across a hairpin.
  const carsAI=new Map();
  function traffic(d,now,dt){
    const field=[];
    for(const pid of d.bots||[]){
      if(d.out?.[pid])continue;
      const [v,lane]=d.ai[pid],stop=d.finish[pid];
      const lead=min(.24,max(0,((now-d.start)||0)*.001-d.tick*.1));
      const target=stop?path.length+6+6*d.order.indexOf(pid):d.meters[pid]+lead*v;
      const last=carsAI.get(pid);
      const smooth=last&&abs(last.s-target)<8;
      const s=smooth?min(target,last.s+v*dt+(target-last.s-v*dt)*min(1,dt*12)):target;
      const k=stop?Math.sign(lane)*3.8:lane;
      const side=smooth?last.side+(k-last.side)*min(1,dt*11):k;
      const [x,z]=path.at(s,side);
      const [X,Z]=path.at(s-1.7),[xx,zz]=path.at(s+1.7);
      const a=atan2(zz-Z,xx-X)+(smooth?Math.atan2(side-last.side,max(.09,v*dt))*.42:0);
      const [paint,livery,kit=0]=d.trim[pid],i=d.bots.indexOf(pid);
      const car={x,z,a,car:d.model,paint,livery,kit,hero:[1,0,1][i],look:[2,0,3][i],profile:0,
        pid,peer:true,inside:0,speed:v,travelSpeed:v,run:v>0,s,side,name:d.names[pid],
        sweepFrom:smooth?{x:last.x,z:last.z,a:last.a}:undefined};
      carsAI.set(pid,car);field.push(car);
    }
    return field;
  }
  function fire(d){
    const me=trip.state.me,now=trip.now(),fuel=d.fuel?.[me],used=fuel?.used||0;
    if(!p.raceSetup?.nitro||d.out?.[me]||d.finish[me]||p.speed<=2||warning||
      now-(d.recovery[me]||0)<path.freeze||used>=p.raceSetup.nitro||fuel&&now-fuel.at<RaceGarage.cool)return;
    trip.send({duel:{id:d.id,stage:d.stage||0,action:'nitro',shot:used+1}});
  }
  function step(d,dt,f,u,brake,peers,mark){
    const me=trip.state.me,now=trip.now(),elapsed=now-d.start;
    const bots=traffic(d,now,dt);
    p.nitro=!!d.fuel?.[me]&&now-d.fuel[me].at<RaceGarage.duration;
    const reset=d.recovery[me]||0;
    if(reset>freeze){
      freeze=reset;
      const [x,z,a]=d.restarts[me];
      p.car=-1;place(x,z,a);p.car=d.model;motion.reset();
      progress=d.meters[me];trip.send();
    }
    const q=path.project(p.x,p.z,d.meters[me]||0);
    warning=q.gap>path.edge||q.m< -12||!!d.off[me];
    progress=warning?d.meters[me]:q.m;
    signs(progress,mark,d);
    if(d.phase==='grid'||elapsed<0||now>=d.until||d.finish[me]||d.out?.[me]||now<reset+path.freeze){
      wake=0;p.speed=0;EngineSound.stop();return bots;
    }
    // Rubbing doors and spinning an opponent are allowed. A short grace
    // period after a recovery prevents ramming someone who cannot move yet.
    const rivals=now-reset<path.freeze+1300?[]:peers.concat(bots).filter(q=>d.members.includes(q.pid)&&!d.finish[q.pid]&&!d.out?.[q.pid]&&
      now-(d.recovery[q.pid]||0)>path.freeze+1300&&q.car===d.model);
    wake=warning||brake||f<=0?0:path.slipstream(p,rivals,d.meters,progress,dt,wake);
    motion.step(dt,f,u,wake,0,brake,rivals);
    EngineSound.update({driving:true,car:p.car,onGround:p.airY==null||p.supported,speed:p.speed,vmax:p.raceSetup?RaceGarage.top(p.raceSetup,wake,p.nitro):19+2*wake,throttle:abs(f),braking:brake||f*p.speed<0},dt);
    if(!ui.drag)cam.yaw+=atan2(sin(p.a-cam.yaw),cos(p.a-cam.yaw))*min(1,dt*5);
    return bots;
  }
  function hud(d,confirm){
    const now=trip.now(),me=trip.state.me,grid=d.phase==='grid',live=!grid&&now>=d.start;
    if(!$('mk-bend')){
      play.className='circuit';
      play.innerHTML='<div id="vs-top"><div class="vs-card"><strong id="vs-clock"></strong><span id="vs-goal"></span><div id="vs-line"><i></i></div></div>'+
        round('openChat','Чат с друзьями','chat')+round('face','Камера','look')+b('duelQuit','Выйти')+'</div>'+
        '<div id="vs-way"><span>↑</span><b id="mk-bend"></b></div><div id="vs-count"></div>'+
        '<div id="wheel">'+b('duelReset','На трассу')+(p.raceSetup?.nitro?b('duelNitro','Нитро','rd-nitro'):'')+'<button data-hold="h">Дрифт</button></div>'+
        '<div id="hudbot"><div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+
        round('horn','Сигнал · H','horn')+'<div class="rack">'+hold('s','Тормоз','down')+hold('w','Газ','up')+'</div></div></div>';
    }
    const finished=d.finish[me],rest=path.length-progress;
    const t=ceil((d.until-max(now,d.start))/1000),reset=(d.recovery[me]||0)+path.freeze-now;
    const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};
    const fraction=max(0,min(1,progress/path.length));
    const clock=()=>floor(max(0,t)/60)+':'+String(max(0,t)%60).padStart(2,'0');
    const position=d.practice?'Тренировка':(d.places[me]||1)+' / '+d.members.length;
    text($('vs-clock'),!live?'На старте':finished?'Финиш · '+price(finished):position+'　'+nearest(abs(p.speed||0)*3.6)+' км/ч');
    text($('vs-goal'),trip.waiting?'Связь…':finished?'Ждём остальных · '+clock():dist(rest)+'　·　'+clock());
    $('vs-line').firstChild.style.width=100*fraction+'%';
    const controls=$('wheel');
    controls.hidden=$('hudbot').hidden=!!finished||!!d.out?.[me];
    controls.firstChild.disabled=!live||reset>0||now-(d.recovery[me]||0)<3000;
    const boost=controls.querySelector('.rd-nitro');
    if(boost){
      const fuel=d.fuel?.[me],left=p.raceSetup.nitro-(fuel?.used||0);
      const delay=fuel?RaceGarage.cool+fuel.at-now:0;
      boost.disabled=!live||delay>0||!left||reset>0||p.speed<=2||warning;
      boost.classList.toggle('rd-on',p.nitro);
      play.classList.toggle('rd-burst',p.nitro&&!finished&&p.speed>2);
      text(boost,p.nitro?'Нитро ⚡':!left?'Пусто':delay>0?'Ещё '+ceil(delay/1000)+' с':'Нитро ×'+left);
    }
    text($('vs-top').lastChild,confirm>performance.now()?'Сдаться?':'Выйти');
    const notice=grid?(d.mode==='Mayak'?'Собираемся у отеля':'На старт…'):!live?String(ceil((d.start-now)/1000)):
      finished?'Финиш!':reset>0?'Возврат на дорогу':warning?'Вернись на трассу':now<d.start+800?'Поехали!':'';
    text($('vs-count'),notice);$('vs-count').classList.toggle('digit',notice.length===1);
    const next=path.turns.find(q=>q.s>progress+2);
    const way=$('vs-way'),[X,Z]=path.at(min(path.length,progress+14));
    way.hidden=!!finished||!!d.out?.[me];
    const rad=atan2(Z-p.z,X-p.x)-cam.yaw;

    const wrong=cos(rad)<-.48&&abs(p.speed)>1;
    const bend=next&&next.s-progress<110;
    const arrow=bend&&!wrong?(next.delta>0?1:-1)*(abs(next.delta)>2?2.3:1.38):rad;
    way.firstChild.style.transform='rotate('+arrow+'rad)';
    const other=d.members.filter(pid=>pid!==me&&!d.finish[pid]&&!d.out?.[pid]).sort((a,b)=>abs(d.meters[a]-d.meters[me])-abs(d.meters[b]-d.meters[me]))[0];
    const gap=other?d.meters[me]-d.meters[other]:0;
    const duel=live&&other&&abs(gap)>2?(gap>0?'Отрыв ':'До соперника ')+dist(abs(gap)):d.route||d.mode==='Custom'?'По трассе':'К маяку';
    text($('mk-bend'),wrong?'Развернись':bend?(abs(next.delta)>2?'Шпилька ':next.delta>0?'Направо ':'Налево ')+dist(next.s-progress):
      rest<120?'Финиш · '+dist(rest):wake>.35?'В потоке · разгон':duel);
    way.classList.toggle('mk-hot',!!bend||wrong||warning);
    way.classList.toggle('mk-wake',!bend&&!wrong&&wake>.35&&rest>=120);
  }
  function clear(){
    if(lights){
      world.scene.remove(lights);lights.geometry.dispose();lights.material.dispose();lights.dispose?.();lights=null;
    }
    carsAI.clear();play.classList.remove('rd-burst');
    lastStrip=-1;progress=freeze=wake=0;warning=false;
  }
  return {step,fire,hud,panel,banner,clear,edit,preview,course,colors,names,stripe};
};
