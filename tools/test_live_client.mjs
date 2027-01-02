import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=name=>readFileSync(new URL('../js/village/'+name+'.js',import.meta.url),'utf8');
const noop=()=>{};
function instance(){
  let t=1000,open='',last=0;
  const listeners={},apiCalls=[],wait=[],toasts=[];
  const addEventListener=(key,fn)=>{listeners[key]=fn};
  const window={addEventListener},document={addEventListener,getElementById:()=>null};
  const box={innerHTML:'',closest:()=>null,contains:()=>false};
  const p={x:10,z:10,a:0,hero:2,car:-1,inside:0};
  const trip={remembered:()=>false},social={policy:'ask',open:noop,act:noop,refresh:noop};
  const now=()=>1800000000000+t;
  const performance={now:()=>t};
  runInNewContext(source('live_world'),{window,document,performance,Date:{now}});
  const cloud={ready:true,api:async (op,q)=>{
    apiCalls.push({op,...q});
    if(q.action==='leave')return {left:true};
    if(q.seq)last=q.seq;
    return new Promise(resolve=>wait.push((peers=[],seat='B',delta={})=>resolve({...delta,peers,seat,name:'Искра 20',now:now(),seq:last})));
  }};
  const close=()=>{open=''};
  const spots=Array.from({length:20},()=>[0,0,0]);
  const live=window.KubachiLiveWorld({p,cloud,trip,social,el:{addEventListener,querySelector:()=>box},
    b:(key,label)=>key+' '+label,html:String,icon:()=>'',sheet:(_,body,id)=>{open=id},opened:()=>open,
    spots,names:[],cars:[],toast:s=>toasts.push(s),go:noop,blocked:()=>false,tg:{back:noop},close});
  const tick=(ms=250)=>{t+=ms;live.tick(t,Math.min(ms/1000,.06))};
  const guest=(overrides={})=>({pid:'A',name:'Сокол 10',at:now(),x:11,z:10,a:0,car:-1,speed:0,lift:0,
    inside:0,ix:0,iz:0,...overrides});
  async function start(peers=[guest()]){
    live.list();const on=live.act('lv:enter');wait.shift()(peers);await on;assert.equal(live.active,true);
  }
  return {p,cloud,trip,social,apiCalls,wait,box,document,listeners,live,start,guest,tick,toasts,close,now};
}
const flushed=()=>new Promise(r=>setImmediate(r));
test('A link is not consent. Close, reopen and a late response cannot opt a player in',async()=>{
  const {live,apiCalls,close,wait,box}=instance();
  live.list();assert.ok(box.innerHTML.includes('Войти в общее село'));assert.equal(apiCalls.length,0);
  const on=live.act('lv:enter');assert.equal(apiCalls[0].consent,true);
  live.cancelEntry();close();live.list();wait.shift()();await on;
  assert.equal(live.active,false);assert.equal(apiCalls.at(-1).action,'leave');
  assert.ok(apiCalls.at(-1).seq>apiCalls[0].seq);
});
test('RP offers an explicit next step without switching a private player to public play',async()=>{
  for(const key of ['hidden','solo','private','resume']){
    const {live,trip,social,tick,box,apiCalls}=instance();
    if(key==='private')trip.state={};
    else if(key==='resume')social.pendingReturn=true;
    else social.policy=key;
    live.start();await live.act('lv:work');tick();
    assert.match(box.innerHTML,key==='private'?/askLeave/:key==='resume'?/lv:friends/:/lv:privacy/);
    assert.doesNotMatch(box.innerHTML,/lv:enter/);assert.equal(apiCalls.length,0);
  }
});
test('RP continuation belongs to the open screen, including during automatic entry',async()=>{
  for(const cancel of [true,false]){
    const {live,close,wait,tick,box}=instance();
    live.start();tick();
    await live.act('lv:work:choose');assert.match(box.innerHTML,/Подключаемся/);
    if(cancel){live.cancelEntry();close()}
    wait.shift()();await flushed();assert.equal(live.active,true);
    assert.equal(live.pendingWork,cancel?'':'choose');
    live.list();assert.equal(live.pendingWork,'');
  }
});
test('No public poses when hidden, visiting a home or riding privately',async()=>{
  for(const how of ['solo','hidden','trip','home','pagehide']){
    const {social,trip,live,start,p,apiCalls,tick,listeners}=instance();
    await start();
    if(how==='trip')trip.state={peers:[]};
    else if(how==='home')p.inside=21;
    else if(how==='pagehide')listeners.pagehide();
    else social.policy=how;
    tick();tick(6000);
    assert.equal(live.active,false);assert.equal(live.nearby().length,0);
    assert.ok(!apiCalls.some(q=>q.action==='sync'));
  }
});
test('A delayed snapshot cannot resurrect a blocked visitor',async()=>{
  const {live,start,guest,tick,wait}=instance();
  await start();tick();
  const pending=wait.shift(),blocked=live.act('lv:block:A');
  wait.shift()([]);await blocked;
  pending([guest()]);await flushed();
  assert.equal(live.count,1);assert.equal(live.prompt(),undefined);
});
test('Nearby, gestures and loss of connection are time bounded',async()=>{
  const {live,start,guest,tick,wait,apiCalls,p}=instance();
  await start();
  assert.equal(live.prompt()[0],'lv:person:A');
  await live.act('lv:wave');tick();
  assert.equal(p.liveWave,true);assert.equal(apiCalls.at(-1).pose.gesture,'wave');
  wait.shift()([guest({speed:8,x:12})]);await flushed();
  for(let i=0;i<55;i++)tick(60);
  assert.equal(p.liveWave,false);assert.ok(live.people[0].x>=11&&live.people[0].x<14);
  tick(10200);assert.equal(live.count,1);assert.equal(live.active,true);
  tick(60000);assert.equal(live.active,false);assert.equal(apiCalls.at(-1).action,'leave');
});
test('Marharai has twelve separate public arrivals both outside and inside',async()=>{
  const window={};runInNewContext(source('markharai'),{window});
  const cafe=window.KubachiCafe;
  for(const indoors of [true,false]){
    const points=[];
    for(let i=0;i<12;i++){
      const {guest,start,live}=instance();
      await start(Array.from({length:11},(_,j)=>guest({pid:(j<i?'A':'C')+j,x:1,z:1,inside:indoors?0:10})));
      const [x,z]=live.arrivalPoint(indoors?[-.8,0,0]:cafe.approach,indoors);
      if(!indoors)assert.ok(cafe.near(x,z));
      assert.ok(points.every(([a,b])=>Math.hypot(x-a,z-b)>.79));points.push([x,z]);
    }
  }
});
test('Public tables settle concurrent claims, refuse overflow and isolate private orders',()=>{
  const window={};runInNewContext(source('coffee'),{window,performance:{now:()=>0}});
  const people=[];
  function add(id){
    const p={inside:10},world={seat:id,people:[]},trip={send:noop,songTime:()=>0};
    const club=window.KubachiCoffee.game({p,publicWorld:()=>world,trip,cam:{yaw:0},close:noop,toast:noop});
    club.enter();people.push({id,p,world,club});
  }
  function refresh(){
    for(const a of people)a.world.people=people.filter(b=>b!==a).map(({id,p})=>({pid:id,
      net:{ix:p.ix,iz:p.iz,sitting:p.sitting,inside:10}}));
    for(const a of people)a.club.frame(0,[]);
  }
  for(const key of ['A','B','C','D'])add(key);
  for(const a of people)a.club.act('cafeSit',1);
  for(let i=0;i<4;i++)refresh();
  const positions=()=>people.filter(a=>a.p.sitting).map(({p})=>p.ix+'/'+p.iz);
  assert.equal(new Set(positions()).size,4);
  add('E');refresh();const fifth=people.at(-1);
  fifth.club.act('cafeSit',1);assert.equal(fifth.p.sitting,false);
  fifth.club.act('cafeSit',2);refresh();assert.equal(new Set(positions()).size,5);
  people[0].club.act('cafeStand');refresh();fifth.club.act('cafeSit',1);refresh();
  assert.equal(fifth.p.cafe.table,1);assert.equal(new Set(positions()).size,4);
});

test('Launch joins without a link or open panel, and resumes after being away',async()=>{
  const {live,apiCalls,wait,guest,tick,p,social,trip,box,close}=instance();
  social.policy=undefined;live.start();tick();
  assert.equal(apiCalls.length,0);
  social.policy='ask';trip.remembered=()=>({room:'expired'});tick();
  assert.equal(apiCalls[0].action,'arrive');
  live.list();live.cancelEntry();close();
  wait.shift()([guest({name:'Тимур'})]);await flushed();
  assert.equal(live.count,2);live.list();assert.match(box.innerHTML,/Тимур/);
  assert.doesNotMatch(box.innerHTML,/\/ 12/);
  p.inside=21;tick();assert(live.active);
  assert.equal(JSON.stringify(apiCalls.at(-1).pose),'{"away":true}');
  assert.equal(apiCalls.at(-1).directory,true);
  wait.shift()([{pid:'A',name:'Тимур',away:true,at:0}]);await flushed();
  assert.equal(live.people[0].x,undefined);assert.equal(live.nearby().length,0);
  p.inside=0;tick();assert.equal(apiCalls.at(-1).action,'sync');
  assert.equal(apiCalls.at(-1).pose.x,10);assert.equal(live.nearby().length,0);
  live.list();assert.match(box.innerHTML,/Тимур/);assert.doesNotMatch(box.innerHTML,/Infinity|NaN/);
  wait.shift()([guest()]);await flushed();assert(live.active);
  assert.equal(live.nearby().length,1);assert.equal(live.nearby()[0].x,11);
  await live.act('lv:leave');tick(8000);
  assert(!live.active);assert.equal(apiCalls.at(-1).action,'leave');
});
test('Auto arrival respects a private policy, active company and a late private admission',async()=>{
  for(const key of ['hidden','solo','private','resume','away']){
    const {live,social,trip,tick,apiCalls,wait,listeners}=instance();
    live.start();
    if(key==='hidden'||key==='solo')social.policy=key;
    if(key==='private')trip.state={};
    if(key==='resume')social.pendingReturn=true;
    if(key==='away')listeners.pagehide();
    tick();assert.equal(apiCalls.length,0);
    social.policy='open';social.pendingReturn=false;trip.state=null;
    listeners.pageshow();tick();assert.equal(apiCalls[0].action,'arrive');
    trip.state={};wait.shift()();await flushed();assert(!live.active);
    assert.equal(apiCalls.at(-1).action,'leave');
  }
});

test('Public notices honour first visits, friends-only and off',async()=>{
  for(const [mode,friend,visible] of [['all',false,true],['friends',false,false],['friends',true,true],['off',true,false]]){
    const {cloud,start,guest,tick,wait,toasts}=instance();
    cloud.notifyVillage=u=>mode==='all'||mode==='friends'&&u.relation==='friend';
    await start([]);
    tick(1500);wait.shift()([guest({debut:true,relation:friend?'friend':''})]);await flushed();
    assert.equal(toasts.some(t=>t.includes('впервые в селе')),visible);
  }
});
test('The village announces a distant stranger once and does not invent a location for a private scene',async()=>{
  const {live,start,guest,tick,wait,toasts}=instance();
  await start([]);
  const person=guest({name:'Лейла',x:-830,z:-196,far:true});
  tick(1500);wait.shift()([person]);await flushed();
  assert(toasts.some(t=>t.includes('Лейла')&&t.includes('заходит в село')));
  tick(1000);wait.shift()([person]);await flushed();
  assert.equal(toasts.filter(t=>t.includes('заходит в село')).length,1);
  assert.equal(live.area({away:true}),'');
  assert.equal(live.nearby().length,0);
  assert.equal(live.people.length,1);
});

test('Far map snapshot survives a delta, then disappears on a change of visibility',async()=>{
  const {live,apiCalls,wait,tick,start,close,now}=instance();
  await start();close();tick(2000);
  const far=['other','Турист',now(),8000,4600,1,0,0,0,''];
  wait.shift()([], 'B',{farTag:'tag',outlying:[far]});await flushed();
  assert.equal(live.byId('other').x,800);
  tick(630);assert.equal(apiCalls.at(-1).farTag,'tag');
  wait.shift()([], 'B',{farSame:'tag'});await flushed();
  assert.equal(live.byId('other').name,'Турист');assert.equal(live.nearby().length,0);
  tick(700);assert.equal(apiCalls.at(-1).farTag,'');
  wait.shift()([]);await flushed();assert(!live.byId('other'));
});
