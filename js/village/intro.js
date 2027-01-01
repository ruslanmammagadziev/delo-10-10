// Start playback before parsing Three.js. The scene and the video finish independently.
window.KubachiIntro=(()=>{
  const boot=document.getElementById('boot'),game=document.getElementById('game');
  const video=boot.querySelector('video'),skip=boot.querySelector('#introSkip');
  const audio=boot.querySelector('#introAudio'),status=boot.querySelector('[role=status]');
  const replay=boot.querySelector('#introPlay'),retry=boot.querySelector('#introRetry');
  const landscape=matchMedia('(orientation: landscape)');
  // Telegram Desktop can open in a narrow window before going full screen.
  // Choose once so a resize or a fluctuating connection won't restart a cut.
  const net=navigator.connection;
  const compact=net?.saveData||['slow-2g','2g','3g'].includes(net?.effectiveType);
  let fullHD=!compact&&(matchMedia('(any-pointer: fine)').matches||
    Math.max(innerWidth,innerHeight)*(window.devicePixelRatio||1)>1280);
  const seen='kubachi.intro.tour-v2';
  let cut='journey';
  try{if(localStorage.getItem(seen)==='1')cut='teaser'}catch{}
  let resume,done=false,disposed=false,stall,pendingTime=0,played=false,attempt=0;
  const slow=setTimeout(()=>{if(!resume)retry.hidden=false},35000);
  retry.onclick=()=>location.reload();
  function release(){
    disposed=true;
    window.KubachiIntro=null;
    clearTimeout(stall);clearTimeout(slow);
    landscape.removeListener(selectFilm);
    document.removeEventListener('visibilitychange',visibility);
    video.onplaying=video.onloadedmetadata=video.onended=video.onerror=null;
    video.pause();video.removeAttribute('src');video.load();
  }
  function finish(){
    if(disposed)return;
    if(!done&&played&&cut==='journey')try{localStorage.setItem(seen,'1')}catch{}
    done=true;
    if(!resume){
      video.pause();
      video.hidden=skip.hidden=audio.hidden=replay.hidden=true;
      boot.classList.add('waiting');
      status.hidden=false;
      return;
    }
    release();
    boot.remove();game.removeAttribute('inert');
    resume();
  }
  function fallback(){
    if(done||disposed)return;
    if(!fullHD)return finish();
    fullHD=false;
    selectFilm();
  }
  function checkProgress(){
    clearTimeout(stall);
    if((!resume&&!fullHD)||disposed||done||document.hidden)return;
    // Retry once at the same timecode. Skip is available as soon as the game loads.
    const at=video.currentTime;
    stall=setTimeout(()=>{if(video.currentTime===at)fallback();else checkProgress()},4500);
  }
  function sound(on,blocked=false){
    video.muted=!on;
    audio.setAttribute('aria-label',on?'Выключить звук':'Включить звук');
    audio.classList.toggle('audible',on);
    audio.classList.toggle('blocked',blocked);
    audio.querySelector('span').hidden=!blocked;
  }
  function play(){
    if(done||disposed||document.hidden)return;
    const id=++attempt;
    video.play()?.catch(err=>{
      if(id!==attempt||disposed||done||document.hidden||!video.paused)return;
      // Some WebViews require a tap for audio. Only retry muted on a policy refusal.
      if(err.name==='NotAllowedError'&&!video.muted){
        sound(false,true);
        play();
      }else replay.hidden=false;
    });
  }
  function selectFilm(){
    if(done||disposed)return;
    const film='highland/tour-v2-'+cut+'-'+(landscape.matches?'16x9':'9x16')+(fullHD?'-1080':'');
    // Keep the last known position even across rapid rotations before metadata arrives.
    if(video.readyState>=1)pendingTime=video.currentTime;
    video.poster=film+'.webp';
    boot.style.setProperty('--intro-art','url("'+video.poster+'")');
    // Keep the first HD request out of the queue for the game bundle and terrain.
    // Both hosts serve this deployment. Rotations and fallback use the app origin.
    const separate=fullHD&&!video.hasAttribute('src')&&location.hostname==='delo-10-10-seven.vercel.app';
    video.src=(separate?'https://kubachi-rp.vercel.app/':'')+film+'.mp4';
    play();
    checkProgress();
  }
  function visibility(){
    if(document.hidden){attempt++;video.pause()}
    else play();
    checkProgress();
  }
  document.addEventListener('visibilitychange',visibility);
  video.onloadedmetadata=()=>{
    if(pendingTime>0&&!done)video.currentTime=Math.min(pendingTime,video.duration);
    pendingTime=0;
  };
  video.onplaying=()=>{played=true;replay.hidden=true};
  video.onended=finish;
  video.onerror=fallback;
  skip.onclick=()=>{if(resume)finish()};
  audio.onclick=()=>{sound(video.muted);play()};
  replay.onclick=()=>{
    if(audio.classList.contains('blocked'))sound(true);
    play();
  };
  boot.onclick=e=>{
    if(e.target===boot&&audio.classList.contains('blocked'))replay.onclick();
  };
  sound(true);
  landscape.addListener(selectFilm);
  selectFilm();
  return {
    ready(next){
      resume=next;
      retry.hidden=true;
      if(done||video.ended)return finish();
      skip.hidden=false;
      if(video.error)return fallback();
      checkProgress();
    },
    fail(){
      if(disposed)return;
      release();
      boot.replaceChildren(status,retry);
      status.textContent='Не удалось загрузить село. Проверь подключение.';
      status.hidden=retry.hidden=false;
    }
  };
})();
