// Небольшая мастерская. Элементы орнамента проявляются по мере работы.
window.KubachiEngrave = function(el,ping,complete,shared=false,pattern=0){
  const board=el.querySelector('.engrave'), line=el.querySelector('.craft-note');
  const points=[[0,-95],[28,-58],[12,-28],[0,-54],[-12,-28],[-28,-58],[0,-95]];
  const path='M0 -95 Q23 -82 28 -58 Q30 -34 12 -28 Q-2 -26 0 -54 Q2 -26 -12 -28 Q-30 -34 -28 -58 Q-23 -82 0 -95';
  const defs='<defs><linearGradient id="silver" x2=".85" y2="1"><stop stop-color="#7695a8"/><stop offset=".34" stop-color="#fffee9"/><stop offset=".55" stop-color="#9caeb7"/><stop offset=".9" stop-color="#faf7e9"/><stop offset="1" stop-color="#829ca7"/></linearGradient></defs>';
  const petals=Array.from({length:8},(_,i)=>'<g transform="rotate('+i*45+')"><path d="'+path+'" fill="#1a4050" stroke="url(#silver)" stroke-width="3"/><path d="M0 -86 Q-21 -64 -10 -48 Q0 -76 10 -48 Q21 -64 0 -86" fill="url(#silver)"/><circle cy="-71" r="4" fill="#da8d43"/></g>').join('');
  let step=0,miss=0,closed=false,timer;
  function render(){
    const done=step===points.length;
    board.innerHTML=defs+'<circle r="113" fill="url(#silver)"/><circle r="106" fill="#132c39" stroke="#314955" stroke-width="3"/><circle r="101" fill="none" stroke="#eadbb6" stroke-dasharray="1 6.05" stroke-linecap="round" stroke-width="3"/>'+
      '<g opacity="'+(done?1:.13+step*.065)+'">'+petals+'</g><circle r="21" fill="url(#silver)"/><circle r="16" fill="#156370"/><circle r="11" fill="#21938b"/><circle cx="-4" cy="-4" r="4" fill="#abedcc"/>'+
      (done?'':'<path d="'+path+'" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 3"/><polyline points="'+points.slice(0,step).join(' ')+'" fill="none" stroke="#ffc365" stroke-width="3"/>'+
      points.slice(0,6).map(([x,y],i)=>{
        const active=i===step%6;
        return '<circle class="'+(active?'spark':'')+'" cx="'+x+'" cy="'+y+'" r="'+(active?9:5)+'" fill="'+(active?'#ffc354':i<step?'#c38841':'#fff9eb')+'" stroke="'+(active?'white':'#192b40')+'" stroke-width="2"/>';
      }).join(''));
    if(pattern){
      const path=board.querySelector('polyline');
      if(path){
        const layer=document.createElementNS('http://www.w3.org/2000/svg','g');
        for(const node of [path.previousElementSibling,path,...board.querySelectorAll(':scope > circle[cx]')])layer.appendChild(node);
        layer.setAttribute('transform','rotate('+pattern*90+')');board.appendChild(layer);
      }
    }
    line.textContent=done?'Готово! Восемь лепестков из одного узора.':step+' / 7'+(shared?' · Общий узор':'  ·  За точность +'+Math.max(0,40-miss*10)+' ✦');
  }
  function touch(e){
    if(closed)return;
    const p=board.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
    const point=p.matrixTransform(board.getScreenCTM().inverse());
    const {x,y}=point.matrixTransform(board.createSVGMatrix().rotate(-pattern*90));
    const [u,v]=points[step];
    if(Math.hypot(x-u,y-v)>14){
      if(e.type==='pointerdown'){miss++;render();}
      return;
    }
    step++;ping();render();
    if(step===points.length){
      closed=true;timer=setTimeout(()=>complete(Math.max(0,40-miss*10)),1150);
    }
  }
  board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);touch(e);};
  board.onpointermove=e=>{if(board.hasPointerCapture(e.pointerId))touch(e);};
  render();
  return ()=>clearTimeout(timer);
};
