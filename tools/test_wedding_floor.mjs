import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window={};
runInNewContext(readFileSync('js/village/paltars.js','utf8'),{window});
runInNewContext(readFileSync('js/village/wedding_floor.js','utf8'),{window});
const make=()=>window.KubachiWeddingFloor([2,1,4,0,5,3].map((look,i)=>({name:'n'+i,look,profile:i})));
const player=(floor,u,v)=>({car:-1,action:'',...floor.coords(u,v)});
// The two views must agree even when their peer arrays arrive in
// different orders. An unanswered cue never moves the second player.
for(const kind of [0,1,2]){
  const stage=make(),a={...player(stage,-1,0),me:'a',action:'dance',prank:{kind,at:92,pass:true}};
  const b={...player(stage,1,0),me:'b',action:'dance',reply:{at:92,choice:2}};
  for(const [local,peer] of [[a,b],[b,a]]){
    const view=stage.frame(100,local,[{...peer,pid:peer.me}],1/60);
    assert.equal(view.joke.kind,kind);assert.equal(view.joke.age,8);
    assert(view.joke.bounce&&view.joke.pass);assert.equal(view.joke.recipient,0);
    assert.equal(view.joke.host.me,'a');assert.equal(view.joke.friend.me,'b');
  }
  assert(!window.KubachiJoke(112,a,[b]));
  b.reply.choice=1;assert.equal(window.KubachiJoke(100,a,[b]).recipient,1);
  assert.equal(window.KubachiJoke(100,a,[]).recipient,0);
  a.prank.pass=false;assert.equal(window.KubachiJoke(100,a,[]).recipient,1);
  b.reply.at=91;assert(!window.KubachiJoke(100,a,[b]).friend);
  a.inside=11;assert(!window.KubachiJoke(100,a,[b]));
}
const floor=make(),me=player(floor,-1.32,-2.04),dt=1/60;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turns=new Set(),sketches=new Set();
let previous;
const taps=new Set();
for(let i=0;i<7650;i++){
  const f=floor.frame(i*dt/.625-1,me,[],dt);
  assert.equal(f.cast.length,6);
  const pair=f.cast.filter(q=>q.action==='dance');
  // A new dancer replaces only the person they touched. The other
  // partner keeps dancing through the whole entrance and exit.
  assert.equal(pair.length,2,'empty circle or two couples at '+i);
  if(f.change){
    const {incoming,departing,time}=f.change;
    const a=f.cast[incoming],b=f.cast[departing];
    assert.equal(incoming%2,departing%2);
    if(time>-.54&&time<-.34){
      assert.equal(a.tap?.to,b.pid);
      assert(a.tap.amount>.95&&distance(a,b)<.67);
      taps.add(a.pid+'>'+b.pid);
    }
    if(time>5)assert(Math.hypot(b.u,b.v)>3.7);
  }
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
assert.deepEqual([...turns],['n0/n1','n1/n2','n2/n3','n3/n4','n4/n5','n0/n5']);
assert.equal(taps.size,6);
assert.equal(sketches.size,4);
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
// Stand right where a new partner would walk in. At 30 Hz the
// two changing dancers must still meet, touch and leave separately.
for(const side of [-2,2]){
  const stage=make(),p=player(stage,side,0);
  const seen=new Set();
  for(let i=0;i<30*123;i++){
    const f=stage.frame(i/30/.625-1,p,[],1/30);
    assert.equal(f.cast.filter(q=>q.action==='dance').length,2);
    if(!f.change)continue;
    const {incoming,departing}=f.change;
    const next=f.cast[incoming],prior=f.cast[departing];
    if(next.tap?.amount>.9)seen.add(incoming);
    assert(distance(next,prior)>.52);
    assert(distance(p,next)>.515&&distance(p,prior)>.515);
  }
  assert.equal(seen.size,6);
}
// Plain Dance works without an invitation. A reserved partner is never
// taken, a second solo player joins and leaving restores the guest.
for(const look of [0,2,1,4,5]){
  const stage=make(),a={...player(stage,-1.32,-2.04),look,me:'a',action:'dance',dancePick:1};
  const target=stage.cast[[0,1,3].includes(look)?2:3];
  let view;
  for(let n=0;n<210;n++)view=stage.frame(31+n*dt/.625,a,[],dt);
  assert.equal(view.partner,target);
  assert.equal(view.poses.get(a).action,'dance');
  assert.equal(view.poses.get(target).action,'dance');
  const b={...player(stage,1,-2),pid:'b',action:'dance',duet:target.pid};
  assert.notEqual(stage.frame(37,a,[b],dt).partner,target);
  b.duet='';assert.equal(stage.frame(38,a,[b],dt).partner,b);
  assert.equal(stage.frame(39,a,[],dt).partner,target);
}
// A friend must agree before either side can dance with them.
const q=player(floor,1,2);me.me='a';q.pid='b';me.duet='b';me.action='dance';
assert(!floor.frame(3,me,[q],dt).partner);
q.action='dance';q.duet='a';
const first=make().frame(20,me,[q],dt);
const second=make().frame(20,{...q,me:'b',pid:''},[{...me,pid:'a'}],dt);
assert.equal(first.partner,q);
assert(distance(first.poses.get(me),second.poses.get(second.partner))<1e-6);
console.log('Wedding floor OK: 6 alternating shoulder taps, 4 sketches, invitations, return and shared positions');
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
