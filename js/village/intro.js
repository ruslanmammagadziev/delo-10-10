// Start playback before parsing Three.js. The scene and the video finish independently.
window.KubachiIntro=(()=>{
  const boot=document.getElementById('boot'),game=document.getElementById('game');
  const video=boot.querySelector('video'),skip=boot.querySelector('#introSkip');
  const audio=boot.querySelector('#introAudio'),status=boot.querySelector('[role=status]');
  const replay=boot.querySelector('#introPlay'),retry=boot.querySelector('#introRetry');
  let resume,done=false,disposed=false,stall;
  const slow=setTimeout(()=>{if(!resume)retry.hidden=false},35000);
  retry.onclick=()=>location.reload();
  function release(){
    disposed=true;
    window.KubachiIntro=null;
    clearTimeout(stall);clearTimeout(slow);
    document.removeEventListener('visibilitychange',visibility);
    video.pause();video.removeAttribute('src');video.load();
  }
  function finish(){
    if(disposed)return;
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
  function checkProgress(){
    clearTimeout(stall);
    if(!resume||disposed||document.hidden)return;
    // A stalled media request must never hold up a playable game.
    const at=video.currentTime;
    stall=setTimeout(()=>{if(video.currentTime===at)finish();else checkProgress()},4500);
  }
  function play(){
    if(done||disposed||document.hidden)return;
    video.play()?.catch(()=>{
      if(!disposed&&!done&&!document.hidden&&video.paused)replay.hidden=false;
    });
  }
  function visibility(){
    if(document.hidden)video.pause();
    else play();
    checkProgress();
  }
  document.addEventListener('visibilitychange',visibility);
  video.onplaying=()=>{replay.hidden=true};
  video.onended=video.onerror=finish;
  skip.onclick=()=>{if(resume)finish()};
  replay.onclick=play;
  audio.onclick=()=>{
    video.muted=!video.muted;
    audio.setAttribute('aria-label',video.muted?'Включить звук':'Выключить звук');
    audio.classList.toggle('audible',!video.muted);
    play();
  };
  video.muted=true;
  if(video.error)finish();else play();
  return {
    ready(next){
      resume=next;
      retry.hidden=true;
      if(done||video.ended||video.error)return finish();
      skip.hidden=false;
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
