// A hero is independent of the six classic looks and ordinary villagers.
// Network IDs and save IDs are stable, zero retains the original wardrobe.
window.KubachiHeroes=[
  null,
  {name:'Амина',title:'Молодая мастерица',look:0,profile:0,height:.987},
  {name:'Мурад',title:'Молодой наездник',look:2,profile:2,height:1.078},
  {name:'Бабушка Патимат',title:'Хранительница узоров',look:1,profile:5,height:.947},
  {name:'Дедушка Али',title:'Старый ювелир',look:4,profile:1,height:1.023},
  {name:'Пальтар',title:'Свадебный озорник',look:5,profile:0,height:1.046}
];
// Character workshop. Models face +X. Dimensions in metres from the pelvis.
window.KubachiPortraits=function(T,library,loader){
  const {cos,sin,sqrt,abs,PI}=Math,tau=PI*2;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const ease=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t)};
  const tex=['YoungFemale','YoungMale','MatureMale','MatureFemale'].map(key=>{
    const img=loader.load('highland/studio/Complexion'+key+'.webp?v=14');img.flipY=false;img.anisotropy=4;return img;
  });
  const colors=[0x155052,0x77293b,0xd1d4d0,0x363c66,0x475667,0xb6c7cd];
  const tone=[0xf5c7ac,0xe4ae91,0xe7af90,0xf3c8b1,0xd69c78,0xe9b694];
  const daylight={value:1},portraitLight={value:0};
  const colorTemp=[0xfffdf9,0xf8e7dc,0xf9f4f1,0xfff7f8,0xf2e8df,0xfff6ef];
  const soft=(color,specular=0x111013,shininess=17)=>new T.MeshPhongMaterial({color,side:T.DoubleSide,specular,shininess});
  const memo=new Map(),reuse=(id,fn)=>{if(!memo.has(id))memo.set(id,fn());return memo.get(id)};
  const color=c=>reuse('color'+c,()=>soft(c));
  const gold=soft(0xd5ad70,0xb1894c,48),steel=soft(0xabb6b7,0xb8b6b3,65),dark=soft(0x20222b);
  // Warm light scattered at the edges of the hair and brows.
  const haircut=(kind,i)=>reuse('haircut'+kind+'-'+i,()=>{
    const hair=soft(0xffffff,0x100e0c,17);hair.vertexColors=true;
    hair.customProgramCacheKey=()=>kind===5&&i===1?'silver-temples':'village-hair';
    hair.onBeforeCompile=s=>{
      s.uniforms.style={value:profiles[kind]};
      s.uniforms.cutStyle={value:[0,0,1,0,2,3][i]};
      s.vertexShader='varying vec3 hairP;uniform vec4 style;uniform float cutStyle;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        hairP=position;
        float brow=smoothstep(.057,.076,position.x)*(1.-smoothstep(.029,.041,position.y));
        float front=smoothstep(.024,.062,position.x);
        float top=smoothstep(.038,.087,position.y);
        float temple=smoothstep(.019,.062,abs(position.z));
        float side=sin(position.z*36.+style.y);
        transformed.y+=brow*(.0016*style.z+style.x*(abs(position.z)-.036)*.129);
        transformed.y+=brow*(position.y-.018)*(.26*style.y-.14*style.x);
        transformed.y+=brow*.0013*(1.-smoothstep(.015,.035,abs(position.z)));
        transformed.y+=top*(.0054*style.y*side-.0026*style.x);
        // Round off the gathering point where the original scalp ribbons meet.
        transformed.y-=.0112*smoothstep(.093,.119,position.y);
        transformed.z+=top*.0032*style.y*sin(position.x*23.);
        transformed.x+=top*front*(.007*style.z+.004*style.w*side);
        transformed.z+=top*(.007*style.w-.0019*temple*sign(position.z)*style.y);
        if(cutStyle<.5){
          // Tuck the outer ribbons inside the scarf. Leave the brow and
          // the hairline visible in front of its opening.
          float tucked=smoothstep(.045,.093,abs(position.z))*(1.-smoothstep(.022,.068,position.x));
          transformed.z*=1.-.137*tucked;
          transformed.x+=.013*tucked*smoothstep(.021,.087,-position.x);
          transformed.x*=1.-.058*top;
          transformed.y-=.004*top;
        }
        if(cutStyle>.5){
          float rear=1.-smoothstep(-.09,.027,position.x);
          float crown=smoothstep(.01,.099,position.y);
          float sidewall=smoothstep(.025,.079,abs(position.z));
          // Round the square occipital edge, keeping the brow anchors fixed.
          transformed.x+=rear*crown*(.005+.011*sidewall);
          float nape=smoothstep(.035,.105,-position.x);
          transformed.y-=.009*nape*smoothstep(-.028,.016,position.y);
          transformed.x+=.012*nape*(1.-smoothstep(.024,.076,position.y));
          transformed.y-=.005*crown*exp(-pow(abs(position.z)/.016,2.))*smoothstep(.084,.106,position.y);
          transformed.y-=crown*(.009*sidewall+.004*rear);
          float overEar=sidewall*(1.-smoothstep(.027,.065,position.x))*(1.-smoothstep(.011,.071,position.y));
          transformed.z*=1.-.143*overEar;
          transformed.y+=.008*overEar;
          float fore=smoothstep(.012,.067,position.x);
          float lift=sin(position.z*39.+.73);
          if(cutStyle<1.5){
            // Round the crown towards the temples, fading into the
            // cropped layer on the scalp above and behind each ear.
            float fadeSide=smoothstep(.036,.084,abs(position.z))*(1.-smoothstep(.031,.067,position.x));
            float upper=smoothstep(.021,.052,position.y);
            transformed.z*=1.-fadeSide*(.146*upper+.066*(1.-upper));
            transformed.y-=.018*fadeSide*smoothstep(.067,.117,position.y);
            transformed.x+=.014*rear*(1.-upper);
            transformed.y+=crown*fore*(.006+.008*lift);
            transformed.z+=.003*crown*fore;
            transformed.y-=.005*fore*smoothstep(.036,.071,position.y);
          }else if(cutStyle<2.5){
            transformed.y-=.008*crown;
            transformed.x-=.005*fore*crown;
          }else{
            transformed.y+=.007*crown*(1.-sidewall)*(.8-lift);
            transformed.z-=.009*crown;
          }
        }
      `);
      s.fragmentShader='varying vec3 hairP;uniform vec4 style;\n'+s.fragmentShader.replace('#include <output_fragment>',`
        float brow=smoothstep(.054,.076,hairP.x)*(1.-smoothstep(.03,.046,hairP.y));
        float curl=atan(hairP.x+.02,hairP.z)+.62*sin(hairP.y*16.+hairP.z*6.);
        float strand=323.*curl+sin(167.*curl)*2.;
        float wisps=.074*sin(strand)*(1.-smoothstep(.75,3.12,fwidth(strand)))+.046*sin(89.*curl);
        float ends=1.-smoothstep(.024,.053,abs(hairP.z));
        outgoingLight*=1.+wisps*(1.-brow);
        outgoingLight+=vec3(.048,.032,.021)*smoothstep(.044,.108,hairP.y)*(.55+wisps);
        float filament=4780.*(hairP.y-.082*abs(hairP.z))+.96*sin(314.*hairP.z);
        float comb=sin(filament)*(1.-smoothstep(.71,3.14,fwidth(filament)));
        float atten=.5+.5*sin(147.*hairP.y+321.*abs(hairP.z));
        outgoingLight=mix(outgoingLight,vec3(.54,.354,.256),brow*(.21+ends*.28+wisps*.51+.053*comb+.063*atten));
        float silver=smoothstep(.42,.92,style.y)*(.39+.61*smoothstep(.027,.067,abs(hairP.z)));
        outgoingLight=mix(outgoingLight,vec3(.376,.351,.329)+wisps,silver*.73);
        ${kind===5&&i===1?`
          float gray=smoothstep(.027,.066,abs(hairP.z))*(.44+.25*cos(1240.*hairP.z-187.*hairP.y));
          outgoingLight=mix(outgoingLight,vec3(.522,.479,.44),gray*(1.-.47*brow));
        `:''}
        outgoingLight*=vec3(1.)+style.z*vec3(.34,.21,.143);
        #include <output_fragment>
      `);
    };
    return hair;
  });
  const cornea=i=>reuse('cornea'+i,()=>new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    uniforms:{daylight,glance:{value:new T.Vector2()},pigment:{value:new T.Color([0x6b3c24,0x563426,0x58311e,0x664426,0x423022,0x704326][i])}},
    vertexShader:`varying vec2 plane;varying vec3 D,N;
      void main(){plane=(color.xy-.5)*2.;vec4 w=modelMatrix*vec4(position,1.);
        N=normalize(mat3(modelMatrix)*normal);D=cameraPosition-w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`uniform vec3 pigment;uniform vec2 glance;uniform float daylight;
      varying vec2 plane;varying vec3 D,N;
      void main(){
        vec2 q=(plane-glance+vec2(.0,.027))*vec2(2.276,2.42);
        float r=length(q),a=atan(q.y,q.x),aa=min(.14,.5*fwidth(r)+.008);
        float radials=sin(53.*a+.46*sin(91.*a)+r*4.)*.057+sin(31.*a-r*3.)*.094;
        vec3 iris=pigment*(1.12+radials-.32*q.y);
        iris*=1.-.67*smoothstep(.75,1.,r);
        iris=mix(vec3(.066,.044,.039),iris,smoothstep(.411-aa,.426+aa,r));
        vec3 sclera=mix(vec3(.724,.688,.645),vec3(.623,.356,.294),smoothstep(.47,.94,abs(plane.x)));
        float damping=.945-.37*smoothstep(.0,.385,plane.y)-.23*smoothstep(.43,.93,abs(plane.x));
        vec3 result=mix(iris,sclera,smoothstep(.995-aa,1.01+aa,r))*damping;
        result+=.185*pow(max(0.,dot(normalize(N),normalize(normalize(D)+vec3(-.48,.82,-.28)))),29.);
        // Keep the catchlight readable as the iris narrows to a few pixels.
        float spark=1.-smoothstep(.098,.168+aa,length(q-vec2(-.31,.185)));
        result+=vec3(.818,.805,.794)*spark+.21*(1.-smoothstep(.034,.082+aa,length(q-vec2(.41,.259))));
        result*=mix(vec3(.525,.571,.674),vec3(1.),daylight);
        gl_FragColor=vec4(result,1.);
      }`
  }));
  function exposed(i,hand=false){
    return reuse('skinPart'+i+hand,()=>{
      const mat=soft(tone[i]);
      mat.vertexColors=hand;
      mat.customProgramCacheKey=()=>hand?'palm':'throat';
      mat.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 localPart;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPart=position;');
        s.fragmentShader='varying vec3 localPart;\n'+s.fragmentShader;
        s.fragmentShader=s.fragmentShader.replace('#include <output_fragment>',`
          vec3 wn=inverseTransformDirection(normal,viewMatrix);
          float wrap=dot(wn,normalize(vec3(-.49,.86,-.43)));
          float fill=max(0.,dot(wn,normalize(vec3(.46,.28,.82))));
          vec3 flesh=diffuseColor.rgb*(vec3(.77,.73,.71)+.221*wrap+.097*fill);
          outgoingLight=mix(flesh,outgoingLight,.235);
          ${hand?'':`
          float collar=smoothstep(.454,.511,localPart.y);
          float underJaw=smoothstep(.466,.571,localPart.y+.2*localPart.x);
          float tendon=cos(76.*localPart.z+8.*localPart.y);
          float shade=smoothstep(.496,.558,localPart.y+.56*localPart.x);
          float crease=localPart.y-.493-.16*abs(localPart.z)+.036*localPart.x;
          float pores=fract(sin(dot(floor(localPart*1076.),vec3(13.89,78.17,15.73)))*1724.58);
          float strand=dot(localPart.xz,vec2(1.,.54))+.42*localPart.y;
          outgoingLight*=.983+.036*pores+.021*sin(177.*strand)-.055*exp(-pow(abs(crease)/.0021,2.));
          outgoingLight*=1.-smoothstep(.467,.55,localPart.y)*vec3(.092,.136,.136);
          outgoingLight*=1.-.13*smoothstep(.504,.544,localPart.y);
          outgoingLight*=vec3(.775,.744,.718)+collar*.264-underJaw*vec3(.098,.117,.114)+tendon*.038-shade*.185;
          `}
          #include <output_fragment>`);
      };
      return mat;
    });
  }
  const hands=window.KubachiHands(T,library,exposed);
  // Six independent profiles per base. They are stable across visits. Only
  // soft-tissue areas move so the tear ducts and the cornea stay coincident.
  const profiles=[
    [0,0,0,0],[-.69,.81,-.48,.42],[.73,-.84,.32,-.58],
    [-.52,-.41,.97,-.76],[.95,.37,-.81,.82],[.21,.98,.71,-.12]
  ].map(a=>new T.Vector4(...a));
  // Smooth the decimated cheek and jaw once per shared mesh. Skip open edges
  // and UV splits, where an independent move would open a visible crack.
  function softenJaw(g){
    if(g.userData.softJaw||!g.index)return;
    const p=g.attributes.position.array,n=g.attributes.normal.array,idx=g.index.array;
    const total=p.length/3,degree=new Uint16Array(total),weight=new Float32Array(total);
    const ring=new Int32Array(total),sum=new Float32Array(total*6);
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k],b=idx[k+1],c=idx[k+2];
      degree[a]++;degree[b]++;degree[c]++;
      ring[a]+=b-c;ring[b]+=c-a;ring[c]+=a-b;
    }
    for(let i=0;i<total;i++){
      const j=i*3,y=p[j+1],z=abs(p[j+2]);
      if(degree[i]<4||ring[i]!==0)continue;
      weight[i]=ease(.005,.037,p[j])*ease(-.009,-.029,y)*Math.max(ease(.026,.051,z),ease(-.079,-.097,y));
    }
    for(let pass=0;pass<3;pass++){
      sum.fill(0);
      for(let k=0;k<idx.length;k++){
        const i=idx[k];
        if(!weight[i])continue;
        const next=idx[k%3===2?k-2:k+1]*3,b=i*6;
        for(let d=0;d<3;d++){
          sum[b+d]+=p[next+d];sum[b+d+3]+=n[next+d];
        }
      }
      for(let i=0;i<total;i++){
        if(!weight[i])continue;
        const factor=weight[i]*(pass===1?-.25:.59),b=i*6;
        for(let d=0;d<3;d++){
          const j=i*3+d;
          p[j]+=clamp(sum[b+d]/degree[i]-p[j],-.0035,.0035)*factor;
          if(pass!==1)n[j]=Math.round(n[j]+(sum[b+3+d]/degree[i]-n[j])*.37*weight[i]);
        }
      }
    }
    // UV charts part down the middle of the skull. The source relax pass
    // pulled the two open borders apart. Walk the oriented boundary from
    // its tip to the collar, welding only positions and normals. Each side
    // must retain its own UVs; the jaw and the eye seams are independent.
    const tip=ring.findIndex((r,i)=>r&&p[3*i]>.014&&Math.abs(p[3*i+2])<.001&&p[3*i+1]>.06);
    if(tip>=0){
      // At a manifold border the triangle sum ring[i] is next - previous.
      let a=-1,b=-1;
      for(let i=0;i<total;i++){
        const j=i+ring[tip];
        if(!ring[i]||!ring[j]||p[3*i+1]<.056||p[3*i]<.006)continue;
        if(p[3*i]===p[3*j]&&p[3*i+1]===p[3*j+1]&&p[3*i+2]*p[3*j+2]<0){a=i;b=j;break}
      }
      let prevA=tip,prevB=tip;
      while(a>=0&&b>=0&&a!==b&&ring[a]&&ring[b]){
        const u=3*a,v=3*b;
        if(p[u]!==p[v]||p[u+1]!==p[v+1]||p[u+2]*p[v+2]>=0)break;
        if(Math.abs(p[u+2])>(p[u+1]<-.064?.0035:.0064))break;
        p[u+2]=p[v+2]=(p[u+2]+p[v+2])*.5;
        for(let k=0;k<3;k++)n[u+k]=n[v+k]=Math.round((n[u+k]+n[v+k])*.5);
        const nextA=prevA-ring[a],nextB=prevB+ring[b];
        prevA=a;prevB=b;a=nextA;b=nextB;
      }
    }
    // The second UV split runs along the underside of the jaw. The two
    // perimeter loops wind in opposite directions, from chin to occiput.
    const chin=[];
    for(let i=0;i<total;i++)if(ring[i]&&p[3*i]>.001&&p[3*i+1]<-.095&&Math.abs(p[3*i+2])<.001)chin.push(i);
    if(chin.length===2){
      const around=c=>{
        const edges=new Set();
        for(let i=0;i<idx.length;i++)if(idx[i]===c){
          for(const j of [idx[i%3===2?i-2:i+1],idx[i%3===0?i+2:i-1]]){
            if(!edges.delete(j))edges.add(j);
          }
        }
        const [a,b]=edges;
        return a-b===ring[c]?[a,b]:[b,a];
      };
      const [start,end]=chin.sort((a,b)=>p[3*b]-p[3*a]);
      const front=around(start),throat=around(end),junction=[];
      function weld(ids){
        for(let k=0;k<3;k++){
          let pos=0,norm=0;
          for(const i of ids){pos+=p[3*i+k];norm+=n[3*i+k]}
          for(const i of ids){p[3*i+k]=pos/ids.length;n[3*i+k]=Math.round(norm/ids.length)}
        }
      }
      weld(chin);
      for(let branch=0;branch<2;branch++){
        let a=front[branch],b=throat[1-branch],u=start,v=end;
        const d=branch===0?1:-1;
        for(let step=1;step<=48;step++){
          if(!ring[a]||!ring[b]||Math.abs(p[3*a+2]-p[3*b+2])>.017)break;
          if(step===48){junction.push(a,b);break}
          weld([a,b]);
          const x=u+d*ring[a],y=v-d*ring[b];u=a;v=b;a=x;b=y;
        }
      }
      if(junction.length===4)weld(junction);
    }
    g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true;
    g.userData.softJaw=true;
  }
  // A dedicated sculpt for each lead. Deform the bind mesh once, keeping the
  // original surface coordinates for skin, wrinkles and lip colour. Transform
  // the smooth normals with the same local Jacobian, including both UV seams.
  function portraitSculpt(mesh,role){
    return reuse('sculpt'+role,()=>{
      const g=mesh.clone(),p=g.attributes.position,n=g.attributes.normal;
      const src=mesh.attributes.position,man=role===2;
      const bell=x=>Math.exp(-x*x);
      function sculpt(x,y,z,out){
        const u=abs(z),front=ease(.033,.079,x);
        const mouth=front*bell(u/.034)*bell((y+(man?.069:.062))/.016);
        const jaw=ease(.021,.087,-y)*ease(-.022,.053,x);
        const chin=bell((y+(man?.104:.094))/.020)*front*bell(u/.038);
        const bridge=front*bell(u/.017)*bell((y+(man?.039:.032))/.019);
        const cheek=front*bell((u-.043)/.023)*bell((y+.03)/.021);
        const corner=mouth*ease(.004,.026,u);
        const under=ease(.046,.094,-y)*(1-ease(-.02,.048,x));
        if(man){
          // The crop follows the cranium from the temples to the nape. Add
          // the crown above the brow, without expanding the ears or neck.
          const top=ease(.023,.083,y),back=ease(.048,.121,-x);
          const cap=top*(.021+.003*sin(36*z+18*x)-.01*back)+.003*ease(.039,.069,y)*ease(.036,.081,x);
          const neck=back*ease(.012,-.085,y);
          out.set(x+.004*back+.006*neck+.014*back*top-.016*ease(.027,.082,x)*top*top-.006*bridge+.003*chin+.0027*cheek-.002*mouth+.005*under,
            y+cap-.004*neck+.0035*jaw+(.0005+.0016*sin(64*z))*corner+.0003*mouth+.005*under+.003*bridge,
            z*(1-.011*jaw-.089*mouth+.092*chin+.012*bridge-.027*top));
        }else{
          const lid=front*bell((u-.034)/.019)*bell((y+.012)/.006);
          const trough=front*bell((u-.031)/.021)*bell((y+.019-.18*(u-.03))/.006);
          out.set(x-.0068*mouth+.0095*chin+.002*lid-.0015*trough-.0006*cheek,
            y-.004*jaw-.001*mouth-.002*chin-.004*corner,
            z*(1-.018*jaw+.03*chin-.056*bridge));
        }
        return out;
      }
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
      const surface=new T.Matrix3(),normals=new Float32Array(src.count*3),e=.00015;
      for(let j=0;j<src.count;j++){
        const x=src.getX(j),y=src.getY(j),z=src.getZ(j);
        sculpt(x,y,z,d);p.setXYZ(j,d.x,d.y,d.z);
        sculpt(x+e,y,z,a).sub(d);sculpt(x,y+e,z,b).sub(d);sculpt(x,y,z+e,c).sub(d);
        surface.set(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z).invert().transpose();
        a.fromBufferAttribute(n,j).applyMatrix3(surface).normalize().toArray(normals,j*3);
      }
      g.setAttribute('bindPoint',src);
      g.setAttribute('normal',new T.BufferAttribute(normals,3));
      g.computeBoundingSphere();
      return g;
    });
  }
  function skin(i,role=0){
    return reuse('skin'+i+':'+role,()=>{
      const female=[0,1,3].includes(i),face=library.get(100+i),attr=face.attributes.color.array;
      softenJaw(face);
      const uv=new Float32Array(attr.length/3*2);
      for(let j=0,k=0;j<attr.length;j+=3){
        uv[k++]=(16*attr[j]+(attr[j+2]>>4))/4095;
        uv[k++]=(16*attr[j+1]+(attr[j+2]&15))/4095;
      }
      face.setAttribute('uv',new T.BufferAttribute(uv,2));
      const mat=new T.ShaderMaterial({
        defines:{ROLE:role},
        uniforms:{daylight,portraitLight,traits:{value:profiles[0]},talk:{value:new T.Vector4(0,0,0,0)},blink:{value:0},smile:{value:0},albedo:{value:new T.Color(colorTemp[i])},photo:{value:tex[i===1?3:female?0:i===4?2:1]},variant:{value:i},lady:{value:+female}},
        vertexShader:`
        #if ROLE > 0
          attribute vec3 bindPoint;
        #endif
        uniform vec4 traits,talk;uniform float blink,smile,variant,lady;varying vec2 st;varying vec3 point,N,eye;
        void main(){
          st=uv;
          #if ROLE > 0
            point=bindPoint;
          #else
            point=position;
          #endif
          vec3 local=position;
          float u=abs(local.z);
          float edge=1.-smoothstep(.011,.018,abs(u-.031));
          float jaw=smoothstep(.019,.081,-local.y)*smoothstep(.002,.053,local.x);
          float nose=exp(-pow(u/.016,2.)-pow(abs(local.y+.031)/.022,2.))*smoothstep(.078,.102,local.x);
          float cheek=exp(-pow(abs(u-.046)/.019,2.)-pow(abs(local.y+.029)/.017,2.))*smoothstep(.034,.066,local.x);
          local.z*=1.+traits.x*jaw*.104+traits.y*nose*.128;
          local.z*=1.+.071*(1.-step(.25,abs(variant-3.)))*jaw;
          local.y+=.005*traits.y*jaw+.0026*traits.x*nose;
          local.y+=.0049*(1.-step(.25,abs(variant-3.)))*jaw;
          local.x+=.006*traits.z*nose+.0041*traits.w*cheek-.0029*traits.x*jaw;
          local.z+=.0012*traits.w*jaw;
          // Add a gentler slope under the malar arch and taper the point of the chin.
          float chin=jaw*smoothstep(.066,.101,-local.y);
          float male=step(.5,abs(variant-3.))*step(1.5,variant);
          // Keep the scalp below the shortened groom. Only the upper rear
          // cranium is affected, leaving the ears, brows and face untouched.
          float crop=male*smoothstep(.001,.052,local.y)*(1.-smoothstep(-.013,.034,local.x));
          #if ROLE == 2
            crop=0.;
          #endif
          local.z*=1.-.126*crop;
          local.x-=crop*(local.x+.021)*.13;
          local.y-=crop*.012;
          float napeFold=smoothstep(.062,.102,-local.y)*(1.-smoothstep(-.025,.029,local.x));
          local.z*=1.-.1*napeFold;
          local.x+=napeFold*.008;
          float throatEdge=smoothstep(.054,.096,-local.y)*(1.-smoothstep(-.01,.024,local.x));
          local.x+=throatEdge*(-.02-local.x)*.18;
          local.y-=.007*throatEdge*smoothstep(.023,.046,u);
          local.x-=chin*(.003+.004*male);
          local.y+=chin*(.001+.0035*male);
          local.z*=1.-male*.031*jaw;
          local.x-=male*nose*.0043;
          local.y+=male*nose*.0019;
          local.z*=1.-male*nose*.054;
          local.z*=1.-.028*jaw*(1.-male);
          local.y-=.0017*jaw*(1.-male);
          float lid=edge*smoothstep(.063,.076,local.x)*(1.-smoothstep(.006,.014,abs(local.y)));
          float relaxed=((ROLE==3?.191:ROLE==2?.102+.049*sin(42.*local.z):.082)+.043*traits.z+.034*traits.w)*smoothstep(-.001,.005,local.y);
          local.y=mix(local.y,-.0015,max(relaxed,blink)*lid*.984);
          local.x+=blink*lid*.004;
          float fold=exp(-pow(abs(u-.032)/.016,2.)-pow(abs(local.y+.021)/.011,2.))*smoothstep(.042,.072,local.x);
          local.y+=.00153*fold*smile;local.x+=.00132*fold*smile;
          local.y-=.0006*smoothstep(.049,.08,local.x)*smoothstep(.018,.042,u)*blink;
          float mouth=smoothstep(.058,.077,local.x)*(1.-smoothstep(.003,.023,abs(local.y+.067)));
          local.y+=.0027*mouth*smile*smoothstep(.005,.021,u);
          // Signed distance from the resting lip seam in the bind pose.
          float delta=point.y+mix(.071,.0652,lady);
          float valve=smoothstep(.045,.078,point.x);
          float lowerJaw=(1.-smoothstep(-.008,.004,delta))*valve;
          float cupid=exp(-pow(abs(delta)/.014,2.)-pow(u/.026,2.))*valve;
          local.y-=talk.x*(.009*lowerJaw+.0032*cupid*(1.-smoothstep(-.003,.002,delta)));
          local.x-=.0037*talk.x*lowerJaw;
          local.x+=.0052*cupid*talk.y;
          local.z*=1.-.146*cupid*talk.y;
          float lift=exp(-pow(abs(point.y-.022)/.012,2.)-pow(abs(u-.032)/.025,2.))*valve;
          local.y+=.0068*lift*talk.z*(1.+.28*sign(point.z));
          local.y+=.0023*fold*talk.w;
          vec4 w=modelMatrix*vec4(local,1.);
          N=normalize(mat3(modelMatrix)*normal);eye=cameraPosition-w.xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
        fragmentShader:`varying vec2 st;varying vec3 point,N,eye;
        uniform sampler2D photo;uniform float lady,variant,daylight,smile,portraitLight;uniform vec3 albedo;uniform vec4 traits,talk;
        float gaussian(vec2 v){return exp(-dot(v,v));}
        void main(){
          vec3 n=normalize(N),v=normalize(eye),l=normalize(vec3(-.49,.86,-.43));
          #if ROLE > 0
            l=normalize(vec3(.43,.74,-.81)+v*.35);
          #endif
          float light=dot(n,l),side=dot(n,normalize(vec3(.46,.28,.82)));
          float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
          float u=abs(point.z),y=point.y;
          vec3 base=texture2D(photo,st).rgb;
          float front=smoothstep(.042,.078,point.x);
          float lip=gaussian(vec2(u/.021,(y+.067-.0015*cos(310.*u))/.006))*front;
          float cheek=gaussian(vec2((u-.046)/.026,(y+.027)/.017))*front;
          float eyelid=gaussian(vec2((u-.03)/.02,(y-.002)/.01))*front;
          float shadow=1.-(.16+.13*lady)*smoothstep(.029,.071,y)-.214*(1.-smoothstep(-.129,-.079,y));
          shadow*=1.-.123*gaussian(vec2((u-.062)/.013,(y-.041)/.049));
          shadow*=1.-.11*(1.-smoothstep(.014,.075,point.x))*smoothstep(.006,.068,-y);
          shadow*=1.-.086*gaussian(vec2((u-.032)/.023,(y-.01)/.012))*front;
          base=mix(base,base*vec3(1.094,.8,.865),lady*(cheek*.18+lip*.36));
          // Follow the upper eyelid as the vertices move. Keep the lower
          // wet line light and add a softer second line at the lid crease.
          float t=(u-.0315)/.014,arc=max(0.,1.-t*t);
          float top=-.0003+.0043*arc+.00135*t-.0012*(1.-lady);
          float bound=1.-smoothstep(.8,1.02,abs(t));
          float lash=gaussian(vec2((y-top)/.00136,t*.74))*front*bound;
          float socket=gaussian(vec2((y-top-.0041)/.00149,t*.94))*front;
          float tear=gaussian(vec2((y+.0055*arc-.00084*t)/.00114,t*.9))*front;
          base*=albedo*vec3(1.,.993,.985)*(1.-.125*eyelid);
          base*=vec3(1.)+traits.w*vec3(.036,.063,.071);
          base*=1.-traits.z*.052*cheek;
          float creaseEye=gaussian(vec2((y+.011+.25*(u-.036))/.0026,(u-.042)/.018))*front;
          base*=1.-.095*creaseEye*max(0.,traits.y);
          base*=1.-.14*socket*bound;
          base=mix(base,vec3(.141,.078,.06),lash*(.64+.25*lady));
          // The lash line gets denser towards the outer corner and follows
          // the lid. Attenuate the fine detail as soon as it is subpixel.
          float roots=5810.*u-4290.*y-1.4*cos(2011.*u);
          float fibre=.5+.5*sin(roots);
          float lashFlow=smoothstep(-.8,.41,t)*(1.-smoothstep(.78,1.07,t));
          float lashTip=gaussian(vec2((y-top-.00136)/.00144,t*.66))*front;
          float detail=1.-smoothstep(1.16,3.1,fwidth(roots));
          base*=1.-.31*lashFlow*lashTip*mix(.51,fibre,detail)*(.49+.51*lady);
          base+=vec3(.114,.079,.065)*tear*bound;
          float wing=gaussian(vec2((u-.012)/.006,(y+.041)/.006))*front;
          vec3 flush=vec3(1.028,.955,.945);
          base*=mix(vec3(1.),flush,clamp(wing+.85*cheek,0.,1.));
          float seam=gaussian(vec2((y+.0665+.0016*cos(136.*u))/.0015,u/.018))*front;
          float chinCup=gaussian(vec2((y+.08)/.0055,u/.019))*front;
          base=mix(base,base*vec3(.904,.884,.856),chinCup);
          base=mix(base,base*vec3(1.069,.913,.946),lip*.42*lady);
          float vermilion=gaussian(vec2((y+.071-.003*pow(u/.019,2.))/.0024,u/.016))*front;
          base*=1.-(ROLE==3?.06:.28)*seam;
          base*=1.-.061*front*gaussian(vec2((y+.078)/.0036,u/.016));
          base+=vec3(.049,.033,.031)*vermilion;
          float jaw=smoothstep(.019,.048,u)+smoothstep(.067,.094,-y);
          float line=.024+.54*(.062-u)+.003*sin(146.*u)+.0015*sin(461.*u);
          if(variant==2.)line=.016+.031*smoothstep(.017,.048,.068-u)+.002*sin(510.*u);
          float beard=clamp(jaw,0.,1.)*smoothstep(line-.007,line+.024,-y)*smoothstep(-.018,.022,point.x)*(1.-smoothstep(.103,.133,-y));
          float tuft=gaussian(vec2(u/.024,(y+.053+u*.21)/.0055))*front;
          vec2 cells=floor(point.yz*vec2(1320.,1060.)+vec2(point.x*704.,point.x*183.));
          vec3 hash=fract(cells.xyx*vec3(.1031,.1030,.0973));
          hash+=dot(hash,hash.yzx+33.33);
          float grain=fract((hash.x+hash.y)*hash.z);
          grain=mix(grain,.5,smoothstep(.42,1.6,length(eye)));
          if(variant==4.)tuft=max(tuft,.85*gaussian(vec2(u/.025,(y+.054+u*.12)/.009))*front);
          float edgeBeard=gaussian(vec2((u-.024)/.005,(y+.067)/.016))*front;
          float soul=gaussian(vec2(u/.011,(y+.083)/.006))*front;
          float stubble=max(max(beard,tuft*.93),max(.51*edgeBeard,.75*soul))*(variant==2.?.397:variant==4.?.638:.055);
          float flow=point.y*1570.+u*279.+8.*sin(u*95.+point.y*30.);
          // Keep dark whiskers short. Use the pixel footprint to avoid parallel
          // stripes and specular crawl along the lower part of the cheek.
          flow+=11.*sin(point.x*76.+u*42.)+5.*sin(point.y*109.+u*177.);
          vec2 follicle=floor(vec2(flow,point.x*492.+u*238.-y*429.));
          float hairlet=(fract(sin(dot(follicle,vec2(47.382,31.79)))*349.24)-.5)*(1.-smoothstep(.54,1.56,fwidth(flow)));
          stubble+=hairlet*stubble*.294*(1.-smoothstep(.38,1.1,length(eye)));
          float age=smoothstep(.39,.92,traits.y);
          float band=gaussian(vec2(u/.051,(y-.033)/.015));
          float wrinkle=.5+.5*sin(744.*y+1.87*cos(71.*u)+.77*sin(206.*u)+.45*grain);
          float fan=gaussian(vec2((u-.052)/.01,(y+.005)/.01))*front;
          float lines=pow(.5+.5*cos(616.*y+u*48.+cos(161.*u)),3.)*fan;
          base*=1.-age*(.024*wrinkle*band+.135*lines+.145*creaseEye);
          if(lady<.5){
            float growth=max(0.,traits.x);
            float upper=gaussian(vec2(u/.025,(y+.053+.21*u)/.0055))*front;
            stubble=max(stubble*(1.+.68*traits.y-.4*traits.z),growth*max(.77*beard,.76*upper));
            vec3 hairColor=mix(vec3(.104,.069,.057),vec3(.352,.338,.304),age*.67);
            float growthLine=.038+.076*pow(max(0.,1.-u/.068),1.89);
            float fade=smoothstep(growthLine-.027,growthLine+.026,-y+.008*(grain-.5));
            float shade=clamp(stubble*(.776+grain*.486),0.,.881);
            if(variant==2.)shade*=ROLE==2?.058:.11+.28*fade;
            if(variant==4.)shade*=.22+.23*fade;
            // Soften baked directional streaks with a denser neutral undercoat.
            hairColor+=vec3(.046,.039,.031)*smoothstep(.017,.058,-y)*(.64+grain);
            base=mix(base,hairColor,shade);
          }
          float plane=gaussian(vec2((u-.012)/.008,(y+.044)/.004))*front;
          float commissure=gaussian(vec2((u-.022)/.003,(y+.066)/.003))*front;
          float philtrum=gaussian(vec2(u/.008,(y+.054)/.005))*front;
          float crease=gaussian(vec2((u-.027-.30*(-.062-y))/.004,(y+.055)/.015))*front;
          shadow*=1.-.20*plane-.165*commissure-.061*philtrum-(.041+.11*age)*crease;
          float diffuse=smoothstep(-.92,.98,light);
          float contour=gaussian(vec2(u/.061,(y+.075)/.026))*front;
          shadow*=1.-.073*contour;
          vec3 c=base*(vec3(.651,.617,.608)+vec3(.427,.455,.472)*diffuse+smoothstep(-.33,1.,side)*.131)*shadow;
          c+=vec3(.033,.016,.013)*(1.-diffuse);
          c+=vec3(.046,.033,.026)*cheek*max(side,.05);
          c+=vec3(.02,.014,.009)*(grain-.5)*front;
          c+=vec3(.044,.022,.017)*max(0.,-light)+rim*vec3(.083,.071,.066);
          c+=pow(max(dot(normalize(l+v),n),0.),27.)*vec3(.046,.042,.039);
          // Short undergrowth on the scalp beneath the cut-out strands.
          if(lady<.5&&point.x<.058&&ROLE!=2){
            float arch=.015*gaussian(vec2(point.x/.023,0.));
            float threshold=mix(-.042,.04,smoothstep(-.083,.055,point.x))+arch;
            if(variant==2.)threshold=-.066+.063*smoothstep(-.123,.005,point.x)+arch*.93;
            threshold+=.003*cos(93.*point.z)+.0025*sin(point.x*108.);
            threshold-=.029*gaussian(vec2((point.x-.028)/.018,0.));
            float under=smoothstep(threshold-.014,threshold+.019,y+.007*(grain-.5));
            under=pow(under,.657);
            under*=1.-smoothstep(.034,.056,point.x);
            under*=smoothstep(-.062,-.024,y+.027*smoothstep(.072,.114,-point.x));
            under*=1.-smoothstep(.081,.089,u);
            under*=.81+.19*smoothstep(-.01,.04,y);
            vec3 rootTone=mix(vec3(.133,.088,.071),vec3(.357,.292,.256),variant==4.?.884:age*.67);
            float strand=1378.*point.z+164.*point.x+2.3*sin(182.*y+84.*point.z);
            strand+=1.13*sin(2041.*point.z+127.*y);
            rootTone*=1.+.081*sin(strand)*(1.-smoothstep(.71,3.14,fwidth(strand)));
            c=mix(c,rootTone*(.81+.27*diffuse+.22*grain),under*.999);
          }
          if(variant==2.&&ROLE!=2){
            float brow=gaussian(vec2((y-.017+.26*abs(u-.034))/.0038,(u-.031)/.02))*front;
            c=mix(c,vec3(.165,.098,.069),.54*brow);
            c*=1.-.064*gaussian(vec2((u-.033)/.031,(y-.008)/.014))*front;
          }
          #if ROLE > 0
            // A curved brow and a small break under the lower lip. The two
            // base meshes have different vermilion heights and mouth widths.
            float falloff=1.-smoothstep(.0013,.004,fwidth(y));
            float by=.013+.001*sin(49.*point.z)+.0064*gaussian(vec2((u-.04)/.015,0.))-.004*smoothstep(.044,.056,u);
            float browShape=gaussian(vec2((u-.031)/.024,(y-by)/(.0039-.00185*smoothstep(.029,.053,u))))*front;
            browShape*=smoothstep(.009,.023,u);
            browShape*=1.-.28*lady*smoothstep(.032,.052,u);
            float rake=smoothstep(.017,.048,u);
            float browHair=.72+.089*falloff*sin((1490.-680.*rake)*u-(680.+1090.*rake)*y+1.7*sin(827.*u));
            browHair*=1.-.24*lady*rake;
            float creaseLid=gaussian(vec2((u-.031)/.018,(y+.009+.006*arc)/.004))*front;
            float socketLift=gaussian(vec2((u-.032)/.027,(y-.003)/.014))*front;
            c*=.924+socketLift*.155;
            c=mix(c,mix(vec3(.129,.081,.071),vec3(.331,.271,.225),lady),browShape*browHair);
            float mouthY=mix(.069,.061,lady);
            float mouthU=u/mix(.028,.023,lady);
            float outline=gaussian(vec2((y+mouthY+.0012*cos(196.*u)-.0019*mouthU*mouthU)/.00148,mouthU*.86))*front;
            float oral=gaussian(vec2(u/.029,(y+mouthY)/.01))*front;
            c=mix(c,c*vec3(.909,.963,.973),oral);
            c*=1.-mix(.15,.14,lady)*outline;
            #if ROLE == 2
              float beardLine=.041+.031*pow(max(0.,1.-u/.066),1.4)-.015*smoothstep(.052,.074,u);
              beard=smoothstep(beardLine-.009,beardLine+.014,-y)*smoothstep(-.027,.019,point.x);
              beard*=1.-.96*gaussian(vec2(u/.032,(y+.069)/.014))*front;
              float moustache=gaussian(vec2((u-.010)/.011,(y+.056-.004*cos(113.*u))/.004))*front;
              c+=vec3(.013,.011,.009)*gaussian(vec2(u/.018,(y+.056)/.005))*front;
              float hairSeed=fract(sin(dot(floor(point.zy*vec2(660.,508.)+point.x*273.),vec2(13.3,51.7)))*5501.);
              float density=(.07+.124*smoothstep(.049,.106,-y))*(.78+.44*hairSeed*falloff);
              c=mix(c,vec3(.17,.127,.111)*(.69+.45*diffuse),density*max(beard,moustache*.53));
              c+=vec3(.042,.029,.024)*smoothstep(.079,.113,-y)*front;
              // Preserve cool sky fill along the jaw, with the same falloff
              // under the chin as on the exposed neck.
              float cheekTurn=gaussian(vec2((u-.044)/.018,(y+.049)/.021))*front;
              float muzzle=gaussian(vec2(u/.033,(y+.052)/.016))*front;
              c*=1.-.087*cheekTurn-.036*muzzle;
              float x=point.x;
              float hairline=-.056+.071*smoothstep(-.121,-.009,x)+.013*gaussian(vec2(x/.027,0.));
              hairline+=.036*smoothstep(.035,.074,x)-.005*gaussian(vec2((x-.031)/.016,0.));
              hairline+=.002*sin(87.*point.z+51.*x)+.001*cos(160.*x)+.006*smoothstep(.023,.059,u);
              tuft=y-hairline+.0018*(hairSeed-.5)*falloff;
              float scalp=smoothstep(-.016,.016,tuft)*(1.-smoothstep(.075,.086,u));
              scalp*=smoothstep(-.076,-.045,y);
              float deep=smoothstep(-.011,.036,tuft);
              vec3 dye=mix(vec3(.348,.268,.218),vec3(.147,.105,.088),deep);
              float flowline=atan(x+.03,point.z)+y*4.;
              float sweep=.014*sin(32.*flowline+sin(11.*flowline))+.037*falloff*(hairSeed-.5);
              dye*=.71+.54*diffuse;
              c=mix(c,dye+sweep,scalp);
              float fringe=smoothstep(-.005,.005,tuft)*smoothstep(.039,.077,x);
              c=mix(c,vec3(.156,.106,.084)*(.63+.58*diffuse)+sweep,fringe);
              if(x>.054&&y<.034)c*=1.-.10*browShape;

            #else
              c*=1.+.255*crease+.149*commissure+.077*philtrum;
              float upperLip=gaussian(vec2(u/.021,(y+.052)/.007))*front;
              c+=vec3(.057,.043,.032)*upperLip;
              c*=vec3(1.+.026*oral,1.,1.);

              c*=1.-.116*creaseLid;
              float browLift=gaussian(vec2((u-.039)/.021,(y-.024)/.006))*front;
              c+=vec3(.026,.017,.01)*browLift;
              c*=1.-.068*gaussian(vec2((u-.034)/.021,(y+.014+.003*arc)/.002))*front;

              float smileLine=gaussian(vec2((u-.022+.38*(y+.049))/.0034,(y+.05)/.016))*front;
              float pouch=gaussian(vec2((y+.019-.22*(u-.031))/.0019,(u-.035)/.016))*front;
              c*=1.-.033*smileLine-.146*pouch-.012*band*wrinkle;
              float fanAngle=atan(y+.003,max(.001,u-.043));
              float fans=smoothstep(.043,.048,u)*gaussian(vec2((u-.053)/.014,(y+.004)/.010))*front;
              float squint=clamp(.33+smile,.26,1.);
              float creaseA=(y+.004+.31*(u-.046)+.0006*sin(422.*u))/.0013;
              float creaseB=(y+.006+.67*(u-.046)-.0008*sin(345.*u))/.0012;
              c*=1.-.18*squint*fans*(exp(-creaseA*creaseA)+exp(-creaseB*creaseB));
              c*=1.-(.048+.072*pow(.5+.5*cos(fanAngle*17.+.55*sin(y*588.)),4.))*fans;
              c+=vec3(.05,.039,.032)*gaussian(vec2((u-.02)/.005,(y+.062)/.006))*front;
              float archFold=gaussian(vec2((u-.04)/.017,(y+.021-.34*(u-.039))/.002))*front;
              c*=1.-.088*archFold;
            #endif
          #endif
          float atNape=smoothstep(.053,.105,-y)*(1.-smoothstep(-.016,.034,point.x));
          c*=1.-.134*atNape;
          // Extra contour and soft under-eye folds on the mature bases.
          float senior=age*front;
          float fold=gaussian(vec2((u-.035)/.021,(y+.016+2.3*(u-.03)*(u-.03))/.0026));
          c*=1.-senior*(.014*wrinkle*band+.091*lines+.17*crease+.137*fold);
          if(variant==1.||variant==3.){
            float nasal=abs(u-.014+.385*(y+.038));
            float smileFold=exp(-nasal*nasal/.000008)*gaussian(vec2(0.,(y+.055)/.024));
            float trough=gaussian(vec2((u-.034)/.022,(y+.012+.24*abs(u-.033))/.004));
            float cheekSpot=gaussian(vec2((u-.043)/.017,(y+.03)/.016));
            float dull=.12*wrinkle*band+.26*creaseEye+.21*lines+.25*smileFold+.13*trough+.085*fold;
            c*=1.-senior*dull;
            c+=senior*cheekSpot*vec3(.018,-.016,-.015);
          }
          if(variant==4.){
            float path=.044+.046*pow(max(0.,1.-u/.07),1.53);
            float jag=cos(863.*point.z+sin(631.*y)+17.*sin(27.*point.z));
            vec2 cell=floor(vec2(point.z*711.+221.*y+71.*point.x,y*251.+point.x*176.));
            float tips=fract(sin(dot(cell,vec2(12.31,48.76)))*3378.);
            float detail=1.-smoothstep(.0016,.0049,fwidth(y));
            float strokes=(.72*(tips-.5)+.28*jag)*detail;
            float whisker=smoothstep(path-.019,path+.016,-y+.017*strokes);
            whisker*=smoothstep(-.012,.023,point.x)*(1.-smoothstep(.109,.124,-y))*(1.-lip);
            float silver=.617+.547*strokes-.13*smoothstep(.042,.07,u);
            float tuftLength=smoothstep(.042,.086,-y+.012*strokes);
            c=mix(c,vec3(1.,.954,.899)*silver*(.65+.38*diffuse)*shadow,whisker*(.21+.62*tuftLength));
          }
          #if ROLE > 0
            float lower=smoothstep(.015,.11,-y);
            float ambient=clamp(dot(n,normalize(vec3(-.49,.86,-.43))),-.8,1.);
            float outside=mix(.892+.065*ambient,.816+.091*ambient,lower);
            c*=mix(outside,1.,portraitLight);
          #endif
          if(talk.x>.018&&u<.033&&front>.1){
            float lipW=mix(.0247,.0219,lady)*(1.-.21*talk.y);
            float q=min(1.,u/lipW);
            float center=-mix(.071,.0652,lady)-.00034*cos(u*177.)+.00093*q*q;
            float dy=y-center;
            float opening=.00455*talk.x*(1.-q*q);
            float aa=max(.00039,fwidth(dy)*.55);
            float gap=(1.-smoothstep(-aa,aa,abs(dy)-opening))*smoothstep(.00005,.0011,opening)*front;
            float enamel=smoothstep(.001,.0027,opening)*smoothstep(-.62,.16,dy/max(opening,.0001))*(1.-smoothstep(.56,.92,q));
            vec3 throat=mix(vec3(.063,.019,.021),vec3(.31,.105,.09),smoothstep(.001,.005,-dy));
            float edgeLip=(1.-smoothstep(.0003,.003,abs(abs(dy)-opening)))*talk.x*front*(1.-q*q);
            c=mix(c,vec3(.53,.224,.195)*(.69+.28*diffuse),edgeLip*.36);
            c=mix(c,mix(throat,vec3(.87,.816,.76)*(.8+.17*diffuse),enamel*(.672-.16*talk.y)),gap*.86);
          }
          gl_FragColor=vec4(c*mix(vec3(.56,.66,.8),vec3(1.),daylight),1.);
        }`
      });
      return mat;
    });
  }
  const newGroup=parent=>{const g=new T.Group();parent.add(g);return g};
  function put(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
  }
  const sphere=new T.SphereGeometry(1,20,12);
  function pearl(parent,m,x,y,z,a,b=a,c=a){
    const o=put(parent,sphere,m,x,y,z);o.scale.set(a,b,c);return o;
  }
  function strip(columns,rows,point,reverse=false){
    const p=[],t=[],uv=[];
    for(let j=0;j<=rows;j++)for(let k=0;k<=columns;k++){
      p.push(...point(k/columns,j/rows,k,j));uv.push(k/columns,j/rows);
      if(j&&k){
        const d=j*(columns+1)+k,c=d-1,b=d-columns-1,a=b-1;
        t.push(...(reverse?[a,b,c,c,b,d]:[a,c,b,c,d,b]));
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(t);geo.computeVertexNormals();
    return geo;
  }
  // Smooth fabric through horizontal pattern sections with extra circumferential seams.
  function loft(key,sections,crease=0,n=36){
    return reuse('loft'+key,()=>strip(n,sections.length-1,(u,v,i,j)=>{
      const [y,rx,rz,cx=0,cz=0]=sections[j],a=u*tau;
      const f=crease*(.62*sin(a*13+y*2.1)+.19*sin(a*23-y*4)+.15*cos(a*36+y*27)+.31*sin(a*4-y*24));
      return [cx+(rx+f)*cos(a),y,cz+(rz+f)*sin(a)];
    }));
  }
  const rope=(parent,id,points,r,m)=>put(parent,reuse('p'+id,()=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),points.length*3,r,6,false)),m);
  // The colour is a material uniform. Share compiled shader code between
  // character variants, keeping distinct embroidery and panel attributes.
  const clothPrograms=new Map();
  function cloth(key,base,detail,pattern=false){
    return reuse(key,()=>{
      const m=soft(base,0x0c0a09);
      const code=(pattern?'panels:':'cloth:')+detail;
      if(!clothPrograms.has(code))clothPrograms.set(code,'fabric-'+clothPrograms.size);
      const program=clothPrograms.get(code);
      m.customProgramCacheKey=()=>program;
      m.onBeforeCompile=s=>{
        const varying='varying vec3 textileP;varying vec2 seam;'+(pattern?'varying vec2 embroidery;':'')+'\n';
        s.vertexShader=varying+(pattern?'attribute vec2 panelUV;\n':'')+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntextileP=position;seam=uv;'+(pattern?'embroidery=panelUV;':''));
        s.fragmentShader=varying+`
          float sprig(vec2 p){
            p.y+=.02*cos(12.*p.x);
            float e=length(p),a=atan(p.y,p.x);
            float petals=1.-smoothstep(.01,.053,abs(e-.164-.054*cos(a*6.)));
            return max(petals,1.-smoothstep(.042,.068,e));
          }\n`+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 q=textileP;
          float grain=fract(sin(dot(floor(vec3(q.x+q.z,q.y,q.z)*670.),vec3(17.39,42.13,5.64)))*234.321);
          diffuseColor.rgb*=.956+grain*.085;
          ${detail}
        `);
      };
      return m;
    });
  }
  // All rims, bridge, hinges and temples share one indexed draw per wearer.
  function spectacles(parent,female,elder=false){
    const frame=reuse('frames'+female+elder,()=>{
      const positions=[],idx=[];
      function tube(points,r,closed=false){
        const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed);
        const g=new T.TubeGeometry(spline,closed?48:16,r,6,closed);
        const offset=positions.length/3;
        positions.push(...g.attributes.position.array);
        for(const k of g.index.array)idx.push(k+offset);
        g.dispose();
      }
      const X=female?.101:.106;
      for(const side of [-1,1]){
        const rim=[];
        for(let k=0;k<24;k++){
          const a=tau*k/24,curve=u=>Math.sign(u)*abs(u)**(female?.885:.63);
          const y=curve(sin(a)),z=curve(cos(a));
          rim.push([X-.009*(z+1)*.5,.0185*y-.002+.0018*z,side*(.035+.025*z)]);
        }
        tube(rim,female?.00116:.00157,true);
        tube(elder?[[X-.009,0,side*.059],[.084,.003,side*.073],[.053,.009,side*.082],[.012,.01,side*.089],[-.008,-.004,side*.086]]:
          [[X-.009,0,side*.059],[.081,.001,side*.069],[.019,.003,side*.077],[-.008,-.009,side*.078]],.00135);
      }
      tube([[X,.002,-.011],[X+.002,.006,0],[X,.002,.011]],.00136);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals();
      return g;
    });
    const rim=put(parent,frame,female?color(0x806039):dark);
    if(elder){
      const glass=reuse('readingLens',()=>new T.MeshPhongMaterial({color:0xc4dbed,transparent:true,
        opacity:.04,specular:0xfffadf,shininess:55,depthWrite:false}));
      for(const d of [-1,1]){
        const lens=pearl(rim,glass,.097,-.002,d*.035,.002,.018,.024);
        lens.rotation.y=-d*.17;lens.castShadow=false;
      }
    }
    return rim;
  }
  function head(parent,i,family=0,hero=0){
    const mount=newGroup(parent),root=newGroup(mount),female=[0,1,3].includes(i);
    const role=hero===2||hero===3?hero:0;
    const material=skin(i,role),source=library.get(100+i);
    const face=put(root,role?portraitSculpt(source,role):source,material);
    const coiffure=put(root,library.get(110+i),haircut(family,i));
    if(role===2)coiffure.visible=false;
    const iris=put(root,library.get(120+i),cornea(i));
    const birthColor=reuse('birthColor'+i,()=>cornea(i).uniforms.pigment.value.clone());
    iris.onBeforeRender=()=>{
      const mat=iris.material;
      mat.uniforms.glance.value.set(expression.gx,expression.gy);
      const pigment=mat.uniforms.pigment.value,trait=expression.traits;
      const brown=clamp(birthColor.r*(1+.103*trait.x),role===2?.179:.212,.397);
      const hazel=clamp(.61+.094*trait.z+.05*trait.y,.554,.79);
      pigment.setRGB(brown,brown*hazel,brown*(.354+.063*trait.z));
      mat.uniformsNeedUpdate=true;
    };
    // Three sorts identical materials together. Refresh expression uniforms per wearer.
    face.onBeforeRender=()=>{
      const mat=face.material;
      mat.uniforms.traits.value=expression.traits;
      mat.uniforms.blink.value=expression.blink;
      mat.uniforms.smile.value=expression.smile;
      mat.uniforms.talk.value=expression.talk;
      mat.uniformsNeedUpdate=true;
    };
    const expression={talk:new T.Vector4(0,0,0,0),blink:0,smile:0,gx:0,gy:0,traits:profiles[0]};
    let glasses,last=-1;
    function identify(k){
      if(last===k)return;
      last=k;
      coiffure.material=haircut(k,i);
      const wears=k===5||k===3&&i===5;
      if(wears&&!glasses)glasses=spectacles(root,female,role===3);
      if(glasses)glasses.visible=wears;
      if(glasses&&role===3){
        glasses.position.set(.002,.0005,0);
        glasses.scale.set(1,.9,.947);
        glasses.rotation.z=-.021;
      }
      const form=role===2?new T.Vector4(.18,-.17,.19,.19):
        role===3?new T.Vector4(-.24,.85,.13,.26):profiles[k%profiles.length]||profiles[0];
      expression.traits=form;
      root.scale.set(1+.033*form.z,1+.033*form.y,1+.049*form.x);
      if(role===2)root.scale.set(.989,.988,1.041);
      coiffure.scale.x=i===4?1.061:1;
    }
    identify(family);
    const lock=color([0x2f201c,0x341f18,0x241a19,0x281c19,0x31221f,0x221814][i]);
    const volume=[.056,.054,.045,.052,.031,.037][i];
    if(i!==4&&role!==2)pearl(root,lock,-.033,.056,0,.061,volume*.784,.061);
    if(female){
      for(const s of [-1,1]){
        const ear=i===1?.081:i===3?.071:.076;
        pearl(root,gold,.029,-.043,ear*s,.004,.007,.004);
        pearl(root,gold,.032,-.056,(ear-.003)*s,.0042,.009,.0042);
        pearl(root,color(0xeee1c6),.034,-.067,(ear-.007)*s,.0046);
      }
    }
    return {root:mount,expression,iris,identify};
  }
  function wrap(parent,i,skull,hero=0,knitter=0){
    // One continuous cut from the forehead over the crown and the nape.
    // The face opening is folded back, the long bias-cut point lies on the back.
    const fabric=cloth('shawl'+i+'-'+hero+'-'+knitter,[0,0xfff1d1,0xcec4b0,0xb07d76,0xadb7cf][knitter]||(hero===3?0xf7e9ce:i===0?0xeee5d8:i===1?0xdec39e:0xe2dfeb),`
      float v=seam.y;
      float w=(.32+.68*smoothstep(0.,.18,v))*(1.-.958*smoothstep(.726,1.,v));
      vec2 weave=embroidery/.049+vec2(.5,.197);
      weave.x+=floor(weave.y)*.5;
      float hem=min(min(seam.x,1.-seam.x)*w,(1.-v)*.62);
      float stitch=1.-smoothstep(.001,.003,abs(hem-.014));
      float scallop=1.-smoothstep(.001,.003,abs(hem-.027-.006*sin(180.*v)));
      float motif=sprig(fract(weave)-.5)*smoothstep(.056,.081,hem)*smoothstep(.032,.068,embroidery.y);
      float open=smoothstep(.139,.21,v);
      float weaveLight=.968+.021*cos(79.*seam.x+1.3*sin(11.*v));
      diffuseColor.rgb*=weaveLight*(1.-.077*smoothstep(.37,.485,v));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.786,.552,.241),clamp((stitch+.56*scallop)*open+.76*motif,0.,1.));
      ${hero===3?`
      float velvet=smoothstep(.36,.57,v)*(1.-smoothstep(.043,.048,hem));
      float edgeFlower=sprig(fract(embroidery/.031+vec2(.43,.72))-.5);
      vec3 selvedge=mix(vec3(.33,.079,.105),vec3(.951,.78,.429),max(edgeFlower,stitch));
      diffuseColor.rgb=mix(diffuseColor.rgb,selvedge,velvet);
      diffuseColor.rgb*=.92;
      `:''}
    `,true);
    // y, longitudinal centre and radius, half-width, wrap angle measured
    // from the spine. The last rows tighten from the shoulders to the waist.
    const cut=[
      [.132,-.012,.001,.001,PI], [.13,-.012,.031,.024,PI],
      [.122,-.011,.059,.047,PI], [.11,-.012,.079,.066,PI],
      [.096,-.011,.093,.081,PI], [.09,-.011,.098,.086,2.776],
      [.075,-.011,.105,.09,2.353], [.052,-.009,.113,.093,2.126],
      [.026,-.008,.115,.097,2.021], [-.008,-.008,.115,.099,2.001],
      [-.038,-.008,.106,.094,2.044], [-.067,-.006,.092,.082,2.242],
      [-.091,-.005,.084,.072,2.454], [-.112,-.004,.083,.074,2.691],
      [-.132,-.002,.088,.091,2.717], [-.151,-.002,.094,.117,2.595],
      [-.171,-.002,.097,.141,2.366], [-.189,-.003,.102,.164,2.051],
      [-.211,-.009,.108,.179,1.602], [-.234,-.017,.114,.184,1.137],
      [-.261,-.024,.116,.177,.954], [-.302,-.036,.112,.179,.851],
      [-.344,-.05,.096,.174,.737], [-.389,-.058,.085,.153,.631],
      [-.436,-.059,.076,.121,.564], [-.472,-.058,.076,.101,.429],
      [-.502,-.056,.081,.095,.252], [-.523,-.058,.082,.083,.058]
    ];
    const cols=60,rows=(cut.length-1)*2;
    if(hero===3)for(const row of cut){
      const hem=ease(-.183,-.49,row[0]);
      row[4]+=.83*hem;row[3]+=.042*hem;row[2]+=.022*hem;
      row[0]-=.044*hem;
    }
    const rest=reuse('shawl-cut-'+i+'-'+hero,()=>strip(cols,rows,(u,v,idx,row)=>{
      const j=Math.floor(row*.5),A=cut[j],B=cut[Math.min(j+1,cut.length-1)];
      const [y,c,r,s,angle]=row%2?A.map((k,l)=>{
        const left=cut[Math.max(0,j-1)][l],right=cut[Math.min(j+2,cut.length-1)][l];
        return (9*(k+B[l])-left-right)/16;
      }):A;
      const a=(u*2-1)*Math.min(PI,angle),k=abs(u*2-1),drape=ease(-.083,-.268,y);
      const fold=.61*sin(4.9*a+8*y)+.29*sin(9*a-7*y)+.14*cos(17*a+6*y);
      const ridge=ease(.843,.951,k)*ease(1,.971,k)*ease(.126,.079,y);
      const pleat=(.0021+.009*drape)*fold*ease(.096,.066,y)*(.28+.72*ease(0,.089,angle))+.003*ridge;
      const zScale=1+(i===1?.088:i===3?-.061:0)*(1-ease(-.09,-.191,y));
      const bias=ease(-.199,-.502,y),pinned=ease(-.16,-.21,y)*ease(-.266,-.211,y);
      const shoulder=ease(-.205,-.24,y)*ease(-.331,-.261,y)*ease(.43,.99,k);
      const brow=ease(.119,.095,y)*ease(.066,.092,y)*ease(.813,1,k);
      return [c-(r+pleat)*cos(a)-.026*shoulder-.002*brow,
        y+.003*fold*drape+.014*k*k*bias+.006*pinned*k-.003*brow,
        (s+pleat)*sin(a)*zScale+.021*bias+.005*sin(24*y)*drape];
    },true));
    // Measure the weft on each row out from the centre line. Measure the
    // warp down the spine. The border keeps its own coordinates, so neither
    // the shoulder flare nor the taper at the tip stretches the embroidery.
    if(!rest.attributes.panelUV){
      const points=rest.attributes.position,uv=new T.BufferAttribute(new Float32Array(2*points.count),2);
      const length=(i,j)=>Math.hypot(points.getX(i)-points.getX(j),points.getY(i)-points.getY(j),points.getZ(i)-points.getZ(j));
      let warp=0;
      for(let row=0;row<=rows;row++){
        const mid=row*(cols+1)+cols/2;
        if(row)warp+=length(mid,mid-cols-1);
        uv.setXY(mid,0,warp);
        for(const side of [-1,1]){
          let weft=0;
          for(let col=1;col<=cols/2;col++){
            const index=mid+side*col;
            weft+=length(index,index-side);uv.setXY(index,side*weft,warp);
          }
        }
      }
      rest.setAttribute('panelUV',uv);
    }
    const panel=put(parent,rest.clone(),fabric);
    panel.name='Головной платок';panel.position.copy(skull.position);
    const {position,normal}=panel.geometry.attributes,src=rest.attributes.position.array;
    position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
    const m=new T.Matrix4(),motion=[];
    for(let row=0;row<=rows;row++){
      const h=src[(row*(cols+1)+cols/2)*3+1];
      motion.push([ease(-.173,-.065,h),ease(-.203,-.526,h),ease(-.2,-.486,h)]);
    }
    let stream=0,lift=0,drift=0,lastAngle=null,turn=0;
    panel.userData.wind=(dt,time,pace,phase,stride,actor,up=0,fall=0,land=0)=>{
      // Let the wind stay in world space. The damped free point lags turns,
      // acceleration and braking, while the brow follows the head exactly.
      const heading=actor?.a??0,h=clamp(dt,0,.1);
      if(lastAngle!==null&&h>0){
        const yaw=Math.atan2(sin(heading-lastAngle),cos(heading-lastAngle));
        turn=turn*Math.exp(-h*8)+clamp(yaw,-.68,.68);
      }
      lastAngle=heading;
      const angle=.74-heading+.52*sin(.627*time);
      const breeze=actor?.inside?0:.613+.216*sin(1.76*time)+.182*sin(.891*time+.45);
      const wind=breeze*sin(angle),gust=breeze*(.66+.34*cos(angle));
      const trail=.012*stride+.146*pace+.042*up+.033*fall+.035*gust;
      const side=.065*wind+.011*sin(2.163*time)*breeze+.023*stride*sin(phase-.29)+.041*clamp(turn,-1,1);
      const rise=.018*gust+.068*pace+.025*up+.097*fall+.041*land;
      stream+=(trail-stream)*(1-Math.exp(-h*10));
      drift+=(side-drift)*(1-Math.exp(-h*8));
      lift+=(rise-lift)*(1-Math.exp(-h*13));
      const e=m.makeRotationFromQuaternion(skull.quaternion).elements,p=position.array;
      // Even a following wind sends a small cross-wave down the free cloth.
      // Keep it independent of walking cadence. In a sprint the cloth pulls
      // taut, so only the short ripple at the bias-cut tip remains.
      const flutter=actor?.inside?0:(.71+.45*breeze)*(1-.81*pace);
      const roll=3.31*time+.46*sin(1.397*time);
      for(let row=0;row<=rows;row++){
        const [head,free,cloth]=motion[row],start=row*(cols+1)*3,stop=start+(cols+1)*3;
        const ripple=(.007*breeze+.012*pace+.01*fall)*sin(6*time-5*cloth+.48*phase);
        const swell=sin(roll-1.96*cloth);
        const curl=sin(6.183*time-3.34*cloth+.65);
        const dx=free*(stream+ripple+.013*flutter*(.51+.49*swell));
        const dy=free*(lift+.011*stride*cos(phase*2-2*cloth)+.013*flutter*(.57*curl+swell));
        const dz=cloth*(drift+flutter*(.034*swell+.012*curl*free));
        for(let j=start;j<stop;j+=3){
          const x=src[j],y=src[j+1],z=src[j+2];
          p[j]=x+head*((e[0]-1)*x+e[4]*y+e[8]*z)-dx+cloth*z*drift*1.97;
          p[j+1]=y+head*(e[1]*x+(e[5]-1)*y+e[9]*z)+dy+free*drift*z*1.92;
          p[j+2]=z+head*(e[2]*x+e[6]*y+(e[10]-1)*z)+dz;
        }
      }
      // Central differences on this regular grid follow the moving folds
      // without accumulating triangle normals or allocating scratch vectors.
      const n=normal.array,rowPitch=3*(cols+1);
      for(let row=0,k=0;row<=rows;row++)for(let col=0;col<=cols;col++,k+=3){
        const l=col?k-3:k,r=col<cols?k+3:k,t=row?k-rowPitch:k,b=row<rows?k+rowPitch:k;
        const x=p[r]-p[l],y=p[r+1]-p[l+1],z=p[r+2]-p[l+2];
        const u=p[b]-p[t],v=p[b+1]-p[t+1],w=p[b+2]-p[t+2];
        const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x;
        const scale=1/Math.max(1e-10,sqrt(nx*nx+ny*ny+nz*nz));
        n[k]=nx*scale;n[k+1]=ny*scale;n[k+2]=nz*scale;
      }
      position.needsUpdate=normal.needsUpdate=true;
    };
    return panel;
  }
  const trousers=()=>cloth('trousers',0x292b34,'diffuseColor.rgb*=.95+.055*sin(q.x*330.);');
  function outfit(parent,i,w,hero=0,knitter=0){
    const hue=[0,0x642941,0x224644,0x344667,0x594131][knitter]||[0,0x10575a,0x202431,0x642941,0x44372f,0x373534][hero]||colors[i];
    const pattern=i+'-'+hero+'-'+knitter;
    const base=cloth('weave'+pattern,hero===5?0xddd4bb:hue,`
      float compression=1.-smoothstep(.02,.112,abs(q.y+.278));
      float gathers=sin(q.y*180.+q.x*38.+sin(72.*q.z))*.5+.5;
      diffuseColor.rgb*=.973+.02*sin(285.*q.y+6.*sin(24.*q.x))+.016*sin(260.*q.x-9.*q.y);
      diffuseColor.rgb+=vec3(.036,.034,.029)*compression*gathers;
      diffuseColor.rgb*=1.-.13*compression*pow(1.-gathers,2.);
    `);
    const jacket=cloth('tailored'+pattern,hue,hero===5?`
      vec2 ring=vec2(seam.x*71.,q.y*113.);
      ring.x+=.5*floor(ring.y);ring=fract(ring)-.5;
      float a=length(ring*vec2(1.,.794));
      float filterMail=smoothstep(.24,.71,max(fwidth(q.y*113.),fwidth(seam.x*71.)));
      diffuseColor.rgb=vec3(.126,.128,.13)+(.29+ring.y*.44)*(smoothstep(.23,.327,a)-smoothstep(.327,.408,a));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.216,.216,.217),filterMail);
    `:w?`
      float line=abs(q.z);float v=abs(q.y-.16);
      float filigree=sprig(fract(vec2(line*15.-.05,q.y*14.))-.5);
      float edge=1.-smoothstep(.001,.0026,abs(line-.024));
      float trim=(1.-smoothstep(.002,.005,abs(line-.015)))*.7;
      float front=smoothstep(.061,.089,q.x)*(1.-smoothstep(.055,.061,line))*smoothstep(.138,.157,q.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.624,.298),min(1.,(filigree+edge+trim)*front));
    `:`
      float placket=1.-smoothstep(.0007,.0028,abs(abs(q.z)-.0135));
      diffuseColor.rgb*=1.-placket*.2*smoothstep(.053,.1,q.x);
    `);
    const torso=loft('tailor'+w,w?[
      [.103,.095,.119],[.125,.098,.129],[.154,.095,.125],
      [.194,.093,.122],[.241,.103,.134],[.274,.111,.144,.009],[.298,.114,.147,.009],[.34,.106,.154,.005],
      [.372,.092,.158],[.397,.081,.184],[.414,.072,.173],[.431,.062,.149],[.458,.06,.091],[.463,.052,.055],[.463,.002,.002]
    ]:[
      [.031,.112,.14],[.049,.12,.154],[.086,.124,.155],[.111,.113,.154],[.136,.117,.161],[.169,.121,.152],[.202,.121,.153],[.263,.124,.163],[.314,.125,.185],[.354,.121,.195],[.399,.095,.211],[.418,.083,.199],[.433,.074,.168],[.45,.068,.135],[.463,.061,.083],[.46,.002,.002]
    ],.0032,50);
    put(parent,torso,jacket);
    const neck=put(parent,loft('neck'+w,[[.408,.067,.061],[.456,.063,.056],[.475,.054,.051],[.487,.047,.046],[.496,.046,.044],[.507,.045,.043,-.002],[.518,.044,.042,-.004],[.527,.044,.041,-.005],[.536,.043,.04,-.007],[.547,.042,.039,-.006],[.563,.043,.038,-.006],[.602,.046,.038]],0),exposed(i));
    neck.scale.z=w?.94:1.046;
    let gown;
    if(w){
      put(parent,loft('neckline',[[.419,.084,.128],[.452,.077,.098],[.464,.066,.063],[.481,.065,.059],[.484,.058,.054]],.0006),base);
      put(parent,loft('chain',[[.477,.066,.06],[.48,.066,.06]]),gold);
      pearl(parent,gold,.08,.448,0,.009,.015,.012);
      // Waistband, buckle and fine gathered skirt.
      const fabric=cloth('skirt'+pattern,hue,`
        float y=seam.y*.856;
        float swale=sin(seam.x*94.24+.62*cos(y*4.))*.5+.5;
        diffuseColor.rgb*=.79+.216*swale;
        diffuseColor.rgb+=vec3(.027,.029,.033)*swale*swale;
        float border=1.-smoothstep(.001,.0038,abs(y-.028));
        float vine=sprig(fract(vec2(seam.x*27.,y*12.))-.5);
        diffuseColor.rgb*=.958+.031*sin(42.*seam.x+2.*cos(12.*q.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.54,.23),min(1.,border+vine*(1.-smoothstep(.068,.101,y))));
      `);
      const model=reuse('skirtcut',()=>strip(80,40,(u,v)=>{
        const y=-.724+.856*v,k=1-v;
        const a=tau*u;
        const pleat=(.017*sin(a*15+.6*cos(y*4))+.009*sin(a*8+2*y)+.003*cos(23*a-y))*(.15+.85*k);
        const zz=.122+.082*ease(0,.18,k)+.057*k*k;
        return [(zz*.76+pleat)*cos(a)-.018*k,y+.009*sin(a*8)*k*k,(zz+pleat)*sin(a)];
      }));
      gown=put(parent,model.clone(),fabric);gown.userData.rest=model.attributes.position.array;
      put(parent,loft('waist',[[.114,.099,.131],[.119,.103,.135],[.158,.1,.131],[.164,.095,.125]],.0009),color(0x403537));
      for(const y of [.119,.157]){
        const rx=y>.14?.1:.104,rz=y>.14?.132:.136;
        put(parent,loft('gold'+y,[[y,rx,rz],[y+.003,rx+.0007,rz]]),gold);
      }
      for(let k=-3;k<=3;k++){
        const z=k*.021;
        pearl(parent,gold,.11-.025*(k/3)**2,.139,z,.006,k===0?.024:.013,k===0?.019:.009);
      }
      pearl(parent,color(0x752837),.119,.139,0,.005,.013,.011);
      for(let j=0;j<4;j++)pearl(parent,gold,.121-.016*((j-1)/2)**2,.314-.039*j,0,.006);
    }else{
      put(parent,loft('hip',[[-.125,.018,.067],[-.101,.085,.144],[-.04,.12,.168],[.01,.125,.17],[.041,.12,.159]],.0014),trousers());
      const trim=color(0x352a25);
      put(parent,loft('belt',[[.022,.128,.163],[.066,.126,.167]]),trim);
      pearl(parent,steel,.129,.043,0,.006,.021,.036);
      if(hero===2)put(parent,loft('cherkeskaCollar',[[.407,.103,.111],[.45,.086,.094],[.462,.083,.086],[.466,.075,.076]]),base);
      if(!hero)put(parent,loft('collar',[[.407,.103,.111],[.45,.086,.094],[.492,.071,.067]],0),base);
      if(hero!==5)for(let j=0;j<6;j++)pearl(parent,color(0xeee5d8),.129,.347-.052*j,.002,.005,.006,.006);
      if(!hero)for(const side of [-1,1]){
        const tab=put(parent,reuse('lapel'+side,()=>strip(5,8,(u,v)=>[
          .085+.045*v-.05*u,.482-.086*v-.031*u+.09*u*v,(.006+.062*u+.039*v-.011*v*u)*side
        ],side<0)),base);
        tab.renderOrder=2;
      }
    }
    return {gown,base};
  }
  // Tiny metalwork is baked into one indexed, vertex-coloured mesh on
  // each attachment point. A whole set of cartridge cases costs one draw.
  const alloy=reuse('hero-alloy',()=>Object.assign(soft(0xffffff,0x726555,44),{vertexColors:true}));
  function details(parent,key,draw){
    const geo=reuse('dresswork-'+key,()=>{
      const xyz=[],normal=[],rgb=[],tri=[];
      const add=(g,shade)=>{
        const offset=xyz.length/3,c=new T.Color(shade);
        xyz.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array);
        for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b);
        for(const i of g.index.array)tri.push(i+offset);
        g.dispose();
      };
      draw((shade,x,y,z,a,b=a,c=a)=>add(new T.SphereGeometry(1,10,7).scale(a,b,c).translate(x,y,z),shade),
        (shade,x,y,z,w,h,r,tilt=0)=>add(new T.CylinderGeometry(w,r,h,12).rotateX(tilt).translate(x,y,z),shade),
        (shade,r,points)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(t=>new T.Vector3(...t))),points.length*3,r,5),shade));
      const mesh=new T.BufferGeometry();
      for(const [name,a] of [['position',xyz],['normal',normal],['color',rgb]])mesh.setAttribute(name,new T.Float32BufferAttribute(a,3));
      mesh.setIndex(tri);return mesh;
    });
    return put(parent,geo,alloy);
  }
  function regalia(body,skull,limbs,hero){
    const ivory=0xeee8cd,silver=0xc7c4b8,bronze=0xbf8847,brass=0xe7bc70;
    if(hero===1||hero===3){
      const older=hero===3;
      const ring=older?silver:brass,stone=older?0x553536:0x187c79;
      details(body,'pendant'+hero,(bead,rod,wire)=>{
        for(const d of [-1,1]){
          wire(ring,.0025,[[.002,.457,.088*d],[.069,.409,.095*d],[.102,.352,.069*d],[.122,.312,.037*d],[.131,.29,0]]);
          if(older)wire(ring,.0021,[[.102,.352,.069*d],[.122,.338,.04*d],[.125,.337,0]]);
          for(let i=1;i<6;i++)bead(ring,.133-.0008*i*i,.292+.006*i,.0097*i*d,.004);
        }
        const k=older?.03:.022;
        bead(0x443230,.131,.28,0,.006,k*1.15,k);
        for(let i=0;i<16;i++){
          const a=tau*i/16;
          bead(ring,.138,.28+k*sin(a),k*cos(a),.0034,i%2?.004:.006,.004);
        }
        bead(bronze,.14,.28,0,.005,k*.79,k*.67);
        bead(stone,.145,.28,0,.005,k*.61,k*.51);
        for(let i=-1;i<=1;i++)bead(ring,.13,.269-k+.007*abs(i),i*.011,.003,.009,.004);
        if(older)for(let i=-5;i<=5;i++){
          const z=i*.021,x=.117-.04*(i/5)**2;
          bead(silver,x,.14,z,.006,.017,.0095);bead(0x5b3b35,x+.005,.14,z,.004,.009,.005);
        }
      });
    }
    if(hero===2||hero===4){
      const elder=hero===4;
      const collar=elder?0x2f2521:0xece3cc;
      put(body,loft('beshmet',[[.408,.096,.099],[.462,.078,.079],[.487,.072,.068],[.491,.061,.066]]),color(collar));
      if(elder){
        const pocket=put(body,reuse('watchPocket',()=>strip(14,4,(u,t)=>{
          const z=.052+.09*u;
          return [.136*sqrt(1-(z/.174)**2),.13+.074*t-.011*sin(u*PI)*(1-t),z];
        })),color(0x382923));
        rope(body,'pocket-rim',[[.132,.204,.05],[.117,.204,.095],[.084,.204,.14]],.0045,color(0x966737));
      }
      const leather=cloth('leather'+hero,elder?0x492f23:0x292329,'diffuseColor.rgb*=.80+.16*sin(q.y*402.);');
      put(body,loft('sash',[[.018,.131,.166],[.026,.133,.173],[.076,.133,.167],[.082,.128,.161]]),leather);
      details(body,'coat'+hero,(bead,rod,wire)=>{
        for(const d of [-1,1]){
          wire(elder?bronze:silver,.0027,[[.076,.487,d*.013],[.09,.441,d*.017],[.104,.402,d*.025],[.13,.328,d*.018],[.132,.25,d*.005],[.127,.086,d*.006]]);
          for(let j=0;j<6;j++){
            const z=d*(.044+.0185*j),x=.139-.049*((j+2)/7)**1.76,y=.299+.0035*j;
            if(!elder){
              rod(0x322b29,x,y,z,.009,.091,.009,-d*.067);
              rod(silver,x+.002,y+.042,z-d*.002,.0078,.03,.007,-d*.067);
              rod(0x574837,x+.002,y+.05,z-d*.003,.008,.004,.008);
              bead(ivory,x+.002,y+.058,z-d*.003,.008,.005,.008);
              bead(silver,x+.008,y+.014,z,.003,.004,.004);
            }
            const u=.021*j;
            bead(elder?bronze:silver,.137-.028*(j/5)**2,.049,d*u,.004,.009,.008);
          }
        }
        bead(silver,.139,.049,0,.009,.023,.034);
        bead(0x412d26,.148,.049,0,.005,.017,.027);
        bead(brass,.151,.049,0,.004,.01,.014);
        if(elder){
          wire(bronze,.0022,[[.133,.222,.01],[.136,.166,.034],[.131,.155,.069],[.119,.203,.097]]);
          bead(brass,.129,.327,.026,.007,.013,.012);
        }
      });
    }
    if(hero===4){
      const fur=cloth('astrakhan',0x413b36,`
        vec2 curls=vec2(seam.x*148.,q.y*227.);
        float r=length(fract(curls+vec2(.5*floor(curls.y),grain*.22))-.5);
        float coil=smoothstep(.076,.31,r)*(1.-smoothstep(.31,.55,r));
        diffuseColor.rgb*=.42+.88*grain+.54*coil+.26*sin(q.y*355.+sin(q.z*664.)*4.);`);
      const hat=reuse('papakha',()=>strip(152,31,(u,t)=>{
        const a=tau*u,lift=.003*sin(a*14)+.002*cos(27*a);
        const fuzz=.0025*sin(a*43+t*71)+.0017*sin(a*79-t*33);
        const k=(1+.063*sin(t*PI)-.29*ease(.79,.98,t))*(1-ease(.95,1,t));
        const y=.046+.129*t+.004*cos(a)+(lift+fuzz)*(.32+.68*ease(0,.15,t));
        return [-.01+k*(.119+fuzz)*cos(a),y,k*(.106+fuzz)*sin(a)];
      }));
      put(skull,hat,fur);
      const whiskers=cloth('silverhair',0x8d7968,`
        float strand=.44+.33*sin(q.z*2430.+sin(q.y*214.)*2.)+.2*sin(q.y*633.);
        diffuseColor.rgb*=.64+.45*grain+.37*strand;`);
      for(const d of [-1,1]){
        const tuft=pearl(skull,whiskers,.09,-.056,d*.014,.008,.006,.019);
        tuft.rotation.x=.34*d;
      }
    }
    if(hero===5){
      const inside=skull.children[0];
      inside.children[1].visible=false;
      inside.children[3].visible=false;
      inside.scale.x*=.96;
      inside.scale.z*=.94;
      const weave=cloth('felt-mask',0x282222,`
        float u=abs(q.z),v=q.y;
        float eye=length(vec2((u-.032)/.018,(v+.0004)/.011));
        float lip=length(vec2(u/.019,(v+.065)/.0078));
        if(q.x>.049&&(eye<1.||lip<1.))discard;
        float base=length(vec2(u-.034,(v+.001)*.85));
        float arc=sin(base*184.-2.48);
        float back=sin(174.*(v+.012*cos(q.z*62.)));
        float chevron=sin(165.*(v-.64*u)+.57);
        float front=smoothstep(.016,.056,q.x);
        float mark=mix(chevron,arc,smoothstep(-.089,-.062,v));
        mark=mix(mark,chevron,smoothstep(.058,.084,v));
        mark=mix(back,mark,front);
        float trim=smoothstep(-.15,.062,mark+.29*(grain-.5));
        trim*=smoothstep(1.03,1.48,eye)*smoothstep(1.32,2.15,lip);
        trim*=1.-smoothstep(.061,.104,q.x)*smoothstep(-.061,-.055,v)*(1.-smoothstep(-.022,-.012,v))*(1.-smoothstep(.013,.025,u));
        diffuseColor.rgb=mix(vec3(.126,.112,.092),vec3(.856,.787,.618),trim);
        diffuseColor.rgb*=.819+.316*grain+.048*sin(1440.*v+cos(q.z*1460.));`);
      const mask=loft('mask',[[-.169,.062,.071,-.003],[-.141,.066,.072],[-.11,.082,.071,.01],
        [-.086,.095,.076,.006],[-.067,.10,.081],[-.041,.112,.083],[-.019,.121,.088,-.014],
        [.001,.117,.088,-.015],[.027,.119,.09,-.014],[.047,.117,.087,-.011],[.069,.11,.084,-.014],[.098,.084,.072,-.008],
        [.117,.066,.053,-.011],[.131,.028,.027,-.012],[.133,.001,.001,-.012]],.0012,72);
      put(skull,mask,weave);
      const bib=cloth('feltbib',0x373332,`
        float band=smoothstep(-.16,.17,cos((q.y-abs(q.z)*.77)*136.+.12*grain));
        diffuseColor.rgb=mix(vec3(.139,.119,.1),vec3(.863,.784,.6),band)*(.82+.323*grain);`);
      put(body,reuse('chest',()=>strip(34,22,(u,t)=>{
        const z=(u-.5)*(.133+.061*sin(t*PI)-.025*t),y=.226+.263*t+.067*abs(2*u-1)*(1-t);
        const front=.133-.034*ease(.32,.43,y)-.024*ease(.426,.49,y);
        return [front*sqrt(1-(z/.164)**2)+.002*sin(z*176+y*24),y,z];
      })),bib);
      for(const l of limbs)l.palm.material=cloth('gloves',0xc48a2e,'diffuseColor.rgb*=.88+.15*grain;');
    }
  }
  // Split below the sash. Animate each half from its own hip. Keep the
  // front opening clear on long strides and during the high dance step.
  function coatSkirt(body,limbs,hero){
    const wool=cloth('coat-skirt'+hero,hero===2?0x202431:0x44372f,`
      float edge=min(seam.x,1.-seam.x);
      float hem=min(edge*1.1,seam.y*.345);
      diffuseColor.rgb*=.87+.081*sin(138.*seam.x+.7*sin(q.y*17.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.39,.35),1.-smoothstep(.0006,.0023,abs(hem-.009)));`);
    const rest=reuse('hem'+hero,()=>strip(64,13,(u,v)=>{
      const k=1-v,theta=.022+.36*k*k+u*(tau-.044-.72*k*k);
      const depth=.131+.05*k+.009*sin(13*theta)*k;
      return [depth*cos(theta),.04-k*(hero===2?.346:.224)+.023*k*cos(theta),(.17+.065*k)*sin(theta)];
    }));
    const o=put(body,rest.clone(),wool),p=o.geometry.attributes.position,r=rest.attributes.position;
    o.frustumCulled=false;
    return {o,move(){
      for(let i=0;i<p.count;i++){
        const x=r.getX(i),y=r.getY(i),z=r.getZ(i),d=z>0?1:0;
        const a=limbs[d].thigh.rotation.z,b=limbs[1-d].thigh.rotation.z;
        const lift=clamp((.02-y)/.27);
        const lead=clamp((a*.96+b*.04)*Math.sign(x),0,1.48)*lift;
        const spread=Math.max(0,-Math.sign(z)*limbs[d].thigh.rotation.x);
        p.setXYZ(i,x-y*sin(lead)*Math.sign(x),y+.68*abs(y)*(1-cos(lead)),z-y*Math.min(.44,spread)*Math.sign(z));
      }
      p.needsUpdate=true;
    }};
  }
  function swimKit(body,i,w){
    const navy=color(w?0x143e51:0x182b48),trim=color(0x5dc4be);
    const base=w?navy:color(tone[i]);
    put(body,loft('swim-torso'+w,[[-.093,.101,.153],[.031,.125,.17],[.164,.121,.163],[.30,.14,.19],[.369,.132,.209],[.406,.105,.179],[.455,.072,.089],[.54,.064,.071]]),base);
    put(body,loft('swim-belt',[[-.1,.132,.175],[.063,.132,.176],[.086,.126,.168]]),navy);
    put(body,loft('swim-stripe',[[.051,.133,.178],[.072,.131,.171]]),trim);
    if(w){
      const tunic=put(body,loft('swim-tunic',[[-.281,.193,.247],[-.143,.171,.224],[.062,.137,.188],[.187,.137,.175]]),navy);
      const border=put(body,loft('swim-hem',[[-.284,.195,.25],[-.264,.196,.249]]),trim);
      // Gather the hem over the lap on the spa bench. Both trouser legs stay fully covered.
      const lap=pearl(body,navy,.159,-.013,0,.238,.112,.201);
      lap.visible=false;
      return {base,seatCloth(seated){
        lap.visible=seated;
        tunic.scale.y=border.scale.y=seated?.42:1;
        tunic.position.y=border.position.y=seated?.036:0;
      }};
    }
    return {base};
  }
  // Unit directions in the torso frame: chest, head, outside. Each row
  // describes upper arm and forearm. Interpolate through the closing frame.
  const breast=[
    [.04,1,-.19,  .02,1,-.32], [.06,1,.15,  .14,1,.27],
    [.1,.81,.72,  .44,.64,.73], [.21,.19,1,  .85,.42,.25],
    [.38,-.28,.74, .6,.51,-.88], [.66,.24,.34, -.22,.83,-.92],
    [.37,.93,-.1, -.28,1,-.48], [.08,1,-.24, -.05,1,-.33],
    [.03,1,-.24,  0,1,-.33],  [.03,1,-.22,  0,1,-.33]
  ];
  const crawl=[
    [.06,1,-.08,  .15,1,-.08], [.15,1,.18,  .47,.9,.08],
    [.35,.77,.49, .96,.19,-.2], [.67,.24,.53, .88,-.5,-.42],
    [.69,-.49,.38, .37,-.94,-.36], [.15,-1,.14, -.06,-1,-.1],
    [-.51,-.81,.39, .26,-.95,.08], [-.79,-.36,.72, .65,-.61,.24],
    [-.64,.39,.8, .95,.21,.09], [-.36,.88,.46, .68,.81,-.48],
    [-.08,1,.2, .44,1,-.27], [.02,1,.02, .26,1,-.11]
  ];
  const down=new T.Vector3(0,-1,0),sideAxis=new T.Vector3(),upper=new T.Vector3(),lower=new T.Vector3();
  const reachQ=new T.Quaternion(),jointQ=new T.Quaternion(),armQ=new T.Quaternion(),elbowQ=new T.Quaternion();
  function sampleArm(keys,t,out,k,d){
    const n=keys.length,x=t*n,i=Math.floor(x),u=x-i;
    const a=keys[(i+n-1)%n],b=keys[i%n],c=keys[(i+1)%n],e=keys[(i+2)%n];
    for(let j=k;j<k+3;j++){
      const tangent=(c[j]-a[j])*.5,end=(e[j]-b[j])*.5,delta=c[j]-b[j];
      out.setComponent(j-k,(j===k+2?d:1)*(b[j]+u*(tangent+u*(3*delta-2*tangent-end+u*(tangent+end-2*delta)))));
    }
    out.normalize();
  }
  function armPath(keys,t,d,weight){
    if(!weight)return;
    sampleArm(keys,t,upper,0,d);sampleArm(keys,t,lower,3,d);
    // Rotate via the outside of the shoulder. A straight-down to
    // straight-up quaternion has an unstable axis at full extension.
    sideAxis.set(0,0,d);
    reachQ.setFromUnitVectors(sideAxis,upper).multiply(jointQ.setFromUnitVectors(down,sideAxis));
    armQ.slerp(reachQ,weight);
    lower.applyQuaternion(reachQ.invert());
    elbowQ.slerp(jointQ.setFromUnitVectors(down,lower),weight);
  }
  const swimEuler=new T.Euler();
  function person(i=0,family=0,hero=0,knitter=0,swim=false){
    const who=window.KubachiHeroes?.[hero];
    if(who){i=who.look;family=who.profile}
    i=clamp(i|0,0,5);family=clamp(family|0,0,5);
    const w=[0,1,3].includes(i),root=new T.Group(),body=newGroup(root);
    root.userData.passengerRig=true;
    root.scale.setScalar(who?.height??(w?.987:1.058));
    if(swim)hero=0;
    const {gown,base,seatCloth}=swim?swimKit(body,i,w):outfit(body,i,w,hero,knitter),face=head(body,i,family,hero),skull=face.root;
    if(knitter){
      if(!hero)face.expression.traits=knitter===3?new T.Vector4(.74,.96,.39,-.63):
        new T.Vector4(knitter===2?-.32:.36,.97,knitter===2?-.53:.68,.26);
      if(knitter===3)skull.scale.set(1.01,.953,1.014);
      if(knitter===4)skull.scale.set(.966,1.021,.962);
      body.scale.x=1.09;
      if(knitter===3)root.scale.setScalar(.973);
    }
    skull.position.set(w?.004:.013,w?.619:hero===2?.631:hero===4?.624:.611,0);skull.scale.setScalar(w?.966:1.015);
    const scarf=w?wrap(body,i,skull,hero,knitter):null;
    const pants=swim?(w?base:color(tone[i])):trousers();
    const limbs=[-1,1].map(d=>{
      const arm=newGroup(body);arm.position.set(0,.377,(w?.166:.194)*d);
      const hand=newGroup(arm);hand.position.y=-.286;
      const wrist=newGroup(hand);wrist.position.y=-.244;
      // The underarm gusset stays beneath the shoulder as the sleeve rotates.
      pearl(arm,base,0,-.019,-.041*d,.063,.049,.05);
      // Single sleeve from cuff to shoulder. Bend intermediate rings in
      // the bisector plane so no hard cut opens at the elbow or shoulder.
      const shape=loft('sleeve',[
        [-.534,.035,.033],[-.512,.039,.036],[-.498,.039,.037],[-.482,.047,.045],[-.474,.044,.042],
        [-.449,.05,.045],[-.431,.047,.044],[-.403,.05,.046],[-.381,.052,.047],[-.347,.056,.052],
        [-.322,.054,.05],[-.304,.055,.052],[-.297,.052,.049],[-.287,.055,.052],[-.274,.053,.051],
        [-.25,.057,.054],[-.222,.058,.054],[-.205,.057,.056],[-.192,.062,.056],[-.185,.059,.057],
        [-.14,.064,.058],[-.074,.07,.061],[-.017,.073,.067],[.011,.066,.06],[.024,.054,.051],[.033,.041,.036],[.036,.018,.016],[.037,.001,.001]
      ],.0023,24);
      const sleeve=put(arm,shape.clone(),base);
      const rest=shape.attributes.position,source=shape.attributes.normal;
      const {position:pos,normal:nrm}=sleeve.geometry.attributes;
      const turn=new T.Quaternion(),rot=new T.Quaternion(),down=new T.Vector3(0,-1,0);
      const point=new T.Vector3(),center=new T.Vector3(),bend=new T.Vector3();
      // Blend the top of the sleeve into the sloping shoulder seam, keeping
      // the attachment fixed to the torso as the arm swings beneath it.
      const anchor=new T.Vector3(),toArm=new T.Quaternion();
      const rowAngles=Array.from({length:28},(_,j)=>{
        const y=rest.getY(j*25);
        return [y,ease(-.216,-.354,y)];
      });
      function tailor(){
        toArm.copy(arm.quaternion).invert();
        turn.setFromUnitVectors(down,bend.copy(down).applyQuaternion(hand.quaternion));
        for(let j=0;j<rowAngles.length;j++){
          const [y,weight]=rowAngles[j];
          rot.identity().slerp(turn,weight);
          center.set(0,y+.286,0);
          if(y<-.286)center.applyQuaternion(turn);
          center.y-=.286;
          const size=w?.915:.968;
          for(let v=j*25;v<j*25+25;v++){
            point.set(rest.getX(v)*size,0,rest.getZ(v)*size).applyQuaternion(rot).add(center);
            if(y>-.074){
              const seam=ease(-.074,.037,y),inside=clamp(.5-rest.getZ(v)*d*7.6);
              const follow=clamp(seam*(.68+.32*inside))*(1.-.61*ease(.7,1.8,abs(arm.rotation.x)));
              const lift=(w?.025:.032)*seam;
              anchor.set(rest.getX(v)*size,y+lift*(inside+.21),rest.getZ(v)*size-d*lift*1.73).applyQuaternion(toArm);
              point.lerp(anchor,follow);
            }
            pos.setXYZ(v,point.x,point.y,point.z);
            point.fromBufferAttribute(source,v).applyQuaternion(rot);
            nrm.setXYZ(v,point.x,point.y,point.z);
          }
        }
        pos.needsUpdate=nrm.needsUpdate=true;
      }
      put(hand,loft('cuff',[[ -.246,.039,.037],[-.219,.041,.04]],.0008),w?color(0x433937):base);
      if(w)put(hand,loft('lace',[[-.244,.04,.039],[-.239,.04,.04]]),gold);
      pearl(hand,w?gold:color(0xe1e1db),.023,-.228,d*.032,.005);
      const palm=hands.create(wrist,i,d);
      // Find contact points once on the actual open and curled hand meshes.
      // Mirroring into the other hand happens after the morphs, at the wrist.
      const probes=w&&reuse('hand-contact',()=>{
        const g=palm.geometry,vertices=new Set();
        for(const shape of [g.attributes.position,...g.morphAttributes.position]){
          for(const direction of ['getX','getY','getZ']){
            let best=0;
            for(let j=1;j<shape.count;j++)if(shape[direction](j)<shape[direction](best))best=j;
            vertices.add(best);
          }
        }
        return Array.from(vertices);
      });
      const reach=new T.Matrix4(),sample=new T.Vector3(),delta=new T.Vector3();
      function clearDress(stride,pace){
        arm.updateMatrix();hand.updateMatrix();wrist.updateMatrix();palm.updateMatrix();
        reach.multiplyMatrices(arm.matrix,hand.matrix).multiply(wrist.matrix).multiply(palm.matrix);
        const weights=palm.morphTargetInfluences,rest=palm.geometry.attributes.position;
        const shapes=palm.geometry.morphAttributes.position;
        const base=1-weights[0]-weights[1]-weights[2];
        let room=0;
        for(const index of probes){
          sample.fromBufferAttribute(rest,index).multiplyScalar(base);
          for(let f=0;f<3;f++)if(weights[f])sample.addScaledVector(delta.fromBufferAttribute(shapes[f],index),weights[f]);
          sample.applyMatrix4(reach);
          const {x,y,z}=sample;
          const across=.147+.065*stride+.14*pace;
          const width=.136+(.092+.006*stride)*ease(.102,-.048,y);
          const depth=ease(across+.132,across-.023,abs(x));
          room=Math.max(room,(width*depth-d*z)/Math.max(.263,arm.position.y-y));
        }
        // Rotate about the shoulder before fitting the sleeve. Beyond the
        // forward edge of the moving skirt the forearm is free to swing in.
        arm.rotation.x-=d*clamp(room,0,.222);
      }
      const thigh=newGroup(body);thigh.position.set(0,0,d*(w?.091:.084));
      const shin=newGroup(thigh);shin.position.y=-.406;
      const foot=newGroup(shin);foot.position.y=-.409;
      const leg=put(thigh,loft('leg',[
        [-.442,.039,.039],[-.414,.064,.06],[-.394,.065,.06],[-.34,.064,.061],[-.291,.073,.064],[-.18,.088,.076],[-.11,.103,.083],[-.044,.111,.088],[.002,.101,.081],[.023,.087,.068],[.031,.003,.002]
      ],.002),pants);
      if(w&&!swim)leg.visible=false;
      if(swim&&!w){
        put(thigh,loft('swim-trunks',[[-.306,.092,.084],[-.187,.106,.091],[-.042,.125,.103],[.053,.107,.084]]),color(0x182b48));
        put(thigh,loft('swim-leg-band',[[-.303,.094,.086],[-.279,.097,.088]]),color(0x5dc4be));
      }
      const boot=put(shin,loft('trouser',[
        [-.424,.06,.05],[-.405,.064,.054],[-.395,.063,.05],[-.379,.068,.056],[-.37,.061,.056],
        [-.324,.057,.053],[-.225,.061,.055,-.006],[-.154,.073,.061,-.013],[-.109,.07,.064,-.012],[-.068,.065,.06,-.009],[-.039,.07,.065,-.005],[0,.062,.059],[.029,.05,.048],[.052,.001,.001]
      ],.0024),pants);
      if(w&&!swim){
        boot.scale.set(.73,.505,.72);boot.position.y=-.204;
      }
      if(hero===2||hero===5){
        put(shin,loft('bootleg',[[-.414,.071,.066],[-.38,.076,.071],[-.37,.069,.069],[-.32,.08,.077],[-.172,.091,.079,-.009],[-.131,.092,.082,-.009]],.002),color(0x242021));
        put(shin,loft('boot-edge',[[-.145,.094,.083,-.009],[-.124,.094,.084,-.009]]),color(0x392b29));
      }
      const shoe=hero===2||hero===5?color(0x242021):hero===3?color(0x201d25):w?color(0x362628):color(0x372e2c);
      put(foot,loft('sole',[
        [-.086,.116,.044,.052],[-.083,.131,.05,.058],[-.068,.135,.052,.058],[-.063,.134,.05,.058]
      ],.0004),color(0x1a1717));
      put(foot,loft('oxford',[
        [-.065,.132,.05,.058],[-.046,.129,.049,.057],[-.029,.119,.046,.049],[-.018,.09,.045,.028],[.007,.073,.042,.011],[.025,.055,.039,0],[.035,.031,.025,-.007]
      ],.0003),shoe);
      if(!w)for(let j=0;j<4;j++)rope(foot,'lace'+j,[[.063+j*.013,.002-j*.006,-.026],[.075+j*.013,.01-j*.007,0],[.071+j*.013,.002-j*.006,.026]],.0019,color(0x181519));
      else pearl(foot,gold,.112,-.012,0,.007,.004,.018);
      if(swim){
        foot.clear();pearl(foot,pants,.049,-.038,0,.117,.048,.045);
      }
      return {d,arm,hand,wrist,palm,thigh,shin,foot,sleeve,tailor,clearDress};
    });
    const hem=hero===2||hero===4?coatSkirt(body,limbs,hero):null;
    if(who)regalia(body,skull,limbs,hero);
    if(hero===3){
      body.scale.set(1.088,1,1.096);
      skull.scale.set(.918,.966,.893);
      for(const limb of limbs)limb.arm.position.z+=limb.d*.006;
    }
    if(hero===4)body.scale.set(1.093,1,1.034);
    let time=i*.87+family*1.361,phase=0,stride=0,pace=0;
    let moving=0,fast=0,waterFrame=-10;
    function swimPose(speed,t,level,blend){
      const elapsed=time-waterFrame;waterFrame=time;
      const rate=1-Math.exp(-9*elapsed),v=abs(speed||0);
      moving+=(ease(.06,.54,v)-moving)*rate;
      fast+=(ease(1.55,1.96,v)-fast)*rate;
      const mix=ease(0,1,blend),slow=moving*(1-fast),quick=moving*fast,idle=1-moving;
      // The network clock wraps every 30 seconds. Whole cycles avoid a
      // discontinuity and keep an observer's strokes in phase with the swimmer.
      const b=(t*17/30)%1,c=(t*25/30)%1,r=t*tau*19/30;
      const inhale=ease(.17,.41,b)*ease(.64,.43,b);
      const breath=ease(.42,.62,c)*ease(.85,.68,c);
      const gather=ease(.31,.58,b)*ease(.78,.58,b),whip=ease(.53,.66,b)*ease(.82,.66,b);
      const roll=quick*.47*cos(tau*(c-.22));
      const dip=(.19+.034*sin(r))*idle+(1.4-.39*inhale)*slow+(1.43-.08*breath)*quick;
      const shoulder=idle*(-.119+.025*sin(r))+slow*(-.061+.092*inhale)+quick*(-.054+.018*breath);
      const hip=(level+shoulder)/root.scale.x-.375*cos(dip);
      body.position.y+=(hip-body.position.y)*mix;
      body.position.x*=1-mix;body.position.z*=1-mix;
      body.rotation.set(roll*mix,0,-dip*mix);
      skull.rotation.set(0,-quick*.92*breath,(idle*.23+slow*(.23+.52*inhale)+quick*(.16+.12*breath))*mix);
      for(const {arm,hand,wrist,d,thigh,shin,foot,tailor} of limbs){
        // Scull in place, sweep both arms on breaststroke, or catch
        // half a cycle apart in crawl with a high-elbow recovery.
        armQ.setFromEuler(swimEuler.set(-d*(1.15+.26*sin(r)),0,.31+.21*cos(r)));
        elbowQ.setFromEuler(swimEuler.set(0,d*.43,.87+.27*sin(r+.63)));
        armPath(breast,b,d,moving);
        armPath(crawl,(c+(d<0?.5:0))%1,d,fast);
        arm.quaternion.slerp(armQ,mix);hand.quaternion.slerp(elbowQ,mix);
        wrist.quaternion.slerp(jointQ.setFromEuler(swimEuler.set(.09*d,0,-.1-.13*slow*inhale)),mix);
        tailor();
        const beat=c*tau*3+(d<0?PI:0),kick=r+(d<0?PI:0);
        const spread=idle*(.23+.13*sin(kick))+slow*(.04+.38*gather+.24*whip)+quick*.05;
        const flex=idle*(.68+.31*cos(kick))+slow*(.05+.64*gather)+quick*(.04+.205*sin(beat));
        const knee=idle*(1+.39*sin(kick))+slow*(.04+1.67*gather)+quick*(.19+.17*sin(beat-.95));
        thigh.scale.setScalar(1);foot.scale.setScalar(1);
        thigh.quaternion.slerp(jointQ.setFromEuler(swimEuler.set(-d*spread,d*.2*whip*slow,flex)),mix);
        shin.quaternion.slerp(jointQ.setFromEuler(swimEuler.set(-d*.21*whip*slow,0,-knee)),mix);
        const ankle=-.32*idle+slow*(-1.04+.99*gather)-quick*(.97+.11*cos(beat));
        foot.quaternion.slerp(jointQ.setFromEuler(swimEuler.set(0,-d*(.07+.64*gather*slow),ankle)),mix);
      }
      hem?.move();
      if(gown)drape(r,.12,0,0,false,Math.min(.077,elapsed));
    }
    let springing=false,lead=1;
    function animate(dt,speed=0,action='',clock=0,actor){
      seatCloth?.(!!actor?.sitting);
      time+=dt;
      // The world controller owns height. These weights only move the
      // skeleton relative to the feet, including anticipation and recovery.
      const pose=actor?.jumpPose;
      const crouch=pose?.crouch??0,land=pose?.land??0;
      const up=pose?.up??(action==='jump'&&!actor?.jumpPose?1:0),fall=pose?.fall??0;
      const jump=clamp(up+fall),compress=clamp(crouch+land);
      const active=clamp(jump+compress),step=1-active;
      speed=abs(speed);
      stride+=(clamp(speed/.93)-stride)*Math.min(1,dt*13);
      pace+=(ease(1.96,5.95,speed)-pace)*Math.min(1,dt*9);
      // Sample retargeted FK tracks by distance. Blend joint directions, then
      // solve the ankles in this costume's proportions at the ground plane.
      const cadence=clamp(speed/1.32,.54,1.53)*(1-pace)+(clamp(speed/3.66,1.18,1.86)+.43*ease(6.1,12.2,speed))*pace;
      phase=(phase+dt*tau*(speed>0?cadence:.69)*(1-.88*jump))%tau;
      const [walk,run]=window.KubachiGait,u=phase*walk.length/tau;
      const a=Math.floor(u),b=(a+1)%walk.length,f=u-a;
      const at=k=>.0001*((1-pace)*(walk[a][k]*(1-f)+walk[b][k]*f)+pace*(run[a][k]*(1-f)+run[b][k]*f));
      if(active>0&&!springing)lead=stride>.4&&at(9)>at(17)?-1:1;
      springing=active>0;
      const walkWeight=stride*step,turn=cos(phase)*walkWeight;
      const incline=w?.007-at(2)*(.119+.052*pace)*walkWeight:-.012-.37*at(2)*walkWeight;
      const bend=actor?.rpWrench ? .59-.045*sin(time*6):actor?.drawing?.bend||0;
      const tilt=incline-bend-(hero===3?.029:hero===4?.023:0)*step-.168*crouch-.047*up-.019*fall-.184*land;
      const yaw=-at(3)*(.59-.12*pace)*walkWeight-.109*lead*up+.047*lead*fall;
      const drop=.131*crouch+.139*land+(actor?.rpWrench ? .047 : actor?.drawing?.crouch||0);
      body.position.set(-.048*compress,.896+.003*sin(time*2.2)+walkWeight*(.76*at(0)-.025-.02*pace)-drop,
        (w?.526:.69)*(at(1)-.02+.04*pace)*walkWeight);
      body.rotation.set(clamp(-at(4)*.23,-.066,.066)*walkWeight+.029*lead*up,yaw,tilt);
      skull.rotation.set(.012*sin(time*1.39)-.67*body.rotation.x,-.73*yaw+(.113*sin(time*.82)+(hero===2?.018:0))*(1-stride)*step,
        (w?.027:0)-.84*tilt-.452*bend-.146*(actor?.drawing?.reach||0)+.009*cos(phase*2)*walkWeight+.052*up-.055*fall-.064*land);
      const beat=time%(3.97+.19*i+.061*family)-2.11;
      const blink=beat<0?ease(-.063,0,beat):1-ease(.013,.14,beat);
      // Brief fixations and a quick saccade. Gaze leads the head on a turn.
      const saccade=Math.tanh(8*sin(time*1.56+.93*i));
      face.expression.gx=(.049*saccade+.035*sin(time*.92))*(1-stride)+.04*turn;
      face.expression.gy=.024*cos(time*1.31)-.016*pace;
      face.expression.blink=blink;
      face.expression.smile=(who?[0,.26,.38,.41,.1,.3][hero]:[.18,-.23,-.08,.16,-.29,-.02][i])+.34*sin(time*(1.19+i*.068))*(1-.6*pace)-.22*profiles[family].x;
      face.iris.position.x=-.0038*blink;
      face.iris.visible=blink<.92;
      scarf?.userData.wind(dt,time,pace,phase,stride,actor,up,fall,land);
      for(const {d,arm,hand,wrist,palm,thigh,shin,foot,tailor,clearDress} of limbs){
        const j=d<0?5:13,idle=.038*sin(time*1.77+d),relax=1-stride;
        const front=d===lead;
        arm.position.y=(w?.369:.375)+d*.005*turn+.003*cos(2.4*time)+.013*up-.006*land;
        const outward=clamp(-d*at(j+1)*(w?.597:.69),w?.168+.034*pace:.16,w?.304:.368);
        const sweep=(w?.736:.82)*at(j)-incline;
        arm.rotation.set(-d*(((w?.143:.162)+idle*.29)*relax*step+outward*walkWeight+
          .246*crouch+(front?.322:.436)*up+.769*fall+.316*land),.05*d,
          (-.105+idle)*relax*step+sweep*walkWeight-.744*crouch+(front?-.676:.864)*up+
          (front?.218:-.142)*fall+.272*land);
        const fold=clamp(at(j+2)-at(j),.14,1.71);
        const elbow=.066+walkWeight*clamp(outward+d*at(j+3)*.5,-.16,.26);
        hand.rotation.set(d*(w?Math.min(.042,elbow):elbow),0,
          (w?.236:.263)*relax*step+fold*walkWeight+.431*crouch+(front?.612:1.027)*up+.319*fall+.623*land);
        wrist.rotation.set(.029*d,(.02+.21*pace)*d+.092*turn*d,-.014-.148*pace+idle-.039*up+.07*fall);
        if(action==='wave'&&d===1){arm.rotation.x=-1.76;hand.rotation.x=-1.24+sin(time*8)*.37}
        if(actor?.argument){
          const {active,beat,shove,settled}=actor.argument;
          const push=Math.max(0,shove),guard=Math.max(0,-shove);
          const stress=active?(settled?.31:.77):.16;
          const flick=stress*(.62+.35*sin(beat*6+d*.95));
          arm.rotation.z+=flick*.88*(1-push)+push*1.51+guard*.57;
          arm.rotation.x-=d*(flick*.41*(1-push)+.13*guard);
          hand.rotation.z+=flick*.85*(1-push)+guard*.74;
          wrist.rotation.y+=d*flick*.96;
          if(d===1){
            body.rotation.z-=.22*push-.21*guard;
            skull.rotation.z+=.055*stress*sin(beat*7);
          }
        }
        hands.pose(palm,dt,time,phase,pace,stride,action);
        if(w&&!(action==='wave'&&d===1))clearDress(stride,pace);
        tailor();
        // Solve a two-link leg to keep the loaded foot at floor height.
        const toe=clamp(at(j+6)*.72,-1.17,.35)*walkWeight-(front?.259:.598)*up-(front?.071:.226)*fall;
        const ankleX=at(j+4)*.84*walkWeight+.026*d*relax*step+.048*compress+
          (front?.178:-.224)*up+(front?.128:-.11)*fall+(front?.081:-.081)*compress;
        const ankleY=Math.max(.087+at(j+5)*.8*walkWeight,.087*cos(toe)-.178*sin(toe))+
          (front?.147:.057)*up+(front?.016:.048)*fall;
        const drop=body.position.y-ankleY;
        const reach=Math.hypot(ankleX,drop);
        const length=clamp(reach,.23,.8147);
        const stretch=clamp(reach/length,1,1.046);
        thigh.scale.setScalar(stretch);foot.scale.setScalar(1/stretch);
        const knee=Math.acos(clamp((length*length-.406*.406-.409*.409)/(2*.406*.409),-1,1));
        const side=clamp(at(j+7)+d*.089,-.049,.049)*walkWeight-.047*d*jump;
        thigh.rotation.set(side-body.rotation.x,-yaw,Math.atan2(ankleX,drop)+knee*.502-tilt);
        shin.rotation.set(0,0,-knee);
        foot.rotation.set(-side,-.09*d,-thigh.rotation.z+knee-tilt+toe);
      }
      if(actor?.sitting){
        // Pelvis follows the 50 cm chair, knees under the tabletop. The
        // rig faces +X. Turn the head slightly towards the other guests.
        const scale=root.scale.x,lean=.076+.036*sin(time*1.6)+(actor.knit?.lean||0);
        body.position.set(0,.59/scale,0);body.rotation.set(0,0,-lean);
        skull.rotation.set(.018*sin(time*2),.178*sin(time*.93+i),.045+.04*sin(time*2.1));
        const sip=actor.sip||0;
        if(sip){skull.rotation.y*=1-sip;skull.rotation.z-=.094*sip}
        for(const {d,arm,hand,wrist,thigh,shin,foot,tailor} of limbs){
          thigh.rotation.set(-.064*d,0,1.39+lean);shin.rotation.set(0,0,-1.44);
          foot.rotation.set(0,-.08*d,.05);
          arm.rotation.set(-.12*d,0,.5+lean+.04*sin(time*2+d));
          hand.rotation.set(0,.12*d,1.56+.092*sin(time*1.35+d));
          wrist.rotation.set(0,.31*d,-.49);
          if(d===1&&sip){
            const reach=(.37-.191*sip)/scale,rise=(.894+.24*sip+.043*sin(PI*sip)-.59)/scale-arm.position.y;
            const bend=Math.acos(clamp((reach*reach+rise*rise-.286**2-.244**2)/(.572*.244),-1,1));
            const upper=Math.atan2(reach,-rise)-Math.atan2(.244*sin(bend),.286+.244*cos(bend));
            arm.rotation.set(.084*sip,0,upper+lean);
            hand.rotation.set(.13*sip,0,bend);
            wrist.rotation.set(0,.35+.48*sip,1.58-upper-bend-.86*sip);
          }
          tailor();
        }
        if(gown){
          const attr=gown.geometry.attributes.position,rest=gown.userData.rest;
          for(let j=0;j<attr.count;j++){
            const x=rest[3*j],y=rest[3*j+1],z=rest[3*j+2],fold=ease(.09,-.105,y);
            const front=ease(-.104,.1,x);
            attr.setXYZ(j,x+(.348*front+.048)*fold,Math.max(-.514,y*.73)+.101*fold*front,z);
          }
          attr.needsUpdate=true;
        }
        hem?.move();return;
      }
      hem?.move();
      // The hips follow the torso, the lower cloth hangs with gravity.
      // Wrap the front over both knees and gather the hem above the shoes.
      if(bend>0&&(hem||gown)){
        const mesh=gown||hem.o,pos=mesh.geometry.attributes.position;
        const base=gown?mesh.userData.rest:null;
        const knee=.405*sin(limbs[0].thigh.rotation.z+tilt);
        for(let i=0;i<pos.count;i++){
          const x=base?base[3*i]:pos.getX(i),y=base?base[3*i+1]:pos.getY(i);
          const z=base?base[3*i+2]:pos.getZ(i),wrap=ease(.008,-.219,y);
          const fold=ease(-.009,-.374,y),front=ease(-.145,.156,x);
          const dx=x+(gown?(knee+.029)*front*fold*(1-.68*ease(-.41,-.82,y)):0);
          const dy=y+(gown?drop*ease(-.132,-.844,y):0);
          const a=bend*wrap;
          pos.setXYZ(i,dx*cos(a)-dy*sin(a),dx*sin(a)+dy*cos(a),z);
        }
        pos.needsUpdate=true;return;
      }
      if(gown){
        if(lastDance>=0){lastDance=-1;falloff.fill(0)}
        drape(phase,stride*(1-.87*active),pace*(1-.86*active),.844*up+.271*fall+.493*compress,false,dt);
      }
    }
    // At each height wrap the skirt around both thigh and shin segments. One
    // continuous panel spans the knees, so a long step cannot split the dress.
    const drapeMid=new Float32Array(41),drapeWidth=new Float32Array(41),drapeY=new Float32Array(41);
    const heelMatrix=new T.Matrix4(),heels=[new T.Vector3(),new T.Vector3()],toes=[new T.Vector3(),new T.Vector3()];
    // Keep a history of each row and each local contact. Catch up quickly
    // when the leg pushes out, relax the weave gradually when the foot lifts.
    const falloff=gown?new Float32Array(81*27):null;
    const breadth=gown?new Float32Array(41):null,offset=gown?new Float32Array(41):null;
    // Use tibia axes in the pelvis frame. The 2D gait approximation loses
    // the lateral component on a crossover or side step.
    const tibias=gown?[0,1].map(()=>({k:new T.Vector3(),v:new T.Vector3()})):null;
    function drape(phase,stride,pace,jump,dancing,dt){
      // The ankle alone cannot bound a shoe on toe-off. Locate both heels
      // in pelvis space, including the toe rotation, for cloth contact.
      for(let j=0;j<2;j++){
        const {thigh,shin,foot}=limbs[j];
        thigh.updateMatrix();shin.updateMatrix();foot.updateMatrix();
        heelMatrix.multiplyMatrices(thigh.matrix,shin.matrix);
        {
          const {k,v}=tibias[j];
          k.setFromMatrixPosition(heelMatrix);
          v.setFromMatrixColumn(heelMatrix,1).multiplyScalar(-1);
        }
        heelMatrix.multiply(foot.matrix);
        heels[j].set(-.055,-.046,0).applyMatrix4(heelMatrix);
        toes[j].set(.144,-.011,0).applyMatrix4(heelMatrix);
      }
      const a=gown.geometry.attributes.position,v=gown.userData.rest;
      const sections=limbs.map(({thigh,shin})=>{
        const u=thigh.rotation.z,l=u+shin.rotation.z;
        const kx=.406*sin(u),ky=-.406*cos(u);
        return [kx,ky,kx+.409*sin(l),ky-.409*cos(l)];
      });
      for(let row=0;row<=40;row++){
        const yy=-.724+.856*row/40,k=ease(.08,-.72,yy);
        const rise=k*(.012*stride*cos(2*phase)+jump*.127+.058*pace);
        const y=yy+rise;
        let left=0,right=0;
        for(const [kx,ky,ax,ay] of sections){
          const reach=y>=ky?kx*clamp(-y/Math.max(.04,-ky)):
            kx+(ax-kx)*clamp((ky-y)/Math.max(.048,ky-ay));
          const knee=1-ease(.016,.255,abs(ky-y));
          left=Math.min(left,reach,kx*knee);right=Math.max(right,reach,kx*knee);
        }
        const blend=ease(.044,-.119,y);
        // Carry fabric over the air gap below the knee instead of folding
        // it sharply back around the shin.
        if(row<24){
          const free=ease(-.22,-.63,y);
          const near=.23+.35*free;
          const a=sections[0],b=sections[1];
          const back=Math.min(0,a[0],b[0]),front=Math.max(0,a[0],b[0]);
          left+=near*(Math.min(left*.43,back*.45-.035)-left);
          right+=near*(Math.max(right*.64,front*(.95-.36*free))-right);
        }
        if(dancing){
          left*=.72;right*=.66;
        }
        drapeMid[row]=(left+right)*(.49-.063*pace)*blend;
        const tension=1-.13*pace*ease(-.39,-.68,y);
        drapeWidth[row]=Math.max(0,(right-left)*.5-.033)*blend*tension;
        drapeY[row]=rise;
      }
      // Low-pass the silhouette along the warp. A lifted knee pushes a broad
      // area of fabric forward, leaving enough slack to keep a natural hem.
      for(let pass=0;pass<6;pass++)for(const band of [drapeMid,drapeWidth]){
        for(let row=2,before=band[0],near=band[1];row<39;row++){
          const cur=band[row];
          band[row]=(before+4*near+6*cur+4*band[row+1]+band[row+2])/16;
          before=near;near=cur;
        }
      }
      const recoil=dt>0?Math.exp(-dt*14.7):0;
      const heelLoad=ease(.018,.57,Math.max(pace,stride,jump));
      for(let row=0;row<=40;row++){
        const rise=drapeY[row],weight=1-row/40;
        const outward=drapeWidth[row]>breadth[row];
        const rate=outward?43:18-6*weight;
        const relax=dt>0?1-Math.exp(-rate*dt):1;
        breadth[row]+=(drapeWidth[row]-breadth[row])*relax;
        offset[row]+=(drapeMid[row]-offset[row])*(dt>0?1-Math.exp(-(39-15*weight)*dt):1);
        const mid=offset[row],width=breadth[row];
        const k=ease(.08,-.72,-.724+.856*row/40);
        for(let p=0;p<=80;p++){
          const j=(row*81+p)*3,x=v[j],z=v[j+2];
          const flare=width*Math.tanh((x+.018*k)*12);
          const trail=k*k*pace*(.049+.014*sin(phase+8*z));
          a.array[j]=x+mid+flare-.009*k*sin(phase+z*9)*stride-trail;
          a.array[j+2]=z*(1+k*stride*.062)+.018*k*k*stride*sin(phase+x*11);
          a.array[j+1]=v[j+1]+rise+.018*k*stride*cos(phase+z*8)+k*pace*(mid+flare)*.139;
          if(!dancing&&x>-.041&&row<17&&stride>.02){
            // Lift the opening with the front of a shoe. Leave a soft taper
            // over the hem instead of pulling the front edge out around it.
            let up=0;
            for(const toe of toes){
              const forward=ease(.187,.353,toe.x);
              const side=1-ease(.063,.343,abs(a.array[j+2]-toe.z));
              up=Math.max(up,forward*side*clamp(.724+toe.y+.072-drapeY[0],0,.205));
            }
            a.array[j+1]+=up*ease(-.041,.087,x)*ease(17,0,row);
          }
          if((dancing||x>=-.024)&&row<23){
            // A soft envelope around the two stockings retains the folds along
            // the rest of the hem. Vary height per vertex on the pleated edge.
            const sx=a.array[j]-mid,sz=a.array[j+2],radius=Math.sqrt(sx*sx+sz*sz);
            const nx=sx/radius,nz=sz/radius;
            let delta=0;
            for(const {k,v} of tibias){
              const h=clamp((a.array[j+1]-k.y)/Math.min(-.14,v.y),0,.409);
              const lift=ease(.182,.032,a.array[j+1]-k.y);
              const clearance=.077+.028*pace;
              const extent=((k.x+h*v.x-mid)*nx+(k.z+h*v.z)*nz+clearance)*lift;
              delta=Math.max(delta,extent-radius);
            }
            const cell=row*81+p;
            falloff[cell]=Math.max(delta*ease(23,19,row),falloff[cell]*recoil);
            a.array[j]+=nx*falloff[cell];
            a.array[j+2]+=nz*falloff[cell];
          }else if(x<-.024&&row<27){
            const cell=row*81+p;
            let compression=0;
            if(heelLoad>0)for(const heel of heels){
              const vertical=(a.array[j+1]-heel.y)/.274,lateral=(a.array[j+2]-heel.z)/.217;
              const pressure=1-ease(.117,1,vertical*vertical+lateral*lateral);
              const slack=.041+.02*pressure;
              const push=clamp(a.array[j]-heel.x+slack,0,.203);
              compression=Math.max(compression,push*pressure*ease(-.024,-.088,x)*heelLoad);
            }
            // The maximum is taken over both legs before applying pressure.
            falloff[cell]=Math.max(compression,falloff[cell]*recoil);
            a.array[j]-=falloff[cell];
          }
        }
      }
      if(!dancing&&stride>.03){
        // Distribute the raised knee's pressure up and down each pleat. A
        // lifted shin supports a broad arc instead of a sharp fold at one row.
        const span=3*81,weight=ease(.03,.86,stride),p=a.array;
        for(let c=0;c<=80;c++){
          if(c>20&&c<60)continue;
          for(let row=4,k=row*span+3*c;row<=29;row++,k+=span){
            const near=.25*(p[k-span]+p[k+span])+.17*(p[k-2*span]+p[k+2*span])+.08*(p[k-4*span]+p[k+4*span]);
            const delta=near-p[k];
            p[k]+=weight*(delta>0?.937:.477)*delta;
          }
        }
      }
      a.needsUpdate=true;
    }
    // Festival.inl encodes each bone as an absolute orientation with local
    // -Y pointing down its length. Preserve this avatar's limbs and costume.
    const inv=new T.Quaternion(),shift=new T.Vector3();
    let lastDance=-1;
    function dance(joints,first=0,stay=false,time=0,pose){
      const rootBone=joints[first];
      const place=(node,index,parent=0)=>node.quaternion.copy(inv.copy(joints[first+parent].quaternion).invert()).multiply(joints[first+index].quaternion);
      const s=root.scale.x;
      if(gown&&lastDance<0)falloff.fill(0);
      body.position.copy(rootBone.position).multiplyScalar(1/s);
      if(stay)body.position.x=body.position.z=0;
      // Footwork in 128 BPM phrases, synced to the same music clock on both clients.
      const beat=time*tau*128/60,step=sin(.5*beat+(w?PI:0)),turn=sin(.25*beat);
      const stamp=sin(beat+(w?PI:0));
      const bar=(beat/tau+(w?30:0))%32;
      const cue=(a,b,inTime,outTime)=>ease(a,a+inTime,bar)*ease(b,b-outTime,bar);
      const lift=cue(.35,3.84,1.07,.72)+cue(17.23,20.8,.74,.79);
      const wait=cue(4.12,6.23,.64,.53)+cue(21.18,23.09,.59,.67);
      const bow=cue(7.26,10.53,1.12,1.42)+cue(25.58,27.97,.92,.81);
      const open=cue(11.34,15.15,1.22,.88)+cue(28.24,31.86,1.02,.85);
      const steer=sin(beat/16),flow=1-.59*wait;
      const reach=lift-open;
      const eyesLead=sin(.25*beat+1.21),chinLead=sin(.25*beat+.72);
      body.position.y=.871+(w?.016:.029)*abs(stamp)+.21*(rootBone.position.y-.847);
      const accent=(.5+.5*cos(beat/4))**4;
      const flourish=pose?.accent||0;
      const plant=pose?.plant;
      body.position.y-=(w?.011:.04)*accent+.016*flourish;
      body.quaternion.copy(rootBone.quaternion);
      // The lead offers a turn every second phrase. The other dancer
      // answers on the following accent, eyes arriving before the shoulders.
      const answer=.5-.5*cos(beat/8+(w?PI:0));
      body.rotateY((w?.24:.172)*turn*flow+.28*answer*sin(beat/8)+.164*steer*reach);
      body.rotateX(.032*step+.024*turn*(1-answer));
      body.rotateZ(-.039*accent*(w?.4:1)-bow*(w?.05:.092));
      body.position.addScaledVector(shift.set((w?.017:.041)*stamp,0,(w?.079:.061)*step).applyQuaternion(body.quaternion),1);
      place(skull,1);
      skull.rotateY(.31*flourish*(w?1:-1)-.208*chinLead*flow-.14*answer*sin(beat/8)-.116*steer*reach);
      skull.rotateZ(.046*accent-.016*answer-.081*bow+.047*lift);
      const blink=clamp(1-12*abs((time+i*.68)%3.47-1.486));
      face.expression.blink=blink;
      face.expression.gx=.08*eyesLead+.046*steer*reach;
      face.expression.gy=-.019-.066*bow+.03*lift;
      face.iris.visible=blink<.9;face.iris.position.x=-.0038*blink;
      face.expression.smile=.49+.37*answer+.14*accent;
      scarf?.userData.wind(clamp(time-lastDance,0,.077),time,0,.5*beat,.63);
      for(let side=0;side<2;side++){
        const {arm,hand,wrist,thigh,shin,foot}=limbs[side];
        arm.position.y=.377+.019*stamp*(side?1:-1)+.009*abs(step);
        place(arm,2+side);place(hand,4+side,2+side);place(wrist,6+side,4+side);
        const offer=sin(.25*beat+(side?PI:0)-.42)*flow;
        const outer=side===+(bar>=16)?1:-1;
        const mirror=side?1:-1;
        arm.rotateX(mirror*(w?.205:.28)*(lift*outer-.49*wait+open));
        arm.rotateY(.157*outer*reach-.118*steer*open);
        hand.rotateX(mirror*(.223*lift+.139*bow-.115*open));
        hand.rotateY(.128*outer*(bow-wait));
        wrist.rotateZ(.218*reach*outer-.122*wait);
        wrist.rotateY(.14*bow*mirror);
        arm.rotateZ(offer*(.094+.174*answer)+(side?-.19:.26)*flourish);
        hand.rotateY(mirror*.17*flourish);
        wrist.rotateZ(.14*flourish);
        hand.rotateZ(.112*accent-.063*offer);
        wrist.rotateX((side?1:-1)*(.12*answer+.091*offer));
        limbs[side].tailor();
        thigh.scale.setScalar(1);foot.scale.setScalar(1);
        const sign=side?1:-1,up=clamp(-step*sign),planted=1-up;
        const toe=cos(.5*beat+(w?PI:0))*sign;
        const kick=(plant?plant[0]*planted+(w?.11:.23)*toe*up:(w?.105:.166)*toe)*flow+(.046+.042*accent)*up+.023*answer*turn+(w?.046*turn:0);
        const height=.09+flow*((w?.054:.154)*up**1.5+.031*up*accent);
        const depth=body.position.y-height;
        const knee=Math.acos(clamp((kick*kick+depth*depth-.406*.406-.409*.409)/(.812*.409),-1,1));
        const balance=(w?.099:.057)*step-.022*sign*up+.059*turn-(plant?.[1]||0)*planted/.82;
        thigh.rotation.set(balance,-.08*turn,Math.atan2(kick,depth)+.503*knee);
        shin.rotation.set(0,0,-knee);
        foot.rotation.set(-balance-.042*step,-.094*sign-.073*turn*planted,-thigh.rotation.z+knee-.46*up);
        wrist.rotation.y+=sign*.097*stamp;
        hands.pose(limbs[side].palm,time>=lastDance?time-lastDance:.07,time,0,0,0,'dance');
      }
      hem?.move();
      if(gown)drape(.5*beat,.59,0,0,true,clamp(time-lastDance,0,.077));
      lastDance=time;
    }
    let nod=0,emphasis=0;
    function perform(line,dt,actor){
      if(actor?.knit)face.expression.gy-=.08;
      const e=face.expression;
      e.talk.set(0,0,0,0);
      const stress=line?.stress||0;
      emphasis+=(stress-emphasis)*(1-Math.exp(-dt*13));
      nod+=(emphasis-nod)*(1-Math.exp(-dt*5));
      if(line){
        const {jaw,round,rise,brow,warm,strong,time:t}=line;
        e.talk.set(jaw,round,brow,warm?emphasis:.12*jaw);
        e.smile+=warm?.45*jaw:strong?-.36*jaw:.085*jaw;
        e.blink=Math.max(e.blink,.17*stress*(strong?1:.42));
        e.gy+=.021*rise;e.gx+=.037*nod*sin(2.7*t);
        skull.rotateX(.037*rise+.021*nod);
        skull.rotateZ(.079*rise-.151*emphasis+.098*nod+.022*sin(3.52*t));
        skull.rotateY(.056*nod*sin(2.31*t+family));
      }
      if(actor?.sitting||actor?.hit||actor?.police||actor?.detained||actor?.action==='dance'||emphasis<.005)return;
      body.rotateZ(-.034*emphasis);
      if(actor?.argument||actor?.pid==='stopHero'||actor?.inShot)return;
      const side=family%2===0?1:-1;
      for(const l of limbs){
        const f=(l.d===side?1:.3)*(.74*emphasis+.33*nod);
        l.arm.rotateZ(f*.48);l.arm.rotateX(-l.d*f*.25);
        l.hand.rotateZ(f*1.26);l.wrist.rotateY(l.d*f*1.14);l.tailor();
      }
    }
    // Lightweight seated pose. A passenger sees eye movements before
    // the chin follows. Look towards them only while parked. No walk rig,
    // garment simulation or further draw calls while driving.
    let driveTime=0,attention=0,brace=0;
    function atWheel(dt,steering,velocity,braking){
      const h=clamp(dt||0,0,.1),t=driveTime+=h;
      const stopped=1-ease(.25,1.8,Math.abs(velocity));
      const phase=t%(8.9+i*.361+family*.077);
      const glance=ease(.53,.87,phase)*(1-ease(1.82,2.25,phase))*stopped;
      const mirror=ease(4.01,4.23,phase)*(1-ease(4.56,4.83,phase))*(1-stopped)*(1-Math.abs(steering));
      const check=(1-stopped)*ease(6.32,6.52,phase)*(1-ease(6.68,6.91,phase));
      const breath=sin(t*1.78+.65*i);
      const turn=.258*steering+.70*glance+.162*mirror;
      attention+=(turn-attention)*(1-Math.exp(-h*7.9));
      brace+=(braking-brace)*(1-Math.exp(-h*8));
      const beat=t%(3.87+.139*i+.042*family)-1.96;
      const blink=ease(-.076,0,beat)*(1-ease(.018,.138,beat));
      const e=face.expression;
      e.gx=.026*Math.tanh(5*sin(t*1.67))+.071*steering+.142*glance+.105*mirror;
      e.gy=.017*breath+.063*mirror-.089*check;
      e.blink=blink;e.smile=.084+.073*breath+.358*glance-.176*brace;
      face.iris.position.x=-.0038*blink;face.iris.visible=blink<.92;
      skull.rotation.set(.013*breath+.041*steering,
        -.028-.023*sin(t*1.04)-attention,
        -.055+.014*breath+.019*glance+.042*mirror-.082*check-.058*brace);
    }
    animate(0);
    return {root,body,swimPose,perform,atWheel,react(f,laugh){face.expression.smile+=(laugh?.88:.24)*f;face.expression.gy+=.105*f;face.expression.talk.z+=.47*f},head:skull,limbs,gown,animate,dance,dispose(){hem?.o.geometry.dispose();gown?.geometry.dispose();scarf?.geometry.dispose();for(const l of limbs)l.sleeve.geometry.dispose()},rig:{anim:{update:(dt,o)=>animate(dt,o.speed)}}};
  }
  // Only the head rotates. Keep the bottom of the veil anchored to the
  // shoulders of the instanced guests, with different timing in each seat.
  function audience(i,mesh){
    return reuse('weddingFace'+i,()=>{
      const tex=loader.load('highland/studio/Crowd'+i+'.webp?v=15');tex.flipY=false;
      const coords=mesh.attributes.color,uv=new Float32Array(coords.count*2);
      for(let j=0;j<coords.count;j++){uv[j*2]=coords.getX(j);uv[j*2+1]=coords.getY(j)}
      mesh.setAttribute('uv',new T.BufferAttribute(uv,2));
      const mat=new T.MeshLambertMaterial({map:tex,side:T.FrontSide});
      mat.onBeforeCompile=wave;
      return mat;
    });
  }
  const musicTime={value:0};
  const wave=s=>{
    s.uniforms.musicTime=musicTime;
    s.vertexShader='uniform float musicTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 seat=instanceMatrix[3].xyz;
      float phase=dot(seat,vec3(3.4,2.7,1.9));
      float pivot=smoothstep(-.144,-.028,position.y);
      float yaw=(sin(phase+musicTime*1.25664)*.078+sin(phase*.6+musicTime*.62832)*.058)*pivot;
      float tilt=.033*sin(phase+musicTime*6.702064)*pivot;
      transformed.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*transformed.xz;
      transformed.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*transformed.xy;
    `);
  };
  function fittingRoom(renderer){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.04,8);
    const sky=new T.HemisphereLight(0xf5f8ff,0xd5c4bd,.824);
    const rim=new T.DirectionalLight(0xffe1b4,.29);
    const key=new T.DirectionalLight(0xfff6e9,.48);
    rim.position.set(-1,1,.72);key.position.set(1,.64,-.65);scene.add(sky,rim,key);
    const bg=document.createElement('canvas');bg.width=384;bg.height=512;
    const brush=bg.getContext('2d'),light=brush.createRadialGradient(174,189,27,176,160,324);
    light.addColorStop(0,'#937962');light.addColorStop(.47,'#514940');light.addColorStop(1,'#151e24');
    brush.fillStyle=light;brush.fillRect(0,0,384,512);
    const studioBG=scene.background=new T.CanvasTexture(bg);
    // A soft, out-of-focus view from the village camera, composed once
    // per aspect ratio. The character in front remains a live skinned rig.
    const horizon=document.createElement('canvas'),village=new Image();
    const backdrop=new T.CanvasTexture(horizon);
    let aspect=0;
    village.onload=()=>aspect=0;
    village.src='highland/studio/Village.webp';
    function dressSet(){
      if(aspect===camera.aspect)return;
      aspect=camera.aspect;
      const w=horizon.width=Math.round(804*Math.min(2.8,aspect)),h=horizon.height=804;
      const ctx=horizon.getContext('2d'),scale=Math.max((w+42)/1312,(h+52)/926);
      const dusk=ctx.createLinearGradient(0,0,0,h);
      dusk.addColorStop(0,'#374453');dusk.addColorStop(.36,'#ac8a75');dusk.addColorStop(.77,'#1f3136');
      ctx.fillStyle=dusk;ctx.fillRect(0,0,w,h);
      if(village.naturalWidth){
        ctx.filter='blur(5px)';ctx.drawImage(village,(w-1312*scale)/2,(h-926*scale)*.28,1312*scale,926*scale);ctx.filter='none';
      }
      const sun=ctx.createRadialGradient(.25*w,.32*h,6,.25*w,.32*h,.73*h);
      sun.addColorStop(0,'#ffdc9a90');sun.addColorStop(.4,'#ffd7a538');sun.addColorStop(1,'#101b2355');
      ctx.fillStyle=sun;ctx.fillRect(0,0,w,h);
      backdrop.needsUpdate=true;
    }

    const footprint=document.createElement('canvas');footprint.width=256;footprint.height=64;
    const ink=footprint.getContext('2d');ink.scale(4,1);
    const fall=ink.createRadialGradient(32,32,0,32,32,32);
    fall.addColorStop(0,'#101113d9');fall.addColorStop(.42,'#11131587');fall.addColorStop(1,'#15141300');
    ink.fillStyle=fall;ink.fillRect(0,0,64,64);
    const shadow=new T.Mesh(new T.PlaneGeometry(1.18,.188),new T.MeshBasicMaterial({map:new T.CanvasTexture(footprint),transparent:true,depthWrite:false}));
    shadow.position.set(-.083,.012,0);shadow.rotation.y=PI/2;scene.add(shadow);
    let current,model,time=0;
    const release=()=>{if(model){model.root.removeFromParent();model.dispose();model=null;current=null}};
    function show(index,full,rotation,dt,hero=0,line){
      const id=index+':'+hero;
      if(current!==id){
        release();current=id;model=person(index,0,hero);scene.add(model.root);
      }
      shadow.visible=full;time+=dt;model.animate(dt);model.perform(line,dt);
      model.root.rotation.y=rotation+.056*sin(time*.62);
      const tall=model.root.scale.y;
      const landscape=innerWidth>innerHeight*1.24;
      camera.aspect=innerWidth/innerHeight;
      const offset=landscape?0:Math.min(.205,79/innerHeight);
      let y=tall*(full?.88:landscape?1.46:1.375);
      let distance=full?(landscape?3.78:Math.max(4.77,1.88/camera.aspect)):Math.max(1.16,.797/camera.aspect);
      let dy=-offset*(full?1.95:1.45),dx=landscape?.31:0;
      if(hero){
        dressSet();scene.background=backdrop;
        const wide=innerWidth>innerHeight*1.08;
        const top=wide?26:Math.min(91,.134*innerHeight);
        const bottom=wide?24:Math.min(213,.32*innerHeight);
        const usable=Math.max(160,innerHeight-top-bottom);
        const span=full?1.914:Math.max(.609,.53*usable/innerWidth);
        const topY=hero===4?1.733:1.69;
        y=tall*(full?.863:topY-span*.49);
        distance=span*innerHeight/usable/.593;
        dx=wide?.39:0;dy=(top-bottom)/innerHeight;
      }else scene.background=studioBG;
      camera.position.set(distance*tall,y+(full?.136:.069),0);
      camera.lookAt(0,y,0);camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[9]=dy;
      camera.projectionMatrix.elements[8]=dx;
      daylight.value=1;portraitLight.value=1;renderer.render(scene,camera);portraitLight.value=0;
    }
    return {show,release};
  }
  return {person,hands,head,wrap,skin,put,cloth,daylight,fittingRoom,colors,audience,musicTime};
};
