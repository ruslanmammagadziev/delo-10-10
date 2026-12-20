import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
const T=createRequire(import.meta.url)('../js/vendor/three.min.js');
for(const file of ['memory','visits','cast','passers'])
  runInThisContext(readFileSync(new URL('../js/village/'+file+'.js',import.meta.url),'utf8'));
globalThis.KubachiAtlas={portrait:()=>'',face:()=>0};
const blank=()=>'',people={neighbor:()=>({root:new T.Group()})};
function game(data){
  let session,act,done;
  const memory=KubachiMemory(data);
  const S={mode:'walk',cast:KubachiCast(T,people),region:{ground:()=>0,walkable:()=>true,collide:(x,z)=>[x,z],
    colliders:Array.from({length:90},(_,i)=>({house:{door:[i,0,0],ry:0}}))},
    farm:{receive(v,g,c,a,d){session=v;act=a;done=d;},endVisit(){done();session=null;}}};
  const ctx={S,T,scene:new T.Scene(),quality:'low'};
  const passers=KubachiPassers(ctx,people,{},blank);
  const visits=KubachiVisits({ctx,people,passers,memory,data,panel:blank,row:blank,btn:blank,save:blank,wallet:blank,ping:blank,
    residents:[0,1,2].map(i=>({name:'t'+i,model:i+2,role:'test'}))});
  return {visits,memory,send:id=>act(id),get session(){return session;}};
}
const data={silver:0,farm:{veg:1},town:{trust:[0,0,0]}};
const g=game(data),list=g.visits.all;
assert.equal(list.length,67);
assert.equal(new Set(list.map(r=>r.key)).size,list.length);
assert.equal(new Set(list.map(r=>r.address)).size,list.length);
for(const r of list){
  g.visits.visit(r.i,false);
  assert.equal(g.session.r,r);
  g.send('tea');g.send('ask');const first=g.session.text;
  g.send('kind');assert.ok(g.memory.friend(r.i));
  g.send('return');assert.ok(g.session.mine);
  g.send('tea');assert.equal(data.silver,35*(r.i+1));
  g.send('ask');assert.notEqual(g.session.text,first);
  g.send('hurt');assert.ok(g.memory.angry(r.i));
  g.send('bye');g.visits.visit(r.i,true);assert.equal(g.session,null);
  g.visits.visit(r.i,false);g.send('peace');assert.ok(!g.memory.angry(r.i));
  g.send('tea');g.send('ask');g.send('kind');g.send('return');g.send('tea');g.send('treat');g.send('bye');
  assert.ok(g.memory.friend(r.i));
  assert.equal(data.silver,35*(r.i+1));
}
assert.equal(data.farm.veg,0);
assert.equal(data.town.memory.seals.length,8);
const loaded=game(JSON.parse(JSON.stringify(data)));
for(const r of loaded.visits.all){
  assert.ok(loaded.memory.friend(r.i)&&r.p.host&&r.p.invited&&r.p.keepsake);
  assert.ok(r.p.log.length<=6);
}
console.log('OK · '+list.length+' жителей, оба визита, продолжения, ссоры, примирение, сохранение, 8 узоров');
