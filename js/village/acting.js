// Analyse the actual decoded samples, not the subtitle duration. RMS follows
// the jaw; the proportion of high frequencies distinguishes fricatives from
// open vowels. Clips share the same sample clock as Web Audio playback.
window.KubachiActing=function(){
  let clip;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function track(ac,start,buffer,offset,seconds){
    const a=buffer.getChannelData(0),rate=buffer.sampleRate;
    const count=Math.ceil(seconds*50),levels=[],bright=[];
    for(let i=0;i<count;i++){
      const at=Math.floor(rate*(offset+i*.02)),end=Math.min(a.length,at+Math.floor(rate*.024));
      let power=0,hiss=0;
      for(let j=at+1;j<end;j+=2){power+=a[j]*a[j];hiss+=(a[j]-a[j-1])**2}
      levels.push(Math.sqrt(power*2/Math.max(1,end-at)));
      bright.push(Math.sqrt(hiss/(power+.0001)));
    }
    const ref=Math.max(.012,[...levels].sort((a,b)=>a-b)[Math.floor(count*.92)]);
    const open=[],round=[],accent=[];let v=0,r=0,beat=0;
    for(let i=0;i<count;i++){
      const x=clamp((levels[i]/ref-.046)*1.18),h=bright[i];
      const target=Math.sqrt(x)*(1-.74*clamp((h-.23)*2.6));
      beat=Math.max(beat*.878,clamp((target-v)*1.83)*target);
      v+=(target-v)*(target>v?.54:.38);
      r+=(clamp((.184-h)*7)*v-r)*.31;
      open.push(v);round.push(r);accent.push(beat);
    }
    return {ac,start,seconds,open,round,accent};
  }
  function begin(pid,tracks,text=''){
    clip={pid,tracks,question:/[?]/.test(text),strong:/!/.test(text),warm:/х[аи]|[сС]мех|бабуш|Баркалла|спасибо|поздно|[Дд]авай|красиво|пойдём/i.test(text)};
    return clip;
  }
  function read(pid){
    if(!clip||pid!==clip.pid)return;
    for(const t of clip.tracks){
      const time=t.ac.currentTime-t.start;
      if(time<0||time>=t.seconds)continue;
      const x=(time+.022)*50,i=Math.floor(x),f=x-i;
      const at=a=>(a[i]||0)*(1-f)+(a[i+1]||0)*f;
      const stress=at(t.accent),jaw=at(t.open);
      const rise=clip.question?clamp(1-Math.abs(t.seconds-time-.53)*1.9):0;
      return {time,jaw,round:at(t.round),stress,rise,brow:(.7*rise+stress*(clip.strong?.86:.54)),warm:clip.warm,strong:clip.strong};
    }
  }
  return {track,begin,read,end:token=>{if(clip===token)clip=null}};
};
