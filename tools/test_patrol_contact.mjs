// Two real trip clients. Only the clocks and transport are simulated.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import {network} from './peer_motion_fixture.mjs';
import {readDistrict} from '../server/shared_street.mjs';

const game={};
for(const name of ['drive_motion','patrol_draw','pursuit','pedestrian_impact','shared_street','convoy'])
  compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const world={atlas:{garage,routes:[]},ready:()=>true,orderCar:()=>true,pass:()=>true,
  ground:()=>0,walkFloor:()=>0,footPass:()=>true,walkCeiling:()=>Infinity};
const custody={snapshot:()=>null};
const {PI,abs}=Math;
const officer=[1,0,0,0,-1,0,0,2,0,0,0,2,1,0,0,1,0,.31];
const van=[2,0,0,0,7,0,0,2,0,0,0,1,1,0,0,1,0,0];
const good=[1,-1,1,.25];
const read=falls=>readDistrict({district:{rows:[officer,van],falls,damage:500,arrest:0}}, {x:0,z:0},3);
assert.deepEqual(read([good,good,[2,1,0,0],[3,-1,1,.2]]),{at:3,rows:[officer,van],falls:[good]});
assert(!read([[1,1,2,0],[1,0,1,0],[1,1,1,50],null,[1,1,1,NaN],[1,-1,1,0,0]]).falls);
function engine(c){
  const {p,trip}=c;
  const motion=game.KubachiDriveMotion(world,p,()=>c.damage++);
  motion.reset();
  const law=game.KubachiPursuit(world,p,motion,()=>{},()=>c.caught=true);
  const street=game.KubachiSharedStreet(p,trip,motion,law,custody,()=>12,world);
  const feet=game.KubachiPedestrians(world,null,(u,car,force)=>{
    if(car===p)c.preview++;
    else if(car.peer&&car.remote){c.falls++;law.interrupt(u,force)}
  });
  Object.assign(c,{motion,law,street,feet,damage:0,preview:0,falls:0});
}
// No speculative actor may alter this pursuit, including a stale body,
// an occupant of the same vehicle or another road on a different level.
{
  const a={p:{x:0,z:0,a:0,car:0,speed:0},trip:{}};
  engine(a);a.law.raise('Погоня',2);a.law.step(.01);
  const van=a.motion.traffic().find(q=>q.police==='uaz'&&!q.idle);
  const driver={pid:'b',peer:true,remote:true,car:5,x:van.x,z:van.z-2.7,a:PI/2,speed:14};
  for(const patch of [{inside:1},{ride:'a'},{riding:true},{stale:true},{sampleAge:2},{away:true},
    {peer:false},{remote:false},{far:true},{hover:true},{lift:4},{speed:100},{x:NaN},{car:12},{x:van.x+12}]){
    const peer=Object.freeze({...driver,...patch});
    a.law.step(.01,[peer]);
    assert(!van.recoverAt&&!a.p.patrolChanged,JSON.stringify(patch));
  }
  a.law.step(.01,[Object.freeze(driver)]);
  assert(van.recoverAt&&a.p.patrolChanged);
  assert.equal(a.law.rank(),2);
}
// A passing non-member sees the same active convoy as an escort.
// Passengers, stale snapshots and the arrest cinematic never get a body.
for(const role of ['escort','bystander','passenger','stale']){
  const lead={pid:'a',car:0,patrol:{units:[[1,4,0,0,1,-1],[0,1,0,0,2,-1]]},stale:role==='stale'};
  const trip={state:{me:'b',room:'ab',peers:[lead],chase:{phase:'live',driver:'a',
    members:role==='bystander'||role==='stale'?['a','c']:['a','b'],escorts:role==='escort'?['b']:[]}}};
  const b={p:{x:0,z:0,a:0,car:5,speed:0,ride:role==='passenger'?'a':''},trip};
  engine(b);
  const convoy=game.KubachiConvoy(trip,b.p,world,b.law,b.motion,{toast(){}});
  convoy.sample(.02,[lead]);
  const shown=convoy.cars(),solid=role==='escort'||role==='bystander';
  assert.equal(shown.length,2);
  assert.equal(b.street.contacts([],shown).length,Number(solid));
  assert.equal(shown.find(q=>q.police==='officer').patrolBody,solid);
}
// A slow district frame still shows a solid van. Its approach must stop
// at a wall. Frozen custody scenes and expired frames cannot cause damage.
{
  const owner={x:0,z:0,pid:'owner',car:-1,district:{at:0,rows:[[2,-9,0,0,7,6,...van.slice(6)]]}};
  const trip={now:()=>1900,state:{room:'ab',me:'b',peers:[owner]}};
  const p={x:-6,z:2,car:5};
  const street=game.KubachiSharedStreet(p,trip,{traffic:()=>[]},{},custody,()=>12,
    {...world,pass:(_,x)=>x< -5.9});
  street.update([owner],.04);
  assert.equal(street.contacts([]).length,1);
  assert(street.contacts([])[0].x< -5.9);
  owner.district.stop=[2000,1,2100];
  street.update([],.04);
  assert(!street.contacts([]).length);
  delete owner.district.stop;trip.now=()=>3000;
  street.update([owner],.04);
  assert(!street.contacts([]).length&&!street.traffic([]).length);
}
async function test(mode,fps,foot){
  const net=network(mode),dt=1/fps;
  const a=net.add({car:foot?-1:0,footY:0}),b=net.add({car:5,x:foot?-1.63:-5.07,z:-11,a:PI/2});
  engine(a);engine(b);
  net.outage.sent=(i,op,pose)=>{
    if(pose?.district)pose.district=readDistrict(pose,pose,net.clients[i].trip.now());
  };
  await net.join();
  a.law.raise('Погоня',foot?1:2);
  let started=false,interrupted=false,remoteFall=false,shift=0,shownShift=0,preview=0,after=0;
  const name=[mode,fps,foot?'officer':'UAZ'].join(' ');
  for(let i=0;i<fps*11&&!a.caught;i++){
    const A=a.trip.frame(dt),B=b.trip.frame(dt);
    a.street.update(A,dt);b.street.update(B,dt);
    if(!started&&a.law.arrest>.35&&b.street.traffic([]).some(q=>q.patrolBody&&!q.idle&&
      q.police===(foot?'officer':'uaz')&&abs(q.x-b.p.x)<.9)){
      started=true;
      b.p.speed=16;b.p.run=true;b.trip.send();
    }
    a.law.chaseTeam(A,null,a.pid);
    a.law.step(dt,A);
    a.p.patrol=a.law.snapshot();
    a.motion.step(dt,0,0,0,0,false,a.street.contacts(A));
    const visitors=A.filter(a.law.canIntercept);
    for(const u of a.law.actors())a.feet.resident(u,[a.p,...a.motion.traffic(),...visitors],dt,true);
    if(a.p.patrolChanged){
      a.p.patrolChanged=false;a.p.patrol=a.law.snapshot();a.trip.send();
      interrupted ||= a.law.arrest<.07;
    }
    const van=a.motion.traffic().find(q=>q.police&&!q.idle);
    if(van)shift=Math.max(shift,abs(van.z));
    b.motion.step(dt,0,0,0,0,false,b.street.contacts(B));
    const raw=b.street.traffic([]),shown=b.feet.friends(b.p,raw,dt,true);
    const guard=raw.find(q=>q.police==='officer'&&!q.idle);
    if(guard?.hit?.fall)remoteFall=true;
    const watch=shown.find(q=>q.police==='officer'&&!q.idle);
    if(watch?.hit?.fall&&!guard?.hit)preview++;
    const replica=raw.find(q=>q.police==='uaz'&&!q.idle);
    if(replica)shownShift=Math.max(shownShift,abs(replica.z));
    await net.advance(1000*dt);
    // Continue beyond the impact debounce. A late old pose must not
    // charge the driver again or restart a fall.
    if(started&&interrupted&&(foot?remoteFall:shift>.4&&shownShift>.4)&&++after>.75*fps)break;
  }
  const details=JSON.stringify({started,interrupted,remoteFall,shift,shownShift,preview,
    falls:a.falls,previews:b.preview,damage:b.damage,z:b.p.z,caught:a.caught});
  assert(started&&interrupted,name+' '+details);
  if(foot){
    assert.equal(a.falls,1,name+' '+details);
    assert(remoteFall&&preview>0&&b.preview===1,name+' '+details);
  }else assert(shift>.4&&shownShift>.4&&b.damage===1,name+' '+details);
}
for(const mode of ['wifi','uneven','loss','commit','slow'])for(const fps of [15,30,60])for(const foot of [true,false])
  await test(mode,fps,foot);
console.log('PASS 30 paired patrol contacts, owner interruption, local rebound, officer preview and confirmed fall');
