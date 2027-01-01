// Run from the game root with node tools/test_gate_drive.mjs.
// Use both shipped meshes. A flat mock road cannot reproduce this grade break.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
const hooks=globalThis;
const source=id=>read('js/village/'+id+'.js','utf8');
for (const file of ['circle_scene','fruit','family_estate','estate_site','special_cars','drive_motion','solids'])vm.compileFunction(source(file),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'],{filename:file})(hooks,{},null);
const plot=hooks.KubachiPlot, build=hooks.KubachiEstate, {world,local}=plot;
const atlas=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
plot.registerRoad(atlas);atlas.garage.push(...hooks.KubachiSport.specs);
const C=hooks.KubachiCircleScene;
const meshes=id=>{const raw=gunzipSync(read('site/highland/'+id+'.kz'));return C.parse(T,C.unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))).geometries};
const mats=Array.from({length:64},()=>new T.MeshBasicMaterial());
const high=source('highland');
// Keep the production triangle index, ground and solid tests without
// starting a renderer or loading unrelated districts.
const doWorld=vm.compileFunction(`const {abs,floor,hypot,cos,sin}=Math,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const tiles=new Map(),focus=[],scenery={blocksRock:()=>false},parkedCars=[];
let benches,estate;
${high.slice(high.indexOf('  function index('),high.indexOf('  const focus=' )).replace('let estate,household;','')}
${high.slice(high.indexOf('  function pass(p'),high.indexOf('  let lastCheck='))}
return {tiles,terrain,ground,index,pass,ready:()=>true,atlas,setEstate(value){estate=value}};`,['atlas','mats','T','window']);
const mWorld=doWorld(atlas,mats,T,hooks);
const {terrain}=mWorld;
for(const i of [5,6]){
 const g=new T.Group();g.position.set(300*i-2050,0,50);
 for(const [id,geo] of meshes('d'+i+'_7'))g.add(new T.Mesh(geo,mats[id]));
 plot.prepare(T,g,mats);
 mWorld.tiles.set(i+'_7',{g,grid:mWorld.index(g,true,true)});
}
const estate=build(T,new T.Scene(),{...plot,rooms:meshes('rooms'),terrain,loader:{load(p,c){c(new T.Texture())}}});
mWorld.setEstate(estate);

// The former garage front must be part of the spur now. A full-length
// vehicle can approach the shutter, but cannot drive through the building.
const bay=plot.layout.garage;
for(const [u,v] of [[-5.46,16.56],[-3.81,19.07],[-1.632,16.983]]){
  const [x,z]=world(u,v,0);
  assert(!estate.barrier(x,z,.23),'Invisible obstacle in the old garage footprint');
}
for(const dir of [0,Math.PI])for(const [car,dims] of atlas.garage.entries()){
  const end=bay.u-dims[1]/2000-.92;
  let prev;
  for(let u=-10;u<=end;u+=.08){
    const [x,z,a]=world(u,bay.v,dir),y=terrain(x,z);
    assert(mWorld.pass({x,z,car,a},x,z),'Approach blocked '+[u,car,dir]);
    if(prev!=null)assert(Math.abs(prev-y)<.029,'Abrupt garage approach '+[u,y-prev]);
    prev=y;
  }
  const [x,z,a]=world(bay.u,bay.v,dir);
  assert(!mWorld.pass({x,z,car,a},x,z),'Roller door must stop cars');
}
const short=x=>Math.round(1000*x)/1000;
const lanes=atlas.gateLanes;
assert.deepEqual(lanes.map(l=>l.id),[90,91],'Both atlas routes must be graded');
const align=({id,first,last})=>atlas.routes[id].slice(first+1,last);
assert.deepEqual(align(lanes[0]),align(lanes[1]).reverse(),'Lanes must share a centreline');
for(let z=55;z<83;z+=.2){
  const dz=Math.abs(terrain(-400.0005,z)-terrain(-399.9995,z));
  assert(dz<.002,'Discontinuous terrain at x=-400 z='+z);
}
// Insert an idle patrol on a known bearing. Disable random patrols and
// traffic so the rendezvous is deterministic at each simulation rate.
vm.compileFunction(source('patrol_draw'),['window'])(hooks);
const pursuit=source('pursuit').replace('let scan=0;','let scan=60;')
  .replace('return {step,cross,','return {beat,neighbourhood,step,cross,');
vm.compileFunction(pursuit,['window'])(hooks);
function cross({car,rcar,fps=30,patrol=false,start=0,reverse=false}){
  const player={x:-380,z:60,duelling:true,car:-1,a:0,speed:0,inside:0};
  const fail=()=>assert.fail('Impact in '+JSON.stringify({car,rcar,fps,patrol,start,reverse}));
  const motion=hooks.KubachiDriveMotion(mWorld,player,fail,fail);
  function npc(n,id){
    const points=atlas.routes[id];
    const i=lanes.find(l=>l.id===id).first+1+Math.max(0,id===90?start:-start);
    const [x,z]=points[i],[X,Z]=points[i+1],speed=3.8+(id%5)*.57;
    const b=motion.spawn(id,x,z,Math.atan2(Z-z,X-x),n,speed);
    b.lane={id,points,speed};b.waypoint=i+1;
    return b;
  }
  const cars=rcar!=null?[npc(car,90),npc(rcar,91)]:[npc(car,reverse?91:90)];
  const pd=hooks.KubachiPursuit(mWorld,player,motion,()=>{},()=>{});
  let joined=false;
  if(patrol){
    const b=cars.find(q=>q.lane.id===(reverse?91:90));
    assert.equal(b.car,7);b.lane=undefined;
    Object.assign(b,{pid:'patrol',nav:0,police:'uaz',idle:true,index:1});
    pd.beat.push(b);
  }
  let pitch=0,roll=0,lift=0,closest=Infinity;
  for(let i=0;i<fps*21;i++){
    if(patrol)pd.neighbourhood(1/fps);
    motion.step(1/fps);
    for(const b of cars){
      if(b.hitDelay>0)fail();
      if(b.police&&b.lane?.gate)joined=true;
      const v=local(b.x,b.z)[1];
      if(v>=-5&&v<=28){
        pitch=Math.max(pitch,Math.abs(b.roadPitch)*180/Math.PI);
        roll=Math.max(roll,Math.abs(b.roadRoll)*180/Math.PI);
        lift=Math.max(lift,b.lift);
      }
    }
    if(cars.length===2)closest=Math.min(closest,Math.hypot(cars[1].x-cars[0].x,cars[1].z-cars[0].z));
    if(cars.every(b=>b.id===90?local(b.x,b.z)[1]>30:local(b.x,b.z)[1]<-7)){
      const data={car,rcar,fps,patrol,start,reverse,pitch,roll,lift,closest,time:(i+1)/fps};
      assert(!patrol||joined,'Patrol bypassed traffic planner');
      assert(lift<.03&&pitch<10&&roll<5&&closest>2.25,JSON.stringify(data));
      return data;
    }
  }
  assert.fail('Did not clear the bend '+JSON.stringify({car,rcar,fps,patrol,start,reverse}));
}
const runs=[];
assert.equal(atlas.garage.length,12);
for(let car=0;car<atlas.garage.length;car++)for(const reverse of [false,true])runs.push(cross({car,reverse}));
for(const [car,rcar] of [[0,3],[3,1],[1,3],[5,8],[8,8],[8,5],[10,1],[11,7],[7,7]])runs.push(cross({car,rcar}));
for(const reverse of [false,true]){
  runs.push(cross({reverse,car:7,patrol:true}));
  for(const other of [0,1,3,7]){
    runs.push(cross({reverse,car:reverse?other:7,rcar:reverse?7:other,patrol:true}));
  }
  // Vary the meeting point on the bend with the longest and widest van.
  for(const start of [-6,-3,0,3,6])for(const fps of [15,30,60]){
    runs.push(cross({reverse,car:reverse?8:7,rcar:reverse?7:8,patrol:true,start,fps}));
  }
}
const max=k=>short(Math.max(...runs.map(r=>r[k])));
console.log('Gate bend OK · '+runs.length+' runs, both directions, oncoming vans and patrols',
  {maxSeconds:max('time'),maxPitch:max('pitch'),maxRoll:max('roll'),maxLift:max('lift'),
    minCentreGap:short(Math.min(...runs.map(r=>r.closest)))});

// Replay the demo start and the reverse approach using the player's
// inputs. Look at a point ahead, press either arrow and coast to hold pace.
function drive(car,reverse,fps=30){
  const points=align(lanes[+reverse]);
  const [x,z,a]=reverse?[-395.1345,83.0073,-1.924]:[...points[0],Math.atan2(points[1][1]-points[0][1],points[1][0]-points[0][0])];
  const player={x,z,a,speed:0,car,duelling:true};
  const motion=hooks.KubachiDriveMotion(mWorld,player,()=>assert.fail('Impact '+JSON.stringify({car,reverse})));
  let worst=0,pitch=0,roll=0,lift=0,speed=0;
  const d=([u,v])=>Math.hypot(u-player.x,v-player.z);
  for(let i=0;i<12*fps;i++){
    let j=points.reduce((best,pt,k)=>d(pt)<d(points[best])?k:best,0);
    worst=Math.max(worst,d(points[j]));
    while(j<points.length-1&&d(points[j])<4.75)j++;
    const [X,Z]=points[j];
    const delta=Math.atan2(Z-player.z,X-player.x)-player.a;
    const error=Math.atan2(Math.sin(delta),Math.cos(delta));
    motion.step(1/fps,player.speed<7.5?1:0,Math.abs(error)<.058?0:Math.sign(error));
    pitch=Math.max(pitch,Math.abs(player.roadPitch)*180/Math.PI);
    roll=Math.max(roll,Math.abs(player.roadRoll)*180/Math.PI);
    lift=Math.max(lift,player.lift);
    speed=Math.max(speed,player.speed);
    const v=local(player.x,player.z)[1];
    if(reverse?v< -7:v>30)return {car,reverse,fps,pitch,roll,lift,speed,worst,time:(i+1)/fps};
  }
  assert.fail('Player did not clear bend '+JSON.stringify({car,reverse}));
}

const playerDrives=[];
for(let car=0;car<atlas.garage.length;car++)for(const reverse of [false,true])for(const fps of [15,30,60]){
  const result=drive(car,reverse,fps);
  assert(result.worst<2&&result.lift<.03&&result.pitch<10&&result.roll<5&&result.speed>7,JSON.stringify(result));
  playerDrives.push(result);
}
// Actual shoulder on the road to the tower. Previously an 8 cm dip
// disabled the steering for nearly this entire right/left manoeuvre.
{
  const g=new T.Group();g.position.set(50,0,50);
  for(const [id,geo] of meshes('d7_7'))g.add(new T.Mesh(geo,mats[id]));
  mWorld.tiles.set('7_7',{g,grid:mWorld.index(g,true,true)});
  const a=.5435;
  for(const fps of [15,30,60,120])for(const side of [-2.4,0,2.4]){
    const p={x:24.8-side*Math.sin(a),z:29.85+side*Math.cos(a),a,speed:19,car:2,duelling:true};
    const m=hooks.KubachiDriveMotion(mWorld,p,()=>assert.fail('Unexpected shoulder collision'));
    let airborne=0;
    function steer(time,turn){
      for(let i=0;i<Math.round(time*fps);i++){
        m.step(1/fps,1,turn);
        if(p.airY!=null)airborne+=1/fps;
      }
    }
    steer(.22,0);steer(.27,1);
    assert(p.a>a+.09,'Lost right steering on graded shoulder '+[side,fps]);
    steer(.34,-1);steer(.35,0);
    assert(p.a<a-.015&&airborne<.05,'Lost left steering on graded shoulder '+[side,fps]);
    assert(p.speed>18&&!p.drifting);
  }
}
// This verge used to produce two false launches in 32 metres. Check the
// sprung body as well as tyre contact, and keep a genuine crest as control.
{
  const g=new T.Group();g.position.set(350,0,50);
  for(const [id,geo] of meshes('d8_7'))g.add(new T.Mesh(geo,mats[id]));
  mWorld.tiles.set('8_7',{g,grid:mWorld.index(g,true,true)});
  function passAt([x,z,a],offset,car,fps,pace,run){
    const p={car,x:x-Math.sin(a)*offset,z:z+Math.cos(a)*offset,a,speed:pace,duelling:true};
    const m=hooks.KubachiDriveMotion(mWorld,p,()=>assert.fail('Impact '+[x,offset,car,fps]));
    let jumps=0,gap=0,roll=0;
    for(let j=0;j<fps*run/pace;j++){
      const prev=p.chassis?.roll,air=p.airY!=null;
      m.step(1/fps,p.speed<pace?1:0,0);
      if(!air&&p.airY!=null)jumps++;
      if(prev!=null)roll=Math.max(roll,Math.abs(p.chassis.roll-prev)*fps);
      gap=Math.max(gap,p.lift);
      assert(!p.sway&&!p.drifting&&p.a===a);
    }
    assert(p.speed>pace-.7);
    return {car,fps,jumps,gap,roll};
  }
  const west=[-112.651,-65.569,.587],ridge=[379.1,20.021,3.128];
  for(const fps of [15,30,60,120]){
    for(let car=0;car<12;car++){
      const row=passAt(west,-2.6,car,fps,18,32);
      assert(row.jumps===0&&row.roll<1.2,JSON.stringify(row));
    }
    for(const [car,pace] of [[2,12],[7,18]]){
      const row=passAt(west,-3.4,car,fps,pace,32);
      assert(row.jumps===0&&row.roll<1.4,JSON.stringify(row));
    }
    const row=passAt(ridge,2.6,7,fps,18,38);
    assert(row.jumps===1&&row.gap>.15&&row.gap<.65,JSON.stringify(row));
  }
}
const peak=k=>short(Math.max(...playerDrives.map(r=>r[k])));
console.log('Gate player OK · '+playerDrives.length+' runs at 15/30/60 fps',
  {maxSeconds:peak('time'),maxPitch:peak('pitch'),maxRoll:peak('roll'),maxLift:peak('lift'),maxKmh:peak('speed')*3.6});
