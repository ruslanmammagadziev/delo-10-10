// Local PostgreSQL only. Run with node --test tools/test_live_server.mjs.
import {PGlite} from '@electric-sql/pglite';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {schema,play} from '../server/kubachi.mjs';
import {exitLive} from '../server/live.mjs';

const db=new PGlite(),clock=Date.now;
let now=clock(),seq=now-1000000,statements=0;
const next=()=>++seq;
const sql=async(parts,...args)=>{
  statements++;
  return (await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
};
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
const uid=i=>String(7852210000+i);
const call=(i,op,data={},query=sql)=>play(query,{id:uid(i),name:'PrivateAccount'+i},{op,...data});
const pose={x:2,z:-1,a:0,car:-1};
const live=(i,action,extra={},query=sql)=>call(i,'live',{action,...extra},query);
const enter=(i,body={})=>live(i,'enter',{pose,consent:true,seq:next(),...body});
const send=(i,h,extra={},n=next())=>live(i,'sync',{seat:h.seat,seq:n,pose:{...pose,...extra}});
const leave=(i,h,n=next())=>live(i,'leave',{seat:h.seat,seq:n});
const act=(i,h,action,target)=>live(i,action,{seat:h.seat,peer:target.seat||target});
const social=(i,action='list',data)=>call(i,'social',{action,...data});
const openTrip=(i,social=true)=>call(i,'tripOpen',{social,pose:{...pose,seq:next()}});
const joinTrip=(i,h,social=true)=>call(i,'tripJoin',{social,invite:h.invite,pose:{...pose,seq:next()}});
const moveInTrip=(i,h,op='tripSync')=>call(i,op,{room:h.room,seat:h.me,pose:{...pose,seq:next()}});
const roomState=async h=>(await sql`SELECT owner,players FROM kb_trips WHERE room=${h.room}`)[0];
const reject=(p,msg)=>assert.rejects(p,{message:msg});
const peer=(s,h)=>s.peers.find(v=>v.pid===h.seat);
const privateFields=(data,...forbidden)=>{
  assert(Number.isInteger(data.slot)&&data.slot>=0&&data.slot<12);
  const text=JSON.stringify({...data,slot:undefined});
  for(const secret of ['7852210','PrivateAccount','personalName','secretSound','"room"','"invite"','"uid"','"slot"','"pass"','"bubble"','"radioKey"','"links"',...forbidden])
    assert(!text.includes(secret),'leaked field '+secret);
};
test('Opt-in, bounded world pose, neutral identity, DDL-free single-query heartbeat and no private data',async()=>{
  await reject(enter(1,{consent:false}),'consent');await reject(live(1,'enter',{pose,seq:next()}),'consent');
  await reject(enter(1,{seq:1.5}),'invalid');await reject(enter(1,{pose:{...pose,x:Infinity}}),'invalid');
  const A=await enter(1);assert.equal(A.count,1);assert.equal(A.seat.length,24);
  const B=await enter(2);assert.equal(B.count,2);assert.equal(peer(B,A).name,A.name);
  const secret=await social(1);
  const before=statements;
  const updated=await send(1,A,{x:1.123,z:9.999,car:4,paint:2,hero:3,look:5,run:true,speed:-8,lift:2.1,
    heroName:'personalName',radioKey:'secretSound',bubble:{text:'private'},links:[1],uid:'no',room:'room'});
  assert.equal(statements-before,1);assert.equal(updated.seat,A.seat);
  const r=await send(2,B),v=peer(r,A);assert.equal(v.x,1.12);assert.equal(v.z,10);assert.equal(v.car,4);
  assert.equal(v.speed,-8);assert.equal(v.lift,2.1);assert.equal(v.look,5);
  privateFields(r,secret.pass,secret.code);
  await reject(send(1,A,{inside:22}),'invalid');await reject(send(1,A,{inside:21}),'invalid');
  await send(1,A,{inside:8,ix:-15.86,iz:6.24,sitting:true,dish:4});
  const diner=peer(await send(2,B,{inside:8}),A);
  assert.equal(diner.inside,8);assert.equal(diner.ix,-15.86);assert.equal(diner.iz,6.24);
  assert(diner.sitting&&!diner.lower&&diner.dish===4);
  await send(1,A,{inside:8,lower:true,ix:12.18,iz:7.63,dish:5});
  const spa=peer(await send(2,B,{inside:8,lower:true}),A);
  assert(spa.lower&&!spa.sitting&&!spa.dish&&spa.ix===12.18&&spa.iz===7.63);
  await send(1,A,{inside:10,sitting:true,ix:.3,iz:2.71,car:3,run:true,speed:4});
  const cafe=peer(await send(2,B),A);assert(cafe.sitting);assert.equal(cafe.ix,.3);assert.equal(cafe.iz,2.71);
  assert.equal(cafe.car,-1);assert(!cafe.run);assert.equal(cafe.speed,0);
  await send(1,A,{car:22,hero:91,paint:-1,speed:999,lift:NaN,action:'injected'});
  const filtered=peer(await send(2,B),A);
  assert.equal(filtered.car,-1);assert.equal(filtered.hero,0);assert.equal(filtered.speed,14);assert.equal(filtered.action,'');
  await reject(send(2,A),'closed');
});
test('All supported gestures, dance, and no arbitrary messages or future timestamps',async()=>{
  now+=70000;const A=await enter(10),B=await enter(11);
  for(const gesture of ['wave','ride','race','tea','photo','tower','fire','show','horn']){
    await send(10,A,{gesture,gestureAt:now,action:'dance'});
    const p=peer(await send(11,B),A);assert.equal(p.gesture,gesture);assert.equal(p.action,'dance');
  }
  for(const bad of [{gesture:'custom',gestureAt:now},{gesture:'tea',gestureAt:now+7000},{gesture:'race',gestureAt:now-11000}]){
    await send(10,A,bad);assert.equal(peer(await send(11,B),A).gesture,'');
  }
  await send(10,A,{gesture:'photo',gestureAt:now});now+=8100;
  assert.equal(peer(await send(11,B),A).gesture,'');
});
test('Crossed and duplicate pose packets cannot erase updated positions or reopen a closed seat',async()=>{
  now+=70000;const A=await enter(20),B=await enter(21);
  const old=next(),n=next();await send(20,A,{x:47},n);
  assert((await send(20,A,{x:40},old)).stale);assert((await send(20,A,{x:43},n)).stale);
  await leave(20,A,old);assert.equal(peer(await send(21,B),A).x,47);
  const bye=next();await leave(20,A,bye);await leave(20,A,bye);
  assert.equal((await send(21,B)).count,1);await reject(send(20,A),'closed');
  await reject(enter(20,{seq:old}),'closed');
  const back=await enter(20);assert.notEqual(A.seat,back.seat);
  await leave(20,A);assert.equal((await send(20,back)).count,2);
  const retried=await enter(20,{seq:back.seq+2});
  assert.equal(retried.seat,back.seat);
});
test('A stale peer disappears, resumes during grace and is evicted at timeout',async()=>{
  now+=70000;const A=await enter(30),B=await enter(31);
  now+=12001;assert.equal((await send(30,A)).count,1);
  now+=25000;await send(30,A);assert.equal((await send(31,B)).seat,B.seat);
  assert.equal((await send(30,A)).count,2);
  now+=60001;await reject(send(31,B),'closed');const C=await enter(31);assert.notEqual(C.seat,B.seat);
});
test('No access in solo/hidden or during a private trip; public seats are not invitations or voice grants',async()=>{
  now+=70000;const A=await enter(40),B=await enter(41);
  await social(40,'policy',{policy:'hidden'});
  await assert.rejects(send(40,A),e=>['private','closed'].includes(e.message));
  assert.equal((await send(41,B)).count,1);
  await reject(enter(40),'private');await social(40,'policy',{policy:'solo'});await reject(enter(40),'private');
  await social(40,'policy',{policy:'ask'});
  const newA=await enter(40);
  const fake={room:A.seat,seat:newA.seat,peer:B.seat,key:'M'.repeat(24),other:'P'.repeat(24)};
  assert(!(await call(40,'tripVoice',fake)).allowed);await reject(call(40,'tripJoin',{invite:B.seat,pose}),'closed');
  assert.equal((await send(40,newA)).count,2);
  const r=await call(40,'tripOpen',{social:true,pose:{...pose,seq:next()}});
  await reject(enter(40),'already');assert.equal((await send(41,B)).count,1);
  await reject(send(40,newA),'closed');
  await call(40,'tripLeave',{room:r.room,seat:r.me,seq:next()});
  const back=await enter(40);await exitLive(sql,uid(40),r.room);await exitLive(sql,uid(40));
  assert.equal((await send(40,back)).seat,back.seat);
});
test('A public introduction is anonymous until mutual acceptance, then exposes only the friend code in public packets',async()=>{
  now+=70000;const A=await enter(50),B=await enter(51),C=await enter(52);
  const a=await social(50),b=await social(51);
  const sent=await act(50,A,'request',B);assert.equal(peer(sent,B).relation,'sent');
  const got=await send(51,B);assert.equal(peer(got,A).relation,'incoming');privateFields(got,a.code,a.pass);
  assert.equal((await social(51)).people.length,0);assert.equal((await social(50)).people.length,0);
  await reject(act(50,A,'accept',B),'expired');await reject(act(52,C,'accept',A),'expired');
  const yes=await act(51,B,'accept',A);assert.equal(peer(yes,A).relation,'friend');
  assert.equal(peer(yes,A).friendCode,a.code);assert.equal(peer(await send(50,A),B).friendCode,b.code);
  privateFields(yes,a.pass,b.pass);privateFields(await send(52,C),a.code,b.code);
  assert.equal((await social(50)).people[0].name,'PrivateAccount51');
  assert.equal((await social(51)).people[0].relation,'friend');
  await social(50,'remove',{code:b.code});
  privateFields(await send(50,A),b.code);privateFields(await send(51,B),a.code);
});
test('A private trip or policy change winning the race with an enter does not leave a dormant public seat',async()=>{
  now+=70000;const observer=await enter(42);
  for(const [i,op] of [[43,'trip'],[44,'policy']]){
    let joined,triggered=false;
    const delayed=async(parts,...args)=>{
      if(!triggered&&parts[0].includes('WITH free AS')){
        triggered=true;
        if(op==='trip')joined=await call(i,'tripOpen',{social:true,pose:{...pose,seq:next()}});
        else await social(i,'policy',{policy:'hidden'});
      }
      return sql(parts,...args);
    };
    await reject(live(i,'enter',{consent:true,seq:next(),pose},delayed),op==='trip'?'already':'private');
    assert(triggered);assert.equal((await send(42,observer)).count,1);
    if(joined)await call(i,'tripLeave',{room:joined.room,seat:joined.me,seq:next()});
    else await social(i,'policy',{policy:'ask'});
    assert.equal((await send(42,observer)).count,1);
    const back=await enter(i);assert(peer(back,observer));await leave(i,back);
  }
});
test('At grace expiry a disconnected owner can enter the village, leaving their live company intact',async()=>{
  now+=150000;
  const H=await openTrip(200),B=await joinTrip(201,H);
  now+=119999;await moveInTrip(201,B);await reject(enter(200),'already');
  now+=1;assert(!(await social(200)).resume);
  const v=await enter(200);assert(v.seat);
  const r=await moveInTrip(201,B);assert.equal(r.room,H.room);assert(r.mine);assert.equal(r.peers.length,0);
  await assert.rejects(moveInTrip(200,H));assert.equal((await send(200,v)).seat,v.seat);
  const lone=await openTrip(202);now+=120001;assert((await enter(202)).seat);
  assert(!await roomState(lone));
});
test('Recent private pulses and committed races preclude reclamation of inactive positions',async()=>{
  now+=150000;
  const H=await openTrip(203),B=await joinTrip(204,H);
  now+=110000;await moveInTrip(204,B,'tripPulse');
  now+=12000;await reject(enter(204),'already');
  assert.equal((await roomState(H)).players[uid(204)].pid,B.me);
  await sql`UPDATE kb_trips SET players=jsonb_set(players,ARRAY[owner,'duel'],'{"phase":"live","stake":100,"rev":8}'::jsonb) WHERE room=${H.room}`;
  now+=120001;await reject(enter(203),'already');await reject(enter(204),'already');
  const r=await roomState(H);assert.equal(r.players[uid(203)].duel.stake,100);assert.equal(r.players[uid(204)].pid,B.me);
});
test('A legacy group admits a stale guest into public play without closing the host or abandoning an active room',async()=>{
  now+=150000;
  const H=await openTrip(205,false),B=await joinTrip(206,H,false);
  now+=115000;await moveInTrip(205,H);now+=8000;
  assert((await enter(206)).seat);await assert.rejects(moveInTrip(206,B));
  assert.equal((await moveInTrip(205,H)).room,H.room);
  now+=120001;assert((await enter(205)).seat);assert(!await roomState(H));
  const X=await openTrip(207,false),Y=await joinTrip(208,X,false);
  now+=110000;await moveInTrip(208,Y);now+=12000;
  await reject(enter(207),'already');assert.equal((await moveInTrip(208,Y)).room,X.room);
});
test('A reconnect arriving during cleanup wins over release of the last stale private seat',async()=>{
  now+=150000;const H=await openTrip(209);now+=120001;
  let raced=false;
  const delayed=async(parts,...args)=>{
    if(!raced&&parts[0].includes('DELETE FROM kb_trips')){
      raced=true;await moveInTrip(209,H,'tripPulse');
    }
    return sql(parts,...args);
  };
  await reject(live(209,'enter',{consent:true,seq:next(),pose},delayed),'already');
  assert(raced);assert.equal((await moveInTrip(209,H)).room,H.room);
});
test('Slot unique conflicts are retried against a fresh snapshot without evicting another visitor',async()=>{
  now+=70000;const A=await enter(45);let attempts=0;
  const conflict=async(parts,...args)=>{
    if(parts[0].includes('WITH free AS')&&++attempts<=2)
      throw Object.assign(new Error('contended slot'),{code:'23505',constraint:'kb_live_slot_key'});
    return sql(parts,...args);
  };
  const B=await live(46,'enter',{consent:true,seq:next(),pose},conflict);
  assert.equal(attempts,3);assert.equal(B.count,2);assert(peer(B,A));
});
test('Retries never extend a public introduction. A new request is possible after its two-minute lifetime',async()=>{
  now+=70000;const A=await enter(54),B=await enter(55);
  await act(54,A,'request',B);
  const edge=()=>sql`SELECT ref,stamp FROM kb_live_edges WHERE actor=${uid(54)}`;
  const initial=await edge();assert.equal(initial.length,1);
  for(let i=0;i<11;i++){
    now+=10000;await send(54,A);await send(55,B);
    await reject(act(54,A,'request',B),'later');await reject(act(55,B,'request',A),'later');
    assert.deepEqual(await edge(),initial);
  }
  now+=10000;await send(54,A);assert(!peer(await send(55,B),A).relation);
  await reject(act(55,B,'accept',A),'expired');
  assert.equal(peer(await act(54,A,'request',B),B).relation,'sent');
  assert.notDeepEqual(await edge(),initial);
});
test('A dismissed introduction cannot be accepted by replay, nor follow a person into their next visit',async()=>{
  now+=70000;const A=await enter(60),B=await enter(61);
  await act(60,A,'request',B);await act(61,B,'dismiss',A);
  assert(!peer(await send(60,A),B).relation);await reject(act(61,B,'accept',A),'expired');
  await reject(act(60,A,'request',B),'later');
  const C=await enter(62);await act(60,A,'request',C);await leave(62,C);
  const back=await enter(62);await reject(act(62,back,'accept',A),'expired');
});
test('Server blocks hide both directions, persist across visits and can only be undone by the blocker',async()=>{
  now+=70000;const A=await enter(70),B=await enter(71),C=await enter(72);
  await act(71,B,'request',A);const out=await act(70,A,'block',B);
  assert.equal(out.blocked.length,1);assert.equal(out.blocked[0].name,B.name);
  assert(!peer(out,B));assert(!peer(await send(71,B),A));assert.equal((await send(72,C)).count,3);
  await reject(act(71,B,'request',A),'later');
  const handle=out.blocked[0].pid;assert.notEqual(handle,B.seat);
  await act(71,B,'unblock',handle);assert(!peer(await send(70,A),B));
  await leave(71,B);const returned=await enter(71);assert(!peer(returned,A));
  await act(70,A,'unblock',handle);
  const r=await send(71,returned);assert(peer(r,A));assert(!peer(r,A).relation);
});
test('Two independent blocks require two independent unblocks, in either order and across visits',async()=>{
  for(const first of [0,1]){
    now+=70000;const i=80+first*2,j=i+1;
    const A=await enter(i),B=await enter(j);
    const [a,b]=await Promise.all([act(i,A,'block',B),act(j,B,'block',A)]);
    assert.equal(a.blocked[0].name,B.name);assert.equal(b.blocked[0].name,A.name);
    await leave(i,A);await leave(j,B);const X=await enter(i),Y=await enter(j);
    const unblockA=()=>act(i,X,'unblock',a.blocked[0].pid),unblockB=()=>act(j,Y,'unblock',b.blocked[0].pid);
    await (first?unblockB():unblockA());
    assert(!peer(await send(i,X),Y));assert(!peer(await send(j,Y),X));
    await reject(act(i,X,'request',Y),'later');await reject(act(j,Y,'request',X),'later');
    await (first?unblockA():unblockB());
    assert(peer(await send(i,X),Y));assert(peer(await send(j,Y),X));
  }
});
test('25 concurrent players see a single village, including the 13th and 25th arrivals',async()=>{
  now+=70000;
  const entries=await Promise.all(Array.from({length:25},(_,i)=>enter(i+100)));
  const active=await Promise.all(entries.map((h,i)=>send(100+i,h)));
  assert.deepEqual(active.map(r=>r.count),Array(25).fill(25));
  const first=active[0],outside=active.at(-1);
  assert.equal(peer(await act(100,first,'request',outside),outside).relation,'sent');
  assert.equal(peer(await send(124,outside),first).relation,'incoming');
  for(const r of active){
    assert.equal(r.count,25);assert.equal(new Set([r.seat,...r.peers.map(v=>v.pid)]).size,r.count);
    assert.equal(new Set([r.name,...r.peers.map(v=>v.name)]).size,r.count);
    privateFields(r);
  }
  await leave(100,first);const next=await enter(180);assert.equal(next.count,25);
  const owner=next.peers[0];assert(!peer(next,first));assert(owner);
});

test('Automatic visits use only the signed name. Nickname preference survives a different visit',async()=>{
  now+=70000;
  const arrive=(i,name)=>play(sql,{id:uid(i),name},{op:'live',action:'arrive',seq:next(),pose:{...pose,name:'forgery'},named:false});
  const a=await arrive(300,'Тимур'),b=await arrive(301,'Лейла');
  assert.equal(peer(b,a).name,'Тимур');assert.equal(peer(await send(300,a),b).name,'Лейла');
  const hidden=await live(304,'arrive',{anonymous:true,seq:next(),pose});
  assert.equal(hidden.named,false);
  assert(!JSON.stringify(await send(301,b)).includes('PrivateAccount304'));
  const c=await arrive(302,'@user');
  assert(!c.name.includes('@'));
  const d=await arrive(303,'+7 999 111 22 33');
  assert(!d.name.includes('999'));
  await reject(live(302,'display',{seat:a.seat,named:false}),'closed');
  await live(300,'display',{seat:a.seat,named:false});
  assert.notEqual(peer(await send(301,b),a).name,'Тимур');
  await leave(300,a);
  const x=await arrive(300,'Тимур');
  assert(!x.named);assert.notEqual(x.name,'Тимур');
  await live(300,'display',{seat:x.seat,named:true});
  assert.equal(peer(await send(301,b),x).name,'Тимур');
  await social(301,'policy',{policy:'solo'});
  await reject(arrive(301,'Лейла'),'private');
});
test('Personal scenes keep the inbox but discard all coordinates, even for an old client',async()=>{
  now+=70000;
  const a=await enter(305),b=await enter(306);
  await send(305,a,{away:true,inside:21,x:714,hero:2,visit:'private'});
  assert.equal(peer(await send(306,b),a),undefined);
  const list=()=>live(306,'sync',{seat:b.seat,seq:next(),pose,directory:true});
  const absent=peer(await list(),a);
  assert(absent.away);assert.deepEqual(Object.keys(absent).sort(),['at','away','name','pid']);
  await live(306,'say',{directory:true,seat:b.seat,peer:a.seat,text:'Ты тут?'});
  const back=await send(305,a);
  assert.equal(back.notes[0].body,'Ты тут?');
  assert.equal(peer(await list(),a).x,pose.x);
  await leave(305,a);
  assert.equal((await sql`SELECT * FROM kb_live_notes WHERE recipient=${a.seat}`).length,0);
});
test('Visit messages cannot leak to a bystander, a blocked contact or another visit',async()=>{
  now+=70000;
  const a=await enter(310),b=await enter(311),c=await enter(312);
  const say=(i,h,t,text)=>live(i,'say',{seat:h.seat,peer:t.seat,text});
  await reject(say(312,a,b,'подмена'),'expired');
  await reject(say(310,a,b,'    '),'message');
  await reject(say(310,a,b,'x'.repeat(241)),'message');
  const first=await say(310,a,b,'Салам!   Как дела?');
  assert.equal(first.notes[0].body,'Салам! Как дела?');
  assert.equal((await send(311,b)).notes[0].sender,a.seat);
  const third=await send(312,c);
  assert(!JSON.stringify(third).includes('Салам'));assert.deepEqual(third.notes,[]);
  await reject(say(310,a,b,'дубль'),'later');
  await say(311,b,a,'Всё хорошо');
  assert.equal((await send(310,a)).notes.length,2);
  const muted=await act(311,b,'block',a);
  assert.deepEqual(muted.notes,[]);
  assert.deepEqual((await send(310,a)).notes,[]);
  now+=1500;
  await reject(say(310,a,b,'мимо'),'expired');
  await act(311,b,'unblock',muted.blocked[0].pid);
  assert.deepEqual((await send(310,a)).notes,[]);
  await leave(311,b);
  const other=await enter(311);
  await reject(say(310,a,b,'старое окно'),'expired');
  assert.deepEqual(other.notes,[]);
  await say(310,a,other,'Привет');
  now+=12001;
  await send(310,a);await reject(say(310,a,other,'Уже офлайн'),'expired');
});

test('Rolling day includes online members and completed public visits without addresses or profiles',async()=>{
  now+=90000000;
  const arrive=(i,name,anonymous=false)=>play(sql,{id:uid(i),name},{op:'live',action:'arrive',seq:next(),pose,visits:true,anonymous});
  const a=await arrive(501,'Тимур'),b=await arrive(502,'Лейла'),c=await arrive(503,'PrivateAccount',true);
  const recent=()=>live(501,'visits',{seat:a.seat});
  assert.equal(b.listing,true);
  const online=await recent();
  assert.equal(online.total,2);assert(online.people.every(v=>v.online));
  await reject(live(504,'visits',{seat:a.seat}),'closed');
  await leave(502,b);await leave(503,c);
  let page=await recent();
  assert.equal(page.total,2);assert(page.people.some(v=>v.name===c.name));
  assert(page.people.some(v=>v.name==='Лейла'&&v.age===0));
  for(const s of ['PrivateAccount',b.seat,c.seat,uid(502)])assert(!JSON.stringify(page).includes(s));
  for(const entry of page.people)assert.deepEqual(Object.keys(entry).sort(),['age','name']);
  const back=await arrive(502,'Лейла');
  const again=await recent();
  assert.equal(again.total,2);assert.equal(again.people.filter(v=>v.name==='Лейла').length,1);
  const hidden=await live(502,'listing',{seat:back.seat,show:false});
  assert.equal(hidden.listing,false);await leave(502,back);
  assert.equal((await recent()).total,1);
  assert.equal((await arrive(502,'Лейла')).listing,false);
  const d=await arrive(504,'Мурад'),e=await arrive(505,'Али'),f=await arrive(506,'Марат');
  await act(504,d,'block',a);await leave(504,d);
  await live(505,'leave',{seat:e.seat,seq:next(),forget:true});
  await social(506,'policy',{policy:'hidden'});
  assert.equal((await recent()).total,1);
  await arrive(507,'Гость');
  now+=65000;
  const observer=await arrive(508,'Наблюдатель');
  page=await live(508,'visits',{seat:observer.seat});
  assert(page.people.some(v=>v.name==='Гость'));assert(!page.people.some(v=>v.name==='Лейла'));
  now+=86400000;
  const later=await arrive(509,'Новый');
  assert.equal((await live(509,'visits',{seat:later.seat})).total,0);
});

test('The only scheduled shuttle can be taken once, at its door, and released or recovered after disconnect',async()=>{
  const {Shuttle}=await import('../server/shuttle.mjs');
  now=Math.round(1000*(Math.ceil(now/(1000*Shuttle.period))*Shuttle.period+Shuttle.halts[1].time+1));
  seq=now-10000;
  const {x,z,wait}=Shuttle.sample(now);
  assert(wait>16);
  const here={...pose,x,z,inside:0};
  const a=await enter(931,{pose:here}),b=await enter(932,{pose:here}),far=await enter(933);
  const request=(i,s,mode)=>live(i,'shuttle',{seat:s.seat,mode});
  assert.equal((await request(933,far,'take')).until,0);
  const result=await Promise.all([request(931,a,'take'),request(932,b,'take')]);
  assert.equal(result.filter(r=>r.until>now).length,1);
  const [owner,one,other,two]=result[0].until?[931,a,932,b]:[932,b,931,a];
  await request(other,two,'release');
  assert.equal((await request(other,two,'take')).until,0);
  now+=2000;
  await send(owner,one,{...here,car:8});
  const held=await request(owner,one,'hold');
  assert.equal(held.until,now+15000);
  const state=await live(other,'sync',{seat:two.seat,directory:true,compact:true,pack:1,pose:here,seq:next()});
  assert.deepEqual(state.shuttle,[one.seat,held.until]);
  await request(owner,one,'release');
  assert.equal((await request(other,two,'take')).until,now+15000);
  now+=16000;
  assert.equal((await request(other,two,'hold')).until,0);
  assert.equal((await send(owner,one,here)).shuttle,null);
  await assert.rejects(request(owner,one,'take'));
});

test('The 24h roster survives a transfer into a private car party, slot recycling and more than 100 visitors',async()=>{
  now+=90000000;
  const arrive=(i,name)=>play(sql,{id:uid(i),name},{op:'live',action:'arrive',seq:next(),pose,visits:true});
  await arrive(2001,'Тимур');
  await play(sql,{id:uid(2001),name:'Тимур'},{op:'tripOpen',social:true,pose:{...pose,seq:next()}});
  const first=now;
  now+=1000;
  for(let i=0;i<101;i++)await leave(2010+i,await arrive(2010+i,'Участник '+i));
  const observer=await arrive(2002,'Наблюдатель');
  const list=()=>live(2002,'visits',{seat:observer.seat});
  const page=await list();
  assert.equal(page.total,102);assert.equal(page.people.length,102);
  assert.equal(page.people.at(-1).name,'Тимур');assert(!page.people.at(-1).online);
  now=first+86400000;
  const later=await arrive(2003,'Второй наблюдатель');
  const after=await live(2003,'visits',{seat:later.seat});
  assert.equal(after.total,102);assert(!after.people.some(v=>v.name==='Тимур'));
});
