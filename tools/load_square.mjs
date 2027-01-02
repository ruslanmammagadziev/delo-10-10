// Offline capacity probe against the game's SQL, with an isolated database.
// Pass --long for a moving session with repeated syncs and the compact directory used by the live client. PGlite serializes work in one process.
import {PGlite} from '@electric-sql/pglite';
import {play,schema} from '../server/kubachi.mjs';
import assert from 'node:assert/strict';
const db=new PGlite();
const query=async(parts,...args)=>(await db.query(parts.reduce((s,k,i)=>s+(i?'$'+i:'')+k,''),args)).rows;
const key=i=>String(i).padStart(24,'s');
const pose=i=>({x:(i%25)*19,z:Math.floor(i/25)*22,inside:0,a:1,car:i%2?-1:3,hero:1,look:0,speed:i%2?1:14,run:true,lift:0,ix:0,iz:0,kit:0,paint:0});
const real=Date.now,devices=process.argv.includes('--devices'),cycles=devices?10:process.argv.includes('--long')?120:1;
try{
  await schema(query);
  for(const n of devices?[5,10,25,50]:[100,300,500]){
    const cache=new Map();
    let saved=0,skips=0;
    const start=real();
    const rows=Array.from({length:n},(_,i)=>({id:'probe'+i,key:key(i),i,pose:devices?{...pose(i),x:(i%3)*350+Math.floor(i/3)*6}:pose(i)}));
    await query`INSERT INTO kb_social(uid,nick,code,pass)
      SELECT 'probe'||i,'Житель '||i,'test'||i,'pass'||i FROM generate_series(0,${n-1}::int) i ON CONFLICT DO NOTHING`;
    await query`INSERT INTO kb_live(uid,seat,slot,seq,seen,pose,named)
      SELECT id,key,i,1,${start},pose,true FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(id text,key text,i int,pose jsonb)
      ON CONFLICT(uid) DO UPDATE SET seen=excluded.seen,seq=1`;
    // Use one logical clock so waiting for the local single DB cannot expire peers.
    let tick=0;
    Date.now=()=>start+tick*500;
    const timings=[],began=performance.now();let total=0,max=0;
    for(;tick<cycles;tick++){
      let bytes=0,failed=0,limit=0;
      const t=performance.now();
      const times=await Promise.all(rows.map(async({id,key,i,pose})=>{
        try{
          pose.x+=.38;
          const old=cache.get(i);
          const tag=devices?tick%2&&old?old.tag:'':undefined;
          const data=await play(query,{id,name:'Житель '+i},{op:'live',action:'sync',directory:true,compact:true,pack:1,farTag:tag,seat:key,seq:2+tick,pose});
          assert.equal(data.count,n);
          if(data.farSame){
            assert(tag&&data.farSame===tag&&old.rows.length);
            saved+=Buffer.byteLength(JSON.stringify(old.rows))-tag.length;skips++;
          }else if(data.farTag)cache.set(i,{tag:data.farTag,rows:data.outlying});
          const distant=data.farSame?old.rows:data.outlying||[];
          assert.equal(new Set([...data.peers.map(u=>u.pid),...distant.map(u=>u[0])]).size,n-1);
          if(cycles>1&&i%10===tick%10){
            const village=await play(query,{id},{op:'commons',seat:key,action:'view'});
            assert.equal(village.balance,12000);
            bytes+=Buffer.byteLength(JSON.stringify(village));
          }
          bytes+=Buffer.byteLength(JSON.stringify(data));
        }catch(e){if(!failed++)console.log(e.message)}
        const ms=performance.now()-t;
        if(ms>=3000)limit++;
        return ms;
      }));
      Date.now=real;
      times.sort((a,b)=>a-b);
      timings.push(...times);max=Math.max(max,times.at(-1));total+=bytes;
      if(tick%10===0)console.log(JSON.stringify({tick,clients:n,failed,over3s:limit,bytesPerPlayer:Math.round(bytes/n),batchMs:Math.round(times.at(-1)),p95ms:Math.round(times[Math.floor(n*.95)])}));
      assert.equal(failed,0);
    }
    timings.sort((a,b)=>a-b);
    if(devices)assert(skips>0&&saved>0);
    console.log(JSON.stringify({n,cycles,skips,saved,updates:timings.length,clubReads:cycles>1?timings.length/10:0,bytes:total,maxMs:Math.round(max),p95:Math.round(timings[Math.floor(timings.length*.95)]),elapsed:Math.round(performance.now()-began)}));
  }
}finally{Date.now=real;await db.close()}