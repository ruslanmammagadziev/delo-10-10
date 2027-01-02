import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {FestivalRules} from '../server/festival_rules.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {RaceGarage} from '../server/race_garage.mjs';
import T from '../js/vendor/three.min.js';
import {CupRoutes} from '../server/cup_routes.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';

const noop=()=>{},flush=()=>new Promise(r=>setImmediate(r));
const origin=1800000000000;
function client(){
  let time=1000,opened='',event={cycle:FestivalRules.round(origin),helped:false,score:0,helpers:[],cars:[],model:null};
  const calls=[],toasts=[],replies=[],positions=[],notify={},box={innerHTML:'',contains:()=>false,closest:()=>null};
  const p={x:-12.31,z:20.43,car:3,inside:0,a:.23,hero:3,paint:4,livery:2,kit:5,damage:{wear:82},flatMask:1,speed:0};
  const window={addEventListener:noop};
  const now=()=>origin+time;
  const context={window,document:{addEventListener:noop,getElementById:()=>notify},FestivalRules,MayakTrack,CupRoutes,RaceSpec,queueMicrotask,
    Date:{now},performance:{now:()=>time},RaceGarage,EngineSound:{stop:noop,preload:noop,update:noop}};
  for(const file of ['horses','riding_race','live_run','festival','live_world']){
    runInNewContext(readFileSync(new URL('../js/village/'+file+'.js',import.meta.url),'utf8'),context);
    Object.assign(context,window);
  }
  const trip={remembered:()=>false};
  const cloud={ready:true,async api(op,q){
    calls.push({op,...q});
    if(op==='liveRace'){assert.ok(replies.length);return {race:await replies.shift(),now:now()}}
    if(q.festival?.op==='park'){
      event={...event,model:p.car,cars:[{pid:'me',car:p.car,votes:0}]};
      throw Error('failed-after-commit');
    }
    return {seat:'me',seq:q.seq,slot:0,peers:[],event,now:now(),name:'Искра 10'};
  }};
  const cam={yaw:0},world={ready:()=>true,orderCar:noop,ground:()=>0,scene:new T.Scene()};
  const live=window.KubachiLiveWorld({ui:{world,T,styling:{look:()=>[0,0,0]},h:{auto:3},canMove:()=>true,cam,drive:{reset:noop,step:(dt,gas)=>{p.speed=gas*10}},carPhoto:i=>'show'+i+'.webp',
    road:{pack:{reset:noop,step:noop,after:noop},draw:noop,begin:noop,clear:noop},clearHUD:noop,clearTraffic:noop,travel:noop,drag:()=>false},
    cloud,p,trip,social:{policy:'ask'},el:{addEventListener:noop,querySelector:()=>box},html:String,icon:()=>'',tg:{back:noop},
    b:(k,t)=>k+' '+t,sheet:(t,m,id)=>{opened=id},opened:()=>opened,close:()=>{opened=''},go:noop,blocked:()=>false,
    place:(x,z,a)=>{Object.assign(p,{x,z,a});positions.push([x,z])},spots:Array(20).fill([0,0,0]),names:[],cars:[],
    toast:t=>toasts.push(t)});
  const enter=async()=>{live.list();await live.act('lv:enter');assert.ok(live.active)};
  const tick=async(dt=1000)=>{time+=dt;live.festival.tick(time,.04);await flush()};
  return {live,f:live.festival,p,cam,calls,toasts,replies,positions,box,notify,enter,tick,get opened(){return opened}};
}
const heat=(phase='lobby',id='A')=>({id,phase,route:1,host:'me',startAt:0,until:origin+250000,
  members:[{pid:'me',slot:0,name:'Искра 10',car:0,m:3},{pid:'you',slot:1,name:'Маяк 11',car:8,m:3}]});

test('The race shortcut waits for consent and cancelling it clears the pending destination',async()=>{
  const a=client();
  await a.f.act('lf:race');assert.equal(a.calls.length,0);assert.match(a.box.innerHTML,/Войти в общее село/);
  a.live.cancelEntry();await a.enter();assert.equal(a.opened,'');
  const b=client();
  await b.f.act('lf:race');await b.live.act('lv:enter');
  assert.match(b.box.innerHTML,/Открытый заезд/);assert.equal(b.calls.length,1);
});
test('A lost acknowledgement at the car meet confirms the display with one read and no second listing',async()=>{
  const a=client();await a.enter();await a.f.act('lf:meet');await a.f.act('lf:park');
  assert.deepEqual(a.calls.map(q=>q.festival?.op),['view','park','view']);
  assert.equal(a.f.board.cars[0].pid,'me');assert.equal(a.cam.meetView,1);
  assert.match(a.toasts.at(-1),/Машина на показе/);
  a.live.leave();assert.equal(a.cam.meetView,0);assert.equal(a.f.board.cars.length,0);
});
test('Legacy event scores and actions no longer show missions, alerts or prompts',async()=>{
  const a=client();await a.enter();a.p.car=-1;
  const before=a.calls.length;
  a.f.receive({event:{...a.f.board,score:5,helped:true}});
  await a.f.act('lf:event');await a.tick();await a.tick();
  assert.equal(a.opened,'');assert.equal(a.calls.length,before);
  assert.ok(!a.f.prompt());assert.ok(!a.notify.innerHTML);
  assert.doesNotMatch(a.f.cards(),/lf:event|lf:help|Участников · 5|Зажгите два фонаря/);
});
test('Open finish stays put until dismissed, the rematch uses a new id and loan cars never modify the garage',async()=>{
  const a=client();await a.enter();await a.f.act('lf:race');
  a.p.x=-213.5;const orig={...a.p};
  a.replies.push(heat(),heat('grid'),{...heat('done'),winner:'me'},heat('lobby','B'));
  await a.f.act('lf:create');await a.f.act('lf:start');
  assert.equal(a.f.driving,true);assert.equal(a.p.car,0);assert.equal(a.p.flatMask,0);
  await a.tick();assert.equal(a.f.driving,false);
  for(const k of Object.keys(orig))assert.deepEqual(a.p[k],orig[k],k);
  assert.match(a.box.innerHTML,/Победа!/);
  a.f.receive({race:{id:'B',phase:'lobby',count:2}});
  await a.tick();assert.equal(a.f.race.id,'A');
  await a.f.act('lf:again');await a.tick();assert.equal(a.f.race.id,'B');assert.equal(a.calls.at(-1).id,'B');
});
test('A race server outage restores the original position and a delayed response cannot restart the race',async()=>{
  const a=client();await a.enter();await a.f.act('lf:race');
  a.p.x=-245;let done;
  a.replies.push(heat(),heat('grid'),new Promise(r=>done=r));
  await a.f.act('lf:create');await a.f.act('lf:start');await a.tick(19000);
  assert.equal(a.f.driving,false);assert.equal(a.p.car,3);assert.equal(a.p.x,-245);
  done(heat('live'));await flush();assert.equal(a.f.driving,false);assert.equal(a.f.race,null);
});

test('Mounted input crosses the countdown offline, then quit and timeout both ignore a late reply',async()=>{
  for(const manual of [true,false]){
    const a=client();await a.enter();await a.f.act('lf:horses');
    const r={...heat('grid'),startAt:origin+2000,horse:true,route:0};
    r.members=r.members.map(m=>({...m,car:-1,coat:1,rider:RaceSpec.saddle(m.slot)}));
    let reply;
    const outage=new Promise(res=>reply=res);
    a.replies.push({...r,phase:'lobby'},r,outage,outage,outage,null);
    await a.f.act('lf:create');await a.f.act('lf:start');assert(a.f.driving);
    await a.tick(500);
    for(let i=0;i<410;i++){
      await a.tick(50);a.f.step(.05,1,0,false);
    }
    assert(a.p.speed>7&&a.p.horse);assert.equal(a.f.driving,true);
    if(manual){
      await a.f.act('lf:quit');assert(a.f.driving);await a.f.act('lf:quit');
    }else await a.tick(10000);
    assert.equal(a.f.driving,false);assert.equal(a.p.car,3);assert.equal(a.p.x,-12.31);
    assert.equal(a.calls.at(-1).action,'leave');
    reply({...r,phase:'live'});await flush();
    a.f.receive({race:{id:r.id,joined:true,horse:true,phase:'live',route:0}});
    assert.equal(a.f.driving,false);assert.equal(a.f.race,null);
    assert.equal(a.calls.at(-1).action,'leave');
  }
});

test('A stuck mounted sync is replaced, its late result cannot rewind the rider',async()=>{
  const a=client();await a.enter();await a.f.act('lf:horses');
  const r={...heat('live'),startAt:origin+1000,horse:true,route:0};
  r.members=r.members.map(m=>({...m,car:-1,coat:1,rider:RaceSpec.saddle(m.slot)}));
  let resume;
  const current=structuredClone(r);
  current.members[0].rider.tick=1;
  a.replies.push({...r,phase:'lobby'},r,new Promise(resolve=>resume=resolve),current);
  await a.f.act('lf:create');await a.f.act('lf:start');await a.tick(300);
  a.f.step(.05,1,0,false);
  await a.tick(7100);
  const polls=a.calls.filter(q=>q.op==='liveRace'&&q.action==='sync');
  assert.equal(polls.length,2);assert(polls[1].seq>polls[0].seq);
  assert.equal(polls[1].reins.keys,'444444');
  resume(null);await flush();
  assert(a.f.driving);assert.equal(a.f.race.members[0].rider.tick,1);
  a.f.clear();
});

test('Horse shortcut opens only after village consent, both trails and all six coats are selectable',async()=>{
  const a=client();
  await a.f.act('lf:horses');assert.equal(a.calls.length,0);
  await a.live.act('lv:enter');
  assert.match(a.box.innerHTML,/Скачки/);
  assert.match(a.box.innerHTML,/По хребту/);
  assert.match(a.box.innerHTML,/Быстрый луг/);
  for(let i=1;i<=6;i++){
    assert.ok(a.box.innerHTML.includes('/highland/horse-'+i+'.webp'));
    await a.f.act('lf:next');
  }
  await a.f.act('lf:day');assert.match(a.box.innerHTML,/Открытый заезд/);
});

test('a stale village heartbeat while adding a bot is renewed once and retains the same command',async()=>{
  const a=client();
  await a.enter();await a.f.act('lf:race');
  a.replies.push(heat());await a.f.act('lf:create');
  a.replies.push(Promise.reject(Error('closed')),{...heat(),bots:1});
  await a.f.act('lf:bots:1');
  const retry=a.calls.slice(-3);
  assert.deepEqual(retry.map(x=>[x.op,x.action]),[['liveRace','bots'],['live','sync'],['liveRace','bots']]);
  assert.equal(retry[0].seq,retry[2].seq);
  assert.equal(a.f.race.bots,1);
});

test('Driving input stays live for a brief interruption and the next poll carries bends',async()=>{
  const a=client();await a.enter();await a.f.act('lf:race');
  const r={...heat('live'),startAt:origin+500};
  let resume;
  const pending=new Promise((_,reject)=>resume=reject);
  a.replies.push(heat(),r,pending,r);
  await a.f.act('lf:create');await a.f.act('lf:start');
  for(let i=0;i<12;i++){
    await a.tick(270);a.f.step(.04,1,0,false);
    assert.equal(a.p.speed,10);
  }
  resume(Error('offline'));await flush();
  assert(a.f.driving);
  a.replies.push(r);
  await a.tick(1050);
  assert(a.calls.at(-1).bends?.length>2);
});
