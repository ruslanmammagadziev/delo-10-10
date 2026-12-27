import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {MayakTrack as path} from '../server/mayak_track.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {sprintGrid,sprintView} from '../server/mayak.mjs';
import {driveBots,roster} from '../server/race_ai.mjs';

// Exercise the actual shipped predictor, including its browser dependencies.
const window={};
const page=readFileSync('site/index.html','utf8');
for(const name of ['RaceGarage','RaceSim']){
  const start=page.indexOf('window.'+name+'=');
  assert.ok(start>0);
  vm.runInNewContext(page.slice(start,page.indexOf('</script>',start)),{window});
}
vm.runInNewContext(readFileSync('js/village/race_motion.js','utf8'),{window,RaceSpec});
const start=200000;
for(const fps of [15,30,60]){
  const d={id:'a',mode:'Mayak',host:'me',members:['me'],names:{me:'Я'},trim:{},phase:'invite',model:2,
    points:{},start,until:start+path.limit,recovery:{}};
  roster(d,'me',{count:3,level:2});
  d.grid=sprintGrid(d,path);d.phase='live';
  const motion=window.KubachiRaceMotion();
  let snap,unchanged,next=0,last=[],worst=0;
  for(let i=0;i<fps*25;i++){
    const time=start+i*1000/fps;
    driveBots(d,path,time);
    // Includes losing the first few updates after the countdown and two
    // full consecutive network round trips while crossing the first bend.
    if(i>=next){
      if(snap)assert.equal(JSON.stringify(snap),unchanged);
      snap=structuredClone(sprintView(d));unchanged=JSON.stringify(snap);
      next+=Math.round(fps*(i<fps*5?2.8:1.13));
    }
    const field=motion.frame(snap,path,time,1/fps);
    assert.equal(field.length,3);
    for(const [k,c] of field.entries()){
      assert(Number.isFinite(c.x+c.z+c.a+c.s));
      if(last[k]&&i>6*fps){
        assert(c.s>last[k].s,'frozen or reversed');
        assert(c.s-last[k].s<27/fps,'teleport');
      }
      worst=Math.max(worst,Math.abs(c.s-d.meters[c.pid]));
    }
    last=field;
  }
  assert.ok(worst<2,'prediction error '+worst);
  for(let i=1;i<=9*fps;i++)last=motion.frame(snap,path,start+25000+i*1000/fps,1/fps);
  const parked=motion.frame(snap,path,start+35000,1/fps);
  for(const [k,c] of parked.entries()){
    assert.equal(c.speed,0);assert(Math.abs(last[k].s-c.s)<.001);
  }
  assert.equal(JSON.stringify(snap),unchanged,'must not change server snapshot');
  motion.clear();
  console.log(fps+' fps, 3 bots, 2.8s gaps, max correction '+worst.toFixed(3)+'m');
}
