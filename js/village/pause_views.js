// Secondary pages share the native pause dialog, input lock and street atlas.
// Only explicit gameplay actions leave pause. Back unwinds one page at a time.
window.KubachiPauseViews=function({box,chart,p,h,data,live,party,trip,cloud,social,club,spots,names,cars,
  world,tg,inVehicle,stationLinks,distance,b,icon,html,apply,leave,resume,locked,direct,suggested}){
  const find=s=>box.querySelector(s),km=KubachiPauseMap.distance;
  const backLabel=direct?'В игру':'Пауза';
  const root=document.createElement('section'),map=find('.pause-map');
  root.className='pause-page';root.hidden=true;box.append(root);
  const roster=KubachiMapPeople({p,live,party,spots,inVehicle});

  let screen='',tab='',detail,selection,rows=[],page=0,poll,stamp='',scroll=0;
  let content,nav,directory;
  function people(initial,who){
    const origin=screen;
    if(screen)hide();
    map.hidden=true;
    directory=KubachiResidents({box,data,live,cloud,social,cars,icon,html,p,h,leave,initial,who,
      exit(){
        directory.dispose();directory=null;
        if(origin)open(origin);else resume();
      }
    });
  }
  const btn=(key,text)=>'<button data-view="'+key+'">'+text+'</button>';
  const switcher=(key,title,on)=>`<button data-go="${key}" role="switch" aria-checked="${on}">
    ${title}<span>${on?'Вкл':'Выкл'}</span><i aria-hidden="true"></i></button>`;
  function open(next){
    if(next.startsWith('residents'))return people(next==='residents'?'all':'now',next.split(':')[1]);
    screen=next;box.dataset.screen=next;
    root.hidden=false;map.hidden=next==='settings';
    root.innerHTML=`<div class="pv-intro">
      <button data-view="back">${icon('left',18)}<span>${backLabel}</span><kbd>Esc</kbd></button>
      <h2 id="pv-title">${next==='map'?'Карта и игроки':'Настройки'}</h2>
      </div><nav class="pv-nav"></nav><div class="pv-content"></div>`;
    box.setAttribute('aria-labelledby','pv-title');box.removeAttribute('aria-describedby');
    nav=find('.pv-nav');content=find('.pv-content');
    if(next==='map'){
      chart.browse(place,group);
      nav.innerHTML=btn('now','Онлайн <b></b>')+btn('places','Места')+btn('past','Жители');
      show(live.active||trip.state||cloud.ready?'now':'places');
      poll=setInterval(refresh,800);
    }else{
      nav.innerHTML=btn('options',icon('tune',20)+'Звук и экран')+btn('controls',icon('book',20)+'Управление')+
        btn('data',icon('bag',20)+'Игра и данные');
      show('options');
    }
    find('[data-view=back]').focus({preventScroll:true});
  }
  function hide(){
    clearInterval(poll);recent=null;
    if(screen==='map'){chart.browse(null,null);chart.people([]);chart.fit()}
    box.removeAttribute('data-screen');box.setAttribute('aria-labelledby','pause-title');box.setAttribute('aria-describedby','pause-note');
    root.hidden=true;root.replaceChildren();map.hidden=false;
    const origin=screen;screen=tab='';detail=selection=null;
    find('[data-pause='+origin+']')?.focus({preventScroll:true});
  }
  function back(){
    if(directory)return directory.back();
    if(!screen||direct&&!detail)return resume();
    if(detail){
      if(detail==='player'&&selection){detail='group';stamp='';refresh();chart.fit();return}
      detail=selection=null;stamp='';refresh();content.scrollTop=scroll;chart.fit();
      find('[data-view=back]').focus({preventScroll:true});return;
    }
    hide();
  }
  function show(next){
    tab=next;detail=selection=null;stamp='';page=0;
    for(const a of nav.children)a.setAttribute('aria-pressed',String(a.dataset.view===tab));
    content.scrollTop=0;
    if(screen==='map'){
      refresh();
    }else options();
  }
  function options(){
    if(screen!=='settings')return;
    const key=document.activeElement?.dataset.go,top=content.scrollTop;
    const device=world.device,stats=device.meter.latest,expanded=content.querySelector('details[open]');
    const hint=(label,keys)=>'<div class="pv-key">'+label+'<span>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+'</span></div>';
    const heading=title=>'<h3>'+title+'</h3>';
    if(tab==='options'){
      content.innerHTML=heading('Звук')+
        switcher('audio','Звук игры',!h.quiet)+switcher('subtitles','Субтитры',!!h.subtitles)+
        b('voices','Персонаж и голос'+icon('right',17))+
        heading('Экран')+switcher('quality','Тени',world.renderer.shadowMap.enabled)+
        (tg.canFull?.()?switcher('fullscreen','Полный экран',tg.fullscreen()):'')+
        heading('Частота кадров')+
        `<div class="pv-quality">${[['auto','Авто'],['eco','Экономия'],['balanced','Баланс'],['fast','Плавность'],['max','Максимум']].map(([id,t])=>
          '<button data-go="render-'+id+'" aria-pressed="'+(device.mode===id)+'">'+t+'</button>').join('')}</div>
          <p>До ${device.rate(false)} кадров/с. ${({auto:'Разрешение меняется вместе с нагрузкой.',eco:'Меньше нагрев и расход батареи.',balanced:'Постоянное разрешение и умеренная нагрузка.',fast:'Приоритет плавного движения.',max:'Самая высокая нагрузка на устройство.'})[device.mode]}</p>`+
        heading('Диагностика')+switcher('meter',device.phone?'Показывать FPS':'Показывать FPS · F3',device.meter.visible)+
        (stats?'<details'+(expanded?' open':'')+'><summary>Последний замер · '+stats.fps+' FPS</summary><p>'+
          'Кадр '+stats.ms+' мс · пик '+stats.peak+' мс · последняя задержка '+stats.stall+' мс<br>'+
          'Физика '+stats.physics+' мс · отрисовка на CPU '+stats.render+' мс · карта '+stats.tileMax+' мс<br>'+
          'Районы '+stats.tiles+' · в очереди '+stats.pending+' · машины '+stats.cars+' · люди '+stats.people+'<br>'+
          'Онлайн '+stats.online+' · отклик '+(stats.rtt==null?'—':stats.rtt+' мс')+'</p></details>':'')+
        b('fpsReport','Сохранить отчёт'+icon('right',17))+'<p data-report role="status">Сохраняет отчёт за последние 30 секунд на устройство. Его можно отправить разработчику.</p>';
    }else if(tab==='controls'){
      content.innerHTML=heading('Пешком')+hint('Движение','W A S D')+hint('Бежать быстрее','Shift')+
        hint('Перейти на шаг','Z')+hint('Прыжок','Пробел')+hint('Действие','F')+hint('Карта','M')+
        hint('Круговое меню','Q')+hint('Выбрать в круге','← → Enter')+hint('Свободный курсор','L')+hint('Друзья','J')+hint('Игроки онлайн','U')+
        hint('Телефон','P')+hint('Угнать','G')+hint('Спешиться','F')+
        heading('За рулём')+hint('Сесть или выйти','E')+hint('Смена камеры','V')+hint('Взгляд назад','B')+
        hint('Сигнал','H')+hint('Радио','T')+hint('Ручник','Shift')+hint('Принять запрос','Y')+hint('Отклонить запрос','N')+hint('Позвать игрока на гонку','K')+hint('Нитро в гонке','N')+hint('Вернуться на дорогу','R')+
        heading('На телефоне')+'<p>Для шага слегка сдвинь джойстик, для бега веди до упора. Кнопка ×2 ускоряет бег. Для обзора проведи пальцем по экрану. В гонке веди от газа вверх до нитро.</p>';
    }else{
      content.innerHTML=heading('В селе')+(cloud.ready?b('residents:self','Мой профиль и статистика'+icon('right',17)):'')+(cloud.village?.owner?b('residents:stats','Статистика села'+icon('right',17)):'')+b('rescueNow','Вернуть на дорогу'+icon('right',17))+
        heading('Сохранение')+(cloud.village?.tag?'<p>Номер игрока · '+html(cloud.village.tag)+'</p>':'')+'<p data-cloud>'+html(cloud.label)+'</p>'+
        (cloud.conflict?b('server','С сервера')+b('local','С устройства'):'')+
        heading('Погода')+'<p>'+html(world.weather.label())+'</p><p><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo ↗</a> · CC BY 4.0</p>'+
        '<p>Модели KubachiSquare · WebGL</p>';
    }
    content.scrollTop=top;
    if(key)content.querySelector('[data-go="'+key+'"]')?.focus({preventScroll:true});
  }

  function paint(markup){
    if(markup===stamp||(stamp&&content.matches(':active')))return;
    const focused=content.contains(document.activeElement)?document.activeElement.dataset.view:null;
    const y=content.scrollTop;
    content.innerHTML=stamp=markup;
    if(focused)Array.from(content.querySelectorAll('[data-view]')).find(el=>el.dataset.view===focused)?.focus({preventScroll:true});
    content.scrollTop=y;
  }
  const link=(key,title,desc,extra,symbol)=>`<button class="pv-link" data-view="${html(key)}">
    ${symbol||''}<span>${html(title)}${desc?'<small>'+html(desc)+'</small>':''}</span>
    <em>${html(extra)}</em>${icon('right',15)}</button>`;
  function describe(v){
    const u=v.u;
    const state=u.away?'Вне карты':u.ride||u.riding?'Пассажир':u.car>=0?cars[u.car]:u.action==='dance'?'Танцует':'Пешком';
    const job=VillageRules.roles[club?.role(u.pid)]?.[0];
    return [v.partner?'Компания':u.relation==='friend'?'Друг':'',job,state,v.d!=null&&live.area(u)].filter(Boolean).join(' · ');
  }
  function playerList(items){
    const total=Math.ceil(items.length/16);
    page=Math.max(0,Math.min(page,total-1));
    return items.slice(page*16,page*16+16).map(v=>link('person:'+v.key,v.name,describe(v),v.d==null?'':km(v.d),
        '<i style="color:'+v.color+'">'+icon(v.u.car>=0||v.u.ride?'auto':'hero',19)+'</i>')).join('')+
      (total>1?'<div class="pv-pages">'+btn('prev','‹ Назад')+(page+1)+' / '+total+btn('next','Далее ›')+'</div>':'');
  }
  let who,spot,vCard;
  function player(v){
    if(!v)return;
    if(!detail)scroll=content.scrollTop;
    detail='player';who=v.key;stamp='';refresh();content.scrollTop=0;
    chart.locate(v.x,v.z);
  }
  function group(members){
    if(members.length===1){selection=null;return player(members[0])}
    scroll=content.scrollTop;selection=new Set(members.map(v=>v.key));
    detail='group';page=0;stamp='';refresh();content.scrollTop=0;
  }
  function place(i){
    if(tab!=='places')show('places');
    if(!detail)scroll=content.scrollTop;
    detail='place';spot=i;stamp='';refresh();content.scrollTop=0;
    chart.locate(...spots[i]);
  }
  function playerActions(v){
    if(!v)return '<p>Игрок вышел из села.</p>'+btn('back','К списку');
    const u=v.partner?live.people.find(q=>q.together&&q.partyPid===v.u.pid):v.u;
    const pid=u?.pid;vCard=pid;
    return '<h3>'+html(v.name)+'</h3><p>'+html(describe(v))+(v.d==null?'':' · '+km(v.d))+'</p>'+
      (u&&!u.away?b('lf:quick:'+pid,'Позвать на гонку')+b('lf:horses:'+pid,'Позвать на скачки'):'')+
      (v.partner?b(v.action,v.action==='friends'?'Компания':'К другу'):
        (!u.away?b('lv:track:'+pid,'Показать путь')+b('lv:meet:'+pid,'Подойти к игроку'):'')+
        b('lv:chat:'+pid,'Написать'))+
      (u?btn('profile','Карточка жителя')+b('lv:extras:'+pid,'Ещё'+icon('right',16)):'');
  }
  // Read only while the player list is open. Invalidate a slow reply
  // when switching between party and public mode or closing the map.
  let recent=null;
  function recentVisits(){
    if(!cloud.ready||!['open','ask'].includes(social.policy)){recent=null;return ''}
    const preview=live.connected?'departures':'all',now=performance.now();
    if(!recent||recent.preview!==preview)recent={preview,next:0};
    const page=recent;
    if(!page.loading&&(now>=page.next||page.count!==live.count&&now>=page.changed)){
      page.loading=true;page.count=live.count;page.changed=now+2500;
      cloud.api('residents',{action:'history',period:'day',preview}).then(data=>{
        page.data=data;page.failed=false;
      }).catch(()=>{page.failed=true}).finally(()=>{
        page.loading=false;page.next=performance.now()+(page.failed?6000:20000);
        if(page===recent&&screen==='map'&&tab==='now'&&!detail)refresh();
      });
    }
    const d=page.data;
    const title='Все за последние сутки'+(d?' · '+d.total:'');
    const visits=d?.people.map(v=>'<div class="pv-visit"><bdi>'+html(v.name)+'</bdi><small>'+KubachiResidents.when(v)+'</small></div>').join('')||'';
    return btn('day',title+icon('right',16))+visits+
      (page.failed?'<p>Обновляем визиты…</p>':!d?'<p>Загружаем визиты…</p>':'');
  }
  function refresh(){
    if(screen!=='map')return;
    const available=live.active||trip.state||cloud.ready;
    if(tab==='now'&&!available)return show('places');
    nav.children[0].hidden=!available;
    const privateParty=trip.state&&!trip.state.village;
    nav.children[0].firstChild.textContent=privateParty?'Компания ':live.connected?'Онлайн ':'Игроки ';
    nav.children[0].querySelector('b').textContent=privateParty?party().length+1:live.connected?live.count:'';
    nav.children[2].hidden=!cloud.ready;
    find('[data-view=back] span').textContent=detail?(detail==='place'?'Все места':'К игрокам'):backLabel;
    rows=tab==='now'?roster().slice(1):[];
    chart.people(rows,detail==='player'?who:null);
    if(detail==='player')return paint(playerActions(rows.find(v=>v.key===who)));
    if(detail==='group'){
      const group=rows.filter(v=>selection.has(v.key));
      return paint('<h3>В этом месте · '+group.length+'</h3>'+playerList(group));
    }
    if(detail==='place'){
      paint('<h3>'+html(names[spot])+'</h3><p>По прямой · '+km(distance(spot))+'</p>'+stationLinks(spot));
      const mark=content.querySelector('[data-go="mark'+spot+'"]');
      if(mark){
        mark.disabled=locked;
        if(mark.parentNode.firstElementChild!==mark)mark.parentNode.prepend(mark);
        if(locked)mark.textContent='Маршрут заезда закреплён';
      }
      return;
    }
    if(tab==='places'){
      const entry=i=>link('place:'+i,names[i],suggested?.at===i?suggested.title||'Задание':'',km(distance(i)),'<i class="pv-diamond"></i>');
      const order=names.map((_,i)=>i).filter(i=>i!==suggested?.at);
      if(suggested)order.unshift(suggested.at);
      paint(order.map(entry).join('')+
        b('rtList','Мои трассы'+icon('right',16))+b('lifeBook','По соседству'+icon('right',16))+
        '<small class="pv-credit">© OpenStreetMap contributors · ODbL · Microsoft Building Footprints · CDLA Permissive 2.0</small>');
      return;
    }
    const rally=social.rally();
    const status=privateParty?'<p>На карте только твоя компания.</p>':
      live.connected?'':social.policy&&!['open','ask'].includes(social.policy)?'<p>Общее село отключено в настройках доступа.</p>':'<p>Подключаемся к селу…</p>';
    paint(status+(rally?b('mark'+rally.spot,'Сбор · '+names[rally.spot]):'')+
      link('self','Ты',p.car>=0?cars[p.car]:'На карте','',icon('hero',19))+
      (rows.length?playerList(rows):status?'':'<p>Сейчас в селе больше никого нет.</p>')+
      recentVisits()+
      (cloud.ready&&(!trip.state||trip.state.village)?b('liveWorld','Живые Кубачи'+icon('right',16)):''));
  }
  root.onclick=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    e.stopPropagation();
    const {view,go}=button.dataset;
    if(view==='back'||go==='map')return back();
    if(go==='stop2')return place(2);
    if(view==='self')return chart.locate(p.x,p.z);
    if(view==='prev'||view==='next'){
      page+=view==='prev'?-1:1;refresh();content.scrollTop=0;return;
    }
    if(view?.startsWith('person:'))return player(rows.find(v=>String(v.key)===view.slice(7)));
    if(view?.startsWith('place:'))return place(+view.slice(6));
    if(view==='past'||view==='day')return people(view==='day'?'day':'all');
    if(view==='profile')return people('now',vCard);
    if(view){show(view);if(screen==='map')chart.fit();return}
    if(!go)return;
    if(screen==='settings'&&go==='fpsReport'){
      content.querySelector('[data-report]').textContent=apply(go)?
        'Отчёт готов. Если загрузка разрешена, файл kubachi-fps.json появится в загрузках.':'Поиграй несколько секунд для замера.';
      return;
    }
    if(screen==='settings'&&['fullscreen','audio','subtitles','quality','render-auto','render-eco','render-balanced','render-fast','render-max','meter'].includes(go)){
      Promise.resolve(apply(go)).then(options);
      return;
    }
    if(screen==='map'&&/^mark\d+$/.test(go)){
      chart.select(Number(go.slice(4)));
      if(!direct)hide();return;
    }
    leave(go);
  };
  return {open,back,dispose(){recent=null;directory?.dispose();clearInterval(poll)}};
};
