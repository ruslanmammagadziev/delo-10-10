window.KubachiRounds=function(T,world,p,cam,trip,motion,ui){
  const {b,html,play,round,hold,walk,space,keep}=ui;
  const games={
    Night:['Ночной спуск','Пройди 12 светящихся ворот от серпантина к базару за 105 секунд. Колея в темноте обманчива. Возврат к воротам задержит на 2,5 с.','Пилот','Пилот'],
    Slide:['Дрифт у школы','Минута на дрифт. Разгонись, поверни и с газа переведи палец на «Дрифт». Связывай дуги с паузой до 1,4 с для множителя ×3. Выезд за круг прерывает серию. В одиночку набери 150 очков.','Пилот','Пилот'],
    Tag:['Автосалочки','Передай метку касанием. За выезд из круга метка переходит к тебе. Через минуту водящий проиграет.','Водящий','Беглец'],
    Derby:['Последний на колёсах','Тарань соперников передком Нивы. Три удара по твоей машине или выезда за круг — сход. При равном лобовом ударе страдают оба.','Водитель','Водитель'],
    Nav:['Штурман','Один за рулём, второй видит путь. Перед каждыми воротами штурман должен дать команду. Пройдите шесть ворот за 110 с.','Водитель','Штурман'],
    Guest:['Развоз гостей','Четыре остановки. Сбавляй до 4 км/ч и высаживай пассажира у каждых ворот. Кто первым развезёт всех?','Водитель','Водитель'],
    Trail:['По фотографии','Найди три места у базара по снимкам. Когда узнаешь ракурс, встань там, откуда снимали, и нажми «Я здесь».','Искатель','Искатель'],
    Crown:['Царь горы','Добеги до башни, поднимись и удерживай центр крыши 6 секунд. Пока в круге несколько человек, очки не идут.','Претендент','Претендент'],
    Shadow:['Ночные прятки','Спрячься у базара за 10 секунд. Сыщик может спросить у соседей, где тебя видели. Для поимки подойди на 3 м и коснись.','Сыщик','Беглец'],
    Spy:['Свой среди чужих','Смешайся с прохожими и выполни три поручения до поимки. Сыщик может спросить соседей. Три ошибки — победа тайного гостя.','Сыщик','Тайный гость'],
    Mask:['Пальтары против гостей','Пальтар готовит три розыгрыша на базаре. Успей поймать его дважды. За подсказкой обращайся к соседям.','Гость','Пальтар'],
    Kin:['Два брата','Пропала серебряная брошь. По очереди встречайтесь со свидетелями, решайте, кому верить. У вас 160 секунд и две развязки.','Мастер','Ученик']
  };
  const endings={nightFinish:'Все 12 ворот пройдены',drift:'Финиш дрифта',tryAgain:'Нужно 150 очков',tag:'Последний с меткой — ',draw:'Ничья',metal:'Последний на колёсах',crown:'Башня взята',nav:'Весь маршрут вместе',photo:'Три снимка найдены',guests:'Все дома',hidden:'Беглец скрылся',guard:'Площадь под охраной',found:'Пойман у базара',fooled:'Гость ушёл незамеченным',joke:'Пальтар всех разыграл',returned:'Бабушка узнала клеймо. Теперь брошь снова в семье.',keeper:'Музей сверил клеймо. Братьев пригласили восстановить пару.'};
  const $=id=>document.getElementById(id);
  const has=k=>Object.hasOwn(games,k);
  const pair=k=>['Nav','Kin','Spy','Mask','Shadow'].includes(k);
  const stealth=k=>['Shadow','Spy','Mask'].includes(k);
  const leader=d=>d.lead||(d.prefer===d.host?d.host:d.members[1]);
  const role=(d,id)=>games[d.mode][id===leader(d)?2:3];
  function summary(d,id){
    const points=d.score?.[id]||0;
    switch(d.mode){
      case 'Night':return 'Ворота · '+points+'/12';
      case 'Slide':return points+' очк. · серия '+(d.best?.[id]||0);
      case 'Tag':return id===d.it?'С меткой':'Без метки';
      case 'Derby':return 'Кузов · '+(3-points)+'/3';
      case 'Trail':return 'Снимки · '+points+'/3';
      case 'Guest':return 'Высадки · '+points+'/4';
      case 'Mask':return id===d.lead?'Поимки · '+points+'/2':'Шутки · '+d.phaseNo+'/3';
      case 'Spy':return id===d.lead?'Промахи · '+points+'/3':'Дела · '+d.phaseNo+'/3';
      case 'Crown':return (points/1000).toFixed(1)+' с';
      default:return role(d,id);
    }
  }
  const r=()=>trip.state.duel,my=()=>trip.state.me;
  const target=(d,id)=>d.course?.[d.mode==='Guest'||d.mode==='Night'||d.mode==='Trail'?d.score[id]:d.phaseNo];
  const isFoot=d=>d.grid[my()][3]<0&&d.mode!=='Nav';
  const navigator=d=>d.mode==='Nav'&&my()===d.mate;
  const arena=d=>!!d.center;
  let missUntil=0,ring,loaded=false,reset=0,climbed=false,cover=false;
  let posts;
  function racingLights(d){
    // A single instanced batch for the paired roadside reflectors or rim.
    // Re-sample the streamed road only after driving into the next section.
    const circle=d.mode==='Slide',index=circle?0:d.score[my()];
    if(posts?.gate===index)return;
    if(!posts){
      posts=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),180);
      posts.frustumCulled=false;world.scene.add(posts);
    }
    posts.gate=index;
    const matrix=new T.Matrix4(),tone=new T.Color();
    let count=0;
    function post(x,z,lit){
      const y=world.ground(x,z);
      if(y==null||count>=180)return;
      matrix.makeScale(.106,.77,.106).setPosition(x,y+.23,z);
      posts.setMatrixAt(count,matrix);posts.setColorAt(count++,tone.setHex(0x303e4c));
      matrix.makeScale(.126,.17,.126).setPosition(x,y+.70,z);
      posts.setMatrixAt(count,matrix);posts.setColorAt(count++,tone.setHex(lit?0xffb455:0x7aeafb));
    }
    if(circle){
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16;
        post(d.center[0]+22.5*Math.cos(a),d.center[1]+22.5*Math.sin(a),i%8<2);
      }
    }else{
      for(let i=Math.max(0,index-1);i<Math.min(d.course.length,index+4);i++){
        const [x,z]=d.course[i-1]||d.grid[my()],[X,Z]=d.course[i];
        const dx=X-x,dz=Z-z,len=Math.hypot(dx,dz),steps=Math.ceil(len/10);
        for(let j=1;j<=steps;j++)for(const side of [-1,1]){
          post(x+dx*j/steps-side*dz/len*5.1,z+dz*j/steps+side*dx/len*5.1,side===1);
        }
      }
    }
    posts.count=count;posts.instanceMatrix.needsUpdate=true;
    if(posts.instanceColor)posts.instanceColor.needsUpdate=true;
    if(!count)posts.gate=-1;
  }
  function circle([x,z],radius,y){
    const points=[],steps=96;
    for(let i=0;i<=steps;i++){
      const t=i*Math.PI*2/steps;
      for(const a of [radius-.12,radius+.12]){
        const X=x+a*Math.cos(t),Z=z+a*Math.sin(t);
        points.push(X,(y??world.ground(X,Z)??0)+.105,Z);
      }
    }
    const g=new T.BufferGeometry(),index=[];
    for(let i=0;i<steps*2;i++)index.push(i,i+1,i+2);
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(index);
    ring=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffce69,side:T.DoubleSide}));
    world.scene.add(ring);
  }
  let prop;
  function removeProp(){
    if(!prop)return;
    world.scene.remove(prop);
    prop.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
    prop=null;
  }
  function objective(d,now){
    const t=target(d,my()),key=d.mode+d.phaseNo;
    const y=world.walkFloor(t[0],t[1],(world.ground(t[0],t[1])??0)+1);
    if(y==null)return;
    if(!prop||prop.name!==key){
      removeProp();
      prop=new T.Group();prop.name=key;world.scene.add(prop);
      const add=(geo,color,x,h,z,lit=false)=>{
        const o=new T.Mesh(geo,lit?new T.MeshBasicMaterial({color,side:T.DoubleSide}):new T.MeshStandardMaterial({color,roughness:.74}));
        o.position.set(x,h,z);prop.add(o);return o;
      };
      const drum=(r,b,h,c,l)=>add(new T.CylinderGeometry(r,b,h,24),c,0,l,0);
      const gold=0xffce74,cream=0xffefcd;
      add(new T.RingGeometry(.76,.85,40),gold,0,.075,0,true).rotation.x=-Math.PI/2;
      const arrow=add(new T.ConeGeometry(.18,.23,4),gold,0,2.08,0,true);
      arrow.rotation.x=Math.PI;prop.arrow=arrow;
      if(d.mode==='Guest'){
        drum(.045,.065,2.6,0x4b5555,1.3);
        add(new T.BoxGeometry(.89,.91,.09),0x22487b,0,2.52,0);
        for(const z of [-.055,.055]){
          add(new T.BoxGeometry(.7,.67,.02),cream,0,2.52,z);
          add(new T.BoxGeometry(.48,.33,.024),0x183659,0,2.5,z*1.34);
          for(const x of [-.17,.17])add(new T.BoxGeometry(.071,.1,.026),0x183659,x,2.29,z*1.3);
          add(new T.BoxGeometry(.37,.15,.03),cream,0,2.54,z*1.7);
        }
        prop.arrow.visible=false;
      }else if(d.mode==='Mask'&&d.phaseNo===0){
        drum(.32,.37,.38,0x282121,1.14);
        for(let i=0;i<18;i++){
          const a=i*Math.PI/9;
          add(new T.SphereGeometry(.103,6,5),i%3===0?0x332c27:0x211c17,.31*Math.cos(a),1.15,.31*Math.sin(a)).scale.y=2.06;
        }
        drum(.39,.4,.048,0x9c5846,.97);
      }else if(d.mode==='Mask'&&d.phaseNo===1){
        drum(.49,.45,.06,0x6c7d88,.89);
        drum(.41,.41,.28,cream,1.05);drum(.28,.28,.23,0xf4c486,1.3);
        for(let i=0;i<9;i++)add(new T.SphereGeometry(.05,7,5),0xbd292e,.22*Math.cos(i*.698),1.42,.22*Math.sin(i*.698));
      }else if(d.mode==='Mask'){
        add(new T.BoxGeometry(.55,.86,.44),0x231e22,0,.95,0);
        for(const [size,h] of [[.19,.8],[.12,1.19]]){
          add(new T.TorusGeometry(size,.024,7,20),0x9ea1a5,0,h,.23);
        }
      }else if(d.mode==='Spy'){
        add(new T.BoxGeometry(.64,.45,.069),cream,0,1.15,0);
        for(const z of [-.044,.044])add(new T.SphereGeometry(.09,10,6),0xa32229,0,1.12,z).scale.z=.4;
      }
    }
    if(d.mode==='Guest'){
      const [x,z]=stopPoint(d,d.score[my()]);
      prop.position.set(x,world.ground(x,z)??y,z);prop.rotation.y=.95;
    }else{prop.position.set(t[0],y,t[1]);prop.rotation.y=now*.0016}
    prop.arrow.position.y=2.2+Math.sin(now*.005)*.11;
  }
  function exit(){
    removeProp();
    if(posts){world.scene.remove(posts);posts.geometry.dispose();posts.material.dispose();posts.dispose?.();posts=null}
    p.nightRound=false;
    if(ring){world.scene.remove(ring);ring.geometry.dispose();ring.material.dispose()}
    missUntil=0;ring=null;loaded=false;reset=0;climbed=cover=false;
    p.climb=null;
  }
  function init(d){
    const k=d.mode;
    $('notify').hidden=true;
    loaded=k!=='Crown';
    if(!loaded)world.loadTower().then(()=>{if(r()?.id===d.id)loaded=true}).catch(()=>ui.toast('Не загрузилась башня · проверь сеть'));
    if(navigator(d))p.ride=d.lead;
    p.nightRound=k==='Night'||k==='Slide';
    if(k==='Mask'&&my()===d.mate){p.hero=5;p.look=5}
    if(k==='Spy'&&my()===d.mate){p.hero=0;p.look=2}
    if(k==='Shadow'){p.hour=22;if(my()===d.lead){p.hero=2;p.look=2}}
  }
  function handle(id,send){
    const d=r(),k=d.mode;
    if(d.phase!=='live'||trip.now()<d.start)return;
    if(id==='duelJump')return walk.jump();
    if(id==='duelSwap'&&k==='Spy'&&my()===d.mate){
      p.look=(p.look+1)%6;trip.send();return;
    }
    if(id==='duelShow'){cover=!cover;return}
    if(id==='duelClimb'&&k==='Crown'&&Math.hypot(p.x-108,p.z-111.6)<14&&!p.climb&&!climbed){
      p.climb={dir:1,step:0};keep.move(p,0);return;
    }
    if(id==='duelMark'){
      const t=target(d,my());
      if(!t)return;
      const gap=Math.hypot(t[0]-p.x,t[1]-p.z);
      if(k==='Trail'){
        if(gap>2.2){missUntil=trip.now()+2200;return}
        missUntil=0;
      }else if(gap>(k==='Guest'?10:2.85))return ui.toast(k==='Guest'?'Подъедь к остановке':'Подойди ближе');
      if(k==='Guest'&&Math.abs(p.speed)>1.2)return ui.toast('Сбавь до 4 км/ч');
    }
    if(['duelFind','duelHint','duelMark','duelLeft','duelRight','duelForward','duelBrake','duelTrust','duelDoubt','duelReset'].includes(id))
      send(id.slice(4).toLowerCase());
  }
  const route=[[-16,12],[-9,17],[-4,19],[-3,12],[-9,10],[-14,9],[-25,2],[-30,4],[-32,12],[-25,14]];
  function crowd(d,now){
    // The same quiet pedestrians on both devices. No name tags give away the guest.
    return route.map(([x,z],i)=>{
      const [X,Z]=route[(i+1)%route.length],a=Math.atan2(Z-z,X-x);
      const phase=now*.00032+i*3.55,t=.5+.48*Math.sin(phase);
      return {pid:'squareExtra'+i,x:x+t*(X-x),z:z+t*(Z-z),a:a+(Math.cos(phase)<0?Math.PI:0),
        look:i%6,inside:0,car:-1,speed:.15*Math.abs(Math.cos(phase))*Math.hypot(Z-z,X-x)};
    });
  }
  function stopPoint(d,i){
    const [x,z]=d.course[i];
    return [x+2.1,z-3.35];
  }
  const people=[{look:1,hero:3},{look:2,hero:2},{look:0,hero:1},{look:4,hero:4}];
  function move(d,dt,f,u,brake,peers,mark){
    const me=my(),now=trip.now(),k=d.mode,t=target(d,me),ms=now-d.start;
    if(p.nightRound&&world.ground(p.x,p.z)!=null)racingLights(d);
    if(!ring&&arena(d))circle(d.center,21.9);
    if(!ring&&k==='Crown'&&loaded)circle(d.course[0],1.55,3.04);
    if(d.recovery[me]>reset){
      reset=d.recovery[me];
      const [x,z,a,car]=d.grid[me],last=d.course?.[(k==='Nav'?d.phaseNo:d.score[me])-1]||[x,z];
      p.car=-1;ui.place(...last,t?Math.atan2(t[1]-last[1],t[0]-last[0]):a);p.car=car;
      motion.reset();if(!stealth(k)&&!p.nightRound)ui.toast(arena(d)?'За кругом · возврат на старт':'Возврат на маршрут',1300);
    }
    if(k==='Guest'||k==='Night'||navigator(d))mark({...d,gates:d.course},navigator(d)?d.phaseNo:d.score[me]);
    const npc=k==='Spy'?crowd(d,now):[];
    if((k==='Spy'||k==='Mask')&&me===d.mate||k==='Kin')objective(d,now);
    if(k==='Guest'){
      objective(d,now);
      for(const who of [p,...peers]){
        const id=who===p?me:who.pid,index=d.score[id];
        if(index==null)continue;
        who.passengers=people.slice(index);
        const sec=(now-d.pass?.[id])/1000;
        if(index>0&&sec<6){
          const [X,Z]=stopPoint(d,index-1),x=X-1+Math.min(1.6,sec*.58);
          npc.push({pid:'drop'+id,inside:0,car:-1,x,z:Z+1.05,a:sec<2.6?0:1.8,speed:sec<2.6?.58:0,...people[index-1]});
        }
      }
    }
    if(k==='Kin')npc.push({pid:'kinWitness',x:t[0],z:t[1],inside:0,car:-1,speed:0,a:Math.atan2(p.z-t[1],p.x-t[0]),look:[2,1,4,3][d.phaseNo],hero:d.phaseNo===3?3:0});
    if(k==='Shadow')p.hour=22;
    if(navigator(d)){
      const c=peers.find(o=>o.pid===d.lead);
      if(c&&c.car>=0){
        p.x=c.x;p.z=c.z;p.a=c.a;p.speed=c.speed;p.lift=c.lift||0;cam.yaw=p.a;
      }
      return npc;
    }
    if(!(ms>=0&&now<d.until)||stealth(k)&&me===d.lead&&ms<9500)return npc;
    const others=peers.filter(o=>d.members.includes(o.pid));
    if(isFoot(d)){
      if(p.climb){
        if(keep.move(p,dt)){
          p.climb=null;climbed=true;walk.reset(3.04);p.footY=p.supportY=3.04;
          cam.yaw=p.a=Math.atan2(111.6-p.z,108-p.x);
        }
        return npc;
      }
      const speed=k==='Spy'&&me===d.mate?2.35:5.9;
      p.speed=Math.min(Math.hypot(f,u),1)*speed;
      if(p.speed>.05)p.a=cam.yaw+Math.atan2(u,f);
      space.prepare([...others,...npc],dt);
      walk.step(dt,Math.cos(p.a)*p.speed,Math.sin(p.a)*p.speed);
      return npc;
    }
    if(k==='Derby'){
      const hits=d.score[me];
      p.damage={front:hits*.28,rear:hits*.18,left:hits*.12,right:hits*.16};
      if(hits>=3){p.speed=0;return []}
    }
    if(reset&&now-reset<(arena(d)?850:2500))return npc;
    motion.step(dt,f,u,0,0,brake,others);
    EngineSound.update({driving:true,onGround:!p.lift,speed:p.speed,vmax:19,throttle:Math.abs(f),braking:brake},dt);
    if(!ui.drag)cam.yaw+=Math.atan2(Math.sin(p.a-cam.yaw),Math.cos(p.a-cam.yaw))*Math.min(1,dt*(arena(d)?8:5));
    return npc;
  }
  const kin=[
    ['Расул · Вор с брошью ушёл под арку. Только я его не видел…','Поверить','Искать свидетеля'],
    ['Айшат · У броши сломана игла. Спроси мастера или проверь следы у лавки.','К мастеру','К лавке'],
    ['На обороте инициалы бабушки. Похоже, брошь потеряли, а не украли.','Позвать её','Взять расписку'],
    ['Патимат · Это мамина! Спроси про маленькую звезду под застёжкой.','Вернуть','Сдать в музей']
  ];
  const greetings=['Тётя Зайнаб · я у поворота!','Камиль · вон там, у спуска!','Айшат · только не проскочи!','Расул · я последний'];
  const signals={left:'← Левее',right:'Правее →',forward:'↑ Прямо',brake:'Тормози!'};
  function kinLog(d){
    if(d.mode!=='Kin'||!d.choices)return '';
    return '<p class="kin-log">'+[...d.choices].map((v,i)=>'<b>'+html(d.names[i%2?d.mate:d.lead])+'</b> · '+kin[i][0]+'<br>→ '+kin[i][v==='1'?1:2]).join('<br>')+'</p>';
  }
  function hud(d,peers,confirm){
    const k=d.mode,me=my(),lead=d.lead===me,nav=navigator(d),now=trip.now(),ms=now-d.start;
    const foot=isFoot(d),grid=d.phase==='grid',run=ms>=0&&!grid,score=d.score[me],n=d.phaseNo;
    const other=peers.find(o=>o.pid===(lead?d.mate:d.lead)),t=target(d,me);
    const blind=stealth(k)&&lead&&ms<9500;
    if(!$('vs-top')){
      play.classList.toggle('circuit',!!p.nightRound);
      play.innerHTML='<div id="vs-top"><div class="vs-card"><strong id="vs-clock"></strong><span id="vs-goal"></span><div id="vs-line"><i></i></div></div>'+
        round('openChat','Чат с друзьями','chat')+b('duelQuit','Выйти')+'</div><div id="vs-way"><span>↑</span><b></b></div><div id="vs-count"></div>'+
        (foot||nav?'':KubachiPace.html)+'<div id="match-note"></div><div id="wheel"></div><div id="hudbot">'+
        (foot?'<div id="stick"><i></i></div><div id="pad">'+round('duelJump','Прыжок','jump')+'</div>':nav?
          '<div class="nav-signs">'+b('duelLeft','←')+b('duelForward','Прямо','main')+b('duelRight','→')+b('duelBrake','Стоп')+'</div>':
          '<div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+round('horn','Сигнал · H','horn')+'<div class="rack">'+hold('s','Тормоз','down')+hold('w','Газ','up')+'</div></div>')+
        '</div><div id="vs-blind" hidden></div>';
    }
    const hint=$('match-note'),bar=$('wheel'),way=$('vs-way');
    const btn=(id,msg,enabled=true)=>b('duel'+id,msg,id==='Reset'?'':'main',!enabled||!run);
    const rival=peers.filter(o=>d.members.includes(o.pid)&&!o.stale).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
    const bind=(node,value)=>{if(node.textContent!==value)node.textContent=value};
    let goal=games[k][0],pin=null,notice='',tools='',ratio=0;
    let msg=grid?'Подготовка…':!run?String(Math.ceil(-ms/1000)):ms<720?'Вперёд!':'';
    if(k==='Night'){
      pin=t;ratio=score/d.course.length;
      goal='Спуск · '+score+'/12 ворот';
      tools=btn('Reset','На трассу',now-(d.recovery[me]||0)>6000)+'<button data-hold="h">Дрифт</button>';
      if(!d.practice){
        const best=Math.max(0,...d.members.filter(id=>id!==me).map(id=>d.score[id]));
        goal=score+'/12 · соперник '+best+'/12';
      }
      if(now-d.pass?.[me]<850)goal='✓ '+goal;
    }
    if(k==='Slide'){
      const arc=d.slides[me],active=arc?.paid>now-1400,hot=active&&now-arc.paid<440;
      const outside=Math.hypot(p.x-d.center[0],p.z-d.center[1])>17;
      const next=active?arc.multi===1?1050:2300:1;
      const best=Math.max(0,...d.members.filter(id=>id!==me).map(id=>d.score[id]));
      goal=score+' очк. · '+(d.practice?'цель 150':'соперник '+best);
      ratio=active?Math.min(1,arc.chain/next):0;
      notice=active?(hot?'В заносе':'Свяжи дуги')+' · '+arc.combo+' ×'+arc.multi:
        outside?'Поверни к центру':Math.abs(p.speed)<3.2?'Разгоняйся по кругу':'Поверни и зажми «Дрифт»';
      if(outside)pin=d.center;
      tools='<button data-hold="h">Дрифт</button>';
      play.classList.toggle('skid',!!p.drifting);
    }
    if(arena(d)&&k!=='Slide'){
      const it=d.it===me,car=k==='Tag'&&!it?peers.find(o=>o.pid===d.it):rival;
      if(car)pin=[car.x,car.z];
      goal=k==='Tag'?it?'Водишь · коснись!':'Лови отрыв':'Кузов · '+Math.max(0,3-score)+'/3';
      notice=k==='Tag'?'Метка · '+html(d.names[d.it]):d.members.map(id=>html(d.names[id])+' '+(3-d.score[id])+'/3').join('　');
      ratio=k==='Tag'?ms/60000:(3-score)/3;
      if(k==='Derby'&&score>=3)msg='Сход · смотри финал';
      if(Math.hypot(p.x-d.center[0],p.z-d.center[1])>17){pin=d.center;notice='К центру! Не выезжай за круг'}
      tools='<button data-hold="h">Дрифт</button>';
    }
    if(k==='Nav'){
      const sent=d.signal?.gate===n;
      goal=(nav?'Штурман':'Водитель')+' · '+(n+1)+'/6';ratio=n/6;
      notice=sent?signals[d.signal.dir]:nav?'Укажи водителю направление':'Жди команды штурмана';
      if(nav)pin=t;
      else tools=btn('Reset','На трассу',now-(d.recovery[me]||0)>6000);
    }
    if(k==='Guest'){
      pin=t;ratio=score/4;goal='В машине · '+(4-score);
      notice=greetings[score];
      tools=b('duelReset','На трассу','',!run||now-(d.recovery[me]||0)<6000)+btn('Mark','Высадить');
    }
    if(k==='Trail'){
      goal=now<missUntil?'Другой ракурс · смотри на фон':'Снимок '+(score+1)+' / 3';ratio=score/3;
      const photo=['arch','west0','east7'][(d.round-1+score)%3];
      notice='<img class="trail-shot" alt="Найди это место" src="highland/spot-'+photo+'.jpg">';
      if(cover)pin=t;
      tools=b('duelShow',cover?'Без стрелки':'Подсказка')+btn('Mark','Я здесь');
    }
    if(k==='Crown'){
      const here=Math.hypot(p.x-108,p.z-111.6)<14;
      goal=climbed?'Центр · '+(score/1000).toFixed(1)+'/6 с':'К башне';
      ratio=score/6000;pin=t;
      if(!climbed&&!p.climb)tools=btn('Climb','Подняться',here);
      const ahead=d.members.reduce((best,id)=>d.score[id]>d.score[best]?id:best,d.lead);
      const rivalProgress=ahead!==me&&d.score[ahead]>0?html(d.names[ahead])+' · '+(d.score[ahead]/1000).toFixed(1)+'/6 с':'';
      notice=p.climb?'Подъём · '+Math.round(p.climb.step*100/keep.N)+'%':climbed?d.claim?'В круге · '+html(d.names[d.claim]):'Удерживай круг один':here?'Вход рядом':'Добеги до башни';
      if(rivalProgress)notice+='<br>'+rivalProgress;
    }
    if(k==='Kin'){
      const mine=n%2===0?lead:!lead;
      goal='Брошь · '+(n+1)+' / 4';ratio=n/4;pin=t;
      const near=Math.hypot(p.x-t[0],p.z-t[1])<3;
      const talking=mine?near:other&&Math.hypot(other.x-t[0],other.z-t[1])<3.3;
      const partner=html(d.names[n%2?d.mate:d.lead]);
      notice=talking?(mine?'':'Решает '+partner+'<br>')+kin[n][0]:mine?'Твой ход · к свидетелю':'Ход напарника · '+partner;
      if(n&&now-d.pass<2400)msg=kin[n-1][d.choices.at(-1)==='1'?1:2]+' ✓';
      if(near&&mine)tools=btn('Trust',kin[n][1])+b('duelDoubt',kin[n][2]);
    }
    if(stealth(k)){
      goal=role(d,me);ratio=n/3;
      if(lead){
        const cool=Math.ceil(((d.tryAt||0)+4200-now)/1000),wait=Math.ceil(((d.tip?.at||0)+14000-now)/1000);
        tools=b('duelHint',wait>0?'Соседи · '+wait:'Спросить','',blind||wait>0)+btn('Find',cool>0?'Ищу · '+cool:'Поймать',!blind&&cool<=0);
        if(wait>9)pin=d.tip.near;
        notice=pin?'Здесь видели недавно':cool>0?'Проверка · подожди':k==='Spy'?'Ошибки · '+score+'/3':k==='Mask'?'Поимки · '+score+'/2':'Подойди вплотную и поймай';
      }else if(k==='Shadow'){
        notice=ms<9500?'Прячься! У тебя '+Math.min(10,Math.ceil((9500-ms)/1000))+' с':'Прячься у базара';
      }else{
        pin=t;goal+=' · '+n+'/3';
        notice=k==='Mask'?['Подмени папаху','Спрячь торт','Свистни музыканту'][n]:['Забери письмо','Проверь арку','Передай свёрток'][n];
        tools=(k==='Spy'?b('duelSwap','Переодеться'):'')+btn('Mark',ms<9500?'Через '+Math.min(10,Math.ceil((9500-ms)/1000))+' с':'Сделать',ms>=9500);
      }
      if(Math.hypot(p.x+15,p.z-11)>23){pin=[-15,11];notice='Вернись на базар'}
      if(blind)msg=run?'Считаю · '+Math.ceil((9500-ms)/1000):'Старт через '+Math.ceil(-ms/1000);
    }
    if(reset&&now-reset<(arena(d)?850:2500))msg=stealth(k)?'Возврат на базар':k==='Slide'?'За кругом':k==='Night'?'На трассу · '+Math.ceil((2500-now+reset)/1000):'Возвращение';
    if(now-d.acted<2000&&n)msg=(k==='Mask'?['Папаха подменена!','Торт спрятан!']:['Письмо у тебя','Арка проверена'])[n-1];
    if(now-d.caughtAt<2800)msg=lead?'Поймал · 1/2':'Тебя поймали · 1/2';
    else if(lead&&stealth(k)&&now-d.tryAt<1800)msg=k==='Spy'?'Не тот · '+score+'/3':'Мимо!';
    if(k==='Guest'&&score&&now-d.pass?.[me]<2200)msg=['Зайнаб вышла','Камиль вышел','Айшат вышла'][score-1]+' · '+score+'/4';
    if(foot&&k!=='Trail'&&!blind&&msg&&notice){
      notice='<strong class="match-confirm">'+html(msg)+'</strong>'+notice;msg='';
    }
    if((k==='Night'||k==='Slide')&&msg)notice='';
    if(bar.current!==tools){bar.current=tools;bar.innerHTML=tools}
    if(hint.current!==notice){hint.current=notice;hint.innerHTML=notice}
    $('vs-blind').hidden=!blind;
    $('hudbot').hidden=!!blind;
    bind($('vs-top').lastChild,confirm>performance.now()?'Сдаться?':'Выйти');
    bind($('vs-clock'),(grid?'Старт':Math.ceil(Math.max(0,d.until-Math.max(now,d.start))/1000)+' с'));KubachiPace.set(p,(k==='Night'||k==='Slide')?{course:d.course,next:d.score[me],peers,world,ring:k==='Slide'?d.center:null}:null);
    bind($('vs-goal'),trip.waiting||other?.stale?'Ждём связь…':goal);
    $('vs-line').firstChild.style.width=Math.max(0,Math.min(100,ratio*100))+'%';
    bind($('vs-count'),msg);
    way.hidden=k==='Night'||!pin||grid||blind;
    if(pin){
      const x=pin[0]-p.x,z=pin[1]-p.z;
      way.firstChild.style.transform='rotate('+(Math.atan2(z,x)-cam.yaw)+'rad)';
      bind(way.lastChild,Math.round(Math.hypot(x,z))+' м');
    }
  }
  return {has,pair,games,endings,role,summary,kinLog,exit,init,handle,move,hud,navigator,ready:()=>loaded};
};
