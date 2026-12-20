// Соседи, поручения и владения. Игровое время идёт только на прогулке.
window.KubachiTown=function({ctx,people,btn,row,el,panel,data,save,ping,wallet,mode,walkBar,home,craft,board}){
  const {T,S,scene,setView,placeHero,toast}=ctx;
  const d=data.town ||= {level:[0,0,0],count:0,bank:0,order:null,seconds:0,trust:[0,0,0]};
  const sites=[
    {name:'Фруктовая лавка',x:22.8,z:-9.2,price:200,rent:20,desc:'Свежие фрукты для гостей. На втором уровне у окон появятся цветы и огни.'},
    {name:'Лавка мастера',x:7.5,z:-11.35,price:370,rent:35,desc:'Здесь можно делать серебряные броши. Улучшение добавит цветы и праздничное освещение.'},
    {name:'Гостевой дом',x:85,z:-6,price:640,rent:60,desc:'Доход от размещения гостей. На втором уровне откроется веранда. Твой личный дом стоит рядом.'}
  ];
  const residents=[
    {name:'Расул',role:'Садовод',model:2,go:[0,1,2],work:['Разбираю яблоки','Зашёл за весами','Несу фрукты к чаю'],
      requests:['Отдай мастеру яблоки. Он опять с утра за работой и про обед забыл.','Передай фотографу корзину груш. Пусть хоть раз снимет их до того, как съест.']},
    {name:'Ахмед',role:'Ювелир',model:3,go:[1,2,0],work:['Открываю лавку','Показываю чеканку','Выбираю абрикосы'],
      requests:['Отнеси фотографу этот кувшин. Только держи за ручку, я его час полировал.','Верни садоводу весы. Теперь у него точность как у ювелира.']},
    {name:'Камиль',role:'Фотограф',model:4,go:[2,0,1],work:['Снимаю музей','Фотографирую прилавки','Отбираю кадры с мастером'],
      requests:['Покажи садоводу фото его сада. С высоты он похож на зелёный ковёр.','Занеси мастеру свадебный снимок. Невеста говорит, что брошь видна даже издалека.']}
  ];
  const gifts=['Блюдо с фруктами','Самовар','Старинный фотоаппарат'];
  const stops=[[21.9,-7.68],[7.55,-9.56],[14.6,-8.33]],where=['у фруктов','у мастера','у музея'];
  const memory=KubachiMemory(data);
  const traffic=KubachiTraffic(ctx,people),passers=KubachiPassers(ctx,people,traffic,(i,lines)=>{
    const before=data.silver,line=memory.talk(i,lines);
    if(before!==data.silver){ping();const coin=el.querySelector('.coin b');if(coin)coin.textContent=data.silver;}
    visits.met('road'+i);save();return line;
  });
  const visits=KubachiVisits({ctx,memory,residents,passers,btn,row,el,panel,wallet,mode,save,ping,data,people,travel});
  const names=Object.fromEntries(passers.actors.map(p=>[p.i,p.name]));
  const pigeons=KubachiPigeons(ctx,traffic);
  const stories=KubachiStories({memory,ctx,people,traffic,btn,row,el,panel,wallet,data,save,ping,travel,mode,earn});
  const parcel=KubachiParcels(ctx);
  const estate=KubachiEstate(T,scene);
  const group=new T.Group();group.name='kubachi:neighbors';scene.add(group);
  const phase=()=>Math.floor(d.seconds/52)%3;
  const part=()=>['Утро','День','Вечер'][phase()];
  function setLight(){
    ctx.live.weather.time([9.5,16,19.5][phase()]);
    S.dnToggle?.refresh();
  }
  setLight();
  const neighbors=residents.map((r,i)=>{
    const npc=people?.neighbor(r.model,KubachiAtlas.face(r.model,'square'+i));
    if(!npc)return null;
    group.add(npc.root);npc.root.name=r.name;
    const [x,z]=stops[r.go[phase()]];
    npc.root.position.set(x,0,z);
    npc.root.rotation.y=.16*(i-1);
    return npc;
  });
  const token=new T.Mesh(new T.OctahedronGeometry(.26),new T.MeshBasicMaterial({color:0xffbf39,transparent:true,depthTest:false,depthWrite:false}));
  token.renderOrder=22;
  group.add(token);token.visible=false;
  const revenue=()=>d.level.reduce((sum,level,i)=>sum+level*sites[i].rent,0);
  const milestone=()=>d.count>=6?'Ковры, цветы и огни на площади':d.count>=3?'До выставки ковров ещё '+(6-d.count):d.count?'До огней у музея ещё '+(3-d.count):'Помоги соседу, чтобы украсить площадь цветами';
  function earn(){
    d.bank+=revenue();S.farm?.earn();
  }
  function collect(){
    if(!d.bank)return;
    data.silver+=d.bank;d.bank=0;save();ping();hub();
  }
  function hub(){
    estate.refresh(d);
    const target=d.order?residents[d.order.to]:null;
    const orders=!people?'<p>Для встреч с соседями нужен загруженный 3D-персонаж. Перезагрузи игру.</p>':target?btn('town-route','Найти · '+target.name+'<b>+'+d.order.pay+' ✦</b>','item'):btn('town-friends','Соседи и отношения<b>›</b>','item');
    panel('town',row(btn('board','‹ Задания','tag'),wallet())+
      '<article class="board town"><small>Площадь · '+part()+'</small><h2>Моё село</h2>'+
      '<p>'+milestone()+' · '+Math.min(6,d.count)+' / 6</p>'+orders+
      btn('town-album','Истории села<b>'+stories.mark()+' / '+stories.total+'</b>','item')+
      btn('home','Мой дом<b>'+(data.farm?.cash?'Касса · '+data.farm.cash+' ✦':'Двор и комнаты')+'</b>','item')+
      '<div class="town-line">Бизнес · '+d.level.filter(Boolean).length+' / 3</div>'+
      sites.map((s,i)=>btn('town-site'+i,s.name+'<b>'+(d.level[i]?'Ур. '+d.level[i]:s.price+' ✦')+'</b>','item'+(d.level[i]?' owned':''))).join('')+
      '<p>'+(revenue()?'Каждое выполненное дело приносит в кассу ещё '+revenue()+' серебра.':'Купи лавку или гостевой дом, чтобы получать долю с выполненных дел.')+'</p>'+
      row(btn('town-square','На площадь','main'),btn('town-cash','Касса · '+d.bank+' ✦','sub',!d.bank))+
      (target?btn('town-friends','Все соседи','plain'):'')+'</article>','square');
  }
  function property(i){
    const s=sites[i],level=d.level[i],cost=level?Math.round(s.price*.75):s.price;
    const portrait=innerWidth<innerHeight, fov=portrait?Math.max(68,Math.min(85,77*.49*innerHeight/innerWidth)):54;
    S.region.camera.views.estate=i===2?
      {pos:[80,6.7,-20.9],target:[85,portrait?-.5:1,-4.6],fov:portrait?fov-8:44}:
      {pos:[s.x-1.9,4.8,s.z+8.35],target:[s.x,portrait?.1:1.4,s.z],fov};
    panel('site',row(btn('town','‹ Моё село','tag'),wallet())+
      '<article class="board"><small>'+(level?'Твоё владение · '+level+' / 2':'Дом и дело')+'</small><h2>'+s.name+'</h2><p>'+s.desc+'</p>'+
      '<p>В кассу за каждое дело · '+s.rent+' ✦ на первом уровне и '+s.rent*2+' ✦ на втором.</p>'+
      (level<2?row(btn('town-buy'+i,(level?'Улучшить':'Купить')+' · '+cost+' ✦','main',data.silver<cost)):'')+
      (level<2&&data.silver<cost?'<p>Не хватает '+(cost-data.silver)+' серебра.</p>':'')+
      row(btn('town-visit'+i,'Ко входу'),i===2&&level===2?btn('town-balcony','Балкон'):'',level?btn(['town-friends','craft','home'][i],['К соседям','За верстак','К себе домой'][i],'main'):btn('town-friends','Заработать','main'))+'</article>','estate');
  }
  function balcony(){
    if(d.level[2]<2)return;
    S.region.camera.views.balcony={pos:[84.8,4.45,-7.14],target:[65,2,-10.6],fov:67};
    panel('balcony',row(btn('town-site2','‹ Дом','tag'),btn('photo','Открытка','tag')),'balcony');
  }
  function buy(i){
    const level=d.level[i],cost=level?Math.round(sites[i].price*.75):sites[i].price;
    if(level>=2||data.silver<cost)return;
    data.silver-=cost;d.level[i]++;save();ping();estate.refresh(d);property(i);
  }
  function friends(){
    if(!people)return hub();
    const notes=memory.messages(names);
    panel('friends',row(btn('town','‹ Моё село','tag'),wallet())+
      '<article class="board town"><small>'+part()+' · Жизнь площади</small><h2>Соседи</h2>'+
      '<p>Соседи запоминают твои решения. За два поручения у одного человека получишь подарок для дома.</p>'+
      btn('town-book','Все жители · '+visits.all.length+'<b>В гости ›</b>','thread')+
      residents.map((r,i)=>{
        const t=memory.pending(i);
        return btn('town-find'+i,KubachiAtlas.portrait(r.model)+'<span>'+r.name+' · '+memory.status(i)+'<em>'+
          (t?'◆ '+t.title:r.work[phase()])+'</em><em>'+(memory.friend(i)?memory.benefits[i]:memory.angry(i)?'Можно помириться':r.role+' · '+d.trust[i]+' поруч.')+
          '</em></span><b>'+(d.order?.to===i?'Передать':'На площадь')+'</b>','item contact');
      }).join('')+
      '<p>Зайди в гости или встреть соседа на площади. Загляни в «Память», чтобы вспомнить прошлые встречи.</p>'+
      '<div class="town-line">Передай привет</div><p>'+(notes.length?notes.join('<br>'):'Заговори с прохожим дважды. У него может быть просьба к знакомому.')+'</p>'+
      row(btn('town-square','На площадь','main'))+'</article>','square');
  }
  function travel(x,z,ry){
    setView(null);placeHero(x,z,ry,ry);S.pitch=0;S.vx=S.vz=0;
    panel('walk',walkBar());ctx.snap();
  }
  function find(i){
    const p=neighbors[i]?.root.position;
    if(!p)return;
    travel(p.x,p.z+1.58,Math.PI);
    chat(i);
  }
  function visit(i){
    const s=sites[i],sign=i===2?-1:1;
    travel(s.x,s.z+1.45*sign,i===2?0:Math.PI);
  }
  let meeting=-1;
  function portrait(i){
    const r=residents[i];
    return '<div class="person-line">'+KubachiAtlas.portrait(r.model)+'<div><small>'+r.role+' · '+memory.status(i)+'</small><h2>'+r.name+'</h2></div></div>';
  }
  function show(i,body){
    const p=neighbors[i].root.position;
    meeting=i;
    neighbors[i].root.rotation.y=.08;
    const narrow=innerWidth<760&&innerHeight>540;
    S.region.camera.views.meet=narrow?
      {pos:[p.x+.11,p.y+1.55,p.z+1.31],target:[p.x,p.y+1.1,p.z],fov:60}:
      {pos:[p.x+.23,p.y+1.54,p.z+1.42],target:[p.x+Math.min(.59,.22*innerWidth/innerHeight),p.y+1.32,p.z],fov:40};
    panel('meet',row(btn('town-resume','‹ К прогулке','tag'),wallet())+
      '<article class="board conversation">'+portrait(i)+body+'</article>','meet');
  }
  function chat(i){
    const n=residents[i],p=memory.people[i],t=memory.pending(i),angry=memory.angry(i);
    const trust=d.trust[i],type=trust%2,pay=95+15*Math.min(trust,5);
    const gift=trust>=2?'Дома · '+gifts[i]:'До подарка · '+trust+' / 2';
    const order=d.order,canDeliver=order?.to===i;
    const intro=canDeliver?'Это мне? Спасибо, уже заждались.':order?'Тебя ждёт '+residents[order.to].name+'.':
      angry?['Пока без заказов. Хочешь помириться? Отнеси яблоки без оплаты.','Сначала давай помиримся. Отнесёшь мой свёрток просто так?','По работе пока тишина. Поможешь разнести фотографии без оплаты?'][i]:n.requests[type];
    const reply=canDeliver?btn('town-deliver',order.peace?'Передать и помириться':'Передать · +'+order.pay+' ✦','main'):
      order?btn('town-resume','Продолжить путь','main'):
      btn('town-accept',angry?'Помочь без оплаты':'Взяться · +'+pay+' ✦','main');
    show(i,(p.log.length?'<p class="recall">'+p.log[0]+'</p>':'')+
      (t?btn('town-story','Поговорить · '+t.title+'<b>›</b>','thread'):'')+
      '<p>'+intro+'</p>'+row(reply,btn('town-history','Память'))+visits.links(i)+
      '<div class="footnote">'+gift+'</div>');
  }
  function history(){
    const i=meeting,log=memory.people[i].log;
    show(i,'<p>'+(memory.friend(i)?'Бонус друга · ':'При дружбе · ')+memory.benefits[i]+'</p>'+
      (log.length?log.map(s=>'<p class="recall">'+s+'</p>').join(''):'<p>Ваша история только начинается.</p>')+
      row(btn('town-next','Назад'),btn('town-friends','Все соседи','main')));
  }
  function story(){
    const i=meeting,t=memory.pending(i);
    if(!t)return chat(i);
    show(i,'<div class="town-line">'+t.title+'</div><p>'+t.text+'</p>'+
      t.options.map(([label,pay],n)=>btn('town-pick-'+t.id+'-'+n,label+(pay?' · +'+pay+' ✦':''),'thread')).join('')+
      row(btn('town-next','Решить позже','plain')));
  }
  function choose(id){
    const [,,key,num]=id.split('-'),i=meeting;
    const outcome=memory.choose(i,key,Number(num));
    if(!outcome)return;
    save();ping();
    const {line,other,next,pay}=outcome;
    show(i,'<p>'+line+(pay?' +'+pay+' ✦':'')+'</p>'+
      (other!=null?'<p class="recall">'+residents[other].name+' · '+memory.status(other)+'<br>'+memory.people[other].log[0]+'</p>':'')+
      (next!=null?btn('town-find'+next,'Узнать, что скажет '+residents[next].name+'<b>›</b>','thread'):'')+
      row(btn('town-next','К разговору'),btn('town-resume','Гулять','main')));
  }
  function resume(){
    setView(null);panel('walk',walkBar());
  }
  function accept(){
    if(d.order||meeting<0)return;
    const i=meeting,trust=d.trust[i];
    const peace=memory.angry(i);
    d.order={from:i,to:(i+1+trust%2)%3,pay:peace?0:95+15*Math.min(trust,5),peace};
    save();resume();
    const p=neighbors[d.order.to].root.position;
    S.ang=S.yaw=Math.atan2(p.x-S.px,p.z-S.pz);
  }
  function deliver(){
    if(!d.order||meeting!==d.order.to)return;
    const {from,pay}=d.order;
    if(d.order.peace){
      d.order=null;memory.forgive(from);save();ping();
      show(meeting,'<p>Посылка у меня. '+residents[from].name+' просит передать, что больше не держит обиды. Снова можно брать поручения.</p>'+
        row(btn('town-find'+from,'Зайти в гости','main'),btn('town-resume','Гулять')));
      return;
    }
    memory.remember(from,1,'Посылка дошла. Спасибо передаёт '+residents[meeting].name+'.');
    data.silver+=pay;d.trust[from]++;d.order=null;d.count++;
    earn();save();ping();estate.refresh(d);
    const news=({1:'У музея появились цветы.',3:'На площади зажглись огни.',6:'На балконе музея открылась выставка ковров!'})[d.count];
    const present=d.trust[from]===2;
    panel('receipt',row(btn('town','‹ Моё село','tag'),wallet())+
      '<article class="board"><small>Доверие · '+residents[from].name+' +1</small><h2>Доставлено! +'+pay+' ✦</h2><p>'+(news||'Доверие растёт. За следующее поручение от этого соседа получишь '+(95+15*Math.min(5,d.trust[from]))+' серебра.')+(present?' Дома тебя ждёт подарок — '+gifts[from].toLowerCase()+'.':'')+'</p>'+
      row(btn('town-next','Ещё дело','main'),present?btn('home','Домой'):btn('town-resume','Гулять'))+'</article>','square');
  }
  function nearest(cand){
    if(S.course||S.rid!=='kubachi'||S.level!=='ground')return;
    neighbors.forEach((n,i)=>{
      if(!n)return;
      const p=n.root.position;
      cand('town',i,p.x,p.y,p.z,2,'Поговорить · '+residents[i].name);
    });
    passers.nearest(cand);visits.nearest(cand);
    sites.forEach((s,i)=>cand('estate',i,s.x,0,s.z,1.85,s.name));
  }
  function action(kind,i){
    if(S.course||S.busy||mode()!=='walk')return;
    for(const k in ctx.keys)ctx.keys[k]=false;
    if(kind==='door')return visits.visit(i,false,true);
    if(kind==='passer')return passers.phrase(i);
    if(kind==='town')chat(i);else property(i);
  }
  let last=d.seconds,greetAt=0,poseTime=0;
  const origin=new T.Vector3(),screen=new T.Vector3();
  const bodies=[];
  function update(dt,cam){
    poseTime+=dt;people?.tick(poseTime);
    const here=S.rid==='kubachi';
    estate.root.visible=group.visible=here;
    S.carryParcel=!!(here&&d.order&&mode()==='walk'&&S.mode==='walk'&&!S.course&&!S.sitting&&!S.busy&&!S.inShop&&!S.dance&&!S.golf&&!S.look&&!S.view&&!S.flags.jug);
    parcel(S.carryParcel?d.order.from*2+d.trust[d.order.from]%2:-1);
    const free=here&&!S.course&&mode()==='walk';
    bodies.length=0;
    traffic.setActive(free);pigeons.root.visible=passers.group.visible=free;
    if(!free)stories.step(dt,cam,false,false,[]);
    if(!here)return;
    const walking=mode()==='walk'&&!S.course&&!S.busy&&!S.view&&!S.sitting&&!S.dance&&!S.zip&&!S.climb&&!S.inShop&&!S.golf;
    const crowd=passers.actors.map(n=>n.root.position).concat(neighbors.filter(Boolean).map(n=>n.root.position));
    if(free)stories.step(dt,cam,!S.roofs?.active&&!S.farm?.active,walking&&!S.paused,crowd);
    if(walking&&!document.hidden&&!S.farm?.locked){
      passers.step(dt,stories.active);
      traffic.step(dt,crowd);
      pigeons.step(dt);
      const prev=phase();
      d.seconds+=dt;
      if(prev!==phase()){
        save();
        setLight();
        toast(part()+' · Соседи отправились по делам',2300);
      }
    }
    // Пешеходы меняют положение каждый кадр. В сетку попадают только
    // ближайшие, чтобы не пересобирать статические коллизии при ходьбе.
    if(free && !S.farm?.room){
      const add=(p,r)=>{
        if(!p||Math.abs(p.x-S.px)>14||Math.abs(p.z-S.pz)>14)return;
        bodies.push({type:'circle',x:p.x,z:p.z,r,y0:p.y-.12,y1:p.y+1.55,id:'person',stand:false});
      };
      for(const p of crowd)add(p,.235);
      for(const n of S.region.npcs)if(n.root?.visible&&!n.paw)add(n.root.position,.22);
    }
    const target=d.order?.to;
    const guide=el.querySelector('.town-guide');
    token.visible=false;
    if(guide&&(!walking||target==null))guide.hidden=true;
    if(Math.hypot(S.px-14,S.pz+8)>65&&mode()==='walk'&&target==null){group.visible=false;return;}
    neighbors.forEach((n,i)=>{
      if(!n)return;
      const p=n.root.position,dx=S.px-p.x,dz=S.pz-p.z,dist=Math.hypot(dx,dz);
      const stop=residents[i].go[phase()],[tx,tz]=stops[stop];
      // Дальняя дорожка позволяет встречным прохожим разойтись.
      const x=tx-p.x, lane=stop===1&&x<0?1.4*Math.min(1,Math.abs(x)/3):0;
      const z=tz-p.z+lane,len=Math.hypot(x,z);
      let speed=0;
      if(walking&&dist<2.25&&S.mode==='walk'){
        n.root.rotation.y=Math.atan2(dx,dz);
      }else if(walking&&len>.07){
        speed=Math.min(len/Math.max(dt,.001),1.24);
        p.x+=speed*dt*x/len;p.z+=speed*dt*z/len;
        n.root.rotation.y=Math.atan2(x,z);
      }else if(mode()!=='meet')n.root.rotation.y=.22*Math.sin(i*2+d.seconds*.88);
      p.y=S.region.ground(p.x,p.z);
      if(walking&&dist<3.6&&S.mode==='walk'&&d.seconds>=greetAt&&memory.people[i].log.length){
        greetAt=d.seconds+22;
        const phrase=memory.angry(i)?'Нам надо поговорить.':memory.pending(i)?'Есть минутка? Тут такое дело…':
          memory.friend(i)?['Тебе яблоки отложил!','Заходи за верстак, поработаем!','А вот и мой любимый водитель!'][i]:'Давно не виделись!';
        ctx.bubble(()=>({x:p.x,y:p.y+2.03,z:p.z}),phrase,residents[i].name,2100);
      }
      n.anim?.update(dt,{speed,idle:speed===0,waving:!memory.angry(i)&&walking&&dist>2.4&&dist<4.2&&S.mode==='walk'});
      if(mode()==='meet'&&meeting===i){
        const head=n.anim.bones.head;
        head.rotation.y*=.21;
        head.rotation.x=head.rotation.x*.3+(memory.angry(i)?.09:0);
      }
      if(walking&&i===target){
        token.visible=true;token.position.set(p.x,p.y+2.28+.08*Math.sin(d.seconds*4),p.z);
        token.rotation.y=d.seconds*2;
        if(guide){
          guide.hidden=false;
          cam.updateMatrixWorld();
          origin.set(S.px,S.py+.5,S.pz).project(cam);
          screen.copy(p).project(cam);
          const a=screen.z>1?Math.PI:Math.atan2((screen.x-origin.x)*innerWidth,(screen.y-origin.y)*innerHeight);
          const direction='↑↗→↘↓↙←↖'[(Math.round(4*a/Math.PI)+8)%8];
          const text=(dist>2?direction+'  ':'')+residents[i].name+' · '+(len>.3?'в пути':where[stop])+' · '+Math.round(dist)+' м';
          if(guide.textContent!==text)guide.textContent=text;
        }
      }
    });
    if(walking&&d.seconds-last>12){last=d.seconds;save();}
  }
  function route(){
    if(!d.order||!people)return;
    if(mode()==='walk'){
      if(S.mode==='drive'||S.busy||S.view||S.climb||S.sitting||S.dance||S.course||S.zip||S.golf)return;
      const to=d.order.to,p=neighbors[to].root.position;
      if(Math.hypot(S.px-p.x,S.pz-p.z)<2)return chat(to);
      toast('Ищи золотой ромб над головой. Подойди и нажми F.',2600);return;
    }
    travel(15.6,-5.15,Math.PI);
  }
  function click(id){
    if(visits.click(id))return;
    const num=Number(id.slice(-1));
    if(id.startsWith('town-pick-')&&mode()==='meet')return choose(id);
    if(id==='town-story')return story();
    if(id==='town-history')return history();
    if(id==='town-album')return stories.albumPanel();
    if(id==='town-surprise')return stories.launch();
    if(id.startsWith('town-replay'))return stories.launch(num);
    if(id.startsWith('town-buy'))return buy(num);
    if(id.startsWith('town-site'))return property(num);
    if(id.startsWith('town-visit'))return visit(num);
    if(id.startsWith('town-find'))return find(num);
    const actions={'town-balcony':balcony,'town':hub,'town-square':()=>{travel(15.6,-5.15,Math.PI);},
      'town-cash':collect,'town-route':route,'town-friends':friends,'town-resume':resume,
      'town-next':()=>chat(meeting),'town-accept':accept,'town-deliver':deliver};
    actions[id]?.();
  }
  estate.refresh(d);
  return {memory,visits,update,nearest,action,click,earn,bodies,honk:stories.honk,safeSpeed:traffic.safeSpeed};
};
