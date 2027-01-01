// Local axes and dimensions are shared with wedding_floor, feast and pavilion.
window.KubachiWeddingIncident=(()=>{
  const {abs,min,max,hypot,sin,cos,atan2,exp,PI}=Math,C=cos(26*PI/180),S=sin(26*PI/180);
  const local=(x,z)=>[C*(x+6)+S*(z+1),S*(x+6)-C*(z+1)];
  const coords=(u,v)=>({x:-6+C*u+S*v,z:-1+S*u-C*v});
  function wall(x,z,a,l,w,h,top){
    const [u,v]=local(x,z),c=cos(a-26*PI/180),s=sin(a-26*PI/180);
    const du=abs(c)*l+abs(s)*w,dv=abs(s)*l+abs(c)*w;
    if(abs(u)>9.1+du||abs(v)>8.36+dv||h>6.36)return false;
    if(top>3.76)return true;
    // Separating axes for the vehicle and the objects under the canopy.
    function overlap(X,Z,L,W){
      const dx=u-X,dz=v-Z;
      return abs(dx)<du+L&&abs(dz)<dv+W&&abs(dx*c-dz*s)<l+L*abs(c)+W*abs(s)&&abs(dx*s+dz*c)<w+L*abs(s)+W*abs(c);
    }
    if(overlap(0,6.4,3.02,1.83))return true;
    for(const side of [-1,1]){
      for(const column of [-7.95,-3.85,3.85,7.95])
        if(overlap(side*8.75,column,.16,.16))return true;
      // The only solid furniture on this side is the table and its bench.
      // The standing rows in front of and behind the table are people.
      if(overlap(side*5.046,0,.61,3.39)||overlap(side*6.01,0,.31,3.12))return true;
    }
    return false;
  }

  function create(world,p,onFall,say=()=>{}){
    const state=new Map(),seen=new Map(),impacts=[];
    let timer=0,sequence=0,elapsed=0,hitAt=-30,warning=-30,threat=null,entry=-1;
    // A single frame can contain several people. Repeat a small window of
    // events over subsequent network snapshots so slow peers see the group.
    const report=()=>!p.detained&&impacts.length?impacts.map(item=>item.event):null;
    const pedestrians=KubachiPedestrians(world,null,(u,car,power)=>{
      hitAt=elapsed;
      if(u.spectator){
        // Turn into the supporting shoulder. Different guests brace and
        // roll differently even when the same flat bumper reaches a row.
        const twist=u.turn;
        u.hit.to+=twist;
        u.hit.vx+=twist*cos(u.hit.to);
        u.hit.vz+=twist*sin(u.hit.to);
      }
      if(car!==p)return;
      const a=atan2(u.hit.vz,u.hit.vx);
      impacts.push({time:elapsed,event:{id:u.pid,n:++sequence,x:u.x,z:u.z,a,power:min(25,power)}});
      if(impacts.length>8)impacts.shift();
      onFall?.(u,car,power);
    });
    function receive(peer,e){
      if(Array.isArray(e)){
        for(const event of e.slice(-8))if(!Array.isArray(event))receive(peer,event);
        return;
      }
      if(!peer?.pid||!e||!Number.isInteger(e.n)||!/^(guest[0-5]|paltar[01]|crowd\d{1,3})$/.test(e.id)||
        ![e.x,e.z,e.a,e.power].every(Number.isFinite)||hypot(e.x+6,e.z+1)>13||e.power<3.45||e.power>25)return;
      const key=peer.pid+':'+e.n;
      if(seen.has(key))return;
      const q=state.get(e.id);
      if(!q||q.spectator?.seated||hypot(e.x-q.x,e.z-q.z)>4)return;
      seen.set(key,elapsed);
      if(q.hit?.fall)return;
      const force=min(16,e.power);
      q.hit={age:0,fall:true,forward:false,side:1,vx:cos(e.a)*force*.72,vz:sin(e.a)*force*.72,
        up:min(3,force*.26),from:q.a,to:e.a+PI+(q.turn||0)};
      hitAt=elapsed;timer=4;
    }
    function make(q){
      const u={...q,car:-1,inside:0,a:q.spectator?PI+q.spectator.a:q.a||0,footY:.454,supportY:.454,speed:0,homeX:q.x,homeZ:q.z,weddingGuest:true};
      if(q.spectator){
        const n=Number(q.pid.slice(5)),g=q.spectator,d=g.dye;
        // Match each guest's long dress or shirt to the nearest animated
        // wardrobe slot, retaining the original facing and a distinct gait.
        const palette=g.female?[0,1,3]:[2,4,5];
        const shade=d?(d.r>d.b*1.32?1:d.b>d.g*1.50?2:0):n%3;
        u.look=palette[g.female?shade:n%3];u.profile=(n*5+g.look)%6;
        u.recovery=.82+.36*(.5+.5*cos(n*4.31));
        u.turn=.53*sin(2.47*n+.7);
      }
      state.set(u.pid,u);
      return u;
    }
    function reset(){
      for(const c of world.crowdContacts){
        const q=state.get(c.pid);
        if(c.spectator&&q){
          const g=c.spectator;
          g.x=-6-q.homeX;g.z=-1-q.homeZ;
          if(g.worldMatrix)g.worldMatrix.setPosition(g.x,g.y,g.z);
          g.flinch=g.rush=g.shock=0;g.evacuated=false;
          c.x=q.homeX;c.z=q.homeZ;
        }
      }
      state.clear();timer=0;threat=null;entry=-1;
    }
    function move(q,target,speed,dt){
      const dx=target.x-q.x,dz=target.z-q.z,len=hypot(dx,dz);
      if(len<.035){q.speed=0;return}
      const r=min(1,speed*dt/len),a=atan2(dz,dx);
      q.a+=atan2(sin(a-q.a),cos(a-q.a))*min(1,dt*11);
      q.x+=dx*r;q.z+=dz*r;q.speed=r*len/dt;
    }
    function resolve(q,cars,dt){
      const incoming=p.speed;
      pedestrians.resident(q,cars,dt,true);
      // The street solver brakes hard when a guest is pinned between an
      // object and the bumper. In a dense row, let the guest slide along
      // the furniture instead of locking both pedals against a sleeve.
      const blocked=q.hit&&incoming&&p.speed===0&&cars.includes(p);
      for(const car of cars){
        const k=pedestrians.contact(car,q,0);
        if(!k||k.depth<.002)continue;
        const x=q.x+k.nx*(k.depth+.008),z=q.z+k.nz*(k.depth+.008);
        if(world.pass(q,x,z)){q.x=x;q.z=z;q.speed=0;continue}
        for(const offset of [.09,-.09,.18,-.18,.3,-.3,.45,-.45]){
          const X=x-offset*k.nz,Z=z+offset*k.nx;
          if(!world.pass(q,X,Z))continue;
          q.x=X;q.z=Z;q.speed=0;break;
        }
      }
      if(blocked)p.speed=incoming*exp(-dt*1.55);
    }
    function step(dt,peers=[]){
      if(!dt)return;
      elapsed+=dt;
      while(impacts.length&&elapsed-impacts[0].time>2.8)impacts.shift();
      for(const [k,t] of seen)if(elapsed-t>30)seen.delete(k);
      if(p.detained||p.inside||hypot(p.x+6,p.z+1)>21){
        if(state.size)reset();return;
      }
      const cars=[p,...peers].filter(c=>(c.car>=0||c.horse&&!c.hit&&!c.stale&&!c.duelling)&&!c.ride&&!c.inside&&!c.detained&&hypot(c.x+6,c.z+1)<16&&(c.lift||0)<1.6);
      let near=null;
      for(const c of cars){
        const [u,v]=local(c.x,c.z);
        if(abs(u)>10.35||abs(v)>10.85)continue;
        if((abs(u)>9.24||abs(v)>9.24)&&!timer&&abs(c.speed||c.travelSpeed||0)<.15)continue;
        if(!near||hypot(u,v)<hypot(near.u,near.v))near={c,u,v};
      }
      if(near){
        threat=near;
        if(timer<=0&&elapsed-warning>10){
          warning=elapsed;
          say('Пальтар машет руками. «Эй, на танец выходят пешком!»');
        }
        timer=5.2;
      }else timer=max(0,timer-dt);
      if(!timer){if(state.size)reset();return}
      const frame=world.floorFrame;
      if(!frame)return;
      const danger=near&&near.v> -7;
      const advancing=near&&(near.v> -4.3||elapsed-hitAt<2.7);
      if(advancing&&entry<0)entry=elapsed;
      if(!near)entry=-1;
      if(entry>=0&&elapsed-entry>=2.05&&elapsed-entry-dt<2.05)
        say('«Папаху повезёшь? Только сдавай назад!»');
      const running=elapsed-hitAt<2.7;
      for(const [i,actor] of frame.cast.entries()){
        if(!/^guest\d+$/.test(actor.pid))continue;
        const q=state.get(actor.pid)||make(actor);
        const origin=q.origin||actor;
        const side=i%2?-1:1;
        const escape=coords(side*(3.53+.16*(i%3)),2.72-2.56*Math.floor(i/2));
        const fleeing=danger&&near.v> -5.25+i*.22||running;
        if(!q.hit)move(q,fleeing?escape:origin,fleeing?2.29:2.04,dt);
        q.action='';q.tap=null;q.acknowledge=0;
        resolve(q,cars,dt);
      }
      for(const c of world.crowdContacts){
        const g=c.spectator;
        if(c.mask){
          const i=Number(c.pid.slice(-1)),s=i?1:-1;
          if(!Number.isFinite(c.x))continue;
          const q=state.get(c.pid)||make(c);
          const flank=near&&abs(near.u)>1.25?max(-3.9,min(3.9,near.u+s*1.71)):s*1.95;
          if(!q.hit)move(q,near?coords(advancing?flank:s*1.25,advancing?2.25:1.43):coords(s*1.49,3.81),3.1,dt);
          resolve(q,cars,dt);
          continue;
        }
        if(!g)continue;
        const q=state.get(c.pid)||make(c);
        const front=cars.reduce((best,car)=>!best||hypot(q.x-car.x,q.z-car.z)<hypot(q.x-best.x,q.z-best.z)?car:best,null);
        const distance=front?hypot(q.x-front.x,q.z-front.z):Infinity;
        // A wave of reactions starts with the guests who see the bonnet.
        // Some turn first, others take a step back. Never displace an entire
        // row in advance of a bumper that is already touching them.
        if(distance<6.7||running){
          if(q.notice==null){
            const n=Number(c.pid.slice(5));
            q.delay=.19+.29*(.5+.5*sin(n*12.83));
            q.notice=elapsed+q.delay+(distance>=6.7?min(.98,distance*.054):0);
          }
          q.until=elapsed+.75;
        }
        const age=elapsed-(q.notice??Infinity);
        if(elapsed>q.until){q.notice=null;q.safe=null}
        const shocked=q.notice!=null&&age>=0;
        g.shock=(g.shock||0)+((shocked?1:0)-(g.shock||0))*(1-exp(-dt*8));
        if(shocked)g.flinch=.056+.165*max(0,1-age*1.32);
        if(g.seated)continue;
        if(!q.hit){
          let target={x:q.homeX,z:q.homeZ};
          if(shocked&&front){
            const a=front.a,dx=q.homeX-front.x,dz=q.homeZ-front.z;
            const across=dz*cos(a)-dx*sin(a);
            const side=Math.sign(across)||1;
            const span=world.atlas.garage[front.car][2]/2000;
            const away=max(.33,span+.73-abs(across));
            const s=side*(away+.33*sin(g.phase*15));
            const r=(.15+.48*cos(g.phase*19))*(front.speed<0?-1:1);
            const [u,v]=local(q.homeX-s*sin(a)+r*cos(a),q.homeZ+s*cos(a)+r*sin(a));
            q.safe=coords(max(-8.36,min(8.36,u)),max(-8.1,min(7.96,v)));
          }
          if(q.safe)target=q.safe;
          const ox=q.x,oz=q.z;
          move(q,target,shocked?2.09+.54*sin(g.phase*7):1.18,dt);
          if(!world.pass(q,q.x,q.z)){
            if(world.pass(q,ox,q.z))q.x=ox;
            else if(world.pass(q,q.x,oz))q.z=oz;
            else {q.x=ox;q.z=oz;q.speed=0}
          }
        }
        if(q.hit||distance<6){
          if(q.hit?.fall&&q.hit.age>1.5)q.hit.age+=(q.recovery-1)*dt;
          resolve(q,cars,dt);
        }
      }
      // Keep shoulders separated as rows converge at the edges of the
      // aisle. Accumulate contacts in a metre grid rather than all pairs.
      const buckets=new Map();
      for(const c of world.crowdContacts){
        const q=state.get(c.pid),g=c.spectator;
        if(!q||!g||g.seated)continue;
        if(q.hit||g.shock>.01){
          const id=Math.floor(q.x)*128+Math.floor(q.z);
          for(let ix=-1;ix<=1;ix++)for(let iz=-1;iz<=1;iz++){
            const row=buckets.get(id+128*ix+iz);
            if(row)for(const u of row){
              const dx=q.x-u.x,dz=q.z-u.z,r=hypot(dx,dz);
              const gap=(q.hit?.fall||u.hit?.fall) ? .8 : .49;
              if(r>gap||r<.001)continue;
              const n=min(gap-r,dt*1.47)/r,x=q.x+dx*n,z=q.z+dz*n;
              if(world.pass(q,x,z)&&!cars.some(car=>pedestrians.contact(car,{x,z,footY:.454},0))){q.x=x;q.z=z}
            }
          }
          if(!buckets.has(id))buckets.set(id,[]);
          buckets.get(id).push(q);
        }
        g.rush=q.hit?0:min(1,abs(q.speed)*.46);
        g.x=-6-q.x;g.z=-1-q.z;
        if(g.worldMatrix)g.worldMatrix.setPosition(g.x,g.y,g.z);
        c.x=q.x;c.z=q.z;
        g.evacuated=!!q.hit;
      }
    }
    function direct(f){
      // Custody takes over before the normal physics update can run.
      if(p.detained){if(state.size)reset();return}
      if(!timer||!f)return;
      f.change=null;f.active=false;f.joke=null;f.eyes=threat?[threat.c]:f.eyes;f.reaction=0;
      f.incident={state,arrival:entry<0?-1:elapsed-entry};
      f.cast=f.cast.map(a=>{
        const q=state.get(a.pid);
        if(!q)return a;
        q.origin=a;
        return q;
      });
      for(const [id,q] of state)if(id.startsWith('crowd')&&q.hit)f.cast.push(q);
    }
    return {step,direct,report,receive,active:()=>timer>0};
  }
  create.wall=wall;
  return create;
})();
