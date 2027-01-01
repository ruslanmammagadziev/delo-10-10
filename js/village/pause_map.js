// A transparent street atlas over the paused frame. All dimensions below are
// CSS pixels. The navigator supplies exactly the same route as the driving HUD.
window.KubachiPauseMap=function({box,p,atlas,spots,names,navigation,context,course,locked,target,choose}){
  const find=s=>box.querySelector(s),canvas=find('#pause-atlas'),ctx=canvas.getContext('2d');
  const summary=find('.pause-destination'),clear=find('[data-chart=clear]');
  const {min,max,hypot,round}=Math,clip=(v,a,b)=>min(b,max(a,v));
  const gold='#ffda8e',mint='#8bffe0',ink='#102427';
  let W,H,k,cx,cz,frame=0,hits=[],route,id,manual=false,down=null,previous='';
  let people=[],peopleKey='',onGroup,onPlace,focusKey;
  const project=([x,z])=>[(x-cx)*k+W/2,(z-cz)*k+H/2];
  const world=([x,y])=>[(x-W/2)/k+cx,(y-H/2)/k+cz];
  const local=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  const streets=new Path2D(),lanes=new Path2D(),houses=new Path2D();
  function trace(line,path){
    path.moveTo(line[0][0],line[0][1]);
    for(let i=1;i<line.length;i++)path.lineTo(line[i][0],line[i][1]);
  }
  for(const line of RoadBuilder.lines)trace(line,streets);
  for(const [x,z,X,Z] of atlas.roads){lanes.moveTo(x,z);lanes.lineTo(X,Z)}
  for(const line of atlas.buildings){trace(line,houses);houses.closePath()}

  function raceLine(){
    if(typeof course?.at!=='function'||!course.length)return;
    const points=[];
    for(let m=0;m<course.length;m+=6)points.push(course.at(m));
    points.push(course.at(course.length));
    return {points,length:course.length};
  }
  const race=raceLine();
  function update(){
    id=target();
    route=race||(id!=null&&spots[id]?navigation.plan(spots[id],performance.now(),true):null);
    clear.hidden=locked||!route;
    const title=race?course.name||'Трасса':names[id];
    const hint=locked?'Заезд идёт':'Нажми на карту, чтобы проложить маршрут';
    summary.textContent=route?title+' · '+KubachiPauseMap.distance(route.length):hint;
    summary.classList.toggle('marked',!!route);
  }
  function fit(){
    manual=false;
    cx=p.x;cz=p.z;k=max(W/1560,H/1360);
    const others=people.filter(v=>v.d!=null);
    if(route||others.length){
      let l=cx,r=cx,t=cz,b=cz;
      function include(x,z){l=min(l,x);r=max(r,x);t=min(t,z);b=max(b,z)}
      for(const [x,z] of route?.points||[])include(x,z);
      for(const v of others)include(v.x,v.z);
      cx=(l+r)/2;cz=(t+b)/2;
      k=min((W-92)/max(620,r-l),(H-68)/max(450,b-t));
    }
    k=clip(k,.025,3);request();
  }
  function resize(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const initial=!W;
    W=canvas.clientWidth;H=canvas.clientHeight;
    const dpr=min(2,window.devicePixelRatio||1);
    canvas.width=round(W*dpr);canvas.height=round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(initial||!manual)fit();else request();
  }
  function request(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
  }
  function stroke(path,color,width){
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(path);
  }
  function dot(x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();
  }
  // Group nearby players at the current zoom, keeping the local arrow free.
  function drawPeople(px,py,reserved){
    const groups=[];
    for(const v of people){
      if(v.d==null)continue;
      const [x,y]=project([v.x,v.z]);
      if(x<8||x>W-8||y<8||y>H-8)continue;
      const group=groups.find(g=>hypot(g.x-x,g.y-y)<28);
      if(group)group.members.push(v);else groups.push({x,y,members:[v]});
    }
    const selected=g=>g.members.some(v=>v.key===focusKey);
    groups.sort((a,b)=>Number(selected(b))-Number(selected(a)));
    for(const {x,y,members} of groups){
      const first=members.find(v=>v.key===focusKey)||members[0],n=members.length;
      const color=first.partner||first.u.relation==='friend'?'#9bcdff':mint;
      const short=Array.from(first.name||'Игрок');
      const text=short.slice(0,14).join('')+(short.length>14?'…':'')+(n>1?' +'+(n-1):'');
      const w=ctx.measureText(text).width;
      const close=hypot(px-x,py-y)<32;
      const u=close?clip(px+(px>W*.65?-38:38),12,W-12):x;
      const v=close?clip(py-15,12,H-12):y;
      if(close){
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=1.5;ctx.strokeStyle=color;ctx.stroke();
      }
      dot(u,v,first.key===focusKey?14:10,color+'45');dot(u,v,7,ink);dot(u,v,4.7,color);
      reserved.push([u-12,v-12,u+12,v+12]);
      hits.push({a:u-14,b:v-14,c:u+14,d:v+14,members});
      if(reserved.length>48)continue;
      for(const [X,Y] of [[u+14,v],[u-w-14,v],[u-w/2,v-22],[u-w/2,v+22]]){
        if(X<9||Y<13||X+w>W-9||Y>H-13||reserved.some(([a,b,c,d])=>X<c&&X+w>a&&Y-10<d&&Y+10>b))continue;
        reserved.push([X-3,Y-11,X+w+3,Y+11]);hits.push({a:X-3,b:Y-11,c:X+w+3,d:Y+11,members});
        ctx.strokeStyle='#07191ee6';ctx.lineWidth=4;ctx.strokeText(text,X,Y);
        ctx.fillStyle=color;ctx.fillText(text,X,Y);break;
      }
    }
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.lineCap=ctx.lineJoin='round';
    ctx.save();ctx.translate(W/2,H/2);ctx.scale(k,k);ctx.translate(-cx,-cz);
    ctx.fillStyle='#ecfff72b';ctx.fill(houses);
    stroke(lanes,'#edfff673',1.15/k);
    stroke(streets,'#12242366',3.6/k);
    stroke(streets,'#f2fcf9bf',2.1/k);
    ctx.restore();
    const [px,py]=project([p.x,p.z]);
    const reserved=[[px-21,py-21,px+21,py+21],[W-46,0,W,62]];
    if(route){
      const line=route.points.map(project);
      const path=new Path2D(),legs=new Path2D();
      for(let i=1;i<line.length;i++){
        const part=!race&&(i===1||i===line.length-1)?legs:path;
        part.moveTo(...line[i-1]);part.lineTo(...line[i]);
      }
      stroke(path,'#0c3932de',6);stroke(path,mint,3.6);
      ctx.setLineDash([3,5]);stroke(legs,ink,4);stroke(legs,gold,2.5);ctx.setLineDash([]);
      const [x,y]=line.at(-1);
      const top=y-(hypot(px-x,py-y)<24?19:0);
      reserved.push([x-14,top-31,x+(race?25:14),y+5]);
      ctx.save();ctx.translate(x,top);
      if(race){
        const pole=new Path2D('M0 0V-27');
        stroke(pole,ink,4);stroke(pole,gold,2);
        ctx.fillStyle=ink;ctx.fillRect(1,-27,22,17);
        ctx.fillStyle='#fffef6';
        for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2===0)ctx.fillRect(2+i*5,-26+j*5,5,5);
      }else{
        const pin=new Path2D('M0 1Q-11 -11 -11 -16A11 11 0 1 1 11 -16Q11 -11 0 1Z');
        stroke(pin,ink,3);ctx.fillStyle=gold;ctx.fill(pin);dot(0,-16,4.5,ink);
      }
      ctx.restore();
    }
    hits=[];
    ctx.font='800 '+(W>620?14:12)+'px Nunito, sans-serif';ctx.textBaseline='middle';
    if(people.length)drawPeople(px,py,reserved);
    // Allocate label space in priority order. Never cover the heading or pin.
    for(const i of [0,3,5,2,6,4,9,1,8,10,7,11,17,12,18,19]){
      if(!spots[i]||id===i)continue;
      const [x,y]=project(spots[i]),label=names[i],w=ctx.measureText(label).width;
      if(x<15||x>W-15||y<18||y>H-18)continue;
      const pos=[[x+10,y],[x-w-10,y],[x-w/2,y-19],[x-w/2,y+19]];
      for(const [u,v] of pos){
        const a=min(x-6,u)-3,b=min(y-6,v-9),c=max(x+6,u+w)+3,d=max(y+6,v+9);
        if(a<7||b<5||c>W-7||d>H-5||reserved.some(([l,t,r,h])=>a<r+4&&c>l-4&&b<h+5&&d>t-5))continue;
        reserved.push([a,b,c,d]);hits.push({a,b,c,d,i});
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);
        ctx.fillStyle=ink;ctx.fillRect(-4.5,-4.5,9,9);
        ctx.fillStyle=gold;ctx.fillRect(-3,-3,6,6);ctx.restore();
        ctx.lineWidth=3.6;ctx.strokeStyle='#101d20d9';ctx.strokeText(label,u,v);
        ctx.fillStyle='#fffef6';ctx.fillText(label,u,v);break;
      }
    }
    if(!race&&py>42&&px>67&&px<W-67){
      const near=[0,3,5,2,6,4,9,1,8,10,7,11,17].find(i=>spots[i]&&hypot(spots[i][0]-p.x,spots[i][1]-p.z)<25);
      if(near!=null&&id!==near&&k<1&&!hits.some(h=>h.i===near)){
        const text=names[near],width=ctx.measureText(text).width;
        const x=px-width/2,y=py-33;
        if(!reserved.slice(1).some(([a,b,c,d])=>x<c&&x+width>a&&y-9<d&&y+9>b)){
          ctx.strokeStyle='#102128df';ctx.lineWidth=4;ctx.strokeText(text,x,y);
          ctx.fillStyle=mint;ctx.fillText(text,x,y);
          hits.push({a:x-2,b:y-10,c:x+width+2,d:y+10,i:near});
        }
      }
    }
    ctx.save();ctx.translate(px,py);ctx.rotate(p.a);
    dot(0,0,22,'#68ffd635');dot(0,0,15,'#092125bc');
    ctx.lineWidth=1.3;ctx.strokeStyle=mint;ctx.stroke();
    const arrow=new Path2D('M11 0L-8 -8L-5 0L-8 8Z');
    ctx.fillStyle=mint;ctx.fill(arrow);stroke(arrow,'#ffffff',1.2);ctx.restore();
  }

  function select(i,x,z){
    if(locked)return;
    choose(i,x,z);update();fit();
  }
  function pan(x,z){
    manual=true;
    cx=clip(x,-2200,1400);cz=clip(z,-2200,1190);request();
  }
  function zoom(factor,at=[W/2,H/2]){
    const [x,z]=world(at);
    k=clip(k*factor,min(W/3600,H/3390),3);
    pan(x-(at[0]-W/2)/k,z-(at[1]-H/2)/k);
  }
  canvas.onwheel=e=>{
    e.preventDefault();zoom(Math.exp(-clip(e.deltaY,-120,120)*.003),local(e));
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    down={pointer:e.pointerId,start:local(e),cx,cz};
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==down?.pointer)return;
    const [x,y]=local(e),dx=x-down.start[0],dy=y-down.start[1];
    if(!down.moved&&hypot(dx,dy)<6)return;
    down.moved=true;pan(down.cx-dx/k,down.cz-dy/k);
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==down?.pointer)return;
    const {moved}=down;down=null;
    if(moved||locked)return;
    const [x,y]=local(e),hit=hits.find(h=>x>=h.a&&x<=h.c&&y>=h.b&&y<=h.d);
    if(hit?.members)return onGroup?.(hit.members);
    if(hit)return onPlace?onPlace(hit.i):select(hit.i);
    const [u,v]=world([x,y]);
    if(u>=-2200&&u<=1400&&v>=-2200&&v<=1190)select('pin',u,v);
  };
  canvas.onlostpointercapture=()=>{down=null};
  find('[data-chart=in]').onclick=()=>zoom(1.45);
  find('[data-chart=out]').onclick=()=>zoom(1/1.45);
  find('[data-chart=fit]').onclick=fit;
  clear.onclick=()=>select(null);

  update();resize();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  // Passengers, live races and a selected friend can move during pause.
  function refresh(){
    context();
    const goal=spots[target()];
    const key=[round(p.x),round(p.z),round(p.a*20),target(),goal?.[0],goal?.[1]].join('/');
    if(!previous){previous=key;return}
    if(previous===key)return;
    previous=key;update();
    if(manual||race)request();else fit();
  }
  refresh();
  const timer=setInterval(refresh,350);
  return {
    select,fit,
    browse(openPlace,openGroup){onPlace=openPlace;onGroup=openGroup},
    people(rows,selected){
      const key=rows.map(v=>[v.key,v.name,v.color,round(v.x),round(v.z)]).join('|');
      if(key===peopleKey&&selected===focusKey)return;
      const first=!people.length&&rows.length;
      people=rows;focusKey=selected;peopleKey=key;
      if(first&&!manual)fit();else request();
    },
    locate(x,z){
      if(!Number.isFinite(x)||!Number.isFinite(z))return;
      k=max(k,min(W/630,H/440));pan(x,z);
    },
    dispose(){clearInterval(timer);observer.disconnect();cancelAnimationFrame(frame)}
  };
};

KubachiPauseMap.distance=d=>d>=1000?(d/1000).toFixed(1).replace('.',',')+' км':Math.round(d)+' м';
KubachiPauseMap.markup=`
  <section class="pause-map" aria-label="Карта села">
    <div class="pause-plot">
      <canvas id="pause-atlas" aria-label="Карта с твоим местоположением и маршрутом"></canvas>
      <span aria-hidden="true" class="pause-north">С<svg viewBox="0 0 20 22" width="18" height="21"><path d="M10 0L19 21L10 16L1 21Z" fill="currentColor"/><path d="M10 2V15L17 19Z" fill="#30413f"/></svg></span>
    </div>
    <div class="pause-footer">
      <span class="pause-destination" role="status"></span>
      <button data-chart="clear" hidden aria-label="Снять метку" title="Снять метку">Снять</button>
      <div class="pause-tools">
        <button data-chart="out" aria-label="Отдалить">−</button>
        <button data-chart="fit" aria-label="Показать весь маршрут" title="Вернуть обзор">
          <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg>
        </button>
        <button data-chart="in" aria-label="Приблизить">+</button>
      </div>
    </div>
  </section>`;
