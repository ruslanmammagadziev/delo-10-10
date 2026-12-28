// A club survives rooms and character changes. Only kb_cup can earn credit.
// A member's Telegram ID is never used as a public clan, trip or member token.
const prices={awning:200,lights:300,tea:400,shop:600,car3:500,car7:900,car4:1100,car10:1600};
const titles={awning:'Навес',lights:'Вечерний свет',tea:'Чайная',shop:'Мастерская',
  car3:'Нива',car7:'УАЗ-469',car4:'Toyota Camry',car10:'Alfa Romeo Giulia'};
const token=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(s);
const season=()=>Math.floor((Date.now()+10800000-345600000)/604800000);

export async function clanSchema(sql){
  // Atomic, versioned bootstrap. On warm databases, even a new worker never
  // needs to lock the cup table. On a first launch serialize competing DDL.
  await sql`DO $setup$
  BEGIN
    IF to_regclass('kb_clan_credits') IS NULL THEN
      PERFORM pg_advisory_xact_lock(681244,1);
      IF to_regclass('kb_clan_credits') IS NULL THEN
        CREATE TABLE kb_clans (
          id text PRIMARY KEY, code text UNIQUE NOT NULL, name text NOT NULL, badge smallint NOT NULL,
          chief text NOT NULL, size smallint NOT NULL CHECK(size BETWEEN 0 AND 12),
          rev integer NOT NULL DEFAULT 1, doc jsonb NOT NULL, founded timestamptz NOT NULL DEFAULT now());
        CREATE TABLE kb_clan_members (
          uid text PRIMARY KEY, clan text NOT NULL REFERENCES kb_clans(id) DEFERRABLE INITIALLY DEFERRED,
          ref text UNIQUE NOT NULL, nick text NOT NULL, joined timestamptz NOT NULL DEFAULT now());
        CREATE INDEX kb_clan_roster ON kb_clan_members(clan);
        CREATE TABLE kb_clan_credits (
          uid text NOT NULL, season integer NOT NULL, mode text NOT NULL, slot smallint NOT NULL,
          clan text NOT NULL, earned timestamptz NOT NULL DEFAULT clock_timestamp(),
          PRIMARY KEY(uid,season,mode,slot));
        CREATE INDEX kb_clan_season ON kb_clan_credits(season,clan);
        CREATE INDEX kb_clan_income ON kb_clan_credits(clan);
        -- This is part of the winning transaction. No refresh or reconciliation
        -- is required when the winner closes Telegram or changes clubs.
        CREATE FUNCTION kb_clan_credit() RETURNS trigger LANGUAGE plpgsql AS $credit$
        DECLARE
          current_clan text;
          earned_now integer;
          used integer;
        BEGIN
          SELECT m.clan INTO current_clan FROM kb_clan_members m WHERE m.uid=NEW.uid;
          IF NOT FOUND THEN RETURN NEW; END IF;
          earned_now := NEW.wins-CASE WHEN TG_OP='UPDATE' THEN OLD.wins ELSE 0 END;
          IF earned_now<=0 THEN RETURN NEW; END IF;
          SELECT count(*) INTO used FROM kb_clan_credits c
            WHERE c.uid=NEW.uid AND c.season=NEW.season AND c.mode=NEW.mode;
          IF used<3 THEN
            INSERT INTO kb_clan_credits(uid,season,mode,slot,clan)
              SELECT NEW.uid,NEW.season,NEW.mode,n,current_clan
              FROM generate_series(used+1,used+least(3-used,earned_now)) n
              ON CONFLICT DO NOTHING;
          END IF;
          RETURN NEW;
        END
        $credit$;
        CREATE TRIGGER kb_clan_scored AFTER INSERT OR UPDATE OF wins ON kb_cup
          FOR EACH ROW EXECUTE FUNCTION kb_clan_credit();
      END IF;
    END IF;
  END $setup$`;
}

const fresh=(name)=>({owned:['starter'],spent:0,log:[{at:Date.now(),text:name+' открывает двор'}]});
const note=(doc,text)=>{
  doc.log.unshift({at:Date.now(),text});
  doc.log.length=Math.min(16,doc.log.length);
};

// The unique membership row is claimed before the club itself is created.
// A deferred FK checks both writes at commit. A double tap cannot orphan a club.
async function create(sql,id,name,q,check,nonce){
  const n=typeof q.name==='string'?q.name.normalize('NFC').trim().replace(/ +/g,' '):'';
  check([...n].length>=3&&[...n].length<=22&&/^[\p{L}\p{N}][\p{L}\p{N} .’'\-]*$/u.test(n)&&
    /[\p{L}]/u.test(n)&&Number.isInteger(q.badge)&&q.badge>=0&&q.badge<6);
  const [row]=await sql`WITH won AS (
    INSERT INTO kb_clan_members(uid,clan,ref,nick)
      VALUES(${id},${nonce()},${nonce()},${name}) ON CONFLICT(uid) DO NOTHING RETURNING clan)
    INSERT INTO kb_clans(id,code,name,badge,chief,size,doc)
      SELECT clan,${nonce()},${n},${q.badge}::smallint,${id},1,${JSON.stringify(fresh(name))}::jsonb
      FROM won RETURNING id`;
  check(row,409,'member');
}
async function join(sql,id,name,code,check,nonce){
  check(token(code));
  // Lock the link before checking occupancy. Re-check the link under that
  // lock so a concurrent revocation also revokes a waiting admission.
  const [row]=await sql`WITH seat AS (
    SELECT id,size FROM kb_clans WHERE code=${code} AND size>0 FOR UPDATE
  ), admitted AS (
    INSERT INTO kb_clan_members(uid,clan,ref,nick)
      SELECT ${id},id,${nonce()},${name} FROM seat WHERE size<12
      ON CONFLICT(uid) DO NOTHING RETURNING clan
  ), changed AS (
    UPDATE kb_clans c SET size=c.size+1,rev=c.rev+1,
      doc=jsonb_set(c.doc,'{log}',(${JSON.stringify([{at:Date.now(),text:name+' теперь с нами'}])}::jsonb
        ||(c.doc->'log'))-16)
    FROM admitted WHERE c.id=admitted.clan RETURNING c.id
  ) SELECT size,EXISTS(SELECT 1 FROM changed) AS ok FROM seat`;
  check(row,409,'closed');
  check(row.ok,409,row.size>=12?'full':'member');
}

async function change(sql,id,name,q,check,nonce){
  check(token(q.id)&&Number.isSafeInteger(q.rev)&&q.rev>0);
  const [c]=await sql`SELECT c.*,m.ref,
      (SELECT count(*)::int*100 FROM kb_clan_credits WHERE clan=c.id) income,
      (SELECT jsonb_object_agg(u.ref,jsonb_build_object('uid',u.uid,'nick',u.nick))
        FROM kb_clan_members u WHERE u.clan=c.id) roster
    FROM kb_clans c JOIN kb_clan_members m ON m.clan=c.id WHERE c.id=${q.id} AND m.uid=${id}`;
  check(c,409,'closed');
  check(c.rev===q.rev,409,'conflict');
  const {action,sku}=q,chief=c.chief===id,doc=c.doc;
  if(!['leave','meet','unmeet','park','unpark'].includes(action))check(chief,403,'chief');
  const other=token(q.ref)&&c.roster[q.ref];
  if(action==='kick'||action==='promote')check(other&&other.uid!==id);
  if(action==='leave'||action==='kick'){
    check(!chief||action==='kick'||c.size===1,409,'chief');
    const who=action==='kick'?other:c.roster[c.ref];
    if(doc.meeting?.uid===who.uid)delete doc.meeting;
    if(doc.loans)delete doc.loans[action==='kick'?q.ref:c.ref];
    note(doc,who.nick+' покидает двор');
    // Keep an empty tombstone for a dissolved club so that history (in
    // particular last week's podium) cannot move when a rival disbands.
    const [gone]=await sql`WITH changed AS (
      UPDATE kb_clans SET rev=rev+1,size=size-1,code=${nonce()},
        chief=CASE WHEN size=1 THEN '' ELSE chief END,
        doc=${JSON.stringify(c.size===1?{}:doc)}::jsonb
      WHERE id=${q.id} AND rev=${q.rev} RETURNING id)
      DELETE FROM kb_clan_members m USING changed
      WHERE m.uid=${who.uid} AND m.clan=changed.id RETURNING m.ref`;
    check(gone,409,'conflict');
    return;
  }
  let meeting='',parkRev=null;
  if(action==='park'||action==='unpark'){
    doc.loans||={};
    if(action==='park'){
      const [profile]=await sql`SELECT rev,state->'highland' AS garage FROM kb_players WHERE uid=${id}`;
      const model=profile?.garage?.auto;
      check(Number.isInteger(model)&&model>=0&&model<12&&model===q.model&&Array.isArray(profile.garage.own)&&profile.garage.own.includes(model),409,'wait');
      parkRev=profile.rev;
      const paint=profile.garage.paint?.[model];
      doc.loans[c.ref]={car:model,paint:Number.isInteger(paint)&&paint>=0&&paint<7?paint:0};
      note(doc,name+' оставляет ключи в гараже');
    }else{
      check(doc.loans[c.ref],409,'conflict');
      delete doc.loans[c.ref];note(doc,name+' забирает ключи');
    }
  }else if(action==='buy'){
    check(typeof sku==='string'&&Object.hasOwn(prices,sku));
    check(!doc.owned.includes(sku)&&c.income-doc.spent>=prices[sku],409,'declined');
    doc.owned.push(sku);doc.spent+=prices[sku];
    note(doc,name+' · '+titles[sku]+' −'+prices[sku]+' ✦');
  }else if(action==='rotate'){
    c.code=nonce();note(doc,'Старая ссылка отозвана');
  }else if(action==='promote'){
    c.code=nonce();c.chief=other.uid;
    note(doc,'Теперь старшина — '+other.nick);
  }else if(action==='meet'){
    check(token(q.room));
    meeting=q.room;
    doc.meeting={uid:id,room:meeting};
    note(doc,name+' зовёт в поездку');
  }else if(action==='unmeet'){
    check(doc.meeting&&(chief||doc.meeting.uid===id),403,'chief');
    delete doc.meeting;note(doc,name+' завершает сбор');
  }else check(false);
  const [updated]=await sql`UPDATE kb_clans SET rev=rev+1,code=${c.code},chief=${c.chief},doc=${JSON.stringify(doc)}::jsonb
    WHERE id=${q.id} AND rev=${q.rev} AND (${parkRev===null}::boolean OR EXISTS(
      SELECT 1 FROM kb_players WHERE uid=${id} AND rev=${parkRev??-1}))
    AND (${!meeting}::boolean OR NOT EXISTS(
      SELECT 1 FROM kb_trips live WHERE live.owner=kb_clans.doc->'meeting'->>'uid'
        AND live.owner<>${id} AND live.room=kb_clans.doc->'meeting'->>'room'
        AND live.expires>now() AND greatest((live.players->live.owner->>'at')::bigint,
          (live.players->live.owner->'pulse'->>'at')::bigint,(live.players->live.owner->'ping'->>'at')::bigint)>${Date.now()-18000}))
    AND (${!meeting}::boolean OR EXISTS(
      SELECT 1 FROM kb_trips t WHERE t.owner=${id} AND t.room=${meeting} AND t.expires>now()
      AND greatest((t.players->t.owner->>'at')::bigint,(t.players->t.owner->'pulse'->>'at')::bigint,
        (t.players->t.owner->'ping'->>'at')::bigint)>${Date.now()-18000}))
    RETURNING id`;
  check(updated,409,meeting?'closed':'conflict');
}

// A single snapshot for the public standings, the invite preview and the
// viewer's private roster. No raw membership records leave PostgreSQL.
async function view(sql,id,code,check){
  const k=season();
  const [result]=await sql`WITH totals AS (
      SELECT clan,season,count(*)::int points,max(earned) reached FROM kb_clan_credits
      WHERE season IN (${k},${k-1}) GROUP BY clan,season
    ), board AS (
      SELECT c.id,c.name,c.badge,c.size AS count,coalesce(t.points,0) points,
        row_number() OVER(ORDER BY t.points DESC NULLS LAST,t.reached,c.founded,c.id)::int rank
      FROM kb_clans c LEFT JOIN totals t ON t.clan=c.id AND t.season=${k} WHERE c.size>0
    ), previous AS (
      SELECT clan,row_number() OVER(ORDER BY points DESC,reached,founded,id)::int rank
        FROM totals JOIN kb_clans ON clan=id WHERE season=${k-1}
    ), own AS (
      SELECT c.* FROM kb_clans c JOIN kb_clan_members me ON me.clan=c.id WHERE me.uid=${id}
    ) SELECT
      coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY rank) FROM board b WHERE rank<=20),'[]'::jsonb) standings,
      (SELECT to_jsonb(b)||jsonb_build_object('full',c.size>=12,'chief',m.nick)
        FROM board b JOIN kb_clans c ON c.id=b.id JOIN kb_clan_members m ON m.uid=c.chief
        WHERE c.code=${code||''}) preview,
      (SELECT to_jsonb(b)||jsonb_build_object(
        'rev',c.rev,'lastRank',prev.rank,'loans',coalesce(c.doc->'loans','{}'::jsonb),'stores',coalesce(c.doc->'stores','{}'::jsonb),'owned',c.doc->'owned','log',c.doc->'log',
        'sunday',coalesce((SELECT jsonb_agg(DISTINCT a.mode ORDER BY a.mode) FROM kb_clan_credits a
          WHERE a.clan=c.id AND a.mode=(ARRAY['village_festival','village_derby','village_rescue','village_case'])[1+mod(a.season+1,4)]
            AND a.earned>=to_timestamp((a.season::bigint+1)*604800+248400)
            AND a.earned<to_timestamp((a.season::bigint+1)*604800+334800)),'[]'::jsonb),
        'balance',(SELECT count(*)*100 FROM kb_clan_credits WHERE clan=c.id)-(c.doc->>'spent')::int,
        'members',(SELECT jsonb_agg(jsonb_build_object('ref',m.ref,'name',m.nick,
          'chief',m.uid=c.chief,'me',m.uid=${id},'points',(SELECT count(*) FROM kb_clan_credits a
          WHERE a.uid=m.uid AND a.clan=c.id AND a.season=${k}))
          ORDER BY (m.uid=c.chief) DESC,m.joined,m.ref) FROM kb_clan_members m WHERE m.clan=c.id),
        'meet',(SELECT jsonb_build_object('invite',t.invite,'joinedRoom',CASE WHEN t.players ? ${id}::text THEN t.room END,'host',m.nick,'mine',m.uid=${id},'count',
            (SELECT count(*) FROM jsonb_object_keys(t.players))) FROM kb_clan_members m JOIN kb_trips t ON m.uid=t.owner
          WHERE m.clan=c.id AND m.uid=c.doc->'meeting'->>'uid' AND t.room=c.doc->'meeting'->>'room'
          AND t.expires>now() AND greatest((t.players->t.owner->>'at')::bigint,
            (t.players->t.owner->'pulse'->>'at')::bigint,(t.players->t.owner->'ping'->>'at')::bigint)>${Date.now()-18000})
        )||CASE WHEN c.chief=${id} THEN jsonb_build_object('code',c.code) ELSE '{}'::jsonb END
       FROM own c JOIN board b ON b.id=c.id LEFT JOIN previous prev ON prev.clan=c.id) clan`;
  if(code)check(result.preview,409,'closed');
  else delete result.preview;
  return {...result,until:(k+1)*604800000+345600000-10800000,prices};
}

export async function clan(sql,{id,name},q,check,nonce){
  const {action,code}=q;
  if(action==='preview')check(token(code));
  else if(action==='create')await create(sql,id,name,q,check,nonce);
  else if(action==='join')await join(sql,id,name,code,check,nonce);
  else if(!['get','standings'].includes(action))await change(sql,id,name,q,check,nonce);
  return view(sql,id,action==='preview'?code:null,check);
}

// The cupboard and personal inventory change together. Replaying a lost
// response returns the same receipt and cannot give away a second item.
export async function storeItem(sql,{id,name},q,check){
  const {item,amount,rev,clan,version}=q;
  check(token(clan)&&Number.isSafeInteger(version)&&version>0&&Number.isSafeInteger(rev)&&rev>=0&&
    ['veg','metal'].includes(item)&&[1,-1].includes(amount));
  const root=item==='veg'?'farm':'highland',key=JSON.stringify({clan,version,item,amount,rev});
  const [changed]=await sql`WITH source AS (
    SELECT c.id,c.rev,c.doc,coalesce((c.doc->'stores'->>${item}::text)::int,0) stock
    FROM kb_clans c JOIN kb_clan_members m ON c.id=m.clan
    WHERE c.id=${clan} AND m.uid=${id} AND c.rev=${version} FOR UPDATE OF c
  ), person AS (
    SELECT p.uid,p.state,coalesce((p.state->${root}::text->>${item}::text)::int,0) qty
    FROM kb_players p,source s WHERE p.uid=${id} AND p.rev=${rev} AND p.state IS NOT NULL AND COALESCE(jsonb_typeof(p.state->${root}::text),'object')='object'
      AND s.stock+${amount}::int BETWEEN 0 AND 1000000 FOR UPDATE OF p
  ), given AS (
    UPDATE kb_players p SET state=jsonb_set(p.state,ARRAY[${root}::text],
      coalesce(p.state->${root}::text,'{}'::jsonb)||jsonb_build_object(${item}::text,v.qty-${amount}::int)),
      rev=p.rev+1,last_supply=${key} FROM person v WHERE p.uid=v.uid AND p.rev=${rev} AND v.qty>=${amount}
      RETURNING p.rev,v.qty-${amount}::int AS balance
  ), stored AS (
    UPDATE kb_clans c SET doc=jsonb_set(c.doc,'{stores}',coalesce(c.doc->'stores','{}'::jsonb)||
      jsonb_build_object(${item}::text,s.stock+${amount}::int)),rev=c.rev+1
      FROM source s,given WHERE c.id=s.id RETURNING c.id
  ) SELECT given.* FROM given,stored`;
  if(changed)return {...changed,delta:0};
  const [receipt]=await sql`SELECT rev,(state->${root}::text->>${item}::text)::int AS balance
    FROM kb_players WHERE uid=${id} AND rev=${rev+1} AND last_supply=${key}`;
  check(receipt,409,'conflict');return {...receipt,delta:0};
}
