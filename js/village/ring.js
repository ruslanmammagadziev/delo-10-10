// One niello medallion opens the whole menu. Hold it, slide to a sector and
// let go, or tap twice. The nodes live outside #play: the HUD is redrawn while
// a finger may still be down, and a gesture must survive that.
window.KubachiRing=({play,icon,sectors,extras,center,go,back,seen})=>{
  const n=8,q=Math.PI*2/n,root=document.createElement('div');
  root.id='ring';
  const at=(r,a)=>[50+r*Math.sin(a),50-r*Math.cos(a)].map(v=>v.toFixed(2));
  const shape=k=>{
    const a=k*q-q/2+.025,b=k*q+q/2-.025;
    return 'M'+at(49,a)+'A49 49 0 0 1 '+at(49,b)+'L'+at(20,b)+'A20 20 0 0 0 '+at(20,a)+'z';
  };
  root.innerHTML='<div class="ring-veil" role="menu" aria-label="Меню игры" aria-hidden="true"><div class="ring-extra"></div>'+
    '<div class="ring-wheel"><svg viewBox="0 0 100 100" aria-hidden="true">'+Array.from({length:n},(_,k)=>'<path d="'+shape(k)+'"/>').join('')+'</svg>'+
    Array.from({length:n},(_,k)=>{const [x,y]=at(35,k*q);return '<button role="menuitem" tabindex="-1" data-sector="'+k+'" style="left:'+x+'%;top:'+y+'%"></button>'}).join('')+
    '<div class="ring-mid"><b></b><small></small></div><button class="ring-center" role="menuitem" tabindex="-1" hidden></button></div></div>'+
    '<p class="ring-tip" hidden>Удержи и веди пальцем</p>'+
    '<button id="tamga" aria-label="Меню" aria-haspopup="menu" aria-expanded="false" title="Меню · Q"></button>';
  play.after(root);
  const find=s=>root.querySelector(s),hub=find('#tamga'),wheel=find('.ring-wheel'),mid=find('.ring-mid'),tip=find('.ring-tip');
  const core=find('.ring-center');
  const marks=[...root.querySelectorAll('path')],keys=[...root.querySelectorAll('[data-sector]')];
  let list=[],picked=-1,extra=null,press=null,open=false;
  let hinted=!!seen(),until=0;
  tip.hidden=true;
  function hint(allowed){
    if(hinted)return;
    if(allowed&&!until)until=performance.now()+7200;
    if(until&&performance.now()>until)hinted=true;
    const hidden=hinted||!allowed;
    if(tip.hidden!==hidden)tip.hidden=hidden;
  }
  function pick(k,chip=null){
    picked=k;extra=chip;
    marks.forEach((e,i)=>e.classList.toggle('on',i===k));keys.forEach((e,i)=>e.classList.toggle('on',i===k));
    root.querySelectorAll('[data-extra]').forEach(e=>e.classList.toggle('on',e===chip));
    core.hidden=!core.dataset.extra||k>=0||!!chip&&chip!==core;
    mid.firstChild.textContent=k<0?'':list[k][1];
    mid.lastChild.textContent=!core.hidden?'':k<0?chip?chip.textContent:'Куда?':list[k][3];
  }
  function show(){
    if(open)return;
    open=true;list=sectors();
    const action=center?.();
    core.dataset.extra=action?.[0]||'';
    core.innerHTML=action?icon(action[2],34)+action[1]:'';
    keys.forEach((e,k)=>{e.innerHTML=icon(list[k][2],28)+list[k][1];e.classList.toggle('ph-new',!!list[k][4]);e.classList.toggle('ring-rp',list[k][0]==='nb:rp')});
    find('.ring-extra').innerHTML=extras().map(([id,label,ico])=>'<button role="menuitem" tabindex="-1" data-extra="'+id+'">'+icon(ico,18)+label+'</button>').join('');
    pick(-1);root.classList.add('open');hub.setAttribute('aria-expanded','true');find('.ring-veil').setAttribute('aria-hidden','false');
    tip.hidden=true;hinted=true;seen(true);
    back(hide);
  }
  function hide(){
    press=null;
    if(!open)return;
    open=false;root.classList.remove('open');hub.setAttribute('aria-expanded','false');find('.ring-veil').setAttribute('aria-hidden','true');back(null);
  }
  function choose(id){hide();go(id)}
  function aim(e){
    const r=wheel.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.hypot(x,y)/r.width;
    if(d>=.19&&d<=.52)return pick(Math.round((Math.atan2(x,-y)+Math.PI*2)/q)%n);
    if(d<=.175&&core.dataset.extra)return pick(-1,core);
    pick(-1,document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-extra]')||null);
  }
  root.onpointerdown=e=>{
    if(press||e.button||!open&&!e.target.closest('#tamga'))return;
    e.preventDefault();
    press={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,was:open,moved:open&&!e.target.closest('#tamga')};
    show();
    try{root.setPointerCapture(e.pointerId)}catch{}
    if(press.moved)aim(e);
  };
  root.onpointermove=e=>{
    if(e.pointerId!==press?.id)return;
    if(!press.moved&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<14)return;
    press.moved=true;aim(e);
  };
  root.onpointerup=e=>{
    if(e.pointerId!==press?.id)return;
    const {was,moved,time}=press;press=null;
    if(moved)aim(e);
    if(picked>=0)return choose(list[picked][0]);
    if(extra)return choose(extra.dataset.extra);
    // A short first tap leaves the wheel open for a second one.
    if(was||moved||e.timeStamp-time>450)hide();
  };
  root.onpointercancel=e=>{if(e.pointerId===press?.id)hide()};
  // The page opened by the gesture must not receive its compatibility click.
  root.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
  root.oncontextmenu=e=>e.preventDefault();
  // Screen readers and the keyboard click without a pointer.
  root.onclick=e=>{
    if(e.detail)return;
    const btn=e.target.closest('button');
    if(btn===hub)return open?hide():show();
    if(btn&&open)choose(btn.dataset.extra||list[btn.dataset.sector][0]);
  };
  function key(e){
    if(e.key==='Escape'||e.code==='KeyQ')hide();
    else if(/^Arrow(Left|Right|Up|Down)$/.test(e.key))pick((picked+(/Right|Down/.test(e.key)?1:picked<0?n:n-1))%n);
    else if((e.key==='Enter'||e.key===' ')&&picked>=0)choose(list[picked][0]);
    else if(e.key==='Enter'&&!core.hidden)choose(core.dataset.extra);
    else return;
    e.preventDefault();
  }
  return {show,hide,key,hint,get open(){return open}};
};
