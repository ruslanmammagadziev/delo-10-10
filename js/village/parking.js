// Vehicle remains in world space while the player moves independently.
window.KubachiParking=function(world,p,h,fleet,cam,toast){
  const {sin,cos,abs,hypot}=Math;
  function coordinates(c,x,z){
    const dx=x-c.x,dz=z-c.z;
    return [dx*cos(c.a)+dz*sin(c.a),dz*cos(c.a)-dx*sin(c.a)];
  }
  function nearby(){
    const c=p.park;
    if(!c||c.salvage||p.inside||p.car>=0||p.ride||p.hit||p.climb||p.action||p.lift>.16)return false;
    const [x,z]=coordinates(c,p.x,p.z),s=world.atlas.garage[c.car];
    return abs(x)<s[1]/2000+1.45&&abs(z)<s[2]/2000+1.28&&abs((p.footY??world.ground(p.x,p.z))-c.roadY)<2;
  }
  function atNose(){
    if(!nearby())return false;
    const c=p.park,[x]=coordinates(c,p.x,p.z);
    return x>world.atlas.garage[c.car][1]/2000-1.32;
  }
  function exit(flood=false){
    if(p.car<0||p.ride||p.inside||p.hover||!flood&&p.lift>.18)return;
    const {x,z,a,car,look,hero,paint,stolen,livery,kit,loanDamage}=p;
    const s=world.atlas.garage[car],w=s[2]/2000,l=s[1]/2000;
    const roadY=p.roadY??world.ground(x,z);
    const c={pid:'parked',parked:true,disabled:fleet.broken(),patrolRide:p.patrolRide,flatMask:p.flatMask,x,z,a,car,look,hero,paint,livery,kit,stolen,loanDamage,inside:0,speed:0,
      roadY,roadPitch:p.roadPitch||0,roadRoll:p.roadRoll||0,damage:fleet.damage(),scars:fleet.scars()};
    const walker={car:-1,inside:0,a,x,z};
    function tryDoor(u,v){
      const X=x+cos(a)*u-sin(a)*v,Z=z+sin(a)*u+cos(a)*v;
      const base=world.ground(X,Z);
      if(base==null)return;
      const side=roadY+Math.tan(c.roadPitch)*u-Math.tan(c.roadRoll)*v;
      const y=world.walkFloor(X,Z,side+.52);
      if(y==null||abs(y-side)>1.03||!world.footPass(walker,X,Z,y))return;
      return {x:X,z:Z,y,a:Math.atan2(z-Z,x-X)};
    }
    let spot;
    for(const u of [.27,.76,-.37,l-.59,-l+.48])for(const side of [-1,1])
      spot||=tryDoor(u,side*(w+.58));
    for(const v of [0,-.65,.65])for(const side of [-1,1])
      spot||=tryDoor(side*(l+.54),v);
    if(flood&&!spot){
      // A submerging chassis may already be more than a metre under
      // the swimming plane. Surface beside the driver door.
      spot={x:x+sin(a)*(w+.64),z:z-cos(a)*(w+.64),y:window.KubachiMarsh.water-1.23,a};
    }
    if(!spot)return;
    p.park=c;
    return spot;
  }
  function forget(){
    if(p.park)world.unpark?.(p.park);
    p.park=null;cam.service=null;
  }
  function toggle(){
    if(!nearby())return;
    const c=p.park;
    c.hood=!c.hood;
    if(c.hood){
      p.a=Math.atan2(c.z-p.z,c.x-p.x);
      const [,v]=coordinates(c,p.x,p.z);
      cam.service={car:c,x:p.x,z:p.z,side:v>0?-1:1,t:0};
    }else if(cam.service)cam.service.closing=true;
  }
  function refresh(){
    if(!p.park)return;
    if(p.car>=0||p.ride){forget();return}
    const c=p.park;
    if(!c.stolen&&!c.hiredCab){
      c.disabled=!!fleet.data(c.car).fault;
      c.damage=fleet.damage(c.car);c.scars=fleet.data(c.car).scars;
      c.paint=h.paint[c.car]??c.paint;c.livery=h.livery?.[c.car]||0;c.kit=h.kits?.[c.car]||0;
    }
    if(cam.service&&(p.inside||hypot(p.x-cam.service.x,p.z-cam.service.z)>.1||p.action||p.hit))cam.service=null;
  }
  function action(){
    if(!nearby())return;
    const c=p.park;
    if(c.flatMask)return ['tyres','Заменить шины'];
    if(!c.hood)return ['hoodOpen','Открыть капот'];
    if((c.stolen?c.loanDamage:fleet.data(c.car))?.fault)return ['bonnet','Ремонт'];
    return ['hoodClose','Закрыть капот'];
  }
  return {exit,nearby,atNose,action,toggle,forget,refresh};
};
window.KubachiServiceView=function(camera,cam,c,dt,actors,atlas,ground){
  const {cos,sin}=Math,{x,z,a,roadY,roadPitch,car}=c;
  const s=atlas.garage[car],half=s[1]/2000;
  // A grille-hinged bonnet hides the bay from a camera in front of the car.
  const front=window.KubachiEngineLayout(car).front;
  const u=half-(front?.66:.51);
  const cx=x+cos(a)*u,cz=z+sin(a)*u;
  const y=roadY+u*Math.tan(roadPitch);
  const k=cam.service;
  k.t=Math.min(1,Math.max(0,k.t+dt*(k.closing?-1.49:1.94)));
  if(!k.t&&k.closing){cam.service=null;return}
  const l=k.t*k.t*(3-2*k.t);
  const forward=front?-.32:1.54,offset=k.side*(front?1.24:.86);
  const dx=cos(a)*forward-sin(a)*offset,dz=sin(a)*forward+cos(a)*offset;
  const end=camera.position.clone().set(cx+dx,Math.max((ground(cx+dx,cz+dz)??y)+.32,y+(2.27+(s[3]*.001-1.44)*.42)),cz+dz);
  const orient=camera.quaternion.clone(),old=camera.position.clone();
  camera.position.copy(end);
  camera.lookAt(cx,y+(.86+(s[3]*.001-1.44)*.37),cz);
  camera.quaternion.slerp(orient,1-l);
  camera.position.lerp(old,1-l);
  camera.fov+=(camera.aspect<1?70-camera.fov:51-camera.fov)*l;
  camera.updateProjectionMatrix();
  const actor=actors.get('me');
  if(actor&&l>.24)actor.o.visible=false;
};
