import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import assert from 'node:assert/strict';

const db=new PGlite(),clock=Date.now;
let now=clock(),seq=now-1000,room,invite,users={};
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const call=(id,op,data)=>play(sql,{id,name:id},{op,...data});
const foot=(data={})=>({x:0,z:0,a:0,car:-1,seq:++seq,...data});
const car=(index=11,x=0,speed=0)=>({x,car:index,velocity:[speed,0],run:speed!==0});
const ride=(id='a',x=0)=>({ride:users[id],x});
const sync=(id,data={},more={})=>call(id,'tripSync',{seat:users[id],room,pose:foot(data),...more});
const who=(v,id)=>v.peers.find(u=>u.pid===users[id]);
const riders=(snapshot,driver)=>snapshot.peers.filter(u=>u.ride===users[driver]);
async function make(){
  const host=await call('a','tripOpen',{pose:foot()});
  room=host.room;invite=host.invite;users={a:host.me};
  for(const id of 'bcd')users[id]=(await call(id,'tripJoin',{pose:foot(),invite:host.invite})).me;
}
const tests=[];
function test(name,f){tests.push([name,f])}
test('Driver stops carrying peers when walking',async()=>{
 await sync('a',car());assert.equal((await sync('b',ride())).ride,users.a);
 const out=await sync('a');
 assert.equal(riders(out,'a').length,0);
});
test('Observer does not lose sight of passengers when driver goes on foot',async()=>{
 await sync('a',car());await sync('b',ride());await sync('a');
 assert.equal(who(await sync('c'),'b').ride,'');
});
test('Same driver must not transfer a passenger to another model without a new boarding',async()=>{
 await sync('a',car());await sync('b',ride());await sync('a',car(0));
 const state=await sync('b',ride());assert.equal(state.ride,'');
});
test('Switching model must not overbook Roadster on driver screen',async()=>{
 await sync('a',car(2));for(const id of 'bcd')assert.equal((await sync(id,ride())).ride,users.a);
 const screen=await sync('a',car(11));assert.ok(riders(screen,'a').length<=1,'passengers attached '+riders(screen,'a').length);
});
test('Leaving and reentering same model cannot bring a disconnected rider 500m on its own',async()=>{
 await sync('a',car());await sync('b',ride());await sync('a');await sync('a',car(11,500,15));
 const state=await sync('b',ride());assert.equal(state.ride,'');
});
test('A driver leaving a room releases the passengers',async()=>{
 await sync('c',car());await sync('b',ride('c'));await call('c','tripLeave',{room,seat:users.c,seq:++seq});
 assert.equal(who(await sync('a'),'b').ride,'');
});
test('Legacy clients also respect Roadster capacity',async()=>{
 await sync('a',car());await sync('b',ride());
 const state=await sync('c',ride(),{seat:undefined});assert.equal(state.ride,'');
});
test('Passenger confirmed after a short break keeps place in moving car',async()=>{
 await sync('a',car());await sync('b',ride());now+=10500;await sync('a',car(11,180,20));assert.equal((await sync('b',ride())).ride,users.a);
});
test('Concurrent boarding assigns just one Roadster passenger',async()=>{
 await sync('a',car());const set=await Promise.all(['b','c','d'].map(id=>sync(id,ride())));
 assert.equal(set.filter(s=>s.ride===users.a).length,1);assert.equal(set.filter(s=>s.rideError==='full').length,2);
});
test('Expired passenger after 19s cannot evict the next passenger',async()=>{
 await sync('a',car());await sync('b',ride());now+=19000;await sync('a',car());assert.equal((await sync('d',ride())).ride,users.a);
 assert.equal((await sync('b',ride())).ride,'');
});
test('Cannot enter while driver is flying or moving',async()=>{
 await sync('a',{...car(),flight:[2,.1,.1]});assert.equal((await sync('b',ride())).ride,'');
 await sync('a',car(11,0,18));assert.equal((await sync('b',ride())).ride,'');
});
const pulse=(id,data={})=>call(id,'tripPulse',{seat:users[id],room,pose:foot(data)});
const board=(rideVehicle,id='a')=>({...ride(id),rideVehicle});
test('Same-model re-entry before the next sync also releases the previous rider',async()=>{
 const {vehicle}=await sync('a',{...car(),driveStart:100});
 assert.equal((await sync('b',board(vehicle))).ride,users.a);
 assert.equal((await sync('a',{...car(),driveStart:100})).vehicle,vehicle);
 await pulse('a',{...car(11,8,6),vehicle,driveStart:101});
 const still=who(await sync('c'),'a');
 assert.equal(still.x,0);assert.equal(still.driveStart,undefined);
 const second=await sync('a',{...car(),driveStart:101});
 assert.notEqual(second.vehicle,vehicle);
 assert.equal(who(second,'b').ride,'');
 assert.equal((await sync('b',board(vehicle))).ride,'');
});
test('Only the server chooses the generation; each new visit has its own token',async()=>{
 const fake='-'.repeat(24);
 const first=await sync('a',{...car(),vehicle:fake});
 assert.match(first.vehicle,/^[A-Za-z0-9_-]{24}$/);
 assert.notEqual(first.vehicle,fake);
 const guest=await sync('b',board(first.vehicle));
 assert.equal(guest.rideVehicle,first.vehicle);assert.equal(who(guest,'a').vehicle,first.vehicle);
 assert.equal((await sync('a',car())).vehicle,first.vehicle);
 const released=await sync('a');
 assert.equal(released.vehicle,undefined);
 assert.equal(who(released,'b').rideVehicle,undefined);assert(!('leftRide' in who(released,'b')));
 const second=await sync('a',car());
 assert.notEqual(first.vehicle,second.vehicle);
 assert.equal((await sync('b',board(first.vehicle))).rideError,'changed');
 assert.equal((await sync('b',board(second.vehicle))).ride,users.a);
});
test('Authoritative pulse coordinates reach the rider and observers, including on dismount',async()=>{
 const {vehicle}=await sync('a',car());
 await sync('b',board(vehicle));
 const boarded=now;
 now+=900;
 await pulse('a',{...car(11,15,17),vehicle,z:6,a:1.5});
 const snapshot=await sync('c');
 const rider=who(snapshot,'b');
 assert.equal(rider.at,boarded);
 assert.deepEqual([rider.x,rider.z,rider.a],[15,6,1.5]);
 const observation=await pulse('b',board(vehicle));
 const last=observation.poses.find(v=>v.pid===users.a);
 assert.equal(last.vehicle,vehicle);assert.equal(last.x,15);
 const released=who(await sync('a',{x:19}),'b');
 assert.deepEqual([released.ride,released.x,released.z,released.a],['',15,6,1.5]);
});
test('A stale car pulse never moves the new car of the same model',async()=>{
 const previous=await sync('a',car());
 await sync('a');const current=await sync('a',car(11,51));
 await pulse('a',{...car(11,-5,15),vehicle:previous.vehicle});
 const read=async()=>who(await sync('b'),'a');
 assert.equal((await read()).x,51);
 await pulse('a',{...car(11,-5,15),vehicle:'bad'});
 assert.equal((await read()).x,51);
 await pulse('a',{...car(11,70,16),vehicle:current.vehicle});
 assert.equal((await read()).x,70);
});
test('Reopening a guest driver link frees the car and does not expose a private marker',async()=>{
 const {vehicle}=await sync('c',car());
 await sync('b',board(vehicle,'c'));
 const guest=await call('c','tripJoin',{invite,pose:foot(car())});
 assert.equal(guest.me,users.c);assert.notEqual(guest.vehicle,vehicle);
 assert.equal(who(guest,'b').ride,'');
 assert.equal((await sync('b',board(vehicle,'c'))).rideError,'changed');
});
test('No stale full driver snapshot releases a passenger',async()=>{
 const {vehicle}=await sync('a',car());
 await sync('b',board(vehicle));
 const delayed=foot();
 await sync('a',car(11,31,20));
 assert.equal((await sync('a',delayed)).stale,true);
 const b=await sync('b',board(vehicle));
 assert.equal(b.ride,users.a);assert.equal(who(b,'a').x,31);
});
test('Fresh motion and presence preserve a moving ride over slow full reads',async()=>{
 const {vehicle}=await sync('a',car());
 await sync('b',board(vehicle));
 for(let i=1;i<=22;i++){
  now+=1000;
  await pulse('a',{...car(11,18*i,18),vehicle});
  await pulse('b',board(vehicle));
 }
 assert.equal((await sync('a',car(11,399,18))).vehicle,vehicle);
 assert.equal((await sync('b',board(vehicle))).ride,users.a);
});
test('After a missing driver expires, observers see no orphan and no return into a new car',async()=>{
 const {vehicle}=await sync('a',car());
 await sync('b',board(vehicle));
 for(let i=0;i<19;i++){now+=1000;await pulse('b',board(vehicle))}
 const observer=await sync('c');
 assert.equal(who(observer,'a'),undefined);assert.equal(who(observer,'b').ride,'');
 await pulse('a',{...car(11,205,12),vehicle});
 assert.equal(who(await sync('c'),'a'),undefined,'a pulse must not revive an expired drive');
 const renewed=await sync('a',car(11,220));
 assert.notEqual(renewed.vehicle,vehicle);
 assert.equal(who(renewed,'b').ride,'');
 assert.equal((await sync('b',board(vehicle))).rideError,'changed');
});
test('A newer driver movement prevents late exit or reopen from dropping a rider',async()=>{
 for(const id of ['a','c']){
  const {vehicle}=await sync(id,car());
  await sync('b',board(vehicle,id));
  const oldExit=foot(),ordinary=foot(car()),oldLink=foot();
  await pulse(id,{...car(11,6,15),vehicle});
  assert.equal((await sync(id,oldExit)).stale,true);
  const oldSession=await call(id,id==='a'?'tripOpen':'tripJoin',{invite,pose:oldLink});
  assert.equal(oldSession.stale,true);assert.equal(oldSession.room,room);
  const full=await sync(id,ordinary);
  assert(!full.stale);assert.equal(full.vehicle,vehicle);assert.equal(who(full,'b').ride,users[id]);
  assert.equal(who(await sync('b',board(vehicle,id)),id).x,6);
  await sync(id);await sync('b');
 }
});
test('Only confirmed riders see cabin and traffic, never in a later vehicle',async()=>{
 const cabin=Array(18).fill(0),street=[['local:2088',0,0,0,-1,0,4,0,1,2,0,0,0,0,8,8,3],['patrol1',1,0,0,7,0,0,2,0,0,1,0,0,0]];
 const valid=[[322,1,0,0,0,0,0,0,0],[60,.1,0,0,0,0,0,0,0]];
 const ridePath=[...valid,[59,300,0,0,0,0,0,0,0],[45,0,0,0,-999,0,0,0,0],[33,1,0],valid[0]];
 const {vehicle}=await sync('a',{...car(),cabin,street,ridePath,frameLag:39});
 const guest=who(await sync('b',board(vehicle)),'a');
 assert.equal(guest.frameLag,39);assert.deepEqual(guest.cabin,cabin);assert.deepEqual(guest.street,street);assert.deepEqual(guest.ridePath,valid);
 const spectator=who(await sync('c',board(vehicle)),'a');
 assert(!spectator.frameLag&&!spectator.street&&!spectator.cabin&&!spectator.ridePath);
 cabin[0]=.4;
 cabin.push(.66,.32); // Shared camera lift, with legacy 18-field cabins above.
 await pulse('a',{...car(),vehicle,cabin,street,ridePath,frameLag:23});
 const movement=async id=>(await pulse(id)).poses.find(p=>p.pid===users.a);
 assert.equal((await movement('b')).frameLag,23);
 assert.equal((await movement('c')).frameLag,undefined);
 assert.deepEqual((await movement('b')).cabin,cabin);
 assert.deepEqual((await movement('b')).ridePath,valid);
 assert(!(await movement('c')).street);assert(!(await movement('c')).ridePath);
 const next=await sync('a',car(3));
 const arrived=who(await sync('d',board(next.vehicle)),'a');
 assert(!arrived.frameLag&&!arrived.cabin&&!arrived.street&&!arrived.ridePath,'do not reuse a cabin from a previous drive');
});
test('Fresh heartbeats after a long disconnect cannot occupy an already reassigned seat',async()=>{
 const driver={...car(),cabin:Array(18).fill(0)};
 const {vehicle}=await sync('a',driver);
 const before=await sync('b',board(vehicle));
 now+=10000;await sync('a',driver);now+=9000;await sync('a',driver);
 assert.equal((await sync('c',board(vehicle))).ride,users.a);
 const motion=await pulse('b',board(vehicle));
 assert(!motion.poses.find(p=>p.pid===users.a).cabin);
 const stale=await sync('b',{...board(vehicle),seq:before.seq});
 assert(stale.stale);assert(!stale.ride);assert(!who(stale,'a').cabin);
 const active=riders(await sync('a',driver),'a');
 assert.deepEqual(active.map(u=>u.pid),[users.c]);
 assert.equal((await sync('b',board(vehicle))).rideError,'full');
});
test('Old rider position cannot snap to a parked car after a long disconnection',async()=>{
 const {vehicle}=await sync('a',car());
 await sync('b',board(vehicle));
 now+=10000;await sync('a',car(11,170,20));now+=9000;await sync('a',car(11,330,0));
 const expired=await sync('b',{...board(vehicle),x:330});
 assert.equal(expired.rideError,'unavailable');
 assert.equal(who(await sync('c'),'b').x,0);
 await sync('b',{x:330});
 assert.equal((await sync('b',{...board(vehicle),x:330})).ride,users.a);
});
try{
 Date.now=()=>now;
 await schema(sql);for(const id of 'abcd')await call(id,'load');
 let passed=0;for(const [title,run] of tests){
  await make();try{await run();passed++;console.log('PASS',title)}catch(e){console.error('FAIL',title,e)}
 }
 console.log('Passed',passed,'of',tests.length);
 if(passed!==tests.length)process.exitCode=1;
}finally{Date.now=clock;await db.close()}
