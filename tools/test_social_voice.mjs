// No devices and no internet. Signalling traverses local PostgreSQL and
// simulated WebRTC peers exercise consent and release handling.
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const db=new PGlite();
const sql=async(parts,...args)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),args)).rows;
const clock=Date.now;
let now=clock(),seq=now-5000;
before(async()=>{Date.now=()=>now;await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});
const req=(id,op,data)=>play(sql,{id,name:'guest'+id},{op,...data});
const pose=(data={})=>({x:0,z:0,a:0,car:-1,seq:++seq,...data});
const k=n=>n.repeat(24);
const sdpFor=kind=>['v=0','o=- 1 1 IN IP4 127.0.0.1','s=-','t=0 0','m='+kind,'a=ice-ufrag:mock','a=fingerprint:sha-256 FA:CE:FA:CE:FA:CE',''].join('\r\n');
const voice=sdpFor('audio 9 UDP/TLS/RTP/SAVPF 111 110'),data=sdpFor('application 9 UDP/DTLS/SCTP webrtc-datachannel'),video=sdpFor('video 9 UDP/TLS/RTP/SAVPF 111 110');
test('Room, both current opt-ins, seat identity, media type and expiry are mandatory for audio signalling',async()=>{
 const A=await req('811','tripOpen',{social:true,pose:pose()});
 const B=await req('812','tripJoin',{social:true,invite:A.invite,pose:pose()});
 const C=await req('813','tripJoin',{social:true,invite:A.invite,pose:pose()});
 const a={room:A.room,seat:A.me,peer:B.me,key:k('a'),other:k('b')};
 const b={room:A.room,seat:B.me,peer:A.me,key:k('b'),other:k('a')};
 const send=(id,envelope,sdp,op='tripVoice')=>req(id,op,{...envelope,sdp});
 const sync=(id,source,radioKey)=>req(id,'tripSync',{room:A.room,seat:source.me,pose:pose({radioKey})});
 assert.equal((await send('811',a,voice)).allowed,false);
 await sync('811',A,k('a'));assert.equal((await send('811',a,voice)).allowed,false);
 await sync('812',B,k('b'));assert.equal((await send('813',a,voice)).allowed,false);
 assert.equal((await send('811',{...a,room:k('x')},voice)).allowed,false);
 assert.equal((await send('811',{...a,other:k('old').slice(0,24)},voice)).allowed,false);
 for(const bad of [video,data,voice+'m=video 9 UDP/TLS/RTP/SAVPF 111\r\n',voice+voice,'a'.repeat(16385)]){
   await assert.rejects(send('811',a,bad),e=>e.status===400);
 }
 await assert.rejects(send('811',a,voice,'tripLink'),e=>e.status===400);
 assert(!(await send('811',a,data,'tripLink')).allowed);
 assert((await send('811',a,voice)).allowed);
 const stranger=await sync('813',C);
 assert(!JSON.stringify(stranger).includes('a=fingerprint'));
 assert.equal((await send('813',b)).sdp,'');
 assert.equal((await send('812',b)).sdp,voice);assert.equal((await send('812',b)).sdp,'');
 await send('811',a,voice);
 await sync('811',A);assert.equal((await send('812',b)).allowed,false);
 await sync('811',A,k('z'));assert.equal((await send('812',b)).allowed,false);
 assert.equal((await send('812',{...b,other:k('z')})).sdp,'');
 now+=10001;assert.equal((await send('812',{...b,other:k('z')})).allowed,false);
});
function rig(){
 const me=k('a'),peer=k('b'),p={x:0,z:0,inside:0},pcs=[],sounds=[],tracks=[],notices=[],events={},timers=new Map();
 const room=k('r'),v={pid:peer,radioKey:k('y'),name:'friend',inside:0,x:0,z:0};
 const trip={state:{me,room,peers:[v]},linkState:()=> 'ok',send(){}};
 const env={prompt:0,menu:false,peers:[v],hold:false};
 const button={setAttribute(){},setPointerCapture(){},classList:{add(){},remove(){}},lastChild:{textContent:''}};
 const on=(name,fn)=>events[name]=fn;
 const document={hidden:false,addEventListener:on,body:{appendChild(){}},createElement:()=>button};
 class PC{
  constructor(){pcs.push(this);this.iceGatheringState='complete';this.connectionState='connecting'}
  addTransceiver(){return {sender:{replaceTrack:async t=>{this.out=t}}}}
  async createOffer(){return {sdp:voice}}
  async setLocalDescription(d){this.localDescription=d}
  async setRemoteDescription(d){this.connectionState='connected';this.onconnectionstatechange()}
  close(){this.connectionState='closed'}
 }
 class Audio{
  constructor(){sounds.push(this);this.volume=1;this.muted=false}
  pause(){this.paused=true}
  async play(){this.paused=false;this.first??=[this.volume,this.muted]}
 }
 const window={addEventListener:on,RTCPeerConnection:PC};
 const stream=()=>{const track={kind:'audio',stop(){this.stopped=true}};tracks.push(track);return {getTracks:()=>[track],getAudioTracks:()=>[track]}};
 const mediaDevices={getUserMedia:async args=>{
  assert.equal(args.video,false);env.prompt++;
  if(env.hold)await new Promise(resolve=>env.resume=resolve);
  return stream();
 }};
 const timer=(cb,ms)=>{timers.set(ms,cb);return ms};
 const scope=vm.createContext({window,document,crypto,Date,performance,navigator:{mediaDevices},Audio,RTCPeerConnection:PC,
   MediaStream:class{},setTimeout:timer,clearTimeout:key=>timers.delete(key)});
 vm.runInContext(readFileSync(new URL('../js/village/ptt.js',import.meta.url),'utf8'),scope);
 const radio=window.KubachiTalk({p,trip,cloud:{api:async()=>({sdp:voice})},opened:()=>env.menu,close(){},toast:t=>notices.push(t)});
 const event={preventDefault(){},stopPropagation(){},pointerId:5};
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 const press=async()=>{button.onpointerdown(event);await wait()};
 const ready=async()=>{radio.enable();radio.tick(1000);await wait();radio.tick(1250);await wait();assert.equal(pcs[0].connectionState,'connected')};
 return {radio,press,ready,wait,button,pcs,sounds,tracks,env,trip,p,v,events,timers,document,event};
}
test('Enabling the walkie-talkie never opens a microphone; microphone requires existing listener and active press',async()=>{
 const a=rig();await a.press();assert.equal(a.env.prompt,0);
 a.radio.enable();await a.press();assert.equal(a.env.prompt,0);a.radio.stop();
 await a.ready();assert.equal(a.env.prompt,0);await a.press();assert.equal(a.env.prompt,1);
 assert.equal(a.pcs[0].out,a.tracks[0]);a.button.onpointerup(a.event);assert.equal(a.pcs[0].out,null);assert(a.tracks[0].stopped);
});
test('Release before the permission dialog resolves never starts transmission',async()=>{
 const a=rig();await a.ready();a.env.hold=true;await a.press();a.button.onpointercancel(a.event);
 a.env.resume();await a.wait();assert(a.tracks[0].stopped);assert(!a.pcs[0].out);
});
test('Page hide, blur, timeout, lost capture, menu, room change, missing receiver and network loss stop microphone',async()=>{
 for(const cause of ['pagehide','blur','timeout','capture','menu','room','peer','lost','visibility']){
  const a=rig();await a.ready();await a.press();
  if(cause==='pagehide'||cause==='blur')a.events[cause]();
  if(cause==='timeout')a.timers.get(30000)();
  if(cause==='capture')a.button.onlostpointercapture(a.event);
  if(cause==='menu')a.env.menu=true;
  if(cause==='room')a.trip.state.room='newRoom';
  if(cause==='peer')delete a.v.radioKey;
  if(cause==='lost')a.trip.linkState=()=> 'lost';
  if(cause==='visibility'){a.document.hidden=true;a.events.visibilitychange()}
  a.radio.tick(1800);await a.wait();assert(a.tracks[0].stopped,cause);
  if(['pagehide','room','lost','visibility'].includes(cause))assert(!a.p.radioKey&&!a.radio.enabled());
 }
});
test('Local listening falls away from 8 to 30 metres and mutes another interior',async()=>{
 const a=rig();await a.ready();a.radio.toggle();const audio=a.sounds[0];
 for(const [d,gain] of [[0,1],[8,1],[19,.5],[30,0],[70,0]]){a.v.x=d;a.radio.tick(1600+d*250);assert.equal(audio.volume,gain)}
 a.v.x=0;a.v.inside=10;a.radio.tick(20000);assert.equal(audio.muted,true);
 a.radio.toggle();a.radio.tick(20500);assert.equal(audio.muted,false);assert.equal(audio.volume,1);
});
test('Holding Space then moving focus away from the button ends the audio track',async()=>{
 const a=rig();await a.ready();
 a.button.onkeydown({code:'Space',preventDefault(){}});await a.wait();assert.equal(a.env.prompt,1);
 a.button.onblur?.();a.events.keyup?.({code:'Space'});await a.wait();
 assert(a.tracks[0].stopped);assert(!a.pcs[0].out);
});
test('Local listening suppresses a distant voice before its first play, even when a track arrives between ticks',async()=>{
 const a=rig();a.v.x=200;a.radio.enable();a.radio.toggle();a.radio.tick(1000);await a.wait();
 a.pcs[0].ontrack({track:{kind:'audio'}});await a.wait();
 const first=a.sounds[0].first;assert(!first||first[0]===0||first[1]);
});
test('Independent house visits are not one acoustic room even at equal coordinates',async()=>{
 const a=rig();await a.ready();a.radio.toggle();
 Object.assign(a.p,{inside:22,visit:1});Object.assign(a.v,{inside:22,visit:2});
 a.radio.tick(1600);assert(a.sounds[0].muted);
 a.v.visit=1;a.radio.tick(2000);assert(!a.sounds[0].muted);
});
