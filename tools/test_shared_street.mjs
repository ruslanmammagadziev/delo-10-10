import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {readDistrict} from '../server/shared_street.mjs';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const normal=[1,7,0,0,3,4,0,2,1,0,0];
const van=[2,-6,2,2,7,0,1,2,0,0,0,1,1,-.5,0,1,0,0];
const patrol=[3,-5,2,2,-1,0,1,2,0,0,0,2,1,0,1,1,0,0];
const area={rows:[normal,van,patrol]};
const foot={x:0,z:0,a:0,car:-1,inside:0};
const invalid={rows:[...area.rows,normal,[],[5,7,0,0,999,3,0,0,0,0,0],
  [6,150,0,0,1,5,0,0,0,0,0],[7,2,0,0,1,3,0,0,0,'name',0]],stop:[10000,1,15000],name:'hidden'};
assert.deepEqual(readDistrict({district:invalid},foot,42),{...area,at:42});
assert.equal(readDistrict({district:area,inside:22},foot,42),undefined);
assert.equal(readDistrict({district:area},{...foot,ride:'seated'},42),undefined);
const db=new PGlite();
const sql=async(parts,...vals)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),vals)).rows;
const call=(id,op,data)=>play(sql,{id,name:id},{op,...data});
let seq=Date.now()-400;
const pose=(data={})=>({...foot,seq:++seq,...data});
try{
  await schema(sql);
  for(const id of 'abc')await call(id,'load');
  const {room,invite,me}=await call('a','tripOpen',{pose:pose({car:3})});
  const b=await call('b','tripJoin',{invite,pose:pose()});
  const c=await call('c','tripJoin',{invite,pose:pose({x:390})});
  const sync=(id,seat,data,op='tripSync')=>call(id,op,{room,seat,pose:pose(data)});
  await sync('a',me,{car:3,district:{...area,stop:[1950,1,2200]},street:[],cabin:Array(18).fill(0)});
  const peer=(await sync('b',b.me)).peers.find(u=>u.pid===me);
  assert.deepEqual(peer.district.rows,area.rows);
  assert.deepEqual(peer.district.stop,[1950,1,2200]);
  assert(!peer.cabin&&!peer.street);
  assert(!(await sync('c',c.me,{x:390})).peers.some(u=>u.district));
  const pulse=await sync('b',b.me,{},'tripPulse');
  assert(!JSON.stringify(pulse).includes('district'));
  await sync('a',me,{car:3});
  assert(!(await sync('b',b.me)).peers.some(u=>u.district));
}finally{await db.close()}
console.log('PASS private room scope, validation, negative door angle, stale removal, hidden rider channels');

const context={window:{}};
for(const name of ['arrest','shared_street'])
  runInNewContext(readFileSync('js/village/'+name+'.js','utf8'),context);
class Vector3{constructor(x,y,z){Object.assign(this,{x,y,z})}}
const world={ground:()=>0,atlas:{garage:Array.from({length:12},()=>[0,4460,1770,1480,0,0,0,0,0,0,0,0,0,-227])}};
const fresh=()=>({...foot,car:3,look:1,hero:2,paint:0,speed:0});
const ego=fresh(),cars=[{...fresh(),pid:'laneBB',x:3},{...fresh(),pid:'patrol',car:7,police:'uaz',idle:true}];
const trip={now:()=>clock,state:{room:'room',hostSeat:'host',me:'friend',started:1,peers:[]}};
let clock=10000;
const custody=context.window.KubachiArrest({Vector3},world,ego);
const street=context.window.KubachiSharedStreet(ego,trip,{traffic:()=>cars},{actors:()=>[]},custody,()=>13.2);
const host={...fresh(),pid:'host',district:{at:clock,...area}};
trip.state.peers=[host];
const step=()=>street.update([host],1/60);
step();
assert.equal(street.hour(10),13.2);
assert.equal(street.traffic(cars).length,3);
assert.equal(street.contacts([]).length,2);
assert(ego.hiddenTraffic(cars[0]));
assert(!ego.hiddenTraffic({...cars[1],idle:false}));
assert(!ego.hiddenTraffic({...cars[0],id:8001}));
const observed=street.traffic(cars)[0];
assert(ego.readDistrict().rows.every(row=>row[1]!==7));
for(let f=0;f<18;f++){clock+=1000/60;step()}
assert(observed.x>7.8&&observed.x<8.4);
assert.equal(street.traffic(cars)[0],observed);
host.district.stop=[2020,-1,2500];
step();
let actors=street.actors([host]);
assert.equal(actors.length,3);
assert(actors.every(q=>typeof q.stopPose==='function'));
const hero=actors.find(q=>q.pid.startsWith('stopHero'));
assert.equal(hero.hero,2);
const start=hero.x;
clock+=500;
host.district={...host.district,at:clock,stop:[9200,-1,2500]};
step();
assert(hero.x-start>2);
assert.equal(street.nameplate(host),hero);
assert(!custody.active);
const view={visible:true};
actors[0].stopPose({},view);
host.car=-1;
step();
assert.equal(street.actors([host]).length,2);
delete host.district.stop;
step();
assert.equal(street.actors([host])[0],host);
assert.equal(street.nameplate(host),host);
// The lead seat in a convoy may be a guest, while the host drives an
// independent escort. Hand over police separately from ambient traffic.
trip.state.hostSeat=trip.state.me;
trip.state.chase={driver:'host',phase:'live'};
step();
assert.equal(street.traffic(cars).length,1);
assert(ego.hiddenTraffic(cars[1])&&!ego.hiddenTraffic(cars[0]));
assert(!street.contacts([]).length);
trip.state.chase.phase='invite';
host.district.rows=[[0,...normal.slice(1)]];
step();
assert(street.traffic(cars).some(q=>q.pid.startsWith('laneRoom')));
assert.equal(street.contacts([]).length,1);
cars.push({...cars[0],id:8001});
step();
assert(!street.traffic(cars).some(q=>q.pid.startsWith('laneRoom')));
assert(!street.contacts([]).length);
cars.pop();
delete trip.state.chase;
trip.state.hostSeat='host';
host.district.rows=area.rows;
ego.ride='host';
step();
assert(!ego.hiddenTraffic&&!street.contacts([]).length);
ego.ride='';
step();
clock+=4000;
step();
assert.equal(street.traffic(cars),cars);
trip.state=null;
step();
assert.equal(street.hour(18),18);
console.log('PASS shared clock, streamed cars, collision bodies, officer, escort, passenger dedup, exit and fallback');

runInNewContext(readFileSync('js/village/drive_motion.js','utf8'),context);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const level={pass:()=>true,ground:()=>0,ready:()=>true,atlas:{garage,routes:[]}};
function cross(fps,mode){
  const p={...fresh(),car:0},space={...level,orderCar:()=>mode!=='waiting'};
  const traffic=context.window.KubachiDriveMotion(space,p);
  traffic.reset();
  p.speed=13;
  const lead={...host,district:{rows:mode==='visible'||mode==='waiting'?[[1,6,0,0,0,0,0,2,0,0,0]]:[],at:clock}};
  const net={now:()=>clock,state:{room:'two',hostSeat:'host',me:'guest',started:1,peers:[lead]}};
  const street=context.window.KubachiSharedStreet(p,net,traffic,{actors:()=>[]},custody,()=>13.2,space);
  if(mode==='hidden')traffic.spawn(817,6,0,0,0,0);
  for(let f=0;f<fps;f++){
    street.update([lead],1/fps);
    const shown=street.traffic(traffic.traffic());
    const contacts=street.contacts([]);
    assert(contacts.every(q=>shown.some(x=>x.pid===q.pid)));
    if(mode!=='visible')assert.equal(shown.length,0);
    traffic.step(1/fps,0,0,0,0,false,contacts);
  }
  return p.x;
}
for(const hz of [15,30,60]){
  const free=cross(hz,'clear');
  assert(free>9);
  assert.equal(cross(hz,'hidden'),free);
  assert.equal(cross(hz,'waiting'),free);
  assert(cross(hz,'visible')<free-3);
}
console.log('PASS 15/30/60 fps, rendered traffic blocks movement, hidden or unloaded cars never block it');
