// A temporary in-world handoff. The owner's garage, money and save are
// never transferred. Inspect only the two current, mutually visible seats.
const seat=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(x);
export async function takeCar(sql,id,q,check){
  const {room,peer,kind,car,slot}=q,now=Date.now();
  check(seat(q.seat)&&seat(peer)&&peer!==q.seat&&(!room||seat(room)));
  check(['driver','park','street'].includes(kind)&&Number.isInteger(car)&&car>=0&&car<12);
  if(kind==='street')check(Number.isSafeInteger(slot)&&slot>0);
  const valid=v=>check(!!v,409,'unavailable');
  let actor,source,uid,previous;
  if(room){
    const [r]=await sql`SELECT players FROM kb_trips WHERE room=${room} AND NOT village
      AND expires>now() AND players->${id}::text->>'pid'=${q.seat}`;
    valid(r);
    actor=r.players[id];
    [uid,source]=Object.entries(r.players).find(([,v])=>v.pid===peer)||[];
    valid(source&&Math.min(actor.at,source.at)>now-4000);
    previous=source.taken;
  }else{
    const [r]=await sql`SELECT a.pose AS actor,b.pose AS source,b.uid,b.taken
      FROM kb_live a JOIN kb_live b ON b.seat=${peer}
      JOIN kb_social s ON s.uid=a.uid JOIN kb_social t ON t.uid=b.uid
      WHERE a.uid=${id} AND a.seat=${q.seat} AND a.slot IS NOT NULL AND b.slot IS NOT NULL
        AND least(a.seen,b.seen)>${now-4000} AND s.policy IN ('ask','open') AND t.policy IN ('ask','open')
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=a.uid AND subject=b.uid) OR (actor=b.uid AND subject=a.uid))`;
    valid(r);
    ({actor,source,uid,taken:previous}=r);
  }
  valid(!actor.inside&&!actor.away&&!actor.horse&&!actor.ride&&!actor.riding&&!actor.busSeat&&actor.car===-1);
  valid(!source.away&&!source.inside&&!source.ride&&!source.riding&&!source.busSeat&&!source.district?.stop);
  valid(!previous||now-previous.at>6000);
  let v=source;
  if(kind==='street'){
    const row=source.district?.rows?.find(r=>r[0]===slot);
    valid(row);
    v={x:row[1],z:row[2],a:row[3],car:row[4],speed:row[5],paint:row[6],police:row.length===18&&row[11]===1};
  }else{
    valid(!source.sale&&!source.racing);
    if(kind==='park')v=source.park;
  }
  valid(v&&v.car===car&&Math.abs(v.speed??v.velocity?.[0]??0)<=6.7&&!(v.lift>.16));
  const dx=actor.x-v.x,dz=actor.z-v.z;
  valid(Math.hypot(dx,dz)<4.5&&Math.abs(dx*Math.sin(v.a)-dz*Math.cos(v.a))<3);
  const notice={at:now,kind,car,x:v.x,z:v.z,...(kind==='street'?{slot}:{})};
  // Compare and set the previous receipt so two pedestrians at the same
  // door cannot both acquire the same vehicle, even on different workers.
  const body=JSON.stringify(notice),stamp=String(previous?.at||0);
  const result=room?
    await sql`UPDATE kb_trips SET players=jsonb_set(players,ARRAY[${uid}::text,'taken'],${body}::jsonb)
      WHERE room=${room} AND players->${uid}::text->>'pid'=${peer} AND players->${id}::text->>'pid'=${q.seat}
        AND coalesce(players->${uid}::text->'taken'->>'at','0')=${stamp}
        AND players->${uid}::text->>'car'=${String(source.car)} RETURNING 1`:
    await sql`UPDATE kb_live SET taken=${body}::jsonb WHERE uid=${uid} AND seat=${peer} AND slot IS NOT NULL
      AND coalesce(taken->>'at','0')=${stamp} AND pose->>'car'=${String(source.car)} RETURNING 1`;
  valid(result.length);
  return {car,x:v.x,z:v.z,a:v.a,paint:v.paint||0,kit:v.kit||0,livery:v.livery||0,
    police:v.police||v.patrolRide?'uaz':undefined};
}
