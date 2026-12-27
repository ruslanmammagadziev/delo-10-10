// Local contacts must not rewrite shared obstacles, even at low frame rates.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {NightRoad} from '../server/night_road.mjs';
import {RaceGarage} from '../server/race_garage.mjs';
const api={NightRoad};
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
compileFunction(readFileSync('js/village/drive_motion.js','utf8'),['window','RaceGarage'])(api,RaceGarage);
compileFunction(readFileSync('js/village/special_cars.js','utf8'),['window'])(api);
garage.push(...api.KubachiSport.specs);
const trip={state:{me:'human'}};
let drawn=0;
compileFunction(readFileSync('js/village/night_run.js','utf8'),['window','KubachiNightStage'])(api,()=>({frame(){drawn++},clear(){}}));
const path={at:(m,s=0)=>[m,s,0]};
const world={atlas:{garage,routes:[],roads:[[0,0,3600,0]]},pass:()=>true,ready:()=>true,ground:()=>0,orderCar:()=>true};
const d={id:'race',mode:'Outlaw',route:0,start:1000,recovery:{},finish:{}};
function test(car,mode,dt){
  const block=mode==='block'||mode==='safe',moving=mode==='traffic';
  const p={x:block?436:moving?206:655,z:mode==='safe'?-2:block?2.2:-1.85,car,a:0,speed:22,duelling:true,raceSetup:RaceGarage.setup([2,1,2,1],car)};
  const m=api.KubachiDriveMotion(world,p),night=api.KubachiNightRun(null,world,p,trip);
  m.reset();p.speed=22;
  const age=block?29:moving?11.3:42;
  d.ambushes={'night0-2':d.start+38*1000};
  let max=0,first,speed;
  for(let t=0;t<2;t+=dt){
    const now=d.start+(age+t)*1000;
    const frame=night.frame(d,path,now,p.x,[]);
    if(!t)assert.match(night.prompt(now,d,'human'),block?/Заслон.*\n← Левее/:moving?/Встречка.*\nПравее/:/Засада.*\nПравее/);
    const actors=frame.actors;
    actors.forEach(Object.freeze);
    m.step(dt,1,0,0,0,false,actors);
    frame.draw();
    if(p.raceHit){
      assert.match(p.raceHit.id,/^laneNight/);
      first??=t;speed??=p.speed;
      max=Math.max(max,p.raceHit.speed);
    }
    assert.ok(Number.isFinite(p.x+p.z+p.speed));
    if(mode==='block')assert.ok(p.x<450,'crossed the barrier');
  }
  if(mode==='safe'){
    assert.equal(max,0);assert.ok(p.x>460);
  }else{
    assert.ok(max>5&&speed<19,JSON.stringify({car,mode,dt,max,speed,x:p.x}));
    if(mode==='traffic')assert.ok(p.x>200,'locked to oncoming car '+p.x);
  }
  night.clear();
  assert.equal(night.prompt(d.start+2000,d,'human'),'Ночной заезд');
}
for(let car=0;car<12;car++)for(const dt of [1/60,1/24,.08]){
  for(const mode of ['block','safe','traffic','ambush'])test(car,mode,dt);
}
console.log('144 local chassis runs passed, frames',drawn);
