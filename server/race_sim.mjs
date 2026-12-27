import {RaceGarage as R} from './race_garage.mjs';
// Shared fixed-step simulation. The server owns the race. A renderer may
// advance an isolated copy between snapshots without awarding places or fuel.
export const RaceSim=(()=>{
  function use(d,id,now,shot){
    const old=d.fuel[id],used=old?.used||0;
    if(shot!==used+1||used>=(d.builds[id]?.[d.stage||0]?.[3]||0)||old&&now-old.at<R.cool)return;
    d.fuel[id]={used:shot,at:now};
    return d;
  }
  // The room clock is the sole time source. Each tenth of a second is consumed
  // once even if every phone posts a fresh pose in the same frame.
  const {min,max,abs,cos,sin,sqrt}=Math;
  function driveBots(d,track,now,special,blocks=[]){
    if(!d.bots?.length)return;
    const target=Math.floor((min(now,d.until)-d.start)/100);
    if(d.tick>=target)return;
    const model=id=>d.grid?.[id]?.[3]??d.cars?.[id]??d.model;
    const group=d.bots.map((id,i)=>({id,i,q:R.setup(d.builds[id][d.stage||0],model(id))}));
    const skill=d.level;
    while(d.tick<target){
      const stamp=d.start+(++d.tick)*100;
      if(stamp>d.until)break;
      for(const {id,i,q} of group){
        if(d.finish[id]||d.out?.[id]||d.tick<([8,5,2][skill]+i)||stamp-(d.recovery[id]||0)<track.freeze)continue;
        const {launch,mid,high}=q;
        const m=d.meters[id],[speed,side,targetLane=side]=d.ai[id];
        let lane=targetLane,road=[];
        let cap=[.67,.875,.998][skill]*(1-.009*i),straight=track.length-m;
        let limit=Infinity;
        for(const turn of track.turns){
          const dist=turn.s-m;
          if(dist< -6)continue;
          straight=min(straight,dist);
          if(dist>60)break;
          const bend=(6.9+3.7/abs(turn.delta))*q.grip*(.78+skill*.118);
          limit=min(limit,sqrt(bend*bend+max(0,dist-6)*q.brakes*1.43));
        }
        let wake=0;
        for(const other of d.members){
          if(other===id||d.finish[other]||d.out?.[other]||d.off[other])continue;
          // A human sample is the back of a time interval, not a stationary
          // obstacle for all following 100 ms bot ticks. Bound the coast, and
          // use it only for clearance, never checkpoints or standings.
          const sample=d.samples[other],npc=d.ai[other];
          const age=npc||!sample[2]?0:max(0,min(1.2,(stamp-sample[2])*.001));
          const speedAhead=npc?.[0]??sample[3]??0;
          const drift=min(.6,age)+max(0,age-.6)*(1-(age-.6)/1.2);
          const measured=d.meters[other]-m;
          // A forecast cannot overtake the bot by driving through its rear.
          const gap=measured>0?measured+speedAhead*drift:min(0,measured+speedAhead*drift);
          if(gap< -26||gap>25)continue;
          const [x,z,a]=track.at(d.meters[other]);
          const [X,Z]=d.samples[other];
          const across=d.ai[other]?.[1]??((Z-z)*cos(a)-(X-x)*sin(a));
          if(gap>5&&abs(side-across)<1.6)wake=.7;
          const otherV=speedAhead*min(1,(1.2-age)/.6);
          const [width,length]=R.size[q.model],[otherWidth,otherLength]=R.size[model(other)];
          const buffer=max(4.85,(length+otherLength)/2000+.51);
          const span=max(2.055,(width+otherWidth)/2000+.15);
          road.push({gap,across,otherV,buffer,span,aim:d.ai[other]?.[2]??across});
        }
        // Reserve both lanes until the rear bumper has cleared. A following
        // driver cannot slip into a slot that is about to close from behind.
        const blocksLane=(car,x,y=x)=>max(x,y)>=min(car.across,car.aim)-car.span&&min(x,y)<=max(car.across,car.aim)+car.span;
        const trap=blocks.find(([s])=>m<s&&m>s-36);
        if(abs(side-lane)<.02){
          const sign=lane>0?1:-1,edge=min(3.78,track.edge-1.2);
          const inner=sign*1.55;
          const leader=road.find(c=>c.gap>0&&c.gap<15&&blocksLane(c,side));
          const clear=x=>!road.some(c=>{
            // Reserve the entire crossing, not just the destination lane.
            if(abs(c.gap)<c.buffer&&blocksLane(c,x,side)){
              // Already bumper-to-bumper: allow pulling OUT of this queue.
              // A car beside us or a slot closing from behind still vetoes it.
              const away=(x-c.across)*(side-c.across)>=0||c.gap>=c.buffer-.5;
              return !(c.gap>0&&away&&blocksLane(c,side)&&!blocksLane(c,x));
            }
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
          // Allow matching the leader's speed at bumper distance. Keep the
          // stationary hard stop, with the extra buffer used for braking.
          const space=max(0,c.gap-c.buffer+min(.46,c.otherV*.1));
          clearance=min(clearance,space);
          limit=min(limit,sqrt(c.otherV*c.otherV+space*11),space*2+c.otherV*.96);
        }
        if(straight>51&&speed>9&&limit>18&&d.tick>32+i*8)use(d,id,stamp,(d.fuel[id]?.used||0)+1);
        const boost=!!d.fuel[id]&&stamp-d.fuel[id].at<R.duration;
        const pull=speed<8?launch+(mid-launch)*speed/8:mid+(high-mid)*min(1,(speed-8)/11);
        const maxV=min(limit,R.top(q,wake,boost)*cap);
        const v=max(speed-q.brakes*.1,min(maxV,speed+.1*cap*(pull*R.pull(q,speed,boost)+.74*wake)));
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
  return {driveBots,use};
})();
