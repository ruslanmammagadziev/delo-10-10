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
  while(p.x<3010)fleet.step(motion.step(1/fps,1));
  const mileage=fleet.data(0).m;
  assert(Math.abs(mileage-Math.hypot(p.x,p.x*.15))<.1);
  assert.equal(h.wear[0],3);
  p.x+=500;p.speed=0;motion.reset();fleet.step(motion.step(1/fps));
  p.stolen=true;fleet.step(60);p.stolen=false;p.ride='other';fleet.step(60);p.ride='';
  assert(Math.abs(fleet.data(0).m-mileage)<.01);
  p.car=5;fleet.step(4);
  // The old engine stopped on hit 62. Repeat the same load at four frame rates.
  for(let i=0;i<309;i++){fleet.hit('wall',17,1,0);assert(!fleet.broken())}
  assert.equal(fleet.wear(),30);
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
  assert.equal(restored.data(5).hits,310);assert(restored.history(5).includes('Удар спереди'));
  p.car=11;p.engineDead=false;motion.reset();assert(motion.toggleFlight());
  for(let i=0;i<fps*2;i++)restored.step(motion.step(1/fps,1));
  assert.equal(restored.data(11).m,0);
}

// Thresholds should move together for all hit types. Compare the continuous
// load before rounding up to a whole collision (not five times a rounded count).
for(const [kind,power] of [['wall',30],['car',11],['landing',16],['car',4.5],['car',9.2]]){
  const p={car:0},h={own:[0],day:1};
  const fleet=game.KubachiFleet(h,p,()=>{},()=>{});
  const oldLoad=.4/9*Math.max(2,power-1)*(kind==='landing'?1.15:1);
  const hits=Math.ceil(5*44/oldLoad-1e-9);
  for(let i=1;i<=hits;i++){
    fleet.hit(kind,power,1,0,.4);
    assert.equal(fleet.broken(),i===hits,kind+' at '+power+' after '+i);
  }
  fleet.service(0,false);
  assert(!fleet.broken());assert.equal(fleet.data(0).stress,0);
  assert.equal(fleet.data(0).impactCarry,0);
}
// A pre-update save with 2/5 wear carried forward should reach 1% after
// 23 small hits, even if the player leaves between them.
{
  const p={car:1};
  let h={own:[1],wear:{1:99},day:1};
  let fleet=game.KubachiFleet(h,p,()=>{},()=>{});
  Object.assign(fleet.data(1),{impactCarry:2,stress:17,m:52});
  for(let j=0;j<600;j++)fleet.hit('car',4.49,0,1,.4);
  assert.equal(fleet.data(1).impactCarry,2);assert.equal(fleet.data(1).stress,17);
  assert.equal(fleet.damage(),undefined);
  for(let j=0;j<23;j++){
    assert(!fleet.broken());assert.equal(fleet.wear(),99);
    fleet.hit('car',4.5,0,1,.4);
    h=JSON.parse(JSON.stringify(h));
    fleet=game.KubachiFleet(h,p,()=>{},()=>{});
  }
  assert(fleet.broken());assert.equal(fleet.wear(),100);
  assert(Math.abs(fleet.data(1).stress-(17+23*1.4/45))<1e-6);
}
// Free cosmetic work at 0% should not erase mechanical load or mileage.
{
  const h={own:[0],day:1},p={car:0};
  const fleet=game.KubachiFleet(h,p,()=>{},()=>{});
  fleet.step(20249);fleet.hit('car',9.2,0,1,.4);
  const rec=fleet.data(0),{stress,impactCarry}=rec;
  assert(fleet.damage().right>0&&stress>0&&impactCarry>0);
  fleet.touchUp(0);
  assert(!fleet.damage()&&!fleet.scars().length);
  assert.equal(rec.stress,stress);assert.equal(rec.impactCarry,impactCarry);
  fleet.step(1);assert.equal(fleet.wear(),1);
  fleet.hit('wall',20,1,0,.4);fleet.touchUp(0);assert(fleet.damage().front);
}
// Distance still counts metre for metre through the repair cycle.
{
  const h={own:[4],day:1},p={car:4};
  const fleet=game.KubachiFleet(h,p,()=>{},()=>{});
  for(let cycle=1;cycle<=2;cycle++){
    fleet.step(2024999);assert.equal(fleet.wear(),99);assert(!fleet.broken());
    fleet.step(1);assert(fleet.broken());assert.equal(fleet.data(4).m,2025000*cycle);
    fleet.service(4,true);assert(!fleet.broken());assert.equal(fleet.wear(),0);
  }
}
console.log('Fleet OK · slopes, mileage, impact loads, legacy saves, engine lockout, repairs and aircraft at 15–120 fps');
