// Public village presence is independent of private trips. A slot belongs to
// exactly one account. Everyone visible shares the same map.
import {createHash} from 'node:crypto';
import {Shuttle} from './shuttle.mjs';
import {localScene} from './district.mjs';
import {frame} from './presence.mjs';
import {liveRaceSchema,raceSummary} from './live_race.mjs';
import {festival,festivalSchema} from './festival.mjs';
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{24}$/.test(s);
const fresh=12000,reserve=60000,requestLife=120000;
const names=['Сокол','Искра','Алмаз','Кремень','Бирюза','Маяк','Гранат','Рубин','Хрусталь','Родник','Янтарь','Жемчуг'];
export function alias(seat,slot){
  const n=Array.from(seat).reduce((a,c)=>(a*31+c.charCodeAt(0))%1000003,0);
  return names[slot%12]+' '+(10+n%90+90*Math.floor(slot/12));
}
export function publicName(seat,slot,first){
  // Use only the server-verified first name. Fall back for contact details.
  const text=String(first||'').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim();
  return text&&!/@|https?:|www\.|t\.me\/|(?:\d[\s()+.-]*){7}/i.test(text)?Array.from(text).slice(0,22).join(''):alias(seat,slot);
}
export async function liveSchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_live(
    uid text PRIMARY KEY, seat text UNIQUE NOT NULL, slot integer UNIQUE CHECK(slot>=0),
    seq bigint NOT NULL, seen bigint NOT NULL, pose jsonb)`;
  await sql`CREATE TABLE IF NOT EXISTS kb_live_shuttle(
    service integer PRIMARY KEY CHECK(service=1), seat text NOT NULL, expires bigint NOT NULL)`;
  // A null preference keeps older opted-in clients pseudonymous.
  await sql`ALTER TABLE kb_live ADD COLUMN IF NOT EXISTS named boolean,
    ADD COLUMN IF NOT EXISTS taken jsonb, ADD COLUMN IF NOT EXISTS recent_slot integer, ADD COLUMN IF NOT EXISTS list_visit boolean`;
  await sql`CREATE TABLE IF NOT EXISTS kb_live_notes(
    sender text NOT NULL,recipient text NOT NULL,stamp bigint NOT NULL,body text NOT NULL,
    PRIMARY KEY(sender,stamp))`;
  await sql`CREATE INDEX IF NOT EXISTS kb_live_inbox ON kb_live_notes(recipient,stamp)`;
  await sql`CREATE INDEX IF NOT EXISTS kb_live_expiry ON kb_live_notes(stamp)`;
  // A public request is local to two particular seats. Unlike a request,
  // blocking outlives both visits and the other player cannot undo it.
  await sql`CREATE TABLE IF NOT EXISTS kb_live_edges(
    a text NOT NULL,b text NOT NULL, actor text NOT NULL, status text NOT NULL,
    origin text NOT NULL,target text NOT NULL,stamp bigint NOT NULL,
    ref text NOT NULL,PRIMARY KEY(a,b))`;
  await sql`CREATE INDEX IF NOT EXISTS kb_live_actor ON kb_live_edges(actor,status,stamp)`;
  // Independent choices in each direction, even on simultaneous blocks.
  await sql`CREATE TABLE IF NOT EXISTS kb_live_blocks(
    actor text NOT NULL,subject text NOT NULL,alias text NOT NULL,
    ref text NOT NULL,stamp bigint NOT NULL,PRIMARY KEY(actor,subject))`;
  await liveRaceSchema(sql);
  await festivalSchema(sql);
}
export async function exitLive(sql,id,room){
  // Only after admission. A failed or obsolete private join must be harmless.
  // A private trip ends public presence, not the preceding public visit.
  // Switching to a private profile still erases even a completed visit.
  await sql`WITH departed AS (UPDATE kb_live SET
    recent_slot=CASE WHEN ${!!room} AND list_visit THEN slot END,
    seen=CASE WHEN ${!!room} AND list_visit THEN seen ELSE 0 END,
    slot=NULL,pose=NULL,handle=NULL WHERE uid=${id} AND (slot IS NOT NULL OR (NOT ${!!room} AND recent_slot IS NOT NULL))
    AND CASE WHEN ${!!room}::boolean THEN EXISTS(SELECT 1 FROM kb_trips
      WHERE room=${room||''} AND expires>now() AND players ? ${id})
    ELSE EXISTS(SELECT 1 FROM kb_social WHERE uid=${id} AND policy IN ('solo','hidden')) END RETURNING seat)
    DELETE FROM kb_live_notes n USING departed d WHERE n.sender=d.seat OR n.recipient=d.seat`;
}
function publicPose(p,now,check){
  // In a personal scene only the visit and its inbox remain public-facing.
  if(p?.away===true)return {away:true};
  check([p?.x,p?.z,p?.a].every(Number.isFinite)&&p.x>=-2200&&p.x<=1400&&p.z>=-2200&&p.z<=1200);
  check(p.inside==null||p.inside===0||p.inside===10||p.inside===8);
  const bounded=(n,lo,hi)=>Number.isFinite(n)?Math.round(100*Math.min(hi,Math.max(lo,n)))/100:0;
  const index=(n,max,other=0)=>Number.isInteger(n)&&n>=0&&n<=max?n:other;
  const inside=p.inside||0,car=inside?-1:index(p.car,11,-1);
  const gesture=['wave','tea','ride','race','photo','tower','fire','show','horn'].includes(p.gesture)&&Number.isSafeInteger(p.gestureAt)&&
    p.gestureAt>now-8000&&p.gestureAt<=now+2000?p.gesture:'';
  const sitting=(inside===10||inside===8)&&p.sitting===true;
  const busLag=Shuttle.delay(p.busLag,p,now);
  return {...localScene(p,now),...(Number.isSafeInteger(p.feastCamera)&&p.feastCamera>now&&p.feastCamera<now+7500?{feastCamera:p.feastCamera}:{}),...(p.fest===1||p.fest===2?{fest:p.fest}:{}),...(busLag?{busLag}:{}),...(token(p.band)?{band:p.band}:token(p.talk)?{talk:p.talk}:{}),...(p.riding===true?{riding:true}:{}),x:bounded(p.x,-2200,1400),z:bounded(p.z,-2200,1200),a:bounded(p.a%(Math.PI*2),-6.29,6.29),
    ...(!inside&&car<0&&!p.riding&&index(p.horse,6)?{horse:p.horse}:{}),
    ...(car===7&&p.patrolRide?{patrolRide:true}:{}),...(p.sale?{sale:true}:{}),...(p.racing?{racing:true}:{}),
    car,paint:index(p.paint,6),look:index(p.look,5),hero:index(p.hero,5),inside,
    kit:car>=0?index(p.kit,2**48-1):0,livery:car>=0?index(p.livery,3):0,
    ix:inside===8?bounded(p.ix,-19,19):inside?bounded(p.ix,-5,5):0,
    iz:inside===8?bounded(p.iz,-9.65,p.lower===true?9.65:13.1):inside?bounded(p.iz,-6,6):0,sitting,
    ...(inside===8?{lower:p.lower===true,dish:sitting&&!p.lower?index(p.dish,5):0}:{}),
    run:!sitting&&!!p.run,speed:sitting?0:car>=0?bounded(p.speed,-22,48):bounded(p.speed,-14,14),
    lift:inside?0:bounded(p.lift,0,car>=0?150:6),action:car<0&&!sitting&&p.action==='dance'?'dance':'',
    gesture,gestureAt:gesture?p.gestureAt:0};
}
async function releaseOldTrips(sql,id,now,check,nonce){
  const {depart,last,grace}=await import('./social.mjs');
  const staleAt=now-grace;
  const trips=await sql`SELECT room,owner,players,social FROM kb_trips WHERE expires>now() AND NOT village AND players ? ${id}`;
  for(const t of trips){
    const duel=t.players[t.owner]?.duel;
    check(last(t.players[id])<=staleAt&&!(duel?.stake>0&&['grid','live','pause'].includes(duel.phase)),409,'already');
    // A legacy host cannot be transferred. Never close an active guest's room.
    if(!t.social&&t.owner===id)check(Object.values(t.players).every(p=>last(p)<=staleAt),409,'already');
  }
  for(const t of trips){
    if(t.social){
      // The normal departure protocol checks freshness again and transfers
      // leadership without transferring wallets, profiles or private chat.
      await depart(sql,t,id,nonce,0,staleAt);
    }else if(t.owner===id){
      await sql`DELETE FROM kb_trips WHERE room=${t.room} AND owner=${id} AND NOT social
        AND players=${JSON.stringify(t.players)}::jsonb`;
    }else{
      const {trip}=await import('./trip.mjs');
      const p=t.players[id];
      // A newer packet wins against the stale guest's conditional departure.
      const seq=Math.max(p.seq||0,p.ping?.seq||0,p.pulse?.seq||0)+1;
      await trip(sql,{id},{op:'tripLeave',room:t.room,seat:p.pid,seq},check,nonce);
    }
  }
}
async function admit(sql,{id,name},pose,seq,now,check,nonce,initialName,listVisit){
  // Create social profile if necessary, without announcing the user online
  // or changing their existing policy. Names come only from the signed session.
  const [profile]=await sql`INSERT INTO kb_social(uid,nick,code,pass)
    VALUES(${id},${name},${nonce()},${nonce()})
    ON CONFLICT(uid) DO UPDATE SET nick=excluded.nick RETURNING policy,
      EXISTS(SELECT 1 FROM kb_trips WHERE expires>now() AND NOT village AND players ? ${id}) AS occupied,
      EXISTS(SELECT 1 FROM kb_live WHERE uid=${id} AND seq>=${seq}) AS replay`;
  check(['open','ask'].includes(profile.policy),409,'private');
  if(profile.occupied&&!profile.replay)await releaseOldTrips(sql,id,now,check,nonce);
  await sql`WITH departed AS (UPDATE kb_live SET
      recent_slot=CASE WHEN list_visit THEN slot END,
      seen=CASE WHEN list_visit THEN seen ELSE 0 END,
      slot=NULL,pose=NULL,handle=NULL
    WHERE slot IS NOT NULL AND seen<=${now-reserve} RETURNING seat)
    DELETE FROM kb_live_notes n WHERE stamp<${Math.floor(now/1000)-600}
      OR EXISTS(SELECT 1 FROM departed d WHERE n.sender=d.seat OR n.recipient=d.seat)`;
  // Slots keep aliases stable and track laps. They no longer partition the village.
  // If two PostgreSQL sessions pick the same gap, retry in a new snapshot.
  const seat=nonce();
  for(let attempt=0;attempt<32;attempt++){
    try{
      const [r]=await sql`WITH free AS (
        SELECT i FROM generate_series(0,(SELECT count(*)::integer FROM kb_live WHERE slot IS NOT NULL)) i
        WHERE NOT EXISTS(SELECT 1 FROM kb_live l WHERE l.slot=i) ORDER BY i LIMIT 1
      ) INSERT INTO kb_live(uid,seat,slot,seq,seen,pose,named,list_visit,resident,debut,portrait,sampled)
        SELECT ${id},${seat},i,${seq},${now},${JSON.stringify(pose)}::jsonb,${initialName}::boolean,${listVisit}::boolean,
          ${listVisit?nonce():null},${now},${pose.hero??null}::int,${now} FROM free
        WHERE EXISTS(SELECT 1 FROM kb_social WHERE uid=${id} AND policy IN ('open','ask'))
          AND NOT EXISTS(SELECT 1 FROM kb_trips WHERE expires>now() AND NOT village AND players ? ${id})
        ON CONFLICT(uid) DO UPDATE SET
          seat=CASE WHEN kb_live.slot IS NULL THEN excluded.seat ELSE kb_live.seat END,
          slot=coalesce(kb_live.slot,excluded.slot),seen=greatest(kb_live.seen,excluded.seen),
          seq=excluded.seq,pose=excluded.pose,recent_slot=NULL,taken=CASE WHEN kb_live.slot IS NOT NULL THEN kb_live.taken END,
          list_visit=coalesce(kb_live.list_visit,excluded.list_visit),handle=NULL,
          sampled=excluded.sampled,portrait=coalesce(excluded.portrait,kb_live.portrait),
          resident=CASE WHEN kb_live.list_visit IS DISTINCT FROM false THEN coalesce(kb_live.resident,excluded.resident) END,
          named=CASE WHEN excluded.named IS FALSE THEN false ELSE coalesce(kb_live.named,excluded.named) END
        WHERE kb_live.seq<excluded.seq RETURNING seat`;
      // A concurrent trip/policy change can commit while the INSERT is
      // running. Recheck after commit, before returning the public handle.
      const [current]=await sql`SELECT s.policy,l.seat,
          (SELECT room FROM kb_trips WHERE expires>now() AND NOT village AND players ? ${id} LIMIT 1) AS trip
        FROM kb_social s LEFT JOIN kb_live l ON s.uid=l.uid AND l.slot IS NOT NULL AND l.seq=${seq}
        WHERE s.uid=${id}`;
      const open=['open','ask'].includes(current?.policy);
      if(current?.trip||!open){
        await exitLive(sql,id,current?.trip);
        check(false,409,open?'already':'private');
      }
      check(current.seat&&(!r||r.seat===current.seat),409,'closed');
      return current.seat;
    }catch(e){
      if(e.code!=='23505'||e.constraint!=='kb_live_slot_key')throw e;
      if(attempt>0)await new Promise(done=>setTimeout(done,1+Math.floor(Math.random()*20)));
    }
  }
  check(false,409,'busy');
}
async function interact(sql,id,seat,peer,action,now,check,nonce){
  check(token(peer)&&peer!==seat);
  if(action==='unblock'){
    await sql`DELETE FROM kb_live_blocks WHERE actor=${id} AND ref=${peer}
      AND EXISTS(SELECT 1 FROM kb_live WHERE uid=${id} AND seat=${seat} AND slot IS NOT NULL AND seen>${now-fresh})`;
    return;
  }
  const [pair]=await sql`SELECT v.uid,v.slot FROM kb_live u JOIN kb_live v ON u.slot IS NOT NULL AND v.slot IS NOT NULL
    JOIN kb_social a ON a.uid=u.uid JOIN kb_social b ON b.uid=v.uid
    WHERE u.uid=${id} AND u.seat=${seat} AND v.seat=${peer} AND u.uid<>v.uid
      AND least(u.seen,v.seen)>${now-fresh} AND a.policy IN ('open','ask') AND b.policy IN ('open','ask')`;
  check(pair,409,'expired');
  const uid=pair.uid;
  // Lock both seats in canonical order for a social command. No interaction
  // on a departed or recycled seat can attach to its next occupant.
  const [changed]=await sql`WITH participants AS (
      SELECT uid FROM kb_live WHERE seen>${now-fresh} AND slot IS NOT NULL AND
        ((uid=${id} AND seat=${seat}) OR (uid=${uid} AND seat=${peer})) ORDER BY uid FOR UPDATE
    ), edge AS (
      INSERT INTO kb_live_edges AS before(a,b,actor,status,origin,target,stamp,ref)
      SELECT least(${id}::text,${uid}::text),greatest(${id}::text,${uid}::text),${id},
        'request',${seat},${peer},${now},${nonce()}
      WHERE (SELECT count(*) FROM participants)=2 AND ${action==='request'}::boolean
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=${id} AND subject=${uid}) OR (actor=${uid} AND subject=${id}))
        AND (SELECT count(*) FROM kb_live_edges WHERE actor=${id} AND status='request' AND stamp>${now-60000})<10
        AND NOT EXISTS(SELECT 1 FROM kb_pals WHERE a=least(${id}::text,${uid}::text)
          AND b=greatest(${id}::text,${uid}::text) AND status='friend')
      ON CONFLICT(a,b) DO UPDATE SET actor=excluded.actor,status=excluded.status,origin=excluded.origin,
        target=excluded.target,stamp=excluded.stamp,ref=excluded.ref
      WHERE before.stamp<=${now-requestLife} OR before.status='request' AND
        (before.origin NOT IN (excluded.origin,excluded.target) OR before.target NOT IN (excluded.origin,excluded.target))
      RETURNING a
    ), blocked AS (
      INSERT INTO kb_live_blocks(actor,subject,alias,ref,stamp)
      SELECT ${id},${uid},${alias(peer,pair.slot)},${nonce()},${now}
      WHERE (SELECT count(*) FROM participants)=2 AND ${action==='block'}::boolean
      ON CONFLICT(actor,subject) DO UPDATE SET alias=kb_live_blocks.alias RETURNING actor
    ), erase AS (
      DELETE FROM kb_live_notes WHERE EXISTS(SELECT 1 FROM blocked)
        AND ((sender=${seat} AND recipient=${peer}) OR (sender=${peer} AND recipient=${seat}))
    ), cancel AS (
      DELETE FROM kb_live_edges WHERE EXISTS(SELECT 1 FROM blocked)
        AND a=least(${id}::text,${uid}::text) AND b=greatest(${id}::text,${uid}::text)
    ), response AS (
      UPDATE kb_live_edges SET status=${action==='accept'?'accepted':'dismissed'},stamp=${now}
      WHERE (SELECT count(*) FROM participants)=2 AND ${['accept','dismiss'].includes(action)}::boolean
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=${id} AND subject=${uid}) OR (actor=${uid} AND subject=${id}))
        AND a=least(${id}::text,${uid}::text) AND b=greatest(${id}::text,${uid}::text)
        AND status='request' AND stamp>${now-requestLife}
        AND ((actor=${uid} AND origin=${peer} AND target=${seat}) OR
          (${action==='dismiss'}::boolean AND actor=${id} AND origin=${seat} AND target=${peer}))
      RETURNING a,b
    ), friends AS (
      INSERT INTO kb_pals(a,b,sender,status,stamp)
      SELECT a,b,${id},'friend',${now} FROM response WHERE ${action==='accept'}::boolean
      ON CONFLICT(a,b) DO UPDATE SET status='friend',sender=excluded.sender,stamp=excluded.stamp
        WHERE kb_pals.status<>'friend'
    ) SELECT a FROM edge UNION ALL SELECT a FROM response UNION ALL SELECT actor FROM blocked`;
  check(changed,action==='request'?429:409,action==='request'?'later':'expired');
}
// Notes are addressed to the two current visit handles. Identity, text,
// recipient and rate are all checked server-side before delivery.
async function say(sql,id,seat,peer,value,now,check){
  check(token(peer)&&peer!==seat&&typeof value==='string');
  const body=value.replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim();
  check(body&&body.length<=240,400,'message');
  const stamp=Math.floor(now/1000);
  const [sent]=await sql`WITH pair AS (
    SELECT v.seat FROM kb_live u JOIN kb_live v ON v.seat=${peer}
      JOIN kb_social a ON a.uid=u.uid JOIN kb_social b ON b.uid=v.uid
    WHERE u.uid=${id} AND u.seat=${seat} AND v.uid<>u.uid
      AND u.slot IS NOT NULL AND v.slot IS NOT NULL AND least(u.seen,v.seen)>${now-fresh}
      AND a.policy IN ('open','ask') AND b.policy IN ('open','ask')
      AND NOT EXISTS(SELECT 1 FROM kb_live_blocks
        WHERE (actor=u.uid AND subject=v.uid) OR (actor=v.uid AND subject=u.uid))
  ), clean AS (
    DELETE FROM kb_live_notes WHERE stamp<${stamp-600}
  ), written AS (
    INSERT INTO kb_live_notes(sender,recipient,stamp,body)
      SELECT ${seat},seat,${stamp},${body} FROM pair
      WHERE (SELECT count(*) FROM kb_live_notes WHERE sender=${seat} AND stamp>${stamp-15})<8
      ON CONFLICT DO NOTHING RETURNING stamp
  ) SELECT EXISTS(SELECT 1 FROM pair) AS present,EXISTS(SELECT 1 FROM written) AS ok`;
  check(sent.present,409,'expired');
  check(sent.ok,429,'later');
}
export async function live(sql,user,q,check,nonce){
  const {id}=user,{action,seq,peer}=q,now=Date.now();
  let seat=q.seat;
  const automatic=action==='arrive',enter=automatic||action==='enter',send=action==='sync';
  check(enter||token(seat));
  if(enter||send||action==='leave')check(Number.isSafeInteger(seq)&&seq>0);
  // A single short lease, never one copy per player. Validate the stop
  // against the server timetable and the caller's last admitted position.
  if(action==='shuttle'){
    const until=now+15000;
    if(q.mode==='release'){
      await sql`DELETE FROM kb_live_shuttle b USING kb_live l WHERE b.seat=l.seat
        AND l.uid=${id} AND l.seat=${seat}`;
      return {released:true};
    }
    if(q.mode==='hold'){
      const [held]=await sql`UPDATE kb_live_shuttle b SET expires=${until}
        FROM kb_live l WHERE b.seat=l.seat AND l.uid=${id} AND l.seat=${seat}
          AND l.slot IS NOT NULL AND l.seen>${now-10000} AND l.pose->>'car'='8'
          AND b.expires>${now} RETURNING b.seat`;
      return {until:held?until:0};
    }
    // The rendezvous follows a recently observed delay, never a stop
    // or a location supplied in the claim itself.
    const [seen]=await sql`SELECT max((pose->>'busLag')::int) lag FROM kb_live
      WHERE slot IS NOT NULL AND seen>${now-2200} AND pose ? 'busLag'`;
    const bus=Shuttle.sample(now-Number(seen?.lag||0));
    check(q.mode==='take'&&bus.wait>0,409,'away');
    const [claimed]=await sql`INSERT INTO kb_live_shuttle(service,seat,expires)
      SELECT 1,l.seat,${until} FROM kb_live l WHERE l.uid=${id} AND l.seat=${seat}
        AND l.slot IS NOT NULL AND l.seen>${now-6500} AND l.pose->>'car'='-1'
        AND l.pose->>'inside'='0' AND
        ((l.pose->>'x')::float8-${bus.x})^2+((l.pose->>'z')::float8-${bus.z})^2<25
      ON CONFLICT(service) DO UPDATE SET seat=excluded.seat,expires=excluded.expires
        WHERE kb_live_shuttle.expires<=${now}
      RETURNING seat`;
    return {until:claimed?until:0};
  }
  if(action==='visits'){
    // One row per account, visible only to a current member. Do not retain
    // a trail of visits or return a seat, handle, coordinates or exact time.
    const [page]=await sql`SELECT (
      SELECT jsonb_agg(q ORDER BY q.online DESC, q.seen DESC, q.seat) FROM (
        SELECT l.seat,coalesce(l.slot,l.recent_slot) AS slot,l.seen,
          CASE WHEN l.named THEN s.nick END AS first,
          (l.slot IS NOT NULL AND l.seen>${now-fresh}) AS online
        FROM kb_live l JOIN kb_social s USING(uid)
        WHERE l.uid<>${id} AND s.policy IN ('open','ask') AND l.list_visit
          AND l.seen>${now-86400000}
          AND coalesce(l.slot,l.recent_slot) IS NOT NULL
          AND NOT EXISTS(SELECT 1 FROM kb_live_blocks b WHERE
            (b.actor=${id} AND b.subject=l.uid) OR (b.subject=${id} AND b.actor=l.uid))
      ) q) AS people
      FROM kb_live a JOIN kb_social u USING(uid) WHERE a.uid=${id} AND a.seat=${seat}
        AND a.slot IS NOT NULL AND a.seen>${now-fresh} AND u.policy IN ('open','ask')`;
    check(page,409,'closed');
    const rows=page.people||[];
    return {total:rows.length,people:rows.map(v=>({
      name:publicName(v.seat,v.slot,v.first),...(v.online?{online:true}:{}),
      age:now-v.seen<900000?0:now-v.seen<3600000?1:2
    }))};
  }
  if(action==='leave'){
    await sql`WITH departed AS (UPDATE kb_live SET slot=NULL,pose=NULL,handle=NULL,
      recent_slot=CASE WHEN list_visit AND ${q.forget!==true} THEN slot END,
      seen=CASE WHEN list_visit AND ${q.forget!==true} THEN seen ELSE 0 END,seq=${seq}
      WHERE uid=${id} AND seat=${seat} AND seq<${seq} AND slot IS NOT NULL RETURNING seat)
      DELETE FROM kb_live_notes n USING departed d WHERE n.sender=d.seat OR n.recipient=d.seat`;
    return {left:true};
  }
  if(enter){
    if(!automatic)check(q.consent===true,403,'consent');
    seat=await admit(sql,user,publicPose(q.pose,now,check),seq,now,check,nonce,automatic?q.anonymous!==true:null,q.visits===true?true:null);
  }else if(action==='listing'){
    check(typeof q.show==='boolean');
    const [changed]=await sql`UPDATE kb_live SET list_visit=${q.show},sampled=${now},
      resident=CASE WHEN ${q.show} THEN coalesce(resident,${nonce()}::text) END
      WHERE uid=${id} AND seat=${seat} AND slot IS NOT NULL AND seen>${now-fresh} RETURNING seat`;
    check(changed,409,'closed');
  }else if(action==='profile'){
    check(typeof q.show==='boolean'&&(!q.show||/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(user.username||'')));
    const [changed]=await sql`UPDATE kb_live SET handle=${q.show?user.username:null}
      WHERE uid=${id} AND seat=${seat} AND slot IS NOT NULL AND seen>${now-fresh} AND (named OR NOT ${q.show}) RETURNING seat`;
    check(changed,409,'closed');
  }else if(action==='display'){
    check(typeof q.named==='boolean');
    const [changed]=await sql`UPDATE kb_live SET named=${q.named},handle=NULL
      WHERE uid=${id} AND seat=${seat} AND slot IS NOT NULL AND seen>${now-fresh} RETURNING seat`;
    check(changed,409,'closed');
  }else if(action==='say'){
    await say(sql,id,seat,peer,q.text,now,check);
  }else if(!send){
    check(['request','accept','dismiss','block','unblock'].includes(action));
    await interact(sql,id,seat,peer,action,now,check,nonce);
  }
  const body=send?JSON.stringify(publicPose(q.pose,now,check)):null;
  // A movement tick, the global roster and this visit's direct inbox
  // share one snapshot. Overlap the cursor slightly for delayed commits.
  const second=Math.floor(now/1000);
  const since=Number.isSafeInteger(q.after)?Math.max(second-600,Math.min(second,q.after)-2):second-600;
  const [r]=send&&q.directory===true?[await frame(sql,{id,seat,seq,now,since,pose:JSON.parse(body),compact:q.compact===true,pack:q.pack===1,publicName})]:await sql`WITH changed AS (
      UPDATE kb_live SET pose=${body}::jsonb,seq=${send?seq:0},seen=greatest(seen,${now})
      WHERE ${send}::boolean AND uid=${id} AND seat=${seat} AND slot IS NOT NULL AND seen>${now-reserve}
        AND seq<${send?seq:0} AND EXISTS(SELECT 1 FROM kb_social WHERE uid=${id} AND policy IN ('open','ask'))
      RETURNING slot,seq,named,handle
    ), me AS (
      SELECT slot,seq,named,handle,false AS stale FROM changed UNION ALL
      SELECT slot,seq,named,handle,${send}::boolean FROM kb_live WHERE uid=${id} AND seat=${seat} AND slot IS NOT NULL
        AND seen>${now-reserve} AND NOT EXISTS(SELECT 1 FROM changed)
    ) SELECT me.slot,me.seq,me.stale,me.named,me.handle,s.policy,
    (SELECT taken FROM kb_live WHERE uid=${id} AND seat=${seat}) AS taken,
    (SELECT list_visit FROM kb_live WHERE uid=${id} AND seat=${seat}) AS listing,
    (SELECT max(id) FROM kb_posts WHERE thread='square') AS latest,
    (SELECT jsonb_agg(m) FROM (SELECT DISTINCT ON (p.thread) p.thread,p.id,u.seat FROM kb_posts p
        LEFT JOIN kb_read r ON r.uid=${id} AND r.thread=p.thread
        LEFT JOIN kb_live u ON u.uid=p.sender AND u.slot IS NOT NULL AND u.seen>${now-fresh}
        WHERE p.recipient=${id} AND p.id>coalesce(r.upto,0) AND NOT EXISTS(SELECT 1 FROM kb_live_blocks
          WHERE (actor=${id} AND subject=p.sender) OR (actor=p.sender AND subject=${id}))
        ORDER BY p.thread,p.id DESC LIMIT 60) m) AS unread,
    (SELECT max((pose->>'busLag')::int) FROM kb_live WHERE slot IS NOT NULL AND seen>${now-2200} AND pose ? 'busLag') AS lag,
    (SELECT jsonb_build_array(seat,expires) FROM kb_live_shuttle WHERE expires>${now}) AS shuttle,
    (SELECT race FROM kb_live_race WHERE pool=0) AS race,
    (SELECT laps->'invites' FROM kb_live_race WHERE pool=0) AS invites,
    (SELECT jsonb_agg(n) FROM (
      SELECT sender,recipient,stamp,body FROM kb_live_notes
        WHERE (recipient=${seat} OR sender=${seat}) AND stamp>=${since}
        ORDER BY stamp DESC,sender LIMIT 48) n) AS notes,
    (SELECT jsonb_agg(jsonb_build_object('pid',v.seat,'slot',v.slot,'at',v.seen,'p',v.pose-'band','partyPid',(SELECT g.players->v.uid->>'pid' FROM kb_trips g WHERE g.room=s.hub AND s.hub=u.hub
        AND g.village AND g.expires>now() AND g.players ? s.uid AND g.players ? v.uid),'handle',v.handle,'first',CASE WHEN v.named THEN u.nick END,
        'friendCode',CASE WHEN f.status='friend' THEN u.code END,
        'relation',CASE WHEN f.status='friend' THEN 'friend'
             WHEN e.status='request' AND e.stamp>${now-requestLife} THEN
               CASE WHEN e.origin=${seat} AND e.target=v.seat THEN 'sent'
                    WHEN e.target=${seat} AND e.origin=v.seat THEN 'incoming' END END) ORDER BY v.slot)
      FROM kb_live v JOIN kb_social u ON u.uid=v.uid
      LEFT JOIN kb_live_edges e ON e.a=least(v.uid,${id}::text) AND e.b=greatest(v.uid,${id}::text)
      LEFT JOIN kb_pals f ON f.a=least(v.uid,${id}::text) AND f.b=greatest(v.uid,${id}::text)
      WHERE v.slot IS NOT NULL AND v.uid<>${id} AND v.seen>${now-fresh}
        AND u.policy IN ('open','ask') AND NOT EXISTS(SELECT 1 FROM kb_live_blocks
          WHERE (actor=${id} AND subject=v.uid) OR (actor=v.uid AND subject=${id}))) AS peers,
    (SELECT jsonb_agg(b) FROM (SELECT ref,alias FROM kb_live_blocks WHERE actor=${id}
      ORDER BY stamp DESC LIMIT 40) b) AS blocked
    FROM me JOIN kb_social s ON s.uid=${id}`;
  check(r,409,'closed');check(['open','ask'].includes(r.policy),409,'private');
  // Older clients assume every peer has a pose and can be drawn on the map.
  const peers=(r.peers||[]).filter(v=>!v.p.away||q.directory===true).map(({pid,slot,p,at,debut,relation,friendCode,first,handle,partyPid,name})=>({
    ...p,...(p.gestureAt<=now-8000?{gesture:'',gestureAt:0}:{}),
    pid,at,...(debut?{debut:true}:{}),...(handle&&first?{handle}:{}),...(partyPid?{together:true,partyPid}:{}),name:name||publicName(pid,slot,first),...(relation?{relation}:{}),...(friendCode?{friendCode}:{})
  }));
  const blocked=(r.blocked||[]).map(u=>({pid:u.ref,name:u.alias}));
  const race=raceSummary(r.race,seat,peers,now);
  const event=q.festival&&!r.stale?await festival(sql,id,seat,now,q.festival,check):null;
  const outlying=r.outlying||[];
  // Fingerprint the already permission-filtered directory, not coordinates
  // or timestamps. A departure, block, rename, or range crossing invalidates it
  // immediately. Older clients always receive a full snapshot.
  let distant=outlying.length?{outlying}:{};
  if(q.directory&&q.pack===1&&typeof q.farTag==='string'&&outlying.length){
    const tag=createHash('sha256').update(JSON.stringify(outlying.map(
      ([pid,name,,,,car,,,rider,handle,fest,debut])=>[pid,name,car,rider,handle,fest,debut]))).digest('base64url').slice(0,22);
    distant=tag===q.farTag?{farSame:tag}:{farTag:tag,outlying};
  }
  const visible=new Set(peers.map(u=>u.pid));
  for(const v of outlying)visible.add(v[0]);
  // A pending one-to-one invitation never appears in the village directory.
  const candidate=!race||race.phase==='done'?r.invites?.find(i=>i.until>now&&
    (i.from===seat&&visible.has(i.to)||i.to===seat&&!i.declined&&visible.has(i.from))):null;
  const invite=candidate&&{id:candidate.id,from:candidate.from,to:candidate.to,horse:candidate.horse,
    route:candidate.route,night:candidate.night,until:candidate.until,declined:candidate.declined};
  const notes=(r.notes||[]).reverse().filter(n=>visible.has(n.sender===seat?n.recipient:n.sender));
  return {seat,...(enter||action==='listing'?{listing:!!r.listing}:{}),...(q.directory?{square:true,latest:Number(r.latest||0),unread:r.unread||[],profile:!!r.handle,canShare:!!user.username}:{}),slot:r.slot%12,...(enter?{spawn:r.slot}:{}),seq:Number(r.seq),now,named:!!r.named,name:publicName(seat,r.slot,r.named?user.name:''),peers,...distant,count:1+peers.length+outlying.length,notes,
    busLag:r.lag||0,shuttle:r.shuttle?[visible.has(r.shuttle[0])||r.shuttle[0]===seat?r.shuttle[0]:'',Number(r.shuttle[1])]:null,
    ...(r.taken?.at>now-10000?{taken:r.taken}:{}),blocked,race,...(invite?{invite}:{}),event,...(r.stale?{stale:true}:{})};
}
