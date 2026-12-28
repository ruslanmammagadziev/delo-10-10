// The selected vehicle is lent to the bay for a single visit. No ownership
// changes hands. For a group, only the customer gets a service entry.
globalThis.KubachiServiceDeal=(()=>{
  const items=[{key:'service',title:'Ключ на десять',caller:'Ахмед',place:'Выездной сервис',minutes:3,reward:310,
    intro:'Капот открой. Мотор я послушаю. Стук в багажнике? Это я ключ там оставил.',
    roles:['Заказчик','Механик','Диагност','Мастер смены']}];
  const bay=[-211,-10],place=(u,w,a=0)=>[bay[0]+u,bay[1]+w,a];
  const starts=[place(2.9,-1.62,2.4),place(2.93,1.56,-2.36),place(-1.7,-1.85,.76),place(-1.76,1.83,-.75)];
  const bench=place(0,4.14),boot=place(-3,0);
  const variants=[
    ['На панели тусклый свет, стартер щёлкает. На контакте зелёный налёт.','Клемма','Щётка','Масло','Воздух','Контакт зачищен.'],
    ['Двигатель греется. От патрубка к земле тянется мокрый след.','Патрубок','Хомут','Щётка','Провод','Патрубок снова держит давление.'],
    ['При запуске слышен свист, под шкивом крошки резины.','Ремень','Ремень','Хомут','Масло','Привод натянут.'],
    ['Шины тихо шипят. Заднее колесо осело.','Колесо','Заплатка','Хомут','Клемма','Давление держится.'],
    ['На стекло не попадает вода. Бачок пустой, а насос жужжит.','Бачок','Омывайка','Провод','Ремень','Снова видно дорогу.']
  ];
  function start(g,now){
    g.customer??=g.members[0];g.model??=0;
    g.issue=(g.model===11?3+g.seed%2:g.seed%5);
    g.since=now;g.errors=0;g.ok=0;g.last=-1;
  }
  function view(g,i,players,now){
    const u=players[i],v=variants[g.issue],active=players.map((p,n)=>!p.away?n:-1).filter(j=>j>=0);
    const hands=g.phase===4?0:g.phase===3?g.ok:g.phase;
    const turn=active[hands%active.length];
    const mine=active.length===0||turn===i;
    const wheel=g.phase===3&&g.issue===3;
    const target=g.phase===1?boot:g.phase===2?bench:wheel?place(-1.35,1.96):place(2.85,0);
    const near=u&&!u.away&&u.car<0&&!u.inside&&!u.ride&&Math.hypot(u.x-target[0],u.z-target[1])<2.38;
    let title,detail,line='',actions=[];
    if(!g.phase){
      title='Поднять капот';detail='Подойди спереди. Сервис оплачивает автоклуб. Владелец получает ремонт, команда — гонорар.';
      actions=[['hood','Открыть капот']];
    }else if(g.phase===1){
      title='К багажнику';detail=v[0]+' Сверь у багажника.';
      line='Ахмед · За диагностику у нас отвечает тот, кто не потерял фонарик.';
      actions=[['read','Проверить']];
    }else if(g.phase===2){
      title='У верстака';detail=v[0];line=g.errors?'Ахмед · Этим ты мой чайник починишь. Попробуй ещё.':'';
      const offset=(g.seed>>>4)%3;
      actions=[0,1,2].map(n=>(n+offset)%3).map(j=>['part'+j,v[2+j]]);
    }else if(g.phase===3){
      title=['Клемма','Хомут','Натяжитель','Заднее колесо','Бачок'][g.issue]+' · '+g.ok+' / 3';
      detail=['Закрепи зачищенную клемму.','Затяни хомут на патрубке.','Отрегулируй натяжитель ремня.','Закрепи заднее колесо после заплатки.','Долей омывайку и закрепи бачок.'][g.issue]+' Затягивай в зелёной зоне.'+(active.length>1?' После оборота передай ключ.':'');
      const beat=Math.max(0,now-g.since)%2200;
      line=beat<800?(now-g.miss<950?(g.late?'Поздно! Ещё раз':'Рано! Следи за меткой'):'Жди зелёной зоны…'):beat<1970?'● Сейчас!':'Отпусти';
      actions=[['turn'+g.ok,'Затянуть']];
    }else{
      title='Приёмка';detail=v[5]+(g.issue===3?' Верни ключи хозяину у переднего бампера.':' Отдай ключи хозяину и закрой капот.');
      actions=[['test','Вернуть ключи']];
    }
    if(!mine)line='Сейчас работает '+items[0].roles[turn].toLowerCase()+'.';
    return {title,detail,line,actions:mine&&near?actions:[],x:target[0],z:target[1],r:2.38,
      meter:g.phase===3&&mine&&near?Math.max(0,now-g.since)%2200/2200:null,
      step:(g.phase+1)+' / 5',role:items[0].roles[i],spawn:starts[i]};
  }
  function step(g,{now,players,i,action}){
    if(i<0||!view(g,i,players,now).actions.some(a=>a[0]===action))return;
    if(g.phase===2&&action!=='part0'){g.errors++;return}
    if(g.phase===3){
      const beat=(now-g.since)%2200;
      if(beat<800||beat>=1970){g.errors++;g.late=beat>=1970;g.miss=now;g.since=now;return}
      if(++g.ok<3){g.since=now;return}
    }
    if(g.phase===4){
      g.end={title:'Ключ нашёлся',text:variants[g.issue][5]+' Ахмед расписался в бортовом журнале. А ключ на десять всё это время лежал у него в кармане.',
        reward:310-Math.min(120,g.errors*25),model:g.model};
      return;
    }
    g.since=now;g.phase++;
  }
  function scene({T,world,p,cam}){
    const root=new T.Group(),geo=new T.BoxGeometry(),mats=[],dark=0x303743;
    world.scene.add(root);
    function block(x,y,z,w,h,d,c){
      const mat=new T.MeshStandardMaterial({color:c,roughness:.65});
      mats.push(mat);
      const o=new T.Mesh(geo,mat);root.add(o);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;return o;
    }
    block(0,.82,4.14,2,.1,.76,0xb55c35);
    for(const a of [-1,1])for(const b of [-1,1])block(a*.84,.39,4.14+b*.28,.08,.8,.08,dark);
    for(let n=0;n<3;n++){
      const x=(n-1)*.63,color=[0xe7a843,0x317698,0xa13d2a][n];
      block(x,.97,4.14,.52,.2,.39,color);
      block(x,1.078,4.14,.54,.025,.41,0x201e1c);
      block(x,1.126,4.14,.542,.072,.414,color);
      for(const s of [-1,1]){
        block(x+s*.15,1.08,3.927,.052,.109,.024,0xc0c5bf);
        block(x+s*.09,1.19,4.14,.024,.062,.032,dark);
      }
      block(x,1.22,4.14,.203,.033,.038,0x201e1c);
    }
    const lens={closeup:true,eye:new T.Vector3(),aim:new T.Vector3(),fov:66};
    const release=()=>{if(p.errandView===lens)delete p.errandView};
    function tick(g,i,players,now){
      const [x,z]=bay,y=world.ground(x,z);
      root.visible=y!=null&&!p.inside&&Math.hypot(p.x-x,p.z-z)<54;
      if(!root.visible){release();return []}
      root.position.set(x,y,z);
      if(g.phase===3&&g.issue===3&&Math.hypot(p.x-x+1.35,p.z-z-1.96)<2.38){
        lens.eye.set(x-1.94,y+.81,z+2.55);lens.aim.set(x-1.32,y+.39,z+.80);p.errandView=lens;
      }else if(g.phase===3&&g.issue!==3&&Math.hypot(p.x-x-2.85,p.z-z)<2.38){
        lens.eye.set(x+2.86,y+2.95,z+(p.z<z?.73:-.73));
        lens.aim.set(x+1.36,y+.84,z);p.errandView=lens;
      }else release();
      const crew=[];
      if(world.orderCar(g.model))crew.push({x,z,car:g.model,a:0,parked:true,hood:g.phase>0&&!(g.issue===3&&g.phase>=3),inside:0,look:2,paint:g.color||0,speed:0,pid:'service-bay'});
      if(players.filter(q=>!q.away).length<2)crew.push({x:x-.5,z:z+2.25,a:-1.38,car:-1,inside:0,look:2,profile:2,pid:'service-master',speed:0});
      return crew;
    }
    return {tick,dispose(){release();world.scene.remove(root);geo.dispose();mats.forEach(m=>m.dispose())}};
  }
  return {items,start,view,step,scene};
})();
