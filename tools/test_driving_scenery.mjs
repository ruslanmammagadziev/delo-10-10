// Exercise actual export packets, screen-door handoffs and car suspension.
// Run from game/ with node tools/test_driving_scenery.mjs.
import assert from 'node:assert/strict';
import {compileFunction} from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
const source=name=>read('js/village/'+name+'.js','utf8').replaceAll('\r\n','\n');
const packet=name=>gunzipSync(read('site/highland/'+name+'.kz'));
const data=name=>JSON.parse(packet(name));
const bytes=name=>{const b=packet(name);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const hooks={};
const paint=new Proxy({measureText:()=>({width:1})},{get:(o,k)=>o[k]??(()=>paint)});
const doc={createElement(){return {getContext:()=>paint}}};
for(const name of ['market_row','landscape','lantern_lane','skyline','circle_scene','drive_motion','special_cars']){
  const code=source(name).replace('return {woven,','return {screeAt(m){if(!scree)scree=stonePool();outcrop(m)},woven,')
    .replace('return {build,nearby,match,reject','return {cards,extras,build,nearby,match,reject');
  compileFunction(code,['window','document','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'],{filename:name})(hooks,doc,{},null);
}
const C=hooks.KubachiCircleScene,unpack=key=>C.parse(T,C.unpack(bytes(key))).geometries;
const atlas=data('atlas'),garage=atlas.garage;
garage.push(...hooks.KubachiSport.specs);
function world(){
  const scene=new T.Scene(),mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  return {scene,land:hooks.KubachiLandscape(T,scene,mat,{load(){}})};
}
const {land,scene}=world(),skyline=hooks.KubachiSkyline(T,scene,new Map(),land.ridge);
const high=source('highland');
const init=compileFunction('const {hypot,PI}=Math;'+high.slice(high.indexOf('  let lastDecorX='),high.indexOf('  const crowdContacts='))+
  'return {dress,batches,skipPlant};',['decor','decorMeshes','scenery','T','scene','plot','skyline','ground','KubachiLantern','KubachiMarketRow','window']);
const decor=new Map();
for(const name of ['7_7','7_6','6_7','6_6']){
  const [i,j]=name.split('_').map(Number),x=i*300-2050,z=j*300-2050;
  const g=new T.Group();g.position.set(x,0,z);scene.add(g);
  for(const [id,geo] of unpack('d'+name))g.add(new T.Mesh(geo,land.mats[id]));
  land.prepareTile(g,x,z);land.decorate(g,x,z);
  decor.set(name,data('p'+name));
}
const context=()=>init(decor,unpack('detail'),land,T,scene,{clear:()=>false},skyline,()=>0,hooks.KubachiLantern,hooks.KubachiMarketRow,hooks);
const {dress,batches,skipPlant}=context();
skyline.build(bytes('skyline'),atlas,skipPlant);
const trees=m=>{
  const result=new Map(),values=m.instanceMatrix.array;
  for(let i=0;i<m.count;i++){
    const [x,y,z]=values.slice(i*16+12,i*16+15);
    result.set([x,z].join(','),[x,z,y]);
  }
  return result;
};
let previous=new Map(),checked=0,handoffs=0;
for(let i=-174;i<=164;i+=7){
  const x=i,z=-67+17*Math.sin(i/79);
  dress(x,z);
  const batch=batches.get(1),now=trees(batch);
  for(const [id,[u,v]] of previous){
    if(Math.hypot(u-x,v-z)>23)continue;
    checked++;
    assert(now.has(id),'Approaching a tree lost the instance '+id+' from '+[x,z]);
  }
  const lookup=new Set([...skyline.cards.values()].filter(q=>q.mode===1));
  assert.equal(lookup.size,batch.geometry.attributes.lodPair.array.slice(0,batch.count).filter(Boolean).length);
  for(const {mesh,index} of lookup){
    const p=mesh.attributes.position;
    assert(now.has([p.getX(index),p.getZ(index)].join(',')),'Masked without matching instance');
    handoffs++;
  }
  previous=now;
}
assert(checked>12&&handoffs>48);
const orchard=[...skyline.extras.values()].flat().length;
assert(orchard>0);
console.log({stableInside23m:checked,matchedHandoffs:handoffs,orchard});
for(const key of [...decor.keys()].reverse()){const row=decor.get(key);decor.delete(key);decor.set(key,row)}
const other=context();
other.dress(162,-67+17*Math.sin(162/79));
assert.deepEqual(trees(other.batches.get(1)),previous,'Instance allocation depends on packet arrival order');
// Run the actual swept hull check with no nearby walls and no other actors.
// A rock must still be solid for a walker and lift tyres independently.
const X=53,Z=72;
const passAt=compileFunction(`
  const {sin,cos,hypot,abs}=Math,tiles=new Map(),focus=[],parkedCars=[];
  const estate=null,benches=null,KubachiSolids={check:()=>false};
  ${high.slice(high.indexOf('  function pass(p'),high.indexOf('  let lastCheck='))}
  return pass;`,['atlas','scenery','ground']);
function testRock(scale,speed,offset=-.33,slope=0){
  const {land}=world();
  const ground=(x,z)=>slope*(x-X);
  const matrix=new T.Matrix4().makeRotationZ(Math.atan(slope));
  matrix.scale(new T.Vector3(scale,scale,scale)).setPosition(X,0,Z);
  land.screeAt(matrix);
  const top=land.rockSurface(X,Z,-Infinity),pass=passAt(atlas,land,ground);
  assert(top>.2);
  if(scale>4){
    assert(top>.93);
    assert(land.tyreRise(X,Z,ground)>.92,'Tyre contact was clamped below the stone');
  }
  let total=0,peak=0,impacts=0,roll=0,pitch=0,delta=0,minSpeed=Infinity,compression=0;
  for(let car=0;car<garage.length;car++)for(const fps of [20,60,120]){
    const sign=speed<0?-1:1;
    const p={car,x:X-9*sign,z:Z+offset,a:0,speed};
    const game={ground,pass,scenery:land,ready:()=>true,atlas:{garage,routes:[]}};
    const motion=hooks.KubachiDriveMotion(game,p,()=>impacts++);
    motion.reset();
    let rise=0,first=false,last=false,prev=0;
    for(let i=0;i<fps*9;i++){
      motion.step(1/fps,sign,0);
      assert(Number.isFinite(p.chassis.y));
      const y=p.chassis.y-ground(p.x,p.z);
      if(p.onStone&&fps===60){
        // Project each hub into the rendered chassis frame. A large
        // transient offset would put a tyre through its arch.
        const [L,,,B,F,R,O]=garage[car].slice(1,8).map(i=>i/1000);
        const {pitch,roll,travel}=p.chassis;
        const q=new T.Quaternion().setFromEuler(new T.Euler(roll,0,pitch,'YXZ'));
        for(const axle of [0,1])for(const side of [-1,1]){
          const point=new T.Vector3(L*.5-O-axle*B,0,side*(axle?R:F)*.5).applyQuaternion(q);
          const x=p.x+point.x,z=p.z+point.z;
          const hub=(ground(x,z)+land.tyreRise(x,z,ground,true)-point.y-p.chassis.y-.009)/
            (Math.cos(pitch)*Math.cos(roll));
          compression=Math.max(compression,hub-travel);
        }
      }
      rise=Math.max(rise,y);delta=Math.max(delta,Math.abs(y-prev)*fps);prev=y;
      roll=Math.max(roll,Math.abs(p.chassis.roll));
      pitch=Math.max(pitch,Math.abs(p.chassis.pitch-Math.atan(slope)));
      first||=p.chassis.pitch-Math.atan(slope)>.01;
      last||=p.chassis.pitch-Math.atan(slope)<-.01;
      if(Math.abs(p.x-X)<4)minSpeed=Math.min(minSpeed,p.speed*sign);
      assert.equal(p.airY,undefined,'Unwanted loft on stone '+[car,fps,scale,p.x]);
      if((p.x-X)*sign>10)break;
    }
    assert(rise>.045,'Wheels did not rise '+[car,fps,scale,rise]);
    assert((p.x-X)*sign>9,'Stuck on stone '+[car,fps,p.x]);
    assert(Math.abs(p.chassis.y-ground(p.x,p.z))<.035,'Chassis remained raised');
    assert(first&&last,'Missing axle response '+[car,fps,scale,speed,offset]);
    peak=Math.max(peak,rise);total++;
  }
  assert.equal(impacts,0,'Stone caused impact damage');
  assert(compression<.022,'Wheel compressed through arch '+compression);
  assert(minSpeed>1,'Stalled on a stone');
  assert(roll<.49,'Excessive lateral tilt');
  if(scale>=4)assert(peak>.88,'Driving through the boulder');
  if(offset>.9)assert(roll>.059,'One-wheel contact did not tip the body');
  console.log({scale,speed,offset,slope,total,peak,roll,pitch,delta,minSpeed,compression,impacts});
}
testRock(1.44,5);
testRock(1.44,24);
testRock(4.5,5);
testRock(4.5,24);
testRock(4.5,-4);
testRock(2.32,0,1.1,.135);
testRock(2.32,17,-.33,-.184);
// Stopping at the crest or restarting from a save must not pin the hull
// in place. Cover both directions of travel and a steer off the crest.
{
  const {land}=world();
  land.screeAt(new T.Matrix4().makeScale(4.5,4.5,4.5).setPosition(X,0,Z));
  const ground=()=>0,pass=passAt(atlas,land,ground);
  for(let car=0;car<garage.length;car++)for(const dir of [-1,1]){
    const p={car,x:X,z:Z-.33,a:.42,speed:0};
    const motion=hooks.KubachiDriveMotion({ground,pass,scenery:land,ready:()=>true,atlas:{garage,routes:[]}},
      p,()=>assert.fail('Impact on restarting over a rock'));
    motion.reset();
    for(let i=0;i<36;i++)motion.step(1/30);
    const y=p.chassis.y;
    for(let i=0;i<24;i++)motion.step(1/30);
    assert(Math.abs(y-p.chassis.y)<.001&&p.speed===0&&y>.82,'Unstable at rest');
    for(let i=0;i<105;i++)motion.step(1/30,dir,i<22?.67:0);
    assert((p.x-X)*dir>7&&Math.abs(p.a-.42)>.03,'Cannot steer off rock '+[car,dir,p.x,p.a]);
    assert.equal(p.airY,undefined);
  }
  console.log('24/24 restarts from the crest, including reverse and steering');
}
