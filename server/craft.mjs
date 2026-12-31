// Personal stamps stay on the piece across sales. The workshop uses its own
// stock of silver, independent of the client-saved vehicle wallet.
export async function craftSchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_smith(
    uid text PRIMARY KEY, grams int NOT NULL DEFAULT 48 CHECK(grams>=0), jobs int NOT NULL DEFAULT 0,
    stamp text NOT NULL DEFAULT '', made bigint NOT NULL DEFAULT 0)`;
  await sql`CREATE TABLE IF NOT EXISTS kb_pieces(
    code text PRIMARY KEY, owner text NOT NULL, maker text NOT NULL, form int NOT NULL, motif int NOT NULL,
    stamp text NOT NULL, price int NOT NULL DEFAULT 0, created bigint NOT NULL, gifted boolean NOT NULL DEFAULT false)`;
  await sql`CREATE INDEX IF NOT EXISTS kb_piece_owner ON kb_pieces(owner,created)`;
  await sql`CREATE TABLE IF NOT EXISTS kb_feast(
    uid text PRIMARY KEY, cycle bigint NOT NULL, score int NOT NULL DEFAULT 0, gift int NOT NULL DEFAULT 0,
    camera bigint NOT NULL DEFAULT 0, start_at bigint NOT NULL DEFAULT 0)`;
}
const recent=15000;
export async function craft(sql,{id},q,check,nonce,now=Date.now()){
  const {action,form,motif,stamp,code,peer,price}=q;
  const cycle=Math.floor(now/3600000);
  if(['wedding','gift','camera','dance','score'].includes(action)){
    // Only public aliases appear on the board, never an account ID or Telegram name.
    if(action!=='wedding'){
      const [guest]=await sql`SELECT 1 FROM kb_live WHERE uid=${id} AND slot IS NOT NULL AND seen>${now-recent}`;
      check(guest,409,'offline');
      await sql`INSERT INTO kb_feast(uid,cycle) VALUES(${id},${cycle}) ON CONFLICT(uid)
        DO UPDATE SET cycle=excluded.cycle,score=0,gift=0,camera=0,start_at=0 WHERE kb_feast.cycle<excluded.cycle`;
      if(action==='gift'){
        const [paid]=await sql`WITH s AS (SELECT uid FROM kb_smith WHERE uid=${id} AND grams>=4 FOR UPDATE),
          g AS (UPDATE kb_feast SET gift=4 FROM s WHERE kb_feast.uid=s.uid AND gift=0 AND cycle=${cycle} RETURNING s.uid)
          UPDATE kb_smith SET grams=grams-4 FROM g WHERE kb_smith.uid=g.uid RETURNING grams`;
        check(paid,409,'gift');
      }
      if(action==='camera')await sql`UPDATE kb_feast SET camera=${now+6500} WHERE uid=${id} AND camera<${now-20000}`;
      if(action==='dance')await sql`UPDATE kb_feast SET start_at=${now} WHERE uid=${id}`;
      if(action==='score'){
        check(Array.isArray(q.beats)&&q.beats.length<=12&&q.beats.every((t,i)=>Number.isInteger(t)&&t>=0&&t<8250&&(!i||t>q.beats[i-1]+180)));
        const score=Array.from({length:12},(_,i)=>Math.max(0,...q.beats.map(t=>100-Math.round(Math.abs(t-1000-i*625)/2)))).reduce((a,b)=>a+b,0);
        const [ok]=await sql`UPDATE kb_feast SET score=greatest(score,${score}),start_at=0 WHERE uid=${id}
          AND start_at BETWEEN ${now-30000} AND ${now-8050} RETURNING score`;
        check(ok,409,'late');
      }
    }
    const [stats]=await sql`SELECT coalesce(sum(gift),0)::int AS gifts, coalesce(max(camera),0) AS camera,
      coalesce(max(gift) FILTER(WHERE uid=${id}),0) AS given FROM kb_feast WHERE cycle=${cycle}`;
    const top=await sql`SELECT l.seat AS pid,f.score FROM kb_feast f JOIN kb_live l ON l.uid=f.uid
      WHERE cycle=${cycle} AND f.score>0 AND l.slot IS NOT NULL AND l.seen>${now-recent}
      AND NOT EXISTS(SELECT 1 FROM kb_live_blocks b WHERE (b.actor=${id} AND b.subject=f.uid) OR (b.subject=${id} AND b.actor=f.uid))
      ORDER BY score DESC,l.seat LIMIT 8`;
    return {...stats,camera:Number(stats.camera),top,cycle,now};
  }
  await sql`INSERT INTO kb_smith(uid) VALUES(${id}) ON CONFLICT DO NOTHING`;
  if(action==='forge'||action==='order'){
    check([0,1,2].includes(form)&&[0,1,2].includes(motif)&&typeof stamp==='string'&&/^[А-ЯЁA-Z]{1,3}$/u.test(stamp));
    const seq=[0,1,2,3,4,5,6,7].map(i=>((motif===1?3:motif===2?5:1)*i+form)%8);
    check(Array.isArray(q.trace)&&q.trace.length===8&&seq.every((v,i)=>v===q.trace[i]));
    const order=action==='order';
    // The customer supplies the blank. An empty workshop can always take a commission.
    const [created]=await sql`WITH stock AS (UPDATE kb_smith SET stamp=${stamp},made=${now},
      grams=grams+${order?9:-6},jobs=jobs+${order?1:0}
      WHERE uid=${id} AND made<=${now-1200} AND
      (CASE WHEN ${order} THEN (jobs%3=${form} AND (jobs/3+jobs)%3=${motif} AND jobs=${Number.isInteger(q.jobs)?q.jobs:-1})
        ELSE grams>=6 AND (SELECT count(*) FROM kb_pieces WHERE owner=${id})<48 END)
      RETURNING uid), new_piece AS (INSERT INTO kb_pieces(code,owner,maker,form,motif,stamp,created)
        SELECT ${nonce()},uid,uid,${form},${motif},${stamp},${now} FROM stock WHERE NOT ${order})
      SELECT uid FROM stock`;
    check(created,409,'stock');
  }else if(action==='fair'){
    check(now%3600000<900000,409,'closed');
    const [ok]=await sql`WITH stock AS (UPDATE kb_smith SET grams=grams-15,made=${now} WHERE uid=${id}
      AND grams>=15 AND made<=${now-1500} AND (SELECT count(*) FROM kb_pieces WHERE owner=${id})<48 RETURNING uid)
      INSERT INTO kb_pieces(code,owner,maker,form,motif,stamp,created)
        SELECT ${nonce()},uid,'fair',3,${cycle%3},'КУБ',${now} FROM stock RETURNING code`;
    check(ok,409,'stock');
  }else if(action!=='view'){
    check(typeof code==='string'&&code.length<=64);
    let ok;
    if(action==='list'){
      check([0,12,24,36].includes(price));
      [ok]=await sql`UPDATE kb_pieces SET price=${price} WHERE owner=${id} AND code=${code} RETURNING code`;
    }else if(action==='give'){
      check(typeof peer==='string'&&peer.length<=64);
      [ok]=await sql`UPDATE kb_pieces p SET owner=l.uid, gifted=true FROM kb_live l
        WHERE l.seat=${peer} AND l.uid<>${id} AND l.seen>${now-recent} AND l.slot IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks b WHERE (b.actor=${id} AND b.subject=l.uid) OR (b.subject=${id} AND b.actor=l.uid))
        AND p.owner=${id} AND p.code=${code} AND p.price=0 RETURNING p.code`;
    }else if(action==='buy'){
      check([12,24,36].includes(price));
      // Lock the offer, then both accounts in canonical order. A retry or a second
      // buyer cannot transfer the same item or charge a changed price.
      [ok]=await sql`WITH offer AS (SELECT owner,price,code FROM kb_pieces WHERE code=${code} AND owner<>${id} AND price=${price}
        AND NOT EXISTS(SELECT 1 FROM kb_live_blocks WHERE (actor=${id} AND subject=owner) OR (subject=${id} AND actor=owner)) FOR UPDATE),
        accounts AS (SELECT s.uid,s.grams FROM kb_smith s JOIN offer o ON s.uid IN (o.owner,${id}) ORDER BY s.uid FOR UPDATE OF s),
        paid AS (UPDATE kb_smith s SET grams=s.grams+CASE WHEN s.uid=${id} THEN -o.price ELSE o.price END
          FROM offer o WHERE s.uid IN (SELECT uid FROM accounts) AND (SELECT count(*) FROM accounts)=2
          AND (SELECT grams FROM accounts WHERE uid=${id})>=o.price RETURNING s.uid)
        UPDATE kb_pieces SET owner=${id},price=0,gifted=false WHERE code IN (SELECT code FROM offer) AND (SELECT count(*) FROM paid)=2 RETURNING code`;
    }else check(false);
    check(ok,409,'changed');
  }
  const [smith]=await sql`SELECT grams,jobs,stamp FROM kb_smith WHERE uid=${id}`;
  const mine=await sql`SELECT code,form,motif,stamp,price,gifted FROM kb_pieces WHERE owner=${id} ORDER BY created DESC LIMIT 100`;
  const offers=await sql`SELECT code,form,motif,stamp,price FROM kb_pieces p WHERE owner<>${id} AND price>0
    AND NOT EXISTS(SELECT 1 FROM kb_live_blocks b WHERE (b.actor=${id} AND b.subject=p.owner) OR (b.subject=${id} AND b.actor=p.owner))
    ORDER BY created DESC LIMIT 32`;
  return {smith,mine,offers};
}
