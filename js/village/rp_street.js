// One contextual card for the street. Keep the same button nodes under a finger
// while the server refreshes distances, job phases and countdowns.
window.KubachiStreetDesk=function(ui,desk){
  const {live,p,html,icon,names,cars,go}=ui;
  const {view,button,box,note,grid}=desk;
  const R=VillageRules,now=live.clock;
  const dist=pt=>Math.hypot(p.x-pt[0],p.z-pt[1]);
  const meters=pt=>Math.round(dist(pt))+' м';
  const sec=t=>Math.max(0,Math.ceil((t-now())/1000));
  const wait=t=>Math.floor(sec(t)/60)+':'+String(sec(t)%60).padStart(2,'0');
  const active=()=>p.car>=0&&!p.ride&&Math.abs(p.speed||0)<1.2;
  const role=r=>R.roles[r]?.[0]||'Житель';
  const work=(cmd,label,main=true,off=false)=>button('work:'+cmd,label,main,off);
  const nav=i=>ui.isMarked(...R.places[i])?'':button('nav:'+i,'Маршрут');
  const panel=document.createElement('aside');
  panel.id='rp-street';panel.hidden=true;panel.setAttribute('aria-label','На смене');
  document.body.append(panel);
  let last='',next=0,pressed=false;
  panel.onpointerdown=()=>{pressed=true};
  panel.onpointerleave=panel.onpointerup=panel.onpointercancel=panel.onlostpointercapture=()=>{pressed=false};
  panel.onclick=e=>{
    const hit=e.target.closest('button');if(!hit||hit.disabled)return;
    if(hit.dataset.go)go(hit.dataset.go);
  };
  const idCard=d=>'<div class="rp-identity">'+icon('shield',33)+'<span>КУБАЧИ RP　·　№ '+html(d.no)+
    '<b>'+html(d.name)+'</b>'+html(d.title)+' · Патруль села</span></div>';
  function patrol(w){
    return (w.badge?idCard(w.badge):'')+
      grid(work('badge','Показать удостоверение'),ui.b('lv:talk','Голос рядом'))+
      box('Рация патруля',(ui.ptt?work('band',ui.ptt.onPatrol()?'Отключить канал патруля':'Подключиться к патрулю'):'')+
        note('Удерживай микрофон, чтобы говорить с патрулём. Сигналы передают твою точку. «Голос рядом» переключает канал на общий в радиусе 30 м. При прямом соединении собеседнику может быть виден твой IP-адрес.')+
        grid(...R.signals.map((text,i)=>work('radio:'+i,text,false)))+
        w.radio.map(d=>work('signal:'+d.pid,html(d.name)+' · '+R.signals[d.index],false)).join(''))+
      w.alerts.map(a=>box('Перехват · '+html(a.name),note(html(cars[a.car])+' · '+a.meters+' м · '+wait(a.until))+
        grid(work('track:'+a.pid,'На карте',false),work('intercept:'+a.pid,a.busy?'Уже в погоне':'Перехват',true,a.busy||p.car!==7||a.meters>=45)))).join('');
  }
  function risk(w){
    const [from,to,model]=w.route,run=w.run;
    if(run)return box('До точки · '+wait(run.until),note(names[to]+' · '+meters(R.places[to])+' · +'+run.fee+' ◈')+
      grid(nav(to),work('deliver:'+run.ref,model==null?'Сдать груз':'Сдать машину',true,!active()||dist(R.places[to])>=34))+
      work('abandon:'+run.ref,'Прервать · −2 репутации',false));
    return box(names[from]+' → '+names[to],note((model==null?'Забери посылку на любой машине.':'Заказ на '+html(cars[model])+'. На старте можно взять сюжетную машину. Чужие гаражи в безопасности.')+
      ' За 3 минуты довези до места. Награда '+(model==null?460:650)+' ◈.')+
      note('После старта патруль видит твою позицию. Остановка на 3 с в пределах 8 м от преследователя, выход из машины или срыв задания стоят 2 очка репутации.')+
      grid(nav(from),model!=null&&p.car!==model?work('targetCar','Взять машину',true,dist(R.places[from])>=34||p.car>=0):
        work('run',w.retry>now()?'Подожди '+sec(w.retry)+' с':'Начать с погоней',true,!active()||dist(R.places[from])>=34||w.retry>now())));
  }
  function repair(c){
    const owner=c.incoming,working=c.phase==='working',call=c.phase==='call';
    const hint=call?owner?'Ждём механика':'Вызов · '+meters(c.hood):
      working?'Под капотом · '+sec(c.hold+R.repairMs)+' с':owner?'Мастер едет · оставайся за рулём':
      p.car>=0?'Выйди и подойди к переднему крылу':dist(c.hood)<.94?'У капота · стой на месте':'К переднему крылу · '+meters(c.hood);
    const action=owner||working?'':call?work('respond:'+c.ref,'Выехать'):dist(c.hood)<.94&&p.car<0?
      work('begin:'+c.ref,'Чинить'):work('hood','Маршрут');
    return {hint,actions:action+work('cancel:'+c.ref,call&&!owner?'Отказаться':'Отменить',false)};
  }
  function card(w,c){
    const show=(id,title,detail,actions='',ic=R.roles[w.role]?.[2]||'jobs')=>({id,title,detail,actions,ic});
    const badge=w.peers.find(v=>v.badge?.until>now());
    if(c?.phase){
      const {hint,actions}=repair(c);
      return show(c.ref+c.phase,html(c.name)+' · 150 ◈',hint,actions,'tune');
    }
    if(c?.go){
      const status=c.hold?'Контакт · '+sec(c.hold+3000)+' с':c.go>now()?'Старт через '+sec(c.go)+' с':c.incoming?'Уходи от патруля':'Держись в 8 м у стоящей машины';
      return show(c.ref+'go','Погоня · '+wait(c.until),status,c.incoming&&w.run?work('deliver:'+w.run.ref,'Сдать · '+names[w.run.spot],true,!active()||dist(R.places[w.run.spot])>=34):'','shield');
    }
    if(c){
      const stop=c.kind==='stop';
      return show(c.ref,html(c.name)+' · '+wait(c.until),R.jobs[c.kind][0],
        (c.incoming?work('accept:'+c.ref,stop?'Права':'Принять · '+R.jobs[c.kind][1]+' ◈')+(stop?work('chase:'+c.ref,'Погоня',false):''):'')+
        work('cancel:'+c.ref,c.incoming?'Отказ':'Отменить',false),stop?'shield':'tune');
    }
    const lift=view().links.find(v=>v.kind==='lift'&&!v.ok&&v.pid&&now()-v.at<60000);
    if(lift){
      const {ref,incoming,name}=lift;
      const take=active()&&p.car===lift.model&&!p.lineVan;
      const reply=(yes,key,text)=>button((yes?'yes:':'no:')+ref,text+(ui.world.device.phone?'':'<kbd aria-hidden="true">'+key+'</kbd>'),yes,yes&&!take)
        .replace('<button','<button aria-keyshortcuts="'+key+'"');
      return {...show(ref,html(name),incoming?take?'Просится в машину':'Остановись, чтобы взять пассажира':'Ждём ответа водителя',
        incoming?reply(true,'Y','Подвезти')+reply(false,'N','Отказать'):
          button('stop:'+ref,'Отменить запрос'),'auto'),layout:'lift'};
    }
    const calls=view().links.filter(v=>v.kind==='taxi'&&!v.done);
    const call=calls.find(v=>v.ok)||calls.find(v=>now()-v.at<30000);
    if(call){
      const {ref,spot,pickup,seated}=call;
      if(!call.pid)return show(ref+'offline','Такси',call.incoming?'Пассажир вне сети':'Водитель вне сети',button('stop:'+ref,'Отменить вызов'),'auto');
      if(!call.ok&&!call.incoming)return show(ref,'Такси · '+html(call.name),'Ждём ответа · '+wait(call.at+30000),button('stop:'+ref,'Отменить вызов'),'auto');
      if(!call.ok)return show(ref,'Такси · '+html(call.name)+' · '+wait(call.at+30000),
        (pickup?meters(pickup)+' → ':'')+names[spot]+' · 300 ✦',button('yes:'+ref,'Принять',true)+button('no:'+ref,'Пропустить'),'auto');
      const pay=seated&&call.arrived&&active()&&dist(R.places[spot])<30;
      const action=call.incoming?(pay?button('fare:'+ref,'Завершить · 300 ✦',true):seated?nav(spot):work('pickup:'+ref,'К пассажиру')):
        p.ride||!call.invite?'':button('joinCar:'+ref,'Сесть в такси',true);
      const driving=call.incoming&&p.car>=0;
      return show(ref+'ride','Такси · '+html(call.name),!call.incoming&&!p.ride?(call.invite?'Машина у тебя':call.taxiMeters!=null?'Машина едет · '+call.taxiMeters+' м':'Ждём водителя'):call.incoming&&!seated&&pickup?(ui.isMarked(...pickup)?'К пассажиру':'До пассажира · '+meters(pickup)):ui.isMarked(...R.places[spot])?'В салоне':names[spot]+' · '+meters(R.places[spot]),
        (driving&&!seated&&pickup&&ui.isMarked(...pickup)?'':action)+(driving?'':button('stop:'+ref,'Отменить')),'auto');
    }
    if(badge)return show('badge'+badge.pid,'Патруль · удостоверение',idCard(badge.badge),'','shield');
    if(w.run){
      const {ref,until,spot,fee}=w.run,here=dist(R.places[spot])<34;
      return show(ref,role(w.role)+' · '+wait(until),ui.isMarked(...R.places[spot])?'':names[spot]+' · '+meters(R.places[spot]),here?
        work('deliver:'+ref,'Сдать · '+fee+' ◈',true,!active()||w.run.at+15000>now()):nav(spot));
    }
    if(p.lineVanNearby&&!w.role||w.role==='van')return desk.van.card(w);
    if(w.role==='patrol'){
      const msg=w.radio.find(d=>now()-d.at<14000),a=w.alerts.find(v=>!v.busy&&v.until>now());
      if(msg)return show('radio'+msg.at,'Рация · '+html(msg.name),R.signals[msg.index],work('signal:'+msg.pid,'К напарнику')+work('comms','Ответить',false));
      if(w.badge?.until>now())return show('own-id','Показываешь · до 12 м',idCard(w.badge));
      if(a)return show('alert'+a.pid,'Розыск · '+html(a.name),html(cars[a.car])+' · '+a.meters+' м · '+wait(a.until),
        (p.car===7?a.meters<45?work('intercept:'+a.pid,a.at+6000>now()?'Перехват · '+sec(a.at+6000)+' с':'Перехват',true,a.at+6000>now()):work('track:'+a.pid,'Преследовать'):work('car','Взять УАЗ'))+work('comms','Рация',false));
      const spot=R.patrol[w.post||0],driver=p.car===7&&!p.ride;
      const moving=driver&&!active();
      return show('patrol',driver&&!ui.isMarked(...R.places[spot])?'Пост · '+names[spot]:'Патруль',driver&&!ui.isMarked(...R.places[spot])?meters(R.places[spot]):'',
        (driver?dist(R.places[spot])<34?work('post','Пост · +145 ◈',true,!active()||w.next>now()):nav(spot):work('car','Взять УАЗ'))+
        (moving?'':work('badge','Показать ID',false)+work('comms','Рация',false)));
    }
    if(w.role==='taxi'){
      if(p.ride)return;
      if(w.cab?.paid)return {layout:'receipt',detail:desk.cabReceipt(w),actions:desk.nextChoice()};
      const n=w.trip||0,[from,to]=R.fares[Math.floor(n/2)];
      const parked=p.park?.hiredCab||p.park&&n%2&&p.park.car===w.driver,waiting=p.car<0;
      const title=waiting?(parked?'Моя смена':'Выбери такси'):n%2&&w.driver!==p.car?'Пассажир ждёт':(w.cab?.last?'Последний рейс':n%2?'В салоне':'Такси')+' · 260 ✦';
      const item=show('taxi'+n,title,waiting&&!parked&&!(n%2)?names[from]+' → '+names[to]+' · 260 ✦':'',desk.cabAction(w));
      item.layout=waiting?'choice':'cab';return item;
    }
    if(w.role==='mechanic'){
      const v=w.peers.find(v=>v.parked&&v.meters!=null&&v.meters<12);
      if(v)return show('repair'+v.pid,html(v.name)+' · '+html(cars[v.car]),'Водитель рядом · '+v.meters+' м',work('offer:repair:'+v.pid,'Предложить ремонт · 150 ◈'));
      return show('mechanic','Механик на связи','Ждём вызов · подойди к машине');
    }
    if(w.route){
      const [from,to,model]=w.route,near=dist(R.places[from])<34;
      return show(w.role,role(w.role),near?names[from]+' → '+names[to]:names[from]+' · '+meters(R.places[from]),
        !near?nav(from):model!=null&&p.car<0?work('targetCar','Взять '+html(cars[model])):button('rp','Условия и старт',true));
    }
    if(active()&&!p.marketDemo&&!p.stolen){
      const m=w.peers.find(v=>v.role==='mechanic'&&!v.occupied&&v.meters!=null);
      if(m&&(p.scars||p.disabled||p.flatMask||p.damage))return show('sos'+m.pid,'Механик · '+html(m.name),'Оставайся за рулём',work('call:'+m.pid,'Вызвать · 150 ◈'),'tune');
    }
    if(!w.role)return;
    const farm=w.role==='farm',silver=w.role==='silver';
    if(farm||silver){
      const point=farm?R.pasture:R.places[6],near=dist(point)<(farm?9:34);
      const marked=ui.isMarked(...point);
      return show(w.role,role(w.role),marked?'':(farm?'Луг у Джумы':'Комбинат')+' · '+meters(point),near?button('rp',farm?'Хозяйство':'За верстак',true):marked?'':farm?work('map','Маршрут'):nav(6));
    }
    return show(w.role,'Хозяин дела','Кафе, лавка и гостиница',button('rp','К заведениям',true));
  }
  function hide(){panel.hidden=true;pressed=false}
  function tick(w,c){
    if(ui.opened()||p.inside||!live.active||live.festival.driving||desk.racing()||!c&&ui.workBlocked()){hide();return}
    const settling=!panel.hidden&&panel.dataset.layout==='cab'&&(w.role!=='taxi'||w.cab?.paid);
    if(pressed||performance.now()<next&&!settling)return;
    next=performance.now()+220;
    const item=card(w,c);if(!item){hide();return}
    const {title,detail,actions,ic,layout='job'}=item;
    const caption=layout==='cab'&&title.endsWith(' · 260 ✦')?
      '<span class="rp-label">'+title.slice(0,-8)+' · </span>260 ✦':title;
    const summary=layout==='lift'?'data-go="nb:offers" aria-label="Поездка · ':'data-go="nb:rp" aria-label="Моя смена · ';
    const markup=(title?'<button class="rp-summary" '+summary+title+'">'+icon(ic,21)+'<span>'+caption+'</span></button>':'')+
      (detail?'<div class="rp-detail">'+detail+'</div>':'')+(actions?'<div class="rp-actions">'+actions+'</div>':'')+
      (item.quote?'<div class="rp-voice">'+html(item.quote)+'</div>':'');
    if(last!==markup){panel.innerHTML=last=markup;panel.dataset.layout=layout;panel.setAttribute('aria-label',layout==='lift'?'Совместная поездка':'На смене')}
    panel.hidden=false;
  }
  return {tick,patrol,risk,repair,hide,reset(){hide();next=0}};
};
