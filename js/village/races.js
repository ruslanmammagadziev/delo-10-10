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
// Only a real invitation can interrupt a free ride. All other races live in the menu.
window.KubachiRaces=({play,b,sheet,trip,cloud,data,go,photo})=>{
  let refused,shown;
  const root=document.createElement('aside');
  root.id='race-call';root.className='rc-challenge';root.hidden=true;
  root.setAttribute('aria-label','Приглашение на гонку');
  root.innerHTML='<button class="rc-open"><svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0M12 4v10M5 9q3-2 7 0t7 0"/></svg><strong></strong><span>К старту　›</span></button>'+
    '<button class="rc-close" aria-label="Скрыть это приглашение">×</button>';
  play.after(root);
  const title=root.querySelector('strong');
  root.querySelector('.rc-open').onclick=()=>{root.hidden=true;go('duelLobby')};
  root.querySelector('.rc-close').onclick=()=>{refused=shown;root.hidden=true};
  function tick(calm){
    const r=trip.state,d=r?.duel;
    const show=!!(calm&&d?.phase==='invite'&&!d.members.includes(r.me)&&d.id!==refused);
    if(show&&shown!==d.id){
      shown=d.id;
      title.textContent='Гонка · '+(d.names?.[d.host]||'Друг');
    }
    if(root.hidden===show)root.hidden=!show;
  }
  const entry=(id,title,detail,src)=>b(id,'<img src="'+src+'" alt="" loading="lazy"><span><strong>'+title+'</strong><small>'+detail+'</small></span><i aria-hidden="true">›</i>','rc-entry');
  function page(){
    const d=trip.state?.duel,busy=d&&d.phase!=='done',wins=(data.records||[]).filter(Boolean).length;
    const start=busy?b('duelLobby','Вернуться к заезду','main rc-one'):
      cloud.ready?b('duelSolo','<strong>Один</strong><small>Против ботов</small>','main rc-one')+b('duelPair','<strong>С друзьями</strong><small>Собрать заезд</small>','rc-one'):
      b('telegram','<strong>Открыть в Telegram</strong><small>Для гонок с друзьями и ботами</small>','main rc-one');
    const main=entry('duelOutlaw','Ночной заезд','На ключи от машины','highland/race-alfa.webp?v=1')+
      entry('duelGrand','Кубок Кубачи','4 трассы · общий зачёт','highland/race-gold.webp?v=1');
    const more=entry('duelDerby','Последний на колёсах','Таран на Нивах · 2–4 игрока',photo(3))+
      entry('duelMatch','Дуэль на серебро','Весь банк победителю',photo(4))+
      entry('duelKnock','На выбывание','Каждые 45 секунд уходит последний',photo(2))+
      entry('duelBreakout','Побег от патруля','Три звезды и засады',photo(7))+
      entry('duelKhinkal','Доставка хинкала','Довези обед без потерь',photo(8));
    const solo=entry('duelNight','Ночной спуск','12 ворот за 105 секунд',photo(10))+
      entry('duelSlide','Дрифт у школы','Минута на ВАЗ-2107',photo(0));
    const cargo=entry('jobs','Заезды с грузом','Без соперников'+(wins?' · пройдено '+wins:''),photo(1));
    sheet('','<div id="rc-root"><div class="rc-hero"><small>Гонки Кубачи</small><h2>Отель → Маяк</h2><p>3,1 км через базар и родник</p></div>'+
      '<div class="rc-start'+(!cloud.ready?' rc-guest':'')+'">'+start+(!cloud.ready?cargo:'')+'</div>'+
      '<div class="rc-main">'+main+'</div>'+
      '<details><summary>Все режимы</summary><h3>С соперниками</h3>'+more+
      '<h3>Можно одному</h3>'+solo+(cloud.ready?cargo:'')+'</details>'+
      '<div class="rc-more">'+b('rtList','Мои трассы')+b('garage','Гараж')+(cloud.ready?b('phCup','Кубок недели')+b('company1','Игры с друзьями'):'')+'</div></div>','races','Гонки Кубачи  /  '+Number(data.silver).toLocaleString('ru-RU')+' ✦');
    const details=document.querySelector('#rc-root details');
    details?.addEventListener('toggle',()=>{
      if(details.open)details.querySelector('summary').scrollIntoView({block:'start'});
      else details.closest('.sheet').scrollTop=0;
    });
  }
  return {page,tick,act(id){if(id!=='races')return false;page();return true}};
};
