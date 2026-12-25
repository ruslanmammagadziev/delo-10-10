// Семейная линия связана с карточками жителей, лавкой, башней и танцем во дворе.
window.KubachiFamily=function({data,voice,town,btn,row,panel,wallet,save,ping,craft,dance,walk,toast}){
  const f=data.family||={orders:0,history:[],generation:1};
  const person=key=>town.visits.all.find(r=>r.key===key);
  const dancers=town.visits.all.filter(r=>/^dancer[0-5]$/.test(r.key)&&!r.child);
  const partner=()=>dancers.find(r=>r.key===f.love);
  const helper=()=>person(f.worker);
  const ready=r=>r&&town.memory.friend(r.i)&&r.p.invited&&r.p.host;
  const events=[
    ['Бурёнка у калитки','Корова с оборванной верёвкой притащила за собой целую гирлянду. Расул ищет её у сада.','Отвести Бурёнку домой','Сдать гирлянду на базар',0],
    ['Кольцо в сахарнице','В чайной ложкой зацепили золотое кольцо. На внутренней стороне клеймо Ахмеда.','Спросить Ахмеда','Оставить находку себе',1],
    ['Снимок со свадьбы','У Камиля есть кадр, где жених с невестой прячутся от гостей за тандыром. Газета предлагает деньги.','Вернуть снимок молодым','Отдать в газету',2]
  ];
  const log=line=>{f.history.unshift(line);f.history.length=Math.min(5,f.history.length)};
  const ticket=(id,label,off=false)=>btn('family-'+id,label,'sub',off);
  const card=(name,content)=>panel('family',row(btn('board','‹ Дневник','tag'),wallet())+
    '<article class="board"><small>Родной дом · Поколение '+f.generation+'</small><h2>'+name+'</h2>'+
    content+'</article>','wedding');
  const contact=r=>btn('town-person'+r.i,r.name+' · '+town.memory.status(r.i),'item');
  function book(){
    const r=partner();
    card('Семейная история',
      (town.album?.()||'')+(f.event!=null?row(ticket('event',events[f.event][0])):'')+
      btn('family-archive','<span>Фотография из сундука</span><b>'+(f.mark?'✓':'Открыть')+'</b>','item')+
      btn('family-shop','<span>Семейная мастерская</span><b>'+f.orders+' изд.</b>','item')+
      btn('family-love','<span>'+(f.married?'Наша свадьба':'Знакомство и сватовство')+'</span><b>'+(r?r.name:'Начать')+'</b>','item')+
      '<div class="town-line">О чём говорят соседи</div><p>'+rumor()+'</p>'+
      (f.history.length?f.history.map(s=>'<p class="recall">'+s+'</p>').join(''):'<p>Слухи доходят и до мастерской. Иногда стоит узнать, как всё было.</p>')+
      (f.mark&&f.orders>=3&&f.married?row(ticket('legacy','Передать клеймо следующему поколению')):'<p>Для передачи семейного дела нужны клеймо, три заказа и свадьба.</p>'));
    const quote=rumor().match(/«([^»]+)»/)?.[1]||'На площади спорят, кто видел всё первым.';
    voice?.speak(7,/[.!?]$/.test(quote)?quote:quote+'.',{group:'family'});
  }
  function rumor(){
    if(f.event!=null)return 'На площади спорят, кто видел всё первым. '+events[f.event][0]+'.';
    if(f.scandal!=null)return '«Говорят, даже свадебные подарки теперь продают!» Покупатели торгуются. Извинись у свидетеля и вернись в лавку, чтобы исправить слух.';
    if(f.married)return '«На свадьбе даже музыканты забыли играть. Все смотрели на пару!»';
    if(f.love)return '«На двоих один чайник заварили, а соседка уже столы для свадьбы считает».';
    return '«В старом сундуке вроде нашли клад». Камиль говорит, что всё началось с одной фотографии.';
  }
  function archive(){
    card('Двойное клеймо',f.mark?
      '<p>На обороте снимка два имени. Рисунок придумала бабушка, резец держал дед. Их двойное клеймо теперь на стене в доме и на каждом заказе.</p>'+row(ticket('shop','За верстак')):
      !data.bought.includes(5)?'<p>Камиль узнал на старом снимке твой двор. В углу виден резной сундук. Поставь его в гостиной через «Интерьер».</p>'+row(btn('home','Во двор','main')):
      !data.tower?'<p>В двойном дне нашёлся снимок двух мастеров. В окне видна башня. Подойди к воротам башни и вернись к снимку.</p>'+row(btn('mark2','Путь к башне','main'),btn('travel2','К воротам')):
      !data.pattern?'<p>С башни видны две тропы. Такой же рисунок на крышке сундука. Попробуй повторить его на серебре.</p>'+row(btn('craft','Выгравировать брошь','main')):
      '<p>Под рамкой проступили две подписи. Теперь понятно, почему узор почти симметричный. Каждый мастер вырезал свою половину.</p>'+row(ticket('mark','Восстановить клеймо')));
  }
  const price=()=>70+(f.mark?45:0)+(f.worker?35:0)+(f.married?15:0)+(f.generation-1)*10-(f.scandal!=null?45:0);
  function shop(){
    const owned=data.town.level[1],r=helper();
    card('Лавка мастера',(!owned?'<p>Сделай два изделия на комбинате и купи ювелирную мастерскую за 2 600 ✦. Заказы приносят 70 ✦ сверх обычной оплаты, с двойным клеймом ещё 45 ✦.</p>'+row(btn('town-site1','К мастерской','main')):
      '<p>Заказ № '+(f.orders+1)+' · '+['Брошь для учительницы','Застёжка для свадебного платка','Подвеска с узором башни'][f.orders%3]+'</p>'+
      '<p>Чистая прибыль сверх награды за гравировку · '+price()+' ✦</p>'+row(ticket('order','Взять заказ'))+
      (r?'<p>Помощник · '+r.name+'. Вдвоём вы зарабатываете ещё 35 ✦ за заказ.</p>':
      '<p>Можно нанять друга в мастерскую за 100 ✦.</p>'+[1,2].map(i=>row(contact(town.visits.all[i]),ticket('hire'+i,'Нанять',!town.memory.friend(i)||data.silver<100))).join(''))) +
      (f.scandal!=null?row(contact(town.visits.all[f.scandal]),ticket('peace','Исправить слух',town.memory.angry(f.scandal))):'')+row(ticket('book','К семье')));
  }
  function love(){
    const r=partner();
    card(f.married?'Вместе':r?r.name:'Встреча на свадьбе',
      !r?'<p>Подружись с кем-нибудь из танцоров. Побывайте в гостях друг у друга и выпейте чай. Потом можно предложить свидание.</p>'+
        dancers.map(p=>row(contact(p),ticket('date'+p.i,'Свидание',!ready(p)))+'<small>'+[town.memory.friend(p.i)?'✓ Дружба':'Подружиться',p.p.invited?'✓ Был у меня':'Пригласить',p.p.host?'✓ В гостях':'Навестить'].join(' · ')+'</small>').join(''):
      f.married?'<p>'+r.name+' ждёт тебя на чай. Семья помогает в лавке, с каждого заказа остаётся ещё 15 ✦.</p>'+row(btn('town-invite'+r.i,'Позвать домой'),ticket('replay','Наш танец')):
      '<p>«Пойдём к башне? Там можно поговорить без тётушек. Хотя одна уже спряталась за углом».</p>'+contact(r)+
      (!f.engaged?row(ticket('match','Познакомить семьи',!ready(r)),ticket('part','Остаться друзьями')):
      '<p>Семьи договорились. Нужны брошь и 120 ✦ на угощение. Для первого танца поймай ритм хотя бы четыре раза.</p>'+
      row(data.pattern?'':btn('craft','Сделать брошь'),ticket('wedding','Сыграть свадьбу',!ready(r)||!data.pattern||data.silver<120))));
  }
  function encounter(){
    const e=events[f.event];if(!e)return book();
    card(e[0],'<p>'+e[1]+'</p><p>За помощь дадут 2 овоща на продажу и +2 к дружбе. О сделке узнает '+town.visits.all[e[4]].name+'. Пока вы в ссоре, заказы дешевле на 45 ✦.</p>'+row(ticket('return',e[2]),ticket('sell',e[3]+' · 95 ✦'))+(town.consult?.(12+f.event)||''));
  }
  function act(id){
    const r=partner();
    if(id==='book')return book();
    if(id==='event')return encounter();
    if(id==='archive')return archive();
    if(id==='shop')return shop();
    if(id==='love')return love();
    if(id==='order'&&data.town.level[1])return craft(true);
    if(id==='replay'&&f.married)return dance(r);
    if(id==='wedding'&&!f.married&&f.engaged&&data.pattern&&data.silver>=120&&ready(r))return dance(r);
    if(id==='mark'&&!f.mark&&data.tower&&data.pattern&&data.bought.includes(5)){
      f.mark=data.farm.familyMark=true;log('На клейме снова две подписи.');save();return archive();
    }
    if(id==='legacy'&&f.mark&&f.orders>=3&&f.married){
      f.generation++;f.orders=0;log('Новое поколение приняло мастерскую. Прибыль с заказов выросла на 10 ✦.');
    }else if(/^hire[12]$/.test(id)&&!f.worker&&data.town.level[1]&&data.silver>=100){
      const worker=town.visits.all[Number(id.slice(-1))];if(!town.memory.friend(worker.i))return;
      data.silver-=100;f.worker=worker.key;log(worker.name+' теперь работает в семейной лавке.');save();return shop();
    }else if(id==='peace'&&f.scandal!=null&&!town.memory.angry(f.scandal)){
      f.scandal=null;log('Свидетель рассказал соседям о примирении.');
    }else if(id.startsWith('date')&&!r){
      const p=dancers.find(d=>d.i===Number(id.slice(4)));if(!ready(p))return;
      f.love=p.key;town.memory.remember(p.i,1,'Первое свидание у башни.');save();return love();
    }else if(id==='match'&&ready(r)&&!f.engaged){
      f.engaged=true;log('Семьи встретились за чаем. Свадьбе быть!');save();return love();
    }else if(id==='part'&&!f.engaged){f.love=null;save();return love()}
    else if(['return','sell'].includes(id)&&f.event!=null){
      const i=events[f.event][4],sold=id==='sell';
      if(sold){data.silver+=95;f.scandal=i}else data.farm.veg+=2;
      const line=events[f.event][0]+(sold?' · Сделку видели на базаре.':' · За помощь принесли овощи.');
      town.memory.remember(i,sold?-4:2,line);log(line);f.event=null;toast(line+(sold?' +95 ✦ · Ссора':' +2 овоща · Продай в разделе «Дом»'));
    }
    save();ping();book();
  }
  function surprise(){
    if(f.event!=null||f.scandal!=null||f.next>data.town.seconds)return;
    f.next=data.town.seconds+180;f.event=Math.floor(Math.random()*events.length);
    toast(events[f.event][0]+' · Открой семейную историю в дневнике',4200);save();
  }
  function complete(n){
    if(f.married||n<4||!ready(partner())||!f.engaged||data.silver<120)return false;
    f.married=true;data.silver-=120;data.farm.weddingBands=true;
    town.memory.remember(partner().i,2,'Наш первый свадебный танец.');log('Свадьба во дворе. Кольца остались в гостиной.');save();return true;
  }
  return {events,act,surprise,complete,rumor,order(){const reward=price();f.orders++;return reward},
    get title(){return events[f.event]?.[0]||'Семейная история'}};
};
