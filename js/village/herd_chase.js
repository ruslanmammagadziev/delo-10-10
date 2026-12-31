// Herd members keep their pasture ids and rigs throughout the pursuit.
// The driver owns the pursuit result. Bystanders resolve their own contacts.
window.KubachiHerdChase=(world,fields,sample)=>{
  const {min,max,abs,cos,sin,hypot,atan2,sign}=Math;
  const clamp=(n,lo,hi)=>max(lo,min(hi,n));
  const smooth=n=>(n=clamp(n,0,1),n*n*(3-2*n));
  const wrap=a=>atan2(sin(a),cos(a));
  const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
  const remote=new Map(),home=new Map();
  let pack=null,cooldown=0,shelter=null;
  // Work in the parked vehicle's local frame. Its footprint isn't terrain,
  // so world.pass alone would let a cow run (or strike) through a door.
  function bodyGap(x,z){
    const q=shelter;
    if(!q)return Infinity;
    const dx=x-q.x,dz=z-q.z;
    return max(abs(dx*q.u+dz*q.v)-q.l,abs(dz*q.u-dx*q.v)-q.w);
  }
  // Samples on a timetable must not resume on the far side of a blocked lane.
  // Keep their displaced poses until they have walked back to their schedule.
  const held=new Map(),vehicles=[];
  function road(p,peers=[],traffic=[]){
    vehicles.length=0;
    const add=q=>{
      if(!q||q.inside||q.ride||q.stale||q.away)return;
      const car=q.car<0?q.park:q;
      if(car&&car.car>=0&&world.atlas.garage[car.car]&&!car.hover&&!(car.lift>1.6))vehicles.push(car);
    };
    add(p.serviceBus);
    for(const q of traffic)add(q);
    for(const q of peers)add(q);
  }
  // Project the shoulders and haunches onto the two chassis axes and
  // the animal's side. Use the shortest separation, including at corners.
  function push(c,q){
    if(!q||abs(c.x-q.x)>5.5||abs(c.z-q.z)>5.5||q.hover||q.lift>1.6)return false;
    const spec=world.atlas.garage[q.car];
    if(!spec)return false;
    const s=size(c),a=cos(c.a),b=sin(c.a),u=cos(q.a),v=sin(q.a);
    // The muzzle projects beyond the shoulders except during a head-down
    // ram. Keep room for the horns to meet the panel during that lunge.
    const angle=c.ram<0?c.ram*.91:(c.ram||0)*.35;
    const nose=max(1.085,.49+.955*cos(angle)+.17*sin(angle));
    const shift=(nose-.955)*.5*s;
    const dx=c.x-q.x+shift*a,dz=c.z-q.z+shift*b;
    const l=spec[1]/2000,w=spec[2]/2000,r=(.39+.1*(c.rest||0))*s,h=.565*s+shift;
    const x=dx*u+dz*v,z=dz*u-dx*v,y=dz*a-dx*b;
    const co=abs(u*a+v*b),si=abs(u*b-v*a);
    const end=l+h*co+r-abs(x),side=w+h*si+r-abs(z),flank=l*si+w*co+r-abs(y);
    if(min(end,side,flank)<=0)return false;
    const base=world.ground(c.x,c.z),deck=q.roadY??world.ground(q.x,q.z);
    if(base==null||deck==null)return false;
    const floor=deck+(q.lift||0)+x*sin(q.roadPitch||0)-z*sin(q.roadRoll||0);
    if(floor>base+1.38||floor+spec[3]*.001<base+.14)return false;
    let nx,nz;
    if(end<=side&&end<=flank){nx=u*(sign(x)||1);nz=v*(sign(x)||1)}
    else if(side<=flank){nx=-v*(sign(z)||1);nz=u*(sign(z)||1)}
    else {nx=-b*(sign(y)||1);nz=a*(sign(y)||1)}
    const depth=min(end,side,flank)+.002;
    c.x+=nx*depth;c.z+=nz*depth;
    return true;
  }
  function separateCars(p,c){
    const own=p.car<0?p.park:p.ride?null:p;
    let moved=push(c,own);
    for(const car of vehicles)if(push(c,car))moved=true;
    if(moved&&vehicles.length)push(c,own);
    return moved;
  }
  function pasture(p,j,i,t,dt){
    const q=sample(j,i,t),c=held.get(q.id);
    if(c){
      const dx=q.x-c.x,dz=q.z-c.z,d=hypot(dx,dz),step=dt*1.85;
      if(d>step){
        q.x=c.x+dx*step/d;q.z=c.z+dz*step/d;
        q.a=wrap(c.a+clamp(wrap(atan2(dz,dx)-c.a),-dt*3,dt*3));
        q.rest=q.graze=0;
        q.walk=1;q.step=c.step+step*4.6;
      }else held.delete(q.id);
    }
    if(separateCars(p,q)){
      held.set(q.id,q);
      if(c&&distance(c,q)<dt*.2){q.walk=0;q.step=c.step}
    }else if(held.has(q.id))held.set(q.id,q);
    return q;
  }
  function impact(p,cow){
    const from=p.sweepFrom||p,spec=world.atlas.garage[p.car];
    const l=spec[1]/2000,w=spec[2]/2000;
    const dx=p.x-from.x,dz=p.z-from.z;
    // Sweep the body and shoulders, including reverse and low frame rates.
    if(hypot(dx,dz)>9)return;
    const n=max(1,Math.ceil(hypot(dx,dz)/.38));
    for(let i=0;i<=n;i++){
      const t=i/n,a=from.a+wrap(p.a-from.a)*t,u=cos(a),v=sin(a);
      const x=cow.x-from.x-t*dx,z=cow.z-from.z-t*dz;
      const along=x*u+z*v,across=z*u-x*v;
      if(abs(along)>l+1.7||abs(across)>w+1.7)continue;
      const ground=world.ground(cow.x,cow.z),deck=p.roadY??world.ground(p.x,p.z);
      if(ground==null||deck==null||abs(ground-deck)>1.62)continue;
      for(const offset of [0,.695,-.565,1.05]){
        const m=offset*size(cow);
        if(hypot(max(0,abs(along+m*cos(cow.a-a))-l),max(0,abs(across+m*sin(cow.a-a))-w))<.42*size(cow))
          return {side:across>=0?1:-1,u,v,w,l,along};
      }
    }
  }
  function strike(c,p,hit){
    const {side,u,v,w,l,along}=hit;
    c.attack=null;c.ram=0;c.down=0;c.stagger=0;c.speed=0;c.graze=0;c.struck=true;
    c.spin=side*(p.speed>=0?1:-1);
    c.launch=clamp(abs(p.speed)*.71,2.4,11)*sign(p.speed);
    c.skid=max(.6,w+1.18-side*((c.z-p.z)*u-(c.x-p.x)*v));
    c.roll=sign((u*cos(c.a)+v*sin(c.a))*side)||1;
    c.ax=u;c.az=v;
    if(abs(along)>l-.45)p.speed*=.68;
  }
  function touch(p,t){
    if(cooldown>0||p.car<0||p.ride||p.inside||p.hover||p.lift>.31||p.duelling||abs(p.speed)<2.2)return;
    for(const cow of p.cattle||[]){
      if(cow.remote||cow.down!=null||cow.returning||distance(cow,p)>9)continue;
      const hit=impact(p,cow);
      if(!hit)continue;
      const field=Math.floor(cow.id/7);
      if(!pack){
        const members=Array.from({length:fields[field][3]},(_,i)=>{
          const id=field*7+i,c=p.cattle.find(q=>q.id===id)||sample(field,i,t);
          held.delete(id);
          return {...c,graze:0,speed:0,walk:0,restStart:c.rest,stagger:.26+.13*i,fall:0,call:6,dung:0};
        });
        pack={field,members,foot:false,falls:0,grace:0,next:1.25,dents:0,elapsed:0,free:0,cornered:0,call:0,trail:[{x:p.x,z:p.z}],x:p.x,z:p.z};
      }
      if(pack.field!==field)continue;
      const member=pack.members[cow.id%7];
      if(member.down==null)strike(member,p,hit);
    }
  }
  function move(c,x,z){
    const y=world.ground(c.x,c.z),Y=world.ground(x,z);
    if(Y==null||y==null||abs(y-Y)>.49+hypot(x-c.x,z-c.z)*.57)return false;
    const body={x:c.x,z:c.z,car:-1,a:c.a,lift:0,inside:0};
    if(shelter&&bodyGap(x,z)<min(.83,bodyGap(c.x,c.z)))return false;
    if(!world.pass(body,x,z))return false;
    c.x=x;c.z=z;return true;
  }
  function fallen(c,dt){
    if(c.down==null)return false;
    c.down+=dt;
    const time=c.down,fall=smooth(time/.47),up=smooth((time-1.42)/1.19);
    c.rest=fall*(1-up);
    c.fall=c.roll*fall*(1-smooth((time-1.26)/.88));
    c.walk=0;
    if(time<.84){
      const vx=c.launch*Math.exp(-time*3.4),vz=c.spin*sign(c.launch)*c.skid*max(0,1-time/.82)*2.65;
      move(c,c.x+(vx*c.ax-vz*c.az)*dt,c.z+(vx*c.az+vz*c.ax)*dt);
      c.a=wrap(c.a+c.spin*dt*1.65*(1-fall));
    }
    if(up===1)delete c.down;
    return true;
  }
  function run(c,target,pace,dt,group,car){
    if(car&&car!==shelter&&distance(c,target)<.54){
      const look=atan2(car.z-c.z,car.x-c.x);
      c.a=wrap(c.a+clamp(wrap(look-c.a),-dt*4,dt*4));
      c.speed=c.walk=0;
      return;
    }
    const dx=target.x-c.x,dz=target.z-c.z,dist=hypot(dx,dz);
    let u=dx/max(.04,dist),v=dz/max(.04,dist);
    for(const b of group)if(b!==c){
      const x=c.x-b.x,z=c.z-b.z,d=hypot(x,z);
      const width=car?2.16:1.75;
      if(d<width){
        const push=(width-d)/max(.21,d)*(car?1.8:1.2);
        u+=x*push;v+=z*push;
      }
    }
    if(car){
      // Skirt the bodywork when approaching a position on the far side.
      const a=car.a,ca=cos(a),sa=sin(a),x=c.x-car.x,z=c.z-car.z;
      const side=z*ca-x*sa,along=x*ca+z*sa;
      const lateral=abs(side)-car.w,longitudinal=abs(along)-car.l;
      if(max(lateral,longitudinal)<1.33){
        const across=lateral>longitudinal;
        const nx=across?-sa*sign(side):ca*sign(along),nz=across?ca*sign(side):sa*sign(along);
        const push=max(0,(1.33-max(lateral,longitudinal))*1.6-u*nx-v*nz);
        u+=nx*push;v+=nz*push;
        if(!across&&abs(side)<car.w+.4&&dist>2.6){
          const flank=sign((target.z-car.z)*ca-(target.x-car.x)*sa);
          u-=sa*flank;v+=ca*flank;
        }
      }
    }
    const turn=wrap(atan2(v,u)-c.a);
    c.a=wrap(c.a+clamp(turn,-dt*4.2,dt*4.2));
    const wanted=min(pace,max(0,dist-.27)*2.9)*max(.045,cos(turn));
    c.speed+=clamp(wanted-c.speed,-18*dt,dt*8.2);
    const step=min(dist,c.speed*dt);
    for(const angle of [0,.56,-.56,1.14,-1.14]){
      const a=c.a+angle;
      if(move(c,c.x+cos(a)*step,c.z+sin(a)*step)){
        c.a=a;c.step+=step*(c.speed>4?1.86:4.6);c.walk=min(1,c.speed*.9);return;
      }
    }
    c.speed=0;c.walk=0;
  }
  function clear(c,x,z){
    const ground=world.ground(c.x,c.z),y=world.ground(x,z);
    if(y==null||ground==null||abs(ground-y)>.85)return false;
    const probe={car:-1,inside:0,a:c.a,x:c.x,z:c.z,lift:0};
    for(const f of [.3,.6,.86]){
      const X=c.x+(x-c.x)*f,Z=c.z+(z-c.z)*f;
      if(bodyGap(X,Z)<.06||!world.pass(probe,X,Z))return false;
    }
    return bodyGap(x,z)>.045;
  }
  function horns(p,c,s,dt,notify,hit){
    const a=c.attack;
    if(!a)return;
    const wind=c.bull?.55:.38,old=a.age;
    a.age+=dt;
    // First plant the forefeet, draw back and lower the poll. Commit
    // to the original line: turning away during the wind-up evades it.
    const lunge=t=>smooth((t-wind)/.28),settle=t=>smooth((t-wind-.38)/.36);
    const shift=t=>-.18*smooth(t/wind)+a.length*lunge(t)-(a.length-.18)*settle(t);
    const pose=t=>-smooth(t/(wind*.79))+1.9*smooth((t-wind-.18)/.22)-.9*settle(t);
    const count=Math.ceil(dt/.014);
    for(let k=1;k<=count;k++){
      const t=old+k*dt/count;
      c.ram=pose(t);
      const thrust=shift(t)-shift(t-dt/count),u=cos(c.a),v=sin(c.a);
      if(!a.hit||thrust<0)move(c,c.x+thrust*u,c.z+thrust*v);
      if(!a.foot)push(c,p);
      if(t<wind||t>wind+.37||a.hit||!a.foot&&p.lift>.46||a.foot&&(p.hit||p.lift>.67))continue;
      // Match the tapered tips of the horn rig in cattle.js, including
      // bull width. Contact is resolved in the target's local axes.
      const scale=size(c);
      const angle=c.ram<0?c.ram*.91:c.ram*.35;
      const reach=scale*(.49+.605*cos(angle)-(c.bull?.426:.38)*sin(angle));
      const half=scale*(c.bull?.47:.36);
      const ax=cos(p.a),az=sin(p.a);
      for(const offset of [-half,half]){
        const X=c.x+reach*u-offset*v,Z=c.z+reach*v+offset*u;
        const dx=X-p.x,dz=Z-p.z,x=dx*ax+dz*az,z=dz*ax-dx*az;
        const lat=max(0,abs(z)-s.w),long=max(0,abs(x)-s.l);
        if(hypot(lat,long)>(a.foot?.415:.115)||!clear(c,X,Z))continue;
        const height=world.ground(X,Z),base=a.foot?p.footY:p.roadY;
        if(base!=null&&abs(base-height)>1.65)continue;
        a.hit=true;
        const power=c.bull?9.2:6.2+(c.id%4)*.32;
        if(a.foot){
          s.falls++;s.lastFall=s.elapsed;s.grace=4.95;s.stomped=false;s.stomper=null;
          hit?.({kind:'gore',power,u,v,cow:c});notify('gore');
        }else{
          const side=abs(z)-s.w>abs(x)-s.l;
          const nx=side?0:sign(x),nz=side?sign(z):0;
          const at=clamp(.5+(side?x/(s.l*2):z/(s.w*2)),.03,.97);
          hit?.({kind:'horn',power,nx,nz,at,cow:c});
          s.dents++;
          s.punch=s.elapsed;s.panel=side?(nz>0?'справа':'слева'):nx>0?'спереди':'сзади';
        }
        break;
      }
    }
    c.walk=.45*(1-settle(a.age));c.speed=0;c.step+=dt*c.walk*9;
    if(a.age>=wind+.75){c.attack=null;c.ram=0;c.walk=0}
  }
  function charge(p,c,s,dt,gap,notify,hit){
    if(c.attack){
      horns(p,c,s,dt,notify,hit);
      return true;
    }
    if(gap>2.22||gap<.4||s.grace>0||p.hit||p.lift>.55||s.elapsed<s.next||
      s.elapsed<(c.ready||0)||!s.foot&&abs(p.speed)>7)return false;
    const u=cos(p.a),v=sin(p.a),x=c.x-p.x,z=c.z-p.z;
    const m=clamp(x*u+z*v,-s.l,s.l),n=clamp(z*u-x*v,-s.w,s.w);
    const X=p.x+u*m-v*n,Z=p.z+v*m+u*n;
    if(!clear(c,X,Z))return false;
    // Aim one tip at the player's torso. A bull's horns straddle the
    // shoulders if the line of its nose points straight at the target.
    // At a bumper corner a straight line between the horns can miss
    // both panels. Turn slightly to catch the nearer panel with one tip.
    const corner=!s.foot&&abs(m)===s.l&&abs(n)===s.w;
    const aim=s.foot?(c.id%2?1:-1)*atan2(c.bull?.38:.23,1.16):
      corner?sign(m*n)*atan2(c.bull?.41:.32,1.16):0;
    const turn=wrap(atan2(Z-c.z,X-c.x)+aim-c.a);
    c.a=wrap(c.a+clamp(turn,-dt*5.4,dt*5.4));
    c.speed=0;c.walk=.3;
    if(abs(turn)>(s.foot?.065:.22))return true;
    c.attack={age:0,length:max(.35,gap-(s.foot?.72:.82)),foot:s.foot};
    c.ready=s.elapsed+(c.bull?3.9:3.35);
    s.next=s.elapsed+(s.foot?1.26:.86);
    window.EngineSound?.moo?.(x,z,s.yaw,c.bull,c.id);
    return true;
  }
  const size=c=>c.bull?1.12:.9+.123*(c.id*7%11)/10;
  // The standing rig places its two front feet at (.543 + .019, ±.226).
  // Only a planted foot inside the prone body capsule produces a jolt.
  function planted(p,c){
    const u=cos(p.a),v=sin(p.a),a=cos(c.a),b=sin(c.a);
    for(const side of [-.226,.226]){
      const X=c.x+size(c)*(.562*a-side*b),Z=c.z+size(c)*(.562*b+side*a);
      const x=X-p.x,z=Z-p.z,k=clamp(x*u+z*v,-.7,.7);
      if(hypot(x-k*u,z-k*v)>.35||!clear(c,X,Z))continue;
      const y=world.ground(X,Z),base=p.footY??world.ground(p.x,p.z);
      if(base!=null&&abs(y-base)<.36)return {x:X,z:Z};
    }
  }
  function stomp(p,c,s,dt,hit){
    if(!p.hit?.gored||p.hit.age<.4||p.hit.age>1.88||s.stomped||c.attack)return;
    const d=distance(p,c);
    if(!s.stomper){
      if(p.hit.age>1.28||d>2.77||!clear(c,p.x,p.z))return;
      s.stomper=c;
    }
    if(s.stomper!==c)return;
    if(c.stamp>0){
      if(c.stamp<=.08){
        const foot=planted(p,c);
        s.stomper=null;s.stomped=true;
        if(foot)hit?.({kind:'stomp',power:4.1,cow:c,foot});
      }
      return true;
    }
    // Close on the nearest point of the body, turning before stepping.
    // Once the legs leave the ground the target can no longer move them.
    const u=cos(p.a),v=sin(p.a),k=clamp((c.x-p.x)*u+(c.z-p.z)*v,-.56,.56);
    const x=p.x+k*u-c.x,z=p.z+k*v-c.z,turn=wrap(atan2(z,x)-c.a);
    c.a=wrap(c.a+clamp(turn,-5.3*dt,5.3*dt));
    if(abs(turn)<.22&&planted(p,c)){
      c.stamp=.48;c.walk=c.speed=0;
    }else if(p.hit.age>1.39){
      s.stomper=null;return false;
    }else{
      const stride=min(dt*3.45,max(0,hypot(x,z)-.56*size(c)))*max(0,cos(turn));
      c.speed=stride/max(dt,.001);c.walk=min(1,c.speed);c.step+=stride*4.6;
      move(c,c.x+stride*cos(c.a),c.z+stride*sin(c.a));
    }
    return true;
  }
  function separate(members,dt,plantedCow){
    // Check overlapping shoulders and haunches even when both centres
    // have different slots. Keep the attacking animal's feet anchored.
    for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
      const a=members[i],b=members[j];
      if(a.down!=null||b.down!=null||a.rest||b.rest||distance(a,b)>2.7)continue;
      const holdA=a.attack||a===plantedCow,holdB=b.attack||b===plantedCow;
      let overlap=0,u=0,v=0;
      for(const l of [-.58,0,.56])for(const w of [-.58,0,.56]){
        const x=a.x+cos(a.a)*l*size(a)-b.x-cos(b.a)*w*size(b);
        const z=a.z+sin(a.a)*l*size(a)-b.z-sin(b.a)*w*size(b);
        const d=hypot(x,z),push=.49*(size(a)+size(b))-d;
        if(push>overlap){overlap=push;u=d?x/d:1;v=d?z/d:0}
      }
      if(!overlap)continue;
      const m=min(overlap,dt*4)*(holdA||holdB?1:.51);
      if(!holdA)move(a,a.x+u*m,a.z+v*m);
      if(!holdB)move(b,b.x-u*m,b.z-v*m);
    }
  }
  function pursue(p,dt,yaw,notify,hit){
    const s=pack;s.elapsed+=dt;s.yaw=yaw;
    const foot=p.car<0;
    if(foot!==s.foot){
      s.foot=foot;s.slots=null;s.cornered=s.free=0;
      s.trail=[{x:p.x,z:p.z}];s.grace=foot?1.05:.43;
      for(const c of s.members){c.attack=null;c.ram=c.stamp=0}
      if(foot)notify('foot');
    }
    s.grace=max(0,s.grace-dt);
    const spec=world.atlas.garage[p.car],l=foot?0:spec[1]/2000,w=foot?0:spec[2]/2000;
    s.l=l;s.w=w;
    const u=cos(p.a),v=sin(p.a);
    if(distance(s.trail.at(-1),p)>2){
      s.trail.push({x:p.x,z:p.z});if(s.trail.length>80)s.trail.shift();
    }
    const stopped=!foot&&abs(p.speed)<2,car=stopped?{x:p.x,z:p.z,a:p.a,l,w}:null;
    if(stopped&&!s.slots){
      // Reserve six distinct places and keep each cow on its side of the car.
      const points=[[l+1.62,0],[-l-1.62,0],[.71*l,w+1.62],[-.71*l,w+1.62],[.71*l,-w-1.62],[-.71*l,-w-1.62]];
      s.slots=new Map();
      const pairs=s.members.flatMap(c=>points.map(([a,b],k)=>({
        c,k,d:hypot(p.x+a*u-b*v-c.x,p.z+a*v+b*u-c.z)
      }))).sort((a,b)=>a.d-b.d);
      const used=new Set();
      for(const {c,k} of pairs)if(!s.slots.has(c)&&!used.has(k)){
        s.slots.set(c,points[k]);used.add(k);
      }
    }else if(!stopped)s.slots=null;
    let nearest=Infinity,caller;
    for(const [i,c] of s.members.entries()){
      c.stamp=max(0,(c.stamp||0)-dt);
      if(fallen(c,dt))continue;
      const age=s.elapsed-c.stagger;
      c.rest=c.restStart*(1-smooth(age/1.26));
      if(age<=0||c.rest>.01)continue;
      const x=c.x-p.x,z=c.z-p.z,d=hypot(x,z);
      const gap=hypot(max(0,abs(x*u+z*v)-l),max(0,abs(z*u-x*v)-w));
      if(gap<nearest){nearest=gap;caller=c}
      if(foot&&stomp(p,c,s,dt,hit))continue;
      if(charge(p,c,s,dt,gap,notify,hit))continue;
      const side=i%2?1:-1;
      const [behind,flank]=s.slots?.get(c)||[-(l+1.36+Math.floor(i/2)*1.96)*sign(p.speed),side*(w+.7)];
      let goal={x:p.x+behind*u-flank*v,z:p.z+behind*v+flank*u};
      // Take bends along the driver's actual path instead of cutting through buildings.
      if(d>11){
        let near=0;
        for(let j=1;j<s.trail.length;j++)if(distance(c,s.trail[j])<distance(c,s.trail[near]))near=j;
        const q=s.trail[min(s.trail.length-1,near+3)];
        goal={x:q.x-side*v*.72,z:q.z+side*u*.72};
      }
      if(foot&&d<=11){
        // Keep a lane around the driver and route around the parked car.
        // During recovery the rest of the herd moves past, leaving a way out.
        const bearing=atan2(z,x);
        const r=p.hit?(p.hit.age<1.19&&d<2.45?1.41:3.25):(i<3?1.41:2.04);
        goal={x:p.x+r*cos(bearing),z:p.z+r*sin(bearing)};
        if(p.park){
          const q=p.park,dim=world.atlas.garage[q.car],ca=cos(q.a),sa=sin(q.a);
          const L=dim[1]/2000+.87,W=dim[2]/2000+.71;
          const along=(c.x-q.x)*ca+(c.z-q.z)*sa,side=(c.z-q.z)*ca-(c.x-q.x)*sa;
          const playerSide=(p.z-q.z)*ca-(p.x-q.x)*sa;
          if(abs(along)<L&&abs(side)<W+1.2&&side*playerSide<0){
            c.around??=sign(along)||1;
            const m=c.around*(L+.27),n=sign(side)*W;
            goal={x:q.x+m*ca-n*sa,z:q.z+m*sa+n*ca};
          }else c.around=null;
        }
      }
      const speed=foot?(c.bull?10.55:8.4+(i%3)*.66):c.bull?13.5:10.8+(i%3)*.84;
      run(c,goal,speed,dt,s.members,car||shelter);
    }
    separate(s.members,dt,s.stomper);
    for(const c of s.members)separateCars(p,c);
    s.gap=nearest;
    if(caller&&s.elapsed>=s.call&&nearest<35){
      window.EngineSound?.moo?.(caller.x-p.x,caller.z-p.z,yaw,caller.bull,caller.id);
      s.call=s.elapsed+3.45;
    }
    // A fallen solo animal must have a chance to stand before the timer starts.
    s.required=foot?12:45;s.hold=foot?3:6;
    if(s.elapsed>2.65&&nearest>s.required&&!p.hit)s.free+=dt;else s.free=0;
    if(!foot&&nearest<2.4&&s.dents>0&&abs(p.speed)<3)s.cornered+=dt;
    else s.cornered=max(0,s.cornered-2*dt);
    s.x=p.x;s.z=p.z;
    if(foot&&s.falls>=2&&s.elapsed-s.lastFall>1.63)return 'down';
    return s.free>=s.hold?'escaped':s.cornered>=6?'caught':'';
  }
  function retire(){
    if(!pack)return;
    for(const c of pack.members){c.attack=null;c.ram=c.stamp=0;c.returning=true;home.set(c.id,c)}
    pack=null;cooldown=10;
  }
  function returning(p,t,dt){
    for(const [id,c] of home){
      const goal=sample(Math.floor(id/7),id%7,t);
      if(pack?.field===Math.floor(id/7)){home.delete(id);continue}
      if(distance(p,c)>136&&distance(p,goal)>136||distance(c,goal)<.34){home.delete(id);continue}
      if(fallen(c,dt)){separateCars(p,c);continue}
      c.rest=max(0,c.rest-dt);
      if(!c.rest)run(c,goal,3.8,dt,home.values());
      separateCars(p,c);
    }
  }
  // Each player resolves their own fall from the herd poses they see. No
  // network packet can nominate a victim. Residents use the same contact.
  const previous=new WeakMap(),walkers=new WeakMap();
  let clock=0;
  function bystanders(p,dt,street,hit,react){
    clock+=dt;
    if(!pack&&!remote.size)return;
    const people=street.filter(u=>u.car<0&&!u.inside&&!u.remote&&!u.storyOnly&&!u.ride&&!u.sitting&&(u.exit??1)>.6);
    if(remote.size&&p.car<0&&!p.ride&&!p.climb&&!p.action&&!p.orchardSeat)people.push(p);
    function check(c){
      const old=previous.get(c);
      previous.set(c,{x:c.x,z:c.z,a:c.a,speed:c.speed,time:clock});
      if(c.down!=null||c.rest>.12||abs(c.fall)>.1||c.returning)return;
      const seen=old&&clock-old.time<.2&&distance(c,old)<2.5;
      const dx=seen?c.x-old.x:0,dz=seen?c.z-old.z:0;
      const u=cos(c.a),v=sin(c.a),s=size(c);
      // The backward step in the wind-up and grazing are harmless.
      const advancing=dx*u+dz*v;
      // A delayed sample can already report braking while the visible
      // shoulders are still crossing a walker. Sweep that last stride too.
      if(!(c.speed>1.4)&&!(seen&&old.speed>1.4&&advancing>dt*.5)&&!(c.ram&&advancing>dt*.3))return;
      for(const q of people){
        if(q===p&&!c.remote||q.hit||q.lift>.65||distance(q,c)>4.8)continue;
        const last=walkers.get(q);
        if(last?.until>clock)continue;
        const moved=last&&clock-last.time<.2&&distance(q,last)<1.45;
        const mx=dx-(moved?q.x-last.x:0),mz=dz-(moved?q.z-last.z:0);
        const steps=max(1,Math.ceil(hypot(mx,mz)/.19));
        for(let j=0;j<=steps;j++){
          const t=j/steps,x=q.x-c.x+mx*t,z=q.z-c.z+mz*t;
          const a=c.a+(seen?wrap(old.a-c.a)*t:0),ca=cos(a),sa=sin(a);
          const along=x*ca+z*sa,side=z*ca-x*sa;
          const body=hypot(side,along-clamp(along,-.55*s,.65*s))<.37*s+.24;
          const horns=hypot(abs(side)-(c.bull?.47:.36)*s,along-1.12*s)<.31;
          const head=hypot(side,along-1.19*s)<.19*s+.24;
          if(!body&&!horns&&!head)continue;
          const y=q.footY??world.ground(q.x,q.z),base=world.ground(c.x,c.z);
          if(y==null||base==null||abs(y-base)>.92||!clear(c,q.x,q.z))break;
          const event={kind:'gore',power:c.bull?8.2:6.1,u:ca,v:sa,cow:c};
          if(q===p)hit?.(event);else react?.(q,event);
          walkers.set(q,{until:clock+4.8});
          break;
        }
      }
    }
    if(pack)for(const c of pack.members)check(c);
    for(const c of remote.values())check(c);
    for(const q of people)walkers.set(q,{x:q.x,z:q.z,time:clock,until:walkers.get(q)?.until});
  }
  function update(p,t,dt,yaw,enabled,notify,hit,street=[],react){
    cooldown=max(0,cooldown-dt);
    const q=p.car<0&&p.park,dim=q&&world.atlas.garage[q.car];
    shelter=dim?{x:q.x,z:q.z,a:q.a,u:cos(q.a),v:sin(q.a),l:dim[1]/2000,w:dim[2]/2000}:null;
    if(!enabled||p.inside||p.ride||p.hover||p.duelling||p.climb||pack&&distance(p,pack)>9){
      if(pack)notify('left');
      retire();
    }else{
      const was=!!pack;
      touch(p,t);
      if(!was&&pack)notify('start');
      if(pack){
        const result=pursue(p,dt,yaw,notify,hit);
        if(result){notify(result,pack.elapsed);retire()}
      }
    }
    returning(p,t,dt);
    for(const c of remote.values())separateCars(p,c);
    if(enabled&&!p.inside&&!p.duelling&&dt>0)bystanders(p,dt,street,hit,react);
    p.herd=pack?.members.map(c=>[c.id,c.x,c.z,wrap(c.a),c.speed,c.fall,c.rest,c.step%6.283,c.ram||0,c.stamp||0]);
  }
  function visitors(p,dt,peers){
    for(const [id,q] of remote)if((q.ttl-=dt)<=0){
      remote.delete(id);
      if(!pack||pack.field!==Math.floor(id/7)){
        q.fall=q.ram=q.stamp=0;q.returning=true;home.set(id,q);
      }
    }
    for(const u of peers){
      const rows=u.district?.herd;
      if(!rows||u.stale||u.away||u.inside)continue;
      for(const [id,x,z,a,speed,fall,rest,step,ram=0,stamp=0] of rows){
        const j=Math.floor(id/7),i=id%7;
        if(!fields[j]||i>=fields[j][3]||pack?.field===j)continue;
        let q=remote.get(id);
        if(!q||hypot(q.x-x,q.z-z)>12){
          q={...sample(j,i,0),x,z,a,step,remote:true,dung:0,graze:0,call:6};
          home.delete(id);remote.set(id,q);
        }
        // A delayed pose must not jump from one side of a van to the other.
        const k=min(1-Math.exp(-dt*12),dt*18/max(.01,hypot(x-q.x,z-q.z)));
        q.x+=(x-q.x)*k;q.z+=(z-q.z)*k;q.a+=wrap(a-q.a)*k;
        q.walk=min(1,speed);q.step+=wrap(step-q.step)*k;
        q.fall=fall;q.rest=rest;q.speed=speed;q.ram=ram;q.stamp=stamp;q.ttl=.48;
      }
    }
  }
  return {update,visitors,road,pasture,separateCars,get active(){return pack},
    pose:(j,i)=>pack?.field===j?pack.members[i]:remote.get(j*7+i)||home.get(j*7+i),
    includes:j=>pack?.field===j||remote.size>0||home.size>0};
};
