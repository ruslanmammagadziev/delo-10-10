// Deterministic solo and room replays, exercising actual Three.js objects.
import {strict as assert} from 'node:assert';
import T from '../js/vendor/three.min.js';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import '../js/village/errands.js';
const E=globalThis.KubachiErrands;
const hooks={};
for(const file of ['circle_scene','fruit','family_estate','estate_site']){
  const path='js/village/'+file+'.js';
  vm.compileFunction(read(path,'utf8'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'],{filename:path})(hooks,{},null);
}
const {KubachiEstate:build,KubachiPlot:plot,KubachiCircleScene:C}=hooks;
const raw=gunzipSync(read('site/highland/rooms.kz'));
const rooms=C.parse(T,C.unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))).geometries;
const estate=build(T,new T.Scene(),{...plot,rooms,loader:{load(_,cb){cb(new T.Texture())}}});
estate.update({...plot,hour:13,yardFarm:{shared:true,garden:true,secondBed:true,cow:true,sheep:true,hen:true,
  grove:{trees:[1,1,1],grill:true}}});
const {hypot}=Math;
const world={scene:new T.Scene(),ground(x,z){
  return estate.surface(x,z)??plot.y+build.grade(...plot.local(x,z),-5.62);
}};
function run(key,n=1,period=.05,seed=211){
  let now=800000;
  const members=Array.from({length:n},(_,i)=>'p'+i);
  const g={id:'trial',members,seed,key,started:now,phase:0};
  E.start(g,now);
  const players=members.map((pid,i)=>{
    const [x,z,a]=E.view(g,i,[],now).spawn;
    const height=world.ground(x,z);
    assert(!estate.barrier(x,z,.233,height),'blocked '+key+' #'+i);
    return {x,z,a,pid,car:-1,inside:0};
  });
  function move(i,x,z){[players[i].x,players[i].z]=plot.world(x,z,0)}
  const drawing=E.scene({T,world,p:players[0],cam:{yaw:players[0].a,pitch:0}});
  const view=(i=0)=>E.view(g,i,players,now);
  function step(action='',i=action?0:-1,dt=period){
    now+=dt*1e3;
    E.step(g,{dt,now,players,i,action});g.at=now;
    drawing.tick(g,0,players,now,dt,players.slice(1));
    const camera=players[0].errandView;
    if(camera)assert(camera.eye.distanceTo(camera.aim)>3);
    assert(!JSON.stringify(g).includes('null')||g.key==='herd');
  }
  function wait(t=1){for(let j=0;j<t/period;j++)step()}
  function go(x,z,i=0,pace=1.55){
    const [u,v]=plot.local(players[i].x,players[i].z),r=hypot(u-x,v-z);
    const steps=Math.ceil(r/(period*pace));
    for(let j=1;j<=steps;j++){
      move(i,u+(x-u)*j/steps,v+(z-v)*j/steps);step();
    }
    wait(.56);
  }
  function act(key,i=0){
    assert(view(i).actions.some(pair=>pair[0]===key),'expected '+key+' in '+JSON.stringify(view(i))+' '+JSON.stringify(g));
    step(key,i,0);
  }
  function dispose(){
    world.scene.updateMatrixWorld(true);
    world.scene.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
    drawing.dispose();
    assert.equal(world.scene.children.length,0);
    assert(!players[0].errandView);
    for(const p of players)assert(!p.carriedHandle);
  }
  return {g,view,players,step,act,wait,go,move,dispose};
}
for(const {key} of E.items){
  const t=run(key,4);
  t.players.forEach(p=>{p.x=0;p.z=0});
  for(const a of ['grab','serve','deliver','hold','share','rope','pull','whistle','lure','call'])t.step(a);
  assert.equal(t.g.phase,0);
  assert(!t.g.end);
  assert.deepEqual(t.g.grips,[-1,-1]);t.dispose();
}
for(const period of [.05,.24,.5]){
  for(const rope of [true,false]){
    const {act,g,go,wait,dispose,players}=run('sofa',1,period);
    act('grab');wait(.36);
    assert(players[0].carriedHandle);
    go(-5.8,9.01);go(-5.8,6.3);
    act(rope?'rope':'edge');wait(1.95);
    if(rope){
      go(-2.58,5.11);
      for(let i=0;i<5;i++){act('pull');wait(.85)}
    }else{
      go(-4.25,7.82);act('grab');go(-4.25,4.42);act('deliver');
    }
    wait(2.8);assert.equal(g.end.reward,280);
    dispose();
  }
}
{
  const {act,g,wait,step,go,move,dispose,players}=run('sofa',4,.19);
  act('grab');act('grab',1);act('hold',2);
  move(0,-6.86,9.3);move(1,-3.8,9.3);wait(.5);
  assert(g.x> -5.64);assert(players[1].carriedHandle);
  players[1].away=true;step();assert.equal(g.grips[1],-1);wait(4);
  move(0,-1.5,4.4);step();assert.equal(g.falls,1);wait(1);
  go(g.x-1.55,g.z);act('grab');wait(2.83);assert(players[0].carriedHandle);
  dispose();
}
for(const period of [.05,.24,.5])for(const share of [true,false]){
  const {act,g,go,wait,dispose}=run('cake',1,period);
  act('grab');
  go(9.93,7.55);act(share?'share':'keep');wait(.86);act('grab');
  go(13.3,7.55);go(13.64,4.86);
  act('serve');wait(2.4);
  assert.equal(g.end.reward,share?220:225);dispose();
}
{
  const {g,go,act,wait,view,dispose}=run('cake');
  g.tiers=1;
  act('grab');go(9.93,7.55);
  assert.equal(view().actions.length,1);assert.equal(view().title,'Последний ярус');
  act('keep');wait(.86);act('grab');go(13.29,7.55);go(13.64,4.86);
  act('serve');wait(2.4);assert.equal(g.end.title,'Торт пониже');
  dispose();
}
for(const action of ['call','photo']){
  const {g,step,move,act,wait,dispose}=run('herd',1,.13);
  move(0,15.92,-1.1);act('whistle');wait(1.4);
  for(let i=0;i<10&&!g.phase;i++){
    const h=g.sheep.find(o=>!o.home);
    move(0,h.x+.01,h.z-.2);act('lure');
    for(let j=0;j<22;j++){
      const f=j/21;move(0,h.x*(1-f)+18.62*f,h.z*(1-f)+2.77*f);step();
    }
    wait(1.7);
  }
  assert(g.phase);act(action);assert.equal(g.end.reward,action==='call'?240:220);dispose();
}
// Follow the exact HUD arrow, without knowledge of the intended route.
// Regripping from the side used to drive the sofa straight into a rail.
for(const key of ['sofa','cake'])for(const period of [.05,.11,.18,.27,.33,.45])for(const pace of [1.25,1.8]){
  const {players:[q],g,view,dispose,step}=run(key,1,period);
  for(let j=0;j<25/period&&!g.end;j++){
    const v=view(),action=v.actions.find(a=>!['put','rope','share'].includes(a[0]))?.[0];
    const dx=v.x-q.x,dz=v.z-q.z,d=hypot(dx,dz),m=Math.min(1,pace*period/Math.max(.01,d));
    if(!action&&d>.07&&!(key==='sofa'&&(g.phase===1||g.phase===4))&&!(key==='cake'&&g.phase===3)){
      q.x+=dx*m;q.z+=dz*m;
      assert(!estate.barrier(q.x,q.z,.233,world.ground(q.x,q.z)),key+' blocked at '+plot.local(q.x,q.z));
    }
    step(action||'',action?0:-1);
  }
  assert(g.end&&g.falls===0,key+' '+period+' '+pace);
  dispose();
}
console.log('Errands: 12 spawns, out-of-range rejection, 3 heartbeat rates, stair and pulley, partners, recovery, cake, flock, scene disposal OK');
