import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

let time=100000,serial=0,seat='a'.repeat(24),room='r'.repeat(24);
const other='b'.repeat(24),listeners={},timers=new Map(),sent=[],leaves=[],notices=[];
const window={addEventListener(k,fn){listeners[k]=fn}};
const document={...window,hidden:false};
const ctx={window,document,Date:{now:()=>time},performance:{now:()=>time},
  setTimeout(fn,ms){timers.set(++serial,{fn,at:time+ms});return serial},
  clearTimeout(id){timers.delete(id)}};
vm.runInNewContext(readFileSync('js/village/trip.js','utf8'),ctx);
async function tick(ms=0){
  const to=time+ms;
  for(let n=0;n<500;n++){
    for(let i=0;i<6;i++)await Promise.resolve();
    const task=[...timers].filter(([,v])=>v.at<=to).sort((a,b)=>a[1].at-b[1].at)[0];
    if(!task){time=to;return}
    time=task[1].at;timers.delete(task[0]);task[1].fn();
  }
  throw Error('runaway retries');
}
const pose={x:0,z:0,car:-1,a:0,speed:0};
const snapshot=(stage=0)=>({room,me:seat,now:time,stage,started:1,peers:[
  {...pose,pid:other,name:'Друг',at:time,seq:time}]});
const api=(op,q)=>{
  if(op==='tripOpen')return Promise.resolve(snapshot());
  if(op==='tripLeave'){leaves.push(q);return Promise.resolve({})}
  assert.equal(op,'tripSync');
  return new Promise((resolve,reject)=>sent.push({q,resolve,reject}));
};
const trip=window.KubachiTrip({api,ready:true,profile:'a'},pose,()=>{},s=>notices.push(s));
await trip.enter();
assert.equal(trip.direct(other),'unavailable');
trip.send({duel:{action:'join'}});
await tick();
const build=[1,2];
trip.send({duel:{action:'tune',builds:[0]}});
trip.send({duel:{action:'tune',builds:build}});
build[0]=9;
trip.send({duel:{action:'bots',count:2}});
trip.send({duel:{action:'go'}});
trip.send({team:{op:'take',rev:5}});
trip.send({chase:{action:'cover'}});
trip.send({say:[{id:12,text:'Привет',to:[other]}]});
assert.equal(sent.length,1);
sent[0].reject(Error('timeout'));
await tick(120);
assert.equal(sent[0].q.actionSeq,sent[1].q.actionSeq);
assert.ok(sent[0].q.pose.seq<sent[1].q.pose.seq);
assert.equal(sent[1].q.seat,seat);
sent[1].resolve({...snapshot(),dedup:true});
await tick();
assert.deepEqual(Array.from(sent[2].q.duel.builds),[1,2]);
for(const [k,action] of ['tune','bots','go','take','cover','Привет'].entries()){
  const {q,resolve,reject}=sent[k+2];
  assert.equal(q.duel?.action||q.team?.op||q.chase?.action||q.say[0].text,action);
  assert.ok(q.actionSeq>sent[k+1].q.actionSeq);
  if(action==='take')reject(Error('invalid'));else resolve(snapshot());
  await tick();
}
assert.equal(sent.length,8);
const pull={deal:{op:'do',id:'sofa',phase:3,action:'pull'}};
trip.send(pull);trip.send(pull);await tick();
assert.equal(trip.pendingDeal.action,'pull');
assert.equal(sent.length,9,'only one gesture in flight');
sent[8].reject(Error('timeout'));await tick(150);
assert.equal(trip.pendingDeal.action,'pull');
assert.equal(sent.at(-1).q.actionSeq,sent[8].q.actionSeq);
sent.at(-1).resolve({...snapshot(),dedup:true});await tick();
assert.equal(trip.pendingDeal,undefined,'ready after server response');
trip.send({stage:1});await tick();
const prev=sent.at(-1);
document.hidden=true;listeners.visibilitychange();await tick(6200);
assert.equal(trip.linkState(other),'lost');
document.hidden=false;listeners.visibilitychange();await tick();
const retry=sent.at(-1);
assert.notEqual(prev,retry);
assert.equal(retry.q.actionSeq,prev.q.actionSeq);
retry.resolve(snapshot(1));await tick();prev.resolve(snapshot());await tick();
assert.equal(trip.state.stage,1);
assert.equal(trip.linkState(other),'ok');
assert.equal(trip.linkState('gone'),'lost');
trip.send({stage:2});await tick();
const late=sent.at(-1);
trip.leave();assert.equal(leaves[0].seat,seat);assert(leaves[0].seq>late.q.pose.seq);
seat='c'.repeat(24);room='d'.repeat(24);await trip.enter();
late.reject(Error('closed'));await tick(510);
assert.equal(trip.state.me,seat);assert.equal(sent.at(-1).q.stage,undefined);
trip.leave();
console.log('Ordered actions, immutable tuning, timeout dedup, permanent rejection, background retry and room isolation passed');
