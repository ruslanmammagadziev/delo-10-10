import {ai,admit,roster,driveBots,nitro} from './race_ai.mjs';
import {pinnedTrack} from './my_tracks.mjs';
import {newSprint,sprintLobby,sprintGrid,sprintStep,sprintView} from './mayak.mjs';
import {MayakTrack} from './mayak_track.mjs';
import {CupRoutes} from './cup_routes.mjs';
import {RaceSpec as rules} from './race_spec.mjs';

const tracks=rules.tracks(CupRoutes,MayakTrack);
const {abs,min,max,round}=Math;
const multi=d=>d.mode==='Grand'||!!d.series;
const trophy=rules.trophy(MayakTrack);
const racePath=d=>d.mode==='Trophy'?trophy:d.mode==='Custom'?pinnedTrack(d):tracks[d.route];
export const championship=mode=>Object.hasOwn(rules.modes,mode);
export const openCup=(mode,last,me)=>({...newSprint(last,me),mode,
  ...(mode==='Trophy'?{model:last?.mode===mode&&(last.cars?.[me]??last.model)===7?7:3}:{}),
  stake:0,route:last?.mode===mode&&!['Grand','Custom'].includes(mode)?last.route:mode==='Khinkal'?1:0,
  stage:0,paid:{},scores:{},wins:{},elapsed:{},rounds:[],out:{},quality:{},tips:{}});
const onRoad=(d,id)=>!d.out[id]&&!d.finish[id];
const ranked=(d)=>d.members.slice().sort((a,b)=>d.scores[b]-d.scores[a]||
  d.wins[b]-d.wins[a]||d.elapsed[a]-d.elapsed[b]||
  (d.finish[a]??Infinity)-(d.finish[b]??Infinity)||d.order.indexOf(a)-d.order.indexOf(b));
export function cupView(d){
  const {lastSpeed,...view}=sprintView(d);
  if(view.places&&(d.mode==='Knock'||d.mode==='Breakout')){
    const places=d.members.slice().sort((a,b)=>(d.out[b]||Infinity)-(d.out[a]||Infinity)||view.places[a]-view.places[b]);
    for(const [i,pid] of places.entries())view.places[pid]=i+1;
  }
  if(view.places&&d.phase==='done'&&d.winner&&view.places[d.winner]!==1){
    const top=view.places[d.winner];
    for(const id of d.members)if(view.places[id]<top)view.places[id]++;
    view.places[d.winner]=1;
  }
  return view;
}
function stageGrid(d,now){
  const laneOrder=d.standings?.slice().reverse()||d.members;
  // Reverse the championship order so the leader has to earn the next pass.
  const grid=sprintGrid(d,racePath(d),laneOrder);
  delete d.first; delete d.start; delete d.until;
  return Object.assign(d,{grid,at:now,phase:'grid',ready:d.bots?.slice()||[],points:{},recovery:{},boost:{},lock:0,lastSpeed:{},caught:{},traps:{},out:{}});
}
function finish(d,reason,winner,now){
  if(winner&&reason==='concede')d.standings=[winner,...(d.standings||d.members).filter(id=>id!==winner)];
  return Object.assign(d,{phase:'done',reason,winner,end:now,bank:d.stake*Object.keys(d.paid).length});
}
function complete(d,now){
  const track=racePath(d);
  if(d.mode==='Khinkal'){
    for(const pid of d.order)d.tips[pid]=rules.bill(d.quality[pid],d.finish[pid]);
    d.order.sort((a,b)=>d.tips[b]-d.tips[a]||d.finish[a]-d.finish[b]);
    d.first=d.order[0];
  }
  if(!multi(d))return finish(d,d.first?'finish':'timeout',d.first||null,now);
  const award={};
  for(const id of d.members){
    const place=d.order.indexOf(id);
    award[id]=rules.awards[place]||0;
    d.scores[id]+=award[id];
    d.wins[id]+=Number(place===0);
    d.elapsed[id]+=d.finish[id]||track.limit+1000;
  }
  d.rounds.push({route:d.route,order:d.order.slice(),times:{...d.finish},award});
  d.standings=ranked(d);
  if(d.stage===(d.series||tracks).length-1){
    const top=d.standings[0];
    return finish(d,d.scores[top]?'finish':'timeout',d.scores[top]?top:null,now);
  }
  return Object.assign(d,{phase:'pause',at:now,next:now+14000});
}
function configure(d,player,cmd,req,now,lookup,drive){
  const me=player.pid,host=d.host===me,mine=d.members.includes(me);
  const locked=Object.keys(d.paid).length>0;
  const missing=d.members.filter(pid=>!ai(d,pid)&&(!lookup(pid)||cmd==='quit'&&pid===me));
  if(now-d.at>=300000||missing.includes(d.host)||missing.some(pid=>d.paid[pid]))return finish(d,'cancel',null,now);
  if(missing.length){
    d.members=d.members.filter(pid=>!missing.includes(pid));
    d.signed=d.signed.filter(pid=>d.members.includes(pid));return d;
  }
  if(cmd==='bots')return roster(d,me,req);
  if(cmd==='join'&&!mine&&(d.members.length<4||d.bots?.length)&&drive(player)&&!player.patrol){
    admit(d,me,player.heroName||player.name);
    return sprintLobby(d,me,cmd,req);
  }
  if(!mine||!['tune','sign','go'].includes(cmd))return;
  if(req.stake&&d.bots?.length||!rules.stakes.includes(req.stake)||!Number.isInteger(req.route)||!tracks[req.route])return;
  if(d.mode==='Trophy'&&(req.route!==0||!rules.fourByFour.includes(req.car)))return;
  if(d.mode==='Knock'&&![0,1,2,3].includes(req.route))return;
  if((d.mode==='Grand'||d.mode==='Custom')&&req.route!==0||req.stake&&!['Grand','Match','Custom'].includes(d.mode))return;
  const change=req.stake!==d.stake||req.route!==d.route;
  if(change&&(!host||cmd!=='tune'||locked))return;
  if(cmd==='sign'&&req.stake)return;
  // A driver acknowledges the prize rules. A new route or difficulty
  // resets signed[] in the same way as a change of the race budget.
  if(d.mode==='Outlaw'&&cmd!=='tune'&&req.keys!==true)return;
  if(cmd==='go'&&(!host||d.members.length<2&&(d.mode!=='Custom'||multi(d)||req.stake>0)))return;
  if(!sprintLobby(d,me,cmd==='go'?'tune':cmd,req))return;
  if(change){d.signed=[];d.stake=req.stake;d.route=req.route}
  if(cmd!=='go')return d;
  if(!d.members.every(id=>{
    if(ai(d,id))return true;
    const u=lookup(id);
    return drive(u)&&!u.patrol&&now-u.at<16000&&(d.stake?d.paid[id]:id===me||d.signed.includes(id));
  }))return;
  for(const id of d.members){
    d.scores[id]=d.elapsed[id]=d.wins[id]=0;
    d.quality[id]=100;
  }
  if(d.mode==='Outlaw')d.keys=d.members.slice();
  if(d.mode==='Custom')d.practice=d.members.length===1;
  return stageGrid(d,now);
}
function playSpecial(d,player,now,prev,oldResets){
  const me=player.pid,age=now-d.start;
  if(d.mode==='Knock'&&now>=d.dropAt){
    const field=d.members.filter(id=>onRoad(d,id));
    field.sort((a,b)=>d.meters[b]-d.meters[a]);
    if(field.length>1&&d.meters[field[0]]>1){
      d.out[field.at(-1)]=now;
      if(field.length===2)return finish(d,'survivor',field[0],now);
    }
    d.dropAt+=45000;
    return d;
  }
  if(d.mode==='Breakout'){
    // Both the chasing patrol and roadblocks occupy the same stretch on
    // every client. The server decides captures from validated road metres.
    const chase=rules.patrol(age);
    if(chase>=d.meters[me]-3){
      if(!d.caught[me])d.caught[me]=now;
      if(now-d.caught[me]>2400){
        d.out[me]=now;
        if(d.members.every(id=>!onRoad(d,id)))return finish(d,'caught',null,now);
      }
    }else delete d.caught[me];
    const route=tracks[d.route];
    for(const [s,side] of rules.blocks(route.length)){
      if(prev>=s||d.meters[me]<s||d.traps[me]===s)continue;
      const [x,z,a]=route.at(d.meters[me],side);
      const offset=-(player.x-x)*Math.sin(a)+(player.z-z)*Math.cos(a);
      if(abs(offset)<2.55){
        d.traps[me]=s;
        const m=s-6,[X,Z,A]=route.at(m,-side);
        d.restarts[me]=[X,Z,A];d.meters[me]=m;
        d.recovery[me]=now;d.samples[me]=[X,Z,now+route.freeze];break;
      }
    }
    return d;
  }
  if(d.mode==='Khinkal'){
    const v=abs(player.velocity?.[0]??player.travelSpeed??0),last=d.lastSpeed[me];
    let loss=0;
    if(oldResets!==(d.rescues[me]||0))loss=16;
    else if(last&&now>last[1]&&now-last[1]<950){
      // Subtract normal braking. A sharp impact and sideways shove cost food.
      const shock=last[0]-v-12*(now-last[1])/1000;
      if(shock>2.2)loss=min(26,round(shock*2.3));
      if(abs(player.velocity?.[1]||0)>4.8&&last[2]<=4.8)loss+=5;
    }
    d.quality[me]=max(0,d.quality[me]-loss);
    d.lastSpeed[me]=[v,now,abs(player.velocity?.[1]||0)];
    return d;
  }
}
// Only active drivers can keep the stake live. A spectator, or the first
// client back after a complete outage, cannot win an abandoned pot.
export function cupStep(d,player,cmd,req,now,lookup,drive){
  // Late ready/reset/nitro commands can carry a perfectly valid pose from
  // the previous road. Ignore the whole input, not just the button.
  if(req?.stage!=null&&req.stage!==d.stage)return;
  const active=d.stake>0&&d.phase!=='invite',member=d.members.includes(player.pid);
  if(active&&now-(d.contact??now)>30000){
    if(d.phase==='live'&&d.first&&(!multi(d)||d.stage===(d.series||tracks).length-1))return complete(d,now);
    return finish(d,'offline',null,now);
  }
  const next=advance(d,player,cmd,req,now,lookup,drive);
  if(d.stake&&member&&d.phase!=='invite'&&d.phase!=='done'&&(next||now-(d.contact||0)>=4000)){
    d.contact=now;
    return d;
  }
  return next;
}
function advance(d,player,cmd,req,now,lookup,drive){
  const me=player.pid,mine=d.members.includes(me);
  if(d.mode==='Custom'&&!racePath(d))return finish(d,'cancel',null,now);
  if(d.phase==='invite')return configure(d,player,cmd,req,now,lookup,drive);
  if(req?.stage!==d.stage)cmd=null;
  const lateGrid=d.phase==='grid'&&now-d.at>65000;
  if(lateGrid&&(!d.stage||!d.ready.length))return finish(d,'timeout',null,now);
  const gone=d.members.filter(id=>{
    if(ai(d,id)||!multi(d)&&d.finish[id])return false;
    if(lateGrid&&!d.ready.includes(id))return true;
    const u=lookup(id);
    return !u||now-u.at>30000||cmd==='quit'&&id===me;
  });
  if(gone.length){
    // A grid that never launched costs nothing. After launch a deliberate
    // withdrawal concedes, but cannot collect or erase another player's win.
    if(!d.stage&&(d.phase==='grid'||d.phase==='live'&&now<d.start))return finish(d,'cancel',null,now);
    const left=d.members.filter(id=>!gone.includes(id));
    if(d.bots?.length&&left.every(id=>ai(d,id)))return finish(d,'offline',null,now);
    if(d.mode==='Knock'){
      const running=left.filter(id=>onRoad(d,id));
      if(running.length===1)return finish(d,'survivor',running[0],now);
      if(!running.length)return finish(d,'offline',null,now);
    }
    if(left.length<2){
      if(!left.length)return finish(d,'offline',null,now);
      if(d.first&&!multi(d))return complete(d,now);
      if(d.out[left[0]])return finish(d,'offline',null,now);
      return finish(d,'concede',left[0],now);
    }
    d.members=left;d.ready=d.ready.filter(id=>left.includes(id));
    d.order=d.order.filter(id=>left.includes(id));d.first=d.order[0];
    if(!left.includes(d.host))d.host=left[0];
    if(d.standings)d.standings=d.standings.filter(id=>left.includes(id));
    return d;
  }
  if(d.phase==='pause'){
    if(now<d.next)return;
    d.route=++d.stage;return stageGrid(d,now);
  }
  const track=racePath(d);
  if(d.phase==='grid'){
    if(lateGrid&&d.ready.length!==d.members.length)return finish(d,'timeout',null,now);
    if(mine&&cmd==='ready'&&!d.ready.includes(me)&&drive(player)&&player.car===d.grid[me][3]&&
      Math.hypot(player.x-d.grid[me][0],player.z-d.grid[me][1])<2.6)d.ready.push(me);
    else if(d.ready.length!==d.members.length)return;
    if(d.ready.length===d.members.length){
      d.phase='live';d.start=now+3500;d.until=d.start+track.limit;
      d.dropAt=d.start+45000;
    }
    return d;
  }
  if(now<d.start)return;
  const dirty=driveBots(d,track,now,['Knock','Breakout','Khinkal'].includes(d.mode)?playSpecial:null,
    d.mode==='Breakout'?rules.blocks(track.length):[]);
  if(d.phase==='done')return d;
  if(d.first&&['Knock','Breakout','Outlaw'].includes(d.mode))return complete(d,now);
  if(d.mode==='Breakout'&&d.members.every(id=>d.out[id]))return finish(d,'caught',null,now);
  if(now>=d.until||d.members.every(id=>!onRoad(d,id)))return complete(d,now);
  if(!mine||!onRoad(d,me))return dirty;
  const fired=nitro(d,player,cmd,req,now,track);
  const prev=d.meters[me],oldResets=d.rescues[me]||0;
  let ended=false;
  const moved=sprintStep(d,player,cmd,now,()=>{ended=true;return d},track)||fired||dirty;
  if(d.mode==='Khinkal')playSpecial(d,player,now,prev,oldResets);
  if(ended||d.first&&['Knock','Breakout','Outlaw'].includes(d.mode))return complete(d,now);
  if(d.mode==='Knock'||d.mode==='Breakout')return playSpecial(d,player,now,prev,oldResets)||moved;
  return moved;
}
