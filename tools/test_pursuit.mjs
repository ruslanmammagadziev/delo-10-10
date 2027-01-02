import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';

const game={};
for(const name of ['drive_motion','patrol_draw','pursuit','pedestrian_impact']){
  vm.compileFunction(file('js/village/'+name+'.js','utf8'),['window'])(game);
}
const {garage}=JSON.parse(gunzipSync(file('site/highland/atlas.kz')));
function scene(roads){
  const p={car:0,a:0,x:0,z:0,speed:0};
  const world={ground:x=>roads?x*.22:0,ready:()=>true,orderCar:()=>true,pass:()=>true,atlas:{routes:[],garage,roads}};
  const motion=game.KubachiDriveMotion(world,p);
  let caught=0;
  const law=game.KubachiPursuit(world,p,motion,()=>{},stars=>caught=stars);
  const feet=game.KubachiPedestrians(world,()=>{},(u,c)=>{if(c===p)law.raise('hit')});
  function tick(dt,gas=0){
    law.step(dt);motion.step(dt,gas);
    for(const u of law.actors())feet.resident(u,[p,...motion.traffic()],dt,true);
  }
  motion.reset();
  return {law,motion,p,tick,get caught(){return caught}};
}
for(const fps of [15,30,60,120]){
  const dt=1/fps;
  // Reproduce the reported short escape on an open uphill road.
  const chase=scene([[-500,0,750,0],[49,-100,49,100]]);
  for(let i=0;i<fps*2.7;i++)chase.tick(dt);
  chase.law.raise('test',5);
  for(let i=0;i<fps*18;i++){
    Object.assign(chase.p,{x:i*14*dt,z:0,a:0,speed:14});
    chase.tick(dt);
    const patrol=chase.law.snapshot();
    assert(patrol?.level===5);
    if(i>fps*2)assert(patrol.units.some(u=>u[0]>0),'UAZ still in pursuit');
  }
  const {p,motion,law}=scene();
  p.speed=15;
  let peak=0;
  for(let i=0;i<fps*.65;i++){
    motion.step(dt,0,1,0,0,true);peak=Math.max(peak,Math.abs(p.sway));
  }
  assert(peak>4&&p.drifting);
  for(let i=0;i<fps*2;i++)motion.step(dt,1);
  assert(!p.drifting&&Math.abs(p.sway)<.01&&Math.abs(p.turn)<.001);
  const visible=scene();
  visible.p.speed=5;
  visible.law.raise('impact');visible.law.raise('impact');
  for(let i=0;i<fps*43;i++)visible.law.step(dt);
  assert.equal(visible.law.rank(),1,'no new crime for remaining visible or a duplicate impact');
  visible.law.raise('impact');
  assert.equal(visible.law.rank(),2,'new offence after cooldown');
  p.car=-1;
  const c=motion.spawn(100,p.x,p.z+1.8,0,3,9);
  assert(!law.take(c),'cannot take a fast car');
  c.speed=0;c.police='uaz';assert(!law.take(c));delete c.police;
  assert(!law.take({...c}),'cannot take remote vehicles');
  assert(law.take(c));assert(!law.take(c));assert.equal(law.rank(),1);
  assert(!motion.traffic().includes(c));
  for(let stars=1;stars<=5;stars++){
    const a=scene();a.law.raise('test',stars);
    for(let i=0;i<fps*9&&!a.caught;i++)a.tick(dt);
    assert.equal(a.caught,stars,'stationary driver penalized for patrol impact');
    assert.equal(a.law.rank(),0);
    assert(a.law.actors().some(c=>c.police==='officer'));
    if(stars>1)assert(a.motion.traffic().some(c=>c.police==='uaz'&&c.idle));
    const b=scene();b.law.raise('test',stars);
    for(let i=0;i<fps*2.4;i++)b.tick(dt);
    assert(!b.p.chopper);
    assert(!b.motion.traffic().some(c=>c.police==='tank'));
    const away=scene();
    away.law.raise('test',stars);
    for(let i=0;i<fps;i++)away.tick(dt);
    away.p.x+=165; // beyond the entire squad's tracking radius
    const delay=[0,12,16,23,31,42][stars];
    assert.equal(away.law.searchTime(),delay);
    const total=[0,12,16,23,120,145][stars];
    for(let i=0;i<fps*(total+1);i++){
      if(i<fps*(total-1.1))assert.equal(away.law.rank(),stars);
      away.tick(dt);
      assert(!away.law.snapshot()?.units.length,'no fresh patrol on top of a fleeing driver');
    }
    assert.equal(away.law.rank(),0);
    assert.equal(away.caught,0);
    b.p.inside=1;
    for(let i=0;i<fps*total+1;i++)b.tick(dt);
    assert.equal(b.law.rank(),0);assert(!b.p.chopper);
  }
}

for(const fps of [15,30,60,120])for(const mode of ['service','visitor']){
  // A foot patrol has to reach a suspect on the far side of a parked
  // shuttle. Test its own movement before the resident solver can correct it.
  const a=scene(),dt=1/fps;
  Object.assign(a.p,{x:0,z:4,car:-1});
  a.law.raise('test',1);
  for(let i=0;i<fps&&!a.law.actors().length;i++)a.law.step(dt);
  const officer=a.law.actors().find(c=>c.police==='officer');
  assert(officer);
  Object.assign(officer,{x:0,z:-4,a:Math.PI/2,nav:0});
  const van={x:0,z:0,a:0,car:8,speed:0,kind:'bus'};
  if(mode==='service')a.p.serviceBus=van;
  let wide=false;
  for(let i=0;i<fps*6&&officer.z<2;i++){
    a.law.step(dt,mode==='visitor'?[van]:[]);
    assert(Math.abs(officer.x)>=garage[8][1]/2000+.21||Math.abs(officer.z)>=garage[8][2]/2000+.21,'officer entered shuttle');
    if(Math.abs(officer.x)>garage[8][1]/2000)wide=true;
  }
  assert(wide&&officer.z>=2,'patrol stuck at shuttle '+[fps,officer.x,officer.z]);
}
console.log('Pursuit OK · steering recovery, drift, theft, patrols, shuttle detours, capture and escape');

for(const [car,spec] of garage.entries()){
  const {p,law,motion}=scene();
  p.car=-1;p.z=spec[2]/2000+.55;
  const c=motion.spawn(100,0,0,0,car);
  Object.assign(c,{parked:true,door:.65,dispute:true,forSale:true});
  if(car===7)c.police='uaz';
  assert(!law.canTake(c)&&!law.canTake(c,true));
  c.forSale=false;
  assert.equal(law.nearby(),c);
  assert(law.take(c,3));
  assert.equal(law.rank(),car===7?4:3);
  assert(!motion.traffic().includes(c));
}
