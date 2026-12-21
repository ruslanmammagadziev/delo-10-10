import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {identity,play,schema} from '../server/kubachi.mjs';
const live=process.argv.includes('live');
const db=live?null:new PGlite();
const sql=live?(await import('@neondatabase/serverless')).neon(process.env.DATABASE_URL):async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
function signed(id,name,age=0){
  const fields={auth_date:Math.floor(Date.now()/1000)-age,user:JSON.stringify({id,first_name:name})};
  const msg='8869150423:WebAppData\nauth_date='+fields.auth_date+'\nuser='+fields.user;
  return new URLSearchParams({...fields,signature:sign(null,Buffer.from(msg),privateKey).toString('base64url')}).toString();
}
const test=signed(123,'Тимур');
assert.throws(()=>identity(test));
assert.throws(()=>identity(test.replace('123','456'),publicKey));
assert.throws(()=>identity(signed(123,'Тимур',90000),publicKey));
assert.throws(()=>identity(test+'&user=123',publicKey));
const a=identity(test,publicKey),b=identity(signed(432,'Лейла'),publicKey),c=identity(signed(789,'Давуд'),publicKey);
const pose={x:98,z:1,a:0,model:1};
const call=(player,op,opts={})=>play(sql,player,{op,pose,...opts});
await schema(sql);
if(live)for(const p of [a,b,c])p.id='smoke_'+crypto.randomUUID();
try{
for(const p of [a,b,c])await call(p,'load');
const state={silver:900,bought:[0,1,5],circle:{order:true,bag:[1,0,0]},farm:{hidden:[1],paint:2,cash:34,paltar:true},wins:[]};
await call(a,'save',{rev:0,state});
assert.deepEqual((await call(a,'load')).state,state);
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
}finally{
  if(live){
    for(const p of [a,b,c]){
      await sql`DELETE FROM kb_rooms WHERE owner=${p.id}`;
      await sql`DELETE FROM kb_bonds WHERE a=${p.id} OR b=${p.id}`;
      await sql`DELETE FROM kb_players WHERE uid=${p.id}`;
    }
  }else await db.close();
}
console.log('OK · подпись Telegram, сохранение, конфликт ревизий, доступ, дружба, визит, движение, выход');
