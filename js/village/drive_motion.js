// SI units. X points east, Z points south, positive heading turns right.
// The hull follows two axles until contact is lost. Controls act through
// the tyres, so changing input mid-jump cannot change the path of the car.
window.KubachiDriveMotion=function(world,p,onDamage=()=>{}){
  const {abs,hypot,sin,cos,atan2,min,max,exp,PI}=Math;
  const clamp=(v,lo,hi)=>max(lo,min(v,hi)),angle=v=>atan2(sin(v),cos(v));
  const G=9.81, masses=[1075,1005,1110,1285,1570,2585,2110,1920,2200,1450,1580,2020];
  const models=world.atlas.garage.map((spec,i)=>{
    const [L,W,H,B,F,R,O]=spec.slice(1,8).map(x=>x*.001),m=masses[i]||1300;
    return {length:L*.5,width:W*.5,height:H,wheelbase:B,front:L*.5-O,rear:L*.5-O-B,
      trackF:F*.5,trackR:R*.5,invm:1/m,invi:12/(m*(L*L+W*W))};
  });
  function surface(c){
    const {x,z,a}=c,m=models[c.car],u=cos(a),v=sin(a),mid=world.ground(x,z);
    if(mid==null)return null;
    const at=(along,side)=>world.ground(x+u*along-v*side,z+v*along+u*side)??mid;
    const fl=at(m.front,-m.trackF),fr=at(m.front,m.trackF);
    const rl=at(m.rear,-m.trackR),rr=at(m.rear,m.trackR);
    const front=(fl+fr)*.5,rear=(rl+rr)*.5,slope=(front-rear)/m.wheelbase;
    const height=clamp(rear-slope*m.rear,mid-.082,mid+.59);
    return {height,pitch:clamp(Math.atan(slope),-.77,.77),
      roll:clamp(atan2(fl+rl-fr-rr,2*(m.trackF+m.trackR)),-.58,.58)};
  }
  function groundCar(c){
    c.sway=c.spin=c.vy=c.shock=c.dip=c.bank=c.pitchKick=c.pitchRate=0;c.airY=undefined;
    c.roadY=c.roadPitch=c.roadRoll=undefined;
    c.flightPitch=c.flightRoll=c.rollRate=c.lift=c.airTime=c.hitDelay=0;
    c.turn=0;c.handbrake=c.drifting=false;c.supported=false;c.hover=false;c.descend=false;
  }
  function setRoad(c,r){
    c.roadY=r.height;c.roadPitch=r.pitch;c.roadRoll=r.roll;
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
    c.shock+=h*(-255*c.dip-16*c.shock);
    c.dip=clamp(c.dip+h*c.shock,-.104,.055);
    c.bank*=exp(-h*5.4);
    c.pitchRate+=h*(-155*c.pitchKick-14*c.pitchRate);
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
    if(p.ride||p.inside||p.car!==11)return false;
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
  function integrateHeight(c,h){
    const r=surface(c);if(!r)return;
    if(c.hover){hover(c,h,r);return}
    if(c.roadY==null)setRoad(c,r);
    const y=c.airY??c.roadY,supportVelocity=(r.height-c.roadY)/h;
    const nextY=y+c.vy*h-.5*G*h*h, nextV=c.vy-G*h;
    // Release when the surface recedes faster than free fall. Tiny changes in
    // slope and paving seams are taken up by suspension travel.
    const airborne=c.airY!=null;
    const release=abs(c.speed)>2.25&&nextV-supportVelocity>.26&&nextY>r.height;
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
        c.flightPitch=c.roadPitch;
        c.flightRoll=c.roadRoll;
        // Carry the changing bank of the last loaded axle off the edge.
        c.rollRate=clamp((r.roll-c.roadRoll)/h,-.65,.65);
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
      c.turn*=exp(-h*3);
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
      // Reject one-frame terrain discontinuities as launch ramps.
      c.vy=clamp(supportVelocity,-abs(c.speed)*.87,abs(c.speed)*.87);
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
  function move(c,h,steer,gas=0){
    if(c.roadY==null){const r=surface(c);if(r){setRoad(c,r);c.vy=c.speed*Math.tan(r.pitch)}}
    suspension(c,h);
    const flying=c.airY!=null&&!c.supported;
    c.drifting=false;
    if(!flying||c.hover){
      c.turn+=(steer-c.turn)*(1-exp(-h*(steer?12:22)));
      const skid=c.handbrake&&!c.hover&&c.speed>3.2;
      const rate=c.turn*(c.hover?1.12:clamp(c.speed*.72,-1.58,1.58)/(1+abs(c.speed)*.052));
      // With the rear axle locked, yaw the body faster than the velocity vector.
      if(skid){
        const [x,z]=velocity(c);
        if(rotate(c,c.a+rate*h*1.62))setVelocity(c,x,z);
        c.sway*=exp(-1.38*h);
      }else{
        if(abs(rate)>.0001)rotate(c,c.a+h*rate);
        c.sway-=clamp(c.sway,-h*7.7,h*7.7);
        c.sway*=exp(-1.16*h);
      }
      c.drifting=skid&&abs(c.sway)>1.15;
    }
    let [vx,vz]=velocity(c);
    if(abs(c.spin)>.0001){
      if(rotate(c,c.a+c.spin*h))setVelocity(c,vx,vz);
      else c.spin=0;
      c.spin*=exp(-h*(flying?.06:2.8));
    }
    const x=c.x+vx*h,z=c.z+vz*h;
    if((vx||vz)&&!displace(c,x,z)){
      // Keep the free tangent on a glancing hit. Never carry a chassis
      // through a wall during rotation or overlap correction.
      const slideX=()=>abs(vx)>.015&&displace(c,x,c.z);
      const slideZ=()=>abs(vz)>.015&&displace(c,c.x,z);
      const free=abs(vx)>abs(vz)?(slideX()?1:slideZ()?2:0):(slideZ()?2:slideX()?1:0);
      const hit=hypot(free===1?0:vx,free===2?0:vz);
      const bounce=hit>3?-.106:0;
      setVelocity(c,vx*(free===1?.986:bounce),vz*(free===2?.986:bounce));
      if(hit>3.8)strike(c,hit,'wall',free===1?0:vx,free===2?0:vz);
      if(c===p&&!flying&&gas)strain+=h;
      if(c.lane)c.stalled=(c.stalled||0)+h;
    }else if(c.lane&&abs(c.speed)>.3)c.stalled=0;
    if(c===p&&!c.hover)unpin(c,h,gas,steer);
    integrateHeight(c,h);
  }
  // Oriented rectangles in the ground plane, with vertical overlap checked
  // separately so a jump above another car does not hit its invisible roof.
  const tank=models[7]&&{...models[7],width:1.23,invm:1/9700,invi:12/(9700*(4.36**2+2.46**2))};
  const hull=c=>c.police==='tank'?tank:models[c.car];
  function impact(a,b){
    const A=hull(a),B=hull(b);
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
      const elasticity=.08+.13*clamp(closing/6,0,1);
      const impulse=(1+elasticity)*closing/(inv+ta*ta*A.invi+tb*tb*B.invi);
      sa-=ta*impulse*A.invi;sb+=tb*impulse*B.invi;
      const slide=(xa-xb)*tx+(za-zb)*tz+la*sa-lb*sb;
      const friction=clamp(slide/(inv+la*la*A.invi+lb*lb*B.invi),-.42*impulse,.42*impulse);
      const jx=impulse*nx+friction*tx,jz=impulse*nz+friction*tz;
      setVelocity(a,xa-jx*A.invm,za-jz*A.invm);
      setVelocity(b,xb+jx*B.invm,zb+jz*B.invm);
      a.pitchRate=clamp((a.pitchRate||0)-(ax*jx+az*jz)*A.invm*.135,-1.4,1.4);
      b.pitchRate=clamp((b.pitchRate||0)+(bx*jx+bz*jz)*B.invm*.135,-1.4,1.4);
      a.spin=clamp(sa-la*friction*A.invi,-2.91,2.91);
      b.spin=clamp(sb+lb*friction*B.invi,-2.91,2.91);
      a.bank=clamp((az*jx-ax*jz)*A.invm*.014,-.103,.103);
      b.bank=clamp((bx*jz-bz*jx)*B.invm*.014,-.103,.103);
      if(impulse*A.invm>.41&&a.lane)a.wait=max(a.wait,.28);
      if(impulse*B.invm>.41&&b.lane)b.wait=max(b.wait,.28);
      strike(a,impulse*A.invm,'car',nx,nz,la*nx+touch*tx,la*nz+touch*tz);
      strike(b,impulse*B.invm,'car',-nx,-nz,lb*nx-tb*tx,lb*nz-tb*tz);
    }
    const fix=min(.14,max(0,depth-.001));
    if(fix){
      let ma=fix*A.invm/inv;
      if(!displace(a,a.x-ma*nx,a.z-ma*nz))ma=0;
      const mb=fix-ma;
      if(!displace(b,b.x+mb*nx,b.z+mb*nz)&&ma)displace(a,a.x-mb*nx,a.z-mb*nz);
    }
    return max(0,closing);
  }
  // Keep local traffic as actual vehicles between ticks. Time determines
  // where a distant vehicle joins the simulation, never where an impacted
  // vehicle should teleport back to.
  const lanes=world.atlas.routes.map((points,id)=>{
    const xs=points.map(a=>a[0]),zs=points.map(a=>a[1]);
    return {id,points,speed:3.8+id%5*.57,x0:min(...xs),z0:min(...zs),x1:max(...xs),z1:max(...zs)};
  });
  const active=[],lastSeen=new Map();
  let scanIn=0,clock=0;
  function spawn(id,x,z,a,car,speed=0){
    const c={pid:'lane'+id,id,x,z,a,car,paint:id%7,inside:0,speed,wait:0,stalled:0};
    groundCar(c);
    active.push(c);
    return c;
  }
  function scan(){
    const t=Date.now()/1000;
    for(let i=active.length-1;i>=0;i--){
      const c=active[i],d=hypot(c.x-p.x,c.z-p.z);
      if(c.police)continue;
      if(d>87||d>35&&(c.stalled>2||c.finished)||!world.ready(c.x,c.z)){
        active.splice(i,1);lastSeen.set(c.id,clock+9);
      }
    }
    let slots=3-active.filter(c=>!c.police).length;
    if(slots<=0)return;
    const candidates=[];
    for(const lane of lanes){
      const {id,x0,z0,x1,z1,speed,points}=lane;
      if(p.x<x0-76||p.x>x1+76||p.z<z0-76||p.z>z1+76)continue;
      if(lastSeen.get(id)>clock||active.some(c=>c.id===id))continue;
      const at=(t*speed/4.5+id*52.75)%(points.length+31);
      if(at>=points.length-2)continue;
      const i=Math.floor(at),[x,z]=points[i],[X,Z]=points[i+1];
      const u=x+(X-x)*(at-i),v=z+(Z-z)*(at-i),a=atan2(Z-z,X-x);
      const d=hypot(u-p.x,v-p.z);
      if(d<16||d>76||!world.ready(u,v)||hypot(u+6,v+1)<10)continue;
      candidates.push({x:u,z:v,a,car:[0,3,1][id%3],lane,i,d});
    }
    candidates.sort((a,b)=>a.d-b.d);
    for(const c of candidates){
      if(active.some(u=>hypot(c.x-u.x,c.z-u.z)<9)||!world.pass(c,c.x,c.z))continue;
      // An unstreamed model must never become an invisible roadblock.
      if(world.orderCar?.(c.car)===false)continue;
      const {lane}=c,m=spawn(lane.id,c.x,c.z,c.a,c.car,lane.speed);
      m.lane=lane;m.waypoint=c.i+1;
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
  function follow(c,h){
    const lane=c.lane,drivers=active;
    if(c.airY!=null&&!c.supported)return 0;
    if(c.police){
      const order=c.order;
      c.speed+=clamp((order?.speed||0)-c.speed,-8*h,(c.police==='tank'?2.8:6.8)*h);
      return order?.steer||0;
    }
    if(!lane){
      c.speed-=clamp(c.speed,-h*2.1,h*2.1);
      return 0;
    }
    if(c.wait>0||c.finished){
      c.wait=max(0,c.wait-h);
      c.speed-=clamp(c.speed,-h*4.9,h*4.9);
      return 0;
    }
    let target=lane.points[c.waypoint];
    while(target&&hypot(target[0]-c.x,target[1]-c.z)<2.72)target=lane.points[++c.waypoint];
    if(!target){c.finished=true;return 0}
    const yaw=angle(atan2(target[1]-c.z,target[0]-c.x)-c.a);
    let speed=lane.speed*clamp(1-.52*abs(yaw),.42,1);
    // A driver may brake for a slow vehicle in its own lane, never move
    // either object sideways or override the human player's throttle.
    for(let i=-1;i<drivers.length;i++){
      const b=i<0?p:drivers[i];
      if(b===c||b.car<0||b.ride||b.lift>1.3)continue;
      const x=b.x-c.x,z=b.z-c.z,d=x*cos(c.a)+z*sin(c.a),side=abs(z*cos(c.a)-x*sin(c.a));
      if(d<=0||d>12||side>1.47||cos(c.a-b.a)<.34)continue;
      const room=d-models[c.car].length-models[b.car].length-.89;
      speed=min(speed,max(0,room*.86+max(0,b.speed)*.72));
    }
    speed=yieldToWalker(c,h,speed);
    c.speed+=clamp(speed-c.speed,-5.2*h,2.69*h);
    return clamp(yaw*2.24,-1,1);
  }
  function step(dt,gas=0,steering=0,motor=0,wear=0,brake=false){
    if(!dt||p.inside)return 0;
    let rolled=0;
    if(p.engineDead){gas=0;steering=0;brake=true}
    clock+=dt;scanIn-=dt;
    if(scanIn<=0){scanIn=.42;scan()}
    const driver=p.car>=0&&!p.ride;
    if(driver&&p.vy==null)groundCar(p);
    p.ramDelay=max(0,(p.ramDelay||0)-dt);
    p.handbrake=driver&&brake&&!p.hover;
    if(driver)p.sweepFrom={x:p.x,z:p.z,a:p.a,y:p.airY??p.roadY};
    const top=((p.car===11?35:p.car===10?30:19)+motor*2)*(1-min(.34,wear*.006));
    let peak=driver?hypot(p.speed,p.sway):0;
    for(const c of active)peak=max(peak,hypot(c.speed,c.sway));
    // Bound both the ballistic time step and the distance travelled through
    // static obstacles. A dropped frame must not skip a corner or a bumper.
    const n=max(1,Math.ceil(dt*max(90,(peak+1)/.145))),h=dt/n;
    for(let i=0;i<n;i++){
      if(driver){
        if(p.airY==null||p.supported||p.hover){
          const thrust=gas*(gas*p.speed<0?14:(p.car===11?12.1:p.car===10?9.2:6.8)+motor);
          const slope=p.hover?0:sin(p.roadPitch||0)*3.2;
          p.speed+=h*(thrust-p.speed*.12-slope);
          if(p.handbrake)p.speed-=clamp(p.speed,-h*3.4,h*3.4);
          else if(!gas)p.speed-=clamp(p.speed,-4*h,4*h);
          // Impacts can carry the vehicle above the power-limited speed.
          if(p.speed>top)p.speed=max(top,p.speed-h*9);
          if(p.speed< -6)p.speed=min(-6,p.speed+h*13);
        }
        const ox=p.x,oz=p.z,contact=!p.hover&&(p.airY==null||p.supported);
        if(p.engineDead&&contact){p.speed-=clamp(p.speed,-h*8,h*8);p.sway*=exp(-h*8)}
        move(p,h,steering,gas);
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
        if(driver){
          const other=active[j],dx=other.x-p.x,dz=other.z-p.z;
          const approach=p.speed*(dx*cos(p.a)+dz*sin(p.a));
          const hit=impact(p,other);
          if(hit>6&&gas&&gas*(dx*cos(p.a)+dz*sin(p.a))>0&&approach>4*hypot(dx,dz)&&!p.ramDelay)other.onRam?.(hit);
          if(hit>2)p.ramDelay=.75;
        }
        for(let k=0;k<j;k++)impact(active[j],active[k]);
      }
    }
    return rolled;
  }
  function reset(){
    groundCar(p);scanIn=0;strain=0;slip=null;
  }
  function remove(c){
    const i=active.indexOf(c);if(i<0)return false;
    active.splice(i,1);
    if(c.lane)lastSeen.set(c.id,clock+45);
    return true;
  }
  return {step,reset,remove,toggleFlight,traffic:()=>active,spawn,impact,surface};
};
