// Живой вид села. Система координат и физика остаются у движка.
window.KubachiView = (() => {
  function random(seed) {
    return () => ((seed = (seed*1664525 + 1013904223) >>> 0) / 4294967296);
  }
  // Бесшовная щебёнка. Цвет и плотность камня меняются независимо от колеи.
  const maps=new WeakMap();
  function gravel(K) {
    if(maps.has(K))return maps.get(K);
    const n=512, [cv,c]=K.cnv(n,n), rng=random(176);
    const grid=Array.from({length:1024},()=>rng()-.5);
    const pix=c.createImageData(n,n);
    const noise=(x,y,l)=>{
      const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
      const at=(a,b)=>grid[(a%l)+32*(b%l)];
      return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
    };
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const p=(j*n+i)*4;
      const value=158+12*noise(i/64,j/64,8)+19*noise(i/16,j/16,32)+(rng()+rng()-1)*25;
      pix.data.set([value+5,value,value-9,255],p);
    }
    c.putImageData(pix,0,0);
    for(let i=0;i<8600;i++){
      const x=rng()*n,y=rng()*n;
      const radius=.45+Math.pow(rng(),4)*4.3, l=119+Math.floor(rng()*89);
      const shape=Array.from({length:6},(_,k)=>{
        const a=(k+rng()*.55)*Math.PI/3, d=radius*(.67+rng()*.42);
        return [Math.sin(a)*d,Math.cos(a)*d*.78];
      });
      for(const dx of [0,x<6?n:x>n-6?-n:null])for(const dy of [0,y<6?n:y>n-6?-n:null]){
        if(dx===null||dy===null)continue;
        c.fillStyle='rgba(61,48,33,.36)';c.beginPath();
        for(const [u,v] of shape)c.lineTo(x+u+dx+.5,y+v+dy+.85);
        c.fill();
        c.fillStyle='rgb('+[l+4,l,l-7]+')';c.beginPath();
        for(const [u,v] of shape)c.lineTo(x+u+dx,y+v+dy);
        c.fill();
      }
    }
    const tex=K.tex(cv,{repeat:true,aniso:4});
    maps.set(K,tex);
    return tex;
  }
  const weatherState={value:null};
  function verge(mat) {
    mat.transparent=true;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uWeather=weatherState;
      shader.vertexShader='attribute vec4 aVerge; varying vec4 vEdge; varying vec2 vRoad;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvEdge=aVerge; vRoad=position.xz;');
      shader.fragmentShader=`
        uniform vec3 uWeather; varying vec4 vEdge; varying vec2 vRoad;
        float grit(vec2 p){
          vec3 t=fract(p.xyx*.1031);
          t+=dot(t,t.yzx+33.33);
          return fract((t.x+t.y)*t.z);
        }
        float earth(vec2 p){
          vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
          return mix(mix(grit(i),grit(i+vec2(1,0)),f.x),mix(grit(i+vec2(0,1)),grit(i+1.),f.x),f.y);
        }
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float broad=earth(vRoad*1.5),sand=earth(vRoad*9.),fine=earth(vRoad*43.);
        float shoulder=vEdge.x;
        float loose=earth(vRoad*.62);
        float track=abs(abs(vEdge.y+.23*(loose-.5)+.08*(broad-.5))-.84);
        float wheel=(1.-smoothstep(.065,.34,track))*(.55+.45*loose);
        float feather=shoulder+(.46*broad+.33*sand+.21*fine-.5)*.69+.14*(loose-.5);
        float endFade=smoothstep(.10,.91,vEdge.w+(broad-.5)*.20+(sand-.5)*.10);
        float dust=smoothstep(.14,.65,feather);
        float soil=clamp(vEdge.z+.34*(loose-.5)+.55*dust+.2*wheel,0.,1.);
        vec3 clay=vec3(.644,.543,.423)*(.82+.15*broad+.095*sand+.09*fine);
        vec3 gravel=diffuseColor.rgb*(.84+.17*earth(vRoad*.34)+.065*fine);
        diffuseColor.rgb=mix(gravel,clay,soil*.85)*(1.-.13*wheel);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.415,.22)*(.78+.36*sand),smoothstep(.48,.92,feather)*.62);
        float water=smoothstep(.62,.76,loose+.14*wheel+.08*sand)*uWeather.x;
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.35*uWeather.x),vec3(.33,.43,.52),water*.82);
        diffuseColor.a*=(1.-endFade)*(1.-smoothstep(.32,.94,feather))*(1.-smoothstep(.86,1.,shoulder));
        if(diffuseColor.a<.012) discard;
      `);
    };
    mat.customProgramCacheKey=()=> 'kubachi-verge-v2';
  }

  // Небо и дальний хребет в лаке. Направление отражения зависит от камеры и наклона панели.
  function lacquer(material){
    if(!material||!(material.isMeshToonMaterial||material.isMeshStandardMaterial))return;
    const old=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-kubachi-coat';
    material.onBeforeCompile=function(shader,renderer){
      old.call(this,shader,renderer);
      shader.uniforms.coatSky=weatherState;
      shader.fragmentShader='uniform vec3 coatSky;\n'+shader.fragmentShader.replace('#include <output_fragment>',`
        vec3 eyeRay=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
        float mountain=.16+.083*sin(8.*reflected.x+reflected.z)+.055*cos(16.*reflected.z+5.*reflected.x);
        float skyLine=smoothstep(mountain-.032,mountain+.057,reflected.y);
        float fres=pow(1.-clamp(dot(normal,eyeRay),0.,1.),3.);
        vec3 tint=mix(vec3(.67,.83,1.),vec3(1.,.62,.34),coatSky.z);
        float flash=pow(max(0.,dot(reflected,normalize(vec3(-.45,.47,.68)))),74.);
        float lit=clamp(.15+length(outgoingLight)*1.72,.19,1.);
        outgoingLight+=lit*(tint*skyLine*(.057+.31*fres+.07*coatSky.x)+.54*flash);
        #include <output_fragment>`);
    };
    material.needsUpdate=true;
  }
  function foliage(T,S,scene){
    let seed=350;
    const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const group=new T.Group(), parts=[],canopies=[];
    function shrub(x,y,z,radius,height,base){
      if(height>.8)canopies.push({x,y,z,radius,height,base});
      for(let i=0;i<15;i++){
        const angle=rnd()*Math.PI*2, k=Math.sqrt(rnd()), u=rnd()*.55+.45;
        const s=radius*(.11+.235*rnd());
        const level=Math.sqrt(1-k*k)*(u+.2)-.45;
        const color=base.clone().multiplyScalar((.88+level*.42)*(.77+rnd()*.4));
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
        if(Math.hypot(v.x+6,v.z+10)>110)continue;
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
      group.add(mesh);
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
    [[-29.4,-7.1,3.8,0xe59c34],[2.4,-34.4,4.4,0xf6ad39],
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
    // Отсекаем дальние кварталы целиком, включая проход отрисовки теней.
    const cells=new Map(),cell=(x,z)=>{
      const key=Math.floor(x/35)+','+Math.floor(z/35);
      if(!cells.has(key))cells.set(key,{clusters:[],trees:[]});
      return cells.get(key);
    };
    for(const p of parts)cell(p[0],p[2]).clusters.push(p);
    for(const tree of canopies)cell(tree.x,tree.z).trees.push(tree);
    const o=new T.Object3D();
    for(const {clusters,trees} of cells.values()){
    const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),clusters.length);
    clusters.forEach(([x,y,z,s,c],i)=>{
      o.position.set(x,y,z);o.scale.set(s,s*.9,s);o.rotation.set(rnd(),rnd(),rnd());o.updateMatrix();
      leaves.setMatrixAt(i,o.matrix);leaves.setColorAt(i,c);
    });
    leaves.castShadow=leaves.receiveShadow=true;
    const tile=new T.Group();tile.add(leaves);group.add(tile);
    const focus=clusters[0];
    tile.userData.center=[focus[0],focus[2]];
    if(!trees.length)continue;
    // Объёмная крона из пучков мелких листьев. Один общий меш на все деревья.
    const verts=[],tints=[],normals=[],ids=[];
    for(const {x,y,z,radius:r,height:h,base} of trees){
      const n=Math.min(124,Math.ceil(40*r*h));
      for(let k=0;k<n;k++){
        const a=2.4*k,up=rnd()*1.9-.96,reach=Math.sqrt(1-up*up)*(.84+rnd()*.34);
        const nx=reach*Math.cos(a),nz=reach*Math.sin(a);
        const bx=x+r*nx,by=y+h*(.57*up+.055),bz=z+r*nz;
        const hue=base.clone().lerp(new T.Color(0xffdc82),rnd()*.27).multiplyScalar(.96+.33*up);
        for(let f=0;f<4;f++){
          const spin=a+f*1.57,dx=Math.cos(spin),dz=Math.sin(spin),size=(.10+.13*rnd())*Math.min(1,r+.3);
          const px=bx+dx*.09,pz=bz+dz*.09,py=by+.11*(rnd()-.5),start=verts.length/3;
          const fall=(rnd()-.56)*size;
          for(const [u,v] of [[0,0],[.48,-.37],[1,0],[.48,.37]]){
            verts.push(px+size*(dx*u-dz*v),py+fall*u+.04*(v!==0),pz+size*(dz*u+dx*v));
            normals.push(nx*.64,.83+.23*up,nz*.64);
            const t=.77+u*.38;tints.push(t*hue.r,t*hue.g,t*hue.b);
          }
          ids.push(start,start+2,start+1,start,start+3,start+2);
        }
      }
    }
    const canopy=new T.BufferGeometry();
    for(const [k,a] of [['position',verts],['normal',normals],['color',tints]])canopy.setAttribute(k,new T.Float32BufferAttribute(a,3));
    canopy.setIndex(ids);canopy.normalizeNormals();
    const tips=new T.Mesh(canopy,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    tips.name='village:leaves';tips.receiveShadow=true;tile.add(tips);
    }
    // Лёгкие пучки травы и россыпи щебня вдоль фактической кромки, без коллизий.
    const road=S.region.root.getObjectByName('roads')?.geometry.attributes;
    if(road?.aVerge){
      const points=[], colors=[], rock=[];
      for(let i=0;i<road.position.count;i++){
        if(road.aVerge.getX(i)<.99 || rnd()<.24)continue;
        const x=road.position.getX(i), z=road.position.getZ(i);
        const side=road.aVerge.getY(i);
        if(Math.abs(side)<1.4 || (Math.abs(x)<23 && z>-12 && z<9))continue;
        for(let j=0;j<16;j++){
          const u=x+(rnd()-.5)*1.1,v=z+(rnd()-.5)*1.1;
          const y=ground(u,v);
          if(Math.abs(y-road.position.getY(i))>.39) continue;
          if(j%3===0) {rock.push([u,y+.052,v,.035+rnd()*.066]);continue;}
          const a=rnd()*Math.PI*2, b=.018+rnd()*.036, dx=b*Math.cos(a),dz=b*Math.sin(a), h=.07+rnd()*.17;
          points.push(u-dx,y-.024,v-dz,u+dx,y-.024,v+dz,u+dz*1.9,y+h,v-dx*1.9);
          colors.push(.35,.36,.14,.4,.42,.16,.64+rnd()*.19,.64+rnd()*.14,.29);
        }
      }
      const grass=new T.BufferGeometry();
      grass.setAttribute('position',new T.Float32BufferAttribute(points,3));
      grass.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const blades=new T.Mesh(grass,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      const rubble=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xaea18e}),rock.length);
      rock.forEach(([x,y,z,s],i)=>{
        o.position.set(x,y,z);o.scale.set(s,s*.6,s*.8);o.rotation.set(0,rnd()*6,0);
        o.updateMatrix();rubble.setMatrixAt(i,o.matrix);
      });
      rubble.receiveShadow=true;
      group.add(blades,rubble);
    }
    scene.add(group); return group;
  }
  function create({T,S,scene,renderer:r,camera,keys,driver}) {
    const weather=KubachiAtmosphere(T,scene,S);weatherState.value=weather.value;
    const iso=new T.OrthographicCamera(-10,10,10,-10,.1,380);
    const button=document.createElement('button');
    button.id='liveCamera';button.hidden=true;
    button.title='Сменить камеру (C)';
    document.getElementById('ui').append(button);
    const zoom=document.createElement('button');
    zoom.id='liveZoom';zoom.hidden=true;
    document.getElementById('ui').append(zoom);
    let wide=false;
    function setZoom(value){
      wide=value;
      KubachiShell.control(zoom,wide?'plus':'minus',wide?'Приблизить':'Отдалить');
    }
    setZoom(false);
    zoom.onclick=()=>{setZoom(!wide);zoom.blur();};
    r.domElement.addEventListener('wheel',e=>{
      if(!active||e.ctrlKey||!e.deltaY)return;
      e.preventDefault();setZoom(e.deltaY>0);
    },{passive:false});
    const pref='kubachi.camera.v1';
    let overhead=true, active=null, decoration, lights, yaw=0, wasDrive=false, height=19;
    try { overhead=localStorage.getItem(pref)!=='third'; } catch {}
    const allowed=()=>!S.farm?.custom&&!S.firstDayBlocked && !S.paused && !S.view && !S.inShop && !S.sitting &&
      !S.dance && !S.look && !S.golf && !S.climb && !S.zip && (S.mode==='walk'||S.mode==='drive');
    const label=()=>KubachiShell.control(button,overhead?'third':'layers',overhead?'Вид от третьего лица (C)':'Изометрия (C)');
    label();
    function toggle(){
      if(!allowed()||S.busy)return;
      overhead=!overhead;
      S.camInit=false;
      if(!overhead && S.mode==='walk') S.yaw=S.ang;
      try {localStorage.setItem(pref,overhead?'iso':'third');} catch {}
      label();button.blur();
    }
    button.onclick=toggle;
    window.addEventListener('keydown',e=>{if(e.code==='KeyC'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)toggle();});
    function follow(dt){
      button.hidden=!allowed();
      zoom.hidden=button.hidden||!overhead;
      if(!overhead || button.hidden){active=null;return null;}
      const driving=S.mode==='drive', car=driver()?.S;
      if(!active || driving!==wasDrive){
        yaw=driving&&car?car.ry-.55:S.yaw;
        if(!driving && !wasDrive && !S.manualT && !S.roofs?.active) yaw-=.55;
        S.yaw=yaw;
      }
      wasDrive=driving;
      const k=keys(),speed=driving&&car?Math.min(1,Math.abs(car.v)/14):0;
      if(driving&&car){
        const diff=car.ry-.55-yaw;
        yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-4*dt));
        S.yaw=yaw;
      } else {
        S.yaw+=((k.q?1:0)-(k.e?1:0))*dt*1.8;
        yaw=S.yaw;
      }
      const aspect=camera.aspect, target=(wide?43.5:(driving?25+speed*8:19))*Math.max(1,.72/aspect);
      height=active?height+(target-height)*(1-Math.exp(-5*dt)):target;
      iso.top=height/2;iso.bottom=-iso.top;iso.right=height*aspect/2;iso.left=-iso.right;
      iso.updateProjectionMatrix();
      const dx=Math.sin(yaw), dz=Math.cos(yaw), lead=driving?2.3+speed*2:1.25;
      const x=S.px+lead*dx, y=(S.followY??S.py)+.9, z=S.pz+lead*dz;
      const back=height*.61+11;
      iso.position.set(x-back*dx,y+back*.91,z-back*dz);iso.lookAt(x,y,z);iso.updateMatrixWorld();
      active=iso;
      return iso;
    }
    // Выемка в ближних стенах в координатах камеры. Тени и коллизии не меняются.
    const focus={value:new T.Vector4()};
    function patchSurfaces(root) {
      const seen=new Set();
      root.traverse(m=>{
        const material=m.material;
        if(!m.isMesh||!material||seen.has(material)||material.transparent||material.fog===false||
           !(material.isMeshToonMaterial||material.isMeshLambertMaterial||material.isMeshBasicMaterial))return;
        seen.add(material);
        const old=material.onBeforeCompile, key=material.customProgramCacheKey();
        material.customProgramCacheKey=()=>key+'-village-focus';
        material.onBeforeCompile=function(sh,r){
          old.call(this,sh,r);
          sh.uniforms.uFocus=focus;sh.uniforms.uClock=weather.clock;
          if(sh.fragmentShader.includes('varying float vStrip;') && r.capabilities.isWebGL2){
            // Разбиваем повтор плитки медленной сменой тона и неглубоким рельефом швов.
            sh.fragmentShader=sh.fragmentShader.replace('diffuseColor *= sampledDiffuseColor;',`
              float layer=floor(vStrip+.5);
              float stone=1.-step(3.,layer)+float(layer==6.);
              float variation=sin(.62*vMeadow.x+.86*vMeadow.y)*sin(.59*vMeadow.y-.39*vMeadow.x);
              float relief=dot(sampledDiffuseColor.rgb,vec3(.32,.55,.13));
              vec3 surface=mix(sampledDiffuseColor.rgb,vec3(relief),.16*stone);
              diffuseColor.rgb*=surface*(1.+.053*variation*stone);
              diffuseColor.a*=sampledDiffuseColor.a;`)
              .replace('#include <normal_fragment_maps>',`
                #include <normal_fragment_maps>
                vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
                vec3 a=cross(sy,normal),b=cross(normal,sx);
                float det=dot(sx,a);
                vec3 slope=(a*dFdx(relief)+b*dFdy(relief))*sign(det);
                float amount=(.009*stone+.002*float(layer==5.))*(1.-smoothstep(10.,46.,length(vViewPosition)));
                normal=normalize(max(abs(det),.0000001)*normal-amount*slope);`);
          }
          sh.vertexShader='varying vec3 vLocalView; varying vec2 vMeadow;\n'+sh.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\nvLocalView=mvPosition.xyz;vMeadow=(modelMatrix*vec4(transformed,1.)).xz;');
          sh.fragmentShader='uniform float uClock; uniform vec4 uFocus; varying vec3 vLocalView; varying vec2 vMeadow;\n'+sh.fragmentShader.replace('#include <output_fragment>',`
            if(uFocus.w>0. && vLocalView.z>uFocus.z+1.7){
              float d=length((vLocalView.xy-uFocus.xy)*vec2(1.,.9))/uFocus.w;
              if(d<1. && d<.8+.2*fract(dot(gl_FragCoord.xy,vec2(.367,.739))))discard;
            }
            // Мягкая тень облака перемещается в мировых координатах.
            vec2 cp=vMeadow*.086+vec2(uClock*.041,-uClock*.028);
            float shade=sin(cp.x+sin(cp.y*1.6))*.5+.5*sin(cp.y-.7*cos(cp.x*1.7));
            outgoingLight*=1.-.13*smoothstep(.1,.83,shade);
            // Текстура дальнего луга плавно переходит в ближнюю траву у въезда.
            if(vMeadow.x>55. && outgoingLight.g>outgoingLight.b*1.6 && outgoingLight.g>outgoingLight.r*.95){
              float g=smoothstep(.94,1.1,outgoingLight.g/max(.01,outgoingLight.r));
              float tone=.90+.077*sin(vMeadow.x*.83)*cos(vMeadow.y*1.3)+.04*sin(dot(vMeadow,vec2(.66,-.35)));
              vec3 meadow=vec3(.48,.57,.28)*tone*smoothstep(.08,.47,outgoingLight.g);
              outgoingLight=mix(outgoingLight,meadow,.82*g*smoothstep(55.,74.,vMeadow.x));
            }
            #include <output_fragment>`);
        };
      });
    }
    function attach(h,id){
      if(id!=='kubachi')return;
      lights=h.lights;
      if(lights?.sun && r.shadowMap.enabled){
        const sh=lights.sun.shadow;
        sh.mapSize.set(2048,2048);
        Object.assign(sh.camera,{left:-31,right:31,top:31,bottom:-31});
        sh.camera.updateProjectionMatrix();sh.bias=-.00028;sh.normalBias=.05;sh.radius=2;
      }
      if(r.shadowMap.enabled)decoration=foliage(T,S,scene);
      if(h.root)patchSurfaces(h.root);
      if(decoration)patchSurfaces(decoration);
    }
    function detach(){
      active=null;lights=null;
      if(!decoration)return;
      scene.remove(decoration);
      decoration.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();if(m.isInstancedMesh)m.dispose();}});
      decoration=null;
    }
    
    const enabled=r.capabilities.isWebGL2&&r.shadowMap.enabled;
    let detailed=true;
    try{detailed=localStorage.getItem('kubachi.detail')!=='balanced';}catch{}
    function setDetail(on){
      detailed=!!on;
      try{localStorage.setItem('kubachi.detail',on?'high':'balanced');}catch{}
    }
    const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:enabled?2:0});
    const screen=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const size=new T.Vector2(),sunBase=new T.Color(),skyBase=new T.Color(),earthBase=new T.Color();
    const gold=new T.Color(1,.879,.71),blue=new T.Color(.66,.80,1),earth=new T.Color(.58,.49,.46);
    const post=new T.Scene();
    const mat=new T.ShaderMaterial({
      uniforms:{weather:{value:weather.value},rgb:{value:rt.texture},dep:{value:rt.depthTexture},pixel:{value:new T.Vector2()}, clip:{value:new T.Vector3()},day:{value:1}},
      vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        varying vec2 p;
        uniform sampler2D rgb,dep;
        uniform vec2 pixel;
        uniform float day;uniform vec3 weather;
        uniform vec3 clip; float depth(vec2 q){float d=texture2D(dep,q).x;return clip.z>0.?d*(clip.y-clip.x):clip.x*clip.y/(clip.y-d*(clip.y-clip.x));}
        void main(){
          float z=depth(p);
          float occ=0.;
          vec3 c=texture2D(rgb,p).rgb;
          vec3 glow=vec3(0.);
          float blur=pow(abs(2.*p.y-1.),5.)*1.65*clip.z;
          vec3 soft=c;
          vec2 dir=vec2(1.,0.);
          for(int i=0;i<8;i++){
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
            float k=(float(i)+.5)/8.;
            vec2 r=dir*pixel;
            float d=z-depth(p+r*(1.5+k*k*16.));
            occ+=smoothstep(.045,.23,d)*(1.-smoothstep(.6,2.9,d));
            vec3 sampleColor=texture2D(rgb,p+r*(3.+k*22.)).rgb;
            glow+=max(sampleColor-vec3(.61),vec3(0.));
            soft+=texture2D(rgb,p+r*blur*sqrt(k)).rgb;
          }
          occ=clamp(occ/8.-.18,0.,.75);
          c=mix(c,soft/9.,smoothstep(0.,2.,blur));
          c*=1.-occ*vec3(.73,.68,.62);
          c+=glow/8.*.20;
          // Воздушная перспектива сохраняет рельеф гор и отделяет силуэт от фона.
          float distanceFog=max(0.,z-mix(13.,37.,clip.z));
          float haze=(1.-exp(-distanceFog*.0039))*.64*day;
          if(z<clip.y*.999)c=mix(c,vec3(.73,.805,.85),haze);
          float veil=max(weather.y,.58*weather.x);
          float through=1.-exp(-max(0.,distanceFog+5.)*.033);
          vec3 cloudy=vec3(.69,.754,.812)*(.69+.31*day);
          c=mix(c,c*vec3(.77,.85,.94),weather.x);
          c=mix(c,cloudy,veil*through*.62);
          vec3 peach=mix(vec3(1.,.625,.38),vec3(.50,.39,.61),smoothstep(.57,1.,p.y));
          c=mix(c,peach,weather.z*through*.41);
          float l=dot(c,vec3(.25,.64,.11));
          c=mix(vec3(l),c,1.035);
          c=(c-.43)*1.045+.43;
          c+=vec3(.047,.055,.081)*(1.-smoothstep(.04,.45,l));
          c=mix(c,vec3(.99,.86,.72),.062*smoothstep(.61,1.,p.y)*day);
          c*=1.-.23*dot(p-.5,p-.5);
          gl_FragColor=vec4(c,1.);
        }`
    });
    post.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));

    function draw(cam){
      if(decoration)for(const child of decoration.children){
        const center=child.userData.center;
        if(!center)continue;
        const d=Math.hypot(center[0]-cam.position.x,center[1]-cam.position.z);
        child.visible=d<(detailed?100:74);
        if(child.children[1])child.children[1].visible=d<(detailed?73:49);
      }
      if(cam===iso){
        focus.value.set(S.px,S.py+.85,S.pz,1).applyMatrix4(cam.matrixWorldInverse);
        focus.value.w=S.mode==='drive'?3.3:S.roofs?.active?1.25:2.25;
      }else focus.value.w=0;
      const sun=lights?.sun,hemi=lights?.hemi;
      const si=sun?.intensity, hi=hemi?.intensity;
      if (sun&&hemi){
        const a=.88*(1-Math.min(1,S.night||0));
        sunBase.copy(sun.color);skyBase.copy(hemi.color);earthBase.copy(hemi.groundColor);
        sun.color.lerp(gold,a);sun.intensity+=(.86-si)*a;
        hemi.color.lerp(blue,a);hemi.groundColor.lerp(earth,a);hemi.intensity+=(.57-hi)*a;
      }
      weather.apply(sun,hemi);
      if(enabled){
        r.getDrawingBufferSize(size);
        mat.uniforms.day.value=1-Math.min(1,S.night||0);
        const k=detailed?Math.min(Math.max(1,1.58/r.getPixelRatio()),Math.sqrt(3650000/(size.x*size.y))):
          Math.min(1,Math.sqrt(1450000/(size.x*size.y)));
        const w=Math.round(size.x*k), h=Math.round(size.y*k);
        rt.setSize(w,h);
        mat.uniforms.pixel.value.set(1/w,1/h);
        mat.uniforms.clip.value.set(cam.near,cam.far,cam.isOrthographicCamera?1:0);
        r.setRenderTarget(rt);
      }
      r.render(scene,cam);weather.reset();
      if (sun&&hemi){
        sun.color.copy(sunBase);hemi.color.copy(skyBase);hemi.groundColor.copy(earthBase);
        sun.intensity=si;hemi.intensity=hi;
      }
      if(enabled){
        r.setRenderTarget(null);
        r.render(post,screen);
      }
    }
    return {weather,attach,detach,follow,draw,setDetail,get detailed(){return detailed;},get active(){return active;}};
  }
  return {gravel,verge,create,lacquer};
})();
