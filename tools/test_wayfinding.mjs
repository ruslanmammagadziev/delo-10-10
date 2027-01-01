import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync as read} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {RoadBuilder} from '../server/road_builder.mjs';

const {spots,roads}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
const window={};
runInNewContext(read('js/village/navigator.js','utf8'),{window,RoadBuilder});

test('Village routes connect every pair of named atlas points in the requested order',()=>{
  for(const [x,z] of spots)for(const [X,Z] of spots){
    const path=RoadBuilder.directions(x,z,X,Z);
    assert(path?.length);
    assert.deepEqual(path[0],RoadBuilder.snap(x,z));
    assert.deepEqual(path.at(-1),RoadBuilder.snap(X,Z));
    for(const [u,v] of path)assert(Number.isFinite(u+v));
  }
  assert.equal(RoadBuilder.directions(NaN,0,5,10),null);
});

test('Navigator includes off-road legs, recalculates and recognises arrival',()=>{
  const p={x:spots[0][0],z:spots[0][1]};
  const nav=window.KubachiNavigator(p,roads),goal=spots[5];
  const a=nav.plan(goal,0);
  assert(a.points.length>5&&!a.near);
  assert(a.length>Math.hypot(goal[0]-p.x,goal[1]-p.z));
  [p.x,p.z]=spots[8];
  const b=nav.plan(goal,500);
  assert.deepEqual(b.points[1],RoadBuilder.snap(p.x,p.z));
  assert.notEqual(a.length,b.length);
  const c=nav.plan([p.x+1,p.z+1],510);
  assert.equal(c.near,true);
  assert.equal(c.points.length,2);
  assert.equal(c.length,Math.SQRT2);
});

test('A fast car does not get sent back to a road segment it has already passed',()=>{
  const [x,z]=spots[0],p={x,z};
  const nav=window.KubachiNavigator(p,roads),goal=spots[5];
  const path=nav.plan(goal,0).points;
  const i=path.findIndex(([X,Z],i)=>i>1&&Math.hypot(X-path[i-1][0],Z-path[i-1][1])>22);
  assert(i>1);
  const [a,b]=path[i-1],[X,Z]=path[i],len=Math.hypot(X-a,Z-b);
  const u=(X-a)/len,v=(Z-b)/len;
  p.x=a+2*u;p.z=b+2*v;
  nav.plan(goal,1000,true);
  p.x+=9*u;p.z+=9*v;
  const n=nav.plan(goal,1300);
  assert((n.aim[0]-p.x)*u+(n.aim[1]-p.z)*v>0);
});
