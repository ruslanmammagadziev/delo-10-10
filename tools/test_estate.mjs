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
function test(x,z,r=.233){
  const pt=estate.point(x,z),height=estate.surface(pt.x,pt.z)??plot.y+localSoil(x,z);
  const [u,v]=estate.local(pt.x,pt.z);
  assert(Math.hypot(u-x,v-z)<1e-6,'Rotation mismatch');
  return {height,blocked:estate.barrier(pt.x,pt.z,r,height)};
}
function route(a,b){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.074);let prev;
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;
    const {height,blocked}=test(x,z);
    assert(!blocked,'Blocked at '+[x,z]);
    if(prev!=null)assert(Math.abs(height-prev)<.23,'Excess step at '+[x,z]);
    prev=height;
  }
}
// Walk from the terrace road to the door, then descend through the yard.
route([-9.65,5.45],[-4.25,5.45]);route([-4.25,5.45],[-4.25,.87]);
route([-3.8,7.1],[5.46,7.26]);route([5.46,7.26],[5.46,4.45]);route([8.42,-.85],[7.625,-6.43]);
route([7.62,9.07],[4.24,9.07]);
for(const key of ['home','parking','porch','terrace','well','gate']){
  const [x,z]=plot.points[key];
  assert(!test(...plot.local(x,z),key==='parking'?.945:.235).blocked,key);
}
for(const p of [[1.75,-3.7],[-4.25,-.02],[-6.39,2.27],[6.874,4.431],[9.276,-4.83],[7.57,8.54],[4.24,8.54],[-3.31,2.83]])assert(test(...p).blocked,'Allowed crossing at '+p);
for(const p of [[.571,5.59],[7.272,7.563],[9.278,7.464],[2.154,9.018]])assert(test(...p).blocked,'Walked through a tree at '+p);
assert.equal(test(-4.25,.87).height,plot.y);
assert.equal(test(8.42,-.85).height,plot.y);
for(let u=-6;u<=5.99;u+=.35){
  assert(localSoil(u,-8.62)<-2.41,'Ground covers lower rear window at '+u);
}
for(const [u,v] of [[-10.01,6.5],[13.91,2.83],[0,13.06],[.5,-12.59]]){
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
  assert.equal(test(2.52,3.209).blocked,yes);
  assert.equal(test(8.74,2.23).blocked,yes);
}
estate.update({...plot,x:plot.x+210});
assert(!estate.root.visible);
estate.update({...plot,inside:1});
assert(!estate.root.visible);
console.log('Estate OK · '+triangles+' triangles, six arrival points, stairs, roof clearance, well and six improvements');
