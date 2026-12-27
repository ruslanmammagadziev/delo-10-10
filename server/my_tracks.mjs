import {RoadBuilder} from './road_builder.mjs';
import {RaceSpec} from './race_spec.mjs';
import {MayakTrack} from './mayak_track.mjs';

// Personal courses have their own revisions. No profile saves or balance
// changes are needed when one device edits a route from another device.
export async function trackSchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_tracks(
    uid text PRIMARY KEY, library jsonb NOT NULL DEFAULT '{}'::jsonb)`;
}
const keyOk=k=>typeof k==='string'&&/^[a-f0-9]{24}$/.test(k);
const version=v=>Number.isSafeInteger(v)&&v>=0&&v<2147483647;
const makeCourse=RaceSpec.customFactory(RoadBuilder,MayakTrack);
export function pinnedTrack(d){
  return makeCourse(d.custom.anchors);
}
async function find(sql,id,key){
  const [row]=await sql`SELECT library->${key}::text AS track FROM kb_tracks WHERE uid=${id}`;
  return row?.track;
}
export async function forRace(sql,id,ref){
  if(!keyOk(ref?.key)||!version(ref.rev))return;
  const track=await find(sql,id,ref.key);
  if(!track||track.rev!==ref.rev)return;
  const path=makeCourse(track.anchors);
  if(!path)return;
  // Pin the recipe, not a reference to the author's mutable private list.
  return {name:track.name,anchors:track.anchors};
}
export async function personalTracks(sql,id,q,check){
  if(q.op==='trackList'){
    const [row]=await sql`SELECT library FROM kb_tracks WHERE uid=${id}`;
    return {tracks:Object.values(row?.library||{}).sort((a,b)=>b.edited-a.edited)};
  }
  const {key,rev}=q;
  check(keyOk(key)&&version(rev));
  if(q.op==='trackDelete'){
    check(rev>0);
    const [deleted]=await sql`UPDATE kb_tracks SET library=library-${key}::text WHERE uid=${id}
      AND (library->${key}::text->>'rev')::int=${rev} RETURNING uid`;
    if(!deleted)check(!await find(sql,id,key),409,'track_changed');
    return {deleted:true};
  }
  const name=RaceSpec.trackName(q.name);
  check(name&&Array.from(name).length<=32,400,'track_name');
  check(Array.isArray(q.anchors)&&q.anchors.length>=2&&q.anchors.length<=10&&
    q.anchors.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(n=>Number.isFinite(n)&&Math.abs(n)<=2400)),400,'track_invalid');
  const plan=RoadBuilder.build(q.anchors);
  check(!plan.error&&plan.anchors.every(([x,z],i)=>Math.hypot(x-q.anchors[i][0],z-q.anchors[i][1])<3),400,'track_invalid');
  const path=makeCourse(plan.anchors);
  check(path,400,'track_invalid');
  const track={name,anchors:plan.anchors,length:Math.round(path.length),key,rev:rev+1,edited:Date.now()};
  if(!rev)await sql`INSERT INTO kb_tracks(uid) VALUES(${id}) ON CONFLICT(uid) DO NOTHING`;
  const [saved]=await sql`UPDATE kb_tracks SET library=jsonb_set(library,ARRAY[${key}::text],${JSON.stringify(track)}::jsonb)
    WHERE uid=${id} AND coalesce((library->${key}::text->>'rev')::int,0)=${rev}
    AND (${rev}::int>0 OR (SELECT count(*) FROM jsonb_object_keys(library))<${RaceSpec.maxTracks}) RETURNING uid`;
  if(saved)return {track};
  const latest=await find(sql,id,key);
  if(latest?.rev===rev+1&&latest.name===name&&JSON.stringify(latest.anchors)===JSON.stringify(track.anchors))return {track:latest};
  check(false,409,!rev&&!latest?'track_limit':'track_changed');
}
