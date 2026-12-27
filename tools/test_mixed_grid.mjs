import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import {RaceGarage as R} from '../server/race_garage.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {CupRoutes} from '../server/cup_routes.mjs';
import {sprintGrid} from '../server/mayak.mjs';
import {roster,driveBots} from '../server/race_ai.mjs';

const view={};
for(const file of ['special_cars','drive_motion']){
  compileFunction(readFileSync('js/village/'+file+'.js','utf8'),['window','RaceGarage'])(view,R);
}
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...view.KubachiSport.specs);
assert.equal(garage.length,12);
assert.deepEqual(R.size,garage.map(([,length,width])=>[width,length]));
assert.equal(new Set(R.profiles.map(([label])=>label)).size,12);
const flat={atlas:{garage,routes:[]},ready:()=>true,pass:()=>true,ground:()=>0};
const range=v=>Math.max(...v)-Math.min(...v);
for(const build of [[0,0,0,0],...R.presets]){
  const run=garage.map((_,car)=>{
    const p={x:0,z:0,a:0,car,speed:0,inside:0,duelling:true,raceSetup:R.setup(build,car)};
    const drive=view.KubachiDriveMotion(flat,p);drive.reset();
    if(car===11)assert.equal(drive.toggleFlight(),false);
    const step=gas=>drive.step(1/30,gas,0,0,0,false,[]);
    for(let i=0;i<30;i++)step(1);
    const start=p.x;
    for(let i=0;i<270;i++)step(1);
    const distance=p.x,top=p.speed;
    assert.ok(Math.abs(top-R.top(p.raceSetup))<.03);
    if(p.raceSetup.nitro){
      p.nitro=true;
      for(let i=0;i<60;i++)step(1);
      assert.ok(Math.abs(p.speed-R.top(p.raceSetup,0,true))<.03);
      p.nitro=false;
    }
    const at=p.x;
    for(let i=0;p.speed>0&&i<130;i++)step(-1);
    return {start,distance,top,braking:p.x-at};
  });
  const values=k=>run.map(o=>o[k]);
  assert.equal(Math.max(...values('start')),run[11].start);
  assert.equal(Math.min(...values('braking')),run[9].braking);
  assert.ok(range(values('top'))<.03);
  const spread=range(values('distance'))/Math.min(...values('distance'));
  assert.ok(spread<.035,spread);
  console.log(build.join(''),(run[0].top*3.6).toFixed(1)+' km/h, 10s spread '+(100*spread).toFixed(2)+'%');
}
for(const {name,points} of CupRoutes){
  const track=points?MayakTrack.make(points):MayakTrack;
  const results=[0,1,2].map(level=>{
    const d={id:'event',mode:'Mayak',host:'me',members:['me'],names:{me:'Я'},trim:{},phase:'invite',
      model:11,points:{},start:200000,until:200000+track.limit,recovery:{}};
    roster(d,'me',{count:3,level});
    d.grid=sprintGrid(d,track);d.phase='live';
    assert.equal(new Set(Object.values(d.grid).map(row=>row[3])).size,4);
    driveBots(d,track,d.until);
    assert.equal(Object.keys(d.finish).length,3,name+' finish');
    return Math.min(...Object.values(d.finish));
  });
  console.log(name,results.map(v=>Math.round(v/1000)).join(' / ')+' s');
  assert.ok(results[0]>results[1]&&results[1]>results[2]);
}
