import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';

const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const pose={x:59.596,z:-17.549,a:-2.574,car:-1,travelSpeed:0};
const call=(id,op,opts={})=>play(sql,{id,name:id},{op,pose,...opts});
const clock=Date.now;
try{
  await schema(sql);
  const names=['a','b','c','d'];
  for(const id of names)await call(id,'load');
  const {room,invite,me}=await call('a','tripOpen');
  const pid={a:me};
  for(const id of names.slice(1))pid[id]=(await call(id,'tripJoin',{invite})).me;
  let now=clock(),id;
  Date.now=()=>now;
  const send=(user,action,patch={},extra={})=>call(user,'tripSync',{room,pose:{...pose,...patch},duel:action?{id,action,...extra}:undefined});
  const open=async(mode,user='a')=>{
    const d=(await send(user,'open',{},{mode})).duel;
    assert.equal(d.phase,'invite');id=d.id;
    return d;
  };
  const drive=(d,user)=>{
    const [x,z,a,car]=d.grid[pid[user]];
    return {x,z,a,car,stolen:!!d.cop,patrolRide:car===7};
  };
  const grid=async(host='a')=>{
    const d=(await send(host,'go')).duel;
    assert.equal(d.phase,'grid');
    assert.equal((await send(host,'ready')).duel.ready.length,0);
    await Promise.all(names.filter(u=>d.members.includes(pid[u])).map(u=>send(u,'ready',drive(d,u))));
    const r=await send(host,null,drive(d,host));
    assert.equal(r.duel.phase,'live');
    assert.equal(r.duel.start,now+3500);
    assert(r.peers.every(p=>!('duel' in p)));
    return r.duel;
  };
  assert.equal((await open('cop')).cop,me);
  assert.equal((await send('a','go')).duel.phase,'invite');
  await send('b','join');
  assert.equal((await send('c','join')).duel.members.length,2);
  assert(!(await call('a','tripSync',{room,pose,chase:{action:'open'}})).chase);
  assert.equal((await send('b','go')).duel.phase,'invite');
  const cop=await grid(),a=drive(cop,'a'),b=drive(cop,'b');
  assert.equal(a.car,7);assert.equal(b.car,0);
  assert((await send('b',null,b)).peers.find(p=>p.pid===me).patrolRide);
  assert.deepEqual((await send('a','boost',a)).duel.boost,{});
  now=cop.start;
  assert.equal((await send('a','boost',a)).duel.boost[me],now);
  now+=400;
  assert.equal((await send('a','boost',a)).duel.boost[me],cop.start);
  const behind={...a,x:b.x+4,z:b.z+2};
  async function together(speed){
    now+=400;
    await send('a',null,behind);
    return (await send('b',null,{...b,travelSpeed:speed})).duel;
  }
  for(let j=0;j<5;j++)await together(0);
  assert.equal((await together(9)).lock,0);
  for(let j=0;j<3;j++)await together(0);
  now+=2100;
  assert.equal((await send('a',null,behind)).duel.lock,0);
  let result;
  for(let j=0;j<7;j++)result=await together(0);
  assert.equal(result.reason,'caught');assert.equal(result.winner,me);
  const rematch=(await send('b','again')).duel;
  assert.equal(rematch.cop,pid.b);
  assert.equal((await send('a','join')).duel.members.length,1,'late event ignored');
  id=rematch.id;
  await send('a','join');
  const two=await grid('b');
  for(now=two.start;now<=two.until;now+=10000){
    await send('a',null,drive(two,'a'));
    result=(await send('b',null,drive(two,'b'))).duel;
  }
  assert.equal(result.reason,'escaped');assert.equal(result.winner,me);
  assert.equal(result.end-result.start,120000);

  await open('race');
  await Promise.all(names.slice(1).map(u=>send(u,'join')));
  await send('a','chassis',{},{car:11,paint:0,stripe:1,kit:2**46,build:[3,2,1,0]});
  await send('a','chassis',{},{car:9,paint:1,stripe:2,build:[3,3,3,0]});
  await send('a','chassis',{},{car:9,paint:1,stripe:2,build:[0,0,0,1]});
  await send('b','chassis',{},{car:0,paint:0,stripe:0});
  await send('c','chassis',{},{car:12,paint:0,stripe:0});
  const race=await grid(),pos=drive(race,'a');
  assert.equal(race.members.length,4);assert.equal(pos.car,11);
  assert.equal(race.grid[pid.b][3],0);assert.equal(race.grid[pid.c][3],2);
  assert.equal(race.trim[me][2],2**46);
  assert.deepEqual(race.builds[me],[[3,2,1,0]]);
  assert.equal(race.places[me],0);
  now=race.start+2000;
  const at=i=>({...pos,x:race.gates[i][0],z:race.gates[i][1]});
  assert.deepEqual((await send('a',null,at(1))).duel.points,{});
  assert.equal((await send('d','quit')).duel.phase,'live');
  assert.equal((await send('c','quit')).duel.members.length,2);
  const first=(await send('a',null,at(0))).duel;
  assert.equal(first.points[me],1);assert.equal(first.places[me],1);
  const reset=(await send('a','reset',at(0))).duel;
  assert.equal(reset.recovery[me],now);
  now+=1500;
  assert.equal((await send('a',null,at(1))).duel.points[me],1);
  for(let i=1;i<race.gates.length;i++){
    now+=1800;
    await send('b',null,drive(race,'b'));
    result=(await send('a',null,at(i))).duel;
    assert.equal(result.points[me],i+1);
  }
  assert.equal(result.reason,'finish');assert.equal(result.winner,me);
  assert.equal((await send('b','quit')).duel.winner,me);
  await open('run');await send('b','join');
  const run=await grid();
  assert.equal(run.cop,pid.b);
  now+=17500;
  assert.equal((await send('a',null,drive(run,'a'))).duel.reason,'offline');
  console.log('Duel · roles, countdown, boosts, arrest, escape, rematch, four cars, dropout, gates, reset, finish, disconnect OK');
}finally{Date.now=clock;await db.close()}
