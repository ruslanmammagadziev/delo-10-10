// Match rules operate on the current signed room snapshots. No client score,
// duration or winner is accepted. The room's compare-and-swap covers all games.
const timings={Night:105,Slide:60,Tag:60,Derby:90,Nav:110,Guest:130,Trail:100,Crown:80,Shadow:75,Spy:100,Mask:90,Kin:160};
export const special=k=>Object.hasOwn(timings,k);
export const duration=d=>(timings[d.mode]||(d.cop?120:150))*1000;
export const pair=k=>['Nav','Mask','Spy','Kin','Shadow'].includes(k);
const square=[[-12,17],[-25,2],[-4,19]];
const stop=[[-16,12],[-9,17],[-4,19],[-3,12],[-9,10],[-14,9],[-25,2],[-30,4],[-32,12],[-25,14]];
const center=[-212.5,-8];
const range=(a,b)=>Math.hypot(a.x-b[0],a.z-b[1]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function setup(d,grid,gates){
  const k=d.mode;
  if(!special(k))return grid;
  const [a,b]=d.members;
  d.lead=b&&d.prefer===b?b:a;
  d.mate=d.lead===a?b:a;
  d.score=Object.fromEntries(d.members.map(id=>[id,0]));
  d.phaseNo=0;
  if(k==='Night'){
    // Run downhill along the surveyed road in reverse, ending before the market.
    const [x,z]=gates.at(-1);
    d.course=[...gates.slice(0,-1).reverse(),[59.596,-17.549]];
    const a=Math.atan2(d.course[0][1]-z,d.course[0][0]-x);
    for(const [i,id] of d.members.entries()){
      const side=i%2?1.4:-1.4,back=6.6*Math.floor(i/2);
      grid[id]=[x-back*Math.cos(a)-side*Math.sin(a),z-back*Math.sin(a)+side*Math.cos(a),a,10];
    }
  }else if(k==='Slide'){
    d.center=center;d.slides={};d.best={};
    d.members.forEach((id,i)=>{
      const a=i*Math.PI*2/d.members.length;
      grid[id]=[center[0]+13*Math.cos(a),center[1]+13*Math.sin(a),a+Math.PI*.66,0];
    });
  }else if(k==='Tag'||k==='Derby'){
    d.it=d.lead;d.center=center;d.latches={};
    d.lastHit=0;
    d.members.forEach((id,i)=>{
      const angle=i===0?0:i===1?Math.PI:i===2?Math.PI/2:-Math.PI/2;
      grid[id]=[center[0]-12*Math.cos(angle),center[1]-12*Math.sin(angle),angle,k==='Tag'?2:3];
    });
  }else if(k==='Nav'){
    grid[d.lead]=[59.596,-17.549,-2.574,2];grid[d.mate]=[59.596,-17.549,-2.574,-1];
    d.course=gates.filter((_,i)=>i%2===1);
  }else if(k==='Guest'){
    d.course=[gates[1],gates[4],gates[7],gates[11]];
  }else{
    const foot=[[-9,17],[-9,14],[-11,15],[-7,16]];
    if(k==='Crown')d.course=[[108,111.6]];
    if(k==='Trail')d.course=square.map((_,i)=>square[(i+d.round-1)%3]);
    if(k==='Mask'||k==='Spy')d.course=[stop[6],stop[2],stop[8]];
    if(k==='Kin')d.course=[stop[8],stop[2],stop[6],stop[0]];
    d.members.forEach((id,i)=>{
      grid[id]=k==='Crown'?[100+i,95,1.12,-1]:[...foot[i],2.98,-1];
    });
  }
  return grid;
}
const duelContact=(a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||.001;
  const front=p=>Math.abs((dx*Math.cos(p.a)+dz*Math.sin(p.a))/len);
  return len<2.21+1.12*(front(a)+front(b));
};
export function playRound(d,lookup,me,cmd,now,done){
  const {mode:k,lead,mate,members:ids,score}=d;
  const p=lookup(me),age=now-d.start,other=me===lead?mate:lead;
  const valid=id=>{const q=lookup(id);return q&&now-q.at<1300&&q.car===d.grid[id][3]&&!q.inside&&!q.flight};
  const outcome=(reason,win)=>({...done(reason,win),victors:win?[win]:[]});
  const joint=reason=>({...done(reason),victors:ids});
  if(now>=d.until){
    if(k==='Slide'){
      const best=Math.max(...ids.map(id=>score[id]));
      const top=ids.filter(id=>score[id]===best);
      if(d.practice)return score[lead]>=150?outcome('drift',lead):done('tryAgain');
      return top.length===1?outcome('drift',top[0]):done('draw');
    }
    if(k==='Tag')return {...done('tag'),victors:ids.filter(id=>id!==d.it)};
    if(k==='Derby'||k==='Crown'){
      const best=(k==='Derby'?Math.min:Math.max)(...Object.values(score));
      const top=ids.filter(id=>score[id]===best);
      return top.length===1?outcome(k==='Derby'?'metal':'crown',top[0]):done('draw');
    }
    if(k==='Shadow')return outcome('hidden',mate);
    if(k==='Spy'||k==='Mask')return outcome('guard',lead);
    return done('timeout');
  }
  if(!ids.includes(me))return;
  if(k==='Night'){
    const n=score[me];
    if(!valid(me))return;
    const recovery=now-(d.recovery[me]||0);
    if(cmd==='reset'&&recovery>6000){d.recovery[me]=now;return d}
    if(recovery<2500||now-(d.pass?.[me]||d.start)<720||range(p,d.course[n])>8.2)return;
    d.pass={...d.pass,[me]:now};score[me]++;
    return score[me]===d.course.length?outcome('nightFinish',me):d;
  }
  if(k==='Slide'){
    if(!valid(me)||now-(d.recovery[me]||0)<900)return;
    if(range(p,center)>22){
      d.recovery[me]=now;delete d.slides[me];return d;
    }
    // Only credit arcs actually covered on the ground between room samples.
    // Holding the handbrake still or replaying a packet can't earn points.
    const last=d.slides[me],dt=(p.at-(last?.at??p.at))/1000;
    const [v,side]=p.velocity||[0,0],lateral=Math.abs(side);
    if(last&&dt<.075)return;
    const angle=last?Math.abs(Math.atan2(Math.sin(p.a-last.a),Math.cos(p.a-last.a))):0;
    const travel=last?distance(p,last):0;
    const on=p.sliding&&dt>0&&dt<.65&&angle>=dt*.22&&angle<dt*3.6&&
      travel>dt*2.1&&travel<dt*24&&v>3.1&&lateral>1.1&&!p.ride;
    const arc={at:p.at,x:p.x,z:p.z,a:p.a,chain:0,multi:1};
    if(on){
      const link=last.paid>now-1400;
      arc.chain=(link?last.chain:0)+Math.round(dt*1000);
      arc.multi=arc.chain>=2300?3:arc.chain>=1050?2:1;
      arc.paid=now;
      const points=Math.round(dt*arc.multi*(18+Math.min(8,lateral)*8));
      arc.combo=(link?last.combo:0)+points;
      score[me]+=points;
      d.best[me]=Math.max(d.best[me]||0,arc.combo);
    }else if(last?.paid>now-1400&&v>2){
      Object.assign(arc,{chain:last.chain,multi:last.multi,combo:last.combo,paid:last.paid});
    }else if(last&&!last.chain&&travel<.04&&v<.1)return;
    d.slides[me]=arc;return d;
  }

  if(k==='Tag'||k==='Derby'){
    let dirty=false;
    const cars=ids.filter(id=>valid(id)&&score[id]<3);
    for(const id of cars){
      if(range(lookup(id),center)>22&&now-(d.recovery[id]||0)>1800){
        d.recovery[id]=now;
        if(k==='Derby')score[id]++;
        else{d.it=id;d.lastHit=now}
        dirty=true;
      }
    }
    for(let a=0;a<cars.length;a++)for(let b=a+1;b<cars.length;b++){
      const x=cars[a],y=cars[b],u=lookup(x),v=lookup(y),key=x+'-'+y;
      if(d.latches[key]){
        if(distance(u,v)>5.6){delete d.latches[key];dirty=true}
        continue;
      }
      if(!duelContact(u,v)||score[x]>=3||score[y]>=3)continue;
      if(k==='Tag'){
        if(now-d.lastHit<1650||![x,y].includes(d.it))continue;
        d.it=d.it===x?y:x;
      }else{
        const toward=(a,b)=>((b.x-a.x)*Math.cos(a.a)+(b.z-a.z)*Math.sin(a.a))*(a.velocity?.[0]??a.travelSpeed??0)/Math.max(.1,distance(a,b));
        const vx=toward(u,v),vy=toward(v,u);
        if(vx+vy<3.2)continue;
        if(vx>=vy-.8)score[y]++;
        if(vy>=vx-.8)score[x]++;
      }
      d.lastHit=now;d.latches[key]=1;dirty=true;
    }
    const left=ids.filter(id=>score[id]<3);
    if(k==='Derby'&&left.length<=1)return left.length?outcome('metal',left[0]):done('draw');
    return dirty?d:undefined;
  }
  if(k==='Nav'){
    if(me===mate&&['left','right','forward','brake'].includes(cmd)&&p.ride===lead&&now-(d.signal?.at||0)>300){
      d.signal={at:now,dir:cmd,gate:d.phaseNo};return d;
    }
    if(me!==lead||!valid(lead)||lookup(mate).ride!==lead)return;
    if(range(p,d.course[d.phaseNo])<10&&d.signal?.gate===d.phaseNo&&now-(d.pass||d.start)>1250){
      d.pass=now;d.phaseNo++;return d.phaseNo===d.course.length?joint('nav'):d;
    }
    if(cmd==='reset'&&now-(d.recovery[me]||0)>6000){d.recovery[me]=now;return d}
    return;
  }
  if(!valid(me))return;
  if(k==='Trail'||k==='Guest'){
    const n=score[me],guest=k==='Guest';
    if(cmd==='reset'&&guest&&now-(d.recovery[me]||0)>6000){d.recovery[me]=now;return d}
    if(cmd!=='mark'||range(p,d.course[n])>(guest?10:2.2)||guest&&(p.travelSpeed>1.2||now-(d.recovery[me]||0)<2500))return;
    if(now-(d.pass?.[me]||d.start)<800)return;
    d.pass={...d.pass,[me]:now};score[me]++;
    return score[me]===d.course.length?outcome(guest?'guests':'photo',me):d;
  }
  if(k==='Crown'){
    const on=ids.filter(id=>valid(id)&&lookup(id).walk?.[0]>2.88&&range(lookup(id),d.course[0])<1.55);
    if(on.length!==1){
      if(d.claim){d.claim=null;return d}
      return;
    }
    const id=on[0],at=lookup(id).at;
    if(d.claim===id&&d.tick===at)return;
    if(d.claim===id&&at-d.tick<1000)score[id]+=Math.max(0,at-d.tick);
    d.tick=at;d.claim=id;
    return score[id]>=6000?outcome('crown',id):d;
  }
  if(k==='Kin'){
    const turn=d.phaseNo%2?mate:lead;
    if(me!==turn||now-(d.pass||d.start)<650||!['trust','doubt'].includes(cmd)||range(p,d.course[d.phaseNo])>3)return;
    d.choices=(d.choices||'')+(cmd==='trust'?'1':'0');d.pass=now;
    if(d.phaseNo===0&&cmd==='doubt')d.course[1]=stop[1];
    if(d.phaseNo===1&&cmd==='trust')d.course[2]=stop[4];
    if(d.phaseNo===2&&cmd==='doubt')d.course[3]=stop[9];
    if(++d.phaseNo===4)return joint(d.choices.endsWith('1')?'returned':'keeper');
    return d;
  }
  if(range(p,[-15,11])>28&&now-(d.recovery[me]||0)>2200){d.recovery[me]=now;return d}
  if(age<9500)return;
  if(me===lead&&valid(mate)&&now-(d.tryAt||0)>4200){
    if(cmd==='find'){
      d.tryAt=now;
      if(distance(p,lookup(mate))<2.9){
        if(k==='Shadow'||k==='Spy')return outcome('found',lead);
        score[lead]++;
        if(score[lead]>=2)return outcome('guard',lead);
        d.caughtAt=now;d.recovery[mate]=now;
      }else if(++score[lead]>=3&&k==='Spy')return outcome('fooled',mate);
      return d;
    }
    if(cmd==='hint'&&now-(d.tip?.at||0)>14000){
      const q=lookup(mate);
      d.tip={at:now,near:stop.reduce((a,b)=>range(q,a)<range(q,b)?a:b)};return d;
    }
  }
  if(me===mate&&k!=='Shadow'&&cmd==='mark'&&range(p,d.course[d.phaseNo])<2.85){
    d.acted=now;d.phaseNo++;
    return d.phaseNo===3?outcome(k==='Spy'?'fooled':'joke',mate):d;
  }
}
