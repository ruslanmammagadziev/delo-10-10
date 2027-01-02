import fs from 'node:fs';
import z from 'node:zlib';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const w={};for(const f of ['fleet','parking','special_cars','drive_motion'])vm.compileFunction(fs.readFileSync('js/village/'+f+'.js','utf8'),['window'])(w);
const atlas=JSON.parse(z.gunzipSync(fs.readFileSync('site/highland/atlas.kz')));atlas.garage.push(...w.KubachiSport.specs);
const world={pass:()=>true,walkFloor:()=>0,footPass:()=>true,ground:()=>0,atlas:{routes:[],garage:atlas.garage}};
for(let i=0;i<12;i++){
  const p={x:0,z:0,a:0,lift:0,car:i,look:0,stolen:true,speed:0},h={day:1,own:[i],auto:i,wear:{[i]:38},paint:{}};
  const fleet=w.KubachiFleet(h,p,()=>{},()=>{}),motion=w.KubachiDriveMotion(world,p,fleet.hit),park=w.KubachiParking(world,p,h,fleet,{},()=>{});
  motion.reset();p.loanDamage=fleet.borrow(i);fleet.step(1122);assert.equal(fleet.wear(),0);
  fleet.step(1578);assert.equal(fleet.wear(),0);
  fleet.step(5400);assert.equal(fleet.wear(),0);
  fleet.step(32400);assert.equal(fleet.wear(),2);
  for(let j=0;j<274;j++){fleet.hit('wall',19,1,0,.6);assert(!fleet.broken())}
  fleet.hit('wall',19,1,0,.6);
  assert(fleet.broken());assert.equal(fleet.data(i).hits,0);assert.equal(h.wear[i],38);
  p.engineDead=fleet.broken();for(let j=0;j<60;j++)motion.step(.025,1);
  assert(Math.abs(p.x)<.001);const spot=park.exit();assert(spot);
  Object.assign(p,spot,{car:-1,stolen:false});assert(park.nearby());assert.equal(park.action()[0],'hoodOpen');
  park.toggle();assert.equal(park.action()[0],'bonnet');
  const record=p.park.loanDamage;assert.equal(record,p.loanDamage);fleet.service(i,false,record);assert(!record.fault);
  assert.equal(record.repairs,1);assert.equal(record.hits,275);assert.equal(fleet.data(i).repairs,0);
  park.toggle();Object.assign(p,p.park);park.forget();assert(p.stolen&&!fleet.broken());
  p.engineDead=fleet.broken();motion.reset();for(let j=0;j<60;j++)motion.step(.025,1);assert(p.x>.2);
  assert.equal(h.wear[i],38);assert.equal(fleet.data(i).m,0)
}
console.log('12/12 loaner models: wear, stop under load, parking, open hood, service, re-enter and accelerate; own vehicle untouched')