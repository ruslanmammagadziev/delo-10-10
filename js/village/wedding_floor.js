// Distances in metres along the short side of the yard (u) and the
// entrance axis (v). No positions, clocks or appearance come from the DOM.
window.KubachiWeddingFloor=function(guests){
  const {sin,cos,atan2,hypot,PI,floor}=Math,angle=116*PI/180,U=cos(angle),V=sin(angle);
  const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
  const phase=(x,n)=>(x%n+n)%n;
  const coords=(u,v)=>({x:-62-V*u+U*v,z:34+U*u+V*v});
  const local=p=>[-V*(p.x+62)+U*(p.z-34),U*(p.x+62)+V*(p.z-34)];
  const face=(u,v)=>angle+atan2(u,v);
  const wrap=a=>atan2(sin(a),cos(a));
  const cast=guests.map(({name,look,profile},i)=>({
    name,look,profile,pid:'guest'+i,inside:0,car:-1,supportY:6.454
  }));
  const steps=new Map();
  let lastBeat,occupied=false,resume=-Infinity;
  function walkTo(who,id,u,v,facing,dance,dt,snap){
    const old=steps.get(id);
    let speed=0;
    if(old&&!snap){
      const du=u-old.u,dv=v-old.v,dist=hypot(du,dv);
      const limit=dt*(dist>.4?2.35:1.96);
      if(dist>limit+.001){
        u=old.u+du*limit/dist;v=old.v+dv*limit/dist;
        if(dist>.28)dance=false;
      }
      speed=dt?Math.min(dist,limit)/dt:0;
      if(!dance&&dist>.005&&speed>.22)facing=face(du,dv);
      facing=old.a+wrap(facing-old.a)*(1-Math.exp(-dt*9));
    }
    const step={...who,...coords(u,v),u,v,a:facing,speed:dance?0:speed,action:dance?'dance':''};
    steps.set(id,step);
    return step;
  }
  // When a new partner steps out early, two people may be travelling
  // in opposite directions on the same radius. Steer towards the tangent
  // of their predicted crossing, leaving the stationary guest in place.
  function passBy(poses,old,dt,id,idle){
    const moving=[...poses].map(([q,to])=>{
      const from=old.get(id(q))||to;
      return {to,from,x:to.u-from.u,y:to.v-from.v};
    });
    const others=moving.concat(idle.map(([u,v])=>({from:{u,v},x:0,y:0})));
    for(const a of moving){
      const speed=hypot(a.x,a.y);
      if(speed<.0001)continue;
      let turn=0;
      for(const b of others){
        if(a===b)continue;
        const u=b.from.u-a.from.u,v=b.from.v-a.from.v,d=hypot(u,v);
        if(d>1.85||d<.001)continue;
        const x=a.x-b.x,y=a.y-b.y;
        if(x*u+y*v<=0)continue;
        const tangent=Math.asin(Math.min(1,.78/d));
        const angle=atan2(x*v-y*u,x*u+y*v);
        if(Math.abs(angle)>=tangent)continue;
        const dodge=(angle<0?1:-1)*(tangent-Math.abs(angle))*1.13;
        if(Math.abs(dodge)>Math.abs(turn))turn=dodge;
      }
      if(!turn)continue;
      const dx=a.x*cos(turn)-a.y*sin(turn),dy=a.x*sin(turn)+a.y*cos(turn);
      const q=a.to;q.u=a.from.u+dx;q.v=a.from.v+dy;
      Object.assign(q,coords(q.u,q.v));
      if(q.action!=='dance')q.a=a.from.a+wrap(face(dx,dy)-a.from.a)*(1-Math.exp(-dt*9));
    }
  }
  function frame(beat,p,peers,dt){
    const snap=lastBeat==null||Math.abs(lastBeat-beat)>2||!dt;
    if(lastBeat>beat+2)resume=-Infinity;
    lastBeat=beat;
    const users=[p,...peers].filter(q=>!q.inside&&q.car<0&&hypot(q.x+62,q.z-34)<4.6);
    const id=q=>q.pid||p.me||'me';
    const dancers=users.filter(q=>q.action==='dance').sort((a,b)=>id(a)<id(b)?-1:id(a)>id(b)?1:0);
    const live=new Set(dancers.map(id)),pairs=[],used=new Set();
    for(const key of steps.keys())if(!key.startsWith('guest')&&!live.has(key))steps.delete(key);
    for(const a of dancers){
      if(used.has(a))continue;
      const mate=cast.find(q=>q.pid===a.duet&&!used.has(q))||
        dancers.find(q=>q!==a&&!used.has(q)&&(a.duet?q.duet===id(a)&&a.duet===id(q):!q.duet));
      pairs.push([a,mate]);used.add(a);if(mate)used.add(mate);
    }
    if(occupied&&!pairs.length)resume=Math.ceil(beat);
    occupied=!!pairs.length;
    const bar=phase(beat+1,24),round=floor((beat+1)/24),next=phase(round,3);
    // A stopped dance hands the circle back on the next beat. A late
    // handover goes straight to the short comedy break before the next pair.
    const since=beat-resume,entrance=Math.min(bar,since);
    const running=!occupied&&since>=0&&(since>=bar||bar-since<=11);
    const phaseIn=ease(entrance/4),phaseOut=ease((bar-16)/4);
    const dance=running&&entrance>=3.7&&bar<=16.3;
    const active=running&&bar<20;
    // Leave room for people who have stopped in the middle of the circle.
    const idle=users.filter(q=>!dancers.includes(q)).map(local);
    const viewer=idle.find(([u,v])=>hypot(u,v)<1.93);
    const lane=viewer?(viewer[1]>0?-1.46:1.46):0;
    const poses=new Map(),old=new Map(steps);
    const put=(q,...args)=>{
      const key=id(q);
      if(!steps.has(key)&&!snap){
        const [u,v]=local(q);
        old.set(key,{u,v,a:q.a});steps.set(key,old.get(key));
      }
      poses.set(q,walkTo(q,key,...args,dt,snap));
    };
    // Pairs follow different curves and trade the lead every four counts.
    // The feet and hands still play the original two 14-joint Lezginka takes.
    function duet(a,b,t,style,midU=0,midV=0,compact=false){
      const turn=(style%2?-1:1)*(.69*sin(t*PI/6)+.127*sin(t*PI/2));
      const radius=(compact?.91:1.12)+.127*sin(t*PI/2);
      const u=radius*cos(turn),v=radius*sin(turn);
      const side=cast.indexOf(b);
      const left=side>=0?(side%2?-1:1):(local(a)[0]<=0?-1:1);
      if(!b){put(a,midU+.52*sin(t*PI/6),midV+.23*cos(t*PI/3),face(.66*sin(t*PI/3),-1),true);return}
      for(const [q,s] of [[a,left],[b,-left]]){
        put(q,midU+s*u,midV+s*v,face(-s*u,-s*v),true);
        const pose=poses.get(q),woman=[0,1,3].includes(q.look);
        // Anchor each supporting foot around the middle of the beat.
        // In the last phrase one partner turns, then the other answers.
        const count=t%1,contact=(.5-count)*Math.sin(count*PI);
        const radial=.127*PI/2*cos(t*PI/2);
        const angular=(style%2?-1:1)*PI*(.69/6*cos(t*PI/6)+.127/2*cos(t*PI/2));
        pose.plant=[-radial*contact,radius*angular*contact];
        const release=ease((t-(woman?6:8.6))/(woman?2.45:2.15));
        pose.spin=(woman?1:-1)*PI*2*release;
        pose.accent=sin(PI*release);

      }
    }
    pairs.forEach(([a,b],i)=>{
      const n=pairs.length,side=i%2?1:-1;
      duet(a,b,phase(beat,12),i,n===1?0:side*1.66,n<3?0:i<2?-1.38:1.38,n>1);
    });
    const first=next*2;
    if(dance)duet(cast[first],cast[first+1],bar-4,next,0,lane);
    cast.forEach((q,i)=>{
      if(poses.has(q))return;
      const s=i%2?1:-1,j=floor(i/2),line=j===0?0:j===1?-1.54:1.54;
      const k=active&&j===next?phaseIn*(1-phaseOut):0;
      const u=s*((3.99-.25*Math.abs(line))*(1-k)+1.12*k);
      const v=line*(1-k)+lane*k+.43*sin(k*PI)*(j===2?1:-1);
      put(q,u,v,face(-u,-v),false);
    });
    if(!snap)passBy(poses,old,dt,id,idle);
    const joke=window.KubachiJoke?.(beat,p,peers);
    const gag=phase(round,4);
    const reaction=joke?.63+.37*ease((joke.age-12)/2):.27+.73*ease((bar-15)/2)*(1-ease((bar-22)/2));
    const eyes=occupied?pairs.flat().filter(Boolean).map(q=>poses.get(q)):
      bar>=16?[coords(0,bar<18?2:0)]:[poses.get(cast[first]),poses.get(cast[first+1])];
    return {poses,cast:cast.map(q=>poses.get(q)),joke,bar,entrance,eyes,gag,round,active,running,first,
      reaction,occupied,viewer,partner:pairs.find(pair=>pair.includes(p))?.find(q=>q!==p)};
  }
  return {frame,coords,face,cast};
};
