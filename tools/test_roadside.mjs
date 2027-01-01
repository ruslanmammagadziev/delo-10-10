import {readFileSync as file} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {roadPose} from '../server/chase.mjs';
const game={}, {routes,garage}=JSON.parse(gunzipSync(file('site/highland/atlas.kz')));
for(const name of ['drive_motion','road_lines','roadside','town','patrol_draw','pursuit'])
  compileFunction(file('js/village/'+name+'.js','utf8'),['window'])(game);

for(const fps of [15,30,60,120])for(const reply of [-1,0,1,2]){
  const peace=reply>=0;
  const dt=1/fps,p={car:-1,x:52.15,z:19.28,a:1.57};
  let barrier=false;
  const w={atlas:{routes:[],garage},ground:()=>0,ready:()=>true,orderCar:()=>true,pass:(c,x,z)=>!barrier||z<6||z>7};
  const clips=[],lines=[];
  const m=game.KubachiDriveMotion(w,p,()=>{},(...args)=>story.contact(...args));
  const story=game.KubachiRoadside(w,p,m,msg=>assert.fail('Unexpected caption '+msg),{
    warm(){},stop(){},hero:()=>1,speak(role,words,opts){lines.push(words);opts.end?.();return true}
  });
  const law=game.KubachiPursuit(w,p,m,(msg,ms,cue)=>{if(cue)clips.push(cue)},()=>{});
  w.atlas.routes=routes;
  story.demo();
  let saw=false,asked=false;
  for(let i=0;i<fps*24;i++){
    m.step(dt);story.step(dt);
    if(story.actors().length){
      assert.equal(story.actors().length,2);
      assert(m.traffic().every(c=>c.parked&&!law.nearby()));
      saw=true;
    }
    if(story.prompt()&&peace&&!asked){story.mediate();assert(story.choosing);story.mediate(reply);asked=true}
  }
  assert(saw&&asked===peace);
  if(peace){
    assert(lines.some(t=>t.includes(game.KubachiRoadLines.choices[reply][1])));
    for(const t of game.KubachiRoadLines.endings[reply])assert(lines.some(line=>line.includes(t)));
  }
  assert.equal(lines.some(s=>s.includes('Руки убери')), !peace);
  assert(!story.actors().length&&m.traffic().every(c=>!c.parked&&!c.dispute&&c.x>60));
  if(peace)continue;
  for(const c of [...m.traffic()])m.remove(c);
  Object.assign(p,{x:0,z:0,a:0,car:0,speed:0});
  law.raise('test',2);
  const tick=n=>{for(let i=0;i<fps*n;i++){law.step(dt);m.step(dt)}};
  tick(1.25);
  const packet={car:0,x:0,z:0};
  roadPose({patrol:law.snapshot()},packet);
  assert.match(packet.patrol.cue,/^idle\d*$/);
  const fake={car:0,x:0,z:0};
  roadPose({patrol:{...law.snapshot(),cue:'unknown'}},fake);
  assert(!fake.patrol.cue);
  const calls=[];
  const peer=game.KubachiPursuit(w,p,m,(s,t,id)=>calls.push(id),()=>{});
  peer.listen(packet.patrol);peer.listen(packet.patrol);
  assert.deepEqual(calls,[packet.patrol.cue]);
  barrier=true;p.z=19;
  tick(6);
  const car=m.traffic().find(c=>c.police==='uaz');
  assert(car.seek&&car.tz<6&&law.snapshot().hidden>5);
  assert.deepEqual(clips.map(id=>id.replace(/\d+$/,'')),['idle','lost']);
  assert(law.label().includes('Ищут'));
  tick(7);assert.equal(law.rank(),2,'two stars still searching after 13 seconds');
  tick(4);assert.equal(law.rank(),0);
}
console.log('Witness and mediation, departure, sight loss, patrol audio and peer cues OK');