import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import {network} from './peer_motion_fixture.mjs';

const game={};
for(const name of ['drive_motion','pedestrian_impact'])
  vm.compileFunction(readFileSync('js/village/'+name+'.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const world={ground:()=>0,walkFloor:()=>0,walkCeiling:()=>Infinity,footPass:()=>true,pass:()=>true,
  ready:()=>true,atlas:{routes:[],garage}};
const {abs,cos,sin,hypot}=Math;
const forbidden=()=>assert.fail('Driver preview applied damage, reputation or police twice');
const make=()=>game.KubachiPedestrians(world,forbidden,forbidden);
const walker={x:0,z:0,a:0,pid:'b',car:-1,footY:0,lift:0,remote:true,peer:true};
const driver={x:-1.86,z:0,a:0,car:2,speed:12,sweepFrom:{x:-2.66,z:0,a:0,y:0}};
const frame=1/15;
for(const change of [{peer:false},{remote:false},{stale:true},{ride:'a'},{inside:2},{car:1},{climb:true},
  {orchardSeat:1},{footY:3.5},{footY:-3.5},{z:1.3},{z:-1.3}]){
  const person={...walker,...change},peers=[person];
  assert.equal(make().friends(driver,peers,frame),peers,JSON.stringify(change));
}
for(const change of [{car:-1},{ride:'b'},{inside:1},{duelling:true},{sweepFrom:null},
  {airY:3,sweepFrom:{...driver.sweepFrom,y:3}}]){
  const peers=[walker];
  assert.equal(make().friends({...driver,...change},peers,frame),peers,JSON.stringify(change));
}
for(const speed of [0,7]){
  const view=make();
  for(let i=0;i<16;i++){
    const x=speed*i/30,z=-1.25+.19*i;
    const c={...driver,x,speed,sweepFrom:{x:x-speed/30,z:0,a:0}};
    const [shown]=view.friends(c,[{...walker,z,sweepFrom:{x:0,z:z-.19}}],1/30);
    assert.equal(shown.hit,undefined,'running into a door is not a bumper hit');
    assert((view.contact(c,shown,0)?.depth||0)<.012,'walked into a side panel');
  }
}
// Multiple IDs, one passenger, one pedestrian and a walker above the road.
// Clearing the preview upon boarding must not leak the fall into re-entry.
{
  const view=make(),ride={...walker,pid:'r',ride:'a'},bridge={...walker,pid:'x',footY:4};
  const peers=[ride,walker,bridge],shown=view.friends(driver,peers,frame);
  assert.equal(ride,shown[0]);
  assert.equal(bridge,shown[2]);
  assert(shown[1].hit?.fall);
  assert(!peers[1].hit);
  const seated=[{...walker,ride:'a'}];
  assert.equal(view.friends(driver,seated,frame),seated);
  const back=[{...walker,z:2}];
  assert.equal(view.friends(driver,back,frame),back);
}
// Turning, reversing and low frame rate. Verify the age cannot reset on
// delayed confirmation and the prediction never modifies network state.
for(const speed of [-5,8,22,34])for(const angle of [0,1.05]){
  const friends=make(),u=Object.freeze({...walker,a:angle}),peers=Object.freeze([u]);
  let age=0,worst=0,seen=0;
  for(let frameNo=0;frameNo<12;frameNo++){
    const x=-Math.sign(speed)*2.57+speed*(frameNo+1)*frame;
    const c=Object.freeze({...driver,speed,a:angle,x:x*cos(angle),z:x*sin(angle),
      sweepFrom:{x:(x-speed*frame)*cos(angle),z:(x-speed*frame)*sin(angle),a:angle,y:0}});
    const [v]=friends.friends(c,peers,frame);
    if(!v.hit)continue;
    assert(v.hit.fall);
    assert(v.hit.age>=age);
    age=v.hit.age;seen++;
    worst=Math.max(worst,friends.contact(c,v,0)?.depth||0);
    assert.equal(u.hit,undefined);
  }
  assert(seen>=9);
  assert(worst<.012,'bumper penetrated '+worst+' m at '+speed);
  const late={...u,hit:{fall:true,forward:speed>0,age:.09,side:1}};
  const [continued]=friends.friends({...driver,x:25,sweepFrom:{x:24,z:0,a:0}},[late],frame);
  assert(continued.hit.age>=age);
  assert.equal(late.hit.age,.09);
  for(const change of [{ride:'a'},{inside:1},{car:1},{stale:true}]){
    const other={...walker,...change};
    assert.equal(friends.friends(driver,[other],frame)[0],other);
  }
}
// The pedestrian camera must use the same bumper as the contact test.
// Extrapolation must respect braking, a parallel lane, a wall and a
// stacked road, even when an old packet is still catching up.
for(const variant of ['closing','braking','parallel','wall','bridge','turning','fresh']){
  const view=game.KubachiPedestrians({...world,pass:()=>variant!=='wall'});
  const c=Object.freeze({...driver,x:-2.53,remote:true,peer:true,pid:'a',run:true,
    captureAge:.42,travelSpeed:12,time:11,to:{x:-4,z:0},sweepFrom:{x:-3.33,z:0,a:0},
    accel:variant==='braking'?-8:0,turnRate:variant==='turning'?.83:0,quick:variant==='fresh'});
  const p={...walker,remote:false,peer:false,z:variant==='parallel'?1.5:0,footY:variant==='bridge'?4:0};
  view.player(p,[c],frame,.33,p.z);
  const [shown]=view.friends(p,[c],frame);
  if(variant==='closing'){
    assert(shown.x>c.x&&p.hit?.fall);
    assert((view.contact(shown,p,0)?.depth||0)<.012);
  }else{
    assert.equal(shown,c,variant);
    assert(!p.hit,variant);
  }
}
// Camera on the driver, two real trip clients. The walker is the only
// authoritative simulation sending a reaction. No direct transport.
for(const mode of ['wifi','uneven','loss','slow','commit'])for(const fps of [15,30,60]){
  const net=network(mode),a=net.add({car:2,x:-13}),b=net.add({car:-1,x:13,a:Math.PI,footY:0,lift:0});
  const motion=game.KubachiDriveMotion(world,a.p),view=make();
  let falls=0;
  const victim=game.KubachiPedestrians(world,()=>{},()=>falls++);
  motion.reset();
  await net.join();
  a.p.speed=14;a.trip.send();
  let predicted=0,echo=0,seen=0,back=0,previous;
  const dt=1/fps;
  for(let i=0;i<fps*8;i++){
    const peers=a.trip.frame(dt),cars=b.trip.frame(dt).filter(q=>q.car>=0&&!q.stale);
    motion.step(dt,0,0,0,0,false,peers);
    const [shown]=view.friends(a.p,peers,dt);
    if(shown?.hit){
      seen++;
      if(!peers[0].hit)predicted++;
      else echo++;
      if(previous!=null)back=Math.max(back,previous-shown.x);
      previous=shown.x;
    }
    if(shown)assert((view.contact(a.p,shown,0)?.depth||0)<.012,mode+' '+fps+' visible overlap');
    const down=!!b.p.hit;
    victim.player(b.p,cars,dt);
    if(down!==!!b.p.hit)b.trip.send();
    await net.advance(1000*dt);
  }
  const label=mode+' '+fps+' fps';
  assert.equal(falls,1,label+' repeated or missing impact');
  assert(predicted>0&&echo>0&&seen>fps*2,label+' missing preview or confirmation');
  assert(back<.35,label+' visible rollback '+back);
  const peers=a.trip.frame(dt);
  assert.equal(view.friends(a.p,peers,dt),peers,label+' preview must clear after recovery');
  assert(hypot(peers[0].x-b.p.x,peers[0].z-b.p.z)<.25,label+' did not rejoin');
}
console.log('Driver preview · roles, clearance, reverse, delayed fall · 15 paired runs');

// A runner is moving away. The driver either catches up or brakes in time.
// Never knock the runner down just because the braking sample arrived late.
for(const mode of ['uneven','slow','loss'])for(const fps of [15,30,60])for(const brake of [true,false]){
  const net=network(mode);
  const a=net.add({x:0,car:2}),b=net.add({x:13.1,car:-1,footY:0});
  const victim=game.KubachiPedestrians(world);
  await net.join();
  const observer=game.KubachiPedestrians(world);
  let fell=false,observed=false;
  const dt=1/fps;
  for(let i=0;i<fps*3.2;i++){
    const people=a.trip.frame(dt);
    const cars=b.trip.frame(dt);
    a.p.sweepFrom={x:a.p.x,z:a.p.z,a:a.p.a};
    a.p.speed=brake?Math.max(0,16-Math.max(0,i*dt-.35)*10):16;
    a.p.x+=dt*a.p.speed;
    if(observer.friends(a.p,people,dt)[0]?.hit)observed=true;
    const ox=b.p.x;
    b.p.speed=b.p.hit?0:5;b.p.x+=dt*b.p.speed;
    if(!i){a.trip.send();b.trip.send()}
    victim.player(b.p,cars,dt,ox,b.p.z);
    if(b.p.hit)fell=true;
    await net.advance(1000*dt);
  }
  assert.equal(observed,!brake,mode+' '+fps+' driver view brake='+brake);
  assert.equal(fell,!brake,mode+' '+fps+' late braking packet brake='+brake);
}
console.log('18 server-only runner encounters, with and without emergency braking');
