import {PGlite} from '@electric-sql/pglite';
import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {schema,play} from '../server/kubachi.mjs';
const db=new PGlite(),clock=Date.now;
let now=clock(),seq=now;
const sql=async(p,...args)=>(await db.query(p.reduce((q,k,i)=>q+(i?'$'+i:'')+k,''),args)).rows;
const call=(n,op,extra)=>play(sql,{id:'65432100'+n,name:n===2?'Тимур':'Player '+n},{op,...extra});
const live=(n,action,seat,extra)=>call(n,'live',{action,seat,seq:++seq,enroll:true,visits:true,pose:{x:0,z:0,a:0,hero:3,car:2},...extra});
const enter=async(n,extra)=>(await live(n,'arrive',null,extra)).seat;
const denied=(promise,code='expired')=>assert.rejects(promise,{message:code});
before(async()=>{Date.now=()=>now;await schema(sql);await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
const pose=(car,extra)=>({car,x:0,z:car<0?1.58:0,a:0,...extra});
const claim=(n,seat,peer,extra)=>call(n,'takeCar',{seat,peer,car:1,kind:'driver',...extra});
test('Public handoff is local, exclusive and never transfers the garage',async()=>{
  for(const i of [1,2,3])await call(i,'load');
  const a=await enter(1,{pose:pose(-1)}),b=await enter(2,{pose:pose(1)}),c=await enter(3,{pose:pose(-1)});
  const update=p=>live(2,'sync',b,{pose:p,directory:true,compact:true,pack:1});
  for(const extra of [{sale:true},{speed:9},{x:30},{racing:true}]){
    await update(pose(1,extra));
    await denied(claim(1,a,b),'unavailable');
  }
  await update(pose(1,{paint:2,kit:19}));
  const results=await Promise.allSettled([claim(1,a,b),claim(3,c,b)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='fulfilled').value.kit,19);
  const driver=await update(pose(1));
  assert.equal(driver.taken?.kind,'driver');
  assert(!(await live(1,'sync',a,{pose:pose(-1),directory:true})).taken);
  now+=7000;
  await live(1,'sync',a,{pose:pose(-1)});
  await update(pose(-1,{park:pose(1)}));
  await claim(1,a,b,{kind:'park'});
  assert.equal((await update(pose(-1))).taken.kind,'park');
  now+=7000;
  await live(1,'sync',a,{pose:pose(-1)});
  await update(pose(-1,{district:{rows:[[14,0,0,0,7,0,0,1,1,0,0,1,0,.8,0,1,0,0]]}}));
  const uaz=await claim(1,a,b,{kind:'street',slot:14,car:7});
  assert.equal(uaz.police,'uaz');
  assert.equal((await update(pose(-1))).taken.slot,14);
});
test('A private trip can release the car only to a nearby member',async()=>{
  const {room,me:a,invite}=await call(4,'tripOpen',{pose:pose(-1,{seq:++seq})});
  const {me:b}=await call(5,'tripJoin',{pose:pose(1,{seq:++seq}),invite});
  await denied(claim(6,a,b,{room}),'unavailable');
  await claim(4,a,b,{room});
  const v=await call(5,'tripSync',{seat:b,room,pose:pose(1,{seq:++seq})});
  assert.equal(v.taken?.kind,'driver');
  await denied(claim(4,a,b,{room}),'unavailable');
});

test('First heartbeat after rollout works before any new admission',async()=>{
  const seat=await enter(1,{pose:pose(-1)});
  await sql`ALTER TABLE kb_live DROP COLUMN taken`;
  const r=await live(1,'sync',seat,{pose:pose(-1),directory:true});
  assert.equal(r.seq,seq);
  assert.equal(r.taken,undefined);
});
