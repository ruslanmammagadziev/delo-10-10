// Local residents use the same car dimensions and ground heights as the driver.
// Resolve only a real contact, including a glancing corner or a reversing car.
window.KubachiPedestrians=function(world,onHit){
  const {cos,sin,min,max,hypot,abs,atan2,exp,ceil,PI}=Math;
  const memory=new Map(),clamp=(x,a,b)=>min(b,max(a,x));
  function contact(c,u,dt,ox=u.x,oz=u.z){
    const [,L,W,H]=world.atlas.garage[c.car],l=L/2000,w=W/2000;
    const dx=u.x-c.x,dz=u.z-c.z;
    if(dx*dx+dz*dz>49)return;
    const y=u.footY??world.ground(u.x,u.z),bottom=c.airY??c.roadY??world.ground(c.x,c.z);
    if(y==null||bottom==null||bottom>y+1.65||bottom+H*.001<y+.18)return;
    const a=cos(c.a),b=sin(c.a),speed=c.speed||0,side=c.sway||0;
    const X=dx*a+dz*b,Z=dz*a-dx*b;
    const sweepX=speed*dt+(ox-u.x)*a+(oz-u.z)*b;
    const sweepZ=side*dt+(oz-u.z)*a-(ox-u.x)*b;
    const n=max(1,ceil(hypot(sweepX,sweepZ)/.11));
    for(let j=n;j>=0;j--){
      const x=X+sweepX*j/n,z=Z+sweepZ*j/n;
      const rx=x-clamp(x,-l,l),rz=z-clamp(z,-w,w),d=hypot(rx,rz);
      if(d>.215)continue;
      const front=l-abs(x)<w-abs(z);
      const nx=d?rx/d:front?Math.sign(x)||1:0,nz=d?rz/d:front?0:Math.sign(z)||1;
      const power=speed*nx+side*nz+(c.spin||0)*(x*nz-z*nx);
      return {power,depth:.215-d+(d?0:min(l-abs(x),w-abs(z))),side:z>=0?1:-1,nx:nx*a-nz*b,nz:nx*b+nz*a,
        vx:speed*a-side*b,vz:speed*b+side*a,lateral:w-abs(z),a,b};
    }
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
  function strike(u,c,k){
    const fall=k.power>=3.45,f=min(k.power,20);
    const roll=k.side*min(f*.53,1.45+max(0,k.lateral)*2.8);
    const vx=k.nx*f*.47+k.vx*.34-k.b*roll,vz=k.nz*f*.47+k.vz*.34+k.a*roll;
    u.hit={age:0,fall,side:k.side,vx,vz,up:fall?min(4,f*.32):0,from:u.a,to:atan2(-vz,-vx)};
    u.speed=0;onHit?.(u,c,k.power);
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
  function player(p,cars,dt,ox=p.x,oz=p.z){
    if(dt<=0||p.car>=0||p.inside||p.ride||p.climb||p.footY==null)return;
    for(const c of cars){
      if(c.car<0||p.hit)continue;
      const k=contact(c,p,dt,ox,oz);if(!k)continue;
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
      c.wait=max(c.wait||0,p.hit.fall?3.75:1.45);
      c.speed*=.92;
      break;
    }
    const h=p.hit;if(!h)return;
    p.speed=0;h.age+=dt;
    const drag=h.fall?(h.age<.28?1.35:4.8):5.7,scale=(1-exp(-drag*dt))/drag;
    if(!carry(p,h.vx*scale,h.vz*scale))h.vx=h.vz=0;
    h.vx*=exp(-drag*dt);h.vz*=exp(-drag*dt);
    // Momentum is transferred only on contact. Keep the person in front
    // of a bumper until the driver has stopped, even for a very late hit.
    for(const car of cars){
      if(car.car<0)continue;
      const k=contact(car,p,0);if(!k||k.depth<=0)continue;
      if(!carry(p,k.nx*k.depth,k.nz*k.depth))car.speed=0;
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
  function resident(walk,cars,dt){
    let u=memory.get(walk.pid);
    if(!u){u={...walk};memory.set(walk.pid,u)}
    if(dt<=0)return u;
    const ox=u.x,oz=u.z;
    if(!u.hit){
      const dx=walk.x-u.x,dz=walk.z-u.z,r=hypot(dx,dz);
      if(r>.09){
        u.a=atan2(dz,dx);move(u,dx*min(1,dt*1.45/r),dz*min(1,dt*1.45/r));
      }else Object.assign(u,walk);
      u.speed=r>.09?hypot(u.x-ox,u.z-oz)/dt:walk.speed;
    }
    let occupied=false;
    for(const c of cars){
      if(c.car<0)continue;
      const k=contact(c,u,dt);if(!k)continue;
      occupied=true;
      if(u.hit)break;
      if(k.power<.68){u.x=ox;u.z=oz;u.speed=0;break}
      strike(u,c,k);break;
    }
    const h=u.hit;
    if(h){
      h.age+=dt;
      const t=h.age,drag=h.fall?(t<.28?1.35:4.8):5.7;
      const scale=(1-exp(-drag*dt))/drag;
      move(u,h.vx*scale,h.vz*scale);
      h.vx*=exp(-drag*dt);h.vz*=exp(-drag*dt);
      u.lift=max(0,t*(h.up-4.905*t));
      u.a=h.from+atan2(sin(h.to-h.from),cos(h.to-h.from))*min(1,t*6);
      // Wait until clear before getting to the feet.
      if(h.fall&&occupied&&t>1.55)h.age=1.55;
      if(t>(h.fall?3.35:.84)&&!occupied){delete u.hit;u.lift=0}
    }
    return u;
  }
  return {resident,player,contact,forget:id=>memory.delete(id)};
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
  if(lowest<0)body.position.y-=lowest;
  // Let an elbow bear weight before the feet take over. Derive the arm
  // angle from shoulder height; the forearm stays along the ground.
  const weight=fall?smooth(.27,.63)*(1-smooth(1.86,2.31)):0;
  for(const {d,arm,hand,tailor} of limbs){
    if(weight){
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