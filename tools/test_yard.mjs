import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {play,schema} from '../server/kubachi.mjs';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Leave the first yard open on a slow connection, then follow a different invite.
// The second room has no prior edits (yardRev=0) to trigger a background refresh.
const ui={window:{}};
runInNewContext(readFileSync(new URL('../js/village/yard.js',import.meta.url),'utf8'),ui);
for(const late of [false,true]){
  const p={},pending=new Map(),trip={state:{room:'previous'}};
  const cloud={ready:true,api:(_,q)=>new Promise(resolve=>pending.set(q.room,resolve))};
  let locked=false;
  const el={dataset:{},setAttribute(){locked=true},removeAttribute(){locked=false}};
  let panel='yard';
  const yard=ui.window.KubachiYard({cloud,trip,p,el,b:()=>'',blocked:()=>false,opened:()=>panel,panel:()=>{}});
  const previous=yard.open();
  trip.state={room:'next',yardRev:0};
  const next=yard.open();
  assert.equal(pending.size,2,'A slow reply cannot prevent opening a new courtyard');
  panel='';
  const finish=key=>pending.get(key)({rev:key==='previous'?50:1,now:Date.now(),works:{},pets:[],owner:key});
  if(!late){finish('previous');await previous;assert(locked)}
  finish('next');await next;
  if(late){finish('previous');await previous}
  assert(!locked);assert.equal(p.shared.owner,'next');
}
console.log('Delayed courtyard responses isolated across invites in either order');
const db=new PGlite(),sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const clock=Date.now;let t=clock();
Date.now=()=>t;
const pose={x:-390,z:65,a:1,car:-1};
let room;
const req=(id,op,opt={})=>play(sql,{id,name:'Игрок '+id},{op,room,pose,...opt});
const read=id=>req(id,'yard');
let d;
async function step(id,cmd,arg,ok=true){
  const res=await req(id,'yard',{cmd,arg,rev:d.rev});
  if(ok){
    assert(!res.error,cmd+' '+res.error);
    assert.equal(res.rev,d.rev+1);
  }else{assert(res.error,cmd);assert.equal(res.rev,d.rev)}
  return d=res;
}
try{
  await schema(sql);
  const a=await req('a','tripOpen');room=a.room;
  const b=await req('b','tripJoin',{invite:a.invite});
  await assert.rejects(read('x'),/closed/);
  d=await read('a');assert.equal(d.cash,760);
  await step('a','build',{key:'loft'},false);
  const race=await Promise.all(['a','b'].map(id=>req(id,'yard',{cmd:'build',arg:{key:'porch',blue:true},rev:0})));
  assert.equal(race.filter(q=>!q.error).length,1);
  d=await read('a');assert.equal(d.cash,670);
  await step('b','work',{i:1});await step('a','work',{i:2});
  assert.equal(d.works.porch,2);assert.equal(d.cash,710);
  assert.equal((await req('b','tripSync')).yardRev,d.rev);
  assert(!JSON.stringify(d).includes(room));
  for(const key of ['well','garden','loft','terrace']){
    await step('b','build',{key});await step('a','work',{i:1});await step('b','work',{i:2});
  }
  for(const i of [0,1]){
    await step('a','plant',{i,red:i===1});await step('b','water',{i});
    await step('a','pick',{i},false);t+=15000;await step('a','pick',{i});
    for(let j=0;j<4;j++)await step('b','sell',{i});
  }
  assert.equal(d.harvest,8);
  for(const [i,name] of ['Роза','Луна','Рыжая'].entries()){
    await step('a','pet',{i,name});await step('a','feed',{i},false);
    const [x,z]=[[-383.6,64.83],[-381.9,62.3],[-382.13,63.86]][i];
    for(const id of ['a','b'])await req(id,'tripSync',{pose:{...pose,x,z}});
    await step('a','feed',{i});
    await step('b','drink',{i},false);
    await step('b','stroke',{i});assert.equal(d.pets[i].bond,1);
    t+=24100;
    for(const id of ['a','b'])await req(id,'tripSync',{pose:{...pose,x,z}});
    if(i)await step('a','collect',{i});
    else{
      const prior=d.bin.milk;
      await step('a','collect',{i},false);
      await step('a','milk',{i,level:1},false);
      await step('a','milk',{i,level:0});
      await step('b','milk',{i,level:1},false);
      t+=2100;
      await step('b','milk',{i,level:1});assert.equal(d.bin.milk,prior);
      t+=2100;
      const results=await Promise.all(['a','b'].map(id=>req(id,'yard',{cmd:'milk',arg:{i,level:2},rev:d.rev})));
      assert.equal(results.filter(r=>!r.error).length,1);
      d=await read('b');assert.equal(d.bin.milk,prior+2);
      await step('a','milk',{i,level:2},false);
    }
    await step('a','collect',{i},false);
    for(const id of ['a','b'])await req(id,'tripSync');
    if(i===1)assert.equal(d.pets[1].shorn,t);
    for(let j=0;j<2;j++)await step('b','sell',{i:i+2});
  }
  await step('b','cook',{i:0});await step('a','toast',{i:1});await step('a','reply',{i:0},false);
  await step('b','reply',{i:2});assert.equal(d.table.tip,85);await step('a','reply',{i:1},false);
  await step('a','build',{key:'lodge'});await step('b','work',{i:1});await step('a','work',{i:2});
  await step('a','rent');await step('b','rent',{},false);
  console.log('Shared yard CAS, membership, six buildings, crops, animal care, meals and rent OK');
  for(const id of ['a','b'])await req(id,'tripSync');
  const ids={[a.me]:'a',[b.me]:'b'};
  for(const n of [2,4]){
    if(n===4)for(const id of ['c','d'])ids[(await req(id,'tripJoin',{invite:a.invite})).me]=id;
    await step('a','start',{kind:'bones'});
    for(const id of Object.values(ids).slice(1))await step(id,'join');
    await step('a','begin');assert.equal(d.game.hand.length,n===2?7:5);
    assert(!('deck' in d.game)&&!('hands' in d.game));
    await step('b','tile',{i:0},false);
    for(let iter=0;iter<95&&d.game.phase==='play';iter++){
      const id=ids[d.game.turn],{game:g}=await read(id);
      const j=g.hand.findIndex(q=>!g.board.length||q.includes(g.board[0][0])||q.includes(g.board.at(-1)[1]));
      if(j===-1)await step(id,g.stock?'draw':'pass');
      else await step(id,'tile',{i:j,right:!!g.board.length&&!g.hand[j].includes(g.board[0][0])});
      const board=d.game.board;for(let k=1;k<board.length;k++)assert.equal(board[k-1][1],board[k][0]);
      assert.equal(Object.values(d.game.sizes).reduce((a,b)=>a+b,0)+d.game.stock+board.length,28);
    }
    assert.equal(d.game.phase,'done');console.log(n,'player dominoes complete');
  }
  for(const mistakes of [3,1,0]){
    await step('a','start',{kind:'silver'});await step('b','join');await step('a','begin');
    await step('a','signal',{i:0},false);
    let wrong=mistakes;
    for(const [j,[x,z]] of [[-9,13],[-445,-924],[101,92]].entries()){
      for(const id of ['a','b'])await req(id,'tripSync',{pose:{...pose,x,z}});
      const lead=j%2?'b':'a',other=j%2?'a':'b';
      while(d.game.phase==='play'&&d.game.step===j){
        const {clue}= (await read(lead)).game;
        assert.equal((await read(other)).game.clue,undefined);
        await step(lead,'signal',{i:clue});
        await step(other,'cache',{i:wrong-->0?(clue+1)%3:clue});
      }
    }
    if(mistakes<3){
      await step('a','decide',{i:0});assert.deepEqual((await read('b')).game.votes,{});await step('b','decide',{i:mistakes});
      assert.equal(d.game.ending,mistakes===1?2:0);
    }
    assert.equal(d.game.phase,'done');
  }
  assert.equal(d.jobs,2);
  const before=d.cash;
  await step('a','furnish',{i:1,value:0},false);
  await step('b','furnish',{i:1,value:4},false);
  const simultaneous=await Promise.all(['a','b'].map(id=>req(id,'yard',{cmd:'furnish',arg:{i:1,value:2},rev:d.rev})));
  assert.equal(simultaneous.filter(r=>!r.error).length,1);
  d=await read('b');assert.equal(d.cash,before-100);assert.equal(d.decor[1],2);
  await step('a','furnish',{i:1,value:0});
  await step('b','furnish',{i:1,value:3});
  assert.equal((await read('a')).decor[1],3);assert.equal(d.cash,before-100);
  await req('a','tripSync',{pose:{...pose,inside:21,roomPos:[-6.28,-12.27]}});
  const pal=(await req('b','tripSync')).peers.find(p=>p.host);
  assert.equal(pal.inside,21);assert.deepEqual(pal.roomPos,[-6.28,-12.27]);
  const switchCash=d.cash;
  const shade={i:6,key:'closed',on:true};
  await step('b','roomSwitch',shade,false); // Outside in the yard
  for(const arg of [{...shade,i:8},{...shade,key:'cash'},{...shade,i:1},{...shade,on:1}])
    await step('a','roomSwitch',arg,false);
  await step('a','roomSwitch',{...shade,i:0});
  assert.equal((await read('b')).roomSettings[0].closed,true);
  await step('a','roomSwitch',{...shade,i:0,on:false});
  assert.equal((await read('b')).roomSettings[0].closed,false);
  const oldRev=d.rev;
  await step('a','roomSwitch',shade);
  assert.deepEqual((await read('b')).roomSettings[6],{closed:true});
  await req('b','tripSync',{pose:{...pose,inside:21,roomPos:[-5,-9.6]}});
  const dark={i:6,key:'dark',on:true};
  const retry=await req('b','yard',{cmd:'roomSwitch',rev:oldRev,arg:dark});
  assert(retry.conflict&&retry.roomSettings[6].closed);
  await step('b','roomSwitch',dark);
  assert.deepEqual((await read('a')).roomSettings[6],{closed:true,dark:true});
  assert.equal(d.cash,switchCash);assert(!d.roomSettings[3]);
  await req('b','tripSync');
  console.log('Room lights, curtain state, permissions and concurrent changes OK');
  await step('a','plant',{i:0});
  await req('a','tripSync',{pose:{...pose,x:-381.9,z:62.3}});
  await step('a','feed',{i:1});
  assert(!('by' in d.beds[0])&&!('care' in d.pets[1]));
  // Both visitors see the same garden. Pay only on first placement,
  // including if two clients request the same thing at the same revision.
  await step('b','orchard',{i:-1,on:true},false);
  await step('b','orchard',{i:2,on:'yes'},false);
  const balance=d.cash;
  const orders=await Promise.all(['a','b'].map(id=>req(id,'yard',{cmd:'orchard',arg:{i:1,on:true},rev:d.rev})));
  assert.equal(orders.filter(r=>!r.error).length,1);
  d=await read('b');assert.equal(d.cash,balance-120);assert(d.orchard.samovar);
  await step('a','orchard',{i:1,on:false});
  await step('b','orchard',{i:1,on:true});
  assert.equal((await read('a')).cash,balance-120);
  const seat={...pose,x:-373.51,z:64.56,orchardSeat:1,teaAt:t};
  await req('a','tripSync',{pose:seat});
  assert.equal((await req('b','tripSync')).peers.find(p=>p.host).orchardSeat,1);
  assert.equal((await req('b','tripSync')).peers.find(p=>p.host).teaAt,t);
  for(const next of [{...pose,orchardSeat:1},{...seat,orchardSeat:5},pose]){
    await req('a','tripSync',{pose:next});
    assert(!(await req('b','tripSync')).peers.find(p=>p.host).orchardSeat);
  }
  const well={...pose,x:-386.27,z:60.64,wellLid:1,drawAt:t};
  await req('a','tripSync',{pose:well});
  assert.equal((await req('b','tripSync')).peers.find(p=>p.host).drawAt,t);
  await req('a','tripSync',{pose:{...well,drawAt:0,bucketFull:1}});
  const peer=(await req('b','tripSync')).peers.find(p=>p.host);
  assert.equal(peer.bucketFull,1);assert(!peer.drawAt);
  await req('a','tripSync',{pose:{...pose,wellLid:1,drawAt:t,bucketFull:1}});
  const away=(await req('b','tripSync')).peers.find(p=>p.host);
  assert(!away.bucketFull&&!away.drawAt&&!away.wellLid);
  const garden={...pose,x:-372.424,z:64.253},market={...pose,x:-8.72,z:13.44};
  const move=(id,pose)=>req(id,'tripSync',{pose});
  const harvest=(id,op,i=0,kind=0,ok=true)=>step(id,'fruit',{op,i,kind},ok);
  await harvest('a','old',0,0,false);
  for(const id of ['a','b'])await move(id,garden);
  const cash=d.cash;
  await harvest('a','plant',-1,0,false);
  await harvest('a','plant',0,-1,false);
  await harvest('a','plant');await harvest('b','plant',0,0,false);
  const tree={...pose,x:-374.63,z:63.48};
  await move('b',tree);await harvest('b','water',0,0,false);
  await step('b','fill',{start:t-4600},false);
  const start=t;
  await move('b',{...well,drawAt:start});await step('b','fill',{start},false);
  t+=4500;
  await step('b','fill',{start});assert.equal(d.pails[b.me],3);
  await step('b','fill',{start},false);
  await move('a',tree);await harvest('a','water',0,0,false);
  await move('b',garden);await harvest('b','water',0,0,false);
  await move('b',{...pose,x:-381.9,z:62.3});
  await step('b','drink',{i:1});await step('b','drink',{i:1},false);
  assert.equal(d.pails[b.me],2);
  await move('b',tree);await harvest('b','water');
  assert.equal(d.pails[b.me],1);
  await harvest('b','water',0,0,false);
  assert.equal(d.pails[b.me],1);await harvest('a','pick',0,0,false);
  await harvest('b','old');await harvest('a','old',0,0,false);
  await harvest('a','sell',0,0,false);
  t+=30100;
  for(const id of ['a','b'])await move(id,garden);
  const raceAction=async op=>{
    const results=await Promise.all(['a','b'].map(id=>req(id,'yard',{cmd:'fruit',arg:{op,i:0},rev:d.rev})));
    assert.equal(results.filter(r=>!r.error).length,1,op+' must settle once');
    d=await read('a');
  };
  await raceAction('pick');
  assert.deepEqual(d.grove.basket,[9,0,0]);
  for(const id of ['a','b'])await move(id,market);
  await raceAction('sell');assert.equal(d.cash,cash+108);assert.deepEqual(d.grove.basket,[0,0,0]);
  await harvest('a','sell',0,0,false);
  for(const id of ['a','b'])await move(id,garden);
  await raceAction('install');await harvest('b','fire');await harvest('a','turn',0,0,false);
  t+=7110;await harvest('a','turn');await harvest('a','serve',0,0,false);
  t+=7050;await raceAction('serve');assert.equal(d.grove.portions,4);
  await harvest('b','eat',0,0,false);
  for(const id of ['a','b']){await move(id,{...seat,teaAt:0});await harvest(id,'eat')}
  assert.equal(d.grove.portions,2);assert.equal(d.cash,cash+108-120-36);
  console.log('Shared garden · 2 players, maturation, one sale, barbecue and well sync OK');
  const old=room;room=(await req('a','tripOpen')).room;
  const fresh=await read('a');
  assert.deepEqual(fresh.roomSettings[6],{closed:true,dark:true});
  assert(fresh.orchard.samovar);assert(fresh.grove.grill&&fresh.grove.trees[0].mature&&fresh.grove.portions===2);
  assert.equal(fresh.cash,d.cash);assert(!fresh.game&&!fresh.table);assert.equal(fresh.cups,2);
  assert(!fresh.pails,'Buckets must not leak into another party');
  assert.equal(fresh.pets[0].name,'Роза');assert.equal(fresh.decor[1],3);
  d=fresh;
  const stock=d.bin.greens;
  await step('a','water',{i:0});t+=17000;await step('a','pick',{i:0});
  assert.equal(d.bin.greens,stock+3,'A new room is not a second participant');
  await assert.rejects(req('b','yard',{room:old}),/closed/);
  assert.equal((await req('b','yard',{room:(await req('b','tripOpen')).room})).cash,760);
  console.log('Silver clues, routing, split vote, failures, persistence across trips and private household isolation OK');
}finally{Date.now=clock;await db.close()}
