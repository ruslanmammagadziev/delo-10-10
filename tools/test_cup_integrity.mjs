// Regression tests for interruptions during paid races. Only an in-memory
// PGlite database and the normal room / profile API are used.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {cupStep,cupView,openCup} from '../server/cup.mjs';

const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const clock=Date.now;
let now=clock(),room,id,d,users;
const initial={x:0,z:0,a:0,car:-1};
const pos=([x,z,a,car=1])=>({x,z,a,car});
const opts=(stake=25,route=0)=>({stake,car:1,paint:2,stripe:1,route});
const call=(who,op,args={})=>play(sql,{id:who,name:who},{op,...args});
const sync=async(who,action,extra={},pose=initial)=>{
  const duel=action?{action,id,stage:d?.stage,...extra}:undefined;
  d=(await call(who,'tripSync',{room,pose,duel})).duel;
};
async function lobby(){
  const r=await call('a','tripOpen',{pose:initial});
  room=r.room;id=d=undefined;users={a:r.me};
  users.b=(await call('b','tripJoin',{invite:r.invite,pose:initial})).me;
  await call('c','tripJoin',{invite:r.invite,pose:initial}); // Room spectator
  await sync('a','open',{mode:'Grand'});id=d.id;
  await sync('b','join');
  assert.equal(d.stake,0);
  await sync('a','tune',opts(0));
  await sync('b','sign',opts(0));
  assert.ok(d.signed.includes(users.b));
  await sync('a','tune',opts());
  assert.deepEqual(d.signed,[]);
}
async function bothReady(){
  await sync('a','go',opts());
  assert.equal(d.phase,'grid');
  for(const who of 'ab')await sync(who,'ready',{},pos(d.grid[users[who]]));
  assert.equal(d.phase,'live');
}
const profile=async who=>await call(who,'load');
const pay=(who,rev,extra={})=>call(who,'cupPay',{room,cup:id,stake:25,route:0,car:1,rev,...extra});
const pending=async who=>(await call(who,'bank')).history.filter(m=>!m.claimed&&!m.sent);
async function verify(held,unclaimed){
  const [summary]=await sql`SELECT
    (SELECT sum((state->>'silver')::integer) FROM kb_players)::int AS balance,
    coalesce((SELECT sum(amount) FROM kb_race_holds),0)::int AS escrow,
    coalesce((SELECT sum(amount) FROM kb_silver WHERE NOT claimed),0)::int AS claims`;
  assert.deepEqual(summary,{balance:1500-held-unclaimed,escrow:held,claims:unclaimed});
}
async function once(a,b){
  const result=await Promise.allSettled([a,b]);
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
}
async function collect(who,total){
  const letters=await pending(who);
  assert.equal(letters.length,1);
  assert.equal(letters[0].amount,total);
  const {ref}=letters[0];
  const {rev}=await profile(who);
  await assert.rejects(call('c','collect',{ref,rev:1}));
  await once(call(who,'collect',{ref,rev}),call(who,'collect',{ref,rev}));
  await assert.rejects(call(who,'collect',{ref,rev:rev+1}));
}
// Drop only the HTTP response, after the real transaction has committed.
// The client must reconcile this debit, not submit it a second time.
async function losePaymentReply(){
  let debits=0;
  const sandbox={
    window:{Telegram:{WebApp:{initData:'local test'}},addEventListener(){}},
    document:{querySelectorAll:()=>[],addEventListener(){}},location:{hash:'',search:''},
    URLSearchParams,AbortController,localStorage:{getItem(){},setItem(){}},
    setTimeout:()=>0,clearTimeout(){},
    async fetch(_,options){
      const q=JSON.parse(options.body);
      const data=await call('a',q.op,q);
      if(q.op==='cupPay'){debits++;throw Error('reply lost')}
      return {ok:true,json:async()=>structuredClone(data)};
    }
  };
  runInNewContext(readFileSync(new URL('../js/village/cloud.js',import.meta.url),'utf8'),sandbox);
  const cloud=sandbox.window.KubachiCloud,local=await cloud.boot,before=local.silver;
  await cloud.transfer('cupPay',{room,cup:id,stake:25,route:0,car:1},local);
  for(let i=0;i<50&&!cloud.saved;i++)await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(debits,1);assert.ok(cloud.saved);assert.equal(cloud.conflict,false);
  assert.equal(local.silver,before-25);
  assert.equal((await profile('a')).state.silver,local.silver);
}
try{
  Date.now=()=>now;
  await schema(sql);
  for(const who of 'abc'){
    await profile(who);
    await call(who,'save',{rev:0,state:{silver:500,bought:[],wins:[]}});
  }
  await lobby();
  await assert.rejects(pay('c',1)); // Not in the cup
  for(const change of [{stake:0},{stake:100},{car:3},{route:4},{cup:'x'.repeat(24)},{rev:0}])
    await assert.rejects(pay('a',1,change));
  await sync('b','sign',opts()); // A ready click never authorises payment
  await sync('a','go',opts());
  assert.equal(d.phase,'invite');
  await verify(0,0);
  await sql`UPDATE kb_trips SET expires=now()+interval '1 minute' WHERE room=${room}`;
  await once(pay('a',1),pay('a',1));
  const [ttl]=await sql`SELECT expires>now()+interval '49 minutes' AS enough FROM kb_trips WHERE room=${room}`;
  assert.ok(ttl.enough);
  await sync('a','tune',{...opts(250),car:2});
  assert.equal(d.stake,25);assert.equal(d.model,1);
  await sync('a','go',opts());
  assert.equal(d.phase,'invite');
  await verify(25,0);
  await once(pay('b',1),pay('b',1));
  await bothReady();now=d.start+8100;
  await call('a','tripLeave',{room});
  const rebound=await call('a','tripOpen',{pose:initial});
  assert.equal(rebound.room,room);assert.equal(rebound.duel.id,id);
  assert.equal((await pending('a')).length,0);
  await verify(50,0);
  // The host then actually disconnects. The other driver keeps polling.
  for(let i=0;i<4&&d.phase==='live';i++){now+=9000;await sync('b',null,{},pos(d.grid[users.b]))}
  assert.equal(d.phase,'done');assert.equal(d.winner,users.b);
  await verify(0,50);
  await collect('b',50);await verify(0,0);
  assert.equal((await profile('a')).state.silver,475);
  assert.equal((await profile('b')).state.silver,525);

  // The invitation promises a full refund while the first lights count down.
  await lobby();
  for(const who of 'ab')await pay(who,(await profile(who)).rev);
  await bothReady();now=d.start-1;
  await sync('b','quit',{},pos(d.grid[users.b]));
  assert.equal(d.reason,'cancel');assert.equal(d.winner,null);
  await verify(0,50);
  for(const who of 'ab')await collect(who,25);
  await verify(0,0);

  // Later grids cannot be used to force a refund after round 1.
  await lobby();
  for(const who of 'ab')await pay(who,(await profile(who)).rev);
  await bothReady();now=d.start;
  // No finishes in this leg. Keep both connections live until timeout.
  for(let i=0;i<20&&d.phase==='live';i++){
    now+=20000;
    for(const who of 'ab')await sync(who,null,{},pos(d.grid[users[who]]));
  }
  assert.equal(d.phase,'pause');assert.equal(d.rounds.length,1);
  now=d.next+5;await sync('a');
  assert.equal(d.phase,'grid');assert.equal(d.stage,1);
  await sync('a','ready',{},pos(d.grid[users.a]));
  for(let i=0;i<7;i++){
    now+=10000;
    for(const who of 'ab')await sync(who,null,{},pos(d.grid[users[who]]));
  }
  assert.equal(d.reason,'concede');assert.equal(d.winner,users.a);
  assert.equal(d.standings[0],users.a);
  await collect('a',50);await verify(0,0);

  // A forgotten invitation returns funds even if the room no longer polls.
  await lobby();await losePaymentReply();await verify(25,0);
  now+=300001;
  await collect('a',25);await verify(0,0);
  await sync('a','go',opts());assert.equal(d.reason,'cancel');
  await verify(0,0);
}finally{Date.now=clock;await db.close()}

// Pure server transitions for three contenders, including finishers who
// leave the results page before the remaining cars cross the line.
for(const mode of ['Match','Knock']){
  const race={...openCup(mode,null,'a'),phase:'invite',members:['a'],host:'a',at:now,names:{a:'a'}};
  const field=Object.fromEntries(['a','b','c'].map(pid=>[pid,{...initial,pid,name:pid,at:now}]));
  const update=(pid,cmd,args={})=>{
    for(const v of Object.values(field))v.at=now;
    const result=cupStep(race,field[pid],cmd,{stage:0,...args},now,key=>field[key],()=>true);
    if(result)Object.assign(race,result);
  };
  for(const x of 'bc')update(x,'join');
  update('a','tune',opts(0));
  for(const x of 'bc')update(x,'sign',opts(0));
  update('a','go',opts(0));
  for(const x of 'abc'){Object.assign(field[x],pos(race.grid[x]));update(x,'ready')}
  now=race.start+45001;
  if(mode==='Knock'){
    race.meters.b=4;race.meters.c=2;
    update('a');
    assert.ok(race.out.a);
    update('b','quit');
    assert.equal(race.reason,'survivor');assert.equal(race.winner,'c');
    assert.equal(cupView(race).places.c,1);
  }else{
    race.first='b';race.order=['b'];race.finish.b=32000;race.until=now+5000;
    update('b','quit');now+=5200;update('a');
    assert.equal(race.phase,'done');assert.equal(race.winner,'b');
    assert.ok(race.members.includes('b'));assert.equal(cupView(race).places.b,1);
    assert.equal(Object.values(cupView(race).places).filter(p=>p===1).length,1);
  }
}
console.log('Cup integrity: consent, balance, duplicate payments, expiry, exits and standings OK');
