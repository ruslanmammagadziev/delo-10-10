// Collect heartbeats that hit one warm function together. A single statement
// orders movement by sequence and reads the village at the same snapshot.
// Nothing survives a batch except the pending queue for this database handle.
const queues=new WeakMap();
export function frame(sql,request){
  return new Promise((resolve,reject)=>{
    let batch=queues.get(sql);
    if(!batch){
      batch=[];queues.set(sql,batch);
      setTimeout(()=>{
        queues.delete(sql);
        flush(sql,batch).catch(e=>{for(const job of batch)job.reject(e)});
      },14);
    }
    batch.push({request,resolve,reject});
  });
}
async function flush(sql,batch){
  const requests=batch.map(j=>j.request),now=Math.max(...requests.map(r=>r.now));
  const [state]=await sql`WITH input AS (
    SELECT DISTINCT ON (uid) uid,seat,seq,pose,ms FROM jsonb_to_recordset(${JSON.stringify(requests.map(r=>({
      uid:r.id,seat:r.seat,seq:r.seq,ms:r.now,pose:r.pose
    })))}::jsonb) AS i(uid text,seat text,seq bigint,pose jsonb,ms bigint)
    ORDER BY uid,seq DESC
  ), moved AS (
    UPDATE kb_live l SET seq=i.seq,pose=i.pose,seen=greatest(l.seen,i.ms)
      FROM input i JOIN kb_social s ON i.uid=s.uid
      WHERE l.uid=i.uid AND l.seat=i.seat AND l.slot IS NOT NULL AND l.seen>i.ms-60000
      AND l.seq<i.seq AND s.policy IN ('ask','open') RETURNING l.*
  ), visitors AS (
    SELECT l.uid,l.seat,l.slot,l.named,l.handle,l.seq,l.seen,l.pose,l.taken,false AS moved,CASE WHEN l.list_visit THEN l.debut END AS debut
      FROM kb_live l WHERE l.slot IS NOT NULL AND l.seen>${now-60000}
      AND NOT EXISTS(SELECT 1 FROM moved m WHERE l.uid=m.uid)
    UNION ALL SELECT uid,seat,slot,named,handle,seq,seen,pose,taken,true,CASE WHEN list_visit THEN debut END FROM moved
  ) SELECT
    (SELECT jsonb_agg(v ORDER BY v.slot) FROM (
       SELECT t.*,s.policy,g.room AS hub,g.players->t.uid->>'pid' AS party_pid,s.code,CASE WHEN t.named THEN s.nick END AS first FROM visitors t JOIN kb_social s USING(uid)
       LEFT JOIN kb_trips g ON g.room=s.hub AND g.village AND g.expires>now() AND g.players ? t.uid
    ) v) AS visitors,
    (SELECT jsonb_agg(b) FROM kb_live_blocks b WHERE b.actor IN (SELECT uid FROM input) OR b.subject IN (SELECT uid FROM input)) AS blocks,
    (SELECT jsonb_agg(f) FROM kb_pals f WHERE f.status='friend' AND (a IN (SELECT uid FROM input) OR b IN (SELECT uid FROM input))) AS friends,
    (SELECT jsonb_agg(e) FROM kb_live_edges e WHERE e.status='request' AND e.stamp>${now-120000}) AS edges,
    (SELECT jsonb_agg(x) FROM (
      SELECT DISTINCT ON (p.recipient,p.thread) p.recipient,p.sender,p.thread,p.id FROM kb_posts p JOIN input i ON i.uid=p.recipient
      LEFT JOIN kb_read r ON r.uid=i.uid AND r.thread=p.thread WHERE p.id>coalesce(r.upto,0)
      ORDER BY p.recipient,p.thread,p.id DESC) x) AS mail,
    (SELECT jsonb_agg(n) FROM kb_live_notes n WHERE stamp>=${Math.min(...requests.map(r=>r.since))}
      AND (sender IN (SELECT seat FROM input) OR recipient IN (SELECT seat FROM input))) AS notes,
    (SELECT max(id) FROM kb_posts WHERE thread='square') AS latest,
    (SELECT jsonb_build_array(seat,expires) FROM kb_live_shuttle WHERE expires>${now}) AS shuttle,
    (SELECT race FROM kb_live_race WHERE pool=0) AS race,
    (SELECT laps->'invites' FROM kb_live_race WHERE pool=0) AS invites`;
  const list=state.visitors||[],people=new Map(list.map(v=>[v.uid,v]));
  const mutual=(array,a,b)=>{
    const result=new Map();
    for(const row of array||[])for(const [x,y] of [[a,b],[b,a]]){
      if(!result.has(row[x]))result.set(row[x],new Set());
      result.get(row[x]).add(row[y]);
    }
    return result;
  };
  const hidden=mutual(state.blocks,'actor','subject'),pals=mutual(state.friends,'a','b');
  const incoming=new Map(),sent=new Map();
  for(const e of state.edges||[]){
    incoming.set(e.target+'/'+e.origin,'incoming');sent.set(e.origin+'/'+e.target,'sent');
  }
  // Share immutable projections within this snapshot only. Every viewer still gets
  // their own exclusions, friends, notes and precise poses inside the local radius.
  const sheets=new Map();
  let lag=0;
  for(const v of list){
    if(!v.pose)continue;
    if(v.seen>now-2200&&v.pose.busLag)lag=Math.max(lag,v.pose.busLag);
    const p=v.pose,name=requests[0].publicName?.(v.seat,v.slot,v.first);
    const debut=v.debut>now-12000;
    const base={...(debut?{debut:true}:{}),pid:v.seat,slot:v.slot,at:v.seen,first:v.first,handle:v.handle,name};
    // The squad key is restricted to on-duty channel members in the RP projection.
    if(p.band)delete p.band;
    const full={...base,p},far={...base,p:{far:true,x:p.x,z:p.z,car:p.car,a:p.a,speed:p.speed,lift:p.lift,riding:p.riding,fest:p.fest}};
    const row=[v.seat,name,v.seen,Math.round(p.x*10),Math.round(p.z*10),p.car,Math.round(p.a*100),Math.round(p.speed*10),p.riding?1:0,v.handle&&v.first?v.handle:''];
    if(p.fest||debut)row.push(p.fest||0);
    if(debut)row.push(1);
    sheets.set(v.uid,{full,far,row});
  }
  for(const {request:r,resolve} of batch){
    const me=people.get(r.id);
    if(!me||me.seat!==r.seat){resolve(null);continue}
    const exclude=hidden.get(r.id),friends=pals.get(r.id),peers=[],outlying=[];
    for(const v of list){
      if(v===me||exclude?.has(v.uid)||v.seen<=r.now-12000||!['ask','open'].includes(v.policy))continue;
      const friend=friends?.has(v.uid),k=(incoming.size||sent.size)?me.seat+'/'+v.seat:'';
      const together=!!me.hub&&me.hub===v.hub,relation=friend?'friend':incoming.get(k)||sent.get(k);
      const far=r.compact&&!v.pose.away&&!v.pose.gesture&&!v.pose.inside&&
        (me.pose.away||(me.pose.x-v.pose.x)**2+(me.pose.z-v.pose.z)**2>185**2);
      const sheet=sheets.get(v.uid);
      if(far&&r.pack&&!relation&&!together&&!state.race){outlying.push(sheet.row);continue}
      const publicRow=far?sheet.far:sheet.full;
      peers.push(relation||together?{...publicRow,together,...(together?{partyPid:v.party_pid}:{}),relation,friendCode:friend?v.code:null}:publicRow);
    }
    const unread=(state.mail||[]).filter(m=>m.recipient===me.uid&&!exclude?.has(m.sender)).slice(0,60)
      .map(m=>({thread:m.thread,id:m.id,seat:people.get(m.sender)?.seat}));
    const blocks=(state.blocks||[]).filter(b=>b.actor===me.uid).sort((a,b)=>b.stamp-a.stamp).slice(0,40);
    const notes=(state.notes||[]).filter(n=>n.stamp>=r.since&&(n.sender===me.seat||n.recipient===me.seat))
      .sort((a,b)=>b.stamp-a.stamp).slice(0,48);
    resolve({slot:me.slot,seq:me.seq,taken:me.taken,stale:!me.moved||Number(me.seq)!==r.seq,named:me.named,handle:me.handle,
      policy:me.policy,lag,shuttle:state.shuttle,race:state.race,invites:state.invites,latest:state.latest,unread,peers,outlying,blocked:blocks,notes});
  }
}