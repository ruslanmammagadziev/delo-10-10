import assert from 'node:assert/strict';
import {network} from './peer_motion_fixture.mjs';

for(const mode of ['uneven','slow'])for(const direct of [true,false]){
  const net=network(mode,false,direct);
  const driver=net.add({car:2}),rider=net.add({ride:driver.pid});
  const status=()=>rider.trip.direct(driver.pid);
  const advance=async(ms,check)=>{
    for(let i=0;i<ms;i+=40){
      driver.p.x+=driver.p.speed*.04;
      driver.trip.frame(.04);
      const other=rider.trip.frame(.04)[0];
      assert.equal(other.car,2);
      assert.equal(rider.p.ride,driver.pid);
      Object.assign(rider.p,{x:other.x,speed:other.speed});
      if(check)check(other);
      await net.advance(40);
    }
  };
  await net.join();
  driver.p.speed=12;
  await advance(2400);
  if(direct)assert.equal(status(),'live');
  let worst=0;
  net.outage.direct=true;
  await advance(3400,u=>{
    assert(!u.stale);
    worst=Math.max(worst,Math.abs(driver.p.x-u.x));
  });
  if(direct)assert.equal(status(),'backup');
  assert(worst<4,'skew on fallback '+worst);
  net.outage.direct=false;
  await advance(1300);
  if(direct)assert.equal(status(),'live');
  net.outage.game=net.outage.direct=true;
  await advance(7300);
  assert.equal(rider.trip.linkState(driver.pid),'lost');
  const stopped=rider.p.x;
  await advance(800,u=>{assert.equal(u.speed,0);assert.equal(u.x,stopped)});
  net.outage.game=net.outage.direct=false;
  await advance(5200);
  assert.equal(rider.trip.linkState(driver.pid),'ok');
  assert(Math.abs(rider.p.x-driver.p.x)<2);
  await advance(12500);
  if(direct)assert.equal(status(),'live');
  if(!direct){
    assert.equal(rider.p.ride,driver.pid);
    assert.equal(driver.p.passengers?.length,1);
    console.log(mode,'server only, 8.1 s offline, seating and recovery passed');
    continue;
  }
  assert(driver.trip.toggleDirect(rider.pid));
  await advance(3600);
  assert.equal(rider.trip.direct(driver.pid),'none');
  assert.equal(driver.trip.direct(rider.pid),'none');
  assert(Math.abs(driver.p.x-rider.p.x)<2);
  console.log(mode,'direct dropout, fallback, 8.1 s offline, recovery and opt-out passed');
}
