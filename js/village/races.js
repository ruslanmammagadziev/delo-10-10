// One speed readout for the village, the races and the rounds.
window.KubachiPace={
  html:'<div id="pace" aria-hidden="true"><b>0</b><small>км/ч</small></div>',
  set(p){
    const el=document.getElementById('pace');if(!el)return;
    const v=String(Math.round(Math.abs(p.speed||0)*3.6)),unit='км/ч'+(p.hover?' · ↑ '+Math.round(p.lift)+' м':'');
    if(el.firstChild.textContent!==v)el.firstChild.textContent=v;
    if(el.lastChild.textContent!==unit)el.lastChild.textContent=unit;
  }
};
// Racing is the front door of the game: one page with everything on wheels and
// a banner over the square that a player can put away for a week.
window.KubachiRaces=({play,b,html,sheet,trip,cloud,data,go,photo})=>{
  const key='kubachi-race-call',day=864e5;
  const until=()=>{try{return +localStorage.getItem(key)||0}catch{return 0}};
  let hiddenTill=until();
  const rest=ms=>{hiddenTill=Date.now()+ms;try{localStorage.setItem(key,hiddenTill)}catch{}root.hidden=true};
  const root=document.createElement('aside');
  root.id='race-call';root.hidden=true;root.setAttribute('aria-label','Гонки Кубачи');
  root.innerHTML='<button class="rc-open"><small>Гонки Кубачи</small><strong>На старт!</strong><span>Один или с другом</span><b>Участвовать</b></button><button class="rc-close" aria-label="Убрать баннер">×</button>';
  play.after(root);
  const [open,shut]=root.children;
  open.onclick=()=>{rest(day);go('races')};
  shut.onclick=e=>{e.stopPropagation();rest(7*day)};
  const entry=(id,title,detail,car)=>b(id,(car==null?'':'<img src="'+photo(car)+'" alt="" loading="lazy">')+'<span><strong>'+title+'</strong><small>'+detail+'</small></span><i>›</i>','rc-entry');
  function page(){
    const d=trip.state?.duel,busy=d&&d.phase!=='done',wins=(data.records||[]).filter(Boolean).length;
    const start=busy?b('duelLobby','Вернуться к заезду','main rc-one'):
      cloud.ready?b('duelSolo','<strong>Один</strong><small>Против трёх ботов</small>','main rc-one')+b('duelPair','<strong>С другом</strong><small>Позвать по ссылке</small>','rc-one'):
      b('telegram','<strong>Открыть в Telegram</strong><small>Там ждут соперники, боты и друзья</small>','main rc-one');
    const night=b('duelOutlaw','<span class="nr-emblem"><svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 3a12 12 0 1 0 9 18A13 13 0 0 1 20 3Z"/><path d="M23 6v8m-4-4h8M6 22h14m-11 4h9"/></svg></span><span><strong>Ночной заезд</strong><small>За ключи · друзья и боты</small></span><i>›</i>','nr-entry rc-entry');
    const big='<h3>Большие заезды</h3>'+night+entry('duelGrand','Кубок Кубачи','4 трассы, общий зачёт',10)+entry('duelDerby','Последний на колёсах','Таран на Нивах · 2–4 игрока',3)+entry('duelMatch','Дуэль на серебро','Весь банк победителю',4)+
      entry('duelKnock','На выбывание','Каждые 45 секунд уходит последний',2)+entry('duelBreakout','Побег от патруля','Три звезды и засады',7)+entry('duelKhinkal','Доставка хинкала','Довези обед без потерь',8);
    const solo=entry('duelNight','Ночной спуск','12 ворот за 105 секунд',10)+entry('duelSlide','Дрифт у школы','Минута на ВАЗ-2107',0);
    // Without an account only the cargo runs start here, so they come first.
    const cargo=entry('jobs','Заезды с грузом','Сразу, без соперников'+(wins?' · пройдено '+wins:''),1);
    sheet('','<div id="rc-root"><div class="rc-hero"><small>Гонки Кубачи</small><h2>Отель → Маяк</h2><p>3,1 км через базар и родник</p></div>'+
      '<div class="rc-start">'+start+'</div>'+
      (cloud.ready?big+'<h3>Можно одному</h3>'+solo+cargo:'<h3>Сразу здесь</h3>'+cargo+big.replace('Большие заезды','В Telegram')+solo)+
      '<div class="rc-more">'+b('rtList','Мои трассы')+b('garage','Гараж')+(cloud.ready?b('phCup','Кубок недели')+b('company1','Игры с друзьями'):'')+'</div></div>','races','Кубачи  /  '+data.silver+' ✦');
  }
  // The banner never competes with a route, a crowd, a chase or a friend.
  const tick=calm=>{const hide=!calm||Date.now()<hiddenTill;if(root.hidden!==hide)root.hidden=hide};
  return {page,tick,act(id){if(id!=='races')return false;page();return true}};
};
