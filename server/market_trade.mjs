// Each wallet is written only while its owner is on the transfer screen and
// holds the expected save revision. The other player's save never goes stale.
// Offer -> interest -> seller deposits the car -> buyer pays -> seller collects.
const token=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(s);
const rounded=n=>Math.round(n/5)*5;
const price=[0,2400,3800,3600,8400,12600,13900,2900,5200,6700];
const repair=x=>rounded(95+2*x.wear+price[x.model]*.026);
const valid=x=>token(x?.serial)&&Number.isInteger(x.model)&&x.model>=1&&x.model<=9&&Number.isInteger(x.miles)&&x.miles>=12000000&&x.miles<=300000000;
const stats=x=>({model:x.model,site:x.site,paint:x.paint,wear:x.wear,miles:x.miles,
  scar:x.scar,fixed:!!x.fixed,tested:!!x.tested});
const clean=r=>({ref:r.ref,mine:r.mine,other:r.mine?r.buyer_name:r.seller_name,stage:r.stage,
  amount:r.amount,car:stats(r.car),until:Number(r.until_ms)});
export async function marketSchema(sql){
  // One cold-start round trip. Two workers starting for the first time must not
  // race over the partial unique index that protects the seller's reserve.
  await sql`DO $market$
  BEGIN
    IF to_regclass('kb_market_ops') IS NULL THEN
      PERFORM pg_advisory_xact_lock(681244,2);
      IF to_regclass('kb_market_ops') IS NULL THEN
        CREATE TABLE IF NOT EXISTS kb_market_trades (
          ref text PRIMARY KEY, seller text NOT NULL,buyer text NOT NULL,
          seller_name text NOT NULL, buyer_name text NOT NULL,
          room text NOT NULL,sid text NOT NULL,bid text NOT NULL,car jsonb NOT NULL,
          amount integer NOT NULL CHECK(amount BETWEEN 100 AND 20000),stage text NOT NULL,
          until_ms bigint NOT NULL, touched timestamptz NOT NULL DEFAULT now());
        CREATE UNIQUE INDEX IF NOT EXISTS kb_market_listing ON kb_market_trades(seller)
          WHERE stage IN ('offer','wanted','held','return','sold');
        CREATE INDEX IF NOT EXISTS kb_market_invites ON kb_market_trades(buyer,touched DESC);
        CREATE TABLE kb_market_ops (
          uid text NOT NULL, ref text NOT NULL, verb text NOT NULL, receipt jsonb NOT NULL,
          PRIMARY KEY(uid,ref,verb));
      END IF;
    END IF;
  END $market$`;
}

// Recreate the NPC stock, including the seller's reserve, rather than signing
// a model, price, damage report or engine condition posted by the phone.
function issue(m,day,key,nonce,check){
  check(Number.isSafeInteger(day)&&day>0&&Number.isInteger(m.seed)&&m.seed>=0&&m.seed<1e8);
  const x=[...(Array.isArray(m.offers)?m.offers:[]),m.rare].find(x=>x?.id===key);
  check(x&&!x.sold&&Number.isInteger(x.site)&&[0,1,2,4].includes(x.site),409,'declined');
  const d=Number(String(key).split('_')[0]);
  check(Number.isSafeInteger(d)&&d>0&&d<=day&&key===d+'_'+x.site&&(x.site===4?m.hunt===2:d===day),409,'declined');
  let seed=(m.seed+d*503)>>>0;
  const roll=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
  for(const [j,set] of [[1,2],[3,7,8],[4,5,6],[9]].entries()){
    const site=j===3?4:j,model=set[(d+Math.floor(m.seed/3))%set.length];
    const km=site===4?218000+roll(50000):42000+roll(128000);
    const wear=site===4?76:Math.min(83,Math.floor(km/3600)+13+roll(26));
    const issue=site===4?3:roll(4),scar=roll(2)===1,paint=roll(5);
    const hidden=site!==4&&roll(3)===1?Math.min(km-12000,15000+roll(31000)):0,firm=roll(3);
    if(site!==x.site)continue;
    const ask=rounded(price[model]*(.74-.0036*wear-.034*Number(scar)));
    const seen=Number(x.seen)&7,tested=!!x.tested;
    const limit=3+2*firm+(seen&1&&scar?4:0)+(seen&2?4:0)+(seen&4&&hidden?6:0)+(tested?4:0);
    const cost=x.price||ask;
    check(x.model===model&&x.ask===ask&&x.wear===wear&&x.paint===paint&&
      Number.isInteger(cost)&&cost>=rounded(ask*(1-limit/100))&&cost<=ask,409,'declined');
    x.sold=true;
    return {id:key,serial:nonce(),model,site,miles:km*1000+(tested?120:0),wear,issue,scar,paint,ask,hidden,
      firm,seen,tested,price:cost,cost,sold:true};
  }
}
async function livePair(sql,id,room,peer,check){
  check(token(room)&&token(peer));
  const [pair]=await sql`SELECT owner,players FROM kb_trips
    WHERE room=${room} AND expires>now() AND players ? ${id}`;
  const other=Object.entries(pair?.players||{}).find(([uid,p])=>uid!==id&&p.pid===peer);
  const me=pair?.players?.[id];
  const fresh=u=>u&&Math.max(u.at||0,u.pulse?.at||0,u.ping?.at||0)>Date.now()-18000;
  check(other&&fresh(me)&&fresh(other[1]),409,'closed');
  return {sid:me.pid,buyer:other[0],nick:other[1].name||'Сосед'};
}
async function post(sql,user,q,check,nonce){
  const {id,name}=user,{room,peer,serial}=q;
  const pair=await livePair(sql,id,room,peer,check);
  const [p]=await sql`SELECT state#>'{highland,usedMarket,project}' car FROM kb_players WHERE uid=${id}`;
  const x=p?.car;
  check(valid(x)&&x.serial===serial,409,'declined');
  const amount=rounded(x.ask*[.88,1,1.12][q.level]);
  check(Number.isInteger(q.level)&&q.level>=0&&q.level<=2&&amount===q.amount);
  const now=Date.now();
  // Only an unreserved offer may be replaced. The unique seller key and
  // revision check on deposit exclude duplicate escrows on competing phones.
  const [r]=await sql`INSERT INTO kb_market_trades(ref,seller,buyer,seller_name,buyer_name,room,sid,bid,car,amount,stage,until_ms)
      VALUES(${nonce()},${id},${pair.buyer},${name},${pair.nick},${room},${pair.sid},${peer},${JSON.stringify(x)}::jsonb,${amount},'offer',${now+300000})
    ON CONFLICT(seller) WHERE stage IN ('offer','wanted','held','return','sold')
      DO UPDATE SET ref=excluded.ref,buyer=excluded.buyer,buyer_name=excluded.buyer_name,seller_name=excluded.seller_name,
        room=excluded.room,sid=excluded.sid,bid=excluded.bid,car=excluded.car,amount=excluded.amount,
        stage='offer',until_ms=excluded.until_ms,touched=now()
      WHERE kb_market_trades.stage IN ('offer','wanted') AND kb_market_trades.until_ms<=${now}
    RETURNING *,true AS mine`;
  check(r,409,'declined');
  return {offer:clean(r)};
}
async function readTrade(sql,id,q,check){
  check(token(q.ref));
  const [r]=await sql`SELECT *,seller=${id} AS mine FROM kb_market_trades
    WHERE ref=${q.ref} AND (seller=${id} OR buyer=${id})`;
  check(r,409,'closed');
  return r;
}
async function both(sql,id,r,check){
  const {sid,buyer}=await livePair(sql,id,r.room,r.mine?r.bid:r.sid,check);
  check(sid===(r.mine?r.sid:r.bid)&&buyer===(r.mine?r.buyer:r.seller),409,'closed');
}

export async function marketTrade(sql,user,q,check,nonce){
  const {id}=user,{action,ref,rev}=q,now=Date.now();
  if(action==='offers'){
    const rows=await sql`SELECT *,seller=${id} AS mine FROM kb_market_trades
      WHERE (seller=${id} AND (stage IN ('held','return','sold') OR
        (stage IN ('offer','wanted') AND until_ms>${now}))) OR
        (buyer=${id} AND room=${q.room||''} AND stage IN ('offer','wanted','held') AND until_ms>${now})
      ORDER BY touched DESC LIMIT 10`;
    return {offers:rows.map(clean)};
  }
  if(action==='post')return post(sql,user,q,check,nonce);
  if(action==='respond'||action==='cancel'){
    const r=await readTrade(sql,id,q,check);
    if(action==='respond'){
      check(!r.mine&&r.stage==='offer'&&r.until_ms>now,409,'declined');
      await both(sql,id,r,check);
    }else check(['offer','wanted','held'].includes(r.stage),409,'closed');
    const stage=action==='respond'?'wanted':r.stage==='held'?'return':'closed';
    const [changed]=await sql`UPDATE kb_market_trades SET stage=${stage},touched=now()
      WHERE ref=${ref} AND stage=${r.stage} RETURNING ref`;
    check(changed,409,'declined');
    return {stage};
  }
  check(['acquire','service','deposit','pay','settle'].includes(action)&&token(ref)&&Number.isSafeInteger(rev)&&rev>=0);
  const [player]=await sql`SELECT rev,state,(SELECT receipt FROM kb_market_ops
      WHERE uid=${id} AND ref=${ref} AND verb=${action}) receipt
    FROM kb_players WHERE uid=${id}`;
  if(player?.receipt){
    check(rev+1===player.rev&&player.receipt.rev===player.rev,409,'declined');
    return player.receipt;
  }
  const state=player?.state,m=state?.highland?.usedMarket;
  check(m&&player.rev===rev,409,'declined');
  let delta=0,r,next;
  if(action==='acquire'){
    check(!m.project&&!m.held&&typeof q.lot==='string',409,'declined');
    m.project=issue(m,state.highland.day,q.lot,nonce,check);
    delta=-m.project.cost;
    check(-delta===q.amount&&m.project.model===q.model,409,'declined');
  }else if(action==='service'){
    const x=m.project;
    check(valid(x)&&x.serial===q.serial&&!x.fixed&&q.part===x.firm%2,409,'declined');
    delta=-repair(x);x.cost-=delta;x.fixed=true;
  }else{
    r=await readTrade(sql,id,q,check);
    check(valid(r.car),409,'declined');
    if(action==='settle'){
      check(r.mine&&!m.project&&m.held===ref&&['held','return','sold'].includes(r.stage),409,'declined');
      if(r.stage==='sold'){delta=r.amount;next='settled'}
      else{m.project=r.car;next='returned'}
      delete m.held;
    }else{
      check(!m.held&&r.until_ms>now&&r.amount===q.amount,409,'declined');
      await both(sql,id,r,check);
      if(action==='deposit'){
        const x=m.project;
        check(r.mine&&r.stage==='wanted'&&valid(x)&&x.serial===r.car.serial&&
          x.fixed===r.car.fixed&&x.miles===r.car.miles&&x.tested===r.car.tested,409,'declined');
        m.held=ref;delete m.project;next='held';
      }else{
        check(!r.mine&&!m.project&&r.stage==='held',409,'declined');
        delta=-r.amount;next='sold';
        // Never reuse a lot id from a different player's private inventory.
        const serial=nonce();
        m.project={...r.car,id:'resale_'+serial,serial,cost:r.amount,price:r.amount};
      }
    }
  }
  check(Number.isFinite(state.silver)&&state.silver+delta>=0,409,'declined');
  state.silver+=delta;
  m.stamp=nonce();
  const receipt={rev:rev+1,delta,project:m.project||null,held:m.held||null,stamp:m.stamp};
  const text=JSON.stringify(state);
  check(Buffer.byteLength(text)<119000,413,'large');
  // One transaction: lock the offer, CAS just this account, move the escrow
  // if and only if the save succeeded, and keep a receipt for a lost response.
  const [result]=await sql`WITH gate AS (
      SELECT ref FROM kb_market_trades WHERE ref=${ref} AND stage=${r?.stage||''}
        AND (${action==='settle'}::boolean OR until_ms>${Date.now()}) FOR UPDATE
    ), saved AS (
      UPDATE kb_players SET state=${text}::jsonb,rev=rev+1,changed=now()
        WHERE uid=${id} AND rev=${rev} AND (${!r}::boolean OR EXISTS(SELECT 1 FROM gate)) RETURNING uid
    ), moved AS (
      UPDATE kb_market_trades SET stage=${next||''},touched=now(),
        until_ms=CASE WHEN ${next==='held'}::boolean THEN ${now+300000}::bigint ELSE until_ms END
        WHERE ref IN (SELECT ref FROM gate) AND EXISTS(SELECT 1 FROM saved)
    )
    INSERT INTO kb_market_ops(uid,ref,verb,receipt)
      SELECT uid,${ref},${action},${JSON.stringify(receipt)}::jsonb FROM saved RETURNING receipt`;
  if(result)return result.receipt;
  // Simultaneous copies of the exact request may both predate the first commit.
  const [copy]=await sql`SELECT receipt FROM kb_market_ops o JOIN kb_players p USING(uid)
    WHERE uid=${id} AND ref=${ref} AND verb=${action} AND p.rev=${rev+1}
    AND (receipt->>'rev')::int=p.rev`;
  check(copy,409,'declined');
  return copy.receipt;
}
