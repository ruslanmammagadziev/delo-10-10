// Distances in metres along the short side of the yard (u) and the
// entrance axis (v). No positions, clocks or appearance come from the DOM.
window.KubachiWeddingFloor=function(guests){
  const {sin,cos,atan2,hypot,PI,floor}=Math,angle=-64*PI/180,U=cos(angle),V=sin(angle);
  const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
  const phase=(x,n)=>(x%n+n)%n;
  const coords=(u,v)=>({x:-6-V*u+U*v,z:-1+U*u+V*v});
  const local=p=>[-V*(p.x+6)+U*(p.z+1),U*(p.x+6)+V*(p.z+1)];
  const face=(u,v)=>angle+atan2(u,v);
  const wrap=a=>atan2(sin(a),cos(a));
  const cast=guests.map(({name,look,profile,hero},i)=>({
    name,look,profile,hero,pid:'guest'+i,inside:0,car:-1,supportY:.454
  }));
  const steps=new Map();
  let lastBeat,occupied=false,resume=-Infinity;
  function walkTo(who,id,u,v,facing,dance,dt,snap){
    const old=steps.get(id);
    let speed=0;
    if(old&&!snap){
      const du=u-old.u,dv=v-old.v,dist=hypot(du,dv);
      const limit=dt*(dist>.4?2.35:1.96);
      if(dist>limit+.001){
        u=old.u+du*limit/dist;v=old.v+dv*limit/dist;
        if(dist>.28)dance=false;
      }
      speed=dt?Math.min(dist,limit)/dt:0;
      if(!dance&&dist>.005&&speed>.22)facing=face(du,dv);
      facing=old.a+wrap(facing-old.a)*(1-Math.exp(-dt*9));
    }
    const step={...who,...coords(u,v),u,v,a:facing,speed:dance?0:speed,action:dance?'dance':''};
    steps.set(id,step);
    return step;
  }
  // When a new partner steps out early, two people may be travelling
  // in opposite directions on the same radius. Steer towards the tangent
  // of their predicted crossing, leaving the stationary guest in place.
  function passBy(poses,old,dt,id,idle){
    const moving=[...poses].map(([q,to])=>{
      const from=old.get(id(q))||to;
      return {to,from,x:to.u-from.u,y:to.v-from.v};
    });
    const others=moving.concat(idle.map(([u,v])=>({from:{u,v},x:0,y:0})));
    for(const a of moving){
      const speed=hypot(a.x,a.y);
      if(speed<.0001)continue;
      let turn=0;
      for(const b of others){
        if(a===b)continue;
        const u=b.from.u-a.from.u,v=b.from.v-a.from.v,d=hypot(u,v);
        if(d>1.85||d<.001)continue;
        const x=a.x-b.x,y=a.y-b.y;
        if(x*u+y*v<=0)continue;
        const tangent=Math.asin(Math.min(1,(a.to.exchange&&b.to?.exchange ? .545 : .78)/d));
        const angle=atan2(x*v-y*u,x*u+y*v);
        if(Math.abs(angle)>=tangent)continue;
        const dodge=(angle<0?1:-1)*(tangent-Math.abs(angle))*1.13;
        if(Math.abs(dodge)>Math.abs(turn))turn=dodge;
      }
      if(!turn)continue;
      const dx=a.x*cos(turn)-a.y*sin(turn),dy=a.x*sin(turn)+a.y*cos(turn);
      const q=a.to;q.u=a.from.u+dx;q.v=a.from.v+dy;
      Object.assign(q,coords(q.u,q.v));
      if(q.action!=='dance')q.a=a.from.a+wrap(face(dx,dy)-a.from.a)*(1-Math.exp(-dt*9));
    }
  }
  function frame(beat,p,peers,dt){
    const snap=lastBeat==null||Math.abs(lastBeat-beat)>2||!dt;
    if(lastBeat>beat+2)resume=-Infinity;
    lastBeat=beat;
    const users=[p,...peers].filter(q=>!q.inside&&q.car<0&&hypot(q.x+6,q.z+1)<4.6);
    const id=q=>q.pid||p.me||'me';
    const dancers=users.filter(q=>q.action==='dance').sort((a,b)=>id(a)<id(b)?-1:id(a)>id(b)?1:0);
    const live=new Set(dancers.map(id)),pairs=[],used=new Set();
    for(const key of steps.keys())if(!key.startsWith('guest')&&!live.has(key))steps.delete(key);
    for(const a of dancers){
      if(used.has(a))continue;
      const mate=cast.find(q=>q.pid===a.duet&&!used.has(q))||
        dancers.find(q=>q!==a&&!used.has(q)&&(a.duet?q.duet===id(a)&&a.duet===id(q):!q.duet));
      pairs.push([a,mate]);used.add(a);if(mate)used.add(mate);
    }
    // Explicit invitations get first choice. Two people who press Dance
    // together still form a pair. Find a guest for each remaining soloist
    // in the same order on all clients, without claiming an invited guest.
    for(const pair of pairs){
      const [a,b]=pair;
      if(b||a.duet)continue;
      const offset=[0,1,3].includes(a.look)?0:1;
      const start=(a.dancePick||0)%3;
      for(let n=0;n<6;n++){
        const q=cast[(start+n)%3*2+(n<3?offset:1-offset)];
        if(q&&!used.has(q)){pair[1]=q;used.add(q);break}
      }
    }
    if(occupied&&!pairs.length)resume=Math.ceil(beat);
    occupied=!!pairs.length;
    // One pulse in the recording is .625 s. Only one side changes per
    // phrase. A shared clock also determines the pair on a late join.
    const counts=32,clock=Math.max(0,beat),slot=floor(clock/counts),elapsed=phase(clock,counts);
    const men=k=>2*phase(floor((k+1)/2),3),women=k=>1+2*phase(floor(k/2),3);
    const first=men(slot),second=women(slot);
    const round=floor((beat+1)/24),bar=phase(beat+1,24);
    const entrance=beat-resume,running=!occupied&&entrance>=0,active=running;
    const switchAt=elapsed>counts/2?slot+1:slot;
    const time=clock-switchAt*counts,changeMan=switchAt%2===1;
    const index=changeMan?men:women;
    const incoming=index(switchAt),departing=index(switchAt-1),sign=changeMan?-1:1;
    const changing=running&&switchAt>0&&time>=-4.8&&time<5.8&&entrance>4;
    const wide=changing?ease((time+4.8)/1.8)*(1-ease((time-3.2)/2.6)):0;
    const pause=changing?ease((time+3.65)/2.2)*(1-ease((time-1.1)/2.4)):0;
    // Leave room for people who have stopped in the middle of the circle.
    const idle=users.filter(q=>!dancers.includes(q)).map(local);
    const viewer=idle.find(([u,v])=>hypot(u,v)<1.93||Math.abs(u)<2.67&&Math.abs(v)<.96);
    // The two shoulder positions both need clearance. Score the whole
    // lane, including the waiting spot behind the current partner.
    const clearance=v=>idle.reduce((d,[x,y])=>Math.min(d,hypot(Math.max(0,Math.abs(x)-2.18),y-v)),3);
    const lane=viewer?(clearance(1.46)>=clearance(-1.46)?1.46:-1.46):0;
    const poses=new Map(),old=new Map(steps);
    const put=(q,...args)=>{
      const key=id(q);
      if(!steps.has(key)&&!snap){
        const [u,v]=local(q);
        old.set(key,{u,v,a:q.a});steps.set(key,old.get(key));
      }
      poses.set(q,walkTo(q,key,...args,dt,snap));
    };
    // Pairs follow different curves and trade the lead every four counts.
    // The feet and hands still play the original two 14-joint Lezginka takes.
    function duet(a,b,t,style,midU=0,midV=0,compact=false,pause=0){
      const turn=(style%2?-1:1)*(.69*sin(t*PI/6)+.127*sin(t*PI/2));
      const radius=(compact?.91:1.12)+.127*sin(t*PI/2);
      const u=radius*cos(turn)*(1-pause)+1.12*pause,v=radius*sin(turn)*(1-pause);
      const side=cast.indexOf(b);
      const left=side>=0?(side%2?-1:1):(local(a)[0]<=0?-1:1);
      if(!b){put(a,midU+.52*sin(t*PI/6),midV+.23*cos(t*PI/3),face(.66*sin(t*PI/3),-1),true);return}
      for(const [q,s] of [[a,left],[b,-left]]){
        const enter=changing&&q===cast[incoming]&&time>=0 ? .61*(1-ease((time-.34)/1.54)):0;
        put(q,midU+s*(u+enter),midV+s*v,face(-s*u,-s*v),true);
        const pose=poses.get(q),woman=[0,1,3].includes(q.look);
        // Anchor each supporting foot around the middle of the beat.
        // In the last phrase one partner turns, then the other answers.
        const count=t%1,contact=(.5-count)*Math.sin(count*PI);
        const radial=.127*PI/2*cos(t*PI/2);
        const angular=(style%2?-1:1)*PI*(.69/6*cos(t*PI/6)+.127/2*cos(t*PI/2));
        pose.plant=[-radial*contact,radius*angular*contact];
        const release=ease((t-(woman?6:8.6))/(woman?2.45:2.15));
        const mid=phase(clock-t+(woman?7.22:9.67),counts);
        const clear=occupied||Math.min(mid,counts-mid)>3.5;
        pose.spin=clear?(woman?1:-1)*PI*2*release:0;
        pose.accent=clear?sin(PI*release):0;

      }
    }
    pairs.forEach(([a,b],i)=>{
      const n=pairs.length,side=i%2?1:-1;
      duet(a,b,phase(beat,12),i,n===1?0:side*1.66,n<3?0:i<2?-1.38:1.38,n>1);
    });
    const home=i=>{
      const line=[0,-1.54,1.54][floor(i/2)];
      return [(i%2?1:-1)*(3.99-.25*Math.abs(line)),line];
    };
    if(running){
      duet(cast[first],cast[second],phase(clock,12),0,0,lane,false,pause);
      // Approach from behind on the same side as the person being
      // replaced. The outgoing dancer leaves on a separate curved path.
      if(changing){
        const pick=time<0?incoming:departing;
        const [u,v]=home(pick);
        const along=sign*1.12,behind=sign*1.73;
        if(time<0){
          const k=ease((time+4.8)/3.72);
          put(cast[pick],u+(behind-u)*k,v+(lane-v)*k,face(-sign,0),false);
        }else{
          const k=ease(time/4.78),clear=ease(time/1.61);
          const exit=v<0?-1:1;
          put(cast[pick],along+(u-along)*k,lane+(v-lane)*k+exit*1.06*clear*(1-k),face(-sign,-v),false);
        }
        const fresh=poses.get(cast[incoming]),prior=poses.get(cast[departing]);
        const reach=ease((time+1.38)/.82)*(1-ease((time+.28)/.63));
        const nod=ease((time+.8)/.51)*(1-ease((time-.04)/.78));
        if(reach&&hypot(fresh.u-prior.u,fresh.v-prior.v)<.87){
          fresh.tap={to:prior.pid,amount:reach,side:-sign};
          prior.acknowledge=-sign*nod;
        }
        fresh.exchange=prior.exchange=true;
      }
    }
    cast.forEach((q,i)=>{
      if(poses.has(q))return;
      const [u,v]=home(i);
      put(q,u,v,face(-u,-v),false);
    });
    if(!snap)passBy(poses,old,dt,id,idle);
    // Maintain the last few centimetres of clearance even when two
    // people are both diverted by the same spectator.
    const bodies=[...poses.values()];
    const anchors=idle.map(([u,v])=>({u,v,fixed:true}));
    for(let n=0;n<3;n++){
      let solved=true;
      for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length+anchors.length;j++){
        const a=bodies[i],b=bodies[j]||anchors[j-bodies.length];
        const u=b.u-a.u,v=b.v-a.v,d=hypot(u,v);
        const gap=b.fixed ? .556 : .538;
        if(d>=gap-.0001)continue;
        const du=d>.0001?u/d:1,dv=d>.0001?v/d:0;
        const shift=(gap-d)*(b.fixed?1:.5);
        a.u-=du*shift;a.v-=dv*shift;
        if(!b.fixed){b.u+=du*shift;b.v+=dv*shift}
        solved=false;
      }
      if(solved)break;
      for(const a of bodies)Object.assign(a,coords(a.u,a.v));
    }
    for(const q of cast){
      const pose=poses.get(q),reaction=old.get(q.pid)?.bump;
      if(!snap&&reaction&&pose.action!=='dance'&&(reaction.age+=dt)<1){
        pose.bump=reaction;
        const k=.14*Math.sin(PI*reaction.age)*reaction.force;
        const du=k*(-V*reaction.vx+U*reaction.vz),dv=k*(U*reaction.vx+V*reaction.vz);
        if(hypot(pose.u+du,pose.v+dv)<4.23)Object.assign(pose,coords(pose.u+du,pose.v+dv));
      }
    }
    const joke=window.KubachiJoke?.(beat,p,peers);
    const gag=phase(round,4);
    const reaction=joke?.63+.37*ease((joke.age-12)/2):.27+.73*Math.max(ease((bar-15)/2)*(1-ease((bar-22)/2)),changing?ease((time+.64)/.72)*(1-ease((time-1)/2)):0);
    const eyes=occupied?pairs.flat().filter(Boolean).map(q=>poses.get(q)):
      [poses.get(cast[first]),poses.get(cast[second])];
    return {poses,cast:cast.map(q=>poses.get(q)),joke,bar,entrance,eyes,gag,round,active,running,first,second,wide,
      change:changing?{incoming,departing,time}:null,
      reaction,occupied,viewer,partner:pairs.find(pair=>pair.includes(p))?.find(q=>q!==p)};
  }
  return {frame,coords,face,cast};
};
