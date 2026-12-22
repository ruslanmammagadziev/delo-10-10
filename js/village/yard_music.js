// Stream the complete recording. Decoding it into a stereo AudioBuffer would
// keep over 160 MiB resident on a phone. One player serves the street and yard.
window.KubachiYardMusic=function(roomSeconds){
  const file='audio/wedding.af6f4bc4.mp3';
  let ctx,level,filter,audio,unlocked=false,pending=false,blocked=false;
  let distance=Infinity,quiet=false,covered=false,lastGain=-1,nextSync=0,retryAt=0;
  function prepare(){
    audio=new Audio();audio.preload='none';audio.loop=true;
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    if(AudioCtx)try{
      ctx=new AudioCtx();
      level=ctx.createGain();level.gain.value=0;
      filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=-.6;
      filter.connect(level);level.connect(ctx.destination);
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
  function update(d,muted,hidden){
    distance=d;quiet=muted;covered=hidden;
    const active=unlocked&&!hidden&&!quiet&&!document.hidden;
    if(!audio){
      if(!active||d>=61)return;
      prepare();
    }
    const near=Math.max(0,Math.min(1,(53-d)/47));
    const gain=active ? .46*near*near*(3-2*near) : 0;
    if(ctx){
      const now=ctx.currentTime;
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
  function choreography(fallback){
    const seconds=roomSeconds()??(audio&&!audio.paused&&audio.readyState>=2?audio.currentTime:null);
    if(seconds==null)return fallback;
    const t=seconds%(audio?.duration||439.89),[origin,period]=grid(t);
    const beat=(t-origin)/period;
    return ((beat%64+64)%64)*30/64;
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
  return {update,unlock,choreography,targets};
};