// Game actions and room membership always go through the signed game endpoint.
window.KubachiTrip=function(cloud,player,onChange,toast,radio,cabinScene){
  const storage='kubachi.trip.v1.'+cloud.profile;
  const inSaddleRace=()=>player.duelling&&player.horse&&player.car<0;
  function remembered(){
    try{return cloud.ready?JSON.parse(localStorage.getItem(storage)):null}catch{return null}
  }
  function remember(){
    if(!cloud.ready)return;
    try{
      if(!room){localStorage.removeItem(storage);return}
      const {x,z,a}=player,seat=state?.me||savedSeat;
      const place=player.ride&&player.rideOrigin|| (player.climb?{x:101.25,z:92.3,a:1.25}:{x,z,a,surface:player.supportY});
      localStorage.setItem(storage,JSON.stringify({room,seat,...place}));
    }catch{}
  }
  async function resume(place,source){
    const prev=source||remembered();
    if(!prev||room||busy||![prev.x,prev.z,prev.a].every(Number.isFinite))return;
    const run=++serial,t=Date.now();
    sequence=Math.max(sequence,prev.seq||0);
    busy=true;
    try{
      // Do not move the hero or attach a passenger until the seat and the
      // exact vehicle have both been checked under the room's row lock.
      const packet={seq:nextSample(),x:prev.x,z:prev.z,a:prev.a,look:player.look,hero:player.hero,
        heroName:player.heroName,car:-1,inside:0,ride:prev.ride||'',rideVehicle:prev.rideVehicle};
      const wheel=prev.wheel&&player.canRestoreCar?.(prev.wheel.car)?prev.wheel:null;
      if(wheel)Object.assign(packet,wheel);
      const r=await cloud.api('tripSync',{room:prev.room,seat:prev.seat,pose:packet,retake:wheel?.vehicle});
      if(wheel&&(r.stale||r.vehicle!==wheel.vehicle))throw Error('changed');
      if(run!==serial)return;
      const driver=r.ride&&r.ride===prev.ride&&r.rideVehicle===prev.rideVehicle&&
        r.peers.find(u=>u.pid===r.ride&&u.vehicle===r.rideVehicle);
      player.car=wheel?.car??-1;
      if(wheel){
        driving=true;driveStart=wheel.driveStart;
        Object.assign(player,{paint:wheel.paint,kit:wheel.kit||0,livery:wheel.livery||0,stolen:false,marketDemo:false,flatMask:0});
      }
      place(prev.x,prev.z,prev.a,prev.surface);
      if(driver)Object.assign(player,{ride:r.ride,rideConfirmed:true,rideVehicle:r.rideVehicle,
        rideOrigin:{x:prev.x,z:prev.z,a:prev.a},x:driver.x,z:driver.z,a:driver.a});
      accept(r,t);schedule(0);kick=false;return r;
    }catch(e){if(e.message==='closed')remember();throw e}
    finally{if(run===serial)busy=false}
  }
  let room,state,busy=false,timer,offset=0,errors=0,serial=0,kick=false,savedSeat,lastAuth,lastAck,hiddenAt;
  const pending=[];
  const fast=window.KubachiDirect?.(cloud,toast,receiveFast);
  function linkState(pid){
    const now=Date.now(),peer=pid&&view.get(pid);
    if(!state||pid&&!peer)return 'lost';
    const age=peer?absence(peer):0;
    const silence=Math.max(age,now-lastAck);
    if(silence>5000)return 'lost';
    return silence>2000||now-lastAuth>3400||errors>=2?'slow':'ok';
  }
  const view=new Map(),anchors=new Map(),presence=new Map();
  // A passenger, a player in a shop and a dancing guest have no independent
  // driving pose. Their signed heartbeat keeps the seat, never an old speed.
  function heard(who,at,snapshot,sentAt){
    if(!Number.isFinite(at))return;
    const sent=snapshot.sent??snapshot.now;
    const half=Math.max(0,Date.now()-sentAt-(sent-snapshot.now))*.5;
    const t=performance.now()-Math.max(0,sent-at+half);
    presence.set(who,Math.max(presence.get(who)??-Infinity,t));
  }
  function absence(u){
    return performance.now()-Math.max(presence.get(u.pid)??-Infinity,u.time-(u.quick?0:u.delay*1000));
  }
  // Room snapshots are timestamped on arrival. Prefer the lowest RTT samples
  // so a slow SQL transaction doesn't shift a passenger's music mid-phrase.
  let radioOffset=0;
  const delays=[];
  const radioNow=()=>Date.now()+radioOffset;
  const clock=()=>((Date.now()+offset-(state?.started||0))%30000+30000)%30000/1000;
  // The joint animation loops every 30 seconds. Keep the full room time
  // for music, including when a friend joins a performance in progress.
  const songTime=()=>state?.started?Math.max(0,(Date.now()+offset-state.started)/1000):null;
  let sequence=0,probes=0,probeTimer,lastSend=0,lastProbe=0,lastAlign=0,meanClock=0,network=0,track,movingUntil=0;
  const nextSample=()=>sequence=Math.max(sequence+1,Date.now());
  // Strip server work out of RTT. In particular a slow SQL commit is not
  // clock skew. Slew the game clock instead of rewinding the race at each ACK.
  function align(r,t){
    const wall=lastAck=Date.now(),sent=r.sent||r.now;
    const rtt=Math.max(0,wall-t-Math.max(0,sent-r.now));
    delays.push({rtt,offset:r.now-t-rtt/2});
    if(delays.length>32)delays.shift();
    const best=delays.slice().sort((a,b)=>a.rtt-b.rtt).slice(0,4);
    radioOffset=best.reduce((s,d)=>s+d.offset,0)/best.length;
    network=best.reduce((s,d)=>s+d.rtt,0)/best.length;
    meanClock=delays.reduce((a,d)=>a+d.offset,0)/delays.length;
    const limit=Math.max(0,wall-lastAlign)*.06;
    offset=delays.length===1?radioOffset:offset+Math.max(-limit,Math.min(limit,radioOffset-offset));
    lastAlign=wall;
  }
  // The independent motion lane must keep sampling even when a full room
  // request takes several seconds. Fast polls suppress redundant probes.
  function pump(){
    clearTimeout(probeTimer);
    if(!room||!state?.peers.length||document.hidden)return;
    const run=serial;
    const tick=()=>{
      if(run!==serial||!room||!state?.peers.length||document.hidden)return;
      // The public race already has a dedicated input/position stream.
      // Keep regular room sync (including voice) but skip extra car probes.
      if(inSaddleRace()){probeTimer=setTimeout(tick,350);return}
      const now=Date.now(),racing=player.duelling||player.ride;
      if(racing||player.speed||player.hit||state.peers.some(u=>u.run))movingUntil=now+640;
      const moving=now<movingUntil;
      const convoy=network>340&&(player.car>=0||player.ride||state.peers.some(u=>u.car>=0));
      // Use the faster stream only when the driver is sending physics
      // cues. A legacy client or an unconfirmed seat uses normal polls.
      const paired=player.ride?!!view.get(player.ride)?.driveCue:player.passengers?.length&&player.driveCue;
      const period=!moving?220:paired?Math.max(84,Math.min(180,Math.round(network*.15))):convoy?Math.max(110,Math.min(245,Math.round(network*.17))):110;
      const elapsed=now-Math.max(lastProbe,lastSend);
      const backup=!fast?.complete(paired&&moving?255:900)||now-lastAuth>480&&now-lastProbe>410;
      const retry=now-lastAck>3300&&errors>=2;
      const heartbeat=now-lastAuth>1050&&now-lastProbe>(retry?1550:850);
      const urgent=moving&&!player.inside&&backup&&!retry;
      if((urgent||heartbeat)&&elapsed>=period-3&&probes<(paired?(convoy?5:3):convoy?5:2)){
        lastProbe=now;sample(run);
      }
      probeTimer=setTimeout(tick,elapsed>=period-3?(moving&&convoy&&backup&&lastProbe!==now?38:period):Math.max(16,period-elapsed));
    };
    probeTimer=setTimeout(tick,110);
  }
  async function sample(run){
    probes++;
    const t=Date.now();
    try{
      const {x,z,a,car,ride,inside,speed}=player;
      const packet={x,z,a,car,ride,inside,run:Math.abs(speed)>.15,seq:nextSample()};
      if(!ride&&!inside&&!player.action&&!player.orchardSeat&&(!player.hit||player.hit.age<.8)){
        // Let the driver's preview see a confirmed fall without waiting
        // for a whole room update. It carries no damage or score.
        if(car<0&&player.hit){
          const {age,side,fall,forward}=player.hit;
          packet.reaction=[age,side,!!fall,!!forward];
        }
        packet.velocity=[speed||0,car>=0?player.sway||0:0];
        if(car<0&&player.footY!=null)packet.walk=[player.footY,player.lift||0];
        if(car>=0&&player.lift>.015)packet.flight=[Math.min(150,player.lift),player.flightPitch||0,player.flightRoll||0];
      }
      sendRates(packet);
      const r=await cloud.api('tripPulse',{room,seat:state.me,pose:packet});
      if(run!==serial||!state||!r.poses)return;
      align(r,t);
      const poses=[];
      for(const p of r.present||[])if(view.has(p.pid))heard(p.pid,p.at,r,t);
      for(const f of r.poses){
        if(view.has(f.pid))heard(f.pid,f.at,r,t);
        const base=view.get(f.pid)?.to;
        if(f.vehicle&&base?.vehicle!==f.vehicle)continue;
        if(base&&f.car===base.car&&f.seq>(anchors.get(f.pid)?.seq||0))anchors.set(f.pid,f);
        if(!base||base.ride||base.inside||base.action||base.reaction||base.orchardSeat||
           f.car!==base.car||!f.seq||f.seq<=(base.seq||0))continue;
        const next={...base,...f,walk:f.walk,flight:f.flight,rates:f.rates,clock:f.clock,travelSpeed:Math.abs(f.velocity?.[0]||0)};
        if(f.car>=0){
          // A server pulse following a dropped direct channel must not
          // inherit the last direct steering angle, throttle or trace.
          delete next.directTurn;delete next.directWheel;delete next.directThrottle;delete next.chaseView;delete next.directView;delete next.strikeSeq;
          next.ridePath=f.ridePath;next.driveCue=f.driveCue;next.frameLag=f.frameLag;next.cabin=f.cabin;
          next.streetAt=f.street?f.at:base.streetAt??base.at;
        }
        poses.push(next);
      }
      updateView(poses,r.now,t,state.me,false,r.sent);
    }catch(e){
      // A signed pulse can be the first reply after a room expires or a
      // seat is replaced. A timeout alone must never remove a passenger.
      if(run===serial&&e?.message==='closed'){
        cancel();toast('Поездка закончилась. Ты в одиночной игре.');
      }
    }
    finally{if(run===serial)probes--}
  }
  // The direct link can only refine a recent, authenticated pose. Never
  // change seats, rooms, outfits, hit states, race progress or action flags.
  function receiveFast(pid,sample,delay){
    const base=state?.peers.find(p=>p.pid===pid),old=view.get(pid);
    if(!base?.seq||!old||base.reaction||base.orchardSeat||base.guestSeat||
       base.cafe?.table||base.action==='dance')return;
    const [seq,x,z,a,car,speed,sway,lift,pitch,roll,foot,inside,ix,iz]=sample;
    const ref=anchors.get(pid)||base;
    // A slow room commit must not cut a healthy cabin link. Only bridge
    // it with a fresh signed pulse for the very same confirmed vehicle.
    const authAge=Date.now()-lastAuth,anchorAge=Date.now()+meanClock-ref.at;
    if(authAge>3500&&!(authAge<9800&&player.ride===pid&&state.ride===pid&&
       base.vehicle&&base.vehicle===state.rideVehicle&&base.vehicle===player.rideVehicle&&
       ref.vehicle===base.vehicle&&ref.car===base.car&&ref.cabin&&anchorAge>=-350&&anchorAge<1800))return;
    if(base.ride){
      // A passenger only echoes the last pose they applied. Never let an
      // acknowledgement move the driver or authenticate a change of seat.
      if(base.ride===state.me&&player.car>=0&&(!base.rideVehicle||base.rideVehicle===state.vehicle)&&
         Number.isSafeInteger(seq)&&seq>base.seq&&seq-base.seq<7000&&car===base.car&&inside===base.inside)return 'seat';
      return;
    }
    const delta=(seq-ref.seq)*.001;
    const step=(seq-old.to.seq)*.001;
    const limit=car<0?16:54;
    if(!Number.isSafeInteger(seq)||delta<=0||delta>7||seq<=(old.to.seq||0)||car!==base.car||
       inside!==base.inside||x< -2200||x>1400||z< -2200||z>1200||Math.abs(a)>1000||
       Math.abs(speed)>(car<0?13:46)||Math.abs(sway)>22||lift<0||lift>150||
       Math.abs(pitch)>4||Math.abs(roll)>4||Math.abs(foot)>3000||Math.abs(ix)>12||Math.abs(iz)>14||
       Math.hypot(x-ref.x,z-ref.z)>2+delta*limit||
       Math.hypot(x-old.to.x,z-old.to.z)>1.6+step*limit)return;
    const stamp=Date.now()+offset;
    const p={...base,seq,x,z,a,at:stamp,velocity:[speed,car<0?0:sway],travelSpeed:Math.abs(speed),run:Math.abs(speed)>.15};
    delete p.ridePath;delete p.driveCue;delete p.frameLag;delete p.directView;
    if(player.ride===pid&&base.street)p.streetAt=base.at;
    if(car>=0&&player.ride===pid&&(sample.length===18||sample.length===22||sample.length===23)){
      if(Math.abs(sample[15])>1||Math.abs(sample[16])>1||sample[17]<0||sample[17]>1)return;
      if(sample.length>=22){
        if((sample[18]!==0&&sample[18]!==1)||Math.abs(sample[19])>18||Math.abs(sample[20])>2.4||Math.abs(sample[21])>1)return;
        p.driveCue=sample.slice(18,22);
        if(sample.length===23){
          if(!Number.isInteger(sample[22])||sample[22]<0||sample[22]>65535)return;
          p.directView=sample[22];
        }
        if(!Number.isInteger(sample[14])||sample[14]<0||sample[14]>14)return;
        p.chaseView=!!(sample[14]&4);
        // A drop much steeper than the maximum service brake detects
        // the same hit even when its first priority datagram was lost.
        if((sample[14]&8)||step<.22&&Math.abs(old.v)-Math.abs(speed)>1.8+step*18)
          p.strikeSeq=seq;
      }
      p.directTurn=sample[15];p.directWheel=sample[16];p.directThrottle=sample[17];
    }
    if(car>=0)p.flight=lift>.015?[lift,pitch,roll]:undefined;
    else if(!inside&&base.walk&&Math.abs(foot-base.walk[0])<1+delta*24)p.walk=[foot,lift];
    if(inside&&base.roomPos)p.roomPos=[ix,iz];
    if(inside===10&&p.cafe)p.cafe={...p.cafe,ix,iz};
    updateView([p],stamp,Date.now(),state.me,false,stamp,delay);
    // A rear bumper can touch on one screen just as the sender slows down.
    // Keep our own last observed approach speed, never a peer-specified force.
    const u=view.get(pid);
    if(car>=0&&sample[14]===1&&u!==old&&old.v>speed+2){
      u.contact={speed:old.v,at:performance.now()};
    }
    return u!==old&&u?.to.seq===seq;
  }
  function pose(){
    const {x,z,a,car,look,action,speed,paint,inside,ride}=player;
    const packet={seq:nextSample(),x,z,a,car,look,action,run:Math.abs(speed)>.15,paint,inside,ride:ride==='@bus'?'':ride};
    if(player.saleDemo||player.clubSale)packet.sale=true;
    if(player.duelling)packet.racing=true;
    if(ride==='@bus')packet.busSeat=true;
    if(player.fest&&car>=0)packet.fest=player.fest;
    if(player.minibus&&car===8)packet.minibus=true;
    if(player.horse&&car<0&&!inside&&!ride)packet.horse=player.horse;
    if(ride&&player.rideVehicle)packet.rideVehicle=player.rideVehicle;
    if(player.rally?.[1]>Date.now()+offset-180000)packet.rally=player.rally;
    if(player.radioKey)packet.radioKey=player.radioKey;
    if(fast?.size)packet.links=fast.links();
    if(!ride){
      packet.velocity=[speed||0,car>=0?player.sway||0:0].map(v=>Math.round(v*100)/100);
      if(inside===22){
        packet.visit=player.visit;if(player.residence!=null)packet.residence=player.residence;packet.guestSeat=player.guestSeat||0;packet.guestTray=player.guestTray||0;
        if(player.guestSip)packet.guestSip=player.guestSip;
      }
      if(inside===8)Object.assign(packet,{lower:!!player.lower,dish:player.dish||0,sitting:!!player.sitting});
      if(inside&&inside!==10)packet.roomPos=[player.ix||0,player.iz||0];
      if(player.bump?.age<.55&&!player.bump.ack){
        packet.shoulder=[player.bump.age,player.bump.side,player.bump.force];
        if(player.bump.peer)packet.shoulder.push(player.bump.peer);
      }
      if(car>=0){packet.stolen=!!player.stolen;packet.livery=player.livery||0;if(player.kit)packet.kit=player.kit;packet.disabled=!!player.disabled}
    }
    if(car>=0&&!inside&&!ride&&player.hornAt>radioNow()-1400)packet.hornAt=player.hornAt;
    if(car>=0&&!inside&&!ride&&radio){
      const fm=radio.snapshot(radioNow());
      if(fm)packet.fm=fm;
    }
    if(player.court)packet.court=player.court;
    if(!inside&&player.kinDrivers?.length)packet.kinDrivers=player.kinDrivers;
    if(player.errand)packet.errand=player.errand;
    if(player.gardenPull>0&&!inside&&car<0)packet.gardenPull=1;
    if(player.orchardSeat&&!inside&&car<0&&!ride)packet.orchardSeat=player.orchardSeat;
    if(packet.orchardSeat&&player.teaAt)packet.teaAt=player.teaAt;
    if(player.wellLid&&!inside&&car<0&&!player.ride)packet.wellLid=1;
    if(packet.wellLid&&player.drawAt)packet.drawAt=player.drawAt;
    if(packet.wellLid&&player.bucketFull)packet.bucketFull=1;
    if(player.duelling&&car===0&&player.drifting)packet.sliding=true;
    if(car>=0&&player.flatMask)packet.flatMask=player.flatMask;
    if(car===7&&player.stolen&&player.patrolRide)packet.patrolRide=true;
    const crash=player.incident?.report();
    if(crash)packet.incident=crash;
    if(car>=0&&player.scars?.length)packet.scars=player.scars;
    if(car>=0&&player.damage)packet.damage=player.damage;
    if(player.park&&!ride&&car<0&&!inside){
      const {x,z,a,car,paint,roadPitch,roadRoll,scars,damage,hood,livery,kit}=player.park;
      packet.park={x,z,a,car,paint,stolen:player.park.stolen,disabled:player.park.stolen?!!player.park.loanDamage?.fault:!!player.park.disabled,patrolRide:player.park.patrolRide,flatMask:player.park.flatMask,roadPitch,roadRoll,scars,damage,hood,livery,kit};
    }
    if(player.patrol&&!player.ride)packet.patrol=player.patrol;
    if(player.car>=0&&!player.ride)packet.travelSpeed=Math.round(Math.abs(player.speed||0)*10)/10;
    if(inside===10&&player.cafe){
      const {table,drink,round,reply}=player.cafe;
      packet.cafe={table,drink,round,reply,seen:player.cafe.seen,sip:player.cafe.sip,ix:table?0:player.ix,iz:table?0:player.iz};
    }
    if(player.hit&&player.car<0&&!player.ride&&!player.inside){
      const {age,side,fall,forward}=player.hit;
      packet.reaction=[age,side,!!fall,!!forward];
    }
    if(player.hero)packet.hero=player.hero;
    if(player.hero&&player.heroName)packet.heroName=player.heroName;
    if(player.action==='dance'&&!player.duet)packet.dancePick=player.dancePick;
    for(const key of ['duet','offer','pass','prank','reply','spark'])if(player[key])packet[key]=player[key];
    if(car>=0&&!inside&&!ride&&player.lift>.015){
      // Relative height is independent of origin changes between map sectors.
      packet.flight=[Math.min(150,player.lift),player.flightPitch||0,player.flightRoll||0];
    }
    if(car<0&&!inside&&!ride&&player.footY!=null)
      packet.walk=[player.footY,player.lift||0];
    // The full private room snapshot owns ambient traffic. Neither the
    // compact motion channel nor public presence carries it.
    if(player.instrument)packet.instrument={switches:player.instrument.switches,stance:player.instrument.stance};
    if(player.emote)packet.emote=player.emote;
    const district=player.readDistrict?.();
    if(district)packet.district=district;
    if(car<0&&district?.herd)packet.onFootHerd=true;
    sendRates(packet);
    return packet;
  }
  const motionFields=['at','seq','x','z','a','velocity','run','travelSpeed','walk','flight','rates','clock','frameLag','driveCue','chaseView','directView','strikeSeq'];
  function metadata(u,full){
    // A position-only packet can overtake an action. Keep the newer wheels
    // on the road but don't discard the horn, damage, chat or driver outfit.
    const next={...full};
    // Server history is relative to the HTTP packet sequence. Never
    // rebase it on a newer WebRTC timestamp when merging metadata.
    if(u.quick)delete next.ridePath;
    if(u.quick&&full.street)next.streetAt=full.at;
    if(u.quick&&u.directTurn!=null){
      next.directTurn=u.directTurn;next.directWheel=u.directWheel;next.directThrottle=u.directThrottle;
    }
    if(!u.quick&&u.car>=0){next.cabin=u.to.cabin;next.ridePath=u.to.ridePath;next.street=u.to.street;next.streetAt=u.to.streetAt}
    if(u.to.roomPos)next.roomPos=u.to.roomPos;
    if(next.cafe&&u.to.cafe&&!next.cafe.table)next.cafe={...next.cafe,ix:u.to.cafe.ix,iz:u.to.cafe.iz};
    for(const key of motionFields)next[key]=u.to[key];
    for(const key of Object.keys(u.to))if(!(key in next))delete u[key];
    for(const key of Object.keys(next))if(!motionFields.includes(key))u[key]=next[key];
    u.to=next;
  }
  function updateView(poses,serverTime,t,me,previous,sent=serverTime,oneWay){
    const now=performance.now();
    for(const p of poses){
      const old=view.get(p.pid);
      // The other phone may be the only one to sample a passing brush.
      // Acknowledge a recent contact visually, never echo it or apply force.
      if(previous&&old&&p.shoulder?.[3]===me&&old.to.shoulder?.[3]!==me&&
         !player.bump&&!player.hit&&!player.action&&!player.ride&&!player.climb&&
         player.car<0&&!player.inside&&p.car<0&&!p.inside&&!p.ride&&
         serverTime-p.at<700&&Date.now()-t<1150&&
         Math.hypot(player.x-p.x,player.z-p.z)<1.9&&Math.abs((player.footY||0)-(p.walk?.[0]||0))<1.4){
        player.bump={age:0,side:-p.shoulder[1],force:p.shoulder[2],runner:true,ack:true};
      }
      // Sample order comes from the sender, not from the order in which
      // the full snapshot and fast lanes happened to reach different workers.
      const seqDelta=p.seq&&old?.to.seq?p.seq-old.to.seq:null;
      const sameMode=old&&p.horse===old.horse&&p.car===old.car&&p.ride===old.ride&&p.inside===old.inside&&p.action===old.action&&
        p.visit===old.visit&&p.guestSeat===old.guestSeat&&p.orchardSeat===old.orchardSeat&&
        !!p.reaction===!!old.reaction&&p.cafe?.table===old.cafe?.table;
      if(old&&old.vehicle===p.vehicle&&sameMode&&seqDelta!=null&&seqDelta<=0&&(p.vehicle||now-old.time<3200)){
        if(previous)metadata(old,p);
        continue;
      }
      if(old&&p.at!=null&&old.at>=p.at&&!(seqDelta>0))continue;
      const sampleMs=seqDelta>0?seqDelta:old&&p.at-old.at;
      const dt=old?Math.max(.025,Math.min(2,(sampleMs||now-old.time)/1000)):.15;
      // A car can travel a whole street during a real outage. Resync
      // pose, velocity and the camera together behind the reconnect fade.
      const resumeRide=player.ride===p.pid&&old&&(old.stale||seqDelta>2150||now-old.time>2150);
      const jump=resumeRide||!old||p.vehicle!==old.vehicle||p.visit!==old.visit||p.guestSeat!==old.guestSeat||p.orchardSeat!==old.orchardSeat||p.inside!==old.inside||p.car!==old.car||p.ride!==old.ride||
        Math.hypot(old.to.x-p.x,old.to.z-p.z)>Math.max(6,(p.car>=0?48:15)*dt+2);
      const from=jump?p:old;
      const transit=Math.max(0,Date.now()-t-(sent-serverTime));
      const delay=Math.max(0,(sent-(p.at||serverTime)+transit*.5)/1000);
      const speed=p.velocity?.[0]??p.travelSpeed??(p.run?4:0),sway=p.velocity?.[1]||0;
      const silence=Math.max(0,(serverTime-(p.at||serverTime))/1000);
      const cadence=jump?.14:Math.min(1.35,Math.max(.075,(old.cadence||.14)*.62+.38*dt));
      const arrival=jump?.14:Math.min(1.8,Math.max((now-old.time)*.001,(old.arrival||.14)*.78));
      const u={...p,peer:true,remote:true,time:now,dt,delay,silence,cadence,arrival,v:speed,slide:sway,speed,sway,x:from.x,z:from.z,a:from.a,to:p,
        ix:jump?p.roomPos?.[0]??1.1:old.ix,iz:jump?p.roomPos?.[1]??0:old.iz};
      u.quick=oneWay!=null;
      if(resumeRide)u.rejoined=now;else if(!jump&&old.rejoined>now-400)u.rejoined=old.rejoined;
      if(!jump&&player.ride===u.pid&&old.vehicle===u.vehicle)u.cabinMotion=old.cabinMotion;
      if(!jump&&u.quick===old.quick){u.together=old.together;u.recovering=old.recovering;u.parting=old.parting}
      if(!jump&&!u.quick){u.junction=old.junction;u.closePair=old.closePair}
      u.lastMoving=p.run?now:jump?-Infinity:old.lastMoving;
      if(!u.quick&&p.seq&&p.at){
        // Only compare timestamps from the same sender. A friend's phone
        // can be minutes ahead of ours; variation still measures upload jitter.
        const skew=p.at-p.seq;
        u.floor=jump||old.quick||old.floor==null?skew:Math.min(old.floor+dt*6,skew);
        u.extra=Math.min(.55,(skew-u.floor)*.001);
      }
      if(track&&player.duelling&&p.car>=0&&!p.ride){
        const s=state?.duel?.meters?.[p.pid];
        if(Number.isFinite(s)){
          const hit=track.project(p.x,p.z,s);
          if(hit.gap<track.edge){
            const [x,z,a]=track.at(hit.m);
            if(Math.cos(a-p.a)>.83)u.road={m:hit.m,side:(p.z-z)*Math.cos(a)-(p.x-x)*Math.sin(a)};
          }
        }
      }
      if(!jump&&dt<1.1){
        const at=dt<.09&&old.derivative&&p.seq-old.derivative.seq<310?old.derivative:{seq:old.to.seq,a:old.to.a,v:old.v};
        u.derivative=p.seq-at.seq<160?at:{seq:old.to.seq,a:old.to.a,v:old.v};
        const span=Math.max(.025,(p.seq-at.seq)*.001||dt),turn=p.a-at.a;
        const omega=Math.atan2(Math.sin(turn),Math.cos(turn))/span;
        u.turnRate=Math.max(-2.4,Math.min(2.4,omega));
        // A discontinuity from a collision is not a sustained throttle input.
        const accel=(speed-at.v)/span;
        if(p.car>=0&&speed*old.v>=0&&Math.abs(accel)<12.5)u.accel=accel;
      }
      if(!u.quick&&p.car>=0&&p.rates){
        [u.turnRate,u.accel]=p.rates;
      }
      if(player.ride===u.pid&&p.driveCue){
        u.accel=p.driveCue[1];u.turnRate=p.driveCue[2];
      }
      const rough=delay+Math.min(.51,network*.00045)+(u.extra||0);
      const wallAge=p.clock==null||!p.seq?rough:Math.max(0,(Date.now()+meanClock-p.seq-p.clock)*.001);
      // A queue can grow in only one direction. Use the sender's
      // server clock to spot it between RTT probes, retaining the ping
      // estimate for routine jitter or large phone clock corrections.
      const cabinAge=oneWay!=null&&p.clock!=null&&player.ride===p.pid&&wallAge>.12&&wallAge<1.8;
      const measured=cabinAge?wallAge:oneWay>.15&&player.ride===p.pid&&p.clock!=null?
        Math.min(oneWay,wallAge+.04):oneWay??wallAge;
      const expected=!jump&&u.quick===old.quick&&seqDelta>0&&old.captureAge!=null?old.captureAge+(now-old.time-seqDelta)*.001:measured;
      u.captureAge=Math.max(0,Math.min(1.8,expected+Math.max(-.04,Math.min(.04,(measured-expected)*.2))));
      // The first acceleration frame can arrive several metres late.
      if(!jump&&(old.stale||p.run&&!old.to.run&&!u.quick&&u.captureAge>.15))u.catchup=now+900;
      else if(!jump&&old.catchup>now)u.catchup=old.catchup;
      if(p.cafe){
        const snap=jump||old.cafe?.table!==p.cafe.table;
        u.ix=snap?p.cafe.ix:old.ix;u.iz=snap?p.cafe.iz:old.iz;
      }
      if(!jump&&old.contact&&now-old.contact.at<180)u.contact=old.contact;
      if(!jump&&old.bump)u.bump=old.bump;
      if(!jump&&p.run&&old.to.run&&dt<1.96){
        const turn=p.a-old.to.a;
        const dx=p.x-old.to.x,dz=p.z-old.to.z;
        const along=dx*Math.cos(p.a)+dz*Math.sin(p.a);
        if(Math.abs(speed-old.v)<1.2&&Math.cos(turn)>.987&&Math.abs(sway)<1&&
           Math.abs(along-speed*dt)<Math.max(.48,Math.abs(speed)*dt*.46)){
          u.steady=Math.min(1,(old.steady||0)+.5);
        }
      }
      if(p.shoulder&&(!u.bump||u.bump.age>.55)){
        const [age,side,force]=p.shoulder;
        u.bump={age:age+delay,side,force,runner:true};
      }
      if(p.car>=0){
        u.remote=true;
        if(!old||old.car!==p.car||jump){
          u.x=p.x;u.z=p.z;u.a=p.a;
        }
      }else if(p.reaction){
        const [age,side,fall,forward]=p.reaction;
        u.hit={age,side,fall,forward};
      }
      if(p.car>=0&&(p.flight||old?.lift>.002)){
        const prev=jump||old.car!==p.car?p:old;
        u.lift=prev.lift??prev.flight?.[0]??0;
        u.flightPitch=prev.flightPitch??p.flight?.[1]??0;
        u.flightRoll=prev.flightRoll??p.flight?.[2]??0;
      }
      if(p.walk){
        u.footY=from.footY??p.walk[0];u.lift=from.walk?from.lift??p.walk[1]:p.walk[1];
        u.supportY=u.footY-u.lift;
      }
      view.set(p.pid,u);
      if(!player.duelling&&p.ride===me&&old?.ride!==me)toast(p.name+' теперь пассажир');
      if(!player.duelling&&!old&&previous&&previous.duel?.phase!=='invite')toast(p.name+' теперь с нами');
    }
  }
  function accept(r,t){
    lastAuth=Date.now();savedSeat=r.me;
    if(Number.isSafeInteger(r.seq))sequence=Math.max(sequence,r.seq);
    if(state?.room!==r.room)delays.length=0;
    align(r,t);
    if(r.taken)player.theftNotice=r.taken;
    const previous=state;room=r.room;state=r;if(!previous)remember();
    if(!!previous?.peers.length!==!!r.peers.length)pump();
    updateView(r.peers,r.now,t,r.me,previous,r.sent);
    for(const p of r.peers){
      heard(p.pid,p.seenAt??p.at,r,t);
      const ref=anchors.get(p.pid);
      if(!ref||p.seq>=ref.seq||ref.car!==p.car||p.ride||p.inside)anchors.set(p.pid,p);
    }
    for(const pid of view.keys())if(!r.peers.some(p=>p.pid===pid)){view.delete(pid);anchors.delete(pid);presence.delete(pid)}
    fast?.sync(r);
    // A spectator's menu must stay mounted while other drivers bank points.
    const spectator=r.duel?.phase==='live'&&previous?.duel?.phase==='live'&&r.duel.id===previous.duel.id&&
      !r.duel.members.includes(r.me)&&!previous.duel.members.includes(r.me)&&r.duel.members.length===previous.duel.members.length;
    if(!previous||r.hostSeat!==previous.hostSeat||r.mine!==previous.mine||r.rideError||(!spectator&&r.duel?.rev!==previous.duel?.rev)||r.chase?.rev!==previous.chase?.rev||r.chase?.phase!==previous.chase?.phase||
      r.chase?.members.length!==previous.chase?.members.length||r.team?.rev!==previous.team?.rev||r.stage!==previous.stage||r.ending!==previous.ending||r.cargo!==previous.cargo||r.peers.length!==previous.peers.length||
      r.peers.some(u=>!previous.peers.some(v=>v.pid===u.pid)))onChange(r,previous);
  }
  function cancel(){
    const old=room,previous=state;
    clearTimeout(retryPulse);braking=false;lastBrakePulse=lastImpactPulse=-Infinity;
    serial++;clearTimeout(timer);clearTimeout(probeTimer);probes=0;track=null;driving=false;
    player.rally=null;fast?.clear();pending.length=0;anchors.clear();presence.clear();trail.length=ridePath.length=0;
    state=room=savedSeat=null;view.clear();busy=kick=false;movingUntil=0;errors=0;
    remember();if(old)onChange(null,previous);
    if(player.ride!=='@bus')player.ride='';
    player.rideConfirmed=false;player.rideVehicle=null;player.passengers=null;
    return old;
  }
  function schedule(ms){clearTimeout(timer);if(room&&!document.hidden)timer=setTimeout(sync,ms)}
  async function sync(){
    if(!room||document.hidden)return;
    if(busy){kick=true;return}
    busy=true;
    const run=serial,t=Date.now(),entry=pending[0],sent=entry?.value||{};
    lastSend=t;
    if(entry)entry.sent=true;
    try{
      const packet=pose(),trace=raceSamples(),at=trace&&performance.now(),bends=trace?.packet(at);
      const racePath=bends?{id:state.duel.id,start:traceStart,reset:traceReset,bends}:undefined;
      const r=await cloud.api('tripSync',{room,seat:state?.me||savedSeat,pose:packet,actionSeq:entry?.id,racePath,...sent});
      if(run!==serial)return;
      if(!r.stale&&!r.dedup)trace?.ack(at);
      errors=0;
      if(entry&&(!r.stale||r.dedup))pending.shift();
      if(!packet.ride||packet.ride!==player.ride||r.stale||
         packet.rideVehicle&&player.rideVehicle&&packet.rideVehicle!==player.rideVehicle)delete r.rideError;
      else if(!r.rideError&&r.ride===packet.ride){
        player.rideConfirmed=true;
        player.rideVehicle||=r.rideVehicle;
      }
      accept(r,t);
      if(r.stale||r.dedup||serial!==run)return;
      if(sent.duel){
        const {action,id}=sent.duel,d=r.duel;
        if(action==='go'&&d?.phase==='invite')toast(window.RaceSpec?.modes[d.mode]?'Проверь готовность и взносы участников':d.mode==='Mayak'?'Подтвердите готовность к старту':'Проверь, что все на связи, на улице и без розыска');
        if(action==='join'&&!d?.members.includes(r.me))toast('Войти не получилось. Проверь свободные места и статус матча');
        if(action==='open'&&sent.duel.mode==='Custom'&&(d?.mode!=='Custom'||id===d.id||d.phase==='done')){
          toast('Не удалось открыть гонку. Проверь версию трассы и статус комнаты');
          onChange({...r,trackRejected:true},r);
        }else if(['open','again'].includes(action)&&id===d?.id)toast('Не удалось открыть матч. Заверши текущее дело и попробуй ещё раз');
      }
      if(sent.chase&&sent.chase.action==='go'&&r.chase?.phase==='invite')toast('Пусть все подойдут к машине и подтвердят посадку');
      if(sent.team&&sent.team.rev===r.team?.rev&&!String(sent.team.value).startsWith('dance'))toast('Проверь роль и место задания. Попробуй ещё раз.');
      if(sent.stage&&r.stage<sent.stage&&sent.stage!==7)toast('Подойди к месту задания и повтори');
    }catch(e){
      if(run!==serial)return;
      if(e.message==='closed'||e.message==='telegram'){
        cancel();toast('Поездка закончилась. Ты в одиночной игре.');return;
      }
      // Never let a rejected action poison all future room polls. A timeout
      // may have committed, so retry verbatim with its original action id.
      if(entry&&pending[0]===entry&&(e.message==='invalid'||e.message==='large'||e.message==='declined')){
        pending.shift();toast('Действие не принято. Попробуй ещё раз');kick=true;
      }else if(++errors===2)toast('Потеряна связь с друзьями. Подключаемся…');
    }finally{
      if(run===serial){
        busy=false;
        const motion=player.speed||player.ride||player.action||player.detained||
          state?.peers.some(p=>p.run||p.action||p.district?.stop);
        const inAir=player.hit||player.lift>.02||player.action==='jump'||state?.peers.some(p=>p.flight||p.reaction||p.walk?.[1]>.02);
        const close=state?.peers.some(u=>Math.hypot(u.x-player.x,u.z-player.z)<14);
        const driving=player.car>=0||state?.peers.some(u=>u.car>=0);
        const interval=inSaddleRace()?650:['grid','live'].includes(state?.duel?.phase)||state?.deal?.status==='live'||state?.chase?.phase==='live'||inAir||driving&&motion?110:
          motion||close?145:state?.chase?.phase==='invite'?240:460;
        schedule(errors?Math.min(2200,100*2**Math.min(5,errors-1)):pending.length||kick?0:
          (state?.peers.length||state?.deal?.status==='live'||['grid','live'].includes(state?.duel?.phase))?Math.max(16,interval-(Date.now()-t)):1100);
        kick=false;
      }
    }
  }
  // A driver can get out and back into the same model during one slow
  // request. Keep that edge even when both state sends are coalesced.
  let driving=false,driveStart=0;
  function trackSeat(){
    const atWheel=player.car>=0&&!player.inside&&!player.ride;
    if(atWheel&&!driving){driveStart=nextSample();viewTarget=undefined;viewEdge=-Infinity}
    driving=atWheel;
  }
  function send(update={}){
    if(!room)return false;
    trackSeat();
    if(Object.keys(update).length){
      // Pose is sampled at dispatch. Commands keep their tap order and their
      // own immutable payload (including the selected car and recipients).
      const json=JSON.stringify(update),last=pending.at(-1);
      if(last?.json===json)return true;
      const d=update.duel,prev=last?.value.duel;
      const replace=last&&!last.sent&&(update.say&&last.value.say||
        d&&['tune','bots'].includes(d.action)&&prev?.action===d.action&&prev.id===d.id&&prev.stage===d.stage);
      if(replace)pending.pop();
      if(pending.length>=48){toast('Много действий в очереди. Подожди немного');return false}
      pending.push({value:JSON.parse(json),json,id:nextSample()});
    }
    if(busy){
      kick=true;
      const now=Date.now();
      if(state?.peers.length&&player.car>=0&&player.speed&&!player.ride&&!player.inside&&!document.hidden&&
         probes<2&&now-lastProbe>170&&!fast?.complete()){
        lastProbe=now;movingUntil=now+640;sample(serial);
      }
    }else schedule(0);
    return true;
  }
  // Keep one urgent slot beyond the regular poll window. The backup
  // carries a fresh position, never a replayed action or an old sequence.
  let lastImpactPulse=-Infinity,lastBrakePulse=-Infinity,braking=false,retryPulse;
  function priority(hit,camera){
    if(!room||!state?.peers.length||!player.passengers?.length||player.ride||player.car<0||document.hidden)return;
    const now=Date.now(),run=serial,vehicle=state.vehicle;
    if(hit&&now-lastImpactPulse<165)return;
    if(hit)lastImpactPulse=now;
    movingUntil=now+640;
    if(fast?.size){
      const publish=()=>fast.frame(player,nextSample,hit?'impact':true);
      if(camera){
        // Bind an impact to this frame's obstruction, before rendering.
        // If the scene is skipped, still send in this event loop turn.
        camera.publishDrive=publish;
        Promise.resolve().then(()=>{
          if(camera.publishDrive!==publish)return;
          camera.publishDrive=null;
          if(run===serial&&state?.vehicle===vehicle)publish();
        });
      }else publish();
    }
    // Coalesce HTTP bursts only. A quick pedal release or second press
    // still changes what the passenger should extrapolate this frame.
    if(!hit&&now-lastBrakePulse<160)return;
    if(!hit)lastBrakePulse=now;
    if(busy&&probes<6){lastProbe=now;sample(run)}
    send();
    clearTimeout(retryPulse);
    retryPulse=setTimeout(()=>{
      if(run!==serial||!room||document.hidden||player.ride||player.car<0||
         state?.vehicle!==vehicle||!player.passengers?.length)return;
      if(probes<6&&Date.now()-Math.max(lastProbe,lastSend)>=77){
        lastProbe=Date.now();sample(run);
      }
    },89);
  }
  let lastPhysics=-Infinity,viewEdge=-Infinity,viewTarget;
  function impact(camera){lastPhysics=performance.now();priority(true,camera)}
  function publishDrive(){
    if(player.car<0||player.ride||!player.passengers?.length||!room||document.hidden)return;
    if(fast?.size)fast.frame(player,nextSample);
    const next=player.cabView,now=Date.now();
    // Send a sharp occlusion change on the first frame where the driver's
    // camera saw it, even during a server handover. Leave the brake slot free.
    if(next!=null&&viewTarget!=null&&now-viewEdge>160&&probes<5&&
       (Math.abs((next>>8)-(viewTarget>>8))>95||Math.abs((next&255)-(viewTarget&255))>95)&&
       !fast?.complete(255)){
      lastProbe=viewEdge=now;sample(serial);
    }
    viewTarget=next;
  }
  function afterDrive(camera){
    lastPhysics=performance.now();
    const active=!!player.driveCue?.[0];
    if(active!==braking&&Math.abs(player.speed)>1)priority(false);
    braking=active;
    // Brake edges bypass rendering. For ordinary movement send
    // this frame's obstruction hint before drawing any GPU commands.
    if(camera)camera.publishDrive=publishDrive;
    else publishDrive();
  }
  async function enter(invite,friend,ref,village=false){
    if(!cloud.ready||room||busy)return;
    const run=++serial,t=Date.now();
    busy=true;
    try{
      const r=await cloud.api(invite||friend?'tripJoin':'tripOpen',{invite,friend,ref,social:true,village,pose:pose()});
      if(run!==serial)return;
      accept(r,t);schedule(kick||pending.length?0:500);kick=false;return r;
    }finally{if(run===serial)busy=false}
  }
  async function forget(source){
    const v=source||remembered();if(!v||room)return;
    sequence=Math.max(sequence,v.seq||0);
    await cloud.api('tripLeave',{room:v.room,seat:v.seat,seq:nextSample()});
    remember();
  }
  function leave(){
    const seat=state?.me||savedSeat;
    const old=cancel();if(!old)return;
    const packet={room:old,seat,seq:nextSample()};
    return cloud.api('tripLeave',packet,true).catch(()=>cloud.api('tripLeave',packet,true)).catch(()=>toast('Проверь связь · выход ещё не подтверждён'));
  }
  let prevDrive,liveRates;
  function observe(dt){
    if(!room||player.car<0||player.inside||player.ride||player.lift>.07||document.hidden){prevDrive=liveRates=null;return}
    const {a,speed,car}=player,last=prevDrive,at=performance.now(),span=(at-last?.at)*.001;
    prevDrive={a,speed,car,at,dt};liveRates=null;
    if(!last||car!==last.car||!(span>=.006&&span<.12&&dt>0&&Math.abs(span-dt)<.04))return;
    const omega=Math.atan2(Math.sin(a-last.a),Math.cos(a-last.a))/span,thrust=(speed-last.speed)/span;
    if(!(Math.abs(omega)<=2.4&&Math.abs(thrust)<=12.5))return;
    prevDrive.omega=omega;prevDrive.thrust=thrust;
    const r=Math.abs(omega-last.omega)<.3?(omega+last.omega)*.5:omega;
    const acc=Math.abs(thrust-last.thrust)<2?(thrust+last.thrust)*.5:thrust;
    liveRates=[Math.round(r*1000)/1000,Math.round(acc*100)/100];
  }
  // A short redundant history bridges reordered polls and lost packets.
  // Every point is from the actual drive, before any passenger prediction.
  const ridePath=[];
  function traceCar(){
    if(!player.passengers?.length||player.car<0||player.ride||player.inside||player.duelling||document.hidden){
      ridePath.length=0;return;
    }
    const {x,z,a,speed,sway,turn,wheelAngle,lift}=player;
    const now=Date.now(),last=ridePath.at(-1);
    if(last&&(last.vehicle!==state?.vehicle||now<last.at||now-last.at>600||
      Math.hypot(last.point[0]-x,last.point[1]-z)>2+(now-last.at)*.055))ridePath.length=0;
    if(ridePath.length&&now-last.at<68)return;
    const point=[x,z,Math.atan2(Math.sin(a),Math.cos(a)),speed,sway,turn,wheelAngle,lift]
      .map(n=>Math.round((n||0)*1000)/1000);
    ridePath.push({at:now,vehicle:state?.vehicle,point});
    if(ridePath.length>9)ridePath.shift();
  }
  function sendRates(p){
    trackSeat();if(driving)p.driveStart=driveStart;
    if(p.car>=0&&!p.ride&&!p.inside&&!player.duelling&&player.passengers?.length){
      const b=player.chassis,scene=cabinScene?.(),impact=scene?.impact;
      p.cabin=[player.turn,player.wheelAngle,scene?.heave,b?.pitch??player.roadPitch,b?.roll??player.roadRoll,
        b?.nod,b?.lean,player.dip,player.bank,player.pitchKick,+!!player.drifting,+!!player.hover,
        player.wanted,player.hour??12,scene?.throttle,impact?.at,impact?.force,impact?.type]
        .map(v=>Number.isFinite(v)?Math.round(v*1000)/1000:0);
      if(Number.isFinite(scene?.tail)&&Number.isFinite(scene?.van))p.cabin.push(scene.tail,scene.van);
      if(player.driveCue){
        p.driveCue=player.driveCue;
        // HTTP can sample the car between two GPU frames. Do not shift
        // the order of commands or reuse the age after a long suspension.
        const lag=Math.round(performance.now()-lastPhysics);
        if(lag>0&&lag<=75)p.frameLag=lag;
      }
      if(scene)p.street=scene.street;
      if(ridePath.length&&ridePath.at(-1).vehicle===state?.vehicle){
        p.ridePath=ridePath.filter(q=>p.seq-q.at>=18&&p.seq-q.at<=900).map(q=>[p.seq-q.at,...q.point]);
      }
    }
    if(p.car>=0&&!p.ride&&!p.inside&&state?.vehicle)p.vehicle=state.vehicle;
    if(delays.length&&p.car>=0&&!p.ride&&!p.inside)p.clock=Math.round(meanClock);
    if(liveRates&&p.car===prevDrive.car&&performance.now()-prevDrive.at<120&&!p.ride&&!p.inside){
      p.rates=liveRates;
      // The driver moved after trip.frame(). Keep the signed pose and
      // angular velocity from the same physics step even on a 15 FPS phone.
      const yaw=player.yawRate;
      if(Number.isFinite(yaw)&&Math.abs(yaw)<2.4&&!player.handbrake&&Math.abs(player.spin||0)<.05&&!player.hover&&!(player.lift>.07)){
        const g=(player.speed-prevDrive.speed)/prevDrive.dt;
        p.rates=[Math.round(yaw*1000)/1000,Math.abs(g)<12.5?Math.round(g*100)/100:liveRates[1]];
      }
    }
  }
  // Pair each remote measurement with our position at the same instant.
  // Comparing it to where we are *now* lets two clients spend the same
  // stretch of road during one round trip.
  const trail=[];
  function recordPosition(now){
    const {x,z,car,inside,ride}=player,last=trail.at(-1);
    if(last&&(last.car!==car||inside||ride||now-last.t>400||
      Math.hypot(x-last.x,z-last.z)>2.5+.06*(now-last.t)))trail.length=0;
    if(!trail.length||now-last.t>=10){
      const since=trail.length&&Math.hypot(x-last.x,z-last.z)>.0004*(now-last.t)?last.since:now;
      trail.push({x,z,car,t:now,since});
    }
    while(now-trail[0].t>2250)trail.shift();
  }
  function pastPosition(t){
    let i=trail.length-1;
    while(i>0&&trail[i-1].t>t)i--;
    const b=trail[i];
    if(!i||t>=b.t)return b;
    const a=trail[i-1],k=(t-a.t)/(b.t-a.t);
    return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,t,since:a.since};
  }
  // For crossing paths the place where the two rays meet is independent
  // of upload delay. Reserve space just before it only for converging
  // arrivals. A turn away or a different crossing time releases it.
  function crossing(u){
    const a=player.a,b=u.to.a,car=u.car>=0;
    const dot=Math.cos(b-a),cross=Math.sin(b-a);
    if(dot>.67||Math.abs(cross)<.19||u.v<0)return;
    const zone=u.junction,now=performance.now();
    const contact=zone&&!car&&Math.hypot(player.x-u.to.x,player.z-u.to.z)<.7;
    if(zone&&(contact||now<zone.until&&(u.to.run||u.here))&&Math.cos(a-zone.a)>.988&&Math.cos(b-zone.b)>.988&&
       Math.abs((player.x-zone.x)*zone.nz-(player.z-zone.z)*zone.nx)<.5&&
       (u.to.x-zone.x)*zone.gx+(u.to.z-zone.z)*zone.gz<0)return zone;
    const nx=Math.cos(a),nz=Math.sin(a),gx=Math.cos(b),gz=Math.sin(b);
    const dx=u.to.x-player.x,dz=u.to.z-player.z;
    const ahead=(dx*gz-dz*gx)/cross,other=(dx*nz-dz*nx)/cross;
    if(ahead<0||other<0||ahead>(car?12:6)||other>(car?32:18))return;
    const here=u.here||pastPosition(u.time-u.captureAge*1000);
    const past=ahead+(player.x-here.x)*nx+(player.z-here.z)*nz;
    const speed=Math.max(0,player.speed||0);
    if(speed<.25||!u.here&&!u.to.run||Math.abs(past/speed-other/u.v)>(car?.49:.41)&&
       Math.abs(past-other)>(car?2:.98))return;
    const tangent=Math.sqrt((1+dot)/(1-dot));
    const x=player.x+ahead*nx,z=player.z+ahead*nz;
    return u.junction={a,b,x,z,nx,nz,gx,gz,tangent,at:x*nx+z*nz,
      until:now+Math.min(2200,(car?250:680)+u.captureAge*1100+ahead/speed*1000)};
  }
  // The driver owns the trajectory. A passenger has no independent body
  // or controls, so reconcile in velocity space, preserving inertia across
  // packets and transport changes. Only true pose resets discard the filter.
  function followDriver(u,dt,x,z,a,speed,yaw,slow){
    const {sin,cos,exp,abs,min,max,hypot,atan2}=Math;
    const clamp=(x,m)=>min(m,max(-m,x));
    const c=u.cabinMotion??={vx:u.speed*cos(u.a),vz:u.speed*sin(u.a),speed:u.speed,omega:0};
    c.late=slow;
    if(u.stale){c.vx=c.vz=c.speed=c.omega=u.speed=0;return}
    if(!dt)return;
    const stationary=!u.to.run&&abs(u.v)<.15;
    const hit=u.cabin?.[15]||0;
    const newHit=hit&&hit!==c.impact&&abs(u.to.at-hit)<1600;
    const sudden=(abs(c.speed)>abs(u.v)+2.8&&abs(u.v)<abs(c.speed)*.75)||
      newHit&&c.speed*u.v<=0&&abs(c.speed-u.v)>1.1;
    const hardHit=u.quick&&u.strikeSeq&&u.strikeSeq!==c.strikeSeq;
    if(hardHit)c.strikeSeq=u.strikeSeq;
    const collision=!!(hardHit||sudden&&(newHit||!u.driveCue?.[0]&&(u.quick||abs(c.speed-u.v)>6)));
    if(hit)c.impact=hit;
    if(collision){
      // The signed sample already contains the rebound. Applying a second
      // soft deceleration would drive the passenger through the obstacle.
      c.speed=u.v;c.vx=cos(a)*u.v-sin(a)*u.sway;c.vz=sin(a)*u.v+cos(a)*u.sway;
      c.brake=.22;
    }
    c.brake=max(0,(c.brake||0)-dt);
    const nx=cos(a),nz=sin(a);
    const vx=nx*speed-nz*u.sway,vz=nz*speed+nx*u.sway;
    if(u.rejoined&&performance.now()-u.rejoined<135){
      u.x=x-vx*dt;u.z=z-vz*dt;u.a=a;c.vx=vx;c.vz=vz;c.speed=speed;c.omega=yaw;
    }
    const dx=x-u.x,dz=z-u.z,ex=dx-vx*dt,ez=dz-vz*dt;
    const gap=hypot(ex,ez);
    // If a long dropped frame hid a wall strike, don't keep sliding
    // beyond the point of impact for a second. Keep the last metre soft.
    if(collision&&!stationary&&gap>1.75){
      const overrun=-(ex*nx+ez*nz)*Math.sign(c.incoming||1);
      if(overrun>1.5){
        const step=min(1-1.15/gap,dt*4/gap);
        u.x+=ex*step;u.z+=ez*step;
        u.sweepFrom={x:u.x,z:u.z,a:u.a};
      }
    }
    if(abs(speed)>2)c.incoming=speed;
    const gain=u.quick?10:6.4+2.6*slow;
    const catchup=gap>6?min(26,gap*1.8):3.8+abs(speed)*.35+5.2*slow;
    const w=min(gain,catchup/(gap||1));
    const close=c.brake?min(1,7/(gap*w||1),1.15/(gap||1)):1;
    const tx=vx+ex*w*close,tz=vz+ez*w*close;
    const k=1-exp(-dt*(u.quick?24:16+4*slow));
    const dv=hypot(tx-c.vx,tz-c.vz);
    const factor=min(k,dt*(24+min(68,gap*9+21*slow))/(dv||1));
    c.vx+=(tx-c.vx)*factor;c.vz+=(tz-c.vz)*factor;
    // A fresh position after a dropout is not a burst of acceleration.
    const pace=hypot(c.vx,c.vz),cap=max(5,hypot(speed,u.sway)*1.18+1.6);
    if(pace>cap&&abs(speed)>3&&!collision&&(u.rejoined||u.driveCue&&!u.catchup)){c.vx*=cap/pace;c.vz*=cap/pace}
    // Once both wheels and pedal are at rest, the residual correction
    // after an unobserved crash must never look like a second launch.
    const settleRate=min(8,.28/dt);
    if(stationary&&pace>settleRate){c.vx*=settleRate/pace;c.vz*=settleRate/pace}
    const along=c.vx*nx+c.vz*nz;
    if(speed*(along-speed*.1)<0&&abs(speed)>3&&gap<10&&speed*c.speed>0){
      c.vx+=nx*(speed*.1-along);c.vz+=nz*(speed*.1-along);
    }
    // A late RTC correction at the end of a confirmed pedal stop used
    // to accelerate a live camera past the car, then pull it backwards.
    if(!collision&&u.driveCue?.[0]&&u.accel*u.v<0&&abs(u.accel)>7&&
       abs(u.turnRate)<.18&&abs(u.slide)<.5&&abs(u.v)<12){
      const dir=Math.sign(u.v),ux=cos(u.to.a),uz=sin(u.to.a);
      const left=dir*((u.to.x-u.x)*ux+(u.to.z-u.z)*uz)+u.v*u.v/(2*abs(u.accel));
      const limit=max(0,Math.sqrt(max(0,36*left+324*dt*dt))-18*dt);
      const extra=dir*(ux*c.vx+uz*c.vz)-limit;
      if(extra>0){c.vx-=dir*extra*ux;c.vz-=dir*extra*uz}
    }
    if(stationary&&hypot(dx,dz)<.012&&hypot(c.vx,c.vz)<.24){
      c.vx=c.vz=0;u.x=x;u.z=z;
    }else{
      u.x+=c.vx*dt;u.z+=c.vz*dt;
    }
    const offset=atan2(sin(a-u.a),cos(a-u.a));
    const target=clamp(yaw+(offset-yaw*dt)*(u.quick||u.driveCue?12:8),2.65);
    const reversing=target*c.omega<0||u.driveCue&&abs(offset)>.095;
    c.omega+=clamp((target-c.omega)*k,dt*(reversing?26:14));
    u.a+=c.omega*dt;
    c.speed+=clamp((speed-c.speed)*(1-exp(-dt*18)),dt*21);
    if(stationary&&abs(c.speed)<.12)c.speed=0;
    u.speed=c.speed;u.travelSpeed=abs(c.speed);
    const steer=abs(c.speed)>.6?atan2(2.55*c.omega*Math.sign(c.speed),abs(c.speed)):0;
    const packet=u.cabin,swivel=1-exp(-dt*20);
    const wheel=u.directWheel??packet?.[1]??clamp(steer,.58);
    const turn=u.directTurn??packet?.[0]??clamp(steer/.475,1);
    c.wheel=(c.wheel??wheel)+(wheel-(c.wheel??wheel))*swivel;
    c.turn=(c.turn??turn)+(turn-(c.turn??turn))*swivel;
    u.wheelAngle=c.wheel;u.turn=c.turn;
    if(packet){
      u.drifting=!!packet[10];u.hover=!!packet[11];u.wanted=packet[12];u.hour=packet[13];
      u.throttle=u.directThrottle??packet[14];
      const pose=c.body??=packet.slice(2,10);
      const ease=1-exp(-dt*15);
      for(let i=0;i<pose.length;i++)pose[i]+=(packet[i+2]-pose[i])*ease;
      [u.heave,u.roadPitch,u.roadRoll,u.nod,u.lean,u.dip,u.bank,u.pitchKick]=pose;
    }
  }
  let raceTrace,traceStart,traceReset;
  function raceSamples(){
    const d=state?.duel;
    if(!track||!player.duelling||player.car<0||d?.phase!=='live'||!d.meters||d.finish?.[state.me]){
      raceTrace=null;return;
    }
    const reset=d.recovery?.[state.me]||0;
    if(!raceTrace||traceStart!==d.start||traceReset!==reset){
      traceStart=d.start;traceReset=reset;
      raceTrace=window.RaceSpec.driveTrace();
    }
    if(Date.now()+offset>=Math.max(d.start,reset+track.freeze))return raceTrace;
  }
  function frame(dt){
    if(track)raceSamples()?.record(performance.now(),player);
    observe(dt);traceCar();
    const cab=player.passengers?.length&&player.car>=0;
    if(!cab)braking=false;
    if(fast?.size&&(!cab||performance.now()-lastPhysics>110))fast.frame(player,nextSample);
    const list=[...view.values()];
    if(list.length)recordPosition(performance.now());else trail.length=0;
    for(const u of list){
      if(u.bump&&(u.bump.age+=dt)>1)delete u.bump;
      u.sweepFrom={x:u.x,z:u.z,a:u.a,ix:u.ix,iz:u.iz};
      if(u.hit&&(u.hit.age+=dt)>(u.hit.fall?3.35:.84))delete u.hit;
      // Arrival age and transit latency are different clocks. An 800 ms
      // round trip is common on mobile. A late *new* pose must still move.
      const elapsed=Math.max(0,(performance.now()-u.time)*.001);
      u.sampleAge=u.captureAge+elapsed;
      if(player.ride===u.pid)u.rideSilence=elapsed;
      if(u.recovering)u.recovering=Math.max(0,u.recovering-dt);
      const gap=u.cadence;
      if(!u.quick&&!u.ride&&!player.ride&&!u.inside&&!player.inside&&
         (player.car>=0)===(u.car>=0)&&u.captureAge+elapsed>.12){
        u.here??=pastPosition(u.time-u.captureAge*1000);
        // Once the other screen confirms a parked friend after we moved,
        // use their actual footprint. No invisible wall at the halfway point.
        if(!u.to.run&&u.here.t-u.here.since>145&&
           performance.now()-u.lastMoving>Math.min(2250,500+u.captureAge*2100))u.here=null;
      }else u.here=null;
      u.crossing=!u.quick&&!u.ride&&!player.ride&&!u.inside&&!player.inside&&
        (player.car>=0)===(u.car>=0)?crossing(u):null;
      // A passenger is attached to a driver, with no independent pulse.
      // Coast briefly, then keep a stopped body solid through short drops.
      // Long disconnects are hidden from the world while the roster recovers.
      u.stale=absence(u)>(u.ride?5000:4500);
      // Reset is a server placement, never a 40-metre drive through traffic.
      // Discard the pre-reset sweep even if an older pulse arrives afterwards.
      const race=track&&player.duelling&&state?.duel;
      const stamp=race?.recovery?.[u.pid],slot=race?.restarts?.[u.pid];
      if(stamp&&slot&&u.car===race.grid[u.pid]?.[3]&&race.phase==='live'){
        u.reset=stamp;
        const age=Date.now()+offset-stamp;
        if(age<track.freeze||age<track.freeze+1200&&u.to.at<stamp+track.freeze){
          [u.x,u.z,u.a]=slot;
          u.sweepFrom={x:u.x,z:u.z,a:u.a};
          u.here=u.crossing=u.together=null;
          u.speed=u.sway=u.travelSpeed=u.lift=0;u.run=false;
          continue;
        }
      }
      const steady=u.steady||0;
      const horizon=Math.min(1.85,Math.max(.48+.44*steady,gap*1.7+.12,u.arrival*1.18));
      const coast=Math.min(1,Math.max(0,(elapsed-horizon)/.29));
      const moving=u.stale?0:1-coast;
      u.speed=u.v*moving;u.sway=u.slide*moving;
      u.travelSpeed=(u.to.travelSpeed||0)*moving;
      u.run=!!u.to.run&&moving>.1;
      const follow=u.car>=0?(!u.quick&&u.v*(u.accel||0)<0&&Math.abs(u.accel)>2.5?24:10):17;
      const k=1-Math.exp(-dt*follow);
      if(u.roomPos){u.ix+=(u.roomPos[0]-u.ix)*k;u.iz+=(u.roomPos[1]-u.iz)*k}
      if(u.cafe&&!u.cafe.table){
        u.ix+=(u.cafe.ix-u.ix)*k;u.iz+=(u.cafe.iz-u.iz)*k;
      }
      // Project from capture time, removing server processing, not from
      // the time the last HTTP response happened to paint. Blend corrections
      // on top of velocity, so new packets never restart an easing animation.
      const age=u.captureAge;
      let lead=u.inside||u.hit||u.ride||u.to.action==='dance'||!u.to.run?0:
        Math.min(u.car>=0?1.9:.83+1.48*steady,Math.min(u.car>=0?1.4:.62+.78*steady,age)+Math.min(horizon,elapsed));
      // Keep a small reserve on very delayed connections. This reduces
      // overshoot before a braking packet reaches the passenger.
      let slow=player.ride===u.pid&&!u.quick?Math.min(1,Math.max(0,(age-.25)*2.3)):0;
      if(u.cabinMotion&&!u.quick)slow+=((u.cabinMotion.late??slow)-slow)*Math.exp(-dt*3);
      // Avoid spending an entire frame of predicted travel at the nose
      // of the car while the driver's brake cue is in flight.
      const riding=player.ride===u.pid&&!u.quick&&u.driveCue;
      const reserve=riding?Math.min(age<.16&&u.accel*u.v>0?.004:.012,dt*.45):0;
      if(riding&&lead)lead+=Math.min(.075,(u.to.frameLag||0)*.001);
      // On a stable mobile path the packet age is already compensated.
      // Reserve a full brake margin only as latency grows or steering changes.
      const steadyCab=u.driveCue&&u.to.run&&!u.driveCue[0]&&Math.abs(u.turnRate)<.75&&Math.abs(u.slide)<1;
      const margin=steadyCab?.029+.061*Math.min(1,Math.max(0,(lead-.56)/.24)):.09;
      lead=Math.max(0,lead-margin*slow-reserve);
      const da=u.car>=0?(u.turnRate||0)*Math.min(.36+Math.min(.91,network*.00156),lead,0.5/Math.max(.001,Math.abs(u.turnRate||0))):0;
      let a=u.to.a+da;
      const mid=u.to.a+da*.5,sinc=Math.abs(da)<.001?1:Math.sin(da*.5)/(da*.5);
      // A velocity step at impact is not full throttle for another 600 ms.
      const acc=u.recovering&&u.accel*u.v>0&&Math.abs(u.accel)>6?0:u.accel||0;
      const h=Math.min(lead,acc*u.v<0?Math.abs(u.v/acc):0.6);
      const dist=(u.v*lead+acc*h*(lead-.5*h))*sinc;
      let x=u.to.x+dist*Math.cos(mid)-lead*u.slide*Math.sin(mid);
      let z=u.to.z+dist*Math.sin(mid)+lead*u.slide*Math.cos(mid);
      if(u.road&&track&&u.v>0&&lead>.09){
        // Use the bend, not the tangent, when the next packet is on the
        // far side of a hairpin. Preserve the driver's lateral position.
        const m=u.road.m+u.v*lead+acc*h*(lead-.5*h);
        const [cx,cz]=track.at(m),[ax,az]=track.at(m-1.4),[bx,bz]=track.at(m+1.4);
        const heading=Math.atan2(bz-az,bx-ax),mix=Math.min(1,(lead-.09)*3.8);
        a+=Math.atan2(Math.sin(heading-a),Math.cos(heading-a))*mix;
        x+=(cx-Math.sin(heading)*u.road.side-x)*mix;
        z+=(cz+Math.cos(heading)*u.road.side-z)*mix;
      }
      // Predicted metres are speculative. Stop the forecast at the first
      // shoulder contact rather than continuing the remote sprint through
      // the local body while we wait for their braking packet.
      const zone=u.crossing;
      let braking=false;
      if(zone&&u.car<0&&lead&&Math.abs((player.footY||0)-(u.footY||0))<1.45){
        const extra=(x-zone.x)*zone.gx+(z-zone.z)*zone.gz+.23*Math.hypot(1,zone.tangent);
        if(extra>0){x-=extra*zone.gx;z-=extra*zone.gz;braking=true}
      }
      let contact=false;
      if(lead&&u.car<0&&player.car<0&&!player.ride&&!player.inside&&
         !player.hit&&!player.climb&&player.action!=='dance'&&
         Math.abs((player.footY||0)-(u.footY||0))<1.45){
        const vx=x-u.to.x,vz=z-u.to.z,ox=player.x-u.to.x,oz=player.z-u.to.z;
        const len=Math.hypot(vx,vz);
        if(len>.001){
          const along=(ox*vx+oz*vz)/len,side=(ox*vz-oz*vx)/len;
          if(along>0&&Math.abs(side)<.49){
            const stop=Math.max(0,along-Math.sqrt(.49*.49-side*side));
            if(stop<len){
              x=u.to.x+vx*(stop/len);z=u.to.z+vz*(stop/len);
              contact=true;
            }
          }
        }
      }
      u.shoulderStop=contact||braking;
      const ex=x-u.x,ez=z-u.z;
      const distance=Math.hypot(ex,ez);
      let cap=(u.car>=0?Math.max(12,1.55*Math.abs(u.v)+5):Math.max(7,Math.abs(u.v)*1.7))+
        (u.catchup>performance.now()?Math.min(36,2.8*distance):0);
      // After brushing shoulders a direction change can arrive behind
      // a stop. Don't spend the entire catch-up allowance on that turn.
      if(!u.quick&&u.car<0&&player.car<0&&!u.inside&&!player.inside&&!u.ride&&!player.ride){
        const rx=u.x-player.x,rz=u.z-player.z;
        if(Math.hypot(rx,rz)<.8&&(contact||u.bump||player.bump))u.parting=2.85;
        if(u.parting>0){
          u.parting-=dt;
          if(!contact&&!braking&&rx*ex+rz*ez>=0)cap=Math.min(cap,Math.max(5,Math.abs(u.speed)*1.68));
        }
      }
      const predict=lead&&!contact&&!braking&&elapsed<horizon?Math.max(steady,u.car<0?.5:1)*dt*(1-k):0;
      const vp=u.speed+acc*h*moving;
      let dx=ex*k+predict*vp*Math.cos(a),dz=ez*k+predict*vp*Math.sin(a);
      const along=dx*Math.cos(a)+dz*Math.sin(a);
      if(!contact&&!braking&&(steady||u.road||!u.quick&&u.to.rates&&vp*u.v>0&&u.v*acc<0)&&along*u.speed<0&&distance<Math.abs(u.v)*.65){
        const blocked=along-vp*dt*0.08;dx-=blocked*Math.cos(a);dz-=blocked*Math.sin(a);
      }
      // In convoy a late reply used to add up to 36 m/s for one frame,
      // pushing both bumpers back into the solver. Follow the measured
      // velocity and damp only the residual, retaining it across replies.
      if(!u.quick&&u.car>=0&&player.car>=0&&!player.ride&&!u.ride&&!u.inside&&!player.inside&&
         !u.stale&&dt>0&&elapsed<horizon&&lead&&!u.crossing&&
         (u.together||Math.abs(vp-player.speed)<6.5||vp>0&&player.speed>0&&
           (u.x-player.x)*Math.cos(a)+(u.z-player.z)*Math.sin(a)>0)&&
         Math.cos(player.a-a)>.65&&Math.hypot(u.x-player.x,u.z-player.z)<(u.together?29:22)){
        const vx=vp*Math.cos(a)-u.sway*Math.sin(a),vz=vp*Math.sin(a)+u.sway*Math.cos(a);
        const rx=ex-vx*dt,rz=ez-vz*dt;
        const factor=Math.min(5.4,(3.2+Math.abs(vp)*.42)/(Math.hypot(rx,rz)||1));
        const prev=u.together,weight=1-Math.exp(-dt*15);
        const cx=prev?prev.x+(rx*factor-prev.x)*weight:rx*factor*weight;
        const cz=prev?prev.z+(rz*factor-prev.z)*weight:rz*factor*weight;
        u.together={x:cx,z:cz};
        u.speed=vp;
        dx=(vx+cx)*dt;dz=(vz+cz)*dt;
        const along=dx*Math.cos(a)+dz*Math.sin(a);
        // A late braking sample can put the target just behind the drawn
        // car. Let it roll slowly until the measurement catches up.
        const crawl=vp*dt*.22;
        if((along-crawl)*vp<0&&Math.abs(vp)>1.5&&distance<Math.abs(vp)*.7){
          dx+=(crawl-along)*Math.cos(a);dz+=(crawl-along)*Math.sin(a);
        }
      }else u.together=null;
      const blend=u.stale?0:Math.min(1,dt*cap/(Math.hypot(dx,dz)||1));
      if(player.ride===u.pid&&u.car>=0&&!u.ride&&!u.inside){
        followDriver(u,dt,x,z,a,vp,lead?(u.turnRate||0)*moving:0,slow);
      }else{
        u.cabinMotion=null;
        u.x+=dx*blend;u.z+=dz*blend;
        u.a+=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a))*(u.road?1-Math.exp(-dt*28):k)+(u.car<0||u.road?0:predict*(u.turnRate||0));
      }
      if(u.to.walk){
        const [height,lift]=u.to.walk;
        const falling=height<u.footY;
        u.footY+=(height-u.footY)*k;u.lift+=(lift-u.lift)*k;
        u.supportY=u.footY-u.lift;
        const weight=Math.min(1,u.lift*4);
        u.jumpPose=u.action==='jump'||weight>.03?{crouch:0,land:0,up:falling?0:weight,fall:falling?weight:0}:null;
      }else if(u.lift!=null){
        const flight=u.to.flight;
        u.lift+=((flight?.[0]||0)-u.lift)*k;
        if(flight){
          u.flightPitch+=(flight[1]-u.flightPitch)*k;
          u.flightRoll+=(flight[2]-u.flightRoll)*k;
        }else if(u.lift<.009)u.lift=0;
      }
    }
    // The room's seat order is the same on every screen, including after escape.
    const g=state?.chase;
    player.passengers=null;
    const bySeat=new Map();
    const passenger=(pid,u)=>{
      if(!u.ride)return;
      const driver=u.ride===state?.me?player:view.get(u.ride);
      if(!driver||driver.car<0||driver.ride||driver.inside)return;
      if(u.rideVehicle&&driver.vehicle&&u.rideVehicle!==driver.vehicle)return;
      // Passenger position is derived from the driver's current frame,
      // not a second independent stream that is one trip behind.
      if(u!==player){
        u.x=driver.x;u.z=driver.z;u.a=driver.a;
        u.speed=driver.speed;u.lift=driver.lift||0;
      }
      if(!bySeat.has(driver))bySeat.set(driver,[]);
      bySeat.get(driver).push({pid,look:u.look,hero:u.hero});
    };
    if(state)passenger(state.me,player);
    for(const u of list){u.passengers=null;passenger(u.pid,u)}
    for(const [driver,occupants] of bySeat)
      driver.passengers=occupants.sort((a,b)=>a.pid<b.pid?-1:a.pid===b.pid?0:1);
    const d=state?.duel;
    if(d?.mode==='Nav'&&['grid','live'].includes(d.phase)){
      const driver=d.lead===state.me?player:view.get(d.lead);
      const nav=d.mate===state.me?player:view.get(d.mate);
      if(driver&&nav)driver.passengers=[{pid:d.mate,look:nav.look,hero:nav.hero}];
    }
    if(g&&(g.phase==='live'||g.phase==='escape')){
      const find=id=>id===state.me?player:view.get(id);
      const driver=find(g.driver);
      if(driver?.car===0)driver.passengers=g.members.slice(1).filter(id=>!g.escorts?.includes(id)).map(id=>{
        const u=find(id);
        return u&&(g.phase==='live'||u.ride===g.driver)?{pid:id,look:u.look,hero:u.hero}:null;
      });
    }
    return list;
  }
  function link(yard=false){return state?.invite?window.KubachiTG.inviteLink((yard?'yard_':'trip_')+state.invite):''}
  function share(yard=false){
    if(!link())return;
    const url='https://t.me/share/url?'+new URLSearchParams({url:link(yard),text:state.deal?.status==='invite'?'Есть дело! «'+globalThis.KubachiDealRules.item(state.deal.key).title+'» · присоединяйся в Кубачи.':player.inside===22?'Мы у соседей за чаем в Кубачи. Заходи к нам!':player.inside===21?'Заходи в дом в Кубачи! Давай обустроим его вместе.':yard?'Жду в общем дворе в Кубачи! Будем строить дом, накроем стол и сыграем в домино.':state.duel?.phase==='invite'?(state.duel.mode==='Custom'?(state.duel.series?'Кубок «'+state.duel.cupName+'» · этапов '+state.duel.series.length:'Гонка по моей трассе «'+state.duel.custom.name+'»')+(state.duel.stake?' · взнос '+state.duel.stake+' ✦':'')+'. Встречаемся в Кубачи!':state.duel.mode==='Grand'?'Кубок Кубачи! Четыре трассы, на старт можно выйти на разных машинах. Жду на старте.':!state.duel.cop&&state.duel.mode&&state.duel.mode!=='race'?'Сыграем вместе в Кубачи? Жду тебя в игре!':state.duel.cop?'Погоня один на один в Кубачи. Кто кого?':'Гонка по Кубачи на Приорах. Встречаемся на старте!'):state.chase?.phase==='invite'?'«Чужие ключи» в Кубачи. Садись в красную семёрку, уходим от патруля вместе!':player.inside===10?'Заходи в Мархарай! Выпьем кофе вместе в Кубачи.':'Поехали в Кубачи! Встретимся на площади, найдём застёжку и станцуем лезгинку.'});
    if(window.Telegram?.WebApp?.openTelegramLink)window.Telegram.WebApp.openTelegramLink(url);
    else window.open(url,'_blank','noopener,noreferrer');
  }
  function sleep(){
    if(hiddenAt!=null)return;
    hiddenAt=Date.now();clearTimeout(timer);clearTimeout(probeTimer);
    fast?.suspend();if(room)remember();
  }
  function wake(){
    if(document.hidden)return;
    const paused=hiddenAt!=null;
    hiddenAt=null;
    if(!room)return;
    // Background WebViews can leave a fetch frozen long past its timeout.
    // Detach that generation. A retried command keeps the same actionSeq.
    if(paused||busy&&Date.now()-lastSend>1700){
      serial++;busy=kick=false;probes=0;
      if(paused)delays.length=0;
      for(const u of view.values())u.stale=true;
    }
    send();pump();
  }
  window.addEventListener('pagehide',sleep);
  document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());
  window.addEventListener('online',wake);
  window.addEventListener('pageshow',e=>{if(e.persisted)wake()});
  function toggleDirect(pid){
    if(!fast?.toggle(pid))return false;
    send();return true;
  }
  return {radioNow,linkState,impact,afterDrive,direct:pid=>fast?.status(pid)||'unavailable',toggleDirect,course:path=>track=path,now:()=>Date.now()+offset,enter,leave,frame,send,clock,songTime,link,share,resume,forget,remembered,get state(){return state},get pendingDeal(){return pending.find(e=>e.value.deal)?.value.deal},get waiting(){return errors>0&&linkState()!=='ok'}};
};
