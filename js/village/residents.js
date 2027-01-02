// Uses the existing pause dialog and its input lock. Search, tab, scroll and
// pagination survive a round trip through a card. Never cache another seat.
window.KubachiResidents=function({box,data,live,cloud,social,cars,icon,html,p,h,leave,exit,initial='all',who}){
  const tabs={all:'Все жители',now:'Онлайн',day:'За сутки',week:'За неделю',month:'За месяц',friends:'Друзья'};
  const root=document.createElement('section');
  root.className='rd';box.append(root);
  box.dataset.screen='residents';box.setAttribute('aria-labelledby','rd-title');box.removeAttribute('aria-describedby');
  const btn=(key,text,cls='')=>'<button type="button" class="'+cls+'" data-rd="'+key+'">'+text+'</button>';
  const sym=(key,n=18)=>icon(key,n);
  root.innerHTML='<div class="rd-top">'+btn('back',sym('left')+'<span>Назад</span>')+
    '<h2 id="rd-title">Жители Кубачи</h2>'+btn('options',sym('tune',21),'rd-options').replace('<button','<button aria-label="Уведомления и доступ"')+'</div>'+
    '<nav aria-label="Период и друзья">'+Object.entries(tabs).map(([key,t])=>btn(key,t)).join('')+'</nav>'+
    '<div class="rd-main"><div class="rd-search"><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input aria-label="Поиск по имени" type="search" maxlength="40" placeholder="Найти по имени" autocomplete="off">'+
    '<output></output></div><div class="pv-content rd-body" tabindex="-1"></div></div>';
  const get=s=>root.querySelector(s),content=get('.rd-body'),input=get('input'),total=get('output');
  const activeSeat=()=>live.connected?live.seat:'';
  let seat=activeSeat();
  let period=initial,page=0,mode='list',version=0,debounce,ref='',busy=false,scroll=0,last='',lastCount=0,readAt=0;
  const api=(action,props={})=>cloud.api('residents',{seat,action:action==='list'&&!seat?'history':action,...props});
  const valid=n=>root.isConnected&&version===n&&(seat===activeSeat()||mode==='self'||mode==='stats');
  const portrait=v=>'<i class="rd-face">'+(v.hero>0&&v.hero<=5?'<img src="highland/studio/hero'+v.hero+'.webp?v=2" alt="">':sym('hero',24))+(v.online?'<i></i>':'')+'</i>';
  const when=KubachiResidents.when;
  const duration=m=>m<1?'Меньше минуты':m<60?m+' мин':Math.floor(m/60)+' ч '+m%60+' мин';
  const line=(title,value)=>'<div class="rd-metric"><span>'+title+'</span><strong>'+html(String(value))+'</strong></div>';
  const label=(key,title,symbol)=>btn(key,(symbol?sym(symbol):'')+'<span>'+title+'</span>'+sym('right',15),'rd-link');
  function frame(next){
    clearTimeout(debounce);version++;busy=false;last='';
    if(mode==='list')scroll=content.scrollTop;
    mode=next;root.dataset.mode=next;
    content.replaceChildren();content.scrollTop=0;
    for(const node of root.querySelectorAll('nav button'))node.setAttribute('aria-pressed',String(node.dataset.rd===period&&mode==='list'));
    input.blur();
  }
  const error=e=>e.message==='later'?'Не удалось отправить заявку. Повтори позже.':e.message==='expired'||e.message==='closed'?'Карточка больше недоступна.':'Не удалось обновить данные.';
  const foot=()=>!seat?'<p>Здесь видны открытые визиты. Для общения и приглашений перейди в общее село.</p>': '<p>'+(period==='now'?'Все, кто сейчас в общем селе.':period==='friends'?'Друзья в селе и с открытой историей визитов.':'Открытые визиты в общее село. Время указано примерно.')+'</p>'+btn('access','Кто видит мои визиты','rd-small').replace('data-rd','data-go="lv:options" data-rd');
  async function list(reset=false){
    if(reset){page=0;content.scrollTop=scroll=0;last=''}
    const n=++version;busy=true;readAt=performance.now();lastCount=live.count;
    if(!last){total.textContent='';content.innerHTML='<p>Загружаем жителей…</p>'}
    try{
      const d=await api('list',{period,page,search:input.value});
      if(!valid(n))return;
      page=d.page;
      total.textContent=d.pages>1?(page*32+1)+'–'+(page*32+d.people.length)+' из '+d.total:String(d.total);
      const rows=d.people.map(v=>{
        const bits=portrait(v)+'<span><strong dir="auto">'+html(v.name)+'</strong><small>'+when(v)+
          (v.relation==='friend'?' · Друг':v.relation==='incoming'?' · Заявка в друзья':v.relation==='sent'?' · Заявка отправлена':'')+'</small></span>';
        return v.ref?btn('card:'+v.ref,bits+sym('right',16),'rd-row vm-past'):'<div class="rd-row vm-past">'+bits+'</div>';
      }).join('');
      const pages=d.pages>1?'<div class="rd-pages">'+(page?btn('prev','‹ Назад'):'')+'<span>'+(page+1)+' / '+d.pages+'</span>'+(page<d.pages-1?btn('next','Далее ›'):'')+'</div>':'';
      const markup=(page||input.value?'':label('self','Мой профиль и статистика','hero'))+(rows||'<p>'+(input.value?'По этому имени никого не нашли.':period==='now'?'Пока ты один в селе.':period==='friends'?'Здесь появятся друзья с открытыми визитами.':'За это время открытых визитов нет.')+'</p>')+pages+foot();
      if(last===markup||last&&content.matches(':active'))return;
      const y=last?content.scrollTop:scroll,key=document.activeElement?.dataset.rd;
      content.innerHTML=last=markup;content.scrollTop=y;
      if(key&&key.startsWith('card:'))get('[data-rd="'+key+'"]')?.focus({preventScroll:true});
    }catch(e){
      if(valid(n)){
        if(last&&e.message!=='closed'){
          total.textContent='Нет связи · повторяем';
          return;
        }
        last='';total.textContent='';
        content.innerHTML=!seat&&e.message==='closed'?
          '<p>История доступна участникам общего села. Проверь видимость профиля.</p>'+btn('go:so:privacy','Настроить доступ'):
          '<p>'+error(e)+'</p>'+btn('retry','Обновить');
      }
    }finally{if(n===version)busy=false}
  }
  function directory(key,reset=true){
    period=key;frame('list');
    if(reset)input.value='';
    list(reset);
  }
  function options(){
    frame('options');
    content.innerHTML='<h3>Кто заходит и собирает заезд</h3><div class="rd-choice">'+
      [['all','Все'],['friends','Друзья'],['off','Выкл']].map(([key,t])=>btn('alert:'+key,t).replace('<button','<button aria-pressed="'+(key===cloud.alerts)+'"')).join('')+
      '</div><p>Личные приглашения приходят при любом выборе. Настройка действует на этом устройстве.</p>'+
      label('access','Имя и видимость визитов','hero')+(cloud.village?.owner?label('stats','Статистика села','people'):'');
  }
  async function self(){
    frame('self');const n=version;
    content.innerHTML='<p>Открываем профиль…</p>';
    try{
      const v=await api('self');if(!valid(n))return;
      const role=VillageRules.roles[v.role]?.[0];
      content.innerHTML='<div class="rd-profile">'+portrait({...v,hero:p.hero||v.hero})+
        '<span><strong dir="auto">'+html(v.name)+'</strong><small>Мой профиль</small></span></div>'+
        (v.owner?label('stats','Статистика села','people'):'')+
        label('go:phBank','Банк')+
        line('Основной счёт',Number(data.silver).toLocaleString('ru-RU')+' ✦')+
        (v.rpBalance!=null?line('Кошелёк RP',v.rpBalance.toLocaleString('ru-RU')+' ◈'):'')+
        (v.taxiTrips?line('Поездок в такси',v.taxiTrips):'')+
        line('В игре',duration(v.minutes))+line('Входов в игру',v.sessions)+
        line('Побед в гонках',v.wins)+line('Побед в скачках',v.horses)+
        line('Профессия',role?role+' · ур. '+v.level:'Житель')+line('Репутация',h.rep||0)+
        line('Машин в гараже',h.own.length)+line('Любимая машина',cars[v.car]||'Пока нет')+
        '<p>Время и входы считаются с начала записи статистики. Перерыв больше 45 секунд начинает новую сессию.</p>'+
        (live.active?label('access','Имя и видимость визитов','hero'):'');
    }catch(e){if(valid(n))content.innerHTML='<p>'+error(e)+'</p>'+btn('self','Повторить')}
  }
  async function stats(){
    frame('stats');const n=version;
    content.innerHTML='<p>Считаем посещения…</p>';
    try{
      const d=await cloud.api('census');if(!valid(n))return;
      content.innerHTML='<h3>Статистика села</h3>'+
        line('Сейчас играют',d.online)+line('За сутки',d.daily)+line('За 7 дней',d.weekly)+line('За 30 дней',d.monthly)+
        line('Всего игроков',d.total)+line('Новых сегодня · МСК',d.newcomers)+line('Рекорд онлайна',d.peak)+
        line('Средняя сессия',d.average<60?d.average+' с':duration(Math.round(d.average/60)))+
        '<p>Все режимы, включая скрытые посещения. В онлайне учитываются активные за последние 45 секунд. Вся статистика, кроме общего числа профилей, собирается с обновления.</p>'+btn('stats','Обновить');
    }catch(e){if(valid(n))content.innerHTML='<p>'+error(e)+'</p>'+btn('stats','Повторить')}
  }
  async function card(key){
    ref=key;frame('card');const n=version;
    content.innerHTML='<p>Открываем карточку…</p>';
    try{
      const v=await api('card',{ref});if(!valid(n))return;
      const u=live.byId(v.peer),job=VillageRules.roles[v.role]?.[0];
      content.innerHTML='<div class="rd-profile">'+portrait(v)+'<span><strong dir="auto">'+html(v.name)+'</strong><small>'+when(v)+(v.relation==='friend'?' · Друг':'')+'</small></span></div>'+
        '<div class="rd-actions">'+btn('chat','Написать')+(v.relation==='incoming'?btn('accept','Принять заявку')+btn('cancel','Отклонить'):v.relation==='friend'?'':v.relation==='sent'?btn('cancel','Отменить заявку'):btn('request','В друзья'))+'</div>'+
        (u&&!u.away?'<div class="rd-actions">'+btn('go:lf:quick:'+v.peer,'Гонка')+btn('go:lf:horses:'+v.peer,'Скачки')+btn('go:lv:meet:'+v.peer,'Подойти')+'</div>':'')+
        line('В селе',duration(v.minutes))+line('Профессия',job?job+' · ур. '+v.level:'Житель')+
        line('Любимая машина',cars[v.car]||'Пока нет')+line('Побед в гонках',v.wins)+line('Побед в скачках',v.horses)+
        '<p>Время в общем селе и победы в открытых заездах с момента обновления.</p>'+
        btn('confirm','Скрыть друг от друга','rd-small');
    }catch(e){if(valid(n))content.innerHTML='<p>'+error(e)+'</p>'+btn('back','К списку')}
  }
  function back(){
    if(mode==='list')return exit();
    if(mode==='stats')return who==='stats'?exit():self();
    if(mode==='self'&&who==='self')return exit();
    directory(period,false);
  }
  input.oninput=()=>{
    version++;clearTimeout(debounce);busy=true;
    debounce=setTimeout(()=>list(true),230);
  };
  root.onclick=async e=>{
    e.stopPropagation();
    const b=e.target.closest('[data-rd]');if(!b)return;
    const key=b.dataset.rd,[op,arg]=key.split(':');
    if(op==='back')return back();
    if(Object.hasOwn(tabs,op))return directory(op);
    if(op==='alert'){cloud.alerts=arg;return options()}
    if(op==='options')return options();
    if(op==='self')return self();
    if(op==='stats')return stats();
    if(op==='access')return leave('lv:options');
    if(op==='go')return leave(key.slice(3));
    if(op==='retry')return list();
    if(op==='prev'||op==='next'){page+=op==='next'?1:-1;content.scrollTop=scroll=0;last='';return list()}
    if(op==='card')return card(arg);
    if(op==='confirm'){b.textContent='Подтвердить блокировку';b.dataset.rd='block';return}
    if(busy||mode!=='card')return;
    const n=version;busy=true;b.disabled=true;
    try{
      const d=await api(op,{ref});if(!valid(n))return;
      if(op==='chat')return leave('lv:thread:'+d.thread);
      social.refresh();live.wake();
      if(op==='block')return back();
      card(ref);
    }catch(e){if(valid(n)){b.disabled=false;b.textContent=error(e)}}finally{if(n===version)busy=false}
  };
  const interval=setInterval(()=>{
    if(!root.isConnected)return;
    if(activeSeat()!==seat){
      seat=activeSeat();
      if(mode==='list'||mode==='card')return directory(period,false);
    }
    if(mode==='list'&&!busy&&(lastCount!==live.count||performance.now()-readAt>(period==='now'?5000:16000)))list();
  },1200);
  if(who==='self')self();else if(who==='stats'&&cloud.village?.owner)stats();else if(who)card(who);else directory(period);
  get('[data-rd=back]').focus({preventScroll:true});
  return {back,dispose(){version++;clearInterval(interval);clearTimeout(debounce);root.remove()}};
};

KubachiResidents.when=v=>v.online?'Онлайн':v.ago<1?'Только что':v.ago<60?v.ago+' мин назад':v.ago<1440?Math.floor(v.ago/60)+' ч назад':Math.floor(v.ago/1440)+' дн. назад';
