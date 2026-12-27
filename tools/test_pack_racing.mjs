import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import {RaceGarage} from '../server/race_garage.mjs';
import {RaceSim} from '../server/race_sim.mjs';
import {sprintGrid,sprintView,sprintStep} from '../server/mayak.mjs';
import {network} from './peer_motion_fixture.mjs';
import {roster} from '../server/race_ai.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';

const game={RaceSim};
for(const name of ['special_cars','race_motion','race_pack','drive_motion']){
  compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window','RaceGarage'])(game,RaceGarage);
}
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...game.KubachiSport.specs);
const world={pass:()=>true,ready:()=>true,ground:()=>0,atlas:{garage,routes:[]}};
const track=MayakTrack.make([[0,0],[500,0]]),start=200000;
function grid(level=1,count=1){
  const d={id:'duel',mode:'Mayak',host:'me',members:['me'],names:{me:'Я'},trim:{},phase:'invite',
    model:2,points:{},start,until:start+50000,recovery:{}};
  roster(d,'me',{count,level});d.grid=sprintGrid(d,track);
  d.phase='live';d.tick=40;
  d.meters.ai1=d.meters.me=50;
  d.ai.ai1=[15,1.44,1.44];d.samples.ai1=[50,1.44,start+4000];
  d.samples.me=[50,-1.44,start+4000,15];return d;
}
// Door to door with the strongest rubber-banding stress: send snapshots
// in batches, run the actual client at both high and low refresh rates.
for(const fps of [15,30,60])for(const interval of [100,400,800]){
  const d=grid(),p={car:2,x:50,z:-1.44,a:0,duelling:true,raceSetup:RaceGarage.setup()};
  const motion=game.KubachiDriveMotion(world,p),ai=game.KubachiRaceMotion();
  motion.reset();p.speed=15;
  let snap,copy,next=0,hits=0,minDist=99,peak=0;
  for(let i=0;i<fps*2.8;i++){
    const t=i*1000/fps,now=start+4000+t;
    if(t>=next){
      if(snap)assert.equal(JSON.stringify(snap),copy,'prediction mutated a snapshot');
      RaceSim.driveBots(d,track,now);
      sprintStep(d,{...p,pid:'me',velocity:[p.speed,0]},null,now,()=>{},track);
      snap=structuredClone(sprintView(d));copy=JSON.stringify(snap);next+=interval;
    }
    const field=ai.frame(snap,track,now,1/fps),other=field[0];
    motion.step(1/fps,.64,0,0,0,false,field);
    if(p.raceHit){
      hits++;peak=Math.max(peak,p.raceHit.speed);
      assert.equal(p.raceHit.id,'ai1');
      assert(Number.isFinite(p.raceHit.x+p.raceHit.z));assert(p.raceHit.side>0);
    }
    minDist=Math.min(minDist,Math.hypot(p.x-other.x,p.z-other.z));
    assert(Number.isFinite(p.speed)&&p.speed>10&&Math.abs(p.a)<.42);
  }
  console.log({fps,interval,hits,peak:peak.toFixed(2),minDist:minDist.toFixed(2)});
  assert(minDist>1.57);assert(Math.abs(p.z)<4,'a single hit must leave room to steer');
  assert(d.battle.ai1.exit,'bot must break away');
  assert(hits>0&&peak>.75&&hits<5,'one clear body check');
}
// No double attack. No starting attacks on a stopped, distant, stale,
// recently recovered or eliminated player, or during a food delivery.
for(const kind of ['stopped','far','stale','grace','out','off','delivery','easy','edge','corner','race']){
  const d=grid(kind==='easy'?0:2,2);
  d.meters.ai2=50;d.samples.me[1]=0;d.ai.ai1[1]=2.55;d.ai.ai2=[15,-2.55,-2.55];
  if(kind==='stopped')d.samples.me[3]=0;
  if(kind==='far')d.meters.me=100;
  if(kind==='stale')d.samples.me[2]-=800;
  if(kind==='grace')d.recovery.me=start+3600;
  if(kind==='out')d.out={me:true};
  if(kind==='off')d.off.me=start+3800;
  if(kind==='delivery')d.mode='Khinkal';
  if(kind==='edge')d.samples.me[1]=4;
  const road=kind==='corner'?{...track,turns:[{s:55,delta:1.2}]}:track;
  RaceSim.driveBots(d,road,start+4100);
  assert.equal(Object.values(d.battle).filter(q=>q.mark==='me').length,kind==='race'?1:0,kind);
}
// A driver touching the bot changes its lane on the authority. Repeating
// the sample cannot add an impulse, skip a gate or consume a nitro charge.
{
  const d=grid();
  d.samples.me=[48.5,-.74,start+3900,15];
  const car={pid:'me',car:2,x:50,z:-.32,velocity:[15,0]};
  sprintStep(d,car,null,start+4000,()=>{},track);
  assert(d.ai.ai1[2]>1.44&&d.ai.ai1[0]<15);
  const ai=d.ai.ai1.slice();
  sprintStep(d,car,null,start+4000,()=>{},track);
  assert.deepEqual(d.ai.ai1,ai);assert.deepEqual(d.fuel,{});assert.equal(d.meters.ai1,50);
}
// A slingshot takes a full tow behind one driver and a real lateral exit.
for(const action of ['pass','leaderMoves','wiggle','cut','lift','stale','other','nitro','opposite','late','early']){
  const p={car:2,speed:15,a:0,x:40,z:0},cam={},q={car:3,pid:'b',speed:14,x:49,z:0,a:0};
  const pack=game.KubachiRacePack(null,world,p,cam);
  const step=()=>pack.step(.05,[q],40,{b:49,c:49},460,action!=='lift'||p.z===0);
  for(let i=0;i<(action==='early'?14:22);i++)step();
  assert(!p.passRush);
  p.z=-1.8;p.a=-.15;
  if(action==='leaderMoves'){p.a=0;p.z=0;q.z=1.8}
  if(action==='wiggle'){p.a=.29;p.z=0}
  if(action==='stale')q.stale=true;
  if(action==='cut')p.z=-7;
  if(action==='other')q.pid='c';
  if(action==='nitro')p.nitro=true;
  if(action==='late')q.x=78;
  if(action==='opposite')q.a=Math.PI;
  step();assert.equal(p.passRush,action==='pass',action);
  for(let i=0;i<32;i++)step();
  assert(!p.passRush);
  pack.clear();assert.equal(cam.packRush,0);
}
// Drive a real lane change with arrow steering. Charge behind the rival
// and verify an actual increase above the normal governor with no nitro.
for(const fps of [15,30,60]){
  const p={car:2,speed:18.81,a:0,x:40,z:0,duelling:true,raceSetup:RaceGarage.setup()};
  const motion=game.KubachiDriveMotion(world,p),pack=game.KubachiRacePack(null,world,p,{});
  const q={car:3,pid:'b',speed:18.81,x:51,z:0,a:0,peer:true};
  let peak=0,boost=0;
  motion.reset();
  for(let i=0;i<fps*4;i++){
    const t=i/fps,dt=1/fps;
    pack.step(dt,[q],p.x,{b:q.x},500-p.x,true);
    const steer=t<1.2?0:t<1.62?1:t<2.04?-1:0;
    motion.step(dt,1,steer,0,0,false,[q]);
    q.x+=dt*q.speed;
    if(p.passRush)boost+=dt;
    peak=Math.max(peak,p.speed);
    assert(!p.raceHit);
  }
  assert(peak>21&&boost>1.4&&boost<1.6,[fps,peak,boost]);
}
// Race chassis in two isolated game loops. Exercise an actual side hit
// driven by steering into one another and a rear-end hit on both transports.
for(const fps of [15,30,60])for(const mode of ['uneven','loss','slow'])for(const direct of [true,false]){
  for(const side of [true,false]){
    const net=network(mode,true,direct),dt=1/fps;
    for(const i of [0,1]){
      const c=net.add({x:side||!i?0:23,z:side?(i?2:-2):0,a:side?(i?-.054:.054):0,
        car:2,duelling:true,raceSetup:RaceGarage.setup()});
      c.motion=game.KubachiDriveMotion(world,c.p);
      c.motion.reset();c.hit=0;c.closest=Infinity;c.pause=0;
    }
    await net.join();
    for(let i=0;i<fps*6;i++){
      for(const [j,c] of net.clients.entries()){
        const peers=c.trip.frame(dt),p=c.p,u=peers[0];
        if(!i)c.trip.send();
        c.motion.step(dt,!side&&j?.3:1,0,0,0,false,peers);
        if(p.raceHit)c.hit=Math.max(c.hit,p.raceHit.speed);
        c.closest=Math.min(c.closest,Math.hypot(p.x-u.x,p.z-u.z));
        if(i>fps*2){
          c.pause=u.speed>2&&Math.hypot(u.x-c.x,u.z-c.z)<.001?c.pause+dt:0;
          assert(c.pause<.18);
        }
        c.x=u.x;c.z=u.z;
      }
      await net.advance(1000*dt);
    }
    for(const c of net.clients){
      const key=[fps,mode,direct,side,c.pid[0],c.hit,c.closest].join(' ');
      assert(c.closest>(side?1.58:4.1),key);
      assert(c.hit>.48,key);
      assert(c.p.x>36&&c.p.speed>4,key);
    }
  }
}
console.log('Race contacts, attack exclusions, server reaction, passing boost OK');
