// A passenger looks around the driver's rendered vehicle. Never assign this
// local eye or its inertia to the network pose, chassis or steering inputs.
window.KubachiRideCabin=(()=>{
  const {min,max,sin,cos,abs,atan2,exp}=Math;
  const clamp=(n,lo,hi)=>max(lo,min(hi,n));
  function toggle(cam,p,id){
    cam.driver=!cam.driver;cam.show=false;cam.carArm=null;
    cam.yaw=p.a;cam.pitch=.015;
    cam.cabin=cam.driver?{id,ride:p.ride,yaw:-.80,pitch:.20,pan:0,tilt:0}:null;
  }
  function drag(cam,dx,dy){
    const c=cam.cabin;if(!c)return;
    const gain=clamp(2.48/(window.innerWidth||640),.0038,.0076);
    c.pan=clamp(c.pan-dx*gain,-1.92,2.52);
    c.tilt=clamp(c.tilt+dy*gain*.73,-.69,.75);
  }
  function seat(cam,driver){
    const s=cam.cabin;
    if(!s||s.ride!==driver.pid)return null;
    const i=driver.passengers?.findIndex(u=>u?.pid===s.id)??-1;
    return {i:max(0,i),s};
  }
  function view(camera,p,shell,x,y,z,info,dt){
    const {s,i}=info;
    const rear=i>0,portrait=clamp((1.12-camera.aspect)*1.6,0,1);
    const base=rear?(i===1?.16:-.16):-.96+.28*portrait;
    const fresh=s.slot!==i||s.car!==p.car;
    const smooth=(key,to,rate)=>{
      const h=clamp(dt||0,0,.1);
      return s[key]=(fresh||s[key]==null)?to:s[key]+(to-s[key])*(1-exp(-h*rate));
    };
    // The high bolsters in the sport buckets block the view straight
    // over a shoulder. Stop before the lens touches a restraint.
    const left=!rear&&p.car>=10?-2.02:-2.36;
    const yaw=smooth('yaw',clamp(base+s.pan,left,1.79),20);
    const pitch=smooth('pitch',clamp((rear?.10:.189+.045*portrait)+s.tilt,-.52,.96),20);
    // Keep eyes inside the cabin during lurches. Only a few cm of neck
    // motion in body space. Dampen high-frequency pitch without letting the
    // dashboard slide away from the eye on steep descents.
    const delta=atan2(sin(p.a-(s.previous??p.a)),cos(p.a-(s.previous??p.a)));
    const rate=smooth('rate',fresh||!dt?0:clamp(delta/dt,-1.6,1.6),7);
    const ax=smooth('ax',fresh||!dt?0:clamp(((p.speed||0)-s.speed)/dt,-10,8),8);
    const bank=smooth('bank',clamp(p.chassis?.roll??p.roadRoll??0,-.52,.52),7.2);
    const tilt=(p.chassis?.pitch??p.roadPitch??0)+(p.chassis?.nod||0);
    const compensation=clamp(smooth('grade',tilt,9)-tilt,-.08,.08)*.67;
    const dx=x-.003*ax+.046*cos(yaw)+.049*sin(pitch),dz=z+.046*sin(yaw)-.019*rate;
    const angle=yaw+.03*rate,look=pitch-compensation*cos(yaw);
    shell.updateWorldMatrix(true,false);
    camera.position.set(dx,y-abs(rate)*.009,dz).applyMatrix4(shell.matrixWorld);
    const target=s.point??=camera.position.clone();
    target.set(dx+cos(angle)*cos(look),y-abs(rate)*.009-sin(look),dz+sin(angle)*cos(look)).applyMatrix4(shell.matrixWorld);
    camera.lookAt(target);
    camera.rotateZ(.24*bank*cos(angle)-.016*rate);
    // Cap horizontal field of view on wide screens. A constant vertical
    // field would stretch the driver's head at the left edge.
    camera.fov=min(72+21*portrait,360/Math.PI*Math.atan(1.46/camera.aspect));
    camera.updateProjectionMatrix();
    s.slot=i;s.car=p.car;s.previous=p.a;s.speed=p.speed||0;
  }
  return {toggle,drag,seat,view};
})();

// Render the confirmed trip on the driver's clock. Good links keep the
// low-latency prediction. For a jittery uplink we can afford to show the
// actual bend a little later, instead of guessing a second of steering.
// This never rewrites the server seat, door position or physics state.
window.KubachiRideView=function(world){
  const {abs,max,min,hypot,cos,sin,atan2,exp}=Math;
  const mix=(a,b,k)=>a+(b-a)*k;
  const delta=(b,a)=>atan2(sin(b-a),cos(b-a));
  const clip=(v,lo,hi)=>min(hi,max(lo,v));
  let session;
  // A conservative replay is safer near an obstacle or a sharp turn.
  // Only borrow time from the buffer if we can sweep the projected car
  // through loaded collision geometry, clear of the reported traffic.
  function clearRun(u,horizon){
    if(!world||!u.driveCue||abs(u.turnRate)>.85||abs(u.slide)>1.6||u.hover||u.lift>.1)return false;
    const p=u.to,dir=Math.sign(u.v)||1,dx=dir*cos(p.a),dz=dir*sin(p.a);
    const reach=min(28,2+abs(u.v)*clip(horizon+.2,.4,1.4));
    for(const [,x,z,,model,speed] of p.street||[]){
      const fx=x-p.x,fz=z-p.z,ahead=dx*fx+dz*fz;
      if(ahead>0&&ahead<reach+5+abs(speed)*.4&&abs(dx*fz-dz*fx)<(model>=0?3.35:2.5))return false;
    }
    const probe={...u,x:p.x,z:p.z};
    for(let d=1;d<reach;d+=1.35){
      const a=p.a+.5*(u.turnRate||0)*d/max(abs(u.v),3);
      const x=p.x+dir*d*cos(a),z=p.z+dir*d*sin(a);
      probe.a=2*a-p.a;
      if(!world.ready(x,z)||!world.pass(probe,x,z))return false;
      probe.x=x;probe.z=z;
    }
    return true;
  }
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
      // A long render frame on a good link inflates the packet interval.
      // Require evidence of actual network delay before delaying the view.
      s.ages.push(u.captureAge);
      if(s.ages.length>14)s.ages.shift();
      // With a local collision mesh we can keep a live camera on
      // ordinary mobile links. Without one, allow less speculation.
      const budget=world?.ready(p.x,p.z) ? .265 : .184;
      const late=s.ages.filter(v=>v>budget).length;
      if(target>.32){
        if(!clearRun(u,target)){s.risk=t+470;s.clear=false}
        else s.clear=t>(s.risk||0);
      }
      const tight=s.clear;
      // Two newer server observations establish the new cadence. Never
      // extend the failover window across a steady sequence of fresh poses.
      s.confirmed=tight&&u.captureAge<1.15&&!u.driveCue?.[0]?(s.confirmed||0)+1:0;
      if(late>=3&&(target>.64||!tight&&target>.36&&abs(u.v)>11||u.captureAge>.57))s.buffer=true;
      if(late<2&&s.ages.length===14)s.buffer=false;
      if(target<(!tight&&abs(u.v)>11?.30:.52)&&sorted.length>10)s.buffer=false;
      const fraction=clip((target-.81)/.38,0,1);
      const wait=tight?max(.028,(target-.692)*(.36+.32*fraction)):max(.32,target*.86+.025);
      s.target=s.buffer?min(1.37,wait):0;
    }else{
      s.lastQuick=t;s.confirmed=0;s.gaps.length=s.ages.length=0;s.buffer=false;s.target=0;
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
  function at(path,time,u){
    let j=1;
    while(j<path.length-1&&path[j].t<time)j++;
    const r=path[j],l=path[j-1],dt=(r.t-l.t)*.001;
    if(time>=r.t){
      if(!u.to.run)return {...r,v:0,side:0};
      const h=max(0,(time-r.t)*.001);
      // Only coast across a short hole. Never simulate a whole disconnect.
      const cruise=abs(r.turn)<.12&&abs(r.side)<.5;
      const decel=u.to.run?clip(u.accel||0,-14,6):0;
      const brake=decel*r.v<0;
      const horizon=cruise?.98:.68;
      const remain=exp(-max(0,h-horizon)/.47);
      const lead=min(h,horizon)+.47*(1-remain),g=min(lead,brake?abs(r.v/decel):.58);
      const v=(r.v+decel*g)*remain;
      const run=r.v*lead+decel*g*(lead-.5*g);
      const turn=clip(u.turnRate??delta(r.a,l.a)/max(.03,dt),-1.8,1.8)*min(lead,.64);
      const a=r.a+turn*.5,f=abs(turn)<.001?1:sin(turn*.5)/(turn*.5);
      return {...r,x:r.x+run*f*cos(a)-lead*r.side*sin(a),z:r.z+run*f*sin(a)+lead*r.side*cos(a),a:r.a+turn,v};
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
      session={motion:u.cabinMotion,vehicle:u.vehicle,last:0,path:[],scenes:[],gaps:[],ages:[],target:0};
    }
    const s=session;
    sample(s,u);
    if(s.path.length<2)return peers;
    const wall=u.to.seq+u.sampleAge*1000;
    // A background tab can resume with a 77 ms simulation tick after
    // several seconds away. Start a new display clock from this packet.
    if(s.now!=null&&wall-s.now>1300){
      s.now=wall;s.time=s.filter=s.limit=s.rate=s.liveSpeed=null;
    }
    const prior=s.now==null||s.time==null?wall:s.now+dt*1000;
    const now=s.now=prior+clip((wall-prior)*dt*2.4,-dt*80,dt*80);
    if(u.quick&&u.sampleAge-u.captureAge>(u.run ? .255 : .48)){
      s.buffer=true;s.target=max(s.target,min(.88,u.sampleAge*.71));
    }
    // A single HTTP sample just after the last RTC frame can be followed
    // by silence. Do not wait for a full window of late samples to guard
    // the first missing brake, even on an otherwise excellent connection.
    const silent=u.sampleAge-u.captureAge;
    // A fresh, accelerating pose on an unobstructed straight is evidence
    // of progress even when consecutive packets use different routes.
    const pulling=u.accel*u.v>0&&abs(u.accel)>.4&&abs(u.driveCue?.[3])>.4&&!u.driveCue?.[0]&&
      (u.quick||s.clear)&&u.sampleAge<.62;
    const switching=now-s.lastQuick<2200&&s.confirmed<2&&silent>.19&&!pulling;
    if(!u.quick&&u.run&&switching&&u.sampleAge>.34&&u.driveCue&&abs(u.v)>5)
      s.target=max(s.target,min(.32,(u.sampleAge-.25)*.6));
    // Do not carry a pre-boarding gap through the first seconds of motion.
    if(u.run||abs(u.speed)>.15)s.started=true;
    if(!s.started&&world?.ready(u.x,u.z))s.target=min(.16,s.target);
    if(p.rideInstant)s.target=0;
    if(!s.target&&s.time==null){
      // No replay clock yet. Do not accumulate time lost to clamped GPU
      // frames on startup and silently spend it during the next slowdown.
      s.now=wall;s.liveSpeed=u.speed;
      return peers;
    }
    if(s.time==null){
      // A parked car can fill the queue without delaying the departure
      // animation. While moving slow the clock gently, never run backwards.
      s.time=now-dt*1000-(!u.quick&&!u.run&&abs(u.speed)<.15?s.target*1000:0);
    }
    const goal=now-s.target*1000;
    const error=(goal-s.time)*.001-dt;
    const target=1+clip(error*2.9,u.quick?-.27:-.24,.135);
    const rate=s.rate=mix(s.rate??1,target,1-exp(-dt*7));
    s.time+=dt*rate*1000;
    // The render filter can have settled before the live predictor.
    // Hand it back the closer solution at rest so the old trajectory
    // can't pull the camera forward again after a delayed crash.
    if(s.filter&&!u.to.run&&abs(u.v)<.2&&abs(u.speed)<.2&&abs(s.filter.speed)<.2&&
       hypot(u.x-u.to.x,u.z-u.to.z)>hypot(s.filter.x-u.to.x,s.filter.z-u.to.z)+.20){
      u.x=s.filter.x;u.z=s.filter.z;
      u.cabinMotion.vx=s.filter.vx;u.cabinMotion.vz=s.filter.vz;
    }
    if(!s.target&&now-s.time<20&&(!s.filter||
      hypot(u.x-s.filter.x-dt*u.cabinMotion.vx,u.z-s.filter.z-dt*u.cabinMotion.vz)<dt*dt*19&&
      abs(delta(u.a,s.filter.a)-dt*u.cabinMotion.omega)<dt*.12&&abs(u.speed-s.filter.speed)<=dt*18)){
      s.time=s.filter=s.limit=s.rate=null;s.liveSpeed=u.speed;return peers;
    }
    const lag=max(0,(now-s.time)*.001);
    const q=at(s.path,s.time,u);
    // Cross-fade during a channel change rather than jumping an entire
    // network round trip. Keep seat, passengers and driver as one object.
    const blend=clip((lag-.015)/max(.065,s.limit||.065),0,1);
    if(s.limit==null)s.limit=max(.065,s.target*.16);
    const w=blend*blend*(3-2*blend);
    const car={...u,viewDelay:lag,x:mix(u.x,q.x,w),z:mix(u.z,q.z,w),a:u.a+delta(q.a,u.a)*w,
      speed:mix(u.speed,q.v,w),sway:mix(u.sway||0,q.side,w),lift:mix(u.lift||0,q.lift,w),
      turn:mix(u.turn||0,q.turn,w),wheelAngle:mix(u.wheelAngle||0,q.wheel,w)};
    // Keep individual packet arrival times out of screen acceleration.
    // Use the recorded velocity as the tangent, with a bounded correction.
    // Carry the previous live speed over the first buffered frame.
    // Starting at the newly arrived speed would bypass the HUD limiter.
    const body=s.filter??={speed:s.liveSpeed,x:u.x-dt*u.cabinMotion.vx,z:u.z-dt*u.cabinMotion.vz,vx:u.cabinMotion.vx,vz:u.cabinMotion.vz,a:u.a-dt*u.cabinMotion.omega,omega:u.cabinMotion.omega};
    const vx=mix(u.cabinMotion.vx,rate*(cos(q.a)*q.v-sin(q.a)*q.side),w);
    const vz=mix(u.cabinMotion.vz,rate*(sin(q.a)*q.v+cos(q.a)*q.side),w);
    const ex=car.x-body.x-vx*dt,ez=car.z-body.z-vz*dt;
    const parked=abs(u.v)<.2&&abs(car.speed)<.2&&!u.to.run;
    const settleRate=min(7.4,.28/dt);
    const gap=hypot(ex,ez),correction=parked&&gap>1.5?settleRate:2.15;
    const boost=u.quick&&abs(u.v)>8&&gap>1.5?2:u.quick&&abs(u.v)<5&&abs(car.speed)<6?3.1:0;
    const gain=min(5.4,(correction+boost+abs(car.speed)*.14)/(gap||1));
    const prevVX=body.vx,prevVZ=body.vz;
    const ax=vx+gain*ex-body.vx,az=vz+gain*ez-body.vz;
    const catching=now-s.lastQuick<5200&&u.driveCue&&!u.driveCue[0]&&abs(u.v)>7&&gap>1.5;
    const ease=min(1-exp(-dt*(catching?23:16)),dt*(17+min(catching?31:20,gap*7))/(hypot(ax,az)||1));
    const strike=u.to.cabin?.[15];
    if(abs(q.v)<1&&abs(body.speed)>1.5&&strike&&body.impact!==strike&&abs(u.to.at-strike)<1800){
      body.impact=strike;body.vx=vx;body.vz=vz;body.speed=car.speed;
    }else{body.vx+=ax*ease;body.vz+=az*ease;}
    const along=body.vx*cos(car.a)+body.vz*sin(car.a),minV=car.speed*(u.quick&&u.sampleAge>.2 ? .28 : .12);
    if(abs(car.speed)>1.7&&car.speed*(along-minV)<0){
      const d=clip(minV-along,-dt*70,dt*70);
      body.vx+=cos(car.a)*d;body.vz+=sin(car.a)*d;
    }
    // Bound visual catch-up. Keep genuine impacts and lateral slides.
    const recover=now-s.lastQuick<5200&&s.clear&&s.confirmed>=2;
    const pace=hypot(body.vx,body.vz),driveSpeed=hypot(car.speed,car.sway);
    body.maxPace=max(driveSpeed*(catching?1.24:1.15)+1,(body.maxPace||0)-dt*15,parked?settleRate:u.quick ? 5.5 : 4);
    const blind=u.sampleAge-lag;
    if((u.quick&&silent>.2&&!pulling||!u.quick&&(switching&&blind>.34||blind>.63&&silent>.24))&&abs(u.v)>5&&u.driveCue){
      const dir=Math.sign(u.v),lead=dir*((body.x-u.to.x)*cos(u.to.a)+(body.z-u.to.z)*sin(u.to.a));
      const decel=u.quick?25:recover?38:20;
      const floor=max(0,(body.pace||pace)-dt*(decel+5));
      const left=u.v*u.v/24.6-lead;
      const coast=max(0,Math.sqrt(max(0,left*2*decel+dt*dt*decel*decel))-decel*dt);
      body.maxPace=min(body.maxPace,max(floor,coast,2.4));
    }
    if(parked)body.maxPace=min(body.maxPace,settleRate);
    if(pace>body.maxPace){
      const k=body.maxPace/pace;
      body.vx*=k;body.vz*=k;
    }
    // Reserve the distance the vehicle can actually spend braking.
    const observed=u.accel||0;
    if((observed*u.v<0&&(u.driveCue?.[0]||abs(observed)>5.5))||!u.to.run&&abs(u.v)<.2){
      const ux=cos(u.to.a),uz=sin(u.to.a),dir=Math.sign(u.v||body.speed||1);
      const remaining=(ux*(u.to.x-body.x)+uz*(u.to.z-body.z))*dir+
        u.v*u.v/(2*max(1,abs(observed)));
      const along=(body.vx*ux+body.vz*uz)*dir;
      if(remaining>=-.8&&remaining<20){
        const reverseLimit=parked&&remaining<-.04?max(-1.9,remaining*4):-.25;
        const maxV=Math.max(0,Math.sqrt(Math.max(0,remaining*42+dt*dt*441))-21*dt);
        // A confirmed hard brake on a straight gives us a stopping
        // distance and an arrival time. When the body is already late,
        // join the remaining braking arc rather than showing a second
        // creep at walking speed after the speedometer reached zero.
        const seconds=max(0,abs(u.v)/max(.01,abs(observed))-u.sampleAge);
        const behind=remaining-.5*abs(observed)*seconds*seconds;
        // A long, deliberate replay near an obstacle follows recorded
        // geometry. Never race the replay clock to a projected stop.
        const joining=lag<.45&&u.driveCue?.[0]&&abs(observed)>7&&u.v*observed<0&&
          abs(u.turnRate)<.18&&abs(u.slide)<.5&&behind>.65&&remaining>.4;
        const incoming=(prevVX*ux+prevVZ*uz)*dir;
        const desired=min(maxV,abs(u.v)+clip(2*behind,4,8),2*remaining/(seconds+.09));
        const ahead=seconds>.08&&behind<-.28&&u.driveCue?.[0]&&abs(observed)>7&&abs(u.turnRate)<.18;
        const hard=u.driveCue?.[0]&&remaining<along*along/50;
        // Limit against the preceding *displayed* velocity. Applying
        // this to the already-capped replay would lose the correction
        // every frame and strand the rider metres behind the driver.
        const change=(joining?clip(desired,incoming-dt*26,incoming+dt*18)-along:
          clip(clip(along,reverseLimit,ahead?max(0,desired):maxV)-along,-dt*(hard?48:26),dt*26))*dir;
        body.vx+=ux*change;body.vz+=uz*change;
        if(joining||ahead)car.speed=along*dir+change;
      }
    }
    body.pace=hypot(body.vx,body.vz);
    const serviceBrake=u.driveCue?.[0]&&u.v*observed<0&&abs(observed)>7&&abs(u.turnRate)<.18;
    if(serviceBrake&&abs(car.speed)>body.pace)car.speed=body.pace<.1?0:Math.sign(car.speed)*body.pace;
    else if(silent>.25&&abs(car.speed)>body.pace+1)car.speed=Math.sign(car.speed)*body.pace;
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
      car.directView=f.pose.directView;car.chaseView=f.pose.chaseView;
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
    const hit=car.cabin?.[15];
    const decelerating=serviceBrake&&abs(body.speed)>body.pace+1;
    const limit=decelerating?min(1.5,dt*31):dt*18;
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
