// A single sky pass shared by the square, the open village and the courtyard.
window.KubachiSky=function(T,radius){
  const sky=new T.Mesh(new T.SphereGeometry(radius,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sunDir:{value:new T.Vector3(-42,48,-32)},daylight:{value:1},midnight:{value:0}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float daylight,midnight;uniform vec3 sunDir;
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
      vec2 p=d.xz/(h+.138)*2.64+vec2(3.6,-8.6);
      float n=detail(p);
      float veil=smoothstep(.404,.692,n)*smoothstep(-.021,.165,h);
      float fold=detail(p*2.5+vec2(4.,2.1));
      vec3 cloud=mix(vec3(.613,.687,.79),vec3(1.,.992,.974),.36+.62*fold+.28*sun);
      // Clear intervals in the morning, with clouds building by noon.
      float clearMorning=smoothstep(.03,20.,sunDir.z);
      sky=mix(sky,mix(vec3(.43,.673,.845),vec3(.039,.19,.376),pow(h,.33)),clearMorning);
      sky=mix(sky,cloud,veil*(.905-clearMorning*.886));
      sky+=vec3(1.,.867,.686)*(.18*pow(sun,8.)+.56*pow(sun,115.)+.85*pow(sun,720.))*(1.-.66*veil);
      dusk+=vec3(.24,.113,.083)*veil;
      if(midnight>0.){
        // Stars stay pinned to world directions while the player turns.
        vec2 grid=d.xz/(h+.24)*132.;
        float star=smoothstep(.974,1.,hash(floor(grid)))*(1.-smoothstep(.012,.18,length(fract(grid)-.5)));
        float r=length(d-normalize(vec3(.72,.23,.62)));
        vec3 night=mix(vec3(.249,.305,.425),vec3(.017,.043,.113),smoothstep(-.05,.58,h));
        night+=.62*star*smoothstep(.035,.33,h)*(1.-veil);
        night+=vec3(.37,.52,.76)*(.27*exp(-r*7.)+.39*exp(-r*31.));
        night+=vec3(1.,.96,.88)*(1.-smoothstep(.021,.023,r));
        dusk=mix(dusk,mix(night,vec3(.112,.168,.249)+.094*fold,veil*.75),midnight);
      }
      gl_FragColor=vec4(mix(dusk,sky,daylight),1.);
    }`
  }));
  sky.renderOrder=900;
  return sky;
};
