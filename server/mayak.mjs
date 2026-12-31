import {RaceGarage as R} from './race_garage.mjs';
import {NightRoad} from './night_road.mjs';
import {MayakTrack as road} from './mayak_track.mjs';
const {min,max,abs,hypot}=Math;
const gridSlot=(index,car,track,lane)=>[...track.at(-6.2*Math.floor(index/2),lane),car];
const valid=(n,top)=>Number.isInteger(n)&&n>=0&&n<=top;

export const validTrim=req=>valid(req.kit??0,2**48-1)&&valid(req.paint,6)&&valid(req.stripe,3)&&road.models.includes(req.car);

export function newSprint(prev,me){
  return {bots:[],level:prev?.level??1,builds:{},cars:{},model:prev?.cars?.[me]??prev?.model??2,trim:{[me]:prev?.trim?.[me]||[1,1]},signed:[]};
}
export function sprintLobby(d,me,cmd,req){
  if(cmd==='join'){
    (d.builds??={})[me]??=R.plan(d);
    d.trim[me]??=[1+d.members.indexOf(me),0];
    return d;
  }
  if(!d.members.includes(me)||!['tune','sign'].includes(cmd))return;
  if(!validTrim(req))return;
  const builds=req.builds===undefined?(d.builds?.[me]||R.plan(d)):req.builds;
  if(!R.valid(d,builds)||d.paid?.[me]&&JSON.stringify(builds)!==JSON.stringify(d.builds?.[me]||R.plan(d)))return;
  if(d.paid?.[me]&&req.car!==(d.cars?.[me]??d.model))return;
  d.cars??={};
  if(me===d.host){
    // A driver without a selection inherits the host's car until ready.
    for(const id of Object.keys(d.paid||{}))d.cars[id]??=d.model;
    d.model=req.car;
  }
  d.cars[me]=req.car;
  assignRivals(d);
  (d.builds??={})[me]=builds;
  d.trim[me]=req.kit?[req.paint,req.stripe,req.kit]:[req.paint,req.stripe];
  d.signed=d.signed.filter(pid=>pid!==me);
  if(cmd==='sign')d.signed.push(me);
  return d;
}
export function assignRivals(d){
  if(!d.bots?.length)return;
  d.cars??={};
  const used=new Set(d.members.filter(id=>!d.bots.includes(id)).map(id=>d.cars[id]??d.model));
  for(const [i,id] of d.bots.entries()){
    if(d.mode==='Trophy'){d.cars[id]=i%2?d.model:d.model===3?7:3;continue}
    let n=(d.model+[8,3,9][i]+(d.round||1)-1)%road.models.length;
    while(used.has(n))n=(n+1)%road.models.length;
    used.add(n);d.cars[id]=n;
  }
}
export function sprintGrid(d,track=road,seats=d.members){
  if(d.mode==='Outlaw')d.ambushes={};
  d.tick=0;d.ai={};d.fuel={};d.battle={};d.builds??={};
  d.meters={};d.samples={};d.off={};d.finish={};d.order=[];d.rescues={};d.restarts={};
  // Leave an outside launch lane for rivals behind two humans. A slow
  // first driver packet must not send both bots hunting for the same gap.
  const wide=d.mode==='Outlaw'&&d.route<=1&&seats.slice(0,2).every(id=>!d.bots?.includes(id));
  return Object.fromEntries(seats.map((pid,i)=>{
    d.builds[pid]??=R.plan(d);
    const bot=d.bots?.includes(pid);
    const lane=(i%2?1:-1)*(wide&&i>=2&&bot?3.72:1.44);
    if(bot)d.ai[pid]=[0,lane];
    const slot=gridSlot(i,d.cars?.[pid]??d.model,track,lane);
    d.meters[pid]=i<2?0:-6.2;
    d.samples[pid]=[slot[0],slot[1],0];
    return [pid,slot];
  }));
}
export function sprintView(d){
  const {samples,...view}=d;
  if(!d.meters)return view;
  // Compact, race-only input for deterministic client prediction. Do not
  // expose timestamps, the private sample arrays or unvalidated poses.
  if(d.bots?.length&&d.phase==='live'){
    view.drivers={};
    for(const pid of d.members)if(!d.ai[pid]){
      const [x,z,t,v=0]=samples[pid];
      // Relative age at the simulated tick. No device time or raw history.
      const age=t?Math.max(-100,Math.min(1200,d.start+d.tick*100-t)):1200;
      view.drivers[pid]=[x,z,v,age];
    }
  }
  const places={};
  for(const pid of d.members){
    places[pid]=d.finish[pid]?d.order.indexOf(pid)+1:1+d.members.filter(other=>
      d.finish[other]||d.meters[other]>d.meters[pid]+.5).length;
  }
  return {...view,places};
}
// Rejoining at the centre line blindly can put two cars inside each other
// after a pile-up. Reserve space from the same server snapshot for everyone.
function restartSlot(d,me,track){
  const back=d.meters[me]-2.4,slot=d.grid[me];
  let best,score=-Infinity;
  const clear=([x,z,a],m)=>{
    const nx=Math.cos(a),nz=Math.sin(a);
    let room=Infinity;
    for(const id of d.members){
      if(id===me||d.finish[id]||d.out?.[id]||!d.samples[id])continue;
      const [X,Z,,v]=d.samples[id];
      const along=(X-x)*nx+(Z-z)*nz,across=(Z-z)*nx-(X-x)*nz;
      const reach=(d.ai[id]?.[0]??v??0)*track.freeze*.001;
      // Also check the lane a following racer will cover during the pause.
      const distance=along<0?max(0,-along-reach):along;
      room=min(room,max(distance/5.7,abs(across)/2.65));
    }
    if(room>score){score=room;best=[x,z,a,m]}
    return room>=1;
  };
  if(back<5&&clear(slot,track.project(slot[0],slot[1]).m))return best;
  for(let s=back<5?0:back;s>=-11&&s>=back-20;s-=5.8){
    for(const side of [0,2.8,-2.8]){
      if(abs(side)>track.edge-1.3)continue;
      const pos=track.at(s,side);
      if(side&&abs(track.project(pos[0],pos[1],s).m-s)>.5)continue;
      if(clear(pos,s))return best;
    }
  }
  return best;
}
// The client already resolves the driver's side of a shunt. Keep the bot's
// reaction in the room too, so its next lane and speed survive a new snapshot.
// Infer closing from two accepted samples. No "I hit this player" message.
function bumpBot(d,me,track,now,m,X,Z,x,z,dt){
  if(!d.bots?.length||!d.battle||dt<16||dt>520||now-d.start<1000||
     now-(d.recovery[me]||0)<track.freeze+1300||d.off[me])return;
  const [width,length]=R.size[d.grid[me][3]];
  for(const id of d.bots){
    if(d.finish[id]||d.out?.[id]||abs(m-d.meters[id])>6.2||now-(d.recovery[id]||0)<track.freeze+1300)continue;
    const state=d.battle[id]??={};
    if(state.grace>d.tick||state.hit>d.tick)continue;
    const [w,l]=R.size[d.grid[id][3]],[v,side]=d.ai[id];
    const [cx,cz,a]=track.at(d.meters[id],side);
    const ax=Math.cos(a),az=Math.sin(a),left=(z-cz)*ax-(x-cx)*az;
    const over=(x-cx)*ax+(z-cz)*az,span=(w+width)/2000,reach=(l+length)/2000;
    if(abs(left)>span+.14||abs(over)>reach+.22)continue;
    const vx=(x-X)*1000/dt,vz=(z-Z)*1000/dt,along=vx*ax+vz*az;
    if(along<2||along>26)continue;
    const doors=abs(left)-span>abs(over)-reach;
    const close=doors?-(vz*ax-vx*az)*Math.sign(left):(v-along)*Math.sign(over);
    if(close<.7)continue;
    if(doors){
      const dir=-Math.sign(left),lane=max(-track.edge+1.2,min(track.edge-1.2,side+dir*min(1.4,.46+close*.21)));
      const clear=!d.members.some(other=>{
        if(other===me||other===id||d.out?.[other]||d.finish[other]||abs(d.meters[other]-d.meters[id])>6)return false;
        const [u,b]=d.samples[other],offset=(b-cz)*ax-(u-cx)*az;
        return offset*dir>0&&abs(offset)<abs(lane-side)+2.2;
      });
      state.lane=clear?lane:side;state.exit=d.tick+10;
      d.ai[id][2]=state.lane;
      d.ai[id][0]=max(0,v-min(2,close*.42));
    }else d.ai[id][0]=max(0,min(24.45,v-Math.sign(over)*min(4.5,close*.54)));
    delete state.mark;
    state.hit=d.tick+12;state.cool=d.tick+28;
  }
}
export function sprintStep(d,player,cmd,now,done,track=road){
  const me=player.pid;
  const result=()=>done(d.first?'finish':'timeout',d.first||null);
  if(now>=d.until||d.members.every(pid=>d.finish[pid]))return result();
  if(!d.members.includes(me)||d.finish[me]||player.car!==(d.grid[me]?.[3]??d.model)||player.ride||player.inside||player.flight)return;
  const prev=d.meters[me],lastReset=d.recovery[me]||0;
  if(now<(d.samples[me]?.[2]||0))return;
  const remaining=lastReset+track.freeze-now;
  if(remaining>0)return;
  const reset=()=>{
    const [x,z,a,m]=restartSlot(d,me,track);
    d.meters[me]=m;
    d.samples[me]=[x,z,now+track.freeze];
    d.restarts[me]=[x,z,a];d.recovery[me]=now;
    d.points[me]=track.gates.filter(g=>g<=d.meters[me]).length;
    delete d.off[me];d.rescues[me]=(d.rescues[me]||0)+1;
    return d;
  };
  if(cmd==='reset'&&now-lastReset>3000)return reset();
  const [X,Z,stamp]=d.samples[me],dt=max(0,now-(stamp||d.start));
  const {x,z}=player,{m,gap}=track.project(x,z,prev);
  const chord=hypot(x-X,z-Z),delta=m-prev;
  // An ordinary bump or a brief brush with the verge simply freezes progress.
  // Interpolate gaps in sparse packets too. Never accept a chord across a bend.
  let blocked=gap>track.edge||m< -12||abs(delta)>min(48,dt*.025+1.8)||chord>dt*.027+2.7;
  for(let k=3;!blocked&&k<chord;k+=3){
    const f=k/chord,q=track.project(X+(x-X)*f,Z+(z-Z)*f,prev+delta*f,25);
    if(q.gap>track.edge||abs(q.m-prev-delta*f)>8)blocked=true;
  }
  // Interpolate sparse samples across the same police barrier that the
  // local chassis sweeps. Never award checkpoints on the far side of it.
  if(!blocked&&d.mode==='Outlaw'&&delta>0&&NightRoad.crossing(d,track,prev,[X,Z],m,[x,z]))return reset();
  if(d.off[me]&&now-d.off[me]>1050)return reset();
  if(blocked){
    if(!d.off[me]){d.off[me]=now;return d}
    return;
  }
  if(!d.off[me]&&x===X&&z===Z&&stamp&&dt<450)return;
  if(stamp)bumpBot(d,me,track,now,m,X,Z,x,z,dt);
  delete d.off[me];
  d.samples[me]=[x,z,now];
  if(d.bots?.length)d.samples[me].push(max(0,min(25,player.velocity?.[0]??(delta*1000/max(1,dt)))));
  d.meters[me]=m;
  if(d.mode==='Outlaw')NightRoad.trigger(d,track,m,now);
  d.points[me]=track.gates.filter(g=>g<=m).length;
  if(m>=track.length&&delta>0){
    // Estimate the instant the nose crossed the line between two server
    // samples. Limit compensation and break millisecond ties by receipt.
    const overshoot=min(300,dt*(m-track.length)/delta);
    d.finish[me]=max(1,Math.round(now-d.start-overshoot));
    if(!d.first)d.until=min(now+30000,d.until);
    d.order.push(me);
    d.order.sort((a,b)=>d.finish[a]-d.finish[b]);
    d.first=d.order[0];
    if(d.members.every(id=>d.finish[id]))return result();
  }
  return d;
}
