// In-car tuner. Personal tracks never leave this WebView.
// FM uses permanent clip numbers. Draw only one item ahead so that leaving
// during an introduction doesn't consume unseen reports. Never send history.
window.KubachiBroadcast=function(profile){
  const key='kubachi.fm.v1.'+(profile||'local');
  const ranges={story:[1,100,18],intro:[101,116,5],outro:[117,124,3]};
  let mode='air',memory={};
  try{
    memory=JSON.parse(localStorage.getItem(key))||{};
    if(['air','music','news'].includes(memory.mode))mode=memory.mode;
  }catch{}
  const decks={};
  for(const [type,[lo,hi,gap]] of Object.entries(ranges)){
    const valid=list=>Array.isArray(list)?[...new Set(list.filter(i=>Number.isInteger(i)&&i>=lo&&i<=hi))]:[];
    decks[type]={seen:valid(memory[type]?.seen),recent:valid(memory[type]?.recent).slice(-gap)};
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify({mode,...decks}))}catch{}
  }
  function remember(id){
    const type=id<101?'story':id<117?'intro':'outro';
    const deck=decks[type],[lo,hi,gap]=ranges[type];
    if(deck.recent.at(-1)===id)return;
    if(deck.seen.length===hi-lo+1)deck.seen=[];
    if(!deck.seen.includes(id))deck.seen.push(id);
    deck.recent=deck.recent.filter(n=>n!==id).concat(id).slice(-gap);
    save();
  }
  function draw(type){
    const {seen,recent}=decks[type],[lo,hi]=ranges[type];
    const candidates=[];
    for(let id=lo;id<=hi;id++)if(seen.length===hi-lo+1||!seen.includes(id))candidates.push(id);
    const fresh=candidates.filter(i=>!recent.includes(i));
    let options=fresh.length?fresh:candidates;
    // Prefer a different subject from either of the two previous stories.
    // If the end of the deck has only one topic, uniqueness takes priority.
    if(type==='story'){
      const topic=id=>window.KubachiBulletins[id-1][2];
      const last=recent.slice(-2).map(topic);
      const diverse=options.filter(i=>!last.includes(topic(i)));
      const different=options.filter(i=>topic(i)!==last.at(-1));
      if(diverse.length||different.length)options=diverse.length?diverse:different;
    }
    return options[Math.floor(Math.random()*options.length)];
  }
  return {draw,remember,get mode(){return mode},set mode(v){mode=v;save()}};
};

// Written bulletin in the dashboard. Audio playback and the passenger clock
// stay on the same station when a new story concludes.
function villageBulletin(report){
  const column={
    'Холодное чуду':'На базаре новый холодильник. Продавцы уверяют, что самое главное он хранит исправно. Выручку.',
    'До первого гостя':'В Мархарае заработал холодильник. Гасан ищет добровольцев для доставки кухни. В селе внезапно у всех дела.',
    'Концерт с перерывом':'У школы вновь зажглись огни. Самую громкую песню сегодня спели до включения колонок.',
    'Сеанс у школы':'На школьном экране показали, кто прячется под маской пальтара. На встречу со зрителями ждут завхоза.',
    'Две Приоры':'На стоянке отеля ключи теперь выдают по цвету брелока. Водители просят красить и машины.',
    'Один хозяин':'Автошкола вернула обе машины. Мурад записался на занятие по чтению мелкого шрифта.',
    'Два мастера':'В мастерской впервые поставили два клейма на один браслет. Следующий заказ уже у ученицы.',
    'Открытый урок':'Мастер уступил место у верстака. В первый ряд уже записались все, кроме него самого.',
    'Хозяйка нашлась':'В кладовой Патимат обнаружен первый чекан. Главный свидетель потребовал вознаграждение яблоками.',
    'Модель за яблоки':'Натурщик на уроке чеканки съел весь гонорар. Просят не приводить его на рисование натюрморта.',
    'Витрина на перевале':'У старой горной дороги новая остановка. Туристы проезжают перевал, а потом возвращаются посмотреть на узор.',
    'Узор закончен':'В Кубачах закончили узор с перевала. Мастер просит отдельно поблагодарить водителей.',
    'Копия для своих':'Школа получила первый фильм Камиля. Режиссёр попросил поставить табуретку в титры.',
    'Кино под звёздами':'У школы закончился кинопоказ. На вторую серию уже продают семечки.',
    'Башня снята с торгов':'Акайла-кала остаётся в селе. Торги отменены, подъём за красивым видом по-прежнему бесплатный.',
    'Аншлаг у базара':'Школьный театр собрал полный базар. В первом ряду на двух стульях поместились семь зрителей.',
    'Второй первый рейс':'У Мархарая заметили Газель. Просим водителей не сигналить, там свидание, которого ждали сорок лет.',
    'Обратный адрес':'Письмо дошло через сорок лет. Обратный путь отправителю предложили пройти лично.',
    'Летающий диван':'В Кубачи открылась воздушная линия «Двор — балкон». Первый пассажир — диван Гасана.',
    'Вошёл с разворота':'По узкой лестнице прошёл диван. По просьбе Гасана в сводке указываем, что заняло это пять минут.',
    'Праздник на высоте':'У Саиды накрыли стол. Верхний ярус торта первым увидели соседи со второго этажа.',
    'Кусочек счастья':'В нижнем дворе торт разделили по-братски. Дети уже интересуются, где можно взять добавку.',
    'Торт пониже':'В кондитерских объявлен новый фасон торта. Готовить его советуют на спуске.',
    'Четыре из четырёх':'Четыре пропавшие овцы вернулись к хозяину. Яблони Зайнаб объявили день отдыха.',
    'Овечья знаменитость':'Фото овцы облетело Кубачи. Первые три поклонника уже объявили себя её хозяевами.',
    'На чай с чуду':'Ниву вытащили. На повороте снова сухо, у Шамиля на кухне очередь за омлетом.',
    'Яичная биржа':'На базаре разобрали яйца из спасённой Нивы. За рассказ с подробностями доплачивали отдельно.',
    'Ключ нашёлся':'Прекращаем поиски ключа на десять. Всем постам можно расходиться. Ахмед наконец проверил карманы.',
    'Салют над Кубачи':'Над школой отгремел салют. Утром пальтар обещал показать медленно, как повторить его движения.',
    'Всё село в такт':'На празднике у школы повторили все шесть движений пальтара. Теперь он сам просит урок танцев.'
  };
  return report.key==='derby'?'С поля у школы. '+report.title+'. Пока вратари идут за мячом, дворы договариваются о реванше.':column[report.title]||report.text;
}
window.KubachiRadio=function(engine,isMuted,unmute,roomNow=Date.now,changed=()=>{},profile,dispatch=()=>null){
  const tracks=[
    ['glaza','Чёрные глаза','Айдамир Мугу'],
    ['osen','Осень','Гусейн Манапов'],
    ['vkus','Горький вкус','Султан Лагучев'],
    ['druzey','Друзей и денег','Тимур Темиров'],
    ['makhachkala','Махачкала','Гусейн Манапов'],
    ['dargin2','Древний Даргинский танец','Часть 2'],
    ['nezhnost','Нежность','HOLLYFLAME'],
    ['postoy','Осень, постой','Гусейн Манапов'],
    ['dym','В сигаретном дыму','Ислам Идигов'],
    ['sax','Саксофон','Гусейн Манапов'],
    ['nebo','Небо над землёй','Тимур Темиров'],
    ['disco','На дискотеку!','Султан-Ураган, Мурат Тхагалегов'],
    ['gory','Там ревели горы','Miyagi & Andy Panda'],
    ['lezginka','Лезгинка','Kavkaz'],
    ['cvetok','Горный цветок','Кристина'],
    ['malboro','Мальборо','SAYAN'],
    ['milashka','Милашка','Эльдар Далгатов'],
    ['noch','Нас укроет ночь','MACAN, Kiliana'],
    ['dila','Дила Дарганти, Дила','Патимат Кагирова'],
    ['brodyaga','Бродяга','Эльбрус Джанмирзоев, Alexandros Tsopozidis'],
    ['akushinka','Акушинка','Патимат Кагирова'],
    ['maymun','Маймун','Патимат Кагирова']
  ].map(([key,name,artist])=>({key,name,artist,url:'audio/road/'+key+'.mp3'}));
  const musicCount=tracks.length;
  const broadcast=window.KubachiBroadcast(profile);
  for(const [i,[name]] of window.KubachiBulletins.entries()){
    const id=i+1;
    tracks.push({key:'fm'+id,id,name,artist:'Шуточные новости',url:'audio/fm/'+id+'.mp3'});
  }
  const built=tracks.length;
  const airIndex=id=>musicCount+id-1;
  const byKey=new Map(tracks.map((t,i)=>[t.key,i]));
  let remaining=0,first=true,backTo=0;
  let index=0,playing=false,inCar=false,stream,wire,blob='',message='',page='main',generation=0;
  let saved=0,pending=false;
  let shared=false,remote='',signal=null,quiet=false,blocked=false,ended=false,localIndex=0,loaded=-1;
  let warming=false,warmed=false,retryAt=0,lastSeek=-Infinity,fadeIn=false;
  const stationMode=()=>remote?signal?.mode:broadcast.mode;
  try{index=Math.min(musicCount-1,Math.max(0,Number(localStorage.kubachiStation)|0))}catch{}
  backTo=index;
  // The garage owns one car of each model. Borrowed vehicles have a
  // session-only identity. A passenger never writes the driver's station.
  const cabins=new Map(),garageKey='kubachi.cabin.v1.'+(profile||'local')+'.';
  let cabin='',off=false,resumeAt=0,lastWrite=0;
  const personal=()=>cabin.startsWith('own:');
  function rememberCabin(){
    if(!cabin||remote)return;
    const seconds=resumeAt||(loaded===index?stream?.currentTime:0)||0;
    const slot={mode:broadcast.mode,id:tracks[index].key,back:tracks[backTo]?.key,
      seconds,remaining,off};
    if(personal()){
      // Only built-in ids can be restored across sessions.
      try{localStorage.setItem(garageKey+cabin,JSON.stringify(slot))}catch{}
      lastWrite=roomNow();
    }
    if(!slot.id)slot.file=tracks[index];
    if(!slot.back)slot.nextFile=tracks[backTo];
    cabins.delete(cabin);cabins.set(cabin,slot);
    if(cabins.size>48)cabins.delete(cabins.keys().next().value);
  }
  function enterCabin(){
    let slot=cabins.get(cabin);
    if(!slot&&personal())try{slot=JSON.parse(localStorage.getItem(garageKey+cabin))}catch{}
    const prior=byKey.get(slot?.id)??tracks.indexOf(slot?.file);
    const next=byKey.get(slot?.back)??tracks.indexOf(slot?.nextFile);
    off=slot?.off===true;
    first=false;blocked=false;message='';page='main';loaded=-1;
    if(prior>=0&&['news','music','air'].includes(slot.mode)){
      index=prior;backTo=next>=0&&!tracks[next].id?next:0;
      remaining=Math.min(3,Math.max(0,slot.remaining|0));
      broadcast.mode=slot.mode;
      resumeAt=Number.isFinite(slot.seconds)?Math.max(0,slot.seconds):0;
    }else{
      const mode=['music','news','air'][Math.floor(Math.random()*3)];
      broadcast.mode=mode;backTo=Math.floor(Math.random()*musicCount);
      remaining=mode==='music'?0:2;
      index=mode==='music'?backTo:airIndex(broadcast.draw(mode==='news'?'story':'intro'));
      resumeAt=0;
    }
    rememberCabin();refresh();
  }
  function seekCabin(){
    if(remote||!resumeAt||loaded!==index||stream.readyState<1)return;
    const at=resumeAt;resumeAt=0;
    stream.currentTime=at<stream.duration?at:0;
  }
  window.addEventListener?.('pagehide',rememberCabin);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&cabin){rememberCabin();if(playing)pause()}});
  const pane=document.createElement('section');
  pane.hidden=true;pane.id='car-radio';pane.setAttribute('aria-label','Радио Кубачи');
  const paths={
    prev:'M6 5v14 M19 5 9 12l10 7Z',next:'M18 5v14 M5 5l10 7-10 7Z',
    pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8z',
    mix:'M4 7h6m5 0h5M4 17h10m5 0h1M10 4v6m6 4v6',
    library:'M9 18V5l11-2v13M9 8l11-2M9 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 16a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
    close:'M6 6l12 12M18 6 6 18',up:'M16 5l-8 7 8 7'
  };
  function ico(k){
    return '<svg viewBox="0 0 24 24" width="21" height="21" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(k==='pause'?3.5:2)+'" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
  }
  const btn=(id,title,k=id)=>'<button type="button" data-fm="'+id+'" aria-label="'+title+'">'+ico(k)+'</button>';
  pane.innerHTML='<div class="fm-info">'+btn('up','Назад')+'<div aria-live="polite"><strong></strong><small></small></div>'+btn('close','Закрыть радио')+'</div>'+
    '<details class="fm-local" hidden><summary></summary><p></p></details>'+
    '<div class="fm-modes" role="group" aria-label="Режим радио">'+
    '<button data-fm="air">Эфир</button><button data-fm="news">Новости</button><button data-fm="music">Музыка</button></div>'+
    '<div class="fm-row">'+btn('library','Плейлист')+btn('back','Предыдущая песня','prev')+btn('toggle','Слушать','play')+
    btn('next','Следующая песня')+btn('mix','Громкость')+'</div>'+
    '<div class="fm-mix" hidden>'+[['radio','Радио'],['motor','Мотор'],['street','Улица']].map(([k,t])=>
      '<label>'+t+'<input type="range" data-volume="'+k+'" min="0" max="100" value="'+Math.round(engine.volume(k)*100)+'"><output></output></label>').join('')+'</div>'+
    '<div class="fm-list" hidden><div class="fm-songs"></div><div class="fm-files"><button data-fm="add">＋ Свои песни</button><button data-fm="clear">Очистить</button></div></div>'+
    '<input hidden multiple type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav">';
  document.getElementById('game').append(pane);
  const find=q=>pane.querySelector(q),toggle=find('[data-fm=toggle]'),file=find('[type=file]');
  function refresh(){
    const open=!pane.hidden;
    const b=document.querySelector('#play [data-go=radio]');
    if(b){b.setAttribute('aria-expanded',String(open));b.classList.toggle('tuned',playing&&!isMuted())}
    if(!open)return;
    const song=tracks[index],main=page==='main',list=page==='library';
    const local=dispatch(),story=find('.fm-local');
    if(story){
      story.hidden=!main||!local||!!remote||stationMode()==='music';
      if(local&&!story.hidden&&story.dataset.ref!==local.id){
        story.dataset.ref=local.id;
        story.querySelector('summary').textContent='Коротко · '+local.title;
        story.querySelector('p').textContent=villageBulletin(local);
      }
    }
    if(pane.dataset.page!==page)pane.scrollTop=0;
    pane.dataset.page=page;pane.toggleAttribute('data-listener',!!remote);
    find('.fm-modes').hidden=!main||!!remote;
    for(const k of ['air','news','music'])find('[data-fm='+k+']').setAttribute('aria-pressed',String(broadcast.mode===k));
    const opening=!remote&&first&&broadcast.mode!=='music';
    find('[data-fm=next]').setAttribute('aria-label',broadcast.mode==='news'?'Следующая новость':'Следующая песня');
    find('[data-fm=back]').setAttribute('aria-label',song.id?'Повторить заметку':'Предыдущая песня');
    find('.fm-row').hidden=!main;find('.fm-mix').hidden=page!=='mix';
    find('.fm-list').hidden=!list;find('[data-fm=up]').hidden=main;
    find('strong').textContent=main?song.name:list?'Плейлист':'Громкость';
    find('small').textContent=message||(isMuted()?'Звук выключен':main?(playing?'В эфире':'Кубачи FM')+' · '+song.artist:
      list?'Свои песни на устройстве':'Кубачи FM · '+song.name);
    if(shared&&main&&!isMuted()&&!message)
      find('small').textContent=!song.key?'Этот файл слышишь только ты':playing?'Общий эфир · '+song.artist:'Общий эфир на паузе';
    if(opening&&main&&!message){
      find('strong').textContent=broadcast.mode==='news'?'Вести с гор':'Кубачи FM';
      find('small').textContent=broadcast.mode==='news'?'100 шуточных новостей':'Песни и шуточные новости';
    }
    toggle.setAttribute('aria-label',playing&&!isMuted()?'Пауза':'Слушать');
    toggle.innerHTML=ico(playing&&!isMuted()?'pause':'play');
    for(const k of ['library','back','next'])find('[data-fm='+k+']').hidden=!!remote;
    toggle.disabled=false;
    if(remote&&main){
      find('strong').textContent=signal?song.name:'Радио водителя';
      const station={air:'Эфир',music:'Музыка',news:'Новости'}[stationMode()]||(song.id?'Новости':'Кубачи FM');
      find('small').textContent=message||(isMuted()?'Звук выключен':!signal?'Ждём радио водителя':
        !signal.on?'Водитель поставил на паузу':quiet?'Без звука у тебя':station+' · Вместе с водителем');
      toggle.disabled=!signal?.on;
      const action=toggle.disabled?'Ждём эфира':playing?'Заглушить у себя':'Слушать вместе';
      toggle.setAttribute('aria-label',action);
      toggle.append(action);
    }
    if(!list)return;
    find('[data-fm=clear]').hidden=tracks.length===built;
    const menu=find('.fm-songs');
    if(!message&&!isMuted())find('small').textContent='Листай вниз ↓';
    menu.replaceChildren(...tracks.map((t,i)=>{
      if(t.id)return null;
      const button=document.createElement('button');
      button.dataset.fm='song';button.dataset.index=i;
      button.setAttribute('aria-current',String(index===i));
      button.textContent=t.name;return button;
    }).filter(Boolean));
  }
  const close=()=>{if(!pane.hidden){pane.hidden=true;refresh()}};
  function url(){
    if(blob){URL.revokeObjectURL(blob);blob=''}
    const song=tracks[index];
    return song.url||(blob=URL.createObjectURL(song.file));
  }
  // Driver sends only a time sample for a known built-in track. The actual
  // recording always plays from this device, no audio or user filenames in poses.
  function snapshot(at){
    if(remote||!inCar||!stream||!tracks[index]?.key||loaded!==index||stream.error)return;
    return {id:tracks[index].key,mode:broadcast.mode,ms:Math.max(0,Math.round(stream.currentTime*1000)),
      on:!!(playing&&!stream.paused&&!stream.seeking&&stream.readyState>=3),at:Math.round(at)};
  }
  function notice(){
    if(!remote&&inCar)changed();
  }
  function pause(){
    generation++;playing=false;
    if(stream){stream.pause();stream.playbackRate=1}
    refresh();notice();
  }
  function fail(error){
    if(!playing)return;
    blocked=true;
    const gesture=error?.name==='NotAllowedError';
    retryAt=remote&&!gesture?roomNow()+2000:0;
    message=gesture?'Нажми, чтобы слушать':remote?'Восстанавливаем эфир…':'Нет связи · нажми ▶ ещё раз';pause();
  }
  function connect(ac){
    if(!stream){
      stream=new Audio();stream.preload='none';stream.playsInline=true;
      stream.onended=()=>{
        if(!playing||!inCar)return;
        if(!remote)advance();
        else{ended=true;pause()}
      };
      stream.onerror=()=>{if(stream.error)fail()};
      stream.onwaiting=notice;
      stream.onplaying=()=>{
        if(!playing||loaded!==index||stream.paused)return;
        warmed=true;
        if(tracks[index].id)broadcast.remember(tracks[index].id);
        if(remote){
          // A seek fires playing again. Chasing every 65 ms of decoder
          // latency here can prevent the first audible frame indefinitely.
          align(false);
          if(fadeIn){
            fadeIn=false;
            wire.gain.setTargetAtTime(1,ac.currentTime,.018);
          }
        }else notice();
      };
      stream.onloadedmetadata=()=>{if(remote)align(true);else seekCabin()};
      stream.ontimeupdate=()=>{if(playing&&personal()&&roomNow()-lastWrite>5000)rememberCabin()};
      stream.onseeked=notice;
      try{
        wire=ac.createGain();
        ac.createMediaElementSource(stream).connect(wire);
        wire.connect(engine.radioBus());
      }catch{stream=null;return false}
    }
    return true;
  }
  // The driver signal is private until the server confirms the seat. A
  // WebView can require a tap on this exact element before a later play().
  // Prime it with 10 ms of silence during boarding, never with a user file.
  function prepare(){
    if(isMuted()||document.hidden||warmed||warming||playing||loaded>=0)return;
    const ac=engine.context();
    if(!ac||!connect(ac))return;
    warming=true;
    wire.gain.value=0;
    stream.src='data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
    stream.play().then(()=>{warmed=true;if(loaded<0)stream.pause()}).catch(()=>{}).finally(()=>{warming=false});
  }
  function start(change){
    if(!inCar||remote&&(!signal?.on||quiet||isMuted()||blocked||document.hidden))return;
    if(isMuted()||document.hidden)return;
    blocked=false;
    const ac=engine.context();
    if(!ac||!connect(ac)){blocked=true;message='Радио недоступно';refresh();return}
    message='';playing=true;retryAt=0;lastSeek=-Infinity;fadeIn=!!remote;
    const reload=change||loaded!==index||stream.error||!stream.src;
    if(reload){
      loaded=index;stream.src=url();
      stream.playbackRate=1;
    }
    const token=++generation;
    wire.gain.cancelScheduledValues(ac.currentTime);
    if(remote){
      wire.gain.value=0;
      align(true);
    }else {wire.gain.value=1;seekCabin()}
    stream.play().catch(error=>{
      if(token!==generation||!playing)return;
      fail(error);
    });
    refresh();notice();
  }
  // A bulletin is assembled as it airs. Only the driver advances the show.
  // Keep personal music outside the fixed FM section of the track table.
  function select(i){
    first=false;off=false;resumeAt=0;index=i;page='main';start(true);rememberCabin();
  }
  function choose(i){
    if(remote||!tracks[i]||tracks[i].id)return;
    backTo=i;
    if(i<musicCount)try{localStorage.kubachiStation=i}catch{}
    select(i);
  }
  function shiftSong(i,offset){
    const count=tracks.length-built+musicCount;
    const position=i>=built?i-built+musicCount:i;
    const next=(position+offset+count)%count;
    return next<musicCount?next:next-musicCount+built;
  }
  function report(type){
    select(airIndex(broadcast.draw(type)));
  }
  function begin(){
    remaining=broadcast.mode==='news'?3:2;
    report('intro');
  }
  function advance(){
    const id=tracks[index].id;
    if(!id){
      backTo=shiftSong(index,1);
      return broadcast.mode==='air'&&index<musicCount?begin():choose(backTo);
    }
    if(remaining>0){remaining--;return report('story')}
    if(broadcast.mode==='news')return begin();
    if(id<117)return report('outro');
    choose(backTo);
  }
  function tune(mode){
    if(broadcast.mode===mode&&!first){
      if(!playing||isMuted())start(false);
      return;
    }
    broadcast.mode=mode;
    if(mode==='music'){
      if(tracks[index].id||first)choose(backTo);
      else if(!playing||isMuted())start(false);
      else refresh();
    }else begin();
  }
  function position(){
    const elapsed=signal.on?Math.max(0,roomNow()-signal.at):0;
    return (signal.ms+elapsed)/1000;
  }
  function align(join){
    if(!signal||!stream||loaded!==index||stream.readyState<1||stream.seeking)return;
    const target=Math.max(0,Math.min(position(),stream.duration-.025));
    if(!Number.isFinite(target))return;
    const drift=target-stream.currentTime;
    // Seek once on boarding or after an interruption. Small clock errors
    // are inaudibly absorbed by pitch-preserving playback rate correction.
    const tolerance=(join||!signal.on) ? .065 : .15;
    if(Math.abs(drift)>tolerance&&(join||roomNow()-lastSeek>=1000)){
      stream.playbackRate=1;stream.currentTime=target;lastSeek=roomNow();
    }else{
      const rate=Math.abs(drift)<.048||!signal.on?1:1+Math.sign(drift)*(Math.abs(drift)>.13?.034:.018);
      if(Math.abs(stream.playbackRate-rate)>.001)stream.playbackRate=rate;
    }
  }
  function follow(driver){
    const next=driver?.pid===remote&&driver.car>=0&&!driver.inside&&!driver.ride&&
      roomNow()-driver.at<4500&&roomNow()-driver.fm?.at<4500?driver.fm:null;
    const ix=next?(byKey.get(next.id)??-1):-1;
    const previous=signal;
    const fresh=previous!==next;
    signal=ix<0?null:next;
    if(!signal){
      if(playing)pause();
      if(previous){message='';refresh()}
      return;
    }
    const change=index!==ix||!previous;
    const flip=change||previous.on!==signal.on;
    if(change){index=ix;message='';blocked=false}
    if(!change&&previous.mode!==signal.mode)refresh();
    if(flip||signal.ms+700<previous.ms)ended=false;
    const listen=signal.on&&!quiet&&!isMuted()&&!ended&&!document.hidden;
    if(!listen){
      if(playing)pause();
      if(flip)refresh();
      if(fresh&&!signal.on)align(true);
      return;
    }
    if(blocked&&retryAt&&roomNow()>=retryAt)blocked=false;
    if(!blocked&&(change||!playing||stream.paused&&!stream.ended))start(change);
    else if(fresh&&playing)align(false);
  }
  function passengerToggle(){
    if(isMuted())unmute();
    if(playing){quiet=true;pause();return}
    quiet=blocked=ended=false;message='';
    if(signal?.on)start(false);
    else refresh();
  }
  function library(data){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('KubachiFM',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('music');
      request.onerror=request.onblocked=reject;
      request.onsuccess=()=>{
        const db=request.result;
        const tx=db.transaction('music',data?'readwrite':'readonly'),store=tx.objectStore('music');
        const op=data?store.put(data,'tracks'):store.get('tracks');
        tx.oncomplete=()=>{db.close();resolve(op.result||[])};
        tx.onabort=tx.onerror=()=>{db.close();reject()};
      };
    });
  }
  function append(list){
    if(!list.length)return;
    for(const f of list)tracks.push({name:f.name.replace(/\.[a-z\d]+$/i,''),file:f,artist:'Мои песни'});
    refresh();
  }
  async function save(){
    try{await library(tracks.slice(built).map(t=>t.file))}
    catch{message='Хранилище недоступно · до выхода';refresh()}
  }
  function readList(){
    if(saved)return;
    saved=1;pending=true;find('[data-fm=add]').disabled=true;
    library().then(append).catch(()=>{}).finally(()=>{pending=false;find('[data-fm=add]').disabled=false});
  }
  file.onchange=()=>{
    if(remote||!inCar){file.value='';return}
    const files=Array.from(file.files||[]).filter(f=>f.size&&f.size<=64*1024*1024);
    file.value='';
    if(!files.length){message='Выбери аудио до 64 МБ';refresh();return}
    if(broadcast.mode==='news')broadcast.mode='music';
    const slot=tracks.length;append(files);choose(slot);save();
  };
  // A second finger on the radio need not generate a compatibility click
  // while the first is holding a pedal. Do not steal the pedal capture.
  const presses=new Map();
  let primary;
  pane.onpointerdown=e=>{
    const b=e.target.closest('[data-fm]');
    if(!b||b.disabled||e.button!==0)return;
    if(e.isPrimary){primary=b;return}
    pane.setPointerCapture(e.pointerId);presses.set(e.pointerId,b);
  };
  pane.onpointercancel=pane.onlostpointercapture=e=>presses.delete(e.pointerId);
  pane.onpointerup=e=>{
    const b=presses.get(e.pointerId);presses.delete(e.pointerId);
    if(b&&!pane.hidden&&document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-fm]')===b)actionFor(b);
  };
  pane.onclick=e=>{
    const b=e.target.closest('[data-fm]');
    if(b&&(!e.detail||b===primary))actionFor(b);
    primary=null;
  };
  function actionFor(b){
    const action=b.dataset.fm;message='';
    if(action==='close')return close();
    if(remote&&action==='toggle')return passengerToggle();
    if(remote&&action!=='mix'&&action!=='up')return;
    if(['news','air','music','song','toggle','back','next'].includes(action)){
      if(isMuted())unmute();
      off=false;
    }
    if(['news','air','music'].includes(action)){tune(action);rememberCabin();return}
    if(action==='toggle'){
      if(first&&broadcast.mode!=='music')return begin();
      first=false;
      off=playing;
      if(off)pause();else start(false);
      rememberCabin();return;
    }
    if(action==='next'||action==='back'){
      if(first&&broadcast.mode==='news')return begin();
      if(tracks[index].id&&action==='back')return start(true);
      if(broadcast.mode==='news'){
        remaining=2;return report('story');
      }
      choose(tracks[index].id?backTo:shiftSong(index,action==='next'?1:-1));return;
    }
    if(action==='song'){
      if(broadcast.mode==='news')broadcast.mode='music';
      return choose(Number(b.dataset.index));
    }
    if(action==='add')return file.click();
    if(action==='clear'){
      if(pending)return;
      if(b.textContent!=='Удалить свои?'){b.textContent='Удалить свои?';return}
      if(backTo>=built)backTo=0;
      if(index>=built){
        pause();index=0;stream?.removeAttribute('src');stream?.load();url();
      }
      tracks.length=built;save();
    }else page=action==='up'?'main':action;
    if(page==='library')readList();
    find('[data-fm=clear]').textContent='Очистить';
    refresh();
  };
  for(const slider of pane.querySelectorAll('[data-volume]')){
    slider.oninput=()=>{
      engine.volume(slider.dataset.volume,slider.valueAsNumber/100);
      slider.nextElementSibling.value=slider.value;
    };
    slider.nextElementSibling.value=slider.value;
  }
  document.addEventListener('pointerdown',e=>{
    if(!pane.hidden&&!e.target.closest('#car-radio,[data-go=radio],[data-hold]'))close();
  },true);
  // A restored ride or a WebView returning from the background may not
  // have had a boarding gesture. Retry on the next tap without changing
  // a passenger's mute choice or double-handling the listen button.
  for(const event of ['touchend','click','keydown'])document.addEventListener(event,e=>{
    if(quiet||isMuted()||document.hidden||e.target.closest?.('[data-fm=toggle]'))return;
    if(!remote){
      if(cabin&&!off&&blocked)start(false);
      return;
    }
    if(blocked&&signal?.on){blocked=false;start(false)}
    else if(!signal?.on)prepare();
  },{capture:true,passive:true});
  function sync(car,available,ride='',driver=null,passenger=false,vehicle=''){
    if(!available)close();
    const peer=car&&ride?ride:'';
    const nextCabin=car&&!peer?vehicle:'';
    if(cabin&&cabin!==nextCabin){
      rememberCabin();cabin='';off=false;resumeAt=0;blocked=false;
      if(playing)pause();
    }
    if(peer!==remote){
      pause();
      if(!remote)localIndex=index;
      remote=peer;signal=null;message='';page='main';
      quiet=ended=blocked=false;retryAt=0;
      if(!remote){index=localIndex;loaded=-1}
      refresh();
    }
    if(inCar!==car){inCar=car;if(!car)pause()}
    if(shared!==passenger){shared=passenger;refresh()}
    if(nextCabin!==cabin){cabin=nextCabin;enterCabin()}
    if(remote)follow(driver);
    else if(isMuted()||document.hidden){if(playing)pause()}
    else if(cabin&&!off&&!playing&&!blocked)start(false);
    if(car){
      const b=document.querySelector('#play [data-go=radio]');
      if(b&&!b.hasAttribute('aria-expanded'))refresh();
    }
  }
  function debug(){
    return {index,currentTime:stream?.currentTime||0,paused:!stream||stream.paused,remote,
      mode:stationMode(),drift:signal&&stream?position()-stream.currentTime:null,playing,blocked,track:tracks[index]?.key};
  }
  return {sync,close,snapshot,debug,hasSong:key=>byKey.get(key)<musicCount,board(pid){sync(true,false,pid);prepare()},
    nextSong(){if(inCar&&!remote)choose(shiftSong(index,1))},get bulletin(){return !!tracks[index]?.id&&playing},get audible(){return playing&&stream&&!stream.paused&&stream.readyState>=2&&engine.volume('radio')>0},get visible(){return !pane.hidden},toggle(){
    if(!inCar)return;
    if(!pane.hidden)return close();
    page='main';pane.hidden=false;if(!blocked)message='';refresh();
  }};
};
