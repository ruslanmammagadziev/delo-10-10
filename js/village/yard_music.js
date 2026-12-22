// The band plays continuously in the yard. A gain node is needed on mobile
// browsers where assigning HTMLMediaElement.volume has no effect.
window.KubachiYardMusic=function(clock){
  let ctx,level,filter,clip,source,pending,nextTry=0,lastSync=0,origin=0,lastGain=-1;
  let distance=Infinity,quiet=false,covered=false;
  function unlock(){
    if(quiet||document.hidden)return;
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    if(!AudioCtx)return;
    if(!ctx){
      try{ctx=new AudioCtx()}catch{return}
      level=ctx.createGain();level.gain.value=0;
      filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=-.6;
      filter.connect(level);level.connect(ctx.destination);
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
    update(distance,quiet,covered);
  }
  function load(){
    if(clip||pending||performance.now()<nextTry)return;
    pending=fetch('audio/lezgi.011.mp3').then(r=>{
      if(!r.ok)throw Error('Music unavailable');
      return r.arrayBuffer();
    }).then(b=>ctx.decodeAudioData(b)).then(b=>{
      clip=b;update(distance,quiet,covered);
    }).catch(()=>{nextTry=performance.now()+5000}).finally(()=>{pending=null});
  }
  function start(){
    if(source){source.stop();source.disconnect()}
    source=ctx.createBufferSource();source.buffer=clip;source.loop=true;
    source.connect(filter);lastSync=ctx.currentTime;
    const offset=clock()%clip.duration;
    origin=lastSync-offset;source.start(0,offset);
  }
  function update(d,muted,hidden){
    distance=d;quiet=muted;covered=hidden;
    if(!ctx)return;
    const active=!hidden&&!quiet&&!document.hidden;
    if(active&&d<61)load();
    const near=Math.max(0,Math.min(1,(53-d)/47));
    const gain=active ? .46*near*near*(3-2*near) : 0;
    const now=ctx.currentTime;
    if(!active&&lastGain!==0){
      level.gain.cancelScheduledValues(now);level.gain.setValueAtTime(0,now);
      lastGain=0;
    }else if(Math.abs(lastGain-gain)>.0005||!gain&&lastGain){
      level.gain.setTargetAtTime(gain,now,.115);
      filter.frequency.setTargetAtTime(950+15400*near*near,now,.18);
      lastGain=gain;
    }
    if(active&&d<53&&clip){
      if(!source)start();
      // Rejoin the common beat after a background pause or a change of room.
      if(now-lastSync>1){
        lastSync=now;
        const phase=(clock()-now+origin)%clip.duration;
        if(Math.min(Math.abs(phase),clip.duration-Math.abs(phase))>.35)start();
      }
    }else if(source&&(!active||d>56)){
      source.stop();source.disconnect();source=null;
    }
  }
  for(const event of ['pointerdown','touchend','keydown','click'])
    window.addEventListener(event,unlock,{capture:true,passive:true});
  return {update,unlock};
};