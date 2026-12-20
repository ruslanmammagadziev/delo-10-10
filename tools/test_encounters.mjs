// Exercise the actual story controller with an empty road, timers and a stub HUD.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
const require=createRequire(import.meta.url),T=require('../js/vendor/three.min.js');
globalThis.window=globalThis;
const node={setAttribute(){},style:{},animate(){}};
let ui;
globalThis.document={body:{append(){}},createElement:()=>ui={querySelector:()=>node}};
for(const file of ['cast','memory','street_stories'])
  runInThisContext(readFileSync(new URL('../js/village/'+file+'.js',import.meta.url),'utf8'));
const people={neighbor:()=>({root:new T.Group(),anim:{update(){}}})};
const cast=KubachiCast(T,people);
const camera=new T.PerspectiveCamera(60,1,.01,80);
camera.position.set(0,2,6);camera.lookAt(0,1,-2);camera.updateMatrixWorld();
const group=new T.Group();group.position.set(0,0,-6);
const traffic={fleet:[{group,type:5,box:{x:0,z:-6}}]};
const empty=()=>{};
const road={ground:()=>0,drivable:()=>true};
const awards=[80,105,95,120,75,115,145,190,90,165,115];
function run(id,fail=false,cycle=false,old=false){
  const wins=awards.map((_,i)=>Number(i!==id));
  const scene=new T.Scene(),S={cast,level:'ground',mode:'drive',px:0,py:0,pz:0,region:{drive:road,ground:road.ground,collide:(x,z)=>[x,z]}};
  const car={v:0,ry:0,odo:0};
  const data={stories:{wins:old?[1,1,1,1,1]:wins,previous:-1},silver:0,town:{}};
  data.town={seconds:22,trust:[0,0,0]};
  const memory=KubachiMemory(data);
  if(id===11)memory.remember(0,3,'Друзья');
  const stories=KubachiStories({memory,ctx:{T,S,scene,driver:()=>({S:car}),getCar:()=>({cycle})},people,traffic,data,
    mode:()=> 'walk',earn:empty,ping:empty,save:empty,el:{querySelector:()=>null}});
  if(old){
    assert.equal(data.stories.complete,true);
    assert.equal(data.stories.wins.length,11);
    assert.equal(stories.mark(),5);return;
  }
  const step=(n=1)=>{for(let i=0;i<n;i++)stories.step(.05,camera,true,true,[]);};
  const click=event=>ui.onclick({target:{closest:()=>({dataset:{event:String(event)}})}});
  const stop=()=>{
    const ring=scene.children[0].children.find(m=>m.geometry?.type==='RingGeometry'&&m.visible);
    assert.ok(ring,'missing goal '+id);S.px=ring.position.x;S.pz=ring.position.z;step();
  };
  node.textContent='';
  for(let i=0;i<205&&!stories.active;i++)step();
  assert.ok(stories.active);
  assert.equal(ui.className,'compact');
  assert.ok(node.hidden);
  step(110); // Время до открытия не расходует время на игру.
  assert.equal(data.silver,0);
  if(fail==='ignore'){
    step(400);assert.equal(stories.active,false);assert.equal(data.silver,0);return;
  }
  if(fail!=='skip'){
    click('toggle');assert.equal(ui.className,'expanded');assert.equal(node.hidden,false);
    click('toggle');assert.equal(ui.className,'compact');click('toggle');
  }
  if(fail==='skip')click('close');
  else if(id===11){
    assert.ok(ui.innerHTML.includes('Просьба друга'));
    click('take0');assert.equal(ui.className,'compact');assert.equal(data.silver,0);
    if(!fail)stop();
    assert.equal(data.silver,fail?0:40);
    assert.equal(memory.call()?.i,fail?0:undefined);
    assert.equal(stories.total,11);
    return;
  }
  else if(id===5){stop();if(fail)stories.honk();else{click('call');step(60);}}
  else if(id===6){click('film');car.v=fail?12:4;step(136);}
  else if(id===7){stop();click('lift');if(!fail)stop();}
  else if(id===8){step(107);click(fail?1:5);}
  else if(id===9){
    const bread=ui.innerHTML.includes('тыквой');
    click(bread!==!!fail?'bread':'strings');if(!fail)stop();
  }else if(id===10){
    const notes=[];
    for(let i=0;i<90;i++){
      const m=/^(Низкий|Высокий) · (\d)/.exec(node.textContent);
      if(m)notes[+m[2]-1]=Number(m[1]==='Высокий');
      step();
    }
    assert.equal(notes.length,4);notes.reverse();if(fail)notes[0]=1-notes[0];notes.forEach(click);
  }
  if(id===11){assert.equal(data.silver,0);assert.equal(memory.call().i,0);return;}
  assert.equal(data.silver,fail?0:awards[id],'award '+id+' '+ui.innerHTML);
  assert.equal(wins[id],fail?0:1);
  step(1600);assert.equal(data.silver,fail?0:awards[id]);
}
run(5,false,false,true);
run(11,'ignore');run(11);run(11,true);run(11,'skip');
for(let i=5;i<=10;i++){run(i,'ignore');run(i);run(i,true);run(i,'skip');if(i!==7)run(i,false,true);}
console.log('OK · 6 дорожных историй, ошибки, пропуск, велосипед, миграция альбома');
