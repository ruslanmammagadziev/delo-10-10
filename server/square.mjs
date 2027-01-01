// Only authenticated village visits can post or read. Conversation handles are
// opaque and survive a new seat. Telegram account IDs never leave this module.
import {voiceOnly} from './direct.mjs';
const valid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24}$/.test(v);
export async function squareSchema(sql){
  await sql`ALTER TABLE kb_trips ADD COLUMN IF NOT EXISTS village boolean NOT NULL DEFAULT false`;
  await sql`ALTER TABLE kb_live ADD COLUMN IF NOT EXISTS handle text`;
  await sql`CREATE TABLE IF NOT EXISTS kb_dialog(
    ref text PRIMARY KEY,a text NOT NULL,b text NOT NULL,UNIQUE(a,b))`;
  await sql`CREATE TABLE IF NOT EXISTS kb_posts(
    id bigserial PRIMARY KEY,thread text NOT NULL,sender text NOT NULL,recipient text NOT NULL,
    nick text NOT NULL,stamp bigint NOT NULL,body text NOT NULL,UNIQUE(sender,stamp))`;
  await sql`CREATE INDEX IF NOT EXISTS kb_posts_history ON kb_posts(thread,id DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS kb_posts_unseen ON kb_posts(recipient,id DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS kb_read(uid text NOT NULL,thread text NOT NULL,
    upto bigint NOT NULL,PRIMARY KEY(uid,thread))`;
}

async function voice(sql,id,{seat,peer,key,other,sdp,channel},now,check){
  check([seat,peer,key,other].every(valid)&&seat!==peer);
  if(sdp!=null)check(voiceOnly(sdp));
  const [r]=await sql`WITH pair AS (
    SELECT a.seat FROM kb_live a JOIN kb_live b ON b.seat=${peer}
      JOIN kb_social x ON x.uid=a.uid JOIN kb_social y ON y.uid=b.uid
      WHERE a.uid=${id} AND a.seat=${seat} AND a.slot IS NOT NULL AND b.slot IS NOT NULL
        AND x.policy IN ('ask','open') AND y.policy IN ('ask','open')
        AND least(a.seen,b.seen)>${now-4500}
        AND CASE WHEN ${channel==='patrol'}::boolean THEN
          a.pose->>'band'=${key} AND b.pose->>'band'=${other}
          AND EXISTS(SELECT 1 FROM kb_commons c WHERE c.village=1
            AND c.doc->'users'->a.uid->'work'->>'seat'=a.seat
            AND c.doc->'users'->b.uid->'work'->>'seat'=b.seat
            AND c.doc->'users'->a.uid->'work'->>'role'='patrol'
            AND c.doc->'users'->b.uid->'work'->>'role'='patrol')
        ELSE a.pose->>'talk'=${key} AND b.pose->>'talk'=${other}
        AND a.pose->>'inside'=b.pose->>'inside'
        AND CASE WHEN a.pose->>'inside'='10'
          THEN ((a.pose->>'ix')::float-(b.pose->>'ix')::float)^2+((a.pose->>'iz')::float-(b.pose->>'iz')::float)^2
          ELSE ((a.pose->>'x')::float-(b.pose->>'x')::float)^2+((a.pose->>'z')::float-(b.pose->>'z')::float)^2 END < 900 END
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=a.uid AND subject=b.uid) OR (actor=b.uid AND subject=a.uid))
  ), clean AS (DELETE FROM kb_direct WHERE room='square' AND expires<=now()
     AND NOT (sender=${seat} AND target=${peer})),
  publish AS (
    INSERT INTO kb_direct(room,sender,target,local_key,remote_key,description,expires)
    SELECT 'square',${seat},${peer},${key},${other},${sdp||''},now()+interval '20 seconds'
    FROM pair WHERE ${!!sdp}::boolean
    ON CONFLICT(room,sender,target) DO UPDATE SET local_key=excluded.local_key,
      remote_key=excluded.remote_key,description=excluded.description,expires=excluded.expires
  ), consume AS (
    DELETE FROM kb_direct USING pair WHERE room='square' AND sender=${peer} AND target=${seat}
      AND local_key=${other} AND remote_key=${key} AND expires>now() RETURNING description
  ) SELECT (SELECT description FROM consume) AS sdp FROM pair`;
  return {allowed:!!r,sdp:r?.sdp||''};
}
export async function square(sql,{id},q,check,nonce,publicName){
  const now=Date.now(),{seat,peer,action}=q;
  check(valid(seat));
  if(action==='voice')return voice(sql,id,q,now,check);
  check(['rooms','history','post'].includes(action));
  const [me]=await sql`SELECT l.slot,l.named,s.nick FROM kb_live l JOIN kb_social s USING(uid)
    WHERE l.uid=${id} AND seat=${seat} AND slot IS NOT NULL AND l.seen>${now-12000}
    AND s.policy IN ('ask','open')`;
  check(me,409,'closed');
  if(action==='rooms'){
    const rows=await sql`SELECT d.ref,p.body,p.stamp,p.sender=${id} AS mine,u.seat,
      u.slot,CASE WHEN u.named THEN s.nick END AS first,n.nick,p.id>coalesce(r.upto,0) AND p.sender<>${id} AS unread
      FROM kb_dialog d JOIN kb_social s ON s.uid=CASE WHEN d.a=${id} THEN d.b ELSE d.a END
      JOIN LATERAL (SELECT * FROM kb_posts WHERE thread=d.ref ORDER BY id DESC LIMIT 1) p ON true
      LEFT JOIN LATERAL (SELECT nick FROM kb_posts WHERE thread=d.ref AND sender=s.uid ORDER BY id DESC LIMIT 1) n ON true
      LEFT JOIN kb_live u ON u.uid=s.uid AND u.slot IS NOT NULL AND u.seen>${now-12000} AND s.policy IN ('ask','open')
      LEFT JOIN kb_read r ON r.uid=${id} AND r.thread=d.ref
      WHERE (d.a=${id} OR d.b=${id}) AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE
        (actor=${id} AND subject=s.uid) OR (subject=${id} AND actor=s.uid))
      ORDER BY p.id DESC LIMIT 60 OFFSET ${Math.max(0,Math.min(100000,Number.isSafeInteger(q.offset)?q.offset:0))}`;
    return {rooms:rows.map(({ref,body,stamp,mine,seat,slot,first,nick,unread})=>({ref,body,stamp,mine,peer:seat,
      name:seat?publicName(seat,slot,first):nick||'Собеседник',unread}))};
  }
  let ref=q.ref,to='',online=false,offline=false,activePeer,title='Чат села';
  if(ref!=='square'){
    check(valid(ref)||valid(peer)&&peer!==seat);
    const [person]=await sql`SELECT s.uid,l.slot,l.seat,CASE WHEN l.named THEN s.nick END AS first,d.ref,
        y.list_visit AND y.resident IS NOT NULL AND (y.recent_slot IS NOT NULL OR y.slot IS NOT NULL) AND s.policy IN ('ask','open') AS visible,
        y.seat AS last_seat,coalesce(y.slot,y.recent_slot) AS recent_slot,CASE WHEN y.named THEN s.nick END AS label,
        (SELECT nick FROM kb_posts WHERE thread=d.ref AND sender=s.uid ORDER BY id DESC LIMIT 1) AS previous
      FROM kb_social s LEFT JOIN kb_live l ON l.uid=s.uid AND l.slot IS NOT NULL AND l.seen>${now-12000} AND s.policy IN ('ask','open')
      LEFT JOIN kb_live y ON y.uid=s.uid
      LEFT JOIN kb_dialog d ON d.a=least(${id}::text,s.uid) AND d.b=greatest(${id}::text,s.uid)
      WHERE s.uid<>${id} AND CASE WHEN ${valid(ref)} THEN d.ref=${ref||''} ELSE l.seat=${peer||''} END
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=${id} AND subject=s.uid) OR (subject=${id} AND actor=s.uid))`;
    check(person,409,'expired');
    to=person.uid;activePeer=person.seat;online=!!activePeer;ref=person.ref;
    offline=!online&&!!person.visible;
    title=online?publicName(person.seat,person.slot,person.first):offline?publicName(person.last_seat,person.recent_slot,person.label):person.previous||'Собеседник';
    if(action==='post'&&!ref){
      const [row]=await sql`INSERT INTO kb_dialog AS d(ref,a,b) VALUES(${nonce()},least(${id}::text,${to}::text),greatest(${id}::text,${to}::text))
        ON CONFLICT(a,b) DO UPDATE SET ref=d.ref RETURNING ref`;
      ref=row.ref;
    }
    if(!ref)return {title,online,messages:[]};
  }
  const pub=ref==='square';
  if(action==='post'){
    check(pub||online||offline,409,'expired');
    const text=typeof q.text==='string'&&q.text.replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim();
    check(text&&text.length<=240,400,'message');
    const stamp=Math.floor(now/1000);
    const [sent]=await sql`WITH clean AS (DELETE FROM kb_posts WHERE thread='square' AND stamp<${stamp-3600})
      INSERT INTO kb_posts(thread,sender,recipient,nick,stamp,body)
      SELECT ${ref},${id},${to},${publicName(seat,me.slot,me.named?me.nick:'')},${stamp},${text}
      WHERE (SELECT count(*) FROM kb_posts WHERE sender=${id} AND stamp>${stamp-15})<8
        AND EXISTS(SELECT 1 FROM kb_live WHERE uid=${id} AND seat=${seat} AND slot IS NOT NULL)
        AND (${pub} OR EXISTS(SELECT 1 FROM kb_live l JOIN kb_social s USING(uid) WHERE uid=${to}
          AND s.policy IN ('ask','open') AND ((slot IS NOT NULL AND l.seen>${now-12000})
            OR (l.list_visit AND l.resident IS NOT NULL AND coalesce(l.slot,l.recent_slot) IS NOT NULL))))
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=${id} AND subject=${to}) OR (subject=${id} AND actor=${to}))
      ON CONFLICT DO NOTHING RETURNING id`;
    check(sent,429,'later');
  }
  const before=Number.isSafeInteger(q.before)&&q.before>0?q.before:Number.MAX_SAFE_INTEGER;
  const rows=await sql`SELECT p.id,p.body,p.stamp,p.sender=${id} AS mine,p.nick,l.seat,l.slot,CASE WHEN l.named THEN s.nick END AS first
    FROM kb_posts p LEFT JOIN kb_social s ON s.uid=p.sender
    LEFT JOIN kb_live l ON l.uid=p.sender AND l.slot IS NOT NULL AND l.seen>${now-12000} AND s.policy IN ('ask','open')
    WHERE p.thread=${ref} AND p.id<${before} AND (NOT ${pub} OR p.stamp>=${Math.floor(now/1000)-3600})
      AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=${id} AND subject=p.sender) OR (subject=${id} AND actor=p.sender))
    ORDER BY p.id DESC LIMIT 51`;
  if(!pub&&rows.length&&!q.before)await sql`INSERT INTO kb_read(uid,thread,upto) VALUES(${id},${ref},${rows[0].id})
    ON CONFLICT(uid,thread) DO UPDATE SET upto=greatest(kb_read.upto,excluded.upto)`;
  const messages=rows.slice(0,50).reverse().map(({id,body,stamp,mine,nick,seat,slot,first})=>({
    id:Number(id),body,stamp,mine,...(pub?{peer:seat,name:seat?publicName(seat,slot,first):'Житель'}:{})}));
  return {messages,more:rows.length>50,ref,title,peer:activePeer,online:pub||online,...(offline?{offline:true}:{})};
}