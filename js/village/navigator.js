// Reuse the surveyed driving network, including the safe approaches to
// tight junctions. Dashed connectors are the walk to/from the nearest road.
window.KubachiNavigator=function(p,roads){
  const {hypot,abs,min,max,sin,cos,atan2,PI,round}=Math;
  const distance=(a,b)=>hypot(b[0]-a[0],b[1]-a[1]);
  const gold='#ffcb6e',mint='#68f3c9',ink='#10252b';
  let course,anchor,goal,nextPlan=0,nextDraw=0,canvas,info;
  const nodes=[];
  // Index the visible streets once instead of visiting the atlas every frame.
  const cells=new Map();
  function index(){
    for(const [x,z,X,Z] of roads){
      const i=nodes.push([x,z,X,Z])-1;
      for(let u=Math.floor(min(x,X)/100);u<=Math.floor(max(x,X)/100);u++)
        for(let v=Math.floor(min(z,Z)/100);v<=Math.floor(max(z,Z)/100);v++){
          const id=u*1000+v;
          if(!cells.has(id))cells.set(id,[]);
          cells.get(id).push(i);
        }
    }
  }
  function plan(spot,now,full){
    const here=[p.x,p.z],delta=goal?distance(spot,goal):Infinity;
    const change=!course||delta>8;
    // Replan before the old road entry can fall behind the 8 m
    // lookahead at speed, even on a device with a slow HUD refresh.
    const travelled=anchor?distance(anchor,here):0;
    if(change||full||travelled>6||now>nextPlan&&(travelled>3.5||delta>1)){
      nextPlan=now+410;
      anchor=here;goal=spot.slice(0,2);
      const path=RoadBuilder.directions(...here,...goal);
      const direct=distance(here,goal);
      const use=path&&direct>7&&distance(here,path[0])+distance(goal,path.at(-1))<direct*1.18;
      course=use?path:[];nextDraw=0;
    }
    const end=[spot[0],spot[1]],near=distance(here,end)<7;
    const points=near?[here,end]:[here,...course,end];
    let length=0,aim,turn='',toTurn=0;
    for(let i=1;i<points.length;i++){
      length+=distance(points[i-1],points[i]);
      if(!aim&&length>=8)aim=points[i];
      if(!turn&&i>1&&i<points.length-2&&length>=4){
        const [a,b]=points[i-1],[x,z]=points[i],[X,Z]=points[i+1];
        const angle=atan2(Z-z,X-x)-atan2(z-b,x-a);
        if(cos(angle)<.77&&cos(angle)>-.99){turn=sin(angle)>0?'↱':'↰';toTurn=length}
      }
    }
    return {points,length,aim:aim||end,near,
      hint:near?'На месте':!course.length?'К метке':distance(here,course[0])>12?'К дороге':
        turn&&toTurn<=100?turn+'  '+round(toTurn)+' м':length<65?'К метке':'По дороге'};
  }
  function stroke(c,col,w){
    c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function trace(c,pts,x,z,wide){
    c.save();c.lineCap=c.lineJoin='round';
    const ends=[1,pts.length-1];
    c.beginPath();
    for(const i of new Set(ends)){
      c.moveTo(x(...pts[i-1]),z(...pts[i-1]));c.lineTo(x(...pts[i]),z(...pts[i]));
    }
    c.setLineDash(wide?[6,6]:[3,5]);
    if(!wide)stroke(c,'#0b2c29a1',5);
    stroke(c,wide?gold:'#ffe2a4',wide?4:3);
    c.setLineDash([]);c.beginPath();
    for(let i=1;i<pts.length-1;i++){
      const a=x(...pts[i]),b=z(...pts[i]);
      if(wide||i===1||i===pts.length-2){c.lineTo(a,b);continue}
      // Round only the few pixels at a bend. Keep adjacent forks separate.
      const X=x(...pts[i-1])-a,Z=z(...pts[i-1])-b;
      const U=x(...pts[i+1])-a,V=z(...pts[i+1])-b;
      const r=min(.45,7/(hypot(X,Z)||1)),s=min(.45,7/(hypot(U,V)||1));
      c.lineTo(a+r*X,b+r*Z);c.quadraticCurveTo(a,b,a+s*U,b+s*V);
    }
    if(wide){stroke(c,ink,10);stroke(c,mint,6)}
    else{
      stroke(c,'#01282057',14.5);stroke(c,'#123a35b0',12);
      stroke(c,'#d4fff2dc',10.5);stroke(c,'#5ac4a1ce',7.4);
    }
    c.restore();
  }
  function overview(c,spot,x,z){
    if(!spot)return;
    const {points}=plan(spot,performance.now(),true);
    trace(c,points,x,(_,v)=>z(v),true);
    c.beginPath();c.arc(x(spot[0]),z(spot[1]),20,0,2*PI);stroke(c,gold,4);
  }
  function render(el,spot,angle){
    if(!el)return;
    el.hidden=!spot;
    if(!spot){course=info=null;return}
    if(!nodes.length)index();
    const now=performance.now();
    if(canvas!==el.firstChild){canvas=el.firstChild;nextDraw=0}
    if(info&&now<nextDraw&&distance(spot,goal)<1)return info;
    const nav=info=plan(spot,now,false),c=canvas.getContext('2d');
    nextDraw=now+85;
    const w=184,h=156,u=92,v=78;
    const k=.69-min(.31,abs(p.speed||0)*.014);
    const a=cos(angle),b=sin(angle);
    const x=(X,Z)=>u+k*((Z-p.z)*a-(X-p.x)*b);
    const z=(X,Z)=>v-k*((X-p.x)*a+(Z-p.z)*b);
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,w,h);
    c.lineCap=c.lineJoin='round';
    const shade=c.createRadialGradient(u,v,4,u,v,v);
    shade.addColorStop(0,'#011c1c4a');shade.addColorStop(1,'#011c1c00');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    const reach=135/k,seen=new Set();
    c.beginPath();
    for(let i=Math.floor((p.x-reach)/100);i<=Math.floor((p.x+reach)/100);i++)
      for(let j=Math.floor((p.z-reach)/100);j<=Math.floor((p.z+reach)/100);j++)
        for(const n of cells.get(i*1000+j)||[]){
          if(seen.has(n))continue;
          seen.add(n);
          const [A,B,X,Z]=nodes[n];c.moveTo(x(A,B),z(A,B));c.lineTo(x(X,Z),z(X,Z));
        }
    stroke(c,'#0a242472',4.35);stroke(c,'#defff4ae',2.35);
    trace(c,nav.points,x,z,false);
    // Dissolve the streets into the scenery. Only the compass, destination
    // and rider stay crisp; the scene is visible through the map itself.
    c.save();c.translate(u,v);c.scale(u,v);
    const edge=c.createRadialGradient(0,0,.6,0,0,1);
    edge.addColorStop(0,'white');edge.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in';c.fillStyle=edge;c.fillRect(-1,-1,2,2);
    c.restore();
    // Keep the destination visible when it is outside this street view.
    const dx=x(...spot)-u,dz=z(...spot)-v;
    const scale=max(1,hypot(dx/(u-15),dz/(v-15)));
    c.save();
    const northX=u-a*(u-12),northZ=v+b*(v-12);
    if(hypot(northX-u-dx/scale,northZ-v-dz/scale)>19){
      c.textAlign='center';c.textBaseline='middle';c.font='bold 12px sans-serif';
      c.strokeStyle='#10201dbb';c.lineWidth=2.5;c.fillStyle='#e4fff4';
      c.strokeText('N',northX,northZ);c.fillText('N',northX,northZ);
    }
    c.translate(u+dx/scale,v+dz/scale);c.fillStyle='#ffdc8b';c.beginPath();
    if(scale>1){
      c.rotate(atan2(dz,dx));c.moveTo(8,0);c.lineTo(-5,-6);c.lineTo(-2,0);c.lineTo(-5,6);
    }else{c.arc(0,0,6,0,PI*2)}
    c.closePath();stroke(c,'#2e241dd4',3.3);c.fill();c.restore();
    c.beginPath();c.arc(u,v,14,0,2*PI);c.fillStyle='#0d2f2b70';c.fill();stroke(c,'#d9fff2a8',1.2);
    c.beginPath();c.moveTo(u,v-12);c.lineTo(u+8,v+9);c.lineTo(u,v+5);c.lineTo(u-8,v+9);c.closePath();
    stroke(c,'#0e3432dc',3);c.fillStyle='#f3fff9';c.fill();
    const behind=cos(atan2(nav.aim[1]-p.z,nav.aim[0]-p.x)-angle)<-.58;
    if(behind&&!nav.near)nav.hint='Развернись';
    return nav;
  }
  return {render,overview,plan};
};
