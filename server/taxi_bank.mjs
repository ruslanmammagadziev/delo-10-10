// Private bank and self-profile only. Never return the village document or other players.
export function walletSummary(wallet){
  const job=wallet?.work?.record?.taxi;
  return {
    rpBalance:wallet?.balance??null,
    taxiTrips:job?.count||0,
    taxiTotal:job?.total||0,
    taxiAvailable:Math.max(0,Math.min(wallet?.balance||0,(job?.total||0)-(job?.banked||0)))
  };
}

// A receipt is bound to the driver's authenticated profile and original
// save revision. A dropped response can be reconciled without riding again.
export async function taxiStatus(sql,id,q,check){
  const [row]=await sql`SELECT p.rev,
    c.doc->'users'->(${id}::text)->'work'->'record'->'taxi'->'lastDeposit' AS receipt
    FROM kb_players p JOIN kb_commons c ON c.village=1 WHERE uid=${id}`;
  const r=row?.receipt;
  check(r&&r.ref===q.opId&&r.rev===q.rev&&row.rev===q.rev+1,409,'unpaid');
  return {rev:row.rev,delta:r.amount};
}

// A new fare has already been added to the simulated RP wallet. Redirect it
// before committing. For older fares only the untransferred, funded part of
// the server's taxi earnings may be moved, never the starter balance alone.
export async function depositTaxi(sql,id,q,check,nonce,doc,worldRev,amount,legacy=false){
  const wallet=doc.users[id],job=wallet.work.record.taxi;
  check(Number.isSafeInteger(q.rev)&&q.rev>=0&&typeof q.opId==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(q.opId));
  check(Number.isSafeInteger(amount)&&amount>0&&amount<=walletSummary(wallet).taxiAvailable,409,'unpaid');
  wallet.balance-=amount;
  job.banked=(job.banked||0)+amount;
  job.lastDeposit={ref:q.opId,amount,rev:q.rev};
  if(wallet.work.cab?.paid&&(!legacy||job.banked===job.total))wallet.work.cab.deposited=true;
  // Both revisions must match. A lost race for the shared row writes
  // nothing, so the caller may re-read and revalidate the trip.
  const [row]=await sql`WITH account AS (
    SELECT uid FROM kb_players WHERE uid=${id} AND rev=${q.rev}
      AND jsonb_typeof(state->'silver')='number' FOR UPDATE
  ), booked AS (
    UPDATE kb_commons SET doc=${JSON.stringify(doc)}::jsonb,rev=rev+1
    WHERE village=1 AND rev=${worldRev} AND EXISTS(SELECT 1 FROM account)
      AND (${legacy}::boolean OR EXISTS(SELECT 1 FROM kb_live WHERE uid=${id} AND seat=${q.seat??null} AND slot IS NOT NULL))
    RETURNING village
  ), paid AS (
    UPDATE kb_players SET state=jsonb_set(state,'{silver}',to_jsonb((state->>'silver')::numeric+${amount}::numeric)),
      rev=rev+1,changed=now() FROM booked WHERE uid=${id} RETURNING uid,rev
  ), receipt AS (
    INSERT INTO kb_silver(ref,uid,target,amount,sender,recipient,claimed)
    SELECT ${nonce()},'kubachi-taxi',uid,${amount},${legacy?'Такси · из кошелька RP':'Такси · поездка'},'',true FROM paid
  ) SELECT (SELECT rev FROM paid) rev,EXISTS(SELECT 1 FROM account) AS ready`;
  check(row.ready,409,'conflict');
  return row.rev==null?null:{rev:row.rev,delta:amount};
}

export async function collectTaxi(sql,id,q,check,nonce){
  for(let n=0;n<6;n++){
    const [row]=await sql`SELECT rev,doc FROM kb_commons WHERE village=1`;
    const wallet=row.doc.users?.[id],amount=walletSummary(wallet).taxiAvailable;
    check(amount>0&&amount===q.amount,409,'unpaid');
    const result=await depositTaxi(sql,id,q,check,nonce,row.doc,row.rev,amount,true);
    if(result)return result;
  }
  check(false,409,'retry');
}
