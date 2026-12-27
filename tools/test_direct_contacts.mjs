// Two independent clients. Only transport, clock and the empty street are stand-ins.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import {links,network} from './peer_motion_fixture.mjs';

const game={};
for(const name of ['drive_motion','footing','pedestrian_impact'])
  vm.compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const world={ground:()=>0,walkFloor:()=>0,walkCeiling:()=>Infinity,footPass:()=>true,
  pass:()=>true,ready:()=>true,atlas:{routes:[],garage}};
const {cos,min,hypot,PI}=Math;
const vehicles=['front','near','tail','blocked','graze','rolling','launch'];
async function check(mode,fps,type){
  const net=network(mode,false,true),dt=1/fps;
  const both=vehicles.includes(type),drive=both||type==='ped';
  const start=({tail:8,near:9,rolling:40,ped:11})[type]??(drive?16:6);
  const a=net.add({car:drive?2:-1,x:-start,footY:0});
  const b=net.add({car:both?2:-1,x:start,a:type==='tail'||type==='blocked'?0:PI,z:type==='graze'?2.6:0,footY:0});
  for(const u of net.clients){
    u.motion=game.KubachiDriveMotion(world,u.p,()=>u.hit=true);
    u.peds=game.KubachiPedestrians(world);
    u.space=game.KubachiPersonalSpace(world,u.p);
    u.walk=game.KubachiWalk(world,u.p,u.space);
    if(u.p.car>=0)u.motion.reset();
  }
  await net.join();
  let gap=Infinity,visible=Infinity,down=false;
  const left=type==='launch'?0:drive?16:8.6;
  const right=type==='tail'?3:type==='blocked'||type==='launch'?0:both?16:type==='both'?8.6:0;
  const seconds=['rolling','launch'].includes(type)?7:5;
  for(let i=0;i<fps*seconds;i++){
    const t=i/fps;
    for(const u of net.clients){
      const p=u.p,peers=u.trip.frame(dt),[friend]=peers;
      if(!i){p.speed=u===a?left:right;u.trip.send()}
      if(p.car>=0){
        const gas=type==='launch'&&t<3.4?1:type==='tail'&&u===b?.32:type==='rolling'&&t<1.9?.52:0;
        u.motion.step(dt,gas,0,0,0,false,peers);
      }else{
        const ox=p.x,oz=p.z;
        p.speed=p.hit||t>2.8||u===b&&type!=='both'?0:8.6;
        u.space.prepare(peers,dt);
        u.walk.step(dt,cos(p.a)*p.speed,0);
        u.peds.player(p,peers.filter(q=>q.car>=0&&!q.stale),dt,ox,oz);
        if(p.bump||friend.bump)u.hit=true;
        if(p.hit?.fall)down=true;
      }
      visible=min(visible,hypot(friend.x-p.x,friend.z-p.z));
    }
    gap=min(gap,hypot(b.p.x-a.p.x,b.p.z-a.p.z));
    await net.advance(1000/fps);
  }
  const pass=type==='ped'?down:type==='graze'?!a.hit&&!b.hit:
    a.hit&&b.hit&&gap>(drive?1.8:.25)&&visible>(drive?3.6:.45);
  const detail={type,mode,fps,gap,visible,left:!!a.hit,right:!!b.hit,down};
  assert(pass,JSON.stringify(detail));
}
let tested=0;
for(const mode of ['wifi',...Object.keys(links)])for(const fps of [15,30,60]){
  for(const type of [...vehicles,'ped','both','one']){
    await check(mode,fps,type);tested++;
  }
}
console.log(tested+' direct-contact checks passed: 10 encounters × 5 network traces × 3 frame rates.');
