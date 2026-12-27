// Two independently clocked clients. Disrupt one direction without closing
// SCTP: an open channel or a steady pong is not proof of fresh movement.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {network} from './peer_motion_fixture.mjs';
const window={};
vm.compileFunction(readFileSync('js/village/ride_view.js','utf8'),['window'])(window);
const world={ready:()=>true,pass:()=>true};
const hz=30,dt=1/hz,vehicle='v'.repeat(24);

async function run(mode,networkType,phase=0){
  const net=network(networkType,false,true),wire=net.outage;
  wire.vehicle=vehicle;
  const pulses=[0,0],present=window.KubachiRideView(world);
  let impact;
  const driver=net.add({car:2},()=>({street:[],impact,tail:0,van:0}));
  const guest=net.add({ride:driver.pid});
  const d=driver.p,p=guest.p;
  await net.join();
  assert.equal(p.rideVehicle,vehicle);
  const stopFrame=228+phase*3;
  let t,seq=0,back=0,beyond=0,drift=0,recovery=0,visible,received,prev=0,missed=0;
  let fallback=false,recovered=false,old;
  wire.sent=(i,op)=>{if(op==='tripPulse'&&t>2&&t<6.8)pulses[i]++};
  wire.dropMessage=msg=>{
    if(msg[0]!=='[')return false;
    const q=JSON.parse(msg),fromDriver=q[4]===2;
    if(t<2){if(fromDriver)old=msg;return false}
    if(t>=9)return false;
    if(mode==='down')return fromDriver;
    if(mode==='up')return !fromDriver;
    if(mode==='stale'&&fromDriver)return old;
    return false;
  };
  const stop=stopFrame*dt,impactX=(stop-1.3)*16;
  for(let i=0;i<13*hz;i++){
    t=i*dt;
    if(i===60){
      if(mode==='commit')wire.stopSync=1;
      if(mode==='delay')wire.lag=[520];
      if(mode==='jitter')wire.lag=[170,370,710,280,540,260];
    }
    if(i===270){wire.stopSync=null;wire.lag=null}
    driver.trip.frame(dt);
    d.speed=t>=1.3&&i<stopFrame?16:0;d.x=Math.max(0,Math.min(t,stop)-1.3)*16;
    d.driveCue=[0,0,0,0];
    if(i===stopFrame){
      impact={at:driver.trip.now(),force:10,type:1};
      driver.trip.impact();
    }else driver.trip.afterDrive();
    const peers=guest.trip.frame(dt),raw=peers[0];
    assert(raw&&!raw.stale&&raw.car===2&&raw.to.seq>=seq,mode+' lost or regressing driver');
    assert.equal(raw.vehicle,vehicle);
    seq=raw.to.seq;
    if(t>3&&t<6.8){
      if(!raw.quick)fallback=true;
      if(mode==='commit'&&t>6&&raw.sampleAge>.23)missed++;
    }
    if(i>=stopFrame&&!raw.to.run&&raw.v===0)received??=t-stop;
    const u=present(peers,p,dt)[0];
    if(t>11&&raw.quick)recovered=true;
    if(t>3&&t<6.8)drift=Math.max(drift,Math.abs(d.x-u.x));
    if(i>=stopFrame){
      if(Math.abs(u.speed)<.5)visible??=t-stop;
      beyond=Math.max(beyond,u.x-impactX);
      back=Math.max(back,prev-u.x);
      if(t>=stop+3)recovery=Math.max(recovery,Math.abs(u.x-impactX));
    }
    prev=u.x;
    Object.assign(p,{x:u.x,z:u.z,a:u.a,speed:u.speed});
    await net.advance(1000/hz);
  }
  const stat={mode,networkType,phase,received,visible,drift,beyond,back,recovery,missed,pulses,fallback,recovered};
  const tag=JSON.stringify(stat);
  assert(recovered&&received>=0&&visible>=0&&missed===0,tag);
  assert(back<=.30&&recovery<.25,tag);
  if(['down','stale'].includes(mode)){
    assert(fallback&&pulses[0]>=5&&pulses[1]>=5,tag);
  }
  if(['up','commit','healthy'].includes(mode))assert(received<.2&&visible<.25&&drift<1.55,tag);
  if(mode==='healthy')assert(Math.max(...pulses)<=(networkType==='slow'?10:2),tag);
  return stat;
}
// A denied seat must win over a healthy data channel, even when the
// room request itself times out. This is different from packet loss.
{
  const net=network('uneven',false,true);
  net.outage.vehicle=vehicle;
  const a=net.add({car:2}),b=net.add({ride:a.pid});
  await net.join();
  net.outage.closed=net.outage.stopSync=1;
  for(let i=0;i<90;i++){
    a.trip.frame(dt);b.trip.frame(dt);await net.advance(1000/hz);
  }
  assert.equal(b.trip.state,null);
  assert.equal(b.p.ride,'');
  assert.equal(b.p.rideConfirmed,false);
}
for(const mode of ['healthy','up','down','stale','commit','delay','jitter']){
  const stats=[];
  for(const profile of ['uneven','slow'])for(const phase of [0,3,7])stats.push(await run(mode,profile,phase));
  console.log(mode,'worst observed across both profiles, seconds / metres',
    Object.fromEntries(['visible','drift','beyond','back','recovery'].map(k=>[k,+Math.max(...stats.map(s=>s[k])).toFixed(3)])));
}