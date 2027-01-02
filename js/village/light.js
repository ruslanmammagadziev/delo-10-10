// Screen-space contact shading and the final colour transform. Keep native
// MSAA if the WebView cannot resolve a depth texture with multisampling.
window.KubachiLight=function(T,renderer){
  const gl=renderer.getContext(),caps=renderer.capabilities;
  if(!caps.isWebGL2||caps.maxSamples<2||gl.isContextLost())return null;
  const touch=matchMedia('(pointer:coarse)').matches;
  const size=new T.Vector2(),nearFar=new T.Vector2(),projection=new T.Vector2();
  const target=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    depthBuffer:true,stencilBuffer:false,samples:Math.min(touch?2:4,caps.maxSamples)});
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
  const uniforms={
    picture:{value:target.texture},depthMap:{value:target.depthTexture},
    pixel:{value:new T.Vector2()},nearFar:{value:nearFar},projection:{value:projection},
    sun:{value:1},contact:{value:true}
  };
  const shader=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord;
      uniform sampler2D picture,depthMap;
      uniform vec2 pixel,nearFar,projection;
      uniform float sun;
      uniform bool contact;
      float depth(vec2 uv){
        float z=texture2D(depthMap,uv).r;
        return nearFar.x/(1.-z*(1.-nearFar.x/nearFar.y));
      }
      // Compare opposite offsets. Constant gradients on walls and slopes
      // cancel. Reject discontinuities behind an object near the camera.
      float pairAt(vec2 dir,float z,float radius){
        vec2 delta=dir*projection*radius/z;
        vec2 v=(z-vec2(depth(coord+delta),depth(coord-delta)))/radius;
        vec2 w=1.-smoothstep(vec2(.69),vec2(2.65),abs(v));
        return clamp(dot(clamp(v,vec2(-.55),vec2(.65)),w)-.065,0.,.59);
      }
      void main(){
        vec3 c=texture2D(picture,coord).rgb;
        float z=depth(coord);
        if(contact&&z<42.){
          float radius=clamp(.016*z+.017,.019,.29);
          float r=radius*.43;
          float ao=pairAt(vec2(1.,0.),z,r)+pairAt(vec2(0.,1.),z,r);
          ao+=pairAt(vec2(.71,.71),z,radius)+pairAt(vec2(-.71,.71),z,radius);
          ao+=pairAt(vec2(.27,.96),z,radius*1.89)+pairAt(vec2(-.96,.27),z,radius*1.89);
          c*=1.-vec3(.094,.105,.121)*min(2.7,ao)*smoothstep(.82,2.32,z)*(1.-smoothstep(22.,42.,z));
        }
        vec3 n=texture2D(picture,coord+vec2(0.,pixel.y)).rgb;
        vec3 s=texture2D(picture,coord-vec2(0.,pixel.y)).rgb;
        vec3 e=texture2D(picture,coord+vec2(pixel.x,0.)).rgb;
        vec3 w=texture2D(picture,coord-vec2(pixel.x,0.)).rgb;
        vec3 avg=.25*(n+s+e+w);
        c+=clamp((c-avg)*mix(.028,.159,smoothstep(.84,2.,z)),vec3(-.021),vec3(.026));
        float l=dot(c,vec3(.2126,.7152,.0722));
        vec3 shade=mix(vec3(.018,.032,.054),vec3(.005,.015,.026),sun);
        c=mix(c,vec3(l),.042);
        c+=shade*(1.-smoothstep(.04,.43,l));
        c+=sun*vec3(.022,.012,-.007)*smoothstep(.32,.87,l);
        c+=vec3(.02,.025,.025)*(1.-sun)*smoothstep(0.,.37,l);
        c+=.25*(c-.5)*c*(1.-c);
        c-=.78*max(vec3(0.),c-.83)*max(vec3(0.),c-.83);
        vec2 r=coord-.5;
        c*=1.-.139*dot(r,r);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),shader);
  screen.frustumCulled=false;scene.add(screen);
  let frames=0,seconds=0,bypass=false,check=true;
  return (world,camera,day,dt,contact=true)=>{
    if(bypass)return false;
    renderer.getDrawingBufferSize(size);
    if(size.x*size.y>(touch?1430000:2300000))return false;
    if(size.x!==target.width||size.y!==target.height){
      target.setSize(size.x,size.y);check=true;
      uniforms.pixel.value.set(1/size.x,1/size.y);
    }
    // Avoid repeated expensive full-screen passes in slow phone WebViews.
    if(touch&&dt>0&&frames<120){
      frames++;if(frames>30)seconds+=dt;
      if(frames===120&&seconds>3.48){bypass=true;target.dispose();return false}
    }
    nearFar.set(camera.near,camera.far);
    projection.set(.5*camera.projectionMatrix.elements[0],.5*camera.projectionMatrix.elements[5]);
    uniforms.sun.value=day;
    uniforms.contact.value=contact;
    renderer.setRenderTarget(target);
    if(check&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
      renderer.setRenderTarget(null);bypass=true;target.dispose();return false;
    }
    check=false;renderer.render(world,camera);
    renderer.setRenderTarget(null);renderer.render(scene,eye);
    return true;
  };
};
