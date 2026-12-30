// Run with node tools/test_cordon.mjs. Drive a repeatable line through the atlas,
// separating patrol decisions from collisions and human steering variability.
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {roadPose} from '../server/chase.mjs';

const api={};
for(const id of ['drive_motion','patrol_draw','pursuit']){
  compileFunction(readFileSync('js/village/'+id+'.js','utf8'),['window'])(api);
}
const {roads,garage,routes}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const {hypot,atan2}=Math;
function trial(stars,blind=false){
  let elapsed=0,empty=0,longest=0,wait=0,prev,doors=0,officers=0,spikes=0,gates=0;
  const path=blind?[[0,0],[6000,0]]:[...routes[32],...routes[378],...routes[77]];
  const world={atlas:{garage,routes:[],roads:blind?[[-500,0,6500,0]]:roads},
    ready:()=>true,ground:()=>0,orderCar:()=>true,pass:c=>!blind||elapsed<1||c.car>=0};
  const p={x:path[0][0],z:path[0][1],car:0,speed:0,a:0};
  const motion=api.KubachiDriveMotion(world,p);
  motion.reset();
  const law=api.KubachiPursuit(world,p,motion,()=>{},()=>assert.fail('Unexpected arrest'));
  const dt=1/30;
  for(let i=0;i<60;i++){law.step(dt);motion.step(dt)}
  law.raise('test',stars);
  let s=0,i=1;
  while(law.rank()&&elapsed<180){
    const speed=blind?24:10;
    s+=speed*dt;
    for(;;){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,l=hypot(dx,dz);
      if(s>=l){s-=l;i++;continue}
      Object.assign(p,{x:x+dx*s/l,z:z+dz*s/l,a:atan2(dz,dx),speed});break;
    }
    law.step(dt);motion.step(dt);elapsed+=dt;
    const q=law.snapshot();if(!q)break;
    empty=q.units.some(u=>u[0])?0:empty+dt;
    if(q.gate&&!prev?.gate){
      gates++;assert(q.gate[0]>45,'post spawned inside braking range');
      assert.equal(Math.abs(q.gate[2]),1);
      longest=Math.max(longest,wait);wait=0;
    }
    wait+=dt;
    if(q.door&&!prev?.door)doors++;
    if(q.officer?.[4]===1&&prev?.officer?.[4]!==1)officers++;
    if(q.trap&&!prev?.trap)spikes++;
    if(q.gate||q.officer||q.trap){
      const remote={car:0,x:p.x,z:p.z};
      roadPose({patrol:q},remote);
      assert.deepEqual(remote.patrol?.gate,q.gate);
      assert.equal(!!remote.patrol.officer,!!q.officer);
      if(q.trap)assert.equal(remote.patrol.trap[4],q.trap[4]);
    }
    assert(empty<2,'empty patrol sector at '+elapsed);
    prev=q;
  }
  if(blind){
    assert.equal(law.rank(),0);
    assert(Math.abs(elapsed-(stars===4?120:145))<.08);
  }else{
    assert.equal(law.rank(),stars);
    assert(gates>=10&&doors>=6&&officers>=6&&spikes>=4&&Math.max(longest,wait)<22);
  }
  console.log({stars,blind,seconds:Math.round(elapsed),gates,doors,officers,spikes});
  return gates;
}
assert(trial(4)<trial(5));
trial(4,true);trial(5,true);