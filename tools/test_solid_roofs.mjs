// Live triangle index, hull tests and locomotion. Independent of the
// streamed landmarks, so the exact millimetre cases remain reproducible.
import assert from 'node:assert/strict';
import {compileFunction} from 'node:vm';
import {readFileSync} from 'node:fs';
import T from '../js/vendor/three.min.js';
const source=id=>readFileSync('js/village/'+id+'.js','utf8');
const hooks={};
for(const id of ['footing','solids'])compileFunction(source(id),['window'])(hooks);
const scene=source('highland'),a=scene.indexOf('  function index('),b=scene.indexOf('  const cell=',a);
assert(a>0&&b>a);
const index=compileFunction('const {abs,floor}=Math;'+scene.slice(a,b)+';return index',['T','mats'])(T,[]);
const solid=hooks.KubachiSolids;
const surfaces=mesh=>[{g:mesh,grid:index(mesh,false,true)}];
const touched=(rows,x,z,feet,r=.18)=>solid.check(rows,x,z,feet+.31,feet+1.7,0,r,r,feet+.46);
function geometry(g,x,y,z){
  const group=new T.Group(),object=new T.Mesh(g);
  object.position.set(x,y,z);group.add(object);return surfaces(group);
}
// Low canopy. The body may pass below it or stand on it, never move
// laterally through it. Margin also covers a car's wing beyond its centre.
const roof=geometry(new T.BoxGeometry(4,.06,2),0,2.03,0);
assert(!touched(roof,0,0,0));
assert(touched(roof,0,0,.5));
assert(!touched(roof,0,0,2.06));
assert(touched(roof,2.095,0,.5),'shoulder escaped eave');
assert(solid.check(roof,3.9,0,1.16,2.45,0,2.06,.81,1.012),'bonnet escaped eave');
assert(!solid.check(roof,3.9,0,2.28,3.52,0,2.06,.81,2.072),'roof cannot be landed on');
// A 45-degree pitch fell between the old wall and tread thresholds.
const g=new T.PlaneGeometry(4,2).rotateX(-Math.PI/4);
assert(touched(geometry(g,0,1,0),0,0,0),'gap between steep roof and wall');
const wall=geometry(new T.BoxGeometry(.018,3,4),0,1.5,0);
for(const fps of [15,24,30,60,120]){
  for(const jump of [false,true]){
    const p={x:-1.18,z:0,a:0,car:-1};
    const world={ground:()=>0,walkFloor:()=>0,walkCeiling:()=>Infinity,
      footPass:(_,x,z,y)=>!touched(wall,x,z,y)};
    const w=hooks.KubachiWalk(world,p);
    if(jump)assert(w.jump());
    for(let i=0;i<fps;i++)w.step(1/fps,12.2,0);
    assert(p.x<-.18&&p.x>-.255,'sprint crossed an 18 mm wall');
    for(let i=0;i<fps;i++)w.step(1/fps,-2.05,0);
    assert(p.x< -2,'could not step back from wall');
  }
  // Land alongside a projecting shop sill. The centre ray misses the
  // projection but a corner of the walking footprint overlaps it on descent.
  const sill=geometry(new T.BoxGeometry(.18,.12,2),-.09,.94,0);
  const walker={x:-7.5,z:0,a:0,car:-1};
  const canStand=(_,x,z,y)=>!touched(wall,x,z,y)&&!touched(sill,x,z,y);
  const escape=hooks.KubachiWalk({ground:()=>0,walkFloor:()=>0,walkCeiling:()=>Infinity,footPass:canStand},walker);
  assert(escape.jump());
  for(let i=0;i<1.5*fps;i++)escape.step(1/fps,12.2,0);
  assert(canStand(walker,walker.x,walker.z,walker.footY),'landed inside projecting shop sill');
  const before=walker.x;
  for(let i=0;i<fps;i++)escape.step(1/fps,-2.05,0);
  assert(before-walker.x>1.9,'could not walk back from projecting shop sill');

  const p={x:2.095,z:0,a:0,car:-1};
  const w=hooks.KubachiWalk({ground:()=>0,walkFloor:()=>0,walkCeiling:()=>Infinity,
    footPass:(_,x,z,y)=>!touched(roof,x,z,y)},p);
  assert(w.jump());let peak=0;
  for(let i=0;i<fps;i++){w.step(1/fps,0,0);peak=Math.max(peak,p.footY)}
  assert(peak>.28&&peak<=.301&&p.footY===0,'vertical jump through projecting eave');
}
console.log('Solids OK · standing, jumping, shoulder and bonnet, 45° pitch, sprint at 18 mm wall, 15–120 FPS');