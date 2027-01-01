import {Shuttle} from './shuttle.mjs';
// Private trip only. A compact, numeric street sample cannot set another
// player's wallet, garage, steering, wanted level or passenger entitlement.
export function readDistrict(packet, state, now){
  const area=packet.district;
  if(!area||packet.inside||state.ride||!Array.isArray(area.rows))return;
  const ids=new Set(),rows=[];
  for(const row of area.rows.slice(0,16)){
    if(!Array.isArray(row)||(row.length!==11&&row.length!==13&&row.length!==18)||!row.every(Number.isFinite))continue;
    const [id,x,z,a,car,v,paint,look,hero,turn,sway,police,active,door,signal,exit,throwing,fall]=row;
    const code=(n,top)=>Number.isInteger(n)&&n>=0&&n<=top;
    if(!code(id,1000000000)||ids.has(id)||Math.hypot(x-state.x,z-state.z)>144||
       Math.abs(a)>3.15||Math.abs(v)>50||!code(paint,6)||!code(look,5)||!code(hero,5)||
       Math.abs(turn)>1||Math.abs(sway)>24)continue;
    if(row.length!==18){
      if(!code(car,11)||row.length===13&&(Math.abs(row[11])>1||!code(row[12],1)))continue;
    }else if(!((police===1&&car===7)||(police===2&&car===-1))||
      !code(active,1)||Math.abs(door)>1||[signal,exit,throwing].some(q=>q<0||q>1)||fall<0||fall>4)continue;
    rows.push(row.map(n=>Math.round(n*1000)/1000));
    ids.add(id);
  }
  const sample={at:now,rows};
  // Pose details only for an already accepted, falling officer in this frame.
  if(Array.isArray(area.falls)){
    const seen=new Set();
    const falls=area.falls.slice(0,6).filter(r=>{
      if(!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite))return false;
      const [id,side,forward,lift]=r;
      if(seen.has(id)||Math.abs(side)!==1||forward!==0&&forward!==1||lift<0||lift>1||
         !rows.some(u=>u[0]===id&&u[11]===2&&u[17]>0))return false;
      seen.add(id);return true;
    });
    if(falls.length)sample.falls=falls;
  }
  const delay=Shuttle.delay(area.busLag,state,now);
  if(delay)sample.busLag=delay;
  if(Array.isArray(area.herd)&&(packet.car>=0||packet.car===-1&&packet.onFootHerd===true)){
    const unique=new Set();
    const animals=area.herd.slice(0,6).filter(r=>{
      if(!Array.isArray(r)||(r.length!==8&&r.length!==10)||!r.every(Number.isFinite))return false;
      const [id,x,z,a,speed,fall,rest,step,ram=0,stamp=0]=r;
      if(Math.abs(ram)>1||stamp<0||stamp>.49)return false;
      if(!Number.isInteger(id)||id<0||id>84||unique.has(id)||Math.hypot(x-state.x,z-state.z)>144||
         Math.abs(a)>3.15||speed<0||speed>14||Math.abs(fall)>1||rest<0||rest>1||Math.abs(step)>6.29)return false;
      unique.add(id);return true;
    }).map(r=>r.map(n=>Math.round(n*100)/100));
    if(animals.length)sample.herd=animals;
  }
  const cut=area.stop;
  if(Array.isArray(cut)&&cut.length===3&&cut.every(Number.isInteger)&&cut[0]>=0&&cut[0]<=13100&&
     Math.abs(cut[1])===1&&cut[2]>=0&&cut[2]<=3800)sample.stop=cut;
  return sample;
}
