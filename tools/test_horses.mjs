// Local tests only. No remote database or Telegram calls.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';

test('Horse gaits, headroom, stop, steering and dismount',()=>{
  const window={};
  runInNewContext(readFileSync(new URL('../js/village/horses.js',import.meta.url),'utf8'),{window});
  let blocked=false,roof=2.4;
  const world={ground:()=>0,pass:()=>!blocked,walkCeiling:()=>roof,ready:()=>true};
  const p={x:34,z:-6,a:0,car:-1},cam={yaw:0},noop=()=>{};
  const ride=window.KubachiHorses.game({p,world,cam,toast:noop,close:noop,trip:{send:noop}});
  ride.toggle();assert.ok(!p.horse);
  roof=4;ride.toggle();assert.equal(p.horse,1);
  const move=(axis,boost=1)=>{for(let i=0;i<90;i++)ride.step(1/60,0,axis,axis<.62,boost)};
  move(.45);assert.ok(p.speed>1&&p.speed<3);
  move(1);assert.equal(p.speed,6.7);
  move(1,2);assert.equal(p.speed,12.75);
  cam.yaw=Math.PI/2;move(1);assert.ok(Math.abs(p.a-cam.yaw)<.01);
  blocked=true;move(1);assert.equal(p.speed,0);
  ride.toggle();assert.equal(p.horse,0);
  blocked=false;ride.toggle();assert.equal(p.horse,2);
  p.hit=true;move(0);assert.equal(p.horse,0);
});

test('Live and private sessions propagate coats and remove stale mounts',async()=>{
  const db=new PGlite();
  const sql=async(parts,...values)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),values)).rows;
  const call=(id,op,data)=>play(sql,{id,name:id},{op,...data});
  let seq=Date.now()-5000;
  const foot=(q={})=>({x:1,z:-1,a:0,car:-1,seq:++seq,...q});
  try{
    await schema(sql);
    const live=(id,seat,pose)=>call(id,'live',{action:seat?'sync':'enter',seq:++seq,pose,seat,consent:true});
    const a=await live('a',null,foot({horse:1}));
    const b=await live('b',null,foot());
    assert.equal(b.peers.find(x=>x.pid===a.seat).horse,1);
    for(const q of [{horse:2},{horse:0},{horse:55},{horse:2,car:5},{horse:3,riding:true}]){
      await live('a',a.seat,foot(q));
      const peer=(await live('b',b.seat,foot())).peers.find(x=>x.pid===a.seat);
      assert.equal(peer.horse,q.horse===2&&q.car==null?2:undefined);
    }
    const c=await call('c','tripOpen',{pose:foot()});
    const d=await call('d','tripJoin',{invite:c.invite,pose:foot()});
    const sync=(id,seat,pose)=>call(id,'tripSync',{room:c.room,seat,pose});
    for(const horse of [3,0,33,2,0]){
      await sync('c',c.me,foot({horse}));
      const peer=(await sync('d',d.me,foot())).peers.find(x=>x.pid===c.me);
      assert.equal(peer.horse,[2,3].includes(horse)?horse:undefined);
    }
  }finally{await db.close()}
});
