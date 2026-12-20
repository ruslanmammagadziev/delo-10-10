// Переходы между настоящими террасами нижней улицы. Прыжок и приземление рассчитывает Move.
window.KubachiRoofs=function({ctx,btn,row,wallet,panel,walkBar,data,save,ping,el}){
  const {T,S,scene,placeHero,setView,toast}=ctx;
  const group=new T.Group();group.name='terraceTrail';group.visible=false;scene.add(group);
  const hoop=new T.Mesh(new T.TorusGeometry(.86,.046,8,52),new T.MeshBasicMaterial({color:0xffc74a}));
  hoop.rotation.x=Math.PI/2;group.add(hoop);
  const star=new T.Mesh(new T.OctahedronGeometry(.32),new T.MeshStandardMaterial({color:0xffca53,emissive:0xac5700,metalness:.35,roughness:.27}));
  group.add(star);
  const takeoff=new T.Mesh(new T.BoxGeometry(2.38,.045,.21),new T.MeshBasicMaterial({color:0xffc74a}));
  group.add(takeoff);
  const next=[3,7,0,1,2,4,5,6];
  const trail=['lq4','lq5','lq6','lq7','lq8','lq9','lq10','lq11'];
  const wins=data.terraces ||= [];
  const places=[
    ['tower','Башня','Лестница'],['cafe_order','Мархарай','Кафе'],
    ['school_football','Школьный двор','Поле'],['wedding_dance','Свадьба','Танец'],
    ['history_call','Хроника Кубачи','Дела'],['kmb_work','Комбинат','Верстак'],
    ['spring_lid','Родник','Вода'],['shop_craft','Лавка мастера','Базар'],['bakery','Пекарня','Хлеб'],
    ['zipline_start','Зиплайн','Отель'],['golf_putt','Мини-гольф','3 лунки'],
    ['padel_play','Падел','Корт'],['football_play','Мини-футбол','Отель'],
    ['hotel_view','Смотровая','Отель'],['fire_pit','У костра','Отель']
  ];
  let active=null,clock=0;
  function menu(){
    panel('places',row(btn('board','‹ Задания','tag'),wallet())+
      '<article class="board"><small>Свободная прогулка</small><h2>Куда пойдём?</h2>'+
      btn('geo','Карта Кубачи<b>Рельеф и улицы · 3D</b>','item')+
      '<div class="town-line">Приключения</div>'+
      btn('roof-trail','Старый квартал<b>'+(data.trailBest?data.trailBest.toFixed(1)+' с':'7 прыжков · 200 ✦')+'</b>','item')+
      btn('roof','С крыши на крышу<b>'+wins.filter(Boolean).length+' / 8</b>','item')+
      btn('runs','Убежать от пальтара<b>11 трасс</b>','item')+
      places.map(([id,label,hint],i)=>(i===0?'<div class="town-line">По селу</div>':i===9?'<div class="town-line">Горный отель</div>':'')+btn('visit'+i,label+'<b>'+hint+'</b>','item')).join('')+
      '<p>Пробел — прыжок, Shift — бег, F или Enter — действие. На телефоне потяни джойстик до края для разбега.</p></article>','p1');
  }
  function visit(i){
    const [id,label]=places[i];
    const hotel=['zipline_start','golf_putt','padel_play','football_play','hotel_view','fire_pit'].includes(id);
    if(hotel){S.onFoot=true;ctx.loadRegion('hotel','kubachi');}
    const sp=S.region.spots.find(s=>s.id===id);
    setView(null);panel('walk',walkBar());
    if(!sp){toast('Место недоступно',2200);return;}
    S.level=sp.level||'ground';
    const yaw=sp.ry??(id==='tower'?-2.5:id==='zipline_start'?S.region.zipline.heading:Math.PI);
    placeHero(sp.x,sp.z,yaw,yaw);S.vx=S.vz=0;
    if(sp.level==='top')S.py=sp.y;
    toast(label+' · '+(sp.action||sp.label||'Действие')+' · F',2900);
  }
  function bar(){
    if(!active)return;
    el.innerHTML=walkBar()+'<div class="roof-panel">'+
      btn('roof-retry','↻  '+(active.run?'Квартал ':'Крыша ')+(active.i+1)+(active.run?' / 7':' / 8'),'tag')+
      (active.won?btn('roof-next',active.run?'Ещё раз':'Дальше ›','main'):'')+
      btn('roof-done','Гулять','tag')+'</div>';
  }
  function start(i=next.findIndex((n,k)=>!wins[k]),run=null,landed=false){
    if(i<0)i=0;
    const h=S.region,chain=run?{from:trail[i],to:trail[i+1]}:h.places.lowerQuarter.chains[next[i]],boxes=h.moveColliders();
    const from=boxes.find(c=>c.id===chain.from),to=boxes.find(c=>c.id===chain.to);
    const yaw=Math.atan2(to.x-from.x,to.z-from.z);
    if(!landed){
      setView(null);panel('walk',walkBar());S.level='ground';
      placeHero(from.x,from.z,yaw,yaw);
      S.py=from.y1;S.vx=S.vz=0;S.manualT=1.2;S.resetFeet=true;
    }
    active={i,to,from,run,won:false,jumped:false};
    group.position.set(to.x,to.y1+.095,to.z);group.visible=true;
    takeoff.visible=!!run;
    if(run){
      const dist=from.w*.5-.46;
      takeoff.rotation.y=yaw;
      takeoff.position.set(from.x-to.x+Math.sin(yaw)*dist,from.y1-to.y1+.037,from.z-to.z+Math.cos(yaw)*dist);
    }
    bar();
    if(!landed)toast(run?'С разбега прыгай с золотой полосы':'Разбегись и прыгни с края к золотой метке',2900);
  }
  function stop(){active=null;group.visible=false;}
  function tick(dt){
    if(!active)return;
    if(S.rid!=='kubachi'||S.firstDayBlocked||S.mode!=='walk'){stop();return;}
    clock+=dt;star.position.y=1+.14*Math.sin(clock*3);star.rotation.y=clock*2;
    const st=S.freeStep,{to,from,i,run}=active;
    if(!st||active.won)return;
    if(run&&!S.paused&&(run.time||S.walking||!st.grounded)){
      run.time+=dt;
      // На следующей крыше мягко доворачиваем камеру вдоль улицы.
      if(st.grounded&&st.onId===from.id&&S.walking&&S.manualT<=0){
        const diff=Math.atan2(to.x-S.px,to.z-S.pz)-S.yaw;
        const ang=Math.atan2(Math.sin(diff),Math.cos(diff));
        if(Math.abs(ang)<.48)S.yaw+=ang*(1-Math.exp(-5*dt));
      }
    }
    if(st.vy>1&&!st.grounded)active.jumped=true;
    if(st.grounded&&active.jumped&&(st.onId===to.id||
      (Math.abs(S.py-to.y1)<.12&&Math.hypot(S.px-to.x,S.pz-to.z)<2.1))){
      if(run&&i+2<trail.length){ping();start(i+1,run,true);return;}
      active.won=true;group.visible=false;
      if(run){
        const first=!data.trailBest;
        if(first){data.silver+=200;S.town.earn();}
        data.trailBest=Math.min(data.trailBest||Infinity,run.time);
        save();ping();bar();
        toast('Квартал пройден за '+run.time.toFixed(1)+' с'+(first?' · +200 серебра':' · Рекорд '+data.trailBest.toFixed(1)+' с'),3800);
        return;
      }
      const earned=!wins[i];wins[i]=true;
      if(earned){data.silver+=90;S.town.earn();save();}
      ping();bar();toast(earned?'Приземление! +90 серебра':'Отличный прыжок!',2500);
    }else if(Math.hypot(S.px-from.x,S.pz-from.z)>24){stop();el.innerHTML=walkBar();}
  }
  function click(id){
    if(id==='places')menu();
    else if(id==='roof-trail')start(0,{time:0});
    else if(id.startsWith('visit'))visit(+id.slice(5));
    else if(id==='roof')start();
    else if(id==='roof-retry'&&active)start(active.i,active.run);
    else if(id==='roof-next'&&active)active.run?start(0,{time:0}):start((active.i+1)%next.length);
    else if(id==='roof-done'){stop();el.innerHTML=walkBar();}
  }
  return {tick,click,bar,stop,get active(){return !!active;}};
};
