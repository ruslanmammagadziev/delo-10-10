// Случайные уличные истории. Мир не останавливается, любую встречу можно пропустить.
window.KubachiStories=function({ctx,people,traffic,btn,row,el,panel,wallet,data,save,ping,travel,mode,earn}){
  const {T,S,scene,driver,hero,toast}=ctx;
  const album=data.stories ||= {wins:[0,0,0,0,0],previous:-1};
  const titles=['Перепись овец','Абрикосовый дождь','Шапка улетела!','Барабанщик','Свадебный гудок'];
  const endings=['Пастух доволен. Сам он каждый раз засыпает на четвёртой овце.',
    'На компот хватит! Одну штуку Расул всё-таки припрятал для тебя.',
    'Нашлась! Хозяин теперь обещает пришить к ней шнурок.',
    'Музыкант уже записал тебя в ансамбль. Репетиция после чая!',
    'Свадьба отвечает гудками. Тебя уже посчитали родственником!'];
  const awards=[80,105,95,120,75],rand=n=>Math.floor(Math.random()*n);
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
  function sound(freq,duration=.145,kind='sine'){
    if(!window.AudioContext)return;
    ac ||= new AudioContext();ac.resume().catch(()=>{});
    const osc=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
    osc.type=kind;osc.frequency.value=freq;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.066,t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(g).connect(ac.destination);osc.start(t);osc.stop(t+duration+.01);
  }
  function card(title,body,controls=''){
    ui.hidden=false;
    ui.innerHTML=btnS('close','×')+'<div class="story-kicker">'+title+'</div><div class="story-words">'+body+'</div>'+
      (controls?'<div class="story-buttons">'+controls+'</div>':'')+'<div class="story-clock"><i></i></div>';
    ui.querySelector('[data-event=close]').setAttribute('aria-label','Пропустить');
  }
  function clear(){root.children.forEach(c=>c.visible=false);}
  function dismiss(){
    clear();ui.hidden=true;ev=null;cooldown=29+Math.random()*32;
  }
  clear();
  function finish(win,miss){
    if(!ev||ev.over)return;
    const id=ev.id;
    clear();ev.over=true;ev.t=0;ev.end=4.7;
    if(win){
      const prize=awards[id],first=!album.wins[id],full=first&&mark()===4;
      album.wins[id]++;data.silver+=prize+(full?300:0);earn();save();ping();
      const coin=el.querySelector('.coin');if(coin)coin.textContent=data.silver+' серебра';
      card('+'+prize+' ✦  ·  Истории '+mark()+' / 5',endings[id]+(full?' Все истории собраны! Ещё +300 ✦.':''));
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
      card('Пастух сбился со счёта','Сколько чёрных овечек в стаде?',btnS(1,'Одна')+btnS(2,'Две')+btnS(3,'Три'));sound(695);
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
        const p=c.group.position;
        screen.copy(p).project(cam);
        const score=Math.hypot(p.x-S.px,p.z-S.pz)+(screen.z>1||Math.abs(screen.x)>1||Math.abs(screen.y)>1?12:0);
        if(score<best){ev.wedding=c;best=score;}
      }
      bouquet.visible=true;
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
    if(ev.over)return;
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
        if(!traffic.fleet.some(c=>Math.hypot(c.box.x-S.px,c.box.z-S.pz)<19))return;
        id=4;
      }else if(id==null){
        let options=[0,1,2,3].filter(i=>i!==album.previous&&(i!==3||drum));
        const unplayed=options.filter(i=>!album.wins[i]);
        if(unplayed.length)options=unplayed;
        id=options[rand(options.length)];
      }
      begin(id,cam);
      if(!ev)return;
    }
    ui.hidden=false;ev.t+=dt;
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
        const car=ev.wedding;
        bouquet.position.copy(car.group.position);
        bouquet.position.y+=(car.type===1?2.42:1.44)+.08*Math.sin(5*t);
        bouquet.rotation.set(0,car.group.rotation.y,.13*Math.sin(t*5));
        bouquet.scale.setScalar(1+.09*Math.max(0,Math.sin((t-.65)*8.49)));
      }
      pulse();
    }
  }
  function albumPanel(){
    panel('album',row(btn('town','‹ Моё село','tag'),wallet())+
      '<article class="board"><small>Случайные встречи · '+mark()+' / 5</small><h2>Истории села</h2>'+
      '<p>Заглядывай на улицы пешком и за рулём. За все пять историй получишь ещё 300 серебра.</p>'+
      titles.map((name,i)=>btn('town-replay'+i,(album.wins[i]?'✓  '+name:i===4?'За рулём':'Встреча '+(i+1))+'<b>'+(album.wins[i]?'× '+album.wins[i]:'+'+awards[i]+' ✦')+'</b>','item',!!data.town.order||!album.wins[i]||i===4)).join('')+
      '<p>Знакомые истории можно повторить на площади. Свадебный гудок ищи в дороге.</p>'+
      (data.town.order?row(btn('town-route','Сначала передай посылку','main')):row(btn('town-surprise','За приключениями','main')))+'</article>','square');
  }
  function launch(id){
    if(data.town.order){toast('Сначала доставь посылку соседу.',2500);return;}
    dismiss();queued=id??null;cooldown=.75;
    travel(15.6,-4.82,Math.PI);
  }
  return {step,albumPanel,launch,mark,get active(){return !!ev;}};
};
