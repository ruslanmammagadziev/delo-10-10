import {takeCar} from './car_take.mjs';
import {craftSchema,craft} from './craft.mjs';
import {walletSummary,taxiStatus,collectTaxi} from './taxi_bank.mjs';
import {commonsSchema,commons} from './commons.mjs';
import {residentSchema,activity,census,residents} from './residents.mjs';
import {liveRace} from './live_race.mjs';
import {square,squareSchema} from './square.mjs';
import {liveSchema,live,exitLive,publicName} from './live.mjs';
import {trackSchema,personalTracks} from './my_tracks.mjs';
import {yardSchema,yard} from './yard.mjs';
import {clanSchema,clan,storeItem} from './clans.mjs';
import {marketSchema,marketTrade} from './market_trade.mjs';
import {socialSchema,social,party} from './social.mjs';
import {createTrips,trip} from './trip.mjs';
import {createPublicKey, verify, randomBytes, createHmac} from 'node:crypto';

import {bots} from './telegram_bot.mjs';
const telegramKey=createPublicKey({format:'der',type:'spki',key:Buffer.from(
  '302a300506032b6570032100'+'e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d','hex')});
const nonce=()=>randomBytes(18).toString('base64url');
export class GameError extends Error {
  constructor(status,message){super(message);this.status=status}
}
const check=(ok,status=400,code='invalid')=>{if(!ok)throw new GameError(status,code)};
export function identity(raw,key=telegramKey){
  check(typeof raw==='string'&&raw.length<=12000,401,'telegram');
  const entries=new URLSearchParams(raw);
  check(new Set(entries.keys()).size===entries.size,401,'telegram');
  const sig=entries.get('signature');
  entries.delete('signature');entries.delete('hash');
  const age=Date.now()/1000-Number(entries.get('auth_date'));
  check(sig&&age>=-60&&age<86400,401,'telegram');
  const data=[...entries].map(([k,v])=>k+'='+v).sort().join('\n');
  const signature=Buffer.from(sig,'base64url');
  const bot=bots.find(b=>verify(null,Buffer.from(b.id+':WebAppData\n'+data),key,signature));
  check(bot,401,'telegram');
  let user;
  try{user=JSON.parse(entries.get('user'))}catch{}
  check(Number.isSafeInteger(user?.id)&&user.id>0,401,'telegram');
  return {id:String(user.id),botId:bot.id,...(/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(user.username||'')?{username:user.username}:{}),name:String(user.first_name||'Гость').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim().slice(0,22)||'Гость'};
}
import {createDirect,rendezvous} from './direct.mjs';
import {raceBankSchema,racePay,raceRefunds} from './cup_bank.mjs';
import {nightSchema,nightList} from './night_prize.mjs';
export async function schema(sql){
  await nightSchema(sql);
  await raceBankSchema(sql);
  await trackSchema(sql);
  await createTrips(sql);
  await socialSchema(sql);
  await liveSchema(sql);
  await squareSchema(sql);
  await commonsSchema(sql);
  await craftSchema(sql);
  await clanSchema(sql);
  await marketSchema(sql);
  await createDirect(sql);
  await yardSchema(sql);
  await sql`CREATE TABLE IF NOT EXISTS kb_silver (
    ref text PRIMARY KEY, uid text NOT NULL, target text NOT NULL, amount integer NOT NULL,
    sender text NOT NULL, recipient text NOT NULL, claimed boolean NOT NULL DEFAULT false,
    created timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS kb_players (
    uid text PRIMARY KEY, nick text NOT NULL, rev integer NOT NULL DEFAULT 0,
    state jsonb, changed timestamptz NOT NULL DEFAULT now())`;
  await sql`ALTER TABLE kb_players ADD COLUMN IF NOT EXISTS last_supply text`;
  await residentSchema(sql);
  await sql`CREATE TABLE IF NOT EXISTS kb_bonds (
    a text NOT NULL, b text NOT NULL, since timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(a,b))`;
  await sql`CREATE TABLE IF NOT EXISTS kb_rooms (
    owner text PRIMARY KEY, room text UNIQUE NOT NULL, invite text UNIQUE,
    guest text, host_pose jsonb, guest_pose jsonb,
    seen timestamptz NOT NULL DEFAULT now(), guest_seen timestamptz,
    until_at timestamptz NOT NULL DEFAULT now()+interval '1 hour')`;
}
function publicHome(state){
  const f=state?.farm||{},farm={beds:[0,0],hidden:[],paint:[0,1,2].includes(f.paint)?f.paint:0};
  for(const k of ['flooring','wing','upper','balcony','layout','tea','pots','garden','well','cow','paltar','familyMark','weddingBands','souvenir0','souvenir1'])farm[k]=!!f[k];
  const bought=Array.from({length:8},(_,i)=>i).filter(i=>Array.isArray(state?.bought)&&state.bought.includes(i)&&!(Array.isArray(f.hidden)&&f.hidden.includes(i)));
  return {farm,bought,pattern:!!state?.pattern,days:state?.days>=7?7:0,cases:{solved:[0,1].map(i=>!!state?.cases?.solved?.[i])},town:{trust:[0,1,2].map(i=>state?.town?.trust?.[i]>=2?2:0)}};
}
function pose(p,name){
  check([p?.x,p?.z,p?.a].every(Number.isFinite));
  const limit=(n,min,max)=>Math.round(100*Math.min(max,Math.max(min,n)))/100;
  return {name,x:limit(p.x,91.2,101.9),z:limit(p.z,.18,5.1),a:limit(p.a,-7,7),
    model:[0,1,5,6,9,19].includes(p.model)?p.model:5,
    act:['tea','dance','wave','gift'].includes(p.act)?p.act:'',mark:Number.isSafeInteger(p.mark)?p.mark:0};
}
export async function play(sql,{id,name,username,botId},q){
  check(q&&typeof q==='object');
  const {op,room,invite}=q;
  if(op==='takeCar')return takeCar(sql,id,q,check);
  if(op==='residents')return residents(sql,id,q,check,nonce);
  if(op==='census')return census(sql,id,check);
  if(op==='activity')return activity(sql,id,nonce);
  if(op==='voiceIce'){
    const urls=(process.env.TURN_URLS||'').split(',').map(s=>s.trim()).filter(s=>/^turns?:[a-z0-9.-]+:\d+(\?transport=(tcp|udp))?$/i.test(s));
    if(!urls.length||!process.env.TURN_SECRET)return {};
    const username=Math.floor(Date.now()/1000+3600)+':'+nonce();
    const credential=createHmac('sha1',process.env.TURN_SECRET).update(username).digest('base64');
    return {urls,username,credential};
  }
  if(op==='liveRace')return liveRace(sql,{id,name},q,check,nonce);
  if(op==='craft')return craft(sql,{id},q,check,nonce);
  if(op==='taxiStatus')return taxiStatus(sql,id,q,check);
  if(op==='taxiCollect')return collectTaxi(sql,id,q,check,nonce);
  if(op==='commons'||op==='taxiPay')return commons(sql,{id},q,check,nonce);
  if(op==='square')return square(sql,{id,name},q,check,nonce,publicName);
  if(op==='live'){
    const sync=()=>live(sql,{id,name,username},q,check,nonce);
    try{return await sync()}catch(error){
      // A player already in the village may poll the new worker before
      // the first admission ran migrations. Retry only the missing column.
      if(q.action!=='sync'||error.code!=='42703'||!error.message?.includes('taken'))throw error;
      await sql`ALTER TABLE kb_live ADD COLUMN IF NOT EXISTS taken jsonb`;
      return sync();
    }
  }
  if(op==='tripOpen')await sql`DELETE FROM kb_direct WHERE expires<=now()`;
  if(op==='social')return social(sql,{id,name,botId},q,check,nonce);
  if(op==='tripLeave'||op==='tripOpen'||op==='tripJoin'){
    const r=op==='tripLeave'||q.social||q.friend?
      await party(sql,{id,name},q,check,nonce,(packet,other,ref)=>trip(sql,{id,name},packet,check,nonce,other,ref)):
      await trip(sql,{id,name},q,check,nonce);
    if(op!=='tripLeave'&&r?.room&&!r.village)await exitLive(sql,id,r.room);
    return r;
  }
  if(op==='tripLink'||op==='tripVoice')return rendezvous(sql,id,q,check);
  if(['tripSync','tripPulse','tripCup'].includes(op))return trip(sql,{id,name},q,check,nonce);
  if(op==='yard')return yard(sql,id,q,check);
  if(op==='supply')return storeItem(sql,{id,name},q,check);
  if(op==='clan')return clan(sql,{id,name},q,check,nonce);
  if(op==='marketTrade')return marketTrade(sql,{id,name},q,check,nonce);
  if(['trackList','trackSave','trackDelete','seriesSave','seriesDelete'].includes(op))return personalTracks(sql,id,q,check);
  if(op==='cupPay')return racePay(sql,id,q,check,nonce);
  if(op==='nightList')return nightList(sql,id);
  if(op==='load'||op==='bank')await raceRefunds(sql,id);
  if(op==='load'){
    const [[p],prizes,mail]=await Promise.all([
      sql`INSERT INTO kb_players(uid,nick,joined_ms) VALUES(${id},${name},${Date.now()})
        ON CONFLICT(uid) DO UPDATE SET nick=excluded.nick RETURNING rev,state`,
      nightList(sql,id),
      sql`SELECT receipt FROM kb_deal_mail WHERE uid=${id} ORDER BY issued LIMIT 80`
    ]);
    const village=await activity(sql,id,nonce,true).catch(()=>null);
    return {...p,name,profile:id,...(village?{village}:{}),...prizes,...(mail.length?{dealMail:mail.map(x=>x.receipt)}:{})};
  }
  if(op==='save'){
    const s=q.state;
    check(s&&Number.isSafeInteger(q.rev)&&q.rev>=0&&Number.isFinite(s.silver)&&s.silver>=0&&Array.isArray(s.bought)&&Array.isArray(s.wins));
    const text=JSON.stringify(s);
    check(Buffer.byteLength(text)<=120000&&!/"(?:__proto__|constructor|prototype)":/.test(text));
    // A personal backup may not resurrect a sold car or manufacture a dealer
    // passport. Registration and NPC resale can drop a project, never mint one.
    const m=s.highland?.usedMarket;
    if(m?.stamp||m?.project?.serial){
      check(typeof m.stamp==='string'&&!(m.held&&m.project),409,'conflict');
      const x=m.project;
      if(x)check(typeof x.serial==='string'&&Number.isInteger(x.miles)&&x.miles>=12000000&&x.miles<=300000000&&
        Number.isInteger(x.seen)&&x.seen>=0&&x.seen<=7&&typeof x.tested==='boolean',409,'conflict');
    }
    const [p]=await sql`WITH saved AS (UPDATE kb_players SET rev=rev+1,changed=now(),state=${text}::jsonb
      WHERE uid=${id} AND rev=${q.rev}
        AND state#>>'{highland,usedMarket,stamp}' IS NOT DISTINCT FROM ${m?.stamp??null}::text
        AND state#>>'{highland,usedMarket,held}' IS NOT DISTINCT FROM ${m?.held??null}::text
        AND (${!m?.project?.serial}::boolean OR (
          (state#>'{highland,usedMarket,project}')-ARRAY['seen','tested','miles']=
          ${JSON.stringify(m?.project||{})}::jsonb-ARRAY['seen','tested','miles']
          AND (state#>>'{highland,usedMarket,project,miles}')::bigint<=${m?.project?.serial?m.project.miles:0}::bigint))
      RETURNING rev,uid,state),
      collected AS (DELETE FROM kb_deal_mail m USING saved s WHERE m.uid=s.uid
        AND s.state->'highland'->'dealPaid' ? m.ref)
      SELECT rev FROM saved`;
    check(p,409,'conflict');return p;
  }
  if(op==='bank'){
    const history=await sql`SELECT ref,amount,claimed,uid=${id} AS sent,CASE WHEN uid=${id} THEN recipient ELSE sender END AS nick
      FROM kb_silver WHERE uid=${id} OR target=${id}
      ORDER BY (target=${id} AND NOT claimed) DESC, created DESC LIMIT 20`;
    const [me]=await sql`SELECT doc->'users'->(${id}::text) AS wallet FROM kb_commons WHERE village=1`;
    return {history,...walletSummary(me?.wallet)};
  }
  // The sender debits one saved profile. The recipient explicitly collects
  // into their own revision. A retry cannot debit or collect twice.
  if(op==='give'||op==='collect'){
    const {rev,ref,amount,peer}=q;
    check(Number.isSafeInteger(rev)&&rev>=0);
    let row;
    if(op==='give'){
      check(Number.isInteger(amount)&&amount>=1&&amount<=5000&&[peer,room].every(s=>typeof s==='string'&&/^[A-Za-z0-9_-]{24}$/.test(s)));
      [row]=await sql`WITH person AS (
        SELECT f.key AS target,f.value->>'name' AS nick FROM kb_trips t, jsonb_each(t.players) f
        WHERE room=${room} AND expires>now() AND players ? ${id} AND f.key<>${id} AND f.value->>'pid'=${peer}
        LIMIT 1
      ), paid AS (
        UPDATE kb_players p SET state=jsonb_set(state,'{silver}',to_jsonb((state->>'silver')::numeric-${amount}::numeric)),
          rev=rev+1, changed=now() FROM person WHERE uid=${id} AND rev=${rev} AND (state->>'silver')::numeric>=${amount}
        RETURNING person.target,person.nick
      ) INSERT INTO kb_silver(ref,uid,target,amount,sender,recipient)
        SELECT ${nonce()},${id},target,${amount},${name},nick FROM paid RETURNING -amount AS delta`;
    }else{
      check(typeof ref==='string'&&/^[A-Za-z0-9_-]{24}$/.test(ref));
      [row]=await sql`WITH letter AS (
        SELECT amount FROM kb_silver WHERE ref=${ref} AND target=${id} AND NOT claimed FOR UPDATE
      ), paid AS (
        UPDATE kb_players SET state=jsonb_set(state,'{silver}',to_jsonb((state->>'silver')::numeric+letter.amount)),
          rev=rev+1, changed=now() FROM letter WHERE uid=${id} AND rev=${rev} AND state IS NOT NULL
        RETURNING uid
      ) UPDATE kb_silver SET claimed=true WHERE ref=${ref} AND EXISTS(SELECT 1 FROM paid) RETURNING amount AS delta`;
    }
    check(row,409,'declined');
    return {rev:rev+1,delta:row.delta};
  }
  if(op==='friends'){
    const rows=await sql`SELECT p.nick, CASE WHEN r.seen>now()-interval '40 seconds' AND r.until_at>now()
      AND (r.guest IS NULL OR r.guest=${id} OR r.guest_seen<now()-interval '40 seconds') THEN r.room END AS room
      FROM kb_bonds b JOIN kb_players p ON p.uid=CASE WHEN b.a=${id} THEN b.b ELSE b.a END
      LEFT JOIN kb_rooms r ON r.owner=p.uid WHERE b.a=${id} OR b.b=${id}
      ORDER BY room NULLS LAST,b.since DESC LIMIT 100`;
    return {friends:rows};
  }
  if(op==='open'){
    const [r]=await sql`INSERT INTO kb_rooms(owner,room,invite,host_pose)
      VALUES(${id},${nonce()},${nonce()},${JSON.stringify(pose(q.pose,name))}::jsonb)
      ON CONFLICT(owner) DO UPDATE SET room=excluded.room,invite=excluded.invite,host_pose=excluded.host_pose,
      guest=NULL,guest_pose=NULL,guest_seen=NULL,seen=now(),until_at=excluded.until_at
      RETURNING room,invite`;
    return {...r,mine:true};
  }
  const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24}$/.test(v);
  if(op==='join'){
    check(token(room)||token(invite));
    // A single row lock admits only one guest. The invitation is consumed together with the friendship.
    const [r]=await sql`WITH admitted AS (
      UPDATE kb_rooms r SET guest=${id}, guest_seen=now(), guest_pose=${JSON.stringify(pose(q.pose,name))}::jsonb, invite=NULL
      WHERE owner<>${id} AND until_at>now() AND seen>now()-interval '40 seconds'
      AND (guest IS NULL OR guest=${id} OR guest_seen<now()-interval '40 seconds')
      AND (invite=${token(invite)?invite:null} OR (room=${token(room)?room:null} AND EXISTS (
        SELECT 1 FROM kb_bonds WHERE a=least(r.owner,${id}) AND b=greatest(r.owner,${id}))))
      RETURNING owner,room,host_pose
    ), bond AS (INSERT INTO kb_bonds(a,b) SELECT least(owner,${id}),greatest(owner,${id}) FROM admitted ON CONFLICT DO NOTHING)
    SELECT room,host_pose AS peer,p.state FROM admitted JOIN kb_players p ON owner=p.uid`;
    check(r,409,'closed');return {room:r.room,peer:r.peer,home:publicHome(r.state),mine:false};
  }
  check(token(room));
  if(op==='leave'){
    await sql`DELETE FROM kb_rooms WHERE owner=${id} AND room=${room}`;
    await sql`UPDATE kb_rooms SET guest=NULL,guest_pose=NULL,guest_seen=NULL WHERE guest=${id} AND room=${room}`;
    return {};
  }
  check(op==='sync');
  const raw=JSON.stringify(pose(q.pose,name));
  const [r]=q.mine
    ?await sql`UPDATE kb_rooms SET seen=now(),host_pose=${raw}::jsonb WHERE owner=${id} AND room=${room} AND until_at>now()
      RETURNING CASE WHEN guest_seen>now()-interval '12 seconds' THEN guest_pose END AS peer`
    :await sql`UPDATE kb_rooms SET guest_seen=now(),guest_pose=${raw}::jsonb WHERE guest=${id} AND room=${room}
      AND seen>now()-interval '40 seconds' AND until_at>now() RETURNING host_pose AS peer`;
  check(r,409,'closed');return r;
}
