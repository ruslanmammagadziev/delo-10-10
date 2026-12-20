// Габариты машины в координатах Three.js. Оси кузова X=(cos,-sin), Z=(sin,cos).
window.KubachiContacts=(()=>{
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const delta=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function contact(x,z,a,w,l,c){
    const u=Math.cos(a),v=Math.sin(a),dx=x-c.x,dz=z-c.z;
    if(c.type==='circle'){
      const X=dx*u-dz*v,Z=dx*v+dz*u;
      const ex=X-clamp(X,-w,w),ez=Z-clamp(Z,-l,l),d=Math.hypot(ex,ez);
      if(d>=c.r)return null;
      if(d>1e-7)return {n:(ex*u+ez*v)/d,m:(ez*u-ex*v)/d,d:c.r-d};
      const sx=Math.sign(X)||1,sz=Math.sign(Z)||1;
      return w-Math.abs(X)<l-Math.abs(Z)?
        {n:sx*u,m:-sx*v,d:w-Math.abs(X)+c.r}:{n:sz*v,m:sz*u,d:l-Math.abs(Z)+c.r};
    }
    const b=c.ry||0,p=Math.cos(b),q=Math.sin(b),hw=c.w*.5,hl=c.d*.5;
    const co=Math.abs(u*p+v*q),si=Math.abs(u*q-v*p);
    let depth=Infinity,n,m;
    function axis(X,Z,r){
      const s=X*dx+Z*dz,k=r-Math.abs(s);
      if(k<=0)return false;
      if(k<depth){depth=k;n=s<0?-X:X;m=s<0?-Z:Z;}
      return true;
    }
    if(!axis(u,-v,w+hw*co+hl*si)||!axis(v,u,l+hl*co+hw*si)||
       !axis(p,-q,hw+w*co+l*si)||!axis(q,p,hl+l*co+w*si))return null;
    return {n,m,d:depth};
  }
  function index(list){
    const cells=new Map(),cell=x=>Math.floor(x/6),key=(x,z)=>x*65536+z;
    for(const c of list){
      if(!c||c.cam||c.noCar||c.id==='edge'||c.id==='towerTop')continue;
      // Запас покрывает диагональ седана с отступом при поиске места для возврата.
      const r=(c.r||Math.hypot(c.w,c.d)*.5)+3.65;
      for(let i=cell(c.x-r);i<=cell(c.x+r);i++)for(let j=cell(c.z-r);j<=cell(c.z+r);j++){
        const k=key(i,j);if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(c);
      }
    }
    const empty=[];
    return (x,z)=>cells.get(key(cell(x),cell(z)))||empty;
  }
  function create(list,dynamic,ground,walkable,drive,people){
    const nearby=index(list);
    function hit(x,z,a,w,l,y,foot=false,ignore=null){
      let best=null;
      function test(c){
        if(c===ignore||c.off||c.id==='car'||c.noCar&&!foot||c.y0>y+(foot?1.65:1.55)||c.y1<=y+(foot?.22:.16))return;
        const h=contact(x,z,a,w,l,c);
        if(h&&h.d>.00001&&(!best||best.d<h.d)){best=h;best.c=c;}
      }
      for(const c of nearby(x,z))test(c);
      for(const c of dynamic)test(c);
      if(people)for(const c of people())test(c);
      return best;
    }
    // На повороте проверяем также путь дальнего угла. Пробуем скольжение
    // по касательной, затем ход без поворота. Не выталкиваем сквозь стену.
    function sweep(s,X,Z,A,cfg){
      let x=s.x,z=s.z,a=s.ry,blocked=false,impact=null;
      const w=cfg.halfW+.02,l=cfg.halfL+.015;
      const dx=X-x,dz=Z-z,da=delta(A-a);
      const steps=Math.max(1,Math.ceil((Math.hypot(dx,dz)+Math.abs(da)*Math.hypot(w,l))/.14));
      if(steps>96)return {x,z,a,blocked:true};
      for(let i=0;i<steps;i++){
        const tx=x+dx/steps,tz=z+dz/steps,ta=a+da/steps,y=ground(tx,tz);
        const h=hit(tx,tz,ta,w,l,y);
        if(!h){x=tx;z=tz;a=ta;continue;}
        blocked=true;
        const old=hit(x,z,a,w,l,ground(x,z));
        if(old && old.c===h.c && h.d<old.d-.000001){x=tx;z=tz;a=ta;continue;}
        const inward=Math.min(0,(tx-x)*h.n+(tz-z)*h.m);
        if(!impact&&h.c.impact&&inward<-.00001)impact=h;
        const sx=tx-h.n*inward,sz=tz-h.m*inward;
        if(!hit(sx,sz,ta,w,l,y)){x=sx;z=sz;a=ta;}
        else if(!hit(tx,tz,a,w,l,y)){x=tx;z=tz;}
        else if(!hit(sx,sz,a,w,l,y)){x=sx;z=sz;}
        else break;
      }
      return {x,z,a,blocked,impact};
    }
    function foot(x,z,car,cfg){
      if(!walkable(x,z))return false;
      const y=ground(x,z);
      if(!Number.isFinite(y)||hit(x,z,0,.295,.295,y,true))return false;
      if(car && Math.abs(car.y-y)<2 && contact(car.x,car.z,car.ry,cfg.halfW,cfg.halfL,{type:'circle',x,z,r:.43}))return false;
      return true;
    }
    function nearFoot(x,z,car,cfg,heading=0,min=1.15,max=14){
      for(let r=min;r<max;r+=.42)for(let i=0;i<24;i++){
        const a=heading+Math.PI+i*Math.PI/12,u=x+r*Math.sin(a),v=z+r*Math.cos(a);
        if(!foot(u,v,car,cfg)||Math.abs(ground(u,v)-ground(x,z))>Math.min(3,.6+r*.42))continue;
        if(r<2.8&&!drive.drivable(u,v,.28))continue;
        return {x:u,z:v};
      }
      return null;
    }
    function onRoad(px,pz,ry,cfg){
      const poses=[];
      for(const r of drive.roads){
        for(let i=1;i<r.pts.length;i++){
          const [x,z]=r.pts[i],prev=r.pts[i-1],d=Math.hypot(px-x,pz-z);
          if(d<2.5||d>46)continue;
          let a=Math.atan2(x-prev[0],z-prev[1]);
          if(Math.cos(ry-a)<0)a+=Math.PI;
          poses.push({x,z,ry:a,d});
        }
      }
      poses.sort((a,b)=>a.d-b.d);
      for(const p of poses){
        if(!drive.drivable(p.x,p.z,.45)||Math.abs(ground(p.x,p.z)-ground(px,pz))>5)continue;
        for(const lane of [1.15,0,-1.15]){
          const x=p.x-Math.cos(p.ry)*lane,z=p.z+Math.sin(p.ry)*lane;
          if(drive.drivable(x,z,-cfg.halfW)&&!hit(x,z,p.ry,cfg.halfW+.23,cfg.halfL+.66,ground(x,z)))
            return {x,z,ry:p.ry};
        }
      }
    }
    return {hit,sweep,foot,nearFoot,onRoad};
  }
  // Импульс по нормали контакта. Касательная скорость сохраняется,
  // поворот зависит от плеча удара, тяжёлый фургон сдвинуть труднее.
  function impulse(s,box,h,mass,vx,vz){
    const u=Math.sin(s.ry),v=Math.cos(s.ry),dx=s.x-box.x,dz=s.z-box.z;
    const closing=(vx-u*s.v)*h.n+(vz-v*s.v)*h.m;
    if(closing<.65)return null;
    const j=Math.min(16,1.22*closing/(1+1/mass));
    const dot=h.n*u+h.m*v,side=h.n*v-h.m*u;
    const arm=clamp((dz*h.n-dx*h.m)*.5,-1.7,1.7);
    return {forward:s.v+j*dot,x:v*j*side,z:-u*j*side,yaw:-arm*j*.11,
      dx:-h.n*j/mass,dz:-h.m*j/mass,spin:clamp(-arm*j*.21/mass,-2.7,2.7),force:j};
  }
  return {contact,create,impulse};
})();
