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
const {cos,sin,min,hypot,PI}=Math;
const vehicles=['front','near','tail','blocked','graze','rolling','launch'];
// Centre distance alone cannot distinguish a corner touch from a side
// penetrating the other car. Test the four separating axes of both bodies.
function clearance(p,q){
  const extent=(c,a)=>Math.abs(cos(a-c.a))*garage[c.car][1]/2000+
    Math.abs(sin(a-c.a))*garage[c.car][2]/2000;
  return Math.max(...[p.a,p.a+PI/2,q.a,q.a+PI/2].map(a=>
    Math.abs((p.x-q.x)*cos(a)+(p.z-q.z)*sin(a))-extent(p,a)-extent(q,a)));
}
async function check(mode,fps,type,direct,angle=PI,range,carSpeed=16){
  const net=network(mode,false,direct),dt=1/fps;
  const both=vehicles.includes(type),drive=both||type==='ped';
  const start=range??({tail:8,near:9,rolling:40,ped:11})[type]??(drive?16:6);
  const a=net.add({car:drive?2:-1,x:-start,footY:0});
  const b=net.add({car:both?2:-1,x:-start*cos(angle),a:type==='tail'||type==='blocked'?0:angle,z:type==='graze'?2.6:-start*sin(angle),footY:0});
  for(const u of net.clients){
    u.motion=game.KubachiDriveMotion(world,u.p,()=>u.hit=true);
    u.peds=game.KubachiPedestrians(world);
    u.space=game.KubachiPersonalSpace(world,u.p);
    u.walk=game.KubachiWalk(world,u.p,u.space);
    if(u.p.car>=0)u.motion.reset();
  }
  await net.join();
  const angled=both&&angle!==PI;
  let body=Infinity,screen=Infinity,signed=Infinity,gap=Infinity,visible=Infinity,down=false;
  const left=type==='launch'?0:drive?carSpeed:8.6;
  const right=type==='tail'?3:type==='blocked'||type==='launch'?0:both?carSpeed:type==='both'?8.6:0;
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
        u.walk.step(dt,cos(p.a)*p.speed,sin(p.a)*p.speed);
        u.peds.player(p,peers.filter(q=>q.car>=0&&!q.stale),dt,ox,oz);
        if(p.bump||friend.bump)u.hit=true;
        if(p.hit?.fall)down=true;
      }
      if(angled)screen=min(screen,clearance(p,friend));
      visible=min(visible,hypot(friend.x-p.x,friend.z-p.z));
    }
    if(angle===PI&&Math.abs(b.p.z-a.p.z)<(both?1.6:.45))signed=min(signed,b.p.x-a.p.x);
    if(angled)body=min(body,clearance(a.p,b.p));
    gap=min(gap,hypot(b.p.x-a.p.x,b.p.z-a.p.z));
    await net.advance(1000/fps);
  }
  const pass=angled?a.hit&&b.hit&&body>-.25&&screen>-.12:type==='ped'?down:type==='graze'?!a.hit&&!b.hit:
    a.hit&&b.hit&&gap>(drive?1.8:.25)&&visible>(drive?3.6:.45);
  const detail={direct,type,mode,fps,angle,signed,screen,body,gap,visible,left:!!a.hit,right:!!b.hit,down};
  assert(pass,JSON.stringify(detail));
  if(angle===PI&&['both','one','front','near'].includes(type))assert(signed>0,JSON.stringify(detail));
}
const modes=['wifi',...Object.keys(links)];
for(const direct of [false,true]){
  let tested=0;
  for(const mode of modes)for(const fps of [15,30,60]){
    for(const type of [...vehicles,'ped','both','one']){
      await check(mode,fps,type,direct);tested++;
    }
  }
  console.log(tested+(direct?' direct':' server')+' contact checks passed: 10 encounters × 5 network traces × 3 frame rates.');
}
// Crossing at the same junction after a short and a long approach. Test
// both realities and both screens, including the frame rate seen on low power.
for(const mode of modes){
  await check(mode,24,'both',false);
  for(const fps of [15,30,60])for(const angle of [PI/2,PI*.83]){
    for(const start of [6,21])await check(mode,fps,'both',false,angle,start);
  }
}
console.log('65 server crossings and 24 fps regressions passed.');

// One friend has Wi-Fi and the other a slow mobile uplink. Swap roles.
for(const mode of [['wifi','slow'],['slow','wifi']])for(const fps of [15,30,60]){
  await check(mode,fps,'both',false);
  await check(mode,fps,'both',false,PI*.83,21);
  await check(mode,fps,'near',false);
}
for(const mode of modes)for(const fps of [15,30,60]){
  await check(mode,fps,'front',false,PI/2,15);
  await check(mode,fps,'front',false,PI/2,19,22);
  await check(mode,fps,'front',false,PI*.9,10);
}
console.log('18 asymmetric encounters and 45 vehicle crossings passed.');
