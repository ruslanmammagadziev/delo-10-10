// Separate signed launches from public village visits. No session trail, launch
// token, account id, Telegram photo or location is returned by the directory.
import {VillageRules as R} from './village_rules.mjs';
import {walletSummary} from './taxi_bank.mjs';
import {publicName} from './live.mjs';
const day=86400000,active=45000;
export async function residentSchema(sql){
  await sql`ALTER TABLE kb_players ADD COLUMN IF NOT EXISTS joined_ms bigint`;
  await sql`CREATE TABLE IF NOT EXISTS kb_activity(
    uid text PRIMARY KEY, tag text UNIQUE NOT NULL, seen bigint NOT NULL, duration bigint NOT NULL DEFAULT 0,
    sessions int NOT NULL DEFAULT 1, peak int NOT NULL DEFAULT 0)`;
  await sql`CREATE INDEX IF NOT EXISTS kb_active_recent ON kb_activity(seen)`;
  await sql`ALTER TABLE kb_live ADD COLUMN IF NOT EXISTS resident text,
    ADD COLUMN IF NOT EXISTS debut bigint, ADD COLUMN IF NOT EXISTS portrait int,
    ADD COLUMN IF NOT EXISTS minutes_ms bigint NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS sampled bigint,
    ADD COLUMN IF NOT EXISTS driving jsonb NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS victories int NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS equestrian int NOT NULL DEFAULT 0`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS kb_resident_ref ON kb_live(resident) WHERE resident IS NOT NULL`;
}
const owner=tag=>!!tag&&tag===process.env.KUBACHI_OWNER_REF?.trim();
export {owner as isVillageOwner};
export async function activity(sql,id,nonce,launch=false){
  const now=Date.now();
  // Only server time counts. Overlapping windows of one account share the
  // same clock. No credit for a long sleep or for a stale pose.
  const [r]=await sql`WITH a AS (
    INSERT INTO kb_activity AS t(uid,tag,seen)
    VALUES(${id},${Buffer.from(nonce(),'base64url').toString('hex').slice(0,16).toUpperCase()},${now})
    ON CONFLICT(uid) DO UPDATE SET
      duration=t.duration+CASE WHEN excluded.seen-t.seen BETWEEN 1 AND ${active} THEN excluded.seen-t.seen ELSE 0 END,
      sessions=t.sessions+(excluded.seen-t.seen>${active})::int,seen=greatest(t.seen,excluded.seen)
    RETURNING tag,seen
  ), sample AS (
    SELECT l.uid,l.pose->>'car' AS car,CASE WHEN ${now}::bigint-l.sampled BETWEEN 1 AND ${active}
      THEN ${now}::bigint-l.sampled ELSE 0 END AS dt
    FROM kb_live l WHERE l.uid=${id} AND l.slot IS NOT NULL AND l.seen>${now-12000}
      AND l.list_visit AND l.resident IS NOT NULL AND (l.sampled IS NULL OR l.sampled<${now})
  ), measured AS (
    UPDATE kb_live l SET sampled=${now},minutes_ms=minutes_ms+s.dt,
      portrait=coalesce((pose->>'hero')::int,portrait),
      driving=CASE WHEN s.car::int>=0 AND (pose->>'riding') IS DISTINCT FROM 'true'
        THEN jsonb_set(driving,ARRAY[s.car],to_jsonb(coalesce((driving->>s.car)::bigint,0)+s.dt)) ELSE driving END
    FROM sample s WHERE l.uid=s.uid AND (l.sampled IS NULL OR l.sampled<${now}) AND l.list_visit AND l.slot IS NOT NULL
  ) SELECT tag FROM a`;
  if(launch)await sql`UPDATE kb_activity SET peak=greatest(peak,(SELECT count(*)::int FROM kb_activity
    WHERE seen>${now-active})) WHERE uid=${id}`;
  return launch?{tag:r.tag,owner:owner(r.tag)}:{ok:true};
}
export async function census(sql,id,check){
  const [user]=await sql`SELECT tag FROM kb_activity WHERE uid=${id}`;
  check(owner(user?.tag),403,'denied');
  const now=Date.now(),morning=Math.floor((now+10800000)/day)*day-10800000;
  const [r]=await sql`SELECT count(*) FILTER(WHERE seen>${now-active})::int AS online,
    count(*) FILTER(WHERE seen>${now-day})::int AS daily,count(*) FILTER(WHERE seen>${now-7*day})::int AS weekly,
    count(*) FILTER(WHERE seen>${now-30*day})::int AS monthly,coalesce(max(peak),0) AS peak,
    (SELECT count(*)::int FROM kb_players) AS total,
    (SELECT count(*)::int FROM kb_players WHERE joined_ms>=${morning}) AS newcomers,
    coalesce(round(sum(duration)/nullif(sum(sessions),0)/1000),0)::int AS average
    FROM kb_activity`;
  return {...r,peak:Math.max(r.online,r.peak)};
}
const windows={now:0,day:1,week:7,month:30,all:Infinity,friends:Infinity};
const valid=x=>typeof x==='string'&&/^[\w-]{24}$/.test(x);
export async function residents(sql,id,q,check,nonce){
  const {seat,action,ref,period='day'}=q,now=Date.now();
  // Personal counters belong to the authenticated account, even during
  // a private trip. Never use a client-provided seat or profile id here.
  if(action==='self'){
    const [me]=await sql`SELECT a.tag,a.duration,a.sessions,s.nick,l.portrait,l.driving,l.victories,l.equestrian,
      (SELECT doc->'users'->(${id}::text) FROM kb_commons WHERE village=1) AS wallet
      FROM kb_activity a LEFT JOIN kb_live l USING(uid) LEFT JOIN kb_social s USING(uid)
      WHERE a.uid=${id}`;
    check(me,409,'closed');
    const car=Object.entries(me.driving||{}).sort((a,b)=>b[1]-a[1])[0],job=me.wallet?.work,role=job?.role;
    return {...walletSummary(me.wallet),name:me.nick||'Житель',hero:me.portrait,minutes:Math.floor(Number(me.duration)/60000),sessions:me.sessions,
      wins:me.victories||0,horses:me.equestrian||0,owner:owner(me.tag),
      ...(car?{car:+car[0]}:{}),...(Object.hasOwn(R.roles,role)?{role,level:R.career(role,job.record?.[role]).step+1}:{})};
  }
  // A private party has no village seat. Its read-only history may
  // include published visits only, without session or contact handles.
  const history=action==='history';
  check((history||valid(seat))&&Object.hasOwn(windows,period)&&['list','history','card','request','accept','cancel','chat','block'].includes(action));
  const list=history||action==='list',single=!list;
  check(list||valid(ref));
  const [me]=history?await sql`SELECT 1 FROM kb_social WHERE uid=${id} AND policy IN ('ask','open')`:
    await sql`SELECT 1 FROM kb_live l JOIN kb_social s USING(uid)
    WHERE l.uid=${id} AND l.slot IS NOT NULL AND l.seat=${seat} AND l.seen>${now-12000} AND s.policy IN ('ask','open')`;
  check(me,409,'closed');
  const floor=Number.isFinite(windows[period])?now-day*windows[period]:0;
  const rows=await sql`WITH population AS (
    SELECT l.uid,l.seat,coalesce(l.slot,l.recent_slot) AS slot,l.seen,l.list_visit,
      CASE WHEN l.named THEN s.nick END AS first,l.resident,
      (l.slot IS NOT NULL AND l.seen>${now-12000}) AS online,
      coalesce((l.pose->>'hero')::int,l.portrait,0) AS hero,f.status,f.sender=${id} AS sent,
      CASE WHEN ${single} THEN l.driving END AS driving,l.minutes_ms,l.victories,l.equestrian
    FROM kb_live l JOIN kb_social s USING(uid)
    LEFT JOIN kb_pals f ON f.a=least(${id}::text,l.uid) AND f.b=greatest(${id}::text,l.uid)
    WHERE l.uid<>${id} AND s.policy IN ('ask','open') AND coalesce(l.slot,l.recent_slot) IS NOT NULL
      AND (NOT ${history} OR l.list_visit)
      AND NOT EXISTS(SELECT 1 FROM kb_live_blocks b WHERE
        (b.actor=${id} AND b.subject=l.uid) OR (b.actor=l.uid AND b.subject=${id}))
  ) SELECT * FROM population WHERE CASE WHEN ${single} THEN
    (online AND seat=${single?ref:''}) OR (list_visit AND resident=${single?ref:''})
    WHEN ${period==='now'} THEN online
    -- Older public visits can lack a card. Show the visit without
    -- manufacturing a contact reference or reviving forgotten records.
    ELSE (list_visit AND seen>${floor})
      OR (online AND ${period==='friends'||period==='all'}) END
    AND (${single||period!=='friends'} OR status='friend')
    ORDER BY online DESC,seen DESC,seat`;
  const present=r=>({
    ref:history?'':r.list_visit&&r.resident||(r.online?r.seat:''),name:publicName(r.seat,r.slot,r.first),hero:r.hero,
    ...(r.online?{online:true,...(history?{}:{peer:r.seat})}:{ago:Math.floor((now-r.seen)/60000)}),
    relation:r.status==='friend'?'friend':r.status==='request'?r.sent?'sent':'incoming':''
  });
  if(history&&period==='day'&&q.preview){
    // Pick recent departures before pagination, even if 32+ people are
    // still playing. The map already lists live players separately.
    const recent=q.preview==='departures'?rows.filter(r=>!r.online):rows;
    return {people:recent.slice(0,4).map(present),total:rows.length};
  }
  if(list){
    const search=String(q.search||'').trim().toLowerCase().slice(0,40);
    const items=rows.map(present).filter(v=>!search||v.name.toLowerCase().includes(search));
    const pages=Math.max(1,Math.ceil(items.length/32));
    const page=Number.isSafeInteger(q.page)?Math.max(0,Math.min(pages-1,q.page)):0;
    return {people:items.slice(page*32,page*32+32),page,pages,total:items.length};
  }
  const t=rows[0];check(t,409,'expired');
  const u=t.uid,p=present(t);
  if(action==='card'){
    const [doc]=await sql`SELECT doc->'users'->(${u}::text)->'work' AS job FROM kb_commons WHERE village=1`;
    const job=doc?.job,role=job?.role||Object.keys(job?.record||{}).sort((a,b)=>job.record[b].count-job.record[a].count)[0];
    const car=Object.entries(t.driving||{}).sort((a,b)=>b[1]-a[1])[0];
    return {...p,minutes:Math.floor(t.minutes_ms/60000),wins:t.victories,horses:t.equestrian,
      ...(car?{car:+car[0]}:{}),...(Object.hasOwn(R.roles,role)?{role,level:R.career(role,job.record?.[role]).step+1}:{})};
  }
  if(action==='chat'){
    const [d]=await sql`INSERT INTO kb_dialog AS d(ref,a,b) VALUES(${nonce()},least(${id}::text,${u}::text),greatest(${id}::text,${u}::text))
      ON CONFLICT(a,b) DO UPDATE SET ref=d.ref RETURNING ref`;
    return {thread:d.ref};
  }
  if(action==='block'){
    await sql`WITH block AS (INSERT INTO kb_live_blocks(actor,subject,alias,ref,stamp)
      VALUES(${id},${u},${p.name},${nonce()},${now}) ON CONFLICT(actor,subject) DO NOTHING)
      DELETE FROM kb_pals WHERE a=least(${id}::text,${u}::text) AND b=greatest(${id}::text,${u}::text) AND status='request'`;
    return {ok:true};
  }
  const [ok]=action==='request'?await sql`INSERT INTO kb_pals AS f(a,b,sender,status,stamp)
    SELECT least(${id}::text,${u}::text),greatest(${id}::text,${u}::text),${id},'request',${now}::bigint
    WHERE (SELECT count(*) FROM kb_pals WHERE sender=${id} AND stamp>${now-60000})<10
    ON CONFLICT(a,b) DO UPDATE SET sender=excluded.sender,status='request',stamp=excluded.stamp
      WHERE f.status='closed' AND (f.sender=${id} OR f.stamp<${now-day}) RETURNING a`:
    await sql`UPDATE kb_pals SET status=${action==='accept'?'friend':'closed'},stamp=${now}
      WHERE a=least(${id}::text,${u}::text) AND b=greatest(${id}::text,${u}::text)
      AND status='request' AND (sender<>${id} OR ${action==='cancel'}) RETURNING a`;
  check(ok,409,'later');
  return {ok:true};
}
