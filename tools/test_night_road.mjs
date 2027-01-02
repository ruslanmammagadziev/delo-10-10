// node tools/test_night_road.mjs — shared night events, sparse packets and bot sweeps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {RaceGarage as R} from '../server/race_garage.mjs';
import {RaceSim as S} from '../server/race_sim.mjs';
import {NightRoad as N} from '../server/night_road.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {CupRoutes} from '../server/cup_routes.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {roster} from '../server/race_ai.mjs';
import {sprintGrid,sprintView,sprintStep} from '../server/mayak.mjs';

const {abs,cos,sin,hypot}=Math,tracks=RaceSpec.tracks(CupRoutes,MayakTrack);
const window={RaceGarage:R};
const read=name=>readFileSync(new URL('../server/'+name+'.mjs',import.meta.url),'utf8');
runInNewContext(read('night_road').replace('export const NightRoad','window.NightRoad'),{window});
runInNewContext(read('race_sim').replace(/^import .*$/gm,'').replace('export const RaceSim=(()=>{',
  'window.RaceSim=(()=>{const R=window.RaceGarage,N=window.NightRoad;'),{window});
function race(route,model=0,level){
  const d={mode:'Outlaw',route,phase:'invite',members:['me'],names:{me:'me'},trim:{},model,
    host:'me',start:200000,until:560000,points:{},recovery:{},out:{}};
  if(level!=null)roster(d,'me',{count:3,level});
  d.phase='live';d.grid=sprintGrid(d,tracks[route]);return d;
}
// Sweep oriented rectangles at actual model dimensions rather than lane centres.
function overlap(A,B){
  const dx=A.x-B.x,dz=A.z-B.z;
  if(dx*dx+dz*dz>49)return false;
  const [w,l]=R.size[A.car],[W,L]=R.size[B.car],al=abs(cos(A.a-B.a)),si=abs(sin(A.a-B.a));
  return abs(cos(A.a)*dx+sin(A.a)*dz)<(l+al*L+si*W)/2000&&abs(cos(B.a)*dx+sin(B.a)*dz)<(L+al*l+si*w)/2000&&
    abs(cos(A.a)*dz-sin(A.a)*dx)<(w+al*W+si*L)/2000&&abs(cos(B.a)*dz-sin(B.a)*dx)<(W+al*w+si*l)/2000;
}
const count={block:0,ambush:0,traffic:0,poses:0,drivers:0};
for(const [route,track] of tracks.entries()){
  const d=race(route),zones=N.plan(d,track);
  assert.deepEqual(N.cars({...d,mode:'Cup'},track,d.start),[]);
  const advance=(m,n,side)=>{
    const p=race(route),[x,z]=track.at(n,side);
    p.meters.me=m;p.samples.me=[...track.at(m,side).slice(0,2),p.start];
    sprintStep(p,{pid:'me',car:p.model,x,z},null,p.start+900,()=>{},track);
    return p;
  };
  for(const {kind,id,m,end,open} of zones){
    count[kind]++;
    assert(m>90&&end<track.length-30);
    if(kind==='block'){
      const cross=(from,side,to,s)=>N.crossing(d,track,from,track.at(from,side),to,track.at(to,s));
      assert.equal(cross(m-6,1.65*open,m+6,1.65*open),null);
      assert.equal(cross(m-6,0,m+6,0)?.id,id);
      assert.equal(cross(m-1,-open*1.65,m+9,open*1.65)?.id,id);
      assert.equal(cross(m-9,-open*1.65,m+1,open*1.65),null);
      assert.equal(cross(m+2,-open,m-2,-open),null);
      assert(advance(m-5,m+5,open*1.65).meters.me>m);
      assert.equal(advance(m-5,m+5,-open*1.65).rescues.me,1);
    }else if(kind==='ambush'){
      const p=advance(m-66,m-60,open*1.65),stamp=p.start+900;
      assert.equal(p.ambushes[id],stamp);
      N.trigger(p,track,m,stamp+1000);
      assert.equal(p.ambushes[id],stamp);
      function car(t){return N.cars(p,track,stamp+t,m).find(q=>q.id===id)}
      assert.equal(car(0).m,m);
      assert(abs(car(0).side)===4.4&&car(3200).m>m&&car(3200).m<end);
      assert(abs(car(20000).m-end)<1e-5&&car(20000).speed===0);
      const cache=p.ambushes;sprintGrid(p,track);
      assert.deepEqual(p.ambushes,{});assert.equal(cache[id],stamp);
      N.trigger(d,track,m-62.1,d.start);
      assert.equal(d.ambushes[id],undefined);
      N.trigger(d,track,m-60,d.start+1000);
    }
  }
  const view=JSON.parse(JSON.stringify(sprintView(d)));
  let last=new Map();
  for(let t=0;t<=24000;t+=100){
    const now=d.start+t,m=track.length*t/24000,cars=N.cars(d,track,now);
    assert.equal(JSON.stringify(cars),JSON.stringify(window.NightRoad.cars(view,track,now)));
    assert.deepEqual(N.cars(d,track,now,m),cars.filter(c=>abs(c.m-m)<=160));
    assert.equal(N.near(d,track,now,m)?.ahead,cars.filter(c=>c.m>=m).sort((a,b)=>a.m-b.m).map(c=>c.m-m)[0]);
    const current=new Map();
    for(const c of cars){
      assert(!current.has(c.id));current.set(c.id,c);
      const prev=last.get(c.id);
      if(prev)assert(hypot(c.x-prev.x,c.z-prev.z)<1.15&&cos(c.a-prev.a)>.985);
      assert(c.speed>=0&&c.speed<11.5);
      if(c.kind==='traffic')assert(cos(c.a-track.at(c.m)[2])<-.8);
      const [x,z,a]=track.at(c.m,c.open*1.65);
      assert(!overlap({x,z,a,car:8},c));count.poses++;
    }
    last=current;
  }
  for(let model=0;model<12;model++)for(let level=0;level<3;level++){
    const p=race(route,model,level),copy=model===0&&level===2?structuredClone(p):null;
    while(p.tick<3600&&p.order.length<3){
      const prev=p.bots.map(id=>[p.meters[id],...p.ai[id]]),now=p.start+(p.tick+1)*100;
      assert(now<=p.until);S.driveBots(p,track,now);
      const bodies=[];
      for(const [i,id] of p.bots.entries()){
        if(p.finish[id])continue;
        const [m0,v0,s0]=prev[i],[v,side]=p.ai[id],m=p.meters[id],[x,z,a]=track.at(m,side);
        assert(m>=m0&&m-m0<2.446&&abs(side-s0)<.216&&v-v0<.91&&v0-v<.966);
        const body={x,z,a,car:p.grid[id][3],m,m0,side,s0};
        for(const other of bodies){
          assert(!overlap(body,other),`route ${route} model ${model} level ${level} tick ${p.tick}`);
          // A lane change on the inside of a bend can clip the rival's
          // corner between two authoritative 100 ms poses.
          if(hypot(x-other.x,z-other.z)>13)continue;
          for(const t of [.25,.5,.75]){
            const pose=b=>{
              const [x,z,a]=track.at(b.m0+(b.m-b.m0)*t,b.s0+(b.side-b.s0)*t);
              return {x,z,a,car:b.car};
            };
            assert(!overlap(pose(body),pose(other)),`crossed between ticks on route ${route} at ${p.tick}`);
          }
        }
        bodies.push(body);
        const zone=zones.find(q=>m>=q.m-5&&m<=q.end+4);
        if(zone){
          assert(zone.open*side>1.2);
          for(const c of N.cars(p,track,now,m))assert(!overlap(body,c));
        }
      }
    }
    assert.equal(p.order.length,3);count.drivers+=p.order.length;
    assert.equal(Object.keys(p.ambushes).length,zones.filter(z=>z.kind==='ambush').length);
    if(copy){
      for(let dt=557;dt<p.tick*100;dt+=557)window.RaceSim.driveBots(copy,track,p.start+dt);
      window.RaceSim.driveBots(copy,track,p.start+p.tick*100);
      for(const key of ['meters','ai','fuel','ambushes','finish'])assert.equal(JSON.stringify(copy[key]),JSON.stringify(p[key]));
    }
  }
}
// Two friends launch together. One phone predicts from an old grid for
// 1.6 seconds, while the other already sees both drivers pulling away.
for(const route of [0,1])for(let model=0;model<12;model++)for(const level of [0,1,2]){
  const track=tracks[route],p=race(route,model);
  p.members.push('friend');p.names.friend='second';p.phase='invite';
  roster(p,'me',{count:2,level});p.phase='live';p.grid=sprintGrid(p,track);
  const delayed=structuredClone(p);
  for(let t=1;t<=30;t++){
    const now=p.start+100*t;
    for(const [j,id] of ['me','friend'].entries()){
      const m=.018*t*t;
      p.samples[id]=[...track.at(m,j?1.44:-1.44).slice(0,2),now,.36*t];
      p.meters[id]=m;
      if(t>=16){
        const n=.018*(t-16)**2;
        delayed.samples[id]=[...track.at(n,j?1.44:-1.44).slice(0,2),now-1600,.36*(t-16)];
        delayed.meters[id]=n;
      }
    }
    for(const d of [p,delayed])S.driveBots(d,track,now);
    for(const id of p.bots){
      if(p.meters[id]<12)assert.equal(p.meters[id],delayed.meters[id]);
      assert(abs(p.meters[id]-delayed.meters[id])<.5);
      if(t===30)assert(p.meters[id]>-2);
    }
  }
}
// Reproduce two dropped renders in the same corner. The browser physics
// clamps dt to 77 ms but the race clock advances by the full interval.
runInNewContext(readFileSync('js/village/race_motion.js','utf8'),{window,RaceSpec});
let worst=0;
for(const [route,track] of tracks.entries()){
  const a=window.KubachiRaceMotion(),b=window.KubachiRaceMotion();
  const d=race(route,2,1);
  let snap,lastB=0,previous;
  for(let i=0;i<480;i++){
    const now=d.start+i*1000/60;
    S.driveBots(d,track,now);
    if(i%74===0)snap=structuredClone(sprintView(d));
    const nominal=a.frame(snap,track,now,1/60);
    if(i>277&&i<317||i>319&&i<339)continue;
    const actual=b.frame(snap,track,now,Math.min(.077,(i-lastB)/60));
    for(const [j,c] of actual.entries()){
      if(previous)assert(c.s>=previous[j].s&&c.s-previous[j].s<=30*(i-lastB)/60+.01);
      if(i===317||i===339)worst=Math.max(worst,Math.abs(nominal[j].s-c.s));
    }
    lastB=i;previous=actual;
  }
}
console.log('Largest position gap on return after a stalled frame',worst);
assert(worst<.5);
// Two simultaneous players brake together ahead of the bots. Their full
// snapshots are asynchronous. The faster pose stream must inform the
// client predictor without mutating the race authority or awarding places.
{
  const d=race(0,2),track=tracks[0];
  d.members.push('friend');d.names.friend='second';d.phase='invite';
  roster(d,'me',{count:2,level:1});d.phase='live';d.grid=sprintGrid(d,track);
  const clients=[window.KubachiRaceMotion(),window.KubachiRaceMotion()],snap=[],saved=[];
  let maxGap=0;
  for(let i=0;i<85;i++){
    const now=d.start+100*i,drivers=[];
    for(const [j,pid] of ['me','friend'].entries()){
      const m=Math.min(31,.022*i*i),speed=m<31?.44*i:0;
      const [x,z,a]=track.at(m,(j?1:-1)*(1.44+.02*Math.min(i,30)));
      Object.assign(d.meters,{[pid]:m});d.samples[pid]=[x,z,now,speed];
      drivers.push({pid,x,z,a,speed,car:d.grid[pid][3]});
    }
    S.driveBots(d,track,now);
    const states=clients.map((c,k)=>{
      if(i%(k?16:7)===0){snap[k]=structuredClone(sprintView(d));saved[k]=JSON.stringify(snap[k])}
      const u=c.frame(snap[k],track,now,.1,drivers[k].pid,drivers[k],[drivers[1-k]]);
      assert.equal(JSON.stringify(snap[k]),saved[k]);
      return u;
    });
    for(const j of [0,1]){
      const a=states[0][j],b=states[1][j];
      maxGap=Math.max(maxGap,hypot(a.x-b.x,a.z-b.z));
    }
  }
  console.log('Staggered full snapshots with live players, peak gap',maxGap);
  assert(maxGap<.8);
}
console.log('Night courses',tracks.length,count);
