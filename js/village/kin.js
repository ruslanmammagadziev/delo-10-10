// Addresses are the same ones used by neighbourhood stories. Names and family
// links are deterministic. Visiting a household never replaces the player's house.
window.KubachiKin=function(ui){
  const {life,p,h,trip,motion,world,save,toast,close,sheet,para,row,list,b,card,html,place,enter,opened,locked,nearby,names,cars}=ui;
  const {sites,person,clock}=life,Room=window.KubachiVisitRoom;
  const {cos,sin,min,max,hypot,floor,atan2,PI}=Math;
  const memo=h.neighbours,history=memo.visits??={},ties=memo.ties;
  const kin=new Map(),routes=window.KubachiKinRoads.routes;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<sites.length;
  const between=(i,j)=>hypot(sites[i][0]-sites[j][0],sites[i][1]-sites[j][1]);
  const women=u=>[0,1,3].includes(u.look);
  const familyNames='Магомедовых Абакаровых Алиевых Ибрагимовых Омаровых Курбановых Гасановых Мусаевых Ахмедовых Юсуповых Рамазановых Шамиловых Гаджиевых Исмаиловых Аминовых Махачевых Нуровых Абдуллаевых'.split(' ');
  const specialties=['серебряные подносы','семейные снимки','узорные ковры','сад на склоне','редкие монеты','старые машины','выпечка','школьные альбомы'];
  function family(i){
    if(kin.has(i))return kin.get(i);
    const host=person(i*2),local=person(i*2+1),delta=local.age-host.age,seed=host.seed;
    const relation=delta>=47?(women(local)?'бабушка':'дедушка'):delta<=-47?(women(local)?'внучка':'внук'):
      delta>=19?(women(local)?'мама':'отец'):delta<=-19?(women(local)?'дочь':'сын'):
      seed%2?(women(local)?'сестра':'брат'):(women(local)?'жена':'муж');
    const elder=host.age>48,sex=(seed>>7)&1;
    const group=(sex?'Камиль Гамзат Саид Якуб Адам Наби Тимур Султан Шарап Заур Муслим Алим Мурад Марат':'Сафия Хадижат Асида Амал Раисат Лейла Залина Фатима Хава Мадина Малика Зухра Наиля Раяна').split(' ');
    let key=(seed>>>11)%group.length;
    while([host.name,local.name].includes(group[key]))key=(key+1)%group.length;
    const relative={name:group[key],age:elder?host.age-25:max(19,host.age-5+seed%10),site:i,
      id:sites.length*2+i,look:(sex?[2,4,5]:[1,3,0])[(seed>>>12)%3],profile:(seed>>>17)%6,hero:0,
      role:elder?(sex?'сын':'дочь'):(sex?'двоюродный брат':'двоюродная сестра')};
    while([host,local].some(u=>u.look===relative.look&&u.profile===relative.profile))relative.profile=(relative.profile+1)%6;
    const item={i,host,local,relation,relative,name:'Семья '+familyNames[(seed>>>8)%familyNames.length],
      subject:(seed>>>5)%8,place:names[sites[i][3]]||'Окраина'};
    kin.set(i,item);return item;
  }
  const travel=window.KubachiKinTravel({life,world,motion,p,trip,family,between,routes,ui});
  // Friends who can sit at the same table need recognisably different faces.
  for(const t of [...travel.trips.values()].sort((a,b)=>a.i-b.i)){
    const {host,local,relative}=family(t.i),dest=family(t.to);
    const others=[host,local,dest.host,dest.local];
    if(t.to<t.i)others.push(dest.relative);
    for(const index of [t.to,t.i]){
      for(const j of travel.reverse?.get(index)||[]){
        if(j<t.i)others.push(family(j).relative);
      }
    }
    const looks=women(relative)?[1,3,0]:[2,4,5];
    for(let k=0;k<18&&others.some(u=>u.look===relative.look&&u.profile===relative.profile);k++){
      relative.profile=(relative.profile+1)%6;
      if(k%6===5)relative.look=looks[(looks.indexOf(relative.look)+1)%3];
    }
  }
  const state=travel.state;
  const hostAt=i=>trip.state?.peers?.some(q=>q.inside===22&&q.visit===i&&fresh(q));
  const fresh=q=>!q.stale&&(!q.at||Math.abs(trip.now()-q.at)<4800);
  const otherGuests=(i=p.visit)=>(trip.state?.peers||[]).filter(q=>q.inside===22&&q.visit===i&&fresh(q));
  const short=t=>Math.ceil(t/60)+' мин';
  const notes=['Пока дети не знают, какой стороной держать резец, дед уже даёт им придумывать узоры.',
    'Нашли плёнку, где на каждом кадре ровно поллица. Оказывается, дед снимал с автоспуском и всегда чуть-чуть опаздывал.',
    'На нашем ковре три синих полосы. Если кто спросит, это три поколения. А вообще-то красные нитки кончились.',
    'В саду две яблони. У одной урожай всегда раньше. Просто к соседской ветке легче дотянуться.',
    'Спросили у деда, сколько стоит его самая редкая монета. Говорит, два мороженых. Ему тогда семь лет было.',
    'У нас машина старше водителя. В ней даже мелочь под сиденьем ещё советская.',
    'Все знают бабушкин рецепт. Но «совсем чуть-чуть» и «ещё немножко» у каждого свои.',
    'Школьный альбом открыли. Учитель стоит серьёзный, а в зеркале за ним видно, как он нам рожицы строит.'];
  const returns=['Гости вчера спорили о завитках. Теперь на новом подносе у каждого свой листочек.',
    'На этот раз фотографу оставили стул у самого аппарата. Поместился весь!',
    'Опять не хватило ниток. Будем говорить, что это уже четвёртое поколение.',
    'Сосед прислал нам целое ведро яблок. Пишет, что у него к нашим веткам тоже короткая дорога.',
    'Заценили монету. Дед всё равно настаивает на двух мороженых, только больших.',
    'Нашли под сиденьем старый ключ. Теперь ищем машину, которую он открывает.',
    'Измерили бабушкино «чуть-чуть». Ровно столько, сколько у неё в ладони умещается.',
    'Учитель альбом забрал. Хочет через двадцать лет переснять всех на тех же местах.'];
  const gifts=['','курага','домашняя халва','виноград'];
  const now=()=>trip.state?trip.now():Date.now();
  function status(i,c=clock()){
    const f=family(i),s=state(i,c);
    if(s.at===i)return f.relative.name+' сейчас дома';
    const other=family(s.to);
    const name=other.name.slice(6),who=f.relative.name;
    const car=s.car>=0?' на '+cars[s.car]:'';
    if(s.phase==='return')return who+' возвращается домой от '+name+car;
    if(s.phase==='visit'&&!travel.driving(i))return who+' в гостях у '+name+' · '+s.reason;
    return who+(s.car>=0?' едет':' идёт')+' в гости'+car+' · '+other.place;
  }
  const doorstep=i=>valid(i)&&nearby()?.lane===i&&p.car<0&&!p.ride&&!p.inside&&!locked();
  function familyInfo(i){
    const f=family(i),s=state(i);
    return '<div class="kin-roster"><b>'+f.host.name+'</b> · '+f.place+
      '<br>'+f.local.name+' · '+f.relation+'<br>'+f.relative.name+' · '+f.relative.role+'</div>'+
      para(status(i)+(s.at===i?'':'. Дома примерно через '+short(s.untilHome)))+
      (history[i]?para('Встреч за столом · '+history[i][1]):'');
  }
  function knock(i){
    if(!doorstep(i))return toast('Подойди к семье во дворе');
    if(ties[i]<0)return toast('Сначала помирись с соседями');
    const f=family(i),u=otherGuests(i);
    const hello=u.length?'В доме уже ждут · '+u.map(q=>html(q.heroName||q.name)).join(', '):
      history[i]?'Снова к нам? Твой стакан на месте.':'Заходи, чайник уже закипает. Можно и с друзьями!';
    sheet(f.name,familyInfo(i)+para(hello)+list(b('kin:enter:'+i,'Войти в дом','main'),b('close','Остаться во дворе')),'kin','В гостях · '+specialties[f.subject]);
  }
  let exit=null,invited=null;
  function reside(index){
    const i=VillageRules.homes[index];if(!valid(i)||locked()||p.ride||p.car>=0)return;
    const [x,z]=sites[i];
    close();enter(i,x,z);exit=exitPoint(i);
    [p.ix,p.iz]=Room.spawn(otherGuests(i));
    Object.assign(p,{inside:22,visit:i,residence:index,familyArt:[0,3,7][index],guestSeat:0,guestTray:0,guestSip:0,sitting:false,speed:0});
    ui.face(-PI/2);trip.send();toast(VillageRules.properties[index]);
  }
  function visit(i,friend){
    if(!valid(i)||locked()||p.ride||p.car>=0||!friend&&!doorstep(i)||ties[i]<0)return toast(ties[i]<0?'Сначала помирись с семьёй':'Подойди к дому пешком');
    if(friend&&(!otherGuests(i).some(q=>q.pid===friend.pid)||friend.visit!==i))return toast('Друг уже вышел');
    const [x,z,a]=sites[i];
    if(!p.inside&&!friend)exit=[p.x,p.z,p.a];
    else exit=exitPoint(i);
    close();
    enter(i,x,z);
    [p.ix,p.iz]=Room.spawn(otherGuests(i));
    p.inside=22;p.visit=i;p.familyArt=family(i).subject;p.guestSeat=0;p.guestTray=0;p.guestSip=0;p.sitting=false;p.speed=0;
    ui.voice?.greet(family(i).host,{near:()=>p.inside===22&&p.visit===i});
    ui.face(-PI/2);
    trip.send();
  }
  function exitPoint(i){
    const [x,z,a,,bx,bz]=sites[i],X=x+1.65*cos(a),Z=z+1.65*sin(a);
    const l=hypot(bx-X,bz-Z)||1,k=min(1,1.25/l);
    return [X+(bx-X)*k,Z+(bz-Z)*k,atan2(z-Z-(bz-Z)*k,x-X-(bx-X)*k)];
  }
  function forget(){
    delete p.residence;delete p.visit;delete p.familyArt;delete p.guestSeat;delete p.guestTray;delete p.guestSip;
    p.sitting=false;delete p.sip;delete p.guestLine;
  }
  function leave(){
    if(p.inside!==22)return;
    const i=p.visit,personal=p.residence!=null;
    close();forget();place(...(exit||exitPoint(i)));exit=null;
    if(!personal)ui.voice?.neighbour(family(i).host,'Заходите ещё!',{recording:['home',0]});
  }
  function meet(q){
    if(p.inside===22&&p.visit===q.visit)return close();
    if(!valid(q.visit)||!fresh(q)||q.inside!==22)return toast('Друг уже вышел');
    if(p.car>=0||p.ride||locked())return toast('Сначала выйди из машины или закончи дело');
    if(ties[q.visit]<0)return toast('Сначала помирись с семьёй');
    if(q.residence!=null&&VillageRules.homes[q.residence]===q.visit)return reside(q.residence);
    invited=q.pid;
    const f=family(q.visit);
    sheet(f.name,para(html(q.heroName||q.name)+' ждёт тебя за чаем. Двор · '+f.place)+
      list(b('kin:join:'+q.visit,'Зайти вместе','main'),b('close','Позже')),'kin','Приглашение в гости');
  }
  function familiar(page=-1){
    const recent=(memo.recent||[]).filter(i=>valid(i)&&history[i]);
    const known=[...recent,...Object.keys(history).map(Number).filter(i=>valid(i)&&!recent.includes(i))
      .sort((a,b)=>history[b][0]-history[a][0]||history[b][1]-history[a][1])];
    const start=page<0?0:page*6;
    if(!known.length)return '';
    const cards=known.slice(start,start+(page<0?4:6)).map(i=>{
      const f=family(i);
      return card('lifeGo'+i,f.place+' · '+Math.ceil(hypot(p.x-sites[i][0],p.z-sites[i][1]))+' м',
        f.name+' · '+f.host.name,status(i));
    }).join('');
    if(page<0)return '<h3>Где пили чай</h3>'+cards+(known.length>4?b('kin:book:0','Все адреса · '+known.length):'');
    const prev=page?b('kin:book:'+(page-1),'Назад'):b('lifeBook','По соседству');
    const next=start+6<known.length?b('kin:book:'+(page+1),'Дальше'):b('close','Закрыть');
    sheet('Где пили чай',cards+row(prev,next),'kin','Гостевая книга · '+(page+1)+' / '+Math.ceil(known.length/6));
  }
  const sayings=[
    'Узоры у нас в семье как подписи. По одному завитку дед скажет, кто держал резец.',
    'Нам на обороте подписали «У дома». Хорошо бы ещё знать, у чьего из восьми.',
    'Хозяйка говорит, ей ниток на два пальца. Теперь выясняем, вдоль пальца или поперёк.',
    'У нас тут деревья знакомятся раньше соседей. Ветка сама через стену перебралась.',
    'Дед цену этой монеты каждый год поднимает. Сколько стоит мороженое, столько и она.',
    'Багажник у нас общий на две семьи. Домкрат дома у нас, ручка от него здесь.',
    'За горячими чуду весь дом собирается раньше, чем успеешь сказать «к столу».',
    'Взялись подписывать фотографии школьников. Учительница всех по походке узнаёт. Вот только как её на фото покажешь?'
  ];
  function visiting(i){
    return travel.incoming(i,clock()).map(j=>b('kin:chat:'+j,'В гостях · '+family(j).relative.name)).join('');
  }
  function cousin(j){
    if(!travel.incoming(p.visit,clock()).includes(j))return guestMenu();
    const f=family(j),s=state(j);
    ui.voice?.neighbour(f.relative,sayings[f.subject]+' А к нам в следующий раз заходи! Дома тебя встретит '+f.host.name+'.',{recording:['echo3',f.subject]});
    sheet(f.relative.name,
      list(b('kin:pin:'+j,'Отметить двор на карте'),b('kin:menu','Назад')),'kin',f.name+' · '+s.reason);
  }
  function guestMenu(){
    const i=p.visit,f=family(i),r=otherGuests();
    if(p.residence!=null)return sheet(VillageRules.properties[p.residence],para(r.length?'Заходили · '+r.map(q=>html(q.heroName||q.name)).join(', '):'Проходи к столу или позови друзей.')+
      list(b('liveWorld','Позвать в гости'),b('friends','Компания'),b('kin:leave','Выйти во двор')),'kin','Мой дом');
    const proof=history[i];
    const at=r.filter(q=>q.guestSeat).length+Number(!!p.guestSeat);
    sheet(f.name,familyInfo(i)+para(r.length?'С вами · '+r.map(q=>html(q.heroName||q.name)).join(', '):'Зови друзей через «Друзья».')+
      (proof?para('За прошлым чаем · '+gifts[proof[2]]):'')+
      visiting(i)+list(b('kin:tale','Семейная история'),b('friends','Вместе · за столом '+at+' / 4'),b('kin:leave','Выйти во двор')),'kin','В гостях · '+specialties[f.subject]);
  }
  function seat(forced){
    const other=new Set(otherGuests().map(u=>u.guestSeat));
    const free=[1,2,3,4].filter(k=>!other.has(k));
    free.sort((a,b)=>distSeat(a)-distSeat(b));
    if(!free.length)return toast('Места заняты');
    if(!forced)close();p.guestSeat=forced||free[0];p.sitting=true;p.speed=0;
    const [x,z,a]=Room.seats[p.guestSeat-1];p.ix=x;p.iz=z;ui.face(a);trip.send();
  }
  function distSeat(k){const [x,z]=Room.seats[k-1];return hypot(p.ix-x,p.iz-z)}
  function stand(){
    if(!p.guestSeat)return;
    const [x,z,a]=Room.seats[p.guestSeat-1];
    p.guestSeat=0;p.sitting=false;p.guestSip=0;p.sip=0;
    [p.ix,p.iz]=Room.spawn(otherGuests(),[x-.706*cos(a),z-.706*sin(a)]);
    ui.face(a);trip.send();
  }
  function teaMenu(){
    const who=family(p.visit);
    const menu=gifts.slice(1).map((word,k)=>b('kin:serve:'+(k+1),word[0].toUpperCase()+word.slice(1)));
    const served=otherGuests().filter(q=>q.guestTray).map(q=>html(q.heroName||q.name)+' · '+gifts[q.guestTray]);
    if(p.residence!=null)return sheet('Домашнее чаепитие',para(served.join('<br>')||'Чем угостим друзей?')+list(...menu,b('close','Закрыть')),'kin',VillageRules.properties[p.residence]);
    sheet('Чай у соседей',para(served.join('<br>')||'На столе горячие чуду. Чем угостим хозяев?')+
      list(...menu,b('kin:tale','История семьи'))+visiting(p.visit),'kin',who.name);
  }
  function serve(k){
    if(!p.guestSeat||!gifts[k])return;
    const i=p.visit,record=history[i]||[0,0,0],first=record[0]!==h.day;
    const shared=otherGuests().some(q=>q.guestSeat);
    p.guestTray=k;p.guestSip=now();
    if(p.residence!=null){close();trip.send();return}
    if(first){record[1]++;ties[i]=min(6,(ties[i]||0)+1);h.rep++}
    record[0]=h.day;record[2]=k;history[i]=record;
    memo.recent=[i,...(memo.recent||[]).filter(j=>j!==i)].slice(0,12);
    close();save();trip.send();
    toast((shared?'Вместе за чаем':'За чаем')+' · '+gifts[k]+(first?' · Репутация +1':''));
  }
  function tale(){
    const i=p.visit,f=family(i),prev=history[i];
    const k=f.subject,again=prev&&(prev[0]<h.day||prev[1]>1);
    const speaker=again?f.relative:f.host;
    close();ui.voice?.neighbour(speaker,again?returns[k]:notes[k],{recording:['home',(again?14:6)+k]});
  }
  function prompt(){
    if(p.guestSeat)return ['kin:tea','Угостить'];
    if(p.iz>2.05&&Math.abs(p.ix)<1.12)return ['kin:leave','Во двор'];
    return min(...[1,2,3,4].map(distSeat))<2.85?['kin:sit','За стол']:['kin:menu',p.residence!=null?'Мой дом':'Семья'];
  }
  function act(id){
    const [,key,n]=id.split(':'),i=Number(n);
    if(key==='book'&&valid(i))return familiar(i);
    if(key==='door')return knock(i);
    if(key==='enter')return visit(i);
    if(key==='join'){
      const q=otherGuests(i).find(q=>q.pid===invited);
      return q?visit(i,q):toast('Друг уже вышел');
    }
    if(p.inside!==22||!valid(p.visit))return;
    if(key==='menu')return guestMenu();
    if(key==='chat')return cousin(i);
    if(key==='pin'&&valid(i)&&travel.reverse.get(p.visit)?.includes(i))return life.act('lifeGo'+i);
    if(key==='leave')return leave();
    if(key==='stand')return stand();
    if(key==='sit'&&prompt()[0]==='kin:sit')return seat();
    if(key==='tea'&&p.guestSeat)return teaMenu();
    if(key==='serve')return serve(i);
    if(key==='tale')return tale();
  }
  function tick(peers){
    if(p.inside!==22)return;
    const guests=peers.filter(u=>u.inside===22&&u.visit===p.visit&&!u.stale);
    // Resolve taps on the same chair identically even if packets cross.
    if(p.guestSeat&&guests.some(q=>q.guestSeat===p.guestSeat&&q.pid<trip.state.me)){
      const taken=new Set(),extra=[];
      const group=[...guests,{pid:trip.state.me,guestSeat:p.guestSeat}].filter(q=>q.guestSeat);
      group.sort((a,b)=>a.pid<b.pid?-1:1);
      for(const q of group){
        if(taken.has(q.guestSeat))extra.push(q.pid);
        taken.add(q.guestSeat);
      }
      const choice=[1,2,3,4].filter(k=>!taken.has(k))[extra.indexOf(trip.state.me)];
      if(choice)seat(choice);else stand();
    }
    for(const q of [p,...guests]){
      q.sitting=!!q.guestSeat;
      const time=now()-q.guestSip;
      q.sip=q.sitting&&time>0&&time<2700?Math.sin(time/2700*PI)**2:0;
    }
  }
  function inside(){
    if(p.residence!=null)return [];
    const i=p.visit,f=family(i),c=clock(),crowd=[];
    function add(u,k){
      const [ix,iz,a]=Room.seats[k-1];
      const t=(c.time+u.id*2.3)%13;
      crowd.push({pid:'local:'+u.id,name:u.name,x:p.x,z:p.z,ix,iz,a:a+(k===6?-.36:k===7?.36:0)+.084*sin(t*1.45),visit:i,inside:22,guestSeat:k,sitting:true,
        speed:0,sip:t<2.45?sin(t/2.45*PI)**2:0,knitter:u.look===0||u.hero===3?1+floor((u.seed||u.id)/59)%4:0,
        car:-1,hero:u.hero,look:u.look,profile:u.profile});
    }
    add(f.host,5);
    if(state(i,c).at===i&&!travel.driving(i))add(f.relative,6);
    for(const j of travel.incoming(i,c).slice(0,2))add(family(j).relative,7+crowd.filter(u=>u.guestSeat>6).length);
    return crowd;
  }
  return {family,familiar,inside,visit,reside,meet,prompt,leave,forget,tick,act,status,hostAt,state,travel,
    outside:travel.outside,link(i){return b('kin:door:'+i,hostAt(i)?'Друг в доме · зайти':'К семье в гости')}};
};
