// The room owns a single car reservation. Only the current driver may publish
// its patrols. Passenger actions are compare-and-swap transitions, not poses.
// Network ids are an event name and the original zero-based index (zero omitted).
export const patrolCounts={first:18,run:20,turn:16,slope:16,lost:18,found:17,car:23,drive:20,foot:20,walk:19,idle:21,slow:19,help:18,ram:17,strip:18,flat:17,theft:17,siren:18,people:14,wedding:16,post:13,catch:15};
function patrolVoice(key){
  const v=typeof key==='string'&&/^([a-z]{3,7})([1-9]\d?)?$/.exec(key);
  return v&&Object.hasOwn(patrolCounts,v[1])&&Number(v[2]||0)<patrolCounts[v[1]];
}
const finite=Number.isFinite;
const xy=(x,z)=>finite(x)&&finite(z)&&x>=-2400&&x<=1600&&z>=-2400&&z<=1400;
const tuple=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>finite(v)&&Math.abs(v)<=4000);
const round=x=>Math.round(x*100)/100;
function finish(p,state){
  if(p.stolen===true)state.stolen=true;
  if(p.disabled===true)state.disabled=true;
  if(Number.isInteger(p.kit)&&p.kit>0&&p.kit<=2**48-1)state.kit=p.kit;
  if(Number.isInteger(p.livery)&&p.livery>0&&p.livery<=3)state.livery=p.livery;
  if(Number.isInteger(p.flatMask)&&p.flatMask>0&&p.flatMask<=15)state.flatMask=p.flatMask;
  if(state.car===7&&p.patrolRide===true){state.patrolRide=true;state.stolen=true}
  if(p.damage&&typeof p.damage==='object'){
    const d={};
    for(const key of ['front','rear','left','right','fx','bx','lx','rx']){
      const v=p.damage[key];if(finite(v)&&v>=0&&v<=1)d[key]=Math.round(v*1000)/1000;
    }
    if(Object.keys(d).length)state.damage=d;
  }
  if(Array.isArray(p.scars))state.scars=p.scars.slice(0,6).filter(a=>Array.isArray(a)&&a.length===3&&['front','rear','left','right','landing'].includes(a[0])&&Number.isInteger(a[1])&&a[1]>=0&&a[1]<=30&&Number.isInteger(a[2])&&a[2]>=0&&a[2]<=1000);
}
export function roadPose(p,state){
  const hits=[];
  const events=Array.isArray(p.incident)?p.incident.slice(0,8):[p.incident];
  for(const e of events){
  if(state.car>=0&&!state.inside&&!state.ride&&e&&typeof e.id==='string'&&/^(guest[0-5]|paltar[01]|crowd\d{1,3})$/.test(e.id)
    &&xy(e.x,e.z)&&Math.hypot(e.x+6,e.z+1)<18&&Math.hypot(e.x-state.x,e.z-state.z)<110
    &&finite(e.a)&&finite(e.power)&&Number.isInteger(e.n)&&e.n>0&&e.n<=2147483647){
    hits.push({id:e.id,n:e.n,power:Math.min(25,Math.max(0,e.power)),x:round(e.x),z:round(e.z),a:round(e.a%6.283185)});
  }}
  if(hits.length)state.incident=Array.isArray(p.incident)?hits:hits[0];
  if(state.car>=0)finish(p,state);
  const c=p.park;
  if(c&&state.car<0&&!state.ride&&!state.inside&&xy(c.x,c.z)&&finite(c.a)&&Math.hypot(c.x-state.x,c.z-state.z)<66&&Number.isInteger(c.car)&&c.car>=0&&c.car<12){
    const limit=(v,n)=>Number.isInteger(v)&&v>=0&&v<=n?v:0;
    const slope=v=>finite(v)&&Math.abs(v)<.85?v:0;
    state.park={car:c.car,x:round(c.x),z:round(c.z),a:c.a%6.283185,hood:c.hood===true,paint:limit(c.paint,6),livery:limit(c.livery,3),...(Number.isInteger(c.kit)&&c.kit>0&&c.kit<=2**48-1?{kit:c.kit}:{}),roadPitch:slope(c.roadPitch),roadRoll:slope(c.roadRoll)};
    finish(c,state.park);
  }
  const s=p.patrol;
  if(!s||state.ride||!Number.isInteger(s.level)||s.level<1||s.level>5||!Array.isArray(s.units)||s.units.length>4)return;
  const seen=new Set();
  for(const u of s.units){
    if(!tuple(u,6)||![0,1,2,3].includes(u[0])||seen.has(u[0])||!xy(u[1],u[2])||Math.hypot(u[1]-state.x,u[2]-state.z)>(s.target?650:115)||Math.abs(u[4])>55)return;
    seen.add(u[0]);
  }
  const timer=(v,limit)=>finite(v)?round(Math.min(limit,Math.max(0,v))):0;
  const voice=patrolVoice(s.cue)?{cue:s.cue}:{};
  const trap=s.level>=3&&(tuple(s.trap,4)||tuple(s.trap,5)&&s.trap[4]>=3&&s.trap[4]<=5.1)&&xy(s.trap[0],s.trap[1])&&Math.hypot(s.trap[0]-state.x,s.trap[1]-state.z)<650&&s.trap[3]>=0&&s.trap[3]<=9?{trap:s.trap.map(round)}:{};
  const cordon=finite(s.cordon)?{cordon:timer(s.cordon,145)}:{};
  const gate=seen.has(2)&&(tuple(s.gate,2)||tuple(s.gate,3))&&s.gate[0]>=0&&s.gate[0]<=110?{gate:[Math.ceil(s.gate[0]),s.gate[1]===1?1:0,Math.sign(s.gate[2]||0)]}:{};
  const door=seen.has(2)&&finite(s.door)&&Math.abs(s.door)<=1?{door:round(s.door)}:{};
  const van=s.units.find(u=>u[0]===2),o=s.officer;
  const officer=van&&tuple(o,8)&&xy(o[0],o[1])&&Math.hypot(o[0]-van[1],o[1]-van[2])<=6
    &&Math.abs(o[3])<=14&&o.slice(4,7).every(n=>n>=0&&n<=1)&&o[7]>=-1&&o[7]<5?{officer:o.map(round)}:{};
  state.patrol={level:s.level,...cordon,...gate,...door,...officer,...trap,...voice,...(typeof s.target==='string'&&/^[A-Za-z0-9_-]{24}$/.test(s.target)?{target:s.target}:{}),hidden:timer(s.hidden,42),arrest:timer(s.arrest,2.6),diversion:timer(s.diversion,3.2),
    units:s.units.map(u=>u.map(round)),heli:s.level>=4&&tuple(s.heli,7)&&Math.hypot(s.heli[0]-state.x,s.heli[2]-state.z)<650?s.heli.map(round):null};
}
export const ongoing=g=>g&&['invite','live'].includes(g.phase);
export function visibleChase(row,now){
  const g=row.players[row.owner].chase;
  if(!ongoing(g))return g;
  // Sharing the invitation suspends the mini app while the host picks a chat.
  // Starting still requires a fresh pose at the vehicle for every seat.
  const players=Object.values(row.players).filter(v=>v.at>=now-(g.phase==='invite'?300000:17000));
  const members=g.members.filter(pid=>players.some(v=>v.pid===pid));
  if(!members.includes(g.driver)||g.phase==='invite'&&now-g.at>300000||g.phase==='live'&&members.length<2)
    return {...g,phase:'cancel',members};
  return {...g,members,escorts:(g.escorts||[]).filter(k=>members.includes(k))};
}
function change(row,id,event,now,nonce){
  const {players,owner}=row,seat=players[id],all=Object.values(players);
  const me=seat.pid,g=visibleChase(row,now);
  if(event.action==='open'){
    if(ongoing(g)||seat.inside||seat.ride||seat.patrol||['live','invite'].includes(players[owner].team?.status))return;
    return {id:nonce(),driver:me,members:[me],escorts:[],phase:'invite',at:now};
  }
  if(!ongoing(g)||event.id!==g.id)return;
  const driving=g.driver===me,participates=g.members.includes(me);
  g.escorts=(g.escorts||[]).filter(k=>g.members.includes(k));
  if(event.action==='leave'&&participates){
    g.members=g.members.filter(k=>k!==me);g.escorts=g.escorts.filter(k=>k!==me);
    if(driving||g.phase==='live'&&g.members.length<2)g.phase='cancel';
  }else if(g.phase==='invite'&&event.action==='join'&&!participates&&!seat.inside&&!seat.patrol&&!seat.ride){
    g.members.push(me);
    if(event.own===true)g.escorts.push(me);
  }else if(g.phase==='invite'&&event.action==='go'&&driving&&g.members.length>=2){
    if(!g.members.every(pid=>all.some(u=>u.pid===pid&&!u.inside&&(g.escorts.includes(pid)?u.car>=0&&!u.flight:u.car===-1)&&!u.ride&&now-u.at<6500&&Math.hypot(u.x-59.596,u.z+17.549)<(g.escorts.includes(pid)?29:4.6))))return;
    g.phase='live';g.at=now;
  }else if(g.phase==='live'&&event.action==='offence'&&participates&&g.escorts.includes(me)&&seat.car>=0&&now-(g.offence||0)>1900){
    g.offence=now;
  }else if(g.phase==='live'&&event.action==='cover'&&participates&&(driving||g.escorts.includes(me))&&seat.car>=0&&!seat.ride&&!seat.flight){
    const host=all.find(u=>u.pid===g.driver);
    if(!host?.patrol||!g.escorts.length||(g.calls?.[me]||0)>now-9000||host.patrol.target===me)return;
    if(!host.patrol.units.some(u=>(u[0]===1||u[0]===2||u[0]===3)&&Math.hypot(u[1]-seat.x,u[2]-seat.z)<35))return;
    g.calls={...g.calls,[me]:now};g.cover={pid:me,at:now};
  }else if(g.phase==='live'&&event.action==='decoy'&&participates&&!driving&&now-(g.decoyAt||0)>=35000&&seat.ride===g.driver){
    if(!all.find(u=>u.pid===g.driver)?.patrol?.units.length)return;
    g.decoy=me;g.decoyAt=now;
  }else if(g.phase==='live'&&driving&&['escape','caught','cancel'].includes(event.action)){
    if(event.action==='escape'&&now-g.at<120000)return;
    g.phase=event.action;g.at=now;
    if(g.phase==='caught'){
      g.fine=Number.isInteger(event.fine)?Math.min(200,Math.max(0,event.fine)):0;
      g.stars=Number.isInteger(event.stars)?Math.min(5,Math.max(1,event.stars)):1;
      const subject=g.escorts.includes(event.target)?all.find(u=>u.pid===event.target):seat;
      // Only local pool offsets can be mirrored, never dialogue text or audio URLs.
      if(subject===seat&&Array.isArray(event.stopTakes)&&event.stopTakes.length===5&&
         event.stopTakes.every(i=>Number.isInteger(i)&&i>=0&&i<32))g.stopTakes=event.stopTakes;
      g.target=subject.pid;g.car=subject.car;g.paint=subject.paint;g.x=subject.x;g.z=subject.z;g.a=subject.a;
    }
  }else return;
  return g;
}
// Persist removals under the same revision as join/start. A later heartbeat
// must not resurrect a crew whose seats have already timed out.
export async function expireConvoy(sql,row,id,now){
  for(let i=0;i<4&&row;i++){
    const before=row.players[row.owner].chase;
    if(!ongoing(before))return row;
    const g=visibleChase(row,now);
    if(g.phase===before.phase&&g.members.length===before.members.length)return row;
    g.rev=before.rev+1;
    const [saved]=await sql`UPDATE kb_trips SET players=jsonb_set(players,ARRAY[owner,'chase'],${JSON.stringify(g)}::jsonb)
      WHERE room=${row.room} AND players ? ${id} AND expires>now()
      AND (SELECT jsonb_agg(jsonb_build_array(v->'pid',v->'at')) FROM jsonb_each(players) f(uid,v))
          @> ${JSON.stringify(Object.values(row.players).map(v=>[v.pid,v.at]))}::jsonb
      AND (players->owner->'chase'->>'rev')::int=${before.rev} RETURNING *`;
    if(saved)return saved;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
  }
  return row;
}
export async function convoy(sql,row,id,event,now,nonce,actionSeq=0){
  const actor=row.players[id];
  for(let i=0;i<4&&row;i++){
    if(row.players[id].pid!==actor.pid||row.players[id].seq!==actor.seq)return row;
    const old=row.players[row.owner].chase?.rev||0;
    const next=change(row,id,event,now,nonce);
    if(!next)return row;
    next.rev=old+1;
    const [saved]=await sql`UPDATE kb_trips SET players=jsonb_set(CASE WHEN ${!!actionSeq}::boolean THEN
      jsonb_set(players,ARRAY[${id}::text,'actionSeq'],to_jsonb(${actionSeq}::bigint)) ELSE players END,
      ARRAY[owner,'chase'],${JSON.stringify(next)}::jsonb)
      WHERE room=${row.room}
        AND coalesce(players->owner->'deal'->>'status','') NOT IN ('live','invite')
        AND coalesce(players->owner->'duel'->>'phase','') NOT IN ('grid','invite','live','pause') AND players ? ${id} AND expires>now()
        AND coalesce(players->owner->'team'->>'status','') NOT IN ('live','invite')
        AND players->${id}::text->>'pid'=${actor.pid}
        AND COALESCE((players->${id}::text->>'seq')::bigint,0)=${actor.seq||0}::bigint
        AND (SELECT jsonb_agg(v->'pid') FROM jsonb_each(players) f(uid,v))
          @> ${JSON.stringify(Object.values(row.players).map(v=>v.pid))}::jsonb
      AND coalesce((players->owner->'chase'->>'rev')::int,0)=${old} RETURNING *`;
    if(saved)return saved;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
  }
  return row;
}
