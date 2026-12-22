import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window={};
runInNewContext(readFileSync('js/village/wedding_floor.js','utf8'),{window});
const make=()=>window.KubachiWeddingFloor([2,1,4,0,5,3].map((look,i)=>({name:'n'+i,look,profile:i})));
const player=(floor,u,v)=>({car:-1,action:'',...floor.coords(u,v)});
const floor=make(),me=player(floor,-1.32,-2.04),dt=1/60;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turns=new Set(),sketches=new Set();
let previous;
for(let i=0;i<2700;i++){
  const f=floor.frame(i*dt/.625-1,me,[],dt);
  assert.equal(f.cast.length,6);
  const pair=f.cast.filter(q=>q.action==='dance');
  if(pair.length){
    assert.equal(pair.length,2);
    assert(distance(...pair)>1.9);
    turns.add(pair.map(q=>q.name).join('/'));
  }
  if(f.bar>19&&f.bar<20)sketches.add(f.gag);
  f.cast.forEach((q,j)=>{
    if(previous)assert(distance(q,previous[j])<.041,'guest cannot teleport');
    assert(Math.hypot(q.u,q.v)<4.35);
  });
  previous=f.cast;
}
assert.deepEqual([...turns],['n0/n1','n2/n3','n4/n5']);
assert.equal(sketches.size,2);
for(const stop of [24,27,48,68,90,102]){
  const floor=make(),p=player(floor,-1,-2);
  const pick=stop%6;p.duet='guest'+pick;p.action='dance';
  let f;
  for(let i=0;i<=360;i++)f=floor.frame(stop+(i-360)*dt/.625,p,[],dt);
  assert.equal(f.partner,floor.cast[pick]);
  assert.equal(f.cast[pick].action,'dance');
  assert.equal(f.eyes.length,2);
  assert(f.eyes.includes(f.poses.get(p)));
  const {x,z}=f.poses.get(p);Object.assign(p,{x,z,action:'',duet:''});
  let delay=Infinity;
  for(let i=0;i<600;i++){
    f=floor.frame(stop+i*dt/.625,p,[],dt);
    if(f.active)delay=Math.min(delay,i*dt);
    assert(!f.poses.has(p));
    for(const guest of f.cast.filter(g=>g.action==='dance'))assert(distance(p,guest)>.53);
  }
  assert(delay<4,'empty circle after stopping on beat '+stop);
}
// A friend must agree before either side can dance with them.
const q=player(floor,1,2);me.me='a';q.pid='b';me.duet='b';me.action='dance';
assert(!floor.frame(3,me,[q],dt).partner);
q.action='dance';q.duet='a';
const first=make().frame(20,me,[q],dt);
const second=make().frame(20,{...q,me:'b',pid:''},[{...me,pid:'a'}],dt);
assert.equal(first.partner,q);
assert(distance(first.poses.get(me),second.poses.get(second.partner))<1e-6);
console.log('Wedding floor OK: 3 turns, 2 sketches, invitations, return and shared positions');
// Invite a guest on the same side as the departing partner, mid-phrase.
for(const [start,i] of [[56,0],[61,1],[58,0],[32,5],[14,2]]){
  const floor=make(),p=player(floor,-1.4,-1.8);
  let min=Infinity;
  for(let j=-300;j<280;j++){
    if(j===0){p.action='dance';p.duet='guest'+i}
    const f=floor.frame(start+j*dt/.625,p,[],dt);
    const actors=[...f.cast,f.poses.get(p)||p];
    for(let a=0;a<actors.length;a++)for(let b=a+1;b<actors.length;b++)
      min=Math.min(min,distance(actors[a],actors[b]));
  }
  assert(min>.59,'overlap at '+start+' / '+i+' gap='+min);
}
