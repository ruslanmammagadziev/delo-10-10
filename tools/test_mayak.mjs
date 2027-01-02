import {RaceSpec} from '../server/race_spec.mjs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {MayakTrack as track} from '../server/mayak_track.mjs';
import {sprintGrid,sprintStep,sprintView} from '../server/mayak.mjs';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';

const pose=([x,z,a,car])=>({x,z,a,car});
const at=(m,car,side=0)=>pose([...track.at(m,side),car]);
const race=(id,n=2)=>({model:id,members:Array.from('abcd').slice(0,n),points:{},recovery:{},start:180000,until:180000+track.limit});
const driver=(pid,p)=>({pid,...p});
function step(d,player,ms,cmd=null){
  const change=sprintStep(d,player,cmd,d.start+ms,(reason,winner)=>({...d,reason,winner,phase:'done'}));
  if(change)Object.assign(d,change);
}
// The start now rounds the west side of the hotel instead of cutting through the garden.
assert.equal(Math.round(track.length),3098);
const {KubachiDriveMotion}=(()=>{const w={};compileFunction(readFileSync('js/village/drive_motion.js','utf8'),['window'])(w);return w})();
const atlas=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const sports={};compileFunction(readFileSync('js/village/special_cars.js','utf8'),['window'])(sports);
atlas.garage.push(...sports.KubachiSport.specs);
assert.equal(track.models.length,12);
assert.ok(Math.hypot(...track.points[0].map((v,j)=>v-atlas.spots[5][j]))<16);
assert.ok(Math.hypot(...track.points.at(-1).map((v,j)=>v-atlas.spots[7][j]))<4);
for(const car of track.models){
  const d=race(car,4);d.grid=sprintGrid(d);
  for(const pid of d.members){
    assert.equal(d.grid[pid][3],car);
    step(d,driver(pid,pose(d.grid[pid])),100);
  }
  // Contiguous clean samples through every curve, including the market hairpin.
  for(let k=1;k<=Math.ceil(track.length/4);k++){
    step(d,driver('a',at(k*4,car)),100+k*250);
    assert.equal(d.off.a,undefined);
  }
  assert.equal(d.first,'a');assert.ok(d.finish.a>180000);
  assert.equal(d.points.a,track.gates.length);
  step(d,driver('b',at(1,car)),d.finish.a+30301);
  assert.equal(d.winner,'a');
  // The usual two-body solver must still exchange impulses in race mode.
  const own={...at(0,car),duelling:true,speed:13,inside:0};
  const motion=KubachiDriveMotion({atlas,pass:()=>true,ready:()=>true,ground:()=>0},own);
  motion.reset();
  const rival={...at(4.3,car,.62),peer:true,speed:.4,inside:0};
  motion.step(.12,1,0,0,0,false,[rival]);
  assert.ok(own.speed<12&&rival.speed>1);
}

// Identical receipt times still use fractional crossing positions. If both
// positions also coincide, keep server receipt order for the podium and cup.
for(const [ahead,winner] of [[1,'b'],[2,'a']]){
  const d=race(1);d.grid=sprintGrid(d);
  for(const id of d.members){
    d.meters[id]=track.length-3;
    d.samples[id]=[...track.at(d.meters[id]).slice(0,2),d.start+220000];
  }
  step(d,driver('b',at(track.length+1,1)),220300);
  step(d,driver('a',at(track.length+ahead,1)),220300);
  assert.equal(d.winner,winner);
  assert.equal(sprintView(d).places[winner],1);
  assert.equal(sprintView(d).places[winner==='a'?'b':'a'],2);
}
// Same centre line, same 24 m/s. One late receipt used to make the guest
// appear off course for over a second and send them back to metre 16.8.
{
  const d=race(1);d.grid=sprintGrid(d);
  for(let i=1;i<=24;i++){
    for(const pid of d.members){
      step(d,driver(pid,at(i*4.8,1)),i*200+(pid==='b'&&i===4?185:0));
      assert.equal(d.off[pid],undefined);
      assert.equal(d.rescues[pid],undefined);
      assert.ok(Math.abs(d.meters[pid]-i*4.8)<.02);
    }
  }
  // A correct position after a long poll clears a single invalid sample.
  step(d,driver('b',at(120,1,7)),5000);
  assert.ok(d.off.b);
  step(d,driver('b',at(141,1)),6200);
  assert.equal(d.off.b,undefined);
  assert.equal(d.rescues.b,undefined);
  assert.ok(Math.abs(d.meters.b-141)<.02);
}
// A following car gets a gradual tow, carried briefly into an overtake.
const wake=(rival,power=0)=>track.slipstream({...at(0,1),speed:16},[rival],{b:10},0,.2,power);
const leader={...at(10,1),pid:'b',speed:17};
assert.ok(wake(leader)>0&&wake(leader)<1);
assert.ok(wake({...leader,z:leader.z+4},1)<1&&wake({...leader,z:leader.z+4},1)>0);
for(const change of [{a:Math.PI},{speed:0},{stale:true},{x:leader.x-20},{z:leader.z+3}])
  assert.equal(wake({...leader,...change}),0);
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const init=at(0,-1);
const call=(id,op,opts={})=>play(sql,{id,name:id},{op,pose:init,...opts});
const clock=Date.now;
try{
  await schema(sql);
  const users=['a','b','c','d'];
  for(const id of users)await call(id,'load');
  const {room,invite,me}=await call('a','tripOpen');
  const pid={a:me};
  for(const id of users.slice(1))pid[id]=(await call(id,'tripJoin',{invite})).me;
  let now=clock(),id;
  Date.now=()=>now;
  const send=async(user,action,pose=init,extra={})=>(await call(user,'tripSync',{room,pose,duel:action?{id,action,...extra}:undefined})).duel;
  let d=await send('a','open',init,{mode:'Mayak'});id=d.id;
  const config=(car=2,paint=6,stripe=1)=>({car,paint,stripe});
  for(const name of users.slice(1))await send(name,'join');
  assert.equal((await send('a','go',init,config())).phase,'invite');
  assert.equal((await send('b','tune',init,config(0))).model,2);
  assert.equal((await send('a','tune',init,config(12))).model,2);
  assert.equal((await send('a','tune',init,config(11))).model,11);
  await send('b','sign',init,config());
  d=await send('a','tune',init,config(1));
  assert.deepEqual(d.signed,[pid.b]);assert.equal(d.cars[pid.b],2);
  await send('b','sign',init,config(11,4,3));
  await send('c','sign',init,config(7,1,0));
  await send('d','sign',init,config(0,2,2));
  d=await send('a','go',init,config(1));assert.equal(d.phase,'grid');
  assert.deepEqual(users.map(u=>d.grid[pid[u]][3]),[1,11,7,0]);
  assert.deepEqual(d.trim[pid.b],[4,3]);assert.deepEqual(d.trim[me],[6,1]);
  for(const user of users)d=await send(user,'ready',pose(d.grid[pid[user]]));
  assert.equal(d.phase,'live');assert.equal(d.samples,undefined);
  now=d.start+750;
  d=await send('a',null,at(12,1));assert.equal(d.meters[me],12);
  now+=200;d=await send('a',null,at(14,1,6.3));
  assert.equal(d.meters[me],12);assert.ok(d.off[me]);
  now+=300;d=await send('a',null,at(18,1));assert.equal(d.off[me],undefined);
  // A skipped section or an off-road shortcut cannot advance a driver's position.
  now+=500;d=await send('a',null,at(3075,1));assert.equal(d.meters[me],18);
  now+=1150;d=await send('a',null,at(track.length+1,1));
  assert.ok(d.recovery[me]);assert.ok(d.meters[me]<18);assert.equal(d.first,undefined);
  assert.ok(d.restarts[me]);assert.equal(d.rescues[me],1);
  now+=500;d=await send('a',null,at(22,1));assert.ok(d.meters[me]<18);
  // The second driver has rounded the hotel during a slow server reply.
  // A single chord through that bend is invalid, the sampled drive is not.
  const trace=RaceSpec.driveTrace(),t=now-d.start;
  for(let i=250;i<t;i+=250)trace.record(i,at(i*.021,11));
  const bends=trace.packet(t);
  assert(bends.length>=12);
  const path={id,start:d.start,reset:0,bends};
  d=(await call('b','tripSync',{room,pose:at(t*.021,11),racePath:path})).duel;
  assert.ok(Math.abs(d.meters[pid.b]-t*.021)<.02);
  assert(!d.off[pid.b]&&!d.samples&&!d.bends);
  trace.ack(t);assert.equal(trace.packet(t+500),undefined);
  d=await send('b','quit',at(1,11));assert.equal(d.members.length,3);
  await send('c','quit',at(1,7));await send('d','quit',at(1,0));
  d=await send('a','again');id=d.id;
  assert.equal(d.model,1);assert.deepEqual(d.trim[me],[6,1]);
  d=await send('a','go',init,config(1));assert.equal(d.practice,true);
  d=await send('a','ready',pose(d.grid[me]));
  now=d.start;
  for(let k=1;k<=Math.ceil(track.length/12);k++){
    now+=780;
    d=await send('a',null,at(k*12,1));
  }
  assert.equal(d.reason,'finish');assert.equal(d.winner,me);
  assert.equal(Number((await db.query("SELECT count(*) AS n FROM kb_cup WHERE mode='Mayak'")).rows[0].n),0);
  // A complete ranked rematch. The first driver cannot close the result
  // for the second driver by finishing, nor can a late packet win the race.
  await call('b','tripJoin',{invite});
  d=await send('a','again');id=d.id;
  await send('b','join');await send('b','sign',init,config(1));
  d=await send('a','go',init,config(1));
  assert.equal(d.practice,false);
  await send('a','ready',pose(d.grid[me]));
  d=await send('b','ready',pose(d.grid[pid.b]));
  now=d.start;
  for(let k=1;k<=Math.ceil(track.length/12);k++){
    now+=780;
    d=await send('b',null,at(k*12,1));
    assert.equal(d.phase,'live');
    d=await send('a',null,at(k*12-10,1));
  }
  assert.equal(d.first,pid.b);assert.equal(d.places[pid.b],1);
  now+=350;d=await send('a',null,at(track.length+1,1));
  assert.equal(d.reason,'finish');assert.equal(d.winner,pid.b);
  assert.equal(d.places[me],2);assert.ok(d.finish[me]-d.finish[pid.b]>300);
  assert.equal(Number((await db.query("SELECT sum(wins) AS n FROM kb_cup WHERE mode='Mayak'")).rows[0].n),1);
  console.log('Mayak: 12 models, mixed grid, contact, drafting, 4 players, tuning, guard, recovery, solo & ranked rematch OK');
}finally{Date.now=clock;await db.close()}
