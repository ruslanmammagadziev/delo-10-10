// Tests the same substep integrator and atlas dimensions as the Telegram page.
import {strict as assert} from 'node:assert';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
const hooks={};
vm.compileFunction(read('js/village/drive_motion.js','utf8'),['window'])(hooks);
const {garage}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
vm.compileFunction(read('js/village/special_cars.js','utf8'),['window'])(hooks);
garage.push(...hooks.KubachiSport.specs);
const fixture=(ground=()=>0,pass=()=>true)=>{
  const p={x:0,z:0,a:0,car:0,speed:0};
  const impacts=[];
  const world={atlas:{garage,routes:[]},ground,pass,ready:()=>true};
  const m=hooks.KubachiDriveMotion(world,p,(kind,n)=>impacts.push([kind,n]));
  m.reset();
  return {p,m,impacts};
};
const near=(x,y,error=1e-6)=>assert(Math.abs(x-y)<error,x+' != '+y);

// A fully tuned Tesla used to gain speed forever on a descent. An impact
// must still be able to push it past the limiter, then bleed off gradually.
for(const fps of [15,30,60,120]){
  const {p,m}=fixture(x=>-.42*x);
  p.car=11;p.speed=40;
  for(let i=0;i<fps*3;i++)m.step(1/fps,1,0,3);
  near(p.speed,45.5);
  p.speed=47;
  m.step(1/fps,1,0,3);
  assert(p.speed>46&&p.speed<47,'Sudden cut or acceleration after an impact');
  for(let i=0;i<fps;i++)m.step(1/fps,1,0,3);
  near(p.speed,45.5);
}
// Approach each limit from below. Read actual motion, not the HUD.
for(const fps of [15,30,60,120])for(let car=0;car<garage.length;car++){
  const flat=car===11?35:car===10?30:car===0?19+10/3.6:19;
  for(const slope of [-.15,0,.15]){
    const {p,m}=fixture((x,z)=>slope*x+.04*z);
    p.car=car;p.speed=flat-4;
    for(let i=0;i<fps*11;i++)m.step(1/fps,1);
    near(p.speed,flat-slope*(slope>0?14:17));
  }
}

// The concept car can hold altitude, steer, refuse a blocked landing
// and return to tyre control. Ordinary vehicles cannot engage the jets.
for(const fps of [15,30,60,120]){
  let blocked=false;
  const {p,m}=fixture(()=>0,c=>!blocked||c.airY>5);
  const tick=(seconds,g=0,s=0)=>{for(let i=0;i<seconds*fps;i++)m.step(1/fps,g,s)};
  p.car=10;assert(!m.toggleFlight());
  p.car=11;assert(m.toggleFlight());
  tick(4);near(p.lift,18,.04);
  blocked=true;m.toggleFlight();tick(.1);assert(p.hover&&!p.descend&&p.lift>17);
  tick(1,1,.5);assert(p.a>.4&&p.x>4);
  blocked=false;m.toggleFlight();tick(5);
  assert(!p.hover&&p.airY==null&&p.lift===0);
  tick(1,1);assert(p.speed>8);
}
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
// The obstacle is below the car at the time of the horizontal test.
// Gravity must find the top, rather than leave both pedals blocked inside.
for(const fps of [15,30,60,120]){
  for(const wall of [false,true]){
    const top=x=>x>1&&x<8?.42+.08*(x-1):0;
    const pass=(c,x)=>x<=(wall?4.7:80)&&(c.airY??0)>=top(x);
    const {m,p,impacts}=fixture(()=>0,pass);
    p.speed=10;p.roadY=p.roadPitch=p.roadRoll=0;p.vy=-4;p.airY=1.54;
    let landed=false,topSpeed=0;
    function drive(input,seconds){
      for(let j=0;j<fps*seconds;j++){
        const before=p.x;
        m.step(1/fps,input,0);
        assert(pass(p,p.x),'Vertical step left hull inside obstacle');
        assert(Math.abs(p.x-before)<20/fps,'Discontinuous recovery');
        if(p.supported){landed=true;topSpeed=Math.max(topSpeed,p.speed)}
      }
    }
    drive(1,1.6);
    assert(landed,'Should find a raised support');
    if(wall){
      assert(p.x>4.5&&p.x<=4.7,'Must stop in front of wall');
      drive(-1,2);
      assert(p.x<0,'Cannot reverse after landing against wall');
    }else{
      assert(topSpeed>10&&p.x>13,'Throttle should work while supported');
    }
    assert(!p.supported&&p.airY==null&&p.lift===0);
    assert(impacts.filter(([kind])=>kind==='landing').length<=1);
    m.reset();assert.equal(p.supported,false);
  }
}
// A stopped car wedged diagonally against two corners should not move
// by itself. Holding power can get it out through the open side.
{
  const pass=(c,x,z)=>Math.abs(x-z)<.12||z>.23;
  const {m,p}=fixture(()=>0,pass);
  for(let i=0;i<30;i++)m.step(1/30);
  near(p.x,0);near(p.z,0);
  for(let i=0;i<75;i++){
    m.step(1/30,1);assert(pass(p,p.x,p.z));
  }
  assert(p.x>2&&p.z>.23,'No progress out of the open side');
}
// A thumb reversal should take priority over lingering lock. A short
// correction must not engage the drift brake or dump motorway speed.
for(const fps of [15,30,60,120])for(let car=0;car<garage.length;car++){
  const {m,p}=fixture(),dt=1/fps;
  const top=car===11?35:car===10?30:car===0?19+10/3.6:19;
  p.car=car;p.speed=top;
  const drive=(seconds,u)=>{for(let j=0;j<Math.round(seconds*fps);j++)m.step(dt,1,u)};
  drive(.2,1);
  const right=p.a;
  // Compare lateral velocity rather than demanding the same yaw at 68
  // and 126 km/h. A fixed minimum angle required more than 2g at speed.
  const lateral=top*Math.sin(right);
  assert(lateral>.96&&lateral<1.95,'Short tap response '+[fps,car,right,lateral]);
  drive(.067,-1);
  assert(p.turn<-.18&&p.a<right,'Steering reversed late '+[fps,car]);
  drive(.14,0);
  assert(!p.drifting&&Math.abs(p.turn)<.03&&Math.abs(p.sway)<.01);
  near(p.speed,top);
  const start=p.a;
  for(let j=0;j<fps;j++){
    const before=p.a;
    m.step(dt,1,1);
    assert((p.a-before)*p.speed/dt<12.6,'Excess lateral acceleration '+[fps,car]);
  }
  const sweep=top*(p.a-start);
  assert(p.speed<top-1&&p.speed>top-4.9&&sweep>7.1&&sweep<11.4,'Long bend '+[fps,car,p.speed,sweep]);
  drive(.8,0);
  assert(p.speed>top-2,'Throttle did not recover');
}

// Fully tuned cars still have steering on washboard, a narrow ridge across
// both tracks and repeated potholes on the outside wheels.
for(const fps of [15,30,60,120])for(let car=0;car<garage.length;car++){
  const ground=(x,z)=>.022*Math.sin(10*x)+(Math.abs(x-6)<.32?.065:0)
    -(z<0&&x%3.7<.63?.083:0);
  const {p,m,impacts}=fixture(ground);
  p.car=car;p.speed=m.levelSpeed(car)+6;
  let vibration=0;
  for(let j=0;j<2*fps;j++){
    const t=j/fps,before=p.a;
    m.step(1/fps,1,t<.45?0:t<.7?1:t<1?-1:0,3);
    assert(p.airY==null&&!p.drifting&&!p.sway,'False flight or skid '+[car,fps,t]);
    if(t>=.5&&t<.7)assert(p.a>before);
    if(t>=.8&&t<1)assert(p.a<before);
    vibration+=p.chassis.y**2;
  }
  assert(Math.sqrt(vibration/(2*fps))<.018&&!impacts.length,'Chassis vibration '+[car,fps]);
  m.reset();assert.equal(p.chassis,null);
}
// Full pedal and full brake, no tuning. Sample elapsed time at the target
// speed rather than at the end of a display frame.
const sprint=[],stopping=[],turning=[],ride=[];
for(let car=0;car<garage.length;car++){
  const {p,m}=fixture();
  p.car=car;
  for(let j=0;j<600;j++){
    const v=p.speed;
    m.step(1/60,1);
    if(p.speed>=50/3.6){sprint.push((j+(50/3.6-v)/(p.speed-v))/60);break}
  }
  p.x=0;p.speed=14;
  for(let j=0;j<240&&p.speed>0;j++)m.step(1/60,-1);
  assert(p.speed<=0);
  stopping.push(p.x);
  p.a=0;p.speed=3;
  for(let j=0;j<120;j++){p.speed=3;m.step(1/60,.15,1)}
  const a=p.a;
  p.speed=3;m.step(1/60,.15,1);
  turning.push(3/((p.a-a)*60));
  assert(turning[car]>3.8&&turning[car]<5.3);
  p.speed=14;
  for(let j=0;j<36;j++)m.step(1/60,1,1,0,0,true);
  assert(p.speed<13&&p.drifting,'Power through locked rear axle '+car);
  const bump=fixture(x=>x<4?0:x<5?.066:0);
  bump.p.car=car;bump.p.speed=14;
  let amplitude=0;
  for(let j=0;j<80;j++){
    bump.m.step(1/60,.3);
    amplitude=Math.max(amplitude,Math.abs(bump.p.chassis.y));
  }
  ride.push(amplitude);
}
assert.equal(new Set(sprint.map(t=>t.toFixed(2))).size,12);
assert.equal(new Set(stopping.map(t=>t.toFixed(2))).size,12);
assert(sprint[11]<sprint[10]&&sprint[10]<sprint[6]&&sprint[6]<sprint[2]&&sprint[2]<sprint[0]&&sprint[0]<sprint[8]);
assert(stopping[8]>stopping[7]&&stopping[7]>stopping[4]&&stopping[4]>stopping[10]);
assert(turning[3]<turning[5]&&turning[3]<turning[8]);
assert(ride[4]<ride[2]&&ride[5]<ride[7]&&ride[4]<ride[10]);
console.log('Fleet 0–50 km/h (s)',sprint.map(t=>+t.toFixed(2)));

// Contact at six degrees should scrub only the normal velocity. Changing
// the compass direction must not change the severity of the same graze.
for(const fps of [15,30,60,120])for(const sign of [-1,1]){
  const distances=[];
  for(const road of [-.83,0,.35,.72,1.08,Math.PI/2,2.42]){
    const side=(x,z)=>sign*(z*Math.cos(road)-x*Math.sin(road));
    const pass=(q,x,z)=>side(x,z)+.84*Math.abs(Math.cos(q.a-road))+2.175*Math.abs(Math.sin(q.a-road))<1.4;
    const {m,p,impacts}=fixture(()=>0,pass);
    p.car=2;p.speed=19;p.a=road+sign*.11;
    for(let j=0;j<Math.round(.8*fps);j++){
      m.step(1/fps,1,j<Math.round(.25*fps)?0:-sign);
      assert(pass(p,p.x,p.z),'Crossed shoulder barrier');
      assert(p.speed>16&&Math.abs(p.sway)<3,'Glance induced a spin '+[fps,road,p.speed,p.sway]);
    }
    assert(!impacts.length&&side(p.x,p.z)<-.35,'Could not steer away from barrier');
    distances.push(Math.hypot(p.x,p.z));
  }
  assert(Math.max(...distances)-Math.min(...distances)<.1,'Map-axis dependence');
}
console.log('Driving OK · 5 frame rates, apex '+Math.min(...jumps).toFixed(2)+'–'+Math.max(...jumps).toFixed(2)+' m · airborne controls, landing, centre and glancing hits, mass transfer, overtaking and wall recovery');

// Curved, downhill-to-steeper-downhill transitions used to stay glued
// because no single integration step reduced support by the old threshold.
for(const fps of [15,30,60,120]){
  for(const car of [0,2,5,7,8,11]){
    const bend=(x,L)=>x<0?0:x<L?x*x/(2*L):x-L/2;
    for(const [pace,rise,expect] of [[20,.30,true],[7,.30,false],[20,.04,false]]){
      const {p,m}=fixture(x=>-.05*x-rise*bend(x,5));
      p.car=car;p.x=-8;p.speed=pace;
      let maxHeight=0,launches=0;
      for(let j=0;j<fps*2.3;j++){
        const ground=p.airY==null;
        m.step(1/fps,p.speed<pace?.45:0,0);
        if(ground&&p.airY!=null)launches++;
        maxHeight=Math.max(maxHeight,p.lift);
      }
      assert.equal(launches,+expect,JSON.stringify({fps,car,pace,rise,maxHeight}));
      assert.equal(p.lift,0);
      if(expect)assert(maxHeight>.38&&maxHeight<1.65);
    }
  }
}
