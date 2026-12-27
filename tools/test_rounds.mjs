import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {pair} from '../server/rounds.mjs';

const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const pose={x:-8,z:9,a:0,car:-1};
const call=(id,op,opts={})=>play(sql,{id,name:id},{op,pose,...opts});
const clock=Date.now;
try{
  // Keep all simulated victories in one cup week, including when the
  // suite is run just before midnight on Sunday in the village.
  let now=Date.UTC(2026,11,22,9),d,positions,id;
  Date.now=()=>now;
  await schema(sql);
  for(const id of ['a','b','c','d'])await call(id,'load');
  const {room,invite,me:a}=await call('a','tripOpen');
  const {me:b}=await call('b','tripJoin',{invite});
  const {me:c}=await call('c','tripJoin',{invite});
  const {me:fourth}=await call('d','tripJoin',{invite});
  const send=async(who,action='',patch={},mode)=>{
    const seat=who===a?'a':who===b?'b':who===fourth?'d':'c';
    positions[seat]={...positions[seat],...patch};
    const r=await call(seat,'tripSync',{room,pose:positions[seat],duel:{action,id,mode}});
    return d=r.duel;
  };
  async function start(k,players=2){
    positions={a:pose,b:pose,c:pose,d:pose};
    await send(a,'open',{},k);
    assert.equal(d.mode,k);id=d.id;
    if(players>1)await send(b,'join');
    if(players>2)await send(c,'join');
    if(players===4)await send(fourth,'join');
    if(pair(k)){await send('c','join');assert.equal(d.members.length,2)}
    await send(a,'go');assert.equal(d.phase,'grid');
    for(const uid of [a,b,c,fourth].slice(0,players)){
      const [x,z,angle,car]=d.grid[uid];
      await send(uid,'ready',{x,z,a:angle,car,travelSpeed:0,...(k==='Nav'&&uid===b?{ride:a}:{})});
    }
    assert.equal(d.phase,'live');assert.equal(d.lead,a);
    now=d.start+2000;
    await send(players>1?b:a);
  }
  const at=([x,z])=>({x,z});
  const end=(reason,winner)=>{
    assert.equal(d.phase,'done');assert.equal(d.reason,reason);
    if(winner)assert(d.victors.includes(winner));
    console.log(d.mode,reason,'OK');
  };
  await start('Tag');
  await send(a,'',{x:-202.5,z:-8,travelSpeed:6});
  assert.equal(d.it,b);
  now+=1900;await send(b);await send(a);
  assert.equal(d.it,b,'stationary touching must not re-tag');
  while(now<d.until){now=Math.min(now+10000,d.until);await send(a);await send(b)}
  end('tag',a);
  const cup=async()=> (await call('a','tripCup',{room})).scores;
  assert.equal((await cup()).find(p=>p.pid===a).points,1);
  await send(b);assert.equal((await cup())[0].points,1);
  await start('Tag',3);
  await send(a,'quit');
  assert.equal(d.phase,'live');assert.equal(d.it,b);assert.deepEqual(d.members,[b,c]);
  assert.equal(d.until-d.start,60000);
  await send(c,'quit');assert.equal(d.winner,b);
  assert.equal((await cup()).find(p=>p.pid===b).points,0,'quit is not a win');
  await start('Derby');
  for(let i=0;i<3;i++){
    now+=700;await send(b);await send(a,'',{x:-211,z:-8,velocity:[7,0]});
    await send(a,'',{x:-202,z:-8});assert.equal(d.score[b],i+1);
  }
  end('metal',a);
  await start('Nav');
  for(let i=0;i<6;i++){
    now+=3000;const xy=at(d.course[i]);
    await send(a,'',xy);assert.equal(d.phaseNo,i);
    await send(b,'forward',xy);await send(a,'',xy);
  }
  end('nav',b);assert.equal(d.victors.length,2);
  for(const k of ['Trail','Guest']){
    await start(k);await send(a,'mark');assert.equal(d.score[a],0);
    for(const q of d.course){
      now+=3000;await send(a,'mark',at(q));
    }
    end(k==='Trail'?'photo':'guests',a);
  }
  await start('Crown');
  const roof={x:108,z:111.6,walk:[3.04,0]};
  await send(a,'',roof);await send(b,'',roof);
  now+=400;await send(a);assert.equal(d.score[a],0);
  await send(b,'',{x:104});
  for(let i=0;i<15;i++){now+=400;await send(a)}
  end('crown',a);
  for(const k of ['Shadow','Spy','Mask']){
    await start(k);await send(a,'find',{x:-9,z:14});
    assert.equal(d.phase,'live');
    now+=9000;await send(b);
    await send(a,'hint');assert(d.tip);
    if(k==='Shadow'){now+=4400;await send(b);await send(a,'find');end('found',a);continue}
    for(let i=0;i<3;i++){now+=1200;await send(a);await send(b,'mark',at(d.course[i]))}
    end(k==='Mask'?'joke':'fooled',b);
  }
  for(const action of ['trust','doubt']){
    await start('Kin');
    await send(b,action,at(d.course[0]));assert.equal(d.phaseNo,0);
    for(let i=0;i<4;i++){now+=850;await send(i%2?b:a,action,at(d.course[i]))}
    end(action==='trust'?'returned':'keeper',a);
  }
  const results=await cup();
  assert.equal(results.length,4);assert(!results.some(p=>p.uid));
  assert.equal(results[0].results.Kin,2);assert.equal(results[1].results.Kin,2);
  assert.deepEqual(results[2].results,{});
  assert.equal((await call('guest','tripCup',{room})).scores.length,0);
  for(const k of ['Tag','Derby','Trail','Guest','Crown']){
    await start(k,4);
    assert.equal(d.members.length,4);
    if(k==='Tag'){
      while(now<d.until){now=Math.min(now+9000,d.until);for(const who of [a,b,c,fourth])await send(who)}
      end('tag',fourth);assert.equal(d.victors.length,3);
    }else if(k==='Derby'){
      for(let i=0;i<3;i++){
        now+=2100;
        for(const uid of [a,b,c])await send(uid,'',{x:-238,z:12});
      }
      end('metal',fourth);
    }else if(k==='Crown'){
      await send(fourth,'',roof);
      for(let i=0;i<15;i++){now+=400;await send(fourth)}
      end('crown',fourth);
    }else{
      for(const q of d.course){now+=980;await send(fourth,'mark',at(q))}
      end(k==='Trail'?'photo':'guests',fourth);
    }
    const check=d.rev;
    for(const who of [a,b,c,fourth]){
      await send(who);assert.equal(d.rev,check);
      assert(d.victors.includes(fourth));
    }
  }
  for(let i=0;i<3;i++){
    await start('Kin');
    for(let j=0;j<4;j++){now+=850;await send(j%2?b:a,'trust',at(d.course[j]))}
  }
  const capped=(await cup()).find(p=>p.pid===a);
  assert.equal(capped.results.Kin,5);
  assert.equal(capped.points,Object.values(capped.results).reduce((s,n)=>s+Math.min(3,n),0));
  console.log('Four-player rounds, same final revision on all seats and per-mode weekly limit OK');
  for(const count of [1,4]){
    const drivers=[a,b,c,fourth].slice(0,count),driver=drivers.at(-1);
    const before=(await cup()).find(p=>p.pid===driver).points;
    await start('Night',count);
    assert.equal(d.practice,count===1);
    assert.equal(d.grid[driver][3],10);
    assert.equal(d.course.length,12);
    await send(driver,'reset');
    await send(driver,'',at(d.course[0]));
    assert.equal(d.score[driver],0,'recovery locks gate credit');
    now+=2550;
    for(const [i,q] of d.course.entries()){
      now+=1050;
      if(i%5===0)for(const id of drivers.slice(0,-1))await send(id);
      await send(driver,'',at(q));
      assert.equal(d.score[driver],i+1);
    }
    end('nightFinish',driver);
    if(count===1){
      await send(a,'again');id=d.id;
      await send(a,'go');assert.equal(d.lead,a);
      await send(a,'quit');
    }
    await start('Slide',count);
    assert.equal(d.grid[driver][3],0);
    const arc=i=>({x:d.center[0]+8*Math.cos(i*.2),z:d.center[1]+8*Math.sin(i*.2),
      a:i*.2+1.98,velocity:[7,-3],travelSpeed:7,sliding:true});
    for(let i=0;i<5;i++){now+=200;await send(driver,'',arc(0))}
    assert.equal(d.score[driver],0,'no drift while stationary');
    for(let i=1;i<=16;i++){now+=200;await send(driver,'',arc(i))}
    assert.equal(d.slides[driver].multi,3);
    assert(d.best[driver]>=150);
    const points=d.score[driver];
    now+=250;await send(driver,'',{...arc(17),sliding:false});assert.equal(d.score[driver],points);
    now+=250;await send(driver,'',{x:-246,z:-8});
    assert(d.recovery[driver]);assert(!d.slides[driver]);
    const [x,z]=d.grid[driver];
    await send(driver,'',{x,z,velocity:[0,0],travelSpeed:0});
    while(now<d.until){
      now=Math.min(now+7200,d.until);
      for(const id of drivers)await send(id);
    }
    end('drift',driver);
    const after=(await cup()).find(p=>p.pid===driver);
    assert.equal(after.points-before,count===1?0:2);
  }
  await start('Slide');
  while(now<d.until){now=Math.min(now+9000,d.until);await send(a);await send(b)}
  end('draw');assert.equal(d.winner,null);
  console.log('Night solo, rematch, four drivers, drift combo, arena reset, tie and cup eligibility OK');
  const until=(await call('a','tripCup',{room})).until;
  now=until;assert((await cup()).every(p=>p.points===0));
  console.log('Weekly cup rules, distinct results, co-op, privacy and Monday rollover OK');
}finally{Date.now=clock;await db.close()}
