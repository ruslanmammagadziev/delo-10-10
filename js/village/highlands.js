// One distant layer, behind the playable ridges. DayNight still shades the sky.
window.KubachiHighlands=(()=>{
  let pano;
  function sky(T,bg){
    const mat=bg.sky.material;
    if(!pano){
      pano=new T.TextureLoader().load('HORIZON_WEBP');
      pano.wrapS=T.MirroredRepeatWrapping;
    }
    const ready={value:0};
    function reveal(){
      ready.value=1;
      for(const m of [bg.puffs,bg.ridges])m.traverse(o=>o.layers.disable(0));
    }
    if(pano.image?.complete) reveal();
    else {
      const check=()=>{if(pano.image?.width){ reveal();bg.sky.onBeforeRender=()=>{}; }};
      bg.sky.onBeforeRender=check;
    }
    mat.customProgramCacheKey=()=>'mountain-sky-1';
    mat.onBeforeCompile=sh=>{
      sh.uniforms.uHorizon={value:pano};
      sh.uniforms.uReady=ready;
      sh.vertexShader='varying vec3 vRay;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvRay=position;');
      sh.fragmentShader='uniform sampler2D uHorizon; uniform float uReady; varying vec3 vRay;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 d=normalize(vRay);
        float u=atan(d.x,d.z)*.318309886+.016;
        float h=asin(clamp(d.y,-1.,1.));
        float v=.157+h*.94;
        // Mirror the 180-degree panorama twice to close the seam at the back.
        vec3 distant=texture2D(uHorizon,vec2(u,clamp(v,.005,.995)),-.4).rgb;
        distant=mix(distant,vec3(.16,.435,.714),smoothstep(.67,1.,v));
        distant=mix(distant,vec3(.67,.746,.80),1.-smoothstep(-.46,.01,h));
        diffuseColor.rgb=mix(diffuseColor.rgb,distant,uReady);
      `);
    };
  }
  // Resolution changes only after a sustained load. Menus, first frames and
  // background tabs must never influence the gameplay budget.
  function budget(){
    let last=0,total=0,n=0,scale=1,fast=0,warm=8;
    function sample(playing){
      const now=performance.now(),ms=now-last;
      last=now;
      if(!playing||ms>250){total=n=fast=0;warm=8;return;}
      if(warm>0){warm--;return;}
      total+=ms;n++;
      if(total<1200||n<12)return;
      const mean=total/n;
      fast=mean<(scale===.70?23:19)?fast+1:0;
      if(mean>(scale===1?28:34) && scale>.71){scale=scale===1?.86:.70;warm=8;}
      else if(fast>=5 && scale<1){scale=scale===.70?.86:1;fast=0;warm=8;}
      n=total=0;
    }
    return {sample,get scale(){return scale;}};
  }
  // A leafy twig cutout used across tree species. The small inner leaves
  // overlap so lower mip levels retain a solid crown at a distance.
  function spray(T){
    const c=document.createElement('canvas');c.width=c.height=128;
    const g=c.getContext('2d');
    let s=311;
    const rand=()=>((s=s*16807%2147483647)/2147483647);
    for(let i=0;i<122;i++){
      const a=i*2.4,l=Math.sqrt(rand()),x=64+49*l*Math.sin(a),y=63+52*l*Math.cos(a);
      const v=Math.round(150+78*rand()+27*(1-y/128));
      g.fillStyle='rgb('+v+','+v+','+v+')';g.beginPath();
      g.ellipse(x,y,6+rand()*7,3.5+rand()*4,a+rand(),0,6.2832);g.fill();
    }
    return new T.CanvasTexture(c);
  }
  return {sky,budget,spray};
})();
