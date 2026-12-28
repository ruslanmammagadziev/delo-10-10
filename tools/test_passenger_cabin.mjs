// Run node tools/test_passenger_cabin.mjs. Use actual Telegram assets and rig.
import {strict as assert} from 'node:assert';
import {readFileSync as read} from 'node:fs';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
const require=createRequire(import.meta.url),T=require('../js/vendor/three.min.js');
const canvas=new Proxy({},{get:()=>()=>canvas});
Object.assign(globalThis,{
  window:globalThis,document:{createElement:()=>canvas},innerWidth:390,
  KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null,
  THREE:T,fflate:require('../js/vendor/fflate.min.js')
});
for(const name of ['circle_scene','gait','hands','portrait','panel_damage','crash','hood','bumpers','coachwork','special_cars','ride_view'])require('../js/village/'+name+'.js');
const packed=name=>gunzipSync(read(new URL('../site/highland/'+name+'.kz',import.meta.url)));
function unpack(name){
  const b=packed(name),raw=KubachiCircleScene.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  return KubachiCircleScene.parse(T,raw).geometries;
}
const studio=KubachiPortraits(T,unpack('people'),canvas),riders=[];
const atlas=JSON.parse(packed('atlas')),cars=new Map(),scene=new T.Scene();
atlas.garage.push(...KubachiSport.specs);
const person=(...arg)=>{
  const hero=studio.person(...arg);
  riders.push(hero);
  return hero;
};
const vehicle=KubachiCoachwork(T,atlas,cars,{ground:()=>0,person,scene,camera:{position:{x:0,z:0}}});
const passengers=[{pid:'guest',hero:1},{pid:'guest2',hero:3},{pid:'guest3',hero:5}];
const cam=new T.PerspectiveCamera(60,2.1,.055,25000),c=KubachiRideCabin;
const dt=1/60;
let frames=0,seats=0;
for(let n=0;n<atlas.garage.length;n++){
  riders.length=0;
  if(n<10)cars.set(n,unpack('auto'+n));
  const hero=2;
  const model=n>=10?KubachiSport(T,n,0,person(0,0,hero),vehicle.fitDriver,scene,()=>0):vehicle(n,0);
  scene.add(model.root);
  const remote={pid:'host',car:n,hero,x:0,z:0,a:3.14,hour:11,speed:14,turn:.3,preview:true,
    passengers:passengers.slice(0,n===11?1:n===8?2:3),chassis:{car:n,y:0,pitch:.1,roll:-.05,lean:.02,nod:-.017}};
  const me={ride:remote.pid,a:remote.a,car:-1},user={};
  const frame=()=>{
    model.animate(dt,remote.speed,'',frames*dt,remote);
    const before=JSON.stringify(remote);
    const info=c.seat(user,remote);
    model.cockpit(cam,remote,info);
    assert.equal(before,JSON.stringify(remote));
    assert(cam.position.toArray().every(Number.isFinite));
    assert(cam.quaternion.toArray().every(Number.isFinite));
    assert(cam.projectionMatrix.elements.every(Number.isFinite));
    assert(info.s.yaw>=-2.36&&info.s.yaw<=1.79);
    assert(info.s.pitch>=-.52&&info.s.pitch<=.96);
    frames++;
  };
  for(let i=0;i<remote.passengers.length;i++){
    seats++;
    remote.a=3.14;remote.speed=14;
    c.toggle(user,me,remote.passengers[i].pid);
    assert(!c.seat(user,{pid:'wrong'}));
    assert.equal(c.seat(user,remote).i,i);
    cam.aspect=2.1;
    frame();
    assert.equal(riders.length,remote.passengers.length+1);
    const chair=model.root.getObjectByName('Upholstery '+n);
    if(n<10){
      assert(chair?.visible);
      assert(chair.geometry.index.count<3*4300);
      for(const key of ['position','normal','detail','color'])assert(chair.geometry.attributes[key].array.every(Number.isFinite));
    }
    assert(riders.every((r,j)=>r.root.visible&&r.head.visible===(j!==i+1)));
    // The local look follows the moving shell, never a proxy vehicle at
    // the origin. A network teleport must move both hand and eye together.
    const delta=new T.Vector3(8.5,1.8,-13.6),start=cam.position.clone();
    model.root.position.add(delta);frame();
    assert(cam.position.distanceTo(start.add(delta))<1e-5);
    model.root.position.sub(delta);frame();
    const rotating=cam.quaternion.clone(),driverHead=riders[0].head.quaternion.clone();
    c.drag(user,210,-45);
    for(let j=0;j<12;j++)frame();
    assert(rotating.angleTo(cam.quaternion)>.72);
    assert(driverHead.angleTo(riders[0].head.quaternion)>.0001,'Driver head is frozen '+n);
    cam.aspect=.49;
    c.drag(user,-1e3,1e3);
    const before=cam.position.clone();
    remote.a=-3.14;remote.speed=0;
    frame();
    assert(Math.abs(user.cabin.rate)<.1,'Heading wrapped the long way around');
    for(let j=1;j<20;j++)frame();
    assert(before.distanceTo(cam.position)<.2,'Eyes move through the seat on braking');
    model.root.updateMatrixWorld(true);
    model.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),'Broken transform on '+n));
    for(const rider of riders)if(rider.gown)assert(rider.gown.geometry.attributes.position.array.every(Number.isFinite));
    c.toggle(user,me,remote.passengers[i].pid);
    assert(!user.driver&&!user.cabin);
    model.animate(dt,0,'',frames*dt,remote);
    assert(riders.every(r=>r.head.visible&&!r.gown?.visible));
    if(chair)assert(!chair.visible);
  }
  scene.remove(model.root);model.dispose();
}
console.log('PASS',atlas.garage.length,'models',seats,'passenger positions',frames,'camera frames');
