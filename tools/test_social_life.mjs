// All profiles, app calls, shared locations and room history stay in-memory.
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const db=new PGlite();
const sql=async(parts,...args)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
const clock=Date.now;
let now=clock(),seq=now-5000;
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
const uid=n=>'7158097'+n;
const req=(n,op,data)=>play(sql,{id:uid(n),name:'guest'+n},{op,...data});
const social=(n,action='list',data={})=>req(n,'social',{action,...data});
const list=(n,record=false)=>social(n,'list',{record});
const code=async n=>(await list(n)).code;
const plan=async(n,m,spot=1,at=now+300000)=>social(n,'plan',{code:await code(m),spot,at});
const reply=async(n,m,ref,action='confirm')=>social(n,action,{code:await code(m),ref});
const meeting=async(n,m)=>(await list(n)).people.find(u=>u.name==='guest'+m)?.meeting;
const journal=async(n,m)=>social(n,'journal',{code:await code(m)});
const deny=(pr,status)=>assert.rejects(pr,e=>status?e.status===status:e.status>=400&&e.status<500);
const pose=(extra={})=>({x:0,z:0,a:0,car:-1,seq:++seq,...extra});
const open=n=>req(n,'tripOpen',{social:true,pose:pose()});
const join=(n,H)=>req(n,'tripJoin',{social:true,invite:H.invite,pose:pose()});
const sync=(n,H,pos={},q={})=>req(n,'tripSync',{room:H.room,seat:H.me,pose:pose(pos),...q});
const leave=(n,H)=>req(n,'tripLeave',{room:H.room,seat:H.me,seq:++seq});
const empty={visits:0,rides:0,races:0,deals:0,chases:0};
async function connect(n,m){
 const A=await list(n),B=await list(m);
 await social(n,'request',{pass:B.pass});await social(m,'accept',{code:A.code});
 return [A,B];
}
test('Both sides see the same invitation, only the invited friend can accept, both can cancel',async()=>{
 const [a,b]=await connect(10,11);await connect(10,12);
 await plan(10,11);
 const g=await meeting(10,11);assert.deepEqual(g,await meeting(11,10));
 assert.equal(g.by,a.code);assert.equal(g.ref.length,24);assert.equal(g.spot,1);assert.equal(g.at,now+300000);
 assert(!JSON.stringify(await list(12)).includes(g.ref));
 await deny(reply(10,11,g.ref));await deny(reply(12,10,g.ref));await deny(reply(11,10,'bad'));
 await reply(11,10,g.ref);await reply(11,10,g.ref);
 assert.equal((await meeting(10,11)).ok,true);
 await reply(10,11,g.ref,'drop');assert(!await meeting(11,10));
 await plan(11,10,17);const newG=await meeting(10,11);
 await deny(reply(11,10,g.ref,'drop'));assert.equal((await meeting(11,10)).ref,newG.ref);
 await reply(10,11,newG.ref,'drop');assert(!await meeting(10,11));
});
test('Unrelated accounts, company-only acquaintances and pending friend requests cannot arrange or query shared visits',async()=>{
 for(const step of ['stranger','visitor','pending']){
  if(step==='visitor'){const H=await open(20);await join(21,H);await list(20,true)}
  if(step==='pending')await social(21,'request',{pass:(await list(20)).pass});
  await deny(plan(20,21),403);await deny(journal(21,20),403);
  await deny(reply(21,20,'f'.repeat(24)),403);await deny(reply(21,20,'f'.repeat(24),'drop'),403);
  assert(!await meeting(21,20));
 }
 await social(20,'accept',{code:await code(21)});
 assert.deepEqual(await journal(20,21),empty);
 await list(20,true);assert.equal((await journal(20,21)).visits,1);
});
test('Scheduling accepts only supported spots and safe integer UTC timestamps in the next week',async()=>{
 await connect(30,31);
 for(const spot of [4,6,12,19,20,-1,1.5,'1',null])await deny(plan(30,31,spot),400);
 for(const time of [now-1,now,now+29999,now+30000,now+604800000,now+300001.5,String(now+360000),Infinity])await deny(plan(30,31,1,time),400);
 for(const spot of [0,1,2,3,5,13,17]){
  await plan(30,31,spot,now+30001);const g=await meeting(31,30);assert.equal(g.spot,spot);
  await reply(31,30,g.ref,'drop');
 }
});
test('Simultaneous plans result in a single proposal, old plan disappears and a stale response cannot overwrite its replacement',async()=>{
 await connect(40,41);
 const results=await Promise.allSettled([plan(40,41),plan(41,40)]);
 assert.equal(results.filter(t=>t.status==='fulfilled').length,1);
 const g=await meeting(40,41);assert.deepEqual(g,await meeting(41,40));
 now+=35*60000+1;assert(!await meeting(40,41));assert(!await meeting(41,40));
 await plan(41,40);await deny(reply(40,41,g.ref));assert.notEqual((await meeting(40,41)).ref,g.ref);
});
test('Revocation removes future appointment from both books, old response cannot approve new friendship',async()=>{
 await connect(50,51);await plan(50,51);const g=await meeting(50,51);
 await social(50,'remove',{code:await code(51)});
 await deny(reply(51,50,g.ref));await deny(journal(50,51),403);assert(!await meeting(50,51));
 await connect(50,51);assert(!await meeting(51,50));await deny(reply(51,50,g.ref));
});
test('Repeated recording, concurrent calls, changing the leader and reconnecting do not duplicate a visit',async()=>{
 await connect(61,62);const H=await open(60),B=await join(61,H),C=await join(62,H);
 assert.deepEqual(await journal(61,62),empty);
 await Promise.all([list(61,true),list(62,true),list(61,true)]);
 const once={...empty,visits:1};
 assert.deepEqual(await journal(61,62),once);assert.deepEqual(await journal(62,61),once);
 await leave(60,H);await sync(61,B);await sync(62,C);await list(62,true);
 assert.deepEqual(await journal(62,61),once);
 await leave(62,C);await leave(61,B);
 const next=await open(62);await join(61,next);await list(61,true);
 assert.deepEqual(await journal(61,62),{...once,visits:2});
});
test('Journal reflects actual co-riding, two passengers count, unrelated pedestrian and single-sided client flags do not',async()=>{
 for(const [a,b] of [[70,71],[71,72],[70,73]])await connect(a,b);
 const H=await open(70),B=await join(71,H),C=await join(72,H);await join(73,H);
 const D=await sync(70,H,{car:0});const seat={ride:H.me,rideVehicle:D.vehicle};
 assert.equal((await sync(71,B,seat)).ride,H.me);assert.equal((await sync(72,C,seat)).ride,H.me);
 await social(70,'list',{record:true,flags:15});await list(71,true);
 const expected={...empty,visits:1,rides:1};
 assert.deepEqual(await journal(71,70),expected);assert.deepEqual(await journal(71,72),expected);
 assert.deepEqual(await journal(70,73),{...empty,visits:1});
});
test('Activity flags accrue once per trip for overlapping participants only, never for spectators',async()=>{
 await connect(80,81);await connect(80,82);
 const H=await open(80),B=await join(81,H);await join(82,H);
 const members=[H.me,B.me];
 // Install authoritative room snapshots to isolate record() from quest rules.
 const activity=async data=>{
   await sql`UPDATE kb_trips SET players=jsonb_set(players,ARRAY[owner],((players->owner)-ARRAY['duel','team','deal','chase'])||${JSON.stringify(data)}::jsonb) WHERE room=${H.room}`;
   await list(80,true);
 };
 await activity({duel:{phase:'invite',members}});
 assert.deepEqual(await journal(80,81),{...empty,visits:1});
 for(const mode of [{duel:{phase:'grid',members}},{duel:{phase:'live',members}},{deal:{status:'live',members}},{team:{status:'live',members}},{chase:{phase:'live',members}}])await activity(mode);
 assert.deepEqual(await journal(80,81),{...empty,visits:1,races:1,deals:1,chases:1});
 assert.deepEqual(await journal(80,82),{...empty,visits:1});
});
test('A stale seat and another room do not count. A returning friend is recorded once present.',async()=>{
 await connect(90,91);await connect(90,92);
 const H=await open(90),B=await join(91,H);await open(92);
 now+=18001;await sync(90,H);await list(90,true);await list(91,true);
 assert.deepEqual(await journal(90,91),empty);assert.deepEqual(await journal(90,92),empty);
 await sync(91,B);await list(90,true);assert.equal((await journal(90,91)).visits,1);
});
test('A rally is visible to room members even without friendship, never to another company, and clears after 3 min',async()=>{
 const H=await open(100),B=await join(101,H),X=await open(102),Y=await join(103,X);
 const rally=[19,now];
 await sync(100,H,{rally});
 assert.deepEqual((await sync(101,B)).peers[0].rally,rally);
 assert(!(await sync(103,Y)).peers[0].rally);
 assert(!JSON.stringify(await list(101)).includes('rally'));
 await sync(100,H);assert(!(await sync(101,B)).peers[0].rally);
 now+=180001;await sync(100,H,{rally});assert(!(await sync(101,B)).peers[0].rally);
});
test('Malformed locations and timestamps are ignored, newest accepted location wins over reordered network samples',async()=>{
 const H=await open(110),B=await join(111,H);
 for(const rally of [[20,now],[-1,now],['1',now],[1.2,now],[1,now+2001],[1,now-180000],[1,now+.2],[1,now,3],null]){
   await sync(110,H,{rally});assert(!(await sync(111,B)).peers[0].rally);
 }
 const old=++seq;await sync(110,H,{rally:[0,now]});
 const late=await sync(110,H,{rally:[4,now],seq:old});assert(late.stale);
 assert.deepEqual((await sync(111,B)).peers[0].rally,[0,now]);
});
test('Closed invitations cannot be accepted from an old device after 30-minute grace',async()=>{
 await connect(120,121);await plan(120,121);const g=await meeting(120,121);
 now=g.at+1800001;assert(!await meeting(121,120));await deny(reply(121,120,g.ref),409);
});
function client(n,participants){
 const timers=new Map(),notices=[],to=[],names=Array.from({length:20},(_,i)=>'место '+i);
 let key=0;
 const destination={},p={},trip={state:participants?{peers:participants,room:'current'}:null,now:()=>now,send(){},remembered:()=>null};
 const el={setAttribute(){},querySelector:()=>destination,addEventListener(){}};
 const window={addEventListener(){}},document={body:{appendChild(){}},createElement:()=>el,addEventListener(){}};
 const code=readFileSync(new URL('../js/village/together.js',import.meta.url),'utf8');
 vm.runInNewContext(code,{window,document,Date,performance,setTimeout:f=>{timers.set(++key,f);return key},clearTimeout:k=>timers.delete(k)});
 const cloud={ready:true,api:(op,q)=>req(n,op,q)};
 const ui=window.KubachiTogether({cloud,p,trip,el,html:String,b:(k,text)=>k+text,icon:()=>'',opened:()=> 'friends',scene:()=> 'cafe',
  close(){},show(){},sheet(){},toast:t=>notices.push(t),go:s=>to.push(s),names});
 const poll=async()=>{ui.refresh();const [timer,fn]=[...timers].find(([,f])=>f.name==='poll');timers.delete(timer);await fn()};
 return {ui,notices,to,p,poll,trip};
}
test('All accepted meetings within five minutes are reminded once, with correct friend and venue',async()=>{
 await connect(130,131);await connect(130,132);await connect(130,133);
 for(const i of [131,132,133]){await plan(130,i,i===131?1:5,now+240000);if(i!==133)await reply(i,130,(await meeting(130,i)).ref)}
 const a=client(130);await a.poll();
 for(let n=1;n<15;n++){now+=1000;a.ui.tick(n*1000)}
 assert.equal(a.notices.filter(t=>t.includes('guest131')&&t.includes('место 1')).length,1);
 assert.equal(a.notices.filter(t=>t.includes('guest132')&&t.includes('место 5')).length,1);
 assert(!a.notices.some(t=>t.includes('guest133')));
});
test('A late join does not claim a scheduled meeting has not started',async()=>{
 await connect(140,141);await plan(140,141);await reply(141,140,(await meeting(140,141)).ref);
 now+=305000;const a=client(140);await a.poll();a.ui.tick(2000);
 assert(!a.notices.some(t=>t.includes('скоро встреча')));
});
test('Map panel prefers most recent mark, gives one toast per mark and expires it',async()=>{
 const a=client(150,[{name:'older',rally:[5,now-4000]},{name:'newest',rally:[13,now-1000]}]);
 a.ui.tick(1000);assert.equal(a.ui.rally().spot,13);
 a.ui.tick(2000);assert.equal(a.notices.length,1);assert(a.notices[0].includes('newest'));
 await a.ui.act('so:rally:17');assert.equal(a.ui.rally().spot,17);assert.equal(a.to[0],'mark17');
 now+=180001;assert(!a.ui.rally());
});
test('Accepting a friendship while already visiting a room records the new pair without a second trip',async()=>{
 const H=await open(160);const B=await join(161,H);
 const a=client(160,[{pid:B.me,ride:''}]);await a.poll();
 assert.equal((await sql`SELECT * FROM kb_shared_log WHERE session=${H.room}`).length,0);
 await connect(160,161);await a.poll();await a.poll();
 assert.equal((await journal(160,161)).visits,1);
});
