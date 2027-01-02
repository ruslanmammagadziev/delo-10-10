// Run from game/ with node tools/test_walk_map.mjs. This reuses the shipped
// triangle index and collision functions. No renderer, network or test data.
import assert from 'node:assert/strict';
import {CupRoutes} from '../server/cup_routes.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {RoadBuilder} from '../server/road_builder.mjs';
import {VillageRules} from '../server/village_rules.mjs';
import {readFileSync as read} from 'node:fs';
import {gunzipSync,deflateRawSync,inflateRawSync} from 'node:zlib';
import {compileFunction,runInNewContext} from 'node:vm';
import T from '../js/vendor/three.min.js';
const source=id=>read('js/village/'+id+'.js','utf8').replaceAll('\r\n','\n');
const meta=JSON.parse(read('art/kubachi/square.json'));
const hooks={};
const document={createElement(){
  const ctx=new Proxy({measureText:()=>({width:1})},{get:(o,k)=>o[k]??(()=>ctx)});
  return {getContext:()=>ctx};
}};
for(const id of ['wedding_incident','circle_scene','fruit','family_estate','estate_site','markharai_sign','markharai','market_row','landscape','combine','festival_yard','old_survey','old_quarter','resort','shamova','neighbours','marsh','school','burial_path','lantern_lane','solids','footing']){
  const env={window:hooks,document,KUBACHI_SQUARE_META:meta,KUBACHI_SQUARE_INLINE:null,...hooks};
  compileFunction(source(id),Object.keys(env),{filename:id+'.js'})(...Object.values(env));
}
const C=hooks.KubachiCircleScene,plot=hooks.KubachiPlot;
const data=(key,folder='highland')=>gunzipSync(read('site/'+folder+'/'+key+'.kz'));
const atlas=JSON.parse(data('atlas'));
hooks.KubachiResort.registerRoads(atlas);
hooks.KubachiMarketRow.registerFootprint(atlas);
compileFunction(source('special_cars'),['window'])(hooks);
atlas.garage.push(...hooks.KubachiSport.specs);
function geometry(key,folder){
  const b=data(key,folder);
  return C.parse(T,C.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))).geometries;
}
const scene=new T.Scene(),matte=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
const loader={load(_,accept){const t=new T.Texture();accept?.(t);return t}};
const scenery=hooks.KubachiLandscape(T,scene,matte,loader);
const mountCafe=hooks.KubachiCafe.create(T,scenery.mats);
const tiles=new Map(),focus=[],highland=source('highland'),journey=source('journey');
function section(src,first,end){
  const a=src.indexOf(first),b=src.indexOf(end,a);
  assert(a>=0&&b>a,'Missing region '+first+' .. '+end);
  return src.slice(a,b);
}
const benchScope={};
benchScope.window=benchScope;
runInNewContext(source('knitting'),benchScope);
const benches=benchScope.KubachiKnitting(T,{scene},{},{},{},{},()=>{});
const env={T,scene,matte,tiles,focus,atlas,scenery,benches,mats:scenery.mats,window:hooks,...hooks};
const helpers=compileFunction(
  'const {abs,sin,cos,hypot,PI,floor}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));\n'+
  section(highland,'  function index(','  const focus=')+
  section(highland,'  function joinBazaarEdges(','  async function request(')+
  section(highland,'  function floorY(','  function actor(')+
  section(highland,'  const weddingNear=','  let lastCheck=')+
  '\nreturn {index,ground,terrain,pass,cell,keyAt,joinBazaarEdges,walkFloor,walkCeiling,footPass,squareSteps,estate:o=>estate=o}',
  Object.keys(env),{filename:'highland_walk.js'})(...Object.values(env));
const {index,ground,terrain,pass}=helpers;
const {names,spots}=compileFunction('const {PI}=Math;\n'+
  section(journey,'  const names=','  const cars=')+'\nreturn {names,spots}', ['world','KubachiPlot','KubachiCafe'])({atlas},plot,hooks.KubachiCafe);
function group(x,y,z){
  const g=new T.Group();g.position.set(x,y,z);scene.add(g);return g;
}
// The browser streams sectors. Retain the CPU test's faraway grids in
// compressed form, with no rounding of the actual face coefficients.
const live=new Map();
let used=0;
function pack(rows){
  let count=0;
  for(const row of rows.values())count+=row.length;
  let data=new Float64Array(rows.size+count*11);
  const ranges=new Map(),recent=new Map();
  let at=0;
  for(const [key,row] of rows){
    ranges.set(key,at);
    data[at++]=row.length;
    for(const face of row){data.set(face,at);at+=11}
  }
  const bytes=data.byteLength,packed=deflateRawSync(data,{level:1});
  data=null;
  function drop(){used-=bytes;recent.clear();data=null;live.delete(drop)}
  return {get(key){
    let i=ranges.get(key);if(i==null)return;
    if(recent.has(key))return recent.get(key);
    if(!data){
      while(used+bytes>96*1024*1024&&live.size)live.keys().next().value();
      const b=inflateRawSync(packed);
      data=new Float64Array(b.buffer,b.byteOffset,b.length/8);
      live.set(drop,true);used+=bytes;
    }
    if(recent.size>=48)recent.clear();
    const row=new Array(data[i++]);
    for(let j=0;j<row.length;j++,i+=11)row[j]=data.subarray(i,i+11);
    recent.set(key,row);return row;
  }};
}
function sector(g){
  const mesh=index(g,true,true),grid=pack(mesh);
  grid.surface=mesh.surface;
  grid.tops=pack(mesh.tops);
  g.clear();
  return {g,grid};
}
const bounds=[];
let fastGround=0;
for(let i=0;i<12;i++)for(let j=0;j<12;j++){
  const key=i+'_'+j,g=group(i*300-2050,0,j*300-2050);
  const shapes=geometry('d'+key);
  const soil=shapes.get(4);soil.computeBoundingBox();
  const {min,max}=soil.boundingBox;
  const x=g.position.x,z=g.position.z;
  bounds.push({key,i,j,x0:x+min.x,x1:x+max.x,z0:z+min.z,z1:z+max.z});
  for(const [id,geo] of shapes)g.add(new T.Mesh(geo,scenery.mats[id]));
  hooks.KubachiLantern.strip(g,key,scenery.mats[4]);
  if(key==='7_7')helpers.joinBazaarEdges(soil);
  hooks.KubachiCombine(T,g,scenery.mats,key);
  hooks.KubachiFestivalYard.mount(T,g,scenery.mats,key);
  plot.prepare(T,g,scenery.mats);
  scenery.prepareTile(g,x,z);
  scenery.decorate(g,x,z);
  hooks.KubachiLantern.mount(T,g,key,scenery.mats);
  mountCafe(g);
  if(key==='7_7')assert(g.getObjectByName('MarkharaiSign'),'Missing cafe on the bazaar tile');
  tiles.set(key,sector(g));
  if(tiles.get(key).grid.surface)fastGround++;
}
console.log('Regular ground meshes using compact lookup:',fastGround);
assert(tiles.get('7_7').grid.surface,'Compact terrain lookup at the bazaar');
const house=hooks.KubachiEstate(T,scene,{...plot,terrain,rooms:geometry('rooms'),loader});
helpers.estate(house);
{
  const gate={...house.point(2.52,9.84),yardFarm:{shared:true,cow:true,hen:true,sheep:true,secondBed:true},car:-1,footY:plot.y-5.1};
  // No attendant should leave the panel inside a different animal's
  // collider. Check every place for a full group, with all animals present.
  house.update(gate,.05);
  for(let pet=0;pet<3;pet++)for(let slot=0;slot<4;slot++){
    const [x,z,a]=plot.world(...hooks.KubachiFruit.attendant(pet,slot));
    assert(helpers.footPass({car:-1,x,z,a},x,z,gate.footY),'Blocked pet position '+[pet,slot]);
  }
  assert(house.pull(gate));
  for(let j=0;j<18;j++)house.update(gate,.05);
  // Single right turn from the street. Launch from multiple headings
  // and check each frame against the solid geometry, even in descent.
  const stairs=Array.from({length:91},(_,i)=>[-.36-2.36*Math.cos(i*Math.PI/180),12.215-2.36*Math.sin(i*Math.PI/180)]);
  for(const n of [3,22,45,69,85])for(const a of [0,1,-1,2]){
    const [x,z,yaw]=plot.world(...stairs[n],n*Math.PI/180+a*Math.PI/2);
    const p={x,z,a:yaw,car:-1,speed:4},walk=hooks.KubachiWalk(helpers,p);
    assert(walk.jump());
    for(let i=0;i<90;i++){
      const speed=i<19?4:0;
      walk.step(1/30,speed*Math.cos(yaw),speed*Math.sin(yaw));
      const surface=house.surface(p.x,p.z);
      if(surface!=null)assert(p.footY>=surface-.01,'Jump through stair '+[n,a,i]);
    }
    assert(!p.lift,'Did not land on solid ground');
  }
  const firstFloor=[[-4.25,6.53],[-6.72,4.749],[-7.06,2.9],[-7.06,-3.91],[-4.43,-3.91],[-4.43,-6.74],[-3.17,-7.44]];
  const paths=[
    [[-11.25,5],[-11.04,13.31],[-4.25,13.31],[-4.25,11.32],[-7.897,11.32],[-7.897,8.51],[-4.25,6.53],[-4.25,2.237]],
    [[7.144,-1.29],[8.731,-1.36],[9.41,-11.36]],
    [[-11.37,13.31],[-4.25,13.31],[-4.25,11.62],[-7.997,11.62],[-7.997,9.33],[-4.25,6.31],[-4.25,2.237]],
    [[-2.72,13.31],...stairs,[.36,10.47],[2.52,10.47],[2.52,7.08],[1.37,4.75],[1.169,1.78]],
    [[2.52,10.47],[2.52,7.52],[11.23,7.52],[13.35,5.8],[14.52,3.725]],
    [[11.15,7.52],[11.15,.904],[9.968,.904],[9.968,7.52]],
    [[13.57,3.73],[16.36,3.73],[16.36,.382],[12.54,.382],[12.54,3.73],[13.57,3.73]],
    [[16.36,3.73],[18.6,2.44],[20.93,1.1],[21.9,-3.17]],
    [[2.52,7.52],[6.27,7.52],[6.27,5.64],[5.5,4.45]],
    [[9.705,-.945],[8.944,-10.82],[6.899,-11.16],[6.84,-3.41]],
    [[-3.86,5.867],[-.18,6.97],[-.18,7.33]],
    firstFloor
  ];
  for(const path of paths)for(const route of [path,path.slice().reverse()]){
    let height=ground(...plot.world(...route[0],0));
    if(path===firstFloor)for(let k=0;k<32;k++)house.update(gate,.075);
    for(let i=1;i<route.length;i++){
      const [u,v]=route[i-1],dx=route[i][0]-u,dz=route[i][1]-v,n=Math.ceil(Math.hypot(dx,dz)/.048);
      for(let j=0;j<=n;j++){
        const [x,z]=plot.world(u+j/n*dx,v+j/n*dz,0);
        const y=helpers.walkFloor(x,z,height+.293);
        if(path===firstFloor){
          const walker={x,z,car:-1,footY:y};
          house.update(walker,.012);
          assert(helpers.walkCeiling(x,z,y)>y+1.85,'Head under the porch at '+[x,z]);
        }
        assert(Math.abs(y-height)<.23&&helpers.footPass({car:-1,a:0,x,z},x,z,y),'Unwalkable courtyard at '+[x,y,z]);
        height=y;
      }
    }
  }
  // Use the real controller through the doorway. Reset the shared swing
  // before each route, so the first frame always starts with a closed leaf.
  for(const fps of [15,30,60])for(const speed of [2.4,8])for(const direction of [1,-1]){
    const route=[[-7.06,4.52],[-7.06,-3.91],[-4.43,-3.91],[-4.43,-7.55]];
    if(direction<0)route.reverse();
    const [x,z]=plot.world(...route[0],0),p={x,z,a:0,car:-1,speed};
    const walk=hooks.KubachiWalk(helpers,p),dt=1/fps;
    for(let i=0;i<30;i++)house.update(gate,.08);
    for(const point of route.slice(1)){
      const [tx,tz]=plot.world(...point,0);
      for(let i=0;i<6*fps;i++){
        const d=Math.hypot(tx-p.x,tz-p.z);
        if(d<.04)break;
        p.a=Math.atan2(tz-p.z,tx-p.x);p.speed=Math.min(speed,d/dt);
        walk.step(dt,Math.cos(p.a)*p.speed,Math.sin(p.a)*p.speed);
        house.update(p,dt);
        assert(!p.lift&&p.footY+1.68<helpers.walkCeiling(p.x,p.z,p.footY),'Lost footing in first floor passage');
      }
      assert(Math.hypot(tx-p.x,tz-p.z)<.04,'Lower door blocked at '+[fps,speed,direction,...plot.local(p.x,p.z)]);
    }
  }
  console.log('First floor via right turn, corridor and left door at 15/30/60 Hz both ways OK');
  for(const z0 of [-1.01,-1.89,-3.72]){
    const [x,z,a]=plot.world(-7.03,z0,0),p={x,z,a,car:-1,speed:0},walk=hooks.KubachiWalk(helpers,p);
    assert(walk.jump());
    for(let i=0;i<50;i++){
      walk.step(1/30,0,0);
      assert(p.footY+1.68<helpers.walkCeiling(x,z,p.footY),'Jump through first-floor ceiling');
    }
    assert(!p.lift&&Math.abs(p.footY-ground(x,z))<.001,'Failed landing below window');
  }
  for(const [speed,offset] of [[2,0],[4,-.21],[12,.21]])for(const fps of [15,24,60])for(const dir of [1,-1]){
    const [x,z,a]=plot.world(dir===1?-2.72+offset:.97,dir===1?13.31:9.855+offset,dir===1?-Math.PI/2:Math.PI),p={x,z,a,car:-1,speed};
    const walk=hooks.KubachiWalk(helpers,p),dt=1/fps;
    if(dir<0)walk.reset(plot.y-5.1);
    let turns=0,exited=false;
    for(let i=0;i<10*fps;i++){
      const turn=house.guide(p,dt);
      if(turn){p.a=turn.angle;turns++}
      p.speed=turn?.speed||speed;
      walk.step(dt,Math.cos(p.a)*p.speed,Math.sin(p.a)*p.speed);
      const [u,v]=plot.local(p.x,p.z);
      assert(!p.lift&&p.speed>0,'Stuck or falling on spiral');
      if(dir===1?u>.48&&Math.abs(v-9.855)<.4&&p.footY<plot.y-5:Math.abs(u+2.72)<.38&&v>12.76&&p.footY>plot.y-1.72){
        exited=true;break;
      }
    }
    assert(exited&&turns>1.43*fps,'Incomplete turn at '+fps+' Hz, dir '+dir+', speed '+speed);
  }
  // Trace the graded clay turn in both directions with full vehicle lengths.
  const bend=Array.from({length:42},(_,i)=>[-1.96+3.55*Math.sin(Math.PI*i/82),17.59-3.55*Math.cos(Math.PI*i/82)]);
  const lane=[[-11.25,14.04],...bend,[1.03,21.55]];
  for(const car of [0,3,8])for(const route of [lane,lane.slice().reverse()]){
    for(let i=1;i<route.length;i++){
      const [u,v]=route[i-1],dx=route[i][0]-u,dz=route[i][1]-v;
      const count=Math.ceil(Math.hypot(dx,dz)/.08);
      for(let k=0;k<count;k++){
        const [x,z,a]=plot.world(u+dx*k/count,v+dz*k/count,Math.atan2(dz,dx));
        assert(pass({car,x,z,a},x,z),'Driveway blocked at '+[x,z,car]);
        const rise=ground(x+.2*Math.cos(a),z+.2*Math.sin(a))-ground(x,z);
        assert(Math.abs(rise)<.06,'Step in driveway at '+[x,z]);
      }
    }
  }
  console.log('Estate paths and reverse paths, held-forward spiral at 15/24/60 Hz OK');
}
for(const key of ['square','road','tower','circle']){
  const [x,z,y]=meta.frames[key],g=group(x,y,z);
  g.add(new T.Mesh(geometry(key,'circle').get(100),scenery.mats[6]));
  scenery.landmark(key,g,ground);
  if(key==='square')helpers.squareSteps(g);
  focus.push({g,key,x,z,grid:index(g,false,true,key)});
}
const corners=[Math.min(...bounds.map(b=>b.x0)),Math.min(...bounds.map(b=>b.z0)),
  Math.max(...bounds.map(b=>b.x1)),Math.max(...bounds.map(b=>b.z1))];
console.log('Terrain',corners.join(' '),tiles.size,'tiles,',focus.length,'landmarks');

// Exact failing values from a 30 Hz run on segments 1265 and 1458.
// Rounding x+2200 used to choose the next tile while the four-metre face
// bucket was still on this side of the boundary, producing null ground.
for(const [x,z,key] of [[-242.37916666666655,199.99999999999994,'6_7'],
                       [-100.00000000000011,-1446.1431372548977,'6_2']]){
  assert.equal(helpers.keyAt(x,z),key);
  assert(Number.isFinite(ground(x,z)),'Missing support at '+x+','+z);
}
for(let i=1;i<12;i++){
  const edge=i*300-2200,delta=Math.abs(edge)*Number.EPSILON;
  assert.equal(helpers.cell(edge-delta),i-1);
  assert.equal(helpers.cell(edge),i);
  assert.equal(helpers.cell(edge+delta),i);
}
// Simulate a streaming neighbourhood. All tile data remains loaded so that
// a sector boundary is checked against both grids before and after crossing.
const groups=new Map();
for(const {key,i,j} of bounds){
  const records=[];
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
    const record=tiles.get((i+di)+'_'+(j+dj));
    if(record)records.push(record);
  }
  groups.set(key,records);
}
let active=[];
tiles.values=()=>active.values();
// A centre-line waypoint may still put one of the grid lanes inside
// a building. Sweep the widest, longest van down both race lanes.
for(const {name,points} of CupRoutes){
  const track=points?MayakTrack.make(points):MayakTrack;
  for(let m=-7;m<track.length+1;m+=.5)for(const side of [-1.55,0,1.55]){
    const [x,z,a]=track.at(m,side);
    active=groups.get(helpers.keyAt(x,z));
    assert(pass({x,z,a,car:8},x,z),name+' blocked at '+[m,side,x,z]);
  }
}
let checks=0;
const {hypot,ceil,cos,sin}=Math;
const person=(x,z)=>({x,z,a:0,car:-1,inside:0,lift:0});
const point=(x,z)=>{
  active=groups.get(helpers.keyAt(x,z));
  const p=person(x,z);
  const base=ground(x,z),y=helpers.walkFloor(x,z,base+.293);
  if(y==null||!helpers.footPass(p,x,z,y))return null;
  return {x,z,y};
};
function step(p,x,z){
  checks++;
  active=groups.get(helpers.keyAt(x,z));
  const y=helpers.walkFloor(x,z,p.y+.29);
  if(y==null||y-p.y>.29||y-p.y<-.55)return false;
  if(!helpers.footPass(p,x,z,y))return false;
  p.x=x;p.z=z;p.y=y;
  return true;
}
function line(a,b){
  const p={...person(a.x,a.z),y:a.y},dx=b.x-a.x,dz=b.z-a.z;
  const n=Math.max(1,ceil(hypot(dx,dz)/.171));
  for(let i=1;i<=n;i++)if(!step(p,a.x+dx*i/n,a.z+dz*i/n))return null;
  return {x:p.x,z:p.z,y:p.y};
}
function clear(a,b){
  if(!a||!b)return false;
  const forward=line(a,b);
  if(!forward)return false;
  const back=line(forward,a);
  return back&&Math.abs(back.y-a.y)<.15;
}
// Walk from the restaurant across the forecourt, down every flight and
// back up, then step onto the lip. Keep the water on the other side.
{
  const resort=hooks.KubachiResort,pond=resort.parts.find(t=>t.type==='pond');
  // Follow the same quadratic paths as the paving texture. Check actual
  // triangle heights at the centre and near both shoulders, across tile seams.
  const villas=resort.parts.filter(q=>q.type==='villa');
  assert.equal(villas.length,15);
  for(const q of villas){
    // Test all four edges of the foundation, including the downhill side.
    for(let i=-20;i<=20;i++)for(const s of [-1,1])for(const [u,v] of [[s,i/20],[i/20,s]]){
      const [x,z]=q.p(u*q.w/2,v*q.d/2),gap=q.y-ground(x,z);
      assert(gap>-.25&&gap<1,'Unsupported or buried villa '+[q.u,q.v,x,z,gap]);
    }
    const door=ground(...q.p(0,-q.d/2));
    assert(Math.abs(door-q.y)<.31,'Villa threshold '+[q.u,q.v,door,q.y]);
  }
  assert.equal(resort.paved.length,24);
  for(const [width,...pts] of [...resort.asphalt,...resort.paved]){
    const length=hypot(.378,.193),centre=[];
    let a=pts[0];
    for(let i=1;i<pts.length;i++){
      const b=pts[i],c=pts[i+1]?b.map((v,k)=>(v+pts[i+1][k])/2):b;
      for(let j=0;j<=500;j++){
        const t=j/500,[x,z]=resort.world(...a.map((v,k)=>v*(1-t)**2+2*t*(1-t)*b[k]+t*t*c[k]));
        if(!centre.length||hypot(x-centre.at(-1)[0],z-centre.at(-1)[1])>=1)centre.push([x,z]);
      }
      a=c;
    }
    for(const side of [-.4,0,.4]){
      let prev,grade;
      for(const [i,[x,z]] of centre.entries()){
        const [u,v]=centre[i-1]||centre[i],[X,Z]=centre[i+1]||centre[i];
        const offset=side*width*length/hypot(X-u,Z-v),px=x+(Z-v)*offset,pz=z-(X-u)*offset;
        const y=ground(px,pz);
        assert(Number.isFinite(y),'Missing road at '+[px,pz]);
        if(prev){
          const next=(y-prev.y)/hypot(px-prev.px,pz-prev.pz);
          assert(Math.abs(next)<.265,'Steep paving at '+[px,pz,next]);
          if(grade!=null)assert(Math.abs(grade-next)<.08,'Road ripple at '+[px,pz,grade,next]);
          grade=next;
        }
        prev={px,pz,y};
      }
    }
  }
  for(const [x,z,u,v] of atlas.roads)for(let k=0;k<=4;k++)
    assert(!resort.garden(x+(u-x)*k/4,z+(v-z)*k/4),'Vehicle graph crosses hotel garden');
  for(const lane of atlas.routes)assert(!lane.some(q=>resort.garden(...q)),'Hotel lawn traffic');
  const w={};
  compileFunction(source('kin_roads'),['window'])(w);
  for(const [a,b,lane] of w.KubachiKinRoads.routes)
    assert(!lane.some(q=>resort.garden(...q)),'Visiting traffic in garden '+[a,b]);
  for(const [a,b] of RoadBuilder.lines)for(let k=0;k<=4;k++)
    assert(!resort.garden(a[0]+(b[0]-a[0])*k/4,a[1]+(b[1]-a[1])*k/4),'Custom race in garden');
  for(const [x,z] of [[-1498.5,42.4],[-1522.7,72],[-1483,65],[-1505,87]])
    assert(Math.abs(ground(x,z)-pond.y)<.05,'Uneven lakeside walk at '+[x,z]);
  for(let m=0;m<245;m++)assert(!resort.garden(...MayakTrack.at(m,0)),'Race lane in garden');
  const car={x:-1540,z:70,a:0,car:0};
  active=groups.get(helpers.keyAt(car.x,car.z));
  assert(pass(car,car.x,car.z),'Players can still go off road');
  for(const bot of [{police:'uaz'},{lane:{}}])assert(!pass({...car,...bot},car.x,car.z));
  for(const id of [386,374]){
    const lane=atlas.routes[id];
    for(let i=1;i<lane.length;i++){
      const [x,z]=lane[i-1],[u,v]=lane[i];
      assert(Math.abs(ground(x,z)-ground(u,v))<.25*hypot(u-x,v-z),'Hotel grade '+id+' / '+i);
    }
  }
  const route=[[-1571,163.45],[-1571,160],[-1548,143],resort.world(534,346),resort.world(600,291),resort.walks.pond,pond.p(-20.7,3)];
  for(let i=1;i<route.length;i++)assert(clear(point(...route[i-1]),point(...route[i])),'Hotel approach blocked at '+i);
  assert(point(...route[2]).y-point(...route.at(-1)).y>10);
  for(const stairs of [resort.hotelStairs,resort.ridgeStairs]){
    for(const side of [-.8,0,.8]){
      const onFlight=t=>{
        const [x,,z]=stairs.point(t,side,0);
        return point(x,z);
      };
      const start=onFlight(-2.8),end=onFlight(stairs.length+1);
      assert(clear(start,end),'Pond stairs blocked at '+[stairs.crest,side]);
      assert(Math.abs(start.y-end.y-stairs.drop)<.35,'Pond stair approaches');
    }
  }
  assert(resort.inPond(pond.x,pond.z)&&!resort.inPond(...route.at(-1)));
  const tower=resort.parts.find(t=>t.type==='bath'),porch=point(...resort.walks.tower);
  assert(clear(porch,point(...tower.p(0,-16.3))));
  const doorstep=line(porch,{x:tower.p(0,-12.4)[0],z:tower.p(0,-12.4)[1]});
  assert(doorstep&&line(doorstep,porch),'Hotel tower stairs blocked');
}
for(const [id,path] of hooks.KubachiOldQuarter.paths.entries()){
  for(let i=1;i<path.length;i++){
    const a=point(...path[i-1]),b=point(...path[i]);
    assert(clear(a,b),'Old lane blocked '+[id,i]);
  }
}
// Pin the cafe to the grass ahead of the player in the 58 m wedding HUD view.
// Test the real tile and glass, including the approach between outdoor tables.
const cafe=hooks.KubachiCafe;
const reference=point(17.17,52.46),entry=point(...spots[1]);
assert(Math.abs(hypot(reference.x-spots[16][0],reference.z-spots[16][1])-58)<.1);
assert(clear(reference,entry),'Walk directly from the bazaar photo to Markharai');
assert(clear(entry,point(...cafe.parking)),'Walk from the road to the cafe');
const threshold=point(cafe.door[0]-.45*cos(spots[1][2]),cafe.door[1]-.45*sin(spots[1][2]));
assert(cafe.near(entry.x,entry.z)&&cafe.near(threshold.x,threshold.z));
assert(clear(entry,threshold),'Walk between tables and bench in both directions');
assert(!point(...cafe.door),'Glass must block entry until the player taps');
assert(!cafe.near(52.5,23.6),'Old street must not offer entry');
{
  const row=hooks.KubachiMarketRow;
  const route=([x,z])=>{
    const [u,,v]=row.world(x,0,z);return [u,v];
  };
  const cafePath=[[-5.7,2.52],[-5.7,.673],[-1.39,.673],[-1.39,-1.84],[-1.39,.673],[-5.7,.673],[-5.7,2.52]];
  const pharmacyPath=[[5.84,2.47],[5.84,-1.87],[5.84,2.47]];
  for(const [name,path] of [['cafe',cafePath],['pharmacy',pharmacyPath]]){
    for(const fps of [15,30,60]){
      const p=person(...route(path[0])),motion=hooks.KubachiWalk(helpers,p);
      motion.step(0,0,0);
      for(const [i,target] of path.entries()){
        const [x,z]=route(target),dx=x-p.x,dz=z-p.z;
        const n=Math.max(1,Math.ceil(hypot(dx,dz)*fps/4.2));
        p.a=Math.atan2(dz,dx);
        for(let j=0;j<n;j++){
          motion.step(1/fps,dx*fps/n,dz*fps/n);
          assert(hypot(x-p.x,z-p.z)<=hypot(dx,dz)*(n-j-1)/n+.01,
            name+' blocked at '+[fps,i,j,...row.local(p.x,p.z),p.footY]);
        }
        if(i===(path.length-1)/2)assert.equal(row.place(p),name);
      }
      assert.equal(row.place(p),undefined);
    }
  }
  for(const i of [113,114]){
    const [x,z,u,v]=atlas.roads[i];
    for(const reverse of [0,Math.PI]){
      const a=Math.atan2(v-z,u-x)+reverse;
      for(let j=0;j<=60;j++){
        const X=x+(u-x)*j/60,Z=z+(v-z)*j/60;
        const car={...person(X,Z),a,car:0};
        assert(pass(car,X,Z),'Road obstructed at '+[i,j,...row.local(X,Z)]);
      }
    }
  }
  // Along the hedge a car can now use the strip on the driver's left.
  // Exercise both halves of the lane, including the long minibus hull.
  const [x0,,z0]=row.world(0,0,0),[x1,,z1]=row.world(1,0,0);
  const angle=Math.atan2(z1-z0,x1-x0);
  for(let car=0;car<atlas.garage.length;car++){
    for(const sign of [1,-1]){
      const a=angle+(sign<0?Math.PI:0);
      for(const v of [-.35,1.93])for(let u=11;u<=25;u+=.25){
        const [x,,z]=row.world(u,0,v);
        assert(pass({x,z,car,a},x,z),'Market lane blocked '+[car,sign,u,v]);
      }
    }
    for(const v of [-1.6,3]){
      const [x,,z]=row.world(20,0,v);
      assert(!pass({x,z,car,a:angle},x,z),'Drove into market wall '+[car,v]);
    }
  }
  assert(atlas.buildings[18].every(point=>row.local(...point)[1]<-2.5),'Map shows the old frontage');
  console.log('Market stair, pharmacy and both lanes for all 12 vehicles in both directions OK');
}
function checkSeams(){
  const links=new Map(bounds.map(({key})=>[key,new Set()]));
  const missing=[];
  let edges=0;
  for(const b of bounds)for(const axis of [0,1]){
    if((axis?b.j:b.i)===11)continue;
    const next=axis?b.i+'_'+(b.j+1):(b.i+1)+'_'+b.j;
    // Try another crossing along the *same* shared edge when a house or
    // cliff occupies the midpoint. Prove a 12 m continuous walk both ways.
    let found=false;
    for(let k=0;k<21&&!found;k++){
      const f=.5+(k%2?1:-1)*ceil(k/2)*.044;
      const x=axis?b.x0+(b.x1-b.x0)*f:b.x1,z=axis?b.z1:b.z0+(b.z1-b.z0)*f;
      const approach=point(x-(axis?0:6),z-(axis?6:0));
      const exit=point(x+(axis?0:6),z+(axis?6:0));
      if(clear(approach,exit)){
        crossings.push([b.key,next,approach,exit]);
        links.get(b.key).add(next);links.get(next).add(b.key);found=true;
      }
    }
    if(found)edges++;
    else missing.push([b.key,next]);
  }
  const seen=new Set(['7_7']);
  for(const k of seen)for(const neighbor of links.get(k))seen.add(neighbor);
  console.log('Walkable seams',edges+'/264','sectors with linked crossings',seen.size+'/144',
    missing.length?'missing '+JSON.stringify(missing):'');
  return {missing,sectors:seen.size};
}
const crossings=[];
const seams=checkSeams();
const lanes=[],unresolved=[];
let direct=0,meters=0;
for(const [id,[x,z,X,Z]] of atlas.roads.entries()){
  const dx=X-x,dz=Z-z,d=hypot(dx,dz);meters+=d;
  if(d<.05){unresolved.push(id);continue}
  for(const offset of [0,-.85,.85,-1.7,1.7,-2.55,2.55,-3.4,3.4,-4.25,4.25]){
    const sx=-offset*dz/d,sz=offset*dx/d;
    const a=point(x+sx,z+sz),b=point(X+sx,Z+sz);
    if(clear(a,b)){
      if(!offset)direct++;
      lanes.push({a,b,d,id,offset});break;
    }
  }
  if(lanes.at(-1)?.id!==id)unresolved.push(id);
}
console.log('Roads',atlas.roads.length,Math.round(meters)+' m,',direct,'centre lines,',
  lanes.length-direct,'parallel paths,',unresolved.length,'requiring a detour');

// Verify that a chosen shoulder reconnects with the next stretch of road.
// A faraway copy of a village building is not evidence of an accessible path.
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const attach=(p,lane)=>{
  const {a,b,d}=lane,dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(d*d)));
  const x=a.x+t*dx,z=a.z+t*dz;
  return {x,z,dist:hypot(p.x-x,p.z-z),lane};
};
function path(start,end,size,cap){
  if(!start||!end)return null;
  if(clear(start,end))return [start,end];
  const queue=[],best=new Map(),stride=8192;
  function push(v){
    let i=queue.length;
    while(i&&v.f<queue[(i-1)>>1].f){
      queue[i]=queue[(i-1)>>1];i=(i-1)>>1;
    }
    queue[i]=v;
  }
  function pop(){
    const result=queue[0],tail=queue.pop();
    if(!queue.length)return result;
    let i=0;
    while(2*i+1<queue.length){
      let j=2*i+1;
      if(j+1<queue.length&&queue[j+1].f<queue[j].f)j++;
      if(tail.f<=queue[j].f)break;
      queue[i]=queue[j];i=j;
    }
    queue[i]=tail;return result;
  }
  const todo={...start,g:0,f:distance(start,end),i:0,j:0};
  best.set(0,0);push(todo);
  for(let n=0;n<cap&&queue.length;n++){
    const at=pop();
    if(at.g!==best.get(at.i*stride+at.j))continue;
    if(distance(at,end)<size*2&&clear(at,end)){
      const result=[end];
      for(let p=at;p;p=p.parent)result.push({x:p.x,z:p.z,y:p.y});
      return result.reverse();
    }
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      if(!dx&&!dz)continue;
      const i=at.i+dx,j=at.j+dz,key=i*stride+j,g=at.g+size*(dx&&dz?Math.SQRT2:1);
      if(g>=(best.get(key)??Infinity)-1e-6)continue;
      const next=point(start.x+i*size,start.z+j*size);
      if(!next||!clear(at,next))continue;
      best.set(key,g);
      push({...next,g,f:g+1.17*distance(next,end),i,j,parent:at});
    }
  }
  return null;
}
function connected(){
  const parents=lanes.map((_,i)=>i),counts=lanes.map(()=>1),buckets=new Map();
  const root=i=>parents[i]===i?i:parents[i]=root(parents[i]);
  const join=(i,j)=>{
    i=root(i);j=root(j);if(i===j)return;
    if(counts[i]<counts[j])[i,j]=[j,i];
    counts[i]+=counts[j];parents[j]=i;
  };
  for(const [i,lane] of lanes.entries()){
    for(const p of [lane.a,lane.b]){
      const xi=Math.floor(p.x/10),zi=Math.floor(p.z/10);
      for(let x=xi-1;x<=xi+1;x++)for(let z=zi-1;z<=zi+1;z++){
        for(const [q,j] of buckets.get(x*4096+z)||[]){
          if(root(i)===root(j)||distance(p,q)>9.9)continue;
          if(clear(p,q))join(i,j);
        }
      }
      const bucket=xi*4096+zi;
      if(!buckets.has(bucket))buckets.set(bucket,[]);
      buckets.get(bucket).push([p,i]);
    }
  }
  const major=counts.indexOf(Math.max(...counts));
  return lanes.filter((l,i)=>root(i)===major);
}
const main=connected();
console.log('Largest continuous road network',main.length,'segments');
const missed=[],approaches=[];
for(const [i,[x,z]] of spots.entries()){
  const start=point(x,z);
  if(!start){missed.push(i);continue}
  if(i===16){
    // Check the centre first. The routes from the bridge are replayed below.
    if(!clear(start,point(-6,-1)))missed.push(i);
    else console.log(names[i],'dance floor');
    continue;
  }
  const options=main.map(l=>attach(start,l)).filter(v=>v.dist>6).sort((a,b)=>a.dist-b.dist);
  let route;
  for(const o of options.slice(0,12)){
    const goal=point(o.x,o.z);
    if(goal&&clear(start,goal)){route=[start,goal];break}
  }
  if(!route)for(const o of options.slice(0,5)){
    route=path(start,point(o.x,o.z),.48,4800);
    if(route)break;
  }
  if(!route){missed.push(i);continue}
  approaches.push([i,route]);
  const length=route.slice(1).reduce((d,v,j)=>d+distance(v,route[j]),0);
  console.log(names[i],Math.round(length)+' m',route.length-1,'legs');
}
console.log('Missed',missed,'checks',checks,'time',process.uptime());
// Reconnect the sampled crossings through real ground to the largest
// verified road network. A sector with an open edge alone could still be
// cut off from every other exit by a steep drop or an enclosed courtyard.
const byTile=new Map(),extensions=[];
function addAnchor(id,p){
  if(!byTile.has(id))byTile.set(id,[]);
  byTile.get(id).push(p);
}
for(const lane of main)for(const p of [lane.a,lane.b])addAnchor(helpers.keyAt(p.x,p.z),p);
let changed=true;
while(changed){
  changed=false;
  for(const [a,b,p,q] of crossings){
    if(byTile.has(a)===byTile.has(b))continue;
    const [source,goal,near,far]=byTile.has(a)?[a,b,p,q]:[b,a,q,p];
    const options=byTile.get(source).slice().sort((u,v)=>distance(near,u)-distance(near,v));
    let route;
    for(const option of options.slice(0,12)){
      if(clear(option,near)){route=[option,near];break}
    }
    if(!route)route=path(options[0],near,2.5,850);
    if(route){extensions.push([...route,far]);addAnchor(goal,far);changed=true}
  }
}
console.log('Sectors reachable from the road network',byTile.size+'/'+bounds.length,
  bounds.filter(b=>!byTile.has(b.key)).map(b=>b.key).join(', '));
// Replay routes with the live controller. Set only speed and heading, never
// a future height, teleport or other hint about the obstacle in front.
let metres=0,legs=0;
const errors=[];
function replay(tag,route,speed=6.1){
  const p=person(route[0].x,route[0].z);
  const walk=hooks.KubachiWalk(helpers,p);
  walk.reset();
  for(const goal of [...route.slice(1),...route.slice(0,-1).reverse()]){
    const dx=goal.x-p.x,dz=goal.z-p.z,d=hypot(dx,dz);
    if(d<.0001)continue;
    const ticks=ceil(30*d/speed),dt=d/(ticks*speed);
    p.a=Math.atan2(dz,dx);
    for(let j=0;j<ticks;j++){
      active=groups.get(helpers.keyAt(p.x,p.z));
      p.speed=speed;
      walk.step(dt,speed*dx/d,speed*dz/d);
      if(!Number.isFinite(p.footY))break;
    }
    const offset=distance(goal,p);
    if(!Number.isFinite(p.footY)||offset>.24){
      errors.push([tag,+p.x.toFixed(2),+p.z.toFixed(2),+offset.toFixed(2)]);
      return;
    }
    metres+=d;legs++;
  }
}
{
  const {hotelStairs,ridgeStairs,walks}=hooks.KubachiResort;
  const shore=[hotelStairs.crest,hotelStairs.toe,walks.pond,[-1522.01,80.74],[-1522.73,76.47],
    [-1521.12,70.16],[-1519.44,66.24],[-1515.34,58.47],[-1510.94,51.86],
    ridgeStairs.toe,ridgeStairs.crest,[-1551,28.2]].map(([x,z])=>({x,z}));
  for(const speed of [2.05,6.1,12.2])replay('Hotel stairs, shore and far ridge',shore,speed);
}
{
  const {at,plantY}=hooks.KubachiSchool;
  const campus=(u,v)=>{const [x,z]=at(u,v);return {x,z}};
  const yard=campus(0,-8),bank=campus(-1.17,-50);
  assert.deepEqual(spots[4].slice(0,2),VillageRules.places[4]);
  const [sx,sz,a]=spots[4];
  active=groups.get(helpers.keyAt(sx,sz));
  for(const car of [0,3,8])assert(pass({x:sx,z:sz,a,car},sx,sz),'Blocked school arrival for car '+car);
  let adjusted=0;
  for(const [id,x,y,z] of JSON.parse(data('p6_7'))){
    if(id>4||x< -250||x> -80||z< -62||z>120||hooks.KubachiLantern.clear(x,z))continue;
    const root=plantY(x,z,y,terrain);
    assert(root!=null&&Math.abs(root-terrain(x,z))<.05,'School root height at '+[x,z]);
    if(y-root>.5)adjusted++;
  }
  console.log('School plants lowered by more than 50 cm',adjusted);
  assert(ground(yard.x,yard.z)-ground(bank.x,bank.z)>5.8,'School must be above culture centre');
  let climb=-Infinity;
  for(const [x,z] of atlas.routes[310]){
    if(z<7||z>111)continue;
    const h=ground(x,z);
    assert(h>=climb-.02,'Dip before end of school at '+z);
    climb=h;
    if(z>=40)for(const d of [-1.6,0,1.6])
      assert(Math.abs(ground(x+d,z)-ground(yard.x,yard.z))<.04,'School road must stay level at '+z);
  }
  assert(ground(-104,83)-ground(-84,83)>7,'Walk remains below grassy bank');
  for(const u of [-5,-3,-1.17,0,2,3.4,7.3]){
    const [x,z]=at(u,-29.3);
    active=groups.get(helpers.keyAt(x,z));
    assert(!helpers.footPass(person(x,z),x,z,ground(x,z)),'Opening in rear wall at '+u);
    assert(!helpers.footPass(person(x,z),x,z,ground(x,z)+1.4),'Jump through school at '+u);
    assert(!pass({x,z,car:0,a:2.08},x,z),'Drive through rear wall at '+u);
  }
  for(const speed of [2.05,6.1,12.2])replay('School courtyard',[
    campus(-28,-8),yard,campus(0,-4)
  ],speed);
  for(const v of [-40,-44,-49,-56,-65]){
    const [x,z]=at(4,v),y=terrain(x,z);
    assert(Number.isFinite(y)&&Math.abs(plantY(x,z,17,terrain)-y)<.05,'Floating shrubs at '+v);
  }
  assert.equal(plantY(-168,0,17,()=>null),null);
  assert.equal(plantY(-500,0,17,()=>null),17);
  const {path,plots,blocked}=hooks.KubachiBurialPath;
  const level=ground(...path[9]);
  // Probe across the bank including the narrow corner, not just along
  // the centreline. Check the soft verge and guard against a vertical lip.
  for(const [x,z] of path.filter(([,z])=>z>=62&&z<123)){
    const profile=Array.from({length:13},(_,i)=>ground(x-i,z));
    assert(Math.abs(profile[1]-level)<.035&&profile[3]-level<.7,'Abrupt trail edge at '+z);
    const steepest=Math.max(...profile.slice(1).map((h,i)=>h-profile[i]));
    assert(steepest<(z<90?1.1:1.85),'School bank too steep at '+z);
  }
  for(let z=63;z<=133;z+=2){
    assert(Math.abs(ground(-100.001,z)-ground(-99.999,z))<.01,'Gap on school slope at '+z);
  }
  for(let i=10;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i];
    for(let j=0;j<=32;j++){
      const h=ground(x+(u-x)*j/32,z+(v-z)*j/32);
      assert(Math.abs(h-level)<.1,'Rise on lower cemetery path '+[i,j,h]);
    }
  }
  const route=path.map(([x,z])=>({x,z}));
  for(const speed of [2.05,6.1,12.2])replay('Bazaar bridge to school road',route,speed);
  for(const [x,z] of path.slice(13,19)){
    assert(!blocked(x,z,.25,false),'Footpath clearance '+[x,z]);
    for(const bot of [{lane:{}},{police:'uaz'},{kin:{}},{pid:'@bus'}])
      assert(!pass({x,z,car:0,a:1.9,...bot},x,z),'Traffic entered footpath '+[x,z]);
  }
  for(const lot of plots){
    for(const [i,[a,b]] of lot.entries()){
      const [c,d]=lot[(i+1)%lot.length];
      assert(blocked((a+c)/2,(b+d)/2,.18,false),'Gap in cemetery enclosure');
    }
  }
  assert.equal(plots.length,1,'Only the east side has a burial ground');
  assert(!helpers.footPass(person(-71,82),-71,82,ground(-71,82)+1.47),'Jumped inside cemetery');
  // Use the same garage, loaded terrain, trees and hull tests as the game.
  // Isolate the drive from randomly arriving traffic.
  compileFunction(source('drive_motion'),['window'])(hooks);
  const world={atlas:{garage:atlas.garage,routes:[]},ground,scenery,ready:()=>true,
    pass(p,x,z){active=groups.get(helpers.keyAt(x,z));return pass(p,x,z)}};
  let drives=0;
  for(let car=0;car<atlas.garage.length;car++){
    assert(!world.pass({x:-84,z:83,car,a:0},-81,83),'Drove through cemetery fence '+car);
    for(let i=9;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
      const a=Math.atan2(dz,dx),n=ceil(hypot(dx,dz)/.4);
      for(let j=0;j<=n;j++){
        const X=x+dx*j/n,Z=z+dz*j/n;
        assert(world.pass({x:X,z:Z,a,car},X,Z),'Blocked trail '+[car,X,Z]);
      }
    }
    for(const fps of [15,30,60,120])for(const [from,to,dir] of [
      [path[14],path[17],1],[path[17],path[14],1],[path[16],path[18],1],[path[18],path[16],-1],
      [path[15],[-104,83],1],[[-104,83],path[15],1],[path[15],[-104,83],-1]
    ]){
      const [x,z]=from,dx=to[0]-x,dz=to[1]-z;
      const p={x,z,car,a:Math.atan2(dz*dir,dx*dir),speed:0};
      const hits=[],motion=hooks.KubachiDriveMotion(world,p,kind=>hits.push(kind));
      motion.reset();
      const remaining=()=>hypot(p.x-to[0],p.z-to[1]);
      for(let i=0;i<14*fps&&remaining()>.45;i++){
        motion.step(1/fps,Math.abs(p.speed)>4?0:dir);
        assert(Number.isFinite(p.roadY+p.roadPitch+p.roadRoll+p.chassis.y));
      }
      assert(remaining()<=.45&&!hits.length,'Trail drive '+[car,fps,from,to,dir,p.x,p.z,hits]);
      drives++;
    }
  }
  console.log('Cemetery trail and school bank',drives,'drives including reverse OK');
  for(const i of [14,15,16,17,18,19]){
    const [x,z]=path[i],[a,b]=path[i-1],[c,d]=path[i+1],L=hypot(c-a,d-b);
    const at=r=>({x:x+r*(d-b)/L,z:z-r*(c-a)/L});
    for(const r of [-4,-2,-.76,.76,2.75]){
      const p=at(r);
      assert(!blocked(p.x,p.z,.25,false),'Fence too close to dirt path '+[i,r]);
    }
    for(const speed of [2.05,6.1])replay('School meadow '+i,[at(2),at(0),at(-4)],speed);
  }
  replay('Former west plot',[{x:-90,z:78},{x:-84,z:83}]);
}
for(const [i,points] of scenery.yardRoutes.entries()){
  // Initialise at the left end so that the deck is climbed without a height hint.
  const route=[[-5.41,27.245],...points].map(([x,z])=>({x,z}));
  for(const speed of [2.05,6.1,12.2])replay('Wedding '+i,route,speed);
}
for(const [i,route] of approaches){
  for(const speed of [2.05,6.1,12.2])replay(names[i],route,speed);
}
for(const [a,b,p,q] of crossings)replay(a+'→'+b,[p,q]);
for(const [i,route] of extensions.entries())replay('link '+i,route);
console.log('Before road tests',errors.length,'failures',errors.slice(0,16));
for(const l of lanes)replay('road '+l.id,[l.a,l.b]);
console.log('Replayed',legs,'legs,',Math.round(metres),'m.',errors.length,'failed',errors.slice(0,30));

assert.equal(tiles.size,144);
assert.equal(seams.sectors,144);
assert.deepEqual(seams.missing,[],'Broken sector boundary');
assert.equal(byTile.size,144,'Isolated sector');
assert.deepEqual(missed,[],'Unreachable point on the village map');
assert.deepEqual(unresolved,[],'Unreachable section of road');
assert.deepEqual(errors,[],'Movement controller could not replay a planned path');
