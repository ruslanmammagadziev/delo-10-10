// Server packets are checkpoints, not animation frames. Run the same driver
// decisions on a private copy, then interpolate on the road at display rate.
window.KubachiRaceMotion=function(){
  const {sin,cos,abs,min,max,atan2,exp}=Math;
  const vehicles=new Map();
  let source,sim,blocks,stamp;
  function clear(){source=sim=blocks=stamp=null;vehicles.clear()}
  function copy(d,path){
    const samples={};
    for(const id of d.members){
      const [x,z,v]=d.drivers?.[id]||path.at(d.meters[id],d.ai[id]?.[1]||0);
      samples[id]=[x,z,0,d.drivers?.[id]?v:0];
    }
    return {...d,samples,meters:{...d.meters},ai:Object.fromEntries(d.bots.map(id=>[id,d.ai[id].slice()])),
      fuel:{...d.fuel},points:{...d.points},finish:{...d.finish},order:d.order.slice()};
  }
  function frame(d,path,now,dt){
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
    if(time>d.start&&window.RaceSim)window.RaceSim.driveBots(sim,path,time,null,blocks);
    const fraction=time>d.start?min(.1,max(0,(time-d.start)*.001-sim.tick*.1)):0;
    const field=[];
    for(const pid of d.bots){
      if(d.out?.[pid])continue;
      const [velocity,lane,aim=lane]=sim.ai[pid],stop=d.finish[pid];
      const v=time===end?0:velocity;
      const target=stop?path.length+6+6*d.order.indexOf(pid):sim.meters[pid]+fraction*v;
      const last=vehicles.get(pid);
      const smooth=last&&last.reset===d.recovery[pid]&&abs(last.s-target)<24;
      let s=target;
      if(smooth){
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
      const side=smooth?last.side+(goal-last.side)*(1-exp(-dt*11)):goal;
      const [cx,cz]=path.at(s);
      const [X,Z]=path.at(s-1.7),[xx,zz]=path.at(s+1.7);
      const heading=atan2(zz-Z,xx-X);
      const x=cx-sin(heading)*side,z=cz+cos(heading)*side;
      const direction=heading+(smooth?atan2(side-last.side,max(.01,max(v,2)*dt))*.45:0);
      const a=smooth?last.a+atan2(sin(direction-last.a),cos(direction-last.a))*(1-exp(-dt*17)):direction;
      const [paint,livery,kit=0]=d.trim[pid],i=d.bots.indexOf(pid);
      const car={x,z,a,car:d.model,paint,livery,kit,hero:[1,0,1][i],look:[2,0,3][i],profile:0,
        pid,peer:true,inside:0,speed:v,travelSpeed:v,run:v>0,s,side,name:d.names[pid],reset:d.recovery[pid],
        sweepFrom:smooth?{x:last.x,z:last.z,a:last.a}:undefined};
      vehicles.set(pid,car);field.push(car);
    }
    return field;
  }
  return {clear,frame};
};
