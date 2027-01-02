// The village counter, a name tag and the existing wheel are the only entrances.
window.KubachiVillageClub=function(ui){
  const {p,live,world,T,cloud,trip,go,close,opened,sheet,toast,b,html,icon,names,cars,spots,radio,law,cam}=ui;
  const rules=VillageRules,time=live.clock,dist=(x,z)=>Math.hypot(x-p.x,z-p.z);
  const title={rp:'Кубачи RP',bid:'Торг',pay:'Подарок',start:'Жизнь села',person:'Вместе',event:'Сегодня в селе',wallet:'Мой кошелёк',market:'Авторынок',garage:'Мой гараж',property:'Дома и дело',race:'Уличные гонки',manage:'За рулём',board:'Самый быстрый в Кубачи',offers:'Приглашения',news:'Сельские слухи',pitch:'Футбол',circle:'Знакомые',sale:'Моя машина',order:'Вызвать такси',sprint:'Вызов на гонку'};
  const signs={hand:'Пожать руку',hug:'Обняться',five:'Дать пять',photo:'Фото вдвоём',home:'В гости',ride:'Подвезти',dance:'Лезгинка',keys:'Дать ключи',tow:'Взять на буксир',radio:'Доверить радио',taxi:'Такси',family:'Семейный бюджет',flowers:'Букет',money:'Перевод',rescue:'Помощь'};
  let view,visit='',due=0,mode='start',target='',serial='',spot=5,price=500,busy=false,polling=false,latest=0,sequence=0;
  let hornAt=0,switches=0,stance=0,until=0,autoCar,trial,area,animation,nearestTime=0;
  const seen=new Set(),stepId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
  const car=()=>p.car>=0?p:p.park,find=id=>live.byId(id),near=u=>u&&!u.away&&!p.inside&&!u.inside?dist(u.x,u.z):Infinity;
  const button=(id,text,main=false,off=false)=>b('nb:'+id,text,main?'main':'',off);
  const note=text=>'<p class="vc-note">'+text+'</p>';
  const grid=(...items)=>'<div class="vc-grid">'+items.join('')+'</div>';
  const line=(id,name,sub,image='people')=>button(id,icon(image,21)+'<span><b>'+html(name)+'</b><small>'+html(sub)+'</small></span><i>›</i>').replace('class=""','class="vc-item"');
  const box=(head,body)=>'<section class="vc-box"><strong>'+head+'</strong>'+body+'</section>';
  const money=n=>Number(n).toLocaleString('ru-RU')+'\u00a0◈';
  const self=()=>view?.garage.find(c=>c.serial===serial);
  const amount=()=>'<input type="number" step="1" inputmode="numeric" id="vc-amount" min="1" max="25000" aria-label="Сумма" value="500">';
  const sum=()=>Number(document.getElementById('vc-amount')?.value);
  const eventTitle=e=>rules.events[e.kind][1];
  const pending=()=>view?.links.filter(v=>v.incoming&&!v.ok).length||0;
  const races=()=>view?.races||[];
  const playing=()=>races().find(r=>r.joined&&r.go&&!r.ended&&!r.out);
  const access=()=>!!live.active;
  const wheel=()=>[...['hand','five','photo','ride','dance','home','hug','taxi']].map((k,i)=>{
    const a=i*Math.PI/4;
    return '<div style="left:'+(50+35*Math.sin(a))+'%;top:'+(50-35*Math.cos(a))+'%">'+button('ask:'+k,icon(['hand','people','camera','auto','flag','house','people','auto'][i],19)+'<small>'+['Рука','Пять','Фото','Подвезти','Танец','В гости','Обнять','Такси'][i]+'</small>')+'</div>';
  }).join('');
  const choose=()=>grid(...rules.finishes.map(i=>button('dest:'+i,names[i],spot===i)));
  const positions=()=>view.links.filter(v=>v.ok&&['keys','tow','radio','taxi'].includes(v.kind)&&!v.done);
  let encounterSample;
  let firstRole='',writeAfter=0,boarding,waitingLift,joiningLift=false;
  const work=window.KubachiProfessions(ui,{button,grid,note,line,box,money,request,once,redraw,
    view:()=>view,host,order(id){target=id;open('order')},loan(model){use({model,paint:0})},
    openShift(){work.enter();open('rp')},racing:()=>!!playing()});
  function dashboard(){
    const e=view.event,active=races().filter(r=>!r.ended).length;
    return work.card()+line('offers','Приглашения',pending()?pending()+' ждут ответа':'Встречи, поездки и помощь','people')+
      line('event',eventTitle(e),'Общее дело · '+Math.ceil(((e.cycle+1)*600000-time())/60000)+' мин','flag')+
      grid(button('race','Гонки'+(active?' · '+active:'')),button('pitch','Футбол'),button('circle','Знакомые'),button('news','Слухи'))+
      line('wallet','Мой кошелёк',money(view.balance)+' · букеты '+view.bouquets,'jobs')+
      grid(button('market','Авторынок'),button('garage','Мой гараж'),button('property','Дома и дело'),button('manage','Управление авто'))+
      b('liveWorld','‹ Живые Кубачи');
  }
  function invitations(){
    return view.links.slice().reverse().map(v=>{
      if(v.kind==='lift')return box(html(v.name),
        note(v.ok?'Поездка согласована':v.incoming?'Просится в машину и компанию':'Ждём ответа водителя')+
        (v.ok?v.invite?button('joinCar:'+v.ref,'Сесть пассажиром',true):'':
          v.incoming?grid(button('yes:'+v.ref,'Подвезти',true),button('no:'+v.ref,'Отказать')):button('stop:'+v.ref,'Отменить запрос')));
      const text=signs[v.kind]+(v.spot!=null?' · '+names[v.spot]:'')+(v.value?' · '+money(v.value):'');
      return box(html(v.name),(v.kind==='family'?note('Оба могут снимать весь общий остаток. Личные счета останутся раздельными.'):v.kind==='keys'?note('На 10 минут. Можно отозвать в любой момент.'):'')+note(text+(v.done?' · оплачено':v.ok?' · принято':v.incoming?'':' · ждём ответа'))+
        (!v.ok&&v.incoming?grid(button('yes:'+v.ref,'Принять',true),button('no:'+v.ref,'Отклонить')):'')+
        (v.ok&&v.invite?button('joinCar:'+v.ref,v.kind==='home'?'Зайти в дом':'К машине',true):'')+
        (v.ok&&v.incoming&&v.kind==='keys'?button('borrow:'+v.ref,'Сесть за руль',true):'')+
        (v.ok&&v.incoming&&v.kind==='taxi'&&!v.done?(v.seated?grid(button('nav:'+v.spot,'Маршрут'),button('fare:'+v.ref,'Получить 300 ◈',true,!v.arrived)):button('work:pickup:'+v.ref,'К пассажиру')):'')+
        (v.ok&&v.incoming&&v.kind==='radio'?button('skip:'+v.ref,'Следующая песня'):'')+
        (v.ok&&v.kind==='photo'?b('phCamera','Снять фото'):'')+
        (v.ok&&['tow','keys','radio','taxi'].includes(v.kind)||!v.ok&&!v.incoming?button('stop:'+v.ref,'Отменить'):''));
    }).join('')||note('Здесь появятся приглашения соседей. Нажми на имя рядом с собой, чтобы позвать человека.');
  }
  function render(){
    if(mode==='manage')return controls();
    if(!view)return note('Проверяем связь с селом…')+button('refresh','Обновить');
    const e=view.event,[i,name,task,action]=rules.events[e.kind],u=find(target),m=view.football;
    switch(mode){
    case 'start':return dashboard();
    case 'rp':return work.render();
    case 'offers':return invitations();
    case 'person':return !u?note('Игрок вышел из села.'):
      '<details class="vc-social"><summary>Жесты и общение · '+html(u.name)+'</summary><div class="vc-disc">'+wheel()+'</div></details>'+
      grid(button('sprint','Дуэль на месте'),button('pay','Передать'),button('ask:keys','Дать ключи'),button('ask:tow','Буксир'),button('ask:radio','Доверить радио'),button('ask:family','Общий бюджет'))+
      (u.sos?button('rescue','Помочь соседу',true):'')+b('lv:person:'+u.pid,'‹ К игроку');
    case 'pay':return box('Для '+html(u?.name||'игрока'),note('Баланс · '+money(view.balance))+amount()+button('send','Перевести',true)+button('flowers','Подарить букет · '+view.bouquets));
    case 'wallet':return box(money(view.balance),note('Игровые монеты села. Их можно потратить на дом, машину, такси или ставку. Вывод денег недоступен.'))+
      (view.family?box('Общий бюджет · '+money(view.family.balance),note('Вместе с '+html(view.family.name)+'. У каждого есть доступ ко всему общему балансу.')+grid(button('pool','Внести 500'),button('take','Взять 500'))+button('split','Разделить остаток и выйти')):note('Найди близкого человека в селе и предложи ему общий бюджет. Каждый сможет снимать деньги из него.'))+
      button('circle','Выбрать получателя');
    case 'circle':return note('Недавние встречи и друзья в сети')+live.people.filter(v=>view.recent.includes(v.pid)||v.relation==='friend'||near(v)<20).slice(0,40).map(v=>line('person:'+v.pid,v.name,locationText(v))).join('')+b('lv:people','Все игроки');
    case 'property':return note('Твои адреса и дела · '+money(view.balance))+rules.properties.map((n,j)=>box(n,view.house.includes(j)?
      button('address:'+j,j===6?'Посмотреть машины':j<3?'К дому':'К заведению'):button('estate:'+j,'Купить · '+money(rules.costs[j])))).join('')+
      view.shops.map(v=>box(html(v.name),v.items.map(j=>grid(button('nav:'+rules.addresses[j],rules.properties[j]),button('service:'+v.pid+':'+j,({3:'Кофе и цветок',4:'Починить авто',5:'Три букета',7:'Ночлег и два букета'})[j]+' · 150 ◈'))).join(''))).join('');
    case 'market':return (view.exhibit?line('gallery','Выставка у отеля · '+view.exhibit.name,view.exhibit.cars.map(c=>cars[c.model]).join(', '),'auto'):'')+note('Игроки выставляют машины из гаража села. Осмотреть и попробовать их можно у базара.')+button('showMarket','На авторынок',true)+
      view.sales.map(s=>box(cars[s.model]+' · '+money(s.price),note(html(s.name))+
        (s.mine?button('unsell:'+s.serial,'Снять с продажи')+s.bids.map(d=>button('agree:'+s.serial+':'+d.pid,'Продать · '+html(d.name)+' · '+money(d.price))).join(''):
        grid(button('try:'+s.serial,'Тест-драйв'),button('buy:'+s.serial,'Купить'),button('bid:'+s.serial,'Предложить цену'),button('inspect:'+s.serial,'Под капот'))))).join('')+
      button('garage','Мой гараж')+b('um:home','Рынок подержанных машин');
    case 'bid':return amount()+button('submitBid','Сделать предложение',true);
    case 'garage':return note('В твоём гараже '+view.garage.length+' / 12 · '+money(view.balance))+view.garage.map(c=>line('sale:'+c.serial,cars[c.model],view.sales.some(s=>s.serial===c.serial)?'Выставлена на продажу':'Забрать или выставить','auto')).join('')+
      button('exhibit','Показать коллекцию у отеля')+note('Купить в гараж села. Если ты за рулём той же модели, сохраним её внешний тюнинг.')+
      grid(...rules.garages.map(j=>button('stock:'+j,cars[j]+' · '+money(rules.prices[j]))));
    case 'sale':return self()?box(cars[self().model],button('takeCar','Сесть за руль',true)+amount()+button('sell','Выставить на базаре')):'';
    case 'order':return note('Поездка стоит 300 ◈. Водитель получит оплату после прибытия вместе с тобой.')+choose()+button('askTaxi','Заказать поездку',true);
    case 'sprint':return note('Остановись рядом с соперником. Старт здесь, финиш у выбранной точки. На сбор даётся минута.')+choose()+note('Взнос с каждого участника')+
      grid(...[0,500,1000,5000].map(n=>button('price:'+n,n?money(n):'Без ставки',n===price)))+button('challenge','Вызвать · '+html(u?.name||'игрока'),true);
    case 'race':return button('board','Рейтинг недели')+note('Дважды посигналь рядом с машиной, чтобы вызвать водителя. Ставки зрителей принимаются до старта. Банк зрителей делится между угадавшими.')+
      races().map(r=>box('До '+names[r.spot]+' · '+money(r.pot),note(r.ended?(r.winner?'Победил '+html(r.winner):'Взносы возвращены'):r.go?'Идёт заезд':r.invited?'Тебя вызывают на старт':'Взнос · '+money(r.price))+
        r.entrants.map(v=>note(html(v.name)+(v.out?' · выбыл':r.go?' · '+v.m+' м':''))+(!r.joined&&!r.bet&&!r.ended&&!r.go&&v.pid?button('bet:'+r.ref+':'+v.pid,'Поставить 100 ◈'):'')).join('')+
        (r.go||r.ended?'':r.host?grid(button('go:'+r.ref,'Старт',true),button('cancel:'+r.ref,'Отмена')):r.joined?note('Оставайся у старта'):grid(button('startAt:'+r.ref,'К старту'),button('join:'+r.ref,'Участвовать',true)))+
        (!r.ended?button('nav:'+r.spot,'Показать финиш'):''))).join('')+
      live.people.filter(v=>v.car>=0&&!v.riding&&near(v)<12).map(v=>line('duel:'+v.pid,v.name,cars[v.car],'auto')).join('')+b('lf:race','Открытая гонка по трассе');
    case 'board':return note('Победы в уличных гонках за эту неделю')+(view.top.map((v,j)=>note((j+1)+'. '+html(v.name)+' · '+v.wins+' · лучший результат '+(v.best/1000).toFixed(1)+' с')).join('')||note('Первое место пока свободно.'));
    case 'event':return box(name,note(names[i]+' · ещё '+Math.ceil(((e.cycle+1)*600000-time())/60000)+' мин')+note(task+' · участников '+e.count)+grid(button(e.kind===6?'eventNav':'nav:'+i,'Маршрут'),button('eventGo','На место'))+
      (e.kind===1?button('pitch','Собрать команды',true):button('help',e.mine?'Ты участвуешь':e.kind===0&&p.car>=0?'В кортеж':action,true,e.mine))+
      (e.kind===3?e.participants.map(v=>button('vote:'+v.pid,html(v.name)+' · ♥ '+v.votes)).join(''):''))+
      live.people.filter(v=>v.sos).map(v=>line('person:'+v.pid,v.name,v.sos==='bog'?'Машина в болоте':'Полицейская погоня')).join('')+
      b('lf:meet','Автосходка')+b('lv:event','Другие встречи');
    case 'pitch':return box(m.scores.join('　·　'),note('До пяти голов. Подойди к мячу и направь персонажа в сторону ворот. Кнопка удара появится рядом с мячом.')+button('field','На школьное поле')+
      grid(button('team:1','Красные',m.team===1),button('team:2','Синие',m.team===2))+
      m.teams.map(v=>note((v.team===1?'🔴 ':'🔵 ')+html(v.name))).join('')+(m.team?button('team:0','Покинуть поле'):''));
    case 'news':return (view.stories.length?button('hear','Прослушать новость'):'')+button('quiet',view.quiet?'Разрешить упоминания':'Не упоминать меня')+note('Слухи о событиях в игре за последние сутки')+(view.stories.map(s=>note(html(storyText(s)))).join('')||note('Пока тихо. Организуй гонку или присоединяйся к встрече.'));

    default:return '';
    }
  }

  const locationText=u=>u.away||p.inside?'Занят':u.inside?'В помещении':Math.round(near(u))+' м';
  const storyText=s=>{
    const n=s.name;
    return ({
      win:['Говорят, '+n+' первым добрался до финиша. Место встречи — '+names[s.item]+'!','Уже на базаре спорят, как '+n+' выиграл заезд до точки «'+names[s.item]+'».'],
      football:['На школьном поле пятый гол! У мяча — '+n+'.','У ворот сегодня жарко. '+n+' заканчивает матч пятым голом.'],
      sale:[n+' нашёл покупателя на '+cars[s.item]+'. Полбазара теперь цену угадывает.'],
      bog:[n+' выручает земляков у болота. Ещё один повод возить с собой трос.'],
      police:['В селе погоня. Говорят, '+n+' помог другу уйти из виду.'],
      taxi:['Такси прибыло! За рулём '+n+'. В этот раз никто не опоздал.'],
      event:[n+' уже на месте. В селе сегодня «'+rules.events[s.item]?.[1]+'».','На лавке говорят, что '+n+' участвует в деле «'+rules.events[s.item]?.[1]+'».']
    }[s.key]||[n+' на площади.']).at(s.at%2?-1:0);
  };
  let confirmation;
  const stamp=id=>id+' '+sum()+' '+(view?.sales.find(s=>id.includes(s.serial))?.price||0);
  function confirmed(id){
    const yes=confirmation?.key===stamp(id)&&confirmation.until>time();
    confirmation=null;return yes;
  }
  function confirmStep(id,label){
    const el=document.querySelector('#vc-body [data-go="'+id+'"]');
    if(!el)return;
    confirmation={key:stamp(id),until:time()+7000};el.textContent=label;el.classList.add('main');
    setTimeout(()=>{if(el.isConnected&&confirmation?.until<=time()){confirmation=null;screen='';redraw()}},7100);
  }
  let phrase,lastPhrase=0,sound,ballMesh,prop,cable,ticker,screen,review,secret,loan,announceAfter=0,attempt=0,selected='',held=false;
  // The bulletin announces the event. Player names stay on the phone,
  // never interpolated into an audio stream or sent to a speech provider.
  function listen(manual=false){
    const s=view?.stories[0],voice=ui.voice;
    if(!s||!voice?.cue||ui.muted()||voice.busy||!manual&&(phrase===s.ref||time()-lastPhrase<90000||time()-s.at>300000))return false;
    const topic=['win','football','sale','bog','police','taxi','event'].indexOf(s.key);
    if(topic<0)return false;
    const accepted=voice.cue('local',topic*2+(s.at%2),{background:true});
    if(accepted){phrase=s.ref;lastPhrase=time()}
    return accepted;
  }
  function controls(){
    const c=car();
    if(p.ride)return note('За рулём друг. Попроси его доверить тебе радио.')+button('offers','Посмотреть разрешения');
    if(!c||c.car<0)return note('Сядь в машину или оставь её рядом, чтобы открыть двери и багажник.');
    const moving=Math.abs(p.speed)>1&&p.car>=0;
    return box(cars[c.car],grid(...[[1,'← Левый'],[2,'Правый →'],[3,'Аварийка'],[4,'Дальний'],[8,'Окна'],[16,'Дверь'],[32,'Багажник'],[64,'Спортзвук']].map(([n,s])=>button('switch:'+n,s,n<=3?(switches&3)===n:!!(switches&n),moving&&(n===16||n===32))))+
      grid(button('flash','Моргнуть'),button('stance','Подвеска · '+['штатная','низкая','высокая'][stance])))+
      (p.car<0?grid(button('hood',c.hood?'Закрыть капот':'Поднять капот'),button('sit','Сесть на капот',false,c.hood)):button('race','Гонки рядом'));
  }
  function redraw(){
    const el=document.getElementById('vc-body');if(!el||held||el.contains(document.activeElement)&&document.activeElement?.tagName==='INPUT')return;
    const next=render();if(screen===next)return;
    const parent=el.closest('.sheet'),top=parent.scrollTop;
    screen=next;el.innerHTML=next;parent.scrollTop=top;
  }
  function open(next){
    confirmation=null;mode=next;screen='';held=false;
    sheet(title[mode],'<div id="vc-body"></div>'+(mode==='start'?'':button('start','‹ Жизнь села')),'villageClub','Живые Кубачи');
    const el=document.getElementById('vc-body');
    el.onpointerdown=()=>{held=true};el.onpointerup=el.onpointercancel=()=>{held=false};redraw();
    if(!view||time()>view.now+1200)due=0;
  }
  function once(k,f){if(seen.has(k))return;seen.add(k);if(seen.size>512)seen.delete(seen.values().next().value);f()}
  function react(){
    work.react();
    for(const o of view.links){
      if(o.kind==='lift')continue; // The street prompt includes both replies.
      if(o.kind==='radio'&&o.skip&&!o.incoming&&time()-o.skip<12000)once('radio'+o.skip,()=>radio.nextSong());
      if(!o.ok&&!o.incoming)continue;
      once(o.ref+(o.ok?'yes':'ask'),()=>{
        if(!o.ok&&o.kind==='taxi'&&!opened())return;
        if(!o.ok)return toast(o.name+' · '+signs[o.kind]+'  /  Жизнь села → Приглашения',3900);
        if(time()-o.ok>10000)return;
        if(o.incoming||!['money','flowers'].includes(o.kind))toast(o.name+' · '+signs[o.kind]+(o.value?' · '+money(o.value):' ✓'));
        if(['dance','photo','hug','hand','five'].includes(o.kind)&&near(find(o.pid))<12&&p.car<0&&!p.ride){
          animate(o.kind,find(o.pid),o.ok+6200);
        }
        if(o.kind==='keys'&&!o.incoming&&p.car===o.model&&dist(o.x,o.z)<4&&Math.abs(p.speed)<1.4)ui.lend();
        if(o.kind==='rescue'&&o.incoming){
          if(p.park?.salvage)p.neighbourHelp=time();
          else if(law.rank())ui.hide();
        }
      });
    }
    for(const r of races()){
      if(!r.go&&!r.ended&&r.invited&&!r.joined)once('race'+r.ref,()=>toast('Тебя вызывают на гонку · Жизнь села → Гонки',4000));
      if(r.joined&&r.go&&!r.ended&&!r.out)once('start'+r.ref,()=>ui.mark(...rules.places[r.spot],'Финиш · '+names[r.spot]));
      if(r.ended&&(r.joined||r.bet))once('end'+r.ref,()=>{ui.unmark();toast(r.winner?'На финише '+r.winner+' · банк '+money(r.pot):'Заезд отменён. Взносы возвращены.',4200)});
    }
    if(loan&&!positions().some(o=>o.ref===loan)){finishLoan();toast('Ключи возвращены')}
    if(selected&&!view.garage.some(c=>c.serial===selected))finishLoan();
  }
  const failures={vanTaken:'Сосед забрал пассажиров. Подожди следующую группу',change:'Проверь сдачу и попробуй ещё раз',cabBusy:'Такси занято. Заверши поездку или отмени заказ',cabOff:'Этот водитель сейчас не на смене',hood:'Встань сбоку у переднего крыла и остановись',shift:'Сначала выйди на нужную смену',full:'Нет свободного места',early:'Ещё рано, попробуй чуть позже',found:'Корову уже вернули',passenger:'Сначала сядь пассажиром',taxi:'Выбери водителя и финиш не ближе 75 м. Нужно 300 монет',foot:'Сначала оба выйдите из машины',car:'Обе машины должны остановиться рядом',party:'Ведущий компании должен отправить приглашение',funds:'Проверь сумму и остаток кошелька',pending:'Подожди ответа или выбери более далёкий финиш',far:'Подойди ближе и попробуй снова',expired:'Предложение уже недоступно',family:'Проверь, нет ли уже общего бюджета',later:'Секунду, предыдущее действие ещё обрабатывается',closed:'Войди в общее село',retry:'Попробуй ещё раз'};
  async function request(action='view',extra={},quiet=false){
    const read=action==='view',session=live.seat;
    if(!session||!read&&busy||read&&(polling||busy))return false;
    if(read)polling=true;else busy=true;
    const n=++sequence,opId=stepId();
    try{
      if(!read&&performance.now()<writeAfter){
        await new Promise(done=>setTimeout(done,writeAfter-performance.now()));
        if(session!==live.seat)return false;
      }
      const data=await cloud.api('commons',{seat:session,action,opId,...extra});
      if(!read)writeAfter=performance.now()+220;
      if(session!==live.seat||n<latest||!data?.event)return false;
      latest=n;view=data;react();redraw();return true;
    }catch(err){
      const cabErrors={door:'Подойди к остановившейся машине',cabStop:'Останови такси и попробуй ещё раз',cabModel:'Вернись в машину, на которой забрал пассажира'};
      if(!quiet&&(!read||!view&&opened()==='villageClub'))toast(cabErrors[err.message]||failures[err.message]||'Действие недоступно. Проверь связь и условия.');
      return false;
    }finally{
      if(read)polling=false;else busy=false;
    }
  }
  function animate(kind,u,until=time()+4800){
    p.emote=kind;animation={until,x:p.x,z:p.z,kind,pid:u?.pid};
    if(u)p.a=Math.atan2(u.z-p.z,u.x-p.x)+(kind==='photo'?Math.PI/2:0);
    live.wake();
  }
  async function host(){
    if(!trip.state)await trip.enter(null,null,null,true);
    if(!trip.state?.village||!trip.state?.invite)throw Error('party');
    return trip.state.invite;
  }
  function atDoor(u){
    return u&&!u.away&&!u.far&&!u.stale&&!u.together&&!u.inside&&!u.riding&&u.car>=0&&
      u.lift<.26&&Math.abs(u.speed)<1.2&&Math.abs(u.net.speed)<1.2&&ui.atCar(u,3.8)&&
      work.role(u.pid)!=='van';
  }
  function liftChoice(contact){
    if(!access()||!view||!ui.allowed()||work.duty()||boarding||joiningLift||waitingLift||
       view.links.some(o=>o.kind==='taxi'&&!o.done))return;
    let driver=contact;
    if(contact){if(!atDoor(contact))return}
    else for(const u of live.people)if(atDoor(u)&&(!driver||near(u)<near(driver)))driver=u;
    if(!driver)return;
    const offer=view.links.find(o=>o.pid===driver.pid&&o.kind==='ride'&&o.incoming&&!o.ok);
    return offer?['nb:yes:'+offer.ref,'Подсесть']:['nb:lift:'+driver.pid,'Подсесть'];
  }
  async function askLift(pid){
    const driver=find(pid);
    if(!ui.onFootAtCar()||!ui.allowed()||!atDoor(driver))return toast('Подойди к остановившейся машине');
    if(trip.state)return go('askLeave');
    if(waitingLift||joiningLift)return;
    if(opened())close();
    live.wake();
    if(!await request('ask',{kind:'lift',peer:pid,model:driver.car}))return;
    const o=view.links.find(v=>v.kind==='lift'&&!v.incoming&&v.pid===pid&&!v.ok);
    if(o){waitingLift=o.ref;due=0}
  }
  // Only the passenger who just tapped can auto-board. Reading a previous
  // invitation after walking away, reconnecting or leaving never boards again.
  async function joinLift(o){
    const u=find(o.pid);
    if(joiningLift||!o.invite||!ui.onFootAtCar()||!ui.allowed()||!atDoor(u)||u.car!==o.model)
      return toast('Подойди к остановившейся машине');
    if(trip.state)return go('askLeave');
    if(opened())close();
    const session=live.seat,{x,z}=p;
    joiningLift=true;
    try{
      const r=await trip.enter(o.invite);
      if(session!==live.seat)return;
      const driver=r?.peers.find(v=>v.pid===r.hostSeat);
      if(!r?.village||!driver||driver.car!==o.model||!ui.atCar(driver,3.8))return toast('Машина уже уехала');
      if(!ui.seatFree(driver))return toast('Нет свободного места');
      secret=o.invite;
      boarding={ref:o.ref,pid:driver.pid,until:time()+4800,x,z,lift:true};
    }catch{toast('Поездка закончилась или компания заполнена')}
    finally{joiningLift=false}
  }
  function checkLift(){
    const o=view.links.find(v=>v.ref===waitingLift);
    if(!o){waitingLift=null;toast('Запрос на поездку закрыт');return}
    if(!ui.onFootAtCar()||!ui.allowed()||trip.state||!atDoor(find(o.pid))||opened()||time()-o.at>30000){
      waitingLift=null;
      if(!o.ok)request('stop',{ref:o.ref},true);
      return;
    }
    if(o.ok){
      waitingLift=null;
      if(o.invite)joinLift(o);
      else toast('Водитель согласился. Подойди к машине ещё раз');
    }
  }
  async function join(o){
    if(o?.kind==='lift')return joinLift(o);
    if(!o?.invite||!ui.allowed())return toast('Заверши текущую поездку');
    if(trip.state&&secret!==o.invite&&!find(o.pid)?.together)return toast('Сначала выйди из текущей компании');
    if(!trip.state)await trip.enter(o.invite);
    const r=trip.state;if(!r?.village)return;
    secret=o.invite;
    const driver=r.peers.find(u=>u.pid===r.hostSeat);
    if(o.kind==='home'){close();if(driver?.inside===22&&driver.residence!=null)return ui.address(driver.residence);return ui.home(false,driver?.inside===21?driver:null)}
    if(driver&&o.kind==='taxi'){
      if(driver.car<0||near(driver)>=12||Math.abs(driver.speed||0)>=1.2)return toast('Дождись остановки такси рядом');
      if(ui.meet(driver,true,true)===true)
        boarding={ref:o.ref,pid:driver.pid,until:time()+4200,x:p.x,z:p.z};
      return;
    }
    if(driver)ui.meet(driver,true);else toast('Ждём водителя');
  }
  function approach(dt){
    const u=find(animation.pid),d=near(u),kind=animation.kind;
    if(!u||d>=12||Math.abs(p.speed)>.25||p.hit||p.climb||p.inside||u.car>=0||p.action||p.lift>.12||kind==='dance'||kind==='photo')return;
    const length=kind==='hug'?.79:kind==='five'?.88:1.04;
    const amount=Math.max(0,Math.min(dt*1.35,(d-length)*.45));
    const a=Math.atan2(u.z-p.z,u.x-p.x),x=p.x+amount*Math.cos(a),z=p.z+amount*Math.sin(a);
    p.a=a;
    if(amount>.001&&world.pass(p,x,z)&&Math.abs(world.ground(x,z)-world.ground(p.x,p.z))<.17){
      p.x=animation.x=x;p.z=animation.z=z;p.emote='';
    }else p.emote=d<1.53?kind:'wave';
  }
  function finishLoan(){
    if((trial||selected||loan)&&p.clubCar&&p.marketDemo&&!p.ride&&p.car>=0)ui.release();
    loan='';selected='';trial=0;p.clubCar=false;
  }
  function use(c,seconds=0,ref=''){
    if(!ui.allowed()||!c)return toast('Сначала закончи текущее дело');
    finishLoan();loan=ref;selected=seconds||loan?'':c.serial;trial=seconds?time()+seconds*1000:0;
    let spot=seconds?[-18.8,7.58,.42]:ref?[c.x,c.z,c.a]:[p.x,p.z,p.a];
    if(c.model===8&&view?.rp?.role==='van'&&!seconds&&!ref&&dist(...rules.places[0])<11){
      // The spawn itself is a pedestrian square. Issue the van at a free lay-by
      // facing the first stop. Leave clearance for the scheduled bus as well.
      const traffic=ui.lineTraffic().filter(q=>!q.stale&&!q.away&&!q.inside&&q!==p);
      spot=[[-28,8.4,Math.PI],[-34.8,8.66,Math.PI],[-25.5,6.1,3.06],[-41.5,7.9,-2.93]].find(([x,z,a])=>
        !traffic.some(q=>Math.hypot(x-q.x,z-q.z)<(q.car>=0?5.7:3.18))&&world.pass({x,z,a,car:8},x,z));
      if(!spot)return toast('У базара занято. Подойди к свободной обочине и возьми ГАЗель');
    }
    ui.visit(spot,c.model,c.paint);
    p.clubCar=true;
    Object.assign(p,{kit:c.kit||0,livery:c.livery||0});live.wake();
    if(seconds)toast('Тест-драйв · '+seconds+' с');
  }
  async function act(id){
    const [,op,i,j]=id.split(':'),a=Number(i),e=view?.event;
    if(op==='manage'||op==='switch'||op==='flash'||op==='stance'||op==='hood'||op==='sit'){
      const c=car();
      if(op==='manage')return open(op);
      if(!c||p.ride)return;
      if(op==='switch'){if((a===16||a===32)&&Math.abs(p.speed)>1)return;switches=a<=3?(switches&~3)|((switches&3)===a?0:a):switches^a}
      if(op==='flash'){until=time()+640;close()}
      if(op==='stance')stance=(stance+1)%3;
      if(op==='hood'&&p.car<0)c.hood=!c.hood;
      if(op==='sit'&&p.car<0&&!c.hood&&dist(c.x,c.z)<6){
        const x=c.x+Math.cos(c.a)*1.58,z=c.z+Math.sin(c.a)*1.58;
        close();ui.place(x,z,c.a,undefined,true);animate('bonnet',null,time()+60000);
      }
      live.wake();redraw();return;
    }
    if(!access())return go(op==='rp'?'lv:work'+(i?':'+i:''):'liveWorld');
    if(op==='person')return go('lv:person:'+i);
    if(op==='tools'){target=i;return open('person')}
    if(op==='duel')target=i;
    if(op==='sale'||op==='bid')serial=i;
    if(op==='rp')work.enter(i);
    if(op==='work'&&view?.rp&&!busy)return work.action(...id.split(':').slice(2));
    if(title[op])return open(op);
    if(op==='duel')return open('sprint');
    if(op==='refresh')return request();
    if(!view||busy)return;
    if(op==='lift')return askLift(i);
    if(op==='stop'&&waitingLift===i)waitingLift=null;
    const link=view.links.find(o=>o.ref===i),race=races().find(r=>r.ref===i),listing=view.sales.find(v=>v.serial===i);
    if(op==='eventNav'&&e?.kind===6)return ui.mark(...rules.eventSite(6),eventTitle(e));
    if(op==='nav'||op==='startAt'){
      if(op==='nav')return go('mark'+i);
      if(race)ui.mark(...race.start,'Старт гонки');return;
    }
    if(op==='hear')return listen(true);
    if(op==='reviewEnd'){
      review=null;cam.service=null;open('market');return;
    }
    if(op==='dest'||op==='price'){if(op==='dest')spot=a;else price=a;return redraw()}
    if(op==='ask'&&i==='taxi'){
      if(view.rp.peers.some(v=>v.pid===target&&v.role==='taxi'&&v.car>=0&&!v.occupied))return open('order');
      work.enter('cabs');return open('rp');
    }
    if(op==='ask'||op==='askTaxi'||op==='yes'){
      const kind=op==='yes'?link?.kind:op==='askTaxi'?'taxi':i;
      try{
        if(kind==='lift'&&(op!=='yes'||!link.incoming||link.ok||p.car!==link.model||!ui.allowed()||Math.abs(p.speed)>=1.2))
          return toast('Остановись рядом с пассажиром');
        if(kind==='lift'&&trip.state&&!ui.seatFree({pid:trip.state.me,car:p.car}))return toast('Нет свободного места');
        const invite=(op==='yes'?kind==='taxi'||kind==='lift':['ride','home'].includes(kind))?await host():undefined;
        if(await request(op==='yes'?'yes':'ask',{kind,ref:i,peer:op==='yes'?undefined:target,invite,spot})){
          if(kind==='lift'){if(opened())close();toast('Подожди, пока пассажир сядет')}
          else if(op==='yes'&&kind==='ride')await join(view.links.find(o=>o.ref===i));
          else if(kind==='taxi')close();
          else if(op==='yes'&&['hand','hug','five','photo','dance'].includes(kind))close();
          else {open('offers');if(op!=='yes')toast('Предложение отправлено')}
        }
      }catch{toast(failures.party)}
      return;
    }
    if(op==='joinCar')return join(link).catch(()=>toast('Не удалось присоединиться'));
    if(op==='borrow'&&link?.ok&&link.incoming){
      if(!find(link.pid)||dist(link.x,link.z)>14)return toast('Подойди к машине');
      if(find(link.pid).car===link.model&&Math.hypot(find(link.pid).x-link.x,find(link.pid).z-link.z)<3)return toast('Владелец ещё выходит из машины');
      return use(link,0,link.ref);
    }
    if(op==='challenge'){if(await request('sprint',{peer:target,price,spot}))open('race');return}
    if(['takeCar','try','inspect','gallery','exhibit','showMarket','address','field','eventGo'].includes(op)){
      if(!ui.allowed())return toast('Заверши текущее дело, чтобы переместиться');
      if(op==='takeCar')return use(self());
      if(op==='try')return use(listing,45);
      if(op==='inspect'&&listing){
        const index=Math.max(0,view.sales.indexOf(listing)%5);
        ui.visit([-17+index*3,9.5,-Math.PI/2]);
        review=i;cam.service={showroom:true,x:p.x,z:p.z,side:1,t:0};
        return toast('Осмотр · '+cars[listing.model]);
      }
      if(op==='exhibit'||op==='gallery'||op==='address'&&a===6){
        const owner=op!=='gallery';
        if(owner&&!view.house.includes(6)){toast('Сначала купи гараж у отеля');return open('property')}
        if(owner&&!view.garage.length){toast('Сначала добавь машину');return open('garage')}
        const parking=window.KubachiResort.parts.find(q=>q.type==='parking');
        const car=owner?view.garage[0]:view.exhibit?.cars[0];
        if(car)world.orderCar(car.model);
        ui.visit([...parking.p(6.7,-.85),Math.atan2(-parking.s,-parking.c)]);
        area=owner?'hotel':'';announceAfter=time()+1300;attempt=0;live.wake();
        toast(owner?'Расставляем машины на парковке отеля':'Выставка у отеля');return;
      }
      if(op==='address'&&view.house.includes(a)){
        if(a<3)return ui.address(a);
        return ui.travel(rules.addresses[a]);
      }
      if(op==='field'){close();ui.visit([...rules.court(-1,-1.25),2.077]);return toast('Футбол · выбери команду у мяча')}
      if(op==='eventGo'){
        ui.travel(rules.events[e.kind][0],p.car>=0&&[0,3].includes(e.kind));
        if(e.kind===6)ui.mark(...rules.eventSite(6),eventTitle(e));
        return;
      }
      area='market';return ui.travel(0);
    }
    const actions={
      buy:{ref:i},unsell:{ref:i},sell:{ref:serial,price:sum()},submitBid:{ref:serial,price:sum()},agree:{ref:i,peer:j},stock:{model:a},
      estate:{index:a},service:{index:Number(j),peer:i},send:{peer:target,price:sum()},flowers:{peer:target},pool:{},take:{},split:{},
      fare:{ref:i},no:{ref:i},stop:{ref:i},skip:{ref:i},bet:{ref:i,peer:j},join:{ref:i},go:{ref:i},cancel:{ref:i},
      help:{cycle:e.cycle},team:{team:a},kick:{},quiet:{},vote:{peer:i},rescue:{peer:target}
    };
    if(!Object.hasOwn(actions,op))return;
    if(op==='service'&&j==='4'&&(p.car<0||p.stolen||p.marketDemo))return toast('Подъезжай на своей машине из личного гаража');
    if(['send','buy','agree','estate','stock','split','join','bet','sell'].includes(op)&&!confirmed(id)){
      const cost=({send:sum(),buy:listing?.price,agree:listing?.bids.find(v=>v.pid===j)?.price,estate:rules.costs[a],stock:rules.prices[a],join:race?.price,bet:100,sell:sum()})[op];
      return confirmStep(id,op==='split'?'Разделить остаток?':(op==='sell'?'Выставить за ':op==='agree'?'Продать за ':'Подтвердить · ')+money(cost));
    }
    if(!await request(op==='submitBid'?'bid':op,actions[op]))return;
    if(['sell','submitBid'].includes(op))return open('market');
    if(['buy','unsell','stock'].includes(op))return open('garage');
    if(['send','flowers'].includes(op)){open('wallet');return toast('Передано ✓')}
    if(op==='service'&&j==='4')ui.fix();
    if(op==='team'||op==='rescue'||op==='help'){
      close();
      if(op==='help'&&e.kind===0&&p.car>=0){ui.mark(...rules.places[5],'Кортеж · Отель «Кубачи»');return toast('Включили ленты и аварийку. Собираемся у отеля!')}
      if(op==='help'&&[0,5,7].includes(e.kind))animate(e.kind===7?'photo':'dance',null,time()+15000);
      toast(op==='team'?(a?'Команда выбрана':'Ты вышел из команды'):'Готово · +100 ◈');
    }
    if(op==='fare'){ui.unmark();close();if(!view.rp.cab?.paid)toast('Поездка оплачена · +300 ◈')}
    if(op==='skip'||op==='service')toast('Готово ✓');
  }

  function horn(at){
    if(access()&&p.car>=0&&!p.ride&&Math.abs(p.speed)<3&&at-hornAt<2200&&hornAt&&!playing()){
      const u=live.people.filter(v=>v.car>=0&&!v.riding&&near(v)<12).sort((a,b)=>near(a)-near(b))[0];
      if(u){hornAt=0;target=u.pid;return open('sprint')}
    }
    hornAt=at;
  }
  function prompt(){
    if(!view||!access()||p.inside||p.ride||p.action||p.climb||p.hit||animation&&animation.until>time()||playing())return;
    const context=work.prompt();if(context)return context;
    if(review&&cam.service?.showroom)return ['nb:reviewEnd','К продавцу'];
    if(p.car<0&&dist(...rules.court())<16){
      const m=view.football,v=rules.ball(m.ball,time());
      if(!m.team)return ['nb:pitch','Футбол'];
      if(dist(...rules.court(v.x,v.z))<2.6)return ['nb:kick','Удар'];
    }
    if(pending())return ['nb:offers','Приглашение'];
    const e=view.event,site=rules.eventSite(e.kind);
    const nearby=dist(...site);
    if(!e.mine&&((e.kind===2||e.kind===6)&&e.count<3&&nearby<(e.kind===6?5:8)||e.kind===4&&!e.count&&dist(site[0]+5,site[1]+4)<3.8))return ['nb:help',rules.events[e.kind][3]];
    if(p.car<0){
      const home=view.house.find(i=>i<3&&dist(...window.KubachiLanes[rules.homes[i]])<4.2);
      if(home!=null)return ['nb:address:'+home,'Мой дом'];
    }
    if(races().some(r=>!r.ended&&!r.go&&r.invited&&!r.joined))return ['nb:race','На старт'];
    return null;
  }
  let snowCycle=-1;
  function actors(){
    if(!view||!access()||p.inside){snowCycle=-1;return []}
    const yard=dist(...rules.exhibition)<74&&(view.exhibit||area==='hotel');
    if(!yard&&dist(...rules.places[0])>65){snowCycle=-1;return []}
    const page=Math.max(0,Math.floor(view.sales.findIndex(c=>c.serial===review)/5));
    const carsHere=yard?(area==='hotel'?view.garage:view.exhibit.cars):view.sales.slice(page*5,page*5+5);
    const parking=yard&&window.KubachiResort.parts.find(v=>v.type==='parking');
    const items=[];
    const e=view.event;
    if(e.kind===6&&e.count<3&&!yard&&world.orderCar(3)){
      const [x,z]=rules.eventSite(6);
      const car={pid:'market-car-club-snow',car:3,x,z,a:-1.19,paint:2,inside:0,parked:true,look:1,speed:0,instrument:{switches:3}};
      // The event may start mid-walk, or load after the player arrives.
      if(snowCycle!==e.cycle&&dist(x,z)>(p.car>=0?5.2:2.7)&&world.pass(car,x,z))snowCycle=e.cycle;
      if(snowCycle===e.cycle)items.push(car);
    }
    for(const [i,c] of carsHere.slice(0,yard?12:5).entries()){
      if(!world.orderCar(c.model))continue;

      const offset=[-2,4,-8,10,-14,16,-20,22,-26,28,-32,34][i];
      const [x,z,a]=yard?[...parking.p(.2,offset*.424),Math.atan2(parking.s,parking.c)]:[-17+i*3,5.75,.5*Math.PI];
      const pid='market-car-club-'+(c.serial||i);
      if(!world.pass({car:c.model,a,x,z,pid,parked:true},x,z))continue;
      const show={pid,x,z,a,car:c.model,paint:c.paint,kit:c.kit,livery:c.livery,parked:true,look:0,speed:0,inside:0,hood:!!review&&c.serial===review};
      if(show.hood&&cam.service?.showroom)cam.service.car={...show,roadY:world.ground(x,z),roadPitch:0};
      items.push(show);
    }
    return items;
  }
  function spatial(){
    const u=live.people.filter(v=>v.car>=0&&!v.together&&v.instrument?.fm&&near(v)<17).sort((a,b)=>near(a)-near(b))[0];
    const fm=u?.instrument.fm;
    if(!fm||ui.muted()||p.ride||radio.audible||!['ridge','valley','night','glaza','vkus','dargin2','nezhnost'].includes(fm.id)){
      sound?.el.pause();return;
    }
    const ac=EngineSound.context();if(!ac||ac.state!=='running'||!EngineSound.radioBus())return;
    if(!sound){
      const el=new Audio(),low=ac.createBiquadFilter(),gain=ac.createGain();
      low.type='lowpass';gain.gain.value=0;ac.createMediaElementSource(el).connect(low).connect(gain).connect(EngineSound.radioBus());sound={el,gain,low};
    }
    const {el,gain,low}=sound,open=u.instrument.switches&8;
    if(sound.id!==fm.id){sound.id=fm.id;el.src='audio/road/'+fm.id+'.mp3'}
    if(el.paused&&!el.ended)el.play().catch(()=>{});
    const pos=(fm.ms+time()-fm.at)/1000;
    if(el.readyState>0&&pos>0&&pos<el.duration&&Math.abs(el.currentTime-pos)>.7)el.currentTime=pos;
    low.frequency.setTargetAtTime(open?4800:940,ac.currentTime,.2);
    gain.gain.setTargetAtTime((open?.42:.17)*(1-near(u)/17)**2,ac.currentTime,.12);
  }
  function makeProp(kind){
    const group=new T.Group();
    function part(color,x,y,z,w,h,d,sphere){
      const mesh=new T.Mesh(sphere?new T.DodecahedronGeometry(.5):new T.BoxGeometry(),new T.MeshStandardMaterial({color}));
      mesh.scale.set(w,h,d);mesh.position.set(x,y,z);group.add(mesh);return mesh;
    }
    if(kind===4){
      const cow=world.pastureCow||world.estate?.root?.getObjectByName('cow')?.geometry;
      if(cow){
        const copy=new T.Mesh(cow.clone(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
        copy.castShadow=copy.receiveShadow=true;group.add(copy);world.scene.add(group);return group;
      }
      part(0x935335,0,1.04,0,1.7,.85,.85,true);
      for(const x of [-.54,.54])for(const z of [-.21,.21])part(0x48352a,x,.41,z,.13,.8,.15);
      part(0xffead9,.8,1.31,0,.62,.65,.59,true);part(0xcd9880,1.09,1.17,0,.24,.25,.42);
      for(const z of [-.24,.24]){part(0x251d1b,.98,1.39,z,.07,.07,.07,true);part(0x86543e,.71,1.49,z*1.35,.17,.13,.19,true)}
      part(0xffefda,.06,1.04,0,.55,.88,.89,true);
    }else{
      for(let j=0;j<13;j++){
        const s=.45+(j%4)*.24;
        part(kind===2?[0x766758,0x827768,0x5c5547][j%3]:0xe5edfa,Math.sin(j*2.7)*1.6,s*.26,Math.cos(j*2)*.82,s,s*.86,s,true).rotation.y=j*2;
      }
    }
    world.scene.add(group);return group;
  }
  function props(){
    const m=view.football,e=view.event;
    if(ballMesh)ballMesh.visible=false;
    work.field(makeProp);
    if(!p.inside&&dist(...rules.court())<46){
      if(!ballMesh){
        ballMesh=new T.Mesh(new T.IcosahedronGeometry(.169,1),new T.MeshStandardMaterial({color:0xfff8ec}));
        for(const y of [-1,1])for(let i=0;i<5;i++){
          const a=i*1.257+y*.31,spot=new T.Mesh(new T.CircleGeometry(.051,5),new T.MeshStandardMaterial({color:0x273337}));
          spot.position.set(.138*Math.cos(a),y*.093,.138*Math.sin(a));spot.lookAt(spot.position.clone().multiplyScalar(2));ballMesh.add(spot);
        }
        world.scene.add(ballMesh);
      }
      const ball=rules.ball(m.ball,time()),[x,z]=rules.court(ball.x,ball.z);
      ballMesh.position.set(x,16.53,z);ballMesh.rotation.set(ball.z*5,0,-ball.x*5);ballMesh.visible=true;
    }
    if(prop&&prop.kind!==e.kind){
      prop.removeFromParent();prop.traverse(v=>{v.geometry?.dispose();v.material?.dispose()});prop=null;
    }
    if(![2,4,6].includes(e.kind))return;
    const [x,z]=rules.eventSite(e.kind),X=x+(e.kind===4?5:0),Z=z+(e.kind===4?4:0);
    const show=(e.kind!==6||snowCycle===e.cycle)&&!p.inside&&dist(X,Z)<66&&e.count<(e.kind===4?1:3);
    if(prop)prop.visible=show;
    if(!show)return;
    if(e.kind===4&&prop)prop.rotation.y=-.46+.28*Math.sin(time()/1700);
    if(!prop){prop=makeProp(e.kind);prop.kind=e.kind}
    prop.scale.setScalar(1-e.count*.26);prop.position.set(X,world.ground(X,Z),Z);
  }
  function tow(dt){
    if(cable)cable.visible=false;
    const o=positions().find(v=>v.kind==='tow'),u=o&&find(o.pid),r=near(u);
    if(!u||r>16||u.car<0||p.car<0||p.ride||u.riding)return;
    if(!cable){
      cable=new T.Mesh(new T.BoxGeometry(1,.052,.052),new T.MeshStandardMaterial({color:0xff9831}));world.scene.add(cable);
    }
    const a=Math.atan2(u.z-p.z,u.x-p.x),y=world.ground(p.x,p.z),h=world.ground(u.x,u.z);
    cable.visible=true;cable.position.set((p.x+u.x)*.5,(y+h)*.5+.45,(p.z+u.z)*.5);
    cable.rotation.set(0,-a,Math.atan2(h-y,r),'YXZ');cable.scale.x=Math.hypot(r,h-y);
    if(o.incoming&&r>6&&Math.abs(p.speed)<2){
      const step=Math.min((r-6)*.6,dt*11),x=p.x+step*Math.cos(a),z=p.z+step*Math.sin(a);
      if(world.pass({...p,a},x,z)){p.a=a;p.x=x;p.z=z}
    }
  }
  function tick(t,dt){
    const at=time(),c=car();
    if(c){
      if(autoCar!==c.car){autoCar=c.car;switches=0;stance=0}
      if(Math.abs(p.speed)>1)switches&=~48;
      const procession=view?.event.kind===0&&view.event.mine&&p.car>=0&&dist(...rules.places[5])>16;
      const instrument={switches:switches|(at<until?4:0)|(procession?131:0),stance,fm:p.car>=0?radio.snapshot(at):null};
      p.instrument=c.instrument=instrument;
    }else p.instrument=null;
    if(animation&&(animation.until<at||p.car>=0||p.ride||dist(animation.x,animation.z)>.4)){animation=null;p.emote='';live.wake()}
    if(animation?.pid&&access())approach(dt);
    if((trial||selected||loan)&&(!p.marketDemo||!p.clubCar))finishLoan();
    if(trial&&trial<at){finishLoan();toast('Тест-драйв окончен')}
    if(visit!==live.seat){
      visit=live.seat;encounterSample=null;boarding=waitingLift=null;work.reset();view=null;seen.clear();due=0;secret=null;finishLoan();sound?.el.pause();
      for(const mesh of [ballMesh,prop,cable])if(mesh)mesh.visible=false;
      if(ticker)ticker.hidden=true;
    }
    if(!access()||document.hidden){work.hide();return}
    if(waitingLift&&view)checkLift();
    // The party roster and the render list may arrive on different frames.
    // Retry only this explicit request while the passenger stays at the door.
    if(boarding){
      const {ref,pid,x,z,until}=boarding;
      if(p.ride||opened()||dist(x,z)>.85||trip.state?.hostSeat!==pid||
         !view?.links.some(o=>o.ref===ref&&o.ok&&!o.done))boarding=null;
      else if(time()>until){toast(boarding.lift?'Подойди к двери и нажми «Сесть»':'Дождись остановки и нажми «Сесть в такси» ещё раз');boarding=null}
      else if(ui.boardTaxi(pid))boarding=null;
    }
    // Continue only while the player is still looking at the RP entry screen.
    if(live.pendingWork){work.enter(live.pendingWork);open('rp')}
    const current=playing(),closeBall=view?.football.team&&dist(...rules.court())<19;
    if(t>due&&!polling&&!busy){
      const duty=work.duty(),job=view?.rp;
      const pickup=waitingLift||p.car>=0&&Math.abs(p.speed)<1.2&&live.people.some(u=>u.car<0&&!u.together&&!u.riding&&near(u)<6);
      due=t+(pickup?750:job?.peers.some(v=>v.role==='van'&&v.meters!=null&&v.meters<24)?800:closeBall?260:current?360:duty?.go||duty?.phase==='working'?650:duty||job?.run||job?.alerts.length?975:
        races().some(r=>!r.ended&&r.joined)||view?.links.some(o=>!o.ok||o.kind==='taxi'&&!o.done)?950:
        ['patrol','taxi','van','mechanic'].includes(job?.role)||opened()==='villageClub'?1750:4500);
      request();
    }
    if(!view)return;
    if(firstRole&&!busy&&!opened()){
      const pick=firstRole;firstRole='';
      work.action('shift',pick);
    }
    work.tick();
    if(review&&(!cam.service?.showroom||dist(cam.service.x,cam.service.z)>.22||p.car>=0||!view.sales.some(c=>c.serial===review))){
      if(cam.service?.showroom)cam.service=null;
      review=null;
    }
    if(area==='hotel'&&dist(...rules.exhibition)>35)area='';
    if(area==='hotel'&&!busy&&!polling&&at>=announceAfter){
      announceAfter=at+1600;attempt++;
      request('exhibit',{},attempt<4).then(ok=>{
        if(ok){area='';toast('Выставка открыта для соседей на пять минут')}
        else if(attempt>=4)area='';
      });
    }
    if(t>nearestTime){
      nearestTime=t+950;
      const u=live.people.find(v=>!v.far&&!v.stale&&near(v)<4&&near(v.net)<5&&!seen.has('near'+v.pid)&&!view.recent.includes(v.pid));
      // Wait for a second nearby sample so somebody crossing the spawn
      // point on the way to another street is not recorded as a meeting.
      if(u&&encounterSample?.pid===u.pid&&u.at>encounterSample.at&&!busy&&!current&&!closeBall){
        const session=live.seat,key='near'+u.pid;
        once(key,()=>request('recent',{peer:u.pid},true).then(ok=>{
          if(!ok&&live.seat===session)seen.delete(key);
        }));
      }
      encounterSample=u&&{pid:u.pid,at:u.at};
      spatial();
      if(radio.audible&&!radio.bulletin&&p.car>=0&&!p.ride&&!opened()&&!view.quiet)listen();
    }
    if(!p.inside&&p.car>=0&&(view.event.kind!==6||snowCycle===view.event.cycle)&&view.event.count<3&&[2,6].includes(view.event.kind)&&dist(...rules.eventSite(view.event.kind))<2.1)p.speed*=Math.exp(-5*dt);
    props();tow(dt);
    if(current&&at<current.go+1300){
      if(!ticker){ticker=document.createElement('div');ticker.id='vc-ticker';document.body.appendChild(ticker)}
      ticker.hidden=false;ticker.textContent=at<current.go?Math.ceil((current.go-at)/1000):'Поехали!';
    }else if(ticker)ticker.hidden=true;
    if(current&&at>=current.go&&Math.abs(p.speed)>19)once('law'+current.ref,()=>law.raise('Уличная гонка'));
  }
  return {startRole(role){firstRole=role},act,tick,actors,horn,prompt,liftChoice,listen,role:work.role,outfit:work.outfit,racing:()=>!!playing(),staging:()=>access()&&playing()?.go>time()};
};
