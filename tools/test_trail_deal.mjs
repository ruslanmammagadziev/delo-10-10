// From game root: node tools/test_trail_deal.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
import '../js/village/trail_deal.js';
const fixture=read('tools/test_gate_drive.mjs','utf8');
const pre=fixture.slice(fixture.indexOf('const hooks='),fixture.indexOf('for(const i of [5,6])'));
const {world,mats,meshes}=vm.compileFunction(pre+';return {world:mWorld,mats,meshes}', ['vm','read','T','gunzipSync'])(vm,read,T,gunzipSync);
const tile=new T.Group();
tile.position.set(-1150,0,50);
for(const [id,geo] of meshes('d3_7'))tile.add(new T.Mesh(geo,mats[id]));
world.tiles.set('3_7',{g:tile,grid:world.index(tile,true,true)});
world.scene=new T.Scene();world.orderCar=()=>true;
const R=globalThis.KubachiTrail;
function play(n,dt,seed){
  const g={members:Array.from({length:n},(_,i)=>'p'+i),started:10000,phase:0,seed};
  let now=g.started;
  R.start(g,now);
  const players=g.members.map((pid,i)=>{
    const [x,z,a]=R.view(g,i,[],now).spawn;
    const b={x,z,a,pid,car:i%2?7:3,inside:0,speed:0};
    assert(world.pass(b,x,z,world.ground(x,z)),'spawn '+i);
    for(const j of g.members.keys())if(j!==i){
      const site=R.view(g,j,[],now).spawn;
      assert(Math.hypot(site[0]-x,site[1]-z)>3.92);
    }
    return b;
  });
  const p=players[0],scene=R.scene({T,world,p}),view=(i=0)=>R.view(g,i,players,now);
  assert.equal(view(-1).actions.length,0);
  function step(action='',i=0){
    now+=dt*1000;
    R.step(g,{players,i,now,dt,action});
    scene.tick(g,0,players,now,dt);
    assert(Number.isFinite(p.x+p.z+p.speed));
  }
  step('winch');
  assert.equal(g.tracks[0].tows,0,'No winch outside mud');
  assert.equal(typeof p.trailGrip,'function');
  if(seed===22)step('low');
  let stuck=0,rescued=false,steps=0;
  while(!g.phase&&++steps<2500){
    const target=view(),q=g.tracks[0];
    assert(target.detail.length<=100&&target.title.length<=22);
    if(q.stuck){
      stuck++;
      const speed=p.speed;
      for(let j=0;j<90;j++){p.speed+=.061;p.trailGrip(1/60,1)}
      assert(p.speed<.28&&p.speed<speed);
      if(n>1){
        const helper=players[1];
        assert(!view(1).actions.some(([act])=>act==='pull0'));
        helper.x=p.x+7;helper.z=p.z+4;
        assert(view(1).actions.some(([act])=>act==='pull0'));
        step('pull0',1);rescued=true;
        assert(q.low&&!q.stuck&&q.until>now);
        helper.away=true;
      }else step('winch');
      continue;
    }
    p.a=Math.atan2(target.z-p.z,target.x-p.x);
    const count=Math.ceil(dt*60),h=dt/count;
    for(let j=0;j<count;j++){
      p.speed+=h*4.8;p.trailGrip(h,1);
      const x=p.x+Math.cos(p.a)*p.speed*h,z=p.z+Math.sin(p.a)*p.speed*h;
      const y=world.ground(x,z);
      assert(Number.isFinite(y));
      assert(R.clear(x,z),'outside route '+[x,z]);
      assert(world.pass(p,x,z,y),'blocked path '+[x,z]);
      assert(world.pass({...p,car:7},x,z,y),'UAZ blocked '+[x,z]);
      p.x=x;p.z=z;
    }
    step();
  }
  assert.equal(g.phase,1,'finish before timeout');
  assert.equal(g.helpers.p0,true);
  assert.equal(!!g.helpers.p1,n>1&&seed!==22);
  assert.equal(g.helpers.p2,undefined);
  assert.equal(g.found,3);
  assert.equal(p.trailGrip,undefined);
  assert.equal(stuck,seed===22?0:1);
  assert.equal(rescued,seed!==22&&n>1);
  step('seal0');assert.equal(g.dial,0,'must be at the chest');
  p.car=-1;p.speed=0;
  const {x,z}=view();
  assert(world.pass(p,x,z,world.ground(x,z)));
  Object.assign(p,{x,z});
  const names=['Солнце','Полумесяц','Гора'];
  const seq=view().detail.split(' — ')[1].split('.')[0].split(' → ').map(s=>names.indexOf(s));
  assert.equal(new Set(seq).size,3);
  if(seed===12){step('seal'+((seq[0]+1)%3));assert.equal(g.dial,0);assert.equal(g.bad,1)}
  seq.forEach((k,i)=>{
    if(n===4&&i===1){
      Object.assign(players[3],{x,z,car:-1});
      step('seal'+k,3);
      assert.equal(g.helpers.p3,true);
    }else step('seal'+k);
  });
  assert.equal(g.phase,2);
  step(n>1?'museum':'craft');
  assert(g.end.reward>=620&&g.end.reward<=R.items[0].reward);
  assert.equal(g.end.reward,620+(seed===12?0:40)+(rescued?60:stuck?0:45));
  scene.dispose();assert.equal(world.scene.children.length,0);
}
for(const dt of [.05,.165,.33,.55])for(const n of [1,2,3,4])for(const seed of [11,12,22])play(n,dt,seed);
console.log('Trail: 48 runs on d3_7, 1–4 drivers, both cars, low range, mud, solo winch and partner pull, disconnect, 3 signs, lock reset, both endings and cleanup OK');

// In addition to low-rate network samples, use the actual game throttle,
// suspension, collision and steering controller to drive all seven legs.
for(const fps of [15,30,60])for(const car of [3,7])for(const low of [false,true]){
  const g={members:['a'],started:0,seed:1,phase:0},dt=1/fps;R.start(g,0);
  const [x,z,a]=R.view(g,0,[],0).spawn,p={x,z,a,car,duelling:true,speed:0};
  const motion=globalThis.KubachiDriveMotion(world,p,()=>assert.fail('Impact on slope'));
  const scene=R.scene({T,p,world});let maxY=0;
  for(let f=0;f<fps*100&&!g.phase;f++){
    const now=f*dt*1000;
    const action=f===0&&low?'low':g.tracks[0].stuck?'winch':'';
    R.step(g,{players:[p],i:0,now,dt,action});
    scene.tick(g,0,[p],now,dt);
    const v=R.view(g,0,[p],now);
    const error=Math.atan2(v.z-p.z,v.x-p.x)-p.a;
    const turn=Math.atan2(Math.sin(error),Math.cos(error));
    motion.step(dt,p.speed<7.6?1:0,Math.abs(turn)<.062?0:Math.sign(turn));
    maxY=Math.max(world.ground(p.x,p.z),maxY);
  }
  assert.equal(g.phase,1,'Trail not crossed '+JSON.stringify([fps,car,low,p.x,p.z,g.tracks]));
  assert(maxY-world.ground(x,z)>35,'Expected a real climb');
  assert.equal(g.tracks[0].tows,low?0:1);
  scene.dispose();
}
console.log('Trail: drive_motion gas and arrows OK at 15/30/60 FPS, low gear and winching on the full climb');
