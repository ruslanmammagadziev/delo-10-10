// Run against the shipped geometry without a GPU. All distances in metres.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),T=require('../js/vendor/three.min.js');
Object.assign(globalThis,{window:globalThis,KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null});
for(const name of ['circle_scene','gait','hands','portrait'])require('../js/village/'+name+'.js');
const packed=gunzipSync(read(new URL('../site/highland/people.kz',import.meta.url)));
const records=KubachiCircleScene.unpack(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength));
const {geometries}=KubachiCircleScene.parse(T,records);
const studio=KubachiPortraits(T,geometries,{load:()=>new T.Texture()});
function sole(m){
  const v=new T.Vector3();
  let y=Infinity;
  for(const leg of m.limbs){
    const shoe=leg.foot.children[0],p=shoe.geometry.attributes.position;
    for(let j=0;j<p.count;j++)y=Math.min(y,v.fromBufferAttribute(p,j).applyMatrix4(shoe.matrixWorld).y);
  }
  return y;
}
// Test the innermost point of each deformed hand against the actual skirt
// triangles. The closest digit changes with the wrist and the grip.
function checkHands(m){
  const skirt=m.body.children.find(o=>o.userData.rest);
  const ray=new T.Raycaster(),tmp=new T.Vector3(),v=new T.Vector3(),tip=new T.Vector3();
  const inverse=m.body.matrixWorld.clone().invert();
  for(const {d,palm} of m.limbs){
    const g=palm.geometry,rest=g.attributes.position,poses=g.morphAttributes.position;
    const weights=palm.morphTargetInfluences,blend=1-weights.reduce((a,b)=>a+b,0);
    const toBody=inverse.clone().multiply(palm.matrixWorld);
    let depth=Infinity;
    for(let j=0;j<rest.count;j++){
      v.fromBufferAttribute(rest,j).multiplyScalar(blend);
      for(let k=0;k<weights.length;k++)if(weights[k])v.addScaledVector(tmp.fromBufferAttribute(poses[k],j),weights[k]);
      v.applyMatrix4(toBody);
      if(v.z*d<depth){depth=v.z*d;tip.copy(v)}
    }
    const axis=new T.Vector3(0,0,d).transformDirection(m.body.matrixWorld);
    const start=tip.applyMatrix4(m.body.matrixWorld).addScaledVector(axis,.5);
    ray.set(start,axis.negate());
    const hit=ray.intersectObject(skirt,false)[0];
    if(hit)assert(hit.distance>=.501,'Hand inside the skirt by '+(.5-hit.distance));
  }
}
// Intersect the back panel above the local moving hem at both sides of the
// heel. A recovering foot rotates back behind the line of the stocking.
function checkHeel(m){
  const skirt=m.body.children.find(o=>o.userData.rest),p=skirt.geometry.attributes.position;
  const ray=new T.Raycaster(),inv=m.body.matrixWorld.clone().invert(),sample=new T.Vector3();
  for(const {foot} of m.limbs){
    const f=inv.clone().multiply(foot.matrixWorld);
    for(const s of [-1,1]){
      sample.set(-.059,-.05,.026*s).applyMatrix4(f);
      let hem=-Infinity;
      for(let j=21;j<60;j++){
        const a=p.getZ(j),b=p.getZ(j+1),t=(sample.z-a)/(b-a);
        if(t>=0&&t<=1)hem=Math.max(hem,p.getY(j)*(1-t)+p.getY(j+1)*t);
      }
      if(!Number.isFinite(hem)||sample.y<hem+.012||sample.x>0)continue;
      const axis=new T.Vector3(1,0,0).transformDirection(m.body.matrixWorld);
      const origin=sample.applyMatrix4(m.body.matrixWorld).addScaledVector(axis,-.71);
      ray.set(origin,axis);
      const hit=ray.intersectObject(skirt,false)[0];
      assert(hit&&hit.distance<.709,'Heel protrudes through the back of the skirt');
    }
  }
}
for(const id of [0,1,2,3,4,5]){
  const m=studio.person(id),scarf=m.body.children.find(o=>o.userData.wind);
  const p=scarf?.geometry.attributes.position;
  function point(j,head=false){
    const v=new T.Vector3().fromBufferAttribute(p,j);
    return head?v.applyQuaternion(m.head.quaternion.clone().invert()):v;
  }
  const brow=p&&point(11*61,true),shoulder=p&&point(34*61+30);
  const cue=(speed,pose=null,a=0,inside=false,n=1)=>{
    for(let k=0;k<n;k++)m.animate(1/60,speed,pose?'jump':'',0,{a,inside,jumpPose:pose});
    m.root.updateMatrixWorld(true);
    if(!scarf)return;
    assert(scarf.position.distanceTo(m.head.position)<1e-6);
    assert(brow.distanceTo(point(11*61,true))<1e-6,'Head slipped out of the scarf');
    assert(shoulder.distanceTo(point(34*61+30))<1e-6,'Shoulder seam moved with the wind');
    assert(p.array.every(Number.isFinite)&&scarf.geometry.attributes.normal.array.every(Number.isFinite));
    return point(p.count-31);
  };
  cue(0);
  const standing=m.body.position.y;
  assert(Math.abs(sole(m))<.009);
  if(scarf){
    assert(Math.abs(m.head.getWorldPosition(new T.Vector3()).x)<.026);
    const indoors=cue(0,null,0,true,28),breeze=cue(0,null,-.5,false,30);
    assert(indoors.distanceTo(breeze)>.009,'No response to a light breeze');
    const different=cue(0,null,2.21,false,36);
    assert(Math.abs(breeze.z-different.z)>.021,'Wind followed the actor instead of the hillside');
    const moving=cue(6.1,null,2.21,false,38);
    assert(moving.x<indoors.x-.095&&moving.y>indoors.y+.03,'Running did not lift the hem');
    assert(Math.abs(m.body.rotation.z)<.153,'Excessive forward bend');
    const braking=cue(0,null,2.21,true);
    assert(braking.distanceTo(moving)<.027,'Abrupt reset while braking');
    const rest=cue(0,null,2.21,true,64);
    assert(rest.distanceTo(indoors)<.007);
    if(id===0){
      // A following breeze must still move the point of the scarf.
      const lateral=[];
      for(let j=0;j<12;j++)lateral.push(cue(0,null,.74,false,12).z);
      assert(Math.max(...lateral)-Math.min(...lateral)>.041,'Free point frozen in an aligned breeze');
      for(const speed of [0,2.05,6.1]){
        for(let frame=0;frame<18;frame++){
          cue(speed,null,0,false,3);
          checkHands(m);checkHeel(m);
        }
      }
      cue(0,null,0,false,60);
    }
  }
  cue(0,{crouch:1});
  assert(m.body.position.y<standing-.10&&Math.abs(sole(m))<.009,'Anticipation needs ground contact');
  const backswing=m.limbs[0].arm.rotation.z;
  cue(0,{up:1});
  assert(sole(m)>.038&&m.limbs[0].arm.rotation.z-backswing>1,'No push-off');
  const tuck=m.limbs[1].shin.rotation.z;
  cue(0,{up:.4,fall:.6});
  cue(0,{fall:1});
  assert(m.limbs[1].shin.rotation.z>tuck+.24&&sole(m)<.033,'Feet did not prepare for contact');
  cue(0,{land:1});
  assert(m.body.position.y<standing-.1&&Math.abs(sole(m))<.009,'No absorption on landing');
  cue(0);
  assert(Math.abs(m.body.position.y-standing)<.01&&Math.abs(sole(m))<.009,'Did not return to rest');
  m.dispose();
}
console.log('Scarf OK · six rigs, head and shoulder anchors, wind, hands and heels, braking, launch, descent, landing');
