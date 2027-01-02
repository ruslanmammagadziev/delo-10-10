import assert from 'node:assert/strict';
import {compileFunction} from 'node:vm';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {roadPose} from '../server/chase.mjs';
const game={};
for(const n of ['parking','fleet','special_cars'])
  compileFunction(readFileSync('js/village/'+n+'.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...game.KubachiSport.specs);
assert.equal(garage.length,12);
const noop=()=>{};
for(let car=0;car<garage.length;car++){
  const p={car,x:10,z:33,a:0,roadY:0,speed:12,paint:0,inside:0},h={own:[car],day:1,wear:{},paint:{}};
  const fleet=game.KubachiFleet(h,p,noop,noop);
  fleet.hit('wall',19,1,0,.32);
  fleet.hit('car',15,0,-1,.71);
  for(let i=0;i<9;i++)fleet.hit('car',2.5,0,1,.6);
  const damage=fleet.damage();
  assert(damage.front>.16&&damage.front<.2&&damage.left>.1&&damage.left<.15&&!damage.right);
  assert(fleet.scars().every(([,force])=>force<3));
  assert.equal(damage.fx,.32);
  assert.equal(damage.lx,.71);
  assert.equal(fleet.scars().length,6);
  const saved=game.KubachiFleet(JSON.parse(JSON.stringify(h)),p,noop,noop);
  assert.deepEqual(saved.damage(),damage);
  p.stolen=true;fleet.hit('wall',26,-1,0,.7);
  assert.equal(fleet.damage().rear,.2); // a single hit stays below the glass fracture threshold
  for(let i=0;i<4;i++)fleet.hit('wall',26,-1,0,.7);
  assert.equal(fleet.damage().rear,1);p.stolen=false;
  assert(!fleet.damage().rear);
  let removed;
  const world={ground:()=>0,walkFloor:()=>0,footPass:()=>false,atlas:{garage},unpark:c=>{removed=c}};
  const cam={},park=game.KubachiParking(world,p,h,fleet,cam,noop);
  assert(!park.exit());
  world.footPass=(_,x,z)=>z>33;
  p.lift=1;assert(!park.exit());p.lift=0;
  const out=park.exit(),c=p.park;
  assert(out.z>33&&c.x===10&&c.z===33);
  Object.assign(p,out,{car:-1});
  assert.equal(park.action()[0],'hoodOpen');
  park.toggle();
  assert(c.hood&&cam.service);
  const packet={x:p.x,z:p.z,car:-1};
  roadPose({park:c},packet);
  assert.deepEqual(packet.park.damage,damage);
  assert.equal(packet.park.hood,true);
  assert.equal(packet.park.car,car);
  for(const bad of [{car:12},{x:99999},{a:NaN}]){
    const state={x:p.x,z:p.z,car:-1};
    roadPose({park:{...c,...bad}},state);assert(!state.park);
  }
  p.z+=6;park.refresh();assert(!cam.service&&c.hood&&!park.nearby());
  p.z=out.z;park.toggle();assert(!c.hood);
  fleet.data(car).fault='belt';fleet.service(car,false);park.refresh();
  assert.deepEqual(c.damage,damage);
  fleet.service(car,true);park.refresh();
  assert(!c.scars.length&&!c.damage);
  park.forget();assert.equal(removed,c);assert(!p.park);
  fleet.data(car).scars=[['rear',17,230]];
  assert.equal(fleet.damage(car).bx,.23);assert(fleet.damage(car).rear>.75);
}
console.log('12 vehicles: impacts, save, blocked door, hood, network pose, repairs, legacy saves');