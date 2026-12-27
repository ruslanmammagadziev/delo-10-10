// No direct data channel or network stub. Delay individual SQL statements,
// advance the server clock and query the actual trip protocol against PGlite.
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
const db=new PGlite(),clock=Date.now;
let now=clock(),room,invite,seq=1,queries=0;
const seats={},times=[];
const sql=async(parts,...values)=>{
  queries++;
  const text=parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,'');
  return (await db.query(text,values)).rows;
};
const base={x:0,z:0,a:0,car:-1};
const driver={car:11,velocity:[0,0]};
const guest={inside:22,roomPos:[1,1],visit:88};
const dance={action:'dance',x:-6,z:-1};
const xy=(pose,q=++seq)=>({...base,...pose,seq:q});
const call=(id,op,body={},query=sql)=>play(query,{id,name:id},{op,...body});
const payload=(id,pose,q)=>({room,seat:seats[id],pose:xy(pose,q)});
const sync=(id,pose,q)=>call(id,'tripSync',payload(id,pose,q));
async function pulse(id,pose,q){
  const t=performance.now(),start=queries;
  const result=await call(id,'tripPulse',payload(id,pose,q));
  assert.equal(queries-start,1,'a pulse should need one SQL round trip');
  times.push(performance.now()-t);
  return result;
}
const locate=(list,id)=>list.find(v=>v.pid===seats[id]);
async function setup(){
  await schema(sql);
  for(const uid of 'abcd')await call(uid,'load');
  const opened=await call('a','tripOpen',{pose:xy(driver)});
  room=opened.room;invite=opened.invite;seats.a=opened.me;
  for(const uid of 'bcd')seats[uid]=(await call(uid,'tripJoin',{invite,pose:xy(base)})).me;
  assert.equal((await sync('b',{ride:seats.a})).ride,seats.a);
  await sync('c',guest);await sync('d',dance);
}
async function blockedSync(user,pose,afterWrite){
  const req=payload(user,pose);
  let resume,suspend;
  const gate=new Promise(r=>resume=r),ready=new Promise(r=>suspend=r);
  const wait=async()=>{suspend();await gate};
  const query=async(parts,...values)=>{
    if(!afterWrite)await wait();
    const rows=await sql(parts,...values);
    if(afterWrite)await wait();
    return rows;
  };
  const reply=call(user,'tripSync',req,query);
  await Promise.race([ready,reply.then(()=>assert.fail('sync never reached SQL barrier'))]);
  return async()=>{resume();return reply};
}
async function longLag(){
  const start=now,b={ride:seats.a},c={inside:22},d={velocity:[0,0],x:777};
  const before=await blockedSync('a',driver,false);
  const after=await blockedSync('b',b,true);
  let last=0;
  for(let tick=1;tick<=192;tick++){
    now+=125;
    const x=tick*1.5;
    const current=await pulse('a',{...driver,x,velocity:[12,0],rates:[0,.4]});
    assert.deepEqual(current.poses,[]);
    assert.equal(current.present.length,3);
    for(const peer of current.present){
      assert.deepEqual(Object.keys(peer).sort(),['at','pid']);
      assert(now-peer.at<=875,'stale presence at '+tick);
    }
    const passenger=await pulse('b',b);
    const car=locate(passenger.poses,'a');
    assert(car&&car.seq>last,'driver disappeared after '+(now-start)+'ms');
    assert.equal(car.x,x);assert.equal(car.at,now);assert.deepEqual(car.rates,[0,.4]);
    assert(!locate(passenger.present,'a'));
    last=car.seq;
    await pulse('c',c);await pulse('d',d);
    if(tick===90)await pulse('a',{...driver,x:-30},last-70);
    if(tick===96)await before();
    if(tick===160){
      const old=await after();
      assert(old.sent-old.now>=20000,'delayed reply retained its real capture time');
      assert(locate(old.peers,'a').seq<last);
    }
  }
  const [r]=await sql`SELECT players,step,cargo FROM kb_trips WHERE room=${room}`;
  assert.equal(r.step,0);assert.equal(r.cargo,0);
  for(const u of Object.values(r.players))assert.equal(u.at,start,'motion did not refresh a mission sample');
  assert.equal(r.players.a.x,0);assert.equal(r.players.d.x,-6);
  const seen=await sync('a',{...driver,x:288,velocity:[15,0]});
  assert.equal(seen.peers.length,3);
  for(const id of 'bcd'){
    const u=locate(seen.peers,id);
    assert.equal(u.at,start);assert(now-u.seenAt<800);
    assert(!('ping' in u)&&!('pulse' in u));
  }
  assert.equal(locate(seen.peers,'d').x,-6);
  assert.equal(locate(seen.peers,'c').visit,88);
  assert.equal((await sync('b',{...b,x:288})).ride,seats.a,'a rider stays seated while moving');
  console.log('PASS 24 seconds of motion and presence with blocked writes, old replies and reordered pulses');
}
async function seating(){
  const b={ride:seats.a,x:288};
  for(let i=0;i<22;i++){
    now+=1000;
    await pulse('a',{...driver,x:288});await pulse('b',b);
  }
  await sync('c',{x:288});
  const full=await sync('c',b);
  assert.equal(full.rideError,'full');
  assert.equal(locate(full.peers,'a').at,now);
  assert.equal(locate(full.peers,'b').seenAt,now);
  assert(!locate(full.peers,'d'),'no heartbeat on the old dance seat');
  const old=++seq;
  for(let i=0;i<19;i++){
    now+=1000;await pulse('a',{...driver,x:288});
  }
  const admitted=await sync('c',b);
  assert.equal(admitted.ride,seats.a);
  assert(!locate(admitted.peers,'b'));
  await pulse('b',b,old-100);
  assert(!locate((await sync('c',b)).peers,'b'),'replay cannot resurrect a rider');
  const left=await sync('a',{x:288});
  assert.equal(locate(left.peers,'c').ride,'','release all seats when the driver exits');
  assert.equal((await sync('c',b)).rideError,'unavailable');
  console.log('PASS reservation during long lag, expiry without heartbeat, replay and driver exit');
}
async function modeChanges(){
  await sync('a',{...driver,x:0});
  const stalePing=++seq;
  await pulse('a',{...driver,x:13});
  await pulse('a',{x:29,velocity:[8,0]});
  const car=locate((await sync('c',{x:13})).peers,'a');
  assert.equal(car.car,11);assert.equal(car.x,13,'a new mode cannot discard confirmed motion');
  now+=7000;
  await pulse('a',{car:11},stalePing);
  const old=locate((await sync('c',{x:13})).peers,'a');
  assert(!old.seenAt,'a delayed heartbeat cannot outrun newer motion');
  const staleMove=++seq;
  await pulse('a',{car:11});
  await pulse('a',{...driver,x:2},staleMove);
  const reply=await sync('c',{x:13,ride:seats.a});
  const peer=locate(reply.peers,'a');
  assert.equal(peer.x,13);assert.equal(peer.seenAt,now);assert.equal(now-peer.at,7000);
  assert.equal(reply.rideError,'unavailable','heartbeat is not proof of car location');
  const sample=await pulse('d',{velocity:[0,0]});
  assert.equal(locate(sample.present,'a').at,now);
  assert(!locate(sample.poses,'a'));
  await sync('a',{x:29,velocity:[8,0]});
  const walker=locate((await pulse('d',{velocity:[0,0]})).poses,'a');
  assert.equal(walker.car,-1);assert.equal(walker.x,29);
  await sync('a',{x:29,shoulder:[.04,1,.3,seats.c]});
  const brush=locate((await sync('c',{x:29})).peers,'a');
  assert.deepEqual(brush.shoulder,[.04,1,.3,seats.c]);
  now+=800;
  await pulse('a',{x:30,velocity:[2,0]});
  const later=locate((await sync('c',{x:29})).peers,'a');
  assert.equal(later.x,30);
  assert.equal(later.shoulder,undefined,'a new position must not renew a shoulder brush');
  await sync('a',{x:29,shoulder:[.1,1,.3,'bad']});
  assert.deepEqual(locate((await sync('c',{x:29})).peers,'a').shoulder,[.1,1,.3]);
  // A visual confirmation can precede or follow the full room commit.
  // It must expire independently, even if full updates stop.
  const reaction=[.1,-1,true,false];
  await pulse('a',{x:30,velocity:[0,0],reaction});
  assert.deepEqual(locate((await pulse('d',{velocity:[0,0]})).poses,'a').reaction,reaction);
  await sync('a',{x:30,velocity:[0,0],reaction});
  assert.deepEqual(locate((await pulse('d',{velocity:[0,0]})).poses,'a').reaction,reaction);
  now+=1250;
  assert(!locate((await pulse('d',{velocity:[0,0]})).poses,'a')?.reaction);
  console.log('PASS mode handoff, two-way ordering across lanes and boarding at a stale car');
}
async function captureAge(){
  seq=now-121345;
  for(const age of [4000,170,0,-350,-351,4001,3.5]){
    now+=60;
    const q=++seq,clock=now-age-q;
    const valid=Number.isInteger(age)&&age>=-350&&age<=4000;
    const packet={...driver,x:16,clock};
    await sync('a',packet,q);
    const u=locate((await pulse('d',{velocity:[0,0]})).poses,'a');
    assert.equal(u.x,16);assert.equal(u.seq,q);assert.equal(u.at,now);
    assert.equal(u.clock??undefined,valid?clock:undefined,'complete packet clock');
    const t=++seq;
    await pulse('a',{...packet,clock:clock-2,x:17},t);
    const moved=locate((await sync('d')).peers,'a');
    assert.equal(moved.x,17);assert.equal(moved.seq,t);assert.equal(moved.at,now);
    assert.equal(moved.clock??undefined,valid?clock-2:undefined,'motion packet clock');
  }
  const q=++seq;
  await sync('a',{...driver,clock:now-q},q);
  await sync('a',{clock:now-q+5});
  const walker=locate((await sync('d')).peers,'a');
  assert.equal(walker.car,-1);assert(!('clock' in walker));
  console.log('PASS bounded clock corrections on motion and complete samples, cleared after leaving a car');
}
try{
  Date.now=()=>now;
  await setup();await longLag();await seating();await modeChanges();await captureAge();
  times.sort((a,b)=>a-b);
  const quantile=p=>times[Math.floor(times.length*p)].toFixed(2);
  console.log('Local PGlite '+times.length+' pulses, median '+quantile(.5)+' ms, p95 '+quantile(.95)+' ms, excluding network');
}finally{
  Date.now=clock;
  await db.close();
}
