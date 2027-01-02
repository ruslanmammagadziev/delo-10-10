// Mounted races share the village roster, start clock and final classification.
// Steer across the slope while the horse follows the centreline. Gold pennants
// are soft targets, not solid barriers. Render only the nearby course sections.
window.KubachiRideRace=function(ui){
  const {p,world,cam,T,byId,play,hold,b}=ui;
  const {min,max,sin,cos,atan2,abs,round,floor,ceil}=Math;
  const $=id=>document.getElementById(id);
  const clamp=(n,lo,hi)=>min(hi,max(lo,n));
  const remote=new Map(),parts=new Map();
  let track,s,from,keys,material,lastHint,award,prev,atTick;
  function center(m){
    const [x,z]=track.at(m),[ax,az]=track.at(m-1.6),[bx,bz]=track.at(m+1.6);
    return [x,z,atan2(bz-az,bx-ax)];
  }
  function pose(m,side){
    const [x,z,a]=center(m);
    return [x-sin(a)*side,z+cos(a)*side,a];
  }
  function section(i){
    const start=i*32,end=min(track.length,start+32);
    const [cx,cz]=track.at((start+end)/2);
    if(world.ground(cx,cz)==null)return;
    const vertices=[],colors=[];
    const jade=0x165b54,gold=0xffc33e,white=0xfff6d2,ink=0x18202a;
    const tint=new T.Color();
    let ready=true;
    // Vertices of a post, ribbon or finish tile share a ground sample.
    // Keep only this section's samples, never reuse them across tile loads.
    const stations=new Map();
    function pt(m,d,y){
      let row=stations.get(m);
      if(!row){
        const [x,z,a]=center(m);
        row={x,z,dx:-sin(a),dz:cos(a),points:new Map()};
        stations.set(m,row);
      }
      let pt=row.points.get(d);
      if(!pt){
        const x=row.x+row.dx*d,z=row.z+row.dz*d,h=world.ground(x,z);
        if(h==null)ready=false;
        row.points.set(d,pt=[x,h,z]);
      }
      return [pt[0],pt[1]+y,pt[2]];
    }
    function quad(c,a,b,d,e){
      vertices.push(...a,...b,...d,...d,...e,...a);
      tint.setHex(c);
      for(let j=0;j<6;j++)colors.push(tint.r,tint.g,tint.b);
    }
    function pole(m,d,h,c,w){
      const at=(u,v,y)=>pt(m+u,d+v,y);
      const band=(l,r,col)=>{
        quad(col,at(0,-w,l),at(0,w,l),at(0,w,r),at(0,-w,r));
        quad(col,at(-w,0,l),at(w,0,l),at(w,0,r),at(-w,0,r));
      };
      band(-.13,h-.36,c);band(h-.36,h,white);
    }
    for(const dir of [-1,1]){
      const d=dir*3.93;
      for(let j=start;j<end;j+=4){
        const l=min(j+4,end);
        quad(j%8?jade:white,pt(j,d,.18),pt(l,d,.18),pt(l,d,.27),pt(j,d,.27));
        if(!(j%8))pole(j,d,.64,jade,.042);
      }
      for(const gate of track.flags){
        const m=gate.m;
        if(m<start||m>=end)continue;
        const u=gate.side+dir*1.2;
        pole(m,u,2.95,gold,.04);
        const flag=(x,y)=>pt(m+.05*x,u+dir*x,y);
        quad(gold,flag(0,2.22),flag(.94,2.28),flag(.74,2.53),flag(0,2.56));
        quad(gold,flag(0,2.56),flag(.74,2.53),flag(.94,2.87),flag(0,2.9));
        quad(ink,flag(.12,2.23),flag(.22,2.24),flag(.22,2.89),flag(.12,2.9));
      }
      if(end===track.length)pole(end,dir*3.95,4.76,jade,.085);
    }
    if(end===track.length){
      for(let j=0;j<24;j++)for(let row=0;row<3;row++){
        const d=(j-12)*.33,h=3.55+row*.33;
        quad((j+row)%2?white:ink,pt(end,d,h),pt(end,d+.33,h),pt(end,d+.33,h+.33),pt(end,d,h+.33));
      }
    }
    if(!ready)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mesh=new T.Mesh(geo,material);
    world.scene.add(mesh);parts.set(i,mesh);
  }
  function clear(){
    for(const mesh of parts.values()){world.scene.remove(mesh);mesh.geometry.dispose()}
    parts.clear();remote.clear();material?.dispose();material=null;track=s=null;
  }
  function begin(path,me){
    track=path;s={...me.rider};prev={...s};keys='';from=s.tick;atTick=0;
    award=0;lastHint='';
    material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
    ui.place(...pose(s.m,s.side));
    p.horse=me.coat;p.speed=0;p.run=false;
  }
  function read(me){
    const ack=me.rider;
    // Keep unacknowledged input while a packet is in flight. A large clock
    // jump (e.g. Telegram resumed) can advance the server past our buffer.
    if(!ack||ack.tick<from)return;
    keys=keys.slice(ack.tick-from);from=ack.tick;
    if(!keys.length&&ack.tick===s.tick&&ack.m===s.m&&ack.side===s.side)return;
    s={...ack};
    if(s.time||!keys.length){prev={...s};return}
    for(const key of keys){
      prev={...s};
      RaceSpec.stride(track,s,Number(key));
    }
  }
  function packet(){return {from,keys}}
  function setPose(v,m,side,speed,lean,dt){
    const [x,z,a]=pose(m,side);
    const yaw=a+.48*atan2(lean||0,max(5,speed));
    const y=world.ground(x,z);
    if(y!=null)v.supportY=v.footY=y;
    v.x=x;v.z=z;v.speed=speed;v.run=speed>8.3;
    v.a=v.a==null?yaw:v.a+atan2(sin(yaw-v.a),cos(yaw-v.a))*min(1,dt*11);
    return a;
  }
  function field(r,me,ms,dt){
    const riders=[],placed=[[s.m,s.side]];
    for(const id of remote.keys())if(!r.members.some(u=>u.pid===id&&!u.left))remote.delete(id);
    for(const u of r.members){
      if(u.pid===me.pid||u.left)continue;
      const friend=byId(u.pid),bot=u.bot&&RaceSpec.pacer(track,u.bot-1,u.slot);
      const q=bot?bot.sample(ms):u.rider;
      const advance=bot||u.finish?0:q.speed*clamp(ms*.001-q.tick*.05,0,.54);
      const target=min(track.length,q.m+advance);
      if(abs(s.m-target)>105||u.finish&&r.startAt+ms-u.finish>3500){remote.delete(u.pid);continue}
      let v=remote.get(u.pid);
      if(!v){
        v={pid:u.pid,peer:true,name:u.name,hero:friend?.hero??(u.bot===1?2:0),look:friend?.look??(u.bot===2?3:5),
          profile:friend?.profile||0,horse:u.coat,car:-1,inside:0,m:target,side:q.side};
        remote.set(u.pid,v);
      }
      const k=1-Math.exp(-dt*15);
      v.m+=abs(target-v.m)>12?target-v.m:(target-v.m)*k;
      // Give a passing rival a visible lane, without changing scored metres.
      // Test the interpolated position, too. A target on the far side of
      // another horse is free but crossing through its saddle is not.
      const d=v.side+clamp((q.side-v.side)*k,-.34,.34);
      const candidates=[d,-3.45,3.45],occupied=[];
      for(const [m,side] of placed){
        const space=clamp((3.7-abs(v.m-m))*.86,0,1.08);
        if(!space)continue;
        occupied.push([side,space]);candidates.push(side-space,side+space);
      }
      let best=Infinity;
      for(const x of candidates){
        if(abs(x)>3.45)continue;
        let penalty=abs(x-d)+.25*abs(x-v.side);
        for(const [side,space] of occupied)penalty+=max(0,space-abs(x-side))*30;
        if(penalty<best){best=penalty;v.lane=x}
      }
      v.side=v.lane;
      placed.push([v.m,v.side]);
      setPose(v,v.m,v.side,q.speed,q.lean,dt);
      riders.push(v);
    }
    return riders;
  }
  function step(r,me,t,dt,gas,steer,boost){
    // Once the server has scheduled the grid, a dropped reply on "go"
    // must not stall the rider. Only acknowledged steps leave the queue.
    const ms=r.startAt?max(0,t-r.startAt):0,tick=floor(ms/50);
    const key=1+(abs(steer)>.15?Math.sign(steer):0)+(gas<-.1?6:gas>.1||boost?3:0);
    if(t<r.until&&!me.finish&&!s.time){
      while(s.tick<tick&&keys.length<RaceSpec.rideBuffer&&!s.time){
        prev={...s};keys+=key;RaceSpec.stride(track,s,key);
        if(s.hits!==prev.hits){award=t+1050;ui.tg.pulse?.()}
      }
    }
    const f=s.time?1:clamp(ms/50-s.tick,0,1);
    const m=prev.m+(s.m-prev.m)*f,d=prev.side+(s.side-prev.side)*f;
    const a=setPose(p,m,d,t>=r.until||keys.length>=RaceSpec.rideBuffer?0:s.speed,s.lean,dt);
    if(!ui.drag())cam.yaw+=atan2(sin(a-cam.yaw),cos(a-cam.yaw))*min(1,dt*6.8);
    const first=max(0,floor(m/32)-1);
    for(const [i,mesh] of parts)if(i<first){world.scene.remove(mesh);mesh.geometry.dispose();parts.delete(i)}
    const frame=performance.now();
    if(frame>=atTick){
      const [x,z]=pose(min(track.length,m+125),0);
      if(!world.ready(x,z))world.request(x,z);
      // Build nearest first. Spread the initial six sections across frames.
      atTick=frame+350;
      let built=0;
      for(let i=first;i<first+6&&i*32<track.length;i++)if(!parts.has(i)){
        if(built===2){atTick=frame;break}
        section(i);
        if(parts.has(i))built++;
      }
    }
    return field(r,me,ms,dt);
  }
  function drawNames(r){
    const labels=$('tags'),used=[];
    for(let i=labels.children.length-1;i>=0;i--){
      const node=labels.children[i];
      if(!remote.has(node.dataset.rider))node.remove();
    }
    for(const [id,v] of remote){
      const maxWidth=86;
      let node=$('eq-'+id);
      const pos=abs(v.m-s.m)<=42&&v.m+3>=s.m&&world.label(v);
      if(!pos){if(node&&!node.hidden)node.hidden=true;continue}
      const x=clamp(pos[0],maxWidth/2,innerWidth-maxWidth/2);
      let y=pos[1]-10;
      while(used.some(([u,w])=>abs(u-x)<maxWidth&&abs(w-y)<23))y-=24;
      if(abs(x-pos[0])>maxWidth/2||pos[1]-10>innerHeight-115||y<55||
        innerWidth>600&&y<124&&abs(x-innerWidth/2)<150||
        r.phase!=='live'&&innerHeight>460&&abs(x-innerWidth/2)<74&&y<innerHeight*.44){
        if(node&&!node.hidden)node.hidden=true;
        continue;
      }
      if(!node){
        node=document.createElement('span');node.dataset.rider=id;node.id='eq-'+id;
        node.className='eq-name'+(v.pid.startsWith('pace')?' eq-bot':'');
        node.textContent=v.name.replace(' · Бот','');labels.append(node);
      }
      used.push([x,y]);if(node.hidden)node.hidden=false;
      node.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%)';
    }
  }
  function hud(r,me,t,confirm,reconnecting,rank,time){
    if(!$('eq-force')){
      play.className='circuit riding-heat';
      play.innerHTML='<div id="vs-top"><div class="eq-telemetry"><div class="vs-card"><strong id="lf-position"></strong><span id="lf-time"></span><div id="vs-line"><i></i></div></div>'+
        '<div id="eq-panel"><div><b id="eq-goal"></b><span id="eq-hits"></span></div><div id="eq-lane"><i></i><em></em></div>'+
        '<div id="eq-energy"><strong id="eq-force"></strong><span id="eq-pace"></span></div><div id="eq-power"><i></i></div></div>'+
        '</div>'+b('lf:quit','Выйти')+'</div><div id="vs-count"><span id="lf-count"></span></div>'+
        '<div id="hudbot"><div id="ride"><div class="rack">'+hold('a','Влево','left')+hold('d','Вправо','right')+'</div>'+
        '<div class="rack">'+hold('s','Тише')+hold('w','Галоп')+'</div></div></div>';
    }
    const fill=(id,val)=>{if($(id).textContent!==val)$(id).textContent=val};
    drawNames(r);
    const wait=r.startAt-t,left=max(0,ceil(track.length-s.m)),gate=track.flags[s.passed];
    const message=t<confirm?'Ещё раз для выхода':me.finish?'Финиш · '+time(me.finish-r.startAt):
      s.time?'Ждём подтверждения финиша':!r.startAt?'На старте '+r.members.filter(m=>m.ready).length+' / '+r.members.length:
      wait>0?String(ceil(wait/1000)):wait> -850?'Марш!':'';
    if(lastHint!==message&&/^(Марш!|[123])$/.test(message))ui.tg.pulse?.();
    lastHint=message;
    fill('lf-count',message);if($('vs-count').hidden!==!message)$('vs-count').hidden=!message;
    $('vs-count').classList.toggle('lf-notice',message.length>4);
    fill('lf-position',(rank(r).indexOf(me)+1)+' / '+r.members.length+'  ·  '+left+' м');
    fill('lf-time',reconnecting?'Восстанавливаем связь…':me.finish?'Ждём остальных · '+max(0,ceil((r.until-t)/1000))+' с':
      time(r.startAt?max(0,t-r.startAt):0)+'  ·  '+track.name);
    $('vs-line').firstChild.style.width=(100*s.m/track.length)+'%';
    if($('eq-panel').hidden!==!!s.time)$('eq-panel').hidden=!!s.time;
    fill('eq-force',s.tired?'Переведи дух':(award>t?'Рывок!':'Силы')+' · '+round(s.energy)+'%');
    fill('eq-pace',round(p.speed*3.6)+' км/ч');
    $('eq-power').firstChild.style.width=s.energy+'%';
    $('eq-panel').classList.toggle('tired',s.tired);
    fill('eq-goal',gate?'Ворота · '+ceil(gate.m-s.m)+' м':'Финишная прямая');
    fill('eq-hits',s.hits+' / '+track.flags.length);
    const lane=$('eq-lane');
    lane.firstChild.style.left=(gate?50+(gate.side-1.2)*15.625:0)+'%';
    lane.firstChild.style.width=gate?'37.5%':'100%';
    lane.lastChild.style.left=(50+s.side*15.625)+'%';
    lane.classList.toggle('inside',!gate||abs(gate.side-s.side)<=1.2);
  }
  return {begin,read,packet,clear,step,hud};
};
