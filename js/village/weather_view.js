window.KubachiWeatherView=function(T,scene,dome,surface,warm,sky,ceiling){
  const net=KubachiWeather.network(),u=dome.material.uniforms;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const phase={value:0},gust={value:new T.Vector2()},cut={value:1},light={value:1},hail={value:0};
  const particles=new T.Group(),origin={value:new T.Vector2()};
  scene.add(particles);
  const overcast=new T.Color(),air=new T.Color(),oldFog=new T.Color(),sun=new T.Color(),hemi=new T.Color();
  // Repeat a world-space volume around the eye. Separate line and point
  // batches allow sleet without CPU animation or a screen-space overlay.
  function layer(snow){
    const g=new T.BufferGeometry(),vertices=[],params=[];
    let seed=snow?117:371;
    const random=()=>{seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296};
    for(let i=0;i<(snow?5200:5100);i++){
      const x=random()*32,y=random()*16,z=random()*32,r=random();
      for(let j=0;j<(snow?1:2);j++){vertices.push(x,y,z);params.push(j,r,randomSeed(x,z))}
    }
    function randomSeed(x,z){return (x*1.53+z*2.7)%1}
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('part',new T.Float32BufferAttribute(params,3));
    const level={value:0};
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{phase,gust,cut,level,light,hail,origin},
      vertexShader:`
        uniform float phase,level,cut,hail;
        uniform vec2 gust,origin;
        attribute vec3 part;
        varying float opacity;
        void main(){
          float size=part.y;
          vec3 pos=position;
          float fall=${snow?'mix(1.+floor(size*7.)*.25,10.,hail)':'12.+floor(size*6.)'};
          pos.y=mod(pos.y-phase*fall-cameraPosition.y+6.,16.)-6.;
          pos.xz+=gust*(position.y-pos.y)*.069;
          ${snow?`float wave=phase*.785398+position.x*5.;
            pos.xz+=vec2(.65*sin(wave),.43*cos(wave*2.))*(1.-hail);`:''}
          pos.xz=mod(pos.xz-cameraPosition.xz+16.,32.)-16.;
          float d=length(pos);
          vec3 world=pos+cameraPosition;
          vec2 yard=world.xz+origin+vec2(6.,1.);
          vec2 canopy=abs(mat2(.898794,.438371,.438371,-.898794)*yard);
          opacity=(1.-smoothstep(8.,16.,d))*smoothstep(cut,cut+.8,d)
            *(1.-smoothstep(level*.89,level+.01,part.z));
          if(canopy.x<9.04&&canopy.y<8.33&&world.y<6.28-canopy.x*.164)opacity=0.;
          ${snow?'opacity*=.53+.46*size;':`pos+=vec3(-gust.x*.013,.195+.235*size,-gust.y*.013)*part.x;
            opacity*=(.09+.38*part.x)*(.41+.58*size);`}
          gl_Position=projectionMatrix*viewMatrix*vec4(pos+cameraPosition,1.);
          gl_PointSize=clamp((14.+size*20.)/max(.8,d),1.,7.);
        }`,
      fragmentShader:`varying float opacity;uniform float light;
        void main(){
          float a=opacity;
          ${snow?'a*=1.-smoothstep(.15,.5,length(gl_PointCoord-.5));':''}
          gl_FragColor=vec4(vec3(.86,.913,1.)*light,a);
        }`
    });
    const object=snow?new T.Points(g,material):new T.LineSegments(g,material);
    object.name=snow?'Кубачи · снег':'Кубачи · дождь';object.visible=false;object.frustumCulled=false;
    object.renderOrder=904;particles.add(object);
    return intensity=>{object.visible=intensity>.012;level.value=intensity};
  }
  const rain=layer(false),snow=layer(true);
  let current=net.get(),dark=0,flash=0,day=1,night=false;
  let lastSky,skyAt;
  function update(daylight,midnight,mist=0){
    day=daylight;night=midnight;
    const now=net.now(),w=KubachiWeather.atmosphere(net.get(),now,mist);
    // Do not cut straight from a cached sky to a fresh observation after
    // reconnecting or resuming. Normal forecast transitions are already eased.
    if(lastSky){
      const f=1-Math.exp(-Math.min(500,Math.max(0,performance.now()-skyAt))/8500);
      for(const key of ['cloud','rain','flakes','wet','cover','fog','storm','hail','dx','dz','veil'])
        w[key]=lastSky[key]+f*(w[key]-lastSky[key]);
    }
    current=lastSky=w;skyAt=performance.now();
    u.valleyFog.value=w.veil*(1-daylight);
    dark=Math.min(1,.66*w.cloud*w.cloud+.34*w.rain+.17*w.flakes+.21*w.storm);
    flash=reduced?.matches?0:w.flash;
    const a=now*.000001;
    u.skyDrift.value.set(Math.sin(a)*3.2,Math.cos(a)*2.4);
    u.cloudLayer.value.set(w.cloud,dark,w.fog,flash);
    u.strikeDir.value.set(Math.cos(w.azimuth),Math.sin(w.azimuth));
    surface.value.set(w.wet,w.cover,w.fog,dark);
    phase.value=(now%4096000)/1000;
    gust.value.set(Math.max(-9,Math.min(9,w.dx)),Math.max(-9,Math.min(9,w.dz)));
    light.value=(night?.48:.64+.35*day)+.14*flash;
    hail.value=w.hail;
  }
  function outside(camera,insideCar=false,windowPass=false,view=null){
    const w=current;
    const target=view?.scene||scene,key=view?.warm||warm,fill=view?.sky||sky;
    if(particles.parent!==target)target.add(particles);
    if(!view)origin.value.set(0,0);
    key.intensity*=1-.88*dark;
    fill.intensity=fill.intensity*(1+.11*dark)+.245*flash;
    overcast.setRGB(.73,.82,1);
    fill.color.lerp(overcast,dark*.81);
    key.color.lerp(overcast,dark*.88);
    const k=night?.14:.57+.38*day;
    air.setRGB(.71*k,.775*k,.844*k).multiplyScalar(1-.35*dark+.26*flash);
    target.fog.color.lerp(air,Math.min(1,dark*.92+w.fog));
    target.fog.density=.0038+.007*w.veil+.0009*dark+.019*w.fog*w.fog+.0027*w.rain;
    const pos=camera.position;
    const roof=!view&&!windowPass&&(w.rain>.01||w.flakes>.01)&&ceiling(pos.x,pos.z,pos.y-.18)<pos.y+14;
    cut.value=roof?4.7:insideCar?1.74:windowPass?1.25:.58;
    rain(w.rain);snow(w.flakes);
  }
  // Light scattered by fog in front of the driver. Two depth-tested
  // translucent shells use the same pitch and direction as the road beam.
  let cones;
  function scatter(enabled,car,beam,heading){
    if(!enabled){if(cones)cones.visible=false;return}
    if(!cones){
      cones=new T.Group();
      const shape=new T.CylinderGeometry(.13,3.07,14,16,5,true);
      shape.translate(0,-7,0);
      const scatter=new T.ShaderMaterial({
        uniforms:{strength:{value:0}},depthWrite:false,side:T.BackSide,transparent:true,blending:T.AdditiveBlending,
        vertexShader:`varying vec3 viewRay,face;
          varying float fade;
          void main(){
            vec4 eye=modelViewMatrix*vec4(position,1.);
            viewRay=eye.xyz;face=normalMatrix*normal;fade=uv.y;
            gl_Position=projectionMatrix*eye;
          }`,
        fragmentShader:`uniform float strength;varying vec3 viewRay,face;
          varying float fade;
          void main(){
            float edge=abs(dot(normalize(face),normalize(viewRay)));
            float soft=smoothstep(.0,.335,edge);
            gl_FragColor=vec4(1.,.88,.66,.169*soft*fade*fade*strength);
          }`
      });
      cones.add(new T.Mesh(shape,scatter),new T.Mesh(shape,scatter));scene.add(cones);
    }
    cones.visible=true;cones.children[0].material.uniforms.strength.value=enabled;
    cones.position.copy(beam.position);
    const a=beam.position,b=beam.target.position;
    const angle=car?heading:Math.atan2(b.z-a.z,b.x-a.x);
    cones.rotation.set(0,-angle,Math.PI/2+Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),'YXZ');
    cones.children[1].visible=!!car;
    cones.children[0].position.z=car?-.721:0;
    cones.children[1].position.z=.721;
  }
  function chapter(view,camera,frame,night){
    if(!view.backdrop){hide();return}
    update(night?0:1,night);
    const sky=view.backdrop.material.uniforms;
    for(const field of ['cloudLayer','skyDrift','strikeDir'])sky[field].value.copy(u[field].value);
    sky.midnight.value=night?1:0;
    view.scene.fog.color.setHex(night?0x182439:0xd9e2e2);
    origin.value.set(frame[0],frame[1]);
    outside(camera,false,false,view);
  }
  function hide(){
    rain(0);snow(0);scene.fog.density=.0038;
  }
  function windows(camera,draw){
    const a=warm.intensity,b=sky.intensity;
    sun.copy(warm.color);hemi.copy(sky.color);
    oldFog.copy(scene.fog.color);
    try{outside(camera,false,true);draw()}
    finally{
      hide();warm.intensity=a;sky.intensity=b;
      warm.color.copy(sun);sky.color.copy(hemi);scene.fog.color.copy(oldFog);
    }
  }
  function label(short=false){
    const w=current||net.get(),t=Math.round(w.temp);
    const degrees=w.temp==null?'':(t>0?'+':'')+t+'°';
    if(short)return w.name+' '+degrees;
    const source={current:'Москва',forecast:'Москва · прогноз',saved:'Последняя сводка Москвы',local:'Без связи · сезонная погода'}[w.source];
    const time=new Date(w.at+10800000).toISOString().slice(11,16);
    return source+' · '+w.name+' '+degrees+(w.temp==null?'':' · '+Math.round(w.wind)+' м/с · '+time+' МСК');
  }
  return {update,hide,outside,windows,chapter,scatter,label,get state(){return current}};
};
