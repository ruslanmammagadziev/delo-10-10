import assert from 'node:assert/strict';
import {RoadBuilder} from '../server/road_builder.mjs';
import {play,schema} from '../server/kubachi.mjs';
import {PGlite} from '@electric-sql/pglite';
import {MayakTrack} from '../server/mayak_track.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
const pos=([x,z,a,car=1])=>({x,z,a,car});
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
let now=Date.now(),room,invite,id,d,users={},stage=0;
const initial={x:0,z:0,a:0,car:-1};
const opts=(stake=25,route=0)=>({stake,car:1,paint:2,stripe:1,route});
const call=(who,op,args={})=>play(sql,{id:who,name:who},{op,...args});
const sync=async(who,action,args={},pose=initial)=>{
  const r=await call(who,'tripSync',{room,pose,duel:action?{action,id,stage,...args}:undefined});
  d=r.duel;return d;
};
const pay=(who,rev,stake=25,route=0)=>call(who,'cupPay',{rev,stake,room,cup:id,car:1,route});
const loaded=async who=>await call(who,'load');
const receipt=async who=>(await call(who,'bank')).history.filter(m=>!m.claimed&&!m.sent).map(m=>[m.amount,m.nick]);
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
const keys=[],raceCount=async()=>Number((await sql`SELECT count(*) n FROM kb_cup WHERE mode='Custom'`)[0].n);
const rev=async u=>(await loaded(u)).rev;
const participantRefs=n=>keys.slice(0,n);
const req=n=>n===1?keys[0]:{name:'Off-road test '+n,legs:participantRefs(n)};
const phase=()=>d?.phase;
const reopen=async(num=3,owner='a')=>{
 const r=await call(owner,'tripOpen',{pose:initial});
 room=r.room;invite=r.invite;id=undefined;stage=0;users={a:r.me};
 for(const name of 'bcd'.slice(0,num-1))users[name]=(await call(name,'tripJoin',{invite,pose:initial})).me;
};
const launch=async (n,people=3,stake=25)=>{
 await reopen(people);
 await sync('a','open',{mode:'Custom',track:req(n)});id=d.id;
 assert.equal(phase(),'invite');assert.equal(d.stake,0);
 if(n>1){assert.equal(d.series.length,n);assert.equal(d.cupName,req(n).name)}
 else assert.ok(d.custom);
 assert.ok(!JSON.stringify(d).includes(keys[0].key));
 for(const u of list().slice(1))await sync(u,'join');
 await sync('a','tune',opts(stake));assert.equal(d.stake,stake);
};
async function conserve(h,pending){
 const counts=await holds();assert.equal(counts.total,12000);
 if(h!=null)assert.equal(Number(counts.holds),h);
 if(pending!=null)assert.equal(Number(counts.pending),pending);
}
async function collect(u,total){
 const letters=(await call(u,'bank')).history.filter(m=>!m.claimed&&!m.sent);
 assert.equal(letters.length,1);
 assert.equal(letters[0].amount,total);
 const bill={ref:letters[0].ref,rev:await rev(u)};
 const result=await Promise.allSettled([call(u,'collect',bill),call(u,'collect',bill)]);
 assert.equal(result.filter(t=>t.status==='fulfilled').length,1);
 await assert.rejects(call(u,'collect',{...bill,rev:await rev(u)}));
}
async function fund(stake){
 const charges=[];
 for(const u of list()){
   const v=await rev(u);
   charges.push(pay(u,v,stake),pay(u,v,stake));
 }
 const completed=await Promise.allSettled(charges);
 assert.equal(completed.filter(c=>c.status==='fulfilled').length,list().length,JSON.stringify(completed));
 await conserve(stake*list().length,0);await sync('a');
 assert.equal(Object.keys(d.paid).length,list().length);
 await sync('a','go',opts(stake));assert.equal(phase(),'grid');
}
async function checkInvalid(){
 for(const track of [null,{}, {name:'bad',legs:[keys[0]]},{name:'bad',legs:[keys[0],keys[0]]},
 {name:'too many',legs:keys},{name:'bad',legs:[keys[0],{...keys[1],rev:21}]}]){
  await reopen(2);await sync('a','open',{mode:'Custom',track});assert.ok(!d,'accepted invalid route');
 }
 await sync('b','open',{mode:'Custom',track:req(3)});assert.ok(!d);
 await sync('a','open',{mode:'Custom',track:{name:'duplicate geometry',legs:[keys[0],keys[5]]}});
 assert.ok(!d,'same course duplicated by another key');
}
async function race(n,people,stake){
 await launch(n,people,stake);
 const snapshot=d.series||[d.custom],size=list().length*stake;
 if(stake){
   await sync('b','sign',opts(stake));await sync('a','go',opts(stake));assert.equal(phase(),'invite');
   await fund(stake);
 }else{
   for(const u of list().slice(1))await sync(u,'sign',opts(0));
   await sync('a','go',opts(0));assert.equal(phase(),'grid')
 }
 for(stage=0;stage<n;stage++){
   assert.equal(d.route,stage);assert.equal(d.stage,stage);assert.equal(phase(),'grid');
   const tr=course(snapshot[stage].anchors);
   assert.deepEqual(d.series||[d.custom],snapshot);assert.equal(d.rounds.length,stage);
   if(stage>0){
    await assert.rejects(pay('a',await rev('a'),stake));
    await sync('a','ready',{stage:stage-1},pos(d.grid[users.a]));assert.equal(d.ready.length,0);
    const rr=await call('b','tripJoin',{invite,pose:initial});
    assert.equal(rr.me,users.b);assert.deepEqual(rr.duel.series,snapshot);
   }
   for(const u of list())await sync(u,'ready',{},pos(d.grid[users[u]]));
   assert.equal(phase(),'live');now=d.start;
   for(let k=1;k<=40&&phase()==='live';k++){
    now+=440;
    for(const [j,u] of list().entries())if(!d.finish[users[u]]&&phase()==='live'){
     await sync(u,null,{},pos(tr.at(6*k-3.5*j)));
     assert.ok(!d.off[users[u]]&&!d.rescues[users[u]],'guard');
    }
   }
   if(stage+1<n){
     assert.equal(phase(),'pause');assert.equal(d.rounds.length,stage+1);
     assert.equal(d.rounds[stage].order[0],users.a);
     await conserve(size,0);assert.equal((await receipt('a')).length,0);
     now=d.next+100;await sync('a');
   }else{
     assert.equal(phase(),'done');assert.equal(d.winner,users.a);
     if(n>1){assert.equal(d.rounds.length,n);assert.equal(d.scores[users.a],n*10)}
     const rank=d.standings;await sync('a','go',opts(stake));
     assert.equal(phase(),'done');assert.deepEqual(d.standings,rank);
     if(size){
       assert.equal(d.bank,size);await conserve(0,size);
       for(const u of list().slice(1))assert.equal((await receipt(u)).length,0);
       await collect('a',size);
     }
     await conserve(0,0);assert.equal(await raceCount(),0);
     await sync('a','again');assert.deepEqual(d.series||[d.custom],snapshot);assert.equal(d.stake,0);
   }
 }
 console.log('PASS',n,'legs',people,'people',stake,'stake');
}
async function solo(){
 await launch(1,1,25);
 await assert.rejects(pay('a',await rev('a')));
 await sync('a','go',opts());assert.equal(d.phase,'invite');
 await conserve(0,0);
 await launch(2,1,0);await sync('a','go',opts(0));assert.equal(phase(),'invite');
 await launch(1,1,0);await sync('a','go',opts(0));assert.equal(phase(),'grid');assert.equal(d.practice,true)
}
async function initKeys(){
 for(let i=0;i<6;i++){
 const m=75+i%5*248;
 const path=RoadBuilder.build([MayakTrack.at(m).slice(0,2),MayakTrack.at(m+133).slice(0,2)]);
 const {track:t}=await call('a','trackSave',{key:'1'.repeat(23)+i,rev:0,anchors:path.anchors,name:'Leg '+i});
 keys.push({key:t.key,rev:t.rev})
 }
}

async function series_templates(){
 const item={...req(2),rev:0,key:'b'.repeat(24)};
 const save=async(u,req)=>call(u,'seriesSave',req);
 for(const test of [{legs:[]},{legs:keys},{legs:[keys[0],keys[5]]},{name:''},{name:'a'.repeat(33)},{legs:[{...keys[0],rev:3},keys[1]]}]){
  await assert.rejects(save('a',{...item,...test}));
 }
 const receipts=await Promise.all([save('a',item),save('a',item)]);
 assert.deepEqual(receipts[0],receipts[1]);
 const a=await call('a','trackList'),b=await call('b','trackList');
 assert.equal(a.cups.length,1);assert.equal(b.cups.length,0);
 await assert.rejects(save('b',item));
 const fresh={...item,rev:1};
 const updates=await Promise.allSettled([save('a',{...fresh,name:'winner'}),save('a',{...fresh,name:'loser'})]);assert.equal(updates.filter(t=>t.status==='fulfilled').length,1);
 await assert.rejects(call('a','seriesDelete',fresh));
 const del={key:item.key,rev:2};
 await call('b','seriesDelete',del);assert.equal((await call('a','trackList')).cups.length,1);
 await call('a','seriesDelete',del);await call('a','seriesDelete',del);assert.equal((await call('a','trackList')).cups.length,0);
 for(let i=0;i<11;i++)await save('a',{...item,key:i.toString(16).padStart(24,'0')});
 const last=await Promise.allSettled([save('a',{...item,key:'a'.repeat(24)}),save('a',{...item,key:'b'.repeat(24)})]);assert.equal(last.filter(t=>t.status==='fulfilled').length,1);
 assert.equal((await call('a','trackList')).cups.length,12);
 console.log('series CRUD: duplicate save, competing edits, delete, max, stale, privacy OK');
 await conserve(0,0);
}

async function series_refund(){
 await launch(5,2,100);
 await pay('a',await rev('a'),100);await pay('b',await rev('b'),100);
 now+=299990;await sync('b');
 let swapped=false;
 const sweep=async (s,...vals)=>{
 if(!swapped&&s[0].includes('WITH saved AS')){
  swapped=true;now+=30;assert.equal((await receipt('a'))[0][0],100);await conserve(100,100)
 }
 return sql(s,...vals)
 };
 const open=await play(sweep,{id:'a',name:'a'},{op:'tripSync',room,pose:initial,duel:{id,action:'go',stage,...opts(100)}});
 d=open.duel;assert.ok(swapped);
 assert.equal(d.phase,'done');assert.equal(d.reason,'cancel');
 await collect('a',100);await collect('b',100);
 await conserve(0,0);
 console.log('lost-go refund conserved 12000');
 await launch(3,2,250);await pay('a',await rev('a'),250);await pay('b',await rev('b'),250);
 now+=299990;await sync('b');await sync('a','go',opts(250));
 assert.equal(d.phase,'grid');now+=30;
 assert.equal((await receipt('a')).length,0);assert.equal((await receipt('b')).length,0);
 await conserve(500,0);
 await sync('a','ready',{},pos(d.grid[users.a]));await sync('b','ready',{},pos(d.grid[users.b]));
 now=d.start-1;await sync('a','quit');
 assert.equal(d.reason,'cancel');
 await collect('a',250);await collect('b',250);await conserve(0,0);
 console.log('won-go holds then countdown rollback OK');
}

async function series_disconnect(){
 await launch(4,4,250);
 await sql`UPDATE kb_trips SET expires=now()+interval '2 minute' WHERE room=${room}`;
 await fund(250);await conserve(1000,0);
 const [r]=await sql`SELECT expires>=now()+interval '98 minute' AS enough FROM kb_trips WHERE room=${room}`;assert.ok(r.enough);
 for(const u of list())await sync(u,'ready',{},pos(d.grid[users[u]]));
 now=d.start+1000;
 await call('a','tripLeave',{room});const back=await call('a','tripOpen',{pose:initial});assert.equal(back.room,room);assert.equal(back.duel.id,id);
 await sync('c','quit');assert.equal(d.members.length,3);await conserve(1000,0);
 await call('d','tripLeave',{room});await sync('b',null,{},pos(d.grid[users.b]));assert.equal(d.members.length,2);await conserve(1000,0);
 for(let k=0;k<5&&phase()==='live';k++){now+=8000;await sync('b',null,{},pos(d.grid[users.b]))}
 assert.equal(d.phase,'done');assert.equal(d.winner,users.b);assert.equal(d.bank,1000);
 await collect('b',1000);await conserve(0,0);
 console.log('100 minute TTL; 4 bets ×250, 1 quit, 1 leave, 1 disconnected, 1 winner full bank OK');
}

async function massproof(){
 await launch(3,3,100);await fund(100);
 for(const u of list())await sync(u,'ready',{},pos(d.grid[users[u]]));
 now=d.start+52000;await sync('c',null,{},pos(d.grid[users.c]));
 assert.equal(d.phase,'done');assert.equal(d.reason,'offline');assert.equal(d.winner,null);
 for(const u of list())await collect(u,100);await conserve(0,0);console.log('52s blackout: all 3 have full refunds');
 await launch(2,2,100);await fund(100);
 for(const u of list())await sync(u,'ready',{},pos(d.grid[users[u]]));
 now=d.start+19500;await sync('b',null,{},pos(d.grid[users.b]));assert.equal(d.phase,'live');
 now+=500;await sync('a',null,{},pos(d.grid[users.a]));assert.equal(d.phase,'live');
 now+=31200;await sync('b',null,{},pos(d.grid[users.b]));assert.equal(d.phase,'done');assert.equal(d.reason,'offline');assert.equal(d.winner,null);
 for(const u of list())await collect(u,100);await conserve(0,0);console.log('31.2s blackout after live samples, all refunded');
}

async function blackout_finish(){
 await launch(2,2,100);await fund(100);
 const pinned=d.series;
 await call('a','trackDelete',keys[1]);
 for(stage=0;stage<2;stage++){
   const tr=course(d.series[stage].anchors);
   if(stage===1){const recovery=await call('b','tripJoin',{invite,pose:initial});assert.deepEqual(recovery.duel.series,pinned)}
   for(const u of list())await sync(u,'ready',{},pos(d.grid[users[u]]));
   now=d.start;
   for(let k=1;k<=36&&phase()==='live';k++){
    now+=525;for(const [j,u] of list().entries()){
      if(stage&&d.first)break;
      if(!d.finish[users[u]])await sync(u,null,{},pos(tr.at(7*k-3*j)));
    }
    if(stage&&d.first)break
   }
   if(!stage){assert.equal(phase(),'pause');now=d.next+1;await sync('a');}
 }
 assert.equal(d.first,users.a);now+=52000;
 await sync('b',null,{},pos(d.grid[users.b]));assert.equal(d.phase,'done');assert.equal(d.winner,users.a);
 await collect('a',200);await conserve(0,0);
 console.log('Deleted leg, rejoin, final-stage finisher prior to outage: full bank correctly delivered');
}

const clock=Date.now;
try{
 await setup();await initKeys();
 await series_templates();
 await checkInvalid();
 await race(1,2,25);
 await race(2,3,100);
 await race(3,2,250);
 await race(4,2,0);
 await race(5,4,100);
 await solo();
 await series_refund();
 await series_disconnect();
 await massproof();
 await blackout_finish();
 await conserve(0,0);
 console.log('PASS: 12,000 coins conserved; no unclaimed letters, holds or weekly points');
}finally{Date.now=clock;await db.close()}
