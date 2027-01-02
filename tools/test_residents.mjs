import {PGlite} from '@electric-sql/pglite';
import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {schema,play} from '../server/kubachi.mjs';
const db=new PGlite(),clock=Date.now,day=86400000;
let now=clock(),seq=now;
const sql=async(p,...args)=>(await db.query(p.reduce((q,k,i)=>q+(i?'$'+i:'')+k,''),args)).rows;
const call=(n,op,extra)=>play(sql,{id:'65432100'+n,name:n===2?'Тимур':'Player '+n},{op,...extra});
const live=(n,action,seat,extra)=>call(n,'live',{action,seat,seq:++seq,enroll:true,visits:true,pose:{x:0,z:0,a:0,hero:3,car:2},...extra});
const enter=async(n,extra)=>(await live(n,'arrive',null,extra)).seat;
const dir=(n,seat,action='list',ref,extra)=>call(n,'residents',{seat,action,ref,...extra});
const denied=(promise,code='expired')=>assert.rejects(promise,{message:code});
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
test('Authenticated launches, no duplicate clocks or hidden profiles in the owner response',async()=>{
  const load=await call(1,'load');
  assert(load.village?.tag);process.env.KUBACHI_OWNER_REF=load.village.tag;
  await call(2,'load');await call(3,'load');await call(3,'social',{action:'policy',policy:'hidden'});
  now+=20000;
  await Promise.all([call(1,'activity'),call(1,'activity'),call(3,'activity')]);
  await denied(call(3,'census',{owner:true,tag:load.village.tag}),'denied');
  const x=await call(1,'census');
  assert.deepEqual(x,{online:3,daily:3,weekly:3,monthly:3,peak:3,total:3,newcomers:3,average:13});
  now+=61000;await call(1,'activity');
  const y=await call(1,'census');assert.equal(y.online,1);assert.equal(y.average,10);
  assert.equal((await call(1,'load')).village.owner,true);
});
test('Resident card, search, offline messages and friend requests, loss of visibility',async()=>{
  const t=await enter(2);
  for(let i=0;i<6;i++){now+=10500;await live(2,'sync',t);await call(2,'activity')}
  await live(2,'leave',t);
  const a=await enter(1),list=await dir(1,a);
  assert.equal(list.people.length,1);
  const [v]=list.people;
  assert.equal(v.name,'Тимур');assert(!v.online&&v.ref!==t);
  const act=op=>dir(1,a,op,v.ref);
  const card=await act('card');
  assert.equal(card.minutes,1);assert.equal(card.car,2);assert.equal(card.hero,3);
  assert(!JSON.stringify(card).includes('65432100'));
  assert.equal((await dir(1,a,'list',null,{search:'ТИМ'})).total,1);
  assert.equal((await dir(1,a,'list',null,{search:'xxxxx'})).total,0);
  const {thread}=await act('chat');
  const message=await call(1,'square',{seat:a,action:'post',ref:thread,text:'Поехали?'});
  assert.equal(message.offline,true);
  await act('request');
  assert.equal((await act('card')).relation,'sent');
  const b=await enter(2);
  const seen=await call(2,'square',{seat:b,action:'history',ref:thread});assert.equal(seen.messages[0].body,'Поехали?');
  const one=(await dir(2,b)).people[0];assert.equal(one.relation,'incoming');
  await dir(2,b,'accept',one.ref);
  assert.equal((await dir(1,a,'list',null,{period:'friends'})).total,1);
  await live(2,'listing',b,{show:false});
  await denied(act('card'));
  assert.equal((await dir(1,a)).total,0);
  assert.equal((await dir(1,a,'list',null,{period:'now'})).total,1);
  await live(2,'leave',b);
  await denied(call(1,'square',{seat:a,action:'post',ref:thread,text:'hi'}));
  await live(1,'leave',a);
});
test('Rolling windows, no accidental disclosure on privacy change, no lost entries after 32',async()=>{
  now+=2*day;
  for(let i=11;i<=45;i++)await live(i,'leave',await enter(i));
  const b=await enter(4,{anonymous:true});await live(4,'leave',b);
  now+=2*day;
  const a=await enter(1),list=async(period,page=0)=>dir(1,a,'list',null,{period,page});
  assert.equal((await list('day')).total,0);
  assert.equal((await list('week')).total,36);assert.equal((await list('week',1)).people.length,4);
  const all=[...(await list('all')).people,...(await list('all',1)).people];
  assert.equal(new Set(all.map(x=>x.ref)).size,36);assert(!all.some(v=>v.name==='Player 4'));
  await dir(1,a,'block',all[0].ref);await denied(dir(1,a,'card',all[0].ref));
  now+=10*day;
  const d=await enter(1);
  assert.equal((await dir(1,d,'list',null,{period:'week'})).total,0);
  assert.equal((await dir(1,d,'list',null,{period:'month'})).total,35);
  now+=30*day;
  const e=await enter(1);
  assert.equal((await dir(1,e,'list',null,{period:'month'})).total,0);
  assert.equal((await dir(1,e,'list',null,{period:'all'})).total,35);
  await call(1,'social',{action:'policy',policy:'solo'});
  await denied(dir(1,e),'closed');
});

test('Open visits survive a two-day gap, an old client and a missing profile card',async()=>{
  const old=await enter(91,{enroll:false});
  await live(91,'leave',old);
  const idle=await enter(92);
  await db.query("UPDATE kb_live SET resident=NULL WHERE seat=$1",[idle]);
  await live(93,'leave',await enter(93),{forget:true});
  now+=2*day;
  const observer=await enter(94);
  const show=(period,search)=>dir(94,observer,'list',null,{period,search});
  assert.equal((await show('day','Player 91')).total,0);
  for(const p of ['week','month','all']){
    const [older]=(await show(p,'Player 91')).people;
    assert.equal(older.ago,2880);assert(older.ref);
    const [legacy]=(await show(p,'Player 92')).people;
    assert.equal(legacy.ago,2880);assert.equal(legacy.ref,'');
    assert.equal((await show(p,'Player 93')).total,0);
  }
});

test('Self statistics never resolve a different player from a supplied ref',async()=>{
  await call(818,'load');
  const a=await call(818,'residents',{action:'self',ref:'x'.repeat(24)});
  assert.equal(a.sessions,1);assert.equal(a.owner,false);
  assert.equal(a.wins,0);assert.equal(a.horses,0);
  now+=61000;await call(818,'activity');
  assert.equal((await call(818,'residents',{action:'self'})).sessions,2);
});
