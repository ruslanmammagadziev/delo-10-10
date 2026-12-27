import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';

const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
let seq=0;
const pose=links=>({x:5,z:1,a:0,car:1,seq:++seq,links});
const call=(id,op,q)=>play(sql,{id,name:id},{op,...q});
const key='k'.repeat(24),other='l'.repeat(24);
const data=['v=0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel','a=ice-ufrag:12345',
  'a=fingerprint:sha-256 '+Array(32).fill('DE').join(':'),''].join('\r\n');
try{
  await schema(sql);
  const {room,me:a,invite}=await call('1','tripOpen',{pose:pose()});
  const {me:b}=await call('2','tripJoin',{pose:pose(),invite});
  const {me:c}=await call('3','tripJoin',{pose:pose(),invite});
  const offer={room,seat:a,peer:b,key,other};
  const answer={room,seat:b,peer:a,key:other,other:key};
  const sync=(id,seat,links)=>call(id,'tripSync',{room,pose:pose(links),seat});
  const signal=(id,q)=>call(id,'tripLink',q);
  await sync('1',a,[[b,key]]);
  assert.equal((await signal('1',{...offer,sdp:data})).allowed,false);
  const r=await sync('2',b,[[a,other]]);
  assert.equal(r.peers.find(p=>p.pid===a).direct,key);
  await assert.rejects(signal('1',{...offer,sdp:data+'m=audio 9 RTP/AVP 0'}),/invalid/);
  await assert.rejects(signal('1',{...offer,sdp:data+'a'.repeat(16385)}),/invalid/);
  assert.equal((await signal('1',{...offer,sdp:data})).allowed,true);
  assert.equal((await signal('3',answer)).allowed,false);
  assert.equal((await signal('2',{...answer,other:'z'.repeat(24)})).allowed,false);
  const fields=JSON.stringify(await sync('3',c));
  for(const value of [key,other,'fingerprint','ice-ufrag'])assert(!fields.includes(value));
  assert.equal((await signal('2',answer)).sdp,data);
  assert.equal((await signal('2',answer)).sdp,'');
  await signal('2',{...answer,sdp:data});
  await sync('1',a);
  assert.equal((await signal('1',offer)).allowed,false);
  await sync('1',a,[[b,key]]);
  await sql`UPDATE kb_direct SET expires=now()-interval '1 second'`;
  assert.equal((await signal('1',offer)).sdp,'');
  await call('4','tripOpen',{pose:pose()});
  assert.equal((await sql`SELECT * FROM kb_direct`).length,0);
  console.log('Data channels only, mutual opt-in, directed single-use delivery, third seat excluded, withdrawal and expiry passed');
}finally{await db.close()}
