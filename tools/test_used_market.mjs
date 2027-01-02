// Run from game/ with node --test tools/test_used_market.mjs. No network or user save.
import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('../js/village/used_market.js');
await import('../js/village/fleet.js');
const cars=['ВАЗ-2107','ВАЗ-2114','Приора','Нива','Toyota Camry','Land Cruiser','Lexus RX','УАЗ-469','Газель','Mercedes W124'];
const price=[0,2400,3800,3600,8400,12600,13900,2900,5200,6700];
function game(h={day:1,auto:0,own:[0],paint:{},wear:{0:14},motorLog:{},usedMarket:{seed:15,hunt:0,sales:[]}}){
  const p={car:-1,x:0,z:0},data={silver:30000},screen={},notices=[],render=[],visits=[];
  const canvas={hidden:true,nextElementSibling:{}};
  const fleet=KubachiFleet(h,p,()=>{},()=>{});
  const ui={p,h,data,cars,price,close(){},save(){},ping(){},toast:t=>notices.push(t),
    b:(id,text,cls,off)=>'<button data-go="'+id+'" '+(off?'disabled':'')+'>'+text+'</button>',
    phone:{page(i,title,body,back){Object.assign(screen,{i,title,body,back})}},
    world:{orderCar:()=>true,previewTrim(...args){render.push(args);return true}},
    html:t=>t,carImage:i=>'<img data-car="'+i+'">',el:{querySelector:()=>canvas},
    go:id=>{screen.id=id},blocked:()=>false,visit(point,car){
      visits.push([point,car]);const [x,z,a]=point;
      Object.assign(p,{x,z,a,car:car??-1,marketDemo:car!=null,stolen:false});
    }};
  const u=KubachiUsedMarket(ui),m=h.usedMarket,act=(op,x,n)=>u.act('um:'+op+(x?':'+x.id:'')+(n!=null?':'+n:''));
  const visit=x=>{act('visit',x);assert.equal(u.near()[0],'um:near');act('near')};
  const drive=x=>{
    act('drive',x);assert.equal(p.car,x.model);assert(p.marketDemo);
    p.x+=500;u.tick(.05);
    assert(!x.tested,'jumping to a phone destination is not a test drive');
    for(let i=0;i<120;i++){p.x+=1;u.tick(.05)}
    assert(x.tested);
    assert.equal(p.car,-1);
  };
  return {ui,h,p,fleet,data,screen,notices,render,visits,u,m,act,visit,drive};
}

test('Daily stock, nearby seller, real garage preview and persistent report',()=>{
  const {h,u,screen,m,act,visit,render,data,drive,p}=game();
  act('home');
  assert.match(screen.body,/minmax\(0,1fr\)/);
  assert.equal(new Set(m.offers.map(x=>x.model)).size,3);
  const x=m.offers[1],before=structuredClone(x);
  act('purchase',x);
  assert.equal(data.silver,30000);
  assert(!m.project);
  visit(x);
  const actors=u.tick(.02);
  assert(actors.find(a=>a.parked&&a.car===x.model));
  assert(actors.find(a=>a.car===-1));
  for(let i=0;i<3;i++)act('look',x,i);
  assert.equal(x.seen,7);
  assert.equal(render.at(-2).at(-1),3,'The hood inspection has its own camera');
  assert.equal(render.at(-1).at(-1),1);
  drive(x);
  assert.equal(x.miles,before.miles+120);
  assert.equal(p.car,-1);
  assert.equal(h.auto,0);
  assert.deepEqual(h.own,[0]);
  const resumed=game(JSON.parse(JSON.stringify(h)));
  assert.deepEqual(resumed.m.offers,m.offers);
  h.day++;u.tick(.01);act('purchase',x);
  assert.notEqual(m.offers[1].id,x.id);
  assert.equal(data.silver,30000,'a stale listing cannot spend money');
});

test('Single counteroffer, insufficient funds, replay, diagnosis, resale and profit',()=>{
  const {h,u,m,act,visit,notices,data,drive,screen}=game();
  const x=m.offers[0];visit(x);
  act('bid',x,18);assert(x.counter<x.ask);
  const counter=x.counter;
  act('bid',x,4);assert(!x.price);act('bid',x,0);
  assert.equal(x.price,counter);
  act('bid',x,18);assert.equal(x.price,counter);
  data.silver=0;act('buy',x);assert.match(screen.body,/disabled/);
  act('purchase',x);assert(!m.project);
  data.silver=30000;act('purchase',x);act('purchase',x);
  assert.equal(data.silver,30000-counter);
  const project=m.project;
  h.day++;u.tick(.05);
  assert.equal(m.project,project);
  act('repair',project);act('fix',project,1-(project.firm%2));
  assert(!project.fixed);
  assert.equal(data.silver,30000-counter);
  assert.match(notices.at(-1),/целое/);
  act('fix',project,project.firm%2);assert(project.fixed);
  const spent=30000-data.silver;
  assert.equal(project.cost,spent);
  act('fix',project,project.firm%2);
  assert.equal(30000-data.silver,spent);
  drive(project);
  act('sell',project);assert.match(screen.body,/Коллекционер/);
  act('sold',project);
  const balance=data.silver;
  assert(balance>30000);assert(!m.project);
  act('sold',project);assert.equal(data.silver,balance);
  assert.equal(m.sales.length,3);
  assert.deepEqual(h.own,[0]);
  assert.equal(h.auto,0);
});

test('Purchase registers correct mileage, wear and repairs with the live fleet without touching the old car',()=>{
  const {h,m,act,visit,fleet,p,drive}=game();
  const x=m.offers[2];visit(x);drive(x);act('purchase',x);act('register',x);act('register',x);
  assert.equal(h.auto,0);
  assert.deepEqual(h.own,[0,x.model]);
  assert.equal(h.wear[0],14);
  assert.equal(h.wear[x.model],x.wear);
  assert.equal(fleet.data(x.model).m,x.miles);
  assert.equal(fleet.data(x.model).initialMeters,x.miles);
  assert.match(fleet.history(x.model),/Всего за рулём · 0,000 км/);
  p.car=x.model;fleet.step(450);
  assert.equal(h.wear[x.model],x.wear);
  fleet.step(900);assert.equal(h.wear[x.model],x.wear);
  fleet.step(2700);assert.equal(h.wear[x.model],x.wear);
  fleet.step(16200);assert.equal(h.wear[x.model],x.wear+1);
  fleet.service(x.model,true);
  assert.equal(h.wear[x.model],0);
  assert.equal(fleet.data(x.model).repairs,1);
  assert.match(fleet.history(x.model),/Всего за рулём · 20,250 км/);
  assert.equal(fleet.data(x.model).m,x.miles+20250);
  p.car=0;fleet.step(1200);
  assert.match(fleet.history(x.model),/Всего за рулём · 21,450 км/);
});

test('Old and new listings never display negative mileage, even after clock correction',()=>{
  const h={day:1,auto:0,own:[0],paint:{},wear:{},usedMarket:{seed:224,hunt:0,sales:[]}};
  const {m}=game(h),x=m.offers[2];
  assert.equal(x.miles,42031000);
  assert(x.miles-x.hidden*1000>=12000000);
  x.hidden=44297;
  const resumed=game(JSON.parse(JSON.stringify(h))),lot=resumed.m.offers[2];
  assert(lot.miles-lot.hidden*1000>=12000000);
  resumed.visit(lot);assert.doesNotMatch(resumed.screen.body,/-[\d\s]+ км/);
});

test('Temporary vehicles do not inherit or change the same personal car',()=>{
  const {p,fleet,h}=game();
  Object.assign(p,{car:0,stolen:false,marketDemo:true});
  const book=fleet.data(0);
  book.fault='belt';
  const before=JSON.stringify(h);
  assert.equal(fleet.wear(),0);assert(!fleet.broken());
  fleet.step(4000);fleet.hit('front',24,1,0,.4);
  assert.equal(JSON.stringify(h),before);
  p.marketDemo=false;assert(fleet.broken());assert.equal(fleet.wear(),14);
});

test('A matching personal model cannot be overwritten by registering a second car',()=>{
  const {h,m,act,visit,drive}=game();
  const x=m.offers[2];h.auto=x.model;h.own.push(x.model);
  h.motorLog[x.model]={m:777,log:[],scars:[]};h.wear[x.model]=12;
  visit(x);drive(x);act('purchase',x);act('register',x);
  assert(m.project);
  assert.equal(h.auto,x.model);assert.equal(h.motorLog[x.model].m,777);assert.equal(h.wear[x.model],12);
  act('sold',x);assert.equal(h.own.length,2);
});
test('Lost key needs the visit and the spring. Interrupted loans do not move the player',()=>{
  const {u,act,screen,p,m,visits}=game();
  act('find:4');assert.equal(visits.length,0);
  act('hunt');assert.equal(u.near()[1],'Спросить');act('near');
  assert.equal(m.hunt,1);assert.match(screen.body,/носили воду/);
  act('find:0');act('near');assert.equal(m.hunt,1);
  act('find:4');assert.equal(u.near()[1],'Ключ');act('near');
  assert.equal(m.hunt,2);assert.equal(screen.title,'Mercedes W124');
  const x=m.rare;act('drive',x);
  p.marketDemo=false;p.car=0;p.x=500;
  u.tick(.05);assert.equal(p.x,500);assert(!x.tested);
});
