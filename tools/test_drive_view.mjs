import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const window={};
runInNewContext(readFileSync(new URL('../js/village/drive_view.js',import.meta.url),'utf8'),{window});
function setup(){
  const p={car:0,a:.6,x:10,z:-24,speed:14,turn:.5},cam={yaw:.75,pitch:.1};
  const state=window.KubachiDriveView.create(cam,p);
  state.tick(0);
  return {state,cam,p};
}
test('Every lens resumes after a rear check without steering the vehicle or moving the orbit',()=>{
  const {state,cam,p}=setup(),original={...p};
  for(let i=0;i<5;i++){
    assert.equal(state.current(),i);
    const yaw=cam.yaw,pitch=cam.pitch;
    state.press(1,100);state.tick(1600);
    state.release(2,1700);assert(cam.rear);
    state.release(1,1800);assert(!cam.rear);
    assert.equal(cam.yaw,yaw);assert.equal(cam.pitch,pitch);
    assert.equal(state.current(),i);
    assert.equal(!!cam.driver,i===4);
    state.select();
  }
  assert.equal(state.current(),0);assert.deepEqual(p,original);
});
test('Tap times out, second tap ends early, cancel and selection never stick',()=>{
  const {state,cam}=setup();
  const tap=t=>{state.press('key',t);state.release('key',t+60)};
  tap(0);state.tick(1150);assert(cam.rear);
  state.tick(1400);assert(!cam.rear);
  tap(1500);tap(1700);assert(!cam.rear);
  state.press(4,2400);state.release(4,2440,true);assert(!cam.rear);
  tap(2550);state.select();assert(!cam.rear);
  state.press('key',2600);state.clear();state.release('key',2660);assert(!cam.rear);
});
test('Driver view does not leak to a passenger, a new vehicle or a pedestrian',()=>{
  const {state,cam,p}=setup();
  state.select(true);assert(cam.driver);state.select(true);assert.equal(state.current(),0);
  state.select();state.press(1,10);
  p.car=7;state.tick(200);assert.equal(state.current(),0);assert(!cam.rear);
  state.select(true);p.car=-1;state.tick(500);assert(!cam.driver);
  state.press(1,550);assert(!cam.rear);
  p.ride='guest';cam.driver=true;state.select();state.press(3,570);state.tick(600);
  assert(cam.driver);assert(!cam.rear);
});
