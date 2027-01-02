// Local PostgreSQL only, deterministic server clock. No remote API or wallet.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {CupRoutes} from '../server/cup_routes.mjs';

const db=new PGlite(),clock=Date.now,roads=RaceSpec.tracks(CupRoutes,MayakTrack);
let now=clock(),seq=now,serial=7705101000,queries=0;
const sql=async(parts,...args)=>{
  queries++;
  return (await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
};
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
const base={x:2,z:3,a:0,speed:0,car:1,kit:2**47,livery:3};
const call=(u,op,body,query=sql)=>play(query,{id:u.id,name:'RealName'+u.id},{op,...body});
async function enter(){
  const id=String(++serial);
  const data=await call({id},'live',{action:'enter',pose:base,consent:true,seq:++seq});
  return {id,seat:data.seat,name:data.name,at:now};
}
async function village(u,pose=base){
  u.at=now;return call(u,'live',{action:'sync',seq:++seq,seat:u.seat,pose});
}
async function advance(ms,...drivers){
  now+=ms;
  for(const u of drivers)if(now-u.at>=7000)await village(u);
}
const request=(u,action,id,fields={},query)=>call(u,'liveRace',{action,id,seq:++seq,seat:u.seat,...fields},query);
const race=async(...args)=>(await request(...args)).race;
const sync=(u,r,extra)=>race(u,'sync',r.id,extra);
const member=(r,u)=>r.members.find(m=>m.pid===u.seat);
const poseAt=(r,m,side=0,car=1)=>{
  const [x,z,a]=roads[r.route].at(m,side);return {x,z,a,car,speed:21};
};
const reject=(job,message)=>assert.rejects(job,{message});
const verify=r=>{
  assert(!/RealName|7705101|"uid"|"seat"|"room"|"laps"|"invites?"|"code"|"pass"|"cash"|"reward"/.test(JSON.stringify(r)));
};
async function group(n=2,route=1){
  now+=500000;const players=[];
  for(let i=0;i<n;i++)players.push(await enter());
  const [a,b]=players;
  let r=await race(a,'create',null,{route,car:1});
  for(const p of players.slice(1))r=await race(p,'join',r.id,{car:1});
  return {a,b,r,players};
}
async function started(route=1){
  const {a,b,r}=await group(2,route);
  await race(a,'start',r.id);
  await sync(a,r,{ready:true});
  const grid=await sync(b,r,{ready:true});
  assert.equal(grid.startAt,now+8000);
  await advance(8000,a,b);
  const live=await sync(a,r);assert.equal(live.phase,'live');await sync(b,r);
  return {a,b,r:live};
}

test('A current public seat and an allowed car are mandatory. Public sync remains one SQL request',async()=>{
  const a=await enter(),b=await enter();
  await reject(race(b,'create',null,{seat:a.seat,route:1,car:2}),'closed');
  await reject(race(a,'create',null,{route:4,car:1}),'invalid');
  await reject(race(a,'create',null,{route:1,car:12}),'car');
  const r=await race(a,'create',null,{route:3,car:2});
  assert.equal(r.members[0].name,a.name);verify(r);
  const n=queries,v=await village(b);assert.equal(queries,n+1);
  assert.deepEqual(v.race,{id:r.id,route:3,phase:'lobby',count:1,joined:false,organizer:a.seat});
  assert.equal(v.peers[0].livery,3);assert.equal(v.peers[0].kit,2**47);
  await village(a,{...base,livery:4,kit:2**48});
  const p=(await village(b)).peers[0];assert.equal(p.kit,0);assert.equal(p.livery,0);
  assert.equal((await sync(b,r)).members.length,1);
  await reject(race(a,'start',r.id),'few');await reject(race(b,'start',r.id),'host');
  await reject(race(b,'create',null,{route:1,car:1}),'already');
  await call(a,'social',{action:'policy',policy:'hidden'});
  await reject(sync(a,r),'closed');assert.equal(await sync(b,r),null);
});
test('Concurrent joins, one public pool, shared grid, no observers driving, cancelled and old commands',async()=>{
  const {a,r}=await group(1),others=[];
  for(let i=0;i<12;i++)others.push(await enter());
  const outside=others.pop(),[b,c]=others;
  await Promise.all(others.map((u,i)=>race(u,'join',r.id,{car:i})));
  const all=await sync(a,r);assert.equal(all.members.length,12);
  assert.equal(new Set(all.members.map(v=>v.name)).size,12);
  assert.equal((await village(a)).race.count,12);
  assert.equal((await sync(outside,r)).members.length,12);assert.equal((await village(outside)).race.id,r.id);
  await reject(race(outside,'join',r.id,{car:1}),'busy');
  await reject(race(outside,'create',null,{route:1,car:3}),'already');
  const old=++seq;
  const left=await race(a,'leave',r.id);
  assert.equal(left.members.length,11);assert.notEqual(left.host,a.seat);
  const stale=await race(a,'join',r.id,{car:1,seq:old});assert(!member(stale,a));
  const host=others.find(p=>p.seat===left.host);
  const grid=await race(host,'start',r.id);
  assert.equal(grid.phase,'grid');assert.equal(grid.startAt,0);
  assert.deepEqual(grid.members.map(p=>p.slot).sort((x,y)=>x-y),Array.from({length:11},(_,i)=>i));
  for(const m of grid.members)assert.equal(m.m,3+Math.floor(m.slot/2)*7.2);
  await reject(race(a,'join',r.id,{car:2}),'started');
  await Promise.all(others.map(p=>sync(p,r,{ready:true})));
  const x=await sync(b,r),y=await sync(c,r);
  assert.equal(x.startAt,now+8000);assert.deepEqual(x,y);
  await advance(8000,...others);
  await Promise.all(others.map(p=>sync(p,r)));
  const running=await sync(host,r);
  assert.equal(running.phase,'live');verify(running);
  await advance(400,...others);
  await Promise.all(others.map(p=>{
    const m=member(running,p);
    return sync(p,r,{pose:poseAt(r,m.m+5,0,m.car)});
  }));
  const tick=await sync(host,r);
  for(const p of others)assert(absDiff(member(tick,p).m,member(running,p).m+5)<.2);
});
const absDiff=(a,b)=>Math.abs(a-b);
test('Loading grace excludes a missing driver and starts a single countdown shared with late observers',async()=>{
  const {a,b,r,players}=await group(3);
  await race(a,'start',r.id);
  for(let i=0;i<5;i++){
    await advance(9000,...players);
    for(const p of players)await sync(p,r,{ready:p!==a});
  }
  const grid=await sync(b,r);
  assert.equal(grid.startAt,now+8000);assert.equal(grid.host,b.seat);
  assert.equal(grid.members.length,2);assert(!member(grid,a));
  const early=await sync(b,r,{pose:poseAt(r,300)});assert.equal(member(early,b).m,member(grid,b).m);
  await advance(8000,...players);
  assert.equal((await sync(a,r)).phase,'live');
  const x=await race(b,'leave',r.id);assert.equal(x.phase,'done');assert.equal(x.winner,players[2].seat);
});
test('Blocking a racer hides both directions, retains other racers and prevents a spectator from joining',async()=>{
  const {a,b,r,players}=await group(3),c=players[2];
  await call(a,'live',{action:'block',seat:a.seat,peer:b.seat});
  const x=await sync(b,r);assert(!member(x,a));assert.equal(x.host,b.seat);
  assert.equal((await village(a)).race,null);
  assert.equal(await sync(a,r),null);await reject(race(a,'join',r.id,{car:1}),'private');
  const y=await sync(c,r);assert.equal(y.members.length,2);assert.equal(y.host,x.host);
});
test('Delayed or forged progress, off-road teleport and manual reset cannot manufacture metres or a finish',async()=>{
  const {a,b,r}=await started();
  const early=++seq;await advance(600);
  const good=await sync(a,r,{pose:poseAt(r,13),finish:1,m:100000,winner:a.seat});
  const before=member(good,a);assert(absDiff(before.m,13)<.1);assert(!before.finish);
  const stale=await sync(a,r,{seq:early,pose:poseAt(r,2)});assert.deepEqual(member(stale,a),before);
  await reject(sync(a,r,{pose:poseAt(r,22,0,2)}),'car');
  const edge=await sync(a,r,{pose:poseAt(r,roads[r.route].length+1)});
  assert.equal(member(edge,a).m,before.m);
  await advance(920);const reset=await sync(a,r,{pose:poseAt(r,400)});
  assert.equal(member(reset,a).back,1);assert.equal(member(reset,a).m,before.m);
  const retry=await race(a,'reset',r.id);assert.equal(member(retry,a).back,1);
  await advance(1300);const manual=await race(a,'reset',r.id);assert.equal(member(manual,a).back,2);
  await advance(1500);const back=await sync(a,r,{pose:poseAt(r,22)});
  assert(absDiff(member(back,a).m,22)<.1);assert.equal(member(back,a).back,2);
  assert(!member(back,b).finish);
});
test('All four tracks are finishable on the actual road. Result, next heat and previous finish packets stay isolated',async()=>{
  for(let route=0;route<4;route++){
    const {a,b,r}=await started(route),road=roads[route];
    for(let m=10;m<road.length;m+=9){
      await advance(500,a,b);
      const s=await sync(a,r,{pose:poseAt(r,m)});
      assert.equal(member(s,a).back,0,'route '+route+', metre '+m);
      if(route===3)await sync(b,r,{pose:poseAt(r,m)});
      else if(m%90===10)await sync(b,r);
    }
    await advance(500,a,b);
    if(route===3){
      await Promise.all([a,b].map(u=>sync(u,r,{pose:poseAt(r,road.length+.25)})));
      const [x,y]=await Promise.all([sync(a,r),sync(b,r)]);
      assert.deepEqual(x,y);assert.equal(x.phase,'done');
      assert(x.members.every(v=>v.finish>r.startAt));
      assert.equal(x.winner,x.members.find(p=>p.slot===0).pid);
      const [winner]=await sql`SELECT victories,equestrian FROM kb_live WHERE seat=${x.winner}`;
      assert.deepEqual(winner,{victories:1,equestrian:0});
      continue;
    }
    const crossing=await sync(a,r,{pose:poseAt(r,road.length+.08)});
    assert(member(crossing,a).finish>r.startAt);assert.equal(crossing.phase,'live');
    if(route===1){
      const left=await race(a,'leave',r.id);assert(member(left,a).left);assert.equal(left.phase,'live');
      assert.equal((await village(a)).race.joined,false);
      assert.equal(member(await sync(b,r),a).finish,member(crossing,a).finish);
      await call(a,'social',{action:'policy',policy:'hidden'});
      const hidden=await sync(b,r);assert(!JSON.stringify(hidden).includes(a.seat));assert(!JSON.stringify(hidden).includes(a.name));
      for(let i=0;i<3;i++){await advance(10100,b);await sync(b,r)}
      const over=await sync(b,r);assert.equal(over.phase,'done');
      const winner=over.members.find(p=>p.pid===over.winner);
      assert(winner.left);assert.equal(winner.finish,member(crossing,a).finish);
      assert.notEqual(winner.pid,a.seat);assert.notEqual(winner.name,a.name);
      await advance(44000,b);assert.equal((await sync(b,r)).winner,over.winner);
      await advance(1001,b);assert.equal(await sync(b,r),null);continue;
    }
    const done=await race(b,'leave',r.id);assert.equal(done.phase,'done');assert.equal(done.winner,a.seat);
    if(route===2){
      await race(a,'leave',r.id);
      const result=await sync(b,r);assert.equal(result.winner,a.seat);assert(member(result,a).left);
    }
    const created=await race(b,'create',null,{route,car:1});
    assert.notEqual(created.id,r.id);assert.equal(await sync(a,r),null);assert.equal((await sync(b,created)).phase,'lobby');
  }
});
test('Chord across a switchback and repeated same-clock moves do not generate race progress',async()=>{
  const {a,r}=await started(0);
  await advance(350);const x=await sync(a,r,{pose:poseAt(r,8)});
  assert(absDiff(member(x,a).m,8)<.1);
  await advance(2100);const blocked=await sync(a,r,{pose:poseAt(r,54)});
  assert.equal(member(blocked,a).m,member(x,a).m);
  const good=await sync(a,r,{pose:poseAt(r,9)});assert(absDiff(member(good,a).m,9)<.1);
  for(let m=10;m<23;m++){
    const t=await sync(a,r,{pose:poseAt(r,m)});assert(member(t,a).m<=12.01);
  }
});
test('Disconnected organiser hands off. Missing race heartbeats are not sustained by mere public presence',async()=>{
  const {a,b,r}=await group(2);
  await advance(11000,a,b);await sync(b,r);
  await advance(9500,a,b);const after=await sync(b,r);
  assert.equal(after.host,b.seat);assert.equal(after.members.length,1);
  assert(!member(after,a));assert.equal(after.phase,'lobby');
  await race(a,'join',r.id,{car:3});await race(b,'start',r.id);
  for(let i=0;i<5;i++){await advance(9100,a,b);await sync(a,r);await sync(b,r,{ready:true})}
  assert.equal((await sync(b,r)).phase,'lobby');
});
test('The clock closes a timed-out race without inventing a winner. An inactive pool never resurrects it',async()=>{
  const {a,b,r}=await started();
  for(let i=0;i<30;i++){
    await advance(12000,a,b);await sync(a,r);await sync(b,r);
  }
  const done=await sync(b,r);assert.equal(done.phase,'done');assert.equal(done.winner,null);
  assert(done.members.every(m=>!m.finish));assert.equal(done.until,r.until+45000);
  await advance(46000,a,b);assert.equal((await village(a)).race,null);assert.equal(await sync(a,r),null);
  const x=await race(a,'create',null,{car:1,route:0});
  await advance(20500,a,b);assert.equal(await sync(b,x),null);
});
test('Lobby changes preserve the grid and apply each driver’s own validated build',async()=>{
  const {a,b,r}=await group();
  const build=[1,0,3,3],trim=[4,2,2**46];
  await reject(race(b,'join',r.id,{car:3,build:[3,3,3,3]}),'build');
  await reject(race(b,'join',r.id,{car:3,trim:[4,0,2**48]}),'build');
  await sync(b,r,{tuning:true});
  await reject(race(a,'start',r.id),'tuning');
  const joined=await race(b,'join',r.id,{car:3,build,trim});
  assert.equal(joined.members.length,2);
  assert.equal(member(joined,b).slot,member(r,b).slot);
  assert.deepEqual(member(joined,b).trim,trim);
  const changed=await race(a,'join',r.id,{car:7,build:[3,2,0,0]});
  assert.equal(member(changed,b).car,3);
  assert(!member(changed,b).trim&&!member(changed,b).build);
  assert.deepEqual(member(await sync(b,r),b).build,build);
  await race(a,'start',r.id);
  await reject(race(b,'join',r.id,{car:4}),'started');
  await sync(a,r,{ready:true});await sync(b,r,{ready:true});
  await advance(8200,a,b);
  const boost=(u,car,shot)=>race(u,'nitro',r.id,{pose:poseAt(r,4,0,car),shot}).then(s=>member(s,u).fuel);
  assert.equal(await boost(a,7,1),undefined);
  assert.equal((await boost(b,3,1)).used,1);
  await advance(7100,a,b);
  assert.equal((await boost(b,3,2)).used,2);
});
test('Public boost is per-seat, rechargeable, sequenced and blocked during a reset',async()=>{
  const {a,b,r}=await started();
  const fire=(shot,speed=10)=>race(a,'nitro',r.id,{pose:{...poseAt(r,4),speed},shot}).then(x=>member(x,a).fuel);
  await advance(300,a,b);
  assert.equal(await fire(1,0),undefined);
  const f=await fire(1);assert.equal(f.used,1);assert.equal(f.at,now);
  assert.equal(member(await sync(b,r),a).fuel,undefined);
  await advance(7500,a,b);await sync(b,r);
  assert.deepEqual(await fire(2),f);
  await advance(6500,a,b);await sync(b,r);
  assert.deepEqual(await fire(1),f);
  assert.deepEqual(await fire(3),f);
  assert.equal((await fire(2)).used,2);
  for(let i=0;i<2;i++){await advance(7100,a,b);await sync(b,r);await sync(a,r)}
  await race(a,'reset',r.id);
  assert.equal((await fire(3)).used,2);
  await advance(1200,a,b);
  assert.equal((await fire(3)).used,3);
});

test('Public night sprint: only the named visitor gets a call, another driver can help recruit, bots finish on the shared clock',async()=>{
  now+=600000;
  const a=await enter(),b=await enter(),c=await enter(),d=await enter();
  await reject(race(a,'create',null,{car:1,route:2,bots:4}),'invalid');
  await reject(race(a,'create',null,{car:1,route:2,to:'not_here'}),'absent');
  const r=await race(a,'create',null,{car:1,route:2,to:b.seat,night:true});
  assert.equal((await village(b)).race.from,a.seat);
  assert.equal((await village(c)).race.from,undefined);
  await reject(race(d,'call',r.id,{to:c.seat}),'private');
  await race(b,'join',r.id,{car:1});
  await reject(race(b,'bots',r.id,{bots:2}),'host');
  await race(b,'call',r.id,{to:c.seat});
  assert.equal((await village(c)).race.from,b.seat);
  await race(c,'join',r.id,{car:2});
  const field=await race(a,'bots',r.id,{bots:2});
  assert.equal(field.members.length,5);assert.equal(field.night,true);
  assert.equal(field.members.filter(x=>x.bot).length,2);
  assert.equal(new Set(field.members.map(x=>x.slot)).size,5);
  await race(a,'start',r.id);
  await reject(race(a,'call',r.id,{to:d.seat}),'started');
  for(const driver of [a,b,c])await sync(driver,r,{ready:true});
  await advance(12000,a,b,c);
  let u=await sync(a,r);
  assert.equal(u.phase,'live');assert(u.members.at(-1).m>20);
  assert.deepEqual(u.members.slice(-2),(await sync(b,r)).members.slice(-2));
  for(let i=0;i<36&&u.phase==='live';i++){
    await advance(10000,a,b,c);
    for(const driver of [a,b,c])u=await sync(driver,r);
  }
  assert.equal(u.phase,'done');
  assert.equal(u.winner,'pace0');assert.equal((await sync(a,r)).winner,u.winner);
});
test('A real entrant always takes precedence over a bot in a full field',async()=>{
  const {a,r}=await group(11);
  const x=await race(a,'bots',r.id,{bots:3});assert.equal(x.bots,1);
  const b=await enter();
  const full=await race(b,'join',r.id,{car:2});assert.equal(full.bots,0);assert.equal(full.members.length,12);
});

test('mounted heats use a shared clock, directions and gates, never a client finish or car',async()=>{
  for(const [route,path] of RaceSpec.bridle(MayakTrack).entries()){
    now+=500000;
    const a=await enter(),b=await enter(),options={route,horse:true,bots:1,coat:6,to:b.seat};
    await assert.rejects(race(a,'create',null,{...options,route:2}));
    let r=await race(a,'create',null,options);
    const invite=(await village(b)).race;
    assert.equal(invite.horse,true);assert.equal(invite.from,a.seat);
    await assert.rejects(race(b,'join',r.id,{car:1}));
    await assert.rejects(race(b,'join',r.id,{horse:true,coat:7}));
    r=await race(b,'join',r.id,{horse:true,coat:2});
    assert.equal(member(r,b).coat,2);assert.equal(member(r,a).coat,6);
    assert.equal(r.members.length,3);verify(r);
    await race(a,'start',r.id);await sync(b,r,{ready:true});
    r=await sync(a,r,{ready:true});assert.equal(r.startAt,now+8000);
    await advance(8000,a,b);
    r=await sync(a,r,{pose:poseAt(r,100),reins:{from:0,keys:'4'.repeat(100)}});
    assert.equal(member(r,a).m,0);
    await assert.rejects(sync(a,r,{reins:{from:0,keys:'9'}}));
    const s=RaceSpec.saddle(member(r,a).slot);
    for(let i=0;i<60&&r.phase!=='done';i++){
      const from=s.tick;
      let keys='';
      for(let j=0;j<40&&!s.time;j++){
        const d=(path.flags[s.passed]?.side||0)-s.side;
        const k=4+(Math.abs(d)>.34?Math.sign(d):0);
        keys+=k;RaceSpec.stride(path,s,k);
      }
      await advance(2000,a,b);
      r=await sync(a,r,{reins:{from,keys}});
      assert.equal(member(r,a).m,s.m);
      if(!i){
        r=await sync(a,r,{reins:{from,keys}});
        assert.equal(member(r,a).m,s.m);
      }
      r=await sync(b,r,{reins:{from:i*40,keys:'1'.repeat(40)}});
    }
    assert.equal(s.hits,path.flags.length);
    assert.equal(r.phase,'done');assert.equal(r.winner,a.seat);
    assert.equal(member(r,a).finish-r.startAt,s.time);
    const [winner]=await sql`SELECT victories,equestrian FROM kb_live WHERE seat=${r.winner}`;
    assert.deepEqual(winner,{victories:0,equestrian:1});
    assert.ok(member(r,b).finish>member(r,a).finish);
    verify(r);
  }
});

test('three friends survive 24s without either poll, replay only missing controls and agree at finish',async()=>{
  now+=500000;
  const path=RaceSpec.bridle(MayakTrack)[0],users=[await enter(),await enter(),await enter()];
  const [a,b,c]=users,options={route:0,horse:true,coat:2};
  let r=await race(a,'create',null,options);
  for(const p of [b,c])r=await race(p,'join',r.id,options);
  r=await race(a,'start',r.id);
  for(const p of users)r=await sync(p,r,{ready:true});
  await advance(8000,...users);
  const expected=users.map(p=>RaceSpec.saddle(member(r,p).slot));
  const moves=users.map((_,i)=>String(i+3).repeat(200)+'1'.repeat(900));
  now+=800;
  // A committed packet with a lost response will be sent again.
  await sync(a,r,{reins:{from:0,keys:moves[0].slice(0,16)}});
  now+=24000;
  await reject(sync(a,{id:'Z'.repeat(24)}),'closed');
  const frames=await Promise.all(users.map((p,i)=>sync(p,r,{reins:{from:0,keys:moves[i].slice(0,500)}})));
  for(const [i,p] of users.entries()){
    assert.equal(frames[i].members.length,3);
    const s=expected[i];
    for(let k=0;k<496;k++)RaceSpec.stride(path,s,+moves[i][k]);
    assert.deepEqual(member(frames[i],p).rider,s);
    await village(p);
  }
  for(let k=496;k<1100&&r.phase!=='done';k+=40){
    await advance(2000,...users);
    for(const [i,p] of users.entries()){
      const s=expected[i];
      for(const key of moves[i].slice(k,k+40))RaceSpec.stride(path,s,+key);
      r=await sync(p,r,{reins:{from:k,keys:moves[i].slice(k,k+40)}});
    }
  }
  assert.equal(r.phase,'done');
  for(const p of users){
    const result=await sync(p,r);
    assert.deepEqual(result.members.map(m=>m.finish-r.startAt),expected.map(s=>s.time));
    assert(expected.every(s=>s.time>0));
  }
});

test('six horse lanes, human priority, host migration and a delayed rider',async()=>{
  now+=500000;
  const riders=[];
  for(let i=0;i<7;i++)riders.push(await enter());
  const [host,b,c]=riders,choice={horse:true,coat:3};
  let r=await race(host,'create',null,{...choice,route:1,bots:3});
  for(const u of riders.slice(1,6))r=await race(u,'join',r.id,choice);
  assert.equal(r.members.length,6);assert(!r.members.some(u=>u.bot));
  assert.equal(new Set(r.members.map(u=>u.rider.side)).size,6);
  await reject(race(riders[6],'join',r.id,choice),'busy');
  await race(host,'leave',r.id);
  r=await race(b,'start',r.id);
  assert.equal(r.host,b.seat);
  for(const u of riders.slice(1,6))r=await sync(u,r,{ready:true});
  await advance(8000,...riders);
  await advance(7200,...riders);
  r=await sync(c,r,{reins:{from:0,keys:'4'.repeat(120)}});
  let s=member(r,c).rider;
  assert.equal(s.tick,120);
  const expected=RaceSpec.saddle(member(r,c).slot),path=RaceSpec.bridle(MayakTrack)[r.route];
  for(let i=0;i<120;i++)RaceSpec.stride(path,expected,4);
  assert.equal(s.m,expected.m);
  r=await sync(c,r,{reins:{from:120,keys:'4'.repeat(80)}});
  assert.equal(member(r,c).rider.tick,144);
  r=await race(b,'leave',r.id);
  assert(!member(r,b));assert.equal(r.host,c.seat);
  await assert.rejects(sync(c,r,{reins:{from:144,keys:'0'.repeat(RaceSpec.rideBuffer+1)}}));
});

test('a direct challenge is private until both consent, then either can see the same grid',async()=>{
  now+=500000;
  const a=await enter(),b=await enter(),c=await enter();
  const ask=()=>request(a,'invite',null,{to:b.seat,horse:true,route:0,coat:2});
  const {invite:i}=await ask();
  assert.equal((await ask()).invite.id,i.id);
  assert.equal((await village(b)).invite.from,a.seat);
  assert.equal((await village(a)).invite.to,b.seat);
  assert.ok(!(await village(c)).invite);
  assert.ok(!(await village(a)).race);
  await reject(request(c,'accept',i.id,{coat:1}),'private');
  await reject(request(c,'invite',null,{to:b.seat,route:1,car:1}),'invited');
  const r=await race(b,'accept',i.id,{coat:1});
  verify(r);
  assert.equal(r.host,a.seat);
  assert.equal(r.members.length,2);
  assert.equal(member(r,a).coat,2);
  assert.equal(member(r,b).coat,1);
  assert.equal((await village(a)).race.joined,true);
  assert.ok(!(await village(b)).invite);
  assert.equal((await race(b,'accept',i.id,{coat:1})).members.length,2);
  assert.equal((await sync(a,r)).id,r.id);
  assert.equal((await race(a,'bots',r.id,{bots:2})).members.length,4);
  assert.equal((await race(a,'start',r.id)).phase,'grid');
});
test('rejection, cancellation and expiration leave the village free for a new event',async()=>{
  now+=500000;
  const a=await enter(),b=await enter();
  const ask=async()=>(await request(a,'invite',null,{to:b.seat,night:true,route:1,car:1})).invite.id;
  let id=await ask();
  await request(b,'decline',id);
  assert.ok((await village(a)).invite.declined);
  assert.ok(!(await village(b)).invite);
  await reject(ask(),'slow');
  await advance(8200,a,b);
  id=await ask();await request(a,'cancel',id);
  await reject(request(b,'accept',id,{car:1}),'expired');
  id=await ask();await advance(47000,a,b);
  await reject(request(b,'accept',id,{car:1}),'expired');
  assert.ok(!(await village(a)).race);
  const r=await race(b,'accept',await ask(),{car:1});
  assert.ok(r.night);
  assert.equal(r.members.length,2);
});

test('Cars retain validated bends through a four second gap and reject a shortcut',async()=>{
  const {a,b,r}=await started();
  const trace=Array.from({length:15},(_,i)=>{
    const {x,z}=poseAt(r,3+(i+1)*4.5,-1.48);
    return [4000-(i+1)*250,x,z];
  });
  await advance(4000,a,b);
  const end=poseAt(r,75,-1.48);
  const resumed=await sync(a,r,{pose:end,bends:trace});
  assert(Math.abs(member(resumed,a).m-75)<2,member(resumed,a).m);
  const bad=await sync(b,r,{pose:end,bends:[[3750,end.x,end.z]]});
  assert(member(bad,b).m<10);
  await reject(sync(a,r,{pose:end,bends:Array(26).fill([200,0,0])}),'invalid');
});

test('A late guest update on the centre line does not trigger a return or penalize the host',async()=>{
  const {a,b,r}=await started(2);
  for(let i=1;i<=18;i++){
    await advance(200-(i===5?185:0),a,b);
    const pose=poseAt(r,3+i*4.8);
    const host=member(await sync(a,r,{pose}),a);
    if(i===4)await advance(185);
    const guest=member(await sync(b,r,{pose}),b);
    assert.equal(guest.back,0);
    assert(Math.abs(guest.m-host.m)<.02);
    assert(Math.abs(guest.m-(3+i*4.8))<.02);
  }
  await advance(200);
  const outside=await sync(b,r,{pose:poseAt(r,95,8)});
  assert(member(outside,b).m<91);
  await advance(1100);
  const recovered=member(await sync(b,r,{pose:poseAt(r,113)}),b);
  assert.equal(recovered.back,0);
  assert(Math.abs(recovered.m-113)<.02);
});
test('Extra samples cannot mint time or hide an excursion across the verge',async()=>{
  const {a,b,r}=await started(2);
  const bends=Array.from({length:8},(_,k)=>[900-100*k,...roads[2].at(3+(k+1)*4).slice(0,2)]);
  await advance(1000);
  const fast=member(await sync(a,r,{pose:poseAt(r,39),bends}),a);
  assert.equal(fast.m,3);
  const verge=[500,...roads[2].at(12,8).slice(0,2)];
  assert.equal(member(await sync(b,r,{pose:poseAt(r,20),bends:[verge]}),b).m,3);
  await advance(1000);
  assert.equal(member(await sync(b,r,{pose:poseAt(r,160)}),b).back,1);
});
