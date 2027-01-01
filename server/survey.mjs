import {createHmac} from 'node:crypto';
import {GameError,identity} from './kubachi.mjs';
import {isVillageOwner} from './residents.mjs';

export async function surveySchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_survey(
    id serial PRIMARY KEY, created timestamptz NOT NULL DEFAULT now(),
    ticket uuid UNIQUE NOT NULL, sender text NOT NULL, kind text NOT NULL,
    body jsonb NOT NULL, photos jsonb NOT NULL, bytes int NOT NULL,
    status text NOT NULL DEFAULT 'new')`;
  await sql`CREATE INDEX IF NOT EXISTS kb_survey_sender ON kb_survey(sender,created)`;
}
function check(ok,error='invalid',code=400){
  if(!ok)throw new GameError(code,error);
}
function clean(v,max,min=0){
  if(v==null)v='';
  check(typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!v.includes('\0'));
  return v.trim();
}
function jpeg(s){
  check(typeof s==='string'&&s.length<=740000&&s.length>100&&s.length%4===0&&
    s.startsWith('/9j/')&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),'photo');
  const buf=Buffer.from(s,'base64');
  check(buf.readUInt16BE(buf.length-2)===0xffd9,'photo');
  return s;
}
export function normalize(q){
  const place=q.kind==='place';
  check(place||q.kind==='review');
  check(typeof q.ticket==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(q.ticket));
  const body={contact:clean(q.contact,100),note:clean(q.note,1800)};
  if(place){
    check(q.consent===true,'consent');
    check(Number.isFinite(q.lat)&&Number.isFinite(q.lon)&&Math.abs(q.lat-42.0868)<.2&&Math.abs(q.lon-47.6019)<.25,'point');
    const album=clean(q.album,1100);
    if(album){
      let url;
      try{url=new URL(album)}catch{}
      check(url?.protocol==='https:'&&!url.username&&!url.password,'album');
    }
    Object.assign(body,{name:clean(q.name,130,2),lat:q.lat,lon:q.lon,album,consent:true});
  }else{
    check([0,1,2,3,4,5].includes(q.score),'score');
    check(['','android','ios','computer','other'].includes(q.device||''));
    Object.assign(body,{score:q.score,device:q.device||'',favorite:clean(q.favorite,1000)});
  }
  check(Array.isArray(q.photos)&&q.photos.length<=(place?16:1)&&(!place||q.photos.length||body.album),'photo');
  const photos=JSON.stringify(q.photos.map(jpeg));
  check(photos.length<=3350000,'large',413);
  return {body:JSON.stringify(body),photos,bytes:photos.length};
}
// Only a rotating, keyed rate-limit tag is stored. Do not retain IPs or Telegram identities in answers.
function sender(ip){
  const secret=process.env.TELEGRAM_BOT_TOKEN||process.env.DATABASE_URL;
  check(secret,'unavailable',503);
  return createHmac('sha256',secret).update('survey/v1/'+new Date().toISOString().slice(0,10)+'/'+ip).digest('hex');
}
async function submit(sql,q,ip){
  const {body,photos,bytes}=normalize(q);
  const tag=sender(ip);
  const [limit]=await sql`SELECT
    (SELECT id FROM kb_survey WHERE ticket=${q.ticket}) AS existing,
    (SELECT count(*) FROM kb_survey WHERE sender=${tag} AND created>now()-interval '10 minutes') AS recent,
    coalesce(sum(bytes),0) AS used FROM kb_survey`;
  if(limit.existing)return {id:limit.existing};
  check(Number(limit.recent)<15,'rate',429);
  // Reserve space for the game. If full, album links and text responses still work.
  check(bytes<=2||Number(limit.used)+bytes<=200*1024*1024,'storage',507);
  const [row]=await sql`INSERT INTO kb_survey(ticket,sender,kind,body,photos,bytes)
    VALUES(${q.ticket},${tag},${q.kind},${body}::jsonb,${photos}::jsonb,${bytes})
    ON CONFLICT(ticket) DO UPDATE SET ticket=excluded.ticket RETURNING id`;
  return {id:row.id};
}
export async function survey(sql,q,ip,authenticate=identity){
  check(q&&typeof q==='object');
  if(q.op==='send')return submit(sql,q,ip);
  if(q.op==='ready'){
    await sql`SELECT id FROM kb_survey LIMIT 0`;
    return {ready:true};
  }
  const user=authenticate(q.init);
  const [a]=await sql`SELECT tag FROM kb_activity WHERE uid=${user.id}`;
  check(isVillageOwner(a?.tag),'forbidden',403);
  if(q.op==='list'){
    check(['review','place'].includes(q.kind)&&['all','new','seen','done'].includes(q.status));
    check(Number.isSafeInteger(q.after)&&q.after>=0);
    const rows=await sql`SELECT id,created,body,status,jsonb_array_length(photos) AS count FROM kb_survey
      WHERE kind=${q.kind} AND (${q.status}='all' OR status=${q.status}) AND id>${q.after}
      ORDER BY id LIMIT 21`;
    const [stats]=await sql`SELECT count(*) AS total,count(*) FILTER(WHERE status='new') AS fresh,
      (SELECT sum(bytes) FROM kb_survey) AS used FROM kb_survey WHERE kind=${q.kind}`;
    return {rows:rows.slice(0,20),more:rows.length>20,stats};
  }
  check(Number.isSafeInteger(q.id)&&q.id>0);
  if(q.op==='photos'){
    const [row]=await sql`SELECT photos FROM kb_survey WHERE id=${q.id}`;
    check(row,'missing',404);
    return row;
  }
  if(q.op==='status'){
    check(['new','seen','done'].includes(q.status));
    await sql`UPDATE kb_survey SET status=${q.status} WHERE id=${q.id}`;
  }else if(q.op==='delete'){
    await sql`DELETE FROM kb_survey WHERE id=${q.id}`;
  }else throw new GameError(400,'invalid');
  return {ok:true};
}
