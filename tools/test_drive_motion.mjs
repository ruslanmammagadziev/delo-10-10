// Tests the same substep integrator and atlas dimensions as the Telegram page.
import {strict as assert} from 'node:assert';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
const hooks={};
vm.compileFunction(read('js/village/drive_motion.js','utf8'),['window'])(hooks);
const {garage}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
const fixture=(ground=()=>0,pass=()=>true)=>{
  const p={x:0,z:0,a:0,car:0,speed:0};
  const impacts=[];
  const world={atlas:{garage,routes:[]},ground,pass,ready:()=>true};
  const m=hooks.KubachiDriveMotion(world,p,(kind,n)=>impacts.push([kind,n]));
  m.reset();
  return {p,m,impacts};
};
const near=(x,y,error=1e-6)=>assert(Math.abs(x-y)<error,x+' != '+y);

// A real-valued 19.5% approach, crest, downhill and run-out. Verify free
// fall directly (not just a positive height at one point in the animation).
let jumps=[];
for(const fps of [15,24,30,60,120]){
  const {p,m,impacts}=fixture(x=>Math.min(x*.195,0)-Math.min(Math.max(x,0)*.32,2.4));
  p.x=-8;p.speed=14;
  let lift=0,seconds=0,dip=0;
  for(let i=0;i<fps*2.5;i++){
    const {x,speed,a,airY,vy}=p,h=1/fps;
    m.step(h,airY==null?.3:-1,airY==null?0:1);
    if(airY!=null&&p.airY!=null){
      near(p.airY,airY+vy*h-4.905*h*h);
      near(p.vy,vy-9.81*h);
      near(p.x,x+speed*h);
      near(p.a,a);
      near(p.speed,speed); // braking and steering in air have no grip
      seconds+=h;
    }
    lift=Math.max(lift,p.lift);dip=Math.min(dip,p.dip);
    assert(Number.isFinite(p.flightPitch));
  }
  assert(lift>1.5&&lift<1.9&&seconds>.82&&seconds<1.16);
  assert(p.airY==null&&p.lift===0&&dip<-.04&&Math.abs(p.dip)<.001);
  assert.equal(impacts.filter(([k])=>k==='landing').length,1);
  jumps.push(lift);
}
assert(Math.max(...jumps)-Math.min(...jumps)<.06,'Frame-dependent flight');
// A cross-bank drops away towards level ground. A locked launch roll used
// to put one side of the car 35 cm underground before the landing frame.
for(const sign of [-1,1]){
  const {m,p}=fixture();
  p.roadY=p.roadPitch=p.roadRoll=0;p.speed=15;p.airY=.94;p.vy=-5.1;p.airTime=.95;
  p.flightRoll=sign*.527;p.flightPitch=.055;
  let lastRoll=p.flightRoll;
  for(let j=0;j<24;j++){
    m.step(1/60,.32);
    if(p.airY==null)break;
    const lowSide=.683*Math.abs(Math.sin(p.flightRoll));
    const lowAxle=1.112*Math.sin(p.flightPitch)*Math.cos(p.flightRoll);
    assert(lowSide+lowAxle-p.lift<.017,'Axle intersected road before landing');
    lastRoll=p.flightRoll;
  }
  assert.equal(p.lift,0);
  assert(Math.abs(lastRoll)<.17,'Roll snapped directly to the road');
}
for(const slope of [-.3,0,.26]){
  const {p,m}=fixture(x=>slope*x);
  p.speed=12;
  for(let j=0;j<150;j++){m.step(1/60,.28);assert.equal(p.lift,0,'Straight slope launched car')}
}
{
  const {p,m}=fixture(x=>x<4?0:-10);
  p.speed=16;
  for(let i=0;i<22;i++)m.step(1/60,.28);
  assert(p.airY!=null&&p.lift>3);
  m.reset();assert.equal(p.lift,0);assert.equal(p.airY,undefined);
}
function hit(target,side=0,speed=0){
  const {p,m,impacts}=fixture();
  p.speed=14;
  const b=m.spawn(1,7,side,0,target,speed);
  let contactAt;
  for(let j=0;j<36;j++){
    const initial=b.x;
    m.step(1/60,.27);
    if(!impacts.length&&!speed)near(initial,b.x); // no magnetism
    if(impacts.length&&!contactAt)contactAt=p.x;
    assert.equal(m.traffic()[0],b,'Car disappeared on impact');
  }
  assert.equal(impacts.length,1);
  assert.equal(impacts[0][0],'car');
  return {a:p,b,contactAt};
}
const centred=hit(0),heavy=hit(5),moving=hit(0,0,2);
assert(centred.b.x>9&&centred.b.speed>centred.a.speed);
near(centred.a.spin,0);near(centred.b.spin,0);
assert(heavy.b.speed<centred.b.speed&&heavy.a.speed<centred.a.speed);
assert(moving.contactAt>centred.contactAt+.3);
const left=hit(0,1),right=hit(0,-1);
assert(left.a.spin>.1&&left.b.z>1.2);
near(left.b.spin,-right.b.spin);near(left.b.z,-right.b.z);
for(const z of [-2,2]){
  const {p,m,impacts}=fixture();
  p.speed=17;
  const b=m.spawn(1,5,z,0,0);
  for(let j=0;j<9;j++)m.step(.077,.3);
  near(b.x,5);near(b.z,z);assert(p.x>b.x+4);assert.equal(impacts.length,0);
}
{
  const {p,m}=fixture();
  p.speed=15;
  const b=m.spawn(1,4,0,Math.PI,0,12);
  p.airY=2;
  near(m.impact(p,b),0);near(b.speed,12);
  p.airY=undefined;
  near(m.impact(p,b),27);
  assert(p.speed<0&&b.speed<0);near(p.speed-b.speed,3);
}
{
  let queries=0;
  const {p,m}=fixture(()=>0,(car,x,z)=>{
    queries++;
    return x<=2.2&&Math.abs(car.a)<=.04;
  });
  p.speed=19;
  for(let j=0;j<15;j++){
    m.step(.077,1,1);
    assert(Math.abs(p.a)<=.04&&p.x<=2.2);
  }
  assert(queries>55,'Swept rotation and translation expected');
  for(let j=0;j<15;j++)m.step(.077,-1,0);
  assert(p.x<1,'Stuck against wall');
}
console.log('Driving OK · 5 frame rates, apex '+Math.min(...jumps).toFixed(2)+'–'+Math.max(...jumps).toFixed(2)+' m · airborne controls, landing, centre and glancing hits, mass transfer, overtaking and wall recovery');
