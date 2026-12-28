import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {RaceGarage as R} from '../server/race_garage.mjs';
const window={};
runInNewContext(readFileSync('js/village/races.js','utf8'),{window,RaceGarage:R});
const classes=new Set();
const btn={classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)}},
  style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this[k]=v}};
const p={raceSetup:{nitro:1},speed:8};
let fuel;
function hud(now,allow=true){
  window.KubachiNitro.draw(btn,btn,p,fuel,now,allow);
  assert.ok(parseInt(btn.style['--tank'])>=0&&parseInt(btn.style['--tank'])<=100);
}
const start=20000;
assert.equal(R.fire(null,0,start,1),undefined);
for(let i=0;i<18;i++){
  const t=start+i*14000;
  hud(t);assert.equal(btn.disabled,false);assert.equal(btn.textContent,'Нитро');
  fuel=R.fire(fuel,1,t,i+1);assert.equal(fuel.used,i+1);
  hud(t);assert(classes.has('rd-burst'));assert.equal(btn.disabled,true);
  hud(t+4599);assert(classes.has('rd-on'));
  hud(t+4600);assert(classes.has('rd-wait'));assert(!classes.has('rd-burst'));
  hud(t+13999);assert.equal(btn.disabled,true);
  assert.equal(R.fire(fuel,1,t+13999,i+2),undefined);
  assert.equal(R.fire(fuel,1,t+14000,i+1),undefined);
}
fuel=undefined;
for(let i=0;i<3;i++)fuel=R.fire(fuel,3,start+6000*i,i+1);
assert.equal(R.gauge(fuel,3,start+14000).wait,4000);
assert.equal(R.gauge(fuel,3,start+18000).left,1);
assert.equal(R.gauge(fuel,3,start+26000).left,3);
assert.equal(R.gauge({used:1,at:start},1,start+5000).left,0);
hud(start+26000,false);assert(btn.disabled);
p.speed=0;hud(start+26000);assert(btn.disabled);
console.log('18 recharges, time boundaries, cooldown, old saves, inactive HUD and three independent cells OK');
