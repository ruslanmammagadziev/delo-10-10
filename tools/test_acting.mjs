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
assert.equal(KubachiBenchTales.length,6);
const unique=new Set();
for(const [i,[title,...lines]] of KubachiBenchTales.entries()){
  assert.equal(lines.length,6);assert(title);
  for(const [j,line] of lines.entries()){
    const actor=voices[(i>2?2:0)+(j%2)];
    const [[file,t,len]]=speech.find(actor,line);
    const size=readFileSync('site/audio/'+file+'.mp3').length;
    assert(t>=0&&len>400&&t+len<=size/8+2);
    unique.add(file+'#'+t);
  }
}
assert.equal(unique.size,36);
const three={};
runInNewContext(readFileSync('js/vendor/three.min.js','utf8'),three);
const seats=KubachiKnitting(three.THREE, {}, {}, {}, {}, {},()=>{});
for(const [i,[x,z,y]] of [[-21,10,.4],[52,29,-5.63]].entries()){
  const [X,Z,a]=seats.visit(i);
  assert(seats.blocked(x,z,a,.22,.22,y+.3,y+1.6));
  assert(seats.blocked(x,z,a+1,2,.86,y+.2,y+1.5));
  assert(!seats.blocked(X,Z,a,.22,.22,y+.3,y+1.6));
}
console.log('Speech clock, interruption, silence, 36 clips, both bench colliders and arrival points OK');
