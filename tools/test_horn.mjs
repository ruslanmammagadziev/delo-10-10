import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
const w={};
for(const id of ['pedestrian_impact','drive_motion'])vm.compileFunction(fs.readFileSync('js/village/'+id+'.js','utf8'),['window'])(w);
const garage=JSON.parse(gunzipSync(fs.readFileSync('site/highland/atlas.kz'))).garage;
const world={atlas:{routes:[],garage},pass:()=>true,ready:()=>true,ground:()=>0,walkFloor:()=>0};
for(const fps of [15,30,60,120]){
  for(const scenario of ['clear','wall','person','police','opposite','behind']){
    world.pass=(c,x,z)=>scenario!=='wall'||z<.4;
    const p={car:5,x:0,z:0,speed:0,a:0},m=w.KubachiDriveMotion(world,p);
    m.reset();
    const c=m.spawn(42,scenario==='behind'?-15:12,0,scenario==='opposite'?Math.PI:0,2,4);
    c.lane={speed:4,id:42,points:[[-60,0],[95,0]]};c.waypoint=1;
    if(scenario==='police')c.police='patrol';
    assert.equal(m.honk(p,scenario==='person'?[{car:-1,x:15,z:2.1}]:[]),+['clear','wall','person'].includes(scenario));
    if(c.police||scenario==='opposite')continue;
    for(let k=0;k<fps*3;k++){
      m.step(1/fps);
      if(scenario==='person'&&c.x<17.5)assert(Math.abs(c.z)<.1);
    }
    if(scenario==='clear'){
      assert(c.z>2.05,'offset '+c.z);assert(c.speed<2.2);assert(c.yieldRight);
      for(let k=0;k<fps*6;k++)m.step(1/fps);
      assert(Math.abs(c.z)<.24);assert(!c.yieldRight);
    }else if(scenario!=='person')assert(Math.abs(c.z)<.1,scenario+' offset '+c.z);
  }
  for(const safe of [true,false]){
    world.pass=(c,x,z)=>safe||z<.5;
    const p={car:4,x:0,z:0,a:0,speed:0},actors=w.KubachiPedestrians(world);
    const walk={pid:'test',car:-1,x:7,z:.1,a:0,speed:1},u=actors.resident(walk,[p],1/fps);
    actors.notice(u,p);
    for(let k=0;k<fps*2;k++)actors.resident(walk,[p],1/fps);
    assert(safe?u.z>1.8:u.z<.5);assert(Math.cos(u.a)<-.8);
    for(let k=0;k<fps*4;k++)actors.resident(walk,[p],1/fps);
    assert(!u.heard&&u.z===walk.z);
  }
}
console.log('Horn OK · yields, obstacles, emergency, opposing, pedestrian reaction and return at 15–120 fps');