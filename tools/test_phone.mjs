import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import vm from 'node:vm';
import fs from 'node:fs';
const window={};
vm.runInNewContext(fs.readFileSync('js/village/news.js','utf8'),{window});
const h={day:7,hour:10},notes=[];
const news=window.KubachiNews(h,()=>{},(...a)=>notes.push(a));
news.note('patrol');news.note('patrol');
const r=h.news.posts[0];
assert.equal(h.news.posts.length,1);
assert.equal(news.describe(r).k,0);
news.read();assert.equal(news.unseen(),0);
h.hour=12;assert.equal(news.describe(r).k,1);
h.hour=14;assert.equal(news.describe(r).k,2);
assert.equal(news.unseen(),1);
news.answer(1,1);news.answer(1,0);assert.equal(notes.length,1);
const gossip=news.bench(0);gossip.seen();assert(!news.bench(0));
assert(gossip.lines.join('').includes(notes[0][2]));
assert.equal(news.bench(1).lines.length,7);
// The lead is saved independently from the feed. Both routes of each story
// have two on-site checks, independent outcomes and a one-time payment.
for(const [i,kind] of ['delivery','dance','patrol','trade','work','roof'].entries()){
  for(const n of [0,1]){
    const history={day:1,hour:10},friends=[];
    const open=h=>window.KubachiNews(h,()=>{},(...x)=>friends.push(x));
    const f=open(history);
    f.follow(i);assert(!f.goal());
    f.note(kind);assert(f.options().includes(i));f.follow(i);
    const meeting=f.goal().at;
    assert(!f.choose(n,()=>false));assert(!f.settle(()=>true));
    assert(f.choose(n,g=>g.at===meeting));
    assert(!f.choose(1-n,()=>true));
    assert.notEqual(f.goal().at,meeting);
    f.pause();assert(!f.goal());
    const fresh=open(structuredClone(history));fresh.follow(i);
    assert(!fresh.settle(()=>false));
    const o=fresh.goal().option,points=fresh.book.score[o[2]];
    const silver=fresh.settle(g=>g.at===o[1]);
    assert.equal(silver,o[4]+Math.max(0,points)*5);
    assert.equal(fresh.book.score[o[2]],points+2);
    assert(!fresh.settle(()=>true));assert.equal(friends.length,1);
    fresh.follow(i);assert(!fresh.goal());assert(!fresh.options().includes(i));
  }
}
console.log('All six rumors and twelve endings, progress across reloads, location and payout checks OK');
const profile={day:1,hour:12};
const leads=window.KubachiNews(profile,()=>{},()=>{});
for(const [topic,i] of [['key',5],['dance',1],['work',4]]){
  leads.note(topic);leads.follow(i);assert(leads.choose(1,()=>true));assert(leads.settle(()=>true)>0);
}
const doc={getElementById:()=>({})};
vm.runInNewContext(fs.readFileSync('js/village/phone.js','utf8'),{window,document:doc});
let content='';
window.KubachiPhone({
 news:leads,cloud:{},el:{dataset:{},querySelector:()=>({})},residents:Array(9).fill({name:'Камиль'}),
 names:[],b:()=>'',panel:(_,body)=>content=body,para:s=>s
}).act('phArchive');
const pos=[4,1,5].map(i=>content.indexOf(leads.leads[i][0]));
assert(pos[0]>=0&&pos[0]<pos[1]&&pos[1]<pos[2]);
assert.equal(content.match(/ph-award/g).length,3);
console.log('Latest resolution comes first and each payout is present');
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const pose={x:0,z:0,a:0,car:-1};
const call=(id,op,opts={})=>play(sql,{id,name:id},{op,pose,...opts});
try{
  await schema(sql);
  for(const id of ['a','b','c']){
    await call(id,'load');
    await call(id,'save',{rev:0,state:{silver:120,highland:h,bought:[],wins:[]}});
  }
  const {room,invite,me}=await call('a','tripOpen');
  const guest=await call('b','tripJoin',{invite});
  await call('a','tripSync',{room,say:'Привет!<b>\n'+'.'.repeat(160)});
  const {peers}=await call('b','tripSync',{room});
  assert.equal(peers[0].bubble.text.length,100);
  assert(!peers[0].bubble.text.includes('<'));
  await call('a','tripSync',{room,say:[null,{id:0,text:'x'},...['Один','Два','Три'].map((text,i)=>({id:i+1,text}))]});
  await call('a','tripSync',{room});
  const burst=await call('b','tripSync',{room});
  assert.deepEqual(burst.peers[0].bubble.recent.map(x=>x.text),['Один','Два','Три']);
  // Four seats, overlapping recipient lists. Check the complete response
  // (including previews) and verify that changing pose cannot widen a thread.
  const c=await call('c','tripJoin',{invite});
  const d=await call('d','tripJoin',{invite});
  const privateBurst=[
    {id:4,text:'everyone',group:true,to:[guest.me,c.me,d.me]},
    {id:5,text:'just-two',to:[guest.me,c.me]},
    {id:6,text:'only-b',to:[guest.me]},
    {id:7,text:'only-d',to:[d.me]},
    {id:8,text:'no-recipient',to:[]},
    {id:9,text:'not-valid',to:['invalid']},
    {id:10,text:'not-valid-either',to:null}
  ];
  const accepted=await call('a','tripSync',{room,say:privateBurst});
  assert.deepEqual(accepted.ack.map(m=>m.id),[4,5,6,7]);
  assert(accepted.ack.every(m=>m.ok));
  await call('a','tripSync',{room,pose:{...pose,x:22}});
  for(const [viewer,ids,deny] of [['b',[4,5,6],['only-d']],['c',[4,5],['only-b','only-d']],['d',[4,7],['only-b','just-two']]]){
    const reply=await call(viewer,'tripSync',{room});
    const box=reply.peers.find(v=>v.pid===me).bubble;
    assert.deepEqual(box.recent.map(m=>m.id),ids);
    assert.equal(box.text,box.recent.at(-1).text);
    for(const word of [...deny,'not-valid','no-recipient'])assert(!JSON.stringify(reply).includes(word));
  }
  const moving={...pose,car:2,velocity:[7,0],run:true,seq:100};
  await call('a','tripSync',{room,pose:moving});
  await call('a','tripPulse',{room,pose:{...moving,x:3,seq:101},say:'discard'});
  const follow=()=>call('b','tripPulse',{room,pose:{...pose,ride:me,seq:202}});
  const fast=await follow();
  assert.equal(fast.poses.find(p=>p.pid===me).x,3);
  // A faster lane must also win in a full snapshot. Late samples must not
  // replace it or resurrect an old seat after the driver has exited.
  await call('a','tripPulse',{room,pose:{...moving,x:2,seq:99}});
  const latest=(await call('b','tripSync',{room})).peers.find(p=>p.pid===me);
  assert.equal(latest.seq,101);assert.equal(latest.x,3);assert(!latest.pulse);
  assert.equal((await follow()).poses.find(p=>p.pid===me).x,3);
  // Random seat IDs can contain "fm". Check actual field names, as
  // well as leaked content and the invitation value anywhere in the reply.
  const rawPulse=JSON.stringify(fast);
  assert(!/"(?:bubble|invite|fm)"\s*:|only-b|only-d|just-two|everyone/.test(rawPulse));
  assert(!rawPulse.includes(invite));
  await assert.rejects(call('outside','tripPulse',{room,pose:moving}));
  await call('a','tripSync',{room,pose:{...moving,x:7,seq:103}});
  await call('a','tripPulse',{room,pose:{...moving,x:4,seq:102}});
  assert.equal((await follow()).poses.find(p=>p.pid===me).x,7);
  await call('a','tripSync',{room,pose:{...pose,x:5,seq:104}});
  await call('a','tripPulse',{room,pose:{...moving,x:11,seq:105}});
  const afterExit=(await follow()).poses.find(p=>p.pid===me);
  assert.equal(afterExit.car,-1);assert.equal(afterExit.x,5);
  await call('d','tripLeave',{room});
  await call('c','tripLeave',{room});
  const newcomer=await call('c','tripJoin',{invite});
  assert.notEqual(newcomer.me,c.me);
  assert(!newcomer.peers.find(v=>v.pid===me).bubble);
  await call('c','tripLeave',{room});
  const lost=await call('a','tripSync',{room,say:[{id:11,text:'missed',to:[d.me]}]});
  assert.equal(lost.ack[0].ok,false);
  assert(!JSON.stringify(await call('b','tripSync',{room})).includes('missed'));
  const pay={room,rev:1,amount:25,peer:guest.me};
  for(const changes of [{amount:-1},{peer:me},{amount:130},{peer:'bad'},{rev:0}])
    await assert.rejects(call('a','give',{...pay,...changes}));
  await assert.rejects(call('c','give',pay));
  const sent=await Promise.allSettled([call('a','give',pay),call('a','give',pay)]);
  assert.equal(sent.filter(e=>e.status==='fulfilled').length,1);
  const {history}=await call('b','bank');
  assert.equal(history.length,1);
  const claim={ref:history[0].ref,rev:1};
  await assert.rejects(call('c','collect',claim));
  await assert.rejects(call('b','collect',{...claim,rev:0}));
  await call('b','collect',claim);
  await assert.rejects(call('b','collect',{...claim,rev:2}));
  assert.equal((await call('a','load')).state.silver,95);
  assert.equal((await call('b','load')).state.silver,145);
  assert.equal((await call('a','bank')).history[0].claimed,true);
  assert.equal((await call('a','load')).state.highland.news.posts[0].answer,1);
  console.log('Village stories, both benches, duplicate reply, chat, revisioned silver, duplicate give & collect OK');
}finally{await db.close()}
