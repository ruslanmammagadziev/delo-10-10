import {assignRivals} from './mayak.mjs';
import {RaceSim} from './race_sim.mjs';
export const {driveBots}=RaceSim;
import {RaceGarage as R} from './race_garage.mjs';

export const ai=(d,id)=>!!d.bots?.includes(id);
export function seed(d,prev){
  const own=prev?.builds?.[d.host];
  d.builds={[d.host]:R.valid(d,own)?own:R.plan(d)};
  for(const id of prev?.members||[]){
    if(id===d.host||ai(prev,id))continue;
    if(R.valid(d,prev.builds?.[id]))d.builds[id]=prev.builds[id];
    if(prev.cars?.[id]!=null)d.cars[id]=prev.cars[id];
    if(prev.trim?.[id])d.trim[id]=prev.trim[id];
  }
  if(prev?.bots?.length)roster(d,d.host,{count:prev.bots.length,level:prev.level});
  return d;
}
function remove(d){
  const id=d.bots.pop();
  if(d.cars)delete d.cars[id];
  d.members=d.members.filter(k=>k!==id);
  for(const table of [d.trim,d.names,d.builds])delete table[id];
  d.unranked=d.bots.length>0;
}
function nicknames(d){
  const used=new Set(d.members.filter(id=>!ai(d,id)).map(id=>d.names[id]?.toLowerCase()));
  for(const [i,id] of (d.bots||[]).entries()){
    const name=[['Расул','Арсен','Тимур','Карим','Азамат','Шамиль'],['Саида','Амина','Айша','Мадина'],['Тимур','Карим','Азамат','Шамиль','Арсен','Расул']][i]
      .find(n=>!used.has(n.toLowerCase()));
    d.names[id]=name+' · ИИ';used.add(name.toLowerCase());
  }
  assignRivals(d);
}
export function admit(d,id,name){
  if(d.members.length>=4)remove(d);
  d.members.splice(d.members.length-(d.bots?.length||0),0,id);
  d.names[id]=name;nicknames(d);
}
export function roster(d,me,{count,level}){
  if(d.host!==me||d.phase!=='invite'||d.stake||Object.keys(d.paid||{}).length||
    !Number.isInteger(count)||count<0||count>3||count+d.members.length-(d.bots?.length||0)>4||
    !Number.isInteger(level)||level<0||level>2)return;
  d.bots??=[];d.builds??={};
  if(count!==d.bots.length||level!==d.level)d.signed=[];
  d.level=level;
  while(d.bots.length>count)remove(d);
  while(d.bots.length<count){
    const i=d.bots.length,id='ai'+(i+1);
    d.members.push(id);d.bots.push(id);
    // A rally lip, a graphite aero kit and a pearl roof distinguish rivals.
    d.trim[id]=[[4,1,0x044100],[5,3,0x00b602],[2,2,0x081302]][i];
    d.builds[id]=R.plan(d).map((_,j)=>R.presets[1+(i+j)%3].slice());
  }
  nicknames(d);
  d.unranked=count>0;
  return d;
}
export function nitro(d,p,cmd,req,now,track){
  const id=p.pid;
  if(cmd!=='nitro'||req.stage!==(d.stage||0)||!d.members.includes(id)||d.phase!=='live'||now<d.start||now>=d.until||
    !d.fuel||d.finish[id]||d.out?.[id]||d.off[id]||p.car!==(d.grid[id]?.[3]??d.model)||p.flight||p.inside||p.ride||
    !(p.velocity?.[0]>2)||now-(d.recovery[id]||0)<track.freeze)return;
  return RaceSim.use(d,id,now,req.shot);
}
