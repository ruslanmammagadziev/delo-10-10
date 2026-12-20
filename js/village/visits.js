// Один профиль у собеседника на улице, в его гостиной и за нашим столом.
window.KubachiVisits=function({ctx,memory,residents,passers,btn,row,el,panel,wallet,mode,save,ping,data,people,travel}){
  const {S}=ctx,all=[],index=new Map();
  const add=(key,name,model,role,category,child=false)=>{
    const i=all.length,p=memory.bind(key,i);
    const r={i,key,name,model,role,category,p,child};
    all.push(r);index.set(key,r);
  };
  residents.forEach((r,i)=>add('square'+i,r.name,r.model,r.role,'Площадь'));
  passers.residents.forEach((r,i)=>add('road'+i,r.name,r.model,['С вареньем','На перевале','У комбината','На базаре','У ворот','У лавок','Кольца','У музея','У башни','За цветами','У кофейни','На террасе','На поле','У школы','На тренировке','У пекарни'][i],'Улицы'));
  for(const [key,[full,model,,scale]] of Object.entries(S.cast?.roles||{})){
    const [name,role]=full.split(' · '),child=scale<.8||key==='wed_kid';
    const party=/^(wed_|dancer|guest|mask|kid)/.test(key);
    const category=party?'Свадьба':/^(hotel|pool)/.test(key)?'Отель':'В селе';
    add(key,/^wed_(bride|groom)$/.test(key)?role:name,model,
      /^wed_(bride|groom)$/.test(key)?name:role||(/mask/.test(key)?'Пальтар':child?'Школа':/dancer/.test(key)?'Танцы':category),category,child);
  }
  const region=S.region;
  const homes=region.colliders.filter(b=>b.house?.door&&!b.house.tag).map(({house:h})=>{
    const [x,y,z]=h.door,u=x+.75*Math.sin(h.ry),v=z+.75*Math.cos(h.ry);
    return {h,u,v,y,d:Math.hypot(x,z)};
  }).filter(({u,v,y})=>{
    if(Math.abs(region.ground(u,v)-y)>=1.1||!region.walkable(u,v))return false;
    const [a,b]=region.collide(u,v,.31);
    return Math.hypot(a-u,b-v)<.1;
  }).sort((a,b)=>a.d-b.d);
  if(homes.length)all.forEach((r,i)=>{
    const {h,u,v}=homes[i%homes.length];
    r.door=h.door;r.stop=[u,v,h.ry+Math.PI];r.address='Дом '+(i%homes.length+1);
  });
  const interests=[
    ['Музыка','Нашлась кассета со старой свадьбы. Там мой голос мимо всех нот. Что с ней делать?','Послушать вдвоём','Включить на всей площади','Узнали голоса родных на старой записи.'],
    ['Сад','За оградой растёт последняя старая груша. Сосед просит ветку для прививки.','Нарезать черенки вместе','Сломать ветку без спроса','Теперь у нашей груши есть продолжение.'],
    ['Чеканка','Смотри, у птицы на блюде одно крыло длиннее. Так и оставить?','Сохранить почерк мастера','Посмеяться над работой','Разглядывали птицу на старом блюде.'],
    ['Горы','У меня есть тихое место за перевалом. Обещаешь сохранить его в секрете?','Дать слово','Разослать координаты','У нас есть своё место в горах.'],
    ['Кухня','В семье спорят, как правильно печь чуду. У меня аж три рецепта!','Записать все три','Выбросить старую тетрадь','Записали семейные рецепты.'],
    ['Фотография','Снимок вышел смешной. Можно я оставлю его только в нашем альбоме?','Подписать снимок на память','Разослать всем друзьям','Вклеили общий снимок в альбом.'],
    ['Узоры','Придумай название узору. Видишь, у края две линии сходятся?','«Дорога домой»','«Кривые закорючки»','У узора появилось имя.'],
    ['Футбол','Вчера мяч улетел на крышу. Команда до сих пор меня дразнит.','Позвать всех тренироваться','Придумать обидное прозвище','Договорились вместе тренироваться.']
  ];
  const sequels=[
    ['Помнишь ту кассету? Нашёлся второй голос. Споём втроём на свадьбе?','Устроить репетицию','Сыграть запись без спроса','Репетировали старую песню втроём.'],
    ['Наша прививка прижилась! Как поступить с первым урожаем?','Отнести в школу','Забрать себе без спроса','Дети разобрали груши за минуту.'],
    ['Помнишь птицу на блюде? Теперь появилась пара. Отдать обе на выставку?','Помочь оформить стенд','Выдать работу за свою','Наших птиц выставили вместе.'],
    ['На нашей тропе обвалился край. Как предупредим остальных?','Поставить указатель','Сказать, что мне всё равно','Вместе отметили обход.'],
    ['Вспомни ту тетрадь. Угадай, чей рецепт выбрала вся семья? Бабушкин!','Устроить обед для соседей','Назвать рецепт скучным','За семейным обедом хватило места всем.'],
    ['В нашем альбоме осталась последняя страница. Что туда вклеим?','Снимок всей улицы','Вырвать страницу','Последнюю страницу заняло всё село.'],
    ['Узор «Дорога домой» вышили на подушке. Давай придумаем ему пару?','Нарисовать тропу к башне','Высмеять вышивку','Возле дороги на ткани появилась башня.'],
    ['После тех тренировок мы в финале. С трибун меня будет видно?','Прийти с флагом','Заявить, что команда проиграет','Стадион услышал наши кричалки.']
  ];
  function topic(r){
    const key=r.key,id=[1,2,5][r.i]??(/cloth|mouse/.test(key)?6:/drum|zurna|dance|guitar/.test(key)?0:/baker|barista|grocer/.test(key)?4:/kmb|craft|badger/.test(key)?2:r.child?7:(r.i*5+3)%8);
    if(r.p.confided)return [interests[id][0],...sequels[id]];
    return interests[id];
  }
  let filter='Все',search='',session=null,notice=0;
  function directory(){
    const tabs=['Все','Друзья','Площадь','Улицы','В селе','Свадьба','Отель'];
    panel('friends',row(btn('board','‹ Дневник','tag'),wallet())+
      '<article class="board contacts"><small>Записная книжка · '+all.length+' · Узоры '+(data.town.memory.seals?.length||0)+'/8</small><h2>Жители Кубачи</h2>'+
      '<input id="find-person" placeholder="Найти по имени или занятию" aria-label="Поиск жителя" maxlength="32" autocomplete="off">'+
      '<div class="contact-tabs">'+tabs.map((t,i)=>btn('town-filter'+i,t,t===filter?'main':'sub')).join('')+'</div>'+
      '<div class="contact-list"></div>'+btn('town-friends','Поручения и посылки','plain')+'</article>','square');
    const input=el.querySelector('input');
    function render(){
      const list=all.filter(r=>(filter==='Все'||(filter==='Друзья'?memory.friend(r.i):r.category===filter))&&
        [r.name,r.role,r.address,topic(r)[0]].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
      el.querySelector('.contact-list').innerHTML=list.map(r=>btn('town-person'+r.i,KubachiAtlas.portrait(r.model,r.child,r.key)+
        '<span>'+r.name+'<em>'+r.role+' · '+(r.address||r.category)+'</em></span><b>'+memory.status(r.i)+' ›</b>','item contact')).join('')||'<p>Никого не нашли. Попробуй другой раздел.</p>';
    }
    input.value=search;input.oninput=()=>{search=input.value;render();};
    input.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation();};
    el.querySelectorAll('.contact-tabs button').forEach((b,i)=>b.onclick=e=>{e.stopPropagation();filter=tabs[i];directory();});
    render();
  }
  function links(i){
    return '<div class="visit-links">'+btn('town-visitHome'+i,'Пойти в гости','sub')+btn('town-invite'+i,'Позвать домой','sub',memory.angry(i))+'</div>';
  }
  function profile(i){
    const r=all[i];if(!r)return;
    const p=r.p;
    panel('friends',row(btn('town-book','‹ Все жители','tag'),wallet())+
      '<article class="board contacts"><div class="person-line">'+KubachiAtlas.portrait(r.model,r.child,r.key)+'<div><small>'+r.role+' · '+memory.status(i)+'</small><h2>'+r.name+'</h2></div></div>'+
      '<p>'+(r.address||r.category)+' · '+topic(r)[0]+' · Встреч за чаем '+(p.visits||0)+'</p>'+
      (memory.angry(i)?'<p>Сначала стоит поговорить и помириться.</p>':'')+links(i)+
      (r.stop?btn('town-door'+i,'Подойти к двери · '+r.address,'thread'):'')+
      (i<3?btn('town-find'+i,'Встретиться на площади','thread'):'')+
      '<div class="town-line">Общие воспоминания</div>'+
      (p.log.length?p.log.map(s=>'<p class="recall">'+s+'</p>').join(''):'<p>Загляни на чай или пригласи к себе.</p>')+'</article>','square');
  }
  function visit(i,mine,fromStreet=false){
    const r=all[i];if(!r||!people||S.busy||S.course||S.mode==='drive')return;
    const p=r.p,angry=memory.angry(i);
    if(mine&&angry)return profile(i);
    session={r,mine,fromStreet,text:angry?'Заходи. Поговорим о том, что случилось?':mine?(p.host?'Теперь моя очередь прийти в гости!':'Спасибо за приглашение!'):(p.invited?'Наконец-то ты у меня!':'Заходи, чай уже на столе.'),stage:'tea'};
    const guest=people.neighbor(r.model,KubachiAtlas.face?.(r.model,r.key,r.child),true);
    guest.root.scale.setScalar(r.child?.78:1);
    S.farm.receive(session,guest,controls,act,()=>{session=null;});
  }
  function controls(){
    const {r,mine,text,stage}=session,i=r.i,p=r.p,q=topic(r);
    const b=(id,label)=>'<button data-farm="social-'+id+'">'+label+'</button>';
    const choices=stage==='question'?b('kind',session.extra?.[1]||q[2])+b('hurt',session.extra?.[2]||q[3]):
      memory.angry(i)?b('peace','Извиниться и выслушать'):
      stage==='tea'?b('tea',mine?'Подать чай':'Выпить чаю')+b('ask','Поговорить'):
      stage==='served'?b('ask','Поговорить')+(mine&&data.farm.veg?b('treat','Угостить · 1 овощ'):''):
      b('return',mine?'Зайти в ответ':'Пригласить к себе');
    return '<aside class="tea-party"><small>'+(mine?'У меня дома':'В гостях · '+r.address)+' · '+memory.status(i)+'</small><strong>'+r.name+'</strong><p>'+text+'</p><div>'+choices+'</div>'+
      '<footer>'+b('walk','Осмотреться')+b('bye','Попрощаться')+'</footer></aside>';
  }
  function act(id){
    if(!session)return;
    const {r,mine,stage}=session,{i,p}=r,q=topic(r);
    function gift(){
      if(!p.keepsake&&p.host&&p.invited&&memory.friend(i)){
        p.keepsake=true;data.silver+=35;
        const seals=data.town.memory.seals ||= [];
        const k=interests.findIndex(a=>a[0]===q[0]),fresh=!seals.includes(k);
        if(fresh){seals.push(k);session.refresh=true;}
        memory.remember(i,0,'Обменялись визитами. '+(fresh?'Подарок для гостиной · '+q[0]+' · ':'')+'35 ✦');
        session.text+=' '+(fresh?'Новый узор для твоего дивана.':'Подарок за дружбу.')+' +35 ✦';
      }
    }
    const end=()=>{S.farm.endVisit();session=null;};
    if(id==='bye'){
      const exit=session.fromStreet;end();
      if(exit){S.farm.close();travel(...r.stop);}else profile(i);
      return;
    }
    if(id==='return'&&!memory.angry(i)){end();visit(i,!mine);return;}
    const say=(text,next)=>{session.text=text;session.stage=next;};
    if(memory.angry(i)){
      if(id!=='peace')return;
      memory.forgive(i);say('Хорошо, что зашли поговорить. Давай начнём сначала.','tea');
    }else if(id==='tea'&&stage==='tea'){
      const flag=mine?'invited':'host',first=!p[flag];p[flag]=true;p.visits=(p.visits||0)+1;
      if(first||!memory.friend(i))memory.remember(i,1,mine?'Пили чай у тебя дома.':'Пили чай у меня дома.');
      say(mine?'Тут уютно. В следующий раз жду у себя!':'Я поставлю ещё чайник. Поговорим?','served');
    }else if(id==='treat'&&stage==='served'&&mine&&data.farm.veg>0){
      data.farm.veg--;memory.remember(i,1,'Попробовали урожай с твоего огорода.');
      say('Спасибо! С грядки совсем другой вкус.','done');
    }else if(id==='ask'&&['tea','served'].includes(stage)){
      if(p.finished){
        const more=[
          ['Поможешь с сюрпризом для соседей?','Подготовить подарки','Выдать секрет','Подготовили подарки для соседей.'],
          ['До вечера есть час. Как насчёт прогулки по крышам?','Проводить до башни','Высмеять предложение','Встретили закат у башни.'],
          ['Сосед обещал научить нас старому танцу. Согласимся?','Разучить пару шагов','Посмеяться над соседом','Научились танцевать вместе.']
        ];
        session.extra=more[((p.visits||0)+r.i)%more.length];
      }
      say(session.extra?.[0]||q[1],'question');
    }else if(stage==='question'&&(id==='kind'||id==='hurt')){
      const kind=id==='kind';
      const line=session.extra?.[3]||q[4];
      memory.remember(i,kind?(p.confided?1:2):-4,kind?line:'После того разговора мне было обидно.');
      if(kind){if(p.confided)p.finished=true;p.confided=true;}
      say(kind?line+' Спасибо, что понимаешь.':'Вот этого от тебя не ожидалось. Мне обидно.','done');
    }else return;
    gift();save();ping();
  }
  function label(key){
    const r=index.get(key);
    return r?.p.log.length?' · '+memory.status(r.i):'';
  }
  function met(key){
    const r=index.get(key);if(!r||mode()!=='walk'||S.farm?.active||S.course)return;
    if(!r.p.met){r.p.met=true;memory.remember(r.i,1,'Познакомились в селе.');save();}
    el.querySelector('.knock')?.remove();
    el.insertAdjacentHTML('beforeend',btn('town-person'+r.i,r.name+label(key)+' ›','tag knock'));
    const node=el.querySelector('.knock');clearTimeout(notice);notice=setTimeout(()=>node?.remove(),7000);
  }
  function nearest(cand){
    if(S.farm?.active||S.mode!=='walk')return;
    for(const r of all){
      if(!r.door)continue;
      const [x,y,z]=r.door;
      if(Math.abs(S.px-x)<2.2&&Math.abs(S.pz-z)<2.2&&Math.abs(S.py-y)<1.35)
        cand('door',r.i,x,y,z,1.75,'Постучать · '+r.name);
    }
  }
  function click(id){
    if(/^town-door\d+$/.test(id)){
      const r=all[+id.slice(9)];
      if(r?.stop){
        if(S.rid!=='kubachi')ctx.loadRegion('kubachi','start');
        S.level='ground';travel(...r.stop);
      }
      return true;
    }
    if(id==='town-book'){directory();return true;}
    const m=/^town-(person|invite|visitHome)(\d+)$/.exec(id);
    if(!m)return false;
    const i=+m[2];if(m[1]==='person')profile(i);else visit(i,m[1]==='invite');
    return true;
  }
  return {get played(){return all.some(r=>r.p.met||r.p.visits||r.p.log.length);},all,label,profile,links,visit,met,nearest,click,directory};
};
