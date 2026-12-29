// A persistent team and a live four-seat trip are independent.
window.KubachiClanCrest=badge=>{
  const symbols=[
    'M12 66 35 33 42 43 53 24 83 66H12zm16-12 8-11 5 7 11-16 12 16-10-5-5 8-6-3-7 9z',
    'M8 28 40 40 47 36 49 29 60 31 64 36 55 36 55 42 88 26 82 40 64 48 78 46 69 55 54 54 62 70 48 65 34 70 42 54 27 55 18 46 32 48 14 40z',
    'M22 68 29 61 32 34 29 34 29 23 37 23 37 29 44 29 44 23 52 23 52 29 59 29 59 23 67 23 67 34 64 34 67 61 74 68H54V57C54 50 42 50 42 57V68ZM44 37H52V45H44Z',
    'M48 38C15 9 2 62 29 54C40 50 31 35 24 45C34 39 30 55 22 47Q16 30 35 35L41 49V63L48 70 55 63V49L61 35Q80 30 74 47C66 55 62 39 72 45C65 35 56 50 67 54C94 62 81 9 48 38Z',
    'M48 15 56 35 77 30 65 47 77 64 56 59 48 79 40 59 19 64 31 47 19 30 40 35Z M40 47 48 37 56 47 48 57Z',
    'M48 17A29 29 0 1 1 47.99 17M48 24A22 22 0 1 0 48.01 24M27 37 44 41 52 41 69 37 70 44 53 48 51 69 45 69 43 48 26 44Z'
  ];
  const i=Number.isInteger(badge)&&symbols[badge]?badge:0;
  return '<svg viewBox="0 0 96 108" width="96" height="108" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M3 15 48 3 93 15V59Q91 86 48 105Q5 86 3 59Z" fill="'+['#205453','#803c37','#343867','#493b32','#71355a','#224569'][i]+'" stroke="#f3cb7c" stroke-width="4"/><path d="M10 21 48 11 86 21V59Q83 81 48 97Q13 81 10 59Z" fill="none" stroke="#f5d399" stroke-width="1.5"/><path d="'+symbols[i]+'" fill="#ffdda0" fill-rule="evenodd"/><path d="M42 81 48 76 54 81 48 86Z" fill="#ffd57b"/></svg>';
};
window.KubachiClans=function(ui){
  const {p,cloud,tg,trip,world,cam,T,cars,el,b,html,phone,toast,go,close}=ui;
  const crest=KubachiClanCrest;
  const ground=world.clanGround=KubachiClanGround({T,world,p,cam,cars});
  const symbols=['Горы','Орёл','Башня','Баран','Звезда','Колесо'];
  const products={
    awning:['Навес','Тень у гаража'],lights:['Гирлянды','Вечерний свет во дворе'],
    tea:['Чайная','Дворовые игры и общий снимок'],shop:['Мастерская','Ремонт личной машины за полцены'],
    starter:[cars[0],'Есть с основания двора']
  };
  const error={closed:'Приглашение устарело или поездка закончилась.',invalid:'Проверь имя и данные заявки.',conflict:'Состав или казна изменились. Обнови двор.',declined:'В казне пока не хватает серебра.',full:'Нет свободных мест.',member:'Сначала выйди из прежнего двора.',chief:'Это действие доступно старшине.',wait:'Дождись сохранения игры.'};
  const action=(id,label,c='',disabled=false)=>b('cl:'+id,label,c,disabled);
  const primary=(id,label,disabled=false)=>action(id,label,'main',disabled);
  const head=s=>'<div class="cl-kicker">'+s+'</div>';
  const grid=(...s)=>'<div class="cl-grid">'+s.join('')+'</div>';
  const copy=(s)=>'<p>'+s+'</p>';
  const large=(badge,title,line,over='ДВОРЫ КУБАЧИ')=>'<section class="cl-banner">'+crest(badge)+'<div>'+head(over)+'<strong>'+html(title)+'</strong><span>'+html(line)+'</span></div></section>';
  let state,code='',draft='',badge=0,screen='',token=0,busy=false,nextRead=0,photo=false,failed,at=0;
  const own=()=>state?.clan,me=()=>own()?.members.find(m=>m.me),chief=()=>!!me()?.chief;
  const live=()=>!!el.querySelector('.clans')&&ui.opened()==='phone';
  const date=t=>new Date(Number(t)+10800000).toISOString().slice(5,10).split('-').reverse().join('.');
  function page(title,body,back='cl:home'){
    screen=title;
    phone.page('clan',html(title),'<div class="clans">'+body+'</div>',back);
    tg.back(()=>go(back));
  }
  function apply(s){
    state=s;
    ground.update(s.clan);
    nextRead=performance.now()+22000;
  }
  function intro(){
    page('Дворы Кубачи',large(0,'Свой двор','До 12 друзей · выезды по 4','КОМАНДНАЯ ИГРА')+
      copy('Придумайте название и выберите герб. Играйте вместе, копите на машины и обустраивайте общую площадку у дороги к отелю.')+
      '<article>'+head('Как пополнить казну')+copy('За каждого победителя от двора в гонках или общем деле начисляется 1 очко и 100 ✦. У каждого игрока до трёх побед в каждом режиме за неделю.')+'</article>'+
      (cloud.ready?primary('new','Создать двор')+action('rank','Таблица недели'):b('telegram','Открыть в Telegram','main'))+
      copy('Для вступления открой ссылку от старшины. Твой дом, серебро и личные машины останутся у тебя.'),'phone');
  }
  function create(){
    page('Создать двор',large(badge,draft||'Название двора','Эмблема · '+symbols[badge],'ТВОЯ КОМАНДА')+
      '<label>Название<input autocomplete="off" placeholder="Например, Верхний квартал" type="text" maxlength="22" id="cl-name"></label>'+
      head('Герб двора')+'<div class="cl-crests">'+symbols.map((s,i)=>action('crest:'+i,crest(i)+'<span>'+s+'</span>',badge===i?'cl-on':'')).join('')+'</div>'+
      primary('create','Основать двор',draft.trim().length<3)+copy('Имя двора и герб появятся в таблице села. Участники увидят твоё имя из Telegram.'));
    const field=el.querySelector('#cl-name');field.value=draft;
    field.oninput=()=>{
      draft=field.value;
      el.querySelector('.cl-banner strong').textContent=draft.trim()||'Название двора';
      el.querySelector('[data-go="cl:create"]').disabled=draft.trim().length<3;
    };
    field.onkeydown=e=>{if(e.key==='Enter'&&draft.trim().length>=3){e.preventDefault();act('cl:create')}};
  }
  const short=m=>m.me?'Ты':html(m.name);
  function home(){
    const c=own();
    if(!c)return intro();
    const meet=c.meet,joined=meet&&(meet.mine||!!trip.state&&meet.joinedRoom===trip.state.room),role=chief()?'Старшина':'Участник';
    const elsewhere=trip.state&&!joined&&(meet||!trip.state.mine);
    const podium=c.lastRank===1?'★ Победители прошлой недели':role+' · '+c.members.length+' из 12';
    const total='<div class="cl-metrics">'+[['Казна',c.balance+' ✦'],['За неделю',c.points],['Место',c.points&&c.rank?'№ '+c.rank:'—']].map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>';
    page('Дворы Кубачи',large(c.badge,c.name,podium,'КУБАЧИ　/　ДВОР')+total+
      (meet?'<div class="cl-info">'+html(meet.host)+' собирает компанию · '+meet.count+'/10</div>':'')+
      (elsewhere?copy(meet?'Ты уже в другой компании. Для смены выезда сначала выйди из неё.':'Позвать двор может ведущий вашей поездки.')+b('friends','Моя компания','main'):
        meet?.count>=4&&!joined?copy('Все 4 места заняты'):primary('gather',joined?'Моя компания':meet?'Присоединиться к выезду':trip.state?.mine?'Позвать двор в поездку':'Собрать компанию'))+
      grid(action('visit','Во двор'),action('roster','Участники · '+c.members.length),action('garage','Общий гараж'),action('build','Обустройство'))+
      grid(action('keys','Ключи друзей'),action('store','Кладовая'))+
      (ground.near()?grid(action('photo','Общее фото　◎'),...(c.owned.includes('tea')?[action('tea','Чайная')]:[]),...(c.owned.includes('shop')?[action('work','Верстак')]:[])):'')+
      b('deal:season','Приключения двора　›','cl-feature')+
      grid(action('rank','Таблица недели'),action('ledger','Казна и события'))+
      (c.log.length?'<div class="cl-info">'+html(c.log[0].text)+'</div>':'')+
      (chief()?action('link','Пригласить друзей　↗'):'')+
      (meet&&(meet.mine||chief())?action('unmeet','Снять объявление о сборе','cl-link'):'')+
      action('home','Обновить','cl-link'),'phone');
  }
  function roster(){
    const c=own();
    page('Участники',large(c.badge,c.name,c.members.length+' из 12 · вклад за неделю')+
      (chief()?primary('link','Пригласить по ссылке'):'')+
      c.members.map(m=>{
        const text='<span>'+short(m)+(m.chief?'　★':'')+'</span><b>'+m.points+' очк.</b>';
        return chief()&&!m.me?action('member:'+m.ref,text+' ›','cl-row'):'<div class="cl-row">'+text+'</div>';
      }).join('')+
      copy('★ Старшина управляет общей казной, составом и ссылкой.')+
      action('quit','Выйти из двора','cl-warn'));
  }
  function board(){
    const ranked=state.standings.filter(m=>m.points>0);
    const c=own();
    page('Кубок дворов',head('До '+date(state.until)+' · 00:00 мск')+
      (c?large(c.badge,c.name,'Очков за неделю · '+c.points,c.points&&c.rank?'МЕСТО　'+c.rank:'ТВОЙ ДВОР'):'')+
      (ranked.length?ranked.map(m=>'<div class="cl-row'+(m.id===c?.id?' cl-own':'')+'"><b>'+m.rank+'</b>'+crest(m.badge)+'<span>'+html(m.name)+'</span><b>'+m.points+'</b></div>').join(''):copy('Неделя только началась. Одержите первую победу.'))+
      copy('По 1 очку и 100 ✦ за каждого участника двора, победившего в зачётной гонке или общем деле. Вдвоём за дело — 2 очка и 200 ✦. Соло без зачёта. До трёх побед на человека в каждом режиме. При равенстве выше тот, кто набрал очки раньше. В понедельник очки сгорают, казна остаётся.')+
      action('sunday','Воскресенье в Кубачи　›')+(c?action('roster','Вклад участников'):'')+b('phCup','Личный кубок'));
  }
  function invite(){
    if(!own()?.code)return roster();
    const c=own();
    page('Приглашение',large(c.badge,c.name,'Мест в составе · '+(12-c.members.length))+
      copy('По этой ссылке друг увидит название двора и твоё имя, а затем сам решит, вступать ли. Пересылай ссылку только своим.')+
      primary('share','Отправить в Telegram')+action('copy','Скопировать ссылку')+action('renew','Заменить ссылку','cl-link'),'cl:roster');
  }
  function preview(){
    const g=state.preview;
    if(!g)return home();
    page('Приглашение',large(g.badge,g.name,'Старшина · '+g.chief)+
      copy('В составе '+g.count+' из 12. Участники будут видеть твоё имя и вклад за неделю.')+
      (own()?copy(own().id===g.id?'Ты уже в этом дворе.':'Ты уже состоишь в другом дворе. Перейти можно после выхода.'):primary('join',g.full?'Все места заняты':'Вступить в этот двор',g.full))+
      action('home',own()?'Мой двор':'Позже'),'phone');
  }
  function bench(token){
    const {h,fleet,data}=ui,i=h.auto,w=h.wear[i]||0,rec=fleet.data(i);
    const need=w>0||rec.fault||rec.scars.length||rec.damage,price=Math.max(1,Math.ceil(w*6));
    const key=[i,w,rec.repairs].join('_');
    if(token&&need&&key===token&&data.silver>=price&&!ui.blocked()&&p.car<0){
      data.silver-=price;fleet.service(i,true);ui.save();toast('Мастерская · машина снова в строю');
      return bench();
    }
    page('Верстак',head('Личная машина　·　'+data.silver+' ✦')+
      '<article>'+ui.carImage(i)+copy(cars[i]+' · износ '+w+'% · ремонтов '+rec.repairs)+'</article>'+
      (need?copy('Убрать вмятины, починить мотор и обслужить кузов. В мастерской двора работа вдвое дешевле. Платишь из своего кошелька.')+
        primary('fix:'+key,data.silver<price?'Не хватает '+(price-data.silver)+' ✦':'Отремонтировать · '+price+' ✦',data.silver<price||ui.blocked()||p.car>=0):copy('Всё исправно. Возьми первый заказ для односельчан.'))+b('deal:pick:service','Заказ в мастерской')+b('garage','Мой гараж'));
  }
  function loans(){
    const c=own(),mine=c.loans?.[me().ref],list=c.members.filter(m=>!m.me&&c.loans?.[m.ref]);
    page('Ключи друзей',copy('Ключи хранятся во дворе, пока хозяин не заберёт их. Прокат на одну поездку.')+
      (mine?action('unpark','Забрать ключи · '+cars[mine.car]):primary('lend','Оставить ключи · '+cars[ui.h.auto]))+
      list.map(m=>{
        const loan=c.loans[m.ref];
        return action('borrow:'+m.ref,ui.carImage(loan.car)+'<span>'+html(cars[loan.car])+'<small>'+html(m.name)+' · Выехать</small></span><b>›</b>','cl-row cl-product',ui.blocked());
      }).join('')+(!list.length?copy('Друзья пока не оставили машины.'):''));
  }
  function pantry(){
    const c=own();
    page('Кладовая',copy('Здесь можно оставить вещи для друзей или забрать их, пока остальные не в сети.')+
      ['veg','metal'].map(k=>{
        const count=c.stores?.[k]||0,personal=(k==='veg'?ui.data.farm:ui.h)[k]||0;
        return '<article>'+head(k==='veg'?'Овощи':'Заготовки серебра')+copy('В кладовой · '+count+'　У тебя · '+personal)+
          grid(action('deposit:'+k,'Оставить','',!personal),action('take:'+k,'Забрать','',!count))+'</article>';
      }).join('')+action('refreshStore','Обновить'));
  }
  async function supply(item,amount){
    if(busy)return;
    const c=own(),bag=item==='veg'?ui.data.farm:ui.h;
    busy=true;
    try{
      await cloud.transfer('supply',{clan:c.id,version:c.rev,item,amount},ui.data,r=>{bag[item]=r.balance});
      toast(amount>0?'Оставлено в кладовой':'Вещь у тебя');
    }catch{toast('Проверь сохранение и наличие вещей')}
    finally{busy=false}
    return request('get',{},pantry);
  }
  function showShop(type){
    const c=own(),garage=type==='garage',list=garage?['starter','car3','car7','car4','car10']:['awning','lights','tea','shop'];
    page(garage?'Общий гараж':'Обустройство',head('Казна · '+c.balance+' ✦')+
      copy(garage?'Прокат на один выезд. Личный пробег и износ не меняются. Машину могут брать и другие. Семёрка у въезда по запросу.':'Стройте на общей площадке. Личный дом остаётся прежним.')+
      list.map(s=>{
        const have=c.owned.includes(s),i=s==='starter'?0:+s.slice(3),name=garage?cars[i]:products[s][0];
        return action((have?(garage?'car:'+s:'visit'):'buy:'+s),
          (garage?ui.carImage(i):'')+'<span>'+html(name)+'<small>'+(have?(garage?'Выехать из двора':'Посмотреть во дворе'):garage?'В гараж команды':products[s][1])+'</small></span><b>'+(have?'›':state.prices[s]+' ✦')+'</b>','cl-row cl-product',!have&&!chief());
      }).join('')+(!chief()?copy('Покупки подтверждает старшина.'):''));
  }
  function ask(title,text,yes,btn,back='cl:home'){
    page(title,copy(text)+primary(yes,btn)+action(back.slice(3),'Отмена'),back);
  }
  function ledger(){
    const c=own();
    page('Казна и события',large(c.badge,c.name,c.balance+' ✦ в казне','ОБЩИЙ СЧЁТ')+
      copy('Каждая зачётная победа даёт 100 ✦. Казну можно тратить только на двор и его машины.')+
      (c.log.length?c.log.map(x=>'<div class="cl-event">'+head(date(x.at))+html(x.text)+'</div>').join(''):copy('События появятся здесь.'))+action('rank','Зачёт недели'));
  }
  function sunday(){
    const n=Math.floor((state.until-10800000)/604800000)%4;
    const events=[['Огни Кубачи','festival','Зажгите фонари и повторите танец пальтара.'],['Двор на двор','derby','Футбол у школы. Голы в ворота соперников принесут очко победившему двору.'],['Горный буксир','rescue','Вытяните Ниву и доставьте яйца целыми.'],['Пропавший чемодан','case','Верните пропажу Расулу, не трогая замки.']];
    const week=events[n];
    const c=own();
    page('Воскресенье в Кубачи',large(c?.badge||0,week[0],date(state.until-86400000)+' · сбор команды','ВСТРЕЧА НЕДЕЛИ')+
      copy(week[2])+copy('Пройдите это дело вместе в воскресенье по Москве. Зачётная победа принесёт двору памятный значок. Учитываются первые три победы каждого игрока за неделю в этом деле.')+
      (c?head('Коллекция двора · '+c.sunday.length+' / 4')+grid(...events.map(([title,key],i)=>'<div class="cl-stamp '+(c.sunday.includes('village_'+key)?'earned':'')+'">'+crest([4,5,0,2][i])+'<span>'+title+'</span></div>')):'')+
      copy('В понедельник в 00:00 победители недели получают кубок у въезда и звезду на вывеске до следующего финала. Значки останутся у двора.')+
      b('deal:pick:'+week[1],'Открыть дело','main')+(c?action('gather','Собрать компанию'):'')+b('races','К гонкам'),'cl:rank');
  }
  async function request(op,extra={},done=home){
    if(!cloud.ready)return intro();
    if(busy)return;
    const c=own(),sequence=++token;
    busy=true;
    const pre=op==='get'||op==='preview';
    if(pre&&!live())page('Дворы Кубачи',copy('Открываем двор…'),'phone');
    const before=el.querySelector('.clans');
    if(before){before.setAttribute('aria-busy','true');before.inert=true}
    try{
      const data=await cloud.api('clan',{action:op,...(c?{id:c.id,rev:c.rev}:{}),...extra});
      if(sequence!==token)return;
      apply(data);
      if(before&&before.isConnected)done();
      else if(!pre)toast('Двор обновлён');
    }catch(err){
      if(sequence!==token||!before?.isConnected)return;
      const msg=error[err.message]||'Проверь интернет. Сверим изменения с сервером перед повтором.';
      if(op==='create'&&err.message==='invalid')return toast('Введи от 3 до 22 букв или цифр');
      page('Дворы Кубачи',copy(msg)+primary('home','Обновить двор')+b('phone','К телефону'),'phone');
    }finally{
      if(before){before.removeAttribute('aria-busy');before.inert=false}
      busy=false;
    }
  }
  function visit(model,paint){
    if(ui.blocked())return toast('Сначала заверши задание и выйди на улицу');
    const crew=trip.state,peers=crew?.peers||[];
    const index=crew?[crew.me,...peers.map(u=>u.pid)].sort().indexOf(crew.me):0;
    const atGate=ground.arrive(model!=null,index,peers);
    if(!atGate)return toast('Освободите въезд и попробуйте ещё раз');
    ui.visit(atGate,model,paint);
    if(model==null){ground.photo(true);photo=true;at=performance.now()+2650;}
    toast(model==null?own().name+' · собрались во дворе':cars[model]+' · прокат без личного износа');
  }
  async function gather(){
    if(ui.blocked())return toast('Сначала заверши задание и выйди на улицу');
    const meeting=own().meet,r=trip.state;
    if(meeting&&(meeting.mine||r&&meeting.joinedRoom===r.room))return go('friends');
    if(meeting){
      if(r){go('friends');return toast('Выйди из текущей компании, чтобы перейти в другую')}
      return ui.enter(meeting.invite);
    }
    if(r&&!r.mine)return toast('Объявить сбор может организатор поездки');
    if(r&&r.peers.length>=9)return go('friends');
    if(!r&&trip.remembered())return go('friends');
    if(!r){
      try{
        busy=true;
        const s=await trip.enter();
        if(!s||!live())return;
      }catch{return toast('Не удалось собрать компанию')}
      finally{busy=false}
    }
    if(!trip.state?.mine)return;
    await request('meet',{room:trip.state.room},()=>{home();toast('Сбор открыт. Участники могут войти через двор.')});
  }
  async function act(id){
    const [,op,x]=id.split(':');
    if(busy)return;
    if(!op||op==='home')return request('get');
    if(op==='preview'&&/^[\w-]{24}$/.test(x)){code=x;return request('preview',{code},preview)}
    if(op==='rank')return request('get',{},board);
    if(op==='new'){draft='';badge=0;return create()}
    if(op==='crest'){badge=Number(x);return create()}
    if(op==='create')return request('create',{name:draft.trim(),badge});
    if(op==='join')return request('join',{code});
    if(op==='sunday')return sunday();
    const c=own();if(!c)return intro();
    if(op==='keys')return loans();
    if(op==='store')return pantry();
    if(op==='refreshStore')return request('get',{},pantry);
    if(op==='lend')return ask('Оставить ключи?',cars[ui.h.auto]+' останется в твоём гараже. Друзья из двора смогут ездить на ней, даже если ты не в сети. Личный пробег и износ не изменятся.','park','Оставить','cl:keys');
    if(op==='park'||op==='unpark'){
      if(op==='park'){await cloud.flush();if(!cloud.saved)return toast('Дождись сохранения игры')}
      return request(op,{model:ui.h.auto},loans);
    }
    if(op==='borrow'){
      const loan=c.loans?.[x];if(!loan||x===me()?.ref)return;
      return request('get',{},()=>{
        const latest=own()?.loans?.[x];
        if(!latest||x===me()?.ref||latest.car!==loan.car){home();return toast('Ключи больше недоступны')}
        visit(latest.car,latest.paint);
      });
    }
    if(op==='deposit'||op==='take'){
      const item=x==='veg'?'овощи':'заготовку';
      return ask(op==='deposit'?'В кладовую':'Забрать из кладовой',
        op==='deposit'?'Оставить '+item+' для любого участника двора? Вклад останется у двора и после выхода.':'Забрать '+item+' себе?',
        (op==='deposit'?'put:':'get:')+x,(op==='deposit'?'Оставить 1 ':'Забрать 1 ')+(x==='veg'?'овощ':'заготовку'),'cl:store');
    }
    if(op==='put'||op==='get')return supply(x,op==='put'?1:-1);
    if(op==='roster')return roster();
    if(op==='ledger')return ledger();
    if(op==='link')return invite();
    if(op==='renew')return ask('Заменить ссылку?','Старая перестанет действовать. Участники останутся в составе.','rotate','Заменить','cl:link');
    if(op==='rotate')return request('rotate',{},invite);
    if(op==='share'||op==='copy'){
      if(!c.code)return;
      const link='https://t.me/delo1010_bot/delo?startapp=clan_'+c.code;
      if(op==='copy'){
        if(!navigator.clipboard?.writeText)return toast('Нажми «Отправить в Telegram»');
        return navigator.clipboard.writeText(link).then(()=>toast('Ссылка скопирована'),()=>toast('Нажми «Отправить в Telegram»'));
      }
      const url='https://t.me/share/url?'+new URLSearchParams({url:link,text:'Вступай в наш двор «'+c.name+'» в Кубачи. Собираемся на выезд!'});
      const app=window.Telegram?.WebApp;
      if(app?.openTelegramLink)app.openTelegramLink(url);else window.open(url,'_blank','noopener,noreferrer');
      return;
    }
    if(op==='visit')return visit();
    if(op==='work'&&ground.near()&&c.owned.includes('shop'))return bench();
    if(op==='fix'&&ground.near()&&c.owned.includes('shop'))return bench(x);
    if(op==='tea'&&ground.near()&&c.owned.includes('tea'))return page('Чайная',head('Самовар закипел')+
      copy('За чаем решите, куда ехать дальше. Проигравший в дворовых играх рассказывает историю в чате.')+
      (trip.state?.peers.length?b('fun:menu','Дворовые игры','main')+b('companyChat','Чат компании'):primary('gather','Позвать друзей'))+action('photo','Общий снимок')+b('deal:season','Выбрать приключение'));
    if(op==='gather'&&c.meet&&(c.meet.mine||trip.state&&c.meet.joinedRoom===trip.state.room))return go('friends');
    if(op==='gather')return ask('Сбор компании',c.meet?'Откроется совместный выезд. Другие игроки увидят твоё имя и место в игре.':'Откроется выезд на четверых. Участники двора увидят, кто организует поездку, и смогут войти в неё.', 'meet','Продолжить');
    if(op==='meet')return gather();
    if(op==='unmeet')return request('unmeet');
    if(op==='photo'){ground.photo(true);photo=true;at=performance.now();go('phCamera');return}
    if(op==='garage'||op==='build')return showShop(op);
    if(op==='car'&&c.owned.includes(x))return visit(x==='starter'?0:Number(x.slice(3)));
    if(op==='buy'&&Object.hasOwn(state.prices,x)){
      const car=x.startsWith('car'),cost=state.prices[x];
      const name=car?cars[+x.slice(3)]:products[x][0];
      const n=cost-c.balance;
      if(n>0)return page(name,copy('Нужно ещё '+n+' ✦. Выиграйте вместе ещё '+Math.ceil(n/100)+' раз в зачётных режимах.')+b('deal','Есть дело','main')+b('races','К гонкам'),'cl:'+(car?'garage':'build'));
      return ask(name,'Из общей казны спишется '+cost+' ✦. Останется '+(c.balance-cost)+' ✦. Покупка будет доступна всему двору.','pay:'+x,'Купить за '+cost+' ✦','cl:'+(car?'garage':'build'));
    }
    if(op==='pay')return request('buy',{sku:x},()=>showShop(x.startsWith('car')?'garage':'build'));
    if(op==='quit'){
      if(chief()&&c.members.length>1)return toast('Сначала выбери нового старшину в составе');
      return ask(chief()?'Распустить двор?':'Выйти из двора?',chief()?'Ты последний участник. Постройки, машины и казна двора будут удалены без возврата.':'Вклад и общие покупки останутся у команды. Чтобы вернуться, понадобится новое приглашение.','leave',chief()?'Распустить навсегда':'Выйти','cl:roster');
    }
    if(op==='leave')return request('leave');
    const m=c.members.find(o=>o.ref===x);
    if(!m||m.me||!chief())return;
    if(op==='member')return page(m.name,copy('Вклад за неделю · '+m.points+' очк.')+action('chief:'+x,'Передать старшинство')+action('remove:'+x,'Исключить из двора','cl-warn'),'cl:roster');
    if(op==='chief'||op==='remove')return ask(op==='chief'?'Передать старшинство?':'Исключить из двора?',html(m.name)+(op==='chief'?' получит управление казной и составом.':' потеряет доступ к общим машинам и двору.')+' Ссылка обновится.',(op==='chief'?'promote:':'kick:')+x,'Подтвердить','cl:roster');
    if(op==='promote'||op==='kick')return request(op,{ref:x},roster);
  }
  function tick(dt,peers){
    const time=performance.now();
    if(photo&&time-at>550&&!el.querySelector('.ph-finder')){photo=false;ground.photo(false)}
    // No clan request in the movement polling loop. A player starting far
    // away only loads membership once, on opening the phone or nearing base.
    if(cloud.ready&&!busy&&!document.hidden&&time>nextRead&&
        (Math.hypot(p.x-ground.spawn[0],p.z-ground.spawn[1])<80||live()&&screen==='Дворы Кубачи')){
      nextRead=time+22500;
      const seq=++token;
      cloud.api('clan',{action:'get'}).then(s=>{
        if(seq!==token)return;
        apply(s);
        if(live()&&screen==='Дворы Кубачи'&&!busy)home();
      }).catch(()=>{});
    }
    return own()?ground.tick(dt,peers)||[]:[];
  }
  return {act,tick,context:()=>ground.action?.(),near:()=>!!own()&&ground.near(),open:id=>act(id?'cl:preview:'+id:'cl:home'),ground};
};
