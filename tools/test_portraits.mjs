// Exercise the same quantised geometry and rigs as Telegram without a GPU.
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const ctx=vm.createContext({window:{},console,KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null});
for(const file of ['vendor/three.min','village/circle_scene','village/gait','village/hands','village/portrait']){
  vm.runInContext(read('js/'+file+'.js','utf8'),ctx);
}
const T=ctx.THREE,C=ctx.window.KubachiCircleScene;
function data(path){
  const b=gunzipSync(read('site/'+path+'.kz'));
  return C.parse(T,C.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));
}
const {geometries}=data('highland/people'),{animation}=data('circle/circle');
const studio=ctx.window.KubachiPortraits(T,geometries,{load:url=>{assert(read('site/'+url.split('?')[0]).length>512);return {}}});
for(const track of ctx.window.KubachiGait){
  assert.equal(track.length,48);
  assert(track.every(sample=>sample.length===21&&sample.every(Number.isFinite)));
}
for(let i=0;i<6;i++){
  const mesh=geometries.get(130+i),mat=studio.audience(i,mesh);
  assert(mesh.index.count<=1500*3&&mesh.attributes.uv.count===mesh.attributes.position.count);
  assert(mat.map,'No audience albedo');
}
// Exercise the uniform switches on the shared materials in non-sorted order.
for(let i=0;i<6;i++){
  const scene=new T.Group(),guest=studio.head(scene,i);
  const face=guest.root.children[0].children[0];
  // Opposite UV edges must occupy identical positions. Separate texture
  // coordinates are intentional and must not be averaged across the charts.
  const attrs=face.geometry.attributes, border=new Map(),unpaired=new Map();
  const idx=face.geometry.index.array;
  for(let j=0;j<idx.length;j++){
    const a=idx[j],b=idx[j%3===2?j-2:j+1];
    if(!unpaired.delete(b*65536+a))unpaired.set(a*65536+b,a);
  }
  for(const j of unpaired.values()){
    const key=[attrs.position.getX(j),attrs.position.getY(j),attrs.position.getZ(j)].join('/');
    if(!border.has(key))border.set(key,[]);
    border.get(key).push(j);
  }
  const joined=[...border.values()].filter(ids=>ids.length>1);
  assert.equal(joined.filter(ids=>ids.length===2).length,130,'Open scalp or jaw split on head '+i);
  assert.equal(joined.filter(ids=>ids.length===4).length,1,'Missing four-way join at nape');
  for(const points of joined){
    const texels=new Set(),directions=new Set();
    for(const j of points){
      texels.add([attrs.uv.getX(j),attrs.uv.getY(j)].join('/'));
      directions.add([attrs.normal.getX(j),attrs.normal.getY(j),attrs.normal.getZ(j)].join('/'));
    }
    assert(texels.size>=2,'Lost texture seam on head '+i);
    assert.equal(directions.size,1,'Mismatched shading across seam on head '+i);
  }
  const forms=new Set();
  for(const look of [0,3,2,1,4,5,0]){
    guest.identify(look);face.onBeforeRender();guest.iris.onBeforeRender();
    forms.add(face.material.uniforms.traits.value.toArray().join(':'));
    const pigment=guest.iris.material.uniforms.pigment.value;
    assert(pigment.r<.41&&pigment.g>.54*pigment.r,'Eye colour out of range');
    guest.root.traverse(o=>{if(o.material)assert(o.geometry?.attributes.position?.count>0)});
  }
  assert.equal(forms.size,6,'Missing guest variations');
}
const bones=Array.from({length:14},()=>new T.Object3D());
// Shoot through the two moving calf axes. The panel should stay outside
// the boots even on sideways steps. Exclude the uncovered part below the hem.
function checkSkirt(m,frame,running=false){
  const gown=m.body.children.find(o=>o.userData.rest?.length===81*41*3);
  assert(gown,'Missing skirt');
  const ray=new T.Raycaster(),inv=new T.Matrix4().copy(m.body.matrixWorld).invert();
  const contour=gown.geometry.attributes.position;
  function hemAt(x,z){
    // Intersection of the radial plane and the lowest row of the moving
    // skirt. Interpolate at the same azimuth used by the clearance ray.
    let outer=-Infinity,edge;
    for(let j=0;j<80;j++){
      const x0=contour.getX(j),z0=contour.getZ(j),x1=contour.getX(j+1),z1=contour.getZ(j+1);
      const a=x0*z-z0*x,b=x1*z-z1*x;
      if(a*b>0||a===b)continue;
      const t=a/(a-b),along=(x0+t*(x1-x0))*x+(z0+t*(z1-z0))*z;
      if(along>0&&along>outer){
        edge=contour.getY(j)*(1-t)+t*contour.getY(j+1);
        outer=along;
      }
    }
    return edge;
  }
  for(const {shin,foot} of m.limbs){
    if(running){
      const toe=new T.Vector3(.153,-.026,0).applyMatrix4(foot.matrixWorld).applyMatrix4(inv);
      if(toe.x>.355){
        const edge=hemAt(toe.x,toe.z);
        assert(Number.isFinite(edge)&&edge>toe.y,'Toe higher than the hem at frame '+frame+' by '+(toe.y-edge));
      }
    }
    for(const h of [-.21,-.25,-.29,-.325,-.354]){
      const target=new T.Vector3(0,h,0).applyMatrix4(shin.matrixWorld);
      const local=target.clone().applyMatrix4(inv);
      if(running&&local.x<.075)continue;
      const hem=hemAt(local.x,local.z);
      if(hem==null&&local.y<-.695)continue;
      assert(Number.isFinite(hem),'Missing hem at frame '+frame);
      if(local.y<hem+.005)continue;
      const origin=new T.Vector3(0,local.y,0).applyMatrix4(m.body.matrixWorld);
      const axis=target.clone().sub(origin),length=axis.length();
      ray.set(origin,axis.normalize());
      const hit=ray.intersectObject(gown,false)[0];
      assert(hit&&hit.distance>length+.039,
        'Boot outside dress at frame '+frame+', height '+h+', gap '+(hit?.distance-length));
    }
  }
}
const checkRig=(m,look,grip)=>{
  m.root.updateMatrixWorld(true);
  const female=[0,1,3].includes(look);
  m.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
  for(const l of m.limbs){
    assert(l.palm.geometry===geometries.get(female?1:2),'Wrong anatomical base');
    assert(l.palm.morphTargetInfluences.every(x=>x>=0&&x<=1));
    if(grip)assert(l.palm.morphTargetInfluences[0]>.5,'Missing hand curl');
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
const cast=ctx.window.KubachiHeroes;
assert.equal(cast.length,6);
const rigs=Array.from({length:6},(_,i)=>[i,0]);
for(let hero=1;hero<cast.length;hero++){
  const icon=read('site/highland/studio/hero'+hero+'.webp');
  assert.equal(icon.toString('ascii',8,12),'WEBP');
  rigs.push([cast[hero].look,hero]);
}
for(const [i,hero] of rigs){
  const m=studio.person(i,0,hero);
  checkRig(m,i,false);
  for(let f=0;f<52;f++){
    m.animate(1/30,f<16?1.7:6.1,f>=42?'jump':'');
    checkRig(m,i,f>=30&&f<42);
    if(i===0&&f>=16&&f<42)checkSkirt(m,f,true);
  }
  // The legs must reset after the festival and at least one sole must be
  // planted throughout a walking cycle. A running stride has a flight phase.
  let low=Infinity,high=-Infinity;
  for(let f=0;f<360;f+=5){
    const offset=[0,1,3].includes(i)?42:28;
    for(let k=0;k<14;k++){
      const j=(f*56+offset+k)*7;
      bones[k].position.fromArray(animation,j).multiplyScalar(.0005);
      bones[k].quaternion.fromArray(animation,j+3).normalize();
    }
    m.dance(bones,0,true,f/12);checkRig(m,i,false);
    if(i===0)checkSkirt(m,f);
    const height=m.limbs[0].foot.getWorldPosition(new T.Vector3()).y;
    low=Math.min(low,height);high=Math.max(high,height);
    assert(Math.hypot(m.body.position.x,m.body.position.z)<.15,'Player left dance spot');
  }
  assert(high-low>.048,'Feet frozen during dance');
  for(let step=0;step<10;step++)m.animate(.05,0);checkRig(m,i,false);
  if(i===0||i===2){
    const pt=new T.Vector3();
    for(const speed of [2.05,6.1]){
      let flight=0,plant=0;
      for(let f=0;f<70;f++){
        m.animate(1/60,speed);m.root.updateMatrixWorld(true);
        if(f<19)continue;
        let soleY=Infinity;
        for(const {foot} of m.limbs){
          const shoe=foot.children[0],vertices=shoe.geometry.attributes.position;
          for(let k=0;k<vertices.count;k+=2)
            soleY=Math.min(soleY,pt.fromBufferAttribute(vertices,k).applyMatrix4(shoe.matrixWorld).y);
        }
        assert(soleY>-.013&&soleY<.171,'Sole left its expected range');
        if(soleY>.027)flight++;
        if(soleY<.009)plant++;
      }
      if(speed<3)assert.equal(flight,0,'Walk became a jog');
      else assert(flight>=8&&plant>=8,'Run needs both push off and flight phases');
    }
  }
  m.dispose();
}
console.log('Portraits OK · six base rigs, five heroes, wrists and cuffs, walk, run, jump, wedding and return');
