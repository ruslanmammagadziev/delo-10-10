// The same six acts run in a solo session and on the trip server. Every
// destination, turn, target and cost is derived from the room and its poses.
globalThis.KubachiClanStories=(()=>{
  const {sin,cos,hypot,PI,min,max,exp,abs}=Math;
  const items=[
    {key:'fridge',title:'Гасан, ты серьёзно?',caller:'Ахмед',place:'У школы',minutes:5,reward:590,
      intro:'Помнишь, Гасану диван тащили? Теперь холодильник! Говорит, там колёсики. Про тормоза почему-то молчит.',
      roles:['Рулевой','На тормозе','Страховщик','Грузчик']},
    {key:'power',title:'Кто выключил Кубачи?',caller:'Мадина',place:'Вечер у школы',minutes:7,reward:720,
      intro:'В самый разгар праздника погас свет. А за минуту до этого со сцены унесли тридцать метров провода и чайник.',
      roles:['Механик','Снабженец','Осветитель','Ведущий']},
    {key:'setup',title:'Подстава',caller:'Мурад',place:'Отель «Кубачи»',minutes:9,reward:930,
      intro:'Купил Приору. У отеля их две, один в один. А ключ в замке не крутится! Второй водитель уже со двора выезжает!',
      roles:['Водитель','Наводчик','Свидетель','Перехватчик']},
    {key:'master',title:'Последний заказ мастера',caller:'Рамазан',place:'Мастерская',minutes:8,reward:855,
      intro:'Заказчица говорит, вчера получила браслет от моего отца. А его уже семь лет как нет. Найди оттиск и узнай, чья работа.',
      roles:['Гравёр','Архивист','Ученик','Пробирщик']},
    {key:'ram',title:'Операция «Баран»',caller:'Патимат',place:'Поле у школы',minutes:4,reward:530,
      intro:'Баран унёс ключ от кладовой на рогах. Приманка есть. Верёвка есть. Уважения ко мне у него нет!',
      roles:['Пастух','Загонщик','Приманка','Сторож']}
  ];
  const entries={fridge:0,power:1,setup:2,master:3,ram:4};
  const item=g=>items[entries[g.key]];
  const field=(x,z,a=0)=>[-211+x,-10+z,a];
  const road=(m,lane=0)=>globalThis.MayakTrack.at(m,lane);
  const hotel=[-1567.4,126.6,-1.89],atelier=[-384.4,-892.2,PI/2],works=[-445.4,-924.4],cafe=[22.33,53.18],market=[-8.72,13.44];
  const startPoint={fridge:field(-6.8,0),power:field(-4,0),setup:hotel,master:atelier,ram:field(-5,0)};
  const station={fridge:field(-4.3,0),power:field(1.35,0),setup:hotel,master:works,ram:field(.7,.5)};
  const colors=['синий','медный','белый'],marks=['Лист','Завиток','Ромб'];
  const locations={
    fridge:[[field(-3.34,-2.27),'Ремень','Снять ремень','Сними рыжий ремень с запаски слева от тележки.'],[field(.25,2.68),'Ручка','Прикрепить','Забери рычаг с ящика инструментов.'],[field(6,0),'Подушки','Разложить','Положи мягкие подушки в конце спуска.']],
    power:[[field(-1.7,-2.12),'Топливо','Заправить','Проверь запас у красной канистры.'],[field(4.35,2.69),'Свет','Проверить','Найди лампу, у которой контакт отходит.'],[field(4.35,-2.69),'Кабель','Соединить','Отнеси конец кабеля к сцене.']],
    setup:[[[-1568.45,123.65],'Техпаспорт','Сверить','Сверь номер в техпаспорте.'],[[-1562.5,124.5],'Портье','Расспросить','Портье записал, кто оставил ключи.'],[[-1575.11,122.48],'Выезд','Снять метку','Найди запись у выезда. Куда свернул водитель?']],
    master:[[[-383.45,-890.73],'Архив','Открыть','В архиве остался первый фрагмент орнамента.'],[works,'Комбинат','Снять оттиск','Сними оттиск со второй пробы на комбинате.'],[[-387.2,-889.3],'Письмо','Развернуть','Под сургучом — третья метка.']],
    ram:[[field(-2.65,2.3),'Кормушка','За яблоком','Возьми яблоко у кормушки.'],[field(2,-2.8),'Колокольчик','Подобрать','У калитки валяется колокольчик.'],[field(5.5,0),'Загон','Отворить','Открой загон с зелёной калиткой.']]
  };
  const reveals={
    fridge:['Сюрприз Гасана','Заглянуть','Вот почему он так тяжело шёл! Внутри три таза чуду для школьной ярмарки.'],
    power:['Проверить линию','За сцену','В соседнем дворе от нашей сцены питается проектор. Там дед показывает детям старые съёмки Кубачи.'],
    setup:['У обочины','Сверить ключи','На ключах одинаковые номера. В багажнике — таблички «Учебная». Портье перепутал два комплекта!'],
    master:['На браслете','Спросить','Клеймо отца, а последний завиток сделала его ученица. Она все семь лет боялась поставить своё имя.'],
    ram:['В загоне','Снять ключ','На рогах ключ от старой кладовой с инструментами. А Патимат всё думала, куда делся её первый чекан.']
  };
  const endings={
    fridge:[[market,'На базар','К ярмарке','Накормить','Холодное чуду','Чуду кончилось раньше, чем Гасан включил холодильник. Зато внутрь отлично поместился весь дневной сбор.'],
      [cafe,'В Мархарай','В кафе','Подать к чаю','До первого гостя','Холодильник поставили в Мархарае. Гасан пообещал завтра привезти кухню. Никто не взял трубку.']],
    power:[[field(5.35,-3.2),'На сцену','Включить сцену','Дать свет','Концерт с перерывом','Пальтар станцевал при свете, а дед крутил кино в антракте. Архив впервые собрал полный стадион.'],
      [field(5.35,3.2),'К проектору','Показать кино','Начать сеанс','Сеанс у школы','Узнали пальтара на старой плёнке. Все эти годы под маской танцевал школьный завхоз.']],
    setup:[[hotel,'К портье','Вернуть ключи','Обменять','Две Приоры','Портье привязал к каждому ключу свой цвет. Мурад попросил ещё и верёвочку до машины.'],
      [market,'На базар','Позвать свидетеля','Сверить бумаги','Один хозяин','Обе Приоры оформлены на автошколу. Деньги Мураду вернули. Теперь его учат читать договор до покупки.']],
    master:[[atelier,'В мастерскую','Два клейма','Скрепить','Два мастера','На застёжке теперь два клейма. Заказчица попросила второй браслет, уже у ученицы.'],
      [works,'На комбинат','Для учеников','Отдать эскиз','Открытый урок','Ученица вышла к ребятам с отцовским эскизом. Рамазан впервые сел за заднюю парту.']],
    ram:[[field(-3,3.6),'К кладовой','Вернуть ключ','Отдать','Хозяйка нашлась','Патимат открыла кладовую. На первом чекане — баран с яблоком. Видимо, это у них семейное.'],
      [field(-3,-3.6),'К школьникам','Урок чеканки','Вручить','Модель за яблоки','Патимат показала детям, как чеканить завиток. Модель спокойно позировала за два яблока в час.']]
  };
  const errands={
    fridge:['Угости ребят на базаре. Гасан встречает у ярмарки.','В Мархарае уже ставят чайники. Занеси чуду в кафе.'],
    power:['Подключи сцену для выступления пальтаров.','Дай свет деду у экрана за сценой.'],
    setup:['Обменяй ключи у портье в отеле.','Сверь договор с инструктором автошколы на базаре.'],
    master:['В мастерской поставь два клейма на застёжке.','Передай эскиз ученикам на комбинате.'],
    ram:['Верни Патимат ключ у кладовой.','Отнеси чекан детям на поле у школы.']
  };
  const cast={fridge:1,power:3,setup:8,master:4,ram:7};
  const intros={
    fridge:['Он хоть пустой?','Конечно! Только дверцу по пути не открывай.','Снять с упора'],
    power:['А резерв у вас где?','За сценой. Сначала собери всех, по одному они каждый раз приносят удлинитель.','Искать причину'],
    setup:['Может, это ты на его машине?','Вот именно это я ему и хочу сказать, пока он первым не сказал!','На поиски'],
    master:['У него были ученики?','Одна. Только она клянётся, что ни разу не брала его клеймо.','Изучить заказ'],
    ram:['Его хоть как зовут?','Шеф. И он, по-моему, это слишком буквально понял.','Зайти с фланга']
  };
  const node=(g,u)=>u&&!u.away&&!u.inside&&!u.ride&&u.car<0;
  const dist=(u,[x,z])=>!u||u.away||u.inside?Infinity:hypot(u.x-x,u.z-z);
  const live=players=>players.map((u,j)=>u&&!u.away?j:-1).filter(j=>j>=0);
  const put=(g,now)=>{g.phase++;g.since=g.turnAt=now;g.note=''};
  const say=(g,now,line)=>{g.note=line;g.until=now+3500};
  const past=(g,now)=>now<g.until?g.note:'';
  function start(g,now){
    g.since=now;g.turnAt=now;g.done=g.fault=g.beat=0;g.votes={};g.note='';
    g.stamp=[g.seed%3,(g.seed+1+(g.seed>>>4)%2)%3,(g.seed>>>8)%3];
    g.hazards=[(g.seed%2?1:-1),(g.seed%4>1?-1:1),(g.seed%2?-1:1)];
    g.cart={x:-4.3,z:0,lane:0,v:0,mark:0};
    g.ram={x:.7,z:.5,a:PI,v:0,leader:-1};
    g.m=10;g.race=0;g.help=0;
  }
  const task=(g,i,players,now)=>{
    const seats=live(players),jobs=locations[g.key];
    const open=jobs.map((_,j)=>j).filter(j=>!(g.done&1<<j));
    // Roles are reassigned on a disconnect. If a partner has fallen behind
    // any player already standing at that task can stand in for them.
    const nearby=open.filter(j=>dist(players[i],jobs[j][0])<2.8);
    if(now-g.turnAt>18000&&nearby.length)return nearby[0];
    const preferred=open.find(j=>seats[j%seats.length]===i);
    if(preferred!=null)return preferred;
    if(seats.indexOf(i)>=3&&open.length===3)return 2;
    return -1;
  };
  const target=g=>g.key==='fridge'?field(5.35,0):g.key==='power'?field(4.55,0):g.key==='ram'?field(6.25,0):
    g.key==='setup'?road(g.m,2.4):works;
  function view(g,i,players,now){
    const u=players[i],k=g.key,s=g.phase,info=item(g),start=startPoint[k],a=start[2],d=[0,1.15,-1.15,2.3][i]||0;
    const spawn=[start[0]-d*sin(a),start[1]+d*cos(a),a];
    const show=(point,r,title,detail,line='',actions=[],need=true)=>({
      x:point[0],z:point[1],role:info.roles[i],step:(s+1)+' / 6',r,spawn,title,detail,
      line:need&&!node(g,u)&&dist(u,point)<=r?'Остановись рядом и выйди из машины.':line,
      actions:dist(u,point)<=r&&(!need||node(g,u))?actions:[]});
    if(!s)return show(start,4,info.place,info.intro,info.caller+' · '+intros[k][1],[['start',intros[k][2]]]);
    if(s===1){
      const j=task(g,i,players,now),n=[1,2,4].filter(b=>g.done&b).length;
      const line=k==='master'?'Оттиски · '+g.stamp.map((m,i)=>g.done&1<<i?marks[m]:'?').join(' / '):past(g,now);
      if(j<0){
        const open=locations[k].findIndex((_,j)=>!(g.done&1<<j));
        return show(locations[k][open][0],2.7,'Помочь · '+n+'/3','Собирайтесь у последней метки. Если друг задержится, сможешь подменить его.',line);
      }
      const [spot,title,verb,detail]=locations[k][j];
      return show(spot,2.8,title+' · '+n+'/3',detail,line,[['part'+j,verb]]);
    }
    if(s===2){
      const spot=station[k],members=live(players);
      if(k==='fridge'){
        const c=g.cart,position=field(c.x,c.z);
        if(!c.v)return show(spot,3,'На спуск','Веди тележку мимо трёх ящиков. Бери левее или правее до столкновения.','Гасан · Тормоз я снял. Он об колесо тёрся!',[['go','Толкнуть']]);
        const side=g.hazards[c.mark];
        return show(position,15,'Спуск · '+c.mark+'/3','Обходи ящики. Второй участник может помочь притормозить.',past(g,now)||(side?'Ящик '+(side<0?'слева':'справа')+'! Обойди с другой стороны.':'Подушки впереди!'),
          [['left','Левее'],['right','Правее'],...(now>=g.help?[['brake','Тормози']]:[])]);
      }
      if(k==='ram'){
        const h=g.ram,l=h.leader,at=field(h.x,h.z);
        const here=dist(u,at)<=3.55;
        const line=past(g,now)||(l===i?'Не убегай дальше пяти метров. Веди Шефа к зелёным воротам.':'Патимат · С яблоком иди к нему. Позвонишь сзади — он вперёд побежит.');
        const goal=l===i?target(g):at;
        return {...show(goal,2,'Шеф · '+Math.round(hypot(h.x-6.25,h.z))+' м','Подманивай яблоком, веди к зелёным воротам. Колокольчик гонит от игрока.',line),
          actions:here&&node(g,u)&&now>=g.help?[['lure',l===i?'Ещё яблоко':'Подманить'],['bell','Позвонить']]:[]};
      }
      if(k==='setup'){
        const running=g.race>0,pt=road(g.m,1.84),near=dist(u,pt)<29;
        const driver=u?.car>=0&&!u.ride,passenger=!!u?.ride;
        if(!running)return show(pt,29,'За Приорой','Садись за руль у отеля. Можно вместе. Приора уйдёт к первому повороту.',
          'Мурад · Догоните его и два раза моргните фарами!',driver?[['go','В погоню']]:[],false);
        const gap=Math.round(dist(u,pt));
        const ready=now>=g.help&&(driver||passenger);
        return show(pt,29,g.m>=1060?'У обочины':'Приора · '+(Number.isFinite(gap)?gap:'…')+' м',
          'Догони Приору и дважды мигни ей с близкого расстояния. Пассажир тоже может подать сигнал.',
          past(g,now)||(g.m>=1060?'Приора остановилась. Подъезжайте ближе и дайте сигнал.':near?'Мурад · Давай, моргай!':'Серебристая Приора идёт по дороге к базару.'),
          ready?[['lights'+g.beat,'Моргнуть '+(g.beat+1)+'/2']]:[],false);
      }
      const eligible=members.filter(n=>node(g,players[n])&&dist(players[n],spot)<=4.35);
      const turn=eligible[g.beat%eligible.length],mine=turn===i||now-g.turnAt>13000;
      const line=!eligible.length?(k==='power'?'Встречайтесь у генератора перед сценой.':'К верстаку у комбината. Смотри на оттиск справа налево.'):mine?'':'Очередь игрока №'+(turn+1)+'. Следи за его ходом.';
      if(k==='power'){
        const meter=max(0,now-g.turnAt)%2700/2700;
        return {...show(spot,4.35,'Пуск · '+g.beat+'/3',members.length>1?'На зелёной метке тяни трос. Следующий рывок за товарищем.':'Трижды потяни трос, когда метка в зелёной зоне.',past(g,now)||line||'Дёрни, когда метка в зелёной зоне.',
          mine?[['spark'+g.beat,'Пуск']]:[]),meter:mine&&dist(u,spot)<=4.35?meter:null};
      }
      const cue=g.stamp.map((m,j)=>j>2-g.beat?'✓':marks[m]).join(' · ');
      return show(spot,4.35,'Клеймо · '+g.beat+'/3','На обратной стороне оттиска порядок узора зеркальный. Начни с правого края.',
        past(g,now)||line||'Справа налево · '+cue,mine?marks.map((m,n)=>['cut'+g.beat+n,m]):[]);
    }
    const pt=target(g),[title,verb,story]=reveals[k];
    if(s===3)return show(pt,k==='setup'?7:4,title,story,k==='fridge'&&g.fault?'Гасан · Главное, что дверь на месте. А царапину магнитиком закроем.':'',[['reveal',verb]]);
    if(s===4){
      const ids=electorate(g,players),cast=ids.filter(j=>g.votes[j]!=null);
      const note=ids.length===1?'Как поступишь?':g.votes[i]==null?'Вместе решите, чем закончить.':'Твой голос · '+endings[k][g.votes[i]][2];
      const time=g.deadline?' · '+Math.ceil(max(0,g.deadline-now)/1000)+' с':'';
      return {...show(pt,6,'Решение · '+cast.length+'/'+ids.length+time,note+(ids.length>1?' При равенстве голосов решает ведущий.':''),story),
        actions:u&&!u.away&&(!g.deadline||now<g.deadline)?endings[k].map((e,n)=>['vote'+n,e[2]]):[]};
    }
    const [where,end,,button]=endings[k][g.choice];
    return show(where,4.6,end,errands[k][g.choice],'Решение · '+endings[k][g.choice][2],[['finish',button]]);
  }
  const electorate=(g,players)=>g.members.map((_,j)=>j).filter(j=>g.votes[j]!=null||players[j]&&!players[j].away);
  function decide(g,players,now){
    const live=electorate(g,players),voted=live.filter(n=>g.votes[n]!=null);
    if(!voted.length||now<g.deadline&&live.length!==voted.length)return;
    const yes=voted.filter(i=>g.votes[i]===1).length;
    g.choice=yes*2===voted.length?(g.votes[g.members.indexOf(g.lead)]??g.votes[voted[0]]):+(yes*2>voted.length);
    put(g,now);
  }
  const gate=n=>-1.6+2.86*n;
  const keep=(n,l,h)=>max(l,min(n,h));
  function trolley(g,cmd,now,dt){
    const c=g.cart;
    if(cmd==='go'){c.v=.87;return}
    if(!c.v)return;
    if(cmd==='left'||cmd==='right')c.lane=cmd==='left'?-1:1;
    if(cmd==='brake'){g.help=now+3500;say(g,now,'Ремень натянут. На секунду ход тише!')}
    // Substep for a slow room heartbeat, ensuring no box can be skipped.
    for(let n=0;n<dt;n+=.05){
      const t=min(dt-n,.05);
      c.x+=t*c.v*(g.help>now+2050?.24:1);
      c.z+=(1.63*c.lane-c.z)*(1-exp(-t*3));
      c.v=min(1.82,c.v+.093*t);
      if(c.mark<3&&c.x>=gate(c.mark)){
        if(g.hazards[c.mark]*c.z<-.38){
          say(g,now,'Чисто! Дальше '+(c.mark===2?'подушки.':g.hazards[c.mark+1]<0?'ящик слева!':'ящик справа!'));
        }else{
          g.fault++;c.v*=.62;say(g,now,'Гасан · Вай, помяли! Скажем, так морозить будет лучше.');
        }
        c.mark++;
      }
      if(c.x>=5.35){c.x=5.35;c.v=0;put(g,now);return}
    }
  }
  function shepherd(g,players,i,cmd,now,dt){
    const h=g.ram,pt=field(h.x,h.z);
    if(cmd){
      g.help=now+890;
      if(cmd==='lure'){
        h.leader=i;h.lured=now+15500;h.panic=0;say(g,now,'Шеф идёт за яблоком. Веди его к зелёной калитке.');
      }else{
        h.leader=-1;h.panic=now+1170;
        h.a=Math.atan2(pt[1]-players[i].z,pt[0]-players[i].x);
        say(g,now,'Шеф рванул от звона. Поймайте его с другой стороны!');
      }
    }
    const leader=players[h.leader],d=dist(leader,pt);
    if(h.leader>=0&&(!node(g,leader)||d>5.9||now>h.lured)){
      h.leader=-1;g.fault++;say(g,now,'Шеф отвлёкся. Покажи ещё яблоко.');
    }
    if(h.leader>=0){
      h.a=Math.atan2(leader.z-pt[1],leader.x-pt[0]);
      h.v=keep((d-.55)*1.76,0,3.8);
    }else if(h.panic>now)h.v=3.38;
    else{
      h.v=.56;
      h.a+=dt*.68;
      if(abs(h.x)>7.1||abs(h.z)>4.34)h.a=Math.atan2(-h.z,-h.x);
    }
    h.x=keep(h.x+h.v*cos(h.a)*dt,-7.3,7.3);h.z=keep(h.z+h.v*sin(h.a)*dt,-4.55,4.55);
    if(h.x>5.28&&abs(h.z)>=1.17)h.x=5.28;
    if(h.x>=5.44&&abs(h.z)<1.17&&(h.leader>=0||h.panic>now)){
      h.x=6.36;h.z=0;h.a=PI;h.v=0;put(g,now);
    }
  }
  function pursuit(g,players,cmd,now,dt){
    if(cmd==='go'){g.race=now;g.v=10;return}
    if(!g.race)return;
    if(cmd){
      if(++g.beat===2){g.v=0;put(g,now);return}
      g.help=now+1380;
      say(g,now,'Водитель заметил сигнал. Второй раз — и съедет на обочину!');
    }
    if(g.m>=1060)return;
    // In a group a second driver can head off the car at an upcoming bend.
    const distance=Math.min(...players.filter(p=>p&&p.car>=0&&!p.ride).map(p=>dist(p,road(g.m,1.84))));
    g.v=g.beat?6:distance<18?11:distance>90?8:10;
    g.m=min(1060,g.m+g.v*dt);
    if(g.m>=1060){g.v=0;g.fault++}
  }
  function step(g,{now,players,dt=0,i=-1,action}){
    if(g.end)return;
    const cmd=i>=0&&i<g.members.length&&players[i]&&!players[i].away&&action&&
      view(g,i,players,now).actions.some(a=>a[0]===action)?action:'';
    if(g.phase===4){
      if(cmd){g.votes[i]=Number(cmd.at(-1));g.deadline??=now+23000}
      if(g.deadline)decide(g,players,now);
      return;
    }
    if(g.phase===2){
      if(g.key==='fridge')return trolley(g,cmd,now,dt);
      if(g.key==='ram')return shepherd(g,players,i,cmd,now,dt);
      if(g.key==='setup')return pursuit(g,players,cmd,now,dt);
      if(!cmd)return;
      if(g.key==='power'){
        const t=max(0,now-g.turnAt)%2700/2700;
        if(t<.3636||t>=.8955){
          g.turnAt=now;g.fault++;say(g,now,t<.3636?'Слишком рано! Жди зелёной зоны.':'Поздно! Ещё один рывок.');return;
        }
      }else if(Number(cmd.at(-1))!==g.stamp[2-g.beat]){
        g.fault++;say(g,now,'Рамазан · Смотри как в зеркале! Начинай справа.');return;
      }
      g.note='';g.turnAt=now;
      if(++g.beat===3)put(g,now);
      return;
    }
    if(!cmd)return;
    if(g.phase===1){
      g.done|=1<<Number(cmd.at(-1));g.turnAt=now;
      if(g.done!==7){say(g,now,live(players).length>1?'Готово! Остальные метки видны участникам команды.':'Готово! Иди к следующей метке.');return}
    }
    if(g.phase===5){
      const [,,,,title,text]=endings[g.key][g.choice];
      g.end={title,text,reward:item(g).reward-min(175,35*g.fault)};
      return;
    }
    put(g,now);
  }
  function scene({T,world,p,cam,film,canFilm}){
    const root=new T.Group(),assets=new Map(),paint=new Map(),shots=new Set();
    world.scene.add(root);
    const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,16),egg=new T.SphereGeometry(.5,12,8),ring=new T.TorusGeometry(.44,.06,7,30);
    const amber=0xe7b05a,coal=0x262831,walnut=0x85482a,cream=0xf6e9c9,red=0xc1412f,sea=0x318478,silver=0xced3db,bright=0xffedac;
    const gold=0xffc345,poppy=0xf13e22,copper=0xcf7e38,oak=0x905830;
    const v=(...a)=>new T.Vector3(...a);
    const halo=new T.RingGeometry(.81,.89,44);
    paint.set(gold,new T.MeshBasicMaterial({color:gold,side:T.DoubleSide}));
    paint.set(poppy,new T.MeshStandardMaterial({color:poppy,emissive:0x631307,roughness:.46}));
    function group(parent,x=0,y=0,z=0){
      const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
    }
    function material(c){
      if(!paint.has(c))paint.set(c,c===bright?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,
        roughness:c===silver||c===amber?.32:.83,metalness:c===silver||c===amber?.67:.08}));
      return paint.get(c);
    }
    function shape(parent,geo,c,x,y,z,w,h,d){
      const o=new T.Mesh(geo,material(c));o.position.set(x,y,z);o.scale.set(w,h,d);
      o.castShadow=o.receiveShadow=true;parent.add(o);return o;
    }
    const box=(o,...args)=>shape(o,cube,...args),ball=(o,...args)=>shape(o,egg,...args);
    const drum=(o,...args)=>shape(o,round,...args);
    function place(key,pt,builder){
      if(dist(p,pt)>54)return;
      const [x,z]=pt,y=world.ground(x,z);if(!Number.isFinite(y))return;
      let o=assets.get(key);
      if(!o){o=group(root);o.name=key;assets.set(key,o);builder(o)}
      o.visible=true;o.position.set(x,world.walkFloor?.(x,z,y+.52)??y,z);
      return o;
    }
    function chest(o,c){
      box(o,walnut,0,.23,0,.86,.46,.58);
      for(const s of [-1,1]){
        for(const z of [-1,1])box(o,c,.388*s,.25,.286*z,.083,.50,.051);
        box(o,amber,0,.31,.309*s,.152,.113,.028);
      }
      for(let j=0;j<4;j++)box(o,c,(j-1.5)*.216,.491,0,.208,.045,.56);
      box(o,coal,0,.536,0,.29,.07,.07);
    }
    function marker(o){
      const base=o.base=group(o,0,.057);
      for(const r of [1,1.13]){
        const h=shape(base,halo,r===1?gold:bright,0,0,0,r,r,1);
        h.rotation.x=-PI/2;h.castShadow=h.receiveShadow=false;
      }
      const tip=o.tip=group(o);
      shape(tip,ring,gold,0,.32,0,.405,.405,.395);
      box(tip,bright,0,.32,0,.14,.14,.05).rotation.z=PI/4;
      for(const s of [-1,1])box(tip,gold,s*.092,.074,0,.246,.058,.052).rotation.z=s*.66;
      tip.traverse(m=>m.castShadow=m.receiveShadow=false);
    }
    function wheel(o){
      // Spare tyre with a coiled ratchet strap and the brass catch.
      const b=group(o,0,.48,0);b.rotation.z=.14;
      for(const z of [-.075,.075])shape(b,ring,coal,0,0,z,1.01,1.01,1.7);
      drum(b,coal,0,0,0,.936,.208,.936).rotation.x=PI/2;
      drum(b,silver,0,0,0,.595,.255,.595).rotation.x=PI/2;
      drum(b,coal,0,0,0,.26,.303,.26).rotation.x=PI/2;
      for(const s of [-1,1]){
        box(b,0xe66721,s*.34,0,0,.142,.79,.349);
        box(b,poppy,s*.34,0,.176,.105,.76,.011);
        box(b,silver,s*.34,.078,.201,.176,.158,.048);
      }
      box(b,amber,0,.077,.19,.546,.093,.039);
      o.rotation.y=-1.14;
    }
    function can(o){
      box(o,poppy,0,.363,0,.536,.753,.328);
      for(const y of [.045,.68])box(o,red,0,y,0,.551,.083,.355);
      for(const x of [-.166,.083])box(o,poppy,x,.789,0,.064,.155,.092);
      box(o,poppy,-.042,.882,0,.318,.066,.096);
      drum(o,coal,.181,.78,0,.136,.101,.136).rotation.z=-.369;
      for(const s of [-1,1])box(o,red,0,.37,.169,.533,.041,.034).rotation.z=s*.914;
      box(o,cream,0,.366,.182,.207,.207,.027).rotation.z=PI/4;
      ball(o,coal,0,.366,.197,.093,.138,.021);
      o.rotation.y=-.87;
    }
    function reel(o){
      drum(o,coal,0,.367,0,.551,.442,.551).rotation.x=PI/2;
      for(const s of [-1,1]){
        drum(o,copper,0,.367,s*.233,.699,.061,.699).rotation.x=PI/2;
        drum(o,coal,0,.367,s*.269,.338,.042,.338).rotation.x=PI/2;
      }
      shape(o,ring,coal,.475,.038,.097,.958,.958,.548).rotation.x=PI/2;
      box(o,sea,.817,.094,.496,.226,.138,.138).rotation.y=-.366;
      o.rotation.y=-1.3;
    }
    function light(o){
      for(const s of [-1,1])box(o,coal,0,.1,s*.176,.741,.064,.058);
      for(const x of [-.281,.281])box(o,copper,x,.398,0,.053,.745,.06);
      box(o,amber,0,.663,0,.558,.485,.22);
      box(o,coal,0,.664,.127,.492,.422,.024);
      box(o,bright,0,.664,.147,.399,.34,.021);
      box(o,coal,0,.978,0,.327,.056,.062);
      o.rotation.y=-1.92;
    }
    function feeder(o){
      for(const s of [-1,1]){
        for(const x of [-.404,.404])box(o,walnut,x,.25,s*.164,.094,.571,.093).rotation.x=s*.32;
        box(o,oak,0,.427,.27*s,1.23,.312,.052).rotation.x=s*.33;
        box(o,walnut,.599*s,.429,0,.066,.333,.663);
      }
      box(o,0xb99154,0,.442,0,1.113,.116,.49);
      for(let i=0;i<10;i++){
        const a=group(o,(i%5-2)*.211,.572+.049*sin(i*1.47),i<5?-.113:.102);
        a.rotation.z=sin(i*1.583)*.415;
        ball(a,[poppy,0xb7110e,poppy,0xdd8c1a][i%4],0,0,0,.198,.211,.201);
        box(a,walnut,0,.103,0,.014,.084,.014);
        ball(a,0x689d33,.044,.125,0,.099,.033,.072).rotation.z=.34;
      }
      o.rotation.y=-1.81;
    }
    function bell(o){
      shape(o,ring,walnut,0,.56,0,.45,.452,.412);
      drum(o,amber,0,.28,0,.428,.355,.428);
      drum(o,amber,0,.121,0,.506,.122,.506);
      drum(o,copper,0,.21,0,.444,.051,.444);
      ball(o,coal,0,.063,0,.126,.126,.126);
      o.rotation.y=-1;
    }
    function archive(o){
      // Inclined, cloth-bound ledger. The first stamp is repeated on the silver at the bench.
      for(const x of [-.4,.4])for(const z of [-.202,.202])box(o,walnut,x,.416,z,.061,.839,.066);
      box(o,oak,0,.812,0,1.066,.094,.592);
      const a=group(o,0,.991,0);a.rotation.x=.489;
      box(a,sea,0,0,0,.948,.125,.621);
      for(const s of [-1,1]){
        box(a,cream,.221*s,.075,0,.431,.067,.569).rotation.z=-s*.081;
        box(a,amber,.221*s,.132,-.195,.294,.028,.024);
        for(let n=0;n<5;n++)box(a,walnut,.221*s,.117,n*.049-.078,.246+n%2*.066,.023,.014);
      }
      ball(a,red,.097,.156,.196,.129,.059,.106);
      o.rotation.y=2.97;
    }
    function envelope(o){
      box(o,oak,0,.19,0,.66,.386,.52);
      box(o,cream,0,.407,0,.56,.038,.39);
      for(const s of [-1,1])box(o,copper,.117*s,.431,0,.282,.012,.013).rotation.y=s*.648;
      ball(o,red,0,.436,.071,.104,.034,.102);
    }
    function stand(o){
      box(o,coal,0,.071,0,.676,.114,.422);
      drum(o,silver,0,.514,0,.068,.883,.068);
      const b=group(o,0,.998,0);b.rotation.x=.684;
      box(b,sea,0,0,0,.631,.071,.514);
      box(b,cream,0,.042,0,.527,.027,.431);
      box(b,coal,0,.064,-.126,.42,.019,.038);
      for(const s of [-1,1])box(b,walnut,.114*s,.064,.078,.192,.018,.056);
    }
    function cameraPost(o){
      drum(o,coal,0,.77,0,.093,1.589,.093);
      box(o,cream,0,1.541,.143,.268,.284,.531).rotation.x=.24;
      drum(o,coal,0,1.501,.412,.187,.066,.187).rotation.x=PI/2+.24;
      ball(o,poppy,.115,1.419,.383,.037,.037,.039);
    }
    const kits={
      fridge:[wheel,o=>{
        chest(o,sea);o.scale.set(1.16,.52,1.19);
        drum(o,silver,0,.713,0,.064,.837,.064).rotation.z=PI/2;
        box(o,poppy,.246,.71,0,.338,.144,.102);
      },null],
      power:[can,light,reel],ram:[feeder,bell,null],master:[archive,null,envelope],
      setup:[stand,null,cameraPost]
    };
    function cart(o){
      o.body=group(o,0,.21,0);
      o.wheels=[];
      const b=o.body;
      box(b,walnut,0,.044,0,1.08,.111,.91);
      box(b,silver,0,.97,0,.81,1.75,.725);
      box(b,coal,0,1.24,.379,.805,.052,.045);
      for(const [h,y] of [[1.065,.684],[.531,1.524]]){
        box(b,cream,0,y,.385,.792,h,.073);box(b,cream,0,y,-.365,.79,h,.013);
        box(b,coal,-.292,y,.44,.038,.29,.054);box(b,silver,-.287,y,.465,.023,.276,.01);
      }
      for(const s of [-1,1]){
        box(b,sea,.232*s,.957,0,.063,1.826,.881);
        box(b,sea,.232*s,1.866,0,.063,.029,.87);
        box(b,coal,-.59,.48,.316*s,.055,1,.055).rotation.z=.22;
        for(const t of [-1,1]){
          const j=group(o,.39*s,.123,.414*t);o.wheels.push(j);
          drum(j,coal,0,0,0,.252,.098,.252).rotation.x=PI/2;
          drum(j,silver,0,0,0,.148,.113,.148).rotation.x=PI/2;
          box(j,walnut,0,0,.061*t,.13,.033,.02);
        }
      }
      box(b,red,-.697,.957,0,.057,.073,.731);
      for(let j=0;j<3;j++)box(b,[red,amber,sea][j],.05+.042*j,1.68-.094*j,.432,.083,.052,.026).rotation.z=j*.32;
      for(let j=0;j<8;j++)box(b,coal,.405,.21+.056*j,0,.024,.022,.49);
    }
    function generator(o){
      o.rotation.y=-1.39;
      box(o,coal,.273,.449,.353,.472,.407,.055);
      const bolt=group(o,.269,.456,.391);
      box(bolt,gold,-.025,.078,0,.06,.198,.02).rotation.z=-.63;
      box(bolt,gold,0,0,0,.175,.05,.021);
      box(bolt,gold,.024,-.073,0,.06,.194,.02).rotation.z=-.63;
      box(o,coal,0,.14,0,1.2,.15,.81);box(o,red,0,.78,0,1.21,.26,.778);
      box(o,silver,.244,.45,0,.56,.47,.624);
      for(let j=0;j<7;j++)box(o,coal,.367-j*.057,.477,.316,.025,.27,.03);
      drum(o,coal,.37,.953,0,.168,.085,.168);
      drum(o,walnut,-.299,.448,0,.5,.677,.5).rotation.x=PI/2;
      for(const s of [-1,1])for(const t of [-1,1]){
        box(o,coal,.596*s,.56,.394*t,.052,1.08,.063);
        box(o,coal,0,1.066,.394*t,1.203,.05,.05);
      }
      o.lamps=[-1,0,1].map(s=>ball(o,coal,.22*s,.782,.396,.13,.13,.053));
      o.pulley=group(o,-.302,.44,.353);
      drum(o.pulley,coal,0,0,0,.414,.079,.414).rotation.x=PI/2;
      for(let n=0;n<5;n++)box(o.pulley,silver,0,0,.05,.32,.025,.024).rotation.z=n*PI/5;
    }
    function lights(o){
      o.bulbs=[];
      for(const s of [-1,1])box(o,walnut,0,1.921,s*4.65,.094,3.85,.094);
      for(let j=-10;j<=10;j++){
        const h=3.116+.0064*j*j;
        box(o,coal,0,h,j*.44,.027,.02,.47).rotation.x=-.028*j;
        o.bulbs.push(ball(o,coal,0,h-.151,j*.44,.182,.258,.182));
        box(o,walnut,0,h-.025,j*.44,.09,.116,.09);
      }
      o.lamp=new T.PointLight(0xffbf67,1.21,12,1.44);o.lamp.position.set(-1.32,2.77,0);o.add(o.lamp);
      for(const s of [-1,1]){
        box(o,coal,0,.66,3.7*s,.661,1.32,.68);
        for(const y of [.37,.97]){
          drum(o,0x3e424b,-.345,y,3.7*s,.496,.046,.496).rotation.z=PI/2;
          drum(o,coal,-.371,y,3.7*s,.24,.055,.24).rotation.z=PI/2;
        }
      }
    }
    function relief(o,c,n,r){
      if(n===0){
        for(const side of [-1,1])ball(o,c,side*.084*r,0,0,.151*r,.051*r,.486*r).rotation.y=side*.51;
      }else if(n===1){
        for(let j=0;j<17;j++){
          const a=j*.391,q=r*(.052+j*.0097);
          ball(o,c,q*cos(a),0,q*sin(a),.068*r,.044*r,.077*r);
        }
      }else{
        box(o,c,0,0,0,.312*r,.029*r,.312*r).rotation.y=.785;
        box(o,sea,0,.018,0,.142*r,.03*r,.142*r).rotation.y=.785;
      }
    }
    function bench(o,g){
      box(o,walnut,0,.77,0,2.21,.13,1.22);box(o,0x267260,0,.85,0,1.99,.05,1);
      for(const x of [-.95,.95])for(const z of [-.44,.44])box(o,walnut,x,.37,z,.091,.75,.092);
      box(o,coal,0,.894,0,1.86,.045,.72);box(o,silver,0,.932,0,1.8,.046,.605);
      for(let j=0;j<54;j++)ball(o,coal,-.84+j%27*.0646,.955,j<27?.264:-.264,.032,.009,.032);
      o.links=g.stamp.map((n,j)=>{
        const link=group(o,(j-1)*.579,.96,0);
        relief(link,0x394550,n,.95);
        const gem=ball(link,amber,.219,.009,.22,.07,.051,.07);
        return gem;
      });
      o.punch=group(o,.572,1.38,0);
      drum(o.punch,amber,0,0,0,.077,.48,.077);
      drum(o.punch,silver,0,-.243,0,.126,.048,.126);
      drum(o.punch,walnut,0,.193,0,.107,.116,.107);
    }
    function sheep(o){
      const wool=0xf1dfbc,fleece=0xc9a879,skin=0x483a35;
      const b=o.body=group(o);o.legs=[];
      ball(b,wool,0,.564,0,1.065,.747,.736);
      for(let i=0;i<35;i++){
        const angle=i%7*PI*2/7;
        ball(b,i%4?wool:fleece,(Math.floor(i/7)-2)*.183,.61+cos(angle)*.266,.253*sin(angle),.319,.308,.32);
      }
      const h=o.head=group(b,.457,.785,0);
      ball(h,skin,.129,.034,0,.381,.46,.335).rotation.z=.67;
      ball(h,0x31282a,.274,-.055,0,.194,.177,.263);
      ball(h,wool,.045,.214,0,.266,.198,.285);
      ball(b,wool,-.537,.507,0,.235,.355,.195);
      drum(h,red,-.018,-.153,0,.373,.093,.373).rotation.z=-.42;
      for(const s of [-1,1]){
        ball(h,skin,.04,.063,s*.204,.122,.10,.245).rotation.x=.31*s;
        ball(h,cream,.21,.113,s*.122,.043,.063,.047);
        ball(h,coal,.221,.112,s*.132,.034,.048,.034);
        for(let j=0;j<13;j++){
          const a=j*.413,r=.211-.01*j;
          ball(h,0xa47840,-.017+cos(a+1.91)*r,.145+r*sin(a+1.91),s*(.169+.008*j),.123-j*.004,.125-j*.004,.093);
        }
        for(const t of [-1,1]){
          const leg=group(b,s*.301,.402,t*.166);o.legs.push(leg);
          drum(leg,skin,0,-.145,0,.089,.323,.089);
          ball(leg,coal,.017,-.341,0,.132,.093,.099);
        }
      }
      o.key=group(h,-.12,.05,.32);
      shape(o.key,ring,amber,0,0,0,.147,.147,.147);
      box(o.key,amber,0,-.127,0,.034,.17,.027);
      box(o.key,amber,.031,-.197,0,.089,.036,.027);
    }
    function pen(o){
      for(const s of [-1,1]){
        for(let n=0;n<3;n++)box(o,sea,n*.83,.543,s*1.35,.098,1.086,.092);
        for(const y of [.42,.855])box(o,0x8e6939,.83,y,s*1.35,1.69,.105,.07);
        ball(o,bright,0,1.13,s*1.35,.227,.247,.227);
        for(const y of [.42,.855])box(o,0x8e6939,1.66,y,0,.09,.1,2.75);
      }
      o.gate=group(o,0,0,-1.35);
      for(const y of [.42,.855])box(o.gate,sea,0,y,1.35,.091,.116,2.71);
      for(let j=0;j<6;j++)box(o.gate,sea,0,.541,j*.536,.063,.995,.064);
    }
    const profiles=[[2,2],[4,3],[5,1],[0,5],[2,4],[0,2],[4,1],[3,4,3],[2,5]];
    let lens,last,smooth;
    const release=()=>{if(p.errandView===lens)delete p.errandView;lens=null};
    function viewAt(eye,aim,fov,dt,closeup=false){
      if(!lens)lens={eye,aim};
      const l=1-exp(-12*dt);
      lens.eye.lerp(eye,l);lens.aim.lerp(aim,l);lens.fov=fov;lens.closeup=closeup;
      p.errandView=lens;
    }
    function tick(g,i,players,now,dt){
      const actors=[],k=g.key,s=g.phase,t=now*.001;
      root.visible=!p.inside&&!cam?.shot;
      for(const o of assets.values())o.visible=false;
      if(!root.visible){release();return actors}
      const speaker=cast[k],at=s===0?startPoint[k]:s===5?endings[k][g.choice][0]:target(g);
      if((!s||s===3)&&film&&canFilm?.()&&!shots.has(s)&&node(g,p)&&dist(p,at)<4.25&&abs(p.speed||0)<.24){
        shots.add(s);
        const lines=s?[[1,reveals[k][2],'point'],[0,'А теперь как поступим?'],[1,'Решайте всем двором. Только потом не говорите, что я вас уговорил.']]:
          [[1,item(g).intro,'point'],[0,intros[k][0]],[1,intros[k][1]]];
        film.scene(speaker,item(g).title,lines,{tag:'Дела двора · '+(s+1)+' / 6',cta:'Продолжить'});
        root.visible=false;release();return actors;
      }
      const actor=(id,j,[x,z],action='')=>{
        if(dist(p,[x,z])>55||world.ground(x,z)==null)return;
        const [look,profile,hero=0]=profiles[j];
        actors.push({pid:'clan-'+id,x,z,a:Math.atan2(p.z-z,p.x-x),car:-1,inside:0,speed:0,look,profile,hero,action});
      };
      if(!s||s>=3){
        const a=at[2]??0;
        const side=k==='master'&&s===0?-1.05:1.21;
        actor('caller',speaker,[at[0]+1.52*cos(a)+side*sin(a),at[1]+1.52*sin(a)-side*cos(a)],s===5?'wave':'');
      }
      // Keep props in the establishing shot too. Only the current assignment
      // gets a halo, even if the three helpers are on top of one another.
      if(s<=1)locations[k].forEach(([pt],j)=>{
        if(g.done&1<<j)return;
        const model=kits[k][j];
        if(model){
          const o=place('kit'+j,pt,model);
          if(o&&dist(p,pt)<.45)o.visible=false;
        }else if(k==='setup')actor('porter',1,pt,'wave');
      });
      const job=s===1?task(g,i,players,now):-1;
      const focus=job>=0?locations[k][job][0]:
        s===2?({power:station.power,master:works,fridge:!g.cart.v&&station.fridge,ram:g.ram.leader===i&&target(g)})[k]:
        s===5?at:null;
      if(focus){
        const beacon=place('focus',focus,marker);
        if(beacon){
          const high=job<0?(k==='fridge'?2.29:1.35):{
            fridge:[1.15,.596,1.03],master:[1.434,1.324,.61],setup:[1.45,2.03,1.91],
            power:[1.076,1.203,.939],ram:[.898,.917,1.364]
          }[k][job];
          beacon.tip.position.y=high+.046*sin(3.54*t);
          beacon.tip.rotation.y=Math.atan2(p.x-focus[0],p.z-focus[1]);
          // The normal HUD already draws the gold diamond until arrival.
          beacon.tip.visible=dist(p,focus)<=2.8;
          beacon.base.scale.setScalar(.81+.032*sin(t*2.4));
          if(k==='master'&&s===2&&dist(p,works)<4.35)beacon.visible=false;
        }
      }
      let focused=false;
      if(k==='fridge'){
        const c=g.cart;
        const o=place('cart',s===5?[at[0]-.88,at[1]+.56]:field(c.x,c.z),cart);
        if(o){
          o.rotation.y=s<2?-.827:0;
          o.body.rotation.z=.021*c.v*sin(10*t);
          o.body.rotation.x=.126*(c.z-1.63*c.lane)*min(1,c.v);
          o.wheels.forEach(w=>w.rotation.z=-c.x*7.83);
        }
        g.hazards.forEach((side,j)=>{
          const a=place('box'+j,field(gate(j),1.52*side),m=>chest(m,[0x825433,0x9e673b,0x764125][j]));
          if(a)a.rotation.y=.225*j+(c.mark>j?.32:0);
        });
        place('pads',field(6.51,0),m=>{
          for(let j=-2;j<=2;j++)box(m,j%2?amber:sea,0,.384,j*.93,.5,.765,.906).rotation.z=.14;
        });
      }
      if(k==='power'){
        const gen=place('generator',station[k],generator);
        if(gen){
          gen.lamps.forEach((l,j)=>l.material=material(j<g.beat?bright:coal));
          gen.pulley.rotation.z=s>=3?-8*t:-.48*sin(t*4);
        }
        const garland=place('wire',field(5.5,0),lights);
        if(garland){
          garland.bulbs.forEach((b,j)=>b.material=material(s>=3||j%3<g.beat?bright:coal));
          garland.lamp.intensity=s>=3?1.52:.28+.25*g.beat;
          if(s>=3)for(let n=0;n<5;n++)actor('dance'+n,[0,3,2,6,5][n],field(3.83+n%2*.47,(n-2)*1.5),'dance');
        }
      }
      if(k==='ram'){
        const h=g.ram,animal=place('ram',field(h.x,h.z),sheep);
        if(animal){
          animal.rotation.y=-h.a;
          animal.key.visible=s<=3;animal.key.rotation.z=sin(t*5)*.27;
          animal.body.position.y=.019+.011*sin(9*t)*h.v;
          animal.head.rotation.z=-.16+.14*cos(t*2.08);
          animal.legs.forEach((leg,j)=>leg.rotation.z=(j===0||j===3?1:-1)*.37*sin(10*t)*min(1,h.v));
        }
        const fence=place('pen',field(5.5,0),pen);
        if(fence)fence.gate.rotation.y=s>=3||!(g.done&4)?0:-PI/2;
      }
      if(k==='master'){
        const table=place('silver',works,o=>bench(o,g));
        if(table){
          table.links.forEach((x,j)=>x.material=material(j>=3-g.beat?bright:coal));
          table.punch.position.x=(1-g.beat)*.579;
          table.punch.position.y=1.38-.155*Math.exp(-max(0,now-g.turnAt)*.004);
          table.punch.visible=s===2;
          if(s===2&&node(g,p)&&dist(p,works)<=4.35){
            const [x,z]=works,y=table.position.y;
            viewAt(v(x,y+3.46,z+1.68),v(x,y+.93,z),78,dt,true);focused=true;
          }
        }
      }
      if(k==='setup'){
        // The parked twin remains in place after the other driver leaves.
        const [ax,az,heading]=road(4.36,1.84);
        if(dist(p,[ax,az])<65&&world.orderCar(2)&&world.ground(ax,az)!=null)
          actors.push({pid:'clan-parked',x:ax,z:az,a:heading,car:2,look:2,profile:4,paint:0,speed:0,parked:true,peer:true,courseBody:true,inside:0});
        if(s<=1&&node(g,p)&&dist(p,hotel)<9){
          const y=world.ground(p.x,p.z),a=cam?.yaw??hotel[2];
          if(y!=null){
            viewAt(v(p.x-8.28*cos(a),y+5.72,p.z-8.28*sin(a)),v(p.x+2.43*cos(a),y+.72,p.z+2.43*sin(a)),76,dt);
            focused=true;
          }
        }
        const advance=s===2&&g.v?g.v*max(0,min(.22,(now-g.at)*.001)):0;
        const m=min(1060,g.m+advance);
        smooth=smooth==null||abs(m-smooth)>12||!g.v?m:smooth+(m-smooth)*(1-exp(-dt*12));
        const [x,z,a]=road(smooth,s>=3?2.45:1.84);
        if(dist(p,[x,z])<154&&world.orderCar(2)&&world.ground(x,z)!=null){
          const sweepFrom=last&&hypot(last.x-x,last.z-z)<4?last:undefined;
          actors.push({pid:'clan-priora',x,z,a,car:2,look:2,profile:4,paint:0,speed:g.v||0,peer:true,courseBody:true,inside:0,sweepFrom});
          last={x,z,a};
        }
      }
      if(['fridge','power','ram'].includes(k)&&dist(p,field(0,0))<13&&node(g,p)){
        const y=world.ground(-211,-10);
        if(y!=null){
          if(k==='fridge'&&s===2&&g.cart.v){
            const x=-211+g.cart.x;
            viewAt(v(x-6.36,y+5.25,-10),v(x+1.34,y+.5,-10),74,dt);
          }else{
            const a=cam?.yaw??0,d=k==='ram'?7.86:s===1?6.38:5.86;
            const side=focus&&s===1?keep((focus[1]-p.z)*cos(a)-(focus[0]-p.x)*sin(a),-3.3,3.3)*.244:0;
            const x=p.x-side*sin(a),z=p.z+side*cos(a);
            viewAt(v(x-d*cos(a),y+(k==='ram'?6.89:s===1?4.9:3.98),z-d*sin(a)),v(x+1.1*cos(a),y+.77,z+1.1*sin(a)),73,dt);
          }
          focused=true;
        }
      }
      if(!focused)release();
      return actors;
    }
    function dispose(){
      release();root.removeFromParent();[cube,round,egg,ring,halo].forEach(o=>o.dispose());
      paint.forEach(o=>o.dispose());assets.clear();paint.clear();
    }
    return {tick,dispose};
  }
  return {items,start,view,step,scene};
})();
