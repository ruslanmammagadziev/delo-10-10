import {PGlite} from '@electric-sql/pglite';
import {test,before,after} from 'node:test';
import {schema,play} from '../server/kubachi.mjs';
import {VillageRules} from '../server/village_rules.mjs';
import assert from 'node:assert/strict';
const db=new PGlite(),clock=Date.now,seat={};
let now=clock(),seq=now-80000;
const sql=async(parts,...vals)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),vals)).rows;
const api=(i,q)=>play(sql,{id:'PrivateAccountNumber'+i,name:'Test'+i},q);
const visit=async(i,pose={},a='sync')=>{
  const r=await api(i,{op:'live',action:a,seat:seat[i],seq:++seq,directory:true,pose:{x:1,z:0,a:0,car:0,...pose}});
  seat[i]=r.seat;return r;
};
const req=(i,action='view',q={})=>{
  now+=251;
  return api(i,{op:'commons',seat:seat[i],action,opId:String(++seq).padStart(24,'a'),...q});
};
const reject=p=>assert.rejects(p,e=>e.status>=400&&e.status<500);
before(async()=>{Date.now=()=>now;await schema(sql);for(let i=1;i<=5;i++)await visit(i,{},'arrive')});
after(async()=>{Date.now=clock;await db.close()});
test('Village transfers are idempotent and offers only visible to the pair',async()=>{
  const q={peer:seat[2],price:200,opId:'A'.repeat(24)};
  const x=await req(1,'send',q);
  assert.equal(x.balance,11800);assert.equal((await req(1,'send',q)).balance,11800);
  assert.equal((await req(2)).balance,12200);
  assert.equal((await req(3)).links.length,0);
  assert(!JSON.stringify(x).includes('PrivateAccountNumber'));
  await reject(req(1,'send',{peer:seat[2],price:-2}));
  await reject(req(3,'yes',{ref:x.links[0].ref}));
  await reject(req(1,'ask',{kind:'ride',peer:seat[2],invite:'a'.repeat(24)}));
});
test('Shared pocket requires agreement and resolves on separation',async()=>{
  const r=await req(1,'ask',{kind:'family',peer:seat[2]});
  await req(2,'yes',{ref:r.links.at(-1).ref});
  assert.equal((await req(1,'pool')).family.balance,500);
  assert.equal((await req(2,'take')).balance,12700);
  await reject(req(2,'take'));
  await req(2,'split');assert.equal((await req(1)).family,null);
});
test('One serial cannot sell to two concurrent purchasers',async()=>{
  const r=await req(2,'stock',{model:0}),ref=r.garage[0].serial;
  await req(2,'sell',{ref,price:1600});
  await req(3,'bid',{ref,price:1500});
  const result=await Promise.allSettled([req(2,'agree',{ref,peer:seat[3]}),req(4,'buy',{ref})]);
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await req(2)).sales.length,0);
  assert.equal((await req(3)).garage.length+(await req(4)).garage.length,1);
});
test('Sprint protects stakes, selects an actual arrival, settles spectators and leaderboard',async()=>{
  for(let i=1;i<=5;i++)await visit(i);
  const x=await req(1,'sprint',{peer:seat[2],spot:4,price:500}),ref=x.races[0].ref;
  await req(2,'join',{ref});await req(3,'bet',{ref,peer:seat[1]});await req(1,'go',{ref});
  const balance=(await req(1)).balance;
  now+=5300;
  const [finishX,finishZ]=VillageRules.places[4];
  for(let j=1;j<=6;j++){
    now+=900;await visit(1,{x:1+(finishX-1)*j/6,z:finishZ*j/6});await visit(2);await req(2);
  }
  assert.equal((await req(1)).balance,balance+1000);
  const result=await req(1);
  assert.equal(result.top[0].wins,1);assert.equal(result.races[0].winner,'Test1');
  assert(!JSON.stringify(result).includes('PrivateAccountNumber'));
});
test('Stone pitch uses one ball and respects reach and direction',async()=>{
  const [x,z]=VillageRules.court();
  await visit(3,{x,z,a:Math.PI/2+.506,car:-1});
  await req(3,'team',{team:1});await req(3,'kick');
  now+=2400;
  assert.equal((await req(3)).football.scores[0],1);
  await visit(3);await reject(req(3,'kick'));
});
test('Nearby visitors receive bounded scene rows, car condition and no arbitrary metadata',async()=>{
  const walker=[0,1,2,0,0,2,1],fall=[1,0,2,0,0,2,1,.48,-1,1];
  await visit(3,{people:[walker,fall,[...walker,9,1,1],[...walker,.1,0,2]],district:{rows:[[4,2,2,0,1,1,2,0,0,0,0],[1,600,0,0,0,0,0,0,0,0,0]]},instrument:{switches:8,unknown:'secret'},scars:[['front',12,500]]});
  const peer=(await visit(2)).peers.find(v=>v.pid===seat[3]);
  assert.equal(peer.district.rows.length,1);assert.equal(peer.scars[0][1],12);
  assert.deepEqual(peer.district.people,[walker,fall]);
  assert.equal(peer.instrument.unknown,undefined);
});
test('Simultaneous views keep account state separate, loan is revocable and preserves the finish',async()=>{
  await visit(1,{car:2,paint:3,livery:2,kit:123});await visit(2,{car:-1});
  const q=await req(1,'ask',{kind:'keys',peer:seat[2]}),ref=q.links.at(-1).ref;
  await req(2,'yes',{ref});
  const [a,b]=await Promise.all([req(1),req(2)]);
  assert.equal(a.links.at(-1).incoming,false);assert.equal(b.links.at(-1).incoming,true);
  assert.equal(b.links.at(-1).kit,123);assert.equal(b.links.at(-1).model,2);
  await req(1,'stop',{ref});assert(!((await req(2)).links.some(v=>v.ref===ref)));
});
test('A passenger must be riding and have approval before skipping a song',async()=>{
  await visit(1);await visit(2,{car:-1,riding:true});await visit(3);
  const r=await req(1,'ask',{kind:'radio',peer:seat[2]}),ref=r.links.at(-1).ref;
  await reject(req(2,'skip',{ref}));await req(2,'yes',{ref});await req(2,'skip',{ref});
  assert((await req(1)).links.at(-1).skip>0);
  await reject(req(3,'skip',{ref}));
  await visit(2,{car:-1});await reject(req(2,'skip',{ref}));
});
test('Owned garage exhibition is public at the hotel without leaking vehicle serials',async()=>{
  await visit(5);await visit(1);
  await req(5,'stock',{model:0});await req(5,'estate',{index:6});
  await reject(req(5,'exhibit'));
  const [x,z]=VillageRules.exhibition;await visit(5,{x,z});await req(5,'exhibit');
  const u=await req(1);assert.equal(u.exhibit.cars[0].model,0);
  assert(!('serial' in u.exhibit.cars[0]));
  await visit(5);assert.equal((await req(1)).exhibit,null);
});
test('Packed directory tracks far players and restores full poses at close range',async()=>{
  await visit(5,{x:500});await visit(1);
  const scan=()=>api(1,{op:'live',action:'sync',seq:++seq,seat:seat[1],pose:{x:0,z:0,a:0,car:-1},directory:true,compact:true,pack:1});
  const r=await scan();assert.equal(r.outlying.find(v=>v[0]===seat[5])[3],5000);
  assert(!r.peers.some(v=>v.pid===seat[5]));assert.equal(r.count,r.peers.length+r.outlying.length+1);
  await visit(5,{x:12});assert.equal((await scan()).peers.find(v=>v.pid===seat[5]).x,12);
});

test('Payments for a workshop are local, credited once and never go to an unrelated player',async()=>{
  for(const i of [1,2,4])await visit(i);
  const a=await req(1,'estate',{index:4}),b=await req(2);
  assert(b.shops.some(s=>s.pid===seat[1]&&s.items.includes(4)));
  await reject(req(2,'service',{peer:seat[1],index:4}));
  const [x,z]=VillageRules.places[11];await visit(2,{x,z});
  const charge={peer:seat[1],index:4,opId:'P'.repeat(24)};
  assert.equal((await req(2,'service',charge)).balance,b.balance-150);
  await req(2,'service',charge);
  assert.equal((await req(1)).balance,a.balance+150);
  await reject(req(2,'service',{peer:seat[4],index:4}));
});
test('Village event participation is once per player and rumours respect opt-out',async()=>{
  now=(Math.floor(now/4800000)+1)*4800000+3000000;
  const [x,z]=VillageRules.places[6];
  // The interval intentionally moves past the presence lease. Re-enter as real clients do.
  await visit(2,{x,z,car:-1},'arrive');await visit(3,{x,z,car:-1},'arrive');
  const cycle=VillageRules.event(now),before=await req(2);
  const after=await req(2,'help',{cycle});
  assert.equal(after.balance,before.balance+100);
  await reject(req(2,'help',{cycle}));
  assert((await req(3)).stories.some(s=>s.key==='event'&&s.pid===seat[2]));
  await req(2,'quiet');
  assert(!(await req(3)).stories.some(s=>s.pid===seat[2]));
});
test('The Niva and snow bank leave all market arrivals clear and help is registered beside the car',async()=>{
  now=(Math.floor(now/4800000)+1)*4800000+3600000;
  const [x,z]=VillageRules.places[0],[X,Z]=VillageRules.eventSite(6);
  for(let i=-3;i<=3;i++)for(let j=0;j<5;j++)assert(Math.hypot(x+i*1.23-X,z+j*1.18-Z)>2.7);
  const cycle=VillageRules.event(now);
  await visit(2,{x,z,car:-1},'arrive');
  assert.equal((await req(2)).event.kind,6);
  await reject(req(2,'help',{cycle}));
  await visit(2,{x:X-3,z:Z,car:-1});
  assert.equal((await req(2,'help',{cycle})).event.count,1);
});
test('A nearby pedestrian needs the stopped driver’s consent, even for an existing party',async()=>{
  now+=60000;seq=now-1000;
  await visit(1,{car:1},'arrive');await visit(2,{car:-1,x:3},'arrive');await visit(3,{},'arrive');
  const pose=(car,x)=>({x,z:0,a:0,car,seq:++seq});
  const driver=await api(1,{op:'tripOpen',social:true,village:true,pose:pose(1,1)});
  const ask=()=>req(2,'ask',{peer:seat[1],kind:'lift',model:1});
  await visit(1,{car:1,speed:6});await reject(ask());
  await visit(1,{car:1,x:16});await reject(ask());
  await visit(1,{car:1});await visit(2,{car:-1,x:3,horse:1});await reject(ask());
  await visit(2,{car:-1,x:3});
  const first=(await ask()).links.at(-1);
  assert(!first.invite);
  await req(1,'no',{ref:first.ref});
  assert(!(await req(2)).links.some(v=>v.ref===first.ref));
  const {ref}=(await ask()).links.at(-1);
  const yes={ref,invite:driver.invite};
  await reject(ask());
  await reject(req(3,'yes',yes));
  await reject(req(1,'yes',{ref,invite:'z'.repeat(24)}));
  await visit(1,{car:2});await reject(req(1,'yes',yes));
  await visit(1,{car:1});await visit(2,{car:-1,x:12});
  await reject(req(1,'yes',yes));
  await visit(2,{car:-1,x:3});
  await req(1,'yes',yes);
  assert(!(await req(3)).links.some(v=>v.ref===ref));
  const ticket=async()=>(await req(2)).links.find(v=>v.ref===ref)?.invite;
  await visit(1,{car:1,speed:5});assert(!await ticket());
  await visit(1,{car:1});
  const invite=await ticket();assert.equal(invite,driver.invite);
  const guest=await api(2,{op:'tripJoin',social:true,invite,pose:pose(-1,3)});
  const state=await api(2,{op:'tripSync',room:guest.room,seat:guest.me,pose:{...pose(-1,1),ride:driver.me,rideVehicle:driver.vehicle}});
  assert.equal(state.ride,driver.me);
  for(let i=0;i<3;i++){now+=7000;await visit(1,{car:1});await visit(2,{car:-1,x:3})}
  assert(!await ticket());
});
test('TURN response uses ephemeral credentials and ignores invalid addresses',async()=>{
  const keys=['TURN_URLS','TURN_SECRET'],saved=keys.map(k=>process.env[k]);
  try{
    process.env.TURN_URLS='turn:relay.example.test:3478?transport=udp,invalid';
    process.env.TURN_SECRET='not-a-real-credential';
    const result=await api(1,{op:'voiceIce'});
    assert.deepEqual(result.urls,['turn:relay.example.test:3478?transport=udp']);
    assert(!JSON.stringify(result).includes(process.env.TURN_SECRET));
    assert(result.credential&&Number(result.username.split(':')[0])>now/1000);
  }finally{keys.forEach((k,i)=>{if(saved[i]===undefined)delete process.env[k];else process.env[k]=saved[i]})}
});
