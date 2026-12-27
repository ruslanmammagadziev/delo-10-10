// Map gestures are independent from the driving controls. All picking and
// painting goes through the same CSS-pixel transform, including on high DPI.
window.KubachiTrackMap=function(canvas,{world,p,markers,read,choose,select,message}){
  const graph=window.RoadBuilder,C=canvas.getContext('2d');
  const {min,max,hypot,round}=Math;
  const clip=(v,a,b)=>min(b,max(a,v));
  let labels=[],W=0,H=0,cx=-592,cy=-154,k=0,frame=0,disposed=false,dragMark=null;
  const touches=new Map(),bounds=[[-2066,-2098],[1296,918]];
  const project=([x,z])=>[(x-cx)*k+W/2,(z-cy)*k+H/2];
  const unproject=([x,y])=>[(x-W/2)/k+cx,(y-H/2)/k+cy];
  const local=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const network=new Path2D(),unused=new Path2D(),houses=new Path2D();
  function trace(line,path){
    path.moveTo(...line[0]);
    for(let i=1;i<line.length;i++)path.lineTo(...line[i]);
  }
  for(const line of graph.lines)trace(line,network);
  for(const [x,z,X,Z] of world.atlas.roads){unused.moveTo(x,z);unused.lineTo(X,Z)}
  for(const line of world.atlas.buildings){trace(line,houses);houses.closePath()}
  function request(){
    if(disposed||frame)return;
    frame=requestAnimationFrame(()=>{frame=0;if(!disposed)paint()});
  }
  const low=()=>min((W-40)/3362,(H-36)/3016);
  function place(anchor,at,scale){
    k=clip(scale,low(),5.4);
    cx=clip(anchor[0]-(at[0]-W/2)/k,-2200,1400);
    cy=clip(anchor[1]-(at[1]-H/2)/k,-2190,1100);
    request();
  }
  function fit(){
    const {plan,anchors}=read(),src=plan?.points||bounds;
    if(!plan&&anchors.length){
      const [x,z]=anchors[0];
      if(x>=-1730&&x<370&&z>-1030&&z<600){
        place([-650,-174],[W/2-8,H/2],min((W-44)/2230,(H-54)/1810));return;
      }
    }
    const xx=src.map(pt=>pt[0]),zz=src.map(pt=>pt[1]);
    const a=min(...xx),b=max(...xx),c=min(...zz),d=max(...zz);
    place([(a+b)/2,(c+d)/2],[W/2-12,H/2],min((W-104)/max(140,b-a),(H-100)/max(120,d-c)));
  }
  function resize(){
    const rect=canvas.getBoundingClientRect(),s=min(2,devicePixelRatio||1);
    if(!rect.width||!rect.height)return;
    W=rect.width;H=rect.height;canvas.width=round(W*s);canvas.height=round(H*s);
    C.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    if(!k){
      if(read().plan)fit();else place([-650,-174],[W/2-8,H/2],min((W-44)/2230,(H-54)/1810));
    }else request();
  }
  function zoom(f,pt=[W/2,H/2]){place(unproject(pt),pt,k*f)}
  function paint(){
    const {plan,anchors,selected}=read();
    const bg=C.createLinearGradient(0,0,W*.35,H);
    bg.addColorStop(0,'#203e40');bg.addColorStop(.55,'#173138');bg.addColorStop(1,'#15272e');
    C.fillStyle=bg;C.fillRect(0,0,W,H);
    C.save();C.translate(W/2,H/2);C.scale(k,k);C.translate(-cx,-cy);
    const unit=[20,50,100,200,500,1000,2000].find(n=>n*k>37)||2000;
    C.strokeStyle='#cdebd915';C.lineWidth=.65/k;C.beginPath();
    for(let i=-30;i<31;i++){
      C.moveTo(i*unit,-2400);C.lineTo(i*unit,1400);C.moveTo(-2400,i*unit);C.lineTo(1600,i*unit);
    }
    C.stroke();
    C.fillStyle=k>.42?'#68828483':'#5b757790';C.fill(houses);
    C.lineCap=C.lineJoin='round';
    const stroke=(shape,width,color)=>{C.lineWidth=width/k;C.strokeStyle=color;C.stroke(shape)};
    stroke(unused,max(.95,k*2),'#69848967');
    const width=clip(k*7.5,1.6,11);
    stroke(network,width+1.8,'#10212b');stroke(network,width,'#94b8b8');
    if(plan){
      const line=new Path2D();trace(plan.points,line);
      stroke(line,9,'#26251bc4');stroke(line,5.4,'#ffca75');
    }
    C.restore();
    if(plan){
      // Arrow heads follow the route even where a bend changes orientation.
      let spacing=0;
      for(let i=1;i<plan.points.length;i++){
        const a=project(plan.points[i-1]),b=project(plan.points[i]);
        spacing+=distance(a,b);if(spacing<68)continue;
        spacing=0;C.save();C.translate(...b);C.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
        C.beginPath();C.moveTo(-4,-4);C.lineTo(2.5,0);C.lineTo(-4,4);
        C.lineWidth=2.1;C.strokeStyle='#8e511d';C.stroke();C.restore();
      }
    }
    function dot(x,y,r,color,border='#0b1c24'){
      C.beginPath();C.arc(x,y,r,0,Math.PI*2);C.fillStyle=color;C.fill();
      C.strokeStyle=border;C.lineWidth=2;C.stroke();
    }
    const [px,py]=project([p.x,p.z]);
    if(!anchors.some(a=>distance(project(a),[px,py])<22))dot(px,py,4,'#59acff','#ecf9ff');
    labels=[];
    const zones=[[W-58,3,W,164],[0,H-30,W,H],[0,0,45,42]];
    for(const {pt} of markers){
      const [x,y]=project(pt);zones.push([x-5,y-5,x+5,y+5]);
    }
    const pins=anchors.map(project);
    pins.forEach(([x,y])=>zones.push([x-17,y-19,x+17,y+19]));
    C.textBaseline='middle';C.textAlign='left';C.font='800 12px Nunito, sans-serif';
    for(const {label,pt} of markers){
      const [x,y]=project(pt);
      if(x<5||y<6||x>W-5||y>H-6)continue;
      const w=C.measureText(label).width+12;
      const off=[[8,-24],[-w-8,-24],[7,9],[-w-8,9],[-w/2,-39],[-w/2,20]];
      for(const [dx,dy] of off){
        const u=x+dx,v=y+dy;
        if(u<4||u+w>W-3||v<3||v+19>H-2||zones.some(([l,t,r,b])=>l<u+w+1&&r>u-1&&t<v+20&&b>v-1))continue;
        zones.push([u,v,u+w,v+19]);labels.push({u,v,w,pt});
        if(!pins.some(p=>distance(p,[x,y])<16))dot(x,y,3.6,'#fbe5ad');
        C.fillStyle='#102029e8';C.beginPath();C.roundRect(u,v,w,19,6);C.fill();
        C.fillStyle='#fff6e0';C.fillText(label,u+6,v+10);break;
      }
    }
    function drawPin([x,y],i){
      const last=i&&i===anchors.length-1;
      if(dragMark?.i===i)[x,y]=project(dragMark.pt);
      if(i===selected||dragMark?.i===i)dot(x,y,17,'#213435ac','#f9eac7');
      dot(x,y,12,!i?'#79edc7':last?'#fff4d4':'#ffbd62');
      C.fillStyle='#183138';C.font='1000 13px Nunito, sans-serif';C.textAlign='center';
      if(!last)C.fillText(i?String(i):'А',x,y+.6);
      else{
        C.fillRect(x-5,y-6,1.5,13);
        for(let a=0;a<4;a++)for(let b=0;b<3;b++)if((a+b)%2===0)C.fillRect(x-4+a*2.7,y-6+b*2.7,2.8,2.8);
      }
    }
    pins.forEach((pt,i)=>{if(i!==selected)drawPin(pt,i)});
    if(pins[selected])drawPin(pins[selected],selected);
    C.fillStyle='#10222ce6';C.beginPath();C.roundRect(6,H-29,unit*k+12,25,6);C.roundRect(W-119,H-23,113,20,6);C.fill();
    C.font='800 10px Nunito, sans-serif';C.textAlign='left';C.fillStyle='#cae2e3';
    C.fillText(unit+' м',12,H-17);
    C.fillRect(12,H-9,unit*k,1.8);
    C.textAlign='right';C.fillText('© OpenStreetMap',W-11,H-12);
  }
  let gesture;
  function pinch(){
    const [a,b]=touches.values();
    if(!b)return;
    gesture={type:'pinch',anchor:unproject([(a[0]+b[0])/2,(a[1]+b[1])/2]),scale:k,span:max(1,distance(a,b))};
    dragMark=null;request();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    const pt=local(e);touches.set(e.pointerId,pt);
    if(touches.size>1)return pinch();
    const {anchors,selected}=read();
    const nearest=anchors.map((a,i)=>[i,distance(project(a),pt)]).sort((a,b)=>a[1]-b[1])[0];
    const i=nearest&&nearest[1]<16?nearest[0]:-1;
    gesture={pt,anchor:unproject(pt),pin:i,type:'tap',selected};
  };
  canvas.onpointermove=e=>{
    if(!touches.has(e.pointerId)||!gesture)return;
    const at=local(e);touches.set(e.pointerId,at);
    const g=gesture;
    if(g.type==='pinch'){
      const [a,b]=touches.values();if(!b)return;
      place(g.anchor,[(a[0]+b[0])/2,(a[1]+b[1])/2],g.scale*distance(a,b)/g.span);return;
    }
    if(g.type==='tap'&&distance(at,g.pt)>6)g.type=g.pin>=0?'pin':'pan';
    if(g.type==='pan')place(g.anchor,at,k);
    if(g.type==='pin'){dragMark={i:g.pin,pt:graph.snap(...unproject(at))};request()}
  };
  function release(e){
    if(!touches.delete(e.pointerId))return;
    const g=gesture;gesture=null;dragMark=null;request();
    if(!g||e.type!=='pointerup'||g.type==='pinch'||g.type==='pan')return;
    if(g.type==='tap'&&g.pin>=0)return select(g.pin);
    const pt=local(e),raw=unproject(pt),snap=graph.snap(...raw);
    const hit=labels.find(({u,v,w})=>pt[0]>=u&&pt[0]<=u+w&&pt[1]>=v&&pt[1]<=v+19);
    if(hit&&g.type==='tap')return choose(hit.pt,undefined,false);
    if(distance(pt,project(snap))>clip(k*16,24,42))return message('Коснись светлой линии дороги или увеличь карту.');
    choose(snap,g.type==='pin'?g.pin:undefined,false);
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clip(-e.deltaY*.002,-.6,.6)),local(e))};
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);resize();
  return {fit,zoom,draw:request,focus:pt=>place(pt,[W/2,H/2],max(k,.82)),destroy(){
    disposed=true;resizeObserver.disconnect();cancelAnimationFrame(frame);touches.clear();
  }};
};