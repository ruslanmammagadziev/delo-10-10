// The same clock drives the square, hill fog and power cut across public sessions.
window.KubachiVillageDays=function({p,world,T,h,data,cloud,live,trip,toast,save,b,row,list,para,html,sheet,close,opened,travel,act:go,spots,cars,price,cam,icon,allowed,mark,choose,resetDance,beat,dismissToast,place,carsNear}){
  const clock=()=>Math.floor(live.clock()),cycle=()=>Math.floor(clock()/3600000);
  const phase=()=>clock()%3600000;
  const events=[[0,15,'Ярмарка','Редкий кузов и серебро на базаре'],[25,29,'Отключение света','Вечером отключают фонари и свет в домах',24,18],[45,51,'Дымка в горах','В низинах видимость постепенно снижается',3,1]];
  // The fair keeps its hourly economy. A power cut happens just once at
  // 21:25 Moscow time, and the valley mist has its own three-hour cycle.
  const scheduled=([,,name,sub,period=1,offset=0],n)=>n%period===offset;
  const event=()=>events.find(e=>scheduled(e,cycle())&&phase()>=e[0]*60000&&phase()<e[1]*60000);
  const nextHour=e=>{
    let n=cycle()+(phase()>=e[1]*60000?1:0);
    while(!scheduled(e,n))n++;
    return n;
  };
  const at=i=>Math.hypot(p.x-spots[i][0],p.z-spots[i][1]);
  const active=()=>opened()==='villageDays',cmd=(k,s,cls='',off=false)=>b('vd:'+k,s,cls,off);
  let page='',busy=false,epoch=0,book,bench,stash,banquet,photo,photoAt=0,lastShot=0,member=false,ride,task,round,stall;
  let nextCue=0,announced,leader='',convoyStage=0;
  const show=(key,name,view,over='Кубачи　/　Жизнь села')=>{
    page=key;dismissToast();sheet(name,'<div class="vd vd-'+key+'">'+view+'</div>','villageDays',over);
  };
  const nav=(id,title,sub,ico)=>cmd(id,icon(ico,23)+'<span><b>'+title+'</b><small>'+sub+'</small></span><i>›</i>','vd-link');
  const startAt=e=>nextHour(e)*3600000+e[0]*60000;
  const moon=()=>event()||events.slice().sort((a,b)=>startAt(a)-startAt(b))[0];
  const clockText=n=>new Date(n+10800000).toISOString().slice(11,16);
  function home(){
    const e=moon(),start=startAt(e);
    const label=event()?'Сейчас · до '+clockText(cycle()*3600000+e[1]*60000):'Дальше · '+clockText(start);
    show('home','Жизнь села',
      cmd('calendar','<small>'+label+'　/　МСК</small><strong>'+e[2]+'</strong>'+e[3],'vd-banner')+
      '<div class="vd-links">'+nav('wedding','Общая свадьба','Кортеж, лезгинка и снимок','people')+
      nav('shop','Моя мастерская','Гравировка и торги','jobs')+
      nav('horse',p.horse?'Спешиться':'Лошадь',p.horse?'Продолжить пешком':'Выбрать масть','horse')+
      nav('horses','Скачки','С друзьями и ботами','flag')+
      nav('rp','Маршрутка','Рейс на ГАЗели','auto')+
      nav('race','Бездорожье','Гонки · Нива и УАЗ','flag')+
      nav('calendar','Афиша','Ярмарка, туман и свет','map')+'</div>');
  }
  function calendar(){
    show('calendar','События села',events.map(e=>{
      const [a,z,name,sub]=e,base=nextHour(e)*3600000;
      return '<div class="vd-call"><small>'+clockText(base+a*60000)+' – '+clockText(base+z*60000)+' МСК'+(event()===e?'　● Сейчас':'')+'</small><b>'+name+'</b>'+sub+'</div>';
    }).join('')+row(cmd('fair','Лавки на площади','main'),cmd('home','К занятиям')));
  }
  const forms=['Подвеска','Брошь','Печатка','Медальон'],motifs=['Лоза','Звезда','Бутон'];
  const rank=n=>n>=24?'Мастер села':n>=12?'Ювелир':n>=4?'Подмастерье':'Ученик';
  const arc=i=>[100+75*Math.sin(i*Math.PI/4),100-75*Math.cos(i*Math.PI/4)];
  let serial=0;
  function jewel({form,motif,stamp,trace},edit=false){
    const id='ag'+(++serial),size=8;
    const leaf=['M0 -14Q-33 -42 0 -66Q26 -53 3 -34Q-9 -25 -11 -44Q-9 -53 0 -48Q4 -42 -2 -40',
      'M0 -22L-15 -47L0 -66L15 -47ZM0 -29L-8 -47L0 -58L8 -47ZM0 -14L0 -62',
      'M0 -14C-8 -28 -33 -43 -13 -50Q-9 -31 0 -30Q9 -31 13 -50C33 -43 8 -28 0 -14M0 -33Q-18 -51 0 -65Q18 -51 0 -33'][motif];
    const metal='url(#'+id+')';
    const petals=Array.from({length:size},(_,i)=>'<g transform="rotate('+i*360/size+')"><path d="'+leaf+'" stroke="'+metal+'" fill="none" stroke-width="2.1"/><circle cy="-69" r="2" fill="#ffffec"/></g>').join('');
    const body=form===1?'<rect x="-68" y="-68" width="136" height="136" rx="20" transform="rotate(45)"/>':form===2?'<path d="M-89 -38Q-119 0 -89 38L89 38Q119 0 89 -38Z"/>':'<circle cy="-87" r="9" stroke="#adaea2" stroke-width="4" fill="none"/>';
    return `<svg class="vd-jewel" viewBox="-112 -105 224 210" aria-hidden="true"><defs><linearGradient id="${id}" x2=".95" y2=".47">
      <stop stop-color="#747e84"/><stop offset=".18" stop-color="#f8ffff"/><stop offset=".42" stop-color="#a7a894"/><stop offset=".62" stop-color="#fffae5"/><stop offset="1" stop-color="#869094"/></linearGradient></defs>
      <g fill="${metal}">${body}<circle r="83"/><circle r="77" fill="${['#123335','#172435','#30242c'][motif]}"/>
      <circle r="79" fill="none" stroke="#444841" stroke-width="2" stroke-dasharray="1 3"/>${edit?'':petals}${edit?Array.from({length:8},(_,i)=>'<path transform="rotate('+i*45+')" d="'+leaf+'" stroke="'+(trace.includes(i)?metal:'#47605e')+'" stroke-width="2.4" fill="none"/>').join(''):''}
      <circle r="19"/><circle r="16" stroke="#525c60" stroke-width=".8"/><text text-anchor="middle" fill="#172022" y="4" font-family="Georgia,serif" font-size="12" font-weight="bold">${html(stamp||'•')}</text></g></svg>`;
  }
  const nameOf=q=>forms[q.form]+' «'+motifs[q.motif]+'»';
  function workshop(){
    const {smith:s,mine,offers}=book;
    show('shop','Моя мастерская',
      '<div class="vd-master">'+jewel(mine[0]||{form:0,motif:0,stamp:s.stamp||'К'})+
      '<div><small>'+rank(s.jobs)+' · Заказы '+s.jobs+'</small><strong>'+s.grams+' г</strong>Серебро в запасе<br>Клеймо　'+html(s.stamp||'—')+'</div></div>'+
      '<div class="vd-links">'+nav('order',s.jobs%2?'Заказ туриста':'Заказ жителя','Заготовка заказчика · +9 г','jobs')+
      nav('make','Своё изделие','Расход серебра · 6 г','tune')+
      nav('mine','Шкатулка · '+mine.length,'Продать или подарить','house')+
      nav('market','Витрина · '+offers.length,'Изделия игроков','people')+'</div>'+
      row(cmd('home','К занятиям'),cmd('shop','Обновить')));
  }
  function shelf(offers){
    const all=offers?book.offers:book.mine;
    show(offers?'market':'mine',offers?'Витрина мастеров':'Моя шкатулка',
      (all.length?'<div class="vd-grid">'+all.map(q=>cmd((offers?'lot:':'item:')+q.code,jewel(q)+'<b>'+nameOf(q)+'</b><small>'+html(q.stamp)+' · '+(q.price?q.price+' г':q.gifted?'Подарок':'В шкатулке')+'</small>','vd-tile')).join('')+'</div>':para(offers?'На витрине пока пусто. Выставь своё изделие из шкатулки.':'В шкатулке пока пусто. Создай украшение со своим клеймом.'))+
      row(cmd('shop','Мастерская'),cmd('make','Создать','main'),cmd(offers?'market':'mine','Обновить')),'Серебро　/　'+book.smith.grams+' г');
  }
  function item(code,sale){
    stash=(sale?book.offers:book.mine).find(q=>q.code===code);
    if(!stash)return shelf(sale);
    show('item',nameOf(stash),'<div class="vd-item">'+jewel(stash)+'<div><small>Клеймо · '+html(stash.stamp)+'</small>'+
      (sale?row(cmd('buy','Купить · '+stash.price+' г','main',stash.price>book.smith.grams)):stash.price?row(cmd('list:0','Снять с витрины · '+stash.price+' г')):para('Цена на витрине')+row(...[12,24,36].map(n=>cmd('list:'+n,n+' г')))+cmd('give','Подарить игроку','main'))+
      '</div></div>'+row(cmd(sale?'market':'mine','Назад'),cmd('shop','Мастерская')),'Серебро　/　'+book.smith.grams+' г');
  }
  function giftList(){
    const people=live.people.filter(u=>!u.stale&&!u.away&&u.pid);
    show('give','Кому подарить?',para(nameOf(stash)+' · Вещь перейдёт в шкатулку получателя.')+
      list(...people.map(u=>cmd('peer:'+u.pid,html(u.name||'Участник')+'　→')))+(people.length?'':para('Сейчас рядом нет игроков. Встреться с другом в общем селе.'))+row(cmd('mine','Назад')));
  }
  function design(){
    const {form,motif,order,stamp}=bench;
    const tabs=(key,values,index)=>'<div class="vd-pick">'+values.map((title,i)=>cmd(key+':'+i,title,i===index?'picked':'',order)).join('')+'</div>';
    show('design',order?(book.smith.jobs%2?'Заказ туриста':'Заказ жителя'):'Своё изделие',
      '<div class="vd-item">'+jewel(bench)+'<div><small>Клеймо мастера</small><input id="vd-stamp" aria-label="Ваше клеймо" maxlength="3" placeholder="АБ" value="'+html(stamp)+'">'+
      '<small>1–3 буквы</small></div></div>'+tabs('form',forms.slice(0,3),form)+tabs('motif',motifs,motif)+row(cmd('backShop','Назад'),cmd('trace',order?'Исполнить · +9 г':'Гравировать · 6 г','main',!order&&book.smith.grams<6)));
    document.getElementById('vd-stamp').oninput=e=>{
      bench.stamp=e.target.value.toUpperCase().replace(/[^А-ЯЁA-Z]/gu,'').slice(0,3);e.target.value=bench.stamp;
      document.querySelector('.vd-jewel text').textContent=bench.stamp||'•';
    };
  }
  function engrave(){
    const {trace,order,form,motif}=bench,next=(form+trace.length*[1,3,5][motif])%8;
    const pins=Array.from({length:8},(_,i)=>{
      const [x,y]=arc(i),done=trace.includes(i);
      return '<button aria-label="Узел '+(i+1)+'" style="left:'+x/2+'%;top:'+y/2+'%" class="'+(done?'done':i===next?'gold':'')+'" data-go="vd:pin:'+i+'">'+(done?'✓':i===next?trace.length+1:'·')+'</button>';
    }).join('');
    show('engrave',nameOf(bench),'<div class="vd-item"><div class="vd-dial">'+jewel(bench,true)+pins+'</div><div><small>Гравировка · '+trace.length+' / 8</small>'+
      (trace.length===8?para('Узор готов. Закрепи клеймо «'+bench.stamp+'».')+cmd('finish',order?'Сдать заказ':'В шкатулку','main'):para('Касайся золотых точек, чтобы прорезать узор.'))+row(cmd('design','К эскизу'))+'</div></div>');
  }
  // The couple lend a separate display car for the prank. Never take a
  // player's saved car, destroy its paint, or move another player.
  const tales=[
    ['Букет остался у родника','Свидетель забыл букет у воды. Колонна заедет за цветами.',10],
    ['Фотограф на смотровой','Фотограф перепутал точку сбора. Поднимитесь за ним всей колонной.',9],
    ['Пирог из Мархарая','Бабушка просила забрать ещё один пирог. Остановитесь у кафе.',1],
    ['Подарок ювелира','Мастер закончил гравировку обручальных колец. Загляните в мастерскую.',11],
    ['Заблудившиеся гости','Родные приехали из города и ждут у отеля. Проведите их до базара.',5]
  ];
  const tale=()=>tales[Math.floor(clock()/600000)%tales.length];
  const procession=()=>live.people.filter(u=>u.fest&&u.car>=0&&!u.away&&!u.stale);
  const guestName=pid=>pid===live.seat?'Ты':html(live.people.find(u=>u.pid===pid)?.name||'Гость');
  function wedding(){
    const a=banquet||{},r=procession(),n=Number(!!p.fest)+r.length;
    const top=(a.top||[]).map((u,i)=>'<div class="vd-rank"><span>'+ (i+1)+'　'+guestName(u.pid)+'</span><b>'+u.score+'</b></div>').join('');
    show('wedding','Общая свадьба',
      '<div class="vd-call"><small>Базар　/　Сюжет на '+clockText(Math.floor(clock()/600000)*600000)+'</small><b>'+tale()[0]+'</b>'+tale()[1]+'</div>'+
      '<div class="vd-links">'+nav('convoy','Кортеж · '+n,p.fest?'Маршрут и колонна':'Украсить машину','auto')+
      nav('dance','Лезгинка','12 ударов · до 1200 очков','people')+
      nav('photo','Общее фото','Таймер для гостей','camera')+
      nav('prank','Угнать у жениха',task?'Вернуть машину':'Розыгрыш · 3 минуты','flag')+'</div>'+
      row(cmd('square','На свадьбу','main'),cmd('gift',a.given?'Подарок вручён':'Подарить 4 г', '',!!a.given))+
      '<small class="vd-gifts">Молодым собрали '+(a.gifts||0)+' г серебра · Итоги в конце часа</small>'+
      (top?'<h3>Лезгинка · сейчас в селе</h3>'+top:'')+row(cmd('home','К занятиям'),cmd('wedding','Обновить')));
  }
  function lineUp(prank){
    // Leave room for the chase camera and the next arrival. Later cars join
    // the tail, even when the real players came in without a party link.
    const options=prank?[[-13,10.8,-2.685],[-19.3,7.26,-2.685],[-26.1,2.4,-2.49],[-32,-2.5,-2.49]]:
      [-1560,-1569,-1578,-1587,-1595].map(x=>[x,120.26,0]);
    const occupants=carsNear().filter(q=>!q.stale&&!q.away&&!q.inside&&q.car>=0&&q!==p);
    const spot=options.find(([x,z,a])=>!occupants.some(q=>Math.hypot(x-q.x,z-q.z)<5.5)&&(!world.ready(x,z)||world.pass({...p,a},x,z)));
    if(spot)place(...spot);
  }
  function convoy(){
    const line=procession().sort((a,b)=>a.pid.localeCompare(b.pid));
    const guide=line.find(u=>u.pid===leader);
    show('convoy','Свадебный кортеж',para('Сбор у отеля. Укрась свою машину, дай сигнал и следуй за ведущим. Отключи радио, чтобы слышать свадебную музыку.')+
      row(cmd('join','К отелю на машине','main'),cmd('ribbon',p.fest?'Снять ленты':'Украсить здесь','',p.car<0||!!task))+
      (p.fest?row(cmd('start',convoyStage?'Показать маршрут':'Поехали!', 'main'),cmd('horn','Сигнал')):'')+
      (line.length?list(...line.map(u=>cmd('follow:'+u.pid,guestName(u.pid)+' · '+cars[u.car]+'　'+(guide===u?'Ведёт':'За ним')))):para('Колонна собирается. Твою машину увидят другие участники села.'))+row(cmd('wedding','Назад')));
  }
  const signal=()=>{live.wake();trip.send()};
  function decorate(on){
    p.fest=on?1:0;signal();
    if(!on){leader='';if(convoyStage)mark(null);convoyStage=0;ride=null}
  }
  function waypoint(){
    if(!ride)ride=tale();
    convoyStage||=1;
    mark(convoyStage===1?ride[2]:0);
    toast(convoyStage===1?ride[1]:'Все на базар! Дай сигнал у площади.');
  }
  function dropPrank(win,cancel=false){
    task=null;mark(null);hideCue();
    if(p.car===9&&p.marketDemo&&p.fest===2){
      p.marketDemo=false;p.car=-1;p.speed=0;
      if(!cancel)travel(13);
    }
    decorate(false);
    if(win){h.feastWins=(h.feastWins||0)+1;save()}
    toast(win?'Жених смеётся! Машина вернулась к свадьбе.':'Свидетели забрали машину назад.');
  }
  function prank(){
    show('prank','Угнать у жениха',para('Друзья подыграют. Забери свадебный Mercedes, доедь до отеля и вернись к площади за три минуты. Личные машины гостей остаются у них.')+
      para('Удачных розыгрышей · '+(h.feastWins||0))+row(cmd('wedding','Назад'),cmd(task?'return':'borrow',task?'Вернуть сейчас':'Забрать ключи','main')));
  }
  const cue=document.createElement('div');cue.className='vd-cue';cue.hidden=true;document.body.append(cue);
  function hideCue(){cue.hidden=true}
  function hint(s){if(cue.textContent!==s)cue.textContent=s;cue.hidden=!!opened()}
  function photoMenu(){
    show('photo','Общее фото',para('Встаньте вместе на площади и выберите ракурс. Таймер появится у гостей рядом. Каждый увидит кадр со своей камеры. Снимок сохраняется только по нажатию.')+
      (photo?'<img class="vd-photo" alt="Фото со свадьбы" src="'+photo+'">':'')+
      row(cmd('snap','Снять через 6 с','main'),photo?'<a class="vd-save" download="Кубачи.jpg" href="'+photo+'">Сохранить</a>':'',cmd('wedding','Назад')));
  }
  function afterDraw(){
    if(!photoAt||clock()<photoAt)return;
    const when=lastShot=photoAt;photoAt=p.feastCamera=0;hideCue();signal();
    if(clock()-when>1800||opened()||at(13)>34)return;
    const src=world.renderer.domElement,c=document.createElement('canvas'),ctx=c.getContext('2d');
    c.width=Math.min(1920,src.width);c.height=Math.round(c.width*src.height/src.width);
    ctx.drawImage(src,0,0,c.width,c.height);
    const unit=Math.max(12,Math.min(c.width,c.height)*.038);
    ctx.font='bold '+unit+'px Georgia';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillStyle='#ffefcc';
    ctx.fillText('Кубачи  /  Свадьба   ·   '+clockText(when),unit,c.height-unit);
    try{photo=c.toDataURL('image/jpeg',.91);toast('Снимок готов · Свадьба → Общее фото');if(member)photoMenu()}
    catch{toast('Не получилось сохранить кадр')}
  }
  let pendingDance=false;
  async function dance(){
    if(!allowed()||pendingDance||round)return toast('Сначала закончи текущее дело');
    pendingDance=true;dismissToast();close();
    try{
      if(p.action==='dance')resetDance();
      if(at(16)>2.6||p.car>=0)travel(16);
      await world.loadWedding();
      if(opened()||at(16)>4)return;
      if(!await request('dance',{},true))return;
      if(opened()||at(16)>4)return;
      go('dance');
      if(p.action!=='dance')return;
      const btn=document.createElement('button');btn.className='vd-beat';btn.innerHTML='<i></i><b>В такт</b><span>0 / 12</span>';
      document.body.append(btn);document.body.classList.add('vd-dancing');
      // Follow the audible floor rather than starting an unrelated metronome.
      // Score the offsets from that first downbeat, independent of network delay.
      const pulse=beat(),first=(Math.ceil(pulse+1.6)-pulse)*625;
      round={btn,start:performance.now()+first-1000,beats:[],last:-500};
      btn.onpointerdown=e=>{e.preventDefault();tap()};
      btn.onclick=e=>{if(!e.detail)tap()};
      btn.focus({preventScroll:true});
    }catch{toast('Не удалось загрузить танцплощадку. Проверь связь.')}finally{pendingDance=false}
  }
  function tap(){
    if(!round)return;
    const r=round,t=Math.round(performance.now()-r.start);
    if(t<0||t-r.last<=190||r.beats.length>=12||t>=8250)return;
    r.beats.push(t);r.last=t;
    const error=Math.abs(t-1000-625*Math.max(0,Math.min(11,Math.round((t-1000)/625))));
    r.btn.querySelector('b').textContent=error<65?'Точно!':error<200?'Хорошо':'Мимо';
    r.btn.querySelector('span').textContent=r.beats.length+' / 12';
  }
  function rhythm(){
    const r=round,t=performance.now()-r.start;
    const cancel=!!opened()||p.action!=='dance'||!live.active;
    if(cancel||t>=8250){
      r.btn.remove();document.body.classList.remove('vd-dancing');round=null;if(p.action==='dance')resetDance();
      if(!cancel)request('score',{beats:r.beats},true).then(ok=>{if(ok&&!opened())wedding()});
      return;
    }
    const error=Math.abs(t-1000-625*Math.max(0,Math.min(11,Math.round((t-1000)/625))));
    r.btn.classList.toggle('hit',error<125);
    r.btn.style.setProperty('--pulse',String(1+Math.min(1,error/312)*.53));
  }
  function fair(){
    const open=event()===events[0],here=at(0)<30&&!p.inside,idx=cycle()%2?10:9;
    const value=Math.round(price[idx]*.65);
    show('fair','Сельская ярмарка',
      '<div class="vd-master">'+jewel({form:3,motif:cycle()%3,stamp:'КУБ'})+'<div><small>Клеймо «КУБ»</small><strong>15 г</strong>Медальон дня</div></div>'+
      para('Гостевая серия «Кизил» · '+cars[idx]+'. Вишнёвая эмаль, особая ливрея. В продаже первые 15 минут каждого часа.')+
      (open&&here?list(cmd('fairPiece','Забрать медальон · 15 г'),cmd('car:'+idx,h.own.includes(idx)?'Уже в гараже':cars[idx]+' · '+value+' ✦','main',h.own.includes(idx)||data.silver<value)):open?cmd('bazaar','На ярмарку','main'):para('Лавки откроются в '+clockText((cycle()+1)*3600000)+' МСК.'))+
      row(cmd('calendar','Афиша'),cmd('home','К занятиям')),data.silver+' ✦　/　'+(book?.smith.grams??'—')+' г');
  }
  function stand(){
    const root=new T.Group();world.scene.add(root);
    const cube=new T.BoxGeometry(),mats=new Map();
    function part(color,x,y,z,w,l,d){
      if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));
      const o=new T.Mesh(cube,mats.get(color));o.scale.set(w,l,d);o.position.set(x,y,z);root.add(o);return o;
    }
    for(const side of [-1,1]){
      const x=side*1.56;
      part(0x60432d,x,1.14,0,.085,2.4,.085);
      part(0x613925,x,.46,0,.1,.92,.78);
    }
    part(0x7d4326,0,.87,0,3.35,.1,.91);
    part(0x842b33,0,.57,.45,3.18,.63,.03);
    part(0xd49f52,0,.33,.47,3.15,.036,.03);
    for(let i=-4;i<=4;i++){
      const c=i%2?0xa73a30:0xf2d5a5;
      part(c,i*.4,2.36,0,.398,.066,1.73).rotation.x=.17;
      part(c,i*.4,2.11,.84,.398,.22,.031);
      part(0xe1b575,i*.4,2,.84,.398,.028,.045);
      part(0x362727,i*.31,.94,.06,.29,.05,.41);
      part(i%2?0xeed67b:0xc2dcdf,i*.31,.995,.05,.13,.057,.14).rotation.y=i*.55;
    }
    const cloth=document.createElement('canvas');cloth.width=768;cloth.height=128;
    const c=cloth.getContext('2d');c.fillStyle='#76212b';c.fillRect(0,0,768,128);
    c.strokeStyle='#e6ac65';c.lineWidth=4;c.strokeRect(7,7,754,114);c.lineWidth=1;c.strokeRect(14,14,740,100);
    c.fillStyle='#ffe2a3';c.font='bold 76px Georgia';c.textAlign='center';c.fillText('✧  ЯРМАРКА  ✧',384,91);
    const map=new T.CanvasTexture(cloth);map.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(2.94,.49),new T.MeshBasicMaterial({map}));
    sign.position.set(0,2.37,.891);root.add(sign);
    for(let i=-3;i<=3;i++){
      const left=i<0;
      const base=part(0x53242a,i*.388,1.116,-.16,.33,.32,.056);base.rotation.x=-.26;
      const ring=new T.Mesh(new T.TorusGeometry(.098,.018,6,18),new T.MeshPhongMaterial({color:left?0xffdb72:0xe9f7fd,emissive:0x54442c}));
      ring.position.set(i*.388,1.114,-.106);ring.rotation.x=-.26;root.add(ring);
      part(i%2?0x2cabac:0xc9513d,i*.388,1.044,-.026,.08,.08,.066).rotation.z=.785;
    }
    for(const side of [-1,1]){
      for(let j=0;j<7;j++){
        part(j%2?0xfee1a0:0xa35541,side*1.35,.59,.478-j*.0002,.095,.083,.012).position.y=.355+j*.067;
      }
    }
    root.rotation.y=-.83;root.position.set(.3,world.ground(.3,11.4),11.4);return root;
  }
  function beforeDraw(actors){
    const visible=event()===events[0]&&at(0)<78&&!p.inside;
    if(visible&&world.ready(.3,11.4)){
      stall??=stand();
      for(const i of [0,1])actors.push({pid:'vd-vendor'+i,car:-1,inside:0,hero:2+i,look:i+1,speed:0,a:2.4,x:.3+i*1.23,z:10.15+i*1.34});
    }
    if(stall)stall.visible=visible;
  }
  const messages={stock:'Проверь запас серебра и свободное место в шкатулке. Между работами нужна пауза.',changed:'Предложение изменилось. Обнови витрину.',offline:'Войди в общее село через «Вместе».',gift:'Подарок уже вручён или не хватает серебра.',closed:'Ярмарка закрылась.',late:'Время конкурса истекло.'};
  async function request(action,args={},feast=false){
    if(busy)return false;
    if(!cloud.ready){toast('Для общего села войди через Telegram и дождись подключения.');return false}
    busy=true;
    try{
      const answer=await cloud.api('craft',{action,...args});
      if(feast)banquet=answer;else book=answer;
      return true;
    }catch(e){toast(messages[e.message]||'Связь прервалась. Обнови раздел перед повтором.');return false}
    finally{busy=false}
  }
  async function act(id){
    const [,op,x]=id.split(':'),token=++epoch;
    const valid=()=>token===epoch&&active();
    const need=()=>allowed()&&!p.marketDemo;
    const load=async(action='view',args={},feast=false)=>{
      if(!active())show('wait','Жизнь села',para('Сверяемся с селом…'));
      const ok=await request(action,args,feast);
      if(!ok&&page==='wait'&&valid())close();
      return ok&&valid();
    };
    if(busy){epoch--;return toast('Дождись ответа села')}
    switch(op){
      case 'home':return home();
      case 'calendar':return calendar();
      case 'shop':if(await load())workshop();return;
      case 'backShop':return workshop();
      case 'market':case 'mine':if(await load())shelf(op==='market');return;
      case 'order':case 'make':{
        const {stamp,jobs}=book.smith,order=op==='order';
        bench={form:order?jobs%3:0,motif:order?(jobs+Math.floor(jobs/3))%3:0,stamp,trace:[],order};return design()
      }
      case 'form':case 'motif':if(!bench.order)bench[op]=+x;return design();
      case 'design':bench.trace=[];return design();
      case 'trace':if(!bench.stamp)return toast('Введи клеймо из одной, двух или трёх букв');return engrave();
      case 'pin':{
        const {trace,form,motif}=bench;
        if(trace.length>=8)return;
        if(+x!==(form+trace.length*[1,3,5][motif])%8)return toast('Найди золотую точку',900);
        trace.push(+x);return engrave()
      }
      case 'finish':
        if(bench.trace.length!==8)return;
        if(await load(bench.order?'order':'forge',{...bench,jobs:book.smith.jobs})){
          if(bench.order){workshop();toast('Заказ принят · +9 г серебра')}
          else item(book.mine[0].code,false);
        }return;
      case 'item':case 'lot':return item(x,op==='lot');
      case 'list':if(await load('list',{code:stash.code,price:+x}))shelf(false);return;
      case 'buy':if(await load('buy',{code:stash.code,price:stash.price})){shelf(false);toast('Покупка в твоей шкатулке')}return;
      case 'give':return giftList();
      case 'peer':return show('confirm','Передать украшение?',para(nameOf(stash)+' → '+guestName(x))+row(cmd('give','Назад'),cmd('send:'+x,'Подарить','main')));
      case 'send':if(await load('give',{code:stash.code,peer:x})){shelf(false);toast('Подарок доставлен в шкатулку')}return;
      case 'horses':close();return go('lf:horses');
      case 'horse':
        if(p.horse)return go('horse');
        return show('stable','Выбери лошадь','<div class="vd-coats">'+window.KubachiHorses.coats.slice(1).map(([name],i)=>
          cmd('mount:'+(i+1),'<img alt="" src="/highland/horse-'+(i+1)+'.webp?v=1"><span>'+name+'</span>','vd-coat')).join('')+
          '</div>','Конюшня　/　Шаг · Рысь · Галоп');
      case 'mount':if(!p.horse&&page==='stable'&&active())go('mount:'+x);return;
      case 'race':close();return go('duelTrophy');
      case 'rp':close();return go('nb:rp:van');
      case 'fair':if(cloud.ready){if(await load())fair()}else fair();return;
      case 'bazaar':if(!need())break;travel(0);place(-3.2,15,-.8);return toast('Подойди к красному прилавку · Ярмарка');
      case 'fairPiece':if(at(0)<30&&event()===events[0]&&await load('fair'))shelf(false);return;
      case 'car':{
        const i=+x,cost=Math.round(price[i]*.65);
        if(!need()||i!==(cycle()%2?10:9)||event()!==events[0]||at(0)>=30||h.own.includes(i)||data.silver<cost)break;
        data.silver-=cost;h.paint[i]=1;h.livery||={};h.livery[i]=3;choose(i);save();toast(cars[i]+' · теперь в гараже');return
      }
      case 'wedding':
        wedding();if(live.active&&await load('wedding',{},true))wedding();return;
      case 'square':if(!need())break;return travel(16);
      case 'gift':
        if(!book&&!await load())return;
        if(await load('gift',{},true)){book=null;wedding()}return;
      case 'convoy':return convoy();
      case 'join':if(!need())break;travel(5,true);lineUp(false);decorate(true);go('horn');return toast('Ленты на месте · Кортеж → Поехали!');
      case 'ribbon':if(!need()||p.car<0)break;decorate(!p.fest);return close();
      case 'follow':leader=x;close();nextCue=0;return;
      case 'start':if(!p.fest||task)break;leader='';close();waypoint();go('horn');return;
      case 'horn':close();return go('horn');
      case 'prank':return prank();
      case 'return':if(task)dropPrank(false);return;
      case 'borrow':
        if(!need()||task)break;
        travel(0,true);p.car=9;p.paint=1;lineUp(true);p.marketDemo=true;p.kit=p.livery=0;world.orderCar(9);
        p.fest=2;leader='';convoyStage=0;task={end:clock()+180000,back:false};
        mark(5);signal();go('horn');return;
      case 'photo':return photoMenu();
      case 'snap':
        if(p.inside||at(13)>34)return toast('Соберитесь на базарной площади');
        if(await load('camera',{},true)){
          if(banquet.camera<clock()+1000)return toast('Фотограф готовит камеру. Попробуй через полминуты.');
          member=true;dismissToast();close();p.feastCamera=photoAt=banquet.camera;signal()
        }return;
      case 'dance':return dance();
    }
    toast('Сначала закончи текущее дело и выйди на улицу');
  }
  function tick(){
    // A public sprint has its own agreed time of day. The village clock
    // keeps advancing and its current event resumes on return.
    const t=clock(),e=live.festival?.driving?null:event();
    p.blackout=e===events[1];p.nightFog=e===events[2];
    const u=phase()/60000;
    const ramp=x=>{const a=Math.max(0,Math.min(1,x));return a*a*(3-2*a)};
    p.valleyMist=p.nightFog?ramp(Math.min(u-45,51-u)/2.5):0;
    p.powerLoss=p.blackout?ramp(Math.min(u-25,29-u)*6):0;
    if(announced!==(e||null)){
      if(announced!==undefined&&!opened()&&e)toast(e[2]+' · '+e[3]);
      announced=e||null;
    }
    if(round)rhythm();
    if(task){
      if(p.car!==9||!p.marketDemo||p.fest!==2||t>=task.end){dropPrank(false,true);return}
      if(!task.back&&at(5)<22){task.back=true;mark(0);toast('Свидетели увидели! Возвращайся на базар.')}
      else if(task.back&&at(0)<21){dropPrank(true);return}
    }else if(p.fest&&p.car<0)decorate(false);
    if(t<nextCue)return;
    nextCue=t+180;
    if(!photoAt&&at(13)<34&&!p.inside&&!opened()){
      const invite=live.people.find(q=>q.feastCamera>t&&q.feastCamera>lastShot&&Math.hypot(q.x-p.x,q.z-p.z)<32&&!q.stale);
      if(invite){member=false;photoAt=invite.feastCamera}
    }
    if(photoAt){hint('Общее фото　'+Math.max(1,Math.ceil((photoAt-t)/1000)));return}
    if(task){hint((task.back?'Вернись к свадьбе':'Угон · до отеля')+'　'+Math.ceil((task.end-t)/1000)+' с');return}
    if(leader){
      const car=procession().find(q=>q.pid===leader);
      if(car){
        const d=Math.hypot(p.x-car.x,p.z-car.z);
        const dir=Math.atan2(car.z-p.z,car.x-p.x)-p.a;
        hint(['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(dir*4/Math.PI)+8)%8]+'　'+(car.name||'Ведущий')+' · '+Math.round(d)+' м');return
      }
      leader='';toast('Ведущий покинул колонну');
    }
    if(convoyStage===1&&at(ride[2])<19){convoyStage=2;waypoint()}
    else if(convoyStage===2&&at(0)<19){convoyStage=0;mark(null);ride=null;go('horn');toast('Кортеж прибыл! Гости ждут в кругу.')}
    hideCue();
  }
  // The counter faces away from the shops and stays off the road.
  p.fairBlock=(x,z,r=0)=>{
    if(!stall?.visible||Math.abs(x-.3)>4||Math.abs(z-11.4)>4)return false;
    const a=x-.3,b=z-11.4;
    return Math.abs(a*.675+b*.738)<1.66+r&&Math.abs(-a*.738+b*.675)<.45+r;
  };
  return {act,tick,beforeDraw,afterDraw,atFair:()=>stall?.visible&&p.car<0&&!p.ride&&!p.inside&&Math.hypot(p.x-.3,p.z-11.4)<5.6};
};
