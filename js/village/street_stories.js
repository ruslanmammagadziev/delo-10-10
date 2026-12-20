// Случайные уличные истории. Мир не останавливается, любую встречу можно пропустить.
window.KubachiStories=function({memory,ctx,people,traffic,btn,row,el,panel,wallet,data,save,ping,travel,mode,earn}){
  const {T,S,scene,driver,hero,toast}=ctx;
  const album=data.stories ||= {wins:[0,0,0,0,0],previous:-1};
  const titles=['Перепись овец','Абрикосовый дождь','Шапка улетела!','Барабанщик','Свадебный гудок','Котёнок в траве','Один дубль','Музыкант без зурны','Кто проехал?','Чужая коробка','Горное эхо'];
  while(album.wins.length<titles.length)album.wins.push(0);
  if(album.complete==null)album.complete=album.wins.slice(0,5).every(Boolean);
  const endings=['Пастух доволен. Сам он каждый раз засыпает на четвёртой овце.',
    'На компот хватит! Одну штуку Расул всё-таки припрятал для тебя.',
    'Нашлась! Хозяин теперь обещает пришить к ней шнурок.',
    'Музыкант уже записал тебя в ансамбль. Репетиция после чая!',
    'Свадьба отвечает гудками. Тебя уже посчитали родственником!',
    'Рыжик увязался за тобой до самого дома. Загляни во двор и позови его!',
    'Видео приняли! Правда, Камиль снимал себя. Зато ни разу не тряхнуло.',
    'Зурна нашлась в футляре у барабанщика. А музыкант всё-таки успел на первую мелодию!',
    'Точно! Водитель кивает и передаёт привет всему твоему дому.',
    'Всё на месте. В этот раз на свадьбе играют на струнах и едят чуду.',
    'Из-за скалы высунулся Ильяс. Вот кто изображал эхо!'];
  const awards=[80,105,95,120,75,115,145,190,90,165,115],rand=n=>Math.floor(Math.random()*n);
  const mark=()=>album.wins.filter(Boolean).length;
  const root=new T.Group();root.name='street:stories';scene.add(root);
  const ui=document.createElement('aside');ui.id='street-story';ui.hidden=true;document.body.append(ui);
  const sphere=new T.SphereGeometry(1,12,8),cube=new T.BoxGeometry(),mats=new Map();
  const gold=0xf7b434,ink=0x283b49;
  function part(parent,color,x,y,z,w,h,d,g=sphere){
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.81}));
    const o=new T.Mesh(g,mats.get(color));
    o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;parent.add(o);return o;
  }
  function flockMember(black){
    if(S.cast){
      const {root:sheep,legs}=S.cast.animal('mtn_sheep',black);
      root.add(sheep);return {sheep,legs};
    }
    const sheep=new T.Group(),fur=black?0x28232b:0xfff1cd,face=black?0x493431:0xa46c45;
    const legs=[];
    part(sheep,fur,0,.47,0,.335,.35,.46);
    for(let i=0;i<7;i++)part(sheep,fur,.21*Math.cos(i*1.9),.57+.106*Math.sin(i*3.9),.284*Math.sin(i*1.9),.164,.168,.185);
    part(sheep,face,0,.55,.386,.224,.24,.216);
    part(sheep,fur,0,.73,.36,.238,.112,.17);
    for(const s of [-1,1]){
      part(sheep,face,s*.242,.62,.37,.108,.052,.051).rotation.z=-s*.42;
      part(sheep,0xffffff,s*.085,.6,.572,.042,.056,.024);
      part(sheep,0x17161c,s*.085,.6,.593,.024,.034,.014);
      for(const z of [-.23,.23])legs.push(part(sheep,0x4c352a,s*.155,.174,z,.088,.334,.095,cube));
    }
    part(sheep,gold,0,.344,.43,.067,.074,.07);
    root.add(sheep);return {sheep,legs};
  }
  const flock=Array.from({length:6},(_,i)=>flockMember(i<3));
  const fruits=Array.from({length:5},()=>{
    const o=new T.Group();root.add(o);
    part(o,0xf68622,0,.22,0,.259,.232,.253);
    part(o,0x589629,.123,.464,0,.135,.054,.079).rotation.z=.46;
    const ring=new T.Mesh(new T.TorusGeometry(.44,.032,6,22),new T.MeshBasicMaterial({color:0xffdc74}));
    ring.rotation.x=Math.PI/2;o.add(ring);return o;
  });
  const hat=new T.Group();root.add(hat);
  part(hat,0x9b243d,0,0,0,.38,.221,.39);
  part(hat,0x521629,0,-.115,.087,.391,.057,.45);
  part(hat,gold,0,.214,0,.06,.043,.061);
  const drum=people?.neighbor(7);
  if(drum){
    root.add(drum.root);
    const drumBody=part(drum.root,0xaa3725,0,.926,.315,1,1,1,new T.CylinderGeometry(.252,.248,.341,18));
    for(const y of [-.17,.17])part(drumBody,0xffdc9e,0,y,0,1,1,1,new T.CylinderGeometry(.26,.26,.034,18));
    for(let i=0;i<9;i++)part(drumBody,gold,.253*Math.sin(i*.698),0,.253*Math.cos(i*.698),.015,.34,.014,cube);
  }
  const bouquet=new T.Group();root.add(bouquet);
  for(const s of [-1,0,1]){
    const y=s?.9:1.22;
    part(bouquet,0xf9ddad,s*.18,y/2,0,.014,y+.06,.014,cube).rotation.z=-s*.37;
    part(bouquet,s?0xe8354b:0xfff9d6,s*.36,y,0,.24,.295,.24);
    part(bouquet,0xffcb85,s*.36,y-.3,0,.042,.048,.042);
  }
  const sparks=Array.from({length:34},(_,i)=>part(root,[0xffb425,0xff4957,0x23dbbb,0xfff8d9][i%4],0,0,0,.081,.118,.03,cube));
  let ac=null,ev=null,cooldown=6+Math.random()*4,queued=null;
  const btnS=(id,txt)=>'<button data-event="'+id+'">'+txt+'</button>';
  function sound(freq,duration=.145,kind='sine',sweep=null){
    if(!window.AudioContext)return;
    ac ||= new AudioContext();ac.resume().catch(()=>{});
    const osc=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
    osc.type=kind;osc.frequency.value=freq;
    if(sweep){
      osc.frequency.setValueAtTime(freq,t);osc.frequency.linearRampToValueAtTime(sweep,t+.095);
      osc.frequency.exponentialRampToValueAtTime(freq*.77,t+duration);
    }
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.066,t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(g).connect(ac.destination);osc.start(t);osc.stop(t+duration+.01);
  }
  // До первого нажатия идёт только отсчёт приглашения. Время на ответ
  // и последовательности звуков начинаются с открытия сообщения.
  const shortTitles=['Посчитай овец','Абрикосы Расула','Шапка улетела!','Барабанщик','Свадебный гудок','Котёнок в траве','Камиль · Съёмка','Попутчик','Кто проехал?','Чужая коробка','Горное эхо'];
  function reveal(open){
    ev.expanded=open;
    ui.className=open?'expanded':'compact';
    ui.querySelector('[data-event=toggle]').setAttribute('aria-expanded',String(open));
    ui.querySelector('#story-detail').hidden=!open;
  }
  function summary(text){
    const label=ui.querySelector('.story-label');
    if(label.textContent!==text)label.textContent=text;
  }
  function card(title,body,controls=''){
    ui.hidden=false;
    const label=ev.over||ev.offer?title:shortTitles[ev.id];
    ui.innerHTML='<button data-event="toggle" aria-controls="story-detail">'+
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M8 9h8m-8 4h5"/></svg>'+
      '<span class="story-label">'+label+'</span><span class="story-kicker">'+title+'</span><i aria-hidden="true"></i></button>'+
      btnS('close','×')+'<div id="story-detail"><div class="story-words">'+body+'</div>'+
      (controls?'<div class="story-buttons">'+controls+'</div>':'')+'</div><div class="story-clock"><i></i></div>';
    ui.querySelector('[data-event=close]').setAttribute('aria-label',ev.over?'Закрыть':'Пропустить');
    reveal(!!ev.expanded&&!ev.over&&!ev.dest&&!ev.called&&!ev.filming);
    if(ev.dest)summary('Ждут '+ev.goal[0]);
    if(ev.called)summary('Не трогайся');
    if(ev.filming)summary('Держи '+ev.lo+'–'+ev.hi+' км/ч');
  }
  // Случайные дорожные сцены привязаны к дороге, а не к направлению камеры.
  const extra=people?.neighbor(1),kitty=S.cast?.animal('roof_cat');
  if(extra){
    root.add(extra.root);
    const bag=part(extra.root,0x4d2e26,.239,.795,.043,.14,.657,.147,cube);
    for(const s of [-1,1])part(bag,0xf6d182,0,.334*s,0,1.041,.033,1.048,cube);
  }
  if(kitty)root.add(kitty.root);
  const goalRing=new T.Mesh(new T.RingGeometry(1.96,2.12,48),new T.MeshBasicMaterial({color:0xffdb79,side:T.DoubleSide,transparent:true,opacity:.86,depthWrite:false}));
  root.add(goalRing);goalRing.rotation.x=-Math.PI/2;
  const pennant=part(root,gold,0,0,0,.17,.31,.17,new T.OctahedronGeometry(1));
  const places=[['у пекарни',2,-4],['у школы',41,-58],['у комбината',66,-11],['на площади',17,-5],['у гостевого дома',80,-13]];
  const dist=p=>Math.hypot(S.px-p[1],S.pz-p[2]);
  const cycle=()=>!!ctx.getCar()?.cycle;
  const speed=()=>Math.abs(driver().S.v);
  function nextPlace(list){
    const possible=list.map(i=>places[i]).filter(p=>dist(p)>14&&dist(p)<118);
    return possible[rand(possible.length)];
  }
  function roadside(){
    const d=driver().S,f=Math.sin(d.ry),g=Math.cos(d.ry);
    for(const z of [13,10,8,6,4])for(const x of [-2.2,2.2,-1.45,1.45]){
      const u=S.px+z*f+x*g,v=S.pz+z*g-x*f;
      if(open(u,v)&&S.region.drive.drivable(u,v,0)&&!traffic.fleet.some(c=>Math.hypot(u-c.box.x,v-c.box.z)<3))
        return ['у обочины',u,v];
    }
  }
  function setGoal(p,who){
    ev.goal=p;
    const [,x,z]=p,y=S.region.drive.ground(x,z);
    goalRing.position.set(x,y+.095,z);goalRing.visible=true;
    pennant.position.set(x,y+2.4,z);pennant.visible=true;
    if(who){
      ev.actor=who;who.position.set(x,y,z);who.visible=true;
    }
  }
  function inSight(c,cam){
    if(c.cycle||!c.group.visible)return false;
    const p=c.group.position;
    if(Math.hypot(p.x-S.px,p.z-S.pz)>30||Math.abs(p.y-S.py)>5)return false;
    const screen=p.clone();screen.y+=1.67;screen.project(cam);
    return screen.z<1&&screen.z>0&&Math.abs(screen.x)<.89&&Math.abs(screen.y)<.84;
  }
  let lastCall=-Infinity;
  function phone(offer){
    lastCall=data.town.seconds;
    ev={id:11,end:32,t:0,source:'drive',offer};
    card(offer.title,offer.text,offer.options.map(([name,,pay],i)=>btnS('take'+i,name+' · '+pay+' ✦')).join(''));
  }
  function roadStart(id,cam){
    ev={id,end:22,t:0,done:0,source:'drive'};
    if(id===5||id===7){
      const stop=roadside(),to=id===7?nextPlace([1,3,4]):null;
      if(!stop||id===7&&!to){ev=null;cooldown=1.1;return;}
      ev.to=to;setGoal(stop,id===5?kitty.root:extra.root);
      card(titles[id],id===5?'Из травы слышно «мяу». Остановись рядом, только тихо!':'Музыкант голосует у дороги. Остановишься? Он переживает, что без него уже начали.');
    }
    if(id===6){
      ev.end=32;ev.lo=cycle()?7:12;ev.hi=cycle()?18:26;
      card('Камиль машет из окна','«Снимаю улицу одним дублем! Подержи '+ev.lo+'–'+ev.hi+' км/ч шесть секунд».',btnS('film','Мотор!'));
    }
    if(id===8){
      const c=traffic.fleet.filter(c=>inSight(c,cam)).sort((a,b)=>Math.hypot(a.box.x-S.px,a.box.z-S.pz)-Math.hypot(b.box.x-S.px,b.box.z-S.pz))[0];
      if(!c){ev=null;cooldown=2;return;}
      ev.other=c;ev.end=21;
      card('Кому передать привет?','У машины с золотым ромбом потерялся звук. Посмотри на кузов и запомни его. Будет вопрос!');
      pennant.visible=false;
    }
    if(id===9){
      ev.end=18;ev.guest=rand(2);
      card('Коробки перепутали',(cycle()?'Из сумки ':'Из багажника ') + (ev.guest?'слышно, как звенят струны. На крышке нарисован смычок.':'пахнет хлебом и тёплой тыквой. На крышке нарисовано десять кругов.')+' Где ждут эту посылку?',btnS('bread','Пекарня')+btnS('strings','Площадь'));
    }
    if(id===10){
      ev.end=25;ev.seq=Array.from({length:4},()=>rand(2));ev.play=-1;
      card('Эхо на перевале','В ущелье отзываются два голоса. Верни звуки в обратном порядке.',btnS('0','Низкий')+btnS('1','Высокий'));
    }
    if(ev){album.previous=id;queued=null;}
  }
  function roadButton(action){
    if(ev.offer){
      if(ev.dest||!/^take[01]$/.test(action))return;
      ev.side=Number(action.at(-1));ev.dest=true;ev.t=0;ev.end=88;
      setGoal(places[ev.offer.options[ev.side][1]]);
      card(ev.offer.title,'Ждут '+ev.goal[0]+'. Остановись в круге.');
      return;
    }
    if(action==='film'){
      ev.filming=true;
      card('Дубль первый','Набирай скорость…');return;
    }
    if(ev.id===5){
      if(action==='call'){
        sound(840);ev.called=true;ev.t=0;ev.end=8;
        card('Тихо, идёт…','Постой на месте. Котёнок обнюхивает колесо.');
      }else if(action==='food'){
        if(data.silver<5){card('Кошелёк пуст','Попробуй просто позвать.',btnS('call','Кис-кис!'));return;}
        data.silver-=5;return finish(true);
      }
    }else if(ev.id===7&&action==='lift'){
      ev.actor.visible=false;ev.actor=null;ev.dest=true;ev.t=0;ev.end=70;setGoal(ev.to);
      card('Свадьба без музыки','«Оставь меня '+ev.to[0]+'. Зурну-то я дома забыл!»');
    }else if(ev.id===8){
      return finish(+action===ev.other.type,'Нет, это '+carNames[ev.other.type]+'. Уже за поворотом!');
    }else if(ev.id===9){
      if((action==='strings')!==!!ev.guest)return finish(false,'Ни один музыкант не согласился играть на чуду. Коробки забрали.');
      ev.dest=true;ev.t=0;ev.end=64;setGoal(places[ev.guest?3:0]);
      card('Срочная посылка','Встречают '+ev.goal[0]+'.');
    }else if(ev.id===10&&ev.ready){
      sound(+action?740:225);
      if(+action!==ev.seq[3-ev.done])return finish(false,'Эхо вернулось с лишней нотой. Даже овцы оглянулись.');
      if(++ev.done===4)return finish(true);
      words('Верно · '+ev.done+' из 4');
    }
  }
  const carNames=['Седан','Универсал','Пикап','Свадебная','Шестёрка','4×4','Буханка','Восьмёрка'];
  function words(s){
    const p=ui.querySelector('.story-words');if(p.textContent!==s)p.textContent=s;
  }
  const forward=new T.Vector3();
  function roadTick(dt,cam,crowd){
    const {t,id,actor,goal}=ev,d=driver().S;
    if(id===6&&ev.filming){
      const v=Math.round(d.v*3.6);
      const ok=v>=ev.lo&&v<=ev.hi;
      ev.done=ok?ev.done+dt:Math.max(0,ev.done-1.28*dt);
      if(ev.done>=6)return finish(true);
      summary((ok?'В кадре':v<ev.lo?'Быстрее':'Медленнее')+' · '+Math.floor(ev.done)+'/6 с');
      words((ok?'В кадре':v<ev.lo?'Чуть быстрее':'Сбавь ход')+' · '+ev.lo+'–'+ev.hi+' км/ч · '+ev.done.toFixed(1)+' / 6 с');
    }
    if(id===8){
      if(!ev.asked)pennant.visible=true;
      const p=ev.other.group.position;
      pennant.position.set(p.x,p.y+2.9+.14*Math.sin(t*4),p.z);pennant.rotation.y=t*3;
      if(t>5&&!ev.asked){
        pennant.visible=false;ev.asked=true;
        const correct=ev.other.type;
        const answers=[correct,(correct+2+rand(2))%8,(correct+5+rand(2))%8];
        answers.push(...answers.splice(0,rand(3)));
        card('Опознание','Какая машина только что проехала с ромбом?',answers.map(i=>btnS(i,carNames[i])).join(''));
      }
    }
    if(id===10&&!ev.ready){
      const i=Math.floor((t-.46)/.83);
      if(i>=4){ev.ready=true;words('Теперь в обратном порядке!');}
      else if(i>=0&&i!==ev.play){ev.play=i;sound(ev.seq[i]?740:225,.26);words((ev.seq[i]?'Высокий':'Низкий')+' · '+(i+1)+' из 4');}
    }
    if(!goal)return;
    const distM=dist(goal);
    if(actor){
      const p=actor.position;
      actor.rotation.y=Math.atan2(S.px-p.x,S.pz-p.z);
      crowd.push(p);
      if(id===7)extra.anim.update(dt,{waving:true,speed:0,idle:true});
      if(id===5){
        kitty.head.rotation.z=.24*Math.sin(3*t);kitty.tail.rotation.z=.62*Math.sin(5*t);
        if(ev.called){
          if(speed()>.65||distM>5)return finish(false,'Шорох гравия спугнул котёнка. Он юркнул во двор.');
          const approach=Math.max(0,distM-(cycle()?1.28:2.45))*Math.min(1,t/2.6);
          const x=goal[1]+Math.sin(actor.rotation.y)*approach,z=goal[2]+Math.cos(actor.rotation.y)*approach;
          p.set(x,S.region.drive.ground(x,z),z);
          kitty.legs.forEach((l,i)=>l.rotation.x=(i===1||i===2?1:-1)*.36*Math.sin(t*12));
          if(t>2.7)return finish(true);
          return;
        }
      }
    }
    pennant.rotation.y=t*3;pennant.position.y=goalRing.position.y+2.21+Math.sin(t*4)*.16;
    if(distM<4.6&&speed()<.65){
      if(ev.dest)return finish(true);
      if(!ev.stopped){
        ev.stopped=true;
        if(id===5)card(titles[id],'Котёнок смотрит прямо на тебя. Как его выманить?',btnS('call','Кис-кис!')+btnS('food','Угостить · 5 ✦'));
        else card('Музыкант с пустым футляром','«Можешь подбросить? Мне надо '+ev.to[0]+'».',btnS('lift','Садись!'));
      }
    }else if(t>2.6){
      if(ev.stopped){ev.stopped=false;card(titles[id],'');}
      cam.getWorldDirection(forward);
      const angle=Math.atan2(forward.x,forward.z)-Math.atan2(goal[1]-S.px,goal[2]-S.pz);
      const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/Math.PI)+8)%8];
      summary(arrow+' '+Math.ceil(distM)+' м · '+goal[0]);
      words('Остановись '+goal[0]+' · '+arrow+' '+Math.ceil(distM)+' м'+(id===5?' · Не сигналь!':''));
    }
  }
  let lastSignal=-1e4;
  function honk(){
    if(performance.now()-lastSignal<330)return;
    lastSignal=performance.now();
    if(ev?.id===4&&ev.ready&&!ev.over){ui.querySelector('[data-event=horn]')?.click();return;}
    if(cycle())ctx.getCar().ring();else{sound(355,.23,'triangle');sound(442,.24,'triangle');}
    if(ev?.id===5&&ev.seen&&!ev.over)return finish(false,'Котёнок испугался и убежал под забор.');
    const c=traffic.fleet.find(c=>Math.hypot(c.box.x-S.px,c.box.z-S.pz)<12);
    if(c){c.greet=1.1;setTimeout(()=>{if(S.mode==='drive'&&!document.hidden&&mode()==='walk'&&!ev)sound(545,.18,'triangle');},410);}
  }
  function clear(){root.children.forEach(c=>c.visible=false);}
  function dismiss(){
    clear();ui.hidden=true;ev=null;cooldown=S.mode==='drive'?14+Math.random()*16:25+Math.random()*22;
  }
  clear();
  function finish(win,miss){
    if(!ev||ev.over)return;
    const id=ev.id;
    clear();ev.over=true;ev.t=0;ev.end=4.7;
    if(ev.offer){
      const result=win&&memory.deliverCall(ev.offer.i,ev.side);
      if(!result)return dismiss();
      earn();save();ping();
      const coin=el.querySelector('.coin');if(coin)(coin.querySelector('b')||coin).textContent=data.silver;
      card('+'+result.pay+' ✦  ·  '+ev.offer.title,result.line);
      return;
    }
    if(win){
      const bonus=id>=4&&memory?.friend(2)?30:0;
      const note=memory?.street(id)||'';
      const prize=awards[id]+bonus,full=!album.complete&&mark()===4&&!album.wins[id];
      if(full)album.complete=true;
      album.wins[id]++;data.silver+=prize+(full?300:0);earn();save();ping();
      const coin=el.querySelector('.coin');if(coin)(coin.querySelector('b')||coin).textContent=data.silver;
      card('+'+prize+' ✦  ·  Истории '+mark()+' / '+titles.length,endings[id]+note+(bonus?' Включая 30 ✦ от Камиля.':'')+(full?' Пять разных историй! Ещё +300 ✦.':''));
      sparks.forEach(s=>s.visible=true);
      ev.center=[S.px,S.py,S.pz];S.cheerT=.8;
    }else card(titles[id],miss||'Случай ушёл. Встретимся на другой улице!');
  }
  // Выбираем доступные точки впереди, проверяя рельеф и стены.
  function open(x,z){
    const h=S.region,y=h.ground(x,z);
    if(!Number.isFinite(y)||Math.abs(y-S.py)>1.8)return false;
    const p=h.collide(x,z,.41,y);
    return Math.hypot(x-p[0],z-p[1])<.071;
  }
  function zones(cam){
    const fwd=new T.Vector3();cam.getWorldDirection(fwd);
    const dir=Math.atan2(fwd.x,fwd.z);
    const out=[],screen=new T.Vector3();
    const narrow=innerWidth<innerHeight*.84;
    const rows=narrow?[3.65,2.48,4.82,6,1.6]:[4.3,2.84,5.76,1.65,7];
    for(const dist of rows)for(const side of [0,-1,1,-2,2,-3,3]){
      const offset=side*(narrow?1.11:1.54)+(dist===rows[1]?.47:0);
      const x=S.px+Math.sin(dir)*dist+Math.cos(dir)*offset;
      const z=S.pz+Math.cos(dir)*dist-Math.sin(dir)*offset;
      if(!open(x,z)||out.some(q=>Math.hypot(x-q.x,z-q.z)<1.01))continue;
      if([.25,.5,.75].some(k=>!open(S.px+(x-S.px)*k,S.pz+(z-S.pz)*k)))continue;
      screen.set(x,S.region.ground(x,z)+.5,z).project(cam);
      if(screen.z<1&&Math.abs(screen.x)<.88&&Math.abs(screen.y)<.8)
        out.push({x,z,dir});
    }
    return out;
  }
  const ground=p=>S.region.ground(p.x,p.z);
  function begin(id,cam){
    const spots=id===4?[]:zones(cam);
    if(spots.length<[4,5,5,1,0][id]){cooldown=1.6;return;}
    clear();
    const mid=spots[0];
    ev={id,t:0,end:23,over:false,mid,spots,done:0,source:S.mode};
    queued=null;album.previous=id;
    if(id===0){
      ev.end=17;ev.dark=rand(3)+1;
      const order=[...flock.slice(0,ev.dark),...flock.slice(3,Math.min(6,3+spots.length-ev.dark))];
      for(let i=order.length-1;i>0;i--){const j=rand(i+1);[order[i],order[j]]=[order[j],order[i]];}
      ev.sheep=order;
      order.forEach(({sheep},i)=>{
        sheep.visible=true;
        const pos=spots[i]||spots.at(-1);
        sheep.position.set(pos.x,ground(pos),pos.z);
        sheep.rotation.y=Math.atan2(S.px-pos.x,S.pz-pos.z);
      });
      card('Пастух сбился со счёта','Сколько чёрных овечек в стаде?',btnS(1,'Одна')+btnS(2,'Две')+btnS(3,'Три'));
    }else if(id===1){
      ev.end=30;fruits.forEach((o,i)=>{o.visible=true;const p=spots[i];o.position.set(p.x,ground(p),p.z);});
      card('Расул уронил ящик','Подбери пять абрикосов, пока их не раскатали!');
    }else if(id===2){
      ev.end=19;hat.visible=true;
      hat.position.set(mid.x,ground(mid)+.9,mid.z);
      card('Ветер с перевала','Догони красную кепку! Подбеги к ней поближе.');
    }else if(id===3){
      ev.end=24;ev.seq=Array.from({length:4},()=>rand(3));
      drum.root.position.set(mid.x,ground(mid),mid.z);drum.root.visible=true;
      card('Барабанщик ищет напарника','Запомни четыре удара и повтори их.',btnS(0,'Бум')+btnS(1,'Так')+btnS(2,'Динь'));
      ev.play=-1;
    }else{
      const screen=new T.Vector3();
      let best=Infinity;
      for(const c of traffic.fleet){
        if(c.cycle)continue;
        const p=c.group.position;
        screen.copy(p).project(cam);
        const score=Math.hypot(p.x-S.px,p.z-S.pz)+(screen.z>1||Math.abs(screen.x)>1||Math.abs(screen.y)>1?12:0);
        if(score<best){ev.wedding=c;best=score;}
      }
      bouquet.visible=false;
      ev.end=14;ev.horns=2+rand(3);ev.play=-1;
      card('Свадебный привет','Молодожёны сигналят! Ответь столько же раз.',btnS('horn','Би-бип!'));
    }
  }
  const notes=[148,315,736],syllables=['Бум','Так','Динь'];
  function flash(i){
    const b=ui.querySelector('[data-event="'+i+'"]');
    if(b)b.animate([{background:'#ffc659',transform:'translateY(-3px)'},{background:'#fff4de',transform:'none'}],{duration:490});
    if(i==='horn'){sound(334,.21,'triangle');sound(412,.18,'triangle');}
    else sound(notes[i],.25,'triangle');
  }
  ui.onclick=e=>{
    const id=e.target.closest('button')?.dataset.event;
    if(id==null||!ev)return;
    if(id==='close'){dismiss();return;}
    if(id==='toggle'){
      if(ev.over&&!ev.read){ev.read=true;ev.t=0;ev.end=9;}
      if(!ev.seen&&ev.id===5)sound(582,.48,'triangle',923);
      ev.seen=true;
      reveal(!ev.expanded);
      return;
    }
    if(ev.over||(!ev.expanded&&!(ev.id===4&&id==='horn'&&ev.ready)))return;
    if(ev.id>=5)return roadButton(id);
    if(ev.id===0)return finish(+id===ev.dark,'Пастух пересчитал. Чёрных овечек — '+ev.dark+'!');
    if(!ev.ready)return;
    flash(id);
    if(ev.id===3&&+id!==ev.seq[ev.done]){
      ev.done=0;ev.play=-1;ev.ready=false;ev.start=ev.t+.45;
      ui.querySelector('.story-words').textContent='Почти! Смотри ещё раз.';
      return;
    }
    ev.done++;
    const goal=ev.horns||4;
    if(ev.done>=goal)return finish(true);
    ui.querySelector('.story-words').textContent='В точку! Ещё '+(goal-ev.done)+'.';
  };
  function pulse(){
    const goal=ev.horns||4;
    if(!ev.ready){
      const i=Math.floor((ev.t-(ev.start||0)-.65)/.74);
      if(i>=goal){
        ev.ready=true;
        ui.querySelector('.story-words').textContent=ev.horns?'Теперь ты! Сигналь столько же. Гудков — '+goal+'.':'Твоя очередь! Повтори по памяти.';
      }else if(i>=0&&ev.play!==i){
        ev.play=i;flash(ev.horns?'horn':ev.seq[i]);
        ui.querySelector('.story-words').textContent=(ev.horns?'Бип!':syllables[ev.seq[i]])+'  ·  '+(i+1)+' / '+goal;
      }
    }
  }
  function step(dt,cam,allowed,walking,crowd){
    if(!allowed){
      queued=null;root.visible=false;
      if(ev)dismiss();
      return;
    }
    if(!walking||document.hidden){
      ui.hidden=true;root.visible=false;return;
    }
    root.visible=true;
    if(!ev){
      if(S.level!=='ground'||data.town.order||S.carryParcel)return;
      cooldown-=dt;
      if(cooldown>0)return;
      let id=queued;
      if(S.mode==='drive'){
        if(memory&&data.town.seconds-lastCall>65){
          const offer=memory.call();
          if(offer){phone(offer);return;}
        }
        // В пути встречаются прежде всего ещё не пройденные эпизоды.
        const near=traffic.fleet.some(c=>!c.cycle&&Math.hypot(c.box.x-S.px,c.box.z-S.pz)<19);
        const list=[6,9,10];
        if(near)list.push(4);
        if(traffic.fleet.some(c=>inSight(c,cam)))list.push(8);
        if(kitty)list.push(5);
        if(extra&&!cycle())list.push(7);
        const options=list.filter(i=>i!==album.previous),fresh=options.filter(i=>!album.wins[i]);
        const pool=fresh.length?fresh:options;
        id=pool[rand(pool.length)];
      }else if(id==null){
        let options=[0,1,2,3].filter(i=>i!==album.previous&&(i!==3||drum));
        const unplayed=options.filter(i=>!album.wins[i]);
        if(unplayed.length)options=unplayed;
        id=options[rand(options.length)];
      }
      if(id>=5)roadStart(id,cam);else begin(id,cam);
      if(!ev)return;
    }
    ui.hidden=false;
    if(!ev.seen&&!ev.over){
      ev.wait=(ev.wait||0)+dt;
      const left=1-ev.wait/(ev.offer?24:14);
      ui.querySelector('.story-clock i').style.transform='scaleX('+Math.max(0,left)+')';
      if(left<=0||S.mode!==ev.source||ev.mid&&ev.id!==4&&Math.hypot(S.px-ev.mid.x,S.pz-ev.mid.z)>20)return dismiss();
      if(ev.id===8&&!inSight(ev.other,cam)){
        ev.other=traffic.fleet.find(c=>inSight(c,cam));
        if(!ev.other)return dismiss();
      }
      if(ev.actor)crowd.push(ev.actor.position);
      if(ev.sheep)for(const o of ev.sheep)crowd.push(o.sheep.position);
      if(ev.id===3)crowd.push(drum.root.position);
      return;
    }
    ev.t+=dt;
    const {id,t,mid}=ev;
    ui.querySelector('.story-clock i').style.transform='scaleX('+Math.max(0,1-t/ev.end)+')';
    if(ev.over){
      if(t>=ev.end)return dismiss();
      if(ev.center)sparks.forEach((o,i)=>{
        o.visible=t<1.65;
        const [x,y,z]=ev.center;
        o.position.set(x+Math.cos(i*2.4)*t*1.9,y+1.5+t*(3+i%5)-5*t*t,z+Math.sin(i*2.4)*t*1.9);
        o.rotation.set(t*6+i,t*7,t*11);
      });
      return;
    }
    if(t>=ev.end||S.mode!==ev.source||mid&&id!==4&&Math.hypot(S.px-mid.x,S.pz-mid.z)>20)return dismiss();
    if(id>=5)return roadTick(dt,cam,crowd);
    if(id===0){
      ev.sheep.forEach(({sheep,legs},i)=>{
        const p=sheep.position,spot=ev.spots[i],u=t*1.7+i;
        const s=.22*Math.sin(u);
        p.x=spot.x+s*Math.cos(spot.dir);p.z=spot.z-s*Math.sin(spot.dir);
        p.y=ground(p)+.13*Math.pow(Math.max(0,Math.sin(u*2.1)),5);
        sheep.rotation.y=spot.dir+Math.PI+.83*Math.cos(u);
        legs.forEach((leg,k)=>leg.rotation.x=Math.sin(u*4)*(k===0||k===3?.45:-.45));
        crowd.push(p);
      });
    }else if(id===1){
      let near=Infinity,target;
      fruits.forEach((o,i)=>{
        if(!o.visible)return;
        const p=o.position,spot=ev.spots[i],dist=Math.hypot(p.x-S.px,p.z-S.pz);
        p.y=ground(spot)+.075+.8*Math.abs(Math.sin(t*6+i))*Math.exp(-1.3*t);
        o.rotation.y=t*1.8;
        if(dist<1.27){o.visible=false;ev.done++;sound(482+ev.done*80);}
        else if(dist<near){near=dist;target=p;}
      });
      if(ev.done===5)return finish(true);
      if(t>2.7||ev.done){
        const f=cam.getWorldDirection(new T.Vector3());
        const angle=Math.atan2(f.x,f.z)-Math.atan2(target.x-S.px,target.z-S.pz);
        const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)+8)%8];
        const label='Абрикосы · '+ev.done+' / 5 · '+arrow+' '+Math.ceil(near)+' м';
        const words=ui.querySelector('.story-words');
        if(words.textContent!==label)words.textContent=label;
        summary(label);
      }
    }else if(id===2){
      const p=hat.position,a=ev.spots[Math.floor(t/2.45)%5],b=ev.spots[(Math.floor(t/2.45)+1)%5],k=(1-Math.cos(Math.PI*(t%2.45)/2.45))/2;
      p.x=a.x+(b.x-a.x)*k;p.z=a.z+(b.z-a.z)*k;p.y=ground(p)+.4+.57*Math.abs(Math.cos(t*3));
      hat.rotation.set(t*.75,t*3,t*1.8);
      if(Math.hypot(S.px-p.x,S.pz-p.z)<1.46)return finish(true);
    }else{
      if(id===3){
        const p=drum.root.position;
        drum.root.rotation.y=Math.atan2(S.px-p.x,S.pz-p.z);
        drum.anim?.update(dt,{speed:0,carry:'item',parcel:true,idle:true});
        const bones=drum.anim?.bones;
        if(bones)bones.forearm_R.rotation.x-=Math.sin(t*8.5)*.32;
        crowd.push(p);
      }
      if(id===4){
        bouquet.visible=true;
        const car=ev.wedding;
        bouquet.position.copy(car.group.position);
        bouquet.position.y+=([1,6].includes(car.type)?2.42:car.type===5?1.68:1.44)+.08*Math.sin(5*t);
        bouquet.rotation.set(0,car.group.rotation.y,.13*Math.sin(t*5));
        bouquet.scale.setScalar(1+.09*Math.max(0,Math.sin((t-.65)*8.49)));
      }
      pulse();
    }
  }
  function albumPanel(){
    panel('album',row(btn('town','‹ Моё село','tag'),wallet())+
      '<article class="board"><small>Случайные встречи · '+mark()+' / '+titles.length+'</small><h2>Истории села</h2>'+
      '<p>Заглядывай на улицы пешком и за рулём. За первые пять разных историй полагается ещё 300 серебра.</p>'+
      titles.map((name,i)=>btn('town-replay'+i,(album.wins[i]?'✓  '+name:i>=4?'В дороге · '+(i-3):'Встреча '+(i+1))+'<b>'+(album.wins[i]?'× '+album.wins[i]:'+'+awards[i]+' ✦')+'</b>','item',!!data.town.order||!album.wins[i]||i>=4)).join('')+
      '<p>Знакомые истории можно повторить на площади. За дорожными историями отправляйся на машине или велосипеде.</p>'+
      (data.town.order?row(btn('town-route','Сначала передай посылку','main')):row(btn('town-surprise','За приключениями','main')))+'</article>','square');
  }
  function launch(id){
    if(data.town.order){toast('Сначала доставь посылку соседу.',2500);return;}
    dismiss();queued=id??null;cooldown=.75;
    travel(15.6,-4.82,Math.PI);
  }
  return {step,albumPanel,launch,mark,total:titles.length,honk,get active(){return !!ev;}};
};
