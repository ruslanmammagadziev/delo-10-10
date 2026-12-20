window.KubachiHomestead=function({ctx,data,save,ping,items,el,panel,walkBar,studio,mode}){
  const {S,T,scene,placeHero,setView,toast,keys}=ctx;
  const f=data.farm ||= {beds:[0,0],veg:0,milk:0,dairy:0,cash:0,paint:0,hidden:[],harvest:0,sold:0,rest:0};
  const owned=i=>data.bought.includes(i)&&!f.hidden.includes(i);
  const view=KubachiHomesteadModel(T,scene),camera=new T.OrthographicCamera(-10,10,10,-10,.1,180);
  let room=0,seat=null,overview=false,tab='',t=0,last='',refreshAt=0,colliders,source,active=false;
  const hud=document.createElement('section');hud.id='farmHud';hud.hidden=true;document.body.append(hud);
  const tabs={field:'Двор',build:'Стройка',decor:'Интерьер',trade:'Базар'};
  const projects={
    garden:['Вторая грядка',110,'Ещё 3 овоща за урожай'],
    well:['Каменный колодец',180,'Полив сокращает рост с 45 до 20 секунд'],
    cow:['Корова Бурёнка',240,'1 овощ на корм → 2 кувшина молока'],
    wing:['Расширить дом',320,'Кухня для приготовления чуду'],
    upper:['Второй этаж',420,'Спальня и 40 ✦ за ночлег гостя после каждого дела'],
    balcony:['Балкон',210,'Выход из спальни с видом на улицу','upper'],
    pots:['Цветы на перилах',65,'Герань и бархатцы','balcony'],
    tea:['Чайный уголок',120,'Стол и диван на балконе. Ещё 20 ✦ за ночлег','balcony'],
    flooring:['Ореховый паркет',95,'Тёмные половицы в обеих комнатах']
  };
  const dayKey=()=>new Date().toDateString();
  function rebuild(){view.rebuild(f,owned,data);source=null;S.mv?.reindex();}
  rebuild();
  function plot(x,z){return x>89.62&&x<106.38&&z> -9.96&&z<6.61;}
  function map(boxes){
    if(source===boxes)return colliders;
    source=boxes;
    colliders=boxes.filter(b=>!(b.id==='edge'&&b.x>88.4&&b.x<108&&b.z> -11.55&&b.z<6.8));
    function box(x,z,w,d,y1){
      colliders.push({type:'box',x:x+98,z,w,d,ry:0,y0:-2,y1,id:'farm',move:'wall'});
    }
    box(0,2.73,8.58,6.35,f.upper?9:5.5);
    for(let i=0;i<(f.garden?2:1);i++)box(-3.49-2.53*i,-4.16,1.99,3.67,.53);
    for(const side of [-1,1])box(1.34*side,-7.42,.49,.49,1.69);
    if(f.wing)box(-5.66,2.73,2.98,6.31,5);
    if(f.well)colliders.push({type:'circle',x:101.42,z:-4.68,r:.91,y0:-2,y1:2.6,id:'well',move:'wall'});
    if(f.cow)box(6.83,-3.89,2.77,5.72,1.6);
    for(const s of [-1,1]){box(5*s,-7.42,7.18,.25,1.26);box(8.38*s,-.17,.21,14.7,2);}
    box(0,6.51,16.77,.36,2);
    return colliders;
  }
  function clearKeys(){for(const k in keys)keys[k]=false;S.vx=S.vz=0;}
  let visit=null;
  function endVisit(){
    if(!visit)return;
    const old=visit;visit=null;
    if(old.online)old.session.stop();
    else {old.guest.root.removeFromParent();old.guest.root.skeleton?.dispose();}
    old.done();seat=null;last='';tab='';
    document.body.classList.remove('at-tea');
    if(!old.session.mine||old.session.refresh)rebuild();
  }
  function sitTogether(){
    const x=99.21-(visit.decor.layout?.94:0);
    S.px=x+.44;S.pz=4.36;S.ang=Math.PI+.49;
    seat={h:.98,tea:true};visit.roam=false;clearKeys();last='';
  }
  function standOnline(){
    locate(1);
    S.px=visit.session.mine?97.05:99.13;S.pz=1.55;
    S.ang=visit.session.mine?1.57:-1.57;
  }
  function connect(session){
    endVisit();
    if(S.rid!=='kubachi')ctx.loadRegion('kubachi','start');
    setView(null);panel('walk',walkBar());S.level='ground';tab='';locate(1);
    const house=session.home,decor=house?.farm||f;
    if(house)view.rebuild(decor,i=>house.bought.includes(i),house);
    visit={online:true,session,decor,roam:true,done:()=>{}};
    standOnline();
    session.start();
  }
  function receive(session,guest,controls,act,done){
    endVisit();
    if(S.rid!=='kubachi')ctx.loadRegion('kubachi','start');
    setView(null);panel('walk',walkBar());S.level='ground';tab='';locate(1);
    const i=session.r.i;
    const decor=session.mine?f:{paint:i%3,layout:i%2,flooring:i%4!==1,upper:false,beds:[0,0],host:i};
    if(!session.mine)view.rebuild(decor,n=>[0,1,2,3,4,6].includes(n)&&n!==i%5,{town:{trust:[0,0,0]}});
    visit={session,guest,controls,act,done,decor};
    guest.root.position.set(98.74-(decor.layout?.94:0),session.r.child?.36:.21,4.35);
    guest.root.rotation.y=Math.PI-.53;
    guest.root.frustumCulled=false;
    for(let i=0;i<18;i++)guest.anim.update(.05,{speed:0,sitting:true,sitPose:'chair',idle:true});
    scene.add(guest.root);sitTogether();
  }
  function locate(n){
    room=n;seat=null;overview=true;clearKeys();S.resetFeet=true;S.manualT=1;
    const x=n===2?-1.35:0,z=n===2?1.39:n===1?.7:-2;
    placeHero(98+x,z,0,0);S.py=n===2?3.47:n===1?.37:.08;
    S.followY=S.py;last='';
  }
  function go(){
    setView(null);panel('walk',walkBar());S.level='ground';locate(0);tab='';rebuild();
    if(!f.harvest&&!f.beds[0])toast('Открой «Двор» и посади овощи на бесплатной грядке.',3450);
  }
  function close(){
    endVisit();
    active=false;seat=null;room=0;tab='';overview=false;last='';hud.hidden=true;
    document.body.classList.remove('in-farm','farm-open','in-room');
  }
  function refreshMoney(){
    const coin=el.querySelector('.coin b');if(coin)coin.textContent=data.silver;
  }
  function change(gain,line,model=false){
    data.silver+=gain;save();if(model)rebuild();refreshMoney();last='';
    if(gain||model)ping();if(line)toast(line,2350);
  }
  const remaining=stamp=>Math.max(0,Math.ceil((stamp-Date.now())/1000));
  function plant(i){
    if(i<0||i>(f.garden?1:0))return;
    if(!f.beds[i]){
      f.beds[i]=Date.now()+(f.well?20000:45000);
      change(0,f.well?'Полили из колодца. Урожай через 20 с':'Посадили! Возвращайся через 45 секунд.');
    }else if(!remaining(f.beds[i])){
      const extra=S.town?.memory?.friend(0);
      f.beds[i]=0;f.veg+=extra?4:3;f.harvest++;
      change(0,extra?'+4 овоща · Семена Расула':'+3 овоща · Можно продать на базаре');
    }
  }
  function milk(){
    if(!f.cow)return;
    if(!f.dairy&&f.veg>0){f.veg--;f.dairy=Date.now()+35000;change(0,'Бурёнка поела. Молоко через 35 с');}
    else if(f.dairy&&!remaining(f.dairy)){f.dairy=0;f.milk+=2;change(0,'+2 кувшина молока');}
  }
  function sleep(){
    if(!f.upper)return;
    const fresh=f.rest!==dayKey();f.rest=dayKey();
    data.town.seconds=Math.ceil(data.town.seconds/156)*156;
    ctx.live.weather.morning();S.dnToggle?.refresh();
    if(fresh)f.veg+=2;
    change(0,fresh?'Доброе утро! В запасе ещё 2 овоща.':'В селе снова утро');
  }
  const grant=()=>data.together?.tea&&data.together.dance&&!f.usedGrant?60:0;
  function build(id){
    const p=projects[id];
    const discount=grant();
    if(!p||f[id]||data.silver<p[1]-discount||p[3]&&!f[p[3]])return;
    if(discount)f.usedGrant=true;
    f[id]=true;
    if(id==='well')f.beds=f.beds.map(v=>v?Math.min(v,Date.now()+20000):0);
    if(id==='flooring')locate(1);else locate(0);
    change(discount-p[1],p[0]+(discount?' · Сэкономили 60 ✦':' · Готово!'),true);
  }
  function sell(id){
    const list={veg:[1,0,22],milk:[0,1,41],pie:[2,1,135],order:[4,2,320]};
    const p=list[id];
    if(!p||f.veg<p[0]||f.milk<p[1]||(id==='pie'||id==='order')&&!f.wing)return;
    if(id==='order'&&f.lastOrder===dayKey())return;
    if(id==='order')f.lastOrder=dayKey();
    f.veg-=p[0];f.milk-=p[1];f.sold+=p[2];change(p[2],'Продано · +'+p[2]+' серебра');
  }
  function action(id){
    if(visit?.online){
      const session=visit.session;
      if(id==='stand'||id==='dance')standOnline();
      if(id==='tea'){
        if(seat)standOnline();
        else{
          S.px=(session.mine?99.65:98.74)-(visit.decor.layout?.94:0);
          S.pz=4.36;S.ang=Math.PI+(session.mine?.49:-.53);
          seat={h:.98,tea:true};clearKeys();
        }
      }
      session.action(id,!!seat);last='';return;
    }
    if(id==='online'&&S.online&&!visit){close();S.online.click('list');return;}
    if(id==='company'){close();S.town.visits.directory();return;}
    if(visit){
      if(id==='social-walk'){locate(1);visit.roam=true;}
      else if(id==='dismiss')visit.act('bye');
      else if(id==='social-back')sitTogether();
      else if(id.startsWith('social-'))visit.act(id.slice(7));
      refreshMoney();last='';return;
    }
    if(id==='studio'){studio();return;}
    if(id==='souvenir0'||id==='souvenir1'){
      const i=Number(id.slice(-1));
      if(!data.cases?.solved[i])return;
      f[id]=!f[id];change(0,f[id]?'Убрали на хранение':'Подарок в гостиной',true);
    }
    else if(id==='relax'){
      if(seat){locate(room);}
      else if(room===1||room===2&&f.tea){
        tab='';seat={h:room===1?.995:4.035};
        S.px=room===1?99.21+(f.layout?-.94:0):95.43;
        S.pz=room===1?4.39:-1.23;S.ang=Math.PI;
        toast(room===1?'Время пить чай':'Чай на балконе · Нажми «Встать» или начни движение',2600);
      }
    }
    else if(id==='layout'){
      f.layout=!f.layout;locate(1);change(0,'Гостиная обновлена',true);
    }
    else if(id==='enter'){locate(1);tab='';}
    else if(id==='exit'){locate(0);tab='';}
    else if(id==='up'&&f.upper){locate(2);tab='';}
    else if(id==='down'){locate(1);tab='';}
    else if(id==='sit'&&f.balcony){locate(2);S.px=98;S.pz=-1.24;S.ang=Math.PI;tab='';}
    else if(id==='outside'){tab='';overview=!overview;S.camInit=false;S.yaw=0;}
    else if(id==='rest')sleep();
    else if(id==='dismiss')tab='';
    else if(id==='pet'&&data.stories?.wins?.[5]){
      petUntil=t+8;tab='';
      if(f.catGift!==dayKey()){
        f.catGift=dayKey();change(25,'Рыжик выкопал у крыльца старую монету. +25 ✦');
      }else toast('Рыжик мурлычет и трётся о ноги.');
    }
    else if(id==='milk')milk();
    else if(id==='rent'&&f.cash>0){const total=f.cash;f.cash=0;change(total,'За ночлег · +'+total+' серебра');}
    else if(tabs[id]){
      tab=tab===id?'':id;
      if(tab==='decor'&&room!==1)locate(1);
      if(tab==='field'&&room)locate(0);
      if(tab==='build'&&room)locate(0);
      if(tab==='trade'&&f.wing)locate(1);
    }else if(id.startsWith('bed'))plant(+id.slice(3));
    else if(id.startsWith('set'))build(id.slice(3));
    else if(id.startsWith('sell'))sell(id.slice(4));
    else if(id.startsWith('style')){
      const n=+id.slice(5);
      if(n>=0&&n<3){f.paint=n;change(0,'Новый цвет ставней, стен и обивки',true);}
    }else if(id.startsWith('item')){
      const i=+id.slice(4);if(!items[i])return;
      if(data.bought.includes(i)){
        if(owned(i))f.hidden.push(i);else f.hidden=f.hidden.filter(k=>k!==i);
        change(0,owned(i)?'Предмет на месте':'Убрали на хранение',true);
      }else if(data.silver>=items[i][1]){
        data.bought.push(i);change(-items[i][1],items[i][0]+' · В гостиной',true);
      }
    }
    clearKeys();last='';draw();
  }
  const button=(id,line,cls='',off=false)=>'<button class="'+cls+'" data-farm="'+id+'" '+(off?'disabled':'')+'>'+line+'</button>';
  function line(id,title,sub,tag,disabled=false){
    return button(id,'<span>'+title+'<small>'+sub+'</small></span><b>'+tag+'</b>','farm-line',disabled);
  }
  const bedLabel=i=>!f.beds[i]?'Посадить':remaining(f.beds[i])?remaining(f.beds[i])+' с':'Собрать';
  function objective(){
    if(!f.harvest)return !f.beds[0]?'Посади овощи на первой грядке':remaining(f.beds[0])?'До первого урожая '+remaining(f.beds[0])+' с':'Собери первый урожай';
    if(!f.sold)return f.veg?'Открой базар и продай овощи':'Собери овощи для продажи';
    if(!f.garden)return data.silver>=110?'Стройка · Добавь вторую грядку':'Накопи 110 ✦ на вторую грядку';
    if(!f.well)return 'Построй колодец для полива';
    if(!f.cow)return 'Купи Бурёнку и оставь овощ на корм';
    if(!f.wing)return 'Пристрой кухню для заказов';
    if(!f.upper)return 'Построй спальню для гостей';
    if(!f.balcony)return 'Добавь балкон к спальне';
    return 'Доход от продаж · '+f.sold+' ✦';
  }
  function content(){
    if(tab==='field'){
      let a='';
      for(let i=0;i<(f.garden?2:1);i++)a+=line('bed'+i,'Грядка '+(i+1),'Семена бесплатно · 3 овоща',bedLabel(i),!!remaining(f.beds[i]));
      if(data.stories?.wins?.[5])a+=line('pet','Рыжик','Тот самый котёнок с обочины','Позвать');
      if(f.cow)a+=line('milk','Бурёнка',f.dairy?'Будет 2 кувшина молока':'Нужен 1 овощ',f.dairy?(remaining(f.dairy)?remaining(f.dairy)+' с':'Подоить'):'Покормить',!!remaining(f.dairy)||!f.dairy&&!f.veg);
      if(S.online)a+=line('online','Друзья в Telegram','Встретиться в гостиной','Позвать');
      a+=line('build','Строительство','Грядки, колодец, корова, этажи','Открыть');
      return a;
    }
    if(tab==='build')return Object.entries(projects).map(([id,[label,price,note,need]])=>{
      const locked=need&&!f[need];
      price-=grant();
      if(grant()&&!f[id])note+=' · Скидка 60 ✦';
      return line('set'+id,label,locked?'Сначала — '+projects[need][0].toLowerCase():note,
        f[id]?'✓':price+' ✦',f[id]||locked||data.silver<price);
    }).join('');
    if(tab==='decor')return '<div class="farm-swatches">'+['Бирюза','Вишня','Индиго'].map((n,i)=>button('style'+i,n,f.paint===i?'chosen':'')).join('')+'</div>'+
      line('layout','Переставить мебель',f.layout?'Диван в центре':'Диван у окна','Сменить')+
      ['Серебряная башня','Картина с горами'].map((name,i)=>line('souvenir'+i,name,
        data.cases?.solved[i]?'Подарок за расследование':'Раскрой дело «'+KubachiMystery.titles[i]+'»',
        !data.cases?.solved[i]?'Закрыто':f['souvenir'+i]?'Вернуть':'Убрать',!data.cases?.solved[i])).join('')+
      items.map(([n,c],i)=>line('item'+i,n,data.bought.includes(i)?owned(i)?'В комнате':'На хранении':'Для гостиной',
        data.bought.includes(i)?owned(i)?'Убрать':'Вернуть':c+' ✦',!data.bought.includes(i)&&data.silver<c)).join('')+line('studio','Коллекция','Подарки соседей и награды','Смотреть');
    return line('sellveg','Свежие овощи','Продать 1 овощ','+22 ✦',f.veg<1)+line('sellmilk','Молоко','Продать 1 кувшин','+41 ✦',f.milk<1)+
      line('sellpie','Приготовить чуду',f.wing?'2 овоща и 1 молоко':'Нужна кухня','+135 ✦',!f.wing||f.veg<2||!f.milk)+
      line('sellorder','Заказ для свадьбы',!f.wing?'Нужна кухня':f.lastOrder===dayKey()?'Новый заказ завтра':'4 овоща и 2 молока · раз в день','+320 ✦',!f.wing||f.veg<4||f.milk<2||f.lastOrder===dayKey())+
      line('rent','Ночлег гостей',f.upper?'После дел в селе · '+(f.tea?60:40)+' ✦':'Нужен второй этаж','Забрать '+f.cash+' ✦',!f.cash);
  }
  function draw(){
    if(!active)return;
    if(visit){
      document.body.classList.toggle('at-tea',!visit.roam);
      document.body.classList.add('in-room');
      if(visit.online){
        const html=visit.session.controls(button,!!seat);
        if(last!==html)hud.innerHTML=last=html;
        return;
      }
      if(!last)hud.innerHTML=visit.roam?'<div class="farm-rooms">'+button('social-back','К столу','chosen')+button('social-bye','Попрощаться')+'</div>':visit.controls();
      last='visit';return;
    }
    const veranda=room===2&&f.tea&&S.pz<-.47;
    const key=[room,tab,overview,veranda,bedLabel(0),bedLabel(1),remaining(f.dairy),data.silver,f.veg,f.milk,f.cash].join('/');
    if(last===key)return;last=key;
    const old=hud.querySelector('.farm-list'),scroll=old?.scrollTop||0,prev=old?.dataset.tab;
    document.body.classList.toggle('farm-open',!!tab);document.body.classList.toggle('in-room',!!room||overview);
    const nav=Object.entries(tabs).map(([k,v])=>button(k,KubachiShell.icon(k)+v,tab===k?'chosen':'')).join('');
    const rooms=seat?button('relax','Встать','chosen'):room?button('exit','Во двор')+(room===2?button('down','Вниз')+button('rest','Спать')+(veranda?button('relax','Чай','chosen'):f.balcony?button('sit','Балкон'):''):(f.upper?button('up','Наверх'):'')+button('relax','Сесть')):
      button('enter','В дом','chosen')+button('outside',overview?'Гулять':'Обзор');
    hud.innerHTML='<div class="farm-rooms">'+rooms+(room===1&&!seat?button('company','Позвать гостей'):'')+'</div><nav>'+nav+'</nav>'+
      (tab?'<article><header><div><small>Мой дом</small><strong>'+tabs[tab]+'</strong></div>'+button('dismiss','×')+'</header>'+
        '<div class="farm-store"><span>Овощи <b>'+f.veg+'</b></span><span>Молоко <b>'+f.milk+'</b></span><span>Касса <b>'+f.cash+' ✦</b></span></div>'+
        '<div class="farm-goal">'+objective()+'</div><div class="farm-list" data-tab="'+tab+'">'+content()+'</div></article>':'');
    if(prev===tab&&tab)hud.querySelector('.farm-list').scrollTop=scroll;
  }
  hud.onclick=e=>{const id=e.target.closest('button')?.dataset.farm;if(id)action(id);};
  function nearest(cand){
    if(!active||tab)return;
    if(visit){
      if(visit.online)return;
      if(visit.roam)cand('farm','social-back',99.08-(visit.decor.layout?.94:0),S.py,3.18,1.66,'Сесть за чай');
      return;
    }
    const spot=(x,z,id,name,r=1.53)=>cand('farm',id,x+98,S.py,z,r,name);
    if(room){
      if(seat){cand('farm','relax',S.px,S.py,S.pz,1,'Встать');return;}
      spot(0,.03,'exit','Выйти во двор',1.03);
      if(room===1){
        if(f.upper)spot(-3.35,.64,'up','В спальню',1.8);
        if(f.wing)spot(-5,3,'trade','Готовить чуду',2);
        spot(1.06-(f.layout?.94:0),3.12,'relax','Сесть за чай');
      }else{
        if(f.tea)spot(-2.57,-1.08,'relax','Чай на балконе',2.12);
        spot(-2.62,1.17,'down','В гостиную');spot(1.7,3.1,'rest','Лечь спать',2.32);
      }
      return;
    }
    if(kitten?.root.visible)spot(kitten.root.position.x,kitten.root.position.z,'pet','Погладить Рыжика',1.51);
    spot(0,-.68,'enter','Войти домой',2.24);
    for(let i=0;i<(f.garden?2:1);i++)spot(-3.49-i*2.53,-4.15,'bed'+i,bedLabel(i)+' · Грядка '+(i+1),2.16);
    if(f.cow)spot(5.78,-3.95,'milk',f.dairy?remaining(f.dairy)?'Молоко · '+remaining(f.dairy)+' с':'Подоить':'Покормить',2.2);
    if(f.well)spot(3.42,-4.68,'field','Колодец · Полив',1.9);
  }
  function move(dir,dt){
    if(tab||visit&&!visit.roam||!dir||!dt){S.vx=S.vz=0;return;}
    if(seat){if(visit?.online)action('stand');else locate(room);return;}
    const furniture=visit?.decor||f;
    const v=3.65*dir[2],minX=room===1&&furniture.wing?-6.73:-3.8;
    const valid=(x,z)=>{
      if(visit?.online&&visit.session.blocked(x+98,z))return false;
      if(x<minX||x>3.84||z>5.03||z<(room===2&&f.balcony?-1.98:.19))return false;
      const shift=furniture.layout?.94:0;
      if(visit&&!visit.online&&!visit.session.mine)return !(x>2.74&&z>1&&z<3.68||x>-.18-shift&&x<2.5-shift&&z>3.9||Math.hypot(x-1.08+shift,z-3.18)<.78);
      const owns=visit?.session.home?i=>visit.session.home.bought.includes(i):owned;
      if(room===1)return !(x>2.74&&z>1&&z<3.68||x>-.18-shift&&x<2.5-shift&&z>3.9||x< -5.25&&z>1.35||Math.hypot(x-1.08+shift,z-3.18)<.78||furniture.upper&&x< -2.59&&x> -4.12&&z<4.23||owns(7)&&Math.abs(x+(furniture.upper?1.65:3.32))<.82&&Math.abs(z-(furniture.layout?1.05:3.1))<.8||owns(5)&&Math.abs(x+(furniture.upper?1.65:2.93))<.78&&Math.abs(z-(furniture.layout?3.1:1.05))<.58);
      if(f.balcony&&z<.19){
        if(z>-.74&&Math.abs(x)>.67)return false;
        if(f.tea&&(x< -1.14||Math.hypot(x-1.96,z+1.46)<.86))return false;
      }
      return !(x>.21&&x<3.32&&z>1.29||x< -2.51&&z>3.97);
    };
    const x=S.px-98,z=S.pz,nx=x+dir[0]*v*dt,nz=z+dir[1]*v*dt;
    if(valid(nx,z))S.px=98+nx;
    if(valid(S.px-98,nz))S.pz=nz;
    S.vx=(S.px-98-x)/dt;S.vz=(S.pz-z)/dt;
  }
  let kitten,petUntil=0;
  function yardCat(dt){
    if(!data.stories?.wins?.[5]||!S.cast)return;
    if(!kitten){
      kitten=S.cast.animal('roof_cat');kitten.root.name='yard:Рыжик';
      kitten.root.position.set(1.53,.051,-3.03);
    }
    const {root,legs,head,tail}=kitten,p=root.position;
    if(!root.parent)view.root.add(root);
    root.visible=!room&&Math.hypot(S.px-98,S.pz)<27;
    if(!root.visible)return;
    const happy=petUntil>t,dx=S.px-98-p.x,dz=S.pz-p.z;
    const u=happy?.68:1.64,v=happy?-2.34:-3.32-1.63*Math.sin(.74*t);
    const len=Math.hypot(u-p.x,v-p.z);
    const step=Math.min(1,dt*(happy?2:1.2)/Math.max(.001,len));
    root.rotation.y=len>.13?Math.atan2(u-p.x,v-p.z):Math.atan2(dx,dz);
    p.x+=(u-p.x)*step;p.z+=(v-p.z)*step;
    p.y=(p.x<1?.094:.054)+(happy?.037*Math.max(0,Math.sin(7*t)):0);
    legs.forEach((l,i)=>l.rotation.x=(i===1||i===2?1:-1)*(len>.03?.4:0)*Math.sin(12*t));
    head.rotation.x=happy?-.36:.21*Math.sin(2*t);
    head.rotation.z=happy?.29*Math.sin(t*3):0;
    tail.rotation.z=.54*Math.sin(t*(happy?6:2.6));
  }
  function tick(dt){
    t+=dt;
    view.root.visible=S.rid==='kubachi'&&Math.hypot(S.px-98,S.pz)<130;
    const now=S.rid==='kubachi'&&mode()==='walk'&&!S.course&&S.mode==='walk'&&!S.busy&&!S.sport&&!S.paused&&!S.view&&!S.sitting&&!S.roofs.active&&(room||plot(S.px,S.pz));
    if(!now&&active&&!S.paused)close();
    if(now&&!active){active=true;hud.hidden=false;document.body.classList.add('in-farm');last='';}
    if(view.root.visible){view.update(visit?.decor||f,room,t);if(!visit)yardCat(dt);}
    if(visit?.online)visit.session.tick(dt);
    else if(visit){
      visit.guest.anim.update(dt,{speed:0,sitting:true,sitPose:'chair',idle:true});
      const head=visit.guest.anim.bones.head;
      head.rotation.y=-.38+.065*Math.cos(t*.91);
      head.rotation.x=-.09+.065*Math.sin(t*2.6);
      if(!visit.roam){
        const hand=visit.guest.anim.bones.forearm_L;
        const gesture=Math.max(0,Math.cos(t*1.63))**4;
        hand.rotation.x-=.16+.53*gesture;
        hand.rotation.z-=.21;
      }
    }
    if(!active||S.paused)return;
    if(t>=refreshAt||!last){draw();refreshAt=t+.25;}
    if(!room&&!overview&&!tab)return;
    const portrait=innerWidth<780&&innerHeight>510;
    if(visit?.online&&visit.session.closeup){
      const tea=visit.session.closeup==='tea',cx=tea?99.21-(visit.decor.layout?.94:0):98;
      const z=tea?4.17:1.58,aspect=innerWidth/innerHeight,span=Math.max(tea?2.85:3.45,(tea?2.65:4.25)/aspect);
      camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-span/2;
      camera.position.set(cx-.48,tea?2.39:2.65,z-4.65);
      camera.lookAt(cx,1.18,z);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();return camera;
    }
    if(visit&&!visit.roam){
      const x=99.21-(visit.decor.layout?.94:0),aspect=innerWidth/innerHeight;
      const span=Math.max(2.91,(portrait?2.36:2.92)/aspect);
      camera.left=-span*aspect/2;camera.right=-camera.left;
      camera.top=span*(portrait?.345:.5);camera.bottom=camera.top-span;
      const cx=x-(portrait?0:Math.min(2,aspect*.53));
      camera.position.set(cx-.51,2.33,.12);camera.lookAt(cx,1.19,4.17);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();return camera;
    }
    const w=innerWidth,h=innerHeight,dx=tab&&!portrait?Math.min(w*.41,370):0,dy=tab&&portrait?h*.44:0;
    const scale=Math.max((room?(room===1&&(visit?.decor||f).wing?15.1:12.45):21.6)/(w-dx),(room?10.4:18.7)/(h-dy));
    camera.left=-(w-dx)*scale/2;camera.right=(w+dx)*scale/2;
    camera.top=(h-dy)*scale/2;camera.bottom=-(h+dy)*scale/2;
    camera.updateProjectionMatrix();
    const x=room===1&&(visit?.decor||f).wing?96.53:98,z=room?(room===2&&f.balcony?1.67:2.53):-.25,y=room===2?4.17:room?1:1.65;
    S.yaw=room?.22:.43;
    camera.position.set(x-25*Math.sin(S.yaw),y+19.7,z-25*Math.cos(S.yaw));
    camera.lookAt(x,y,z);camera.updateMatrixWorld();return camera;
  }
  return {receive,connect,endVisit,rescue:()=>visit?.online?action('stand'):visit?sitTogether():locate(room),get root(){return view.root;},go,action,close,tick,plot,map,nearest,move,earn(){if(f.upper)f.cash+=f.tea?60:40;},
    get seat(){return seat;},get goal(){return objective();},get active(){return active;},get room(){return room;},get locked(){return !!tab||!!visit&&!visit.roam;},get custom(){return active&&(room||overview||tab);}};
};
