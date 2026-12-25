// Local staging and dialogue. Only the ordinary quest actions can grant an item,
// advance a room or change a relationship. Replaying a shot cannot do any of these.
window.KubachiEncounters=function({p,cam,world,h,q,tg,close,open,el,ping,residents,missions,spots,jobs,html,voice}){
  const {PI,cos,sin,abs,hypot}=Math;
  const names=['Амин','Хранительница','Пальтар','Тренер','Фотограф'];
  const guest=id=>typeof id==='number'?residents[id]:
    [{look:4,profile:4},{look:3,profile:3},{look:5,hero:5,profile:0},{look:2,profile:0},{look:2,profile:3}][names.indexOf(id)];
  const name=id=>typeof id==='number'?residents[id].name:id;
  const witness=['Амин',0,8,'Хранительница',1,'Пальтар',2,3];
  const titles=missions.chapters.map(c=>c.title);
  let current,guide;
  const base=(u,x,z,a)=>({x,z,a,inShot:true,car:-1,inside:0,look:u.look,profile:u.profile,hero:u.hero});
  // Sample the ground and the reverse camera path. Rotate the two-shot rather
  // than moving the live player, including on stairs and near a parked vehicle.
  function staging(id){
    if(p.inside)return {hero:{...base(p,p.x,p.z,0),inside:p.inside,ix:-.48,iz:0},
      speaker:{...base(guest(id),p.x,p.z,PI),inside:p.inside,ix:.48,iz:0,pid:'speaker'},angle:0};
    const sample={...p,car:-1,lift:0};
    let best=-Infinity,pair;
    for(let i=0;i<16;i++){
      const a=cam.yaw+PI/2+(i%2?-1:1)*Math.ceil(i/2)*PI/8;
      const c=cos(a),d=sin(a),x=p.x+c*.49,z=p.z+d*.49;
      const pt=(u,v)=>[x+c*u-d*v,z+d*u+c*v];
      const A=pt(-.49,0),B=pt(.49,0);
      const start=world.ground(...A);
      const y=(p.car<0&&!p.ride?p.supportY:null)??world.walkFloor(...A,start+.5);
      const other=world.walkFloor(...B,y+.48)??y;
      if(y==null)continue;
      let score=-abs(y-other)*6-i*.062;
      for(const [u,v] of [[.49,0],[.92,0],[0,.63],[0,1.32],[0,1.94],[0,2.5]]){
        const [X,Z]=pt(u,v),Y=world.walkFloor(X,Z,y+.52);
        if(Y==null||Y>y+.72||!world.footPass(sample,X,Z,Y))score-=v?3:5;
      }
      if(score>best){
        pair={angle:a,hero:{...base(p,...A,a+.23),supportY:y},
          speaker:{...base(guest(id),...B,a+PI-.23),supportY:other,pid:'speaker'}};
        best=score;
      }
      if(best>-.12)break;
    }
    return pair;
  }
  function reset(){voice?.stop('scene');current=null;cam.shot=null}
  function finish(callback){
    if(!current)return;
    close();callback?.();
  }
  function controls(){
    const s=current,shot=cam.shot;
    const line=s.lines[s.i],last=s.i===s.lines.length-1;
    const [who,script,mood,kind,challenge]=line;
    const text=(!who&&voice?.find?.(voice.hero(),script)?.[0]?.[3])||script;
    Object.assign(shot,{who,t:0,mood:challenge?'hold':mood,kind});
    if(s.stunt&&s.i===1)shot.entry=shot.age;
    if(s.i===3&&s.stunt)shot.exit=shot.age;
    s.start=performance.now();s.challenge=challenge;s.won=false;
    s.duration=Math.max(3150,Math.min(7200,1350+text.length*55));
    const ending=s.end&&last;
    const btn=(i,label,main=false)=>'<button data-cue="'+i+'" class="'+(main?'main':'')+'">'+html(label)+'</button>';
    const actions=challenge?btn('grab',challenge,true):last&&s.options?
      s.options.map(([label],i)=>btn(i,label,i===0)).join(''):btn('next',last?s.cta||'Продолжить':'Дальше　›',last);
    el.innerHTML='<div class="take"><div class="slate"><div><small>'+html(ending?'Задание выполнено':s.tag||'Встреча')+'</small>'+
      '<h2>'+html(s.title)+'</h2></div>'+(!last||challenge?btn('skip','Пропустить'):s.options?btn('skip','Позже'):'')+'</div>'+
      '<div class="cue"><div class="speaker">'+html(who?name(s.id):p.heroName||window.KubachiHeroes[p.hero]?.name||'Ты')+
      '<em>'+(s.i+1)+' / '+s.lines.length+'</em></div><p aria-live="polite">'+html(text)+'</p>'+
      (challenge?'<div class="reach"><i></i></div>':'')+
      (last&&s.detail?'<div class="pay">'+html(s.detail)+'</div>':'')+
      '<div class="responses">'+actions+'</div></div></div>';
    el.querySelector('.take').onclick=e=>{
      const a=e.target.closest('[data-cue]');if(a)input(a.dataset.cue);
    };
    s.read=null;
    if(voice&&!shot.waiting)readLine(s);
    if(ending)ping();
  }
  function readLine(s){
    const i=s.i,[who,text]=s.lines[i],node=el.querySelector('.cue p');
    const role=who?s.id:voice.hero();
    const same=()=>current===s&&s.i===i;
    const show=()=>{if(same()){node.hidden=false;s.hold=false;s.start=performance.now()}};
    s.read=i;s.hold=true;
    node.hidden=!voice.captions()&&!document.hidden;
    voice.speak(role,text,{group:'scene',pid:who?'speaker':'me',
      start:()=>{if(same())node.hidden= !voice.captions()},
      cancel:show,fallback:show,
      end:()=>{if(same()){s.hold=false;if(!s.challenge)s.duration=performance.now()-s.start+240}}
    });
    const next=s.lines[i+1];
    if(next)voice.warm(next[0]?s.id:voice.hero(),next[1]);
  }
  function input(cmd){
    const s=current;if(!s)return;
    if(cmd==='skip'){
      if(s.options){if(s.i===s.lines.length-1)return finish();s.stunt=false;cam.shot.stunt=null;cam.shot.rush=0;s.i=s.lines.length-1;return controls()}
      if(s.end&&s.i!==s.lines.length-1){s.i=s.lines.length-1;return controls()}
      return finish(s.after);
    }
    if(cmd==='grab'){
      if(!s.challenge||s.won)return;
      voice?.stop('scene');el.querySelector('p').hidden=false;
      if(abs(s.cursor-.5)>.205){
        el.querySelector('p').textContent='Чуть мимо! Ещё раз, когда метка окажется на золоте.';
        return;
      }
      ping();s.start=performance.now();s.won=true;
      cam.shot.mood=s.lines[s.i][2];
      el.querySelector('.responses').innerHTML='';
      el.querySelector('.reach').hidden=true;
      el.querySelector('p').textContent=s.lines[s.i][2]==='catch'?'Поймали! А под ним ещё два.':'Есть! Теперь держи крепче.';
      return;
    }
    if(cmd==='next'){
      if(s.challenge&&!s.won)return;
      if(s.i+1<s.lines.length){s.i++;controls();return}
      if(!s.options)finish(s.after);
    }else if(s.options?.[cmd])finish(s.options[cmd][1]);
  }
  function scene(id,title,lines,extra={}){
    if(!lines.length)return extra.after?.();
    open(reset);
    const shot=staging(id)||{waiting:true};
    current={id,title,lines,...extra,i:0,cursor:0};
    cam.shot=Object.assign(shot,{age:0});
    tg.back(()=>input('skip'));controls();
  }
  function frame(t,dt){
    const s=current,shot=cam.shot;if(!s||!shot)return;
    if(!p.inside&&!world.ready(p.x,p.z)){
      s.start=t;shot.waiting=true;return;
    }
    if(shot.waiting){
      const view=staging(s.id);
      if(!view){finish(s.after);return}
      Object.assign(shot,view,{waiting:false});s.start=t;
    }
    if(voice&&s.read!==s.i)readLine(s);
    shot.speech=voice?.acting?.read(shot.who?'speaker':'me');
    const age=Math.max(0,t-s.start);
    shot.age+=dt;shot.t=age/1000;
    if(s.stunt&&Number.isFinite(shot.entry)&&s.i>0&&!p.inside){
      const age=shot.age-shot.entry,c=cos(shot.angle),d=sin(shot.angle);
      const fall=s.i===3?Math.min(1,(shot.age-shot.exit)*1.64):0;
      const run=Math.min(1,age*.7),k=s.challenge?Math.min(1,age*1.6)*(s.won?Math.min(1,Math.max(0,2.3-1.95*shot.t)):1):0;
      const u=.49+(1-run)*.68+fall*2.35,v=-2.35+1.37*run+.47*k-fall*1.62;
      const x=shot.hero.x+u*c-v*d,z=shot.hero.z+u*d+v*c;
      shot.stunt=fall===1?null:{...base(guest('Пальтар'),x,z,shot.angle+(fall?-.68:PI/2)),pid:'stunt',speed:fall?3:run<1?1.1:0};
      shot.rush=k;
    }
    if(s.challenge&&!s.won){
      s.cursor=.5-.49*cos(age*.00335);
      el.querySelector('.reach i').style.left=s.cursor*100+'%';
    }else if(s.won?age>1450:!s.hold&&age>s.duration&&s.i+1<s.lines.length)input('next');
  }
  function approach(stage){
    if(witness[stage]==null||p.inside||p.car>=0||p.ride||p.climb||stage>4)return;
    const [x,z,yaw]=spots[missions.chapters[stage].place];
    if(hypot(x-p.x,z-p.z)>22)return;
    if(guide?.stage!==stage){
      let pos;
      for(let i=0;i<10;i++){
        const a=yaw+.22+i*.628,X=x+cos(a)*2.05,Z=z+sin(a)*2.05;
        if(!world.footPass(p,X,Z,world.ground(X,Z)))continue;
        pos=base(guest(witness[stage]),X,Z,a+PI);break;
      }
      if(!pos)return;
      guide={...pos,stage,pid:'missionGuide',name:name(witness[stage])};
    }
    guide.a=Math.atan2(p.z-guide.z,p.x-guide.x);
    const gap=hypot(p.x-guide.x,p.z-guide.z);
    guide.action=gap>2.45&&gap<9&&sin(performance.now()*.002)>0?'wave':'';
    return guide;
  }
  function chapter(k,act){
    const heads=['Две подписи',...titles.slice(1)];
    const beats=[
      [[1,'Эй, тише! Видишь узелок? На нём имя невесты. А застёжки в нём нет.','take','bundle'],
       [0,'Амин, у тебя за спиной кто-то прячется.','point'],
       [1,'Опять за свёртком! Держи край, пока не вырвали.','snatch','bundle','Удержать узелок'],
       [1,'Вот и вся моя тихая смена. Один вопрос, и мне пора к печке.','argue']],
      [[1,'Я тут весь мост обыскал. А записка у тебя в руке.','point'],[0,'На воротах те же знаки. Подержи ленту, я попробую открыть.','take','bundle']],
      [[1,'Хранительница держит дверь, а пальтар уже сворачивает к башне!','point'],[0,'Срежу по подъёму. Если окликнешь, бросай ключ.','argue']],
      [[1,'Смотри, за вывеской! Ой, он сбросил узелок прямо на нас.','point'],[1,'Лови, пока не укатился вниз по склону!','catch','bundle','Поймать'],[1,'Спрятал среди двух других. Вспомни нитку на первом узелке.','point']],
      [[1,'Дай посмотрю. Мой орнамент, мой металл… Кто нацарапал эту букву?','give','brooch'],[0,'Это «М». Мадина делала застёжку вместе с тобой.'],[1,'Знаю. На выставке приняли работу одного мастера. Если вернём подпись, нас могут снять.','argue']],
      [[1,'Прячешь руки? А я узнал твой почерк по резцу.','point'],[0,'Сначала покажи, что у тебя в рукаве!'],[1,'Повтори за мной два движения, и узнаешь.','argue']],
      [[1,'С этого места видно, кто под маской. Только мне нужен свет от броши.','point','camera'],[0,'Наведёшь на нас, когда закружимся. Не промахнись.']],
      [[1,'Шире круг! Камиль поймал в отражении лицо Расула.','point'],[0,'Значит, застёжку он спрятал ради твоего имени?'],[1,'Да. И просил не выдавать его. Но у Камиля единственное фото до гравировки. Что ему сказать?','argue']]
    ];
    const options=[
      [['Что за знаки?',()=>act('askAmin0')],['Кто принёс?',()=>act('askAmin1')]],
      null,null,[['Красный шёлк',()=>act('cache0')],['Чёрная шерсть',()=>act('cache1')],['Белый лён',()=>act('cache2')]],
      [['Две подписи',()=>act('signWork0')],['Спрятать в узоре',()=>act('signWork1')]],
      null,null,[['Показать кадр',()=>act('endjoke')],['Прикрыть Расула',()=>act('endcover')]]
    ];
    scene(witness[k],heads[k],beats[k],{stunt:k===0,tag:k?'Глава '+(k+1)+' / 8':'Начало истории · 1 / 8',options:options[k],
      cta:['','Открыть печать','Бежать к башне','','','Принять вызов','В круг'][k],
      after:()=>act('playChapter'+k)});
  }
  function progress(k,sum,detail,after){
    const replies=[
      q.asked?'В чёрной маске, весь в шерсти. Свернул под мост. И смотри, на узелке осталась нитка.':'Три знака на воротах под мостом. Он читал с конца. И эту чёрную нитку с узелка не потеряй.',
      'Открылись! Там ключ и записка. «Кто последний до башни, тот моет посуду».',
      'Добрались! Не отпускай дверь. Слышишь, за вывеской кто-то возится?',
      'Ага! К шерсти прицепилась застёжка. На изнанке буква. Отнеси Ахмеду на площадь.',
      'Теперь узнаю руку мастера. Давай на свадьбу, пока невеста не заметила пропажу.',
      'Ладно, сдаюсь. Видишь чёрную нитку? Только Камилю не говори!',
      'Есть кадр! На металле видно лицо. Покажи Мадине, пока я отвлеку пальтара.'
    ];
    scene([witness[0],0,'Хранительница','Хранительница',1,'Пальтар',2][k],titles[k],
      [[1,replies[k],['point','take','give','take','take','five','point'][k],[null,'key','key','brooch','brooch',null,'camera'][k]]],
      {tag:k?'Этап пройден · '+(k+1)+' / 8':'Задание начато',cta:['К мосту','На подъём','К тайнику','К Ахмеду','На свадьбу','Вернуться в круг','К Мадине'][k],
       detail:[sum?'+'+sum+' ✦':'',detail].filter(Boolean).join(' · '),after});
  }
  function ending(signature,cover,sum,after){
    const line=signature?(cover?'Я оставлю эту фотографию у себя. Когда буду готова, покажу её сама.':'На снимке моё клеймо. Теперь им придётся перепечатать каталог!'):
      (cover?'Два имени на витрине. А кто был под маской, останется между нами.':'Камиль уже разослал фото! Расул просит хотя бы подписать, что маска ручной работы.');
    scene(3,'Две подписи',[[0,'Держи. Не хватало одной маленькой детали.','give','brooch'],[1,line,'point'],
      [1,'Дай пять! И пойдём, пока нам не оставили только посуду.','five']],
      {tag:'Свадебный подарок',end:true,detail:[sum?'+'+sum+' ✦':'',cover?'Расул прикрыт':'Фото опубликовано'].filter(Boolean).join(' · '),cta:'Посмотреть итог',after});
  }
  const escorts=[0,1,0,7,1,2,'Пальтар',8,6,'Хранительница',2];
  const initiator=(foot,i)=>foot?escorts[i]:['Амин','Хранительница','Тренер','Фотограф'][i];
  const openings=[
    'Кто поставил лужу прямо под аркой? Чуду пройдут по воздуху, горячими!',
    'Ворота заело? Дай взглянуть на клеймо. Попробую открыть с другого конца.',
    'Только объясни, почему на конверте мой адрес?',
    'Ш-ш-ш. Если Рыжик нас услышит, до вечера тут просидим.',
    'Погоди, тут же почерк ученика. Зачем его стирать?',
    'Если я держу камеру, кто тогда влез в кадр?',
    'Два хлопка? А что, барабанщика опять отправили за хлебом?',
    'Под флягой мокро. Придётся идти аккуратнее.',
    'Покажи метки на обоих футлярах, я проверю по дороге.',
    'Откуда здесь обратные следы? Дальше пойду по ним.',
    'Пока не затянуло облаками, попробую поймать этот вид.',
    'Если заваришь чай сейчас, успею как раз к столу.',
    'Подержи дверь! У меня ключ и только одна попытка.',
    'Ага, значит, мячи у меня, а чем они играют?',
    'Если опоздаем, будешь фотографировать туман.'
  ];
  function depart(i,foot,after){
    const task=foot?missions.courses[i]:jobs[i];
    scene(initiator(foot,i),task.name,[[1,foot?task.brief:task.line.replace(/[«»]/g,''),'point'],
      [0,openings[i+(foot?0:11)],!foot&&!i?'take':'argue',!foot&&!i?'bread':null]],
      {tag:'Задание начато',cta:foot||i===1?'Побежали':'Поехали',after,detail:'Отсчёт начнётся после разговора'});
  }
  function arrival(i,foot,total,after,reply,bad=false){
    const task=foot?missions.courses[i]:jobs[i];
    scene(foot?escorts[i]:[5,'Хранительница','Тренер','Фотограф'][i],task.name,
      [[0,foot?'Успели! Ну, как всё прошло?':i===0?'Считай, пока горячие.':i===2?'Мячи на месте. Какой счёт?':i===3?'Камеру успеешь достать?':'Лови ключ!','give',!foot&&!i?'bread':!foot&&i===1?'key':null],
       [1,reply||task.ending||task.end,bad?'argue':'five']],
      {end:true,tag:'На финише',cta:'Итоги',detail:'+'+total+' ✦',after});
  }
  function handoff(i,foot,side,after){
    const j=i+(foot?0:11);
    const news=[
      'Поднос цел! Беги к кафе. И не тормози носом в дверь.',
      'Знак проступил на ленте. Замок у моста ждёт ответ.',
      'Это письмо на твоё имя. Прочти его только у соседей.',
      'Рыжик выбрался из корзины! Тише, за школой мелькнул хвост.',
      'Клеймо двойное. На комбинате должны увидеть обе части.',
      'Теперь сфотографируй самого фотографа, пока он не сбежал.',
      'Слышишь, как ускорились? Ответь на хлопок в кругу.',
      'Прикрой крышку. Пойдёшь бегом, донесёшь одну флягу.',
      'Два футляра здесь. Какого не хватает, скажешь в лавке.',
      'Следы идут от башни. А теперь повернись и посмотри на неё.',
      'Луч солнца на воротах! Поймай его, пока не ушёл.',
      'Упаковка цела, а десятое чуду пропало. Проверь печать.',
      'Ключ повернулся. Теперь нужно повторить звонок у ворот.',
      'Ворота унесли домой. Команду придётся везти за ними.',
      'Штатив у меня. А фотограф уже уехал в отель!'
    ];
    const prop=j===12?'key':j===5||j===10?'camera':j===11||j===0?'bread':j===4?'brooch':null;
    scene(initiator(foot,i),(foot?missions.courses[i]:jobs[i]).name,
      [[1,news[j],prop?side===0?'give':'take':'point',prop]],
      {tag:side==null?'Первая отметка':side?'Эстафета у тебя':'Эстафета передана',cta:side==null?'Продолжить':'К команде',after});
  }
  function team(g,paid,show,me,title,description,stories){
    const k=g.kind,i=Number(k.replace(/^\D+/,'')),done=g.status==='done',side=g.members.indexOf(me)%2;
    const tag=done?'Вместе · развязка':'Задание начато · команда '+g.members.length;
    const opts={tag,end:done,after:show,cta:done?'Вклад команды':'К своей задаче',detail:done&&paid?'Твоя доля · +'+paid+' ✦':''};
    if(k==='story'){
      if(done)return ending(g.signature,!!g.choice,paid,show);
      const n=g.phase,j=n>4?n-1:n;
      const cues=[
        ['Чернила смазаны у узла. Сможешь понять, как он читал записку?','Снимок смазался. Но ты присмотрись к рукаву того, кто принёс свёрток.'],
        ['Лента у тебя. Передай другу её целиком.','Замок с твоей стороны. Дождись ленты, а потом читай как левша.'],
        ['Беги, я крикну, когда бросать ключ!','Обгони их, дай звонок у ворот.'],
        ['Ты посмотри, что за нитка на узле.','Загляни под застёжку. Чья это буква?'],
        ['Под старым клеймом ещё одно. Кто решит, чьё имя останется?'],
        ['Начинай слева. Правая половина за напарником.','Твой лепесток справа. Встретитесь у центра.'],
        ['Вижу у вас две подписи. А сможете оба повторить за мной?'],
        ['Кисточка справа. Как на записке. Я снимаю!','Смотри на напарника. Войдите в круг зеркально!'],
        ['Вот он, в отражении. Покажем всем или дадим уйти тихо?']
      ];
      return scene(witness[j],titles[j],[[1,cues[n][side]||cues[n][0],n===6?'argue':'point'],
        [0,n===0?'Амин, держи дверь. Сверим наши улики под мостом.':n===8?'Сначала послушаю друзей.':'Ясно. Дальше вместе.','take',n===0?'bundle':n===3?'brooch':null]],
        {...opts,tag:n?'Вместе · этап '+(n+1)+' / 9':tag});
    }
    if(/^(job|race)/.test(k)){
      const foot=k.startsWith('race');
      if(done)return arrival(i,foot,paid,show,KubachiTurns.endings[i+(foot?0:11)][3+g.choice]);
      if(g.phase===1)return handoff(i,foot,side,show);
      if(g.phase===2)return scene(initiator(foot,i),title,[[1,KubachiTurns.endings[i+(foot?0:11)][0],'argue']],{...opts,tag:'У финиша · общий выбор',cta:'Решить вместе'});
      return scene(initiator(foot,i),title,[[1,description,'point'],[0,side?'Жду сигнал от своих. Дальше беру на себя.':openings[i+(foot?0:11)]]],opts);
    }
    const witnessId=k==='forge'?3:k==='box'?0:k.startsWith('case')?i?2:1:k.startsWith('family')?[7,6,5,3,1][i]:stories[i].i??7;
    if(!done&&g.phase>0){
      const clue=k==='forge'?g.phase===1?'За серьгами приехал коллекционер. А я уже пообещала показать их на свадьбе.':g.choice?'Он узнал почерк дочери. Передайте обе серьги.':'Гости у витрины! Давайте покажем пару.':
        k==='box'?g.phase===1?g.address?'В отеле свадьба. В школе обед. Я дал слово и тем, и другим.':'Вези к школе. И смотри, у ящика второе дно.':'А вот и мой тайник. Кому отдадим последние десять?':
        k.startsWith('case')?g.phase===1?i?'Две версии, а на стенде три фотографии. С чего всё началось?':'Сверим клейма с накладной. Кому нести свёрток?':i?'За пальцем на четвёртом снимке кое-что блестит.':'А это чей ключ у меня в кармане?':
        k.startsWith('family')?KubachiTurns.family[i][6]:KubachiTurns.evidence[i];
      return scene(witnessId,title,[[1,clue,'point',k==='forge'?'brooch':k==='box'?'box':null]],{...opts,tag:'Новая улика · вместе',cta:'Обсудить'});
    }
    const reply=k==='forge'?g.choice?'Коллекционер узнал руку дочери. Серьги вернулись домой.':'Мадина открывает выставку. С этими серьгами!':
      k==='box'?g.choice?'Вы даже про мою долю не забыли!':'На второй адрес тоже отправили? Вот это я понимаю.':
      k.startsWith('case')?g.choice?'Уже в газете! Утром весь базар будет читать.':'Спасибо, что не продали историю газете.':
      k.startsWith('family')?KubachiTurns.family[i][6]:'Вы обсудили всё. Последнее слово за тем, кто попросил совета.';
    if(k.startsWith('council'))description=stories[i].text;
    scene(witnessId,title,done?[[1,reply,k.startsWith('council')?'point':'five']]:[[1,description,'point'],[0,side?'Проверю вторую версию. Потом сверимся.':'Дай минутку. Позову своих.']],opts);
  }
  return {scene,chapter,progress,ending,depart,arrival,handoff,team,frame,input,approach};
};
