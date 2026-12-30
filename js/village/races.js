// One speed readout for the village, the races and the rounds.
window.KubachiPace={
  html:'<div id="pace" aria-hidden="true"><b>0</b><small>км/ч</small></div>',
  set(p){
    const el=document.getElementById('pace');if(!el)return;
    const v=String(Math.round(Math.abs(p.speed||0)*3.6)),unit='км/ч'+(p.hover?' · ↑ '+Math.round(p.lift)+' м':'');
    const brake=document.querySelector?.('#ride [data-hold=s]');
    if(brake){
      const text=(p.speed||0)>.25?'Стоп':'Назад';
      if(brake.textContent!==text){
        brake.textContent=text;
        brake.setAttribute('aria-label',text==='Стоп'?'Тормоз':'Задний ход');
      }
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
    if(btn.textContent!==label)btn.textContent=label;
    btn.disabled=!allow||!!wait||p.speed<=2;
    btn.classList.toggle('rd-on',active);
    btn.classList.toggle('rd-wait',!active&&!!wait);
    btn.style.setProperty('--tank',Math.round(100*fraction)+'%');
    btn.setAttribute('aria-label',active?'Нитро включено, осталось '+seconds+' с':wait?'Нитро через '+seconds+' с':'Нитро · N · доступно зарядов '+left);
    play.classList.toggle('rd-burst',active&&allow&&p.speed>2&&!p.handbrake);
  }
};
// A single welcome per launch. A challenge from a friend is independent of it.
window.KubachiRaces=({play,b,icon,sheet,trip,cloud,data,go,photo})=>{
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
      '<div class="rc-links">'+link('liveWorld','Живые Кубачи','people')+link('deal','Есть дело','jobs')+link('cl:home','Дворы Кубачи','house')+'</div>';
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
      '<div class="rc-more">'+b('rtList','Мои трассы')+b('garage','Гараж')+(cloud.ready?b('phCup','Кубок недели')+b('company1','Игры с друзьями')+
      (!trip.state?b('lf:race','Заезд с игроками села','rc-village'):''):'')+'</div></div>','races','Гонки Кубачи  /  '+Number(data.silver).toLocaleString('ru-RU')+' ✦');
    const details=document.querySelector('#rc-root details');
    details?.addEventListener('toggle',()=>{
      if(details.open)details.querySelector('summary').scrollIntoView({block:'start'});
      else details.closest('.sheet').scrollTop=0;
    });
  }
  return {page,tick,act(id){if(id!=='races')return false;page();return true}};
};
