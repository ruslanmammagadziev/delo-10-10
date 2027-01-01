// Isolated accounts, real game handlers, in-memory PostgreSQL. No live credentials.
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';

const db=new PGlite(),clock=Date.now;
let now=clock(),seq=now-30000;
const sql=async(parts,...args)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
const user=i=>({id:'775523555'+i,name:'Test'+i,username:i===3?'':'test_user_'+i});
const call=(i,op,more)=>play(sql,user(i),{op,...more});
const pose=more=>({x:1,z:0,a:0,car:-1,seq:++seq,...more});
const live=(i,action,seat,more)=>call(i,'live',{action,directory:true,compact:true,seq:++seq,seat,pose:pose(),...more});
const enter=async i=>(await live(i,'arrive')).seat;
const sync=(i,seat,more)=>live(i,'sync',seat,{pose:pose(more)});
const square=(i,seat,action,more)=>call(i,'square',{seat,action,...more});
const reject=promise=>assert.rejects(promise,e=>e.status>=400&&e.status<500);
const find=(r,id)=>r.peers.find(p=>p.pid===id);

test('Separate bot launches share one list across districts and private scenes. Sharing a handle requires consent',async()=>{
  const [a,b,c]=await Promise.all([1,2,3].map(enter));
  await reject(live(3,'profile',c,{show:true,username:'forged'}));
  const [A,B,C]=await Promise.all([sync(1,a),sync(2,b,{x:605,speed:14,car:3}),sync(3,c,{away:true})]);
  for(const r of [A,B,C]){
    assert.equal(r.count,3);
    assert.doesNotMatch(JSON.stringify(r),/775523555|test_user|forged/);
  }
  assert.equal(find(A,b).far,true);assert.equal(find(A,b).speed,14);
  assert.equal(find(A,c).away,true);assert.equal(find(A,c).x,undefined);
  await live(1,'profile',a,{show:true,username:'forged'});
  assert.equal(find(await sync(2,b),a).handle,user(1).username);
  await live(1,'display',a,{named:false});
  assert.equal(find(await sync(2,b),a).handle,undefined);
  await reject(live(1,'profile',a,{show:true}));
  await live(1,'display',a,{named:true});await live(1,'profile',a,{show:true});
  await live(1,'leave',a);const a2=await enter(1);
  assert.equal(find(await sync(2,b),a2).handle,undefined);
  await reject(sync(1,a));
});

test('Personal messages survive new seats and pagination. A third player cannot open the thread',async()=>{
  now+=70000;
  const [a,b,c]=await Promise.all([4,5,6].map(enter));
  const {ref}=await square(4,a,'post',{peer:b,text:'   До   встречи!  '});
  await reject(square(4,a,'post',{ref,text:'повтор'}));
  assert.equal((await sync(5,b)).unread[0].thread,ref);
  assert.equal((await sync(6,c)).unread.length,0);
  await reject(square(6,c,'history',{ref}));await reject(square(6,c,'history',{peer:a,ref}));
  assert.equal((await square(5,b,'history',{ref})).messages[0].body,'До встречи!');
  assert.equal((await sync(5,b)).unread.length,0);
  await square(5,b,'post',{ref,text:'Ок'});
  await live(4,'leave',a);
  assert.equal((await square(5,b,'history',{ref})).online,false);
  await reject(square(5,b,'post',{ref,text:'offline'}));
  now+=86400000;
  const x=await enter(4),y=await enter(5);
  const threads=await square(4,x,'rooms');
  assert.equal(threads.rooms[0].ref,ref);assert.equal(threads.rooms[0].peer,y);
  assert.equal((await square(4,x,'history',{peer:y})).messages.length,2);
  for(let i=0;i<50;i++){
    now+=2300;
    if(i%3===0)await Promise.all([sync(4,x),sync(5,y)]);
    await square(4,x,'post',{ref,text:'note '+i});
  }
  const last=await square(5,y,'history',{ref});
  assert.equal(last.messages.length,50);assert.equal(last.more,true);
  const first=await square(5,y,'history',{ref,before:last.messages[0].id});
  assert.equal(first.messages.length,2);assert.equal(first.more,false);
  await live(5,'block',y,{peer:x});
  assert.deepEqual((await square(4,x,'rooms')).rooms,[]);
  await reject(square(4,x,'history',{ref}));await reject(square(5,y,'history',{ref}));
  const [X,Y]=await Promise.all([sync(4,x),sync(5,y)]);
  assert(!find(X,y)&&!find(Y,x));assert.equal(X.unread.length,0);
});

test('Public chat expires and respects bilateral blocks',async()=>{
  now+=70000;
  const [a,b,c]=await Promise.all([7,8,9].map(enter)),ref='square';
  await square(7,a,'post',{ref,text:'На базар'});
  assert.equal((await square(8,b,'history',{ref})).messages[0].peer,a);
  await live(8,'block',b,{peer:a});
  assert.equal((await square(8,b,'history',{ref})).messages.length,0);
  assert.equal((await square(9,c,'history',{ref})).messages[0].body,'На базар');
  now+=3601000;
  assert.equal((await square(9,await enter(9),'history',{ref})).messages.length,0);
});

test('Nearby voice requires two live keys, same scene, no block and less than 30 m',async()=>{
  now+=70000;
  const a=await enter(10),b=await enter(11),key='A'.repeat(24),other='B'.repeat(24);
  const request=sdp=>square(10,a,'voice',{peer:b,key,other,sdp});
  const sdp=['v=0','o=- 1 1 IN IP4 127.0.0.1','s=-','t=0 0','m=audio 9 UDP/TLS/RTP/SAVPF 111','a=ice-ufrag:mock','a=fingerprint:sha-256 FA:CE:FA:CE',''].join('\r\n');
  await sync(10,a,{talk:key});
  assert.equal((await request()).allowed,false);
  await sync(11,b,{talk:other,x:30.95});
  await reject(request(sdp.replace('audio','video')));
  assert.equal((await request(sdp)).allowed,true);
  const read=()=>square(11,b,'voice',{peer:a,key:other,other:key});
  assert.equal((await read()).sdp,sdp);assert.equal((await read()).sdp,'');
  for(const change of [{x:31},{inside:10,ix:0,iz:0},{away:true}]){
    await sync(11,b,{talk:other,...change});assert.equal((await request()).allowed,false);
  }
  await sync(11,b,{talk:other});await live(10,'block',a,{peer:b});
  assert.equal((await request()).allowed,false);
});

test('Two friends in a car stay in the shared village with a third viewer',async()=>{
  now+=70000;
  const a=await enter(12),b=await enter(13),c=await enter(14);
  const H=await call(12,'tripOpen',{social:true,village:true,pose:pose({car:2})});
  const B=await call(13,'tripJoin',{social:true,invite:H.invite,pose:pose()});
  assert(H.village&&B.village);
  const seated=await call(13,'tripSync',{social:true,room:H.room,seat:B.me,pose:pose({ride:H.me})});
  assert.equal(seated.ride,H.me);
  const [A,P,V]=await Promise.all([sync(12,a,{car:2}),sync(13,b,{riding:true}),sync(14,c)]);
  for(const r of [A,P,V])assert.equal(r.count,3);
  assert(find(A,b).together&&find(P,a).together);
  assert.equal(find(A,b).partyPid,B.me);assert.equal(find(P,a).partyPid,H.me);
  assert(!find(V,b).together&&find(V,b).riding);
  assert.equal(find(V,a).car,2);
  assert.doesNotMatch(JSON.stringify(V),new RegExp(H.room+'|'+H.me+'|'+B.me));
  await call(13,'tripLeave',{social:true,room:H.room,seat:B.me,seq:++seq});
  assert(!find(await sync(12,a),b).together);
});
