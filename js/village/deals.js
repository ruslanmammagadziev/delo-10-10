// The village phone and the world share one mission controller. No extra loop,
// transport, or overlay over the steering controls.
window.KubachiDeals=function(ui){
  const {p,trip,cloud,h,data,save,friend,el,html,b,phone,toast,close,news,ping}=ui;
  const R=KubachiDealRules,cover=KubachiDealCover;
  const archive=h.dealLog||=[],paid=h.dealPaid||=[];
  const now=()=>solo?soloTime:trip.now();
  let solo,soloTime=0,localDt=0,scene,loadedId,borrowed,invited,seenInvite,opening=false;
  let current,objective,lastTalk,lastStep,tipUntil=0,tip='',lastInvitation='',livePanel='';
  const game=()=>solo||trip.state?.deal,me=()=>solo?'solo':trip.state?.me;
  const member=g=>g?.members.indexOf(me())??-1;
  const active=()=>R.live(game())&&member(game())>=0;
  const playing=()=>R.open(game());
  const participants=(g,peers=[])=>g.members.map(pid=>{
    const u=pid===me()?p:peers.find(x=>x.pid===pid)||trip.state?.peers.find(x=>x.pid===pid);
    return R.player(u,pid,!!u?.stale);
  });
  const title=g=>R.item(g.key).title;
  const name=pid=>pid===me()?'Ты':html(trip.state?.peers.find(u=>u.pid===pid)?.heroName||trip.state?.peers.find(u=>u.pid===pid)?.name||'Связь потеряна');
  const label=t=>'<small>'+t+'</small>';
  const inset=(id,text,c='')=>b(id,text,'ed-btn '+c);
  const primary=(id,text)=>inset(id,text,'main');
  const two=(left,right)=>'<div class="ed-pair">'+left+right+'</div>';
  const front=(key,mode='')=>{
    const x=R.item(key);
    return '<div class="ed-art">'+cover(key)+'<div>'+label(mode||x.place)+'<strong>'+(key==='rush'?'Почта<br>последнего рейса':x.title)+'</strong><span>'+(mode==='Развязка'?x.place:'≈ '+x.minutes+' мин　·　до '+(x.reward+(h.garageShop&&['rescue','service'].includes(key)?70:0))+' ✦')+'</span></div></div>';
  };
  const page=(name,title,content,back='deal')=>{
    phone.page('deal',title,'<div class="ed" data-ed="'+name+'">'+content+'</div>',back);
    ui.back(()=>back==='close'?close():ui.go(back));
  };
  const visible=id=>ui.opened==='phone'&&!!el.querySelector('[data-ed="'+id+'"]');
  const quote=x=>'<div class="ed-quote">'+label(x.caller)+'<p>'+x.intro+'</p></div>';
  const pitch={
    fridge:'Диван занесли? Теперь Гасан просит забрать холодильник. Угадайте, что внутри.',
    rescue:'Шамиль застрял в глине. Сможете вытащить «Ниву» и спасти яйца?',
    festival:'Фонари, пляски с пальтаром и салют. Только кто-то выключил свет.',
    case:'В отеле сейчас будут двое за одним чемоданом. Угадай, кого охрана пустит первым?',
    sofa:'Вы же рядом, да? Диван до двери донести, там всего три ступеньки…'
  };
  const categories=['Большие дела','На пять минут','Горная дорога','Праздник у школы','Автосервис','Истории двора','Старый перевал'];
  const category=i=>categories[i];
  let outing=false,season=false;
  function menu(){
    if(playing())return room();
    const groups=(season?[R.games[5]]:outing?[{items:[...R.games[2].items,...R.games[4].items,...R.games[6].items]},R.games[3]]:R.games.slice(0,2)).map((m,i)=>{
      if(season)i=5;else if(outing)i+=2;
      const x=m.items[0];
      return '<section>'+b('deal:pick:'+x.key,front(x.key,category(i))+'<span class="ed-hook">'+pitch[x.key]+'</span>','ed-feature')+
        (m.items.length>1?'<details class="air-fold" name="adventures"><summary>Другие задания · '+(m.items.length-1)+'</summary><div class="ed-rest">'+m.items.slice(1).map(z=>b('deal:pick:'+z.key,'<span>'+cover(z.key)+'</span><strong>'+z.title+'</strong>'+label(z.minutes+' мин · до '+(z.reward+(h.garageShop&&['rescue','service'].includes(z.key)?70:0))+' ✦'))).join('')+'</div></details>':'')+'</section>';
    });
    page('home','Есть дело','<div class="ed-tabs">'+b('deal:stories','Приключения',outing||season?'':'ed-selected')+b('deal:outing','Жизнь села',outing?'ed-selected':'')+b('deal:season','Дворы',season?'ed-selected':'')+'</div>'+groups.join('')+
      two(inset('deal:log','Мои истории'+(archive.length?' · '+archive.length:'')),season?inset('cl:home','Мой двор'):outing?inset('phCup','Кубок недели'):inset('phJobs','Работа и бизнес')),'phone');
  }
  function log(){
    page('log','Мои истории',archive.length?archive.map(x=>'<article>'+label('День '+x.day+' · '+R.item(x.key).title+' · '+x.count+' игр. · +'+x.reward+' ✦')+
      '<h3>'+html(x.title)+'</h3><p>'+html(x.text)+'</p>'+inset('deal:pick:'+x.key,'Сыграть заново')+'</article>').join(''):'<p>Здесь останутся твои развязки, награды и истории с друзьями.</p>'+primary('deal','Выбрать дело'));
  }
  function pick(key){
    const x=R.item(key),r=trip.state;
    page('detail',key==='service'?'Автосервис':category(R.games.findIndex(m=>m.items.includes(x))),front(key)+quote(x)+
      (key==='service'?'<p class="ed-note">На ремонт приедет '+ui.cars[h.auto]+'. После приёмки ремонт запишется в бортовой журнал. За работу платит автоклуб.</p>':'')+
      '<div class="ed-roles">'+label('Роли · 1–4 игрока')+x.roles.map((t,i)=>'<span><em>0'+(i+1)+'</em>'+t+'</span>').join('')+'</div>'+
      (r?primary('deal:invite:'+key,'Предложить компании · '+(r.peers.length+1)+'/4')+label('Друзья увидят приглашение в игре. Можно начать и без них.'):
      primary('deal:solo:'+key,'Начать одному')+inset(cloud.ready?'deal:invite:'+key:'telegram',cloud.ready?'Собрать друзей':'С друзьями в Telegram'))+
      '<p class="ed-note">1–4 игрока. Сразу окажешься на месте. '+(key==='sofa'?'Если ты один, Гасан возьмётся за другой край.':'Можно пройти одному.')+'</p>');
  }
  const commands=(v,phase,secondary=false)=>v.actions.map(([id,text],j)=>
    (j||secondary?inset:primary)('deal:do:'+phase+':'+id,html(text))).join('');
  function room(){
    const g=game(),i=member(g);
    if(!playing())return menu();
    const x=R.item(g.key),r=trip.state,lead=g.lead===me(),host=r?.mine;
    if(g.status==='invite'){
      seenInvite=g.id;
      const absent=g.members.some(pid=>pid!==me()&&!r.peers.some(y=>y.pid===pid));
      const rows=g.members.map((pid,j)=>'<div class="ed-seat">'+label(x.roles[j])+'<strong>'+name(pid)+(pid===g.lead?' ★':'')+'</strong></div>').join('');
      return page('lobby','Сбор команды',front(x.key)+quote(x)+rows+
        (i<0?primary('deal:join','Присоединиться'):
        (lead?primary('deal:start',g.members.length>1?'Начать вместе':'Начать одному'):label('Старт даёт '+name(g.lead)))+
        (g.members.length>1&&g.key!=='service'?inset('deal:swap','Поменяться ролями'):'')+
        (r.peers.length<3?inset('share','Позвать друзей'):'')+
        (!lead?inset('deal:leave','Выйти из команды'):'')+(absent?inset('deal:recover','Убрать выбывших'):'') )+
        (lead||host?inset('deal:ask','Отменить сбор','ed-link'):'')+
        label('Можно закрыть телефон. Сбор останется открыт.'),'phone');
    }
    const stop=lead||host?inset('deal:ask','Завершить досрочно','ed-link'):'';
    if(i<0)return page('spectator',x.title,'<p>Компания уже в пути. Следующее дело можно начать вместе.</p>'+stop,'phone');
    const v=current||R.game(g).view(g,i,participants(g),now());
    livePanel=g.lead+'|'+g.phase+'|'+JSON.stringify(v.actions);
    page('live','Есть дело',front(x.key,v.role||x.caller)+'<article>'+label((g.key==='derby'?'Матч ':'Шаг ')+v.step)+'<h3>'+html(v.title)+'</h3><p>'+html(v.detail)+'</p>'+
      '<p class="ed-line">'+html(v.line||lastTalk||'')+'</p>'+'</article>'+
      commands(v,g.phase,true)+inset('close','Вернуться в игру','main')+
      (g.members.length>1?inset('companyChat','Чат команды'):'')+stop,'phone');
  }
  function ending(e){
    page('end','Дело завершено',front(e.key,'Развязка')+'<article><h3>'+html(e.title)+'</h3><p>'+html(e.text)+'</p>'+
      '<div class="ed-prize">'+(e.reward?'+'+e.reward+' ✦':'Без награды')+(e.bonus?' (бокс +'+e.bonus+' ✦)':'')+'　·　'+e.count+' '+(e.count===1?'игрок':'игрока')+'</div></article>'+
      primary('close','Вернуться в село')+
      (['service','rescue'].includes(e.key)&&!h.garageShop?inset('business',h.serviceCount>=2?'Доступен свой бокс · +70 ✦':'До своего бокса · ещё один заказ'):'')+two(inset('deal:pick:'+e.key,'Переиграть'),inset('deal','Другие дела')),'close');
  }
  function finish(g,quiet=false){
    if(archive.some(e=>e.id===g.id)||paid.includes(g.id))return;
    if(!g.id.startsWith('solo-')){
      paid.unshift(g.id);paid.length=Math.min(512,paid.length);
    }
    const {title,text}=g.end;
    const bonus=ui.apply(g),reward=g.end.reward+bonus;
    const e={title,text,reward,bonus,id:g.id,key:g.key,day:h.day,count:g.count??g.members.length};
    archive.unshift(e);archive.length=Math.min(archive.length,24);
    data.silver+=reward;
    if(reward)friend(({case:0,rush:7,signal:3,sofa:1,cake:5,herd:7,rescue:6,service:1,derby:2,festival:3,fridge:1,power:3,setup:8,master:4,ram:7,trail:6})[g.key],1,title);
    news.book.deal={title,text,key:g.key,day:h.day,read:false,heard:[]};
    save();if(quiet)return;
    ping();
    if(ui.canShow()||visible('live'))ending(e);
    else toast(title+' · +'+reward+' ✦ · Есть дело → Мои истории');
  }
  function send(op,extra={}){
    const g=trip.state?.deal;
    if(!trip.send({deal:{op,id:g?.id,phase:g?.phase,rev:g?.rev||0,...extra}}))toast('Проверь связь с компанией');
  }
  async function begin(key,together){
    if(opening||!R.item(key))return;
    if(playing())return room();
    if(ui.blocked())return toast('Выйди на улицу и заверши текущую поездку или задание');
    if(!together){
      if(trip.state)return pick(key);
      soloTime=Date.now();localDt=0;
      solo=R.offer(key,'solo','solo-'+soloTime,soloTime);
      if(key==='service')Object.assign(solo,{model:h.auto,color:h.paint[h.auto]||0,repair:true});
      R.start(solo,soloTime);
      return close();
    }
    if(!trip.state){
      if(!cloud.ready)return ui.go('telegram');
      opening=true;
      try{if(!await trip.enter())return toast('Сейчас не удалось собрать компанию')}
      catch{return toast('Нет связи. Попробуй снова или начни одному.')}
      finally{opening=false}
    }
    if(playing())return room();
    send('offer',{key,model:h.auto,color:h.paint[h.auto]||0});toast('Зовём компанию…');
  }
  // A repeated gesture becomes available only after the previous input was
  // acknowledged. The room clock corrects for latency, the local guard covers
  // a render frame between a tap and the next state update.
  function locked(g,action){
    if(solo||!g)return false;
    const pending=trip.pendingDeal;
    if(pending?.id===g.id&&pending.phase===g.phase&&pending.op==='do')return true;
    const next=action==='pull'?g.next:action==='wind'?g.until:0;
    return !!next&&now()<next+90&&g.at<next;
  }
  function updateButtons(node,g){
    if(!node||!g)return;
    for(const button of node.children){
      if(button.tagName!=='BUTTON'||!button.dataset.go?.startsWith('deal:do:'))continue;
      const disabled=locked(g,button.dataset.go.split(':')[3]);
      if(button.disabled!==disabled)button.disabled=disabled;
    }
  }
  function act(id){
    const [,op,value,arg]=id.split(':'),g=game();
    if(!op)return menu();
    if(op==='stories'||op==='outing'||op==='season'){season=op==='season';outing=op==='outing';return menu()}
    if(op==='log')return log();
    if(op==='pick'){season=R.games[5]?.items.some(x=>x.key===value);outing=['trail','service','rescue','festival','derby'].includes(value);return playing()?room():pick(value)}
    if(op==='solo'||op==='invite')return begin(value,op==='invite');
    if(!playing())return menu();
    if(op==='ask')return page('ask','Закончить дело?','<p>Команда вернётся в село. За незавершённое дело серебро не начисляется.</p>'+primary('deal','Остаться')+inset('deal:cancel','Закончить для всех'));
    if(op==='do'){
      if(!active()||locked(g,arg)||String(g.phase)!==value||!current?.actions.some(a=>a[0]===arg))return;
      if(ui.opened)close();
      if(solo)R.advance(g,participants(g),now(),0,arg);
      else{
        send('do',{action:arg});
        updateButtons(document.querySelector('.ed-keys>div'),g);
      }
      return;
    }
    if(op==='cancel'&&solo){solo=null;close();return}
    if(op==='join'||op==='start'){
      if(ui.blocked())return toast('Сначала выйди на улицу и заверши поездку');
    }
    send(op);
    if(op==='cancel'||op==='leave')close();
  }
  function dispose(peers){
    scene?.dispose();scene=loadedId=current=objective=null;
    if(borrowed)ui.endTow(borrowed);
    borrowed=false;
    lastStep=lastTalk=tip='';tipUntil=0;
    delete p.carriedHandle;
    for(const u of peers)delete u.carriedHandle;
  }
  let lastMail;
  for(const receipt of cloud.dealMail||[])finish(receipt,true);
  function tick(dt,peers){
    const g=game(),i=member(g),mail=trip.state?.dealMail;
    if(mail&&mail.at(-1)?.id!==lastMail){
      lastMail=mail.at(-1).id;
      for(const entry of mail)finish(entry,entry.id!==g?.id);
    }
    if(loadedId&&(!active()||loadedId!==g.id))dispose(peers);
    if(!R.open(g)){
      if(g?.status==='done'&&i>=0&&solo)finish(g);
      else if((lastInvitation&&visible('lobby'))||visible('live')||visible('spectator'))menu();
      lastInvitation=invited='';
      solo=null;
      return [];
    }
    const tag=g.id+g.status+g.lead+g.members.join('/')+(trip.state?.peers.map(u=>u.pid).join('/')||'');
    if(g.status==='invite'){
      if(lastInvitation!==tag){
        if(visible('lobby')||g.lead===me()&&visible('detail')||ui.opened==='friends')room();
        else if(invited!==g.id&&i<0)toast(name(g.lead)+' зовёт · '+title(g)+' · Телефон → Есть дело',5200);
        invited=g.id;lastInvitation=tag;
      }
      return [];
    }
    if(i<0){if(visible('lobby'))room();return []}
    const m=R.game(g);
    if(loadedId!==g.id){
      if(!ui.canShow()&&!['phone','friends','sheet','map','chat'].includes(ui.opened))return [];
      loadedId=g.id;lastInvitation='';
      // Do not drag a returning player back to the start in the middle of a trip.
      if(solo||!g.arrived?.[me()])ui.start(g.starts[i],g.key,i);else close();
      borrowed=g.key==='rescue'&&!i?7:g.key==='trail'?[3,7,3,7][i]:null;
      scene=m.scene(ui);
    }
    const players=participants(g,peers);
    if(solo&&!ui.opened&&!document.hidden&&ui.world.ready(p.x,p.z)){
      localDt+=dt;
      while(localDt>=.05&&R.live(g)){
        soloTime+=50;localDt-=.05;
        R.advance(g,players,soloTime);
      }
    }
    if(!R.live(g))return [];
    const t=now(),v=current=m.view(g,i,players,t);
    objective={page:'deal',at:'deal',label:v.step+' · '+v.role,title:v.title,radius:v.r};
    ui.target(v.x,v.z,v.title);
    const stage=g.phase+'|'+v.detail;
    if(v.line&&lastTalk!==v.line){
      tip=lastTalk=v.line;tipUntil=t+4100;
    }else if(lastStep!==stage&&(!v.line||t>=tipUntil)){
      tip=v.detail;tipUntil=t+5000;lastStep=stage;
    }
    if(visible('live')){
      if(livePanel!==g.lead+'|'+g.phase+'|'+JSON.stringify(v.actions))room();
      else for(const [selector,txt] of [['article h3',v.title],['article p',v.detail],['.ed-line',v.line||lastTalk]]){
        const node=el.querySelector('.ed '+selector);
        if(node&&node.textContent!==txt)node.textContent=txt;
      }
    }
    if(visible('live'))updateButtons(el.querySelector('.ed'),g);
    return scene.tick(g,i,players,t,dt,peers)||[];
  }
  // Update just the context keys. Recreating the stick cancels a held finger.
  function hud(root){
    let bar=root.querySelector('.ed-keys');
    if(!current||!active()||p.hit||p.inside||p.climb){bar?.remove();return}
    if(!bar){
      bar=document.createElement('aside');bar.className='ed-keys';
      bar.innerHTML='<span></span><div></div>';root.append(bar);
    }
    const g=game();
    const text=trip.waiting?'Восстанавливаем связь…':now()<tipUntil?tip:'';
    if(bar.firstChild.textContent!==text)bar.firstChild.textContent=text;
    let gauge=bar.querySelector('.ed-meter');
    if(current.meter!=null){
      if(!gauge){
        gauge=document.createElement('i');gauge.className='ed-meter';
        gauge.setAttribute('aria-hidden','true');
        bar.insertBefore(gauge,bar.lastChild);
      }
      gauge.style.setProperty('--pos',current.meter*100+'%');
    }else gauge?.remove();
    const sig=g.phase+'|'+JSON.stringify(current.actions);
    if(bar.dataset.actions!==sig){
      bar.dataset.actions=sig;
      bar.lastChild.innerHTML=commands(current,g.phase);
    }
    updateButtons(bar.lastChild,g);
  }
  return {act,tick,hud,loan:()=>active()&&borrowed?borrowed:null,key:()=>active()?game().key:null,playing,active,onFoot:()=>active()&&['derby','festival','service','sofa','cake','herd','ram','fridge','power','master'].includes(game().key),goal:()=>active()?objective:null,
    prompt:()=>playing()?inset('deal',R.live(game())?'Дело в пути · '+title(game()):'Сбор · '+title(game()),'main'):'',
    invite:()=>game()?.status==='invite'&&member(game())<0&&seenInvite!==game().id};
};
