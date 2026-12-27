import {RaceSpec} from './race_spec.mjs';
import {CupRoutes} from './cup_routes.mjs';
import {MayakTrack} from './mayak_track.mjs';
import {validTrim} from './mayak.mjs';

// Night keys are non-transferable race replicas. Never debit a profile
// or trust the garage inside a client-authored save. The two unique keys
// also cover simultaneous finishes in two rooms and replayed receipts.
const started=new WeakMap();
async function create(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_night_prizes(
    contest text PRIMARY KEY, uid text NOT NULL, model smallint NOT NULL,
    prize jsonb NOT NULL, UNIQUE(uid,model),
    CHECK(model BETWEEN 0 AND 11),
    CHECK(prize ? 'contest' AND prize->>'contest'=contest AND prize ? 'car' AND (prize->>'car')::int=model))`;
}
export function nightSchema(sql){
  if(!started.has(sql)){
    const task=create(sql).catch(async e=>{
      // Two cold workers can reach CREATE IF NOT EXISTS together.
      if(e.code==='23505'||e.code==='42P07')return create(sql);
      throw e;
    }).catch(e=>{started.delete(sql);throw e});
    started.set(sql,task);
  }
  return started.get(sql);
}

export async function nightList(sql,id){
  const rows=await sql`SELECT prize FROM kb_night_prizes WHERE uid=${id}
    ORDER BY (prize->>'wonAt')::bigint DESC,contest`;
  return {trophies:rows.map(r=>r.prize)};
}

const courses=RaceSpec.tracks(CupRoutes,MayakTrack);
// Only evaluate the authoritative completed contest. duel.mjs writes this
// receipt from the winning UPDATE ... RETURNING row in the same statement.
// A candidate is not proof of ownership. nightList is the durable result.
export function nightPrize(d){
  if(d.mode!=='Outlaw'||d.phase!=='done'||d.reason!=='finish'||d.stake!==0||
    d.practice||d.series||d.custom||Object.keys(d.paid||{}).length)return;
  const {winner,keys,members,order,bots=[]}=d;
  if(!Array.isArray(keys)||!Array.isArray(members)||members.length<2||keys.length>4||
    new Set(keys).size!==keys.length||!members.every(id=>keys.includes(id))||
    !members.includes(winner)||winner!==d.first||winner!==order?.[0]||bots.includes(winner)||
    (bots.length&&![1,2].includes(d.level)))return;
  const track=Number.isInteger(d.route)&&courses[d.route],time=d.finish?.[winner];
  // Progress is measured along the road, including every gate. The race
  // cars top out at 24.45 m/s, even with nitro. Reject implausible times.
  if(!track||!Number.isSafeInteger(time)||time>track.limit||time*0.025+2<track.length||
    !(d.meters?.[winner]>=track.length)||d.points?.[winner]!==track.gates.length||
    !Number.isSafeInteger(d.end))return;
  // A rival who has not crossed the line can still count. Idle seats do
  // not. The native finish order resolves ties before measured distance.
  const eligible=members.filter(id=>id!==winner&&(bots.includes(id)||d.meters[id]>=track.length/2));
  if(!eligible.length)return;
  const rival=order.find(id=>eligible.includes(id))||
    eligible.sort((a,b)=>d.meters[b]-d.meters[a]||keys.indexOf(a)-keys.indexOf(b))[0];
  const car=d.grid?.[rival]?.[3],trim=d.trim?.[rival];
  if(!Array.isArray(trim))return;
  const [paint,stripe,kit=0]=trim;
  if(!validTrim({car,paint,stripe,kit}))return;
  return {contest:d.id,car,paint,stripe,kit,rival:d.names[rival],bot:bots.includes(rival),time,wonAt:d.end};
}
