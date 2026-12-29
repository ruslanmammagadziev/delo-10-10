// Two real clients and an in-memory database. Timer and DOM are deterministic.
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const db=new PGlite();
const sql=async(parts,...args)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
const api=(n,op,data)=>play(sql,{id:'64000'+n,name:'person'+n},{op,...data});
const list=n=>api(n,'social',{action:'list'});
const act=(n,action,args)=>api(n,'social',{action,...args});
const src=name=>readFileSync(new URL('../js/village/'+name+'.js',import.meta.url),'utf8');
const sources=[src('trip'),src('together')];
function client(n){
 const timers=new Map(),log=[],storage={};let tid=0;
 const el={setAttribute(){},addEventListener(){},querySelector:()=>destination};
 const destination={};const window={addEventListener(){}};
 const document={body:{appendChild(){}},addEventListener(){},createElement:()=>el};
 const scope=vm.createContext({window,document,Date,performance,console,URLSearchParams,
   setTimeout(fn,t){timers.set(++tid,fn);return tid},clearTimeout(id){timers.delete(id)},
   localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]}});
 sources.forEach(code=>vm.runInContext(code,scope));
 const p={x:0,z:0,car:-1,a:0,speed:0,ride:''};
 const cloud={profile:String(n),ready:true,api:async(op,q)=>{
   log.push(op+':'+(q.action||''));
   try{return await api(n,op,q)}catch(e){log.push('ERROR '+e.message);throw e}
 }};
 const toast=t=>log.push('toast:'+t);
 const trip=window.KubachiTrip(cloud,p,()=>{},toast);
 const t=window.KubachiTogether({trip,cloud,el,p,toast,tg:{back(){}},opened:()=> 'friends',html:String,b:(id,s)=>id+'('+s+')',icon:()=>'',scene:()=> 'cafe',
  sheet(){},close(){},back(){},show(){},place:(x,z,a)=>Object.assign(p,{x,z,a}),arrival:r=>log.push('arrived')});
 const poll=async()=>{
  t.refresh();
  const first=[...timers].find(([,f])=>f.name==='poll');assert(first);
  timers.delete(first[0]);await first[1]();
 };
 return {n,trip,t,p,log,poll,content:()=>destination.innerHTML};
}
async function pair(i){
 const [a,b]=await Promise.all([list(i),list(i+1)]);
 await act(i,'request',{pass:b.pass});await act(i+1,'accept',{code:a.code});
 await act(i,'policy',{policy:'open'});await act(i+1,'policy',{policy:'open'});
 const A=client(i),B=client(i+1);
 await Promise.all([A.poll(),B.poll()]);
 assert(A.content().includes('К другу'));assert(B.content().includes('К другу'));
 return {a,b,A,B};
}
before(async()=>await schema(sql));after(async()=>await db.close());
async function match(A,B){
 for(let i=0;i<5;i++)await Promise.all([A.poll(),B.poll()]);
 const res=[A,B].map(u=>({user:u.n,room:u.trip.state?.room,log:u.log}));
 assert(A.trip.state&&A.trip.state.room===B.trip.state?.room,JSON.stringify(res));
 assert.equal(Number(A.trip.state.mine)+Number(B.trip.state.mine),1);
}
test('Two actual clients: one tap joins another player still in solo',async()=>{
 const {b,A,B}=await pair(10);
 await A.t.act('so:join:'+b.code);
 await match(A,B);
});
test('Two actual clients: both tap «К другу» before either poll returns',async()=>{
 const {a,b,A,B}=await pair(20);
 await Promise.all([A.t.act('so:join:'+b.code),B.t.act('so:join:'+a.code)]);
 await match(A,B);
});
test('Cross-device resume from the shared server record after restarting a Telegram WebView',async()=>{
 const {A,B,b}=await pair(30);await B.trip.enter();await A.poll();
 await A.t.act('so:join:'+b.code);await match(A,B);
 const C=client(30);await C.poll();assert(C.content().includes('Вернуться'));
 await C.t.act('so:resume');assert.equal(C.trip.state?.me,A.trip.state.me,JSON.stringify(C.log));
 assert.equal(C.trip.state?.room,B.trip.state.room);
});
test('Explicit leave from the return prompt clears server record instead of trapping the player',async()=>{
 const {A,B,b}=await pair(40);await B.trip.enter();await A.poll();await A.t.act('so:join:'+b.code);await match(A,B);
 const C=client(40);await C.poll();await C.t.act('so:forget');await C.poll();assert(!C.content().includes('Вернуться'),JSON.stringify(C.log));
 assert(!(await list(40)).resume);
});
test('Returning to a moving vehicle from a fresh session attaches to actual driver, not old point',async()=>{
 const {A,B,b}=await pair(50);await B.trip.enter();await A.poll();await A.t.act('so:join:'+b.code);await match(A,B);
 const session=B.trip.state;
 let seq=Date.now()+100;
 const state=(num,r,extra)=>api(num,'tripSync',{room:r.room,seat:r.me,pose:{a:0,x:0,z:0,seq:++seq,...extra}});
 const v=await state(51,session,{car:11,driveStart:200});
 const r=await state(50,A.trip.state,{car:-1,ride:session.me,rideVehicle:v.vehicle});assert.equal(r.ride,session.me);
 await state(51,session,{car:11,driveStart:200,x:120,z:7,velocity:[8,0]});
 const C=client(50);await C.poll();assert(C.content().includes('Вернуться в машину'));
 await C.t.act('so:resume');assert.equal(C.trip.state?.me,A.trip.state.me,JSON.stringify(C.log));
 assert.equal(C.trip.state?.room,B.trip.state.room);assert.equal(C.p.ride,B.trip.state.me);assert.equal(C.p.rideVehicle,v.vehicle);
 assert.equal(C.p.x,120);assert.equal(C.p.z,7);assert(C.p.rideConfirmed);
});
test('Queue for next race stays pending during race, sends after host confirms',async()=>{
 const {A,B,b}=await pair(60);await B.trip.enter();await act(61,'list',{scene:'race'});await A.poll();
 assert(A.content().includes('На следующий старт'));
 B.trip.state.duel={phase:'live'};await A.t.act('so:queue:'+b.code);await B.poll();
 assert(!B.content().includes('Ждёт следующего старта'));
 B.trip.state.duel={phase:'done'};await B.poll();assert(B.content().includes('Ждёт следующего старта'));
 const invite=(await list(61)).calls.find(t=>!t.out);await B.t.act('so:yes:'+invite.ref);await A.poll();
 assert(!A.trip.state);const offer=(await list(60)).calls.find(t=>!t.out);await A.t.act('so:yes:'+offer.ref);await match(A,B);
});
test('An open recipient at capacity cannot auto-accept an eleventh participant',async()=>{
 const {A,B,b}=await pair(70);const room=await B.trip.enter();
 for(let j=72;j<81;j++)await api(j,'tripJoin',{social:true,pose:{x:0,z:0,a:0,seq:Date.now()},invite:room.invite});
 await A.poll();assert(!A.content().includes('К другу'));assert(A.content().includes('Мест нет'));
});
