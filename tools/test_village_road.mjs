import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import {Shuttle} from '../server/shuttle.mjs';

import {readDistrict} from '../server/shared_street.mjs';
const hooks={};
for(const name of ['drive_motion','herd_chase','cattle','shuttle']){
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
    else p.car=-1;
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
