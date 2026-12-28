// Reuse the exact production mesh fixture, not a flat mock or copied grade.
import {strict as assert} from 'node:assert';
import {readFileSync as read} from 'node:fs';
import vm from 'node:vm';
import T from '../js/vendor/three.min.js';
import {gunzipSync} from 'node:zlib';
import '../js/village/rescue_deal.js';
const fixture=read('tools/test_gate_drive.mjs','utf8');
const init=fixture.slice(fixture.indexOf('const hooks='),fixture.indexOf('const short='));
const {plot,world}=vm.compileFunction(init+'\nreturn {plot,world:mWorld}', ['vm','read','T','gunzipSync'])(vm,read,T,gunzipSync);
const R=globalThis.KubachiRescue;
world.scene=new T.Scene();world.orderCar=()=>true;
function play(n=1,dt=.1){
  const g={members:Array.from({length:n},(_,i)=>String(i)),started:10000,phase:0};
  let now=g.started;
  R.start(g,now);
  const players=g.members.map((pid,i)=>{
    const [x,z,a]=R.view(g,i,[],now).spawn;
    const b={x,z,a,pid,car:i===0?7:-1,inside:0,speed:0};
    assert(world.pass(b,x,z,world.ground(x,z)), 'spawn '+i);return b;
  });
  const scene=R.scene({T,world,p:players.at(-1),cam:{yaw:players[0].a}});
  assert.equal(R.view(g,-1,players,now).actions.length,0);
  function move(i,x,z,speed=0){
    const p=players[i];[p.x,p.z]=plot.world(x,z);p.speed=speed;
    assert(world.pass(p,p.x,p.z,world.ground(p.x,p.z)),'approach '+[x,z]);
  }
  const view=(i=0)=>R.view(g,i,players,now);
  function step(action='',i=-1){
    now+=dt*1000;
    R.step(g,{players,i,now,dt,action});
    const [car]=scene.tick(g,0,players,now,dt);
    assert.equal(car.car,3);
    assert(world.pass(car,car.x,car.z,world.ground(car.x,car.z)),'blocked Niva '+plot.local(car.x,car.z));
    if(!g.phase&&players.length===1){
      const {eye,aim,fov}=players[0].errandView;
      const camera=new T.PerspectiveCamera(fov,320/668,.05,1e3);
      camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld();
      for(const actor of [players[0],car])for(const front of [-2,2])for(const h of [.1,1.9]){
        const x=actor.x+Math.cos(actor.a)*front,z=actor.z+Math.sin(actor.a)*front;
        const q=new T.Vector3(x,world.ground(x,z)+h,z).project(camera);
        assert(q.y<.68&&q.y>-.36&&Math.abs(q.x)<.92,'bumper obstructed by HUD '+JSON.stringify(q));
      }
    }
    assert(!JSON.stringify(g).includes('null'));
  }
  function act(a,i=0){
    assert(view(i).actions.some(([k])=>k===a),a+' '+JSON.stringify(g));
    step(a,i);
  }
  function wait(t){for(let i=0;i<t/dt;i++)step()}
  function done(){
    world.scene.updateMatrixWorld(true);
    world.scene.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
    scene.dispose();assert.equal(world.scene.children.length,0);
    assert(!players[0].errandView);
  }
  return {g,players,step,act,wait,move,view,done};
}
for(const dt of [.05,.18,.43]){
  const {g,move,step,act,done,wait}=play(1,dt);
  step('sell',0);assert(!g.end);act('short');act('tow');
  for(let t=0;t<=6.2;t+=dt){
    const z=6.41-1.34*t;
    move(0,-12.47+.12*t,z,1.34);step();
  }
  wait(1);
  assert.equal(g.phase,3);
  move(0,-12.46,1.44);
  act('sell');assert.equal(g.end.reward,435);done();
}
// Replay a driver feathering the accelerator on the actual graded approach.
for(const fps of [15,30,60]){
  const {g,players:[p],step,act,done}=play(1,1/fps);
  act('pads');act('tow');p.duelling=true;
  const motion=globalThis.KubachiDriveMotion(world,p,()=>assert.fail('Unexpected vehicle impact'));
  for(let j=0;j<fps*14&&g.phase===2;j++){
    motion.step(1/fps,p.speed<1.56?1:0,0);
    step();
  }
  assert.equal(g.phase,3);assert.equal(g.loss,0);done();
}
{
  const {g,players,step,move,act,wait,done}=play(4);
  act('pads',1);act('tow');
  move(0,-12.21,4.1,9);step();assert(g.loss>0);
  act('push',2);players[0].away=true;step();act('winch',1);
  for(let n=0;n<9&&g.phase===2;n++){
    const z=13.65-g.m;
    move(1,-11.08,z);move(2,-14.91,z);
    act('wind',n%2+1);wait(1.1);
  }
  assert.equal(g.phase,3);
  act('tea',1);assert(g.end.reward<400);done();
}
{
  const {g,step,act,move,done}=play();
  act('pads');act('tow');move(0,-11.49,-2.28,12);step();
  assert(g.manual);
  assert(!g.end);done();
}
{
  const {g,act,move,wait,players,done}=play(2);
  act('pads',1);act('winch',1);
  for(let j=0;j<6&&g.phase===2;j++){
    move(1,-11.18,13.61-g.m);act('wind',1);wait(1.3);
  }
  assert.equal(g.phase,3);
  const [x,z]=plot.world(-13.46+.135*g.m,13.65-g.m,0);
  assert(Math.hypot(players[0].x-x,players[0].z-z)>4.3,'Do not pull the Niva through a stationary truck');
  assert(g.m>2.5);done();
}
console.log('Rescue: graded road and 4 starts, slow extraction, slip, handover, winch, missed hook, two endings and cleanup OK');
