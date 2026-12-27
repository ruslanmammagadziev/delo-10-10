// A mixed-grid road sprint. Visual choices are local until acknowledged in the room.
window.KubachiMayak=function(T,world,p,cam,trip,motion,ui,pack){
  const {raceDesk:desk,b,row,list,para,sheet,html,place,play,hold,round,cars,carPhoto}=ui;
  const {max,min,abs,sin,cos,atan2,ceil,floor,round:nearest}=Math;
  let path=window.MayakTrack;
  const night=KubachiNightRun(T,world,p,trip);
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
  function closeFinish(d){
    const [first,second]=d.order||[],gap=d.finish?.[second]-d.finish?.[first];
    if(!(gap>=0&&gap<=500)||d.mode==='Khinkal')return '';
    return '<div class="pack-finish"><small>Фотофиниш</small><strong>'+html(d.names[first])+' · '+html(d.names[second])+
      '</strong><b>'+(gap?gap+' мс':'Время совпало')+'</b></div>';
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
        closeFinish(d)+'<div class="vs-grid">'+board+'</div>'+(d.finish?.[me]?ui.record(d):'')+
        list(mine&&d.reason!=='cancel'?b('duelAgain','Реванш','main'):'',b('duelBack','В село')),
        'duel',route+' · '+cars[d.cars?.[me]??d.model]);
    }
    if(d.phase!=='invite')return sheet(route,para('Заезд уже идёт. После финиша можно присоединиться к реваншу.'),'duel');
    if(draft?.id!==d.id||!draft.member&&mine){
      const [paint,stripe,kit=0]=d.trim[me]||[1,0];
      draft={id:d.id,member:mine,builds:desk.plan(d,me),car:d.cars?.[me]??d.model,paint,stripe,kit};
    }
    if(!mine||d.cars?.[me]==null&&!draft.chosen)draft.car=d.cars?.[me]??d.model;
    const {car,paint}=draft,solo=d.members.length===1;
    const ok=car===(d.cars?.[me]??d.model)&&d.members.every(id=>id===me||d.bots?.includes(id)||d.signed.includes(id));
    const participants=d.members.map((pid,i)=>{
      const [tone,band]=pid===me?[paint,draft.stripe]:d.trim[pid];
      const state=d.bots?.includes(pid)?desk.botTitle(d,pid,0):pid===d.host?'Ведущий':car===(d.cars?.[me]??d.model)&&d.signed.includes(pid)?'Готов':'Настраивает';
      return '<div><i class="mk-paint" style="--paint:'+KubachiTrim.colors[KubachiTrim.paint(tone,pid===me?draft.kit:d.trim[pid][2])]+';--line:'+['transparent','#ffebc3','#14171c','#dc8348'][band]+'"></i><span>'+html(d.names[pid])+(pid===me?' · ты':'')+'<em>'+cars[pid===me?car:d.cars?.[pid]??d.model]+'</em></span><small>' +state+'</small>'+(pid!==me?'<button data-go="duelMkPeek'+i+'" class="cc-peek" aria-label="Посмотреть тюнинг">›</button>':'')+'</div>';
    }).join('');
    const tuning=mine?desk.controls(d,me,'duelMk',draft):desk.guests(d);
    const arrows=mine?[b('duelMkPrev','‹'),b('duelMkNext','›')]:['',''];
    const action=!mine?(desk.space(d)?b('duelJoin',d.members.length===4?'Занять место ИИ':'Войти в гонку','main'):para('Все места заняты')):
      host&&solo&&ui.pairing?b('share','Позвать друга','main')+'<div class="row">'+b('copy','Ссылка')+b('duelGo','Пробный заезд','',!ok)+'</div>':
      host?b('duelGo',solo?'Пробный заезд':ok?'Дать старт':'Ждём готовности','main',!ok):
      b('duelMkSign',d.signed.includes(me)?'Готово · ждём старта':'Я готов','main',d.signed.includes(me));
    sheet(route,'<div class="mk-lobby"><div class="mk-car">'+arrows[0]+'<div><img alt="" src="'+carPhoto(car)+'"><canvas width="456" height="200" id="mk-car" hidden></canvas>'+desk.garage(draft,'duelMk',mine)+'</div>'+arrows[1]+'</div>'+desk.picker(draft,'duelMk')+
      '<div class="mk-note">Своя машина у каждого · по 10 очков</div>'+
      tuning+(d.bots?.length?action:'')+'<div class="mk-grid">'+participants+'</div>'+(d.bots?.length?'':action)+
      (mine&&trip.state.mine&&desk.space(d)&&!(host&&solo&&ui.pairing)?row(b('share','Пригласить'),b('copy','Ссылка')):'')+
      para(pack.tip+' За срезку вернём на трассу.')+
      (solo?para('Одному доступна тренировка без награды.'):'')+
      (mine?b('duelQuit',host?'Отменить':'Покинуть гонку'):'')+'</div>','duel','Спринт · '+km(path.length)+' · '+d.members.length+'/4');
    preview(car,paint,draft.stripe,draft.kit);
  }
  function edit(id,d,me){
    if(!draft||draft.id!==d.id||d.phase!=='invite')return;
    if(/^duelMkPeek[0-3]$/.test(id)){
      const pid=d.members[+id.at(-1)];
      if(!d.trim[pid])return;
      return ui.styling.open(d.cars?.[pid]??d.model,d.trim[pid],true,()=>{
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
        if(!recipe||draft.car!==car)return panel(latest,me);
        [draft.paint,draft.stripe,draft.kit]=recipe;
        edit('duelMkTune',latest,me);
      });
    }
    let action='tune';
    if(id==='duelGo')action='go';
    else if(id==='duelMkSign')action='sign';
    else if(/^duelMkP\d$/.test(id))draft.paint=Number(id.at(-1));
    else if(/^duelMkS\d$/.test(id))draft.stripe=Number(id.at(-1));
    else if(id==='duelMkCars'){draft.pick=!draft.pick;return panel(d,me)}
    else if(id==='duelMkPrev'||id==='duelMkNext'||/^duelMkCar(?:[0-9]|1[01])$/.test(id)){
      draft.chosen=true;
      desk.setCar(draft,id.startsWith('duelMkCar')?+id.slice(9):(draft.car+(id==='duelMkNext'?1:11))%12);
    }else if(id!=='duelMkTune')return;
    if(action==='tune')panel({...d,signed:d.signed.filter(pid=>pid!==me)},me);
    trip.send({duel:{id:d.id,action,car:draft.car,paint:draft.paint,stripe:draft.stripe,kit:draft.kit,builds:draft.builds}});
  }
  // Two short lines of light along the edges and chevrons on the turn-in.
  // Refresh on distance travelled, not on every render frame.
  let gatePoints=path.gates.map(s=>path.at(s));
  function course(track,active=true){path=track;trip.course?.(active?track:null);gatePoints=path.gates.map(s=>path.at(s))}
  function signs(m,mark,d){
    const next=path.gates.findIndex(s=>s>m+1);
    const i=next<0?path.gates.length-1:next;
    mark({...d,gates:gatePoints},i,gatePoints[i][2]);
    if(d.mode==='Outlaw')return;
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
  const opponents=window.KubachiRaceMotion?.();
  function fire(d){
    const me=trip.state.me,now=trip.now(),fuel=d.fuel?.[me],used=fuel?.used||0;
    if(!p.raceSetup?.nitro||d.out?.[me]||d.finish[me]||p.speed<=2||warning||
      now-(d.recovery[me]||0)<path.freeze||used>=p.raceSetup.nitro||fuel&&now-fuel.at<RaceGarage.cool)return;
    trip.send({duel:{id:d.id,stage:d.stage||0,action:'nitro',shot:used+1}});
  }
  function step(d,dt,f,u,brake,peers,mark){
    const me=trip.state.me,now=trip.now(),elapsed=now-d.start;
    const bots=opponents?.frame(d,path,now,dt,me,p,peers)||[];
    p.nitro=!!d.fuel?.[me]&&now-d.fuel[me].at<RaceGarage.duration;
    const reset=d.recovery[me]||0;
    if(reset>freeze){
      freeze=reset;wake=0;pack.reset();
      const [x,z,a]=d.restarts[me];
      p.car=-1;place(x,z,a);p.car=d.grid[me][3];motion.reset();
      progress=d.meters[me];trip.send();
    }
    const q=path.project(p.x,p.z,d.meters[me]||0);
    warning=q.gap>path.edge||q.m< -12||!!d.off[me];
    progress=warning?d.meters[me]:q.m;
    signs(progress,mark,d);
    const light=d.mode==='Outlaw'?night.frame(d,path,now,progress,peers.concat(bots)):null;
    const hazards=light?.actors||[];
    const field=hazards.length?bots.concat(hazards):bots;
    if(d.phase==='grid'||elapsed<0||now>=d.until||d.finish[me]||d.out?.[me]||now<reset+path.freeze){
      wake=0;pack.reset();p.speed=0;EngineSound.stop();light?.draw();return field;
    }
    // Rubbing doors and spinning an opponent are allowed. A short grace
    // period after a recovery prevents ramming someone who cannot move yet.
    const rivals=now-reset<path.freeze+1300?[]:peers.concat(bots).filter(q=>d.members.includes(q.pid)&&!d.finish[q.pid]&&!d.out?.[q.pid]&&
      now-(d.recovery[q.pid]||0)>path.freeze+1300&&q.car===d.grid[q.pid]?.[3]);
    wake=warning||brake||f<=0?0:path.slipstream(p,rivals,d.meters,progress,dt,wake);
    const racing=!warning&&!brake&&f>0&&(p.airY==null||p.supported);
    pack.step(dt,rivals,progress,d.meters,path.length-progress,racing);
    motion.step(dt,f,u,wake,0,brake,hazards.length?rivals.concat(hazards):rivals);
    pack.after(dt);light?.draw();
    EngineSound.update({driving:true,car:p.car,onGround:p.airY==null||p.supported,speed:p.speed,vmax:p.raceSetup?RaceGarage.top(p.raceSetup,wake,p.nitro,p.passRush):19+2*wake,throttle:abs(f),braking:brake||f*p.speed<0},dt);
    if(!ui.drag)cam.yaw+=atan2(sin(p.a-cam.yaw),cos(p.a-cam.yaw))*min(1,dt*5);
    return field;
  }
  function hud(d,confirm){
    const now=trip.now(),me=trip.state.me,grid=d.phase==='grid',live=!grid&&now>=d.start;
    if(!$('vs-top')){
      play.className='circuit';
      play.innerHTML='<div id="vs-top"><div class="vs-card"><strong id="vs-clock"></strong><span id="vs-goal"></span><div id="vs-line"><i></i></div></div>'+
        round('openChat','Чат с друзьями','chat')+round('face','Камера','look')+b('duelQuit','Выйти')+'</div>'+
        '<div id="vs-count"></div>'+KubachiPace.html+pack.html+
        '<div id="wheel">'+round('duelReset','На трассу','rescue')+(p.raceSetup?.nitro?b('duelNitro','Нитро','rd-nitro'):'')+'<button data-hold="h">Дрифт</button></div>'+
        '<div id="hudbot"><div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+
        round('horn','Сигнал · H','horn')+'<div class="rack">'+hold('s','Тормоз','down')+hold('w','Газ','up')+'</div></div></div>';
    }
    const finished=d.finish[me],rest=path.length-progress;
    const t=ceil((d.until-max(now,d.start))/1000),reset=(d.recovery[me]||0)+path.freeze-now;
    const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};
    const fraction=max(0,min(1,progress/path.length));
    const clock=()=>floor(max(0,t)/60)+':'+String(max(0,t)%60).padStart(2,'0');
    const position=d.practice?'Тренировка':(d.places[me]||1)+' / '+d.members.length;
    text($('vs-clock'),!live?'На старте':finished?'Финиш · '+price(finished):position);KubachiPace.set(p);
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
    // The road, its posts and arrows already show every bend. Words appear
    // only when something is wrong.
    const [X,Z]=path.at(min(path.length,progress+14));
    const wrong=cos(atan2(Z-p.z,X-p.x)-p.a)<-.48&&p.speed>3&&rest>30;
    const notice=grid?(d.mode==='Mayak'?'Собираемся у отеля':'На старт…'):!live?String(ceil((d.start-now)/1000)):
      finished?'Финиш!':reset>0?'Возврат на дорогу':warning?'Вернись на трассу':now<d.start+800?'Поехали!':wrong?'Развернись':'';
    pack.hud($('pack'),!notice&&live&&!finished&&!d.out?.[me]);
    text($('vs-count'),notice);$('vs-count').classList.toggle('digit',notice.length===1);
  }
  function clear(){
    if(lights){
      world.scene.remove(lights);lights.geometry.dispose();lights.material.dispose();lights.dispose?.();lights=null;
    }
    night.clear();pack.clear();opponents?.clear();trip.course?.(null);play.classList.remove('rd-burst');
    lastStrip=-1;progress=freeze=wake=0;warning=false;
  }
  return {night,tip:pack.tip,closeFinish,step,fire,hud,panel,banner,clear,edit,preview,course,colors,names,stripe};
};
