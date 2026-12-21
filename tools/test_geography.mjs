// Exercise the offline dataset, collision geometry and navigation without a GPU.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const window={requestIdleCallback:()=>{}};
const canvas=new Proxy({}, {get(_,key){
  if(key==='getImageData'||key==='createImageData')return (x,y,w,h)=>({data:new Uint8ClampedArray(4*(w||x)*(h||y))});
  return ()=>canvas;
}});
const sandbox={window,performance,atob, document:{createElement:()=>({getContext:()=>canvas})},
  Path2D:class{moveTo(){} lineTo(){} closePath(){}}, console};
for(const name of ['vendor/three.min','village/vkit','village/kombinat','village/kubachi','village/hotel','village/geo_landmarks','village/geodata','village/geo_model','village/street','village/geo_scene']){
  runInNewContext(readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8').replace('KUBACHI_STREET_DATA',()=>readFileSync(new URL('../art/kubachi/street.bin',import.meta.url)).toString('base64')),sandbox,{filename:name+'.js'});
}
const d=window.KubachiGeoData, m=window.KubachiSurvey(d);
assert.equal(d.houses.length,1562);
assert.equal(d.roads.length,231);
assert.equal(m.sites.length,14);
assert.equal(d.dem.length,221**2);
assert.equal(d.horizon.length,121**2);
assert(d.dem.every(h=>h>0&&h<4000));
for(const [i,[lat,lon]] of [[0,[42.0868136,47.6018977]],[5,[42.085239,47.582909]]]){
  const s=m.sites[i],[a,b]=m.ll(s.x,s.z);
  assert(Math.abs(lat-a)<.00001&&Math.abs(lon-b)<.00001);
}
for(const o of m.buildings){
  assert(o.lo<o.top&&o.p.length>=6&&o.p.length%2===0);
  assert(m.hit(o.p[0],o.p[1],.01));
}
assert(m.ground(142,341)<m.ground(0,0)-60);
assert(m.ground(-1571,175)>m.ground(0,0)+90);
const T=sandbox.THREE||window.THREE;
const world=window.KubachiLandscape(T,m,{neighbor:()=>({root:new T.Group(),anim:{update(){}}})});
for(const id of ['hotel','cafe','school','works','tower','spring']){
  const holder=world.scene.getObjectByName('map:'+id);
  assert(holder?.children[0]?.children.length>0,'Original '+id);
}
for(const id of ['cafe','tower'])assert(world.scene.getObjectByName('street:'+id));
world.contact(55,m.ground(55,23),23,1.4,true,0,12,1/60,false);
world.contact(54,m.ground(54,23),23,1.4,true,0,12,.08,false);
assert(world.scene.getObjectByName('wheel dust').visible);
world.contact(84,m.ground(84,84),84,.7,false,.92,0,.016,false);
world.contact(84,m.ground(84,84),84,.7,false,0,0,.016,false);
assert(!world.scene.getObjectByName('wheel dust').visible);
assert(!m.hit(-18,3,.12),'market lane must stay clear');
for(const id of ['market','harvest'])assert(!world.scene.getObjectByName('street:'+id));
assert(m.hit(53.65+1.93+1.26,33.92+.52-4.65,.1),'bistro');
assert(!m.hit(54.3,30,.24),'cafe door is clear');
assert(m.hit(80.9,86.9,.18),'terrace foot');
let checked=0;
const problems=new Set();
for(const site of m.sites){
  assert(!m.hit(site.u,site.v,.28),site.name+' spawn');
  for(const drive of [false,true]){
    const route=m.route(-6,14,site,drive);
    assert(route&&route.length>=2,site.name);
    for(let j=1;j<route.length;j++){
      const a=route[j-1],b=route[j],n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*8));
      for(let k=0;k<=n;k++){
        const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n;
        const o=m.hit(x,z,drive?.92:.28);
        if(o)problems.add([o.id,Math.round(o.x*10)/10,Math.round(o.z*10)/10,drive].join(' '));
        checked++;
      }
    }
  }
}
assert.deepEqual([...problems],[]);
for(const i of [0,5,7,3,0]){
  const {u,v}=m.sites[i];world.update(u,m.ground(u,v),v,.016);
  if(i===0)assert(world.scene.getObjectByName('kubachi:homes'));
  world.scene.traverseVisible(o=>{
    if(!o.geometry)return;
    const p=o.geometry.attributes.position;
    assert(p.array.every(Number.isFinite));
    const ix=o.geometry.index;
    if(ix)assert(ix.array.every(k=>k<p.count));
  });
}
console.log('Geography OK. 14 destinations, 28 routes, '+checked+' collision samples and 5 terrain loads.');
