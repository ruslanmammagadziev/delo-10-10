import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../js/vendor/three.min.js';
import '../js/village/service_deal.js';
const service=globalThis.KubachiServiceDeal;
function visit(count,model,seed){
  let now=10000;
  const g={key:'service',phase:0,seed,model,members:Array.from({length:count},(_,i)=>'p'+i)};
  service.start(g,now);
  const players=g.members.map((pid,i)=>{
    const [x,z,a]=service.view(g,i,[],now).spawn;return {x,z,a,pid,car:-1,inside:0};
  });
  const scene=new T.Scene(),render=service.scene({T,p:players[0],world:{scene,ground:()=>0,orderCar:()=>true}});
  function reach(i){
    const {x,z}=service.view(g,i,players,now);
    Object.assign(players[i],{x,z});
    return service.view(g,i,players,now);
  }
  function doIt(i,action,dt=100){now+=dt;service.step(g,{now,players,i,action})}
  return {g,players,scene,render,reach,doIt,view:i=>service.view(g,i,players,now),draw:()=>render.tick(g,0,players,now)};
}
test('Every car and crew size. The customer retains the car, the crew share tools and a single time window',()=>{
  let total=0;
  for(let count=1;count<=4;count++)for(let model=0;model<12;model++)for(let seed=0;seed<30;seed++){
    const {g,players,scene,render,reach,doIt,view,draw}=visit(count,model,seed);
    assert.equal(g.customer,'p0');
    if(model===11)assert.ok(g.issue>=3);
    doIt(0,'hood');
    const reader=1%count,mechanic=2%count;
    doIt(reader,'read');assert.equal(g.phase,1,'no remote diagnosis');
    reach(reader);doIt(reader,'read');
    assert.equal(reach(mechanic).actions.length,3);
    doIt(mechanic,'part0');assert.equal(g.phase,3);
    for(let n=0;n<3;n++){
      const i=n%count,v=reach(i);
      assert.equal(v.actions[0][0],'turn'+n);
      assert.equal(v.meter,0);
      if(!n){
        const [car]=draw();
        assert.equal(car.car,model);
        assert.equal(car.hood,g.issue!==3);
        assert.equal(players[0].errandView.aim.x<-211,g.issue===3);
      }
      if(count>1){
        const other=(i+1)%count;
        assert.deepEqual(reach(other).actions,[]);
        doIt(other,'turn'+n,870);assert.equal(g.ok,n);
      }
      doIt(i,'turn'+n,count===1?950:90);
      assert.equal(g.ok,n+1);
    }
    assert.equal(g.phase,4);
    reach(0);doIt(0,'test');
    assert.equal(g.end.model,model);assert.equal(g.end.reward,310);
    render.dispose();assert.equal(scene.children.length,0);assert.equal(players[0].errandView,undefined);
    total++;
  }
  assert.equal(total,1440);
});
test('Missing crew, bad tool, early press, late press and replayed actions',()=>{
  const {g,players,reach,doIt,view}=visit(4,1,13);
  doIt(0,'hood');
  for(const p of players.slice(1))p.away=true;
  reach(0);doIt(0,'read');
  reach(0);doIt(0,'part2');assert.equal(g.errors,1);assert.equal(g.phase,2);
  doIt(0,'part0');reach(0);
  doIt(0,'turn0',799);assert.equal(g.ok,0);assert.equal(g.errors,2);assert.match(view(0).line,/Рано/);
  doIt(0,'turn0',1970);assert.equal(g.ok,0);assert.equal(g.errors,3);
  doIt(0,'turn0',800);doIt(0,'turn0',900);assert.equal(g.ok,1);
  doIt(0,'turn1',100);doIt(0,'turn2',1969);
  reach(0);doIt(0,'test');assert.equal(g.end.reward,235);
});
