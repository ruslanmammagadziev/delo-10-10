// One fracture map for the fleet. The two channels encode fissures and
// secondary chips. It is sampled in metres on each window, never in screen space.
window.KubachiCrash=(()=>{
  let spider;
  function fracture(T){
    if(spider)return spider;
    const c=document.createElement('canvas');c.width=c.height=768;
    const g=c.getContext('2d');let seed=7391;
    const rnd=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    g.fillStyle='#000';g.fillRect(0,0,768,768);g.translate(384,384);
    function trace(a,b,w,ink){
      const dx=b[0]-a[0],dy=b[1]-a[1];
      g.lineWidth=w;g.strokeStyle=ink;g.beginPath();g.moveTo(...a);
      const steps=Math.ceil(Math.hypot(dx,dy)/9);
      for(let j=1;j<steps;j++){
        const r=(rnd()-.5)*.069;
        g.lineTo(a[0]+dx*j/steps+r*dy,a[1]+dy*j/steps-r*dx);
      }
      g.lineTo(...b);g.stroke();
    }
    const rays=[];
    for(let i=0;i<31;i++){
      let a=(i+rnd()*.78)*Math.PI*2/31;
      const path=[[0,0]],end=i%3===1?6:2+Math.floor(5*rnd());
      for(let j=1;j<=end;j++){
        const r=[0,12,26,50,88,186,329][j]*(.8+rnd()*.33);
        a+=(rnd()-.5)*.21;
        const pt=[Math.cos(a)*r,Math.sin(a)*r];
        trace(path[j-1],pt,2.45-.224*j,'#ff1010');
        if(j>2&&rnd()<.71)trace(pt,[pt[0]+Math.cos(a+.53)*r*.45,pt[1]+Math.sin(a+.53)*r*.45],.94,'#b81010');
        path.push(pt);
      }
      rays.push(path);
    }
    rays.forEach((ray,i)=>ray.forEach((pt,k)=>{
      const q=rays[(i+1)%rays.length][k];
      if(k&&q&&rnd()<1.11-k*.136)trace(pt,q,1.34,'#f73111');
    }));
    for(let j=0;j<1150;j++){
      const a=rnd()*6.283,r=2+rnd()**2*57;
      g.fillStyle=rnd()<.3?'#bbffdd':'#aa5722';g.fillRect(r*Math.cos(a),r*Math.sin(a),rnd()*3,rnd()*3);
    }
    spider=new T.CanvasTexture(c);spider.anisotropy=4;return spider;
  }
  return function(T,n,L,W,H){
    const state={n,L,W,H,front:{value:0},rear:{value:0}};
    const door={value:new T.Vector4()},impact={value:new T.Vector4()};
    const fit={value:new T.Vector4(W*.5,H,L*.5,n)};
    const atlas={value:null};
    // X of front door, mid glass height, rear glass height, front glass height
    const windows={value:new T.Vector4(...[
      [.23,1.16,1.18,1.16],[.23,1.11,1.15,1.13],[.27,1.13,1.17,1.14],[.14,1.30,1.32,1.32],
      [.29,1.16,1.23,1.155],[.49,1.52,1.52,1.54],[.27,1.34,1.35,1.35],[.16,1.605,1.585,1.612],
      [1.44,1.63,1.64,1.65],[.29,1.14,1.14,1.16],[.12,1.07,1.13,1.14],[.08,.99,1.04,1.05]
    ][n])};
    function update(p){
      const d=p.damage;
      const f=state.front.value=d?.front||0,r=state.rear.value=d?.rear||0;
      door.value.set(d?.left||0,d?.right||0,d?.lx??.5,d?.rx??.5);
      impact.value.set(f,r,d?.fx??.4,d?.bx??.55);
      if(d&&!atlas.value)atlas.value=fracture(T);
    }
    function shader(s,glass){
      Object.assign(s.uniforms,{impact,door,carFit:fit,panes:windows,fractures:atlas});
      const common='uniform vec4 impact,door,carFit,panes;varying vec3 cabPoint,cabNormal;varying float fold;\n';
      s.vertexShader=common+s.vertexShader.replace('#include <project_vertex>',`
        cabPoint=position;cabNormal=normal;fold=0.;
        if(carFit.w==7.&&impact.x>.0&&position.x>1.48&&position.y<1.148){
          float dz=position.z-(impact.z-.5)*1.42;
          float crush=smoothstep(1.48,1.84,position.x)*impact.x*(.19+.81*exp(-3.2*dz*dz));
          transformed.x-=(.11-.066*smoothstep(.56,.82,position.y))*crush;
          transformed.y-=.026*crush;
        }
        float weight=position.z<0.?door.x:door.y;
        if(weight>.001){
          float u=position.z<0.?door.z:door.w;
          float dx=position.x-panes.x-(u-.5)*.84;
          float dy=position.y-panes.y*.616-.12*(u-.5);
          float radius=length(vec2(dx,dy*1.6));
          float arc=1.-smoothstep(.04,.66+weight*.23,radius);
          float edge=exp(-abs(dy+.25*dx+.045*sin(dx*12.))*34.);
          float side=smoothstep(carFit.x*.53,carFit.x*.82,abs(position.z));
          float k=side*weight*arc;
          if(carFit.w==7.)k*=1.-smoothstep(1.025,1.162,position.y);
          float crease=k*(.141+.043*edge+.026*sin(21.*dy+dx*7.));
          // Door cards are low-poly slabs, while the outer skin has much finer folds.
          // Inset the entire lining, otherwise large triangles cut through the pressed skin.
          float liner=${n<10&&!glass?'(coach==6.||coach==7.?1.:0.)':'0.'};
          float inward=weight*.216*smoothstep(.48,.74,abs(position.z)/carFit.x);
          transformed.z-=sign(position.z)*mix(crease,inward,liner);
          transformed.x+=k*.018*sin(18.*dy);
          transformed.y-=k*.022;
          fold=k*(.25+dy*2.32+.28*edge+.21*sin(29.*dy+dx*8.));
        }
        #include <project_vertex>`);
      const finish=glass?`
        float lateral=abs(normalize(cabNormal).z);
        bool side=lateral>.73&&abs(cabPoint.z)>.50*carFit.x;
        bool front=cabPoint.x>0.;
        float force=side?(cabPoint.z<0.?door.x:door.y):(front?impact.x:impact.y);
        if(force>.245&&cabPoint.y>panes.y*.77){
          float cx=panes.x+((cabPoint.z<0.?door.z:door.w)-.5)*.64;
          float cz=((front?impact.z:impact.w)-.5)*carFit.x*1.12;
          vec2 uv=side?vec2(cabPoint.x-cx,cabPoint.y-panes.y):vec2(cabPoint.z-cz,(cabPoint.y-(front?panes.w:panes.z))*1.43);
          float radius=(.24+force*.93)*(side?.81:1.);
          vec2 q=uv/radius;
          vec2 lines=texture2D(fractures,q*.5+.5).rg;
          float dist=length(q);
          float crack=(lines.x*1.85+lines.y*.43)*(1.-smoothstep(.54,1.,dist));
          if(!side&&front){
            vec2 v=(uv-vec2(sign(cz+.001)*-.46,-.094))/.68;
            crack+=smoothstep(.7,1.,force)*texture2D(fractures,vec2(.5)-v*.5).r*1.45*(1.-smoothstep(.37,.9,length(v)));
          }
          float a=atan(q.y,q.x);
          float torn=dist+.052*sin(9.*a)+.025*sin(22.*a+1.5)+.021*cos(43.*a)+.017*sin(127.*a);
          float hole=(force-.58)*(side?1.09:front?.04:1.15);
          if(force>.63&&(side||!front)&&torn<hole)discard;
          float rim=force>.63?1.-smoothstep(.0,.027,abs(torn-hole)):0.;
          float splinter=clamp(crack+rim,.0,1.);
          outgoingLight=mix(outgoingLight,vec3(.68,.85,.92),splinter);
          diffuseColor.a=max(diffuseColor.a,splinter*.94);
        }`:`
        outgoingLight*=clamp(1.-fold,.34,1.52);`;
      s.fragmentShader=common+'uniform sampler2D fractures;\n'+s.fragmentShader.replace('#include <output_fragment>',finish+'\n#include <output_fragment>');
      if(!glass&&window.KubachiBumperShader)window.KubachiBumperShader(s,state);
    }
    return {update,shader,id:n};
  };
})();