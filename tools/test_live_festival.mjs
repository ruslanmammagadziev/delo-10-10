import {test,before,after} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {FestivalRules as rules} from '../server/festival_rules.mjs';
import assert from 'node:assert/strict';
const db=new PGlite(),clock=Date.now;
const sql=async(parts,...vals)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),vals)).rows;
let seq=1,now=clock();
const seats={};
const origin={x:590,z:233,a:0,car:-1};
const here=i=>({x:-1577+i,z:119,a:0,car:i%12,paint:1,kit:31,livery:2});
const call=(i,action,pose=origin,extra={},query=sql)=>play(query,{id:'tester'+i,name:'SensitiveName'+i},{op:'live',action,
  seat:seats[i],consent:true,seq:++seq,pose,...extra});
async function enter(i){const r=await call(i,'enter');seats[i]=r.seat;return r}
const festival=async(i,op='view',pose=origin,peer=null,cycle=rules.round(now))=>{
  const r=await call(i,'sync',pose,{festival:{op,peer,cycle}});
  assert(!JSON.stringify(r.event).match(/tester|SensitiveName|uid|nick|stamp/));return r.event;
};
const nextRound=async(n,count=3)=>{
  now=(rules.round(now)+5-rules.round(now)%5+n)*rules.period+9000;
  for(let i=0;i<count;i++)await enter(i);
};
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
test('Five village programmes require the correct venue and two different people',async()=>{
 for(let n=0;n<rules.events.length;n++){
   await nextRound(n);const e=rules.current(now);
   const p={...origin,x:e.x,z:e.z,car:e.spot===5?1:-1,inside:e.spot===1?10:0};
   assert.equal((await festival(0,'help')).error,'far');
   assert.equal((await festival(0,'help',p)).score,1);
   assert.equal((await festival(0,'help',p)).score,1);
   await call(0,'leave');await enter(0);
   assert.equal((await festival(0,'help',p)).score,1);
   assert.equal((await festival(1,'help',p)).score,2);
   const view=await festival(2);
   assert.equal(view.score,2);assert.equal(view.helped,false);
   assert.deepEqual(new Set(view.helpers),new Set([seats[0],seats[1]]));
   assert.equal((await festival(0,'help',p,null,rules.round(now)-1)).error,'round');
 }
});
test('Meet accepts parked cars only, votes are unique, public trim matches, private identity stays out',async()=>{
 await nextRound(2);
 assert.equal((await festival(1,'park')).error,'park');
 assert.equal((await festival(1,'park',{...here(1),speed:8})).error,'park');
 for(const i of [1,2])await festival(i,'park',here(i));
 const packet=await call(0,'sync');
 assert.equal(packet.peers[0].kit,31);assert.equal(packet.peers[0].livery,2);
 assert.equal((await festival(1,'vote',here(1),seats[1])).error,'vote');
 for(let i=0;i<2;i++)assert.equal((await festival(0,'vote',origin,seats[1])).cars[0].votes,1);
 assert.equal((await festival(0,'vote',origin,seats[2])).error,'vote');
 assert.equal((await festival(1,'park',here(4))).error,'locked');
 await festival(1,'park',here(1));
 await call(0,'leave');await enter(0);assert.equal((await festival(0)).voted,true);
 await festival(1,'withdraw',here(1));
 const board=await festival(0);assert.equal(board.cars.length,1);assert.equal(board.voted,false);
});
test('Hidden or absent participants cannot be selected as candidates. Everyone online shares the board',async()=>{
 await nextRound(0,13);
 await festival(0,'park',here(0));
 assert.equal((await festival(12,'vote',here(1),seats[0])).cars[0].votes,1);
 assert.equal((await festival(12)).cars.length,1);
 const muted=await call(1,'block',here(1),{peer:seats[0]});
 assert.equal((await festival(1)).cars.length,0);
 assert.equal((await festival(1,'vote',here(1),seats[0])).error,'vote');
 await call(1,'unblock',origin,{peer:muted.blocked[0].pid});
 assert.equal((await festival(1)).cars.length,1);
 assert.equal((await festival(2)).cars.length,1);
 await call(0,'leave');assert.equal((await festival(2)).cars.length,0);
});
test('A delayed packet never carries a contribution into the following round',async()=>{
 now=(rules.round(now)+1)*rules.period-100;
 const a=await enter(10),old=rules.round(now);
 const bridge={x:-12.32,z:20.42,a:0,car:-1};
 now+=200;
 assert.equal((await festival(10,'help',bridge,null,old)).error,'round');
 const q=await call(10,'sync',bridge,{seq:a.seq,festival:{op:'help',cycle:old+1}});
 assert(q.stale);assert.equal(q.event,null);
 assert.equal((await festival(10)).score,0);
});
test('Votes bind to the listing, not a driver who can replace a withdrawn car during the same millisecond',async()=>{
  await nextRound(0);
  await festival(0,'park',here(0));
  assert.equal((await festival(1,'vote',origin,seats[0])).cars[0].votes,1);
  let swapped=false;
  const interleave=async(parts,...args)=>{
    const r=await sql(parts,...args);
    if(!swapped&&parts.join('').includes('INSERT INTO kb_festival')){
      swapped=true;await festival(0,'park',here(4));
    }
    return r;
  };
  await call(0,'sync',here(0),{festival:{op:'withdraw',cycle:rules.round(now)}},interleave);
  assert(swapped);const r=await festival(1);
  assert.equal(r.cars[0].car,4);assert.equal(r.cars[0].votes,0);assert(!r.voted);assert(!r.cars[0].mine);
  await festival(2,'park',here(2));
  const nowVoted=await festival(1,'vote',origin,seats[2]);
  assert(nowVoted.voted);assert.equal(nowVoted.cars[0].pid,seats[2]);
  await festival(2,'park',here(2));
  assert.equal((await festival(1)).cars[0].votes,1);
});
test('Only grounded cars can park. The nearby race grid cannot masquerade as a car show',async()=>{
  await nextRound(4);
  assert.equal((await festival(0,'park',{...here(0),lift:10})).error,'park');
  await festival(0,'park',here(0));await festival(1,'park',here(1));
  const race=async(i,action,id)=>play(sql,{id:'tester'+i,name:'SensitiveName'+i},
    {op:'liveRace',seat:seats[i],action,id,route:0,car:i,seq:++seq});
  const {race:r}=await race(0,'create');await race(1,'join',r.id);
  assert.equal((await festival(2)).cars.length,2);
  await race(0,'start',r.id);
  assert.equal((await festival(2)).cars.length,0);
  assert.equal((await festival(2,'vote',origin,seats[1])).error,'vote');
  assert((await festival(0,'park',here(0))).error);
  assert((await festival(0,'help',here(0))).error);
  await race(0,'leave',r.id);
  assert.equal((await festival(2)).cars.length,2);
  await call(0,'sync',{...here(0),lift:8});assert.equal((await festival(2)).cars.length,1);
  assert.equal((await festival(2,'vote',origin,seats[0])).error,'vote');
});
test('A fresher position received while the action is pending prevents stale help or parking',async()=>{
  await nextRound(0);
  const event=rules.current(now);
  for(const [op,pose] of [['help',{...origin,x:event.x,z:event.z}],['park',here(0)]]){
    let moved=false;
    const pause=async(parts,...args)=>{
      if(!moved&&parts.join('').includes('INSERT INTO kb_festival')){
        moved=true;await call(0,'sync',origin);
      }
      return sql(parts,...args);
    };
    await call(0,'sync',pose,{festival:{op,cycle:rules.round(now)}},pause);
    assert(moved);
    const view=await festival(0,'view',here(0));
    assert.equal(view.score,0);assert.equal(view.cars.length,0);
  }
});
