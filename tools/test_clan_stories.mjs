import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../js/vendor/three.min.js';
import {MayakTrack} from '../server/mayak_track.mjs';
import '../js/village/clan_stories.js';
globalThis.MayakTrack=MayakTrack;
const {items,start,view,step,scene}=globalThis.KubachiClanStories;
const session=(key,count=1,seed=82)=>{
  const members=Array.from({length:count},(_,i)=>'p'+i),g={id:'round',key,seed,phase:0,lead:'p0',members,at:1e6};
  let now=g.at;
  start(g,now);
  const players=members.map(pid=>({pid,x:0,z:0,a:0,speed:0,car:-1,inside:0}));
  function info(i=0){
    const u=view(g,i,players,now);
    assert([u.x,u.z,u.r,...u.spawn].every(Number.isFinite));
    assert.doesNotMatch([u.detail,u.title,u.line].join(' '),/NaN|undefined/);
    assert(u.role&&u.step&&u.title&&u.detail&&u.actions.length<=3);
    return u;
  }
  for(const [i,p] of players.entries()){
    const [x,z,a]=info(i).spawn;
    Object.assign(p,{x,z,a});
    assert.equal(info(i).actions[0][0],'start');
  }
  function at(i=0,car=-1){
    const {x,z}=info(i);Object.assign(players[i],{x,z,car});
  }
  function tick(ms=0,i=-1,action=''){
    now+=ms;step(g,{players,now,dt:Math.min(.55,ms*.001),i,action});g.at=now;
  }
  function tap(i=0,action=info(i).actions[0]?.[0]){
    assert(action&&info(i).actions.some(a=>a[0]===action),g.key+' '+i+' '+action+' '+JSON.stringify(info(i)));
    tick(0,i,action);
  }
  function prep(){
    tap();
    for(let n=0;g.phase===1&&n<5;n++){
      for(let j=0;j<count&&g.phase===1;j++){
        if(players[j].away)continue;
        at(j);if(info(j).actions.length)tap(j);
      }
    }
    assert.equal(g.phase,2);
    const prev={...players[0]};
    players[0].x+=100;info();Object.assign(players[0],prev);
  }
  function finish(choice){
    assert.equal(g.phase,3,key+' '+JSON.stringify(g));
    at();tap();
    assert.equal(g.phase,4);
    for(let n=0;n<count&&g.phase===4;n++)if(!players[n].away)tap(n,'vote'+choice);
    assert.equal(g.choice,choice);
    at();tap();
    assert(g.end.reward>0&&g.end.reward<=items.find(t=>t.key===key).reward);
    const previous=JSON.stringify(g.end);
    tick(3500,0,'finish');assert.equal(JSON.stringify(g.end),previous);
    return g.end.title;
  }
  return {g,players,info,at,tap,tick,prep,finish};
};
function pass(s){
  const {g,players,info,at,tap,tick}=s;
  if(g.key==='master'||g.key==='power'){
    for(let n=0;n<players.length;n++)if(!players[n].away)at(n);
    for(let n=0;n<3;n++){
      if(g.key==='power')tick(1370);
      const seat=players.findIndex((p,j)=>info(j).actions.length);
      assert(seat>=0);
      const step=info(seat);
      if(g.key==='power')assert(step.meter>.36&&step.meter<.89);
      tap(seat,step.actions[g.key==='master'?g.stamp[2-g.beat]:0][0]);
    }
  }else if(g.key==='fridge'){
    at();tap();
    let turn=-1;
    for(let j=0;g.phase===2&&j<190;j++){
      if(g.cart.mark!==turn&&g.cart.mark<3){
        turn=g.cart.mark;
        tap(0,g.hazards[turn]<0?'right':'left');
      }
      tick(110);
    }
  }else if(g.key==='setup'){
    at(0,0);tap();tick(1200);
    at(0,0);tap();
    tick(1600);at(0,0);tap();
  }else{
    at();tap(0,'lure');
    for(let j=0;j<90&&g.phase===2;j++){
      players[0].x+=.156;
      players[0].z=-10;
      tick(110);
    }
  }
  assert.equal(g.phase,3,g.key+' '+JSON.stringify(g));
}
test('Both endings of each village episode, all group sizes, shuffled challenges and empty seats',()=>{
  const ends=new Set();
  for(const {key} of items)for(let n=1;n<=4;n++)for(const seed of [0,899,19873,8729394,0xfffffffe])
    for(const choice of [0,1]){
      const s=session(key,n,seed);
      if(seed===899)for(const p of s.players.slice(1))p.away=true;
      s.prep();pass(s);assert.equal(s.g.fault,0,key);
      ends.add(s.finish(choice));
    }
  assert.equal(ends.size,10);
});
test('Reject distant commands, no stolen role, complete after a teammate goes offline',()=>{
  for(const {key} of items){
    const s=session(key,4),{g,tick,tap,players,at,info}=s;
    const before=players[0].x;
    players[0].x=0;tick(50,0,'start');assert.equal(g.phase,0);
    players[0].x=before;tap();
    at(0);tick(0,0,'part1');assert.equal(g.done,0);
    tap(0);tick(0,0,'part0');assert.equal(g.done,1);
    for(const p of players.slice(1))p.away=true;
    at();tap();at();tap();
    pass(s);at();tap();
    players[2].away=false;
    tap(0,'vote1');tick(22000);assert.equal(g.phase,4);
    tick(2000,2,'vote0');assert.equal(g.phase,5);assert.equal(g.choice,1);
    at();tap(0,'finish');assert(g.end.reward>0);
  }
});
test('Different decisions change the run. Timed generator, engraving, broken brakes, road interception and shepherd',()=>{
  const h=session('power');h.prep();h.at();h.tap();assert.equal(h.g.fault,1);
  h.tick(1000);h.tap();assert.equal(h.g.beat,1);h.tick(1500,0,'spark0');assert.equal(h.g.beat,1);
  const b=session('master');b.prep();b.at();b.tap(0,'cut0'+((b.g.stamp[2]+1)%3));
  assert.equal(b.g.fault,1);assert.equal(b.g.beat,0);pass(b);
  const f=session('fridge');f.prep();f.at();f.tap();f.tap(0,'brake');
  f.tick(300,0,'brake');assert(!f.info().actions.some(a=>a[0]==='brake'));
  for(let n=0;n<55;n++)f.tick(510);
  assert.equal(f.g.fault,3);assert.equal(f.g.phase,3);
  const c=session('setup',2);c.prep();c.at(0,1);c.tap();c.players[0].away=true;
  for(let n=0;n<280;n++)c.tick(540);
  assert.equal(c.g.m,1060);assert.equal(c.g.v,0);c.at(1,1);c.tap(1);
  c.tick(100,1,'lights1');assert.equal(c.g.beat,1);c.tick(1500);c.tap(1);assert.equal(c.g.phase,3);
  const q=session('ram',2);q.prep();q.at();q.tap(0,'lure');q.players[0].away=true;
  q.tick(930);assert.equal(q.g.ram.leader,-1);
  q.at(1);q.tap(1,'bell');q.tick(220);assert(q.g.ram.v>3);
});
test('Scene props, camera lifecycle, both film scenes and cleanup',()=>{
  for(const {key} of items){
    const s=session(key),{g,players}=s,p=players[0];
    const world={scene:new T.Scene(),ground:()=>0,walkFloor:()=>0,orderCar:()=>true};
    const film={count:0,scene(){this.count++}};
    const stage=scene({T,p,cam:{yaw:0},world,film,canFilm:()=>true});
    function render(){
      const actors=stage.tick(g,0,players,g.at,.1);
      for(const row of actors)assert([row.a,row.x,row.z].every(Number.isFinite));
      world.scene.updateMatrixWorld(true);
      world.scene.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
      return actors;
    }
    render();render();assert.equal(film.count,1);
    s.tap();render();
    for(let n=0;n<3;n++){s.at();render();s.tap()}
    s.at();render();
    if(key==='setup')assert(render().some(a=>a.car===2));
    pass(s);s.at();render();render();
    assert.equal(film.count,2);s.finish(0);render();
    stage.dispose();assert.equal(world.scene.children.length,0);assert.equal(p.errandView,undefined);
  }
});
test('Each clue has one matching focus and a clear approach. Portrait camera includes the first clue and both cars',()=>{
  for(const {key} of items){
    const s=session(key),{g,players}=s,p=players[0];
    const world={scene:new T.Scene(),ground:()=>0,walkFloor:()=>0,orderCar:()=>true};
    const stage=scene({T,p,cam:{yaw:p.a},world});
    function draw(){
      const actors=stage.tick(g,0,players,g.at,1);
      world.scene.updateMatrixWorld(true);return actors;
    }
    const get=k=>world.scene.getObjectByName(k);
    function checkFrame(pt,title){
      const {eye,aim,fov}=p.errandView;
      const camera=new T.PerspectiveCamera(fov,390/844,.01,200);
      camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld();
      const {x,y,z}=pt.clone().project(camera);
      assert(z>0&&z<1&&Math.abs(x)<.89&&y>-.54&&y<.66,key+' '+title+' '+[x,y,z]);
    }
    const cast=draw(),cars=cast.filter(u=>u.car===2);
    assert(get('kit0')?.visible,key);
    const first=get('kit0');
    assert(Math.hypot(first.position.x-p.x,first.position.z-p.z)>1.5,key);
    for(const u of cast)assert(Math.hypot(first.position.x-u.x,first.position.z-u.z)>.97,'caller intersects '+key);
    if(key==='setup'){
      assert.equal(cars.length,2);assert(Math.hypot(cars[0].x-cars[1].x,cars[0].z-cars[1].z)>4.5);
      for(const u of cars)checkFrame(new T.Vector3(u.x,.86,u.z),'car '+u.pid);
    }
    s.tap();
    for(let n=0;n<3;n++){
      draw();
      const marker=get('focus'),obj=s.info();
      if(n===0){
        assert.equal(get('kit0'),first);
        if(p.errandView){
          checkFrame(first.position,'object');
          checkFrame(marker.tip.getWorldPosition(new T.Vector3()),'target');
        }
      }
      s.at();draw();
      assert(marker?.visible&&marker.tip&&marker.base);
      assert.deepEqual([marker.position.x,marker.position.z],[obj.x,obj.z]);
      assert(!get('kit'+n)?.visible,'clipping at '+key+' '+n);
      s.tap();
    }
    stage.dispose();
  }
});
