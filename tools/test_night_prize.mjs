import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {nightPrize} from '../server/night_prize.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {CupRoutes} from '../server/cup_routes.mjs';
import {NightRoad} from '../server/night_road.mjs';

const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const clock=Date.now;
let now=clock(),room,id,host,guest,current,ddl=0;
const worker=(parts,...values)=>{
  if(parts[0].includes('CREATE TABLE IF NOT EXISTS kb_night_prizes'))ddl++;
  return sql(parts,...values);
};
const idle={x:0,z:0,a:0,car:-1},pos=([x,z,a,car])=>({x,z,a,car});
const names={a:'Амина',b:'Мурад',c:'Расул'};
const call=(who,op,args={})=>play(worker,{id:who,name:names[who]},{pose:idle,...args,op});
const trophies=async who=>(await call(who,'nightList')).trophies;
const profile=who=>call(who,'load');
const route=1,course=RaceSpec.tracks(CupRoutes,MayakTrack)[route];
const opts=(car,paint=4)=>({car,paint,route,stake:0,stripe:3,kit:2**47+1,keys:true});
async function sync(who,action,args={},pose=idle){
  const duel=action?{action,id,stage:0,...args}:undefined;
  return current=(await call(who,'tripSync',{room,pose,duel})).duel;
}
async function start({model=11,paint=4,level,upgrade=false}={}){
  const lobby=await call('a','tripOpen');
  room=lobby.room;host=lobby.me;id=undefined;
  guest=level==null?(await call('b','tripJoin',{invite:lobby.invite})).me:undefined;
  // An old room arrives on a cold worker directly via tripSync.
  if(upgrade)await db.exec('DROP TABLE kb_night_prizes');
  id=(await sync('a','open',{mode:'Outlaw',winner:host,prize:opts(11)})).id;
  assert.equal(current.prize,undefined);
  if(guest)await sync('b','join');
  await sync('a','tune',opts(0));
  if(!guest)await sync('a','bots',{count:1,level});
  if(guest){
    await sync('b','sign',{...opts(model,paint),keys:1});
    assert(!current.signed.includes(guest));
    await sync('a','go',opts(0));
    assert.equal(current.phase,'invite');
    await sync('b','sign',opts(model,paint));
    assert(current.signed.includes(guest));
  }
  await sync('a','go',{...opts(0),keys:undefined});
  assert.equal(current.phase,'invite');
  await sync('a','go',opts(0));
  assert.equal(current.phase,'grid');
  assert.deepEqual(current.keys,current.members);
  await sync('a','ready',{},pos(current.grid[host]));
  if(guest)await sync('b','ready',{},pos(current.grid[guest]));
  assert.equal(current.phase,'live');
  now=current.start;
}
function carAt(pid,m){
  const block=NightRoad.plan(current,course).find(b=>b.kind==='block'&&Math.abs(m-b.m)<17);
  const side=block?block.open*2.4:0;
  return pos([...course.at(m,side),current.grid[pid][3]]);
}
async function drive(second=.7,leader='a'){
  for(let i=1;i*8<course.length;i++){
    now+=390;
    if(guest)await sync('b',null,{},carAt(guest,8*i*(leader==='a'?second:1)));
    await sync('a',null,{},carAt(host,8*i*(leader==='a'?1:second)));
  }
  assert(current.meters[leader==='a'?host:guest]>course.length-9,JSON.stringify([current.meters,current.rescues,current.finish]));
  assert.equal(current.phase,'live');
  now+=390;
}
const settle=(who='a')=>sync(who,null,{},carAt(who==='a'?host:guest,course.length+1));
try{
  Date.now=()=>now;
  await schema(sql);
  const initial={silver:246,bought:[],wins:[],highland:{own:[0],auto:0,paint:{0:1}}};
  for(const who of Object.keys(names)){
    assert.deepEqual((await profile(who)).trophies,[]);
    await call(who,'save',{rev:0,state:initial});
  }
  await start({upgrade:true});
  assert.equal(ddl,1);
  await assert.rejects(call('a','cupPay',{room,cup:id,stake:25,route,rev:1,car:0}));
  assert.deepEqual(await trophies('a'),[]);
  await sync('b','quit');
  assert.equal(current.reason,'concede');
  assert.equal(current.prize,undefined);
  assert.deepEqual(await trophies('a'),[]);

  await start();
  await drive();
  // Abort only the INSERT. The contested finish and ranking must roll back too.
  await db.exec('ALTER TABLE kb_night_prizes ADD CONSTRAINT fail_insert CHECK (false)');
  await assert.rejects(settle(),/fail_insert/);
  const [live]=await sql`SELECT players->owner->'duel'->>'phase' AS phase FROM kb_trips WHERE room=${room}`;
  assert.equal(live.phase,'live');
  assert.deepEqual(await trophies('a'),[]);
  await db.exec('ALTER TABLE kb_night_prizes DROP CONSTRAINT fail_insert');
  await Promise.all([settle(),settle()]);
  assert.equal(current.phase,'done');
  assert.equal(current.winner,host);
  assert.equal(current.end,now);
  const [earned]=await trophies('a');
  assert.deepEqual(earned,{contest:id,car:11,paint:4,stripe:3,kit:2**47+1,rival:names.b,
    time:current.finish[host],wonAt:current.end,bot:false});
  assert.deepEqual(current.prize,earned);
  assert.deepEqual((await profile('a')).trophies,[earned]);
  assert.deepEqual(await trophies('b'),[]);
  assert.deepEqual((await call('c','nightList',{uid:'a',contest:id})).trophies,[]);
  for(const who of Object.keys(names)){
    const p=await profile(who);
    assert.deepEqual(p.state,initial);
    assert.equal(p.rev,1);
    assert.deepEqual((await call(who,'bank')).history,[]);
  }
  const candidate=current;
  const invalid=[
    {mode:'Match'},{phase:'live'},{reason:'quit'},{reason:'offline'},{reason:'timeout'},
    {practice:true},{stake:25},{keys:[host]},{keys:[host,host]},{paid:{[host]:true}},
    {first:guest},{winner:guest},{points:{[host]:0}},{finish:{[host]:1}},
    {meters:{...candidate.meters,[guest]:course.length*.499}},
    {trim:{[guest]:[7,1]}},{bots:[guest],level:0},{bots:[host],level:1}
  ];
  for(const patch of invalid)assert.equal(nightPrize({...candidate,...patch}),undefined,JSON.stringify(patch));
  assert.equal(nightPrize({...candidate,meters:{...candidate.meters,[guest]:course.length*.5}}).car,11);
  // A third racer in second place takes precedence over a slower human.
  const third={...candidate,keys:[host,guest,'c'],members:[host,guest,'c'],
    grid:{...candidate.grid,c:[0,0,0,7]},meters:{...candidate.meters,c:course.length*.8},
    names:{...candidate.names,c:names.c},trim:{...candidate.trim,c:[5,1]}};
  assert.equal(nightPrize(third).car,7);
  assert.equal(nightPrize({...third,order:[host,guest]}).car,11);
  await start({model:10});await drive(.4);await settle();
  assert.equal(current.reason,'finish');
  assert.equal(current.prize,undefined);
  assert.deepEqual(await trophies('a'),[earned]);
  // A repeated win cannot repaint or replace the first trophy.
  await start({paint:1});await drive();await settle();
  assert.notEqual(current.id,earned.contest);
  assert.deepEqual(await trophies('a'),[earned]);
  // A client-authored profile cannot issue or erase server keys.
  await call('b','save',{rev:1,state:{...initial,trophies:[earned]}});
  await call('a','save',{rev:1,state:initial});
  assert.deepEqual((await profile('b')).trophies,[]);
  assert.deepEqual((await profile('a')).trophies,[earned]);
  await start({level:0});await drive();await settle();
  assert.deepEqual(await trophies('a'),[earned]);
  await start({level:1});await drive();await settle();
  const list=await trophies('a');
  assert.equal(list.length,2);
  assert.equal(list[0].bot,true);
  assert.equal(list[0].car,current.grid.ai1[3]);
  assert.equal(list[0].contest,id);
  // A guest can win and keep the trophy when the host closes the room
  // on the very same frame. Discard the finish response as on a lost link.
  await start();await drive(.65,'b');await settle('b');
  await call('a','tripLeave',{room});
  const {trophies:guestKeys}=await profile('b');
  assert.equal(guestKeys.length,1);
  assert.equal(guestKeys[0].car,0);
  assert.equal(guestKeys[0].contest,id);
  assert.equal(guestKeys[0].rival,names.a);
  assert.deepEqual(await trophies('a'),list);
  assert.equal(ddl,1);
  console.log('PASS test_night_prize');
}finally{
  Date.now=clock;
  await db.close();
}
