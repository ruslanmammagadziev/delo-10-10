// Run from game/ with node --test tools/test_deals_room.mjs.
// This exercises the actual trip endpoint and its atomic reward outbox using
// in-memory PostgreSQL. There are no Telegram or production database calls.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';

test('Есть дело — four room clients, admission, lost ACK, concurrent voting, private deferred payment',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  await schema(sql);
  const call=(i,op,body)=>play(sql,{id:String(891+i),name:'guest'+i},{op,pose:{x:0,z:0,a:0},...body});
  for(let i=0;i<4;i++)await call(i,'load');
  const {room,invite}=await call(0,'tripOpen');
  const seats=[],seq=[1,1,1,1];
  let g;
  async function sync(i,op,action,position=[],extra={}){
    const [x=0,z=0]=position,stamp=++seq[i];
    const command=op?{deal:{id:g?.id,phase:g?.phase,rev:g?.rev||0,op,action,
      ...(op==='offer'?{key:action}:{})},actionSeq:stamp}:{};
    const reply=await call(i,'tripSync',{room,seat:seats[i],pose:{x,z,a:0,car:-1,seq:stamp},...command,...extra});
    seats[i]=reply.me;g=reply.deal;
    return reply;
  }
  for(const i of [1,2])await call(i,'tripJoin',{invite});
  await sync(0,'offer','signal');
  await sync(1,'join');
  await sync(2,'join'); // Accepted but never reached the opening scene.
  await sync(0,'start');
  assert.equal(g.status,'live');
  const late=await call(3,'tripJoin',{invite});
  assert.equal(late.deal.members.length,3);
  await sync(3,'join');
  assert.equal(g.members.length,3);
  assert(!g.members.includes(late.me));

  const tower=[101.25,92.3];
  await sync(0,'do','start',tower);
  assert.equal(g.phase,1);
  await sync(1,'do','sample1',[105.2,89.8]);
  await sync(0,'do','sample0',[98.3,87.6]);
  await sync(0,'do','sample2',[101.7,97.3]);
  assert.equal(g.phase,2);
  await sync(0,'do','dial0'+g.tones[0],tower);
  const retry=await sync(0,'do','dial1'+g.tones[1],tower,{actionSeq:seq[0]});
  assert.equal(retry.dedup,true);
  assert.equal(g.beat,1);
  await sync(1,'do','dial1'+g.tones[1],tower);
  await sync(0,'do','dial2'+g.tones[2],tower);
  assert.equal(g.phase,3);

  await sync(0,'do','find',g.source?[-445,-924]:[-175.6,7.6]);
  await Promise.all([sync(0,'do','vote1',tower),sync(1,'do','vote0',tower)]);
  await sync(0);
  assert.equal(g.phase,5);
  assert.deepEqual(g.ballots,{0:1,1:0});
  assert.equal(g.give,true);
  // Both players hit the same ending together. One CAS can commit it.
  const [a,b]=await Promise.all([sync(0,'do','air',tower),sync(1,'do','air',tower)]);
  assert.equal(a.deal.status,'done');
  assert.equal(b.deal.status,'done');
  assert.equal(a.deal.id,b.deal.id);
  const final=await sync(0);
  assert.equal(g.status,'done');
  const ref=g.id;
  assert.equal(final.dealMail.length,1);
  assert.equal(final.dealMail[0].end.reward,720);
  assert.equal(final.dealMail[0].count,2,'only the two arrivals appear on the result screen');
  const verifyRanking=async()=>{
    const standings=await sql`SELECT uid,mode,wins FROM kb_cup ORDER BY uid`;
    assert.deepEqual(standings,[
      {uid:'891',mode:'village_signal',wins:1},
      {uid:'892',mode:'village_signal',wins:1}
    ]);
  };
  await verifyRanking();
  // Simulate an acknowledgement lost after the successful commit. A retry
  // with the old action number or a new command in a closed phase must not
  // increment the leaderboard a second time.
  await sync(0,'do','air',tower,{actionSeq:seq[0]-1});
  await sync(1,'do','air',tower);
  await verifyRanking();

  // The driver immediately opens another job. Client 1 missed the final
  // snapshot. Client 2 never arrived. Client 3 joined after the start.
  await sync(0,'offer','case');
  const recipient=await sync(1);
  assert.equal(recipient.deal.status,'invite');
  assert.equal(recipient.dealMail.length,1);
  assert.equal(recipient.dealMail[0].id,ref);
  assert.equal(recipient.dealMail[0].end.reward,720);
  assert.equal(recipient.dealMail[0].eligible,undefined);
  assert.equal(recipient.deal.ledger,undefined);
  for(const i of [2,3]){
    const excluded=await sync(i);
    assert.equal(excluded.dealMail,undefined);
    assert.equal(excluded.deal.ledger,undefined);
    assert(!excluded.peers.some(p=>p.deal||p.dealMail));
    assert.equal((await call(i,'load')).dealMail,undefined);
  }

  // A stale profile cannot acknowledge the receipt. The successful save
  // records the paid id and consumes just that client's mail in one CTE.
  const before=await call(1,'load');
  assert.equal(before.dealMail[0].id,ref);
  const state={silver:720,bought:[],wins:[],highland:{dealPaid:[ref]}};
  await assert.rejects(call(1,'save',{rev:before.rev+1,state}));
  assert.equal((await call(1,'load')).dealMail.length,1);
  await call(1,'save',{rev:before.rev,state});
  const after=await call(1,'load');
  assert.equal(after.dealMail,undefined);
  assert.equal(after.state.silver,720);
  assert.deepEqual(after.state.highland.dealPaid,[ref]);
  assert.equal((await call(0,'load')).dealMail.length,1);
  await call(0,'tripLeave',{room,seat:seats[0],seq:++seq[0]});
  const owner=await call(0,'load');
  assert.equal(owner.dealMail.length,1);
  assert.equal(owner.dealMail[0].id,ref);
  await verifyRanking();
});
