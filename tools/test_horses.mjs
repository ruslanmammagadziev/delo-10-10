// Local tests only. No remote database or Telegram calls.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';

test('Horse gaits, headroom, stop, steering and dismount',()=>{
  const window={};
  runInNewContext(readFileSync(new URL('../js/village/horses.js',import.meta.url),'utf8'),{window});
  let blocked=false,roof=2.4;
  const world={ground:()=>0,pass:()=>!blocked,walkCeiling:()=>roof,ready:()=>true};
  const p={x:34,z:-6,a:0,car:-1},cam={yaw:0},noop=()=>{};
  const ride=window.KubachiHorses.game({p,world,cam,toast:noop,close:noop,trip:{send:noop}});
  ride.toggle();assert.ok(!p.horse);
  roof=4;ride.toggle();assert.equal(p.horse,1);
  const move=(axis,boost=1)=>{for(let i=0;i<90;i++)ride.step(1/60,0,axis,axis<.62,boost)};
  move(.45);assert.ok(p.speed>1&&p.speed<3);
  move(1);assert.equal(p.speed,6.7);
  move(1,2);assert.equal(p.speed,12.75);
  cam.yaw=Math.PI/2;move(1);assert.ok(Math.abs(p.a-cam.yaw)<.01);
  const straight=p.a;
  for(let i=0;i<60;i++)ride.step(1/60,.08,1,false,1);
  assert.equal(p.a,straight);
  for(let i=0;i<18;i++)ride.step(1/60,.8,1,false,1);
  assert(p.a>straight+.3);const newHeading=p.a;
  move(1);assert.equal(cam.yaw,newHeading);assert.equal(p.a,newHeading);
  blocked=true;move(1);assert.equal(p.speed,0);
  ride.toggle();assert.equal(p.horse,0);
  blocked=false;ride.toggle();assert.equal(p.horse,2);
  p.hit=true;move(0);assert.equal(p.horse,0);
});

test('Live and private sessions propagate coats and remove stale mounts',async()=>{
  const db=new PGlite();
  const sql=async(parts,...values)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),values)).rows;
  const call=(id,op,data)=>play(sql,{id,name:id},{op,...data});
  let seq=Date.now()-5000;
  const foot=(q={})=>({x:1,z:-1,a:0,car:-1,seq:++seq,...q});
  try{
    await schema(sql);
    const live=(id,seat,pose)=>call(id,'live',{action:seat?'sync':'enter',seq:++seq,pose,seat,consent:true});
    const a=await live('a',null,foot({horse:1}));
    const b=await live('b',null,foot());
    assert.equal(b.peers.find(x=>x.pid===a.seat).horse,1);
    for(const q of [{horse:2},{horse:4},{horse:5},{horse:6},{horse:0},{horse:55},{horse:2,car:5},{horse:3,riding:true}]){
      await live('a',a.seat,foot(q));
      const peer=(await live('b',b.seat,foot())).peers.find(x=>x.pid===a.seat);
      assert.equal(peer.horse,[2,4,5,6].includes(q.horse)&&q.car==null?q.horse:undefined);
    }
    const c=await call('c','tripOpen',{pose:foot()});
    const d=await call('d','tripJoin',{invite:c.invite,pose:foot()});
    const sync=(id,seat,pose)=>call(id,'tripSync',{room:c.room,seat,pose});
    for(const horse of [3,4,5,6,0,33,2,0]){
      await sync('c',c.me,foot({horse}));
      const peer=(await sync('d',d.me,foot())).peers.find(x=>x.pid===c.me);
      assert.equal(peer.horse,[2,3,4,5,6].includes(horse)?horse:undefined);
    }
  }finally{await db.close()}
});

test('Baked horse rig holds the actual sole in world space while changing gaits on a slope',async t=>{
  const {createRequire}=await import('node:module');
  const require=createRequire(import.meta.url);
  const T=require('../js/vendor/three.min.js'),fflate=require('../js/vendor/fflate.min.js');
  const window={};
  const source=readFileSync(new URL('../js/village/horses.js',import.meta.url),'utf8')
    .replace('HORSE_SURFACE',readFileSync(new URL('../art/kubachi/horse.gz',import.meta.url)).toString('base64'))
    .replace('body.bind(new T.Skeleton(bones))','window.feet=legs;body.bind(new T.Skeleton(bones))');
  runInNewContext(source,{window,atob,fflate});
  for(const fps of [30,60]){
    const p={x:0,z:0,a:0,speed:0},root=new T.Group();
    root.add(new T.Group());
    const rig=window.KubachiHorses.build(T,root,null,fps===30?2:3);
    const ground=(x,z)=>.16*x+.073*z,dt=1/fps;
    let tick=0,maxSlip=0,maxGap=0,steps=0,air=0,flying=false;
    const contacts=[];
    const advance=(target,time,check=false)=>{
      for(let j=0;j<time*fps;j++){
        p.speed+=Math.max(-22*dt,Math.min(9*dt,target-p.speed));
        p.x+=dt*p.speed;
        root.position.set(p.x,ground(p.x,p.z),p.z);
        root.rotation.set(0,-p.a,0,'YXZ');
        rig.step(dt,++tick*dt,p,ground);
        root.updateMatrixWorld(true);
        let contact=false;
        for(const [id,limb] of window.feet.entries()){
          const heel=limb.foot.localToWorld(new T.Vector3(.073,-.158,0));
          assert.ok(Number.isFinite(heel.x+heel.y+heel.z));
          if(limb.anchor){
            contact=true;
            const gap=heel.y-ground(heel.x,heel.z);
            if(tick>fps)maxGap=Math.max(maxGap,Math.abs(gap));
            if(limb.anchor===limb.previous)maxSlip=Math.max(maxSlip,limb.where.distanceTo(heel));
            else if(p.speed>1){
              steps++;
              if(check)contacts.push(id);
            }
          }
          limb.previous=limb.anchor;
          limb.where=heel;
        }
        if(!p.speed)assert.ok(contact,'suspension at rest, tick '+tick);
        if(check&&!contact&&!flying)air++;
        flying=!contact;
      }
    };
    advance(0,1.1);advance(2.55,1.5);advance(6.7,1.5);advance(12.75,2);
    advance(12.75,2,true);advance(0,1.2);
    t.diagnostic(JSON.stringify({fps,steps,air,maxSlip,maxGap,contacts}));
    assert.ok(steps>=40);
    assert.ok(maxSlip<1e-5,'support slip '+maxSlip);
    assert.ok(maxGap<.012,'distance from slope '+maxGap);
    assert.ok(air===4||air===5);
    assert.ok(contacts.length>=18&&contacts.every((id,i)=>id===(contacts[0]+i)%4));
    assert.ok(window.feet.every(l=>l.anchor));
    rig.dispose();
  }
});

test('The mount sweeps through a moving frame, with separate bumps, falls, misses and recovery',()=>{
  const window={};
  runInNewContext(readFileSync(new URL('../js/village/pedestrian_impact.js',import.meta.url),'utf8'),{window});
  const world={atlas:{garage:[[null,4400,1800,1500]]},pass:()=>true,ground:()=>0,walkFloor:()=>0,footPass:()=>true,walkCeiling:()=>Infinity};
  for(const fps of [15,30,60,120]){
    const dt=1/fps;
    for(const [speed,side,y,expected] of [[12.75,0,0,'fall'],[2.55,0,0,'bump'],[10,1.3,0,'miss'],[9,0,4,'miss']]){
      const events=[],solver=window.KubachiPedestrians(world,(_,c,f)=>events.push(f));
      const start=-1.265-dt*speed*.5;
      const h={x:start+dt*speed,z:side,a:0,car:-1,speed,horse:1,supportY:y,sweepFrom:{x:start,z:side,a:0,y,dt}};
      const human={x:0,z:0,car:-1,pid:'resident',footY:0,supportY:0,a:0,speed:0};
      const n=solver.resident(human,[h],dt);
      const classify=q=>!q.hit?'miss':q.hit.fall?'fall':'bump';
      assert.equal(classify(n),expected);
      const person={...human};
      solver.player(person,[{...h,remote:true,peer:true}],dt);
      assert.equal(classify(person),expected);
      assert.equal(events.length,expected==='miss'?0:2);
      for(let j=0;j<fps*4;j++)solver.player(person,[],dt);
      assert(!person.hit);assert.equal(person.footY,0);
    }
    const solver=window.KubachiPedestrians(world);
    const car={car:0,x:0,z:0,a:0,speed:0,roadY:0};
    const ride={car:-1,horse:1,x:-3.53,z:0,a:0,speed:8,footY:0};
    const k=solver.horseCar(ride,car,dt,true);
    assert(k&&k.force>7&&k.into>.99);
    assert(solver.rockCar(car,k,100));
    assert(!solver.rockCar(car,k,200));assert(car.speed>0);
    assert(!solver.horseCar({...ride,a:Math.PI},car,dt,true));
    assert(!solver.horseCar(ride,{...car,airY:4},dt,true));
    assert(!solver.horseCar(ride,{...car,z:2},dt,true));
    const side=solver.horseCar({...ride,x:0,z:-2.23,a:Math.PI/2},car,dt,true);
    assert(side&&side.nz<-.99);
    const parked={...car,parked:true,hoofRock:null,speed:0};
    assert(solver.rockCar(parked,side,200));assert.equal(parked.speed,0);assert(parked.hoofRock.roll);
  }
});
