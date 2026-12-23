import assert from 'node:assert/strict';
global.window=global;
global.KubachiHeroes=[];
await import('../js/village/missions.js');
await import('../js/village/turns.js');
await import('../js/village/encounters.js');
let cleanup,back,ready=true;
const cam={yaw:1},p={x:0,z:0,inside:0,car:-1,hero:5},calls=[];
const el={querySelector(){return {style:{}}}};
const world={ground:()=>0,walkFloor:()=>.454,footPass:()=>true,ready:()=>ready};
const close=()=>{cleanup?.();cleanup=null};
const film=KubachiEncounters({cam,p,world,el,open:fn=>{close();cleanup=fn},close,q:{},
  html:String,ping(){},tg:{back:f=>back=f},missions:KubachiMissions,
  jobs:Array.from({length:4},(_,i)=>({name:'job '+i,line:'go',ending:'done'})),
  residents:Array.from({length:9},(_,i)=>({name:'resident '+i,look:i%5}))});
const act=id=>calls.push(id);
const tick=(dt=0)=>film.frame(performance.now()+dt,.045);
const choice=i=>film.input(String(i));
const skip=()=>film.input('skip');
const next=()=>film.input('next');
for(const k of [0,3,4,7]){
  film.chapter(k,act);skip();tick();
  assert(!cam.shot.stunt);
  assert.equal(cam.shot.hero.hero,5);
  assert.equal(cam.shot.hero.supportY,.454);
  assert.equal(cam.shot.speaker.supportY,.454);
  back();assert(!cam.shot);assert.equal(calls.length,0);
}
film.chapter(0,act);next();tick();next();tick(465);
assert(Number.isFinite(cam.shot.stunt.x));
film.input('grab');tick(1500);choice(1);choice(1);
assert.deepEqual(calls,['askAmin1']);
film.chapter(7,act);skip();choice(0);assert.equal(calls.pop(),'endjoke');
film.chapter(7,act);skip();choice(1);assert.equal(calls.pop(),'endcover');
let count=0;
const finish=()=>count++;
for(const signature of [0,1])for(const cover of [false,true]){
  film.ending(signature,cover,300,finish);skip();
  assert(el.innerHTML.includes('Задание выполнено'));
  assert(el.innerHTML.includes('+300'));assert.equal(cam.shot.mood,'five');
  next();next();assert(!cam.shot);
}
assert.equal(count,4);
for(const foot of [false,true])for(let i=0;i<(foot?11:4);i++){
  film.depart(i,foot,finish);next();next();
  film.handoff(i,foot,0,finish);assert(el.innerHTML.includes('передана'));next();
  film.handoff(i,foot,1,finish);assert(el.innerHTML.includes('у тебя'));next();
  film.arrival(i,foot,100,finish);skip();next();
}
assert.equal(count,64);
ready=false;film.chapter(2,act);tick(9000);assert(cam.shot.waiting);
ready=true;tick();assert(!cam.shot.waiting);skip();assert.equal(calls.pop(),'playChapter2');
assert.equal(p.x,0);assert.equal(p.z,0);
console.log('Encounters OK · skip, back, catch, choices, 4 endings, 15 relays, height and streaming');
