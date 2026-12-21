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
        outgoingLight*=vec3(.963,.86,.90);
        outgoingLight+=lit*(tint*skyLine*(.057+.31*fres+.07*coatSky.x)+.54*flash);
        #include <output_fragment>`);
    };
    material.needsUpdate=true;
  }
  function foliage(T,S,scene,plantings){
    let seed=350;
    const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const group=new T.Group(), parts=[],canopies=[],wood=[];
    const spray=KubachiHighlands.spray(T);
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
    if(!plantings)scene.traverse(m=>{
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
      wood.push([x,y,z,x,y+h,z,b,t,c]);
    }
    function poplar(x,z,h,c){
      const y=ground(x,z),base=new T.Color(c);
      stem(x,y-.2,z,h*.87,.19,.044,0x654632);
      for(let i=0;i<8;i++){
        const a=i*2.4,k=i/8,r=(1-k*.64)*h*.107;
        const u=x+Math.cos(a)*r*.48,v=z+Math.sin(a)*r*.48,dy=h*(.38+k*.69);
        wood.push([x,y+dy-.24*h,z,u,y+dy,v,.065,.017,0x6e4938]);
        shrub(u,y+dy,v,r,h*.29,base.clone().multiplyScalar(.61+k*.8));
      }
    }
    function tree(x,z,h,c){
      const y=ground(x,z);
      stem(x,y-.24,z,h,.19,.065,0x79543e);
      const tone=new T.Color(c);
      for(let j=0;j<5;j++){
        const a=j*2.4;
        const radius=(j===4?.05:.2)*h;
        wood.push([x,y+h*.42,z,x+Math.sin(a)*radius,y+h,z+Math.cos(a)*radius,.108,.04,0x704732]);
        shrub(x+Math.sin(a)*radius,y+h*(j===4?1.28:.96+.13*rnd()),z+Math.cos(a)*radius,
          h*.32,h*.52,tone.clone().multiplyScalar(j===4?1.28:.8+rnd()*.25));
      }
      for(let j=0;j<5;j++){
        const a=j*1.26,xx=x+Math.sin(a)*.74,zz=z+Math.cos(a)*.74;
        shrub(xx,ground(xx,zz)+.17,zz,.47+rnd()*.4,.42,new T.Color(0x829848));
      }
    }
    const beds=plantings||KubachiHighlands;
    beds.grove.forEach(a=>tree(...a));
    for(const [x,z] of beds.pots){
      const y=ground(x,z);
      stem(x,y,z,.55,.3,.44,0xa54e32);stem(x,y+.49,z,.12,.49,.49,0xea9760);
      shrub(x,y+.8,z,.58,.59,new T.Color(0x6f9d52));
      for(let j=0;j<12;j++)parts.push([x+rnd()-.5,y+1+rnd()*.3,z+rnd()-.5,.11,new T.Color(j%2?0xe54144:0xffd284)]);
    }
    // Сады по сторонам главной улицы и за подпорными стенами.
    for(const a of beds.garden)tree(...a);
    for(const a of beds.poplars)poplar(...a);
    // A single batch of tapering branches, rather than a draw call per twig.
    const bark=[],shade=[],idx=[];
    for(const [x,y,z,u,v,w,b,t,c] of wood){
      const first=bark.length/3;
      for(let i=0;i<7;i++){
        const dx=Math.cos(i*6.2832/7),dz=Math.sin(i*6.2832/7),at=first+i*2,next=first+(i+1)%7*2;
        const tone=new T.Color(c).multiplyScalar(.86+rnd()*.23);
        bark.push(x+b*dx,y,z+b*dz,u+t*dx,v,w+t*dz);
        shade.push(tone.r,tone.g,tone.b,tone.r,tone.g,tone.b);
        idx.push(at,at+1,next,next,at+1,next+1);
      }
    }
    // Опавшие листья в порывах ветра. Начало и конец пути привязаны
    // к кроне и высоте земли. Вся анимация выполняется на видеокарте.
    const fallPos=[],fallUV=[],flight=[],fallTint=[];
    for(const {x,y,z} of canopies){
      if(rnd()>.38)continue;
      const h=y-ground(x,z);
      if(h<2||h>11)continue;
      const p=rnd(),r=.045+rnd()*.055,col=new T.Color(p>.52?0xffae36:0xe47226);
      for(const [a,b] of [[-1,0],[0,-.6],[1,0],[-1,0],[1,0],[0,.6]]){
        fallPos.push(x,y,z);fallUV.push(a*r,b*r);flight.push(p,h);
        fallTint.push(col.r,col.g,col.b);
      }
    }
    const fall=new T.BufferGeometry();
    for(const [k,m,v] of [['position',3,fallPos],['uv',2,fallUV],['color',3,fallTint],['flight',2,flight]])
      fall.setAttribute(k,new T.Float32BufferAttribute(v,m));
    const drift=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    drift.onBeforeCompile=sh=>{
      sh.uniforms.wind=S.liveWind;
      sh.vertexShader='uniform float wind;attribute vec2 flight;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float age=fract(flight.x+wind*(.105+.065*flight.x));
        float t=age*17.+flight.x*6.;
        vec2 corner=uv*smoothstep(0.,.1,age)*(1.-smoothstep(.85,1.,age));
        transformed+=vec3(.56*sin(t)+age*1.9,-age*flight.y,.7*cos(.6*t));
        transformed+=vec3(corner.x*cos(t),corner.y+.42*corner.x*sin(2.*t),corner.x*sin(t));
      `);
    };
    group.add(new T.Mesh(fall,drift));
    const trunk=new T.BufferGeometry();
    trunk.setAttribute('position',new T.Float32BufferAttribute(bark,3));
    trunk.setAttribute('color',new T.Float32BufferAttribute(shade,3));
    trunk.setIndex(idx);trunk.computeVertexNormals();
    const branches=new T.Mesh(trunk,new T.MeshLambertMaterial({vertexColors:true}));
    branches.castShadow=branches.receiveShadow=true;group.add(branches);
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
    const focus=clusters[0]||[trees[0].x,0,trees[0].z];
    const cx=Math.floor(focus[0]/35)*35+17.5,cz=Math.floor(focus[2]/35)*35+17.5;
    tile.userData.center=[cx,cz];
    const bounds=new T.Box3();
    for(const [x,y,z] of clusters)bounds.expandByPoint(o.position.set(x,y,z));
    for(const t of trees)bounds.expandByPoint(o.position.set(t.x,t.y,t.z));
    tile.userData.bounds=bounds.expandByScalar(4).getBoundingSphere(new T.Sphere());
    if(!trees.length)continue;
    // Объёмная крона из пучков мелких листьев. Один общий меш на все деревья.
    const verts=[],tints=[],normals=[],uv=[],ids=[];
    for(const {x,y,z,radius:r,height:h,base} of trees){
      const n=Math.min(86,Math.max(17,Math.ceil(21*r*h)));
      for(let k=0;k<n;k++){
        const a=2.4*k,up=rnd()*1.9-.96,reach=Math.sqrt(1-up*up)*(.84+rnd()*.34);
        const nx=reach*Math.cos(a),nz=reach*Math.sin(a);
        const bx=x+r*nx,by=y+h*(.57*up+.055),bz=z+r*nz;
        const hue=base.clone().lerp(new T.Color(0xffcd57),rnd()*.32).multiplyScalar(1.24+.43*up);
        const spin=a+rnd()*3.14,dx=Math.cos(spin),dz=Math.sin(spin);
        const size=Math.min(.64,.28+rnd()*.22+.09*r),start=verts.length/3;
        const tilt=rnd()*1.54-.77;
        for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          verts.push(bx+size*(dx*u-dz*v*tilt),by+v*size,bz+size*(dz*u+dx*v*tilt));
          normals.push(nx*.83,.86+.62*up,nz*.83);
          const t=1+v*.155;tints.push(t*hue.r,t*hue.g,t*hue.b);
          uv.push(.5+u*.5,.5+v*.5);
        }
        ids.push(start,start+2,start+1,start,start+3,start+2);
      }
    }
    const canopy=new T.BufferGeometry();
    for(const [k,a] of [['position',verts],['normal',normals],['color',tints]])canopy.setAttribute(k,new T.Float32BufferAttribute(a,3));
    canopy.setAttribute('uv',new T.Float32BufferAttribute(uv,2));canopy.setIndex(ids);canopy.normalizeNormals();
    const tips=new T.Mesh(canopy,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:spray,alphaTest:.37}));
    tips.material.onBeforeCompile=sh=>{
      sh.uniforms.breeze=S.liveWind;
      sh.vertexShader='uniform float breeze;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.x+=.052*uv.y*sin(1.69*breeze+.77*position.x+.51*position.z+.9*position.y);
      `);
      sh.fragmentShader=sh.fragmentShader.replace('#include <output_fragment>',
        'outgoingLight=max(outgoingLight,diffuseColor.rgb*.57);\n#include <output_fragment>');
    };
    tips.name='village:leaves';tips.receiveShadow=true;tile.add(tips);
    }
    // Лёгкие пучки травы и россыпи щебня вдоль фактической кромки, без коллизий.
    const road=S.region.root.getObjectByName('roads')?.geometry.attributes;
    if(road?.aVerge){
      const points=[], colors=[], rock=[];
      const groundLeaf=(x,y,z,a,s)=>{
        const u=Math.cos(a)*s,v=Math.sin(a)*s;
        points.push(x-u,y,z-v,x+v*.63,y+.015,z-u*.63,x+u,y,z+v);
        const k=.6+.4*rnd();
        colors.push(k,.51*k,.12,k,.64*k,.13,k,.33*k,.08);
      };
      for(let i=0;i<road.position.count;i++){
        if(road.aVerge.getX(i)<.99 || rnd()<.24)continue;
        const x=road.position.getX(i), z=road.position.getZ(i);
        const side=road.aVerge.getY(i);
        if(Math.abs(side)<1.4 || (Math.abs(x)<23 && z>-12 && z<9))continue;
        for(let j=0;j<16;j++){
          const u=x+(rnd()-.5)*1.1,v=z+(rnd()-.5)*1.1;
          const y=ground(u,v);
          if(Math.abs(y-road.position.getY(i))>.39) continue;
          if(j%3===0) {
            if(rnd()<.45)rock.push([u,y+.042,v,.038+rnd()*.071]);
            else groundLeaf(u,y+.057,v,rnd()*6,.062+rnd()*.089);
            continue;
          }
          const a=rnd()*Math.PI*2, b=.018+rnd()*.036, dx=b*Math.cos(a),dz=b*Math.sin(a), h=.07+rnd()*.17;
          points.push(u-dx,y-.024,v-dz,u+dx,y-.024,v+dz,u+dz*1.9,y+h,v-dx*1.9);
          colors.push(.35,.36,.14,.4,.42,.16,.64+rnd()*.19,.64+rnd()*.14,.29);
        }
      }
      // Пятна полыни, сухая трава и опад на открытых обочинах.
      for(const [x,z,rx,rz] of [[74,-6.4,6.2,1.88],[82,-17.92,3,1.36],[55,-4.7,5,1.38],
        [44,-12.9,3,1.2],[-30,-8.4,2.5,1.45],[-6,-37.9,5,1.22],[101,6.4,3,1.7]]){
        for(let i=0;i<125;i++){
          const u=x+rx*(2*rnd()-1),v=z+rz*(2*rnd()-1),y=ground(u,v);
          if(i%6===1)rock.push([u,y+.029,v,.12+rnd()*.22]);
          if(i%3===1)groundLeaf(u,y+.047,v,6*rnd(),.04+rnd()*.084);
          const tone=.62+.52*rnd(),height=.12+.29*rnd();
          for(let j=0;j<12;j++){
            const a=j*2.4,dx=Math.sin(a),dz=Math.cos(a),r=rnd()*.24,h=height*(.6+.55*rnd());
            const px=u+r*dx,pz=v+r*dz;
            points.push(px-.02*dz,y-.03,pz+.02*dx,px+.02*dz,y-.03,pz-.02*dx,px+.42*h*dx,y+h,pz+.42*h*dz);
            colors.push(.24,.22,.088,.42,.315,.148,.93*tone,.78*tone,.36*tone);
          }
        }
      }
      const grass=new T.BufferGeometry();
      grass.setAttribute('position',new T.Float32BufferAttribute(points,3));
      grass.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const blades=new T.Mesh(grass,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x191506}));
      grass.computeVertexNormals();blades.receiveShadow=true;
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
    let overhead=false, active=null, decoration, lights, yaw=0, wasDrive=false, height=19;
    try { overhead=localStorage.getItem(pref)==='iso'; } catch {}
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
              vec3 surface=mix(sampledDiffuseColor.rgb,vec3(relief),.14*stone);
              surface*=mix(vec3(1.),vec3(1.07,.958,.84)*(.89+.15*smoothstep(.46,.9,relief)),stone);
              diffuseColor.rgb*=surface*(1.+.115*variation*stone);
              diffuseColor.a*=sampledDiffuseColor.a;`)
              .replace('#include <normal_fragment_maps>',`
                #include <normal_fragment_maps>
                vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
                vec3 a=cross(sy,normal),b=cross(normal,sx);
                float det=dot(sx,a);
                vec3 slope=(a*dFdx(relief)+b*dFdy(relief))*sign(det);
                float amount=(.023*stone+.005*float(layer==5.))*(1.-smoothstep(10.,46.,length(vViewPosition)));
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
            if(vMeadow.x>40. && outgoingLight.g>outgoingLight.b*1.42 && outgoingLight.g>outgoingLight.r*.95){
              float g=smoothstep(.94,1.1,outgoingLight.g/max(.01,outgoingLight.r));
              float tone=.90+.077*sin(vMeadow.x*.83)*cos(vMeadow.y*1.3)+.04*sin(dot(vMeadow,vec2(.66,-.35)));
              vec3 meadow=mix(vec3(.48,.51,.265),vec3(.69,.585,.29),.47+.36*sin(.34*vMeadow.x+sin(.7*vMeadow.y)))*tone;
              meadow*=.30+.81*smoothstep(.08,.63,outgoingLight.g);
              outgoingLight=mix(outgoingLight,meadow,.89*g*smoothstep(40.,62.,vMeadow.x));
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
        shadowResolution(sh);
        Object.assign(sh.camera,{left:-31,right:31,top:31,bottom:-31});
        sh.camera.updateProjectionMatrix();sh.bias=-.00028;sh.normalBias=.05;sh.radius=2;
      }
      S.liveWind=weather.clock;
      if(r.shadowMap.enabled)decoration=foliage(T,S,scene);
      if(h.root)patchSurfaces(h.root);
      if(decoration)patchSurfaces(decoration);
    }
    function detach(){
      active=null;lights=null;
      if(!decoration)return;
      scene.remove(decoration);
      decoration.getObjectByName('village:leaves')?.material.map.dispose();
      decoration.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();if(m.isInstancedMesh)m.dispose();}});
      decoration=null;
    }
    
    const enabled=r.capabilities.isWebGL2&&r.shadowMap.enabled;
    let detailed=true,ultra=false;
    try{
      const preset=localStorage.getItem('kubachi.detail');
      detailed=preset!=='balanced';ultra=preset==='ultra'&&enabled;
    }catch{}
    const syncGlass=()=>document.documentElement.classList.toggle('simple-glass',!enabled||!detailed);
    syncGlass();
    function shadowResolution(sh){
      const width=Math.min(r.capabilities.maxTextureSize,ultra?3072:detailed?2048:1536);
      if(sh.mapSize.x===width)return;
      sh.map?.dispose();sh.map=null;sh.mapSize.set(width,width);sh.needsUpdate=true;
    }
    function setDetail(on){
      detailed=!!on;ultra=on==='ultra'&&enabled;
      syncGlass();
      if(r.shadowMap.enabled&&lights?.sun)shadowResolution(lights.sun.shadow);
      try{localStorage.setItem('kubachi.detail',ultra?'ultra':detailed?'high':'balanced');}catch{}
    }
    function cycleDetail(){
      setDetail(ultra?false:detailed?(enabled?'ultra':false):true);
    }
    const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,enabled?T.FloatType:T.UnsignedIntType),samples:0});
    const screen=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const size=new T.Vector2(),sunBase=new T.Color(),skyBase=new T.Color(),earthBase=new T.Color();
    const gold=new T.Color(1,.81,.61),blue=new T.Color(.64,.79,1),earth=new T.Color(.625,.508,.455);
    const budget=KubachiHighlands.budget();
    const frustum=new T.Frustum(),vp=new T.Matrix4();
    // Includes the largest extension, well, smoke and grazing area.
    const farmBounds=new T.Box3(new T.Vector3(88.4,-1,-8),new T.Vector3(107.5,13,8.6));
    let shadowFrame=0,lastCam;
    const post=new T.Scene();
    const mat=new T.ShaderMaterial({
      uniforms:{weather:{value:weather.value},rgb:{value:rt.texture},dep:{value:rt.depthTexture},pixel:{value:new T.Vector2()}, clip:{value:new T.Vector3()},day:{value:1}},
      vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        varying vec2 p;
        uniform sampler2D rgb;
        uniform highp sampler2D dep;
        uniform vec2 pixel;
        uniform float day;uniform vec3 weather;
        uniform vec3 clip; float depth(vec2 q){float d=texture2D(dep,q).x;return clip.z>0.?d*(clip.y-clip.x):clip.x*clip.y/(clip.y-d*(clip.y-clip.x));}
        void main(){
          float z=depth(p);
          vec3 c=texture2D(rgb,p).rgb;
          vec3 glow=vec3(0.);
          // Resolve the edge and halo together. Depth is only used for haze.
          vec3 avg=vec3(0.);
          float span=0.;
          vec2 dir=vec2(1.,0.);
          for(int i=0;i<4;i++){
            dir=vec2(-dir.y,dir.x);
            vec2 r=dir*pixel;
            vec3 nb=texture2D(rgb,p+r).rgb;
            avg+=nb;
            span=max(span,abs(dot(c-nb,vec3(.27,.62,.11))));
            glow+=max(texture2D(rgb,p+r*6.5).rgb-.66,vec3(0.));
          }
          c=mix(c,avg*.25,.47*smoothstep(.09,.32,span)-.15*(1.-smoothstep(.04,.11,span)));
          c+=glow*.048;
          // Воздушная перспектива сохраняет рельеф гор и отделяет силуэт от фона.
          float distanceFog=max(0.,z-mix(13.,37.,clip.z));
          float haze=(1.-exp(-distanceFog*.008))*.74*day;
          if(z<clip.y*.999){
            c=mix(c,vec3(.612,.705,.8),haze);
            vec3 valley=mix(vec3(.37,.32,.467),vec3(.35,.555,.714),day);
            c=mix(c,valley,.58*smoothstep(106.,360.,distanceFog));
          }
          float veil=max(weather.y,.58*weather.x);
          float through=1.-exp(-max(0.,distanceFog+5.)*.033);
          vec3 cloudy=vec3(.69,.754,.812)*(.69+.31*day);
          c=mix(c,c*vec3(.77,.85,.94),weather.x);
          c=mix(c,cloudy,veil*through*.62);
          vec3 peach=mix(vec3(1.,.625,.38),vec3(.50,.39,.61),smoothstep(.57,1.,p.y));
          c=mix(c,peach,weather.z*through*.245);
          float l=dot(c,vec3(.25,.64,.11));
          c=mix(vec3(l),c,1.09);
          c+=day*(vec3(.037,.017,-.013)*smoothstep(.43,.87,l)+vec3(-.014,.008,.032)*(1.-smoothstep(.11,.52,l)));
          c=(c-.43)*1.045+.43;
          c+=vec3(.056,.067,.093)*(1.-smoothstep(.04,.45,l));
          c=mix(c,vec3(.99,.86,.72),.062*smoothstep(.61,1.,p.y)*day);
          c*=1.-.23*dot(p-.5,p-.5);
          gl_FragColor=vec4(c,1.);
        }`
    });
    post.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));

    function draw(cam,world){
      const playing=!S.cover&&!S.journal;
      budget.sample(playing);
      cam.updateMatrixWorld();
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      const plot=S.farm?.root;
      const wasVisible=plot?.visible;
      if(wasVisible&&!S.farm.room)plot.visible=frustum.intersectsBox(farmBounds);
      if(decoration)for(const child of decoration.children){
        const center=child.userData.center;
        if(!center)continue;
        const d=Math.hypot(center[0]-cam.position.x,center[1]-cam.position.z);
        child.visible=d<(ultra?136:detailed?100:74) && (!child.userData.bounds || frustum.intersectsSphere(child.userData.bounds));
        if(child.children[1])child.children[1].visible=d<(ultra?98:detailed?73:49);
      }
      if(cam===iso){
        focus.value.set(S.px,S.py+.85,S.pz,1).applyMatrix4(cam.matrixWorldInverse);
        focus.value.w=S.mode==='drive'?3.3:S.roofs?.active?1.25:2.25;
      }else focus.value.w=0;
      const sun=world?.sun||lights?.sun,hemi=world?.hemi||lights?.hemi;
      const si=sun?.intensity, hi=hemi?.intensity;
      if (sun&&hemi){
        const a=(world ? .21 : .88)*(1-Math.min(1,S.night||0));
        sunBase.copy(sun.color);skyBase.copy(hemi.color);earthBase.copy(hemi.groundColor);
        sun.color.lerp(gold,a);sun.intensity+=(.91-si)*a;
        hemi.color.lerp(blue,a);hemi.groundColor.lerp(earth,a);hemi.intensity+=(.57-hi)*a;
      }
      weather.apply(sun,hemi);
      if(enabled){
        r.getDrawingBufferSize(size);
        mat.uniforms.day.value=1-Math.min(1,S.night||0);
        // Высокая детализация не понижает масштаб при повороте камеры.
        const pixels=size.x*size.y;
        const qualityScale=ultra?1.7:1.18,limit=ultra?6200000:3840000;
        const k=detailed?Math.min(Math.max(1,qualityScale/r.getPixelRatio()),Math.sqrt(limit/pixels),
          r.capabilities.maxTextureSize/Math.max(size.x,size.y)):
          budget.scale*Math.min(1,Math.sqrt(1160000/pixels));
        const w=Math.round(size.x*k), h=Math.round(size.y*k);
        rt.setSize(w,h);
        mat.uniforms.pixel.value.set(1/w,1/h);
        mat.uniforms.clip.value.set(cam.near,cam.far,cam.isOrthographicCamera?1:0);
        r.setRenderTarget(rt);
      }
      const shadows=r.shadowMap,auto=shadows.autoUpdate;
      // Reuse the last light-space matrix and depth texture between refreshes.
      if(auto && !ultra && cam===lastCam && playing && !S.busy && S.mode!=='drive' && ++shadowFrame%(detailed?2:3)!==0)
        shadows.autoUpdate=false;
      r.render(world?.scene||scene,cam);
      shadows.autoUpdate=auto;lastCam=cam;
      if(plot)plot.visible=wasVisible;
      weather.reset();
      if (sun&&hemi){
        sun.color.copy(sunBase);hemi.color.copy(skyBase);hemi.groundColor.copy(earthBase);
        sun.intensity=si;hemi.intensity=hi;
      }
      if(enabled){
        r.setRenderTarget(null);
        r.render(post,screen);
      }
    }
    return {weather,attach,detach,follow,draw,setDetail,cycleDetail,get preset(){return ultra?'Ультра':detailed?'Высокая':'Баланс';},stats:()=>[rt.width/Math.max(1,size.x),rt.width,rt.height],get detailed(){return detailed;},get active(){return active;}};
  }
  return {gravel,verge,create,lacquer,foliage};
})();
