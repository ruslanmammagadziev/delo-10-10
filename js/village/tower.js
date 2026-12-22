// Akayla-kala. The existing keep is hollow. A stair winds inside the
// masonry drum between the yard level (-8.95 m) and its actual roof.
window.KubachiTower=(()=>{
  const {cos,sin,PI,hypot}=Math,base=-8.95,top=3.04,N=66,rate=2*PI/42;
  const point=(i,r=2.31)=>{
    const a=1.093+(i-N)*rate;
    return {x:108+cos(a)*r,z:111.6+sin(a)*r,y:base+(top-base)*i/N,a};
  };
  const roof=p=>!p.inside&&!p.climb&&p.car<0&&p.footY>2.9&&hypot(p.x-108,p.z-111.6)<5.76;
  const near=p=>!p.inside&&!p.ride&&p.car<0&&hypot(p.x-108,p.z-111.6)<21;
  function install(T,parent){
    const positions=[],colors=[],indices=[];
    const temp=new T.Vector3(),up=new T.Vector3(0,1,0);
    function add(geo,tint){
      const b=positions.length/3,p=geo.attributes.position,c=new T.Color(tint);
      for(let i=0;i<p.count;i++){
        positions.push(p.getX(i),p.getY(i)+9,p.getZ(i));
        colors.push(c.r,c.g,c.b);
      }
      for(const k of geo.index.array)indices.push(b+k);
      geo.dispose();
    }
    function beam(a,b,w,tint){
      temp.set(b.x-a.x,b.y-a.y,b.z-a.z);
      const pipe=new T.CylinderGeometry(w,w,temp.length(),7);
      pipe.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,temp.normalize()));
      add(pipe.translate((b.x+a.x)/2-108,(b.y+a.y)/2,(b.z+a.z)/2-111.6),tint);
    }
    for(let i=0;i<=N;i++){
      const {x,z,y,a}=point(i);
      const plank=(w,h,d,dy,color)=>add(new T.BoxGeometry(w,h,d).rotateY(-a).translate(x-108,y+dy,z-111.6),color);
      plank(1.61,.195,.461,-.143,0x54412c);
      plank(1.65,.058,.478,-.029,[0x977247,0xb38a59,0x906a41,0xab8055][i%4]);
      for(const r of [1.56,3.05]){
        const q=point(i,r),k=point(i+1,r);
        const lift=(o,h)=>({...o,y:o.y+h});
        if(i%2===0)beam(lift(q,-.16),lift(q,.92),.043,0x3e3026);
        if(i!==N){
          beam(lift(q,.94),lift(k,.94),.054,0x875d34);
          beam(lift(q,-.176),lift(k,-.176),.105,0x644429);
        }
      }
    }
    for(let j=0;j<20;j++){
      const a=j*PI/10,x=5.92*cos(a),z=5.92*sin(a);
      add(new T.BoxGeometry(.27,11.88,.22).rotateY(-a).translate(x,-3.02,z),0x594834);
      for(const y of [-5.78,-1.61,1.88]){
        const pane=(w,h,dy,tint)=>add(new T.BoxGeometry(.06,h,w).rotateY(-a).translate(x*.97,y+dy,z*.97),tint);
        pane(.33,.52,0,0x413423);pane(.43,.06,.29,0x302a22);pane(.43,.06,-.29,0x302a22);
        add(new T.BoxGeometry(.05,.388,.19).rotateY(-a).translate(x*.955,y,z*.955),0xffd17c);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const stairs=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    stairs.name='Akayla · лестница';
    // The play surface already indexes the original roof and parapet.
    const rig=new T.Group();rig.add(stairs);parent.add(rig);
    const light=new T.PointLight(0xffcf8b,.84,7);
    rig.add(light);
    return p=>{
      rig.visible=!!p.climb;light.visible=!!p.climb;
      if(light.visible)light.position.set(p.x-108+.8,p.footY+11.92,p.z-111.6-.92);
    };
  }
  function move(p,dt){
    const c=p.climb;
    c.step=Math.max(0,Math.min(N,c.step+dt*6.85*c.dir));
    const {x,y,z,a}=point(c.step);
    p.x=x;p.z=z;p.a=a+c.dir*PI/2;p.speed=2.36;
    p.supportY=p.footY=y;p.lift=0;
    return c.dir===1?c.step>=N:c.step<=0;
  }
  function view(p,cam,camera,actor){
    if(p.climb){
      const {dir,step}=p.climb,a=point(step-4.3*dir,2.59),b=point(step+1.9*dir);
      camera.position.set(a.x,p.footY+1.89,a.z);
      camera.lookAt(b.x,p.footY+1.18,b.z);
      camera.fov=camera.aspect<1?82:67;
      if(actor)actor.visible=true;
    }else if(cam.survey){
      const deck=roof(p);
      if(!deck&&!cam.hill)return;
      const a=cam.yaw,u=cos(a),v=sin(a);
      const x=deck?108+u*6.05:p.x,y=deck?5.61:p.footY+1.72,z=deck?111.6+v*6.05:p.z;
      camera.position.set(x,y,z);
      camera.lookAt(x+u,y-cam.pitch,z+v);
      camera.fov=cam.zoom?(deck?30:15):(deck?54:cam.hill===19?24:30);
      if(camera.aspect>1)camera.fov*=.81;
      if(actor)actor.visible=false;
    }else return;
    camera.updateProjectionMatrix();
  }
  return {roof,near,move,install,point,N,view};
})();
