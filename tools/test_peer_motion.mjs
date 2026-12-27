// Reproducible client stress replay. Run from the game root. Pass a saved trip.js
// as argument to measure another revision with exactly the same traces.
// REVIEW_RTC=1 runs the same scenarios on an emulated direct connection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import {MayakTrack} from '../server/mayak_track.mjs';
import {network,links} from './peer_motion_fixture.mjs';

const rtc=process.env.REVIEW_RTC==='1';
const game={};
vm.compileFunction(readFileSync('js/village/drive_motion.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const street={ground:()=>0,ready:()=>true,pass:()=>true,atlas:{garage,routes:[]}};
const {abs,atan2,cos,sin,max,min,hypot,PI}=Math;
const p95=a=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*.95)];
const results=[],contacts=[];
async function trace(mode,fps,race){
  const net=network(mode,race,rtc),a=net.add({car:2,duelling:race}),b=net.add({car:race?2:-1,ride:race?'':a.pid,duelling:race});
  const p=a.p,dt=1/fps,gaps=[],yaw=[];
  if(race)b.trip.course(MayakTrack);
  function drive(t){
    if(race){
      p.m=10.7*t;p.speed=10.7;[p.x,p.z]=MayakTrack.at(p.m,.12);
      const [x,z]=MayakTrack.at(p.m-1.7),[X,Z]=MayakTrack.at(p.m+1.7);
      p.a=atan2(Z-z,X-x);return;
    }
    // Curve, emergency brake, stop, reverse, then a full U-turn.
    const [v,r]=t<5?[17,0]:t<8?[17,.505]:t<9.7?[17-(t-8)*10,0]:t<11.3?[0,0]:
      t<13.5?[-(t-11.3)*3,0]:t<15?[-6.6,-.82]:t<15.7?[-6.6+(t-15)*6.6/.7,0]:
      t<17.9?[(t-15.7)*3.9,0]:t<21.6?[8.58,.85]:t<23.4?[8.58+(t-21.6)*3.5,0]:[14.88,0];
    p.speed=v;
    if(t){p.x+=v*cos(p.a+r*dt/2)*dt;p.z+=v*sin(p.a+r*dt/2)*dt;p.a+=r*dt}
  }
  drive(0);await net.join();
  let prev,streak=0,pause=0,rewind=0,coast=0;
  for(let i=0;i<=fps*(race?24:27);i++){
    const t=i*dt;drive(t);
    const passenger=a.trip.frame(dt)[0],q=b.trip.frame(dt)[0];
    if(!race)Object.assign(b.p,{x:q.x,z:q.z,a:q.a,speed:q.speed});
    if(i>2*fps){
      assert(q&&!q.stale&&Number.isFinite(q.x+q.z+q.a));
      if(!race)assert(passenger.x===p.x&&passenger.z===p.z&&p.passengers?.length===1);
      const gap=hypot(p.x-q.x,p.z-q.z);gaps.push(gap);
      yaw.push(abs(atan2(sin(p.a-q.a),cos(p.a-q.a)))*180/PI);
      if(!race&&t>9.8&&t<11.2)coast=max(coast,gap);
      if(prev&&abs(p.speed)>3){
        const x=q.x-prev.x,z=q.z-prev.z;
        streak=hypot(x,z)<.001?streak+dt:0;pause=max(pause,streak);
        if((x*cos(p.a)+z*sin(p.a))*Math.sign(p.speed)<-.018)rewind+=dt;
      }
      prev={x:q.x,z:q.z};
    }
    await net.advance(1000/fps);
  }
  results.push({mode,fps,test:race?'race':'ride',error:p95(gaps),yaw:p95(yaw),coast,pause,rewind});
}
async function contact(mode,fps){
  const net=network(mode,false,rtc),a=net.add({car:2,x:-16}),b=net.add({car:2,x:16,a:PI});
  for(const c of net.clients)c.drive=game.KubachiDriveMotion(street,c.p,()=>c.hit=true);
  await net.join();
  let gap=Infinity;
  for(let i=0;i<fps*5;i++){
    for(const c of net.clients)c.drive.step(1/fps,i<fps*3.4?1:0,0,0,0,false,c.trip.frame(1/fps));
    gap=min(gap,b.p.x-a.p.x);await net.advance(1000/fps);
  }
  contacts.push({mode,fps,gap:+gap.toFixed(2),pass:!!(a.hit&&b.hit&&gap>1.8)});
}
async function seats(mode){
  const net=network(mode,false,rtc),a=net.add({car:2}),b=net.add(),c=net.add({car:1}),d=net.add();
  await net.join();
  const board=(u,id)=>{u.p.ride=id;u.trip.send()};
  for(let i=0;i<720;i++){
    if(i===30)board(b,a.pid);if(i===60)board(d,a.pid);
    if(i===360)board(d,'');if(i===420)board(b,'');if(i===510)board(b,c.pid);if(i===630)board(b,'');
    for(const u of net.clients){
      const peers=u.trip.frame(1/30),find=v=>v===u?u.p:peers.find(q=>q.pid===v.pid);
      const ids=v=>find(v).passengers?.map(w=>w.pid[0]).join('')||'';
      if(i===330)assert.equal(ids(a),'bd');
      if(i===615){assert.equal(ids(a),'');assert.equal(ids(c),'b')}
      if(i===719)assert.equal(ids(c),'');
    }
    await net.advance(1000/30);
  }
}
for(const mode of Object.keys(links)){
  for(const fps of [15,30,60]){await trace(mode,fps,false);await trace(mode,fps,true);await contact(mode,fps)}
  await seats(mode);
}
console.table(results.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(3):v]))));
console.log('Meetings with contact on both clients and no crossing:',contacts.filter(c=>c.pass).length+'/'+contacts.length);
console.log('Four-client boarding, transfers and exits: 4/4');
assert.deepEqual(contacts.filter(c=>!c.pass),[]);
for(const q of results){
  const slow=!rtc&&q.mode==='slow',race=q.test==='race';
  // At 0.85 rad/s a 965ms round trip spans 47 degrees of the U-turn.
  assert(q.pause<.1&&q.rewind<.1&&q.coast<.45&&q.yaw<(slow&&!race?33:18),JSON.stringify(q));
  assert(q.error<(race?1.05:slow?3.6:1.35),JSON.stringify(q));
}
