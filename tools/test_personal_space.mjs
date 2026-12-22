import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
const hooks={};
for(const name of ['footing','pedestrian_impact'])
  compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window'])(hooks);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function trial({speed,fps,side=0,wall=20,deck=0,solid=false,inside=0,incoming=0,jump=false}){
  let pulse=0,min=10,grace=0,peak=0,depart=0,contact=0;
  const world={
    ground:()=>0,pass:(_,x)=>x<wall,walkFloor:()=>0,walkCeiling:()=>Infinity,footPass:(_,x)=>x<wall
  };
  const p={x:-1.38,z:side,ix:-1.38,iz:side,a:0,inside,car:-1,speed};
  const space=hooks.KubachiPersonalSpace(world,p,()=>pulse++);
  const walk=hooks.KubachiWalk(world,p,space),street=hooks.KubachiPedestrians(world);
  const initial={pid:'v1',x:0,z:0,ix:0,iz:0,inside,a:Math.PI,car:-1,supportY:deck,speed:0};
  const pos=u=>inside?{x:u.ix,z:u.iz}:u;
  const dt=1/fps;
  let npc;
  for(let i=0;i<fps*3;i++){
    if(i===1&&jump)walk.jump();
    const t=i*dt;
    npc=solid?initial:street.resident({...initial,x:Math.max(-1.7,-incoming*t)},[],dt);
    space.prepare([npc],dt);p.speed=speed;
    walk.step(dt,speed,0);
    const gap=distance(pos(p),pos(npc));
    min=Math.min(min,gap);
    peak=Math.max(peak,Math.hypot(npc.x,npc.z));depart=pos(p).x;
    if(p.bump)grace=Math.max(grace,p.bump.force);
    if(npc.bump)contact++;
    assert(npc.x<wall&&p.x<wall,'crossed wall');
    if(!deck&&gap<.28)assert.fail('penetration '+JSON.stringify({speed,fps,gap,i,side,npc,p:p.x}));
  }
  return {min,peak,grace,depart,contact,pulse};
}
for(const fps of [13,30,60,120]){
  const walk=trial({speed:2.05,fps}),sprint=trial({speed:12.2,fps});
  assert(walk.contact&&sprint.contact);
  assert(sprint.peak>walk.peak&&sprint.grace>walk.grace);
  assert(sprint.pulse===1&&walk.pulse===0,'one firm impact');
  assert(sprint.depart>1&&walk.depart>1,'can continue after brush '+JSON.stringify([walk,sprint]));
  for(const opts of [{inside:2},{},{jump:true}]){
    const firm=trial({speed:12.2,fps,solid:true,...opts});
    assert(firm.depart<-.302&&firm.pulse===1);
  }
  const roof=trial({speed:12.2,fps,deck:3});
  assert(!roof.contact&&!roof.grace&&roof.depart>1);
  const miss=trial({speed:12.2,fps,side:.555});
  assert(!miss.contact&&!miss.grace&&miss.depart>1);
  const graze=trial({speed:6.1,fps,side:.36});
  assert(graze.contact&&graze.depart>1);
  const stopped=trial({speed:0,fps,incoming:.69});
  assert(stopped.contact&&stopped.pulse===0);
  trial({speed:12.2,fps,wall:.25});
}
console.log('Personal space OK: walking, running, sprint, glances, room, incoming, roofs and walls at 13–120 FPS');
