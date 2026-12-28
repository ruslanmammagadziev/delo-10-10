// Test true server routes against an isolated PostgreSQL instance. No external calls.
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const db=new PGlite();
const sql=async(parts,...args)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
before(async()=>{await schema(sql);await schema(sql)});
after(async()=>await db.close());
const uid=n=>'7400769'+n;
const api=(n,op,extra={},query=sql)=>play(query,{id:uid(n),name:'actor'+n},{op,...extra});
const action=(n,action,fields)=>api(n,'clan',{action,...fields});
const get=async n=>(await action(n,'get')).clan;
const profile=n=>api(n,'load');
const save=async(n,state)=>api(n,'save',{rev:(await profile(n)).rev,state});
const init=async(n,veg=3,metal=2)=>save(n,{silver:507,bought:[],wins:[],farm:{veg,other:'ok'},
  highland:{own:[0,3],auto:0,paint:[4,0,0,2],metal,other:'garage'}});
async function group(n,size=3){
 for(let i=0;i<size;i++)await init(n+i);
 const H=await action(n,'create',{name:'Двор '+n,badge:3});
 for(let i=1;i<size;i++)await action(n+i,'join',{code:H.clan.code});
 return get(n);
}
const me=c=>c.members.find(m=>m.me).ref;
const change=(n,c,action,x={},query)=>api(n,'clan',{id:c.id,rev:c.rev,action,model:0,...x},query);
const deny=(pr,status)=>assert.rejects(pr,e=>status?e.status===status:e.status>=400&&e.status<500);
const packet=(cl,rev,item='veg',amount=1)=>({clan:cl.id,version:cl.rev,item,amount,rev});
const supply=async(n,cl,item='veg',amount=1)=>api(n,'supply',packet(cl,(await profile(n)).rev,item,amount));
const ok=results=>results.filter(t=>t.status==='fulfilled').length;
const total=async(n,size,item)=>{
 const key=item==='veg'?'farm':'highland';
 let sum=(await get(n)).stores[item]||0;
 for(let k=n;k<n+size;k++)sum+=(await profile(k)).state[key][item]||0;
 return sum;
};
test('Keys are personal, visible only to members, and allow simultaneous parking of equal models',async()=>{
 const h=await group(10);const m=me(await get(11));const profileBefore=await profile(11);
 const h1=(await change(11,h,'park')).clan;
 assert.deepEqual(h1.loans[m],{car:0,paint:4});
 assert.deepEqual((await get(12)).loans,h1.loans);assert.deepEqual((await get(10)).loans,h1.loans);
 await deny(change(10,h1,'unpark',{ref:m}),409);
 const h2=(await change(12,h1,'park')).clan;
 assert.equal(Object.keys(h2.loans).length,2);
 const h3=(await change(11,h2,'unpark')).clan;assert(!h3.loans[m]);assert.equal(Object.keys(h3.loans).length,1);
 assert.deepEqual((await profile(11)).state,profileBefore.state);
 const outside=await action(15,'preview',{code:h.code});assert.equal(outside.clan,null);
 const payload=JSON.stringify(outside);for(const s of [m,'loans','stores','7400769'])assert(!payload.includes(s));
 await init(15);await deny(change(15,h3,'park'));await deny(change(15,h3,'unpark',{ref:m}));
});
test('Park requires the selected, owned model and uses server paint only',async()=>{
 const c=await group(20,2);const m=me(await get(21));
 for(const model of [3,-1,12,null,'0',0.5])await deny(change(21,c,'park',{model}));
 const P=await profile(21);P.state.highland.auto=8;await save(21,P.state);await deny(change(21,c,'park',{model:8}));
 P.state.highland.auto=3;await save(21,P.state);
 const done=await change(21,c,'park',{model:3,paint:6});assert.deepEqual(done.clan.loans[m],{car:3,paint:2});
});
test('Leaving, kick and owner handoff revoke only that member’s keys, stock remains with the group',async()=>{
 const h=await group(30,4),a=me(h),b=me(await get(31)),c=me(await get(32)),d=me(await get(33));
 for(let n=30;n<=33;n++)await change(n,await get(n),'park');
 await supply(30,await get(30),'metal');await supply(33,await get(30),'veg');
 await change(33,await get(33),'leave');
 assert(!(await get(30)).loans[d]);assert.equal(await get(33),null);
 await change(30,await get(30),'kick',{ref:c});assert.equal(await get(32),null);
 let left=await get(30);assert(!left.loans[c]);assert(left.loans[a]&&left.loans[b]);
 await deny(change(30,left,'leave'));await change(30,left,'promote',{ref:b});
 await change(30,await get(30),'leave');
 left=await get(31);assert.deepEqual(Object.keys(left.loans),[b]);assert.deepEqual(left.stores,{metal:1,veg:1});
 for(const n of [30,32,33]){await deny(supply(n,left,'metal',-1));await deny(change(n,left,'park'))}
 await supply(31,left,'metal',-1);assert.equal((await profile(31)).state.highland.metal,3);
 const after=await get(31);await action(33,'join',{code:after.code});
 const back=await get(33);assert.notEqual(me(back),d);assert(!back.loans[d]&&!back.loans[me(back)]);
});
test('Lost acknowledgement, duplicate packets and competing last-item claims conserve goods and silver',async()=>{
 for(const [n,item] of [[40,'veg'],[50,'metal']]){
   const c=await group(n);const initial=await total(n,3,item);
   const p=await profile(n);const data=packet(c,p.rev,item);
   const receipts=await Promise.all([api(n,'supply',data),api(n,'supply',data)]);
   assert.deepEqual(receipts[0],receipts[1]);assert.equal(receipts[0].rev,p.rev+1);
   assert.equal((await get(n)).stores[item],1);
   const latest=await get(n);assert.equal(latest.rev,c.rev+1);
   const [b,candidate]=await Promise.all([profile(n+1),profile(n+2)]);
   const pair=[packet(latest,b.rev,item,-1),packet(latest,candidate.rev,item,-1)];
   const outcomes=await Promise.allSettled(pair.map((pkt,i)=>api(n+1+i,'supply',pkt)));
   assert.equal(ok(outcomes),1);
   const winner=outcomes.findIndex(t=>t.status==='fulfilled');
   assert.deepEqual(await api(n+1+winner,'supply',pair[winner]),outcomes[winner].value);
   assert.deepEqual(await api(n,'supply',data),receipts[0]);assert.equal((await get(n)).stores[item],0);
   assert.equal(await total(n,3,item),initial);
   for(let i=n;i<n+3;i++){
     const {state}=await profile(i);assert.equal(state.silver,507);assert.equal(state.farm.other,'ok');assert.equal(state.highland.other,'garage');
   }
   await deny(supply(n,await get(n),item,-1));assert.equal(await total(n,3,item),initial);
 }
});
test('Invalid transfer, depleted bag, stale save and stale group version change neither side',async()=>{
 const c=await group(60,2);const P=await profile(60);
 P.state.farm.veg=0;await save(60,P.state);
 await deny(api(60,'supply',packet(c,P.rev,'metal')),409);
 const fresh=await profile(60);await deny(supply(60,c,'veg',1),409);
 for(const amount of ['1',0,2,-2,1.5,null])await deny(api(60,'supply',packet(c,fresh.rev,'metal',amount)),400);
 for(const item of ['silver','cars','wood',null,'veg.foo'])await deny(api(60,'supply',packet(c,fresh.rev,item)),400);
 const today=await get(60);assert.equal(today.rev,c.rev);assert.deepEqual(today.stores,{});
 await change(61,c,'park');await deny(supply(60,c,'metal'),409);
 const after=await profile(60);assert.equal(after.rev,fresh.rev);assert.deepEqual(after.state,fresh.state);
});
test('Kicking a member while they are saving keys cannot leave phantom keys in the courtyard',async()=>{
 const c=await group(70);const ref=me(await get(71));
 let kicked=false;
 const barrier=async(parts,...args)=>{
   if(!kicked&&/UPDATE kb_clans SET rev/.test(parts.join(''))){
     kicked=true;await change(70,c,'kick',{ref});
   }
   return sql(parts,...args);
 };
 await deny(change(71,c,'park',{},barrier));assert(kicked);assert(!(await get(70)).loans[ref]);assert.equal(await get(71),null);
});
test('Stock and a concurrent parking request cannot override each other at the same revision',async()=>{
 const c=await group(80);
 const outcomes=await Promise.allSettled([change(81,c,'park'),supply(82,c,'metal')]);
 assert.equal(ok(outcomes),1);const latest=await get(80);assert.equal(latest.rev,c.rev+1);
 if(outcomes[0].status==='fulfilled')await supply(82,latest,'metal');else await change(81,latest,'park');
 const final=await get(80);assert.equal(Object.keys(final.loans).length,1);assert.equal(final.stores.metal,1);assert.equal(await total(80,3,'metal'),6);
});
test('Planning to leave keys does not publish a vehicle removed from the garage before commit',async()=>{
 const c=await group(90);const ref=me(await get(91));
 let revised=false;
 const barrier=async (parts,...args)=>{
   if(!revised&&/UPDATE kb_clans SET rev/.test(parts.join(''))){
     revised=true;const P=await profile(91);
     Object.assign(P.state.highland,{auto:3,own:[3]});await save(91,P.state);
   }
   return sql(parts,...args);
 };
 await deny(change(91,c,'park',{},barrier));assert(revised);assert(!(await get(90)).loans[ref]);
});
test('An unrelated participant may not withdraw from another clan using leaked id and version',async()=>{
 const groups=await group(100),other=await group(110,2);
 await supply(100,groups,'metal');const current=await get(100);const before=await profile(110);
 await deny(supply(110,current,'metal',-1),409);await deny(supply(110,current,'veg',1),409);
 assert.equal((await get(100)).stores.metal,1);
 const updated=await get(110);assert.equal(updated.rev,other.rev);assert.deepEqual(updated.stores,{});
 assert.deepEqual((await profile(110)).state,before.state);
});
test('The normal game save API retries one lost supply reply, reconciles the item count and does not lose personal silver',async()=>{
 const c=await group(120,2);let requests=0;
 const scope={
   window:{Telegram:{WebApp:{initData:'fixture'}},addEventListener(){}},
   document:{querySelectorAll:()=>[],addEventListener(){}},location:{hash:'',search:''},
   URLSearchParams,AbortController,localStorage:{getItem(){},setItem(){}},setTimeout:()=>0,clearTimeout(){},
   async fetch(_,options){
     const q=JSON.parse(options.body),data=await api(121,q.op,q);
     if(q.op==='supply'&&++requests===1)throw Error('connection interrupted');
     return {ok:true,json:async()=>structuredClone(data)};
   }
 };
 runInNewContext(readFileSync(new URL('../js/village/cloud.js',import.meta.url),'utf8'),scope);
 const cloud=scope.window.KubachiCloud,local=await cloud.boot;
 const before=local.farm.veg;
 await cloud.transfer('supply',{clan:c.id,version:c.rev,item:'veg',amount:1},local,r=>{local.farm.veg=r.balance});
 for(let i=0;i<100&&!cloud.saved;i++)await new Promise(resolve=>setTimeout(resolve,5));
 assert.equal(requests,2);assert(cloud.saved&&!cloud.conflict);
 assert.equal(local.farm.veg,before-1);assert.equal((await get(120)).stores.veg,1);
 const {state}=await profile(121);assert.equal(state.farm.veg,local.farm.veg);assert.equal(state.silver,507);
});
