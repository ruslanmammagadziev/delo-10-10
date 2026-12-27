// Race-only feedback. Dynamic positions are read from the same cars that the
// contact solver sees, never from a second interpolation or from a standings row.
window.KubachiRacePack=function(T,world,p,cam){
  const {max,min,cos,sin,abs,exp}=Math;
  const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  let target,charge=0,rush=0,lock=0,cool=0,flame,marks=new Map(),flash=0,chain=0,
    detail='',message=0,left=0,right=0,tail=0,kick=0,finish=false;
  const html='<div id="pack" aria-hidden="true"><i></i><i></i><i></i><div hidden><strong></strong><span></span></div></div>';
  const tip='Держись за соперником до сигнала «На обгон». Смещайся вбок под газом, чтобы ускориться.';
  function reset(){
    marks.clear();target=null;charge=rush=lock=cool=message=left=right=tail=kick=flash=chain=0;
    p.passRush=false;cam.packRoll=cam.packRush=0;finish=false;detail='';
    if(flame)flame.mesh.visible=false;
  }
  function clear(){
    reset();
    if(!flame)return;
    const {mesh}=flame;
    world.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();mesh.dispose?.();flame=null;
  }
  function announce(text,life){
    detail=text;message=life;
  }
  // A valid tow is linked to one rival. Losing packets, taking a shortcut,
  // braking, or simply losing the car ahead must not fire a free boost.
  function step(dt,field,m,meters,remaining,gas){
    const ax=cos(p.a),az=sin(p.a);
    let tow,nearest=Infinity,canPass=false;
    left=right=tail=0;
    message=max(0,message-dt);lock=max(0,lock-dt);rush=max(0,rush-dt);flash=max(0,flash-dt);
    if(!flash)chain=0;
    const eligible=gas&&p.speed>=9&&!lock&&!p.nitro;
    const live=new Set();
    for(const u of field){
      if(u.stale||u.inside||u.ride||u.lift>1||u.sampleAge>.85)continue;
      const dx=u.x-p.x,dz=u.z-p.z,gap=dx*ax+dz*az,side=dz*ax-dx*az;
      if(abs(gap)>24||abs(side)>8||(meters&&abs(meters[u.pid]-m)>33)||cos(u.a-p.a)<.6)continue;
      live.add(u.pid);
      if(abs(gap)<5.6&&abs(side)<4.6&&abs(side)>.68){
        const close=abs(gap)<3.4&&abs(side)<2.55?2:1;
        if(side<0)left=max(left,close);else right=max(right,close);
      }
      if(gap< -3.1&&gap> -14&&abs(side)<2.3&&u.speed>p.speed+.9)tail=1;
      // Pass credited only after both bumpers clear. Hysteresis prevents
      // counting a pair of vibrating doors as multiple passes.
      const space=(RaceGarage.size[p.car][1]+RaceGarage.size[u.car][1])/2000;
      if(gap>space+.35&&u.speed>5&&!marks.has(u.pid))marks.set(u.pid,true);
      if(marks.has(u.pid)&&gap< -space-.35&&p.speed>9&&u.speed>4&&m>15){
        marks.delete(u.pid);chain++;flash=4;
        announce(chain>1?'Обгон ×'+chain:'Обгон!',1.35);
      }
      if(!eligible||u.speed<9)continue;
      // Measure the tow in the leading car's frame. A twitch of the
      // steering wheel alone is not a pass, nor is the leader veering off.
      const nx=cos(u.a),nz=sin(u.a),along=dx*nx+dz*nz,across=dz*nx-dx*nz;
      const alignment=cos(u.a-p.a);
      const leaving=p.speed*sin(p.a-u.a)+(p.sway||0)*alignment;
      const armed=u.pid===target&&charge>=1;
      if(alignment<(armed?.82:.945)||along<(armed?space-1:space-.35)||along>17)continue;
      if(abs(across)<1.48&&along<nearest){nearest=along;tow=u.pid}
      if(armed&&abs(across)>=1.48&&abs(across)<3.3&&leaving*Math.sign(across)<-.32)canPass=true;
    }
    for(const id of marks.keys())if(!live.has(id))marks.delete(id);
    if(!gas)rush=0;
    if(canPass){
      rush=1.48;lock=4.8;charge=0;target=null;
    }else{
      charge=tow?min(1,(target===tow?charge:0)+dt/.95):0;
      target=tow;
    }
    if(!finish&&remaining<160&&remaining>20&&field.length){
      finish=true;if(!message)announce('Финиш близко',1.4);
    }
    p.passRush=rush>0&&!p.nitro;
    cam.packRush=calm?0:(cam.packRush||0)+((p.passRush?1:0)-(cam.packRush||0))*(1-exp(-dt*6));
  }
  // Short, world-space metal flecks at the clipped point of contact.
  // A single reusable instanced mesh, hidden between impacts.
  function sparks(hit){
    if(!T||calm)return;
    if(!flame){
      const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({toneMapped:false}),18);
      mesh.frustumCulled=false;
      const obj=new T.Object3D();
      for(let i=0;i<18;i++)mesh.setColorAt(i,new T.Color([0xfff6cf,0xffb537,0xff8732][i%3]));
      world.scene.add(mesh);flame={mesh,obj,age:0};
    }
    const y=world.ground(hit.x,hit.z)??p.roadY??0;
    Object.assign(flame,{age:0,x:hit.x,y:y+.46,z:hit.z,ax:cos(p.a),az:sin(p.a),
      v:p.speed,sign:Math.sign(hit.side)||1});
    flame.mesh.count=min(18,6+Math.round(hit.speed*3));flame.mesh.visible=true;
  }
  function after(dt){
    cool=max(0,cool-dt);
    const hit=p.raceHit;
    if(hit&&!cool){
      cool=hit.scrape?.36:.47;
      if(hit.scrape||hit.speed<4)window.EngineSound?.rub?.(hit);
      if(hit.speed>1.05){
        try{window.KubachiTG?.pulse?.()}catch{}
        sparks(hit);
        kick=calm?0:Math.sign(hit.side||1)*min(.027,.007+hit.speed*.004);
      }
      if(hit.side<-.5)left=2;else if(hit.side>.5)right=2;
    }
    kick*=exp(-dt*12);cam.packRoll=kick;
    if(!flame?.mesh.visible)return;
    const f=flame,t=f.age,{mesh,obj}=f;
    f.age+=dt;
    if(t>.31){mesh.visible=false;return}
    for(let i=0;i<mesh.count;i++){
      const q=max(0,1-t/(.17+.028*(i%6))),r=(.4+i%4)*f.sign,along=f.v*.43-2-(i%7)*1.15;
      obj.position.set(f.x+t*(f.ax*along-f.az*r),f.y+t*(.34*(i%9)-7*t),f.z+t*(f.az*along+f.ax*r));
      obj.rotation.set(.11*i,-p.a,.17*(i%6)-t*4);
      obj.scale.set(q*(.085+.026*(i%5)),q*.024,q*.023);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  function hud(el,enabled){
    if(!el)return;
    el.hidden=!enabled;
    if(!enabled)return;
    const [a,b,c,info]=el.children;
    const label=p.passRush?'Рывок':charge===1?'На обгон':charge>.1?'В потоке':message?detail:'';
    for(const [node,value] of [[a,left],[b,right],[c,tail]]){
      if(+node.dataset.near!==value)node.dataset.near=value;
    }
    info.hidden=!label;
    if(!label)return;
    if(info.firstChild.textContent!==label)info.firstChild.textContent=label;
    const fill=p.passRush?rush/1.48:charge>.1?charge:0;
    info.lastChild.hidden=!fill;
    info.lastChild.style.transform='scaleX('+fill.toFixed(2)+')';
    info.classList.toggle('attack',!!(p.passRush||charge===1));
  }
  return {step,after,reset,clear,html,hud,tip};
};
