// A story uses the same inventory, silver, friendship and completion flags as the village.
// The reducer is independent of cameras and cannot pay a quest twice on re-entry.
window.KubachiStory=function(data,friend,commit){
  const q=data.circle ||= {bag:[0,0,0],given:[]};
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=2;
  q.bag=[0,1,2].map(i=>Number.isInteger(q.bag?.[i])?Math.max(0,Math.min(3,q.bag[i])):0);
  q.given=Array.isArray(q.given)?q.given.filter(valid):[];
  if(q.order&&(!Array.isArray(q.signs)||q.signs.length!==3||!q.signs.every(x=>['◆','☾','✿'].includes(x))))q.signs=['◆','☾','✿'];
  const steps=()=>[
    ['Узелок от Амина','square',q.order],
    ['Знак под мостом','arch',q.found],
    ['Ключ хранительницы','road',q.keyDelivered||data.records[1]],
    ['Тайник у башни','tower',q.clasp],
    ['Брошь для невесты','silver',data.pattern],
    ['Пальтар вызывает','yard',q.prank],
    ['Лезгинка','yard',q.danced],
    ['Свадебный подарок','yard',q.end]
  ];
  function action(kind,value){
    const finish=()=>{commit();return true};
    if(kind==='order'&&!q.order){
      q.order=true;q.signs=['◆','☾','✿'].sort(()=>Math.random()-.5);
    }else if(kind==='find'&&q.order&&!q.found&&value===q.signs.join('')){
      q.found=true;data.silver+=60;
    }else if(kind==='clasp'&&q.found&&(q.keyDelivered||data.records[1])&&!q.clasp){
      q.clasp=true;friend(1,1,'Нашли застёжку, которую пальтар спрятал у башни.');
    }else if(kind==='prank'&&value>=2&&!q.prank){
      q.prank=true;data.silver+=80;
    }else if(kind==='dance'&&Number.isInteger(value)&&value>0&&value<=12){
      data.dance=Math.max(value,data.dance);data.silver+=10*Math.min(9,value);
      if(value>=4)q.danced=true;
    }else if(kind==='buy'&&Number.isInteger(value)&&value>=0&&value<3){
      const cost=[65,90,125][value];if(data.silver<cost||q.bag[value]>=1||q.given.includes(value))return false;
      data.silver-=cost;q.bag[value]++;
    }else if(kind==='give'&&q.bag[value]>0&&!q.given.includes(value)&&[0,1,2].includes(value)){
      q.bag[value]--;q.given.push(value);friend(value,1,['Угостили меня чаем на свадьбе.','Мне принесли курагу со свадебного стола.','Подарили банку горного мёда.'][value]);
    }else if(kind==='blank'&&!q.blank&&data.silver>=70&&!data.pattern){
      data.silver-=70;q.blank=true;
    }else if(kind==='end'&&!q.end&&steps().slice(0,7).every(a=>a[2])&&['joke','cover'].includes(value)){
      q.end=value;data.silver+=300;data.farm.paltar=true;
      if(value==='joke')friend(2,2,'Я успел снять, как пальтар сам попался на свой розыгрыш!');
      else friend(0,2,'Прикрыли меня перед Ахмедом. Никто не узнал, кто был в маске.');
    }else return false;
    return finish();
  }
  return {q,steps,action,get next(){return steps().find(a=>!a[2])||['Праздник продолжается','yard',true]},
    get count(){return steps().filter(a=>a[2]).length}};
};

window.KubachiCircle=function({journal=true,ctx,voice,people,story,data,el,save,ping,panel,award,town,tg,goBack}){
  const {S}=ctx,{q,action}=story;
  const $=s=>el.querySelector(s);
  const b=(id,label,hot=false,off=false)=>'<button data-go="circle-'+id+'"'+(hot?' class="lead"':'')+(off?' disabled':'')+'>'+label+'</button>';
  const exits=(id,label)=>'<button data-go="'+id+'">'+label+'</button>';
  const names=['Чай','Курага','Мёд'],guests=['Расул','Ахмед','Камиль'];
  const levels={square:1,arch:0,doors:4,food:8,silver:17,gifts:18,road:23,tower:3,yard:'live',guests:19,portrait:13,final:10,show:'live'};
  const places={square:'Базарная площадь',doors:'У магазинов',arch:'Каменный мост',food:'Продукты',gifts:'Кафе «В горах»',silver:'Кубачинское серебро',road:'Старое село',tower:'Акайла-кала',yard:'Свадебный двор',guests:'У скамьи',portrait:'Пальтары',show:'В кругу',final:'Первый день'};
  let stage,view,sound,ready=false,game,attempt='',message='',history=[],muted=false,pending=false;
  function cleanup(){
    voice?.stop('circle');
    game=null;S.circle=null;view?.dispose();view=null;music(false);history=[];
    window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);
  }
  function music(on){
    // In the village, keep the player already audible on the approach.
    if(ctx.yardMusic){
      if(S.circle)S.circle.song=on&&!muted;
      return;
    }
    if(!sound&&on){
      sound=new Audio('audio/wedding.af6f4bc4.mp3');sound.loop=true;sound.volume=.46;
    }
    if(!sound)return;
    sound.muted=muted;
    if(!on||document.hidden){sound.pause();return}
    if(sound.paused)sound.play().catch(()=>{});
  }
  function visibility(){if(stage&&['yard','show','final','portrait','guests'].includes(stage))music(!document.hidden)}
  function goods(i){
    const cost=[65,90,125][i];
    if(q.given.includes(i))return b('buy'+i,names[i]+' ✓',false,true);
    if(q.bag[i])return b('guests','К гостям · '+names[i]);
    return b('buy'+i,names[i]+' · '+cost+' ✦',false,data.silver<cost);
  }
  function hint(){
    const next=story.next;
    return b('next',q.end?'К гостям':next[0]+' →',true);
  }
  function content(){
    const before='Разыщи узелок Амина на площади.';
    switch(stage){
      case 'square':return [q.order?'Под аркой кто-то смеётся':'Куда делась застёжка?',q.order?'На ленте три знака. Похоже, узелок завязал левша.':'Ахмед сделал брошь, а застёжка исчезла. Амин видел человека в полосатой маске у магазина.',b('doors','К магазинам',!q.order)+b('arch','Под мост',q.order)+b('road','Подъём')];
      case 'doors':return ['На площади','За гостинцами можно подняться по лестнице в кафе справа.',b('food','Продукты',!q.order)+b('silver','Серебро')+b('gifts','Кафе «В горах»')];
      case 'food':return [q.order?'Амин оставил записку':'Заказ уже оплачен',q.order?'«Мой почерк ты знаешь. А эти значки кто нарисовал?»  '+q.signs.join('  '):'Вместо сдачи продавец протягивает узелок. Из него торчит кусочек чёрной шерсти.',(q.order?b('arch','К мосту',true):b('order','Забрать узелок',true))+goods(0)+goods(1)];
      case 'gifts':return ['Гостинцы к столу','В сумке · чай '+q.bag[0]+'  /  курага '+q.bag[1]+'  /  мёд '+q.bag[2],goods(0)+goods(1)+goods(2)+b('guests','Угостить')];
      case 'silver':return [data.pattern?'Брошь готова':'За верстаком Ахмеда',data.pattern?'К броши нужна застёжка. '+(q.clasp?'Она уже у тебя.':'Её следы ведут к башне.'):q.blank?'Заготовка в кармане. За чистое серебро Ахмед добавит 110 ✦.':'Можно работать из обрезков или купить чистую заготовку. Доплата за неё составит 110 ✦.',(data.pattern?hint():exits('craft','Гравировать')+(q.blank?'':b('blank','Заготовка · 70 ✦',false,data.silver<70)))+b('doors','К дверям')];
      case 'arch':{
        if(!q.order)return ['Три насечки на камне',before,b('food','К Амину',true)];
        if(q.found)return ['А вот и следы!','Под воротами записка. «Кто последний до башни, тот моет посуду». И тут же ключ.',b('road','Вверх по улице',true)+exits('roof-trail','По крышам')];
        const expected=q.signs.slice().reverse();
        return ['Печать на воротах','На ленте '+q.signs.join('  ')+' . Начни с правого края.  '+[...expected].map((_,i)=>Array.from(attempt)[i]||'·').join('  '),['◆','☾','✿'].map((s,i)=>b('sign'+i,s)).join('')+b('erase','Сначала')];
      }
      case 'road':return ['За красной дверью',!q.found?'Сверху кричат, что потеряли ключ. Внизу кто-то прячет записку.':q.keyDelivered||data.records[1]?'Хранительница отперла ворота. На косяке свежая царапина.':'Хранительница держит дверь. Доставь ключ пешком через переулок.',!q.found?b('arch','Искать у моста',true):q.keyDelivered||data.records[1]?b('tower','К воротам',true):exits('job1','Отнести ключ')];
      case 'tower':return ['У ворот башни',q.clasp?'Внутри застёжки выгравирована крошечная маска.':!q.found||!q.keyDelivered&&!data.records[1]?'Ворота заперты. След ведёт от площади.':'Из-под вывески свисает та самая чёрная нитка. Что-то звенит.',q.clasp?hint()+exits('geo-tower','На башню'):!q.found||!q.keyDelivered&&!data.records[1]?hint():b('clasp','Потянуть за нитку',true)];
      case 'yard':return [q.end?'Гости ещё здесь':'Кого прячут маски?',q.end?'На стене дома теперь маска пальтара. Остальные поручения ждут в дневнике.':story.count===7?'Невеста ждёт у стола. Подари ей брошь и посмотри, кто прячется под маской.':q.danced?'Музыканты подхватили твой ритм. Если остались дела, загляни в дневник.':q.prank?'Пальтар уступает круг. Попади в такт хотя бы четыре раза.':'Двое в масках спорят, кто лучше танцует. Один из них всё время смотрит на твой карман.',(!q.end&&story.count===7?b('final','Вручить брошь',true):'')+b('portrait','Пальтары',!q.prank)+b('rhythm','Лезгинка',q.prank&&!q.danced)+b('guests','Гости')];
      case 'portrait':return ['Вызов пальтара','«Попробуй повторить!» Жми на ладонь, когда кольца совпадут. Успей два раза из трёх.',b('trick','Принять вызов',true)+b('yard','К танцу')];
      case 'guests':{
        const invites=q.bag.map((n,i)=>n&&!q.given.includes(i)?b('give'+i,guests[i]+' · '+names[i].toLowerCase()):'').join('');
        return ['Передышка у стены',invites?'Кого угостишь? Сосед запомнит подарок.':'Чай для Расула, курага для Ахмеда, мёд для Камиля. Каждый запомнит первый подарок.',invites+b('gifts','В кафе')+b('yard','В круг')];
      }
      case 'final':return q.end?['Застёжка на месте',q.end==='cover'?'Расул успел снять маску. Ахмед до сих пор гадает, кто спрятал застёжку.':'Камиль успел снять, как Расул сам запутался в своей маске.',exits('home','Маска дома')+exits('campaign','Продолжить')+b('yard','К гостям')]:
        ['Пальтар попался!','Знакомые часы выдали Расула. Камиль уже поднял фотоаппарат. Окликнуть его или дать другу улизнуть?',b('joke','Снять розыгрыш')+b('cover','Прикрыть Расула',true)];
    }
  }
  const visits={};
  let exchange=null;
  function converse(id){
    const {speech,shops}=KubachiTown;
    const hero=speech[voice.hero()]||speech.h1;
    if(id==='ask'){
      const [who,...tales]=shops[stage],j=(visits[stage]||0)*2%tales.length;
      visits[stage]=(visits[stage]||0)+1;
      exchange={who,part:0,lines:[hero[stage],tales[j],null,tales[j+1],hero.bye]};
    }else if(!exchange)return;
    else if(id==='thanks')exchange.part=4;
    else exchange.part+=exchange.part===1?2:1;
    const e=exchange;
    if(e.part>=5){exchange=null;voice.stop('circle');return draw()}
    draw();
    voice.speak(e.part%2?e.who:voice.hero(),e.lines[e.part],{group:'circle'});
  }
  function draw(){
    if(view)view.talking=!!exchange;
    let [title,body,buttons]=content();
    if(exchange){
      const {part,who,lines}=exchange;
      title=part%2?['Расул','Ахмед','','Мадина'][who]:'Вы';
      body='';message='';
      buttons=b('reply',part===1?'Дальше':part===4?'К покупкам':'Дальше',true)+(part===1?b('thanks','Поблагодарить'):'');
    }else if(['food','silver','gifts'].includes(stage))buttons=b('ask','Спросить совета')+buttons;
    else if(['guests','yard'].includes(stage))buttons+=exits('guestTalk','Гости свадьбы');
    const entry=stage==='square'||stage==='yard';
    $('#circle-bottom').innerHTML='<div class="circle-note"><strong>'+title+'</strong><p aria-live="polite">'+(message||body)+'</p></div><div class="circle-choices">'+buttons+'</div>';
    $('#circle-wallet').textContent=data.silver+' ✦';
    $('#circle-place').textContent=places[stage];
    if(journal)$('#circle-progress').textContent=story.count+' / 8';
    else{
      $('#circle-progress').hidden=true;
      $('#circle-wallet').dataset.go='phBank';
      $('#circle-wallet').setAttribute('aria-label','Серебро');
      $('#circle-exit').dataset.go='close';
    }
    $('#circle-foot').hidden=false;
    $('#circle-foot').ariaPressed='false';
    $('#circle-up').textContent='‹';
    $('#circle-sound').textContent=muted?'×♫':'♫';
    $('#circle-sound').hidden=!['yard','final','portrait','guests'].includes(stage);
    $('#circle-more').hidden=!entry||q.end||story.next[1]===stage;
    $('#circle-more').textContent='Дальше · '+story.next[0]+' ›';
  }
  function indicate(status,percent){
    const tip=$('#circle-load');if(!tip)return;
    ready=status==='ready';tip.hidden=ready;
    tip.innerHTML=ready?'':status==='loading'?(percent==null?'Собираем сцену…':percent>=99?'Расставляем детали…':'Загрузка · '+percent+'%'):'Связь прервалась '+b('retry','Повторить');
    $('#circle-bottom').hidden=!ready;
    if(ready&&pending){const start=pending;pending=false;play(start)}
  }
  function show(id,remember=true){
    if(!Object.prototype.hasOwnProperty.call(levels,id))return;
    if(view?.walking)view.stop();
    if(id==='final'&&!q.end&&story.count!==7)id=story.next[1];
    if(!view){
      panel('circle','<div id="circle-pan"></div><div class="circle-nav"><button id="circle-up" data-go="circle-back" aria-label="Назад">‹</button><span id="circle-place"></span><button id="circle-wallet" data-go="board" aria-label="Дневник"></button><button id="circle-exit" data-go="board" aria-label="Закрыть">×</button></div>'+
        '<div class="circle-tools"><button id="circle-progress" data-go="board"></button><button data-go="circle-zoom" aria-label="Масштаб">⌕</button><button id="circle-foot" data-go="circle-stroll" aria-label="Пройтись"><svg width="24" height="24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none" viewBox="0 0 24 24"><circle cx="14" cy="4" r="2"/><path d="M5 13l2-4 5-1 3 4 4 1m-7-5-2 6 4 3 1 5m-5-8-1 4-4 3"/></svg></button><button id="circle-sound" data-go="circle-sound">♫</button></div><div id="circle-load"></div><section id="circle-bottom"></section><button id="circle-more" data-go="circle-next"></button>');
      view=KubachiCircleScene.open(ctx,people,indicate);
      S.circle={frame:frame,cleanup};
      window.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',visibility);
      const pan=$('#circle-pan');pan.onpointerdown=e=>{pan.setPointerCapture(e.pointerId);view.drag(e)};
      pan.onpointermove=pan.onpointerup=pan.onpointercancel=e=>view?.drag(e);
      tg?.back(back);
    }else if(remember&&stage!==id){history.push(stage);if(history.length>12)history.shift()}
    voice?.stop('circle');
    if(id==='portrait')voice?.speak('mask','Попробуй повторить!',{group:'circle'});
    if(id==='arch'&&q.found)voice?.speak('mask','Кто последний до башни, тот моет посуду!',{group:'circle'});
    exchange=null;stage=id;game=null;message=attempt='';pending=false;ctx.onChapter?.(id);
    ctx.V.weddingSong?.pause();
    music(['yard','final','portrait','guests'].includes(stage));
    draw();view.show(levels[id],undefined,['portrait','guests'].includes(id));
  }
  function stopWalk(){
    view.stop();draw();
  }
  function walk(){
    if(view.walking)return stopWalk();
    $('#circle-more').hidden=true;
    $('#circle-foot').ariaPressed='true';
    $('#circle-bottom').innerHTML='<div class="court-walk"><div id="court-stick"><i></i></div><div><button class="lead" id="court-open">Действие</button>'+b('closewalk','К заданиям')+'</div></div>';
    const pad=$('#court-stick'),handle=pad.firstElementChild;
    function shift(e){
      const {left,top,width,height}=pad.getBoundingClientRect();
      const dx=e.clientX-left-width/2,dy=e.clientY-top-height/2;
      const limit=Math.max(33,Math.hypot(dx,dy));
      handle.style.transform='translate('+dx/limit*31+'px,'+dy/limit*31+'px)';
      view.stick(dx/limit,-dy/limit);
    }
    pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);shift(e)};
    pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))shift(e)};
    pad.onlostpointercapture=()=>{if(view){view.stick(0,0);handle.style.transform=''}};
    view.stroll((id,label)=>{const open=$('#court-open');if(open){open.dataset.go='circle-'+id;open.textContent=label}});
  }
  function back(){if(view.walking)stopWalk();else if(game||pending)show('yard',false);else if(history.length)show(history.pop(),false);else goBack()}
  function key(e){
    if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)back()}
    else if(view?.walking&&e.code==='KeyF'){e.preventDefault();if(!e.repeat)$('#court-open')?.click()}
    else if(game&&e.code==='Space'){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)tap()}
  }
  function click(id){
    if(id==='ask'||id==='reply'||id==='thanks')return converse(id);
    if(id==='next')return show(story.next[1],false);
    if(id==='back')return back();
    if(id==='retry')return show(stage,false);
    if(id==='zoom'){if(view.walking)stopWalk();return view.zoom()}
    if(id==='stroll'&&ready&&!game){exchange=null;view.talking=false;voice?.stop('circle');return walk()}
    if(id==='closewalk')return stopWalk();
    if(id==='sound'){muted=!muted;music(true);$('#circle-sound').textContent=muted?'×♫':'♫';return}
    if(Object.prototype.hasOwnProperty.call(levels,id)&&id!=='show')return show(id);
    if(!ready||game)return;
    if(id==='order'&&action('order'))return show('arch');
    if(id==='erase')attempt='';
    if(id.startsWith('sign')&&stage==='arch'&&q.order&&!q.found){
      attempt+=['◆','☾','✿'][+id.slice(-1)];message='';
      if(Array.from(attempt).length===3){
        if(action('find',Array.from(attempt).reverse().join(''))){message='Под камнем ключ и 60 ✦ за находку. Беги к хранительнице!';ping()}
        else{message='Ворота скрипнули. Попробуй справа налево · '+q.signs.join(' ');attempt=''}
      }
    }
    if(id==='clasp'&&action('clasp')){ping();return show('silver')}
    if(id==='blank'&&action('blank'))ping();
    if(id.startsWith('buy')||id.startsWith('give')){
      const i=+id.slice(-1),give=id.startsWith('give');
      if(action(give?'give':'buy',i)){
        message=give?guests[i]+' запомнит твой подарок · +1 к дружбе':names[i]+' в сумке · '+q.bag[i]+' шт. Можно угостить гостей на свадьбе.';ping();
      }
    }
    if(['joke','cover'].includes(id)&&action('end',id)){
      ping();message='Брошь у невесты! +300 ✦, маска для дома и +2 к дружбе · '+(id==='joke'?'Камиль':'Расул');
    }
    if(id==='rhythm'||id==='trick')return play(id);
    draw();
  }
  function play(type){
    if(!ready){pending=type;return}
    const dance=type==='rhythm';
    const start=dance?0:10.1;
    const targets=dance?(ctx.yardMusic?.targets()??Array.from({length:12},(_,i)=>1.875+i*.9375)):[.94,2.26,3.66];
    game={start,targets,dance,elapsed:0,hits:0,i:0,until:0,window:dance?.235:.32};
    music(true);if(sound)try{sound.currentTime=start}catch{}
    view.show(dance?11:14,start,true);
    $('#circle-more').hidden=true;$('#circle-foot').hidden=true;
    $('#circle-bottom').innerHTML='<div class="circle-play"><div><strong>'+(dance?'Лезгинка':'Повтори жест')+'</strong><p id="circle-count">Попади в кольцо</p></div><button id="circle-tap"><i></i>'+(dance?'Хоп!':'Лови!')+'</button></div>';
    $('#circle-tap').onpointerdown=e=>{e.preventDefault();tap()};
    $('#circle-tap').onclick=e=>{if(e.detail===0)tap()};
  }
  function tap(){
    if(!game||game.i>=game.targets.length)return;
    const g=game,d=Math.abs(g.elapsed-g.targets[g.i]);
    if(d<=g.window){
      g.hits++;g.i++;g.until=g.elapsed+.32;tg?.pulse();ping();
      $('#circle-count').textContent='В такт!  '+g.hits+' / '+g.targets.length;
    }else if(g.until<g.elapsed)$('#circle-count').textContent='Подожди кольцо';
  }
  function frame(dt){
    if(game){
      const g=game;
      g.elapsed+=dt;
      const beat=sound?.currentTime-g.start;
      if(sound&&!sound.paused&&beat>=0&&Math.abs(beat-g.elapsed)<.45&&sound.readyState>=3)g.elapsed=Math.max(g.elapsed,beat);
      view.clock=g.start+g.elapsed;
      while(g.i<g.targets.length&&g.elapsed>g.targets[g.i]+g.window)g.i++;
      const left=g.targets[g.i]-g.elapsed;
      const pad=$('#circle-tap');pad.style.setProperty('--ring',String(1+Math.min(1,Math.max(0,(left||0)-g.window))));
      pad.classList.toggle('hit',Math.abs(left)<=g.window);
      if(g.elapsed>g.until)$('#circle-count').textContent=g.hits+' / '+g.targets.length+'  ·  '+(g.dance?'Нужно 4':'Нужно 2');
      if(g.elapsed>g.targets.at(-1)+.56){
        const hits=g.hits,win=hits>=(g.dance?4:2);
        const joint=ctx.onBeat?.(g.dance,win);
        const paid=!joint&&action(g.dance?'dance':'prank',hits);
        if(g.dance&&hits){town.earn();award('dance',hits);save();S.lastDance={hits}}
        if(joint&&win){goBack();return}
        if(win&&paid&&ctx.onBeatResult?.(g.dance,hits))return;
        show('yard',false);
        message=(!win?'Ещё попытка? ':'Отлично! ')+hits+' из '+g.targets.length+(paid?' · +'+(g.dance?Math.min(90,hits*10):80)+' ✦':'');
        draw();
        if(g.dance&&hits&&tg)$('#circle-bottom .circle-choices').insertAdjacentHTML('beforeend',exits('challenge','Вызвать друга'));
        if(!win)$('#circle-bottom .circle-choices').prepend(Object.assign(document.createElement('button'),{textContent:'Повторить',className:'lead',onclick:()=>play(g.dance?'rhythm':'trick')}));
      }
    }
    view?.frame(dt);
  }
  return {click,show,back};
};
