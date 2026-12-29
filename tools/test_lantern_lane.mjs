// Exercise the same packed landscape, mesh decoder and collision index as the mini app.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
const source=file=>readFileSync('js/village/'+file+'.js','utf8');
const hooks={};
for(const file of ['circle_scene','lantern_lane','solids']){
  compileFunction(source(file),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'])(hooks,{},null);
}
const {KubachiLantern:lane,KubachiCircleScene:C,KubachiSolids:solids}=hooks;
const load=file=>gunzipSync(readFileSync('site/highland/'+file+'.kz'));
const mats=Array.from({length:7},()=>new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
const src=source('highland');
const index=compileFunction('const {abs,floor}=Math;'+src.slice(src.indexOf('  function index('),src.indexOf('  const cell='))+';return index',['T','mats'])(T,mats);
const atlas=JSON.parse(load('atlas'));
const original=JSON.stringify(atlas.buildings);
const groups=[],land=[],near=[],far=[];
const lots=Object.values(lane.lots).flat();
assert.deepEqual(lots.map(r=>r[0]).sort(),[515,516,517,518,528]);
for(const [id,x,X,z,Z] of lots)for(const [u,v] of atlas.buildings[id]){
  assert(u>x&&u<X&&v>z&&v<Z,'survey footprint '+id);
}
function batch(key){
  const [x,z]=key.split('_').map(Number),g=new T.Group();
  g.position.set(x*300-2050,0,z*300-2050);
  return g;
}
for(const key of Object.keys(lane.lots)){
  const data=load('d'+key),bytes=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  const g=batch(key),low=batch(key);
  for(const [id,geo] of C.parse(T,C.unpack(bytes)).geometries){
    const mesh=new T.Mesh(geo,mats[id]);g.add(mesh);
    if(id===4)land.push(mesh);
  }
  const count=()=>g.children.reduce((s,m)=>s+m.geometry.index.count,0);
  const before=count();lane.strip(g,key,mats[4]);
  assert(count()<before,'old facades removed from '+key);
  const removed=before-count();
  assert.equal(removed,({'4_7':2844,'5_7':3558,'5_8':1692})[key],'only the five original shells and their detail');
  const offset=g.children.length;
  lane.mount(T,g,key,mats);
  lane.mount(T,low,key,mats[0],true);
  low.updateMatrixWorld(true);
  far.push(...low.children);near.push(...g.children.slice(offset));
  groups.push({g,grid:index(g,true,true)});
}
assert.equal(JSON.stringify(atlas.buildings),original);
const ray=new T.Raycaster();
function height(meshes,x,z){
  ray.set(new T.Vector3(x,160,z),new T.Vector3(0,-1,0));
  const h=ray.intersectObjects(meshes)[0]?.point.y;
  assert(Number.isFinite(h),'uncovered point '+[x,z]);
  return h;
}
let triangles=0;
for(const mesh of [...near,...far]){
  const {index,attributes:a}=mesh.geometry;
  for(const attr of Object.values(a)){
    assert.equal(attr.count,a.position.count);
    assert(attr.array.every(Number.isFinite));
  }
  assert(index.array.every(i=>i<a.position.count));
  triangles+=index.count/3;
}
assert(triangles<36000,'mobile detail budget '+triangles);
for(const [x,z] of [[-715,121],[-602,114],[-656.67,125.03],[-657,129],[-589,142],[-588,168],[-628,167],[-609,157]]){
  const roof=height(near,x,z);
  assert(roof>height(land,x,z)+2.6);
  assert(Math.abs(height(far,x,z)-roof)<.2,'streaming changes silhouette '+[x,z]);
}
assert(height(near,-657,129)>100,'raised roof lantern');
assert(height(near,-656.67,125.03)>97,'map pin inside zinc roof');
const ground=(x,z)=>height(land,x,z);
const blocked=(x,z,car=false)=>{
  const y=ground(x,z);
  return solids.check(groups,x,z,y+.24,y+1.64,0,car?2.27:.2,car?.95:.2,y+.43);
};
for(const [x,z] of [[-723,120],[-664.48,131],[-610.21,111],[-594.22,139],[-594.516,166],[-631.75,167]]){
  assert(blocked(x,z),'walk through wall '+[x,z]);
  assert(blocked(x-1.8,z,true),'drive through wall '+[x,z]);
}
for(let x=-696;x< -666;x+=.5)assert(!blocked(x,145,true),'blocked approach at '+x);
for(let x=-686;x< -657;x+=.5)assert(!blocked(x,143.51),'blocked footpath at '+x);
assert(ground(-662,139)<90.56,'ground hides bay');
assert(ground(-595,139)<80.54,'buried front step');
for(const point of [[-657,130],[-717,126],[-603,113],[-585,143],[-585,171]]){
  assert(lane.clear(...point),'foliage in house '+point);
}
console.log('Five houses · '+triangles+' triangles including distant meshes · pedestrian, car and streaming checks passed');
