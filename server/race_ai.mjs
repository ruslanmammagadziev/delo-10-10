import {RaceGarage as R} from './race_garage.mjs';

export const ai=(d,id)=>!!d.bots?.includes(id);
export function seed(d,prev){
  const own=prev?.builds?.[d.host];
  d.builds={[d.host]:R.valid(d,own)?own:R.plan(d)};
  for(const id of prev?.members||[]){
    if(id===d.host||ai(prev,id))continue;
    if(R.valid(d,prev.builds?.[id]))d.builds[id]=prev.builds[id];
    if(prev.trim?.[id])d.trim[id]=prev.trim[id];
  }
  if(prev?.bots?.length)roster(d,d.host,{count:prev.bots.length,level:prev.level});
  return d;
}
function remove(d){
  const id=d.bots.pop();
  d.members=d.members.filter(k=>k!==id);
  for(const table of [d.trim,d.names,d.builds])delete table[id];
  d.unranked=d.bots.length>0;
}
function nicknames(d){
  const used=new Set(d.members.filter(id=>!ai(d,id)).map(id=>d.names[id]?.toLowerCase()));
  for(const [i,id] of (d.bots||[]).entries()){
    const name=[['Расул','Арсен','Тимур','Карим','Азамат','Шамиль'],['Саида','Амина','Айша','Мадина'],['Тимур','Карим','Азамат','Шамиль','Арсен','Расул']][i]
      .find(n=>!used.has(n.toLowerCase()));
    d.names[id]=name+' · ИИ';used.add(name.toLowerCase());
  }
}
export function admit(d,id,name){
  if(d.members.length>=4)remove(d);
  d.members.splice(d.members.length-(d.bots?.length||0),0,id);
  d.names[id]=name;nicknames(d);
}
export function roster(d,me,{count,level}){
  if(d.host!==me||d.phase!=='invite'||d.stake||Object.keys(d.paid||{}).length||
    !Number.isInteger(count)||count<0||count>3||count+d.members.length-(d.bots?.length||0)>4||
    !Number.isInteger(level)||level<0||level>2)return;
  d.bots??=[];d.builds??={};
  if(count!==d.bots.length||level!==d.level)d.signed=[];
  d.level=level;
  while(d.bots.length>count)remove(d);
  while(d.bots.length<count){
    const i=d.bots.length,id='ai'+(i+1);
    d.members.push(id);d.bots.push(id);
    // A rally lip, a graphite aero kit and a pearl roof distinguish rivals.
    d.trim[id]=[[4,1,0x044100],[5,3,0x00b602],[2,2,0x081302]][i];
    d.builds[id]=R.plan(d).map((_,j)=>R.presets[1+(i+j)%3].slice());
  }
  nicknames(d);
  d.unranked=count>0;
  return d;
}
function use(d,id,now,shot){
  const old=d.fuel[id],used=old?.used||0;
  if(shot!==used+1||used>=(d.builds[id]?.[d.stage||0]?.[3]||0)||old&&now-old.at<R.cool)return;
  d.fuel[id]={used:shot,at:now};
  return d;
}
export function nitro(d,p,cmd,req,now,track){
  const id=p.pid;
  if(cmd!=='nitro'||req.stage!==(d.stage||0)||!d.members.includes(id)||d.phase!=='live'||now<d.start||now>=d.until||
    !d.fuel||d.finish[id]||d.out?.[id]||d.off[id]||p.car!==d.model||p.flight||p.inside||p.ride||
    !(p.velocity?.[0]>2)||now-(d.recovery[id]||0)<track.freeze)return;
  return use(d,id,now,req.shot);
}

// The room clock is the sole time source. Each tenth of a second is consumed
// once even if every phone posts a fresh pose in the same frame.
const {min,max,abs,cos,sin,sqrt}=Math;
const curves=[[3.28,2.75,1.72],[3.65,3.12,2.06],[3.75,3.68,2.52],[3.61,2.43,1.48]];
export function driveBots(d,track,now,special,blocks=[]){
  if(!d.bots?.length)return;
  const target=Math.floor((min(now,d.until)-d.start)/100);
  if(d.tick>=target)return;
  const group=d.bots.map((id,i)=>({id,i,q:R.setup(d.builds[id][d.stage||0])}));
  const [launch,mid,high]=curves[d.model],skill=d.level;
  while(d.tick<target){
    const stamp=d.start+(++d.tick)*100;
    if(stamp>d.until)break;
    for(const {id,i,q} of group){
      if(d.finish[id]||d.out?.[id]||d.tick<([8,5,2][skill]+i)||stamp-(d.recovery[id]||0)<track.freeze)continue;
      const m=d.meters[id],[speed,side,targetLane=side]=d.ai[id];
      let lane=targetLane,road=[];
      let cap=[.64,.795,.965][skill]*(1-.018*i),straight=track.length-m;
      let limit=Infinity;
      for(const turn of track.turns){
        const dist=turn.s-m;
        if(dist< -6)continue;
        straight=min(straight,dist);
        if(dist>60)break;
        const bend=(6.9+3.7/abs(turn.delta))*q.grip*(.78+skill*.095);
        limit=min(limit,sqrt(bend*bend+max(0,dist-6)*12));
      }
      let wake=0;
      for(const other of d.members){
        if(other===id||d.finish[other]||d.out?.[other]||d.off[other])continue;
        const gap=d.meters[other]-m;
        if(gap< -26||gap>25)continue;
        const [x,z,a]=track.at(d.meters[other]);
        const [X,Z]=d.samples[other];
        const across=d.ai[other]?.[1]??((Z-z)*cos(a)-(X-x)*sin(a));
        if(gap>5&&abs(side-across)<1.6)wake=.7;
        const otherV=d.ai[other]?.[0]??d.samples[other][3]??speed;
        road.push({gap,across,otherV,aim:d.ai[other]?.[2]??across});
      }
      // Reserve both lanes until the rear bumper has cleared. A following
      // driver cannot slip into a slot that is about to close from behind.
      const blocksLane=(car,x,y=x)=>max(x,y)>=min(car.across,car.aim)-2.055&&min(x,y)<=max(car.across,car.aim)+2.055;
      const trap=blocks.find(([s])=>m<s&&m>s-36);
      if(abs(side-lane)<.02){
        const sign=lane>0?1:-1,edge=min(3.78,track.edge-1.2);
        const inner=sign*1.55;
        const leader=road.find(c=>c.gap>0&&c.gap<15&&blocksLane(c,side));
        const clear=x=>!road.some(c=>{
          // Reserve the entire crossing, not just the destination lane.
          if(abs(c.gap)<4.85&&blocksLane(c,x,side))return true;
          return blocksLane(c,x)&&c.gap> -6-max(0,c.otherV-speed)*1.5&&c.gap<15+max(0,speed-c.otherV)*.45;
        });
        if(trap&&trap[1]*lane>0&&clear(-inner))lane=-inner;
        else if(!trap&&leader&&speed>=leader.otherV-.3){
          const wide=sign*min(edge,abs(leader.across)+2.28);
          const options=[-inner,wide,-wide,sign*edge,-sign*edge];
          lane=options.find(x=>abs(x-side)>.3&&clear(x))??lane;
        }else if(abs(lane)>1.8&&clear(inner))lane=inner;
      }
      let clearance=Infinity;
      for(const c of road){
        if(c.gap<=0||!blocksLane(c,side,lane))continue;
        const space=max(0,c.gap-4.85);
        clearance=min(clearance,space);
        limit=min(limit,sqrt(c.otherV*c.otherV+space*11),space*2+c.otherV*.96);
      }
      if(straight>51&&speed>9&&limit>18&&d.tick>32+i*8)use(d,id,stamp,(d.fuel[id]?.used||0)+1);
      const boost=!!d.fuel[id]&&stamp-d.fuel[id].at<R.duration;
      const pull=speed<8?launch+(mid-launch)*speed/8:mid+(high-mid)*min(1,(speed-8)/11);
      const maxV=min(limit,R.top(q,wake,boost)*cap);
      const v=max(speed-.79,min(maxV,speed+.1*cap*(pull*R.pull(q,speed,boost)+.74*wake)));
      const shift=min(.215,.119+.018*v);
      const lateral=side+max(-shift,min(shift,lane-side));
      const delta=min(clearance,(v+speed)*.05);
      const s=m+delta;
      d.ai[id]=[min(v,delta*20),lateral,lane];
      d.meters[id]=s;
      const [x,z]=track.at(s,lateral);
      d.samples[id]=[x,z,stamp];
      d.points[id]=track.gates.filter(g=>g<=s).length;
      if(s>=track.length){
        d.finish[id]=Math.max(1,Math.round(stamp-d.start-100*(s-track.length)/(s-m)));
        if(!d.first)d.until=min(d.until,stamp+30000);
        d.order.push(id);d.order.sort((a,b)=>d.finish[a]-d.finish[b]);d.first=d.order[0];
        d.ai[id][0]=0;
        if(['Knock','Breakout'].includes(d.mode))return d;
      }else if(special){
        special(d,{pid:id,x,z,velocity:[v,0]},stamp,m,0);
        if(d.phase==='done')return d;
        if(d.recovery[id]===stamp)d.ai[id]=[0,lateral];
      }
    }
    if(d.bots.every(id=>d.finish[id]||d.out?.[id])){d.tick=target;break}
  }
  return d;
}