// Run from the game root. The host owns the pursuit and publishes its patrols.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {roadPose} from '../server/chase.mjs';

const game={};
for(const name of ['drive_motion','patrol_draw','pursuit']){
  compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window'])(game);
}
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const lead='A'.repeat(24),mate='B'.repeat(24);

function trial(fps,mode){
  const dt=1/fps;
  const world={ground:()=>0,ready:()=>true,orderCar:()=>true,pass:()=>true,atlas:{routes:[],garage}};
  const p={car:0,x:0,z:0,a:0,speed:0};
  const q={pid:mate,car:5,x:-12,z:13,a:0,travelSpeed:0,inside:0};
  const g={phase:'live',driver:lead,escorts:[mate]};
  const motion=game.KubachiDriveMotion(world,p);
  motion.reset();
  let caught,attempted=false,distant=false;
  const law=game.KubachiPursuit(world,p,motion,()=>{},(stars,id)=>{caught=id||lead});
  law.raise('test',2);
  for(let i=0;i<36*fps&&law.rank();i++){
    const u=motion.traffic().find(v=>v.police==='uaz');
    const attempt=!attempted&&law.arrest>.45&&u;
    if(attempt){
      attempted=true;
      if(mode==='cut'){
        // Cross the nose at right angles without pressing the signal button.
        q.a=u.a+Math.PI/2;
        q.x=u.x+5*Math.cos(u.a)+2*Math.sin(u.a);
        q.z=u.z+5*Math.sin(u.a)-2*Math.cos(u.a);
        q.travelSpeed=7;
      }else if(mode!=='idle'){
        if(mode==='far')q.x=65;
        g.cover={pid:mate,at:1234};
      }
    }
    if(i>=24*fps)q.travelSpeed=0;
    q.x+=dt*q.travelSpeed*Math.cos(q.a);
    q.z+=dt*q.travelSpeed*Math.sin(q.a);
    law.chaseTeam([q],g,lead);
    if(attempt){
      const saved=mode==='cut'||mode==='signal';
      assert.equal(law.snapshot().target,saved?mate:lead);
      assert.equal(law.arrest===0,saved,'Only a successful interception should clear the arrest');
    }
    law.step(dt);
    motion.step(dt);
    if(mode==='cut'&&u&&law.rank()&&Math.hypot(u.x-p.x,u.z-p.z)>120){
      // The UAZ must stay visible to its new target after leaving the host.
      const state={...p};
      roadPose({patrol:law.snapshot()},state);
      assert.equal(state.patrol?.target,mate);
      assert(state.patrol.units.some(v=>v[0]===u.index));
      distant=true;
    }
  }
  assert(attempted);
  assert.equal(caught,mode==='cut'||mode==='signal'?mate:lead);
  if(mode==='cut')assert(distant);
}
for(const fps of [15,30,60,120]){
  for(const mode of ['idle','far','signal','cut'])trial(fps,mode);
}
console.log('Intercept OK · cut, signal, failed cover, distant patrol and arrest at 15–120 fps');
