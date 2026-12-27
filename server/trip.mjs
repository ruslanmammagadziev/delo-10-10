import {busy,contest,visibleDuel,standings} from './duel.mjs';
import {convoy,expireConvoy,roadPose,visibleChase,ongoing} from './chase.mjs';
import {bulletins} from './fm.mjs';
import {coordinate} from './crew.mjs';
// Stable built-in station identifiers and upper bounds in milliseconds.
const songs=new Map([['glaza',338901],['ridge',71769],['vkus',178784],
  ['valley',77727],['night',80952],['dargin2',169019]]);
bulletins.forEach(([,ms],i)=>songs.set('fm'+(i+1),ms));
// Public presence is independent of the timestamp used to adjudicate
// missions. Receiving pulses cannot extend a wager or advance a checkpoint.
function seen(v){
  const f=v.pulse;
  const moving=f&&f.seq>v.seq&&f.car===v.car&&!v.ride&&!v.inside;
  return Math.max(v.at,v.ping?.at||0,moving?f.at:0);
}
// The invitation is a bearer capability. Live snapshots never disclose Telegram IDs,
// private saves, or the invitation itself. A trip lives at most two hours.
export async function createTrips(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_cup(
    uid text NOT NULL,season integer NOT NULL,mode text NOT NULL,wins integer NOT NULL,
    PRIMARY KEY(uid,season,mode))`;
  await sql`CREATE TABLE IF NOT EXISTS kb_trips(
    owner text PRIMARY KEY, room text UNIQUE NOT NULL, invite text UNIQUE NOT NULL,
    players jsonb NOT NULL, step smallint NOT NULL DEFAULT 0, ending text, cargo smallint NOT NULL DEFAULT 0,
    started timestamptz NOT NULL DEFAULT now(), expires timestamptz NOT NULL DEFAULT now()+interval '2 hours')`;
}
export async function trip(sql,{id,name},q,check,nonce){
  const {room,op,invite,pose:p}=q;
  const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24}$/.test(v);
  const serial=v=>Number.isSafeInteger(v)&&v>0;
  const seat=q.seat??'';
  const closed=()=>check(false,409,'closed');
  if(op!=='tripOpen'&&op!=='tripJoin')check(token(room));
  if(op==='tripCup')return standings(sql,room,id);
  check(seat===''||token(seat));
  if(op==='tripLeave'){
    const seq=q.seq??0;
    check(seq===0&&!seat||serial(seq));
    // A host cannot erase a live entry by closing the group. Keep the
    // contest for the remaining drivers to adjudicate a disconnect.
    await sql`DELETE FROM kb_trips WHERE room=${room} AND owner=${id}
      AND (${!seat}::boolean OR players->owner->>'pid'=${seat})
      AND (${!seq}::boolean OR greatest(COALESCE((players->owner->>'seq')::bigint,0),
          (players->owner->'ping'->>'seq')::bigint,
          (players->owner->'pulse'->>'seq')::bigint)<${seq}::bigint) AND NOT (
      COALESCE((players->owner->'duel'->>'stake')::int,0)>0 AND
      players->owner->'duel'->>'phase' IN ('grid','live','pause'))`;
    // A delayed copy of the invitation request cannot silently put the
    // guest back in a seat after leaving. Departures are server-private.
    await sql`UPDATE kb_trips SET players=CASE WHEN ${!!seq}::boolean THEN
      jsonb_set(players-${id}::text,ARRAY[owner,'departures'],
        COALESCE(players->owner->'departures','{}'::jsonb)||jsonb_build_object(${id}::text,${seq}::bigint))
      ELSE players-${id}::text END
      WHERE room=${room} AND owner<>${id} AND players ? ${id}
        AND (${!seat}::boolean OR players->${id}::text->>'pid'=${seat})
        AND (${!seq}::boolean OR greatest(COALESCE((players->${id}::text->>'seq')::bigint,0),
          (players->${id}::text->'ping'->>'seq')::bigint,
          (players->${id}::text->'pulse'->>'seq')::bigint)<${seq}::bigint)`;
    return {};
  }
  check([p?.x,p?.z,p?.a].every(Number.isFinite)&&p.x>=-2200&&p.x<=1400&&p.z>=-2200&&p.z<=1200);
  const round=n=>Math.round(n*100)/100;
  const now=Date.now();
  const state={name,x:round(p.x),z:round(p.z),a:round(p.a%6.283185307),
    run:!!p.run,car:Number.isInteger(p.car)&&p.car>=0&&p.car<12?p.car:-1,
    paint:Number.isInteger(p.paint)&&p.paint>=0&&p.paint<7?p.paint:0,
    hero:Number.isInteger(p.hero)&&p.hero>=1&&p.hero<=5?p.hero:0,
    dancePick:Number.isInteger(p.dancePick)&&p.dancePick>=0&&p.dancePick<3?p.dancePick:0,
    look:Number.isInteger(p.look)&&p.look>=0&&p.look<6?p.look:0,
    ride:op!=='tripOpen'&&op!=='tripJoin'&&token(p.ride)?p.ride:'',action:['dance','jump','wave'].includes(p.action)?p.action:'',
    inside:Number.isInteger(p.inside)&&p.inside>=1&&p.inside<=21?p.inside:0,at:now};
  // Cooperative errands transmit address IDs and an answer, never dialogue or rewards.
  if(Array.isArray(p.errand)&&p.errand.length===4&&p.errand.every(Number.isInteger)){
    const [a,d,k,side]=p.errand;
    if(a>=0&&a<1005&&d>=0&&d<1005&&k>=0&&k<12&&a!==d&&side>=-1&&side<=1)state.errand=[a,d,k,side];
  }
  // Keep the Telegram account name distinct from a player-chosen character name.
  const pair=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite);
  if(state.car<0&&!state.inside&&!state.ride&&!state.action&&Number.isInteger(p.orchardSeat)&&
     p.orchardSeat>=1&&p.orchardSeat<=4&&Math.hypot(p.x+372.424,p.z-64.253)<1.44)state.orchardSeat=p.orchardSeat;
  if(state.orchardSeat&&Number.isFinite(p.teaAt)&&Math.abs(p.teaAt-now)<3500)state.teaAt=p.teaAt;
  if(state.car<0&&!state.inside&&p.gardenPull===1&&Math.hypot(p.x+386,p.z-59)<21)state.gardenPull=1;
  if(state.car<0&&!state.inside&&!state.ride&&p.wellLid===1&&Math.hypot(p.x+386.92,p.z-60.31)<2.75)state.wellLid=1;
  if(state.wellLid&&Number.isFinite(p.drawAt)&&p.drawAt<=now+550&&p.drawAt>now-5200)state.drawAt=p.drawAt;
  if(state.wellLid&&p.bucketFull===1)state.bucketFull=1;
  if(state.car===0&&p.sliding===true&&!state.ride)state.sliding=true;
  if(state.car>=0&&!state.ride&&!state.inside&&pair(p.rates)&&
     Math.abs(p.rates[0])<=2.4&&Math.abs(p.rates[1])<=12.5)state.rates=p.rates;
  if(!state.ride&&pair(p.velocity)){
    const max=state.car<0?13:46;
    state.velocity=[round(Math.max(-max,Math.min(max,p.velocity[0]))),state.car<0?0:round(Math.max(-22,Math.min(22,p.velocity[1])))];
  }
  if(!state.inside&&Array.isArray(p.kinDrivers)){
    state.kinDrivers=p.kinDrivers.slice(0,3).filter(i=>Number.isInteger(i)&&i>=0&&i<1005);
  }
  if(p.inside===22&&state.car<0&&!state.ride&&Number.isInteger(p.visit)&&p.visit>=0&&p.visit<1005&&pair(p.roomPos)){
    state.inside=22;state.visit=p.visit;
    state.guestSeat=Number.isInteger(p.guestSeat)&&p.guestSeat>=1&&p.guestSeat<=4?p.guestSeat:0;
    state.guestTray=Number.isInteger(p.guestTray)&&p.guestTray>=1&&p.guestTray<=3?p.guestTray:0;
    if(state.guestSeat&&Number.isFinite(p.guestSip)&&Math.abs(now-p.guestSip)<3400)state.guestSip=p.guestSip;
    state.roomPos=[round(Math.max(-4.14,Math.min(4.14,p.roomPos[0]))),round(Math.max(-4.59,Math.min(2.49,p.roomPos[1])))];
  }else if(state.inside&&state.inside!==10&&pair(p.roomPos))
    state.roomPos=state.inside===21?
      [round(Math.max(-7.8,Math.min(10.7,p.roomPos[0]))),round(Math.max(-13.28,Math.min(0,p.roomPos[1])))]:
      p.roomPos.map(x=>round(Math.max(-1.8,Math.min(1.8,x))));
  if(state.car<0&&!state.ride&&Array.isArray(p.shoulder)){
    const [age,side,force]=p.shoulder;
    if([age,force].every(Number.isFinite)&&age>=0&&age<.6&&Math.abs(side)===1&&Number.isInteger(side)&&force>=0&&force<=1)
      state.shoulder=[round(age),side,round(force)];
    if(state.shoulder&&token(p.shoulder[3]))state.shoulder.push(p.shoulder[3]);
  }
  if(state.hero&&typeof p.heroName==='string'&&p.heroName.length<=24&&
     /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’‑-]*$/u.test(p.heroName)){
    state.heroName=p.heroName.trim().replace(/ +/g,' ');
  }
  // Only a driver's public song can travel with the vehicle. Never accept
  // a URL, title, local filename or arbitrary object from the client.
  if(state.car>=0&&!state.ride&&!state.inside&&Number.isSafeInteger(p.hornAt)&&
     p.hornAt>=now-1700&&p.hornAt<=now+300)state.hornAt=p.hornAt;
  const fm=p.fm;
  if(state.car>=0&&!state.ride&&!state.inside&&songs.has(fm?.id)&&
     Number.isSafeInteger(fm.ms)&&fm.ms>=0&&fm.ms<=songs.get(fm.id)&&
     typeof fm.on==='boolean'&&Number.isSafeInteger(fm.at)&&Math.abs(fm.at-now)<4000)
    state.fm={id:fm.id,ms:fm.ms,on:fm.on,at:Math.min(now+200,fm.at)};
  if(state.car>=0&&!state.ride&&Number.isFinite(p.travelSpeed))
    state.travelSpeed=Math.max(0,Math.min(45,p.travelSpeed));
  if(state.car<0&&!state.ride&&!state.inside&&Array.isArray(p.reaction)){
    const [age,side,fall,forward]=p.reaction;
    if(Number.isFinite(age)&&age>=0&&age<=3.5&&(side===1||side===-1))
      state.reaction=[age,side,fall===true,forward===true];
  }
  if(p.flight!=null){
    check(state.car>=0&&!state.ride&&!state.inside&&Array.isArray(p.flight)&&p.flight.length===3);
    const [lift,pitch,roll]=p.flight;
    check(p.flight.every(Number.isFinite)&&lift>0&&lift<=150&&Math.abs(pitch)<=.85&&Math.abs(roll)<=.65);
    state.flight=[round(lift),round(pitch),round(roll)];
  }
  if(p.walk!=null){
    check(state.car<0&&!state.ride&&!state.inside&&Array.isArray(p.walk)&&p.walk.length===2);
    const [height,lift]=p.walk;
    check(p.walk.every(Number.isFinite)&&Math.abs(height)<=3000&&lift>=0&&lift<=250);
    state.walk=[round(height),round(lift)];
  }
  // A slow network can take a full frame of motion between two ordinary
  // room replies. Keep the optional intermediate sample separate from game
  // state so reordering cannot roll back a seat, mission or chat message.
  if(p.seq!=null){check(serial(p.seq));state.seq=p.seq}
  if(seat)check(!!state.seq);
  // Optional client clock correction helps render the age of a car pose.
  // Server receipt time remains authoritative for game and race decisions.
  if(state.car>=0&&!state.inside&&!state.ride&&state.seq&&Number.isSafeInteger(p.clock)){
    const captured=state.seq+p.clock;
    if(captured>=now-4000&&captured<=now+350)state.clock=p.clock;
  }
  if(Array.isArray(p.links)){
    const links=new Map();
    for(const entry of p.links){
      if(!Array.isArray(entry)||entry.length!==2||!entry.every(token)||links.has(entry[0]))continue;
      links.set(entry[0],entry[1]);
      if(links.size===3)break;
    }
    if(links.size)state.links=Object.fromEntries(links);
  }
  const actionSeq=q.actionSeq??0;
  check(actionSeq===0||serial(actionSeq)&&!!state.seq);
  const movement=v=>{
    const f=v.pulse;
    const pose=f&&v.seq&&f.seq>v.seq&&f.car===v.car&&
      !v.ride&&!v.inside&&!v.reaction&&!v.action&&!v.orchardSeat?f:v;
    const {x,z,a,at,seq,clock,velocity,rates,walk,flight,run}=pose;
    const result={pid:v.pid,car:v.car,inside:v.inside,ride:v.ride,x,z,a,at,seq,clock,velocity,rates,walk,flight,run};
    if(pose.reaction&&now-at<1150)result.reaction=pose.reaction;
    return result;
  };
  if(op==='tripPulse'){
    check(state.seq&&token(room));
    // Reordered motion packets can only replace an older sample. Return
    // only the few fields needed for movement, even in a big championship.
    // A rider must not publish a position. Keep independent heartbeats
    // for riders and interiors, without overwriting the last motion sample.
    const moving=!!(!state.ride&&!state.inside&&p.inside!==22&&state.velocity);
    const lane=moving?'pulse':'ping';
    const sample=JSON.stringify(moving?movement(state):{seq:state.seq,at:now});
    const [current]=await sql`WITH written AS (
      UPDATE kb_trips SET players=jsonb_set(players,ARRAY[${id}::text,${lane}::text],${sample}::jsonb)
        WHERE ${moving||!!seat}::boolean AND room=${room} AND expires>now() AND players ? ${id}
          AND (${!seat}::boolean OR players->${id}::text->>'pid'=${seat})
          AND greatest(COALESCE((players->${id}::text->>'seq')::bigint,0),
            (players->${id}::text->'pulse'->>'seq')::bigint,(players->${id}::text->'ping'->>'seq')::bigint)<${state.seq}::bigint
          AND (${!moving}::boolean OR ((players->${id}::text->>'car')::int=${state.car}
            AND (players->${id}::text->>'inside')::int=0 AND players->${id}::text->>'ride'=''))
          AND (${moving}::boolean OR greatest((players->${id}::text->>'at')::bigint,
            (players->${id}::text->'ping'->>'at')::bigint)<=${now-750})
        RETURNING players
    ), active AS (
      SELECT players FROM written UNION ALL
      SELECT players FROM kb_trips WHERE room=${room} AND expires>now() AND players ? ${id}
        AND (${!seat}::boolean OR players->${id}::text->>'pid'=${seat})
        AND NOT EXISTS (SELECT 1 FROM written)
    ) SELECT (SELECT jsonb_agg(jsonb_build_object(
        'ping',v->'ping','ride',v->'ride','inside',v->'inside',
        'still',COALESCE(v->>'action','')<>'' OR v ? 'orchardSeat','reaction',v->'reaction',
        'pid',v->'pid','car',v->'car','at',v->'at','seq',v->'seq','clock',v->'clock','pulse',v->'pulse',
        'x',v->'x','z',v->'z','a',v->'a','velocity',v->'velocity','rates',v->'rates','run',v->'run','flight',v->'flight','walk',v->'walk'))
      FROM jsonb_each(active.players) AS person(uid,v)
      WHERE uid<>${id}
      ) AS poses FROM active`;
    if(!current)closed();
    const poses=[],present=[];
    for(const v of current.poses||[]){
      const at=seen(v);
      if(at<=now-4500)continue;
      if(!v.ride&&!v.inside&&!v.still){
        const pose=movement(v);
        if(pose.at>now-4500&&(!v.reaction||pose.reaction)){poses.push(pose);continue}
      }
      present.push({pid:v.pid,at});
    }
    return {now,sent:Date.now(),poses,present};
  }
  // Invitations are transient poses, scoped to the outdoor wedding.
  // A client can only set its own half of a duet, never another player's.
  if(!state.inside&&!state.ride&&state.car<0&&Math.hypot(p.x+6,p.z+1)<4.3){
    if(state.action==='dance'&&(token(p.duet)||typeof p.duet==='string'&&/^guest[0-5]$/.test(p.duet)))state.duet=p.duet;
    if(!state.action&&token(p.offer))state.offer=p.offer;
    if(token(p.pass))state.pass=p.pass;
    const cue=n=>Number.isInteger(n)&&n>=-2&&n<=12000;
    if(state.action==='dance'){
      if(cue(p.prank?.at)&&[0,1,2].includes(p.prank.kind))
        state.prank={at:p.prank.at,kind:p.prank.kind,pass:p.prank.pass===true};
      if(cue(p.reply?.at)&&[1,2,3].includes(p.reply.choice))
        state.reply={at:p.reply.at,choice:p.reply.choice};
    }
  }
  // Room 10 has two shared tables. Names, prices and rewards are never
  // accepted as part of a guest's table presence.
  if(state.inside===10&&state.car<0&&!state.ride&&p.cafe){
    const {ix,iz,table,drink,round:story,reply}=p.cafe;
    const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
    check(Number.isFinite(ix)&&Math.abs(ix)<=1.61&&Number.isFinite(iz)&&Math.abs(iz)<=1.71);
    check(valid(table,2)&&valid(drink,3)&&valid(story,1000000)&&valid(reply,2));
    state.cafe={ix:round(ix),iz:round(iz),table,drink,round:story,reply:story?reply:0};
    if(table&&reply&&story&&p.cafe.seen===story)state.cafe.seen=story;
    if(table&&drink&&Number.isFinite(p.cafe.sip)&&p.cafe.sip>0&&p.cafe.sip<=7200)state.cafe.sip=p.cafe.sip;
  }
  if(op==='tripSync'&&q.say){
    // A second send can overtake a slow room poll. Include a small bounded
    // window so the recipient can de-duplicate and recover the missed lines.
    const packet=Array.isArray(q.say)?q.say.slice(-12):[{id:now,text:q.say}];
    const recent=[];
    for(const msg of packet){
      if(typeof msg?.text!=='string'||!Number.isSafeInteger(msg.id)||msg.id<=0)continue;
      const text=Array.from(msg.text.replace(/[\p{Cc}\p{Cf}<>]/gu,' ').trim()).slice(0,100).join('');
      // A malformed private envelope must never fall back to a broadcast.
      if(!text||recent.some(item=>item.id===msg.id))continue;
      if(Object.hasOwn(msg,'to')){
        if(!Array.isArray(msg.to)||!msg.to.length||msg.to.length>3||!msg.to.every(token))continue;
        recent.push({text,id:msg.id,to:[...new Set(msg.to)],group:msg.group===true});
      }else recent.push({text,id:msg.id}); // Legacy room broadcasts.
    }
    if(recent.length)state.bubble={text:recent.at(-1).text,at:now,recent};
  }
  if(!state.inside&&state.car<0&&!state.ride&&Math.hypot(p.x+386,p.z-59)<20&&Number.isInteger(p.court)&&p.court>=1&&p.court<=4)state.court=p.court;
  roadPose(p,state);
  const raw=JSON.stringify(state);
  let row,stale=false,dedup=false;
  if(op==='tripOpen'){
    const roster=JSON.stringify({[id]:{...state,pid:nonce()}});
    await sql`DELETE FROM kb_trips WHERE expires<now()`;
    [row]=await sql`INSERT INTO kb_trips(owner,room,invite,players) VALUES(${id},${nonce()},${nonce()},${roster}::jsonb)
      ON CONFLICT(owner) DO UPDATE SET room=excluded.room,invite=excluded.invite,players=excluded.players,
      started=now(),expires=excluded.expires,step=0,ending=NULL,cargo=0
      WHERE (${!state.seq}::boolean OR COALESCE((kb_trips.players->kb_trips.owner->>'seq')::bigint,0)<${state.seq||0}::bigint)
        AND NOT (COALESCE((kb_trips.players->kb_trips.owner->'duel'->>'stake')::int,0)>0
        AND kb_trips.players->kb_trips.owner->'duel'->>'phase' IN ('grid','live','pause')) RETURNING *`;
    if(!row){
      [row]=await sql`SELECT * FROM kb_trips WHERE owner=${id} AND expires>now()`;
      stale=!!state.seq&&state.seq<=row?.players[id].seq;
    }
  }else if(op==='tripJoin'){
    check(token(invite));
    // Re-opening a link refreshes the same seat. Count under the row lock.
    [row]=await sql`WITH admitted AS (
      UPDATE kb_trips t SET players=jsonb_set(players,ARRAY[${id}::text],${raw}::jsonb||
          jsonb_strip_nulls(jsonb_build_object('actionSeq',players->${id}::text->'actionSeq'))||
          jsonb_build_object('pid',coalesce(players->${id}::text->>'pid',${nonce()})))
        WHERE invite=${invite} AND expires>now() AND owner<>${id}
        AND (${!state.seq}::boolean OR COALESCE((players->owner->'departures'->>${id}::text)::bigint,0)<${state.seq||0}::bigint)
        AND (${!state.seq}::boolean OR COALESCE((players->${id}::text->>'seq')::bigint,0)<${state.seq||0}::bigint)
        AND (players ? ${id} OR (SELECT count(*) FROM jsonb_object_keys(t.players))<4)
        RETURNING *), bond AS (
          INSERT INTO kb_bonds(a,b) SELECT least(owner,${id}),greatest(owner,${id}) FROM admitted ON CONFLICT DO NOTHING
        ) SELECT * FROM admitted`;
    if(!row&&state.seq){
      [row]=await sql`SELECT * FROM kb_trips WHERE invite=${invite} AND expires>now() AND owner<>${id} AND players ? ${id}`;
      stale=!!row;
    }
  }else{
    check(op==='tripSync');
    const stage=Number.isInteger(q.stage)&&q.stage>=1&&q.stage<=8?q.stage:0;
    const near=(x,z,r)=>Math.hypot(x-p.x,z-p.z)<r;
    const dance=p.action==='dance'&&near(-6,-1,12)&&state.car<0;
    const ending=['joke','cover'].includes(q.ending)?q.ending:'';
    const advance=[false,near(-13,17,28),near(-13,23,18),near(101,94,13)&&state.car<0,
      near(105,105,22),near(-13,17,28)||near(-445,-924,25),near(-6,-1,18),dance,near(-6,-1,18)&&!!ending][stage]?stage:0;
    const cargo=([1,2].includes(q.cargo)&&near(-18,8,25))||q.cargo===3&&near(-175,8,21)||q.cargo===4&&near(-1567,127,25)?q.cargo:0;
    // Store the shared odometer on the host, who stays until the room closes.
    // Only count short driving samples approaching the selected buyer.
    const driving=state.car>=0&&!state.ride&&!state.inside&&!state.flight;
    // Under the room row lock the first reply for a given visit wins.
    // Only look up a matching reply for a submitted decision (not every tick).
    const decision=state.errand?.[3]>=0?JSON.stringify(state.errand.slice(0,3)):null;
    const passenger=!!(seat&&state.ride);
    const simple=!!(actionSeq&&(q.stage||q.cargo)&&!q.team&&!q.duel&&!q.chase);
    // Sequence numbers are scoped to one public seat. The UPDATE predicate
    // is rechecked under the row lock, including after a concurrent poll.
    // Compare-and-advance protects against stale clients, retries and simultaneous choices.
    [row]=await sql`UPDATE kb_trips t SET
      players=jsonb_set(jsonb_set(players,ARRAY[${id}::text],((players->${id}::text) - ARRAY[
        'velocity','rates','sliding','court','gardenPull','wellLid','drawAt','bucketFull','orchardSeat','teaAt','roomPos','shoulder',
        'stolen','livery','kit','patrolRide','flatMask','disabled','cafe','patrol','incident','scars','damage','park','fm',
        'hornAt','travelSpeed','reaction','heroName','flight','walk','offer','duet','pass','prank','reply','errand','visit',
        'guestSeat','guestTray','guestSip','kinDrivers','links','rideError','rideCar','clock']) || ${raw}::jsonb ||
        CASE WHEN ${simple}::boolean THEN jsonb_build_object('actionSeq',${actionSeq}::bigint) ELSE '{}'::jsonb END ||
        CASE WHEN ${passenger}::boolean THEN (
          SELECT CASE WHEN reason IS NULL THEN jsonb_build_object('rideCar',dv->'car') ELSE
            jsonb_build_object('ride','','rideError',reason,'x',prev->'x','z',prev->'z') END
          FROM (
            SELECT prev,dv,CASE
              WHEN dv IS NULL OR dv->>'pid'=prev->>'pid' OR ${state.inside!==0||state.car>=0}::boolean
                THEN 'unavailable'
              WHEN (duel->>'mode'='Nav' AND duel->>'phase' IN ('grid','live') AND
                    duel->>'lead'=dv->>'pid' AND duel->>'mate'=prev->>'pid') OR
                   (chase->>'phase'='live' AND chase->>'driver'=dv->>'pid' AND
                    chase->'members' ? (prev->>'pid') AND NOT (chase->'escorts' ? (prev->>'pid')))
                THEN NULL
              WHEN (dv->>'car')::int<0 OR (dv->>'inside')::int<>0 OR dv->>'ride'<>'' OR
                (dv->>'at')::bigint<=${now-18000} OR (duel->>'phase' IN ('grid','live','pause') AND duel->'members' ? (dv->>'pid')) OR
                (chase->>'phase'='live' AND chase->'members' ? (dv->>'pid')) THEN 'unavailable'
              WHEN prev->>'ride'=dv->>'pid' AND prev->'rideCar'=dv->'car' AND
                greatest((prev->>'at')::bigint,(prev->'ping'->>'at')::bigint)>${now-18000} THEN NULL
              WHEN (dv->>'at')::bigint<=${now-6500} THEN 'unavailable'
              WHEN dv ? 'flight' OR abs(coalesce((dv->'velocity'->>0)::float,(dv->>'travelSpeed')::float,0))>4.5 THEN 'moving'
              WHEN point((dv->>'x')::float,(dv->>'z')::float) <-> point(${state.x},${state.z}) > 7 OR
                ((prev->>'at')::bigint>${now-6500} AND point((dv->>'x')::float,(dv->>'z')::float)
                 <-> point((prev->>'x')::float,(prev->>'z')::float) > 8+least(10,greatest(0,${now}::bigint-(prev->>'at')::bigint)*.013))
                THEN 'away'
              WHEN (SELECT count(*) FROM jsonb_each(t.players) f WHERE f.key<>${id}
                AND f.value->>'ride'=dv->>'pid' AND greatest((f.value->>'at')::bigint,
                  (f.value->'ping'->>'at')::bigint)>${now-18000})
                >=CASE (dv->>'car')::int WHEN 8 THEN 2 WHEN 11 THEN 1 ELSE 3 END THEN 'full'
            END reason
            FROM (SELECT players->${id}::text prev,players->owner->'duel' duel,players->owner->'chase' chase,
              -- A heartbeat can extend presence, never the age of a car's coordinates.
              (SELECT CASE WHEN (v->'pulse'->>'seq')::bigint>(v->>'seq')::bigint AND v->'pulse'->'car'=v->'car'
                  AND v->>'ride'='' AND (v->>'inside')::int=0 AND v->>'action'='' AND NOT(v ? 'reaction' OR v ? 'orchardSeat')
                THEN (v-'flight')||(v->'pulse') ELSE v END
               FROM jsonb_each(t.players) f(uid,v) WHERE v->>'pid'=${state.ride}) dv OFFSET 0) occupants
            OFFSET 0) seats
        ) ELSE '{}'::jsonb END ||
        CASE WHEN ${decision!==null}::boolean THEN COALESCE((
          SELECT jsonb_build_object('errand',f.value->'errand') FROM jsonb_each(t.players) f
          WHERE f.value ? 'errand' AND ((f.value->'errand') - 3)=${decision}::jsonb
            AND (f.value->'errand'->>3)::int IN (0,1) AND (f.value->>'at')::bigint>${now-15000}
          ORDER BY (f.value->>'at')::bigint LIMIT 1
        ),'{}'::jsonb) ELSE '{}'::jsonb END),
        ARRAY[owner,'freight'],to_jsonb(coalesce((players->owner->>'freight')::float,0::float)+
        CASE WHEN coalesce(players->owner->'duel'->>'phase','') NOT IN ('grid','live') AND cargo IN (1,2) AND ${driving}::boolean AND (players->${id}::text->>'car')::int>=0
          AND NOT ((players->${id}::text) ? 'flight') THEN (
            SELECT CASE WHEN point(x,z) <-> point(${state.x},${state.z}) <= least(55,2+0.045*greatest(0,${now}::bigint-stamp))
              THEN greatest(0,(point(x,z) <-> dest) - (point(${state.x},${state.z}) <-> dest))
              ELSE 0 END
            FROM (SELECT (prev->>'x')::float x,(prev->>'z')::float z,(prev->>'at')::bigint stamp,
              CASE WHEN t.cargo=1 THEN point(-175.6,7.6) ELSE point(-1567.4,126.6) END dest
              FROM (SELECT t.players->${id}::text prev) pose) sample
          ) ELSE 0 END)),
      step=CASE WHEN players->owner->'team'->>'kind'='story' AND players->owner->'team'->>'status' IN ('invite','live') THEN step WHEN step+1=${advance} AND (step<>6 OR EXISTS (
        SELECT 1 FROM jsonb_each(t.players) f WHERE f.key<>${id}
        AND f.value->>'action'='dance' AND (f.value->>'at')::bigint>${now-4200}
        AND abs((f.value->>'x')::float+6)<12 AND abs((f.value->>'z')::float+1)<12
        AND (f.value->>'car')::int=-1
      )) THEN step+1 ELSE step END,
      ending=CASE WHEN players->owner->'team'->>'kind'='story' AND players->owner->'team'->>'status' IN ('invite','live') THEN ending WHEN step=7 AND ${advance}=8 THEN ${ending} ELSE ending END,
      cargo=CASE WHEN players->owner->'team'->>'kind'='box' AND players->owner->'team'->>'status' IN ('invite','live') THEN cargo WHEN (cargo=0 AND ${cargo} IN (1,2)) OR (cargo IN (1,2) AND cargo+2=${cargo}) THEN ${cargo}::int ELSE cargo END
      WHERE room=${room} AND expires>now() AND players ? ${id}
        AND (${!seat}::boolean OR players->${id}::text->>'pid'=${seat})
        AND (${!state.seq}::boolean OR COALESCE((players->${id}::text->>'seq')::bigint,0)<${state.seq||0}::bigint)
        AND (${!simple}::boolean OR COALESCE((players->${id}::text->>'actionSeq')::bigint,0)<${actionSeq}::bigint)
      RETURNING *`;
    if(!row){
      // Use a new statement here. An UPDATE blocked by another poll can see a
      // more recent version than a SELECT in its original statement snapshot.
      [row]=await sql`SELECT * FROM kb_trips WHERE room=${room} AND expires>now() AND players ? ${id}
        AND (${!seat}::boolean OR players->${id}::text->>'pid'=${seat})`;
      stale=!!row;
    }
    dedup=!!actionSeq&&(!simple||stale)&&actionSeq<=row?.players[id]?.actionSeq;
  }
  if(row&&!stale&&!dedup)row=await expireConvoy(sql,row,id,now);
  if(row&&op==='tripSync'&&!stale&&!dedup&&(!state.seq||row.players[id].seq===state.seq)){
    if(q.duel||busy(row.players[row.owner].duel))row=await contest(sql,row,id,q.duel,now,nonce,q.duel?actionSeq:0);
    else if(q.chase)row=await convoy(sql,row,id,q.chase,now,nonce,actionSeq);
    else if(q.team&&!ongoing(visibleChase(row,now)))row=await coordinate(sql,row,id,q.team,now,nonce,actionSeq);
  }
  if(!row||seat&&row.players[id].pid!==seat)closed();
  const mine=row.owner===id,self=row.players[id],me=self.pid;
  stale||=!!state.seq&&state.seq<self.seq;
  const active=new Set(Object.values(row.players).filter(v=>seen(v)>now-18000&&v.pid!==me).map(v=>v.pid));
  const ack=stale?undefined:state.bubble?.recent.map(m=>({id:m.id,ok:!m.to||m.to.every(pid=>active.has(pid))}));
  return {room:row.room,sent:Date.now(),mine,invite:mine?row.invite:undefined,me,ack,errand:self.errand,
    seq:self.seq,stale:stale||undefined,dedup:dedup||undefined,ride:self.ride,rideError:stale?undefined:self.rideError,
    yardRev:row.players[row.owner]?.yardRev||0,duel:visibleDuel(row),chase:visibleChase(row,now),team:row.players[row.owner].team,now,started:+new Date(row.started),stage:row.step,cargo:row.cargo,freight:row.players[row.owner]?.freight||0,ending:row.ending,
    peers:Object.entries(row.players).filter(([uid,v])=>uid!==id&&active.has(v.pid))
      .map(([uid,{team,chase,duel,yardRev,fm,bubble,pulse,ping,actionSeq,rideError,rideCar,links,departures,...v}])=>{
        if(token(links?.[me]))v.direct=links[me];
        // Filter before serialization, including the preview. A recipient is
        // a room-specific random seat, never a client-supplied account ID.
        if(bubble){
          const recent=(bubble.recent||[{id:bubble.at,text:bubble.text}]).filter(m=>!m.to||m.to.includes(me));
          if(recent.length)v.bubble={at:bubble.at,text:recent.at(-1).text,recent};
        }
        if(fm&&self.ride===v.pid&&self.car<0&&!self.inside&&v.car>=0&&!v.ride&&!v.inside)v.fm=fm;
        // Never roll a peer back to its last slow room poll.
        // A fresh position must not refresh an old shoulder animation.
        if(v.shoulder&&now-v.at>=700)delete v.shoulder;
        if(pulse&&v.seq){
          const f=movement({...v,pulse});
          if(f.seq>v.seq){
            Object.assign(v,f);
            if(v.car>=0)v.travelSpeed=Math.abs(f.velocity?.[0]||0);
          }
        }
        const at=seen(row.players[uid]);
        if(at>v.at)v.seenAt=at;
        return {...v,host:row.owner===uid};
      })};
}
