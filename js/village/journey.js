// Telegram Mini App. One character, camera and network session across the whole village.
(async()=>{
  const $=id=>document.getElementById(id),el=$('day'),play=$('play'),canvas=$('land');
  const cloud=KubachiCloud,tg=KubachiTG,T=THREE,{sin,cos,abs,hypot,PI,atan2}=Math;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),diff=(a,b)=>atan2(sin(a-b),cos(a-b));
  const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  let timer;
  function toast(s,ms=3400,compact=false){
    $('notify').classList.toggle('mount-name',compact===true);
    clearTimeout(timer);$('notify').textContent=s;$('notify').hidden=false;
    timer=setTimeout(()=>$('notify').hidden=true,ms);
  }
  const key='kubachi.first-day.v1';
  const [world,remote]=await Promise.all([KubachiHighland(canvas),cloud.boot]);
  const testDrive=tg.testDrive,chaseDemo=tg.param==='chase';
  let startStars=1;
  let local;
  if(!testDrive&&!cloud.active)try{local=JSON.parse(localStorage.getItem(key))}catch{}
  const data=Object.assign({silver:0,bought:[],wins:[],dance:0,records:[],splits:[],days:0},remote||local);
  const farm=data.farm||={},d=data.town||={};
  d.trust||=[0,0,0];d.level||=[0,0,0];d.seconds||=0;farm.veg||=0;
  const h=data.highland||={day:1,hour:9.5,rep:0,look:0,auto:0,own:[0],tune:{},paint:{},wear:{},business:[],metal:0,orders:0,skill:0};
  let demoModel=tg.param==='tesla'?11:tg.param==='gate'?7:0;
  if(testDrive)Object.assign(h,{hero:1,auto:demoModel,own:[demoModel],focus:'free',hour:13});
  const save=()=>{if(testDrive)return;if(cloud.active){cloud.queue(data);return}try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('На устройстве нет места для сохранения')}};
  const ping=()=>tg.pulse(),credit=(sum,text)=>{data.silver+=sum;save();ping();toast(text+(sum?' · +'+sum+' ✦':''))};
  const memory=KubachiMemory(data),friend=(i,n,s)=>memory.remember(i,n,s);
  const news=KubachiNews(h,save,friend);
  const story=KubachiStory(data,friend,save),q=story.q;
  const names=['Базарная площадь','Мархарай','Акайла-кала','Семейный дом','Школа','Отель «Кубачи»','Комбинат','Верхняя мечеть','Джума','Смотровая','Родник','Мастерская','Лавка','Свадьба на базаре','Соседи','Подъём к башне','В кругу','Каменный мост','Вид на старое село','Вид на мечеть'];
  const spots=world.atlas.spots.map(a=>[a[0],a[1],a[3]*PI/180]);
  spots[1]=KubachiCafe.approach;
  spots[3]=KubachiPlot.points.home;
  spots[7][2]=-.335;spots[8][2]=-1.044;
  spots[5][2]=1.67;spots[4]=[-182,21.54,2.08];spots[2]=[101.25,92.3,1.25];spots[0]=[-8.72,13.44,2.13];
  // Start on the shoulder with a clear run past the corner on the tower road.
  spots.push([54.73,44.56,-2.58],[-8.1,.25,2.65-PI],[-12.32,20.42,2],[-500,850,-.76],[-571,-293,-1.124]);
  spots[13]=[-10.3,7.81,-64*PI/180];
  const cars=['ВАЗ-2107','ВАЗ-2114','Приора','Нива','Toyota Camry','Land Cruiser','Lexus RX','УАЗ-469','Газель','Mercedes W124','Alfa Romeo Giulia','Tesla Roadster'];
  const price=[0,2400,3800,3600,8400,12600,13900,2900,5200,6700,68000,250000];
  const customName=value=>{
    if(typeof value!=='string')return '';
    const name=value.trim().replace(/\s+/g,' ').normalize('NFC');
    return name.length<=24&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’‑-]*$/u.test(name)?name:'';
  };
  const p={hero:h.hero||0,heroName:h.hero?customName(h.heroNames?.[h.hero]):'',x:spots[0][0],z:spots[0][1],a:spots[0][2],speed:0,car:-1,look:h.look,action:'',ride:'',paint:0,inside:0};
  p.farm=farm;p.news=news;
  p.canRestoreCar=i=>i===h.auto&&h.own.includes(i)&&!p.inside&&!p.wanted&&!p.stolen;
  const cam={yaw:p.a,pitch:.015};
  const navigation=KubachiNavigator(p,world.atlas.roads);
  const driveView=KubachiDriveView.create(cam,p),viewControls=KubachiDriveView.controls(driveView,cam,play);
  const dist=(x,z)=>hypot(p.x-x,p.z-z),distance=i=>dist(...spots[i]);
  const closest=()=>spots.reduce((best,a,i)=>distance(i)<distance(best)?i:best,0);
  const S={},ctx={S,T,weather:world.weather,scenery:world.scenery,studio:world.studio,renderer:world.renderer,hero:world.person(p.look,0,p.hero),V:{}};
  let meetingRequest=0;
  let opened='',cleanup,marker=null,run,partner,peers=[],touchX=0,touchY=0,drag,keys=new Set(),driveKeys=new Set(),touches=new Map(),boostSlides=new Set(),lastHUD='',lastMove=0;
  let sprint=false,guided=false;
  const icons={
    shield:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6zM8 12l3 3 5-6',
    gem:'M2 9l5-6h10l5 6-10 13zM2 9h20M12 3L8 9l4 13 4-13z',
    leaf:'M20 3C17 6 8 3 5 10c-4 11 12 13 14 2zM3 22l12-12',
    shop:'M4 12v9h16v-9M2 9l2-6h16l2 6q-2 6-7 1-3 5-6 0-5 5-7-1zM10 21v-6h4v6',
    link:'M14 2 4 14h7l-1 8 10-12h-7z',
    menu:'M4 6h16M4 12h16M4 18h16',
    quit:'M10 4H4v16h6m-2-8h12m-5-5 5 5-5 5',
    rescue:'M4 12a8 8 0 1 1 2.3 5.7M4 5v7h7M12 8v4l3 2',
    tune:'M3 6h4m4 0h10M3 18h10m4 0h4M9 4a2 2 0 1 0 .01 0M15 16a2 2 0 1 0 .01 0M3 12h10m4 0h4M15 10a2 2 0 1 0 .01 0',
    moon:'M19 14A8 8 0 0 1 10 4a8.5 8.5 0 1 0 9 10ZM17 3v6m-3-3h6',
    dance:'M9 17V5l11-2v12M9 17a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0M9 9l11-2',
    road:'M7 21 9 3m8 18L15 3M12 4v3m0 4v3m0 4v3',
    x:'M6 6l12 12M6 18 18 6',
    downshift:'M2 18c5 0 1-4 5-4m-1 8c5 0 2-5 6-5M8 10l2-6h9l2 6v5H8zM8 10h13M10 15v2m9-2v2',
    throttle:'M5 12L12 5L19 12M5 19L12 12L19 19',brake:'M5 9L12 16L19 9',
    drift:'M5 11V8L7.2 4H16.8L19 8V13H5ZM5 8H19M7 10.5H8M16 10.5H17M6 13V14M18 13V14M7 16Q12 17 7 19T7 22M17 16Q22 17 17 19T17 22',
    horn:'M3 10h4l9-5v14l-9-5H3zM6 14l1 5h3l-1-4M19 9q2 3 0 6M21 6q4 6 0 12',
    radio:'M3 8h18v12H3zM3 8l15-5M8 11.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M14 13h4M14 16h3',
    phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 5h4M11 19h2',
    chat:'M4 18a9 8.5 0 1 1 5 2L3 22zM8 12h.24M12 12h.24M16 12h.24',
    swim:'M2 18q2 2 5 0t5 0 5 0 5 0M2 14q2 2 5 0t5 0 5 0 5 0M5 14l7-6-4-3-4 2M12 8l4 6M20 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    sprint:'M17 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 0 1 17 4ZM4.8 10l3.3-3 4.6.8 3.5 4.2 4.2-.9M12.7 7.8l-3.3 5.1 5 2.5.9 5.8M8.1 15.4l-1.7 2.9-4.5-.5',
    garage:'M2 20V7l10-5 10 5v13M5.5 18v-4l1.4-1.2 1.4-3.6h7.4l1.4 3.6 1.4 1.2v4zM7 12.8h10M8.3 15.5H9m6 0h.7M7 18v2m10-2v2',
    hero:'M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2z',
    people:'M9 12a4 4 0 1 0-.01 0M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M16 4a4 4 0 0 1 0 8m2 3q4 1 4 6',
    house:'M2 11L12 3l10 8M5 9v12h5v-7h4v7h5V9',
    idCard:'M4 5h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM9 5V3h6v2M14 11h5m-5 4h4M10 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 18v-1a3 2 0 0 1 6 0v1',
    map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
    pin:'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
    auto:'M4 11l2-6h12l2 6M4 11h16l2 3v5H2v-5zM6 15h2m8 0h2M5 19v2m14-2v2',
    up:'M4 16l8-8 8 8',down:'M4 8l8 8 8-8',left:'M11 4l-8 8 8 8M3 12h18',right:'M13 4l8 8-8 8M21 12H3',
    jump:'M12 20V4M4 12l8-8 8 8',
    horse:'M5 21c0-3.8 4.1-5.2 5.2-8.1L5 15.8l-2.8-2.4 4-6.2L9 5.4 8.4 2l4.4 2.1C19 4.8 21 11.4 21 21M12.8 4.1c4.9 3 5.2 9.9 4.2 13.3M8.1 9l.4-.2M4 11l2.8 3.4',
    gallop:'M5 11l7-6 7 6M5 18l7-6 7 6',
    talk:'M3.5 4.5h12V13H9l-3.5 3v-3h-2zM18.5 8.5h2V17h-2v3L15 17h-4.5',
    flag:'M5 22V3M5 4q4-2.500 7.500 0T20 4v9.500q-4 2.500-7.500 0T5 13.500M12.500 4v9.500M5 9q4-2.500 7.500 0T20 9',
    door:'M5 21V3h11v18M3 21h18M12.500 11.500v1.500M16 6h3v15',
    camera:'M4 8h4l2-3h4l2 3h4v11H4ZM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Z',
    jobs:'M4 8h16v11H4ZM9 8V5h6v3M4 13h16',
    hand:'M8 13V5.500a1.500 1.500 0 0 1 3 0V11m0-6.500a1.500 1.500 0 0 1 3 0V11m0-5a1.500 1.500 0 0 1 3 0v8q0 7-6 7-4 0-6-4l-2.300-4a1.600 1.600 0 0 1 2.600-1.800L8 13',
    bag:'M5 8h14l1 13H4ZM8.500 11V7a3.500 3.500 0 0 1 7 0v4',
    cup:'M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6ZM17 10h1.500a2.500 2.500 0 0 1 0 5H17M8 3v3m4.500-3v3',
    look:'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
  };
  const icon=(k,size=22)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
  const b=(id,label,cls='',off=false)=>'<button data-go="'+id+'" class="'+cls+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const row=(...a)=>'<div class="row">'+a.join('')+'</div>',list=(...a)=>'<div class="list">'+a.join('')+'</div>';
  const wallet=()=>'<b>'+data.silver+' ✦</b>',para=x=>'<p>'+x+'</p>';
  let mouseAnchor=null,lookUntil=0,mouseCaptured=false;
  const looking=()=>!!drag||performance.now()<lookUntil;
  const grips=new Map(),taps=new Map();
  let freeCursor=false,lockPending=false,lockRetry=0,mouseHint=false;
  function unlockMouse(){
    mouseAnchor=null;
    if(document.pointerLockElement===canvas){mouseCaptured=false;document.exitPointerLock?.()}
  }
  function releaseInputs(keepMouse=false){
    mouseAnchor=null;lookUntil=0;cam.eyeYaw=cam.eyePitch=0;
    if(keepMouse!==true)unlockMouse();
    driveView.clear();grips.clear();taps.clear();
    keys.clear();touches.clear();boostSlides.clear();driveKeys.clear();showHolds();
    touchX=touchY=0;drag=null;if($('stick'))$('stick').firstChild.style.transform='';
  }
  function reset(){EngineSound.stop();releaseInputs(true);p.speed=p.turn=0}
  // Keep room clocks and other drivers authoritative. Only private simulation
  // can be suspended entirely. A normal sheet resets the drivetrain on open.
  const sharedRace=()=>live.festival.driving||duel.active();
  const linkedMotion=()=>sharedRace()||p.ride||convoy.active();
  let pauseState=null,pendingMap=false;
  function resumeGame(){
    if(!pauseState)return;
    const {box,chart,views}=pauseState;
    views?.dispose();chart?.dispose();
    pauseState=null;opened='';tg.back(null);
    box.close?.();el.replaceChildren();el.hidden=true;play.hidden=false;$('tags').hidden=false;
    releaseInputs();meter.reset();last=performance.now();world.device.clear();lastHUD='';
    EngineSound.setMuted(!!h.quiet);hearYard();live.wake();
  }
  // M, the navigator and the wheel use exactly the same atlas as Escape.
  function openPage(page){
    if(pauseState)return;
    if(opened)close(page);
    pauseGame(page);
  }
  const nearestSpot=()=>spots.reduce((i,_,j)=>((j<=11||j===17)&&distance(j)<distance(i))?j:i,0);
  function pauseGame(direct=''){
    if(!loaded||opened||custody.active||play.hidden||document.hidden)return;
    meetingRequest++;
    radio.close();ring.hide();releaseInputs();paneTap=null;
    window.dispatchEvent(new Event('kubachi-menu-pause'));
    const racing=sharedRace(),online=!!(live.active||trip.state);
    const box=document.createElement('dialog');
    box.id='pause-menu';box.setAttribute('aria-labelledby','pause-title');
    box.setAttribute('aria-describedby','pause-note');
    const note=racing?'Заезд продолжается':
      p.ride?'Водитель продолжает поездку.':convoy.active()?'Погоня продолжается.':
      online?'В селе время идёт':'Игра остановлена';
    const action=(key,label,symbol)=>'<button data-pause="'+key+'">'+icon(symbol,20)+label+'</button>';
    function context(){
      const here=nearestSpot();
      const set=(selector,text)=>{
        const node=box.querySelector(selector);
        if(node.textContent!==text)node.textContent=text;
      };
      set('.pause-time',timeText(racing||p.ride?p.hour:undefined));
      set('.pause-weather',world.weather.label(true));
      set('.pause-near span',names[here]+' · '+KubachiPauseMap.distance(distance(here)));
    }
    box.innerHTML=`
      <div class="pause-head">
        <i aria-hidden="true"></i><strong>Кубачи RP</strong>
        <span class="pause-time"></span>
        <span class="pause-weather"></span>
        ${wallet()}
      </div>
      <div class="pause-title">
        <h2 id="pause-title">Пауза</h2>
        <p id="pause-note">${note}</p>
      </div>
      <div class="pause-links">
        <button data-pause="continue" autofocus>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 3Q4 1 6 2L18 9Q20 10 18 11L6 18Q4 19 4 17Z"/></svg>
          Продолжить<kbd>Esc</kbd>
        </button>
        ${racing?action('help','Управление','book')+action('sound','','tune'):
          action('map','Карта и игроки','map')+action('settings','Настройки','tune')}
        ${racing?'<p id="pause-help" hidden>'+(p.horse?'W — галоп, A и D — поворот, S — замедлиться.':'WASD — движение, Shift — ручник, V — камера, B — взгляд назад.')+'</p>':''}
      </div>
      <div class="pause-near"><small>Ближайшее место</small><span></span></div>
      ${KubachiPauseMap.markup}
    `;
    context();
    const sound=box.querySelector('[data-pause=sound]');
    function soundLabel(){
      if(sound)sound.innerHTML=icon('tune',19)+(h.quiet?'Включить звук':'Убрать звук');
    }
    soundLabel();
    box.onclick=e=>{
      const id=e.target.closest('[data-pause]')?.dataset.pause;
      if(!id||pauseState?.box!==box)return;
      if(id==='help'){$('pause-help').hidden=!$('pause-help').hidden;return}
      if(id==='sound'){h.quiet=!h.quiet;save();soundLabel();return}
      if(id==='map'||id==='settings')return pauseState.views.open(id);
      resumeGame();
    };
    const back=()=>pauseState?.views.back();
    box.oncancel=e=>{e.preventDefault();back()};
    pauseState={box};opened='pause';
    if(online&&!linkedMotion()&&p.airY==null){p.speed=p.turn=0;live.wake();trip.send()}
    EngineSound.setMuted(true);voice.stop();inspector.stop();hearYard();
    $('notify').hidden=$('tags').hidden=play.hidden=true;
    el.dataset.mode='pause';el.replaceChildren(box);el.hidden=false;
    if(box.showModal)box.showModal();else box.setAttribute('open','');
    pauseState.chart=KubachiPauseMap({box,p,atlas:world.atlas,spots,names,navigation,context,
      course:live.festival.course||duel.course,locked:racing||!!run,
      target:()=>run?.finish??(racing?null:marker),
      choose(id,x,z){
        if(run||sharedRace())return;
        if(id==='pin'){spots.pin=[x,z,0];names.pin='Моя метка'}
        marker=id;lastHUD='';
        if(direct&&id!=null)queueMicrotask(()=>{if(pauseState?.box===box)resumeGame()});
      }});
    const goal=activeGoal();
    const suggested=!racing&&!run&&goal?.at!=null&&spots[goal.at]?goal:null;
    pauseState.views=KubachiPauseViews({suggested,box,data,chart:pauseState.chart,p,h,live,party:()=>peers,trip,cloud,social,club,
      spots,names,cars,world,tg,inVehicle,stationLinks,distance,b,icon,html,locked:racing||!!run,
      direct,apply:activity,leave(id){resumeGame();act(id)},resume:resumeGame});
    if(direct)pauseState.views.open(direct);
    tg.back(back);
  }
  function close(next){
    meetingRequest++;
    if(pauseState)resumeGame();
    const wasChat=opened==='chat';
    if(opened==='liveWorld'&&!live.active)live.cancelEntry();
    if(opened==='fruit')p.gardenView=null;
    if(opened==='decor')p.preview=null;
    if(opened==='yard')court.hide();
    dismiss();
    if(S.circle)partner=null;
    if(opened==='cafeTale'&&next!=='cafeTale')voice.stop('cafe');
    if(opened==='heroes')voice.stop('cast');
    if(opened==='family')voice.stop('family');
    tricks=inviteMenu=false;cleanup?.();cleanup=null;S.circle?.cleanup();opened='';el.innerHTML='';el.hidden=true;play.hidden=false;
    const coast=p.car>=0&&(next==='chat'||wasChat||p.wanted&&trip.state?.chase?.phase==='live')?p.speed:0;
    $('tags').hidden=false;reset();p.speed=coast;lastHUD='';tg.back(null);
  }
  function panel(id,content){
    unlockMouse();close(id);opened=id;el.hidden=false;play.hidden=true;$('tags').hidden=true;document.querySelector('.so-alert')?.setAttribute('hidden','');
    el.dataset.mode=id==='circle'?id:'sheet';el.innerHTML=content;tg.back(close);
  }
  function sheet(title,content,id='sheet',over='Кубачи  /  '+wallet()){
    const expanded=id==='duel'&&opened===id?el.querySelector('.air-fold[open]')?.dataset.fold:null;
    if(id==='hotel'||id==='lane'||id==='lanes'||id==='villageClub'||id==='liveWorld'){clearTimeout(timer);$('notify').hidden=true}
    if(id==='crew'&&$('notify').textContent.startsWith('Вместе ✓'))$('notify').hidden=true;
    panel(id,'<section class="sheet"><div class="bar"><span class="over">'+over+'</span>'+b('close','×')+'</div>'+(title?'<h2>'+title+'</h2>':'')+content+'</section>');
    if(expanded)for(const group of el.querySelectorAll('.air-fold'))if(group.dataset.fold===expanded)group.open=true;
  }
  const space=KubachiPersonalSpace(world,p,ping);
  const walk=KubachiWalk(world,p,space);
  function stopAction(){
    // Leave the player where the last step landed. A teleport will
    // immediately replace this pose with the destination.
    const pose=world.floorFrame?.poses.get(p);
    if(p.action==='dance'&&pose){p.x=pose.x;p.z=pose.z;p.a=pose.a}
    if(p.reply)skipBeat=p.reply.at;
    p.action=p.duet=p.offer=p.pass='';p.prank=p.reply=null;tricks=inviteMenu=false;
  }
  const fleet=KubachiFleet(h,p,save,toast);
  const park=KubachiParking(world,p,h,fleet,cam,toast);
  const marsh=window.KubachiMarsh;
  const recovery=marsh?.rescue(p,world,toast);
  let rescuers=[];
  const engine={driving:true,onGround:true};
  function vehicleHit(kind,severity,x,z,at){
    window.EngineSound?.impact?.(kind,severity);
    if(p.passengers?.length){
      lastImpact={at:trip.now(),force:Math.min(90,severity),type:Math.max(0,['car','wall','landing','person'].indexOf(kind))};
      pendingImpact=true;
    }
    if(p.duelling)return;
    fleet.hit(kind,severity,x,z,at);
    if(run){run.bumps++;if(!run.foot&&jobs[run.i].cargo&&run.bumps<=5)toast('Удар −15 ✦ · За груз осталось '+(75-15*run.bumps)+' ✦')}
    ping();
  }
  const motion=KubachiDriveMotion(world,p,vehicleHit,(a,b,speed)=>roadside.contact(a,b,speed));
  const voice=KubachiVoices(p,h,save);
  world.acting=voice.acting;
  const benches=KubachiKnitting(T,world,p,h,cam,voice,toast,save);
  world.benches=benches;
  function spoken(role,text,group='street'){
    voice.neighbour(role,text,{group});
  }
  const roadside=KubachiRoadside(world,p,motion,(msg,ms)=>{if(!law.rank()&&!run)toast(msg,ms)},voice);
  const inspector=KubachiInspector(()=>h.quiet,voice);
  const custody=world.arrest=KubachiArrest(T,world,p,inspector);
  let detained;
  function arrestScene(stars,fine,subject){
    if(custody.active)return;
    voice.stop();
    const viewer=!!subject,seized=viewer||p.stolen;
    if(opened)close();
    detained=subject||p;
    detained.detained=true;detained.hour=sharedStreet.hour(h.hour);
    detained.floor=p.floor;
    p.roadTrap=null;p.patrol=null;p.wanted=0;p.ride='';p.chopper=null;
    cam.driver=cam.show=false;cam.shot=null;
    reset();motion.reset();walk.reset();marker=run=null;
    play.hidden=$('tags').hidden=$('notify').hidden=true;
    if(!viewer){
      data.silver-=fine;news.note('fine');save();
    }
    const stopTakes=custody.start(stars,fine,seized,()=>{
      p.stolen=p.detained=p.patrolRide=false;p.flatMask=0;p.car=-1;p.speed=p.lift=0;
      play.hidden=$('tags').hidden=false;lastHUD='';detained=null;
      walk.reset();motion.reset();trip.send();
    },viewer,detained,!!testDrive);
    if(!viewer)convoy.settle('caught',{stars,fine,stopTakes});
    trip.send();ping();
  }
  const caughtHere=stars=>arrestScene(stars,Math.min(data.silver,stars*40));
  function report(text,ms,cue){
    if(cue){
      if(['owner','arrest','radio','scene','lane'].includes(voice.busy)||custody.active)return;
      const words=text.replace(/^Инспектор · /,'');
      if(voice.find('cop',words))voice.speak('cop',words,{group:'radio',pid:'patrol',fallback:()=>toast(text,ms)});
      else return toast(text,ms);
      if(!voice.captions())return;
    }
    toast(text,ms);
  }
  const law=KubachiPursuit(world,p,motion,report,(stars,target)=>{
    if(target&&convoy.active()&&convoy.leader())convoy.settle('caught',{stars,target,fine:stars*40});
    else caughtHere(stars);
  });
  p.incident=KubachiWeddingIncident(world,p,(npc,car)=>{
    if(car===p&& !custody.active)law.raise('Наезд на свадьбе');
  },line=>{
    const words=line.match(/«(.+)»/)?.[1];
    if(!words)return toast(line);
    if(law.rank()||inspector.speaking)return;
    voice.neighbour('mask',words,{group:'joke'});
  });
  function demoMenu(){
    if(!chaseDemo)return;
    sheet('Выбери погоню',para('Нажми «Угнать» у двери. Скройся за домами. После угона дороги под наблюдением минимум две минуты. Объезжай посты и уходи из поля зрения. Когда слежка закончится, спрячься до конца поиска.')+
      list(...['Пеший патруль','УАЗ','Перехват и шипы','Частые заслоны','Блокада'].map((name,i)=>
        b('wantedStart'+(i+1),'<span style="color:var(--sun)">'+'★'.repeat(i+1)+'</span> '+name)))+
      para('Выбор уровня вернёт к машине. На скорости веди палец с газа на «Дрифт», удерживая поворот. На клавиатуре используй Shift.')+
      row(b('close','Продолжить','main')),'demo','Стенд · без сохранений');
  }
  let bait,selectedCar;
  function removeBait(){if(bait)motion.remove(bait);bait=null}
  function scenario(shared=false){
    if(chaseDemo){
      law.clear();inspector.stop();run=null;
      for(const c of [...motion.traffic()])if(!c.police)motion.remove(c);
    }
    if(!chaseDemo&&!shared&&(run||trip.state||law.rank()||p.inside||p.climb||p.hit))return toast('Закончи текущую поездку и выйди на улицу');
    close();marker=null;p.car=-1;p.stolen=false;
    const x=59.596,z=-17.549,a=-2.5823;
    removeBait();
    place(x-1.84*sin(a),z+1.84*cos(a),a-PI/2);
    world.orderCar(0);
    bait=motion.spawn(8001,x,z,a,0);bait.paint=1;
    spoken('blue',KubachiRoadLines.owner);
  }
  // Distinguish the local simulation from shared street copies and live
  // drivers. Only their authoritative owner can release a network car.
  let thefts=0,claiming=false,lastTaken=0;
  const displays=[],missing=new Map();
  function displayCars(actors){
    displays.length=0;
    const now=performance.now();
    for(let i=actors.length-1;i>=0;i--){
      const c=actors[i];
      if(!(c.car>=0)||c.forSale||!(/^(market-car-|clan-car|clan-parked|service-bay|recover-niva)/.test(c.pid)))continue;
      if(missing.has(c.pid)){
        if(missing.get(c.pid)>now||dist(c.x,c.z)<9){actors.splice(i,1);continue}
        missing.delete(c.pid);
      }
      if(dist(c.x,c.z)<6)displays.push(c);
    }
  }
  function takeTarget(){
    if(run||p.car>=0||p.inside||p.ride||p.horse||p.hit||p.action||p.climb||cam.survey||deals.onFoot()||claiming)return;
    let best=law.nearby(),gap=best?dist(best.x,best.z):5;
    function consider(c){
      const d=dist(c.x,c.z);
      if(d<gap&&law.canTake(c,true)){best=c;gap=d}
    }
    const privateTrip=trip.state&&!trip.state.village;
    for(const c of street)if(c.car>=0&&c.districtId&&c.netOwner&&dist(c.x,c.z)<5)
      consider({...c,takeKind:'street',privateTrip:!!privateTrip});
    for(const c of displays)consider({...c,display:c,vacant:true});
    for(const u of privateTrip?peers:live.people){
      const snapshot=u.net||u.to||u;
      if(u.stale||u.away||u.far||u.inside||u.ride||u.riding||u.busSeat||snapshot.sale||snapshot.racing)continue;
      const parked=u.car<0,v=parked?u.park:u;
      if(!v||v.car<0||dist(v.x,v.z)>=5)continue;
      consider({x:v.x,z:v.z,a:v.a,car:v.car,speed:v.speed??v.velocity?.[0]??0,lift:v.lift,
        // A car parked by a member of our public party is drawn by
        // trip.frame, while its claim still uses the village seat.
        pid:parked?'park-'+(u.together&&u.partyPid||u.pid):u.pid,police:v.patrolRide?'uaz':undefined,
        netOwner:u.pid,takeKind:parked?'park':'driver',privateTrip:!!privateTrip,vacant:true});
    }
    return best;
  }
  async function requestTheft(){
    if(claiming)return;
    const c=selectedCar;
    if(!c?.takeKind&&!c?.display)return steal();
    if(!law.canTake(c,true))return toast('Подойди к двери машины');
    if(c.display){
      if(!displays.includes(c.display)||!steal(false,null,c))return;
      c.display.missingUntil=performance.now()+120000;
      missing.set(c.pid,c.display.missingUntil);
      world.unpark(c);return;
    }
    claiming=true;
    try{
      const state=c.privateTrip?trip.state:null;
      const vehicle=await cloud.api('takeCar',{room:state?.room,seat:state?.me||live.seat,
        peer:c.netOwner,kind:c.takeKind,slot:c.districtId,car:c.car});
      if(c.takeKind==='street')sharedStreet.claim(c);
      if(c.takeKind==='park')world.unpark(c);
      if(!p.inside&&!p.ride&&p.car<0&&!run){
        if(opened)close();
        steal(false,null,{...c,...vehicle,speed:0});
      }
    }catch{toast('Машина уже недоступна. Подойди ближе и попробуй ещё раз')}
    finally{claiming=false;lastHUD=''}
  }
  function receiveTheft(){
    const r=p.theftNotice;p.theftNotice=null;
    if(!r||r.at<=lastTaken)return;
    lastTaken=r.at;
    if(r.kind==='street'){
      const c=sharedStreet.findSource(r.slot);
      if(c&&c.car===r.car){
        if(c.dispute)roadside.end();
        law.retire(c);
      }
    }else{
      const match=c=>c?.car===r.car&&hypot(c.x-r.x,c.z-r.z)<10;
      if(p.car>=0&&match(p)&&!p.ride&&!p.saleDemo&&!p.clubSale&&!p.duelling){
        const spot=doorSpot(p);
        p.speed=0;inCar(false);
        if(p.car>=0){
          stopAction();reset();motion.reset();walk.reset(spot?.y);
          Object.assign(p,{...spot,car:-1,stolen:false,patrolRide:false,scars:null,damage:null,flatMask:0});
          cam.driver=cam.show=false;
        }
        p.hiredCab=p.marketDemo=p.clubCar=false;
      }else if(!match(p.park))return;
      park.forget();toast('Машину угнали · твой гараж сохранён');
    }
    live.wake();trip.send();lastHUD='';
  }
  function steal(shared=false,bus,claimed){
    const c=claimed||bus||(shared?bait:selectedCar);
    const from={x:p.x,z:p.z},cop=c?.police==='uaz',id=c===bait?'blue':c?.id%2?'gold':'blue';
    const owner={pid:'owner'+(++thefts),x:p.x,z:p.z,look:c?.look??2,profile:c?.profile||0,police:cop?'officer':undefined};
    if(run||!law.take(c,chaseDemo?startStars:shared?4:3,c?.vacant?null:owner,!!bus||!!claimed)){toast('Подойди к двери медленной машины');return false}
    if(c===bait)bait=null;
    if(c.dispute)roadside.end();
    p.kit=c.kit||0;p.livery=c.livery||0;
    stopAction();reset();walk.reset();motion.reset();
    voice.stop();inspector.stop();play.hidden=true;
    if(!chaseDemo)news.note(cop?'patrol':'theft');
    p.flatMask=0;p.patrolRide=cop;
    p.marketDemo=false;p.loanDamage=fleet.borrow(c.car);p.stolen=true;p.car=c.car;p.paint=c.paint;p.x=c.x;p.z=c.z;p.speed=0;
    p.a=c.a;motion.reset();
    if(c.vacant){play.hidden=false;live.wake()}
    else{
      detained=p;
      const role=cop?'cop':id,words=law.protest(role);
      voice.warm(role,words);
      custody.seize(owner,from,()=>{
        voice.neighbour(role,words,{group:'owner',pid:owner.pid});
      },()=>{detained=null;play.hidden=false;lastHUD='';trip.send()});
    }
    cam.driver=cam.show=false;cam.yaw=p.a=c.a;cam.pitch=.015;
    EngineSound.preload(p.car);
    selectedCar=null;lastHUD='';trip.send();ping();return true;
  }
  const music=ctx.yardMusic=KubachiYardMusic(()=>trip.songTime());
  let weddingLevel=0;
  const radio=KubachiRadio(EngineSound,()=>h.quiet,()=>{
    h.quiet=false;EngineSound.setMuted(false);hearYard();music.unlock();save();
  },()=>trip.radioNow(),()=>trip.send(),cloud.profile,()=>h.dealLog?.[0]);
  function hearYard(){
    const chapter=S.circle;
    // Two speaker stacks either side of the keyboard, in listener space.
    const speakers=[-2.305,2.305].map(u=>{
      const x=-6+.898794*u+.438371*5.21-p.x,z=-1+.438371*u-.898794*5.21-p.z;
      const d=hypot(x,z,1.2,Math.max(0,(p.footY??p.airY??0)-2));
      return {d,pan:(z*cos(cam.yaw)-x*sin(cam.yaw))/d};
    });
    const festivalRide=p.fest||p.ride&&remotePeer(p.ride)?.fest;
    const near=chapter?.song?0:festivalRide?14:Math.min(...speakers.map(s=>s.d));
    const tuned=(p.car>=0||!!p.ride)&&!!radio.audible;
    weddingLevel=tuned?0:clamp((53-near)/37,0,1);
    music.update(near,!!h.quiet||!!pauseState,!!(p.inside||chapter&&!chapter.song||document.hidden||custody.active||p.incident.active()||!loaded),chapter?.song||festivalRide?null:speakers,!!voice.busy||inspector.speaking,tuned);
  }
  let checkParking=false,lastDriver,rideShade=false,rideLinked=false;
  function recoveryView(driver){
    // Keep the passenger HUD and exit available throughout a long outage.
    // A real reconnect starts a new shot at the driver's confirmed pose.
    const fresh=driver?.rejoined&&performance.now()-driver.rejoined<150;
    // A newly boarded passenger can inherit a stale pedestrian sample.
    // Cut and announce recovery only after the first healthy ride frame.
    const lost=driver&&(driver.rideSilence>2.15||fresh||driver.stale);
    const cover=!!(lost&&rideLinked);
    if(!lost)rideLinked=!!driver;
    if(fresh&&rideShade)canvas.style.transition='none';
    if(cover!==rideShade){
      rideShade=cover;
      canvas.style.transition=cover&&fresh?'none':'opacity .21s ease';
      canvas.style.opacity=cover?'0':'';
      if(!cover&&driver)toast('Связь с водителем восстановлена');
    }
    if(fresh&&!drag){cam.yaw=driver.a;cam.carArm=null}
  }
  function place(x,z,a,surface,keepPark=false){
    meetingRequest++;
    p.horse=0;
    lastDriver=p.rideOrigin=p.rideVehicle=null;p.rideConfirmed=p.rideInstant=false;p.pedal=0;
    if(p.inside===8)hotel.clear();
    if(p.inside===22)kin?.forget();
    p.withdraw=0;p.gateStep=null;p.gardenPull=0;p.drawStep=null;p.bucketFull=p.drawTime=p.drawAt=p.wellLid=0;p.orchardSeat=0;p.teaAt=p.teaLift=0;
    benches.stop();if(!keepPark)park.forget();roadside.end();
    if(run){run=null;toast('Перемещение прервало испытание')}
    p.climb=null;cam.fish=null;cam.survey=cam.zoom=cam.hill=false;
    checkParking=p.car>=0;
    motion.reset();walk.reset(surface);cam.walkY=null;
    if(p.inside===10)coffee.leave();
    stopAction();reset();p.inside=0;p.ride='';p.x=clamp(x,-2199,1399);p.z=clamp(z,-2199,1199);p.a=cam.yaw=a;cam.pitch=.015;cam.driver=false;cam.show=dist(-6,-1)<4.25;
    world.request(p.x,p.z);trip.send();lastHUD='';
  }
  function travel(i,driving=false){
    marker=null;
    if(run){run=null;toast('Маршрут прерван')}
    close();p.marketDemo=false;p.stolen=false;p.car=driving&&i!==16?h.auto:-1;p.paint=h.paint[h.auto]||0;p.kit=p.car>=0?h.kits?.[p.car]||0:0;p.livery=p.car>=0?h.livery?.[p.car]||0:0;
    place(...(driving&&i===15?[24.8,29.85,.5435]:driving&&i===1?KubachiCafe.parking:driving&&i===3?KubachiPlot.points.parking:driving&&i===0?[-18.8,7.58,.454]:i===1&&!driving?live.arrivalPoint(spots[1],false):spots[i]));
    if(i===0&&!driving&&(trip.state||live.active)){
      const team=trip.state;
      const group=team?team.peers:live.people;
      const me=team?.me||live.seat;
      const slot=group.filter(q=>q.pid<me).length;
      const [u,v,a]=spots[0];
      const visitors=team?group.concat(live.people.filter(q=>!q.together)):group;
      // Give simultaneous visitors different destinations even before their first update.
      for(let j=0;j<35;j++){
        const n=(j+slot)%35,x=u+[0,1,-1,2,-2,3,-3][n%7]*1.23,z=v+Math.floor(n/7)*1.18;
        if(visitors.some(q=>!q.stale&&!q.away&&!q.inside&&hypot(q.x-x,q.z-z)<(q.car>=0?2.8:.86)))continue;
        if(world.ready(x,z)&&!world.pass(p,x,z))continue;
        if(n)place(x,z,a);
        break;
      }
      live.wake();
    }
    if(i===3)court.clear();
    if(i>=18)panorama(i);
    if(i===16&&trip.state){
      const slot=trip.state.mine?0:1+[trip.state.me,...trip.state.peers.filter(u=>!u.host).map(u=>u.pid)].sort().indexOf(trip.state.me);
      const a=2.65-PI+[0,PI,PI/2,-PI/2,PI/4,-PI/4,3*PI/4,-3*PI/4,PI/8,-PI/8][slot];
      place(-6-2.5*cos(a),-1-2.5*sin(a),a);
    }
    delete h.guest;
    if(i===16)world.loadWedding().catch(()=>toast('Свадьба не загрузилась. Повтори вход.'));
    if(i===2&&!data.tower||i===5&&!data.hotel){data[i===2?'tower':'hotel']=true;credit(120,'Первый визит')}
  }
  const keep=KubachiTower;
  function panorama(index){
    cam.survey=true;cam.zoom=false;cam.hill=index>=18?index:0;
    cam.yaw=index===18?-.76:index===19?atan2(-911-p.z,-290-p.x)+.02:.934;
    cam.pitch=index===18?.119:index===19?.16:.397;
  }
  async function ascend(dir){
    close();
    if(dir>0&&(!keep.near(p)||keep.roof(p)))travel(2);
    try{await world.loadTower()}catch{return toast('Башня не загрузилась. Попробуй ещё раз.')}
    if(!keep.near(p)||p.climb||opened)return;
    marker=null;stopAction();walk.reset();reset();cam.survey=false;
    p.climb={step:dir>0?0:keep.N,dir};keep.move(p,0);trip.send();
  }
  function finishClimb(){
    if(p.climb.dir<0){travel(2);return}
    const q=keep.point(keep.N,3.61);
    place(q.x,q.z,q.a,3.04);news.note('roof');panorama(2);
  }
  function inCar(on,flood=false){
    if(on&&p.park?.salvage)return toast('Дождись, пока сельчане вытащат машину');
    if(on&&!p.inside&&marsh?.wet(p.x,p.z))return toast('Сначала выйди на берег');
    if(p.ride)return on?undefined:leavePassenger();
    if(!on&&!flood&&p.lineVan&&Math.abs(p.speed)>.35)return toast('Остановись перед выходом из маршрутки');
    if(on&&p.horse)return toast('Сначала спешись');
    if(p.hit||p.climb||keep.roof(p)||cam.survey)return;
    if(p.hover){toast('Сначала посади машину на дорогу');return}
    if(!on&&p.car>=0&&!p.ride){
      if(!flood&&p.lift>.18)return toast('Дождись приземления');
      const out=park.exit(flood);
      if(!out)return toast('Нет места у дверей · переставь машину');
      // Unlike a showroom demo, a service cab stays at its last stop.
      if(p.hiredCab&&p.marketDemo&&p.car===1){
        p.park.hiredCab=true;p.hiredCab=p.marketDemo=p.clubCar=false;
      }else if((p.marketDemo||p.minibus)&&!flood){park.forget();p.marketDemo=false;}
      stopAction();reset();motion.reset();walk.reset(out.y);cam.driver=false;
      Object.assign(p,{x:out.x,z:out.z,a:out.a,car:-1,stolen:false,flatMask:0,patrolRide:false,scars:null,damage:null,ride:'',patrol:null});
      cam.yaw=out.a;cam.pitch=.03;cam.walkY=null;cam.show=false;
      if(flood){
        recovery.begin(p.park);walk.step(0,0,0);
        cam.yaw=atan2(-306-p.z,814-p.x);cam.pitch=.11;
      }
      checkParking=false;trip.send();lastHUD='';return;
    }
    if(on&&p.park?.hiredCab&&!park.nearby()){
      if(!p.inside)club?.act('nb:work:findCab');
      return toast('Вернись к служебной машине');
    }
    if(on&&park.nearby()&&(p.park.hiredCab||p.park.stolen||h.auto===p.park.car)){
      const c=p.park;
      if(c.hood)return toast('Сначала закрой капот');
      stopAction();reset();motion.reset();walk.reset();cam.driver=false;
      if(c.hiredCab)p.hiredCab=p.marketDemo=p.clubCar=true;
      Object.assign(p,{x:c.x,z:c.z,a:c.a,car:c.car,paint:c.paint,kit:c.kit||0,livery:c.livery||0,stolen:c.stolen,flatMask:c.flatMask||0,patrolRide:c.patrolRide,loanDamage:c.loanDamage,ride:'',scars:c.scars,damage:c.damage});
      cam.yaw=c.a;cam.pitch=.015;park.forget();world.orderCar(p.car);
      EngineSound.preload(p.car);
      checkParking=false;trip.send();lastHUD='';return;
    }
    if(on){park.forget();p.marketDemo=false;}
    motion.reset();walk.reset();
    cam.driver=false;
    if(on&&(distance(16)<5||p.inside)){travel(13);return}
    stopAction();reset();p.ride='';
    const loan=on?deals?.loan():null;
    p.marketDemo=loan!=null;
    p.stolen=false;p.car=on?(loan??h.auto):-1;p.paint=p.marketDemo?0:h.paint[h.auto]||0;p.kit=p.car>=0?h.kits?.[p.car]||0:0;p.livery=p.car>=0?h.livery?.[p.car]||0:0;
    checkParking=on;
    if(on){
      if(distance(3)<17)place(...KubachiPlot.points.parking);
      world.orderCar(p.car);EngineSound.preload(p.car);
      if(distance(0)<7)place(-18.8,7.58,.454);
      cam.yaw=p.a;
    }
    trip.send();lastHUD='';
  }
  const trip=KubachiTrip(cloud,p,changed,toast,radio,cabinScene);
  const sharedStreet=KubachiSharedStreet(p,trip,motion,law,custody,()=>life.clock().hour,world);
  const convoy=KubachiConvoy(trip,p,world,law,motion,{close,toast,b,list,row,para,sheet,place,scenario,steal,removeBait,arrest:arrestScene,friends,
    model:()=>cars[h.auto],available:()=>!fleet.data(h.auto).fault,caught:caughtHere,
    park(index){
      const a=-2.5823;
      p.marketDemo=false;p.car=h.auto;p.stolen=false;p.paint=h.paint[p.car]??(p.car===0?2:0);p.kit=h.kits?.[p.car]||0;p.livery=h.livery?.[p.car]||0;world.orderCar(p.car);
      for(const back of [6.3+index*6.8,7.7+index*6.8,5.8+index*6.8]){
        for(const off of [0,-1,1,-2,2]){
          const x=59.596-back*cos(a)-off*sin(a),z=-17.549-back*sin(a)+off*cos(a);
          if(world.pass({...p,a},x,z)){place(x,z,a);return}
        }
      }
      place(59.596-(7+6.7*index)*cos(a),-17.549-(7+6.7*index)*sin(a),a);
    },
    blocked:()=>run||law.rank()||p.ride||p.hit||p.climb||p.inside||crew.open()||custody.active});
  const tracks=KubachiMyTracks({world,p,spots,names,cloud,trip,b,html,sheet,panel,toast,close,el,tg,
    play:()=>duel.act('duelCustom'),back:()=>cloud.ready?friends(1):map(),attach:dispose=>{cleanup=dispose}});
  const styling=KubachiAtelier({sheet,world,el,attach:dispose=>{cleanup=dispose},tg,b,cars,h,save,html,carPhoto:i=>carPhoto(i)});
  const raceDesk=window.KubachiRaceDesk?.({b,sheet,el,tg,trip,html,toast,cars});
  const duel=KubachiDuel(T,world,p,cam,trip,motion,{raceDesk,styling,cars,cloud,data,save,bank:()=>phone.act('phBank'),carPhoto:i=>carPhoto(i),b,list,row,para,sheet,html,close,toast,place,play,enter,friends,walk,space,keep,
    trackButton:tracks.button,trackDetails:tracks.details,trackList:tracks.library,chosenTrack:tracks.selection,
    hold:(...args)=>hold(...args),round:(...args)=>round(...args),
    get opened(){return opened},get drag(){return looking()},
    blocked:()=>run||law.rank()||p.ride||p.hit||p.climb||p.inside||p.hover||crew.open()||convoy.open()||custody.active,
    record(d){
      const slide=d.mode==='Slide',book=h.circuit?.[d.mode];
      const best=book?(slide?book.best+' очк.':(book.best/1000).toFixed(1)+' с'):'—';
      const paid=d.unranked?' · Без наград':d.mode==='Mayak'&&d.practice?' · Тренировка':book?.round===d.id?' · +'+book.pay+' ✦':book?.day===h.day?' · Приз дня получен':' · За первую победу дня 260 ✦';
      return para('Твой рекорд · '+best+paid);
    },
    clear(){dismiss();law.clear();removeBait();voice.stop();inspector.stop();if(custody.taking)custody.skip()},
    take(from,done){
      const owner={pid:'duelOwner',look:2,profile:0,x:p.x,z:p.z};
      detained=p;play.hidden=true;
      custody.seize(owner,from,()=>spoken('blue',KubachiRoadLines.owner),()=>{
        detained=null;play.hidden=false;lastHUD='';done();
      });
    }
  });
  const court=KubachiYard({invite:()=>social.open(true),enter:()=>enterFamily(),cloud,trip,p,cam,b,icon,el,html,panel,close,toast,place,travel,opened:()=>opened,ping,spots,
    blocked:()=>!!(run||p.car>=0||p.ride||p.hit||p.climb||p.hover||law.rank()||crew.open()||convoy.open()||custody.active||duel.active())});
  const phases=['Забрать узелок','Знак под мостом','Ключ хранительницы','Тайник у башни','Брошь для невесты','Вызов пальтара','Парная лезгинка','Вручить брошь','Свадьба удалась'];

  const path=()=>trip.state?.stage??story.steps().findIndex(a=>!a[2]);
  function changed(r,prev){
    lastHUD='';
    if(r?.duel?.phase==='done'&&prev?.duel?.phase==='live'&&prev.duel.id===r.duel.id&&r.duel.members.includes(r.me)&&!['offline','quit','cancel'].includes(r.duel.reason)){
      const d=r.duel,win=d.winner===r.me||d.victors?.includes(r.me);
      if(d.mode==='Slide'||d.mode==='Night'||d.mode==='Mayak'){
        const records=h.circuit||={},slide=d.mode==='Slide',prevBest=records[d.mode];
        const result=d.mode==='Mayak'?d.finish?.[r.me]:slide?d.score[r.me]:win?d.end-d.start:0;
        if(result>0){
          const entry=records[d.mode]||={best:result};
          entry.best=(slide?Math.max:Math.min)(entry.best,result);
          const prize=win&&!d.unranked&&(d.mode!=='Mayak'||!d.practice);
          if(prize&&prevBest?.day!==h.day){
            entry.pay=260;entry.round=d.id;entry.day=h.day;data.silver+=entry.pay;
          }
          if(prize)news.note(d.mode==='Mayak'?'race':slide?'skid':'descent');
          save();
        }
      }else if(win)news.note(d.reason==='finish'?'race':'win');
    }
    if(r&&!r.village&&live.active){live.leave(true,false);if(opened==='liveWorld')friends()}
    if(r&&prev&&r.hostSeat!==prev.hostSeat){
      court.migrate();
      toast(r.mine?'Теперь ты ведёшь компанию':'В компании сменился ведущий');
    }
    if(!r||!prev||prev.hostSeat!==r.hostSeat||prev.peers.length!==r.peers.length)social.refresh();
    if(r?.trackRejected&&opened==='duel')return tracks.library();
    if(duel.receive(r,prev))return;
    convoy.receive(r,prev);
    if(p.ride&&p.ride!=='@bus'&&(!r||r.rideError||!r.peers.some(u=>u.pid===p.ride)))leavePassenger(r?.rideError||'left');
    if(!r){if(['film','friends','directPeer','leave'].includes(opened))close();crew.received(null,prev);stopAction();p.look=h.look;return}
    const step=r.stage,balance=data.silver;
    const joint=r.team?.kind==='story'&&r.team.status!=='cancel';
    const participated=!joint||r.team.members.includes(r.me)&&r.team.score[r.me]>0;
    const worked=n=>!joint||r.team.log.some(l=>l.phase===n&&Object.hasOwn(l.by,r.me));
    if(participated&&(joint||prev&&prev.stage!==step)){
    if(step>=1&&worked(0)&&!q.order)story.action('order');
    if(step>=2&&worked(1)&&!q.found)story.action('find',q.signs.join(''));
    if(step>=3&&worked(2)&&!q.keyDelivered&&!data.records[1]){
      const bonus=r.team?.log.find(l=>l.phase===2)?.by[r.me]||0;
      q.keyDelivered=true;data.silver+=125+(bonus&1?60:0)+(bonus&2?35:0);
    }
    if(step>=4&&worked(3)&&!q.clasp)story.action('clasp');
    if(step>=5&&worked(5)&&!data.pattern){data.pattern=true;data.silver+=140+(q.blank?110:0);q.blank=false}
    if(step>=6&&worked(6)&&!q.prank)story.action('prank',2);
    if(step>=7&&worked(7)&&!q.danced)story.action('dance',6);
    if(step===8&&worked(8)&&!q.end){
      // Don't replace an unfinished solo decision or invent chapters for a substitute.
      if(joint&&(q.signature!=null||!story.steps().slice(0,7).every(a=>a[2]))){
        if(!h.teamPaid?.includes(r.team.id))data.silver+=300;
      }else{
        if(joint)q.signature=r.team.signature??0;
        story.action('end',r.ending);
        signatureGift();
      }
    }
    }
    if(r.cargo>=3&&(!r.team?.receivers||r.team.receivers.includes(r.me))&&h.lastCargo!==r.room&&!h.receipts?.includes(r.room)){
      h.receipts=[r.room,...(h.receipts||[h.lastCargo]).filter(Boolean)].slice(0,48);
      h.lastCargo=r.room;delivery(r.cargo-2,false);
    }
    save();
    if(r.team&&['story','box'].includes(r.team.kind)&&data.silver>balance){
      const account=h.tripWallet||={};
      account[r.team.id]=(account[r.team.id]||0)+data.silver-balance;
      if(Object.keys(account).length>32)delete account[Object.keys(account)[0]];
      save();
    }
    if(!joint&&prev&&prev.stage!==step){
      if(opened==='team'||opened==='craft')close();
      marker=null;toast('Вместе · '+step+' / 8 · '+phases[step]+(data.silver>balance?' · +'+(data.silver-balance)+' ✦':''));
    }
    if(r.team?.kind!=='box'&&prev&&prev.cargo!==r.cargo&&r.cargo>0&&r.cargo<3){marker=null;toast('Доставьте абрикосы · '+names[r.cargo+3])}
    if(r.team){
      if(r.team.id!==prev?.team?.id||prev.team?.phase!==r.team.phase){
        marker=null;
        if($('notify').textContent.startsWith('Вместе ✓'))$('notify').hidden=true;
      }
      crew.received(r.team,prev);
    }
    if(opened==='friends'&&prev)friends(companyTab);
    if(opened==='convoy'&&prev&&prev.chase?.rev!==r.chase?.rev)convoy.panel();
    if(!prev&&$('notify').textContent.includes('Вернуться к друзьям'))$('notify').hidden=true;
  }
  const residents=['Расул','Ахмед','Камиль','Мадина','Рамазан','Айшат','Шамиль','Патимат','Мурад'].map((name,i)=>{
    const key=i<3?'square'+i:'dancer'+(i-3);
    return {key,name,i,hero:i===7?3:0,p:memory.bind(key,i),look:[2,4,5,0,2,0,4,3,2][i],profile:[2,3,1,5,4,2,1,4,5][i]};
  });
  const film=KubachiEncounters({p,cam,world,h,q,voice,tg,close,el,ping,residents,missions:KubachiMissions,spots,html,
    get jobs(){return KubachiCourier.jobs},
    open(dispose){
      close();opened='film';cleanup=dispose;el.hidden=false;el.dataset.mode='film';
      play.hidden=true;$('tags').hidden=true;$('notify').hidden=true;
    }
  });
  const coffee=KubachiCoffee.game({publicWorld:()=>live.active?live:null,p,h,voice,data,trip,residents,b,html,row,list,para,sheet,close,toast,save,friend,ping,cam,el});
  function chat(i,party=false){
    close();
    if(!residents[i])return;
    voice.greet(i,{party});
    if(residents[i].p.lastTalk===h.day)return;
    residents[i].p.lastTalk=h.day;friend(i,1,'Обменялись новостями.');save();
  }
  const cast=[4,3,6,5,2,7].map(i=>residents[i]);
  p.floor=KubachiWeddingFloor(cast);
  const family=KubachiFamily({journal:false,data,voice,town:{memory,visits:{all:residents},consult,album:()=>(
      trip.state?row(b('album','Семейные дела с друзьями')):h.album?row(b('album','Семейный альбом')):'')},btn:b,row,panel:(id,body)=>sheet('',body,id),wallet,save,ping,craft,
    dance:r=>{partner=r;travel(16);circle.show('yard')},walk:close,toast});
  const circle=KubachiCircle({journal:false,ctx,voice,people:{neighbor:i=>{const r=residents[i%residents.length],a=world.person(r.look,r.profile);return {root:a.root,anim:a.rig.anim,dispose:a.dispose,speak:dt=>a.perform?.(voice.acting?.read('v'+i),dt)}}},story,data,el,save,ping,panel,
    award:(type,n)=>{if(type==='dance'&&partner){if(family.complete(n)){partner=null;toast('Свадьба состоялась! Угощение −120 ✦ · Кольца дома')}}},town:{earn(){}},tg,goBack:close});
  ctx.onChapter=id=>{
    if(id==='gifts'&&KubachiMarketRow.place(p)==='cafe')return;
    const index=({yard:16,guests:16,final:16,portrait:16,road:15,tower:2,arch:17})[id]??0;
    p.car=-1;place(...spots[index]);
  };
  ctx.onBeatResult=(dance,hits)=>{
    if(trip.state||partner||!q.clasp||q.end||path()!==(dance?7:6))return false;
    close();
    film.progress(dance?6:5,dance?Math.min(90,hits*10):80,dance?'Мадина ждёт':'Камиль готовит камеру',()=>follow('story'));
    return true;
  };
  ctx.onBeat=(dance,win)=>{
    if(!dance&&crew.locked('story')&&trip.state.team.phase===6){
      if(win)crew.play('gesture');return true;
    }
    if(!dance&&win&&trip.state?.stage===5)trip.send({stage:6});
  };
  function craft(order=false,metal=false){
    sheet(metal?'Серьги':order?'Семейный заказ':'Брошь для невесты',para('Веди пальцем по золотым точкам. Замкни лепесток.')+
      '<svg class="engrave" viewBox="-120 -120 240 240"></svg><div class="craft-note"></div>','craft');
    cleanup=KubachiEngrave(el,ping,bonus=>{
      close();
      news.note('work');
      if(metal){h.metal--;h.orders++;h.skill++;credit(bonus,'Серьги готовы · За точность');return}
      if(trip.state?.stage===4&&!order){trip.send({stage:5});return}
      const extra=order?family.order():!data.pattern&&q.blank?110:0;
      const first=!data.pattern&&!order&&!trip.state,earned=140+bonus+extra+(memory.friend(1)?45:0);
      data.pattern=true;q.blank=false;credit(earned,'Узор готов');
      if(first)film.progress(4,earned,'Свадьба на базаре',()=>follow('story'));
    },!order&&!metal&&trip.state?.stage===4,order?data.family.orders%3:metal?1:q.signature?2:0);
  }
  let companyTab=0,companyTick=0;
  const linkState=pid=>trip.linkState?.(pid)??'ok';
  const remotePeer=pid=>peers.find(u=>u.pid===pid&&u.remote)||trip.state?.peers.find(u=>u.pid===pid);
  const directLabels={none:'Прямая связь',offer:'Подключиться',request:'Ждём ответа',pairing:'Соединяем…',live:'Напрямую',backup:'Через сервер'};
  const directState=pid=>trip.direct?.(pid)??'unavailable';
  const peerActions={board:'Сесть',approach:'Подойти',car:'К авто',guest:'В гости',home:'В дом',cafe:'В кафе',meet:'К другу'};
  const inVehicle=u=>u.pid===p.ride||u.ride===trip.state.me||u.ride&&u.ride===p.ride;
  const drivingPeer=u=>u.ride?remotePeer(u.ride):u;
  const peerReady=u=>u&&linkState(u.pid)!=='lost'&&!u.stale;
  const movingCar=u=>Math.max(abs(u.speed||0),abs(u.velocity?.[0]||0),abs(u.travelSpeed||0))>3;
  const inFlight=u=>u.hover||u.lift>.26||u.flight?.[0]>.26;
  function peerAction(u){
    if(!peerReady(u))return ['Ждём связи',''];
    if(inVehicle(u))return [u.pid===p.ride?'За рулём · '+cars[u.car]:u.ride===trip.state.me?'Твой пассажир':'В одной машине',''];
    const v=drivingPeer(u);
    if(!peerReady(v))return ['Ждём водителя',''];
    const d=dist(v.x,v.z),away=d<4?'рядом':d<1000?Math.round(d)+' м':(d/1000).toFixed(1).replace('.',',')+' км';
    if(p.ride||p.car>=0)return [away,''];
    if(v.car>=0){
      if(trip.state.chase?.phase==='live'&&trip.state.chase.members.includes(v.pid))return ['В погоне',''];
      if(trip.state.duel?.members.includes(v.pid)&&['live','grid'].includes(trip.state.duel.phase))return ['На заезде',''];
      if(!seatFree(v))return [cars[v.car]+' · мест нет','approach'];
      const info=v.disabled?'Машина заглохла':inFlight(v)?'В воздухе':u.ride?'Пассажир · '+v.name:cars[v.car];
      if(inFlight(v)||movingCar(v)||abs(v.speed||0)>.15||v.run||v.to?.run)return [info+' · '+away,'approach'];
      return [info+' · '+away,nearCar(v.pid)?'board':'car'];
    }
    return v.inside===22?[v.residence!=null?VillageRules.properties[v.residence]:'В гостях · '+kin.family(v.visit).host.name,'guest']:
      v.inside===21?['Дома','home']:v.inside===10?['Мархарай'+(v.cafe?.table?' · столик '+v.cafe.table:''),'cafe']:
      [v.inside?'Внутри':(v.park?.hood?'У капота':v.action==='dance'?'Танцует':v.run?'Бежит':'Пешком')+' · '+away,'meet'];
  }
  function peerRow(u){
    return '<article class="co-peer" data-seat="'+u.pid+'"><div class="co-info"><strong></strong><small></small></div>'+
      '<button data-go="whisper'+u.pid+'" aria-label="Написать лично">'+icon('chat',20)+'</button>'+
      '<div class="co-tools">'+b('directPeer'+u.pid,icon('link',16)+'<span></span>','co-link')+b('meet'+u.pid,'','co-meet')+b('askStop'+u.pid,'Подвези')+'</div></article>';
  }
  function refreshCompany(){
    const r=trip.state,net=$('co-net');
    if(!r||!net)return;
    const status=linkState();
    net.hidden=status==='ok';
    const network=status==='lost'?'Нет связи · повторить':'Есть задержка · обновить';
    if(net.textContent!==network)net.textContent=network;
    for(const card of el.querySelectorAll('.co-peer')){
      const pid=card.dataset.seat,u=remotePeer(pid);
      if(!u)continue;
      const direct=directState(pid),signal=linkState(pid);
      const [where,action]=peerAction(u);
      const job=VillageRules.roles[club?.role(u.pid)];
      const identity=u.name+(job?' · '+job[0]:u.heroName&&u.heroName!==u.name?' · '+u.heroName:'');
      const summary=signal==='slow'&&status==='ok'?'Задержка · '+where:where;
      const key=[identity,summary,action,direct,signal].join('|');
      if(card.dataset.render===key)continue;
      card.dataset.render=key;card.dataset.signal=signal;
      const [chat,quick,go,ask]=card.querySelectorAll('button');
      ask.hidden=action!=='approach'||!seatFree(drivingPeer(u));
      chat.setAttribute('aria-label','Написать лично · '+identity);
      card.querySelector('strong').textContent=identity;
      card.querySelector('small').textContent=summary;
      quick.hidden=direct==='unavailable';
      quick.dataset.link=direct;
      quick.querySelector('span').textContent=directLabels[direct]||'';
      const cancel=direct!=='none'&&direct!=='offer';
      quick.setAttribute('aria-label',(cancel?'Отключить прямую связь':directLabels[direct])+' · '+identity);
      quick.disabled=!cancel&&signal==='lost';
      go.hidden=!action;
      go.textContent=peerActions[action]||'';
      go.setAttribute('aria-label',go.textContent+' · '+identity);
      card.querySelector('.co-tools').hidden=go.hidden&&quick.hidden;
    }
  }
  function rideLink(){
    const driver=p.ride&&remotePeer(p.ride);
    if(!driver)return friends();
    const link=directState(p.ride);
    const latency=Math.round(1000*(driver.captureAge||0));
    const enabled=link==='none'||link==='offer';
    const label=link==='offer'?'Принять приглашение':'Предложить прямую связь';
    const info=link==='live'?'Прямая связь работает.':link==='request'?'Ждём согласия водителя.':
      link==='unavailable'?'Доступно соединение через сервер.':enabled?'Прямая связь сокращает задержку, если оба игрока согласны.':'Пробуем подключиться напрямую.';
    sheet('Связь с водителем',para('За рулём · <b>'+html(driver.name)+'</b>')+para(info)+
      (enabled?b('directPeer'+driver.pid,label,'main'):'')+
      (latency>0&&!driver.stale?para('Последнее обновление движения пришло примерно за '+latency+' мс.'):'')+
      para('«Плавно» повторяет путь водителя с небольшой задержкой. «Быстро» предсказывает движение. На поворотах возможны рывки.')+
      row(b('rideSmooth',p.rideInstant?'Плавно':'✓ Плавно'),b('rideFast',p.rideInstant?'✓ Быстро':'Быстро'))+
      row(b('friends','Друзья'),b('close','К поездке')),'rideLink','Кубачи　/　Пассажир');
  }
  function directContact(pid,confirm=false){
    const u=remotePeer(pid),status=directState(pid);
    if(!u||status==='unavailable')return friends();
    if(status!=='none'&&status!=='offer'){
      if(!confirm)trip.toggleDirect(pid);
      if(opened==='directPeer')return friends();
      return refreshCompany();
    }
    if(confirm){
      if(linkState(pid)!=='lost'&&trip.toggleDirect(pid)){
        if(p.ride===pid||p.passengers?.some(q=>q?.pid===pid)){
          close();
          return toast(status==='offer'?'Подключаемся напрямую…':'Запрос отправлен. Продолжайте поездку');
        }
      }
      return friends();
    }
    sheet('Прямая связь',para('<b>'+html(u.name)+'</b>'+(status==='offer'?' предлагает подключиться.':' получит приглашение.'))+
      para('Быстрее передаёт движения и повороты машин. Оба должны согласиться.')+
      para('Друг и сервис соединения Google STUN могут узнать твой IP. Голос, переписка и данные Telegram по этому каналу не передаются.')+
      para('Отключить можно здесь же, одним нажатием.')+
      row(b('friends','Отмена'),b('allowPeer'+pid,status==='offer'?'Включить':'Предложить','main')),'directPeer','Кубачи　/　С друзьями');
    tg.back(()=>friends());
  }
  function friendTabs(selected){
    const tabs=[['friends',trip.state?'Компания':'Мои друзья'],['liveWorld','В селе'+(live.requests?' •':'')],['company1','Игры']];
    return '<div class="company-tabs">'+tabs.map(([id,label])=>b(id,label,id===selected?'selected':'')).join('')+'</div>';
  }
  function friends(tab=0){
    if(tab!==1)tab=0;
    if(!cloud.ready)return sheet('Друзья',para(cloud.active?'Не удалось подтвердить вход. Открой игру заново из Telegram.':'Открой мини-приложение со своего аккаунта. Тогда можно приглашать друзей и сохранять игру на сервере.')+
      b('telegram','Открыть в Telegram','main'),'friends');
    const r=trip.state,match=r?.duel&&r.duel.phase!=='done';
    const old=opened==='friends'&&companyTab===tab?el.querySelector('.company-content')?.scrollTop:0;
    companyTab=tab;
    const tabs=friendTabs(tab?'company1':'friends');
    const active=deals?.playing()?deals.prompt():match?duel.menu():crew.open()?crew.summary():convoy.open()?b('convoy',convoy.active()?'Идёт погоня · К экипажу':'Угон вместе · Выбрать роль','main'):'';
    let body='';
    if(tab===0){
      const roster='<div id="so-book"></div>';
      body=(social.inviting?'':b('residents:self',icon('hero',18)+' Мой профиль и статистика'))+roster+(r?r.peers.map(peerRow).join(''):'')+
        (r?.peers.length?b('companyChat','Чат компании'):'')+
        (r?'<div class="company-exit">'+b('askLeave','Выйти из компании')+'</div>':'');
    }else if(!active){
      const quick=!r||r.village?'<div class="air-sprints">'+b('lf:race',icon('auto',23)+'Гонка','main')+b('lf:horses',icon('horse',23)+'Скачки','main')+'</div>':'';
      body=quick+(r?.peers.length?b('fun:menu','Дворовые игры　›'):'')+duel.menu()+
        '<details class="air-fold"><summary>Ещё с друзьями</summary><div class="list">'+
        (live.active?row(b('nb:race','Уличные гонки'),b('nb:pitch','Футбол')):'')+
        (r?b('convoy','Угон вместе · 2–4 игрока'):b('hostKeys','Угон вместе · 2–4 игрока'))+
        court.entry()+b('phCup','Кубок недели','more-rounds')+'</div></details>';
    }
    const status=r?'<button id="co-net" data-go="tripRetry" hidden></button>':'';
    sheet(r?'Компания · '+(r.peers.length+1)+'/10':'Друзья','<div class="company">'+tabs+status+'<div class="company-content">'+(tab===0&&social.inviting?body+active:active+body)+'</div></div>','friends','Кубачи RP');
    if(tab===0)social.draw(true);
    refreshCompany();
    if(old)el.querySelector('.company-content').scrollTop=old;
  }
  async function enter(invite,heist=false){
    if(!cloud.ready)return friends();
    sheet('Соединяемся…',para('Ищем друзей в Кубачи.'));
    try{
      const r=await trip.enter(invite);if(!r)return friends();
      if(duel.active())return;
      if(invite){
        if(r.deal?.status==='invite')return deals.act('deal');
        if(r.duel?.phase==='invite'){
          const host=r.peers.find(u=>u.host);
          if(host&&p.car<0&&!p.inside&&dist(host.x,host.z)<1){
            const x=host.x-1.85*sin(host.a),z=host.z+1.85*cos(host.a),y=world.ground(x,z);
            if(y!=null&&world.footPass(p,x,z,y))place(x,z,host.a);
          }
          return duel.panel();
        }
        const host=r.peers.find(u=>u.host)||r.peers[0];
        if(host?.inside===22)return kin.meet(host);
        if(host?.inside===21&&!crew.open()&&!convoy.open())return meet(host);
        if((host?.court||yardInvite)&&!crew.open()&&!convoy.open())return court.open();
        if(host&&peerReady(host)&&p.car<0&&!p.ride)meet(host,true);
        else if(host)return friends();
        else close();
        if(crew.open())return crew.page();
        if(r.chase?.phase==='invite')return convoy.panel();
        if(!(host?.car>=0))toast(host?.inside===10?'Вы вместе в Мархарае':'Вы вместе · '+phases[r.stage]);
      }else if(heist==='story')crew.click('crewList');else if(typeof heist==='string')duel.act(heist);else if(heist)convoy.act('convoyOpen');else friends();
    }catch(e){sheet('Не удалось войти',para(e.message==='closed'?'Все места заняты или поездка уже закончилась.':'Проверь связь и попробуй ещё раз.')+b(invite?'accept':'host','Повторить'))}
  }
  function meet(u,arriving=false,taxi=false){
    if(p.car>=0||p.ride)return toast('Сначала выйди из машины');
    if(!peerReady(u)||inVehicle(u))return friends();
    const pid=u.pid;
    u=drivingPeer(u);
    if(!peerReady(u))return friends();
    if(u.car>=0){
      const [,action]=peerAction(u);
      if(!action)return friends();
      if(action==='approach'||!world.ready(u.x,u.z))return taxi?false:approachPlayer(pid,true);
      if(action==='board'&&!arriving)return boardPassenger(u.pid);
      if(p.hover){close();return toast('Сначала посади машину')}
      const spot=doorSpot(u);
      if(!spot){close();return toast('У дверей тесно. Попроси остановиться на открытом месте.')}
      close();place(spot.x,spot.z,u.a,spot.y,true);
      if(taxi)return true;
      return toast('У машины · нажми «Сесть»',2300);
    }
    if(!u.inside&&(u.run||u.to?.run||u.horse||abs(u.speed||0)>.15))return approachPlayer(pid,true);
    if(u.inside===22)return kin.meet(u);
    if(u.inside===21)return enterFamily(false,u);
    if(u.inside===10){
      if(p.inside!==10){
        enterHouse(1);
        p.ix=.65;p.iz=u.cafe?.iz>0?-.73:.73;
      }
      if(u.cafe?.table)coffee.act('cafeSit',u.cafe.table);else close();
      return;
    }
    if(hypot(u.x+6,u.z+1)<6){travel(16);return}
    if(keep.near(u)&&hypot(u.x-108,u.z-111.6)<5.76&&(u.supportY??-10)<3){travel(2);return}
    close();run=null;p.car=-1;
    place(u.x-sin(u.a)*.92,u.z+cos(u.a)*.92,u.a,u.supportY);
    if(u.inside){p.inside=u.inside;p.ix=-1.1;p.iz=0}
  }
  let until=0,passUntil=0,joinedAt=0,duetSince=0,inviteMenu=false;
  const nearCircle=u=>!u.inside&&!u.ride&&u.car<0&&hypot(u.x+6,u.z+1)<4.25;
  const dancersHere=()=>peers.filter(nearCircle);
  const incoming=()=>!p.action&&!p.offer&&dancersHere().find(u=>u.offer===p.me&&p.pass!==u.pid);
  let tricks=false,skipBeat;
  const props=['Папаха','Букет','Торт'];
  const gags=[
    ['Под ней вторая!','Вернуть обе','Забрать меньшую','Две папахи на одном пальтаре. Он ищет выход на ощупь.','В подкладке имя Камиля. Прядь чёрной шерсти была париком!'],
    ['У тебя настоящий!','Бросить копию','Спрятать розы','Из копии вылетели лепестки с номерами гостей. Первый танец достался повару.','Под лентой записка невесты. «Не бросайте, я сама ловила три года».'],
    ['Нижний ярус из губки!','Пальтару в маску','Спасти верх','Крем попал на маску. Под ним оказался ещё один пальтар.','Верхний ярус цел. Внутри лежит ключ от холодильника с настоящим тортом.']
  ];
  let lastJoke,heardPass;
  function prankPanel(){
    const j=world.floorFrame?.joke;
    if(tricks&&!j)return '<div id="duets"><div class="bar">Что задумали пальтары?'+b('tricks','×')+'</div>'+
      para('Дай пас до седьмого удара. Друг в кругу нажимает «Подыграть», а затем выбирает финал. Раз в день за каждый номер · +40 ✦ обоим.')+row(...['Поймать папаху','Подменить букет','Спасти торт'].map((text,i)=>b('prank'+i,text)))+'</div>';
    if(!j||j.at===skipBeat)return '';
    const {age,host,friend,kind,pass}=j;
    const self=host===p,invited=friend===p;
    const action=self?age<6.3&&!pass?b('toss',friend||dancersHere().length?'Пас другу':'Бросить в ответ','main'):''
      :!friend&&age<6.3?b('playAlong','Подыграть','main')
      :invited&&age<12.4&&pass&&!j.bounce&&!j.save?b('bounce',gags[kind][1],'main')+b('keepProp',gags[kind][2]):'';
    const caption=j.save?'Держи крепче!':invited&&pass&&!j.bounce&&age<12.4?gags[kind][0]:age>=15?['Папаха на глазах!','Дождь из лепестков','Вот так подача!'][kind]:
      (self||invited)&&j.bounce?'Пальтары, ловите!':
      self?age<7?pass?'Лови!':props[kind]+' летит к тебе':friend&&pass?'Пас другу':'Пальтары, ловите!':
      invited?pass?'Твоя очередь!':'Готовься к пасу':html(host.name)+' · '+props[kind];
    if(!action&&!self&&!invited)return '';
    return '<div id="jest"><strong>'+caption+'</strong>'+action+b('skipJoke',self?'Хватит':'Пропустить')+'</div>';
  }
  function playJoke(kind){
    if(!nearCircle(p)||p.action==='jump'||world.floorFrame?.joke)return;
    tricks=inviteMenu=false;skipBeat=null;
    if(p.action!=='dance')dance();
    if(p.action!=='dance')return;
    spoken('mask',['Сыграем? Только маску мою не трогай!','Эй, куда пошли? Танцевать кто будет?','Поймай сначала, потом поговорим!'][kind]);
    cam.show=true;p.prank={kind,at:Math.ceil(music.beat()),pass:false};trip.send();
  }
  function replyToJoke(action){
    const j=world.floorFrame?.joke;
    if(!j||!nearCircle(p))return;
    if(action==='skipJoke'){
      skipBeat=j.at;p.prank=p.reply=null;voice.stop('joke');
    }else if(action==='toss'&&j.host===p&&p.prank&&j.age<7){
      p.prank.pass=true;
    }else if(action==='playAlong'&&j.age<7&&!j.friend){
      if(!p.action)dance();
      if(p.action!=='dance')return;
      p.reply={at:j.at,choice:1};cam.show=true;
    }else if(['bounce','keepProp'].includes(action)&&j.friend===p&&j.pass&&j.age<13&&p.reply?.choice===1){
      p.reply.choice=action==='bounce'?2:3;
    }
    trip.send();
  }
  function invitationPanel(){
    const asking=incoming();
    if(asking)return '<div id="duets" class="reply"><strong>'+html(asking.name)+' зовёт танцевать</strong>'+
      row(b('declineDance','Позже'),b('acceptDance','Выйти в круг','main'))+'</div>';
    if(!inviteMenu)return '';
    const available=dancersHere().filter(u=>!u.action&&!u.offer&&u.pass!==p.me);
    const buttons=cast.map(({look,name},i)=>{
      const busy=peers.some(u=>u.duet==='guest'+i);
      const color=world.studio.colors[look].toString(16).padStart(6,'0');
      return b('inviteGuest'+i,'<i style="background:#'+color+'"></i>'+name,'',busy);
    });
    return '<div id="duets"><div class="bar">Кого пригласить?'+b('inviteDance','×')+'</div>'+
      (available.length?row(...available.map(u=>b('call-'+u.pid,html(u.name),'main'))):'')+
      '<div class="names">'+buttons.join('')+'</div></div>';
  }
  function callPeer(pid){
    if(!nearCircle(p)||!dancersHere().some(u=>u.pid===pid&&!u.action&&!u.offer))return;
    inviteMenu=false;p.offer=pid;until=performance.now()+18000;trip.send();
  }
  function answerDance(ok){
    const u=incoming();if(!u)return;
    inviteMenu=false;
    if(ok)return dance(u.pid);
    p.pass=u.pid;passUntil=performance.now()+3000;trip.send();
  }
  function socialDance(t){
    p.me=trip.state?.me;
    if(p.prank||p.reply){
      const clock=music.beat(),j=world.floorFrame?.joke;
      if(j?.pass&&j.friend===p&&j.at!==heardPass&&j.age<12.4){
        heardPass=j.at;voice.speak('mask',gags[j.kind][0],{group:'joke',background:true});
      }
      if(j?.pass&&j.age>=15&&j.at!==lastJoke&&(j.host===p||j.friend===p)){
        lastJoke=j.at;
        if(j.bounce||j.save){
          const line=gags[j.kind][j.save?4:3];
          h.gagDay||=[];const paid=h.gagDay[j.kind]!==h.day;
          if(paid){
            h.gagDay[j.kind]=h.day;data.silver+=40;
            friend(j.save?3:2,1,line);ping();save();
          }
          const reward=paid?'+40 ✦ · '+(j.save?'Мадина':'Камиль')+' +1':'';
          if(paid)toast(reward);
          voice.neighbour('mask',line,{group:'joke'});
        }else toast('Пас ушёл к пальтару. Напарнику нужно выбрать ответ до броска.');
      }
      if(p.prank&&clock-p.prank.at>=19)p.prank=null;
      if(p.reply&&clock-p.reply.at>=19)p.reply=null;
    }
    if(!nearCircle(p)){
      tricks=inviteMenu=false;p.pass='';
      if(p.offer||p.duet){stopAction();trip.send()}
      return;
    }
    if(p.pass&&t>passUntil){p.pass='';trip.send()}
    if(p.offer){
      const u=dancersHere().find(u=>u.pid===p.offer);
      if(!u||t>until||u.pass===p.me||u.action&&u.duet!==p.me){
        toast(u?.pass===p.me?u.name+' пока смотрит':'Приглашение истекло');
        p.offer='';trip.send();
      }else if(u.offer===p.me||u.duet===p.me&&u.action==='dance')dance(u.pid);
    }
    if(p.action!=='dance')return;
    const i=p.duet?p.floor.cast.findIndex(u=>u.pid===p.duet):p.floor.cast.indexOf(world.floorFrame?.partner);
    if(!p.duet&&i<0){duetSince=0;return}
    if(i<0){
      const u=dancersHere().find(u=>u.pid===p.duet);
      if(u?.duet===p.me)joinedAt=-Infinity;
      else if(!u||t-joinedAt>3500){stopAction();trip.send()}
      return;
    }
    const guest=cast[i],f=world.floorFrame;
    if(p.duet&&peers.some(u=>u.duet===p.duet&&u.pid<p.me)){
      stopAction();trip.send();toast(guest.name+' уже в паре');return;
    }
    if(f?.partner!==p.floor.cast[i]||f.cast[i].action!=='dance'||f.poses.get(p)?.action!=='dance'){
      duetSince=0;return;
    }
    if(!duetSince)duetSince=t;
    if(t-duetSince>10000&&guest.p.lastDance!==h.day){
      const before=guest.p.score;
      guest.p.lastDance=h.day;friend(guest.i,1,'Станцевали вместе на свадьбе.');save();
      toast(guest.name+' · Лезгинка на двоих'+(guest.p.score>before?'  +1':''));
    }
  }
  let circleEntry;
  function dance(duet='',entry=null){
    if(dist(-6,-1)>4.3)travel(16);
    if(!world.party){world.loadWedding().then(()=>{if(dist(-6,-1)<4.3&&!p.action&&!opened)dance(duet,entry)}).catch(()=>toast('Не удалось загрузить двор'));return}
    if(p.action==='dance'){stopAction();trip.send();return}
    if(p.action==='jump')return;
    if(!duet)p.dancePick=((p.dancePick??-1)+1)%3;
    inviteMenu=false;p.duet=duet;p.offer=p.pass='';joinedAt=performance.now();duetSince=0;cam.show=true;
    reset();walk.reset();p.car=-1;p.ride='';p.action='dance';cam.yaw=atan2(-1-p.z,-6-p.x);p.a=cam.yaw;
    circleEntry=entry;
    hearYard();music.unlock();
    world.loadWedding().catch(()=>{stopAction();toast('Проверь соединение и повтори танец')});
    trip.send(trip.state?.stage===6&&!crew.open()?{stage:7}:{});
    if(trip.state?.stage===6&&!duet&&!crew.open())toast('Для общего танца второй игрок тоже должен нажать «Танцевать».');
  }
  let puzzle='';
  const onBridge=()=>!p.inside&&p.car<0&&distance(17)<11&&p.supportY!=null&&p.supportY>(world.ground(p.x,p.z)??0)+.58;
  const nearGoal=i=>!p.inside&&!p.ride&&!p.climb&&!keep.roof(p)&&!p.hover&&!(i===1&&onBridge())&&
    (i>4?dist(-6,-1):distance(missions.chapters[i].place))<[6,4,6,9,6,4,4,4][i];
  const signs=['◆','☾','✿'];
  function gateCode(){
    if(!trip.state)return q.signs;
    const n=trip.state.room.charCodeAt(0)%3;
    return signs.slice(n).concat(signs.slice(0,n));
  }
  const team=()=>crew.open()?crew.page():trip.state?.stage<8?crew.click('pitch-story'):campaign();
  function signatureGift(){
    if(q.signature==null||!q.end||q.afterword)return;
    q.afterword=true;
    const outcome=2*q.signature+Number(q.end==='cover');
    h.nextCommission=(h.nextCommission||0)+[180,135,115,150][outcome];
    h.rep+=[2,1,1,0][outcome];friend(3,[2,1,0,2][outcome],missions.ending(q.signature,q.end));save();
  }
  function completeStep(k,ending){
    close();
    if(trip.state)return trip.send({stage:k+1,ending});
    const before=data.silver;
    if(!story.action(['order','find','','clasp','','','','end'][k],k===1?q.signs.join(''):ending))return;
    ping();
    if(k===7){signatureGift();return film.ending(q.signature,ending==='cover',data.silver-before,campaign)}
    const gain=data.silver-before;
    film.progress(k,gain,['Дальше · под каменный мост','Дальше · подъём к башне','','Ахмед +1 · на базар'][k],()=>follow('story'));
  }
  function step(k,symbol,playing=false){
    if(crew.locked('story'))return crew.page();
    if(trip.state?.peers.length&&!crew.open())return team();
    if(k!==path()||!nearGoal(k))return campaign();
    if(run)return runPanel();
    track('story');
    if(!playing&&symbol==null&&!trip.state)return film.chapter(k,act);
    if(k===0)return sheet('Вместо сдачи',para('Амин протягивает узелок с чёрной шерстинкой. «Мне велели передать и молчать. Ну, один вопрос можно. Пока вон тот в маске не вернулся».')+
      list(b('askAmin0','Что значат знаки?'),b('askAmin1','Кто это принёс?')),'team','Свидетель · Амин');
    if(k===2)return race(1,false,playing);
    if(k===3)return sheet('Три тайника',para('За вывеской висят три свёртка. Только один оставил человек из магазина. Какая нитка выдаёт его?')+
      list(...['Красный шёлк','Чёрная шерсть','Белый лён'].map((s,i)=>b('cache'+i,s)))+row(b('hintStory','Заглянуть в записи')),'team','У ворот башни');
    if(k===4)return sheet('Клеймо под маской',para('На изнанке проступила буква «М». Мадина сделала застёжку, но на выставке указали только Ахмеда. Расул спрятал работу, пока имя не вернут. Камиль уже сфотографировал изнанку.')+
      list(b('signWork0','Оставить обе подписи'),b('signWork1','Скрыть букву узором')),'team','Мастерская · Решение запомнят');
    if(k===5)return circle.show('portrait');
    if(k===6){if(!trip.state)return circle.show('yard');close();if(p.action!=='dance')dance();return}
    if(k===7)return sheet('Кто под маской?',para((q.signature?'Единственное доказательство авторства Мадины осталось на снимке. ':'На снимке видны обе подписи и лицо Расула. ')+(trip.state?'Твой выбор станет общим финалом.':'Кому поможешь?'))+
      list(b('endjoke','Снять розыгрыш · Камиль +2'),b('endcover','Прикрыть Расула · Расул +2')),'team','Последний выбор · 300 ✦');
    const code=gateCode();
    if(symbol===undefined)puzzle='';else puzzle+=signs[symbol];
    if(puzzle.length===3){
      if(puzzle===code.slice().reverse().join(''))return completeStep(1);
      toast('Замок щёлкнул, но не открылся. Попробуй с другого края.');puzzle='';
    }
    sheet('Печать на воротах',para('«Я всегда начинаю с края, где кончается строка».')+
      '<div class="cipher">'+code.join('　')+'<br><b>'+puzzle.padEnd(3,'·').split('').join('　')+'</b></div>'+
      '<div class="row seals">'+signs.map((s,i)=>b('sign'+i,s)).join('')+'</div>'+row(b('do1','Сбросить'),b('hintStory','Подсказка')),'team','Каменный мост');
  }
  let life,kin;
  const missions=KubachiMissions;
  let club,deals,clans,fun,usedMarket,dealCars=[];
  const clanButton=()=>b('cl:home',KubachiClanCrest(0)+'<span>Дворы Кубачи</span>›','cl-door');
  // Keep an accepted delivery or investigation. No automatic story on arrival.
  function ongoingJob(){
    const job=missions.goal(data,path(),cargoId(),!!trip.state);
    return job?.page==='campaign'||job?.page==='team'?null:job;
  }
  const activeGoal=()=>deals?.goal()||(testDrive?life?.goal()||null:convoy.open()&&convoy.member()?null:crew.goal()||court.goal()||life?.goal()||news.goal()||ongoingJob());
  let guestTarget='';
  function trackGuest(u){
    if(!u||u.away){if(marker==='guest'){marker=null;lastHUD='';toast('Игрок ушёл с улицы')}return}
    spots.guest=[u.x,u.z,u.a||0];
    names.guest=u.name;
    if(marker==='guest'&&distance('guest')<3){marker=null;lastHUD='';toast(u.name+' рядом')}
  }
  function meetingBlocked(){
    return run||live.festival.driving||duel.active()||custody.active||deals.playing()||
      p.hit||p.climb||p.hover||p.carriedHandle||law.rank();
  }
  function meetGuest(u,track){
    if(!track&&(p.car>=0||p.ride))return toast('Сначала выйди из машины или выбери «Показать путь»');
    if(!u||u.away||meetingBlocked())return toast('Сначала заверши текущее занятие');
    if(track){
      guestTarget=u.pid;marker='guest';close();trackGuest(u);lastHUD='';return;
    }
    if(u.inside===10){close();travel(1);return}
    return approachPlayer(u.pid,false);
  }
  async function approachPlayer(pid,party){
    // The atlas resumes play before dispatching its button. A profile may
    // stay open instead. Cancel only if the user leaves that context.
    const request=++meetingRequest,menu=opened,session=party?trip.state?.room:live.seat;
    const current=()=>request===meetingRequest&&opened===menu&&!document.hidden&&
      session===(party?trip.state?.room:live.seat);
    const target=()=>{
      if(!party)return live.byId(pid);
      const peer=remotePeer(pid);
      return peerReady(peer)?drivingPeer(peer):null;
    };
    const start=performance.now();
    let loading=false,refreshed=false;
    while(current()){
      if(p.car>=0||p.ride)return toast('Сначала выйди из машины');
      if(meetingBlocked())return toast('Сначала заверши текущее занятие');
      const u=target(),elapsed=performance.now()-start;
      if(!u||u.away||u.inside||party&&!peerReady(u))return toast('Игрок уже не здесь');
      if(elapsed>7000)return toast('Не удалось загрузить место встречи. Попробуй ещё раз');
      const pose=party?u:u.net;
      if(!world.ready(pose.x,pose.z)){
        if(!loading)toast('Загружаем улицу…');
        loading=true;
        world.preloadMeeting(pose.x,pose.z);
        await new Promise(resolve=>setTimeout(resolve,100));
        continue;
      }
      if(!party&&!refreshed&&(u.far||u.stale||live.clock()-u.at>900)){
        refreshed=true;
        await live.refreshMeeting();
        continue;
      }
      if(!party&&(!live.connected||live.clock()-u.at>2600))return toast('Ждём свежие координаты игрока. Попробуй ещё раз');
      const spot=meetingSpot(pose);
      if(!spot)return toast('Нет свободного места рядом. Попробуй ещё раз');
      close();marker=null;place(spot.x,spot.z,spot.a,spot.y,true);live.wake();return;
    }
  }
  const targetOf=g=>run?.finish??marker??g?.at;
  function within(g){
    return !!g&&(g.at==null||!p.inside&&!p.ride&&!p.climb&&!keep.roof(p)&&!p.hover&&
      !(g.at===17&&onBridge())&&(g.at===16?dist(-6,-1):distance(g.at))<g.radius);
  }
  function track(focus){
    life?.pause();news.pause();marker=null;h.focus=focus;save();lastHUD='';
  }
  function follow(focus){
    if(run)return runPanel();
    track(focus);close();
    guided=focus!=='free';
    const g=activeGoal();
    if(g?.at!=null&&!within(g))toast(g.title+' · '+names[g.at]);
  }
  const badge=(label)=>'<span class="quest-note">'+label+'</span>';
  const card=(id,tag,title,detail,hot=false)=>b(id,'<span>'+badge(tag)+'<strong>'+title+'</strong><small>'+detail+'</small></span><i>›</i>',hot?'quest focus':'quest');
  const progress=(n,total)=>'<progress class="quest-progress" value="'+n+'" max="'+total+'"></progress>';
  function earnings(){
    const next=upgrades.find(([key])=>!farm[key]&&key==='garden')||upgrades.find(([key])=>!farm[key]);
    const auto=h.saving!=null&&!h.own.includes(h.saving)&&cars[h.saving]?h.saving:null;
    const goal=auto!=null?['select'+auto,cars[auto],price[auto]]:next?['build',next[1],next[2]]:null;
    const savings=goal?card(goal[0],data.silver>=goal[2]?'Хватает на покупку':'Осталось '+(goal[2]-data.silver)+' ✦',goal[1],progress(data.silver,goal[2])+data.silver+' / '+goal[2]+' ✦',true):'';
    const crops=(farm.garden?320:0)+(farm.cow?510:0)+(farm.well?190:0);
    const income=h.business.reduce((a,i)=>a+[330,520,860][i],0);
    const body=savings+row(auto!=null?b('forgetCar','Снять цель'):b('garage','Копить на авто'),b('build','Стройка'))+
      card('jobs','Без вложений','Поручения и забеги','От 100 ✦ · Премии за время и груз')+
      card('business','Ремесло · '+h.skill+' изделий','Серьги на заказ','Заготовка 140 ✦ · На свадьбе ещё +185 ✦')+
      card('home','Раз в игровой день','Хозяйство',farm.garden||farm.cow?h.crop===h.day?'Сегодня уже продано':'Продать урожай и молоко · '+crops+' ✦':'Огород за 450 ✦ приносит 320 ✦ в день')+
      card('business','Репутация · '+h.rep,'Своё дело',income?'Каждое утро +'+income+' ✦':'Мастерская, кафе и гостиница');
    sheet('Заработок',body,'earnings',wallet());
  }
  function campaign(hint=false){
    if(crew.locked('story'))return crew.page();
    const r=trip.state,k=path(),c=missions.chapters[k];
    if(!c)return sheet('Брошь у невесты',para(missions.ending(q.signature,r?.ending||q.end))+
      (h.nextCommission?para('Следующая продажа серёг · +'+h.nextCommission+' ✦'):'')+
      '<div class="brief">'+badge('Награда за финал · 300 ✦')+'<strong>'+((r?.ending||q.end)==='cover'?'Расул':'Камиль')+' · дружба +2</strong><small>На стене дома висит маска пальтара.</small></div>'+row(b('home','Домой'),b('close','В игру','main')),'team','Пропавшая застёжка · 8/8');
    if(r?.peers.length&&!crew.open())return team();
    const here=nearGoal(k),at=c.place,duet=r&&k===6;
    const how=duet?'Войдите в круг вдвоём. Оба нажмите «Танцевать» и останьтесь в танце вместе.':c.hint;
    let pay=duet?'60 ✦ за первый танец':k===4?(r?'140 ✦':'140 ✦ и до 40 ✦ за точность')+(q.blank?' · заготовка +110 ✦':'')+(!r&&memory.friend(1)?' · друг +45 ✦':''):c.reward;
    if(r&&story.steps()[k][2]&&k!==2)pay='Личная награда уже получена';
    const action=['Расспросить Амина','Осмотреть ворота','Начать забег','Искать за вывеской','Гравировать','Вызвать пальтара',duet?'Танцевать':'Лезгинка на счёт','Вручить брошь'][k];
    const done=story.steps().map((a,i)=>r?i<k:!!a[2]);
    sheet(c.title,'<div class="steps">'+done.map((d,i)=>'<i class="'+(d?'done':i===k?'now':'')+'"></i>').join('')+'</div>'+
      para(c.plot)+(k===3&&q.asked===1?para('Амин вспомнил чёрную шерстяную маску.'):k===1&&q.asked===0?para('Амин заметил, что знаки читали с конца.'):'')+(k===1?para('На ленте &nbsp; <b>'+gateCode().join('　')+'</b>'):'')+
      '<div class="brief">'+badge(names[at]+' · '+(here?'На месте':Math.ceil(distance(at))+' м'))+'<strong>'+c.verb+'</strong><small>'+pay+'</small></div>'+
      (hint||duet||k===6?para(how):'')+
      list(here?b('do'+k,action,'main'):b('followStory','Идти по стрелке','main'),
        !here?b('travelStory','Быстрый переход · '+names[at]):'')+
      (r?crew.offer('story','Разделить роли с друзьями'):'')+row(b('close','В игру'),!duet&&k!==6?b(hint?'campaign':'hintStory',hint?'Скрыть подсказку':'Подсказка'):''),
      'team',(r?'Вместе':'Пропавшая застёжка')+' · '+(k+1)+'/8');
  }
  const timeText=(hour=sharedStreet.hour(h.hour))=>{return String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.floor(hour%1*60)).padStart(2,'0')};
  function map(){openPage('map')}
  const interiors=[4,10,11,1,5,8,6,9,16,0,0,3,14,0,7];
  function stationLinks(i){
    const room=interiors[i];
    return list(i===17&&onBridge()?para('Ты на мосту. Спустись по ступеням на площадь. Вход под арку между фонарями.'):'',
      i===2?b('ascend','Подняться на башню','main'):i===0?b('stop2','Акайла-кала · панорама'):i>=18?b('travel'+i,'Смотреть со склона','main'):'',
      i===13||i===16?b('party','В свадебный круг','main'):'',
      i>=18?'':b('travel'+i,'Перейти · '+Math.round(distance(i))+' м','main'),b('mark'+i,'Построить маршрут'),i<15?b('drive'+i,'Подъехать на машине'):'',
      room?b('enter'+i,i===5?'В ресторан и спа':'Зайти внутрь'):'',
      i===5?b('garden:stairs','Спуск к пруду')+b('garden:pond','Лужайка и рыбы')+b('garden:tower','Башня отеля'):'',
      i===0?b('circle-doors','Магазины и кафе')+b('cargo','Ящик абрикосов'):i===3?b('home','Обустройство'):i===2?b('circle-tower','Ворота башни'):i===17&&!onBridge()?b('circle-arch','Под арку'):[1,5,6,11].includes(i)?b('business','Дело и серебро'):'',
      trip.state?b('so:rally:'+i,'Позвать компанию сюда'):'',b('map','Карта'));
  }
  function station(i){
    sheet(names[i],stationLinks(i));
  }
  // The map point is the start of the approach, 33 m from the actual doorway.
  const atUpperDoor=()=>!p.inside&&p.car<0&&!p.ride&&!run&&dist(-290.76,-911.02)<5.5;
  const atCafe=()=>!p.inside&&p.car<0&&!p.ride&&!run&&KubachiCafe.near(p.x,p.z);
  let cafeYaw;
  let furnishing=0,decorSeen,placing=false;
  const ownPieces=()=>Object.fromEntries(data.bought.map(i=>[i,data.decor?.[i]??(farm.hidden?.includes(i)?0:1)]));
  function refreshDecor(){
    const shared=!!trip.state;
    p.furnish=shared?p.shared?.decor:ownPieces();
    if(opened==='decor'&&!placing&&decorSeen!==(shared?p.shared:null))showDecor();
  }
  // Controls stay over the current view. The furniture catalogue uses its
  // own camera, so changing a lamp never jumps to another room.
  let roomPending=null,roomPanelKey='';
  const roomIndex=()=>KubachiRooms.roomAt(p.ix,p.iz);
  const houseSettings=()=>trip.state?p.shared?.roomSettings:data.roomSettings;
  function roomPanel(){
    if(p.inside!==21)return;
    const i=roomIndex(),state=houseSettings()?.[i]||{},shared=!!trip.state;
    const wait=shared&&!p.shared,busy=wait||!!roomPending;
    const key=[i,shared,wait,busy,state.dark,state.closed].join('/');
    if(opened==='roomPanel'&&roomPanelKey===key)return;
    if(opened!=='roomPanel'){panel('roomPanel','');el.dataset.mode='roomPanel'}
    roomPanelKey=key;
    const control=(id,path,on,caption)=>b('room:'+id,
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'+caption,on?'lit':'',busy);
    const bulb='M9 17c0-4-3-4-3-8a6 6 0 1112 0c0 4-3 4-3 8ZM10 20h4m-3 2h2';
    const fabric='M2 4h20M4 4v16h16V4M9 4c0 5-1 8-3 10l2 6m7-16c0 5 1 8 3 10l-2 6M4 14h2m12 0h2';
    el.innerHTML='<section class="hm-controls"><div class="hm-head"><strong>'+KubachiRooms.name(p.ix,p.iz)+
      '</strong>'+b('decorate','Обстановка')+'<button data-go="close" aria-label="Закрыть">×</button></div>'+
      (wait?'<small>Обновляем общий дом…</small>':'<div class="hm-toggles">'+
      control('dark',bulb,!state.dark,state.dark?'Включить свет':'Выключить свет')+
      (i!==1?control('closed',fabric,!state.closed,state.closed?'Раздвинуть шторы':'Задвинуть шторы'):'')+'</div>')+'</section>';
  }
  async function roomSwitch(key){
    if(p.inside!==21||roomPending||!['dark','closed'].includes(key))return;
    const i=roomIndex(),on=!houseSettings()?.[i]?.[key],token=trip.state?.room;
    if(key==='closed'&&i===1)return;
    if(trip.state){
      if(!p.shared)return toast('Обновляем общий дом…');
      const request=roomPending={token};
      if(opened==='roomPanel')roomPanel();
      const result=await court.roomSwitch(i,key,on);
      if(roomPending!==request)return;
      roomPending=null;
      if(trip.state?.room!==token)return;
      if(!result||result.error)toast(result?.error||'Не удалось сохранить. Проверь связь');
    }else{
      const settings=data.roomSettings??={};
      (settings[i]??={})[key]=on;
      save();ping();
    }
    if(opened==='roomPanel')roomPanel();
    lastHUD='';
  }
  async function inviteHome(){
    if(!trip.state){
      if(!cloud.ready)return toast('Для игры с друзьями открой Кубачи в Telegram');
      try{await trip.enter(null)}catch{return toast('Не удалось собрать компанию')}
      if(!trip.state)return;
      court.inside();
    }
    close();social.open(true);
  }
  function showDecor(value){
    const i=furnishing,[title,cost]=furnishings[i],shared=!!trip.state;
    decorSeen=shared?p.shared:null;
    const ready=!shared||!!p.shared,old=p.furnish?.[i],cash=shared?p.shared?.cash:data.silver;
    const v=value??(old||1),busy=placing||!ready;
    const color=KubachiRooms.finishes.map((f,n)=>b('de:color:'+(n+1),f,v===n+1?'picked':'',busy));
    const button=old===undefined?'Купить · '+cost+' ✦':old===0?'Поставить':v===old?'Убрать':'Применить';
    if(opened!=='decor'){panel('decor','');el.dataset.mode='decor'}
    p.preview={i,value:v};
    el.innerHTML='<div class="hm-title">'+b('familyInvite','Позвать друга')+b('close','Готово')+'</div>'+
      '<section class="hm-pick"><div class="hm-line">'+b('de:step:-1','‹')+'<strong><small>'+KubachiRooms.places[i]+' · '+(i+1)+'/8</small>'+title+'</strong>'+b('de:step:1','›')+'</div>'+
      '<div class="hm-colors">'+color.join('')+'</div><div class="hm-line"><strong><small>'+(shared?'Общая касса':'У меня')+'</small>'+(ready?cash+' ✦':'…')+'</strong>'+
      b('de:set',placing?'Сохраняем…':!ready?'Обновляем…':button,'main',busy)+'</div></section>';
  }
  async function decorate(id){
    if(p.inside!==21||placing)return;
    if(id==='decorate'){
      const place=KubachiRooms.places.indexOf(KubachiRooms.name(p.ix,p.iz));
      furnishing=place<0?2:place;p.surveyRoom=0;refreshDecor();showDecor();return;
    }
    if(!p.preview||opened!=='decor')return;
    const [,cmd,raw]=id.split(':'),i=furnishing;
    if(cmd==='step'){furnishing=(i+Number(raw)+8)%8;showDecor();return}
    if(cmd==='color'){showDecor(Number(raw));return}
    if(cmd!=='set')return;
    const old=p.furnish?.[i],value=p.preview.value===old?0:p.preview.value;
    if(trip.state){
      if(!p.shared)return;
      placing=true;showDecor(p.preview.value);
      const result=await court.furnish(i,value);
      placing=false;refreshDecor();
      if(!result||result.error){
        toast(result?.error||'Обновляем дом. Повтори действие');return;
      }
    }else{
      const cost=old===undefined?furnishings[i][1]:0;
      if(cost>data.silver)return toast('Нужно ещё '+(cost-data.silver)+' ✦');
      buy(cost,()=>{
        if(old===undefined)data.bought.push(i);
        (data.decor??={})[i]=value;
        farm.hidden=(farm.hidden||[]).filter(id=>id!==i);
        if(!value)farm.hidden.push(i);
      });
    }
    if(opened==='decor')close();
    toast(furnishings[i][0]+(value?' · '+KubachiRooms.places[i]:' · убрано в кладовую'));
  }
  function enterFamily(deck=false,friend=null){
    travel(3);walk.reset();p.inside=21;p.surveyRoom=0;
    const others=trip.state?.peers||[];
    const start=friend?(friend.roomPos??[friend.ix,friend.iz]):deck?[9.77,-1.82]:[0,-.876];
    [p.ix,p.iz]=KubachiRooms.arrival(...start,others);
    cam.yaw=p.a=Number.isFinite(friend?.a)?friend.a:(deck?PI:-PI/2);cam.pitch=.023;
    if(trip.state)court.inside();
    lastHUD='';trip.send();
  }
  function exitFamily(deck){
    if(p.inside!==21)return;
    close();p.surveyRoom=0;
    const choices=deck?[[7.144,-1.29],[7.956,-1.44],[8.731,-1.36],[8.14,-2.16]]:
      [[-4.25,2.115],[-4.23,2.897],[-3.42,2.092],[-3.62,2.819]];
    const spots=choices.map(([u,v])=>KubachiPlot.world(u,v,deck?-PI/2:PI/2));
    const dest=spots.find(([x,z])=>!trip.state?.peers.some(q=>!q.inside&&hypot(q.x-x,q.z-z)<.72))||spots[0];
    place(...dest);
  }
  // Step to the latch with ordinary collision checks. When pulling from
  // outside, take a short step back so the panel can clear the player's hips.
  // Inventory belongs to the gardener. Moving a marker or closing the
  // hatch only changes the drawing pose, never the pail contents.
  let drawingRoom,delivering=false;
  async function takeWater(){
    if(delivering||!p.drawAt)return;
    const start=p.drawAt,token=drawingRoom;
    delivering=true;
    p.bucketFull=1;trip.send();
    let taken=false;
    if(token&&token===trip.state?.room){
      const result=await court.fill(start);
      taken=result&&!result.error;
    }else if(!token&&!trip.state){
      farm.pails={solo:KubachiFruit.capacity};save();taken=true;
    }
    delivering=false;
    if(p.drawAt!==start||token!==trip.state?.room)return;
    p.drawAt=p.drawTime=p.wellLid=p.bucketFull=0;
    if(taken){
      p.pail=KubachiFruit.capacity;p.withdraw=.77;
      toast('Ведро наполнено · хватит на три полива');
      ping();
    }else toast('Не удалось набрать воду. Попробуй ещё раз');
    lastHUD='';trip.send();
  }
  function wellStep(dt){
    if(p.withdraw>0){
      if(p.hit||p.lift||p.inside||p.ride||p.car>=0||!p.pail||p.speed>.12){p.withdraw=0;return false}
      p.withdraw=Math.max(0,p.withdraw-dt);
      const back=Math.min(1,p.withdraw/.217);
      p.a=KubachiPlot.a+PI;
      p.speed=-1.85*back;
      walk.step(dt,cos(p.a)*p.speed,sin(p.a)*p.speed);
      return true;
    }
    if(!p.drawStep&&!p.drawAt)return false;
    if(!world.estate?.isOpen||p.hit||p.lift||p.inside||p.ride||p.car>=0){
      p.drawStep=null;p.wellLid=p.drawTime=p.drawAt=0;return false;
    }
    const {wx,wz}=KubachiPlot.layout;
    const [x,z,a]=KubachiPlot.world(wx+.648,wz+.173,PI);
    const d=hypot(x-p.x,z-p.z);
    if(p.drawStep&&d>.025){
      if((p.drawStep.age+=dt)>1.85){
        p.drawStep=null;p.wellLid=0;toast('Подойди к створке поближе');return false;
      }
      p.a=atan2(z-p.z,x-p.x);
      p.speed=Math.min(1.73,d/Math.max(.001,dt));
      walk.step(dt,cos(p.a)*p.speed,sin(p.a)*p.speed);
    }else{
      p.a=cam.yaw=a;p.speed=0;
      if(p.drawStep){p.drawStep=null;drawingRoom=trip.state?.room;p.drawTime=0;p.drawAt=trip.now();trip.send()}
      walk.step(dt,0,0);
    }
    return true;
  }
  function handleStep(dt){
    const step=p.gateStep;
    if(!step)return false;
    if(p.inside||p.hit||p.car>=0||p.ride||p.lift){p.gateStep=null;return false}
    const side=step.side;
    const facing=KubachiPlot.a-side*PI/2;
    const retreat=step.latched&&side===1?.643*clamp((1.153-p.gardenPull)*2.53,0,1):0;
    const [tx,tz]=KubachiPlot.world(KubachiPlot.layout.hingeX+.735,KubachiPlot.layout.hingeZ+side*(.596+retreat),0);
    const d=hypot(tx-p.x,tz-p.z);
    step.time+=dt;
    cam.yaw+=diff(facing,cam.yaw)*Math.min(1,dt*11);
    if(!step.latched&&(d<.048||step.time>.86)){
      if(!world.estate?.pull(p)){p.gateStep=null;return false}
      step.latched=true;trip.send();lastHUD='';
    }
    if(step.latched&&p.gardenPull<.66){p.gateStep=null;return false}
    p.a=step.latched||d<.18?facing:atan2(tz-p.z,tx-p.x);
    p.speed=Math.min(2.41,d/Math.max(.001,dt));
    walk.step(dt,(tx-p.x)*p.speed/(d||1),(tz-p.z)*p.speed/(d||1));
    return true;
  }
  function familyDoor(){
    if(p.inside||run||p.car>=0||p.ride||p.action||law.rank()||abs(p.x-KubachiPlot.x)>16)return;
    const [x,z]=KubachiPlot.local(p.x,p.z);
    if(abs(p.footY-KubachiPlot.y)>.49)return;
    if(abs(x+4.25)<1.19&&z>1.53&&z<3.22)return ['enter3','Войти в дом'];
    if(x>6&&x<7.89&&abs(z+.991)<1.169)return ['fromDeck','Войти с балкона'];
  }
  function housePlan(){
    const plan=[['Прихожая','Обратно во двор'],['Зал','Прямо из прихожей'],['Гостиная','Первый проход направо'],['Кухня','Направо в гостиной, здесь выход на балкон'],['Музейная','Из зала налево'],['Проходная','Прямо до конца зала'],['Спальня','Из проходной налево'],['Гостевая','Второй проход направо из зала']];
    sheet('Комнаты',list(...plan.map(([room,hint])=>b('close',room+'<b>'+hint+'</b>',room===KubachiRooms.name(p.ix,p.iz)?'main':'')))+
      row(b('decorate','Интерьер'),b('familyInvite','Позвать друга','main')),'floorPlan',trip.state?'Общий дом':'Мой дом');
  }
  function enterHouse(i){
    if(i===3)return enterFamily();
    if(i===5&&!p.inside&&p.car<0&&!p.ride&&atHotel()){
      marker=null;close();delete h.guest;stopAction();reset();lastHUD='';
    }else if((i===7&&atUpperDoor())||(i===1&&atCafe())){
      marker=null;close();delete h.guest;stopAction();reset();lastHUD='';
    }else travel(i);
    if(i===1){cafeYaw=cam.yaw;coffee.enter();cam.pitch=.015}
    walk.reset();p.inside=interiors[i];
    if(i===5){hotel.enter();trip.send();live.wake();return}
    const entrances={0:[-.64,.78,-.26],6:[-.79,.69,-.28],7:[-.88,.05,0],8:[-.88,.05,0],11:[-.93,1.48,.38],12:[-.9,-1,.38]};
    [p.ix,p.iz,p.a]=i===1?live.arrivalPoint([-.8,0,0],true):entrances[i]||[-.8,0,0];
    cam.yaw=p.a;trip.send();
  }
  function party(){
    const here=nearCircle(p);
    const watch=here?b('watch',cam.show?'Вид от героя':'Смотреть со стороны'):'';
    sheet('Свадьба на базаре',list(
      b('vd:wedding','Общая свадьба · Кортеж и подарки'),
      !here?b('travel16','Войти в круг','main'):p.offer?b('withdraw','Отозвать приглашение','main'):b('inviteDance','Пригласить на танец','main'),
      here?b('tricks','Розыгрыши пальтаров'):b('inviteDance','Пригласить на танец'),watch,
      b('guestTalk','Гости свадьбы'),b('circle-yard','Лезгинка на счёт'),b('circle-guests','Угостить гостей')),'party','Базар　/　Музыка и танцы');
  }
  // Only movement towards the buyer counts. A map jump never adds mileage.
  const boxMeters=k=>k===1?88:870;
  const mileage=()=>trip.state?trip.state.freight||0:h.boxMeters;
  const boxAmount=k=>Math.floor(Math.max(0,Math.min(1,(mileage()||0)/boxMeters(k)))*100);
  const boxWorth=(k,late)=>missions.boxPay(k,late||mileage()!=null&&boxAmount(k)<100);
  function delivery(k,late){
    const amount=boxWorth(k,late);
    const good=k===1&&!late;
    h.rep+=good?3:-1;news.note('delivery');
    if(!trip.state){h.boxLate=late;if(h.focus==='cargo')h.focus='story'}
    friend(0,good?2:-1,late?'Абрикосы пошли на компот.':good?'Ящик в школе.':'Говорят, в отеле теперь абрикосовый десерт.');
    credit(amount,(!late&&amount===90?'Довёз курьер. ':'')+(late?'Опоздали. Забрали на компот':good?'Дети встречают Расула!':'У отеля гости. В школе узнали')+(good?' · Репутация +3':' · Репутация −1'));
  }
  const cargoId=()=>trip.state?.cargo??h.cargo??0;
  function cargo(){
    if(crew.locked('box'))return crew.page();
    const k=cargoId(),solo=!trip.state;
    if(k>2)return sheet('Доставка завершена',para(solo&&h.boxLate?'К обеду не успели. Из абрикосов сварили компот.':k===3?'За последним абрикосом дети устроили забег. Выиграл физрук.':'В отеле подали «Абрикосы по-школьному». Расул шутку не оценил.')+b('close','В игру'));
    if(k){
      const target=k+3,hour=k===1?16:18,late=solo&&h.hour>=hour;
      return sheet('Ящик в багажнике',para(names[target]+' · '+boxWorth(k,late)+' ✦ сейчас')+
        (!late&&mileage()!=null?para('Самостоятельная доставка · '+boxAmount(k)+'%'+progress(boxAmount(k),100)+'Проедь к цели ещё '+Math.max(0,Math.ceil(boxMeters(k)-mileage()))+' м за полную оплату '+missions.boxPay(k,false)+' ✦. За передачу без пробега получишь 90 ✦.'):'')+
        para(!solo?'Пробег общий. Доставить может любой из вас.':late?'Опоздали. Теперь примут только на компот.':'Сейчас '+timeText()+' · Успей до '+hour+':00. После срока заплатят 90 ✦.')+
        list(distance(target)<18?b('deliver','Передать ящик','main'):b('followBox','Ехать по стрелке','main'),b('travel'+target,boxWorth(k,late)===90?'К получателю · 90 ✦':'К получателю')));
    }
    const offer=(i,t,deadline)=>card('box'+i,solo?'До '+deadline+':00':'Вместе',t+' · '+missions.boxPay(i,solo&&h.hour>=deadline)+' ✦',
      solo&&h.hour>=deadline?'Уже поздно · Репутация −1':i===1?'Репутация +3 · Расул +2':'Репутация −1 · Расул −1');
    sheet('Ящик абрикосов',para('Расул обещал детям абрикосы. В отеле сорвался десерт на банкет, и повар готов выкупить весь ящик.')+
      (trip.state?crew.offer('box','Выбрать вместе'):'')+
      (distance(0)<16&&!p.inside?offer(1,'В школу',16)+offer(2,'В отель',18):b('travel0','К Расулу на площадь','main'))+
      para('За рулём приблизься к школе на 88 м или к отелю на 870 м. Переход через карту не добавляет пробега. Без полного пробега получишь 90 ✦.'+(solo?' За опоздание тоже 90 ✦. Новый заказ утром.':' Считается пробег всех водителей.')),'box','Базар · '+timeText());
  }
  const {courses,cues}=missions;
  // Telegram streets differ from the short legacy tracks in courier.js.
  const jobs=KubachiCourier.jobs.map((job,i)=>({...job,par:[32,20,46,195][i],reward:[160,125,230,940][i]}));
  const jobRoutes=[[0,1],[15,2],[0,4,3],[4,3,5]];
  const jobTasks=[['park'],['pass'],['park','park'],['park','park']];
  const directions=[
    'Остановись у Мархарая. За целую начинку заплатят больше.',
    'Добеги до ворот. После оклика прыгни на бегу и поймай ключ за +35 ✦. Можно включить бег ×2.',
    'У школы забери команду. Отвези ребят на матч во двор семейного дома. При ударе мяч выкатывается из сетки.',
    'Забери штатив у семейного дома и остановись у отеля для съёмки. На обеих точках затормози.'
  ];
  const stamp=seconds=>seconds.toFixed(1)+' с';
  function jobsPage(){
    sheet('Поручения',jobs.map((j,i)=>card('jobInfo'+i,j.foot?'Пешком':'За рулём',j.name,
      j.reward+'–'+(missions.racePay(j,0,0).total+(i===1?35:0))+' ✦ · '+names[jobRoutes[i].at(-1)])).join('')+
      para('Испытания пешком · '+data.wins.filter(Boolean).length+' / 11')+list(...courses.map((c,i)=>b('raceInfo'+i,c.name+(data.wins[i]?' ✓':'')+'<b>'+missions.footPay[i]+' ✦</b>')),b('earnings','Другой заработок')));
  }
  function terms(i,foot,bumps=0){
    const course=courses[i],road=foot?course.route:jobRoutes[i],j=jobs[i];
    const record=foot?h.bestRuns?.[i]:data.records[i];
    return '<div class="brief">'+badge(foot||j.foot?'Пешком':'За рулём')+
      '<strong>'+road.map(n=>names[n]).join(' → ')+'</strong><small>Финиш +'+(foot?missions.footPay[i]:j.reward)+' ✦</small></div>'+
      (foot?para(course.brief)+para('Кнопка ×2 ускоряет бег. Стрелка указывает направление по прямой.')+para('Быстрее '+course.par+' с · +40 ✦<br>Без ошибок на отметках · +40 ✦'):
        para(directions[i])+para('Быстрее '+j.par+' с · +60 ✦'+(j.cargo?'<br>За груз +'+missions.racePay(j,0,bumps).care+' ✦ · каждый удар −15 ✦':'')))+
      (record?para('Личный рекорд · '+stamp(record)):'');
  }
  function jobInfo(i,foot=false){
    sheet(foot?courses[i].name:jobs[i].name,(foot?'':para(jobs[i].line))+terms(i,foot)+
      crew.offer((foot?'race':'job')+i,'Эстафета с друзьями')+row(b('jobs','Назад'),b((foot?'race':'job')+i,run?'Сменить маршрут':'На старт','main')),'job',foot?'Испытание':jobs[i].person);
  }
  function runPanel(){
    if(!run)return jobsPage();
    const {i,foot,bumps,elapsed,leg,tasks,misses}=run;
    sheet('Пауза · '+stamp(elapsed),badge('Этап '+(leg+1)+'/'+tasks.length+' · '+(cues[tasks[leg]]||'Финиш'))+
      (run.joint?para(run.joint.key?'Ключ · 125 ✦ за первый проход, +60 ✦ быстрее 20 с, +35 ✦ за прыжок.':
        'Каждому '+(foot?missions.footPay[i]+30:jobs[i].reward+35)+' ✦. Без ошибок на обоих участках ещё 70 ✦. В финале решите, взять ли ещё 60 ✦.'+(!foot&&i===1?' Бегуну за прыжок +35 ✦.':'')):terms(i,foot,bumps))+(foot?para('Ошибки · '+misses):'')+row(b('cancel','Прервать'),b('close','Продолжить','main')));
  }
  function race(i,foot=false,fromStory=false){
    const route=foot?courses[i].route:jobRoutes[i],car=!foot&&!jobs[i].foot;
    travel(route[0],car);
    const finish=route[1],[x,z]=spots[finish];
    p.a=cam.yaw=atan2(z-p.z,x-p.x);
    const marks=missions.challenge(i);
    run={i,foot,car,route,tasks:foot?courses[i].tasks:jobTasks[i],leg:0,finish,elapsed:0,bumps:0,
      marks,attempt:0,hold:0,misses:0};marker=null;
    const start=()=>toast((car?'За рулём':'Пешком')+' · '+(cues[run.tasks[0]]||'До ворот быстрее 20 с'));
    run.story=fromStory;
    if(fromStory)start();else film.depart(i,foot,start);
  }
  function passLeg(){
    if(run.joint){
      const r=run;run=null;
      if(r.joint.id!==trip.state?.team?.id||r.joint.turn!==trip.state.team.turn)return;
      crew.play((r.joint.key?Number(r.elapsed<20):Number(!r.misses&&!r.bumps))+(r.caught?2:0));
      ping();toast('Участок пройден · передаём результат');return;
    }
    if(++run.leg===run.tasks.length)return finishRun();
    run.finish=run.route[run.leg+1];run.hold=0;run.near=false;run.jumped=false;
    ping();const target=run.finish;
    film.handoff(run.i,run.foot,null,()=>toast('Дальше · '+names[target]));
  }
  function aim(){
    const [x,z]=spots[run.route[(run.joint?.n??run.leg)===0?2:1]];
    return diff(atan2(z-p.z,x-p.x),cam.yaw);
  }
  function trialInput(n){
    if(!run?.near||!run.foot)return;
    const {marks,leg,tasks}=run,task=tasks[leg];
    if(task==='memory'){
      if(opened==='trial'){close();return passLeg()}
      return sheet(marks.ask,'<div class="cipher">'+marks.seen.map(n=>signs[n]).join('　')+'</div>'+row(b('trial','Запомнил','main')),'trial');
    }
    if(task==='recall'){
      if(!Number.isInteger(n))return sheet(marks.question,para('Выбрано · '+run.attempt+' / '+marks.answer.length)+'<div class="row seals">'+signs.map((s,i)=>b('trial'+i,s)).join('')+'</div>','trial');
      if(n!==marks.answer[run.attempt]){
        run.attempt=0;run.misses++;toast(run.joint?'Сверь записку друга. Базовая оплата сохранится.':'Не совпало. Премию за время ещё можно взять.');return trialInput();
      }
      if(++run.attempt<marks.answer.length){ping();return trialInput()}
      close();return passLeg();
    }
    if(task!=='beat')return;
    if(opened!=='trial'){
      sheet('Поймай ритм',para('Нажми, когда бегунок в золотой зоне.')+'<div class="beat-track"><i></i></div>'+b('trial','Хлопок','main'),'trial');
      el.querySelector('.beat-track i').style.animationDuration=((run.joint?.n??leg)?1.05:1.4)+'s';
      return;
    }
    const bar=el.querySelector('.beat-track'),{left,width}=bar.getBoundingClientRect();
    if(abs((bar.firstChild.getBoundingClientRect().left+4-left)/width-.5)>.17){
      run.misses++;return toast('Мимо. Смотри на золотую зону.');
    }
    close();passLeg();
  }
  function tickRun(dt,drive){
    run.elapsed+=dt;
    if(drive!==run.car||p.ride||p.inside||p.hover){run=null;toast('Маршрут прерван · смена транспорта');return}
    const task=run.tasks[run.leg];
    if(run.keyJump&&!run.caught&&p.lift>.15){run.caught=true;ping();toast('Ключ пойман · на финише ещё 35 ✦')}
    const near=distance(run.finish)<(drive?13:run.foot?5:9);
    if(!run.foot&&run.i===1&&!run.called&&distance(2)<42){
      run.called=true;voice.speak('keeper','Лови ключ!');toast('Прыгни на бегу до ворот за +35 ✦');
    }
    if(!near){
      if(run.near&&task!=='pass'&&task!=='park'){run.misses++;toast('Покинул отметку · премия за точность потеряна')}
      run.hold=0;run.near=false;return;
    }
    if(!run.near&&task!=='pass')toast(cues[task],1300);
    run.near=true;
    if(missions.checkpoint(run,dt,abs(p.speed),run.jumped&&p.lift>.15,task==='turn'?aim():0))passLeg();
  }
  function finishRun(){
    const r=run,{i,foot,elapsed,bumps}=r;run=null;
    const times=foot?(h.bestRuns||=[]):data.records;
    if(!foot)news.note(['chudu','key','ride','clouds'][i]);
    const record=!times[i]||elapsed<times[i];
    if(record)times[i]=elapsed;
    if(foot)data.wins[i]=true;
    if(!foot&&i===1&&!crew.locked('story')&&trip.state?.stage===2){h.keyTime=elapsed;trip.send({stage:3})}
    const j=jobs[i],c=courses[i],pay=foot?null:missions.racePay(j,elapsed,bumps);
    const total=foot?missions.footPay[i]+missions.medal(r,c):pay.total;
    const changes=foot?({3:5,5:6,6:7,8:9})[i]:null;
    const echo=changes?memory.street(changes):'';
    const detail=foot?'Время +'+(elapsed<c.par?40:0)+' ✦ · Без ошибок +'+(r.misses?0:40)+' ✦':
      'Время +'+pay.speed+' ✦'+(j.cargo?' · Груз +'+pay.care+' ✦':'');
    $('notify').hidden=true;
    if(!foot&&i===1){
      const earned=total+(r.caught?35:0);
      data.silver+=earned;save();ping();
      if(r.story)return film.progress(2,earned,stamp(elapsed)+' · тайник у ворот',()=>follow('story'));
      return film.arrival(i,foot,earned,()=>toast('Ключ доставлен · '+stamp(elapsed)));
    }
    data.silver+=total;save();ping();
    film.arrival(i,foot,total,()=>sheet((record?'Рекорд · ':'Финиш · ')+stamp(elapsed),para((foot?c.end:j.ending)+echo)+
      '<div class="brief">'+badge('Всего +'+total+' ✦')+'<strong>Финиш +'+(foot?missions.footPay[i]:j.reward)+' ✦</strong><small>'+detail+'</small></div>'+
      row(b('close','В село','main'),b((foot?'race':'job')+i,'Повторить'),b(echo?'people':'jobs',echo?'К знакомым':'Забеги')),'result','Кошелёк · '+wallet()),null,!foot&&bumps>2);
  }
  const upgrades=[['flooring','Ремонт первого этажа',1200],['upper','Обустроить второй этаж',5200],
    ['garden','Разбить огород',450],['cow','Купить корову',1350],['well','Ремонт колодца',680],['balcony','Мебель на террасу',980]];
  const furnishings=[['Герань',60],['Ковёр',100],['Фонари',140],['Гирлянда',180],['Чеканный кувшин',220],['Сундук',260],['Картина',310],['Верстак',390]];
  function settings(){openPage('settings')}
  function buy(cost,fn){
    if(data.silver<cost)return toast('Нужно ещё '+(cost-data.silver)+' ✦');
    data.silver-=cost;fn();save();ping();
  }
  const fleetVersions=/* FLEET_VERSIONS */[];
  const carPhoto=i=>'highland/fleet/show'+i+'.webp?v='+(fleetVersions[i]||'garage2');
  const carImage=i=>'<img src="'+carPhoto(i)+'" alt="">';
  function openHood(garageService=false){
    const car=garageService?null:p.car>=0?p:park.nearby()?p.park:null;
    const i=car?.car??h.auto,r=car?.stolen?car.loanDamage:fleet.data(i);
    if(!r?.fault)return garage();
    if(p.ride||p.hover)return toast('Сначала выйди из машины');
    if(law.rank()||convoy.open()&&convoy.member()){
      if(p.car>=0&&!convoy.active())inCar(false);
      return toast(convoy.active()?'Заверши погоню в меню «Экипаж»':'Уйди от патруля пешком и вернись к машине');
    }
    if(p.car>=0&&!garageService){
      close();inCar(false);
      if(park.nearby())toast('Теперь открой капот');
      return;
    }
    if(car&&park.nearby()&&!p.park.hood){close();park.toggle();trip.send();return}
    close();opened='bonnet';play.hidden=true;$('tags').hidden=true;
    const end=()=>{cleanup=null;close();if(garageService||!park.nearby())garage()};
    const scene=KubachiBonnet({car:i,paint:car?.paint??h.paint[i]??0,fault:r.fault,seed:r.seed,
      onClose:end,onFixed(){fleet.service(i,false,r);end();trip.send();toast('Двигатель снова работает');ping()}});
    cleanup=()=>scene?.close();tg.back(()=>scene.close());
  }
  // Only signed receipts can select the replica. Keep the player's
  // custom paint, cabin and livery separate so they can switch back.
  function trophy(car){
    return h.nightPick&&cloud.trophies?.find(t=>t.car===car&&t.contest===h.nightPick);
  }
  function trophyLook(c){
    if(!c||c.stolen||c.car<0)return;
    const t=trophy(c.car);
    if(t){c.paint=t.paint;c.livery=t.stripe;c.kit=t.kit}
  }
  const prizeImage=k=>carImage(k)+'<canvas data-night-thumb="'+k+'" width="228" height="100" hidden></canvas>';
  function nightKeys(model,refresh=false,exact=false){
    const items=cloud.trophies||[];
    const t=items.find(v=>v.car===model)||(exact?null:items[0]),selected=t&&h.nightPick===t.contest;
    const fmt=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+','+String(Math.floor(ms%1000/10)).padStart(2,'0');
    const strip=items.map(v=>b('nightShow'+v.car,prizeImage(v.car),t===v?'on':'').replace('<button','<button aria-label="'+html(cars[v.car])+'"')).join('');
    sheet('Ночные трофеи',(t?
      '<div class="nr-key-card"><img class="nr-preview" src="'+carPhoto(t.car)+'" alt=""><canvas id="nr-car" width="684" height="300" class="nr-preview" hidden></canvas>'+
      '<h3>'+html(cars[t.car])+'</h3><p>Соперник · '+html(t.rival)+'<br>Твоё время · '+fmt(t.time)+'</p></div>'+
      (items.length>1?'<div class="gr-strip">'+strip+'</div>':'')+
      row(b('nightTake'+t.car,'За руль','main'),selected?b('nightOwn','Вернуть свой дизайн'):b('garage','Гараж')):
      para(refresh?'Проверяем ключи…':'Победи в ночном заезде с другом или с ботами на уровне «Знатоки» или «Мастера».'))+
      '<p>На каждую модель сохраняется первый трофей. Свой дизайн можно вернуть в любой момент.</p>'+
      row(b('races','На гонку'),selected||!t?b('garage','В гараж'):''),'nightKeys','Кубачи · коллекция '+items.length+' / 12');
    if(t){
      KubachiNightPreview(world,$('nr-car'),t);
      el.querySelector('.gr-strip .on')?.scrollIntoView({inline:'center',block:'nearest'});
      if(items.length>1&&window.IntersectionObserver){
        const observer=new IntersectionObserver(entries=>{
          for(const {target,isIntersecting} of entries)if(isIntersecting){
            observer.unobserve(target);
            const canvas=target.querySelector('canvas');
            const item=items.find(v=>v.car===Number(canvas.dataset.nightThumb));
            if(item&&item!==t)KubachiNightPreview(world,canvas,item);
          }
        });
        for(const btn of el.querySelectorAll('.gr-strip button'))observer.observe(btn);
        cleanup=()=>observer.disconnect();
      }
    }
    if(exact&&!t&&!refresh)return sheet('Трофей',para('Не удалось проверить ключи.')+row(b('nightPrize'+model,'Повторить'),b('garage','В гараж')),'nightKeys');
    if(refresh&&cloud.ready){
      const panel=el.firstElementChild;
      cloud.refreshTrophies().then(updated=>{
        if(panel?.isConnected&&(!t||updated.length!==items.length))nightKeys(model,false,exact);
      }).catch(()=>{if(panel?.isConnected&&!t)sheet('Ночные трофеи',para('Не удалось проверить ключи.')+row(b(exact?'nightPrize'+model:'nightKeys','Повторить'),b('garage','Назад')),'nightKeys')});
    }
  }
  // One car at a time, large. The strip below holds the whole street.
  let shown;
  function garage(look=h.auto){
    if(p.park?.salvage)return toast('Сельчане тянут машину к серым воротам');
    $('notify').hidden=true;
    const i=h.auto,k=shown=cars[look]?look:i,own=h.own.includes(k),here=k===i;
    const wear=h.wear[k]||0,level=h.tune[k]||0,book=fleet.data(k),lack=price[k]-data.silver;
    const cosmetic=book.scars.length||book.damage;
    const left=opened==='garage'?el.querySelector('.gr-strip')?.scrollLeft:null,n=cars.length;
    const strip=cars.map((name,j)=>b('garageSee'+j,(trophy(j)?prizeImage(j):carImage(j))+(h.own.includes(j)?'':'<small>'+price[j]+' ✦</small>'),(j===k?'on':'')+(h.own.includes(j)?'':' shop')).replace('<button','<button aria-label="'+name+'"')).join('');
    const main=!own?b('select'+k,lack>0?'Не хватает '+lack+' ✦':'Купить за '+price[k]+' ✦','main'):
      !here?b('select'+k,'Выбрать эту машину','main'):book.fault?b('garageBonnet','Открыть капот','main'):b('rideNow','За руль','main');
    const tile=(id,ico,name,detail,off)=>b(id,icon(ico,24)+'<span>'+name+'<small>'+detail+'</small></span>','',off);
    sheet('','<div class="gr-stage"><img src="'+carPhoto(k)+'" alt="'+cars[k]+'">'+(trophy(k)?'<canvas id="nr-garage" width="684" height="300" hidden></canvas>':'')+b('garageSee'+(k+n-1)%n,'‹').replace('<button','<button aria-label="Предыдущая"')+b('garageSee'+(k+1)%n,'›').replace('<button','<button aria-label="Следующая"')+
      '<div><h2>'+cars[k]+'</h2><p>'+(own?(here?'Твоя машина':'В гараже')+' · '+fleet.fmt(book.m)+' · Износ '+wear+'%':'В автосалоне · '+price[k]+' ✦')+'</p></div></div>'+
      '<div class="gr-strip">'+strip+'</div>'+row(main,b('races','На гонку'))+b('um:home','Авторынок · с пробегом')+
      (cloud.ready?b('nightKeys',trophy(k)?'Трофей · '+html(trophy(k).rival):'Ночные трофеи · '+cloud.trophies.length,'nr-key'):'')+
      (here?'<div class="gr-tiles">'+tile('workshop','tune','Тюнинг','Цвет и обвес')+tile('boost','up','Мотор',level===3?'Максимум':level+'/3 · '+(level+1)*430+' ✦',level===3)+
        tile('fix','rescue','Сервис',wear?wear*12+' ✦':cosmetic?'Кузов · бесплатно':'Всё в порядке',!(wear||cosmetic)||!!book.fault)+tile('logbook','book','История','Поездки и аварии')+'</div>'+
        '<h3 class="quiet">Прокатиться</h3><div class="grid">'+b(trip.state?'convoy':'keysStory',trip.state?'Угон вместе':'Погоня')+b('towerDrive','К башне')+b('yardDrive','К свадьбе')+(trip.state?'':b('witness','Свидетель ДТП'))+'</div>':''),'garage');
    if(trophy(k))KubachiNightPreview(world,$('nr-garage'),trophy(k));
    const line=el.querySelector('.gr-strip'),pick=line.querySelector('.on');
    line.scrollLeft=left??0;
    if(pick)line.scrollLeft=clamp(line.scrollLeft,pick.offsetLeft+pick.offsetWidth-line.clientWidth+20,pick.offsetLeft-20);
  }
  function offer(i){
    if(!cars[i]||h.own.includes(i))return garage(i);
    shown=i;
    const lack=price[i]-data.silver,[,l,w,height]=world.atlas.garage[i];
    sheet(cars[i],'<img class="showcase" src="'+carPhoto(i)+'" alt="'+cars[i]+'">'+
      para('Цена · '+price[i]+' ✦ &nbsp; / &nbsp; '+[l,w,height].map(n=>(n/1000).toFixed(2)).join(' × ')+' м')+
      (i===10?para('Giulia Quadrifoglio · красный спортседан с четырьмя выпускными патрубками.'):i===11?para('Летающий концепт · нажми «Взлёт», управляй стрелками и выбери «Посадка» над свободной дорогой.'):'')+
      (lack>0?para('Не хватает '+lack+' ✦. Можно заработать на заездах.')+(i>=10?row(b('business','Дело и серебро'),b('home','Хозяйство')):''):'')+
      row(lack>0?b('saveCar'+i,'Копить на эту машину','main'):b('purchase'+i,'Купить за '+price[i]+' ✦','main'),b('garage','В гараж')));
  }
  function unlockCar(i){
    if(h.saving===i)delete h.saving;
    if(!h.own.includes(i))h.own.push(i);
    h.auto=i;world.orderCar(i);
  }
  function choose(i){
    delete h.nightPick;unlockCar(i);
    if(p.car>=0&&!p.stolen)inCar(true);
    garage();
  }
  function morning(){
    h.day++;h.hour=7.5;h.cargo=0;
    const income=h.business.reduce((a,i)=>a+[330,520,860][i],0);
    credit(income,trip.state?.started?'Доход за день':'Утро · день '+h.day);family.surprise();
  }
  const {teaX,teaZ,teaY}=KubachiPlot.layout;
  const teaPoint=KubachiPlot.world(teaX,teaZ,0);
  const teaPlaces=[[-.98,.562,0],[.98,.562,PI],[-.98,-.562,0],[.98,-.562,PI]]
    .map(([x,z,a])=>KubachiPlot.world(teaX+x,teaZ+z,a));
  const gardenItems=[['runner','Тканая дорожка',60],['samovar','Самовар и чай',120],['garland','Гирлянда',90]];
  const inOrchard=()=>!p.inside&&p.car<0&&!p.ride&&!p.hit&&!p.climb&&!p.action&&!p.lift&&!run&&!law.rank()&&dist(...teaPoint)<6.1;
  const servedTea=()=>!!(p.orchardSeat&&(p.yardFarm||farm).orchard?.samovar);
  const atMarket=()=>!p.inside&&p.car<0&&!p.ride&&!p.action&&!p.hit&&!p.lift&&!p.climb&&!run&&!law.rank()&&distance(0)<7;
  const garden=KubachiGarden({p,data,trip,court,el,b,html,panel,row,list,para,save,ping,toast,
    getPage:()=>opened,near:inOrchard,atMarket,sit:sitOutside,close,place,peers:()=>peers,travel,
    resetHeight:()=>walk.step(0,0,0)});
  let arranging=false,orchardSeen;
  function teaMenu(){
    if(!inOrchard())return;
    const shared=!!trip.state,doc=shared?p.shared:farm;
    orchardSeen=doc;$('notify').hidden=true;
    const amount=shared?(doc?.cash??0):data.silver;
    const options=gardenItems.map(([key,label,cost],i)=>{
      const item=doc?.orchard?.[key],price=item==null?cost:0;
      return b('layTea'+i,label+'<b>'+(item?'Убрать':price?price+' ✦':'Поставить')+'</b>','',!doc||arranging||amount<price);
    });
    const kg=garden.bag();
    const grill=KubachiFruit.barbecue(doc?.grove,Date.now()+(shared?p.courtClock||0:0)).state;
    const flame=({turn:'Перевернуть',serve:'Шашлык готов',burnt:'Снять с огня',first:'На углях',second:'На углях'})[grill];
    sheet('В тени деревьев','<div class="grid">'+b('fruitTrees','Деревья'+(kg?' · '+kg+' кг':''),'main',!doc||arranging)+
      b('fruitGrill',flame||'Мангал','',!doc||arranging)+'</div>'+
      row(b('teaSit',garden.portions()?'За стол · шашлык':'Сесть за стол','',arranging),kg?b('travel0','На базар','main',arranging):'')+
      (doc?list(...options):para('Открываем общий двор…'))+
      para(shared?'Сажайте и готовьте по очереди. Урожай и выручка общие.':'Собери яблоки, продай на базаре и поставь мангал.')+
      (shared?'':row(b('yd:open','Пригласить друзей'))),'orchard',
      (shared?'Общий сад':'Мой сад')+' · '+amount+' ✦');
  }
  async function layTea(i){
    if(arranging||opened!=='orchard'||!inOrchard()||!gardenItems[i])return;
    const [key,label,cost]=gardenItems[i],shared=!!trip.state,doc=shared?p.shared:farm;
    if(!doc)return;
    const old=doc.orchard?.[key],on=!old;
    if(shared){
      arranging=true;teaMenu();
      const result=await court.orchard(i,on);
      arranging=false;
      if(opened!=='orchard')return;
      if(!result||result.error){teaMenu();return toast(result?.error||'Подожди, пока двор обновится')}
    }else{
      if(old==null&&data.silver<cost)return;
      buy(old==null?cost:0,()=>{(farm.orchard??={})[key]=on});
    }
    close();toast(label+(on?' · в саду':' · убрано'));
  }
  function sitOutside(){
    if(!inOrchard()||arranging)return;
    const seat=teaPlaces.map(([x,z],i)=>({i,d:dist(x,z)}))
      .filter(({i})=>!peers.some(q=>!q.stale&&q.orchardSeat===i+1)).sort((a,b)=>a.d-b.d)[0];
    if(!seat)return toast('Все места заняты');
    const [x,z,a]=teaPlaces[seat.i],y=KubachiPlot.y+teaY;
    close();walk.reset(y);
    Object.assign(p,{x,z,a,footY:y,supportY:y,speed:0,orchardSeat:seat.i+1});
    cam.yaw=KubachiPlot.a-PI/2+.093;cam.pitch=.052;cam.walkY=null;
    trip.send();lastHUD='';
  }
  function leaveTea(){
    if(!p.orchardSeat)return;
    const seat=p.orchardSeat-1;
    const spots=[seat,seat^1,seat^2,seat^3].map(i=>KubachiPlot.world(teaX+(i%2?.948:-.948),teaZ+(i>1?-1.645:1.645),i>1?-PI/2:PI/2));
    const [x,z,a]=spots.find(([u,v])=>!peers.some(q=>!q.stale&&hypot(q.x-u,q.z-v)<.683))||spots[0];
    p.orchardSeat=0;p.teaAt=p.teaLift=0;p.x=x;p.z=z;cam.yaw=p.a=a;cam.pitch=.035;
    walk.reset();walk.step(0,0,0);lastHUD='';trip.send();
  }
  function home(){
    court.clear();
    const here=distance(3)<16,up=upgrades.filter(([key])=>farm[key]).length;
    sheet('Семейный дом','<div class="property"><img src="highland/fleet/house.webp?v=a4" alt="Крыльцо и двор"><span>'+
      (here?'Вы дома':Math.round(distance(3))+' м от вас')+'</span></div>'+
      court.entry()+row(b('travel3',here?'Во двор':'К дому','main'),b('build','Строить · '+up+'/6'),b('mark3','Маршрут'))+
      '<div class="grid">'+b('enter3','Войти в дом')+b('terrace','На террасу')+b('well','К колодцу')+b('gate','Вход с улицы')+b('orchard','В сад')+
      (farm.upper?b('loft','Второй этаж'):'')+b('furniture','Интерьер')+b('rest','До утра','',!here)+'</div>'+
      (farm.paltar?para('Свадебная маска · подарок пальтара'):'')+
      list(farm.veg?b('sellVeg','Продать овощи · '+(farm.veg*35)+' ✦'):'',farm.garden||farm.cow?b('harvest','Продать урожай и молоко','',h.crop===h.day):'',b('family-book','Семейная история')),'home');
  }
  function build(){
    sheet('Стройка',para('Колодец в стене слева от садовой тропы, за красной створкой. Ремонт добавит 190 ✦ к продаже урожая и молока раз в день.')+
      list(...upgrades.map(([field,name,cost],i)=>b('improve'+i,name+'<b>'+(farm[field]?'Готово':cost+' ✦')+'</b>','',!!farm[field])))+
      (!farm.flooring?para('Для второго этажа сначала отремонтируй первый.'):'')+
      row(b('home','К дому'),b('jobs','Заработать')),'build');
  }
  function yard(point){
    travel(3);
    if(point==='orchard'&&trip.state){
      const {me,peers:friends}=trip.state,places=KubachiPlot.orchardArrivals;
      const slot=[me,...friends.map(u=>u.pid)].sort().indexOf(me);
      const approach=places.map((_,i)=>places[(slot+i)%places.length]).find(([x,z])=>
        !friends.some(q=>!q.stale&&!q.inside&&hypot(q.x-x,q.z-z)<.861));
      place(...(approach||places[slot%places.length]));
    }else if(point!=='home')place(...KubachiPlot.points[point]);
    cam.pitch=point==='well'?.049:point==='gate'?.081:.035;
  }
  const ventures=[['Ювелирная мастерская',2600,11],['Кафе',4500,1],['Гостиница',7900,5]];
  function business(){
    sheet('Дело и серебро',(h.nextCommission?para('После свадьбы · за следующую продажу ещё '+h.nextCommission+' ✦'):'')+para('Репутация '+h.rep+' · Заготовки '+h.metal+' · Серьги '+h.orders+' · Мастерство '+h.skill)+
      '<div class="brief">'+badge('Заказ · '+(h.orders?3:h.metal?2:1)+'/3')+'<strong>'+(h.orders?'Продай серьги':h.metal?'Вырежи узор на комбинате':'Купи серебряную заготовку')+'</strong>'+
      '<small>Сделай серьги на комбинате. На базаре и в отеле их купят по обычной цене, на свадьбе доплатят 185 ✦.</small></div>'+
      (trip.state?crew.offer('forge','Взять парный заказ'):'')+list(h.orders?b('sell','Продать · '+(missions.orderPay(h,distance(16)<6)+(h.nextCommission||0))+' ✦','main'):h.metal?b('forge','Сделать серьги','main'):b('metal','Купить заготовку · 140 ✦','main'),
        !trip.state?b('followForge','Следить за заказом'):'',h.orders?b('travel16','На свадьбу · '+(missions.orderPay(h,true)+(h.nextCommission||0))+' ✦'):b('travel6','На комбинат'),
        b('vd:shop','Своя мастерская · Клеймо и заказы'),h.metal||h.orders?b('metal','Ещё заготовка · 140 ✦'):'',h.orders&&h.metal?b('forge','Сделать ещё серьги'):'',
        para('Мастерская · 2 изделия. Кафе · 3 репутации. Гостиница · 6 репутации.'),
        ...ventures.map(([name,cost],i)=>b('venture'+i,name+'<b>'+(h.business.includes(i)?'✓':cost+' ✦')+'</b>','',h.business.includes(i))),
        '<div class="brief">'+badge(h.garageShop?'Свой бокс · выполнено '+h.serviceCount:'Выездной сервис · '+Math.min(h.serviceCount||0,2)+'/2')+
        '<strong>'+(h.garageShop?'Бокс открыт':h.serviceCount>=2?'Бокс доступен':h.serviceCount?'Остался один заказ':'Выполни два заказа')+'</strong>'+
        '<small>Свой бокс даёт ещё 70 ✦ за каждый ремонт или буксировку.</small></div>',
        b('deal:pick:service','Взять машину в ремонт'),b('deal:pick:rescue','Вытащить Ниву'),
        h.garageShop?'':b('openBay','Открыть свой бокс · 1 800 ✦','',!(h.serviceCount>=2)),
        b('earnings','Заработок'),b('map','Карта')));
  }
  let mystery,answer=[];
  function casePage(i,retry=false){
    const cases=data.cases||={solved:[0,0],open:[]};
    const mix=()=>[0,1,2].sort(()=>Math.random()-.5);
    const log=cases.open[i]||={order:mix(),marks:mix(),mistakes:0,found:0};
    const plot=KubachiMystery.story(i,log);
    mystery={i,log,plot};save();
    const addresses=missions.clues[i],ready=log.found===3;
    const n=log.found&1?1:0,at=addresses[n];
    sheet(KubachiMystery.titles[i],para(plot.intro)+addresses.map((k,j)=>log.found&(1<<j)?
      '<div class="brief">'+badge('✓ '+names[k])+'<small>'+plot.clues[j]+'</small></div>':'').join('')+
      (ready?para((retry?'Показания не сходятся. ':'')+plot.question)+list(...plot.options.map((item,j)=>b('solve'+j,item+(answer.includes(j)?' · '+(answer.indexOf(j)+1):''),'',answer.includes(j))))+
        (answer.length?b('case'+i,'Очистить порядок'):'')+para('Ошибка уменьшает премию на 35 ✦. За разгадку получишь минимум 60 ✦.'):
        list(within({at,radius:5})?b('clue'+n,'Изучить · '+names[at],'main'):
          (!trip.state?b('followCase'+i,'Идти по стрелке · '+names[at],'main'):'')+b('travelClue'+n,'Перейти · '+names[at])))+
      row(b('close','В игру'),crew.offer('case'+i,'Вместе')),'case','Улики · '+(ready?2:log.found?1:0)+'/2  /  '+missions.casePay(log)+' ✦');
  }
  function profile(i,direct=false){
    const r=residents[i];
    const t=i<3?memory.pending(i):null;
    if(t&&direct&&nearby===i)return film.scene(i,t.title,[[1,t.text,'point']],{
      tag:'История соседа',options:[...t.options.map(([label,pay],n)=>[label+(pay?' · '+pay+' ✦':''),()=>act('choice'+(i*2+n))]),['Ещё',()=>profile(i)]]});
    if(t)voice.neighbour(i,t.text,{group:'scene'});
    const storyIndex=t?stories.findIndex(a=>a.title===t.title):-1;
    sheet(r.name,(t?para('<b>'+t.title+'</b>')+list(...t.options.map(([name,pay],n)=>b('choice'+(i*2+n),name+(pay?' · '+pay+' ✦':'')))):'')+para(memory.status(i))+
      (storyIndex>=0?consult(storyIndex):'')+
      list(memory.angry(i)?b('apology'+i,'Извиниться лично','main'):'',b('greet'+i,'Поздороваться'),b('visit'+i,'Зайти в гости'),b('invite'+i,'Пригласить домой'),b('people','К знакомым')));
  }
  function activity(id,n){
    const i=h.auto;
    if(p.hover&&['rideNow','select','purchase'].includes(id))return toast('Сначала посади машину на дорогу');
    switch(id.replace(/\d+$/,'')){
      case 'fullscreen':return tg.toggleFull().then(ok=>{if(!ok)toast('Полный экран недоступен в этом окне')});
      case 'subtitles':h.subtitles=!h.subtitles;save();return settings();
      case 'voices':return startChooser();
      case 'audio':h.quiet=!h.quiet;if(h.quiet){inspector.stop();voice.stop()}EngineSound.setMuted(!!pauseState||h.quiet);hearYard();if(!h.quiet&&!pauseState)music.unlock();save();return settings();
      case 'meter':world.device.meter.toggle();return;
      case 'fpsReport':return world.device.meter.report();
      case 'render-auto':case 'render-eco':case 'render-balanced':case 'render-fast':case 'render-max':
        world.device.choose(id.slice(7));return settings();
      case 'quality':world.device.shadows=world.renderer.shadowMap.enabled=!world.renderer.shadowMap.enabled;return settings();
      case 'rescueNow':close();return rescue();
      case 'local':case 'server':return cloud.resolve(id==='local');
      case 'faces':return dressing(p.look);
      case 'fabric':return dressing(n);
      case 'zoomLook':return dressing(previewIndex,!fullFigure);
      case 'facePick':return chooseLook(n);
      case 'heroes':return startChooser();
      case 'cast':turn=.16;chooseHero(n,firstChoice);return voice.preview(n);
      case 'listen':return h.quiet?toast('Включи звук в настройках'):voice.preview(selectedHero);
      case 'publicName':{
        if(!firstChoice)return;
        anonymousVisit=!anonymousVisit;
        const choice=el.querySelector('.lv-display');
        choice.setAttribute('aria-pressed',String(!anonymousVisit));
        choice.querySelector('span').textContent=anonymousVisit?'В селе виден псевдоним':'В селе видно имя из Telegram';
        return;
      }
      case 'heroZoom':fullFigure=!fullFigure;return chooseHero(selectedHero,firstChoice);
      case 'rename':return editHeroName();
      case 'heroGo':
        if(firstChoice&&entryRole)club?.startRole(entryRole);
        h.heroNames=draftNames;
        return chooseLook(KubachiHeroes[selectedHero].look,selectedHero);
      case 'garage':return garage();
      case 'nightKeys':return nightKeys(shown??i,true);
      case 'nightPrize':return nightKeys(n,true,true);
      case 'nightShow':return nightKeys(n);
      case 'nightTake':case 'nightOwn':{
        const own=id==='nightOwn',item=own?trophy(i):cloud.trophies?.find(t=>t.car===n);
        if(!cloud.ready||!item)return nightKeys(i,true);
        if(p.stolen)return toast('Сначала выйди из чужой машины');
        if(p.park?.hood)return toast('Сначала закрой капот');
        if(p.hover)return toast('Сначала посади машину на дорогу');
        if(law.rank())return toast('Сначала уйди от патруля');
        if(p.ride||p.hit||p.climb||cam.survey||keep.roof(p)||run||duel.active()||convoy.active())return toast('Сначала закончи поездку');
        if(own){
          delete h.nightPick;
          for(const c of [p,p.park])if(c?.car===i&&!c.stolen)[c.paint,c.livery,c.kit]=styling.look(i);
          save();trip.send();return nightKeys(i);
        }
        // "За руль" requests the prize, even next to the car we just left.
        if(p.park?.stolen)park.forget();
        h.nightPick=item.contest;unlockCar(item.car);save();
        trophyLook(p.park);act('rideNow');trophyLook(p);trip.send();return;
      }
      case 'garageSee':return garage(n);
      case 'witness':
        if(run||law.rank()||trip.state||p.inside||p.climb||p.hit)return toast('Закончи поездку и выйди на улицу');
        close();marker=null;p.car=-1;p.stolen=false;
        removeBait();place(52.15,19.28,1.57);roadside.demo();return;
      case 'keysStory':
        return sheet('Чужие ключи',para('Сосед остановился у дороги и не заглушил мотор. Сможешь оторваться от патруля?')+
          para('Нажми «Угнать» у двери. Уходи из поля зрения на 12 секунд. Если тебя зажмут на 2,6 секунды, машину вернут, а штраф составит до 40 ✦ за звезду.')+
          para('На скорости удерживай поворот и скользни с газа на значок машины со следами заноса. На клавиатуре удерживай Shift.')+
          row(b('scenario','К машине','main'),b('garage','Назад')));
      case 'yardDrive':
        if(law.rank()||run||convoy.open())return toast('Сначала закончи поездку');
        close();marker=null;p.marketDemo=false;p.stolen=false;p.car=h.auto;p.paint=h.paint[h.auto]||0;p.kit=p.car>=0?h.kits?.[p.car]||0:0;p.livery=p.car>=0?h.livery?.[p.car]||0:0;world.orderCar(p.car);
        place(-10.3287,13.5778,-1.11701);return;
      case 'towerDrive':if(law.rank()||run)return toast('Сначала закончи поездку');travel(15,true);marker=2;return;
      case 'scenario':return scenario();
      case 'tyres':
        if(park.nearby()&&p.park.flatMask&&!law.rank()){
          p.park.flatMask=0;ping();return toast('Шины заменены');
        }
        return toast('Сначала уйди от патруля');
      case 'steal':return requestTheft();
      case 'wanted':return sheet('Розыск',para('После угона или при ★★★★ облава длится минимум 2 минуты. На ★★★★★ — 2 минуты 25 секунд. Пока едешь по открытой дороге, на выездах могут ждать новые посты. Стрелка показывает, с какой стороны объехать УАЗ. Сверни с дороги и спрячься от патруля. Новый контакт сбрасывает только отсчёт поиска. Штраф до 40 ✦ за звезду.')+
        para('★ Пеший патруль<br>★★ УАЗ<br>★★★ Второй экипаж и шипы<br>★★★★ Частые заслоны<br>★★★★★ Блокада')+
        para('Угон, наезд и сильный таран повышают уровень. За время погони звёзды не добавляются.')+row(b('close','Продолжить','main')));
      case 'rideNow':close();if(p.inside||distance(16)<10)travel(0);return inCar(true);
      case 'showroom':return garage(cars.findIndex((_,i)=>!h.own.includes(i)));
      case 'select':if(!h.own.includes(n))return offer(n);choose(n);save();return;
      case 'purchase':
        if(cars[n]&&!h.own.includes(n))buy(price[n],()=>{news.note('trade');choose(n);toast(cars[n]+' теперь в гараже')});
        return;
      case 'garageBonnet':return openHood(true);
      case 'bonnet':return openHood();
      case 'logbook':$('notify').hidden=true;return sheet(cars[i],fleet.history(i)+(h.loanLog?.length?'<div class="over">Последние угоны</div>'+h.loanLog.map(r=>para(cars[r.model]+' · '+fleet.fmt(r.m)+' · ударов '+r.hits+' · ремонтов '+r.repairs+(r.fault?' · не на ходу':''))).join(''):'')+row(b('garage','В гараж')),'logbook','Бортовой журнал');
      case 'fix':
        if(fleet.data(i).fault)return openHood(true);
        if(!h.wear[i]){fleet.touchUp(i);return garage()}
        return buy(h.wear[i]*12,()=>{fleet.service(i,true);garage()});
      case 'boost':if((h.tune[i]||0)<3)buy(((h.tune[i]||0)+1)*430,()=>{h.tune[i]=(h.tune[i]||0)+1;garage()});return;
      case 'workshop':{
        if(!h.own.includes(i))return garage();
        const own=styling.look(i);
        return styling.open(i,own,false,recipe=>{
          if(!recipe)return garage();
          const cost=KubachiTrim.paint(own[0],own[2])===KubachiTrim.paint(recipe[0],recipe[2])?0:120;
          buy(cost,()=>{
            delete h.nightPick;
            h.livery||={};h.kits||={};[h.paint[i],h.livery[i],h.kits[i]]=recipe;
            if(!p.stolen&&p.car===i)[p.paint,p.livery,p.kit]=recipe;
            if(p.park&&!p.park.stolen&&p.park.car===i)[p.park.paint,p.park.livery,p.park.kit]=recipe;
            trip.send();garage();
          });
        });
      }
      case 'livery':
        h.livery||={};h.livery[i]=((h.livery[i]||0)+1)%4;save();return garage();
      case 'color':return buy(120,()=>{h.paint[i]=((h.paint[i]||0)+1)%7;if(!p.stolen)p.paint=h.paint[i];garage()});
      case 'home':return home();
      case 'build':return build();
      case 'terrace':case 'gate':case 'well':case 'orchard':return yard(id);
      case 'loft':if(farm.upper){travel(3);p.inside=15;p.ix=-.8;p.iz=0;p.a=cam.yaw=0;trip.send()}return;
      case 'furniture':
        if(p.inside!==21)enterFamily();
        return decorate('decorate');
      case 'improve':{
        const [field,,cost]=upgrades[n];
        if(farm[field])return;
        if(n===1&&!farm.flooring)return toast('Сначала нужен ремонт первого этажа');
        return buy(cost,()=>{
          farm[field]=true;
          yard(['home','home','beds','byre','well','terrace'][n]);
          if(!n){p.a=cam.yaw=KubachiPlot.a-1.65;cam.pitch=-.04}
          toast(['Первый этаж отремонтирован','Второй этаж обустроен','Огород засажен',
            'Корова во дворе','Колодец отремонтирован','Терраса обставлена'][n]);
        });
      }
      case 'sellVeg':
        if(farm.veg>0){const count=farm.veg;farm.veg=0;credit(count*35,'Овощи на базаре')}return home();
      case 'harvest':
        if(h.crop===h.day||!farm.garden&&!farm.cow)return;
        h.crop=h.day;credit((farm.garden?320:0)+(farm.cow?510:0)+(farm.well?190:0),'Продано на базаре');return home();
      case 'rest':morning();return home();
      case 'business':case 'town-site':return business();
      case 'metal':return buy(140,()=>{h.metal++;business()});
      case 'forge':
        if(h.metal<1)return toast('Купи серебро в мастерской');
        if(distance(6)>20&&!(h.business.includes(0)&&distance(11)<20))return station(6);
        return craft(false,true);
      case 'sell':
        if(h.orders<1)return toast('Сначала сделай серьги');
        if(Math.min(distance(0),distance(16),distance(5))>20)return station(0);
        {const payment=missions.orderPay(h,distance(16)<6)+(h.nextCommission||0);h.nextCommission=0;
        h.orders--;h.rep++;
        if(!h.orders&&!h.metal&&h.focus==='forge')h.focus='story';
        close();credit(payment,'Серьги проданы · Репутация +1');
        return film.scene(3,'Парные серьги',[[0,'Поднеси к свету. Видишь, как сходится узор?','give','brooch'],[1,'Вот теперь пара. Обе забираю!','five']],{end:true,detail:'+'+payment+' ✦ · Репутация +1'})}
      case 'venture':{
        const [name,cost,placeId]=ventures[n];
        if(h.business.includes(n))return;
        if(distance(placeId)>20)return station(placeId);
        if(!n&&h.skill<2||n&&h.rep<n*3)return toast(n?'Нужна репутация '+n*3:'Сделай два изделия');
        return buy(cost,()=>{h.business.push(n);if(!n)d.level[1]=1;h.rep+=2;business()});
      }
      case 'people':return sheet('Знакомые',list(...residents.map(r=>b('town-person'+r.i,r.name+'<b>'+(r.i<3&&memory.pending(r.i)?'Есть история · ':'')+memory.status(r.i)+'</b>'))));
      case 'apology':
        if(memory.angry(n)){memory.forgive(n);save();ping();toast('Вы помирились · '+residents[n].name)}
        return profile(n);
      case 'choice':{
        const j=Math.floor(n/2),t=memory.pending(j);
        const old=residents.map(r=>r.p.score),answer=t&&memory.choose(j,t.id,n%2);
        if(answer){
          const idx=stories.findIndex(s=>s.title===t.title);
          const heard=h.advice?.i===idx;
          if(heard&&h.advice.choice===n%2){h.rep++;h.nextCommission=(h.nextCommission||0)+35}
          if(heard)delete h.advice;
          const feedback=residents.map((r,i)=>r.p.score===old[i]?'':r.name+' '+(r.p.score>old[i]?'+':'')+(r.p.score-old[i])).filter(Boolean);
          save();ping();
          const who=answer.next??answer.other??j;
          return film.scene(j,t.title,[[1,answer.line,residents[j].p.score<old[j]?'argue':'five']],{end:true,detail:[answer.pay?'+'+answer.pay+' ✦':'',...feedback].filter(Boolean).join(' · '),cta:'Что дальше?',after:()=>sheet(answer.pay?'Сделка · +'+answer.pay+' ✦':'Соседи запомнят',
            para(feedback.join(' · ')||memory.status(j))+
            (!heard?para('Позже выяснилось · '+KubachiTurns.evidence[idx]):'')+
            row(b('town-person'+who,answer.next!=null?'Продолжить · '+residents[who].name:'К соседу','main'),b('people','К знакомым')))});
        }
        return profile(j);
      }
      case 'town-person':return profile(n,!opened);
      case 'greet':return chat(n);
      case 'speakCafe':return sheet('В Мархарае',list(...[5,6,7].map(i=>b('greet'+i,residents[i].name)),b('cafeMenu','К столику')));
      case 'guestTalk':return sheet('За столом',list(...cast.map(r=>b('guestChat'+r.i,r.name)),b('party','К танцам')));
      case 'guestChat':return chat(n,true);
      case 'town-invite':case 'invite':case 'visit':{
        const mine=id.startsWith('invite')||id.startsWith('town-');
        const field=mine?'invited':'host',person=residents[n];
        if(!person.p[field]){person.p[field]=true;friend(n,1,'Пили чай вместе.');save()}
        enterHouse(mine?3:14);h.guest=n;voice.neighbour(n,'А вот и чай!',{pid:'resident',recording:['home',1]});return;
      }
      case 'case':answer=[];return casePage(n);
      case 'clue':{
        if(!opened&&/^case[01]$/.test(h.focus)){
          const i=Number(h.focus.at(-1)),log=data.cases?.open?.[i];
          if(!log)return close();
          mystery={i,log,plot:KubachiMystery.story(i,log)};answer=[];
        }
        if(!mystery||data.cases.open[mystery.i]!==mystery.log)return close();
        const k=missions.clues[mystery.i][n];
        if(!within({at:k,radius:5}))return casePage(mystery.i);
        if(!trip.state)track('case'+mystery.i);
        const {log,i,plot}=mystery;
        if(log.found&1<<n)return casePage(i);
        log.found|=1<<n;save();
        return film.scene((i?[5,2]:[1,0])[n],KubachiMystery.titles[i],[[0,n?'А как всё было по-твоему?':'Что здесь случилось?'],[1,plot.clues[n],'point']],
          {tag:log.found===3?'Обе улики найдены':'Первая улика',cta:'В записи',after:()=>casePage(i)});
      }
      case 'solve':{
        const {log,i,plot}=mystery;
        if(data.cases.open[i]!==log||log.found!==3||answer.includes(n))return;
        answer.push(n);
        if(answer.length<plot.answer.length)return casePage(i);
        const ok=answer.join()===plot.answer.join();answer=[];
        if(!ok){log.mistakes++;return casePage(i,true)}
        data.cases.solved[i]++;data.cases.open[i]=null;
        if(h.focus==='case'+i)h.focus='story';
        const reward=missions.casePay(log);
        credit(reward,'Дело раскрыто');
        return film.scene(i?2:1,KubachiMystery.titles[i],[[1,plot.explain,'five']],{end:true,detail:'+'+reward+' ✦',cta:'Итог',after:()=>sheet('Дело раскрыто',para(plot.explain)+para('Награда <b>+'+reward+' ✦</b> · Ошибок '+log.mistakes)+row(b('close','В игру'),b('earnings','Потратить','main')))});
      }
    }
  }

  const invite=/^(?:trip|yard)_[a-zA-Z0-9_-]{24}$/.test(tg.param)?tg.param.slice(5):'';
  const yardInvite=!!invite&&tg.param.startsWith('yard_');
  const caps=KubachiKeycaps(play,world.device);
  const shortcuts={a:'A ArrowLeft',d:'D ArrowRight',s:'S ArrowDown',w:'W ArrowUp',h:'Shift Space'};
  const hold=(id,text,ico)=>'<button aria-label="'+text+'" aria-keyshortcuts="'+shortcuts[id]+'" data-hold="'+id+'" class="'+(id==='w'?'main':'')+'">'+
    (ico?icon(ico,31):text)+'</button>';
  const cabinButton=()=>b('face',icon('look',21)+'<span>'+(cam.driver?'Снаружи':'Салон')+'</span>','ride-cabin');
  const round=(id,label,ico)=>'<button aria-label="'+label+'" data-go="'+id+'" class="round">'+icon(ico,24)+'</button>';
  const sprintActive=()=>sprint||keys.has('ShiftLeft')||keys.has('ShiftRight');
  const swimming=()=>KubachiHotel.swimming(p)||!p.inside&&marsh?.wet(p.x,p.z)&&marsh.water-p.footY>.94;
  const sprintButton=()=>'<button data-go="sprint" class="round" aria-label="'+(swimming()?'Кроль':p.horse?'Галоп':'Ускоренный бег ×2')+'" aria-pressed="'+sprintActive()+'">'+icon(swimming()?'swim':p.horse?'gallop':'sprint',26)+'<span aria-hidden="true">'+(p.horse?'Галоп':'×2')+'</span></button>';
  const seatFree=u=>trip.state.peers.filter(q=>q.ride===u.pid).length<(u.car===11?1:u.car===8?2:3);
  function onFootAtCar(){
    return p.car<0&&!p.inside&&!p.horse&&!p.climb&&!p.action&&!p.ride&&!p.hit&&!p.orchardSeat&&!p.carriedHandle&&
      !cam.bench&&!cam.survey&&!law.rank()&&!run;
  }
  function atCar(u,limit){
    return dist(u.x,u.z)<limit&&(!u.to||u.to.run||dist(u.to.x,u.to.z)<limit)&&
      abs((p.footY??world.ground(p.x,p.z))-world.ground(u.x,u.z))<=1.7;
  }
  function nearCar(pid){
    if(!trip.state||!onFootAtCar())return;
    let best=3.8,choice;
    for(const u of peers){
      if(u.lineVan&&!u.lineDoor)continue;
      if(pid&&u.pid!==pid||u.car<0||u.ride||u.inside||inFlight(u)||movingCar(u)||!peerReady(u))continue;
      const d=dist(u.x,u.z);
      if(!atCar(u,best)||!seatFree(u))continue;
      if(trip.state.chase?.phase==='live'&&trip.state.chase.members.includes(u.pid))continue;
      if(['live','grid'].includes(trip.state.duel?.phase)&&trip.state.duel.members.includes(u.pid))continue;
      best=d;choice=u;
    }
    return choice;
  }
  function rideChoice(contact){
    if(!onFootAtCar()||deals.onFoot()||p.lineVanNearby)return;
    const driver=(!contact||contact.together)&&nearCar(contact?.partyPid);
    if(driver)return ['passenger','Сесть · '+html(Array.from(driver.name).slice(0,12).join('')),driver.pid];
    return club?.liftChoice(contact);
  }
  function rideButton(contact){
    const choice=rideChoice(contact);
    if(!choice)return '';
    const [id,label,pid]=choice;
    return b(pid?'passenger:'+pid:id,pid?'Сесть пассажиром':label,'main');
  }
  // The passenger has no vehicle of their own to park. Check both doors
  // against the current terrain and nearby cars, including on a forced exit.
  function doorSpot(c){
    if(!c||c.car<0)return;
    const s=world.atlas.garage[c.car],w=s[2]/2000+.73,l=s[1]/2000+.73;
    const spots=c===shuttle.bus?
      [[.2,w],[-.86,w],[1.14,w],[-1.88,w],[.2,-w],[-.86,-w],[1.14,-w],[-1.88,-w],[-l,.64],[-l,-.64]]:
      [[.2,w],[-.86,w],[.2,-w],[-.86,-w],[1.14,w],[1.14,-w],[-l,0],[l,0]];
    return standingSpot(c,spots);
  }
  function meetingSpot(c){
    // Stay beside the vehicle or behind its direction of travel, including
    // when reversing. A passenger's public pose may omit the vehicle model.
    const vehicle=c.car>=0||c.riding,size=world.atlas.garage[c.car];
    const side=vehicle?(size?size[2]/2000:1.25)+1.55:c.horse?2.1:1.65;
    const back=vehicle?(size?size[1]/2000:3.1)+1.35:c.horse?2.6:1.85;
    const speed=c.velocity?.[0]??c.speed??c.travelSpeed??0,dir=speed<0?-1:1;
    const spots=[];
    for(const depth of [.35,back*.55,back]){
      for(const width of [side,side+1.1])spots.push([-dir*depth,width],[-dir*depth,-width]);
    }
    spots.push([-dir*back,1],[-dir*back,-1],[-dir*back,0]);
    if(!c.riding&&!c.run&&!c.to?.run&&abs(speed)<.15)spots.push([dir*back,0],[dir*back,side],[dir*back,-side]);
    return standingSpot(c,spots,true);
  }
  function standingSpot(c,spots,meeting=false){
    const {x,z,a=0}=c;
    const base=world.ground(x,z);
    if(base==null)return;
    const walker={x,z,a,car:-1,inside:0};
    const crowd=[...peers,...sharedStreet.traffic(motion.traffic()),...street];
    if(live.active)crowd.push(...(meeting?live.people:live.nearby()));
    for(const q of [...crowd,p])if(q.park&&q.car<0)crowd.push(q.park);
    const blocked=(q,X,Z)=>{
      if(q===c||q.pid&&q.pid===c.pid||q.inside||q.ride||q.riding||q.busSeat||q.stale||q.away||abs(X-q.x)>14||abs(Z-q.z)>14)return false;
      const dx=X-q.x,dz=Z-q.z;
      if(q.car<0)return hypot(dx,dz)<.85;
      const size=world.atlas.garage[q.car];
      if(!size||abs(dz*cos(q.a)-dx*sin(q.a))>size[2]/2000+.51)return false;
      const along=dx*cos(q.a)+dz*sin(q.a),reach=(q.speed||0)*.62;
      return along>Math.min(0,reach)-size[1]/2000-.46&&along<Math.max(0,reach)+size[1]/2000+.46;
    };
    for(const [u,v] of spots){
      const X=x+cos(a)*u-sin(a)*v,Z=z+sin(a)*u+cos(a)*v;
      if(meeting&&!world.ready(X,Z))continue;
      const y=world.walkFloor(X,Z,base+.85);
      if(y==null||abs(y-base)>1.05||!world.footPass(walker,X,Z,y))continue;
      if(crowd.some(q=>blocked(q,X,Z))||p.cattle?.some(q=>hypot(X-q.x,Z-q.z)<1.42))continue;
      return {x:X,z:Z,y,a:atan2(z-Z,x-X)};
    }
  }
  function boardPassenger(pid,service){
    const driver=service||nearCar(pid);
    if(!driver){
      if(opened==='friends')return refreshCompany();
      return toast('Подойди к машине, когда она остановится');
    }
    p.rideOrigin={x:p.x,z:p.z,surface:p.supportY??p.footY,a:p.a};
    if(opened)close();
    stopAction();reset();motion.reset();walk.reset();
    cam.service=null;cam.driver=cam.show=false;cam.yaw=driver.a;cam.pitch=.015;
    lastDriver=driver;
    p.rideVehicle=driver.vehicle;p.rideConfirmed=rideLinked=false;
    rideActors.clear();heardImpact=trip.now();
    p.ride=driver.pid;p.car=-1;p.x=driver.x;p.z=driver.z;p.a=driver.a;
    if(!service)radio.board(driver.pid);
    checkParking=false;$('notify').hidden=true;trip.send();lastHUD='';
  }
  function leavePassenger(reason){
    if(p.ride==='@bus')return shuttle.exit(!!reason);
    const driver=remotePeer(p.ride);
    const car=driver?.car>=0&&(!p.rideVehicle||p.rideVehicle===driver.vehicle)?driver:lastDriver?.pid===p.ride?lastDriver:null;
    if(opened==='rideLink'||opened==='directPeer')close();
    const denied=reason&&!p.rideConfirmed&&p.rideOrigin;
    const lost=linkState(p.ride)==='lost';
    if(!reason&&car&&!lost){
      if(inFlight(car))return toast('Дождись приземления');
      if(movingCar(car)||car.to?.run||abs(car.speed||0)>.15)return toast('Для выхода попроси водителя остановиться');
    }
    // After sudden braking the rendered car may still be converging on
    // the final packet. Place a passenger at the confirmed door.
    const parked=car?.to&&!car.to.run&&!car.stale&&car.to.car===car.car;
    const out=denied||doorSpot(parked?car.to:car);
    if(!out&&!reason&&!lost)return toast('У двери тесно. Попроси водителя переставить машину.');
    const spot=out||p.rideOrigin||{x:spots[0][0],z:spots[0][1],a:spots[0][2]};
    p.car=-1;place(spot.x,spot.z,spot.a,spot.y??spot.surface,true);
    rideActors.clear();
    const notice={changed:'Водитель сменил машину',away:'Машина уже уехала',moving:'Дождись остановки машины',full:'Свободных мест нет',unavailable:'Машина недоступна',left:'Водитель вышел'};
    if(reason)toast(notice[reason]||'Поездка завершена');
  }
  const nearYard=()=>!p.inside&&p.car<0&&!p.ride&&!run&&!law.rank()&&dist(KubachiPlot.x,KubachiPlot.z)<25;
  const carryRoute=()=>p.pail>0&&nearYard()&&!p.action&&!p.orchardSeat&&!p.climb&&!cam.survey;
  const atHotel=()=>dist(-1571,163.1)<8.6;
  function nextAction(g=activeGoal()){
    selectedCar=takeTarget();
    if(p.inside===8)return hotel.prompt();
    if(!p.inside&&p.car<0&&!p.horse&&!p.ride&&!p.hit&&!run&&!law.rank()&&KubachiResort.fishView(p.x,p.z))
      return ['pond-view',cam.fish?'Назад':'Рыбы'];
    if(!p.inside&&p.car<0&&!p.ride&&!p.horse&&!p.hit&&!run&&!law.rank()&&atHotel())return ['enter5','В ресторан'];
    if(p.horse)return ['horse','Спешиться'];
    const transit=shuttle.prompt();
    if(p.car<0&&!p.ride&&p.lineVanNearby)return ['nb:work:rideVan','В маршрутку'];
    const ride=rideChoice();
    if(ride)return ride;
    if(transit)return transit;
    if(!run&&!law.rank()&&!deals.active()&&days?.atFair())return ['vd:fair','Ярмарка'];
    if(fun?.prompt())return fun.prompt();
    if(!run&&!deals.active()&&!law.rank()&&window.KubachiFestivalYard?.onFloor(p))return ['danceFair',p.action==='dance'?'Остановиться':'Танцевать'];
    if(!deals.active()&&!g?.page?.includes('deal')&&!p.ride&&!p.hit&&!p.inside&&!run&&!law.rank()&&usedMarket?.near())return usedMarket.near();
    if(!g?.page?.includes('deal')&&!p.ride&&p.car<0&&!p.hit&&!p.inside&&!run&&!law.rank()&&clans?.near())return clans.context()||['cl:home','Наш двор'];
    if(g?.page==='deal'&&!p.inside&&!p.climb&&!p.orchardSeat&&!p.ride&&!p.hit)return ['map',''];
    if(p.inside===22)return kin.prompt();
    if(p.orchardSeat)return ['teaStand','Встать'];
    if(inOrchard()){
      const trees=(trip.state?p.shared:farm)?.grove?.trees;
      const i=trees?.findIndex((t,i)=>t&&!t.ready&&KubachiFruit.beside(p,KubachiFruit.sites[i],1.75));
      if(i>=0)return ['tree'+i,KubachiFruit.varieties[trees[i].kind].tree+' · '+(p.pail?'полить':'за водой')];
    }
    if(inOrchard())return ['teaMenu',garden.portions()?'Сад · к шашлыку':'Сад · к столу'];
    if(!run&&!law.rank()&&!p.action&&KubachiMarketRow.place(p)==='cafe')return ['circle-gifts','Гостинцы'];
    if(atMarket()&&garden.bag())return ['fruit:sale','Продать · '+garden.bag()+' кг'];
    if(p.inside===21){
      if(p.surveyRoom)return ['viewRoom',p.surveyRoom===1&&KubachiRooms.name(p.ix,p.iz)==='Гостевая'?'Другой ракурс':'К герою'];
      const door=KubachiRooms.door(p),pane=KubachiRooms.nearWindow(p,cam.yaw);
      // The entry window and the courtyard door are within arm's reach
      // at the same time. Follow the player's gaze at this corner.
      if(door&&!pane?.cross)return door==='deck'?['toDeck','На балкон']:['outside','Во двор'];
      if(pane){
        if(houseSettings()?.[roomIndex()]?.closed)return ['room:closed','Раздвинуть шторы'];
        return ['viewRoom','В окно'];
      }
      return ['viewRoom','Осмотреться'];
    }
    const doorway=familyDoor();if(doorway)return doorway;
    const i=closest();
    const invitation=convoy.prompt();
    if(p.gateStep)return ['map',''];
    const grip=!run&&!law.rank()&&world.estate?.handle?.(p,cam.yaw);
    if(grip)return ['gardenGrip',grip];
    const water=!run&&!law.rank()&&world.estate?.prompt?.(p);
    if(water)return ['wellWater',water];
    if(nearYard()&&!p.action&&!p.lift&&p.shared?.pets){
      const i=court.closest();
      if(i>=0)return ['yd:visitPet:'+i,p.shared.pets[i].name+' · уход'];
    }
    if(g?.page==='yd:open'&&marker==null&&within(g)&&p.car<0&&!p.action)return ['yd:open',g.title];
    if(invitation&&!p.inside&&!p.ride&&p.car<0)return invitation;
    if(atCafe()&&live.active)return ['enter1','В Мархарай'];
    const socialAction=!run&&!law.rank()&&club?.prompt();if(socialAction)return socialAction;
    const gathering=live.active&&!run&&!law.rank()&&live.festival.prompt();
    if(gathering)return gathering;
    const visitor=!run&&!law.rank()&&!nearCircle(p)&&live.prompt();
    if(visitor)return visitor[0].startsWith('lv:person:')?['nb:person:'+visitor[0].slice(10),visitor[1]]:visitor;
    const intervene=!run&&!law.rank()&&roadside.prompt();
    if(intervene)return intervene;
    const service=park.action();
    if(!run&&service)return service;
    if(selectedCar)return ['steal',selectedCar.police?'Угнать УАЗ-469 · ★★★★':'Угнать · '+cars[selectedCar.car]];
    if(p.climb)return ['finishClimb',p.climb.dir>0?'Сразу наверх':'Сразу вниз'];
    if(cam.survey)return ['stopView',cam.hill?'К герою':'На площадку'];
    if(keep.roof(p))return ['panorama','Панорама'];
    if(p.inside===10)return ['cafeMenu',p.sitting?'Столик '+p.cafe.table:'Меню'];
    if(p.inside===11)return ['ascend','Подняться на башню'];
    if(p.inside)return ['outside','На улицу'];
    if(run){
      const task=run.tasks[run.leg];
      return run.near&&['beat','memory','recall'].includes(task)?['trial',cues[task]]:['runPanel','Условия'];
    }
    if(marker==null&&g?.page==='phLead'&&within(g)&&!law.rank()&&!p.action)return ['phLead',g.title];
    if(!law.rank()&&p.car<0&&!p.action&&distance(13)<2.7&&dist(-6,-1)>=4.25)return ['party','Свадьба'];
    const local=life.prompt();
    if(local&&distance(i)>1.24&&!(marker==null&&g?.at!=null&&g.at!=='life'&&within(g))&&!atCafe()&&!atUpperDoor()&&!keep.near(p))return local;
    if(nearby!=null&&p.car<0&&!p.action&&!law.rank()&&!crew.open()&&!(marker==null&&g?.at!=null&&within(g)))return nearby<3&&memory.pending(nearby)?['town-person'+nearby,'Дело · '+residents[nearby].name]:['greet'+nearby,'Привет · '+residents[nearby].name];
    if(marker==null&&g?.at!=='life'&&(g?.at!=null||g?.page==='crew'&&crew.member()&&g.title!=='Жди передачу'&&g.title!=='Твой этап готов')&&within(g)&&p.action!=='dance'&&!inviteMenu&&!tricks&&!p.offer&&!p.prank)
      return [g.page==='campaign'&&!trip.state?'do'+path():g.action,g.page!=='crew'&&g.at==null?'К разгадке':g.title];
    if(dist(-6,-1)>=4.25&&dist(-6,-1)<9.9&&p.car<0&&!p.action&&!law.rank())return ['party','Свадьба'];
    if(dist(-6,-1)<4.25)return ['dance',p.action==='dance'?'Остановиться':'Танцевать'];
    if(keep.near(p))return ['ascend','Подняться на башню'];
    if(cargoId()>=1&&cargoId()<=2&&distance(cargoId()+3)<18)return ['deliver','Передать ящик'];
    if(distance(3)<16)return ['home',distance(3)<1.5?'Обустройство':'У дома'];
    if(atCafe())return ['enter1','В Мархарай'];
    if(atUpperDoor())return ['enter7','В мечеть'];
    if(i>=18&&distance(i)<10)return ['hill'+i,'Панорама'];
    if(marker!=null&&distance(marker)<12)return ['stop'+marker,names[marker]];
    if(onBridge())return ['stop17','Мост'];
    if(dist(6.55,12.7)<8.8)return ['circle-doors','В магазины'];
    if(distance(13)<5.3||dist(-6,-1)<9.9)return ['party','На свадьбу'];
    if(distance(i)<12)return [i===0?'circle-doors':i===17?'circle-arch':i===2?'circle-tower':'stop'+i,
      i===0?'В магазины':i===17?'Под арку':i===2?'У башни':names[i]];
    return ['map','Куда идём?'];
  }
  function yardGuide(target){
    if((target!==13&&target!==16)||p.inside||p.ride||p.car>=0||dist(-6,-1)>58)return;
    if(onBridge()&&p.x> -20.4)return [-20.63,19.82];
    let best=8,guide;
    for(const route of world.scenery.yardRoutes){
      for(let i=1;i<route.length;i++){
        const [a,b]=route[i-1],[x,z]=route[i],dx=x-a,dz=z-b;
        const t=clamp(((p.x-a)*dx+(p.z-b)*dz)/(dx*dx+dz*dz),0,1);
        const gap=dist(a+dx*t,b+dz*t);
        if(gap>=best)continue;
        best=gap;
        guide=gap>3?[a+dx*t,b+dz*t]:dist(x,z)<1.13&&route[i+1]?route[i+1]:route[i];
      }
    }
    return guide;
  }
  // The wheel is separate from the steering surface. Opening it must never
  // reset the speed or drop a held joystick.
  const ringSeen=on=>{try{if(on)localStorage.setItem('kubachi-ring','1');return !!localStorage.getItem('kubachi-ring')}catch{return !!on}};
  const ring=KubachiRing({play,icon,keyboard:!world.device.phone,seen:ringSeen,go:id=>act(id),back:f=>tg.back(f),
    place(){
      const here=nearestSpot(),meters=distance(here);
      return names[here]+(meters>16?' · '+KubachiPauseMap.distance(meters):'');
    },
    center(){
      if(p.car>=0||p.ride||p.inside||p.hit||p.climb||p.sitting||p.orchardSeat||p.action||p.carriedHandle||
        cam.survey||run||duel.active()||live.festival.driving||club?.racing())return;
      return p.horse?['horse','Спешиться','horse']:['vd:horse','Лошадь','horse'];
    },
    sectors(){
      const r=trip.state,away=Math.round(distance(3));
      return [['races','Гонки','flag','Игроки и боты'],['map','Карта','map','Куда поедем?'],['garage','Гараж','garage',cars[h.auto]||'Мои машины'],
        ['home','Дом','house',p.inside===21||away<16?'Ты дома':away<1000?away+' м':(away/1000).toFixed(1).replace('.',',')+' км'],
        ['nb:rp','Кубачи RP','idCard',VillageRules.roles[club?.role()]?.[0]||'Выбор профессии'],
        ['friends','Друзья','people',r?'Компания · '+(r.peers.length+1)+'/10':live.active?'Онлайн · '+live.count:'Село и друзья',live.requests],
        ['phone','Телефон','phone','Чаты и камера',$('tamga').classList.contains('ph-new')],
        ['settings','Настройки','tune','Звук и управление']];
    },
    extras(){
      const drive=p.car>=0,out=[];
      if(drive&&!p.ride&&!p.hover)out.push(['rescue','На дорогу','rescue']);
      if(drive||p.ride||p.park)out.push(['nb:manage','Машина','tune']);
      if(drive||p.ride)out.push([p.ride?'face':'cabinView',cam.driver?'За машиной':'Из салона','look']);
      if(nearCircle(p))out.push(['party','Свадьба','dance']);
      else if(!p.inside&&!drive&&!p.ride&&distance(0)<16)out.push(['bazaar','На площади','map']);
      else if(keep.near(p)&&!drive&&!p.inside)out.push(['towerMenu','У башни','map']);
      else if(p.inside===10)out.push(['cafeTale','Истории Мархарая','book']);
      out.push(['heroes','Сменить героя','hero']);
      return out;
    }});
  const races=KubachiRaces({play,b,icon,html,sheet,trip,cloud,data,keyboard:!world.device.phone,go:id=>act(id),photo:i=>carPhoto(i)});
  const dismiss=()=>ring.hide();
  // One round button speaks for whoever or whatever is closest. The caption is
  // a name or a short verb, the icon tells people, doors and cars apart.
  const deeds=[
    [/^horse$/,'horse'],
    [/^(lv:person:|town-person|lifeTalk|guestTalk|kin:menu|mediate|greet|do0$|crew$|convoy|yd:open)/,'talk'],
    [/^(passenger|nb:lift:|steal|convoyGo|convoyBack|tyres|hoodOpen|hoodClose|bonnet)/,'auto'],
    [/^(enter|fromDeck|toDeck|outside|kin:leave|home$|circle-arch|gardenGrip)/,'door'],
    [/^(party|dance)/,'dance'],[/^(circle-doors|fruit:sale|sell|deliver|business)/,'bag'],
    [/^(ht:sit|ht:menu|cafe|circle-gifts|tea|kin:tea|kin:sit)/,'cup'],[/^(ascend|finishClimb|circle-tower)/,'up'],
    [/^(panorama|hill|viewRoom|stopView|clue)/,'look'],[/^(stop\d|runPanel)/,'map']];
  function deed([id,label],cls=''){
    const ico=/^(Остановиться|Встать)$/.test(label)?'x':deeds.find(([test])=>test.test(id))?.[1]||'hand';
    const name=id==='passenger'?'Сесть':id==='do0'?'Амин':id==='steal'?'Угнать':label==='Остановиться'?'Стоп':label.replace(/^(Поговорить|Угнать|Продать) · /,'').replace(/ · ★+$/,'');
    return '<button data-go="'+id+'" class="deed '+cls+'" aria-label="'+label+'">'+icon(ico,30)+'<span aria-hidden="true">'+name+'</span></button>';
  }
  function places(tower=false){
    sheet(tower?'У башни':'Базарная площадь',list(...(tower?
      [b('enter2','Внутрь башни'),b('circle-tower','У ворот'),b('travel16','К свадьбе')]:
      [b('travel16','К свадьбе'),b('travel1','В Мархарай'),b('circle-doors','Магазины'),b('stop17','Каменный мост'),b('stop2','К башне')])),'places');
  }
  let stuckFor=0;
  function topBar(page,title,r){
    const demos=chaseDemo?b('newChase','Заново')+b('demoMenu','Уровень · '+(law.rank()||startStars)+' ★'):
      testDrive?b('teslaStart','На старт')+b('teslaHelp','Машины'):'';
    return '<header class="v-top"><div id="route">'+
      '<button data-go="map" class="compass" aria-label="Карта"><span id="bearing">↑</span>'+icon('map',21)+'</button>'+
      '<button id="task" data-go="'+page+'"><strong id="distance"></strong><span'+(title==='Базарная площадь'?' data-short="Базар"':'')+'>'+title+'</span></button></div>'+
      (r?.peers.length&&p.car>=0?'<button class="round" id="ride-offer" hidden aria-label="Запрос прямой связи от пассажира">'+icon('link',21)+'</button>':'')+
      (r?.peers.length?round('openChat','Чат с друзьями','chat'):'')+
      '<button id="lv-count" data-go="liveWorld" aria-label="Игроки онлайн" hidden>'+icon('people',18)+'<span></span></button>'+
      '<div id="look">'+(p.car>=0||p.ride?round('radio','Радио Кубачи','radio'):testDrive?round('phone','Телефон','phone'):'')+'</div>'+
      (testDrive&&p.car<0&&!p.ride?round('face','Повернуть камеру','look'):'')+'</header>'+
      '<button id="navigator" data-go="map" aria-label="Открыть маршрут на карте" hidden><canvas width="368" height="312"></canvas></button>'+
      '<div id="objective" hidden></div>'+(demos?'<div class="test-links">'+demos+'</div>':'');
  }
  function hud(g,visiblePeers=peers){
    ring.hint(!p.horse&&!p.inside&&p.car<0&&!p.ride&&!run&&!p.action&&!p.hit&&!trip.state&&!ring.open);
    play.classList.toggle('ringed',!testDrive&&!p.drawStep&&!p.drawAt);
    if(p.drawStep||p.drawAt){
      if(lastHUD!=='drawing'){lastHUD='drawing';play.innerHTML='';reset()}
      return;
    }
    const benchLine=voice.busy==='bench';
    const r=trip.state,drive=p.car>=0||!!p.ride,act=nextAction(g);
    const crewCar=convoy.member()&&convoy.open();
    // Only show a story pointer when the player asked for directions.
    const story=!run&&marker==null&&!crewCar&&!testDrive&&['campaign','team'].includes(g?.page);
    if(story&&guided&&within(g))guided=false;
    play.dataset.story=story?g.label:'';
    const routed=story?guided:!!(run||marker!=null||crewCar||testDrive||g);
    const marketAction=!deals.active()&&usedMarket?.near(),demo=drive&&marketAction?.[0]==='um:home';
    play.classList.toggle('clan-area',!!(marketAction||clans?.near()));
    races.tick(!atHotel()&&!marketAction&&!clans?.near()&&!testDrive&&!drive&&!routed&&!deals?.playing()&&!p.inside&&!p.action&&!p.hit&&!p.climb&&!p.orchardSeat&&!cam.survey&&!law.rank()&&!roadside.choosing&&!keep.roof(p)&&!nearCircle(p)&&!carryRoute()&&!benchLine,
      loaded?!atHotel()&&marker==null&&!p.horse&&!tg.param&&!entryRole&&!p.lineVanNearby&&!club?.role()&&!r&&!ring.open&&!touchX&&!touchY&&Math.abs(p.speed||0)<.2&&!p.lift&&!drive&&!p.inside&&!p.action&&!p.hit&&!p.climb&&!p.orchardSeat&&!cam.survey&&!law.rank()&&!deals.playing()&&!roadside.choosing&&!benchLine:null);
    const target=routed?targetOf(g):null,arrived=routed&&!run&&marker==null&&within(g);
    const page=crewCar?'convoy':run?'runPanel':marker!=null?'stop'+marker:story?'map':g?.page||(chaseDemo?'demoMenu':testDrive?'teslaHelp':'map');
    const task=run?.tasks[run.leg];
    const title=crewCar?(convoy.active()?(convoy.escort()?'Прикрытие':'Уходите от патруля'):convoy.escort()?'Жди старта':'Чужие ключи'):run?(run.near&&cues[task]?cues[task]:names[target]):
      marker!=null?names[target]:!g?(testDrive?(cars[p.car]||(chaseDemo?'Чужие ключи':'Tesla Roadster')):''):!routed?'':arrived?g.title:names[target];
    const label=crewCar?'В экипаже · '+r.chase.members.length:run?'':marker!=null?'Метка':story?'Маршрут':g?.label||(chaseDemo?'Погоня':testDrive?'Тест-драйв':'');
    const yard=!deals.active()&&nearCircle(p),partner=world.floorFrame?.partner;
    const inviteBar=yard?(invitationPanel()||prankPanel()):'';
    const panoramic=p.climb||cam.survey;
    const spare=!run&&!yard&&(keep.roof(p)||keep.near(p)||p.inside===11||distance(0)<14);
    const visiting=p.inside===22,roomName=visiting?(p.residence!=null?VillageRules.properties[p.residence]:kin.family(p.visit).name):p.inside===21&&KubachiRooms.name(p.ix,p.iz);
    const carrying=!deals.active()&&carryRoute();
    const id=[routed,!!selectedCar,!!swimming(),p.sitting,roomName,carrying,garden.portions(),servedTea(),!!p.teaAt,...(demo?['um:home']:act),benchLine,roadside.choosing,!!p.park?.hood,fleet.broken(),r?.chase?.rev,convoy.started(),chaseDemo&&law.rank(),convoy.guest(),p.cafe?.drink,p.cafe?.sip,coffee.brewing,spare,cam.zoom,p.hover,p.descend,p.car,p.ride,p.inside,r?.peers.length,page,label,g?.page==='deal'?'deal':title,yard,p.offer,inviteBar,partner?.heroName||partner?.name,cam.show].join('|');
    if(id!==lastHUD){
      lastHUD=id;caps.setContext(act[0]);
      play.classList.add('village-hud');
      const taskHere=arrived&&!run&&!p.action&&g?.title===act[1];
      const wedding=yard&&p.action==='dance';
      const atParty=yard||act[0]==='party';
      const showAction=!roadside.choosing&&act[0]!=='map'&&act[0]!=='party'&&!(yard&&act[0]==='guestTalk');
      play.innerHTML=topBar(visiting?'kin:menu':carrying?'orchard':roomName?'housePlan':page,carrying?'В сад':roomName||(taskHere?names[target]||title:title),r)+
        (visiting?'<div id="quick">'+(act[0]!=='kin:leave'?b('kin:leave','Во двор'):'')+'</div>':p.inside===10?'<div id="quick">'+b('cafeTale','Истории')+(act[0]==='outside'?'':b('outside','На улицу'))+'</div>':
          panoramic?'':yard?inviteBar:spare&&!drive&&!keep.roof(p)&&p.inside===11?'<div id="quick">'+b('outside','Во двор')+'</div>':'')+

        (roadside.choosing?'<div id="road-talk" class="glass" role="group" aria-label="Что ответить водителям"><strong>Что ответить?</strong>'+KubachiRoadLines.choices.map(([label,line],i)=>b('replyDriver'+i,'<b>'+label+'</b><span>'+line+'</span>')).join('')+b('mediate','Не вмешиваться')+'</div>':'')+
        '<div id="chase-status"><div id="herd-alert" hidden><svg viewBox="0 0 32 32" width="31" height="31" aria-hidden="true"><path d="M11 9C5 10 3 6 3 3Q0 12 9 13M21 9C27 10 29 6 29 3Q32 12 23 13M10 15L4 13Q5 18 10 18M22 15L28 13Q27 18 22 18M9 12Q16 6 23 12L21 23Q16 30 11 23Z M11 22Q16 19 21 22M12 15L14 16M20 15L18 16" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg><div><strong></strong><small></small></div><i></i></div>'+
        '<button id="wanted" data-go="wanted" hidden><span></span><small></small></button></div>'+
        (drive&&!p.ride&&!convoy.guest()?KubachiPace.html+'<div id="wheel">'+
          (p.hover?'':convoy.member()&&convoy.open()?b('convoy','Экипаж'):round('exit','Выйти','quit'))+
          (p.car===11&&!p.ride?b('flight',p.descend?'Отмена':p.hover?'Посадка':'Взлёт','main'):'')+
          (convoy.guest()?'':round('horn','Сигнал · H','horn'))+(convoy.mixed()?b('cover','На меня','main'):p.ride||p.hover?'':'<button data-go="rescue" hidden>На дорогу</button>')+
          (fleet.broken()?b('bonnet','К двигателю','main'):!p.hover&&!p.ride?hold('h','Дрифт','drift'):'')+'</div>':'')+
        '<div id="hudbot">'+(p.ride?convoy.guest()?'<div class="rack ride-crew">'+cabinButton()+b('convoy','Экипаж')+b('convoyDecoy',convoy.decoyLabel(),'main',!convoy.started()||!!convoy.cooldown())+'</div>':
          shuttle.aboard()?'<div class="ride-strip">'+b('bus',icon('auto',21)+'<span id="bus-next"><small>Маршрутка</small><strong>В пути</strong></span>')+cabinButton()+b('exit',icon('quit',18)+'Выйти')+'</div>':
          '<div class="ride-strip">'+b('friends',icon('auto',21)+'<span id="ride-driver"><small></small><strong></strong></span>')+
            cabinButton()+b('exit',icon('quit',18)+'Выйти')+'</div>':drive?
        (demo?'<button data-go="um:home" id="um-trip" aria-label="Пробная поездка, вернуться к продавцу"></button>':'')+'<div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div><div class="rack">'+hold('s','Тормоз','brake')+hold('w','Газ','throttle')+'</div></div>':
        panoramic?'<div class="rack panorama">'+(p.climb?b('reverseStair','Назад'):b('zoomVista',cam.zoom?'Шире':'Ближе')+(cam.hill?'':b('descend','Вниз')))+b(...act,'main')+'</div>':
        p.orchardSeat?'<div id="pad">'+(garden.portions()?b('fruit:eat','Шашлык · '+garden.portions(),'main'):'')+(servedTea()?b('teaSip',p.teaAt?'Пьём чай':'Выпить чаю','main',!!p.teaAt):'')+b('teaStand','Встать',servedTea()?'':'main')+'</div>':
        visiting?(p.guestSeat?'':'<div id="stick"><i></i></div>')+
          '<div id="pad">'+(p.guestSeat?b('kin:stand','Встать'):act[0]!=='kin:menu'?b('kin:menu',p.residence!=null?'Дом':'Семья'):'')+deed(act)+'</div>':
        p.inside===8?(p.sitting?'':'<div id="stick"><i></i></div>')+
          '<div id="pad"><div class="rack">'+(swimming()?sprintButton():p.sitting&&!p.lower?b('ht:up','Встать'):act[0]!=='ht:guide'?b('ht:guide','Отель'):'')+deed(act)+'</div></div>':
        p.inside===10?(p.sitting?b('cafeStand','Встать','',!!p.cafe.sip):'<div id="stick"><i></i></div>')+
        '<div id="pad">'+(p.cafe.drink?(p.sitting&&!p.cafe.sip?b('cafeSip','Выпить'):''):b('cafeOrder',coffee.brewing?'Готовим…':'Кофе','',coffee.brewing))+deed(act)+'</div>':
        '<div id="stick"><i></i></div><div id="pad">'+(act[0]==='bonnet'&&p.park?.hood?b('hoodClose','Закрыть капот'):'')+
        // Upper row: movement and text. Lower row: the car and, in the corner,
        // the one contextual action, which goes away when nothing is near.
        '<div class="rack">'+(keep.roof(p)?b('descend','Вниз'):roomName?b(p.inside===21?'roomPanel':'decorate','Интерьер'):p.inside?b('roomAction',p.inside<=2||p.inside===15?'Дом':'Мастерская'):wedding?'':sprintButton())+
        (selectedCar&&(act[0]!=='steal'||!showAction)?deed(['steal','Угнать']):'')+
        (p.horse||wedding||roomName?'':round('jump','Прыжок','jump'))+'</div>'+
        '<div class="rack low">'+(p.horse||keep.roof(p)||p.inside||deals.onFoot()?'':atParty?showAction?round('party','Свадьба','people'):'':round('auto','За руль','auto'))+
        (showAction?deed(act,wedding?'stop-dance':''):atParty?deed(['party','Свадьба']):'')+'</div></div>')+'</div>';
      showHolds();
      if($('stick')&&(touchX||touchY))$('stick').firstChild.style.transform='translate('+touchX*31+'px,'+-touchY*31+'px)';
    }
    if(g?.page==='deal'){
      const header=$('task').lastChild;
      const text=innerWidth<375?g.title.replace(/^На тросе · /,'Трос ').replace(/^Заднее колесо · /,'Колесо ')
        .replace(/^Лебёдка · /,'Тяга ').replace(/^Натяжитель · /,'Ремень '):g.title;
      if(header.textContent!==text)header.textContent=text;
    }
    if(demo&&$('um-trip'))$('um-trip').textContent=marketAction[1]+'　›';
    const resetBtn=play.querySelector('#wheel [data-go=rescue]');
    // A short stop should not add a control. Once shown, leave it in place
    // so the driver can release the gas and reach it with the same thumb.
    const now=performance.now(),slow=Math.abs(p.speed)<.6;
    if(!resetBtn||!slow||cattle.chase.active||p.yieldingHerd)stuckFor=0;
    else if(down('w','Up')||down('s','Down'))stuckFor||=now;
    else if(now-stuckFor<1650)stuckFor=0;
    if(resetBtn)resetBtn.hidden=!testDrive&&(!stuckFor||now-stuckFor<1650);
    const rideStars=p.ride&&!convoy.remote&&remotePeer(p.ride)?.wanted;
    const runner=p.car<0&&play.querySelector('[data-go="sprint"]');
    if(runner&&runner.getAttribute('aria-pressed')!==String(sprintActive()))runner.setAttribute('aria-pressed',String(sprintActive()));
    const alert=$('herd-alert'),pack=cattle.chase.active;
    if(alert){
      if(alert.hidden===!!pack)alert.hidden=!pack;
      if(pack){
        const pressure=pack.cornered>0,away=pack.free>0;
        const name='Погоня стада · '+pack.members.length;
        const target=pack.required,metres=Number.isFinite(pack.gap)?Math.min(target,Math.floor(pack.gap)):0;
        const note=pack.foot&&p.hit?.gored?'Вставай и беги':
          pack.foot&&pack.members.some(c=>c.attack)?'Уклоняйся!':
          !pack.foot&&pack.elapsed-pack.punch<.72?'Удар '+pack.panel:
          pressure?'Окружают · '+Math.ceil(6-pack.cornered)+' с':
          away?'Держи отрыв · '+Math.ceil(pack.hold-pack.free)+' с':
          'Отрыв '+metres+'/'+target+' м · '+pack.hold+' с';
        if(alert.querySelector('strong').textContent!==name)alert.querySelector('strong').textContent=name;
        if(alert.querySelector('small').textContent!==note)alert.querySelector('small').textContent=note;
        const phase=pressure?'danger':away?'away':'active';
        if(alert.dataset.phase!==phase)alert.dataset.phase=phase;
        alert.lastChild.style.transform='scaleX('+(pressure?pack.cornered/6:away?pack.free/pack.hold:Number.isFinite(pack.gap)?Math.min(1,pack.gap/target):0)+')';
      }
    }
    const badge=$('wanted'),stars=convoy.remote?.level||rideStars||law.rank();
    if(convoy.guest()){
      const button=play.querySelector('[data-go="convoyDecoy"]');
      if(button){
        const label=convoy.decoyLabel();
        button.disabled=!convoy.started()||!!convoy.cooldown();
        if(button.textContent!==label)caps.rename(button,label);
      }
    }
    const cover=play.querySelector('[data-go="cover"]');
    if(cover){
      const aimed=(convoy.remote||p.patrol)?.target===r.me,wait=convoy.wait();
      cover.disabled=!convoy.started()||aimed||wait>0;const msg=!convoy.started()?'Ждём старта':aimed?'За мной':wait?'Сигнал · '+wait+' с':'На меня';
      if(cover.textContent!==msg)caps.rename(cover,msg);
    }
    if(badge.hidden===!!stars)badge.hidden=!stars;
    if(stars){
      const text=rideStars?'Погоня за водителем':p.flatMask?'Прокол · '+(convoy.remote?convoy.label():law.label()):convoy.remote?convoy.label():law.label();
      if(+badge.dataset.rank!==stars){
        badge.dataset.rank=stars;badge.firstChild.innerHTML='★'.repeat(stars)+'<i style="font-style:normal;color:#ffffff55">'+'★'.repeat(5-stars)+'</i>';
        badge.setAttribute('aria-label','Розыск · '+stars+' из 5');
      }
      if(badge.lastChild.textContent!==text)badge.lastChild.textContent=text;
      badge.classList.toggle('caught',(convoy.remote?.arrest??law.arrest)>0);
    }
    play.classList.toggle('skid',!!(drive&&p.drifting));
    $('task').hidden=!routed&&!drive||p.inside===8||p.inside===10||!!panoramic||!!$('jest')||!drive&&!run&&marker==null&&!testDrive&&!crewCar&&(!g||!!partner&&!r&&path()!==6&&!deals.active());
    play.classList.toggle('joking',!!$('jest'));
    $('look').hidden=!$('look').firstChild||!!panoramic||!!p.sitting||!!stars&&!drive&&!testDrive;
    play.classList.toggle('observing',!!panoramic);
    const nav=navigation.render($('navigator'),marker!=null&&!run&&!p.inside&&!panoramic&&!p.climb&&!$('jest')?spots[marker]:null,drive?p.a:cam.yaw);
    const pin=$('objective'),bearing=$('bearing'),meters=target==null?0:Math.ceil(nav?.length??distance(target));
    const spot=spots[target],locked=arrived||!spot;
    bearing.hidden=locked;
    bearing.textContent=locked?'✓':'↑';
    if(run?.near&&task==='turn')bearing.style.transform='rotate('+aim()+'rad)';
    else if(!locked){
      const [x,z]=nav?.aim??(target==='deal'?spot:yardGuide(target)??spot);
      bearing.style.transform='rotate('+diff(atan2(z-p.z,x-p.x),cam.yaw)+'rad)';
    }else bearing.style.transform='';
    const compact=r?.peers.length&&innerWidth<375;
    const gear=!compact&&!run&&!p.hover&&!p.ride&&EngineSound.gear;
    // Reuse the seat strip. Only show a non-modal request for a passenger.
    const offer=$('ride-offer');
    if(offer){
      const rider=p.passengers?.find(q=>q?.pid&&directState(q.pid)==='offer');
      offer.hidden=!rider;
      if(rider)offer.dataset.go='directPeer'+rider.pid;else delete offer.dataset.go;
    }
    const driver=p.ride&&remotePeer(p.ride),seat=p.ride&&$('ride-driver');
    if(seat){
      const state=linkState(p.ride);
      const text=state==='lost'||driver?.rideSilence>2?'Восстанавливаем связь…':state==='slow'||driver?.stale?'Данные с задержкой':
        driver?.viewDelay>.24?'Задержка · '+(Math.round(driver.viewDelay*10)/10).toFixed(1).replace('.',',')+' с':
        'За рулём';
      const direct=directState(p.ride),slow=driver?.viewDelay>.24;
      const suggest=(slow||p.rideInstant||direct==='offer'||direct==='request'||direct==='pairing'||direct==='backup'||direct==='none'&&driver?.captureAge>.19)&&state!=='lost';
      const name=suggest?(direct==='offer'?'Запрос связи ›':direct==='request'?'Ждём водителя ›':direct==='pairing'?'Соединяемся…':
        p.rideInstant?'Быстрый режим ›':'Улучшить связь ›'):(driver?.name||'…');
      const action='rideLink';
      seat.parentElement.title=(driver?.name||'Водитель')+' · '+(cars[driver?.car]||'В машине');
      if(seat.parentElement.dataset.go!==action)seat.parentElement.dataset.go=action;
      if(seat.firstChild.textContent!==text)seat.firstChild.textContent=text;
      if(seat.lastChild.textContent!==name)seat.lastChild.textContent=name;
    }
    KubachiPace.set(p,run?.route&&p.car>=0?{course:run.route.map(i=>spots[i]),next:run.leg+1,world}:null);
    const info=p.ride&&!shuttle.aboard()&&!peerReady(driver)?'Ждём связь…':p.ride?Math.round(abs(p.speed)*3.6)+' км/ч'+(gear?' · '+(typeof gear==='number'?'D':'')+gear:'')+(p.hover?' · ↑ '+Math.round(p.lift)+' м':''):label;
    const prefix=run?(run.tasks.length>1?(run.leg+1)+'/2 · ':'')+stamp(run.elapsed)+(drive?' · '+info:''):info;
    const freight=!run&&marker==null&&g?.page==='cargo'&&mileage()!=null?' · '+boxAmount(cargoId())+'%':'';
    const remain=compact&&meters>=1000?(meters/1000).toFixed(1).replace('.',',')+' км':meters+' м';
    const prefixText=compact&&!drive&&!run&&prefix.startsWith('Вместе · ')?prefix.slice(9):prefix;
    $('distance').textContent=fleet.broken()?'Не заводится':prefixText+freight+(target==null||arrived&&drive||seat&&!peerReady(driver)?'':arrived?' · На месте':' · '+remain);
    if(!run&&!drive&&arrived)$('distance').textContent=compact?label:label+' · Здесь';
    if(nav) $('distance').textContent=nav.near?'На месте':remain+' · '+nav.hint;
    if(!nav&&g?.page==='deal'){
      const step=g.label.split(' · ')[0].replaceAll(' ','');
      const role=g.label.split(' · ')[1]?.replace(/ край$/,'')||'';
      $('distance').textContent=step+(drive||!arrived&&innerWidth<375?'':' · '+role)+(arrived?'':' · '+remain);
    }
    $('route').classList.toggle('pace',drive&&!routed);
    if(roomName){bearing.hidden=true;$('task').hidden=false;$('distance').textContent=visiting?(p.residence!=null?'Дом в селе':'В гостях'):r?'Общий дом':'Мой дом'}
    if(carrying){
      const [u,v]=KubachiPlot.local(p.x,p.z);
      const aim=u<2.88&&v<7.07?[Math.min(2.57,1.12+.21*v),7.54]:u<10.4?[10.94,7.52]:[14.18,3.63];
      const [x,z]=KubachiPlot.world(...aim,0);
      $('task').hidden=false;$('distance').textContent='Вода · '+p.pail+'/3';
      bearing.hidden=inOrchard();bearing.textContent='↑';
      bearing.style.transform='rotate('+diff(atan2(z-p.z,x-p.x),cam.yaw)+'rad)';
    }
    if(run?.near&&['quiet','turn','park','brake'].includes(task)){
      const ratio=run.hold/(task==='turn'?.45:task==='park'?.32:1);
      $('distance').textContent=prefix+' · '+Math.min(100,Math.floor(ratio*100))+'%';
    }
    const xy=!carrying&&!locked&&!p.inside&&!$('task').hidden&&meters>(g?.page==='deal'?.7:3)&&meters<155&&!yard?
      world.label({x:spot[0],z:spot[1]}):null;
    pin.hidden=!xy||xy[0]<18||xy[0]>innerWidth-18||xy[1]<136||xy[1]>innerHeight-130;
    if(!pin.hidden)pin.style.transform='translate('+Math.round(xy[0])+'px,'+Math.round(xy[1])+'px) rotate(45deg)';
    const guide=street.find(u=>u.pid==='missionGuide');
    if(!guide)$('tag-missionGuide')?.remove();
    for(const node of [...$('tags').children])if(node.id!=='tag-missionGuide'&&!visiblePeers.some(u=>u.pid===node.id.slice(4)))node.remove();
    const counter=$('lv-count');
    if(counter){
      counter.hidden=live.count<2;
      const page=live.requests?'liveWorld':'map';
      if(counter.dataset.go!==page)counter.dataset.go=page;
      const label=String(live.count);
      if(counter.lastChild.textContent!==label)counter.lastChild.textContent=label;
      counter.classList.toggle('mail',live.requests);
    }
    const publicTags=[],projected=new Map();
    for(const u of visiblePeers)if(u.publicGuest){
      const xy=world.label(u);
      if(xy)projected.set(u,xy);
    }
    (guide?[...visiblePeers,guide]:visiblePeers).forEach(u=>{
      const id='tag-'+u.pid;
      let tag=$(id);
      if(!tag){tag=document.createElement('span');tag.id=id;$('tags').append(tag)}
      const contact=u.publicGuest?u:trip.state?.village&&u.pid&&live.active&&live.people.find(q=>q.together&&q.partyPid===u.pid);
      const clickable=!!contact&&(p.car<0||abs(p.speed)<.6);
      if(contact||tag.className==='lv-tag'){
        tag.contactId=contact?.pid;tag.tabIndex=clickable?0:-1;
      }
      if(contact&&!tag.className){
        tag.className='lv-tag';tag.setAttribute('role','button');
        tag.onclick=()=>{if(live.active&&!opened&&!ring.open&&tag.tabIndex===0&&tag.contactId)live.act('lv:person:'+tag.contactId)};
        tag.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tag.click()}};
      }
      const xy=u.publicGuest?projected.get(u)?.slice():world.label(sharedStreet.nameplate(fun.label(u)));tag.hidden=!xy||p.inside!==u.inside||p.inside===22&&p.visit!==u.visit||p.ride===u.pid||dist(u.x,u.z)>62||!!u.ride;
      if(yard&&world.floorFrame?.joke||u.publicGuest&&cam.festivalArch>0)tag.hidden=true;
      if(!tag.hidden){
        const job=VillageRules.roles[club?.role(u.pid)];
        const label=(job?job[0]+' · ':'')+(u.publicGuest?(u.voiceLevel>.04?'◖))  ':'')+u.name+(u.relation==='incoming'?' · заявка':u.gesture?' · '+live.caption(u):''):(u.voiceLevel>.04?'◖))  ':'')+(u.heroName||u.name)+(u.stale?' · ждём связь':u.disabled?' · заглох':u.park?.hood?' · у капота':u.action==='dance'?' · ♫':''));
        if(tag.textContent!==label){
          if(u.publicGuest){const text=document.createElement('i');text.textContent=label;tag.replaceChildren(text)}
          else tag.textContent=label;
          tag.margin=tag.offsetWidth/2+4;
        }
        if(u.publicGuest){
          const [x,y]=xy;
          if(publicTags.length>=3||(!u.inside&&dist(u.x,u.z)>32)||y<92||y>innerHeight-145||x<5||x>innerWidth-5){tag.hidden=true;return}
          // Fan neighbouring tags apart before stacking. The pointer stays on
          // the projection of the correct avatar, not the centre of its label.
          let shift=0;
          for(const [other,[X,Y]] of projected)if(other!==u&&abs(y-Y)<44&&abs(x-X)<96){
            shift+=(x<X||x===X&&u.pid<other.pid?-1:1)*(96-abs(x-X))*.5;
          }
          const room=tag.margin-14;
          const target=clamp(x+clamp(shift,-room,room),tag.margin,innerWidth-tag.margin);
          let chosen=null;
          for(const offset of [0,45,90]){
            if(y-offset<91)break;
            const pos=[target,x,x-room,x+room].map(h=>clamp(h,tag.margin,innerWidth-tag.margin))
              .find(h=>!publicTags.some(([X,Y,m])=>abs(h-X)<m+tag.margin&&abs(y-offset-Y)<44));
            if(pos!=null){chosen=[pos,y-offset];break}
          }
          if(!chosen){tag.hidden=true;return}
          tag.style.setProperty('--lv-pointer',clamp(x-chosen[0],-room,room)+'px');
          publicTags.push([...chosen,tag.margin]);xy[0]=chosen[0];xy[1]=chosen[1];
        }
        if(u===guide&&publicTags.some(([x,y,m])=>abs(x-xy[0])<m+tag.margin&&abs(y-xy[1])<38)){tag.hidden=true;return}
        tag.hidden=yard&&(xy[0]<tag.margin||xy[0]>innerWidth-tag.margin);
        tag.style.left=(u.orchardSeat||deals.active()?clamp(xy[0],tag.margin,innerWidth-tag.margin):xy[0])+'px';tag.style.top=xy[1]+'px';
      }
    });
  }
  function showHolds(){
    for(const btn of play.querySelectorAll('[data-hold]')){
      const k=btn.dataset.hold;
      const on=driveKeys.has(k)||(k==='h'?
        keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('Space'):
        keys.has('Key'+k.toUpperCase())||keys.has('Arrow'+({a:'Left',d:'Right',s:'Down',w:'Up'})[k]));
      if(btn.classList.contains('held')!==on)btn.classList.toggle('held',on);
    }
  }
  function assignTouch(id,code){
    const old=touches.get(id);
    if(old===code)return;
    if(code)touches.set(id,code);else touches.delete(id);
    if(old&&!Array.from(touches.values()).includes(old)){
      driveKeys.delete(old);
      if(old==='stick'){touchX=touchY=0;if($('stick'))$('stick').firstChild.style.transform=''}
    }
    if(code&&'adwsh'.includes(code))driveKeys.add(code);
    showHolds();
  }
  function captureThumb(e){
    try{play.setPointerCapture(e.pointerId)}catch{} // window listeners still handle release
    const grip={touch:e.pointerType==='touch',at:performance.now()};
    grips.set(e.pointerId,grip);
    return grip;
  }
  function shift(e){
    const pad=$('stick'),grip=grips.get(e.pointerId);if(!pad||!grip)return;
    if(grip.pad!==pad){grip.pad=pad;grip.box=pad.getBoundingClientRect()}
    const box=grip.box,x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
    const len=hypot(x,y),dead=box.width*.047,m=Math.min(1,Math.max(0,len-dead)/(box.width*.33-dead))/Math.max(1,len);
    touchX=x*m;touchY=-y*m;
    pad.firstChild.style.transform='translate('+touchX*31+'px,'+-touchY*31+'px)';
  }
  // The controls have stable positions within a HUD. Cache geometry for each
  // gesture instead of forcing a browser layout on every touch sample.
  function rack(grip){
    const ride=$('ride');
    if(!ride)return;
    if(grip.ride!==ride||grip.w!==innerWidth||grip.h!==innerHeight){
      grip.ride=ride;grip.w=innerWidth;grip.h=innerHeight;grip.rects={};
      for(const btn of play.querySelectorAll('[data-hold],.rd-nitro')){
        const b=btn.getBoundingClientRect();
        if(b.width&&b.height)grip.rects[btn.dataset.hold||'nitro']={box:b,btn};
      }
    }
    return grip.rects;
  }
  // Door and room actions must work on the very next touch after a
  // camera pan, even if WebKit suppresses the compatibility click.
  const onPress=new Set(['face','rear','horn','radio','passenger','outside','enter3','fromDeck','toDeck','decorate','roomPanel','room:closed','housePlan','viewRoom','gardenGrip','teaMenu','fruit:sale','fruit:eat','teaSip','teaStand','wellWater',
    'jump','sprint','cover','lf:nitro','duelBoost','duelNitro','duelReset','duelJump','duelMark','duelFind']);
  const instantAction=id=>onPress.has(id)||id.startsWith('deal:do:')||id.startsWith('nb:lift:');
  play.onpointerdown=e=>{
    // A second finger doesn't generate a compatibility click on iOS. Capture
    // it separately so releasing it cannot cancel the joystick's pointer.
    const pressed=e.target.closest('[data-go]');
    const instant=pressed&&instantAction(pressed.dataset.go)?pressed:null;
    if(instant&&!instant.disabled&&e.button===0){
      e.preventDefault();captureThumb(e);
      if(instant.classList.contains('rd-nitro')){
        assignTouch(e.pointerId,'w');boostSlides.add(e.pointerId);
      }else touches.set(e.pointerId,'instant');
      if(instant.dataset.go==='rear')driveView.press(e.pointerId,performance.now());
      else act(instant.dataset.go);
      return;
    }
    if(e.button!==0)return;
    let btn=e.target.closest('[data-hold],#stick');
    if(!btn&&!pressed&&e.target.matches('#ride .rack')){
      // A thumb can land in the narrow gap separating two pedals.
      btn=[...e.target.querySelectorAll('[data-hold]')].sort((a,b)=>{
        const dx=el=>{const r=el.getBoundingClientRect();return Math.abs(e.clientX-r.left-r.width/2)};
        return dx(a)-dx(b);
      })[0];
    }
    if(!btn||btn.disabled)return;
    e.preventDefault();
    const code=btn.dataset.hold||'stick';
    if(code==='stick'&&[...touches.values()].includes('stick'))return;
    const grip=captureThumb(e);
    if(code!=='stick'){
      rack(grip);grip.fresh=code;
      for(const k of ('ad'.includes(code)?'ad':'ws'))taps.delete(k);
    }
    assignTouch(e.pointerId,code);
    if(code==='stick')shift(e);
  };
  function slideThumb(e){
    const id=e.pointerId,old=touches.get(id),grip=grips.get(id);
    if(!old||old==='instant'||!grip)return;
    if(!e.buttons&&e.pointerType==='mouse')return releaseThumb(e);
    if(old==='stick')return shift(e);
    const r=rack(grip);if(!r)return releaseThumb(e);
    const x=e.clientX,y=e.clientY;
    function over(k,pad=0,up=pad,below=pad){
      const b=r[k]?.box;
      return b&&x>=b.left-pad&&x<=b.right+pad&&y>=b.top-up&&y<=b.bottom+below;
    }
    const left='adL'.includes(old);
    let code;
    if(left){
      // A vertical drift of the steering thumb should not drop the turn.
      code=over('a',-3,36,28)?'a':over('d',-3,36,28)?'d':over(old,15,36,28)?old:'L';
    }else{
      if(old==='w'&&over('nitro',4,10,15)){
        const {box,btn}=r.nitro;
        if(y<=box.bottom-5&&!btn.disabled&&!boostSlides.has(id)){
          boostSlides.add(id);act(btn.dataset.go);
        }
        return;
      }
      code=over('h',-7)?'h':over('w',-3,3,14)?'w':over('s',-3,3,14)?'s':
        over(old,14,old==='h'?10:22,21)?old:'R';
      if(code==='w'&&over('w'))boostSlides.delete(id);
    }
    if(old!==code){grip.fresh=null;assignTouch(id,code)}
  }
  window.addEventListener('pointermove',slideThumb,{capture:true,passive:true});
  function releaseThumb(e){
    const id=e.pointerId,grip=grips.get(id);
    // Implicit capture can move from the child button to the HUD.
    if(e.type==='lostpointercapture'&&e.target!==play&&play.hasPointerCapture(id))return;
    if(touches.get(id)==='instant')driveView.release(id,performance.now(),e.type!=='pointerup');
    if(grip?.fresh&&e.type==='pointerup'&&performance.now()-grip.at<120&&grip.fresh!=='h')
      taps.set(grip.fresh,performance.now()+90);
    grips.delete(id);boostSlides.delete(id);assignTouch(id,null);
    if(drag?.pointerId===id&&e.type!=='pointerup')drag=paneTap=null;
  }
  function lastFinger(e){
    if(e.touches.length)return;
    for(const [pointerId,g] of grips)if(g.touch)releaseThumb({pointerId});
    if(drag?.pointerType==='touch')drag=paneTap=null;
  }
  for(const k of ['touchend','touchcancel'])window.addEventListener(k,lastFinger,{capture:true,passive:true});
  play.addEventListener('contextmenu',e=>{if(e.target.closest('#ride,#wheel,#stick,#driving-views'))e.preventDefault()});
  addEventListener('orientationchange',releaseInputs);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInputs()});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    window.addEventListener(event,releaseThumb,true);
  addEventListener('pagehide',()=>{save();reset()});
  let paneTap;
  canvas.onpointerdown=e=>{
    if(document.pointerLockElement===canvas)return;
    mouseAnchor=null;
    canvas.setPointerCapture(e.pointerId);drag=e;
    paneTap=!p.inside&&p.car<0&&!p.ride&&p.speed<.1&&dist(KubachiPlot.x,KubachiPlot.z)<40?e:null;
  };
  canvas.onpointerup=e=>{
    if(paneTap&&e.pointerId===paneTap.pointerId&&drag&&e.timeStamp-paneTap.timeStamp<540&&
       hypot(e.clientX-paneTap.clientX,e.clientY-paneTap.clientY)<9&&world.focusWindow(e.clientX,e.clientY))ping();
    paneTap=null;
  };
  // Pointer lock sends relative mousemove even when the OS cursor is at
  // the edge. Never integrate both pointermove and mousemove for one sample.
  const forgetMouse=()=>{mouseAnchor=null};
  const mousePlay=()=>loaded&&!opened&&!minimized&&!document.hidden&&!play.hidden&&
    !ring.open&&!radio.visible&&!custody.active&&!cam.shot&&!p.climb&&!touches.size;
  function lockFailed(){
    lockPending=false;lockRetry=performance.now()+1800;
  }
  function lockMouse(){
    if(!canvas.requestPointerLock||freeCursor||lockPending||document.pointerLockElement||
       !mousePlay()||performance.now()<lockRetry)return;
    lockPending=true;
    try{canvas.requestPointerLock()?.catch(lockFailed)}catch{lockFailed()}
  }
  // Use a trusted desktop gesture. Touch, pen and a cursor explicitly
  // freed with L must remain available to the HUD.
  document.addEventListener('click',e=>{
    if(!e.isTrusted||e.pointerType!=='mouse'||!matchMedia('(any-pointer:fine)').matches||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.target===canvas||e.target.closest?.('[data-go=heroGo],[data-fm=close],[data-go=resume]'))lockMouse();
  });
  canvas.addEventListener('pointerenter',forgetMouse);
  canvas.addEventListener('pointerleave',forgetMouse);
  document.addEventListener('pointerlockerror',lockFailed);
  document.addEventListener('pointerlockchange',()=>{
    forgetMouse();lockPending=false;
    const lost=mouseCaptured&&document.pointerLockElement!==canvas;
    mouseCaptured=document.pointerLockElement===canvas;
    if(mouseCaptured){
      if(freeCursor||!mousePlay())return unlockMouse();
      drag=paneTap=null;
      if(!mouseHint){
        mouseHint=true;
        toast('L · Курсор     Q · Меню     T · Радио',4100,true);
      }
    }
    // Some browsers consume the Esc keydown when unlocking the pointer.
    if(lost&&document.hasFocus()&&mousePlay())pauseGame();
  });
  function rotateView(dx,dy){
    if(!mousePlay()||cam.rear)return;
    if(!Number.isFinite(dx+dy)||!dx&&!dy)return;
    const gain=clamp(5.8/innerWidth,.0028,.0075);
    if(p.car>=0&&cam.driveLens?.id==='hood')return;
    lookUntil=performance.now()+1850;cam.show=false;
    if(p.ride&&cam.driver)return KubachiRideCabin.drag(cam,-dx,dy);
    if(p.car>=0&&cam.driver){
      cam.eyeYaw=clamp((cam.eyeYaw||0)+dx*gain,-1.44,1.44);
      cam.eyePitch=clamp((cam.eyePitch||0)+dy*gain*.71,-.54,.62);return;
    }
    if(p.inside===21&&p.surveyRoom===3){
      cam.windowYaw+=dx*gain;
      cam.windowPitch=clamp(cam.windowPitch+dy*gain*.75,-.85,1);return;
    }
    cam.yaw+=dx*gain;
    cam.pitch=clamp(cam.pitch+dy*gain*.68,-.3,cam.survey?1.6:.61);
  }
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===canvas&&!e.altKey&&!e.ctrlKey)rotateView(e.movementX,e.movementY);
  });
  function edgeLook(dt){
    if(document.pointerLockElement===canvas){
      if(opened||play.hidden||ring.open||radio.visible)unlockMouse();
      return;
    }
    // A WebView can refuse lock. Keep turning at the edge in that case.
    if(!mouseAnchor||freeCursor||drag||lockPending||!document.hasFocus())return;
    const x=mouseAnchor.clientX;
    if(x<=2||x>=innerWidth-3)rotateView((x<3?-1:1)*dt*innerWidth*.42,0);
  }
  canvas.onpointermove=e=>{
    if(document.pointerLockElement===canvas)return;
    if(!drag){
      if(e.pointerType!=='mouse'||freeCursor||e.buttons||e.altKey||e.ctrlKey||!mousePlay())return forgetMouse();
      const last=mouseAnchor;mouseAnchor=e;
      if(!last||last.timeStamp===e.timeStamp||e.timeStamp-last.timeStamp>1200)return;
      return rotateView(e.clientX-last.clientX,e.clientY-last.clientY);
    }
    if(e.pointerId!==drag.pointerId)return;
    if(paneTap&&hypot(e.clientX-paneTap.clientX,e.clientY-paneTap.clientY)>8){paneTap=null;world.focusWindow()}
    if(p.car>=0&&!p.ride&&(cam.rear||cam.driveLens?.id==='hood')){drag=e;return}
    if(p.ride&&cam.driver){KubachiRideCabin.drag(cam,e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e;return}
    if(p.inside===21&&p.surveyRoom===3){
      cam.windowYaw-=(e.clientX-drag.clientX)*.005;
      cam.windowPitch=clamp(cam.windowPitch+(e.clientY-drag.clientY)*.004,-.85,1);
      drag=e;return;
    }
    p.surveyRoom=0;cam.show=false;cam.yaw-=(e.clientX-drag.clientX)*.006;cam.pitch=clamp(cam.pitch+(e.clientY-drag.clientY)*.003,-.3,cam.survey?1.6:.61);drag=e;
  };
  canvas.onlostpointercapture=e=>{if(drag?.pointerId===e.pointerId)drag=paneTap=null};
  addEventListener('blur',()=>{unlockMouse();reset()});
  document.addEventListener('freeze',releaseInputs);
  addEventListener('keydown',e=>{
    if(!loaded)return;
    if(e.code==='F3'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault();
      if(!e.repeat){
        const toggle=pauseState?.box.querySelector('[data-go=meter]');
        if(toggle)toggle.click();else world.device.meter.toggle();
      }
      return;
    }
    const escape=e.key==='Escape'||e.code==='Escape';
    if(escape&&e.repeat){e.preventDefault();return}
    const shortcut=!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.target.closest?.('input,textarea,[contenteditable]');
    if(shortcut&&opened==='races'&&e.code==='KeyK'){
      const invite=el.querySelector('#rc-root [data-go="lf:players"]');
      if(invite){e.preventDefault();if(!e.repeat)invite.click();return}
    }
    // Route replies to the displayed request, including a direct invitation
    // above a menu. Ignore key repeat, text input and hidden controls.
    if(shortcut&&(e.code==='KeyY'||e.code==='KeyN')&&!duel.active()&&!live.festival.driving){
      const key='[aria-keyshortcuts="'+e.code[3]+'"]';
      const reply=document.querySelector('.lf-call:not([hidden]) '+key)||
        (!opened&&!pauseState&&!radio.visible&&!ring.open&&document.querySelector('#rp-street[data-layout=lift]:not([hidden]) '+key));
      if(reply&&reply.getClientRects().length){
        e.preventDefault();if(!e.repeat&&!reply.disabled)reply.click();return;
      }
    }
    if(pauseState){
      if(escape){e.preventDefault();pauseState.views.back()}
      else if(e.target.tagName==='INPUT')return;
      else if(!['Tab','Enter',' ','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))e.preventDefault();
      return;
    }
    if(radio.visible){
      if(e.key==='Escape'){e.preventDefault();radio.close();return}
      if(e.target.closest?.('#car-radio')&&!/^(Key[WASD])$/.test(e.code))return;
    }
    if(custody.active){
      if(custody.taking&&/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code))keys.add(e.code);
      return;
    }
    if(ring.open)return ring.key(e);
    if(opened==='heroes'){
      if(el.querySelector('dialog[open]'))return;
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();act('cast'+(1+(selectedHero+(e.key==='ArrowRight'?0:3))%5));return}
      if(firstChoice&&e.key==='Escape')return;
    }
    if(opened==='film'){
      if(!e.repeat&&['Escape','Enter',' '].includes(e.key)){
        e.preventDefault();
        if(e.key==='Escape')film.input('skip');
        else if(el.querySelector('[data-cue="grab"]'))film.input('grab');
        else film.input('next');
      }
      return;
    }
    if((opened==='phone'||opened==='yard'||opened==='liveWorld')&&e.target.tagName==='INPUT'&&e.key!=='Escape')return;
    if(e.key==='Escape'&&opened==='engineering')return raceDesk.act('dynExit');
    if(e.key==='Escape'&&opened==='styling')return styling.act('kitLeave');
    if(e.key==='Escape'&&opened==='routes')return tracks.escape();
    if(e.key==='Escape'&&opened&&opened!=='circle')return close();
    if(opened||e.ctrlKey||e.metaKey)return;
    if(escape){e.preventDefault();pauseGame();return}
    if(!e.altKey&&!radio.visible&&!live.festival.driving){
      if(shortcut&&e.code==='KeyK'&&cloud.ready&&!duel.active()&&!testDrive&&!chaseDemo){
        e.preventDefault();if(!e.repeat)act('lf:players');return;
      }
      const extra=caps.action(e.code,!!duel.active());
      if(extra){e.preventDefault();if(!e.repeat)act(extra);return}
    }
    if(e.code==='KeyL'&&!e.repeat&&!radio.visible){
      freeCursor=!freeCursor;forgetMouse();
      if(freeCursor)unlockMouse();
      else{lockRetry=0;lockMouse()}
      return;
    }
    if(!e.repeat&&e.isTrusted&&!e.altKey&&matchMedia('(any-pointer:fine)').matches&&/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code))lockMouse();
    if(p.car>=0&&/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)){
      e.preventDefault();
      if(!keys.has(e.code)){keys.add(e.code);showHolds()}
      return;
    }
    if(e.code==='Enter'&&!e.repeat&&trip.state&&!radio.visible){e.preventDefault();return act('openChat')}
    if(e.code==='KeyB'&&p.car>=0&&!p.ride&&!e.altKey){
      e.preventDefault();if(!e.repeat)driveView.press('key',performance.now());return;
    }
    if(e.code==='KeyH'&&!e.repeat)return act('horn');
    if(e.code==='KeyT'&&!e.repeat)return act('radio');
    if(e.code==='KeyP'&&!e.repeat)return act('phone');
    if(!e.repeat&&deals.active()&&/^Digit[123]$/.test(e.code)){
      const key=play.querySelectorAll('.ed-keys button')[+e.code.at(-1)-1];
      if(key){e.preventDefault();return act(key.dataset.go)}
    }
    if(live.festival?.driving&&p.horse){
      if(['KeyQ','KeyE'].includes(e.code)){e.preventDefault();if(!e.repeat)act('lf:quit');return}
      if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
      keys.add(e.code);showHolds();return;
    }
    if(live.festival?.driving&&e.code==='KeyN'){e.preventDefault();if(!e.repeat)act('lf:nitro');return}
    if(live.festival?.driving&&['KeyQ','KeyR','KeyV','KeyE'].includes(e.code)){
      e.preventDefault();if(!e.repeat)act(e.code==='KeyR'?'lf:reset':e.code==='KeyV'?'face':'lf:quit');return;
    }
    if(e.code==='KeyQ'&&!e.repeat&&play.classList.contains('ringed')){e.preventDefault();unlockMouse();return ring.show()}
    if(e.code==='Space'&&p.car>=0&&!p.hover&&!(testDrive&&p.car===11)){e.preventDefault();keys.add(e.code);if(!e.repeat)showHolds();return}
    if(duel.active()){
      if(!e.repeat&&['KeyE','KeyR','KeyV','KeyF','KeyN'].includes(e.code))
        return act({KeyE:'duelTake',KeyR:'duelReset',KeyV:'face',KeyF:'duelBoost',KeyN:'duelNitro'}[e.code]);
      keys.add(e.code);return;
    }
    const cmd={KeyE:p.car>=0||p.ride?'exit':'auto',KeyM:'map',KeyF:nextAction()[0],KeyG:selectedCar?'steal':null,KeyJ:chaseDemo?'demoMenu':testDrive?'teslaHelp':'friends',Space:testDrive&&p.car===11?'flight':'jump',KeyR:'rescue',KeyV:'face'}[e.code];
    if(cmd&&!e.repeat){e.preventDefault();act(cmd);return}
    keys.add(e.code);
  });
  addEventListener('keyup',e=>{
    if(e.code==='KeyB')driveView.release('key',performance.now());
    if(keys.delete(e.code)&&(p.car>=0||live.festival?.driving))showHolds();
  });
  const down=(k,arrow)=>Number(keys.has('Key'+k.toUpperCase())||keys.has('Arrow'+arrow)||driveKeys.has(k)||taps.get(k)>performance.now());
  const locals=[
    [0,-18.1,14.3,-10.3,8.8],[1,-9.1,18.8,-6.2,12.3],[2,99.25,96,104,98.9],
    [3,-176,11,-186,21],[4,-1570,131,-1576,125],[5,-441,-919,-449,-921],
    [6,-37,11.4,-40,13.2],[7,-53.4,20,-51,15.15],[8,51.9,44.5,43.6,39.5]
  ];
  let nearby,homeGuest,street=[],visitorCars=[];
  const pedestrians=KubachiPedestrians(world,(npc,car,force)=>{
    if(car.horse&&(car===p||npc===p)){
      if(car===p)horses.recoil(force);
      window.EngineSound?.impact?.('person',force);ping();live.wake();
    }
    if(npc===p&&car===p.serviceBus){
      toast(force>=3.45?'Тебя сбила маршрутка':'Маршрутка задела тебя');ping();live.wake();
    }
    if(car===p&&npc.localId!=null){life.hit(npc,force);news.note('crash');return}
    if(car!==p||!/^v\d+$/.test(npc.pid))return;
    const i=Number(npc.pid.slice(1)),hard=force>=3.45;
    friend(i,hard?-2:-1,hard?'Ты сбил меня на дороге.':car.horse?'Ты задел меня лошадью.':'Ты задел меня машиной.');
    news.note('crash');h.rep-=hard?2:1;save();ping();toast(residents[i].name+' · '+(hard?'Ты меня сбил!':'Осторожнее!'));
  },(npc,car,force)=>{
    if(car===p)law.raise('Наезд');
    else if(npc.police&&car.peer&&car.remote&&!car.police)law.interrupt(npc,force);
  });
  // Keep patrol predictions separate from the player preview cache.
  const patrolFeet=KubachiPedestrians(world,null,(_,car,force)=>{
    EngineSound.impact?.('person',force);
    law.raise('Наезд');
    p.patrolChanged=true;
  });
  life=KubachiLife({voice,kin:()=>kin,T,world,p,h,data,trip,pedestrians,spots,names,save,toast,news,credit,close,sheet,card,b,para,row,list,html,ping,
    occupied:()=>!!(run||p.car>=0||p.inside||p.ride||p.action||p.hit||p.climb||p.hover||cam.survey||law.rank()||crew.open()||convoy.open()||custody.active||duel.active()),
    talking:()=>opened==='lane',free:()=>!opened&&marker==null&&!nearCar()&&!nearYard()&&!(activeGoal()&&within(activeGoal()))&&distance(closest())>2,view:()=>cam.yaw,locate(){marker=null;lastHUD=''}});
  world.laneLife=life;
  kin=KubachiKin({voice,life,p,h,trip,motion,world,save,toast,close,sheet,para,row,list,b,card,html,place,names,cars,pedestrians,
    nearby:life.nearby,opened:()=>opened,locked:()=>!!(run||p.hit||p.climb||p.hover||p.action||p.gateStep||p.drawStep||law.rank()||crew.open()||convoy.open()||custody.active||duel.active()),
    enter(i,x,z){
      if(p.inside===10)coffee.leave();
      kin.travel.clear();
      if(p.inside===22)kin.forget();
      delete h.guest;stopAction();reset();walk.reset();p.x=x;p.z=z;world.request(x,z);cam.show=cam.driver=cam.survey=false;
      p.lift=0;p.surveyRoom=0;life.clear();lastHUD='';
    },
    face(a){p.a=cam.yaw=a;cam.pitch=.04;lastHUD=''}
  });
  // The driver simulates the street once. Passengers draw the same nearby
  // actors without running a second set of traffic collisions or missions.
  const rideActors=new Map(),rideView=KubachiRideView(world);
  let lastImpact=null,heardImpact=0,pendingImpact=false;
  function cabinScene(){
    const mm=x=>Math.round((x||0)*1000)/1000;
    const nearby=street.filter(q=>q.pid&&!q.ride&&!q.inside&&!q.peer&&q!==p&&hypot(q.x-p.x,q.z-p.z)<78);
    // Prioritise the patrol and pedestrians involved in a crash in crowds.
    const weight=q=>hypot(q.x-p.x,q.z-p.z)*(q.car>=0?.55:1)-(q.police||q.hit?.fall?84:q.car>=0?36:0);
    const rows=nearby.sort((a,b)=>weight(a)-weight(b)).slice(0,20).map(q=>[
      String(q.pid),mm(q.x),mm(q.z),mm(diff(q.a,0)),q.car,mm(q.speed),q.paint||0,q.look||0,q.hero||0,q.profile||0,
      q.police==='uaz'?1:q.police==='officer'?2:0,q.hit?.fall?Math.max(.001,mm(q.hit.age)):0,mm(q.turn),mm(q.sway),
      ...(q.localId!=null&&q.stage?[q.stage.job,q.activity,
        (+!!q.portrait)|(+!!q.busy<<1)|(+!!q.visiting<<2)|(+!!q.chatting<<3)|(+!!q.greet<<4)]:[])
    ]);
    const base=world.ground(p.x,p.z);
    const heave=p.chassis&&base!=null?clamp(p.chassis.y-base-(p.lift||0),-5,5):0;
    return {heave,throttle:p.pedal,impact:lastImpact,street:rows,tail:mm(cam.tailGoal),van:mm(cam.vanGoal)};
  }
  function passengerScene(driver,dt){
    const {cabin,street:rows}=driver;
    if(!cabin||!rows)return village(dt);
    if(cabin[15]>heardImpact&&cabin[16]){
      heardImpact=cabin[15];
      if(Math.abs(trip.now()-heardImpact)<1800)
        window.EngineSound?.impact?.(['car','wall','landing','person'][cabin[17]]||'car',cabin[16]);
    }
    const motion=driver.cabinMotion;
    if(!motion)return [];
    if(driver.stale){
      for(const q of rideActors.values())q.speed=0;
      return [...rideActors.values()];
    }
    if(rows!==motion.rows){
      motion.rows=rows;
      motion.delay=driver.quick?clamp((trip.now()-(driver.streetAt??driver.at))*.001,0,.65):driver.sampleAge;
    }else motion.delay+=dt;
    const lead=clamp(driver.sceneAge??motion.delay,0,.68);
    const next=driver.sceneNext,k2=clamp(driver.sceneStep||0,0,1);
    const active=new Set(),result=[];
    for(const [id,X,Z,a,car,v,paint,look,hero,profile,type,fall,turn,sway,job,activity,flags] of rows){
      const pid=(car>=0?'laneSeat-':'seat-')+id;
      const other=next?.find(row=>row[0]===id&&row[4]===car);
      const speed=fall?0:other?v+(other[5]-v)*k2:v;
      const dx=cos(a)*speed-sin(a)*sway,dz=sin(a)*speed+cos(a)*sway;
      const x=other?X+(other[1]-X)*k2:X+lead*dx,z=other?Z+(other[2]-Z)*k2:Z+lead*dz;
      const q=rideActors.get(pid)||{pid,x,z,a,inside:0};
      const k=other?1:1-Math.exp(-dt*12),step=lead>=.68?0:dt*(1-k);
      const ex=(x-q.x)*k+step*dx,ez=(z-q.z)*k+step*dz;
      const w=Math.min(1,dt*(Math.abs(speed)+8)/(hypot(ex,ez)||1));
      q.x+=w*ex;q.z+=w*ez;q.a+=diff(other?a+diff(other[3],a)*k2:a,q.a)*k;
      Object.assign(q,{car,speed,paint,look,hero,profile,turn,sway,police:type===1?'uaz':type===2?'officer':'',
        hit:fall?{fall:true,age:fall+lead,side:1,forward:true}:null});
      if(flags!=null&&id.startsWith('local:')){
        Object.assign(q,{localId:Number(id.slice(6)),job,activity,portrait:!!(flags&1),
          busy:!!(flags&2),visiting:!!(flags&4),chatting:!!(flags&8),greet:flags&16?1:0});
      }
      active.add(pid);result.push(q);rideActors.set(pid,q);
    }
    for(const id of rideActors.keys())if(!active.has(id))rideActors.delete(id);
    life.mirror(result,driver.viewDelay||0);
    return result;
  }
  // Check only speculative travel against solid walls. A passenger must
  // respect the driver's last actual position and never simulate a second crash.
  function limitRidePrediction(car){
    const m=car.cabinMotion;
    if(!m||!car.to||car.hover||car.lift>.06||car.stale||!world.ready(car.x,car.z)){
      if(m)m.safe=null;
      return;
    }
    const save=()=>{m.safe={x:car.x,z:car.z,a:car.a}};
    // Sweep between displayed frames, not down the chord from the most
    // recent packet to a delayed bend. This also covers sub-5cm overruns.
    const prev=m.safe,actual=car.to;
    const near=prev&&hypot(car.x-prev.x,car.z-prev.z)<5;
    const from=near?prev:actual;
    const da=diff(car.a,from.a),dx=car.x-from.x,dz=car.z-from.z,d=hypot(dx,dz);
    const probe={...car,x:from.x,z:from.z,a:from.a};
    if(!near&&(d>24||!world.ready(from.x,from.z)||!world.pass(probe,from.x,from.z))){
      if(world.pass(car,car.x,car.z))save();else m.safe=null;
      return;
    }
    // Never let a locally parked car pin a passenger to a different
    // street once the driver confirms a new, valid position.
    if(near&&hypot(actual.x-prev.x,actual.z-prev.z)>3&&
       hypot(actual.x-car.x,actual.z-car.z)<.5&&world.pass(car,car.x,car.z))return save();
    const steps=Math.max(1,Math.ceil(d/1.1));
    let safe=0,blocked=1;
    for(let j=1;j<=steps;j++){
      const k=j/steps;
      probe.a=from.a+da*k;
      if(!world.pass(probe,from.x+dx*k,from.z+dz*k)){blocked=k;break}
      if(j===steps)return save();
      safe=k;
    }
    for(let i=0;i<7;i++){
      const k=(safe+blocked)*.5;
      probe.a=from.a+da*k;
      if(world.pass(probe,from.x+dx*k,from.z+dz*k))safe=k;
      else blocked=k;
    }
    car.x=from.x+dx*safe;car.z=from.z+dz*safe;car.a=from.a+da*safe;
    const into=(dx*m.vx+dz*m.vz)/Math.max(1e-8,d*d);
    if(into>0){m.vx-=dx*into;m.vz-=dz*into}
    save();
  }
  function trackCar(car,dt){
    if(!cam.driver)cam.eyeYaw=cam.eyePitch=0;
    else if(!looking()&&abs(car.speed)>1){
      const k=Math.exp(-dt*4);cam.eyeYaw=(cam.eyeYaw||0)*k;cam.eyePitch=(cam.eyePitch||0)*k;
    }
    if(p.ride&&cam.driver&&cam.cabin){cam.yaw=car.a+cam.cabin.yaw;return}
    // Fade to the bonnet on a stop instead of orbiting when atan2
    // crosses the reverse axis. Preserve each player's manual look.
    const lead=car.drifting?.6*atan2(car.sway||0,car.speed)*clamp((car.speed-3)/5,0,1):.071*(car.turn||0)*clamp(car.speed/9,0,1);
    if(!looking()||cam.driver){
      const motion=car.cabinMotion;
      const anticipate=motion&&car.viewDelay==null&&car.driveCue?
        clamp(diff(car.to.a+(car.turnRate||0)*Math.min(.24,car.sampleAge),car.a),-.145,.145):0;
      cam.yaw+=diff(car.a+lead+anticipate,cam.yaw)*(1-Math.exp(-dt*(motion?7.6:5.9)));
    }
  }
  function mountedTravel(dt,speed,physical,traffic){
    let impact,vehicle;
    const test=c=>{
      const hit=pedestrians.horseCar(p,c,dt,true);
      if(hit&&(!impact||hit.t>impact.t||hit.t===impact.t&&hit.force>impact.force)){
        impact=hit;vehicle=c;
      }
    };
    if(p.park)test(p.park);
    for(const c of traffic)test(c);
    for(const c of physical){
      if(c.car>=0)test(c);
      else if(c.park)test(c.park);
    }
    if(!impact)return speed;
    const {force,into,nx,nz,t}=impact;
    // A brush turns the horse along the panel. A direct hit arrests it
    // just short of the panel; releasing or turning frees it immediately.
    const graze=into>0&&into<.5&&speed>1;
    if(graze)p.a=atan2(sin(p.a)+nz*into,cos(p.a)+nx*into);
    if(pedestrians.rockCar(vehicle,impact,performance.now())){
      horses.recoil(force,!graze);
      window.EngineSound?.impact?.('car',force);
      ping();live.wake();if(trip.state)trip.send();
    }
    return graze?speed*.64:into>0?speed*Math.max(0,1-t):speed;
  }
  function village(dt=0,riders=[]){
    p.people=null;
    if(p.inside||S.circle||dist(-6,-1)<7){life.clear();kin.travel.clear()}
    nearby=null;
    if(p.inside===22)return kin.inside();
    if(p.inside===10)return coffee.visitors();
    if(p.inside||S.circle)return [];
    const traffic=sharedStreet.traffic(motion.traffic());
    const vehicles=traffic.concat(visitorCars,riders);
    if(shuttle.visible)vehicles.push(shuttle.bus);
    const witnesses=law.actors().filter(q=>!p.hiddenTraffic?.(q));
    for(const u of witnesses)if((u.exit??1)>.6)pedestrians.resident(u,[p,...vehicles],dt,true);
    for(const q of roadside.actors()){
      if(q.hit)pedestrians.resident(q,[p,...vehicles],dt,true);
      else pedestrians.resident(q,[p,...vehicles.filter(c=>!c.dispute)],dt,true);
      witnesses.push(q);
    }
    witnesses.push(...convoy.cars());
    if(dist(-6,-1)<7)return [...witnesses,...traffic];
    const t=(live.active?live.clock():Date.now())/1000,list=[],cars=[p,...vehicles.filter(q=>q.car>=0||q.horse)];
    for(const [i,x,z,X,Z] of locals){
      if(dist(x,z)>36){pedestrians.forget('v'+i);continue}
      const k=t/(8+i%4)+i*1.36,u=.5+.5*sin(k),a=atan2(Z-z,X-x)+(cos(k)<0?PI:0);
      const npc=pedestrians.resident({pid:'v'+i,x:x+(X-x)*u,z:z+(Z-z)*u,a,car:-1,
        look:residents[i].look,hero:residents[i].hero,profile:residents[i].profile,inside:0,speed:abs(cos(k))*hypot(X-x,Z-z)*.5/(8+i%4)},cars,dt);
      if(!npc.hit&&dist(npc.x,npc.z)<3.35)nearby=i;
      list.push(npc);
    }
    if(!opened&&!run&&!trip.state&&activeGoal()?.page==='campaign'){
      const guide=film.approach(path());
      if(guide){
        const index=list.findIndex(u=>'v'+residents.find(r=>r.name===guide.name)?.i===u.pid);
        if(index>=0)list.splice(index,1);
        list.push(guide);
      }
    }
    list.push(...life.step(dt,cars),...kin.outside(dt,cars),...witnesses,...traffic,...coffee.visitors());
    return live.active?sharedStreet.residents(list):list;
  }

  let lastMarketRoom;
  function update(dt){
    if(club?.staging()){p.speed=0;return}
    if(live.festival.driving){
      street=[];life.clear();
      live.festival.step(dt,touchY+down('w','Up')-down('s','Down'),touchX+down('d','Right')-down('a','Left'),
        driveKeys.has('h')||keys.has('Space')||keys.has('ShiftLeft')||keys.has('ShiftRight'));
      return;
    }
    if(duel.active()){
      life.clear();
      street=duel.step(dt,touchY+down('w','Up')-down('s','Down'),touchX+down('d','Right')-down('a','Left'),
        driveKeys.has('h')||keys.has('Space')||keys.has('ShiftLeft')||keys.has('ShiftRight'),peers);
      return;
    }
    const wasWanted=law.rank();
    // The scheduled shuttle runs in our street. Only a human driver
    // supplies the passenger with somebody else's simulation.
    if((!p.ride||shuttle.aboard())&&!convoy.escort()){
      law.chaseTeam(peers,trip.state?.chase,trip.state?.me);
      law.step(dt,visitorCars);
    }else if(convoy.escort()&&law.rank()){
      if(convoy.active())trip.send({chase:{action:'offence',id:trip.state.chase.id}});
      law.clear();
    }
    if(custody.active)return;
    if(wasWanted&&!law.rank()){voice.stop('radio');convoy.settle('escape')}
    p.patrol=law.snapshot();
    p.wanted=law.rank();
    convoy.sample(dt,peers);
    law.listen(convoy.remote);
    for(const peer of peers)if(peer.incident)p.incident.receive(peer,peer.incident);
    p.livery=p.stolen||p.clubCar&&p.marketDemo?p.livery:!p.marketDemo&&p.car>=0&&!p.stolen?h.livery?.[p.car]||0:0;
    p.kit=p.stolen||p.clubCar&&p.marketDemo?p.kit:!p.marketDemo&&p.car>=0&&!p.stolen?h.kits?.[p.car]||0:0;
    if(p.car<0){p.marketDemo=false;p.stolen=p.patrolRide=false;p.flatMask=0;p.pedal=0;lastImpact=null}
    if(p.inside===22&&p.guestSeat){street=kin.inside();p.speed=0;return}
    if(p.inside===8&&p.sitting){p.speed=0;street=[];return}
    if(p.inside===10&&p.sitting){street=coffee.visitors();return}
    if(p.climb){if(keep.move(p,dt))finishClimb();return}
    if(cam.survey&&keys.size===0){walk.step(dt,0,0);return}
    if(cam.survey)act('stopView');
    if(p.ride){
      fleet.step(0);
      if(shuttle.aboard()){
        const c=shuttle.bus;
        p.x=c.x;p.z=c.z;p.a=c.a;p.speed=c.speed;p.lift=0;
        motion.step(dt);roadside.step(dt);street=village(dt);trackCar(c,dt);return;
      }
      const driver=peers.find(u=>u.pid===p.ride&&u.car>=0);
      if(!driver){if(convoy.guest())return;return leavePassenger('left')}
      if(p.rideVehicle&&driver.vehicle&&p.rideVehicle!==driver.vehicle)return leavePassenger('changed');
      lastDriver=driver;
      limitRidePrediction(driver);
      p.lift=driver.lift||0;
      p.x=driver.x;p.z=driver.z;p.a=driver.a;p.speed=driver.speed??driver.travelSpeed??(driver.run?hypot(driver.to.x-driver.x,driver.to.z-driver.z)/driver.dt:0);
      street=passengerScene(driver,dt);p.roadTrap=convoy.remote?.trap;
      p.incident.step(dt,peers);
      trackCar(driver,dt);return;
    }
    const waiting=convoy.escort()&&(!convoy.active()||!convoy.started());
    const u=touchX+down('d','Right')-down('a','Left'),f=touchY+down('w','Up')-down('s','Down');
    if(p.orchardSeat){
      const other=peers.find(q=>!q.stale&&q.orchardSeat===p.orchardSeat);
      if(other&&other.pid<trip.state?.me){sitOutside();return}
      if(hypot(f,u)<.25&&!p.hit&&!law.rank()){p.speed=0;return}
      leaveTea();return;
    }
    const old=p.speed,drive=p.car>=0;
    const wasAirborne=drive&&p.lift>.085;
    const landing=p.descend;
    const hauling=!trip.state&&drive&&!p.hover&&(h.cargo===1||h.cargo===2)&&h.boxMeters!=null&&boxAmount(h.cargo)<100;
    const before=hauling?distance(h.cargo+3):0;
    const brake=drive&&(driveKeys.has('h')||keys.has('Space')||keys.has('ShiftLeft')||keys.has('ShiftRight'));
    p.disabled=fleet.broken();
    p.engineDead=waiting||p.disabled&&!p.hover;
    const others=live.active?live.nearby().filter(q=>!q.stale&&dist(q.x,q.z)<21):[];
    const physical=shuttle.visible?peers.concat(others,shuttle.bus):others.length?peers.concat(others):peers;
    const meters=motion.step(dt,p.lineVan&&p.lineDoor?0:f,u,p.stolen?0:h.tune[p.car]||0,fleet.wear(),brake,sharedStreet.contacts(deals.active()&&dealCars.length?physical.concat(dealCars):physical,convoy.cars()));
    if(drive&&!p.hover&&!p.inside&&marsh?.wet(p.x,p.z)){
      const depth=marsh.water-(world.ground(p.x,p.z)??marsh.water);
      if(depth>0&&!(p.lift>.26))p.speed*=Math.exp(-dt*1.94*depth);
      if(depth>.97&&(p.airY??p.roadY??marsh.water-depth)<marsh.water-.48){
        fleet.step(meters);inCar(false,true);return;
      }
    }
    p.roadTrap=convoy.remote?.trap||law.roadStrip();
    if(drive)law.cross(p,p.roadTrap);
    fleet.step(meters);

    p.scars=fleet.scars();p.damage=fleet.damage();
    if(pendingImpact){pendingImpact=false;trip.impact(cam)}
    else if(drive&&p.passengers?.length)trip.afterDrive(cam);
    p.incident.step(dt,peers);
    if(hauling){
      h.boxMeters+=clamp(before-distance(h.cargo+3),0,abs(p.speed)*dt+.015);
      if(boxAmount(h.cargo)===100){save();toast('Пробег зачтён · передай ящик до срока')}
    }
    if(landing&&!p.descend&&p.hover)toast('Посадка отменена. Найди свободную дорогу');
    const riders=physical.filter(q=>q.horse&&q.car<0&&!q.stale&&!q.ride&&!q.riding&&!q.away&&!q.inside&&!q.duelling);
    // Each driver resolves a visible rider locally. Never accept damage
    // instructions from another player.
    if(drive)for(const horse of riders){
      const hit=pedestrians.horseCar(horse,p,dt);
      if(hit&&pedestrians.rockCar(p,hit,performance.now())){
        const a=cos(p.a),b=sin(p.a);
        vehicleHit('car',Math.min(7,hit.force*.53),hit.nx*a+hit.nz*b,hit.nz*a-hit.nx*b);
        live.wake();
      }
    }
    roadside.step(dt);street=village(dt,riders);
    street=patrolFeet.friends(p,street,dt,true);
    if(p.patrolChanged){
      p.patrolChanged=false;p.patrol=law.snapshot();
      if(trip.state)trip.send();
      live.wake();
    }
    if(drive&&wasAirborne!==(p.lift>.085)&&trip.state?.peers.length&&performance.now()-lastMove>155){
      lastMove=performance.now();trip.send();
    }
    if(drive){
      // Ease the view into a bend without snapping on a short steering tap.
      trackCar(p,dt);
    }else{
      const m=hypot(u,f);
      const walking=keys.has('KeyZ')||m<.62;
      const speed=p.inside||dist(-6,-1)<7?2.15:walking?2.05:carryRoute()?3.35:6.1;
      const boost=sprintActive()&&!walking&&!p.inside?2:1;
      p.speed=m>.09?speed*boost*Math.min(1,m):0;
      if(swimming())p.speed=m>.09?(sprintActive()?2.24:1.32)*Math.min(1,m):0;
      else if(!p.inside&&marsh?.wet(p.x,p.z)&&marsh.water-p.footY>.45)p.speed=Math.min(2.26,p.speed);
      if(p.carriedHandle)p.speed=Math.min(1.8,p.speed);
      if(p.hit)p.speed=0;
      if(p.speed)p.surveyRoom=0;
      if(p.speed){cam.show=false;tricks=inviteMenu=false;if(p.action==='dance'){stopAction();trip.send()}if(!p.horse)p.a=cam.yaw+atan2(u,f)}
      if(p.horse)horses.step(dt,u,f,walking,boost,speed=>mountedTravel(dt,speed,physical,street));
    }
    if(!drive){
      const before=p.action,ox=p.x,oz=p.z,down=!!p.hit;
      const floor=world.floorFrame;
      const people=physical.map(q=>floor?.poses.get(q)||q);
      people.push(...street);
      if(!p.inside&&floor)people.push(...floor.cast,...world.crowdContacts);
      if(!p.inside&&window.KubachiFestivalYard?.near(p.x,p.z))people.push(...window.KubachiFestivalYard.contacts);
      space.prepare(people,dt);
      if(!down&&!p.horse&&!looking()&&f>.46&&abs(u)<.103&&world.estate){
        const turn=world.estate.guide(p,dt);
        if(turn){p.speed=turn.speed;cam.yaw+=diff(turn.angle,cam.yaw);p.a=cam.yaw}
      }
      if(!down&&!wellStep(dt)&&(!p.gateStep||!handleStep(dt)))walk.step(dt,cos(p.a)*p.speed,sin(p.a)*p.speed);
      const room=KubachiMarketRow.place(p);
      if(room!==lastMarketRoom){
        if(room&&!run&&!law.rank())toast(room==='pharmacy'?'Аптека':'Кафе «В горах»');
        lastMarketRoom=room;
      }
      const drivers=physical.filter(q=>(q.remote||q===p.serviceBus)&&!q.stale&&q.car>=0&&!q.inside&&!q.ride);
      const obstacles=sharedStreet.traffic(motion.traffic()).concat(convoy.cars().filter(q=>q.patrolBody)).filter(q=>q.car>=0).concat(drivers);
      if(!p.horse)obstacles.push(...riders);
      pedestrians.player(p,obstacles,dt,ox,oz);
      if(p.hit&&p.horse){p.horse=0;live.wake()}
      if(down!==!!p.hit&&trip.state)trip.send();
      if(down&&!p.hit){walk.reset(p.footY);walk.step(0,0,0)}
      if(before!==p.action&&trip.state?.peers.length)trip.send();
    }
    if(drive){
      engine.onGround=p.airY==null||p.supported;
      engine.speed=p.speed;engine.vmax=motion.levelSpeed(p.car);engine.throttle=Math.abs(f);engine.braking=brake||f*p.speed<0;
      p.pedal=engine.braking?0:clamp(engine.throttle,0,1);
      if(p.engineDead)EngineSound.stop();else EngineSound.update(engine,dt);
    }
    if(!!old!==!!p.speed&&performance.now()-lastMove>230){lastMove=performance.now();trip.send()}
    if(!deals.active()&&!p.inside&&(!data.tower&&distance(2)<9||!data.hotel&&distance(5)<10)){
      data[distance(2)<9?'tower':'hotel']=true;credit(120,'Первый визит');
    }
    if(run)tickRun(dt,drive);
    if(p.action==='dance'&&nearCircle(p)&&(trip.state?.stage===6||crew.locked('family3'))&&peers.some(u=>nearCircle(u)&&u.action==='dance')&&performance.now()-lastMove>1100){
      lastMove=performance.now();
      if(crew.locked('family3')){if(crew.member()&&trip.state.team.phase===0)crew.play('dance')}
      else if(crew.locked('story')){if(crew.member()&&trip.state.team.phase===7&&circleEntry===trip.state.team.id)crew.play('dance'+(trip.state.team.members.indexOf(trip.state.me)%2))}
      else trip.send({stage:7});
    }
  }
  function rescue(park=false){
    if(p.ride||convoy.escort()&&!convoy.active())return toast('Дождись старта или выйди из экипажа');
    let best=Infinity,dest;
    for(const [x,z,X,Z] of world.atlas.roads){
      const a=X-x,b=Z-z,u=clamp(((p.x-x)*a+(p.z-z)*b)/(a*a+b*b||1),0,1);
      const nx=x+a*u,nz=z+b*u,d=dist(nx,nz);
      const heading=atan2(b,a);
      if(d>=best)continue;
      const trial={...p,a:heading,airY:undefined,lift:0};
      if([0,1,-1].every(k=>world.pass(trial,nx+k*cos(heading),nz+k*sin(heading)))){
        best=d;dest=[nx,nz,heading];
      }
    }
    place(...(dest||[-18.8,7.58,.454]));
    checkParking=false;
    if(!park)toast('Снова на дороге');
  }
  let gallery,previewIndex=0,fullFigure=false,turn=.18;
  let selectedHero=1,firstChoice=false,entryRole='',draftNames,anonymousVisit=false;
  const displayName=i=>draftNames[i]||KubachiHeroes[i].name;

  function editHeroName(){
    const dialog=document.createElement('dialog'),original=KubachiHeroes[selectedHero].name;
    dialog.className='hero-editor';
    dialog.setAttribute('aria-labelledby','hero-label');
    dialog.innerHTML='<form><div><label id="hero-label" for="hero-name">Имя героя</label>'+
      '<button type="button" aria-label="Отмена">×</button></div>'+
      '<input id="hero-name" type="text" maxlength="24" enterkeyhint="done" autocomplete="off" autocapitalize="words" spellcheck="false" aria-describedby="name-hint" autofocus>'+
      '<small id="name-hint" aria-live="polite"></small>'+
      '<div><button type="button" class="restore">Вернуть «'+html(original)+'»</button>'+
      '<button type="submit" class="main">Готово</button></div></form>';
    el.append(dialog);
    const form=dialog.querySelector('form'),input=form.querySelector('input'),hint=form.querySelector('small');
    input.value=displayName(selectedHero);input.placeholder=original;
    const check=()=>{
      const invalid=!!input.value.trim()&&!customName(input.value);
      hint.textContent=invalid?'Начни с буквы или цифры. Можно добавить пробел или дефис.':'До 24 символов. Это имя увидят друзья в игре.';
      input.setAttribute('aria-invalid',String(invalid));
      form.querySelector('.main').disabled=invalid;
      return !invalid;
    };
    input.oninput=check;check();
    form.querySelector('button').onclick=()=>dialog.close();
    form.querySelector('.restore').onclick=()=>{
      input.value=original;check();input.focus();input.select();
    };
    dialog.onclose=()=>{
      dialog.remove();
      if(opened==='heroes'&&!el.querySelector('dialog[open]'))tg.back(firstChoice?null:close);
    };
    form.onsubmit=e=>{
      e.preventDefault();
      if(!check())return;
      const name=customName(input.value);
      if(name&&name!==original)draftNames[selectedHero]=name;
      else delete draftNames[selectedHero];
      dialog.close();
      el.querySelector('.cast-name span').textContent=displayName(selectedHero);
      el.querySelector('.cast-strip [aria-pressed=true]').setAttribute('aria-label',displayName(selectedHero));
    };
    tg.back(()=>dialog.close());
    dialog.showModal();input.select();
  }
  function chooseLook(look,hero=0){
    const welcome=firstChoice;
    firstChoice=false;
    close();
    if(p.action==='dance')stopAction();
    p.hero=h.hero=hero;p.look=h.look=look;
    p.heroName=hero?customName(h.heroNames?.[hero]):'';
    ctx.hero.dispose?.();ctx.hero=world.person(look,0,hero);
    if(!welcome&&p.car<0&&!p.ride)cam.yaw=p.a+PI;
    save();trip.send();
    if(welcome)startGame();
  }
  function chooseHero(index,welcome=false){
    selectedHero=index;firstChoice=welcome;
    gallery??=world.studio.fittingRoom(world.renderer);
    const hero=KubachiHeroes[index];
    const portraits=KubachiHeroes.slice(1).map((_,j)=>
      '<button data-go="cast'+(j+1)+'" aria-label="'+html(displayName(j+1))+'" aria-pressed="'+(j+1===index)+'">'+
      '<img src="highland/studio/hero'+(j+1)+'.webp?v=2" alt=""></button>').join('');
    const symbol='<svg width="28" height="18" viewBox="0 0 40 26" aria-hidden="true"><path d="M1 23 13 7l4 5 5-9 17 20M10 23l7-11 8 11M2 23h36" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/></svg>';
    panel('heroes',
      '<div class="cast-drag" aria-label="Повернуть героя"></div>'+
      '<div class="cast-title"><div>'+symbol+' Кубачи</div><h1>Выбери героя</h1></div>'+
      (welcome?'':b('close','×','cast-close round'))+
      '<button data-go="heroZoom" class="cast-size glass" aria-label="'+(fullFigure?'Портрет':'В полный рост')+'" aria-pressed="'+fullFigure+'">'+
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+
        (fullFigure?'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5':'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5')+'"/></svg></button>'+
      '<div class="cast-foot"><div aria-live="polite"><h2><button class="cast-name" data-go="rename" aria-label="Изменить имя">'+
        '<span>'+html(displayName(index))+'</span><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.8 5.4l3.8 3.8M3 21l4.7-1L20.4 7.3a2.7 2.7 0 0 0-3.8-3.8L3.9 16.2Z"/></svg>'+
        '</button></h2><p>'+hero.title+'</p></div>'+
      '<div class="cast-strip" aria-label="Герои">'+portraits+'</div>'+
      (welcome&&cloud.ready?'<button class="lv-display" data-go="publicName" aria-label="Показывать имя из Telegram в общем селе" aria-pressed="'+!anonymousVisit+'">'+
        '<i></i><span>'+(anonymousVisit?'В селе виден псевдоним':'В селе видно имя из Telegram')+'</span></button>':'')+
      (welcome&&cloud.ready?'<label class="rp-start">'+icon('jobs',19)+'<select aria-label="Профессия при входе" id="rp-pick">'+
        '<option value="">Выбрать профессию · по желанию</option>'+
        Object.entries(VillageRules.roles).map(([k,[name]])=>'<option value="'+k+'"'+(entryRole===k?' selected':'')+'>'+name+'</option>').join('')+'</select></label>':'')+
      row(b('listen','▶ Голос'),b('heroGo',welcome?'Войти в село':'Выбрать героя','main'))+'</div>');
    el.dataset.mode='heroes';
    const select=el.querySelector('#rp-pick');if(select)select.onchange=()=>{entryRole=select.value};
    const view=el.querySelector('.cast-drag');
    let lastX;
    view.onpointerdown=e=>{lastX=e.clientX;view.setPointerCapture(e.pointerId)};
    view.onpointermove=e=>{
      if(!view.hasPointerCapture(e.pointerId))return;
      turn+=(e.clientX-lastX)*.011;lastX=e.clientX;
    };
    if(welcome)tg.back(null);
    cleanup=()=>gallery.release();
  }
  function startChooser(welcome=false){
    // Keep edits across previews, but discard them when the chooser is cancelled.
    draftNames={};
    for(let i=1;i<KubachiHeroes.length;i++){
      const name=customName(h.heroNames?.[i]);
      if(name)draftNames[i]=name;
    }
    fullFigure=false;turn=.16;
    const preferred=KubachiHeroes.findIndex(role=>role?.look===h.look);
    chooseHero(KubachiHeroes[h.hero]?h.hero:preferred>0?preferred:1,welcome);
  }
  function dressing(i,full=false){
    gallery??=world.studio.fittingRoom(world.renderer);previewIndex=i;fullFigure=full;
    const fabrics=['Бирюза','Гранат','Жемчуг','Индиго','Графит','Серебро'];
    const palette=fabrics.map((label,j)=>'<button data-go="fabric'+j+'" aria-label="'+label+'" aria-pressed="'+(i===j)+'" style="--tone:#'+world.studio.colors[j].toString(16).padStart(6,'0')+'"></button>').join('');
    panel('fitting','<div class="try-head">'+b('zoomLook',full?'Портрет':'В полный рост')+'<h2>'+fabrics[i]+'</h2>'+b('close','×','round')+
      '</div><div class="try-spin" aria-label="Повернуть персонажа"></div><div class="try-select"><div class="try-swatches">'+palette+'</div>'+
      b('facePick'+i,p.look===i?'Вернуться в село':'Выбрать образ','main')+'</div>');
    el.dataset.mode='fitting';
    const view=el.querySelector('.try-spin');
    view.onpointerdown=e=>{view.setPointerCapture(e.pointerId)};
    view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId))turn+=e.movementX*.009};
    cleanup=()=>gallery.release();
  }
  const phone=KubachiPhone({weather:world.weather,timeText,pauseLanes:()=>life.pause(),p,h,cam,data,news,friend,trip,el,cloud,canvas,html,save,toast,close,panel,b,list,row,para,
    jobs,carImage,cars,price,names,spots,travel,buy,distance,residents,mode:duel.mode,near:within,locate(){marker=null;lastHUD=''},get opened(){return opened},
    liveButton:()=>live.phone(),liveChat:()=>live.active?live.phone():'',clanButton,dealInvite:()=>deals?.invite(),blocked:()=>deals?.playing()||run||law.rank()||p.ride||p.hit||p.climb||p.inside||p.hover||crew.open()||convoy.open()||custody.active});
  const honks=new Map();
  function playHorn(driver){
    const dx=driver.x-p.x,dz=driver.z-p.z,d=hypot(dx,dz);
    if(d>50||p.inside||driver.car<0||driver.inside||driver.ride||driver.stale)return;
    EngineSound.horn(driver,driver.pid&&driver.pid===p.ride?0:d,(dz*cos(cam.yaw)-dx*sin(cam.yaw))/(d+1));
    if(duel.active()||live.festival.driving)return;
    const people=street.filter(u=>u.car<0);
    for(const u of people)pedestrians.notice(u,driver);
    motion.honk(driver,people);
  }
  function hearFriends(){
    const at=trip.radioNow();
    for(const [pid,last] of honks)if(last<at-5000)honks.delete(pid);
    for(const u of peers){
      if(!u.hornAt||at-u.hornAt>1600||u.hornAt-(honks.get(u.pid)||0)<640)continue;
      honks.set(u.pid,u.hornAt);playHorn(u);
    }
  }
  function act(id){
    if(custody.active)return;
    const requestedDriver=id?.startsWith('passenger:')?id.slice(10):undefined;
    if(requestedDriver)id='passenger';
    if(id==='pond-view'){
      cam.fish=cam.fish?null:KubachiResort.fishView(p.x,p.z);
      lastHUD='';return;
    }
    if(id?.startsWith('garden:')){
      const loc=KubachiResort.walks[id.slice(7)];
      if(!loc||sharedRace()||run||law.rank()||p.ride||deals.active()||club?.racing())return toast('Заверши поездку перед прогулкой');
      close();marker=null;p.car=-1;p.stolen=p.marketDemo=false;place(...loc,undefined,true);live.wake();return;
    }
    if(id?.startsWith('ht:'))return hotel.act(id.slice(3));
    if(p.inside===8&&['jump','auto','rescue','horse','roomAction'].includes(id))return;
    if(live.festival.driving&&(id==='horse'||id?.startsWith('mount:')))return;
    if(id==='horse'||id?.startsWith('mount:')&&!p.horse){
      const before=p.horse;
      horses.toggle(id==='horse'?undefined:+id.slice(6));
      if(p.horse!==before){sprint=false;live.wake()}
      return;
    }
    if(p.horse&&['jump','auto','passenger','rideNow','steal','busBoard','busTake','dance'].includes(id))return toast('Сначала спешись');
    if(id?.startsWith('vd:'))return days.act(id);
    if(['bus','busExit','busBoard','busTake'].includes(id))return shuttle.act(id);
    if(id==='rear'){const now=performance.now();driveView.press('click',now);driveView.release('click',now);return}
    if(id==='lf:players'&&trip.state&&!trip.state.village){
      if(duel.active()||trip.state.duel&&trip.state.duel.phase!=='done')return act('duelLobby');
      if(p.ride||trip.state.peers.some(v=>v.ride===trip.state.me))return toast('Сначала завершите совместную поездку');
      return sheet('Перейти в общее село?',para('Сейчас ты в закрытой компании. Чтобы позвать любого игрока онлайн, нужно выйти из неё. Остальные останутся вместе.')+
        list(b('publicRacers','Выйти и выбрать игрока','main'),b('races','Остаться в компании')),'publicRacers');
    }
    if(id==='publicRacers'&&opened==='publicRacers'){
      close();
      const leaving=trip.leave();
      return Promise.resolve(leaving).then(()=>{social.refresh();if(!opened&&!trip.state&&!pauseState)live.festival.act('lf:players')});
    }
    if(id?.startsWith('lf:'))return live.festival.act(id);
    if(id==='stopclub')return club?.act('nb:race');
    if(id?.startsWith('nb:')&&!live.festival.driving)return club?.act(id);
    if(live.festival.driving&&id!=='face'&&id!=='horn'&&id!=='close')return;
    if(id==='stoppin')return sheet('Моя метка',para('До точки по прямой '+Math.round(distance('pin'))+' м')+b('map','Посмотреть на карте')+b('unmark','Убрать метку','main'),'pin');
    if(id==='stopguest')return live.act('lv:person:'+guestTarget);
    if(id==='residents'||id?.startsWith('residents:'))return openPage(id);
    if(id==='liveWorld'||id?.startsWith('lv:'))return live.act(id);
    if(id?.startsWith('so:'))return social.act(id);
    if(id?.startsWith('cl:'))return clans.act(id);
    if(id?.startsWith('fun:'))return fun.act(id);
    if(id?.startsWith('um:'))return usedMarket.act(id);
    if(id==='deal'||id?.startsWith('deal:'))return deals.act(id);
    if(id==='openBay'&&!h.garageShop&&h.serviceCount>=2)return sheet('Открыть свой бокс?',para('За каждый ремонт или буксировку ты будешь получать на 70 ✦ больше. Для остальных участников сумма останется прежней.')+
      para(data.silver>=1800?'После покупки останется '+(data.silver-1800)+' ✦.':'Не хватает '+(1800-data.silver)+' ✦.')+
      list(b('confirmBay','Купить бокс · 1 800 ✦','main',data.silver<1800),b('business','Вернуться без покупки')));
    if(id==='confirmBay'&&!h.garageShop&&h.serviceCount>=2)return buy(1800,()=>{h.garageShop=true;business()});
    if(deals.onFoot()&&/^(auto$|rideNow|drive|steal|passenger|startCar)/.test(id))return deals.act('deal');
    if(deals.playing()&&/^(duel|pitch-|host|convoy|crew|enterTrip|startRun|raceStart)/.test(id))return deals.act('deal');
    if(deals.active()&&/^(travel|mark|jobStart|startJob|goto|follow|phRoute|towerDrive|yardDrive|stop[0-9])/.test(id))return deals.act('deal');
    if(p.carriedHandle&&/^(auto|jump|rideNow|passenger|steal)$/.test(id))return toast('Сначала отпусти груз');
    if(id?.startsWith('kin:'))return kin.act(id);
    if(p.inside===22){
      if(id==='outside')return kin.leave();
      if(['auto','jump','rescue','roomAction','decorate','face'].includes(id))return;
    }
    if(id?.startsWith('life'))return life.act(id);
    if(id==='openChat'){radio.close();return phone.openChat()}
    if(id==='companyChat')return phone.openChat('');
    if(id?.startsWith('whisper'))return phone.openChat(id.slice(7));
    if(id?.startsWith('askStop')){
      const peer=remotePeer(id.slice(7)),driver=peer&&drivingPeer(peer);
      if(peerReady(driver)&&driver.car>=0)return phone.openChat(driver.pid,'Остановись, пожалуйста, я подсяду');
      return refreshCompany();
    }
    if(id?.startsWith('directPeer'))return directContact(id.slice(10));
    if(id?.startsWith('allowPeer'))return directContact(id.slice(9),true);
    if(id==='tripRetry'){trip.send();$('co-net').textContent='Проверяем связь…';companyTick=performance.now()+1000;return}
    if(opened==='chat'&&id==='close')return close();
    if(id==='horn'){
      const at=Math.round(trip.radioNow());
      if(p.car<0||p.ride||p.inside||p.hover||at-(p.hornAt||0)<720)return;
      p.hornAt=at;playHorn(p);trip.send();club?.horn(at);
      const button=play.querySelector('[data-go=horn]');
      button?.classList.add('held');setTimeout(()=>button?.classList.remove('held'),240);
      return;
    }
    if(id==='radio'){unlockMouse();return radio.toggle()}
    if(id==='teaSip'){
      if(servedTea()&&!p.teaAt){p.teaAt=trip.now();trip.send()}
      return;
    }
    if(id==='teaStand')return leaveTea();
    if(id==='fruitGrill')return garden.open(3);
    if(/^tree[0-2]$/.test(id))return garden.open(+id.at(-1));
    if(id==='fruitTrees')return garden.open('trees');
    if(id?.startsWith('fruit:'))return garden.act(id.slice(6));
    if(id==='teaMenu')return teaMenu();
    if(id==='teaSit')return sitOutside();
    if(id?.startsWith('layTea'))return layTea(Number(id.slice(6)));
    if(p.orchardSeat&&['jump','auto','passenger','dance'].includes(id))return leaveTea();
    if(id==='fromDeck')return enterFamily(true);
    if(id==='housePlan')return housePlan();
    if(id==='toDeck')return exitFamily(true);
    if(id==='outside'&&p.inside===21)return exitFamily(false);
    if(id==='roomPanel')return roomPanel();
    if(id?.startsWith('room:'))return roomSwitch(id.slice(5));
    if(id==='viewRoom'){
      drag=null;
      const windowView=!p.surveyRoom&&KubachiRooms.nearWindow(p,cam.yaw);
      if(windowView){
        cam.windowYaw=windowView.cross?0:-windowView.side*PI/2;cam.windowPitch=.185;p.surveyRoom=3;
      }else p.surveyRoom=!p.surveyRoom?1:p.surveyRoom===1&&KubachiRooms.name(p.ix,p.iz)==='Гостевая'?2:0;
      lastHUD='';return;
    }
    if(id==='familyInvite')return inviteHome();
    if(id==='decorate'||id?.startsWith('de:'))return decorate(id);
    if(id==='gardenGrip'){
      if(!p.gateStep&&world.estate?.handle(p)){
        const [,z]=KubachiPlot.local(p.x,p.z);
        p.gateStep={side:z>KubachiPlot.layout.hingeZ?1:-1,time:0,latched:false};
        cam.pitch=.064;ping();lastHUD='';
      }
      return;
    }
    if(id==='wellWater'){
      const line=world.estate?.water(p);
      if(line!=null){
        const [x,z]=KubachiPlot.world(KubachiPlot.layout.wx,KubachiPlot.layout.wz,0);
        if(line==='draw'){p.drawStep={age:0};p.drawTime=0}
        if(!p.wellLid)p.bucketFull=p.drawTime=0;
        p.a=cam.yaw=atan2(z-p.z,x-p.x);cam.pitch=.035;trip.send();
      }
      lastHUD='';return;
    }
    if(id?.startsWith('yd:'))return court.act(id);
    if(opened==='engineering'&&(id==='close'||id?.startsWith('dyn')))return raceDesk.act(id);
    if(opened==='styling'&&id?.startsWith('kit'))return styling.act(id);
    if(id?.startsWith('rt')&&!duel.active())return tracks.act(id);
    if(id?.startsWith('duel'))return duel.act(id);
    if(duel.active()&&id!=='face')return;
    if(id==='phone'||id==='phBank'||id==='phCamera'||id==='phLead'||id==='phCup'||id?.startsWith('ph')&&opened==='phone'){
      if(law.rank()||convoy.active()||p.climb)return toast('Телефон будет доступен после погони или подъёма');
      return phone.act(id);
    }

    if(/^benchAt[01]$/.test(id)){
      if(run||p.ride||p.car>=0||law.rank()||convoy.active()||p.hit)return toast('Загляни на лавочку пешком, когда освободишься');
      close();marker=null;place(...benches.visit(Number(id.at(-1))));return;
    }
    if(/^replyDriver[0-2]$/.test(id))return roadside.mediate(Number(id.at(-1)));
    if(id==='mediate')return roadside.mediate();
    if(id==='cover')return convoy.cover();
    if(id==='hoodOpen'||id==='hoodClose'){
      if(park.nearby()&&!!p.park.hood!==(id==='hoodOpen')){
        reset();park.toggle();$('notify').hidden=true;trip.send();lastHUD='';
      }
      return;
    }
    if(trip.state?.duel&&trip.state.duel.phase!=='done'&&/^(convoy|crew|team)/.test(id))return duel.panel();
    if(id?.startsWith('convoy'))return convoy.act(id);
    if(convoy.member()&&convoy.open()&&/^(auto|passenger|exit|steal|job|drive|enter|travel|race|rideNow|party|towerDrive|yardDrive|heroGo|meet|visit|crew|dance|campaign|ascend|start|select)/.test(id))return convoy.panel();
    if(law.rank()&&(/^(travel|hill|scenario|teslaStart|teslaRoad|resume|rideNow|host|ascend|tripJoin|drive|yard|party|race|job|visit|gate|terrace|well|orchard|join|accept|meet|loft|family-|crew|portrait|watch|dance|campaign|cargo)/.test(id)||
        /^enter\d+$/.test(id)&&(p.car>=0||distance(Number(id.slice(5)))>7&&!(id==='enter1'&&atCafe())&&!(id==='enter7'&&atUpperDoor()))))
      return toast('Сначала уйди от патруля');
    if(convoy.member()&&convoy.open()&&/^(purchase|buyCar|color|fix|boost|workshop|livery|well|orchard|family-|portrait|hill|cargo|gate|terrace|loft|visit|circle-|bonnet)/.test(id))return convoy.panel();
    if(crew.locked('story')&&['askAmin0','askAmin1','endjoke','endcover','cache0','cache1','cache2'].includes(id))return crew.page();
    if(crew.locked('box')&&['deliver','handoff','box1','box2'].includes(id))return crew.page();
    if(run&&['auto','passenger','rideNow','flight','exit','rescueNow','ascend','dance','inviteDance'].includes(id))return runPanel();
    if(/^(crew|pick-|guess|eraseCrew|pitch-)/.test(id))return crew.click(id);
    if(id==='circle-gifts'&&KubachiMarketRow.place(p)==='cafe'){
      return sheet('Гостинцы к столу',list(...['Горный чай','Курага','Мёд'].map((name,i)=>{
        const cost=[65,90,125][i],taken=q.given.includes(i)||q.bag[i];
        return b('treat'+i,name+' · '+(taken?(q.bag[i]?'в сумке':'подарено'):cost+' ✦'),'',taken||data.silver<cost);
      }))+row(b('close','Вернуться в кафе')),'marketGifts','В горах  /  '+wallet());
    }
    if(opened==='marketGifts'&&/^treat[0-2]$/.test(id)){
      const i=+id[5];
      if(story.action('buy',i)){close();ping();toast(['Горный чай','Курага','Мёд'][i]+' в сумке. Угости гостей на свадьбе.')}
      return;
    }
    if(id?.startsWith('circle-'))return circle.click(id.slice(7));
    if(id?.startsWith('family-'))return family.act(id.slice(7));
    if(id?.startsWith('call-'))return callPeer(id.slice(5));
    if(id?.startsWith('meet'))return meet(remotePeer(id.slice(4)));
    const n=Number(id.match(/\d+$/)?.[0]);
    if(id?.startsWith('cafe'))return coffee.act(id.replace(/\d+$/,''),n);
    if(p.inside===10&&['jump','auto','rescue'].includes(id))return;
    switch(id.replace(/\d+$/,'')){
      case 'album':
        return sheet('Семейный альбом',para('Совместные истории открывают записи для обоих. Сватовство и брак остаются личными решениями.')+KubachiTurns.family.map((f,i)=>
          card(trip.state&&!crew.open()?'pitch-family'+i:trip.state?'crew':'friends',h.album?.[i]!=null?'✓ '+f[7+h.album[i]]:'Вместе',f[0],f[1])).join(''));
      case 'adviceNext':{
        const t=stories[n],a=h.advice;
        if(a?.i!==n||a.id!==trip.state?.team?.id)return close();
        if(n<12&&memory.pending(t.i)?.title===t.title)return act('choice'+(t.i*2+a.choice));
        delete h.advice;
        if(n>=12&&data.family.event===n-12){
          h.rep++;h.nextCommission=(h.nextCommission||0)+35;
          return family.act(a.choice?'sell':'return');
        }
        toast('История уже изменилась.');return close();
      }
      case 'menu':unlockMouse();return ring.show();
      case 'bazaar':return places();
      case 'towerMenu':return places(true);
      case 'close':case 'walk':return close();
      case 'settings':return settings();
      case 'races':return races.page();
      case 'map':return map();
      case 'friends':return social.open();
      case 'company':return friends(n);
      case 'hostStory':return enter(null,'story');
      case 'askLeave':
        if(trip.state?.duel?.stake&&['grid','pause','live'].includes(trip.state.duel.phase))return toast('Сначала заверши заезд со ставкой');
        return sheet('Выйти из компании?',para('Друзья останутся вместе. Вернуться можно через «Друзья».')+list(b('friends','Остаться','main'),b('leave','Выйти')),'leave');
      case 'address':return social.open();
      case 'telegram':return window.open('https://t.me/kubachi_rp_bot?startapp','_blank','noopener');
      case 'resume':return social.act('so:resume');
      case 'host':return enter();
      case 'hostKeys':return enter(null,true);
      case 'accept':return enter(invite);
      case 'share':case 'copy':return social.open(true);
      case 'leave':trip.leave()?.finally(social.refresh);close();return;
      case 'team':return team();
      case 'do':return step(n);
      case 'playChapter':return step(n,undefined,true);
      case 'sign':return step(1,n);
      case 'endjoke':case 'endcover':if(path()===7&&nearGoal(7))return completeStep(7,id.slice(3));return campaign();
      case 'stop':return station(n);
      case 'mark':marker=n;close();return;
      case 'travel':marker=null;return travel(n);
      case 'drive':marker=null;return travel(n,true);
      case 'enter':return enterHouse(n);
      case 'outside':
        if(opened)close();
        if(p.inside===8){hotel.clear();reset();$('notify').hidden=true;p.a=cam.yaw=-PI/2;cam.pitch=.015;live.wake()}
        if(p.inside===10){coffee.leave();reset();p.a=cam.yaw=cafeYaw??spots[1][2]}
        walk.reset();p.inside=0;lastHUD='';trip.send();return;
      case 'roomAction':return p.inside<=2||p.inside===15?home():business();
      case 'ascend':return ascend(1);
      case 'descend':return ascend(-1);
      case 'reverseStair':if(p.climb)p.climb.dir*=-1;return;
      case 'finishClimb':if(p.climb)finishClimb();return;
      case 'panorama':return panorama(2);
      case 'hill':return panorama(n);
      case 'zoomVista':cam.zoom=!cam.zoom;return;
      case 'stopView':cam.survey=cam.hill=false;cam.pitch=.05;return;
      case 'party':return party();
      case 'watch':if(opened)close();cam.show=!cam.show;return;
      case 'prank':return playJoke(n);
      case 'toss':case 'skipJoke':case 'playAlong':case 'keepProp':case 'bounce':return replyToJoke(id);
      case 'tricks':
        if(opened)close();
        if(world.floorFrame?.joke){skipBeat=null;return}
        inviteMenu=false;tricks=!tricks;return;
      case 'inviteDance':
        tricks=false;
        if(!nearCircle(p))travel(16);else if(opened)close();
        if(p.action==='dance')stopAction();
        inviteMenu=!inviteMenu;return;
      case 'inviteGuest':
        if(nearCircle(p)&&cast[n]&&!peers.some(u=>u.duet==='guest'+n))dance('guest'+n);
        return;
      case 'withdraw':if(opened)close();p.offer='';trip.send();return;
      case 'declineDance':return answerDance(false);
      case 'acceptDance':return answerDance(true);
      case 'danceFair':{
        const join=()=>{
          if(!window.KubachiFestivalYard?.onFloor(p)||run||deals.active()||law.rank()||opened||p.action)return;
          reset();walk.reset();p.action='dance';p.a=-1.845;trip.send();
        };
        if(p.action==='dance'){stopAction();trip.send();return}
        if(!world.party)return world.loadWedding().then(join).catch(()=>toast('Не удалось загрузить танец'));
        return join();
      }
      case 'dance':close();return dance();
      case 'auto':{
        const choice=rideChoice();
        if(!choice)return inCar(true);
        const [action,label,pid]=choice;
        return sheet('Выбери место',list(b(pid?'passenger:'+pid:action,label,'main'),b('ownWheel','За руль своей машины')),'chooseRide','Кубачи　/　Поездка');
      }
      case 'ownWheel':close();return inCar(true);
      case 'demoMenu':return demoMenu();
      case 'newChase':if(chaseDemo)scenario();return;
      case 'wantedStart':if(chaseDemo&&n>=1&&n<=5){startStars=n;scenario()}return;
      case 'teslaStart':if(testDrive)startTesla();return;
      case 'teslaRoad':if(testDrive&&testRoads[n]){roadIndex=n;startTesla()}return;
      case 'demoCar':if(testDrive&&!chaseDemo&&cars[n]){demoModel=n;startTesla()}return;
      case 'teslaHelp':
        if(testDrive&&!chaseDemo)sheet('Тест-драйв',
          '<details class="demo-route"><summary>'+testRoads[roadIndex][0]+'</summary>'+
          list(...testRoads.map(([name],i)=>b('teslaRoad'+i,name+(i===roadIndex?' ✓':''))))+'</details>'+
          '<div class="over">Выбери машину</div><div class="fleet">'+cars.map((name,i)=>
            b('demoCar'+i,carImage(i)+'<span>'+name+'</span><b>'+(i===demoModel?'✓':'›')+'</b>','vehicle',i===demoModel)).join('')+'</div>'+
          '<div class="drive-keys">'+para('V меняет камеру, T открывает радио. Пробел — '+(demoModel===11?'взлёт или посадка.':'ручник.'))+'</div>'+
          row(b('close','Продолжить','main')),'tesla','Без сохранений');
        return;
      case 'flight':
        if(p.duelling)return toast('В гонке Tesla остаётся на дороге');
        if(convoy.escort()&& !p.hover)return toast('Прикрытие работает на земле');
        if(fleet.broken()&&!p.hover)return openHood();
        if(motion.toggleFlight()){cam.driver=false;trip.send()}
        else toast('Для взлёта нужно открытое место');
        return;
      case 'exit':return inCar(false);
      case 'rideLink':return rideLink();
      case 'rideFast':case 'rideSmooth':
        if(p.ride)p.rideInstant=id==='rideFast';
        return close();
      case 'passenger':return boardPassenger(requestedDriver);
      case 'sprint':
        sprint=!sprint;
        play.querySelector('[data-go="sprint"]')?.setAttribute('aria-pressed',String(sprintActive()));
        return;
      case 'jump':if(!p.inside&&marsh?.wet(p.x,p.z)&&marsh.water-p.footY>.94)return;if(p.climb||cam.survey||p.drawAt||p.drawStep)return;if(p.action==='dance')stopAction();cam.show=false;if(walk.jump()){if(run&&distance(run.finish)<9)run.jumped=true;if(run?.called&&abs(p.speed)>2.5)run.keyJump=true;trip.send()}return;
      case 'cabinView':driveView.select(true);return;
      case 'face':if(p.ride){KubachiRideCabin.toggle(cam,p,trip.state?.me);lastHUD='';return}
        if(cam.service){cam.service=null;return}cam.show=false;if(p.car>=0)driveView.select();else cam.yaw+=PI;return;
      case 'rescue':return rescue();
      case 'cancel':run=null;close();return;
      case 'campaign':return campaign();
      case 'earnings':return earnings();
      case 'hintStory':return campaign(true);
      case 'unmark':marker=null;return close();
      case 'untrack':return follow('free');
      case 'followStory':return follow('story');
      case 'travelStory':if(path()>=0&&path()<8){track('story');travel(missions.chapters[path()].place)}return;
      case 'signWork':
        if(path()!==4||!nearGoal(4)||crew.locked('story'))return campaign();
        q.signature=n;save();return craft();
      case 'askAmin':
        if(path()!==0||!nearGoal(0))return campaign();
        q.asked=n;if(!trip.state)return completeStep(0);completeStep(0);
        return toast(n?'«Парень в чёрной шерстяной маске побежал под мост».':'«Знаки на воротах под мостом. Он их читал с конца!»',5100);
      case 'cache':
        if(path()!==3||!nearGoal(3))return campaign();
        if(n!==1)return toast(n===0?'Внутри записка «Ищи на ощупь».':'Тут только сахар. Кто-то собирался пить чай.');
        return completeStep(3);
      case 'saveCar':h.saving=n;save();return earnings();
      case 'forgetCar':delete h.saving;save();return earnings();
      case 'runPanel':return runPanel();
      case 'trial':return trialInput(n);
      case 'jobInfo':return jobInfo(n);
      case 'raceInfo':return jobInfo(n,true);
      case 'followForge':return follow('forge');
      case 'followCase':return follow('case'+n);
      case 'travelClue':
        if(!mystery)return close();
        if(!trip.state)track('case'+mystery.i);
        travel(missions.clues[mystery.i][n]);
        if(trip.state)casePage(mystery.i);
        return;
      case 'followBox':return follow('cargo');
      case 'challenge':return tg.share(data.dance);
      case 'craft':return craft();
      case 'geo-tower':return ascend(1);
      case 'jobs':case 'roof-trail':return jobsPage();
      case 'job':return race(n);
      case 'race':return race(n,true);
      case 'cargo':return cargo();
      case 'box':
        if(cargoId()||distance(0)>16)return cargo();
        if(trip.state)trip.send({cargo:n});else{h.cargo=n;h.due=h.day;h.boxMeters=0;save()}
        track('cargo');close();inCar(true);
        if(!trip.state)return film.scene(0,'Ящик абрикосов',[[1,n===1?'К школе до четырёх! И не съешь по дороге.':'К отелю до шести. Только как я теперь детям в глаза посмотрю?','take','box'],[0,'Поехали. Ящик довезу лично.']],{tag:'Задание начато',cta:'За руль'});
        return;
      case 'deliver':case 'handoff':{
        const k=cargoId();if(k<1||k>2||distance(k+3)>20)return cargo();
        if(id==='deliver'&&boxWorth(k,false)===90)return sheet('Позвать курьера?',para('Пробег не набран. Курьер отдаст тебе 90 ✦. Можно вернуться на дорогу и довезти ящик лично.')+row(b('handoff','Взять 90 ✦'),b('close','Ехать дальше','main')));
        if(trip.state)trip.send({cargo:k+2});
        else{
          const before=data.silver,late=h.day!==h.due||h.hour>=(k===1?16:18);
          h.cargo=k+2;delivery(k,late);marker=null;
          return film.scene(k===1?3:4,'Ящик абрикосов',[[0,'Заказ от Расула. Всё на месте?','give','box'],
            [1,late?'Ох, к обеду не успели. Ладно, сварим компот.':k===1?'Дети ждали у окна. Физрук уже бежит за последним абрикосом!':'На десерт успели. Что я слышу про обещание школьникам?',late?'argue':'five']],
            {end:true,detail:'+'+(data.silver-before)+' ✦ · Репутация '+(!late&&k===1?'+3':'−1')});
        }
        marker=null;close();return;
      }
      default:return activity(id,n);
    }
  }
  // Releasing a held accelerator after the finish can synthesize a click
  // on the sheet that replaced it. Require a press on the actual button.
  let duelPress;
  el.addEventListener('pointerdown',e=>{duelPress=e.target.closest('[data-go]')});
  for(const container of [play,el])container.onclick=e=>{
    const a=e.target.closest('[data-go]');
    if(!a||a.disabled)return;
    if(container===el&&opened==='duel'&&e.detail&&a!==duelPress)return;
    if(!e.detail||container!==play||!instantAction(a.dataset.go))act(a.dataset.go);
  };
  const stories=[...memory.editions,...family.events.map(([title,text,a,b])=>({title,text,options:[[a],[b]]}))];
  stories.street=memory.street;
  const crew=KubachiCrew({film,trip,p,h,data,q,html,para,list,row,b,card,badge,sheet,toast,ping,save,friend,
    names,missions,jobs,signs,travel,within,dance,stories,screen:()=>opened,close,stopDance:stopAction,
    beat:()=>circle.show('portrait'),
    engrave(g,side){
      sheet(side?'Правая половина':'Левая половина',para('Веди по золотым точкам. Вторую часть делают друзья.')+
        '<svg class="engrave" viewBox="-120 -120 240 240"></svg><div class="craft-note"></div>','jointCraft');
      cleanup=KubachiEngrave(el,ping,()=>{
        close();const next=trip.state?.team;
        if(next?.id===g.id&&g.turn===next.turn)crew.play('engrave');
      },true,side?1:3);
    },
    leg(g){
      const key=g.kind==='story',i=key?1:Number(g.kind.replace(/^\D+/,'')),foot=g.kind.startsWith('race');
      const n=key?0:g.phase,route=foot?courses[i].route:jobRoutes[i],car=!foot&&!jobs[i].foot;
      travel(route[n],car);
      const finish=route[n+1],[x,z]=spots[finish];
      p.a=cam.yaw=atan2(z-p.z,x-p.x);
      const marks=missions.challenge(i);
      marks.seen=g.order.slice(0,i===1?1:2);
      marks.answer=i===8?[g.order[2]]:marks.seen;
      const task=(foot?courses[i].tasks:jobTasks[i])[n];
      run={i,foot,car,route,tasks:[task],leg:0,finish,elapsed:0,bumps:0,marks,attempt:0,hold:0,misses:0,
        joint:{id:g.id,turn:g.turn,key,n}};
      toast((n?'Второй участок':'Первый участок')+' · '+(cues[task]||'Лови ключ после сигнала'));
    },
    resetLeg(){
      if(run?.joint){run=null;if(opened==='trial')close()}
      if(opened==='jointCraft')close();
    }
  });
  function consult(i){
    const advice=h.advice?.i===i?h.advice:null;
    return (advice?para(KubachiTurns.evidence[i]+'<br>После обсуждения · <b>'+stories[i].options[advice.choice][0]+'</b><br>Первые голоса · '+[0,1].map(v=>stories[i].options[v][0]+' × '+advice.values.filter(a=>a===v).length).join(' / ')):'')+
      (trip.state?crew.offer('council'+i,'Спросить друзей'):'');
  }
  deals=KubachiDeals({T,world,p,cam,film,cars,trip,cloud,h,data,save,friend,el,html,b,phone,toast,close,news,ping,go:act,
    get opened(){return opened},back:f=>tg.back(f),
    canShow:()=>!opened&&!custody.active&&!duel.active()&&!ring.open,
    canFilm:()=>!opened&&!custody.active&&!ring.open&&!p.hit&&!p.ride&&p.car<0&&!p.inside&&!law.rank(),
    blocked:()=>testDrive||run||law.rank()||p.ride||p.hit||p.climb||p.inside||p.hover||p.stolen||p.drawStep||p.drawAt||p.orchardSeat||crew.open()||convoy.open()||custody.active||trip.state?.duel&&trip.state.duel.phase!=='done',
    apply(g){
      const model=g.end.model;
      if(g.repair&&g.key==='service'&&h.own.includes(model)){
        fleet.service(model,true);
        for(const car of [p,p.park])if(car?.car===model&&!car.stolen){car.scars=car.damage=null;car.disabled=false;car.flatMask=0}
      }
      if(g.end.reward&&['service','rescue'].includes(g.key)){
        h.serviceCount=(h.serviceCount||0)+1;
        if(h.garageShop)return 70;
      }
      return 0;
    },
    start([x,z,a],key,i){
      life.pause();news.pause();marker=null;close();p.car=-1;p.stolen=false;
      p.marketDemo=false;
      if(key==='rescue'&&!i||key==='trail'){
        p.car=key==='trail'?[3,7,3,7][i]:7;p.marketDemo=true;p.paint=0;p.kit=p.livery=0;world.orderCar(p.car);EngineSound.preload(p.car);
      }
      place(x,z,a);
    },
    endTow(model){
      if(!p.marketDemo)return;
      p.marketDemo=false;
      if(p.car===model&&!p.stolen&&!p.ride){p.car=-1;place(p.x,p.z,p.a)}
      else if(p.park?.car===model&&!p.park.stolen)park.forget();
    },
    target(x,z,title){spots.deal=[x,z,0];names.deal=title;}
  });
  const outingBlocked=()=>testDrive||!!run||law.rank()||p.ride||p.hit||p.climb||p.inside||p.hover||p.stolen||p.drawStep||p.drawAt||p.orchardSeat||crew.open()||convoy.open()||custody.active||deals.playing()||duel.active();
  function visitClub([x,z,a],model,loanPaint=0){
    close();life.pause();news.pause();marker=null;
    Object.assign(p,{car:model??-1,stolen:false,marketDemo:model!=null,ride:'',loanDamage:null,scars:null,damage:null,patrolRide:false,flatMask:0,kit:0,livery:0,paint:loanPaint});
    if(model!=null){world.orderCar(model);EngineSound.preload(model)}
    place(x,z,a);
  }
  usedMarket=KubachiUsedMarket({p,h,data,trip,cloud,world,cam,cars,price,carImage,phone,b,html,go:act,close,toast,save,ping,blocked:outingBlocked,visit:visitClub,el,back:f=>tg.back(f)});
  fun=KubachiCourtyardGames({T,p,h,cars,b,phone,world,html,go:act,close,trip,toast,ping,blocked:outingBlocked,visit:visitClub,
    clearOffer(){if($('notify').textContent.startsWith('Приглашение у друга')||$('notify').textContent.includes('нажми «Ответить»'))$('notify').hidden=true},
    garage:()=>clans.near(),outward:()=>clans.near()?clans.ground.spawn[2]+PI:null,exchange(u){
      const team=trip.state;
      if(!team||!clans.near())return;
      return clans.ground.arrive(true,[team.me,...team.peers.map(x=>x.pid)].sort().indexOf(team.me),team.peers);
    }});
  clans=KubachiClans({T,world,cam,p,h,data,fleet,save,cloud,tg,trip,b,el,html,cars,carImage,phone,toast,go:act,close,enter,opened:()=>opened,blocked:outingBlocked,visit:visitClub});
  let nextCarWarm=0,nextWeatherLabel=0;
  const meter=world.device.meter;
  cloud.onSync=(ms,ok)=>meter.network(ms,ok);
  let minimized=false;
  addEventListener('kubachi-pause',()=>{minimized=true;unlockMouse();reset()});
  document.addEventListener('visibilitychange',()=>meter.reset());
  addEventListener('kubachi-resume',()=>{meter.reset();minimized=false;last=performance.now();world.device.clear()});
  let last=0,savedAt=0,loaded=false;
  function frame(t){
    if(pauseState&&!live.active&&!trip.state&&!linkedMotion()){
      // A dropped connection must be able to rejoin while the map is open.
      // Keep the local simulation paused and respect live's retry timer.
      if(loaded&&!minimized&&!document.hidden&&cloud.ready)live.tick(t,0);
      last=t;requestAnimationFrame(frame);return;
    }
    const menu=!!opened&&!p.ride&&!convoy.active()&&!(pauseState&&sharedRace())&&!['film','chat','heroes','fitting','circle'].includes(opened);
    const idle=world.device.phone&&!opened&&!p.ride&&!p.action&&!p.lift&&!p.hit&&!p.climb&&!run&&
      !keys.size&&!touches.size&&!driveKeys.size&&!drag&&!touchX&&!touchY&&Math.abs(p.speed)<.05&&
      !cam.shot&&!law.rank()&&!cattle.chase.active&&!duel.active()&&!live.festival.driving;
    if(loaded&&(minimized||document.hidden||!world.device.frame(t,menu,idle,p.hour>=20||p.hour<7))){
      requestAnimationFrame(frame);return;
    }
    if(!loaded||pauseState||menu||!last||t-last<0)meter.reset();
    const dt=clamp((t-last)*.001,0,.077);last=t;peers=rideView(trip.frame(dt),p,dt);hearFriends();
    edgeLook(dt);
    if(p.ride||rideShade)recoveryView(p.ride&&peers.find(q=>q.pid===p.ride));
    if(opened==='friends'&&t>=companyTick){companyTick=t+340;refreshCompany()}
    social.tick(t);if(loaded){live.tick(t,dt);club?.tick(t,dt);for(const u of peers)u.voiceLevel=social.radio?.level?.(u.pid)||0}if(marker==='guest')trackGuest(live.byId(guestTarget));phone.tick(dt);court.tick();kin.tick(peers);
    if(pauseState&&!linkedMotion()){
      requestAnimationFrame(frame);return;
    }
    if(p.theftNotice)receiveTheft();
    sharedStreet.update(peers,dt,live);
    const freeRoad=loaded&&!duel.active()&&!live.festival.driving&&!S.circle;
    const roadTraffic=sharedStreet.traffic(motion.traffic());
    shuttle.tick(dt,freeRoad,peers,roadTraffic,street);
    const pastureTime=(live.active?live.clock():Date.now())*.001;
    p.serviceBus=shuttle.visible?shuttle.bus:null;
    const roadUsers=live.active?peers.concat(live.nearby()):peers;
    visitorCars=roadUsers.filter(q=>law.canIntercept(q)&&dist(q.x,q.z)<(law.rank()?convoy.active()?650:148:55));
    p.cattle=cattle.tick(p,pastureTime,freeRoad,dt,roadUsers,roadTraffic);
    if(opened&&t>=nextWeatherLabel){
      nextWeatherLabel=t+2000;
      const forecast=el.querySelector('[data-moscow],[data-weather]');
      if(forecast){
        const label=world.weather.label(forecast.hasAttribute('data-weather'));
        if(forecast.textContent!==label)forecast.textContent=label;
      }
    }
    // Warm only models approaching the local district. Avoid a pedestrian
    // standing in for the driver while the car mesh is still in transit.
    if(t>=nextCarWarm&&trip.state?.peers?.length){
      nextCarWarm=t+700;
      for(const u of trip.state.peers)if(!u.inside&&hypot(u.x-p.x,u.z-p.z)<150){
        if(u.car>=0)world.orderCar(u.car);
        for(const row of u.district?.rows||[])if(row[4]>=0)world.orderCar(row[4]);
      }
    }
    p.gardener=trip.state?.me;garden.tick();
    if(trip.state&&(nearYard()||atMarket())){
      if(!p.shared)court.inside();
      if(opened==='orchard'&&!arranging&&orchardSeen!==p.shared)teaMenu();
    }
    if(p.drawAt&&drawingRoom!==trip.state?.room){
      p.drawAt=p.wellLid=p.bucketFull=0;p.drawStep=null;
    }
    p.pail=trip.state?p.shared?.pails?.[p.gardener]||0:farm.pails?.solo||0;
    for(const q of peers)q.pail=p.shared?.pails?.[q.pid]||0;
    if(roomPending&&roomPending.token!==trip.state?.room)roomPending=null;
    p.roomSettings=houseSettings();
    if(p.inside===21){
      refreshDecor();
      if(opened==='roomPanel')roomPanel();
    }else if(opened==='roomPanel')close();
    if(!p.inside&&dist(KubachiPlot.x,KubachiPlot.z)<55){
      if(trip.state&&!p.shared)court.inside();
      refreshDecor();
    }
    if(opened==='convoy')convoy.refresh();
    const speaker=!live.festival.driving&&!duel.active()&&!p.horse&&!p.action?nearby:null;
    benches.frame(t,!live.festival.driving&&!p.horse&&!deals.active()&&!duel.active()&&!opened&&!p.inside&&!run&&!p.climb&&!cam.survey&&!law.rank()&&!custody.active&&!p.ride&&!p.action);
    voice.approach(speaker,'v'+speaker,()=>!opened&&!p.inside&&p.car<0&&!run&&!p.ride&&!p.hit&&!law.rank()&&street.some(q=>q.pid==='v'+speaker&&!q.hit&&dist(q.x,q.z)<6));
    if(custody.active){
      detained.hour=sharedStreet.hour(h.hour);
      radio.sync(false,false);
      const nearby=sharedStreet.traffic(motion.traffic());
      EngineSound.scene(detained,nearby,dt,cam.yaw);
      EngineSound.weather(world.weather.state);
      custody.step(dt);
      if(custody.active)world.draw(detained,[...custody.actors(),...nearby,...peers.filter(u=>!u.stale&&!u.inside&&!u.ride&&u.pid!==detained.pid)],dt,trip.clock(),cam);
      requestAnimationFrame(frame);return;
    }
    if(p.inside===8)hotel.tick(t);
    coffee.frame(t,peers,opened);
    if(p.drawAt||peers.some(u=>u.drawAt)){
      const clock=trip.now();
      for(const guest of [p,...peers]){
        if(!guest.drawAt)continue;
        guest.drawTime=clamp((clock-guest.drawAt)/4500,0,1);
        if(guest===p&&guest.drawTime>=1)takeWater()
      }
    }
    if(p.teaAt||peers.some(u=>u.teaAt)){
      const clock=trip.now();
      for(const guest of [p,...peers]){
        if(!guest.teaAt)continue;
        const age=(clock-guest.teaAt)*.001,k=clamp(Math.min(age,2.8-age)/1.05,0,1);
        guest.teaLift=k*k*(3-2*k);
        if(guest===p&&(age>=2.8||age< -1||!servedTea())){p.teaAt=p.teaLift=0;trip.send()}
      }
    }
    if(p.inside&&p.inside!==22&&h.guest!=null){
      const guest=residents[h.guest];
      if(!homeGuest||homeGuest.name!==guest.name||homeGuest.inside!==p.inside)
        homeGuest={pid:'resident',name:guest.name,inside:p.inside,ix:p.inside===21?-.84:1.19,iz:p.inside===21?-4.07:.55,x:p.x,z:p.z,look:guest.look,profile:guest.profile,car:-1,a:PI};
      if(homeGuest.bump&&p.inside===21){
        const b=homeGuest.bump,k=dt*Math.exp(-3.7*b.age);
        KubachiRooms.move(homeGuest,k*b.vx,k*b.vz);if((b.age+=dt)>1.05)delete homeGuest.bump;
      }else if(homeGuest.bump){
        const b=homeGuest.bump,k=dt*Math.exp(-3.7*b.age);
        homeGuest.ix=clamp(homeGuest.ix+k*b.vx,-1.55,1.75);
        homeGuest.iz=clamp(homeGuest.iz+k*b.vz,-1.65,1.65);
        if((b.age+=dt)>1.05)delete homeGuest.bump;
      }
      peers.push(homeGuest);
    }else if(!p.inside){homeGuest=null;delete h.guest}
    if(p.ride&&!world.ready(p.x,p.z))update(0);
    if(!duel.active()&&!live.festival.driving&&(p.climb||cam.survey||opened||p.ride&&!world.ready(p.x,p.z)))street=village(0);
    const needsYard=!p.inside&&dist(-6,-1)<19&&!world.party;
    const loading=!world.ready(p.x,p.z)||needsYard;
    const cover=$('arrival');
    if(loading&&!opened){
      if(cover.hidden){
        cover.hidden=false;cover.dataset.since=t;
        cover.querySelector('h2').textContent=needsYard?'Свадьба на базаре':names[closest()];
      }
      const bar=cover.querySelector('progress'),percent=needsYard?world.progress:0;
      if(percent)bar.value=percent;else bar.removeAttribute('value');
      cover.querySelector('p').textContent=percent?'Собираются гости · '+percent+'%':'Загружаем квартал…';
      cover.querySelector('button').hidden=t-Number(cover.dataset.since)<5000;
    }else cover.hidden=true;
    // One player's menu must not put everyone else's patrol on hold.
    const oldSweep=p.sweepFrom;
    if(p.ride&&needsYard&&world.ready(p.x,p.z))update(0);
    if((!opened||opened==='chat'||p.ride||convoy.active()||pauseState&&sharedRace())&&!loading){
      if(checkParking&&!p.inside&&p.car>=0){
        checkParking=false;
        if(!world.pass(p,p.x,p.z))rescue(true);
      }
      const simStart=performance.now();update(dt);meter.simulate(performance.now()-simStart);
      cattle.chase.update(p,pastureTime,dt,cam.yaw,freeRoad&&!custody.active,herdResult,herdImpact,street,pedestrians.herdHit);
      // Preserve a short tap between two frames exactly once.
      if(taps.size)taps.clear();
      for(const g of grips.values())g.fresh=null;
      if(recovery)rescuers=recovery.step(dt);
      if(custody.active){requestAnimationFrame(frame);return}
      d.seconds+=dt;h.hour+=dt/135;
      if(h.hour>=24)morning();
      if(t-savedAt>35000){savedAt=t;save()}
    }
    cattle.draw(p,pastureTime,cam.yaw,dt);
    if(!p.ride){
      park.refresh();
      if(h.nightPick&&!p.duelling){
        trophyLook(p);trophyLook(p.park);
      }
    }
    p.hour=['festival','power'].includes(deals.key())?21:live.festival.driving?p.nightRound?22:13:duel.active()&&(p.nightRound||trip.state.duel.mode==='Shadow')?22:sharedStreet.hour(p.ride?remotePeer(p.ride)?.hour??h.hour:h.hour);if(p.inside||p.ride||p.car>=0||duel.active())p.horse=0;
    days?.tick(dt);hearYard();if(!duel.active()&&!p.incident.active())socialDance(t);
    const preview=opened==='heroes'||opened==='fitting'||!!S.circle;
    radio.sync(!preview&&(p.car>=0||!!p.ride),!opened&&!ring.open&&!duel.active(),
      p.ride,p.ride?trip.state?.peers.find(q=>q.pid===p.ride):null,
      p.car>=0&&!!trip.state&&peers.some(q=>!q.stale&&q.ride===trip.state.me),
      p.car<0?'':p.stolen?'street:'+thefts:p.hiredCab?'taxi':p.marketDemo||!h.own.includes(p.car)?'loan:'+p.car:'own:'+p.car);
    if(preview)EngineSound.scene({inside:1,car:-1},[],dt);
    if(opened==='heroes')gallery.show(KubachiHeroes[selectedHero].look,fullFigure,turn,dt,selectedHero,voice.acting?.read('cast'));
    else if(opened==='fitting')gallery.show(previewIndex,fullFigure,turn,dt);
    else if(S.circle)S.circle.frame(dt);
    else{
      const addition=loaded?deals.tick(dt,peers):[];
      const g=activeGoal();
      p.navigationGoal=duel.active()||!guided&&!run&&marker==null&&['campaign','team'].includes(g?.page)?null:spots[targetOf(g)];
      const clock=trip.clock(),pulse=music.beat();
      if(opened==='film')film.frame(t,dt);
      const presentPeers=peers.filter(u=>!u.busSeat&&(!u.stale||u.pid===p.ride));
      const visitors=live.active?live.festival.render(live.nearby()):[];
      const visiblePeers=pedestrians.friends(p,presentPeers.concat(visitors),oldSweep===p.sweepFrom?0:dt);
      if(club){
        club.outfit(p);
        for(const v of visiblePeers)club.outfit(v);
      }
      const actors=live.festival.driving?[]:duel.active()?presentPeers.filter(u=>trip.state.duel.members.includes(u.pid)).concat(street):sharedStreet.actors(visiblePeers).concat(street,benches.people());
      dealCars=addition.filter(u=>u.peer&&u.car>=0);
      // Public contacts use the movement solver without joining personal tasks.
      if(shuttle.visible||shuttle.aboard())actors.push(shuttle.bus);
      if(live.festival.driving)actors.push(...visitors);
      actors.push(...addition,...rescuers,...(club?.actors()||[]));
      if(loaded)actors.push(...clans.tick(dt,peers),...(deals.active()?[]:usedMarket.tick(dt)));
      displayCars(actors);
      driveView.tick(t);
      if(loaded)EngineSound.scene(p,actors,dt,cam.rear?p.a+PI:cam.yaw,weddingLevel,cam.driver);
      const afterPlay=loaded?fun.frame(actors):null;
      if(p.lineWalkers)actors.push(...p.lineWalkers);
      days?.beforeDraw(actors);
      motion.presentCars(actors,dt);
      const drawStart=performance.now();
      world.draw(p,actors,dt,clock,cam,music.choreography(clock,pulse),pulse);
      meter.scene(performance.now()-drawStart,live.count||0,actors,world.tileCount,world.pendingTiles);
      days?.afterDraw();
      EngineSound.weather(world.weather.state);
      afterPlay?.();
      phone.capture();
      if(!opened){if(live.festival.driving)live.festival.hud();else if(duel.active())duel.hud(peers);else {hud(g,visiblePeers);deals.hud(play)}}
      if(!opened){viewControls(p.car>=0&&!p.ride&&!custody.active,t);caps.sync()}
    }
    if(loaded&&!menu&&!pauseState)meter.end(t);
    // Keep streaming the starting district until the first playable frame.
    // Then suspend the simulation and GPU while the viewer finishes the intro.
    if(!loaded&&(!loading||opened)){
      KubachiIntro.ready(()=>{
        loaded=true;last=performance.now();
        if(pendingMap&&!document.hidden){pendingMap=false;map()}
        requestAnimationFrame(frame);
      });
      return;
    }
    requestAnimationFrame(frame);
  }
  EngineSound.setMuted(!!h.quiet);hearYard();
  $('arrival').querySelector('button').onclick=chaseDemo?scenario:testDrive?startTesla:()=>travel(0);
  const testRoads=[
    ['Прямая с видом на село',59.596,-17.549,-2.5823],
    ['К башне',24.8,29.85,.5435],
    ['Дорога над обрывом',233.526,106.167,-.7978],
    ['Подъём на холм',425.614,-259.49,-.0106],
    ['Поворот у ворот',-395.1345,83.0073,-1.924]
  ];
  let roadIndex=tg.param==='gate'?testRoads.length-1:0;
  function startTesla(){
    close();marker=null;
    h.auto=p.car=demoModel;h.own=[demoModel];
    p.stolen=p.patrolRide=false;p.park=null;p.paint=0;
    EngineSound.preload(demoModel);
    world.orderCar(h.auto);
    const [,x,z,a]=testRoads[roadIndex];
    place(x,z,a);
  }
  const social=KubachiTogether({cloud,tg,trip,p,el,html,b,icon,sheet,toast,opened:()=>opened,show:friends,place,close,
    nearby:()=>live.connected?live.nearby().slice(0,3):[],
    findFriend:code=>live.connected&&live.people.find(u=>u.friendCode===code&&!u.away),
    names,go:act,scene:()=>duel.active()?'race':deals.playing()||crew.open()?'deal':convoy.active()?'chase':
      p.car>=0||p.ride?'ride':p.inside===10?'cafe':p.inside===21?'home':p.court?'yard':
      nearCircle(p)?'wedding':distance(2)<25?'tower':distance(0)<30?'bazaar':'village',
    arrival(r,seat){
      if(duel.active())return;
      if(r.deal?.status==='invite')return deals.act('deal');
      if(r.duel?.phase==='invite')return duel.panel();
      if(crew.open())return crew.page();
      if(r.chase?.phase==='invite')return convoy.panel();
      const friend=r.peers.find(u=>u.pid===seat);
      if(r.village&&friend&&!friend.inside&&dist(friend.x,friend.z)<12){
        close();
        toast(nearCar(friend.pid)?'Вы вместе · можно садиться в машину':'Вы рядом');
        return;
      }
      if(friend?.court)return court.open();
      if(friend&&peerReady(friend)&&p.car<0&&!p.ride&&!p.wanted&&!p.carriedHandle)return meet(friend,true);
      friends();toast('Вы вместе · выбери, где встретиться');
    }});
  const live=KubachiLiveWorld({ui:{world,T,h,cam,meetGuest,carPhoto,rideButton,friendTabs,styling,raceDesk,drive:motion,road:duel.publicRoad,travel,play,hold,round,
      clearHUD(){lastHUD='';checkParking=false;play.className='';play.innerHTML='';$('tags').replaceChildren();dismiss();reset()},
      clearTraffic(){for(const c of motion.traffic().slice())motion.remove(c);street=[]},
      // Sending an invitation does not move anyone. Only the passenger
      // can choose to leave, through the usual door and speed checks.
      exitForRace(){leavePassenger();return !p.ride},
      canMove:(inviting=false)=>!p.stolen&&!law.rank()&&(!p.ride||inviting&&p.rideConfirmed&&p.ride!=='@bus')&&!p.climb&&!p.hover&&!p.hit&&!p.drawStep&&!duel.active()&&!deals.playing()&&!run&&!cam.survey&&(!trip.state||trip.state.village&&!p.court&&!crew.open()&&!convoy.open()&&(inviting||!trip.state.peers.some(v=>v.ride===trip.state.me))),
      drag:looking,playHorn},cloud,trip,p,social,el,b,html,icon,sheet,toast,opened:()=>opened,close,go:act,spots,names,cars,place,tg,
    blocked:()=>testDrive||!!(duel.active()||run||custody.active||p.court||S.circle)});
  const hotel=KubachiHotel.service({p,cam,b,sheet,list,toast,trip,live,close,reset,walk});
  function herdImpact(event){
    const {kind,power,nx,nz,at}=event;
    if(kind==='horn'){
      vehicleHit('car',power,nx,nz,at);
      window.EngineSound?.rub?.({side:nz||at*2-1,speed:2.5,slide:power*.47,scrape:true});
      p.scars=fleet.scars();p.damage=fleet.damage();
      p.speed-=nx*power*.062;
      p.sway=(p.sway||0)-nz*power*.09;
      p.bank=-nz*power*.011;
      p.pitchRate=(p.pitchRate||0)+nx*power*.1;
    }else{
      pedestrians.herdHit(p,event);
      window.EngineSound?.impact?.('person',power);
      ping();
    }
    if(trip.state)trip.send();
    live.wake();
  }
  function herdResult(result,elapsed){
    live.wake();
    // While the chase is live its single HUD readout owns every prompt.
    // Only the result needs a toast, once that readout has gone away.
    if(result==='down')toast('Стадо сбило тебя с ног и уходит',2600);
    if(result==='caught')toast('Стадо окружило машину · уйти не удалось',3300);
    if(result==='left')toast('Погоня прервана',1700);
    if(result==='escaped'){
      const key=p.car<0?'herdFootBest':'herdBest';
      const tenths=Math.round(elapsed*10),record=!h[key]||tenths<h[key];
      if(record){h[key]=tenths;save()}
      toast('Оторвался от стада · '+(tenths/10).toFixed(1).replace('.',',')+' с'+(record?' · личный рекорд':''),3400);
    }
  }
  const cattle=KubachiCattle.build(T,world);
  const horses=window.KubachiHorses.game({p,world,cam,toast,trip,close});
  const days=window.KubachiVillageDays({p,world,T,h,data,cloud,live,trip,toast,save,b,row,list,para,html,sheet,close,opened:()=>opened,travel,act,spots,cars,price,cam,icon,choose,place,resetDance:stopAction,beat:music.beat,
    dismissToast(){clearTimeout(timer);$('notify').hidden=true},
    carsNear:()=>motion.traffic().concat(peers,live.people,street),
    mark(i){if(i!=null||marker===0||marker===5||marker===1||marker===9||marker===10||marker===11)marker=i;lastHUD=''},
    allowed:()=>!outingBlocked()&&!live.festival.driving&&!club?.racing()&&!p.ride&&!p.inside&&!p.horse&&!p.carriedHandle&&!p.orchardSeat&&!run&&!law.rank()});
  const shuttle=KubachiShuttle({world,p,live,motion,pedestrians,law,trip,toast,sheet,para,b,close,doorSpot,
    free:()=>!p.ride&&p.car<0&&!run&&!p.inside&&!law.rank()&&!p.orchardSeat&&!p.carriedHandle&&!cam.survey&&!custody.active&&!deals.active()&&!convoy.open(),
    board:bus=>boardPassenger(null,bus),steal:bus=>steal(false,bus),
    drop:q=>{place(q.x,q.z,q.a,q.y??q.surface,true);live.wake()}
  });
  club=window.KubachiVillageClub?.({p,data,live,voice,ptt:social.radio,world,T,cloud,trip,go:act,close,opened:()=>opened,sheet,toast,b,html,icon,names,cars,spots,radio,law,cam,
    lineTraffic:()=>sharedStreet.traffic(motion.traffic()).concat(peers,live.people,street,shuttle.visible?[shuttle.bus]:[],club?.actors()||[]),
    atCar,onFootAtCar,seatFree,
    boardTaxi(pid){if(!nearCar(pid))return false;boardPassenger(pid);return !!p.ride},
    personal:()=>h.auto,nearPark:park.nearby,
    takeCar(){close();inCar(true);live.wake()},
    returnCab(){
      if(p.park?.hiredCab&&!p.park.salvage)park.forget();
      if(p.hiredCab&&p.marketDemo&&p.car===1){
        if(!p.ride)inCar(false);
        if(p.park?.hiredCab)park.forget();
        if(p.hiredCab){p.marketDemo=false;p.car=-1;place(p.x,p.z,p.a)}
        p.clubCar=false;
      }
      p.hiredCab=false;live.wake();lastHUD='';
    },
    isMarked:(x,z)=>marker!=null&&spots[marker]?.[0]===x&&spots[marker]?.[1]===z,
    workBlocked:()=>!!(run||deals.playing()||duel.active()||cam.survey||p.climb||p.drawStep||p.drawAt||p.horse||law.rank()||convoy.active()),
    allowed:()=>!outingBlocked()&&!live.festival.driving&&!club?.racing(),travel,place,home:enterFamily,visit:visitClub,meet,muted:()=>h.quiet,
    address(i){if(p.car>=0)inCar(false);if(p.car<0)kin.reside(i)},
    say(cue){
      const match=/^([a-z]+)(\d*)$/.exec(cue),text=match&&KubachiTown.radio[match[1]]?.[+match[2]];
      if(text)report('Инспектор · '+text,3890,cue);
    },
    install(r){
      const k='kb.repair.'+r.seat;
      try{if(sessionStorage.getItem(k)===r.ref)return}catch{}
      if(r.kind==='repair'){fleet.service(p.car,true);p.scars=p.damage=null;p.flatMask=0;p.disabled=false;save();live.wake()}
      else{
        const parts=r.kind==='sport'?{rim:3,alloy:2,sill:2,wing:1}:{seat:2,fascia:2,wheel:2,seam:3,quilt:1};
        for(const [part,value] of Object.entries(parts))p.kit=KubachiTrim.put(p.kit,part,value);
        (h.kits??={})[p.car]=p.kit;save();live.wake();
      }
      try{sessionStorage.setItem(k,r.ref)}catch{}
    },
    hide:()=>law.distract(),fix(){if(!p.marketDemo&&!p.stolen)fleet.service(p.car,true);else {p.scars=null;p.flatMask=0;p.disabled=false}},
    lend(){inCar(false);if(!p.stolen)park.forget()},
    release(){p.marketDemo=false;p.car=-1;place(p.x,p.z,p.a)},
    mark(x,z,title){spots.club=[x,z,0];names.club=title;marker='club';lastHUD='';if(opened==='villageClub')close()},
    moveMark(x,z,title){
      if(marker==='club'&&names.club===title&&hypot(x-spots.club[0],z-spots.club[1])>2){
        spots.club=[x,z,0];lastHUD='';
      }
    },
    unmark(){if(marker==='club'){marker=null;lastHUD=''}}
  });
  function startGame(){
  play.hidden=false;
  social.start();live.start(anonymousVisit);
  if(/^pal_[\w-]{24}$/.test(tg.param)&&cloud.ready)return social.profilePage(tg.param.slice(4));
  if(chaseDemo)return scenario();
  if(testDrive)return startTesla();
  if(invite)sheet(yardInvite?'Вас зовут в общий двор':'Вас зовут в Кубачи',para('После входа вы увидите имена друг друга из Telegram и имена героев, сможете играть вместе и предложить дружбу.')+row(b('accept','Присоединиться','main'),b('close','Позже')));
  else if(tg.param==='clans'||/^clan_[\w-]{24}$/.test(tg.param))clans.open(tg.param==='clans'?'':tg.param.slice(5));
  else if(tg.param==='deals')deals.act('deal');
  else if(tg.param==='races')races.page();
  else if(tg.param==='tracks')tracks.library();
  else if(tg.param==='cup'||tg.param==='mayak')friends(1);
  else if(tg.param==='neighbours'){
    // Start on the school lawn beside the first conversation, outside
    // the entrance's action radius. Use the player's usual save and clock.
    p.car=-1;place(-179.79,9.36,-1.235);
  }
  else if(tg.chapter==='yard'||tg.goal)travel(16);
  else if(tg.chapter==='tower')travel(2);
  else if(tg.chapter==='next')campaign();
  else if(tg.openMap)pendingMap=true;
  else if(tg.param==='friends')social.open();
  else if(tg.param==='live')live.list();
  }
  // A direct wedding, map or friend link should still open its destination.
  if(h.hero==null&&!tg.param&&!invite){
    // The hero gallery does not render the square, so prefetch its crowd explicitly.
    world.loadWedding().catch(()=>{});
    startChooser(true);
  }
  else startGame();
  addEventListener('visibilitychange',()=>{
    reset();hearYard();world.device.clear();last=performance.now();
    if(loaded&&pendingMap&&!document.hidden){pendingMap=false;map()}
    if(document.hidden){save();cloud.flush()}
    else music.unlock();
  });
  requestAnimationFrame(frame);
})().catch(e=>{
  console.error(e);
  KubachiIntro.fail();
});
