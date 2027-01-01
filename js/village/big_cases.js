// The same rules run in a solo game and in the signed trip handler. The client
// sends a verb, never a phase, a result, a chase position or a reward.
globalThis.KubachiBigCases=(()=>{
  const items=[
    {key:'case',title:'Пропавший чемодан',caller:'Расул',place:'Мархарай',minutes:12,reward:970,
      intro:'За чемоданом в отеле уже едет серебристый «Мерседес». Расул обещает доплатить, если не трогать замки.',
      roles:['Сыщик','Переговорщик','Подмена','Водитель']},
    {key:'signal',title:'Пиратский эфир',caller:'Мадина',place:'Акайла-кала',minutes:8,reward:720,
      intro:'Кто-то продаёт башню в прямом эфире. У ворот уже два покупателя. Поймайте частоту и найдите передатчик.',
      roles:['Радист','Звукооператор','Разведчик','Редактор']},
    {key:'rush',title:'Почта последнего рейса',caller:'Патимат',place:'Мастерская',minutes:9,reward:850,
      intro:'Ветер унёс три письма. Газель уходит без них. Кто-то в селе уже сорок лет ждёт ответа.',
      roles:['Почтальон','Диспетчер','Ловец','Перехватчик']}
  ];
  const {hypot,abs,min,max,sin,cos,PI}=Math;
  const cafe=[22.33,53.18,.37],tower=[101.25,92.3,1.25],shop=[-384.4,-890.4,-.54],
    hotel=[-1567.4,126.6,1.67],school=[-182,21.54,2.08],square=[-8.72,13.44,2.13],
    spring=[-614.4,-517.4,-1.8],factory=[-445.4,-924.4,-1.48];
  const entry={case:cafe,signal:tower,rush:shop};
  const item=g=>items.find(x=>x.key===g.key);
  const road=(m,side=0)=>globalThis.MayakTrack.at(m,side);
  const dist=(u,[x,z])=>!u||u.away||u.inside?Infinity:hypot(u.x-x,u.z-z);
  const foot=u=>u?.car<0&&!u.ride&&!u.inside&&!u.away;
  const driving=u=>u?.car>=0&&!u.inside&&!u.away&&!u.ride;
  const guide=(target,r,title,detail,line='',actions=[])=>({x:target[0],z:target[1],r,title,detail,line,actions});
  const walk=(u,pt,r,title,detail,line,actions)=>guide(pt,r,title,
    dist(u,pt)<=r&&!foot(u)?'Остановись рядом и выйди из машины.':detail,line,foot(u)&&dist(u,pt)<=r?actions:[]);
  const shift=(g,now,n=g.phase+1)=>{g.phase=n;g.since=now};
  const active=(g,players)=>g.members.map((_,j)=>j).filter(j=>players[j]&&!players[j].away);
  function start(g,now){
    g.since=now;g.wrong=0;g.done=0;g.ballots={};
    if(g.key==='case')g.trueBag=(g.seed>>>0)%4;
    if(g.key==='signal')g.tones=[g.seed%3,(g.seed+1+(g.seed>>>3)%2)%3,(g.seed>>>5)%3].map(n=>(n+3)%3);
  }
  const intros={
    case:['Расул у дверей','Поговори с Расулом у Мархарая. В отель отсюда удобнее на машине.','Расул · Забери чемодан в отеле, потом на базар. Если спросят, меня вообще не было.','Взяться за дело'],
    signal:['Звонок у башни','Встреть Мадину у входа и забери приёмник.','Мадина · Вай, они ещё спрашивают, с мебелью башню отдаём или пустую!','Взять приёмник'],
    rush:['Ветер у мастерской','Поговори с Патимат. Письма ещё можно поймать.','Патимат · На двух конвертах адреса, на третьем одни духи. Вот этот береги.','Собрать почту']
  };
  const figure=n=>n%2?'Солнце':'Луна',color=n=>n<2?'синий':'красный';
  const bag=n=>[hotel[0]-3.15+2.1*n,123.4];
  const clues=[
    [hotel,'Журнал отеля','Найди фамилию','Сверь бирки в журнале. Среди четырёх чемоданов только один Расула.'],
    [[-1561,124.5],'Отвлеки портье','Отвлечь портье','Узнай цвет ремня. Задержи портье, пока друзья сверяют бирки.'],
    [[-1574,124.6],'У багажной тележки','Подменить бирку','Прикрепи копию бирки к пустому чемодану. Конкурент потеряет время.'],
    [[-1572.4,119],'У выезда','Проверить выезд','Посмотри, с какой стороны ждёт «Мерседес». Придётся выезжать быстро.']
  ];
  function assigned(g,i,players,count){
    const live=active(g,players);
    const open=Array.from({length:count},(_,n)=>n).filter(n=>!(g.done&1<<n));
    return open.find(n=>live[n%live.length]===i)??-1;
  }
  function caseView(g,i,players,now){
    const u=players[i],n=g.trueBag;
    if(g.phase===1){
      const k=assigned(g,i,players,g.tasks),got=g.done&(1<<i);
      const memo=g.done&1?'Клеймо · '+figure(n):'Узнай клеймо';
      const other=g.done&2||g.tasks===1&&got?'Ремень · '+color(n):'Ждём цвет от портье';
      if(k<0)return guide(hotel,6,'Команда в отеле',memo+'. '+other+'. Встречаемся у багажа.','Расул · Багаж не трогайте, пока оба признака не сойдутся.');
      const [pt,title,verb,detail]=clues[k];
      return walk(u,pt,4,dist(u,hotel)>26?'К отелю «Кубачи»':title,detail,
        k===0?(g.tasks===1?'Айшат · Я займу портье, узнаю цвет ремня. С тебя клеймо из журнала.':
          'Расул · Напарник спросит про ремень. Мой чемодан с клеймом на крышке.'):memo+' · '+other,[['task'+k,verb]]);
    }
    if(g.phase===2){
      let pick=0;
      for(let j=1;j<4;j++)if(dist(u,bag(j))<dist(u,bag(pick)))pick=j;
      const clue='Клеймо «'+figure(n)+'», '+color(n)+' ремень. Подойди к нужному и проверь бирку.';
      const feedback=g.wrong?'Портье · Тише! В прошлый раз вы чуть не унесли мои носки.':'Портье · Перепутаете — человек на «Мерседесе» первым заберёт своё.';
      const near=dist(u,bag(pick))<=1.75;
      return walk(u,near?bag(pick):bag(1),1.75,near?figure(pick)+' · '+color(pick):'Четыре чемодана',clue,feedback,[['bag'+pick,'Взять №'+(pick+1)]]);
    }
    if(g.phase===3)return walk(u,bag(n),5,'Щёлкнул замок',
      'Вскрыть и узнать правду или сохранить печать ради премии? Выбор первого у чемодана.',
      'Из щели торчит кусок плёнки. На первом кадре кто-то в огромной папахе.',[['peek','Открыть'],['seal','Не трогать']]);
    if(g.phase===4){
      const pt=road(12),driver=driving(u);
      return guide(pt,22,'Выезд из отеля',driver?'У выезда нажми «Поехали». Увози чемодан по серпантину на базар.':'За руль у отеля. Друзья могут сесть рядом или отвлечь хвост на другой машине.',
        g.peek?'На плёнке — детский концерт. Почему за ним так гонятся?':'Расул · Печать цела? Тогда с меня ещё сотня. Уезжайте!',
        driver&&dist(u,pt)<22?[['drive','Поехали']]:[]);
    }
    if(g.phase===5){
      const tail=road(g.m,g.side),lead=Math.round(g.meters-g.m);
      if(g.driver!==i){
        const can=driving(u)&&dist(u,tail)<24&&now>=(g.bait||0);
        const recover=driving(u)&&dist(u,road(g.meters))<22&&(!driving(players[g.driver])||now-g.progress>18000);
        const riding=!!u?.ride&&u.ride===players[g.driver]?.pid;
        return guide(recover?road(g.meters):tail,24,recover?'Забери чемодан':riding?'Штурман':'Отвлеки хвост',
          recover?'Водитель остановился. Забери чемодан и продолжай по трассе.':riding?'Когда соперник приблизится, покажи ему пустой чемодан.':'Поравняйся с серебристым «Мерседесом» и уведи его за собой.',
          g.bait>now?'Манёвр сработал. Ещё раз можно через '+Math.ceil((g.bait-now)/1000)+' с.':'Пока он клюёт на приманку, друг выигрывает время.',
          recover?[['relay','Подхватить']]:(can||riding&&abs(lead)<=32&&now>=(g.bait||0))?[['bait','Отвлечь']]:[]);
      }
      const target=road(min(1714,g.meters+(dist(u,road(g.meters))>30?0:38)));
      return guide(target,15,driving(u)?'К базару · '+Math.ceil(1700-g.meters)+' м':'Вернись за руль',
        !driving(u)?'У автомобиля садись за руль. Друг может подхватить чемодан.':dist(u,road(g.meters))>30?'Вернись к последней пройденной точке на дороге.':
          'Держись дороги. Опереди «Мерседес» у въезда на базар.',
        g.m>=1700?'Соперник у базара! Он собирается забрать плёнку.':lead>0?'«Мерседес» позади на '+lead+' м.':'«Мерседес» впереди на '+(-lead)+' м!');
    }
    if(g.phase===6){
      const line=g.late?'Камиль · Стойте! Куплю эту плёнку. Только никому не показывайте.':'Камиль · Вай, да это я в папахе! Куда вы с моей первой ролью?';
      return walk(u,square,6,'Плёнка на базаре','Поговори с водителем у базара. На плёнке вся старая улица.',line,[['film','Кто на плёнке?']]);
    }
    if(g.phase===7)return vote(g,i,players,now,square,'Судьба плёнки',
      'Камиль · Хотите кино для всего села? Тогда сперва вырежьте, как я с табуретки лечу!',
      ['Смонтировать','Вернуть ему']);
    if(g.give)return walk(u,cafe,5,'Вернуть Камилю','Передай оригинал Камилю у Мархарая. Он обещал семейную копию для школы.',
      'Камиль · Расул, ты видел? Хоть кто-то умеет держать слово.',[['deliver','Отдать плёнку']]);
    return walk(u,school,6,'Кино у школы','Отнеси готовую плёнку во двор школы. На монтаж ушли четыре секунды.',
      'Камиль · А падение я сыну покажу. Он тоже на эту табуретку лезет.',[['deliver','Свет!']]);
  }
  const poles=[[98.3,87.6],[105.2,89.8],[101.7,97.3]],tone=['Низ','Середина','Верх'];
  function signalView(g,i,players,now){
    const u=players[i];
    if(g.phase===1){
      const j=assigned(g,i,players,3);
      if(j<0)return guide(tower,5,'У антенн','Твой канал записан. Остальные ловят ещё '+(3-[1,2,4].filter(k=>g.done&k).length)+'.','Мадина · Сложим три сигнала по порядку, вдруг услышим голос.');
      return walk(u,poles[j],2.65,'Антенна №'+(j+1),'Сними показание. Запомни три частоты в порядке номеров.',
        g.done?'Уже поймали · '+g.tones.map((v,k)=>(g.done&1<<k)?tone[v]:'…').join(' / '):'Мадина · Сначала короткая проба. Куда стрелка указывает?', [['sample'+j,'Слушать']]);
    }
    if(g.phase===2){
      const live=active(g,players),turn=live[g.beat%live.length];
      const hint=g.tones.map((v,k)=>k===g.beat?'['+tone[v]+']':tone[v]).join(' · ');
      return walk(u,tower,5,turn===i?'Частота '+(g.beat+1)+' / 3':'Твой канал готов',
        turn===i?'Повтори запись для антенны №'+(g.beat+1)+'. За ошибку придётся повторить цепочку.':'Встань у приёмника. Следующий канал ловит игрок №'+(turn+1)+'.',
        g.wrong?'Запись · '+hint:'Запись · '+g.tones.map(v=>tone[v]).join(' · '),
        turn===i?tone.map((s,k)=>['dial'+g.beat+k,s]):[]);
    }
    if(g.phase===3){
      const target=g.source?factory:school,here=dist(u,target)<6;
      return walk(u,target,6,here?'Источник сигнала':g.source?'Шум у комбината':'Звонок в школе',
        'В паузах слышно '+(g.source?'стук чеканов. Проверь комбинат.':'школьный звонок. Ищи передатчик у школы.'),
        'Голос · Лот номер два… Мадина · Вай, они весь район сейчас продадут!', [['find','Отключить?']]);
    }
    if(g.phase===4)return vote(g,i,players,now,g.source?factory:school,'Аукцион для своих',
      'Мадина · Это же детский спектакль. Микрофон забыли выключить. Дадим им закончить?',
      ['Дать слово','Выйти в эфир']);
    return walk(u,g.give?tower:square,6,g.give?'Снова к башне':'Сцена на базаре',
      g.give?'Объяви покупателям у ворот, что башня остаётся в селе.':'Поставь школьный спектакль перед слушателями на базаре.',
      g.give?'Голос · Сдачу с башни дадите? Мадина · Сдачу дам, башню оставлю!':'Мадина · Теперь хоть билеты на спектакль продадим.',[['air',g.give?'Объявить':'Начать спектакль']]);
  }

  // Three letters caught in an eddy. The physical letter and the hand-off
  // radius use the same anchored time; no frame-by-frame position packets.
  function letter(g,n,now){
    const t=(now-g.since)*.001+n*2.09+g.seed%19;
    return [shop[0]-4+n*4+sin(t*.88)*1.25,shop[1]+3.6+cos(t*.69+n)*1.85,.88+.28*sin(t*2.5)];
  }
  const stamps=['Красная марка','Синяя марка','Без адреса'];
  function rushView(g,i,players,now){
    const u=players[i];
    if(g.phase===1){
      let k=0,best=Infinity;
      for(let j=0;j<3;j++)if(!(g.done&1<<j)){
        const d=dist(u,letter(g,j,now));
        if(d<best){k=j;best=d}
      }
      return walk(u,letter(g,k,now),2.25,stamps[k],
        'Беги за конвертом и лови на лету. В руках '+[1,2,4].filter(k=>g.done&k).length+' из 3.',
        g.done&4?'На конверте с духами две буквы. П. Р. Кому бы это?':'Патимат · Вай, ногами стой на земле! Конверт сам к тебе спустится.',[['catch'+k,'Поймать']]);
    }
    if(g.phase===2){
      const car=driving(u),pt=road(3050);
      return guide(pt,26,'Выезд к маяку',car?'Письма в салоне. На повороте у маяка позвони водителю.':'За руль. Я повезу письма с первым, кто позвонит водителю.',
        'Патимат · У него в кузове радио на полную. Догони и попроси остановиться.',
        car&&dist(u,pt)<26?[['dial','Позвонить']]:[]);
    }
    if(g.phase===3){
      const van=road(g.m,g.side),lead=i===g.driver,crew=driving(players[g.driver]),
        handover=!lead&&(!crew||now-g.progress>18000)&&driving(u)&&dist(u,road(g.meters))<22;
      const d=dist(u,van),approach=driving(u)&&d<24;
      const stopping=g.m<=1880;
      const pos=lead&&!stopping?road(max(g.m,g.meters-42)):van;
      return guide(handover?road(g.meters):pos,22,handover?'Забери конверты':stopping?'У последнего столба':'Догони Газель',
        handover?'Остановись рядом и возьми почту.':lead?'Увидишь Газель рядом — мигни фарами. Письма отдай пешком после остановки.':
        'Перехвати Газель и мигни, чтобы она ждала почтальона. Он подъедет с письмами.',
        stopping?'Газель встала у развилки. Ты ещё успеваешь!':'До последней остановки '+Math.ceil(g.m-1880)+' м. Мигни с расстояния до 24 м.',
        handover?[['relay','Подхватить']]:approach||u?.ride&&d<24?[['flash','Мигнуть']]:[]);
    }
    if(g.phase===4){
      const van=road(g.m,g.side);
      if(i!==g.driver&&!players[g.driver]?.away&&dist(players[g.driver],van)>12&&now-g.since<35000)
        return guide(van,6,'Дождись почтальона','Газель стоит. У друга письма. Подожди его у машины.','Рамазан · Сколько вас на один конверт?');
      return walk(u,van,6,'Два письма водителю','Подойди к остановившейся Газели. Водитель уже выходит.',
        'Водитель · Ты чего моргаешь? Я думал, у меня опять задняя дверь открылась!',[['post','Отдать почту']]);
    }
    if(g.phase===5)return vote(g,i,players,now,road(g.m,g.side),'Письмо без адреса',
      'Водитель · П. Р. — Патимат Расуловна. От него ответа не было сорок лет. Как передадим?',
      ['Лично в руки','Запишем ответ']);
    return walk(u,g.give?cafe:shop,6,g.give?'Столик в Мархарае':'Ждёт у мастерской',
      g.give?'Патимат ждёт у кафе. Включи ей ответ водителя с последнего рейса.':'Отнеси письмо хозяйке. Спроси, зачем она отдала его на почту.',
      g.give?'Водитель · Патимат, я всё ждал тебя у старой остановки. А её, говорят, перенесли.':
        'Патимат · Да я сама себе письмо написала! Хотела, чтобы он наконец зашёл.',[['reply',g.give?'Включить':'Вручить']]);
  }
  const pollPhase={case:7,signal:4,rush:5},total={case:9,signal:6,rush:7};
  function vote(g,i,players,now,pt,title,line,labels){
    const voters=electorate(g,players),cast=voters.filter(j=>g.ballots[j]!=null);
    const count=g.deadline?' · '+cast.length+'/'+voters.length+' · '+max(0,Math.ceil((g.deadline-now)/1000))+' с':'';
    const detail=(cast.includes(i)?'Твой выбор · '+labels[g.ballots[i]]:'Голосуйте вместе. При ничьей решает капитан.')+count;
    return guide(pt,8,title,detail,line,labels.map((s,k)=>['vote'+k,s]));
  }
  function view(g,i,players,now){
    const p=entry[g.key],first=g.phase===0;
    const [a,b,c,button]=intros[g.key];
    const v=first?walk(players[i],p,4,a,b,c,[['start',button]]):
      (g.key==='case'?caseView:g.key==='signal'?signalView:rushView)(g,i,players,now);
    if(first){
      const offset=[0,-1.16,1.16,2.25][i]||0;
      v.spawn=g.key==='rush'?[p[0]-offset,p[1]-1.8,PI/2]:[p[0]-sin(p[2])*offset,p[1]+cos(p[2])*offset,p[2]];
    }
    return {...v,role:item(g).roles[i],step:(g.phase+1)+' / '+total[g.key]};
  }
  // A cast ballot survives a connection dropout. A player who loses
  // coverage before choosing does not hold up the remaining party.
  const electorate=(g,players)=>g.members.map((_,j)=>j).filter(j=>g.ballots[j]!=null||players[j]&&!players[j].away);
  function tally(g,players,now){
    const ids=electorate(g,players),votes=ids.filter(i=>g.ballots[i]!=null);
    if(!votes.length||votes.length!==ids.length&&now<g.deadline)return;
    const yes=votes.reduce((sum,n)=>sum+g.ballots[n],0),lead=g.members.indexOf(g.lead);
    g.give=yes*2===votes.length?!!(g.ballots[lead]??g.ballots[votes[0]]):yes*2>votes.length;
    shift(g,now);
  }
  function finish(g){
    const end=(title,text,loss)=>g.end={title,text,reward:item(g).reward-loss};
    if(g.key==='case'){
      const effect=g.late?'Камиль успел к плёнке первым и забрал дубликат. ':'Заезд остался за вами. ';
      const pay=(g.late?145:0)+(g.peek?100:0)+min(90,30*g.wrong);
      return g.give?end('Копия для своих',effect+'Камиль вернул запись семье и оставил школьникам свой первый фильм. Падение с табуретки тоже.',pay):
        end('Кино под звёздами',effect+'У школы собралась вся улица. Камиль сам рассказал, как падал. Теперь все просят вторую серию.',pay);
    }
    if(g.key==='signal'){
      const pay=min(160,g.wrong*40);
      return g.give?end('Башня снята с торгов','Мадина отпустила покупателей. Один всё-таки попросил позвонить, если будут продавать вид с крыши.',pay):
        end('Аншлаг у базара','Школьники доиграли спектакль на площади. За право сидеть в первом ряду снова начались торги.',pay);
    }
    const pay=g.late?140:0;
    return g.give?end('Второй первый рейс','Патимат дослушала голосовое до конца. Утром у Мархарая ждали уже две чашки и одна Газель.',pay):
      end('Обратный адрес','Патимат забрала письмо и на конверте написала свой адрес. «Вот теперь пусть сам дорогу ищет».',pay);
  }
  // Accept progress on the continuous road, with latency tolerance for a
  // pulse arriving after an older full snapshot. The final town turn is not
  // part of either run. A second driver can physically take over after a stop.
  function run(g,{players,now,dt}){
    const carrier=players[g.driver],pursuit=g.key==='case',direction=pursuit?1:-1;
    const end=pursuit?1700:1880,elapsed=(now-g.go)*.001;
    if(driving(carrier)){
      const radius=min(135,22+max(0,now-g.progress)*.05);
      const {m,gap}=globalThis.MayakTrack.project(carrier.x,carrier.z,g.meters,radius);
      const next=(m-g.meters)*direction;
      if(gap<14&&next>0&&next<=radius){
        g.meters=pursuit?min(end,m):max(end,m);
        g.progress=now;
      }
    }
    if(g.m!==end&&now>=g.go){
      const ahead=(g.meters-g.m)*direction;
      const delay=g.bait&&g.bait-now>11000;
      let speed=pursuit?min(23,11.8+.085*ahead+min(2,g.wrong)*.95):min(13,9.3+.095*ahead);
      speed=max(pursuit?6.6:5.7,speed);
      g.v=delay?3:speed;
      g.m+=direction*g.v*min(dt,elapsed);
      g.side=pursuit?1.76-.6*sin(elapsed*.53):-1.72;
      if(direction*(end-g.m)<=0){g.m=end;g.v=0}
    }
    if(pursuit&&g.meters>1693){
      g.late=g.m===end;
      shift(g,now);
    }
  }
  function step(g,ctx){
    if(g.end)return;
    const {now,players,i,action}=ctx;
    const phase=g.phase,key=g.key;
    // Validate commands against the same local affordance that drives the
    // action button. Stale input cannot name an arbitrary object or role.
    const doIt=action&&i>=0&&i<g.members.length&&players[i]&&!players[i].away&&
      view(g,i,players,now).actions.some(a=>a[0]===action);
    if(phase===pollPhase[key]){
      if(doIt&&(!g.deadline||now<g.deadline)){g.ballots[i]=Number(action.at(-1));g.deadline??=now+25000}
      if(g.deadline)tally(g,players,now);
      return;
    }
    if(phase===0){
      if(doIt){g.tasks=g.members.length;shift(g,now)}
      return;
    }
    if(key==='case'&&phase===5||key==='rush'&&phase===3){
      if(doIt&&action==='bait')g.bait=now+17000;
      if(doIt&&action==='relay'){g.driver=i;g.progress=now}
      if(doIt&&action==='flash'){
        g.late=g.m===1880;g.v=0;shift(g,now);return;
      }
      run(g,ctx);
      return;
    }
    if(!doIt)return;
    if(phase===pollPhase[key]+1)return finish(g);
    if(key==='case'){
      if(phase===1){
        g.done|=1<<Number(action.at(-1));
        if(g.done!==(1<<g.tasks)-1)return;
      }else if(phase===2){
        if(Number(action.at(-1))!==g.trueBag){g.wrong++;return}
        g.holder=i;
      }else if(phase===3)g.peek=action==='peek';
      else if(phase===4){
        g.driver=i;g.meters=10;g.m=-3;g.v=0;g.side=1.76;
        g.progress=now;g.go=now+(g.tasks>=3?4200:1800);
      }
    }else if(key==='signal'){
      if(phase===1){
        g.done|=1<<Number(action.at(-1));
        if(g.done!==7)return;
        g.beat=0;
      }else if(phase===2){
        if(Number(action.at(-1))!==g.tones[g.beat]){g.beat=0;g.wrong++;return}
        if(++g.beat!==3)return;
        g.source=!!(g.seed%2);
      }
    }else if(phase===1){
      g.done|=1<<Number(action.at(-1));
      if(g.done!==7)return;
    }else if(phase===2){
      g.driver=i;g.meters=3050;g.m=2977;g.v=0;g.side=-1.72;
      g.progress=now;g.go=now;
    }
    shift(g,now);
  }

  // Everything below this line is presentation. Live game actors still go
  // through the normal costume, vehicle suspension and engine sound systems.
  const conversations={
    case:{
      0:[0,[[1,'За кожаным чемоданом в отель. Я тебе за закрытые замки сто сверху дам.','point'],[0,'А зачем на пустой чемодан два замка?'],[1,'Вот это мне в тебе и не нравится. Сразу с правильного вопроса начинаешь.']]],
      3:[0,[[0,'Расул, там киноплёнка торчит.'],[1,'Не дёргай! Всё село на этой ниточке висит.','point']]],
      6:[2,[[1,'Вай, сколько же вы из-за меня бензина сожгли!','argue'],[0,'Чемодан твой?'],[1,'Чемодан отца. А мальчик в папахе на этой плёнке — я. Мне тогда пять было.']]]
    },
    signal:{
      0:[3,[[1,'Кто на радио сказал, что мы башню продаём? Там уже двое с рулеткой!','point'],[0,'Куда они собрались её унести?'],[1,'Не знаю. Пока до крыши не добрались, найди, откуда идёт сигнал.']]],
      4:[3,[[1,'Да это дети репетируют! Микрофон со сцены остался в эфире.'],[0,'А рулетка у кого?'],[1,'У моего дяди. Он сейчас башню на крышу Приоры привяжет.','point']]]
    },
    rush:{
      0:[7,[[1,'Догоните мою почту! Два конверта с маркой, третий — с духами.','point'],[0,'А у третьего адрес где?'],[1,'Водитель знает. У него даже почерк мой до сих пор перед глазами.']]],
      5:[4,[[1,'Патимат… Я ей сорок лет назад обещал зайти. А адрес её постеснялся спросить.'],[0,'Четыре улицы, Рамазан. За сорок лет?'],[1,'Тогда ещё три было. Ну что, поможешь ответить?','give','key']]]
    }
  };
  function scene({T,world,p,cam,film,canFilm}){
    const assets=new Map(),group=new T.Group(),shown=new Set();
    world.scene.add(group);
    const brass=0xeabe6e,leather=0x5c291c,steel=0x303641;
    const cube=new T.BoxGeometry(),peg=new T.CylinderGeometry(.5,.5,1,16),mat=new Map();
    function part(parent,shape,color,w,h,d,x,y,z,glow=false){
      const k=color+(glow?'g':'');
      if(!mat.has(k))mat.set(k,glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,
        metalness:color===brass?.71:.13,roughness:color===brass?.34:.67}));
      const o=new T.Mesh(shape,mat.get(k));
      o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=!glow;parent.add(o);return o;
    }
    const box=(o,...args)=>part(o,cube,...args),post=(o,...args)=>part(o,peg,...args);
    function suit(o,n){
      box(o,leather,.68,.44,.205,0,-.309,0);
      box(o,0x33170c,.69,.45,.012,0,-.309,.038);
      box(o,0x391c12,.236,.038,.045,0,-.022,0);
      for(const s of [-1,1]){
        box(o,n<2?0x4384e0:0xc23325,.058,.452,.22,s*.199,-.309,0);
        box(o,brass,.036,.076,.026,s*.101,-.06,0);
        for(const y of [-.50,-.118])box(o,brass,.059,.067,.219,s*.315,y,0);
        box(o,brass,.048,.036,.233,s*.2,-.186,0);
        const symbol=post(o,0xf5c772,.174,.008,.174,0,-.319,.108*s,true);
        symbol.rotation.x=PI/2;
        if(n%2){
          for(let j=0;j<8;j++){
            const a=j*PI/4;
            box(o,brass,.021,.036,.009,sin(a)*.116,-.319+cos(a)*.116,s*.108,true).rotation.z=-a;
          }
        }else post(o,leather,.143,.012,.143,.038,-.308,.115*s).rotation.x=PI/2;
      }
    }
    function radio(o){
      post(o,steel,.26,.09,.26,0,.045,0);
      post(o,steel,.05,1.12,.05,0,.56,0);
      box(o,0x964921,.55,.336,.225,0,1.11,0);
      box(o,0x30323c,.516,.293,.231,0,1.11,0);
      for(const s of [-1,1]){
        post(o,brass,.022,.88,.022,s*.285,1.69,0).rotation.z=-s*.36;
        for(let j=-1;j<2;j++)box(o,0xecc78d,.032,.016,.238,s*.18+j*.044,1.03,0);
      }
      box(o,0xf3cb72,.47,.087,.235,0,1.182,0,true);
      o.pin=box(o,0xe43b13,.015,.099,.242,0,1.182,0,true);
      post(o,brass,.122,.243,.122,0,1.029,0).rotation.x=PI/2;
    }
    function envelope(o,n){
      box(o,0xffedc3,.368,.22,.022,0,0,0);
      for(const s of [-1,1])box(o,0xb38a5c,.206,.009,.027,.09*s,.045,0).rotation.z=s*.48;
      box(o,[0xc33124,0x2362ba,0xb45684][n],.063,.075,.033,.125,.043,0);
      if(n===2)post(o,0xbe384b,.052,.04,.052,0,-.003,0).rotation.x=PI/2;
      else for(let j=0;j<3;j++)box(o,0x50342d,.115+j*.019,.009,.028,-.043,-j*.026-.008,0);
    }
    function cinema(o){
      for(const s of [-1,1]){
        box(o,steel,.074,2.4,.067,s*1.63,1.19,0);
        box(o,steel,.164,.1,1.05,s*1.63,.045,0);
      }
      box(o,0x282129,3.38,1.916,.065,0,1.73,0);
      box(o,0xffdfa7,3.23,1.78,.07,0,1.73,0,true);
      for(let j=-6;j<=6;j++){
        const h=.29+.13*cos(j*.7)-.024*j;
        box(o,0x84604b,.236,h,.082,j*.245,.84+h*.5,0);
        for(const y of [0,.119])box(o,0xffcb71,.041,.045,.089,j*.245,.93+y,0,true);
      }
      post(o,0x644130,.29,.947,.29,.1,1.334,0);
      for(let j=0;j<8;j++)box(o,0x644130,.054,.084,.057,.1+.11*sin(j*PI/4),1.83,.11*cos(j*PI/4));
      o.sun=post(o,0xfff5df,.342,.103,.342,-.43,2.072,0,true);o.sun.rotation.x=PI/2;
    }
    const cast=[[2,2],[4,3],[5,1],[0,5],[2,4],[0,2],[4,1],[3,4,3]];
    let carried,smoothed,stamp,lastCar;
    function clearGrip(){if(carried&&carried.owner.chorePose===carried.pose)delete carried.owner.chorePose;carried=null}
    function tick(g,i,players,now,dt,peers=[]){
      const output=[],k=g.key,s=g.phase,t=now*.001;
      clearGrip();
      group.visible=!p.inside&&!cam.shot;
      for(const o of assets.values())o.visible=false;
      if(!group.visible)return output;
      function put(id,point,fn,j=0){
        if(dist(p,point)>56)return;
        const [x,z]=point,y=world.ground(x,z);if(y==null)return;
        let o=assets.get(id);
        if(!o){o=new T.Group();fn(o,j);assets.set(id,o);group.add(o)}
        o.position.set(x,world.walkFloor(x,z,y+.65)??y,z);o.visible=true;
        return o;
      }
      function actor(n,[x,z],id='caller'){
        if(hypot(p.x-x,p.z-z)>50||world.ground(x,z)==null)return;
        const [look,profile,hero=0]=cast[n];
        output.push({pid:'case-'+id,x,z,a:Math.atan2(p.z-z,p.x-x),inside:0,car:-1,look,profile,hero,speed:0});
      }
      function vehicle(car,pt,v=0){
        if(dist(p,pt)>125||!world.orderCar(car)||world.ground(...pt)==null)return;
        const [x,z]=pt,a=pt[2]+(k==='rush'?PI:0);
        const sweepFrom=lastCar&&hypot(lastCar.x-x,lastCar.z-z)<4?lastCar:undefined;
        output.push({pid:'case-auto',x,z,a,speed:v,sway:0,spin:0,car,paint:0,inside:0,look:car===8?2:5,
          profile:car===8?4:1,peer:true,courseBody:true,sweepFrom});
        lastCar={x,z,a};
      }
      const conversation=conversations[k][s],where=entry[k];
      const aim=s===0?where:k==='case'?(s===3?bag(g.trueBag):square):k==='rush'&&s===5?road(g.m,g.side):g.source?factory:school;
      const shot=g.id+'-'+s;
      if(conversation&&canFilm?.()&&film&&!shown.has(shot)&&dist(p,aim)<4.4&&foot(p)&&abs(p.speed||0)<.24){
        shown.add(shot);
        film.scene(conversation[0],item(g).title,conversation[1],{tag:'Есть дело · '+(s+1)+' / '+total[k],cta:'Продолжить'});
        group.visible=false;
        return output;
      }
      if(!s){
        const c=k==='rush'?0:cos(where[2]),b=k==='rush'?1:sin(where[2]);
        actor(conversation[0],[where[0]+1.53*c-1.10*b,where[1]+1.53*b+1.10*c-(k==='rush'?1.8:0)]);
      }else if(k==='case'){
        if(s<5){
          actor(4,[-1562.43,124.5]);
          if(g.tasks===1)actor(5,[-1561.2,125.3],'helper');
          vehicle(9,road(-3,1.76));
          for(let n=0;n<4;n++){
            const holder=players[g.holder],owner=g.holder===i?p:peers.find(x=>x.pid===holder?.pid)||holder;
            const carriedHere=n===g.trueBag&&s>=3&&foot(owner);
            if(n===g.trueBag&&s>=3&&!carriedHere)continue;
            const pt=carriedHere?[owner.x,owner.z]:bag(n);
            const o=put('bag'+n,pt,suit,n);
            if(o){
              if(carriedHere){
                const a=owner.a;
                o.rotation.y=-a;
                o.position.set(owner.x-.44*sin(a),(owner.supportY??o.position.y)+.79+(owner.lift||0),owner.z+.44*cos(a));
                if(owner===p||owner!==holder){
                  carried={owner,pose:{reach:1,crouch:0,bend:0,handle:o.position.clone(),tool:o}};
                  owner.chorePose=carried.pose;
                }
              }else{o.position.y+=.531;o.rotation.set(0,0,0)}
            }
          }
        }else if(s<8){
          if(s>5)actor(2,[-10.88,14.18]);
        }else if(g.give)actor(2,[23.55,53.79]);
        else{
          actor(2,[school[0]+1.6,school[1]-.65]);
          const o=put('screen',[school[0]-1.15,school[1]+2.65],cinema);
          if(o){o.rotation.y=-.44;o.sun.position.x=sin(t*.28)*.88}
        }
      }else if(k==='signal'){
        const points=s===1?poles:s===2?[tower]:s<5?[g.source?factory:school]:[g.give?tower:square];
        points.forEach(([x,z],j)=>{
          const o=put('radio'+j,[x+(s===1?0:.91),z],radio);
          if(o){
            o.rotation.y=Math.atan2(p.x-x,p.z-z);
            o.pin.position.x=.18*(s===1?g.tones[j]-1:sin(t*3));
          }
        });
        if(s===4||s===5)actor(3,[points[0][0]-1.43,points[0][1]+.62]);
      }else if(s===1){
        actor(7,[shop[0]+1.95,shop[1]-.43]);
        for(let j=0;j<3;j++)if(!(g.done&1<<j)){
          const pt=letter(g,j,now),o=put('post'+j,pt,envelope,j);
          if(o){
            o.position.y+=pt[2];o.rotation.set(.41*sin(4*t),Math.atan2(p.x-pt[0],p.z-pt[1]),.32*sin(t*3+j));
          }
        }
      }else if(s===6){
        const [x,z]=g.give?cafe:shop;
        actor(7,[x+1.3,z-.54]);
      }
      if(k==='case'&&s===5||k==='rush'&&s>=3&&s<6){
        const sign=k==='rush'?-1:1;
        const m=g.m+sign*g.v*min(.22,max(0,(now-g.at)*.001));
        if(g.id!==stamp||!g.v||abs(smoothed-m)>12)smoothed=m;
        else smoothed+=(m-smoothed)*(1-Math.exp(-max(0,dt)*12));
        stamp=g.id;
        vehicle(k==='case'?9:8,road(smoothed,g.side),g.v);
        if(s>3&&k==='rush')actor(4,road(g.m-1,g.side+2.6));
      }
      return output;
    }
    function dispose(){
      clearGrip();world.scene.remove(group);
      cube.dispose();peg.dispose();mat.forEach(m=>m.dispose());assets.clear();shown.clear();
    }
    return {tick,dispose};
  }
  return {items,start,step,view,scene};
})();
