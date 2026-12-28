// Optional WebRTC rendezvous. Only the signed room stream carries consent.
// Short-lived, one description per direction. Never include it in room views.
export async function createDirect(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_direct(
    room text NOT NULL, sender text NOT NULL, target text NOT NULL,
    local_key text NOT NULL, remote_key text NOT NULL, description text NOT NULL,
    expires timestamptz NOT NULL, PRIMARY KEY(room,sender,target))`;
}

const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24}$/.test(v);
export function dataOnly(s){
  return typeof s==='string'&&s.length>=80&&s.length<=16384&&s.startsWith('v=0')&&
    !s.includes('\0')&&s.split(/\r?\n/).filter(l=>l.startsWith('m=')).length===1&&
    /^m=application \d+ (UDP\/)?DTLS\/SCTP (webrtc-datachannel|\d+)\r?$/m.test(s)&&
    /^a=fingerprint:sha-256 /m.test(s)&&/^a=ice-ufrag:/m.test(s);
}

// The optional walkie-talkie has its own consent keys and SDP namespace.
// Never let an audio offer through the motion-only link.
export function voiceOnly(s){
  return typeof s==='string'&&s.length>=80&&s.length<=16384&&s.startsWith('v=0')&&!s.includes('\0')&&
    s.split(/\r?\n/).filter(l=>l.startsWith('m=')).length===1&&/^m=audio \d+ UDP\/TLS\/RTP\/SAVPF [\d ]+\r?$/m.test(s)&&
    /^a=fingerprint:sha-256 /m.test(s)&&/^a=ice-ufrag:/m.test(s);
}
export async function rendezvous(sql,id,q,check){
  const {room,seat,peer,key,other,sdp}=q;
  check([room,seat,peer,key,other].every(token)&&seat!==peer);
  const voice=q.op==='tripVoice',scope=voice?'voice:'+room:room;
  if(sdp!=null)check(voice?voiceOnly(sdp):dataOnly(sdp));
  const [r]=await sql`WITH allowed AS (
    SELECT t.room FROM kb_trips t, jsonb_each(t.players) p
    WHERE t.room=${room} AND t.expires>now()
      AND t.players->${id}::text->>'pid'=${seat}
      AND p.value->>'pid'=${peer}
      AND (CASE WHEN ${voice}::boolean THEN
        t.players->${id}::text->>'radioKey'=${key} AND p.value->>'radioKey'=${other}
        ELSE t.players->${id}::text->'links'->>${peer}::text=${key} AND p.value->'links'->>${seat}::text=${other} END)
      AND LEAST((p.value->>'at')::bigint,(t.players->${id}::text->>'at')::bigint)>${Date.now()-10000}
  ), publish AS (
    INSERT INTO kb_direct(room,sender,target,local_key,remote_key,description,expires)
    SELECT ${scope},${seat},${peer},${key},${other},${sdp||''},now()+interval '20 seconds'
      FROM allowed WHERE ${!!sdp}::boolean
    ON CONFLICT(room,sender,target) DO UPDATE SET local_key=excluded.local_key,
      remote_key=excluded.remote_key,description=excluded.description,expires=excluded.expires
  ), consume AS (
    DELETE FROM kb_direct d USING allowed a WHERE d.room=${scope}
      AND sender=${peer} AND target=${seat} AND local_key=${other} AND remote_key=${key}
      AND d.expires>now() RETURNING description
  ) SELECT (SELECT description FROM consume) AS sdp FROM allowed`;
  return {allowed:!!r,sdp:r?.sdp||''};
}
