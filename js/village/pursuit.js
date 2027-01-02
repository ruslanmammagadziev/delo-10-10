// The driver simulates patrols and shares a bounded snapshot. Patrol vehicles take part in the same collision simulation
// as traffic. No borrowed car or transient pursuit state enters the garage.
window.KubachiSearchSeconds=stars=>[0,12,16,23,31,42][stars]||12;
// Shared by the host HUD and remote passengers. The cordon is a minimum
// duration since the alarm, while the sight timer restarts on visual contact.
window.KubachiPursuitLabel=function(s){
  const direction=s.gate?.[2]>0?' →':s.gate?.[2]<0?' ←':'';
  if(s.trap&&s.trap[3]<2.15)return 'Шипы впереди!'+direction;
  if(s.gate&&s.gate[0]>0)return (s.gate[1]?'Пост':'Заслон')+' · '+s.gate[0]+' м'+direction;
  if(s.diversion>0)return 'Ложный след';
  const search=Math.max(0,Math.ceil(window.KubachiSearchSeconds(s.level)-s.hidden));
  if(s.cordon>search){
    const n=Math.ceil(s.cordon);
    return (s.hidden>.75?'Облава':'Перехват')+' · '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  }
  if(s.hidden>.75)return 'Ищут · '+search+' с';
  return '';
};

// One pool per situation. Save indices only, with an in-memory fallback for
// WebViews where storage is unavailable. Keep stable cue IDs for passengers.
function KubachiPatrolDeck(bank){
  const decks=new Map();
  let lastOpening,storageFailed=false;
  const opening=s=>s?.toLowerCase().match(/^[а-яё]+/)?.[0];
  function pick(key,lines,freshFrom=0){
    if(!lines?.length)return;
    const slot='kb.patrol.2.'+key;
    let deck=decks.get(key);
    if(!deck)try{deck=JSON.parse(localStorage.getItem(slot)??'null')}catch{}
    if(!deck||typeof deck!=='object'||Array.isArray(deck))deck={};
    const i=window.KubachiPatrolDraw(deck,lines.length,{
      freshFrom,avoid:j=>lastOpening&&opening(lines[j])===lastOpening
    });
    lastOpening=opening(lines[i]);
    decks.set(key,deck);
    if(!storageFailed)try{localStorage.setItem(slot,JSON.stringify(deck))}catch{storageFailed=true}
    return i;
  }
  function draw(key){
    if(!Object.hasOwn(bank,key))return;
    const lines=bank[key],fresh=window.KubachiPatrolLines?.[key]?.length||0;
    const i=pick(key,lines,fresh?lines.length-fresh:0);
    if(i!=null)return key+(i||'');
  }
  draw.pick=(key,lines,freshFrom)=>lines[pick(key,lines,freshFrom)];
  return draw;
}
window.KubachiPatrolDeck=KubachiPatrolDeck;

// Only mix lines that describe the current action. Prefer the most specific
// topic on a change of pace, then vary it while the chase continues.
function KubachiPatrolTopic(p,level,first,atPost,last,random=Math.random){
  const speed=Math.abs(p.speed||0);
  if(speed<=1.1)return 'idle';
  if(p.car<0)return speed<3?'walk':'foot';
  const flat=!!p.flatMask,fast=speed>10&&!flat;
  const slope=fast&&speed>11&&p.speed>0&&p.roadPitch<-.095;
  if(first){
    if(p.patrolRide)return 'siren';
    if(flat)return 'flat';
    if(slope)return 'slope';
    if(atPost)return 'post';
    if(speed<3)return 'slow';
    return fast?'run':'first';
  }
  const pool=[['drive',3],['car',3]];
  if(speed<3)pool.push(['slow',10]);
  if(fast)pool.push(['run',6]);
  if(slope)pool.push(['slope',15]);
  if(flat)pool.push(['flat',8]);
  if(p.patrolRide)pool.push(['siren',7]);
  if(level>=3)pool.push(['help',3]);
  if(atPost&&speed<8)pool.push(['post',8]);
  else if(!flat)pool.push(['first',1.5]);
  const options=pool.filter(([k])=>k!==last);
  let ticket=random()*options.reduce((sum,[,weight])=>sum+weight,0);
  for(const [topic,weight] of options)if((ticket-=weight)<0)return topic;
  return options[0][0];
}

// Index the actual map once. The rolling cordon follows connected road segments,
// including hairpins. At junctions prefer the through road, not a nearby roof.
function KubachiRadioRoads(roads){
  const cells=new Map(),nodes=new Map();
  const key=(x,z)=>Math.floor(x/32)*2048+Math.floor(z/32);
  function point(x,z){
    const k=x+','+z;
    if(!nodes.has(k))nodes.set(k,{x,z,links:[]});
    return nodes.get(k);
  }
  for(const [x,z,X,Z] of roads||[]){
    const length=Math.hypot(X-x,Z-z);if(length<.05)continue;
    const a=point(x,z),b=point(X,Z),u=(X-x)/length,v=(Z-z)/length;
    const edge={a,b,u,v,length};
    a.links.push(edge);b.links.push(edge);
    const n=Math.ceil(length/20);
    for(let i=0;i<=n;i++){
      const k=key(x+(X-x)*i/n,z+(Z-z)*i/n);
      if(!cells.has(k))cells.set(k,new Set());
      cells.get(k).add(edge);
    }
  }
  function nearest(x,z,yaw,reach=10){
    let best=Infinity,result;
    const k=key(x,z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const bucket=cells.get(k+2048*i+j);if(!bucket)continue;
      for(const edge of bucket){
        const {a,u,v,length}=edge;
        const t=Math.max(0,Math.min(length,(x-a.x)*u+(z-a.z)*v));
        const X=a.x+u*t,Z=a.z+v*t,d=Math.hypot(X-x,Z-z);
        if(d>reach)continue;
        const dot=yaw==null?1:u*Math.cos(yaw)+v*Math.sin(yaw);
        const score=d+(1-Math.abs(dot))*5;
        if(score>=best)continue;
        best=score;result={edge,x:X,z:Z,t,d,dir:dot>=0?1:-1};
      }
    }
    return result;
  }
  function ahead(origin,meters){
    let {edge,dir,t}=origin;
    for(let i=0;i<64;i++){
      const {a,b,u,v,length}=edge;
      const left=dir>0?length-t:t;
      if(meters<=left){
        t+=dir*meters;
        return {x:a.x+t*u,z:a.z+t*v,a:Math.atan2(dir*v,dir*u)};
      }
      meters-=left;
      const node=dir>0?b:a;
      let best=-.8,pick;
      for(const next of node.links){
        if(next===edge)continue;
        const sign=next.a===node?1:-1;
        const score=(next.u*u+next.v*v)*sign*dir;
        if(score>best){best=score;pick=next}
      }
      if(!pick)return;
      edge=pick;dir=edge.a===node?1:-1;t=dir>0?0:edge.length;
    }
  }
  return {nearest,ahead};
}
window.KubachiPursuit=function(world,p,motion,notify,caught){
  const {abs,hypot,sin,cos,atan2,PI,min,max}=Math;
  const clamp=(x,a,b)=>max(a,min(b,x)),wrap=a=>atan2(sin(a),cos(a));
  const distance=q=>hypot(p.x-q.x,p.z-q.z);
  const titles=['','Пеший патруль','УАЗ на хвосте','Перехват','Шипы на дороге','Блокада'];
  const beat=[],units=[],trail=[],bystanders=[];
  let level=0,hidden=0,arrest=0,diversion=0,next=0,time=0,lastRam=-10,dispatch=0,nearest='',serial=0;
  const rank=()=>level;
  const lastSeen={x:0,z:0};
  const searchTime=()=>window.KubachiSearchSeconds(level);
  const sight=c=>c.car<0?44:[0,32,56,64,78,94][level];
  // Remember the last observed heading. Searching units must not track a
  // player who turned off the road behind a wall.
  let heading=0,pace=0;
  function remember(q){
    lastSeen.x=q.x;lastSeen.z=q.z;
    heading=q.a+(q.speed<0?PI:0);pace=min(abs(q.speed||0),30);
  }
  let crimeAt=-10,crimeKind='',sweep=0,incident=null;
  function distract(){
    if(!level)return;
    diversion=3.2;
    notify('Ложный след · патруль сбавил ход');
  }
  // A report can put a road team on an exit, but cannot reset the loss
  // timer. Only an officer with a sight line can reacquire the suspect.
  let roads;
  const network=()=>roads??=KubachiRadioRoads(world.atlas.roads);
  let cordon=0,post=null,wave=0,postAt=0,alarmAt=0;
  const secondsLeft=()=>max(0,cordon-time);
  function releasePost(){
    if(!post)return;
    const {van,officer}=post;
    van.door=0;van.nav=0;van.departing=true;
    if(officer&&officer.exit>.5){
      officer.signal=0;
      // Finish on the verge, out of the path of the accelerating van.
      officer.exit=1;officer.throwing=0;officer.speed=0;officer.life=4;
      bystanders.push(officer);
    }
    post=null;
  }
  function ram(){if(time-lastRam>3){lastRam=time;raise('Таран патруля')}}
  function patrol(x,z,a,index,speed,idle=false){
    const foot=index===0,type=foot?'officer':'uaz',id=++serial;
    const u=foot?{x,z,a,car:-1,inside:0,speed:0}:motion.spawn(5000+id,x,z,a,7,speed);
    Object.assign(u,{idle,police:type,pid:'patrol'+id,index,look:2,paint:0,age:0,stuck:0,reverse:0,nav:0,
      onRam:ram});
    (idle?beat:units).push(u);
    return u;
  }
  function openRoad(){
    if(p.car<0||p.hover||abs(p.speed)<3||diversion>0||!world.atlas.roads?.length)return;
    const yaw=p.a+(p.speed<0?PI:0);
    const spot=network().nearest(p.x,p.z,yaw,8);
    if(!spot)return;
    // A recognisable car on a public road can be reported. Avoid seeing
    // through a building on a parallel alley or using a hidden driveway.
    if(hidden>.8&&(spot.d>4.4||!world.pass({x:spot.x,z:spot.z,a:yaw,car:-1},spot.x,spot.z)||
       !clearPath({x:spot.x,z:spot.z,a:yaw,car:-1},p.x,p.z,6)))return;
    return spot;
  }
  function checkpoint(spot){
    if(!world.orderCar(7))return;
    const run=abs(p.speed),reach=clamp(run*3.8+20,69,106);
    const side=wave%2?1:-1,rolling=wave%3===1;
    for(const length of [reach,reach+10,reach-9,reach-18,reach-27]){
      const q=network().ahead(spot,length);if(!q)continue;
      const U=cos(q.a),V=sin(q.a),d=distance(q);
      if(d>107||d<max(49,run*2.15)||!world.ready(q.x,q.z))continue;
      // Avoid popping up behind the player after a bend was misidentified.
      const yaw=p.a+(p.speed<0?PI:0);
      if((q.x-p.x)*cos(yaw)+(q.z-p.z)*sin(yaw)<d*.32)continue;
      for(const s of [side,-side]){
        // Face incoming traffic. Swing the front corner into one lane and
        // check the opposing lane at all three points before committing.
        const a=wrap(q.a+PI+s*(rolling?.025:.21));
        const x=q.x-s*V*1.24,z=q.z+s*U*1.24;
        const probe={x,z,a,car:7,police:'uaz'};
        if(!world.pass(probe,x,z)||!clearPath(probe,x+cos(a)*3,z+sin(a)*3,3))continue;
        if(motion.traffic().some(b=>hypot(b.x-x,b.z-z)<8))continue;
        const lane={...p,x:q.x,z:q.z,a:q.a,airY:undefined,lift:0};
        const wide=[-3,0,3].every(t=>world.pass(lane,q.x+t*U+s*V*1.41,q.z+t*V-s*U*1.41));
        if(!wide)continue;
        const sign=-s;
        const verge={x,z,a,car:-1};
        if(!rolling&&!world.pass(verge,x-sin(a)*sign*1.95,z+cos(a)*sign*1.95))continue;
        const van=patrol(x,z,a,2,rolling?5:.48);
        post={van,sign,rolling,started:time,tempo:clamp(run/23,1,1.32),from:q,age:0,origin:{x,z},officer:null};
        wave++;postAt=time+(level>=5?7:level>=4?9:12);
        return true;
      }
    }
  }
  function gateInfo(){
    if(!post)return;
    const d=distance(post.van),a=p.a+(p.speed<0?PI:0);
    const front=(post.van.x-p.x)*cos(a)+(post.van.z-p.z)*sin(a);
    if(front>1&&d<108)return [Math.ceil(d),post.rolling?0:1,post.sign];
  }
  function holdPost(dt){
    if(!post)return;
    const {van:c,origin,sign,rolling}=post;
    const d=distance(c),t=time-post.started;
    if(!units.includes(c)||d>110||p.inside||t>12||c.hit||hypot(c.x-origin.x,c.z-origin.z)>(rolling?27:2.1)){
      releasePost();return;
    }
    const angle=post.from.a;
    const passed=(p.x-c.x)*cos(angle)+(p.z-c.z)*sin(angle);
    if(passed>9||rolling&&d<12){releasePost();return}
    if(rolling){
      c.order={steer:0,speed:diversion?0:clamp((d-12)*.36,0,6.2)};
      return;
    }
    c.order={steer:0,speed:0};
    if(abs(c.speed)>.5)return;
    const age=post.age+=dt*post.tempo;
    const f=(x,l,h)=>clamp((x-l)/(h-l),0,1);
    c.door=sign*(f(age,0,.36)-f(age,1.13,1.61));
    if(age<.32)return;
    const k=f(age,.32,1.12);
    // Step past the front wing before deploying. The short strip covers
    // the blocked lane only. Keep the checked gap open on the far side.
    const walk=f(age,1.08,2.10);
    const u=.11+2.61*walk,v=sign*(.68+1.04*k-.36*walk);
    const x=c.x+cos(c.a)*u-sin(c.a)*v,z=c.z+sin(c.a)*u+cos(c.a)*v;
    const o=post.officer??={pid:'post'+c.pid,look:2,car:-1,police:'officer',inside:0,x,z,a:c.a};
    if(o.hit||o.bump)return;
    if(o.exit!==1||o.speed||walk<1){
      if(k>.56&&!footPass(o,x,z)){releasePost();return}
      Object.assign(o,{x,z,exit:k,speed:k<1?1.38:walk<1?2.59:0});
    }
    o.a=c.a+sign*PI*.5*(1-k)+wrap(atan2(p.z-o.z,p.x-o.x)-c.a)*k;
    o.signal=age>2.1&&!o.throwing?clamp((age-2.1)*4,0,1):0;
    o.visible=c.visible;
  }
  function raise(reason,minimum=1){
    // One pile-up is a single offence, even if several guests fall at once.
    if(level&&reason===crimeKind&&time-crimeAt<1.65)return;
    if(reason==='Наезд на свадьбе')incident={kind:'wedding',at:time};
    else if(reason==='Наезд'&&!(incident?.kind==='wedding'&&time-incident.at<1.65))incident={kind:'people',at:time};
    crimeKind=reason;crimeAt=time;
    const was=level;
    level=min(max(level+1,minimum),5);hidden=0;next=0;sweep=0;
    // Start the clock only on a fresh alarm. Collisions during a chase
    // never buy another full two minutes of compulsory pursuit.
    if(!was)alarmAt=time;
    if(level>=4)cordon=max(cordon,alarmAt+(level===5?145:120),was<4?time+120:0);
    remember(p);
    if(level>=2)world.orderCar(7);
    notify(reason+' · розыск '+level+' ★');
  }
  function clear(){
    releasePost();cordon=wave=postAt=0;
    lastTopic='';nextTalk=0;incident=null;
    for(const c of units){
      c.idle=true;c.visible=false;c.throwing=0;c.nav=0;c.order={steer:0,speed:0};beat.push(c);
    }
    target='';changeAt=lock=0;said=0;cue=priority='';spoke=lastCut=-20;lost=false;strip=null;cool=0;
    units.length=trail.length=0;
    level=hidden=arrest=diversion=next=dispatch=sweep=0;lastRam=-10;hold=0;nearest='';p.chopper=null;
  }
  function canTake(c,external=false){
    if(!c||c.forSale||!Number.isInteger(c.car)||!world.atlas.garage[c.car]||c.car<0||
       c.police&&(c.police!=='uaz'||c.car!==7)||p.car>=0||p.inside||p.hit||p.climb||p.ride||p.horse||p.action||p.lift>.15||
       c.lift>.16||abs(c.speed)>6.7||!external&&(p.hiddenTraffic?.(c)||!motion.traffic().includes(c)))return false;
    const dx=p.x-c.x,dz=p.z-c.z,car=world.atlas.garage[c.car];
    if(abs(dx*cos(c.a)+dz*sin(c.a))>car[1]/2000+.85||
       abs(dz*cos(c.a)-dx*sin(c.a))>car[2]/2000+1.35)return false;
    if(abs((p.footY??world.ground(p.x,p.z))-(c.roadY??world.ground(c.x,c.z)))>1.18)return false;
    for(let i=1;i<=4;i++)if(!world.pass(p,p.x-dx*i/5,p.z-dz*i/5,undefined,c.pid))return false;
    return true;
  }
  function nearby(){
    let best;
    for(const car of motion.traffic())if(canTake(car)&&(!best||distance(car)<distance(best)))best=car;
    return best;
  }
  function retire(car){
    if(!motion.remove(car))return false;
    if(post?.van===car)releasePost();
    for(const list of [beat,units])if(list.includes(car))list.splice(list.indexOf(car),1);
    return true;
  }
  function take(car,minimum=1,owner,external=false){
    if(!canTake(car,external)||!external&&!retire(car))return false;
    cordon=max(cordon,time+120);
    const a=atan2(car.z-p.z,car.x-p.x);
    const witness=Object.assign(owner||{pid:'owner'+(++serial),look:car.look??2,x:p.x,z:p.z},{car:-1,a,inside:0,speed:0,life:7,action:'talk'});
    if(car.police){
      if(car.vacant){
        raise('Угон патрульного УАЗа',max(4,minimum));return true;
      }
      // Keep the displaced driver in sight. A more distant foot patrol
      // yields its radio slot and continues its route in the same world.
      const regular=units.find(u=>u.index===0);
      if(regular){
        units.splice(units.indexOf(regular),1);
        regular.idle=true;regular.nav=0;beat.push(regular);
      }
      units.push(Object.assign(witness,{police:'officer',index:0,nav:0,age:0,stuck:0,reverse:0,action:'',displaced:true}));
      raise('Угон патрульного УАЗа',max(4,minimum));priority=owner?'':'theft';
    }else{
      if(!car.vacant)bystanders.push(witness);raise('Угон',minimum);
    }
    hold=time+(owner?3.65:0);
    return true;
  }
  function roadblock(c){
    if(c.police||c.onRam)return;
    c.onRam=()=>{if(time-lastRam>4){lastRam=time;raise('Опасное столкновение')}};
  }
  function inDepartureLane(x,z){
    const dx=x+18.8,dz=z-7.58;
    return abs(.8987*dz-.4386*dx)<3.1&&abs(.8987*dx+.4386*dz-9)<18;
  }
  function spawn(type,index,idle=false){
    const foot=type==='officer',car=foot?-1:7;
    if(!foot&&!world.orderCar(7))return;
    const live=!!world.atlas.roads?.length;
    const driving=live&&!foot&&(p.car>=0||p.ride);
    const range=driving?105:live?(idle&&time<2?(foot?18:25):foot?40:index===2?62:48):foot?13:index===2?24:19;
    for(const offset of [0,.36,-.36,.86,-.86,1.46,-1.46,2.19,-2.19,PI]){
      const direction=p.a+(index===2?.12:index===3?1.6:foot&&idle&&time<2?.23:PI)+offset;
      for(const r of [range,range*.72,range*1.4]){
        const bx=p.x+r*cos(direction),bz=p.z+r*sin(direction);
        const point=approach(bx,bz,foot);
        if(live&&!point)continue;
        const {x,z,a}=point||{x:bx,z:bz,a:wrap(direction+PI)};
        const dist=hypot(x-p.x,z-p.z);
        // Do not park an off-duty patrol in the starting lane at the bazaar.
        if(live&&idle&&inDepartureLane(x,z))continue;
        if(dist<range*.68||dist>range*1.54||driving&&(dist<90||dist>130))continue;
        if(live&&(!idle||time>2)&&dist<((x-p.x)*cos(p.a)+(z-p.z)*sin(p.a)>0?51:32))continue;
        if(!world.ready(x,z)||!world.pass({x,z,a,car,police:type},x,z)||
           (foot?occupied(x,z):driver.serviceBus&&hypot(x-driver.serviceBus.x,z-driver.serviceBus.z)<6)||
           [...beat,...units].some(u=>hypot(u.x-x,u.z-z)<6)||motion.traffic().some(u=>hypot(u.x-x,u.z-z)<5))continue;
        if(!foot&&![1.5,3,5].every(d=>world.pass({x,z,a,car,police:type},x+d*cos(a),z+d*sin(a))))continue;
        // Don't place a roadblock directly in a moving driver's braking path.
        if(index===2&&dist<33&&p.car>=0&&(x-p.x)*cos(p.a)+(z-p.z)*sin(p.a)>0&&
           abs((z-p.z)*cos(p.a)-(x-p.x)*sin(p.a))<2.8)continue;
        patrol(x,z,a,index,idle?2:foot?0:level>=3?min(14,max(6,abs(p.speed)*.7)):5,idle);return;
      }
    }
  }
  // Seed the two regulars while the neighbourhood streams in. A call changes
  // their orders, never their position. Only reserve vehicles enter from afar.
  let scan=0;
  function neighbourhood(dt){
    scan-=dt;
    for(let i=beat.length-1;i>=0;i--){
      const c=beat[i];
      if(distance(c)>153||c.car>=0&&!motion.traffic().includes(c)){
        beat.splice(i,1);if(c.car>=0)motion.remove(c);continue;
      }
      if(c.hit||c.heard?.bus||!world.ready(c.x,c.z))continue;
      c.nav-=dt;
      if(c.nav>0)continue;
      c.nav=.42;
      const foot=c.car<0,step=foot?2:6;
      let heading=c.a;
      if(world.atlas.roads?.length){
        const q=approach(c.x+step*cos(c.a),c.z+step*sin(c.a),foot);
        if(q)heading=atan2(q.z-c.z,q.x-c.x);
      }
      const U=cos(heading),V=sin(heading);
      const wait=[p,...motion.traffic()].some(b=>b!==c&&!b.ride&&abs((b.z-c.z)*U-(b.x-c.x)*V)<(foot?1.6:2.2)&&
        (b.x-c.x)*U+(b.z-c.z)*V>0&&hypot(b.x-c.x,b.z-c.z)<step+2);
      const free=!wait&&(!world.atlas.roads?.length||!inDepartureLane(c.x+step*U,c.z+step*V)||inDepartureLane(c.x,c.z))&&clearPath(c,c.x+step*U,c.z+step*V,step,foot);
      if(foot){
        if(!free){c.a+=1.25;c.speed=0}
        else{c.a+=clamp(wrap(heading-c.a),-.33,.33);c.speed=.94}
      }else c.order={speed:free?3.6:0,steer:clamp(wrap(heading-c.a)*1.45,-1,1)};
    }
    for(const c of beat)if(c.car<0&&!c.hit&&!c.heard?.bus&&c.speed){
      const x=c.x+dt*c.speed*cos(c.a),z=c.z+dt*c.speed*sin(c.a);
      if(footPass(c,x,z)){c.x=x;c.z=z}
    }
    if(scan>0||level||p.inside||!world.ready(p.x,p.z))return;
    scan=world.orderCar(7)?2.8:.25;
    for(const i of [0,1])if(!beat.some(c=>c.index===i))spawn(i?'uaz':'officer',i,true);
  }
  // Check the next stretches of the *last reported route*. Dispatching
  // depends on where a car could have gone. Distance to the player only
  // controls streaming. Turning off the route really does fool this team.
  function roadSweep(){
    if(!secondsLeft()||level<3||!world.atlas.roads?.length||diversion>0||pace<3||!world.orderCar(7))return;
    const slot=[1,3].find(i=>(i===1||level>=4)&&!units.some(c=>c.index===i));
    if(!slot)return;
    const net=network(),start=net.nearest(lastSeen.x,lastSeen.z,heading,12);
    if(!start)return;
    for(const offset of slot===1?[79,96,-63]:[-65,-81,88]){
      const meters=pace*hidden+offset;
      if(meters<16)continue;
      const q=net.ahead(start,meters);if(!q)continue;
      const d=distance(q);
      if(d<56||d>106||!world.ready(q.x,q.z))continue;
      const a=wrap(q.a+(offset>0?PI:0)),u=cos(a),v=sin(a),x=q.x-1.24*v,z=q.z+1.24*u;
      if(motion.traffic().some(b=>hypot(b.x-x,b.z-z)<8))continue;
      const probe={x,z,a,car:7,police:'uaz'};
      if(!world.pass(probe,x,z)||!clearPath(probe,x+5*u,z+5*v,5))continue;
      const c=patrol(x,z,a,slot,offset>0?7:13);
      c.sweeping=true;return;
    }
  }
  // Search parties cover road sectors even if the projected exit was wrong.
  // Pick two fixed streets per loaded district, independent of the hidden
  // driver's heading and position inside it. They need visual contact again.
  function sectorSweep(){
    if(level<3||hidden<4||!world.atlas.roads?.length||diversion>0||!world.orderCar(7))return;
    const slot=[3,1].find(i=>(i===1||level>=4)&&!units.some(c=>c.index===i));
    if(!slot)return;
    const net=network(),X=Math.round(p.x/64)*64,Z=Math.round(p.z/64)*64;
    const phase=Math.floor(time/15)+Math.round(X/64)+Math.round(Z/64)+slot;
    for(let i=0;i<12;i++){
      const yaw=(phase+i*5)*PI/6;
      const q=net.nearest(X+cos(yaw)*77,Z+sin(yaw)*77,null,21);
      if(!q||distance(q)<57||distance(q)>104||!world.ready(q.x,q.z))continue;
      const {u,v}=q.edge;
      const dir=u*(X-q.x)+v*(Z-q.z)<0?-1:1;
      const a=atan2(dir*v,dir*u),x=q.x-1.25*dir*v,z=q.z+1.25*dir*u;
      if(motion.traffic().some(b=>hypot(b.x-x,b.z-z)<10))continue;
      const probe={x,z,a,car:7,police:'uaz'};
      if(!world.pass(probe,x,z)||!clearPath(probe,x+dir*6*u,z+dir*6*v,6))continue;
      patrol(x,z,a,slot,7).sweeping=true;
      break;
    }
  }
  function dispatchUnits(dt){
    next-=dt;
    if(next>0||p.inside||p.climb)return;
    next=.56;
    const road=level>=3&&(hidden<=3||secondsLeft()>0)?openRoad():null;
    if((hidden>3||hidden>.25&&!units.length&&!p.inside&&distance(lastSeen)>105)&&!road){
      const before=units.length;
      roadSweep();
      if(units.length===before)sectorSweep();
      return;
    }
    const high=level>=4;
    // A late plate report summons a reserve on the public road. Never
    // redirect an existing search car to the hidden player's coordinates.
    if(road&&!post&&time>=postAt&&!units.some(c=>c.index===2)){
      if(checkpoint(road))return;
      postAt=time+1.25;
    }
    for(const i of (level===1?[0]:level===2?[1,0]:high?[1,3,0,2]:[1,0,2])){
      if(units.some(c=>c.index===i))continue;
      if(i===2&&world.atlas.roads?.length||i===0&&hidden>3)continue;
      const pick=beat.find(c=>c.index===i);
      if(pick){
        beat.splice(beat.indexOf(pick),1);
        Object.assign(pick,{nav:0,departing:false,sweeping:false,visible:false,idle:false,age:0,stuck:0,reverse:0});
        units.push(pick);continue;
      }
      const size=units.length;
      spawn(i?'uaz':'officer',i);
      if(units.length>size)return;
    }
  }
  // The scheduled bus has its own timetable and is not in motion.traffic().
  // Test the proposed step, before committing the officer's pose. Use the
  // actual ends of each vehicle so the patrol can get around a long van.
  function covers(car,x,z){
    if(!car||!(car.car>=0)||car.ride||car.inside||car.hover||car.lift>1.6||
       abs(car.x-x)>5||abs(car.z-z)>5)return false;
    const spec=world.atlas.garage[car.car],u=cos(car.a),v=sin(car.a),dx=x-car.x,dz=z-car.z;
    if(!spec||abs(dx*u+dz*v)>spec[1]/2000+.29||abs(dz*u-dx*v)>spec[2]/2000+.29)return false;
    const y=world.ground(x,z),base=car.roadY??world.ground(car.x,car.z);
    return y!=null&&base!=null&&abs(y-base)<1.75;
  }
  let visitorCars=[];
  function occupied(x,z){
    if(covers(driver.serviceBus,x,z))return driver.serviceBus;
    if(covers(driver,x,z))return driver;
    for(const car of visitorCars)if(covers(car,x,z))return car;
    for(const car of motion.traffic())if(!driver.hiddenTraffic?.(car)&&covers(car,x,z))return car;
    return false;
  }
  const footPass=(c,x,z)=>!occupied(x,z)&&world.pass(c,x,z);
  function clearPath(c,x,z,maxLength,walking=false){
    const d=hypot(x-c.x,z-c.z)||.01,n=Math.ceil(min(d,maxLength)/(walking?.17:.78));
    for(let j=1;j<=n;j++){
      const f=j/n*min(1,maxLength/d);
      const X=c.x+(x-c.x)*f,Z=c.z+(z-c.z)*f;
      if(!world.pass(c,X,Z)||walking&&occupied(X,Z))return false;
    }
    return true;
  }
  // Project a dispatch point onto a real road instead of materialising
  // a van crosswise in a courtyard. Pedestrians use the near verge.
  function approach(x,z,foot,subject=p){
    const near=network().nearest(x,z);
    if(!near)return;
    const {u,v}=near.edge,X=near.x,Z=near.z;
    const dir=(subject.x-X)*u+(subject.z-Z)*v<0?-1:1,w=(foot?1.85:.42)*dir;
    return {x:X-w*v,z:Z+w*u,a:atan2(dir*v,dir*u)};
  }
  function steer(c,dt,d){
    const foot=c.car<0;
    c.nav-=dt;
    if(c.nav<=0||c.visible&&hypot(p.x-c.seenX,p.z-c.seenZ)>1.35){
      c.nav=.16;
      // A patrol can share a sighting. An unseen target never contributes
      // its current coordinates, heading or speed to the search path.
      const facing=(p.x-c.x)*cos(c.a)+(p.z-c.z)*sin(c.a);
      c.visible=d<sight(c)&&(d<8||facing>-(level>=4?.52:.18)*d)&&clearPath({...c,car:-1},p.x,p.z,d);
      if(c.visible){c.seenX=p.x;c.seenZ=p.z;c.sighted=time}
      const search=(!c.visible||diversion>0);
      let x=search?lastSeen.x:p.x,z=search?lastSeen.z:p.z;
      if(!search||hidden<.2)c.sweeping=false;
      if(search&&c.sweeping){
        const net=network(),origin=net.nearest(c.x,c.z,c.a);
        const road=origin&&net.ahead(origin,17);
        if(road){
          x=road.x-sin(road.a)*1.23;z=road.z+cos(road.a)*1.23;
        }else c.sweeping=false;
      }
      if(search&&!c.sweeping&&!diversion&&level>=3&&hidden>.35&&hypot(c.x-x,c.z-z)<22){
        // Split at the last sighting. Check the exit and the side streets.
        const phase=Math.floor(hidden/5);
        const branch=[0,1,-1,0][(phase+c.index+3)%4];
        const course=heading+branch*1.08;
        const length=min(33,7+pace*.9+phase*2);
        const road=approach(x+length*cos(course),z+length*sin(course),foot,lastSeen);
        if(road&&world.ready(road.x,road.z)){x=road.x;z=road.z}
      }
      if(!clearPath(c,x,z,14)){
        for(let i=trail.length-1;i>=0;i-=2){
          const q=trail[i],len=hypot(q.x-c.x,q.z-c.z);
          if(len>17||len<2.3||!clearPath(c,q.x,q.z,len))continue;
          x=q.x;z=q.z;break;
        }
      }else if(!search&&!foot&&d>8){
        // Lead unit follows, second car closes the outside instead of
        // both aiming at the player's rear axle.
        const lead=clamp(d*.038,0,c.index===2?1.05:c.index===3?.74:.29)*p.speed;
        const side=c.index===2?2.45:c.index===3?-2.45:0;
        const X=x+cos(p.a)*lead-sin(p.a)*side,Z=z+sin(p.a)*lead+cos(p.a)*side;
        if(clearPath(c,X,Z,11)){x=X;z=Z}
      }
      c.seek=search;c.tx=x;c.tz=z;
      const bearing=atan2(z-c.z,x-c.x);
      const range=foot?1.5:clamp(3.7+c.speed*.46,3.7,10);
      let best=Infinity;
      c.bearing=bearing;c.room=0;
      for(const off of [0,.39,-.39,.83,-.83,1.4,-1.4,2.1,-2.1]){
        const a=bearing+off;
        const probe=foot?c:{...c,a};
        const x=c.x+range*cos(a),z=c.z+range*sin(a);
        const score=abs(off)+.38*abs(wrap(a-c.a));
        if(score>=best||!clearPath(probe,x,z,range,foot))continue;
        best=score;c.bearing=a;c.room=range;
        if(off===0)break;
      }
    }
    const range=hypot(c.tx-c.x,c.tz-c.z);
    const along=(c.x-p.x)*cos(p.a)+(c.z-p.z)*sin(p.a);
    const side=(c.z-p.z)*cos(p.a)-(c.x-p.x)*sin(p.a);
    const incoming=!c.seek&&p.car>=0&&p.speed>1.55&&along>-.6&&along<max(13,2.3*p.speed);
    if(foot){
      if(incoming&&abs(side)<3.3){
        // An officer waves from the verge instead of running into a bonnet.
        if(!c.evade){
          c.evade=side<0?-1:1;
          if(!clearPath(c,c.x-1.4*c.evade*sin(p.a),c.z+1.4*c.evade*cos(p.a),1.4,true))c.evade*=-1;
        }
        const vx=-sin(p.a)*c.evade,vz=cos(p.a)*c.evade;
        c.speed=clamp((2.5-side*c.evade)*4.4,0,4.95);
        const x=c.x+vx*dt*c.speed,z=c.z+vz*dt*c.speed;
        c.a=c.speed>.75?atan2(vz,vx):atan2(p.z-c.z,p.x-c.x);
        if(footPass(c,x,z)){c.x=x;c.z=z}else c.speed=0;
        return;
      }
      c.evade=0;
      const stop=c.seek?.75:p.car>=0?2.63:1.23;
      if(range<=stop&&c.seek)c.bearing+=dt*1.2;
      c.a+=clamp(wrap(c.bearing-c.a),-dt*6,dt*6);
      c.speed=diversion>0?0:clamp((range-stop)*3.2,0,c.seek?3.6:5.5);
      const x=c.x+dt*c.speed*cos(c.a),z=c.z+dt*c.speed*sin(c.a);
      const obstacle=occupied(x,z);
      if(!obstacle&&world.pass(c,x,z)){c.x=x;c.z=z}
      else if(obstacle){
        // Keep the tangential part of the step while turning past a corner.
        const u=cos(obstacle.a),v=sin(obstacle.a),dx=x-c.x,dz=z-c.z;
        const along=dx*u+dz*v,across=dz*u-dx*v;
        const X=c.x+along*u,Z=c.z+along*v,S=c.x-across*v,T=c.z+across*u;
        if(abs(along)>.0001&&footPass(c,X,Z)){c.x=X;c.z=Z;c.speed=abs(along)/dt}
        else if(abs(across)>.0001&&footPass(c,S,T)){c.x=S;c.z=T;c.speed=abs(across)/dt}
        else c.speed=0;
      }else c.speed=0;
      return;
    }
    const oncoming=incoming&&cos(p.a-c.a)<-.32;
    if(oncoming){
      const flank=(side<0?-1:1)*max(2.8,abs(side));
      const x=p.x-flank*sin(p.a),z=p.z+flank*cos(p.a);
      c.bearing=atan2(z-c.z,x-c.x);
    }
    const turn=wrap(c.bearing-c.a);
    const stop=c.seek?1.75:p.car>=0?5.07:3.28;
    const follow=!c.seek?max(0,p.speed*cos(p.a-c.a)):0;
    const gap=range-stop;
    const vmax=[0,14,18.2,20.6,23,25.8][level]+(c.index===2?.8:0);
    let goal=min(vmax,
      Math.sqrt(max(0,follow*follow+max(0,gap)*10)),max(0,gap*1.48+follow))*
      clamp(1-.52*abs(turn),.21,1);
    if(oncoming)goal=min(goal,max(0,(along-8)*.7),5.6);
    if(!c.room)goal=min(goal,1.1);
    if(c.seek)goal=min(goal,level>=3?9+level:6.3);
    if(diversion>0)goal=min(goal,1.5);
    let waiting=false,rear=true;
    for(const b of motion.traffic()){
      if(b===c)continue;
      const dx=b.x-c.x,dz=b.z-c.z,along=dx*cos(c.a)+dz*sin(c.a),side=dz*cos(c.a)-dx*sin(c.a);
      if(abs(side)>2.28)continue;
      if(along<=0&&along>-8)rear=false;
      if(along<=0||along>15)continue;
      const relative=cos(b.a-c.a);
      if(relative<-.58&&c.index<(b.index??Infinity)&&b.police)continue;
      const cap=max(0,(along-5.4)*1.26+max(0,b.speed*relative)*.57);
      if(cap<goal){goal=cap;waiting=true}
    }
    c.stuck=abs(c.speed)<.72&&gap>1&&!waiting&&!oncoming?c.stuck+dt:0;
    if(c.stuck>.85&&rear&&clearPath(c,c.x-3*cos(c.a),c.z-3*sin(c.a),3)){
      c.stuck=0;c.reverse=1.06;
    }
    c.reverse=rear&&gap>1?max(0,c.reverse-dt):0;
    c.order={steer:clamp(turn*1.75,-1,1)*(c.reverse?-1:1),speed:c.reverse?-3.3:goal};
  }
  const bank=window.KubachiTown?.radio||{first:['Стой!'],lost:['Где машина?']};
  const calls={},draw=KubachiPatrolDeck(bank);
  for(const [k,lines] of Object.entries(bank))lines.forEach((txt,i)=>calls[k+(i||'')]=txt);
  let spoke=-20,lost=false,cue='',remoteCue='',remoteAt=-10,said=0,lastCut=-10,priority='',hold=0;
  function listen(remote){
    if(!remote?.cue){remoteCue='';return}
    if(remoteCue===remote.cue||!Object.hasOwn(calls,remote.cue))return;
    remoteCue=remote.cue;
    if(performance.now()/1000-remoteAt<4.1)return;
    remoteAt=performance.now()/1000;
    notify('Инспектор · '+calls[remoteCue],3890,remoteCue);
  }
  let lastTopic='',nextTalk=0;
  function protest(role){
    if(role==='cop')return calls[draw('theft')];
    return draw.pick('owner.'+role,window.KubachiTown.owners[role]);
  }
  function bark(key){
    const id=draw(key);
    if(!id)return;
    cue=id;lastTopic=key;spoke=time;said++;
    nextTalk=time+5.9+Math.random()*2.7;
    notify('Инспектор · '+calls[cue],3890,cue);
  }
  function radio(watched,close){
    const car=p.car>=0,moving=abs(p.speed||0)>1.1;
    if(!units.length||p.inside||time<hold||time-spoke<4.6)return;
    if(!watched){
      if(hidden>1.6&&!lost&&said){lost=true;bark('lost')}
      return;
    }
    if(close)return;
    const event=priority;priority='';
    const seenAgain=lost;lost=false;
    // Let simultaneous reports settle (a wedding guest can also be a pedestrian).
    // Urgent reports displace chatter, never play them against stale state.
    if(car&&incident&&time-incident.at<5.1){
      if(time-incident.at<.32)return;
      const kind=incident.kind;incident=null;
      return bark(kind);
    }
    if(car&&event==='flat'&&p.flatMask)return bark('flat');
    if(car&&event==='strip'&&strip?.age<1.12&&moving)return bark('strip');
    if(car&&event==='theft'&&p.patrolRide)return bark('theft');
    if(seenAgain)return bark('found');
    if(car&&time-lastRam<3)return bark('ram');
    if(car&&time-lastCut<3)return bark('turn');
    if(!said&&time-crimeAt<.82||time<nextTalk)return;
    const atPost=post?.officer?.signal>0&&gateInfo()?.[0]<38;
    const topic=KubachiPatrolTopic(p,level,!said,atPost,lastTopic);
    bark(bank[topic]?topic:'first');
  }
  // A throw has a visible wind-up, travels from the officer to the verge
  // and only punctures the swept contact patches after touching the road.
  let strip=null,cool=0;
  function spikes(dt){
    cool-=dt;
    if(strip){
      strip.age+=dt;
      if(strip.age>9){strip.unit.throwing=0;strip=null;return}
      if(strip.age<1.04&&strip.unit.car<0){
        const u=strip.unit;u.speed=0;u.a=strip.a+PI/2;
        u.throwing=sin(PI*strip.age/1.04);
      }else strip.unit.throwing=0;
      return;
    }
    if(level<3||cool>0||p.car<0||p.hover||abs(p.speed)<3||hidden>1||p.flatMask===15)return;
    const postOfficer=post?.officer;
    for(const u of postOfficer?[postOfficer,...units]:units){
      if(u.hit||!u.visible||post&&u!==postOfficer||u===post?.van||u===postOfficer&&(u.exit<1||u.speed>0))continue;
      const dx=u.x-p.x,dz=u.z-p.z,f=p.a+(p.speed<0?PI:0);
      const along=dx*cos(f)+dz*sin(f),side=dz*cos(f)-dx*sin(f);
      if(along<max(7,abs(p.speed)*1.26)||along>max(32,abs(p.speed)*1.8)||abs(side)>5)continue;
      // The passenger throws out of the open side, or the officer on foot
      // unfolds the portable barrier. Aim across the actual line of travel.
      const staged=u===postOfficer;
      const a=staged?post.from.a+(post.sign<0?PI:0):f+(side>0?PI:0),v=u.car<0?0:1.08;
      const x=u.x-sin(a)*v,z=u.z+cos(a)*v;
      const length=staged?3.65:5.06;
      if(!clearPath({x,z,a,car:-1},x-length*sin(a),z+length*cos(a),length))continue;
      strip={x,z,a,age:0,unit:u,length};cool=level>=4?18:26;priority='strip';return;
    }
  }
  function roadStrip(){
    return strip?[strip.x,strip.z,strip.a,strip.age,strip.length]:null;
  }
  function cross(c,s){
    if(!s||s[3]<1.04||s[3]>9||!c.sweepFrom||c.car<0||c.hover||c.ride||c.lift>.085)return;
    const [x,z,a]=s,U=cos(a),V=sin(a),spec=world.atlas.garage[c.car];
    const old=c.sweepFrom;
    if(hypot(c.x-x,c.z-z)>10||hypot(c.x-old.x,c.z-old.z)>5)return;
    const L=spec[4]/2000||spec[1]*.0003;
    let mask=c.flatMask||0;
    for(let i=0;i<4;i++){
      const w=spec[i<2?5:6]/2000||spec[2]/2350;
      const u=i<2?L:-L,v=i%2?w:-w;
      const wheel=q=>{
        const dx=q.x+cos(q.a)*u-sin(q.a)*v-x,dz=q.z+sin(q.a)*u+cos(q.a)*v-z;
        return [U*dx+V*dz,U*dz-V*dx];
      };
      const [b,j]=wheel(old),[d,k]=wheel(c);
      if(b*d>0&&min(abs(b),abs(d))>.13)continue;
      const t=j+(k-j)*clamp(b/(b-d||1),0,1);
      if(t<-.12||t>(s[4]??5.06)+.09)continue;
      const ground=world.ground(x-V*t,z+U*t);
      const y=(c.roadY??world.ground(c.x,c.z))+sin(c.roadPitch||0)*u-sin(c.roadRoll||0)*v;
      if(ground!=null&&abs(ground-y)<.45)mask|=1<<i;
    }
    if(mask!==(c.flatMask||0)){
      if(!c.flatMask){
        notify('Прокол · уйди от патруля и выйди для замены шин',3500);
        if(level)priority='flat';
        c.shock=.075;
      }
      c.flatMask=mask;
    }
  }
  const driver=p;
  let target='',lock=0,changeAt=0,crew=[],lead='',call=0;
  // Only the pursuit owner can interrupt an arrest. A visitor contributes
  // a recent vehicle pose, never a claimed force, target or wanted level.
  function canIntercept(q){
    if(q===driver||q.stale||q.away||q.far||q.inside||q.ride||q.riding||q.hover||
       !Number.isInteger(q.car)||q.car<0||!world.atlas.garage[q.car])return false;
    const speed=q.speed??q.travelSpeed??0,age=q.sampleAge??0,sway=q.sway??0,lift=q.lift??0;
    return Number.isFinite(q.x+q.z+q.a+speed+age+sway+lift)&&abs(speed)<=50&&abs(sway)<=24&&
      age>=0&&age<1.55&&lift>=0&&lift<1.65;
  }
  function interrupt(u,force){
    if(!level||force<(u.car>=0?2.25:3.45)||u.recoverAt>time||!units.includes(u)&&u!==post?.officer)return;
    driver.patrolChanged=true;
    u.recoverAt=time+clamp(.55+force*.055,.8,1.65);
    u.nav=u.reverse=u.stuck=0;u.visible=false;
    if(u.car>=0)u.order={speed:0,steer:0};
    if(strip?.unit===u&&strip.age<1.04){u.throwing=0;strip=null}
    if(post&&(u===post.van||u===post.officer))releasePost();
    if(arrest>0&&distance(u)<7){arrest=0;notify('Задержание сорвано!')}
  }
  function contact(u,q){
    // A delayed pose can cross the entire door between frames. Sweep to
    // the first touch, but never sweep a reset or infer speed from jitter.
    const from=q.sweepFrom||q,dx=q.x-from.x,dz=q.z-from.z,d=hypot(dx,dz);
    const n=d>.42&&d<5.5&&Number.isFinite(from.a)?Math.ceil(d/.42):1;
    for(let i=1;i<=n;i++){
      const k=1-i/n,x=k?q.x-dx*k:q.x,z=k?q.z-dz*k:q.z;
      const y=world.ground(x,z);
      if(y==null)continue;
      const body={x,z,a:k?q.a-wrap(q.a-from.a)*k:q.a,car:q.car,peer:true,spin:0,
        speed:q.speed??q.travelSpeed??0,sway:q.sway||0,airY:y+(q.lift||0)};
      if(k&&!world.pass(body,x,z))continue;
      const hit=motion.impact(u,body);
      if(hit>0){interrupt(u,hit);return hit}
    }
    return 0;
  }
  function chaseTeam(peers,g,me){
    lead=me||'';
    crew=g?.phase==='live'&&g.driver===lead?peers.filter(q=>g.escorts?.includes(q.pid)&&canIntercept(q)).map(q=>({...q,speed:q.speed??q.travelSpeed??0,airY:q.lift>0?(world.ground(q.x,q.z)||0)+q.lift:undefined})):[];
    if(!level)return;
    const focus=target||lead;
    const signal=g?.cover;
    const fresh=signal&&signal.at>call;
    const allies=[driver,...crew];
    const idOf=q=>q===driver?lead:q.pid;
    const nearby=(u,q,d)=>u.police==='uaz'&&hypot(u.x-q.x,u.z-q.z)<d&&
      abs((u.roadY??world.ground(u.x,u.z))-(q.airY??world.ground(q.x,q.z)))<2.6+.48*hypot(u.x-q.x,u.z-q.z);
    function engage(q,seconds,cut){
      const rescue=arrest>.05;if(cut)lastCut=time;
      target=q===driver?'':q.pid;lock=time+seconds;changeAt=time;
      hidden=arrest=diversion=sweep=0;trail.length=0;
      remember(q);
      for(const u of units){u.nav=0;u.reverse=0;u.stuck=0}
      notify((rescue?'Задержание сорвано! ':cut?'УАЗ подрезан! ':'')+(q===driver?'Патруль за тобой':'Цель патруля · '+(q.heroName||q.name||'друг')));
    }
    if(fresh){
      call=signal.at;
      const bait=allies.find(q=>idOf(q)===signal.pid);
      if(bait&&idOf(bait)!==focus&&units.some(u=>nearby(u,bait,38))){
        engage(bait,7,false);
      }
    }
    for(const u of units){
      if(u.police!=='uaz')continue;
      for(const q of allies){
        if(!nearby(u,q,9))continue;
        const dx=q.x-u.x,dz=q.z-u.z,along=cos(u.a)*dx+sin(u.a)*dz,side=cos(u.a)*dz-sin(u.a)*dx;
        const crossing=along>0&&along<7.7&&abs(side)<2.95&&abs(q.speed*sin(q.a-u.a))>1.8;
        let hit=0;
        if(q!==driver&&hypot(dx,dz)<5.8){
          // The host resolves the interceptor's impulse. The second driver
          // applies the reciprocal impulse against its local patrol replica.
          hit=contact(u,q);
        }
        if(idOf(q)===(target||lead)||time-changeAt<1.1&&!arrest)continue;
        if((crossing||hit>2.2)&&abs(q.speed)>2){
          u.speed*=.39;u.spin=clamp((u.spin||0)+(side<0?.6:-.6),-2,2);
          engage(q,5,true);
        }
      }
    }
    const chosen=crew.find(q=>q.pid===target);
    if(target&&(!chosen||time>=lock&&!arrest&&units.some(u=>nearby(u,driver,24)&&clearPath({...u,car:-1},driver.x,driver.z,25))))engage(driver,3,false);
  }
  function step(dt,visitors=[]){
    visitorCars=visitors.filter(canIntercept);
    // Escorts have already been resolved by chaseTeam. Everyone else on
    // the same street can physically block or deflect the pursuing UAZ.
    if(dt>0)for(const q of visitorCars){
      if(!q.remote||!q.peer||crew.some(v=>v.pid===q.pid))continue;
      for(const u of units)if(u.car===7&&hypot(u.x-q.x,u.z-q.z)<6)contact(u,q);
    }
    const quarry=crew.find(q=>q.pid===target);
    if(quarry){quarry.chopper=driver.chopper;p=quarry}
    try{advance(dt)}finally{if(quarry)driver.chopper=quarry.chopper;p=driver}
  }
  function advance(dt){
    time+=dt;
    neighbourhood(dt);
    for(const c of motion.traffic())roadblock(c);
    for(let i=bystanders.length-1;i>=0;i--){
      const b=bystanders[i];b.a=atan2(p.z-b.z,p.x-b.x);
      if((b.life-=dt)<2&&!b.hit){
        b.action='';b.a+=PI;b.speed=1.35;
        const x=b.x+cos(b.a)*dt*b.speed,z=b.z+sin(b.a)*dt*b.speed;
        if(footPass(b,x,z)){b.x=x;b.z=z}else b.speed=0;
      }
      if(distance(b)>38||b.life<0&&distance(b)>18)bystanders.splice(i,1);
    }
    if(!level)return;
    diversion=max(0,diversion-dt);
    dispatchUnits(dt);
    holdPost(dt);
    let watched=false,close=false,closest=Infinity,observer;
    for(let i=units.length-1;i>=0;i--){
      const c=units[i],d=distance(c);
      c.age+=dt;
      if(d>112||c.departing&&d>(level===5?60:84)){
        units.splice(i,1);if(c.car>=0)motion.remove(c);
        // Losing a patrol buys a head start, don't teleport it back.
        if(level<3)next=max(next,13);
        else if(!world.atlas.roads?.length)next=max(next,3.1);
        continue;
      }
      if(c.recoverAt>time)continue;
      if(!world.ready(c.x,c.z)||p.inside||c.hit){c.speed=0;continue}
      if(post?.van===c){
        c.nav-=dt;
        if(c.nav<=0){
          c.nav=.14;
          c.visible=d<sight(c)&&clearPath({...c,car:-1},p.x,p.z,d);
          if(c.visible){c.seenX=p.x;c.seenZ=p.z;c.sighted=time}
        }
      }else if(c.departing){
        c.visible=false;c.order={steer:0,speed:abs(c.speed)<.6?0:3.4};
      }else if(!(strip?.unit===c&&strip.age<1.04&&c.car<0))steer(c,dt,d);
      const dy=abs((p.airY??p.roadY??p.footY??world.ground(p.x,p.z))-(c.airY??world.ground(c.x,c.z)));
      if(dy>3.8+.39*d||!c.visible)continue;
      if(d<closest){closest=d;nearest=c.police==='officer'?'Полицейский':'УАЗ'}
      if(!diversion&&d<sight(c)){
        watched=true;
        if(!observer||c.sighted>observer.sighted)observer=c;
      }
      if(!diversion&&(!c.displaced||c.age>1.4)&&abs(c.speed)<3.2&&d<(c.car<0?(p.car<0?1.8:3.25):(p.car<0?3.65:5.8))&&abs(p.speed)<2.2&&dy<1.8)close=true;
    }
    if(watched){
      remember(p);lastSeen.x=observer.seenX;lastSeen.z=observer.seenZ;sweep=0;
      if(!trail.length||hypot(lastSeen.x-trail.at(-1).x,lastSeen.z-trail.at(-1).z)>1.45){
        trail.push({...lastSeen});if(trail.length>42)trail.shift();
      }
    }
    else sweep+=dt;
    spikes(dt);
    dispatch=closest;radio(watched,close);
    arrest=clamp(arrest+(close?dt:-dt*2.4),0,2.6);
    if(arrest>=2.6){
      const stars=level,who=target;clear();caught(stars,who);return;
    }
    if(watched)hidden=0;
    else hidden+=dt;
    if(hidden>=searchTime()&&!secondsLeft()){clear();notify('Погоня окончена · ты ушёл от патруля')}
  }
  function actors(){return [...bystanders,...(post?.officer?[post.officer]:[]),...[...beat,...units].filter(c=>c.car<0)]}
  function label(){
    if(strip&&strip.age<2.15&&p.car>=0&&!p.flatMask)return window.KubachiPursuitLabel({gate:gateInfo(),trap:roadStrip()});
    if(arrest>0)return (target?'Ловят друга · ':'Задержание · ')+Math.ceil(arrest*100/2.6)+'%';
    const status=window.KubachiPursuitLabel({level,hidden,cordon:secondsLeft(),gate:gateInfo(),diversion});
    if(status)return status;
    if(target)return 'Друг отвлекает УАЗ';
    if(dispatch&&dispatch<36&&units.some(c=>c.index===2&&c.visible)&&dispatch>9)return 'Перехват · '+Math.ceil(dispatch)+' м';
    return dispatch&&dispatch<36?nearest+' · '+Math.ceil(dispatch)+' м':titles[level];
  }
  function snapshot(){
    if(!level)return;
    const trap=roadStrip();
    const encode=c=>[c.index,c.x,c.z,c.a,c.speed,c.hit?.fall?c.hit.age:-1];
    const o=post?.officer;
    return {level,hidden,arrest,diversion,cordon:secondsLeft(),gate:gateInfo(),door:post?.van.door,
      officer:o?[o.x,o.z,o.a,o.speed,o.exit,o.throwing||0,o.signal||0,o.hit?.age??-1]:undefined,...(time-spoke<2.7&&cue?{cue}:{}),target:target||lead,units:units.map(encode),
      trap,heli:null};
  }
  return {step,cross,roadStrip,listen,chaseTeam,canIntercept,interrupt,ram,distract,snapshot,nearby,canTake,take,retire,protest,raise,rank,actors,label,searchTime,clear,get arrest(){return arrest}};
};
