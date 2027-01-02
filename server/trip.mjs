import {busy,contest,visibleDuel,standings} from './duel.mjs';
import {convoy,expireConvoy,roadPose,visibleChase,ongoing} from './chase.mjs';
import {bulletins} from './fm.mjs';
import {playDeal} from './deals.mjs';
import {coordinate} from './crew.mjs';
import {VillageRules} from './village_rules.mjs';
import {readDistrict} from './shared_street.mjs';
// Stable built-in station identifiers and upper bounds in milliseconds.
const songs=new Map([['glaza',338901],['osen',233987],['vkus',178784],
  ['druzey',228963],['makhachkala',341008],['dargin2',169019],['nezhnost',157440],
  ['postoy',293500],['dym',179357],['sax',281078],['nebo',339513],
  ['disco',288287],['gory',176875],['lezginka',226508],['cvetok',228180],['malboro',122776],
  ['milashka',220343],['noch',168750],['dila',255884],['brodyaga',245368],['akushinka',272945],['maymun',271830]]);
bulletins.forEach(([,ms],i)=>songs.set('fm'+(i+1),ms));
// Public presence is independent of the timestamp used to adjudicate
// missions. Receiving pulses cannot extend a wager or advance a checkpoint.
function seen(v){
  const f=v.pulse;
  const moving=f&&f.seq>v.seq&&f.car===v.car&&!v.ride&&!v.inside;
  return Math.max(v.at,v.ping?.at||0,moving?f.at:0);
}
// The invitation is a bearer capability. Live snapshots never disclose Telegram IDs,
// private saves, or the invitation itself. Social rooms renew during play.
export async function createTrips(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_deal_mail(
    uid text NOT NULL, ref text NOT NULL, receipt jsonb NOT NULL,
    issued timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(uid,ref))`;
  await sql`CREATE TABLE IF NOT EXISTS kb_cup(
    uid text NOT NULL,season integer NOT NULL,mode text NOT NULL,wins integer NOT NULL,
    PRIMARY KEY(uid,season,mode))`;
  await sql`CREATE TABLE IF NOT EXISTS kb_trips(
    owner text PRIMARY KEY, room text UNIQUE NOT NULL, invite text UNIQUE NOT NULL,
    players jsonb NOT NULL, step smallint NOT NULL DEFAULT 0, ending text, cargo smallint NOT NULL DEFAULT 0,
    started timestamptz NOT NULL DEFAULT now(), expires timestamptz NOT NULL DEFAULT now()+interval '2 hours')`;
}
export async function trip(sql,{id,name},q,check,nonce,other,ref){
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
    await sql`UPDATE kb_trips SET players=(SELECT CASE WHEN ${!!seq}::boolean THEN
      jsonb_set(remaining,ARRAY[owner,'departures'],
        COALESCE(players->owner->'departures','{}'::jsonb)||jsonb_build_object(${id}::text,${seq}::bigint))
      ELSE remaining END
      FROM (SELECT (SELECT jsonb_object_agg(key,CASE WHEN u->>'ride'=d->>'pid' THEN
          (u-ARRAY['rideCar','rideVehicle'])||jsonb_build_object('ride','','leftRide',d->'pid',
            'x',last->'x','z',last->'z','a',last->'a','run',false)
          ELSE u END)
        FROM jsonb_each(players) rider(key,u),
          (SELECT d,CASE WHEN (d->'pulse'->>'seq')::bigint>(d->>'seq')::bigint
            AND d->'pulse'->'car'=d->'car' THEN d->'pulse' ELSE d END last
           FROM (SELECT players->${id}::text d) seated) previous)-${id}::text remaining) released)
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
  if([1,2,3,4,5,6].includes(p.horse)&&state.car<0&&!state.inside&&!state.ride&&!p.busSeat)state.horse=p.horse;
  if(p.sale)state.sale=true;
  if(p.racing)state.racing=true;
  if(p.busSeat&&state.car<0&&!state.inside&&!state.ride)state.busSeat=true;
  if((p.fest===1||p.fest===2)&&state.car>=0)state.fest=p.fest;
  if(p.minibus&&state.car===8&&!state.inside)state.minibus=true;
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
  if(state.inside===8&&state.car<0&&!state.ride&&pair(p.roomPos)){
    state.lower=p.lower===true;state.sitting=p.sitting===true;
    state.dish=state.sitting&&!state.lower&&Number.isInteger(p.dish)&&p.dish>0&&p.dish<=5?p.dish:0;
    state.roomPos=[round(Math.max(-19,Math.min(19,p.roomPos[0]))),round(Math.max(-9.65,Math.min(state.lower?9.65:13.1,p.roomPos[1])))];
  }else if(p.inside===22&&state.car<0&&!state.ride&&Number.isInteger(p.visit)&&p.visit>=0&&p.visit<1005&&pair(p.roomPos)){
    state.inside=22;state.visit=p.visit;
    if(Number.isInteger(p.residence)&&VillageRules.homes[p.residence]===p.visit)state.residence=p.residence;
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
     typeof fm.on==='boolean'&&Number.isSafeInteger(fm.at)&&Math.abs(fm.at-now)<4000){
    state.fm={id:fm.id,ms:fm.ms,on:fm.on,at:Math.min(now+200,fm.at)};
    if(['air','news','music'].includes(fm.mode))state.fm.mode=fm.mode;
  }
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
  if(token(p.radioKey))state.radioKey=p.radioKey;
  if(Array.isArray(p.rally)&&p.rally.length===2&&Number.isInteger(p.rally[0])&&p.rally[0]>=0&&p.rally[0]<20&&
    Number.isSafeInteger(p.rally[1])&&p.rally[1]<=now+2000&&p.rally[1]>now-180000)state.rally=p.rally;
  if(Array.isArray(p.links)){
    const links=new Map();
    for(const entry of p.links){
      if(!Array.isArray(entry)||entry.length!==2||!entry.every(token)||links.has(entry[0]))continue;
      links.set(entry[0],entry[1]);
      if(links.size===9)break;
    }
    if(links.size)state.links=Object.fromEntries(links);
  }
  const actionSeq=q.actionSeq??0;
  check(actionSeq===0||serial(actionSeq)&&!!state.seq);
  // Purely visual, bounded car and street samples. Only the server's
  // confirmed rider may receive this data. It never feeds race/mission logic.
  if(state.car>=0&&!state.ride&&!state.inside&&Array.isArray(p.cabin)){
    const limits=[1,1,6,2,2,1,1,1,1,1,1,1,5,24,1,1e14,90,4];
    if(p.cabin.length===20)limits.push(1,1);
    if(p.cabin.length===limits.length&&p.cabin.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=limits[i])){
      state.cabin=p.cabin;
      // Time since the driver integrated this position. Purely visual,
      // never used as the room timestamp or for command ordering.
      if(Number.isInteger(p.frameLag)&&p.frameLag>0&&p.frameLag<=75)state.frameLag=p.frameLag;
      const cue=p.driveCue;
      if(Array.isArray(cue)&&cue.length===4&&cue.every(Number.isFinite)&&
         (cue[0]===0||cue[0]===1)&&Math.abs(cue[1])<=18&&Math.abs(cue[2])<=2.4&&Math.abs(cue[3])<=1)state.driveCue=cue;
      if(Array.isArray(p.ridePath)){
        let previous=901;
        state.ridePath=p.ridePath.slice(0,9).filter(row=>{
          if(!Array.isArray(row)||row.length!==9||!row.every(Number.isFinite))return false;
          const [age,x,z,a,v,side,turn,wheel,lift]=row;
          if(!Number.isInteger(age)||age<18||age>=previous||Math.hypot(x-state.x,z-state.z)>2+age*.055||
             Math.abs(a)>3.15||Math.abs(v)>46||Math.abs(side)>22||Math.abs(turn)>1||Math.abs(wheel)>1||lift<0||lift>150)return false;
          previous=age;return true;
        });
      }
      if(Array.isArray(p.street))state.street=p.street.slice(0,20).filter(row=>{
        if(!Array.isArray(row)||(row.length!==14&&row.length!==17))return false;
        const [id,x,z,a,car,v,paint,look,hero,profile,kind,fall,turn,sway]=row;
        const code=(n,top)=>Number.isInteger(n)&&n>=0&&n<=top;
        return typeof id==='string'&&/^[\w:-]{1,32}$/.test(id)&&row.slice(1).every(Number.isFinite)&&
          Math.hypot(x-state.x,z-state.z)<85&&Math.abs(a)<=4&&code(car+1,12)&&Math.abs(v)<=50&&
          (row.length===14||car===-1&&/^local:\d{1,6}$/.test(id)&&code(row[14],11)&&code(row[15],11)&&code(row[16],31))&&
          code(paint,6)&&code(look,5)&&code(hero,5)&&code(profile,128)&&code(kind,2)&&
          fall>=0&&fall<=4&&Math.abs(turn)<=1&&Math.abs(sway)<=24;
      });
    }
  }
  const movement=v=>{
    const f=v.pulse;
    const pose=f&&v.seq&&f.seq>v.seq&&f.car===v.car&&
      !v.ride&&!v.inside&&!v.reaction&&!v.action&&!v.orchardSeat?f:v;
    const {x,z,a,at,seq,clock,velocity,rates,walk,flight,run}=pose;
    const result={pid:v.pid,car:v.car,inside:v.inside,ride:v.ride,x,z,a,at,seq,clock,velocity,rates,walk,flight,run};
    // A newer sample without a cabin must also clear the previous brake.
    result.cabin=pose.cabin;result.driveCue=pose.driveCue;result.frameLag=pose.frameLag;
    result.street=pose.street;result.ridePath=pose.ridePath;
    if(pose.reaction&&now-at<1150)result.reaction=pose.reaction;
    return result;
  };
  const driveStart=state.car>=0&&!state.ride&&!state.inside&&serial(p.driveStart)?p.driveStart:0;
  if(op==='tripPulse'){
    check(state.seq&&token(room));
    // Reordered motion packets can only replace an older sample. Return
    // only the few fields needed for movement, even in a big championship.
    // A rider must not publish a position. Keep independent heartbeats
    // for riders and interiors, without overwriting the last motion sample.
    const moving=!!(!state.ride&&!state.inside&&p.inside!==22&&state.velocity);
    const expected=state.car>=0&&p.vehicle!=null&&p.vehicle!==''?(token(p.vehicle)?p.vehicle:'invalid'):'';
    const lane=moving?'pulse':'ping';
    const sample=JSON.stringify(moving?movement(state):{seq:state.seq,at:now});
    const [current]=await sql`WITH written AS (
      UPDATE kb_trips SET players=jsonb_set(players,ARRAY[${id}::text,${lane}::text],${sample}::jsonb)
        WHERE ${moving||!!seat}::boolean AND room=${room} AND expires>now() AND players ? ${id}
          AND (${!seat}::boolean OR players->${id}::text->>'pid'=${seat})
          AND (${!expected}::boolean OR players->${id}::text->>'vehicle'=${expected})
          AND (${!driveStart}::boolean OR players->${id}::text->>'driveStart'=${String(driveStart)})
          AND (${!moving||state.car<0}::boolean OR greatest((players->${id}::text->>'at')::bigint,
            (players->${id}::text->'pulse'->>'at')::bigint)>${now-18000})
          -- An expired rider needs a full capacity check before rejoining.
          AND (players->${id}::text->>'ride'='' OR greatest((players->${id}::text->>'at')::bigint,
            (players->${id}::text->'ping'->>'at')::bigint)>${now-18000})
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
        'cabin',v->'cabin','frameLag',v->'frameLag','driveCue',v->'driveCue','street',v->'street','ridePath',v->'ridePath','ping',v->'ping','ride',v->'ride','inside',v->'inside',
        'still',COALESCE(v->>'action','')<>'' OR v ? 'orchardSeat','reaction',v->'reaction',
        'pid',v->'pid','car',v->'car','vehicle',v->'vehicle','at',v->'at','seq',v->'seq','clock',v->'clock','pulse',v->'pulse',
        'x',v->'x','z',v->'z','a',v->'a','velocity',v->'velocity','rates',v->'rates','run',v->'run','flight',v->'flight','walk',v->'walk'))
      FROM jsonb_each(active.players) AS person(uid,v)
      WHERE uid<>${id}
      ) AS poses,CASE WHEN greatest((active.players->${id}::text->>'at')::bigint,
        (active.players->${id}::text->'ping'->>'at')::bigint)>${now-18000}
        THEN active.players->${id}::text->>'ride' END AS rider FROM active`;
    if(!current)closed();
    const poses=[],present=[];
    for(const v of current.poses||[]){
      const at=seen(v);
      if(at<=now-4500)continue;
      if(!v.ride&&!v.inside&&!v.still){
        const pose=movement(v);
        if(v.car>=0&&v.vehicle)pose.vehicle=v.vehicle;
        if(current.rider!==v.pid){delete pose.cabin;delete pose.driveCue;delete pose.frameLag;delete pose.street;delete pose.ridePath}
        if(pose.at>now-4500&&(!v.reaction||pose.reaction)){poses.push(pose);continue}
      }
      present.push({pid:v.pid,at});
    }
    return {now,sent:Date.now(),poses,present};
  }
  if(p.instrument)state.instrument={switches:Number.isInteger(p.instrument.switches)?p.instrument.switches&255:0,stance:[0,1,2].includes(p.instrument.stance)?p.instrument.stance:0};
  if(['dance','hand','five','hug','bonnet','photo'].includes(p.emote))state.emote=p.emote;
  const district=readDistrict(p,state,now);
  if(district)state.district=district;
  // Friendly games are a short-lived pair of voluntary gestures. Position,
  // inventory and rewards are never set by the other player's invitation.
  const sp=p.spark;
  if(sp&&state.car<0&&!state.inside&&!state.ride&&token(sp.to)&&
     Number.isSafeInteger(sp.at)&&sp.at>now-42000&&sp.at<now+1800&&
     Number.isInteger(sp.kind)&&sp.kind>=0&&sp.kind<=4&&
     Number.isInteger(sp.pick)&&sp.pick>=0&&sp.pick<=(sp.kind===4?9:sp.kind===3?0:2)&&
     (!sp.go||Number.isSafeInteger(sp.go)&&sp.go>=sp.at&&sp.go<now+(sp.kind===4?4300:2200))){
    state.spark={to:sp.to,at:sp.at,kind:sp.kind,pick:sp.pick,echo:sp.echo===true,no:sp.no===true,go:sp.go||0};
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
        if(!Array.isArray(msg.to)||!msg.to.length||msg.to.length>9||!msg.to.every(token))continue;
        recent.push({text,id:msg.id,to:[...new Set(msg.to)],group:msg.group===true});
      }else recent.push({text,id:msg.id}); // Legacy room broadcasts.
    }
    if(recent.length)state.bubble={text:recent.at(-1).text,at:now,recent};
  }
  if(!state.inside&&state.car<0&&!state.ride&&Math.hypot(p.x+386,p.z-59)<20&&Number.isInteger(p.court)&&p.court>=1&&p.court<=4)state.court=p.court;
  roadPose(p,state);
  // A seat belongs to one period at the wheel, not to a person forever.
  // Only the server can issue the vehicle token. It survives normal polls.
  const atWheel=state.car>=0&&!state.ride&&!state.inside;
  if(atWheel)state.vehicle=nonce();
  if(driveStart)state.driveStart=driveStart;
  const raw=JSON.stringify(state);
  let row,stale=false,dedup=false;
  if(op==='tripOpen'){
    const roster=JSON.stringify({[id]:{...state,pid:nonce()}});
    await sql`DELETE FROM kb_trips WHERE expires<now()`;
    [row]=await sql`INSERT INTO kb_trips(owner,room,invite,players,social,village) VALUES(${id},${nonce()},${nonce()},${roster}::jsonb,${!!q.social},${!!q.social&&q.village===true})
      ON CONFLICT(owner) DO UPDATE SET social=excluded.social,village=excluded.village,room=excluded.room,invite=excluded.invite,players=excluded.players,
      started=now(),expires=excluded.expires,step=0,ending=NULL,cargo=0
      WHERE (NOT kb_trips.social OR kb_trips.expires<now()) AND (${!state.seq}::boolean OR greatest(COALESCE((kb_trips.players->kb_trips.owner->>'seq')::bigint,0),
          (kb_trips.players->kb_trips.owner->'pulse'->>'seq')::bigint,
          (kb_trips.players->kb_trips.owner->'ping'->>'seq')::bigint)<${state.seq||0}::bigint)
        AND NOT (COALESCE((kb_trips.players->kb_trips.owner->'duel'->>'stake')::int,0)>0
        AND kb_trips.players->kb_trips.owner->'duel'->>'phase' IN ('grid','live','pause')) RETURNING *`;
    if(!row){
      [row]=await sql`SELECT * FROM kb_trips WHERE owner=${id} AND expires>now()`;
      const last=row?.players[id];
      stale=!!state.seq&&state.seq<=Math.max(last?.seq||0,last?.ping?.seq||0,last?.pulse?.seq||0);
    }
  }else if(op==='tripJoin'){
    check(token(invite));
    // Re-opening a link refreshes the same seat. Count under the row lock.
    [row]=await sql`WITH admitted AS (
      UPDATE kb_trips t SET players=jsonb_set(CASE WHEN players ? ${id} THEN
        (SELECT jsonb_object_agg(key,CASE WHEN u->>'ride'=d->>'pid' THEN
          (u-ARRAY['rideCar','rideVehicle'])||jsonb_build_object('ride','','leftRide',d->'pid',
            'x',last->'x','z',last->'z','a',last->'a','run',false)
          ELSE u END)
        FROM jsonb_each(players) rider(key,u),
          (SELECT d,CASE WHEN (d->'pulse'->>'seq')::bigint>(d->>'seq')::bigint
            AND d->'pulse'->'car'=d->'car' THEN d->'pulse' ELSE d END last
           FROM (SELECT players->${id}::text d) seated) previous)
        ELSE players END,ARRAY[${id}::text],${raw}::jsonb||
          jsonb_strip_nulls(jsonb_build_object('actionSeq',players->${id}::text->'actionSeq'))||
          jsonb_build_object('pid',coalesce(players->${id}::text->>'pid',${nonce()})))
        WHERE invite=${invite} AND expires>now() AND owner<>${id}
        AND (NOT t.social OR t.players ? ${id} OR NOT EXISTS(
          SELECT 1 FROM kb_social host WHERE host.uid=t.owner AND host.policy IN ('solo','hidden')))
        AND (${!other}::boolean OR (players ? ${other||''} AND EXISTS(
          SELECT 1 FROM kb_social target JOIN kb_social mine ON mine.uid=${id}
          WHERE target.uid=${other||''} AND target.hub=t.room AND target.policy IN ('open','ask')
            AND mine.policy IN ('open','ask') AND target.seen>${now-18000} AND (
              (target.policy='open' AND EXISTS(SELECT 1 FROM kb_pals WHERE
                a=least(target.uid,mine.uid) AND b=greatest(target.uid,mine.uid) AND status='friend'))
              OR EXISTS(SELECT 1 FROM kb_calls WHERE ref=${ref||''} AND sender=target.uid AND recipient=mine.uid
                AND kind='invite' AND hub=t.room AND stamp>${now-180000})
            ))))
        AND (${!state.seq}::boolean OR COALESCE((players->owner->'departures'->>${id}::text)::bigint,0)<${state.seq||0}::bigint)
        AND (${!state.seq}::boolean OR greatest(COALESCE((players->${id}::text->>'seq')::bigint,0),
          (players->${id}::text->'pulse'->>'seq')::bigint,
          (players->${id}::text->'ping'->>'seq')::bigint)<${state.seq||0}::bigint)
        AND (players ? ${id} OR (SELECT count(*) FROM jsonb_object_keys(t.players))<CASE WHEN t.social THEN 10 ELSE 4 END)
        RETURNING *), bond AS (
          INSERT INTO kb_bonds(a,b) SELECT least(owner,${id}),greatest(owner,${id}) FROM admitted ON CONFLICT DO NOTHING
        ) SELECT * FROM admitted`;
    if(!row&&state.seq&&!other){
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
    const passenger=!!state.ride;
    const retake=atWheel&&token(q.retake)?q.retake:'';
    const requested=p.rideVehicle==null||p.rideVehicle===''?'':token(p.rideVehicle)?p.rideVehicle:'invalid';
    const simple=!!(actionSeq&&(q.stage||q.cargo)&&!q.deal&&!q.team&&!q.duel&&!q.chase);
    // Sequence numbers are scoped to one public seat. The UPDATE predicate
    // is rechecked under the row lock, including after a concurrent poll.
    // Compare-and-advance protects against stale clients, retries and simultaneous choices.
    [row]=await sql`UPDATE kb_trips t SET
      expires=CASE WHEN social AND expires<now()+interval '1 hour' THEN now()+interval '2 hours' ELSE expires END,
      players=jsonb_set(jsonb_set(CASE WHEN (players->${id}::text->>'car')::int>=0 AND
        ((players->${id}::text->>'car')::int<>${atWheel?state.car:-1} OR
          (players->${id}::text->>'driveStart') IS DISTINCT FROM ${driveStart?String(driveStart):null}::text OR
          greatest((players->${id}::text->>'at')::bigint,(players->${id}::text->'pulse'->>'at')::bigint)<=${now-18000}::bigint-CASE WHEN t.social AND players->${id}::text->>'vehicle'=${retake} THEN 102000 ELSE 0 END)
        THEN (SELECT jsonb_object_agg(key,CASE WHEN u->>'ride'=d->>'pid' THEN
          (u-ARRAY['rideCar','rideVehicle'])||jsonb_build_object('ride','','leftRide',d->'pid',
            'x',last->'x','z',last->'z','a',last->'a','run',false)
          ELSE u END)
        FROM jsonb_each(players) rider(key,u),
          (SELECT d,CASE WHEN (d->'pulse'->>'seq')::bigint>(d->>'seq')::bigint
            AND d->'pulse'->'car'=d->'car' THEN d->'pulse' ELSE d END last
           FROM (SELECT players->${id}::text d) seated) previous)
        ELSE players END,ARRAY[${id}::text],((players->${id}::text) - ARRAY[
        'sale','racing','vehicle','driveStart','rideVehicle','leftRide','cabin','frameLag','driveCue','street','ridePath','district',
        'velocity','rates','fest','horse','sliding','court','gardenPull','wellLid','drawAt','bucketFull','orchardSeat','teaAt','roomPos','lower','dish','sitting','shoulder',
        'instrument','emote','stolen','livery','kit','patrolRide','flatMask','disabled','cafe','patrol','incident','scars','damage','park','fm',
        'hornAt','travelSpeed','reaction','heroName','flight','walk','offer','duet','pass','prank','reply','spark','errand','visit','residence',
        'guestSeat','guestTray','guestSip','kinDrivers','radioKey','rally','links','rideError','rideCar','clock']) || ${raw}::jsonb ||
        CASE WHEN ${atWheel}::boolean AND (players->${id}::text->>'car')::int=${state.car} AND players->${id}::text ? 'vehicle'
          AND (players->${id}::text->>'driveStart') IS NOT DISTINCT FROM ${driveStart?String(driveStart):null}::text
          AND greatest((players->${id}::text->>'at')::bigint,(players->${id}::text->'pulse'->>'at')::bigint)>${now-18000}::bigint-CASE WHEN t.social AND players->${id}::text->>'vehicle'=${retake} THEN 102000 ELSE 0 END
          THEN jsonb_build_object('vehicle',players->${id}::text->'vehicle') ELSE '{}'::jsonb END ||
        CASE WHEN ${simple}::boolean THEN jsonb_build_object('actionSeq',${actionSeq}::bigint) ELSE '{}'::jsonb END ||
        CASE WHEN ${passenger}::boolean THEN (
          SELECT CASE WHEN reason IS NULL THEN jsonb_build_object('rideCar',dv->'car','rideVehicle',dv->'vehicle',
              'x',dv->'x','z',dv->'z','a',dv->'a') ELSE
            jsonb_build_object('ride','','rideError',reason,'x',prev->'x','z',prev->'z')||
            CASE WHEN reason='changed' OR prev->>'leftRide'=${state.ride}
              THEN jsonb_build_object('leftRide',${state.ride}::text) ELSE '{}'::jsonb END END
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
              WHEN (${!!requested}::boolean AND dv->>'vehicle' IS DISTINCT FROM ${requested})
                OR (${!requested}::boolean AND prev->>'leftRide'=dv->>'pid')
                OR (prev->>'ride'=dv->>'pid' AND prev->>'rideVehicle' IS NOT NULL
                  AND prev->>'rideVehicle' IS DISTINCT FROM dv->>'vehicle') THEN 'changed'
              WHEN prev->>'ride'=dv->>'pid' AND prev->'rideCar'=dv->'car' AND
                greatest((prev->>'at')::bigint,(prev->'ping'->>'at')::bigint)>${now-18000}::bigint-CASE WHEN t.social THEN 102000 ELSE 0 END THEN NULL
              WHEN (dv->>'at')::bigint<=${now-6500} THEN 'unavailable'
              WHEN dv ? 'flight' OR abs(coalesce((dv->'velocity'->>0)::float,(dv->>'travelSpeed')::float,0))>4.5 THEN 'moving'
              WHEN point((dv->>'x')::float,(dv->>'z')::float) <-> point(${state.x},${state.z}) > 7 OR
                ((prev->>'at')::bigint>${now-6500} AND point((dv->>'x')::float,(dv->>'z')::float)
                 <-> point((prev->>'x')::float,(prev->>'z')::float) > 8+least(10,greatest(0,${now}::bigint-(prev->>'at')::bigint)*.013))
                THEN 'away'
              WHEN (SELECT count(*) FROM jsonb_each(t.players) f WHERE f.key<>${id}
                AND f.value->>'ride'=dv->>'pid' AND greatest((f.value->>'at')::bigint,
                  (f.value->'ping'->>'at')::bigint)>${now-18000}::bigint-CASE WHEN t.social THEN 102000 ELSE 0 END)
                >=CASE (dv->>'car')::int WHEN 8 THEN 2 WHEN 11 THEN 1 ELSE 3 END THEN 'full'
              -- The first full response after expiry must end the old ride,
              -- even if its former driver has since stopped elsewhere.
              WHEN prev->>'ride'=dv->>'pid' AND greatest((prev->>'at')::bigint,
                (prev->'ping'->>'at')::bigint)<=${now-18000}::bigint-CASE WHEN t.social THEN 102000 ELSE 0 END THEN 'unavailable'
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
              CASE WHEN t.cargo=1 THEN point(-182,21.54) ELSE point(-1567.4,126.6) END dest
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
        AND (${!retake}::boolean OR players->${id}::text->>'vehicle'=${retake})
        AND (${!state.seq}::boolean OR COALESCE((players->${id}::text->>'seq')::bigint,0)<${state.seq||0}::bigint)
        -- A newer motion pulse in the same car supersedes an old exit,
        -- but must not starve ordinary room updates within a running drive.
        AND (${!state.seq}::boolean OR (players->${id}::text->>'car')::int<0
          OR ((players->${id}::text->>'car')::int=${atWheel?state.car:-1}
            AND (players->${id}::text->>'driveStart') IS NOT DISTINCT FROM ${driveStart?String(driveStart):null}::text)
          OR COALESCE((players->${id}::text->'pulse'->>'seq')::bigint,0)<${state.seq||0}::bigint)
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
    const deal=row.players[row.owner].deal;
    if(q.deal||['live','invite'].includes(deal?.status)){
      if(q.deal||deal?.status==='live')row=await playDeal(sql,row,id,q.deal,now,nonce,q.deal?actionSeq:0);
    }else if(q.duel||busy(row.players[row.owner].duel))row=await contest(sql,row,id,q.duel,now,nonce,q.duel?actionSeq:0,q.racePath);
    else if(q.chase)row=await convoy(sql,row,id,q.chase,now,nonce,actionSeq);
    else if(q.team&&!ongoing(visibleChase(row,now)))row=await coordinate(sql,row,id,q.team,now,nonce,actionSeq);
  }
  if(!row||seat&&row.players[id].pid!==seat)closed();
  // Commit a loan to both seats under the same row lock. Neither player's
  // next car pose can erase the other's receipt after a late response.
  const offer=row.players[id]?.spark;
  if(op==='tripSync'&&offer?.kind===4&&!offer.no&&offer.go&&now>=offer.go&&
    now-offer.go<10000&&row.players[id].swapPass?.at!==offer.at){
    const a=row.players[id],pair=Object.entries(row.players).find(([,v])=>v.pid===offer.to),b=pair?.[1],other=b?.spark;
    if(other&&!other.no&&other.kind===4&&other.echo!==offer.echo&&other.to===a.pid&&other.at===offer.at&&
      other.go===offer.go&&Math.hypot(a.x-b.x,a.z-b.z)<=6.2&&[a,b].every(v=>
        v.car<0&&!v.inside&&!v.ride&&!v.reaction&&!v.action&&seen(v)>now-4200)){
      const ready=now+450;
      const receipt=v=>JSON.stringify({at:offer.at,ready,peer:v.pid,car:v.spark.pick});
      const [committed]=await sql`UPDATE kb_trips SET players=jsonb_set(
        jsonb_set(players,ARRAY[${id}::text,'swapPass'],${receipt(b)}::jsonb),
        ARRAY[${pair[0]}::text,'swapPass'],${receipt(a)}::jsonb)
        WHERE room=${row.room} AND expires>now()
          AND players->${id}::text->'spark'=${JSON.stringify(offer)}::jsonb
          AND players->${pair[0]}::text->'spark'=${JSON.stringify(other)}::jsonb
          AND players->${id}::text->>'pid'=${a.pid} AND players->${pair[0]}::text->>'pid'=${b.pid}
          AND players->${id}::text->'swapPass'->>'at' IS DISTINCT FROM ${String(offer.at)}
        RETURNING *`;
      if(committed)row=committed;
    }
  }
  const mine=row.owner===id,self=row.players[id],me=self.pid;
  const riding=seen(self)>now-18000?self.ride:'';
  stale||=!!state.seq&&state.seq<self.seq;
  const active=new Set(Object.values(row.players).filter(v=>seen(v)>now-18000&&v.pid!==me).map(v=>v.pid));
  const ack=stale?undefined:state.bubble?.recent.map(m=>({id:m.id,ok:!m.to||m.to.every(pid=>active.has(pid))}));
  const {ledger=[],...deal}=row.players[row.owner].deal||{};
  const dealMail=ledger.filter(e=>e.eligible.includes(me)).map(({eligible,credit,customer,...e})=>({...e,repair:customer===me}));
  return {room:row.room,village:!!row.village,sent:Date.now(),mine,hostSeat:row.players[row.owner].pid,swapPass:self.swapPass?.ready>now-12000?self.swapPass:undefined,invite:mine?row.invite:undefined,me,ack,errand:self.errand,
    ...(self.taken?.at>now-10000?{taken:self.taken}:{}),seq:self.seq,stale:stale||undefined,dedup:dedup||undefined,vehicle:self.vehicle,ride:riding,
    rideVehicle:riding?self.rideVehicle:undefined,rideError:stale?undefined:self.rideError,
    yardRev:row.players[row.owner]?.yardRev||0,deal:deal.id?deal:undefined,dealMail:dealMail.length?dealMail:undefined,duel:visibleDuel(row),chase:visibleChase(row,now),team:row.players[row.owner].team,now,started:+new Date(row.started),stage:row.step,cargo:row.cargo,freight:row.players[row.owner]?.freight||0,ending:row.ending,
    peers:Object.entries(row.players).filter(([uid,v])=>uid!==id&&active.has(v.pid))
      .map(([uid,{team,deal,chase,duel,yardRev,fm,bubble,pulse,ping,swapPass,taken,actionSeq,rideError,rideCar,leftRide,driveStart,links,departures,...v}])=>{
        if(token(links?.[me]))v.direct=links[me];
        // Filter before serialization, including the preview. A recipient is
        // a room-specific random seat, never a client-supplied account ID.
        if(bubble){
          const recent=(bubble.recent||[{id:bubble.at,text:bubble.text}]).filter(m=>!m.to||m.to.includes(me));
          if(recent.length)v.bubble={at:bubble.at,text:recent.at(-1).text,recent};
        }
        if(fm&&riding===v.pid&&self.car<0&&!self.inside&&v.car>=0&&!v.ride&&!v.inside)v.fm=fm;
        // Follow the same accepted motion on every observer's screen,
        // without extending the lifetime of a disconnected passenger.
        if(v.ride&&v.rideVehicle){
          const driver=Object.values(row.players).find(u=>u.pid===v.ride);
          const pose=driver&&movement(driver);
          if(!pose||pose.at<=now-18000||driver.car<0||driver.ride||driver.inside||driver.vehicle!==v.rideVehicle){
            v.ride='';delete v.rideVehicle;
          }else{v.x=pose.x;v.z=pose.z;v.a=pose.a}
        }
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
        if(riding!==v.pid){delete v.cabin;delete v.driveCue;delete v.frameLag;delete v.street;delete v.ridePath}
        if(v.district){
          const eye=riding?Object.values(row.players).find(u=>u.pid===riding)||self:self;
          if(v.inside||v.ride||self.inside||now-v.district.at>3500||
             Math.hypot(eye.x-v.x,eye.z-v.z)>150)delete v.district;
        }
        const at=seen(row.players[uid]);
        if(at>v.at)v.seenAt=at;
        return {...v,host:row.owner===uid};
      })};
}
