import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import {Shuttle} from '../server/shuttle.mjs';

import {readDistrict} from '../server/shared_street.mjs';
const hooks={};
for(const name of ['drive_motion','herd_chase','cattle','shuttle','pedestrian_impact']){
  compileFunction(read('js/village/'+name+'.js','utf8'),['window','Shuttle'])(hooks,Shuttle);
}
const {sample,fields}=hooks.KubachiCattle;
const {garage}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

test('The same continuous two-way run serves the bazaar twice and stops before turning back',()=>{
  const halts=Shuttle.halts.map(({time})=>Shuttle.sample(1000*(time+1)));
  assert.deepEqual(halts.map(q=>q.stop),['Мечеть-маяк','Базарная площадь','Верхняя дорога','Базарная площадь']);
  for(const s of halts)assert(s.wait>=11.9&&s.speed===0);
  assert(gap(halts[1],halts[3])<5);
  assert(Math.abs(turn(halts[1].a,halts[3].a))>2.65);
  let prev=Shuttle.sample(0);
  for(let m=50;m<1000*Shuttle.period+300;m+=50){
    const c=Shuttle.sample(m);
    assert(gap(c,prev)<.655);
    assert(Math.abs(turn(c.a,prev.a))<.15);
    assert(Math.abs(c.speed-prev.speed)<.126);
    assert(gap(c,Shuttle.sample(m+1000*Shuttle.period))<.0001);
    prev=c;
  }
});

test('Mixed herds rest in small knots with outliers, then all stand up and cross at walking pace',()=>{
  assert(fields.filter(f=>f[3]===1).length>=4);
  for(const [j,[x,z,a,count,period,offset,water]] of fields.entries()){
    if(count>1){
      assert([5,6].includes(count));
      const group=Array.from({length:count},(_,i)=>sample(j,i,70-offset));
      assert(group.some(c=>c.bull));
      assert.equal(group.filter(c=>c.rest===1).length,2);
      assert(group.slice(0,4).every(c=>group.some(b=>c!==b&&gap(b,c)<3)));
      assert(group.slice(4).every(c=>group.slice(0,4).every(b=>gap(b,c)>3)));
    }
    for(let i=0;i<count;i++){
      let last=sample(j,i,0),cross=0,graze=0;
      for(let t=1;t<=period*20;t++){
        const c=sample(j,i,t/10);
        assert(gap(c,last)<.166);
        assert(Math.abs(turn(c.a,last.a))<.16);
        assert(!(c.rest&&c.walk));
        if(Math.abs((c.z-z)*Math.cos(a)-(c.x-x)*Math.sin(a))<3.6)cross++;
        if(c.graze>.9)graze++;
        last=c;
      }
      if(!water)assert(cross>0&&cross<period*1.1);
      assert(graze>10);
    }
  }
});

function drive(routes=[],orderCar=()=>true){
  const p={x:0,z:0,a:0,car:0,speed:0},hits=[];
  const world={atlas:{garage,routes},ground:()=>0,pass:()=>true,ready:()=>true,orderCar};
  const motion=hooks.KubachiDriveMotion(world,p,(...args)=>hits.push(args));
  motion.reset();
  return {p,motion,hits,world};
}

test('Lifting off yields to an animal and leaves the shoulder alone',()=>{
  for(const fps of [20,60]){
    const {p,motion,hits}=drive();
    p.cattle=[{x:31,z:0,a:Math.PI/2,walk:0}];p.speed=16;
    for(let i=0;i<fps*6;i++)motion.step(1/fps,0);
    assert(p.speed<.2&&p.x<28&&p.x>25,[p.speed,p.x]);
    p.cattle[0].z=6;
    for(let i=0;i<fps*4;i++)motion.step(1/fps,1);
    assert(p.speed>5&&p.x>34);
    assert.equal(hits.length,0);
  }
});

test('Rolling traffic spawns outside the speed-dependent horizon, persists on approach and waits for meshes',()=>{
  const clock=Date.now;
  try{
    let ms=0;Date.now=()=>ms;
    const points=Array.from({length:241},(_,i)=>[i*4.5-540,0]);
    const {p,motion}=drive(Array.from({length:20},(_,i)=>points.map(([x])=>[x,6+i*3])),()=>ms>1500);
    let prior=new Set(),created=0;
    for(let i=0;i<600;i++){
      p.speed=22;ms+=50;motion.step(.05,1);
      const next=new Set(motion.traffic());
      if(ms<=1500)assert.equal(next.size,0);
      for(const c of next)if(!prior.has(c)){assert(gap(c,p)>119);created++}
      for(const c of prior)if(!next.has(c))assert(gap(c,p)>147);
      prior=next;
    }
    assert(created>=3,created);
  }finally{Date.now=clock}
});

test('The three crossings on the timetable stay clear on both legs of a shuttle circuit',()=>{
  for(let t=0;t<Shuttle.period;t+=.1){
    const bus=Shuttle.sample(1000*t);
    for(const j of [3,4,5])assert(gap(bus,sample(j,0,t))>3.7);
  }
});

for(const mode of ['escaped','caught','left'])test('Herd pursuit · '+mode,()=>{
  const {world,p,motion}=drive(),events=[];
  const chase=hooks.KubachiHerdChase(world,fields,sample);
  const [x,z,a]=fields[0];
  Object.assign(p,{x:x-27*Math.cos(a),z:z-27*Math.sin(a),a,speed:12});
  let down=false,rose=false,follow=false,seen=false;
  const dt=1/30;
  for(let i=0;i<900&&events.length<2;i++){
    const t=6+i*dt;
    p.cattle=Array.from({length:6},(_,j)=>chase.pose(0,j)||sample(0,j,t));
    if(!chase.active||mode==='escaped')motion.step(dt,1);
    else if(mode==='caught')p.speed=0;
    else {p.car=-1;p.inside=1}
    chase.update(p,t,dt,0,true,e=>events.push(e));
    if(!chase.active)continue;
    assert.equal(p.herd.length,6);
    const cow=chase.active.members.find(c=>c.struck);
    if(Math.abs(cow.fall)>.95)down=true;
    if(down&&!cow.fall&&cow.speed>1)rose=true;
    if(chase.active.members.some(c=>!c.struck&&c.speed>2))follow=true;
    const district=readDistrict({district:{rows:[],herd:p.herd},car:0},p,1000);
    if(!seen&&district.herd?.length===6){
      const witness=hooks.KubachiHerdChase(world,fields,sample);
      witness.visitors({},dt,[{district}]);
      assert(witness.pose(0,cow.id)?.remote);
      seen=true;
    }
  }
  assert.deepEqual(events,['start',mode]);
  assert(seen);
  if(mode!=='left')assert(down&&rose&&follow,[down,rose,follow]);
  assert(!p.herd);
});

test('Observer accepts only bounded poses, never a remote pursuit or reward',()=>{
  const good=[4,12,0,1.3,12,0,0,1];
  const rows=[good,good,[5,250,0,0,0,0,0,1],[9,0,0,0,1,16,0,0],[1,'x',0,0,1,0,0,1]];
  const packet={car:0,district:{rows:[],herd:rows}};
  const out=readDistrict(packet,{x:0,z:0},1234);
  assert.deepEqual(out.herd,[good]);
  assert.equal(readDistrict({...packet,car:-1},{x:0,z:0},1234).herd,undefined);
});

function cornered(fps,side=0,knockback=false){
  const {world,p}=drive(),events=[],hits=[];
  const herd=hooks.KubachiHerdChase(world,fields,sample);
  const c=sample(0,0,8),dt=1/fps;
  Object.assign(world,{walkFloor:()=>0,footPass:()=>true,walkCeiling:()=>Infinity});
  const people=hooks.KubachiPedestrians(world);
  p.footY=p.supportY=0;
  Object.assign(p,{x:c.x,z:c.z,a:0,speed:10,cattle:[c]});
  let time=8;
  function step(){
    time+=dt;
    if(knockback)people.player(p,[],dt);
    herd.update(p,time,dt,0,true,e=>events.push(e),q=>{
      hits.push(q);
      if(knockback)people.herdHit(p,q);
      else if(q.kind==='gore')p.hit={gored:true,age:0};
    });
    if(!knockback&&p.hit&&(p.hit.age+=dt)>3.35)delete p.hit;
  }
  step();p.speed=0;p.cattle=[];
  const [cow]=herd.active.members;
  const l=garage[0][1]/2000,w=garage[0][2]/2000;
  const [x,z,a]=[[l+1.57,0,Math.PI],[-l-1.57,0,0],[0,w+1.57,-Math.PI/2],[0,-w-1.57,Math.PI/2]][side];
  herd.active.members=[cow];
  delete cow.down;
  Object.assign(cow,{x:p.x+x,z:p.z+z,a,speed:0,rest:0,fall:0,stagger:0,restStart:0});
  herd.active.next=0;
  return {p,herd,world,cow,events,hits,step};
}
test('Both horn tips count as a single contact on the actual body panel at 15 and 60 Hz',()=>{
  for(const fps of [15,60])for(const [side,normal] of [[1,0],[-1,0],[0,1],[0,-1]].entries()){
    const {p,step,hits,cow}=cornered(fps,side);
    let dip=false,rise=false,shared=false;
    for(let i=0;i<fps*2;i++){
      step();
      dip||=cow.ram<-.8&&!hits.length;
      rise||=dip&&cow.ram>.55;
      if(p.herd?.[0][8]<-.8)shared=true;
    }
    assert(dip&&rise&&shared);
    assert.equal(hits.length,1);
    const [q]=hits;
    assert.deepEqual([q.kind,q.nx,q.nz],['horn',...normal]);
    assert(q.at>0&&q.at<1&&q.power>=6);
  }
});
test('Dodge during windup, wall and vertical separation all prevent damage',()=>{
  for(const attempt of ['move','wall','height']){
    const {p,step,world,hits}=cornered(30);
    for(let i=0;i<11;i++)step();
    if(attempt==='move')p.z+=4;
    if(attempt==='wall')world.pass=()=>false;
    if(attempt==='height')p.lift=2;
    for(let i=0;i<26;i++)step();
    assert.equal(hits.length,0,attempt);
  }
});
test('On foot the owner falls, gets time to stand, can be trampled once, and the herd eventually leaves',()=>{
  for(const fps of [15,60]){
    const {p,step,cow,herd,hits,events}=cornered(fps);
    p.car=-1;cow.x=p.x+1.58;cow.z=p.z;
    const falls=[];
    let shared=false;
    for(let i=0;i<fps*14;i++){
      const count=hits.length;
      step();
      if(hits.length>count&&hits.at(-1).kind==='gore')falls.push(i/fps);
      if(i<fps)assert(!p.hit);
      if(cow.stamp>0){
        const d=readDistrict({car:-1,onFootHerd:true,district:{rows:[],herd:p.herd}},p,1000);
        shared||=d?.herd?.[0][9]>0;
      }
    }
    assert.deepEqual(events,['start','foot','gore','gore','down']);
    assert.equal(hits.filter(q=>q.kind==='stomp').length,2);
    assert(shared&&!p.hit&&!herd.active&&falls[1]-falls[0]>4.95);
  }
});
test('Parked chassis shields the driver and re-entry changes the target',()=>{
  const {p,step,cow,hits,herd}=cornered(30);
  p.park={x:p.x,z:p.z,a:0,car:0};p.car=-1;
  p.z+=1.5;cow.z=p.z-3.1;cow.x=p.x;
  for(let i=0;i<41;i++){step();assert(Math.abs(cow.z-p.park.z)>1.4||Math.abs(cow.x-p.park.x)>2.2)}
  assert(!hits.length&&herd.active.foot);
  Object.assign(p,p.park);delete p.park;
  for(let i=0;i<90;i++)step();
  assert(hits.length&&hits.every(q=>q.kind==='horn')&&!herd.active.foot);
});

test('A stamp beside the torso misses, even when the animal is close to the driver',()=>{
  for(const fps of [15,30,60]){
    const {p,step,cow,herd,hits}=cornered(fps);
    p.car=-1;step();
    p.hit={gored:true,age:.82};
    Object.assign(cow,{x:p.x,z:p.z+1.88,a:-Math.PI/2,stamp:.18});
    herd.active.stomper=cow;
    for(let i=0;i<fps*.7;i++)step();
    assert(!hits.length);
  }
});

test('A knocked-back driver can only be trampled by a foot that reaches the new position',()=>{
  for(const fps of [15,30,60]){
    const {p,step,cow,herd,hits}=cornered(fps,0,true);
    p.car=-1;cow.x=p.x+1.58;cow.z=p.z;
    const start=p.x;
    // The second animal closes from the far side after the driver falls.
    const second={...cow,id:1,x:p.x-3.1,a:0,ready:4};
    herd.active.members.push(second);
    let contact=false;
    for(let i=0;i<fps*5.7;i++){
      const n=hits.length;
      step();
      if(hits.length===n||hits.at(-1).kind!=='stomp')continue;
      const {foot,cow:q}=hits.at(-1);
      const x=foot.x-p.x,z=foot.z-p.z,u=Math.cos(p.a),v=Math.sin(p.a);
      const t=Math.max(-.7,Math.min(.7,x*u+z*v));
      assert(Math.hypot(x-u*t,z-v*t)<.351&&q.stamp<=.08&&p.hit?.gored);
      assert(start-p.x>.8&&!contact);
      contact=true;
    }
    assert(contact&&!p.hit);
  }
});
test('Local pedestrians do not resume their route through the car after the driver exits',()=>{
  const {world,p}=drive();
  const people=hooks.KubachiPedestrians(world);
  p.park={...p,car:0,parked:true};p.car=-1;
  for(let i=0;i<120;i++){
    const walk={x:0,z:2-i/30,a:-Math.PI/2,car:-1,pid:'local:1'};
    const u=people.resident(walk,[p],1/30);
    assert(Math.abs(u.z)>garage[0][2]/2000);
  }
});

function outsideCow(c,car){
  const u=Math.cos(car.a),v=Math.sin(car.a);
  const s=c.bull?1.12:.9+.123*(c.id*7%11)/10;
  for(const m of [-.565,0,.695]){
    const x=c.x-car.x+m*s*Math.cos(c.a),z=c.z-car.z+m*s*Math.sin(c.a);
    const d=Math.hypot(Math.max(0,Math.abs(x*u+z*v)-garage[car.car][1]/2000),
      Math.max(0,Math.abs(z*u-x*v)-garage[car.car][2]/2000));
    assert(d>=s*.39-1e-6,'animal inside vehicle '+[c.id,d,c.x,c.z,car.x,car.z]);
  }
}

test('A scheduled crossing waits at a van instead of moving through it, then resumes without snapping',()=>{
  for(const fps of [15,60])for(const kind of ['park','drive','peer','bus','traffic']){
    const {world,p}=drive(),herd=hooks.KubachiHerdChase(world,fields,sample);
    const [x,z,a]=fields[0],van={x,z,a,car:8};
    p.car=-1;
    if(kind==='park')p.park=van;
    if(kind==='drive')Object.assign(p,van);
    if(kind==='bus')p.serviceBus=van;
    const dt=1/fps;
    let last;
    for(let n=0;n<=fps*24;n++){
      const t=n*dt;
      if(n===fps*15){p.car=-1;p.park=p.serviceBus=null}
      herd.road(p,t<15&&kind==='peer'?[van]:[],t<15&&kind==='traffic'?[van]:[]);
      const c=herd.pasture(p,0,0,t,dt);
      if(t<15){
        outsideCow(c,van);
        assert((c.z-z)*Math.cos(a)-(c.x-x)*Math.sin(a)<0,'changed sides while blocked');
      }
      if(last)assert(gap(last,c)<dt*2.6,'scheduled cow teleported '+[t,gap(last,c)]);
      last=c;
    }
    assert(gap(last,sample(0,0,24))<.1);
  }
});

test('A pursuing cow stays outside the chassis during turns, a second impact and getting back up',()=>{
  for(const fps of [15,60]){
    const {p,herd,cow,step}=cornered(fps);
    p.cattle=[cow];
    let fallen=false;
    for(let n=0;n<fps*4;n++){
      p.sweepFrom={x:p.x,z:p.z,a:p.a};
      p.speed=n<fps*.85?5:0;
      p.x+=p.speed/fps;
      if(n>fps)p.a+=.75/fps;
      step();
      outsideCow(cow,p);
      fallen||=cow.down!=null;
    }
    assert(fallen&&cow.down==null);
  }
});

test('Bystanders on the charging line fall, recover, and a second client reports its own contact only',()=>{
  for(const fps of [15,60]){
    const {world,p}=drive(),dt=1/fps;
    const herd=hooks.KubachiHerdChase(world,fields,sample),ped=hooks.KubachiPedestrians(world);
    const walker={pid:'v1',x:0,z:0,a:0,car:-1,speed:0,footY:0};
    const resident=ped.resident(walker,[],dt),officer={...walker,police:'officer',x:.5};
    const missed={...walker,z:1.35},bridge={...walker,footY:4};
    Object.assign(p,walker,{x:1});
    let hits=0;
    for(let i=0;i<=fps;i++){
      const x=-4+10*i*dt;
      const district=readDistrict({car:0,district:{rows:[],herd:[[2,x,0,0,10,0,0,1,0,0]]}},{x:4,z:0},1000);
      herd.visitors(p,dt,[{district}]);
      herd.update(p,i*dt,dt,0,true,()=>{},e=>{hits++;ped.herdHit(p,e)},[resident,officer,bridge,missed],ped.herdHit);
      ped.resident(walker,[],dt);ped.resident(officer,[],dt,true);
    }
    assert.equal(hits,1);
    assert(p.hit?.gored&&officer.hit?.fall&&resident.hit?.fall);
    assert(!bridge.hit&&!missed.hit&&!herd.active);
    for(let i=0;i<fps*4;i++){ped.resident(walker,[],dt);ped.resident(officer,[],dt,true)}
    assert(!officer.hit&&!resident.hit);
  }
});

test('An officer cannot walk through a stopped van even when the live AI already wrote the new position',()=>{
  const {world}=drive(),feet=hooks.KubachiPedestrians(world);
  const van={car:8,x:0,z:0,a:.6,speed:0,kind:'bus'};
  const u=Math.cos(van.a),v=Math.sin(van.a);
  const officer={car:-1,x:-2*v,z:2*u,a:-1,police:'officer'};
  for(let i=0;i<80;i++){
    officer.x+=.17*v;officer.z-=.17*u;
    feet.resident(officer,[van],1/30,true);
    assert(officer.z*u-officer.x*v>=garage[8][2]/2000+.214&&!officer.hit);
  }
});
