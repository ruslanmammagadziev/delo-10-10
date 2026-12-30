// Two clients running the production trip and ride view. Only HTTP transport,
// time and the driver's brake and impact inputs are simulated. In particular
// the rider has no advance knowledge of the driver's stopping position.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {network} from './peer_motion_fixture.mjs';

const window={};
vm.compileFunction(readFileSync('js/village/ride_view.js','utf8'),['window'])(window);
const fps=30,dt=1/fps,speed=16;
const {abs,min,max}=Math;
// Maximum seconds until an ordered impact sample, seconds until the passenger
// sees a stop, metres beyond the wall. No averaging away a bad arrival phase.
const limits={
  wifi:[.20,.20,2],
  uneven:[.50,.60,1],
  loss:[.75,.85,1.5],
  slow:[1.30,1.35,2],
  commit:[.55,.75,1.5]
};
async function brake(mode,phase,pedal){
  const net=network(mode),present=window.KubachiRideView();
  let impact=null;
  const driver=net.add({car:2,hour:13,turn:0,wheelAngle:0},()=>({heave:0,throttle:0,impact,street:[]}));
  const rider=net.add({ride:driver.pid});
  await net.join();
  // Shift the event by 100 ms on each run, out of phase with 110 ms polls.
  const frame=210+phase*3,begin=frame*dt,stop=begin+(pedal?1.6:0);
  const wallX=(begin-1.5)*speed+(pedal?12.8:0);
  let received,shown,stopped,previous=0,lag=0,beyond=0,back=0,step=0,events=0;
  let sequence=0,marker=0;
  for(let i=0;i<frame+(pedal?168:120);i++){
    const t=i*dt,elapsed=t-stop;
    driver.trip.frame(dt);
    // Mirror the game loop. First sample the previous frame, then integrate
    // the drive step, publish the new pedal cue and request an urgent sample.
    const age=pedal?min(1.6,max(0,t-begin)):0;
    const braking=pedal&&i>=frame&&i<frame+48;
    driver.p.x=max(0,min(t,begin)-1.5)*speed+speed*age-5*age*age;
    driver.p.speed=t>=1.5&&t<stop?max(0,speed-10*age):0;
    driver.p.driveCue=braking?[1,-10,0,-1]:[0,0,0,0];
    if(i===frame&&!pedal){
      impact={at:driver.trip.now(),force:10,type:1};
      driver.trip.impact();
    }else driver.trip.afterDrive();
    const peers=rider.trip.frame(dt),raw=peers[0];
    assert(!raw.stale&&raw.car===2&&raw.to.seq>=sequence,mode+' stale or reordered motion');
    sequence=raw.to.seq;
    if(pedal?raw.to.driveCue?.[0]:raw.to.cabin?.[15])received??=t-begin;
    const car=present(peers,rider.p,dt)[0],stamp=car.cabin?.[15]||0;
    if(stamp&&stamp!==marker){events++;shown??=elapsed}
    marker=stamp;
    if(i===frame)lag=car.viewDelay||0;
    if(pedal&&t>=begin&&car.speed<15.8)shown??=t-begin;
    if(i>=frame){
      if(abs(car.speed)<.5)stopped??=elapsed;
      beyond=max(beyond,car.x-wallX);
      back=max(back,previous-car.x);
    }
    if(t>4)step=max(step,abs(car.x-previous));
    Object.assign(rider.p,{x:car.x,speed:car.speed,a:car.a});
    previous=car.x;
    await net.advance(dt*1000);
  }
  assert.equal(events,pedal?0:1,mode+' duplicate or missing displayed impact');
  assert(received>=0&&shown>=received-1e-6&&stopped+stop-begin>=received-1e-6,mode+' missing or predicted stop');
  assert(abs(previous-wallX)<.10,mode+' final resting point');
  return {phase,received,shown,stopped,beyond,back,step,lag};
}
const results=[],failures=[];
for(const pedal of [false,true])for(const [mode,[delivery,wait,overrun]] of Object.entries(limits)){
  const runs=[];
  for(let phase=0;phase<12;phase++){
    const r=await brake(mode,phase,pedal);
    runs.push(r);
    if(r.received>delivery+1e-6||r.stopped>wait+1e-6||r.shown>wait+.20+1e-6||
      r.beyond>overrun||r.back>.30||r.step>.75||mode==='wifi'&&r.lag!==0)
      failures.push({mode,pedal,...r});
  }
  const row={event:pedal?'brake':'impact',mode,runs:runs.length};
  for(const k of ['received','shown','stopped','beyond','back','step','lag'])
    row[k]=+max(...runs.map(r=>r[k])).toFixed(3);
  results.push(row);
}
console.log('Worst phase across all runs at 16 m/s over HTTP. Received, shown, stopped, lag in seconds, distances in metres.');
console.table(results);
assert.equal(failures.length,0,JSON.stringify(failures.slice(0,5)));

// The clock fixture above deliberately replaces the network. Check the
// actual PostgreSQL projection separately, including an old delivery after
// a newer stop, and a second car of the same model after a disconnection.
async function serverStop(){
  const db=new PGlite(),clock=Date.now;
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  const call=(id,op,data)=>play(sql,{id,name:id},{op,...data});
  const seat={};
  let now=clock(),seq=now-1000,room;
  const pose=data=>({x:0,z:0,a:0,car:-1,seq:++seq,...data});
  const send=(id,op,data)=>call(id,op,{seat:seat[id],room,pose:pose(data)});
  const sync=(id,data)=>send(id,'tripSync',data);
  const pulse=(id,data)=>send(id,'tripPulse',data);
  const read=(r)=>(r.peers||r.poses).find(p=>p.pid===seat.a);
  try{
    Date.now=()=>now;
    await schema(sql);
    for(const id of 'abc')await call(id,'load');
    const car={car:2,velocity:[0,0],driveStart:now-200,driveCue:[0,0,0,0],cabin:Array(18).fill(0)};
    const host=await call('a','tripOpen',{pose:pose(car)});
    room=host.room;seat.a=host.me;
    for(const id of 'bc')seat[id]=(await call(id,'tripJoin',{pose:pose(),invite:host.invite})).me;
    const ride={ride:seat.a,rideVehicle:host.vehicle};
    assert.equal((await sync('b',ride)).ride,seat.a);
    const driving={...car,vehicle:host.vehicle,run:true,x:18,velocity:[16,0],driveCue:[0,0,0,1]};
    await sync('a',driving);
    const late=pose(driving);
    const brake={...driving,x:20,velocity:[14,0],driveCue:[1,-10,0,-1]};
    await pulse('a',brake);
    assert.deepEqual(read(await pulse('b',ride)).driveCue,brake.driveCue);
    assert(!read(await pulse('c')).driveCue);
    const stopped={...car,x:21,vehicle:host.vehicle,cabin:[...car.cabin.slice(0,15),now,10,1]};
    await pulse('a',stopped);
    await pulse('a',late);
    await sync('a',late);
    for(const snapshot of [await pulse('b',ride),await sync('b',ride)]){
      const current=read(snapshot);
      assert.equal(current.x,21);assert.equal(current.velocity[0],0);
      assert.deepEqual(current.driveCue,stopped.driveCue);
      assert.equal(current.cabin[15],now);
    }
    assert(!read(await sync('c')).driveCue);
    // A fresh heartbeat that still includes motion but no longer has a
    // passenger scene must also replace the preceding brake metadata.
    await sync('a',brake);
    const oldDrive=pose({...car,driveStart:car.driveStart-1});
    await pulse('a',{...stopped,cabin:undefined,driveCue:undefined});
    for(const snapshot of [await pulse('b',ride),await sync('b',ride)]){
      const current=read(snapshot);
      assert.equal(current.x,21);
      assert(!current.driveCue&&!current.cabin,'stale cabin or brake in an unoccupied motion sample');
    }
    const replay=await sync('a',oldDrive);
    assert(replay.stale&&replay.vehicle===host.vehicle,'late same-model car switch cannot erase the current drive');
    assert.equal((await sync('b',ride)).ride,seat.a);
    now+=19000;
    await pulse('a',driving);
    const back=await sync('a',{...car,x:320});
    assert.notEqual(back.vehicle,host.vehicle);
    await pulse('a',driving);
    assert.equal(read(await sync('c')).x,320);
    assert(!(await sync('b',ride)).ride);
    console.log('PASS ordered brake and impact markers, rider visibility and expiry on PostgreSQL');
  }finally{Date.now=clock;await db.close()}
}
await serverStop();

// Execute the same camera fade as journey.js so a deliberate cut behind a
// reconnect screen cannot either count as a visible pop or mask a visible one.
const journey=readFileSync('js/village/journey.js','utf8');
const start=journey.indexOf('function recoveryView('),end=journey.indexOf('function place(',start);
assert(start>=0&&end>start);
const makeRecovery=vm.compileFunction('let rideShade=false,rideLinked=false;\n'+journey.slice(start,end)+'\nreturn recoveryView;',
  ['canvas','performance','cam','toast','drag']);
{
  const canvas={style:{}};
  let notices=0;
  const cover=makeRecovery(canvas,{now:()=>500},{},()=>notices++,false);
  cover({stale:true,rideSilence:3});
  cover({rejoined:490});
  cover({rideSilence:.02});
  assert.notEqual(canvas.style.opacity,'0');
  assert.equal(notices,0,'initial boarding is not a reconnection');
}
async function reconnect(duration){
  const net=network('slow',false,true),present=window.KubachiRideView();
  const driver=net.add({car:1},()=>({street:[],throttle:0,heave:0}));
  const guest=net.add({ride:driver.pid}),canvas={style:{}},cam={yaw:1,carArm:5};
  let now=0,notices=0;
  const cover=makeRecovery(canvas,{now:()=>now},cam,()=>notices++,false);
  await net.join();
  let last,sequence=0,hidden=false,beginFade=-1,cuts=0,shadeTime=0;
  let rawPeak=0,visiblePeak=0,reverse=0,lateError=0;
  for(let i=0;i<fps*28;i++){
    const t=i*dt;
    // First brake as the direct connection drops. HTTP remains available.
    // Then stop both transports simultaneously while driving at 16 m/s.
    const offline=t>=11&&t<11+duration;
    net.outage.direct=t>=4&&t<8||offline;
    net.outage.game=offline;
    driver.trip.frame(dt);
    const h=min(max(t-4.1,0),1.6);
    Object.assign(driver.p,{x:(min(t,4.1)+max(0,t-6))*speed+speed*h-5*h*h,
      speed:t>=6?speed:speed-10*h,driveCue:t>=4.1&&t<5.7?[1,-10,0,-1]:[0,0,0,1]});
    driver.trip.afterDrive();
    const peers=guest.trip.frame(dt),raw=peers[0];
    assert(raw&&raw.to.seq>=sequence&&raw.car===1);
    sequence=raw.to.seq;
    if(t>=7)assert(!raw.to.driveCue?.[0],'brake retained after HTTP handoff');
    const u=present(peers,guest.p,dt)[0];
    now=u.time+u.rideSilence*1000;
    cover(u);
    const covered=canvas.style.opacity==='0';
    if(covered&&!hidden){
      cuts++;
      beginFade=t;
    }
    if(covered){
      if(canvas.style.transition==='none')beginFade=t-.21;
      shadeTime+=dt;
    }
    if(t<11)assert(!covered,'HTTP fallback must not interrupt the camera');
    if(t>2){
      const step=u.x-last;
      rawPeak=max(rawPeak,abs(step));
      if(!covered||t-beginFade<.21-1e-6){
        visiblePeak=max(visiblePeak,abs(step));reverse=max(reverse,-step);
      }
      if(t>=26)lateError=max(lateError,abs(driver.p.x-u.x));
    }
    hidden=covered;
    last=u.x;Object.assign(guest.p,{x:u.x,speed:u.speed,a:u.a});
    await net.advance(dt*1000);
  }
  const row={duration,cuts,shadeTime,rawPeak,visiblePeak,reverse,lateError};
  const tag=JSON.stringify(row);
  assert.equal(guest.trip.linkState(driver.pid),'ok',tag);
  assert.equal(guest.trip.direct(driver.pid),'live',tag);
  assert(!hidden&&cuts<=1&&notices===cuts,tag);
  if(!duration)assert.equal(cuts,0,tag);
  if(duration>=2.4){
    assert.equal(cuts,1,tag);
    assert(rawPeak>5&&shadeTime<duration+.5,tag);
    assert.equal(cam.carArm,null,tag);
  }
  assert(visiblePeak<.75&&reverse<.08&&lateError<1,tag);
  return Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(3)]));
}
const recovery=[];
for(const seconds of [0,2,2.4,2.9,3.4,4,6])recovery.push(await reconnect(seconds));
console.log('Direct link drop then both channels offline, seconds and metres');
console.table(recovery);
