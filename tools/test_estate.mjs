// Sample the actual hillside parcel in metres. Tests run without WebGL.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
const hooks={};
for(const file of ['circle_scene','fruit','family_estate','estate_site']){
  const path='js/village/'+file+'.js';
  vm.compileFunction(read(path,'utf8'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'],{filename:path})(hooks,{},null);
}
const {KubachiEstate:build,KubachiPlot:plot,KubachiCircleScene:C}=hooks;
const raw=gunzipSync(read('site/highland/rooms.kz'));
const rooms=C.parse(T,C.unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))).geometries;
const samples=new Set();
const loader={load(path,accept){
  const url=path.split('?')[0];
  assert.equal(read('site/'+url).toString('ascii',8,12),'WEBP');
  samples.add(url);accept(new T.Texture());
}};
const scene=new T.Scene(),estate=build(T,scene,{...plot,rooms,loader});
assert(samples.has('highland/scape/herbarium.webp'));
assert(estate.root.getObjectByName('Нижний двор').visible);
// No basement glass is mapped to the inhabited floor. Every upstairs
// casement looks inward on its own side (including the recessed front bay).
assert.equal(estate.windows.length,16);
assert.deepEqual([...new Set(estate.windows.map(w=>w.room))].sort(),[0,2,3,4,5,6,7]);
for(const w of estate.windows){
  assert(w.y>1.8&&w.y<2.1&&w.w>1&&w.h>1.6);
  const nx=Math.sin(w.angle),nz=Math.cos(w.angle);
  if(w.room===0)assert(nx>.99&&w.x<0&&w.z>0,'Porch window must face the balcony');
  else assert((w.x+1)*nx+(w.z+6)*nz>4,'inverted pane');
  const x=w.ix-nx*w.cut,z=w.iz-nz*w.cut;
  assert(x>-7.8&&x<10.7&&z>-13.28&&z<0,'viewpoint must clip into the house');
}
const localSoil=(x,z)=>build.grade(x,z,-5.62-.45*x);
let triangles=0;
estate.root.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry;assert(g.index.count%3===0);
  const {position,normal,color}=g.attributes;
  assert(position.count===normal.count&&position.count===color.count);
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  assert(g.index.array.every(i=>i>=0&&i<position.count));
  triangles+=g.index.count/3;
});
assert(triangles<105000,'Estate exceeds close camera triangle target');
function test(x,z,r=.233,feet){
  const pt=estate.point(x,z),height=(feet==null?null:estate.level(pt.x,pt.z,feet+.293,false))??estate.surface(pt.x,pt.z)??plot.y+localSoil(x,z);
  const [u,v]=estate.local(pt.x,pt.z);
  assert(Math.hypot(u-x,v-z)<1e-6,'Rotation mismatch');
  return {height,blocked:estate.barrier(pt.x,pt.z,r,height)};
}
function route(a,b,start){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.074);let prev=start;
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;
    const {height,blocked}=test(x,z,.233,prev);
    assert(!blocked,'Blocked at '+[x,z]);
    if(prev!=null)assert(Math.abs(height-prev)<.23,'Excess step at '+[x,z]);
    prev=height;
  }
}
// Independent entrances from the same street. No door on the spiral.
// The west boundary now runs along the public road. Go around to the entry.
for(let z=-7.5;z<12;z+=.11)assert(test(-8.77,z).blocked,'Hole in the stone fence at '+z);
route([-8.05,13.31],[-4.25,13.31]);
const throughGate=[[-4.25,13.31],[-4.25,11.27],[-7.876,11.27],[-7.876,8.51],[-4.25,6.53],[-4.25,2.237]];
for(const path of [throughGate,throughGate.slice().reverse()])for(let i=1;i<path.length;i++)route(path[i-1],path[i]);
route([-2.72,13.31],[-2.72,12.2]);
route([8.42,-.85],[7.625,-6.43]);
route([9.705,-.945],[9.41,-11.36]);route([9.41,-11.36],[6.88,-11.36]);
route([6.88,-11.36],[6.88,-1.25]);
assert(test(5.82,-10.68).blocked&&test(6.06,-10.68).blocked,'Gap behind extended side wall');
const fixed=estate.root.getObjectByName('gardenFixed');
estate.root.updateMatrixWorld(true);
const fixedPose=fixed.matrixWorld.clone();
const passer={...estate.point(2.52,10.47),car:-1,footY:plot.y-5.1};
const leaf=estate.root.getObjectByName('gardenGate');
estate.update(passer,.05);
assert.equal(estate.handle(passer,plot.a-Math.PI/2),'Потянуть ручку');
assert.equal(estate.handle(passer,plot.a),'Калитка слева');
assert.equal(leaf.rotation.y,Math.PI/2);
assert(test(2.52,8.52,.2,passer.footY).blocked);
assert(estate.pull(passer));
for(let j=0;j<20;j++)estate.update(passer,.08);
assert(Math.abs(leaf.rotation.y)<.04);
assert(!test(2.52,8.52,.2,passer.footY).blocked);
estate.root.updateMatrixWorld(true);
assert(fixedPose.equals(fixed.matrixWorld),'Fixed garden panel moved');
for(const x of [3.11,3.56,4.17])assert(test(x,8.52,.2,passer.footY).blocked,'Fixed garden panel is passable');
assert(test(1.976,9.32,.2,passer.footY).blocked,'Cannot cross the open leaf');
assert(leaf.position.z+Math.cos(leaf.rotation.y)>9.5,'Leaf must swing out towards the landing');
route([-.18,10.47],[2.52,10.47],plot.y-5.1);
route([2.52,10.47],[2.52,7.08]);route([2.52,7.08],[1.37,4.75]);route([1.37,4.75],[1.169,1.78]);
assert(!test(1.27,10.47).blocked,'Old gate remains');
assert(!test(6.05,7.87).blocked,'Old niche remains');
assert(!test(6.874,4.431).blocked,'Obsolete round well still blocks the garden');
for(const key of ['home','parking','porch','terrace','well','gate','beds','byre','orchard']){
  const [x,z]=plot.points[key];
  assert(!test(...plot.local(x,z),key==='parking'?.945:.235).blocked,key);
}
for(const p of [[1.75,-3.7],[-4.25,-.02],[-5.574,3.176],[6.05,8.54],[-.307,1.78],[11.04,-4.83],[9.26,-11.83],[7.57,8.54],[4.24,8.54],[4.33,10.61],[5.852,10.65],[1.27,8.52],[6.35,11.61],[-5.32,12.12],[-1.68,12.12],[-3.31,3.082],[-3.71,11.52],[-5.73,10.61],[-3.86,17.1],[8.65,-.519]])assert(test(...p).blocked,'Allowed crossing at '+p);
for(const p of [[6.84,10.61],[8.91,10.32],[12.08,4.82],[4.666,13.717]])assert(test(...p).blocked,'Walked through a tree at '+p);
assert.equal(test(-4.25,2.237).height,plot.y);
// The window is still upstairs. The separate walk under it must work
// without climbing the main flight or passing through either stone jamb.
const lowerRoute=[[-6.62,5.4],[-7.087,3.1],[-7.087,-3.86],[-4.43,-3.86],[-4.43,-6.8],[-3.14,-7.47]];
const firstDoor=estate.root.getObjectByName('firstDoor');
const closed=Math.PI/2;
assert.equal(firstDoor.rotation.y,closed);
assert(test(-4.43,-5.016).blocked,'Closed door cannot be crossed');
const belowPorch={...estate.point(-7.09,-3.66),footY:plot.y-2.47,car:-1,remote:true};
for(let i=0;i<10;i++)estate.update(passer,.05,[belowPorch]);
assert.equal(firstDoor.rotation.y,closed,'Bottom step must not open the door');
route([-7.09,-3.91],[-2.63,-3.91]);
const inHall={...belowPorch,...estate.point(-4.55,-3.93)};
for(let i=0;i<10;i++)estate.update(passer,.05,[inHall]);
assert.equal(firstDoor.rotation.y,Math.PI,'Friend in the corridor cannot open the door');
assert(test(-5.06,-5.9).blocked,'Open door is not solid');
for(const p of [lowerRoute,lowerRoute.slice().reverse()])for(let j=1;j<p.length;j++)route(p[j-1],p[j]);
for(let i=0;i<42;i++)estate.update(passer,.05,[{...inHall,inside:21}]);
assert.equal(firstDoor.rotation.y,closed,'Upstairs visitor holds the lower door');
for(let i=0;i<10;i++)estate.update({...belowPorch,...estate.point(-4.22,-6.9)},.05);
assert(!test(-4.43,-5.016).blocked,'Door does not open from the room');
for(const [x,z] of [[-7.83,-1.13],[-6.27,-1.12],[-5.68,-.67],[-6.196,-2.69],[-7.915,-3.67],[-7.03,-4.74],[-3.45,-1.47],[-2.28,-2.7],[-2.29,-3.86],[-5.58,-4.78],[-3.18,-4.78],[-4.37,-3.12],[-6.01,-6.65],[-4.15,-8.32]]){
  assert(test(x,z).blocked,'Missing first floor wall at '+[x,z]);
}
const lintel=estate.point(-7.08,-1.22);
assert(estate.barrier(lintel.x,lintel.z,.18,plot.y+1),'Window above passage must remain solid');
assert(estate.level(lintel.x,lintel.z,plot.y-1,true)<plot.y+.72);
assert(Math.abs(test(-4.3,-6.28).height-plot.y+2.47)<1e-5);
// The roadside opening is beside the grey panels, independent of both.
for(const x of [-3.134,-2.72,-2.447])route([x,13.12],[x,12.21]);
for(let x=-1.84;x<6.42;x+=.08){
  const q=estate.point(x,12.12);
  for(const y of [-5.1,-3.1,-1.53,-.42])assert(estate.barrier(q.x,q.z,.21,plot.y+y),'Gap to street at '+[x,y]);
}
for(const r of [1.991,2.36,2.736]){
  let previous=-1.53,steps=0;
  for(let j=0;j<=179;j++){
    const a=(j+.5)*Math.PI/360,x=-.36-r*Math.cos(a),z=12.215-r*Math.sin(a);
    const q=estate.point(x,z),h=estate.surface(q.x,q.z)-plot.y;
    assert(!test(x,z).blocked&&previous-h<.22&&previous>=h-1e-6);
    if(previous-h>.1)steps++;
    assert.equal(estate.level(q.x,q.z,plot.y-6,false),plot.y+h,'Tread is hollow');
    assert.equal(estate.level(q.x,q.z,plot.y+h,true),Infinity,'Second flight overhead');
    previous=h;
  }
  assert(steps===18&&Math.abs(previous+5.1)<.002);
}
assert(test(-3.557,12.12).blocked&&test(-1.82,12.12).blocked);
for(const [i,pos] of plot.orchardArrivals.entries()){
  const [x,z]=plot.local(...pos);
  const [X,Z,a]=pos;
  for(let back=.92;back<4;back+=.28){
    assert(!estate.inBranches(X-back*Math.cos(a),Z-back*Math.sin(a)),'Orchard arrival camera in a tree');
  }
  assert(!test(x,z).blocked&&Math.hypot(x-plot.layout.teaX,z-plot.layout.teaZ)<5);
  for(const prev of plot.orchardArrivals.slice(0,i))assert(Math.hypot(prev[0]-pos[0],prev[1]-pos[1])>1);
}
for(const z of [.78,2.31,5.23,7.52])route([9.86,z],[11.25,z]);
route([10,7.52],[12.58,6.38]);
route([12.58,6.38],[14.51,3.739]);
assert(test(14.52,2.08).blocked&&test(13.53,2.08).blocked&&test(15.51,2.08).blocked);
for(const shared of [false,true]){
  const config={orchard:{samovar:true,runner:true,garland:false}};
  estate.update({...plot,...(shared?{yardFarm:config}:{farm:config})});
  for(const [id,on] of Object.entries(config.orchard))assert.equal(estate.root.getObjectByName(id).visible,on,id);
}
assert(test(-6.84,1.04).height<plot.y-1.4,'Porch continues in front of recessed window');
assert.equal(test(8.42,-.85).height,plot.y);
for(let u=-6;u<=5.99;u+=.35){
  assert(localSoil(u,-12.22)<-2.41,'Ground covers lower rear window at '+u);
}
for(const [u,v] of [[-10.01,6.5],[30.25,2.83],[0,24.8],[.5,-16.1]]){
  assert.equal(build.grade(u,v,-3.12),-3.12,'Outside terrain changed');
}
const below=estate.point(7.7,-.867,-5.1);assert(estate.barrier(below.x,below.z,.2,below.y),'Entered annex from below');
const high=estate.point(-3.8,-2.1,7.07);assert(!estate.barrier(high.x,high.z,.911,high.y),'Flying above roof should clear it');
const flags=['upper','flooring','garden','cow','well','balcony'];
for(const yes of [false,true]){
  const farm=Object.fromEntries(flags.map(key=>[key,yes]));
  estate.update({...plot,hour:19,farm});
  for(const id of flags)assert.equal(estate.root.getObjectByName(id).visible,yes,id);
  assert(estate.root.getObjectByName('wellBase').visible);
  assert.equal(test(3.87,5.39).blocked,yes);
  assert.equal(test(8.74,2.23).blocked,yes);
}
const remote=(x,z,h)=>({...estate.point(x,z),footY:plot.y+h,car:-1,remote:true});
for(let j=0;j<80;j++)estate.update(plot,.08,[]);
assert(Math.abs(leaf.rotation.y-Math.PI/2)<.01);
const upper=remote(-4.25,12.12,-1.53),garden={...remote(2.52,9.42,-5.1),gardenPull:1};
for(let j=0;j<18;j++)estate.update(plot,.05,[upper,garden]);
assert.equal(estate.root.getObjectByName('gateL').position.x,0);
assert(estate.root.getObjectByName('gateR').position.x< -1);
assert(test(-5.32,12.12).blocked&& !test(-4.25,12.12).blocked,'Street leaf clearance');
assert(Math.abs(leaf.rotation.y)<.04);
for(let j=0;j<80;j++)estate.update(plot,.05,[{...upper,stale:true},{...garden,footY:plot.y-1}]);
assert(Math.abs(estate.root.getObjectByName('gateR').position.x)<.01);
assert(Math.abs(leaf.rotation.y-Math.PI/2)<.01);
const visitor={...estate.point(1.169,1.78),car:-1,footY:plot.y-5.1};
assert.equal(estate.prompt(visitor),'Открыть колодец');
estate.water(visitor);
for(let j=0;j<22;j++)estate.update(visitor,.04);
assert(estate.root.getObjectByName('wellHatch').rotation.y< -1.8);
assert.equal(estate.prompt(visitor),'Набрать воды');
estate.water(visitor);
const pail=estate.root.getObjectByName('pail');
assert(!estate.root.getObjectByName('drawSleeve')&&!estate.root.getObjectByName('drawHand'));
const resting=pail.position.y;
for(let j=0;j<52;j++)estate.update(visitor,.04);
assert(pail.position.y<resting-.18);
assert(estate.root.getObjectByName('ring').visible);
for(let j=0;j<27;j++)estate.update(visitor,.04);
assert(pail.position.y>resting+.195);
for(let j=0;j<36;j++)estate.update(visitor,.04);
assert(Math.abs(pail.position.y+5.1-.194)<.01);
assert(pail.position.z>.59,'The full pail should clear the ledge');
assert.equal(estate.prompt(visitor),'Берём ведро…');
assert(estate.root.getObjectByName('waterLine').visible);
estate.water(visitor);
assert.equal(estate.isOpen,false);
const friend={...remote(1.62,1.79,-5.1),wellLid:1};
for(let j=0;j<22;j++)estate.update(visitor,.04,[friend]);
assert(estate.root.getObjectByName('wellHatch').rotation.y< -1.8);
assert(!estate.isOpen&&!estate.drawPose(visitor),'Visitor took over the local camera or hand');
assert.equal(estate.prompt(visitor),'Набрать воды');
for(let j=0;j<22;j++)estate.update(visitor,.04,[{...friend,stale:true}]);
assert(Math.abs(estate.root.getObjectByName('wellHatch').rotation.y)<.01);
assert.equal(estate.prompt(visitor),'Открыть колодец');
// Harvest is already banked on the server while both cameras see the
// reaching hand, detachment, a beat with the fruit and then release.
const F=hooks.KubachiFruit;
for(const [i,[x,z]] of F.sites.entries()){
  const worker={...remote(x+.78,z+.07,estate.soilAt([x,z])),a:plot.a+Math.PI,car:-1,shared:true,gardener:'local'};
  const start=Date.now();
  const trees=F.sites.map((_,kind)=>({kind,mature:true,ready:0}));
  worker.yardFarm={grove:{trees,grill:true,motion:[{by:'local',op:'pick',i,at:start}]}};
  for(const ms of [567,1260,2500]){
    worker.courtClock=ms-(Date.now()-start);
    estate.update(worker,.03);
    const pose=estate.drawPose(worker);
    if(ms<900)assert(pose.handle&&!pose.picked);
    else if(ms<2200)assert.equal(pose.picked.material.color.getHex(),F.varieties[i].tone);
    else assert(!pose);
  }
  assert(test(x,z).blocked);
  assert(test(...F.grill).blocked);
}
// Render every chore on each side of the network. NaNs in a hand target
// make the whole participant disappear even while inventory tests still pass.
const yardSource=read('js/village/yard_art.js','utf8');
const document={createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})})};
vm.compileFunction(yardSource,['window','KubachiFruit','document'])(hooks,F,document);
const art=hooks.KubachiYardArt(T,estate,plot,()=>plot.y,new T.MeshBasicMaterial(),new T.PlaneGeometry());
const worker=(i,slot)=>{
  const [x,z,a]=plot.world(...F.attendant(i,slot));
  return {x,z,a,car:-1,court:3,footY:plot.y-5.1};
};
for(const i of [0,1,2]){
  const shared={works:{},pets:[{},{},{}],beds:[null,null]};
  const local=Object.assign(worker(i,0),{shared,gardener:'A'});
  const peer=Object.assign(worker(i,1),{pid:'B',remote:true});
  estate.update(local,1/60,[peer]);
  for(const op of ['feed','stroke','drink',i?'collect':'milk']){
    for(const by of ['A','B'])for(const offset of [120,560,970,1530,1830]){
      shared.chore=[{i,by,at:Date.now()-offset,op,n:2}];
      art.update(local,[peer],1.32);
      const actor=art.pose(by==='A'?local:peer);
      const pose=actor.chorePose;
      assert(pose,op+' '+by);
      assert([actor.x,actor.z,actor.a,actor.supportY,actor.speed,pose.reach,pose.bend,pose.crouch,
              ...pose.handle.toArray(),...(pose.left?.toArray()||[])].every(Number.isFinite));
      if(op==='milk')assert(pose.left&&pose.left.distanceTo(pose.handle)>.09);
      if(op==='drink')assert(pose.pour>0&&pose.pour<1&&Number.isFinite(pose.floor));
    }
    shared.chore[0].at-=2300;
    art.update(local,[peer],1.42);
    assert.equal(art.pose(peer),peer);
  }
}
console.log('Care · 120 local and remote poses across the cow, sheep and hen OK');
estate.update({...plot,x:plot.x+210});
assert(!estate.root.visible);
estate.update({...plot,inside:1});
assert(!estate.root.visible);
console.log('Estate OK · '+triangles+' triangles, nine arrival points, street stair, recessed window, orchard, well and upgrades');
