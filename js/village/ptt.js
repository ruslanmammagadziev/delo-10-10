// Independent of driving. The optional audio connection subscribes only to
// opted-in neighbours or company members. No recording or persistent consent.
window.KubachiTalk=function({p,trip,cloud,toast,opened,close}){
  let room,key,range=false,pointer=null,generation=0,mic,checking=0,safety;
  let street=false,village,indoor=false;
  const state=()=>street&&!indoor?village?.():trip.state;
  const inReach=v=>!!v&&!v.stale&&(p.inside||0)===(v.inside||0)&&
    (p.inside!==22||p.visit===v.visit)&&Math.hypot((p.inside?p.ix:p.x)-(p.inside?v.ix:v.x),(p.inside?p.iz:p.z)-(p.inside?v.iz:v.z))<30;
  const calls=new Map(),retry=new Map();
  const button=document.createElement('button');
  button.id='ptt';button.hidden=true;button.type='button';
  button.setAttribute('aria-label','Удерживай, чтобы говорить');
  button.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/></svg><small></small>';
  document.body.appendChild(button);
  const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
  const current=u=>calls.get(u.id)===u&&state()?.room===room&&key===u.local;
  const peers=()=>Array.from(calls.values()).filter(u=>u.sender&&u.pc.connectionState==='connected');
  function end(u){
    calls.delete(u.id);
    clearTimeout(u.wait);clearTimeout(u.timeout);
    u.audio.pause();u.audio.srcObject=null;u.pc.close();
    if(pointer!==null&&!peers().length)release();
  }
  function release(){
    ++generation;pointer=null;clearTimeout(safety);
    mic?.getTracks().forEach(t=>t.stop());mic=null;
    for(const u of calls.values())u.sender?.replaceTrack(null).catch(()=>{});
    button.classList.remove('live');
  }
  function stop(){
    release();key=room=p.radioKey=p.villageKey=null;button.hidden=true;street=indoor=false;
    for(const u of calls.values())end(u);
    retry.clear();if(trip.state)trip.send();
  }
  function enable(local=false){
    if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)return toast('Голосовая связь недоступна на этом устройстве');
    if(local?!village?.():!trip.state)return;
    if(key)stop();
    street=local;indoor=!!(street&&trip.state?.village&&p.inside&&p.inside!==10);
    close();room=state().room;key=nonce();checking=0;
    if(street&&!indoor)p.villageKey=key;else{p.radioKey=key;trip.send()}
    toast(street?'Голос рядом · держи микрофон, чтобы говорить':'Рация включена · жди друзей на связи');
  }
  async function press(e){
    if(!key||pointer!==null||document.hidden||opened())return;
    if(!peers().length)return toast(street?'Рядом нет игроков с включённым голосом':'Сейчас никого нет на связи. Другу тоже нужно включить рацию');
    const listeners=peers(),n=++generation;
    pointer=e.pointerId;
    if(e.pointerId>=0)button.setPointerCapture(e.pointerId);
    safety=setTimeout(release,30000);
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true}});
      if(n!==generation||!key||opened()||document.hidden){stream.getTracks().forEach(t=>t.stop());return}
      mic=stream;const track=stream.getAudioTracks()[0];
      track.onended=()=>{if(n===generation)release()};
      button.classList.add('live');
      await Promise.all(listeners.filter(current).map(u=>u.sender.replaceTrack(track)));
    }catch{if(n===generation){release();toast('Нет доступа к микрофону')}}
  }
  button.onpointerdown=e=>{e.preventDefault();e.stopPropagation();press(e)};
  button.onkeydown=e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();press({pointerId:-1})}};
  button.onkeyup=e=>{if(e.code==='Space')release()};
  button.onblur=()=>{if(pointer===-1)release()};
  window.addEventListener('keyup',e=>{if(pointer===-1&&e.code==='Space')release()});
  button.oncontextmenu=e=>e.preventDefault();
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{if(pointer===e.pointerId)release()};
  window.addEventListener('blur',release);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&key)stop()});
  window.addEventListener('pointerdown',()=>{
    for(const u of calls.values())if(u.audio.paused&&u.audio.srcObject)u.audio.play().catch(()=>{});
  },{passive:true});
  function proximity(u,v){
    const d=v?street&&p.inside?Math.hypot(p.ix-v.ix,p.iz-v.iz):Math.hypot(p.x-v.x,p.z-v.z):Infinity;
    u.audio.volume=(range||street)?Math.min(1,Math.max(0,(30-d)/22)):1;
    u.audio.muted=(range||street)&&(!v||d>=30||(p.inside||0)!==(v.inside||0)||p.inside===22&&p.visit!==v.visit);
  }
  async function connect(v){
    const me=state().me,onStreet=street&&!indoor,offer=me<v.pid,post={room,seat:me,peer:v.pid,key,other:v.radioKey};
    let pc;
    try{pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})}
    catch{stop();toast('Рация недоступна');return}
    const u={pc,id:v.pid,remote:v.radioKey,local:key,audio:new Audio()};
    calls.set(v.pid,u);
    function failed(){
      if(!current(u))return;
      end(u);retry.set(u.id,performance.now()+4000);
    }
    pc.onconnectionstatechange=()=>{
      if(pc.connectionState==='failed')failed();
      if(pc.connectionState==='connected'){
        clearTimeout(u.timeout);
        if(current(u)&&!street)toast(v.name+' на связи');
      }
    };
    pc.ontrack=({track})=>{
      if(!current(u)||track.kind!=='audio')return;
      proximity(u,state().peers.find(p=>p.pid===u.id));
      u.audio.srcObject=new MediaStream([track]);
      u.audio.play().catch(()=>{if(current(u))toast('Коснись экрана, чтобы слышать друзей')});
    };
    u.timeout=setTimeout(failed,16000);
    async function local(){
      await pc.setLocalDescription(offer?await pc.createOffer():await pc.createAnswer());
      if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
        const finish=()=>{pc.onicegatheringstatechange=null;clearTimeout(t);resolve()};
        const t=setTimeout(finish,2300);
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()};
      });
      return pc.localDescription.sdp;
    }
    async function signal(sdp){
      if(!current(u))return;
      try{
        const r=await cloud.api(onStreet?'square':'tripVoice',{...post,...(onStreet?{action:'voice'}:{}),sdp});
        if(!current(u))return;
        if(!r.sdp){u.wait=setTimeout(()=>signal(r.allowed?undefined:sdp),700);return}
        if(!/^m=audio /m.test(r.sdp)||/^m=(?!audio )/m.test(r.sdp))return failed();
        await pc.setRemoteDescription({type:offer?'answer':'offer',sdp:r.sdp});
        if(!offer&&current(u)){
          const trans=pc.getTransceivers()[0];
          trans.direction='sendrecv';u.sender=trans.sender;
          const answer=await local();
          if(current(u))await cloud.api(onStreet?'square':'tripVoice',{...post,...(onStreet?{action:'voice'}:{}),sdp:answer});
        }
      }catch{failed()}
    }
    try{
      if(offer)u.sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender;
      await signal(offer?await local():undefined);
    }catch{failed()}
  }
  function tick(t){
    if(!key||t<checking)return;
    checking=t+200;
    if(street&&!village?.())return stop();
    if(street&&indoor!==!!(trip.state?.village&&p.inside&&p.inside!==10)){
      release();for(const u of calls.values())end(u);
      indoor=!indoor;room=state().room;key=nonce();retry.clear();
      p.radioKey=indoor?key:null;p.villageKey=indoor?null:key;trip.send();
    }
    if(!room||room!==state()?.room||document.hidden||(!street||indoor)&&trip.linkState()==='lost')return stop();
    button.hidden=!!opened();if(button.hidden&&pointer!==null)release();
    const roster=state().peers.filter(v=>v.radioKey&&(street?inReach(v):trip.linkState(v.pid)!=='lost'));
    for(const u of calls.values())if(!roster.some(v=>u.id===v.pid&&u.remote===v.radioKey))end(u);
    for(const v of roster){
      const u=calls.get(v.pid);
      if(!u){if(t>(retry.get(v.pid)||0))connect(v);continue}
      proximity(u,v);
    }
    const label=String(peers().length);
    if(button.lastChild.textContent!==label)button.lastChild.textContent=label;
  }
  return {enable,stop,tick,bind(get){village=get},street:()=>street,enabled:()=>!!key,near:()=>range,toggle(){range=!range}};
};
