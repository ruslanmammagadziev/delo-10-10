// Exercise a seven-minute recording against the 30-second animation loop.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window={addEventListener(){}};
let audio,room=null,plays=0,now=0;
const seeks=[];
class Audio{
  constructor(){
    assert(!audio,'Only one wedding player');
    audio=this;this.readyState=4;this.duration=439.89;this.paused=true;
    this.position=0;this.seekable={length:1,start:()=>0,end:()=>0};
  }
  addEventListener(){}
  get currentTime(){return this.position}
  set currentTime(value){this.position=value;seeks.push(value)}
  async play(){this.paused=false;plays++}
  pause(){this.paused=true}
}
runInNewContext(readFileSync('js/village/yard_music.js','utf8'),{
  window,document:{hidden:false},performance:{now:()=>now},Audio
});
const music=window.KubachiYardMusic(()=>room);
music.update(100,false,false);music.unlock();assert(!audio);
music.update(45,false,false);await Promise.resolve();await Promise.resolve();
assert.equal(audio.src,'audio/wedding.af6f4bc4.mp3');
assert.equal(readFileSync('site/'+audio.src).length,3079676);
assert(audio.volume>0&&audio.volume<.1);
for(const t of [29.9,30,30.5,96.9,97.2,298,439.7]){
  audio.position=t;now=t*1000;
  music.update(0,false,false);
  const phase=music.choreography(0);
  assert(phase>=0&&phase<30);
  const taps=music.targets();
  assert.equal(taps.length,12);
  assert(taps.every((p,i)=>i===0?p>1&&p<2.3:p-taps[i-1]>1&&p-taps[i-1]<1.5));
}
assert.equal(plays,1);
assert.equal(seeks.length,0);
assert.equal(audio.volume,.46);
// A cut within the recording and its repeat should not restart the show.
const at=t=>{room=t;return music.beat()};
for(const [a,b] of [[96.999,97.001],[439.889,439.891],[879.779,879.781]]){
  const delta=at(b)-at(a);assert(delta>=0&&delta<.25);
}
for(const [lap,pulse] of [[0,0],[0,124],[1,286],[2,653]]){
  const t=lap*439.89+(pulse<154?.696+pulse*.62486:.58+pulse*.62505);
  const beat=at(t);assert(Math.abs(beat-(lap*704+pulse))<.00001);
  const jointBeat=music.choreography(0,beat)*64/30;
  assert(Math.abs(Math.cos(2*Math.PI*jointBeat)-1)<1e-6,'clap closes on the beat');
}
room=null;audio.position=439.87;const before=music.beat();
audio.position=.03;assert(Math.abs(music.beat()-before)<.2);
room=502;now+=2000;music.update(0,false,false);
assert.equal(seeks.length,0,'unseekable audio must never be sent back to zero');
audio.seekable.end=()=>audio.duration;
now+=2000;music.update(0,false,false);
assert(Math.abs(seeks[0]-62.11)<.001);
now+=2000;music.update(0,false,false);assert.equal(seeks.length,1);
music.update(0,true,false);assert(audio.paused);
music.update(0,false,false);assert(!audio.paused);
music.update(0,false,true);assert(audio.paused);
console.log('Wedding music OK: single stream, beats, room sync, pause and non-seekable playback');
