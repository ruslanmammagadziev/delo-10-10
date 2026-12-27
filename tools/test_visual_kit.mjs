import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {roadPose} from '../server/chase.mjs';
import {sprintLobby,newSprint} from '../server/mayak.mjs';
const require=createRequire(import.meta.url);
const T=require('../js/vendor/three.min.js');
globalThis.window=globalThis;
require('../js/village/atelier.js');
require('../js/village/special_cars.js');
const garage=JSON.parse(gunzipSync(readFileSync(new URL('../site/highland/atlas.kz',import.meta.url)))).garage;
garage.push(...KubachiSport.specs);
const {setup,get,put,paint}=KubachiTrim;
const limits={coat:3,wrap:7,ink:7,rim:3,alloy:3,wing:3,sill:3,glow:7,roof:1,tone:15,seat:7,fascia:7,wheel:7,seam:7,light:7,quilt:3,vinyl:1,edge:3,panel:3,pipe:3};
let value=0;
for(const [field,n] of Object.entries(limits))value=put(value,field,n);
assert.equal(value,2**48-1);
assert.equal(get(0xffffff,'seat'),0);
assert.equal(get(JSON.parse(JSON.stringify(value)),'pipe'),3);
for(const [field,n] of Object.entries(limits)){
  assert.equal(get(value,field),n);
  for(const [other,m] of Object.entries(limits))assert.equal(get(put(value,field,0),other),field===other?0:m);
}
assert.equal(paint(5,0),5);assert.equal(paint(5,value),15);
const lobby={host:'a',members:['a','b'],...newSprint(null,'a')};
const recipe={car:2,paint:1,stripe:2,kit:value};
sprintLobby(lobby,'b','join',recipe);
sprintLobby(lobby,'b','sign',recipe);
assert.deepEqual(lobby.trim.b,[1,2,value]);
for(const kit of [-1,3.2,{},'1',value+1]){
  const state={car:2,x:0,z:0};
  assert.equal(sprintLobby(lobby,'b','tune',{...recipe,kit}),undefined);
  roadPose({kit},state);assert.equal(state.kit,undefined);
  assert.deepEqual(lobby.trim.b,[1,2,value]);
}
const car={...recipe,x:0,z:0,a:0};
const drive={car:2},idle={car:-1,x:0,z:0};
roadPose(car,drive);roadPose({park:car},idle);
assert.equal(idle.park.kit,value);assert.equal(drive.kit,value);
for(const [n,row] of garage.entries()){
  const shell=new T.Group(),root=new T.Group();
  root.add(shell);
  const wheels=[-1,1,-1,1].map(side=>({side,tyre:new T.Group()}));
  const kit=setup(T,n,shell,root,wheels,...row.slice(1,10).map(v=>v/1000));
  const count=()=>{
    let total=0;
    for(const group of [root,...wheels.map(w=>w.tyre)])group.traverse(m=>{
      if(!m.isMesh)return;
      total++;
      const xyz=m.geometry.attributes.position.array;
      assert.ok(xyz.length&&xyz.every(Number.isFinite));
    });
    return total;
  };
  for(const v of [0,value,0x5f7ffd,0x111101,0x222202,0x333303,0]){
    kit.update(v);
    assert.equal(count(),v?6:0);
    const before=wheels[0].tyre.children[0];
    kit.update(v);
    assert.equal(wheels[0].tyre.children[0],before);
    if(v)assert.equal(wheels[0].tyre.children[0].scale.z,-1);
  }
  kit.update(value);kit.dispose();assert.equal(count(),0);
}
assert.equal(garage.length,12);
console.log('Tuning: all paint fields, pose validation, 12 body and wheel fittings, reset and disposal OK');
