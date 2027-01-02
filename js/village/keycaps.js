// Hints follow the visible HUD, including its context actions. No work per
// button until the HUD is rebuilt. Physical codes also work on a Russian layout.
window.KubachiKeycaps=function(play,device){
  const primary={auto:'E',exit:'E',face:'V',rear:'B',horn:'H',radio:'T',map:'M',phone:'P',
    jump:'Space',sprint:'Shift',rescue:'R',steal:'G',openChat:'Enter',friends:'J',
    'lf:quit':'E','lf:reset':'R','lf:nitro':'N',duelTake:'E',duelReset:'R',duelBoost:'F',duelNitro:'N'};
  const extra={bonnet:'X',flight:'X',cover:'C',convoy:'I',convoyDecoy:'C',bus:'I',
    party:'C','ht:guide':'I','ht:up':'X','kin:menu':'I','kin:stand':'X',hoodClose:'X',
    roomAction:'I',roomPanel:'I',decorate:'I',cafeOrder:'C',cafeSip:'C',cafeStand:'X',
    teaStand:'X',teaSip:'C','fruit:eat':'I',reverseStair:'X',zoomVista:'I',descend:'C',
    liveWorld:'U','um:home':'I'};
  const duel={duelQuit:'Q',duelJump:'Space',duelClimb:'X',duelMark:'X',duelFind:'X',duelHint:'C',
    duelShow:'C',duelTrust:'X',duelDoubt:'C',duelSwap:'C',duelLeft:'A',duelForward:'W',duelRight:'D',duelBrake:'S'};
  let base,lenses,context,tools,button;
  const assigned=new Map();
  function cap(btn,key){
    if(!btn||!key||btn.querySelector('kbd.pc-key'))return;
    if(!btn.hasAttribute('aria-keyshortcuts'))btn.setAttribute('aria-keyshortcuts',key);
    if(/^[WASD]$/.test(key))return;
    const tag=document.createElement('kbd');
    tag.className='pc-key';tag.setAttribute('aria-hidden','true');
    tag.dataset.label=key==='Space'?'Пробел':key;
    btn.appendChild(tag);
  }
  function sync(){
    if(device.phone)return;
    const hud=document.getElementById('hudbot'),views=document.getElementById('driving-views');
    const wheel=document.getElementById('wheel')?.firstElementChild;
    const quit=document.getElementById('vs-top')?.lastElementChild;
    if(base===hud&&lenses===views&&tools===wheel&&button===quit&&
      (!quit||quit.dataset.go!=='duelQuit'||quit.lastElementChild?.classList.contains('pc-key'))&&
      (!wheel||wheel.dataset.go!=='duelTake'||wheel.nextElementSibling?.lastElementChild?.classList.contains('pc-key')))return;
    base=hud;lenses=views;tools=wheel;button=quit;assigned.clear();
    cap(document.getElementById('tamga'),'Q');
    for(const btn of play.querySelectorAll('[data-hold],#pad [data-go],#wheel [data-go],#hudbot [data-go],#driving-views button,.v-top button:not(#task),#vs-top button,#um-trip')){
      const {go,hold}=btn.dataset;
      if(hold){cap(btn,hold==='h'?'Shift':hold.toUpperCase());continue}
      if(!go)continue;
      const key=primary[go]||duel[go]||(go===context?'F':extra[go]);
      if(!key)continue;
      if(!primary[go]&&go!==context){
        const code=key==='Space'?key:'Key'+key;
        if(assigned.has(code))continue;
        assigned.set(code,btn);
      }
      cap(btn,key);
    }
  }
  function rename(button,label){
    const key=button.querySelector('kbd.pc-key');
    button.textContent=label;
    if(key)button.appendChild(key);
  }
  return {sync,rename,setContext(id){context=id},action(code,inMatch){
    const btn=assigned.get(code);
    if(btn&&btn.isConnected&&!!duel[btn.dataset.go]===inMatch&&!btn.disabled&&btn.getClientRects().length)return btn.dataset.go;
  }};
};
