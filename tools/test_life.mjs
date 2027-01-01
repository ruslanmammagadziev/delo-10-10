import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';

const w={};
for(const f of ['life_lanes','life_cases','life_stories','life'])
  runInNewContext(readFileSync(new URL('../js/village/'+f+'.js',import.meta.url),'utf8'),{window:w});
const sites=w.KubachiLanes;
const plots=new Set(),events=w.KubachiLifeCases;
assert.equal(sites.length,1005);
assert.equal(events.length,24);
for(const [x,z,a,d,X,Z,U,V] of sites){
  assert.ok([x,z,a,d,X,Z,U,V].every(Number.isFinite));
  const [u,v]=[x+Math.cos(a)*1.65,z+Math.sin(a)*1.65];
  assert.ok(Math.min(Math.hypot(X-u,Z-v),Math.hypot(U-u,V-v))>=2.9);
  plots.add(d);
}
assert.ok(plots.size>=18);
function playLocal(h={day:1,hour:12,rep:0}){
  const p={car:-1,a:0,x:0,z:0},trip={},spots=sites.slice(0,20);
  const result={cash:0,open:'',log:[]},memory=new Map();
  const world={pass:()=>true,ground:()=>0,ready:()=>true};
  const pedestrians={
    resident(q){const value=Object.assign(memory.get(q.pid)||{},q);memory.set(q.pid,value);return value},
    forget(k){memory.delete(k)}
  };
  function save(){result.saved=JSON.parse(JSON.stringify(h))}
  const api=w.KubachiLife({p,world,spots,trip,h,pedestrians,save,names:Array(20).fill('Тест'),
    b:(id,label)=>'['+id+']'+label,card:(id,label)=>'['+id+']'+label,para:x=>x,row:(...a)=>a.join(''),list:(...a)=>a.join(''),
    sheet:(title,body)=>{result.open=body;result.title=title},close:()=>{result.open=''},
    voice:{neighbour(who,text,o){result.voice=text;result.cut=o?.recording?.join()},greet(){}},
    locate(){},occupied:()=>p.car>=0,toast:msg=>result.log.push(msg),news:{note(){}},
    credit:n=>{result.cash+=n;save()}
  });
  function approach(i){
    api.clear();
    const [x,z,a]=sites[i];
    Object.assign(p,{x:x-.91*Math.sin(a),z:z+.91*Math.cos(a),a:a-Math.PI/2});
    const crowd=api.step(.02,[p]);
    assert.ok(crowd.length<=10&&crowd.length>0);
    assert.equal(api.prompt()?.[0],'lifeTalk'+2*i);
    api.act(api.prompt()[0]);
  }
  return {h,trip,p,result,api,approach,act:api.act,memory};
}

const v=playLocal();
const samples=new Map();
for(let i=0;i<sites.length;i++){
  const stable=v.api.person(i*2);
  const history=[8,12,18,23].map(hour=>v.api.activity(i,{hour,day:1}));
  assert.equal(history[0].period,0);assert.equal(history[3].period,3);
  assert.equal(v.api.person(i*2),stable);
  for(const hour of [12,8,18,23]){
    if(samples.size===events.length)break;
    v.h.hour=hour;
    v.approach(i);
    const story=events.findIndex(e=>e[0]===v.result.title);
    assert.notEqual(story,-1);
    samples.set(story,[i,hour]);
  }
}
assert.equal(samples.size,24);
for(const [k,[i,hour]] of samples){
  const c=events[k];
  for(let branch=0;branch<2;branch++){
    let r=playLocal({day:1,hour,rep:0});
    r.approach(i);r.act('lifeAccept');
    const job=r.h.neighbours.job;
    assert.equal(job.k,k);
    if(k<12){
      assert.notEqual(job.b,i);
      r.act('lifePick1');r.act('lifeChoose0');assert.equal(job.side,-1);
      r=playLocal(r.result.saved);
      assert.equal(r.api.goal().at,'life');
      r.approach(job.b);r.act('lifePick'+(branch+1));
    }
    r.act('lifeChoose'+branch);
    if(k<12){
      assert.equal(r.result.cut,'dvor'+Math.floor(k/4)+','+(5*(k%4)+3+branch));
      r.approach(i);
      assert.equal(r.result.cut,'echo'+Math.floor(k/4)+','+(2*(k%4)+branch));
    }
    assert.ok(r.result.voice.includes(c[4+branch][2]));
    assert.ok(!r.result.open.includes(c[4+branch][2]));
    r.act('lifeFinish');
    const cash=r.result.cash;
    assert.ok(cash>0);r.act('lifeFinish');assert.equal(r.result.cash,cash);
    assert.equal(r.h.neighbours.job,undefined);
    assert.equal(r.h.neighbours.book.length,1);
    const future=playLocal(r.result.saved);future.h.day++;
    future.approach(i);
    assert.ok(future.result.voice.includes(c[4+branch][3]));
    assert.ok(!future.result.open.includes(c[4+branch][3]));
    assert.equal(future.api.work(i,99),c[4+branch][4]);
  }
}
v.approach(3);
v.api.hit(v.api.actors.find(x=>x.lane===3),5);
v.approach(3);assert.ok(v.result.open.includes('lifeSorry'));v.act('lifeSorry');
assert.ok(!v.h.neighbours.ties[3]);
v.p.car=0;assert.equal(v.api.prompt(),null);
v.api.clear();assert.equal(v.memory.size,0);assert.equal(v.api.actors.length,0);
v.trip.state={started:10000,me:'A',peers:[]};
v.trip.now=()=>10000;assert.equal(v.api.clock().hour,9.5);
v.trip.now=()=>10000+2227500;assert.equal(v.api.clock().day,2);

// Exercise the same row-lock path used by the game with opposite decisions.
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
await schema(sql);
const call=(n,op,extra={})=>play(sql,{id:String(150+n),name:'tester'+n},{op,pose:{x:1,z:1,a:0},...extra});
for(const i of [0,1])await call(i,'load');
const {room,invite}=await call(0,'tripOpen');
await call(1,'tripJoin',{invite});
const sync=(n,errand)=>call(n,'tripSync',{room,pose:{a:0,x:1,z:1,errand}});
for(const first of [1,0]){
  const msg=[0,1,first];
  const answers=await Promise.all([sync(0,[...msg,first]),sync(1,[...msg,1-first])]);
  assert.equal(answers[0].errand[3],answers[1].errand[3]);
  assert.deepEqual((await sync(0,[...msg,1-first])).errand,answers[0].errand);
  await sync(0);assert.equal((await sync(1)).peers[0].errand,undefined);
}
assert.equal((await sync(0,[0,1005,0,0])).errand,undefined);
// A neighbour's house is a distinct room, including address zero. Leaving it
// must clear both the address and the tea settings in the shared row.
const publish=pose=>call(0,'tripSync',{room,pose:{a:0,x:1,z:1,car:-1,...pose}});
const see=async()=> (await sync(1)).peers[0];
for(const visit of [0,4,1004]){
  await publish({inside:22,visit,roomPos:[.38,-.68],guestSeat:1,guestTray:2,guestSip:Date.now()});
  const guest=await see();
  assert.deepEqual([guest.inside,guest.visit,guest.guestSeat,guest.guestTray],[22,visit,1,2]);
  assert.deepEqual(guest.roomPos,[.38,-.68]);
  await publish({inside:0,kinDrivers:[0,1004,1005,2]});
  const outside=await see();
  assert.deepEqual(outside.kinDrivers,[0,1004]);
  for(const k of ['visit','roomPos','guestSeat','guestTray','guestSip'])assert.equal(outside[k],undefined);
}
await publish({inside:22,visit:1005,roomPos:[1,1]});
assert.equal((await see()).visit,undefined);
assert.equal((await see()).kinDrivers,undefined);
await db.close();
console.log('OK · 1005 addresses, 24 stories × 2 endings, saves, callbacks and room choice arbitration');
