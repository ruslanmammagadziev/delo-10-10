import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';

// Hold a statement between publication of a pose and final validation of
// an action. The other request runs against the same real Postgres rows.
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const clock=Date.now;
let now=clock(),room,invite,seat={},serial=1;
const next=()=>++serial;
const pos={x:59.596,z:-17.549,a:0,car:-1};
const call=(id,op,fields,query=sql)=>play(query,{id,name:id},{op,...fields});
const packet=(id,extra={},fields={},seq=next())=>({room,seat:seat[id],pose:{...pos,...extra,seq},...fields});
const sync=(id,extra,fields,seq)=>call(id,'tripSync',packet(id,extra,fields,seq));
const pulse=(id,extra,seq)=>call(id,'tripPulse',packet(id,extra,{},seq));
const leave=(id,seq=next(),pid=seat[id])=>call(id,'tripLeave',{room,seat:pid,seq});
const peer=(r,id)=>r.peers.find(u=>u.pid===seat[id]);
const join=async(id,seq=next())=>{
  const r=await call(id,'tripJoin',{invite,pose:{...pos,seq}});
  seat[id]=r.me;return r;
};
async function group(guests='bcd'){
  const r=await call('a','tripOpen',{pose:{...pos,seq:next()}});
  room=r.room;invite=r.invite;seat={a:r.me};
  for(const id of guests)await join(id);
  return r;
}
async function hold(id,request,match,later){
  let stop,release;
  const ready=new Promise(r=>stop=r),gate=new Promise(r=>release=r);
  const query=async (parts,...values)=>{
    if(match.test(parts.join(''))&&stop){stop();stop=null;await gate}
    return sql(parts,...values);
  };
  const delayed=call(id,'tripSync',request,query);
  await Promise.race([ready,delayed.then(()=>assert.fail('missed barrier '+match))]);
  try{await later()}finally{release()}
  return delayed;
}
async function movement(){
  const first=await group();
  const old=next(),newer=next(),car={car:7,x:41,velocity:[6,0]};
  await sync('a',car,{},newer);
  const stale=await sync('a',{x:-13,z:17},{stage:1,cargo:1,say:'late',duel:{action:'open',mode:'Mayak'}},old);
  assert.equal(stale.stale,true);assert.equal(stale.stage,0);assert.equal(stale.cargo,0);assert(!stale.duel);
  assert(!stale.ack);assert.equal(stale.seq,newer);
  assert.equal((await sync('a',{x:42},{},newer)).stale,true);
  const seen=peer(await sync('b'),'a');
  assert.equal(seen.x,41);assert(!seen.bubble);
  const reopened=await call('a','tripOpen',{pose:{...pos,seq:first.seq}});
  assert.equal(reopened.room,room);assert.equal(reopened.stale,true);
  const seq=next();
  await pulse('a',{...car,x:45},seq);
  assert.equal(peer(await sync('b'),'a').x,45);
  now+=2600;
  await pulse('a',{...car,x:44},seq-1);
  assert.equal(peer(await sync('b'),'a').x,45);
  await sync('a',{car:-1,x:51});
  await pulse('a',{...car,x:47},seq);
  assert.equal(peer(await sync('b'),'a').x,51);
  await assert.rejects(sync('a',{}, {},1.2),/invalid/);
  const oldLeave=next();
  await sync('a',{x:99});await leave('a',oldLeave);
  assert.equal(peer(await sync('b'),'a').x,99);
  const prev=seat.b,staleLeave=next(),late=next();
  await join('b');await leave('b',staleLeave);
  assert.equal(seat.b,prev);assert.equal((await join('b',late)).stale,true);
  await leave('b');
  await assert.rejects(join('b',late),/closed/);
  assert(!JSON.stringify(await sync('d')).includes('departures'));
  await join('b');assert.notEqual(prev,seat.b);
  await leave('b',next(),prev);
  await assert.rejects(sync('b',{x:3},{seat:prev}),/closed/);
  await assert.rejects(call('b','tripPulse',packet('b',car,{seat:prev})),/closed/);
  assert.equal((await sync('b')).me,seat.b);
  console.log('PASS late pose, pulse, join, open and leave, including seat reuse');
}
async function links(){
  const key='K'.repeat(24),other='Y'.repeat(24),extra='Z'.repeat(24);
  const links=[null,[seat.c,'bad'],['bad',key],[seat.b,key],[seat.b,other],[seat.d,other],[seat.a,extra]];
  await sync('a',{links});
  const b=await sync('b'),c=await sync('c'),d=await sync('d');
  assert.equal(peer(b,'a').direct,key);assert.equal(peer(d,'a').direct,other);
  assert(!peer(c,'a').direct);assert(!JSON.stringify(c).includes(key));
  assert(!JSON.stringify(b).includes(other));assert(!JSON.stringify(b).includes(extra));
  assert(!JSON.stringify(await pulse('d')).includes(other));assert(!('links' in peer(c,'a')));
  await sync('a');assert(!peer(await sync('b'),'a').direct);
  console.log('PASS one nonce per addressee, zero exposure to other peers or pulses');
}
async function passenger(){
  await group();
  const music={id:'dargin2',on:true,ms:500,at:now};
  const driver={car:11,velocity:[0,0],fm:music},ride={ride:seat.a};
  await sync('a',driver);
  const seats=await Promise.all(['b','c','d'].map(id=>sync(id,ride)));
  assert.equal(seats.filter(s=>s.ride===seat.a).length,1);
  assert.equal(seats.filter(s=>s.rideError==='full').length,2);
  const rider='bcd'[seats.findIndex(s=>s.ride===seat.a)];
  for(const r of seats)assert.equal(!!peer(r,'a').fm,!r.rideError);
  await sync('a',{...driver,x:70,velocity:[20,0]});
  now+=11000;
  assert.equal((await sync(rider,ride)).ride,seat.a);
  assert.equal((await sync(rider)).ride,'');
  await sync('a',{...driver,velocity:[10,0]});
  assert.equal((await sync(rider,ride)).rideError,'moving');
  await pulse('a',driver);
  assert.equal((await sync(rider,ride)).ride,seat.a,'stopped in latest motion packet');
  await sync(rider);
  await sync('a',driver);
  await pulse('a',{...driver,velocity:[12,0]});
  assert.equal((await sync(rider,ride)).rideError,'moving','driver left in latest motion packet');
  await sync('a',driver);
  assert.equal((await sync(rider,{...ride,x:100})).rideError,'away');
  assert.equal((await sync(rider,{ride:seat[rider]})).rideError,'unavailable');
  await sync('a',{car:8});
  const van=await Promise.all(['b','c','d'].map(id=>sync(id,ride)));
  assert.equal(van.filter(v=>v.rideError==='full').length,1);
  await sync('a');
  assert.equal((await sync(rider,ride)).rideError,'unavailable');
  console.log('PASS concurrent last seat, music, brief disconnect, speed, proximity and exit');
}
async function commands(){
  await group();
  const event={actionSeq:next(),duel:{action:'open',mode:'Mayak'}};
  const opened=await sync('a',{},event),id=opened.duel.id;
  const again=await sync('a',{x:70},event);
  assert(again.dedup);assert.equal(again.duel.rev,opened.duel.rev);
  const configs={action:'tune',id,paint:2,stripe:2,car:1};
  const first=packet('a',{}, {duel:configs,actionSeq:next()});
  const late=await hold('a',first,/WITH saved AS/,async()=>{
    const newer=await sync('a',{x:72},{duel:{...configs,paint:5},actionSeq:next()});
    assert.equal(newer.duel.trim[seat.a][0],5);
  });
  assert(late.stale);assert.equal(late.duel.trim[seat.a][0],5);
  const replay=await sync('a',{x:73},{duel:configs,actionSeq:first.actionSeq});
  assert(replay.dedup);assert.equal(replay.duel.trim[seat.a][0],5);
  assert.equal(peer(await sync('b'),'a').x,73);
  await Promise.all(['b','c','d'].map(uid=>sync(uid,{},{duel:{action:'join',id},actionSeq:next()})));
  const all=await sync('a');
  assert.equal(new Set(all.duel.members).size,4);
  const old=next();await sync('b',{},{duel:{...configs,action:'sign'},actionSeq:next()});
  await sync('b',{},{duel:{...configs,action:'quit'},actionSeq:old},old);
  assert((await sync('a')).duel.signed.includes(seat.b));
  console.log('PASS command retries, dual pending tunes, concurrent joins, stale withdrawal');
}
async function crews(){
  await group();
  const offer=packet('b',{},{actionSeq:next(),team:{op:'offer',value:'story',rev:0}});
  const late=await hold('b',offer,/ARRAY\[owner,'team'\]/,async()=>{await sync('b',{x:71})});
  assert(late.stale);assert(!late.team);
  const chase=packet('a',{},{actionSeq:next(),chase:{action:'open'}});
  const stale=await hold('a',chase,/ARRAY\[owner,'chase'\]/,async()=>{await sync('a',{x:72})});
  assert(stale.stale);assert(!stale.chase);
  const first=await sync('a',{},{actionSeq:next(),chase:{action:'open'}});
  const event={actionSeq:next(),chase:{action:'join',id:first.chase.id}};
  await sync('b',{},event);
  const race=await sync('b',{},event);assert(race.dedup);
  const go=await sync('a',{},{actionSeq:next(),chase:{action:'go',id:first.chase.id}});
  assert.equal(go.chase.phase,'live');
  assert.equal((await sync('b',{ride:seat.a})).ride,seat.a);
  await group();
  const team=await sync('a',{},{actionSeq:next(),team:{op:'offer',value:'story',rev:0}});
  const {id,phase,turn}=team.team;
  await Promise.all(['b','c','d'].map(uid=>sync(uid,{},{team:{op:'join',id,phase,turn},actionSeq:next()})));
  assert.equal((await sync('a')).team.members.length,4);
  console.log('PASS late crew/chase CAS, simultaneous crew acceptance and reserved pursuit seat');
}
async function driving(){
  await group('b');
  const lobby=await sync('a',{},{actionSeq:next(),duel:{action:'open',mode:'Grand'}});
  const id=lobby.duel.id,opts={id,car:1,paint:0,stripe:1,stake:0,route:0,stage:0};
  const cmd=(uid,action,pose={},extra={})=>sync(uid,pose,{actionSeq:next(),duel:{...opts,action,...extra}});
  await cmd('b','join');await cmd('a','tune');await cmd('b','sign');
  const start=await cmd('a','go');
  const drive=([x,z,a])=>({x,z,a,car:1,velocity:[15,0]});
  await cmd('a','ready',drive(start.duel.grid[seat.a]));
  const grid=await cmd('b','ready',drive(start.duel.grid[seat.b]));
  now=grid.duel.start+900;const discarded=next();
  const race=await sync('a',drive(MayakTrack.at(12)));
  const late=await sync('a',drive(MayakTrack.at(1)),{actionSeq:discarded,duel:{...opts,action:'reset'}},discarded);
  assert(late.stale);assert.equal(late.duel.meters[seat.a],race.duel.meters[seat.a]);
  const stale=await cmd('a','reset',drive(MayakTrack.at(500)),{stage:1});
  assert.equal(stale.duel.rev,race.duel.rev);assert(!stale.duel.off[seat.a]);
  const replay=await cmd('a','quit',drive(MayakTrack.at(1000)),{id:'x'.repeat(24)});
  assert.equal(replay.duel.rev,race.duel.rev);assert(!replay.duel.off[seat.a]);
  now+=500;
  const fresh=await sync('a',drive(MayakTrack.at(20)));
  assert(fresh.duel.meters[seat.a]>19);
  console.log('PASS delayed checkpoint pose, old round and wrong stage do not reset a valid run');
}
try{
  Date.now=()=>now;
  await schema(sql);
  for(const uid of 'abcd')await call(uid,'load');
  for(const test of [movement,links,passenger,commands,crews,driving])await test();
}finally{
  Date.now=clock;
  await db.close();
}
