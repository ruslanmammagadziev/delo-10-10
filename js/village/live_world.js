// Public square. This channel only publishes an opt-in, short-lived avatar.
// Neither its list nor its rendering proxies ever go into trip, trade or damage code.
window.KubachiLiveWorld=function({ui,cloud,p,trip,social,el,b,html,icon,sheet,toast,opened,close,go,spots,names,cars,place,blocked,tg}){
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), gap=u=>p.inside===10&&u.inside===10?
    Math.hypot(u.ix-p.ix,u.iz-p.iz):dist(p,u);
  const ownKey='kubachi.live.seq.'+cloud.profile;
  let seq=0,gen=0,seat='',self='',clock=0,rev=0,seen=0,lastSync=0,due=0,busy=false,inflight=false;
  let gesture='',gestureAt=0,roster=[],blockedList=[],page='',focus='',notice=0,painted='',refreshAt=0;
  let moving=false,misses=0,held=false,operation=0,arrival='';
  const active=()=>!!seat,now=()=>Date.now()+clock,muted=()=>['hidden','solo'].includes(social.policy);
  const modes=['Общее село','С друзьями','Один'];
  const words={wave:'Машет рукой',race:'Зовёт на гонку',ride:'Зовёт прокатиться',tea:'Ждёт в Мархарае',photo:'Зовёт на фото',tower:'Идёт к башне',show:'Зовёт на автосходку',fire:'Зовёт на встречу села',horn:'Сигналит у отеля'};
  const byId=id=>roster.find(u=>u.pid===id);
  const selfOutside=()=>p.inside&&p.inside!==10||blocked();
  const here=u=>u.inside===(p.inside||0);
  const liveId='liveWorld';
  function next(save=false){
    try{if(save)seq=Math.max(seq,Number(localStorage.getItem(ownKey))||0)}catch{}
    seq=Math.max(seq+1,Date.now());
    if(save)try{localStorage.setItem(ownKey,String(seq))}catch{}
    return seq;
  }
  function pose(){
    const indoors=p.inside===10;
    return {x:p.x,z:p.z,a:p.a,car:p.car,paint:p.paint||0,kit:p.kit||0,livery:p.livery||0,hero:p.hero,look:p.look,run:!!p.run,
      speed:p.speed||0,lift:p.lift||0,inside:indoors?10:0,ix:indoors?p.ix:0,iz:indoors?p.iz:0,
      sitting:!!p.sitting,action:p.action==='dance'?'dance':'',gesture,gestureAt};
  }
  const msg=e=>({private:'Сначала выбери доступ «По запросу» или «Можно зайти»',closed:'Встреча завершена. Можно войти снова.',
    already:'Сначала выйди из закрытой компании',expired:'Игрок уже ушёл или ответил',later:'Слишком часто. Попробуй чуть позже',
    busy:'Повторяем вход…',telegram:'Перезапусти игру в Telegram',consent:'Подтверди вход в общее село'}[e?.message]||'Нет ответа от села. Попробуй ещё раз');
  function reset(){
    festival?.clear();gen++;seat=self=gesture='';gestureAt=seen=rev=lastSync=misses=0;busy=inflight=moving=false;
    roster=[];blockedList=[];painted='';p.liveWave=false;
  }
  function leave(silent=false,server=true){
    const was=seat,wasEntering=busy&&!was;
    reset();
    if(was&&server)cloud.api('live',{action:'leave',seat:was,seq:next(true)},true).catch(()=>{});
    if(!silent&&(was||wasEntering)){if(opened()===liveId)close();toast('Ты вышел из общего села')}
  }
  function receive(v,sent,initial=false){
    if(!v?.seat||!Array.isArray(v.peers)||!initial&&seat!==v.seat)return;
    const t=performance.now(),dt=t-sent;
    if(v.seq<rev)return;
    rev=v.seq;seq=Math.max(seq,rev);seat=v.seat;self=v.name;seen=t;misses=0;
    clock=v.now+Math.min(dt/2,1200)-Date.now();blockedList=v.blocked||[];
    const changed=[];
    roster=v.peers.map(q=>{
      const prev=byId(q.pid),old=prev?.net;
      const u=prev||{...q,publicGuest:true};
      if(q.relation==='incoming'&&prev?.relation!=='incoming')changed.push(q.name+' предлагает дружбу');
      if(q.relation==='friend'&&prev&&prev.relation!=='friend'){changed.push('Вы теперь друзья! Открой «С друзьями»');social.refresh()}
      if(q.gesture&&words[q.gesture]&&q.gestureAt!==old?.gestureAt&&v.now-q.gestureAt<5000){
        const all=q.gesture==='show'||q.gesture==='fire';
        if(all||here(q)&&gap(q)<22)changed.push(q.name+' · '+words[q.gesture]);
        if(q.gesture==='horn'&&here(q)&&gap(q)<38)ui?.playHorn(q);
      }
      if(!old||q.inside!==old.inside||q.car!==old.car||dist(old,q)>Math.max(14,.05*(q.at-old.at)+6)){
        Object.assign(u,q);u.vx=u.vz=0;
      }else if(q.at>old.at){
        const seconds=Math.max(.035,(q.at-old.at)/1000);
        const vx=(q.x-old.x)/seconds,vz=(q.z-old.z)/seconds;
        const max=q.car<0?11:62,scale=Math.min(1,max/Math.max(.001,Math.hypot(vx,vz)));
        u.vx=vx*scale;u.vz=vz*scale;
      }
      Object.assign(u,{net:q,name:q.name,hero:q.hero,look:q.look,paint:q.paint,kit:q.kit||0,livery:q.livery||0,sitting:q.sitting,relation:q.relation,friendCode:q.friendCode,
        gesture:q.gesture,gestureAt:q.gestureAt,at:q.at,remote:true});
      return u;
    });
    festival?.receive(v);
    if(changed.length&&t>notice&&!opened()&&!festival?.driving){toast(changed[0],2500);notice=t+3700}
    if(initial&&roster.length&&!p.inside&&p.car<0&&!p.lift&&Math.hypot(p.x-spots[0][0],p.z-spots[0][1])<.4){
      const [x,z,a]=spots[0];
      // Only resolve an overlap at the default spawn. Never warp a driver or a returning visitor.
      for(const [dx,dz] of [[0,0],[1.32,0],[0,1.25],[1.32,1.25],[2.64,0],[2.64,1.25],[0,2.5],[1.32,2.5],[2.64,2.5],[-1.32,0],[-1.32,1.25],[-1.32,2.5]]){
        if(!roster.some(r=>!r.inside&&Math.hypot(r.x-x-dx,r.z-z-dz)<.85)){
          if(dx||dz)place(x+dx,z+dz,a);break;
        }
      }
    }
  }
  async function enter(){
    if(busy||seat)return;
    if(!cloud.ready)return go('telegram');
    if(trip.state||social.pendingReturn||trip.remembered())return social.open();
    if(muted())return social.act('so:privacy');
    if(selfOutside())return toast('Выйди на улицу и заверши текущее занятие');
    // A cancelled enter cannot release a newer visit that reused the same slot.
    const run=++gen,start=performance.now(),visit=next(true),cancel=next(true);busy=true;draw();
    try{
      const data=await cloud.api('live',{action:'enter',consent:true,seq:visit,pose:pose(),festival:festival?.poll(true)});
      if(gen!==run||trip.state||document.hidden||selfOutside()||opened()!==liveId){
        if(data?.seat)cloud.api('live',{action:'leave',seat:data.seat,seq:cancel},true).catch(()=>{});
        return;
      }
      receive(data,start,true);
      if(!seat)throw Error('closed');
      due=0;close();arrival=self+' · в селе '+(roster.length+1)+' из 12';toast(arrival,2000);festival?.entered();
    }catch(e){if(gen===run)toast(msg(e))}
    finally{if(gen===run){busy=false;draw()}}
  }
  async function sync(t){
    const run=gen,order=operation;inflight=true;lastSync=t;
    try{
      const data=await cloud.api('live',{action:'sync',seq:next(),seat,pose:pose(),festival:festival?.poll()});
      if(run===gen&&order===operation)receive(data,t);
    }catch(e){
      if(run!==gen||order!==operation)return;
      if(['private','closed','already','telegram'].includes(e.message)){leave(true,false);toast(msg(e));return}
      misses++;
    }finally{
      if(gen===run){
        inflight=false;
        const fast=moving||roster.some(u=>Math.abs(u.net.speed)>.2);
        due=order!==operation?0:misses?performance.now()+Math.min(4500,450*misses):t+(festival?.driving?185:!roster.length?1300:fast?235:590);
      }
    }
  }
  const wrap=d=>Math.atan2(Math.sin(d),Math.cos(d));
  function sample(u,dt,t){
    const q=u.net,age=Math.max(0,(t-q.at)*.001);
    const car=q.car>=0,coast=Math.abs(q.speed)>.15?Math.min(car?.34:.24,age):0;
    const s=1-Math.exp(-dt*(car?13:16));
    u.x+=(q.x+u.vx*coast-u.x)*s;u.z+=(q.z+u.vz*coast-u.z)*s;
    u.ix+=((q.ix||0)-u.ix)*s;u.iz+=((q.iz||0)-u.iz)*s;
    u.a+=wrap(q.a-u.a)*s;u.speed+=((age>1.3?0:q.speed)-u.speed)*s;u.run=age<1.3&&!!q.run;
    u.lift+=(q.lift-u.lift)*s;
    u.action=q.action||(!car&&q.gesture==='wave'&&t-q.gestureAt<2700?'wave':'');
    u.stale=age>4;
  }
  function tick(t,dt){
    if(opened()===liveId&&t>refreshAt&&!held){refreshAt=t+500;draw()}
    if(!seat||document.hidden)return;
    if(trip.state||selfOutside()||muted()){
      leave(true,!trip.state);if(!trip.state&&!muted())toast('Ты вышел из общего села. Вернуться можно через «Вместе»');
      return;
    }
    const at=now();
    festival?.tick(t,dt);
    if(gesture&&at-gestureAt>6500){gesture='';gestureAt=0;due=0}
    p.liveWave=gesture==='wave'&&at-gestureAt<2700&&p.car<0&&!p.action&&!p.hit;
    if(t-seen>12000){roster=[];if(t-seen>60000){leave(true);toast('Сеанс завершён. Открой «Вместе», чтобы вернуться');return}}
    const walking=Math.abs(p.speed)>.2;
    if(moving!==walking){moving=walking;due=0}
    if(!inflight&&!busy&&t>=due&&t-lastSync>110)sync(t);
    for(const u of roster)sample(u,dt,at);
  }
  // Give simultaneous arrivals distinct lanes at the door and in the aisle.
  // Use real poses only to skip occupied spots, never move a walking visitor.
  function arrivalPoint(base,inside){
    if(!seat)return base;
    const [x,z,a]=base,slot=roster.filter(u=>u.pid<seat).length;
    for(let i=0;i<12;i++){
      const n=(slot+i)%12,lane=[0,1,-1,2][n%4],row=Math.floor(n/4);
      const dx=inside?[0,1,-1,2][Math.floor(n/3)]*.93:Math.sin(a)*lane*1.05+Math.cos(a)*row;
      const dz=inside?[0,.86,-.86][n%3]:-Math.cos(a)*lane*1.05+Math.sin(a)*row;
      const occupied=roster.some(({net:u})=>!!u.inside===inside&&
        Math.hypot((inside?u.ix:u.x)-x-dx,(inside?u.iz:u.z)-z-dz)<.79);
      if(!occupied)return [x+dx,z+dz,a];
    }
    return base;
  }
  const nearby=()=>roster.filter(u=>here(u)&&gap(u)<(p.inside?35:124)&&now()-u.at<10000).sort((a,b)=>gap(a)-gap(b));
  function prompt(){
    if(!seat||p.car>=0||p.action||p.climb||p.inside||p.hit||p.lift)return;
    const u=roster.filter(v=>here(v)&&!v.stale&&gap(v)<3.15&&Math.abs(v.speed)<1.9).sort((a,b)=>gap(a)-gap(b))[0];
    if(u)return ['lv:person:'+u.pid,u.relation==='incoming'?'Заявка':u.relation==='friend'?'Друг':'Знакомство'];
  }
  // The venue rotates on the server clock, even if players open different games.
  const meets=[
    [5,'Автосходка','Покажи машину у отеля. Кто первым бросит вызов до Маяка?','race'],
    [1,'Кофе в Мархарае','Собираемся внутри за кофе. Помаши тому, кого узнал.','tea'],
    [2,'Вечер у башни','Встречаемся у входа, чтобы сделать общее фото.','tower'],
    [13,'Выходи в круг','Встреться с другими игроками на танцплощадке базара.','wave'],
    [17,'Пробег от моста','Соберите колонну и проедьте от моста до отеля.','ride']
  ];
  const event=()=>meets[Math.floor(now()/900000)%meets.length];
  function eventButton(){
    if(festival)return festival.cards();
    const [i,title]=event(),mins=15-Math.floor(now()/60000)%15;
    const n=roster.filter(u=>Math.hypot(u.x-spots[i][0],u.z-spots[i][1])<23).length;
    return entry('event',title,names[i]+' · ещё '+mins+' мин'+(n?' · на месте '+n:''),'flag');
  }
  const entry=(id,title,hint,image='people',cls='')=>b('lv:'+id,
    '<i>'+icon(image,22)+'</i><span><strong>'+html(title)+'</strong><small>'+html(hint)+'</small></span><em>›</em>','lv-line '+cls);
  const button=(id,title,cls='')=>b('lv:'+id,title,cls,busy);
  const label=u=>u.stale?'Связь с задержкой':u.action==='dance'?'Танцует':u.gesture&&now()-u.gestureAt<6600?words[u.gesture]:
    u.inside?'В Мархарае':u.car>=0?cars[u.car]:'Пешком';
  const distText=u=>Math.ceil(gap(u))+'\u00a0м';
  const desc=u=>(u.relation==='incoming'?'Хочет дружить':u.relation==='sent'?'Заявка отправлена':label(u))+' · '+distText(u);
  const hint=()=>trip.state?'Моя компания · '+(trip.state.peers.length+1)+' / 4':seat?'Общее село · '+(roster.length+1)+' / 12':
    social.policy==='solo'?'Играю один':social.policy==='hidden'?'Невидимка':'Выбрать, с кем играть';
  const phone=()=>b('liveWorld','<i>'+icon('people',22)+'</i><span><strong>Живые Кубачи</strong><small>'+hint()+'</small></span><b>›</b>','lv-door');
  const note=text=>'<p class="lv-note">'+text+'</p>';
  function modesPage(){
    if(!cloud.ready)return note('Открой основную игру в Telegram для встречи с другими игроками.')+b('telegram','Открыть в Telegram','main')+b('close','Играть одному');
    const resume=trip.state||social.pendingReturn||trip.remembered();
    const disabled=muted()||resume||selfOutside();
    const message=resume?'Заверши поездку в компании перед входом.':muted()?'Сейчас ты скрыт от других игроков.':selfOutside()?'Доступно на улице и в Мархарае.':'Видны твой герой, машина и место в игре. Вместо имени — псевдоним. Голос и чат только для компании.';
    const call=resume?button('friends','К компании','main'):muted()?button('privacy','Изменить доступ','main'):disabled?b('close','Вернуться в игру'):button('enter',busy?'Подключаемся…':'Войти в общее село','main');
    return '<div class="lv-modes"><section class="lv-poster"><div><small><i></i> ДО 12 ИГРОКОВ</small><strong>'+modes[0]+'</strong></div></section>'+
      note(message)+'<div class="lv-choices">'+call+(!resume?entry('friends',modes[1],'Закрытая компания до четырёх','people'):'')+
      (resume?'':entry('solo',modes[2],social.policy==='solo'?'Приглашения отключены':'Скрыть статус и отключить приглашения','hero'))+'</div></div>';
  }
  function village(){
    const down=performance.now()-seen>3800;
    const sorted=roster.slice().sort((a,b)=>(b.relation==='incoming')-(a.relation==='incoming'));
    return '<div class="lv-self"><i></i><strong>'+html(self)+'</strong><span>'+(down?'Нет связи':(roster.length+1)+' / 12')+'</span>'+b('lv:leave','Выйти','lv-exit')+'</div>'+
      '<div class="lv-commands"><div class="lv-duo">'+button('wave',icon('hand',18)+' Привет')+button('gestures','Позвать　›')+'</div>'+
      '<div class="lv-duo">'+b('map','Карта')+button('friends','С друзьями')+'</div></div>'+eventButton()+
      (roster.length?'<h3>Сейчас в селе</h3>'+sorted.map(u=>entry('person:'+u.pid,u.name,desc(u),u.car>=0?'auto':'hero',u.relation==='incoming'?'lv-new':'')).join(''):
       note(down?'Проверяем соединение':'Ты здесь первым. Можно ездить по селу. Когда кто-то войдёт, вы увидите друг друга на карте.'))+
      (blockedList.length?button('muted','Скрытые игроки · '+blockedList.length,'lv-sub'):'');
  }
  function contact(u){
    if(!u)return note('Игрок вышел из общего села.')+button('list','К остальным');
    const rel=u.relation,can=rel==='friend';
    return '<div class="lv-self"><i></i><strong>'+html(u.name)+'</strong><span>'+distText(u)+'</span></div>'+
      note(label(u))+(can?button('invite:'+u.pid,'Позвать в компанию','main')+note('Вы уже друзья. Для поездки, гонки и рации вы перейдёте в отдельную компанию.'):
      note('После подтверждения дружбы вы увидите имена друг друга из Telegram.')+
      (rel==='incoming'?button('accept:'+u.pid,'Принять заявку','main')+button('dismiss:'+u.pid,'Отклонить'):
      rel==='sent'?note('Заявка отправлена')+button('dismiss:'+u.pid,'Отменить заявку'):button('request:'+u.pid,'Предложить дружбу','main')))+
      '<div class="lv-duo">'+button('wave','Помахать')+button('list','Все игроки')+'</div>'+
      button('block:'+u.pid,'Скрыть друг от друга','lv-sub');
  }
  function draw(force=false){
    if(opened()!==liveId)return;
    const box=el.querySelector('#lv-pane');if(!box)return;
    if(!seat)page='start';
    const [i,title,brief,signal]=event();
    const body=page==='start'?modesPage():festival&&festival.handles(page)?festival.page(page):page==='person'?contact(byId(focus)):
      page==='muted'?blockedList.map(u=>entry('unblock:'+u.pid,u.name,'Снова видеть друг друга')).join('')+button('list','Назад'):
      page==='gestures'?note('Те, кто рядом, увидят твой сигнал.')+
        [['race','До Маяка?','flag'],['ride','Прокатимся?','auto'],['tea','На кофе!','cup'],['photo','Соберёмся для фото','camera'],['tower','К башне!','map']].map(([k,l,ic])=>button(k,icon(ic,20)+' '+l)).join('')+button('list','Назад','lv-sub'):
      page==='event'?'<h3>'+title+'</h3>'+note(brief)+note(names[i]+' · '+Math.round(Math.hypot(p.x-spots[i][0],p.z-spots[i][1]))+' м')+
        b('mark'+i,'Показать путь','main')+button(signal,'Позвать остальных')+b('phCamera','Сделать фото')+button('list','Назад','lv-sub'):village();
    if(!force&&painted===body)return;
    if(held&&!force)return;
    const cur=box.closest('.sheet'),top=cur?.scrollTop||0;
    const key=box.contains(document.activeElement)&&document.activeElement.dataset?.go;
    painted=body;box.innerHTML=body;
    if(key)Array.from(box.querySelectorAll('button')).find(n=>n.dataset.go===key)?.focus({preventScroll:true});
    if(cur)cur.scrollTop=top;
  }
  function show(to=seat?'list':'start',id){
    page=to;focus=id;held=false;
    const notify=document.getElementById('notify');
    if(notify&&(arrival&&notify.textContent===arrival||festival?.handles(to)||to!=='start'&&/ · Зовёт |^Сбор на гонку · |^Село собирается · /.test(notify.textContent)))notify.hidden=true;
    arrival='';
    const title=festival?.handles(to)?festival.title(to):to==='person'?'Знакомство':to==='gestures'?'Сигналы':to==='muted'?'Скрытые игроки':to==='event'?'Встреча в селе':'Живые Кубачи';
    sheet(title,'<div id="lv-pane"></div>',liveId,'Кубачи　/　Вместе');
    if(to!=='start'&&to!=='list')tg.back(()=>show());
    draw(true);
  }
  async function act(id){
    const [,op,target]=id.split(':');
    if(id===liveId||op==='list'){festival?.cancelRedirect();return show()}
    if(op==='event'&&festival&&seat)return festival.act('lf:event');
    if(op==='leave'){leave();return}
    if(busy)return;
    if(op==='friends')return social.open();
    if(op==='privacy')return social.act('so:privacy');
    if(op==='solo'){
      if(social.policy==='solo'){close();return}
      busy=true;draw();
      try{await cloud.api('social',{action:'policy',policy:'solo'});social.refresh();if(opened()===liveId)close();toast('Играешь один · приглашения выключены')}
      catch(e){toast(msg(e))}finally{busy=false;draw()}return;
    }
    if(op==='enter')return enter();
    if(!seat)return show();
    if(['gestures','event','person','muted'].includes(op))return show(op,target);
    if(words[op]){
      const t=now();
      if(t-gestureAt<2200)return toast('Сигнал уже виден');
      gesture=op;gestureAt=Math.round(t);due=0;close();toast(op==='wave'?'Ты передаёшь привет':'Сигнал отправлен');return;
    }
    if(op==='invite'){
      const u=byId(target);
      if(!u?.friendCode)return social.open();
      // The friend code exists only after mutual approval.
      return social.act('so:invite:'+u.friendCode);
    }
    if(!['request','accept','dismiss','block','unblock'].includes(op))return;
    const run=gen,start=performance.now();operation++;busy=true;draw(true);
    try{
      const v=await cloud.api('live',{action:op,seat,peer:target});
      if(run!==gen)return;
      receive(v,start);due=0;
      if(op==='accept'){social.refresh();toast('Вы друзья! Теперь можно играть в компании')}
      if(op==='request')toast('Заявка отправлена');
      if(op==='block')toast('Вы больше не видите друг друга в общем селе');
      if(opened()===liveId&&!['request','accept'].includes(op))show();
    }catch(e){if(gen===run)toast(msg(e))}
    finally{if(gen===run){busy=false;draw(true)}}
  }
  el.addEventListener('pointerdown',()=>{if(opened()===liveId)held=true});
  for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,()=>{held=false});
  window.addEventListener('pagehide',()=>leave(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)due=0});
  window.addEventListener('online',()=>{due=0});
  async function submit(request){
    if(!seat||busy)return;
    const run=gen;operation++;busy=true;
    const syncAction=async festival=>{
      const start=performance.now();
      const data=await cloud.api('live',{action:'sync',seat,pose:pose(),seq:next(),festival});
      if(run!==gen)return;
      receive(data,start);return data.event;
    };
    try{
      try{
        const reply=await syncAction(request);
        if(reply)return reply;
      }catch(e){
        if(['private','closed','already','telegram'].includes(e.message))throw e;
      }
      // The reply may have been lost after the server committed the action.
      // Check the authenticated board once, without resending the change.
      if(run!==gen)return;
      const data=await syncAction({op:'view'});
      if(run!==gen||!data)return;
      if(data.cycle!==request.cycle)return {error:'round'};
      const saved=request.op==='park'?data.cars?.some(c=>c.pid===seat):
        request.op==='vote'?data.cars?.some(c=>c.pid===request.peer&&c.mine):
        request.op==='withdraw'?data.model==null:data.helped;
      if(saved)return data;
      toast('Действие не подтверждено. Попробуй ещё раз');
    }catch(e){if(run===gen)toast(msg(e))}
    finally{if(gen===run){busy=false;due=0;draw()}}
  }
  const festival=ui?window.KubachiFestival({...ui,cloud,p,trip,opened,close,go,spots,names,cars,place,tg,b,html,icon,toast,
    now,submit,byId,show,draw,seat:()=>seat,self:()=>self,roster:()=>roster,
    current:()=>opened()===liveId?page:'',wake:()=>{due=0},signal:key=>{gesture=key;gestureAt=Math.round(now());due=0}}):null;
  return {festival,cancelEntry(){festival?.cancelRedirect();if(!seat&&busy)reset()},act,tick,phone,leave,prompt,nearby,caption:label,list:()=>show(),get active(){return active()},
    arrivalPoint,get seat(){return seat},get people(){return roster},get count(){return seat?roster.length+1:0},get requests(){return roster.some(u=>u.relation==='incoming')}};
};
