// node --test tools/test_clans.mjs. Entirely in-memory PostgreSQL. Independent
// requests can interleave between SQL statements; the DB driver has one session.
import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {play,schema} from '../server/kubachi.mjs';
import {createTrips} from '../server/trip.mjs';
import {clanSchema} from '../server/clans.mjs';

test('Двор · durable membership, private meetings and cup settlement',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  const uid=i=>String(7722370000+i);
  const api=(i,op,body)=>play(sql,{id:uid(i),name:'Игрок '+i},{op,pose:{x:0,z:0,a:0},...body});
  const c=(i,action='get',body)=>api(i,'clan',{action,...body});
  const create=(i,name='Соседи')=>c(i,'create',{name,badge:3});
  const join=(i,code)=>c(i,'join',{code});
  const change=(i,clan,op,data)=>c(i,op,{id:clan.id,rev:clan.rev,...data});
  const rejected=(p,message)=>assert.rejects(p,{message});
  const fulfilled=a=>a.filter(x=>x.status==='fulfilled').length;
  const week=Math.floor((Date.now()+10800000-345600000)/604800000);
  const wins=(i,mode,count=1,k=week)=>sql`INSERT INTO kb_cup VALUES(${uid(i)},${k},${mode},${count})
    ON CONFLICT(uid,season,mode) DO UPDATE SET wins=kb_cup.wins+excluded.wins`;
  const get=async i=>(await c(i)).clan;
  const checkPublic=(o,...secrets)=>{
    const text=JSON.stringify(o);
    for(const secret of ['772237000',...secrets])assert(!text.includes(secret),'private field in public response');
  };
  await createTrips(sql);
  await wins(0,'race',4); // Already existed when the migration ran.
  await Promise.all([clanSchema(sql),clanSchema(sql)]);
  await schema(sql);
  await schema(sql);
  const hooks=await sql`SELECT tgname FROM pg_trigger WHERE tgname='kb_clan_scored'`;
  assert.equal(hooks.length,1);
  await Promise.all([api(0,'load'),api(1,'load')]);
  const purse=async()=>sql`SELECT rev,state FROM kb_players ORDER BY uid`;
  const before=await purse();
  let first,second,guest;
  await t.test('Competing creates, explicit join, preview and link rotation',async()=>{
    for(const name of ['Я','<script>','x\u202eyy','a'.repeat(23),'🤷🤷🤷'])await rejected(create(0,name),'invalid');
    await rejected(c(0,'create',{name:'Кубачи',badge:6}),'invalid');
    const attempts=await Promise.allSettled([create(0,'Базар'),create(0,'Базар')]);
    assert.equal(fulfilled(attempts),1);
    first=await get(0);
    assert.deepEqual(first.owned,['starter']);
    assert.equal(first.balance,0);
    assert.equal(first.lastRank,null);
    assert.equal(first.members[0].me,true);
    assert.equal((await c(9,'standings')).standings.length,1);
    const invite=first.code;
    const r=await c(1,'preview',{code:invite});
    assert.equal(r.preview.chief,'Игрок 0');
    assert.equal(r.preview.count,1);
    assert.equal(r.clan,null);
    checkPublic(r,invite,first.members[0].ref);
    await rejected(c(1,'join',{code:first.id}),'closed');
    await rejected(change(1,first,'rotate'),'closed');
    first=(await change(0,first,'rotate')).clan;
    await rejected(join(1,invite),'closed');
    await rejected(c(2,'preview',{code:invite}),'closed');
    const copies=await Promise.allSettled([join(1,first.code),join(1,first.code)]);
    assert.equal(fulfilled(copies),1);
    assert.equal((await get(1)).count,2);
    first=await get(0);
    guest=first.members.find(m=>!m.me);
    checkPublic(await c(1),first.code);
    await rejected(change(1,first,'kick',{ref:first.members[0].ref}),'chief');
    await rejected(change(1,first,'promote',{ref:guest.ref}),'chief');
    await rejected(change(0,first,'leave'),'chief');
    await rejected(change(0,first,'buy',{sku:'constructor'}),'invalid');
    await rejected(change(0,first,'buy',{sku:'awning',price:0,balance:5000}),'declined');
    assert.equal((await get(0)).balance,0);
  });
  await t.test('Trip owner only, no leaked link, recall, room replacement and closure',async()=>{
    const r=await api(1,'tripOpen');
    await rejected(change(0,first,'meet',{room:r.room}),'closed');
    first=(await change(1,first,'meet',{room:r.room})).clan;
    assert.equal(first.meet.mine,true);
    assert.equal((await get(0)).meet.invite,r.invite);
    assert.equal((await get(0)).meet.mine,false);
    assert.equal((await get(0)).meet.joinedRoom,null);
    const rival=await api(0,'tripOpen');
    await rejected(change(0,first,'meet',{room:rival.room}),'closed');
    const link=(await get(0)).code;
    checkPublic(await c(3,'preview',{code:link}),r.invite,r.room,link,guest.ref);
    await api(0,'tripJoin',{invite:r.invite});
    assert.equal((await get(1)).meet.count,2);
    assert.equal((await get(0)).meet.joinedRoom,r.room);
    first=(await change(1,first,'unmeet')).clan;
    assert.equal(first.meet,null);
    first=(await change(1,first,'meet',{room:r.room})).clan;
    const replacement=await api(1,'tripOpen');
    assert.equal((await get(0)).meet,null);
    first=(await change(1,first,'meet',{room:replacement.room})).clan;
    await api(1,'tripLeave',{room:replacement.room});
    assert.equal((await get(0)).meet,null);
    const exp=await api(1,'tripOpen');
    first=(await change(1,first,'meet',{room:exp.room})).clan;
    await sql`UPDATE kb_trips SET expires=now()-interval '1 minute' WHERE room=${exp.room}`;
    assert.equal((await get(0)).meet,null);
  });
  await t.test('Two real mission clients, concurrent ending and retry earn once each',async()=>{
    const {room,invite}=await api(0,'tripOpen');
    await api(1,'tripJoin',{invite});
    const seats=[],seq=[1,1];
    let g;
    async function sync(i,op,action,position=[],extra={}){
      const [x=0,z=0]=position,stamp=++seq[i];
      const command=op?{deal:{id:g?.id,phase:g?.phase,rev:g?.rev||0,op,action,
        ...(op==='offer'?{key:action}:{})},actionSeq:stamp}:{};
      const r=await api(i,'tripSync',{room,seat:seats[i],pose:{x,z,a:0,car:-1,seq:stamp},...command,...extra});
      seats[i]=r.me;g=r.deal;return r;
    }
    await sync(0,'offer','signal');await sync(1,'join');await sync(0,'start');
    const tower=[101.25,92.3];
    await sync(0,'do','start',tower);
    await sync(1,'do','sample1',[105.2,89.8]);
    await sync(0,'do','sample0',[98.3,87.6]);
    await sync(0,'do','sample2',[101.7,97.3]);
    for(let i=0;i<3;i++)await sync(i%2,'do','dial'+i+g.tones[i],tower);
    await sync(0,'do','find',g.source?[-445,-924]:[-182,21.54]);
    await Promise.all([sync(0,'do','vote1',tower),sync(1,'do','vote0',tower)]);
    await sync(0);
    await Promise.all([sync(0,'do','air',tower),sync(1,'do','air',tower)]);
    assert.equal(g.status,'done');
    const retry=await sync(0,'do','air',tower,{actionSeq:seq[0]});
    assert.equal(retry.dedup,true);
    first=await get(0);
    assert.equal(first.balance,200);
    assert.deepEqual(first.members.map(m=>m.points),[1,1]);
    assert.equal(first.points,2);
  });
  await t.test('Chief only, parallel purchases, immutable inventory and private wallet',async()=>{
    await rejected(change(1,first,'buy',{sku:'awning'}),'chief');
    const buy=()=>change(0,first,'buy',{sku:'awning'});
    assert.equal(fulfilled(await Promise.allSettled([buy(),buy()])),1);
    await rejected(buy(),'conflict');
    first=await get(0);
    assert.deepEqual(first.owned,['starter','awning']);
    assert.equal(first.balance,0);
    await wins(0,'race',8);
    await wins(0,'race');
    assert.equal((await get(1)).balance,300);
    await rejected(buy(),'declined');
    await wins(1,'race',2);
    const attempts=await Promise.allSettled(['tea','car3'].map(sku=>change(0,first,'buy',{sku})));
    assert.equal(fulfilled(attempts),1);
    first=await get(0);
    assert.equal(first.owned.length,3);
    assert.equal(first.balance,first.owned.includes('tea')?100:0);
    assert.deepEqual(await purse(),before);
  });
  await t.test('Handover, kick, detached organizer, caps survive changing membership',async()=>{
    const old=first.code;
    first=(await change(0,first,'promote',{ref:guest.ref})).clan;
    assert.equal(first.members[0].name,'Игрок 1');
    assert.equal(first.code,undefined);
    await rejected(join(2,old),'closed');
    await rejected(change(0,first,'rotate'),'chief');
    const {room}=await api(0,'tripOpen');
    first=(await change(0,first,'meet',{room})).clan;
    const link=(await get(1)).code;
    first=(await change(1,first,'kick',{ref:first.members[1].ref})).clan;
    assert.equal(first.count,1);
    assert.equal(first.meet,null);
    assert.equal(await get(0),null);
    await rejected(join(0,link),'closed');
    await wins(0,'derby');
    second=(await create(0,'Склон')).clan;
    await wins(0,'race',2);
    await wins(0,'village_signal',6);
    await wins(0,'derby');
    second=await get(0);
    assert.equal(second.points,3); // 0 more races, two remaining missions, one derby.
    assert.equal(second.balance,300);
    assert.equal(second.rank,2);
    assert.equal((await get(1)).points,7);
    await change(0,second,'leave');
    assert.equal(await get(0),null);
    await rejected(join(2,second.code),'closed');
    first=(await get(1));
    await join(0,first.code);
    await wins(0,'village_signal');
    assert.equal((await get(0)).points,7);
    assert.equal((await get(0)).members[1].points,4);
  });
  await t.test('One membership per user across concurrent joins and admission cap',async()=>{
    second=(await create(2)).clan;
    const both=await Promise.allSettled([join(3,first.code),join(3,second.code)]);
    assert.equal(fulfilled(both),1);
    const burst=await Promise.allSettled(Array.from({length:15},(_,j)=>join(j+4,second.code)));
    assert.equal(fulfilled(burst),11-Number((await get(3)).id===second.id));
    second=await get(2);
    assert.equal(second.count,12);
    assert.equal(second.members.length,12);
    assert.equal(new Set(second.members.map(m=>m.ref)).size,12);
    assert.equal((await c(100,'preview',{code:second.code})).preview.full,true);
    await rejected(join(100,second.code),'full');
    assert.equal((await sql`SELECT count(*)::int n FROM kb_clan_members WHERE uid=${uid(3)}`)[0].n,1);
  });
  await t.test('Monday 00:00 Moscow, persistent treasury and a stable previous podium',async()=>{
    const real=Date.now;
    const {until,clan:old}=await c(1);
    try{
      Date.now=()=>until-1;
      assert.equal((await get(1)).rank,1);
      Date.now=()=>until;
      const next=await get(1);
      assert.equal(new Date(until).getUTCDay(),0);
      assert.equal(new Date(until).getUTCHours(),21);
      assert.equal(next.points,0);
      assert.equal(next.lastRank,1);
      assert.equal(next.balance,old.balance);
      assert.deepEqual(next.owned,old.owned);
      await wins(2,'race',1,week+1);
      await wins(0,'race',2,week+1);
      assert.equal((await get(1)).points,2);
      assert.equal((await get(1)).balance,old.balance+200);
      assert.equal((await get(1)).lastRank,1);
      assert.equal((await get(2)).rank,2);
      assert.equal((await get(2)).lastRank,null);
    }finally{Date.now=real}
  });
  await t.test('Sunday stamps follow Moscow midnight, the rotating event and stay in the club',async()=>{
    await create(82,'Серебряный двор');
    for(let i=0;i<4;i++){
      const k=week-8+i,mode='village_'+['festival','derby','rescue','case'][(k+1)%4];
      await wins(82,mode,1,k);
      const setDate=seconds=>sql`UPDATE kb_clan_credits SET earned=to_timestamp(${seconds}::bigint)
        WHERE season=${k} AND uid=${uid(82)}`;
      await setDate((k+1)*604800+248399);
      assert.equal((await get(82)).sunday.length,i);
      await setDate((k+1)*604800+334800);
      assert.equal((await get(82)).sunday.length,i);
      await setDate((k+1)*604800+248400);
      assert.equal((await get(82)).sunday.length,i+1);
    }
    assert.equal((await get(82)).points,0);
  });
  await t.test('Rank outside the public top twenty is still visible to its own members',async()=>{
    for(let i=100;i<122;i++)await create(i,'Квартал '+i);
    const r=await c(121,'standings');
    assert.equal(r.standings.length,20);
    assert(r.clan.rank>20);
    assert(!r.standings.some(s=>s.id===r.clan.id));
    checkPublic(await c(99,'standings'),first.code,second.code);
  });
});
