// Local residents use the same car dimensions and ground heights as the driver.
// Resolve only a real contact, including a glancing corner or a reversing car.
window.KubachiPedestrians=function(world,onHit){
  const {cos,sin,min,max,hypot,abs,atan2,exp,ceil,PI}=Math;
  const memory=new Map(),clamp=(x,a,b)=>min(b,max(a,x));
  function contact(c,u,dt){
    const [,L,W,H]=world.atlas.garage[c.car],l=L/2000,w=W/2000;
    const dx=u.x-c.x,dz=u.z-c.z;
    if(dx*dx+dz*dz>49)return;
    const y=world.ground(u.x,u.z),bottom=c.airY??c.roadY??world.ground(c.x,c.z);
    if(y==null||bottom==null||bottom>y+1.65||bottom+H*.001<y+.18)return;
    const a=cos(c.a),b=sin(c.a),speed=c.speed||0,side=c.sway||0;
    const X=dx*a+dz*b,Z=dz*a-dx*b;
    const n=max(1,ceil(hypot(speed,side)*dt/.15));
    for(let j=n;j>=0;j--){
      const x=X+speed*j*dt/n,z=Z+side*j*dt/n;
      const rx=x-clamp(x,-l,l),rz=z-clamp(z,-w,w),d=hypot(rx,rz);
      if(d>.215)continue;
      const front=l-abs(x)<w-abs(z);
      const nx=d?rx/d:front?Math.sign(x)||1:0,nz=d?rz/d:front?0:Math.sign(z)||1;
      const power=speed*nx+side*nz+(c.spin||0)*(x*nz-z*nx);
      return {power,side:z>=0?1:-1,nx:nx*a-nz*b,nz:nx*b+nz*a,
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
      const fall=k.power>=3.45,f=min(k.power,20);
      // A centred strike carries the pelvis onto the bonnet. Off-centre
      // strikes transfer less speed and allow the person to roll off sooner.
      const roll=k.side*min(f*.45,1.45+max(0,k.lateral)*2.8);
      const vx=k.nx*f*.47+k.vx*.34-k.b*roll,vz=k.nz*f*.47+k.vz*.34+k.a*roll;
      u.hit={age:0,fall,side:k.side,vx,vz,up:fall?min(4,f*.32):0,from:u.a,to:atan2(-vz,-vx)};
      u.speed=0;onHit?.(u,c,k.power);break;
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
  return {resident,contact,forget:id=>memory.delete(id)};
};
window.KubachiImpactPose=function({body,head,limbs},hit){
  if(!body||!hit)return;
  const {age:t,side:s,fall}=hit;
  function smooth(a,b){const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)}
  const brace=smooth(0,.14)*(1-smooth(.24,.8)),down=fall?smooth(.025,.59)*(1-smooth(1.77,3.26)):0;
  const rise=fall?smooth(1.78,2.48)*(1-smooth(2.48,3.31)):0;
  const plant=fall?smooth(1.47,2.08):0;
  const roll=s*(.13*down+.17*rise+.16*brace)*(1-plant);
  let lowest=Infinity;
  body.position.y-=.714*down+.13*rise+.066*brace;
  body.rotation.set(roll,.17*s*brace,1.53*down+.31*brace-.81*rise);
  if(plant){
    const straighten=smooth(2.14,3.28);
    body.position.y=.182+.718*straighten;
    body.rotation.z=1.53*(1-smooth(1.72,2.48))-.66*smooth(2.15,2.56)*(1-smooth(2.56,3.28));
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
    tailor();
  }
  if(lowest<0)body.position.y-=lowest;
};