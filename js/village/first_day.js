/* «Первый день» — самостоятельный маршрут на сцене села. */
window.FirstDay = {
  mount(ctx) {
    const {S,V,T,renderer,hero,quality,season,resize,setView,placeHero,useSpot,hideHint,toast}=ctx;
    let cleanup;
    const tg=window.KubachiTG, cloud=window.KubachiCloud;
    let challenge=tg?.goal||0;
    const people=KubachiPeople(T,hero);
    if(people){
      S.cast=KubachiCast(T,people);
      S.cast.install(S.region);
    }
    function changeLook(id){
      const k=['murad','timur'].indexOf(id);
      if(k>=0)ctx.kazRemove();
      people?.choose(k);ctx.updKazBtn();
      if(k<0)S.changeLook?.(id);
    }
    const key = 'kubachi.first-day.v1';
    const items = [['Герань',60],['Ковёр',100],['Фонари',140],['Гирлянда',180],['Чеканный кувшин',220],['Сундук',260],['Картина',310],['Верстак',390]];
    const routes = [
      { name:'Улица мастеров', stage:1, length:180, reward:100 },
      { name:'Базарная площадь', stage:2, length:240, reward:150 },
      { name:'По крышам', stage:5, length:300, reward:220 },
      { name:'Школьный двор', stage:3, length:270, reward:175 },
      { name:'Комбинат и крыши', stage:4, length:290, reward:200 },
      { name:'Вечер у башни', stage:6, length:320, reward:235 },
      { name:'Свадебный двор', stage:7, length:340, reward:250 },
      { name:'Серпантин над облаками', stage:8, length:360, reward:270 },
      { name:'Двор отеля', stage:9, length:380, reward:290 },
      { name:'Зимние Кубачи', stage:10, length:400, reward:310 },
      { name:'Ночь над селом', stage:11, length:420, reward:330 }
    ];
    let data = { silver:0, bought:[], wins:[], tower:false, hotel:false, dance:0,records:[],splits:[],pattern:false,paints:[0],color:0,look:'',feast:false,days:0,lastDay:null };
    let memory = false, mode, run, poll, activeRoute, audio;
    const sfx = V.runnerUI.sound({audio:()=>audio,bus:()=>audio?.destination});
    try { Object.assign(data, cloud?.active?cloud.initial:JSON.parse(localStorage.getItem(key))); } catch { memory = true; }
    function save() {
      if(cloud?.active){cloud.queue(data);return;}
      try { localStorage.setItem(key, JSON.stringify(data)); } catch { memory = true; }
    }
    const el = document.createElement('div');
    el.id = 'day';
    document.body.append(el);
    const runRoot = document.createElement('div');
    runRoot.id = 'dayRun';
    document.body.append(runRoot);
    hideHint();
    const btn = (id,label,cls='sub',disabled=false) =>
      '<button data-go="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
    const row = (...buttons) => '<div class="row">'+buttons.join('')+'</div>';
    const wallet = () => '<span class="coin" title="Серебро">'+KubachiShell.icon('medal')+'<b>'+data.silver+'</b></span>';
    const warning = () => memory ? '<p>Сохранение недоступно. Прогресс действует до закрытия игры.</p>' : '';
    function panel(next,html,view) {
      if(S.circle)S.circle.cleanup();
      if(cleanup){cleanup();cleanup=null;}
      if(next!=='walk'){S.roofs?.stop();S.farm?.close();}
      mode = next;
      S.talkHidden=next==='meet'||next==='site'||next==='balcony';
      if(S.mode==='walk')hero.root.visible=!S.talkHidden;
      S.firstDayBlocked = !['walk','dance'].includes(mode);
      document.body.classList.toggle('day-lock',S.firstDayBlocked);
      document.body.classList.toggle('day-dance',mode==='dance');
      el.className = view ? 'story' : '';
      el.dataset.mode = next;
      S.cover=next==='title';
      S.journal=['board','settings'].includes(next);
      if(S.cover && S.rid==='kubachi'){
        S.region.camera.views.arrival={pos:[90,2.6,-11],target:[64,1.3,-16],fov:55};
        view='arrival';
      }
      if(view==='p1'&&S.rid==='kubachi'){
        S.region.camera.views.journal={pos:[-33,21,27],target:innerWidth<720?[-15,8,-9]:[-19,8,-9],fov:36};
        view='journal';
      }
      if (view) setView(view,false);
      el.innerHTML = html;
      KubachiShell.decorate(next,el);
      const backModes=['family','online','settings','board','town','garage','looks','runs','places','brief','friends','album','meet','result'];
      tg?.back(backModes.includes(next)?back:null);
    }
    const jobs=KubachiCourier.jobs;
    const paints=[['Заводской',null],['Бирюза','#11978e'],['Перламутр','#f9f6ef'],['Графит','#414b60'],['Вишня','#b72146'],['Старое золото','#c99645']];
    const gold=i=>!!data.records[i]&&data.records[i]<=jobs[i].gold;
    const medals=()=>jobs.filter((_,i)=>gold(i)).length;
    const canPaint=i=>i===5?medals()===jobs.length:data.paints.includes(i);
    function ping(){
      if(!window.AudioContext)return;
      audio ||= new AudioContext();
      audio.resume().catch(()=>{});
      const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
      osc.frequency.setValueAtTime(660,t);osc.frequency.setValueAtTime(990,t+.065);
      gain.gain.setValueAtTime(.045,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.26);
      osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.27);
    }
    const {icon}=KubachiShell;
    const photoButton=()=>'<button class="tag snapshot" data-go="photo" title="Открытка" aria-label="Открытка">'+icon('photo')+'</button>';
    function signal(){
      if(mode!=='walk'||S.busy||S.mode!=='drive')return;
      town.honk();
    }
    window.addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)signal();});
    const walkBar=()=>row(btn('back',icon('board')+'Дневник','tag'),photoButton(),'<button data-go="rescue" class="tag snapshot" title="Выбраться (R)" aria-label="Выбраться">'+icon('rescue')+'</button>','<button data-go="signal" class="tag snapshot" aria-label="Сигнал" title="Сигнал (H)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffdb91" stroke-width="1.8"><path d="M3 10h4l6-5v14l-6-5H3zM16 9q3 3 0 6M19 6q6 6 0 12"/></svg></button>',wallet())+'<button hidden data-go="town-route" class="town-guide tag"></button>';
    const town=S.town=KubachiTown({ctx,people,btn,row,el,panel,data,save,ping,wallet,mode:()=>mode,walkBar,home,craft,board});
    S.roofs=KubachiRoofs({ctx,btn,row,wallet,panel,walkBar,data,save,ping,el});
    const mystery=KubachiMystery.create({ctx,btn,row,el,panel,wallet,data,save,ping,board,result});
    S.farm=KubachiHomestead({ctx,data,save,ping,items,el,panel,walkBar,studio,mode:()=>mode});
    const family=KubachiFamily({data,town,btn,row,panel,wallet,save,ping,craft,dance,walk,toast});
    const story=KubachiStory(data,town.memory.remember,save);
    let resumeHere=null;
    const circle=KubachiCircle({ctx,people,story,data,el,save,ping,panel,award,town,tg,
      goBack(){if(resumeHere){const prev=resumeHere;resumeHere=null;openMap('board',prev)}
        else if(S.rid==='kubachi'&&S.mode==='walk'&&walkOrigin){walkOrigin=false;panel('walk',walkBar())}
        else board()}});
    let walkOrigin=false;
    setInterval(()=>{
      if(mode!=='walk')return;
      let near=el.querySelector('.circle-near');
      const w=S.region.places?.wedding;
      const area=S.rid==='kubachi'&&S.mode==='walk'&&!S.course&&!S.busy&&!S.sport&&!S.view&&!S.inShop&&!S.sitting&&!S.paused&&!S.climb&&!S.dance&&!S.treat&&!S.zip&&!S.farm.active&&!S.roofs?.active&&(
        w&&Math.hypot(S.px-w.x,S.pz-w.z)<14?'yard':S.level==='top'?'tower':Math.hypot(S.px-15,S.pz+7)<11?'square':null);
      if(!area){near?.remove();return}
      if(!near)near=el.appendChild(document.createElement('button'));
      near.className='circle-near tag';near.dataset.go='circle-'+area;
      near.textContent=({square:'Заглянуть в магазины',tower:'Тайник у башни',yard:'К пальтарам'})[area]+' ›';
    },350);
    let stroll=0;
    setInterval(()=>{
      if(mode==='walk'&&!S.paused&&!S.busy&&!S.course&&!S.farm.active&&!S.sport&&!S.dance&&S.rid==='kubachi'&&(S.walking||S.mode==='drive')){
        if(++stroll>=24){stroll=0;family.surprise()}
      }
    },1000);
    const online=S.online=cloud&&window.KubachiOnline({ctx,people,data,save,panel,board,btn,row,el,wallet,cloud});
    function photo(){
      if(S.onPhoto||document.getElementById('souvenir'))return;
      const room=mode==='home', here=mode;
      if(!room&&(S.busy||S.paused||S.zip||S.climb||S.dance||S.golf)){
        toast('Сначала закончи действие.',1700);return;
      }
      const subtitle=S.farm.active?'Мой дом':here==='balcony'?'С балкона гостевого дома':room?'Мой дом':here==='result'?'На свадьбе':S.rid==='hotel'?'Горный отель':S.rid==='serpentine'?'Серпантин':S.level==='top'?'С башни':S.mode==='drive'?'В дороге':'Прогулка по селу';
      const capture=()=>{
        if(mode!==here)return;
        const rect=room?el.querySelector('.room-window').getBoundingClientRect():null;
        KubachiPostcard({renderer,S,subtitle,rect,ping});
      };
      if(room){cleanup.render();capture();}
      else S.onPhoto=capture;
    }
    // Номер календарного дня в локальном часовом поясе, без зависимости от перевода часов.
    const dailyGoals=[
      ['job0','Доставь чуду за 15 с',15],
      ['run1','Пробеги 240 м по базару',1],
      ['job1','Донеси ключ за 16 с',16],
      ['craft','Сделай брошь без ошибок',40],
      ['job2','Довези мячи за 21 с',21],
      ['dance','Попади в ритм 6 раз',6],
      ['job3','Пройди серпантин за 38 с',38]
    ];
    function daily(){
      const d=new Date(),day=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
      const [id,label,goal]=dailyGoals[day%dailyGoals.length];
      return {day,id,label,goal,done:data.lastDay===day};
    }
    function dailyLine(){
      if(!data.feast)return '';
      const q=daily();
      return '<div class="challenge"><small>Испытание дня · '+data.days+' ✓</small>'+
        (q.done?'<p>+150 ✦ получено. Новое задание завтра.</p>':btn(q.id,q.label+'<b>+150 ✦</b>','item'))+
        (data.days<7?'<p>Выполни испытания в 7 разных дней и получи кубок для дома.</p>':'<p>Кубок уже в гостиной!</p>')+'</div>';
    }
    let bonusText='';
    function award(id,value){
      const q=daily();
      if(!data.feast||q.done||q.id!==id||(id.startsWith('job')?value>q.goal:value<q.goal))return;
      data.silver+=150;data.days++;data.lastDay=q.day;
      bonusText=' Испытание дня пройдено! Ещё +150 ✦.'+(data.days===7?' Кубок ждёт дома!':'');
    }
    function title(){
      const played=!!(story.count||town.visits.played||town.memory.count||data.town.count||data.town.order||data.look||data.records.length||data.pattern||data.wins.length||data.silver||data.bought.length||data.farm.harvest||data.farm.beds[0]);
      panel('title',KubachiShell.title(played),'wedding');
    }
    let settingsBack='title';
    function settings(){
      if(mode!=='settings')settingsBack=mode||'title';
      panel('settings',row(btn(settingsBack,'‹ Назад','tag'),wallet())+
        '<article class="board"><small>Кубачи</small><h2>Настройки</h2>'+
        (cloud?'<p data-cloud>'+cloud.label+'</p>'+(cloud.conflict?'<p>Выбери, какой прогресс оставить. Вторая версия будет заменена.</p>'+row(btn('cloud-remote','С сервера'),btn('cloud-local','С устройства')):''):'')+
        (ctx.quality==='high'?btn('detail','Графика<b>'+ctx.live.preset+'  ⇄</b>','item'):'')+
        (ctx.quality==='high'?'<p>'+({'Ультра':'Больше деталей и более плавные края. Требуется мощная видеокарта.','Высокая':'Чёткая картинка с постоянным разрешением сцены.','Баланс':'Разрешение меняется в зависимости от нагрузки.'})[ctx.live.preset]+'</p>':'')+
        btn('weather','Погода<b>'+ctx.live.weather.label+'  ⇄</b>','item')+
        '<div class="town-line">Управление</div><p>WASD или джойстик для движения. Shift для разбега, пробел для прыжка. На телефоне потяни джойстик до края для бега. За рулём поворачивай стрелками слева, справа держи ↑ для газа или ↓ для торможения и заднего хода.</p><p>F для действия, C для смены камеры. Застрял? Нажми R или круглую стрелку рядом с камерой. Поворачивай вид пальцем или клавишами Q и E.</p>'+
        row(btn(settingsBack,'Готово','main'))+'</article>','p1');
    }
    function nextErrand(){
      const next=jobs.findIndex((j,i)=>!data.records[i]);
      if(!story.q.end)return ['circle-next',story.next[0]];
      if(next>=0)return ['job'+next,jobs[next].name];
      if(!data.wins.some(Boolean))return ['runs','Убежать от пальтара'];
      if(!data.pattern)return ['craft','Брошь для невесты'];
      if(!data.dance)return ['dance','Лезгинка'];
      return data.feast?['circle-yard','Праздник продолжается']:['feast','К свадебному столу'];
    }
    function board(){
      resumeHere=null;walkOrigin=false;
      const total=jobs.length+4, count=Number(!!story.q.end)+data.records.filter(Boolean).length+Number(data.wins.some(Boolean))+Number(!!data.pattern)+Number(data.dance>0);
      const quests=[!data.tower&&'на башню',!data.hotel&&'в отель'].filter(Boolean);
      const task=(id,name,ok,value)=>btn(id,'<span>'+(ok?'✓  ':'')+name+'</span><b>'+value+'</b>','item'+(ok?' solved':''));
      panel('board',row(btn('title','‹ Меню','tag'),btn('settings','Настройки','tag'),wallet())+
        '<article class="board hub"><small>К свадьбе · '+count+' из '+total+'</small>'+
        '<h2>'+(data.feast?'После свадьбы':count===total?'Всё готово!':'До свадьбы один день')+'</h2>'+
        '<div class="meter"><i style="width:'+count*100/total+'%"></i></div>'+
        '<button class="circle-quest" data-go="campaign"><span>'+(story.q.end?'Застёжка найдена · 8 / 8':'Пропавшая застёжка · '+story.count+' / 8')+'</span><b>'+nextErrand()[1]+'</b><em>›</em></button>'+
        (count===total||data.feast?btn('feast',data.feast?'Вспомнить свадьбу':'К свадебному столу  ·  +500 ✦','main feast'):'')+
        task('geo','Карта Кубачи',false,'14 мест · 3D')+
        task('circle-yard','Свадебный двор',story.q.prank,'Пальтары')+task('circle-doors','Магазины',false,'В сумке · '+story.q.bag.reduce((a,b)=>a+b,0))+
        (online?task('net-list','Друзья в Telegram',false,'В гости')+'<small data-cloud>'+cloud.label+'</small>':'')+
        task('family-book',family.title,false,'Семья')+dailyLine()+task('dance','Лезгинка на свадьбе',data.dance,'до +90 ✦')+task('town-book','Все жители',false,'В гости')+task('town-friends','Соседи',false,town.memory.hint)+KubachiMystery.titles.map((name,i)=>task('case'+i,name,mystery.book.solved[i],mystery.book.open[i]?'Продолжить':'до 180 ✦')).join('')+
        jobs.map((j,i)=>task('job'+i,j.name,data.records[i],data.records[i]?(gold(i)?'★ ':'')+data.records[i].toFixed(1)+' с':'+'+j.reward+' ✦')).join('')+
        task('craft','Брошь для невесты',data.pattern,town.memory.friend(1)?'до +225 ✦':'до +180 ✦')+
        task('runs','Убежать от пальтара',data.wins.some(Boolean),data.wins.filter(Boolean).length+' / '+routes.length)+
        (quests.length?'<p>За первый визит '+quests.join(' и ')+' получишь '+(quests.length>1?'по ':'')+'120 серебра.</p>':'<p>Башня и отель открыты ✓</p>')+warning()+
        btn('home','<span>Мой дом</span><b>'+S.farm.goal+'</b>','item farm-task')+
        row(btn('walk','Гулять по селу '+icon('next'),'main'),btn('roof','На крыши','sub'))+'</article>','p1');
    }
    function runs(){
      panel('runs',row(btn('board','‹ Задания','tag'),wallet())+
        '<article class="board"><small>11 забегов</small><h2>Пальтар уже близко!</h2><p>Уйди от погони на любом маршруте, чтобы успеть на свадьбу.</p>'+
        routes.map((r,i)=>btn('run'+i,(data.wins[i]?'✓ ':'')+r.name+' · '+r.length+' м<b>+'+r.reward+' ✦</b>','item')).join('')+'</article>','wedding');
    }
    function feast(){
      const first=!data.feast;
      if(first){data.silver+=500;data.feast=true;save();ping();}
      result('Финал · Свадебный двор',first?'За тебя! +500 ✦':'За тебя!',
        'Невеста приколола брошь. Тренер уже в кругу, фотограф ловит кадр. Амин подмигнул и положил тебе на тарелку десятое чуду. «Без тебя бы точно не успели!»',
        row(btn('circle-yard','В круг','main'),btn('home','Домой'),btn('board','Дневник')));
      const w=S.region.places.wedding, y=S.region.ground(w.x,w.z);
      const bits=new T.InstancedMesh(new T.PlaneGeometry(.10,.18),new T.MeshBasicMaterial({side:T.DoubleSide}),200);
      const obj=new T.Object3D(),colors=[0xffc042,0xf04855,0x40ccc4,0xfff6de];
      const flakes=Array.from({length:bits.count},(_,i)=>{
        bits.setColorAt(i,new T.Color(colors[i%4]));
        return {x:w.x+(Math.random()-.5)*14,z:w.z+(Math.random()-.5)*12,y:3+Math.random()*10,v:1+Math.random()*1.6};
      });
      bits.frustumCulled=false;ctx.scene.add(bits);
      let t=0;
      S.confetti=dt=>{
        t+=dt;
        flakes.forEach((f,i)=>{
          f.y-=dt*f.v;
          if(f.y<.1)f.y=11;
          obj.position.set(f.x+Math.sin(i+t*1.7),y+f.y,f.z+.7*Math.cos(i+t*2.2));
          obj.rotation.set(t*f.v+i,i+t*3,t+i);obj.updateMatrix();
          bits.setMatrixAt(i,obj.matrix);
        });
        bits.instanceMatrix.needsUpdate=true;
      };
      cleanup=()=>{
        S.confetti=null;ctx.scene.remove(bits);bits.geometry.dispose();bits.material.dispose();bits.dispose?.();
      };
    }
    function job(i){
      if(i===1&&!story.q.found&&!data.records[1]&&!mystery.book.solved[0])return mystery.start(0);
      const j=jobs[i],record=data.records[i];
      panel('brief',row(btn('board','‹ Задания','tag'),wallet())+
        '<article class="board"><small>'+j.person+'</small><h2>'+j.name+'</h2><p>'+j.line+'</p><p>'+j.hint+'</p>'+
        '<p>'+(j.foot?'Джойстик или WASD.':'Повороты стрелками слева, газ и тормоз справа. На клавиатуре — WASD.')+' Следуй за золотой стрелкой.</p>'+
        '<p>Финиш +'+j.reward+' ✦ · За '+j.par+' с или быстрее ещё +60 ✦<br>★ Золото за '+j.gold+' с'+(record?'<br>Личный рекорд — '+record.toFixed(1)+' с':'')+'</p>'+
        row(btn('course'+i,j.foot?'Побежали!':'Поехали!','main'),j.foot?btn('looks','Образы','sub',!S.changeLook):btn('garage','Гараж'))+'</article>',j.view);
    }
    function course(i){
      const j=jobs[i];
      ping();
      panel('walk','<div class="course-top">'+btn('quit','Выйти','tag')+
        '<div class="route-card"><div class="route-label"></div><div class="meter"><i class="route-fill"></i></div></div>'+
        '<span class="route-time">0.0 с</span></div><div class="guide"><span class="route-arrow">↑</span><span class="route-dist"></span></div><div class="pace"></div><strong class="route-count">3</strong>');
      KubachiCourier.begin({...ctx,el,ping,splits:data.splits[i]},i,(ok,t,splits,bonus=0)=>{
        if(!ok)return job(i);
        const reward=j.reward+bonus+(t<=j.par?60:0), record=!data.records[i]||t<data.records[i];
        const newGold=!gold(i)&&t<=j.gold;
        if(record||t===data.records[i]){data.records[i]=t;data.splits[i]=splits;}
        data.silver+=reward;town.earn();award('job'+i,t);save();ping();
        result(j.name+' · '+t.toFixed(1)+' с',(t<=j.gold?'★ Золото!':record?'Новый рекорд!':'Успели!')+' +' +reward+' ✦',j.ending+(j.cargo?' За сохранность груза +'+bonus+' ✦.':'')+
          (newGold&&medals()===jobs.length?' В гараже открылась краска «Старое золото»!':t<=j.par?' В награду вошёл бонус за скорость.':' Пройди за '+j.par+' с и получишь ещё 60 серебра.'),
          row(story.q.end?btn('campaign',nextErrand()[1],'main'):i===1&&story.q.found&&!story.q.clasp?btn('circle-tower','К тайнику','main'):btn('board','Задания','main'),btn('course'+i,'Ещё раз'),btn('home','Домой')));
      });
    }
    function craft(order=false){
      panel('craft',row(btn('board','‹ Задания','tag'),wallet())+
        '<article class="board workshop"><small>Мастерская · Серебро</small><h2>'+(order?'Семейный заказ':'Брошь для невесты')+'</h2><p>Веди пальцем по золотым точкам или нажимай на них по очереди. Замкни лепесток, чтобы проявился весь узор.</p>'+
        '<svg class="engrave" viewBox="-120 -120 240 240"></svg><div class="craft-note"></div></article>','tower_near');
      cleanup=KubachiEngrave(el,ping,bonus=>{
        if(order){
          const income=140+bonus+family.order();
          data.pattern=true;data.silver+=income;town.earn();award('craft',bonus);save();
          result('Семейная мастерская','Заказ готов! +'+income+' ✦','Покупатель забрал изделие. Доход уже в кошельке.',
            row(btn('family-shop','В мастерскую','main'),btn('board','Дневник')));
          return;
        }
        const extra=story.q.blank&&!data.pattern?110:0;
        story.q.blank=false;
        const gift=(town.memory.friend(1)?45:0)+extra;
        data.pattern=true;data.silver+=140+bonus+gift;town.earn();award('craft',bonus);save();
        result('Мастерская','Брошь готова! +'+(140+bonus+gift)+' ✦','Один экземпляр для невесты, второй для твоей гостиной. За точность — '+bonus+' серебра.'+(extra?' За чистое серебро +110 ✦.':'')+(gift>extra?' Ахмед добавил 45 ✦ за дружбу.':''),
          row(story.q.clasp?btn('circle-yard','На свадьбу','main'):btn('home','Посмотреть дома','main'),btn('board','Задания')));
      });
    }
    function home(){S.farm.go();}
    function studio(){
      panel('home',row(btn('home','‹ Мой двор','tag'),photoButton(),wallet())+
        '<div class="room-window"></div>'+
        '<article class="board house-controls"><small>Мой дом · '+data.bought.length+' / '+items.length+'</small>'+
        '<p>Потяни, чтобы повернуть · Подарки соседей '+data.town.trust.filter(n=>n>=2).length+' / 3</p><div class="furnish">'+
        items.map(([name,price],i)=>btn('buy'+i,name+'<b>'+(data.bought.includes(i)?'✓':price+' ✦')+'</b>','item',data.bought.includes(i)||data.silver<price)).join('')+
        '</div>'+warning()+'</article>');
      cleanup=KubachiHouse({...ctx,data,el});
    }
    const stock=()=>KubachiGarage.find(a=>a[0]===S.carId);
    function repaint(){
      const hex=paints[data.color][1]||stock()[2];
      ctx.getCar()?.setColor?.(hex);
    }
    // Ставим объект по центру свободной от карточки части кадра.
    function preview(car){
      const cam=ctx.camera, view=S.view.v;
      const fit=()=>{
        const card=el.querySelector('article').getBoundingClientRect(),bar=el.querySelector('.row').getBoundingClientRect();
        const w=innerWidth,h=innerHeight,side=w/h>=1.2;
        const fw=side?card.x:w,fh=(side?h:card.y)-bar.bottom;
        cam.setViewOffset(w,h,(w-fw)/2,h/2-bar.bottom-fh/2,w,h);
        const distance=(size)=>size*h/(2*Math.tan(Math.PI*view.fov/360));
        if(car){
          const c=S.region.carSpawn,a=c.ry+.84;
          const cycle=ctx.getCar()?.cycle;
          const d=Math.max(distance(cycle?2.8:5.3)/fw,distance(cycle?2.2:3.55)/Math.max(1,fh),cycle?3.35:5.6);
          view.pos=[c.x+d*Math.sin(a),view.target[1]+.34*d,c.z+d*Math.cos(a)];
        }else{
          view.pos[2]=view.target[2]+Math.max(3.35,distance(2.50)/Math.max(1,fh),distance(1.65)/fw);
        }
      };
      fit();
      const observer=new ResizeObserver(fit);
      observer.observe(el);observer.observe(el.querySelector('article'));
      cleanup=()=>{observer.disconnect();cam.clearViewOffset();};
    }
    function garage(){
      const c=S.region.carSpawn;
      ctx.driver().teleport(c);
      const y=S.region.ground(c.x,c.z);
      S.region.camera.views.garage={pos:[c.x,y+4,c.z+8],target:[c.x,y+.75,c.z],fov:47};
      panel('garage',row(btn('board','‹ Задания','tag'),wallet())+
        '<article class="board"><small>Гараж · '+stock()[1]+'</small>'+
        '<div class="fleet-grid">'+KubachiGarage.map(([id,name],i)=>btn('car'+i,name,S.carId===id?'main':'sub')).join('')+'</div>'+
        '<p>Цвет · '+paints[data.color][0]+'</p><div class="swatches">'+
        paints.map(([name,hex],i)=>btn('paint'+i,'<i style="background:'+(hex||stock()[2])+'"></i>'+(data.color===i?'✓':canPaint(i)?'Взять':i===5?'★':'90 ✦'),'paint',!canPaint(i)&&(i===5||data.silver<90))).join('')+'</div>'+
        '<p>★ '+medals()+' из 4 · '+(canPaint(5)?'«Старое золото» открыто':'Собери 4 звезды, чтобы открыть «Старое золото»')+'</p>'+
        row(btn('ride',ctx.getCar()?.cycle?'На велосипед':'За руль','main'),btn('looks','Образы','sub',!S.changeLook))+'</article>','garage');
      preview(true);
    }
    function looks(){
      const x=12,z=-6;
      placeHero(x,z,.1,Math.PI);
      S.region.camera.views.portrait={pos:[x+.32,S.py+1.32,z+4.25],target:[x,S.py+1.05,z],fov:46};
      panel('looks',row(btn('board','‹ Задания','tag'),wallet())+
        '<article class="board"><small>Выбери персонажа</small><div class="furnish">'+
        (people?[{id:'murad',name:'Мурад'},{id:'timur',name:'Тимур'}]:[]).concat(HeroLooks.LIST).map(l=>btn('look-'+l.id,l.name,'item'+(l.id===(data.look||HeroLooks.DEFAULT)?' selected':''))).join('')+
        '</div>'+row(btn('walk','Гулять','main'),btn('garage','Гараж'))+'</article>','portrait');
      preview(false);
    }
    function ride(){
      walk();
      const d=ctx.driver();
      d.heroIn(hero,{instant:true});S.mode='drive';S.px=d.S.x;S.py=d.S.y;S.pz=d.S.z;
      document.body.classList.add('drive');ctx.snap();
      toast(matchMedia('(pointer:coarse)').matches?'← → Руль · ↑ Газ · ↓ Тормоз и назад':ctx.getCar()?.cycle?'Педали — W · Звонок — H · Тормоз — S':'Газ — W · Тормоз — S · Сигнал — H',2800);
    }
    function result(label,heading,body,actions) {
      body+=bonusText;bonusText='';
      panel('result',row('<span class="tag">Первый день</span>',wallet())+'<article><small>'+label+'</small><h2>'+heading+
        '</h2><p>'+body+'</p>'+warning()+actions+'</article>','wedding');
    }
    function startRun(i) {
      activeRoute = i;
      const route = routes[i];
      result('Забег · '+route.length+' м',route.name,'Смахивай влево и вправо, чтобы сменить дорожку. Вверх — прыжок, вниз — подкат. На компьютере играй стрелками.',
        row(btn('start','Старт · '+route.length+' м','main'),btn('runs','Назад')));
    }
    async function race() {
      const i = activeRoute, route = routes[i];
      panel('race','<div class="goal"><span>На старт…</span><div class="meter"><i></i></div></div>');
      const label = el.querySelector('span'), meter = el.querySelector('i');
      S.paused = true;
      V.weddingSong?.pause();
      function restore() {
        cancelAnimationFrame(poll);
        runRoot.replaceChildren();
        run = null;
        S.paused = false;
        resize();
      }
      let won = false;
      function finish(r) {
        restore();
        const d = Math.max(0,Math.min(route.length,r.dist));
        const reward = won ? route.reward + Math.min(50,r.coins) : 0;
        if (won) {
          data.silver += reward;town.earn();award('run'+i,1);
          data.wins[i] = Math.max(data.wins[i] || 0,1,r.coins);
          save();
        }
        result(route.name+' · '+d+' м',won?'Оторвались! +'+reward+' ✦':'Пальтар догнал!',
          won?'За финиш — '+route.reward+', за монеты — ещё '+(reward-route.reward)+'. Загляни домой и выбери что-нибудь для гостиной.':
          'До финиша осталось '+(route.length-d)+' м. Сначала обходи препятствия, потом собирай монеты.',
          row(won&&story.q.end?btn('campaign',nextErrand()[1],'main'):won?btn('home','Домой','main'):btn('start','Ещё раз','main'),btn('board','Задания')));
      }
      try {
        if (window.AudioContext) {
          audio ||= new AudioContext();
          audio.resume().catch(()=>{});
        }
        const api = await V.runner.open({ THREE:T,renderer,hero,quality,season,named:true,root:runRoot,sfx,routeDistance:true,onClose:finish },
          {auto:true,stage:route.stage,tut:false});
        run = api;
        function watch() {
          if (!run) return;
          const s = run.state();
          const left = Math.max(0,route.length-s.dist);
          label.textContent = 'До финиша · '+left+' м';
          meter.style.width = (100*(1-left/route.length))+'%';
          if (s.mode==='over'||(!left && s.mode==='run')) {
            won = !left && s.mode==='run';
            run.close();
          } else poll = requestAnimationFrame(watch);
        }
        watch();
      } catch (err) {
        console.error(err);
        V.runner.close();
        restore();
        result('Забег','Не удалось начать','Попробуй ещё раз или прогуляйся по селу.',row(btn('board','К заданиям','main')));
      }
    }
    function walk() {
      setView(null);
      const sp = S.region.spawn;
      placeHero(sp.x,sp.z,sp.ry,sp.ry);
      S.pitch = sp.pitch || 0;S.pitchT=0;
      panel('walk',walkBar());
      toast(matchMedia('(pointer: coarse)').matches?'Слева — движение, справа — поворот камеры':'Пробел — прыжок · Shift — бег · F — действие · C — вид',3200);
    }
    function dance(partner=null) {
      const spot = S.region.spots.find(s => s.id==='wedding_dance');
      setView(null);
      panel('dance','<span class="tag">Лезгинка · '+(challenge?'Цель — '+(challenge+1):'+10 за попадание')+'</span>');
      S.lastDance = null;
      useSpot(spot);
      if(partner&&S.dance){
        const w=S.dance.W;
        w.dance.partner=w.cast.find(a=>a.id===partner.key)||w.dance.partner;
      }
      function watch() {
        if (S.dance) return requestAnimationFrame(watch);
        const hits = S.lastDance?.hits || 0;
        const earned = 10*Math.min(hits,9);
        data.silver += earned;if(hits)town.earn();award('dance',hits);
        data.dance = Math.max(hits,data.dance);if(hits>=4)story.q.danced=true;
        save();
        if(partner){
          const wedding=family.complete(hits);
          result('Семейная история',wedding?'Свадьба в Кубачи!':'Наш танец · '+hits,
            wedding?'Молодые открыли танец. На угощение ушло 120 ✦. Кольца теперь в гостиной.':
            (data.family.married?'Ещё один вечер вместе.':'Попробуйте снова. Для первого танца нужно четыре попадания.'),
            row(btn('family-love','К семье','main'),online?btn('net-list','Позвать друзей'):btn('board','Дневник')));
          return;
        }
        const verdict=!challenge?'Лезгинка':hits>challenge?'Победа!':hits===challenge?'Ничья':'Результат друга — '+challenge;
        result(verdict,'Попаданий — '+hits,'Заработано '+earned+' серебра. Лучший танец — '+data.dance+' попаданий.',
          row(btn('dance','Ещё танец','main'),btn('board','Дневник'))+
          (tg&&hits?row(btn('challenge','Вызвать друга в Telegram')):''));
      }
      watch();
    }
    function rescue(){
      if(mode!=='walk'||S.paused||S.busy||S.view||S.sport||S.dance||S.golf||S.look||S.inShop||S.sitting||S.climb||S.zip)return;
      if(S.course?.investigation && !S.course.hold){
        placeHero(12.3,-5.2,-2.23,-2.23);S.resetFeet=true;return;
      }
      if(S.course){toast('Чтобы начать маршрут заново, нажми «Выйти».');return;}
      if(S.farm?.locked)return;
      if(S.farm?.room){S.farm.rescue();toast('Ты у входа в комнату');return;}
      const d=ctx.driver(),c=d?.contacts;
      if(!c||S.level!=='ground'){
        if(S.mode==='drive'&&S.rid==='serpentine'&&d?.road){
          d.teleport(Math.max(3,Math.min(d.road.len-3,d.S.s-3*d.S.along)));
          ctx.snap();toast('Машина снова на дороге');return;
        }
        if(S.mode==='walk'){
          const p=S.region.spawn;S.level='ground';S.resetFeet=true;
          placeHero(p.x,p.z,p.ry,p.ry);toast('Ты у входа');return;
        }
        return;
      }
      for(const k in ctx.keys)ctx.keys[k]=false;
      ctx.ped.gas=ctx.ped.brk=false;
      if(S.mode==='drive'){
        const p=c.onRoad(S.px,S.pz,d.S.ry,d.cfg);
        if(!p){toast('Свободного места рядом нет. Выйди из машины.');return;}
        d.teleport(p);S.px=p.x;S.pz=p.z;S.py=d.S.y;S.yaw=p.ry;ctx.snap();
        toast('Машина снова на дороге');return;
      }
      if(S.mode!=='walk')return;
      const h=S.region;
      const best=c.nearFoot(S.px,S.pz,d.S,d.cfg,S.yaw)||h.spawn;
      S.roofs?.stop();S.resetFeet=true;S.followY=null;S.jumpQueued=false;
      placeHero(best.x,best.z,S.ang,S.yaw);
      toast('Снова на ногах');
    }
    window.addEventListener('keydown',e=>{if(e.code==='KeyR'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)rescue();});
    function returnToYard() {
      if (S.busy || S.paused || S.zip || S.dance || S.golf || S.climb || S.inShop || S.sitting || S.look || S.view || S.treat || S.course) {
        toast('Сначала закончи действие.',2200);
        return;
      }
      if(S.rid!=='kubachi')ctx.loadRegion('kubachi','start');
      if(S.mode==='drive'){
        ctx.heroToScene();S.mode='walk';document.body.classList.remove('drive');
      }
      const d=ctx.driver();
      d.teleport(S.region.carSpawn);d.S.mode='parked';
      for(const k in ctx.keys)ctx.keys[k]=false;
      ctx.ped.gas=ctx.ped.brk=false;
      S.level='ground';
      const w = S.region.places.wedding;
      placeHero(w.x,w.z+4,Math.PI,Math.PI);
      board();
    }
    function creditVisit(quest){
      if (!quest||data[quest]) return;
      data[quest]=true;
      data.silver+=120;
      save();
      return (quest==='hotel'?'Отель':'Башня')+' · +120 серебра!';
    }
    setInterval(() => {
      if (mode!=='walk'||S.course||S.busy||S.paused) return;
      const label=creditVisit(S.rid==='hotel'?'hotel':S.rid==='kubachi'&&S.level==='top'?'tower':null);
      if(!label)return;
      el.innerHTML=walkBar();
      toast(label,3000);
    },500);
    function openMap(from,origin){
        challenge=0;
        panel('geo','');
        ctx.mapPeople=people;
        S.geo=KubachiMap(ctx,el,(destination,here)=>{
          if(destination?.startsWith('circle-')){
            resumeHere=here;walkOrigin=false;return circle.click(destination.slice(7));
          }
          if(destination==='journal')return board();
          if(!destination)return from==='places'?S.roofs.click('places'):from==='board'?board():title();
          S.onFoot=true;
          if(S.rid!=='kubachi'&&destination!=='visit9')ctx.loadRegion('kubachi','start');
          if(S.mode==='drive'){
            ctx.heroToScene();S.mode='walk';document.body.classList.remove('drive');
            const d=ctx.driver();d.teleport(S.region.carSpawn);d.S.mode='parked';
          }
          S.roofs.click(destination);
        },creditVisit,origin);
        tg?.back(()=>S.geo?.back());
    }
    el.onclick = e => {
      let id = e.target.closest('button')?.dataset.go;
      if(id==='campaign')id=nextErrand()[0];
      if(id==='visit3')id='circle-yard';
      if(id==='visit7')id='circle-doors';
      if (!id) return;
      if(id.startsWith('circle-')){
        if(mode!=='circle'){resumeHere=null;walkOrigin=mode==='walk';}
        return circle.click(id.slice(7));
      }
      if(id==='geo-tower')return openMap('board',{choice:2});
      if(id==='geo')return openMap(mode);
      if(id==='reload')return location.reload();
      if(id.startsWith('family-'))return family.act(id.slice(7));
      if(id.startsWith('net-'))return online?.click(id.slice(4));
      if(id.startsWith('cloud-')){
        if(id==='cloud-local'&&cloud.conflict){
          return result('Конфликт сохранений','Заменить прогресс на сервере?',
            'На остальных устройствах будет открываться локальная копия из этого окна.',
            row(btn('cloud-replace','Заменить','main'),btn('settings','Отмена')));
        }
        return cloud?.resolve(id==='cloud-replace').catch(()=>toast('Сервер недоступен'));
      }
      if(id==='challenge')return tg?.share(S.lastDance?.hits);
      if(id!=='dance')challenge=0;
      if(mode==='settings'&&(id==='weather'||id==='detail')){
        if(id==='weather')ctx.live.weather.next();else ctx.live.cycleDetail();
        return settings();
      }
      if(id==='places'||id.startsWith('roof')||id.startsWith('visit'))return S.roofs.click(id);
      if(id.startsWith('case'))return mystery.click(id);
      if(id.startsWith('town'))return town.click(id);
      if(id==='signal')return signal();
      if(id==='rescue')return rescue();
      if(id==='quit')return S.course?.cancel();
      if(id==='runs')return runs();
      if(id.startsWith('job'))return job(+id.slice(3));
      if(id.startsWith('course'))return course(+id.slice(6));
      if(id.startsWith('paint')){
        const i=+id.slice(5);
        if(!canPaint(i)){
          if(i===5||data.silver<90)return;
          data.silver-=90;data.paints.push(i);
        }
        data.color=i;repaint();save();return garage();
      }
      if(id.startsWith('car')){
        ctx.setCar(KubachiGarage[Number(id.slice(3))][0]);repaint();return garage();
      }
      if(id.startsWith('look')&&id!=='looks'){
        if(!S.changeLook)return;
        data.look=id.slice(5);
        changeLook(data.look);save();return looks();
      }
      if (id.startsWith('run')) return startRun(Number(id.slice(3)));
      if (id.startsWith('buy')) {
        const i = Number(id.slice(3)), cost = items[i][1];
        if (data.bought.includes(i)||data.silver<cost) return;
        data.silver-=cost;
        data.bought.push(i);
        save();
        ping();return studio();
      }
      ({title,settings,board,home,studio,photo,craft,garage,looks,ride,feast,walk,back:returnToYard,dance,start:race})[id]?.();
    };
    const w = S.region.places.wedding;
    placeHero(w.x,w.z+4,Math.PI,Math.PI);
    repaint();
    if(data.look)changeLook(data.look);
    setInterval(()=>{
      if(mode!=='board')return;
      const goal=el.querySelector('.farm-task b');
      if(goal&&goal.textContent!==S.farm.goal)goal.textContent=S.farm.goal;
    },1000);
    window.addEventListener('keydown',e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
      if(mode==='title'&&e.key==='Enter'&&!e.target.closest('button'))el.querySelector('.start')?.click();
      if(e.key==='Escape')back();
    });
    function back(){
        if(mode==='online'||mode==='family')return board();
        if(mode==='result'){challenge=0;return board();}
        if(S.course?.investigation)return S.course.cancel();
        if(S.farm.locked)S.farm.action('dismiss');
        else if(mode==='meet')town.click('town-resume');
        else if(mode==='friends'||mode==='album')town.click('town');
        else if(mode==='settings')(settingsBack==='title'?title:board)();
        else if(mode==='board')title();
        else if(['town','garage','looks','runs','places','brief'].includes(mode))board();
    }
    if(cloud?.active&&!cloud.ready){
      memory=true;
      result('Связь с сервером','Прогресс не загружен',
        'Проверь интернет и открой игру из Telegram ещё раз. Временная игра не сохранится и не заменит твой профиль.',
        row(btn('reload','Повторить','main'),btn('title','Играть временно')));
    }else if(cloud?.conflict)settings();
    else if(cloud?.invitation)online.invitation();
    else if(challenge)result('Вызов друга · Лезгинка','Рекорд друга — '+challenge,
      'Нажимай «Хоп!» в такт музыке. Чтобы выиграть, набери больше попаданий за 12 секунд.',
      row(btn('dance','Принять вызов','main'),btn('title','Меню')));
    else if(tg?.chapter)circle.click(tg.chapter);
    else if(tg?.openMap)openMap('title');
    else title();
  }
};
