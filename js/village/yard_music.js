// Stream the complete recording. Decoding it into a stereo AudioBuffer would
// keep over 160 MiB resident on a phone. One player serves the street and yard.
window.KubachiYardMusic=function(roomSeconds){
  const file='audio/wedding.af6f4bc4.mp3';
  const speakers=[];
  let ctx,level,filter,audio,unlocked=false,pending=false,blocked=false;
  let distance=Infinity,quiet=false,covered=false,lastGain=-1,nextSync=0,retryAt=0;
  function prepare(){
    audio=new Audio();audio.preload='none';audio.loop=true;
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    if(AudioCtx)try{
      // Reuse the audio device opened by the first tap. Starting a
      // second context in traffic can stall input and trip transmission.
      ctx=window.EngineSound?.context?.()||new AudioCtx();
      level=ctx.createGain();level.gain.value=0;
      filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=-.6;
      if(ctx.createStereoPanner){
        for(let i=0;i<2;i++){
          const amp=ctx.createGain(),pan=ctx.createStereoPanner();
          amp.gain.value=.5;filter.connect(amp);amp.connect(pan);pan.connect(level);
          speakers.push({amp,pan});
        }
      }else filter.connect(level);
      level.connect(ctx.destination);
      ctx.createMediaElementSource(audio).connect(filter);
    }catch{ctx=null}
    audio.addEventListener('error',()=>{retryAt=performance.now()+5000});
    audio.addEventListener('loadedmetadata',sync);
    audio.src=file;
  }
  function unlock(){
    if(quiet||document.hidden)return;
    unlocked=true;blocked=false;
    update(distance,quiet,covered);
    if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  }
  function sync(){
    const seconds=roomSeconds(),length=audio.duration;
    if(seconds==null||!Number.isFinite(length)||length<=0||audio.seeking)return;
    const at=seconds%length,drift=Math.abs(at-audio.currentTime);
    if(Math.min(drift,length-drift)<=.45)return;
    // Seeking an unbuffered, non-range response can restart a WebView's
    // player at zero. Continue locally until the server permits this seek.
    const ranges=audio.seekable;
    for(let i=0;i<ranges.length;i++){
      if(at>=ranges.start(i)&&at<ranges.end(i)){audio.currentTime=at;break}
    }
  }
  function play(){
    if(pending||blocked||performance.now()<retryAt)return;
    if(audio.error)audio.load();
    pending=true;sync();
    audio.play().catch(e=>{
      if(e.name==='NotAllowedError')blocked=true;
      else if(e.name!=='AbortError')retryAt=performance.now()+5000;
    }).finally(()=>{pending=false});
  }
  function update(d,muted,hidden,stacks,speaking=false,tuned=false){
    distance=d;quiet=muted;covered=hidden;
    const active=unlocked&&!hidden&&!quiet&&!document.hidden;
    if(!audio){
      if(!active||d>=61)return;
      prepare();
    }
    const near=Math.max(0,Math.min(1,(53-d)/47));
    const gain=active ? .46*near*near*(3-2*near)*(tuned?.008:speaking?.24:1) : 0;
    if(ctx){
      const now=ctx.currentTime;
      if(gain)for(const [i,{amp,pan}] of speakers.entries()){
        const target=stacks?.[i];
        amp.gain.setTargetAtTime(target?.5*(d+2)/(target.d+2):.5,now,.087);
        pan.pan.setTargetAtTime((target?.pan||0)*.86,now,.087);
      }
      if(!active&&lastGain!==0){
        level.gain.cancelScheduledValues(now);level.gain.setValueAtTime(0,now);
        lastGain=0;
      }else if(Math.abs(lastGain-gain)>.0005||!gain&&lastGain){
        level.gain.setTargetAtTime(gain,now,.115);
        filter.frequency.setTargetAtTime(950+15400*near*near,now,.18);
        lastGain=gain;
      }
    }else audio.volume=gain;
    if(!active||d>56){
      if(!audio.paused)audio.pause();
      nextSync=0;
    }else if(d<53){
      if(audio.paused)play();
      else if(performance.now()>=nextSync){
        nextSync=performance.now()+1500;sync();
      }
    }
  }
  // The original recording has an edit at 97 s. These two measured grids
  // match wedding_song.js. A full dance loop contains 64 animation beats.
  const grid=t=>t<97?[.696,.62486]:[.58,.62505];
  // Keep the procession running across all eleven 64-beat phrases in
  // the recording. Only the joint sampler needs a wrapped clock.
  let laps=0,previous=null,anchor=0,stamp=performance.now(),silent=false;
  function beat(){
    const now=performance.now(),room=roomSeconds(),length=audio?.duration||439.89;
    let seconds=room;
    if(seconds==null&&audio&&!audio.paused&&audio.readyState>=2){
      const pos=audio.currentTime;
      if(previous>length-3&&pos<3)laps++;
      previous=pos;seconds=laps*length+pos;
    }
    if(seconds==null){
      silent=true;
      return anchor+(now-stamp)/625;
    }
    const t=seconds%length,[origin,period]=grid(t);
    const raw=704*Math.floor(seconds/length)+(t-origin)/period;
    // A local mute freezes the player. Rejoin the beat on unmute without
    // changing who is on the floor. Friends always share the room's clock.
    if(room!=null)offset=0;
    else if(silent)offset=Math.round(anchor+(now-stamp)/625-raw);
    silent=false;stamp=now;anchor=raw+offset;
    return anchor;
  }
  let offset=0;
  function choreography(fallback,pulse=beat()){
    return ((pulse%64+64)%64)*30/64;
  }
  function targets(){
    let t=(audio?.currentTime||0)+1.55;
    const start=t-1.55,length=audio?.duration||439.89;
    // Find each next downbeat separately so a round can span the edit or loop.
    return Array.from({length:12},()=>{
      const pos=t%length,[origin,period]=grid(pos);
      t+=origin+Math.ceil((pos-origin)/period)*period-pos;
      const hit=t-start;t+=period*1.5;
      return hit;
    });
  }
  for(const event of ['pointerdown','touchend','keydown','click'])
    window.addEventListener(event,unlock,{capture:true,passive:true});
  return {update,unlock,beat,choreography,targets};
};