// One clock and one road for everyone. Only the four surveyed Cup routes are
// used at night. Distances are metres along the course, not world distances
// to a neighbouring switchback. Side +1 is the right half travelling forward.
export const NightRoad=(()=>{
  const {abs,min,max,sin,cos,atan2,hypot,PI}=Math;
  // [first metre, closed side, extent]. Positive extent is an oncoming
  // stream, negative a patrol run from the shoulder, zero a permanent post.
  // The lane opposite each encounter, the block and both shoulders of the
  // run have been checked on the streamed village collision geometry.
  const routes=[
    [[166,-1,152],[450,1],[645,-1,-61],[867,-1,111],[1178,1],[1429,-1,-55],
     [1621,1],[1850,-1,123],[2162,1,-65],[2450,-1],[2664,-1,89],[2950,1]],
    [[133,-1,114],[392,1],[632,-1,-54],[832,-1,119]],
    [[123,-1,120],[407,1],[603,1,-58],[889,-1,98],[1174,-1],[1416,1,-53],[1595,-1,86],[1916,-1]],
    [[198,1],[348,-1,114],[633,1,-55],[870,-1],[1108,-1,112],[1346,-1],[1537,-1,-55],[1740,-1,75],[2017,1]]
  ].map((rows,r)=>Object.freeze(rows.map(([m,side,n=0],i)=>Object.freeze({
    id:'night'+r+'-'+i,kind:n>0?'traffic':n<0?'ambush':'block',m,end:m+abs(n),side,open:-side
  }))));
  const plan=(d,track)=>d?.mode==='Outlaw'&&track?routes[d.route??0]||[]:[];
  const clamp=t=>max(0,min(1,t));
  const ease=t=>t*t*(3-2*t);
  // Smooth both yaw and centre across polyline joins. No lateral step
  // when the centre crosses a seam in the road at full speed.
  function point(track,m,side){
    const [x,z]=track.at(m),[a,b]=track.at(m-2.6),[c,e]=track.at(m+2.6);
    const yaw=atan2(e-b,c-a);
    return [(a+2*x+c)*.25-sin(yaw)*side,(b+2*z+e)*.25+cos(yaw)*side,yaw];
  }
  function moving(zone,track,elapsed,car,number){
    const patrol=zone.kind==='ambush',span=zone.end-zone.m;
    const duration=patrol?span/6.6:span/8.4;
    function position(t){
      const k=clamp(t/duration);
      // Constant cruise with a two-second pull-out / coast to a stop.
      const ramp=2/duration;
      const u=k<ramp?k*k/(2*ramp):k>1-ramp?1-ramp-(1-k)**2/(2*ramp):k-ramp*.5;
      const along=span*(patrol?u/(1-ramp):k);
      const m=patrol?zone.m+along:zone.end-along;
      const bend=patrol?ease(clamp(along/22)):ease(clamp(min(along,span-along)/21));
      const side=zone.side*(4.4-2.55*bend);
      return [...point(track,m,side),m,side];
    }
    const [x,z,heading,m,side]=position(elapsed);
    const [x0,z0]=position(elapsed-.07),[x1,z1]=position(elapsed+.07);
    const interval=min(duration,elapsed+.07)-max(0,elapsed-.07);
    const speed=patrol&&(elapsed<=0||elapsed>=duration)?0:hypot(x1-x0,z1-z0)/interval;
    const a=speed>.4?atan2(z1-z0,x1-x0):heading+(patrol?0:PI);
    return {id:patrol?zone.id:zone.id+'-'+number,kind:zone.kind,open:zone.open,m,side,x,z,a,speed,car,patrol};
  }
  // The first validated approach starts the same patrol run for the whole
  // room, even on a leisurely drive. Never depend on a spectator's camera.
  function trigger(d,track,m,now){
    if(!Number.isFinite(m)||!Number.isFinite(now)||now<d.start)return;
    for(const z of plan(d,track)){
      if(z.kind!=='ambush'||m<z.m-62||m>z.end||d.ambushes?.[z.id]!=null)continue;
      // Client predictors own a shallow copy. Do not modify the underlying
      // snapshot when a predicted AI driver reaches this point first.
      d.ambushes={...d.ambushes,[z.id]:now};
    }
  }
  function cars(d,track,now,nearM){
    const list=[],t=max(0,(now-d.start)*.001);
    if(!Number.isFinite(t))return list;
    for(const [i,zone] of plan(d,track).entries()){
      const {id,m,side,kind,open}=zone;
      if(nearM<m-160||nearM>zone.end+160)continue;
      if(kind==='block'){
        const [x,z,a]=track.at(m,side*2.2);
        list.push({id,kind,m,side:side*2.2,x,z,a:a-side*PI/2,speed:0,car:7,patrol:true,open});
      }else if(kind==='ambush'){
        // This patrol waits on the shoulder, accelerates to intercept and
        // stops in the same half of the carriageway. Late racers see it too.
        const elapsed=(now-(d.ambushes?.[id]??now))*.001;
        list.push(moving(zone,track,elapsed,7));
      }else{
        // Successive cars always have different identities. The car exits
        // to the shoulder, never wrapping from one end of the road to the other.
        const life=(zone.end-m)/8.4,period=life*.76,clock=t+i*3.7;
        const wave=Math.floor(clock/period);
        for(let n=wave-1;n<=wave;n++){
          const elapsed=clock-n*period;
          if(elapsed<0||elapsed>=life)continue;
          list.push(moving(zone,track,elapsed,[0,1,3][(n+i+3)%3],n));
        }
      }
    }
    return Number.isFinite(nearM)?list.filter(v=>abs(nearM-v.m)<=160):list;
  }
  function near(d,track,now,m){
    let next=null;
    for(const car of cars(d,track,now)){
      const ahead=car.m-m;
      if(ahead<0||next&&ahead>=next.ahead)continue;
      next={...car,side:-car.open,ahead};
    }
    return next;
  }
  // The server checks the instant the centre crosses the roadblock, even
  // when a single slow packet spans both sides. Signed offsets from the
  // road normal are interpolated, never unsigned distances to the polyline.
  function crossing(d,track,prevM,prevSample,nextM,nextSample){
    if(!prevSample||!nextSample||!(nextM>prevM))return null;
    for(const zone of plan(d,track)){
      if(zone.kind!=='block'||prevM>=zone.m||nextM<zone.m)continue;
      const [x,z,a]=track.at(zone.m),dx=cos(a),dz=sin(a);
      const [X,Z]=prevSample,u=nextSample[0]-X,v=nextSample[1]-Z;
      const along=u*dx+v*dz;
      const k=clamp(along>.01?((x-X)*dx+(z-Z)*dz)/along:(zone.m-prevM)/(nextM-prevM));
      const side=(Z+v*k-z)*dx-(X+u*k-x)*dz;
      // A 4.025 m UAZ stops 18.75 cm short of the centre line. Leave
      // 14 cm of network tolerance for the widest (2.075 m) vehicle.
      if(side*zone.open<.71)return zone;
    }
    return null;
  }
  return {plan,cars,near,crossing,trigger};
})();
