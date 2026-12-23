import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import {change} from '../server/crew.mjs';

// Real trip endpoint and JSONB compare-and-swap. No production database.
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
await schema(sql);
const spot=[[-9,13],[22,53],[101,92],[-391,65],[-176,8],[-1567,127],[-445,-924],[-321,-897],[134,346],[-17,748],[-614,-517],[-384,-890],[-239,-879],[-10,8],[-25,13],[55,45],[-6,-1],[-12,20]];
const pose=i=>({x:spot[i][0],z:spot[i][1],a:0});
const call=(u,op,o)=>play(sql,{id:String(101+u),name:'guest'+u},{op,pose:pose(0),...o});
for(let u=0;u<4;u++)await call(u,'load');
const {room,invite}=await call(0,'tripOpen');
for(let u=1;u<4;u++)await call(u,'tripJoin',{invite});
const event=(g,op,value)=>({op,value,rev:g?.rev??0,id:g?.id,phase:g?.phase,turn:g?.turn});
const sync=(u,team,at=0,extra={})=>call(u,'tripSync',{room,team,pose:pose(at),...extra});
let g;
const send=async(u,op,value,at)=>g=(await sync(u,event(g,op,value),at)).team;
await send(0,'offer','case0');
await send(0,'start');assert.equal(g.status,'invite');
await send(1,'join');await send(0,'start');
const old=event(g,'play','clue');
assert.equal((await sync(1,old,5)).team.rev,g.rev);
assert.equal((await sync(2,old)).team.rev,g.rev);
await Promise.all([sync(0,old),sync(1,old,17),sync(0,old)]);
g=(await sync(0,old)).team;assert.equal(g.phase,1);
const win=String(g.order[0]),wrong=String((+win+1)%3);
await send(0,'play',wrong);await send(1,'play',wrong);assert.equal(g.errors,1);
await send(0,'play',win);await send(1,'play',wrong);assert.equal(g.phase,1);
await send(1,'play',win);assert.equal(g.phase,2);
await send(0,'play',0);await send(1,'play',0);
assert.equal(g.status,'done');assert.equal(g.ledger[0].winners.length,2);
const watch=await sync(2);
assert(!watch.team.ledger[0].winners.includes(watch.me));assert(!watch.peers.some(p=>p.team));
await send(0,'offer','story');for(let i=1;i<4;i++)await send(i,'join');
await send(0,'start');assert.equal((await sync(0,null,0,{stage:1})).stage,0);
await Promise.all(g.members.map((_,u)=>sync(u,event(g,'play',u%2))));
g=(await sync(1)).team;assert.equal(g.phase,1);assert.equal(Object.keys(g.log[0].by).length,4);
await send(1,'leave');assert.equal(g.status,'invite');assert.equal(g.phase,1);
await send(1,'join');await send(0,'start');assert.equal(g.members.length,4);
await db.close();

// Walk every additional path, including replacement during a relay.
let seq=0;
const now=50000;
const routes=[[17,1],[0,17],[4,14],[14,4],[11,6],[2,15],[13,16],[6,11],[11,12],[2,15],[8,2],[1,1],[2,2],[4,3],[3,5]];
for(const kind of ['case1','forge','box','story',...routes.map((_,i)=>i<11?'race'+i:'job'+(i-11)),
    ...Array.from({length:5},(_,i)=>'family'+i),...Array.from({length:15},(_,i)=>'council'+i)]){
  const row={step:0,cargo:0,owner:0,players:[0,1,2].map(pid=>({pid:'p'+pid,at:now,car:-1}))};
  let team;
  function act(u,op,value,at=0){
    Object.assign(row.players[u],pose(at));
    const result=change(row,u,event(team,op,value),now,()=>String(++seq));
    assert(result,kind+' / '+team?.phase+' '+value);
    row.step=result.step;row.cargo=result.cargo;team=row.players[0].team=result.g;
  }
  act(0,'offer',kind);act(1,'join');act(0,'start');
  const pair=(a,b=a,k=0,l=k)=>{act(0,'play',a,k);act(1,'play',b,l)};
  const n=Number(kind.replace(/^\D+/,''));
  const dance=()=>{for(const u of row.players)Object.assign(u,pose(16),{action:'dance'});if(kind==='story')pair('dance0','dance1',16);else act(0,'play','dance',16)};
  if(kind==='story'){
    pair(0,1);pair('read',team.signs.slice().reverse().join(''),17);
    pair(3,'bell',2);pair(1,2,2);pair(0);pair('engrave');pair('gesture','gesture',16);dance();pair(1,1,16);
    assert.equal(row.step,8);
  }else if(kind==='case1'){pair('clue','clue',16,2);pair(team.order.join(''));pair(0)}
  else if(kind==='forge'){pair(team.order[0],'engrave',6,11);pair(1);pair('sell','sell',5)}
  else if(kind==='box'){pair(0);pair('deliver','deliver',4);pair(1);assert.equal(row.cargo,3);assert.deepEqual(team.receivers,['p0','p1'])}
  else if(kind.startsWith('council')){pair(0,1);act(0,'play',1)}
  else if(kind.startsWith('family')){
    if(n===3)dance();
    else{const [a,b]=[[3,2],[11,6],[2,1],[],[3,11]][n];pair(n===1?'engrave':team.order[0],n===1?'engrave':team.order[1],a,b)}
    pair(1);
  }else{
    const job=kind.startsWith('job'),[a,b]=routes[n+(job?11:0)];
    act(0,'play',kind==='job1'?3:1,a);
    if(kind==='race0'){
      row.players[1].at=0;act(0,'recover');assert.equal(team.status,'invite');
      act(2,'join');act(0,'start');assert.equal(team.phase,1);
    }
    act(kind==='race0'?2:1,'play',job&&n<2?team.order.join(''):1,b);
    {act(0,'play',1);act(kind==='race0'?2:1,'play',1)}
    assert(team.ledger[0].clean);
    if(kind==='job1')assert.deepEqual(team.ledger[0].catchers,['p0']);
  }
  assert.equal(team.status,'done');assert.equal(team.ledger.length,1);
}
console.log('Crew OK · 4 seats, CAS, conflict, retry, spectators, recovery and all contracts');
