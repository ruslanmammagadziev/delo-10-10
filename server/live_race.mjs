// Casual public heats use only visit handles. They never enter the private
// trip, wallet, prize, social invitation or radio protocols.
import {RaceGarage} from './race_garage.mjs';
import {validTrim} from './mayak.mjs';
import {RaceSpec} from './race_spec.mjs';
import {CupRoutes} from './cup_routes.mjs';
import {MayakTrack} from './mayak_track.mjs';
import {publicName} from './live.mjs';

const courses=RaceSpec.tracks(CupRoutes,MayakTrack);
const trails=RaceSpec.bridle(MayakTrack);
const pathFor=r=>(r.horse?trails:courses)[r.route];
const capacity=r=>r.horse?6:12;
const handle=v=>typeof v==='string'&&/^[\w-]{24}$/.test(v);
const idle=20000,countdown=8000,display=45000;
const rideWindow=r=>r.horse&&(r.phase==='grid'||r.phase==='live');
const gridM=i=>3+Math.floor(i/2)*7.2;
const gridSide=i=>i%2?1.48:-1.48;
const {max,min,abs,hypot}=Math;

export async function liveRaceSchema(sql){
  // One bounded record per pool. Each driver writes only their own one of
  // 12 lap records. A roster change advances the shared revision, a position
  // tick does not invalidate simultaneous ticks received from other drivers.
  await sql`CREATE TABLE IF NOT EXISTS kb_live_race(
    pool integer PRIMARY KEY,rev bigint NOT NULL,race jsonb,laps jsonb NOT NULL)`;
}

const botCount=r=>Math.min(r.bots||0,capacity(r)-r.members.length);
function rivals(r,now){
  const n=botCount(r);
  if(!n)return [];
  const course=pathFor(r);
  return Array.from({length:n},(_,i)=>{
    const slot=r.botSlots?.[i]??r.members.length+n-1-i;
    const run=RaceSpec.pacer(course,i,slot),elapsed=r.startAt?now-r.startAt:0;
    const finish=r.startAt&&elapsed>=run.finish?r.startAt+run.finish:0;
    return {bot:i+1,pid:'pace'+i,name:['Карим','Саида','Азиз'][i]+' · Бот',...(r.horse?{coat:[3,2,5][i],car:-1}:{car:[2,4,0][i]}),slot,
      m:run.sample(elapsed).m,finish,back:0,ready:true};
  });
}
export function raceSummary(race,seat,peers,now){
  if(!race||(['lobby','done'].includes(race.phase)&&race.until<=now))return null;
  const visible=race.members.filter(p=>p.pid===seat||peers.some(v=>v.pid===p.pid));
  const joined=visible.some(v=>v.pid===seat);
  // A blocked spectator shouldn't be invited to a heat they cannot open.
  if(!joined&&visible.length!==race.members.length)return null;
  const count=visible.length+(race.results||[]).filter(p=>!visible.some(v=>v.pid===p.pid)).length;
  if(!count)return null;
  let phase=race.phase==='grid'&&race.startAt&&now>=race.startAt?'live':race.phase;
  if(phase==='live'&&now>=race.until){
    if(now>=race.until+display)return null;
    phase='done';
  }
  const source=phase==='lobby'&&!joined&&visible.length<capacity(race)&&(race.calls?.[seat]||(race.shoutUntil>now&&race.host));
  return {id:race.id,route:race.route,phase,count:count+botCount(race),joined,...(race.horse?{horse:true}:{}),...(race.night?{night:true}:{}),
    ...(phase==='lobby'&&visible.some(v=>v.pid===race.host)?{organizer:race.host}:{}),
    ...(source&&visible.some(v=>v.pid===source)?{from:source}:{})};
}

const getLap=(ctx,member)=>ctx.laps[member.key];
function visible(ctx){
  const r=ctx.race;
  if(!r||r.members.some(p=>ctx.hidden.has(p.pid)))return null;
  const members=r.members.map(p=>{
    const u=getLap(ctx,p);
    return {pid:p.pid,name:publicName(p.pid,p.key,ctx.names.get(p.pid)),car:p.car,slot:p.slot,
      ...(p.key===ctx.key&&p.build?{build:p.build}:{}),
      ...(p.key===ctx.key&&p.trim?{trim:p.trim}:{}),
      ...(r.phase==='lobby'&&u.tuning&&ctx.now-u.at<7000?{tuning:true}:{}),
      ...(r.horse?{coat:p.coat,rider:u.rider||RaceSpec.saddle(p.slot)}:{}),
      ...(p.key===ctx.key&&u.fuel?{fuel:u.fuel}:{}),m:u.m??(r.horse?0:gridM(p.slot)),back:u.back||0,finish:u.finish||0,ready:!!r.grid&&u.ready===r.grid};
  });
  let winner=r.winner||null;
  // An immutable finish survives leaving the race. Once a player is no
  // longer publicly visible, unlink the result from their old visit handle.
  for(const s of r.results||[]){
    if(members.some(p=>p.pid===s.pid))continue;
    const anonymous=ctx.hidden.has(s.pid)||!ctx.active.has(s.pid);
    const pid=anonymous?s.ref:s.pid;
    if(winner===s.pid)winner=pid;
    members.push({pid,name:anonymous?'Участник №'+(s.slot+1):publicName(s.pid,s.key,ctx.names.get(s.pid)),
      ...(r.horse?{coat:s.coat}:{}),car:s.car,slot:s.slot,m:pathFor(r).length,finish:s.finish,back:s.back,ready:true,left:true});
  }
  const driving=r.phase==='live'||r.phase==='done';
  const bots=rivals(r,driving?Math.min(ctx.now,r.ended||r.until):0);
  const called=r.phase==='lobby'&&members.some(m=>m.pid===ctx.seat)?
    Object.keys(r.calls||{}).filter(pid=>!ctx.hidden.has(pid)&&ctx.active.has(pid)):[];
  return {id:r.id,route:r.route,host:r.host,phase:r.phase,startAt:r.startAt,until:r.until,
    ...(r.horse?{horse:true}:{}),members:members.concat(bots),winner,night:!!r.night,bots:bots.length,called};
}

function end(r,now,winner){
  r.phase='done';r.ended=now;r.until=now+display;r.winner=winner||null;
}
function settle(ctx,now){
  const r=ctx.race;if(!r)return;
  for(const p of r.members){
    const u=getLap(ctx,p);
    if(u?.pid!==p.pid||!u.finish||r.results?.some(v=>v.pid===p.pid))continue;
    (r.results??=[]).push({...p,finish:u.finish,back:u.back||0,at:u.at,ref:ctx.nonce()});
    r.results.sort((x,y)=>x.finish-y.finish||x.slot-y.slot);
  }
  // The person requesting a block exits a shared heat. A spectator cannot
  // cancel someone else's race by blocking its organiser.
  const gone=new Set(ctx.blocks.filter(([a,b])=>r.members.some(p=>p.pid===b)).map(([a])=>a));
  r.members=r.members.filter(p=>{
    const u=getLap(ctx,p);
    return u?.pid===p.pid&&ctx.active.has(p.pid)&&!gone.has(p.pid)&&
      (r.phase==='done'||u.finish||u.at>now-(rideWindow(r)?RaceSpec.rideGrace:idle));
  });
  if((!r.members.length&&!r.results?.length)||(['done','lobby'].includes(r.phase)&&now>=r.until)){
    ctx.race=null;return;
  }
  const first=()=>{if(!r.members.some(p=>p.pid===r.host))r.host=r.members[0]?.pid||null};
  first();
  if(r.phase==='done'){
    if(!rivals(r,r.ended).some(p=>p.pid===r.winner)&&!r.members.some(p=>p.pid===r.winner)&&!r.results?.some(p=>p.pid===r.winner))r.winner=null;
    return;
  }
  if(r.phase==='grid'){
    const ready=r.members.filter(p=>getLap(ctx,p).ready===r.grid);
    if(r.members.length+botCount(r)<2||(!r.startAt&&now>=r.until&&(!ready.length||ready.length+botCount(r)<2))){
      r.phase='lobby';r.startAt=r.grid=0;delete r.botSlots;r.until=now+180000;
    }else if(!r.startAt&&(ready.length===r.members.length||now>=r.until)){
      r.members=ready;first();
      r.startAt=now+countdown;r.until=r.startAt+pathFor(r).limit;
    }else if(r.startAt&&now>=r.startAt)r.phase='live';
  }
  if(r.phase==='live'){
    const bots=rivals(r,Math.min(now,r.until));
    const results=[...(r.results||[]),...bots.filter(p=>p.finish)].sort((a,b)=>a.finish-b.finish||a.slot-b.slot);
    const remaining=r.members.filter(p=>!getLap(ctx,p).finish).concat(bots.filter(p=>!p.finish));
    if(results.length)r.until=min(r.until,results[0].finish+(r.horse?Math.ceil(pathFor(r).length*60):30000));
    if(!remaining.length||now>=r.until||remaining.length+results.length<2){
      end(r,min(now,r.until),results[0]?.pid||(r.members.length===1?r.members[0].pid:null));
      if(now>=r.until)ctx.race=null;
    }
  }
}

function progress(r,p,u,pose,manual,now,check){
  if(u.finish||now<(u.freeze||0))return;
  const road=pathFor(r),prev=u.m??gridM(p.slot);
  const [X,Z,at]=u.sample||[...road.at(prev,gridSide(p.slot)).slice(0,2),r.startAt];
  const reset=()=>{
    u.back=(u.back||0)+1;u.m=prev;u.freeze=now+1000;
    u.sample=[...road.at(prev).slice(0,2),u.freeze];delete u.off;
  };
  if(manual)return reset();
  if(!pose)return;
  check([pose.x,pose.z,pose.a,pose.speed].every(Number.isFinite));
  check(pose.car===p.car,409,'car');
  const {x,z}=pose,{m,gap}=road.project(x,z,prev);
  const dt=max(0,now-at),delta=m-prev,distance=hypot(x-X,z-Z);
  // Interpolate the entire reported chord, not just the two endpoints. A
  // nearby switchback can be well within the width of another road.
  // Same physical envelope as the private cup (24.45 m/s maximum).
  // Carry unused tolerance across packets instead of granting 3 m per tick.
  const allowance=min(48,(u.credit??3)+dt*.025);
  let bad=gap>road.edge||m<0||abs(delta)>allowance||distance>dt*.027+3;
  for(let k=2;!bad&&k<distance;k+=2){
    const f=k/distance,expected=prev+delta*f;
    const q=road.project(X+(x-X)*f,Z+(z-Z)*f,expected,18);
    if(q.gap>road.edge||abs(q.m-expected)>7)bad=true;
  }
  if(u.off&&now-u.off>=900)return reset();
  if(bad){u.off||=now;return}
  delete u.off;
  u.sample=[x,z,now];u.m=m;u.credit=min(3,allowance-abs(delta));
  if(delta>0&&m>=road.length-.01){
    const offset=min(250,dt*max(0,m-road.length)/delta);
    u.finish=Math.round(now-offset);u.m=road.length;
  }
}

function update(ctx,q,now,check,nonce){
  const {seat,action,seq}=q,{key}=ctx;
  const previous=ctx.laps[key];
  const r=ctx.race;
  if(action!=='create'&&r?.id!==q.id)ctx.obsolete=true;
  if(previous?.pid===seat&&seq<=previous.seq)return;
  const member=r?.members.find(v=>v.pid===seat);
  const save=u=>{ctx.laps[key]=ctx.patch={...(previous?.calledAt?{calledAt:previous.calledAt}:{}),...u,pid:seat,seq,at:now}};
  function call(){
    const to=q.to;
    check(ctx.race.members.length<capacity(ctx.race),409,'busy');
    check(handle(to)&&ctx.active.has(to)&&!ctx.hidden.has(to)&&!ctx.race.members.some(v=>v.pid===to),409,'absent');
    const calls=ctx.race.calls??={};
    if(calls[to])return;
    check(Object.keys(calls).length<32,409,'busy');
    check(!previous?.calledAt||now-previous.calledAt>=700,409,'slow');
    calls[to]=seat;
    save({...(ctx.patch||previous),calledAt:now});
  }
  function configure(){
    check(Number.isInteger(q.bots)&&q.bots>=0&&q.bots<=3);
    ctx.race.bots=q.bots;
  }
  const join=()=>{
    const horse=!!ctx.race.horse;
    check(horse===(q.horse===true),409,'expired');
    if(horse)check(Number.isInteger(q.coat)&&q.coat>=1&&q.coat<=6);
    else check(pathFor(ctx.race).models.includes(q.car),400,'car');
    const mount=horse?{car:-1,coat:q.coat}:{car:q.car};
    if(!horse){
      if(q.build!==undefined){
        check(RaceGarage.valid({},[q.build]),400,'build');
        mount.build=q.build;
      }
      if(q.trim!==undefined){
        check(Array.isArray(q.trim)&&q.trim.length===3&&Number.isSafeInteger(q.trim[2])&&
          validTrim({car:q.car,paint:q.trim[0],stripe:q.trim[1],kit:q.trim[2]}),400,'build');
        mount.trim=q.trim;
      }else if(member&&member.car!==q.car)delete member.trim;
    }
    if(member&&r===ctx.race)Object.assign(member,mount);
    else{
      check(ctx.race.members.length<capacity(ctx.race),409,'busy');
      const slot=Array.from({length:12},(_,i)=>i).find(i=>!ctx.race.members.some(p=>p.slot===i));
      ctx.race.members.push({pid:seat,key,...mount,slot});
    }
    save({});
  };
  if(action==='create'){
    check(Number.isInteger(q.route)&&q.route>=0&&q.route<(q.horse===true?trails.length:courses.length));
    check(!r||r.phase==='done',409,'already');
    ctx.race={id:nonce(),route:q.route,host:seat,phase:'lobby',startAt:0,until:now+180000,members:[]};
    if(q.horse===true)ctx.race.horse=true;
    ctx.race.night=!ctx.race.horse&&q.night===true;
    if(q.openCall===true&&!q.to)ctx.race.shoutUntil=now+30000;
    if(q.bots!==undefined)configure();
    join();
    if(q.to)call();
    return;
  }
  if(!r||r.id!==q.id){
    if(action==='sync'||action==='leave'){ctx.obsolete=true;return}
    check(false,409,'expired');
  }
  if(r.members.some(p=>ctx.hidden.has(p.pid))){
    if(action==='sync'||action==='leave')return;
    check(false,409,'private');
  }
  if(action==='leave'){
    r.members=r.members.filter(p=>p.pid!==seat);save({});return;
  }
  if(action==='join'){
    check(r.phase==='lobby',409,'started');join();
    if(q.to&&r.members.length<capacity(r)&&handle(q.to)&&ctx.active.has(q.to)&&!ctx.hidden.has(q.to)&&!r.members.some(m=>m.pid===q.to))call();
    return;
  }
  if(action==='call'||action==='bots'){
    check(member,403,'private');check(r.phase==='lobby',409,'started');
    if(action==='call')return call();
    check(r.host===seat,403,'host');configure();save(previous);return;
  }
  if(action==='start'){
    check(r.host===seat,403,'host');check(r.phase==='lobby',409,'started');
    check(!r.members.some(m=>{const u=getLap(ctx,m);return u.tuning&&now-u.at<7000}),409,'tuning');
    check(r.members.length+botCount(r)>=2,409,'few');
    r.bots=botCount(r);
    r.botSlots=Array.from({length:r.bots},(_,i)=>r.members.length+r.bots-1-i);
    const slots=r.members.map((_,i)=>i);
    for(const p of r.members)p.slot=slots.splice(Math.floor(Math.random()*slots.length),1)[0];
    r.phase='grid';r.grid=nonce();r.startAt=0;r.until=now+45000;
    save({});return;
  }
  if(!member){check(action==='sync',409,'expired');return}
  const u={...previous};
  if(r.phase==='lobby'&&!r.horse&&action==='sync'){
    if(q.tuning===true)u.tuning=true;
    else delete u.tuning;
  }
  if(r.horse)check(action==='sync');
  if(action==='reset')check(r.phase==='live',409,'started');
  if(r.phase==='grid'&&q.ready===true)u.ready=r.grid;
  if(r.phase==='live'){
    if(r.horse){
      const s=u.rider=previous.rider?{...previous.rider}:RaceSpec.saddle(member.slot);
      if(!s.time&&q.reins){
        const {from,keys}=q.reins;
        check(Number.isSafeInteger(from)&&from>=0&&typeof keys==='string'&&keys.length<=RaceSpec.rideBuffer&&!/[^0-8]/.test(keys));
        const elapsed=Math.floor((now-r.startAt)/50);
        // Ignore retransmitted steps and bound the catch-up after backgrounding.
        s.tick=max(s.tick,elapsed-RaceSpec.rideBuffer);
        while(!s.time&&s.tick<elapsed&&s.tick>=from&&s.tick<from+keys.length)
          RaceSpec.stride(pathFor(r),s,Number(keys[s.tick-from]));
        u.m=s.m;
        if(s.time)u.finish=r.startAt+s.time;
      }
      save(u);return;
    }
    if(q.bends!=null)check(Array.isArray(q.bends)&&q.bends.length<=25);
    if(action==='sync'&&q.pose&&q.bends&&now-(u.sample?.[2]??r.startAt)>700){
      for(const row of q.bends){
        check(Array.isArray(row)&&row.length===3&&row.every(Number.isFinite));
        const [age,x,z]=row,stamp=now-age;
        if(age<100||age>6200||stamp<=(u.sample?.[2]??r.startAt))continue;
        progress(r,member,u,{...q.pose,x,z},false,stamp,check);
        if(u.finish){u.finish=now;break}
        if(u.off||u.freeze>stamp)break;
      }
    }
    progress(r,member,u,q.pose,action==='reset',now,check);
    if(action==='nitro'&&!u.off&&!u.finish&&now>=(u.freeze||0)&&q.pose?.speed>2&&q.pose.car===member.car){
      const fired=RaceGarage.fire(u.fuel,member.build?.[3]??1,now,q.shot);
      if(fired)u.fuel=fired;
    }
  }
  save(u);
}

// A direct challenge is just a short-lived offer until its recipient agrees.
// The same revision check serialises accept, cancel and public lobby creation.
const directOps=['invite','accept','decline','cancel'];
function challenge(ctx,q,now,check,nonce){
  const {seat,active,hidden}=ctx;
  const list=(ctx.laps.invites||[]).filter(i=>i.until>now&&active.has(i.from)&&active.has(i.to));
  const pending=list.find(i=>i.id===q.id);
  const free=()=>check(!ctx.race||ctx.race.phase==='done',409,'already');
  const mount=(horse,data,route)=>{
    if(horse){
      check(Number.isInteger(data.coat)&&data.coat>=1&&data.coat<=6);
      return {car:-1,coat:data.coat};
    }
    check(courses[route].models.includes(data.car),400,'car');
    return {car:data.car};
  };
  if(q.action==='invite'){
    free();
    check(handle(q.to)&&q.to!==seat&&active.has(q.to)&&!hidden.has(q.to),409,'absent');
    const sent=list.find(i=>i.from===seat&&!i.declined);
    if(sent?.to===q.to&&sent.horse===(q.horse===true)&&sent.night===!!q.night){
      ctx.invite=sent;return;
    }
    check(!list.some(i=>i.from===seat&&i.to===q.to&&i.declined),429,'slow');
    check(!list.some(i=>!i.declined&&[i.from,i.to].some(v=>v===seat||v===q.to)),409,'invited');
    const horse=q.horse===true,route=q.route;
    check(Number.isInteger(route)&&route>=0&&route<(horse?trails:courses).length);
    const offer=ctx.invite={from:seat,to:q.to,id:nonce(),until:now+45000,horse,night:!horse&&!!q.night,
      route,mount:mount(horse,q,route),seq:q.seq};
    ctx.invites=[offer,...list.filter(i=>i.from!==seat)];
    return;
  }
  if(q.action==='accept'&&ctx.race?.id===q.id&&ctx.race.members.some(v=>v.pid===seat))return;
  check(pending&&!pending.declined,409,'expired');
  const {from,to,horse,night,id,route}=pending;
  check(q.action==='cancel'?from===seat:to===seat,403,'private');
  check(!hidden.has(from)&&!hidden.has(to),409,'private');
  if(q.action==='cancel'){ctx.invites=list.filter(i=>i!==pending);return}
  if(q.action==='decline'){
    pending.declined=true;pending.until=now+8000;ctx.invites=list;return;
  }
  free();
  const hostKey=ctx.slots[from];
  ctx.race={id,host:from,phase:'lobby',route,night,...(horse?{horse:true}:{}),startAt:0,until:now+180000,
    members:[{pid:from,key:hostKey,...pending.mount,slot:0},{pid:to,key:ctx.key,...mount(horse,q,route),slot:1}]};
  ctx.hostPatch={[hostKey]:{pid:from,seq:pending.seq,at:now}};
  ctx.patch={pid:to,seq:q.seq,at:now};
  Object.assign(ctx.laps,ctx.hostPatch,{[ctx.key]:ctx.patch});
  ctx.invites=[];
}

export async function liveRace(sql,{id},q,check,nonce){
  const {seat,seq,action}=q;
  check(['create','join','start','sync','reset','nitro','leave','call','bots',...directOps].includes(action)&&handle(seat));
  check(Number.isSafeInteger(seq)&&seq>0&&(action==='create'||action==='invite'||handle(q.id)));
  // Use the original receive time on a contention retry. A simultaneous
  // finish must not cost a driver a trip to PostgreSQL on the stopwatch.
  const now=Date.now();
  for(let retry=0;retry<16;retry++){
    // A slow village poll must not evict a rider before their race inputs
    // arrive. Extend only an existing seat in this heat. Leaving, changing
    // privacy or blocking another player still takes effect immediately.
    const [rec]=await sql`WITH riding AS (
        SELECT r.race->>'id' AS heat, m->>'pid' AS seat FROM kb_live_race r,
          jsonb_array_elements(r.race->'members') m
        WHERE r.pool=0 AND r.race->>'horse'='true' AND r.race->>'phase' IN ('grid','live')
      ), me AS (
        SELECT l.slot FROM kb_live l JOIN kb_social s ON l.uid=s.uid
        WHERE l.uid=${id} AND l.seat=${seat} AND l.slot IS NOT NULL
          AND (l.seen>${now-12000} OR (l.seen>${now-RaceSpec.rideGrace}
            AND EXISTS(SELECT 1 FROM riding WHERE seat=l.seat AND heat=${action==='sync'||action==='leave'?q.id:''})))
          AND s.policy IN ('ask','open')
      ), people AS (
        SELECT l.uid,l.seat,l.slot,CASE WHEN l.named THEN s.nick END AS first FROM me JOIN kb_live l ON l.slot IS NOT NULL
          JOIN kb_social s ON s.uid=l.uid WHERE s.policy IN ('ask','open') AND (l.seen>${now-idle} OR
            (l.seen>${now-RaceSpec.rideGrace} AND EXISTS(SELECT 1 FROM riding WHERE seat=l.seat)))
      ) SELECT me.slot,r.rev,r.race,r.laps,(SELECT jsonb_object_agg(seat,first) FROM people) AS active,
        (SELECT jsonb_object_agg(seat,slot) FROM people) AS slots,
        (SELECT jsonb_agg(jsonb_build_array(x.seat,y.seat)) FROM people x
          JOIN kb_live_blocks b ON x.uid=b.actor JOIN people y ON y.uid=b.subject) AS blocks
      FROM me LEFT JOIN kb_live_race r ON r.pool=0`;
    check(rec,409,'closed');
    const key=rec.slot,pool=0,blocks=rec.blocks||[];
    const hidden=new Set(blocks.filter(pair=>pair.includes(seat)).flat().filter(pid=>pid!==seat));
    const ctx={seat,now,race:rec.race,laps:rec.laps||{},key,names:new Map(Object.entries(rec.active)),active:new Set(Object.keys(rec.active)),blocks,hidden,nonce};
    const wasDone=rec.race?.phase==='done',before=JSON.stringify(rec.race),previous=ctx.laps[key];
    settle(ctx,now);
    if(directOps.includes(action)){
      ctx.slots=rec.slots;
      challenge(ctx,q,now,check,nonce);
    }else{
      update(ctx,q,now,check,nonce);
      if(action==='create'&&ctx.laps.invites?.length)ctx.invites=[];
    }
    settle(ctx,now);
    const control=!!ctx.invites||before!==JSON.stringify(ctx.race);
    if(control||ctx.patch){
      const patch={...ctx.hostPatch,...(ctx.patch?{[key]:ctx.patch}:{}),...(ctx.invites?{invites:ctx.invites}:{})};
      const won=ctx.race?.phase==='done'&&!wasDone&&ctx.race.winner;
      const [saved]=await sql`WITH saved AS (INSERT INTO kb_live_race AS old(pool,rev,race,laps)
        SELECT ${pool},1,${ctx.race?JSON.stringify(ctx.race):null}::jsonb,${JSON.stringify(patch)}::jsonb
        WHERE EXISTS(SELECT 1 FROM kb_live WHERE uid=${id} AND seat=${seat} AND slot=${rec.slot})
        ON CONFLICT(pool) DO UPDATE SET
          race=CASE WHEN ${control}::boolean THEN excluded.race ELSE old.race END,
          rev=old.rev+${control?1:0}::int,laps=old.laps||excluded.laps
        WHERE old.rev=${rec.rev??0} AND (NOT ${!!ctx.patch}::boolean OR
          old.laps->${String(key)}::text IS NOT DISTINCT FROM ${previous?JSON.stringify(previous):null}::jsonb)
        RETURNING laps), prize AS (
          UPDATE kb_live SET victories=victories+${ctx.race?.horse?0:1}::int,equestrian=equestrian+${ctx.race?.horse?1:0}::int
          WHERE seat=${won||''} AND EXISTS(SELECT 1 FROM saved)
        ) SELECT laps FROM saved`;
      if(!saved)continue;
      ctx.laps=saved.laps;
    }
    if(directOps.includes(action)&&action!=='accept'){
      const i=ctx.invite;
      return {now,...(i?{invite:{from:i.from,to:i.to,id:i.id,until:i.until,horse:i.horse,night:i.night,route:i.route}}:{})};
    }
    return {now,race:ctx.obsolete?null:visible(ctx)};
  }
  check(false,409,'busy');
}
