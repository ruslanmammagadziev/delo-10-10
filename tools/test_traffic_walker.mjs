// Contact and stopping-distance tests. Exercise the same lane following,
// chassis, pedestrian controller and impact pose timing as the shipped build.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
const hooks={};
for(const name of ['drive_motion','footing','pedestrian_impact']){
  compileFunction(read('js/village/'+name+'.js','utf8'),['window'])(hooks);
}
const {garage}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
function trial({fps=60,initial=6,range=14,x=0,z=0,v=0,deck=0,car=0,barrier=Infinity}={}){
  const world={
    atlas:{garage,routes:[]},ground:()=>0,pass:()=>true,ready:()=>true,
    walkFloor:()=>deck,walkCeiling:()=>Infinity,footPass:(_,x)=>x<barrier
  };
  const p={x,z,a:Math.PI/2,inside:0,car:-1,speed:0};
  const walk=hooks.KubachiWalk(world,p),m=hooks.KubachiDriveMotion(world,p);
  const people=hooks.KubachiPedestrians(world);
  const c=m.spawn(17,-range,0,0,car,initial);
  c.lane={points:[[c.x,0],[60,0]],speed:initial};c.waypoint=1;
  let hit=false,fall=false,stop=false,first=Infinity,age=0,maxLift=0;
  walk.reset(deck);
  const dt=1/fps;
  for(let i=0;i<5*fps;i++){
    const ox=p.x,oz=p.z,before=!!p.hit;
    m.step(dt);
    p.speed=before?0:v;
    if(!before)walk.step(dt,0,v);
    people.player(p,m.traffic(),dt,ox,oz);
    if(!before&&p.hit){
      assert(!hit,'second hit whilst getting up');
      first=ox-c.x-garage[car][1]/2000;
      assert(first<=.219,'impact before the bumper reached the player');
    }
    if(p.hit){
      hit=true;fall||=p.hit.fall;age=p.hit.age;
      assert(!walk.jump(),'jump interrupted the impact');
    }else if(before)walk.reset(p.footY);
    if(!hit&&v===0){assert.equal(p.x,x);assert.equal(p.z,z)}
    maxLift=Math.max(maxLift,p.lift);
    if(c.speed<.1)stop=true;
    assert(p.x<barrier,'impulse crossed a wall');
  }
  assert(!p.hit,'never got up');
  return {hit,fall,stop,age,maxLift,first,x:p.x,z:p.z,car:c.x};
}

for(const fps of [15,24,30,60,120]){
  const safe=trial({fps});
  assert(!safe.hit&&safe.stop&&safe.car< -3,'No stopping margin');
  const surprise=trial({fps,range:3.4});
  assert(surprise.fall&&surprise.stop&&surprise.maxLift>.12&&surprise.age>3.2,'Expected a full knockdown');
  const obstacle=trial({fps,range:3.4,barrier:1.2});
  assert(obstacle.hit&&obstacle.x<1.2);
  const light=trial({fps,range:2.6,initial:2});
  assert(light.hit&&!light.fall,'Slow contact should stagger');
  const crossing=trial({fps,z:-1.68,v:3.6,range:4.5});
  assert(crossing.hit&&crossing.fall,'Fast crossing was missed');
  for(const miss of [{z:1.48},{deck:3.2},{z:-8,v:6,range:12}]){
    const clear=trial({fps,...miss});
    assert(!clear.hit&&!clear.stop&&clear.car>6,'Pedestrian on another path blocked a car');
  }
}
console.log('Traffic OK · reaction and stopping, bumper contact, stumble, fall and recovery, walls, crossing and bridge at 15–120 FPS');