import {exitLive,publicName} from './live.mjs';
import {bots,inviteRoot} from './telegram_bot.mjs';
// Friend codes identify players, never grant entry. Only signed clients can
// change either half of a relationship. A company is independent of a game.
const valid=x=>typeof x==='string'&&/^[\w-]{24}$/.test(x);
export const grace=120000;
export const last=p=>Math.max(p?.at||0,p?.pulse?.at||0,p?.ping?.at||0);
export async function socialSchema(sql){
  await sql`ALTER TABLE kb_trips ADD COLUMN IF NOT EXISTS social boolean NOT NULL DEFAULT false`;
  await sql`CREATE TABLE IF NOT EXISTS kb_social(
    uid text PRIMARY KEY, code text UNIQUE NOT NULL, pass text UNIQUE NOT NULL,
    nick text NOT NULL, policy text NOT NULL DEFAULT 'ask', scene text NOT NULL DEFAULT 'village',
    seen bigint NOT NULL DEFAULT 0, hub text, claim text, until_ms bigint NOT NULL DEFAULT 0)`;
  await sql`CREATE TABLE IF NOT EXISTS kb_pals(
    a text NOT NULL, b text NOT NULL, sender text NOT NULL, status text NOT NULL,
    stamp bigint NOT NULL, PRIMARY KEY(a,b))`;
  await sql`CREATE TABLE IF NOT EXISTS kb_calls(
    sender text NOT NULL, recipient text NOT NULL, ref text UNIQUE NOT NULL,
    kind text NOT NULL, hub text, stamp bigint NOT NULL, PRIMARY KEY(sender,recipient))`;
  await sql`ALTER TABLE kb_pals ADD COLUMN IF NOT EXISTS meeting jsonb`;
  await sql`CREATE TABLE IF NOT EXISTS kb_shared_log(
    a text NOT NULL,b text NOT NULL, session text NOT NULL, stamp bigint NOT NULL,
    flags int NOT NULL, PRIMARY KEY(a,b,session))`;
  await sql`CREATE INDEX IF NOT EXISTS kb_call_receiver ON kb_calls(recipient,stamp)`;
  await sql`CREATE INDEX IF NOT EXISTS kb_pals_b ON kb_pals(b)`;
}
const publicSeat=(t,id)=>{
  const p=t?.players?.[id];if(!p)return;
  const {pid,seq,ride,rideVehicle}=p;
  const {x,z,a}=p.pulse?.seq>seq&&p.pulse.car===p.car?p.pulse:p;
  const h=t.players[t.owner];
  const wheel=p.vehicle&&p.driveStart&&p.car>=0&&!p.stolen&&!p.patrol&&!p.flight&&!ride&&!p.inside&&
    !['grid','pause','live'].includes(h.duel?.phase)&&h.chase?.phase!=='live'&&h.deal?.status!=='live'?
    {car:p.car,driveStart:p.driveStart,vehicle:p.vehicle,paint:p.paint,kit:p.kit,livery:p.livery}:undefined;
  const driver=ride&&Object.values(t.players).find(d=>d.pid===ride&&d.vehicle===rideVehicle&&last(d)>Date.now()-18000);
  return {room:t.room,seat:pid,x,z,a,wheel,seq:Math.max(seq||0,p.pulse?.seq||0,p.ping?.seq||0),
    ride:driver?ride:'',rideVehicle:driver?rideVehicle:undefined,driver:driver?.name,
    names:Object.values(t.players).filter(u=>u.pid!==pid).map(u=>u.name)};
};
const recent=18000;
const inviteLife=180000;
const sceneOf=t=>['grid','pause','live'].includes(t?.duel?.phase)?'race':
  t?.deal?.status==='live'||t?.team?.status==='live'?'deal':t?.chase?.phase==='live'?'chase':null;

export async function social(sql,{id,name,botId},q,check,nonce){
  const now=Date.now(), action=q.action||'list', scene=['ride','cafe','race','deal','yard','wedding','chase','tower','bazaar','home'].includes(q.scene)?q.scene:'village';
  const [self]=await sql`INSERT INTO kb_social(uid,nick,code,pass,seen,scene)
    VALUES(${id},${name},${nonce()},${nonce()},${now},${scene})
    ON CONFLICT(uid) DO UPDATE SET seen=greatest(kb_social.seen,excluded.seen),nick=excluded.nick,
      scene=CASE WHEN ${!!q.scene}::boolean THEN excluded.scene ELSE kb_social.scene END RETURNING *`;
  const {code,hub}=self;
  const expired=()=>check(false,409,'expired');
  if(action==='card'){
    // Prepare only. A chat and a recipient are chosen in the Telegram client.
    const token=bots.find(b=>b.id===botId)?.token();
    if(!token)return {};
    try{
      const answer=await fetch('https://api.telegram.org/bot'+token+'/savePreparedInlineMessage',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(3200),
        body:JSON.stringify({user_id:Number(id),allow_user_chats:true,allow_group_chats:true,
          result:{type:'article',id:nonce(),title:'Вместе в Кубачи',input_message_content:{
            message_text:name+' зовёт тебя в Кубачи!\nВстретьтесь в селе, устройте гонку или отправляйтесь за приключениями.'},
            reply_markup:{inline_keyboard:[[{text:'Встретиться в Кубачи',url:inviteRoot+'i/pal_'+self.pass}]]}}})
      });
      const {result}=await answer.json();
      return result?.id?{id:result.id}:{};
    }catch{return {}}
  }
  if(action==='policy'){
    check(['open','ask','solo','hidden'].includes(q.policy));
    await sql`UPDATE kb_social SET policy=${q.policy} WHERE uid=${id}`;
    if(['hidden','solo'].includes(q.policy))await exitLive(sql,id);
    if(['hidden','solo'].includes(q.policy))await sql`UPDATE kb_trips SET invite=${nonce()} WHERE owner=${id} AND social`;
    await sql`DELETE FROM kb_calls WHERE (sender=${id} OR recipient=${id}) AND
      (${!['open','ask'].includes(q.policy)}::boolean OR kind='auto')`;
    return {ok:true};
  }
  if(action==='rotate'){
    await sql`UPDATE kb_social SET pass=${nonce()} WHERE uid=${id}`;return {ok:true};
  }
  if(action==='dismiss'){
    check(valid(q.ref));
    await sql`DELETE FROM kb_calls WHERE ref=${q.ref} AND (sender=${id} OR recipient=${id})`;
    return {ok:true};
  }
  if(action!=='list'){
    const via=valid(q.pass)&&['request','profile','ask'].includes(action);
    check(via||valid(q.code));
    const [target]=await sql`SELECT u.*,e.status,e.sender,e.stamp,
      EXISTS(SELECT 1 FROM kb_bonds WHERE a=least(${id},u.uid) AND b=greatest(${id},u.uid)) AS known
      FROM kb_social u LEFT JOIN kb_pals e ON e.a=least(u.uid,${id}) AND e.b=greatest(u.uid,${id})
      WHERE u.uid<>${id} AND CASE WHEN ${via}::boolean THEN u.pass ELSE u.code END=${via?q.pass:q.code}`;
    if(!target)expired();
    const uid=target.uid,friend=target.status==='friend',available=['open','ask'].includes(target.policy);
    if(action==='profile'){
      check(via);return {name:target.nick,code:target.code,friend,sent:target.status==='request'&&target.sender===id,
        incoming:target.status==='request'&&target.sender!==id};
    }
    if(['plan','confirm','drop','journal'].includes(action)){
      check(friend,403,'denied');
      if(action==='journal'){
        const [stats]=await sql`SELECT count(*)::int AS visits,
          count(*) FILTER(WHERE flags & 1=1)::int AS rides,count(*) FILTER(WHERE flags & 2=2)::int AS races,
          count(*) FILTER(WHERE flags & 4=4)::int AS deals,count(*) FILTER(WHERE flags & 8=8)::int AS chases
          FROM kb_shared_log WHERE a=least(${uid}::text,${id}::text) AND b=greatest(${uid}::text,${id}::text)`;
        return stats;
      }
      if(action==='plan'){
        check(Number.isSafeInteger(q.at)&&q.at>now+30000&&q.at<now+7*86400000&&[0,1,2,3,5,13,17].includes(q.spot));
        const [made]=await sql`UPDATE kb_pals SET meeting=${JSON.stringify({by:code,ref:nonce(),at:q.at,spot:q.spot})}::jsonb
          WHERE a=least(${uid}::text,${id}::text) AND b=greatest(${uid}::text,${id}::text) AND status='friend'
          AND (meeting IS NULL OR (meeting->>'at')::bigint<${now-1800000}) RETURNING a`;
        check(made,409,'busy');
      }else{
        check(valid(q.ref));
        const [changed]=await sql`UPDATE kb_pals SET meeting=CASE WHEN ${action==='drop'}::boolean
          THEN NULL ELSE meeting||'{"ok":true}'::jsonb END
          WHERE a=least(${uid}::text,${id}::text) AND b=greatest(${uid}::text,${id}::text) AND status='friend'
          AND (meeting->>'at')::bigint>=${now-1800000} AND meeting->>'ref'=${q.ref} AND (${action==='drop'}::boolean OR meeting->>'by'<>${code}) RETURNING a`;
        if(!changed)expired();
      }
      return {ok:true};
    }
    if(action==='request'){
      check(via||target.known||friend,403,'denied');
      if(friend||target.status==='request')return {ok:true};
      const [ok]=await sql`INSERT INTO kb_pals(a,b,sender,status,stamp)
        SELECT least(${id}::text,${uid}::text),greatest(${id}::text,${uid}::text),${id},'request',${now}
        WHERE (SELECT count(*) FROM kb_pals WHERE sender=${id} AND stamp>${now-60000})<15
        ON CONFLICT(a,b) DO UPDATE SET sender=excluded.sender,status='request',stamp=excluded.stamp
          WHERE kb_pals.status='closed' AND (kb_pals.sender=${id} OR kb_pals.stamp<${now-86400000})
        RETURNING a`;
      check(ok,429,'later');return {ok:true};
    }
    if(['accept','decline','remove','cancel'].includes(action)){
      const [edge]=await sql`UPDATE kb_pals SET meeting=NULL,status=${action==='accept'?'friend':'closed'},sender=${id},stamp=${now}
        WHERE a=least(${id}::text,${uid}::text) AND b=greatest(${id}::text,${uid}::text)
        AND (CASE WHEN ${action==='remove'}::boolean THEN status='friend'
          ELSE status='request' AND (sender=${id})=${action==='cancel'}::boolean END) RETURNING a`;
      if(!edge&&!(friend&&action==='accept'))expired();
      if(action!=='accept')await sql`DELETE FROM kb_calls WHERE (sender=${uid} AND recipient=${id}) OR (sender=${id} AND recipient=${uid})`;
      return {ok:true};
    }
    check(['ask','invite','auto','queue'].includes(action));
    check(available&&['open','ask'].includes(self.policy),409,'private');
    if(action==='auto')check(friend&&target.policy==='open'&&Number(target.seen)>now-recent,409,'private');
    const reply=action==='invite'&&valid(q.ref);
    if(action==='ask'&&friend){
      const [crossed]=await sql`SELECT ref FROM kb_calls WHERE recipient=${id} AND sender=${uid}
        AND stamp>${now-inviteLife} AND kind='ask'`;
      if(crossed)return {ref:crossed.ref,crossed:true};
    }
    if(!friend&&!reply)check(via&&action==='ask'&&target.status!=='closed',403,'denied');
    if(action==='invite')check(hub,409,'closed');
    const [call]=await sql`WITH source AS (
        SELECT * FROM kb_calls WHERE sender=${uid} AND recipient=${id} AND ref=${reply?q.ref:''}
          AND stamp>${now-inviteLife} AND kind IN ('ask','auto','queue') FOR UPDATE
      ), made AS (
        INSERT INTO kb_calls(sender,recipient,ref,kind,hub,stamp)
        SELECT ${id},${uid},${nonce()},${action},${action==='invite'?hub:null},${now}
        WHERE (NOT ${reply}::boolean OR EXISTS(SELECT 1 FROM source))
          AND (${action!=='invite'}::boolean OR EXISTS(SELECT 1 FROM kb_trips WHERE room=${hub} AND players ? ${id} AND expires>now()))
          AND (SELECT count(*) FROM kb_calls WHERE sender=${id} AND stamp>${now-60000})<12
        ON CONFLICT(sender,recipient) DO UPDATE SET kind=excluded.kind,hub=excluded.hub,ref=excluded.ref,stamp=excluded.stamp
          WHERE kb_calls.stamp<${now-inviteLife} OR kb_calls.hub IS DISTINCT FROM excluded.hub
        RETURNING ref
      ), consumed AS (
        DELETE FROM kb_calls WHERE ref IN (SELECT ref FROM source) AND EXISTS(SELECT 1 FROM made)
      ) SELECT ref FROM made`;
    if(!call){
      const [old]=await sql`SELECT ref FROM kb_calls WHERE sender=${id} AND recipient=${uid} AND kind=${action} AND stamp>${now-inviteLife}`;
      if(!old)expired();return old;
    }
    return call;
  }
  if(q.initial){
    await sql`INSERT INTO kb_social(uid,nick,code,pass)
      SELECT p.uid,p.nick,left(replace(gen_random_uuid()::text,'-',''),24),left(replace(gen_random_uuid()::text,'-',''),24)
      FROM kb_bonds e JOIN kb_players p ON p.uid=CASE WHEN e.a=${id} THEN e.b ELSE e.a END
      WHERE (e.a=${id} OR e.b=${id}) AND NOT EXISTS(SELECT 1 FROM kb_social WHERE uid=p.uid)
      LIMIT 150 ON CONFLICT DO NOTHING`;
  }
  const [people,calls,room]=await Promise.all([
    sql`WITH network AS (
      SELECT CASE WHEN a=${id} THEN b ELSE a END peer FROM kb_bonds WHERE a=${id} OR b=${id}
      UNION SELECT CASE WHEN a=${id} THEN b ELSE a END FROM kb_pals WHERE status<>'closed' AND (a=${id} OR b=${id})
    ) SELECT u.code,u.nick AS name,l.named,l.seat,coalesce(l.slot,l.recent_slot,0) AS last_slot,u.policy,u.scene,u.seen,e.status,e.sender,e.meeting,
      t.room, t.players->u.uid->>'pid' AS pid, t.players->t.owner->'duel'->>'phase' AS phase,
      t.players->t.owner->'deal'->>'status' AS deal, t.players->t.owner->'chase'->>'phase' AS chase,
      (SELECT count(*) FROM jsonb_each(t.players) f WHERE greatest((f.value->>'at')::bigint,
        (f.value->'pulse'->>'at')::bigint,(f.value->'ping'->>'at')::bigint)>${now-grace})::int AS count
      FROM network n JOIN kb_social u ON u.uid=n.peer
      LEFT JOIN kb_live l ON l.uid=u.uid
      LEFT JOIN kb_pals e ON e.a=least(n.peer,${id}) AND e.b=greatest(n.peer,${id})
      LEFT JOIN kb_trips t ON e.status='friend' AND u.hub=t.room AND t.expires>now() AND t.players ? u.uid
      WHERE e.status IS DISTINCT FROM 'closed' AND NOT EXISTS(SELECT 1 FROM kb_live_blocks b WHERE
        (b.actor=${id} AND b.subject=u.uid) OR (b.actor=u.uid AND b.subject=${id}))
      ORDER BY (e.status='request' AND e.sender<>${id}) DESC NULLS LAST,(e.status='friend') DESC NULLS LAST,
        CASE WHEN e.status='friend' AND u.policy IN ('open','ask') THEN u.seen>${now-recent} ELSE false END DESC,u.nick,u.code LIMIT 150`,
    sql`SELECT c.ref,c.kind,c.sender=${id} AS out,u.code,u.nick AS name
      FROM kb_calls c JOIN kb_social u ON u.uid=CASE WHEN c.sender=${id} THEN c.recipient ELSE c.sender END
      WHERE (c.sender=${id} OR c.recipient=${id}) AND c.stamp>${now-inviteLife}
      AND (c.kind<>'invite' OR EXISTS(SELECT 1 FROM kb_trips t WHERE t.room=c.hub AND t.players ? c.sender AND t.expires>now()))
      ORDER BY c.stamp DESC LIMIT 25`,
    hub?sql`SELECT * FROM kb_trips WHERE room=${hub} AND social AND expires>now() AND players ? ${id}`:[]
  ]);
  let t=room[0];
  if(t&&Object.entries(t.players).some(([uid,p])=>uid!==id&&last(p)<=now-grace)){
    await prune(sql,t,now,nonce);
    [t]=await sql`SELECT * FROM kb_trips WHERE room=${hub} AND players ? ${id} AND expires>now()`;
  }
  if(t&&q.record&&last(t.players[id])>now-recent)await record(sql,t,id,now);
  return {code,pass:self.pass,policy:self.policy,calls,people:people.map(u=>{
    const f=u.status==='friend',live=f&&u.seen>now-recent&&!['hidden','solo'].includes(u.policy);
    return {name:u.named===false?publicName(u.seat,u.last_slot):u.name,code:u.code,relation:f?'friend':u.status==='request'?u.sender===id?'sent':'incoming':'known',
      meeting:f&&u.meeting?.at>=now-1800000?u.meeting:undefined,
      online:live,access:live?u.policy:'private',...(live?{scene:sceneOf({duel:{phase:u.phase},deal:{status:u.deal},chase:{phase:u.chase}})||u.scene,
        count:u.count||1,together:!!t&&t.room===u.room,hasRoom:!!u.room}:{}),...(t&&t.room===u.room?{pid:u.pid}:{})};
  }),resume:t&&last(t.players[id])>now-grace?publicSeat(t,id):undefined};
}

// One idempotent entry per pair per outing, independent of host changes.
async function record(sql,t,id,now){
  const me=t.players[id],head=t.players[t.owner];
  const rows=[];
  for(const [uid,p] of Object.entries(t.players)){
    if(uid===id||last(p)<now-recent)continue;
    const shared=g=>g?.members?.includes(p.pid)&&g.members.includes(me.pid);
    let flags=+(me.ride===p.pid||p.ride===me.pid||!!me.ride&&p.ride===me.ride);
    if(shared(head.duel)&&['grid','live'].includes(head.duel.phase))flags|=2;
    if(shared(head.deal)&&head.deal.status==='live'||shared(head.team)&&head.team.status==='live')flags|=4;
    if(shared(head.chase)&&head.chase.phase==='live')flags|=8;
    rows.push({uid,flags});
  }
  if(rows.length)await sql`INSERT INTO kb_shared_log(a,b,session,stamp,flags)
    SELECT e.a,e.b,${t.room},${now},f.flags FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS f(uid text,flags int)
    JOIN kb_pals e ON e.a=least(f.uid,${id}) AND e.b=greatest(f.uid,${id}) AND e.status='friend'
    ORDER BY e.a,e.b ON CONFLICT(a,b,session) DO UPDATE SET flags=kb_shared_log.flags|excluded.flags
    WHERE kb_shared_log.flags<>(kb_shared_log.flags|excluded.flags)`;
}
// Remove a seat atomically. Team state moves, personal pose, mail, radio,
// private chat, yard and wallet do not. Keep financially committed races
// intact until the existing race settlement path has run.
export async function depart(sql,t,id,nonce,seq=0,staleAt=0){
  const old=t.players[id];if(!old)return;
  const host=t.owner===id;
  const duel=t.players[t.owner].duel;
  if(duel?.stake>0&&['grid','live','pause'].includes(duel.phase))return 'stake';
  const candidates=Object.keys(t.players).filter(k=>k!==id).sort((a,b)=>last(t.players[b])-last(t.players[a]));
  let next=host?candidates[0]:t.owner;
  if(host&&next){
    const used=await sql`SELECT owner FROM kb_trips WHERE owner=ANY(${candidates}::text[]) AND room<>${t.room}`;
    next=candidates.find(k=>!used.some(row=>row.owner===k));
    if(!next)return 'retry';
  }
  const v=old.pid,room=t.room;
  if(!next){
    const removed=await sql`DELETE FROM kb_trips WHERE room=${room} AND social AND owner=${id}
      AND players=${JSON.stringify(t.players)}::jsonb RETURNING room`;
    return removed.length?'gone':'retry';
  }
  const successor=t.players[next].pid;
  const data={};
  if(host)for(const k of ['team','duel','deal','chase','freight','departures'])if(old[k]!=null)data[k]=structuredClone(old[k]);
  const shared=t.players[t.owner];
  for(const key of ['deal','team']){
    const g=shared[key];
    if(g?.status==='invite'&&g.lead===v)data[key]={...g,status:'cancel',rev:(g.rev||0)+1};
  }
  const pos=old.pulse?.seq>old.seq&&old.pulse.car===old.car?old.pulse:old;
  const d=data.duel;
  if(d?.phase==='invite'&&d.host===v){
    // No implicit consent to drive, race for a car or stake silver.
    d.phase='done';d.reason='cancel';d.rev=(d.rev||0)+1;
  }
  const [changed]=await sql`UPDATE kb_trips t SET owner=${next},
    invite=CASE WHEN ${host}::boolean THEN ${nonce()} ELSE invite END,
    players=jsonb_set((SELECT jsonb_object_agg(k,CASE WHEN u->>'ride'=${v}
      THEN (u-ARRAY['rideCar','rideVehicle'])||jsonb_build_object('ride','','leftRide',${v}::text,
        'x',${pos.x}::float,'z',${pos.z}::float,'a',${pos.a}::float,'run',false)
      ELSE u END) FROM jsonb_each(t.players) other(k,u) WHERE k<>${id}),
      ARRAY[${next}::text],(CASE WHEN players->${next}::text->>'ride'=${v} THEN
        ((players->${next}::text)-ARRAY['rideCar','rideVehicle'])||jsonb_build_object('ride','','leftRide',${v}::text,
          'x',${pos.x}::float,'z',${pos.z}::float,'a',${pos.a}::float,'run',false)
        ELSE players->${next}::text END)||${JSON.stringify(data)}::jsonb||
        jsonb_build_object('departures',COALESCE(players->owner->'departures','{}'::jsonb)||jsonb_build_object(${id}::text,${seq}::bigint)))
    WHERE room=${room} AND owner=${t.owner} AND social AND players->${id}::text->>'pid'=${v}
      AND players->${next}::text->>'pid'=${successor}
      AND (NOT ${host}::boolean OR players->owner=${JSON.stringify(old)}::jsonb)
      AND (players->owner->'deal') IS NOT DISTINCT FROM ${JSON.stringify(shared.deal)??null}::jsonb
      AND (players->owner->'team') IS NOT DISTINCT FROM ${JSON.stringify(shared.team)??null}::jsonb
      AND NOT EXISTS(SELECT 1 FROM kb_trips other WHERE other.owner=${next} AND other.room<>${room})
      AND (${!seq}::boolean OR greatest((players->${id}::text->>'seq')::bigint,
        (players->${id}::text->'ping'->>'seq')::bigint,(players->${id}::text->'pulse'->>'seq')::bigint)<${seq}::bigint)
      AND (${!staleAt}::boolean OR greatest((players->${id}::text->>'at')::bigint,
        (players->${id}::text->'ping'->>'at')::bigint,(players->${id}::text->'pulse'->>'at')::bigint)<=${staleAt}::bigint)
      RETURNING room`;
  return changed?'gone':'retry';
}
export async function prune(sql,t,now,nonce){
  for(const [uid,p] of Object.entries(t.players)){
    if(last(p)>now-grace)continue;
    const [live]=await sql`SELECT * FROM kb_trips WHERE room=${t.room} AND social AND players ? ${uid}`;
    if(live&&last(live.players[uid])<=now-grace)await depart(sql,live,uid,nonce,0,now-grace);
  }
}
// Used only on entry or exit, never on a movement packet.
export async function party(sql,user,q,check,nonce,run){
  const {id,name}=user,now=Date.now();
  if(q.op==='tripLeave'){
    for(let i=0;i<4;i++){
      const [t]=await sql`SELECT * FROM kb_trips WHERE room=${q.room} AND social AND players ? ${id}`;
      if(!t)return run(q);
      const old=t.players[id];
      if(q.seat!==old.pid||!Number.isSafeInteger(q.seq)||q.seq<=Math.max(old.seq||0,old.ping?.seq||0,old.pulse?.seq||0))return {};
      const out=await depart(sql,t,id,nonce,q.seq);
      if(out==='stake')return {protected:true};
      if(out==='gone')return {};
    }
    check(false,409,'busy');
  }
  const [me]=await sql`INSERT INTO kb_social(uid,nick,code,pass,seen) VALUES(${id},${name},${nonce()},${nonce()},${now})
    ON CONFLICT(uid) DO UPDATE SET seen=greatest(kb_social.seen,excluded.seen),nick=excluded.nick RETURNING *`;
  let dest,other,ref,join=q.op==='tripJoin';
  if(join){
    if(q.friend){
      check(valid(q.friend));
      const [who]=await sql`SELECT u.uid,u.hub FROM kb_social u WHERE code=${q.friend} AND uid<>${id}`;
      check(who?.hub,409,'closed');other=who.uid;
      ref=valid(q.ref)?q.ref:'';
      [dest]=await sql`SELECT * FROM kb_trips WHERE room=${who.hub} AND social AND expires>now() AND players ? ${other}`;
    }else{
      check(valid(q.invite));
      [dest]=await sql`SELECT * FROM kb_trips WHERE invite=${q.invite} AND expires>now()`;
    }
    check(dest,409,'closed');
    if(dest.social){
      const [legacy]=await sql`SELECT room FROM kb_trips WHERE owner=${id} AND NOT social AND expires>now()`;
      check(!legacy,409,'already');
    }
    if(dest.social&&Object.keys(dest.players).length>=10)await prune(sql,dest,now,nonce);
  }
  if(me.hub){
    const [prev]=await sql`SELECT * FROM kb_trips WHERE room=${me.hub} AND expires>now() AND players ? ${id}`;
    if(prev){
      if(last(prev.players[id])<=now-grace&&prev.social)await prune(sql,prev,now,nonce);
      else if(!join||prev.room===dest.room){
        // Idempotent open, including a retry after the response was lost.
        return run({op:'tripSync',room:prev.room,seat:prev.players[id].pid,pose:{...q.pose,seq:prev.players[id].seq||1}});
      }else check(false,409,'already');
    }
  }
  const claim=nonce();
  const [lock]=await sql`UPDATE kb_social SET claim=${claim},until_ms=${now+15000}
    WHERE uid=${id} AND until_ms<${now} AND hub IS NOT DISTINCT FROM ${me.hub}::text RETURNING code`;
  check(lock,409,'busy');
  let r;
  try{
    r=await run({...q,social:true,invite:dest?.invite},other,ref);
  }finally{
    await sql`UPDATE kb_social SET claim=NULL,until_ms=0,hub=coalesce(${r?.room??null}::text,hub) WHERE uid=${id} AND claim=${claim}`;
  }
  if(other){
    r.friendSeat=dest.players[other]?.pid;
    await sql`DELETE FROM kb_calls WHERE (ref=${ref} AND recipient=${id}) OR (sender=${id} AND recipient=${other})`;
  }
  return r;
}
