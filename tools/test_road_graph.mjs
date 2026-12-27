import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {MayakTrack} from '../server/mayak_track.mjs';
import {RoadBuilder as graph} from '../server/road_builder.mjs';
import {sprintGrid,sprintStep} from '../server/mayak.mjs';

const atlas=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const spots=atlas.spots.map(p=>p.slice(0,2));
const {lines,snap,build}=graph;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
assert.ok(lines.length>1600);
assert.ok(lines.reduce((sum,[p,q])=>sum+distance(p,q),0)>51000);
assert.deepEqual(snap(...spots[5]),[-1567.4,119]);
assert.equal(snap(NaN,0),null);
for(const v of [null,[],[spots[5]],[[0,0],[0,NaN]],[[9000,0],[0,0]],Array(11).fill(spots[0]),
  [spots[0],spots[5],spots[0]],[[-1582,119],[-1550,119]],
  [[-1567,119],[-1550,119],[-1578,119]],[[-1567,119],[-1560,119],spots[7]]]){
  assert.ok(build(v).error);
}

const browser={};
const source=readFileSync('server/road_builder.mjs','utf8').replace('export const RoadBuilder','window.RoadBuilder');
runInNewContext(source,{window:browser});
function check(input){
  const plan=build(input);
  assert.ok(!plan.error,plan.error);
  const {anchors,points,via,length}=plan;
  assert.equal(via.length,anchors.length);
  assert.ok(length>=100&&length<=8000);
  assert.ok(distance(anchors[0],snap(...input[0]))<=24);
  assert.deepEqual(build(anchors),plan);
  assert.equal(JSON.stringify(browser.RoadBuilder.build(anchors)),JSON.stringify(plan));
  const road=MayakTrack.make(points);
  assert.equal(road.length,length);
  assert.equal(via[0],0);
  assert.equal(via.at(-1),length);
  via.forEach((m,i)=>{
    assert.ok(!i||m>=via[i-1]+15);
    assert.ok(distance(anchors[i],road.at(m))<4.08);
  });
  return road;
}
// These initial grids sit at junctions. The shifted point changes which
// way the optimal route leaves the intersection on a second calculation.
check([[-352.99,-271.52],[-1074.51,129.85]]);
check([[-336.7,-1072.1],[110.39,-1756.69]]);
const race=check([spots[5],spots[0],spots[7]]);
assert.ok(race.length>3100&&race.length<3800);
assert.ok(race.length>distance(spots[5],spots[7])*1.5);
const road=check(Array.from({length:10},(_,i)=>race.at(i*race.length/9).slice(0,2)));
const routes=[[0,2],[2,5],[5,7],[7,5],[10,3],[0,10],[3,7],[7,0],[11,13],[13,9],[10,7],[4,0],[2,7]];
for(const ids of routes)check(ids.map(k=>spots[k]));
for(const car of MayakTrack.models){
  const d={members:['a','b','c','d'],start:100000,until:950000,points:{},recovery:{},model:car};
  d.grid=sprintGrid(d,road);
  for(const [i,pid] of d.members.entries()){
    const [x,z,a]=d.grid[pid];
    sprintStep(d,{pid,x,z,a,car},null,d.start+50,()=>d,road);
    assert.equal(d.off[pid],undefined);
    assert.ok(Math.abs(d.meters[pid]+6.2*Math.floor(i/2))<.1);
  }
  for(let j=1;j<=Math.ceil(road.length/4);j++){
    const [x,z,a]=road.at(j*4);
    sprintStep(d,{pid:'a',x,z,a,car},null,d.start+50+250*j,()=>d,road);
    assert.equal(d.off.a,undefined);
  }
  assert.equal(d.first,'a');
  assert.equal(d.rescues.a,undefined);
}
// Reopening a saved route must never shift the starting grid another time.
let seed=6247017,accepted=0;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(let i=0;i<180;i++){
  const pins=Array.from({length:i%3===2?3:2},()=>{
    const [a,b]=lines[Math.floor(random()*lines.length)],t=random();
    return a.map((v,j)=>v+(b[j]-v)*t);
  });
  const plan=build(pins);
  if(!plan.error){assert.deepEqual(build(plan.anchors),plan);accepted++}
}
assert.ok(accepted>100);
console.log('Road graph: ready, routes match browser, 2–10 markers, all start slots, no recanonicalisation drift');
