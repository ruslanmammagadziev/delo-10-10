// Run from the game root with node tools/test_landscape.mjs.
// Exercise the shipped Three.js objects and district packets without a canvas.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';

const hooks={};
for(const file of ['circle_scene','landscape']){
  const path='js/village/'+file+'.js';
  const install=vm.compileFunction(read(path,'utf8'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE','fetch'],{filename:path});
  install(hooks,{},null,async path=>{
    const bytes=read('site/'+path.split('?')[0]);
    return {ok:true,arrayBuffer:()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
  });
}
const {KubachiCircleScene:C,KubachiLandscape}=hooks;
const unpack=key=>{
  const raw=gunzipSync(read('site/highland/'+key+'.kz'));
  const bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  return C.parse(T,C.unpack(bytes)).geometries;
};
const scene=new T.Scene(),matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const loader={load(path){
  const bytes=read('site/'+path.split('?')[0]);
  assert.equal(bytes.toString('ascii',8,12),'WEBP',path);
}};
const land=KubachiLandscape(T,scene,matte,loader);
const batches=new Map();
for(const [id,g] of unpack('detail')){
  const obj=new T.InstancedMesh(g,land.plantMaterial(id,g),160);
  batches.set(id,obj);scene.add(obj);
}

function checkMesh(obj,key){
  if(!obj.isMesh)return;
  const geom=obj.geometry,attr=geom.attributes;
  assert(!attr.position.array.some(v=>!Number.isFinite(v)),key+' invalid coordinates');
  const id=land.mats.indexOf(obj.material);
  if(id===1||id===5)assert.equal(attr.casing?.count,attr.position.count,key+' opening geometry');
  if(!obj.isInstancedMesh)return;
  assert(obj.count>=0&&obj.count<=obj.instanceMatrix.count,key+' instance overflow');
  const values=obj.instanceMatrix.array.subarray(0,obj.count*16);
  assert(!values.some(v=>!Number.isFinite(v)),key+' invalid transform');
}
function checkStairs(group){
  group.updateMatrixWorld(true);
  const ground=group.children.filter(o=>o.material===land.mats[4]);
  const ray=new T.Raycaster();
  let previous;
  const levels=new Set();
  for(let i=0;i<=37;i++){
    ray.set(new T.Vector3(-290.72,10,-892.24+i*.1),new T.Vector3(0,-1,0));
    const hit=ray.intersectObjects(ground)[0];
    assert(hit,'Missing step '+i);
    const y=hit.point.y;
    if(i)assert(Math.abs(y-previous)<.19,'Impassable step '+i);
    previous=y;
    levels.add(y.toFixed(2));
  }
  assert(levels.size>=12&&previous> -80,'Terrace disconnected from its door');
}
function checkArcade(group){
  group.updateMatrixWorld(true);
  const floors=group.children.filter(o=>o.material===land.mats[4]);
  const solids=group.children.filter(o=>o.material!==land.mats[4]);
  const ray=new T.Raycaster();
  let previous;
  const levels=new Set();
  for(let i=0;i<=80;i++){
    const d=3.5-i*.1;
    const x=130.361+6.013*.86441-d*.502785,z=338.857+6.013*.502785+d*.86441;
    ray.set(new T.Vector3(x,-92,z),new T.Vector3(0,-1,0));
    const hit=ray.intersectObjects(floors)[0];
    assert(hit,'Missing arcade floor '+i);
    const y=hit.point.y;
    if(i)assert(Math.abs(y-previous)<.19,'Arcade step too high '+i);
    previous=y;
    levels.add(y.toFixed(2));
  }
  assert(levels.size>=9&&previous> -94.9,'Arcade staircase or raised floor missing');
  ray.set(new T.Vector3(133.766,-93.67,344.93),new T.Vector3(.502785,0,-.86441).normalize());
  const door=ray.intersectObjects(solids)[0];
  assert(door&&door.distance>7.6&&door.distance<8.95,'Arcade passage obstructed or no door');
}
function checkGlazing(group){
  // Sample each rectangular light below its existing arch, away from the bars.
  for(const x of [-294.036,-290.582,-287.293]){
    const z=-911.003+(x+290.782)*.315;
    const origin=new T.Vector3(x-1,-78.81,z+3.17);
    const ray=new T.Raycaster(origin,new T.Vector3(.301,0,-.954).normalize());
    const hit=ray.intersectObject(group,true)[0];
    const tint=hit.object.geometry.attributes.color;
    assert(tint.getZ(hit.face.a)>tint.getX(hit.face.a),'Upper mosque window blocked by the wall at '+x);
  }
}

let tiles=0;
for(let i=0;i<12;i++)for(let j=0;j<12;j++){
  const key='d'+i+'_'+j,x=i*300-2050,z=j*300-2050;
  const g=new T.Group();g.position.set(x,0,z);scene.add(g);
  for(const [id,geo] of unpack(key))g.add(new T.Mesh(geo,land.mats[id]));
  land.prepareTile(g,x,z);
  if(i===6&&j===4){checkStairs(g);checkGlazing(g)}
  if(i===7&&j===8)checkArcade(g);
  land.decorate(g,x,z);
  for(const obj of batches.values())obj.count=0;
  land.dressed(batches,x,z);land.update({x,z,hour:10,car:-1},1/60);
  scene.traverse(o=>checkMesh(o,key));
  g.removeFromParent();
  for(const child of g.children)child.geometry.dispose();
  tiles++;
}
const ridge=unpack('ridge').get(1);land.prepareRidge(ridge);
checkMesh(new T.Mesh(ridge,land.ridge),'ridge');
const detailed=(await land.relief()).get(1);
land.prepareRidge(detailed);
checkMesh(new T.Mesh(detailed,land.ridge),'survey');
assert(detailed.index.count<=ridge.index.count,'Mountain triangle budget');
assert.equal(detailed.attributes.position.count,detailed.attributes.normal.count);
assert(detailed.attributes.normal.array.every(Number.isFinite));
assert(detailed.index.array.every(i=>i<detailed.attributes.position.count));
const axis=Array.from({length:Math.sqrt(detailed.attributes.position.count)},(_,i)=>detailed.attributes.position.getX(i));
const village=axis.filter(x=>Math.abs(x)<2000);
assert(village.length>120&&village.slice(1).every((x,i)=>x-village[i]===30),'Village relief lost its original samples');

// The back of the ceremony scenery used to enter a nearby house exactly
// through a window. This segment ends at the surveyed stone façade.
const party=new T.Group();
party.position.set(-62,6.44,34);
const backing=new T.Mesh(unpack('../circle/circle').get(100),land.party);
party.add(backing);party.updateMatrixWorld(true);land.landmark('circle',party);
const origin=new T.Vector3(-62,4.93,49);
const pane=new T.Vector3(-62.899263,4.792083,52.5172);
const sightline=new T.Raycaster(origin,pane.clone().sub(origin).normalize(),0,origin.distanceTo(pane));
assert.equal(sightline.intersectObject(backing).length,0,'Wedding scenery blocks a neighbouring window');

// Red stores contact shadows. Green stores the two recent rear-wheel paths.
const shader={...T.ShaderLib.lambert,uniforms:{}};
land.mats[4].onBeforeCompile(shader);
const mask=shader.uniforms.coverMap.value.image.data;
const tracks=()=>mask.some((value,i)=>i%4===1&&value>0);
for(let i=0;i<90;i++)land.update({x:i*.12,z:0,a:0,car:1,speed:7.2,hour:11},1/60);
assert(tracks(),'No tyre tracks left by moving car');
for(let i=0;i<260;i++)land.update({x:11,z:0,car:-1,hour:11},.1);
assert(!tracks(),'Expired tracks stayed on the road');
console.log('Landscape OK · '+tiles+' tiles, façade spans, vegetation, slopes, terrace access, arcade, glazing, tyre tracks');
