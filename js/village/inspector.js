// One mono audio sprite. A chase only sends an allowlisted cue ID.
// Reuse the engine's unlocked AudioContext on mobile.
window.KubachiInspector=function(muted,voices){
  const clips={
    first:[.03,3.84],turn:[4.19,7.98],run:[8.42,12.19],lost:[12.53,16.28],
    found:[16.65,20.46],car:[20.79,24.58],foot:[24.95,28.82],help:[29.22,32.86],
    slow:[33.25,37.06],ram:[37.53,41.21],exit:[41.7,44.02],stop:[44.75,47.04],
    owner:[47.84,49.99],tea:[50.59,53.07]
  };
  let take,buffer,loading,source,ticket=0,context;
  function unlock(){
    if(!muted()&&!document.hidden&&context?.state!=='running')context=window.EngineSound?.context?.();
  }
  for(const name of ['pointerdown','keydown','touchend'])addEventListener(name,unlock,{passive:true,capture:true});
  function warm(){
    if(muted()||document.hidden)return;
    unlock();
    if(!context||loading||buffer)return;
    loading=fetch('audio/inspector.8b1882.mp3').then(r=>{
      if(!r.ok)throw Error('inspector');return r.arrayBuffer();
    }).then(data=>context.decodeAudioData(data)).then(b=>buffer=b).catch(()=>{}).finally(()=>loading=null);
  }
  function stop(){
    voices?.acting?.end(take);ticket++;
    if(source){source.stop();source.disconnect();source=null}
  }
  async function play(key,fallback){
    if(!Object.hasOwn(clips,key)||document.hidden||muted())return fallback?.();
    stop();warm();
    const id=ticket,start=performance.now();
    if(!buffer)await loading;
    if(ticket!==id)return;
    if(!buffer||muted()||document.hidden||context.state!=='running'||performance.now()-start>1600)return fallback?.();
    const [from,end]=clips[key],s=context.createBufferSource(),amp=context.createGain();
    s.buffer=buffer;source=s;
    amp.gain.value=.85;
    s.connect(amp);amp.connect(context.destination);
    s.onended=()=>{if(source===s)source=null;s.disconnect();amp.disconnect()};
    window.EngineSound.duck(.29,Math.min(end-from,3));
    const acting=voices?.acting;
    if(acting&&from>40)take=acting.begin('stopPolice',[acting.track(context,context.currentTime,buffer,from,end-from)],'!');
    s.start(0,from,end-from);
  }
  addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {warm,stop,play,voices,get speaking(){return !!source}};
};