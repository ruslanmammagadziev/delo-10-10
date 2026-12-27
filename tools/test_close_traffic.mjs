// Exercise displayed chassis, not just race metres. Both screens run the
// actual physics and packet scheduler, including the delayed reply path.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import {network} from './peer_motion_fixture.mjs';
import {RaceGarage} from '../server/race_garage.mjs';
import {RaceSim} from '../server/race_sim.mjs';
import {sprintGrid,sprintView,sprintStep} from '../server/mayak.mjs';
import {MayakTrack as road} from '../server/mayak_track.mjs';
import {roster} from '../server/race_ai.mjs';

const game={RaceSim};
for(const file of ['special_cars','drive_motion','race_motion','footing','pedestrian_impact']){
  vm.compileFunction(readFileSync('js/village/'+file+'.js','utf8'),['window','RaceGarage'])(game,RaceGarage);
}
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...game.KubachiSport.specs);
const world={walkFloor:()=>0,walkCeiling:()=>Infinity,footPass:()=>true,pass:()=>true,ground:()=>0,ready:()=>true,atlas:{garage,routes:[]}};
const path={at:(x,z=0)=>[x,z,0],edge:5,length:500,turns:[],gates:[],freeze:1800};
const {hypot,abs,max,min}=Math;

async function shoulders(mode,fps){
  const net=network(mode),dt=1/fps;
  const a=net.add({x:-7,footY:0}),b=net.add({x:7,a:Math.PI,footY:0});
  for(const c of net.clients){
    c.space=game.KubachiPersonalSpace(world,c.p);
    c.walk=game.KubachiWalk(world,c.p,c.space);
  }
  await net.join();
  let gap=Infinity,peak=0;
  for(let i=0;i<fps*6;i++){
    const t=i/fps;
    for(const c of net.clients){
      const peers=c.trip.frame(dt),p=c.p,q=peers[0];
      if(t>=2.5)p.a=c===a?Math.PI/2:-Math.PI/2;
      p.speed=6;
      if(!i||i===Math.ceil(fps*2.5))c.trip.send();
      c.space.prepare(peers,dt);
      c.walk.step(dt,Math.cos(p.a)*6,Math.sin(p.a)*6);
      gap=min(gap,hypot(q.x-p.x,q.z-p.z));
      if(t>3.65)peak=max(peak,hypot(q.x-c.x,q.z-c.z)/dt);
      c.x=q.x;c.z=q.z;
    }
    if(t<2.5)assert(b.p.x>a.p.x,'walkers swapped sides');
    await net.advance(1000*dt);
  }
  assert(gap>.46&&gap<.54&&peak<10.3,[mode,fps,gap,peak].join(' '));
  assert(a.p.z>20&&b.p.z< -20&&a.z< -17&&b.z>17,'blocked after separating');
}

async function follow(mode,fps,kind,direct){
  const rear=kind==='rear',side=kind==='side';
  const net=network(mode,false,direct);
  const a=net.add({car:2,x:0,z:side?-3.9:0,duelling:true});
  const b=net.add({car:2,x:side?0:rear?30:6,a:side?-.065:0,duelling:true});
  const dt=1/fps,key=[mode,fps,kind,direct?'direct':'server'].join(' ');
  for(const c of [a,b]){
    c.hits=[];
    c.motion=game.KubachiDriveMotion(world,c.p,(_,force)=>c.hits.push(force));
    c.motion.reset();
    c.peak=0;c.jolt=0;c.still=0;c.closer=Infinity;
  }
  await net.join();
  let actual=Infinity;
  for(let i=0;i<fps*6.7;i++){
    for(const c of [a,b]){
      const p=c.p,peers=c.trip.frame(dt),q=peers[0];
      if(!i)c.trip.send();
      const dx=p.x,dz=p.z;
      c.motion.step(dt,c===b&&rear?.32:1,0,0,0,false,peers);
      c.closer=min(c.closer,hypot(q.x-p.x,q.z-p.z));
      if(i>fps*2){
        const v=hypot(q.x-c.x,q.z-c.z)/dt;
        c.peak=max(c.peak,v);
        c.jolt=max(c.jolt,abs(v-(c.lastV??v)));
        c.still=v<.12&&q.speed>2?c.still+dt:0;
        assert(c.still<.16,key+' frozen moving peer');
        assert(hypot(p.x-dx,p.z-dz)/dt>.25||p.speed<2,key+' stuck local car');
        c.lastV=v;
      }
      c.x=q.x;c.z=q.z;
    }
    actual=min(actual,hypot(b.p.x-a.p.x,b.p.z-a.p.z));
    await net.advance(1000*dt);
  }
  for(const c of [a,b]){
    const msg=key+' '+(c===a?'A':'B')+' '+JSON.stringify([c.peak,c.jolt,c.closer,c.hits,actual]);
    assert(c.closer>(side?1.58:4.1),msg);
    assert.equal(c.hits.length,rear?1:0,msg);
    assert(c.peak<32,msg);
    if(kind==='convoy')assert(c.jolt<8,msg);
  }
  assert(actual>(side?1:3.4),key+' actual gap '+actual);
}

// The four cars leave in two rows. A late velocity drop from a rear
// driver once caused both observers ahead to draw a completely frozen car.
async function pack(mode,fps){
  const net=network(mode),dt=1/fps;
  for(let i=0;i<4;i++){
    const c=net.add({x:i>1?-8:0,z:i%2?-1.3:1.3,car:2,duelling:true});
    c.motion=game.KubachiDriveMotion(world,c.p,()=>{});
    c.motion.reset();
    c.previous=new Map();
  }
  await net.join();
  for(let i=0;i<fps*8;i++){
    const t=i*dt;
    for(const [j,c] of net.clients.entries()){
      const peers=c.trip.frame(dt);
      if(!i)c.trip.send();
      c.motion.step(dt,j<2&&t<3?.5:1,j===2&&t>3&&t<3.2?-.4:0,0,0,false,peers);
      assert.equal(peers.length,3);
      for(const q of peers){
        const last=c.previous.get(q.pid);
        if(last&&q.speed>2&&t>2){
          assert(hypot(q.x-last.x,q.z-last.z)>.05*dt,'moving car frozen in pack '+[fps,mode,t]);
        }
        assert(hypot(c.p.x-q.x,c.p.z-q.z)>1.62,'overlap in pack');
        c.previous.set(q.pid,{x:q.x,z:q.z});
      }
    }
    await net.advance(1000*dt);
  }
  for(const c of net.clients)assert(c.p.x>60,'driver stuck');
}

function opponent(fps,interval,speed,ram){
  const start=200000,dt=1/fps;
  const d={id:'a',mode:'Mayak',host:'me',members:['me'],names:{me:'Я'},trim:{},phase:'invite',
    model:2,points:{},start,until:start+50000,recovery:{}};
  roster(d,'me',{count:1,level:2});
  d.grid=sprintGrid(d,path);d.phase='live';
  const id=d.bots[0],bots=game.KubachiRaceMotion(),label=[fps,interval,speed,ram].join(' ');
  const p={x:ram?0:4.6,z:0,a:0,car:2,duelling:true};
  let hits=0;
  const driver=game.KubachiDriveMotion(world,p,()=>hits++);
  driver.reset();p.speed=ram?19:speed;
  d.tick=10;d.meters[id]=ram?11:0;d.ai[id]=[speed,0,0];
  d.meters.me=p.x;d.samples.me=[p.x,0,start+1000,p.speed];
  let next=0,snap,prev,still=0,peak=0;
  for(let i=0;i<=fps*(ram?3:9);i++){
    const t=i*dt,now=start+1000+t*1000;
    if(!ram)p.x=4.6+speed*t;
    if(i>=next){
      RaceSim.driveBots(d,path,now);
      d.samples.me=[p.x,0,now,p.speed];d.meters.me=p.x;
      snap=structuredClone(sprintView(d));next+=Math.round(fps*interval*.001);
    }
    const field=bots.frame(snap,path,now,dt),q=field[0];
    if(ram)driver.step(dt,1,0,0,0,false,field);
    if(prev){
      const v=hypot(q.x-prev.x,q.z-prev.z)/dt;
      peak=max(peak,v);
      if(t>(ram?.1:2)){
        still=v<.15?still+dt:0;
        assert(still<.19,label+' stopped '+still+' at '+t);
      }
      if(ram){
        assert(q.x>=prev.x-.01,label+' reversed on reconciliation');
        assert(q.x-p.x>4.2,label+' rear overlap');
      }
    }
    prev=q;
  }
  assert(peak<30,label+' correction '+peak);
  if(ram)assert.equal(hits,1,label);
  else assert(prev.x>95,label+' blocked at '+prev.x);
}

// A delayed turn decision must not move a car an entire lane in one frame.
for(const fps of [15,30,60]){
  const start=200000,d={id:'bend',mode:'Mayak',host:'me',members:['me'],names:{me:'Я'},trim:{},
    phase:'invite',model:2,points:{},start,until:start+50000,recovery:{}};
  roster(d,'me',{count:1,level:2});
  d.grid=sprintGrid(d,path);d.phase='live';d.tick=10;
  const id=d.bots[0],bots=game.KubachiRaceMotion();
  d.ai[id]=[8,-3.5,-3.5];
  let [prev]=bots.frame(sprintView(d),path,start+1000,1/fps);
  d.ai[id]=[8,3.5,3.5];d.meters.me=120;
  const snap=sprintView(d);
  for(let i=1;i<=fps*2;i++){
    const [q]=bots.frame(snap,path,start+1000+i*1000/fps,1/fps);
    assert(abs(q.z-prev.z)*fps<5.1,'sideways teleport');
    prev=q;
  }
  assert(prev.side>0,'passing lane never changed');
}

// Recreate a simultaneous recovery on the first bend. The server must not
// stack the cars or replay the long off-road trip as a fresh collision.
{
  const net=network('uneven',true);
  const a=net.add({car:2,duelling:true}),b=net.add({car:2,duelling:true,x:41,speed:17});
  await net.join();
  const now=a.trip.now(),d={members:[a.pid,b.pid,'third'],start:now-10000,until:now+90000,
    model:2,points:{},recovery:{},phase:'live'};
  d.grid=sprintGrid(d,road);
  d.meters.third=29;
  d.samples.third=[...road.at(29).slice(0,2),now,0];
  for(const {pid} of [a,b]){
    d.meters[pid]=31.4;
    sprintStep(d,{pid,car:2},'reset',now,()=>assert.fail('early finish'),road);
    assert(d.meters[pid]<=29.01);
  }
  for(const pid of [a.pid,b.pid]){
    const [x,z]=d.restarts[pid];
    for(const id of d.members)if(id!==pid)assert(hypot(x-d.samples[id][0],z-d.samples[id][1])>2.6);
  }
  a.trip.course(road);
  a.trip.state.duel=sprintView(d);
  const [peer]=a.trip.frame(1/30);
  assert.equal(peer.speed,0);
  assert.equal(peer.x,d.restarts[b.pid][0]);
  assert.equal(peer.sweepFrom.x,peer.x);
  assert.equal(peer.sweepFrom.z,peer.z);
}

for(const fps of [15,30,60]){
  for(const mode of ['uneven','slow',['wifi','slow','loss','uneven']])await pack(mode,fps);
  for(const interval of [150,900,1600]){
    for(const speed of [0,7,12])opponent(fps,interval,speed,false);
    opponent(fps,interval,4,true);
  }
  for(const direct of [false,true])for(const mode of ['wifi','uneven','loss','slow']){
    if(!direct)await shoulders(mode,fps);
    for(const kind of ['convoy','side','rear'])await follow(mode,fps,kind,direct);
  }
  console.log(fps+' fps, 3 four-player, 12 bot, 4 shoulder and 24 two-screen vehicle encounters passed');
}