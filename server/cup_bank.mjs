// A paid seat is also a receipt for exactly one race. Settling creates a
// standard, collect-once silver letter, never an unsolicited save revision.
export async function raceBankSchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_race_holds(
    contest text NOT NULL, uid text NOT NULL, seat text NOT NULL, room text NOT NULL,
    slip text UNIQUE NOT NULL, amount integer NOT NULL CHECK(amount IN (25,100,250)),
    PRIMARY KEY(contest,uid), UNIQUE(contest,seat))`;
}

export async function racePay(sql,id,q,check,nonce){
  const {room,cup,rev,stake,car,route}=q;
  check([room,cup].every(v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24}$/.test(v)));
  check([25,100,250].includes(stake)&&Number.isInteger(car)&&car>=0&&car<12&&[0,1,2,3].includes(route)&&Number.isSafeInteger(rev)&&rev>=0);
  const [paid]=await sql`WITH seat AS (
    SELECT owner,players->owner->'duel' d,players->${id}::text->>'pid' pid
    FROM kb_trips WHERE room=${room} AND expires>now() AND players ? ${id} FOR UPDATE
  ), eligible AS (
    SELECT * FROM seat WHERE d->>'id'=${cup} AND d->>'mode' IN ('Grand','Match','Custom') AND jsonb_array_length(d->'members') BETWEEN 2 AND 4
    AND d->>'phase'='invite' AND coalesce(jsonb_array_length(d->'bots'),0)=0 AND d->'members' ? pid AND NOT (d->'paid' ? pid)
    AND d->>'stake'=${String(stake)} AND coalesce(d->'cars'->>pid,d->>'model')=${String(car)} AND d->>'route'=${String(route)}
    AND (d->>'at')::bigint>${Date.now()-300000}
    AND NOT EXISTS (SELECT 1 FROM kb_race_holds WHERE contest=${cup} AND uid=${id})
  ), debit AS (
    UPDATE kb_players SET state=jsonb_set(state,'{silver}',to_jsonb((state->>'silver')::numeric-${stake}::numeric)),
    rev=rev+1,changed=now() FROM eligible WHERE uid=${id} AND rev=${rev} AND (state->>'silver')::numeric>=${stake}
    RETURNING eligible.pid,eligible.d
  ), held AS (
    INSERT INTO kb_race_holds(contest,uid,seat,room,slip,amount)
    SELECT ${cup},${id},pid,${room},${nonce()},${stake} FROM debit RETURNING amount
  )
  UPDATE kb_trips SET expires=greatest(expires,now()+interval '100 minutes'),players=jsonb_set(players,ARRAY[owner,'duel'],
    d||jsonb_build_object('paid',(d->'paid')||jsonb_build_object(pid,true),'rev',(d->>'rev')::int+1))
  FROM debit,held WHERE room=${room} RETURNING -held.amount AS delta`;
  check(paid,409,'declined');
  return {rev:rev+1,delta:paid.delta};
}

// Closing a Telegram group, replacing it, and expiry must all release funds,
// even if no member of that room ever polls the contest again.
export async function raceRefunds(sql,id){
  // Race a late start under the same trip row/revision as contest(). Merely
  // refunding an old invitation leaves a paid grid able to start after refund.
  const now=Date.now();
  await sql`UPDATE kb_trips t SET players=jsonb_set(t.players,ARRAY[t.owner,'duel'],
    t.players->t.owner->'duel'||jsonb_build_object('phase','done','reason','cancel',
      'winner',null,'end',${now}::bigint,'rev',(t.players->t.owner->'duel'->>'rev')::int+1))
    WHERE t.players->t.owner->'duel'->>'phase'='invite'
    AND (t.players->t.owner->'duel'->>'at')::bigint<=${now-300000}
    AND EXISTS (SELECT 1 FROM kb_race_holds h WHERE h.room=t.room AND h.uid=${id}
      AND h.contest=t.players->t.owner->'duel'->>'id')`;
  await sql`WITH leftovers AS (
    DELETE FROM kb_race_holds h WHERE h.uid=${id} AND NOT EXISTS (
      SELECT 1 FROM kb_trips t WHERE t.room=h.room AND t.expires>now()
      AND t.players->t.owner->'duel'->>'id'=h.contest
      AND t.players->t.owner->'duel'->>'phase'<>'done'

    ) RETURNING *
  ) INSERT INTO kb_silver(ref,uid,target,amount,sender,recipient)
    SELECT slip,'kubachi-race',uid,amount,'Гонки · возврат взноса','' FROM leftovers`;
}
