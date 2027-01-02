// Local residents use the same car dimensions and ground heights as the driver.
// Resolve only a real contact, including a glancing corner or a reversing car.
window.KubachiPedestrians=function(world,onHit,onFall){
  const {cos,sin,min,max,hypot,abs,atan2,exp,ceil,PI}=Math;
  const memory=new Map(),clamp=(x,a,b)=>min(b,max(a,x));
  // Use the same sweeps and recovery on the rider, the pedestrian and
  // observing clients. A rider has no car index and no bumper or chassis.
  const horseBody=[null,2100,630,1670];
  const mounted=c=>c.car<0&&c.horse&&!c.hit&&!c.ride&&!c.riding&&!c.inside&&!c.stale&&!c.away&&!c.duelling;
  function contact(c,u,dt,ox=u.x,oz=u.z,radius=.215){
    const horse=mounted(c);
    if(c.car<0&&!horse)return;
    const [,L,W,H]=horse?horseBody:world.atlas.garage[c.car],l=L/2000,w=W/2000;
    const dx=u.x-c.x,dz=u.z-c.z;
    const start=dt>0?c.sweepFrom:null;
    const speed=c.speed||0,side=horse?0:c.sway||0;
    const endA=cos(c.a),endB=sin(c.a);
    const sx=start?c.x-start.x:dt*(speed*endA-side*endB);
    const sz=start?c.z-start.z:dt*(speed*endB+side*endA);
    if(horse&&start&&hypot(sx,sz)>2+dt*16)return;
    const range=6+hypot(sx,sz);
    if(dx*dx+dz*dz>range*range)return;
    const y=u.footY??world.ground(u.x,u.z);
    let bottom=horse?c.supportY??world.ground(c.x,c.z):c.airY??c.roadY??world.ground(c.x,c.z);
    if(bottom!=null&&c.airY==null)bottom+=c.lift||0;
    if(y==null||bottom==null)return;
    // Sweep both moving bodies in world coordinates. The end-of-frame
    // velocity can already be zero after braking or hitting a wall.
    const yaw=start?atan2(sin(c.a-start.a),cos(c.a-start.a)):0;
    const travelX=sx+ox-u.x,travelZ=sz+oz-u.z;
    const n=max(1,min(80,ceil((hypot(travelX,travelZ)+abs(yaw)*l)/.09)));
    // Network interpolation eases towards a target, so its instantaneous
    // velocity can spike just after a packet. Bound the impulse separately.
    const limit=horse&&start?min(dt/(start.dt||dt),dt*min(13,abs(speed))/max(.0001,hypot(sx,sz))):
      c.remote?min(1,dt*(c.travelSpeed||abs(speed))/max(.0001,hypot(sx,sz))):1;
    const vx=start?sx/dt*limit:speed*endA-side*endB,vz=start?sz/dt*limit:speed*endB+side*endA;
    const spin=horse?0:start?clamp(yaw/dt,-3,3):c.spin||0;
    for(let j=n;j>=0;j--){
      const t=j/n,a=cos(c.a-t*yaw),b=sin(c.a-t*yaw);
      const ux=dx+t*travelX,uz=dz+t*travelZ;
      const x=ux*a+uz*b,z=uz*a-ux*b;
      const rx=x-clamp(x,-l,l),rz=z-clamp(z,-w,w),d=hypot(rx,rz);
      if(d>radius)continue;
      const pitch=horse?0:c.flightPitch??c.roadPitch??0,roll=horse?0:c.flightRoll??c.roadRoll??0;
      const floor=bottom+((start?.y??bottom)-bottom)*t+clamp(x,-l,l)*sin(pitch)-clamp(z,-w,w)*sin(roll);
      if(floor>y+1.65||floor+H*.001<y+.18)continue;
      const front=l-abs(x)<w-abs(z);
      const nx=d?rx/d:front?Math.sign(x)||1:0,nz=d?rz/d:front?0:Math.sign(z)||1;
      const wx=nx*a-nz*b,wz=nx*b+nz*a;
      const power=vx*wx+vz*wz+spin*(x*nz-z*nx);
      return {power,t,depth:radius-d+(d?0:min(l-abs(x),w-abs(z))),side:z>=0?1:-1,
        nx:wx,nz:wz,vx,vz,lateral:w-abs(z),a,b};
    }
  }
  // Three overlapping sections cover the chest, barrel and hindquarters.
  // Sweep against the car's oriented body, including both moving endpoints.
  function horseCar(h,c,dt,predict=false){
    if(!mounted(h)||!(dt>0)||!(c?.car>=0)||c.ride||c.inside||c.stale||c.away||
       abs(h.x-c.x)>10||abs(h.z-c.z)>10||!world.atlas.garage[c.car])return;
    const a=cos(h.a),b=sin(h.a),old=h.sweepFrom||h;
    const advance=predict?(h.speed||0)*dt:0;
    let hit;
    for(const offset of [.88,0,-.8]){
      const x=h.x+a*(offset+advance),z=h.z+b*(offset+advance);
      const ox=old.x+cos(old.a)*offset,oz=old.z+sin(old.a)*offset;
      if(hypot(ox-x,oz-z)>dt*18+1.5)continue;
      const k=contact(c,{x,z,footY:h.footY??world.ground(h.x,h.z)},dt,ox,oz,.445);
      if(!k)continue;
      const into=-(a*k.nx+b*k.nz);
      const approach=((ox-x)*k.nx+(oz-z)*k.nz)/dt;
      // Standing against a panel never traps a horse turning away from it.
      if(approach<=0&&k.power<=.05||into<=0&&k.power<=.05)continue;
      const force=clamp(k.power+clamp(approach,0,min(13,abs(h.speed||0))),0,18);
      if(!hit||force>hit.force)hit={...k,into,force,offset};
    }
    return hit;
  }
  function rockCar(c,hit,now){
    if(hit.force<.85||c.hoofRock?.until>now)return false;
    const {nx,nz,force}=hit,a=cos(c.a),b=sin(c.a),front=nx*a+nz*b,side=nz*a-nx*b;
    const kick=min(1,force/9);
    c.hoofRock={until:now+560,roll:side*.085*kick,pitch:-front*.056*kick};
    if(c.remote||c.parked)return true;
    if(c.kind==='bus'){c.contact?.(force,false);return true}
    c.speed=(c.speed||0)*(1-min(.42,.045*force*abs(front)))-front*kick*.47;
    c.sway=(c.sway||0)-side*kick*1.35;
    c.spin=(c.spin||0)-side*kick*.19;
    if(c.lane)c.wait=max(c.wait||0,.48+kick*.67);
    return true;
  }
  function move(u,dx,dz){
    const steps=max(1,ceil(hypot(dx,dz)/.16));
    for(let i=0;i<steps;i++){
      const x=u.x+dx/steps,z=u.z+dz/steps;
      if(world.pass(u,x,z)){u.x=x;u.z=z}
      else if(world.pass(u,x,u.z))u.x=x;
      else if(world.pass(u,u.x,z))u.z=z;
      else break;
    }
  }
  function strike(u,c,k,preview=false){
    const fall=k.power>=3.45,f=min(k.power,20);
    const back=cos(u.a)*k.nx+sin(u.a)*k.nz>.45;
    const upgrade=!!u.hit;
    const roll=k.side*min(f*.53,1.45+max(0,k.lateral)*2.8);
    const vx=k.nx*f*.47+k.vx*.34-k.b*roll,vz=k.nz*f*.47+k.vz*.34+k.a*roll;
    // Don't pivot a walker through 180 degrees to face an unseen bumper.
    const forward=back&&fall;
    if(fall&&!preview&&!c.remote&&!c.horse)c.speed*=.94;
    const to=forward?atan2(vz,vx)+k.side*.31:back?u.a:atan2(-vz,-vx);
    u.hit={age:0,fall,forward,side:k.side,vx,vz,up:fall?min(4,f*(forward?.181:.32)):0,from:u.a,to};
    u.speed=0;
    if(preview)return;
    if(c.kind==='bus')c.contact(k.power,true);
    if(!upgrade)onHit?.(u,c,k.power);
    if(fall)onFall?.(u,c,k.power);
  }
  // Player displacement uses the same tread and head clearance as walking.
  // Neither the impulse nor a recovering animation may push a player through
  // a building, into the floor under a bridge, or through a low ceiling.
  function carry(p,dx,dz){
    const count=max(1,ceil(hypot(dx,dz)/.056));
    for(let i=0;i<count;i++){
      const x=p.x+dx/count,z=p.z+dz/count;
      const y=world.walkFloor(x,z,p.footY+.27);
      if(y==null||y>p.footY+.27||!world.footPass(p,x,z,max(y,p.footY)))return false;
      p.x=x;p.z=z;p.supportY=y;p.footY=max(y,p.footY);
    }
    return true;
  }
  // As a walker pitches forward the shoes trail the pelvis by nearly a
  // metre. Sweep a chain of overlapping discs under the legs so the wheel
  // cannot catch up with the feet once the hips clear the corner.
  function deflect(u,car,h,dt,translate){
    const extent=h.forward?clamp((h.age-.055)/.38,0,1)*clamp((3.12-h.age)/.89,0,1):0;
    const limit=extent?3:0,ux=cos(u.a)*extent*.30,uz=sin(u.a)*extent*.30;
    let slideBudget=min(.15,dt*2.8),blocked=false;
    for(let j=0;j<=limit;j++){
      const point=j?{x:u.x-j*ux,z:u.z-j*uz,footY:u.footY}:u;
      const k=contact(car,point,0);
      if(!k||k.depth<.001)continue;
      const slide=min(slideBudget,k.depth*(h.fall?.59:.44));
      slideBudget-=slide;
      const x=u.x,z=u.z;
      translate(u,k.nx*k.depth-k.b*slide*h.side,k.nz*k.depth+k.a*slide*h.side);
      if((u.x-x)*k.nx+(u.z-z)*k.nz<k.depth-.02)blocked=true;
    }
    if(blocked&&!car.remote)car.speed=0;
  }
  // An incoming car can lag its source by another interpolation frame.
  // For two fast movers in the same lane, use a small, bounded part of
  // that frame in BOTH the pedestrian sweep and the displayed chassis.
  // No packet, actual vehicle or other player's simulation is changed.
  const approaches=new Map();
  function approach(p,c,dt,ox,oz){
    if(!c.peer||!c.remote||!c.pid||!c.sweepFrom||c.car<0)return c;
    const start=c.sweepFrom,prev=approaches.get(c.pid);
    if(c.quick||!c.to||!c.run||c.stale||c.ride||c.inside||c.lift>.03||c.speed<3||
      !(c.captureAge>.2)||abs(c.turnRate||0)>.22||abs(c.sway||0)>.65){
      approaches.delete(c.pid);return c;
    }
    const a=cos(c.a),b=sin(c.a),x=p.x-c.x,z=p.z-c.z;
    const along=x*a+z*b,lateral=z*a-x*b;
    const advancing=(c.x-start.x)*a+(c.z-start.z)*b;
    const moving=(p.x-ox)*a+(p.z-oz)*b;
    const [,L,W]=world.atlas.garage[c.car];
    const current=prev?.shown&&hypot(prev.rawX-start.x,prev.rawZ-start.z)<.02?prev:null;
    const inLane=along>0&&along<L/2000+10&&abs(lateral)<W/2000&&
      abs((p.x-ox)*b-(p.z-oz)*a)<dt*.8;
    const closing=advancing>dt*c.speed*.25&&c.speed*dt>moving+dt*2;
    const catchingUp=advancing>1.7*dt*c.speed&&c.captureAge>.5;
    // Use only the remaining distance of the last measured trajectory.
    // Reserve a little extra braking distance for a vehicle seen under
    // power, since the driver may have released the pedal meanwhile.
    const elapsed=prev&&prev.sample===c.time?prev.elapsed+dt:0;
    const span=min(.96,c.captureAge+elapsed+dt);
    const progress=(c.x-c.to.x)*a+(c.z-c.to.z)*b;
    const remaining=max(0,span*(c.speed+.5*min(-2.8,c.accel||0)*span)-progress-
      ((c.accel||0)>-2.8?.1:0));
    const target=inLane&&closing&&!p.hit&&(c.accel||0)>=-4.5&&abs(moving)>dt*2
      ?min(remaining,catchingUp?1.65:.92,c.speed*min(catchingUp?.105:.071,c.captureAge*.21)):0;
    // A late packet is already catching up. Never stack the correction
    // on its fastest frame, or pull the car back when easing it out.
    const gain=min(dt*(catchingUp?9:6),max(0,dt*c.speed*(catchingUp?4:2.25)-advancing));
    const held=current?.lead||0;
    let lead=clamp(target,held-max(0,advancing*(catchingUp?.68:.40)),held+gain);
    // A runner in front of a delayed car cannot see a last-second brake
    // until the next packet. Keep the bumper just clear if braking from the
    // measured pose could still prevent a hit. Never hold a confirmed hit.
    if(!p.hit&&moving>dt*2&&abs(lateral)<W/2000+.18&&along+progress>0){
      // On the first acceleration frame, or confirmed engine coasting,
      // follow the roll-off already simulated by the vehicle. Allow a full
      // emergency stop when powered, braking hard or on a fresh throttle.
      const brake=c.accel==null?3:c.accel<-1&&c.accel>-4.5?-c.accel:10.5;
      const time=min(span,c.speed/brake);
      const safe=time*(c.speed-.5*brake*time);
      const room=along-L/2000-.27;
      if(room+progress>safe)lead=min(lead,room);
    }
    if(!lead&&!current?.lead){approaches.set(c.pid,{sample:c.time,elapsed});return c}
    const X=c.x+lead*a,Z=c.z+lead*b;
    if(!world.pass(c,X,Z)||abs(world.ground(X,Z)-p.footY)>1.35){
      approaches.delete(c.pid);return c;
    }
    const sweepFrom=current?{...start,x:current.shown.x,z:current.shown.z}:start;
    const shown={...c,x:X,z:Z,sweepFrom};
    approaches.set(c.pid,{shown,lead,rawX:c.x,rawZ:c.z,start,sample:c.time,elapsed});
    return shown;
  }
  function player(p,cars,dt,ox=p.x,oz=p.z){
    if(dt<=0||p.car>=0||p.inside||p.ride||p.climb||p.footY==null)return;
    for(const id of approaches.keys())if(!cars.some(c=>c.pid===id))approaches.delete(id);
    const raw=cars;
    for(let i=0;i<raw.length;i++){
      if(!raw[i].peer)continue;
      const shown=approach(p,raw[i],dt,ox,oz);
      if(shown===raw[i])continue;
      if(cars===raw)cars=raw.slice();
      cars[i]=shown;
    }
    for(const c of cars){
      if((c.car<0&&!mounted(c))||p.hit?.fall)continue;
      const k=contact(c,p,dt,ox,oz);if(!k)continue;
      if(p.hit&&k.power<3.45)continue;
      if(k.power<.68){
        // Do not let the player enter a stopped car. Always allow retreat.
        if((p.x-ox)*k.nx+(p.z-oz)*k.nz<0){
          p.x=ox;p.z=oz;p.speed=0;
          const floor=world.walkFloor(ox,oz,p.footY+.29);
          if(floor!=null){p.supportY=floor;p.footY=floor+p.lift}
        }
        continue;
      }
      strike(p,c,k);
      p.jumpPose=null;p.action='';
      if(!c.horse&&!c.remote&&c.kind!=='bus'){
        c.wait=max(c.wait||0,p.hit.fall?3.75:1.45);
        if(!p.hit.fall)c.speed*=.92;
      }
      break;
    }
    advanceHit(p,cars,dt);
  }
  function advanceHit(p,cars,dt){
    const h=p.hit;if(!h)return;
    p.speed=0;h.age+=dt;
    const drag=h.fall?(h.age<.28?1.35:4.8):5.7,scale=(1-exp(-drag*dt))/drag;
    if(!carry(p,h.vx*scale,h.vz*scale))h.vx=h.vz=0;
    h.vx*=exp(-drag*dt);h.vz*=exp(-drag*dt);
    // Momentum is transferred only on contact. Keep the person in front
    // of a bumper until the driver has stopped, even for a very late hit.
    for(const car of cars){
      if(car.car<0&&!mounted(car))continue;
      deflect(p,car,h,dt,carry);
    }
    const ceiling=world.walkCeiling(p.x,p.z,p.footY)-1.7;
    const y=p.footY+dt*(h.up-4.905*dt);
    h.up-=9.81*dt;
    if(y>ceiling)h.up=min(0,h.up);
    p.footY=max(p.supportY,min(ceiling,y));
    p.lift=max(0,p.footY-p.supportY);
    if(!p.lift)h.up=max(0,h.up);
    p.a=h.from+atan2(sin(h.to-h.from),cos(h.to-h.from))*min(1,h.age*6);
    if(h.age>=(h.fall?3.35:.84)&&!p.lift)delete p.hit;
  }
  // The walker owns the fall and sends its pose. In the time it takes for
  // that packet to arrive, the driver can already be well past the walker.
  // Animate only the visible copy. Neither the network sample nor the car
  // may get a second impulse, damage, offence or change of ownership.
  const previews=new Map();
  let lastCar=-1,lastSpeed=0;
  function friends(driver,peers,dt,patrol=false){
    if((driver.car<0&&!mounted(driver))||driver.inside||driver.ride||driver.duelling||!peers.length){
      previews.clear();lastCar=-1;
      if(driver.inside||driver.ride||driver.duelling||!peers.length)approaches.clear();
      if(!approaches.size)return peers;
      return peers.map(u=>{
        const sample=approaches.get(u.pid);
        return sample?.shown&&sample.start===u.sweepFrom?sample.shown:u;
      });
    }
    approaches.clear();
    const speed=abs(driver.speed||0);
    const braking=dt>0&&lastCar===driver.car&&lastSpeed-speed>dt*4.5;
    const pulling=dt>0&&lastCar===driver.car&&speed-lastSpeed>dt;
    lastCar=driver.car;lastSpeed=speed;
    for(const id of previews.keys())if(!peers.some(u=>u.pid===id))previews.delete(id);
    let result=peers;
    for(let i=0;i<peers.length;i++){
      let u=peers[i];
      const id=u.pid;
      if(patrol){
        if(!u.patrolBody||u.police!=='officer'||u.exit<=.6){previews.delete(id);continue}
        const floor=world.ground(u.x,u.z);
        if(floor==null)continue;
        u={...u,footY:floor+(u.lift||0),supportY:floor};
      }
      if(!id||!patrol&&!u.peer||!u.remote||u.stale||u.car>=0||u.horse||u.ride||u.riding||u.inside||u.climb||
        u.orchardSeat||u.sitting||u.footY==null){
        previews.delete(id);continue;
      }
      let v=previews.get(id),fraction=1;
      if(v&&(v.model!==driver.car||hypot(u.x-v.lastX,u.z-v.lastZ)>4||abs(u.footY-v.lastY)>2)){
        previews.delete(id);v=null;
      }
      if(!v){
        if(!dt||!driver.sweepFrom)continue;
        const k=contact(driver,u,dt,u.sweepFrom?.x,u.sweepFrom?.z);
        if(!k)continue;
        fraction=k.t;
        v={x:u.x+((u.sweepFrom?.x??u.x)-u.x)*fraction,z:u.z+((u.sweepFrom?.z??u.z)-u.z)*fraction,
          a:u.a,footY:u.footY,supportY:u.supportY??u.footY-(u.lift||0),
          lift:u.lift||0,model:driver.car,elapsed:0};
        // A walker may reach a door before their stop packet arrives.
        // Hold the silhouette at the panel without faking an impact.
        // While the driver brakes hard, the last reported runner can be
        // several metres behind their real position. Keep the silhouette
        // outside the bumper, but let their own client confirm the fall.
        v.wait=!driver.horse&&braking&&!u.quick&&!!u.to;
        // A patrol belongs to the other pursuit, but this driver owns the
        // reaction of their own chassis and the consequences of hitting it.
        if(!v.wait&&!u.hit&&k.power>=.68)strike(v,driver,k,!patrol);
        previews.set(id,v);
      }else if(!v.hit&&!u.hit&&dt&&driver.sweepFrom){
        if(pulling)v.wait=false;
        const k=contact(driver,v,dt);
        if(!v.wait&&k?.power>=.68){
          strike(v,driver,k,!patrol);v.elapsed=0;v.follow=false;fraction=k.t;
        }
      }
      v.lastX=u.x;v.lastZ=u.z;v.lastY=u.footY;
      v.elapsed+=dt*fraction;
      // A low frame rate should not move the bumper all the way across a
      // body between two checks. Constrain along the actual chassis sweep.
      const from=dt&&driver.sweepFrom||driver;
      const steps=clamp(ceil(hypot(from.x-driver.x,from.z-driver.z)*fraction/.42),1,12);
      const car={...driver,remote:true},cars=[car],h=dt*fraction/steps;
      const yaw=atan2(sin(driver.a-from.a),cos(driver.a-from.a));
      const confirmed=u.hit;
      // A delayed first impact packet can still describe the start of a
      // fall already underway on this screen. Let the landing complete
      // before accepting a position from the beginning of the impulse.
      const timeout=min(2.1,1.05+(u.captureAge||0)+(u.cadence||0));
      const ready=confirmed&&(confirmed.age>=.5||!v.hit||confirmed.fall!==v.hit.fall);
      if(ready||v.elapsed>timeout)v.follow=true;
      for(let j=1;j<=steps;j++){
        const f=1-fraction*(1-j/steps);
        car.x=from.x+(driver.x-from.x)*f;car.z=from.z+(driver.z-from.z)*f;
        car.a=from.a+yaw*f;
        if(!v.follow&&v.hit)advanceHit(v,cars,h);
        else{
          // Reconcile to the received pose without sliding back through
          // the chassis. Keep the animation clock monotonic on late replies.
          const mix=min(1-exp(-h*12),h*max(4,abs(u.speed||0)+2)/max(.01,hypot(u.x-v.x,u.z-v.z)));
          carry(v,(u.x-v.x)*mix,(u.z-v.z)*mix);
          v.a+=atan2(sin(u.a-v.a),cos(u.a-v.a))*mix;
          v.footY+=(u.footY-v.footY)*mix;v.lift+=(u.lift-v.lift)*mix;
          if(confirmed)v.hit={...confirmed,age:max(confirmed.age,(v.hit?.age||0)+h)};
          else if(v.hit&&(v.hit.age+=h)>(v.hit.fall?3.35:.84))delete v.hit;
          deflect(v,car,v.hit||{side:0},h,carry);
        }
      }
      const aligned=!v.hit||v.follow&&confirmed&&v.hit.age-confirmed.age<.12;
      const done=v.elapsed>4.2||aligned&&hypot(v.x-u.x,v.z-u.z,v.footY-u.footY)<.035;
      if(done&&!(contact(driver,u,0)?.depth>.001)){
        previews.delete(id);continue;
      }
      if(result===peers)result=peers.slice();
      result[i]={...u,x:v.x,z:v.z,a:v.a,footY:v.footY,lift:v.lift,hit:v.hit,
        speed:0,run:false,action:'',jumpPose:null,bump:null};
    }
    return result;
  }
  function notice(u,car){
    const u0=cos(car.a),v0=sin(car.a),x=u.x-car.x,z=u.z-car.z,d=hypot(x,z);
    if(d>16||u.hit||u.bump||u.inside||u.police||u.sitting||u.car>=0)return;
    const f=x*u0+z*v0,right=z*u0-x*v0;
    if(f<0&&d>6||abs(world.ground(u.x,u.z)-world.ground(car.x,car.z))>1.7+.5*d)return;
    const side=right>=0?1:-1,clear=(world.atlas.garage[car.car][2]/2000)+1.22;
    const step=f>0?max(0,clear-abs(right)):0;
    u.heard={car,age:0,wait:.12+.009*d,x:u.x-v0*step*side,z:u.z+u0*step*side,step};
  }
  // A local walker can acknowledge the driver even when both have
  // stopped. Test the whole walk to a verge, including the opposite
  // side if the nearest one is a wall, a drop or another vehicle.
  function yieldToBus(u,bus,path,nearby,offRoute){
    if(u.remote||u.peer||u.hit||u.bump||u.heard||u.ride||u.sitting||u.inside||
       u.car>=0||u.police&&!u.idle||!u.police&&memory.get(u.pid)!==u)return;
    const floor=world.ground(u.x,u.z);
    if(floor==null)return;
    let lane,dist=Infinity;
    for(const s of path){
      const d=hypot(s.x-u.x,s.z-u.z);
      if(d<dist){dist=d;lane=s}
    }
    if(!lane||dist>4)return;
    const {u:a,v:b}=lane,side=(u.z-lane.z)*a-(u.x-lane.x)*b;
    const clear=world.atlas.garage[bus.car][2]/2000+.94;
    const preferred=side<0?-1:1;
    const free=(x,z,t)=>{
      for(const q of nearby){
        if(!q||q===u||q.ride||q.riding||q.inside||q.stale||q.away||q.busSeat)continue;
        if(abs(q.x-x)>18||abs(q.z-z)>18)continue;
        const size=q.car>=0&&world.atlas.garage[q.car];
        const d=(q.speed||0)*min(t,.9),c=cos(q.a||0),s=sin(q.a||0);
        const dx=x-q.x,dz=z-q.z;
        if(size){
          if(abs(dx*c+dz*s-d)<size[1]/2000+.43&&abs(dz*c-dx*s)<size[2]/2000+.43)return false;
        }else if(hypot(dx,dz)<(q.walk!=null?1.38:.64))return false;
      }
      return true;
    };
    for(const [forward,extra] of [[0,0],[.82,0],[0,.65],[1.66,0],[-.65,0],[.82,.85]])for(const sign of [preferred,-preferred]){
      const across=sign*(clear+extra)-side,dx=a*forward-b*across,dz=b*forward+a*across;
      if(!offRoute(u.x+dx,u.z+dz))continue;
      const step=hypot(dx,dz),n=ceil(step/.21);
      let y=floor,i=1;
      for(;i<=n;i++){
        const f=i/n,x=u.x+dx*f,z=u.z+dz*f,next=world.ground(x,z);
        if(next==null||abs(next-y)>.28||abs(next-floor)>.3+step*f*.48||
           !world.pass(u,x,z)||!world.footPass(u,x,z,next)||!free(x,z,.16+step*f/2.5))break;
        y=next;
      }
      if(i<=n)continue;
      u.heard={car:bus,bus:true,age:0,wait:.16,x:u.x+dx,z:u.z+dz,step};
      u.nav=0;
      return;
    }
  }
  function herdHit(p,{kind,power,u,v,cow}){
    if(kind==='gore'){
      const forward=cos(p.a)*u+sin(p.a)*v>.45;
      const side=sin(p.a)*u-cos(p.a)*v>0?1:-1;
      p.hit={age:0,fall:true,gored:true,forward,side,vx:u*power*.53,vz:v*power*.53,
        up:2.7,from:p.a,to:forward?atan2(v,u):atan2(-v,-u)};
      p.speed=0;p.jumpPose=null;p.action='';
    }else if(kind==='stomp'&&p.hit?.gored){
      p.hit.up=1.18;p.hit.vx=cos(cow.a)*.88;p.hit.vz=sin(cow.a)*.88;
    }
  }
  function skirtParking(walk,car,from){
    if(!car||walk.hit||abs(walk.x-car.x)>6||abs(walk.z-car.z)>6)return walk;
    const [,length,width]=world.atlas.garage[car.car],l=length/2000+.4,w=width/2000+.4;
    const a=cos(car.a),b=sin(car.a),x=walk.x-car.x,z=walk.z-car.z;
    let u=x*a+z*b,v=z*a-x*b;
    if(abs(u)>l||abs(v)>w)return walk;
    if(abs((walk.footY??world.ground(walk.x,walk.z))-(car.roadY??world.ground(car.x,car.z)))>2)return walk;
    const dx=from.x-car.x,dz=from.z-car.z;
    // Follow the side we approached, including while a parked car is
    // being registered in the terrain collision index after getting out.
    if(l-abs(u)<w-abs(v))u=(Math.sign(dx*a+dz*b)||1)*l;
    else v=(Math.sign(dz*a-dx*b)||1)*w;
    return {...walk,x:car.x+u*a-v*b,z:car.z+u*b+v*a,speed:0};
  }
  // A creeping bumper can cover a resident's route for several seconds.
  // Walk round the moving corners instead of aiming back through the car.
  const detours=new WeakMap();
  function startDetour(u,c,k){
    const facing=k.a*k.nx+k.b*k.nz;
    if(abs(facing)<=.7)return;
    const [,length,width]=world.atlas.garage[c.car],dir=Math.sign(facing);
    const l=length/2000+.217,w=width/2000+.27;
    const x=c.x+dir*k.a*l,z=c.z+dir*k.b*l;
    // Prefer the nearer corner unless a wall blocks the way.
    for(const side of [k.side,-k.side]){
      if(!world.pass(u,x-k.b*side*w,z+k.a*side*w))continue;
      detours.set(u,{car:c,model:c.car,dir,side,l,w});
      return;
    }
  }
  function skirtBumper(walk,u,cars,{car:c,model,dir,side,l,w}){
    if(!cars.includes(c)||c.car!==model||c.inside||c.stale||c.away||dir*c.speed<0)return walk;
    const a=cos(c.a),b=sin(c.a),dx=walk.x-c.x,dz=walk.z-c.z;
    const along=dir*(a*dx+b*dz),across=side*(a*dz-b*dx);
    if(along< -l||along>l||across>=w)return walk;
    const x=u.x-c.x,z=u.z-c.z;
    // Keep the side chosen at first contact, even while passing the centre.
    const rear=dir*(x*a+z*b)<=-l+.001;
    const front=!rear&&side*(z*a-x*b)<w-.001;
    const f=dir*(front?l:-l),s=side*(rear?clamp(across,-w,w):w);
    return {...walk,x:c.x+f*a-s*b,z:c.z+f*b+s*a,speed:0};
  }
  function resident(walk,cars,dt,live=false){
    let u=live?walk:memory.get(walk.pid);
    const parked=!live&&cars[0]?.car<0&&cars[0].park;
    if(parked)walk=skirtParking(walk,parked,u||walk);
    if(!u){u={...walk};memory.set(walk.pid,u)}
    if(dt<=0)return u;
    const ox=u.x,oz=u.z;
    let detour=detours.get(u);
    if(detour){
      const target=u.hit||u.heard||u.bump?walk:skirtBumper(walk,u,cars,detour);
      if(target===walk){detours.delete(u);detour=null}
      else walk=target;
    }
    if(u.hit)delete u.bump;
    if(u.hit||u.bump)delete u.heard;
    if(u.bump){
      const r=u.bump;
      // Let the shoulder absorb the impact before the feet move.
      const age=Math.max(0,r.age-.046);
      const k=(Math.exp(-3.05*age)-Math.exp(-3.05*Math.max(0,r.age+dt-.046)))/3.05;
      r.age+=dt;
      move(u,r.vx*k,r.vz*k);
      if(r.age<.48)u.a+=r.turn*Math.min(dt,.48-r.age)*.68;
      u.speed=hypot(u.x-ox,u.z-oz)/dt;
      if(r.age>=1.04){delete u.bump;u.yielded=true}
    }else if(u.heard){
      const h=u.heard,c=h.car;h.age+=dt;
      const x=h.x-u.x,z=h.z-u.z,d=hypot(x,z);
      const crossing=h.age>h.wait&&d>.025;
      const delta=(crossing?atan2(z,x):atan2(c.z-u.z,c.x-u.x))-u.a;
      u.a+=atan2(sin(delta),cos(delta))*min(1,dt*10);
      if(crossing){
        const k=min(1,dt*(1.6+min(1.4,h.step))/d);
        move(u,x*k,z*k);
        if(u.x===ox&&u.z===oz){h.x=u.x;h.z=u.z}
      }
      u.speed=hypot(u.x-ox,u.z-oz)/dt;
      if(h.bus){
        const behind=(c.x-u.x)*cos(c.a)+(c.z-u.z)*sin(c.a);
        if(behind>world.atlas.garage[c.car][1]/2000+.65||h.age>7||!cars.includes(c)){
          delete u.heard;u.speed=0;
        }
      }else if(h.age>(h.step?2.6:1.2))delete u.heard;
    }else if(!u.hit){
      // After an encounter, resume the route around the person. Waiting
      // at its edge is preferable to repeatedly walking back into them.
      const person=cars[0];
      if(u.yielded&&person?.car<0&&!person.inside){
        const rx=ox-person.x,rz=oz-person.z,gap=hypot(rx,rz);
        const dx=walk.x-person.x,dz=walk.z-person.z;
        if(gap>1.8)delete u.yielded;
        else if(gap>.01&&gap<1.12&&(rx*dx+rz*dz)<.62*gap){
          const turn=clamp(atan2(rx*dz-rz*dx,rx*dx+rz*dz),-.47,.47);
          const a=atan2(rz,rx)+turn;
          walk={...walk,x:person.x+.64*cos(a),z:person.z+.64*sin(a),speed:0};
        }
      }
      const dx=walk.x-u.x,dz=walk.z-u.z,r=hypot(dx,dz);
      if(r>(detour?.001:.09)){
        const turn=atan2(dz,dx)-u.a;
        u.a+=atan2(sin(turn),cos(turn))*min(1,dt*8);move(u,dx*min(1,dt*1.45/r),dz*min(1,dt*1.45/r));
      }else Object.assign(u,walk);
      u.speed=detour||r>.09?hypot(u.x-ox,u.z-oz)/dt:walk.speed;
    }
    if(parked&&!u.hit&&contact(parked,u,dt,ox,oz)){
      u.x=ox;u.z=oz;u.speed=0;
    }
    let occupied=false;
    for(const c of cars){
      if(c.car<0&&!mounted(c))continue;
      const k=contact(c,u,dt,ox,oz);if(!k)continue;
      occupied||=k.depth>.024||k.power>.15;
      // A light first touch must not shield the walker from a harder
      // follow-through. Only the original encounter charges reputation.
      if(u.hit){if(!u.hit.fall&&k.power>=3.45)strike(u,c,k);continue}
      if(k.power<.68){
        // Live actors (patrol, roadside drivers) already took their step.
        // A slow van may also have moved since the previous pose.
        const passing=detour?.car===c;
        if(!live&&!passing){u.x=ox;u.z=oz}
        const end=contact(c,u,0);
        if(end){
          const shift=end.depth+(passing?.002:.01);
          move(u,end.nx*shift,end.nz*shift);
          if(!live&&!detour&&!u.heard&&!u.bump&&c.car>=0&&k.power>0)startDetour(u,c,end);
        }
        if(!passing)u.speed=0;
        continue;
      }
      strike(u,c,k);break;
    }
    const h=u.hit;
    if(h){
      h.age+=dt;
      const t=h.age,drag=h.fall?(t<.28?1.35:4.8):5.7;
      const scale=(1-exp(-drag*dt))/drag;
      move(u,h.vx*scale,h.vz*scale);
      for(const car of cars)if(car.car>=0||mounted(car))deflect(u,car,h,dt,move);
      h.vx*=exp(-drag*dt);h.vz*=exp(-drag*dt);
      u.lift=max(0,t*(h.up-4.905*t));
      u.a=h.from+atan2(sin(h.to-h.from),cos(h.to-h.from))*min(1,t*6);
      // Wait until clear before getting to the feet.
      if(h.fall&&occupied&&t>1.55)h.age=1.55;
      if(!h.fall&&occupied&&t>.7)h.age=.7;
      if(t>(h.fall?3.35:.84)&&!occupied){delete u.hit;u.lift=0}
    }
    return u;
  }
  return {resident,player,herdHit,friends,contact,horseCar,rockCar,notice,yieldToBus,forget:id=>memory.delete(id)};
};
window.KubachiImpactPose=function({body,head,limbs,gown},hit){
  if(!body||!hit)return;
  const {age:t,side:s,fall}=hit;
  function smooth(a,b){const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)}
  const brace=smooth(0,.14)*(1-smooth(.24,.8)),down=fall?smooth(.025,.59)*(1-smooth(1.77,3.26)):0;
  const rise=fall?smooth(1.78,2.48)*(1-smooth(2.48,3.31)):0;
  const plant=fall?smooth(1.47,2.08):0;
  const roll=s*(.13*down+.17*rise+.16*brace)*(1-plant);
  let lowest=Infinity;
  body.position.y-=.714*down+.13*rise+.066*brace;
  body.rotation.set(roll,.17*s*brace,1.636*down+.31*brace-.81*rise);
  if(plant){
    const straighten=smooth(2.14,3.28);
    body.position.y=.182+.718*straighten;
    body.rotation.z=1.636*(1-smooth(1.72,2.48))-.66*smooth(2.15,2.56)*(1-smooth(2.56,3.28));
  }
  head.rotation.z-=.25*brace+.075*down+.23*rise;
  for(const {d,arm,hand,thigh,shin,foot,tailor} of limbs){
    const lead=(d*s+1)/2;
    arm.rotation.set(-d*(.17+.74*brace+(.38+.32*lead)*down+.19*rise),0,.51*brace+.11*down+(.96-1.54*lead)*rise);
    hand.rotation.z=.24+.79*brace+.24*down+.39*rise;
    thigh.rotation.set(-d*(.12*down+.15*rise),0,(.24+.32*lead)*down+(.17+.48*lead)*brace+.95*rise);
    shin.rotation.z=-.09-(.43+.48*lead)*down-.33*brace-1.22*rise;
    foot.rotation.z=.05+.19*down-.38*brace+.32*rise;
    if(plant){
      // Legs fold under the pelvis and take its weight as the torso rolls
      // forwards. Solve the two-link chain for a planted heel and flat toe.
      const close=smooth(1.54,2.81);
      const x=(.777-.1*lead)*(1-close)+(.146-.255*lead)*close*(1-smooth(2.73,3.31));
      const y=body.position.y-.087;
      const knee=Math.acos(Math.max(-1,Math.min(1,(x*x+y*y-.406**2-.409**2)/(.812*.409))));
      const hip=Math.atan2(x,y)+knee*.502;
      const lerp=(a,b)=>a+(b-a)*plant;
      thigh.rotation.set(thigh.rotation.x*(1-plant),0,lerp(thigh.rotation.z,hip-body.rotation.z));
      shin.rotation.z=lerp(shin.rotation.z,-knee);
      foot.rotation.z=lerp(foot.rotation.z,knee-hip);
    }
    for(const x of [-.073,.189]){
      const pt=foot.position.clone().set(x,-.086,0);
      for(const node of [foot,shin,thigh,body])pt.applyQuaternion(node.quaternion).add(node.position);
      lowest=Math.min(lowest,pt.y);
    }
  }
  if(hit.forward){
    // Brace with the forearms, fold the knees and push up from the front.
    const prone=smooth(.02,.52)*(1-smooth(1.84,3.17));
    const kneel=smooth(1.77,2.32)*(1-smooth(2.39,3.22));
    body.rotation.set(-s*.17*prone,.11*s*brace,-1.52*prone-.34*brace-.19*kneel);
    body.position.y=.90-.70*prone-.17*kneel;
    head.rotation.z+=.52*prone+.23*brace;
    lowest=Infinity;
    for(const {d,arm,hand,thigh,shin,foot} of limbs){
      thigh.rotation.z=(d*s*.14+.088)*prone+1.22*kneel+.24*brace;
      shin.rotation.z=-(.33+d*s*.15)*prone-1.54*kneel-(.62+.21*d*s)*brace;
      foot.rotation.z=-.44*prone+.3*kneel;
      for(const x of [-.073,.189]){
        const pt=foot.position.clone().set(x,-.086,0);
        for(const node of [foot,shin,thigh,body])pt.applyQuaternion(node.quaternion).add(node.position);
        lowest=Math.min(lowest,pt.y);
      }
    }
  }
  if(lowest<0)body.position.y-=lowest;
  // Let an elbow bear weight before the feet take over. Derive the arm
  // angle from shoulder height; the forearm stays along the ground.
  const weight=fall?smooth(.27,.63)*(1-smooth(1.86,2.31)):0;
  for(const {d,arm,hand,tailor} of limbs){
    if(hit.forward){
      const reach=smooth(0,.32)*(1-smooth(1.85,3.22));
      const settle=smooth(.4,.88)*(1-smooth(1.75,2.13));
      arm.rotation.z=(2.81+d*s*.12)*reach-(d*s>0?.24:.08)*settle;
      arm.rotation.x=-d*(.16+.22*reach+(d*s>0?.27:.16)*settle);
      hand.rotation.z=.19+.55*reach+(d*s>0?.38:.02)*settle;
    }else if(weight){
      const shoulder=arm.position.clone().applyQuaternion(body.quaternion).y+body.position.y;
      const bend=Math.acos(Math.max(0,Math.min(.97,(shoulder-.066)/.286)));
      const k=weight*(d*s>0?.89:1);
      arm.rotation.z+=(bend-body.rotation.z-arm.rotation.z)*k;
      arm.rotation.x*=1-.72*k;
      hand.rotation.z+=(Math.PI/2-bend-hand.rotation.z)*k;
    }
    tailor();
  }
  if(gown&&fall){
    // Fold the trailing hem against the ground while the knees tuck in.
    // Drape restores the rest shape at the start of the next rendered pose.
    const a=gown.geometry.attributes.position;
    const n=body.position.clone().set(0,1,0).applyQuaternion(body.quaternion.clone().invert());
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      const below=.011-body.position.y-n.x*x-n.y*y-n.z*z;
      if(below>0){
        const fold=.023*(1-Math.cos(below*19));
        a.setXYZ(i,x+n.x*(below+fold),y+n.y*(below+fold),z+n.z*(below+fold));
      }
    }
    a.needsUpdate=true;
  }
};
// A horizontal capsule per person, limited to the same floor. The walk
// integrator calls constrain for every 6 cm substep, even at sprint speed.
window.KubachiPersonalSpace=function(world,p,pulse){
  const {sin,cos,hypot,min,max,abs}=Math;
  const near=[],held=new Set();
  let cooldown=0;
  // Shallower from chest to back than across the shoulders. A single
  // round radius left a visible gap on a straight, head-on encounter.
  function extent(a,x,z){
    const lateral=cos(a)*z-sin(a)*x;
    return .153+.118*lateral*lateral;
  }
  function prepare(people,dt){
    const x=p.inside?p.ix:p.x,z=p.inside?p.iz:p.z;
    near.length=0;cooldown=max(0,cooldown-dt);
    if(p.bump&&(p.bump.age+=dt)>.64)delete p.bump;
    if(p.action==='dance'||p.ride||p.climb||p.hit||p.car>=0){held.clear();return}
    for(const q of people){
      if(q===p||q.car>=0||q.ride||(q.inside||0)!==(p.inside||0)||p.inside===22&&q.visit!==p.visit)continue;
      // A shoulder constraint here would steer the horse around a person
      // before the pedestrian solver gets to see the actual contact.
      if(!p.inside&&(q.horse||p.horse&&p.speed>.6&&!q.sitting&&!q.storyOnly))continue;
      let X=p.inside?q.ix:q.x,Z=p.inside?q.iz:q.z;
      const reach=q.peer?(q.here||q.closePair?14:6):2;
      if(!Number.isFinite(X+Z)||abs(X-x)>reach||abs(Z-z)>reach||q.stale)continue;
      const r=q.radius??(q.hit?.fall ? .55 : q.action==='dance' ? .5 : q.peer?.49:null);
      const y=p.inside?-500:q.footY??(q.supportY??world.ground(X,Z))+(q.lift||0);
      // Sweep an incoming friend as well as the local walker. In particular
      // a remote sprint may cover more than a diameter between drawn frames.
      if(q.peer&&q.sweepFrom&&!q.hit&&!q.sitting&&q.action!=='dance'&&
          Math.abs((p.footY??y)-y)<1.45){
        const ox=(p.inside?q.sweepFrom.ix:q.sweepFrom.x)-x,oz=(p.inside?q.sweepFrom.iz:q.sweepFrom.z)-z;
        const dx=X-x-ox,dz=Z-z-oz,len=hypot(dx,dz);
        const d=hypot(ox,oz),nx=d>.001?ox/d:cos(p.a),nz=d>.001?oz/d:sin(p.a);
        const closing=-(dx*nx+dz*nz);
        // A glancing shoulder brush can occur entirely between two frames.
        // React at the nearest point without pushing a passing friend back.
        if(closing>dt*.2&&len>.001&&d<r+len+.05&&cos(p.a-q.a)<-.93){
          const t=min(1,d*closing/(len*len)),sx=ox+t*dx,sz=oz+t*dz;
          const nearest=hypot(sx,sz);
          if(nearest>=r&&nearest<r+.05)touch(q,sx/nearest,sz/nearest,closing/max(.001,dt));
        }
        if(closing>0&&d-closing<r&&len>0){
          const t=max(0,(d-r)/closing),lateral=abs((ox+t*dx)*nz-(oz+t*dz)*nx);
          if(lateral<r){
            // Preserve the tangential step and allow a small shoulder push.
            const push=max(0,r-d+closing-min(dt*1.45,.065));
            X+=nx*push;Z+=nz*push;
            if(p.inside){q.ix=X;q.iz=Z}else{q.x=X;q.z=Z}
            if(hypot(X-x,Z-z)<=r+.035)touch(q,nx,nz,closing/max(.001,dt));
          }
        }
      }
      const dist=hypot(X-x,Z-z);
      if(dist>(r??.54)+.18||abs((p.footY??y)-y)>1.5)held.delete(q.pid);
      if((q.shoulderStop||q.peer&&(q.bump||q.run)&&cos(p.a-q.a)<-.93&&
          (X-x)*cos(p.a)+(Z-z)*sin(p.a)>0)&&dist>0&&dist<=r+.045&&abs((p.footY??y)-y)<1.45){
        touch(q,(X-x)/dist,(Z-z)/dist,max(abs(q.speed),abs(p.speed)));
      }
      let limit;
      if(q.crossing&&!q.hit&&!q.sitting&&q.action!=='dance'){
        const {nx,nz,at,tangent}=q.crossing;
        limit={nx,nz,crossing:true,edge:at-.23*hypot(1,tangent)};
      }else if((q.here||q.closePair)&&!q.hit&&!q.sitting&&q.action!=='dance'&&cos(p.a-q.to.a)<-.89){
        const nx=cos(p.a),nz=sin(p.a);
        const dx=q.to.x-x,dz=q.to.z-z;
        if(dx*nx+dz*nz>0&&abs(dx*nz-dz*nx)<.43){
          // A short RTT on our side says nothing about the other uplink.
          // Hold the first contact plane while newer samples catch up.
          const prior=q.closePair;
          if(prior&&(prior.ttl-=dt)>0&&prior.nx*nx+prior.nz*nz>.99&&
             (q.here||q.to.run)&&prior.edge-x*prior.nx-z*prior.nz<3.2)limit=prior;
          else if(q.here){
            const edge=((q.here.x+q.to.x)*nx+(q.here.z+q.to.z)*nz-.49)*.5;
            limit={nx,nz,edge,ttl:.93};
            if(!q.to.run&&p.speed>10&&edge-x*nx-z*nz<3)q.closePair=limit;
          }
        }
      }
      if(q.closePair&&q.closePair!==limit)delete q.closePair;
      near.push({q,x:X,z:Z,r,y,limit,height:q.hit?.fall ? .51 : 1.53});
    }
    for(const key of held)if(!near.some(b=>b.q.pid===key))held.delete(key);
  }
  function touch(q,nx,nz,closing){
    if(held.has(q.pid)||q.hit||q.peer&&closing<=.18)return;
    held.add(q.pid);
    const side=cos(p.a)*nz-sin(p.a)*nx;
    const s=abs(side)>.035?Math.sign(side):(q.pid.charCodeAt(q.pid.length-1)%2?1:-1);
    const force=min(1,max(0,closing)/7);
    if(!cooldown&&closing>.18){
      cooldown=.45;
      p.bump={age:0,side:s,force:.13+.53*force,runner:true,peer:q.peer?q.pid:undefined};
      if(closing>2.7)pulse?.();
    }
    if(q.spectator){q.spectator.flinch=.06+.092*force;return}
    if(q.mask||q.action==='dance'||!Number.isFinite(q.a))return;
    // Glance towards the player and take a short diagonal recovery step.
    // Only locally simulated villagers transfer momentum to their route.
    const to=Math.atan2(-nz,-nx);
    const turn=Math.atan2(sin(to-q.a),cos(to-q.a));
    if(q.bump?.age<.8)return;
    q.bump={age:0,side:turn>0?1:-1,force:.32+.68*force,turn,
      vx:nx*(.35+1.45*force)-s*nz*(1.06+.68*force),
      vz:nz*(.35+1.45*force)+s*nx*(1.06+.68*force)};
  }
  function constrain(ox,oz,x,z,y,h){
    if(!near.length||h<=0)return;
    let blocked=false;
    for(let j=0;j<2;j++)for(const b of near){
      if(y>=b.y+b.height||y+1.54<=b.y)continue;
      if(b.limit){
        const {nx,nz,edge}=b.limit;
        const left=max(0,edge-ox*nx-oz*nz);
        const excess=(x-ox)*nx+(z-oz)*nz-min(left,h*(b.limit.crossing?max(1.35,left*6.7):max(.9,left*4.2)));
        if(excess>0){x-=nx*excess;z-=nz*excess;blocked=true}
      }
      const dx=b.x-x,dz=b.z-z,d=hypot(dx,dz);
      if(b.q.peer&&!b.limit?.crossing&&d>.49&&d<6&&(b.q.run||d<1.12&&b.q.bump?.age<.75)){
        // Close head-on at a speed the other client can resolve. Leave
        // passing, separating and transverse motion alone.
        const nx=dx/d,nz=dz/d,into=(x-ox)*nx+(z-oz)*nz;
        const approaching=-(cos(b.q.a)*nx+sin(b.q.a)*nz);
        if(approaching>.83&&into>0&&into>.95*hypot(x-ox,z-oz)){
          // Both players can briefly report zero speed after shoulder
          // contact. Avoid accelerating through each other on the next tap.
          const excess=into-h*max(b.q.bump?.age<.75 ? .38 : .72,(d-.49)*2.85);
          if(excess>0){x-=nx*excess;z-=nz*excess;blocked=true;continue}
        }
      }
      if(d>.59)continue;
      const rx=b.x-ox,rz=b.z-oz,prev=hypot(rx,rz);
      if(prev<d-1e-6)continue; // Always allow a step away.
      const nx=d>.0001?dx/d:cos(p.a),nz=d>.0001?dz/d:sin(p.a);
      const r=b.r??(extent(p.a,nx,nz)+extent(b.q.a||0,nx,nz));
      if(d>r+1e-6)continue;
      const speed=((x-ox)*nx+(z-oz)*nz)/h;
      if(!j)touch(b.q,nx,nz,speed);
      if(b.q.peer&&speed>0){
        const side=(z-oz)*nx-(x-ox)*nz;
        // Avoid amplifying tiny angular errors until a facing pair slips through.
        if(abs(side)<speed*h*.18){x+=side*nz;z-=side*nx}
      }
      // Keep tangential motion. Ease apart if a network update or an NPC's
      // own step put either capsule slightly inside the other.
      const back=min(r-d,max(0,prev-d)+h*(b.q.peer?2.3:1.6));
      if(back>0){x-=nx*back;z-=nz*back;blocked=true}
    }
    if(blocked)return [x,z];
  }
  return {prepare,constrain,get near(){return near.length>0}};
};
window.KubachiContactPose=function({body,head,limbs},reaction){
  if(!reaction||!body)return;
  const {side,force,age,turn=0}=reaction;
  const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
  const brace=force*smooth(age/.113)*(1-smooth((age-.14)/.46));
  const glance=smooth(age/.18)*(1-smooth((age-.38)/.6));
  const lean=reaction.runner?force*(1-smooth(age/.16)):0;
  body.rotation.z+=brace*.127-.132*lean;
  body.rotation.y+=side*brace*.26;
  head.rotation.y-=Math.max(-.63,Math.min(.63,turn))*glance;
  head.rotation.z-=brace*.08;
  for(const {d,arm,hand,tailor} of limbs){
    arm.rotation.x-=d*brace*(d===side?.46:.26);
    arm.rotation.z+=brace*(d===side?.45:.23)+lean*.32;
    hand.rotation.z+=brace*.84+.55*lean;
    tailor();
  }
};
