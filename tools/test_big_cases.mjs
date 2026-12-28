import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MayakTrack} from '../server/mayak_track.mjs';
import '../js/village/big_cases.js';
globalThis.MayakTrack=MayakTrack;
const {items,start,view,step}=globalThis.KubachiBigCases;
const move=(u,x,z,car=-1)=>Object.assign(u,{x,z,car,ride:'',inside:0});
function session(key,count=1,seed=1){
  const players=Array.from({length:count},(_,n)=>({pid:'player'+n,x:0,z:0,a:0,car:-1,inside:0,speed:0}));
  let now=1_000_000;
  const g={id:key,phase:0,key,seed,started:now,at:now,members:players.map(u=>u.pid),lead:players[0].pid};
  start(g,now);
  const look=(i=0)=>{
    const v=view(g,i,players,now);
    assert.ok([v.x,v.z,v.r].every(Number.isFinite));
    assert.ok(v.title&&v.detail&&v.role);
    assert.ok(v.actions.length<=3);
    return v;
  };
  const time=(ms,i=-1,action='')=>{
    now+=ms;step(g,{now,dt:Math.min(.55,ms/1000),players,i,action});g.at=now;
  };
  const go=(i=0,car=-1)=>{const v=look(i);move(players[i],v.x,v.z,car)};
  const press=(i=0,expected)=>{
    const actions=look(i).actions;
    const cmd=expected??actions[0]?.[0];
    assert.ok(cmd&&actions.some(([key])=>cmd===key),g.key+'#'+g.phase+' '+cmd+' '+JSON.stringify(look(i)));
    time(0,i,cmd);
  };
  const drive=(m,i=0)=>{const [x,z]=MayakTrack.at(m);move(players[i],x,z,3);time(250)};
  const vote=(v=0)=>{
    for(let i=0;i<players.length;i++)if(!players[i].away)press(i,'vote'+v);
  };
  for(let i=0;i<count;i++){
    const [x,z]=look(i).spawn;
    move(players[i],x,z);assert.equal(look(i).actions[0][0],'start');
  }
  press();
  return {g,players,look,time,go,press,drive,vote};
}
function collect(s){
  const {players,go,press,g}=s;
  for(let i=0;i<players.length;i++){
    if(players[i].away)continue;
    go(i);press(i);
  }
  assert.equal(g.phase,2);
}
function pickCase(s,peek=false){
  const {g,players,press,go}=s;
  move(players[0],-1570.55+g.trueBag*2.1,123.4);
  press(0,'bag'+g.trueBag);
  press(0,peek?'peek':'seal');
  go(0,2);press(0,'drive');
}
test('all teams, hidden suitcase permutations, sealing bonus, both festival endings',()=>{
  for(let n=1;n<=4;n++)for(let seed=0;seed<8;seed++){
    const s=session('case',n,seed),{g,drive,go,press,vote}=s;
    collect(s);pickCase(s,seed>=4);
    for(let m=14;m<=1698;m+=4)drive(m);
    assert.equal(g.phase,6);
    go();press();vote(seed%2);go();press();
    assert.equal(g.phase,8);
    assert.equal(g.end.title,seed%2?'Копия для своих':'Кино под звёздами');
    assert.equal(g.end.reward,seed>=4?870:970);
  }
});
test('Reject distant, inside, duplicate and wrong-role actions. Decoy costs a bonus, never the whole run.',()=>{
  const s=session('case',2,1),{g,time,go,players,press}=s;
  time(0,0,'task0');assert.equal(g.done,0);
  go();players[0].inside=5;time(0,0,'task0');assert.equal(g.done,0);
  players[0].inside=0;time(0,0,'task1');assert.equal(g.done,0);
  press();time(0,0,'task0');assert.equal(g.done,1);
  go(1);press(1);
  move(players[0],-1570.55,123.4);press();assert.equal(g.wrong,1);
  time(0,0,'bag1');assert.equal(g.phase,2);
  pickCase(s);
  move(players[0],-55,6,1);time(500);assert.ok(g.meters<100);
});
test('co-op passenger decoy, driver disconnect, return after the rival, missing vote expires',()=>{
  const s=session('case',2,3),{g,time,players,press,drive,go}=s;
  collect(s);pickCase(s);players[1].ride=players[0].pid;
  press(1,'bait');assert.ok(g.bait>g.at);
  players[0].away=true;move(players[1],-1567,119,1);press(1,'relay');assert.equal(g.driver,1);
  for(let j=0;j<620;j++)time(500);
  for(let m=14;m<=1698;m+=4)drive(m,1);
  assert.equal(g.late,true);
  players[0].away=false;
  go(1);press(1);press(1,'vote1');
  time(26000);go(1);press(1);
  assert.equal(g.end.reward,825);
});
test('A disconnected investigator can be replaced at the hotel',()=>{
  const {g,players,go,press}=session('case',2,2);
  players[1].away=true;
  go();press();go();press();assert.equal(g.phase,2);
});
test('All radio permutations, repeat on incorrect tone, both transmitter sites, crew tie-break',()=>{
  for(let count=1;count<=4;count++)for(let seed=0;seed<54;seed++){
    const {g,look,go,press,players}=session('signal',count,seed);
    for(let j=0;j<3;j++){go(j%count);press(j%count)}
    assert.equal(g.phase,2);
    go();press(0,'dial0'+(g.tones[0]+1)%3);assert.equal(g.wrong,1);
    for(let j=0;j<3;j++){
      go(j%count);press(j%count,'dial'+j+g.tones[j]);
    }
    assert.equal(g.phase,3);
    assert.equal(look().title,g.source?'Шум у комбината':'Звонок в школе');
    go();press();
    for(let i=0;i<players.length;i++)press(i,'vote'+((i+seed)%2));
    go();press();assert.equal(g.end.reward,680);
    assert.equal(g.end.title,seed%2?'Башня снята с торгов':'Аншлаг у базара');
  }
});
test('Three windborne letters, van signal from a second player, last stop recovery and both replies',()=>{
  for(let n=1;n<=4;n++)for(let late=0;late<=1;late++){
    const {g,time,look,go,press,vote,drive}=session('rush',n,1462);
    for(let j=0;j<3;j++){const i=j%n;go(i);time(250);press(i)}
    assert.equal(g.phase,2);
    go(0,5);press();
    if(late)for(let j=0;j<480;j++)time(500);
    for(let m=3048;m>=1868;m-=6){
      drive(m);if(n>1)drive(m+6,1);
      const i=n>1?1:0;
      if(look(i).actions.some(a=>a[0]==='flash')){press(i,'flash');break}
    }
    assert.equal(g.phase,4);
    go();press();vote(late);go();press();
    assert.equal(g.end.reward,late?710:850);
    const old=structuredClone(g.end);time(1,0,'reply');assert.deepEqual(old,g.end);
  }
});
test('All starts are safe to request before avatars load',()=>{
  for(const x of items){
    const g={key:x.key,seed:1,members:['a','b','c','d'],phase:0};start(g,0);
    const v=g.members.map((_,i)=>view(g,i,g.members.map(()=>({away:true})),0));
    assert.equal(new Set(v.map(o=>o.spawn.join(','))).size,4);
  }
});

test('Late votes cannot overturn the decision, even if the first voter has lost coverage',()=>{
  const {g,players,press,time,go}=session('signal',2,3);
  for(let j=0;j<3;j++){go(j%2);press(j%2)}
  for(let j=0;j<3;j++){go(j%2);press(j%2,'dial'+j+g.tones[j])}
  go();press();press(1,'vote1');
  players[1].away=true;time(25001,0,'vote0');
  assert.equal(g.phase,5);assert.equal(g.give,true);
});
test('Passenger can only use the decoy while the tail is close',()=>{
  const s=session('case',2,1),{g,players,look,drive}=s;
  collect(s);pickCase(s);
  players[1].ride=players[0].pid;
  for(let m=12;m<=145;m+=6)drive(m);
  assert.ok(g.meters-g.m>32);assert.equal(look(1).actions.length,0);
});
test('Presentation uses real Three meshes, cleanly relinquishes the hand and survives scene replay',async()=>{
  const {default:T}=await import('../js/vendor/three.min.js');
  const world={scene:new T.Scene(),ground:()=>2,walkFloor:()=>2,orderCar:()=>true};
  for(const key of ['case','signal','rush']){
    const s=session(key),{g,players,go,press}=s,p=players[0];
    const scene=globalThis.KubachiBigCases.scene({T,p,cam:{},world});
    const render=()=>{
      const actors=scene.tick(g,0,players,g.at,.1);
      for(const actor of actors)assert.ok([actor.x,actor.z,actor.a].every(Number.isFinite));
      world.scene.updateMatrixWorld(true);
      world.scene.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
      return actors;
    };
    go();render();press();render();
    if(key==='case'){
      move(p,-1570.55+g.trueBag*2.1,123.4);
      press();render();assert.ok(p.chorePose?.tool);
      press();go(0,0);press();
      const actors=render();assert.ok(!p.chorePose);
      assert.ok(actors.some(a=>a.peer&&a.car===9));
    }
    scene.dispose();assert.equal(world.scene.children.length,0);
  }
});
