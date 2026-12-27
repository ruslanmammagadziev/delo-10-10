// Production driving physics and both passenger filters. Measure live error
// separately from the error after parking. Never advance the rider's clock
// to match the driver's before comparing them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import {network} from './peer_motion_fixture.mjs';

const game={},read=f=>readFileSync('js/village/'+f+'.js','utf8');
for(const name of ['drive_motion','ride_view'])vm.compileFunction(read(name),['window'])(game);
const journey=read('journey'),limits=journey.slice(journey.indexOf('function limitRidePrediction('),journey.indexOf('function trackCar('));
const {abs,hypot,sin,cos,max}=Math,delta=(b,a)=>Math.atan2(sin(b-a),cos(b-a));
const limit=vm.compileFunction(limits+'limitRidePrediction(car);',['world','car','hypot','diff']);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const pairs=[[15,60],[30,30],[60,15]],modes=['wifi','uneven','loss','slow','switch'];
const rows=[];
async function run(mode,ff,fr,end,brakeTime=7.35){
  const partial=mode==='partial',handoff=mode==='switch'||partial;
  const queued=mode==='queue'||mode==='queueLoss',oneWay=mode==='oneWay';
  const net=network(partial||mode==='queueLoss'?'loss':handoff||queued||oneWay?'slow':mode,false,handoff||queued||oneWay);
  if(queued||oneWay)net.outage.vehicle='r'.repeat(24);
  if(partial)net.outage.lag=[64,110,48,85,184,93,52,70,112];
  const world={atlas:{garage,routes:[]},ready:()=>true,ground:()=>0,
    pass:(u,x)=>x+garage[u.car][1]/2000<end};
  const driver=net.add({car:2}),rider=net.add({ride:driver.pid});
  const d=driver.p,p=rider.p,drive=game.KubachiDriveMotion(world,d),show=game.KubachiRideView(world);
  drive.reset();await net.join();
  let rejected=0;
  const gaps=[],label=[mode,ff,fr,end].join('/');
  let cue,last,retreat=0,speed=0,parked,overshoot=0,brakeAt;
  for(let i=0;i<14*60;i++){
    const t=i/60;
    if(queued)net.outage.lag=t>3&&t<10?[520]:null;
    if(oneWay)net.outage.dropMessage=data=>{
      if(t<brakeTime-.055||t>=brakeTime+1.5||data[0]!=='['||JSON.parse(data)[4]!==2)return false;
      rejected++;return true;
    };
    net.outage.direct=handoff&&(t>5&&t<5.8||t>6.95&&t<8.05||t>11.5&&t<12.95);
    if(!(i%(60/ff))){
      driver.trip.frame(1/ff);
      const braking=t>=brakeTime;
      const gas=braking?(d.speed>.35?-1:0):1;
      drive.step(1/ff,gas,0,0,0,braking,[]);
      driver.trip.afterDrive();
      if(braking)brakeAt??=t;
      if(braking&&abs(d.speed)<.1)parked??=d.x;
    }
    if(!(i%(60/fr))){
      const peers=rider.trip.frame(1/fr),u=show(peers,p,1/fr)[0];
      assert(u&&!u.stale&&d.passengers?.length&&u.pid===p.ride,label);
      limit(world,u,hypot,delta);
      assert(world.pass(u,u.x),label+' crossed the wall');
      if(u.to.driveCue?.[0])cue??=t-brakeAt;
      if(t>3){
        gaps.push(abs(d.x-u.x));
        speed=max(speed,(u.x-last)*fr);
        if(!Number.isFinite(end))retreat=max(retreat,last-u.x);
      }
      if(parked!=null)overshoot=max(overshoot,u.x-parked);
      last=u.x;
      Object.assign(p,{x:u.x,z:u.z,a:u.a,speed:u.speed});
    }
    await net.advance(1000/60);
  }
  const p95=gaps.sort((a,b)=>a-b)[Math.floor(.95*gaps.length)];
  const row={mode,ff,fr,end,p95,speed,retreat,cue,overshoot,rest:abs(d.x-p.x)};
  rows.push(row);
  if(oneWay)assert(rejected>=10,label+' one-way outage did not exercise the driver channel');
  if(queued||oneWay)assert(p95<1.65,JSON.stringify(row));
  assert(Number.isFinite(cue)&&cue>=0&&cue<=1.3,JSON.stringify(row));
  assert(row.rest<.10&&retreat<.12&&speed<25,JSON.stringify(row));
  if(!Number.isFinite(end)){
    assert(overshoot<.3,JSON.stringify(row));
    if(['wifi','uneven','loss'].includes(mode))assert(p95<1.65,JSON.stringify(row));
  }
}
for(const end of [Infinity,107,104])for(const mode of modes)for(const fps of pairs)await run(mode,...fps,end);
// The pedal edge may coincide with the first missed datagram.
for(const ff of [15,30,60])await run('partial',ff,ff,Infinity,6.95);
for(const mode of ['queue','queueLoss','oneWay']){
  modes.push(mode);
  for(const end of [Infinity,104])for(const fps of pairs)await run(mode,...fps,end);
}
console.log(rows.length+' drives, including a wall at the end of the brake path and a direct impact');
console.table(modes.map(mode=>{
  const runs=rows.filter(r=>r.mode===mode&&r.end===Infinity),row={mode};
  for(const k of ['p95','cue','overshoot','retreat','speed','rest'])row[k]=+max(...runs.map(r=>r[k])).toFixed(3);
  return row;
}));
