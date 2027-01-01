import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const scope={window:{},performance};
for(const id of ['hotel_rooms','resort'])runInNewContext(readFileSync('js/village/'+id+'.js','utf8'),scope);
const H=scope.window.KubachiHotel;
function guest(){
  const p={inside:8},cam={},noop=()=>{},live={people:[],wake:noop};
  const api=H.service({p,cam,b:noop,sheet:noop,list:noop,toast:noop,trip:{send:noop},live,close:noop,reset:noop,walk:{reset:noop}});
  api.enter();return {api,p,live};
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
