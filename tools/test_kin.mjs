// Exercise the shipping schedule, on-foot paths and actual NPC drivetrain.
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const W={};
for(const id of ['life_lanes','kin_roads','kin_walks','kin_travel','drive_motion','guest_room','kin'])
  compileFunction(readFileSync('js/village/'+id+'.js','utf8'),['window'])(W);
const sites=W.KubachiLanes,routes=W.KubachiKinRoads.routes,walks=W.KubachiKinWalks;
const between=(i,j)=>Math.hypot(sites[i][0]-sites[j][0],sites[i][1]-sites[j][1]);
let time=0;
const clock=()=>({day:1,time,hour:7.5+time/135});
const family=i=>({subject:i%8,relative:{id:2010+i,look:2,name:'Тимур'}});
const atlas=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const world={atlas:{...atlas,routes:[],gateLanes:[]},pass:()=>true,ready:()=>true,ground:()=>0};
const p={x:0,z:0,a:0,speed:0,car:-1,inside:0};
const motion=W.KubachiDriveMotion(world,p),life={sites,clock};
const ui={pedestrians:{resident:q=>q,forget(){}}};
const trip={state:null};
const args={life,world,ui,p,trip,motion,family,between,routes};
const travel=W.KubachiKinTravel(args);
const count={walk:0,drive:0},departures=[];
const dist=(point,i)=>Math.hypot(point[0]-sites[i][0],point[1]-sites[i][1]);
for(const [i,t] of travel.trips){
  assert.notEqual(i,t.to);
  assert.ok(travel.reverse.get(t.to).includes(i));
  assert.ok(travel.reverse.get(t.to).length<=2);
  if(t.car<0){
    const path=walks.paths[i];
    assert.ok(path?.length>1,'walk '+i);
    assert.ok(dist(path[0],i)<4&&dist(path.at(-1),t.to)<4,'destination '+i);
    count.walk++;
  }else{
    count.drive++;
    const [j,d,points]=routes[t.id],legs=walks.legs[t.id];
    assert.equal(j,i);assert.equal(d,t.to);assert.equal(routes[t.id^1][0],d);
    for(const point of points)assert.ok(point.every(Number.isFinite));
    assert.ok(legs.every(leg=>leg?.length>1),'legs '+i);
    assert.ok(dist(legs[0][0],i)<4&&dist(legs[1].at(-1),d)<4);
  }
  const phases=new Set();
  let last;
  for(time=0;time<2227;time+=3){
    const s=travel.state(i);
    if(s.phase!==last){
      if(last==='home'&&s.phase==='out'&&s.car>=0&&!departures.some(([who])=>who===i))departures.push([i,time-s.elapsed]);
      if(s.phase==='visit')assert.ok(travel.incoming(s.to,clock()).includes(i));
      last=s.phase;
    }
    phases.add(s.phase);
    if(s.at==null){
      const {walker,vehicle}=travel.track(s);
      assert.ok(walker||vehicle);
      for(const obj of [walker,vehicle])if(obj)assert.ok([obj.x,obj.z,obj.a].every(Number.isFinite));
    }
  }
  assert.equal(phases.size,4,'schedule '+i);
  assert.equal(last,'home');
}
assert.equal(count.walk,Object.keys(walks.paths).length);
assert.equal(count.drive,routes.length);
assert.equal(sites.length-travel.trips.size,4);
console.log(count,'full departures',departures.length);
// Only one observed car at a time, no background traffic. Follow along from
// the side, test actual chassis movement rather than just sampled positions.
const speeds=[],missed=[];
for(const [i,start] of departures){
  const sim=W.KubachiKinTravel(args),t=sim.trips.get(i);
  for(const j of sim.trips.keys())if(j!==i)sim.trips.delete(j);
  const stages=new Set();let prev=null,worst=0;
  for(let frame=1;frame<t.seconds*12;frame++){
    const dt=1/12;
    time=start+frame*dt;
    const s=sim.state(i),k=sim.track(s),v=k.vehicle;
    stages.add(k.stage);
    p.x=v.x-16*Math.sin(v.a);p.z=v.z+16*Math.cos(v.a);
    sim.outside(dt,[p]);motion.step(dt);
    const c=motion.traffic()[0];
    if(!c){missed.push([i,'missing car',k.stage]);break}
    assert.ok(Number.isFinite(c.x+c.z+c.a+c.speed));
    if(prev)assert.ok(Math.hypot(c.x-prev.x,c.z-prev.z)<.72,'teleport '+i);
    prev={x:c.x,z:c.z};
    worst=Math.max(worst,Math.hypot(c.x-v.x,c.z-v.z));
    if(k.stage==='drive')speeds.push(c.speed);
  }
  if(stages.size!==5||worst>5)missed.push([i,stages.size,worst]);
  sim.clear();assert.equal(motion.traffic().length,0);
}
assert.ok(speeds.some(v=>v>4));
assert.equal(departures.length,routes.length);
assert.deepEqual(missed,[]);
// Keep the camera at the receiving kerb until the driver comes back from tea.
// The same chassis must park, open the correct door, then turn and leave.
for(const [i,start] of departures){
  const sim=W.KubachiKinTravel(args),t=sim.trips.get(i);
  for(const j of sim.trips.keys())if(j!==i)sim.trips.delete(j);
  const end=routes[t.id][2].at(-1);
  p.x=end[0]+16;p.z=end[1]+5;
  let car,parked=false,door=false,turned=false;
  const arrival=t.seconds-sim.track({...t,phase:'out',at:null,elapsed:0}).vehicle.lane.last;
  const dt=1/12;
  for(time=start+arrival-6;time<start+t.seconds+t.stay+t.seconds-1;time+=dt){
    const [walker]=sim.outside(dt,[p]);motion.step(dt);
    const c=motion.traffic()[0];
    if(!c)continue;
    if(!car)car=c;
    assert.equal(c.pid,car.pid);
    if(c.parked&&c.finished)parked=true;
    if(c.door&&walker){
      const u=walker.x-c.x,v=walker.z-c.z;
      assert.ok((v*Math.cos(c.a)-u*Math.sin(c.a))*c.door>0,'door side '+i);
      door=true;
    }
    if(c.kin.id===(t.id^1)&&c.speed>2&&c.kin.at>5){turned=true;break}
  }
  assert.ok(parked&&door&&turned,'round trip '+JSON.stringify({i,parked,door,turned}));
  sim.clear();
}
