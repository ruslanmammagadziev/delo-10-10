// SI units. X points east, Z points south, positive heading turns right.
// The hull follows two axles until contact is lost. Controls act through
// the tyres, so changing input mid-jump cannot change the path of the car.
window.KubachiDriveMotion=function(world,p,onDamage=()=>{},onCrash=()=>{}){
  const {abs,hypot,sin,cos,atan2,min,max,exp,PI}=Math;
  const clamp=(v,lo,hi)=>max(lo,min(v,hi)),angle=v=>atan2(sin(v),cos(v));
  const G=9.81, masses=[1075,1005,1110,1285,1570,2585,2110,1920,2200,1450,1580,2020];
  // Village-scale tuning. Acceleration is net at 0 / 8 / 19 m/s on level
  // ground. Keep the race governors separate from the shape of the pull.
  //    launch mid  high  brake coast lock° rack/s grip  spring /s ζ  travel  lean   slide
  const setups=[
    [3.28,2.75,1.72, 7.4,2.03, 30, 12.8,.960, 10.6,.88,.135, .058,1.78], // 2107, live rear axle
    [3.65,3.12,2.06, 8.0,1.95, 31, 15.9,1.05, 12.8,.87,.116, .043,1.49], // 2114
    [3.75,3.68,2.52, 8.5,1.90, 30, 15.0,1.02, 12.0,.92,.125, .046,1.51], // Priora 16V
    [3.61,2.43,1.48, 7.1,2.65, 29, 13.4,.948,  9.5,.92,.193, .075,1.44], // Niva, short wheelbase
    [4.35,4.19,3.23, 9.1,1.52, 33, 13.6,1.01,  8.6,.96,.157, .041,1.45], // Camry 2.5
    [4.98,4.00,2.82, 8.2,1.82, 32, 11.7,.915,  8.0,.90,.225, .071,1.35], // LC200 V8
    [5.15,4.62,3.39, 8.9,1.66, 32, 13.3,.985,  9.2,1.0,.179, .052,1.41], // RX 350
    [3.42,2.00,1.05, 6.7,2.90, 27, 11.4,.885, 11.4,.83,.205, .082,1.52], // 469, leaf springs
    [2.64,1.89,1.19, 6.4,2.36, 33, 10.9,.865, 13.6,.87,.149, .064,1.59], // 2705, light load
    [4.03,4.41,3.07, 8.6,1.71, 35, 12.4,.976,  9.8,.88,.164, .050,1.69], // W124 300E
    [6.90,8.23,7.04,10.7,2.19, 34, 17.4,1.15, 16.7,.94,.091, .026,1.85], // Giulia Q
    [12.1,11.1,8.65,11.3,3.46, 32, 16.1,1.11, 15.5,1.0,.099, .022,1.38] // Roadster concept, regen
  ];
  const models=world.atlas.garage.map((spec,i)=>{
    const [L,W,H,B,F,R,O]=spec.slice(1,8).map(x=>x*.001),m=masses[i]||1300;
    const [launch,mid,high,brakes,coast,lock,rack,grip,spring,damping,travel,lean,slide]=setups[i]||setups[0];
    const curvature=Math.tan(lock*PI/180)/B;
    return {length:L*.5,width:W*.5,height:H,wheelbase:B,front:L*.5-O,rear:L*.5-O-B,
      launch,mid,high,brakes,coast,curvature,rack,grip,spring,damping,travel,lean,slide,
      trackF:F*.5,trackR:R*.5,invm:1/m,invi:12/(m*(L*L+W*W))};
  });
  function surface(c){
    const {x,z,a}=c,m=models[c.car],u=cos(a),v=sin(a),mid=world.ground(x,z);
    if(mid==null)return null;
    const rise=world.scenery?.tyreRise;
    // Load the sprung mass over a short travel interval. Individual tyre
    // meshes still sample the actual contact patch at their current pose.
    // At crawling speed the left and right wheels articulate independently.
    const span=min(1.05,abs(c.speed||0)*.044);
    const contact=(X,Z)=>{
      if(!rise)return 0;
      const top=rise(X,Z,world.ground);
      if(span<.09)return top;
      const ahead=rise(X+u*span,Z+v*span,world.ground);
      const behind=rise(X-u*span,Z-v*span,world.ground);
      return max(top-.11*m.travel,top*.5+(ahead+behind)*.25);
    };
    const centre=contact(x,z);
    let stone=centre,frontRise=0,rearRise=0;
    const at=(along,side)=>{
      const X=x+u*along-v*side,Z=z+v*along+u*side;
      const up=contact(X,Z);
      stone=max(stone,up);
      if(along===m.front)frontRise+=up*.5;
      else rearRise+=up*.5;
      return (world.ground(X,Z)??mid)+up;
    };
    const fl=at(m.front,-m.trackF),fr=at(m.front,m.trackF);
    const rl=at(m.rear,-m.trackR),rr=at(m.rear,m.trackR);
    const bank=(fl+rl-fr-rr)/(2*(m.trackF+m.trackR));
    const front=(fl+fr)*.5,rear=(rl+rr)*.5;
    const grade=(front-frontRise-rear+rearRise)/m.wheelbase;
    const road=clamp(rear-rearRise-grade*m.rear,mid-.16,mid+.59);
    // When just one tyre runs out of compression it must take some of the
    // shell with it. An articulated axle needs less assistance than a sedan.
    const stop=(left,right,track)=>min(stone,max(0,abs((left-right)*.5-bank*track)-.41*m.travel));
    const f=front+stop(fl,fr,m.trackF),r=rear+stop(rl,rr,m.trackR);
    const slope=(f-r)/m.wheelbase;
    // A ridge between the wheels can touch the belly of a low car.
    // Let long-travel axles articulate before they lift the chassis.
    const belly=centre>0?max(0,centre-.08-.64*m.travel):-.16;
    const height=stone?clamp(r-slope*m.rear,mid+belly,mid+.59+stone):road;
    return {height,stone,road,pitch:clamp(Math.atan(slope),-.77,.77),
      roll:clamp(Math.atan(bank),-.58,.58)};
  }
  function groundCar(c){
    c.chassis=null;c.wheelAngle=undefined;c.lastDriveSpeed=undefined;c.guide=0;
    c.sway=c.spin=c.vy=c.shock=c.dip=c.bank=c.pitchKick=c.pitchRate=0;c.airY=undefined;
    c.roadY=c.roadPitch=c.roadRoll=c.bedY=undefined;
    c.onStone=false;c.approachV=undefined;c.probeIn=0;
    c.flightPitch=c.flightRoll=c.rollRate=c.lift=c.airTime=c.hitDelay=0;
    c.turn=c.lockTime=0;c.handbrake=c.drifting=false;c.supported=false;c.hover=false;c.descend=false;
  }
  function setRoad(c,r){
    c.roadY=r.height;c.roadPitch=r.pitch;c.roadRoll=r.roll;
    c.bedY=r.road;c.onStone=r.stone>0;
  }
  // A road sample belongs to the unsprung wheels. Integrate a separate
  // heave, pitch and roll at physics frequency, also for the cockpit. A
  // constant grade is feed-forward so the car never lags down a long hill.
  function bodyStep(c,h){
    if(c.roadY==null)return;
    const air=c.airY!=null&&!c.supported;
    const y=c.airY??c.roadY, pitch=air?c.flightPitch:c.roadPitch, roll=air?c.flightRoll:c.roadRoll;
    const m=chassis(c),w=m.spring,k=w*w,d=2*m.damping*w;
    let b=c.chassis;
    if(!b||b.car!==c.car||abs(y-b.y)>1.6){
      b=c.chassis={car:c.car,y,pitch,roll,v:c.vy,dp:0,dr:0,lean:0,nod:0,travel:m.travel};
    }
    if(air){
      b.y=y;b.v=c.vy;b.pitch=pitch;b.roll=roll;b.dp=b.dr=0;
    }else{
      b.dp+=(k*(pitch-b.pitch)-d*b.dp)*h;
      b.dr+=(k*(roll-b.roll)-d*b.dr)*h;
      b.pitch+=h*b.dp;b.roll+=h*b.dr;
      const grade=c.speed*Math.tan(pitch)-c.sway*Math.tan(roll);
      const error=y-b.y;
      // Progressive bump stops take up extra load without a discontinuity
      // as a wheel reaches the end of its travel.
      const stop=error-clamp(error,-m.travel,m.travel);
      b.v+=h*(k*(error+3*stop)+d*(grade-b.v));
      b.y+=b.v*h;
      // Project front and rear stroke into the suspension envelope. Use
      // a compliant end stop before a hard limit, and remove the velocity
      // that would otherwise keep driving the strut through its stop.
      const intercept=y-b.y,delta=pitch-b.pitch;
      const reach=m.travel,soft=1-exp(-h*26);
      // Share the remaining stroke between heave and the one-wheel bank.
      // Without a lateral stop a high tyre can disappear through its arch.
      const maxPitchStroke=c.onStone?.19:.58;
      if(c.onStone){
        const side=.22*reach/max(m.trackF,m.trackR);
        b.roll=clamp(b.roll,roll-side,roll+side);
      }
      const adjust=e=>clamp(e+soft*(clamp(e,-.48*reach,.37*reach)-e),-.78*reach,maxPitchStroke*reach);
      const front=intercept+m.front*delta,rear=intercept+m.rear*delta;
      const df=front-adjust(front),dr=rear-adjust(rear);
      if(df||dr){
        const rotation=(df-dr)/m.wheelbase;
        b.y+=df-rotation*m.front;b.pitch+=rotation;
        b.v+=(grade-b.v)*soft;b.dp*=1-soft;
      }
    }
    const accel=clamp((c.speed-(c.lastDriveSpeed??c.speed))/h,-11,10);
    c.lastDriveSpeed=c.speed;
    const load=1-exp(-h*w*.72);
    b.nod+=((air?0:accel*m.lean*.046)-b.nod)*load;
    b.lean+=((air?0:clamp((c.yawRate||0)*c.speed/G,-1.18,1.18)*m.lean)-b.lean)*load;
  }
  // A passenger can see a later point on the road than the last cabin
  // packet (or an earlier one in replay). Sample springs and tyres at the
  // same displayed pose, including before the first cabin packet arrives.
  // Keep the spring history with this seat, never on a network snapshot.
  function rideSuspension(u,dt,seat){
    const {car,x,z,a}=u;
    let c=seat.suspension;
    if(!c||c.car!==car||hypot(x-c.x,z-c.z)>max(3,60*dt))
      c=seat.suspension={car,x,z,a};
    const dx=x-c.x,dz=z-c.z,da=angle(a-c.a);
    const speed=u.speed||0,sway=u.sway||0,lift=u.lift||0;
    // Use the same time and distance bounds as step(), without driving a
    // second car, applying impulses or deciding when to take off.
    const count=max(1,Math.ceil(max(dt*90,(hypot(dx,dz)+dt)/.145)));
    const h=dt/count;
    for(let j=1;j<=count;j++){
      const k=1-j/count;
      c.x=x-dx*k;c.z=z-dz*k;c.a=a-da*k;
      c.speed=speed;c.sway=sway;c.yawRate=u.turnRate||0;
      const r=surface(c);
      if(!r){seat.suspension=null;return u}
      setRoad(c,r);
      c.vy=speed*Math.tan(r.pitch)-sway*Math.tan(r.roll);
      c.airY=lift>0?r.height+lift:undefined;
      if(lift>0){
        // The driver owns flight. Near touchdown keep the low corner
        // above the local surface even when a landing packet is late.
        const m=models[car];
        const dp=((u.viewDelay==null?u.flightPitch:null)??u.roadPitch??r.pitch)-r.pitch;
        const dr=((u.viewDelay==null?u.flightRoll:null)??u.roadRoll??r.roll)-r.roll;
        const drop=max(-m.front*dp,-m.rear*dp)+max(m.trackF,m.trackR)*abs(dr);
        const blend=min(1,(lift+.014)/max(.001,drop));
        c.flightPitch=r.pitch+dp*blend;c.flightRoll=r.roll+dr*blend;
      }
      if(h||!c.chassis)bodyStep(c,h||1/90);
    }
    const b=c.chassis;
    return {...u,onStone:c.onStone,chassis:{car,y:b.y,pitch:b.pitch,roll:b.roll,travel:b.travel,
      nod:u.nod??b.nod,lean:u.lean??b.lean}};
  }
  // A nearby observer sees the same model. Replace only render-list
  // entries, so exiting a seat leaves no stale chassis on the peer.
  const observed=new Map();
  function presentCars(actors,dt){
    for(const s of observed.values())s.visible=false;
    for(let i=0;i<actors.length;i++){
      const u=actors[i];
      if(!u.peer||u.ride||u.inside||!models[u.car]||u.parked||u.chassis)continue;
      let s=u.cabinMotion;
      if(!s){
        if(!u.pid||hypot(u.x-p.x,u.z-p.z)>30)continue;
        s=observed.get(u.pid);
        if(!s||s.vehicle!==u.vehicle)observed.set(u.pid,s={vehicle:u.vehicle});
        s.visible=true;
      }
      actors[i]=rideSuspension(u,dt,s);
    }
    for(const [id,s] of observed)if(!s.visible)observed.delete(id);
  }
  function strike(c,amount,kind,nx=0,nz=0,px,pz){
    if(c.hitDelay>0||amount<2.3)return;
    c.hitDelay=.42;
    if(c===p){
      const x=nx*cos(c.a)+nz*sin(c.a),z=nz*cos(c.a)-nx*sin(c.a);
      const at=px==null?undefined:.5+(abs(z)>abs(x)?(px*cos(c.a)+pz*sin(c.a))/(models[c.car].length*1.24):(pz*cos(c.a)-px*sin(c.a))/(models[c.car].width*2));
      onDamage(kind,amount,x,z,at);
    }
    else if(c.lane)c.wait=clamp(.19*amount,.65,2.6);
  }
  function suspension(c,h){
    // Damped compression belongs to the sprung mass only.
    const m=chassis(c),w=m.spring+4;
    c.shock+=h*(-w*w*c.dip-1.34*m.damping*w*c.shock);
    c.dip=clamp(c.dip+h*c.shock,-.82*m.travel,.42*m.travel);
    c.bank*=exp(-h*5.4);
    c.pitchRate+=h*(-w*m.spring*c.pitchKick-1.45*m.damping*m.spring*c.pitchRate);
    c.pitchKick=clamp(c.pitchKick+h*c.pitchRate,-.063,.063);
    if(abs(c.dip)+abs(c.shock)+abs(c.pitchKick)+abs(c.pitchRate)<.0001)
      c.shock=c.dip=c.pitchKick=c.pitchRate=0;
    c.hitDelay=max(0,c.hitDelay-h);
  }
  function clearance(probe,x,z,low,top){
    for(let i=0;i<9&&top-low>.00025;i++){
      probe.airY=(low+top)*.5;
      if(world.pass(probe,x,z))top=probe.airY;
      else low=probe.airY;
    }
    return top;
  }
  // Roadster concept. Follow the local relief with bounded thrust. All
  // horizontal body sweeps still use displace() and the normal impact solver.
  function toggleFlight(){
    if(p.duelling||p.ride||p.inside||p.car!==11)return false;
    if(p.hover){p.descend=!p.descend;return true}
    const r=surface(p);if(!r)return false;
    setRoad(p,r);
    const foot=p.airY??r.height;
    if(!world.pass({...p,airY:foot+.14},p.x,p.z))return false;
    p.hover=true;p.descend=false;p.airY=foot;p.vy=0;
    p.flightPitch=r.pitch;p.flightRoll=r.roll;p.supported=false;
    return true;
  }
  function hover(c,h,r){
    setRoad(c,r);
    const a=c.airY,extra=a-r.height;
    const goal=c.descend?0:18;
    const target=clamp((goal-extra)*2.3,c.descend?-6.4:-5,9);
    c.vy+=clamp(target-c.vy,-h*14,h*20);
    const y=max(r.height,a+c.vy*h);
    const probe={...c,airY:y};
    // Abort descent over a roof, a vehicle or a steep shoulder. Leave
    // steering live so the pilot can choose a clearer landing site.
    if(!world.pass(probe,c.x,c.z)||c.descend&&(
       abs(r.pitch)>.47||abs(r.roll)>.48||
       active.some(u=>hypot(u.x-c.x,u.z-c.z)<4.55)||
       !world.pass({...probe,airY:undefined},c.x,c.z))){
      if(c.descend)c.descend=false;
      c.vy=0;
    }else c.airY=y;
    c.lift=max(0,c.airY-r.height);
    const blend=clamp(c.lift/3,0,1);
    c.flightPitch+=(r.pitch*(1-blend)+blend*(.007*c.vy-.002*c.speed)-c.flightPitch)*min(1,h*5);
    c.flightRoll+=(r.roll*(1-blend)+.13*c.turn*blend-c.flightRoll)*min(1,h*6);
    if(c.descend&&c.lift<.036){
      c.hover=c.descend=false;c.vy=c.lift=0;c.airY=undefined;c.shock=-.38;
    }
  }
  // Small drops at the edge of the road unload a wheel without launching
  // the whole car. Only on a candidate take-off, check that the road keeps
  // falling away under the axles along the current trajectory.
  function leavingRoad(c,r,h){
    const forward=c.speed,side=c.sway||0;
    const m=models[c.car],body=c.chassis;
    const along=cos(c.a)*forward-sin(c.a)*side,across=sin(c.a)*forward+cos(c.a)*side;
    const t=clamp(3.45/abs(forward),.12,.26);
    // Judge a crest from the loaded chassis, not the derivative of one
    // triangle at the tyre. Check both verges of the projected track.
    const grade=forward*Math.tan(body?.pitch??c.roadPitch)-side*Math.tan(body?.roll??c.roadRoll);
    const launch=clamp(c.vy,grade-.5,grade+.38);
    function gap(dt){
      const ahead=surface({x:c.x+dt*along,z:c.z+dt*across,a:c.a,car:c.car});
      if(!ahead)return 0;
      const bank=abs(Math.tan(ahead.roll)-Math.tan(body?.roll??c.roadRoll))*m.trackF;
      return c.roadY+launch*(dt+h)-.5*G*(dt+h)**2-ahead.height-bank;
    }
    const near=gap(t);
    if(near>.248+m.travel*.65&&gap(t*1.56)>.34+m.travel)return true;
    // A rounded crest can unload both axles gradually. Check the change
    // in grade across several wheelbases as well as ballistic separation.
    // A single pothole has already recovered at the far sample.
    if(near<.036||abs(forward)<13||abs(c.turn)>.3)return false;
    const far=min(.39,7.5/abs(forward));
    const end=surface({x:c.x+far*along,z:c.z+far*across,a:c.a,car:c.car});
    if(!end||(r.pitch-end.pitch)*Math.sign(forward)<.19||abs(end.roll-r.roll)>.085)return false;
    return gap(far)>.135+m.travel*.45;
  }
  // On a rounded brow each axle can lose a few centimetres per step.
  // Retain the approach tangent over the wheelbase, and ask whether BOTH
  // tyre lines fall away for several metres. No impulse is applied.
  function roundedBrow(c,r,h,support){
    const speed=abs(c.speed),m=models[c.car];
    if(speed<10||!c.chassis||abs(c.turn)>.49||abs(c.sway)>2.7)return;
    const grade=c.speed*Math.tan(c.chassis.pitch)-c.sway*Math.tan(c.chassis.roll);
    const v=clamp(c.approachV??grade,grade-.4,grade+.85);
    if(v-support<G*h+.055||v>3.8||abs(r.roll-c.chassis.roll)>.07||c.probeIn>0)return;
    c.probeIn=.038;
    const X=c.speed*cos(c.a)-c.sway*sin(c.a),Z=c.speed*sin(c.a)+c.sway*cos(c.a);
    const gap=t=>{
      const q=surface({car:c.car,a:c.a,x:c.x+t*X,z:c.z+t*Z});
      if(!q||q.stone||abs(q.roll-r.roll)>.105)return -1;
      return c.roadY+v*(t+h)-.5*G*(t+h)**2-q.height-m.trackF*abs(Math.tan(q.roll)-Math.tan(r.roll));
    };
    const t=clamp(4.1/speed,.165,.31);
    if(gap(t)<.038+m.travel*.1||gap(t*1.58)<.095+m.travel*.18)return;
    return v;
  }
  function integrateHeight(c,h){
    const r=surface(c);if(!r)return;
    if(c.hover){hover(c,h,r);return}
    if(c.roadY==null)setRoad(c,r);
    const y=c.airY??c.roadY;
    // A tyre rolling onto rock can move up much faster than the chassis.
    // Use the underlying grade for launch and impact velocity, so rolling
    // off a boulder cannot trigger a second landing or false engine damage.
    const stone=r.stone||c.onStone;
    const supportVelocity=stone?(r.road-(c.bedY??r.road))/h:(r.height-c.roadY)/h;
    let nextY=y+c.vy*h-.5*G*h*h, nextV=c.vy-G*h;
    // Release when the surface recedes faster than free fall. Tiny changes in
    // slope and paving seams are taken up by suspension travel.
    const airborne=c.airY!=null;
    // The local contact patch is suspension travel, not a launch ramp.
    let release=!airborne&&!stone&&abs(c.speed)>2.25&&nextV-supportVelocity>.26&&nextY>r.height&&
      (c!==p||leavingRoad(c,r,h));
    if(c===p){
      c.probeIn=(c.probeIn||0)-h;
      if(!airborne&&!stone&&!release){
        const v=roundedBrow(c,r,h,supportVelocity);
        if(v!=null){nextY=y+v*h-.5*G*h*h;nextV=v-G*h;release=true}
      }
      const grade=c.speed*Math.tan(r.pitch)-c.sway*Math.tan(r.roll);
      const alpha=1-exp(-h*max(6,abs(c.speed)/models[c.car].wheelbase));
      c.approachV=airborne||stone?undefined:c.approachV==null?grade:c.approachV+(grade-c.approachV)*alpha;
    }
    const fall=(airborne||release)&&nextY>r.height;
    // Horizontal motion is tested at the previous altitude. Test the vertical
    // sweep too, before committing an altitude that would bury the chassis.
    const supported=c.supported;
    c.supported=false;
    if(airborne||fall){
      const testY=supported?nextY-.012:nextY;
      const probe={x:c.x,z:c.z,a:c.a,car:c.car,inside:0,airY:fall?testY:undefined};
      if(!world.pass(probe,c.x,c.z)){
        if(airborne&&nextV<=0){
          // A ledge or a boulder can support the car above the terrain.
          // Find the lowest clear height without changing XZ or reversing.
          const top=clearance(probe,c.x,c.z,min(y,fall?testY:r.height),y);
          c.airY=top;c.vy=0;c.airTime=0;c.supported=true;
          c.lift=max(0,top-r.height);
          c.flightPitch+=(r.pitch-c.flightPitch)*min(1,h*10);
          c.flightRoll+=(r.roll-c.flightRoll)*min(1,h*10);
          if(!supported){
            c.shock=-min(2.56,-.285*nextV);
            if(nextV< -6.3)strike(c,-nextV-3.8,'landing');
          }
          setRoad(c,r);return;
        }
        // A low overhang limits a rising car's upward velocity.
        c.vy=0;
        if(airborne){c.lift=max(0,y-r.height);setRoad(c,r);return}
        setRoad(c,r);return;
      }
    }
    if(fall){
      if(!airborne){
        c.flightPitch=c.chassis?.pitch??c.roadPitch;
        c.flightRoll=c.chassis?.roll??c.roadRoll;
        // Carry the changing bank of the last loaded axle off the edge.
        c.rollRate=clamp(c.chassis?.dr??(r.roll-c.roadRoll)/h,-.65,.65);
        c.airTime=0;
      }
      c.airTime+=h;
      c.airY=nextY;c.vy=nextV;
      c.lift=nextY-r.height;
      c.flightPitch=clamp(c.flightPitch-clamp(c.speed*.009,-.12,.2)*min(1,c.airTime*4)*h,-.8,.8);
      c.flightRoll=clamp(c.flightRoll+c.rollRate*h,-.62,.62);
      c.rollRate*=exp(-.7*h);
      // A low corner contacts the road before the centre reaches it. Limit
      // rotation at the loaded wheels while the high wheels still fall.
      // The centre keeps its ballistic trajectory up to full touchdown.
      if(nextV<supportVelocity&&c.lift<1.8){
        const model=models[c.car],dp=c.flightPitch-r.pitch,dr=c.flightRoll-r.roll;
        const drop=max(-model.front*dp,-model.rear*dp)+max(model.trackF,model.trackR)*abs(dr);
        if(drop>c.lift+.014){
          const k=(c.lift+.014)/drop;
          c.flightPitch=r.pitch+dp*k;
          c.flightRoll=r.roll+dr*k;
          c.rollRate*=k;
        }
      }
      c.turn*=exp(-h*3);c.lockTime=0;
    }else{
      if(airborne&&!supported){
        const landing=max(0,supportVelocity-nextV)*cos(r.pitch);
        c.shock=-min(2.56,.285*landing);
        c.bank=clamp(c.flightRoll-r.roll,-.072,.072);
        // Front/rear contact biases the first compression. Recover over a
        // damped half cycle instead of snapping the shell to the road.
        c.pitchKick=clamp((c.flightPitch-r.pitch)*.7,-.059,.059);
        c.pitchRate=-clamp((c.flightPitch-r.pitch)*landing,-1.4,1.4);
        c.speed*=clamp(1-.015*max(0,landing-2.5),.72,1);
        if(landing>6.3)strike(c,landing-3.8,'landing');
      }
      c.airY=undefined;c.lift=0;c.airTime=0;
      if(r.stone){
        // Rolling resistance, never a wall impulse. Only the climb draws
        // substantial power. The reverse gear must work even from rest.
        const climb=clamp((r.height-r.road-(c.roadY-(c.bedY??c.roadY)))/max(.01,h*abs(c.speed)),-.5,.5);
        c.speed*=exp(-h*min(.42,r.stone*(.31+.46*climb))*(1.15-models[c.car].travel*1.72));
      }
      // Reject one-frame terrain discontinuities as launch ramps.
      const limit=abs(c.speed)*.87;
      const grade=c.speed*Math.tan(r.pitch)-(c.sway||0)*Math.tan(r.roll);
      c.vy=clamp(c===p?clamp(supportVelocity,grade-1.1,grade+1.1):supportVelocity,-limit,limit);
    }
    setRoad(c,r);
  }
  const velocity=c=>[cos(c.a)*c.speed-sin(c.a)*(c.sway||0),sin(c.a)*c.speed+cos(c.a)*(c.sway||0)];
  function setVelocity(c,x,z){
    c.speed=cos(c.a)*x+sin(c.a)*z;
    c.sway=-sin(c.a)*x+cos(c.a)*z;
  }
  function displace(c,x,z){
    if(!world.pass(c,x,z)){
      if(!c.supported&&(c.airY!=null||abs(c.speed)>1.4||c!==p))return false;
      // A tyre already resting on a ledge can follow its upward slope.
      // Limit the rise per metre so we can't drive up vertical walls.
      const base=world.ground(x,z);
      if(base==null)return false;
      const low=c.airY??base;
      const top=low+min(.092,.049+hypot(x-c.x,z-c.z));
      const probe={x:c.x,z:c.z,a:c.a,car:c.car,inside:0,airY:top};
      if(!world.pass(probe,x,z))return false;
      c.airY=clearance(probe,x,z,low,top);
      if(!c.supported){
        c.flightRoll=c.roadRoll||0;c.flightPitch=c.roadPitch||0;c.vy=0;c.supported=true;
      }
    }
    c.x=x;c.z=z;return true;
  }
  function rotate(c,a){
    const old=c.a;
    c.a=a;
    if(!world.pass(c,c.x,c.z)){c.a=old;return false}
    return true;
  }
  // Two oblique faces can form a wedge where sliding on either world axis
  // fails. Only help a driver actually applying power with no straight exit.
  let strain=0,slip;
  function unpin(c,h,gas,steer){
    if(!gas||c.airY!=null&&!c.supported||abs(c.speed)>1.35){
      strain=0;slip=null;return;
    }
    if(slip&&slip.gas!==gas)slip=null;
    if(!slip){
      if(strain<.2)return;
      strain=0;
      const a=c.a+(gas<0?PI:0);
      // A newly streamed wall or rock can overlap a corner that was clear
      // at touchdown. A slide cannot start from inside a solid. Separate
      // by the least possible distance, only on a loaded, invalid pose.
      // Never apply this to a valid car nosing up against a wall.
      if(!world.pass(c,c.x,c.z)){
        for(const radius of [.02,.04,.075,.12,.18,.26]){
          for(let i=0;i<16;i++){
            const dir=a+i*PI/8;
            const x=c.x+radius*cos(dir),z=c.z+radius*sin(dir);
            if(world.ground(x,z)==null||!world.pass(c,x,z))continue;
            c.x=x;c.z=z;c.spin=c.sway=0;
            return;
          }
        }
      }
      function room(angle,length){
        const x=cos(angle),z=sin(angle);
        for(let i=1;i<=6;i++){
          if(!world.pass(c,c.x+length*x*i/6,c.z+length*z*i/6))return false;
        }
        return true;
      }
      if(room(a,.64)||room(a+PI,.64))return;
      const side=steer<0?-1:1;
      for(const turn of [.33,.65,.96,1.22,1.48,PI/2,1.85,2.12]){
        const right=a+turn*side,left=a-turn*side;
        const dir=room(right,.4)?right:room(left,.4)?left:null;
        if(dir==null)continue;
        slip={gas,x:cos(dir),z:sin(dir),left:.4};break;
      }
    }
    if(slip){
      const d=min(slip.left,h*.88);
      if(!displace(c,c.x+slip.x*d,c.z+slip.z*d)||(slip.left-=d)<=0)slip=null;
    }
  }
  // At a wall the rear corner can block a turn OUT of the wall when
  // rotating about the centre. Try a small swept shift towards the turn,
  // checking both the shift and the resulting rotation against the hull.
  function streetTurn(c,da){
    const next=c.a+da;
    if(rotate(c,next))return;
    const step=models[c.car].length*da*Math.sign(c.speed)*1.04;
    const x=c.x-sin(c.a)*step,z=c.z+cos(c.a)*step;
    if(world.pass(c,x,z)&&world.pass({...c,a:next},x,z)){
      c.x=x;c.z=z;c.a=next;
    }
  }
  // Estimate the free tangent from local hull sweeps, not the map axes.
  // A diagonal kerb should take only the normal component of velocity.
  function graze(c,h,vx,vz){
    const speed=hypot(vx,vz);
    if(speed<1.35)return false;
    const a=atan2(vz,vx),probe=.42;
    const clear=q=>world.pass(c,c.x+probe*cos(q),c.z+probe*sin(q));
    let side=0,hi=0,lo=0;
    for(const turn of [.13,.36,.7]){
      if(clear(a+turn)){side=1;hi=turn;break}
      if(clear(a-turn)){side=-1;hi=turn;break}
      lo=turn;
    }
    if(!side)return false;
    for(let i=0;i<4;i++){
      const mid=(lo+hi)*.5;
      if(clear(a+side*mid))hi=mid;else lo=mid;
    }
    const q=a+side*hi,tx=cos(q),tz=sin(q);
    const hit=speed*sin(hi),projected=speed*cos(hi)*exp(-h*.32);
    // A harder scrape also sheds energy along the kerb. Bound the
    // lateral kick without turning the resulting vector back into it.
    const along=min(projected,5.2/max(.001,abs(sin(q-c.a))));
    if(!displace(c,c.x+tx*h*along,c.z+tz*h*along))return false;
    setVelocity(c,tx*along,tz*along);
    // The front corner scraping a verge tends to align the nose with
    // the free tangent. Only pivot into clear space and retain momentum.
    const delta=angle(q-c.a-(c.speed<0?PI:0));
    if(abs(delta)<.23)c.guide=delta*.86;
    if(hit>3.8)strike(c,hit,'wall',vx-tx*along,vz-tz*along);
    return true;
  }
  function move(c,h,steer,gas=0,limits){
    if(c.roadY==null){const r=surface(c);if(r){setRoad(c,r);c.vy=c.speed*Math.tan(r.pitch)}}
    suspension(c,h);
    const flying=c.airY!=null&&!c.supported;
    if(c.kin&&!c.dispute&&!c.back&&c.kin.steer(c,h)){
      c.turn+=(steer-c.turn)*(1-exp(-h*11));
      c.wheelAngle=c.turn*.42;
      integrateHeight(c,h);
      return;
    }
    c.drifting=false;
    const roadDriver=c===p&&!flying&&!c.hover&&!c.handbrake;
    if(!roadDriver)c.guide=0;
    if(c.guide){
      const correction=clamp(c.guide*(1-exp(-h*21)),-h*.92,h*.92);
      const [x,z]=velocity(c);
      if(rotate(c,c.a+correction)){
        setVelocity(c,x,z);
        c.guide=abs(c.guide-correction)<.001?0:c.guide-correction;
      }else c.guide=0;
    }
    const v=abs(c.speed),m=chassis(c);
    c.yawRate=0;
    // Preserve low-speed impact momentum. Blend in stability control
    // at road speed or immediately when the driver counter-steers.
    const assist=roadDriver?max(clamp((v-10)/7,0,1),clamp(-steer*c.spin,0,1)):0;
    if(!flying||c.hover){
      const fast=clamp((v-6)/13,0,1);
      if(roadDriver){
        // One thumb can sweep between arrows. Centre quickly on release
        // and clear the previous lock before leaning into the other turn.
        const opposite=c.turn*steer<0;
        c.lockTime=steer?(opposite?h:min(.65,(c.lockTime||0)+h)):0;
        const response=opposite?38:steer?m.rack-1.6*fast:34;
        c.turn+=(steer-c.turn)*(1-exp(-h*response));
      }else{
        c.lockTime=0;
        c.turn+=(steer-c.turn)*(1-exp(-h*(steer?12:22)));
      }
      const skid=c.handbrake&&!c.hover&&c.speed>3.2;
      const bend=roadDriver?clamp((c.lockTime-.12)/.33,0,1):0;
      const progressive=fast*bend*bend*(3-2*bend);
      // Bicycle geometry at parking speed. Blend into a tyre-limited
      // steering envelope, retaining smaller corrections on long straights.
      const limit=(10.85-1.48*progressive)*m.grip;
      const slow=v*m.curvature;
      const corner=slow/Math.pow(1+Math.pow(v*slow/limit,4),.25);
      const yaw=c.hover?1.12:c===p?Math.sign(c.speed)*corner:
        clamp(c.speed*.72,-1.58,1.58)/(1+v*.052);
      const rate=c.turn*yaw;
      c.yawRate=rate;
      c.wheelAngle=c===p?Math.atan(m.wheelbase*(v>.05?rate/c.speed:c.turn*m.curvature)):undefined;
      // With the rear axle locked, yaw the body faster than the velocity vector.
      if(skid){
        const [x,z]=velocity(c);
        if(rotate(c,c.a+rate*h*m.slide))setVelocity(c,x,z);
        c.sway*=exp(-1.38*h);
      }else{
        if(abs(rate)>.0001){
          if(roadDriver)streetTurn(c,h*rate);
          else rotate(c,c.a+h*rate);
        }
        const grip=7.7+assist*6.3*m.grip;
        c.sway-=clamp(c.sway,-h*grip,h*grip);
        c.sway*=exp(-(1.16+assist*1.64)*h);
      }
      c.drifting=skid&&abs(c.sway)>1.15;
    }
    let [vx,vz]=velocity(c);
    if(abs(c.spin)>.0001){
      if(rotate(c,c.a+c.spin*h))setVelocity(c,vx,vz);
      else c.spin=0;
      c.spin*=exp(-h*(flying?.06:2.8+assist*1.5));
    }
    // Only constrain forward travel towards an unconfirmed head-on
    // contact. Keep steering, separation, lateral movement and the actual
    // impact velocity available to the chassis and collision solver.
    if(limits)for(const {nx,nz,edge,far} of limits){
      const left=edge-c.x*nx-c.z*nz;
      const excess=vx*nx+vz*nz-max(0,far?left/h:min(left/h,max(2.5,left*4)));
      if(excess>0){vx-=nx*excess;vz-=nz*excess}
    }
    const x=c.x+vx*h,z=c.z+vz*h;
    if((vx||vz)&&!displace(c,x,z)&&!(roadDriver&&graze(c,h,vx,vz))){
      // Keep the free tangent on a glancing hit. Never carry a chassis
      // through a wall during rotation or overlap correction.
      const slideX=()=>abs(vx)>.015&&displace(c,x,c.z);
      const slideZ=()=>abs(vz)>.015&&displace(c,c.x,z);
      const stop=roadDriver&&hypot(vx,vz)>1.35;
      const free=stop?0:abs(vx)>abs(vz)?(slideX()?1:slideZ()?2:0):(slideZ()?2:slideX()?1:0);
      const hit=hypot(free===1?0:vx,free===2?0:vz);
      const bounce=hit>3?-.106:0;
      setVelocity(c,vx*(free===1?.986:bounce),vz*(free===2?.986:bounce));
      if(hit>3.8)strike(c,hit,'wall',free===1?0:vx,free===2?0:vz);
      if(c===p&&!flying&&gas)strain+=h;
      if(c.lane)c.stalled=(c.stalled||0)+h;
    }else if(c.lane&&abs(c.speed)>.3)c.stalled=0;
    if(c===p&&!c.hover)unpin(c,h,gas,steer);
    integrateHeight(c,h);
    if(c===p)bodyStep(c,h);
  }
  // Oriented rectangles in the ground plane, with vertical overlap checked
  // separately so a jump above another car does not hit its invisible roof.
  const tank=models[7]&&{...models[7],width:1.23,invm:1/9700,invi:12/(9700*(4.36**2+2.46**2))};
  const hull=c=>c.police==='tank'?tank:models[c.car];
  function impact(a,b){
    const fixed=b.courseBody&&b.kind==='block';
    const A=hull(a),other=hull(b),B=fixed&&other?{...other,invm:0,invi:0}:other;
    const x=b.x-a.x,z=b.z-a.z;
    if(!A||!B||x*x+z*z>(A.length+B.length+.74)**2)return 0;
    const ya=a.airY??a.roadY??world.ground(a.x,a.z);
    const yb=b.airY??b.roadY??world.ground(b.x,b.z);
    if(ya==null||yb==null||ya>yb+B.height||yb>ya+A.height)return 0;
    const ax=cos(a.a),az=sin(a.a),bx=cos(b.a),bz=sin(b.a);
    const span=(m,u,v,h,k)=>m.length*abs(u*h+v*k)+m.width*abs(u*k-v*h);
    let depth=Infinity,nx=0,nz=0,ra=0;
    for(const [u,v] of [[ax,az],[-az,ax],[bx,bz],[-bz,bx]]){
      const gap=x*u+z*v;
      const ea=span(A,ax,az,u,v),eb=span(B,bx,bz,u,v),push=ea+eb-abs(gap);
      if(push<=0)return 0;
      if(push<depth){
        depth=push;const sign=gap<0?-1:1;
        nx=u*sign;nz=v*sign;ra=ea;
      }
    }
    const inv=A.invm+B.invm,tx=-nz,tz=nx,along=x*nx+z*nz,across=x*tx+z*tz;
    const ah=span(A,ax,az,tx,tz),bh=span(B,bx,bz,tx,tz);
    // Clip the incident face against the reference box to find the lever arm.
    // A centred impact has zero torque. A corner hit sends the tail around.
    const lo=max(-ah,across-bh),hi=min(ah,across+bh);
    function incident(m,u,v){
      const d=u*nx+v*nz,e=u*tx+v*tz;
      return Math.sign(d)*m.length*e-Math.sign(e)*m.width*d;
    }
    let touch=(lo+hi)*.5;
    if(abs(ax*bz-az*bx)>.028&&abs(ax*bx+az*bz)>.028){
      const fromA=min(abs(ax*nx+az*nz),abs(ax*tx+az*tz))<.001;
      const contact=fromA?across-incident(B,bx,bz):incident(A,ax,az);
      touch+=.78*(clamp(contact,lo,hi)-touch);
    }
    const la=ra-depth*.5,lb=la-along,ta=-touch,tb=across-touch;
    let [xa,za]=velocity(a),[xb,zb]=velocity(b),sa=a.spin||0,sb=b.spin||0;
    const closing=(xa-xb)*nx+(za-zb)*nz+ta*sa-tb*sb;
    if(closing>0){
      // On the circuit, spring apart from a door rub instead of sticking
      // together. Both cars receive opposite impulses at the same point.
      const race=a===p&&p.duelling&&p.raceSetup&&b.peer;
      const bump=race&&abs(ax*nx+az*nz)<.38&&ax*bx+az*bz>.8;
      const elasticity=fixed?.13:(bump?.42:race?.21:.08)+.13*clamp(closing/6,0,1);
      const impulse=(1+elasticity)*closing/(inv+ta*ta*A.invi+tb*tb*B.invi);
      sa-=ta*impulse*A.invi;sb+=tb*impulse*B.invi;
      const slide=(xa-xb)*tx+(za-zb)*tz+la*sa-lb*sb;
      const friction=clamp(slide/(inv+la*la*A.invi+lb*lb*B.invi),-.42*impulse,.42*impulse);
      const jx=impulse*nx+friction*tx,jz=impulse*nz+friction*tz;
      setVelocity(a,xa-jx*A.invm,za-jz*A.invm);
      setVelocity(b,xb+jx*B.invm,zb+jz*B.invm);
      a.pitchRate=clamp((a.pitchRate||0)-(ax*jx+az*jz)*A.invm*.135,-1.4,1.4);
      b.pitchRate=clamp((b.pitchRate||0)+(bx*jx+bz*jz)*B.invm*.135,-1.4,1.4);
      // Limit twisting on a long scrape between nearly parallel doors.
      const rub=b.peer&&abs(ax*nx+az*nz)<.20&&ax*bx+az*bz>.95&&abs(across)<min(A.length,B.length);
      const torque=bump?.10+.46*clamp((closing-3)/5,0,1):rub?.18+.82*clamp((closing-2)/4,0,1):1;
      const yawA=a.spin||0,yawB=b.spin||0;
      a.spin=clamp(yawA+(sa-la*friction*A.invi-yawA)*torque,-2.91,2.91);
      b.spin=clamp(yawB+(sb+lb*friction*B.invi-yawB)*torque,-2.91,2.91);
      a.bank=clamp((az*jx-ax*jz)*A.invm*.014,-.103,.103);
      b.bank=clamp((bx*jz-bz*jx)*B.invm*.014,-.103,.103);
      if(impulse*A.invm>.41&&a.lane)a.wait=max(a.wait,.28);
      if(impulse*B.invm>.41&&b.lane)b.wait=max(b.wait,.28);
      // Keep separating touching bodies, but don't charge for the same
      // bump again while the old trajectory is still being reconciled.
      const damage=impulse*A.invm;
      // Publish only the strongest real contact in this substep batch. This
      // stays local to the race, separate from the garage's permanent damage.
      if(a===p&&p.duelling&&b.peer&&b.pid&&closing>.48&&(!p.raceHit||p.raceHit.speed<closing)){
        p.raceHit={id:b.pid,x:a.x+la*nx+touch*tx,z:a.z+la*nz+touch*tz,
          side:ax*nz-az*nx,speed:closing,scrape:bump,slide:abs(slide)};
      }
      if(!b.peer||!b.impactDamage||damage>b.impactDamage+1.5){
        if(b.peer&&a===p&&!(p.hitDelay>0)&&damage>=2.3)b.impactDamage=damage;
        strike(a,damage,'car',nx,nz,la*nx+touch*tx,la*nz+touch*tz);
      }
      strike(b,impulse*B.invm,'car',-nx,-nz,lb*nx-tb*tx,lb*nz-tb*tz);
    }
    const fix=min(.14,max(0,depth-.001));
    if(fix){
      let ma=fix*A.invm/inv;
      if(!displace(a,a.x-ma*nx,a.z-ma*nz))ma=0;
      const mb=fix-ma;
      if(!fixed&&!displace(b,b.x+mb*nx,b.z+mb*nz)&&ma)displace(a,a.x-mb*nx,a.z-mb*nz);
    }
    return max(0,closing);
  }
  // Keep local traffic as actual vehicles between ticks. Time determines
  // where a distant vehicle joins the simulation, never where an impacted
  // vehicle should teleport back to.
  const lanes=world.atlas.routes.map((points,id)=>{
    const xs=points.map(a=>a[0]),zs=points.map(a=>a[1]);
    // A Niva waiting at a route end used to look like the old
    // stranded car on the square, even after that event was retired.
    const market=points.some(([x,z])=>hypot(x+8,z-13)<36);
    return {id,points,market,speed:3.8+id%5*.57,x0:min(...xs),z0:min(...zs),x1:max(...xs),z1:max(...zs)};
  });
  // On this bend a cruising patrol and an approaching car must use the
  // same passing bays. Pursuit orders take over again on the first alarm.
  const gate=(world.atlas.gateLanes||[]).map(({id,first,last})=>({
    ...lanes[id],first,last,speed:3.6,gate:true
  }));
  function patrolLane(c){
    const bus=p.serviceBus;
    const meeting=c.lane?.meeting;
    if(c.lane?.gate&&(!c.idle||c.waypoint>c.lane.last||meeting&&
        (!bus||(bus.x-c.x)*cos(c.a)+(bus.z-c.z)*sin(c.a)<-6||hypot(bus.x-c.x,bus.z-c.z)>49))){
      c.lane=null;c.bay=c.encounter=null;c.wait=0;c.nav=0;
      if(meeting){c.finished=c.back=false;c.order={speed:0,steer:0}}
    }
    if(!c.idle||c.lane||c.matchIn>clock)return;
    c.matchIn=clock+.34;
    const ca=cos(c.a),sa=sin(c.a);
    let best=3.1;
    for(const lane of gate){
      for(let j=lane.first;j<lane.last;j++){
        const [x,z]=lane.points[j],[X,Z]=lane.points[j+1];
        const u=X-x,v=Z-z,l=hypot(u,v);
        if(u*ca+v*sa<.64*l||l<.01)continue;
        const t=((c.x-x)*u+(c.z-z)*v)/(l*l);
        if(t<0||t>=1)continue;
        const d=hypot(c.x-x-t*u,c.z-z-t*v);
        if(d>=best)continue;
        best=d;c.lane=lane;c.waypoint=j+1;
      }
    }
    // Outside the marked bays a cruising UAZ normally follows dispatch
    // orders. Give it a short approach to use the same passing logic as
    // other traffic when meeting the shuttle. Never override a pursuit.
    if(!bus||c.lane||c.parked)return;
    const dx=bus.x-c.x,dz=bus.z-c.z,along=dx*ca+dz*sa;
    if(along<0||along>40||abs(dz*ca-dx*sa)>10)return;
    const road=bus.approach?.(c);
    if(!road&&(cos(bus.a-c.a)>-.55||abs(dz*ca-dx*sa)>3.6))return;
    const reach=clamp(along*.5+8,12,25);
    const points=road||[[c.x,c.z],[c.x+reach*ca,c.z+reach*sa]];
    c.lane={id:-4,speed:3.6,gate:true,meeting:true,shared:!!road,last:points.length-1,points};
    c.waypoint=1;c.finished=false;think=0;
  }
  const active=[],lastSeen=new Map();
  let scanIn=0,clock=0;
  function spawn(id,x,z,a,car,speed=0){
    const c={pid:'lane'+id,id,x,z,a,car,paint:id%7,inside:0,speed,wait:0,stalled:0};
    groundCar(c);
    active.push(c);
    return c;
  }
  // Many traffic splines end in the middle of a mapped junction.
  // Continue the same ambient car along the best connected road when
  // a shuttle is approaching. Leave parking, family trips and scripted
  // destinations alone. Never move a car directly to the new segment.
  function throughJunction(c,bus){
    const lane=c.lane;
    if(!lane||c.dispute||c.parked||!world.atlas.roads||c.nextRoad>clock||
       lane.points!==world.atlas.routes[lane.id]&&!lane.through)return;
    const points=lane.points,[x,z]=points.at(-1),[X,Z]=points.at(-2);
    if(hypot(bus.x-x,bus.z-z)>52||hypot(c.x-x,c.z-z)>11)return;
    c.nextRoad=clock+1;
    const a=atan2(z-Z,x-X);
    let next,best=.14;
    function consider(u,v,U,V){
      if(abs(x-u)>3.1||abs(z-v)>3.1)return;
      const d=hypot(x-u,z-v),len=hypot(U-x,V-z);
      if(d>3.1||len<2.6)return;
      const turn=atan2(V-z,U-x),score=cos(turn-a)-d*.055;
      if(score<=best)return;
      const probe={car:c.car,x,z,a:turn,inside:0};
      for(let k=1;k<=min(6,len);k++){
        const px=x+k*cos(turn),pz=z+k*sin(turn);
        if(!world.pass(probe,px,pz))return;
      }
      best=score;next=[U,V];
    }
    for(const [u,v,U,V] of world.atlas.roads){
      consider(u,v,U,V);consider(U,V,u,v);
    }
    if(!next)return;
    const begin=max(0,c.waypoint-1);
    c.lane={through:true,id:lane.id,speed:min(4.5,lane.speed),points:[...points.slice(begin),next]};
    c.waypoint=1;c.finished=false;think=0;
  }
  function scan(){
    const t=Date.now()/1000;
    for(let i=active.length-1;i>=0;i--){
      const c=active[i],d=hypot(c.x-p.x,c.z-p.z);
      if(c.police||c.kin)continue;
      if(d>184||d>148&&(c.stalled>2||c.finished)||!world.ready(c.x,c.z)){
        active.splice(i,1);lastSeen.set(c.id,clock+9);
      }else if(p.serviceBus)throughJunction(c,p.serviceBus);
    }
    // Allocate cars beyond the driver's reaction horizon, even if a slot
    // opens at a junction or a model finishes loading late.
    const radius=164,clear=p.car>=0||p.ride?min(132,94+abs(p.speed||0)*1.25):48;
    let slots=5-active.filter(c=>!c.police&&!c.kin).length;
    if(slots<=0)return;
    const candidates=[];
    for(const lane of lanes){
      const {id,x0,z0,x1,z1,speed,points}=lane;
      if(p.x<x0-radius||p.x>x1+radius||p.z<z0-radius||p.z>z1+radius)continue;
      if(lastSeen.get(id)>clock||active.some(c=>c.id===id))continue;
      const at=(t*speed/4.5+id*52.75)%(points.length+31);
      if(at>=points.length-2)continue;
      const i=Math.floor(at),[x,z]=points[i],[X,Z]=points[i+1];
      const u=x+(X-x)*(at-i),v=z+(Z-z)*(at-i),a=atan2(Z-z,X-x);
      const d=hypot(u-p.x,v-p.z);
      if(d<clear||d>radius||!world.ready(u,v)||hypot(u+6,v+1)<10)continue;
      candidates.push({x:u,z:v,a,car:[0,lane.market?2:3,1][id%3],lane,i,d});
    }
    const weight=c=>c.d-.39*((c.x-p.x)*cos(p.a)+(c.z-p.z)*sin(p.a));
    candidates.sort((a,b)=>weight(a)-weight(b));
    for(const c of candidates){
      if(active.some(u=>hypot(c.x-u.x,c.z-u.z)<9)||!world.pass(c,c.x,c.z))continue;
      // An unstreamed model must never become an invisible roadblock.
      if(world.orderCar?.(c.car)===false)continue;
      const {lane}=c,m=spawn(lane.id,c.x,c.z,c.a,c.car,lane.speed);
      m.lane=lane;m.waypoint=c.i+1;m.look=[2,4,5,1,0,3][lane.id%6];
      if(--slots<=0)break;
    }
  }
  // Brake for the player on foot only if the two paths share the same
  // elevation and overlap at the bumper. A person on a bridge above a lane
  // or already past the kerb must not hold up traffic below.
  function yieldToWalker(c,h,speed){
    if(p.car>=0||p.ride||p.inside||p.climb){c.notice=0;return speed}
    const u=cos(c.a),v=sin(c.a),dx=p.x-c.x,dz=p.z-c.z;
    const m=models[c.car],room=dx*u+dz*v-m.length-.215,side=dz*u-dx*v;
    const pace=p.hit?0:p.speed||0,across=pace*sin(p.a-c.a);
    const closing=c.speed-pace*cos(p.a-c.a);
    const time=clamp(room/max(.5,closing),0,1.05);
    const lateral=abs(side+across*time);
    if(room<-.39||room>min(23,4.9+max(c.speed,4)**2/9+c.speed*.46)||
      (lateral>m.width+.29&&abs(side)>m.width+.28)||
      (lateral>m.width+.6&&abs(across)>1&&room>1.5)){
      c.notice=0;return speed;
    }
    const base=c.airY??c.roadY??world.ground(c.x,c.z);
    const feet=p.footY??world.ground(p.x,p.z);
    const road=world.ground(p.x,p.z);
    if(feet==null||base==null||feet>(road??base)+m.height||feet+1.65<base&&room<1){
      c.notice=0;return speed;
    }
    // Perception takes time. Stopping length includes reaction distance
    // and the braking term v²/(2a). Never move the walker out of the way.
    c.notice=(c.notice||0)+h;
    if(c.notice<.29)return speed;
    const gap=max(0,room-1.04);
    return gap<.045?0:min(speed,Math.sqrt(2*4.55*gap),gap*2.18);
  }
  // The atlas stores both directions on a shared centreline. Project onto it
  // before adding a lane offset, so a car never keeps steering into the verge.
  function path(c,dist=0){
    const points=c.lane.points;
    let i=c.waypoint;
    while(i<points.length){
      const [x,z]=points[i-1],end=points[i],dx=end[0]-x,dz=end[1]-z,len=hypot(dx,dz);
      if(len<.01){i++;continue}
      const u=dx/len,v=dz/len;
      const s=(i===c.waypoint?((c.x-x)*u+(c.z-z)*v):0)+dist;
      if(s<=len||i===points.length-1)return {x:x+u*s,z:z+v*s,u,v};
      dist=s-len;i++;
    }
  }
  function roomAt(c,d,right){
    const q=path(c,d);
    if(!q)return false;
    const {u,v}=q,x=q.x-v*right,z=q.z+u*right;
    const mid=world.ground(q.x,q.z),side=world.ground(x,z);
    return side!=null&&mid!=null&&abs(side-mid)<.2+abs(right)*.33&&
      world.pass({car:c.car,x,z,a:atan2(v,u),inside:0},x,z);
  }
  function shoulder(c,d,want){
    for(const w of [want,1,.65,.32]){
      if(w>want||!roomAt(c,d,w)||!roomAt(c,d*.5,w))continue;
      return w;
    }
    return 0;
  }
  function honk(driver=p,people=[]){
    if(driver.car<0||driver.ride||driver.inside||driver.hover||driver.lift>1)return 0;
    const u=cos(driver.a),v=sin(driver.a);
    let count=0;
    for(const c of active){
      if(!c.lane||c.police||c.dispute||c.finished||c.wait>0||c.back)continue;
      const x=c.x-driver.x,z=c.z-driver.z,d=x*u+z*v;
      if(d<2||d>24||abs(z*u-x*v)>1.45+.087*d||cos(c.a-driver.a)<.76)continue;
      if(abs(world.ground(c.x,c.z)-world.ground(driver.x,driver.z))>1.65+.45*d)continue;
      c.courtesy={driver,until:clock+5.2,ready:clock+.18+.009*d,people};
      count++;
    }
    return count;
  }
  function giveWay(c,q,nearby,reach){
    c.yieldRight=false;
    if(!c.courtesy)return;
    const {driver,until,ready,people}=c.courtesy;
    if(driver!==p&&clock>until){delete c.courtesy;return}
    const x=driver.x-c.x,z=driver.z-c.z,along=q.u*x+q.v*z,side=q.u*z-q.v*x;
    if(driver.car<0||driver.ride||driver.hover||driver.stale||along>6||hypot(x,z)>32||
       clock>until&&(abs(along)>5.8||abs(side)>4)){
      delete c.courtesy;return;
    }
    if(clock<ready||c.bay||c.back||c.encounter)return;
    // Sweep a corridor to the right. Do not drive onto a verge occupied by a pedestrian.
    const w=hull(c).width,now=(c.z-q.z)*q.u-(c.x-q.x)*q.v;
    const target=[w+hull(driver).width+.72,2.2,1.8,1.35,.85].find(d=>{
      if(![0,reach*.32,reach*.68,reach,reach+2].every(k=>roomAt(c,k,d)))return false;
      if(!roomAt(c,reach*.32,(d+now)*.5))return false;
      for(const b of [...nearby,...people]){
        if(b===c||b===driver||b.ride||b.inside||b.lift>1.3)continue;
        const dx=b.x-q.x,dz=b.z-q.z,t=dx*q.u+dz*q.v,r=dz*q.u-dx*q.v;
        const m=b.car>=0?hull(b):null;
        if(t< -2.6-(m?.length||0)||t>reach+3+(m?.length||0))continue;
        const margin=w+(m?.width||.4)+.28;
        if(r>min(d,now)-margin&&r<max(d,now)+margin)return false;
      }
      return true;
    });
    if(target!=null){
      c.yieldRight=true;c.offset=target;
      c.limit=min(c.limit,target<1.7?3.5:now>1.75?1.35:3.05);
    }else if(now>1&&abs(along)<5.8){
      c.offset=now;c.limit=0;
    }
  }
  let think=0;
  // A soft yield, independent of steering. Use a short sweep to
  // anticipate the muzzle and hindquarters crossing either tyre track.
  function herdLimit(c){
    if(!p.cattle?.length||c.hover||c.lift>.28||c.duelling)return Infinity;
    const sign=c.speed<0?-1:1,u=cos(c.a)*sign,v=sin(c.a)*sign,A=hull(c);
    let limit=Infinity;
    for(const cow of p.cattle){
      if(cow.remote||c===p&&(cow.returning||cow.struck||p.herd))continue;
      const x=cow.x-c.x,z=cow.z-c.z,across=sin(cow.a-c.a),along=cos(cow.a-c.a);
      const d=x*u+z*v;
      if(d<0||d>92)continue;
      const side=z*u-x*v,edge=A.width+.65+.84*abs(across);
      const sweep=side+sign*across*cow.walk*min(1.45,d/max(1,abs(c.speed)));
      const convoy=cow.crossing&&abs(side)<10&&abs(sin(cow.road-c.a))<.32;
      if(!convoy&&min(abs(side),abs(sweep))>edge&&side*sweep>0)continue;
      const gap=max(0,d-A.length-(convoy?2.16:1.42+.72*abs(along)));
      limit=min(limit,Math.sqrt(12.5*gap),gap<.13?0:gap*1.14);
    }
    return limit;
  }
  function plan(){
    const cars=active.filter(c=>c.lane&&!c.finished&&!c.dispute);
    for(const c of cars){
      c.limit=c.lane.speed;c.offset=0;c.back=false;
      c.encounter=null;
    }
    const nearby=p.car>=0&&!p.ride?[...active,p]:p.serviceBus?[...active]:active;
    if(p.serviceBus)nearby.push(p.serviceBus);
    for(const c of cars){
      const q=path(c);
      if(!q)continue;
      for(const b of nearby){
        if(b===c||b.lift>1.2||b.car<0)continue;
        const x=b.x-c.x,z=b.z-c.z,d=hypot(x,z);
        if(d>44)continue;
        const along=x*q.u+z*q.v,side=z*q.u-x*q.v;
        const r=b.lane&&!b.finished?path(b):null,U=r?.u??cos(b.a),V=r?.v??sin(b.a);
        const dir=U*q.u+V*q.v,cross=q.u*V-q.v*U;
        const A=hull(c),B=hull(b),width=A.width+B.width+.53;
        const opposite=r&&(c.lane.id^1)===b.lane.id&&
          hypot(c.lane.points[0][0]-b.lane.points.at(-1)[0],c.lane.points[0][1]-b.lane.points.at(-1)[1])<5;
        if(along< -5||!opposite&&abs(side)>4.6+d*.35)continue;
        if(opposite||dir<-.62&&abs(side)<4.4+d*.23||c.lane.shared&&b===p.serviceBus){
          // A committed meeting survives the near-side blind spot and the
          // rear axle clearing the other car. Each driver keeps to their right.
          if(c.encounter&&c.encounter.d<d)continue;
          c.encounter={b,d};
          const reach=clamp(along*.5,1.6,12);
          const wish=max(1.28,width*.56);
          const mine=shoulder(c,reach,wish);
          const theirs=r&&!b.dispute?shoulder(b,reach,wish):0;
          const centreGap=c.lane.shared&&b===p.serviceBus?0:(q.x-b.x)*-q.v+(q.z-b.z)*q.u;
          let w=mine;
          if(mine+theirs<width&&centreGap<width){
            // A wall on just one side: use a little more of the open shoulder.
            const shuttle=b===p.serviceBus;
            const extra=shuttle?clamp(width-centreGap+.16,wish,2.9):width-theirs+.19;
            if((shuttle||extra<=2.6)&&roomAt(c,reach,extra)&&roomAt(c,reach*.5,extra)){
              if(shuttle)c.bay=null;
              w=extra;
            }
            else if(!(r&&roomAt(b,reach,width-mine+.19)&&roomAt(b,reach*.5,width-mine+.19))){
              // At a pinch point only one vehicle enters. The other pulls
              // over at the mouth and holds until the passing car clears.
              const wait=!r||b.dispute||c.id>b.id;
              if(wait&&along>0){
                if(!c.bay||c.bay.b!==b){
                  let stop=0,shift=0;
                  for(let k=min(7,reach);k>=-10;k-=1){
                    if(!roomAt(c,k,wish)||!roomAt(c,k+6.2,wish))continue;
                    stop=k;shift=roomAt(c,k,width+.25)&&roomAt(c,k+4,width+.25)?width+.25:wish;
                    if(shift===wish&&k>0)continue;
                    break;
                  }
                  c.bay={b,x:c.x+q.u*stop,z:c.z+q.v*stop,shift};
                }
                const bay=c.bay,left=(bay.x-c.x)*q.u+(bay.z-c.z)*q.v;
                w=bay.shift;
                if(left<-.35&&w&&roomAt(c,-1,0)&&!nearby.some(t=>t!==c&&t!==b&&hypot(t.x-c.x,t.z-c.z)<7)){
                  c.back=true;c.limit=-min(2,-left*1.4);
                }else c.limit=min(c.limit,max(0,left*1.65));
              }else c.limit=min(c.limit,3.25);
            }
          }
          c.offset=w;
          if(c.bay?.b===b&&along>-4.9){
            c.offset=c.bay.shift;
            if(along<=.1)c.limit=0;
            else if(!c.back)c.limit=min(c.limit,max(0,((c.bay.x-c.x)*q.u+(c.bay.z-c.z)*q.v)*1.65));
          }
          if(along>0)c.limit=min(c.limit,4.6);
          // When there was too little room to steer before a head-on
          // stop, make space to turn instead of nudging the bumper in
          // every frame. Recheck the rear at each planning step.
          if(b===p.serviceBus&&!c.bay&&along>0&&along<9&&w&&abs(side)<width+1&&b.speed<.55){
            const backing=c.busReverse>clock;
            if(backing||abs(c.speed)<.25&&b.waitingFor?.(c)){
              const pull=min(w,((c.z-q.z)*q.u-(c.x-q.x)*q.v)+1.08);
              if(roomAt(c,-1,pull)&&roomAt(c,-3,pull)&&b.rearClear(c)&&
                 !nearby.some(t=>t!==c&&t!==b&&hypot(t.x-c.x,t.z-c.z)<7)){
                if(!backing)c.busReverse=clock+1.85;
                c.back=true;c.limit=-1.85;c.offset=pull;
              }
            }
          }
        }else if(dir>.62){
          if(along<=0||abs(side)>width+.35)continue;
          const gap=along-A.length-B.length-1.25;
          c.limit=min(c.limit,max(0,.88*gap+.57*max(0,b.speed)));
        }else if(abs(cross)>.1){
          // Intersection reservation. Estimate arrival and clearance times,
          // break near ties by priority on the right then by stable route id.
          const s=along-side*dir/cross,t=-side/cross;
          if(s<-.4||t< -B.length-1||s>23||t>23)continue;
          // If the shuttle stopped for our crossing, finish clearing
          // the junction. The final bumper sweep still has veto power.
          if(b===p.serviceBus&&b.waitingFor?.(c)&&t>B.length+A.width+.5)continue;
          const ta=s/max(2.2,c.lane.speed),tb=t/max(2.2,b.lane?.speed||b.speed);
          if(abs(ta-tb)>2.55)continue;
          if(!b.lane||t<2||ta>tb+.7||abs(ta-tb)<=.7&&(side>0||side===0&&c.id>b.id))
            c.limit=min(c.limit,max(0,(s-A.length-B.width-1.45)*1.18));
        }
      }
      if(!c.encounter||c.encounter.b!==c.bay?.b)c.bay=null;
      // Check the swept approach before committing to the outside of a bend.
      const reach=clamp(3+c.speed*.78,3,7.5);
      giveWay(c,q,nearby,reach);
      if(!c.back&&(!c.bay||c.limit>1)){
        const safe=w=>roomAt(c,reach,w)&&roomAt(c,reach*.55,w);
        if(!safe(c.offset)){
          const gap=[.85,.42,0,-.45,-.9,-1.3].find(safe);
          c.offset=gap??0;
          c.limit=min(c.limit,gap==null?.85:3.2);
        }
      }
    }
  }
  function follow(c,h){
    const lane=c.lane;
    if(c.airY!=null&&!c.supported)return 0;
    if(c.police&&!lane?.gate){
      const order=c.order;
      c.speed+=clamp((order?.speed||0)-c.speed,-8*h,(c.police==='tank'?2.8:6.8)*h);
      return order?.steer||0;
    }
    if(!lane){
      c.speed-=clamp(c.speed,-h*2.1,h*2.1);
      return 0;
    }
    if(c.distracted>0&&!c.dispute){c.distracted-=h;return 0}
    if(c.wait>0||c.finished||c.dispute){
      c.wait=max(0,c.wait-h);
      c.speed-=clamp(c.speed,-h*(c.dispute?8:4.9),h*4.9);
      return 0;
    }
    const points=lane.points;
    while(c.waypoint<points.length){
      const end=points[c.waypoint],prev=points[c.waypoint-1];
      if((end[0]-prev[0])*(end[0]-c.x)+(end[1]-prev[1])*(end[1]-c.z)>.04)break;
      c.waypoint++;
    }
    if(c.waypoint>=points.length){c.finished=true;return 0}
    const back=c.back;
    const q=path(c,back?-2.65:clamp(2.6+c.speed*.25,2.6,4.55)),offset=c.offset||0;
    const yaw=angle(atan2(q.z+offset*q.u-c.z,q.x-offset*q.v-c.x)-c.a-(back?PI:0));
    let speed=min(c.limit??lane.speed,lane.speed*(c.kin?clamp(1-.24*abs(yaw),.69,1):clamp(1-.65*abs(yaw),.36,1)));
    // Final distance check uses the actual orientation of both bodies, not
    // the nominal lane. Do not touch the human player's steering or throttle.
    for(let i=p.serviceBus?-2:-1;i<active.length;i++){
      const b=i===-2?p.serviceBus:i<0?p:active[i];
      if(b===c||b.car<0||b.ride||b.lift>1.3)continue;
      const x=b.x-c.x,z=b.z-c.z;
      if(abs(x)>13||abs(z)>13)continue;
      const d=(x*cos(c.a)+z*sin(c.a))*(back?-1:1),side=abs(z*cos(c.a)-x*sin(c.a));
      if(d<=0)continue;
      const dir=cos(b.a-c.a),v=abs(sin(b.a-c.a)),A=hull(c),B=hull(b);
      if(dir<-.65&&d<1.25&&side>A.width+B.width+.02)continue;
      if(side>A.width+B.width*abs(dir)+B.length*v+.16)continue;
      let gap=d-A.length-B.length*abs(dir)-B.width*v-.48;
      if(!back&&dir<-.62&&c.encounter?.b===b)gap*=.88;
      if(back)speed=max(speed,-max(0,gap));
      else speed=min(speed,max(0,gap*1.32+max(0,b.speed*dir)*.62));
    }
    speed=back?speed:min(herdLimit(c),yieldToWalker(c,h,speed));
    c.speed+=clamp(speed-c.speed,-6.85*h,2.69*h);
    return clamp(yaw*2.24,-1,1)*(back?-1:1);
  }

  let prepared,base,tuned;
  function chassis(c){
    const m=models[c.car],q=c===p&&p.duelling&&p.raceSetup;
    if(!q)return m;
    if(base!==m||prepared!==q){prepared=q;base=m;tuned=RaceGarage.chassis(m,q)}
    return tuned;
  }
  // A network snapshot (or a bot's lane target) is not a second impact.
  // Keep a short-lived proxy per opponent. Only this screen's contact solver
  // writes to it; a new packet always retains its original pose and velocity.
  const rebounds=new Map();
  function carry(c,start,dt){
    const {u,body}=c,old=rebounds.get(u.pid);
    if(!old||!u.sweepFrom||old.car!==u.car||old.mine!==p.car||
       old.reset!==u.reset||hypot(old.x-start.x,old.z-start.z)>.35)return;
    if(!u.patrolBody&&cos(p.a-start.a)<.55)return;
    const age=clock-old.at;
    if(u.remote&&u.sampleAge<age)old.hold=min(old.hold,age);
    if(age>old.hold+.52)return;
    // Keep the normal impulse until measurements from after contact arrive.
    // Then blend both speed and trajectory, limiting positional payback.
    const mix=clamp((age-old.hold)/.38,0,1);
    const k=1-exp(-dt*((old.shunt?.43:1.35)+mix*15));
    const [mx,mz]=velocity(body);
    const vx=old.vx+(mx-old.vx)*k,vz=old.vz+(mz-old.vz)*k;
    const x=c.dx-vx*dt,z=c.dz-vz*dt;
    const w=mix*min(1,dt*(u.remote?3+mix*5:2.4)/(hypot(x,z)||1));
    c.dx=vx*dt+w*x;c.dz=vz*dt+w*z;
    setVelocity(body,vx,vz);
    body.spin=old.spin*exp(-dt*8);
    c.da=body.spin*dt*(1-mix)+clamp(c.da,-dt*2.9,dt*2.9)*mix;
    body.impactDamage=old.impactDamage;
    c.rebound=old;
  }
  // Sample the road itself along the direction of travel. Tyre displacement,
  // a kerb, one rock or banking across the road must not change the governor.
  function roadGrade(dt){
    if(p.hover||p.car<0||p.ride)return 0;
    if(p.airY!=null&&!p.supported)return p.driveGrade||0;
    const u=cos(p.a),v=sin(p.a);
    const sample=d=>world.ground(p.x+u*d,p.z+v*d);
    const a=sample(-4),b=sample(4),c=sample(-2),d=sample(2);
    const inner=c==null||d==null?0:(d-c)*.25;
    const outer=a==null||b==null?inner:(b-a)*.125;
    // Both spans must agree on the sign. Bound the less reliable span
    // near the lip of a drop, before the front tyres leave the ground.
    const r=inner*outer<=0?0:Math.sign(inner)*min(.32,abs(inner),abs(outer));
    const prev=p.driveGrade??r;
    return prev+(r-prev)*(1-exp(-dt*4.8));
  }
  function levelSpeed(car){
    return car===11?35:car===10?30:car===0?19+10/3.6:19;
  }
  function step(dt,gas=0,steering=0,motor=0,wear=0,brake=false,peers=[]){
    if(!dt||p.inside)return 0;
    // A club loan or seller's demonstration shares only its model number
    // with an owned vehicle. Do not copy the owner's engine upgrades.
    if(p.marketDemo&&!p.stolen)motor=0;
    let rolled=0;
    if(p.engineDead){gas=0;steering=0;brake=true}
    clock+=dt;scanIn-=dt;
    if(p.peerTouch&&(p.peerTouch.ttl-=dt)<=0)p.peerTouch=null;
    if(!p.duelling&&scanIn<=0){scanIn=.42;scan()}
    // Leave the two rows of the public car show clear of ambient traffic.
    if(p.liveMeet)for(let i=active.length-1;i>=0;i--){
      const u=active[i];if(!u.police&&!u.kin&&Math.abs(u.x+1572)<24&&Math.abs(u.z-119)<6.6)remove(u);
    }
    for(const c of active)if(c.police&&(gate.length||p.serviceBus||c.lane?.meeting))patrolLane(c);
    think-=dt;if(think<=0){think=.1;plan()}
    const driver=p.car>=0&&!p.ride;
    // Give way on overrun. A driver deliberately holding the throttle
    // can still make contact, unlike ambient traffic.
    const incoming=p.speed,herdSpeed=driver&&(brake||abs(gas)<.65)?herdLimit(p):Infinity;
    p.yieldingHerd=herdSpeed<1;
    if(driver&&p.vy==null)groundCar(p);
    p.ramDelay=max(0,(p.ramDelay||0)-dt);
    p.handbrake=driver&&brake&&!p.hover;
    if(driver)p.sweepFrom={x:p.x,z:p.z,a:p.a,y:p.airY??p.roadY};
    const flats=p.hover?0:(p.flatMask||0);
    const count=(flats&1)+((flats>>1)&1)+((flats>>2)&1)+((flats>>3)&1);
    steering=clamp(steering,-1,1);
    if(flats){
      const pull=(flats&1?-1:0)+(flats&2?1:0)+(flats&4?-.38:0)+(flats&8?.38:0);
      steering=clamp(steering*(1-.09*count)+pull*.16,-1,1);
    }
    const kit=p.duelling&&p.raceSetup;
    const boost=kit&&kit.nitro>0&&p.nitro&&gas>0&&p.speed>2&&!brake&&!p.hover;
    p.raceHit=null;
    const pass=kit&&p.passRush&&gas>0&&!brake;
    // Cup builds have a server-side speed envelope. Free driving keeps
    // the same engine, wear and puncture penalties on either side of a hill.
    const grade=p.driveGrade=kit?0:roadGrade(dt);
    const relief=clamp(-grade*(grade>0?14:17),-4.1,4.5);
    const top=(kit?RaceGarage.top(kit,motor,boost,pass):levelSpeed(p.car)+motor*2+relief)*(1-min(.34,wear*.006))/(1+.82*count);
    const model=kit?chassis(p):models[p.car];
    // A peer owns its next packet. Resolve both chassis on local copies,
    // retaining the swept path even when the other client brakes mid-frame.
    const contacts=[],limits=[];
    // Unlike a network proxy the scheduled shuttle has one persistent
    // chassis. Sweep it alongside ALL local vehicles on the same substeps.
    const bus=p.serviceBus,from=bus?.sweepFrom||bus;
    let dxBus=0,dzBus=0,daBus=0;
    if(bus){
      dxBus=bus.x-from.x;dzBus=bus.z-from.z;daBus=angle(bus.a-from.a);
      bus.x=from.x;bus.z=from.z;bus.a=from.a;
      bus.hitDelay=max(0,(bus.hitDelay||0)-dt);
    }
    function meetBus(other){
      if(abs(bus.x-other.x)>8||abs(bus.z-other.z)>8)return;
      const x=bus.x,z=bus.z,closing=impact(other,bus);
      if(closing>.02||hypot(bus.x-x,bus.z-z)>.001){
        dxBus=dzBus=daBus=0;
        if(closing>.22)bus.contact(closing,false,other===p);
        bus.speed=bus.sway=bus.spin=0;
      }
    }
    if(driver)for(const u of peers){
      if(u===bus||!u.peer||u.stale||u.car<0||u.ride||u.inside)continue;
      const range=hypot(u.x-p.x,u.z-p.z);
      // A delayed perpendicular approach can still show a car far down
      // the other road. Test its reserved crossing before culling the body.
      if(range>(u.here&&cos(p.a-u.to.a)<-.85?18:12)&&!u.crossing)continue;
      if((u.here||u.crossing)&&!p.hover&&!p.hitDelay&&p.speed>2.5&&u.v>=0&&
         !p.lift&&!u.lift&&(u.crossing||cos(p.a-u.to.a)<-.93)){
        const nx=cos(p.a),nz=sin(p.a),dx=u.to.x-p.x,dz=u.to.z-p.z;
        const gap=dx*nx+dz*nz,side=dz*nx-dx*nz;
        const length=hull(p).length+hull(u).length;
        if(u.crossing&&abs(world.ground(u.x,u.z)-world.ground(p.x,p.z))<2.3){
          const {at,tangent,x,z,gx,gz}=u.crossing;
          // A late coasting sample can project the entire car past the
          // junction before the other chassis arrives. Keep it within the
          // sweep until a measured pose actually clears the crossing.
          if(abs(cos(p.a-u.to.a))<.4){
            const offset=(u.x-x)*gx+(u.z-z)*gz;
            const end=max(-hull(u).length*.5,(u.to.x-x)*gx+(u.to.z-z)*gz);
            if(offset>end){u.x-=gx*(offset-end);u.z-=gz*(offset-end)}
          }
          limits.push({nx,nz,edge:at-hull(p).length-hull(u).width*tangent+.1,far:range>12});
        }else if(u.here&&gap>0&&abs(side)<(hull(p).width+hull(u).width)*.90&&
           abs((world.ground(u.x,u.z)??0)-(world.ground(p.x,p.z)??0))<2.3){
          const edge=((u.here.x+u.to.x)*nx+(u.here.z+u.to.z)*nz-length+.24)*.5;
          limits.push({nx,nz,edge});
        }
      }
      if(range>12&&u.crossing)continue;
      const start=u.sweepFrom||u;
      const body={...u,x:start.x,z:start.z,a:start.a,spin:0,speed:u.speed??u.travelSpeed??0,
        airY:u.lift>0?(world.ground(u.x,u.z)??0)+u.lift:undefined};
      // For a confirmed rear tap, cover the last fraction of the closing
      // path. Side-by-side cars and separate elevations still cannot collide.
      if(u.contact&&!p.hitDelay&&u.contact.speed>p.speed+3&&cos(u.a-p.a)>.94){
        const ax=cos(p.a),az=sin(p.a),x=p.x-u.x,z=p.z-u.z;
        const gap=x*ax+z*az-hull(p).length-hull(u).length;
        if(gap>-.3&&gap<min(.85,(u.contact.speed-p.speed)*.135)&&
           abs(z*ax-x*az)<(hull(p).width+hull(u).width)*.84){
          const d=max(.01,gap+.04);
          const test={...body,x:u.x+ax*d,z:u.z+az*d,speed:u.contact.speed};
          delete u.contact;
          if(impact(p,test)>.45){u.speed=test.speed;continue}
        }
      }
      const c={u,body,dx:u.x-start.x,dz:u.z-start.z,da:Math.atan2(sin(u.a-start.a),cos(u.a-start.a))};
      if(!u.courseBody)carry(c,start,dt);
      contacts.push(c);
    }
    rebounds.clear();
    let peak=max(hypot(dxBus,dzBus)/dt,driver?hypot(p.speed,p.sway):0);
    for(const c of contacts)peak=max(peak,hypot(c.dx,c.dz)/dt);
    for(const c of active)peak=max(peak,hypot(c.speed,c.sway));
    // Bound both the ballistic time step and the distance travelled through
    // static obstacles. A dropped frame must not skip a corner or a bumper.
    const n=max(1,Math.ceil(dt*max(90,(peak+1)/.145))),h=dt/n;
    for(let i=0;i<n;i++){
      if(bus){bus.x+=dxBus/n;bus.z+=dzBus/n;bus.a+=daBus/n}
      if(driver){
        if(p.airY==null||p.supported||p.hover){
          const v=abs(p.speed),braking=gas*p.speed<0;
          const pull=v<8?model.launch+(model.mid-model.launch)*v/8:
            model.mid+(model.high-model.mid)*min(1,(v-8)/11);
          // Reverse stays in its low gear. Do not shift through the forward
          // torque curve while backing out of a tight alley.
          const traction=gas<0?min(model.launch,3.65):kit?pull*RaceGarage.pull(kit,v,boost):pull;
          // Handbrake locks the rear. Do not feed full engine thrust into
          // the slide, even on a tuned electric car.
          const force=braking?model.brakes:p.handbrake?min(traction*.21,1.65):
            traction+v*.12+motor*.74+(pass&&!boost?2.6:0);
          const thrust=gas/(1+.31*count)*force;
          // Hill hold must still be able to release with punctured tyres,
          // including when backing up. At rest the pedal stays neutral.
          const reserve=gas?traction*.79/(1+.31*count):model.coast;
          const slope=p.hover?0:kit?sin(p.roadPitch||0)*(p.car===7&&p.roadPitch>0?1.55:3.2):
            clamp(grade*4.9,-reserve,reserve);
          const before=p.speed;
          let acceleration=thrust-(braking?0:p.speed*.12)-slope;
          // Scrub speed gradually in a sustained hard bend. Lane changes,
          // counter-steering, manual drift, reverse and flight stay free.
          if(gas>0&&p.speed>11&&p.turn*steering>.72&&!p.handbrake&&!p.hover){
            const lock=clamp((p.lockTime-.20)/.32,0,1)*clamp((abs(p.turn)-.72)/.28,0,1);
            const target=-min(5.8,(p.speed-11)*.68);
            acceleration+=min(0,target-acceleration)*lock;
          }
          p.speed+=h*acceleration;
          if(p.handbrake)p.speed-=clamp(p.speed,-h*3.4,h*3.4);
          else if(!gas)p.speed-=clamp(p.speed,-model.coast*h,model.coast*h);
          // Carry momentum onto the next climb. Do not snap to the new
          // ceiling at the bottom of a dip or after an impact from behind.
          if(p.speed>top)p.speed=min(p.speed,max(top,before-h*(kit?3.45:2.55+max(0,slope))));
          if(p.speed< -6)p.speed=max(p.speed,min(-6,before+h*13));
        }
        const ox=p.x,oz=p.z,contact=!p.hover&&(p.airY==null||p.supported);
        if(p.engineDead&&contact){p.speed-=clamp(p.speed,-h*8,h*8);p.sway*=exp(-h*8)}
        if(contact&&abs(p.speed)>herdSpeed){
          p.speed=Math.sign(p.speed)*max(herdSpeed,abs(p.speed)-h*10.4);
        }
        if(contact&&p.trailGrip&&!p.engineDead)p.trailGrip(h,gas);
        move(p,h,steering,gas,limits);
        if(bus)meetBus(p);
        for(const c of contacts){
          const b=c.body;
          const x=b.x+c.dx/n,z=b.z+c.dz/n;
          if(c.rebound&&!world.pass(b,x,z)){
            // Do not push a locally predicted rebound through a wall.
            c.dx=c.dz=c.da=b.speed=b.sway=b.spin=0;
          }else{
            b.x=x;b.z=z;b.a+=c.da/n;
          }
          const before=p.speed;
          const hit=impact(p,b);
          if(hit>.45){
            if(c.u.patrolBody&&hit>6&&!c.hit&&!p.ramDelay&&gas*before>0&&abs(before)>4){
              c.u.onRam?.(hit);p.ramDelay=.75;
            }
            c.hit=true;
            // A patrol or oncoming lane follows the shared race clock.
            // Never export a predicted rebound back into that clock.
            if(c.u.courseBody){
              if(c.u.kind==='traffic'&&cos(p.a-b.a)<-.6){
                // Off-centre hits already turn the car. Break a dead-centre
                // head-on lock towards the escape lane, not into the shoulder.
                if(abs(p.sway||0)<2.7)p.sway=c.u.open*2.7;
              }
              continue;
            }
            // Front and crossing impacts already have a shared stop plane.
            if((c.u.patrolBody||cos(p.a-b.a)>.55)&&c.u.pid&&c.u.sweepFrom){
              const [vx,vz]=velocity(b);
              c.dx=vx*dt;c.dz=vz*dt;c.da=b.spin*dt;
              if(!c.rebound){
                const shunt=c.u.remote&&before-p.speed>2&&c.u.run;
                const delay=shunt?c.u.sampleAge:c.u.captureAge;
                const hold=c.u.remote?clamp((delay||0)+.32*(c.u.cadence||0),.085,shunt?1.04:.62):.20;
                c.rebound={at:clock,hold,shunt,car:b.car,mine:p.car,reset:c.u.reset};
              }
            }else c.dx=c.dz=0;
            if(before-p.speed>2&&c.u.remote&&!c.u.patrolBody)p.peerTouch={pid:c.u.pid,ttl:.19};
          }
        }
        if(contact&&(p.airY==null||p.supported)&&!p.hover){
          const along=abs((p.x-ox)*cos(p.a)+(p.z-oz)*sin(p.a));
          rolled+=min(along,h*(abs(p.speed)+.25))/max(.7,cos(p.roadPitch||0));
        }
      }
      for(const c of active){
        if(c.police||c.lane||c.speed||c.sway||c.spin||c.airY!=null||c.dip||c.shock||c.pitchKick||c.pitchRate)move(c,h,follow(c,h));
        else if(c.hitDelay>0)c.hitDelay=max(0,c.hitDelay-h);
      }
      for(let j=0;j<active.length;j++){
        if(p.hiddenTraffic?.(active[j]))continue;
        if(bus)meetBus(active[j]);
        if(driver){
          const other=active[j],dx=other.x-p.x,dz=other.z-p.z;
          const approach=p.speed*(dx*cos(p.a)+dz*sin(p.a));
          const hit=impact(p,other);
          if(hit>6&&gas&&gas*(dx*cos(p.a)+dz*sin(p.a))>0&&approach>4*hypot(dx,dz)&&!p.ramDelay)other.onRam?.(hit);
          if(hit>2)p.ramDelay=.75;
        }
        for(let k=0;k<j;k++){
          if(p.hiddenTraffic?.(active[k]))continue;
          const a=active[j],b=active[k],closing=impact(a,b);
          if(closing>0&&a.lane&&b.lane&&!a.police&&!b.police&&!a.dispute&&!b.dispute)onCrash(a,b,closing);
        }
      }
    }
    if(bus){
      bus.pitchKick=clamp((bus.pitchKick||0)+dt*(bus.pitchRate||0),-.095,.095)*exp(-dt*8);
      bus.pitchRate=(bus.pitchRate||0)*exp(-dt*15);bus.bank=(bus.bank||0)*exp(-dt*7);
      if(p.ride===bus.pid)Object.assign(p,{x:bus.x,z:bus.z,a:bus.a,speed:bus.speed});
    }
    for(const {u,body,hit,rebound} of contacts){
      if(u.courseBody)continue;
      u.x=body.x;u.z=body.z;
      if(hit||rebound){u.a=body.a;u.speed=body.speed;u.sway=body.sway;u.spin=body.spin}
      if(rebound){
        if(u.remote)u.recovering=1.2;
        const [vx,vz]=velocity(body);
        rebounds.set(u.pid,{...rebound,x:body.x,z:body.z,vx,vz,spin:body.spin,impactDamage:body.impactDamage});
      }
    }
    // Signed motion after all substeps. A rebound is an impulse, not
    // sustained brake force. Never feed this telemetry back into physics.
    if(driver&&p.passengers?.length){
      const acc=(p.speed-incoming)/dt;
      const yaw=p.handbrake||abs(p.spin||0)>.1?0:p.yawRate||0;
      p.driveCue=[+(p.handbrake||gas*incoming<0),abs(acc)<=18?Math.round(acc*100)/100:0,
        Math.round(clamp(yaw,-2.4,2.4)*1000)/1000,Math.round(clamp(gas,-1,1)*100)/100];
    }else p.driveCue=null;
    return rolled;
  }
  function reset(){
    p.driveGrade=undefined;p.driveCue=null;p.raceHit=null;p.passRush=false;rebounds.clear();groundCar(p);scanIn=0;strain=0;slip=null;p.peerTouch=null;
  }
  function remove(c){
    const i=active.indexOf(c);if(i<0)return false;
    active.splice(i,1);
    if(c.lane)lastSeen.set(c.id,clock+45);
    return true;
  }
  return {step,reset,remove,honk,toggleFlight,levelSpeed,traffic:()=>active,spawn,impact,surface,presentCars};
};
