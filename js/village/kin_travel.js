// The same village clock drives the front door, the street and the receiving family.
// All paths are validated offline, and only nearby actors get a live simulation.
window.KubachiKinTravel=({life,world,motion,p,trip,family,between,routes,ui})=>{
  const {min,max,hypot,floor,ceil,cos,sin,atan2,PI,abs}=Math;
  const {sites,clock}=life,walks=window.KubachiKinWalks||{};
  const trips=new Map(),reverse=new Map(),grid=new Map(),streets=new Map();
  const errands=[
    ['показывает новый узор','везёт поднос на примерку','забирает сервиз'],
    ['собирает семейные снимки','помогает разобрать фотоплёнки','возвращает альбом'],
    ['забирает крашеную шерсть','помогает натянуть основу ковра','заносит моток на последнюю полосу'],
    ['забирает саженцы','помогает прививать яблони','делится урожаем'],
    ['показывает старую монету','проверяет клеймо вместе со знатоком','возвращает лупу'],
    ['ищет ключ на тринадцать','помогает завести старую машину','возвращает инструменты'],
    ['забирает свежий сыр','передаёт горячие чуду','забирает пустую посуду'],
    ['собирает школьные портреты','узнаёт имена одноклассников','приносит готовый альбом']
  ];
  const bin=(x,z)=>floor(x/96)*1024+floor(z/96);
  function put(map,key,i){
    if(!map.has(key))map.set(key,new Set());
    map.get(key).add(i);
  }
  function bake(points){
    const d=[0];
    for(let j=1;j<points.length;j++){
      const [x,z]=points[j],[X,Z]=points[j-1];
      d.push(d[j-1]+hypot(x-X,z-Z));
    }
    return {points,d,len:d.at(-1)||0};
  }
  const turn=(r,a)=>atan2(sin(r-a),cos(r-a));
  function sample(path,dist){
    const {points,d,len}=path;
    dist=max(0,min(len,dist));
    let lo=0,hi=d.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(d[mid]<=dist)lo=mid;else hi=mid;
    }
    const [x,z]=points[lo],[X,Z]=points[hi],k=(dist-d[lo])/max(.0001,d[hi]-d[lo]);
    const dir=j=>atan2(points[j+1][1]-points[j][1],points[j+1][0]-points[j][0]);
    let a=atan2(Z-z,X-x);
    if(k<.5&&lo>0)a+=turn(dir(lo-1),a)*(.5-k);
    if(k>.5&&hi+1<d.length)a+=turn(dir(hi),a)*(k-.5);
    return {x:x+(X-x)*k,z:z+(Z-z)*k,a,seg:hi};
  }
  const doorstep=i=>{
    const [x,z,a]=sites[i];return [x+1.65*cos(a),z+1.65*sin(a)];
  };
  const roads=routes.map(([i,j,points],id)=>{
    const a=walks.legs?.[id]?.[0]||[doorstep(i),points[0]];
    const b=walks.legs?.[id]?.[1]||[points.at(-1),doorstep(j)];
    const from=bake(a),to=bake(b),road=bake(points);
    return {id,from,to,road,first:from.len/1.24,last:to.len/1.24};
  });
  function add(i,j,id=-1){
    const model=id<0?-1:(i+floor(id/2))%4;
    const car=model===3&&[id,id^1].some(k=>routes[k][2].some(([x,z])=>hypot(x+8,z-13)<36))?2:model;
    const walk=car<0?bake(walks.paths?.[i]||[doorstep(i),doorstep(j)]):null;
    const a=roads[id],b=roads[id^1];
    const time=r=>r.road.len/5.45+8+r.first+r.last;
    const seconds=car>=0?ceil(max(time(a),time(b))):ceil(walk.len/1.22)+1;
    const seed=car<0?i:floor(id/2);
    const t={i,to:j,id,car,walk,seconds,stay:78+seed%53,rest:109+seed*11%68};
    t.duration=max(498+seed%97,t.rest+t.stay+2*seconds);
    t.rest=t.duration-t.stay-2*seconds;
    trips.set(i,t);
    if(!reverse.has(j))reverse.set(j,[]);
    reverse.get(j).push(i);
    const index=path=>{for(const [x,z] of path.points)put(streets,bin(x,z),i)};
    if(walk)index(walk);
    else for(const r of [a,b]){index(r.from);index(r.road);index(r.to)}
  }
  routes.forEach(([i,j],id)=>add(i,j,id));
  sites.forEach(([x,z],i)=>put(grid,bin(x,z),i));
  for(let i=0;i<sites.length;i++){
    if(trips.has(i))continue;
    let best=135,dest;
    const key=bin(...sites[i]);
    for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
      const cell=grid.get(key+x*1024+z);
      if(!cell)continue;
      for(const j of cell){
        if(i===j||reverse.get(j)?.length>=2)continue;
        const score=between(i,j)+(reverse.has(j)?30:0);
        if(score<best||score===best&&j<dest){best=score;dest=j}
      }
    }
    if(dest!=null)add(i,dest);
  }
  function state(i,c=clock()){
    const t=trips.get(i);
    if(!t)return {at:i,phase:'home',car:-1,to:i};
    const when=(c.hour-7.5)*135,seed=t.car<0?i:floor(t.id/2);
    // Opposite directions are dispatched in different slots. No evening
    // departure without time for both the visit and the return journey.
    const offset=(seed*87.3+37*c.day+(t.id>=0&&t.id%2?t.seconds+t.stay*.55:0))%t.duration;
    const start=when+offset,tick=(start%t.duration+t.duration)%t.duration;
    const untilHome=t.duration-tick,cycle=floor(start/t.duration),part=(cycle+3)%3;
    const reason=errands[family(i).subject][part];
    if(tick<t.rest||untilHome>(22.1-c.hour)*135)return {...t,at:i,phase:'home',left:max(0,t.rest-tick),cycle};
    const d=tick-t.rest,home=d>=t.seconds+t.stay;
    if(!home&&d>=t.seconds)return {...t,at:t.to,phase:'visit',untilHome,left:t.seconds+t.stay-d,cycle,reason};
    return {...t,at:null,phase:home?'return':'out',untilHome,elapsed:home?d-t.seconds-t.stay:d,cycle,reason};
  }
  function driving(i){
    const c=rides.get(i);
    return c&&!c.parked||trip.state?.peers?.some(q=>!q.stale&&!q.inside&&q.kinDrivers?.includes(i)&&
      (!q.at||abs(trip.now()-q.at)<4500));
  }
  const incoming=(i,c)=>reverse.get(i)?.filter(j=>state(j,c).at===i&&!driving(j))||[];
  function track(s){
    const back=s.phase==='return',time=s.elapsed;
    if(s.at!=null)return {stage:s.phase};
    if(s.car<0){
      const f=s.walk.len/s.seconds,pose=sample(s.walk,back?s.walk.len-time*f:time*f);
      return {stage:'walk',walker:{...pose,a:pose.a+(back?PI:0),speed:f}};
    }
    const lane=roads[s.id^(back?1:0)],{from,road,to,first,last}=lane;
    const start=first+1.6,end=s.seconds-last-1.6,dur=end-start;
    const k=min(dur,max(0,time-start)),ramp=min(2.55,dur*.3);
    const speed=road.len/(dur-ramp),v=speed*min(1,k/ramp,(dur-k)/ramp);
    const pos=k<ramp?speed*k*k/(2*ramp):dur-k<ramp?road.len-speed*(dur-k)**2/(2*ramp):speed*(k-ramp/2);
    const vehicle={...sample(road,pos),lane,pos,v};
    if(time<first)return {stage:'approach',walker:{...sample(from,time*1.24),speed:1.24},vehicle};
    if(time>end+1.6)return {stage:'arrival',walker:{...sample(to,(time-end-1.6)*1.24),speed:1.24},vehicle};
    if(time>=start&&time<=end)return {stage:'drive',vehicle};
    const leaving=time<start,step=leaving?time-first:time-end;
    const {x,z}=vehicle,[X,Z]=leaving?from.points.at(-1):to.points[0];
    const side=Math.sign((Z-z)*cos(vehicle.a)-(X-x)*sin(vehicle.a))||1;
    vehicle.door=side*sin(PI*step/1.6);
    const walker=leaving?step<.89:step>.71;
    return {stage:leaving?'board':'exit',vehicle,walker:walker?{x:X,z:Z,a:atan2(z-Z,x-X),speed:0}:null};
  }

  // A local chassis can get delayed by a pedestrian, a horn or a collision.
  // It follows the lane under its own power. Never warp it to the timetable.
  const rides=new Map(),lost=new Map(),walking=new Set();
  const distance=(x,z)=>hypot(p.x-x,p.z-z);
  let near=[],scan=-1,oldX=Infinity,oldZ=Infinity;
  function target(c,v){
    const track=c.kin;
    const error=v.pos-track.at;
    c.lane.speed=min(7.15,max(0,v.v+error*.72),Math.sqrt(max(0,5.3*(track.path.len-track.at))));
    if(c.lane.speed<.09&&track.path.len-track.at<.12)c.finished=true;
    c.parked=!!v.empty;
    c.door=v.door||0;
  }
  // When someone waits at the kerb for the whole visit, the same parked car
  // has to leave again. Use the arrival footpath in reverse to get to its door.
  function atKerb(c,s,t){
    const next=t.vehicle?.lane;
    if(!next||next.id!==(c.kin.id^1)||!c.finished)return;
    const path=roads[c.kin.id].to;
    if(t.stage==='approach'&&t.walker){
      const f=min(1,s.elapsed/max(.01,next.first)),pt=sample(path,path.len*(1-f));
      t.walker={...pt,a:pt.a+PI,speed:path.len/max(.01,next.first)};
    }
    if(t.stage==='board'){
      const [x,z]=path.points[0];
      c.door=Math.sign((z-c.z)*cos(c.a)-(x-c.x)*sin(c.a))*abs(t.vehicle.door);
      c.parked=!!t.walker;
      if(t.walker)t.walker={x,z,a:atan2(c.z-z,c.x-x),speed:0};
    }
    if(t.stage==='drive'&&!c.kin.turn){
      c.parked=false;c.door=0;
      const {x,z,a}=c,goal=sample(next.road,0);
      c.kin.turn={x,z,a,goal,next,time:0,cycle:s.cycle};
    }
    return t.stage==='board'||t.stage==='approach'||!!c.kin.turn;
  }
  function turnAround(c,h,r){
    // Three arcs allow the driver to change lanes in a narrow street. Check
    // clearance at physics frequency, including a player standing in the way.
    const {x,z,a,goal,next}=r,clock=min(3,r.time+h/2.4);
    const dx=goal.x-x,dz=goal.z-z,R=3.7;
    const side=dz*cos(a)-dx*sin(a),sign=Math.sign(side);
    const alpha=Math.acos(max(0,min(.5,.5-abs(side)/(4*R))));
    const k=min(2,floor(clock)),t=clock-k,f=t*t*(3-2*t);
    const theta=k===0?alpha*f:k===1?alpha+f*(PI-2*alpha):PI-alpha+alpha*f;
    const along=R*(k===1?2*sin(alpha)-sin(theta):sin(theta))+(dx*cos(a)+dz*sin(a))*clock/3;
    const across=sign*R*(k===0?1-cos(theta):k===1?1-2*cos(alpha)+cos(theta):1-4*cos(alpha)-cos(theta));
    const X=x+along*cos(a)-across*sin(a),Z=z+along*sin(a)+across*cos(a);
    const yaw=a+sign*theta+turn(goal.a,a+PI)*clock/3;
    const d=hypot(c.x-X,c.z-Z);
    if(d>.13){delete c.kin.turn;return false}
    const blocked=q=>{
      const u=q.x-X,v=q.z-Z;
      if(abs(u)>5||abs(v)>5||q===c||q.ride)return false;
      const margin=q.car>=0?1.75:.33;
      return abs(u*cos(yaw)+v*sin(yaw))<2.24+margin&&abs(v*cos(yaw)-u*sin(yaw))<.96+margin;
    };
    if(blocked(p)||motion.traffic().some(blocked)||!world.pass({...c,a:yaw},X,Z)){
      c.speed=0;return true;
    }
    c.speed=(k===1?-1:1)*d/h;c.x=X;c.z=Z;c.a=yaw;r.time=clock;
    if(clock===3){
      c.kin={at:0,path:next.road,i:c.kin.i,id:next.id,steer,cycle:r.cycle};
      c.lane={points:next.road.points,id:50000+next.id,speed:0};
      c.waypoint=1;c.finished=false;c.back=false;c.speed=0;
    }
    return true;
  }
  function steer(c,h){
    const k=c.kin;
    if(c.dispute||c.airY!=null||abs(c.sway)>.17||abs(c.spin)>.09)return;
    if(k.turn)return turnAround(c,h,k.turn);
    const before=sample(k.path,k.at),dx=c.x-before.x,dz=c.z-before.z;
    if(hypot(dx,dz)>1.55||abs(turn(before.a,c.a))>.75)return;
    const pos=min(k.path.len,max(0,k.at+c.speed*h));
    const u=sample(k.path,pos);
    const a=c.a+turn(u.a,c.a)*min(1,h*9);
    const f=max(0,1-h*3.6);
    const x=u.x+dx*f,z=u.z+dz*f;
    if(!world.ready(x,z))return;
    const old=c.a;
    c.a=a;
    if(!world.pass(c,x,z)){c.a=old;return}
    c.x=x;c.z=z;c.waypoint=u.seg;k.at=pos;
    c.sway*=f;c.spin*=f;
    return true;
  }
  function dispatch(s,v){
    if(!motion||rides.size>=3||lost.get(s.i)===s.cycle||!world.ready(v.x,v.z))return;
    const d=distance(v.x,v.z);
    if(d>161||d<(p.car>=0||p.ride?min(128,91+abs(p.speed||0)):v.v>0?11:3.25))return;
    if(motion.traffic().some(c=>hypot(c.x-v.x,c.z-v.z)<7||c.kin&&(c.kin.id^1)===v.lane.id))return;
    const {x,z,a,lane}=v;
    if(world.orderCar?.(s.car)===false||!world.pass({x,z,a,car:s.car},x,z))return;
    const u=family(s.i).relative,c=motion.spawn(50000+s.i,x,z,a,s.car,v.v);
    c.kin={at:v.pos,path:lane.road,i:s.i,id:lane.id,steer,cycle:s.cycle};
    c.lane={points:lane.road.points,id:50000+lane.id,speed:v.v};
    c.waypoint=v.seg;c.look=u.look;c.profile=u.profile;c.driverName=u.name;
    target(c,v);
    rides.set(s.i,c);
    return c;
  }
  function drop(i,c){
    if(!motion.remove(c))lost.set(i,c.kin.cycle);
    rides.delete(i);
  }
  function clear(){
    for(const [i,c] of rides)drop(i,c);
    for(const pid of walking)ui.pedestrians.forget(pid);
    walking.clear();scan=-1;near=[];p.kinDrivers=[];
  }
  function outside(dt,cars){
    if(p.inside||!world.ready(p.x,p.z)){clear();return []}
    const clockNow=clock(),list=[],seen=new Set();
    if(clockNow.time>=scan||scan-clockNow.time>1||distance(oldX,oldZ)>9){
      const key=bin(p.x,p.z),area=new Set();
      for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
        const cell=streets.get(key+x*1024+z);
        if(cell)for(const i of cell)area.add(i);
      }
      near=[];
      for(const i of area){
        const s=state(i,clockNow);
        if(s.phase==='home')continue;
        const {vehicle,walker}=track(s);
        const d=vehicle?distance(vehicle.x,vehicle.z):walker?distance(walker.x,walker.z):distance(...sites[s.to]);
        if(d<(vehicle?170:84))near.push({i,d});
      }
      near.sort((a,b)=>a.d-b.d);
      near=near.slice(0,22);
      oldX=p.x;oldZ=p.z;scan=clockNow.time+.36;
    }
    for(const [i,c] of rides){
      if(!motion.traffic().includes(c)){drop(i,c);continue}
      const d=distance(c.x,c.z);
      if(d>182||!world.ready(c.x,c.z)){drop(i,c);continue}
      const s=state(i,clockNow),t=track(s),v=t.vehicle;
      if(atKerb(c,s,t))continue;
      const atEnd=!v||v.lane.id!==c.kin.id||t.stage==='arrival'||t.stage==='exit';
      if(atEnd){
        if(d>140&&!c.dispute){drop(i,c);continue}
        const end=c.kin.path.len;
        const arrived=abs(c.speed)<.22&&(end-c.kin.at<.8||c.finished);
        target(c,{pos:end,v:0,empty:arrived&&(t.stage!=='exit'||!!t.walker),door:arrived&&t.stage==='exit'?v.door:0});
        if(arrived)c.finished=true;
      }else target(c,{...v,empty:t.stage==='approach'||t.stage==='board'&&!!t.walker});
    }
    let portraits=0;
    // Only occupied cars belong in the snapshot. An indoor client must not seat
    // someone another player can still see behind the wheel in a traffic jam.
    p.kinDrivers=[];
    for(const [i,c] of rides)if(!c.parked)p.kinDrivers.push(i);
    for(const {i} of near){
      const s=state(i,clockNow);
      if(s.phase==='home')continue;
      const t=track(s),v=t.vehicle;
      if(v){
        v.empty=t.stage==='approach'||t.stage==='board'&&!!t.walker||t.stage==='exit'&&!!t.walker||t.stage==='arrival';
        const ride=rides.get(i)||(t.stage!=='arrival'&&t.stage!=='exit'&&dispatch(s,v));
        if(!t.walker||ride&&!ride.parked)continue;
        if(!ride&&(t.stage==='board'||t.stage==='exit'||t.stage==='arrival'&&distance(v.x,v.z)<22))continue;
        if(ride&&v.lane.id!==ride.kin.id&&!atKerb(ride,s,t))continue;
      }
      let pose=t.walker;
      const visit=s.phase==='visit';
      if(visit){
        if(driving(i))continue;
        if(trip.state?.peers?.some(q=>!q.stale&&q.inside===22&&q.visit===s.to))continue;
        const [x,z,a,,bx,bz,cx,cz]=sites[s.to],X=x+1.65*cos(a),Z=z+1.65*sin(a);
        const side=reverse.get(s.to).indexOf(i)?[cx,cz]:[bx,bz];
        const dx=side[0]-X,dz=side[1]-Z,k=min(1,1.15/max(.01,hypot(dx,dz)));
        pose={x:X+dx*k,z:Z+dz*k,a:atan2(z-Z-dz*k,x-X-dx*k),speed:0};
      }
      if(!pose||list.length>=6||distance(pose.x,pose.z)>43||!world.ready(pose.x,pose.z))continue;
      const u=family(i).relative,pid='local:'+u.id;
      const actor=ui.pedestrians.resident({pid,...pose,car:-1,inside:0,name:u.name,look:u.look,profile:u.profile,hero:u.hero},cars,dt);
      const range=distance(actor.x,actor.z);
      Object.assign(actor,{localId:u.id,lane:i,activity:11,busy:visit,chatting:visit,clock:clockNow.time,laneArt:life.art,range,
        portrait:!!actor.hit||!!actor.bump||range<8&&abs(p.speed||0)<7&&portraits++<2});
      seen.add(pid);list.push(actor);
    }
    for(const id of walking)if(!seen.has(id))ui.pedestrians.forget(id);
    walking.clear();for(const id of seen)walking.add(id);
    return list;
  }
  return {state,incoming,driving,trips,reverse,track,outside,clear};
};
