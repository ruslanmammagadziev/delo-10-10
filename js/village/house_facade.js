// Viewed from the street, each upstairs casement projects into the furnished
// house. Only this small scene is rendered. It cannot render the village
// again, and the same avatar is used on either side of the doorstep.
window.KubachiFacade=function(T,estate){
  const scene=new T.Scene(),group=new T.Group(),view=new T.PerspectiveCamera();
  const clip=new T.Matrix4(),frustum=new T.Frustum(),eye=new T.Vector3(),pending=[];
  const {abs,sin,cos,hypot,min,max}=Math;
  const light=new T.HemisphereLight(0xfff3e5,0xc0ad95,.84);
  const lamp=new T.PointLight(0xffd095,1.3,9);
  const sun=new T.DirectionalLight(0xffeed9,.27);sun.position.set(-4,6,3);
  scene.background=new T.Color(0x697984);
  scene.add(light,lamp,sun);estate.root.add(group);
  const panes=estate.windows.map(win=>{
    const {x,y,z,angle,w,h}=win,c=cos(angle),s=sin(angle);
    const uniforms={roomView:{value:null},lit:{value:1},drawn:{value:0},day:{value:1},detail:{value:0}};
    const mat=new T.ShaderMaterial({uniforms,vertexShader:`
      varying vec2 coord;
      varying vec3 gaze;
      void main(){
        coord=uv;
        gaze=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`
      uniform sampler2D roomView;
      uniform float lit, drawn, day, detail;
      varying vec2 coord;
      varying vec3 gaze;
      void main(){
        vec2 uv=coord;
        vec3 ray=normalize(gaze);
        float edge=pow(clamp(1.-ray.z,0.,1.),3.);
        vec3 warm=vec3(.69,.388,.159);
        vec3 glass=vec3(.041,.062,.088)*(.25+.75*day);
        vec3 inside=glass+lit*mix(warm*.88,vec3(.181,.139,.104),day);
        if(detail>.001){
          vec3 room=texture2D(roomView,uv).rgb;
          inside=mix(inside,room*mix(1.02,.76,day),detail);
        }
        // The curtain also covers the auxiliary windows behind the shelves.
        // Fully drawn cloth never samples the last image of an occupant.
        float u=uv.x+.006*sin(6.*uv.y)+.004*sin(13.*uv.y+uv.x*10.);
        float fold=.83+.14*cos(54.*u)+.049*cos(108.*u+1.2)+.016*sin(832.*uv.y);
        vec3 linen=fold*(vec3(.026,.027,.039)+day*vec3(.44,.381,.308)+lit*mix(warm,.22*warm,day));
        float hem=.5-abs(u-.5);
        float cover=smoothstep(hem-.009,hem+.009,.55*drawn);
        vec3 result=mix(inside,linen,cover);
        float shine=.032+.34*edge;
        result+=shine*mix(vec3(.085,.124,.227),vec3(.51,.68,.85),day)*(.68+.32*uv.y);
        gl_FragColor=vec4(result,1.);
      }`});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
    const bounds=new T.Box3().setFromCenterAndSize(mesh.position,new T.Vector3(abs(c)*w+.02,h,abs(s)*w+.02));
    return {...win,c,s,bounds,uniforms,mesh,last:new T.Vector3(),time:-Infinity};
  });
  function drop(a){
    a.uniforms.roomView.value=null;a.uniforms.detail.value=0;
    a.target?.dispose();a.target=null;a.time=-Infinity;
  }
  const ray=new T.Raycaster(),tapPoint=new T.Vector2(),target=new T.Vector3(),aim=new T.Quaternion();
  let selected=null,focus=0,zoom=false;
  function tap(camera,x,y){
    if(zoom){zoom=false;return true}
    if(!group.visible||!estate.root.visible)return false;
    ray.setFromCamera(tapPoint.set(x,y),camera);
    const hit=ray.intersectObjects(group.children,false).find(a=>a.object.visible&&a.distance<30);
    if(!hit)return false;
    selected=hit.object;zoom=true;
    return true;
  }
  function frame(camera,dt,canFocus){
    if(!selected)return false;
    if(!canFocus)zoom=false;
    focus+=(Number(zoom)-focus)*(1-Math.exp(-13*dt));
    if(!zoom&&focus<.015){selected=null;focus=0;return false}
    selected.getWorldPosition(target);
    const d=target.distanceTo(camera.position);
    // Raise the eye slightly on the lower courtyard. Keep the line of sight
    // through the actual opening and leave the wall and frame in place.
    const extra=min(.7,max(0,target.y-camera.position.y-.65));
    camera.position.y+=focus*extra;
    target.y-=.14;
    aim.copy(camera.quaternion);camera.lookAt(target);
    camera.quaternion.slerp(aim,1-focus);
    const fov=2*Math.atan2(1.47,d*min(1.08,camera.aspect))*180/Math.PI;
    camera.fov+=(min(camera.fov,max(fov,10))-camera.fov)*focus;
    camera.updateProjectionMatrix();
    return focus>.14;
  }
  function hide(){
    zoom=false;selected=null;focus=0;
    if(!group.visible)return;
    group.visible=false;
    for(const a of panes)drop(a);
  }
  function prepare(camera,settings,day,now,active,waiting=false,blackout=false){
    group.visible=true;camera.updateMatrixWorld();estate.root.updateWorldMatrix(true,false);
    eye.copy(camera.position);estate.root.worldToLocal(eye);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(estate.root.matrixWorld);
    frustum.setFromProjectionMatrix(clip);
    pending.length=0;
    for(const a of panes){
      const {x,y,z,s,c,room,uniforms:ui}=a;
      const dx=eye.x-x,dz=eye.z-z;
      const d=dx*s+dz*c,dist=hypot(dx,dz,eye.y-y);
      const visible=d>.06&&frustum.intersectsBox(a.bounds);
      a.mesh.visible=visible;
      if(!visible){if(a.target&&now-a.time>1200)drop(a);continue}
      const cfg=settings?.[room];
      const dark=blackout||waiting||!!cfg?.dark,closed=waiting||!!cfg?.closed;
      const changed=a.dark!==dark||a.closed!==closed||a.focused!==(selected===a.mesh);
      a.focused=selected===a.mesh;
      a.dark=dark;a.closed=closed;
      const dt=waiting||a.stamp==null||now-a.stamp>700?1:min(.1,(now-a.stamp)/1000);
      a.stamp=now;
      const slide=(n,to,step)=>n+min(step,max(-step,to-n));
      ui.lit.value=slide(ui.lit.value,dark?0:1,dt*6);
      ui.drawn.value=slide(ui.drawn.value,closed?1:0,dt*1.53);
      ui.day.value=day;
      if(ui.drawn.value>=1||dist>40||d/dist<.095){
        if(a.target)drop(a);
        continue;
      }
      const moving=ui.lit.value!==Number(!dark)||ui.drawn.value!==Number(closed);
      // Tiny distant panes should not cost a full room pass per animation
      // frame. Keep the selected window and the nearby guest responsive.
      const interval=a.focused||dist<8?0:dist<15?30:dist<24?66:125;
      const age=now-a.time,moved=a.last.distanceToSquared(eye);
      const due=age>=interval&&(age>=(active?32:450)||moved>(dist<14?.000025:.0025));
      if(changed||moving||!a.target||a.active!==active||abs(day-a.day)>.025||moved>1||due){
        a.active=active;
        a.d=d;a.u=dx*c-dz*s;a.v=eye.y-y;a.dist=dist;
        pending.push(a);
      }
    }
    return pending.length;
  }
  function draw(renderer,rooms,people,day,now){
    if(rooms.root.parent!==scene)scene.add(rooms.root);
    const old=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled;
    const parents=people.map(o=>o.parent);
    try{
      for(const o of people)scene.add(o);
      renderer.shadowMap.enabled=false;
      for(const a of pending){
        const {ix,iz,w,h,d,u,v,s,c,cut,room,uniforms:ui,dist}=a;
        const size=a.mesh===selected?640:dist<(a.large?7:5)?396:dist<18?192:96;
        a.large=size>192;
        const width=Math.round(size*w/h);
        a.target??=new T.WebGLRenderTarget(width,size,{stencilBuffer:false});
        a.target.setSize(width,size);
        view.position.set(ix+c*u+s*d,rooms.root.position.y+(room===7?1.79:1.72)+v,iz-s*u+c*d);
        view.rotation.y=a.angle;
        kubachiAperture(view,w,h,d,u,v,cut,65);
        const [cx,cz]=rooms.centres[room];
        lamp.position.set(cx,rooms.root.position.y+2.55,cz);
        lamp.intensity=1.36*ui.lit.value;
        light.intensity=.84-(1-ui.lit.value)*(.08+.46*(1-day));
        scene.background.setRGB(.055+.33*day,.072+.41*day,.11+.48*day);
        renderer.setRenderTarget(a.target);renderer.render(scene,view);
        ui.roomView.value=a.target.texture;
        ui.detail.value=min(1,(40-dist)/7);
        a.last.copy(eye);a.time=now;a.day=day;
      }
    }finally{
      renderer.setRenderTarget(old);renderer.shadowMap.enabled=shadows;
      people.forEach((o,i)=>parents[i].add(o));
    }
  }
  return {prepare,draw,hide,tap,frame,cancel:()=>{zoom=false}};
};
