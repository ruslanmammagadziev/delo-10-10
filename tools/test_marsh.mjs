// Pond boundary, pedestrian buoyancy and the complete retrieval lifecycle.
import assert from 'node:assert/strict';
import {compileFunction} from 'node:vm';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const hooks={};
for(const id of ['marsh','parking'])compileFunction(readFileSync('js/village/'+id+'.js','utf8'),['window'])(hooks);
const marsh=hooks.KubachiMarsh,water=marsh.water;
const atlas=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
assert(!marsh.wet(814,-306));
assert(marsh.wet(784,-306));
assert.equal(marsh.level(784,-306,water-4),water-1.23);
assert.equal(marsh.level(754,-306,water-4),water-4);
assert.equal(marsh.level(785,-306,water-.4),water-.4);

for(const fps of [15,30,60])for(const stolen of [false,true])for(const [car] of atlas.garage.entries()){
  const orders=[],messages=[];
  const ground=(x,z)=>water+(marsh.wet(x,z)?-2.48:1.36);
  const world={atlas,orderCar:i=>orders.push(i),ground,walkFloor:()=>null};
  const p={x:789,z:-308,a:Math.PI,car,stolen,roadY:water-.68,paint:2,kit:2};
  const scars=[.11,.22],fleet={broken:()=>false,damage:()=>.27,scars:()=>scars};
  const park=hooks.KubachiParking(world,p,{auto:car},fleet,{},()=>{});
  const job=marsh.rescue(p,world,msg=>messages.push(msg));
  const exit=park.exit(true);
  assert(exit&&exit.y===water-1.23);
  const c=p.park;
  Object.assign(p,{car:-1,x:exit.x,z:exit.z,footY:exit.y});
  job.begin(c);
  assert.deepEqual(orders,[7,3]);
  assert(!park.nearby());
  let sunk=false,pulled=false;
  for(let i=0;i<25*fps;i++){
    const crew=job.step(1/fps);
    assert([c.x,c.z,c.roadY,c.roadRoll,c.roadPitch,c.a].every(Number.isFinite));
    if(c.roadY<water-2)sunk=true;
    if(c.tow&&crew.filter(person=>person.pull).length===8&&crew.length===10)pulled=true;
  }
  assert(sunk&&pulled);
  assert(!c.salvage&&!c.tow&&!marsh.wet(c.x,c.z));
  assert.equal(c.roadY,ground(c.x,c.z));
  assert.equal(c.car,car);assert.equal(c.stolen,stolen);assert.equal(c.scars,scars);
  assert.equal(c.damage,.27);assert.equal(c.paint,2);assert.equal(c.kit,2);
  assert.equal(messages.length,4);
  Object.assign(p,{x:c.x+1.2,z:c.z,footY:c.roadY});
  assert(park.nearby());
  assert.deepEqual(job.step(10),[]);
  job.begin(c);
  park.forget();
  assert.deepEqual(job.step(.1),[]);
  assert(!c.salvage&&!c.tow);
}
console.log('Marsh OK · owned and borrowed cars, rescue and cancellation at 15/30/60 Hz');