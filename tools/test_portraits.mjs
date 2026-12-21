// Exercise the same quantised geometry and rigs as Telegram without a GPU.
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const ctx=vm.createContext({window:{},console,KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null});
for(const file of ['vendor/three.min','village/circle_scene','village/portrait']){
  vm.runInContext(read('js/'+file+'.js','utf8'),ctx);
}
const T=ctx.THREE,C=ctx.window.KubachiCircleScene;
function data(path){
  const b=gunzipSync(read('site/'+path+'.kz'));
  return C.parse(T,C.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));
}
const {geometries}=data('highland/people'),{animation}=data('circle/circle');
const studio=ctx.window.KubachiPortraits(T,geometries,{load:url=>{assert(read('site/'+url.split('?')[0]).length>512);return {}}});
const bones=Array.from({length:14},()=>new T.Object3D());
const checkRig=(m,look,grip)=>{
  m.root.updateMatrixWorld(true);
  const female=[0,1,3].includes(look);
  m.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
  for(const l of m.limbs){
    assert(l.palm.geometry===geometries.get((female?1:2)+(grip?2:0)), 'Wrong hand pose, style '+look+' grip '+grip);
    assert(l.hand.parent===l.arm);
    assert(l.wrist.parent===l.hand);
    assert(l.palm.parent===l.wrist);
    const wrist=l.wrist.getWorldPosition(new T.Vector3()),cuff=new T.Vector3();
    for(let j=0;j<24;j++){
      cuff.add(new T.Vector3().fromBufferAttribute(l.sleeve.geometry.attributes.position,j));
    }
    l.sleeve.localToWorld(cuff.multiplyScalar(1/24));
    assert(wrist.distanceTo(cuff)<.016,'Wrist came out of sleeve');
  }
};
for(let i=0;i<6;i++){
  const m=studio.person(i);
  checkRig(m,i,false);
  for(let f=0;f<52;f++){
    m.animate(1/30,f<16?1.7:6.1,f>=42?'jump':'');
    checkRig(m,i,f>=16);
  }
  let low=Infinity,high=-Infinity;
  for(let f=0;f<360;f+=5){
    const offset=[0,1,3].includes(i)?42:28;
    for(let k=0;k<14;k++){
      const j=(f*56+offset+k)*7;
      bones[k].position.fromArray(animation,j).multiplyScalar(.0005);
      bones[k].quaternion.fromArray(animation,j+3).normalize();
    }
    m.dance(bones,0,true,f/12);checkRig(m,i,false);
    const height=m.limbs[0].foot.getWorldPosition(new T.Vector3()).y;
    low=Math.min(low,height);high=Math.max(high,height);
    assert(Math.hypot(m.body.position.x,m.body.position.z)<.15,'Player left dance spot');
  }
  assert(high-low>.048,'Feet frozen during dance');
  for(let step=0;step<10;step++)m.animate(.05,0);checkRig(m,i,false);m.dispose();
}
console.log('Portraits OK · six rigs, wrists and cuffs, walk, run, jump, wedding and return');
