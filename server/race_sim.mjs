import {RaceGarage as R} from './race_garage.mjs';
import {NightRoad as N} from './night_road.mjs';
// Shared fixed-step simulation. The server owns the race. A renderer may
// advance an isolated copy between snapshots without awarding places or fuel.
export const RaceSim=(()=>{
  function use(d,id,now,shot){
    const fired=R.fire(d.fuel[id],d.builds[id]?.[d.stage||0]?.[3]||0,now,shot);
    if(!fired)return;
    d.fuel[id]=fired;
    return d;
  }
  // The room clock is the sole time source. Each tenth of a second is consumed
  // once even if every phone posts a fresh pose in the same frame.
  const {min,max,abs,cos,sin,sqrt}=Math;
  // Bodywork battles use the same road coordinates and 100 ms clock on the
  // server and in the renderer. Only a fresh, moving driver can be challenged.
  // Never trust a client-supplied hit, position correction or target ID.
  const clamp=(v,a,b)=>max(a,min(b,v));
  function fight(d,id,i,m,speed,side,road,edge,straight,trap){
    const skill=d.level,t=d.tick,box=d.battle[id]??={};
    if(t<box.exit)return {lane:box.lane};
    // Cancel the old aim too, or a dropout can leave a bot cutting
    // across the driver's last known lane all the way through a corner.
    function abort(){
      if(!box.mark)return;
      const lane=clamp(side+box.sign*.8,-edge,edge);
      const blocked=road.some(c=>c.id!==box.mark&&abs(c.gap)<c.buffer+1.25&&
        min(lane,side)<=max(c.across,c.aim)+c.span&&max(lane,side)>=min(c.across,c.aim)-c.span);
      Object.assign(box,{exit:t+8,lane:blocked?side:lane,last:box.mark,grace:t+19,cool:t+29});
      delete box.mark;
      return {lane:box.lane};
    }
    if(t<box.cool||!skill||m<13||speed<7||straight<10||trap)return abort();
    const valid=c=>c.human&&c.fresh&&c.otherV>=7&&abs(c.otherV-speed)<5.8&&
      abs(c.across)<edge-.35&&abs(side-c.across)<4.35;
    const target=box.mark?road.find(c=>c.id===box.mark&&valid(c)):
      road.filter(valid).sort((a,b)=>abs(a.parallel)-abs(b.parallel))[0];
    const sign=target&&Math.sign(side-target.across);
    const blocked=x=>road.some(c=>c!==target&&abs(c.gap)<c.buffer+1.25&&
      min(x,side)<=max(c.across,c.aim)+c.span&&max(x,side)>=min(c.across,c.aim)-c.span);
    if(!target||!sign||abs(target.parallel)>3.6||box.mark&&(sign!==box.sign||t>box.until)){
      return abort();
    }
    const width=target.width,dist=abs(side-target.across);
    // Close up alongside first. Give the other driver an escape lane
    // and reserve a single attacker, even in a three-wide finish.
    if(!box.mark){
      if(dist<width-.12||abs(target.parallel)>(skill===2?2.8:2.15)||
        abs(target.parallel+(target.otherV-speed)*max(0,dist-width)/2.2)>3.15||
        Object.values(d.battle).some(q=>q.mark===target.id&&q.until>=t||q.last===target.id&&q.grace>t))return;
      if(blocked(target.across+sign*width))return;
      Object.assign(box,{mark:target.id,sign,until:t+14});
    }
    // A brief shoulder check, then actively give the lane back. A defender
    // can brake, pull away or cross to the opposite lane to break the move.
    const lane=clamp(target.across+sign*(width-.30),-edge,edge);
    if(blocked(lane))return abort();
    if(dist<=width-.12){
      const escape=clamp(side+sign*1.03,-edge,edge);
      Object.assign(box,{last:target.id,grace:t+32,exit:t+10,cool:t+(skill===2?56:86)+i*4,
        lane:blocked(escape)?side:escape});
      delete box.mark;
      return {lane:box.lane,recoil:.72};
    }
    return {lane,target};
  }
  function driveBots(d,track,now,special,blocks=[]){
    if(!d.bots?.length)return;
    const target=Math.floor((min(now,d.until)-d.start)/100);
    if(d.tick>=target)return;
    const model=id=>d.grid?.[id]?.[3]??d.cars?.[id]??d.model;
    const group=d.bots.map((id,i)=>({id,i,q:R.setup(d.builds[id][d.stage||0],model(id))}));
    const skill=d.level;
    const contact=d.mode!=='Khinkal';
    const night=d.mode==='Outlaw'?N.plan(d,track):null;
    const wideGrid=night&&d.route<=1&&d.members.length>=3&&!d.ai[d.members[0]]&&!d.ai[d.members[1]];
    // At the bazaar hairpin the inner lane is shorter than a long van.
    // Merge on the approach, rather than overtaking on the inside apex.
    const hairpins=night&&track.turns.filter(t=>abs(t.delta)>2).map(t=>({
      m:t.s-7,end:t.s+9,open:-Math.sign(t.delta),kind:'turn'
    }));
    d.battle??={};
    while(d.tick<target){
      const stamp=d.start+(++d.tick)*100;
      if(stamp>d.until)break;
      for(const {id,i,q} of group){
        if(d.finish[id]||d.out?.[id]||d.tick<([8,5,2][skill]+i)||stamp-(d.recovery[id]||0)<track.freeze)continue;
        const {launch,mid,high}=q;
        const m=d.meters[id],[speed,side,targetLane=side]=d.ai[id];
        // Hold the separate grid corridors while the first driver packets
        // arrive. A missing front row must not send both bots to one verge.
        // Keep both outside lanes on the hotel straight. At the first
        // left the inside car can hold its line to the apex. The outside
        // driver needs an earlier gap to pass a queue at the turn-in.
        const hotelLine=d.route===0&&m<36&&d.tick<(side<0?72:42);
        const launching=wideGrid&&(d.tick<=47&&m<12||hotelLine)&&abs(side)>3.55&&!d.recovery[id];
        let lane=targetLane,road=[];
        let cap=[.67,.875,.998][skill]*(1-.009*i),straight=track.length-m;
        // No asphalt on the trophy stage. Leave room for loose ground under braking.
        if(track.offroad)cap*=.88;
        let limit=Infinity,inside=0;
        for(const turn of track.turns){
          const dist=turn.s-m;
          if(dist< -6)continue;
          straight=min(straight,dist);
          if(dist>60)break;
          // A lane change takes about 1.5 s. On a tight bend the inside
          // car sweeps a wider path than its width on a straight.
          if(night&&!inside&&abs(turn.delta)>1&&dist<max(12,speed*1.6))inside=Math.sign(turn.delta);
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
          const predicted=measured+speedAhead*drift;
          const gap=measured>0?predicted:min(0,predicted);
          if(gap< -26||gap>25)continue;
          const [x,z,a]=track.at(d.meters[other]);
          const [X,Z]=d.samples[other];
          const across=d.ai[other]?.[1]??((Z-z)*cos(a)-(X-x)*sin(a));
          if(gap>5&&!launching&&abs(side-across)<1.6)wake=.7;
          const otherV=speedAhead*min(1,(1.2-age)/.6);
          const [width,length]=R.size[q.model],[otherWidth,otherLength]=R.size[model(other)];
          // Along-track separation shrinks on the inside of a hairpin.
          // Reserve additional room there before queuing through a post.
          const extra=night?1.1+3.2*clamp((44-straight)/29,0,1):0;
          const buffer=max(4.85,(length+otherLength)/2000+.51)+extra;
          const span=max(2.055,(width+otherWidth)/2000+.15);
          const fresh=!npc&&!!sample[2]&&age<=.55&&stamp-sample[2]>=0&&
            stamp-(d.recovery[other]||0)>track.freeze+1300;
          road.push({id:other,human:!npc,fresh,gap,parallel:predicted,across,otherV,buffer,span,width:(width+otherWidth)/2000,aim:d.ai[other]?.[2]??across});
        }
        // Reserve both lanes until the rear bumper has cleared. A following
        // driver cannot slip into a slot that is about to close from behind.
        const blocksLane=(car,x,y=x)=>max(x,y)>=min(car.across,car.aim)-car.span&&min(x,y)<=max(car.across,car.aim)+car.span;
        // The car at the front of an opposing stream can be round a bend.
        // Reserve a lane for the entire marked stretch, not just the headlamp
        // currently visible, and leave room for the rear bumper on exit.
        const zone=night?.find(z=>m<=z.end+9&&m>=z.m-105)||
          hairpins?.find(z=>m<=z.end+9&&m>=z.m-80);
        const trap=zone||blocks.find(([s])=>m<s&&m>s-36);
        const edge=min(3.78,track.edge-1.2);
        const press=contact&&!zone&&!launching&&fight(d,id,i,m,speed,side,road,edge,straight,trap);
        if(launching)lane=side;
        else if(press)lane=press.lane;
        else if(!zone&&abs(side-lane)<.02){
          const sign=lane>0?1:-1;
          const inner=sign*1.55;
          const leader=road.find(c=>c.gap>0&&c.gap<15&&blocksLane(c,side));
          const clear=x=>!road.some(c=>{
            // Do not cut across a nearby rival on the way to the apex.
            if(inside*x>0&&inside*side<=0&&inside*c.across>0&&abs(c.gap)<c.buffer)return true;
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
        // Two rivals can stop together after a rub. Re-plan the whole
        // lane change while approaching, even if the previous move hasn't
        // finished yet. A slot on the far side of another car is not free.
        const queue=road.filter(c=>c.gap>0&&c.gap<max(13,speed*1.7)&&c.otherV<4.5);
        if(!launching&&!press&&!trap&&queue.some(c=>blocksLane(c,side,lane))){
          const openings=[side,-edge,edge,0,...queue.flatMap(c=>[c.across-c.span-.2,c.across+c.span+.2])];
          const free=x=>abs(x)<=edge&&!queue.some(c=>blocksLane(c,x))&&!road.some(c=>
            c.gap<max(6,speed*.68)&&c.gap> -c.buffer-max(0,c.otherV-speed)*.85&&
            blocksLane(c,side,x)&&(c.gap<c.buffer-.5||(!queue.includes(c)&&blocksLane(c,x))));
          lane=openings.filter(free).sort((a,b)=>abs(a-side)-abs(b-side))[0]??lane;
        }
        // If a faster human catches our rear bumper, carry part of the
        // momentum instead of mistaking the next packet for a wall ahead.
        // No positional corrections and no instant lane changes.
        let shove=0;
        const rear=road.find(c=>c.fresh&&c.otherV>speed+.4&&c.parallel<.1&&
          c.parallel> -c.buffer-.55&&abs(c.across-side)<c.width-.18);
        if(rear&&!press&&!zone){
          const free=x=>abs(x)<=edge&&!road.some(c=>c!==rear&&
            abs(c.gap)<c.buffer+2.5&&blocksLane(c,x,side));
          const dir=Math.sign(side-rear.across)||Math.sign(side)||1;
          lane=[dir,-dir].map(sign=>rear.across+sign*(rear.width+.36)).find(free)??lane;
          if(rear.parallel> -rear.buffer+.25)shove=min(3.2,(rear.otherV-speed)*.72);
        }
        let clearance=Infinity;
        if(zone){
          // A car already in the through lane has priority. If two bots
          // arrive abreast the merging driver brakes, then falls in behind.
          delete d.battle[id];
          const through=zone.open*1.65,room=max(0,zone.m-m-8);
          const merging=zone.open*side<1.25;
          const yielding=road.some(c=>c.gap> -5.75&&c.gap<c.buffer+.85&&
            abs(c.across-through)+.15<abs(side-through)&&abs(c.across-side)>c.width-.15&&
            blocksLane(c,side,through));
          lane=yielding?side:through;
          straight=0;
          const pace=(zone.kind==='block'?10.8:zone.kind==='ambush'?12:13.3)+2.4*skill;
          limit=min(limit,sqrt(pace*pace+room*q.brakes*1.28));
          if(merging&&room>0){
            const seconds=max(.1,(1.25-zone.open*side)/2.15);
            limit=min(limit,room/(seconds+.22),sqrt(room*q.brakes*1.35));
            clearance=room;
          }
          if(yielding)limit=min(limit,max(0,speed-q.brakes*.1));
        }
        for(const c of road){
          if(c.gap<=0||!blocksLane(c,side,lane)||press?.target===c)continue;
          // Let the flank car slow down progressively while yielding.
          // A steering intention is not yet a physical obstacle in its lane.
          if(night&&abs(c.across-side)>c.width+.04){
            limit=min(limit,abs(side-lane)<.02?speed:c.otherV);continue;
          }
          if(c.fresh&&c.otherV>5&&c.gap<c.buffer&&c.otherV>=speed-.25){
            limit=min(limit,c.otherV*.92);continue;
          }
          // A nearly parallel driver at our door is beside us, not a
          // stationary obstruction in front of us. Let the bodies separate.
          if(contact&&c.fresh&&c.otherV>5&&abs(side-c.across)>=c.width-.42&&
             c.gap<3.75&&abs(lane-c.across)>=abs(side-c.across)-.04)continue;
          // Allow matching the leader's speed at bumper distance. Keep the
          // stationary hard stop, with the extra buffer used for braking.
          const space=max(0,c.gap-c.buffer+min(.46,c.otherV*.1));
          // The extra approach buffer is a braking target, not a wall.
          // A pair travelling in convoy may already be inside it as a
          // curved lane merges. Only the physical bumper is a hard limit.
          // Reserve more stopping room for a human whose pose might be
          // delayed. Still allow the rear car to brake over the approach
          // buffer if a new packet puts the leader closer than expected.
          const hard=night?c.gap-(R.size[q.model][1]+R.size[model(c.id)][1])/2000-(c.human?1.8:.18):0;
          clearance=min(clearance,max(space,min(hard,speed*.05)));
          limit=min(limit,sqrt(c.otherV*c.otherV+space*11),space*2+c.otherV*.96);
        }
        if(straight>51&&speed>9&&limit>18&&d.tick>32+i*8)use(d,id,stamp,(d.fuel[id]?.used||0)+1);
        const boost=!!d.fuel[id]&&stamp-d.fuel[id].at<R.duration;
        const pull=speed<8?launch+(mid-launch)*speed/8:mid+(high-mid)*min(1,(speed-8)/11);
        // Use remaining engine headroom to contest a nearby position.
        // The governor, corner braking and nitro budget still apply.
        const hunt=contact&&skill&&!launching&&road.some(c=>c.fresh&&c.otherV>7&&c.gap>1.5&&c.gap<25);
        if(hunt)cap=min(1,cap+.115);
        const maxV=min(limit,R.top(q,wake,boost)*cap);
        const v=max(0,min(24.45,max(speed-q.brakes*.1,min(maxV,speed+.1*cap*(pull*R.pull(q,speed,boost)+.74*wake)))+shove-(press?.recoil||0)));
        const shift=min(.215,.119+.018*v);
        const lateral=side+max(-shift,min(shift,lane-side));
        const delta=min(clearance,(v+speed)*.05);
        const s=m+delta;
        d.ai[id]=[min(v,delta*20),lateral,lane];
        d.meters[id]=s;
        if(zone?.kind==='ambush')N.trigger(d,track,s,stamp);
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
