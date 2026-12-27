// Two game clients, independent HTTP and WebRTC clocks, and the actual
// presentation code used by the Telegram frame loop.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {network} from './peer_motion_fixture.mjs';

const window={};
vm.compileFunction(readFileSync('js/village/ride_view.js','utf8'),['window'])(window);
const {cos,sin,abs,max,min,hypot,atan2,PI}=Math;
const p95=values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.95)];
const results=[];
async function ride(mode,fps,rtc=false){
  const present=window.KubachiRideView(),net=network(mode,false,rtc);
  const dt=1/fps;
  let impact=null;
  const driver=net.add({car:2,x:16,hero:4,hour:19,wanted:2,turn:.55,wheelAngle:.22,pedal:.7,
    chassis:{pitch:.11,roll:-.09,nod:.04,lean:.12}},()=>({
    heave:.13,throttle:.7,impact,street:[['lane42',6,2,.9,3,4,1,0,0,0,1,0,.2,0]]
  }));
  const passenger=net.add({ride:driver.pid,hero:3}),p=driver.p;
  await net.join();
  const errors=[],angles=[],simultaneous=[],lags=[],spins=[];
  let prev,freeze=0,paused=0,maxStep=0,hits=0,confirmed=false,impactWait;
  function pose(t){
    const f=max(0,min(t-3,11));
    const a=.75*f;
    return {x:16*cos(a),z:16*sin(a),a:atan2(cos(a),-sin(a)),speed:t<3||t>=14?0:12};
  }
  for(let i=0;i<fps*18;i++){
    const t=i*dt,current=pose(t);
    Object.assign(p,current);
    if(i===14*fps){impact={at:driver.trip.now(),force:10,type:1};driver.trip.impact()}
    const riders=driver.trip.frame(dt);
    const peers=passenger.trip.frame(dt),authority=peers[0],sample=authority.to;
    const car=present(peers,passenger.p,dt)[0];
    assert.equal(car.to,sample);
    assert.equal(riders[0].x,p.x);assert.equal(riders[0].z,p.z);
    assert.equal(p.passengers[0].hero,3);
    if(t>2.7){
      assert(!car.stale);
      assert.equal(car.hour,19);assert.equal(car.wanted,2);
      assert(abs(car.turn-.55)<.01&&abs(car.wheelAngle-.22)<.01);
      assert(abs(car.throttle-.7)<.01&&abs(car.heave-.13)<.01&&abs(car.roadRoll+.09)<.01);
      assert.equal(car.street[0][0],'lane42');
      assert.equal(car.passengers[0].hero,3);
    }
    const lag=car.viewDelay||0;
    if(t>5&&t<13.95){
      const then=pose(t-lag);
      errors.push(hypot(car.x-then.x,car.z-then.z));
      angles.push(abs(atan2(sin(car.a-then.a),cos(car.a-then.a)))*180/PI);
      simultaneous.push(hypot(car.x-current.x,car.z-current.z));lags.push(lag);
      const step=hypot(car.x-prev.x,car.z-prev.z);
      spins.push(abs(atan2(sin(car.a-prev.a),cos(car.a-prev.a)))/dt);
      maxStep=max(maxStep,step/dt);
      if(step<.005)paused+=dt;else paused=0;
      freeze=max(freeze,paused);
    }
    if(car.cabin?.[15]&&!confirmed){hits++;confirmed=true}
    if(t>=14&&impactWait==null&&abs(car.speed)<.4)impactWait=t-14;
    if(t>17)assert(hypot(car.x-current.x,car.z-current.z)<.25);
    Object.assign(passenger.p,{x:car.x,z:car.z,speed:car.speed,a:car.a});
    prev={x:car.x,z:car.z,a:car.a};
    await net.advance(1000*dt);
  }
  const fixed=n=>+n.toFixed(3);
  const data={mode:rtc?'rtc-'+mode:mode,fps,lag:fixed(p95(lags)),sameTime:fixed(p95(simultaneous)),path:fixed(p95(errors)),
    angle:fixed(p95(angles)),peak:fixed(maxStep),spin:fixed(max(...spins)),freeze,impactWait:fixed(impactWait)};
  results.push(data);
  assert.equal(hits,1);
}
for(const fps of [15,30,60]){
  for(const mode of ['wifi','uneven','loss','slow'])await ride(mode,fps);
  await ride('loss',fps,true);
}
console.table(results);
for(const row of results){
  const label=JSON.stringify(row);
  assert(row.freeze===0&&row.peak<20&&row.spin<2.8,label);
  assert(row.path<1&&row.angle<6,label);
  assert(row.impactWait<1.9&&row.lag<1.6,label);
  if(row.mode==='wifi'||row.mode.startsWith('rtc'))assert(row.lag===0&&row.sameTime<.7,label);
}

async function changeSource(driverFPS,passengerFPS){
  const net=network('slow',false,true),present=window.KubachiRideView();
  const a=net.add({car:0}),b=net.add({ride:a.pid});
  await net.join();
  const frames=[],dt=1/passengerFPS;
  let time=-Infinity,last,back=0,gap=0;
  for(let i=0;i<60*21;i++){
    const t=i/60;
    net.outage.direct=t>4&&t<8.25||t>12&&t<13.65;
    if(i%(60/driverFPS)===0){
      Object.assign(a.p,{x:9*t,speed:9});
      a.trip.frame(1/driverFPS);
    }
    if(i%(60/passengerFPS)===0){
      const peers=b.trip.frame(dt),raw=peers[0];
      assert(!raw.stale&&raw.car===0);
      assert(!raw.quick||!raw.to.ridePath,'never rebase server history onto a direct timestamp');
      assert(raw.quick||raw.to.directTurn==null,'stale direct steering after fallback');
      const u=present(peers,b.p,dt)[0];
      const shown=t-(u.viewDelay||0);
      if(t>2){
        assert(shown>time-.001,'ride clock reversed');
        frames.push(abs(u.x-9*shown));
        back=max(back,last-u.x);gap=max(gap,(u.x-last)/dt);
      }
      last=u.x;time=shown;b.p.x=u.x;
    }
    await net.advance(1000/60);
  }
  const error=p95(frames);
  console.log('channel change',driverFPS,passengerFPS,{back,gap,error});
  assert.equal(b.trip.direct(a.pid),'live');
  assert(back<.025&&gap<21&&error<1.4);
}
for(const pair of [[15,60],[30,30],[60,15]])await changeSource(...pair);

// A real hit during a held brake must not get mistaken for just another
// deceleration frame. Delay the HTTP marker and exercise the direct lane.
async function hitOnBrake(){
  const net=network('slow',false,true),present=window.KubachiRideView();
  const driver=net.add({car:2}),guest=net.add({ride:driver.pid});
  const p=driver.p,dt=1/60;
  await net.join();
  let seen=false;
  for(let i=0;i<270;i++){
    driver.trip.frame(dt);
    const brake=i>=149,hit=i>=162;
    p.speed=hit?8.4:brake?16-(i-149)*dt*9:16;
    p.wanted=hit?1:0;
    const camera={};
    p.driveCue=[+brake,brake&&!hit?-9:0,0,brake?-1:1];
    p.x+=p.speed*dt;
    if(i===162){
      driver.trip.impact(camera);
      p.cabView=0;
      assert.equal(typeof camera.publishDrive,'function');
      camera.publishDrive();
      camera.publishDrive=null;
    }else{
      driver.trip.afterDrive(camera);
      p.cabView=hit?0:0xcd41;
      if(i>100)assert.equal(typeof camera.publishDrive,'function');
      camera.publishDrive?.();
    }
    const peers=guest.trip.frame(dt),u=present(peers,guest.p,dt)[0];
    if(i>100&&!hit&&u.quick)assert.equal(u.directView,0xcd41);
    if(i>180&&u.quick)assert.equal(u.directView,0,'camera must return to neutral after impact');
    if(!seen&&hit&&u.quick&&u.driveCue?.[0]&&u.v<9){
      assert(abs(u.speed-8.4)<.08,'no second brake curve after the collision');
      assert.equal(u.chaseView,true,'framing must arrive with the moving car');
      assert.equal(u.directView,0,'urgent hit must include the obstruction of the same frame');
      assert(!guest.p.wanted,'camera hint must not change gameplay');
      seen=true;
    }
    await net.advance(dt*1000);
  }
  assert(seen,'direct impact packet not seen');
  console.log('PASS direct impact and pursuit framing during hard braking');
}
await hitOnBrake();
