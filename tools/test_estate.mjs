// Sample the actual hillside parcel in metres. Tests run without WebGL.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
const hooks={};
for(const file of ['circle_scene','family_estate','estate_site']){
  const path='js/village/'+file+'.js';
  vm.compileFunction(read(path,'utf8'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'],{filename:path})(hooks,{},null);
}
const {KubachiEstate:build,KubachiPlot:plot,KubachiCircleScene:C}=hooks;
const raw=gunzipSync(read('site/highland/rooms.kz'));
const rooms=C.parse(T,C.unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))).geometries;
const samples=new Set();
const loader={load(path,accept){
  const url=path.split('?')[0];
  assert.equal(read('site/'+url).toString('ascii',8,12),'WEBP');
  samples.add(url);accept(new T.Texture());
}};
const scene=new T.Scene(),estate=build(T,scene,{...plot,rooms,loader});
assert(samples.has('highland/scape/herbarium.webp'));
assert(estate.root.getObjectByName('Нижний двор').visible);
const localSoil=(x,z)=>build.grade(x,z,-5.62-.45*x);
let triangles=0;
estate.root.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry;assert(g.index.count%3===0);
  const {position,normal,color}=g.attributes;
  assert(position.count===normal.count&&position.count===color.count);
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  assert(g.index.array.every(i=>i>=0&&i<position.count));
  triangles+=g.index.count/3;
});
assert(triangles<105000,'Estate exceeds close camera triangle target');
function test(x,z,r=.233,feet){
  const pt=estate.point(x,z),height=(feet==null?null:estate.level(pt.x,pt.z,feet+.293,false))??estate.surface(pt.x,pt.z)??plot.y+localSoil(x,z);
  const [u,v]=estate.local(pt.x,pt.z);
  assert(Math.hypot(u-x,v-z)<1e-6,'Rotation mismatch');
  return {height,blocked:estate.barrier(pt.x,pt.z,r,height)};
}
function route(a,b,start){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.074);let prev=start;
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;
    const {height,blocked}=test(x,z,.233,prev);
    assert(!blocked,'Blocked at '+[x,z]);
    if(prev!=null)assert(Math.abs(height-prev)<.23,'Excess step at '+[x,z]);
    prev=height;
  }
}
// A + 1. Porch straight ahead through the usable panel, stair on the right.
// The west boundary now runs along the public road. Go around to the entry.
for(let z=-7.5;z<12;z+=.11)assert(test(-8.77,z).blocked,'Hole in the stone fence at '+z);
route([-8.05,13.31],[-4.25,13.31]);
route([-4.25,13.31],[-4.25,.87]);
route([-4.25,6.97],[-.18,6.97]);route([-.18,6.97],[-.18,9.62]);
route([8.42,-.85],[7.625,-6.43]);
route([9.705,-.945],[9.41,-11.36]);route([9.41,-11.36],[6.88,-11.36]);
route([6.88,-11.36],[6.88,-1.25]);
assert(test(5.82,-10.68).blocked&&test(6.06,-10.68).blocked,'Gap behind extended side wall');
const fixed=estate.root.getObjectByName('gardenFixed');
estate.root.updateMatrixWorld(true);
const fixedPose=fixed.matrixWorld.clone();
const passer={...estate.point(2.52,10.47),car:-1,footY:plot.y-5.1};
const leaf=estate.root.getObjectByName('gardenGate');
estate.update(passer,.05);
assert.equal(estate.handle(passer,plot.a-Math.PI/2),'Потянуть ручку');
assert.equal(estate.handle(passer,plot.a),'Калитка слева');
assert.equal(leaf.rotation.y,Math.PI/2);
assert(test(2.52,8.52,.2,passer.footY).blocked);
assert(estate.pull(passer));
for(let j=0;j<20;j++)estate.update(passer,.08);
assert(Math.abs(leaf.rotation.y)<.04);
assert(!test(2.52,8.52,.2,passer.footY).blocked);
estate.root.updateMatrixWorld(true);
assert(fixedPose.equals(fixed.matrixWorld),'Fixed garden panel moved');
for(const x of [3.11,3.56,4.17])assert(test(x,8.52,.2,passer.footY).blocked,'Fixed garden panel is passable');
assert(test(1.976,9.32,.2,passer.footY).blocked,'Cannot cross the open leaf');
assert(leaf.position.z+Math.cos(leaf.rotation.y)>9.5,'Leaf must swing out towards the landing');
route([-.18,10.47],[2.52,10.47],plot.y-5.1);
route([2.52,10.47],[2.52,7.08]);route([2.52,7.08],[1.37,4.75]);route([1.37,4.75],[1.169,1.78]);
assert(!test(1.27,10.47).blocked,'Old gate remains');
assert(!test(6.05,7.87).blocked,'Old niche remains');
assert(!test(6.874,4.431).blocked,'Obsolete round well still blocks the garden');
for(const key of ['home','parking','porch','terrace','well','gate','beds','byre']){
  const [x,z]=plot.points[key];
  assert(!test(...plot.local(x,z),key==='parking'?.945:.235).blocked,key);
}
for(const p of [[1.75,-3.7],[-4.25,-.02],[-6.39,2.27],[6.05,8.54],[-.307,1.78],[11.04,-4.83],[9.26,-11.83],[7.57,8.54],[4.24,8.54],[4.33,10.61],[5.852,10.65],[1.27,8.52],[-1.45,9.63],[-5.32,12.12],[-2.3,12.12],[-3.31,2.83]])assert(test(...p).blocked,'Allowed crossing at '+p);
for(const p of [[6.84,10.61],[8.91,10.32],[9.848,7.464],[4.666,13.717]])assert(test(...p).blocked,'Walked through a tree at '+p);
assert.equal(test(-4.25,.87).height,plot.y);
assert.equal(test(8.42,-.85).height,plot.y);
for(let u=-6;u<=5.99;u+=.35){
  assert(localSoil(u,-12.22)<-2.41,'Ground covers lower rear window at '+u);
}
for(const [u,v] of [[-10.01,6.5],[13.91,2.83],[0,24.8],[.5,-16.1]]){
  assert.equal(build.grade(u,v,-3.12),-3.12,'Outside terrain changed');
}
const below=estate.point(7.7,-.867,-5.1);assert(estate.barrier(below.x,below.z,.2,below.y),'Entered annex from below');
const high=estate.point(-3.8,-2.1,7.07);assert(!estate.barrier(high.x,high.z,.911,high.y),'Flying above roof should clear it');
const flags=['upper','flooring','garden','cow','well','balcony'];
for(const yes of [false,true]){
  const farm=Object.fromEntries(flags.map(key=>[key,yes]));
  estate.update({...plot,hour:19,farm});
  for(const id of flags)assert.equal(estate.root.getObjectByName(id).visible,yes,id);
  assert(estate.root.getObjectByName('wellBase').visible);
  assert.equal(test(3.87,5.39).blocked,yes);
  assert.equal(test(8.74,2.23).blocked,yes);
}
const remote=(x,z,h)=>({...estate.point(x,z),footY:plot.y+h,car:-1,remote:true});
for(let j=0;j<80;j++)estate.update(plot,.08,[]);
assert(Math.abs(leaf.rotation.y-Math.PI/2)<.01);
const upper=remote(-4.25,12.12,-1.53),garden={...remote(2.52,9.42,-5.1),gardenPull:1};
for(let j=0;j<18;j++)estate.update(plot,.05,[upper,garden]);
assert.equal(estate.root.getObjectByName('gateL').position.x,0);
assert(estate.root.getObjectByName('gateR').position.x< -1);
assert(test(-5.32,12.12).blocked&& !test(-4.25,12.12).blocked,'Street leaf clearance');
assert(Math.abs(leaf.rotation.y)<.04);
for(let j=0;j<80;j++)estate.update(plot,.05,[{...upper,stale:true},{...garden,footY:plot.y-1}]);
assert(Math.abs(estate.root.getObjectByName('gateR').position.x)<.01);
assert(Math.abs(leaf.rotation.y-Math.PI/2)<.01);
const visitor={...estate.point(1.169,1.78),car:-1,footY:plot.y-5.1};
assert.equal(estate.prompt(visitor),'Открыть колодец');
estate.water(visitor);
for(let j=0;j<22;j++)estate.update(visitor,.04);
assert(estate.root.getObjectByName('wellHatch').rotation.y< -1.8);
assert.equal(estate.prompt(visitor),'Набрать воды');
estate.water(visitor);
for(let j=0;j<25;j++)estate.update(visitor,.04);
assert(estate.root.getObjectByName('ring').visible);
for(let j=0;j<22;j++)estate.update(visitor,.04);
assert.equal(estate.prompt(visitor),'Закрыть створку');
assert(estate.root.getObjectByName('waterLine').scale.y>.99);
estate.water(visitor);
assert.equal(estate.isOpen,false);
const friend={...remote(1.62,1.79,-5.1),wellLid:1};
for(let j=0;j<22;j++)estate.update(visitor,.04,[friend]);
assert(estate.root.getObjectByName('wellHatch').rotation.y< -1.8);
assert(!estate.isOpen&&!estate.root.getObjectByName('drawHand').visible,'Visitor took over the local camera or hand');
assert.equal(estate.prompt(visitor),'Набрать воды');
for(let j=0;j<22;j++)estate.update(visitor,.04,[{...friend,stale:true}]);
assert(Math.abs(estate.root.getObjectByName('wellHatch').rotation.y)<.01);
assert.equal(estate.prompt(visitor),'Открыть колодец');
estate.update({...plot,x:plot.x+210});
assert(!estate.root.visible);
estate.update({...plot,inside:1});
assert(!estate.root.visible);
console.log('Estate OK · '+triangles+' triangles, eight arrival points, stairs, roof clearance, well and six improvements');
