// A paid shift uses a separate fleet van. Never set minibus here: that flag
// belongs exclusively to the one scheduled shuttle and the theft logic.
window.KubachiShuttleJob=function(ui,desk){
  const {p,world,live,trip,T,html,toast}=ui,{view,request,button,box,note,grid,money}=desk;
  const R=VillageRules,stops=R.vanStops,now=live.clock,empty=[];
  const press=(id,text,on=false,off=false)=>button('work:'+id,text,on,off);
  const own=()=>view()?.rp?.van,near=s=>Math.hypot(s[0]-p.x,s[1]-p.z);
  const target=v=>stops[(v.stop+(v.paid?1:0))%stops.length];
  const waiting=v=>Math.max(0,Math.ceil(((v.queue?.[v.stop]||0)-now())/1000));
  const price=v=>stops[v.stop][5]*R.vanFare;
  const still=u=>Math.abs(u.speed||0)<.35;
  const phrases=['Брат, возле того дерева остановишь?','За двоих передайте, пожалуйста.','Ты куда так летишь, мы же успеваем!','Я же сказал возле синего забора!'];
  const talk=['С базара кто-нибудь мёд взял?','На повороте сумки придержите!','Подвинься чуть-чуть, тут ещё место есть.','Слышал, сегодня у комбината танцы?','Передайте, пожалуйста, сдачу назад.','Ой, красиво сегодня горы видно!'];
  const clothes=[[{hero:3,look:1},{hero:4,look:4}],[{hero:2,look:2}],[{hero:4,look:4}],[{hero:1,look:0},{hero:3,look:1}]];
  let heardPayment,heardDoor,audio,token=0,voiced=0,nextChat=0,phrase=-1,previous,missed=false,fast=false,boarding,nearby,vanishing,opening=false;
  let quote='',until=0;
  function subtitle(text){
    if(!p.lineVan||ui.opened())return toast(text,3400);
    quote=text;until=now()+3600;
  }
  function silence(){
    token++;
    if(audio){audio.pause();audio=null}
  }
  function say(id,speaker='Из салона'){
    const text=typeof id==='number'?phrases[id]:id;
    if(document.hidden)return;
    subtitle(speaker+' · «'+text.replace(/\.$/,'')+'»');
    voiced=now();silence();
    if(ui.muted())return;
    const seq=token;
    const fallback=()=>{
      const synth=window.speechSynthesis;
      if(seq!==token||ui.muted()||document.hidden||!synth||synth.speaking||!window.SpeechSynthesisUtterance)return;
      const line=new SpeechSynthesisUtterance(text);
      line.lang='ru-RU';line.rate=.99;line.volume=.9;
      const voices=synth.getVoices().filter(v=>v.lang.toLowerCase().startsWith('ru'));
      if(voices.length)line.voice=voices[(own()?.stop||0)%voices.length];
      line.onstart=()=>window.EngineSound?.duck?.(.31,Math.min(5,text.length/11));
      synth.speak(line);
    };
    if(typeof id!=='number'||!window.KubachiRiderAudio)return fallback();
    const clip=audio=new Audio('/audio/rider-'+id+'.mp3');
    clip.volume=.88;
    clip.onplaying=()=>window.EngineSound?.duck?.(.3,Math.min(6,clip.duration||4));
    clip.play().catch(fallback);
  }
  function outfit(u,e){
    const v=e?.van;
    u.lineVan=!!(v&&u.car===8&&!u.minibus&&!u.ride&&!u.riding&&!u.stolen);
    u.lineDoor=!!(u.lineVan&&v.door&&still(u));
    u.lineRoster=u.lineVan&&v.paid&&now()-v.paid>1800?clothes[v.stop]:empty;
  }
  function card(w,inPanel=false){
    const show=(key,title,detail,actions)=>({id:'bus'+key,title,detail,actions,ic:'auto',quote:p.lineVan&&now()<until?quote:''});
    if(p.lineVanNearby&&nearby)return show('ride','Маршрутка · '+html(nearby.name),'Дверь открыта · поездка с игроком',press('rideVan','Сесть в салон',true));
    const v=w.van;
    if(!v||p.ride)return;
    if(p.car<0)return show('start','Маршрутчик','Кубачи — Махачкала · '+R.vanFare+' ◈',press('lineCar','Взять ГАЗель',true));
    if(!p.lineVan)return show('park','Маршрутчик','Выйди из машины, чтобы взять ГАЗель');
    const s=stops[v.stop],t=target(v),d=near(t),here=d<6.45,delay=waiting(v);
    const open=!!v.door,ok=still(p),nav=press('vanNav','Маршрут');
    const loading=open&&v.paid&&now()-v.paid<1800;
    const door=press(open?'vanClose':'vanOpen',loading?'Посадка…':open?'Закрыть дверь':'Открыть дверь',open||here,loading||!open&&!ok);
    if(open&&ok&&here&&!v.paid&&!delay){
      const bill=s[6],cost=price(v),change=bill-cost;
      const options=[change+20,change,change-20].sort((a,b)=>Math.sin(a+v.stop)-Math.sin(b+v.stop));
      return show('money'+v.stop,s[4]+' · сдача с '+bill+' ◈',
        s[5]+' × '+R.vanFare+' = '+cost+' ◈　·　Сколько вернуть?',
        options.map(n=>press('vanPay:'+n,n+' ◈')).join('')+press('vanClose','Закрыть'));
    }
    const rival=w.peers.filter(u=>u.van).sort((a,b)=>b.van.score-a.van.score)[0];
    const score=rival?' · Счёт '+v.score+' : '+rival.van.score:'';
    const detail=loading?'Пассажиры садятся':open?(v.paid?'В салоне '+s[5]+' · закрой дверь':delay?'Следующие через '+delay+' с':!here&&d<18?'До посадки ещё '+Math.ceil(d-6)+' м':'Посадка открыта'):
      here?(ok?v.paid?'Высади пассажиров · +'+price(v)+' ◈':delay?'Сосед успел раньше · '+delay+' с':s[4]+' машет у дороги':'Остановись у обочины'):
      (v.paid?'В салоне '+s[5]:'Ждут '+s[5])+' · '+price(v)+' ◈'+score;
    return show(v.stop+(v.paid?'go':'wait'),t[3]+' · '+Math.ceil(d)+' м',detail,
      (here||open||ok?door:'')+(!here?nav:'')+(ok&&!open&&!inPanel?press('vanInfo','Рейс'):''));
  }
  const vanBadge=`<svg viewBox="0 0 310 106" aria-hidden="true">
    <path fill="#9ad4bc" opacity=".16" d="M0 77 66 14l20 20 27-27 44 45 30-24 13 11 36-21 74 49v26H0Z"/>
    <path fill="#d4f5eb" opacity=".56" d="m39 40 27-26 20 20-17-8-6 8-7-4zm47-6 27-27 23 24-21-11-6 6-4-4zm129-4 21-12 24 16-22-6-9 4-7-4z"/>
    <path fill="#122a2c" d="m0 78 26-19 58 16 17-20 77 14 40-13 28 6 30-12 34 23v17H0Z"/>
    <ellipse fill="#081618" opacity=".6" cx="157" cy="92" rx="131" ry="7"/>
    <path fill="#f69c26" stroke="#603c22" stroke-width="1.7" d="M60 84V41q0-14 14-14h117q14 0 20 10l15 20 16 7q5 2 5 11v9Z"/>
    <path fill="#ffcb63" d="M62 37q2-9 12-9h117q12 0 17 8Z"/>
    <g fill="#162d36" stroke="#3b3832" stroke-width="2">
      <rect x="65" y="40" width="30" height="20" rx="3"/>
      <rect x="99" y="40" width="36" height="20" rx="3"/>
      <rect x="140" y="40" width="34" height="20" rx="3"/>
      <path d="M183 40h23l14 18h-37Z"/>
    </g>
    <path fill="#91c4bc" opacity=".4" d="M68 41h17L68 53zm34 0h20l-20 14zm40 0h24l-24 14zm42 0h20l-20 14z"/>
    <path fill="none" stroke="#a56820" d="M137 38v41h40V38m4 0v42h19l20-18M63 69h111"/>
    <path fill="#313337" d="M57 78h193v7H57zm11-13h65v2H68zm103-2h3v6h-3zm13 0h9v2h-9z"/>
    <path fill="#eae6d4" d="M235 65h7l4 6h-8z"/><path fill="#a7332e" d="M60 64h4v10h-4z"/>
    <g fill="#292829" stroke="#12191c" stroke-width="2"><circle cx="99" cy="82" r="12"/><circle cx="218" cy="82" r="12"/></g>
    <g fill="#c9baa3" stroke="#696459" stroke-width="2"><circle cx="99" cy="82" r="6"/><circle cx="218" cy="82" r="6"/></g>
  </svg>`;
  function welcome(w,busy){
    const blocked=busy||w.run||w.role==='taxi'&&w.occupied;
    const old=R.roles[w.role]?.[0];
    const off=p.car>=0||p.inside||p.ride;
    return '<div class="rp-head van-ticket">'+vanBadge+'<div><b>Маршрутчик</b><small>ГАЗель · Кубачи — Махачкала</small></div><strong>'+money(R.vanFare)+'</strong></div>'+
      box('Круг по селу',note(stops.map(s=>s[3]).join(' → '))+
        note('Открой дверь, дай сдачу. При высадке получишь '+money(R.vanFare)+' за пассажира.')+
        note('Друзья могут сесть в салон. В меню «Рейс» есть общая посадка и счёт водителей.'))+
      note(blocked?'Сначала заверши текущее дело.':off?'Начни смену пешком на улице.':old?'Текущая смена «'+old+'» завершится. Прогресс сохранится.':'Оранжевую ГАЗель выдадут на смену.')+
      grid(press('shift:van','Выйти на рейс',true,!!(off||blocked)),press('tab:'+(w.role?'shift':'choose'),w.role?'Моя смена':'Все профессии'));
  }
  function panel(w){
    const v=w.van;if(!v)return '';
    const c=card(w,true),rivals=w.peers.filter(u=>u.van).sort((a,b)=>b.van.score-a.van.score);
    const left=Math.ceil((600000-now()%600000)/1000);
    const board=[['Ты',v.score],...rivals.map(r=>[html(r.name),r.van.score])].sort((a,b)=>b[1]-a[1]);
    return box(c?.title||'Кубачи — Махачкала',note(c?.detail||'Смена водителя')+grid(c?.actions||'')+
      note('Остановись у машущих жителей и открой дверь. Дай сдачу, закрой дверь и отвези их до нужного дома. Оплата после высадки.')+
      note(stops.map(s=>s===target(v)?'<b>'+s[3]+'</b>':s[3]).join(' → ')))+
      box('Попутчики онлайн',note(v.public?'Игроки рядом могут сесть через открытую дверь.':'Друзья из твоей компании могут сесть через открытую дверь. Разреши посадку и другим игрокам поблизости.')+
      press('vanPublic',v.public?'Только своя компания':'Открыть рейс для всех',true,!p.lineVan||!still(p)))+
      box('Кто перевезёт больше · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),note('Группа садится к первому водителю. На остановке новые пассажиры каждые 20 секунд.')+
      board.slice(0,6).map(([name,n],i)=>note((i+1)+'. '+name+' · '+n+' чел.')).join(''));
  }
  function guide(v){
    const [x,z,,title]=target(v);ui.mark(x,z,title);
  }
  async function ride(){
    const u=nearby;
    if(!u||p.car>=0||p.ride||!ui.allowed())return;
    if(u.partyId&&trip.state){
      if(!ui.boardTaxi(u.partyId))toast('Подойди к открытой двери');
      return;
    }
    if(trip.state)return toast('Для пересадки выйди из текущей компании');
    if(!await request('rp',{cmd:'vanRide',peer:u.pid}))return;
    const invite=view().rp?.rideInvite;
    if(!invite)return;
    try{
      const state=await trip.enter(invite);
      if(!state?.village||!state.hostSeat)return toast('Водитель закончил рейс');
      ui.close();boarding={pid:state.hostSeat,x:p.x,z:p.z,until:now()+4700};
    }catch{toast('Посадка закрыта или все места заняты')}
  }
  async function action(cmd,i){
    if(cmd==='rideVan')return ride();
    const v=own();if(!v)return;
    if(cmd==='vanInfo')return desk.openShift();
    if(cmd==='vanNav')return guide(v);
    if(!p.lineVan||opening)return;
    if(!still(p)&&cmd!=='vanClose')return toast('Полностью останови маршрутку');
    opening=true;
    try{
      if(cmd==='vanPublic'){
        try{
          const invite=v.public?'':await desk.host();
          if(await request('rp',{cmd,invite})){
            ui.close();toast(invite?'На остановке соседи смогут сесть в салон':'Посадка для своей компании');
          }
        }catch{toast('Для общего рейса стань ведущим компании')}
        return;
      }
      const s=stops[v.stop];
      if(cmd==='vanPay'){
        if(Number(i)!==s[6]-price(v))return subtitle('Проверь сдачу. Из '+s[6]+' вычти '+price(v)+' ◈');
        if(await request('rp',{cmd,index:Number(i)})){
          guide(own());
          say(v.stop===1?0:s[7],s[4]);
          nextChat=now()+7000;
        }
        return;
      }
      if(cmd!=='vanOpen'&&cmd!=='vanClose')return;
      const open=cmd==='vanOpen';
      if(!await request('rp',{cmd:'vanDoor',open}))return;
      const fresh=own();if(!fresh)return;
      if(ui.opened()==='villageClub')ui.close();
      if(open&&v.paid&&!fresh.paid){
        vanishing={i:v.stop,start:now(),to:fresh.stop,x:p.x-1.16*Math.sin(p.a),z:p.z+1.16*Math.cos(p.a)};
        silence();subtitle('Высадка · +'+money(price(v))+'　·　Доставлено '+fresh.score);
        guide(fresh);
      }else if(open&&near(s)<6.45&&!v.paid&&!waiting(v)){
        say(s[5]===2?1:'Один билет, пожалуйста.',s[4]);
      }else if(!open&&fresh.paid)guide(fresh);
    }finally{opening=false}
  }
  // Kerb in the +Z side-door frame. Stop bearings come from the shuttle trace.
  function kerb(s,i=0,d=s===stops[1]?2.92:3.38){
    const c=Math.cos(s[2]),b=Math.sin(s[2]);
    return [s[0]-d*b+i*c,s[1]+d*c+i*b];
  }
  let fence;
  function scenery(){
    const [x,z]=kerb(stops[1],2,3.98);
    fence=KubachiRoadArt.batch(T,world.scene,'bus-stop-fence',box=>{
      for(let k=-2;k<=2;k++)box(0x91806a,k,.45,0,.135,2.43,.14);
      for(const y of [.15,1.14])box(0x455b70,0,y,.09,4,.085,.075);
      for(let j=0;j<28;j++)box([0x306aa0,0x457db3,0x3f79b1][j%3],(j-13.5)*.146,.55,.151,.138,1.93+.05*Math.sin(j),.057);
      box(0xc5c6b8,0,1.525,.14,4.1,.04,.14);
    });
    fence.position.set(x,0,z);fence.rotation.y=-stops[1][2];
  }
  function crowd(v,t,bus){
    const group=p.lineWalkers??=[];group.length=0;
    for(let i=0;i<stops.length;i++){
      const s=stops[i];
      if(near(s)>64)continue;
      const moving=i===v.stop&&v.paid&&t-v.paid<1800;
      if(!moving&&((i===v.stop&&v.paid)||v.queue?.[i]>t))continue;
      clothes[i].forEach((look,k)=>{
        const [x,z]=kerb(s,k?1.14:.18);
        const u=moving?Math.min(1,Math.max(0,(t-v.paid-k*240)/1520)):0;
        if(u>=1)return;
        const dx=bus.x-1.08*Math.sin(bus.a)-.16*Math.cos(bus.a)-x,dz=bus.z+1.08*Math.cos(bus.a)-.16*Math.sin(bus.a)-z;
        const angle=Math.atan2(dz,dx);
        group.push({...look,car:-1,inside:0,pid:'van-wait-'+i+'-'+k,x:x+u*dx,z:z+u*dz,a:angle,speed:moving?1.6:0,
          liveWave:!k&&!moving&&near(s)>7&&near(s)<46});
      });
    }
    const out=vanishing;
    if(out&&t-out.start<3200){
      const s=stops[out.to];
      clothes[out.i].forEach((look,k)=>{
        const u=Math.min(1,Math.max(0,(t-out.start-440-k*550)/2150));
        if(!u||u===1)return;
        const [x,z]=kerb(s,-3.15+k,3.38-.81*k),dx=x-out.x,dz=z-out.z;
        group.push({...look,pid:'van-out-'+k,car:-1,inside:0,x:out.x+dx*u,z:out.z+dz*u,a:Math.atan2(dz,dx),speed:1.55});
      });
    }else vanishing=null;
  }
  function tick(w){
    const t=now();
    if(boarding){
      if(p.ride||p.car>=0||Math.hypot(p.x-boarding.x,p.z-boarding.z)>.94)boarding=null;
      else if(t>boarding.until){boarding=null;toast('Дождись остановки у открытой двери')}
      else if(ui.boardTaxi(boarding.pid))boarding=null;
    }
    nearby=p.car<0&&!p.ride&&!p.inside&&w.peers.find(u=>{
      if(!u.van?.door||u.car!==8||(!u.partyId&&!u.van.public))return false;
      const q=live.byId(u.pid);
      return q&&still(q)&&Math.hypot(q.x-p.x,q.z-p.z)<3.75;
    });
    p.lineVanNearby=!!nearby;
    outfit(p,w);
    if(audio&&(ui.muted()||audio.ended))silence();
    const v=w.van,host=p.ride&&w.peers.find(u=>u.partyId===p.ride);
    const riding=p.lineVan&&v||host?.van;
    const other=!v&&((host?.van&&host)||nearby||w.peers.find(u=>u.van&&u.car===8&&u.meters!=null&&u.meters<75));
    const bus=v?p.lineVan&&p:other&&live.byId(other.pid);
    if(bus&&!p.inside&&!desk.racing())crowd(v||{...other.van,queue:w.vanQueue},t,bus);
    else p.lineWalkers=null;
    if(bus&&!fence)scenery();
    if(fence){
      const {x,z}=fence.position;
      fence.visible=!!bus&&Math.hypot(p.x-x,p.z-z)<80;
      if(fence.visible)fence.position.y=world.ground(x,z)??0;
    }
    if(host?.van?.door&&!host.van.paid&&!heardDoor&&stops[host.van.stop][5]===2&&near(stops[host.van.stop])<6.45)say(1);
    heardDoor=!!host?.van?.door;
    if(!riding?.paid){
      previous=null;fast=missed=false;
      if(p.ride==='@bus'&&!ui.opened()&&t>=nextChat&&t-voiced>4500){
        nextChat=t+18500+Math.random()*8000;
        phrase=(phrase+1+Math.floor(Math.random()*(talk.length-1)))%talk.length;
        say(talk[phrase]);
      }
      return;
    }
    const driver=p.lineVan?p:live.byId(host.pid);
    if(!driver)return;
    if(host?.van&&heardPayment!==riding.paid&&now()-riding.paid<5200){
      heardPayment=riding.paid;nextChat=t+8000;
      say(riding.stop===1?0:stops[riding.stop][7],stops[riding.stop][4]);
    }
    const d=near(target(riding)),speed=Math.abs(driver.speed||0);
    if(t-voiced>3400){
      if(!fast&&speed>15){fast=true;say(2)}
      else if(!missed&&riding.stop===0&&previous!=null&&previous<7&&d>10){missed=true;say(3)}
      else if(t>=nextChat&&speed>1.5){
        phrase=(phrase+1+Math.floor(Math.random()*(talk.length-1)))%talk.length;
        say(talk[phrase]);nextChat=t+9500+Math.random()*8000;
      }
    }
    previous=previous==null?d:Math.min(previous,d);
  }
  function hide(){
    p.lineVan=p.lineVanNearby=p.lineDoor=false;p.lineWalkers=null;until=0;
    if(fence)fence.visible=false;
    if(audio)silence();
  }
  return {outfit,action,card,welcome,panel,tick,hide,reset(){hide();boarding=nearby=vanishing=previous=null;opening=missed=fast=false}};
};
