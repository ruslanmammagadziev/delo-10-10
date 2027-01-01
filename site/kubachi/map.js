export function parsePoint(text){
  const pair=text.trim().match(/^(\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(\d{1,2}(?:[.,]\d+)?)$/);
  if(!pair)return null;
  const [lat,lon]=pair.slice(1).map(s=>Number(s.replace(',','.')));
  return Math.abs(lat-42.0868)<.2&&Math.abs(lon-47.6019)<.25?{lat,lon}:null;
}
export function mapLink({lat,lon}){
  return 'https://yandex.ru/maps/?pt='+lon+','+lat+'&z=18';
}
export async function plan(input){
  const el=document.querySelector('#plan'),info=document.querySelector('#mapstate'),verify=document.querySelector('#verify');
  const canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d');
  let g,x=0,z=0,k=1,w,h,drag,frame;
  const labels=[['Базар',0,0],['Школа',-190,36],['Башня',108,112],['Комбинат',-457,-955],['Отель',-1571,175]];
  const fromGPS=p=>[(p.lon-g.lon)*g.dx,(g.lat-p.lat)*g.dz];
  function update(center){
    const p=parsePoint(input.value);
    verify.hidden=!p;
    if(p)verify.href=mapLink(p);
    input.setCustomValidity(!p&&input.value?'Нужны широта и долгота места в окрестностях Кубачи.':'');
    if(g){
      if(center&&p){[x,z]=fromGPS(p);k=Math.max(2,k)}
      info.textContent=p?'Точка отмечена. Её можно перенести касанием.':'';
      redraw();
    }
  }
  input.addEventListener('input',()=>update(true));
  try{
    g=await (await fetch('/kubachi/plan.json')).json();
  }catch{
    info.textContent='Не удалось открыть схему. Можно вставить координаты вручную.';
    return;
  }
  el.hidden=false;
  k=Math.max(.55,canvas.clientWidth/550);
  function redraw(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(draw);
  }
  function draw(){
    const d=Math.min(devicePixelRatio||1,2);
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    ctx.setTransform(d,0,0,d,0,0);
    ctx.clearRect(0,0,w,h);
    const sx=t=>(t-x)*k+w/2,sz=t=>(t-z)*k+h/2;
    const visible=(u,v,r)=>u>-r&&v>-r&&u<w+r&&v<h+r;
    function line(arr){
      ctx.moveTo(sx(arr[0]),sz(arr[1]));
      for(let j=2;j<arr.length;j+=2)ctx.lineTo(sx(arr[j]),sz(arr[j+1]));
    }
    ctx.lineJoin=ctx.lineCap='round';
    ctx.fillStyle='#384e5a';
    for(const a of g.houses){
      if(!visible(sx(a[0]),sz(a[1]),80*k))continue;
      ctx.beginPath();line(a);ctx.fill();
    }
    for(const [kind,,a] of g.roads){
      const size=/primary|secondary|tertiary/.test(kind)?6:/path|foot|steps/.test(kind)?1.5:3.6;
      ctx.beginPath();line(a);
      ctx.lineWidth=Math.max(1.8,size*k)+1.4;ctx.strokeStyle='#1b3442';ctx.stroke();
      ctx.lineWidth-=1.4;ctx.strokeStyle=size===6?'#8affe1':'#8ba6b3';ctx.stroke();
    }
    function label(name,u,v,font,color){
      ctx.font=font+'px Arial';ctx.textAlign='center';ctx.lineWidth=4;
      ctx.strokeStyle='#112430';ctx.strokeText(name,u,v);ctx.fillStyle=color;ctx.fillText(name,u,v);
    }
    if(k>1.3){
      const used=[];
      for(const [,name,a] of g.roads){
        if(!name)continue;
        const i=Math.floor(a.length/4)*2;
        const u=sx(a[i]),v=sz(a[i+1]);
        if(!visible(u,v,0)||used.some(([b,c])=>Math.abs(u-b)<156&&Math.abs(c-v)<32))continue;
        used.push([u,v]);label(name.replace('улица ','ул. '),u,v,12,'#c2dadd');
      }
    }
    for(const [name,b,c] of labels){
      if(k<.52&&['Школа','Башня'].includes(name))continue;
      const u=sx(b),v=sz(c);
      if(visible(u,v,20)){
        ctx.fillStyle='#ffe0a2';ctx.beginPath();ctx.arc(u,v,4,0,Math.PI*2);ctx.fill();
        label(name,u,v-10,15,'#fffaf1');
      }
    }
    const p=parsePoint(input.value);
    if(p){
      const [b,c]=fromGPS(p);
      ctx.save();ctx.translate(sx(b),sz(c));
      ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-3,-6,-13,-13,-13,-22);
      ctx.arc(0,-22,13,Math.PI,0);ctx.bezierCurveTo(13,-13,3,-6,0,0);
      ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#fd6455';ctx.fill();
      ctx.beginPath();ctx.arc(0,-22,5,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.restore();
    }
    ctx.strokeStyle='#b2c9d4';ctx.lineWidth=1.5;
    const m=[10,20,50,100,200,500].find(n=>n*k>=38)||500;
    ctx.beginPath();ctx.moveTo(12,h-13);ctx.lineTo(12,h-9);ctx.lineTo(12+m*k,h-9);ctx.lineTo(12+m*k,h-13);ctx.stroke();
    label(m+' м',12+m*k/2,h-16,12,'#c7e3eb');
  }
  function setPoint(px,pz){
    input.value=(g.lat-pz/g.dz).toFixed(6)+', '+(g.lon+px/g.dx).toFixed(6);
    update(false);
  }
  function zoom(factor){
    const p=parsePoint(input.value);
    if(p){
      const [a,b]=fromGPS(p);
      if(Math.abs(x-a)*k<w/2&&Math.abs(z-b)*k<h/2){x=a;z=b}
    }
    k=Math.max(.16,Math.min(11,k*factor));redraw();
  }
  el.querySelectorAll('.zoom button').forEach((btn,i)=>btn.onclick=()=>zoom(i ? .62 : 1.6));
  el.querySelectorAll('[data-focus]').forEach(btn=>btn.onclick=()=>{
    [x,z]=btn.dataset.focus.split(',').map(Number);k=1.75;redraw();
  });
  canvas.onpointerdown=e=>{
    if(!e.isPrimary){drag=null;return}
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x,z,u:e.clientX,v:e.clientY,moved:false};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.u,dz=e.clientY-drag.v;
    if(!drag.moved&&Math.hypot(dx,dz)<5)return;
    drag.moved=true;x=drag.x-dx/k;z=drag.z-dz/k;redraw();
  };
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.moved){
      const r=canvas.getBoundingClientRect();
      setPoint(x+(e.clientX-r.left-w/2)/k,z+(e.clientY-r.top-h/2)/k);
    }
    drag=null;
  };
  canvas.onpointercancel=()=>{drag=null};
  canvas.onkeydown=e=>{
    const moves={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    if(e.key==='Enter'){e.preventDefault();setPoint(x,z)}
    else if(moves[e.key]){
      e.preventDefault();const [a,b]=moves[e.key];x+=a*15/k;z+=b*15/k;redraw();
    }
  };
  new ResizeObserver(redraw).observe(canvas);update(true);
}
