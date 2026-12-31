import {MayakTrack} from './mayak_track.mjs';

// One timetable in village coordinates. Use the same centreline as the
// surveyed road, including its hairpin at the bazaar, in both directions.
export const Shuttle=(()=>{
  const {sin,cos,hypot,atan2,abs,min,max,sqrt,PI}=Math;
  const points=MayakTrack.points.slice(96),route=MayakTrack.make(points);
  const end=route.length,market=route.project(-35.72,9.65,0,end).m;
  const stops=['Мечеть-маяк','Базарная площадь','Верхняя дорога','Базарная площадь'];
  const nodes=[],halts=[],R=2.85;
  function add(x,z,stop){
    const prev=nodes.at(-1),d=prev?hypot(x-prev.x,z-prev.z):0;
    if(prev&&d<.01)return;
    nodes.push({x,z,d,stop,v:stop==null?13:0});
  }
  for(const dir of [-1,1]){
    const n=Math.ceil(end/1.35);
    for(let i=0;i<n;i++){
      const s=end*i/n,m=dir===1?s:end-s;
      const taper=min(1,min(s,end-s)/16),side=1.05+(R-1.05)*(1-taper)**2;
      const [x,z]=route.at(m,dir*side);
      const stop=abs(m-market)<end/(2*n)?(dir<0?1:3):i===9?(dir<0?0:2):null;
      add(x,z,stop);
    }
    const [x,z,a]=route.at(dir===1?end:0);
    for(let k=0;k<14;k++){
      const b=a-PI*k/14;
      add(x-dir*R*sin(b),z+dir*R*cos(b));
    }
  }
  const N=nodes.length,at=i=>nodes[(i+2*N)%N];
  // Fair the line before measuring it, then impose curvature, braking
  // and acceleration limits across the loop seam as well as each halt.
  for(let pass=0;pass<4;pass++){
    const smooth=nodes.map((q,i)=>[(at(i-1).x+2*q.x+at(i+1).x)/4,(at(i-1).z+2*q.z+at(i+1).z)/4]);
    nodes.forEach((q,i)=>[q.x,q.z]=smooth[i]);
  }
  nodes.forEach((q,i)=>{
    const l=at(i-1),r=at(i+1);
    q.a=atan2(r.z-l.z,r.x-l.x);q.d=hypot(q.x-l.x,q.z-l.z);
  });
  const delta=a=>atan2(sin(a),cos(a));
  nodes.forEach((q,i)=>{
    const k=delta(at(i+1).a-at(i-1).a)/(q.d+at(i+1).d);
    q.turn=max(-1,min(1,k*3.4));q.v=min(q.v,sqrt(2.6/max(.001,abs(k))),hypot(q.x+30,q.z-5)<47?6.6:13);
  });
  for(let i=N*2-1;i>=0;i--)at(i).v=min(at(i).v,sqrt(at(i+1).v**2+5*at(i+1).d));
  for(let i=0;i<N*2;i++)at(i).v=min(at(i).v,sqrt(at(i-1).v**2+3.6*at(i).d));
  let period=0;
  nodes.forEach((q,i)=>{
    q.time=period;
    if(q.stop!=null){halts.push(q);period+=q.stop%2?18:13}
    q.depart=period;
    period+=q.dt=2*at(i+1).d/(q.v+at(i+1).v);
  });
  function sample(ms){
    const t=((ms*.001)%period+period)%period;
    let lo=0,hi=N;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(at(mid).time<=t)lo=mid;else hi=mid}
    const q=at(lo),r=at(lo+1),elapsed=max(0,t-q.depart);
    const v=q.v+(r.v-q.v)*elapsed/q.dt,f=elapsed*(v+q.v)*.5/r.d;
    const next=halts.find(s=>s.time>t)||halts[0],wait=max(0,q.depart-t);
    return {x:q.x+(r.x-q.x)*f,z:q.z+(r.z-q.z)*f,a:q.a+delta(r.a-q.a)*f,
      turn:q.turn+(r.turn-q.turn)*f,speed:v,wait,stop:wait?stops[q.stop]:'',next:stops[next.stop],
      eta:Math.ceil((next.time-t+period)%period)};
  }
  function delay(raw,pos,now){
    if(!Number.isFinite(raw)||raw<=0||raw>period*1000||pos.inside||pos.away)return 0;
    const at=sample(now-raw);
    return hypot(pos.x-at.x,pos.z-at.z)<181?Math.round(raw):0;
  }
  return {period,sample,halts,delay};
})();
