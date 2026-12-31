// A single sky pass shared by the square, the open village and the courtyard.
window.KubachiSky=function(T,radius){
  const sky=new T.Mesh(new T.SphereGeometry(radius,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sunDir:{value:new T.Vector3(-42,48,-32)},daylight:{value:1},midnight:{value:0},valleyFog:{value:0},
      cloudLayer:{value:new T.Vector4(.39,0,0,0)},skyDrift:{value:new T.Vector2()},strikeDir:{value:new T.Vector2(1,0)}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float daylight,midnight,valleyFog;uniform vec3 sunDir;
    uniform vec4 cloudLayer;uniform vec2 skyDrift,strikeDir;
    varying vec3 ray;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
        mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    float detail(vec2 p){
      mat2 R=mat2(1.74,1.18,-1.18,1.74);
      float n=.5*noise(p);p=R*p;n+=.25*noise(p);p=R*p;
      n+=.145*noise(p);p=R*p;n+=.076*noise(p);p=R*p;
      return n+.04*noise(p);
    }
    void main(){
      vec3 d=normalize(ray);
      float sun=max(0.,dot(d,normalize(sunDir)));
      float h=max(.0,d.y);
      vec3 dusk=mix(vec3(.64,.515,.48),vec3(.079,.138,.235),smoothstep(-.028,.51,h));
      vec3 sky=mix(vec3(.794,.859,.924),vec3(.104,.365,.667),pow(h,.494));
      vec2 p=d.xz/(h+.138)*2.64+vec2(3.6,-8.6)+skyDrift;
      float cover=cloudLayer.x,storm=cloudLayer.y;
      float n=detail(p);
      float veil=smoothstep(.678,.94,n+.56*cover)*smoothstep(-.021,.165,h);
      veil=mix(veil,.89+.11*n,smoothstep(.68,.99,cover));
      float fold=detail(p*2.5+vec2(4.,2.1));
      vec3 cloud=mix(vec3(.613,.687,.79),vec3(1.,.992,.974),.36+.62*fold+.28*sun);
      sky=mix(sky,vec3(.049,.22,.46),.46*(1.-cover)*smoothstep(.0,.48,h));
      cloud=mix(cloud,vec3(.175,.224,.303)+.19*fold+.26*n,storm);
      sky=mix(sky,cloud,veil);
      sky+=vec3(1.,.867,.686)*(.18*pow(sun,8.)+.56*pow(sun,115.)+.85*pow(sun,720.))*(1.-veil)*(1.-storm);
      dusk=mix(dusk+vec3(.24,.113,.083)*veil,cloud*.59,storm);
      if(midnight>0.){
        // Stars stay pinned to world directions while the player turns.
        vec2 grid=d.xz/(h+.24)*132.;
        float star=smoothstep(.974,1.,hash(floor(grid)))*(1.-smoothstep(.012,.18,length(fract(grid)-.5)));
        float r=length(d-normalize(vec3(.72,.23,.62)));
        vec3 night=mix(vec3(.249,.305,.425),vec3(.017,.043,.113),smoothstep(-.05,.58,h));
        night+=.62*star*smoothstep(.035,.33,h)*(1.-veil);
        night+=vec3(.37,.52,.76)*(.27*exp(-r*7.)+.39*exp(-r*31.))*(1.-veil);
        night+=vec3(1.,.96,.88)*(1.-smoothstep(.021,.023,r))*(1.-veil);
        dusk=mix(dusk,mix(night,vec3(.112,.168,.249)+.094*fold,veil*.75),midnight);
      }
      vec3 air=vec3(.71,.775,.844)*mix(.57+.38*daylight,.14,midnight)*(1.-.35*storm);
      // The custom ridge and sky shaders bypass Three's fog pass. Share
      // the horizon tone so that the edge of a ridge dissolves into mist.
      air=mix(air,vec3(.184,.235,.306),valleyFog);
      float haze=clamp(.65*storm+cloudLayer.z,0.,1.)*(1.-smoothstep(.0,.4+.39*cloudLayer.z,h));
      haze=mix(max(haze,smoothstep(.22,.91,cover)),haze,smoothstep(-.05,.154,d.y));
      vec3 color=mix(mix(dusk,sky,daylight),air,haze);
      if(cloudLayer.w>.001){
        float side=dot(d.xz,vec2(-strikeDir.y,strikeDir.x));
        float front=smoothstep(.61,.86,dot(d.xz,strikeDir));
        float branch=(noise(vec2(h*23.,strikeDir.x*82.))-.5)*.069+.016*noise(vec2(h*141.,4.7));
        float bolt=abs(side+branch+.163*(h-.15));
        float streak=(1.-smoothstep(.00045,.0023,bolt)+.44*exp(-bolt*96.))*(1.-smoothstep(.19,.32,h))*smoothstep(-.055,.019,d.y);
        float bloom=exp(-length(vec2(side,h-.23))*5.);
        color+=cloudLayer.w*vec3(.715,.797,1.)*(.183+.29*fold*smoothstep(.0,.12,h)+front*(streak+.77*bloom));
      }
      gl_FragColor=vec4(color,1.);
    }`
  }));
  sky.renderOrder=900;
  return sky;
};
