import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
const game={};
for(const name of ['drive_motion','fleet','special_cars'])
  compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...game.KubachiSport.specs);
for(const fps of [15,30,60,120]){
  const world={ground:x=>x*.15,ready:()=>true,orderCar:()=>true,pass:()=>true,atlas:{routes:[],garage}};
  const p={car:0,x:0,z:0,a:0,speed:0},h={day:2,own:[0,5,11],wear:{0:3}};
  const fleet=game.KubachiFleet(h,p,()=>{},()=>{});
  const motion=game.KubachiDriveMotion(world,p,fleet.hit);
  motion.reset();
  while(p.x<1010)fleet.step(motion.step(1/fps,1));
  const mileage=fleet.data(0).m;
  assert(Math.abs(mileage-Math.hypot(p.x,p.x*.15))<.1);
  assert.equal(h.wear[0],5);
  p.x+=500;p.speed=0;motion.reset();fleet.step(motion.step(1/fps));
  p.stolen=true;fleet.step(60);p.stolen=false;p.ride='other';fleet.step(60);p.ride='';
  assert(Math.abs(fleet.data(0).m-mileage)<.01);
  p.car=5;fleet.step(4);
  for(let i=0;i<6;i++){fleet.hit('wall',17,1,0);assert(!fleet.broken())}
  assert.equal(fleet.wear(),26);
  fleet.hit('wall',17,1,0);
  assert(fleet.broken());
  const copy=JSON.parse(JSON.stringify(h)),restored=game.KubachiFleet(copy,p,()=>{},()=>{});
  assert.equal(restored.data(5).seed,fleet.data(5).seed);
  assert(restored.broken());p.engineDead=true;
  const start=p.x;
  for(let i=0;i<fps*2;i++)motion.step(1/fps,1);
  assert(Math.abs(p.x-start)<.01);
  restored.service(5,false);assert(!restored.broken());assert.equal(restored.scars().length,6);
  restored.service(5,true);assert.equal(restored.scars().length,0);assert.equal(restored.data(5).m,4);
  assert.equal(restored.data(5).hits,7);assert(restored.history(5).includes('Удар спереди'));
  p.car=11;p.engineDead=false;motion.reset();assert(motion.toggleFlight());
  for(let i=0;i<fps*2;i++)restored.step(motion.step(1/fps,1));
  assert.equal(restored.data(11).m,0);
}
console.log('Fleet OK · slopes, mileage, wear, recovery, engine lockout, repairs and aircraft at 15–120 fps');
