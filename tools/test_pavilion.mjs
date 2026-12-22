// Exercise the pavilion with the actual head meshes and the parent yaw.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),T=require('../js/vendor/three.min.js');
Object.assign(globalThis,{window:globalThis,KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null});
for(const file of ['circle_scene','hands','portrait','pavilion'])require('../js/village/'+file+'.js');
const src=gunzipSync(readFileSync(new URL('../site/highland/people.kz',import.meta.url)));
const raw=KubachiCircleScene.unpack(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength));
const {geometries}=KubachiCircleScene.parse(T,raw);
const studio=KubachiPortraits(T,geometries,{load:()=>new T.Texture()});
const g=new T.Group(),cam=new T.PerspectiveCamera();
g.position.set(-62,6.44,34);g.rotation.y=Math.PI;
const {root,update,dispose}=KubachiPavilion(T,g,studio,geometries,cam);
const world=(u,y,v)=>root.localToWorld(new T.Vector3(u,y,v));
const front=world(0,0,1).sub(g.position),angle=-64*Math.PI/180;
assert(Math.abs(front.x-Math.cos(angle))<1e-6&&Math.abs(front.z-Math.sin(angle))<1e-6);
function measure(){
  let calls=0,triangles=0;
  root.traverseVisible(o=>{
    if(!o.isMesh)return;calls++;triangles+=o.geometry.index.count/3;
    const g=o.geometry;
    assert(g.attributes.position.array.every(Number.isFinite));
    assert(g.attributes.normal.array.every(Number.isFinite));
    if(g.attributes.finish){
      const p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        const u=p.getX(j),v=p.getZ(j),h=p.getY(j);
        if(Math.abs(u)<8.43&&v<4.5)assert(h>3.2,'Overhang in the aisle or dance circle');
      }
    }
  });
  return {calls,triangles};
}
const key=root.getObjectByName('Клавиши, микрофон и две акустические системы').geometry.attributes.position;
const hand=root.getObjectByName('Музыкант').geometry.attributes.position;
cam.position.copy(world(.25,1.5,3.5));
update(0);
const before=key.array.slice(),wrist=hand.array.slice(),near=measure();
for(let f=1;f<35;f++)update(f/60);
assert(key.array.some((x,i)=>Math.abs(x-before[i])>.001),'Keyboard is static');
assert(hand.array.some((x,i)=>Math.abs(x-wrist[i])>.01),'Pianist is static');
assert(near.calls<=32&&near.triangles<280000);
cam.position.copy(world(0,1.7,-6));update(.75);
const mid=measure();assert(mid.triangles<115000&&mid.calls<=16);
update(.9,1.92,false);
const far=measure();assert(far.calls<=5);
dispose();assert(!g.children.includes(root));
console.log('Pavilion OK · open aisle, seats, moving piano keys and hands, near/mid/far',near,mid,far);
