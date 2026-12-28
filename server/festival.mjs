import {FestivalRules as rules} from './festival_rules.mjs';
const {x,z,radius,maxSpeed,maxLift}=rules.meet;
export async function festivalSchema(sql){
  // One row per person and village. A new programme replaces the old round
  // lazily. Neither votes nor activities can be multiplied by re-entering.
  await sql`CREATE TABLE IF NOT EXISTS kb_festival (
    village int NOT NULL,uid text NOT NULL,cycle bigint NOT NULL,contributed bigint,
    auto int,listed bigint,choice text,PRIMARY KEY(village,uid))`;
  await sql`CREATE INDEX IF NOT EXISTS kb_festival_round ON kb_festival(village,cycle)`;
  // The vote identifies a particular listing, not the owner's next car.
  await sql`ALTER TABLE kb_festival ADD COLUMN IF NOT EXISTS ballot bigint`;
}
export async function festival(sql,id,seat,now,q,check){
  const cycle=rules.round(now),event=rules.current(now),op=q?.op;
  check(['view','help','park','vote','withdraw'].includes(op));
  if(op!=='view'){
    const [me]=await sql`SELECT slot/12 AS village,pose,seq FROM kb_live WHERE uid=${id} AND seat=${seat}
      AND slot IS NOT NULL AND seen>${now-12000}`;
    check(me,409,'closed');
    const {village,pose}=me;
    const err=q.cycle!==cycle?'round':op==='help'&&!rules.here(pose,event)?'far':
      op==='park'&&!rules.atMeet(pose)?'park':op==='vote'&&(typeof q.peer!=='string'||q.peer===seat)?'vote':'';
    if(err)return {error:err,cycle};
    // An action can only use the authenticated visitor's most recent public
    // pose. Never accept a client car, village, score or wall-clock time.
    const [ok]=await sql`WITH racing AS (
      SELECT p->>'pid' AS seat FROM kb_live_race r,jsonb_array_elements(r.race->'members') p
        WHERE pool=${village} AND race->>'phase' IN ('grid','live') AND (race->>'until')::bigint>${now}
    ), candidate AS (
      SELECT t.uid,f.listed FROM kb_live t JOIN kb_festival f ON f.village=${village} AND f.uid=t.uid
        AND f.cycle=${cycle} AND f.auto=(t.pose->>'car')::int
      JOIN kb_social s ON s.uid=t.uid AND s.policy IN ('open','ask')
      WHERE t.seat=${op==='vote'?q.peer:''} AND t.uid<>${id} AND t.slot/12=${village} AND t.seen>${now-12000}
        AND abs((t.pose->>'speed')::float)<${maxSpeed} AND COALESCE((t.pose->>'lift')::float,0)<=${maxLift}
        AND ((t.pose->>'x')::float-${x})^2+((t.pose->>'z')::float-${z})^2<${radius**2}
        AND NOT EXISTS(SELECT 1 FROM racing WHERE seat=t.seat)
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE
          (actor=${id} AND subject=t.uid) OR (actor=t.uid AND subject=${id}))
    ) INSERT INTO kb_festival AS f(village,uid,cycle,contributed,auto,listed,choice,ballot)
    SELECT ${village},${id},${cycle},${op==='help'?now:null}::bigint,${op==='park'?pose.car:null}::int,
      ${op==='park'?now:null}::bigint,(SELECT uid FROM candidate),(SELECT listed FROM candidate)
    WHERE (${op!=='vote'}::boolean OR EXISTS(SELECT 1 FROM candidate))
      AND (${op==='withdraw'}::boolean OR NOT EXISTS(SELECT 1 FROM racing WHERE seat=${seat}))
      AND EXISTS(SELECT 1 FROM kb_live t JOIN kb_social s ON s.uid=t.uid AND s.policy IN ('open','ask')
        WHERE t.uid=${id} AND t.seat=${seat} AND t.slot/12=${village} AND t.seq=${me.seq})
    ON CONFLICT(village,uid) DO UPDATE SET cycle=excluded.cycle,
      contributed=coalesce(CASE WHEN f.cycle=excluded.cycle THEN f.contributed END,excluded.contributed),
      auto=CASE WHEN ${op==='withdraw'}::boolean THEN NULL WHEN f.cycle=excluded.cycle THEN coalesce(excluded.auto,f.auto) ELSE excluded.auto END,
      listed=CASE WHEN f.cycle<>excluded.cycle THEN excluded.listed
        WHEN excluded.auto IS NULL OR f.auto=excluded.auto THEN f.listed ELSE greatest(f.listed+1,excluded.listed) END,
      choice=CASE WHEN f.cycle=excluded.cycle THEN coalesce(excluded.choice,f.choice) ELSE excluded.choice END,
      ballot=CASE WHEN f.cycle=excluded.cycle THEN coalesce(excluded.ballot,f.ballot) ELSE excluded.ballot END
    WHERE f.cycle<=excluded.cycle AND (f.cycle<>excluded.cycle OR f.choice IS NULL OR excluded.choice IS NULL OR f.choice=excluded.choice
      OR NOT EXISTS(SELECT 1 FROM kb_festival t WHERE t.village=f.village AND t.cycle=f.cycle AND t.uid=f.choice
        AND t.listed=f.ballot AND t.auto IS NOT NULL))
      AND (f.cycle<>excluded.cycle OR f.auto IS NULL OR excluded.auto IS NULL OR f.auto=excluded.auto
        OR NOT EXISTS(SELECT 1 FROM kb_festival v WHERE v.village=f.village AND v.cycle=f.cycle AND v.choice=f.uid AND v.ballot=f.listed))
    RETURNING 1 AS accepted`;
    if(!ok)return {error:op==='vote'?'vote':'locked',cycle};
  }
  const [r]=await sql`WITH me AS (SELECT slot/12 AS village FROM kb_live t JOIN kb_social s ON s.uid=t.uid
      WHERE t.uid=${id} AND t.seat=${seat} AND slot IS NOT NULL AND t.seen>${now-12000} AND s.policy IN ('open','ask')),
    board AS (SELECT f.* FROM kb_festival f JOIN me ON me.village=f.village WHERE f.cycle=${cycle}),
    racing AS (SELECT p->>'pid' AS seat FROM kb_live_race r JOIN me ON r.pool=me.village,
      jsonb_array_elements(r.race->'members') p WHERE race->>'phase' IN ('grid','live') AND (race->>'until')::bigint>${now}),
    visible AS (SELECT t.seat,t.pose,b.* FROM board b JOIN kb_live t ON t.uid=b.uid AND t.slot/12=b.village
      JOIN kb_social s ON s.uid=t.uid AND s.policy IN ('open','ask')
      WHERE t.seen>${now-12000} AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE
        (actor=${id} AND subject=t.uid) OR (actor=t.uid AND subject=${id})))
    SELECT (SELECT count(*)::int FROM board WHERE contributed IS NOT NULL) AS score,
      EXISTS(SELECT 1 FROM board WHERE uid=${id} AND contributed IS NOT NULL) AS helped,
      EXISTS(SELECT 1 FROM board v JOIN board t ON t.uid=v.choice AND t.listed=v.ballot
        WHERE v.uid=${id} AND t.auto IS NOT NULL) AS voted,
      (SELECT auto FROM board WHERE uid=${id}) AS model,
      (SELECT jsonb_agg(seat) FROM visible WHERE contributed IS NOT NULL) AS helpers,
      (SELECT jsonb_agg(jsonb_build_object('pid',s.seat,'car',s.auto,'votes',s.votes,'mine',s.mine)
        ORDER BY s.votes DESC,s.listed,s.seat) FROM (
        SELECT b.*,(SELECT count(*) FROM board v WHERE v.choice=b.uid AND v.ballot=b.listed) AS votes,
          EXISTS(SELECT 1 FROM board v WHERE v.uid=${id} AND v.choice=b.uid AND v.ballot=b.listed) AS mine
        FROM visible b WHERE auto=(pose->>'car')::int AND abs((pose->>'speed')::float)<${maxSpeed}
          AND COALESCE((pose->>'lift')::float,0)<=${maxLift} AND NOT EXISTS(SELECT 1 FROM racing WHERE seat=b.seat)
          AND ((pose->>'x')::float-${x})^2+((pose->>'z')::float-${z})^2<${radius**2}) s) AS cars
    FROM me`;
  if(!r)return {cycle,error:'closed'};
  return {...r,cycle,helpers:r.helpers||[],cars:r.cars||[]};
}
