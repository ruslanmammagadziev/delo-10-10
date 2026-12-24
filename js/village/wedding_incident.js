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
      if(overlap(side*5.046,0,.66,3.44))return true;
      // Keep cars out of the fixed benches and back rows. The only approach
      // from the square is the open aisle between the two front ranks.
      if(overlap(side*5.51,-5.99,3.47,2.33)||overlap(side*6.53,4.34,2.31,4.02))return true;
    }
    return false;
  }

  function create(world,p,onFall,say=()=>{}){
    const state=new Map(),seen=new Map();
    let timer=0,sequence=0,last=null,elapsed=0,hitAt=-30,warning=-30,threat=null,entry=-1;
    const report=()=>last&&!p.detained&&elapsed-last.time<3?last.event:null;
    const pedestrians=KubachiPedestrians(world,null,(u,car,power)=>{
      if(car!==p)return;
      const a=atan2(u.hit.vz,u.hit.vx);
      last={time:elapsed,event:{id:u.pid,n:++sequence,x:u.x,z:u.z,a,power:min(25,power)}};
      hitAt=elapsed;onFall?.(u,car,power);
    });
    function receive(peer,e){
      if(!peer?.pid||!e||!Number.isInteger(e.n)||!/^(guest[0-5]|paltar[01]|crowd\d{1,3})$/.test(e.id)||
        ![e.x,e.z,e.a,e.power].every(Number.isFinite)||hypot(e.x+6,e.z+1)>13||e.power<3.45||e.power>25)return;
      const key=peer.pid+':'+e.n;
      if(seen.has(key))return;
      const q=state.get(e.id);
      if(!q||hypot(e.x-q.x,e.z-q.z)>4)return;
      seen.set(key,elapsed);
      if(q.hit?.fall)return;
      const force=min(16,e.power);
      q.hit={age:0,fall:true,forward:false,side:1,vx:cos(e.a)*force*.72,vz:sin(e.a)*force*.72,
        up:min(3,force*.26),from:q.a,to:e.a+PI};
      hitAt=elapsed;timer=4;
    }
    function make(q){
      const u={...q,car:-1,inside:0,a:q.a||0,footY:.454,supportY:.454,speed:0,homeX:q.x,homeZ:q.z};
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
          g.flinch=0;g.evacuated=false;
          c.x=q.homeX;c.z=q.homeZ;
        }
      }
      state.clear();timer=0;threat=null;entry=-1;last=null;
    }
    function move(q,target,speed,dt){
      const dx=target.x-q.x,dz=target.z-q.z,len=hypot(dx,dz);
      if(len<.035){q.speed=0;return}
      const r=min(1,speed*dt/len),a=atan2(dz,dx);
      q.a+=atan2(sin(a-q.a),cos(a-q.a))*min(1,dt*11);
      q.x+=dx*r;q.z+=dz*r;q.speed=r*len/dt;
    }
    function step(dt,peers=[]){
      if(!dt)return;
      elapsed+=dt;
      for(const [k,t] of seen)if(elapsed-t>30)seen.delete(k);
      if(p.detained||p.inside||hypot(p.x+6,p.z+1)>21){
        if(state.size)reset();return;
      }
      const cars=[p,...peers].filter(c=>c.car>=0&&!c.ride&&!c.inside&&!c.detained&&hypot(c.x+6,c.z+1)<15&&(c.lift||0)<1.6);
      let near=null;
      for(const c of cars){
        const [u,v]=local(c.x,c.z);
        if(abs(u)>4.3||v>4.5||v< -10.7)continue;
        if(!near||v>near.v)near={c,u,v};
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
      const advancing=near&&near.v> -4.3;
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
        pedestrians.resident(q,cars,dt,true);
      }
      for(const c of world.crowdContacts){
        const g=c.spectator;
        if(c.mask){
          const i=Number(c.pid.slice(-1)),s=i?1:-1;
          if(!Number.isFinite(c.x))continue;
          const q=state.get(c.pid)||make(c);
          if(!q.hit)move(q,near?coords(s*(advancing?1.95:1.25),advancing?2.25:1.43):coords(s*1.49,3.81),3.1,dt);
          pedestrians.resident(q,cars,dt,true);
          continue;
        }
        if(!g)continue;
        const q=state.get(c.pid)||make(c);
        const [u,v]=local(q.homeX,q.homeZ),side=Math.sign(u)||1;
        const dx=q.homeX-(threat?.c.x??-6),dz=q.homeZ-(threat?.c.z??-1);
        const dist=hypot(dx,dz);
        const startle=near&&dist<6.3||running;
        if(startle)g.flinch=.12+.13*sin(PI*min(1,(elapsed-warning)*1.32));
        if(g.seated||abs(u)>4.5||v>4.2)continue;
        if(!q.hit){
          const out=startle?max(0,min(.73,(4.71-abs(u))*.31)):0;
          move(q,coords(u+side*out,v+out*(v<0?-.37:.27)),startle?1.49:.85,dt);
        }
        if(q.hit||dist<5)pedestrians.resident(q,cars,dt,true);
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
      for(const [id,q] of state)if(id.startsWith('crowd')&&q.hit){
        q.look=q.spectator.female?1:2;q.profile=Number(id.slice(5))%5;
        f.cast.push(q);
      }
    }
    return {step,direct,report,receive,active:()=>timer>0};
  }
  create.wall=wall;
  return create;
})();
