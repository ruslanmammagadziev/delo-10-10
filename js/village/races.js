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
  // The cross hides the call until tomorrow. Opening it hides it only for this
  // visit, and every visit brings another race. A friend's challenge gets
  // through either way, once per race.
  const key='kubachi-race-rest',turn='kubachi-race-turn',pic='highland/race-';
  const read=k=>{try{return +localStorage.getItem(k)||0}catch{return 0}};
  const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  const calls=[
    {title:'Кто первый к Маяку?',text:'3,1 км через базар и родник',cars:['priora','gold'],go:['duelSolo','Один'],more:['duelPair','С другом']},
    {title:'Ключи на кону',text:'Ночь, встречка и засады',cars:['alfa','uaz'],night:true,go:['duelOutlaw','Рискнуть'],more:['races','Все гонки']},
    {title:'Боком сможешь?',text:'Минута дрифта у школы',cars:['seven'],night:true,go:['duelSlide','Дрифтить'],more:['races','Все гонки']}
  ];
  const visit=read(turn);write(turn,visit+1);
  let away=Date.now()<read(key),refused,shown;
  const root=document.createElement('aside');
  root.id='race-call';root.hidden=true;root.setAttribute('aria-label','Гонки Кубачи');
  root.innerHTML='<div class="rc-view"><img alt=""><i></i></div><img class="rc-car rc-rear" alt=""><img class="rc-car rc-front" alt="">'+
    '<button class="rc-open"><small><i></i><i></i><i></i>Гонки Кубачи</small><strong></strong><span></span></button>'+
    '<div class="rc-acts"><button class="main"></button><button></button></div><button class="rc-close" aria-label="Убрать до завтра">×</button>';
  play.after(root);
  const at=q=>root.querySelector(q),[first,second]=at('.rc-acts').children;
  function dress(c){
    root.classList.toggle('rc-night',!!c.night);
    at('.rc-view img').src=pic+(c.night?'night':'day')+'.webp?v=1';
    ['.rc-front','.rc-rear'].forEach((q,i)=>{at(q).hidden=!c.cars[i];if(c.cars[i])at(q).src=pic+c.cars[i]+'.webp?v=1'});
    at('strong').textContent=c.title;at('.rc-open span').textContent=c.text;
    [first,second].forEach((el,i)=>{const act=i?c.more:c.go;el.hidden=!act;if(act){el.textContent=act[1];el.onclick=()=>leave(act[0])}});
    at('.rc-open').onclick=()=>leave(c.invite?'duelLobby':'races');
  }
  function leave(id){away=true;root.hidden=true;go(id)}
  at('.rc-close').onclick=()=>{
    if(shown!=='call')refused=shown;
    else{away=true;const d=new Date();write(key,d.setHours(24,0,0,0))}
    root.hidden=true;
  };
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
  // It never competes with a route, a crowd, a chase or a race already on.
  function tick(calm){
    const r=trip.state,d=r?.duel;
    const invite=d?.phase==='invite'&&!d.members.includes(r.me)&&d.id!==refused;
    const show=calm&&(invite||!away&&(!d||d.phase==='done'));
    if(show){
      const want=invite?d.id:'call';
      if(shown!==want||root.hidden&&shown!==want){
        shown=want;
        const c=calls[cloud.ready?visit%calls.length:0];
        dress(invite?{title:(d.names?.[d.host]||'Друг')+' зовёт!',text:'Место на старте ждёт тебя',cars:['gold','priora'],go:['duelLobby','Принять'],invite:true}:
          cloud.ready?c:{...c,go:['races','Участвовать'],more:null});
      }
    }
    if(root.hidden===show)root.hidden=!show;
  }
  return {page,tick,act(id){if(id!=='races')return false;page();return true}};
};
