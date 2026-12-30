// node tools/test_hood.mjs — exercise the exact body meshes passed by the game.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
const require=createRequire(import.meta.url),T=require('../js/vendor/three.min.js');
const canvas=new Proxy({},{get:()=>()=>canvas});
Object.assign(globalThis,{
  window:globalThis,document:{createElement:()=>canvas},THREE:T,
  KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null,fflate:require('../js/vendor/fflate.min.js')
});
for(const name of ['circle_scene','gait','hands','portrait','panel_damage','crash','hood','parking','coachwork','special_cars']){
  require('../js/village/'+name+'.js');
}
const packed=name=>gunzipSync(read(new URL('../site/highland/'+name+'.kz',import.meta.url)));
function unpack(name){
  const b=packed(name),raw=KubachiCircleScene.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  return KubachiCircleScene.parse(T,raw).geometries;
}
const garage=JSON.parse(packed('atlas')),cars=new Map(),scene=new T.Scene();
garage.garage.push(...KubachiSport.specs);
const vehicle=KubachiCoachwork(T,garage,cars,{scene,ground:()=>0});
const create=window.KubachiHood;
let subject;
window.KubachiHood=(...params)=>{
  const controller=create(...params);
  subject={controller,shell:params[1],body:params[7],id:params[2]};
  return controller;
};
function valid(g){
  const {position,normal}=g.attributes;
  assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
  assert.equal(position.count,normal.count);
  assert(g.index.count>0&&g.index.count%3===0);
  assert(g.index.array.every(i=>i<position.count));
  if(g.groups.length)assert.equal(g.groups.reduce((a,b)=>a+b.count,0),g.index.count);
}
const engines=new Set();
for(let n=0;n<12;n++){
  subject=null;
  if(n<10){cars.set(n,unpack('auto'+n));vehicle(n,0)}
  else KubachiSport(T,n,0);
  assert.equal(subject?.id,n,'vehicle must install hood controller');
  const {controller:hood,shell,body}=subject;
  const before=shell.children.length,old=body.map(m=>m.geometry);
  const originals=old.map(g=>g.attributes.position.array.slice());
  hood.update({},1);
  assert.equal(shell.children.length,before,'healthy parked car has no detailed engine bay');
  hood.update({hood:true},.2);
  const pivot=shell.children[before],panel=pivot.children[0].geometry;
  const sign=n===0||n===3?-1:1;
  assert(sign*pivot.rotation.z>0&&sign*pivot.rotation.z<1,'gradual opening');
  const intact=panel.attributes.position.array.slice();
  hood.update({hood:true},1);
  const fullyOpen=sign*pivot.rotation.z;
  assert(fullyOpen>1&&fullyOpen<=1.95);
  const changed=body.filter((m,i)=>m.geometry!==old[i]);
  assert(changed.length>0,'opening must actually cut the body');
  for(const m of changed){
    const g=old[body.indexOf(m)];
    assert.deepEqual(Object.keys(m.geometry.attributes),Object.keys(g.attributes));
    assert.deepEqual(m.geometry.groups.map(x=>x.materialIndex),g.groups.map(x=>x.materialIndex));
    valid(m.geometry);
  }
  const engine=shell.children[before+1].geometry;
  valid(panel);valid(engine);
  const layout=window.KubachiEngineLayout(n);
  assert.equal(fullyOpen,layout.angle);
  assert.equal(!!layout.points.belt,n!==11);
  assert.equal(layout.front,sign<0);
  // Neither fender view may look through the raised lid to get to the engine.
  pivot.updateMatrixWorld(true);
  for(const side of [-1,1]){
    const camera=new T.PerspectiveCamera(60,390/844,.1,80);
    KubachiServiceView(camera,{service:{side,t:0}},{x:0,z:0,a:0,car:n,roadY:0,roadPitch:0},1,new Map(),garage,()=>0);
    camera.updateMatrixWorld();
    const ray=new T.Raycaster();
    ray.setFromCamera({x:0,y:0},camera);
    assert.equal(ray.intersectObject(pivot,true).length,0,'hood blocks inspection of car '+n);
  }
  if(sign<0)assert(pivot.position.x>garage.garage[n][1]/2000-.24,'hinge at front crossmember');
  assert(engine.attributes.color.array.every(Number.isFinite));
  if(engine.attributes.uv)assert(engine.attributes.uv.array.every(Number.isFinite));
  console.log(n,engine.index.count/3,'triangles');
  const positions=engine.attributes.position.array;
  engines.add(positions.reduce((h,x)=>Math.imul(h^Math.round(x*10000),16777619),2166136261));
  assert(engine.index.count/3<38000,'keep mobile engine bay budget');
  const damage={front:.91,fx:.34};
  hood.update({damage},1);
  assert(Math.abs(pivot.rotation.z)<.03);
  const crushed=panel.attributes.position.array.slice();
  assert(crushed.some((x,i)=>Math.abs(x-intact[i])>.055),'visible deformation');
  for(let cycle=0;cycle<3;cycle++){
    hood.update({damage,hood:true},1);
    assert(sign*pivot.rotation.z>=fullyOpen);
    valid(panel);
    assert.deepEqual(panel.attributes.position.array,crushed,'reopening preserves dents without accumulating them');
    hood.update({damage},1);
    assert(Math.abs(pivot.rotation.z)<.03);
  }
  hood.update({hood:true},1);
  assert.deepEqual(panel.attributes.position.array,intact,'repair restores the lid');
  hood.update({},1);
  assert.equal(shell.children.length,before,'restores LOD on repair and closure');
  hood.update({damage,hood:true},1);
  hood.dispose();hood.dispose();
  assert.equal(shell.children.length,before);
  body.forEach((m,i)=>{
    assert.equal(m.geometry,old[i]);
    assert.deepEqual(m.geometry.attributes.position.array,originals[i],'shared mesh was mutated');
  });
}
assert.equal(engines.size,12,'reused engine geometry');
console.log('12/12 hood rigs pass geometry, fold, reopen, repair and cleanup checks');