// Run with node tools/test_coachwork.mjs. Uses the shipped Telegram meshes.
// The canvas is stubbed. This exercises pose, clipping and camera transforms,
// including the rear-view budget, without requiring a browser or GPU.
import {strict as assert} from 'node:assert';
import {readFileSync as read} from 'node:fs';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
const require=createRequire(import.meta.url),T=require('../js/vendor/three.min.js');
const canvas=new Proxy({},{get:()=>()=>canvas});
let now=0;
Object.assign(globalThis,{
  window:globalThis,document:{createElement:()=>canvas},
  KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null,
  THREE:T,fflate:require('../js/vendor/fflate.min.js')
});
Object.defineProperty(globalThis,'performance',{value:{now:()=>now+=120}});
for(const name of ['circle_scene','gait','hands','portrait','panel_damage','crash','hood','bumpers','coachwork','special_cars'])require('../js/village/'+name+'.js');
const packed=name=>gunzipSync(read(new URL('../site/highland/'+name+'.kz',import.meta.url)));
function unpack(name){
  const b=packed(name),raw=KubachiCircleScene.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  return KubachiCircleScene.parse(T,raw).geometries;
}
const studio=KubachiPortraits(T,unpack('people'),canvas);
const garage=JSON.parse(packed('atlas')),cars=new Map(),scene=new T.Scene();
garage.garage.push(...KubachiSport.specs);
const mirrors=new Set();
let rider,passes=0;
const renderer={
  shadowMap:{autoUpdate:true},target:null,
  getRenderTarget(){return this.target},
  setRenderTarget(rt){this.target=rt},
  render(s,camera){
    assert.equal(s,scene);
    assert(camera.projectionMatrix.elements.every(Number.isFinite));
    assert(!this.shadowMap.autoUpdate,'Recursively rendered shadows in a rear-view pass');
    mirrors.add(this.target.texture.name);passes++;
  }
};
const vehicle=KubachiCoachwork(T,garage,cars,{
  ground:()=>0,person:(...args)=>rider=studio.person(...args),renderer,scene,camera:{position:{x:0,z:0}}
});
const probe=new T.Vector3(),toRim=new T.Matrix4(),tmp=[];
let triangles=0,clearance=Infinity,lowest=Infinity;
function verifyGrip(palm,column,radius,tube){
  const geo=palm.geometry,p=geo.attributes.position,ix=geo.index.array;
  assert(geo.attributes.normal.array.every(Number.isFinite));
  assert(palm.morphTargetInfluences.every(i=>i===0),'Running pose leaked onto the wheel');
  toRim.copy(column.matrixWorld).invert().multiply(palm.matrixWorld);
  const distance=pt=>Math.hypot(pt.x,Math.hypot(pt.y,pt.z)-radius)-tube;
  let nearest=Infinity;
  for(let i=0;i<p.count;i++){
    const v=tmp[i]??=new T.Vector3();
    nearest=Math.min(nearest,distance(v.fromBufferAttribute(p,i).applyMatrix4(toRim)));
  }
  // Convex finger edges can penetrate a curved rim even when the vertices
  // are clear. Sample every edge midpoint and triangle centre as well.
  for(let i=0;i<ix.length;i+=3){
    const a=tmp[ix[i]],b=tmp[ix[i+1]],c=tmp[ix[i+2]];
    nearest=Math.min(nearest,
      distance(probe.copy(a).lerp(b,.5)),
      distance(probe.copy(a).lerp(c,.5)),
      distance(probe.copy(c).lerp(b,.5)),
      distance(probe.copy(a).add(b).add(c).multiplyScalar(1/3)));
    triangles++;
  }
  assert(nearest>=0&&nearest<.007,'Unexpected palm-to-wheel clearance '+nearest);
  clearance=Math.min(nearest,clearance);
}
// Sample the rendered meshes, including the tilted upper arc and fingertips,
// in fascia space. A flat depth test at the hub misses the visor at full lock.
let visorGap=Infinity;
function verifySpacing(car,n,wheel,cam){
  const fascia=car.root.getObjectByName('Fascia '+n),gauge=car.root.getObjectByName('Speed '+n);
  const inverse=fascia.matrixWorld.clone().invert();
  const offAxis=n===7||n===11,axis=offAxis?'z':'x';
  const display=gauge.getWorldPosition(new T.Vector3());
  const limit=display.clone().applyMatrix4(inverse)[axis]-(offAxis?gauge.geometry.parameters.width*.5:0);
  let edge=-Infinity;
  for(const mesh of [wheel,...rider.limbs.map(l=>l.wrist.children[0])]){
    const transform=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)edge=Math.max(edge,probe.fromBufferAttribute(pos,i).applyMatrix4(transform)[axis]);
  }
  assert(limit-edge>.03,'Driver grip reaches speed display on '+n);
  if(!offAxis){
    const vertices=fascia.geometry.attributes.position;
    let visor=Infinity;
    for(let i=0;i<vertices.count;i++){
      const pt=probe.fromBufferAttribute(vertices,i);
      if(pt.y<-.03&&pt.y>-.15&&Math.abs(pt.z-wheel.parent.position.z)<.17)visor=Math.min(visor,pt.x);
    }
    assert(Number.isFinite(visor)&&visor-edge>.012,'Wheel or hand reaches visor on '+n);
    visorGap=Math.min(visorGap,visor-edge);
  }
  // Also catch a clear physical gap with a blocked sight line in the cabin.
  const dir=display.sub(cam.position);
  const ray=new T.Raycaster(cam.position,dir.clone().normalize(),0,dir.length()-.001);
  assert(!ray.intersectObjects([wheel,fascia],false).length,'Speed hidden on '+n+' at '+wheel.rotation.x);
}
let maxFittings=0;
function verifyCabin(car,n){
  const fascia=car.root.getObjectByName('Fascia '+n),wheel=car.root.getObjectByName('Steering '+n);
  assert(fascia&&wheel,'Missing interior tooling on '+n);
  let triangles=0;
  for(const m of [fascia,wheel]){
    const g=m.geometry;
    for(const k of ['position','normal','color'])assert(g.attributes[k].array.every(Number.isFinite));
    assert(g.index.array.every(i=>i<g.attributes.position.count));
    triangles+=g.index.count/3;
  }
  maxFittings=Math.max(maxFittings,triangles);
  return {fascia,wheel};
}
for(let n=0;n<garage.garage.length;n++){
  const cam=new T.PerspectiveCamera();
  if(n>=10){
    for(let look=0;look<6;look++){
      rider=studio.person(look,0,0);
      const special=KubachiSport(T,n,0,rider,vehicle.fitDriver,scene,()=>0);
      scene.add(special.root);
      const {wheel}=verifyCabin(special,n);
      if(!look){
        let lid=false;
        special.root.traverse(o=>{
          const g=o.geometry;
          if(!g?.attributes.position)return;
          assert(g.attributes.position.array.every(Number.isFinite),'Invalid coordinates '+n);
          if(g.attributes.coach?.array.includes(30))lid=true;
        });
        assert(lid,'Sports bonnet needs its own surface '+n);
      }
      for(const turn of [-1,0,1]){
        const p={turn,x:0,z:0,hour:13};
        special.animate(.5,9,'',.21,p);
        cam.aspect=turn?2.8:.55;
        special.cockpit(cam,p);special.root.updateMatrixWorld(true);
        verifySpacing(special,n,wheel,cam);
        assert(Math.abs(wheel.rotation.x-turn*.91)<.001);
        assert(cam.projectionMatrix.elements.every(Number.isFinite));
        for(const l of rider.limbs)verifyGrip(l.wrist.children[0],wheel.parent,.163,.02);
      }
      scene.remove(special.root);special.dispose();
    }
    continue;
  }
  const model=unpack('auto'+n);
  cars.set(n,model);
  const car=vehicle(n,0),{wheel,fascia}=verifyCabin(car,n);
  if(n!==7){
    for(const g of [model.get(1),model.get(2)]){
      assert.equal(g.attributes.coach.count,g.attributes.position.count);
      assert(g.index.array.every(i=>i<g.attributes.position.count),'Out of range fleet vertex '+n);
      assert(g.attributes.position.array.every(Number.isFinite));
      for(const k of g.groups)assert(k.start+k.count<=g.index.count);
    }
    const hull=model.get(1);
    assert.equal(hull.groups.length,3,'One glazing pass between solid groups');
    assert.equal(hull.groups.reduce((total,g)=>total+g.count,0),hull.index.count);
    assert(hull.index.count+4*model.get(2).index.count<160000*3,'Exterior triangle budget');
    if([2,6,8].includes(n)){
      const {position:p,coach}=hull.attributes;
      const [,length,width,height,base,,,offset]=garage.garage[n];
      assert.deepEqual([length,width,height,base,offset],{
        2:[4350,1680,1420,2492,860],6:[4890,1895,1690,2790,1080],8:[5475,2075,2285,2900,1020]
      }[n]);
      const lid=new T.Box3(),glass=new T.Box3();
      for(let i=0;i<p.count;i++){
        if(coach.getX(i)===30)lid.expandByPoint(probe.fromBufferAttribute(p,i));
        if(coach.getX(i)===5)glass.expandByPoint(probe.fromBufferAttribute(p,i));
      }
      const cowl={2:.95,6:1.055,8:1.91}[n];
      assert(Math.abs(lid.min.x-cowl)<.01&&lid.max.x>length/2000-.08,'Bonnet endpoints '+n);
      assert(glass.max.x>cowl-.08&&glass.min.z<-.66&&glass.max.z>.66,'Missing glazing '+n);
      if(n===8){
        let tyres=0;
        car.root.traverse(o=>{if(o.geometry===model.get(2))tyres++});
        assert.equal(tyres,6,'GAZ-2705 has twin rear wheels');
      }
    }
    if(n===0||n===1||n===3){
      const [,length,width,height,base,,,front]=garage.garage[n];
      const dimensions={
        0:[4145,1620,1435,2424,664,1057],
        1:[4122,1650,1402,2460,860,802],
        3:[3740,1680,1640,2200,705,835]
      };
      assert.deepEqual([length,width,height,base,front,length-base-front],dimensions[n]);
      const {position:p,coach}=hull.attributes,section=kind=>{
        const box=new T.Box3();
        for(let i=0;i<p.count;i++)if(coach.getX(i)===kind)box.expandByPoint(probe.fromBufferAttribute(p,i));
        return box;
      };
      const lid=section(30),glazing=section(5);
      if(n===1)assert(lid.min.x>.81&&lid.max.x>1.9&&lid.max.z>.61&&lid.min.y>=.69,'Samara lid lost its cowl or nose');
      assert(glazing.min.x< (n===0?-1.15:n===3?-1.5:-1.78)&&glazing.max.x>.74,'Missing hatch or windscreen');
      if(n!==1){
        assert(lid.min.x>.78&&lid.max.x>(n===3?1.67:1.83)&&lid.max.z>.63,'Incomplete hinged bonnet');
        assert(section(36).max.x>lid.min.x,'Detached hood detail');
      }
      const mesh=new T.Mesh(hull,new T.MeshBasicMaterial({side:T.DoubleSide}));
      const surfaces=(x,y,z,dx,dy,dz,far)=>{
        const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far);
        return ray.intersectObject(mesh,false).map(h=>coach.getX(h.face.a));
      };
      for(const sign of [-1,1]){
        if(n!==1){
          const high=n===3;
          for(const x of high?[.1,-.97]:[.19,-.51,-.732]){
            assert(surfaces(x,high?1.274:1.088,sign*1.3,0,0,-sign,.71).includes(5),'Side glass '+n+' at '+x);
          }
          const lamp=surfaces(2.38,high?.712:.676,sign*(high?.588:.494),-1,0,0,.8);
          assert(lamp.includes(9)&&!lamp.includes(30),'Headlight must remain fixed');
          assert(surfaces(-2.3,high?.815:.708,sign*(high?.693:.497),1,0,0,.7).includes(9),'Missing rear lamp');
          const hood=surfaces(high?1.24:1.36,1.71,sign*.373,0,-1,0,1);
          assert(hood.includes(30),'Missing moving bonnet top');
          for(const axle of [length/2-front,length/2-front-base]){
            const wall=surfaces(axle/1000,high?.88:.753,sign*1.31,0,0,-sign,.6);
            assert(wall.includes(0),'Open fender over axle '+axle);
          }
          continue;
        }
        for(const x of [.12,-.62,-1.27]){
          assert(surfaces(x,1.062,sign*1.3,0,0,-sign,.62).includes(5),'Missing Samara side light '+x);
        }
        for(const x of [1.644,1.652,1.666]){
          assert(surfaces(x,.712,sign*1.2,0,0,-sign,.53).includes(0),'Hole in Samara fender '+x);
        }
        assert(surfaces(-2.3,.72,sign*.527,1,0,0,.45).includes(9),'Samara rear lamp');
        assert(surfaces(2.4,.67,sign*.692,-1,0,0,.7).includes(9),'Samara indicator');
      }
      mesh.material.dispose();
    }
    if(n===4){
      // C-pillar joint and the return below the tail light were open on one side.
      const mesh=new T.Mesh(hull,new T.MeshBasicMaterial({side:T.DoubleSide}));
      for(const sign of [-1,1])for(const [x,y] of [[-1.18,1.125],[-2.035,.87]]){
        const ray=new T.Raycaster(new T.Vector3(x,y,sign*2),new T.Vector3(0,0,-sign),0,1.2);
        assert(ray.intersectObject(mesh,false).some(h=>hull.attributes.coach.getX(h.face.a)===0),
          'Open Camry body joint on side '+sign+' at '+x);
      }
      mesh.material.dispose();
    }
  }
  if(n===7){
    assert.deepEqual(garage.garage[n].slice(0,5),['UAZ-469',4025,1785,2015,2380]);
    const patrol=vehicle(n,0,true),body=c=>c.root.children[0].children[0];
    assert.equal(body(car).geometry,model.get(1));
    assert.equal(body(patrol).geometry,model.get(3));
    const kinds=id=>model.get(id).attributes.coach.array;
    for(const id of [1,3]){
      assert(kinds(id).includes(30),'469 bonnet must lift independently');
      assert.equal(kinds(id).includes(35),id===1,'Canvas belongs on the civilian 469');
      assert(kinds(id).includes(5),'Missing window glass');
    }
    assert(kinds(3).filter(k=>k===5).length>kinds(1).filter(k=>k===5).length,'Patrol quarter windows');
    patrol.animate(.016,9,'',.5,{pid:'patrol',x:45,z:3,turn:0,look:2});
    patrol.animate(.016,9,'',.5,{pid:'patrol',x:5,z:3,turn:0,look:2});
    assert.equal(body(patrol).geometry,model.get(3),'Road LOD must restore the hardtop');
    patrol.dispose();
  }
  const column=car.root.children[0].children.find(o=>o.isGroup&&Math.abs(o.rotation.z+.314)<.001);
  const radius=[0,3,7,8,9].includes(n)?.18:.169,tube=[0,3,7].includes(n)?.016:.0205;
  assert(column);
  // All cast spokes must meet the rolled edge, including the forked rims.
  const tyre=model.get(2),attr=tyre.attributes;
  const tips=new Map();
  let tread=0,outer=0;
  for(let j=0;j<attr.position.count;j++){
    const x=attr.position.getX(j),y=attr.position.getY(j),r=Math.hypot(x,y);
    const type=attr.coach.getX(j);
    if(type===10)tread=Math.max(tread,r);
    if(type===32)outer=Math.max(outer,r);
    if(type===31){
      const side=Math.sign(attr.position.getZ(j));
      tips.set(side,Math.max(tips.get(side)||0,r));
    }
  }
  if([2,4,5,6,9].includes(n)){
    assert.equal(tips.size,2);
    // Rolled stock is 18 mm wide from the inner face to the outside lip.
    for(const r of tips.values())assert(r>=outer-.018&&r<=outer,'Rim gap on vehicle '+n);
  }
  assert(Math.abs(tread-garage.garage[n][8]*.001)<.002,'Incorrect tyre radius');
  scene.add(car.root);
  const start=passes;
  for(let look=0;look<6;look++)for(const turn of [-1,0,1]){
    car.animate(.5,9,'',.21,{x:0,z:0,look,turn});
    car.root.updateMatrixWorld(true);
    rider.root.traverseVisible(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        probe.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        lowest=Math.min(lowest,probe.y);
      }
    });
    assert(lowest>.27,'A visible driver mesh crossed the floor on '+n+' / '+look);
    for(const l of rider.limbs)assert(!l.thigh.visible&&!l.shin.visible&&!l.foot.visible);
    cam.aspect=turn?2.8:.55;
    car.cockpit(cam,{hour:6.75});
    car.root.updateMatrixWorld(true);
    verifySpacing(car,n,wheel,cam);
    assert(wheel.visible&&fascia.visible);
    assert(Math.abs(wheel.rotation.x-turn*.91)<.011);
    for(const l of rider.limbs)verifyGrip(l.wrist.children[0],column,radius,tube);
    assert.equal(renderer.target,null);
    assert(renderer.shadowMap.autoUpdate);
  }
  assert(passes-start>0&&passes-start<=Math.ceil(18/4),'Exceeded mirror budget');
  const masked={x:0,z:0,look:5,hero:5,turn:0};
  car.animate(.016,0,'',.51,masked);
  assert(rider.head.children.length>1&&rider.head.children[1].visible,'Missing Paltar mask in '+n);
  const paltar=rider;
  car.animate(.016,0,'',.52,masked);
  assert.equal(paltar,rider);
  car.animate(.016,0,'',.53,{...masked,hero:0});
  assert.notEqual(paltar,rider,'Same base look must not reuse a masked driver');
  const before=passes;
  for(let k=0;k<70;k++)car.animate(.016,9,'',.5,{pid:'lane',x:k,z:0,turn:.5,look:2});
  assert.equal(passes,before,'Rendered rear views outside cockpit');
  assert(!rider.root.visible,'Distant traffic still draws the detailed driver');
  assert(!wheel.visible&&!fascia.visible,'Distant traffic still draws detailed interior');
  car.root.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.computeBoundingBox();
    assert(Number.isFinite(o.geometry.boundingBox.max.x));
  });
  scene.remove(car.root);car.dispose();
}
assert.equal(mirrors.size,3);
console.log('Fleet OK · '+garage.garage.length+' vehicles × 6 drivers × 3 turns · '+triangles+
  ' hand triangles sampled · minimum rim clearance '+(clearance*1000).toFixed(2)+
  ' mm · minimum visor gap '+(visorGap*1000).toFixed(1)+' mm · lowest visible driver point '+lowest.toFixed(3)+' m · 3 rear views · '+maxFittings+' triangles in largest cabin casting');
