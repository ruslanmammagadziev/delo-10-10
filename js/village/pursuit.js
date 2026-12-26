// The driver simulates patrols and shares a bounded snapshot. Patrol vehicles take part in the same collision simulation
// as traffic. No borrowed car or transient pursuit state enters the garage.
window.KubachiSearchSeconds=stars=>[0,12,16,23,31,42][stars]||12;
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
  let crimeAt=-10,crimeKind='',sweep=0;
  function distract(){
    if(!level)return;
    diversion=3.2;
    notify('Ложный след · патруль сбавил ход');
  }
  function raise(reason,minimum=1){
    // One pile-up is a single offence, even if several guests fall at once.
    if(level&&reason===crimeKind&&time-crimeAt<1.65)return;
    crimeKind=reason;crimeAt=time;
    level=min(max(level+1,minimum),5);hidden=0;next=0;sweep=0;
    remember(p);
    if(level>=2)world.orderCar(7);
    notify(reason+' · розыск '+level+' ★');
  }
  function clear(){
    for(const c of units){
      c.idle=true;c.visible=false;c.throwing=0;c.nav=0;c.order={steer:0,speed:0};beat.push(c);
    }
    target='';changeAt=lock=0;said=0;cue=priority='';spoke=lastCut=-20;lost=false;strip=null;cool=0;
    units.length=trail.length=0;
    level=hidden=arrest=diversion=next=dispatch=sweep=0;lastRam=-10;hold=0;recent.length=0;nearest='';p.chopper=null;
  }
  function canTake(c){
    if(!c||c.police&&!(c.police==='uaz'&&(beat.includes(c)||units.includes(c)))||c.dispute||c.car<0||p.car>=0||p.inside||p.hit||p.climb||p.ride||p.action||p.lift>.15||
       c.lift>.16||abs(c.speed)>6.7||!motion.traffic().includes(c))return false;
    const dx=p.x-c.x,dz=p.z-c.z,car=world.atlas.garage[c.car];
    if(abs(dx*cos(c.a)+dz*sin(c.a))>car[1]/2000+.85||
       abs(dz*cos(c.a)-dx*sin(c.a))>car[2]/2000+1.35)return false;
    if(abs((p.footY??world.ground(p.x,p.z))-(c.roadY??world.ground(c.x,c.z)))>1.18)return false;
    for(let i=1;i<=4;i++)if(!world.pass(p,p.x-dx*i/5,p.z-dz*i/5))return false;
    return true;
  }
  function nearby(){
    let best;
    for(const car of motion.traffic())if(canTake(car)&&(!best||distance(car)<distance(best)))best=car;
    return best;
  }
  function take(car,minimum=1,owner){
    if(!canTake(car)||!motion.remove(car))return false;
    const a=atan2(car.z-p.z,car.x-p.x);
    const witness=Object.assign(owner||{pid:'owner'+(++serial),look:car.look??2,x:p.x,z:p.z},{car:-1,a,inside:0,speed:0,life:7,action:'talk'});
    if(car.police){
      for(const list of [beat,units])if(list.includes(car))list.splice(list.indexOf(car),1);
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
      bystanders.push(witness);raise('Угон',minimum);
    }
    hold=time+(owner?3.65:0);
    return true;
  }
  function roadblock(c){
    if(c.police||c.onRam)return;
    c.onRam=()=>{if(time-lastRam>4){lastRam=time;raise('Опасное столкновение')}};
  }
  function spawn(type,index,idle=false){
    const foot=type==='officer',car=foot?-1:7;
    if(!foot&&!world.orderCar(7))return;
    const live=!!world.atlas.roads?.length;
    const range=live?(idle&&time<2?(foot?18:25):foot?40:index===2?62:48):foot?13:index===2?24:19;
    for(const offset of [0,.36,-.36,.86,-.86,1.46,-1.46,2.19,-2.19,PI]){
      const direction=p.a+(index===2?.12:index===3?1.6:foot&&idle&&time<2?.23:PI)+offset;
      for(const r of [range,range*.72,range*1.4]){
        const bx=p.x+r*cos(direction),bz=p.z+r*sin(direction);
        const point=approach(bx,bz,foot);
        if(live&&!point)continue;
        const {x,z,a}=point||{x:bx,z:bz,a:wrap(direction+PI)};
        const dist=hypot(x-p.x,z-p.z);
        if(dist<range*.68||dist>range*1.54)continue;
        if(live&&(!idle||time>2)&&dist<((x-p.x)*cos(p.a)+(z-p.z)*sin(p.a)>0?51:32))continue;
        if(!world.ready(x,z)||!world.pass({x,z,a,car,police:type},x,z)||
           [...beat,...units].some(u=>hypot(u.x-x,u.z-z)<6)||motion.traffic().some(u=>hypot(u.x-x,u.z-z)<5))continue;
        if(!foot&&![1.5,3,5].every(d=>world.pass({x,z,a,car,police:type},x+d*cos(a),z+d*sin(a))))continue;
        // Don't place a roadblock directly in a moving driver's braking path.
        if(index===2&&dist<33&&p.car>=0&&(x-p.x)*cos(p.a)+(z-p.z)*sin(p.a)>0&&
           abs((z-p.z)*cos(p.a)-(x-p.x)*sin(p.a))<2.8)continue;
        const id=++serial;
        const unit=foot?{x,z,a,car,inside:0,speed:0}:motion.spawn(5000+id,x,z,a,car,idle?2:5);
        Object.assign(unit,{idle,police:type,pid:'patrol'+id,index,look:2,paint:0,age:0,stuck:0,reverse:0,nav:0,
          onRam:()=>{if(time-lastRam>3){lastRam=time;raise('Таран патруля')}}});
        (idle?beat:units).push(unit);return;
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
      if(distance(c)>112||c.car>=0&&!motion.traffic().includes(c)){
        beat.splice(i,1);if(c.car>=0)motion.remove(c);continue;
      }
      if(c.hit||!world.ready(c.x,c.z))continue;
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
      const wait=[p,...motion.traffic()].some(b=>b!==c&&abs((b.z-c.z)*U-(b.x-c.x)*V)<(foot?1.6:2.2)&&
        (b.x-c.x)*U+(b.z-c.z)*V>0&&hypot(b.x-c.x,b.z-c.z)<step+2);
      const free=!wait&&clearPath(c,c.x+step*U,c.z+step*V,step);
      if(foot){
        if(!free){c.a+=1.25;c.speed=0}
        else{c.a+=clamp(wrap(heading-c.a),-.33,.33);c.speed=.94}
      }else c.order={speed:free?3.6:0,steer:clamp(wrap(heading-c.a)*1.45,-1,1)};
    }
    for(const c of beat)if(c.car<0&&!c.hit&&c.speed){
      const x=c.x+dt*c.speed*cos(c.a),z=c.z+dt*c.speed*sin(c.a);
      if(world.pass(c,x,z)){c.x=x;c.z=z}
    }
    if(scan>0||level||p.inside||!world.ready(p.x,p.z))return;
    scan=world.orderCar(7)?2.8:.25;
    for(const i of [0,1])if(!beat.some(c=>c.index===i))spawn(i?'uaz':'officer',i,true);
  }
  function dispatchUnits(dt){
    next-=dt;
    if(next>0||p.inside||p.climb||hidden>3)return;
    next=.64;
    for(const i of (level===1?[0]:level===2?[1,0]:level===5?[1,0,2,3]:[1,0,2])){
      if(units.some(c=>c.index===i))continue;
      const pick=beat.find(c=>c.index===i);
      if(pick){
        beat.splice(beat.indexOf(pick),1);
        Object.assign(pick,{nav:0,visible:false,idle:false,age:0,stuck:0,reverse:0});
        units.push(pick);continue;
      }
      const size=units.length;
      spawn(i?'uaz':'officer',i);
      if(units.length>size)return;
    }
  }
  function clearPath(c,x,z,maxLength){
    const d=hypot(x-c.x,z-c.z)||.01,n=Math.ceil(min(d,maxLength)/.78);
    for(let j=1;j<=n;j++){
      const f=j/n*min(1,maxLength/d);
      if(!world.pass(c,c.x+(x-c.x)*f,c.z+(z-c.z)*f))return false;
    }
    return true;
  }
  // Project a dispatch point onto a real road instead of materialising
  // a van crosswise in a courtyard. Pedestrians use the near verge.
  function approach(x,z,foot,subject=p){
    let best=Infinity,out;
    for(const [x0,z0,x1,z1] of world.atlas.roads||[]){
      const dx=x1-x0,dz=z1-z0,l=hypot(dx,dz);
      if(!l)continue;
      const u=dx/l,v=dz/l,s=clamp((x-x0)*u+(z-z0)*v,0,l);
      const X=x0+u*s,Z=z0+v*s,r=hypot(X-x,Z-z);
      if(r>=best||r>10)continue;
      const dir=(subject.x-X)*u+(subject.z-Z)*v<0?-1:1,w=(foot?1.85:.42)*dir;
      best=r;out={x:X-w*v,z:Z+w*u,a:atan2(dir*v,dir*u)};
    }
    return out;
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
      if(search&&!diversion&&level>=3&&hidden>.35&&hypot(c.x-x,c.z-z)<22){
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
        if(score>=best||!clearPath(probe,x,z,range))continue;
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
          if(!clearPath(c,c.x-1.4*c.evade*sin(p.a),c.z+1.4*c.evade*cos(p.a),1.4))c.evade*=-1;
        }
        const vx=-sin(p.a)*c.evade,vz=cos(p.a)*c.evade;
        c.speed=clamp((2.5-side*c.evade)*4.4,0,4.95);
        const x=c.x+vx*dt*c.speed,z=c.z+vz*dt*c.speed;
        c.a=c.speed>.75?atan2(vz,vx):atan2(p.z-c.z,p.x-c.x);
        if(world.pass(c,x,z)){c.x=x;c.z=z}else c.speed=0;
        return;
      }
      c.evade=0;
      const stop=c.seek?.75:p.car>=0?2.63:1.23;
      if(range<=stop&&c.seek)c.bearing+=dt*1.2;
      c.a+=clamp(wrap(c.bearing-c.a),-dt*6,dt*6);
      c.speed=diversion>0?0:clamp((range-stop)*3.2,0,c.seek?3.6:5.5);
      const x=c.x+dt*c.speed*cos(c.a),z=c.z+dt*c.speed*sin(c.a);
      if(world.pass(c,x,z)&&!motion.traffic().some(b=>hypot(x-b.x,z-b.z)<2.48)){
        c.x=x;c.z=z;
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
  const calls={},cursors={},recent=[];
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
  // Rotate within the event, then try another compatible event. Never fill
  // a silence with a command meant for a different vehicle or an old pursuit.
  function bark(...keys){
    if(time-spoke<4.6||time<hold)return false;
    for(const key of keys){
      const n=bank[key]?.length;
      if(!n)continue;
      const start=cursors[key]??0;
      for(let j=0;j<n;j++){
        const i=(start+j)%n,id=key+(i||'');
        if(recent.includes(id))continue;
        cursors[key]=(i+1)%n;
        cue=id;recent.push(id);if(recent.length>6)recent.shift();
        spoke=time;said++;notify('Инспектор · '+calls[cue],3890,cue);
        return true;
      }
    }
    return false;
  }
  function radio(watched,close){
    const car=p.car>=0,speed=abs(p.speed||0),moving=speed>1.1;
    if(!units.length||p.inside||time<hold||time-spoke<4.6)return;
    const event=priority;priority='';
    if(!watched){
      if(hidden>1.6&&!lost&&said){lost=true;bark('lost')}
      return;
    }
    if(close)return;
    if(car&&event==='flat'&&p.flatMask&&bark('flat'))return;
    if(car&&event==='strip'&&strip?.age<1.12&&moving&&bark('strip'))return;
    if(car&&event==='theft'&&p.patrolRide&&bark('theft'))return;
    if(lost){lost=false;if(bark('found'))return}
    if(car&&time-crimeAt<4.2&&time-crimeAt>.32){
      if(crimeKind==='Наезд на свадьбе'&&bark('wedding'))return;
      if(crimeKind==='Наезд'&&bark('people'))return;
    }
    if(car&&time-lastRam<3&&bark('ram'))return;
    if(car&&time-lastCut<3&&bark('turn'))return;
    if(!said&&time-crimeAt<.82)return;
    if(said&&time-spoke<6.2+(said%4)*.61)return;
    if(!car){
      if(!moving)return bark('idle');
      return speed<3||!(said%3)?bark('walk','idle'):bark('foot','walk');
    }
    if(!moving)return bark('idle','slow');
    if(p.patrolRide&&(!said||said%4===1)&&bark('siren'))return;
    if(!said)return speed>11?bark('run','first'):bark('first');
    if(p.flatMask&&said%3===1&&bark('flat'))return;
    if(level>2&&said%5===2&&bark('help'))return;
    if(speed>11&&p.roadPitch<-.095&&p.speed>0&&!p.flatMask&&bark('slope'))return;
    if(speed>10&&!p.flatMask&&said%2&&bark('run'))return;
    if(speed<3&&said%2&&bark('slow'))return;
    return said%2?bark('car','drive','first'):bark('drive','first','car');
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
    for(const u of units){
      if(u.hit||!u.visible)continue;
      const dx=u.x-p.x,dz=u.z-p.z,f=p.a+(p.speed<0?PI:0);
      const along=dx*cos(f)+dz*sin(f),side=dz*cos(f)-dx*sin(f);
      if(along<max(7,abs(p.speed)*1.15)||along>32||abs(side)>5)continue;
      // The passenger throws out of the open side, or the officer on foot
      // unfolds the portable barrier. Aim across the actual line of travel.
      const a=f+(side>0?PI:0),v=u.car<0?0:1.08;
      const x=u.x-sin(a)*v,z=u.z+cos(a)*v;
      if(!clearPath({x,z,a,car:-1},x-4.5*sin(a),z+4.5*cos(a),5))continue;
      strip={x,z,a,age:0,unit:u};cool=level>=4?12:20;priority='strip';return;
    }
  }
  function roadStrip(){
    return strip?[strip.x,strip.z,strip.a,strip.age]:null;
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
      if(t<-.12||t>5.15)continue;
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
  function chaseTeam(peers,g,me){
    lead=me||'';
    crew=g?.phase==='live'&&g.driver===lead?peers.filter(q=>g.escorts?.includes(q.pid)&&q.car>=0&&!q.ride&&!q.inside).map(q=>({...q,speed:q.speed??q.travelSpeed??0,airY:q.lift>0?(world.ground(q.x,q.z)||0)+q.lift:undefined})):[];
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
          hit=motion.impact(u,{...q,spin:0,sway:0,wait:0});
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
  function step(dt){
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
        if(world.pass(b,x,z)){b.x=x;b.z=z}else b.speed=0;
      }
      if(distance(b)>38||b.life<0&&distance(b)>18)bystanders.splice(i,1);
    }
    if(!level)return;
    diversion=max(0,diversion-dt);
    dispatchUnits(dt);
    let watched=false,close=false,closest=Infinity,observer;
    for(let i=units.length-1;i>=0;i--){
      const c=units[i],d=distance(c);
      c.age+=dt;
      if(d>112){
        units.splice(i,1);if(c.car>=0)motion.remove(c);
        // Losing a patrol buys a head start, don't teleport it back.
        next=max(next,13);continue;
      }
      if(!world.ready(c.x,c.z)||p.inside||c.hit){c.speed=0;continue}
      if(!(strip?.unit===c&&strip.age<1.04&&c.car<0))steer(c,dt,d);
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
    if(hidden>=searchTime()){clear();notify('Погоня окончена · ты ушёл от патруля')}
  }
  function actors(){return [...bystanders,...[...beat,...units].filter(c=>c.car<0)]}
  function label(){
    if(strip&&strip.age<2.15&&p.car>=0&&!p.flatMask)return 'Шипы впереди!';
    if(arrest>0)return (target?'Ловят друга · ':'Задержание · ')+Math.ceil(arrest*100/2.6)+'%';
    if(hidden>.75)return 'Ищут · '+Math.ceil(searchTime()-hidden)+' с';
    if(target)return 'Друг отвлекает УАЗ';
    if(dispatch&&dispatch<36&&units.some(c=>c.index===2&&c.visible)&&dispatch>9)return 'Перехват · '+Math.ceil(dispatch)+' м';
    return dispatch&&dispatch<36?nearest+' · '+Math.ceil(dispatch)+' м':titles[level];
  }
  function snapshot(){
    if(!level)return;
    const trap=roadStrip();
    const encode=c=>[c.index,c.x,c.z,c.a,c.speed,c.hit?.age??-1];
    return {level,hidden,arrest,diversion,...(time-spoke<2.7&&cue?{cue}:{}),target:target||lead,units:units.map(encode),
      trap,heli:null};
  }
  return {step,cross,roadStrip,listen,chaseTeam,distract,snapshot,nearby,take,raise,rank,actors,label,searchTime,clear,get arrest(){return arrest}};
};