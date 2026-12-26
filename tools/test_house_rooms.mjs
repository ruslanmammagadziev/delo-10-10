import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const sandbox={window:{}};
runInNewContext(readFileSync(new URL('../js/village/house_rooms.js',import.meta.url),'utf8'),sandbox);
const R=sandbox.window.KubachiRooms;
const routes=[
  [[0,-.876],[0,-3.38],[3.57,-3.38],[6.7,-3.38],[6.7,-1.82],[9.77,-1.82]],
  [[0,-.876],[0,-5.9],[-5.27,-5.9],[-5.27,-2.4]],
  [[0,-.876],[0,-10.72],[-3.29,-10.72],[-3.29,-9.77],[-5.57,-9.77]],
  [[0,-.876],[0,-7.27],[8.21,-7.27],[8.21,-11.86],[9.45,-11.86]],
  [[0,-.876],[0,-7.27],[3.55,-7.27],[3.55,-12.34]]
];
const parts=new Set();
for(const path of routes)for(const pts of [path,path.slice().reverse()])for(const fps of [15,24,60]){
  const p={ix:pts[0][0],iz:pts[0][1],furnish:{5:1,7:1}};
  for(const [x,z] of pts.slice(1)){
    const dx=x-p.ix,dz=z-p.iz,n=Math.ceil(Math.hypot(dx,dz)*fps/2.15);
    for(let i=0;i<n;i++){
      R.move(p,dx/n,dz/n);parts.add(R.name(p.ix,p.iz));
    }
    assert(Math.hypot(x-p.ix,z-p.iz)<.002,'Blocked at '+[p.ix,p.iz,x,z]);
  }
}
assert.equal(parts.size,8);
assert.equal(R.door({ix:0,iz:-.9}),'porch');
assert.equal(R.door({ix:9.77,iz:-1.82}),'deck');
assert.equal(R.door({ix:0,iz:-5.8}),'');
for(const [x,z,dx,dz] of [[0,-3.52,-12,0],[0,-5.39,12,0],[8.52,-9.4,-10,0],[-4.75,-6,0,-12],[0,-1.32,0,10]]){
  const p={ix:x,iz:z};
  R.move(p,dx,dz);
  assert(Math.hypot(x-p.ix,z-p.iz)<3,'Crossed partition or furniture '+[p.ix,p.iz]);
}
for(const [x,z] of [[undefined,NaN],[-.12,-1],[-5.531,-3.34],[9.62,-1.83],[.58,-10.65]]){
  const peers=[];
  for(let n=0;n<4;n++){
    const [u,v]=R.arrival(x,z,peers);
    assert(Number.isFinite(u)&&Number.isFinite(v)&&!R.blocked(u,v));
    assert(!peers.some(({roomPos:[a,b]})=>Math.hypot(u-a,v-b)<.66));
    peers.push({inside:21,roomPos:[u,v]});
  }
}
const standing={ix:1.23,iz:-11.48,furnish:{7:2}};
R.move(standing,-1,0);assert(standing.ix<.4);
R.move(standing,1,0);assert(standing.ix<.8);
console.log('All eight spaces, both exits, walls, furniture, four simultaneous arrivals and missing host pose OK');
