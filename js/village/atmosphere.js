// Режим съёмки меняет свет, но не прерывает расписание села.
window.KubachiAtmosphere=function(T,scene,S){
  const labels=['Авто','Ясно','Туман','Дождь','Закат'],key='kubachi.weather.v1';
  let mode=0,hour=9.5,elapsed=0,prev=performance.now();
  try{const value=+localStorage.getItem(key);if(labels[value])mode=value;}catch{}
  const value=new T.Vector3(),clock={value:0};
  function time(h,instant=false){
    hour=h;
    window.DayNight?.set(mode===4?18.65:hour,{persist:false,instant});
    S.dnToggle?.refresh();
  }
  function select(i){
    mode=i;try{localStorage.setItem(key,i);}catch{}
    time(hour,true);
  }
  const points=[];
  for(let i=0;i<1180;i++){
    const x=Math.random()*34-17,y=Math.random()*19,z=Math.random()*34-17;
    points.push(x,y,z, x,y,z);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('end',new T.Float32BufferAttribute(Array.from({length:points.length/3},(_,i)=>i%2),1));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock,alpha:{value:0}},
    vertexShader:`uniform float clock;attribute float end;varying float fade;
    void main(){
      vec3 p=position;
      p.y=mod(p.y-clock*(12.+fract(p.x)*4.),19.)-4.;
      p.x+=.16*p.y+.19*sin(clock);
      p+=vec3(.053,.33,.013)*end;
      fade=(.28+.72*end)*smoothstep(-1.,2.,p.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`uniform float alpha;varying float fade;
      void main(){gl_FragColor=vec4(.73,.85,.98,alpha*fade);}`
  });
  const drops=new T.LineSegments(g,mat);drops.frustumCulled=false;
  drops.visible=false;drops.name='kubachi:rain';scene.add(drops);
  const overcast=new T.Color(0xabbfd3),dusk=new T.Color(0xff9052);
  const fogColor=new T.Color();
  let far,near;
  function apply(sun,hemi){
    const now=performance.now(),dt=Math.min(.12,(now-prev)*.001);prev=now;
    const outside=S.rid==='kubachi'&&!S.farm?.room;
    if(!S.paused)clock.value+=dt;
    if(outside&&!S.firstDayBlocked&&!S.paused)elapsed+=dt;
    const cycle=elapsed%244,ramp=(x,a,b)=>Math.min(1,Math.max(0,Math.min(x-a,b-x)/10));
    const rain=mode===3?1:mode===0?ramp(cycle,144,192):0;
    const mist=mode===2?1:mode===0?ramp(cycle,62,115)*.76:0;
    value.set(rain,mist,mode===4?1:hour>18?.48:0);
    if(!outside)value.set(0,0,0);
    drops.visible=value.x>.01;
    if(drops.visible){
      drops.position.set(S.px,S.py,S.pz);mat.uniforms.alpha.value=rain*.59;
    }
    if(!outside)return;
    const gray=.79*rain+.54*mist;
    if(sun&&hemi){
      sun.color.lerp(dusk,value.z*.77).lerp(overcast,gray);
      sun.intensity*=1-gray;hemi.color.lerp(overcast,gray);
      hemi.intensity+=gray*.17;
    }
    if(scene.fog?.isFog&&gray){
      far=scene.fog.far;near=scene.fog.near;fogColor.copy(scene.fog.color);
      const k=Math.max(mist,rain);
      scene.fog.near+=(22-near)*k;
      scene.fog.far+=((mist>rain?94:186)-far)*k;
      scene.fog.color.lerp(overcast,gray);
    }
  }
  function reset(){
    if(far!==undefined){
      scene.fog.far=far;scene.fog.near=near;scene.fog.color.copy(fogColor);far=undefined;
    }
  }
  return {apply,reset,time,value,clock,next(){select((mode+1)%labels.length);},
    morning(){if(mode===4)select(0);time(8.5,true);},get label(){return labels[mode];}};
};
