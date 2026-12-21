// A coordinate-preserving excursion in the game. Story coordinates and save slots are untouched.
window.KubachiMap=function(ctx,el,leave,credit,origin){
  const {T,S,hero,renderer,keys,ped,moveInput}=ctx;
  const {sin,cos,hypot,atan2,PI}=Math;
  const M=ctx.survey ||= KubachiSurvey(window.KubachiGeoData);
  const icon=KubachiShell.icon;
  const sites=M.sites,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const previous={yaw:S.yaw,manual:S.manualT,drive:document.body.classList.contains('drive'),shadow:renderer.shadowMap.autoUpdate,
    parent:hero.root.parent,pos:hero.root.position.clone(),q:hero.root.quaternion.clone(),visible:hero.root.visible};
  let world,car,driving=false,paused=true,ready=false,closed=false,free=false,choice=0,speed=0,fly=0,up=0;
  const activities=[
    [0,32,'circle-square','Площадь и магазины'],[1,15,'circle-arch','Под мост'],
    [2,39,'circle-tower','Ворота башни'],[13,26,'circle-yard','На свадьбу'],
    [4,28,'visit2','Футбол'],[5,42,'visit9','Зиплайн'],
    [6,59,'visit5','К верстаку'],[12,19,'visit1','В Мархарай'],[11,14,'visit6','Набрать воды']
  ];
  let activity=null;
  let guidance=null,remaining=0,target=-1,refresh=0,onTower=false;
  let x=-6,z=14,ry=-1,camY=0,camDist=0,cool=0,zoom=0,cx=-465,cz=-550,pinList=[];
  const camera=new T.PerspectiveCamera(61,1,.065,14600);
  document.body.classList.add('survey');
  const clear=()=>{for(const k in keys)keys[k]=false;ctx.releasePedals()};
  el.innerHTML='<div class="geo-bar"><button data-map="atlas">'+icon('places')+'Карта</button><span></span><button data-map="aerial" aria-label="Обзор с высоты">'+icon('roof')+'</button><button data-map="home" aria-label="Дневник">'+icon('board')+'</button></div>'+
    '<div class="geo-caption"></div><button data-map="navigate" hidden></button><div class="geo-actions"><button data-map="activity" hidden></button><button data-map="tower" hidden>На башню</button><button data-map="jump">Прыжок</button><button data-map="vehicle">За руль</button></div>'+
    '<div class="geo-map"><header><button data-map="back">'+icon('back')+' Назад</button><strong>Карта Кубачи</strong><button data-map="reset" aria-label="Всё село">⌖</button></header>'+
    '<section><canvas aria-label="Дороги, дома и рельеф села Кубачи"></canvas><div class="geo-scale"></div>'+
    '<div class="geo-zoom"><button data-map="plus">+</button><button data-map="minus">−</button></div>'+
    '<div class="geo-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · ODbL · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen / SRTM</a></div></section>'+
    '<footer><div class="geo-pins">'+sites.map((s,i)=>'<button data-map="'+i+'">'+s.name+'</button>').join('')+'</div>'+
    '<div class="geo-info"></div><button data-map="story" hidden></button><div class="geo-go"><button data-map="foot">'+icon('walk')+' Пешком</button><button data-map="drive">'+icon('garage')+' На машине</button><button data-map="guide" hidden>Маршрут</button></div></footer></div>';
  const get=s=>el.querySelector(s),atlas=get('.geo-map'),plot=get('canvas'),info=get('.geo-info'),readout=get('.geo-bar span'),note=get('.geo-caption');
  // North-up shaded relief, built directly from the same DEM as the scene.
  function relief(left,top){
    const cv=document.createElement('canvas');cv.width=cv.height=512;
    const c=cv.getContext('2d'),im=c.createImageData(512,512);
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const u=left+i*8,v=top+j*8,y=M.altitude(u,v);
      const light=clamp((M.altitude(u+8,v+6)-y)*6,-44,44);
      const k=clamp((y-1480)/285,0,1),h=light-(y%20<1.5?10:0);
      const b=(j*512+i)*4;im.data.set([119+107*k+h,157+49*k+h,130+39*k+h,255],b);
    }
    c.putImageData(im,0,0);return cv;
  }
  const bg=ctx.relief ||= new Map();
  function mapDraw(){
    if(!paused||closed)return;
    const w=plot.clientWidth,h=plot.clientHeight,dpr=Math.min(devicePixelRatio,2);
    if(!w||!h)return;
    plot.width=w*dpr;plot.height=h*dpr;
    const c=plot.getContext('2d');c.scale(dpr,dpr);
    const k=zoom||Math.min(w/2600,h/3080);zoom=k;
    const X=a=>(a-cx)*k+w/2,Y=a=>(a-cz)*k+h/2;
    // Keep relief continuous on wide screens and after panning.
    for(let i=Math.floor((cx-w/(2*k)+2350)/4096);X(i*4096-2350)<w;i++)
    for(let j=Math.floor((cz-h/(2*k)+2450)/4096);Y(j*4096-2450)<h;j++){
      const u=i*4096-2350,v=j*4096-2450,key=i+','+j;
      if(!bg.has(key))bg.set(key,relief(u,v));
      c.drawImage(bg.get(key),X(u),Y(v),4096*k+.55,4096*k+.55);
    }
    const line=p=>{
      c.beginPath();c.moveTo(X(p[0]),Y(p[1]));
      for(let i=2;i<p.length;i+=2)c.lineTo(X(p[i]),Y(p[i+1]));
    };
    for(const [type,p] of Object.values(M.D.areas)){
      line(p);c.fillStyle=type==='school'||type==='kindergarten'?'#dbb56caa':'#46643550';c.fill();
    }
    for(const b of M.buildings){
      line(b.p);c.fillStyle=b.special?'#9e502f':b.id<0?'#9b6d50':'#574e48bc';c.fill();
    }
    c.lineCap=c.lineJoin='round';
    for(const wide of [true,false])for(const road of M.roads){
      line(road.p);
      const foot=road.w<2;
      if(foot||road.id<0)c.setLineDash([3,3]);
      c.strokeStyle=foot?'#835935':wide?'#56473588':road.id<0?'#d17d36':'#fff4cf';
      c.lineWidth=Math.max(road.w*k,foot?.8:road.w>5?2:1)+(wide?.85:0);c.stroke();c.setLineDash([]);
    }
    c.font='bold 12px Nunito, sans-serif';c.textAlign='center';c.lineWidth=3;
    if(k>.49){
      const named=new Set();
      for(const {p,name} of M.roads){
        if(!name||named.has(name))continue;
        for(let i=2;i<p.length;i+=2){
          const a=X(p[i-2]),b=Y(p[i-1]),u=X(p[i])-a,v=Y(p[i+1])-b;
          if(hypot(u,v)<85||a<0||b<0||a>w||b>h)continue;
          named.add(name);c.save();c.translate(a+u/2,b+v/2);c.rotate(atan2(v,u)+(u<0?PI:0));
          c.strokeStyle='#f1e6c5';c.fillStyle='#504332';c.strokeText(name,0,3);c.fillText(name,0,3);c.restore();break;
        }
      }
    }
    if(ready&&guidance){
      line(guidance.flatMap(o=>[o.x,o.z]));
      c.lineWidth=6;c.strokeStyle='#fff6ee';c.stroke();
      c.lineWidth=3;c.strokeStyle='#1d777d';c.stroke();
    }
    const dot=(a,b,r,fill)=>{
      c.fillStyle=fill;c.beginPath();c.arc(a,b,r,0,2*PI);c.fill();c.strokeStyle='white';c.lineWidth=1.7;c.stroke();
    };
    pinList=[];
    for(const i of sites.map((_,i)=>i).filter(i=>i!==choice).concat(choice)){
      const s=sites[i],a=X(s.x),b=Y(s.z);
      if(i!==choice&&pinList.some(p=>hypot(p.a-a,p.b-b)<14))continue;
      pinList.push({i,a,b});dot(a,b,i===choice?8:5,i===choice?'#c15327':'#213f41');
      const name=s.name.replace('Художественный ','');
      if(i===choice||k>.42||[2,5,6,10].includes(i)&&hypot(a-X(sites[choice].x),b-Y(sites[choice].z))>83){
        const x=clamp(a,c.measureText(name).width/2+6,w-c.measureText(name).width/2-6);
        if(a<0||a>w||b<0||b>h)continue;
        c.fillStyle=i===choice?'#803312':'#233e38';c.strokeStyle='#fff4da';c.lineWidth=3.5;
        c.strokeText(name,x,b-13);c.fillText(name,x,b-13);
      }
    }
    if(ready)dot(X(x),Y(z),5,'#2771d5');
    const m=[500,200,100,50,25,10].find(n=>n*k<92)||5;
    get('.geo-scale').style.width=m*k+'px';get('.geo-scale').textContent=m+' м';
    c.fillStyle='#253f39';c.font='bold 13px Nunito';c.fillText('С',22,22);
    c.beginPath();c.moveTo(22,26);c.lineTo(16,46);c.lineTo(22,42);c.lineTo(28,46);c.fill();
  }
  function measure(i){
    guidance=ready?M.route(x,z,sites[i],driving):null;
    remaining=0;
    if(guidance){
      let a=x,b=z;
      for(const p of guidance){remaining+=hypot(a-p.x,b-p.z);a=p.x;b=p.z}
    }
    const button=get('[data-map=guide]');
    button.hidden=!ready||!guidance||remaining<9;
    button.textContent='Вести · '+(remaining>=1000?(remaining/1000).toFixed(1)+' км':Math.round(remaining)+' м');
  }
  function select(i,focus){
    choice=i;const s=sites[i];measure(i);
    const link=get('[data-map=story]'),event=activities.find(a=>a[0]===i);
    link.hidden=!event;
    link.textContent=event?event[3]+' ›':'';
    if(focus){
      if(ready&&guidance&&remaining>30){
        const xs=guidance.map(p=>p.x).concat(s.x,x),zs=guidance.map(p=>p.z).concat(s.z,z);
        const fit=(a,size)=>(size-80)/Math.max(30,Math.max(...a)-Math.min(...a));
        cx=(Math.max(...xs)+Math.min(...xs))/2;cz=(Math.max(...zs)+Math.min(...zs))/2;
        zoom=Math.min(3,fit(xs,plot.clientWidth),fit(zs,plot.clientHeight));
      }else{cx=s.x;cz=s.z;zoom=Math.max(.72,zoom)}
    }
    const pos=M.ll(s.x,s.z);
    info.innerHTML='<small>'+pos.map(n=>n.toFixed(5)).join('° · ')+'°</small><h2>'+s.name+' <em>≈ '+Math.round(M.altitude(s.x,s.z))+' м</em></h2><p>'+s.desc+'</p>';
    for(const b of el.querySelectorAll('.geo-pins button'))b.setAttribute('aria-pressed',+b.dataset.map===i);
    get('.geo-pins [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
    mapDraw();
  }
  function scale(mult,a=plot.clientWidth/2,b=plot.clientHeight/2){
    const k=clamp(zoom*mult,.095,10);
    cx+=(a-plot.clientWidth/2)*(1/zoom-1/k);cz+=(b-plot.clientHeight/2)*(1/zoom-1/k);
    zoom=k;mapDraw();
  }
  const pointers=new Map();let drag=false;
  plot.onpointerdown=e=>{
    plot.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
    drag=pointers.size>1;
  };
  plot.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const dx=e.offsetX-old[0],dz=e.offsetY-old[1];
    if(!drag&&hypot(dx,dz)<3)return;
    drag=true;
    if(pointers.size===2){
      const other=[...pointers.values()].find(a=>a!==old),[u,v]=other;
      scale(hypot(e.offsetX-u,e.offsetY-v)/Math.max(1,hypot(old[0]-u,old[1]-v)),(old[0]+u)*.5,(old[1]+v)*.5);
    }else{cx=clamp(cx-dx/zoom,-2100,1300);cz=clamp(cz-dz/zoom,-2100,1100);mapDraw()}
    pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  };
  plot.onpointercancel=e=>pointers.delete(e.pointerId);
  plot.onpointerup=e=>{
    pointers.delete(e.pointerId);if(drag)return;
    const r=p=>hypot(p.a-e.offsetX,p.b-e.offsetY);
    const hit=pinList.sort((a,b)=>r(a)-r(b))[0];
    if(hit&&r(hit)<24)select(hit.i,true);else scale(1.75,e.offsetX,e.offsetY);
  };
  plot.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.35:.74,e.offsetX,e.offsetY)};
  const resize=()=>{if(paused){if(zoom<.4)zoom=0;mapDraw()}};
  window.addEventListener('resize',resize);
  function pause(flag){
    paused=flag;clear();atlas.hidden=!flag;S.firstDayBlocked=flag;
    document.body.classList.toggle('day-lock',flag);
    if(flag){get('[data-map=back]').lastChild.textContent=ready?' К игре':' Назад';measure(choice);mapDraw()}
  }
  function close(destination){
    if(closed)return;closed=true;
    clear();window.removeEventListener('resize',resize);window.removeEventListener('keydown',key,true);
    el.removeEventListener('click',action);
    document.body.classList.remove('survey');document.body.classList.toggle('drive',previous.drive);
    S.yaw=previous.yaw;S.manualT=previous.manual;renderer.shadowMap.autoUpdate=previous.shadow;
    if(world&&car){
      hero.root.removeFromParent();previous.parent?.add(hero.root);hero.root.position.copy(previous.pos);hero.root.quaternion.copy(previous.q);hero.root.visible=previous.visible;
      world.scene.remove(car.group);
    }
    S.geo=null;leave(destination,ready?{x,z,ry,choice,driving,onTower,target}:{choice,atlas:true});
  }
  function back(){if(!paused)pause(true);else if(ready)pause(false);else close()}
  function fit(u,v,a,vehicle){
    if(!vehicle)return !M.hit(u,v,.28);
    for(const s of [-1.17,-.36,.36,1.17])if(M.hit(u+s*sin(a),v+s*cos(a),.88))return false;
    return true;
  }
  function safe(u,v,a,vehicle){
    for(let r=0;r<100;r+=.75){
      for(let j=0;j<24;j++){
        const X=u+sin(j*PI/12)*r,Z=v+cos(j*PI/12)*r,t=M.near(X,Z);
        if(vehicle&&(!t||t.s.road.w<2.6||t.d>1.5))continue;
        let yaw=a;
        if(vehicle){
          yaw=atan2(t.s.u,t.s.v);
          if(cos(yaw-a)<0)yaw+=PI;
        }
        if(fit(X,Z,yaw,vehicle))return [X,Z,yaw];
      }
    }
    return null;
  }
  let tilt=0;
  function view(drive){
    tilt=0;
    driving=drive;car.group.visible=drive;hero.root.visible=!drive;document.body.classList.toggle('drive',drive);
    get('[data-map=vehicle]').textContent=drive?'Выйти':'За руль';
    get('[data-map=jump]').hidden=drive;
    clear();speed=up=fly=camDist=0;S.yaw=ry;S.manualT=0;
  }
  function locate(drive,here=false){
    const s=sites[choice],a=here?[x,z,ry]:[s.u,s.v,s.yaw];
    let q=safe(...a,drive);
    if(!q&&drive&&!here){
      const road=M.route(-6,14,s,true)?.at(-1);
      if(road)q=safe(road.x,road.z,s.yaw,true);
    }
    if(!q&&drive){note.textContent='До проезда далеко. Выбери другую точку на карте.';cool=4;if(!here)locate(false);return;}
    if(!q)return;
    [x,z,ry]=q;onTower=false;view(drive);if(!here)target=-1;refresh=0;
    ready=true;pause(false);
    if(!here){
      note.textContent=drive&&hypot(x-s.u,z-s.v)>7?'Ближайший проезд · '+Math.round(hypot(x-s.x,z-s.z))+' м до места':s.name;
      cool=2.2;
    }
  }
  function start(drive){
    if(world)return locate(drive);
    if(atlas.classList.contains('loading'))return;
    atlas.classList.add('loading');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(closed)return;
      try{
        world=ctx.landscape ||= KubachiLandscape(T,M,ctx.mapPeople);
        car=ctx.surveyCar ||= (S.motors ||= KubachiMotors(T)).makeCar(0x9a3233,4);
        world.scene.add(hero.root,car.group);renderer.shadowMap.autoUpdate=true;
        if(Number.isFinite(origin?.x)&&Number.isFinite(origin.z)){
          ({x,z,ry,onTower,target}=origin);view(drive);ready=true;pause(false);origin=null;
        }else locate(drive);
      }catch(e){console.error(e);close();ctx.toast('Не удалось открыть карту. Попробуй режим «Баланс».')}
      finally{atlas.classList.remove('loading')}
    }));
  }
  function action(e){
    const b=e.target.closest('[data-map]');if(!b)return;
    const id=b.dataset.map;
    if(id==='back')back();
    else if(id==='home')close('journal');
    else if(id==='story')close(activities.find(a=>a[0]===choice)?.[2]);
    else if(id==='aerial')overhead();
    else if(id==='atlas'){cx=x;cz=z;zoom=1.15;pause(true)}
    else if(id==='reset'){cx=-465;cz=-550;zoom=0;mapDraw()}
    else if(id==='plus'||id==='minus')scale(id==='plus'?1.65:1/1.65);
    else if(id==='foot'||id==='drive')start(id==='drive');
    else if(id==='guide'){target=choice;refresh=cool=0;pause(false)}
    else if(id==='navigate'){target=-1;get('[data-map=navigate]').hidden=true;}
    else if(id==='activity'&&activity)close(activity[2]);
    else if(id==='tower'){
      if(onTower){choice=2;locate(false)}
      else{x=108;z=111.6;onTower=true;tilt=0;S.yaw=ry=-2.42;camDist=speed=fly=up=0;free=false}
    }
    else if(id==='vehicle')locate(!driving,true);
    else if(id==='jump'){if(!fly)up=5.6}
    else select(+id,true);
  }
  function overhead(){
    free=!free;camDist=0;
    get('[data-map=aerial]').setAttribute('aria-pressed',String(free));
    note.textContent=free?'Обзор с высоты':'С земли';cool=1.2;
  }
  function key(e){
    if(!['Escape','KeyM','KeyF','KeyR','Space','KeyJ','KeyC','Enter'].includes(e.code))return;
    if(e.code==='Enter'&&e.target.closest('button'))return;
    e.stopImmediatePropagation();e.preventDefault();if(e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyM')back();
    else if(!paused){
      if(!onTower&&(e.code==='KeyF'||e.code==='Enter'))locate(!driving,true);
      if(e.code==='KeyR')locate(driving);
      if(e.code==='KeyC')overhead();
      if(!driving&&!fly&&['Space','KeyJ'].includes(e.code))up=5.6;
    }
  }
  el.addEventListener('click',action);window.addEventListener('keydown',key,true);
  select(origin?.choice||0,false);pause(true);
  if(origin&&!origin.atlas)start(!!origin.driving);
  const lerpAng=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t;
  function frame(dt){
    if(paused||!ready)return;
    S.manualT=Math.max(0,S.manualT-dt);
    if(keys.q||keys.e){S.yaw+=((keys.q?1:0)-(keys.e?1:0))*dt*2;S.manualT=1.8}
    let dx=0,dz=0;
    if(driving){
      const gas=ped.gas||keys.u,brake=ped.brk||keys.d;
      const t=M.near(x,z),paved=t&&t.d<=t.s.road.w*.5+.9&&t.s.road.w>2;
      speed+=dt*(brake?(speed>0?-15:-5):gas?8:0);
      const drag=dt*(gas||brake?.3:4.3);
      speed=clamp(Math.sign(speed)*Math.max(0,Math.abs(speed)-drag),-5,paved?19:4.5);
      const steer=(keys.l||ped.left?1:0)-(keys.r||ped.right?1:0);
      const next=ry+dt*steer*clamp(speed*.34,-1.61,1.61);
      if(fit(x,z,next,true))ry=next;
      dx=sin(ry)*speed*dt;dz=cos(ry)*speed*dt;
      if(S.manualT===0)S.yaw=lerpAng(S.yaw,ry,1-Math.exp(-dt*6));
      car.tires.rotation.x+=speed*dt/.31;car.rear.rotation.x=car.tires.rotation.x;car.stop.visible=brake;
    }else{
      const dir=moveInput();
      speed=dir?(keys.shift||dir[2]>.96?5.9:3.1)*dir[2]:0;
      if(dir){dx=dir[0]*speed*dt;dz=dir[1]*speed*dt;ry=lerpAng(ry,atan2(dx,dz),1-Math.exp(-dt*14))}
      fly=Math.max(0,fly+up*dt);up=fly?up-14*dt:0;
    }
    if(onTower&&hypot(x+dx-108,z+dz-111.6)>3.77){dx=dz=0;speed=0}
    const n=Math.max(1,Math.ceil(hypot(dx,dz)/.16));
    for(let i=0;i<n;i++){
      const X=clamp(x+dx/n,-2090,1290),Z=clamp(z+dz/n,-2090,1090);
      if(onTower||fit(X,Z,ry,driving)){x=X;z=Z}
      else if(driving){speed*=-.13;break}
      else if(fit(X,z,ry,false))x=X;
      else if(fit(x,Z,ry,false))z=Z;
    }
    const y=onTower?M.buildings.find(o=>o.special==='tower').top:M.ground(x,z);
    const nearby=get('[data-map=activity]');
    const nextActivity=driving||onTower?null:activities.filter(([i,r])=>hypot(x-sites[i].x,z-sites[i].z)<r)
      .sort(([a],[b])=>hypot(x-sites[a].x,z-sites[a].z)-hypot(x-sites[b].x,z-sites[b].z))[0]||null;
    if(activity!==nextActivity){
      activity=nextActivity;nearby.hidden=!activity;
      if(activity)nearby.textContent=activity[3]+' ›';
    }
    if(onTower||hypot(x-sites[5].x,z-sites[5].z)<35){
      const label=credit(onTower?'tower':'hotel');
      if(label){note.textContent=label;cool=3.2}
    }
    const tower=get('[data-map=tower]');
    tower.hidden=driving||(!onTower&&hypot(x-108,z-111.6)>13);
    if(!tower.hidden&&tower.dataset.up!==String(onTower)){tower.dataset.up=String(onTower);tower.textContent=onTower?'Спуститься':'На башню'}
    get('[data-map=vehicle]').hidden=onTower;
    const guide=get('[data-map=navigate]');
    guide.hidden=target<0;
    if(target>=0&&(refresh-=dt)<=0){
      refresh=.66;measure(target);
      if(!guidance){guide.textContent='Нет пути по карте ×'}
      else if(remaining<10){
        const s=sites[target],left=hypot(x-s.x,z-s.z);
        note.textContent=left>24?'Дальше пешком · '+Math.round(left)+' м':s.name;
        cool=3.2;target=-1;
      }else{
        const p=guidance.find(p=>hypot(p.x-x,p.z-z)>6)||guidance.at(-1);
        const a=S.yaw-atan2(p.x-x,p.z-z);
        const arrow='↑↗→↘↓↙←↖'[((Math.round(4*a/PI)%8)+8)%8];
        guide.textContent=arrow+' '+sites[target].name+' · '+Math.round(remaining)+' м  ×';
      }
    }
    if(driving){
      const f=sin(ry),g=cos(ry);
      const pitch=clamp(atan2(M.ground(x+f,z+g)-M.ground(x-f,z-g),2),-.35,.35);
      const roll=clamp(atan2(M.ground(x+g,z-f)-M.ground(x-g,z+f),2),-.17,.17);
      car.group.position.set(x,y+.04,z);car.group.rotation.set(-pitch,ry,roll,'YXZ');
    }else{
      hero.root.position.set(x,y+fly,z);hero.root.rotation.set(0,ry,0);
      hero.rig?.anim.update(dt,{speed,idle:speed<.1,jump:fly>0,run:speed>4});
    }
    const a=S.yaw,d=free?66:driving?7.9:innerWidth<innerHeight?5.45:7.3,b=free?1.25:driving?.40:.37;
    const Y=y+(driving?1.45:1.25)+fly*.43;
    let dist=d;
    for(let i=.4;!free&&i<d;i+=.23){
      const u=x-i*sin(a),v=z-i*cos(a);
      if(!onTower&&M.hit(u,v,.2,Y+i*b-.14)||M.ground(u,v)>Y+i*b-.25){dist=Math.max(.28,i-.3);break}
    }
    if(camDist===0)camY=Y;
    camDist=camDist?Math.min(dist,camDist+dt*6):dist;
    camY+=(Y-camY)*(1-Math.exp(-dt*12));
    camera.position.set(x-camDist*sin(a),camY+b*camDist,z-camDist*cos(a));
    const facing=sites[choice],distance=hypot(x-facing.x,z-facing.z);
    const near=clamp((50-distance)/7,0,1)*clamp((camDist-2.4)/3,0,1);
    const lift=free?4:onTower?-.08:driving?.86:1.06+near*(({2:1.28,3:.72,5:1.4,6:1.18,7:1.53,12:-.46})[choice]||0)+near*(innerWidth>innerHeight&&choice===7?.46:0);
    camera.lookAt(x+1.3*sin(a),camY+lift+tilt*(camDist+1.3),z+1.3*cos(a));
    camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<innerHeight?75:66;camera.updateProjectionMatrix();
    world.update(x,y,z,dt);
    world.contact(x,y,z,ry,driving,fly,speed,dt,onTower);
    renderer.info.reset();
    if(ctx.live)ctx.live.draw(camera,world);
    else renderer.render(world.scene,camera);
    cool-=dt;if(cool<=0&&note.textContent)note.textContent='';
    const lane=M.near(x,z);
    let loc=lane&&lane.d<9&&lane.s.road.name||'Кубачи',nearest=60;
    for(let i=0;i<sites.length;i++){
      const s=sites[i],d=hypot(x-s.x,z-s.z);
      const radius=i===1?15:i>=5&&i<=7?60:36;
      if(d<nearest&&d<radius){nearest=d;loc=s.name}
    }
    if(onTower)loc='Башня';
    const label=loc.replace('улица ','ул. ')+' · '+Math.round(1640+y)+' м';
    if(readout.textContent!==label){
      readout.textContent=label;
      readout.dataset.alt=Math.round(1640+y)+' м';
      readout.dataset.place=loc.replace('улица ','ул. ');
    }
    if(driving){
      const hud=document.getElementById('speed'),s=Math.round(Math.abs(speed)*3.6)+' км/ч';
      if(hud.textContent!==s)hud.textContent=s;
    }
  }
  return {frame,back,close,tilt:delta=>{tilt=clamp(tilt+delta*.003,-.65,.75)},position:()=>({x,z,ry,driving,paused,speed,altitude:1640+(onTower?hero.root.position.y:M.ground(x,z))})};
};
