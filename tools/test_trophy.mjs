// Exercise both real seats and server-driven opponents on the exact same course.
import assert from 'node:assert/strict';
import {RaceSpec} from '../server/race_spec.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {openCup,cupStep} from '../server/cup.mjs';
const path=RaceSpec.trophy(MayakTrack);
assert(path.length>900&&path.turns.length>=15);
assert(path.gates.at(-1)===path.length);
for(let i=0;i<path.length;i++)assert(Math.abs(path.project(...path.at(i).slice(0,2),i).m-i)<.1);
let now=1e6;
const people={a:{pid:'a'},b:{pid:'b'}};
const d={...openCup('Trophy',null,'a'),id:'t',host:'a',members:['a'],names:{a:'A'},phase:'invite',at:now};
function act(id,cmd,args={}){
  for(const person of Object.values(people))person.at=now;
  return cupStep(d,people[id],cmd,{stage:0,route:0,car:3,paint:0,stripe:0,stake:0,...args},now,key=>people[key],()=>true);
}
act('a','bots',{count:3,level:1});
act('b','join');
assert.equal(d.bots.length,2);
act('b','sign',{car:11});
assert(!d.signed.includes('b'));
act('b','sign',{car:7});
act('a','go',{route:1});
assert.equal(d.phase,'invite');
act('a','go');
assert.deepEqual(d.members.map(id=>d.grid[id][3]),[3,7,7,3]);
for(const id of ['a','b']){
  const [x,z,a,car]=d.grid[id]; Object.assign(people[id],{x,z,a,car});act(id,'ready');
}
assert.equal(d.phase,'live');
for(now=d.start+200;now<d.start+140000&&d.phase==='live';now+=200){
  for(const [id,v,side] of [['a',13,-1.44],['b',12,1.44]]){
    if(d.phase!=='live'||d.finish[id])continue;
    const [x,z,a]=path.at((now-d.start)*v/1000,side);Object.assign(people[id],{x,z,a});act(id);
  }
}
assert.equal(d.phase,'done');assert.equal(d.reason,'finish');
assert.equal(Object.keys(d.finish).length,4);
console.log('Off-road finish times (ms)',d.finish);
