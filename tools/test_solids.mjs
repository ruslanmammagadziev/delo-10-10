import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import T from '../js/vendor/three.min.js';
const hooks={};
for(const file of ['solids','pedestrian_impact']){
  compileFunction(readFileSync('js/village/'+file+'.js','utf8'),['window'])(hooks);
}
const {faceHit,check}=hooks.KubachiSolids;
let seed=829;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*2-1);
for(let j=0;j<5000;j++){
  const f=Array.from({length:9},()=>4*rand());
  const x=rand(),z=rand(),y=rand(),a=Math.PI*rand(),c=Math.cos(a),s=Math.sin(a);
  const car=j%2===1,l=car?2.25:.235,w=car?.91:.235,h=car?.64:.69;
  const v=(i,k)=>new T.Vector3((f[0]-x)+(i?f[i]:0),f[2]-y+(i?f[k]:0),f[1]-z+(i?f[i+1]:0)).applyAxisAngle(new T.Vector3(0,1,0),a);
  const box=new T.Box3(new T.Vector3(-l,-h,-w),new T.Vector3(l,h,w));
  const hit=box.intersectsTriangle(new T.Triangle(v(0),v(3,7),v(5,8)));
  assert.equal(faceHit(f,x,y,z,c,s,l,h,w),hit,'SAT vs Three.js '+j);
}
const r=[{g:{visible:true},grid:new Map([[0,[[2,.75,0,0,.09,0,0,0,2,0,true]]]])}];
assert(check(r,0,0,.21,1.35,0,2.15,.87),'narrow post on bumper corner');
assert(!check(r,0,0,2.05,3.55,0,2.15,.87),'clears post at height');
assert(check(r,1.85,.65,.31,1.7,.44,.22,.22),'walk into post');
assert(!check(r,1.55,.65,.31,1.7,.44,.22,.22),'walk past post');
const world={ground:()=>0,pass:(p,x,z)=>x<3,atlas:{garage:[[0,4000,1700,1500]]}};
function run(speed,z=0,y=0,fps=60){
  let events=0;
  const people=hooks.KubachiPedestrians(world,()=>events++);
  const c={car:0,x:speed<0?4:-4,z,a:0,speed,airY:y};
  const person={pid:'v0',x:0,z:0,a:.2,car:-1},dt=1/fps;
  let peak=0,fall=false,hit=false,u;
  const total=2/Math.abs(speed)+7;
  for(let f=0;f<fps*total;f++){
    c.x+=dt*c.speed;u=people.resident(person,[c],dt);
    if(!hit&&Math.abs(c.x)>2.216)assert.equal(u.x,0,'no anticipation');
    hit||=!!u.hit;fall||=!!u.hit?.fall;
    peak=Math.max(peak,u.lift||0);
    assert(u.x<3,'stopped at wall');
  }
  assert(!u.hit&&Math.hypot(u.x,u.z)<.02,'got up and rejoined path');
  return {events,peak,fall};
}
for(const fps of [15,30,60,120]){
  assert.equal(run(14,1.09,0,fps).events,0);
  assert.equal(run(14,0,2,fps).events,0);
  assert.equal(run(.6,0,0,fps).events,0);
  const slow=run(2,0,0,fps);assert(slow.events===1&&!slow.fall);
  for(const v of [-5,14,22]){
    const hit=run(v,.52,0,fps);assert(hit.fall&&hit.events===1&&hit.peak>.08);
  }
}
// A crawling car covers the waypoint. With a wall on the near side the
// resident must use the far side, including when the car reverses.
for(const fps of [15,30,60,120])for(const direction of [1,-1])for(const a of [0,.83]){
  const dt=1/fps,b=Math.sin(a),f=Math.cos(a),side=(x,z)=>z*f-x*b;
  const road={...world,pass:(_,x,z)=>side(x,z)<.97};
  const people=hooks.KubachiPedestrians(road,()=>assert.fail('penalty for a slow pass'));
  const walker={pid:'yield',car:-1,x:-b*.12,z:f*.12,a};
  const c={car:0,x:-4*f*direction,z:-4*b*direction,a,speed:.6*direction};
  let u,clear=false;
  for(let i=0;i<fps*11;i++){
    c.sweepFrom={x:c.x,z:c.z,a};
    c.x+=dt*c.speed*f;c.z+=dt*c.speed*b;
    u=people.resident(walker,[c],dt);
    assert(side(u.x,u.z)<.97,'crossed wall while yielding');
    assert((people.contact(c,u,0)?.depth||0)<.002,'walked inside the car');
    if(side(u.x,u.z)<-1.06&&Math.abs((u.x-c.x)*f+(u.z-c.z)*b)<.5)clear=true;
  }
  assert(clear&&Math.hypot(u.x-walker.x,u.z-walker.z)<.02,'missed open side or route');
}
// Catch a walking resident from behind. Include a slow initial tap, then
// accelerate while the same bumper is still touching. No second penalty.
for(const fps of [15,30,60,120])for(const direction of [1,-1]){
  const dt=1/fps,walker={pid:'resident',x:0,z:0,a:direction>0?0:Math.PI,car:-1,speed:.5};
  const road={...world,pass:()=>true};
  let events=0;
  const people=hooks.KubachiPedestrians(road,()=>events++);
  const c={car:0,x:-2.28*direction,z:0,a:0,speed:1.5*direction};
  let light=false,down=false;
  for(let frame=0;frame<fps*5;frame++){
    if(frame*dt>.24)c.speed=6*direction;
    c.sweepFrom={x:c.x,z:c.z,a:c.a};
    c.x+=dt*c.speed;
    walker.x+=dt*.5*direction;
    const u=people.resident(walker,[c],dt);
    if(u.hit?.fall){down=true;assert(u.hit.forward,'turned round on a rear impact')}
    else if(u.hit)light=true;
    if(u.hit)assert((people.contact(c,u,0)?.depth||0)<.03,'body inside moving car');
  }
  assert(light&&down&&events===1,'failed to escalate at '+fps+' FPS');
}
const people=hooks.KubachiPedestrians(world);
const walker={x:0,z:0,a:0,car:-1};
const bumper={car:0,x:-2.1,z:0,a:0,speed:0,sweepFrom:{x:-2.5,z:0,a:0}};
assert(people.contact(bumper,walker,.05).power>7,'same-frame braking erased impact');
assert(!people.contact({...bumper,lift:3},walker,.05),'flying car hit pedestrian');
assert(people.contact({...bumper,remote:true,travelSpeed:2},walker,.05).power<=2,'smoothing boosted speed');
assert(people.contact({...bumper,remote:true,travelSpeed:0},walker,.05).power===0);
const grade={...bumper,sweepFrom:{...bumper.sweepFrom,y:0},roadPitch:.85};
assert(people.contact(grade,{...walker,footY:1.55},.05),'nose of uphill car missed feet');
assert(!people.contact(grade,{...walker,footY:-1},.05),'lower road hit through bridge');
const turn={car:0,x:0,z:0,a:0,speed:0,sweepFrom:{x:0,z:0,a:-.14}};
assert(people.contact(turn,{...walker,x:1.7,z:1.04},.05).power>3.45,'turning corner missed walker');
console.log('5000 hulls, corner clearance, pedestrian miss, overhead, stagger, fall, recovery at 15–120 FPS');
