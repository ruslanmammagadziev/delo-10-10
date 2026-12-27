// Render the confirmed trip on the driver's clock. Good links keep the
// low-latency prediction. For a jittery uplink we can afford to show the
// actual bend a little later, instead of guessing a second of steering.
// This never rewrites the server seat, door position or physics state.
window.KubachiRideView=function(){
  const {abs,max,min,hypot,cos,sin,atan2,exp}=Math;
  const mix=(a,b,k)=>a+(b-a)*k;
  const delta=(b,a)=>atan2(sin(b-a),cos(b-a));
  const clip=(v,lo,hi)=>min(hi,max(lo,v));
  let session;
  function sample(s,u){
    const p=u.to,t=p.seq;
    if(!t||t<=s.last)return;
    const previous=s.last;
    s.last=t;
    if(!u.quick){
      const interval=previous?(t-previous)*.001:0;
      const span=min(1.6,u.captureAge+min(.46,u.run?interval:.12));
      s.gaps.push(span);
      if(s.gaps.length>22)s.gaps.shift();
      const sorted=s.gaps.slice().sort((a,b)=>a-b);
      const target=sorted[Math.floor((sorted.length-1)*.9)];
      if(target>.67||target>.36&&abs(u.v)>11||u.captureAge>.57&&s.gaps.length>4)s.buffer=true;
      if(target<(abs(u.v)>11?.30:.53)&&sorted.length>10)s.buffer=false;
      s.target=s.buffer?min(1.37,max(.32,target*.86+.025)):0;
    }else{
      s.gaps.length=0;s.buffer=false;s.target=0;
    }
    const actual={t,x:p.x,z:p.z,a:p.a,v:u.v,side:u.slide,turn:p.directTurn??p.cabin?.[0]??0,
      wheel:p.directWheel??p.cabin?.[1]??0,lift:p.flight?.[0]||0};
    // Each packet repairs holes in the preceding segment, even when
    // packets in between got lost. Never add history from an older car.
    if(!u.quick&&p.ridePath?.length){
      const first=t-p.ridePath[0][0];
      while(s.path.length&&s.path.at(-1).t>=first-12)s.path.pop();
    }
    for(const [age,x,z,a,v,side,turn,wheel,lift] of !u.quick&&p.ridePath||[]){
      if(t-age<=(s.path.at(-1)?.t||0)+12)continue;
      s.path.push({t:t-age,x,z,a,v,side,turn,wheel,lift});
    }
    s.path.push(actual);
    s.scenes.push({t,pose:p});
    while(s.path.length>2&&s.path[1].t<t-2850)s.path.shift();
    while(s.scenes.length>2&&s.scenes[1].t<t-2850)s.scenes.shift();
  }
  // Cubic tangents match signed wheel travel through reverse and drift.
  // Bound them at a sudden stop so a collision cannot bend the trace
  // through a wall. Use ordinary linear interpolation across a long gap.
  function curve(x,y,v,w,k,dt){
    if(dt>.28)return mix(x,y,k);
    const d=y-x,cap=abs(d)*2.2;
    const m=clip(v*dt,-cap,cap),n=clip(w*dt,-cap,cap);
    return mix(x,y,k)+k*(1-k)*((1-k)*(m-d)-k*(n-d));
  }
  function at(path,time){
    let j=1;
    while(j<path.length-1&&path[j].t<time)j++;
    const r=path[j],l=path[j-1],dt=(r.t-l.t)*.001;
    if(time>=r.t){
      const h=max(0,(time-r.t)*.001);
      // Only coast across a short hole. Never simulate a whole disconnect.
      const cruise=abs(r.turn)<.12&&abs(r.v-l.v)<.35&&abs(delta(r.a,l.a))<.025&&abs(r.side)<.5;
      const horizon=cruise?.93:.455;
      const remain=exp(-max(0,h-horizon)/.455);
      const lead=min(h,horizon)+.455*(1-remain);
      const v=r.v*remain;
      const turn=clip(delta(r.a,l.a)/max(.03,dt),-1.4,1.4)*min(lead,.34);
      const a=r.a+turn*.5;
      return {...r,x:r.x+lead*(r.v*cos(a)-r.side*sin(a)),z:r.z+lead*(r.v*sin(a)+r.side*cos(a)),a:r.a+turn,v};
    }
    const k=clip((time-l.t)/(r.t-l.t),0,1);
    return {
      x:curve(l.x,r.x,cos(l.a)*l.v-sin(l.a)*l.side,cos(r.a)*r.v-sin(r.a)*r.side,k,dt),
      z:curve(l.z,r.z,sin(l.a)*l.v+cos(l.a)*l.side,sin(r.a)*r.v+cos(r.a)*r.side,k,dt),
      a:l.a+delta(r.a,l.a)*k,v:mix(l.v,r.v,k),side:mix(l.side,r.side,k),
      turn:mix(l.turn,r.turn,k),wheel:mix(l.wheel,r.wheel,k),lift:mix(l.lift,r.lift,k)
    };
  }
  return function present(peers,p,dt){
    const u=p.ride&&peers.find(q=>q.pid===p.ride);
    if(!u?.cabinMotion||!u.to?.seq||u.stale||u.car<0||u.ride||u.inside){
      if(u?.stale&&session?.filter&&session.motion===u.cabinMotion){
        const {x,z,a}=session.filter;
        u.x=x;u.z=z;u.a=a;
      }
      session=null;return peers;
    }
    if(session?.motion!==u.cabinMotion||session.vehicle!==u.vehicle||u.to.seq-session.last>2500){
      session={motion:u.cabinMotion,vehicle:u.vehicle,last:0,path:[],scenes:[],gaps:[],target:0};
    }
    const s=session;
    sample(s,u);
    if(s.path.length<2)return peers;
    const wall=u.to.seq+u.sampleAge*1000;
    // A background tab can resume with a 77 ms simulation tick after
    // several seconds away. Start a new display clock from this packet.
    if(s.now!=null&&wall-s.now>1300){
      s.now=wall;s.time=s.filter=s.limit=s.rate=null;
    }
    const prior=s.now==null?wall:s.now+dt*1000;
    const now=s.now=prior+clip((wall-prior)*dt*2.4,-dt*80,dt*80);
    if(u.quick&&u.sampleAge-u.captureAge>(u.run ? .26 : .48)){
      s.buffer=true;s.target=max(s.target,min(1.32,u.sampleAge+.18));
    }
    if(p.rideInstant)s.target=0;
    if(!s.target&&s.time==null)return peers;
    if(s.time==null){
      // A parked car can fill the queue without delaying the departure
      // animation. While moving slow the clock gently, never run backwards.
      s.time=now-dt*1000-(!u.quick&&!u.run&&abs(u.speed)<.15?s.target*1000:0);
    }
    const goal=now-s.target*1000;
    const error=(goal-s.time)*.001-dt;
    const target=1+clip(error*2.9,u.quick?-.62:-.26,.23);
    const rate=s.rate=mix(s.rate??1,target,1-exp(-dt*7));
    s.time+=dt*rate*1000;
    if(!s.target&&now-s.time<20&&(!s.filter||
      hypot(u.x-s.filter.x-dt*u.cabinMotion.vx,u.z-s.filter.z-dt*u.cabinMotion.vz)<dt*dt*19&&
      abs(delta(u.a,s.filter.a)-dt*u.cabinMotion.omega)<dt*.12&&abs(u.speed-s.filter.speed)<=dt*18)){
      s.time=s.filter=s.limit=s.rate=null;return peers;
    }
    const lag=max(0,(now-s.time)*.001);
    const q=at(s.path,s.time);
    // Cross-fade during a channel change rather than jumping an entire
    // network round trip. Keep seat, passengers and driver as one object.
    const blend=clip((lag-.015)/max(.12,s.limit||.12),0,1);
    if(s.limit==null)s.limit=max(.15,s.target*.19);
    const w=blend*blend*(3-2*blend);
    const car={...u,viewDelay:lag,x:mix(u.x,q.x,w),z:mix(u.z,q.z,w),a:u.a+delta(q.a,u.a)*w,
      speed:mix(u.speed,q.v,w),sway:mix(u.sway||0,q.side,w),lift:mix(u.lift||0,q.lift,w),
      turn:mix(u.turn||0,q.turn,w),wheelAngle:mix(u.wheelAngle||0,q.wheel,w)};
    // Keep individual packet arrival times out of screen acceleration.
    // Use the recorded velocity as the tangent, with a bounded correction.
    const body=s.filter??={x:u.x-dt*u.cabinMotion.vx,z:u.z-dt*u.cabinMotion.vz,vx:u.cabinMotion.vx,vz:u.cabinMotion.vz,a:u.a-dt*u.cabinMotion.omega,omega:u.cabinMotion.omega};
    const vx=mix(u.cabinMotion.vx,rate*(cos(q.a)*q.v-sin(q.a)*q.side),w);
    const vz=mix(u.cabinMotion.vz,rate*(sin(q.a)*q.v+cos(q.a)*q.side),w);
    const ex=car.x-body.x-vx*dt,ez=car.z-body.z-vz*dt;
    const gain=min(7,(5+abs(car.speed)*.32)/(hypot(ex,ez)||1));
    const ax=vx+gain*ex-body.vx,az=vz+gain*ez-body.vz;
    const ease=min(1-exp(-dt*16),dt*(18+min(30,hypot(ex,ez)*12))/(hypot(ax,az)||1));
    const strike=u.to.cabin?.[15];
    if(abs(q.v)<1&&abs(body.speed)>1.5&&strike&&body.impact!==strike&&abs(u.to.at-strike)<1800){
      body.impact=strike;body.vx=vx;body.vz=vz;body.speed=car.speed;
    }else{body.vx+=ax*ease;body.vz+=az*ease;}
    const along=body.vx*cos(car.a)+body.vz*sin(car.a),minV=car.speed*(u.quick&&u.sampleAge>.2 ? .28 : .12);
    if(abs(car.speed)>1.7&&car.speed*(along-minV)<0){
      const d=clip(minV-along,-dt*70,dt*70);
      body.vx+=cos(car.a)*d;body.vz+=sin(car.a)*d;
    }
    body.x+=body.vx*dt;body.z+=body.vz*dt;
    const spin=clip(delta(car.a,body.a)*20,-2.6,2.6);
    body.omega+=clip(spin-body.omega,-dt*24,dt*24);
    body.a+=body.omega*dt;
    car.x=body.x;car.z=body.z;car.a=body.a;
    if(!s.target&&lag<.16){
      const k=clip((.16-lag)/.13,0,1),ease=k*k*(3-2*k);
      const w=1-exp(-dt*12*ease*clip(1.2-2.8*hypot(car.x-u.x,car.z-u.z)-.32*hypot(body.vx-u.cabinMotion.vx,body.vz-u.cabinMotion.vz),0,1));
      body.x=car.x=mix(car.x,u.x,w);body.z=car.z=mix(car.z,u.z,w);body.a=car.a=car.a+delta(u.a,car.a)*w;
      body.vx=mix(body.vx,u.cabinMotion.vx,w);body.vz=mix(body.vz,u.cabinMotion.vz,w);
    }
    // Speed and damage will be read from the same scene as the car.
    let i=0;
    while(i+1<s.scenes.length&&s.scenes[i+1].t<=s.time)i++;
    const f=s.scenes[i],g=s.scenes[i+1];
    if(f.pose.cabin&&f.pose.street&&w>.5){
      car.sceneAge=max(0,(s.time-f.t)*.001);
      car.cabin=f.pose.cabin;car.street=f.pose.street;
      car.sceneNext=g?.pose.street;car.sceneStep=g?(s.time-f.t)/(g.t-f.t):0;
      const c=car.cabin,h=g?.pose.cabin||c;
      const k=clip(car.sceneStep,0,1);
      for(const [j,key] of ['heave','roadPitch','roadRoll','nod','lean','dip','bank','pitchKick'].entries())
        car[key]=mix(c[j+2],h[j+2],k);
      car.throttle=mix(c[14],h[14],k);
      car.drifting=!!c[10];car.hover=!!c[11];car.wanted=c[12];car.hour=c[13];
      for(const key of ['damage','scars','flatMask','hornAt','disabled','patrol'])car[key]=f.pose[key];
    }
    // Do not jump several gears as the two transports cross-fade.
    // Preserve an actual impulse from the driver, including a rebound.
    const hit=car.cabin?.[15],limit=dt*18;
    if(body.speed!=null&&!(hit&&hit!==body.hit))
      car.speed=body.speed+clip(car.speed-body.speed,-limit,limit);
    body.hit=hit;body.speed=car.speed;
    car.travelSpeed=abs(car.speed);
    for(let j=0;j<peers.length;j++){
      if(peers[j]===u)peers[j]=car;
      else if(peers[j].ride===p.ride)peers[j]={...peers[j],x:car.x,z:car.z,a:car.a};
    }
    return peers;
  };
};
