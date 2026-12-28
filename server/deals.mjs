import {MayakTrack} from './mayak_track.mjs';
import '../js/village/big_cases.js';
import '../js/village/errands.js';
import '../js/village/rescue_deal.js';
import '../js/village/feast_deal.js';
import '../js/village/service_deal.js';
import '../js/village/clan_stories.js';
import '../js/village/trail_deal.js';
import '../js/village/deal_rules.js';
globalThis.MayakTrack=MayakTrack;
const R=globalThis.KubachiDealRules;
const rev=g=>g?.rev||0;
const active=(u,t)=>u&&t-Math.max(u.at,u.pulse?.at||0)<18000;
const pose=(u,pid,now)=>{
  const f=u?.pulse;
  if(f&&f.seq>u.seq&&f.car===u.car&&!u.ride&&!u.inside)u=f;
  return R.player(u,pid,!active(u,now));
};
function change(row,id,request,now,nonce){
  const host=row.players[row.owner],prev=host.deal,pid=row.players[id].pid;
  const seats=Object.values(row.players),seat=p=>seats.find(s=>s.pid===p);
  const event=request||{},op=event.op;
  if(op==='offer'){
    if(rev(prev)!==event.rev||R.open(prev)||host.duel&&host.duel.phase!=='done'||
       ['live','invite'].includes(host.team?.status)||['live','invite'].includes(host.chase?.phase))return;
    const g=R.offer(event.key,pid,nonce(),now);
    if(g&&prev?.ledger)g.ledger=prev.ledger;
    if(g?.key==='service'){
      g.customer=pid;
      g.model=Number.isInteger(event.model)&&event.model>=0&&event.model<12?event.model:0;
      g.color=Number.isInteger(event.color)&&event.color>=0&&event.color<7?event.color:0;
    }
    return g;
  }
  if(!R.open(prev)||request&&prev.id!==event.id)return;
  const g=structuredClone(prev),i=g.members.indexOf(pid);
  const lead=g.lead===pid,owner=id===row.owner;
  const attended=p=>active(seat(p),now);
  if(op==='cancel'&&(lead||owner)){
    g.status='cancel';return g;
  }
  if(g.status==='invite'){
    if(op==='join'&&i<0&&g.members.length<4)g.members.push(pid);
    else if(op==='leave'&&i>=0&&!lead)g.members.splice(i,1);
    else if(op==='swap'&&g.key!=='service'&&i>=0&&g.members.length>1&&event.rev===rev(prev)){
      const j=(i+1)%g.members.length;
      [g.members[i],g.members[j]]=[g.members[j],g.members[i]];
    }else if(op==='recover'&&(owner||lead||i>=0)&&!g.members.every(attended)){
      g.members=g.members.filter(attended);
      if(!g.members.includes(g.lead))g.lead=g.members[0];
      if(!g.members.length||g.customer&&!g.members.includes(g.customer))g.status='cancel';
    }else if(op==='start'&&lead&&event.rev===rev(prev)&&g.members.every(attended)){
      R.start(g,now);
    }else return;
    return g;
  }
  if(!g.members.some(attended)){
    g.status='cancel';return g;
  }
  if(i<0)return;
  if(!attended(g.lead))g.lead=g.members.find(attended);
  if(request&&(op!=='do'||g.phase!==event.phase||typeof event.action!=='string'||
    !/^[a-zA-Z0-9_-]{1,32}$/.test(event.action)))return;
  const players=g.members.map(p=>{
    const u=seat(p),v=pose(u,p,now);
    if(u?.ride&&seat(u.ride)){
      const driver=pose(seat(u.ride),u.ride,now);
      v.x=driver.x;v.z=driver.z;v.speed=driver.speed;v.away||=driver.away;
    }
    return v;
  });
  // Ignore the old positions until the clients have reached the staging area.
  g.arrived||={};
  players.forEach((v,j)=>{
    const [x,z]=g.starts[j];
    if(!v.away&&!v.inside&&Math.hypot(v.x-x,v.z-z)<12)g.arrived[v.pid]=true;
    if(!g.arrived[v.pid])v.away=true;
  });
  if(players[i].away)return;
  if(!request&&now-g.at<100)return;
  return R.advance(g,players,now,request?i:-1,event.action);
}

// Serialize only this game's state, leaving concurrent poses and chat intact.
export async function playDeal(sql,row,id,event,now,nonce,seq){
  const actor=row.players[id];
  for(let retry=0;retry<5&&row;retry++){
    if(row.players[id]?.pid!==actor.pid||row.players[id]?.seq!==actor.seq||
      seq&&row.players[id].actionSeq>=seq)return row;
    const prev=rev(row.players[row.owner].deal),g=change(row,id,event,now,nonce);
    if(!g)return row;
    g.rev=prev+1;
    if(g.status==='done'){
      const eligible=g.members.filter(pid=>g.arrived?.[pid]&&(g.key!=='trail'||g.helpers?.[pid]));
      const credit=eligible.length<2||!g.end.reward?[]:eligible.filter(pid=>g.key!=='derby'||g.members.indexOf(pid)%2===g.winner);
      g.ledger=[...(g.ledger||[]),{id:g.id,key:g.key,end:g.end,eligible,credit,customer:g.customer,count:eligible.length}].slice(-5);
    }
    const [next]=await sql`WITH changed AS (UPDATE kb_trips SET players=jsonb_set(CASE WHEN ${!!seq}::boolean THEN
      jsonb_set(players,ARRAY[${id}::text,'actionSeq'],to_jsonb(${seq}::bigint)) ELSE players END,
      ARRAY[owner,'deal'],${JSON.stringify(g)}::jsonb)
      WHERE room=${row.room} AND expires>now()
        AND players->${id}::text->>'pid'=${actor.pid}
        AND COALESCE((players->${id}::text->>'seq')::bigint,0)=${actor.seq||0}::bigint
        AND coalesce((players->owner->'deal'->>'rev')::int,0)=${prev}
        AND coalesce(players->owner->'duel'->>'phase','') NOT IN ('grid','invite','live','pause')
        AND coalesce(players->owner->'team'->>'status','') NOT IN ('live','invite')
        AND coalesce(players->owner->'chase'->>'phase','') NOT IN ('live','invite') RETURNING *),
      issued AS (INSERT INTO kb_deal_mail(uid,ref,receipt)
        SELECT s.uid,receipt->>'id',(receipt-ARRAY['eligible','credit','customer'])||jsonb_build_object('repair',coalesce(receipt->>'customer'=seat->>'pid',false))
        FROM changed c CROSS JOIN LATERAL jsonb_each(c.players) AS s(uid,seat)
        CROSS JOIN LATERAL (SELECT c.players->c.owner->'deal'->'ledger'->-1 receipt) entry
        WHERE c.players->c.owner->'deal'->>'status'='done' AND receipt->'eligible' ? (seat->>'pid')
        ON CONFLICT(uid,ref) DO NOTHING),
      scored AS (INSERT INTO kb_cup(uid,season,mode,wins)
        SELECT s.uid,${Math.floor((now+10800000-345600000)/604800000)}::int,'village_'||(receipt->>'key'),1
        FROM changed c CROSS JOIN LATERAL jsonb_each(c.players) AS s(uid,seat)
        CROSS JOIN LATERAL (SELECT c.players->c.owner->'deal'->'ledger'->-1 receipt) entry
        WHERE c.players->c.owner->'deal'->>'status'='done' AND receipt->'credit' ? (seat->>'pid')
        ON CONFLICT(uid,season,mode) DO UPDATE SET wins=kb_cup.wins+1)
      SELECT * FROM changed`;
    if(next)return next;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
    if(!event)return row;
  }
  return row;
}
