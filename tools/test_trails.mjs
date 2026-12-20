import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const window={};
for(const id of ['contacts','mystery']){
  runInNewContext(readFileSync(new URL('../js/village/'+id+'.js',import.meta.url),'utf8'),{window});
}
const {contact,create}=window.KubachiContacts;
const cfg={halfW:.91,halfL:2.02},start={x:0,y:0,z:0,ry:0};
const fence={type:'box',x:0,z:6,w:12,d:.06,y0:0,y1:2};
const pole={type:'circle',x:6.04,z:0,r:.13,y0:0,y1:4};
const traffic=[];
const build=list=>create(list,traffic,()=>0,()=>true,{
  roads:[{pts:[[0,1],[0,6],[0,10]]}],drivable:()=>true
});
const scene=build([fence,pole]);
const brake=scene.sweep(start,0,10,0,cfg);
assert(brake.blocked&&brake.z>3.7&&brake.z<4);
const back=scene.sweep({...brake,ry:0},0,-2,0,cfg);
assert(!back.blocked&&back.z<0);
const slide=scene.sweep(start,3,8,0,cfg);
assert(slide.blocked&&slide.z<4&&Math.abs(slide.x-3)<.02);
assert(scene.sweep(start,9,0,0,cfg).x<5);
assert(scene.foot(0,6)===false);
assert(scene.foot(0,0,start,cfg)===false);
assert.equal(scene.onRoad(0,0,0,cfg).z,10);
const corner={...pole,x:.91,z:2.01,r:.09};
assert(contact(0,0,0,.91,2.02,corner));
assert(contact(0,0,0,.91,2.02,{...pole,x:0,z:0}));
assert(!build([{...fence,y0:2.8,y1:5}]).sweep(start,0,10,0,cfg).blocked);
assert(!build([{...fence,y0:-6,y1:-1}]).sweep(start,0,10,0,cfg).blocked);
traffic.push({...fence,z:3.5,w:1.6,d:2,ry:.7});
assert(scene.sweep(start,0,7,0,cfg).z<1);
traffic[0].off=true;
assert(scene.sweep(start,0,3,0,cfg).z>2.99);
const turn=build([{...corner,x:1.8,z:.7}]).sweep(start,0,0,Math.PI/2,cfg);
assert(turn.blocked&&turn.a<Math.PI/2);
// Одна и та же тонкая ограда под разными углами, в том числе на границе ячеек.
for(let i=0;i<64;i++){
  const a=i*Math.PI/32,x=6*Math.sin(a),z=6*Math.cos(a);
  const wall={...fence,x,z,ry:a};
  const p=build([wall]).sweep({...start,ry:a},x*1.52,z*1.52,a,cfg);
  assert(p.blocked&&!contact(p.x,p.z,p.a,cfg.halfW,cfg.halfL,wall));
}
const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
for(const order of permutations)for(const marks of permutations){
  const story=window.KubachiMystery.story(0,{order,marks});
  const map=new Map([...story.clues[1].matchAll(/(\S+ лента) — (\S+)\./g)].map(m=>[m[1].replace('«',''),m[2]]));
  const key=story.clues[0].match(/Третье клеймо — (\S+)\./)[1];
  assert.equal(map.size,2);
  const guess=story.options.findIndex(k=>Array.from(map.values()).includes(key)?map.get(k)===key:!map.has(k));
  assert.equal(guess,story.answer[0]);
  const shots=window.KubachiMystery.story(1,{order,marks});
  assert.deepEqual([...shots.answer],order);
}
console.log('OK · столкновения, выезд, разворот, 64 угла ограды, 36 пар улик');
