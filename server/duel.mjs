import {nightPrize,nightSchema} from './night_prize.mjs';
import {ai,admit,seed,roster,driveBots,nitro} from './race_ai.mjs';
import {forRace} from './my_tracks.mjs';
import {championship,openCup,cupStep,cupView} from './cup.mjs';
import {validTrim,newSprint,sprintLobby,sprintGrid,sprintStep,sprintView} from './mayak.mjs';
import {MayakTrack as course} from './mayak_track.mjs';
import {RaceGarage} from './race_garage.mjs';
import {special,duration,pair,setup,playRound} from './rounds.mjs';
// The room owns one contest. Clients supply driving poses, never elapsed
// time, the next gate, the winner, or the arrest percentage.
const origin=[59.596,-17.549,-2.574];
const gates=[[28.44,-37.05],[-12.03,-62.38],[-44.35,-83.46],[-82.49,-111.45],[-114,-133.15],[-150.8,-152.21],[-187.9,-171.61],[-221.4,-189.72],[-262.7,-212.48],[-294.88,-232.44],[-320.85,-259.47],[-344.04,-290.18]];
export const busy=d=>!!d&&['invite','grid','live','pause'].includes(d.phase);
const get=r=>r.players[r.owner].duel;
const dist=(p,q)=>Math.hypot(p.x-q[0],p.z-q[1]);
const name=p=>p.heroName||p.name;
const drive=p=>p&&!p.ride&&!p.inside&&!p.flight;
function grid(d){
  const [x,z,a]=origin,u=Math.cos(a),v=Math.sin(a);
  return Object.fromEntries(d.members.map((pid,i)=>{
    const police=d.cop===pid;
    const side=d.cop?0:i%2?1.35:-1.35,back=d.cop?(police?16:0):6*Math.floor(i/2);
    return [pid,[x-back*u-side*v,z-back*v+side*u,a,police?7:d.cop?0:2]];
  }));
}
function step(row,id,req,now,nonce,snapshot,trace){
  const seats=Object.values(row.players),actor=row.players[id],me=actor.pid,old=get(row);
  // Use the extra samples for this turn only. Do not store them in the
  // shared player record or replay them across a restart or cup stage.
  const player=trace&&old?.phase==='live'&&trace.id===old.id&&trace.start===old.start&&
    trace.reset===(old.recovery?.[me]||0)?{...actor,bends:trace.bends}:actor;
  const lookup=pid=>seats.find(p=>p.pid===pid);
  const fresh=p=>p&&now-p.at<16000;
  // A command for a different contest must never count as a driving sample.
  if(req&&(old?.id??null)!==(req.id??null))return;
  const cmd=(old?.id??null)===(req?.id??null)?req?.action:null;
  if(!busy(old)){
    const again=cmd==='again'&&old?.members.includes(me);
    if(!again&&!(cmd==='open'&&(['cop','run','race','Mayak'].includes(req.mode)||championship(req.mode)||special(req.mode))))return;
    const host=row.players[row.owner];
    if(!drive(player)||player.patrol||['live','invite'].includes(host.chase?.phase)||['live','invite'].includes(host.team?.status))return;
    const cop=again?old.cop?(old.cop===me?'guest':me):null:req.mode==='cop'?me:req.mode==='run'?'guest':null;
    const mode=again?(old.mode||(old.cop?'cop':'race')):req.mode;
    const custom=mode==='Custom'?(again?old.series?{series:old.series,name:old.cupName}:old.custom:snapshot):null;
    if(mode==='Custom'&&!custom)return;
    const race={id:nonce(),mode,...(custom?.series?{series:custom.series,cupName:custom.name}:custom?{custom}:{}),...(championship(mode)?openCup(mode,again?old:null,me):mode==='Mayak'?newSprint(again?old:null,me):{}),prefer:again?(old.lead===me?old.mate:me):me,phase:'invite',at:now,host:me,cop,members:[me],names:{[me]:name(player)},round:again?old.round+1:1};
    return race.bots?seed(race,again?old:null):race;
  }
  const d=structuredClone(old),mine=d.members.includes(me),host=d.host===me;
  if(championship(d.mode))return cupStep(d,player,cmd,req,now,lookup,drive);
  function done(reason,winner=null){
    return {...d,phase:'done',reason,winner,end:Math.min(now,d.until??now)};
  }
  if(d.phase==='invite'){
    if(now-d.at>300000||!lookup(d.host)||cmd==='quit'&&host)return done('cancel');
    if(cmd==='chassis'&&mine&&['race','Night','Slide'].includes(d.mode)&&validTrim(req)){
      if(req.build!==undefined){
        if(!RaceGarage.valid({},[req.build])||req.build[3]!==0)return;
        (d.builds??={})[me]=[req.build];
      }
      (d.cars??={})[me]=req.car;
      (d.trim??={})[me]=[req.paint,req.stripe,req.kit||0];
      return d;
    }
    if(cmd==='bots'&&d.mode==='Mayak')return roster(d,me,req);
    if(cmd==='join'&&!mine&&(d.bots?.length||d.members.length<(d.cop||pair(d.mode)?2:4))&&drive(player)&&!player.patrol){
      admit(d,me,name(player));
      if(d.cop==='guest')d.cop=me;
      if(d.mode==='Mayak')sprintLobby(d,me,'join',req);
      return d;
    }
    const members=d.members.filter(pid=>ai(d,pid)||lookup(pid)&&!(cmd==='quit'&&pid===me));
    if(members.length!==d.members.length){
      d.members=members;
      if(d.mode==='Mayak')d.signed=d.signed.filter(pid=>members.includes(pid));
      if(!members.includes(d.cop)&&d.cop)d.cop='guest';return d;
    }
    if(d.mode==='Mayak'&&cmd!=='go')return sprintLobby(d,me,cmd,req);
    if(cmd!=='go'||!host)return;
    if(d.mode==='Mayak'){
      if(!members.every(pid=>ai(d,pid)||pid===me||d.signed.includes(pid)))return;
      if(!sprintLobby(d,me,'tune',req)||members.some(pid=>!ai(d,pid)&&pid!==me&&!d.signed.includes(pid)))return;
    }
    d.practice=members.length===1&&['Night','Slide','Mayak'].includes(d.mode);
    if(!d.practice&&members.length<2||!members.every(pid=>ai(d,pid)||fresh(lookup(pid))&&drive(lookup(pid))&&!lookup(pid).patrol))return;
    const positions=d.mode==='Mayak'?sprintGrid(d):setup(d,grid(d),gates);
    if(['race','Night','Slide'].includes(d.mode))for(const pid of members)positions[pid][3]=d.cars?.[pid]??positions[pid][3];
    return {...d,phase:'grid',at:now,grid:positions,ready:d.bots?.slice()||[],points:{},recovery:{},boost:{},lock:0};
  }
  const gone=d.members.filter(pid=>!ai(d,pid)&&(!fresh(lookup(pid))||cmd==='quit'&&pid===me));
  if(gone.length){
    if(d.bots?.length&&d.members.every(pid=>ai(d,pid)||gone.includes(pid)))return done('offline');
    if(d.mode==='Mayak'&&d.first&&gone.includes(d.first))return done('finish',d.first);
    const rest=d.members.filter(pid=>!gone.includes(pid));
    if(!d.cop&&!pair(d.mode)&&rest.length>=2){
      d.members=rest;
      if(!rest.includes(d.host))d.host=rest[0];
      if(special(d.mode)){
        if(!rest.includes(d.lead))d.lead=rest[0];
        if(!rest.includes(d.mate)||d.mate===d.lead)d.mate=rest.find(id=>id!==d.lead);
        if(gone.includes(d.it)){d.it=d.lead;d.lastHit=now}
        if(gone.includes(d.claim))d.claim=null;
        for(const id of gone)delete d.score[id];
      }
      d.ready=d.ready.filter(pid=>rest.includes(pid));
      if(d.phase==='grid'&&d.ready.length===rest.length){
        d.phase='live';d.start=now+3500;d.until=d.start+(d.mode==='Mayak'?course.limit:duration(d));
      }
      return d;
    }
    if(d.mode==='Mayak'&&d.first)return done('finish',d.first);
    return done(cmd==='quit'?'quit':'offline',rest.length===1&&d.phase==='live'&&!['Nav','Kin'].includes(d.mode)?rest[0]:null);
  }
  if(d.phase==='grid'){
    if(now-d.at>65000)return done('timeout');
    const navigator=d.mode==='Nav'&&d.mate===me;
    if(!mine||cmd!=='ready'||d.ready.includes(me)||!(navigator?player.ride===d.lead:drive(player))||player.car!==d.grid[me][3]||dist(player,d.grid[me])>2.6)return;
    d.ready.push(me);
    if(d.ready.length===d.members.length){
      d.phase='live';d.start=now+3500;d.until=d.start+(d.mode==='Mayak'?course.limit:duration(d));
    }
    return d;
  }
  if(now<d.start)return;
  if(d.mode==='Mayak'){
    const moved=driveBots(d,course,now),fired=nitro(d,player,cmd,req,now,course);
    return sprintStep(d,player,cmd,now,done)||fired||moved;
  }
  if(special(d.mode))return playRound(d,lookup,me,cmd,now,done);
  if(now>=d.until)return done(d.cop?'escaped':'timeout',d.cop?d.members.find(pid=>pid!==d.cop):null);
  if(!mine)return;
  const elapsed=now-d.start;
  const valid=pid=>{
    const p=lookup(pid);
    return drive(p)&&p.car===d.grid[pid][3]&&now-p.at<1300;
  };
  if(!d.cop){
    const n=d.points[me]||0;
    if(cmd==='reset'&&valid(me)&&now-(d.recovery[me]||0)>=6000){
      d.recovery[me]=now;return d;
    }
    if(!valid(me)||dist(player,gates[n])>7.7||elapsed<1000*(n+1)||now-(d.passed?.[me]||0)<920||now-(d.recovery[me]||0)<2500)return;
    d.points[me]=n+1;
    d.passed={...d.passed,[me]:now};
    if(n+1===gates.length)return done('finish',me);
    return d;
  }
  // Accumulate only consecutive, fresh samples while BOTH cars are slow.
  const run=d.members.find(pid=>pid!==d.cop),a=lookup(d.cop),b=lookup(run);
  const gap=Math.hypot(a.x-b.x,a.z-b.z);
  const pin=valid(d.cop)&&valid(run)&&gap<=6.6&&a.travelSpeed<5&&b.travelSpeed<3.4;
  let dirty=false;
  if(pin||d.lock){
    const t=Math.min(a.at,b.at);
    if(!pin){d.lock=0;delete d.sample;dirty=true}
    else if(t>(d.sample||0)){
      d.lock=d.sample&&t-d.sample<1000?d.lock+t-d.sample:1;
      d.sample=t;dirty=true;
      if(d.lock>=2400)return done('caught',d.cop);
    }
  }
  if(cmd==='boost'&&valid(me)&&now-(d.boost[me]||0)>=18000){
    d.boost[me]=now;dirty=true;
  }
  return dirty?d:undefined;
}
export function visibleDuel(row){
  const d=get(row);
  if(d&&championship(d.mode))return cupView(d);
  if(d?.mode==='Mayak')return sprintView(d);
  if(!d||d.cop||special(d.mode))return d;
  // Compare samples on one clock. Don't claim a lead inside the margin
  // of a single network tick, especially during a side-by-side start.
  const places={};
  if(d.phase==='live'){
    const drivers=Object.values(row.players).filter(p=>d.members.includes(p.pid));
    const at=Math.max(...drivers.map(p=>p.at));
    const progress=drivers.map(p=>{
      const n=d.points[p.pid]||0;
      const ds=Math.min(.22,(at-p.at)/1000)*(p.velocity?.[0]||0);
      const gap=dist({x:p.x+ds*Math.cos(p.a),z:p.z+ds*Math.sin(p.a)},gates[n]);
      return {pid:p.pid,n,gap};
    });
    for(const p of progress){
      const tie=progress.some(q=>q!==p&&q.n===p.n&&Math.abs(q.gap-p.gap)<2.6);
      places[p.pid]=tie?0:1+progress.filter(q=>q.n>p.n||q.n===p.n&&q.gap<p.gap).length;
    }
  }
  return {...d,gates,places};
}
// Week starts Monday 00:00 on the village clock (UTC+3).
const week=now=>Math.floor((now+10800000-345600000)/604800000);
export async function standings(sql,room,id){
  const k=week(Date.now());
  const scores=await sql`WITH company AS (
    SELECT p.key AS uid,p.value->>'pid' AS pid,p.value->>'name' AS nick
    FROM kb_trips t,jsonb_each(t.players) p
    WHERE room=${room} AND expires>now() AND players ? ${id}
  ) SELECT pid,nick,coalesce(sum(least(wins,3)) FILTER(WHERE mode IS NOT NULL),0)::int AS points,
    coalesce(jsonb_object_agg(mode,wins) FILTER(WHERE mode IS NOT NULL),'{}'::jsonb) AS results
    FROM company LEFT JOIN (SELECT * FROM kb_cup WHERE season=${k}) current_cup USING(uid)
    GROUP BY pid,nick ORDER BY points DESC,nick,pid`;
  return {scores,until:(k+1)*604800000+345600000-10800000};
}
export async function contest(sql,row,id,req,now,nonce,actionSeq=0,trace){
  const actor=row.players[id],initial=get(row);
  const snapshot=req?.action==='open'&&req.mode==='Custom'?await forRace(sql,id,req.track):null;
  for(let k=0;row&&k<4;k++){
    const prev=get(row);
    // Retry a competing driver's update, never apply an older command to a
    // replacement seat, a newer pose or a new stage of the championship.
    if(row.players[id].pid!==actor.pid||row.players[id].seq!==actor.seq||
       prev?.id!==initial?.id||prev?.stage!==initial?.stage)return row;
    const result=step(row,id,req,now,nonce,snapshot,trace);
    if(!result)return row;
    // Existing rooms from before the weekly cup only carried the cop flag.
    result.mode||=result.cop?'cop':'race';
    result.rev=(prev?.rev||0)+1;
    if(result.mode==='Outlaw'&&result.phase==='done'){
      const prize=nightPrize(result);
      if(prize)result.prize=prize;
    }
    const winners=result.phase==='done'&&result.mode!=='Custom'&&!result.practice&&!result.unranked&&!['quit','offline','cancel'].includes(result.reason)
      ?result.victors||(result.winner?[result.winner]:[]):[];
    const settle=result.phase==='done'&&result.stake>0;
    const recipient=settle&&result.winner||'';
    // A live room can hit a new worker without a load request. Bootstrap
    // on a contest write only, never before a pose's capture timestamp.
    await nightSchema(sql);
    const [saved]=await sql`WITH saved AS (UPDATE kb_trips SET
      expires=CASE WHEN ${!!result.series&&result.phase==='invite'&&!result.stage}::boolean THEN greatest(expires,now()+interval '100 minutes') ELSE expires END,
      players=jsonb_set(CASE WHEN ${!!actionSeq}::boolean THEN
        jsonb_set(players,ARRAY[${id}::text,'actionSeq'],to_jsonb(${actionSeq}::bigint)) ELSE players END,
        ARRAY[owner,'duel'],${JSON.stringify(result)}::jsonb)
      WHERE room=${row.room} AND expires>now() AND players ? ${id}
      AND players->${id}::text->>'pid'=${actor.pid}
      AND COALESCE((players->${id}::text->>'seq')::bigint,0)=${actor.seq||0}::bigint
      AND (${!req}::boolean OR (SELECT jsonb_agg(v->'pid') FROM jsonb_each(players) f(uid,v))
        @> ${JSON.stringify(Object.values(row.players).map(v=>v.pid))}::jsonb)
      AND coalesce((players->owner->'duel'->>'rev')::int,0)=${prev?.rev||0}
      AND coalesce(players->owner->'deal'->>'status','') NOT IN ('live','invite')
        AND coalesce(players->owner->'team'->>'status','') NOT IN ('live','invite')
      AND coalesce(players->owner->'chase'->>'phase','') NOT IN ('live','invite')
      RETURNING *), ranked AS (
        INSERT INTO kb_cup(uid,season,mode,wins)
        SELECT p.key,${week(now)}::int,${result.cop?'chase':result.mode}::text,1
        FROM saved,jsonb_each(saved.players) p
        WHERE ${JSON.stringify(winners)}::jsonb ? (p.value->>'pid')
        ON CONFLICT (uid,season,mode) DO UPDATE SET wins=kb_cup.wins+1
      ), trophy AS (
        INSERT INTO kb_night_prizes(contest,uid,model,prize)
          SELECT t.item->>'contest',p.key,(t.item->>'car')::int,t.item
          FROM saved s CROSS JOIN LATERAL jsonb_each(s.players) p
          CROSS JOIN LATERAL (SELECT s.players->s.owner->'duel'->'prize' AS item) t
          WHERE t.item IS NOT NULL AND p.value->>'pid'=s.players->s.owner->'duel'->>'winner'
          ON CONFLICT DO NOTHING
      ), closed AS (
        DELETE FROM kb_race_holds h USING saved WHERE ${!!settle}::boolean AND h.room=saved.room
          AND h.contest=${result.id} RETURNING h.*
      ), award AS (
        SELECT EXISTS (SELECT 1 FROM closed WHERE seat=${recipient}) AS won
      ), receipts AS (
        INSERT INTO kb_silver(ref,uid,target,amount,sender,recipient)
        SELECT slip,'kubachi-race',uid,
          CASE WHEN NOT award.won THEN amount ELSE (SELECT sum(amount) FROM closed)::int END,
          CASE WHEN NOT award.won THEN 'Гонки · возврат взноса' ELSE 'Гонки · победа' END,''
        FROM closed,award WHERE NOT award.won OR seat=${recipient}
      ) SELECT * FROM saved`;
    if(saved)return saved;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
  }
  return row;
}
