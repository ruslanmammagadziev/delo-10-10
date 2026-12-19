/* «Первый день» — самостоятельный маршрут на сцене села. */
window.FirstDay = {
  mount({ S, V, T, renderer, hero, quality, season, resize, setView, placeHero, useSpot, hideHint, toast }) {
    const key = 'kubachi.first-day.v1';
    const items = [['Герань',60],['Ковёр',100],['Фонари',140],['Гирлянда',180],['Чеканный кувшин',220]];
    const routes = [
      { name:'Улица мастеров', stage:1, length:180, reward:100 },
      { name:'Базарная площадь', stage:2, length:240, reward:150 },
      { name:'По крышам', stage:5, length:300, reward:220 }
    ];
    let data = { silver:0, bought:[], wins:[], tower:false, hotel:false, dance:0 };
    let memory = false, mode, run, poll, activeRoute, audio;
    const sfx = V.runnerUI.sound({audio:()=>audio,bus:()=>audio?.destination});
    try { Object.assign(data, JSON.parse(localStorage.getItem(key))); } catch { memory = true; }
    function save() {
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
    const wallet = () => '<span class="coin">'+data.silver+' серебра</span>';
    const warning = () => memory ? '<p>Сохранение недоступно. Прогресс действует до закрытия игры.</p>' : '';
    function panel(next,html,view) {
      mode = next;
      S.firstDayBlocked = !['walk','dance'].includes(mode);
      document.body.classList.toggle('day-lock',S.firstDayBlocked);
      document.body.classList.toggle('day-dance',mode==='dance');
      el.className = view ? 'story' : '';
      if (view) setView(view,false);
      el.innerHTML = html;
    }
    function title() {
      panel('title','<div class="hero"><h1>Кубачи</h1><div class="script">Первый день</div></div>'+
        '<article><small>Свадебный двор</small><h2>А ты быстро бегаешь?</h2>'+
        '<p>Пальтар уже за спиной! Продержись 180 метров, пока он тебя не поймал.</p>'+
        row(btn('run0','Убежать от пальтара','main'),btn('walk','Гулять'))+'</article>', 'wedding');
    }
    function board() {
      const quests = data.tower && data.hotel ? 'Башня и отель открыты ✓' :
        'За первое посещение '+[!data.tower && 'вершины башни',!data.hotel && 'отеля'].filter(Boolean).join(' и ')+' получишь по 120 серебра.';
      panel('board',row('<span class="tag">Кубачи</span>',wallet())+
        '<article class="board"><small>Первый день</small><h2>Куда дальше?</h2>'+
        routes.map((r,i) => btn('run'+i, (data.wins[i]?'✓ ':'')+r.name+' · '+r.length+' м<b>+'+r.reward+' ✦</b>','item')).join('')+
        btn('dance','Танец на свадьбе<b>до +90 ✦</b>','item')+
        '<p>'+quests+'</p>'+warning()+row(btn('home','Мой балкон','main'),btn('walk','Гулять'))+'</article>', 'p1');
    }
    function balcony() {
      const owns = i => data.bought.includes(i);
      const svg = '<svg viewBox="0 0 360 280" preserveAspectRatio="none">'+
        '<path fill="#673c2b" d="M0 0h16v280H0zM344 0h16v280h-16zM0 0h360v12H0zM0 222h360v58H0z"/>'+
        '<path stroke="#c68b55" stroke-width="7" stroke-dasharray="5 14" d="M0 233H360M0 246H360M0 259H360"/>'+
        '<path stroke="#e1a66f" stroke-width="7" d="M0 222H360"/>'+
        (owns(0)?'<path fill="#bc562e" d="M25 189h40l-6 30H31z"/><path fill="#377655" d="M45 193Q8 148 44 173Q79 144 49 193"/><g fill="#ff6864"><circle cx="32" cy="163" r="9"/><circle cx="55" cy="158" r="12"/><circle cx="46" cy="172" r="8"/></g>':'')+
        (owns(1)?'<path fill="#a63439" stroke="#ecb359" stroke-width="4" d="M126 219h108v57H126z"/><path fill="#f3c37c" d="M138 247l42-21 42 21-42 21z"/><path fill="#16566b" d="M161 247l19-13 19 13-19 13z"/>':'')+
        (owns(2)?[35,325].map(x => '<path stroke="#603724" stroke-width="3" d="M'+x+' 12v38"/><rect x="'+(x-10)+'" y="48" width="20" height="33" rx="8" fill="#ffdb7d" stroke="#773d26" stroke-width="4"/>').join(''):'')+
        (owns(3)?'<path d="M16 14Q180 104 344 14" fill="none" stroke="#664330" stroke-width="2"/>'+Array.from({length:11},(_,i)=>'<circle cx="'+(30+30*i)+'" cy="'+(63-1.5*(i-5)**2)+'" r="5" fill="#fff5ad"/>').join(''):'')+
        (owns(4)?'<path d="M300 185Q321 164 320 193Q318 204 304 204" fill="none" stroke="#dbe7ec" stroke-width="5"/><path fill="#cedae4" d="M283 167h22l-5 13Q328 206 300 219h-16Q261 206 282 186l-17-14 21 7z"/><path stroke="#356283" stroke-width="6" d="M276 200h34M283 174h20"/>':'')+'</svg>';
      panel('home',row('<span class="tag">Мой балкон · '+data.bought.length+'/5</span>',wallet())+
        '<div class="view">'+svg+'</div><article class="board"><small>Дом над селом</small>'+
        items.map(([name,cost],i)=>btn('buy'+i,name+'<b>'+(owns(i)?'Уже дома':cost+' ✦')+'</b>','item', owns(i)||data.silver<cost)).join('')+
        warning()+row(btn('board','К заданиям','main'),btn('walk','Гулять'))+'</article>','p1');
    }
    function result(label,heading,body,actions) {
      panel('result',row('<span class="tag">Первый день</span>',wallet())+'<article><small>'+label+'</small><h2>'+heading+
        '</h2><p>'+body+'</p>'+warning()+actions+'</article>','wedding');
    }
    function startRun(i) {
      activeRoute = i;
      const route = routes[i];
      result('Забег · '+route.length+' м','Уйди от погони','Смахивай влево и вправо, чтобы сменить дорожку. Вверх — прыжок, вниз — подкат. На компьютере играй стрелками.',
        row(btn('start','Старт · '+route.length+' м','main'),btn('board','Назад')));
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
          data.silver += reward;
          data.wins[i] = Math.max(data.wins[i] || 0,1,r.coins);
          save();
        }
        result(route.name+' · '+d+' м',won?'Оторвались! +'+reward+' ✦':'Пальтар догнал!',
          won?'За финиш — '+route.reward+', за монеты — ещё '+(reward-route.reward)+'. Загляни домой и выбери что-нибудь для балкона.':
          'До финиша осталось '+(route.length-d)+' м. Сначала обходи препятствия, потом собирай монеты.',
          row(won?btn('home','На балкон','main'):btn('start','Ещё раз','main'),btn('board','Задания')));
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
      S.pitch = sp.pitch || 0;
      panel('walk',row(btn('back','‹ Задания','tag'),wallet()));
      toast('Слева — идти, справа — обзор. На компьютере — WASD и мышь.',3200);
    }
    function dance() {
      const spot = S.region.spots.find(s => s.id==='wedding_dance');
      setView(null);
      panel('dance','<span class="tag">Лови ритм · +10 за попадание</span>');
      S.lastDance = null;
      useSpot(spot);
      const sl = S.dance?.slot;
      if (sl) {
        const x = sl.x + 1.4*Math.sin(sl.ry), z = sl.z + 1.4*Math.cos(sl.ry);
        S.region.camera.views.dayDance = {pos:[x+4.4,S.py+7,z+6.7],target:[x,S.py+1,z],fov:52};
        setView('dayDance',false);
      }
      function watch() {
        if (S.dance) return requestAnimationFrame(watch);
        const hits = S.lastDance?.hits || 0;
        const earned = 10*Math.min(hits,9);
        data.silver += earned;
        data.dance = Math.max(hits,data.dance);
        save();
        result('Свадебный круг','Попаданий — '+hits,'Заработано '+earned+' серебра. Лучший танец — '+data.dance+' попаданий.',
          row(btn('dance','Ещё танец','main'),btn('board','Задания')));
      }
      watch();
    }
    function returnToYard() {
      if (S.busy || S.paused || S.zip || S.dance || S.golf || S.climb || S.inShop || S.sitting || S.look || S.view || S.treat || S.mode!=='walk') {
        toast('Сначала закончи действие или выйди из машины.',2200);
        return;
      }
      if (S.rid!=='kubachi') { toast('Вернись в Кубачи, чтобы продолжить задания.',2400); return; }
      S.level='ground';
      const w = S.region.places.wedding;
      placeHero(w.x,w.z+4,Math.PI,Math.PI);
      board();
    }
    setInterval(() => {
      if (mode!=='walk'||S.busy||S.paused) return;
      const quest = S.rid==='hotel'?'hotel':S.rid==='kubachi'&&S.level==='top'?'tower':null;
      if (!quest||data[quest]) return;
      data[quest]=true;
      data.silver+=120;
      save();
      el.innerHTML=row(btn('back','‹ Задания','tag'),wallet());
      toast((quest==='hotel'?'Отель':'Башня')+' · +120 серебра!',3000);
    },500);
    el.onclick = e => {
      const id = e.target.closest('button')?.dataset.go;
      if (!id) return;
      if (id.startsWith('run')) return startRun(Number(id.slice(3)));
      if (id.startsWith('buy')) {
        const i = Number(id.slice(3)), cost = items[i][1];
        if (data.bought.includes(i)||data.silver<cost) return;
        data.silver-=cost;
        data.bought.push(i);
        save();
        return balcony();
      }
      ({board,home:balcony,walk,back:returnToYard,dance,start:race})[id]?.();
    };
    const w = S.region.places.wedding;
    placeHero(w.x,w.z+4,Math.PI,Math.PI);
    if (data.wins.length || data.silver || data.bought.length) board();
    else title();
  }
};
