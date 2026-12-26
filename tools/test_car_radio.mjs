// Deterministic WebView radio state test. Audio quality and device latency
// require a real browser and are deliberately not inferred from this clock.
import {bulletins} from '../server/fm.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
let clock=90000;
const code=readFileSync('js/village/car_radio.js','utf8');
function client(localStorage={}){
  const node={setAttribute(){},hidden:true,querySelector(){return {}},querySelectorAll(){return []},append(){}};
  const document={createElement:()=>node,getElementById:()=>node,addEventListener(){},querySelector(){}};
  const window={KubachiBulletins:bulletins};
  let player;
  class Audio{
    constructor(){player=this}
    readyState=4;duration=169;currentTime=0;paused=true;
    pause(){this.paused=true}
    async play(){this.paused=false;this.onplaying()}
  }
  const ac={currentTime:0,createGain:()=>({gain:{cancelScheduledValues(){},setTargetAtTime(){}},connect(){}}),
    createMediaElementSource:()=>({connect(){}})};
  runInNewContext(code,{window,document,Audio,localStorage});
  const radio=window.KubachiRadio({context:()=>ac,volume:()=>1,radioBus(){}},()=>false,()=>{},()=>clock);
  function click(fm,index){
    node.onclick({target:{closest:()=>({dataset:{fm,index}})}});
  }
  return {radio,click,end:()=>player.onended()};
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
assert.equal(p.radio.debug().track,'glaza');
assert.equal(p.radio.debug().playing,true);
ride(air(),clock-4800);
assert.equal(p.radio.debug().playing,false);
ride({...air(),ms:6600});
assert.equal(p.radio.debug().currentTime,6.6);
p.radio.sync(false,false);
assert.equal(p.radio.debug().playing,false);
assert.equal(p.radio.debug().remote,'');
console.log('Cabin radio boarding, passenger privacy, mute, pause, next, loss of signal and exit OK');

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
assert.equal(id(station),'ridge');
for(let i=0;i<12;i++){station.end();assert.ok(!id(station).startsWith('fm'))}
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
station.end();assert.equal(id(station),'glaza');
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
