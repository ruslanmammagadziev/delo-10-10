import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {CupRoutes} from '../server/cup_routes.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {sprintGrid,sprintStep} from '../server/mayak.mjs';

const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../site/highland/atlas.kz',import.meta.url))));
const view={};
for(const file of ['family_estate','estate_site','resort']){
  compileFunction(readFileSync(new URL('../js/village/'+file+'.js',import.meta.url),'utf8'),['window'])(view);
}
// Apply the same hillside bend used in the live world beside the player's house.
view.KubachiPlot.registerRoad(atlas);
view.KubachiResort.registerRoads(atlas);
const {roads,spots}=atlas;
const dist=([x,z],[X,Z])=>Math.hypot(X-x,Z-z);
function onRoad([x,z]){
  return roads.some(([a,b,c,d])=>{
    if(x<Math.min(a,c)-2.6||x>Math.max(a,c)+2.6||z<Math.min(b,d)-2.6||z>Math.max(b,d)+2.6)return false;
    const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
    return Math.hypot(a+t*u-x,b+t*v-z)<2.6;
  });
}
assert.equal(CupRoutes.length,4);
assert.equal(new Set(CupRoutes.map(v=>v.name)).size,4);
assert.equal(CupRoutes[0].points,null);
const traces=[];
for(const [index,{name,note,points}] of CupRoutes.entries()){
  assert.ok(name&&note);
  const track=points?MayakTrack.make(points):MayakTrack;
  assert.ok(track.length>600&&track.length<3400,name);
  assert.ok(track.turns.length>=4,name);
  for(let j=1;j<track.points.length;j++)assert.ok(dist(track.points[j-1],track.points[j])>.05,name);
  const finish=[7,null,6,null][index];
  if(finish!=null)assert.ok(dist(track.points.at(-1),spots[finish])<28,name+' finish');
  const trace=[];
  for(let s=0;s<track.length;s+=4){
    const p=track.at(s);
    assert.ok(onRoad(p),name+' leaves the road at '+s);
    trace.push(p);
    for(const lane of [-1.44,1.44]){
      const [x,z]=track.at(s,lane);
      const q=track.project(x,z,s-4);
      assert.ok(q.gap<1.46&&Math.abs(s-q.m)<1,name+' lane ambiguity at '+s);
    }
  }
  // A repeated section into the bazaar is fine. A reversed or renamed
  // duplicate of an earlier race is not a separate stage.
  const shared=trace.filter(p=>traces.some(other=>other.some(q=>dist(p,q)<8))).length;
  assert.ok(shared<trace.length*.10,name+' duplicates an earlier course');
  traces.push(trace);
  for(const model of track.models){
    const d={model,members:['a','b','c','d'],points:{},recovery:{},start:1e5,until:1e5+track.limit};
    d.grid=sprintGrid(d,track);
    for(const [i,pid] of d.members.entries()){
      const [x,z,,car]=d.grid[pid];
      assert.equal(car,model);
      assert.ok(onRoad([x,z]),name+' grid '+pid);
      assert.ok(Math.abs(track.project(x,z).m+6.2*Math.floor(i/2))<.02,name+' grid projection');
      for(const other of d.members.slice(i+1))assert.ok(dist(d.grid[pid],d.grid[other])>2.85);
    }
    for(let k=1;k<=Math.ceil(track.length/6);k++){
      const [x,z]=track.at(6*k);
      sprintStep(d,{pid:'a',x,z,car:model},null,d.start+375*k,()=>d,track);
      assert.ok(!d.off.a&&!d.rescues.a,name+' false reset at '+6*k);
    }
    assert.equal(d.first,'a',name);
    assert.equal(d.points.a,track.gates.length);
    const [x,z]=track.at(track.length+1);
    const time=d.start+d.finish.a;
    for(const t of [time+100,time+1300])sprintStep(d,{pid:'b',x,z,car:model},null,t,()=>d,track);
    assert.equal(d.rescues.b,1);
    assert.equal(d.finish.b,undefined);
  }
  console.log(name,Math.round(track.length)+' m, '+track.turns.length+' bends');
}
