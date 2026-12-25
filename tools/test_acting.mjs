import {compileFunction,runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=global.window=global;
global.addEventListener=()=>{};
for(const name of ['acting','knitting','voice_index','voices'])compileFunction(readFileSync('js/village/'+name+'.js','utf8'))();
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
assert.equal(KubachiBenchTales.length,12);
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
assert.equal(unique.size,72);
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
// a walk-by, an explicit skip and a complete restart between conversations.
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
mode='mute';const {p,b}=visit(0);assert.equal(count,1);
b.listen();b.next();assert.equal(count,2);p.speed=2;b.frame(200,true);assert(!b.label());
mode='voice';
for(let i=0;i<5;i++)visit(0).b.stop();
assert.equal(new Set(history.benchHistory[0]).size,7);
const last=history.benchHistory[0].at(-1);
let play=visit(0).b;
assert.equal(history.benchHistory[0].length,1);
assert.notEqual(history.benchHistory[0][0],last);
for(let i=0;i<6;i++){active.end();play.frame(1100+i*1000,true)}
assert.equal(count,8);
for(let i=0;i<5;i++)visit(1).b.stop();
assert.equal(new Set(history.benchHistory[1]).size,5);
assert.equal(history.benchHistory[0].length,1);
console.log('72 voice cuts, independent decks, skips, interrupts, muted fallback and restarts OK');
