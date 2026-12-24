// Local damage fields are attached to the paint mesh, not projected on the screen.
window.KubachiPanels=function(T,L,W){
  const marks=Array.from({length:6},()=>new T.Vector4());
  const count={value:0};
  function update(scars){
    count.value=Math.min(6,scars?.length||0);
    for(let i=0;i<count.value;i++){
      const [zone,force,j]=scars[i],u=j/1000;
      const side=zone==='right'||zone==='left';
      marks[i].set(side?(u-.5)*L*.56:(zone==='rear'?-1:1)*(L/2-.105),
        zone==='landing'?.44:.64+.19*((j%73)/73),
        side?(zone==='left'?-1:1)*(W*.5-.05):(u-.5)*W*.69,
        Math.min(1,.28+force*.043));
    }
  }
  function apply(s,paint){
    s.uniforms.scars={value:marks};s.uniforms.scarCount=count;
    const decl='uniform vec4 scars[6];uniform int scarCount;varying vec3 dentPos;\n';
    s.vertexShader=decl+s.vertexShader.replace('#include <project_vertex>',`
    dentPos=position;
    if(${paint}){
      float dentDepth=0.;
      for(int j=0;j<6;j++){
        if(j>=scarCount)break;
        vec3 delta=(position-scars[j].xyz)*vec3(1.,1.85,1.);
        float depth=1.-smoothstep(.04,.47*scars[j].w+.09,length(delta));
        dentDepth=max(dentDepth,depth*depth*scars[j].w);
      }
      transformed-=normal*dentDepth*(abs(position.x)>1.65?.018:.004);
    }
    #include <project_vertex>`);
    const marker=paint==='true'?'#include <color_fragment>':'material.diffuseColor*=1.-.18*rolloff*edge;';
    const rgb=paint==='true'?'diffuseColor.rgb':'material.diffuseColor';
    s.fragmentShader=decl+s.fragmentShader.replace(marker,marker+`
      for(int j=0;j<6;j++){
        if(j>=scarCount)break;
        vec3 dv=dentPos-scars[j].xyz;
        float radius=.44*scars[j].w+.11;
        float v=length(dv*vec3(1.,1.82,1.))/radius;
        if(v<1.){
          float d=dv.x+dv.z;
          float phase=scars[j].x*7.5+scars[j].y*26.3;
          float wav=.006*sin(20.*d+phase)+.002*sin(48.*d+phase);
          float h=dv.y+(.14*sin(phase)+.05)*d+wav+.07*d*d;
          float ridge=(.41+3.4*(dv.y-.26*d)/radius)*exp(-v*v*4.);
          float lip=smoothstep(.35,.55,v)*(1.-smoothstep(.55,.87,v));
          float grit=fract(sin(dot(floor(dentPos*410.),vec3(12.93,57.4,23.36)))*437.14);
          float haze=(1.-smoothstep(.02,.105,abs(h+wav*2.)))*(1.-smoothstep(.36,.94,v));
          float cut=1.-smoothstep(.001,.011,abs(h)+.007*grit);
          float chip=1.-smoothstep(.003,.022,abs(h+.043+.153*d+.56*d*d)+.013*grit);
          float scratch=1.-smoothstep(.001,.007,abs(h-.019+.022*d)+.002*grit);
          float edge=exp(-abs(h-.008)*210.);
          ${rgb}=mix(${rgb}*(1.-ridge)+vec3(.045,.025,.019)*lip,vec3(.28,.24,.21),haze*.32*grit);
          ${rgb}=mix(${rgb},vec3(.80,.76,.71),max(max(cut,.83*chip),max(.57*scratch,.5*edge))*(1.-smoothstep(.32,.94,v)));
        }
      }`);
  }
  return {apply,update};
};