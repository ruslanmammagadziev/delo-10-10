// Local only. Uses an in-memory DB and the normal server API.
import assert from 'node:assert/strict';
import {RoadBuilder} from '../server/road_builder.mjs';
import {play,schema} from '../server/kubachi.mjs';
import {PGlite} from '@electric-sql/pglite';
import {MayakTrack} from '../server/mayak_track.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {RaceGarage} from '../server/race_garage.mjs';
import {driveBots,roster} from '../server/race_ai.mjs';
import {sprintGrid} from '../server/mayak.mjs';
const pos=([x,z,a,car=1])=>({x,z,a,car});
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
let now=Date.now(),room,invite,id,d,users={},stage=0;
const initial={x:0,z:0,a:0,car:-1};
const opts=(stake=0,route=0)=>({stake,car:1,paint:2,stripe:1,route});
const call=(who,op,args={})=>play(sql,{id:who,name:who},{op,...args});
const sync=async(who,action,args={},pose=initial)=>{
  const r=await call(who,'tripSync',{room,pose,duel:action?{action,id,stage,...args}:undefined});
  d=r.duel;return d;
};
const pay=(who,rev,stake=25,route=0)=>call(who,'cupPay',{rev,stake,room,cup:id,car:1,route});
const loaded=async who=>await call(who,'load');
const list=()=>Object.keys(users);
async function setup(){
  Date.now=()=>now;
  await schema(sql);
  for(const who of 'abcd'){
    await call(who,'load');
    await call(who,'save',{rev:0,state:{silver:3000,bought:[],wins:[]}});
  }
}
async function holds(){
 const [{w,h,c}]=await sql`SELECT (SELECT sum((state->>'silver')::integer) FROM kb_players) AS w,
    coalesce((SELECT sum(amount) FROM kb_race_holds),0) AS h,
    coalesce((SELECT sum(amount) FROM kb_silver WHERE NOT claimed),0) AS c`;
 return {cash:w,holds:h,pending:c,total:Number(w)+Number(h)+Number(c)};
}

const course=RaceSpec.customFactory(RoadBuilder,MayakTrack);
const keys=[],raceCount=async()=>Number((await sql`SELECT count(*) n FROM kb_cup`)[0].n);
const rev=async u=>(await loaded(u)).rev;
const participantRefs=n=>keys.slice(0,n);
const req=n=>n===1?keys[0]:{name:'Off-road test '+n,legs:participantRefs(n)};
const phase=()=>d?.phase;
const reopen=async(num=3,owner='a')=>{
 const r=await call(owner,'tripOpen',{pose:initial});
 room=r.room;invite=r.invite;id=undefined;stage=0;users={a:r.me};
 for(const name of 'bcd'.slice(0,num-1))users[name]=(await call(name,'tripJoin',{invite,pose:initial})).me;
};

async function setupTracks(){
  for(let i=0;i<5;i++){
    const m=40+230*i;
    const course=RoadBuilder.build([MayakTrack.at(m).slice(0,2),MayakTrack.at(m+160).slice(0,2)]);
    const {track}=await call('a','trackSave',{key:'a'.repeat(23)+i,rev:0,name:'Stage '+i,anchors:course.anchors});
    keys.push({key:track.key,rev:track.rev});
  }
}
async function lobby(mode,people=1,n=1){
  await reopen(people);
  await sync('a','open',mode==='Custom'?{mode,track:req(n)}:{mode});
  assert.equal(d.phase,'invite');id=d.id;
  for(const uid of list().slice(1))await sync(uid,'join');
}
async function noPrizes(){
 const h=await holds();
 assert.equal(h.total,12000); assert.equal(+h.holds,0); assert.equal(+h.pending,0);
 assert.equal(await raceCount(),0);
 for(const uid of 'abcd')assert.equal(await rev(uid),1);
}
const tests=[];
const test=(name,fn)=>tests.push([name,fn]);
async function run(){
 const clock=Date.now;
 try{
   await setup();await setupTracks();
   for(const [name,fn] of tests){await fn();console.log('PASS',name)}
 }finally{Date.now=clock;await db.close()}
}

// Prices are repeated here so an incorrect game price cannot validate itself.
const prices=[[0,2,4,6],[0,2,2,3],[0,2,2,3],[0,2,3,5]];
const builds=[[3,1,0,1],[1,0,3,3],[0,2,3,3],[3,0,2,1],[1,3,0,3]];
const config=(n=1,shift=0)=>Array.from({length:n},(_,i)=>builds[(i+shift)%builds.length].slice());
const cost=b=>b.reduce((sum,level,i)=>sum+prices[i][level],0);
const raceSize=()=>d.series?.length||(d.mode==='Grand'?4:1);
const checkBudget=(pid,n=raceSize())=>{
  const tune=d.builds[pid];
  assert.equal(tune.length,n);
  for(const item of tune){
    assert.ok(Array.isArray(item)&&item.length===4&&item.every(level=>Number.isInteger(level)&&level>=0&&level<=3));
    assert.ok(cost(item)<=10,'tuning cost exceeded 10');
  }
};
const setBots=(count=3,level=1,who='a')=>sync(who,'bots',{count,level});
const choose=(n=1,shift=0,who='a',stake=0)=>sync(who,'tune',{...opts(stake),builds:config(n,shift)});
const seat=who=>pos(d.grid[users[who]]);
const roll=(tr,m,v=15)=>({...pos(tr.at(m)),velocity:[v,0]});
async function ready(){
  assert.equal(phase(),'grid');
  for(const who of list())if(d.members.includes(users[who]))await sync(who,'ready',{},seat(who));
  assert.equal(phase(),'live');
  now=d.start;
}
async function launch(mode='Custom',n=1,count=3,level=1,shift=0){
  await lobby(mode,1,n);
  await choose(raceSize(),shift);await setBots(count,level);
  assert.equal(d.bots.length,count);assert.equal(d.level,level);
  await sync('a','go',opts());
  assert.equal(d.members.length,count+1);assert.equal(d.unranked,true);
  for(const pid of d.members)checkBudget(pid);
  assert.deepEqual(d.builds[users.a],config(raceSize(),shift));
  await ready();
}

test('Host control, real seats, no rating and one ten-point budget per driver per stage',async()=>{
  await lobby('Grand',2);await choose(4);
  for(const input of [[-1,0],[1.5,1],['1',0],[1,-1],[1,3],[1,0.4],[2,'1']]){
    await setBots(...input);assert.equal(d.bots.length,0);
  }
  await setBots(1,0,'b');assert.equal(d.bots.length,0);
  await setBots(2,2);assert.equal(d.bots.length,2);
  const ids=d.bots.slice();assert.equal(new Set(ids).size,2);
  for(const bot of ids)assert.ok(/^ai[123]$/.test(bot));
  await setBots(0,2,'b');assert.deepEqual(d.bots,ids);
  // Party users should only ever be real Telegram accounts.
  const [group]=await sql`SELECT players FROM kb_trips WHERE room=${room}`;
  assert.deepEqual(Object.keys(group.players).sort(),['a','b']);
  const incoming=await call('c','tripJoin',{invite,pose:initial});
  users.c=incoming.me;await sync('c','join');
  assert.ok(d.members.includes(users.c));assert.ok(d.bots.length<=1);
  await setBots(1,2);assert.equal(d.bots.length,1);
  for(const u of 'bc')await sync(u,'sign',{...opts(),builds:config(4,1)});
  await sync('a','go',opts());
  assert.equal(d.members.length,4);assert.ok(d.unranked);
  for(const pid of d.members)checkBudget(pid,4);
  await ready();
  await noPrizes();
});

test('Malformed and oversized sets rejected from tune/sign/go; server keeps own builds',async()=>{
  await lobby('Grand',2);await choose(4);await choose(4,1,'b');
  const a=users.a,b=users.b;
  const invalid=[
    [],config(1),config(6),{},'10',[...config(3),null],
    ...[[3,3,3,3],[1,1,1,3],[0,0,-1,3],[1.5,1,1,1],[0,2,'1',1],[0,0,4,0],[0,1,1],[0,0,0,0,0]].map(row=>[...config(3),row])
  ];
  for(const bad of invalid){
    await sync('a','tune',{...opts(),builds:bad});
    assert.deepEqual(d.builds[a],config(4));
    await sync('b','sign',{...opts(),builds:bad});
    assert.ok(!d.signed.includes(b));assert.deepEqual(d.builds[b],config(4,1));
  }
  await sync('b','sign',opts());
  assert.ok(d.signed.includes(b));
  await sync('a','go',{...opts(),builds:[...config(3),[3,1,3,1]]});
  assert.equal(d.phase,'invite');
  await sync('a','go',opts());await ready();
  assert.deepEqual(d.builds[a],config(4));assert.deepEqual(d.builds[b],config(4,1));
  await choose(4,3);assert.deepEqual(d.builds[a],config(4));
  await setBots(2,0);assert.equal(d.bots.length,0);
  await noPrizes();
});

test('AI only runs when racing; repeated polls at one timestamp do not push it forward',async()=>{
  for(const [index,mode] of ['Mayak','Grand','Match','Custom','Knock','Khinkal','Breakout'].entries()){
    await launch(mode,1,3,index%3);
    const start=d.start,grid=seat('a'),a=users.a;
    const distances=()=>d.bots.map(id=>d.meters[id]);
    const before=distances();
    now=start-1;await sync('a',null,{},grid);assert.deepEqual(distances(),before);
    for(let i=1;i<=20;i++){now=start+i*200;await sync('a',null,{},grid)}
    const after=distances();
    assert.ok(after.every((v,i)=>Number.isFinite(v)&&v>before[i]&&v<110),mode+' bot motion');
    const visitor=await call('b','tripJoin',{invite,pose:initial});
    assert.ok(!d.members.includes(visitor.me));
    for(let i=0;i<4;i++){
      await sync('a',null,{},grid);await sync('b');
      assert.deepEqual(distances(),after,'advanced twice for '+mode);
    }
    await sync('a','quit',{},grid);
    assert.equal(phase(),'done',mode+' driver left');
    assert.notEqual(d.winner,a);assert.ok(!d.winner||!d.bots.includes(d.winner));
    await noPrizes();
  }
});

test('Nitro before lights, wrong stage, idle car, duplicate, cooldown, reconnect and repeated refill',async()=>{
  await launch('Mayak',1,1,1,1);
  const who=users.a,start=d.start,used=()=>d.fuel[who]?.used||0;
  const boost=(ms,shot,v=12,segment=0)=>{now=start+ms;return sync('a','nitro',{shot,stage:segment},roll(MayakTrack,0,v))};
  await boost(-1,1);assert.equal(used(),0);
  await boost(350,1,0);assert.equal(used(),0);
  await boost(450,1,2);assert.equal(used(),0);
  await boost(550,1,13,1);assert.equal(used(),0);
  await boost(750,1);assert.equal(used(),1);
  const record=structuredClone(d.fuel[who]);
  await boost(760,1);await boost(6749,2);assert.deepEqual(d.fuel[who],record);
  await boost(6750,1);assert.equal(used(),1);
  await boost(6751,2);assert.equal(used(),2);
  await sync('a','reset',{},roll(MayakTrack,0));assert.equal(used(),2);
  const saved=await call('a','tripSync',{room,pose:seat('a')});
  assert.equal(saved.duel.fuel[who].used,2);
  await boost(12800,3);assert.equal(used(),3);
  await boost(18799,4);assert.equal(used(),3);
  await boost(18900,4);await boost(19100,1);assert.equal(used(),4);
  await boost(24900,5);assert.equal(used(),5);
  assert.equal(d.fuel[who].cells.length,3);
  await noPrizes();
});

test('Five-leg custom series preserves builds, resets stage resources, blocks ghost boosts and pays zero',async()=>{
  await launch('Custom',5,3,0);
  const a=users.a,lines=structuredClone(d.builds),bots=d.bots.slice();
  for(stage=0;stage<5;stage++){
    if(stage){assert.equal(phase(),'grid');await ready()}
    assert.equal(d.stage,stage);assert.deepEqual(d.bots,bots);
    assert.deepEqual(d.builds,lines);assert.equal(d.fuel[a]?.used||0,0);
    const courseNow=course(d.series[stage].anchors);
    now=d.start+100;
    if(stage>0){await sync('a','nitro',{stage:stage-1,shot:1},{...seat('a'),velocity:[15,0]});assert.equal(d.fuel[a]?.used||0,0)}
    now+=350;
    await sync('a','nitro',{shot:1},roll(courseNow,3));assert.equal(d.fuel[a].used,1);
    for(let k=1;k<=210&&phase()==='live';k++){
      now+=350;
      const m=Math.min(courseNow.length+2,k*6+3);
      await sync('a',null,{},roll(courseNow,m,17.1));
    }
    assert.equal(d.rounds.length,stage+1);
    assert.ok(d.rounds[stage].order.includes(a));assert.ok(d.rounds[stage].order.some(id=>bots.includes(id)));
    if(stage!==4){assert.equal(phase(),'pause');now=d.next+1;await sync('a')}
    await noPrizes();
  }
  assert.equal(phase(),'done');assert.ok(d.winner);
  await noPrizes();
});

test('Accepting a fee prevents AI admission and late reconfiguration, refund once before lights',async()=>{
  await lobby('Match',2);
  await choose(1,1,'a',25);await choose(1,3,'b',25);
  await pay('a',1);
  await setBots(2,1);
  assert.equal(d.stake,25);assert.equal(d.bots.length,0);
  const own=structuredClone(d.builds[users.a]);
  await choose(1,2,'a',25);assert.deepEqual(d.builds[users.a],own);
  // B can lock a different chassis without changing A's payment or build.
  await sync('b','tune',{...opts(25),car:11,kit:2**46});
  assert.equal(d.cars[users.b],11);
  await assert.rejects(pay('b',1));
  await call('b','cupPay',{rev:1,stake:25,room,cup:id,car:11,route:0});
  await sync('b','tune',{...opts(25),car:7});
  assert.equal(d.cars[users.b],11);
  await sync('a','go',{...opts(25),builds:config(1,2)});assert.deepEqual(d.builds[users.a],own);
  if(phase()==='invite')await sync('a','go',opts(25));
  await ready();
  assert.equal(seat('a').car,1);assert.equal(seat('b').car,11);
  now=d.start-1;
  await sync('a','quit');assert.equal(phase(),'done');assert.equal(d.winner,null);
  for(const u of 'ab'){
    const due=(await call(u,'bank')).history.filter(x=>!x.sent&&!x.claimed);
    assert.equal(due.length,1);assert.equal(due[0].amount,25);
    await call(u,'collect',{ref:due[0].ref,rev:await rev(u)});
  }
  const h=await holds();assert.equal(h.total,12000);assert.equal(+h.pending,0);
});
test('All 256 part combinations match the advertised budget',()=>{
  for(let i=0;i<256;i++){
    const parts=[i&3,(i>>2)&3,(i>>4)&3,i>>6];
    assert.equal(RaceGarage.valid({mode:'Mayak'},[parts]),cost(parts)<=10);
  }
});

test('A stationary car cannot hold the field hostage in the middle of the road',()=>{
  for(const side of [-1.44,0,1.44])for(const level of [0,1,2]){
    const d={mode:'Mayak',phase:'invite',host:'me',members:['me'],names:{me:'Расул'},builds:{},trim:{},
      model:2,points:{},recovery:{},start:200000,until:200000+MayakTrack.limit};
    roster(d,'me',{count:3,level});
    assert.notEqual(d.names.ai1,'Расул · ИИ');
    d.grid=sprintGrid(d,MayakTrack);d.phase='live';
    d.meters.me=20;
    d.samples.me=[...MayakTrack.at(20,side).slice(0,2),d.start,0];
    for(let k=1;k<=250;k++){
      driveBots(d,MayakTrack,d.start+100*k);
      for(const id of d.bots)for(const other of d.members){
        if(id===other)continue;
        const gap=Math.abs(d.meters[id]-d.meters[other]);
        const offset=Math.abs(d.ai[id][1]-(d.ai[other]?.[1]??side));
        assert.ok(gap>=4||offset>=1.73);
      }
    }
    assert.ok(d.bots.every(id=>d.meters[id]>30));
  }
});
await run();
