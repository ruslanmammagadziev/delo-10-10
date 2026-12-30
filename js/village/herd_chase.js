// Herd members keep their pasture ids and rigs throughout the pursuit.
// Only the driver decides the result. Other clients receive visual poses.
window.KubachiHerdChase=(world,fields,sample)=>{
  const {min,max,abs,cos,sin,hypot,atan2,sign}=Math;
  const clamp=(n,lo,hi)=>max(lo,min(hi,n));
  const smooth=n=>(n=clamp(n,0,1),n*n*(3-2*n));
  const wrap=a=>atan2(sin(a),cos(a));
  const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
  const remote=new Map(),home=new Map();
  let pack=null,cooldown=0;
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
      if(abs(along)>l+1.14||abs(across)>w+1.14)continue;
      for(const m of [0,.62,-.52]){
        if(hypot(max(0,abs(along+m*cos(cow.a-a))-l),max(0,abs(across+m*sin(cow.a-a))-w))<.39)
          return {side:across>=0?1:-1,u,v,w,l,along};
      }
    }
  }
  function strike(c,p,hit){
    const {side,u,v,w,l,along}=hit;
    c.down=0;c.stagger=0;c.speed=0;c.graze=0;c.struck=true;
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
      if(cow.remote||cow.struck||cow.returning||distance(cow,p)>9)continue;
      const hit=impact(p,cow);
      if(!hit)continue;
      const field=Math.floor(cow.id/7);
      if(!pack){
        const members=Array.from({length:fields[field][3]},(_,i)=>{
          const c=sample(field,i,t);
          return {...c,graze:0,speed:0,walk:0,restStart:c.rest,stagger:.26+.13*i,fall:0,call:6,dung:0};
        });
        pack={field,members,elapsed:0,free:0,cornered:0,call:0,trail:[{x:p.x,z:p.z}],x:p.x,z:p.z};
      }
      if(pack.field!==field)continue;
      const member=pack.members[cow.id%7];
      if(!member.struck)strike(member,p,hit);
    }
  }
  function move(c,x,z){
    const y=world.ground(c.x,c.z),Y=world.ground(x,z);
    if(Y==null||y==null||abs(y-Y)>.49+hypot(x-c.x,z-c.z)*.57)return false;
    const body={x:c.x,z:c.z,car:-1,a:c.a,lift:0,inside:0};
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
    if(car&&distance(c,target)<.54){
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
  function pursue(p,dt,yaw){
    const s=pack;s.elapsed+=dt;
    const spec=world.atlas.garage[p.car],l=spec[1]/2000,w=spec[2]/2000;
    const u=cos(p.a),v=sin(p.a);
    if(distance(s.trail.at(-1),p)>2){
      s.trail.push({x:p.x,z:p.z});if(s.trail.length>80)s.trail.shift();
    }
    const stopped=abs(p.speed)<2,car=stopped?{x:p.x,z:p.z,a:p.a,l,w}:null;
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
      if(fallen(c,dt))continue;
      const age=s.elapsed-c.stagger;
      c.rest=c.restStart*(1-smooth(age/1.26));
      if(age<=0||c.rest>.01)continue;
      const x=c.x-p.x,z=c.z-p.z,d=hypot(x,z);
      const gap=hypot(max(0,abs(x*u+z*v)-l),max(0,abs(z*u-x*v)-w));
      if(gap<nearest){nearest=gap;caller=c}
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
      run(c,goal,c.bull?13.5:10.8+(i%3)*.84,dt,s.members,car);
    }
    s.gap=nearest;
    if(caller&&s.elapsed>=s.call&&nearest<35){
      window.EngineSound?.moo?.(caller.x-p.x,caller.z-p.z,yaw,caller.bull,caller.id);
      s.call=s.elapsed+3.45;
    }
    // A fallen solo animal must have a chance to stand before the timer starts.
    if(s.elapsed>2.65&&nearest>45)s.free+=dt;else s.free=0;
    if(nearest<2.28&&s.elapsed>3.5&&abs(p.speed)<3)s.cornered+=dt;
    else s.cornered=max(0,s.cornered-2*dt);
    s.x=p.x;s.z=p.z;
    return s.free>=6?'escaped':s.cornered>=3?'caught':'';
  }
  function retire(){
    if(!pack)return;
    for(const c of pack.members){c.returning=true;home.set(c.id,c)}
    pack=null;cooldown=10;
  }
  function returning(p,t,dt){
    for(const [id,c] of home){
      const goal=sample(Math.floor(id/7),id%7,t);
      if(pack?.field===Math.floor(id/7)){home.delete(id);continue}
      if(distance(p,c)>136&&distance(p,goal)>136||distance(c,goal)<.34){home.delete(id);continue}
      if(fallen(c,dt))continue;
      c.rest=max(0,c.rest-dt);
      if(!c.rest)run(c,goal,3.8,dt,home.values());
    }
  }
  function update(p,t,dt,yaw,enabled,notify){
    cooldown=max(0,cooldown-dt);
    if(!enabled||p.car<0||p.inside||p.ride||p.hover||p.duelling||pack&&distance(p,pack)>9){
      if(pack)notify('left');
      retire();
    }else{
      const was=!!pack;
      touch(p,t);
      if(!was&&pack)notify('start');
      if(pack){
        const result=pursue(p,dt,yaw);
        if(result){notify(result,pack.elapsed);retire()}
      }
    }
    returning(p,t,dt);
    p.herd=pack?.members.map(c=>[c.id,c.x,c.z,wrap(c.a),c.speed,c.fall,c.rest,c.step%6.283]);
  }
  function visitors(p,dt,peers){
    for(const [id,q] of remote)if((q.ttl-=dt)<=0){
      remote.delete(id);
      if(!pack||pack.field!==Math.floor(id/7)){
        q.fall=0;q.returning=true;home.set(id,q);
      }
    }
    for(const u of peers){
      const rows=u.district?.herd;
      if(!rows||u.stale||u.away||u.inside)continue;
      for(const [id,x,z,a,speed,fall,rest,step] of rows){
        const j=Math.floor(id/7),i=id%7;
        if(!fields[j]||i>=fields[j][3]||pack?.field===j)continue;
        let q=remote.get(id);
        if(!q||hypot(q.x-x,q.z-z)>12){
          q={...sample(j,i,0),x,z,a,step,remote:true,dung:0,graze:0,call:6};
          home.delete(id);remote.set(id,q);
        }
        const k=1-Math.exp(-dt*12);
        q.x+=(x-q.x)*k;q.z+=(z-q.z)*k;q.a+=wrap(a-q.a)*k;
        q.walk=min(1,speed);q.step+=wrap(step-q.step)*k;
        q.fall=fall;q.rest=rest;q.speed=speed;q.ttl=.48;
      }
    }
  }
  return {update,visitors,get active(){return pack},
    pose:(j,i)=>pack?.field===j?pack.members[i]:remote.get(j*7+i)||home.get(j*7+i),
    includes:j=>pack?.field===j||remote.size>0||home.size>0};
};
