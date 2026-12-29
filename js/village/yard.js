// One shared homestead per organizer. The personal save is never used as
// a temporary copy of somebody else's belongings.
window.KubachiYard=function({cloud,trip,p,cam,b,icon,el,html,panel,close,toast,place,travel,enter,opened,blocked,ping,spots,invite}){
  let back='build',doc,room,page='build',choice='',pet=0,blue=false,busy=null,nextRead=0,active=false;
  let clockOffset=0,lastMoment=0,message='',seen=0,slot=0,spot='',inspect=false,selected=-1;
  const state=()=>trip.state,now=()=>Date.now()+clockOffset;
  const me=()=>state()?.me,show=()=>opened()==='yard';
  const works={porch:['Крыльцо',90,'Настил и пара фонарей'],well:['Колодец',120,'Обновить нишу · полив ×2'],garden:['Вторая грядка',150,'Два урожая одновременно','well'],
    loft:['Мансарда',240,'Второй этаж для гостей','porch'],terrace:['Терраса',190,'Ковёр и +30 за застолье'],lodge:['Гостевой дом',300,'Сдавай комнату за 210','loft']};
  const tabs=['build','farm','pets','table','play'];
  const titles=['Стройка','Грядки','Животные','Застолье','Игры'];
  const labels=['Зелень','Томаты','Молоко','Шерсть','Яйца'],cost=[30,50,60,90,35];
  const animals=['Корова','Овца','Курица'],names=['Зорька','Облачко','Пеструшка'];
  const actions=['Подоить','Подстричь','Собрать яйца'];
  const dishes=['Чай с мятой','Чуду с зеленью','Хинкал с айраном'];
  const lines=[
    ['За этот дом. Чтоб нам только тапочек не хватало!','В прошлый раз гостям даже мои достались.','Тогда закажем ещё два этажа. Для тапочек!','Я в носках. Кому отдать свою пару?'],
    ['За соседей! Пока мы строились, они уже знали, какого цвета будет дверь.','Мне тоже сказали. А мы ведь ещё не выбрали!','Так позовём их красить. Краска у них, наверное, уже есть.','Теперь у них спрошу, когда у нас новоселье.'],
    ['За повара! Ещё с дороги гадаю, у кого так вкусно пахнет.','Так и я с дороги. Уже третий круг делаю.','А ты попробуй, пока твоя тарелка цела.','Скажи спасибо бабушке. Моя работа — крышку снять.']
  ];
  const btn=(id,text,cls='',off=false)=>b('yd:'+id,text,cls,off);
  const tile=(id,title,detail,off=false)=>btn(id,'<span>'+title+'</span><small>'+detail+'</small>','yd-tile',off);
  const group=(...items)=>'<div class="yd-grid">'+items.join('')+'</div>';
  const row=(...items)=>'<div class="yd-row">'+items.join('')+'</div>';
  const text=s=>'<p>'+s+'</p>';
  const head=(a,c='')=>'<div class="yd-head"><strong>'+a+'</strong><small>'+c+'</small></div>';
  const no=(n)=>doc.cash<n;
  const time=t=>t?Math.max(0,Math.ceil((t-now())/1000)):0;
  const wait=t=>'<span data-wait="'+t+'">'+time(t)+' с</span>';
  const current=()=>doc&&room===state()?.room;
  const primary=(id,label,off=false)=>btn(id,label,'main',off);
  const entry=()=>b('yd:open',icon('house',20)+'<span>В гостях<small>'+(state()?'Дом компании · '+(state().peers.length+1)+'/10':'Строить и жить с друзьями')+'</small></span><i>›</i>','yd-entry');
  function house(){
    const v=doc.project,w=doc.works,done=Object.keys(w).length;
    const about=head('Общий дом',done+' из 6')+primary('enter','Войти в дом');
    if(v){
      const final=v.step===2;
      const steps={porch:['Уложить доски','Повесить фонари'],well:['Укрепить нишу','Установить полку'],garden:['Сколотить борта','Заполнить землёй'],
        loft:['Подвести свет','Вставить окна'],terrace:['Собрать мебель','Расстелить ковёр'],lodge:['Сделать вывеску','Открыть гостям']};
      return head(works[v.key][0],'Этап '+(v.step+1)+' из 3')+text('Материалы оплатил двор. Начало работ · '+html(v.author)+'. Если друзья помогут, в кассу вернётся 40 ✦.')+
        primary('work:'+v.step,steps[v.key][final?1:0]);
    }
    if(works[choice]&&!w[choice]){
      const [name,n,benefit]=works[choice];
      return head(name,n+' ✦')+text(benefit+'. Материалы оплачиваются из общей кассы.')+
        row(btn('shade:0','<i class="yd-swatch"></i>Орех',blue?'':'picked'),btn('shade:1','<i class="yd-swatch blue"></i>Бирюза',blue?'picked':''))+
        row(btn('choose:','Назад'),primary('build:'+choice,no(n)?'Не хватает '+(n-doc.cash)+' ✦':'Взять материалы',no(n)));
    }
    return about+(w.lodge?row(btn('rent',time(doc.rentUntil)?'Гости отдыхают · '+wait(doc.rentUntil):'Сдать комнату · +210 ✦','main',time(doc.rentUntil)>0))+text('На завтрак нужны зелень и яйцо.'):'')+
      group(...Object.entries(works).sort(([a],[b])=>!!w[a]-!!w[b]).map(([k,[name,n,benefit,need]])=>{
        const locked=need&&!w[need];
        return tile('choose:'+k,name,w[k]?'Готово ✓':locked?'Сначала · '+works[need][0]:n+' ✦',!!(locked||w[k]));
      }));
  }
  function farm(){
    const n=doc.works.garden?2:1;
    let result=head('Огород',doc.works.well?'С колодцем · ×2':'Семена бесплатны');
    for(let j=0;j<n;j++){
      const bed=doc.beds[j],left=bed&&time(bed.ready);
      const title=bed?(bed.crop==='greens'?'Зелень':'Томаты')+' · '+html(bed.name):'Грядка '+(j+1);
      result+='<article>'+head(title,bed?(!bed.ready?'Нужна вода':left?wait(bed.ready):'Пора собирать'):'Что посадим?')+
        (!bed?row(btn('plant:'+j,'Зелень · '+(doc.works.well?8:16)+' с'),btn('red:'+j,'Томаты · '+(doc.works.well?14:28)+' с')):
          !bed.ready?primary('water:'+j,'Полить'):left?'<div class="yd-bar"><i style="animation-duration:'+(bed.ready-bed.at)+'ms;animation-delay:-'+Math.max(0,now()-bed.at)+'ms"></i></div>':primary('pick:'+j,'Собрать урожай'))+'</article>';
    }
    return result+text('Позови друга полить или собрать урожай. Вместе получите 4 порции вместо 3.');
  }
  function store(){
    return head('Кладовая','Цена за 1 шт.')+text('Серебро остаётся во дворе. Оставь продукты на застолье или завтрак постояльцам.')+
      group(...['greens','tomato','milk','wool','eggs'].map((k,i)=>tile('sell:'+i,labels[i]+' · '+doc.bin[k],'Продать за '+cost[i]+' ✦',!doc.bin[k])),tile('tab:farm','Огород','На грядки'));
  }
  function pets(){
    const animal=doc.pets[pet],n=[170,120,70][pet],title=animals[pet];
    const top=row(...animals.map((a,i)=>btn('animal:'+i,a,i===pet?'picked':'')));
    if(!animal)return top+head(title,n+' ✦ · '+labels[2+pet])+
      '<label class="yd-name">Кличка<input aria-label="Кличка" maxlength="14" value="'+names[pet]+'" autocomplete="off"></label>'+
      primary('pet:'+pet,no(n)?'Не хватает '+(n-doc.cash)+' ✦':'Поселить во дворе',no(n));
    const left=time(animal.ready),milk=animal.milk||0;
    const cue=doc.chore?.find(c=>c.i===pet&&c.at+1950>now());
    const friend=cue&&state().peers.find(q=>q.pid===cue.by);
    const by=cue&&(cue.by===me()?'Вы':friend?.heroName||friend?.name||'Друг');
    const nWater=doc.pails?.[me()]||0;
    const sub=cue?html(by)+' · '+({feed:'кормление',stroke:'ласка',drink:'вода в поилке',milk:'дойка '+cue.n+'/3',collect:pet===1?'стрижка':'сбор яиц'})[cue.op]:
      !animal.at?'Кормите и ухаживайте вдвоём для двойного сбора.':
      left?'До сбора '+wait(animal.ready)+(animal.help?' · Вместе ×2':' · Позови друга'):
      pet?'Можно собрать '+['','шерсть','яйца'][pet]:'Дойка '+milk+'/3 · Можно по очереди';
    const controls=!animal.at?primary('feed:'+pet,pet===2?'Дать зерно':'Дать сено'):
      (left?'':pet?primary('collect:'+pet,actions[pet]):primary('milk:0',milk?'Доить '+(milk+1)+'/3':'Подоить'))+
      (!animal.stroke?btn('stroke:'+pet,left?'Погладить −7 с':'Погладить'):'')+
      (!animal.drink?(nWater?btn('drink:'+pet,'Напоить'+(left?' −6 с':'')):b('well','За водой')):'');
    return top+head(html(animal.name),nWater?'Вода '+nWater+'/3 · Уход '+animal.bond:'Уход · '+animal.bond)+
      text(sub)+(cue?'<div class="yd-pulse" data-wait="'+(cue.at+1950)+'"></div>':row(controls));
  }
  function table(){
    const t=doc.table;
    if(!t)return head('Стол на террасе','Праздников · '+doc.meals)+
      text('Выбери угощение. Один поднимает тост, другой отвечает.')+
      group(...['1 зелень','1 томат и 1 яйцо','1 молоко и 1 зелень'].map((s,i)=>tile('cook:'+i,dishes[i],s)));
    let out=head(dishes[t.dish],'Накрывает · '+html(t.cook));
    if(t.toast==null)out+=text('Поднять пиалу и сказать тост…')+row(...['За дом','За соседей','За повара'].map((l,i)=>btn('toast:'+i,l)));
    else{
      out+=text('<b>'+html(t.author)+'</b>　'+lines[t.toast][0]);
      if(t.reply!=null)out+=text('<b>'+html(t.guest)+'</b>　'+lines[t.toast][1+t.reply])+head('За встречу!','+'+t.tip+' ✦ в кассу');
      else if(t.by===me())out+=text('Теперь слово гостю. Пусть откроет «Застолье» в общем дворе.');
      else out+=head('Твой ответ','3 варианта ↓')+lines[t.toast].slice(1).map((l,i)=>btn('reply:'+i,l,'yd-answer')).join('');
    }
    const clean=state().mine||me()===t.host||!state().peers.some(p=>p.pid===t.host);
    return out+row(btn('tab:play','Домино'),clean?btn('clear',t.reply==null?'Убрать стол':'Накрыть снова'):'');
  }
  const pips=[[ ],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  function bone([l,r]){
    const dots=n=>'<span>'+pips[n].map(i=>'<i style="grid-area:'+(1+Math.floor(i/3))+'/'+(i%3+1)+'"></i>').join('')+'</span>';
    return '<i class="yd-bone" aria-label="'+l+' и '+r+'">'+dots(l)+dots(r)+'</i>';
  }
  function domino(g){
    const myTurn=g.turn===me(),left=g.board[0]?.[0],right=g.board.at(-1)?.[1];
    const mine=g.hand||[],picked=mine[selected],fits=(a,n)=>a&&(n==null||a.includes(n));
    const play=picked&&myTurn&&fits(picked,left)&&left!=null&&fits(picked,right);
    return head(myTurn?'Твой ход':html(g.names[g.turn])+' ходит','Базар · '+g.stock)+
      (g.board.length?'<div class="yd-ends"><b>Края</b>'+bone(g.board[0])+'<span>'+left+' ←　→ '+right+'</span>'+bone(g.board.at(-1))+'</div>':
        text(myTurn?'Начни с любой кости.':'Первую кость кладёт '+html(g.names[g.turn])))+
      (play?row(primary('left:'+selected,'Слева · '+left),primary('right:'+selected,'Справа · '+right)):myTurn&&!g.canPlay?primary(g.stock?'draw':'pass',g.stock?'Взять с базара':'Пропустить ход'):'')+
      '<div class="yd-hand">'+mine.map((q,i)=>btn('bone:'+i,bone(q),selected===i?'picked':'',!myTurn||!fits(q,left)&&!fits(q,right))).join('')+'</div>'+
      '<div class="yd-counts">'+g.ids.map(id=>'<span>'+html(g.names[id])+' · '+g.sizes[id]+'</span>').join('')+'</div>'+
      (g.board.length?'<div class="yd-board">'+g.board.map(bone).join('')+'</div>':'');
  }
  const jobs=[
    ['Базарная площадь','С подноса сняли оттиск. Какой знак остался на бумаге?',['Две дуги','Крыло','Три точки'],['Узор из волн','Птица','Виноград']],
    ['Комбинат','В мастерской след на ткани. Подскажи напарнику, куда везли ящик.',['Сажа','Соль','Стружка'],['К печи','В погреб','К верстаку']],
    ['Башня','Это копия! На обороте адрес настоящего подноса.',['Свет в окне','Звук воды','Дым над крышей'],['Фонарь','Родник','Труба']]
  ];
  function silver(g){
    const witness=me()===g.ids[g.step%2],other=g.ids.find(pid=>pid!==me());
    const top=head('Пропавшее серебро','Ошибки · '+g.errors+'/3');
    if(g.step===3)return top+text('Гравёр спрятал оригинал. Купец собирался продать семье дешёвую копию. Как поступим?')+
      (g.votes?.[me()]!=null?text('Твой голос принят. Ждём, что решит '+html(g.names[other])):row(btn('decide:0','Вернуть тихо'),btn('decide:1','Рассказать на базаре')));
    const [title,line,clues,cache]=jobs[g.step];
    const dest=spots[[0,6,2][g.step]],near=Math.hypot(p.x-dest[0],p.z-dest[1])<22;
    const status='<div class="yd-case">'+head((g.step+1)+'/3 · '+title,witness?'Свидетель':'Искатель')+'</div>'+
      (g.errors?text('Промахов · '+g.errors+'/3. '+(g.signal==null?'Сверьте знак ещё раз.':'У вас ещё есть шанс.')):'');
    if(!near)return status+primary('visit','К месту · '+title)+b('close','Своим ходом · показать путь')+text('Следуй по стрелке. На месте выйди из машины и проверь улику.');
    return status+(witness?g.signal==null?
      text('Твой знак · <b>'+clues[g.clue]+'</b>. Передай другу.')+row(...clues.map((t,i)=>btn('signal:'+i,t))):
      text('Передано · '+clues[g.signal]+'. Теперь выбирает '+html(g.names[other])+'.'):
      g.signal==null?text('Сначала '+html(g.names[other])+' передаст знак. Ищи подходящий тайник.'):
        text('Знак · <b>'+clues[g.signal]+'</b>. Что с ним связано?')+row(...cache.map((t,i)=>btn('cache:'+i,t))))+text(line);
  }
  function play(){
    const g=doc.game,done=g?.phase==='done',mine=g?.ids.includes(me());
    if(!g||done){
      const totals=g?.totals?text('На руках · '+g.ids.map(id=>html(g.names[id])+' '+g.totals[id]).join('　')):'';
      return (done?head('Итоги встречи')+text(html(g.result))+totals:head('По вечерам','С друзьями'))+
        group(tile('start:bones',done&&g.kind==='bones'?'Реванш':'Домино','2–4 за столом'),tile('start:silver','Пропавшее серебро','Ограбление · вдвоём'))+
        text('За столом сыграно партий · '+doc.cups+'. Раскрыто дел · '+doc.jobs+'.');
    }
    const cap=g.kind==='bones'?4:2,first=g.ids[0]===me();
    let content;
    if(g.phase==='lobby'){
      const bones=g.kind==='bones';
      content=head(bones?'Домино':'Пропавшее серебро',g.ids.length+' / '+cap)+
        (first?primary('begin',g.ids.length<2?'Ждём друзей':'Начать',g.ids.length<2):mine?text('Открывает встречу '+html(g.names[g.ids[0]])):g.ids.length<cap?primary('join','Участвовать'):text('Все места заняты'))+
        text(g.ids.map(id=>html(g.names[id])+(id===me()?' · ты':'')).join('　'))+
        text(bones?'Приставляйте кости с одинаковыми числами. Если нет хода, бери с базара. Побеждает тот, кто первым опустошит руку. При «рыбе» выигрывает наименьшая сумма.':'На базаре подменили серебряный поднос. Вдвоём восстановите путь вора по трём уликам. Один передаёт знак, другой открывает тайник. Меняйтесь ролями. Осторожно, за три ошибки сторож закроет сундук.');
    }else if(mine)content=g.kind==='bones'?domino(g):silver(g);
    else content=text('Друзья уже начали. Первым ходит '+html(g.names[g.ids[0]])+'. Можно присоединиться в следующей партии.');
    return content+((mine||state().mine||!state().peers.some(p=>p.pid===g.ids[0]))?btn('leaveAsk',g.phase==='play'?'Завершить досрочно':first?'Отменить приглашение':'Покинуть состав','yd-muted'):'');
  }
  function log(){
    return head('Книга двора','Последние дела')+text('Двор хранится у создателя компании. Новая поездка с тем же хозяином вернёт постройки, животных, запасы и кассу. Стол и партия действуют до конца поездки. Серебро двора не списывается с героя.')+
      (doc.log.length?doc.log.map(q=>'<article><b>'+html(q.name)+'</b>　'+html(q.line)+'</article>').join(''):text('Первые 760 ✦ уже в кассе. Начните с крыльца или посадите бесплатные семена.'));
  }
  function draw(keep=false){
    if(!show()||!current())return;
    const content=el.querySelector('.yd-body'),old=keep&&content&&page!=='play'?content.scrollTop:0;
    const view=({build:house,farm,pets,table,play,store,log})[page];
    const goal=doc.game&&doc.game.phase!=='done'?'play':doc.table&&doc.table.reply==null?'table':'';
    const tabsHTML=tabs.map((t,i)=>btn('tab:'+t,titles[i]+(goal===t&&page!==t?'<i></i>':''),page===t?'picked':'')).join('');
    const names=state().peers.filter(o=>o.court).map(o=>html(o.heroName||o.name));
    const top='<header>'+btn('tab:log','<span>Двор · '+html(doc.host)+'</span><small>'+doc.cash+' ✦　·　Журнал ›</small>','yd-title')+
      btn('view',icon('look',20),'yd-view')+(state().mine?btn('invite',icon('people',18)+'<span>Позвать</span>','yd-invite'):'')+b('close','×','yd-close')+'</header>';
    const match=page==='play'&&doc.game?.phase==='play';
    el.classList.toggle('yd-match',match);
    const contents=inspect?head('Прервать встречу?')+text('Незавершённая партия или дело закончатся для всех.')+row(btn('stay','Остаться'),primary('leave','Завершить')):view();
    const status=message||(page==='play'?(doc.game?.phase==='play'?doc.game.last||'Вы в игре':doc.game?.phase==='lobby'?'Приглашение открыто':'Книга двора'):'')||((page!=='log'&&doc.log[0])?doc.log[0].name+' · '+doc.log[0].line:'');
    el.innerHTML=top+'<div class="yd-dock">'+
      '<div class="yd-tabs">'+tabsHTML+'</div><div class="yd-body">'+contents+'</div>'+
      '<div class="yd-foot">'+btn(page==='store'?'tab:'+back:'tab:store',page==='store'?'Назад':'Кладовая')+btn('tab:log',html(status||'Дела двора и касса'),'yd-info')+'</div></div>'+
      (names.length?'<div class="yd-near">Рядом · '+names.join(', ')+'</div>':'');
    el.querySelector('.yd-body').scrollTop=old;
    el.querySelector('.yd-view').setAttribute('aria-label','Осмотреть двор');
    el.querySelector('.yd-close').setAttribute('aria-label','Выйти во двор');
    el.querySelector('.yd-invite')?.setAttribute('aria-label','Позвать друзей');
    p.courtView=page==='pets'?'pet'+pet:page==='build'?(doc.project?.key||choice||'home'):page;
    lastMoment=now();measure();
  }
  function measure(){
    const rect=el.querySelector('.yd-dock')?.getBoundingClientRect();
    if(!rect)return;
    if(el.classList.contains('yd-wide')){p.courtArea=[innerWidth/2,innerHeight*.47,innerWidth,innerHeight*.79];return}
    const top=el.querySelector('header')?.getBoundingClientRect().bottom||62;
    const h=rect.left<18||rect.width>innerWidth*.61?rect.top:innerHeight;
    const w=h===innerHeight?rect.left:innerWidth;
    p.courtArea=[w*.5,(top+h)*.5,w,h-top-5];
  }
  function visit(game){
    const step=Math.min(2,game.step),[x,z,a]=spots[[0,6,2][step]];
    const side=game.ids[0]===me()?-.82:.82;
    p.yardCase=[x,z,a,step];
    place(x-side*Math.sin(a),z+side*Math.cos(a),a+Math.atan2(-side,1.43));
  }
  function goal(){
    const game=current()&&doc.game;
    if(game?.kind!=='silver'||game.phase!=='play'||!game.ids.includes(me()))return;
    return {page:'yd:open',action:'yd:open',label:'Серебро · '+(game.step+1)+'/4',
      title:game.step===3?'Судьба подноса':'Проверить улику',radius:21,at:[0,6,2,2][game.step]};
  }
  function position(){
    if(!current()||!show())return;
    const n=page==='pets'?3:page==='farm'||page==='store'?2:page==='table'||page==='play'?4:1;
    const key=n===3?'pet'+pet:n;
    if(spot===key)return;
    slot=[me(),...state().peers.map(o=>o.pid)].sort().indexOf(me());
    spot=key;p.court=n;
    const u=[-1.5,-.5,.5,1.5][slot%4],row=Math.floor(slot/4);
    const local=n===1?[-4+u,5.93-row,-1.55]:n===2?[7.61+row,2.68+.77*u,0]:n===3?KubachiFruit.attendant(pet,slot):[7.88+row,-1.8+.68*u,-1.6];
    const stay=page==='play'&&doc.game?.phase==='play'&&doc.game.kind==='silver';
    if(stay&&doc.game.ids.includes(me())){
      p.court=0;spot='hunt';
      const point=spots[[0,6,2][Math.min(2,doc.game.step)]];
      if(!p.yardCase&&Math.hypot(p.x-point[0],p.z-point[1])<22)visit(doc.game);
      trip.send();return;
    }
    p.yardCase=null;
    place(...KubachiPlot.world(...local));
    p.yardId=me();trip.send();
  }
  function apply(y){
    const prior=doc;
    if(prior&&prior.rev>y.rev)return;
    if(y!==doc)p.courtClock=clockOffset=y.now-Date.now();
    doc=y;
    if(active){
      p.shared=y;
      p.yardFarm={shared:true,grove:y.grove,orchard:y.orchard,secondBed:!!y.works.garden,sheep:!!y.pets[1],hen:!!y.pets[2],flooring:!!y.works.porch,upper:!!y.works.loft,well:!!y.works.well,balcony:!!y.works.terrace,cow:!!y.pets[0]};
    }
    if(y.rev!==prior?.rev){
      selected=-1;
      if(!show()&&prior&&y.game?.phase==='lobby'&&prior.game?.phase!=='lobby')toast('Общий двор · '+(y.game.kind==='silver'?'Пропавшее серебро':'Домино')+' · открой «Игры»');
      else if(!show()&&prior&&!prior.table&&y.table)toast('Накрыли стол · Мой дом → Общий двор');
    }
  }
  function hide(){
    el.classList.remove('yd-match','yd-wide');p.yardCase=null;p.court=0;p.courtArea=null;spot='';trip.send();
  }
  function clear(){
    if(show())close();
    active=false;p.shared=null;p.yardFarm=null;
  }
  async function read(cmd,arg){
    // A delayed reply from a previous trip must neither block a new room nor unlock its controls.
    const token=state()?.room;
    if(!token||busy?.token===token)return;
    const request={token};
    busy=request;nextRead=Date.now()+330;
    if(show())el.setAttribute('aria-busy','true');
    try{
      const y=await cloud.api('yard',{room:token,hostSeat:state()?.hostSeat,cmd,arg,rev:doc?.rev});
      if(busy!==request||state()?.room!==token)return;
      room=token;
      const before=doc;
      apply(y);
      message=y.error||(y.game?.errors>before?.game?.errors?'Тайник пуст. Сверьте знак!':'');
      if(cmd&&!message){
        ping();
        if(cmd==='build'||cmd==='work')choice='';
        if(cmd==='decide'&&y.game?.phase==='done')message='Серебро вернулось в село';
      }
      if(show()){
        if(!cmd&&document.activeElement?.matches('.yd-name input')){seen=-1;return}
        if(before?.game?.phase!==doc.game?.phase&&page==='play')spot='';
        position();draw(!cmd&&before?.game?.phase===doc.game?.phase);
      }
      return y;
    }catch(e){
      if(busy!==request||state()?.room!==token)return;
      nextRead=Date.now()+3200;
      message='Не удалось обновить. Проверь связь';
      if(show()&&!doc)el.innerHTML='<div class="yd-dock">'+text(message)+row(b('close','Выйти'),btn('open','Ещё раз'))+'</div>';
      else if(show())draw();
    }finally{
      if(busy===request){busy=null;el.removeAttribute('aria-busy')}
    }
  }
  // Only repeat an explicit rejection (no write). Never replay a lost
  // response. A water debit and the work it pays for share one revision.
  async function submit(cmd,arg){
    const token=state()?.room;
    if(!token)return;
    for(let i=0;i<32&&busy?.token===token;i++)await new Promise(resolve=>setTimeout(resolve,75));
    if(token!==state()?.room)return;
    let result=await read(cmd,arg);
    if(result?.conflict&&token===state()?.room)
      result=await read(cmd,arg);
    return result;
  }
  function closest(){
    if(!current())return -1;
    const [x,z]=KubachiPlot.local(p.x,p.z);
    let best=1.99,chosen=-1;
    KubachiFruit.animals.forEach(([u,v],i)=>{
      const d=Math.hypot(u-x,v-z);
      if(d<best&&doc.pets[i]){chosen=i;best=d}
    });
    return chosen;
  }
  async function open(which){
    if(!cloud.ready)return toast('Открой игру в Telegram, чтобы сохранить общий двор');
    if(blocked())return toast('Сначала выйди из машины и заверши активное дело');
    if(!state()){
      try{await trip.enter(null)}catch{return toast('Не удалось создать компанию. Попробуй ещё раз')}
      if(!state())return;
    }
    if(!current()){room=state().room;doc=null}
    panel('yard','<div class="yd-dock">'+head('Открываем двор…')+b('close','В село')+'</div>');
    el.dataset.mode='court';active=true;inspect=false;choice=message='';spot='';
    if(which!=null)pet=which;
    page=which!=null?'pets':doc?.game&&doc.game.phase!=='done'?'play':'build';
    if(current()){apply(doc);position();draw()}
    await read();
    if(!show()||!current())return;
    if(which!=null)page='pets';
    else if(doc.game&&doc.game.phase!=='done')page='play';
    else if(doc.table&&doc.table.reply==null)page='table';
    position();draw();
  }
  function act(id){
    const [,cmd,key]=id.split(':'),i=Number(key);
    if(cmd==='open')return open();
    if(cmd==='visitPet'&&i>=0&&i<3&&closest()===i)return open(i);
    if(cmd==='enter'&&current()&&show())return enter();
    if(!current()||!show()||busy)return;
    message='';inspect=false;
    const game=doc.game;
    if(cmd==='tab'){if(!tabs.includes(key)&&!['store','log'].includes(key))return;if(key==='store')back=page;page=key;choice='';selected=-1;position()}
    else if(cmd==='view'){el.classList.toggle('yd-wide');measure();return}
    else if(cmd==='invite')return invite();
    else if(cmd==='choose')choice=key;
    else if(cmd==='shade')blue=!!i;
    else if(cmd==='animal'){pet=i;position()}
    else if(cmd==='leaveAsk')inspect=true;
    else if(cmd==='stay')inspect=false;
    else if(cmd==='visit'){
      if(game?.kind!=='silver'||game.step>=3)return;
      visit(game);
      message='Передай улику или дождись друга';
    }
    else if(cmd==='bone'){
      const piece=game.hand[i],a=game.board[0]?.[0],c=game.board.at(-1)?.[1];
      if(a!=null&&piece.includes(a)&&piece.includes(c))selected=i;
      else return read('tile',{i,right:a!=null&&!piece.includes(a)});
    }else if(cmd==='left'||cmd==='right')return read('tile',{i,right:cmd==='right'});
    else if(['milk','drink','feed','stroke','collect'].includes(cmd)&&page==='pets'&&pet===i)
      return submit(cmd,{i,level:doc.pets[i]?.milk||0});
    else if(cmd==='pet')return read(cmd,{i,name:el.querySelector('input').value});
    else if(cmd==='start')return read(cmd,{kind:key});
    else if(cmd==='build')return read(cmd,{key,blue});
    else if(cmd==='red')return read('plant',{i,red:true});
    else return read(cmd,{i});
    draw();
  }
  function inside(){
    if(!state())return;
    if(room!==state().room){doc=null;room=state().room;p.shared=null;nextRead=0}
    active=true;
    if(doc)apply(doc);
    else if(Date.now()>nextRead)read();
  }
  function tick(){
    const r=state();
    if(!r||room&&r.room!==room){
      if(room){doc=null;room=null;clear()}
      return;
    }
    if(p.inside===21&&(!p.shared||!active))inside();
    if(busy?.token!==r.room&&Date.now()>nextRead&&r.yardRev>(doc?.rev||0))read();
    if(!show()||!current())return;
    if(!doc.game||doc.game.kind!=='silver'||doc.game.phase!=='play'||page!=='play'){
      if(!p.court)position();
    }
    if(now()-lastMoment>200){
      lastMoment=now();measure();
      if(document.activeElement?.matches('.yd-name input'))return;
      const names=r.peers.filter(o=>o.court).map(o=>o.pid).join('.');
      if(seen!==names){seen=names;draw(true);return}
      for(const tag of el.querySelectorAll('[data-wait]')){
        const n=time(Number(tag.dataset.wait));
        if(!n){draw(true);break}
        if(!tag.classList.contains('yd-pulse'))tag.textContent=n+' с';
      }
    }
  }
  function migrate(){
    busy=null;room=null;doc=null;nextRead=0;
    if(show())close();
    clear();
  }
  return {entry,act,tick,hide,clear,migrate,open,goal,inside,closest,fill:start=>submit('fill',{start}),fruit:arg=>arg.op==='water'?submit('fruit',arg):read('fruit',arg),orchard:(i,on)=>read('orchard',{i,on}),roomSwitch:(i,key,on)=>submit('roomSwitch',{i,key,on}),furnish:(i,value)=>read('furnish',{i,value})};
};