import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {identity,play,schema} from '../server/kubachi.mjs';
const live=process.argv.includes('live');
const db=live?null:new PGlite();
const sql=live?(await import('@neondatabase/serverless')).neon(process.env.DATABASE_URL):async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
function signed(id,name,age=0,bot='8869150423'){
  const fields={auth_date:Math.floor(Date.now()/1000)-age,user:JSON.stringify({id,first_name:name})};
  const msg=bot+':WebAppData\nauth_date='+fields.auth_date+'\nuser='+fields.user;
  return new URLSearchParams({...fields,signature:sign(null,Buffer.from(msg),privateKey).toString('base64url')}).toString();
}
const test=signed(123,'Тимур');
assert.throws(()=>identity(test));
assert.throws(()=>identity(test.replace('123','456'),publicKey));
assert.throws(()=>identity(signed(123,'Тимур',90000),publicKey));
assert.throws(()=>identity(test+'&user=123',publicKey));
const a=identity(test,publicKey),b=identity(signed(432,'Лейла'),publicKey),c=identity(signed(789,'Давуд'),publicKey);
const migrated=identity(signed(123,'Тимур',0,'9177710562'),publicKey);
assert.throws(()=>identity(signed(123,'Тимур',0,'123456789'),publicKey));
assert.equal(migrated.id,a.id);assert.notEqual(migrated.botId,a.botId);
const pose={x:98,z:1,a:0,model:1};
const call=(player,op,opts={})=>play(sql,player,{op,pose,...opts});
await schema(sql);
if(live)for(const p of [a,b,c])p.id='smoke_'+crypto.randomUUID();
try{
for(const p of [a,b,c])await call(p,'load');
const state={silver:900,bought:[0,1,5],circle:{order:true,bag:[1,0,0]},farm:{hidden:[1],paint:2,cash:34,paltar:true},wins:[]};
await call(a,'save',{rev:0,state});
assert.deepEqual((await call(a,'load')).state,state);
if(!live)assert.deepEqual((await call(migrated,'load')).state,state);
assert.equal((await call(b,'load')).state,null);
await assert.rejects(call(a,'save',{rev:0,state}),/conflict/);
const {room,invite}=await call(a,'open');
await assert.rejects(call(c,'join',{room}),/closed/);
const visit=await call(b,'join',{invite});
assert.equal(visit.home.farm.paltar,true);assert(!('circle' in visit.home));assert.equal(visit.home.farm.paint,2);assert.deepEqual(visit.home.bought,[0,5]);
assert.ok(!('silver' in visit.home)&&!('cash' in visit.home.farm));
await assert.rejects(call(c,'join',{invite}),/closed/);
await assert.rejects(call(c,'sync',{room,mine:true}),/closed/);
await assert.rejects(call(b,'sync',{room,mine:true}),/closed/);
assert.equal((await call(a,'sync',{room,mine:true})).peer.name,b.name);
await call(a,'sync',{room,mine:true,pose:{...pose,act:'dance',x:99}});
assert.equal((await call(b,'sync',{room})).peer.act,'dance');
assert.equal((await call(b,'friends')).friends[0].room,room);
await call(b,'leave',{room});
await assert.rejects(call(c,'join',{invite}),/closed/);
await call(b,'join',{room});
await call(a,'leave',{room});
await assert.rejects(call(b,'sync',{room}),/closed/);
assert.equal((await call(a,'friends')).friends[0].nick,b.name);
const open=await call(a,'tripOpen');
const hop=(who,x,z,more={})=>call(who,'tripSync',{room:open.room,pose:{x,z,a:0},...more});
await assert.rejects(hop(b,0,0),/closed/);
await assert.rejects(call(b,'tripJoin',{invite:open.room}),/closed/);
const join=await call(b,'tripJoin',{invite:open.invite});
assert.equal(join.invite,undefined);assert.equal(join.peers[0].pid,open.me);
// The database should retain only the public station and clock, and only a
// passenger of this particular vehicle can observe it on their next poll.
if(!live){
  const car={x:10,z:2,a:0,car:7};
  const riding={x:10,z:2,a:0,car:-1,ride:open.me};
  const send=(who,pose)=>hop(who,10,2,{pose});
  const heard=async(pose=riding)=>(await send(b,pose)).peers[0].fm;
  const hornAt=Date.now();
  await send(a,{...car,hornAt});
  assert.equal((await send(b,car)).peers[0].hornAt,hornAt);
  assert.equal((await send(b,riding)).peers[0].hornAt,hornAt);
  for(const invalid of [{car:-1},{ride:join.me},{hornAt:1},{hornAt:'12'},{hornAt:Date.now()+5000}]){
    await send(a,{...car,hornAt,...invalid});
    assert.equal((await send(b,car)).peers[0].hornAt,undefined);
  }
  const fm={id:'dargin2',at:Date.now(),ms:32100,on:true};
  await send(a,{...car,fm:{...fm,url:'blob:unused',title:'не передавать',mode:'private.mp3'}});
  assert.equal(await heard(car),undefined);
  assert.equal(await heard({...riding,ride:join.me}),undefined);
  assert.deepEqual(await heard(),fm);
  for(const id of ['fm1','fm99','fm100','fm101','fm124']){
    const news={id,on:true,ms:530,at:Date.now(),mode:id==='fm1'?'news':'air'};
    await send(a,{...car,fm:news});
    assert.equal(await heard(car),undefined);
    assert.deepEqual(await heard(),news);
  }
  for(const id of ['fm0','fm007','fm125','fm-1','fm/1','fm1.mp3']){
    await send(a,{...car,fm:{...fm,id,ms:150}});
    assert.equal(await heard(),undefined);
  }
  await send(a,{...car,fm:{...fm,id:'fm1',ms:90000}});
  assert.equal(await heard(),undefined);
  const paused={...fm,on:false,ms:55101,at:Date.now(),mode:'music'};
  await send(a,{...car,fm:paused});
  assert.deepEqual(await heard(),paused);
  // The next pose clears stale metadata, including after a switch to a
  // local playlist item or exit. Never accept private sources or old URLs.
  for(const fields of [{},{id:'wedding'},{id:'my.mp3'},{ms:172000},{ms:-3},{at:42},{on:'yes'}]){
    await send(a,{...car,fm:Object.keys(fields).length?{...fm,...fields}:undefined});
    assert.equal(await heard(),undefined);
  }
  for(const key of ['ridge','valley','night']){
    await send(a,{...car,fm:{...fm,id:key,at:Date.now()}});
    assert.equal(await heard(),undefined);
  }
  for(const key of ['glaza','vkus','osen','druzey','makhachkala','postoy','dym','sax','nebo']){
    await send(a,{...car,fm:{...fm,id:key,at:Date.now()}});
    assert.equal((await heard()).id,key);
  }
  for(const [id,ms] of Object.entries({nezhnost:157440,disco:288287,gory:176875,lezginka:226508,cvetok:228180,malboro:122776,
    milashka:220343,noch:168750,dila:255884,brodyaga:245368,akushinka:272945,maymun:271830})){
    const lastFrame={...paused,id,ms,at:Date.now()};
    await send(a,{...car,fm:lastFrame});
    assert.deepEqual(await heard(),lastFrame);
    await send(a,{...car,fm:{...lastFrame,ms:ms+1}});
    assert.equal(await heard(),undefined);
  }
  await send(a,{...car,car:-1,fm});
  assert.equal(await heard(),undefined);
  await send(a,{...car,ride:join.me,fm});
  assert.equal(await heard(),undefined);
}
const cafe={ix:0,iz:0,table:1,drink:2,round:3,reply:1,sip:2.35};
const coffee=fields=>hop(a,26,54,{pose:{x:26,z:54,a:.3,inside:10,cafe:{...cafe,...fields}}});
await coffee({price:1,score:100});
assert.deepEqual((await hop(b,26,54)).peers[0].cafe,cafe);
await assert.rejects(coffee({table:3}),/invalid/);
await assert.rejects(coffee({drink:4}),/invalid/);
await assert.rejects(coffee({ix:123}),/invalid/);
await coffee({table:0,ix:1.2,iz:-1.4});
const standing=(await hop(b,26,54)).peers[0].cafe;
assert.equal(standing.ix,1.2);assert.equal(standing.iz,-1.4);assert(!standing.sip);
await hop(a,26,54);
assert(!('cafe' in (await hop(b,26,54)).peers[0]));
assert.equal((await hop(a,-18,8,{stage:2})).stage,0);
assert.equal((await hop(a,-18,8,{stage:1,cargo:1})).stage,1);
assert.equal((await hop(b,-13,20,{stage:2,cargo:2})).cargo,1);
if(!live){
  const drive=x=>hop(b,x,8,{pose:{x,z:8,a:0,car:0}});
  assert.equal((await drive(-15)).freight,0);
  assert.equal((await drive(-140)).freight,0,'map jump is not mileage');
  await new Promise(resolve=>setTimeout(resolve,150));
  const meters=(await drive(-146)).freight;
  assert(meters>5&&meters<7);
  assert.equal((await hop(a,-18,8)).freight,meters,'room shares the passenger delivery');
}
assert.equal((await hop(b,-175,8,{cargo:3})).cargo,3);
for(const [stage,x,z] of [[3,101,94],[4,105,105],[5,-12,17],[6,-6,-1]])
  assert.equal((await hop(b,x,z,{stage})).stage,stage);
const dance=who=>hop(who,-6,-1,{stage:7,pose:{x:-6,z:-1,a:0,action:'dance'}});
assert.equal((await dance(b)).stage,6);assert.equal((await dance(a)).stage,7);
const final=await hop(b,-6,-1,{stage:8,ending:'cover'});
assert.equal(final.stage,8);
assert.equal((await hop(a,-6,-1,{stage:8,ending:'joke'})).ending,'cover');
if(!live){
  const poseAtYard={x:-6,z:-1,a:0};
  const readPose=async fields=>{
    await hop(a,-6,-1,{pose:{...poseAtYard,...fields}});
    return (await hop(b,-6,-1)).peers[0];
  };
  const driven=await readPose({car:3,velocity:[-8,26],stolen:true,disabled:true,livery:2,
    patrol:{level:5,hidden:37,units:[]}});
  assert.deepEqual(driven.velocity,[-8,22]);
  assert(driven.stolen&&driven.disabled&&driven.livery===2);
  assert.equal(driven.patrol.hidden,37);
  const onFootPose=await readPose({car:-1,velocity:[24,9],shoulder:[.1,-1,.6]});
  assert.deepEqual(onFootPose.velocity,[13,0]);
  assert.deepEqual(onFootPose.shoulder,[.1,-1,.6]);
  assert(!onFootPose.disabled&&!onFootPose.stolen&&!onFootPose.livery&&!onFootPose.patrol);
  const reset=await readPose({offer:join.me});
  assert(!reset.shoulder&&!reset.velocity);
  assert.equal(reset.offer,join.me);
  assert.equal((await readPose({pass:join.me})).pass,join.me);
  const illustrated=await readPose({look:5,hero:5,action:'dance',dancePick:2});
  assert.equal(illustrated.hero,5);assert.equal(illustrated.dancePick,2);
  assert.equal((await readPose({hero:91})).hero,0);
  const named=await readPose({hero:2,heroName:'Магомед-Али',name:'Чужой аккаунт'});
  assert.equal(named.name,a.name);assert.equal(named.heroName,'Магомед-Али');
  for(const heroName of ['<b>Имя</b>','Я'.repeat(25),'',123,'Имя\u202E']){
    assert.equal((await readPose({hero:2,heroName})).heroName,undefined);
  }
  assert.equal((await readPose({heroName:'Без героя'})).heroName,undefined);
  const reaction=[.36,1,true,true];
  assert.deepEqual((await readPose({reaction})).reaction,reaction);
  const remoteCar=await readPose({car:0,travelSpeed:10,reaction});
  assert.equal(remoteCar.travelSpeed,10);assert.equal(remoteCar.reaction,undefined);
  assert.equal((await readPose({reaction:[-1,5,true,true]})).reaction,undefined);
  const accepted=await readPose({action:'dance',duet:join.me});
  assert.equal(accepted.travelSpeed,undefined);
  assert.equal(accepted.heroName,undefined);
  assert.equal(accepted.duet,join.me);assert(!accepted.offer&&!accepted.pass);
  assert.equal((await readPose({action:'dance',duet:'guest5'})).duet,'guest5');
  for(const bad of [{},{offer:'bad'},{action:'dance',duet:'guest7'},
    {duet:join.me},{offer:join.me,x:0},{offer:join.me,inside:4},{offer:join.me,car:3}]){
    const other=await readPose(bad);assert(!other.duet&&!other.offer&&!other.pass);
  }
  const prank={kind:2,at:36,pass:true},reply={at:36,choice:2};
  assert.deepEqual((await readPose({action:'dance',prank})).prank,prank);
  assert.deepEqual((await readPose({action:'dance',reply})).reply,reply);
  for(const fields of [{},{action:'dance',x:0,prank,reply},{action:'dance',prank:{kind:9,at:2},reply:{at:-9,choice:1}},{prank,reply}]){
    const idle=await readPose(fields);assert(!idle.prank&&!idle.reply);
  }
  const walker={x:-13.5,z:23.3,a:0,car:-1,walk:[3.347,.497]};
  await hop(a,-6,-1,{pose:walker});
  assert.deepEqual((await hop(b,-6,-1)).peers[0].walk,[3.35,.5]);
  for(const invalid of [{car:1},{inside:1},{walk:[NaN,0]},{walk:[5,-1]},{walk:[5]},{walk:[2,320]}])
    await assert.rejects(hop(a,-6,-1,{pose:{...walker,...invalid}}),/invalid/);
  const airborne={x:-6,z:-1,a:0,car:11,flight:[1.116,.216,-.173]};
  await hop(a,-6,-1,{pose:airborne});
  assert.equal((await hop(b,-6,-1)).peers[0].car,11);
  assert.equal((await hop(b,-6,-1)).peers[0].walk,undefined);
  assert.deepEqual((await hop(b,-6,-1)).peers[0].flight,[1.12,.22,-.17]);
  for(const invalid of [{car:-1},{inside:7},{flight:[2,3,0]},{flight:[-1,0,0]},{flight:[2,0,NaN]},{flight:[2,0]},{flight:'bad'}])
    await assert.rejects(hop(a,-6,-1,{pose:{...airborne,...invalid}}),/invalid/);
  await hop(a,-6,-1);
  assert.equal((await hop(b,-6,-1)).peers[0].flight,undefined);
  const guest=n=>({id:'extra-'+n,name:'Игрок '+n});
  await call(c,'tripJoin',{invite:open.invite});
  const fourth=await call(guest(4),'tripJoin',{invite:open.invite});
  assert.equal(fourth.peers.length,3);
  await assert.rejects(call(guest(5),'tripJoin',{invite:open.invite}),/closed/);
  assert.equal((await call(b,'tripJoin',{invite:open.invite})).me,join.me);
  await assert.rejects(call(c,'tripSync',{room:open.room,pose:{x:Infinity,z:0,a:0}}),/invalid/);
  assert(!JSON.stringify(fourth.peers).includes('extra-'));
}
await call(b,'tripLeave',{room:open.room});
await assert.rejects(hop(b,0,0),/closed/);
await call(a,'tripLeave',{room:open.room});
await assert.rejects(call(c,'tripJoin',{invite:open.invite}),/closed/);
}finally{
  if(live){
    for(const p of [a,b,c]){
      await sql`DELETE FROM kb_trips WHERE owner=${p.id}`;
      await sql`DELETE FROM kb_rooms WHERE owner=${p.id}`;
      await sql`DELETE FROM kb_bonds WHERE a=${p.id} OR b=${p.id}`;
      await sql`DELETE FROM kb_players WHERE uid=${p.id}`;
    }
  }else await db.close();
}
console.log('OK · подпись Telegram, сохранение, конфликт ревизий, доступ, дружба, визит, движение, выход, общие задания, парная лезгинка');
