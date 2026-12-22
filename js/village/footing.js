// Grounded locomotion, step negotiation and ballistic jumps share one sole
// height in world space. The floor below may change several times in flight.
window.KubachiWalk=function(world,p){
  const {abs,min,max,hypot}=Math,stepUp=.293,gravity=12.8;
  let velocity=0,vx=0,vz=0,prep=0,air=false,takeoff=0,recover=0,impact=0,hang=0;
  const unit=x=>max(0,min(1,x));
  let spawnSurface;
  function reset(surface){
    spawnSurface=surface;
    velocity=vx=vz=prep=takeoff=recover=impact=hang=0;air=false;
    p.supportY=p.footY=p.jumpPose=null;p.lift=0;
    if(p.action==='jump')p.action='';
  }
  function init(){
    if(p.footY!=null)return true;
    const base=p.inside?-500:world.ground(p.x,p.z);
    if(base==null)return false;
    p.footY=p.supportY=p.inside?base:world.walkFloor(p.x,p.z,base+stepUp);
    if(!p.inside&&Number.isFinite(spawnSurface)){
      const level=world.walkFloor(p.x,p.z,spawnSurface+stepUp);
      if(level!=null&&abs(spawnSurface-level)<.36&&world.footPass(p,p.x,p.z,level))p.supportY=p.footY=level;
    }
    spawnSurface=null;
    // Spawning on overlapping stair flights can leave a low, enclosed
    // tread below the intended one. Never move a valid spawn out of a tunnel.
    if(!p.inside&&p.footY!=null&&!world.footPass(p,p.x,p.z,p.footY)){
      const top=world.walkFloor(p.x,p.z,base+1.24);
      if(top>p.footY&&world.footPass(p,p.x,p.z,top))p.footY=p.supportY=top;
    }
    return p.footY!=null;
  }
  function jump(){
    if(p.car>=0||p.ride||!init()||prep||air||recover>.11)return false;
    const ceiling=p.inside?Infinity:world.walkCeiling(p.x,p.z,p.footY);
    if(ceiling<p.footY+1.81)return false;
    prep=.10;recover=0;p.action='jump';return true;
  }
  function advance(dx,dz,y){
    if(p.inside){
      p.ix=max(-1.6,min(1.8,p.ix+dx));p.iz=max(-1.7,min(1.7,p.iz+dz));return true;
    }
    const x=p.x+dx,z=p.z+dz;
    // Only take a riser on foot. In the air clear the lip physically first.
    const limit=air?max(y,p.footY)+.009:p.footY+stepUp;
    const terrain=world.walkFloor(x,z,limit);
    if(terrain==null||terrain>limit)return false;
    const standing=!air&&terrain>=p.footY-.32;
    if(!world.footPass(p,x,z,standing?terrain:max(terrain,y)))return false;
    p.x=x;p.z=z;p.supportY=terrain;
    if(standing)p.footY=terrain;
    return true;
  }
  function step(dt,inputX,inputZ){
    if(!init())return;
    // Keep the same spatial resolution on steps and narrow walls at double speed.
    const parts=max(1,Math.ceil(dt*110),Math.ceil(dt*max(hypot(inputX,inputZ),hypot(vx,vz))/.06)),h=dt/parts;
    const startX=p.x,startZ=p.z;
    for(let i=0;i<parts;i++){
      if(recover>0)recover=max(0,recover-h);
      if(prep>0){
        prep=max(0,prep-h);
        if(prep<1e-6){prep=0;velocity=4.75;air=true;takeoff=1;hang=0;vx=inputX;vz=inputZ}
      }
      if(!air){vx=inputX;vz=inputZ}
      else{
        const ax=inputX-vx,az=inputZ-vz;
        const k=min(1,h*(inputX||inputZ?9:3.1)/(hypot(ax,az)||1));
        vx+=ax*k;vz+=az*k;hang+=h;
      }
      let y=p.footY;
      if(air){
        y+=(velocity-.5*gravity*h)*h;velocity-=gravity*h;
        if(velocity>0&&!p.inside){
          const high=world.walkCeiling(p.x,p.z,p.footY)-1.7;
          if(y>high){y=max(p.footY,high);velocity=0}
        }
      }
      const dx=vx*h,dz=vz*h;
      if((dx||dz)&&!advance(dx,dz,y)){
        // Slide along the fence instead of freezing both axes on a corner.
        if(!(abs(dx)>1e-6&&advance(dx,0,y))&&!(abs(dz)>1e-6&&advance(0,dz,y)))vx=vz=0;
      }
      if(!air&&p.footY>p.supportY+.32){
        air=true;takeoff=0;prep=hang=recover=0;velocity=0;p.action='jump';
      }
      if(air){
        p.footY=y;
        if(velocity<=0&&p.footY<=p.supportY+.001){
          p.footY=p.supportY;impact=unit(-velocity/4.75);
          velocity=takeoff=0;air=false;recover=.24;p.action='';
        }
      }
    }
    p.lift=max(0,p.footY-p.supportY);
    if(dt&&!p.inside&&hypot(p.x-startX,p.z-startZ)<.0001)p.speed=0;
    const down=unit((1-velocity)/3);
    p.jumpPose=prep?{crouch:unit(1-prep/.10),up:0,fall:0,land:0}:
      air?{crouch:takeoff*unit(1-hang/.09),up:takeoff*unit(hang/.115)*(1-down),
        fall:down*unit(hang/.22),land:0}:
      recover?{crouch:0,up:0,fall:impact*unit(1-(.24-recover)/.075),
        land:impact*min(unit((.24-recover)/.07),unit(recover/.17))}:null;
  }
  return {step,jump,reset};
};
