// The room owns a single car reservation. Only the current driver may publish
// its patrols. Passenger actions are compare-and-swap transitions, not poses.
const finite=Number.isFinite;
const xy=(x,z)=>finite(x)&&finite(z)&&x>=-2400&&x<=1600&&z>=-2400&&z<=1400;
const tuple=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>finite(v)&&Math.abs(v)<=4000);
const round=x=>Math.round(x*100)/100;
export function roadPose(p,state){
  const e=p.incident;
  if(state.car>=0&&!state.inside&&!state.ride&&e&&typeof e.id==='string'&&/^(guest[0-5]|paltar[01]|crowd\d{1,3})$/.test(e.id)
    &&xy(e.x,e.z)&&Math.hypot(e.x+6,e.z+1)<18&&Math.hypot(e.x-state.x,e.z-state.z)<110
    &&finite(e.a)&&finite(e.power)&&Number.isInteger(e.n)&&e.n>0&&e.n<=2147483647){
    state.incident={id:e.id,n:e.n,power:Math.min(25,Math.max(0,e.power)),x:round(e.x),z:round(e.z),a:round(e.a%6.283185)};
  }
  const s=p.patrol;
  if(!s||state.ride||!Number.isInteger(s.level)||s.level<1||s.level>5||!Array.isArray(s.units)||s.units.length>4)return;
  const seen=new Set();
  for(const u of s.units){
    if(!tuple(u,6)||![0,1,2,3].includes(u[0])||seen.has(u[0])||Math.hypot(u[1]-state.x,u[2]-state.z)>115||Math.abs(u[4])>55)return;
    seen.add(u[0]);
  }
  const timer=(v,limit)=>finite(v)?round(Math.min(limit,Math.max(0,v))):0;
  state.patrol={level:s.level,hidden:timer(s.hidden,12),arrest:timer(s.arrest,2.6),diversion:timer(s.diversion,3.2),
    units:s.units.map(u=>u.map(round)),heli:s.level>=4&&tuple(s.heli,7)&&Math.hypot(s.heli[0]-state.x,s.heli[2]-state.z)<200?s.heli.map(round):null};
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
  return {...g,members};
}
function change(row,id,event,now,nonce){
  const {players,owner}=row,seat=players[id],all=Object.values(players);
  const me=seat.pid,g=visibleChase(row,now);
  if(event.action==='open'){
    if(ongoing(g)||seat.inside||seat.ride||seat.patrol||['live','invite'].includes(players[owner].team?.status))return;
    return {id:nonce(),driver:me,members:[me],phase:'invite',at:now};
  }
  if(!ongoing(g)||event.id!==g.id)return;
  const driving=g.driver===me,participates=g.members.includes(me);
  if(event.action==='leave'&&participates){
    g.members=g.members.filter(k=>k!==me);
    if(driving||g.phase==='live'&&g.members.length<2)g.phase='cancel';
  }else if(g.phase==='invite'&&event.action==='join'&&!participates&&!seat.inside&&!seat.patrol&&!seat.ride){
    g.members.push(me);
  }else if(g.phase==='invite'&&event.action==='go'&&driving&&g.members.length>=2){
    if(!g.members.every(pid=>all.some(u=>u.pid===pid&&!u.inside&&u.car===-1&&!u.ride&&now-u.at<6500&&Math.hypot(u.x-59.596,u.z+17.549)<4.6)))return;
    g.phase='live';g.at=now;
  }else if(g.phase==='live'&&event.action==='decoy'&&participates&&!driving&&!g.decoy&&seat.ride===g.driver){
    g.decoy=me;
  }else if(g.phase==='live'&&driving&&['escape','caught','cancel'].includes(event.action)){
    g.phase=event.action;g.at=now;
    if(g.phase==='caught'){
      g.fine=Number.isInteger(event.fine)?Math.min(200,Math.max(0,event.fine)):0;
      g.stars=Number.isInteger(event.stars)?Math.min(5,Math.max(1,event.stars)):1;
      g.car=seat.car;g.paint=seat.paint;g.x=seat.x;g.z=seat.z;g.a=seat.a;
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
      AND (players->owner->'chase'->>'rev')::int=${before.rev} RETURNING *`;
    if(saved)return saved;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
  }
  return row;
}
export async function convoy(sql,row,id,event,now,nonce){
  for(let i=0;i<4&&row;i++){
    const old=row.players[row.owner].chase?.rev||0;
    const next=change(row,id,event,now,nonce);
    if(!next)return row;
    next.rev=old+1;
    const [saved]=await sql`UPDATE kb_trips SET players=jsonb_set(players,ARRAY[owner,'chase'],${JSON.stringify(next)}::jsonb)
      WHERE room=${row.room} AND players ? ${id} AND expires>now()
      AND coalesce((players->owner->'chase'->>'rev')::int,0)=${old} RETURNING *`;
    if(saved)return saved;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
  }
  return row;
}
