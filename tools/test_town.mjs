import assert from 'node:assert/strict';
import {readFileSync as read,existsSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {roadPose} from '../server/chase.mjs';
global.window=global;global.addEventListener=()=>{};
for(const n of ['voice_index','voices','town','patrol_lines','drive_motion','patrol_draw','pursuit'])
  compileFunction(read('js/village/'+n+'.js','utf8'))();
const voice=KubachiVoices({},{}),files=new Set(),takes=new Set();
function hear(id,text){
  const parts=voice.find(id,text);
  assert(parts,id+' '+text);
  for(const [name,start,len] of parts){
    assert(existsSync('site/audio/'+name+'.mp3')&&start>=0&&len>200,name);
    files.add(name);takes.add(id+text);
  }
}
const {radio,street,shops,yard,stop,arrest,hero,owners}=KubachiTown;
for(const l of [...stop.flat(),...Object.values(radio).flat()])hear('cop',l);
for(const l of arrest.flat())hear('h1',l);
for(const [id,lines] of Object.entries(owners))for(const l of lines)hear(id,l);
for(let i=1;i<=5;i++)for(const l of hero)hear('h'+i,l);
for(const [i,lines] of street.entries())for(const l of [...lines,...yard[i]||[]])hear(i,l);
for(const [id,...lines] of Object.values(shops))for(const l of lines)hear(id,l);
// Each response is spoken by the chosen character, including shop questions.
for(const [id,lines] of Object.entries(KubachiTown.speech)){
  for(const text of Object.values(lines))hear(id,text);
  for(let i=0;i<street.length;i++)for(const party of [false,true]){
    const seen=new Set(),pool=[...party?yard[i]||[]:[],...street[i]];
    let shot;
    const chat=KubachiConversation({scene:(who,title,script,extra)=>{shot={script,extra}}},()=>{},()=>id);
    chat(i,party);
    for(let j=0;j<pool.length;j+=2){
      assert.equal(shot.script.at(-1)[1],pool[j]);
      assert(!seen.has(pool[j]));seen.add(pool[j]);
      const [prompt,accept]=shot.extra.options[0];
      accept();
      assert.equal(shot.script[0][1],prompt);
      assert.equal(shot.script[1][1],pool[j+1]);
      shot.extra.options[0][1]();
    }
  }
}
assert.equal(new Set(Object.values(radio).flat()).size,Object.values(radio).flat().length);
for(const [group,lines] of Object.entries(radio))for(let i=0;i<lines.length;i++){
  const cue=group+(i||''),packet={x:0,z:0,car:7};
  roadPose({patrol:{level:3,units:[],cue}},packet);
  assert.equal(packet.patrol.cue,cue);
}
console.log(takes.size,'voiced variants,',files.size,'indexed files');
const {garage}=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
const setup=()=>{
  const p={x:0,z:0,car:0,a:0,speed:7};
  const world={ground:()=>0,orderCar:()=>true,pass:()=>true,ready:()=>true,atlas:{garage,routes:[]}};
  const motion=KubachiDriveMotion(world,p),lines=[];
  const law=KubachiPursuit(world,p,motion,(s,ms,cue)=>{if(cue)lines.push(cue)},()=>{});
  motion.reset();return {p,law,motion,lines};
};
{
  const {law,motion,p}=setup();
  law.step(.01);
  const van=motion.traffic().find(c=>c.police==='uaz');
  assert(van?.idle);law.raise('test',2);law.step(.1);
  assert(!van.idle&&motion.traffic().includes(van));law.clear();
  assert(van.idle&&motion.traffic().includes(van));
  Object.assign(p,{car:-1,x:van.x,z:van.z+1.4});
  assert(law.take(van)&&law.rank()===4&&!motion.traffic().includes(van));
  assert.equal(law.snapshot().units[0][1],p.x,'displaced officer must follow from the door');
  assert(law.actors().some(c=>c.displaced));
}
{
  const {law,lines}=setup();law.raise('test',2);
  for(let i=0;i<180*30;i++)law.step(1/30);
  assert(lines.length>=20&&new Set(lines).size>=15);
  assert(lines.every((x,i)=>!lines.slice(Math.max(0,i-6),i).includes(x)));
  console.log('3 minutes',lines.length,'calls',new Set(lines).size,'distinct');
}
{
  const {law,p}=setup();
  const s=[0,-2,0,1.05];
  for(const ignore of [{lift:.5},{hover:true},{roadY:4},{ride:true},{car:-1},{}]){
    const c={...p,sweepFrom:{x:-4,z:0,a:0},x:1,...ignore};law.cross(c,s);
    if(Object.keys(ignore).length)assert(!c.flatMask);else assert.equal(c.flatMask,3);
  }
  const q={...p,sweepFrom:{x:2,z:0,a:0},x:-2};
  law.cross(q,[0,-2,0,.8]);assert(!q.flatMask);
  law.cross(q,s);assert.equal(q.flatMask,15);
  const packet={x:0,z:0,car:0};roadPose({patrol:{level:3,trap:s,cue:'car8',units:[]}},packet);
  assert.deepEqual(packet.patrol.trap,s);assert.equal(packet.patrol.cue,'car8');
}

// The first call must match what the patrol sees at that instant.
for(const [car,speed,group] of [[-1,0,'idle'],[-1,2,'walk'],[-1,6,'foot'],[7,0,'idle'],[7,7,'siren'],[0,7,'first'],[0,17,'run']]){
  const {law,p,lines}=setup();
  Object.assign(p,{car,speed,patrolRide:car===7});
  law.raise('test',2);
  for(let j=0;j<80;j++)law.step(1/30);
  assert.equal(lines[0].replace(/\d+$/,''),group,'car '+car+' speed '+speed);
}
{
  const {law,p,lines}=setup();
  law.raise('test',2);
  for(let j=0;j<90;j++)law.step(1/30);
  p.car=-1;p.speed=6;
  for(let j=0;j<900;j++)law.step(1/30);
  assert(lines.length>2);
  assert(lines.slice(1).every(x=>/^(walk|foot)/.test(x)),lines);
}
for(const [incident,expected] of [['Наезд','people'],['Наезд на свадьбе','wedding']]){
  const {law,lines}=setup();
  law.raise(incident,2);
  for(let j=0;j<60;j++)law.step(1/30);
  assert.equal(lines[0].replace(/\d+$/,''),expected);
}
// An approaching driver encounters a physical officer already on patrol.
// A strip cast from the verge must span the driving lane before impact.
for(const fps of [15,30,60,120]){
  const {law,p,motion}=setup(),dt=1/fps;
  law.step(dt);
  const officer=law.actors()[0];
  Object.assign(officer,{x:18,z:2,a:Math.PI,speed:0});
  law.raise('incident',3);
  p.speed=9;
  let deployed=false,windup=false;
  for(let i=0;i<fps*3;i++){
    law.step(dt);const strip=law.roadStrip();
    if(strip)deployed=true;
    if(officer.throwing>0)windup=true;
    motion.step(dt,.15);law.cross(p,strip);
  }
  assert(deployed&&windup);
  assert.equal(p.flatMask,15);
  // Measure the damaged drivetrain in isolation, without a push from a trailing van.
  for(const c of [...motion.traffic()])motion.remove(c);
  for(let i=0;i<fps*5;i++)motion.step(dt,1);
  assert(p.speed>0&&p.speed<6);
}
