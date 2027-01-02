// Shift details and live street actions share the same server revision.
window.KubachiProfessions=function(ui,desk){
  const {T,world,p,live,names,cars,html,toast,icon,close}=ui;
  const {button,grid,note,line,box,money,request,once,redraw,order,loan,view}=desk;
  const R=VillageRules,time=live.clock,data=()=>view()?.rp;
  const van=desk.van=KubachiShuttleJob(ui,desk);
  const street=KubachiStreetDesk(ui,desk);
  let track='',autoMark='',tab='shift',kind=2,design=0,pattern='',selected='',marked='',ids=new Map(),shiftCar=false;
  const act=(cmd,text,main=false,off=false)=>button('work:'+cmd,text,main,off);
  const nearby=i=>Math.hypot(R.places[i][0]-p.x,R.places[i][1]-p.z);
  const fieldDist=()=>Math.hypot(p.x-R.pasture[0],p.z-R.pasture[1]);
  const route=i=>button('nav:'+i,names[i]+' · '+Math.round(nearby(i))+' м');
  const seconds=end=>Math.max(0,Math.ceil(((end||0)-time())/1000));
  const price=kind=>money(R.jobs[kind][1]);
  const title=g=>R.goods[g.kind][0]+(g.design!=null?' «'+R.patterns[g.design][0]+'»':'')+' №'+g.no;
  const roles=r=>R.roles[r]?.[0]||'Житель';
  const cabSpot=w=>R.fares[Math.floor((w.trip||0)/2)][(w.trip||0)%2];
  const taxiCall=()=>view().links.find(v=>v.kind==='taxi'&&!v.done&&(v.ok||time()-v.at<30000));
  function navigateCab(w){
    if(w.role!=='taxi'||w.cab?.paid||taxiCall()||p.ride||p.car<0)return;
    const spot=cabSpot(w);
    ui.mark(...R.places[spot],names[spot]);
  }
  // The wheel and the street both use this state, including on a reconnect.
  function cabAction(w){
    const n=w.trip||0,riding=!!(n%2),model=w.driver,spot=cabSpot(w);
    if(p.ride)return '';
    if(p.car<0){
      if(p.park?.hiredCab||riding&&p.park&&!p.park.stolen&&p.park.car===ui.personal()&&p.park.car===model){
        return ui.nearPark()?act('taxiOwn','За руль',true):act('findCab','К машине',true);
      }
      const personal=ui.personal(),own=!riding||personal===model,loan=!riding||model===1;
      return (own?act('taxiOwn','<span class="cab-model">Своя<small>'+cars[personal]+'</small></span>',true):'')+
        (loan?act('taxiCar','<span class="cab-model">Служебная<small>ВАЗ-2114 · бесплатно</small></span>',!own):'')+
        (!own&&!loan?ui.b('garage','Выбрать '+cars[model]):'');
    }
    if(riding&&model!==p.car)return act('leaveCab','Выйти · нужна '+cars[model],true);
    if(nearby(spot)>=34)return ui.isMarked(...R.places[spot])?'':act('cabNav',riding?'К высадке':'К заказу',true);
    const wait=seconds(w.next),moving=Math.abs(p.speed||0)>=1.2;
    return act('fare',moving?'Остановись':wait?'Ещё '+wait+' с':riding?'Высадить':'Забрать',true,moving||!!wait);
  }
  const bankMoney=n=>Number(n).toLocaleString('ru-RU')+' ✦';
  function cabReceipt(w,compact=false){
    const c=w.cab,bonus=c.paid-c.fare;
    const total=c.deposited?'В банке '+bankMoney(ui.data.silver):'Баланс RP '+money(view().balance);
    return '<div class="cab-result" role="status"><small>'+(c.deposited?'Зачислено в банк':'Зачислено в RP')+'</small><strong>+'+(c.deposited?bankMoney:money)(c.paid)+'</strong>'+
      (bonus?'<span>Рейс '+c.fare+' · премия '+bonus+'</span>':'')+
      '<span>'+(compact?'':'За смену '+c.total+' · ')+total+'</span></div>';
  }
  const nextChoice=()=>act('end','Закончить смену',true)+act('nextFare','Ещё заказ');
  Object.assign(desk,{cabAction,cabReceipt,nextChoice});
  function career(w){
    if(!w.role)return '';
    const {title,rep,next,left}=R.career(w.role,w.record[w.role]);
    const {salary}=R.career(w.role,{rep:Math.min(100,rep+4*left)});
    return '<section class="rp-career"><b>'+title+' · репутация '+rep+'/100</b><progress max="100" value="'+rep+'"></progress>'+
      '<span>'+(next?'Повышение при '+next:'Высшая ступень')+' · '+(w.role==='taxi'?'премия '+bankMoney(salary)+' за 4 рейса':'зарплата '+money(salary)+' за 4 дела')+' · выполнено '+(4-left)+'/4</span></section>';
  }
  const player=v=>html(v.name)+(v.meters==null?'':' · '+v.meters+' м');
  const duty=()=>data()?.contacts.find(c=>!c.done);
  const labels={checked:'Документы в порядке',escaped:'Водитель ушёл от погони',cancel:'Встреча отменена',caught:'Патруль догнал машину',served:'Заказ выполнен'};
  const vehicle=()=>p.car>=0&&!p.ride&&!p.stolen&&!p.marketDemo;
  function head(w){
    const j=w.record[w.role]||{total:0,count:0};
    const tabs=[...(w.role?[['shift','Смена']]:[]),['choose','Профессии'],['people','Услуги'],['bag','Товары']];
    const top=w.role?roles(w.role):duty()?'Встреча с соседом':tab==='bag'?'Торговля':tab==='people'||tab==='cabs'?'Услуги соседей':'Выбери профессию';
    return '<div class="rp-head"><span>'+icon(R.roles[w.role]?.[2]||'jobs',26)+'</span><div><b><span class="rp-brand">Кубачи RP · </span>'+top+'</b><small>'+
      (w.role==='taxi'&&w.cab?'За смену '+w.cab.total+' · поездок '+w.cab.rides:w.role?'Дел '+j.count+' · заработано '+money(j.total):'Услуги и торговля между игроками')+'</small></div><strong>'+(w.role==='taxi'?bankMoney(ui.data.silver):money(view().balance))+'</strong></div>'+
      '<div class="rp-tabs">'+tabs.map(([k,t])=>act('tab:'+k,t,tab===k||tab==='cabs'&&k==='people')).join('')+'</div>';
  }
  function jobs(w){
    if(w.role==='taxi'&&w.occupied)return note('Сначала заверши или отмени текущий заказ.')+
      (w.trip%2?act('drop','Отменить поездку',true):button('offers','К заказу',true));
    return note(w.role?'Выбери другую профессию, чтобы сменить работу.':'Нажми на профессию, чтобы начать смену.')+
      '<div class="rp-roles">'+Object.entries(R.roles).map(([k,[name,desc,img]])=>{
        const n=w.record[k]?.count||0;
        const status=w.role===k?'На смене':n?R.career(k,w.record[k]).title+' · '+n:'';
        return act('shift:'+k,icon(img,21)+'<b>'+name+'</b><small>'+desc+'</small>'+(status?'<em>'+status+'</em>':''),false,!!duty()||!!w.run);
      }).join('')+'</div>'+(w.role?act('end','Закончить смену',false,!!duty()||!!w.run):'');
  }
  function contract(c){
    const stop=c.kind==='stop';
    const head=html(c.name)+' · '+R.jobs[c.kind][0];
    const cancel=act('cancel:'+c.ref,c.incoming&&!c.go?'Отказаться':'Отменить');
    if(c.phase){
      const {hint,actions}=street.repair(c);
      return box(head,note(hint+' · 150 ◈ после ремонта. Отъезд отменяет заказ.')+grid(actions));
    }
    if(c.raid)return box(head,note('До конца задания '+seconds(c.until)+' с · 3 с у остановившейся машины в радиусе 8 м для задержания.')+cancel);
    if(c.go)return box(head,note('Чтобы задержать водителя, держитесь ближе 8 м у остановившейся машины 3 секунды. Продержись минуту за рулём, чтобы уйти.')+
      note((c.go>time()?'Старт через '+seconds(c.go):'Осталось '+seconds(c.until))+' с'+(c.hold?' · рядом '+Math.floor((time()-c.hold)/1000)+' с':''))+cancel);
    if(!c.incoming)return box(head,note('Ожидаем ответа · '+seconds(c.until)+' с')+cancel);
    if(stop)return box(head,note('Остановись рядом для проверки или начни минутную погоню. Штрафов нет.')+
      grid(act('accept:'+c.ref,'Показать права',true),act('chase:'+c.ref,'Уйти в погоню'))+cancel);
    return box(head,note(cars[c.car]+' · только на своей машине. Остановись рядом с мастером.'+(c.kind!=='repair'?' Мастер заменит выбранные детали.':''))+
      grid(act('accept:'+c.ref,(c.kind==='repair'?'Согласовать · ':'Оплатить · ')+price(c.kind).replace(' ◈','\u00a0◈'),true,!vehicle()||p.car!==c.car),cancel));
  }
  function patrol(w){
    const k=w.post||0,spot=R.patrol[k],car=p.car===7&&!p.ride;
    const targets=w.peers.filter(v=>v.meters!=null&&v.meters<30&&v.car>=0);
    return street.patrol(w)+box('Объезд · пост '+(k+1)+' из '+R.patrol.length,
      (!car?act('car','Взять патрульный УАЗ-469',true)+note('Служебную машину можно взять пешком на улице.'):'')+
      route(spot)+act('post','Отметиться · +145 ◈',true,!car||nearby(spot)>=34)+note('Остановись в радиусе 34 м от поста. Следом откроется новый адрес.'))+
      box('Остановить водителя',note('Подъедь на УАЗе ближе 30 м. Водитель может остановиться, отказаться или принять погоню. За задержание +360 ◈.')+
      targets.map(v=>act('offer:stop:'+v.pid,player(v)+' · '+html(cars[v.car]),false,!car)).join(''));
  }
  function taxi(w){
    const n=w.trip||0,[from,to,who]=R.fares[Math.floor(n/2)];
    if(w.cab?.paid)return cabReceipt(w,true)+grid(nextChoice());
    const call=taxiCall(),car=p.car>=0?p:p.park;
    const vehicle=car?note(cars[car.car]+(car.hiredCab?' · служебная':!car.marketDemo&&!car.stolen?' · личная':'')):'';
    const current=call?line('offers',call.name+' · 300 ✦','Открыть вызов','people'):
      box(who+' · 260 ✦',note(names[from]+' → '+names[to])+vehicle+cabAction(w)+
        (n%2?note(p.car>=0&&p.car!==w.driver?'Пассажир ждёт в '+cars[w.driver]:'Остановись у метки для автоматической высадки'):''));
    return current+(!w.occupied?act('end','Закончить смену'):w.cab&&(n%2||call?.ok)?
      act('lastFare',w.cab.last?'Продолжить смену':'Завершить после поездки'):'')+
      (n%2?act('drop','Отменить поездку'):'');
  }
  function mechanic(w){
    const targets=w.peers.filter(v=>v.meters!=null&&v.meters<12&&v.parked);
    return note('На смене машина получает знак «Сервис». Подойди к остановившейся машине ближе 12 м. Водитель должен остаться за рулём и подтвердить оплату.')+
      (targets.map(v=>box(player(v)+' · '+html(cars[v.car]),['repair','sport','trim'].map(k=>act('offer:'+k+':'+v.pid,R.jobs[k][0]+' · '+price(k))).join(''))).join('')||
       box('Сейчас рядом нет клиентов',note('Предложи помощь соседу в чате или встреть водителей на площади.')+route(0)));
  }
  const marks=['◇','✧','○'];
  function silver(w){
    const code=R.patterns[design][1],wait=seconds(w.forge);
    return box('Мастерская на комбинате',route(6)+note('Выбери заготовку и узор. Повтори четыре удара резца по образцу.')+
      '<div class="rp-tabs">'+[2,3,4].map(i=>act('item:'+i,R.goods[i][0],i===kind)).join('')+'</div>'+
      '<div class="rp-tabs">'+R.patterns.map(([name],i)=>act('pattern:'+i,name,i===design)).join('')+'</div>'+
      '<div class="rp-stamp">'+code.map((v,j)=>'<span class="'+(j<pattern.length?'struck':'')+'">'+marks[v]+'</span>').join('')+'</div>'+
      '<div class="rp-tabs">'+marks.map((m,i)=>act('tap:'+i,m,false,pattern.length===4)).join('')+'</div>'+
      act('forge',wait?'Заготовка · '+wait+' с':'Выгравировать за 120 ◈',true,!!wait||pattern.length!==4||nearby(6)>=34)+
      note('Клеймо с уникальным номером. На базаре дают '+money(R.goods[kind][1])+', соседу цену назначаешь сам.'));
  }
  function farm(w){
    const away=p.car>=0||fieldDist()>=9,t=seconds(w.tree?.ready),milk=seconds(w.cow);
    return act('map','Луг у Джумы · '+Math.round(fieldDist())+' м',away)+note(away?'На лугу выйди из машины и подойди к корове ближе 9 м.':'Продукты можно продать на базаре или отвезти в своё заведение.')+
      box('Яблоня',!w.tree?act('plant','Посадить · 45 ◈',true,away):!w.tree.ready?act('water','Полить дерево',true,away):
        act('pick',t?'Урожай через '+t+' с':'Собрать яблоки',true,away||!!t))+
      box('Корова',!w.cow?act('feed','Дать корм · 60 ◈',true,away):act('milk',milk?'Доить через '+milk+' с':'Надоить молоко',true,away||!!milk))+
      act('tab:bag','Мои товары · '+w.bag.length);
  }
  function business(w){
    const food=w.bag.find(i=>i.kind<2&&!i.price);
    return note('Закупай продукты у фермеров или со склада. Обслуживай гостей на месте. Игроки также могут заказать услугу через «Дома и дело».')+
    R.businesses.map(i=>{
      const s=w.stalls[i]||{level:1,stock:0},spot=R.addresses[i],wait=seconds(s.next),away=nearby(spot)>=34;
      return box(R.properties[i],!view().house.includes(i)?button('estate:'+i,'Купить · '+money(R.costs[i])):
        route(spot)+note('Уровень '+s.level+' · запас '+s.stock+'/6')+
        grid(act('stock:'+i,'Со склада · 260 ◈',false,away||s.stock>=6),food?act('stock:'+i+':'+food.ref,'Взять из сумки · '+R.goods[food.kind][0],false,away||s.stock>=6):act('tab:bag','К фермеру'))+
        act('serve:'+i,wait?'Новый заказ через '+wait+' с':({3:'Подать завтрак',5:'Собрать заказ',7:'Встретить гостей'})[i]+' · +'+money(340+s.level*55),true,!!wait||!s.stock||away)+
        (s.level<3?act('upgrade:'+i,'Повысить доход · '+money(900*s.level),false,away):''));
    }).join('');
  }
  function people(w,taxiList=false){
    const online=w.peers.filter(u=>taxiList?u.role==='taxi':u.role);
    const ready=v=>v.role==='taxi'&&v.car>=0&&!v.occupied;
    if(taxiList)online.sort((a,b)=>Number(ready(b))-Number(ready(a)));
    return note(taxiList?(online.some(ready)?'Выбери свободную машину. Оплата после поездки.':'Свободных такси пока нет. Загляни позже.'):'Позови такси в любую точку села или договорись об услуге с соседом.')+
      (online.map(v=>box(player(v),note(roles(v.role)+(v.car>=0?' · '+html(cars[v.car]):''))+
        (v.role==='taxi'?ready(v)?act('order:'+v.pid,p.car>=0||p.ride?'Сначала выйди из машины':'Вызвать такси · 300 ◈',true,p.car>=0||!!p.ride):
          note(v.occupied?'Такси занято':'Водитель пешком'):'')+
        (v.role==='mechanic'?v.occupied?note('На вызове'):act('call:'+v.pid,vehicle()?'Вызвать механика · 150 ◈':'Остановись на своей машине',true,!vehicle()||Math.abs(p.speed||0)>=1.2):'')+
        grid(button('person:'+v.pid,'Вместе'),ui.b('lv:person:'+v.pid,'Написать')))).join('')||(taxiList?act('tab:people','Все услуги села'):box('Соседи пока не на смене',act('tab:choose','Выбрать работу'))));
  }
  function bag(w){
    return box('Мои товары · '+w.bag.length+'/12',route(0)+note('На базаре можно сдать товары сразу. Для продажи игроку назначь цену и встреться с покупателем.')+
      w.bag.map(g=>'<div class="rp-goods"><b>'+title(g)+'</b>'+
        (g.price?act('keep:'+g.ref,'Снять с продажи · '+money(g.price)):grid(act('market:'+g.ref,'Сдать · '+money(R.goods[g.kind][1]),false,nearby(0)>=40),
          act('select:'+g.ref,'Назначить цену'))+
          (selected===g.ref?grid('<input id="rp-price" type="number" inputmode="numeric" aria-label="Цена товара" min="1" max="25000" value="'+(R.goods[g.kind][1]+60)+'">',act('list:'+g.ref,'Выставить',true)):''))+'</div>').join(''))+
      box('У соседей',w.listings.map(g=>'<div class="rp-goods"><b>'+title(g)+'</b>'+note(html(g.name))+
       grid(button('person:'+g.pid,'Связаться'),act('buy:'+g.listing+':'+g.pid,'Купить · '+money(g.price),true,!g.near))+'</div>').join('')||
       note('Предложений пока нет. Купить у игрока можно при встрече ближе 12 м.'));
  }
  function render(){
    const w=data();if(!w)return note('Обновляем данные села…');
    if(tab==='van'){
      if(w.role!=='van')return van.welcome(w,!!duty());
      tab='shift';
    }
    if(tab==='shift'&&!w.role)tab='choose';
    const c=duty();
    const body=tab==='bag'?bag(w):tab==='people'||tab==='cabs'?people(w,tab==='cabs'):c&&!w.run?'':tab==='choose'||!w.role?jobs(w):({patrol,taxi,van:van.panel,mechanic,silver,farm,business,courier:street.risk,getaway:street.risk})[w.role](w);
    return head(w)+(c?contract(c):'')+body+(tab==='shift'&&w.role?
      (w.role!=='taxi'&&!c&&!w.run?act('end','Закончить смену'):'')+career(w):'');
  }
  async function action(cmd,i,j){
    const w=data();if(!w)return;
    if(cmd.startsWith('van')||cmd==='rideVan')return van.action(cmd,i);
    if(cmd==='tab'){tab=i;redraw();document.querySelector('#vc-body')?.closest('.sheet')?.scrollTo(0,0);return}
    if(cmd==='cabNav')return navigateCab(w);
    if(cmd==='findCab'&&p.park)return ui.mark(p.park.x,p.park.z,'Такси · '+cars[p.park.car]);
    if(cmd==='leaveCab'&&w.role==='taxi'&&p.car>=0){close();return ui.go('exit')}
    if(cmd==='taxiOwn'&&w.role==='taxi'&&p.car<0&&!p.ride){
      if(!ui.allowed())return toast('Сначала заверши текущее дело');
      ui.takeCar();navigateCab(w);return;
    }
    if(cmd==='order')return order(i);
    if(cmd==='map')return ui.mark(...R.pasture,'Луг у Джумы');
    if(cmd==='comms')return desk.openShift();
    if(cmd==='band'&&w.role==='patrol'&&ui.ptt){
      ui.ptt.patrol(()=>live.active&&data()?.role==='patrol'&&time()-view().now<5500&&!p.inside?
        {room:live.seat,me:live.seat,peers:data().squad}:null);
      live.wake();close();return;
    }
    if(cmd==='hood'&&duty()?.hood)return ui.mark(...duty().hood,'Капот · '+duty().name);
    if(cmd==='signal'||cmd==='track'){
      const m=(cmd==='signal'?w.radio:w.alerts).find(v=>v.pid===i);
      if(m){track=cmd==='track'?i:'';ui.mark(m.x,m.z,m.name)}
      return;
    }
    if(cmd==='pickup'){
      const v=view().links.find(v=>v.ref===i);
      if(v?.pickup)ui.mark(...v.pickup,'Пассажир · '+v.name);
      return;
    }
    if(cmd==='call'&&(!vehicle()||Math.abs(p.speed||0)>=1.2))return toast('Остановись за рулём своей машины');
    if(['car','taxiCar','targetCar','lineCar'].includes(cmd)){
      const role={car:'patrol',lineCar:'van',taxiCar:'taxi',targetCar:'getaway'}[cmd];
      if(w.role!==role||p.car>=0||p.ride||p.inside||!ui.allowed())return toast('Выйди пешком на улицу и заверши текущее дело');
      if(role==='getaway'&&(!w.route||nearby(w.route[0])>=34))return toast('Сначала подойди к месту заказа');
      if(role==='taxi'&&(p.park?.hiredCab||w.trip%2&&w.driver!==1))return toast('Вернись к машине заказа');
      loan(role==='van'?8:role==='getaway'?w.route[2]:role==='taxi'?1:7);
      if(role==='taxi'){
        p.hiredCab=p.marketDemo&&p.clubCar&&p.car===1;
        if(p.hiredCab)navigateCab(w);
      }else shiftCar=role;
      if(role==='van')van.action('vanNav');
      return;
    }
    if(cmd==='select'){selected=selected===i?'':i;return redraw()}
    if(cmd==='item'||cmd==='pattern'){
      if(cmd==='item')kind=Number(i);else design=Number(i);
      pattern='';return redraw();
    }
    if(cmd==='tap'){
      if(R.patterns[design][1][pattern.length]===Number(i))pattern+=i;
      else{pattern='';toast('Узор сбился. Начни с первого знака')}
      return redraw();
    }
    if(cmd==='shift'&&w.role===i){tab='shift';return redraw()}
    if((cmd==='end'||cmd==='shift')&&(shiftCar||p.hiredCab)&&p.car>=0&&Math.abs(p.speed||0)>=1.2)return toast('Остановись, чтобы вернуть служебную машину');
    if(cmd==='accept'&&duty()?.kind!=='stop'&&(!vehicle()||p.car!==duty()?.car))return toast('Остановись на своей машине');
    const q={cmd};
    if(cmd==='end'||cmd==='shift'){q.cmd='shift';q.role=i||'';if(i==='taxi')q.cashier=true}
    else if(cmd==='fare')q.trip=w.trip||0;
    else if(cmd==='nextFare')q.at=w.cab?.at;
    else if(cmd==='lastFare')q.last=!w.cab?.last;
    else if(cmd==='call'||cmd==='intercept')q.peer=i;
    else if(cmd==='radio')q.index=Number(i);
    else if(cmd==='offer'){q.peer=j;q.kind=i}
    else if(cmd==='forge')Object.assign(q,{index:kind,design,pattern});
    else if(['stock','serve','upgrade'].includes(cmd))Object.assign(q,{index:Number(i),ref:j});
    else if(cmd==='list'){
      const cost=Number(document.getElementById('rp-price')?.value);
      if(!Number.isInteger(cost)||cost<1||cost>25000)return toast('Укажи цену от 1 до 25 000');
      q.price=cost;q.ref=i;
    }else if(cmd==='buy'){q.ref=i;q.peer=j}
    else if(i)q.ref=i;
    const before=view().balance;
    if(!await request('rp',q))return;
    if(cmd==='forge'){pattern='';tab='bag'}
    if(q.cmd==='shift'){tab=data().role?'shift':'choose';if(!duty())ui.unmark()}
    if(cmd==='end'){close();return toast('Смена завершена'+(w.cab?' · '+w.cab.total:''))}
    if(cmd==='lastFare'){close();return toast(q.last?'После оплаты смена завершится':'Смена продолжится')}
    if(cmd==='nextFare'){close();navigateCab(data());return}
    if(cmd==='drop')ui.unmark();
    if(cmd==='list')selected='';
    if(['chase','call','respond','begin','radio','badge','intercept','run'].includes(cmd)||cmd==='accept'&&duty()?.phase)close();
    if(q.cmd==='shift'&&i){
      close();
      if(i==='taxi')navigateCab(data());
      if(i==='van'&&p.car<0&&!p.ride&&!p.inside&&ui.allowed())return action('lineCar');
      if(['farm','silver','business','courier','getaway','van'].includes(i))desk.openShift();
    }
    if(cmd==='run')ui.mark(...R.places[data().run.spot],names[data().run.spot]);
    if(cmd==='radio')toast('Передано патрулю · '+R.signals[Number(i)]);
    if(cmd==='begin')ui.unmark();
    if(cmd==='fare'&&data().cab?.paid){ui.unmark();close();return}
    if(cmd==='post'||cmd==='fare'){
      const state=data(),k=state.trip||0;
      const spot=cmd==='post'?R.patrol[state.post||0]:R.fares[Math.floor(k/2)][k%2];
      ui.mark(...R.places[spot],(cmd==='post'?'Пост · ':k%2?'Высадка · ':'Заказ · ')+names[spot]);
    }
    const delta=view().balance-before;
    const result={post:'Пост пройден',fare:w.trip%2?'Поездка оплачена':'',plant:'Саженец в земле',water:'Яблоня полита',feed:'Корова накормлена',
      pick:'Яблоки в сумке',milk:'Молоко в сумке',market:'Продано',list:'Товар на витрине',buy:'Покупка в сумке',forge:'Клеймо поставлено',
      serve:'Заказ выполнен',stock:'Запас пополнен',upgrade:'Доход увеличен',shift:roles(i)+' · на смене',end:'Смена завершена'}[cmd];
    if(result&&cmd!=='shift'&&(!ui.opened()||!['shift','plant','feed','water'].includes(cmd)))toast(result+(delta?' · '+(delta>0?'+':'')+money(delta):''));
    redraw();
  }
  function react(){
    const w=data();if(!w)return;
    ids.clear();
    for(const v of w.peers){ids.set(v.pid,v);if(v.partyId)ids.set(v.partyId,v)}
    const record=w.record[w.role],pay=record?.pay;
    if(record?.promoted&&time()-record.promoted<12000)
      once('grade'+record.promoted,()=>toast('Повышение · '+R.career(w.role,record).title));
    if(pay&&time()-pay.at<12000)once('pay'+pay.at,()=>{if(!w.cab?.paid)toast('Зарплата · +'+money(pay.amount))});
    if(w.cab?.paid)once('cab'+w.cab.at,()=>{
      ui.unmark();
      if(w.cab.closed)toast('Смена завершена · +'+(w.cab.deposited?bankMoney:money)(w.cab.paid)+
        (w.cab.deposited?'\nВ банке '+bankMoney(ui.data.silver):'\nБаланс RP '+money(view().balance)),6500);
    });
    const outcome=w.outcome;
    if(outcome)once('result'+outcome.at,()=>{
      ui.unmark();
      if(outcome.result!=='caught')toast(({delivered:'Доставлено · +'+money(w.role==='getaway'?650:460),lost:'Заказ сорван',timeout:'Время вышло'})[outcome.result]);
    });
    const c=duty();
    if(track&&!w.alerts.some(a=>a.pid===track&&!a.busy))track='';
    if(!c?.go&&!track&&marked){ui.unmark();marked=''}
    const fare=view().links.find(v=>v.kind==='taxi'&&v.incoming&&v.ok&&!v.done&&v.pickup);
    const mark=(!c?.incoming&&['arrive','working'].includes(c?.phase)?c.ref:fare?fare.ref+(fare.seated?'end':'start'):'');
    if(mark!==autoMark){
      autoMark=mark;
      if(!mark)ui.unmark();
      else if(fare&&!c)ui.mark(...(fare.seated?R.places[fare.spot]:fare.pickup),fare.seated?names[fare.spot]:'Пассажир · '+fare.name);
      else if(c?.hood)ui.mark(...c.hood,'Капот · '+c.name);
    }
    if(fare&&!fare.seated&&!c)ui.moveMark(...fare.pickup,'Пассажир · '+fare.name);
    for(const o of w.contacts){
      if(o.done){
        once(o.ref+'end',()=>{
          if(o.done==='caught')ui.say(o.cue);
          toast(labels[o.done]+(o.done==='caught'&&!o.incoming?' · +360 ◈':''));
        });
      }else if(o.go){
        once(o.ref+'go',()=>{if(o.raid&&o.cue)ui.say(o.cue);toast(o.raid?'Патруль начал преследование':'Погоня · минута на отрыв!')});
        if(o.voice)once(o.ref+o.voice,()=>ui.say(o.voice));
      }else once(o.ref+'call',()=>{
        if(o.cue)ui.say(o.cue);
        if(o.phase==='call')return;
        toast(o.incoming?o.name+' · '+R.jobs[o.kind][0]+' · Кубачи RP':'Ждём ответ водителя',4200);
      });
    }
    const r=w.receipt;
    if(r&&r.car===p.car&&vehicle())once('service'+r.ref,()=>ui.install(r));
  }
  let arrived=0,attempt=0;
  function tick(){
    const w=data();
    if(p.hiredCab&&(!p.marketDemo||!p.clubCar||p.car!==1))p.hiredCab=false;
    if(w.role!=='taxi'&&(p.park?.hiredCab&&!p.park.salvage||p.hiredCab))ui.returnCab();
    // Let the server receive a stationary pose first. A failed payment stays
    // actionable. Never auto-charge a human passenger or retry in a loop.
    if(w.role==='taxi'&&w.trip%2&&p.car===w.driver&&!p.ride&&!p.inside&&!p.lift&&!ui.opened()&&!ui.workBlocked()&&
        Math.abs(p.speed||0)<.35&&nearby(cabSpot(w))<12&&!(w.next>time())&&!duty()){
      if(!arrived){arrived=time();live.wake()}
      if(!attempt&&time()-arrived>1600){attempt=1;ui.go('nb:work:fare')}
    }else arrived=attempt=0;
    if(shiftCar&&(!p.clubCar||!p.marketDemo))shiftCar=false;
    if(shiftCar&&(w?.role!==shiftCar||shiftCar==='getaway'&&w.outcome&&w.outcome.at>time()-3000)){shiftCar=false;ui.release()}
    const o=duty();
    van.tick(w);street.tick(w,o);
    if(track&&!ui.opened()&&time()-Number(marked||0)>1000){
      const a=w.alerts.find(v=>v.pid===track);
      if(a){ui.mark(a.x,a.z,'Перехват · '+a.name);marked=String(time())}
    }
    if(o?.go&&!o.incoming&&!ui.opened()){
      const u=live.byId(o.pid);
      if(u&&time()-Number(marked||0)>800){ui.mark(u.x,u.z,'Погоня · '+o.name);marked=String(time())}
    }
  }
  function prompt(){
    const w=data();if(!w)return;
    const c=duty();
    if(c?.phase)return ['nb:rp',c.phase==='working'?'Ремонт':c.incoming?'Механик':'Клиент'];
    if(c)return ['nb:rp',c.go?(c.go>time()?'Старт · '+seconds(c.go):'Погоня · '+seconds(c.until)+' с'):c.incoming?'Ответить · RP':'Ждём ответ'];
    if(Math.abs(p.speed||0)>2)return;
    const k=w.trip||0;
    if(w.role==='patrol'&&p.car===7&&nearby(R.patrol[w.post||0])<34)return ['nb:rp','На посту'];
    if(w.role==='taxi'&&p.car>=0&&!w.cab?.paid&&!taxiCall()&&nearby(cabSpot(w))<34&&(!(k%2)||w.driver===p.car))return ['nb:work:fare',k%2?'Высадить':'Забрать'];
    if(p.car<0&&w.role==='farm'&&fieldDist()<9)return ['nb:rp','Хозяйство'];
    if(p.car<0&&w.role==='silver'&&nearby(6)<34)return ['nb:rp','Гравировка'];
  }
  const riders=[null,[{look:1,hero:2}],[{look:2,hero:3}],[{look:3,hero:4}],[{look:0,hero:1}]];
  function outfit(u){
    const e=u===p?data():ids.get(u.pid);
    u.rpPatrol=(u.car===7||u.car<0)&&e?.role==='patrol';
    u.rpHood=u.car>=0?e?.hood:null;
    u.rpWrench=u.car<0?e?.wrench:null;
    // The duty record comes from the village for both seat IDs, including
    // the driver's party ID used by the passenger's camera.
    const working=!u.duelling&&!u.patrolRide&&!u.police&&!(u===p&&desk.racing());
    van.outfit(u,working?e:null);
    u.rpService=!working?0:e?.role==='mechanic'?3:e?.role==='taxi'?(u.car<0||e.occupied||e.rider||e.cab?.paid?2:1):0;
    u.rpRider=u.car>=0&&u.rpService===2?riders[e.rider]:null;
  }

  // Reuse the pasture across visits. Each layer is one instanced draw.
  let apple,cow;
  function orchard(){
    const group=new T.Group(),wood=[],leaves=[],fruit=[];
    const form=new T.Object3D(),up=new T.Vector3(0,1,0);
    function cluster(geometry,items){
      const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),items.length);
      items.forEach(([c,x,y,z,w,h,d,tilt],i)=>{
        form.position.set(x,y,z);form.scale.set(w,h,d);
        if(tilt)form.quaternion.setFromUnitVectors(up,tilt);
        else form.rotation.set(i*.37,i*1.7,.34*Math.sin(i*.5));
        form.updateMatrix();mesh.setMatrixAt(i,form.matrix);mesh.setColorAt(i,new T.Color(c));
      });
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;
    }
    const branch=([x,y,z],[a,b,c],r)=>{
      const dir=new T.Vector3(a-x,b-y,c-z);
      wood.push([0x674530,(x+a)/2,(y+b)/2,(z+c)/2,r,dir.length(),r,dir.normalize()]);
    };
    branch([0,-.13,0],[.04,1.4,0],.113);
    for(let i=0;i<11;i++){
      const angle=i*2.4,r=.93-.036*i,a=Math.cos(angle),b=Math.sin(angle);
      const x=a*r,y=1.57+i*.115,z=b*r;
      const fork=[.35*x,1.19+i*.021,.35*z];
      branch([.03,.87+i*.044,0],fork,.046);
      branch(fork,[x,y,z],.027);
      for(let j=0;j<69;j++){
        const phi=j*2.41+i,rad=.63*Math.sqrt((j+.5)/69);
        const h=Math.cos(j*13.75)*Math.sqrt(.44-rad*rad)*.75;
        const shade=h>.15?0x78913f:h<-.18?0x354f23:[0x607f34,0x4e7025,0x53772f][j%3];
        leaves.push([shade,x+rad*Math.sin(phi),y+h,z+rad*Math.cos(phi),.175,.079,.139]);
      }
      for(let j=0;j<3;j++){
        const d=angle+j*1.55-1.52;
        fruit.push([j?0xb72913:0xe58d28,x+.44*Math.cos(d),y-.25+j*.113,z+.44*Math.sin(d),.069,.072,.069]);
      }
    }
    cluster(new T.CylinderGeometry(.63,1,1,7),wood);
    cluster(new T.IcosahedronGeometry(1),leaves);
    group.apples=cluster(new T.SphereGeometry(1,7,5),fruit);
    world.scene.add(group);return group;
  }
  function field(makeProp){
    const w=data(),[x,z]=R.pasture;
    const show=w&&!p.inside&&nearby(8)<69;
    if(apple)apple.visible=!!(show&&w.crop);
    if(cow)cow.visible=!!(show&&w.herd);
    if(!show)return;
    if(w.crop){
      if(!apple){apple=orchard();apple.position.set(x+2.5,world.ground(x+2.5,z+.42)-.07,z+.42)}
      apple.apples.visible=w.crop===3;apple.scale.setScalar([0,.38,.74,1][w.crop]);
    }
    if(w.herd){
      if(!cow){
        cow=makeProp(4);
        const cx=x-2,h=(dx,dz)=>world.ground(cx+dx,z+dz);
        cow.position.set(cx,h(0,0)-.035,z);
        const normal=new T.Vector3(h(-.5,0)-h(.5,0),1,h(0,-.5)-h(0,.5)).normalize();
        cow.uphill=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal);
        const shade=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x281d0f,transparent:true,opacity:.2,depthWrite:false}));
        shade.scale.set(1.12,.51,1);shade.position.y=.065;shade.rotation.x=-Math.PI/2;cow.add(shade);
      }
      cow.quaternion.copy(cow.uphill);cow.rotateY(2.98+.085*Math.sin(time()/2200));
    }
  }
  // Allow someone already standing in a newly visible prop to walk out.
  world.pastureBlocked=(u,x,z)=>{
    if(!apple?.visible&&!cow?.visible||u.inside||u.lift>1.5)return false;
    const enters=(prop,sx,sz)=>{
      const {x:a,z:b}=prop.position;
      const d=((x-a)/sx)**2+((z-b)/sz)**2;
      return d<1&&d<((u.x-a)/sx)**2+((u.z-b)/sz)**2;
    };
    return apple?.visible&&enters(apple,.37,.37)||cow?.visible&&enters(cow,1.23,.62);
  };
  function reset(){if(ui.ptt?.onPatrol())ui.ptt.stop();street.reset();van.reset();track=autoMark='';if(apple)apple.visible=false;if(cow)cow.visible=false;ids.clear();tab='shift';pattern=selected=marked='';shiftCar=false;arrived=attempt=0}
  return {hide(){street.hide();van.hide()},action,render,react,prompt,reset,tick,duty,field,outfit,role:id=>id?ids.get(id)?.role:data()?.role,enter(page){tab=page==='cabs'||page==='choose'||page==='van'?page:'shift'},
    card:()=>line('rp','Кубачи RP',duty()?'Открыть встречу':data()?.role?roles(data().role)+' · на смене':Object.keys(R.roles).length+' профессий · услуги и торговля','jobs')};
};
