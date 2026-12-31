import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {Shuttle} from '../server/shuttle.mjs';
const {garage}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
function fixture(type,offset,ms=72000){
  let clock=ms;
  const api={};
  for(const key of ['pedestrian_impact','shuttle','drive_motion','patrol_draw','pursuit']){
    compileFunction(read('js/village/'+key+'.js','utf8'),['window','Shuttle','performance','document'])(api,Shuttle,{now:()=>clock},{getElementById:()=>null});
  }
  const world={atlas:{garage,routes:[]},ground:()=>0,pass:()=>true,ready:()=>true,
    footPass:()=>true,walkCeiling:()=>Infinity,walkFloor:()=>0,orderCar:()=>true};
  const live={active:true,clock:()=>clock,nearby:()=>[]},hits=[];
  const {x,z,a}=Shuttle.sample(clock);
  const point=d=>({x:x+Math.cos(a)*d,z:z+Math.sin(a)*d,a});
  const p={...point(offset),inside:0,speed:0,car:type==='car'?0:-1,footY:0,lift:0,supportY:0};
  const motion=api.KubachiDriveMotion(world,p,(...q)=>hits.push(q));
  motion.reset();
  const people=api.KubachiPedestrians(world,(u,c,power)=>hits.push([u.pid,power]));
  const drops=[],notes=[],doors={open:true},walkers=[];
  const shuttle=api.KubachiShuttle({p,world,live,motion,pedestrians:people,law:{canTake:()=>true},free:()=>true,
    toast:m=>notes.push(m),doorSpot:c=>doors.open?{x:c.x-2*Math.sin(c.a),z:c.z+2*Math.cos(c.a)}:null,
    drop:q=>{drops.push(q);Object.assign(p,q,{ride:null,speed:0})}});
  const bus=shuttle.bus;
  let actor=p;
  if(type==='npc'||type==='resident'){
    actor=type==='npc'?motion.spawn(1,p.x,p.z,p.a,0,0):{...p,pid:'npc'};
    p.z-=12;
  }
  let patrol;
  if(type==='patrol'||type==='villager'){
    if(type==='patrol'){
      patrol=api.KubachiPursuit(world,p,motion,()=>{},()=>{});
      patrol.step(.01);
      for(const q of motion.traffic())Object.assign(q,{...point(-36),a:a+Math.PI});
      actor=patrol.actors().find(q=>q.police==='officer');
      Object.assign(actor,point(offset),{speed:0,nav:15});
    }else{
      actor=people.resident({...point(offset),pid:'v1',car:-1,speed:0},[],0);
    }
    walkers.push(actor);
  }
  if(type==='resident')walkers.push(actor);
  function tick(dt){
    clock+=dt*1000;
    shuttle.tick(dt,true,[],motion.traffic(),walkers);
    p.serviceBus=shuttle.visible?bus:null;
    patrol?.step(dt);
    motion.step(dt,0,0,0,0,false,[bus]);
    people.player(p,[bus],dt);
    for(const q of walkers)people.resident(q,[bus,...motion.traffic()],dt,true);
  }
  tick(0);
  if(type==='patrol'||type==='villager')p.ride=bus.pid;
  const gap=()=>Math.hypot(actor.x-bus.x,actor.z-bus.z)-garage[8][1]/2000-(actor.car>=0?garage[0][1]/2000:.215);
  return {p,actor,bus,hits,tick,gap,shuttle,point,world,live,motion,drops,doors,notes,walkers,skip:ms=>clock+=ms};
}
for(const type of ['walker','resident','npc','car']){
  test('Shuttle yields to '+type+', then accelerates without skipping blocked metres',()=>{
    for(const fps of [15,60]){
      const {actor,bus,tick,hits,shuttle,gap}=fixture(type,31);
      for(let j=0;j<fps*5;j++){
        tick(1/fps);assert(gap()>0,[type,j,bus.speed,gap()]);
      }
      assert(bus.speed<.1&&gap()<3,[type,bus.speed,gap()]);
      assert(!shuttle.prompt()&&!hits.length&&!bus.wait);
      actor.z-=9;
      const x=bus.x;
      for(let j=0;j<fps*3;j++){
        const v=bus.speed,old=bus.x;
        tick(1/fps);
        assert(bus.x-old<=14.9/fps);assert(bus.speed-v<3.4/fps);
      }
      assert(bus.x>x+6);
    }
  });
  test('A late cut-in by '+type+' transfers the impact to both bodies',()=>{
    for(const fps of [15,60]){
      const {actor,bus,tick,hits,gap}=fixture(type,type==='npc'||type==='car'?6.2:4.2);
      let fell=false;
      for(let i=0;i<fps;i++){
        tick(1/fps);fell||=!!actor.hit?.fall;
        assert(gap()>-.1,[type,gap()]);
      }
      assert(bus.speed<.1&&!bus.wait);
      if(actor.car<0)assert(fell&&hits.length===1);
      else if(type==='car')assert.equal(hits.length,1);
      else assert(actor.speed>1);
    }
  });
}
test('Shuttle passes under raised pedestrians and cannot be boarded at a jam',()=>{
  const {p,bus,tick,hits}=fixture('walker',12);
  p.footY=p.supportY=6;
  for(let i=0;i<40;i++)tick(.05);
  assert(!p.hit&&!hits.length&&bus.speed>10);
});
test('An approaching vehicle transfers momentum to a stationary shuttle',()=>{
  const {p,bus,tick,hits,gap}=fixture('car',-8,(Shuttle.halts[1].time+2)*1000);
  p.speed=17;
  for(let i=0;i<30;i++){tick(1/30);assert(gap()>-.22,gap())}
  assert(bus.wait>0&&hits.length===1&&p.speed<3,[bus.wait,hits.length,p.speed]);
});

test('Two clocks agree after a queue, and neither opens the doors on the road',()=>{
  const a=fixture('walker',31),b=fixture('walker',31);
  b.p.z-=9;
  for(let i=1;i<=480;i++){
    if(i===245)a.p.z-=9;
    a.tick(1/30);
    if(i%5===0)b.live.busLag=Shuttle.delay(a.bus.lag,a.p,72000+i*1000/30);
    b.tick(1/30);
    const diff=Math.hypot(a.bus.x-b.bus.x,a.bus.z-b.bus.z);
    if(i===239||i===480)assert(diff<1.6,[i,diff,a.bus.lag,b.bus.lag]);
    assert(!a.bus.wait&&!b.bus.wait);
  }
});
test('A head-on crash and a crossing runner at low FPS are solid',()=>{
  const {p,bus,tick,hits,gap}=fixture('car',8);
  p.a+=Math.PI;p.speed=9;
  for(let i=0;i<15;i++){tick(1/15);assert(gap()>-.15,[i,gap()])}
  assert(hits.length===1&&p.speed<5&&bus.speed<1,[hits.length,p.speed,bus.speed]);
  const q=fixture('walker',5.6);
  q.p.a+=Math.PI/2;
  q.p.z-=1.9;
  for(let i=0;i<12;i++){if(!q.p.hit)q.p.z+=.42;q.tick(1/15)}
  assert(q.p.hit?.fall&&q.hits.length===1);
});
test('Resume from suspension never jumps the service through a blockage',()=>{
  const {p,bus,tick,skip,gap}=fixture('walker',12);
  skip(12800);
  for(let i=0;i<30;i++){
    const x=bus.x,z=bus.z;
    tick(.065);
    assert(Math.hypot(x-bus.x,z-bus.z)<1.4);
    assert(gap()>-.1);
  }
  assert(p.hit||bus.speed<.1);
});

test('Echoing peak bus delay to the same driver and another passenger cannot perpetuate a jam',()=>{
  for(const latency of [0,3]){
    const a=fixture('walker',31),b=fixture('walker',31);
    b.p.ride=b.bus.pid;
    const samples=[0];let start;
    for(let i=0;i<525;i++){
      if(i===245){a.p.z-=9;start={...a.bus}}
      samples.push(Math.max(a.bus.lag,b.bus.lag));
      if(i%7===0)a.live.busLag=b.live.busLag=samples.at(-1-latency)||0;
      a.tick(1/30);b.tick(1/30);
      assert.equal(b.bus.x,b.p.x);
    }
    for(const q of [a,b])assert(Math.hypot(start.x-q.bus.x,start.z-q.bus.z)>52,[q.bus.lag,q.bus.speed]);
  }
});
test('Preview bends before reaching a stationary pedestrian on either leg of the route',()=>{
  const hits=[];
  for(let ms=0;ms<Shuttle.period*1000;ms+=1000){
    const q=Shuttle.sample(ms),dest=Shuttle.sample(ms+3500);
    if(q.wait||q.speed<1||dest.wait||Math.hypot(dest.x-q.x,dest.z-q.z)<6)continue;
    const a=fixture('walker',25,ms);
    Object.assign(a.p,{x:dest.x,z:dest.z,a:dest.a});
    for(let i=0;i<105;i++)a.tick(1/15);
    if(a.hits.length)hits.push(ms);
  }
  assert.deepEqual(hits,[]);
});

test('A stationary bystander with no heading does not corrupt the shuttle path',()=>{
  const a=fixture('walker',29);
  delete a.p.a;
  a.live.nearby=()=>[{car:-1}];
  for(let i=0;i<150;i++)a.tick(1/30);
  assert(a.bus.speed<.1&&a.gap()>0&&a.gap()<2);
});

test('Patrol and local walkers clear the swept turn on both legs with a passenger aboard',()=>{
  let cases=0;
  for(const type of ['patrol','villager'])for(let ms=0;ms<Shuttle.period*1000;ms+=1000){
    const start=Shuttle.sample(ms),dest=Shuttle.sample(ms+3500);
    if(start.wait||start.speed<1||dest.wait||Math.hypot(dest.x-start.x,dest.z-start.z)<6)continue;
    const {actor,bus,tick,hits,shuttle}=fixture(type,25,ms);
    Object.assign(actor,{x:dest.x,z:dest.z,a:dest.a});
    let closest=Infinity;
    for(let i=0;i<180;i++){
      const before={x:actor.x,z:actor.z};
      tick(1/15);
      assert(Math.hypot(before.x-actor.x,before.z-actor.z)<.215,'walker teleported');
      closest=Math.min(closest,Math.hypot(bus.x-dest.x,bus.z-dest.z));
    }
    assert(!hits.length&&closest<2&&shuttle.aboard(),[type,ms,closest,hits.length]);
    cases++;
  }
  assert(cases>500);
});

test('A patrol can use the other verge on a grade and waits when neither side is safe',()=>{
  for(const fps of [15,60])for(const grade of [-.23,.23]){
    const {world,bus,actor,point,hits,tick}=fixture('patrol',31);
    const origin=point(0),{a}=origin,C=Math.cos(a),S=Math.sin(a);
    const side=(x,z)=>(z-origin.z)*C-(x-origin.x)*S;
    let blocked=true;
    world.ground=(x,z)=>grade*((x-origin.x)*C+(z-origin.z)*S)+(side(x,z)>.65?-4:0);
    world.footPass=(u,x,z)=>!blocked||side(x,z)>-.6;
    for(let i=0;i<6*fps;i++)tick(1/fps);
    assert(bus.speed<.1&&Math.abs(side(actor.x,actor.z))<.1&&!actor.hit);
    blocked=false;
    for(let i=0;i<5*fps;i++){
      tick(1/fps);
      assert(side(actor.x,actor.z)<.1,'stepped over drop');
    }
    assert(!hits.length&&bus.x>actor.x+5&&actor.nav<1,'resume patrol after passing');
  }
});

test('Roadside exit needs a fresh action, retries a blocked door and holds the shuttle for alighting',()=>{
  for(const fps of [15,60]){
    const {actor,p,bus,shuttle,drops,doors,tick,hits}=fixture('npc',31);
    p.ride=bus.pid;
    shuttle.exit(); // order the next scheduled stop while moving
    for(let i=0;i<6*fps;i++)tick(1/fps);
    assert(shuttle.aboard()&&!drops.length&&!shuttle.prompt()&&!bus.wait&&bus.speed<.05);
    doors.open=false;shuttle.exit();
    for(let i=0;i<fps;i++)tick(1/fps);
    assert(shuttle.aboard()&&!drops.length);
    doors.open=true;
    for(let i=0;i<fps*.36;i++)tick(1/fps);
    assert.equal(drops.length,1);
    assert(!shuttle.aboard()&&Math.hypot(p.x-bus.x,p.z-bus.z)>1.75);
    actor.z+=9;
    for(let i=0;i<fps*.75;i++)tick(1/fps);
    assert(bus.speed<.1);
    for(let i=0;i<fps*3;i++)tick(1/fps);
    assert(bus.speed>3&&!hits.length&&!p.hit);
  }
});

test('A stationary remote player is never steered by a shuttle, and the passenger can get out',()=>{
  const {p,shuttle,bus,tick,point,live,hits,drops}=fixture('walker',30);
  const remote=Object.freeze({...point(31),pid:'stranger',car:-1,speed:0,remote:true});
  live.nearby=()=>[remote];
  p.ride=bus.pid;
  for(let i=0;i<240;i++)tick(1/30);
  assert(!hits.length&&!remote.heard&&bus.speed<.1);
  shuttle.exit();
  assert(!shuttle.aboard()&&drops.length===1);
  live.nearby=()=>[];
  for(let i=0;i<135;i++)tick(1/30);
  assert(bus.speed>4);
});

test('Traffic approaching head-on, crossing and ordinary UAZ patrols clear the bus without repeated impacts',()=>{
  for(const kind of ['oncoming','crossing','patrol','pinned'])for(const fps of [15,30,60]){
    const {p,actor:c,bus,point,tick,shuttle}=fixture('npc',34);
    p.ride=bus.pid;
    const a=bus.a,xy=(x,z)=>{
      const r=point(x);
      return [r.x-z*Math.sin(a),r.z+z*Math.cos(a)];
    };
    const cross=kind==='crossing',police=kind==='patrol'||kind==='pinned';
    const points=cross?[xy(31,-22),xy(31,35)]:[xy(60,0),xy(-120,0)];
    const [x,z]=cross?xy(31,-9):xy(kind==='pinned'?9:34,0),speed=cross?3.5:5.2;
    Object.assign(c,{x,z,a:a+(cross?Math.PI/2:Math.PI),lane:{points,id:3,speed},waypoint:1,speed});
    if(police)Object.assign(c,{police:'uaz',car:7,idle:true,lane:null,order:{speed:3.6,steer:0}});
    let contacts=0;
    const impact=bus.contact;
    bus.contact=(...args)=>{contacts++;impact(...args)};
    for(let i=0;i<16*fps;i++)tick(1/fps);
    assert(bus.x>point(55).x&&shuttle.aboard()&&contacts<=(kind==='pinned'?1:0),[kind,fps,contacts,bus.x]);
  }
});

test('The end of an ambient traffic segment is not a permanent barricade at a junction',()=>{
  const {routes,roads}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
  const samples=[];
  for(let t=0;t<Shuttle.period*1000;t+=140)samples.push({...Shuttle.sample(t),t});
  let tested=0;
  for(const [id,points] of routes.entries()){
    const [x,z]=points.at(-1),[X,Z]=points.at(-2);
    const dist=q=>Math.hypot(q.x-x,q.z-z);
    const near=samples.reduce((best,q)=>dist(q)<dist(best)?q:best);
    if(dist(near)>4.2)continue;
    const {world,actor:c,bus,p,tick}=fixture('npc',20,near.t-6000+Shuttle.period*1e3);
    Object.assign(world.atlas,{routes,roads});
    p.ride=bus.pid;
    Object.assign(c,{x,z,a:Math.atan2(z-Z,x-X),lane:{id,speed:5,points},waypoint:points.length,finished:true});
    const impact=bus.contact;
    let closest=Infinity,hits=0;
    bus.contact=(...args)=>{hits++;impact(...args)};
    for(let i=0;i<600;i++){
      tick(1/30);
      closest=Math.min(closest,dist(bus));
    }
    assert(dist(c)>10&&closest<=4.2&&!hits,[id,dist(c),closest,hits]);
    tested++;
  }
  assert(tested>=27);
});

test('The UAZ follows the opposite edge of the actual bend, including the tight turnaround',()=>{
  let tested=0;
  for(let t=0;t<Shuttle.period*1000;t+=2200){
    const from=Shuttle.sample(t),encounter=Shuttle.sample(t+4000);
    if(from.wait||from.speed<1||encounter.wait||Math.hypot(encounter.x-from.x,encounter.z-from.z)<10)continue;
    const {p,actor:c,bus,tick}=fixture('npc',34,t);
    p.ride=bus.pid;
    Object.assign(c,{x:encounter.x,z:encounter.z,a:encounter.a+Math.PI,police:'uaz',car:7,idle:true,
      speed:3.6,order:{speed:3.6,steer:0}});
    bus.contact=()=>assert.fail('shuttle hit patrol at '+t);
    let distance=Infinity;
    for(let i=0;i<270;i++){
      tick(1/15);
      distance=Math.min(distance,Math.hypot(bus.x-encounter.x,bus.z-encounter.z));
    }
    assert(distance<3.5,[t,distance]);
    tested++;
  }
  assert(tested>130);
});

test('A reversing patrol checks behind it for people, cars and cattle',()=>{
  const {p,actor:c,bus,walkers,live,point,tick}=fixture('npc',24);
  p.ride=bus.pid;
  c.a+=Math.PI;
  const rear={...point(28),car:-1,speed:0};
  walkers.push(rear);
  tick(.04);assert(!bus.rearClear(c));
  walkers.length=0;live.nearby=()=>[{...rear,car:3}];
  tick(.04);assert(!bus.rearClear(c));
  live.nearby=()=>[];p.cattle=[{...rear,walk:0}];
  tick(.04);assert(!bus.rearClear(c));
  p.cattle=[];tick(.04);assert(bus.rearClear(c));
});
