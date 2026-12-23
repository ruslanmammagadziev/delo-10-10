// Party journal. All membership, hand-offs and votes come from signed trip snapshots.
window.KubachiCrew=function({trip,p,h,data,q,html,para,list,row,b,card,badge,sheet,toast,ping,save,friend,
  names,missions,jobs,signs,travel,within,dance,beat,engrave,leg,screen,close,resetLeg,stopDance,stories,film}){
  const {endings,evidence,family}=KubachiTurns;
  const finale=k=>endings[getIndex(k)+(k.startsWith('job')?11:0)];
  const r=()=>trip.state,book=()=>r()?.team;
  const open=g=>g&&(g.status==='live'||g.status==='invite');
  const member=g=>g.members.includes(r().me);
  const side=(g,id=r().me)=>g.members.indexOf(id)%2;
  const player=id=>id===r().me?'Ты':html(r().peers.find(u=>u.pid===id)?.name||'Нет связи');
  const send=(op,value)=>{
    const g=book();
    trip.send({team:{op,value,id:g?.id,rev:g?.rev||0,phase:g?.phase,turn:g?.turn}});
  };
  const getIndex=k=>Number(k.replace(/^\D+/,''));
  const relay=g=>/^(race|job)/.test(g.kind);
  const locked=kind=>open(book())&&book().kind===kind;
  const title=k=>({story:'Две подписи',box:'Ящик абрикосов',forge:'Серьги для двоих'})[k]||
    (k.startsWith('family')?family[getIndex(k)][0]:k.startsWith('case')?KubachiMystery.titles[getIndex(k)]:k.startsWith('race')?missions.courses[getIndex(k)].name:
      k.startsWith('council')?stories[getIndex(k)].title:jobs[getIndex(k)].name);
  const offer=(k,text='Пройти с друзьями')=>!r()?b('friends',text):open(book())?
    b('crew',locked(k)?'К общему заданию':'Вместе · '+title(book().kind)):b('crew-'+k,text);
  const pitches={
    story:'В узелке две записки. У каждого своя. Придётся передать шифр, доставить ключ, закончить брошь и договориться, чьё имя останется на ней.',
    case0:'Два свидетеля, три клейма. Разделитесь у арки и на базаре, потом сверьте показания. Ошибки общие.',
    case1:'Фотограф спрятал один снимок. Восстановите хронологию у башни и на свадьбе, чтобы узнать причину.',
    forge:'Комбинат выделил остатки серебра. Один ищет металл, второй вырезает парный узор. Кому отдать серьги, решите вместе.',
    box:'Один ящик, два обещания. Выберите адрес вместе, доберитесь на машине и передайте груз вдвоём.'
  };
  const twists=[
    'Под салфеткой автограф повара. Доставь завтрак к Мархараю, пока он не остыл.',
    'Знак на записке проявился от пара. Под аркой спросили именно его.',
    'Адрес на конверте твой! Соседи собирают тебя на собственный сюрприз.',
    'Рыжик проскочил за спиной. У школы не спугни его, иначе опять придётся начинать красться.',
    'Подпись двойная. На комбинате воспроизведи оба знака, чтобы ученика не вычеркнули.',
    'Кто-то влез в кадр. Теперь поймай момент, когда фотограф сам попадёт на снимок.',
    'Музыкант перешёл на быстрый темп. Ответь на хлопок в кругу.',
    'Крышка фляги треснула. Подойди к мастерской шагом, пока не разлил.',
    'В лавке ждут третий футляр. Назови знак, которого не было на двух оставшихся.',
    'Следы идут задом наперёд. На подъёме посмотри в сторону башни.',
    'Облако накрыло башню. В воротах поймай мгновение, когда оно расступится.'
  ];
  const payout=(kind,clean=true,errors=0,choice=0)=>{
    const i=getIndex(kind);
    if(kind.startsWith('family'))return [125,260,100,180,210][i];
    if(kind.startsWith('case'))return missions.casePay({mistakes:errors})+90+choice*45;
    if(kind.startsWith('race'))return missions.footPay[i]+(clean?100:30)+choice*60;
    if(kind.startsWith('job'))return jobs[i].reward+(clean?105:35)+choice*60;
    return kind==='forge'?(choice?680:480):0;
  };
  function description(k){
    const i=getIndex(k);
    if(k.startsWith('family'))return family[i][1];
    if(k.startsWith('council'))return stories[i].text+' Сначала обменяйтесь версиями. Итоговое личное решение остаётся у того, кто позвал.';
    if(k.startsWith('race'))return missions.courses[i].brief;
    if(k.startsWith('job'))return jobs[i].line;
    return pitches[k];
  }
  const prize=k=>k==='story'?'Награды глав · 4 развязки':k==='box'?'До 970 ✦ каждому':k==='forge'?'480–680 ✦ каждому':k==='job1'?'160–290 ✦ каждому · бегуну за прыжок +35 ✦':
    k.startsWith('council')?'Общий совет · выбор хозяина':k.startsWith('case')?'150–315 ✦ каждому':
    k.startsWith('family')?payout(k)+' ✦ каждому · семейный альбом':payout(k,false)+'–'+payout(k,true,0,1)+' ✦ каждому';
  const summary=g=>card('crew',g.status==='done'?'Итог':g.status==='invite'?'Собираемся · '+g.members.length+'/4':'Вместе · '+g.members.length,
    title(g.kind),g.status==='invite'?'Подтвердите участие':g.status==='live'?goal()?.title||'Открыть':prize(g.kind),true);
  function directory(){
    const g=book();
    if(open(g))return page();
    const choices=['story','case0','case1','forge','box',...jobs.map((_,i)=>'job'+i),...missions.courses.map((_,i)=>'race'+i),...family.map((_,i)=>'family'+i)];
    sheet('С друзьями',para('Выбери дело. Друзья увидят приглашение в игре и сами подтвердят участие.')+
      (g?.status==='done'?summary(g):'')+choices.filter(k=>!(k==='story'&&r().stage===8||k==='box'&&r().cargo)).map(k=>
        card('pitch-'+k,k.startsWith('job')?'Поручение':k.startsWith('race')?'Эстафета':'Общая история',title(k),prize(k))).join(''),'crewList','Компания · 2–4 игрока');
  }
  const lanes=[
    ['Под арку','К Мархараю'],['Клеймо на площади','Ввести под аркой'],['Почтальон','Получатель'],
    ['Вымани Рыжика','Подкрадись у школы'],['Подпись ученика','Восстанови подпись'],['Оператор','Фотограф'],
    ['Задай ритм','Ответь в кругу'],['Набери воды','Донеси флягу'],['Сверь футляры','Назови пропажу'],
    ['Перепрыгни след','Оглянись на башню'],['Наведи объектив','Поймай момент']
  ];
  function role(g,id){
    const n=g.phase,s=side(g,id),k=g.kind,i=getIndex(k);
    if(k==='story')return [['Расспроси о знаках','Узнай про маску'],['Передай шифр','Открой печать'],
      ['Доставь ключ','Позвони у ворот'],['Найди застёжку','Найди второе клеймо'],['Судьба подписи','Судьба подписи'],
      ['Левая половина','Правая половина'],['Ответь пальтару','Повтори жесты'],['Станцуй в кругу','Станцуй в кругу'],['Реши судьбу кадра','Реши судьбу кадра']][n]?.[s];
    if(k.startsWith('family'))return n?'Решите вместе':family[i][4+s];
    if(relay(g)&&n===2)return 'Решите вместе';
    if(n===2&&(k.startsWith('case')||k==='box'))return 'Решите вместе';
    if(k.startsWith('case'))return n?'Предложи разгадку':(i?['Опроси гостей','Сверь альбом']:['Проверь накладную','Расспроси Расула'])[s];
    if(k==='forge')return n===0?(s?'Гравёр':'Снабженец'):n===1?'Выбери покупателя':'Вручи серьги';
    if(k==='box')return n?(s?'Прими ящик':'Выгрузи ящик'):'Выбери адрес';
    if(k.startsWith('council'))return id===g.lead?n?'Твой ответ':'Твоя версия':n?'Ждём решения':'Совет другу';
    return k.startsWith('race')?lanes[i][s]:[['Вези чуду','Проверь посылку'],['Отнеси ключ','Вызови хранительницу'],['Забери мячи','Подвези команду'],['Забери штатив','Довези фотографа']][i][s];
  }
  function goal(){
    const g=book();if(!open(g))return;
    const k=g.kind,n=g.phase,i=getIndex(k),s=side(g);
    let at=null,label='Вместе',verb=g.status==='live'?'Смотреть за командой':'Присоединиться';
    if(member(g)){
      const done=Object.hasOwn(g.marks,r().me);
      const wait=relay(g)&&n<2&&n!==s||k==='story'&&n===1&&s&&!Object.keys(g.marks).length;
      verb=g.status==='invite'?'Сбор команды':done?'Твой этап готов':wait?'Жди передачу':role(g,r().me);
      if(g.status==='live'&&!done&&!wait){
        if(k==='story')at=[0,17,s?2:15,2,0,0,16,16,16][n];
        if(k.startsWith('case')&&!n)at=missions.clues[i][s];
        if(k==='box')at=n===2?null:n?g.address?5:4:0;
        if(k==='forge')at=n===0?s?11:6:n===2?g.choice?5:16:null;
        if(k.startsWith('family')&&!n)at=family[i][2+s];
        if(k.startsWith('job')&&s&&i<2&&n===1)at=i?2:1;
      }
      if(g.status==='live')label+=' · '+(n+1)+'/'+length(g);
    }
    return {at,title:verb,action:'crew',page:'crew',label,radius:at===17?5:at===16?4:k.startsWith('case')?6:at===2?10:at===4||at===5?15:8};
  }
  const length=g=>g.kind==='story'?9:/^(forge|case|box)/.test(g.kind)||relay(g)?3:2;
  const choose=(v,name,disabled=false)=>b('pick-'+v,name,'',disabled);
  let typed='';
  function content(g){
    const n=g.phase,s=side(g),k=g.kind,i=getIndex(k),me=r().me,own=Object.hasOwn(g.marks,me);
    const objective=goal(),at=objective.at;
    const by=Object.keys(g.marks);
    const poll=(a,b2)=>list(choose(0,'1 · '+a),choose(1,'2 · '+b2))+para('Нужен общий ответ. Можно изменить голос.');
    const received=g.log.at(-1);
    const earnings=h.tripWallet?.[g.id];
    const trace=(earnings?badge('Твоя доля · +'+earnings+' ✦'):'')+(received?badge('Сделали · '+Object.keys(received.by).map(player).join(', ')):'');
    if(own&&k==='story'&&n===7)return para('Твой шаг записан. Танцуйте в кругу одновременно.')+b('crewDance'+s,'Вернуться в танец','main');
    if(own)return para('Готово. Напарники видят твой вклад. Можно гулять, пока они заканчивают свою часть.')+b('close','В село','main');
    if(relay(g)&&n<2&&n!==s)return para(n?'Передача состоялась. Теперь эстафета у второй группы.':'Сначала стартует первая группа. Твой участок откроется после передачи.')+b('close','В село');
    let line='',buttons='';
    if(k==='story'){
      line=[
        s?'Амин показывает фото. У курьера на рукаве чёрная шерсть. Мастер носит белый фартук. На ком вчера была чёрная накидка?':'Амин показывает записку. Стрелка ведёт от кисточки к узлу. Кисточка справа, узел слева. С какого края начать?',
        s?(by.length?'Лента друга · '+g.signs.map(a=>signs[a]).join('  ')+' · Левша начинает с конца.':'У друга половина записки. Дождись ленты.'):'На ленте '+g.signs.map(a=>signs[a]).join('  ')+'. Передай порядок, сам замок открывается с другой стороны.',
        s?'Хранительница за воротами. Найди звонок и предупреди её, пока друг бежит.':'Беги к башне. После оклика прыгни на бегу за ключом. Напарник отвечает за звонок.',
        s?'С внутренней стороны два отпечатка. Под чужой подписью видна буква «М». Ученик держал резец. Что искать?':'Амин видел чёрную шерсть на рукаве. Какую нитку тянуть?',
        'В чёрной шерсти нашли застёжку. На изнанке подпись Мадины, а на выставку отправили только имя мастера. Второй автограф можно сохранить или спрятать под орнаментом.',
        g.signature?'Скройте подпись симметричным узором. Камиль успел сделать снимок.':'У каждого половина узора. Оставьте место для подписи Мадины.',
        'Пальтар повторяет движения резца. Это те же движения, которыми Мадина ставит клеймо. Ответьте ему в такт.',
        'На фото не хватает части узора. Войдите в круг и одновременно танцуйте, пока Камиль ловит отражение в броши.',
        g.signature?'На снимке осталась единственная копия подписи. Показать кадр или сохранить тайну Расула?':'Мадина расписалась. Рассказать всем, кто был под маской, или позволить ему уйти незаметно?'
      ][n];
      buttons=[
        s?list(choose(0,'Мастер в фартуке'),choose(1,'Пальтар в маске')):list(choose(0,'Справа, с кисточки'),choose(1,'Слева, от узла')),
        s?(by.length?cipher():''):choose('read','Передать ленту'),
        s?choose('bell','Позвонить у ворот'):b('crewRun','Бежать с ключом','main'),
        s?list(choose(0,'Чек из магазина'),choose(2,'Клеймо ученицы'),choose(1,'Печать отеля')):list(choose(0,'Красный шёлк'),choose(1,'Чёрную шерсть'),choose(2,'Белый лён')),
        poll('Сохранить подпись','Скрыть в узоре'),
        b('crewCraft','Вырезать свою половину','main'),
        b('crewGesture','Ответить пальтару','main'),b('crewDance','Танцевать','main'),poll('Показать снимок','Прикрыть Расула')
      ][n];
      if(n===7){
        line+=s?' Напарник начинает с кисточки. Твой шаг зеркальный. С какого края войдёшь?':' Справа кисточка, слева узел. Ты открываешь танец с того же края, откуда читали ленту.';
        buttons=list(b('crewDance0','Справа · кисточка'),b('crewDance1','Слева · узел'));
      }
      if(n===8)line='Ваши шаги сложились в узор броши. Камиль увеличил снимок. В отражении на серебре Расул держит листок с именем Мадины. Он добивался для неё места на выставке.'+'<br>'+line;
      if(n===1)line='Амин · «Читай справа. Чёрную нитку оставил человек в маске».<br>'+line;
      if(n===2){
        if(s&&p.car>=0)buttons=b('exit','Выйди из машины','main');
        if(!s)line+=q.keyDelivered||data.records[1]?' Ключ уже оплачен.':' 125 ✦ за первый проход, +60 ✦ быстрее 20 с, +35 ✦ за прыжок.';
      }
    }else if(k.startsWith('case')){
      const plot=KubachiMystery.story(i,{order:g.order,marks:g.signs});
      line=n?plot.clues.map((c,j)=>'<b>'+Object.entries(received.by).filter(([,v])=>v===j).map(([pid])=>player(pid)).join(', ')+'</b> · '+c).join('<br>')+'<br>'+plot.question:plot.intro;
      buttons=n?list(...plot.options.map((t,j)=>b('guess'+j,(j+1)+' · '+t+(typed.includes(j)?' · '+(typed.indexOf(j)+1):''),'',typed.includes(j))),typed?b('eraseCrew','Сначала'):'')+para('Сверьте версии. Ошибка всей команды −35 ✦, минимум 150 ✦.'):choose('clue','Записать показания');
      if(n===2){
        line=plot.explain+(i?' В отражении на перстне видна Мадина с резцом. Это единственный кадр её работы.':' На запасном ключе имя новой ученицы. Мастер собирается отдать ей мастерскую. Газета уже предлагает деньги за новость.');
        buttons=poll(i?'Вернуть негатив Мадине · дружба +2':'Сберечь сюрприз · дружба +2','В газету · +45 ✦');
      }
    }else if(k==='forge'){
      line=['Мастер отдаёт обрезки. В одной заготовке осталась метка школьницы. Вторую серьгу предстоит сделать вам.',
        'Школьница просит оставить пару для выставки на свадьбе. Из отеля приехал коллекционер.',
        g.choice?'В отеле коллекционер признал почерк дочери. Он выкупит обе серьги.':'На свадьбе Мадина впервые представит свою работу.'][n];
      buttons=[s?b('crewCraft','Вырезать узор','main'):choose('metal','Отобрать заготовки'),poll('Выставка · 480 ✦ и репутация +3','Коллекционер · 680 ✦'),choose('sell','Передать свою половину')][n];
      if(!n&&!s){
        line+=' Мадина никогда не ставит '+signs[g.order[1]]+' или '+signs[g.order[2]]+'. Что передашь гравёру?';
        buttons=row(...signs.map((v,j)=>choose(j,v)));
      }
    }else if(k==='box'){
      line=n?'Общий пробег · '+Math.floor(r().freight)+' из '+(g.address?870:88)+' м к цели. Каждый подтверждает передачу на месте. Без пробега доля 90 ✦.':pitches.box;
      buttons=n?choose('deliver',s?'Принять у водителя':'Выгрузить'):poll('Школа · 420 ✦ и репутация +3','Отель · 970 ✦ и репутация −1');
      if(n===2){
        line='Под двойным дном ещё десяток абрикосов. Расул оставил их для себя, а в '+(g.address?'школе':'отеле')+' уже накрыли пустые тарелки.';
        buttons=poll('Послать остальным · репутация +2','Оставить Расулу · дружба +2');
      }
    }else if(k.startsWith('family')){
      const f=family[i];
      line=n?f[6]:f[1];
      buttons=n?poll(f[7],f[8]):i===3?b('crewDance','Танцевать','main'):i===1?b('crewCraft',f[4+s],'main'):row(...signs.map((v,j)=>choose(j,v)));
      if(!n&&![1,3].includes(i)){
        const hints=KubachiTurns.hints[i];
        line+='<br>'+hints[s].replace('%',signs[g.order[(s+1)%3]]+' и '+signs[g.order[(s+2)%3]])+' Выбери оставшийся знак.';
      }
      if(n){
        if(![1,3].includes(i))line='Совместили обе метки · '+g.order.slice(0,2).map(j=>signs[j]).join(' ')+'<br>'+line;
        line+='<br>Первая запись · 1. Репутация +2 · 2. Репутация +1 и 60 ✦ на следующей продаже.';
      }
    }else if(k.startsWith('council')){
      const t=stories[i],leader=me===g.lead;
      line=t.text+(leader&&!n?'<br>У друзей есть ещё одна улика. Сначала отметь свою версию.':'<br><b>За кадром</b> · '+evidence[i]);
      if(n)line+='<br>'+Object.entries(received.by).map(([id,v])=>player(id)+' · '+t.options[v][0]).join('<br>');
      buttons=n&&!leader?para('Решение принимает '+player(g.lead)):list(choose(0,t.options[0][0]),choose(1,t.options[1][0]));
    }else if(n===2){
      const f=finale(k);
      line=f[0]+'<br>Первый путь даёт +1 к репутации, второй приносит на 60 ✦ больше.';
      buttons=poll(f[1],f[2]);
    }else{
      const foot=k.startsWith('race'),single=!foot&&i<2;
      line=foot?(n?twists[i]:missions.courses[i].brief):n?['Часть пакета подписана «Тому, кто привёз». Проверь, осталось ли десятое чуду.','За ключом гонится пальтар. Позови хранительницу.','На поле нет ворот! Подвези команду домой.','Штатив в багажнике. Фотограф ждёт тебя у отеля.'][i]:jobs[i].line;
      if(n&&foot&&[1,4,8].includes(i))line+=' Записка напарника · '+g.order.slice(0,i===1?1:2).map(v=>signs[v]).join('  ');
      if(single&&n)line+=(i?' Повтори звонок':' Назови метки на печати')+' · '+g.order.map(v=>signs[v]).join('  ')+'. Ошибка снимет премию за чистый маршрут.';
      else line+=' Без ошибок на обоих участках · +70 ✦ каждому.'+(single&&i?' Бегуну за прыжок ещё 35 ✦.':'');
      buttons=single&&n?cipher():b('crewRun','Начать свой участок','main');
    }
    const near=at==null||within(objective);
    return trace+para(line)+(near?buttons:list(b('close','По стрелке · '+names[at],'main'),b('crewGo','Быстрый переход · '+names[at])))+
      (g.errors?para('Ошибки команды · '+g.errors):'');
  }
  function cipher(){
    return '<div class="cipher">'+typed.split('').map(j=>signs[j]).join(' ')+' ·'.repeat(3-typed.length)+'</div><div class="row seals">'+signs.map((s,i)=>b('guess'+i,s)).join('')+'</div>'+b('eraseCrew','Сначала');
  }
  function report(g){
    const entry=g.ledger.find(e=>e.id===g.id),k=g.kind,i=getIndex(k);
    if(!entry)return '';
    const mine=entry.winners.includes(r().me);
    const line=k==='story'?missions.ending(g.signature,r().ending)+(mine&&!q.end?'<br>Твоя личная история осталась открытой.':''):
      k==='box'?(g.address?'Повар накрыл стол. Расул видел, куда поехал ящик.':'Физрук съел последний абрикос до старта забега.')+
        (g.choice?' Расул оставил вам косточки для сада · дружба +2.':' Второй адрес тоже получил гостинцы · репутация +2.'):
      k.startsWith('family')?family[i][6]+'<br><b>'+family[i][7+entry.choice]+'</b> · запись в семейном альбоме':
      k.startsWith('council')?'<b>Общий совет · '+stories[i].options[entry.choice][0]+'</b><br>'+Object.entries(entry.answers).map(([id,v])=>player(id)+' · '+stories[i].options[v][0]).join('<br>'):
      k.startsWith('case')?KubachiMystery.story(i,{order:g.order,marks:g.signs}).explain+(entry.choice?' Вышел спецвыпуск газеты · +45 ✦.':' Мадина узнала о вашем решении · дружба +2.'):
      k==='forge'?g.choice?'Пара вернулась в семью коллекционера.':'Теперь у Мадины своя витрина.':
      finale(k)[3+entry.choice]+'<br>'+(entry.clean?'Оба участка чисто':'Базовая оплата')+' · '+(entry.choice?'Сделка +60 ✦':'Репутация +1');
    const paid=h.tripWallet?.[g.id]||payout(k,entry.clean,entry.errors,entry.choice)+(entry.catchers?.includes(r().me)?35:0);
    return para(line)+para(mine?(paid?'Твоя доля · <b>+'+paid+' ✦</b>':'Твой вклад записан'):'Наблюдатель')+
      (k.startsWith('council')&&mine&&r().me!==g.lead?para('За совет · +35 ✦ при следующей продаже серёг.'+(entry.answers[r().me]===entry.choice?' Прислушались · репутация +1.':'')):'')+
      (k.startsWith('council')&&h.advice?.id===g.id?b('adviceNext'+i,'Выполнить решение · репутация +1','main'):'')+
      row(b('crewList','Ещё задание'),b('close','В село'));
  }
  let played='';
  function cut(g){
    if(!g||!member(g)||!['live','done'].includes(g.status)||!film)return false;
    const key=g.id+'/'+g.phase+'/'+g.status;
    const replacing=screen()==='film'&&played.startsWith(g.id+'/');
    if(key===played||(!replacing&&!['crew','friends','pitch',''].includes(screen()))||p.ride||p.hit||p.climb||p.action==='jump'||p.car>=0&&Math.abs(p.speed)>.8)return false;
    if(g.status==='live'){
      if(g.phase>0&&g.kind!=='story'&&goal().at!=null&&!within(goal()))return false;
      if(g.kind==='story'&&g.phase>0){
        if(!within(goal())||Object.hasOwn(g.marks,r().me))return false;
        if(g.phase===1&&side(g)&&!Object.keys(g.marks).length)return false;
      }
    }
    played=key;
    const e=g.ledger.find(a=>a.id===g.id);
    const paid=h.tripWallet?.[g.id]||(e?payout(g.kind,e.clean,e.errors,e.choice)+(e.catchers?.includes(r().me)?35:0):0);
    film.team(g,paid,()=>{if(book()?.id===g.id)page()},r().me,title(g.kind),description(g.kind),stories);
    return true;
  }
  function page(){
    const g=book();if(!g||g.status==='cancel')return directory();
    if(cut(g))return;
    const active=g.status==='live',joined=member(g),me=r().me;
    const team=g.members.map(id=>{
      const online=me===id||r().peers.some(u=>u.pid===id);
      const vote=g.votes[id];
      const detail=!online?'Нет связи':g.status==='done'?'Вклад · '+(g.score[id]||0):
        Object.hasOwn(g.marks,id)?'✓ Готово':vote!=null?'Голос · '+(typeof vote==='string'?vote.split('').map(n=>+n+1).join(' → '):vote+1):
        !active?'✓ В команде':role(g,id);
      return '<div class="seat"><span>'+player(id)+'</span><b>'+detail+'</b></div>';
    }).join('');
    const need=g.members.some(id=>me!==id&&!r().peers.some(u=>u.pid===id));
    const lead=g.lead===me;
    const actions=g.status==='done'?report(g):(!joined&&active?para('Команда на маршруте. Дождись нового приглашения или следующего задания.')+b('close','В село'):!joined?list(b('crewJoin','Я участвую','main'),b('close','Пока пропущу')):
      active?content(g):list(lead?b('crewStart','Начать вместе','main',g.members.length<2||need):para('Ждём старта от '+player(g.lead)+'.'),
        r().mine?b('share','Пригласить в Telegram'):''))+
      ((joined||r().mine)&&need?row(b('crewRecover','Перераспределить роли'))+para('После 25 секунд без связи. Пройденные этапы сохранятся.'):'')+
      row(joined?b('crewLeave','Выйти из задания'):'',lead||r().mine?b('crewCancel','Отменить для всех'):'');
    const conflict=new Set(Object.values(g.votes)).size>1;
    sheet(title(g.kind),(active?'':g.status==='done'?'':para(description(g.kind)))+
      '<div class="brief">'+badge(prize(g.kind))+team+'</div>'+(conflict?para('Мнения разошлись. Обсудите и выберите один ответ. Голоса можно менять.'):'')+actions,
      'crew',active?'Вместе · '+(g.phase+1)+' / '+length(g):g.status==='done'?'Завершено':'Приглашение · 2–4');
  }
  function received(g,prev){
    if(!g){resetLeg();return}
    const old=prev?.team;
    if(old?.rev===g.rev&&screen()!=='crew')return;
    if(g.turn!==old?.turn||g.id!==old?.id)typed='';
    const mine=member(g);
    if(g.id!==old?.id&&g.status==='invite')toast(title(g.kind)+' · открой «Вместе»');
    if(g.turn!==old?.turn||!mine||!open(g))resetLeg();
    if(g.status==='cancel'&&old?.status==='live')toast('Общее задание прервано. Личные решения сохранены.');
    if(g.kind==='family3'&&g.phase===1&&old?.phase===0&&mine)stopDance();
    if(old?.id===g.id&&g.errors>old.errors)toast('Не сходится. Сверьте улики и попробуйте ещё раз.');
    if(old?.id===g.id&&g.phase!==old.phase&&mine){
      ping();
      if(g.kind==='story'&&g.phase===8)stopDance();
      if(screen()!=='crew')toast(g.status==='done'?'Задание завершено · Вместе → Итог':'Вместе ✓ · '+goal().title);
    }
    for(const e of g.ledger){
      if(!e.winners.includes(r().me)||h.teamPaid?.includes(e.id))continue;
      const k=e.kind,i=getIndex(k),pay=payout(k,e.clean,e.errors,e.choice)+(e.catchers?.includes(r().me)?35:0);
      h.teamPaid=[e.id,...(h.teamPaid||[])].slice(0,128);
      if(k.startsWith('family')){
        h.album||={};if(h.album[i]==null){
          h.album[i]=e.choice;h.rep+=e.choice?1:2;
          if(e.choice)h.nextCommission=(h.nextCommission||0)+60;
          if(i===0)data.farm.familyMark=true;
          if(i===1)h.nextCommission=(h.nextCommission||0)+90;
          if(i===2||i===3)friend(3,1,family[i][7+e.choice]);
          if(i===4)h.skill++;
        }
      }
      if((k.startsWith('race')||k.startsWith('job'))&&!e.choice)h.rep++;
      if(k.startsWith('race')){
        data.wins[i]=true;
        const follow=({3:5,5:6,6:7,8:9})[i];if(follow)stories.street(follow);
      }
      if(k==='box'){if(e.choice)friend(0,2,'Помните, кому я оставил абрикосы.');else h.rep+=2}
      if(k==='forge'){h.skill++;if(!e.choice)h.rep+=3;friend(3,1,'Сделали парные серьги.')}
      if(k.startsWith('case')){
        if(!e.choice)friend(3,2,'Спасибо, что не рассказали газете.');
        const cases=data.cases||={solved:[0,0],open:[]};cases.solved[i]++;
      }
      if(k.startsWith('council')&&r().me!==e.lead){
        h.nextCommission=(h.nextCommission||0)+35;
        if(e.answers[r().me]===e.choice)h.rep++;
      }
      if(k.startsWith('council')&&r().me===e.lead){
        h.advice={i,id:e.id,values:Object.values(e.answers),lead:e.answers[e.lead],choice:e.choice};
      }
      data.silver+=pay;save();ping();
      if(pay&&screen()!=='crew')toast('Дело завершено · +'+pay+' ✦ · Вместе → Итог',4500);
    }
    if(mine&&old?.id===g.id&&(old.status!==g.status||old.phase!==g.phase&&(g.kind==='story'&&g.phase===8||g.kind!=='story'&&g.phase>0))&&cut(g))return;
    if(screen()==='film'&&old&&played.startsWith(old.id+'/')&&(g.id!==old.id||g.status==='cancel'||!mine)){
      close();return;
    }
    if(screen()==='crew'||screen()==='pitch'||screen()==='friends'&&g.id!==old?.id)page();
  }
  const play=value=>send('play',value);
  function click(id){
    const g=book();
    if(id==='crew')return page();
    if(id==='crewList')return directory();
    if(id.startsWith('pitch-')){
      const k=id.slice(6);
      return sheet(title(k),para(description(k))+para(prize(k))+row(b('crewList','Назад'),b('crew-'+k,'Предложить','main')),'pitch','Вместе · 2–4 игрока');
    }
    if(id.startsWith('crew-')){
      if(!r())return;
      if(open(g))return page();
      send('offer',id.slice(5));return sheet('Собираем команду',para('Отправляем приглашение друзьям в игре…'),'pitch');
    }
    if(!g)return;
    if(id==='crewCancel')return sheet('Закончить для всех?',para('Уже выданные награды останутся. Текущий этап прервётся.')+row(b('crew','Назад'),b('crewConfirm','Закончить')),'crew');
    const op=({crewStart:'start',crewJoin:'join',crewLeave:'leave',crewRecover:'recover',crewConfirm:'cancel'})[id];
    if(op){send(op);return}
    if(!member(g)||g.status!=='live')return page();
    if(id==='crewGo'){const at=goal().at;if(at!=null)travel(at);return}
    if(id==='crewRun')return leg(g);
    if(id.startsWith('crewDance')){
      if(g.kind==='story'&&id!=='crewDance'+side(g))return toast('Узор разошёлся. Первый начинает справа, второй зеркально слева.');
      close();if(p.action==='dance')stopDance();dance('',g.id);return;
    }
    if(id==='crewGesture')return beat();
    if(id==='crewCraft')return engrave(g,side(g));
    if(id==='eraseCrew'){typed='';return page()}
    if(id.startsWith('pick-')){const value=id.slice(5);play(/^\d$/.test(value)?Number(value):value);return}
    if(id.startsWith('guess')){
      typed+=id.slice(5);
      if(typed.length<(g.kind==='case0'?1:3))return page();
      play(typed);typed='';
    }
  }
  return {received,click,goal,locked,open:()=>open(book()),summary:()=>summary(book()),offer,play,member:()=>book()&&member(book()),page};
};
