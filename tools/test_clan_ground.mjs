// From game root: node tools/test_clan_ground.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';

// The gate fixture extracts the production streamed triangle index, car
// clearance and foot collision checks without initializing WebGL.
const fixture=read('tools/test_gate_drive.mjs','utf8');
const pre=fixture.slice(fixture.indexOf('const hooks='),fixture.indexOf('for(const i of [5,6])'));
const {world,mats,meshes}=vm.compileFunction(pre+';return {world:mWorld,mats,meshes}', ['vm','read','T','gunzipSync'])(vm,read,T,gunzipSync);
const tile=new T.Group();
tile.position.set(-1150,0,50);
for(const [id,geo] of meshes('d3_7'))tile.add(new T.Mesh(geo,mats[id]));
world.tiles.set('3_7',{g:tile,grid:world.index(tile,true,true)});
world.scene=new T.Scene();world.orderCar=()=>true;
globalThis.window=globalThis;
await import('../js/village/clan_ground.js');
const p={car:-1,speed:0},ground=KubachiClanGround({T,world,p});
const [x0,z0,bearing]=ground.spawn,angle=bearing-1.5*Math.PI;
const xy=(u,v)=>[x0+Math.cos(angle)*u-Math.sin(angle)*(v-5),z0+Math.cos(angle)*(v-5)+Math.sin(angle)*u];
Object.assign(p,{x:x0,z:z0,a:bearing});
assert(!ground.near());assert(!ground.photo());assert(!ground.tick().length);
assert(KubachiClanGround.clear(x0,z0));
assert(!KubachiClanGround.clear(...xy(0,16)));
assert(!KubachiClanGround.clear(...xy(14,3)));
const base={name:'Мастерская',badge:3,owned:[]};
ground.update(base);assert(ground.near());
assert.equal(ground.tick().length,0);
const first=world.scene.children[0];
assert(first);ground.update({...base,points:112});ground.tick();
assert.equal(world.scene.children[0],first,'Points should not rebuild GPU assets');
const free=(u,v,car=-1,a=angle+Math.PI/2)=>{
  const [x,z]=xy(u,v),y=world.ground(x,z);
  assert(Number.isFinite(y));
  if(!world.pass({car,a,x,z},x,z,y))return false;
  const dim=world.atlas.garage[car];
  return !ground.barrier(x,z,a,dim?dim[1]/2000:.22,dim?dim[2]/2000:.22,y+.11,y+(dim?dim[3]/1000:1.75));
};
for(const x of [-6.645,-2.215,2.215,6.645]){
  for(let z=-6.55;z<0;z+=.15)assert(free(x,z,4),'Each empty bay has space for a Camry');
}
for(const [x,z] of [[0,-3.42],[0,-10],[-4.65,8.91],[7,8.91],[10.24,2.5]])assert(!free(x,z));
const stand=(u,v,extra={})=>{
  const [x,z]=xy(u,v);Object.assign(p,{x,z,car:-1,ride:'',inside:0,...extra});
  return ground.action()?.[0]||null;
};
assert(!stand(-7.48,4.35));assert(!stand(7.3,2));assert(!stand(-2.215,-3.44));
// Every possible purchase order retains the starter until all bays fill.
for(let mask=0;mask<16;mask++){
  const ids=[3,4,7,10].filter((_,i)=>mask&(1<<i));
  ground.update({...base,owned:['starter',...ids.map(i=>'car'+i)]});
  const displayed=ground.tick();
  assert.equal(displayed.length,Math.min(4,ids.length+1));
  assert.equal(displayed.filter(c=>c.car===0).length,Number(mask!==15));
  assert(ids.every(k=>displayed.some(c=>c.car===k)));
  assert.equal(new Set(displayed.map(x=>x.pid)).size,displayed.length);
  if(!mask){
    assert.equal(stand(-2.215,-3.57),'cl:garage');
    assert(!stand(-2.215,-2.68)); // not next to the actual bumper
    assert(!stand(2.215,-3.57)); // empty bay
    assert(!stand(-2.215,-3.57,{car:0}));
    assert(!stand(-2.215,-3.57,{ride:'friend'}));
    assert(!free(-2.215,-6.55));
    assert(free(0,6.91,7),'The first parked car must leave the exit clear');
  }
}
const owned=['starter','awning','lights','tea','shop','car3','car4','car7','car10'];
ground.update({...base,owned});const cars=ground.tick();
assert.deepEqual(cars.map(car=>car.car),[3,4,7,10]);
assert(cars.every(o=>o.parked&&o.pid));
assert(world.scene.children[0].children.length<=10);
assert.equal(stand(7.24,1.04),'cl:work');assert(free(7.24,1.04));
assert.equal(stand(-7.51,4.29),'cl:tea');assert(free(-7.51,4.29));
assert(!stand(-7.51,4.29,{inside:1}));assert(!stand(0,5));
assert.deepEqual(ground.arrive(false,0,[]),ground.spawn);
assert.deepEqual(ground.arrive(true,0,[]),ground.parking);
const actor=([x,z,a],car)=>({x,z,a,car});
const convoy=[],guests=[];
const far=[{x:-14,z:62,car:3}];
for(let i=0;i<4;i++){
  const [x,z,a]=ground.arrive(true,i,far),y=world.ground(x,z);
  const car=[4,7,0,10][i];
  assert(world.pass({car,x,z,a},x,z,y));
  assert(!ground.barrier(x,z,a,2.65,1.13,y+.2,y+2.1));
  for(let d=-9;d<4.8;d+=.15){
    const h=d<0?2.23:.19;
    assert(!ground.barrier(x+d*Math.cos(a),z+d*Math.sin(a),a,.27,.32,y+h,y+h+1.32),'Seat '+i+' blocked');
  }
  for(const u of convoy)assert(Math.hypot(x-u.x,z-u.z)>3.43);
  const here=ground.arrive(true,i,[...far,...convoy]);
  assert.deepEqual(here,[x,z,a]);
  convoy.push(actor(here,car));
  const foot=ground.arrive(false,i,far);
  assert(!ground.barrier(...foot,.23,.23,y+.1,y+1.71));
  for(const u of guests)assert(Math.hypot(foot[0]-u.x,foot[1]-u.z)>1.32);
  guests.push(actor(foot,-1));
}
assert.equal(ground.arrive(true,3,convoy),null,'Only issue on a clear internal slot');
assert.notDeepEqual(ground.arrive(true,0,[convoy[0]]),ground.arrive(true,0,far));
assert.notDeepEqual(ground.arrive(false,0,[guests[0]]),ground.arrive(false,0,far));
assert.notDeepEqual(ground.arrive(true,0,[{...far[0],park:convoy[0]}]),ground.arrive(true,0,far));
const centred=actor(ground.parking,7);
assert(ground.arrive(true,1,[centred]),'Room to the side if the solo spot is occupied');
for(let i=0;i<4;i++)assert(ground.arrive(false,i,convoy));
const lightPasses=world.scene.children[0].children.filter(x=>x.material.blending===T.AdditiveBlending);
assert.equal(lightPasses.length,2);
for(const h of [13,22]){
  p.hour=h;ground.tick();
  for(const item of lightPasses)assert.equal(item.material.opacity>0,h===22);
}
for(const car of [0,3,7,10]){
  const [x,z,a]=ground.parking,y=world.ground(x,z);
  assert(world.pass({car,x,z,a},x,z,y));
  for(let m=-9;m<7;m+=.13){
    const height=y+(m<0?2.36:.2);
    assert(!ground.barrier(x+Math.cos(a)*m,z+Math.sin(a)*m,a,.19,.33,height,height+1.6),'Chase camera or exit blocked');
  }
  const launch=(demo,level)=>{
    const driver={x,z,a,car,speed:0,marketDemo:demo,duelling:true};
    const motion=globalThis.KubachiDriveMotion(world,driver,()=>assert.fail('Impact on departure'));
    for(let n=0;n<60;n++){
      motion.step(1/30,1,0,level);
      if(n===8||n===59){
        const eyeX=driver.x-Math.cos(a)*7,eyeZ=driver.z-Math.sin(a)*7;
        const floor=world.ground(eyeX,eyeZ);
        assert(!ground.barrier(eyeX,eyeZ,a,.33,.33,floor+2.25,floor+4.4),'New vehicle chase camera blocked');
      }
    }
    return driver.speed;
  };
  const stock=launch(true,0);
  assert(stock>0);
  assert.equal(launch(true,3),stock,'Demo inherited personal tuning');
  assert(launch(false,3)>stock,'Personal car should keep its own tuning');
}
for(const [x,z] of [[-6.64,-6.55],[2.22,-6.55],[9,1.23],[-7.48,2.53],[-5.43,-1.06]])assert(!free(x,z));
for(let z=-.35;z<18;z+=.12){
  for(const car of [-1,3,4,7,10]){
    assert(free(0,z,car),'Blocked drive '+[z,car]);
    assert(free(0,z,car,bearing),'Blocked return '+[z,car]);
  }
}
for(let x=-15;x<=15;x+=.13)assert(free(x,15.3,7,angle),'Road blocked at '+x);
assert(ground.photo());assert(p.errandView?.eye.distanceTo(p.errandView.aim)>12);
p.speed=2;ground.tick();assert(!p.errandView);
p.speed=0;p.x=0;assert(!ground.tick().length);assert(!ground.near());
ground.update(null);assert.equal(world.scene.children.length,0);
ground.dispose();ground.dispose();assert(!ground.tick().length);
console.log('Club garage: d3_7 foot and car clearance, four bays, through road, purchased props, portrait photo, cleanup OK');
