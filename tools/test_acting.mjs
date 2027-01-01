import {compileFunction,runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=global.window=global;
global.addEventListener=()=>{};
for(const name of ['acting','knitting','voice_index','street_voices','voices'])compileFunction(readFileSync('js/village/'+name+'.js','utf8'))();
const acting=KubachiActing(),clock={currentTime:1},samples=new Float32Array(24000);
for(let i=6000;i<12000;i++)samples[i]=.3*Math.sin(i*2*Math.PI/137);
const track=acting.track(clock,1,{sampleRate:24000,getChannelData:()=>samples},0,1);
const old=acting.begin('speaker',[track],'Куда?');
assert.equal(acting.read('speaker').jaw,0);
clock.currentTime=1.35;
assert(acting.read('speaker').jaw>.65);
assert(!acting.read('me'));
const current=acting.begin('me',[track],'Куда?');
acting.end(old);
assert(acting.read('me').rise>.4);
clock.currentTime=1.92;
assert(acting.read('me').jaw<.002);
acting.end(current);assert(!acting.read('me'));
const speech=KubachiVoices({hero:1},{quiet:true});
const voices=['h3','r7','keeper','r3'];
assert.equal(KubachiBenchTales.length,28);
const unique=new Set();
for(const [i,[title,...lines]] of KubachiBenchTales.entries()){
  assert.equal(lines.length,6);assert(title);
  for(const [j,line] of lines.entries()){
    const actor=voices[(i>=KubachiBenchGroups[0].length?2:0)+(j%2)];
    const [[file,t,len]]=speech.find(actor,line);
    const size=readFileSync('site/audio/'+file+'.mp3').length;
    assert(t>=0&&len>400&&t+len<=size/8+2);
    unique.add(file+'#'+t+'#'+len);
  }
}
assert.equal(unique.size,168);
const three={};
runInNewContext(readFileSync('js/vendor/three.min.js','utf8'),three);
const seats=KubachiKnitting(three.THREE, {}, {}, {}, {}, {},()=>{});
for(const [i,[x,z,y]] of [[-21,10,.4],[52,29,-5.63]].entries()){
  const [X,Z,a]=seats.visit(i);
  assert(seats.blocked(x,z,a,.22,.22,y+.3,y+1.6));
  assert(seats.blocked(x,z,a+1,2,.86,y+.2,y+1.5));
  assert(!seats.blocked(X,Z,a,.22,.22,y+.3,y+1.6));
}
// Run at the actual interaction point, including cancellation during loading,
// a walk-by, muting and a complete restart between conversations.
global.document={hidden:false,createElement:()=>({getContext:()=>({
  fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}
})})};
let count=0,mode='voice',active,history={};
const mock={speak:(r,t,o)=>{
  if(mode==='refuse')return false;
  active=o;
  if(mode==='mute'){o.fallback();return false}
  if(mode!=='loading')o.start();
  return true;
},warm(){},captions:()=>false,stop(){active?.cancel()}};
function visit(j){
  history=JSON.parse(JSON.stringify(history));
  const p={car:-1},b=KubachiKnitting(three.THREE,{ready:()=>true,scene:new three.THREE.Scene()},p,history,{},mock,()=>{},()=>count++);
  [p.x,p.z]=b.visit(j);
  b.frame(100,true);
  return {p,b};
}
mode='refuse';visit(0);assert.equal(count,0);
mode='loading';visit(0).b.stop();active.start();assert.equal(count,0);
mode='mute';const {p,b}=visit(0);assert.equal(count,0);
assert.equal(b.listen,undefined);assert.equal(b.prompt,undefined);
mode='voice';
for(let i=0;i<15;i++)visit(0).b.stop();
assert.equal(new Set(history.benchHistory[0]).size,15);
const last=history.benchHistory[0].at(-1);
let play=visit(0).b;
assert.equal(history.benchHistory[0].length,1);
assert.notEqual(history.benchHistory[0][0],last);
for(let i=0;i<6;i++){active.end();play.frame(1100+i*1000,true)}
assert.equal(count,16);
for(let i=0;i<13;i++)visit(1).b.stop();
assert.equal(new Set(history.benchHistory[1]).size,13);
assert.equal(history.benchHistory[0].length,1);
console.log('168 voice cuts, independent decks, interrupts, silent mute and restarts OK');

// A bench reply is not a standalone street joke, even when it uses the same
// actor. Boot a new voice channel after every encounter to test save continuity.
const heard=[],noop=()=>{};
global.EngineSound={duck:noop,context:()=>({
  currentTime:1,state:'running',decodeAudioData:async file=>({file,sampleRate:100,getChannelData:()=>new Float32Array(2)}),
  createBufferSource:()=>({connect:noop,stop:noop,disconnect:noop,start(t,from){heard.push(this.buffer.file+'@'+from)}}),
  createGain:()=>({connect:noop,disconnect:noop,gain:{setValueAtTime:noop,linearRampToValueAtTime:noop}})
})};
global.fetch=async file=>({ok:true,arrayBuffer:async()=>file});
let state={},saved=0;
for(let id=0;id<9;id++){
  const cuts=Object.values(KubachiPorch['r'+id]).filter(([f])=>f==='selo-r'+id+'-02').slice(0,8);
  assert.equal(cuts.length,8);
  for(const [f,t,len] of cuts)assert(t>=0&&len>500&&t+len<=readFileSync('site/audio/'+f+'.mp3').length/8+2);
  const used=new Set();
  for(let i=0;i<9;i++){
    const v=KubachiVoices({},state,()=>saved++);
    assert(v.greet(id));await new Promise(r=>setImmediate(r));v.stop();
    const last=heard.at(-1);
    assert(last.startsWith('audio/selo-r'+id+'-02.mp3@'));
    if(i===8)assert.notEqual(last,heard.at(-2));else used.add(last);
    state=JSON.parse(JSON.stringify(state));
  }
  assert.equal(used.size,8);
}
assert.equal(saved,81);
console.log('72 resident greetings, all recordings bounded, no repeats on restarting the game');
