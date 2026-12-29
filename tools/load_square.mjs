// Offline capacity probe against the game's SQL, with an isolated database.
// One heartbeat per client in a burst. PGlite serializes work in one process.
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import assert from 'node:assert/strict';
const db=new PGlite();
const query=async(parts,...args)=>(await db.query(parts.reduce((s,k,i)=>s+(i?'$'+i:'')+k,''),args)).rows;
const key=i=>String(i).padStart(24,'s');
const pose=i=>({x:(i%25)*19,z:Math.floor(i/25)*22,inside:0,a:1,car:i%2?-1:3,hero:1,look:0,speed:i%2?1:14,run:true,lift:0,ix:0,iz:0,kit:0,paint:0});
const real=Date.now;
try{
  await schema(query);
  for(const n of [100,300,500]){
    const start=real();
    const rows=Array.from({length:n},(_,i)=>({id:'probe'+i,key:key(i),i,pose:pose(i)}));
    await query`INSERT INTO kb_social(uid,nick,code,pass)
      SELECT 'probe'||i,'Житель '||i,'test'||i,'pass'||i FROM generate_series(0,${n-1}::int) i ON CONFLICT DO NOTHING`;
    await query`INSERT INTO kb_live(uid,seat,slot,seq,seen,pose,named)
      SELECT id,key,i,1,${start},pose,true FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(id text,key text,i int,pose jsonb)
      ON CONFLICT(uid) DO UPDATE SET seen=excluded.seen,seq=1`;
    // Use one logical tick so waiting for the local single DB cannot expire peers.
    Date.now=()=>start;
    let bytes=0,failed=0,limit=0;
    const t=performance.now();
    const times=await Promise.all(rows.map(async({id,key,i,pose})=>{
      try{
        const data=await play(query,{id,name:'Житель '+i},{op:'live',action:'sync',directory:true,compact:true,seat:key,seq:2,pose});
        assert.equal(data.count,n);assert.equal(new Set(data.peers.map(u=>u.pid)).size,n-1);
        bytes+=Buffer.byteLength(JSON.stringify(data));
      }catch(e){if(!failed++)console.log(e.message)}
      const ms=performance.now()-t;
      if(ms>=3000)limit++;
      return ms;
    }));
    Date.now=real;
    times.sort((a,b)=>a-b);
    console.log(JSON.stringify({clients:n,failed,over3s:limit,bytesPerPlayer:Math.round(bytes/n),batchMs:Math.round(times.at(-1)),p95ms:Math.round(times[Math.floor(n*.95)])}));
    assert.equal(failed,0);
  }
}finally{Date.now=real;await db.close()}