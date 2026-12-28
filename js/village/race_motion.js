// Server packets are checkpoints, not animation frames. Run the same driver
// decisions on a private copy, then interpolate on the road at display rate.
window.KubachiRaceMotion=function(){
  const {sin,cos,abs,min,max,atan2,exp}=Math;
  const vehicles=new Map(),observations=new Map();
  let source,sim,blocks,stamp,renderAt;
  function clear(){source=sim=blocks=stamp=renderAt=null;vehicles.clear();observations.clear()}
  function copy(d,path){
    const samples={};
    for(const id of d.members){
      const [x,z,v,age=0]=d.drivers?.[id]||path.at(d.meters[id],d.ai[id]?.[1]||0);
      samples[id]=[x,z,d.start+d.tick*100-age,d.drivers?.[id]?v:0];
    }
    return {...d,samples,ambushes:{...d.ambushes},battle:Object.fromEntries(Object.entries(d.battle||{}).map(([pid,box])=>[pid,{...box}])),meters:{...d.meters},ai:Object.fromEntries(d.bots.map(id=>[id,d.ai[id].slice()])),
      fuel:{...d.fuel},points:{...d.points},finish:{...d.finish},order:d.order.slice()};
  }
  // Peers arrive on the fast channel between full race packets. Remember
  // their actual lanes at each 100 ms decision, not just their last lane.
  // Replaying from the next snapshot then gives a following bot a consistent
  // view of a human braking or steering across it. This is display-only.
  function predict(d,path,time,me,player,peers){
    const target=Math.floor((time-d.start)/100);
    if(target>sim.tick&&!observations.has(target)){
      const rows=[];
      for(const id of d.members){
        if(d.ai[id]||d.finish[id]||d.out[id]||d.off[id])continue;
        const u=id===me?player:peers.find(c=>c.pid===id);
        if(!u||u.stale||u.ride||u.car!==d.grid[id][3]||u.sampleAge>.65)continue;
        const q=path.project(u.x,u.z,d.meters[id]);
        if(q.gap>path.edge||abs(q.m-d.meters[id])>(target-d.tick)*2.6+7)continue;
        const v=(u.speed??u.travelSpeed??0)*cos(u.a-path.at(q.m)[2]);
        rows.push([id,q.m,u.x,u.z,max(0,min(25,v)),d.recovery[id]]);
      }
      observations.set(target,rows);
      for(const k of observations.keys())if(k<target-52)observations.delete(k);
    }
    for(let i=sim.tick+1;i<=target;i++){
      const at=d.start+i*100;
      for(const [id,m,x,z,v,reset] of observations.get(i)||[]){
        if(sim.recovery[id]!==reset||sim.samples[id][2]>at)continue;
        sim.meters[id]=m;sim.samples[id]=[x,z,at,v];
      }
      window.RaceSim.driveBots(sim,path,at,null,blocks);
    }
  }
  function frame(d,path,now,dt,me,player,peers){
    if(!d.bots?.length)return [];
    const key=d.id+':'+(d.stage||0);
    if(stamp!==key){clear();stamp=key}
    if(source!==d){
      source=d;sim=copy(d,path);
      blocks=d.mode==='Breakout'?RaceSpec.blocks(path.length):[];
    }
    // Don't advance through a prolonged outage. Never commit speculative
    // race events, and never sweep a teleport through the local vehicle.
    const end=min(d.until,d.start+100*d.tick+5000);
    const time=d.phase==='live'?min(now,end):0;
    // Physics caps its local input step at 77 ms. Keep a separate race
    // clock for opponents so a missed render does not cost them road metres.
    const gap=renderAt==null?0:(time-renderAt)*.001;
    renderAt=time;
    const resume=d.mode==='Outlaw'&&gap>Math.max(.095,dt+.035)&&gap<1.2;
    if(resume)dt=gap;
    if(time>d.start&&window.RaceSim){
      if(d.mode==='Outlaw'&&me&&player&&peers&&d.members.length-d.bots.length>1)predict(d,path,time,me,player,peers);
      else window.RaceSim.driveBots(sim,path,time,null,blocks);
    }
    const fraction=time>d.start?min(.1,max(0,(time-d.start)*.001-sim.tick*.1)):0;
    const field=[];
    for(const pid of d.bots){
      if(d.out?.[pid])continue;
      const [velocity,lane,aim=lane]=sim.ai[pid],stop=d.finish[pid];
      const v=time===end?0:velocity;
      // A 100 ms decision interval can otherwise put a boosted nose up to
      // 2.45 m ahead of its collision sample. Keep a quarter tick in reserve
      // on both sides of the boundary, without freezing the first frames.
      const lead=sim.tick?fraction-.025:fraction;
      const target=stop?path.length+6+6*d.order.indexOf(pid):sim.meters[pid]+lead*v;
      const last=vehicles.get(pid);
      const smooth=last&&last.reset===d.recovery[pid]&&abs(last.s-target)<24;
      let s=target;
      if(smooth&&resume){
        // Rejoin the current sample within one physically possible sweep.
        // Don't extrapolate today's velocity back across a missed brake.
        s=last.s+max(0,min(target-last.s,24.45*dt));
      }else if(smooth){
        const error=target-last.s-v*dt;
        // Ease in a small correction instead of replaying old road metres.
        const speed=max(v*.24,min(v+9,error*4.8+v));
        s=last.s+dt*speed;
        // A braking bot may be slightly behind our predicted checkpoint.
        // Hold it still until the new simulation catches up, unless the
        // server actually teleported it back with a fresh recovery stamp.
        if(!v)s=last.s+max(0,target-last.s)*(1-exp(-dt*6));
      }
      const goal=stop?Math.sign(lane)*3.8:lane+max(-2.15*fraction,min(2.15*fraction,aim-lane));
      // A new checkpoint can choose the opposite passing lane. Limit the
      // lateral correction in metres/sec, even after a missed full reply.
      const shift=dt*(2.65+min(2.4,v*.16));
      const side=smooth?last.side+max(-shift,min(shift,(goal-last.side)*(1-exp(-dt*11)))):goal;
      const [cx,cz]=path.at(s);
      const [X,Z]=path.at(s-1.7),[xx,zz]=path.at(s+1.7);
      const heading=atan2(zz-Z,xx-X);
      const roadX=cx-sin(heading)*side,roadZ=cz+cos(heading)*side;
      let x=roadX,z=roadZ;
      // The contact solver may have pushed the displayed car off its
      // predicted line. Recover along with the moving line, not in one frame.
      if(smooth){
        const dx=last.x-last.roadX,dz=last.z-last.roadZ;
        const offset=Math.hypot(dx,dz);
        if(offset>.001){
          const k=max(0,1-dt*min(4.6,(1.45+.09*v)/offset));
          x+=dx*k;z+=dz*k;
        }
      }
      const lateral=smooth&&dt>0?max(-2.65,min(2.65,(side-last.side)/dt)):0;
      const direction=heading+atan2(lateral,max(v,2))*.45;
      const a=smooth?last.a+atan2(sin(direction-last.a),cos(direction-last.a))*(1-exp(-dt*17)):direction;
      const [paint,livery,kit=0]=d.trim[pid],i=d.bots.indexOf(pid);
      const car={x,z,roadX,roadZ,a,car:d.grid?.[pid]?.[3]??d.cars?.[pid]??d.model,paint,livery,kit,hero:[1,0,1][i],look:[2,0,3][i],profile:0,
        pid,peer:true,inside:0,speed:v,travelSpeed:v,run:v>0,s,side,
        // Include the component of a lane change not represented by yaw.
        sway:lateral-v*sin(a-heading),name:d.names[pid],reset:d.recovery[pid],
        sweepFrom:smooth?{x:last.x,z:last.z,a:last.a}:undefined};
      vehicles.set(pid,car);field.push(car);
    }
    return field;
  }
  return {clear,frame};
};
