import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {CupRoutes} from '../server/cup_routes.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {cupStep,cupView,openCup} from '../server/cup.mjs';
const tracks=RaceSpec.tracks(CupRoutes,MayakTrack);
const pos=([x,z,a,car=1])=>({x,z,a,car});
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const clock=Date.now;
let now=clock(),room,invite,id,d,users={},stage=0;
const initial={x:0,z:0,a:0,car:-1};
const opts=(stake=25,route=0)=>({stake,car:1,paint:2,stripe:1,route});
const call=(who,op,args={})=>play(sql,{id:who,name:who},{op,...args});
const sync=async(who,action,args={},pose=initial)=>{
  const r=await call(who,'tripSync',{room,pose,duel:action?{action,id,stage,...args}:undefined});
  d=r.duel;return d;
};
async function start(mode,n=2){
  const r=await call('a','tripOpen',{pose:initial});
  room=r.room;invite=r.invite;id=undefined;stage=0;users={a:r.me};
  for(const name of 'bcd'.slice(0,n-1))users[name]=(await call(name,'tripJoin',{invite,pose:initial})).me;
  await sync('a','open',{mode});id=d.id;
  assert.equal(d.stake,0);
  for(const name of Object.keys(users).slice(1))await sync(name,'join');
}
const pay=(who,rev,stake=25,route=0)=>call(who,'cupPay',{rev,stake,room,cup:id,car:1,route});
async function checkFunds(){
  const [{total}]=await sql`SELECT (SELECT sum((state->>'silver')::integer) FROM kb_players)+
    coalesce((SELECT sum(amount) FROM kb_race_holds),0)+
    coalesce((SELECT sum(amount) FROM kb_silver WHERE NOT claimed),0) AS total`;
  assert.equal(Number(total),1000);
}
try{
  Date.now=()=>now;
  await schema(sql);
  for(const who of 'abcd'){
    await call(who,'load');
    await call(who,'save',{rev:0,state:{silver:who==='c'?0:who==='d'?500:250,bought:[],wins:[]}});
  }
  await start('Grand',4);
  await sync('a','tune',opts());
  await assert.rejects(pay('a',1,100));
  await assert.rejects(pay('a',0));
  await assert.rejects(pay('c',1));
  await pay('a',1);
  await assert.rejects(pay('a',2));
  await sync('a','tune',opts(100));assert.equal(d.stake,25);
  await sync('a','go',opts());assert.equal(d.phase,'invite');
  await sync('a','quit');assert.equal(d.reason,'cancel');
  const receipt=async who=>(await call(who,'bank')).history.find(m=>!m.claimed&&!m.sent);
  const refund=await receipt('a');assert.equal(refund.amount,25);
  await call('a','collect',{ref:refund.ref,rev:2});
  await assert.rejects(call('a','collect',{ref:refund.ref,rev:3}));
  await checkFunds();
  await start('Grand');await sync('a','tune',opts());await pay('a',3);
  await call('a','tripOpen',{pose:initial});
  const stale=await receipt('a');assert.equal(stale.amount,25);
  await call('a','collect',{ref:stale.ref,rev:4});
  await checkFunds();
  await start('Match');await sync('a','tune',opts(25,3));
  await pay('a',5,25,3);await pay('b',1,25,3);
  await sync('a','go',opts(25,3));assert.equal(d.phase,'grid');
  await sync('a','ready',{},pos(d.grid[users.a]));await sync('b','ready',{},pos(d.grid[users.b]));
  assert.equal(d.phase,'live');now=d.start;
  for(let k=1;k<=Math.ceil(tracks[3].length/7)+1&&d.phase==='live';k++){
    now+=490;
    for(const name of 'ba')await sync(name,null,{},pos(tracks[3].at(k*7-(name==='a'?5:0))));
  }
  assert.equal(d.phase,'done');assert.equal(d.winner,users.b);
  const prize=await receipt('b');assert.equal(prize.amount,50);
  assert.ok(!await receipt('a'));
  await call('b','collect',{ref:prize.ref,rev:2});
  await assert.rejects(call('b','collect',{ref:prize.ref,rev:3}));
  await checkFunds();
  await start('Grand');
  await sync('a','tune',opts(100));await pay('a',6,100);await pay('b',3,100);
  await sync('a','go',opts(100));assert.equal(d.phase,'grid');
  assert.equal(d.bank,undefined);
  // Full championship through real room sync and server time, no client-supplied scores.
  for(stage=0;stage<tracks.length;stage++){
    assert.equal(d.stage,stage);
    if(stage>0){
      await sync('b','ready',{stage:stage-1},pos(d.grid[users.b]));
      assert.deepEqual(d.ready,[]);
      assert.deepEqual(d.grid[d.standings.at(-1)].slice(0,2),tracks[stage].at(0,-1.44).slice(0,2));
    }
    for(const name of 'ab')await sync(name,'ready',{},pos(d.grid[users[name]]));
    now=d.start;
    for(let k=1;k<=Math.ceil(tracks[stage].length/9)+2&&d.phase==='live';k++){
      now+=610;
      for(const name of 'ab')await sync(name,null,{},pos(tracks[stage].at(k*9-(name===(stage===1?'b':'a')?0:7))));
    }
    assert.equal(d.rounds.length,stage+1);
    assert.equal(d.rounds[stage].order.length,2);
    assert.equal(d.rounds[stage].order[0],users[stage===1?'b':'a']);
    if(stage!==tracks.length-1){
      assert.equal(d.phase,'pause');
      assert.ok(!await receipt('b'));
      const rejoined=await call('b','tripJoin',{invite,pose:initial});
      assert.equal(rejoined.me,users.b);
      assert.equal(rejoined.duel.stage,stage);
      now=d.next+30;
      await sync('a');assert.equal(d.phase,'grid');
    }
  }
  assert.equal(d.phase,'done');assert.equal(d.winner,users.a);
  assert.equal(d.scores[users.a],37);assert.equal(d.scores[users.b],31);
  assert.equal((await receipt('a')).amount,200);
  assert.equal(Number((await sql`SELECT sum(wins) n FROM kb_cup WHERE mode='Grand'`)[0].n),1);
  await sync('a','go',opts(100));
  await checkFunds();
  console.log('Cup and Match: four routes, return, stale packets, bank, balance, idempotency OK');
}finally{Date.now=clock;await db.close()}

// Small race modes use the same authoritative projection as the championship.
for(const mode of ['Knock','Khinkal','Breakout']){
  const race={...openCup(mode,null,'a'),phase:'invite',members:['a'],host:'a',at:now,names:{a:'a'}};
  const field=Object.fromEntries(['a','b','c'].map(pid=>[pid,{...initial,pid,name:pid,at:now}]));
  const update=(pid,cmd,args={})=>{
    for(const v of Object.values(field))v.at=now;
    const result=cupStep(race,field[pid],cmd,{stage:0,...args},now,id=>field[id],()=>true);
    if(result)Object.assign(race,result);
  };
  for(const x of 'bc')update(x,'join');
  update('a','tune',opts(0));
  for(const x of 'bc')update(x,'sign',opts(0));
  update('a','go',opts(0));assert.equal(race.phase,'grid');
  for(const x of 'abc'){
    Object.assign(field[x],pos(race.grid[x]));
    update(x,'ready');
  }
  now=race.start;
  const move=(pid,m,speed,side=0)=>{
    Object.assign(field[pid],pos(tracks[0].at(m,side)),{travelSpeed:speed});
    update(pid);
  };
  now+=1200;move('a',14,16);move('b',9,14);
  if(mode==='Knock'){
    now=race.dropAt;update('a');
    assert.ok(race.out.c);assert.equal(cupView(race).places.c,3);
    now=race.dropAt;update('a');assert.equal(race.winner,'a');
  }
  if(mode==='Khinkal'){
    now+=180;move('a',15,1);move('b',11,13);
    assert.ok(race.quality.a<race.quality.b);
    for(let i=2;i<=Math.ceil(tracks[0].length/9)+2&&race.phase==='live';i++){
      now+=600;move('a',i*9,15);move('b',i*9-6,15);move('c',i*9-12,15);
    }
    assert.equal(race.winner,'b');assert.ok(race.tips.b>race.tips.a);
  }
  if(mode==='Breakout'){
    for(let i=2;i<=23;i++){now+=500;move('a',i*9,17,-2.25);move('b',i*9,17,2.25);update('c')}
    assert.ok(race.out.c);
    assert.equal(race.traps.a,205);assert.ok(!race.traps.b);
  }
}
console.log('Knockout, delivery, patrols OK');