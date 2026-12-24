// Exact 133 baked wedding guests plus the shifts used by yardAccess().
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import {roadPose} from '../server/chase.mjs';
const read=id=>readFileSync('js/village/'+id+'.js','utf8');
const meta=JSON.parse(readFileSync('art/kubachi/square.json','utf8'));
const api={KubachiCircleScene:{meta}};
for(const id of ['special_cars','drive_motion','pedestrian_impact','wedding_incident']){
  compileFunction(read(id),['window','KubachiPedestrians'])(api,api.KubachiPedestrians);
}
const landscape=read('landscape'),start=landscape.indexOf('  function yardAccess(g)'),end=landscape.indexOf('    g.position.set(-6,.44,-1)',start);
assert(start>=0&&end>start);
const shifts=compileFunction(landscape.slice(start,end)+'return aisle}return yardAccess({userData:{}})',['window'])(api);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...api.KubachiSport.specs);
const angle=26*Math.PI/180,C=Math.cos(angle),S=Math.sin(angle);
const at=(u,v)=>({x:-6+C*u+S*v,z:-1+S*u-C*v});
const depth=o=>S*(o.x+6)-C*(o.z+1);
const wall=api.KubachiWeddingIncident.wall;
function session(car,u,v){
  const crowdContacts=meta.heads.map(([X,Z,Y,yaw,s,look],i)=>{
    const [dx,dz]=shifts[i]||[0,0],x=X+62+dx,z=Z-34+dz;
    return {pid:'crowd'+i,x:-6-x,z:-1-z,spectator:{seated:i>=118&&i<132,look,female:!!(look%2),a:yaw*Math.PI/180,x,z,phase:.63*Math.sin(i*12.763)+.14*Math.cos(i*2.93)}};
  });
  const ground=()=>.454;
  const pass=(c,x,z)=>{
    if(c.weddingGuest)return Math.abs(C*(x+6)+S*(z+1))<=8.74&&Math.abs(depth({x,z}))<=8.27&&!wall(x,z,0,.148,.148,.454,2.11);
    const [,L,W,H]=garage[c.car];return !wall(x,z,c.a,L/2000,W/2000,.454,.454+H/1000);
  };
  const world={ground,pass,crowdContacts,ready:()=>true,floorFrame:{cast:[]},atlas:{garage,routes:[]}};
  const p={...at(u,v),inside:0,car,a:angle-Math.PI/2,speed:10};
  const drive=api.KubachiDriveMotion(world,p);drive.reset();
  const hit=new Set();
  const incident=api.KubachiWeddingIncident(world,p,(guest,driver)=>{assert.equal(driver,p);hit.add(guest.pid)});
  const tick=(h,input,peers=[])=>{
    drive.step(h,input);
    incident.step(h,peers);
    const f={cast:[]};incident.direct(f);
    return f;
  };
  return {world,p,drive,incident,tick,hit};
}
assert.equal(meta.heads.length,133);
for(const [u,v] of [[5.046,0],[-5.046,0],[-8.75,3.85],[8.75,-7.95],[0,5]]){
  const {x,z}=at(u,v);
  assert(wall(x,z,angle,2,.81,.454,2.1),'Furniture must remain solid');
}
let runs=0,peak=0;
for(let car=0;car<12;car++)for(const u of [-3,3]){
  const {p,tick,hit,incident}=session(car,u,-13);
  const fps=30;
  let far=-13;
  for(let j=0;j<6*fps;j++){
    tick(1/fps,j<2.6*fps?1:-1);
    far=Math.max(far,depth(p));
    peak=Math.max(peak,hit.size);
  }
  assert(far> -3,'Stopped before the dancers '+[car,u,far]);
  assert(depth(p)<-10.5,'Unable to reverse '+[car,u,depth(p),p.speed]);
  assert(hit.size>=4,'Missed crowd '+[car,u,hit.size]);
  for(let j=0;j<6*fps;j++)tick(1/fps,0);
  assert(!incident.active()&&!incident.report(),'Normal party did not resume');
  runs++;
}
const host=session(0,2.5,-13),other=session(-1,0,0);
host.p.speed=10;other.p.speed=0;
let synced=0;
for(let i=0;i<24;i++){
  host.tick(1/30,1);
  const peer={...host.p,pid:'driver',remote:true,travelSpeed:host.p.speed};
  const frame=other.tick(1/30,0,[peer]);
  const packet=host.incident.report();
  if(!packet)continue;
  assert(packet.length<=8);
  const data={car:0,x:peer.x,z:peer.z};
  roadPose({incident:packet},data);
  assert.equal(data.incident.length,packet.length);
  other.incident.receive(peer,data.incident);
  other.incident.receive(peer,data.incident);
  synced=Math.max(synced,[...frame.incident.state.values()].filter(q=>q.hit?.fall).length);
}
assert(synced>=4,'Remote group missing');
const quiet=session(-1,0,0);
for(let i=0;i<60;i++)quiet.tick(1/30,0);
assert(!quiet.incident.active());
console.log('Wedding crowd OK · '+runs+' drives, both sides and reverse, peak '+peak+' guests, '+synced+' visible remote falls, solid furniture and normal party');
