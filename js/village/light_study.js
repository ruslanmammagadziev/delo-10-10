// Отдельный стенд. Два рендера одной сцены без непрерывной нагрузки на GPU.
window.FirstDay = {
  study:true,
  mount({S,T,scene,renderer:r}) {
    S.paused = S.firstDayBlocked = true;
    document.body.className='day-lock';
    const canvases = [0,1].map(()=>document.body.appendChild(document.createElement('canvas')));
    const css=document.createElement('style');
    css.textContent=`
      body{background:#121d24;display:grid;place-items:center;color:#fff}
      #c,#ui,.load{display:none!important}
      body>canvas:not(#c){position:absolute;width:100%;height:100%;object-fit:contain}
      #compare{position:fixed;z-index:100;bottom:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:5px;background:#102633e8;border-radius:32px;box-shadow:0 4px 22px #051b2d66}
      #compare button{font:800 14px Nunito,sans-serif;white-space:nowrap;color:#fff;background:none;border:0;padding:10px 15px;border-radius:24px;cursor:pointer}
      #compare button.on{background:#ffda96;color:#263843}
      #compare input{width:clamp(70px,22vw,260px);accent-color:#ffda96}
    `;
    document.head.append(css);
    const w=1600,h=1200;
    r.setPixelRatio(1);
    r.setSize(w,h,false);
    const cam=new T.OrthographicCamera(-29,29,21.75,-21.75,1,240);
    cam.position.set(48,62,64);
    cam.lookAt(-6,4,-10);
    cam.updateMatrixWorld();
    const sun=scene.getObjectByProperty('type','DirectionalLight');
    const sky=scene.getObjectByProperty('type','HemisphereLight');
    S.region.update(0.016,{x:-8,y:4,z:-10},cam);
    function snapshot(canvas) {
      canvas.width=w; canvas.height=h;
      canvas.getContext('2d').drawImage(r.domElement,0,0);
    }
    r.render(scene,cam);
    snapshot(canvases[0]);
    sun.position.set(-38,37,7);
    sun.target.position.set(-7,2,-12);
    sun.color.setRGB(1,.825,.62);
    sun.intensity=.91;
    sky.color.setRGB(.58,.76,1);
    sky.groundColor.setRGB(.61,.42,.37);
    sky.intensity=.46;
    sun.shadow.map?.dispose();
    sun.shadow.map=null;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-43,right:43,bottom:-43,top:43,far:125});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=-.00025;
    sun.shadow.normalBias=.055;
    sun.shadow.radius=2.4;
    const maxAniso=Math.min(8,r.capabilities.getMaxAnisotropy());
    scene.traverse(m=>{
      if(!m.isMesh)return;
      if(m.material.map){m.material.map.anisotropy=maxAniso;m.material.map.needsUpdate=true;}
      if(m.material.isMeshToonMaterial && !m.material.transparent) m.receiveShadow=true;
    });
    let seed=350;
    const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const parts=[];
    function shrub(x,y,z,radius,height,base){
      for(let i=0;i<70;i++){
        const angle=rnd()*Math.PI*2, k=Math.sqrt(rnd()), u=rnd()*.55+.45;
        const s=radius*(.10+.32*rnd());
        const level=Math.sqrt(1-k*k)*(u+.2)-.45;
        const color=base.clone().multiplyScalar((.72+level*.45)*(.67+rnd()*.53));
        parts.push([x+Math.cos(angle)*k*radius,y+height*level,z+Math.sin(angle)*k*radius,s,color]);
      }
    }
    // Детали поверх существующих групп крон (20 треугольников в упрощённой сетке).
    scene.traverse(m=>{
      if(m.name!=='crownsNearLo' && m.name!=='crownsFar')return;
      const pos=m.geometry.attributes.position;
      const box=new T.Box3(), v=new T.Vector3();
      for(let i=0;i<pos.count;i+=60){
        box.makeEmpty();
        for(let j=i;j<Math.min(i+60,pos.count);j++)box.expandByPoint(v.fromBufferAttribute(pos,j));
        box.getCenter(v);
        if(Math.hypot(v.x+6,v.z+10)>51)continue;
        const b=box.getSize(new T.Vector3());
        if(b.x>9||b.z>9)continue;
        const color=new T.Color([0xe79a40,0xffbd4f,0xd96434,0x97ab57,0xed9034][Math.floor(rnd()*5)]);
        shrub(v.x,v.y,v.z,b.x*.64,b.y*.92,color);
        const ground=S.region.ground(v.x,v.z);
        if(Math.abs(ground-v.y)<8)shrub(v.x+.5,ground+.29,v.z+.35,.84,.78,new T.Color(0x89964b));
      }
    });
    const ground=(x,z)=>S.region.ground(x,z);
    function stem(x,y,z,h,b,t,c) {
      const mesh=new T.Mesh(new T.CylinderGeometry(t,b,h,9),new T.MeshLambertMaterial({color:c}));
      mesh.position.set(x,y+h/2,z);mesh.castShadow=mesh.receiveShadow=true;
      scene.add(mesh);
    }
    function tree(x,z,h,c){
      const y=ground(x,z);
      stem(x,y-.24,z,h,.19,.065,0x79543e);
      const tone=new T.Color(c);
      for(let j=0;j<5;j++){
        const a=j*2.4;
        const radius=(j===4?.05:.2)*h;
        shrub(x+Math.sin(a)*radius,y+h*(j===4?1.28:.96+.13*rnd()),z+Math.cos(a)*radius,
          h*.32,h*.52,tone.clone().multiplyScalar(j===4?1.28:.8+rnd()*.25));
      }
      for(let j=0;j<5;j++){
        const a=j*1.26,xx=x+Math.sin(a)*.74,zz=z+Math.cos(a)*.74;
        shrub(xx,ground(xx,zz)+.17,zz,.47+rnd()*.4,.42,new T.Color(0x829848));
      }
    }
    [[-29.4,-7.1,3.8,0xe59c34],[1,-16.4,3.1,0xcc6121],[2.4,-34.4,4.4,0xf6ad39],
      [-9.7,-36.9,3.7,0xbf632d],[-7,-39.7,3.3,0xf89b21],[-3,-41,5.4,0x829047],
      [-2,-38,3.2,0xe8b937],[2,-40,3.7,0xce6125],[-28.5,-29.8,4.1,0xf9af2e],
      [-31,-30,3,0x738545],[-42,-29.6,3.2,0xc16b25],[-38.5,-28,5,0xf8bc41]
    ].forEach(a=>tree(...a));
    for(const [x,z] of [[-15,-7],[-12.3,-7],[-6.4,-6.6],[18.4,-9.9],[22.6,-10.2],[9.3,-3.8]]){
      const y=ground(x,z);
      stem(x,y,z,.55,.3,.44,0xa54e32);stem(x,y+.49,z,.12,.49,.49,0xea9760);
      shrub(x,y+.8,z,.58,.59,new T.Color(0x6f9d52));
      for(let j=0;j<12;j++)parts.push([x+rnd()-.5,y+1+rnd()*.3,z+rnd()-.5,.11,new T.Color(j%2?0xe54144:0xffd284)]);
    }
    const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),parts.length);
    const o=new T.Object3D();
    parts.forEach(([x,y,z,s,c],i)=>{
      o.position.set(x,y,z);o.scale.set(s,s*.9,s);o.rotation.set(rnd(),rnd(),rnd());o.updateMatrix();
      leaves.setMatrixAt(i,o.matrix);leaves.setColorAt(i,c);
    });
    leaves.castShadow=leaves.receiveShadow=true;
    scene.add(leaves);
    const rt=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),samples:r.capabilities.isWebGL2?4:0});
    r.setRenderTarget(rt);
    r.render(scene,cam);
    r.setRenderTarget(null);
    const post=new T.Scene();
    const mat=new T.ShaderMaterial({
      uniforms:{rgb:{value:rt.texture},dep:{value:rt.depthTexture},pixel:{value:new T.Vector2(1/w,1/h)}},
      vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        varying vec2 p;
        uniform sampler2D rgb,dep;
        uniform vec2 pixel;
        float depth(vec2 q){return texture2D(dep,q).x*239.;}
        void main(){
          float z=depth(p);
          float occ=0.;
          vec3 c=texture2D(rgb,p).rgb;
          vec3 glow=vec3(0.);
          float blur=pow(abs(2.*p.y-1.),4.)*5.;
          vec3 soft=c;
          vec2 dir=vec2(1.,0.);
          for(int i=0;i<24;i++){
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
            float k=(float(i)+.5)/24.;
            vec2 r=dir*pixel;
            float d=z-depth(p+r*(2.+k*k*28.));
            occ+=smoothstep(.045,.23,d)*(1.-smoothstep(.6,2.9,d));
            vec3 sampleColor=texture2D(rgb,p+r*(3.+k*22.)).rgb;
            glow+=max(sampleColor-vec3(.61),vec3(0.));
            soft+=texture2D(rgb,p+r*blur*sqrt(k)).rgb;
          }
          occ=clamp(occ/24.-.18,0.,.75);
          c=mix(c,soft/25.,smoothstep(0.,2.,blur));
          c*=1.-occ*vec3(.95,.86,.76);
          c+=glow/24.*.34;
          float l=dot(c,vec3(.24,.64,.12));
          c=mix(vec3(l),c,1.16);
          c=c*1.12-.052;
          c+=vec3(.03,.061,.10)*(1.-smoothstep(.09,.53,l));
          c=mix(c,vec3(.94,.83,.69),.22*smoothstep(.68,1.,p.y));
          c*=1.-.35*dot(p-.5,p-.5);
          gl_FragColor=vec4(c,1.);
        }`
    });
    post.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
    r.render(post,new T.OrthographicCamera(-1,1,1,-1,0,2));
    snapshot(canvases[1]);
    rt.dispose();
    const bar=document.createElement('div');
    bar.id='compare';
    bar.innerHTML='<button>Было</button><input aria-label="Граница сравнения" type="range" min="0" max="100" value="100"><button>Стало</button>';
    document.body.append(bar);
    const slider=bar.querySelector('input');
    function compare(n) {
      slider.value=n;
      canvases[1].style.clipPath='inset(0 '+(100-n)+'% 0 0)';
      bar.firstChild.classList.toggle('on',n===0);
      bar.lastChild.classList.toggle('on',n===100);
    }
    bar.firstChild.onclick=()=>compare(0);
    bar.lastChild.onclick=()=>compare(100);
    slider.oninput=()=>compare(+slider.value);
    compare(100);
  }
};
