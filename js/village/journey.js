// Telegram Mini App. One character, camera and network session across the whole village.
(async()=>{
  const $=id=>document.getElementById(id),el=$('day'),play=$('play'),canvas=$('land');
  const cloud=KubachiCloud,tg=KubachiTG,T=THREE,{sin,cos,abs,hypot,PI,atan2}=Math;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),diff=(a,b)=>atan2(sin(a-b),cos(a-b));
  const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  let timer;
  function toast(s,ms=3400){
    clearTimeout(timer);$('notify').textContent=s;$('notify').hidden=false;
    timer=setTimeout(()=>$('notify').hidden=true,ms);
  }
  const key='kubachi.first-day.v1';
  const [world,remote]=await Promise.all([KubachiHighland(canvas),cloud.boot]);
  let local;
  if(!cloud.active)try{local=JSON.parse(localStorage.getItem(key))}catch{}
  const data=Object.assign({silver:0,bought:[],wins:[],dance:0,records:[],splits:[],days:0},remote||local);
  const farm=data.farm||={},d=data.town||={};
  d.trust||=[0,0,0];d.level||=[0,0,0];d.seconds||=0;farm.veg||=0;
  const h=data.highland||={day:1,hour:9.5,rep:0,look:0,auto:0,own:[0],tune:{},paint:{},wear:{},business:[],metal:0,orders:0,skill:0};
  const save=()=>{if(cloud.active){cloud.queue(data);return}try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('На устройстве нет места для сохранения')}};
  const ping=()=>tg.pulse(),credit=(sum,text)=>{data.silver+=sum;save();ping();toast(text+(sum?' · +'+sum+' ✦':''))};
  const memory=KubachiMemory(data),friend=(i,n,s)=>memory.remember(i,n,s);
  const story=KubachiStory(data,friend,save),q=story.q;
  const names=['Базарная площадь','Мархарай','Акайла-кала','Семейный дом','Школа','Отель «Кубачи»','Комбинат','Верхняя мечеть','Джума','Смотровая','Родник','Мастерская','Лавка','Свадьба на базаре','Соседи','Подъём к башне','В кругу','Каменный мост','Вид на старое село','Вид на мечеть'];
  const spots=world.atlas.spots.map(a=>[a[0],a[1],a[3]*PI/180]);
  spots[1]=KubachiCafe.approach;
  spots[3]=KubachiPlot.points.home;
  spots[7][2]=-.335;spots[8][2]=-1.044;
  spots[5][2]=1.67;spots[4][2]=2.19;spots[2]=[101.25,92.3,1.25];spots[0]=[-8.72,13.44,2.13];
  // Start on the shoulder with a clear run past the corner on the tower road.
  spots.push([54.73,44.56,-2.58],[-8.1,.25,2.65-PI],[-12.32,20.42,2],[-500,850,-.76],[-571,-293,-1.124]);
  spots[13]=[-10.3,7.81,-64*PI/180];
  const cars=['ВАЗ-2107','ВАЗ-2114','Приора','Нива','Toyota Camry','Land Cruiser','Lexus RX','УАЗ','Газель','Mercedes W124','Alfa Romeo Giulia','Tesla Roadster'];
  const price=[0,2400,3800,3600,8400,12600,13900,2900,5200,6700,68000,250000];
  const customName=value=>{
    if(typeof value!=='string')return '';
    const name=value.trim().replace(/\s+/g,' ').normalize('NFC');
    return name.length<=24&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’‑-]*$/u.test(name)?name:'';
  };
  const p={hero:h.hero||0,heroName:h.hero?customName(h.heroNames?.[h.hero]):'',x:spots[0][0],z:spots[0][1],a:spots[0][2],speed:0,car:-1,look:h.look,action:'',ride:'',paint:0,inside:0};
  p.farm=farm;
  const cam={yaw:p.a,pitch:.015};
  const dist=(x,z)=>hypot(p.x-x,p.z-z),distance=i=>dist(...spots[i]);
  const closest=()=>spots.reduce((best,a,i)=>distance(i)<distance(best)?i:best,0);
  const S={},ctx={S,T,scenery:world.scenery,studio:world.studio,renderer:world.renderer,hero:world.person(p.look,0,p.hero),V:{}};
  let opened='',cleanup,marker=null,run,partner,peers=[],touchX=0,touchY=0,drag,keys=new Set(),driveKeys=new Set(),lastHUD='',lastMove=0;
  let sprint=false;
  const icons={
    sprint:'M17 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 0 1 17 4ZM4.8 10l3.3-3 4.6.8 3.5 4.2 4.2-.9M12.7 7.8l-3.3 5.1 5 2.5.9 5.8M8.1 15.4l-1.7 2.9-4.5-.5',
    garage:'M2 20V7l10-5 10 5v13M5.5 18v-4l1.4-1.2 1.4-3.6h7.4l1.4 3.6 1.4 1.2v4zM7 12.8h10M8.3 15.5H9m6 0h.7M7 18v2m10-2v2',
    people:'M9 12a4 4 0 1 0-.01 0M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M16 4a4 4 0 0 1 0 8m2 3q4 1 4 6',
    house:'M2 11L12 3l10 8M5 9v12h5v-7h4v7h5V9',
    map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
    book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
    auto:'M4 11l2-6h12l2 6M4 11h16l2 3v5H2v-5zM6 15h2m8 0h2M5 19v2m14-2v2',
    up:'M4 16l8-8 8 8',down:'M4 8l8 8 8-8',left:'M11 4l-8 8 8 8M3 12h18',right:'M13 4l8 8-8 8M21 12H3',
    jump:'M12 20V4M4 12l8-8 8 8',look:'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
  };
  const icon=(k,size=22)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
  const b=(id,label,cls='',off=false)=>'<button data-go="'+id+'" class="'+cls+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const row=(...a)=>'<div class="row">'+a.join('')+'</div>',list=(...a)=>'<div class="list">'+a.join('')+'</div>';
  const wallet=()=>'<b>'+data.silver+' ✦</b>',para=x=>'<p>'+x+'</p>';
  function reset(){EngineSound.stop();keys.clear();driveKeys.clear();touchX=touchY=0;drag=null;p.speed=p.turn=0;if($('stick'))$('stick').firstChild.style.transform=''}
  function close(){
    tricks=inviteMenu=false;cleanup?.();cleanup=null;S.circle?.cleanup();opened='';el.innerHTML='';el.hidden=true;play.hidden=false;
    $('tags').hidden=false;reset();lastHUD='';tg.back(null);
  }
  function panel(id,content){
    close();opened=id;el.hidden=false;play.hidden=true;$('tags').hidden=true;
    el.dataset.mode=id==='circle'?id:'sheet';el.innerHTML=content;tg.back(close);
  }
  function sheet(title,content,id='sheet',over='Кубачи  /  '+wallet()){
    panel(id,'<section class="sheet"><div class="bar"><span class="over">'+over+'</span>'+b('close','×')+'</div>'+(title?'<h2>'+title+'</h2>':'')+content+'</section>');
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
  const engine={driving:true,onGround:true};
  const motion=KubachiDriveMotion(world,p,(kind,severity)=>{
    window.EngineSound?.impact?.(kind,severity);
    h.wear[p.car]=Math.min(100,(h.wear[p.car]||0)+Math.max(1,Math.round(severity*.42)));
    if(run)run.bumps++;
    ping();
  });
  const music=ctx.yardMusic=KubachiYardMusic(()=>trip.songTime());
  function hearYard(){
    const chapter=S.circle;
    // Two speaker stacks either side of the keyboard, in listener space.
    const speakers=[-2.305,2.305].map(u=>{
      const x=-6+.898794*u+.438371*5.21-p.x,z=-1+.438371*u-.898794*5.21-p.z;
      const d=hypot(x,z,1.2,Math.max(0,(p.footY??p.airY??0)-2));
      return {d,pan:(z*cos(cam.yaw)-x*sin(cam.yaw))/d};
    });
    music.update(chapter?.song?0:Math.min(...speakers.map(s=>s.d)),!!h.quiet,!!(p.inside||chapter&&!chapter.song||document.hidden),chapter?.song?null:speakers);
  }
  let checkParking=false;
  function place(x,z,a,surface){
    p.climb=null;cam.survey=cam.zoom=cam.hill=false;
    checkParking=p.car>=0;
    motion.reset();walk.reset(surface);cam.walkY=null;
    if(p.inside===10)coffee.leave();
    stopAction();reset();p.inside=0;p.ride='';p.x=clamp(x,-2199,1399);p.z=clamp(z,-2199,1199);p.a=cam.yaw=a;cam.pitch=.015;cam.driver=false;cam.show=dist(-6,-1)<4.25;
    world.request(p.x,p.z);trip.send();lastHUD='';
  }
  function travel(i,driving=false){
    marker=null;
    if(run){run=null;toast('Заезд прерван')}
    close();p.car=driving&&i!==16?h.auto:-1;p.paint=h.paint[h.auto]||0;
    place(...(driving&&i===1?KubachiCafe.parking:driving&&i===3?KubachiPlot.points.parking:driving&&i===0?[-18.8,7.58,.454]:spots[i]));
    if(i>=18)panorama(i);
    if(i===16&&trip.state){
      const slot=trip.state.mine?0:1+[trip.state.me,...trip.state.peers.filter(u=>!u.host).map(u=>u.pid)].sort().indexOf(trip.state.me);
      const a=2.65-PI+[0,PI,PI/2,-PI/2][slot];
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
    place(q.x,q.z,q.a,3.04);panorama(2);
  }
  function inCar(on){
    if(p.hit||p.climb||keep.roof(p)||cam.survey)return;
    if(p.hover){toast('Сначала посади машину на дорогу');return}
    motion.reset();walk.reset();
    cam.driver=false;
    if(distance(16)<5||p.inside){travel(13);return}
    stopAction();reset();p.ride='';
    p.car=on?h.auto:-1;p.paint=h.paint[h.auto]||0;
    checkParking=on;
    if(on){
      if(distance(3)<17)place(...KubachiPlot.points.parking);
      world.orderCar(p.car);EngineSound.setKind([2,4,5,6].includes(p.car)?'cabrio':'sedan');EngineSound.preload(EngineSound.kind);
      if(distance(0)<7)place(-18.8,7.58,.454);
      cam.yaw=p.a;
    }
    trip.send();lastHUD='';
  }
  const trip=KubachiTrip(cloud,p,changed,toast);
  const phases=['Забрать узелок','Знак под мостом','Ключ хранительницы','Тайник у башни','Брошь для невесты','Вызов пальтара','Парная лезгинка','Вручить брошь','Свадьба удалась'];
  const stages=[0,17,2,2,0,16,16,16,16];
  const path=()=>trip.state?.stage??story.steps().findIndex(a=>!a[2]);
  function changed(r,prev){
    lastHUD='';
    if(!r){stopAction();p.look=h.look;return}
    if(p.ride&&!r.peers.some(u=>u.pid===p.ride)){p.ride='';p.lift=0}
    const step=r.stage;
    if(step>=1&&!q.order)story.action('order');
    if(step>=2&&!q.found)story.action('find',q.signs.join(''));
    if(step>=3&&!data.records[1]){data.records[1]=h.keyTime||25;data.silver+=125}
    if(step>=4&&!q.clasp)story.action('clasp');
    if(step>=5&&!data.pattern){data.pattern=true;data.silver+=140+(q.blank?110:0);q.blank=false}
    if(step>=6&&!q.prank)story.action('prank',2);
    if(step>=7&&!q.danced)story.action('dance',6);
    if(step===8&&!q.end)story.action('end',r.ending);
    if(r.cargo>=3&&h.lastCargo!==r.room){h.lastCargo=r.room;delivery(r.cargo-2,false)}
    save();
    if(prev&&prev.stage!==step){
      if(opened==='team'||opened==='craft')close();
      toast('Вместе · '+step+' / 8 · '+phases[step]);
    }
    if(prev&&prev.cargo!==r.cargo&&r.cargo>0&&r.cargo<3){marker=r.cargo+3;toast('Доставьте абрикосы · '+names[marker])}
    if(opened==='friends'&&prev)friends();
    if(!prev&&$('notify').textContent.includes('Вернуться к друзьям'))$('notify').hidden=true;
  }
  const residents=['Расул','Ахмед','Камиль','Мадина','Рамазан','Айшат','Шамиль','Патимат','Мурад'].map((name,i)=>{
    const key=i<3?'square'+i:'dancer'+(i-3);
    return {key,name,i,p:memory.bind(key,i),look:[2,4,5,1,2,0,4,3,2][i],profile:[2,3,1,5,4,2,1,4,5][i]};
  });
  const coffee=KubachiCoffee.game({p,h,data,trip,residents,b,html,row,list,para,sheet,close,toast,save,friend,ping,cam});
  const cast=[4,3,6,5,2,7].map(i=>residents[i]);
  p.floor=KubachiWeddingFloor(cast);
  const family=KubachiFamily({data,town:{memory,visits:{all:residents}},btn:b,row,panel:(id,body)=>sheet('',body,id),wallet,save,ping,craft,
    dance:r=>{partner=r;travel(16);circle.show('yard')},walk:close,toast});
  const circle=KubachiCircle({ctx,people:{neighbor:i=>{const r=residents[i%residents.length],a=world.person(r.look,r.profile);return {root:a.root,anim:a.rig.anim,dispose:a.dispose}}},story,data,el,save,ping,panel,
    award:(type,n)=>{if(type==='dance'&&partner){family.complete(n);partner=null}},town:{earn(){}},tg,goBack:close});
  ctx.onChapter=id=>{
    const index=({yard:16,guests:16,final:16,portrait:16,road:15,tower:2,arch:17})[id]??0;
    p.car=-1;place(...spots[index]);
  };
  ctx.onBeat=(dance,win)=>{
    if(!dance&&win&&trip.state?.stage===5)trip.send({stage:6});
  };
  function craft(order=false,metal=false){
    sheet(metal?'Серьги':order?'Семейный заказ':'Брошь для невесты',para('Веди пальцем по золотым точкам. Замкни лепесток.')+
      '<svg class="engrave" viewBox="-120 -120 240 240"></svg><div class="craft-note"></div>','craft');
    cleanup=KubachiEngrave(el,ping,bonus=>{
      close();
      if(metal){h.metal--;h.orders++;h.skill++;save();toast('Готово. Заказ можно продать на площади.');return}
      if(trip.state?.stage===4&&!order){trip.send({stage:5});return}
      const extra=order?family.order():!data.pattern&&q.blank?110:0;
      data.pattern=true;q.blank=false;credit(140+bonus+extra+(memory.friend(1)?45:0),'Узор готов');
    });
  }
  function friends(){
    if(!cloud.ready)return sheet('Вместе в Кубачи',para(cloud.active?'Не удалось подтвердить вход. Открой игру заново из Telegram.':'Открой мини-приложение со своего аккаунта. Тогда можно пригласить друзей и сохранять игру на сервере.')+
      b('telegram','Открыть в Telegram','main'),'friends');
    const r=trip.state;
    if(!r)return sheet('Вместе в Кубачи',para('До четырёх человек по одной ссылке. Бегайте по селу, садитесь в одну машину и проходите историю вместе. Друзья увидят твоё имя из Telegram, имя героя и место в игре.')+
      list(trip.remembered()?b('resume','Вернуться к друзьям','main'):'',b('host','Собрать друзей','main'),b('address','Знакомые в Telegram')),'friends');
    sheet('Наша компания · '+(r.peers.length+1)+'/4',para('Общий маршрут · '+phases[r.stage]+' · '+r.stage+' / 8')+
      (r.mine?row(b('share','Пригласить','main'),b('copy','Скопировать ссылку')):'')+
      (!r.peers.length?para('Ждём друзей. Ссылка действует два часа. Можешь свободно гулять по селу.'):'')+
      list(...r.peers.map(u=>b('meet'+u.pid,html(u.name)+(u.heroName?' ('+html(u.heroName)+')':'')+' · '+(u.inside===10?'Мархарай'+(u.cafe?.table?' · столик '+u.cafe.table:''):u.action==='dance'?'танцует':u.car>=0?cars[u.car]:u.ride?'пассажир':'пешком')+'<b>К другу ›</b>')),
        b('team','Общее задание'),b('leave',r.mine?'Закончить для всех':'Выйти из компании')),'friends');
  }
  async function enter(invite){
    if(!cloud.ready)return friends();
    sheet('Соединяемся…',para('Ищем друзей в Кубачи.'));
    try{
      const r=await trip.enter(invite);if(!r)return friends();
      if(invite){
        const host=r.peers.find(u=>u.host)||r.peers[0];
        if(host){meet(host)}else close();
        toast(host?.inside===10?'Вы вместе в Мархарае':'Вы вместе · '+phases[r.stage]);
      }else friends();
    }catch(e){sheet('Не удалось войти',para(e.message==='closed'?'Все места заняты или поездка уже закончилась.':'Проверь связь и попробуй ещё раз.')+b(invite?'accept':'host','Повторить'))}
  }
  function meet(u){
    if(!u)return friends();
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
    const off=u.supportY!=null?.38:.92;
    place(u.x-sin(u.a)*off,u.z+cos(u.a)*off,u.a,u.supportY);
    if(u.inside){p.inside=u.inside;p.ix=-1.1;p.iz=0}
    if(u.car>=0)toast('Нажми «Пассажир», чтобы ехать вместе.');
  }
  let until=0,passUntil=0,joinedAt=0,duetSince=0,inviteMenu=false;
  const nearCircle=u=>!u.inside&&!u.ride&&u.car<0&&hypot(u.x+6,u.z+1)<4.25;
  const dancersHere=()=>peers.filter(nearCircle);
  const incoming=()=>!p.action&&!p.offer&&dancersHere().find(u=>u.offer===p.me&&p.pass!==u.pid);
  let tricks=false,skipBeat;
  const props=['Папаха','Букет','Торт'];
  function prankPanel(){
    const j=world.floorFrame?.joke;
    if(tricks&&!j)return '<div id="duets"><div class="bar">Что задумали пальтары?'+b('tricks','×')+'</div>'+
      row(...['Поймать папаху','Подменить букет','Спасти торт'].map((text,i)=>b('prank'+i,text)))+'</div>';
    if(!j||j.at===skipBeat)return '';
    const {age,host,friend,kind,pass}=j;
    const self=host===p,invited=friend===p;
    const action=self?age<6.3&&!pass?b('toss',friend?'Пас другу':'Бросить в ответ','main'):''
      :!friend&&age<6.3?b('playAlong','Подыграть','main')
      :invited&&age<12.4&&pass&&!j.bounce?b('bounce','Вернуть пальтару','main'):'';
    const caption=age>=15?['Папаха на глазах!','Дождь из лепестков','Вот так подача!'][kind]:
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
    cam.show=true;p.prank={kind,at:Math.ceil(music.beat()),pass:false};trip.send();
  }
  function replyToJoke(action){
    const j=world.floorFrame?.joke;
    if(!j||!nearCircle(p))return;
    if(action==='skipJoke'){
      skipBeat=j.at;p.prank=p.reply=null;
    }else if(action==='toss'&&j.host===p&&p.prank&&j.age<7){
      p.prank.pass=true;
    }else if(action==='playAlong'&&j.age<7&&!j.friend){
      if(!p.action)dance();
      if(p.action!=='dance')return;
      p.reply={at:j.at,choice:1};cam.show=true;
    }else if(action==='bounce'&&j.friend===p&&j.age<13){
      p.reply.choice=2;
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
      const clock=music.beat();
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
  function dance(duet=''){
    if(dist(-6,-1)>4.3)travel(16);
    if(!world.party){world.loadWedding().then(()=>{if(dist(-6,-1)<4.3&&!p.action&&!opened)dance(duet)}).catch(()=>toast('Не удалось загрузить двор'));return}
    if(p.action==='dance'){stopAction();trip.send();return}
    if(p.action==='jump')return;
    if(!duet)p.dancePick=((p.dancePick??-1)+1)%3;
    inviteMenu=false;p.duet=duet;p.offer=p.pass='';joinedAt=performance.now();duetSince=0;cam.show=true;
    reset();walk.reset();p.car=-1;p.ride='';p.action='dance';cam.yaw=atan2(-1-p.z,-6-p.x);p.a=cam.yaw;
    hearYard();music.unlock();
    world.loadWedding().catch(()=>{stopAction();toast('Проверь соединение и повтори танец')});
    trip.send(trip.state?.stage===6?{stage:7}:{});
    if(trip.state?.stage===6&&!duet)toast('Для общего танца второй игрок тоже должен нажать «Танцевать».');
  }
  let puzzle='',cargoTime=0;
  const onBridge=()=>!p.inside&&p.car<0&&distance(17)<11&&p.supportY!=null&&p.supportY>(world.ground(p.x,p.z)??0)+.58;
  const nearGoal=i=>!(i===1&&onBridge())&&distance(stages[i])<(i===1?6:i===2?10:i>4?6:19);
  function team(){
    const r=trip.state,k=r?.stage;
    if(!r)return circle.click('next');
    if(k===8)return sheet('Брошь у невесты',para(r.ending==='joke'?'Камиль снял розыгрыш. Весь двор смеётся!':'Расул успел снять маску. Ваш секрет в сохранности.')+b('dance','Ещё один танец','main'));
    const at=stages[k];
    const intro=['В продуктовом магазине Амин оставил узелок. Из него торчит чёрная шерсть.','У моста на воротах три знака. В записке Амина сказано читать справа налево.','Ключ из свёртка надо отнести хранительнице пешком. Начни у красной двери.','За вывеской башни звенит застёжка. Чья нитка там зацепилась?','Через дорогу от моста Ахмед оставил для вас резец. Соберите узор из восьми лепестков.','Пальтар готов отдать маску тому, кто повторит за ним два жеста.','Двое из компании должны одновременно танцевать во дворе. Войдите в круг и нажмите «Танцевать».','Камиль уже поднял фотоаппарат. Расул под маской заметил вас. Как поступим?'][k];
    const route=k===2?15:at;
    const action=['Забрать у Амина','Открыть ворота','Отнести ключ','Потянуть за нитку','Гравировать','Вызов пальтара','Танцевать','Решить вместе'][k];
    sheet(phases[k],para(intro)+list(nearGoal(k)&&k!==2?b('do'+k,action,'main'):'',
      k===2?b('job1','Бежать от красной двери','main'):'',
      b('travel'+route,'К месту · '+names[route]),b('mark'+route,'Показать направление')),'team','Вместе  /  '+(k+1)+' из 8');
  }
  function step(k,symbol){
    if(k!==trip.state?.stage||!nearGoal(k))return team();
    if(k===4)return craft();
    if(k===5)return circle.show('portrait');
    if(k===6){close();return dance()}
    if(k===7)return sheet('Кто под маской?',para('Выбор одного станет общим финалом.')+row(b('endjoke','Снять розыгрыш'),b('endcover','Прикрыть Расула','main')),'team');
    if(k===1){
      const signs=['◆','☾','✿'],n=trip.state.room.charCodeAt(0)%3;
      const order=signs.slice(n).concat(signs.slice(0,n));
      if(symbol===undefined)puzzle='';else puzzle+=signs[symbol];
      if(puzzle.length===3){
        if(puzzle===order.slice().reverse().join('')){close();return trip.send({stage:2})}
        toast('Начни справа');puzzle='';
      }
      return sheet('Печать на воротах',para('На ленте '+order.join('  ')+' · Начни справа')+para(puzzle||'· · ·')+row(...signs.map((s,i)=>b('sign'+i,s))),'team');
    }
    close();trip.send({stage:k+1});
  }
  function journal(){
    sheet('Дневник',list(b(trip.state?'team':'campaign','Пропавшая застёжка <b>'+ (trip.state?.stage??story.count)+' / 8</b>','main'),
      b('heroes','Сменить героя'+(p.hero?'<b>'+html(p.heroName||KubachiHeroes[p.hero].name)+'</b>':'')),
      b('cargo','Ящик абрикосов',''),b('jobs','Поручения и забеги'),b('case0','Три свёртка'),b('case1','Плёнка без номеров'),
      b('circle-doors','Магазины на площади'),b('party','Свадьба и пальтары'),b('home','Семейный дом'),b('business','Дело и серебро'),
      b('family-book',family.title),b('people','Знакомые'),b('garage','Гараж · '+cars[h.auto]),b('faces','Другие образы'),b('settings','Настройки и сохранение'))+
      '<p data-cloud>'+cloud.label+'</p>','board','День '+h.day+'  /  '+timeText()+' · '+wallet());
  }
  const timeText=()=>String(Math.floor(h.hour)).padStart(2,'0')+':'+String(Math.floor(h.hour%1*60)).padStart(2,'0');
  function map(){
    sheet('Карта села','<canvas id="map" width="820" height="516"></canvas><div class="grid">'+names.map((name,i)=>b('stop'+i,name)).join('')+'</div>'+
      '<small>© OpenStreetMap contributors · ODbL · Microsoft Building Footprints · CDLA Permissive 2.0</small>','map');
    const c=$('map').getContext('2d'),x=u=>(u+2060)*.308,z=u=>(u+1100)*.25;
    c.lineWidth=2;c.strokeStyle='#9fa89c83';c.beginPath();
    for(const [a,b,d,e] of world.atlas.roads){c.moveTo(x(a),z(b));c.lineTo(x(d),z(e))}
    c.stroke();
    function dot(X,Z,r,color,name){
      c.beginPath();c.arc(x(X),z(Z),r,0,PI*2);c.fillStyle=color;c.fill();
      if(name){c.font='800 21px Nunito';c.strokeStyle='#202b30';c.lineWidth=5;c.strokeText(name,x(X)+8,z(Z)-7);c.fillText(name,x(X)+8,z(Z)-7)}
    }
    spots.forEach(([a,b],i)=>dot(a,b,5,'#ffda98',[0,5,6,9,10].includes(i)?names[i]:''));
    for(const u of peers)dot(u.x,u.z,8,'#95d8ff',u.heroName||u.name);
    dot(p.x,p.z,10,'white',p.heroName||'Я');
    $('map').onclick=e=>{
      const rect=e.target.getBoundingClientRect(),X=(e.clientX-rect.left)/rect.width*820,Z=(e.clientY-rect.top)/rect.height*516;
      let best=52,id=-1;
      spots.forEach(([a,b],i)=>{const d=hypot(x(a)-X,z(b)-Z);if(d<best){best=d;id=i}});
      if(id>=0)station(id);
    };
  }
  const interiors=[4,10,11,1,5,8,6,9,16,0,0,3,14,0,7];
  function station(i){
    const room=interiors[i];
    sheet(names[i],list(i===17&&onBridge()?para('Ты на мосту. Спустись по ступеням на площадь. Вход под арку между фонарями.'):'',
      i===2?b('ascend','Подняться на башню','main'):i===0?b('stop2','Акайла-кала · панорама'):i>=18?b('travel'+i,'Смотреть со склона','main'):'',
      i===13||i===16?b('party','В свадебный круг','main'):'',
      i>=18?'':b('travel'+i,'Перейти · '+Math.round(distance(i))+' м','main'),b('mark'+i,'Идти по указателю'),i<15?b('drive'+i,'Подъехать на машине'):'',
      room?b('enter'+i,'Зайти внутрь'):'',
      i===0?b('circle-doors','Три магазина')+b('cargo','Ящик абрикосов'):i===3?b('home','Обустройство'):i===2?b('circle-tower','Ворота башни'):i===17&&!onBridge()?b('circle-arch','Под арку'):[1,5,6,11].includes(i)?b('business','Дело и серебро'):'',
      b('map','Карта')));
  }
  // The map point is the start of the approach, 33 m from the actual doorway.
  const atUpperDoor=()=>!p.inside&&p.car<0&&!p.ride&&!run&&dist(-290.76,-911.02)<5.5;
  const atCafe=()=>!p.inside&&p.car<0&&!p.ride&&!run&&KubachiCafe.near(p.x,p.z);
  let cafeYaw;
  function enterHouse(i){
    if((i===7&&atUpperDoor())||(i===1&&atCafe())){
      marker=null;close();delete h.guest;stopAction();reset();lastHUD='';
    }else travel(i);
    if(i===1){cafeYaw=cam.yaw;coffee.enter();cam.pitch=.015}
    walk.reset();p.inside=i===3&&farm.flooring?2:interiors[i];
    const entrances={0:[-.64,.78,-.26],6:[-.79,.69,-.28],7:[-.88,.05,0],8:[-.88,.05,0],11:[-.93,1.48,.38],12:[-.9,-1,.38]};
    [p.ix,p.iz,p.a]=entrances[i]||[-.8,0,0];cam.yaw=p.a;trip.send();
  }
  function party(){
    sheet('Свадьба на базаре',para('В кругу можно танцевать с друзьями под музыку. У пальтаров свой вызов.')+
      list(b('travel16','Войти в круг','main'),b('inviteDance','Пригласить на танец'),b('dance',p.action==='dance'?'Остановиться':'Танцевать'),b('circle-yard','Лезгинка на счёт и пальтары'),b('circle-guests','Угостить гостей')));
  }
  function delivery(k,late){
    h.rep+=late?-1:k===1?3:-1;friend(0,k===1&&!late?2:-1,k===1?'Ящик в школе.':'Говорят, в отеле теперь абрикосовый десерт.');
    credit(late?90:k===1?420:970,late?'Опоздали. Забрали на компот':k===1?'В школе рады. Зарема запомнит':'В отеле довольны. В школе узнали');
  }
  const cargoId=()=>trip.state?.cargo??h.cargo??0;
  function cargo(){
    const k=cargoId();
    if(k>2)return sheet('Доставка завершена',para(k===3?'Ящик в школе. Зарема передала спасибо!':'У отеля новые гости. В школе помнят, что ты выбрал.')+b('board','Дневник'));
    if(k){
      const target=k+3;
      return sheet('Ящик в багажнике',para(names[target]+(trip.state?' · Доставить может любой из вас':' · До '+(k===1?'16:00':'18:00')))+
        list(distance(target)<18?b('deliver','Передать ящик','main'):'',b('mark'+target,'Показать путь'),b('travel'+target,'К месту доставки')));
    }
    sheet('Ящик абрикосов',para('Расул обещал детям абрикосы, а из отеля за них предлагают больше чем вдвое. Кому повезём?')+
      (distance(0)<16?list(b('box1','В школу · 420 ✦'),b('box2','В отель · 970 ✦')):b('travel0','К Расулу на площадь','main')));
  }
  const jobs=KubachiCourier.jobs;
  const routes=['Улица мастеров','Базарная площадь','По крышам','Школьный двор','Комбинат и крыши','Вечер у башни','Свадьба на базаре','Серпантин над облаками','Двор отеля','Зимние Кубачи','Ночь над селом'];
  function jobsPage(){
    sheet('Поручения',list(...jobs.map((j,i)=>b('job'+i,j.name+' <b>'+(data.records[i]?data.records[i].toFixed(1)+' с':j.reward+' ✦')+'</b>')))+
      para('Забеги по селу · '+data.wins.filter(Boolean).length+' / 11')+list(...routes.map((n,i)=>b('race'+i,n+(data.wins[i]?' ✓':'')))));
  }
  function race(i,foot=false){
    const [start,finish]=(foot?[[0,1],[1,17],[3,15],[0,4],[4,6],[15,2],[3,13],[4,10],[4,5],[2,8],[0,9]]:[[0,1],[15,2],[0,4],[4,5]])[i];
    const car=!foot&&!jobs[i].foot;
    travel(start,car);const [x,z]=spots[finish];
    p.a=cam.yaw=atan2(z-p.z,x-p.x);
    run={i,foot,car,finish,elapsed:0,bumps:0};marker=null;
    toast((car?'На машине':'Пешком')+' · '+names[finish]+' · следуй за стрелкой');
  }
  function finishRun(){
    const {i,foot,elapsed,bumps}=run;run=null;
    if(foot){data.wins[i]=true;credit([100,150,220,175,200,235,250,270,290,310,330][i],'Финиш за '+elapsed.toFixed(1)+' с');return}
    if(!data.records[i]||elapsed<data.records[i])data.records[i]=elapsed;
    if(i===1&&trip.state?.stage===2){h.keyTime=elapsed;trip.send({stage:3})}
    const j=jobs[i];credit(j.reward+(elapsed<j.par?60:0)+(j.cargo?Math.max(0,75-bumps*15):0),j.ending);
  }
  const upgrades=[['flooring','Ремонт первого этажа',1200],['upper','Обустроить второй этаж',5200],
    ['garden','Разбить огород',450],['cow','Купить корову',1350],['well','Навес над колодцем',680],['balcony','Мебель на террасу',980]];
  const furnishings=[['Герань',60],['Ковёр',100],['Фонари',140],['Гирлянда',180],['Чеканный кувшин',220],['Сундук',260],['Картина',310],['Верстак',390]];
  function settings(){
    sheet('Настройки',para('Джойстик до упора — бег. Сдвинь немного, чтобы идти. Проведи пальцем по экрану, чтобы оглядеться.')+
      para('WASD · движение, Shift · шаг, E · машина, F · действие, M · карта, R · вернуться на дорогу, пробел · прыжок.')+
      row(b('audio','Звук · '+(h.quiet?'выкл':'вкл')),b('quality','Тени · '+(world.renderer.shadowMap.enabled?'вкл':'выкл')),b('rescueNow','Вернуть на дорогу'))+
      '<p data-cloud>'+cloud.label+'</p>'+(cloud.conflict?row(b('server','С сервера'),b('local','С устройства')):'')+
      '<small>Кубачи · 13 / Модели KubachiSquare · WebGL</small>');
  }
  async function address(){
    sheet('Знакомые',para('Загружаем…'),'address');
    try{
      const r=await cloud.api('friends');
      if(opened==='address')sheet('Знакомые',para(r.friends.map(f=>html(f.nick)).join(' · ')||'Здесь появятся друзья после первой встречи.')+b('host','Собрать друзей','main'));
    }catch{friends()}
  }
  function buy(cost,fn){
    if(data.silver<cost)return toast('Нужно ещё '+(cost-data.silver)+' ✦');
    data.silver-=cost;fn();save();ping();
  }
  const carImage=i=>'<img src="highland/fleet/show'+i+'.webp" alt="">';
  function garage(){
    const i=h.auto,wear=h.wear[i]||0,level=h.tune[i]||0;
    const catalogue=owned=>cars.map((name,j)=>h.own.includes(j)===owned?
      b('select'+j,carImage(j)+'<span>'+name+'</span><b>'+(j===i?'Выбрана':owned?'Выбрать':price[j]+' ✦')+'</b>','vehicle',i===j):'').join('');
    sheet('Гараж',row(b('rideNow','За руль','main'),h.own.length<cars.length?b('showroom','Купить машину'):'')+
      '<div class="fleet">'+catalogue(true)+'</div>'+
      '<div class="over">Обслуживание · '+cars[i]+'</div>'+
      row(b('color','Цвет · 120 ✦'),b('fix','Ремонт · '+wear*12+' ✦','',!wear),
        b('boost','Тюнинг '+level+'/3'+(level===3?'':' · '+(level+1)*430+' ✦'),'',level===3))+
      (h.own.length===cars.length?'':'<div class="over" id="shopTitle">Автосалон</div><div class="fleet">'+catalogue(false)+'</div>'),'garage');
  }
  function offer(i){
    if(!cars[i]||h.own.includes(i))return garage();
    const lack=price[i]-data.silver,[,l,w,height]=world.atlas.garage[i];
    sheet(cars[i],'<img class="showcase" src="highland/fleet/show'+i+'.webp" alt="'+cars[i]+'">'+
      para('Цена · '+price[i]+' ✦ &nbsp; / &nbsp; '+[l,w,height].map(n=>(n/1000).toFixed(2)).join(' × ')+' м')+
      (i===10?para('Giulia Quadrifoglio · красный спортседан с четырьмя выпускными патрубками.'):i===11?para('Летающий концепт · нажми «Взлёт», управляй стрелками и выбери «Посадка» над свободной дорогой.'):'')+
      (lack>0?para('Не хватает '+lack+' ✦. Можно заработать на заездах.')+(i>=10?row(b('business','Дело и серебро'),b('home','Хозяйство')):''):'')+
      row(lack>0?b('jobs','К заездам','main'):b('purchase'+i,'Купить за '+price[i]+' ✦','main'),b('garage','В гараж')));
  }
  function choose(i){
    if(!h.own.includes(i))h.own.push(i);
    h.auto=i;world.orderCar(i);
    if(p.car>=0)inCar(true);
    garage();
  }
  function morning(){
    h.day++;h.hour=7.5;h.cargo=0;
    const income=h.business.reduce((a,i)=>a+[330,520,860][i],0);
    credit(income,'Утро · день '+h.day);family.surprise();
  }
  function home(){
    const here=distance(3)<16,up=upgrades.filter(([key])=>farm[key]).length;
    sheet('Семейный дом','<div class="property"><img src="highland/fleet/house.webp" alt="Крыльцо и двор"><span>'+
      (here?'Вы дома':Math.round(distance(3))+' м от вас')+'</span></div>'+
      row(b('travel3',here?'Во двор':'К дому','main'),b('build','Строить · '+up+'/6'),b('mark3','Маршрут'))+
      '<div class="grid">'+b('enter3','Войти в дом')+b('terrace','На террасу')+b('well','К колодцу')+b('gate','К воротам')+
      (farm.upper?b('loft','Второй этаж'):'')+b('furniture','Интерьер')+b('rest','До утра','',!here)+'</div>'+
      (farm.paltar?para('Свадебная маска · подарок пальтара'):'')+
      list(farm.garden||farm.cow?b('harvest','Продать урожай и молоко','',h.crop===h.day):'',b('family-book','Семейная история')),'home');
  }
  function build(){
    sheet('Стройка',para('Колодец уже во дворе внизу. Навес добавит 190 ✦ к продаже урожая и молока раз в день.')+
      list(...upgrades.map(([field,name,cost],i)=>b('improve'+i,name+'<b>'+(farm[field]?'Готово':cost+' ✦')+'</b>','',!!farm[field])))+
      (!farm.flooring?para('Для второго этажа сначала отремонтируй первый.'):'')+
      row(b('home','К дому'),b('jobs','Заработать')),'build');
  }
  function yard(point){
    travel(3);
    if(point!=='home')place(...KubachiPlot.points[point]);
    cam.pitch=point==='well'?.19:point==='gate'?-.13:.035;
  }
  const ventures=[['Ювелирная мастерская',2600,11],['Кафе',4500,1],['Гостиница',7900,5]];
  function business(){
    sheet('Дело и серебро',para('Репутация '+h.rep+' · Серебро '+h.metal+' · Готово '+h.orders+' · Мастерство '+h.skill)+
      list(b('metal','Купить серебро · 140 ✦'),b('forge','Сделать серьги'),b('sell','Продать серьги'),
        ...ventures.map(([name,cost],i)=>b('venture'+i,name+'<b>'+(h.business.includes(i)?'✓':cost+' ✦')+'</b>','',h.business.includes(i))),
        b('stop6','На комбинат'),b('map','Карта')));
  }
  let mystery,answer=[];
  function casePage(i,retry=false){
    const cases=data.cases||={solved:[0,0],open:[]};
    const mix=()=>[0,1,2].sort(()=>Math.random()-.5);
    const log=cases.open[i]||={order:mix(),marks:mix(),mistakes:0,found:0};
    const plot=KubachiMystery.story(i,log);
    mystery={i,log,plot};save();
    const addresses=i?[16,2]:[0,17];
    sheet(KubachiMystery.titles[i],para(plot.intro)+addresses.map((k,n)=>log.found&(1<<n)?para(plot.clues[n]):
      row(b('clue'+n,names[k]+' · '+(distance(k)>5?'Искать':'Читать')))).join('')+
      (log.found===3?para((retry?'Попробуй ещё. ':'')+plot.question)+list(...plot.options.map((item,n)=>b('solve'+n,item+(answer.includes(n)?' · '+(answer.indexOf(n)+1):''),'',answer.includes(n)))):'')+b('board','Дневник'));
  }
  function profile(i){
    const r=residents[i];
    const t=i<3?memory.pending(i):null;
    sheet(r.name,(t?para('<b>'+t.title+'</b> · '+t.text)+list(...t.options.map(([name,pay],n)=>b('choice'+(i*2+n),name+(pay?' · '+pay+' ✦':'')))):'')+para(memory.status(i)+' · '+(r.p.log[0]||'Загляни на чай!'))+
      list(b('greet'+i,'Поговорить'),b('visit'+i,'Зайти в гости'),b('invite'+i,'Пригласить домой'),b('people','К знакомым')));
  }
  function activity(id,n){
    const i=h.auto;
    if(p.hover&&['rideNow','select','purchase'].includes(id))return toast('Сначала посади машину на дорогу');
    switch(id.replace(/\d+$/,'')){
      case 'audio':h.quiet=!h.quiet;EngineSound.setMuted(h.quiet);hearYard();if(!h.quiet)music.unlock();save();return settings();
      case 'quality':world.renderer.shadowMap.enabled=!world.renderer.shadowMap.enabled;return settings();
      case 'rescueNow':close();return rescue();
      case 'local':case 'server':return cloud.resolve(id==='local');
      case 'faces':return dressing(p.look);
      case 'fabric':return dressing(n);
      case 'zoomLook':return dressing(previewIndex,!fullFigure);
      case 'facePick':return chooseLook(n);
      case 'heroes':return startChooser();
      case 'cast':turn=.16;return chooseHero(n,firstChoice);
      case 'heroZoom':fullFigure=!fullFigure;return chooseHero(selectedHero,firstChoice);
      case 'rename':return editHeroName();
      case 'heroGo':
        h.heroNames=draftNames;
        return chooseLook(KubachiHeroes[selectedHero].look,selectedHero);
      case 'garage':return garage();
      case 'rideNow':close();if(p.inside||distance(16)<10)travel(0);return inCar(true);
      case 'showroom':return $('shopTitle')?.scrollIntoView({block:'start',behavior:'smooth'});
      case 'select':if(!h.own.includes(n))return offer(n);choose(n);save();return;
      case 'purchase':
        if(cars[n]&&!h.own.includes(n))buy(price[n],()=>{choose(n);toast(cars[n]+' теперь в гараже')});
        return;
      case 'fix':return buy((h.wear[i]||0)*12,()=>{h.wear[i]=0;garage()});
      case 'boost':if((h.tune[i]||0)<3)buy(((h.tune[i]||0)+1)*430,()=>{h.tune[i]=(h.tune[i]||0)+1;garage()});return;
      case 'color':return buy(120,()=>{h.paint[i]=((h.paint[i]||0)+1)%7;p.paint=h.paint[i];garage()});
      case 'home':return home();
      case 'build':return build();
      case 'terrace':case 'gate':case 'well':return yard(id);
      case 'loft':if(farm.upper){enterHouse(3);p.inside=15;trip.send()}return;
      case 'furniture':return sheet('Интерьер',list(...furnishings.map(([name,cost],j)=>b('item'+j,name+'<b>'+(data.bought.includes(j)?'✓':cost+' ✦')+'</b>','',data.bought.includes(j))),b('home','Домой')));
      case 'item':if(!data.bought.includes(n))buy(furnishings[n][1],()=>{data.bought.push(n);activity('furniture')});return;
      case 'improve':{
        const [field,,cost]=upgrades[n];
        if(farm[field])return;
        if(n===1&&!farm.flooring)return toast('Сначала нужен ремонт первого этажа');
        return buy(cost,()=>{
          farm[field]=true;
          yard(['home','home','well','well','well','terrace'][n]);
          if(!n){p.a=cam.yaw=KubachiPlot.a-1.65;cam.pitch=-.04}
          if(n===3)p.a=cam.yaw=KubachiPlot.a-2.75;
          if(n===2)p.a=cam.yaw=KubachiPlot.a-.58;
          toast(['Первый этаж отремонтирован','Второй этаж обустроен','Огород засажен',
            'Корова во дворе','Навес над колодцем готов','Терраса обставлена'][n]);
        });
      }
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
        h.orders--;h.rep++;credit(670+Math.min(250,h.skill*39)+(distance(16)<6?185:0)+clamp(21*h.rep,-180,340),'Серьги проданы');return business();
      case 'venture':{
        const [name,cost,placeId]=ventures[n];
        if(h.business.includes(n))return;
        if(distance(placeId)>20)return station(placeId);
        if(!n&&h.skill<2||n&&h.rep<n*3)return toast(n?'Нужна репутация '+n*3:'Сделай два изделия');
        return buy(cost,()=>{h.business.push(n);if(!n)d.level[1]=1;h.rep+=2;business()});
      }
      case 'people':return sheet('Знакомые',list(...residents.map(r=>b('town-person'+r.i,r.name+'<b>'+memory.status(r.i)+'</b>'))));
      case 'choice':{
        const j=Math.floor(n/2),t=memory.pending(j);
        const answer=t&&memory.choose(j,t.id,n%2);
        if(answer){save();toast(answer.line);return profile(answer.next??j)}
        return profile(j);
      }
      case 'town-person':return profile(n);
      case 'greet':
        if(residents[n].p.lastTalk===h.day)return toast('Уже виделись сегодня. До завтра!');
        residents[n].p.lastTalk=h.day;friend(n,1,'Заговорили о свадьбе.');save();return profile(n);
      case 'town-invite':case 'invite':case 'visit':{
        const mine=id.startsWith('invite')||id.startsWith('town-');
        const field=mine?'invited':'host',person=residents[n];
        if(!person.p[field]){person.p[field]=true;friend(n,1,'Пили чай вместе.');save()}
        enterHouse(mine?3:14);h.guest=n;toast(person.name+' · «А вот и чай!»');return;
      }
      case 'case':answer=[];return casePage(n);
      case 'clue':{
        const k=(mystery.i?[16,2]:[0,17])[n];if(distance(k)>5)travel(k);
        mystery.log.found|=1<<n;return casePage(mystery.i);
      }
      case 'solve':{
        const {log,i,plot}=mystery;answer.push(n);
        if(answer.length<plot.answer.length)return casePage(i);
        const ok=answer.join()===plot.answer.join();answer=[];
        if(!ok){log.mistakes++;return casePage(i,true)}
        data.cases.solved[i]++;data.cases.open[i]=null;
        credit(Math.max(60,180-log.mistakes*35),'Дело раскрыто');
        return sheet('Дело раскрыто',para(plot.explain)+b('board','Дневник'));
      }
    }
  }

  const invite=/^trip_[a-zA-Z0-9_-]{24}$/.test(tg.param)?tg.param.slice(5):'';
  const hold=(id,text,ico)=>'<button aria-label="'+text+'" data-hold="'+id+'" class="'+(id==='w'?'main':'')+'">'+icon(ico,31)+('ws'.includes(id)?text:'')+'</button>';
  const round=(id,label,ico)=>'<button aria-label="'+label+'" data-go="'+id+'" class="round">'+icon(ico,24)+'</button>';
  const sprintButton=()=>'<button data-go="sprint" class="round" aria-label="Ускоренный бег ×2" aria-pressed="'+sprint+'">'+icon('sprint',26)+'<span aria-hidden="true">×2</span></button>';
  const nearCar=()=>peers.find(u=>u.car>=0&&dist(u.x,u.z)<7);
  function nextAction(){
    const k=path(),i=closest();
    if(p.climb)return ['finishClimb',p.climb.dir>0?'Сразу наверх':'Сразу вниз'];
    if(cam.survey)return ['stopView',cam.hill?'К герою':'На площадку'];
    if(keep.roof(p))return ['panorama','Панорама'];
    if(p.inside===10)return ['cafeMenu',p.sitting?'Столик '+p.cafe.table:'Меню'];
    if(p.inside===11)return ['ascend','Подняться на башню'];
    if(p.inside)return ['outside','На улицу'];
    if(run)return ['cancel','Остановить'];
    if(dist(-6,-1)<4.25)return ['dance',p.action==='dance'?'Остановиться':'Танцевать'];
    if(keep.near(p))return ['ascend','Подняться на башню'];
    if(nearCar())return ['passenger','Пассажир'];
    if(cargoId()>=1&&cargoId()<=2&&distance(cargoId()+3)<18)return ['deliver','Передать ящик'];
    if(distance(3)<16)return ['home',distance(3)<1.5?'Обустройство':'У дома'];
    if(atCafe())return ['enter1','В Мархарай'];
    if(atUpperDoor())return ['enter7','В мечеть'];
    if(i>=18&&distance(i)<10)return ['hill'+i,'Панорама'];
    if(marker!=null&&distance(marker)<12)return ['stop'+marker,names[marker]];
    if(onBridge())return ['stop17','Мост'];
    if(nearby!=null&&!trip.state&&distance(0)>3)return ['town-person'+nearby,residents[nearby].name];
    if(dist(6.55,12.7)<8.8)return ['circle-doors','В магазины'];
    if(distance(13)<5.3||dist(-6,-1)<9.9)return ['party','На свадьбу'];
    if(trip.state&&nearGoal(k)&&k!==2&&k<8)return ['team',phases[k]];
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
  function hud(){
    const r=trip.state,drive=p.car>=0||p.ride,act=nextAction(),k=path(),cargo=cargoId();
    const target=run?.finish??marker??(cargo===1||cargo===2?cargo+3:stages[k]??16);
    const title=run||marker!=null?names[target]:cargo===1||cargo===2?'Ящик · '+names[target]:k>=0?(k===6&&!r?'Лезгинка':phases[k]):'Свадьба продолжается';
    const yard=nearCircle(p),partner=world.floorFrame?.partner;
    const inviteBar=yard?(invitationPanel()||prankPanel()):'';
    const panoramic=p.climb||cam.survey;
    const spare=!yard&&(keep.roof(p)||keep.near(p)||p.inside===11||distance(0)<14);
    const id=[...act,p.cafe?.drink,p.cafe?.sip,coffee.brewing,spare,cam.zoom,p.hover,p.descend,p.car,p.ride,p.inside,r?.peers.length,title,yard,p.offer,inviteBar,partner?.heroName||partner?.name,cam.show].join('|');
    if(id!==lastHUD){
      lastHUD=id;
      play.innerHTML='<header>'+b('board',icon('book')+'<span>Дневник</span>')+round('map','Карта','map')+
        round('home','Мой дом','house')+round('garage','Гараж','garage')+
        '<button data-go="friends" class="friends" aria-label="Вместе">'+icon('people')+(r?'<b>'+(r.peers.length+1)+'</b>':'<span>Вместе</span>')+'</button>'+'</header>'+
        '<button id="task" data-go="'+(run?'cancel':marker!=null?'stop'+marker:cargo===1||cargo===2?'cargo':r?'team':'campaign')+'"><span id="bearing">↑</span><span><strong id="distance"></strong>'+title+'</span></button>'+
        (p.inside===10?'<div id="quick">'+b('cafeTale','Истории')+b('outside','На улицу')+'</div>':panoramic?'':spare&&!drive&&!keep.roof(p)?'<div id="quick">'+(p.inside===11?b('outside','Во двор'):keep.near(p)?b('circle-tower','У ворот')+b('enter2','Внутрь'):b('stop2','На башню')+b('travel13','К свадьбе'))+'</div>':yard?'<div id="quick">'+(p.action==='dance'?b('party',partner?html(partner.heroName||partner.name)+' · Лезгинка':'Свадьба'):p.offer?b('withdraw','Отменить приглашение'):b('inviteDance',icon('people',18)+'Пригласить')+b('watch',cam.show?'К герою':'Смотреть'))+b('tricks','Пальтары')+'</div>'+inviteBar:'')+
        '<div id="look">'+round('face','Повернуть камеру','look')+'</div>'+
        (drive?'<div id="wheel">'+(p.car===11&&!p.ride?b('flight',p.descend?'Отмена':p.hover?'Посадка':'Взлёт','main'):'')+b('rescue','На дорогу')+(p.hover?'':b('exit','Выйти','main'))+'</div>':'')+
        '<div id="hudbot">'+(p.ride?b('friends','Вместе в машине'):drive?
        '<div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div><div class="rack">'+hold('s','Тормоз','down')+hold('w','Газ','up')+'</div></div>':
        panoramic?'<div class="rack panorama">'+(p.climb?b('reverseStair','Назад'):b('zoomVista',cam.zoom?'Шире':'Ближе')+(cam.hill?'':b('descend','Вниз')))+b(...act,'main')+'</div>':
        p.inside===10?(p.sitting?b('cafeStand','Встать','',!!p.cafe.sip):'<div id="stick"><i></i></div>')+
        '<div id="pad">'+b(...act,'main')+(p.cafe.drink?(p.sitting&&!p.cafe.sip?b('cafeSip','Выпить'):''):b('cafeOrder',coffee.brewing?'Готовим…':'Кофе','',coffee.brewing))+'</div>':
        '<div id="stick"><i></i></div><div id="pad">'+b(...act,'main')+'<div class="rack">'+(p.inside?'':sprintButton())+(keep.roof(p)?b('descend','Вниз'):p.inside?b('roomAction','Дела'):dist(-6,-1)<4.25?b('party','Свадьба'):round('auto','За руль','auto'))+round('jump','Прыжок','jump')+'</div></div>')+'</div>';
      if($('stick')&&(touchX||touchY))$('stick').firstChild.style.transform='translate('+touchX*31+'px,'+-touchY*31+'px)';
    }
    $('task').hidden=p.inside===10||!!panoramic||!!partner&&!r||!!$('jest');
    play.classList.toggle('joking',!!$('jest'));
    $('look').hidden=!!panoramic||!!p.sitting;
    play.classList.toggle('observing',!!panoramic);
    const [x,z]=yardGuide(target)??spots[target];
    $('bearing').style.transform='rotate('+diff(atan2(z-p.z,x-p.x),cam.yaw)+'rad)';
    $('distance').textContent=(drive?Math.round(abs(p.speed)*3.6)+' км/ч'+(p.hover?' · ↑ '+Math.round(p.lift)+' м':''):run?run.elapsed.toFixed(1)+' с':r?'Вместе · '+r.stage+'/8':'Кубачи')+'  ·  '+Math.round(distance(target))+' м';
    for(const node of [...$('tags').children])if(!peers.some(u=>u.pid===node.id.slice(4)))node.remove();
    peers.forEach(u=>{
      const id='tag-'+u.pid;
      let tag=$(id);
      if(!tag){tag=document.createElement('span');tag.id=id;$('tags').append(tag)}
      const xy=world.label(u);tag.hidden=!xy||p.inside!==u.inside||p.ride===u.pid||dist(u.x,u.z)>62||!!u.ride;
      if(yard&&world.floorFrame?.joke)tag.hidden=true;
      if(!tag.hidden){
        const label=(u.heroName||u.name)+(u.action==='dance'?' · ♫':'');
        if(tag.textContent!==label){tag.textContent=label;tag.margin=tag.offsetWidth/2+4}
        tag.hidden=yard&&(xy[0]<tag.margin||xy[0]>innerWidth-tag.margin);
        tag.style.left=xy[0]+'px';tag.style.top=xy[1]+'px';
      }
    });
  }
  const touches=new Map();
  function shift(e){
    const pad=$('stick');if(!pad)return;
    const box=pad.getBoundingClientRect(),x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
    const m=Math.max(box.width*.33,hypot(x,y));touchX=x/m;touchY=-y/m;
    pad.firstChild.style.transform='translate('+touchX*31+'px,'+-touchY*31+'px)';
  }
  play.onpointerdown=e=>{
    // A second finger doesn't generate a compatibility click on iOS. Capture
    // it separately so releasing it cannot cancel the joystick's pointer.
    const instant=e.target.closest('[data-go="jump"],[data-go="sprint"]');
    if(instant&&e.button===0){
      e.preventDefault();play.setPointerCapture(e.pointerId);
      touches.set(e.pointerId,'instant');act(instant.dataset.go);return;
    }
    const btn=e.target.closest('[data-hold],#stick');if(!btn)return;
    e.preventDefault();play.setPointerCapture(e.pointerId);
    const code=btn.dataset.hold||'stick';touches.set(e.pointerId,code);
    if(code==='stick')shift(e);else driveKeys.add(code);
  };
  play.onpointermove=e=>{if(touches.get(e.pointerId)==='stick')shift(e)};
  play.onlostpointercapture=e=>{
    const code=touches.get(e.pointerId);touches.delete(e.pointerId);
    if(code==='stick'){touchX=touchY=0;if($('stick'))$('stick').firstChild.style.transform=''}
    else if(code&&code!=='instant')driveKeys.delete(code);
  };
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e};
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.pointerId)return;
    cam.show=false;cam.yaw-=(e.clientX-drag.clientX)*.006;cam.pitch=clamp(cam.pitch+(e.clientY-drag.clientY)*.003,-.3,cam.survey?1.6:.61);drag=e;
  };
  canvas.onlostpointercapture=()=>drag=null;
  addEventListener('blur',reset);
  addEventListener('keydown',e=>{
    if(opened==='heroes'){
      if(el.querySelector('dialog[open]'))return;
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();act('cast'+(1+(selectedHero+(e.key==='ArrowRight'?0:3))%5));return}
      if(firstChoice&&e.key==='Escape')return;
    }
    if(e.key==='Escape'&&opened&&opened!=='circle')return close();
    if(opened||e.ctrlKey||e.metaKey)return;
    const cmd={KeyE:p.car>=0||p.ride?'exit':'auto',KeyM:'map',KeyF:nextAction()[0],KeyJ:'board',Space:'jump',KeyR:'rescue',KeyV:'face'}[e.code];
    if(cmd&&!e.repeat){e.preventDefault();act(cmd);return}
    keys.add(e.code);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  const down=(k,arrow)=>Number(keys.has('Key'+k.toUpperCase())||keys.has('Arrow'+arrow)||driveKeys.has(k));
  const locals=[
    [0,-18.1,14.3,-10.3,8.8],[1,-9.1,18.8,-6.2,12.3],[2,99.25,96,104,98.9],
    [3,-176,11,-186,21],[4,-1570,131,-1576,125],[5,-441,-919,-449,-921],
    [6,-37,11.4,-40,13.2],[7,-53.4,20,-51,15.15],[8,51.9,44.5,43.6,39.5]
  ];
  let nearby,homeGuest,street=[];
  const pedestrians=KubachiPedestrians(world,(npc,car,force)=>{
    if(car!==p)return;
    const i=Number(npc.pid.slice(1)),hard=force>=3.45;
    friend(i,hard?-2:-1,hard?'Ты сбил меня на дороге.':'Ты задел меня машиной.');
    h.rep-=hard?2:1;save();ping();toast(residents[i].name+' · '+(hard?'Ты меня сбил!':'Осторожнее!'));
  });
  function village(dt=0){
    nearby=null;
    if(p.inside===10)return coffee.visitors();
    if(p.inside||dist(-6,-1)<7||S.circle)return [];
    const t=Date.now()/1000,list=[],cars=[p,...motion.traffic()];
    for(const [i,x,z,X,Z] of locals){
      if(dist(x,z)>36){pedestrians.forget('v'+i);continue}
      const k=t/(8+i%4)+i*1.36,u=.5+.5*sin(k),a=atan2(Z-z,X-x)+(cos(k)<0?PI:0);
      const npc=pedestrians.resident({pid:'v'+i,x:x+(X-x)*u,z:z+(Z-z)*u,a,car:-1,
        look:residents[i].look,profile:residents[i].profile,inside:0,speed:abs(cos(k))*hypot(X-x,Z-z)*.5/(8+i%4)},cars,dt);
      if(!npc.hit&&dist(npc.x,npc.z)<3.35)nearby=i;
      list.push(npc);
    }
    list.push(...motion.traffic(),...coffee.visitors());
    return list;
  }

  function update(dt){
    if(p.inside===10&&p.sitting){street=coffee.visitors();return}
    if(p.climb){if(keep.move(p,dt))finishClimb();return}
    if(cam.survey&&keys.size===0){walk.step(dt,0,0);return}
    if(cam.survey)act('stopView');
    if(p.ride){
      const driver=peers.find(u=>u.pid===p.ride&&u.car>=0);
      if(!driver){inCar(false);toast('Водитель вышел');return}
      motion.step(dt);
      p.lift=driver.lift||0;
      p.x=driver.x;p.z=driver.z;p.a=driver.a;p.speed=driver.run?hypot(driver.to.x-driver.x,driver.to.z-driver.z)/driver.dt:0;
      if(!drag)cam.yaw+=diff(p.a,cam.yaw)*Math.min(1,dt*5);return;
    }
    const u=touchX+down('d','Right')-down('a','Left'),f=touchY+down('w','Up')-down('s','Down');
    const old=p.speed,drive=p.car>=0;
    const wasAirborne=drive&&p.lift>.085;
    const landing=p.descend;
    motion.step(dt,f,u,h.tune[p.car]||0,h.wear[p.car]||0);
    if(landing&&!p.descend&&p.hover)toast('Посадка отменена. Найди свободную дорогу');
    street=village(dt);
    if(drive&&wasAirborne!==(p.lift>.085)&&trip.state?.peers.length&&performance.now()-lastMove>155){
      lastMove=performance.now();trip.send();
    }
    if(drive){
      if(!drag)cam.yaw+=diff(p.a,cam.yaw)*Math.min(1,dt*5);
    }else{
      const m=hypot(u,f);
      const walking=keys.has('ShiftLeft')||m<.62;
      const speed=p.inside||dist(-6,-1)<7?2.15:walking?2.05:6.1;
      const boost=sprint&&!walking&&!p.inside?2:1;
      p.speed=m>.09?speed*boost*Math.min(1,m):0;
      if(p.hit)p.speed=0;
      if(p.speed){cam.show=false;tricks=inviteMenu=false;if(p.action==='dance'){stopAction();trip.send()}p.a=cam.yaw+atan2(u,f)}
    }
    if(!drive){
      const before=p.action,ox=p.x,oz=p.z,down=!!p.hit;
      const floor=world.floorFrame;
      const people=peers.map(q=>floor?.poses.get(q)||q);
      people.push(...street);
      if(!p.inside&&floor)people.push(...floor.cast,...world.crowdContacts);
      space.prepare(people,dt);
      if(!down)walk.step(dt,cos(p.a)*p.speed,sin(p.a)*p.speed);
      const drivers=peers.filter(q=>q.remote&&q.car>=0&&!q.inside&&!q.ride);
      pedestrians.player(p,drivers.length?motion.traffic().concat(drivers):motion.traffic(),dt,ox,oz);
      if(down!==!!p.hit&&trip.state)trip.send();
      if(down&&!p.hit){walk.reset(p.footY);walk.step(0,0,0)}
      if(before!==p.action&&trip.state?.peers.length)trip.send();
    }
    if(drive){
      engine.onGround=p.airY==null||p.supported;
      engine.speed=p.speed;engine.vmax=p.car===11?35:p.car===10?30:19;engine.throttle=Math.abs(f);engine.braking=f*p.speed<0;
      if(p.car===11)EngineSound.stop();else EngineSound.update(engine,dt);
    }
    if(!!old!==!!p.speed&&performance.now()-lastMove>230){lastMove=performance.now();trip.send()}
    if(run){run.elapsed+=dt;if(distance(run.finish)<9&&run.car===drive)finishRun()}
    if(p.action==='dance'&&trip.state?.stage===6&&peers.some(u=>u.action==='dance')&&performance.now()-lastMove>1100){
      lastMove=performance.now();trip.send({stage:7});
    }
  }
  function rescue(park=false){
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
  let selectedHero=1,firstChoice=false,draftNames;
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
      b('heroGo',welcome?'Войти в село':'Выбрать героя','main')+'</div>');
    el.dataset.mode='heroes';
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
  function act(id){
    if(id?.startsWith('circle-'))return circle.click(id.slice(7));
    if(id?.startsWith('family-'))return family.act(id.slice(7));
    if(id?.startsWith('call-'))return callPeer(id.slice(5));
    if(id?.startsWith('meet'))return meet(peers.find(u=>u.pid===id.slice(4)));
    const n=Number(id.match(/\d+$/)?.[0]);
    if(id?.startsWith('cafe'))return coffee.act(id.replace(/\d+$/,''),n);
    if(p.inside===10&&['jump','auto','rescue'].includes(id))return;
    switch(id.replace(/\d+$/,'')){
      case 'board':return journal();
      case 'close':case 'walk':return close();
      case 'settings':return settings();
      case 'map':return map();
      case 'friends':return friends();
      case 'address':return address();
      case 'telegram':return window.open('https://t.me/delo1010_bot/delo','_blank','noopener');
      case 'resume':close();return trip.resume(place);
      case 'host':return enter();
      case 'accept':return enter(invite);
      case 'share':return trip.share();
      case 'copy':return navigator.clipboard.writeText(trip.link()).then(()=>toast('Ссылка скопирована'),()=>toast('Используй «Пригласить»'));
      case 'leave':trip.leave();close();return;
      case 'team':return team();
      case 'do':return step(n);
      case 'sign':return step(1,n);
      case 'endjoke':case 'endcover':close();return trip.send({stage:8,ending:id.slice(3)});
      case 'stop':return station(n);
      case 'mark':marker=n;close();return;
      case 'travel':marker=null;return travel(n);
      case 'drive':marker=null;return travel(n,true);
      case 'enter':return enterHouse(n);
      case 'outside':
        if(opened)close();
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
      case 'watch':cam.show=!cam.show;return;
      case 'prank':return playJoke(n);
      case 'toss':case 'skipJoke':case 'playAlong':case 'bounce':return replyToJoke(id);
      case 'tricks':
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
      case 'withdraw':p.offer='';trip.send();return;
      case 'declineDance':return answerDance(false);
      case 'acceptDance':return answerDance(true);
      case 'dance':close();return dance();
      case 'auto':return inCar(true);
      case 'flight':
        if(motion.toggleFlight()){cam.driver=false;trip.send()}
        else toast('Для взлёта нужно открытое место');
        return;
      case 'exit':return inCar(false);
      case 'passenger':if(nearCar()){walk.reset();p.ride=nearCar().pid;p.car=-1;$('notify').hidden=true;trip.send()}return;
      case 'sprint':
        sprint=!sprint;
        play.querySelector('[data-go="sprint"]')?.setAttribute('aria-pressed',String(sprint));
        return;
      case 'jump':if(p.climb||cam.survey)return;if(p.action==='dance')stopAction();cam.show=false;if(walk.jump())trip.send();return;
      case 'face':cam.show=false;if(p.car>=0)cam.driver=!cam.driver;else cam.yaw+=PI;return;
      case 'rescue':return rescue();
      case 'cancel':run=null;return;
      case 'campaign':return q.end?journal():circle.click('next');
      case 'challenge':return tg.share(data.dance);
      case 'craft':return craft();
      case 'geo-tower':return ascend(1);
      case 'jobs':case 'roof-trail':return jobsPage();
      case 'job':return race(n);
      case 'race':return race(n,true);
      case 'cargo':return cargo();
      case 'box':
        if(cargoId()||distance(0)>16)return cargo();
        if(trip.state)trip.send({cargo:n});else{h.cargo=n;h.due=h.day;save()}
        marker=n+3;close();inCar(true);return;
      case 'deliver':{
        const k=cargoId();if(k<1||k>2||distance(k+3)>20)return cargo();
        if(trip.state)trip.send({cargo:k+2});
        else{h.cargo=k+2;delivery(k,h.day!==h.due||h.hour>=(k===1?16:18))}
        marker=null;close();return;
      }
      default:return activity(id,n);
    }
  }
  for(const container of [play,el])container.onclick=e=>{const a=e.target.closest('[data-go]');if(a&&!a.disabled&&(e.detail===0||!['jump','sprint'].includes(a.dataset.go)))act(a.dataset.go)};
  let last=0,savedAt=0,loaded=false;
  function frame(t){
    const dt=Math.min(.077,(t-last)*.001);last=t;peers=trip.frame(dt);
    coffee.frame(t,peers,opened);
    if(p.inside&&h.guest!=null){
      const guest=residents[h.guest];
      if(!homeGuest||homeGuest.name!==guest.name||homeGuest.inside!==p.inside)
        homeGuest={pid:'resident',name:guest.name,inside:p.inside,ix:1.19,iz:.55,x:p.x,z:p.z,look:guest.look,profile:guest.profile,car:-1,a:PI};
      if(homeGuest.bump){
        const b=homeGuest.bump,k=dt*Math.exp(-3.7*b.age);
        homeGuest.ix=clamp(homeGuest.ix+k*b.vx,-1.55,1.75);
        homeGuest.iz=clamp(homeGuest.iz+k*b.vz,-1.65,1.65);
        if((b.age+=dt)>1.05)delete homeGuest.bump;
      }
      peers.push(homeGuest);
    }else if(!p.inside){homeGuest=null;delete h.guest}
    if(p.ride&&!world.ready(p.x,p.z))update(0);
    if(p.ride||p.climb||cam.survey||opened)street=village(0);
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
    if(!opened&&!loading){
      if(checkParking&&!p.inside&&p.car>=0){
        checkParking=false;
        if(!world.pass(p,p.x,p.z))rescue(true);
      }
      update(dt);d.seconds+=dt;h.hour+=dt/135;
      if(h.hour>=24)morning();
      if(t-savedAt>35000){savedAt=t;save()}
    }
    p.hour=h.hour;hearYard();socialDance(t);
    if(opened==='heroes')gallery.show(KubachiHeroes[selectedHero].look,fullFigure,turn,dt,selectedHero);
    else if(opened==='fitting')gallery.show(previewIndex,fullFigure,turn,dt);
    else if(S.circle)S.circle.frame(dt);
    else{
      const cargo=cargoId();
      p.navigationGoal=spots[run?.finish??marker??(cargo===1||cargo===2?cargo+3:stages[path()]??16)];
      const clock=trip.clock(),pulse=music.beat();
      world.draw(p,peers.concat(street),dt,clock,cam,music.choreography(clock,pulse),pulse);
      if(!opened)hud();
    }
    if(!loaded){loaded=true;$('boot').remove()}
    requestAnimationFrame(frame);
  }
  EngineSound.setMuted(!!h.quiet);hearYard();
  $('arrival').querySelector('button').onclick=()=>travel(0);
  function startGame(){
  play.hidden=false;
  if(invite)sheet('Вас зовут в Кубачи',para('После входа вы увидите имена друг друга из Telegram и имена героев, станете друзьями и сможете играть вместе.')+row(b('accept','Присоединиться','main'),b('close','Позже')));
  else if(tg.chapter==='yard'||tg.goal)travel(16);
  else if(tg.chapter==='tower')travel(2);
  else if(tg.chapter==='next')circle.click('next');
  else if(tg.openMap)map();
  else if(!tg.param&&trip.remembered())toast('Вместе → Вернуться к друзьям',5000);
  }
  // A direct wedding, map or friend link should still open its destination.
  if(h.hero==null&&!tg.param&&!invite)startChooser(true);
  else startGame();
  addEventListener('visibilitychange',()=>{
    reset();hearYard();
    if(document.hidden){save();cloud.flush()}
    else music.unlock();
  });
  requestAnimationFrame(frame);
})().catch(e=>{
  console.error(e);
  const boot=document.getElementById('boot');
  if(boot){boot.innerHTML='<div>Не удалось открыть село.<br>Проверь сеть и поддержку WebGL.<p></p><button>Повторить</button></div>';boot.querySelector('button').onclick=()=>location.reload()}
});
