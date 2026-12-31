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
  for(const key of ['pedestrian_impact','shuttle','drive_motion']){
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
  const shuttle=api.KubachiShuttle({p,world,live,motion,law:{canTake:()=>true},free:()=>true});
  const bus=shuttle.bus;
  let actor=p;
  if(type==='npc'||type==='resident'){
    actor=type==='npc'?motion.spawn(1,p.x,p.z,p.a,0,0):{...p,pid:'npc'};
    p.z-=12;
  }
  function tick(dt){
    clock+=dt*1000;
    shuttle.tick(dt,true,[],motion.traffic(),type==='resident'?[actor]:[]);
    p.serviceBus=shuttle.visible?bus:null;
    motion.step(dt,0,0,0,0,false,[bus]);
    people.player(p,[bus],dt);
    if(type==='resident')people.resident(actor,[bus],dt,true);
  }
  tick(0);
  const gap=()=>Math.hypot(actor.x-bus.x,actor.z-bus.z)-garage[8][1]/2000-(actor.car>=0?garage[0][1]/2000:.215);
  return {p,actor,bus,hits,tick,gap,shuttle,point,world,live,skip:ms=>clock+=ms};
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
