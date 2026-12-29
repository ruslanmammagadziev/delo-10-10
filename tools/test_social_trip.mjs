// Offline acceptance tests for the Kubachi friends overhaul.
// No access to .env, Telegram, deployed services or persistent databases.
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import assert from 'node:assert/strict';
import {test,after,before} from 'node:test';

const db=new PGlite();
const sql=async(parts,...args)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
let now=Date.now(),seq=now-120000;
const next=()=>++seq;
const p=(extra={})=>({a:0,car:-1,x:0,z:0,seq:next(),...extra});
const id=n=>String(8401285999+n);
const who=n=>({id:id(n),name:'test'+n});
const api=(n,op,params={},query=sql)=>play(query,who(n),{op,...params});
const tripOpen=(n)=>api(n,'tripOpen',{social:true,pose:p()});
const join=(n,H)=>api(n,'tripJoin',{social:true,pose:p(),invite:H.invite});
const sync=(n,H,q={},pos={})=>api(n,'tripSync',{social:true,room:H.room,seat:H.me,pose:p(pos),...q});
const leave=(n,H,extra={})=>api(n,'tripLeave',{social:true,room:H.room,seat:H.me,seq:next(),...extra});
const reject=async prom=>assert.rejects(prom,err=>err.status>=400&&err.status<500);
const checkNoSecrets=(out,secret=[])=>{
 const text=JSON.stringify(out);
 for(const key of [...secret,'84012859','departures'])assert.equal(text.includes(key),false,'unexpected value '+key);
};
const record=async H=>(await sql`SELECT * FROM kb_trips WHERE room=${H.room}`)[0];
const form=async(start,howmany=3)=>{
 const h=await tripOpen(start),all=[h];
 for(let n=1;n<howmany;n++)all.push(await join(start+n,h));
 return all;
};
const hold=async (fn,regex,meanwhile)=>{
 let hit=false;
 const query=async (parts,...args)=>{
  if(!hit&&regex.test(parts.join(''))){hit=true;await meanwhile()}
  return sql(parts,...args);
 };
 const r=await fn(query);assert(hit,'SQL barrier missed');return r;
};
const clock=Date.now;
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
test('Seat authentication, duplicate admission and simultaneous race for last spot',async ()=>{
 const [H,B,C]=await form(10);
 await reject(api(14,'tripSync',{room:H.room,pose:p()}));
 await reject(sync(11,H));
 for(let i=10100;i<10106;i++)await join(i,H);
 const [f,g]=await Promise.allSettled([join(13,H),join(14,H)]);
 assert.equal([f,g].filter(t=>t.status==='fulfilled').length,1);
 assert.equal(Object.keys((await record(H)).players).length,10);
 assert.equal((await join(11,H)).me,B.me);
 const late=next();await sync(10,H);await leave(10,H,{seq:late});
 const v=await sync(12,C);assert(!v.mine);
 checkNoSecrets(v,[H.invite]);assert.equal(v.peers.length,9);
});
test('Owner leaves, same room, same remaining seats, single host, active shared stage; no old owner access',async()=>{
 const [H,B,C]=await form(20);
 const Q=await sync(20,H,{stage:1,actionSeq:next()},{x:-13,z:17});
 assert.equal(Q.stage,1);await leave(20,H);
 const result=await Promise.all([sync(21,B),sync(22,C)]);
 assert.equal(result.filter(t=>t.mine).length,1);
 for(const r of result){assert.equal(r.room,H.room);assert.equal(r.peers.length,1);assert.equal(r.stage,1);checkNoSecrets(r)}
 assert.equal(result[0].me,B.me);assert.equal(result[1].me,C.me);
 assert.equal((await record(H)).players[id(20)],undefined);
 await reject(sync(20,H));
 await reject(api(20,'yard',{room:H.room}));
});
test('Driver greeting and leave, rider set down at last position; stale leave cannot erase new leader',async()=>{
 const [H,B,C]=await form(30);
 const v=await sync(30,H,{},{car:0});
 const riding=await sync(31,B,{},{ride:H.me,rideVehicle:v.vehicle});
 assert.equal(riding.ride,H.me);
 await sync(30,H,{},{car:0,x:98.4,z:-70.3,velocity:[7,0]});
 const out={seq:next()};
 await leave(30,H,out);await leave(30,H,out);
 const q=await sync(32,C);
 const b=q.peers.find(t=>t.pid===B.me);
 assert.equal(b.ride,'');assert.equal(b.x,98.4);assert.equal(b.z,-70.3);assert.equal(b.rideVehicle,undefined);
 assert.equal((await record(H)).players[id(31)].pid,B.me);
});
test('Successor receives own yard and no in-flight write from the previous yard',async()=>{
 const [H,B]=await form(40,2);
 const body={room:H.room,cmd:'build',arg:{key:'porch',blue:true},rev:0};
 const out=await hold(query=>api(41,'yard',body,query),/WITH allowed AS/i,()=>leave(40,H));
 assert.ok(out.conflict||out.error);
 const y=await api(41,'yard',{room:H.room});
 assert.equal(y.cash,760);assert.equal(y.rev,0);assert.equal(y.host,'test41');
});
test('Member-led mission survives original owner exit and redeeming next objective',async()=>{
 const [H,B,C]=await form(50);
 const deal=async (k,who,op,prev,action,pos={})=>(await sync(k,who,{actionSeq:next(),deal:{op,key:op==='offer'?'signal':undefined,action,phase:prev?.phase,id:prev?.id,rev:prev?.rev??0}},pos)).deal;
 let d=await deal(51,B,'offer');
 d=await deal(52,C,'join',d);d=await deal(51,B,'start',d);
 assert.equal(d.status,'live');const id=d.id;
 await leave(50,H);
 const ret=await deal(51,B,'do',d,'start',{x:101.25,z:92.3});
 assert.equal(ret.id,id);assert.equal(ret.phase,1);
 const q=await sync(52,C);
 assert.equal(q.deal.phase,1);assert.equal(q.deal.lead,B.me);assert.equal(q.me,C.me);
});
test('Oldest active room is renewed instead of expiring at 2h during play',async ()=>{
 const [H,B]=await form(60,2);
 await sql`UPDATE kb_trips SET started=now()-interval '119 minutes',expires=now()+interval '1 minute' WHERE room=${H.room}`;
 await sync(61,B);await sync(60,H);
 const [r]=await sql`SELECT expires>now()+interval '2 minutes' AS ok FROM kb_trips WHERE room=${H.room}`;
 assert(r.ok,'Old two-hour deadline still binds');
});
test('Reconnect grace reserves place, stale seat eventually reusable without stealing slot',async ()=>{
 const [H,B,C,D]=await form(70,4);
 const extra=[];for(let j=0;j<6;j++)extra.push(await join(10500+j,H));
 for(let i=0;i<17;i++){
   now+=15000;await sync(70,H);await sync(71,B);await sync(72,C);
   for(const [j,s] of extra.entries())await sync(10500+j,s);
   if(i===3)await reject(join(74,H));
 }
 const E=await join(74,H);
 assert.equal(E.peers.length,9);await reject(sync(73,D));
 assert.equal(Object.keys((await record(H)).players).length,10);
});
const social=(n,action='list',q={},query=sql)=>api(n,'social',{scene:'village',action,...q},query);
const list=(n,scene='village')=>social(n,'list',{scene});
const peer=(state,actor)=>state.people.find(p=>p.code===actor.code);
const noChange=async act=>{try{return await act()}catch(e){if(e.status>=400&&e.status<500)return;throw e}};
const setPolicy=(n,policy)=>social(n,'policy',{policy});
const enter=(n,actor,ref,query=sql)=>api(n,'tripJoin',{social:true,friend:actor.code,ref,pose:p()},query);
async function connect(n,m){
 await api(n,'load');await api(m,'load');
 const a=await list(n),b=await list(m);
 assert.ok(a.code&&b.code&&a.pass&&b.pass);assert.notEqual(a.code,b.code);assert.notEqual(a.pass,a.code);
 await social(m,'request',{pass:a.pass});
 await social(n,'accept',{code:b.code});
 return [a,b];
}
test('Returning passenger after 65 seconds, same vehicle moving, still seated, no link',async()=>{
 const [H,B]=await form(80,2);
 const v=await sync(80,H,{},{car:11,driveStart:100});
 const q={ride:H.me,rideVehicle:v.vehicle};
 const r=await sync(81,B,{},q);assert.equal(r.ride,H.me);
 for(let i=0;i<13;i++){now+=5000;await sync(80,H,{},{x:35*(i+1),car:11,driveStart:100,velocity:[7,0]})}
 const {resume}=await list(81);
 assert.equal(resume.room,H.room);assert.equal(resume.seat,B.me);checkNoSecrets(resume,[H.invite]);
 const after=await sync(81,B,{},q);
 assert.equal(after.ride,H.me);assert.equal(after.rideVehicle,v.vehicle);assert.equal(after.me,B.me);
});
test('Passenger cannot re-enter a replacement car even if it has the same model',async()=>{
 const [H,B]=await form(90,2);
 const v=await sync(90,H,{},{car:11,driveStart:100});
 const q={ride:H.me,rideVehicle:v.vehicle};
 const r=await sync(91,B,{},q);assert.equal(r.ride,H.me);
 const v2=await sync(90,H,{},{car:11,driveStart:101});
 assert.notEqual(v.vehicle,v2.vehicle);
 assert(!(await sync(91,B,{},q)).ride);
});
test('Consent: repeated request, no self approval, no presence until accepted and no implicit friendship from bonds',async()=>{
 await api(100,'load');await api(101,'load');await api(102,'load');
 const a=await list(100,'cafe'),b=await list(101),c=await list(102);
 assert.equal(a.policy,'ask');
 await setPolicy(100,'open');
 await noChange(()=>social(101,'request',{code:a.code}));
 assert.ok(!peer(await list(100),b));
 await social(101,'request',{pass:a.pass});
 await noChange(()=>social(101,'request',{pass:a.pass}));
 await noChange(()=>social(101,'accept',{code:a.code}));
 assert.equal(peer(await list(100),b).relation,'incoming');
 const incoming=await list(101);assert.equal(incoming.people.filter(u=>u.code===a.code).length,1);
 assert.equal(peer(incoming,a).relation,'sent');assert(!peer(incoming,a).online);
 checkNoSecrets(incoming,[a.pass,c.code]);
 const H=await tripOpen(100);
 await reject(enter(101,a));
 await social(100,'accept',{code:b.code});await list(100,'cafe');
 const ready=await list(101);assert.equal(peer(ready,a).relation,'friend');assert(peer(ready,a).online);checkNoSecrets(ready,[a.pass,H.invite]);
 const C=await join(102,H);assert.equal(peer(await list(102),a).relation,'known');
 assert(!peer(await list(102),a).online);await leave(102,C);await reject(enter(102,a));
 await social(102,'request',{code:a.code});
 assert.equal(peer(await list(100),c).relation,'incoming');
 await social(100,'decline',{code:c.code});assert(!peer(await list(102),a)?.online);
 assert.equal((await sql`SELECT * FROM kb_bonds WHERE a=${id(100)} AND b=${id(102)}`).length,1);
 await reject(enter(102,a));
});
test('One-tap open join, repeated taps and cross-device resume; explicit leave clears resume',async()=>{
 const [a,b]=await connect(110,111);
 await setPolicy(110,'open');const H=await tripOpen(110);
 const ready=await list(111);assert.equal(peer(ready,a).access,'open');
 const B=await enter(111,a);assert.equal(B.room,H.room);assert(!B.mine);
 checkNoSecrets(B,[H.invite,a.pass]);assert.equal(B.peers.length,1);
 const twice=await noChange(()=>enter(111,a));if(twice)assert.equal(twice.me,B.me);
 const restart=await list(111);assert.equal(restart.resume.room,H.room);assert.equal(restart.resume.seat,B.me);
 assert.equal(Object.keys((await record(H)).players).length,2);
 await leave(111,B);assert(!(await list(111)).resume);
 const newSeat=await enter(111,a);assert.notEqual(newSeat.me,B.me);await reject(sync(111,B));
});
test('Ask, approve from solo screen and admit only the designated recipient',async()=>{
 const [a,b]=await connect(120,121);
 const [,c]=await connect(120,122);
 await setPolicy(120,'ask');await social(121,'ask',{code:a.code});
 const ask=(await list(120)).calls.find(x=>x.kind==='ask'&&!x.out&&x.code===b.code);
 assert.ok(ask?.ref);
 const H=await tripOpen(120);
 await reject(enter(121,a));
 await social(120,'invite',{code:b.code,ref:ask.ref});
 const gift=(await list(121)).calls.find(x=>x.kind==='invite'&&x.code===a.code&&!x.out);
 assert.ok(gift?.ref);
 checkNoSecrets(await list(122),[a.pass,b.pass,b.code,gift.ref,H.invite]);
 await reject(enter(122,a,gift.ref));
 await noChange(()=>social(122,'dismiss',{ref:gift.ref}));
 const B=await enter(121,a,gift.ref);assert.equal(B.room,H.room);
 await leave(121,B);await reject(enter(121,a,gift.ref));
 assert(!(await list(121)).calls.find(x=>x.ref===gift.ref));
});
test('Auto request with no open room, one company and no ordinary link',async()=>{
 const [a,b]=await connect(130,131);await setPolicy(130,'open');
 await social(131,'auto',{code:a.code});
 const req=(await list(130)).calls.find(t=>!t.out&&t.code===b.code&&t.kind==='auto');assert(req);
 const H=await tripOpen(130);
 await social(130,'invite',{code:b.code,ref:req.ref});
 const call=(await list(131)).calls.find(t=>!t.out&&t.code===a.code&&t.kind==='invite');assert(call);
 const B=await enter(131,a,call.ref);
 assert.equal(B.room,H.room);assert.equal((await list(130)).resume.room,H.room);
});
test('Hidden and solo cannot leak scene or be joined through previous invitation, removal revokes access',async()=>{
 const [a,b]=await connect(140,141);
 const H=await tripOpen(140);
 await setPolicy(140,'open');await social(140,'invite',{code:b.code});
 const gift=(await list(141)).calls.find(c=>c.kind==='invite');assert(gift);
 await setPolicy(140,'hidden');await list(140,'ride');
 const contact=peer(await list(141),a);
 assert(!contact.online&&!contact.count&&contact.scene!=='ride');checkNoSecrets(contact,[H.invite,H.room]);
 await reject(enter(141,a));await reject(enter(141,a,gift.ref));
 await setPolicy(140,'solo');await reject(enter(141,a));
 await setPolicy(140,'open');await social(140,'remove',{code:b.code});
 assert.notEqual(peer(await list(141),a)?.relation,'friend');assert.notEqual(peer(await list(140),b)?.relation,'friend');
 await reject(enter(141,a));await reject(enter(141,a,gift.ref));
});
test('Company migration while personal yard revision differs and guest rapid disconnect',async()=>{
 const [H,B,C,D]=await form(150,4);
 const res=await api(150,'yard',{room:H.room,cmd:'build',arg:{key:'porch',blue:true},rev:0});
 assert.equal(res.cash,670);
 const delay=next();await leave(151,B);await leave(150,H);
 const survivors=await Promise.all([sync(152,C),sync(153,D)]);
 assert.equal(survivors.filter(r=>r.mine).length,1);
 const host=survivors.find(r=>r.mine);assert.equal(host.yardRev,0);
 const y=await api(152,'yard',{room:H.room});assert.equal(y.cash,760);
 const [saved]=await sql`SELECT doc FROM kb_yards WHERE owner=${id(150)}`;assert.equal(saved.doc.cash,670);
 await reject(api(151,'tripJoin',{social:true,invite:H.invite,pose:p({seq:delay})}));
});
test('One company can play a game, invite, cancel, then invite to a mission without reopening',async()=>{
 const [H,B,C]=await form(160,3);
 const first=await sync(161,B,{duel:{action:'open',mode:'Mayak'},actionSeq:next()});
 const prev=first.duel.id;
 const lobby=await sync(160,H);assert.equal(lobby.duel.id,prev);assert.equal(lobby.duel.phase,'invite');
 const unrelated=await sync(162,C);assert(!unrelated.duel.members.includes(C.me));
 const quit=await sync(161,B,{duel:{action:'quit',id:prev},actionSeq:next()});
 assert.equal(quit.duel.phase,'done');
 const q=await sync(162,C,{deal:{op:'offer',key:'signal',rev:0},actionSeq:next()});
 assert.equal(q.deal.status,'invite');assert.equal(q.deal.lead,C.me);
 assert.equal((await sync(160,H)).deal.id,q.deal.id);
 const nextroom=await sync(161,B,{deal:{op:'join',id:q.deal.id,phase:q.deal.phase,rev:q.deal.rev},actionSeq:next()});
 assert(nextroom.deal.members.includes(B.me));assert.equal(nextroom.room,H.room);
});
test('Two approved friends trying the same tenth seat, no third-party exposure',async()=>{
 const [a,b]=await connect(170,173);await connect(170,174);await setPolicy(170,'open');
 const [H,B,C]=await form(170,3);
 for(let j=10600;j<10606;j++)await join(j,H);
 const outcomes=await Promise.allSettled([enter(173,a),enter(174,a)]);
 const joined=outcomes.filter(t=>t.status==='fulfilled');assert.equal(joined.length,1);
 const blocked=outcomes[0].status==='rejected'?173:174;
 assert.equal(Object.keys((await record(H)).players).length,10);assert.equal(joined[0].value.peers.length,9);
 assert(!(await list(blocked)).resume);checkNoSecrets(await list(blocked),[H.invite]);
 await leave(171,B);
 const rejoined=await enter(blocked,a);
 assert.equal(rejoined.room,H.room);assert.equal(rejoined.peers.length,9);
});
test('Concurrent owner and guest exits do not strand the remaining two',async()=>{
 const [H,B,C,D]=await form(180,4);
 await Promise.all([leave(180,H),leave(181,B)]);
 const live=await Promise.all([sync(182,C),sync(183,D)]);
 assert.equal(live.filter(r=>r.mine).length,1);
 for(const t of live)assert.equal(t.peers.length,1);
 const rec=await record(H);assert.equal(Object.keys(rec.players).length,2);assert(rec.players[rec.owner]);
});
test('Approval revoked during connect must be checked at seat allocation',async()=>{
 const [a,b]=await connect(190,191);
 await setPolicy(190,'open');const H=await tripOpen(190);
 let revoked=false;
 const query=async (parts,...args)=>{
   if(!revoked&&/UPDATE\s+kb_trips\s+(?:t\s+)?SET\s+(?:.*?\s+)?players\s*=/is.test(parts.join(''))){
      revoked=true;await social(190,'remove',{code:b.code});
   }
   return sql(parts,...args);
 };
 await noChange(()=>enter(191,a,undefined,query));
 assert(revoked,'admission barrier missed');
 const rec=await record(H);assert(!rec.players[id(191)],'stale access admitted a removed friend');
});
test('Single active company, no orphan after simultaneous attempts to enter two different rooms',async()=>{
 const [a]=await connect(200,202);const [b]=await connect(201,202);
 const A=await tripOpen(200),B=await tripOpen(201);
 await setPolicy(200,'open');await setPolicy(201,'open');
 await Promise.allSettled([enter(202,a),enter(202,b)]);
 const active=await sql`SELECT room FROM kb_trips WHERE players ? ${id(202)} AND expires>now()`;
 assert.equal(active.length,1);
 assert.equal((await list(202)).resume.room,active[0].room);
});
test('Offline owner, one successor after grace, and old host identifiers do not rejoin',async()=>{
 const [H,B,C]=await form(210,3);
 for(let i=0;i<17;i++){now+=15000;await sync(211,B);await sync(212,C);if(i%2)await list(211)}
 const live=await Promise.all([sync(211,B),sync(212,C)]);
 assert.equal(live.filter(r=>r.mine).length,1);
 const rec=await record(H);
 assert(!rec.players[id(210)]);assert(rec.players[rec.owner]);
 await reject(sync(210,H));
});
test('Legacy contacts upgrade before ever opening new client, no raw uid, no presence',async()=>{
 await api(220,'load');await api(221,'load');
 const H=await api(220,'tripOpen',{pose:p()});
 await api(221,'tripJoin',{pose:p(),invite:H.invite});
 const old=await social(220,'list',{initial:true});
 assert.equal(old.people[0].relation,'known');assert.equal(old.people[0].name,'test221');
 assert(!old.people[0].online);checkNoSecrets(old,[H.room,H.invite]);
 const b=await list(221);assert.equal(old.people[0].code,b.code);
});
test('Invited race cancelled on organiser exit, successor can offer a new game',async()=>{
 const [H,B,C]=await form(230);
 const r=await sync(230,H,{duel:{action:'open',mode:'Mayak'},actionSeq:next()});
 assert.equal(r.duel.phase,'invite');
 await leave(230,H);const post=await sync(231,B);assert.equal(post.duel.phase,'done');
 const s=await sync(232,C,{deal:{op:'offer',key:'signal',rev:0},actionSeq:next()});
 assert.equal(s.deal.status,'invite');
});
test('User who changes to hidden cannot still be joined through an old company invitation link',async()=>{
 const [H,B]=await form(240,2);
 await setPolicy(240,'hidden');
 await reject(join(242,H));await reject(api(243,'tripJoin',{invite:H.invite,pose:p()}));
 assert.equal((await sync(241,B)).room,H.room);
});
test('New host and remaining companion can immediately propose another game after previous mission offer host exits',async()=>{
 const [H,B,C]=await form(250);
 const old=await sync(250,H,{actionSeq:next(),deal:{op:'offer',key:'signal',rev:0}});
 assert.equal(old.deal.status,'invite');
 await leave(250,H);
 const [b,c]=await Promise.all([sync(251,B),sync(252,C)]);
 assert.ok(b.deal?.status!=='invite'||b.deal.lead===B.me||b.deal.lead===C.me,'departed organiser still owns a live invitation');
});
test('After a paid race starts a host cannot erase active sessions or change their stakes',async()=>{
 const [H,B]=await form(260,2);
 await sql`UPDATE kb_trips SET players=jsonb_set(players,ARRAY[owner,'duel'],'{"phase":"live","stake":100,"rev":8}'::jsonb) WHERE room=${H.room}`;
 const r=await leave(260,H);
 assert(r.protected);assert.equal((await record(H)).owner,id(260));
 assert.equal((await record(H)).players[id(260)].duel.stake,100);
});
test('Passenger grace actually holds only Roadster seat and expires cleanly after two minutes',async()=>{
 const [H,B,C]=await form(270);
 const v=await sync(270,H,{},{car:11,driveStart:101});
 const board={ride:H.me,rideVehicle:v.vehicle};
 const r=await sync(271,B,{},board);assert.equal(r.ride,H.me);
 for(let i=0;i<13;i++){
  now+=10000;await sync(270,H,{},{car:11,driveStart:101});
  if(i<11)assert.equal((await sync(272,C,{},board)).rideError,'full');
 }
 assert.equal((await sync(272,C,{},board)).ride,H.me);
 assert(!(await sync(271,B,{},board)).ride);
});
test('Two taps after a lost invitation acknowledgement never duplicate the room',async()=>{
 const [A,B]=await connect(280,281);const H=await tripOpen(280);
 const again=await tripOpen(280);assert.equal(H.room,again.room);assert.equal(H.me,again.me);
 await social(280,'invite',{code:B.code});const invite=(await list(281)).calls[0];
 const first=await enter(281,A,invite.ref);
 const second=await enter(281,A,invite.ref);
 assert.equal(first.me,second.me);assert.equal(second.room,first.room);
 assert.equal((await sync(280,H)).peers.length,1);
});
test('Third-party visitors must respect a closed owner when seeking a friend who is a guest',async()=>{
 const [b,c]=await connect(291,292);
 const [H,B]=await form(290,2);
 await setPolicy(291,'open');await setPolicy(290,'solo');
 await reject(enter(292,b));
});
test('A previous legacy room must not prevent a guest from taking over a modern group',async()=>{
 const old=await api(301,'tripOpen',{pose:p()});
 const H=await tripOpen(300);const B=await noChange(()=>join(301,H));
 if(!B){assert.equal((await record(old)).owner,id(301));return}
 const C=await join(302,H);now+=1000;await sync(301,B);
 await leave(300,H);
 const b=await sync(301,B),c=await sync(302,C);
 assert(b.mine||c.mine);
});
test('Disconnected driver passenger uses latest pulse position on explicit exit',async()=>{
 const [H,B,C]=await form(310);
 const v=await sync(310,H,{},{car:0});
 const rider=await sync(311,B,{},{ride:H.me,rideVehicle:v.vehicle});assert(rider.ride);
 await api(310,'tripPulse',{room:H.room,seat:H.me,pose:p({x:10,z:3,car:0,velocity:[11,0],vehicle:v.vehicle})});
 const before=(await sync(312,C)).peers.find(v=>v.pid===H.me);assert.equal(before.x,10);
 await leave(310,H);const bystander=await sync(312,C);
 const exit=bystander.peers.find(v=>v.pid===B.me);
 assert.equal(exit.x,10);assert.equal(exit.z,3);
});
test('Guest proposal cannot block everyone if guest leaves the group',async()=>{
 const [H,B,C]=await form(320);
 const old=await sync(321,B,{actionSeq:next(),team:{op:'offer',value:'story',rev:0}});
 assert.equal(old.team.status,'invite');await leave(321,B);
 const h=await sync(320,H);assert.notEqual(h.team?.status,'invite');
 const s=await sync(322,C,{actionSeq:next(),deal:{op:'offer',key:'signal',rev:0}});assert.equal(s.deal.status,'invite');
});
test('A saved social profile link lets a non-friend request one visit without silent access',async()=>{
 const [A,B]=await Promise.all([list(330),list(331)]);
 await social(331,'ask',{pass:A.pass});
 const ask=(await list(330)).calls[0];assert(!ask.out&&ask.code===B.code);
 const H=await tripOpen(330);
 await reject(enter(331,A));
 await social(330,'invite',{code:B.code,ref:ask.ref});
 const call=(await list(331)).calls[0];
 const visitor=await enter(331,A,call.ref);
 assert.equal(visitor.room,H.room);assert.equal(peer(await list(330),B).relation,'known');
 await leave(331,visitor);await reject(enter(331,A,call.ref));await reject(enter(331,A));
});
test('Duplicate open and visit do not move a ride accidentally while server returns the same seat',async()=>{
 const [H,B,C]=await form(340);
 const v=await sync(340,H,{},{car:0});
 const rider=await sync(341,B,{},{ride:H.me,rideVehicle:v.vehicle});assert(rider.ride);
 const duplicate=await join(341,H);
 assert.equal(duplicate.me,B.me);assert.equal(duplicate.ride,H.me);
});
test('An invite replying to a crossed auto request consumes both opposite requests',async()=>{
 const [a,b]=await connect(350,351);
 await Promise.all([setPolicy(350,'open'),setPolicy(351,'open')]);
 await Promise.all([social(350,'auto',{code:b.code}),social(351,'auto',{code:a.code})]);
 const inbox=await Promise.all([list(350),list(351)]);
 const auto=inbox.map(state=>state.calls.find(t=>t.kind==='auto'&&!t.out));
 // The companion VM test exercises the actual client election and the join.
 const host=a.code<b.code?350:351,guest=host===350?351:350;
 const room=await tripOpen(host);
 const yes=await social(host,'invite',{code:auto[host-350].code,ref:auto[host-350].ref});
 assert.equal((await list(guest)).calls.filter(c=>c.kind==='auto').length,0);
 const arrival=await enter(guest,host===350?a:b,yes.ref);
 assert.equal(arrival.room,room.room);
 assert.equal((await list(host)).calls.length,0);assert.equal((await list(guest)).calls.length,0);
});
