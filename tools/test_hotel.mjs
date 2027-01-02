import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const scope={window:{},performance};
for(const id of ['hotel_rooms','resort'])runInNewContext(readFileSync('js/village/'+id+'.js','utf8'),scope);
const H=scope.window.KubachiHotel;
function guest(){
  const p={inside:8},cam={},noop=()=>{},live={people:[],wake:noop};
  const trip={send:noop};
  const api=H.service({p,cam,b:noop,sheet:noop,list:noop,toast:noop,trip,live,close:noop,reset:noop,walk:{reset:noop}});
  api.enter();return {api,p,live,trip};
}
test('Same walkable stair connects both levels, neither rail can be crossed',()=>{
  const {p,api}=guest();
  const go=(dx,dz,n)=>{for(let i=0;i<n;i++)assert(H.move(p,dx,dz))};
  go(.05,0,199);assert(H.stairs(p.ix,p.iz));
  for(let i=0;i<60;i++)H.move(p,0,.05);
  assert(H.stairs(p.ix,p.iz));
  go(.05,0,145);assert.equal(H.height(p),-4);
  go(0,.05,126);go(-.05,0,175);
  assert(H.swimming(p)&&H.wet(p));
  api.act('edge');assert(!H.swimming(p)&&H.pass(p.ix,p.iz,true));
  for(const key of ['steam','sauna']){
    api.act(key);assert(H.wet(p)&&H.pass(p.ix,p.iz,true));
    api.act('bath');assert(p.sitting);api.act('up');assert(!p.sitting);
  }
  api.act('landing');go(-.05,0,213);
  assert(!H.wet(p)&&!p.lower&&H.height(p)===0);
});
test('All five dishes, an occupied seat and standing back on the aisle',()=>{
  const {p,api,live}=guest();
  api.act('table');assert(p.sitting);
  const seat={...p};live.people.push(seat);
  for(let i=0;i<5;i++){api.act('order'+i);assert.equal(p.dish,i+1)}
  api.act('up');assert(H.pass(p.ix,p.iz,false));assert(!p.sitting&&!p.dish);
  api.act('sit');assert(!p.sitting||p.ix!==seat.ix||p.iz!==seat.iz);
  api.clear();assert(!p.sitting&&!H.wet(p));
});
test('Every spa and restaurant seat has a clear approach',()=>{
  for(const [x,z] of H.chairs)assert([0,1,2,3].some(j=>H.pass(x+.88*Math.cos(j*Math.PI/2),z+.88*Math.sin(j*Math.PI/2),false)));
  for(const x of H.lounges)assert(H.pass(x,6.1,true));
});
test('Both sliding leaves respect the approach, balcony railing and return from outside',()=>{
  const {p,api}=guest();
  api.act('balcony');
  const walk=(dx,dz,n)=>{for(let i=0;i<n;i++)H.move(p,dx,dz)};
  walk(0,.05,30);assert(p.iz<H.balcony.z);
  assert(!H.doorway(H.balcony.x,.26,.28));
  assert(H.doorway(H.balcony.x,.26,.4));
  for(let i=0;i<32;i++)H.slide(p,[],1/60);
  assert.equal(p.balconyOpen,1);
  walk(0,.05,120);assert(p.iz>12.75&&p.iz<13);
  for(let i=0;i<60;i++)H.slide(p,[],1/60);
  assert.equal(p.balconyOpen,0);
  walk(.05,0,85);
  for(let i=0;i<30;i++)H.slide(p,[{...p,ix:H.balcony.x,iz:10}],1/60);
  assert.equal(p.balconyOpen,1);
  walk(0,-.05,100);assert(p.iz>H.balcony.z);
  walk(-.05,0,85);walk(0,-.05,35);assert(p.iz<9);
  assert(!H.pass(H.balcony.x,10,true,.26,1));
});
test('Spa guests sit on the chosen side, respect a full bench and return to the aisle',()=>{
  for(const [x] of H.baths)for(const d of [-1,1]){
    const {p,api,live}=guest();
    const ix=x+2.35*d;
    Object.assign(p,{lower:true,ix,iz:-7.35});
    api.act('bath');assert(p.sitting&&Math.abs(p.ix-ix)<.2);
    live.people.push({...p});api.act('up');assert.equal(p.ix,ix);
    api.act('bath');assert(p.sitting&&Math.abs(p.ix-live.people[0].ix)>1);
    api.act('up');
    live.people=Array.from({length:7},(_,i)=>({...p,sitting:true,ix:x+1.12*(i-3),iz:-8.37}));
    api.act('bath');assert(!p.sitting);assert.equal(p.ix,ix);
    live.people[2].stale=true;api.act('bath');assert.equal(p.ix,x-1.12);
  }
});
test('Simultaneous party and village claims converge using network seats, even before interpolation',()=>{
  for(const party of [false,true])for(const x of [-14,-5,1]){
    const group=Array.from({length:4},()=>guest());
    for(const [i,{p,api,live,trip}] of group.entries()){
      Object.assign(p,{lower:true,ix:x,iz:x===1?6.2:-6});
      if(party)trip.state={me:String(i),peers:[]};else live.seat=String(i);
      api.act(x===1?'rest':'bath');
    }
    for(let k=0;k<4;k++){
      const poses=group.map(({p},i)=>({pid:String(i),...p,roomPos:[p.ix,p.iz],ix:0,iz:0}));
      for(const [i,{api,live,trip}] of group.entries()){
        const peers=poses.filter((_,j)=>i!==j);
        if(party)trip.state.peers=peers;else live.people=peers.map(q=>({pid:q.pid,net:{...q,ix:q.roomPos[0],iz:q.roomPos[1],roomPos:null}}));
        api.tick(k*250);
      }
    }
    assert.equal(new Set(group.map(g=>g.p.ix)).size,4);
    for(const {api,p} of group){assert(p.sitting);api.act('up');assert.equal(p.ix,x)}
  }
});
