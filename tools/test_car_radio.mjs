// Deterministic WebView radio state test. Audio quality and device latency
// require a real browser and are deliberately not inferred from this clock.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
let clock=90000;
const code=readFileSync('js/village/car_radio.js','utf8');
function client(){
  const node={setAttribute(){},hidden:true,querySelector(){return {}},querySelectorAll(){return []},append(){}};
  const document={createElement:()=>node,getElementById:()=>node,addEventListener(){},querySelector(){}};
  const window={};
  class Audio{
    readyState=4;duration=169;currentTime=0;paused=true;
    pause(){this.paused=true}
    async play(){this.paused=false}
  }
  const ac={currentTime:0,createGain:()=>({gain:{cancelScheduledValues(){},setTargetAtTime(){}},connect(){}}),
    createMediaElementSource:()=>({connect(){}})};
  runInNewContext(code,{window,document,Audio,localStorage:{}});
  const radio=window.KubachiRadio({context:()=>ac,volume:()=>1,radioBus(){}},()=>false,()=>{},()=>clock);
  function click(fm,index){
    node.onclick({target:{closest:()=>({dataset:{fm,index}})}});
  }
  return {radio,click};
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
