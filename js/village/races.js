// One speed readout for the village, the races and the rounds.
window.KubachiPace={
  html:'<div id="pace" aria-hidden="true"><b>0</b><small>км/ч</small></div>',
  set(p,race){
    const el=document.getElementById('pace');if(!el)return;
    if(race)KubachiRaceHud.draw(el,p,race);
    else if(el.hidden){el.hidden=false;el.raceHud?.remove();delete el.raceHud}
    const v=String(Math.round(Math.abs(p.speed||0)*3.6)),unit='км/ч'+(p.hover?' · ↑ '+Math.round(p.lift)+' м':'');
    const brake=document.querySelector?.('#ride [data-hold=s]');
    if(brake){
      const label=(p.speed||0)>.25?'Тормоз':'Задний ход';
      if(brake.getAttribute('aria-label')!==label)brake.setAttribute('aria-label',label);
    }
    if(el.firstChild.textContent!==v)el.firstChild.textContent=v;
    if(el.lastChild.textContent!==unit)el.lastChild.textContent=unit;
  }
};
// Keep the boost control in the same spot during a burst, cooldown and refill.
window.KubachiNitro={
  draw(btn,play,p,fuel,now,allow){
    if(!btn)return;
    const {active,left,wait,fraction}=RaceGarage.gauge(fuel,p.raceSetup.nitro,now);
    const spent=active?RaceGarage.duration-(now-fuel.at):wait;
    const seconds=active?(Math.ceil(spent/100)/10).toFixed(1).replace('.',','):Math.ceil(spent/1000);
    const label=active?'⚡ '+seconds+' с':wait?'Нитро · '+seconds+' с':left>1?'Нитро ×'+left:'Нитро';
    if(btn.textContent!==label){
      const key=btn.querySelector?.('kbd.pc-key');
      btn.textContent=label;if(key)btn.appendChild(key);
    }
    btn.disabled=!allow||!!wait||p.speed<=2;
    btn.classList.toggle('rd-on',active);
    btn.classList.toggle('rd-wait',!active&&!!wait);
    btn.style.setProperty('--tank',Math.round(100*fraction)+'%');
    btn.setAttribute('aria-label',active?'Нитро включено, осталось '+seconds+' с':wait?'Нитро через '+seconds+' с':'Нитро · N · доступно зарядов '+left);
    play.classList.toggle('rd-burst',active&&allow&&p.speed>2&&!p.handbrake);
  }
};
// A single welcome per launch. A challenge from a friend is independent of it.
window.KubachiRaces=({play,b,icon,sheet,trip,cloud,data,go,photo,keyboard})=>{
  let refused,shown,welcome,pending=true;
  const root=document.createElement('aside');
  root.id='race-call';root.className='rc-challenge';root.hidden=true;
  root.setAttribute('aria-label','Приглашение на гонку');
  root.innerHTML='<button class="rc-open"><svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0M12 4v10M5 9q3-2 7 0t7 0"/></svg><strong></strong><span>К старту　›</span></button>'+
    '<button class="rc-close" aria-label="Скрыть это приглашение">×</button>';
  play.after(root);
  const title=root.querySelector('strong');
  root.querySelector('.rc-open').onclick=()=>{root.hidden=true;go('duelLobby')};
  root.querySelector('.rc-close').onclick=()=>{refused=shown;root.hidden=true};
  function dismiss(){
    pending=false;
    if(!welcome)return;
    play.removeEventListener('pointerdown',dismiss,true);
    welcome.remove();welcome=null;
  }
  function offer(){
    welcome=document.createElement('aside');
    welcome.id='rc-welcome';
    welcome.setAttribute('aria-label','Чем заняться в Кубачи');
    const link=(id,label,ic)=>b(id,icon(ic,18)+'<span>'+label+'</span>');
    welcome.innerHTML=b('races','<img alt="" src="highland/race-alfa.webp?v=1">'+
      '<small><i aria-hidden="true"></i>Отель → Маяк</small><strong>Гонки Кубачи</strong><span>Выбрать заезд　›</span>','rc-poster')+
      '<button class="rc-full" aria-label="На весь экран" hidden><svg width="20" height="20" viewBox="0 0 24 24"><path/></svg></button>'+
      '<button class="rc-skip" aria-label="Скрыть до следующего входа">×</button>'+
      (cloud.ready?b('nb:rp',icon('jobs',19)+'<span>Кубачи RP</span><small>Выбрать профессию　›</small>','rp-welcome'):'')+
      '<div class="rc-links">'+link('friends','Друзья','people')+link('lf:horses','Скачки','horse')+link('cl:home','Дворы Кубачи','house')+'</div>';
    welcome.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.classList.contains('rc-full')){window.KubachiTG?.toggleFull?.();return}
      dismiss();
      if(button.dataset.go)go(button.dataset.go);
    };
    root.after(welcome);
    window.KubachiTG?.syncFull?.();
    play.addEventListener('pointerdown',dismiss,true);
  }
  function tick(calm,opening=null){
    const r=trip.state,d=r?.duel;
    const show=!!(calm&&d?.phase==='invite'&&!d.members.includes(r.me)&&d.id!==refused);
    if(show&&shown!==d.id){
      shown=d.id;
      title.textContent='Гонка · '+(d.names?.[d.host]||'Друг');
    }
    if(root.hidden===show)root.hidden=!show;
    // Loading frames have no player input. A route may already be selected,
    // so only use the strict calm condition for incoming race invitations.
    if(pending&&opening!=null){
      if(!opening||r)dismiss();
      else if(!welcome)offer();
    }
  }
  const entry=(id,title,detail,src)=>b(id,'<img src="'+src+'" alt="" loading="lazy"><span><strong>'+title+'</strong><small>'+detail+'</small></span><i aria-hidden="true">›</i>','rc-entry');
  function page(){
    const d=trip.state?.duel,busy=d&&d.phase!=='done',wins=(data.records||[]).filter(Boolean).length;
    const start=busy?b('duelLobby','Вернуться к заезду','main rc-one'):
      cloud.ready?b('duelSolo','<strong>Один</strong><small>Против ботов</small>','main rc-one')+b('duelPair','<strong>С друзьями</strong><small>Собрать заезд</small>','rc-one'):
      b('telegram','<strong>Открыть в Telegram</strong><small>Для гонок с друзьями и ботами</small>','main rc-one');
    const main=entry('duelOutlaw','Ночной заезд','На ключи от машины','highland/race-alfa.webp?v=1')+
      entry('duelGrand','Кубок Кубачи','4 трассы · общий зачёт','highland/race-gold.webp?v=1')+
      entry('duelTrophy','Горный трофи','Бездорожье · Нива и УАЗ',photo(3));
    const more=entry('duelDerby','Последний на колёсах','Таран на Нивах · 2–4 игрока',photo(3))+
      entry('duelMatch','Дуэль на серебро','Весь банк победителю',photo(4))+
      entry('duelKnock','На выбывание','Каждые 45 секунд уходит последний',photo(2))+
      entry('duelBreakout','Побег от патруля','Три звезды и засады',photo(7))+
      entry('duelKhinkal','Доставка хинкала','Довези обед без потерь',photo(8));
    const solo=entry('duelNight','Ночной спуск','12 ворот за 105 секунд',photo(10))+
      entry('duelSlide','Дрифт у школы','Минута на ВАЗ-2107',photo(0));
    const cargo=entry('jobs','Заезды с грузом','Без соперников'+(wins?' · пройдено '+wins:''),photo(1));
    sheet('','<div id="rc-root"><div class="rc-hero"><small>Гонки Кубачи</small><h2>Отель → Маяк</h2><p>3,1 км через базар и родник</p></div>'+
      (cloud.ready&&!busy?b('lf:players',icon('people',19)+' Позвать игрока онлайн'+(keyboard?'<kbd>K</kbd>':'')+'　›','rc-quick'):'')+
      (cloud.ready&&!busy&&(!trip.state||trip.state.village)?b('lf:race','Открытый заезд · Все игроки　›','rc-quick')+b('lf:horses','Скачки · Игроки и боты　›','rc-quick'):'')+
      '<div class="rc-start'+(!cloud.ready?' rc-guest':'')+'">'+start+(!cloud.ready?cargo:'')+'</div>'+
      '<details><summary>Все режимы</summary><div class="rc-main">'+main+'</div>'+
      '<h3>С соперниками</h3>'+more+
      '<h3>Можно одному</h3>'+solo+(cloud.ready?cargo:'')+
      '<div class="rc-more">'+b('rtList','Мои трассы')+b('garage','Гараж')+(cloud.ready?b('phCup','Кубок недели')+b('company1','Игры с друзьями'):'')+'</div></details></div>','races','Гонки Кубачи  /  '+Number(data.silver).toLocaleString('ru-RU')+' ✦');
    const details=document.querySelector('#rc-root details');
    details?.addEventListener('toggle',()=>{
      if(details.open)details.querySelector('summary').scrollIntoView({block:'start'});
      else details.closest('.sheet').scrollTop=0;
    });
  }
  return {page,tick,act(id){if(id!=='races')return false;page();return true}};
};

// Floating instruments share the vehicle state and the server's course.
// Cache the dial and local road segments. Only moving marks need repainting.
window.KubachiRaceHud=(()=>{
  const {PI,sin,cos,min,max,hypot,abs,round}=Math;
  const angle=n=>PI*(.89+1.22*n/80),mint='#d6fff2';
  const surface=()=>{
    const c=document.createElement('canvas');
    c.width=c.height=420;c.setAttribute('aria-hidden','true');
    const ctx=c.getContext('2d');
    ctx.setTransform(2,0,0,2,210,210);
    ctx.textAlign='center';ctx.textBaseline='middle';
    return c;
  };
  function shade(c){
    const g=c.createRadialGradient(0,0,0,0,0,105);
    g.addColorStop(0,'rgba(4,17,21,.76)');g.addColorStop(.6,'rgba(4,17,21,.68)');
    g.addColorStop(.83,'rgba(4,17,21,.46)');g.addColorStop(1,'rgba(4,17,21,0)');
    c.fillStyle=g;c.fillRect(-105,-105,210,210);
  }
  function label(c,s,x,y,size,color=mint){
    c.fillStyle=color;c.font='800 '+size+'px "Sofia XC","Arial Narrow",sans-serif';c.fillText(String(s),x,y);
  }
  function dial(){
    const canvas=surface(),c=canvas.getContext('2d');shade(c);
    c.shadowColor='#80ffca';c.shadowBlur=7;
    for(let i=0;i<=80;i+=2){
      const a=angle(i),x=cos(a),y=sin(a),major=i%10===0;
      c.strokeStyle=major?mint:'#b0e9d9a6';c.lineWidth=major?3:1.15;
      c.beginPath();c.moveTo(x*67,y*67);c.lineTo(x*(major?57:62),y*(major?57:62));c.stroke();
      if(major)label(c,i,x*81,y*81+1,18);
    }
    for(const [lo,hi,color] of [[55,60,'#ffcc52'],[60.5,80,'#ff3950']]){
      c.strokeStyle=c.shadowColor=color;c.lineWidth=7;
      c.beginPath();c.arc(0,0,51,angle(lo),angle(hi));c.stroke();
    }
    c.shadowColor='#021613';c.shadowBlur=6;
    label(c,'×100',0,-36,12);label(c,'км/ч',0,48,14);
    return canvas;
  }
  let plate;
  function instruments(c,p,speed,now){
    const motor=window.EngineSound?.debug?.(),v=abs(p.speed||0);
    const engine=motor&&!motor.muted&&motor.car===p.car&&motor.gear&&motor.rpm;
    const gear=v<.24?'N':p.speed<0?'R':engine?motor.gear:p.car===11?'D':min(6,Math.ceil((speed+5)/24));
    const rpm=engine||min(7400,895+speed*124/Math.pow(+gear||1,.76));
    c.rev=(c.rev??rpm)+(rpm-(c.rev??rpm))*min(1,(now-(c.stamp||0))*.014);
    c.stamp=now;
    c.clearRect(-105,-105,210,210);c.drawImage(plate??=dial(),-105,-105,210,210);
    c.save();c.rotate(angle(min(80,c.rev*.01)));
    c.shadowColor='#fff';c.shadowBlur=7;c.fillStyle='#fff';
    c.beginPath();c.moveTo(66,0);c.lineTo(0,3);c.lineTo(-4,2);c.lineTo(-4,-2);c.lineTo(0,-3);c.fill();
    c.restore();
    c.shadowColor='#051516';c.shadowBlur=6;
    label(c,speed,0,23,39,'#fff');label(c,gear,0,73,29);
    c.shadowBlur=0;
  }
  function chart(c,p,r){
    const {path,progress=0,world,drivers,me,course,next=0}=r;
    c.clearRect(-105,-105,210,210);shade(c);
    const Y=r.ring?0:27,scale=r.ring?1.82:.66-min(.19,abs(p.speed||0)*.009);
    const ax=cos(p.a),az=sin(p.a);
    const project=(x,z)=>[scale*((z-p.z)*ax-(x-p.x)*az),Y-scale*((x-p.x)*ax+(z-p.z)*az)];
    c.lineJoin=c.lineCap='round';
    function stroke(w,color){c.lineWidth=w;c.strokeStyle=color;c.stroke()}
    if(!c.area||hypot(p.x-c.area.x,p.z-c.area.z)>60){
      c.area={x:p.x,z:p.z,roads:(world?.atlas?.roads||[]).filter(([x,z,X,Z])=>
        min(x,X)<p.x+370&&max(x,X)>p.x-370&&min(z,Z)<p.z+370&&max(z,Z)>p.z-370)};
    }
    c.beginPath();
    for(const [x,z,X,Z] of c.area.roads){c.moveTo(...project(x,z));c.lineTo(...project(X,Z))}
    stroke(2.7,'#d4eeef70');
    let flag;
    c.beginPath();
    if(path){
      const lo=max(0,progress-340),hi=min(path.length,progress+340);
      for(let m=lo;m<hi;m+=4)c.lineTo(...project(...path.at(m)));
      c.lineTo(...project(...path.at(hi)));
      if(path.length-progress<320)flag=project(...path.at(path.length));
    }else if(r.ring){
      const [x,y]=project(...r.ring);
      c.arc(x,y,22.5*scale,0,PI*2);
    }else if(course?.length){
      const line=course.slice(max(0,next-1));
      if(!next)c.moveTo(0,Y);
      for(const point of line)c.lineTo(...project(...point));
      flag=project(...(course[next]||course.at(-1)));
    }
    stroke(13,'#183e39cc');stroke(10,'#d3fff0');stroke(6,'#69d9b0');
    if(flag&&hypot(...flag)<86){
      for(let i=0;i<5;i++)for(let j=0;j<4;j++){
        c.fillStyle=(i+j)%2?'#112628':'#fff';
        c.fillRect(round(flag[0])-7+3*i,round(flag[1])-6+3*j,3,3);
      }
    }
    const mark=(x,z)=>{
      const [u,v]=project(x,z);
      c.beginPath();c.arc(u,v,4,0,2*PI);c.fillStyle='#ffb850';c.fill();stroke(1.6,'#39221b');
    };
    if(path&&drivers){
      if(Array.isArray(drivers)){for(const q of drivers)if(q.pid!==me&&Number.isFinite(q.m))mark(...path.at(q.m,q.side||0))}
      else for(const id in drivers)if(id!==me)mark(...path.at(drivers[id]));
    }else for(const q of r.peers||[])mark(q.x,q.z);
    const edge=c.createRadialGradient(0,0,72,0,0,105);edge.addColorStop(0,'white');edge.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in';c.fillStyle=edge;c.fillRect(-105,-105,210,210);
    c.globalCompositeOperation='source-over';
    c.shadowColor='#001c18';c.shadowBlur=8;
    label(c,'N',-ax*85,az*85,16);
    c.beginPath();c.moveTo(0,Y-14);c.lineTo(10,Y+10);c.lineTo(0,Y+5);c.lineTo(-10,Y+10);c.closePath();
    stroke(4,'#124d44');c.fillStyle='#fff';c.fill();c.shadowBlur=0;
  }
  function draw(el,p,race){
    if(!el.raceHud){
      const hud=el.raceHud=document.createElement('div');hud.id='race-instruments';
      hud.append(surface(),surface());el.hidden=true;el.after(hud);
    }
    const hud=el.raceHud,now=performance.now();
    if(now-hud.last<30)return;
    hud.last=now;
    instruments(hud.lastChild.getContext('2d'),p,round(abs(p.speed||0)*3.6),now);
    chart(hud.firstChild.getContext('2d'),p,race);
  }
  return {draw};
})();
