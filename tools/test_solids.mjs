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
console.log('5000 hulls, corner clearance, pedestrian miss, overhead, stagger, fall, recovery at 15–120 FPS');
