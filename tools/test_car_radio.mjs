// Deterministic WebView radio state test. Audio quality and device latency
// require a real browser and are deliberately not inferred from this clock.
import {bulletins} from '../server/fm.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
let clock=90000;
const code=readFileSync('js/village/car_radio.js','utf8');
function client(localStorage={},policy={}){
  const node={setAttribute(){},hidden:true,querySelector(){return {}},querySelectorAll(){return []},append(){}};
  const events={};
  const document={createElement:()=>node,getElementById:()=>node,addEventListener(k,f){events[k]=f},querySelector(){}};
  const window={KubachiBulletins:bulletins};
  let player,creates=0;
  class Audio{
    constructor(){player=this;creates++}
    readyState=4;duration=169;time=0;paused=true;seeks=0;
    get currentTime(){return this.time}
    set currentTime(t){this.seeks++;this.time=t}
    pause(){this.paused=true}
    async play(){
      if(policy.block&&!this.allowed&&!policy.gesture)throw {name:'NotAllowedError'};
      this.allowed=true;
      this.paused=false;this.onplaying();
    }
  }
  const gain={cancelScheduledValues(){},setTargetAtTime(n){this.value=n}};
  const ac={currentTime:0,createGain:()=>({gain,connect(){}}),
    createMediaElementSource:()=>({connect(){}})};
  runInNewContext(code,{window,document,Audio,localStorage,Math:policy.random?Object.assign(Object.create(Math),{random:policy.random}):Math});
  const radio=window.KubachiRadio({context:()=>ac,volume:()=>1,radioBus(){}},()=>!!policy.mute,()=>{policy.mute=false},()=>clock);
  function click(fm,index){
    node.onclick({target:{closest:()=>({dataset:{fm,index}})}});
  }
  return {radio,click,end:()=>player.onended(),gain,document,get player(){return player},get creates(){return creates},
    tap(){events.touchend({target:{closest:()=>null}})}};
}
const d=client(),p=client();
d.radio.sync(true,true);
d.click('song',5);
const air=()=>d.radio.snapshot(clock);
assert.equal(air().id,'dargin2');
assert.equal(air().on,true);
const ride=(fm,at=clock)=>p.radio.sync(true,true,'d',{pid:'d',car:7,at,fm});
const join=air();
clock+=370;
ride({...join,ms:29000});
assert.equal(p.radio.debug().currentTime,29.37);
assert.equal(p.radio.snapshot(clock),undefined);
p.click('toggle');
assert.ok(p.radio.debug().paused&&air().on);
clock+=1900;
ride({...air(),ms:31270});
assert.ok(p.radio.debug().paused);
p.click('toggle');
assert.equal(p.radio.debug().currentTime,31.27);
d.click('toggle');
ride({...air(),ms:31600});
assert.ok(p.radio.debug().paused);
assert.equal(p.radio.debug().currentTime,31.6);
d.click('next');
ride(air());
assert.equal(air().id,'nezhnost');
assert.equal(p.radio.debug().track,'nezhnost');
assert.equal(p.player.src,'audio/road/nezhnost.mp3');
const afterHollyflame=['postoy','dym','sax','nebo','disco','gory','lezginka','cvetok','malboro','milashka','noch','dila','brodyaga','akushinka','maymun','glaza'];
for(const id of afterHollyflame){
  d.click('next');ride(air());
  assert.equal(p.radio.debug().track,id);
}
assert.equal(p.radio.debug().playing,true);
ride(air(),clock-4800);
assert.equal(p.radio.debug().playing,false);
ride({...air(),ms:6600});
assert.equal(p.radio.debug().currentTime,6.6);
p.radio.sync(false,false);
assert.equal(p.radio.debug().playing,false);
assert.equal(p.radio.debug().remote,'');
console.log('Cabin radio boarding, passenger privacy, mute, pause, next, loss of signal and exit OK');

// Strict per-element playback permission as in a mobile WebView. The seat
// confirmation and track can arrive well after the tap that requested it.
{
  const policy={block:true,gesture:true},passenger=client({},policy);
  const feed=(q,fields={})=>q.radio.sync(true,true,'d',{pid:'d',car:7,at:clock,
    fm:{id:'druzey',ms:13400,on:true,at:clock,mode:'music',...fields}});
  passenger.radio.board('d');
  await Promise.resolve();
  assert.match(passenger.player.src,/^data:audio\/wav/);
  assert.equal(passenger.gain.value,0);
  assert.equal(passenger.radio.snapshot(clock),undefined);
  policy.gesture=false;clock+=530;
  feed(passenger);
  assert.equal(passenger.creates,1);
  assert.ok(passenger.radio.audible);
  assert.equal(passenger.gain.value,1);
  assert.equal(passenger.radio.debug().mode,'music');
  // A slow seek used to trigger another seek on every playing event.
  const seeks=passenger.player.seeks;
  for(let i=0;i<4;i++){clock+=100;passenger.player.onseeked();passenger.player.onplaying()}
  assert.equal(passenger.player.seeks,seeks);
  assert.ok(passenger.player.playbackRate>1);
  clock+=700;feed(passenger,{ms:14500});
  assert.equal(passenger.player.currentTime,14.5);
  feed(passenger,{id:'fm20',ms:1310,mode:'news'});
  assert.equal(passenger.radio.debug().mode,'news');
  assert.ok(passenger.radio.bulletin);
  feed(passenger,{id:'fm20',ms:1420,mode:'air'});
  assert.equal(passenger.radio.debug().mode,'air');
  passenger.player.pause();feed(passenger);
  assert.ok(passenger.radio.audible);
  // Fresh movement alone cannot keep an old radio snapshot alive.
  feed(passenger,{at:clock-5000});
  assert.ok(passenger.player.paused);
  passenger.radio.sync(false,false);
  assert.equal(passenger.radio.debug().mode,'air');

  const restored=client({},policy);
  feed(restored);
  await Promise.resolve();await Promise.resolve();
  assert.ok(restored.radio.debug().blocked);
  assert.ok(!restored.radio.audible);
  policy.gesture=true;restored.tap();policy.gesture=false;
  assert.ok(restored.radio.audible);
  restored.click('toggle');restored.tap();feed(restored);
  assert.ok(!restored.radio.audible);
  restored.click('toggle');
  restored.player.error={code:2};restored.player.onerror();restored.player.error=null;
  clock+=1000;feed(restored);
  assert.ok(!restored.radio.audible);
  clock+=1100;feed(restored);
  assert.ok(restored.radio.audible);
  restored.document.hidden=true;feed(restored);
  assert.ok(!restored.radio.audible);
  restored.document.hidden=false;feed(restored);
  assert.ok(restored.radio.audible);
  const muted=client({},{mute:true});muted.radio.board('d');feed(muted);muted.tap();
  assert.equal(muted.creates,0);
  console.log('WebView gesture, warm-up, delayed seek, shared station, stale FM, mute and recovery OK');
}

// The clock runs through three complete decks, including 60 cold starts.
// Only explicit replay and following another driver's queue may repeat a story.
const store=new Map();
const storage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
const fresh=()=>{const q=client(storage);q.radio.sync(true,true);return q};
const id=q=>q.radio.snapshot(clock).id;
const segment=q=>Number(id(q).slice(2));
let station=fresh();
station.click('news');
assert.equal(station.radio.debug().mode,'news');
let prior=[],intro=[],list=[];
for(let n=0;n<60;n++){
  if(n){
    station=fresh();
    assert.equal(station.radio.debug().mode,'news');
    station.click('toggle');
  }
  assert.ok(segment(station)>=101&&segment(station)<=116);
  for(let j=0;j<5;j++){
    station.end();
    if(segment(station)>100){
      assert.ok(segment(station)<=116);
      intro.push(segment(station));station.end();
    }
    const current=segment(station);
    assert.ok(current>0&&current<=100);
    if(n===0&&prior.length)assert.notEqual(bulletins[current-1][2],bulletins[prior.at(-1)-1][2]);
    assert.ok(!prior.slice(-18).includes(current),'too close to last play '+current);
    prior.push(current);list.push(current);
    if(list.length===100){
      assert.equal(new Set(list).size,100);
      list=[];
    }
    if(!j){
      station.click('toggle');station.click('toggle');
      assert.equal(segment(station),current);
    }
  }
}
assert.ok(new Set(intro).size>=12);
station.click('air');
assert.ok(segment(station)>100);
station.end();assert.ok(segment(station)<=100);
station.end();assert.ok(segment(station)<=100);
station.end();assert.ok(segment(station)>=117);
station.end();assert.equal(id(station),'glaza');
station.end();assert.ok(segment(station)>100);
station.click('music');
assert.equal(id(station),'osen');
for(const key of ['osen','vkus','druzey','makhachkala','dargin2','nezhnost',...afterHollyflame]){
  assert.equal(id(station),key);assert.ok(station.radio.hasSong(key));
  assert.ok(readFileSync('site/audio/road/'+key+'.mp3').length>1000000);
  station.end();
}
assert.equal(id(station),'osen');
for(const key of ['ridge','valley','night','fm1','__proto__'])assert.equal(station.radio.hasSong(key),false);
station.click('news');station.click('next');
const current=id(station);station.click('back');assert.equal(id(station),current);
ride(station.radio.snapshot(clock));
assert.equal(p.radio.debug().track,current);
assert.equal(p.radio.snapshot(clock),undefined);
station.click('next');ride(station.radio.snapshot(clock));
assert.equal(p.radio.debug().track,id(station));
assert.notEqual(id(station),current);
station.click('song',4);station.end();
assert.equal(id(station),'dargin2');
station.end();assert.equal(id(station),'nezhnost');
station.end();assert.equal(id(station),'postoy');
for(const k of store.keys())store.set(k,'{invalid');
const restart=fresh();restart.click('toggle');
assert.ok(segment(restart)>100);
assert.equal(bulletins.length,124);
assert.equal(new Set(bulletins.slice(0,100).map(([name])=>name)).size,100);
const files=new Set();
for(const [i,[title,ms]] of bulletins.entries()){
  const f=readFileSync('site/audio/fm/'+(i+1)+'.mp3');
  assert.ok(ms>1800&&ms<20000&&title&&f.length>8000);
  files.add(f.toString('base64'));
}
assert.equal(files.size,124);
console.log('FM 300 draws across sessions, story gaps, news-only, mixed and song rotation, shared feed and 124 clips OK');

// Real driver sessions, including WebView interruption and a passenger detour.
{
  const mem=new Map(),disk={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
  const drive=(q,id='own:0')=>q.radio.sync(true,true,'',null,false,id);
  const exit=q=>q.radio.sync(false,false);
  for(const [i,mode] of ['music','news','air'].entries()){
    const q=client({},{random:()=>.1+i/3});
    drive(q);assert.equal(q.radio.debug().mode,mode);assert.ok(q.radio.audible);
    assert.equal(q.radio.bulletin,i!==0);
    if(i===1)assert.ok(segment(q)<=100);
    if(i===2)assert.ok(segment(q)>100);
  }
  const q=client(disk);
  drive(q);q.click('music');q.click('song',5);q.player.currentTime=39.37;
  drive(q,'street:1');assert.ok(q.radio.audible);
  q.click('toggle');assert.ok(!q.radio.audible);
  drive(q);assert.equal(id(q),'dargin2');assert.equal(q.player.currentTime,39.37);
  q.radio.sync(true,true,'d',{pid:'d',at:clock,car:7,fm:{id:'osen',mode:'music',at:clock,ms:2200,on:true}});
  assert.equal(q.radio.debug().track,'osen');
  exit(q);drive(q);assert.equal(id(q),'dargin2');assert.equal(q.player.currentTime,39.37);
  drive(q,'street:1');assert.ok(!q.radio.audible);
  drive(q);q.click('toggle');exit(q);
  const back=client(disk);drive(back);assert.ok(!back.radio.audible);
  back.tap();assert.ok(!back.radio.audible);
  back.click('toggle');assert.equal(id(back),'dargin2');assert.equal(back.player.currentTime,39.37);
  exit(back);const cold=client(disk);drive(cold);assert.ok(cold.radio.audible);
  assert.equal(cold.player.currentTime,39.37);
  const policy={mute:true,block:true},locked=client(disk,policy);
  drive(locked);assert.equal(locked.creates,0);assert.ok(policy.mute);
  policy.mute=false;drive(locked);await Promise.resolve();await new Promise(r=>setTimeout(r,0));
  assert.ok(locked.radio.debug().blocked);policy.gesture=true;locked.tap();
  assert.ok(locked.radio.audible);assert.equal(locked.player.currentTime,39.37);
  console.log('Random stations, car identities, garage, explicit off, passenger handoff, master mute and autoplay OK');
}
