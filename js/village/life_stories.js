window.KubachiLaneStories=function(ui){
  const {sites,person,activity,clock,memory:m,near,mix,p,h,spots,names,trip,save,toast,close,sheet,b,para,row,list,card,news,credit,occupied,locate}=ui;
  const cases=window.KubachiLifeCases;
  const chat=[
    ['У самовара закон такой. Пока вода закипит, все спорят, кто заваривает. А как закипит, все гости.','Тебе с чабрецом? Он с той горки, что за домом. С утра там весь склон пахнет.'],
    ['Прислушайся. Когда резец пошёл ровно, молоточек будто тише становится.','Первый свой поднос я каждый день вижу. Дома под чайником.'],
    ['Самые сладкие абрикосы сверху? Тогда почему все руки в ящике по локоть?','Тут две горсти на курагу и одна на пробу. С пробой мы справляемся.'],
    ['Тесто отдыхает, а у меня смена. Завтра хочу наоборот.','В соседний дом запах уже дошёл. Сейчас за солью кто-нибудь придёт.'],
    ['Ковёр целым двором снимаем. Зато как позвать всех за чай, дважды повторять не надо.','На изнанку посмотри. Мама и там ни единого узелка не оставляла.'],
    ['Воду домой носить недолго. Долго у родника отвечать, как дела.','Холодная какая! Опустить бы сюда арбуз до вечера.'],
    ['Облако уйдёт, и крыши разом заблестят. Подожди чуть-чуть.','Дед в кадр не хочет. Но каждый раз, когда я отхожу, он в центре.'],
    ['Мы дерево посадили, пока за хлебом ходили. Хорошо, что хлеба не было.','У этого листья первыми раскрываются. Так мы весну и считаем.'],
    ['Гаечный ключ на десять видишь? Вот и я нет. В таком маленьком дворе второй год теряется.','Мотор послушали все. Даже те, кто пришёл за хлебом.'],
    ['Здесь узор по памяти идёт. Стоит начать считать, сразу ошибусь.','Два мотка было. Теперь моток и клубок у кота.'],
    ['Вид на башню все рисуют. А ты попробуй с натуры нашу кошку, пока она не ушла.','Карандаш короткий? Зато горы длинные, как раз до края тетради.'],
    ['Вчера на этой улице так тихо было, что соседу через три дома пожелали здоровья.','Человек сказал «на минуту выйду». Мы ему уже второй раз чай греем.']
  ];
  const manner=['Заходи, как раз вовремя.','Салам! Есть минутка?','Можно тебя на секунду?','Вай, вот ты где!'];
  const {hypot,ceil,abs}=Math;
  const host=i=>person(i*2).name;
  const here=i=>near(sites[i][0],sites[i][1]);
  const place=i=>names[sites[i][3]]||'На окраине';
  const day=()=>Math.floor(clock().day);
  const relation=i=>m.ties[i]||0;
  const past=i=>m.book.find(o=>o.a===i)||m.book.find(o=>o.b===i);
  const target=j=>j.side<0?j.b:j.a;
  const today=i=>m.book.some(o=>o.a===i&&o.day===h.day);
  const valid=i=>Number.isInteger(i)&&!!sites[i];
  const friendly=i=>relation(i)>1?'Свои':relation(i)>0?'Знакомые':relation(i)<0?'В обиде':'Первая встреча';
  const end=o=>cases[o.k][4+o.side];
  const flash=new Map();
  let current=null,ticket=null,heardAt=-100,heard=[];
  function react(i,sign=1){flash.set(i,[clock().time,sign])}
  function response(i){
    const last=flash.get(i);
    if(last&&abs(clock().time-last[0])<2.45)return last[1];
    flash.delete(i);return 0;
  }
  function tie(i,n){
    // One small integer per visited household, no mesh or dialogue text in saves.
    m.ties[i]=Math.max(-3,Math.min(6,n));
    if(!n)delete m.ties[i];
    react(i,n<0?2:1);
  }
  function offend(npc,force){tie(npc.lane,force>=3.45?-2:-1)}
  function changed(){
    p.errand=m.job?[m.job.a,m.job.b,m.job.k,m.job.side]:null;
    if(trip.state)trip.send();
    save();
  }
  function pause(){delete m.pin;if(m.job)m.job.paused=true;locate()}
  const isolated=new Map();
  function destination(a){
    const [x,z]=sites[a];
    let id=-1,best=Infinity;
    for(let i=0;i<sites.length;i++){
      if(i===a)continue;
      const d=hypot(sites[i][0]-x,sites[i][1]-z);
      if(d>175)continue;
      const cost=d+(d<28?55:0)+(relation(i)<0?22:0)+(past(i)?14:0)+(host(a)===host(i)?22:0);
      if(cost<best){id=i;best=cost}
    }
    return id;
  }
  function variant(i,job){
    if(!isolated.has(i))isolated.set(i,destination(i)<0);
    if(isolated.get(i))return job+12;
    const k=job+12*((mix(i*71+day())>>>2)&1);
    const recent=m.book.slice(0,10).map(o=>o.k);
    return recent.includes(k)&&(!recent.includes((k+12)%24)||recent.indexOf((k+12)%24)>recent.indexOf(k))?(k+12)%24:k;
  }
  const fresh=q=>!q.stale&&(!q.at||Math.abs(trip.now()-q.at)<5500);
  function peerAt(i){
    return trip.state?.peers?.find(q=>{
      const [a,d,k]=q.errand||[];
      return a===i&&valid(d)&&!!cases[k]&&k<12&&d!==a&&q.pid!==trip.state.me&&fresh(q)&&
        hypot(sites[a][0]-sites[d][0],sites[a][1]-sites[d][1])<250;
    });
  }
  function focus(q){
    current=q;
    if(!q||occupied())return;
    const i=q.lane;
    if(m.pin===i){delete m.pin;locate();save()}
    // A party member can take the outward leg. Acceptance and the return
    // still require interacting with a present neighbour on this device.
    const j=m.job;
    if(j&&j.k<12&&(i===j.a||i===j.b)&&!j.paused&&trip.state){
      const same=packet=>packet?.[0]===j.a&&packet[1]===j.b&&packet[2]===j.k&&[0,1].includes(packet[3]);
      const u=trip.state.peers.find(u=>u.pid!==trip.state.me&&fresh(u)&&same(u.errand)&&
        u.car<0&&!u.ride&&!u.inside&&hypot(u.x-sites[j.b][0],u.z-sites[j.b][1])<4);
      const accepted=j.side<0?u?.errand:same(trip.state.errand)?trip.state.errand:null;
      if(accepted&&j.side!==accepted[3]){
        j.side=accepted[3];j.relay=true;j.test??=0;changed();locate();
        if(ticket&&ticket.i===i&&ui.talking?.())return talk();
        ui.voice?.neighbour(person(q.localId),end(j)[j.a===i?2:1],{pid:q.pid,recording:resolution(j,i)});return;
      }
    }
    if(m.job||today(i)||past(i)||relation(i)<0||!ui.free?.()||q.range>2.85)return;
    const t=clock().time,k=variant(i,q.stage.job);
    if(abs(t-heardAt)>55&&!heard.includes(k)&&!heard.includes('y'+i)){
      heardAt=t;heard.unshift(k,'y'+i);heard.length=Math.min(heard.length,18);
      react(i);ui.voice?.greet(person(q.localId),{pid:q.pid,background:true,near:()=>!p.inside&&p.car<0&&near(q.x,q.z)<7});
    }
  }
  function prompt(){
    if(!current||occupied())return null;
    const i=current.lane,j=m.job;
    const action=relation(i)<0?'Извиниться':j&&target(j)===i?(j.side<0?'Спросить':'Вернуться'):'Дела двора';
    return ['lifeTalk'+current.localId,action+' · '+current.name];
  }
  function work(i,job){
    const j=m.job;
    if(j?.a===i)return j.k%12;
    if(j?.b===i)return cases[j.k][2];
    const prev=past(i);
    return prev?.a===i&&h.day-prev.day<=1?end(prev)[4]:job;
  }
  function goal(){
    const j=m.job&&!m.job.paused?m.job:null;
    const i=j?target(j):m.pin;
    if(!valid(i))return null;
    spots.life=sites[i];names.life='Двор · '+host(i);
    return {at:'life',page:'lifeBook',action:'lifeBook',title:host(i)+' · подойти',label:j?cases[j.k][0]:'По соседству',radius:3.18};
  }
  function toggle(i){
    if(!valid(i))return;
    if(m.job)m.job.paused=target(m.job)!==i;
    if(!m.job||m.job.paused)m.pin=i;else delete m.pin;
    locate();save();close();toast(host(i)+' · '+place(i)+' · '+ceil(here(i))+' м');
  }
  function book(){
    ticket=null;
    const j=m.job,c=j&&cases[j.k],to=j&&target(j);
    const visit=i=>current?.lane===i&&!occupied()?prompt()[0]:'lifeGo'+i;
    const task=j?card(visit(to),j.side<0?'По дороге · '+host(to):'Вернуться · '+host(to),c[0],
      (j.side<0?'Узнать у соседей':'Вернуться за наградой')+' · '+ceil(here(to))+' м',true)+
      row(b(visit(to),visit(to).startsWith('lifeTalk')?'Дела двора':'Вести к дому'),b('lifeDrop','Отказаться')):'';
    const options=[],seen=new Set();
    for(const [i,d] of sites.map((_,i)=>[i,here(i)]).sort((a,b)=>a[1]-b[1])){
      if(j&&(j.a===i||j.b===i))continue;
      const a=activity(i),job=work(i,a.job);
      if(seen.has(job)||seen.has(host(i))||today(i))continue;
      const k=variant(i,job);
      seen.add(job);seen.add(host(i));
      options.push(card(visit(i),place(i)+' · '+ceil(d)+' м',host(i)+' · '+(visit(i).startsWith('lifeTalk')?'дела двора':a.when.toLowerCase()),
        relation(i)<0?'Ждут извинений':peerAt(i)?'Здесь начал историю друг':j?a.when:past(i)?.a===i&&h.day<=past(i).day+1?'Узнать, что изменилось':cases[k][0]));
      if(options.length===4)break;
    }
    const archive=m.book.slice(0,7).map(o=>card('lifeGo'+o.a,'День '+o.day+' · '+host(o.a),cases[o.k][0],'Дело завершено')).join('');
    sheet('По соседству',task+(goal()?b('lifeStop','Скрыть маршрут'):'')+
      para(j?'Можно заглянуть и к другим соседям. История сохранится.':'Выбери двор или просто подойди к человеку на улице.')+
      options.join('')+(ui.kin?.()?.familiar?.()||'')+(archive?'<h3>Чем всё кончилось</h3>'+archive:''),'lanes','Кубачи · день '+h.day);
  }
  // The long stories have a memory question between the invitation
  // and the dilemma. Both endings have their own recorded reply.
  function caseLine(k,beat){
    const long=k<12,n=long?4:6;
    return ['dvor'+((long?0:3)+Math.floor((k%12)/n)),k%n*(long?5:4)+beat-(!long&&beat>1?1:0)];
  }
  function resolution(j,i){
    // The neighbour makes a choice. Back at the first house, the host
    // recounts what actually happened afterwards.
    if(j.k<12&&j.a===i&&j.b!==i)return ['echo'+Math.floor(j.k/4),2*(j.k%4)+j.side];
    return caseLine(j.k,3+j.side);
  }
  function panel(i,title,text,buttons){
    const who=person(current.localId);
    if(relation(i)>=0&&ui.kin?.()&&buttons.length<=2&&!buttons.some(id=>/lifePick|lifeChoose|lifeFinish/.test(id)))
      buttons=[...buttons,ui.kin().link(i)];
    const k=cases.findIndex(c=>c[0]===title),j=m.job;
    let recording;
    if(relation(i)<0)recording=['home',4];
    else if(k>=0){
      const c=cases[k];
      const beat=!j||j.k!==k?0:j.side>=0?3+j.side:c[6]&&text===c[6][0]?1:text.endsWith(c[3])?2:0;
      recording=beat>=3?resolution(j,i):caseLine(k,beat);
    }else if(past(i)&&text.includes(end(past(i))[3])){
      recording=resolution(past(i),i);
    }
    if(recording)ui.voice?.neighbour(who,text,{pid:current.pid,group:'lane',recording});
    else ui.voice?.greet?.(who,{pid:current.pid});
    sheet(title,'<div class="lane-line">'+list(...buttons)+'</div>','lane',who.name+' · '+(who.role?'Здесь живёт '+host(i):friendly(i)));
  }
  function talk(){
    const i=current.lane,who=person(current.localId),a=current.stage,prev=past(i),j=m.job;
    const job=a.job,l=chat[job],casual=l[(day()+who.seed+Number(!!relation(i)))%2];
    ticket={i,id:who.id};
    const say=(title,text,...buttons)=>panel(i,title,text,buttons);
    if(relation(i)<0)return say('Надо поговорить','Я твою машину теперь за квартал узнаю. Ты хоть целый двор разбуди сигналом, только на людей не езди.',
      b('lifeSorry','Прости. Как ты?','main'),b('close','Позже'));
    if(j&&(j.a===i||j.b===i)){
      const c=cases[j.k],e=j.side>=0&&end(j);
      if(i===j.a&&e)return say(c[0],(j.relay?'Друг передал весть. ':i===j.b?e[1]+' ':'')+e[2],
        b('lifeFinish','Завершить · +'+reward(j)+' ✦','main'));
      if(i===j.b&&e)return say(c[0],e[1],b('lifeGo'+j.a,'Вернуться · '+host(j.a),'main'));
      if(i===j.a&&j.b!==i)return say(c[0],c[1],b('lifeGo'+j.b,'Дойти · '+host(j.b),'main'),b('lifeBook','По соседству'));
      if(c[6]&&j.test==null){
        const buttons=[b('lifePick1',c[6][1]),b('lifePick2',c[6][2])];
        if((mix(j.a+j.b)&1))buttons.reverse();
        return say(c[0],c[6][0],...buttons);
      }
      return say(c[0],(j.test===1?'Точно! ':j.test===2?'Почти. '+c[6][1]+'. ':'')+c[3],
        b('lifeChoose0',c[4][0]),b('lifeChoose1',c[5][0]));
    }
    const echo=prev?(prev.a===i?end(prev)[3]:'Помнишь, как всё вышло? '+end(prev)[2]):'';
    const other=peerAt(i),invite=other&&other.errand;
    const k=invite?invite[2]:variant(i,job),c=cases[k];
    const greeting=relation(i)>1?'Свои пришли! ':relation(i)>0?'Радость какая, опять вместе! ':manner[who.temper]+' ';
    if(!j&&!today(i)&&(!prev||prev.a!==i||h.day>prev.day+1||other)){
      Object.assign(ticket,{k,d:invite?invite[1]:null});
      return say(c[0],greeting+c[1],b('lifeAccept',other?'Вместе с другом':k<12?'Узнать у соседей':'Поучаствовать','main'),b('lifeChat',prev?'А как прошлое дело?':'Как дела?'));
    }
    ticket.echo=echo;
    say(a.when+' · '+place(i),greeting+(echo||casual),b('lifeChat','Поболтать'),b('close','До встречи'));
  }
  const reward=j=>(j.k<12?108:32)+(j.test===1?22:0)+(j.side===1?14:0);
  function act(id){
    if(id==='lifeBook')return book();
    if(id==='lifeStop'){pause();save();return close()}
    if(/^lifeGo\d+$/.test(id))return toggle(+id.slice(6));
    if(id==='lifeDrop'&&m.job)return sheet('Оставить дело?',para(cases[m.job.k][0])+row(b('lifeBook','Продолжить'),b('lifeLeave','Оставить')),'lanes','Без штрафа');
    if(id==='lifeLeave'){delete m.job;pause();changed();return close()}
    if(!current||occupied()||current.hit||near(current.x,current.z)>3.3){ticket=null;close();return toast('Подойди ближе к собеседнику')}
    const i=current.lane,j=m.job;
    if(/^lifeTalk\d+$/.test(id))return +id.slice(8)===current.localId?talk():close();
    if(!ticket||ticket.i!==i||ticket.id!==current.localId)return close();
    const seat=ticket;ticket=null;
    if(id==='lifeSorry'&&relation(i)<0){
      tie(i,0);save();close();return ui.voice?.neighbour(person(current.localId),'Мир. Дальше потише, ладно?',{pid:current.pid,recording:['home',3]});
    }
    if(relation(i)<0)return talk();
    if(id==='lifeChat'){
      if(!relation(i))tie(i,1);
      m.chats=(m.chats||0)+1;save();react(i);
      close();
      const prev=past(i);
      if(!seat.echo&&prev)return ui.voice?.neighbour(person(current.localId),end(prev)[2],{pid:current.pid,group:'lane',recording:resolution(prev,i)});
      return ui.voice?.greet(person(current.localId),{pid:current.pid});
    }
    if(id==='lifeAccept'&&seat.k!=null&&!j&&!today(i)){
      const k=seat.k,d=k<12?seat.d??destination(i):i;
      if(!valid(d))return close();
      m.job={a:i,b:d,k,side:-1};
      delete m.pin;locate();changed();react(i);
      if(i===d)return talk();
      close();return toast('К соседям · '+host(d)+' · '+ceil(here(d))+' м'+(trip.state?' · Друг может помочь':''));
    }
    if(!j)return close();
    if(/^lifePick[12]$/.test(id)&&i===j.b&&j.side<0&&j.test==null&&cases[j.k][6]){
      j.test=+id.at(-1);save();return talk();
    }
    if(/^lifeChoose[01]$/.test(id)&&i===j.b&&j.side<0&&(!cases[j.k][6]||j.test)){
      j.side=+id.at(-1);react(i);locate();changed();
      if(i===j.a)return talk();
      close();ui.voice?.neighbour(person(current.localId),end(j)[1],{pid:current.pid,recording:caseLine(j.k,3+j.side)});
      return toast('Назад к дому · '+host(j.a),4800);
    }
    if(id==='lifeFinish'&&i===j.a&&j.side>=0&&!today(i)){
      m.book.unshift({a:i,b:j.b,k:j.k,side:j.side,day:h.day});
      m.book.length=Math.min(m.book.length,48);
      tie(i,relation(i)+(j.side?1:2));if(j.b!==i)tie(j.b,relation(j.b)+1);
      h.rep+=j.side?1:2;delete m.job;delete m.pin;locate();changed();close();
      news.note('care');credit(reward(j),cases[j.k][0]+' · репутация +'+(j.side?1:2));return;
    }
    close();
  }
  if(m.job)p.errand=[m.job.a,m.job.b,m.job.k,m.job.side];
  return {act,focus,prompt,response,offend,goal,work,pause,nearby:()=>current,wanted:i=>!!(m.job&&(i===m.job.a||i===m.job.b)||m.pin===i)};
};
