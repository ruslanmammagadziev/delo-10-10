// node --test tools/test_courtyard_games.mjs
// Independent renderers share only copied snapshots. Last suite exercises the
// actual trip API and schema against an isolated, in-memory PostgreSQL database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import T from '../js/vendor/three.min.js';
globalThis.window=globalThis;
await import('../js/village/courtyard_games.js');
delete globalThis.window;

const pid=i=>String.fromCharCode(97+i).repeat(24);
const copy=structuredClone;
const cars=['ВАЗ-2107','ВАЗ-2114','Приора','Нива'];
function actor(i,clock){
  const p={pid:pid(i),name:i?'Мурад':'Амина',x:i*2.4,z:i*.3,a:i?-1:.16,car:-1,inside:0,action:'',speed:0,footY:13.5};
  const h={auto:i?3:0,own:[i?3:0],silver:450,wear:{0:8,3:19},motorLog:{0:{m:1456}}};
  const before=copy(h);
  const trip={state:{room:pid(2),me:p.pid,peers:[]},now:()=>clock.now,send(){this.sent++},sent:0};
  const world={scene:new T.Scene(),ground:()=>13.5};
  const s={p,h,trip,world,visits:[],toasts:[],pages:[],blocked:false,garage:true,free:true};
  const ui={p,h,T,world,trip,cars,html:String,b:(id,text)=>text,close(){},ping(){},
    phone:{page:(...page)=>s.pages.push(page)},go:id=>s.go=id,toast:text=>s.toasts.push(text),
    blocked:()=>s.blocked,garage:()=>s.garage,outward:()=>s.outward,exchange:()=>s.free?[i*5,6,0]:null,
    visit(point,model){s.visits.push(model);Object.assign(p,{car:model,marketDemo:true})}};
  const game=s.game=KubachiCourtyardGames(ui);
  s.act=id=>game.act('fun:'+id);
  s.intent=(target,k,pick=0)=>{s.act('game:'+target.p.pid+':'+k);s.act('pick:'+pick)};
  s.receive=other=>{trip.state.peers=[copy(other.p)]};
  s.reply=(pick=0)=>{s.act('menu');s.act(pick===null?'no':'pick:'+pick)};
  s.draw=inspect=>{
    const actors=copy(trip.state.peers);
    const pose=q=>[q.x,q.z,q.a,q.action,q.argument,q.errandView,q.speed,q.footY];
    const poses=[p,...actors].map(pose);
    const undo=game.frame(actors);
    if(inspect){
      assert.equal(typeof undo,'function','expected a temporary render pose');
      const {eye,aim}=p.errandView;
      assert([...eye.toArray(),...aim.toArray()].every(Number.isFinite));
      world.scene.updateMatrixWorld(true);
      world.scene.traverse(n=>assert(n.matrixWorld.elements.every(Number.isFinite)));
      inspect(i?actors[0]:p,i?p:actors[0],s);
    }
    undo?.();
    assert.deepEqual([p,...actors].map(pose),poses,'render pose leaked into a network snapshot');
    assert.deepEqual(h,before,'a friendly game changed personal progress');
  };
  return s;
}
function pair(){
  const clock={now:Date.now()},a=actor(0,clock),b=actor(1,clock);
  const sync=()=>{a.receive(b);b.receive(a)};
  sync();
  const both=inspect=>{a.draw(inspect);b.draw(inspect)};
  function begin(k,pick=0,reply=0,delay=0){
    a.intent(b,k,pick);sync();b.draw();
    assert.equal(b.game.prompt()[0],'fun:menu');
    b.reply(reply);sync();a.draw();
    const go=a.p.spark?.go;
    assert(go>clock.now);
    clock.now+=delay;sync();b.draw();sync();a.draw();
    return go;
  }
  return {clock,a,b,sync,both,begin};
}
const titles=['Ведро воды','На поясах','Чьи ключи?'];
for(let k=0;k<3;k++)test(titles[k]+': all nine outcomes, props, recovery of poses and no double award',()=>{
  for(let x=0;x<3;x++)for(let y=0;y<3;y++){
    const {clock,a,b,both,begin}=pair();
    const go=begin(k,x,y);
    const outcomes=[a,b].map(s=>s.toasts.length);
    for(const frame of [0,340,830,1060,1740,2510,3680]){
      clock.now=go+frame;
      both((first,second,s)=>{
        if(frame===830&&k===0){
          const parts=s.world.scene.children;
          const water=parts.find(n=>n.isInstancedMesh);
          assert(water?.visible&&parts.some(n=>n.isGroup&&n.visible),'visible water and bucket');
          const v=new T.Matrix4();water.getMatrixAt(0,v);
          assert(Number.isFinite(v.elements[12])&&v.elements[0]>0);
          const moved=Math.hypot(second.x-2.4,second.z-.3);
          assert(y===1?moved<.01:moved>.55,'sidestep must follow the defender’s choice');
        }
        if(frame===830&&k===1)assert(Math.hypot(first.x-second.x,first.z-second.z)<1.05);
        if(k===2&&frame===1740)assert(s.world.scene.children.some(n=>n.isGroup&&n.visible),'physical keys');
      });
    }
    const [host,guest]=[a,b].map((s,i)=>{
      assert.equal(s.toasts.length,outcomes[i]+1,'result should appear exactly once');
      return s.toasts.at(-1);
    });
    if(!k)for(const text of [host,guest])assert.match(text,x===y?/цель/:/Мимо/);
    if(k===1){
      if(x===y)assert.match(host,/Одинаковый|Ничья/);
      else{
        const winner=(x+1)%3===y;
        assert.match(winner?host:guest,/тобой|победил[аи]?$/i);
        assert((winner?guest:host).includes(winner?a.p.name:b.p.name));
      }
    }
    if(k===2)assert.match(guest,x===y?/Точно|Нашлись/:/Мимо|Не угадал/);
    clock.now=go+4500;both();
    for(const s of [a,b]){
      assert(!s.p.spark);
      assert(!s.world.scene.children.some(n=>n.visible),'leftover props');
      assert.deepEqual(s.visits,[]);
    }
  }
});
test('Lezginka on both renderers, photo during the dance and voluntary exit',()=>{
  const {clock,a,b,sync,both,begin}=pair();
  const go=begin(3);clock.now=go+700;
  both((first,second,s)=>{
    assert.equal(first.action,'dance');assert.equal(second.action,'dance');
    assert.equal(s.game.prompt()[0],'fun:photo');
  });
  b.act('photo');assert.equal(b.go,'phCamera');
  a.p.speed=2;a.draw();sync();b.draw();
  assert(!a.p.spark&&!b.p.spark);
});
test('Decline is delivered, cannot reopen; an unanswered challenge expires',()=>{
  const {clock,a,b,sync,both}=pair();
  a.intent(b,2);sync();b.reply(null);sync();a.draw();
  assert(!a.p.spark);assert.match(a.toasts.at(-1),/другой раз|отклонил/);
  clock.now+=2600;sync();both();assert(!b.p.spark);assert(!b.game.prompt());
  a.intent(b,2);sync();clock.now+=25001;both();
  assert(!a.p.spark);assert(!b.game.prompt());
});
test('Crossed invitations resolve to one offer even when timestamps coincide',()=>{
  for(const late of [0,254]){
    const {clock,a,b,sync,both}=pair();
    b.intent(a,1);clock.now+=late;a.intent(b,0);sync();both();sync();both();
    const [winner,other]=late?[b,a]:[a,b];
    assert(winner.p.spark&&!other.p.spark);
    assert.equal(other.game.prompt()?.[0],'fun:menu');
    other.reply(1);sync();winner.draw();sync();other.draw();
    assert(winner.p.spark.go>clock.now);
  }
});
test('Invitations are limited by proximity, activity, server snapshots and the shared garage',()=>{
  for(const prop of [{x:12},{car:0},{inside:1},{ride:'car'},{action:'dance'}]){
    const {a,b,sync}=pair();Object.assign(b.p,prop);sync();a.intent(b,1);assert(!a.p.spark);
  }
  const {a,b,sync}=pair();
  a.garage=false;a.intent(b,4);assert(!a.p.spark);a.garage=true;
  a.intent(b,0);sync();b.act('menu');a.act('stop');sync();b.act('pick:1');assert(!b.p.spark);
});
test('Portrait framing at arm’s length and across the courtyard: both players remain in shot',t=>{
  const size=[globalThis.innerWidth,globalThis.innerHeight];
  t.after(()=>{for(const [n,k] of ['innerWidth','innerHeight'].entries()){
    if(size[n]===undefined)delete globalThis[k];else globalThis[k]=size[n];
  }});
  for(const [w,h] of [[320,668],[390,844]]){
    globalThis.innerWidth=w;globalThis.innerHeight=h;
    for(const d of [1.15,2.4,5.9])for(const [k,c] of [[0,0],[0,2],[1,0],[1,2],[2,0],[3,0]]){
      const {b,clock,both,begin,sync}=pair();
      b.p.x=d;b.p.z=0;sync();const go=begin(k,1,c);
      for(const time of [0,880,1740,3670]){
        clock.now=go+time;
        both((first,second,s)=>{
          const {eye,aim,fov}=s.p.errandView;
          const cam=new T.PerspectiveCamera(fov,w/h,.01,250);
          cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld(true);
          for(const p of [first,second])for(const [offset,y] of [[0,.02],[.21,1.37],[-.21,1.37],[0,1.86]]){
            const q=new T.Vector3(p.x+offset,p.footY+y,p.z).project(cam);
            assert(q.z>0&&q.z<1&&Math.abs(q.x)<.99&&Math.abs(q.y)<.85,
              'kind '+k+', '+d+' m at '+time+' ms on '+w+'px: '+q.toArray());
          }
        });
      }
    }
  }
});
test('Camera stays on the gate side of the action for either player order',()=>{
  for(const sign of [-1,1])for(const k of [0,1,2,3]){
    const {a,b,clock,both,begin,sync}=pair();
    const gate=a.outward=b.outward=-2.309788+Math.PI/2;
    b.p.x=-sign*1.2*Math.sin(gate);b.p.z=sign*1.2*Math.cos(gate);
    sync();
    const go=begin(k,0,k===3?0:1);
    for(const offset of [0,830,1740]){
      clock.now=go+offset;
      both((first,second,s)=>{
        const {eye,aim}=s.p.errandView;
        assert((eye.x-aim.x)*Math.cos(gate)+(eye.z-aim.z)*Math.sin(gate)>3.5,
          'camera clipped into the garage side of the courtyard');
      });
    }
  }
});
test('Car exchange: snapshots alone never grant a car, even with identical go times',()=>{
  const {clock,a,b,begin,both}=pair();
  const go=begin(4,0,0,1250);
  assert.equal(go,b.p.spark.go);clock.now=go+501;both();
  assert.deepEqual([a.p.car,b.p.car],[-1,-1]);
  for(const s of [a,b])s.trip.state.swapPass={at:s.p.spark.at-1,peer:s.p.spark.to,car:3,ready:go};
  both();assert.deepEqual([a.p.car,b.p.car],[-1,-1]);
  clock.now=go+22501;both();assert(!a.p.spark&&!b.p.spark);
});
test('Exchange aborts on cancellation after go, lost peer, blocked drive or changing rooms',()=>{
  for(const reason of ['cancel','out','drive','room','blocked']){
    const {clock,a,b,sync,both,begin}=pair();
    const go=begin(4,0,0,1250);clock.now=go-520;
    if(reason==='cancel')b.act('stop');
    if(reason==='out')b.p.x=13;
    if(reason==='drive')b.p.car=1;
    if(reason==='room')b.trip.state.room='other';
    if(reason==='blocked')b.blocked=true;
    b.draw();sync();both();sync();both();
    clock.now=go+500;both();
    assert.deepEqual([a.visits,b.visits],[[],[]]);
    assert(!a.p.spark&&!b.p.spark,reason);
  }
});

test('Trip API in PostgreSQL: 1250 ms lost go snapshot, one receipt per seat despite late sync, no wallet or cup credit',async t=>{
  const db=new PGlite();t.after(()=>db.close());
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  await schema(sql);
  const {a,b,clock}=pair();
  const members=[a,b];
  const api=(s,op,extra={})=>play(sql,{id:String(7293700000+members.indexOf(s)),name:s.p.name},
    {op,pose:{x:s.p.x,z:s.p.z,a:s.p.a,car:s.p.car,spark:copy(s.p.spark),seq:(s.seq=(s.seq||0)+1)},...extra});
  for(const s of members)await api(s,'load');
  const wallets=()=>sql`SELECT rev,state FROM kb_players ORDER BY uid`;
  const before=await wallets();
  const real=Date.now;
  clock.now=real();Date.now=()=>clock.now;
  t.after(()=>{Date.now=real});
  const open=await api(a,'tripOpen');
  const join=await api(b,'tripJoin',{invite:open.invite});
  for(const [i,s] of members.entries()){
    s.trip.state=i?join:open;s.p.pid=s.trip.state.me;
  }
  async function poll(s){
    const state=await api(s,'tripSync',{room:open.room,seat:s.p.pid});
    s.trip.state=state;
    assert(!state.peers.some(p=>p.swapPass),'a peer receipt leaked');
    s.draw();return state;
  }
  await poll(a);
  async function offer(){
    a.intent(b,4);await poll(a);
    const at=a.p.spark.at;
    await poll(b);
    assert.equal(b.game.prompt()?.[0],'fun:menu');
    b.reply();await poll(b);await poll(a);
    assert(a.p.spark?.go>clock.now);
    const go=a.p.spark.go;
    await poll(a);clock.now+=1250;
    await poll(b);
    assert.equal(b.p.spark?.go,go,'go time dropped in transport');
    await poll(b);await poll(a);
    assert(!a.trip.state.swapPass&&!b.trip.state.swapPass);
    return {go,at};
  }
  // Cancel before the deadline; a late poll may not recreate the transaction.
  const cancelled=await offer();
  b.act('stop');await poll(b);clock.now=cancelled.go+150;
  await poll(a);await poll(b);await poll(a);
  assert(!a.trip.state.swapPass&&!b.trip.state.swapPass);
  assert(!a.p.spark&&!b.p.spark);
  // This attempt commits. The second participant only polls *after* the
  // first has entered the other car and stopped transmitting the invitation.
  let rounds=0;
  for(const lag of [4800,10750]){
    rounds++;clock.now+=1500;
    const {go,at}=await offer();
    clock.now=go-1;await poll(a);assert(!a.trip.state.swapPass);
    clock.now=go+10;
    const first=(await poll(a)).swapPass;
    assert.deepEqual(first,{at,peer:b.p.pid,car:b.h.auto,ready:clock.now+450});
    clock.now=first.ready-1;await poll(a);assert.equal(a.p.car,-1);
    clock.now=first.ready+1;await poll(a);await poll(a);
    assert.equal(a.p.car,b.h.auto);assert.equal(b.p.car,-1);
    // Keep rendering on B while network snapshots are missing. A client
    // timeout used to discard B's valid ticket just after go + 10.5 seconds.
    for(;clock.now<go+lag;clock.now+=80)b.draw();
    clock.now=go+lag;
    assert(b.p.spark,'second seat stopped waiting before the receipt expired');
    const second=(await poll(b)).swapPass;
    assert.deepEqual(second,{at,peer:a.p.pid,car:a.h.auto,ready:first.ready});
    for(let n=0;n<3;n++)for(const s of members)await poll(s);
    assert.deepEqual(a.visits,Array(rounds).fill(b.h.auto));
    assert.deepEqual(b.visits,Array(rounds).fill(a.h.auto));
    clock.now=first.ready+12020;
    for(const s of members){
      Object.assign(s.p,{car:-1,marketDemo:false});
      assert(!(await poll(s)).swapPass);
    }
    await poll(a);
  }
  assert.deepEqual(await wallets(),before);
  for(const rows of [await sql`SELECT * FROM kb_cup`,await sql`SELECT * FROM kb_clan_credits`])assert.equal(rows.length,0);
});
