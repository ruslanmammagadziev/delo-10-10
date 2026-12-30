// Optional, per-pair, per-visit transport. No microphone, media tracks,
// Telegram init data, chat, money, race outcomes or gameplay commands here.
// The game API is kept warm even when all peers have an open data channel.
window.KubachiDirect=function(cloud,toast,receive){
  if(typeof window.RTCPeerConnection!=='function'||!window.crypto?.getRandomValues)return;
  const peers=new Map(),invited=new Set();
  const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
  let room,me,roster=[],sent=0,lastActive=0;
  const fresh=(u,limit=900)=>u?.chan?.readyState==='open'&&performance.now()-u.good<limit&&u.delay<.4&&
    (limit>500||u.delay<=.165)&&(!u.seated||Date.now()-u.ack<Math.max(270,limit+u.delay*1000));
  function stop(u){
    clearTimeout(u.poll);clearTimeout(u.limit);clearTimeout(u.ice);
    if(u.done)u.done();
    if(u.chan){u.chan.onmessage=u.chan.onclose=u.chan.onopen=null;u.chan.close()}
    if(u.pc){u.pc.onconnectionstatechange=null;u.pc.close()}
    u.pc=u.chan=u.other=null;u.heard=-Infinity;
  }
  function clear(){
    for(const u of peers.values())stop(u);
    peers.clear();invited.clear();roster=[];room=me=null;
  }
  function suspend(){
    for(const u of peers.values()){stop(u);u.key=nonce();u.retry=0}
  }
  function toggle(pid){
    if(peers.has(pid)){stop(peers.get(pid));peers.delete(pid);return true}
    if(!roster.some(v=>v.pid===pid)||peers.size>=3)return false;
    peers.set(pid,{pid,key:nonce(),retry:0,failures:0});
    return true;
  }
  function status(pid){
    const u=peers.get(pid),v=roster.find(p=>p.pid===pid);
    if(!v)return 'unavailable';
    if(!u)return v.direct?'offer':'none';
    if(!v.direct)return 'request';
    return fresh(u)?'live':u.retry||u.chan?.readyState==='open'?'backup':'pairing';
  }
  function sync(r){
    if(room!==r.room||me!==r.me){clear();room=r.room;me=r.me}
    roster=r.peers;
    for(const [pid,u] of peers){
      const v=roster.find(p=>p.pid===pid);
      if(!v){stop(u);peers.delete(pid);continue}
      // Either player can end the link. Withdrawing consent also cancels
      // the other end's previous acceptance. A fresh request needs a new tap.
      if(u.accepted&&!v.direct){stop(u);peers.delete(pid);continue}
      if(!v.direct||document.hidden||r.now-Math.max(v.at,v.seenAt||0)>7000){
        if(u.pc){stop(u);u.key=nonce()}
        continue;
      }
      u.accepted=true;
      if(u.pc&&u.other!==v.direct)stop(u);
      if(!u.pc&&Date.now()>=u.retry)start(u,v.direct);
    }
    for(const v of roster)if(v.direct&&!peers.has(v.pid)&&!invited.has(v.pid)){
      invited.add(v.pid);
      toast(v.name+' предлагает прямую связь · '+(v.ride===me?'нажми на молнию':'открой «Вместе»'));
    }
  }
  function start(u,other){
    let pc;
    const current=()=>peers.get(u.pid)===u&&u.pc===pc&&u.other===other;
    function fail(){
      if(!current())return;
      stop(u);u.key=nonce();
      u.retry=Date.now()+Math.min(60000,7000*2**Math.min(u.failures++,4));
    }
    const offer=me<u.pid;
    const post={room,seat:me,peer:u.pid,key:u.key,other};
    u.other=other;u.retry=0;
    async function local(){
      if(pc.setConfiguration&&window.KubachiRelay){
        const relay=await window.KubachiRelay(cloud);
        if(!current())return;
        if(relay?.urls)try{pc.setConfiguration({iceServers:[{urls:'stun:stun.l.google.com:19302'},relay]})}catch{}
      }
      await pc.setLocalDescription(offer?await pc.createOffer():await pc.createAnswer());
      if(!current())return;
      if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
        u.done=()=>{clearTimeout(u.ice);pc.onicegatheringstatechange=null;u.done=null;resolve()};
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')u.done?.()};
        u.ice=setTimeout(u.done,2400);
      });
      return pc.localDescription?.sdp;
    }
    async function signal(sdp){
      if(!current())return;
      try{
        const r=await cloud.api('tripLink',{...post,sdp});
        if(!current())return;
        if(!r.allowed||!r.sdp){
          u.poll=setTimeout(()=>signal(r.allowed?undefined:sdp),650);return;
        }
        // No media negotiation. The channel id and direction are fixed.
        if(!/^m=application /m.test(r.sdp)||/^m=(?!application )/m.test(r.sdp))return fail();
        await pc.setRemoteDescription({type:offer?'answer':'offer',sdp:r.sdp});
        if(!offer&&current()){
          const answer=await local();
          if(current())await cloud.api('tripLink',{...post,sdp:answer});
        }
      }catch{fail()}
    }
    try{
      pc=u.pc=new window.RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      u.limit=setTimeout(fail,15000);
      pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')fail()};
      const c=u.chan=pc.createDataChannel('poses',{negotiated:true,id:0,ordered:false,maxRetransmits:0});
      c.onclose=fail;
      c.onopen=()=>{
        if(!current())return;
        clearTimeout(u.limit);u.failures=0;u.pingAt=-Infinity;u.opened=performance.now();
        u.heard=u.good=u.ack=-Infinity;u.last=0;u.delay=.03;
        u.rtts=[];u.applied=u.seatSeq=0;u.seated=false;u.priority=-Infinity;
      };
      c.onmessage=e=>{
        if(!current()||typeof e.data!=='string'||e.data.length>384||document.hidden)return;
        const now=performance.now();
        if(e.data==='?'){if(c.readyState==='open'&&c.bufferedAmount<1024)c.send('!');return}
        if(e.data==='!'){
          const rtt=now-u.pingAt;
          if(rtt>=0&&rtt<1400){
            u.heard=now;
            // One stalled frame on either device is not a new link delay.
            // Rebase immediately on a better path, require two slow probes
            // before extending the motion forecast.
            u.rtts.push(rtt*.0005);
            if(u.rtts.length>3)u.rtts.shift();
            const median=u.rtts.slice().sort((a,b)=>a-b)[u.rtts.length===3?1:0];
            u.delay=Math.min(.56,median,rtt*.0005,u.rtts.length===1?.105:1);
          }
          return;
        }
        // A brake edge may share a rendering frame with the preceding
        // datagram. Reserve a separate, bounded lane for that newer pose.
        if(now-u.last<8&&now-u.priority<18)return;
        let a;try{a=JSON.parse(e.data)}catch{return}
        if(!Array.isArray(a)||(a.length!==14&&a.length!==15&&a.length!==18&&a.length!==22&&a.length!==23)||!a.every(Number.isFinite))return;
        if(a.length>=18&&(a[14]&2)){
          if(now-u.priority<18)return;
          u.priority=now;
        }else if(now-u.last<8)return;
        u.last=now;u.heard=now;
        const used=receive(u.pid,a,u.delay);
        // Keep transport liveness independent from useful, ordered motion.
        // A queued or rejected packet must not switch off server sampling.
        if(used==='seat'&&a[0]>u.seatSeq){
          u.seatSeq=a[0];u.seated=true;u.good=now;
          if(a.length===15&&Number.isSafeInteger(a[14])&&a[14]<=Date.now()+20)
            u.ack=Math.max(u.ack,a[14]);
        }else if(used===true){
          u.applied=a[0];u.seated=false;u.good=now;
        }
      };
      if(offer)local().then(signal).catch(fail);else signal();
    }catch{
      if(pc)fail();
      else{u.retry=Date.now()+60000;u.other=null}
    }
  }
  let previousView,lastViewEdge=-Infinity;
  function frame(p,next,urgent=false){
    if(!peers.size||document.hidden)return;
    const now=performance.now();
    const paired=p.car>=0&&p.passengers?.length;
    const view=paired?p.cabView:undefined;
    const edge=previousView!=null&&view!=null&&now-lastViewEdge>90&&
      (Math.abs((view>>8)-(previousView>>8))>=96||Math.abs((view&255)-(previousView&255))>=96);
    if(!urgent&&now-sent<(edge?10:paired?28:46))return;
    if(p.speed||p.lift||p.action||p.run||p.ride)lastActive=now;
    if(!urgent&&!edge&&now-lastActive>550&&now-sent<220)return;
    if(edge)lastViewEdge=now;
    previousView=view;
    sent=now;
    const msg=JSON.stringify([next(),p.x,p.z,p.a,p.car,p.speed||0,p.sway||0,p.lift||0,
      p.flightPitch||0,p.flightRoll||0,p.footY||0,p.inside||0,p.ix||0,p.iz||0]);
    for(const u of peers.values()){
      const c=u.chan;
      if(c?.readyState!=='open')continue;
      if(now-Math.max(u.heard,u.opened)>5000){stop(u);u.retry=Date.now()+2000;u.key=nonce();continue}
      if(c.bufferedAmount>1024)continue;
      try{
        if(now-u.pingAt>1600){u.pingAt=now;c.send('?')}
        if(p.car>=0&&roster.some(v=>v.pid===u.pid&&v.ride===me)){
          const extra=[p.turn||0,p.wheelAngle||0,p.pedal||0].map(v=>Math.round(v*1000)/1000);
          if(p.driveCue){
            extra.push(...p.driveCue);
            if(Number.isInteger(p.cabView))extra.push(p.cabView);
          }
          // Passenger-only flags: priority, chase framing and impact.
          // Never send gameplay authority, wanted levels or damage here.
          const flags=(urgent?2:0)|(p.wanted?4:0)|(urgent==='impact'?8:0);
          c.send(msg.slice(0,-1)+','+flags+','+extra.join(',')+']');
        }else if(p.ride===u.pid&&u.applied){
          // Reuse the rider heartbeat, no additional packets or timers.
          c.send(msg.slice(0,-1)+','+u.applied+']');
        }else c.send(p.peerTouch?.pid===u.pid?msg.slice(0,-1)+',1]':msg);
      }catch{/* the next signed poll remains authoritative */}
    }
  }
  return {sync,frame,toggle,status,clear,suspend,get size(){return peers.size},
    links:()=>Array.from(peers,([pid,u])=>[pid,u.key]),
    complete:limit=>roster.length>0&&roster.every(v=>fresh(peers.get(v.pid),limit))};
};
