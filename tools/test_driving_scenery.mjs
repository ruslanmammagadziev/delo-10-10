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
  'return {dress,batches,skipPlant};',['decor','decorMeshes','scenery','T','scene','plot','skyline','ground','KubachiLantern','KubachiMarketRow']);
const decor=new Map();
for(const name of ['7_7','7_6','6_7','6_6']){
  const [i,j]=name.split('_').map(Number),x=i*300-2050,z=j*300-2050;
  const g=new T.Group();g.position.set(x,0,z);scene.add(g);
  for(const [id,geo] of unpack('d'+name))g.add(new T.Mesh(geo,land.mats[id]));
  land.prepareTile(g,x,z);land.decorate(g,x,z);
  decor.set(name,data('p'+name));
}
const context=()=>init(decor,unpack('detail'),land,T,scene,{clear:()=>false},skyline,()=>0,hooks.KubachiLantern,hooks.KubachiMarketRow);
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
const ground=()=>0;
function testRock(scale,high=false,speed=5){
  const {land}=world();
  land.screeAt(new T.Matrix4().makeScale(scale,scale,scale));
  const top=land.rockSurface(0,0,-Infinity);
  assert(top>(high?.9:.29));
  if(high){
    // A tile reload while stopped already overlaps the bumper. Moving
    // out must be possible without permitting a drive through the peak.
    let verified=0;
    for(let i=-120;i<=120;i++){
      const x=i*.025;
      if(land.rockSurface(x,0,0)>.6&&land.rockSurface(x-.02,0,0)>land.rockSurface(x,0,0)+.001){
        assert(land.blocksRock(x,0,1,0,0,null,ground,0,0));
        assert(!land.blocksRock(x,0,1,0,0,null,ground,0,0,.02,0));
        assert(land.blocksRock(x-.02,0,1,0,0,null,ground,0,0,-.02,0));
        verified++;
      }
    }
    assert(verified>5);
  }
  let total=0,peak=0,impacts=0;
  for(let car=0;car<garage.length;car++)for(const fps of [20,60,120]){
    const p={car,x:-8,z:-.33,a:0,speed},w=garage[car][2]/2000,l=garage[car][1]/2000;
    const pass=(c,x,z)=>{
      const count=Math.ceil(l/w)*2;
      for(let j=0;j<=count;j++)if(land.blocksRock(x+(l-w*.54)*(2*j/count-1),z,1,0,w,c.airY,ground,0,car,x-c.x,z-c.z))return false;
      return true;
    };
    const game={ground,pass,scenery:land,ready:()=>true,atlas:{garage,routes:[]}};
    const motion=hooks.KubachiDriveMotion(game,p,()=>impacts++);
    motion.reset();
    let rise=0;
    for(let i=0;i<fps*3;i++){
      motion.step(1/fps,1,0);
      assert(Number.isFinite(p.chassis.y));
      rise=Math.max(rise,p.chassis.y);
      if(!high)assert.equal(p.airY,undefined,'Unwanted loft on stone '+[car,fps]);
    }
    if(!high){
      assert(rise>.06,'Wheels did not rise '+[car,fps,rise]);
      assert(p.x>4,'Stuck on stone '+[car,fps,p.x]);
      assert(Math.abs(p.chassis.y)<.03,'Chassis remained raised');
    }else{
      assert(p.x<0,'Large boulder was not solid '+[car,fps,p.x,p.z,p.a,p.speed,p.airY]);
      const stopped=p.x;
      for(let i=0;i<fps*2;i++)motion.step(1/fps,-1,0);
      assert(p.x<stopped-1,'No reversing away from a boulder '+[car,fps,p.x]);
    }
    peak=Math.max(peak,rise);total++;
  }
  if(!high)assert.equal(impacts,0,'Low stone caused a wall impact');
  console.log({scale,speed,top,total,peak,impacts});
}
testRock(1.44);
testRock(1.44,false,24);
testRock(4.5,true);
