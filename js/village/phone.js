window.KubachiPhone=function(ui){
  const {p,h,data,trip,cloud,news,canvas,cam,html,el,save,toast,close,panel,b,list,row,para,cars,price,carImage,names,spots}=ui;
  const apps={
    phFeed:['Сельский чат','M3 3h18v15H9l-6 4V3zm4 5h10M7 13h7'],
    phMessages:['Сообщения','M3 15a9 8 0 1 1 6 4l-6 2 1-5zM8 11h.2M12 11h.2M16 11h.2'],
    phCamera:['Камера','M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0'],
    phAuto:['Авто','M3 11l2-6h14l2 6M3 11h18v7H3zM6 14h2m8 0h2M5 18v2m14-2v2'],
    phCab:['Такси','M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12zm3-12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
    phBank:['Банк','M3 6h16v14H3zM3 6l14-4v4M21 11h-7v5h7z'],
    deal:['Есть дело','M4 3h4l2 5-2 2c1 3 3 5 6 6l2-2 5 2v4C12 23 1 12 4 3zm10 0a7 7 0 0 1 7 7m-7-3a3 3 0 0 1 3 3'],
    phRank:['Репутация','M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'],
    friends:['Друзья','M2 20v-2a6 5 0 0 1 12 0v2M12 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0m4-4a4 4 0 0 1 0 8m1 2q5 1 5 7']
  };
  const storage='kubachi.photos.'+(cloud.profile||'local');
  let album=[];
  try{album=JSON.parse(localStorage.getItem(storage)||'[]').filter(u=>/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(u)).slice(0,6)}catch{}
  const label=x=>'<small class="ph-label">'+x+'</small>';
  const time=n=>[Math.floor(n)%24,Math.floor(n*60)%60].map(v=>String(v).padStart(2,'0')).join(':');
  const icon=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  let screen='',pendingShot=false,flip=false,transfer=false,epoch=0,unread=0,chat=[],room='',seen={},outbox=[],danced=0;
  const page=(name,title,body,back='phone',header='')=>{
    const pos=++epoch;screen=name;
    document.getElementById('notify').hidden=true;
    panel('phone','<section class="ph-shell '+(title?'':'ph-start')+'"><div class="ph-head">'+
      (title?b(back,'‹','ph-icon')+'<strong>'+title+'</strong>':header)+b('close','×','ph-icon')+'</div><div class="ph-body">'+body+'</div></section>');
    el.dataset.mode='phone';
    el.querySelector('.ph-head button:last-child').ariaLabel='Закрыть телефон';
    if(title)el.querySelector('.ph-head button').ariaLabel='Назад';
    return pos;
  };
  function home(){
    const first=news.book.posts[0],count=news.unseen();
    const badge=n=>n?'<em class="ph-count">'+(n>99?'99+':n)+'</em>':'';
    const tile=(id,n=0)=>b(id,'<i>'+icon(apps[id][1])+badge(n)+'</i><span>'+apps[id][0]+'</span>');
    const thread=(id,n,hint='')=>b(id,icon(apps[id][1])+'<span>'+apps[id][0]+
      (hint?'<small>'+html(hint)+'</small>':'')+'</span>'+badge(n)+'<i aria-hidden="true">›</i>');
    const balance=b('phBank','<span>'+Number(data.silver).toLocaleString('ru-RU')+'</span> ✦','ph-balance');
    const clock='<span class="ph-clock">'+(ui.timeText?.()||time(h.hour))+' · День '+h.day+
      (ui.weather?'<small data-weather>'+html(ui.weather.label(true))+'</small>':'')+'</span>';
    page('phone','','<div class="ph-desk">'+(ui.liveButton?.()||'')+
      '<div class="ph-fast">'+tile('friends')+(ui.dealInvite?.()?tile('deal',1):tile('phBank'))+(ui.clanButton?.()||'')+'</div>'+
      '<div class="ph-threads">'+thread('phMessages',unread)+thread('phFeed',count,first?news.describe(first).line:'Новости и слухи')+'</div>'+
      '<div class="ph-tools">'+['phCamera','phAuto','phCab','phRank'].map(id=>tile(id)).join('')+'</div></div>','phone',clock+balance);
    el.querySelector('.ph-balance').ariaLabel='Банк · '+data.silver+' серебра';
  }
  const leadLink=i=>{
    if(i==null||news.book.finished?.[i]||news.book.lead&&news.book.lead.i!==i)return '';
    return b('phLead'+i,(news.book.lead?'Продолжить':'Проверить слух')+' · '+news.leads[i][0]+'　›','ph-lead');
  };
  function board(){
    const {finished={},lead}=news.book;
    const links=lead?leadLink(lead.i):news.options().map(leadLink).join('');
    const archive=Object.keys(finished).length?b('phArchive','Чем всё кончилось · '+Object.keys(finished).length+' / 6'):'';
    return '<article>'+label('Во дворах')+b('lifeBook','По соседству　›','ph-lead')+'</article>'+(links||archive?'<article>'+label('По следам слухов')+links+archive+'</article>':'');
  }
  function archive(){
    const list=Object.entries(news.book.finished||{}).sort(([,a],[,b])=>b.day-a.day||(b.order||0)-(a.order||0)).map(([i,o])=>{
      const s=news.leads[i],a=s[5+o.branch];
      return '<article>'+label('День '+o.day+' · '+names[a[1]])+'<h3>'+s[0]+'</h3>'+para(a[5])+'<div class="ph-award"><b>+'+o.sum+' ✦</b><span>'+news.ranks[a[2]]+' +2</span><span>'+ui.residents[a[3]].name+' +1</span></div>'+'</article>';
    });
    page('phArchive','Развязки',list.join(''),'phFeed');
  }
  function leadPage(i){
    const current=news.book.lead;
    if(current)i=current.i;
    else if(!news.options().includes(i))return feed();
    const s=news.leads[i],g=news.hint(i),near=ui.near(g)&&!!current;
    const pay=a=>a[4]+news.bonus(a)+' ✦';
    const start='<article>'+label((g.option?'Развязка　/　2':'Встреча　/　1')+' из 2')+'<h3>'+g.title+'</h3>'+para(s[3])+'</article>';
    const detail=near?(g.option?para('Место встречи · '+names[g.at])+b('phResolve',g.option[0]+' · '+pay(g.option),'main'):
      para(s[4])+list(...s.slice(5).map((a,n)=>b('phBranch'+n,a[0]+'<small>'+names[a[1]]+' · '+news.ranks[a[2]]+' +2 · '+pay(a)+'</small>')))):
      label('Встреча на улице')+'<h3>'+names[g.at]+' · '+Math.ceil(ui.distance(g.at))+' м</h3>'+
      (g.option?para('Решение · '+g.option[0])+para('Награда · '+pay(g.option)+'　/　'+news.ranks[g.option[2]]+' +2'):
        para('На месте тебя ждёт '+ui.residents[s[2]].name+'. Два варианта развязки.'))+
      b('phRoute'+i,current?'К маршруту':'Проверить слух','main');
    page('phLead','По следам слухов',start+'<article>'+detail+'</article>'+(current?.tracking?b('phPause','Вернуть прежний маршрут'):'')+b('phFeed','Сельский чат'),'phFeed');
  }
  function route(i){
    if(ui.blocked())return toast('Выйди на улицу и заверши текущее дело');
    ui.pauseLanes?.();news.follow(i);const g=news.goal();
    if(!g)return;
    ui.locate();
    if(ui.near(g))return leadPage(i);
    close();toast(g.title+' · '+names[g.at]);
  }
  function feed(){
    const items=news.book.posts.map(o=>{
      const {title,k,words,source,line}=news.describe(o);
      return '<article>'+label('День '+o.day+' · '+time(o.hour)+'　/　'+source)+'<h3>'+title+'</h3>'+
        words.slice(0,k+1).map((s,i)=>'<p><b>'+news.reporters[(o.seq+i)%4]+'</b>　'+s+'</p>').join('')+
        (o.answer!=null?'<p class="ph-mine">Ты　'+words[3+o.answer]+'</p>'+para(line):
        list(b('phHonest'+o.seq,words[3]),b('phJoke'+o.seq,words[4])))+(news.book.posts.find(x=>x.kind===o.kind)===o?leadLink(news.leadFor(o)):'')+'</article>';
    }).join('');
    news.read();
    const d=news.book.deal;
    page('phFeed','Сельский чат',(d?'<article>'+label('Обсуждают на лавочке · День '+d.day)+'<h3>'+html(d.title)+'</h3>'+news.gossip(d).map((text,i)=>para('<b>'+(i?'Зайнаб':'Патимат')+'</b>　'+html(text))).join('')+(d.answer?para('<b>Ты</b>　'+html(d.answer))+para(d.answer==='За чаем расскажу'?'Зайнаб　Договорились. Завтра к чаю ждём!':'Патимат　Вай, ещё половину тебе не рассказали!'):row(b('phDealTea','За чаем расскажу'),b('phDealSmile','Всё-то вы знаете!')))+b('deal:log','Мои истории ›','ph-lead')+'</article>':'')+b('lifeBook','По соседству　›','ph-lead')+(items||(!d?'<article><h3>У лавочки</h3>'+para('Патимат　Вай, Зайнаб! Где все?')+para('Зайнаб　На базаре танцуют. Сходи в круг, к вечеру уже весь двор будет обсуждать.')+b('travel16','На свадьбу','main')+'</article>':''))+
      (news.book.finished?b('phArchive','Чем всё кончилось'):'')+row(b('benchAt0','К лавочке'),b('phRank','Репутация')));
  }
  async function cup(){
    const room=trip.state?.room;
    if(!room)return page('phCup','Кубок недели',para('Собери компанию, чтобы сравнить результаты. Победы остаются с тобой до понедельника, даже если поменять компанию.')+b('friends','Собрать друзей','main'));
    const pos=page('phCup','Кубок недели',para('Сверяем победы…'));
    try{
      const {scores,until}=await cloud.api('tripCup',{room});
      if(epoch!==pos||ui.opened!=='phone')return;
      if(!scores.length||room!==trip.state?.room)return home();
      const d=new Date(until+10800000),date=[d.getUTCDate(),d.getUTCMonth()+1].map(v=>String(v).padStart(2,'0')).join('.');
      const all=scores.map((q,i)=>{
        const me=q.pid===trip.state.me,place=1+scores.findIndex(u=>u.points===q.points);
        const details=Object.keys(q.results).map(k=>'<div><span>'+(globalThis.KubachiDealRules?.item(k.replace(/^village_/,''))?.title||ui.mode(k))+'</span><b>'+Math.min(3,q.results[k])+' / 3</b></div>').join('');
        return '<article class="cup-entry">'+label((place===1&&q.points?'★ ':'')+place+' место'+(me?' · ты':''))+
          '<h3>'+html(q.nick)+'<b>'+q.points+' очк.</b></h3>'+(details?'<div class="vs-grid">'+details+'</div>':'')+'</article>';
      }).join('');
      page('phCup','Кубок недели',label('Твоя компания · до '+date+'　00:00 мск')+
        para('В каждом режиме первые три победы за неделю дают по очку. В «Есть дело» нужна команда от двух человек. В футболе очко получает победивший двор. Тренировки и выход соперника не засчитываются.')+
        all+row(b('company1','К играм','main'),b('phCup','Обновить'))+para('Считаются твои победы во всех компаниях. Таблицу видят только участники этой поездки.'));
    }catch{if(epoch===pos&&ui.opened==='phone')page('phCup','Кубок недели',para('Не удалось получить результаты.')+b('phCup','Повторить'))}
  }
  function rank(){
    page('phRank','Репутация',b('phCup','★　Кубок недели　›','ph-lead')+para('Соседи запоминают поступки. Спокойный ответ в чате ценят старшие, за остроумный тебя полюбит молодёжь. В историях «По следам слухов» каждый положительный балл у нужной группы добавляет 5 ✦ к награде, максимум 50 ✦.')+
      news.ranks.map((s,i)=>{
        const v=news.book.score[i];
        return '<article><strong>'+s+'　'+(v>0?'+':'')+v+'</strong><div class="ph-scale"><i style="width:'+Math.min(50,Math.abs(v)*4)+'%;'+(v<0?'right:50%;background:#f0956a':'left:50%')+'"></i></div>'+
          label(['Подвози соседей','Танцуй и играй с друзьями','Езди без происшествий','Выигрывай заезды','Наноси гравировку','О тебе говорят на лавочках'][i])+'</article>';
      }).join('')+b('phFeed','Ответить в чате'));
  }
  // Threads use room seat IDs. A late joiner never expands a private selection.
  const contacts=new Map(),drafts=new Map(),unseen=new Map();
  let selected='',snapshot,roster='',lastId=0;
  const nick=pid=>contacts.get(pid)||'Друг';
  const threadKey=ids=>[...new Set(ids)].sort().join('.');
  const selectedIds=()=>selected?selected.split('.'):[];
  const namesOf=ids=>ids.map(nick).join(', ');
  const link=id=>trip.linkState?.(id)??'ok';
  const live=()=>trip.state?.peers.filter(v=>link(v.pid)!=='lost')||[];
  const destinations=()=>selected?selectedIds():live().map(v=>v.pid);
  const chatOpen=()=>ui.opened==='chat'&&el.querySelector('#ph-thread');
  const groupName=key=>key?namesOf(key.split('.')):'Вся компания';
  function messages(){
    page('phMessages','Чаты',
      (trip.state?b('openChat','Чат с друзьями'+(unread?' · '+unread:''),'main'):
        (ui.liveChat?.()||para('Для знакомства открой «Живые Кубачи».'))+b('friends','К друзьям'))+
      '<article>'+label('Жители села')+list(...ui.residents.map((r,i)=>b('phTalk'+i,r.name+'<small>'+html(r.p.log[0]||'Написать')+'</small>')))+'</article>');
  }
  function pick(key){
    selected=key;
    const box=el.querySelector('#ph-compose input');
    box.value=drafts.get(key)||'';
    refresh(true);
  }
  function refresh(scroll=false){
    const body=chatOpen();
    if(!body)return;
    if(unseen.has(selected)){unread-=unseen.get(selected);unseen.delete(selected)}
    const users=live(),ids=selectedIds(),missing=ids.some(id=>!users.some(v=>v.pid===id));
    const target=el.querySelector('#ph-target'),box=el.querySelector('#ph-compose');
    // Keep a selected offline recipient visible. A reconnect must never
    // silently broaden a private thread to the entire room.
    const chip=(key,name,active,away=false)=>'<button type="button" data-peer="'+key+'" aria-pressed="'+active+'" class="'+(away?'ph-away':'')+'"><span>'+(active?'✓ ':'')+html(name)+'</span></button>';
    const list=[...new Set([...trip.state.peers.map(v=>v.pid),...ids])];
    const chips=chip('','Все',!selected)+list.map(id=>chip(id,nick(id),ids.includes(id),!users.some(u=>u.pid===id))).join('');
    if(target.dataset.render!==chips){
      target.dataset.render=chips;
      target.innerHTML=chips;
      const focus=target.querySelector('[aria-pressed=true]');
      if(focus){
        const edge=focus.offsetLeft+focus.offsetWidth-target.offsetLeft+12;
        target.scrollLeft=Math.max(0,edge-target.clientWidth);
      }
    }
    el.querySelector('#ph-new').innerHTML=[...unseen].map(([key,n])=>
      '<button type="button" data-thread="'+key+'">'+html(groupName(key))+' · +'+n+'</button>').join('');
    const scope=el.querySelector('#ph-scope'),state=link();
    scope.textContent=state==='lost'?'Восстанавливаем связь · можно писать':
      missing?'Ждём связи · '+namesOf(ids.filter(id=>!users.some(u=>u.pid===id))):
      !users.length?list.length?'Ждём связи с друзьями':'Ждём друзей в игре':
      (!selected?'Все в сети · '+users.length:ids.length===1?'Лично · '+groupName(selected):'Только · '+groupName(selected))+
      (state==='slow'?' · есть задержка':'');
    const submit=box.querySelector('button');
    submit.disabled=missing||!users.length;
    submit.ariaLabel='Отправить · '+groupName(selected);
    const nearBottom=body.scrollHeight-body.scrollTop-body.clientHeight<38;
    const log=chat.filter(o=>o.key===selected);
    body.innerHTML=log.map(o=>'<p class="'+(o.own?'ph-mine':'')+'"><b>'+html(o.by)+'</b><span>'+html(o.text)+'</span>'+
      (o.own?'<small>'+(o.failed?'Не все в сети':o.sent?'Отправлено':'Отправляем…')+'</small>':'')+'</p>').join('')||
      '<div class="ph-empty">'+icon(apps.phMessages[1])+'<strong>'+html(groupName(selected))+'</strong>'+
      (selected?'Сообщения увидят только выбранные друзья.':'Выбери одно или несколько имён для отдельного разговора.')+'</div>';
    if(scroll||nearBottom)body.scrollTop=body.scrollHeight;
  }
  function openChat(recipient,starter){
    if(!trip.state)return messages();
    collect();
    if(recipient&&!contacts.has(recipient))return toast('Этот игрок вышел из компании');
    if(starter&&!drafts.get(recipient))drafts.set(recipient,starter);
    document.getElementById('notify').hidden=true;
    ui.panel('chat','<section class="ph-shell ph-live"><div class="ph-head"><strong>Чат с друзьями</strong>'+
      '<button type="button" class="ph-icon" aria-label="Закрыть чат" data-go="close">×</button></div>'+
      '<div id="ph-target" aria-label="Получатели"></div><small id="ph-scope" role="status"></small><div id="ph-new"></div>'+
      '<div id="ph-thread" role="log" aria-live="polite"></div>'+
      '<form id="ph-compose"><input maxlength="100" autocomplete="off" enterkeyhint="send" placeholder="Сообщение" aria-label="Текст сообщения">'+
      '<button type="submit" class="main">'+icon('M12 20V4M5 11l7-7 7 7')+'</button></form></section>');
    el.dataset.mode='chat';
    const form=el.querySelector('#ph-compose'),box=form.querySelector('input');
    box.oninput=()=>drafts.set(selected,box.value);
    el.querySelector('#ph-target').onclick=e=>{
      const seat=e.target.closest('[data-peer]')?.dataset.peer;
      if(seat===undefined)return;
      const ids=new Set(selectedIds());
      if(ids.has(seat))ids.delete(seat);else ids.add(seat);
      pick(seat?threadKey(ids):'');
    };
    el.querySelector('#ph-new').onclick=e=>{
      const key=e.target.closest('[data-thread]')?.dataset.thread;
      if(key!==undefined)pick(key);
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const text=box.value.replace(/[\p{Cc}\p{Cf}<>]/gu,' ').trim(),to=destinations();
      if(!text||!trip.state||room!==trip.state.room||!to.length||to.some(id=>!live().some(v=>v.pid===id)))return refresh();
      if(outbox.length>=12&&chat.some(o=>o.own&&o.id===outbox[0].id&&!o.sent&&!o.failed))return toast('Подожди, отправляем предыдущие сообщения');
      const id=lastId=Math.max(Date.now(),lastId+1);
      const queued=[...outbox,{id,text,to,group:!selected}].slice(-12);
      if(trip.send({say:queued})===false)return toast('Нет связи. Сообщение осталось в черновике.');
      outbox=queued;
      chat.push({id,by:'Ты',text,own:true,key:selected});
      box.value='';drafts.delete(selected);refresh(true);
    };
    pick(recipient??unseen.keys().next().value??selected);
    fitKeyboard();box.focus({preventScroll:true});
  }
  function collect(){
    const r=trip.state;
    if(room!==(r?.room||'')){
      if(chatOpen())close();
      chat=[];seen={};outbox=[];unread=0;contacts.clear();drafts.clear();unseen.clear();
      selected=roster='';room=r?.room||'';
    }
    if(!r)return;
    const key=link()+'.'+live().map(v=>v.pid).join('.');
    let dirty=key!==roster;
    roster=key;
    if(r!==snapshot){
      snapshot=r;
      for(const u of r.peers){
        const same=r.peers.some(v=>v.pid!==u.pid&&v.name===u.name);
        const name=u.name+(same?' · '+(u.heroName||'игрок')+' '+u.pid.slice(0,3):'');
        if(contacts.get(u.pid)!==name){dirty=true;contacts.set(u.pid,name)}
      }
      for(const ack of r.ack||[]){
        const o=chat.find(o=>o.own&&o.id===ack.id);
        if(o&&!o.sent&&!o.failed){o.sent=ack.ok;o.failed=!ack.ok;dirty=true}
      }
      for(const q of r.peers){
        if(!q.bubble||seen[q.pid]?.at===q.bubble.at)continue;
        const prev=seen[q.pid]?.ids||[];
        const recent=q.bubble.recent||[{id:q.bubble.at,text:q.bubble.text}];
        seen[q.pid]={at:q.bubble.at,ids:recent.map(m=>m.id)};
        for(const m of recent){
          if(prev.includes(m.id)||m.to&&!m.to.includes(r.me))continue;
          const key=m.to&&!m.group?threadKey([q.pid,...m.to.filter(pid=>pid!==r.me)]):'';
          chat.push({key,by:nick(q.pid),text:m.text});dirty=true;
          if(chatOpen()&&key===selected)continue;
          unread++;unseen.set(key,(unseen.get(key)||0)+1);
          if(!p.duelling&&!ui.opened)toast(nick(q.pid)+(key?' · личный чат':'')+' · '+m.text,3000);
        }
      }
      if(chat.length>100)chat=chat.slice(-100);
    }
    if(dirty)refresh();
  }
  function talk(i){
    const r=ui.residents[i],latest=news.book.posts[0],text=latest?news.describe(latest).line:'Заглядывай, чай на столе.';
    const response=h.notes?.[i];
    page('talk',r.name,'<article>'+para('Салам! '+text)+(response?'<p class="ph-mine">'+['Как дела?','Жду в гости','Где тебя найти?'][response.n]+'</p>'+para(response.text):'')+'</article>'+
      list(b('phAsk'+i,'Как дела?'),b('invite'+i,'Позвать к себе'),b('town-person'+i,'Зайти в гости или поговорить'),b('phFeed','Что говорят в селе?')),'phMessages');
  }
  async function bank(){
    const amount=n=>Number(n).toLocaleString('ru-RU');
    const head=()=>'<div class="ph-funds">'+label('Основной счёт')+'<strong data-silver>'+amount(data.silver)+' ✦</strong></div>';
    const pos=page('phBank','Банк',head()+para(cloud.ready?'Загружаем кошелёк и переводы…':'Переводы доступны в Telegram.'));
    if(!cloud.ready)return;
    try{
      const {history,rpBalance,taxiTrips,taxiTotal,taxiAvailable}=await cloud.api('bank');
      if(screen!=='phBank'||ui.opened!=='phone'||epoch!==pos)return;
      const peers=trip.state?.peers||[];
      const wallet=list(b('nb:wallet','Кошелёк RP<span>'+(rpBalance==null?'':amount(rpBalance)+' ◈')+'　›</span>'));
      const taxi=taxiTrips?para('Такси · поездок '+taxiTrips+' · заработано '+amount(taxiTotal)):'';
      const previous=taxiAvailable>0?para('Оплата прошлых поездок осталась в RP. Её можно перевести на основной счёт.')+
        list(b('phTaxiBank'+taxiAvailable,'Перевести '+amount(taxiAvailable)+' ◈ → '+amount(taxiAvailable)+' ✦','main',!!transfer)):'';
      const entry=o=>'<div class="ph-payment"><span>'+html(o.nick)+
        (o.claimed?'':o.sent?'<small>В пути</small>':b('phCollect'+o.ref,'Забрать','main'))+
        '</span><strong>'+(o.sent?'−':'+')+amount(o.amount)+' ✦</strong></div>';
      page('phBank','Банк',head()+wallet+taxi+previous+
        '<section class="ph-ledger">'+label('История операций')+
        (history.length?history.map(entry).join(''):para('Здесь будут выплаты за такси и переводы.'))+'</section>'+
        label('Перевести серебро другу')+
        (peers.length?list(...peers.map(o=>b('phGive'+o.pid,html(o.name)+'　›'))):list(b('friends','Позвать друга в компанию')))+
        list(b('phBank','Обновить')));
    }catch{if(epoch===pos&&ui.opened==='phone')page('phBank','Банк',head()+list(b('phBank','Повторить')))}
  }
  async function taxiBank(amount){
    if(transfer||screen!=='phBank'||!Number.isSafeInteger(amount)||amount<=0)return;
    const pos=epoch;
    transfer=true;
    let message;
    try{
      const opId=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
      const result=await cloud.taxi('taxiCollect',{amount,opId},data);
      message='Такси · в банк зачислено '+result.delta+' ✦';
    }catch(e){
      message=e.message==='wait'?'Дождись сохранения и повтори':'Проверь баланс и историю операций';
    }finally{
      transfer=false;
      if(epoch===pos&&ui.opened==='phone'){await bank();toast(message)}
    }
  }
  async function pay(op,args){
    if(transfer)return;
    transfer=true;
    try{
      save();await cloud.transfer(op,args,data);
      transfer=op==='give'?'Отправлено · друг заберёт серебро в телефоне':'Серебро получено';
    }catch(e){transfer=e.message==='wait'?'Дождись сохранения и повтори':'Проверь баланс и историю переводов'}
    finally{const msg=transfer;transfer=false;if(ui.opened==='phone'&&screen==='phBank')await bank();toast(msg)}
  }
  function camera(){
    page('phCamera','Камера','<div class="ph-finder"><i></i><i></i><i></i><i></i></div><div class="ph-shoot">'+b('phSelf','Селфи')+b('phSnap','').replace('<button','<button aria-label="Снять кадр"')+'<span>'+(album.length?album.length+' / 6':'')+'</span></div>'+
      '<div class="ph-album">'+album.map((u,i)=>b('phPhoto'+i,'<img src="'+u+'" alt="Фото '+(i+1)+'">')).join('')+'</div>');
  }
  function capture(){
    if(!pendingShot)return;
    pendingShot=false;
    try{
      const c=document.createElement('canvas'),k=Math.min(1,980/Math.max(canvas.width,canvas.height));
      c.width=Math.round(canvas.width*k);c.height=Math.round(canvas.height*k);
      c.getContext('2d').drawImage(canvas,0,0,c.width,c.height);
      album=[c.toDataURL('image/jpeg',.84),...album].slice(0,6);
      try{localStorage.setItem(storage,JSON.stringify(album))}catch{toast('Не хватает места. Снимок доступен до выхода.')}
      if(ui.opened==='phone')photo(0);
    }finally{if(flip)cam.yaw-=Math.PI;flip=false}
  }
  function photo(n){
    if(!album[n])return camera();
    page('photo','Кубачи','<img class="ph-print" src="'+album[n]+'" alt="Кадр из игры">'+row(b('phCamera','В альбом'),b('phSnap','Ещё кадр','main')),'phCamera');
  }
  const responses=['Пока считал абрикосы, половина семьи «по одному» попробовала.','Мяч на крыше. Жду, пока ветер сменится.','Сегодня на башню за тишиной поднялся. Там уже экскурсия.','В школе звонок сломался. Зайнаб и без него всех построила.','В отеле тихо. Один гость спрашивает, во сколько у нас включают туман.','Нашла старый эскиз. Загляни на комбинат!','Беру хлеб. Уже четвёртый сосед просит прихватить и ему.','Ты на лавочку приходи. В телефоне всего не расскажешь.','Машину помыл. Теперь точно дождь будет.'];
  function act(id){
    const n=Number(id.match(/\d+$/)?.[0]);
    if(id==='phone')return home();
    if(id==='phFeed')return feed();
    if(id.startsWith('phLead'))return leadPage(n);
    if(id.startsWith('phRoute'))return route(n);
    if(id==='phPause'){news.pause();save();close();return}
    if(id==='phArchive')return archive();
    if(id.startsWith('phBranch')){
      if(ui.blocked()||!news.choose(n,ui.near))return leadPage(n);
      return route(news.book.lead.i);
    }
    if(id==='phResolve'){
      if(ui.blocked())return toast('Выйди на улицу и заверши текущее дело');
      const sum=news.settle(ui.near);
      if(!sum)return leadPage();
      data.silver+=sum;news.note('care');save();return archive();
    }
    if(id==='phCup')return cup();
    if(id==='phRank')return rank();
    if(id==='phMessages')return messages();
    if(id==='phCamera')return camera();
    if(id==='phSnap'||id==='phSelf'){
      if(id==='phSelf'&&(p.inside||cam.survey||cam.bench||cam.driver||p.ride))return toast('Для селфи выйди на улицу и включи вид от третьего лица');
      if(!pendingShot){flip=id==='phSelf';if(flip)cam.yaw+=Math.PI;pendingShot=true}
      return;
    }
    if(id.startsWith('phPhoto'))return photo(n);
    if(id.startsWith('phTalk'))return talk(n);
    if(id.startsWith('phAsk')){
      const r=ui.residents[n],notes=h.notes||={};
      if(notes[n]?.day!==h.day)ui.friend(n,1,'Переписывались в телефоне.');
      const text=notes[n]?.text===responses[n]?'В сельском чате уже всё написали. '+(news.book.posts.length?news.describe(news.book.posts[0]).line:'Приходи на чай!'):responses[n];
      notes[n]={n:0,text,day:h.day};save();return talk(n);
    }
    if(id==='phDealTea'||id==='phDealSmile'){
      const d=news.book.deal;
      if(d&&!d.answer){
        d.answer=id==='phDealTea'?'За чаем расскажу':'Всё-то вы знаете!';
        save();
      }
      return feed();
    }
    if(/^ph(Honest|Joke)/.test(id)){
      const joke=id.startsWith('phJoke');
      news.answer(n,+joke);feed();toast(joke?'Молодёжь +1 · известность +1':'Старшие +1 · Патимат запомнит ответ');return;
    }
    if(id==='phBank')return bank();
    if(id.startsWith('phTaxiBank'))return taxiBank(Number(id.slice('phTaxiBank'.length)));
    if(id.startsWith('phGive')){
      const pid=id.slice(6),peer=trip.state?.peers.find(o=>o.pid===pid);
      if(!peer)return bank();
      return page('phBank','Перевод',para('Получатель · '+html(peer.name))+para('Доступно '+data.silver+' ✦')+
        list(...[25,100,500].map(v=>b('phConfirm'+pid+'~'+v,v+' ✦','',v>data.silver))),'phBank');
    }
    if(id.startsWith('phConfirm')){
      const [pid,amount]=id.slice(9).split('~'),peer=trip.state?.peers.find(o=>o.pid===pid);
      if(!peer)return bank();
      return page('phBank','Подтверди перевод',para(html(peer.name)+' получит '+amount+' ✦. Отменить перевод нельзя.')+row(b('phBank','Отмена'),b('phSend'+pid+'~'+amount,'Отправить','main')),'phBank');
    }
    if(id.startsWith('phSend')){
      const [peer,amount]=id.slice(6).split('~');
      if(trip.state)return pay('give',{room:trip.state.room,peer,amount:Number(amount)});
    }
    if(id.startsWith('phCollect'))return pay('collect',{ref:id.slice(9)});
    if(id==='phAuto')return page(id,'Кубачи Авто',label('Автосалон　/　'+data.silver+' ✦')+
      b('um:home','Авторынок · с пробегом')+b('nb:market','Авторынок RP')+'<div class="ph-cars">'+cars.map((name,i)=>b(h.own.includes(i)?'garage':'select'+i,carImage(i)+name+'<small>'+(h.own.includes(i)?'В гараже':price[i]+' ✦')+'</small>')).join('')+'</div>');
    if(id==='phJobs')return page(id,'Работа',(cloud.ready?b('nb:rp:choose','Кубачи RP · Выбрать профессию'):'')+board()+label('Сегодня в селе')+list(...ui.jobs.map((j,i)=>b('jobInfo'+i,j.name+'<b>от '+j.reward+' ✦</b>')),b('jobs','Все поручения'),b('business','Своё дело'),b('phCab','Такси')));
    if(id==='phCab')return page(id,'Такси',(cloud.ready?label('Живые Кубачи')+list(b('nb:rp:cabs','Вызвать такси · 300 ◈'),b('nb:rp:choose','Выбрать профессию')):'')+label('За рулём')+list(b('jobInfo2','Развезти команду · от 230 ✦'),b('jobInfo3','Заказ из школы · от 940 ✦'))+
      '<article><h3>Куда едем?</h3>'+para('Быстрая поездка · 15 ✦')+list(...[0,1,2,3,4,5,6].map(i=>b('phRide'+i,names[i], '',ui.distance(i)<8)))+'</article>');
    if(id.startsWith('phRide')&&n>=0&&n<=6){
      if(ui.blocked())return toast('Заверши поездку и выйди на улицу');
      return ui.buy(15,()=>{ui.travel(n);toast('Приехали · '+names[n]+'　−15 ✦')});
    }
  }
  function tick(dt){
    if(!ui.opened&&!p.duelling&&p.action==='dance'){
      if((danced+=dt)>6)news.note('dance');
    }else danced=0;
    collect();
    const btn=document.querySelector('#look [data-go=phone]')||document.getElementById('tamga');
    if(btn)btn.classList.toggle('ph-new',!!(ui.dealInvite?.()||news.unseen()+unread));
    const quick=document.querySelector('#play [data-go=openChat]');
    if(quick&&quick.dataset.unread!==String(unread)){
      quick.classList.toggle('ph-new',!!unread);
      quick.dataset.unread=String(unread);
      quick.ariaLabel='Чат с друзьями'+(unread?' · '+unread:'');
    }
  }
  function fitKeyboard(){
    if(!chatOpen())return;
    const view=window.visualViewport;
    if(view){
      el.style.setProperty('--kb-h',view.height+'px');
      el.style.setProperty('--kb-top',view.offsetTop+'px');
    }
  }
  window.visualViewport?.addEventListener('resize',fitKeyboard);
  window.visualViewport?.addEventListener('scroll',fitKeyboard);
  return {act,tick,capture,openChat,page};
};
