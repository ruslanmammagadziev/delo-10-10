// In-car tuner. Personal tracks never leave this WebView.
window.KubachiRadio=function(engine,isMuted,unmute){
  const tracks=[
    ['glaza','Чёрные глаза','Айдамир Мугу'],
    ['ridge','Над перевалом','Кубачи · Инструментал'],
    ['vkus','Горький вкус','Султан Лагучев'],
    ['valley','Утро в долине','Кубачи · Инструментал'],
    ['night','Ночной серпантин','Кубачи · Инструментал']
  ].map(([key,name,artist])=>({name,artist,url:'audio/road/'+key+'.mp3'}));
  tracks.push({name:'Свадьба в Кубачи',artist:'С площади',url:'audio/wedding.af6f4bc4.mp3'});
  const built=tracks.length;
  let index=0,playing=false,inCar=false,stream,wire,blob='',message='',page='main',generation=0;
  let saved=0,pending=false;
  try{index=Math.min(built-1,Math.max(0,Number(localStorage.kubachiStation)|0))}catch{}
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
    '<div class="fm-row">'+btn('library','Плейлист')+btn('back','Предыдущая песня','prev')+btn('toggle','Слушать','play')+
    btn('next','Следующая песня')+btn('mix','Громкость')+'</div>'+
    '<div class="fm-mix" hidden>'+[['motor','Мотор'],['street','Улица'],['radio','Музыка']].map(([k,t])=>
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
    pane.dataset.page=page;
    find('.fm-row').hidden=!main;find('.fm-mix').hidden=page!=='mix';
    find('.fm-list').hidden=!list;find('[data-fm=up]').hidden=main;
    find('strong').textContent=main?song.name:list?'Плейлист':'Громкость';
    find('small').textContent=message||(isMuted()?'Звук выключен':main?(playing?'В эфире':'Кубачи FM')+' · '+song.artist:
      list?'Свои песни на устройстве':'Кубачи FM · '+song.name);
    toggle.setAttribute('aria-label',playing&&!isMuted()?'Пауза':'Слушать');
    toggle.innerHTML=ico(playing&&!isMuted()?'pause':'play');
    if(!list)return;
    find('[data-fm=clear]').hidden=tracks.length===built;
    const menu=find('.fm-songs');
    menu.replaceChildren(...tracks.map((t,i)=>{
      const button=document.createElement('button');
      button.dataset.fm='song';button.dataset.index=i;
      button.setAttribute('aria-current',String(index===i));
      button.textContent=t.name;return button;
    }));
  }
  const close=()=>{if(!pane.hidden){pane.hidden=true;refresh()}};
  function url(){
    if(blob){URL.revokeObjectURL(blob);blob=''}
    const song=tracks[index];
    return song.url||(blob=URL.createObjectURL(song.file));
  }
  function pause(){generation++;playing=false;stream?.pause();refresh()}
  function fail(){
    if(!playing)return;
    message='Не играет · выбери другую песню';pause();
  }
  function start(change){
    if(!inCar)return;
    if(isMuted())unmute();
    const ac=engine.context();
    if(!ac){message='Звук недоступен';refresh();return}
    if(!stream){
      stream=new Audio();stream.preload='none';
      stream.onended=()=>{if(playing&&inCar)choose(index+1)};
      stream.onerror=fail;
      try{wire=ac.createMediaElementSource(stream);wire.connect(engine.radioBus())}
      catch{message='Радио недоступно';stream=null;refresh();return}
    }
    message='';playing=true;
    if(change||!stream.src)stream.src=url();
    const token=++generation;
    stream.play().catch(()=>{if(token===generation&&playing){message='Нажми, чтобы слушать';pause()}});
    refresh();
  }
  function choose(i){
    index=(i+tracks.length)%tracks.length;page='main';
    if(index<built)try{localStorage.kubachiStation=index}catch{}
    start(true);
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
    const files=Array.from(file.files||[]).filter(f=>f.size&&f.size<=64*1024*1024);
    file.value='';
    if(!files.length){message='Выбери аудио до 64 МБ';refresh();return}
    const first=tracks.length;append(files);choose(first);save();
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
    if(action==='toggle')return playing&&!isMuted()?pause():start(false);
    if(action==='next'||action==='back')return choose(index+(action==='next'?1:-1));
    if(action==='song')return choose(Number(b.dataset.index));
    if(action==='add')return file.click();
    if(action==='clear'){
      if(pending)return;
      if(b.textContent!=='Удалить свои?'){b.textContent='Удалить свои?';return}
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
  function sync(car,available){
    if(!available)close();
    if(inCar!==car){inCar=car;if(!car)pause()}
    if(isMuted()&&playing)pause();
    if(car){
      const b=document.querySelector('#play [data-go=radio]');
      if(b&&!b.hasAttribute('aria-expanded'))refresh();
    }
  }
  return {sync,close,get audible(){return playing&&stream&&!stream.paused&&stream.readyState>=2&&engine.volume('radio')>0},get visible(){return !pane.hidden},toggle(){
    if(!inCar)return;
    if(!pane.hidden)return close();
    page='main';pane.hidden=false;message='';refresh();
  }};
};