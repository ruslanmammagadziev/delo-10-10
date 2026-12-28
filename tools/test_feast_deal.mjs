import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../js/vendor/three.min.js';
import '../js/village/feast_deal.js';
const E=globalThis.KubachiFestival;
function play(key,count=1){
  let at=1735294601000;
  const g={id:'play',phase:0,seed:99,key,at,started:at,members:Array.from({length:count},(_,i)=>'p'+i)};
  E.start(g,at);
  const players=g.members.map((pid,i)=>{
    const [x,z,a]=E.view(g,i,[],at).spawn;return {x,z,a,car:-1,inside:0,pid};
  });
  const scene=new T.Scene(),render=E.scene({T,p:players[0],world:{scene},cam:{yaw:0}});
  const view=(i=0)=>E.view(g,i,players,at);
  const move=(i=0,x=view(i).x,z=view(i).z)=>Object.assign(players[i],{x,z});
  function tick(dt=.05,i=-1,action=''){
    at+=dt*1000;
    E.step(g,{players,now:at,dt,i,action});g.at=at;
    const actors=render.tick(g,0,players,at,dt);
    assert.ok(actors.every(u=>[u.x,u.z,u.a].every(Number.isFinite)));
    return actors;
  }
  const act=(i=0,a=view(i).actions[0]?.[0])=>{
    assert.ok(view(i).actions.some(([cmd])=>cmd===a),JSON.stringify(view(i)));tick(.001,i,a);
  };
  const clean=()=>{
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      assert.ok(o.matrixWorld.elements.every(Number.isFinite));
      if(o.isPoints)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    });
    render.dispose();assert.equal(scene.children.length,0);assert(!players[0].errandView);
  };
  return {g,tick,view,act,move,players,clean};
}
test('festival, roles, co-op choreography, wrong cue, repeated input, all firework finales',()=>{
  for(let n=1;n<=4;n++)for(let hue=0;hue<3;hue++){
    const {g,tick,view,act,move,clean}=play('festival',n);
    tick(.01,0,'lamp0');assert.equal(g.lit,0);
    for(let j=0;j<4;j++){move(j%n);act(j%n)}
    assert.equal(g.phase,1);
    for(let j=0;j<n;j++)move(j);
    for(let j=0;j<6;j++){
      tick(.54);tick(.54);
      if(!j&&hue===2){act(0,'beat0'+(g.pattern[0]+1)%3);tick(.54)}
      const token='beat'+j+g.pattern[j];act(j%n,token);
      tick(.05,j%n,token);assert.equal(g.beat,j+1);
    }
    assert.equal(g.phase,2);act(0,'show'+hue);assert.equal(g.hue,hue);
    for(let j=0;j<43;j++)tick(.25);
    assert(!g.end);tick(.5);assert.equal(g.end.reward,hue===2?360:380);
    clean();
  }
});
test('football, substitutes, shot, pass, possession challenge and scoreboard to three',()=>{
  for(let n=1;n<=4;n++){
    const {g,tick,act,players,move,clean}=play('derby',n);
    assert.equal(tick().length,4-n);act();
    for(let j=0;j<9;j++)tick(.24);
    move(0,-211,-10);act(0,'pass');
    assert.equal(g.hits[0],1);assert.equal(g.ball.hold,-1);
    tick(.10,0,'pass');assert.equal(g.hits[0],1);
    tick(.45);tick(.45);g.ball.x=g.ball.z=0;g.ball.hold=1;g.ball.until=0;
    act(0,'take');assert.equal(g.ball.hold,0);
    if(n>1){players[1].away=true;assert.equal(tick().length,5-n)}
    for(let j=0;j<3;j++){
      if(j)for(let k=0;k<8;k++)tick(.25);
      tick(.45);tick(.45);
      // Round the keeper first. A shot straight at a keeper can be blocked.
      g.ball.x=8.39;g.ball.z=0;g.ball.hold=0;move(0,-203.18,-10);
      act(0,j%2?'low':'high');
      for(let k=0;k<5;k++)tick(.05);
      assert.equal(g.score[0],j+1);
    }
    assert.equal(g.end.reward,320);assert.equal(g.end.winner,0);clean();
  }
});
test('clock ends even a goalless match; no silver for never touching the ball',()=>{
  const {g,tick,act,move,clean}=play('derby',4);
  move(0,-150,-10);tick(.01,0,'start');assert.equal(g.phase,0);
  move(0,-213,-10);act();
  for(let j=0;j<250;j++)tick(.5);
  assert.equal(g.end.winner,-1);assert.equal(g.end.reward,0);clean();
});

test('keeper reads repeated shots; spamming the first button is less effective than placing corners',()=>{
  function match(seed,style){
    const g={id:'match',seed,key:'derby',phase:0,members:['p']};
    const players=[{pid:'p',x:-213,z:-10.81,car:-1,inside:0,a:0}];
    E.start(g,0);
    for(let now=0;now<123000&&!g.end;now+=100){
      const u=players[0],v=E.view(g,0,players,now);
      if(style!=='idle'&&g.phase&&now>g.reset){
        let x=g.ball.x-211,z=g.ball.z-10;
        if(g.ball.hold===0){x=-202.7;z=.15*Math.sin(now*.01)-10}
        const d=Math.max(1,Math.hypot(u.x-x,u.z-z)/.41);
        u.x+=(x-u.x)/d;u.z+=(z-u.z)/d;
      }
      const action=style==='corners'?v.actions.find(([a])=>a!=='pass'&&a!==(g.lane[0]<0?'low':'high'))?.[0]:v.actions[0]?.[0];
      E.step(g,{players,now,dt:.1,i:0,action});
    }
    assert.ok(g.end);return g.winner===0;
  }
  const wins=style=>Array.from({length:20},(_,seed)=>match(seed,style)).filter(Boolean).length;
  assert.equal(wins('idle'),0);assert.ok(wins('corners')>wins('spam')+6);
});
