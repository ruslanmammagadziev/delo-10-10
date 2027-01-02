// Two unmodified trip clients with independent clocks and real packet timing.
// Feed received poses to the server validator. Both follow the centre line.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {network} from './peer_motion_fixture.mjs';
import {MayakTrack as road} from '../server/mayak_track.mjs';
import {sprintGrid,sprintStep,sprintView} from '../server/mayak.mjs';

for(const mode of ['uneven','slow','loss','commit']){
  test('No rollback on the centre line with '+mode+' guest delivery',async()=>{
    const net=network(['wifi',mode],true);
    const start=net.wall()+6000;
    for(let n=0;n<2;n++){
      const [x,z,a]=road.at(0,n?1.44:-1.44);
      net.add({x,z,a,car:1,duelling:true});
    }
    const members=net.clients.map(c=>c.pid);
    const d={id:'match',mode:'Mayak',phase:'live',start,until:start+road.limit,model:1,members,points:{},recovery:{}};
    d.grid=sprintGrid(d,road);
    let bends=0;
    net.outage.race=(u,at,trace)=>{
      if(at>=start){
        if(trace){
          assert.equal(trace.start,start);assert.equal(trace.id,d.id);assert.equal(trace.reset,0);
          u.bends=trace.bends;
          if(u.pid===members[1])bends+=u.bends.length;
        }
        sprintStep(d,u,null,at,()=>d,road);
        assert(!d.off[u.pid],mode+' warning at '+d.meters[u.pid]);
        assert(!d.rescues[u.pid],mode+' recovery at '+d.meters[u.pid]);
      }
      return sprintView(d);
    };
    await net.join();
    for(const c of net.clients)c.trip.course(road);
    const dt=1/30;
    for(let f=0;f<4200&&d.order.length<2;f++){
      const elapsed=(net.wall()-start)/1000;
      for(const c of net.clients){
        if(elapsed>0){
          const speed=Math.min(24,elapsed*8);
          const m=elapsed<3?4*elapsed*elapsed:24*(elapsed-1.5);
          const [x,z,a]=road.at(Math.min(m,road.length+1));
          Object.assign(c.p,{x,z,a,speed});
        }
        c.trip.frame(dt);
      }
      await net.advance(dt*1000);
    }
    assert.equal(d.order.length,2);
    assert.deepEqual(d.rescues,{});
    assert(bends>0);
  });
}
