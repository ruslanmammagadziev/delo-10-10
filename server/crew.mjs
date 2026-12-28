// A signed trip owns one invitation at a time. Only public seat IDs cross the wire.
// The host JSON survives reconnects. Compare and swap just the shared branch so
// simultaneous movement samples cannot overwrite another player's contribution.
const stops=[[-9,13],[22,53],[101,92],[-391,65],[-176,8],[-1567,127],[-445,-924],[-321,-897],[134,346],[-17,748],[-614,-517],[-384,-890],[-239,-879],[-10,8],[-25,13],[55,45],[-6,-1],[-12,20]];
const raceEnds=[[17,1],[0,17],[4,14],[14,4],[11,6],[2,15],[13,16],[6,11],[11,12],[2,15],[8,2]];
const jobEnds=[[1,1],[2,2],[4,3],[3,5]];
const storySteps=[0,1,2,3,4,4,5,6,7,8];
const kinds=/^(story|family[0-4]|case[01]|forge|race([0-9]|10)|job[0-3]|box|council([0-9]|1[0-4]))$/;
const perm=()=>{const a=Math.floor(Math.random()*3),b=(a+1+Math.floor(Math.random()*2))%3;return [a,b,3-a-b]};
const area=(u,k,r=10)=>!u.inside&&Math.hypot(u.x-stops[k][0],u.z-stops[k][1])<r;
const present=(u,t)=>u&&u.at>t-25000;
const signed=v=>Number.isInteger(v)&&v>=0&&v<2;
const key=g=>g?.rev??0;
export function change(row,who,event,now,nonce){
  const people=Object.values(row.players),me=row.players[who],pid=me.pid;
  const seat=id=>people.find(p=>p.pid===id);
  const prev=row.players[row.owner].team;
  const {op,value}=event;
  let g=prev&&structuredClone(prev),step=row.step,ending=row.ending,cargo=row.cargo;
  if(op==='offer'){
    if(typeof value!=='string'||!kinds.test(value)||key(prev)!==event.rev||g&&['live','invite'].includes(g.status))return;
    if(value==='story'&&step===8||value==='box'&&cargo)return;
    g={id:nonce(),kind:value,status:'invite',lead:pid,members:[pid],phase:value==='story'?storySteps.indexOf(step):0,
       marks:{},votes:{},score:{},order:perm(),signs:perm(),errors:0,turn:0,log:[],receivers:prev?.receivers,ledger:prev?.ledger||[]};
  }else{
    if(!g||event.id!==g.id||event.phase!==g.phase||g.turn!==event.turn||!['live','invite'].includes(g.status))return;
    const joined=g.members.includes(pid),active=id=>present(seat(id),now);
    if(op==='join'&&!joined&&g.members.length<4&&g.status==='invite'){
      g.members.push(pid);
    }else if(op==='cancel'&&(pid===g.lead||who===row.owner)){
      g.status='cancel';
    }else if(op==='leave'&&joined||op==='recover'&&(joined||who===row.owner)&&g.members.some(id=>!active(id))){
      const drop=id=>op==='leave'?id===pid:!active(id);
      g.members=g.members.filter(id=>!drop(id));
      const missingLead=!g.members.includes(g.lead);
      if(!g.members.length||missingLead&&g.kind.startsWith('council'))g.status='cancel';
      else{
        if(missingLead)g.lead=g.members[0];
        g.status='invite';
        g.marks={};g.votes={};g.turn++;
      }
    }else if(op==='start'&&g.status==='invite'&&g.members.length>=2&&pid===g.lead&&g.members.every(active)){
      g.status='live';
    }else{
      if(!joined||g.status!=='live'||g.members.length<2||op!=='play')return;
      const i=g.members.indexOf(pid),side=i%2,n=g.phase,kind=g.kind;
      const by=g.marks,permanent=Object.hasOwn(by,pid);
      const near=(k,d)=>area(me,k,d);
      const all=()=>g.members.every(id=>Object.hasOwn(by,id));
      const collect=score=>{
        if(permanent)return false;
        by[pid]=score;return true;
      };
      let done=false,final=false,valid=false,wrong=false;
      function ballot(answer,allowed=signed){
        if(!allowed(value)||g.votes[pid]===value)return;
        valid=true;g.votes[pid]=value;
        if(!g.members.every(id=>g.votes[id]===value))return;
        if(answer!=null&&value!==answer){wrong=true;return}
        g.choice=value;done=true;
        for(const id of g.members)by[id]=value;
      }
      function mark(ok,score=1){
        if(ok&&collect(score)){valid=true;done=all()}
      }
      const task=Number(kind.replace(/^\D+/,''));
      if(kind==='story'){
        if(n===0&&near(0)&&signed(value)&&!permanent){
          if(value===side)mark(true,side);else valid=wrong=true;
        }
        if(n===1&&near(17,7)){
          if(!side)mark(value==='read');
          else if(Object.keys(by).length&&typeof value==='string'&&/^[012]{3}$/.test(value)){
            if(value===g.signs.slice().reverse().join(''))mark(true);else valid=wrong=true;
          }
        }
        if(n===2)mark(near(2,12)&&me.car<0&&(side?value==='bell':Number.isInteger(value)&&value>=0&&value<=3),side?0:value);
        if(n===3&&near(2,12)){
          if(value===(side?2:1))mark(true);else if([0,1,2].includes(value)&&!permanent)valid=wrong=true;
        }
        if(n===4&&near(0)){ballot();if(done)g.signature=value}
        if(n===5)mark(near(0)&&value==='engrave');
        if(n===6)mark(near(16)&&value==='gesture');
        if(n===7&&near(16)&&me.action==='dance'&&value==='dance'+side){
          if(!permanent){by[pid]=1;valid=true}
          const dancers=g.members.filter(id=>{const u=seat(id);return present(u,now)&&now-u.at<4200&&u.action==='dance'&&u.car<0&&area(u,16)});
          if(all()&&dancers.length===g.members.length){
            for(const id of dancers)by[id]=1;
            valid=done=true;
          }
        }
        if(n===8&&near(16)){
          ballot();if(done){ending=value?'cover':'joke';final=true}
        }
        if(done)step=storySteps[n+1];
      }else if(kind.startsWith('case')){
        if(n===0)mark(near((task?[16,2]:[0,17])[side],7)&&value==='clue',side);
        if(n===1){
          ballot(task?g.order.join(''):String(g.order[0]),v=>typeof v==='string'&&(task?/^[012]{3}$/:/^[012]$/).test(v));
        }
        if(n===2){ballot();final=done}
      }else if(kind==='forge'){
        if(n===0&&near(side?11:6,18)&&!permanent){
          if(side)mark(value==='engrave');
          else if([0,1,2].includes(value)){if(value===g.order[0])mark(true);else valid=wrong=true}
        }
        if(n===1)ballot();
        if(n===2){mark(near(g.choice?5:16,16)&&value==='sell');final=done}
      }else if(kind==='box'){
        if(n===0&&near(0,18)){ballot();if(done){g.address=value;cargo=value+1}}
        if(n===1&&near(g.choice?5:4,20)){
          mark(value==='deliver');
        }
        if(n===2){ballot();if(done){cargo=g.address+3;final=true;g.receivers=[...g.members]}}
      }else if(kind.startsWith('family')){
        if(n===0){
          const place=[[3,2],[11,6],[2,1],[16,16],[3,11]][task][side];
          if(task===3){
            if(value==='dance'&&g.members.every(id=>{
              const u=seat(id);return u&&now-u.at<4200&&u.action==='dance'&&u.car<0&&area(u,16);
            })){
              for(const id of g.members)by[id]=1;
              valid=done=true;
            }
          }else if(near(place,12)&&!permanent){
            if(task===1)mark(value==='engrave');
            else if([0,1,2].includes(value)){if(value===g.order[side])mark(true);else valid=wrong=true}
          }
        }else{ballot();final=done}
      }else if(kind.startsWith('council')){
        if(!n){mark(signed(value),value)}
        else if(pid===g.lead&&signed(value)){
          g.choice=value;by[pid]=value;valid=done=final=true;
        }
      }else if(n===2){
        ballot();final=done;
      }else{
        const job=kind.startsWith('job'),dest=(job?jobEnds:raceEnds)[task][n];
        const verify=job&&n===1&&task<2;
        if(side!==n||!near(dest,job?16:8)||permanent)return;
        if(verify&&typeof value==='string'&&/^[012]{3}$/.test(value)&&value!==g.order.join(''))valid=wrong=true;
        else if((verify?value===g.order.join(''):Number.isInteger(value)&&value>=0&&value<=3)&&collect(verify?1:value)){
          valid=true;done=g.members.every((id,j)=>j%2!==n||Object.hasOwn(by,id));
        }
      }
      if(!valid)return;
      if(wrong){
        g.errors++;g.votes={};g.turn++;
      }
      if(done){
        for(const id of Object.keys(by))g.score[id]=(g.score[id]||0)+1;
        g.log.push({phase:n,by,errors:g.errors});g.phase++;g.turn++;g.votes={};g.marks={};
        if(final){
          g.status='done';
          const winners=g.members.filter(id=>g.score[id]);
          const relay=kind.startsWith('race')||kind.startsWith('job');
          const clean=relay&&!g.errors&&g.log.slice(0,2).every(l=>Object.values(l.by).every(v=>v&1));
          g.ledger=[...g.ledger,{id:g.id,kind,winners,choice:g.choice,signature:g.signature,errors:g.errors,clean,
            catchers:kind==='job1'?Object.keys(g.log[0].by).filter(id=>g.log[0].by[id]&2):[],lead:g.lead,answers:kind.startsWith('council')?g.log[0].by:undefined}].slice(-16);
        }
      }
    }
  }
  g.rev=key(prev)+1;
  return {g,step,cargo,ending,previous:key(prev)};
}
export async function coordinate(sql,row,id,event,now,nonce,actionSeq=0){
  const actor=row.players[id];
  for(let retry=0;retry<5;retry++){
    if(row.players[id].pid!==actor.pid||row.players[id].seq!==actor.seq)return row;
    const delta=change(row,id,event,now,nonce);
    if(!delta)return row;
    const {g,step,ending,cargo,previous}=delta;
    const [next]=await sql`UPDATE kb_trips SET players=jsonb_set(CASE WHEN ${!!actionSeq}::boolean THEN
      jsonb_set(players,ARRAY[${id}::text,'actionSeq'],to_jsonb(${actionSeq}::bigint)) ELSE players END,
      ARRAY[owner,'team'],${JSON.stringify(g)}::jsonb),
      step=${step},ending=${ending},cargo=${cargo}
      WHERE room=${row.room} AND players ? ${id} AND expires>now()
        AND coalesce(players->owner->'deal'->>'status','') NOT IN ('live','invite')
        AND coalesce(players->owner->'duel'->>'phase','') NOT IN ('grid','invite','live','pause')
        AND coalesce(players->owner->'chase'->>'phase','') NOT IN ('invite','live')
        AND players->${id}::text->>'pid'=${actor.pid}
        AND COALESCE((players->${id}::text->>'seq')::bigint,0)=${actor.seq||0}::bigint
        AND (SELECT jsonb_agg(v->'pid') FROM jsonb_each(players) f(uid,v))
          @> ${JSON.stringify(Object.values(row.players).map(v=>v.pid))}::jsonb
        AND coalesce((players->owner->'team'->>'rev')::int,0)=${previous}
        AND step=${row.step} AND cargo=${row.cargo} RETURNING *`;
    if(next)return next;
    [row]=await sql`SELECT * FROM kb_trips WHERE room=${row.room} AND players ? ${id} AND expires>now()`;
    if(!row)return;
  }
  return row;
}
