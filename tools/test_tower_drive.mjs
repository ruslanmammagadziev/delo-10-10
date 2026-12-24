// Run from the game root with node tools/test_tower_drive.mjs.
import assert from 'node:assert/strict';
import {compileFunction} from 'node:vm';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';

const source=id=>readFileSync('js/village/'+id+'.js','utf8');
const hooks={};
for(const id of ['solids','drive_motion','special_cars'])compileFunction(source(id),['window'])(hooks);
const scene=source('highland'),start=scene.indexOf('  function index('),end=scene.indexOf('  const cell=',start);
assert(start>=0&&end>start);
const ground=(x,z)=>-.21*x;
const index=compileFunction('const {abs,floor}=Math;'+scene.slice(start,end)+';return index',['T','mats','ground'])(T,[],ground);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
garage.push(...hooks.KubachiSport.specs);
const road=new T.Group();
for(let i=-40;i<=40;i++){
  const stone=new T.Mesh(new T.BoxGeometry(.23,.044,2.7));
  stone.position.set(i*.25,ground(i*.25)+.04,0);
  stone.geometry.rotateZ(Math.atan(-.21));
  road.add(stone);
}
const pipe=new T.Mesh(new T.BoxGeometry(.1,.1,7));pipe.position.set(0,3.6,0);road.add(pipe);
const wall=new T.Mesh(new T.BoxGeometry(4,8,.21));wall.position.set(0,1,3);road.add(wall);
const rows=[{g:road,grid:index(road,false,true,'road')}];
const blocked=(x,z,y,a,spec)=>hooks.KubachiSolids.check(rows,x,z,y+.215,y+spec[3]/1000,a,spec[1]/2000,spec[2]/2000,y+.215);
for(const spec of garage){
  for(const a of [0,Math.PI]){
    for(let i=-60;i<=60;i++)assert(!blocked(i/10,0,ground(i/10),a,spec),spec[0]+' stopped on sloping paving');
    assert(blocked(0,2.7,0,a,spec),'Wall is missing');
    assert(blocked(0,0,3,a,spec),'Overhead pipe is missing');
  }
}
// A rock appears at the edge of a loaded district after the car has landed.
// The nearest legal position is 3 cm away. A valid wall remains impassable.
for(const fps of [15,30,60,120]){
  let overlap=false;
  const pass=(p,x,z)=>x<5&&(!overlap||Math.abs(z)>=.03);
  const p={x:0,z:0,car:0,a:0,speed:0};
  const m=hooks.KubachiDriveMotion({ground:()=>0,atlas:{garage,routes:[]},ready:()=>true,pass},p);
  m.reset();p.airY=2;p.vy=-1;
  for(let i=0;i<fps;i++)m.step(1/fps);
  overlap=true;
  for(let i=0;i<fps;i++)m.step(1/fps);
  assert.equal(p.z,0,'Car moved without driver input');
  for(let i=0;i<fps*2;i++){
    m.step(1/fps,1);
    assert(p.x<5,'Through a solid wall');
  }
  assert(p.x>4&&Math.abs(p.z)<.1,'Stuck at touchdown');
  for(let i=0;i<fps;i++)m.step(1/fps,-1);
  assert(p.x<3,'Cannot reverse');
}
console.log('Tower drive OK · 12 cars, inclined paving, solid walls and overhead pipe, corner recovery at 15–120 FPS');
