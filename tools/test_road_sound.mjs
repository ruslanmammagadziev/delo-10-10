// Exercise the same RPM, shift, pass-by and priority rules as the WebView.
// Auditioning actual PCM is separate: this test checks scheduled parameters.
import assert from 'node:assert/strict';
import {readFileSync as read,statSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const events={},urls=new Set(),localStorage={};
const param=()=>({value:0,setTargetAtTime(n){assert.ok(Number.isFinite(n));this.value=n},
  linearRampToValueAtTime(n){assert.ok(Number.isFinite(n))},
  exponentialRampToValueAtTime(n){assert.ok(n>0)}});
const node=()=>({connect(){},disconnect(){},gain:param(),pan:param(),playbackRate:param(),frequency:param(),Q:param(),
  start(){},stop(){},setPeriodicWave(){}});
class Context{
  state='running';
  currentTime=0;
  createGain=node;
  createBiquadFilter=node;
  createBufferSource=node;
  createOscillator=node;
  createStereoPanner=node;
  createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}
  createPeriodicWave(r,i){assert.ok(r.some(v=>v!==0));return {r,i}}
  decodeAudioData(){return {duration:4}}
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
}
const dom={addEventListener(k,fn){events[k]=fn}};
const window={...dom,AudioContext:Context},document={...dom,hidden:false};
runInNewContext(read('js/village/atelier.js','utf8'),{window});
runInNewContext(read('js/village/road_sound.js','utf8'),{window,document,localStorage,setTimeout,clearTimeout,
  fetch:async url=>{urls.add(url);return {ok:true,arrayBuffer:async()=>[]}}});
const audio=window.EngineSound;
assert.equal(urls.size,0);
events.pointerdown();
const ac=audio.context();
const p={car:0,x:0,z:0,a:0,speed:0};
function tick(throttle=0,list=[],yaw=0,party=0,dt=1/60){
  ac.currentTime+=dt;audio.update({throttle,braking:throttle<0});
  audio.scene(p,list,dt,yaw,party);
  return audio.debug();
}
const ids=new Set(),profiles=new Set();
for(let car=0;car<12;car++){
  audio.stop();p.car=car;p.speed=0;
  const idle=tick();
  assert.equal(idle.car,car);
  assert.ok(car===11?idle.rpm===0:idle.rpm>500&&idle.rpm<1100);
  const name='audio/road/motor'+car+'.mp3';
  assert.ok(urls.has(name));assert.ok(statSync('site/'+name).size>=8000);
  ids.add(read('site/'+name).toString('base64'));
  const load='audio/road/load'+car+'.mp3';
  assert.ok(urls.has(load));assert.ok(statSync('site/'+load).size>8000);
  ids.add(read('site/'+load).toString('base64'));
  await new Promise(resolve=>setImmediate(resolve));
  const gears=new Set(),curve=[];
  for(let i=0;i<360;i++){
    p.speed=i*.05;const x=tick(1);gears.add(x.gear);if(i%20===0)curve.push(x.rpm);
  }
  profiles.add(curve.join(','));
  if(car!==11)assert.ok(gears.size>=2);
  else assert.deepEqual([...gears],['D']);
  const climbing=tick(1);
  for(let j=0;j<140;j++)tick(1);
  const governed=tick(1);
  assert.ok(governed.load<climbing.load-.18,'no load relief '+car);
  p.roadPitch=.19;for(let j=0;j<90;j++)tick(1);
  assert.ok(tick(1).load>governed.load+.095,'uphill effort '+car);p.roadPitch=0;
  let last=Infinity;
  for(let i=180;i>=0;i--){
    p.speed=i*.1;const x=tick(-1);
    assert.ok(x.rpm<=last+15,'unexpected blip on overrun '+car);last=x.rpm;
  }
  p.speed=-.09;assert.notEqual(tick().gear,'R','reverse flash while stopping '+car);
  p.speed=-2;assert.equal(tick().gear,'R');
  p.engineDead=true;assert.equal(tick().rpm,0);p.engineDead=false;
}
assert.equal(ids.size,24);assert.equal(profiles.size,12);
audio.stop();p.car=-1;p.speed=0;
const patrol={pid:'patrol0',car:7,speed:11,x:3,z:-22};
const pass=()=>tick(0,[patrol,patrol,{...patrol,pid:'stale',stale:true},{...patrol,pid:'rider',ride:'patrol0'}]);
const start=pass(),initial=start.traffic[0];assert.equal(start.traffic.length,1);assert.ok(initial.pan<-.8);
for(let i=0;i<85;i++){patrol.z+=.2;pass()}
const near=pass().traffic[0];assert.ok(near.shift>1&&near.gain>initial.gain);
for(let i=0;i<120;i++){patrol.z+=.2;pass()}
const far=pass().traffic[0];assert.ok(far.shift<1&&far.pan>.8&&far.gain<near.gain);
assert.ok(tick(0,[patrol],Math.PI).traffic[0].pan<-.8);
p.ride='patrol0';assert.equal(pass().traffic.length,0);assert.equal(pass().car,7);p.ride='';
const crowd=tick(0,[{pid:1,car:-1,x:3,z:0},{pid:2,car:-1,x:4,z:5}]);
assert.ok(crowd.crowd>0&&crowd.village>0);
assert.equal(tick(0,[patrol],0,1).radio,0);
const open=tick();audio.duck(.24,4);const spoken=tick(0,[],0,0,3.2);
assert.ok(spoken.radio<open.radio*.3);assert.equal(tick(0,[],0,0,1).duck,1);
p.car=0;tick();assert.equal(audio.gear,1);
p.duelling=true;p.raceSetup={ratio:1,gear:1};p.speed=13;
for(let i=0;i<12;i++){
  p.car=i;
  for(let j=0;j<4;j++){
    p.kit=window.KubachiTrim.put(0,'pipe',j);
    const q={car:(i+1)%12,pid:'challenger',speed:12,peer:true,x:4,z:1,kit:window.KubachiTrim.put(0,'pipe',3-j)};
    const state=tick(1,[q]);
    assert.equal(state.profile,j);assert.equal(state.race,true);
    assert.equal(state.traffic[0].profile,3-j);assert.equal(state.traffic[0].race,true);
    assert.ok(state.traffic[0].gain>0);
  }
}
delete p.duelling;delete p.raceSetup;delete p.kit;p.car=0;p.speed=0;tick();
audio.hoof(1,2,.3,true,false);
audio.hoof(-1,-2,1,false,true);
audio.rub({side:-1,speed:2.5,slide:3,scrape:true});
audio.setMuted(true);assert.equal(audio.output().gain.value,0);assert.equal(audio.gear,'');
audio.setMuted(false);assert.equal(audio.output().gain.value,1);
document.hidden=true;events.visibilitychange();assert.equal(ac.state,'suspended');
document.hidden=false;events.visibilitychange();assert.equal(ac.state,'running');
assert.equal(audio.volume('radio',3),1);assert.equal(audio.volume('street',-1),0);
assert.ok(![...urls].some(u=>/ridge|valley|night|glaza|vkus|wedding/.test(u)),'no FM before opt-in');
console.log('12 drivetrains, shift/coast, patrol, passenger, crowd, ducking and visibility OK');