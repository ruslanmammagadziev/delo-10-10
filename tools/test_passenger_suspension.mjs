// Run from game/ with node tools/test_passenger_suspension.mjs.
// Use the real terrain support, packet clocks and both kinds of wheel rig.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
import fflate from '../js/vendor/fflate.min.js';
import {network} from './peer_motion_fixture.mjs';

const canvas=new Proxy({measureText:()=>({width:1})},{get:(o,k)=>o[k]??(()=>canvas)});
Object.assign(globalThis,{window:globalThis,document:{createElement:()=>canvas},THREE:T,fflate,
  KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null});
for(const name of ['circle_scene','market_row','landscape','panel_damage','crash','hood','bumpers','coachwork','special_cars','drive_motion','ride_view']){
  const code=read('js/village/'+name+'.js','utf8').replace('return {woven,',
    'return {screeAt(m){if(!scree)scree=stonePool();outcrop(m)},woven,');
  compileFunction(code,[],{filename:name})();
}
const packed=name=>gunzipSync(read('site/highland/'+name+'.kz'));
const atlas=JSON.parse(packed('atlas')),garage=atlas.garage;
garage.push(...KubachiSport.specs);
let bank=null;
const X=53,Z=72,slope=.131,ground=(x,z)=>bank?bank(x,z):slope*(x-X);
const scene=new T.Scene(),cars=new Map();
const scenery=KubachiLandscape(T,scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),{load(){}});
const rock=new T.Matrix4().makeRotationZ(Math.atan(slope));
rock.scale(new T.Vector3(3.3,3.3,3.3)).setPosition(X,0,Z);
scenery.screeAt(rock);
const tyre=(x,z)=>ground(x,z)+scenery.tyreRise(x,z,ground,true);
const world={atlas:{garage,routes:[]},ground,scenery,pass:()=>true,ready:()=>true};
const coach=KubachiCoachwork(T,atlas,cars,{ground:tyre,scene});
const {abs,max,min}=Math;
const results=[];
function rig(car){
  if(car<10){
    const b=packed('auto'+car);
    const data=KubachiCircleScene.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
    cars.set(car,KubachiCircleScene.parse(T,data).geometries);
  }
  const model=car<10?coach(car,0):KubachiSport(T,car,0,null,coach.fitDriver,scene,tyre);
  scene.add(model.root);
  const [L,,,B,F,R,O,D]=garage[car].slice(1,9).map(v=>v*.001);
  const front=L/2-O,rear=front-B;
  const hubs=model.root.children.filter(q=>q.isGroup&&
    (abs(q.position.x-front)<1e-6&&abs(abs(q.position.z)-F/2)<1e-6||
     abs(q.position.x-rear)<1e-6&&abs(abs(q.position.z)-R/2)<1e-6));
  assert.equal(hubs.length,4,'Find all four hubs '+car);
  return {
    draw(u,dt,t){
      const {y,pitch,roll}=u.chassis;
      model.root.position.set(u.x,y+.009,u.z);
      model.root.rotation.set(roll,-u.a,pitch,'YXZ');
      model.animate(dt,u.speed,'',t,u);
      return hubs.map(h=>h.position.y-D*(car<10?.987:1));
    },
    dispose(){scene.remove(model.root);model.dispose()}
  };
}
async function drive(car,mode,fps,rtc){
  const model=rig(car);
  const net=network(mode,false,rtc);
  const a=net.add({car,x:X-18,z:Z-.33},()=>({
    heave:(a.p.chassis?.y??ground(a.p.x))-ground(a.p.x)-(a.p.lift||0),street:[]
  }));
  const b=net.add({ride:a.pid,x:a.p.x,z:a.p.z}),bystander={x:X,z:Z+6};
  // The pair-only direct transport has no third seat channel. Replay the
  // same poses from the kerb there. On HTTP use an independent client.
  const c=rtc?null:net.add(bystander);
  const drive=KubachiDriveMotion(world,a.p),ride=KubachiDriveMotion(world,b.p);
  const watch=KubachiDriveMotion(world,c?.p??bystander),view=KubachiRideView(world);
  drive.reset();
  await net.join();
  const stats=[0,1,2].map(()=>({stone:0,peak:0,compressed:0}));
  const dt=1/fps,tag=[car,mode,fps,rtc].join('/');
  let quick=false;
  for(let i=0;i<fps*10;i++){
    const t=i*dt;
    a.trip.frame(dt);
    drive.step(dt,t<1.4?0:1);
    a.trip.afterDrive();
    const rider=view(b.trip.frame(dt),b.p,dt).find(q=>q.pid===a.pid);
    const observer=c?c.trip.frame(dt).find(q=>q.pid===a.pid):{...rider,cabinMotion:null};
    assert(rider?.cabinMotion&&observer&&!observer.cabinMotion,tag);
    quick||=rider.quick;
    Object.assign(b.p,{x:rider.x,z:rider.z,a:rider.a,speed:rider.speed});
    const passengers=[rider],nearby=[observer];
    ride.presentCars(passengers,dt);
    watch.presentCars(nearby,dt);
    assert(!rider.chassis&&!rider.to.chassis&&!observer.chassis,'Presentation leaked into prediction');
    for(const [j,u] of [a.p,passengers[0],nearby[0]].entries()){
      if(abs(u.x-X)>6)continue;
      const s=stats[j],b=u.chassis;
      assert.equal(b.travel,a.p.chassis.travel,'Wrong strut travel '+tag);
      assert.equal(u.onStone,!!drive.surface(u).stone,'Contact at a different point on the road '+tag);
      if(u.onStone)s.stone++;
      const offsets=model.draw(u,dt,t);
      assert(offsets.every(Number.isFinite));
      assert(min(...offsets)>=-b.travel-.0631,'Overextended tyre '+tag);
      s.compressed=max(s.compressed,...offsets);
      s.peak=max(s.peak,b.y-ground(u.x));
    }
    if(min(a.p.x,rider.x,observer.x)>X+6)break;
    await net.advance(dt*1000);
  }
  if(rtc)assert(quick,'RTC did not carry the ride');
  for(const [j,s] of stats.entries()){
    const label=tag+' view '+j+' '+JSON.stringify(s);
    assert(s.stone>=4&&s.peak>.45,label);
    assert(abs(s.peak-stats[0].peak)<.08,label);
    assert(s.compressed<a.p.chassis.travel,'Tyre through arch '+label);
    assert(abs(s.compressed-stats[0].compressed)<.02,'Spurious compression '+label);
  }
  results.push({car,mode,fps,rtc,stroke:Math.round(a.p.chassis.travel*1000),
    ...Object.fromEntries(stats.map((s,i)=>[['driver','rider','observer'][i],Math.round(s.compressed*1000)]))});
  model.dispose();
}
for(let car=0;car<garage.length;car++)
  await drive(car,['wifi','loss','uneven'][car%3],[60,30,20][car%3],car%2===1);
console.log('Tyre compression in mm across a rock on a 13% grade');
console.table(results);

// Board at rest on the crest, before any cabin data. A late road sample
// from several metres away must not raise the shell a second time.
{
  const local={x:X,z:Z},motion=KubachiDriveMotion(world,local),model=rig(0);
  const raw={pid:'host',peer:true,car:0,x:X,z:Z-.33,a:0,speed:0,cabinMotion:{}};
  function present(dt=1/30){
    const actors=[raw];
    motion.presentCars(actors,dt);
    const car=actors[0];
    return [car.chassis.y,car.chassis.roll,car.chassis.pitch,...model.draw(car,dt,0)];
  }
  const atRest=present(0);
  assert(atRest[0]>.5);
  for(let i=0;i<40;i++){
    const s=i%2?1:-1;
    Object.assign(raw,{heave:s*.7,roadPitch:s*.5,roadRoll:-s*.3});
    const frame=present();
    for(const [j,value] of frame.entries())assert(abs(value-atRest[j])<.0001);
  }
  // A real lift must still carry the body and lower all four wheels.
  Object.assign(raw,{lift:2.8,flightPitch:.2,flightRoll:-.13});
  const [y,roll,pitch,...hubs]=present();
  assert(abs(y-atRest[0]-2.8)<.001&&pitch===.2&&roll===-.13);
  assert(hubs.every(v=>abs(v+.058)<.0001));
  // Leave the seat, walk away, then observe a different vehicle at rest.
  motion.presentCars([],1/30);
  Object.assign(raw,{x:X+10,lift:0,cabinMotion:null,vehicle:'next'});
  const parked=present();
  assert(abs(parked[0]-ground(raw.x))<.001);
  assert(!raw.chassis&&!raw.onStone);
  model.dispose();
  console.log('PASS boarding before the first packet, stable rest, true lift and dismount');
}

// Approach a road cut at an angle: one front wheel is on the steep face
// while the other three can still be on the road. Test actual hub matrices.
for(let car=0;car<garage.length;car++){
  const model=rig(car),p={car,x:0,z:0,a:0,speed:0},drive=KubachiDriveMotion(world,p);
  let peak=0,low=0;
  for(const side of [-1,1]){
    bank=(x,z)=>max(0,side*z+.52*x)*1.94;
    for(const a of [-.54,0,.54]){
      for(let j=0;j<=60;j++){
        Object.assign(p,{z:side*(j/15-2),a,speed:0,x:0});
        if(!j)drive.reset();
        drive.step(1/30,0,side);
        const frame=[{car,x:p.x,z:p.z,a:p.a,speed:p.speed,wheelAngle:.47*side,peer:true,pid:'bank',vehicle:'slope'}];
        drive.presentCars(frame,1/30);
        const u=frame[0],reach=u.chassis.travel;
        const offsets=[...model.draw(p,1/30,j/30),...model.draw(u,1/30,j/30)];
        assert(offsets.every(Number.isFinite));
        peak=max(peak,...offsets);low=min(low,...offsets);
        assert(peak<=reach+.0001&&low>=-reach-.0631,
          'Detached wheel '+JSON.stringify({car,side,a,j,peak,low,reach}));
      }
    }
  }
  assert(peak>.02&&low<-.02,'Suspension frozen '+car);
  model.dispose();
}
console.log('PASS all models on both banks, angled approaches and full steering lock');
