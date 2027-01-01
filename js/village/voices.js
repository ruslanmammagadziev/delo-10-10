// Shared single-speaker channel. Only the current line and the next line
// need decoding. A failed fetch must never lock a quest.
window.KubachiVoices=function(p,h,save=()=>{}){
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
    const extra=window.KubachiPorch?.[actor(id)];
    if(extra&&text&&extra[key(text)])return [extra[key(text)]];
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
    const abort=typeof AbortController==='function'?new AbortController():null;
    const timeout=setTimeout(()=>abort?.abort(),6000);
    const job=fetch('audio/'+file+'.mp3',abort?{signal:abort.signal}:{}).then(r=>{
      if(!r.ok)throw Error('voice');return r.arrayBuffer();
    }).then(bytes=>ac.decodeAudioData(bytes)).catch(()=>{if(cache.get(file)===job)cache.delete(file);return null}).finally(()=>clearTimeout(timeout));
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
    const now=ac?.currentTime??0;
    // Release a playing syllable gently, including at a quest transition.
    for(const [i,src] of old.sources.entries()){
      const amp=old.gains[i].gain;
      src.onended=()=>{src.disconnect();old.gains[i].disconnect()};
      if(typeof amp.cancelAndHoldAtTime==='function')amp.cancelAndHoldAtTime(now);
      else {amp.cancelScheduledValues?.(now);amp.setValueAtTime(amp.value||0,now)}
      amp.linearRampToValueAtTime(0,now+.035);
      src.stop(now+.036);
    }
    old.cancel?.();
  }
  const localVoice=(who)=>{
    if(!who||typeof who!=='object')return who;
    const pool=[0,1,3].includes(who.look)?(who.age>=55?[7]:[3,5]):(who.age>=50?[1,6]:[0,2,4,8]);
    return pool[Math.abs(who.seed||who.id||0)%pool.length];
  };
  // Each cue maps to a complete performance, including its last breath.
  function cue(set,index,opts={}){
    const item=window.KubachiSessions?.[set]?.[index];
    if(!item){opts.fallback?.();return false}
    const [text,...clip]=item;
    return speak(set,text,{group:set,...opts,clip});
  }
  function neighbour(who,text,opts={}){
    const role=localVoice(who),set=[3,5,7].includes(role)?'F':'M';
    if(!opts.background||!active)range=opts.near;
    const options={group:'porch',...opts};
    if(opts.recording){
      const [packet,i]=opts.recording;
      return cue(packet+set,i,options);
    }
    if(find(role,text))return speak(role,text,options);
    if(typeof who==='object'&&!opts.fallback&&opts.group!=='lane')return greet(role,opts);
    opts.fallback?.();return false;
  }
  // Alternate punchlines and complete two-part exchanges, and retain the
  // shuffle bag across restarts without writing dialogue into the save.
  let nearbyAt=0,lastLocal=null,range;
  function greet(who,opts={}){
    if(!enabled()||opts.background&&active)return false;
    const id=localVoice(who),k=actor(id),pid=opts.pid??'v'+id;
    const fresh=Object.entries(window.KubachiPorch?.[k]||{}).filter(([x,[file]])=>file==='selo-'+k+'-02'&&!x.startsWith('Подкрадись')).map(([x])=>[x]);
    const old=window.KubachiTown?.street?.[id]||[],lines=fresh.slice();
    if(opts.party){
      const festive=window.KubachiTown?.yard?.[id]||[];
      for(let i=0;i+1<festive.length;i+=2)if(find(id,festive[i])&&find(id,festive[i+1]))lines.push(festive.slice(i,i+2));
    }
    for(let i=0;i+1<old.length;i+=2)if(find(id,old[i])&&find(id,old[i+1]))lines.push(old.slice(i,i+2));
    if(!lines.length)return false;
    const history=h.voiceRounds??={},channel=opts.party?'party'+k:k,past=Array.isArray(history[channel])?history[channel]:[];
    const choices=lines.map((_,j)=>j).filter(j=>!past.includes(j));
    if(!choices.length)for(let j=0;j<lines.length;j++)if(j!==past.at(-1))choices.push(j);
    const pick=choices[Math.floor(Math.random()*choices.length)]??0;
    const notify=()=>{
      const list=past.length>=lines.length?[]:past;
      history[channel]=[...list,pick];save();opts.start?.();
    };
    const [opening,reply]=lines[pick];
    const accepted=neighbour(id,opening,{pid,start:notify,end:()=>{
      if(reply&&enabled()&&(!opts.near||opts.near()))neighbour(id,reply,{pid,near:opts.near});
    }});
    if(accepted){range=opts.near;if(reply)warm(id,reply)}
    return accepted;
  }
  function approach(who,pid,near){
    if(range&&(active?.group!=='porch'||!range())){
      const leaving=active?.group==='porch';range=null;
      if(leaving)stop('porch');
    }
    const now=performance.now();
    if(who==null){lastLocal=null;return}
    if(!enabled()||active||lastLocal===pid||now<nearbyAt||!near())return;
    if(greet(who,{pid,near,background:true})){lastLocal=pid;nearbyAt=now+12000}
  }
  function speak(id,text,opts={}){
    if(opts.background&&active)return false;
    const parts=opts.clip?[opts.clip]:find(id,text);
    const alternate=()=>{opts.fallback?.();return false};
    if(!enabled()||!parts)return alternate();
    stop();
    unlock();
    if(!ac)return alternate();
    const resumed=ac.state==='running'?null:ac.resume?.();
    const ticket=++serial;
    const job=active={group:opts.group??'scene',sources:[],gains:[],cancel:opts.cancel};
    function fail(){
      if(ticket!==serial||active!==job)return;
      job.cancel=null;stop();alternate();
    }
    job.timer=setTimeout(fail,opts.timeout||6400);
    Promise.all([resumed,...parts.map(([file])=>load(file))]).then(([, ...data])=>{
      if(ticket!==serial||active!==job)return;
      if(!enabled()||ac.state!=='running'||data.some(b=>!b))return fail();
      clearTimeout(job.timer);
      if(parts.some(([,ms,len],i)=>ms<0||len<1||ms+len>data[i].duration*1000+60))return fail();
      const tracks=acting?parts.map(([,ms,len],i)=>acting.track(ac,0,data[i],ms/1000,len/1000)):[];
      const start=ac.currentTime+.043;
      let duration=0;
      parts.forEach(([,ms,len],i)=>{
        const src=ac.createBufferSource();
        // Leave the decoded sprite untouched. Give every cut its own
        // short envelope, including the joins inside assembled clues.
        const volume=ac.createGain(),from=start+duration,to=from+len/1000;
        const level=opts.group==='bench'?.86:opts.group==='local'?.83:1;
        volume.gain.setValueAtTime(0,from);
        volume.gain.linearRampToValueAtTime(level,from+.014);
        volume.gain.setValueAtTime(level,to-.02);
        volume.gain.linearRampToValueAtTime(0,to);
        src.buffer=data[i];src.connect(volume);volume.connect(ac.destination);
        job.gains.push(volume);job.sources.push(src);
        if(tracks[i])tracks[i].start=start+duration;
        src.start(start+duration,ms/1000,len/1000);
        duration+=len/1000+(i+1<parts.length?.115:0);
      });
      const pid=opts.pid??(opts.group==='cast'?'cast':typeof id==='number'?'v'+id:id==='mask'?'stunt':id);
      job.performance=acting?.begin(pid,tracks,text);
      const done=()=>{
        if(ticket!==serial||active!==job)return;
        acting?.end(job.performance);clearTimeout(job.timer);active=null;
        job.sources.forEach(src=>src.disconnect());job.gains.forEach(g=>g.disconnect());opts.end?.();
      };
      job.sources.at(-1).onended=done;
      // Mobile audio can be temporarily interrupted. Avoid declaring the
      // turn finished, or playing another line, while its audio clock is still paused.
      function watchdog(){
        if(active!==job)return;
        if(!enabled()||ac.state!=='running')return stop();
        if(ac.currentTime>=start+duration)return done();
        job.timer=setTimeout(watchdog,500);
      }
      job.timer=setTimeout(watchdog,duration*1000+450);
      window.EngineSound?.duck(.21,duration);
      opts.start?.(duration);
    }).catch(fail);
    return true;
  }
  function preview(i){speak(hero(i),bank?.hello[i-1],{group:'cast'})}
  addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {acting,hero,actor,speak,cue,neighbour,greet,approach,stop,warm,find,preview,captions:()=>!!(h.subtitles||h.quiet),get busy(){return active?.group}};
};