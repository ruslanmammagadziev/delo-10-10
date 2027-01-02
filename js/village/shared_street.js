// Nearby members of a private trip use one street. This supplements the
// existing high-rate passenger stream. It never rebroadcasts another seat's
// cars, accepts remote damage commands, or sends a public visitor to the room.
window.KubachiSharedStreet=function(p,trip,motion,law,custody,clockHour,world){
  const {min,max,atan2,cos,sin,hypot,exp}=Math;
  const ids=new WeakMap(),cars=new Map(),cuts=new Map(),taken=new Set();
  let next=0,local=0,leader='',room='',hidden=false,hiddenPatrol=false;
  const near=q=>hypot(q.x-p.x,q.z-p.z);
  // The staged getaway car is positioned separately by convoy.js on
  // each participant. Its driver need not be the room host.
  const scripted=q=>q.id===8001;
  const number=x=>Math.round((x||0)*1000)/1000;
  const norm=a=>atan2(sin(a),cos(a));
  const hour=fallback=>trip.state?.started?clockHour():fallback;
  function row(q,stop){
    let id=ids.get(q);
    if(!id){id=++next;ids.set(q,id)}
    const held=stop||custody.taking;
    const a=[scripted(q)?0:id,number(q.x),number(q.z),number(norm(q.a)),q.car,number(held?0:q.speed),
      q.paint||0,q.look||0,q.hero||0,number(q.turn),number(held?0:q.sway)];
    if(q.police)a.push(q.car===7?1:2,+!!(stop||!q.idle),number(q.door),number(q.signal),
      number(q.exit??1),number(q.throwing),q.hit?.fall?max(.001,number(q.hit.age)):0);
    else if(q.parked||q.door)a.push(number(q.door),+!!q.parked);
    return a;
  }
  p.readDistrict=(visitors=false)=>{
    if(!visitors&&!trip.state?.peers?.length||p.inside||p.ride||p.duelling)return;
    const stop=custody.snapshot();
    // An arrest freezes the owner's street after pursuit.clear() retires
    // the units. Keep the vans at the scene throughout the shot.
    const ownBait=!visitors&&trip.state?.chase?.driver===trip.state?.me&&trip.state.chase.phase==='invite';
    const all=motion.traffic().concat(law.actors()).filter(q=>
      (q.car>=0||q.police)&&(!scripted(q)||ownBait)&&near(q)<143&&!(stop&&q.car<0&&near(q)<3));
    const score=q=>near(q)-(q.police?115:0);
    const falls=[];
    const rows=all.sort((a,b)=>score(a)-score(b)).slice(0,16).map(q=>{
      const r=row(q,stop);
      if(r[17])falls.push([r[0],q.hit.side<0?-1:1,+!!q.hit.forward,number(q.lift)]);
      return r;
    });
    return {...(p.serviceBus?.lag?{busLag:p.serviceBus.lag}:{}),herd:p.herd,rows,stop,...(falls.length?{falls}:{})};
  };
  // Local active units still intercept their own target. An ambient copy
  // hidden by the other driver's street must not hit or be stolen by us.
  function hide(q){
    return q.police?hiddenPatrol&&q.idle&&!p.detained:hidden&&!scripted(q);
  }
  function clear(){
    cars.clear();
    for(const cut of cuts.values())cut.remove();
    cuts.clear();
    leader='';hidden=hiddenPatrol=false;p.hiddenTraffic=null;
  }
  function track(source,row,age,dt){
    const [id,X,Z,A,car,v,paint,look,hero,turn,sway,,,,signal,exit,throwing,fall]=row;
    const kind=row.length===18?row[11]:0,active=kind&&row[12];
    const door=kind?row[13]:row[11]||0,parked=!kind&&!!row[12];
    const key=source.pid+'-'+id;
    let q=cars.get(key);
    const vx=cos(A)*v-sin(A)*sway,vz=sin(A)*v+cos(A)*sway;
    let limit=.34;
    // On a slow uplink a straight pursuit can freeze several metres short
    // of a stopped suspect. Extend only a clear approach to the same stop
    // distance as pursuit.js. Never project a turn, roadblock or skid.
    if(active&&age>.34&&v>1&&!fall&&!door&&!signal&&!throwing&&exit===1&&
       !source.district.stop&&Math.abs(turn)<.12&&Math.abs(sway)<.4&&world?.pass){
      if(q?.ray===row)limit=q.limit;
      else{
        const x=source.x-X,z=source.z-Z,along=x*cos(A)+z*sin(A);
        const gap=car<0?(source.car<0?1.23:2.63):(source.car<0?3.28:5.07);
        if(along>gap&&along<20&&Math.abs(z*cos(A)-x*sin(A))<1.6&&
          Math.abs(source.speed??source.velocity?.[0]??source.travelSpeed??0)<1.6){
          const stop=min(1.22,.34+5/v,(along-gap)/v);
          const probe={x:X,z:Z,a:A,car};
          while(limit<stop){
            const t=min(stop,limit+.65/v);
            if(!world.pass(probe,X+t*vx,Z+t*vz))break;
            limit=t;
          }
        }
      }
    }
    const delay=min(age,limit),x=X+delay*vx,z=Z+delay*vz;
    if(!q||q.car!==car){
      q={pid:'laneRoom'+(++local),inside:0,car,x,z,a:A,remote:true};
      cars.set(key,q);
    }
    if(active&&age>.34){q.ray=row;q.limit=limit}
    const jump=hypot(x-q.x,z-q.z)>8;
    const k=jump?1:1-exp(-dt*17),lead=delay<limit?dt*(1-k):0;
    q.sweepFrom=jump?{x,z,a:A}:{x:q.x,z:q.z,a:q.a};
    q.x+=k*(x-q.x)+lead*vx;q.z+=k*(z-q.z)+lead*vz;q.a+=k*norm(A-q.a);
    const speed=age>max(.65,limit)?0:v;
    const pose=fall&&source.district.falls?.find(r=>r[0]===id);
    Object.assign(q,{netOwner:source.pid,districtId:id,paint,look,hero,turn,sway,speed,travelSpeed:Math.abs(speed),
      police:kind===1?'uaz':kind===2?'officer':undefined,idle:!active,
      // Use the same timeout as the display list. An older stopped van
      // must stay solid until it disappears or the arrest shot starts.
      patrolBody:!!kind&&!source.stale&&!source.district.stop,sampleAge:age,
      door,parked,kin:!kind&&!!door,signal,exit,throwing,lift:pose?.[3]||0,
      hit:fall?{age:min(3.35,fall+age),fall:true,side:pose?.[1]||1,forward:!!pose?.[2]}:null});
    return key;
  }
  let people=[];
  function residents(list){
    p.people=list.filter(q=>q.car<0&&!q.police&&!q.storyOnly&&!q.inside&&near(q)<43).sort((a,b)=>near(a)-near(b)).slice(0,10)
      .map((q,i)=>{
        const pose=[i,number(q.x),number(q.z),number(norm(q.a)),number(q.speed),q.look||0,q.hero||0];
        if(q.hit?.fall)pose.push(number(q.hit.age),q.hit.side<0?-1:1,+!!q.hit.forward);
        return pose;
      });
    if(!hidden||!people.length)return list;
    return list.filter(q=>q.car>=0||q.police||q.storyOnly||near(q)>43).concat(people);
  }
  function update(peers,dt,live){
    people=[];
    let state=trip.state;
    const square=live?.active&&(!state||state.village)&&!p.ride&&!state?.chase;
    if(square){
      const nearby=live.people.filter(u=>!u.far&&!u.away&&u.district&&near(u)<147);
      state={room:'square',peers:nearby,me:live.seat};peers=nearby;
    }
    if(room!==state?.room){taken.clear();clear();room=state?.room}
    if(!state?.peers?.length||p.inside||p.duelling||custody.active&&!p.detained&&!custody.taking){
      if(hidden||cars.size||cuts.size||leader)clear();
      return;
    }
    const now=square?live.clock():trip.now();
    const sources=state.peers.filter(q=>q.district&&!q.inside&&!q.ride&&!q.stale&&
      now-q.district.at<2600&&near(q)<148);
    // Election order is shared by both endpoints, even when the host is
    // a passenger or somewhere else in the village. Avoid switching every
    // frame on the boundary of the driver's streaming radius.
    const rank=id=>id===state.hostSeat?'':id;
    let choice=state.me;
    for(const q of sources){
      if(p.ride){if(q.pid===p.ride)choice=q.pid;continue}
      if(near(q)<(q.pid===leader?76:62)&&rank(q.pid)<rank(choice))choice=q.pid;
    }
    leader=choice;
    hidden=choice!==state.me&&!p.ride;
    // A unit promoted from a parked beat must not appear twice (idle
    // and chasing). Source all idle uniforms from the lead chase seat.
    const driver=state.chase?.phase==='live'&&state.chase.driver;
    let patrol=choice;
    if(driver===state.me||sources.some(q=>q.pid===driver&&near(q)<143))patrol=driver;
    else if(p.detained||law.rank?.())patrol=state.me;
    else{
      const active=sources.filter(q=>near(q)<76&&(q.district.stop||q.district.rows.some(r=>r.length===18&&r[12])));
      if(active.length)patrol=active.reduce((a,b)=>rank(a.pid)<rank(b.pid)?a:b).pid;
    }
    hiddenPatrol=patrol!==state.me&&!p.ride;
    p.hiddenTraffic=hidden||hiddenPatrol?hide:null;
    const valid=new Set(),shown=new Set();
    for(const source of sources){
      const {at,rows,stop}=source.district,age=max(0,(now-at)/1000);
      if(square&&source.pid===choice&&source.district.people){
        people=source.district.people.map(([i,x,z,a,speed,look,hero,fall,side,forward])=>({
          pid:'laneWalker'+i,x:x+cos(a)*speed*min(age,.31),z:z+sin(a)*speed*min(age,.31),
          a,car:-1,inside:0,speed,look,hero,remote:true,
          hit:fall!=null&&fall+age<3.35?{age:fall+age,side,forward:!!forward,fall:true}:undefined
        }));
      }
      const peer=peers.find(q=>q.pid===source.pid&&!q.stale);
      if(stop&&peer&&!custody.active&&near(source)<90){
        let cut=cuts.get(source.pid);
        if(!cut||cut.car!==source.car){
          cut?.remove();
          // Use the accepted, stationary position instead of freezing a
          // delayed/interpolated transform half a car length up the road.
          cut=custody.mirror({...peer,x:source.x,z:source.z,a:source.a,car:source.car,
            chassis:null,roadY:undefined,footY:undefined},stop);
          cuts.set(source.pid,cut);
        }
        shown.add(source.pid);
        cut.advance(stop[0],age,dt);
      }
      // The confirmed passenger already has the driver's complete scene.
      // Shared convoy pursuits have their own transforms and contacts.
      if(p.ride)continue;
      const convoy=driver===source.pid;
      for(const row of rows){
        if(taken.has(source.pid+'-'+row[0]))continue;
        if(row[0]===0){
          if(state.chase?.phase!=='invite'||state.chase.driver!==source.pid||motion.traffic().some(scripted))continue;
        }else if(row.length===18){
          if(row[12]?convoy:patrol!==source.pid)continue;
          if(convoy&&peer?.patrol?.units?.some(([i,x,z])=>
            (i?7:-1)===row[4]&&hypot(x-row[1],z-row[2])<5))continue;
        }else if(choice!==source.pid)continue;
        if(hypot(row[1]-p.x,row[2]-p.z)>176)continue;
        // As for locally spawned cars, stream the model before allowing
        // it to participate in either foot or chassis contact.
        if(row[4]>=0&&world?.orderCar?.(row[4])===false)continue;
        valid.add(track(source,row,age,dt));
      }
    }
    for(const key of cars.keys())if(!valid.has(key))cars.delete(key);
    for(const [id,cut] of cuts)if(!shown.has(id)){cut.remove();cuts.delete(id)}
  }
  function actors(peers){
    return cuts.size?peers.flatMap(q=>cuts.get(q.pid)?.actors()||[q]):peers;
  }
  function traffic(list){
    if(!hidden&&!hiddenPatrol&&!cars.size)return list;
    const result=hidden||hiddenPatrol?list.filter(q=>!hide(q)):list.slice();
    for(const q of cars.values())result.push(q);
    return result;
  }
  function contacts(list,convoy=[]){
    if(!cars.size&&!convoy.length||p.car<0||p.ride)return list;
    const result=list.slice();
    // Pass the visible patrol replica itself into the rebound solver.
    // Ordinary traffic keeps following the street owner's lane clock.
    function include(q){
      if(q.car<0||near(q)>=14)return;
      if(!q.police)result.push({...q,peer:true,courseBody:true});
      else if(q.patrolBody){
        q.peer=true;q.onRam=law.ram;
        result.push(q);
      }
    }
    for(const q of cars.values())include(q);
    for(const q of convoy)include(q);
    return result;
  }
  const nameplate=q=>cuts.get(q?.pid)?.nameplate()||q;
  function claim(c){
    const key=c.netOwner+'-'+c.districtId;
    cars.delete(key);taken.add(key);
    if(taken.size>64)taken.delete(taken.values().next().value);
  }
  const findSource=slot=>motion.traffic().find(c=>ids.get(c)===slot);
  return {update,residents,hour,actors,traffic,contacts,nameplate,claim,findSource};
};
