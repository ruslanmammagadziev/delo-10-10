window.KubachiMyTracks=function({world,p,spots,names,cloud,trip,b,html,sheet,panel,toast,el,tg,play,back,attach}){
  const graph=window.RoadBuilder,rules=window.RaceSpec;
  const $=id=>document.getElementById(id);
  const len=m=>m>=1000?(m/1000).toFixed(2).replace('.',',')+' км':Math.round(m)+' м';
  const placeNames={0:'Базар',1:'Мархарай',2:'Башня',4:'Школа',5:'Отель',6:'Комбинат',7:'Верхняя мечеть',10:'Родник',11:'Мастерская',12:'Лавка'};
  const markers=[5,0,7,10,6,2,4,1,11,12].map(i=>({pt:graph.snap(...spots[i]),label:placeNames[i]||names[i]}));
  const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
  const store='kubachi.my-routes.local.1';
  const mark='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="18" r="2.6"/><path d="M8 18h9a3 3 0 0 0 0-6H8a3 3 0 1 1 0-6h5m2 3V2l6 2.6L15 7"/></svg>';
  const button=()=>b('rtList',mark+'<span>Мои трассы</span><small>Создать на карте　›</small>','rt-entry');
  const nearest=pt=>{
    const nearby=markers.map(({label,pt:[x,z]})=>[label,Math.hypot(pt[0]-x,pt[1]-z)]).sort((a,b)=>a[1]-b[1])[0];
    return nearby[1]<100?nearby[0]:pt[1]<-560?'Северный склон':pt[1]>360?'Южный склон':pt[0]<-820?'Западный склон':pt[0]>240?'Восточный склон':'Центр';
  };
  const summary=anchors=>nearest(anchors[0])+' → '+nearest(anchors.at(-1));
  const count=n=>n+(n<=4?' точки':' точек');
  const kind=(i,n)=>!i?'Старт':i===n-1?'Финиш':'Точка '+i;
  const blank=()=>({name:'',anchors:[],key:key(),rev:0});
  let cups=[],series=null,collection=[],current=null,selected=-1,anchors=[],plan,history=[],map,pending=false;
  const reference=t=>({key:t.key,rev:t.rev});
  const byKey=k=>collection.find(t=>t.key===k);
  const selection=()=>series?{name:series.name,legs:series.legs.map(k=>reference(byKey(k)))}:current?.rev?{key:current.key,rev:current.rev}:null;
  function details(t,track){
    return '<div class="rt-legs">'+t.anchors.map((a,i)=>'<div><b>'+kind(i,t.anchors.length)+'</b><span>'+html(nearest(a))+'</span><small>'+len(i?i===t.anchors.length-1?track.length:track.via[i-1]:0)+'</small></div>').join('')+'</div>';
  }
  function shape(plan,w=250,h=94){
    const coords=plan.points;
    const x=coords.map(pt=>pt[0]),y=coords.map(pt=>pt[1]);
    const L=Math.min(...x),U=Math.min(...y),W=Math.max(...x)-L,H=Math.max(...y)-U;
    const r=Math.min((w-28)/W,(h-24)/H);
    const xy=([u,v])=>[Math.round((u-L-W/2)*r+w/2),Math.round((v-U-H/2)*r+h/2)];
    const path=coords.map(xy).join(' ');
    return '<svg class="rt-shape" viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><polyline points="'+path+'" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="#ffce83" stroke-width="3"/>'+
      plan.anchors.map((pt,i)=>{
        const [x,y]=xy(pt);
        return i===plan.anchors.length-1?'<rect x="'+(x-5)+'" y="'+(y-5)+'" width="10" height="10" rx="1" fill="#fff" stroke="#12242c" stroke-width="2"/>':
          '<circle cx="'+x+'" cy="'+y+'" r="'+(i?4:6)+'" fill="'+(i?'#ffd37f':'#7debc9')+'" stroke="#12242c" stroke-width="2"/>';
      }).join('')+'</svg>';
  }
  function local(op,row={}){
    const list=JSON.parse(localStorage.getItem(store)||'[]');
    if(op==='trackList')return {tracks:list};
    const found=list.find(t=>t.key===row.key);
    if((found?.rev||0)!==row.rev)throw Error('track_changed');
    const items=list.filter(t=>t.key!==row.key);
    if(op==='trackDelete'){localStorage.setItem(store,JSON.stringify(items));return}
    if(items.length>=rules.maxTracks)throw Error('track_limit');
    const track={...row,rev:row.rev+1,edited:Date.now(),length:Math.round(plan.length)};
    localStorage.setItem(store,JSON.stringify([track,...items]));return {track};
  }
  const api=(op,q)=>cloud.ready?cloud.api(op,q):Promise.resolve(local(op,q));
  function heading(t){return cloud.ready?t:'На этом устройстве'}
  async function library(){
    if(cloud.active&&!cloud.ready)return back();
    sheet('Мои трассы','<p id="rt-wait">Загружаем маршруты…</p>','routes');
    const wait=$('rt-wait');
    try{
      const {tracks,cups:templates=[]}=await api('trackList');
      if(!wait.isConnected)return;
      collection=tracks;cups=templates;series=null;
      if(!tracks.length&&!cups.length)return edit(blank());
      listing();
    }catch{if(wait.isConnected)sheet('Мои трассы','<p>Не удалось загрузить маршруты.</p>'+b('rtList','Попробовать ещё раз','main'),'routes')}
  }
  function stages(n){return n+(n===5?' этапов':' этапа')}
  const distance=keys=>keys.reduce((x,k)=>x+(byKey(k)?.length||0),0);
  const cupSummary=c=>c.legs.every(byKey)?stages(c.legs.length)+' · '+len(distance(c.legs)):'Замени удалённую трассу';
  function listing(){
    series=null;
    const action=cloud.ready?b('rtBuild','Собрать Кубок','rt-gold',cups.length>=12):'';
    const templates=cups.length?'<small class="rt-sub">Мои кубки · '+cups.length+' / 12</small>'+cups.map((c,i)=>b('rtSeries'+i,'<i>★</i><span><strong>'+html(c.name)+'</strong><small>'+cupSummary(c)+'</small></span><b>›</b>','rt-card rt-gold')).join('')+'<small class="rt-sub">Трассы</small>':'';
    const cards=collection.map((t,i)=>{
      const path=graph.build(t.anchors);
      return b('rtShow'+i,(path.error?mark:shape(path,82,56))+'<span><strong>'+html(t.name)+'</strong><small>'+len(t.length)+' · '+count(t.anchors.length)+'</small></span><b>›</b>','rt-card');
    }).join('');
    sheet('Мои трассы','<div class="rt-library">'+'<div class="rt-line">'+b('rtNew','＋ Трасса','main',collection.length>=rules.maxTracks)+action+'</div>'+templates+
      (cards||'<p>Здесь будут твои маршруты по Кубачи.</p>')+b('rtBack','К играм')+'</div>','routes',heading('Сохранено · '+collection.length+' / '+rules.maxTracks));
    tg.back(back);
  }
  function compose(c){
    series=c?{...c,legs:c.legs.slice()}:{key:key(),rev:0,name:'Кубок друзей',legs:[]};
    builder();
  }
  function builder(){
    const {legs,rev}=series,available=collection.map((t,i)=>legs.includes(t.key)?'':b('rtAdd'+i,
      '<span>'+html(t.name)+'</span><small>'+len(t.length)+'</small><b>＋</b>','rt-add',legs.length===5)).join('');
    const rows=legs.map((k,i)=>{
      const t=byKey(k);
      const arrow=(cmd,text,aria,off=false)=>'<button data-go="rt'+cmd+i+'" aria-label="'+aria+' · '+(i+1)+'" '+(off?'disabled':'')+'>'+text+'</button>';
      return '<div class="rt-leg"><b>'+(i+1)+'</b><span>'+(t?html(t.name)+'<small>'+len(t.length)+'</small>':'Трасса удалена')+'</span>'+
        arrow('Up','↑','Выше',!i)+arrow('Down','↓','Ниже',i===legs.length-1)+arrow('Cut','×','Убрать')+'</div>';
    }).join('');
    const need=!legs.every(byKey)?'Замени удалённую трассу':legs.length<2?'Добавь ещё '+(2-legs.length)+(legs.length?' трассу':' трассы'):'';
    const info=legs.length+' / 5　·　'+len(distance(legs));
    sheet(rev?'Мой Кубок':'Собрать Кубок','<div id="rt-builder" class="rt-info">'+
      '<input id="rt-cupname" aria-label="Название Кубка" maxlength="32" autocomplete="off">'+
      '<div class="rt-pick">'+rows+(available&&legs.length<5?'<small class="rt-sub">Добавить этап</small>'+available:'')+
      (collection.length<2?b('rtNew','＋ Создать ещё трассу'):'')+'</div>'+
      '<small id="rt-cupstatus" role="status">'+(need||'Порядок этапов меняется стрелками. Взнос выбирается в лобби один раз за весь Кубок.')+'</small>'+
      b('rtHost',rev?'Открыть лобби':'Сохранить и открыть лобби','main',!!need)+
      '<div class="rt-line">'+b('rtIndex','К списку')+b('rtKeep','Сохранить','',!!need)+(rev?b('rtErase','Удалить'):'')+'</div></div>','routes',info);
    const input=$('rt-cupname');input.value=series.name;
    input.onfocus=()=>input.select();
    input.oninput=()=>{
      series.name=input.value;
      const valid=rules.trackName(series.name);
      for(const btn of el.querySelectorAll('[data-go="rtKeep"],[data-go="rtHost"]'))btn.disabled=!!need||!valid;
      if(!valid)$('rt-cupstatus').textContent='Дай Кубку название';
      else $('rt-cupstatus').textContent=need||'Взнос выбирается в лобби один раз за весь Кубок.';
    };
    if(!rules.trackName(series.name))input.oninput();
    el.querySelector('[data-go="close"]').dataset.go='rtIndex';tg.back(listing);
  }
  async function keepSeries(id){
    const note=$('rt-cupstatus');
    if(!series||pending||!note)return;
    pending=true;note.textContent='Сохраняем…';
    const c=series;
    try{
      const remove=id==='rtEraseYes',saved=cups.find(t=>t.key===c.key);
      const same=saved&&saved.name===c.name&&String(saved.legs)===String(c.legs);
      const {cup}=remove?await api('seriesDelete',{key:c.key,rev:c.rev}):same?{cup:saved}:
        await api('seriesSave',{key:c.key,rev:c.rev,...selection()});
      cups=cups.filter(t=>t.key!==c.key);
      if(cup)cups.unshift(cup);
      if(!note.isConnected)return;
      if(id==='rtHost'){series=cup;play()}else listing();
    }catch(e){
      if(note.isConnected)note.textContent=({series_invalid:'Нужны разные маршруты. Проверь точки и обнови список.',series_limit:'Сохранено 12 кубков. Удали ненужный.',track_changed:'Кубок изменён на другом устройстве. Обнови список.'})[e.message]||'Не удалось сохранить. Проверь связь и повтори.';
    }finally{pending=false}
  }
  function show(t){
    series=null;
    current=t;
    const track=graph.build(t.anchors);
    const route=track.error?'<p>'+html(track.error)+'</p>':shape(track)+details(t,{...track,via:track.via.slice(1,-1)});
    sheet(html(t.name),'<div class="rt-info">'+route+
      (cloud.ready?b('rtGo','Открыть гонку','main',!!track.error)+'<p>Добавь ботов, пригласи друзей или попробуй трассу один. Ставки доступны только с друзьями.</p>':
        '<p>Гонки с друзьями доступны в Telegram. Эта трасса сохранена в браузере.</p>')+
      '<div class="rt-line">'+b('rtEdit','Изменить')+b('rtConfirm','Удалить')+'</div>'+b('rtList','Все трассы')+'</div>','routes',heading('Моя трасса · '+len(t.length)));
    tg.back(listing);
  }
  function message(text){
    const info=$('rt-hint');
    if(info){info.textContent=text;info.classList.add('rt-error')}
  }
  function render(){
    const n=anchors.length;
    const state=selected===-2?'Выбери точку перед финишем':selected>=0?'Перенести · '+kind(selected,n):
      !n?'Где стартуем?':n===1?'Где финиш?':'Маршрут готов';
    $('rt-state').textContent=state;
    $('rt-length').textContent=plan?len(plan.length):n+'/2';
    const hint=$('rt-hint');hint.classList.remove('rt-error');
    hint.textContent=selected!==-1?'Коснись дороги или выбери место внизу.':!n?'Коснись светлой дороги или выбери место.':
      n===1?'Выбери финиш. Потом можно добавить точки.':n===10?'Лимит точек. Перетащи метку, чтобы изменить путь.':'Новое касание продлит путь. Метки можно двигать.';
    const points=$('rt-points');
    points.innerHTML=anchors.map((pt,i)=>b('rtMark'+i,'<i></i>'+(!i?'Старт':i===n-1?'Финиш':i),'rt-pin'+(selected===i?' on':''))).join('')+
      (n<2?'<span class="rt-empty">'+(!n?'Старт　·　':'')+'Финиш</span>':'');
    points.scrollLeft=selected>=0?Math.max(0,points.children[selected].offsetLeft-100):points.scrollWidth;
    $('rt-extra').innerHTML=selected>=0?b('rtDrop','Убрать метку')+b('rtCancel','Отмена'):selected===-2?b('rtCancel','Отмена'):b('rtInsert','＋ Точка', '',!plan||n>=10)+b('rtFlip','Развернуть','',!plan);
    $('rt-undo').disabled=!history.length;
    $('rt-next').disabled=!plan;
    map?.draw();
  }
  function commit(next,focus=false){
    const result=next.length>1?graph.build(next):null;
    if(result?.error){message(result.error);return}
    const start=next[0];
    history.push(anchors);if(history.length>45)history.shift();
    anchors=result?.anchors||next;plan=result;selected=-1;render();
    if(start&&Math.hypot(start[0]-anchors[0][0],start[1]-anchors[0][1])>1)
      $('rt-hint').textContent='Старт сдвинут вдоль дороги, чтобы поместились все машины.';
    if(focus)map.fit();
  }
  function choose(pt,idx=selected,focus=false){
    if(idx===-1&&anchors.length>=10)return message('Максимум 10 точек. Убери или перенеси одну из них.');
    const next=anchors.slice();
    if(idx===-2)next.splice(next.length-1,0,pt);
    else if(idx>=0)next[idx]=pt;else next.push(pt);
    commit(next,focus);
  }
  function select(i){selected=i===selected?-1:i;render()}
  function edit(t){
    current=t;label=t.name||null;anchors=t.anchors.slice();history=[];
    plan=anchors.length>=2?graph.build(anchors):null;
    if(plan?.error)plan=null;
    editor();
  }
  function editor(){
    selected=-1;
    const pad='<button id="rt-undo" data-go="rtUndo" aria-label="Отменить последнее изменение">↶</button>';
    const points=markers.map(({label},i)=>b('rtSpot'+i,html(label))).join('');
    panel('routes','<section class="rt-editor"><div class="rt-head">'+b('rtExit','‹')+'<div><small>'+(current.rev?'Правка трассы':'Новая трасса')+'</small><strong id="rt-state"></strong></div><b id="rt-length"></b>'+pad+'</div>'+
      '<div class="rt-map"><canvas id="rt-canvas" aria-label="Дороги Кубачи. Коснись дороги, чтобы поставить метку"></canvas>'+
      '<div class="rt-north">▲<small>С</small></div><div class="rt-zoom">'+b('rtPlus','＋')+b('rtMinus','−')+'<button data-go="rtFit" aria-label="Показать весь маршрут">⛶</button></div></div>'+
      '<div id="rt-hint" role="status"></div><div class="rt-spots"><div class="rt-scroll">'+points+'</div><button data-go="rtScroll" class="rt-pan" aria-label="Листать места">›</button></div>'+
      '<div class="rt-row"><div id="rt-points" class="rt-scroll"></div></div>'+
      '<div class="rt-actions"><div id="rt-extra"></div><button class="main" id="rt-next" data-go="rtNext">Далее　›</button></div></section>');
    map=KubachiTrackMap($('rt-canvas'),{world,p,markers,read:()=>({plan,anchors,selected}),choose,select,message});
    attach(()=>{map?.destroy();map=null});
    tg.back(exit);render();
  }
  function exit(){
    if(history.length||label!==null&&label!==current.name){
      sheet('Выйти из редактора?',b('rtResume','Продолжить правку','main')+b('rtDiscard','Выйти без сохранения'),'routes');
      el.querySelector('[data-go="close"]').dataset.go='rtResume';tg.back(editor);return;
    }
    discard();
  }
  function discard(){if(current?.rev)show(current);else if(collection.length)listing();else back()}
  let label='';
  function naming(){
    if(!plan)return;
    const suggested=label??summary(anchors);
    sheet('Название трассы','<div class="rt-info">'+shape(plan)+
      '<input id="rt-name" aria-label="Название трассы" maxlength="32" autocapitalize="sentences" autocomplete="off">'+
      '<small id="rt-save-msg" role="status">'+(cloud.ready?'Сохранится в твоём аккаунте Telegram.':'Сохранится на этом устройстве.')+'</small>'+
      b('rtSave','Сохранить трассу','main')+b('rtResume','К карте')+'</div>','routes',len(plan.length)+' · '+count(anchors.length));
    el.querySelector('[data-go="close"]').dataset.go='rtResume';
    const field=$('rt-name');field.value=suggested;
    const syncSave=()=>{el.querySelector('[data-go="rtSave"]').disabled=!rules.trackName(field.value)};
    field.oninput=()=>{label=field.value;syncSave()};
    syncSave();
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveTrack()}};
    field.onfocus=()=>field.select();tg.back(editor);
  }
  async function saveTrack(){
    const node=$('rt-save-msg'),name=rules.trackName($('rt-name')?.value);
    if(!node||pending||!name||!plan)return;
    pending=true;node.textContent='Сохраняем…';
    const request={name,key:current.key,rev:current.rev,anchors:plan.anchors};
    try{
      const {track}=await api('trackSave',request);
      if(!node.isConnected)return;
      collection=[track,...collection.filter(t=>t.key!==track.key)];show(track);
    }catch(e){
      if(node.isConnected){
        node.textContent=({track_limit:'Лимит трасс. Удали одну в библиотеке.',track_name:'Введи название до 32 символов.',track_invalid:'Измени расположение точек и повтори.',track_changed:'Трасса изменилась на другом устройстве. Можно сохранить копию.'})[e.message]||'Не удалось сохранить. Попробуй ещё раз.';
        if(e.message==='track_changed'){current={...current,key:key(),rev:0};el.querySelector('[data-go="rtSave"]').textContent='Сохранить копию'}
      }
    }finally{pending=false}
  }
  async function remove(){
    if(pending||!current?.rev)return;
    const mark=$('rt-delete');if(!mark)return;
    pending=true;
    try{
      await api('trackDelete',{key:current.key,rev:current.rev});
      if(mark.isConnected){collection=collection.filter(t=>t.key!==current.key);listing()}
    }catch{if(mark.isConnected){toast('Обнови список и повтори удаление');library()}}
    finally{pending=false}
  }
  function act(id){
    if(id==='rtList')return library();
    if(id==='rtIndex')return listing();
    if(id==='rtBuild')return compose();
    if(id.startsWith('rtSeries'))return compose(cups[+id.slice(8)]);
    if(id==='rtKeep'||id==='rtHost'||id==='rtEraseYes')return keepSeries(id);
    if(id==='rtErase'){
      sheet('Удалить Кубок?','<div class="rt-info"><p id="rt-cupstatus">Трассы останутся в твоём списке. Начатый Кубок продолжится.</p>'+b('rtReopen','Отмена','main')+b('rtEraseYes','Удалить Кубок')+'</div>','routes');
      tg.back(builder);return;
    }
    if(id==='rtReopen')return builder();
    const step=/^rt(Add|Cut|Up|Down)(\d+)$/.exec(id);
    if(step&&series&&!pending){
      const i=+step[2],a=series.legs,m=step[1],j=i+(m==='Up'?-1:1);
      if(m==='Add'&&a.length<5&&!a.includes(collection[i].key))a.push(collection[i].key);
      else if(m==='Cut')a.splice(i,1);
      else if((m==='Up'||m==='Down')&&a[j])[a[i],a[j]]=[a[j],a[i]];
      return builder();
    }
    if(id==='rtNew'){series=null;return edit(blank())}
    if(id==='rtBack')return back();
    if(id.startsWith('rtShow'))return show(collection[+id.slice(6)]);
    if(id==='rtGo')return play();
    if(id==='rtEdit')return edit(current);
    if(id==='rtConfirm'){
      sheet('Удалить трассу?','<div class="rt-info" id="rt-delete"><p>'+html(current.name)+' исчезнет из твоего списка. Уже начатые заезды продолжатся.</p>'+b('rtInfo','Оставить','main')+b('rtDelete','Удалить трассу')+'</div>','routes');
      tg.back(()=>show(current));return;
    }
    if(id==='rtInfo')return show(current);
    if(id==='rtDelete')return remove();
    if(id==='rtResume')return editor();
    if(id==='rtExit')return exit();
    if(id==='rtDiscard')return discard();
    if(id==='rtNext')return naming();
    if(id==='rtSave')return saveTrack();
    if(!map)return;
    if(id==='rtPlus'||id==='rtMinus')map.zoom(id==='rtPlus'?1.7:1/1.7);
    if(id==='rtFit')map.fit();
    if(id==='rtCancel'){selected=-1;render()}
    if(id==='rtInsert'){selected=-2;render()}
    if(id==='rtFlip')commit(anchors.slice().reverse(),true);
    if(id==='rtDrop')commit(anchors.filter((_,i)=>i!==selected));
    if(id==='rtUndo'&&history.length){
      anchors=history.pop();selected=-1;plan=anchors.length>=2?graph.build(anchors):null;
      render();map.fit();
    }
    if(id.startsWith('rtMark')){const i=+id.slice(6);select(i);if(selected>=0)map.focus(anchors[i])}
    if(id==='rtScroll'){
      const rail=el.querySelector('.rt-spots .rt-scroll');
      if(rail)rail.scrollBy({left:rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2?-rail.scrollWidth:rail.clientWidth*.68,behavior:'smooth'});
      return;
    }
    if(id.startsWith('rtSpot'))choose(markers[+id.slice(6)].pt,selected,true);
  }
  return {button,details,library,act,selection,escape(){
    if($('rt-builder'))listing();else if($('rt-cupstatus'))builder();else if(map)exit();else if(el.querySelector('[data-go="rtResume"]'))editor();else if($('rt-delete'))show(current);else if(el.querySelector('.rt-info'))listing();else back();
  }};
};
