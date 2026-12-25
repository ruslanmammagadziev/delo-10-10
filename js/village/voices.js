// Shared single-speaker channel. Only the current line and the next line
// need decoding. A failed fetch must never hide dialogue or lock a quest.
window.KubachiVoices=function(p,h){
  const acting=window.KubachiActing?.();
  const bank=window.KubachiSpeech,cache=new Map();
  const roles={Амин:'amin',Хранительница:'keeper',Пальтар:'mask',Тренер:'coach',Фотограф:'photo'};
  let ac,active,serial=0;
  const hero=(i=p.hero)=>'h'+(i||1);
  const actor=id=>typeof id==='number'?'r'+id:roles[id]||id;
  const key=t=>t.trim().replace(/[«»]/g,'').replace(/\s+/g,' ');
  const enabled=()=>!h.quiet&&!document.hidden;
  function unlock(){
    if(enabled()&&ac?.state!=='running')ac=window.EngineSound?.context?.();
  }
  for(const type of ['pointerdown','touchend','keydown','click'])addEventListener(type,unlock,{passive:true,capture:true});
  function find(id,text){
    const table=bank?.[actor(id)];
    if(!table||!text)return;
    const t=key(text);
    // A reviewed cut can have its own caption or join several spans.
    if(table[t])return Array.isArray(table[t][0])?table[t]:[table[t]];
    if(t.startsWith('Расул записал две пары')){
      const parts=t.match(/[^.]+\./g)?.map(t=>table[t.trim()]);
      if(parts?.length===4&&parts.every(Boolean))return parts;
    }
  }
  function load(file){
    const cached=cache.get(file);
    if(cached){cache.delete(file);cache.set(file,cached);return cached}
    const job=fetch('audio/'+file+'.mp3').then(r=>{
      if(!r.ok)throw Error('voice');return r.arrayBuffer();
    }).then(bytes=>ac.decodeAudioData(bytes)).catch(()=>{cache.delete(file);return null});
    cache.set(file,job);
    if(cache.size>4)cache.delete(cache.keys().next().value);
    return job;
  }
  function warm(id,text){
    if(!enabled())return;
    unlock();if(ac)find(id,text)?.forEach(([file])=>load(file));
  }
  function stop(group){
    if(group&&active?.group!==group)return;
    const old=active;active=null;serial++;
    if(!old)return;
    acting?.end(old.performance);clearTimeout(old.timer);
    for(const s of old.sources){s.onended=null;s.stop();s.disconnect()}
    old.gains.forEach(g=>g.disconnect());old.cancel?.();
  }
  function speak(id,text,opts={}){
    if(opts.background&&active&&active.group!==opts.group)return false;
    stop();
    const parts=find(id,text);
    if(!enabled()||!parts){opts.fallback?.();return false}
    unlock();
    if(!ac){opts.fallback?.();return false}
    const ticket=++serial;
    const job=active={group:opts.group,sources:[],gains:[],cancel:opts.cancel};
    function fail(){
      if(ticket!==serial)return;
      stop();opts.fallback?.();
    }
    job.timer=setTimeout(fail,opts.timeout||2600);
    Promise.all(parts.map(([file])=>load(file))).then(data=>{
      if(ticket!==serial)return;
      if(!enabled()||ac.state!=='running'||data.some(b=>!b))return fail();
      clearTimeout(job.timer);
      const tracks=acting?parts.map(([,ms,len],i)=>acting.track(ac,0,data[i],ms/1000,len/1000)):[];
      const start=ac.currentTime+.022;
      let duration=0;
      parts.forEach(([,ms,len],i)=>{
        const src=ac.createBufferSource();
        // Leave the decoded sprite untouched. Give every cut its own
        // short envelope, including the joins inside assembled clues.
        const volume=ac.createGain(),from=start+duration,to=from+len/1000;
        volume.gain.setValueAtTime(0,from);
        volume.gain.linearRampToValueAtTime(1,from+.018);
        volume.gain.setValueAtTime(1,to-.017);
        volume.gain.linearRampToValueAtTime(0,to);
        src.buffer=data[i];src.connect(volume);volume.connect(ac.destination);
        job.gains.push(volume);job.sources.push(src);
        if(tracks[i])tracks[i].start=start+duration;
        src.start(start+duration,ms/1000,len/1000);
        duration+=len/1000;
      });
      const pid=opts.pid??(opts.group==='cast'?'cast':typeof id==='number'?'v'+id:id==='mask'?'stunt':id);
      job.performance=acting?.begin(pid,tracks,text);
      const done=()=>{
        if(ticket!==serial)return;
        acting?.end(job.performance);clearTimeout(job.timer);active=null;
        job.sources.forEach(src=>src.disconnect());job.gains.forEach(g=>g.disconnect());opts.end?.();
      };
      job.sources.at(-1).onended=done;
      job.timer=setTimeout(done,duration*1000+450);
      window.EngineSound?.duck(.21,duration);
      opts.start?.(duration);
    }).catch(fail);
    return true;
  }
  function preview(i){speak(hero(i),bank?.hello[i-1],{group:'cast'})}
  addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {acting,hero,actor,speak,stop,warm,find,preview,captions:()=>!!(h.subtitles||h.quiet),get busy(){return active?.group}};
};