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
  const daylight={value:1};
  const colorTemp=[0xfffdf9,0xf8e7dc,0xf9f4f1,0xfff7f8,0xf2e8df,0xfff6ef];
  const soft=(color,specular=0x111013,shininess=17)=>new T.MeshPhongMaterial({color,side:T.DoubleSide,specular,shininess});
  const memo=new Map(),reuse=(id,fn)=>{if(!memo.has(id))memo.set(id,fn());return memo.get(id)};
  const color=c=>reuse('color'+c,()=>soft(c));
  const gold=soft(0xd5ad70,0xb1894c,48),steel=soft(0xabb6b7,0xb8b6b3,65),dark=soft(0x20222b);
  const hair=soft(0xffffff,0x0d0b0a,16),eyes=soft(0xfff8f5,0x191712,55);eyes.vertexColors=hair.vertexColors=true;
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
          outgoingLight*=vec3(.91,.90,.906)+collar*.09-underJaw*vec3(.171,.196,.206)+tendon*.021;
          `}
          #include <output_fragment>`);
      };
      return mat;
    });
  }
  function skin(i){
    return reuse('skin'+i,()=>{
      const female=[0,1,3].includes(i),face=library.get(100+i),attr=face.attributes.color.array;
      const uv=new Float32Array(attr.length/3*2);
      for(let j=0,k=0;j<attr.length;j+=3){
        uv[k++]=(16*attr[j]+(attr[j+2]>>4))/4095;
        uv[k++]=(16*attr[j+1]+(attr[j+2]&15))/4095;
      }
      face.setAttribute('uv',new T.BufferAttribute(uv,2));
      const mat=new T.ShaderMaterial({
        uniforms:{daylight,blink:{value:0},smile:{value:0},albedo:{value:new T.Color(colorTemp[i])},photo:{value:tex[i===1?3:female?0:i===4?2:1]},variant:{value:i},lady:{value:+female}},
        vertexShader:`uniform float blink,smile;varying vec2 st;varying vec3 point,N,eye;
        void main(){
          st=uv;point=position;
          vec3 local=position;
          float u=abs(local.z);
          float edge=1.-smoothstep(.011,.018,abs(u-.031));
          float lid=edge*smoothstep(.063,.076,local.x)*(1.-smoothstep(.006,.014,abs(local.y)));
          local.y=mix(local.y,-.0015,blink*lid*.984);
          local.x+=blink*lid*.005;
          float mouth=smoothstep(.058,.077,local.x)*(1.-smoothstep(.003,.023,abs(local.y+.067)));
          local.y+=.0027*mouth*smile*smoothstep(.005,.021,u);
          vec4 w=modelMatrix*vec4(local,1.);
          N=normalize(mat3(modelMatrix)*normal);eye=cameraPosition-w.xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
        fragmentShader:`varying vec2 st;varying vec3 point,N,eye;
        uniform sampler2D photo;uniform float lady,variant,daylight;uniform vec3 albedo;
        float gaussian(vec2 v){return exp(-dot(v,v));}
        void main(){
          vec3 n=normalize(N),v=normalize(eye),l=normalize(vec3(-.49,.86,-.43));
          float light=dot(n,l),side=dot(n,normalize(vec3(.46,.28,.82)));
          float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
          float u=abs(point.z),y=point.y;
          vec3 base=texture2D(photo,st).rgb;
          float front=smoothstep(.042,.078,point.x);
          float lip=gaussian(vec2(u/.021,(y+.067-.0015*cos(310.*u))/.006))*front;
          float cheek=gaussian(vec2((u-.046)/.026,(y+.027)/.017))*front;
          float eyelid=gaussian(vec2((u-.03)/.02,(y-.002)/.01))*front;
          float shadow=1.-.245*smoothstep(.023,.077,y)*lady-.12*(1.-smoothstep(-.14,-.082,y));
          shadow*=1.-.086*gaussian(vec2((u-.032)/.023,(y-.01)/.012))*front;
          base=mix(base,base*vec3(1.094,.8,.865),lady*(cheek*.18+lip*.36));
          base*=albedo*vec3(1.,.993,.985)*(1.-.095*eyelid);
          float jaw=smoothstep(.019,.048,u)+smoothstep(.067,.094,-y);
          float line=.024+.54*(.062-u)+.003*sin(146.*u)+.0015*sin(461.*u);
          if(variant==2.)line=.016+.031*smoothstep(.017,.048,.068-u)+.002*sin(510.*u);
          float beard=clamp(jaw,0.,1.)*smoothstep(line-.007,line+.024,-y)*smoothstep(-.018,.022,point.x)*(1.-smoothstep(.103,.133,-y));
          float tuft=gaussian(vec2(u/.024,(y+.053+u*.21)/.0055))*front;
          float grain=fract(sin(dot(floor(point.yz*vec2(1460.,1080.)),vec2(37.33,14.84)))*440.2);
          grain=mix(grain,.5,smoothstep(.42,1.6,length(eye)));
          if(variant==4.)tuft=max(tuft,.85*gaussian(vec2(u/.025,(y+.054+u*.12)/.009))*front);
          float stubble=max(beard,tuft*.92)*(variant==2.?.418:variant==4.?.71:.065);
          if(lady<.5)base=mix(base,vec3(.108,.08,.064),stubble*(.857+grain*.31));
          vec3 c=base*(vec3(.85,.82,.81)+vec3(.25,.24,.235)*light+max(0.,side)*.105)*shadow;
          c+=vec3(.07,.036,.021)*max(0.,-light)+rim*vec3(.105,.08,.063);
          c+=pow(max(dot(normalize(l+v),n),0.),27.)*vec3(.074,.065,.057);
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
  function cloth(key,base,detail){
    return reuse(key,()=>{
      const m=soft(base,0x0c0a09);
      m.customProgramCacheKey=()=>key;
      m.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 textileP;varying vec2 seam;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntextileP=position;seam=uv;');
        s.fragmentShader=`varying vec3 textileP;varying vec2 seam;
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
  function head(parent,i){
    const root=newGroup(parent),female=[0,1,3].includes(i);
    const face=put(root,library.get(100+i),skin(i));
    put(root,library.get(110+i),hair);
    const iris=put(root,library.get(120+i),eyes);
    // Three sorts identical materials together. Refresh expression uniforms per wearer.
    face.onBeforeRender=()=>{
      const mat=face.material;
      mat.uniforms.blink.value=expression.blink;
      mat.uniforms.smile.value=expression.smile;
      mat.uniformsNeedUpdate=true;
    };
    const expression={blink:0,smile:0};
    const lock=color([0x2f201c,0x341f18,0x241a19,0x281c19,0x31221f,0x221814][i]);
    const volume=[.056,.054,.048,.052,.034,.045][i];
    pearl(root,lock,-.026,.06,0,.081,volume,.079);
    if(female){
      for(const s of [-1,1]){
        pearl(root,gold,.022,-.043,.081*s,.004,.007,.004);
        pearl(root,gold,.022,-.056,.081*s,.0042,.009,.0042);
        pearl(root,color(0xeee1c6),.023,-.067,.081*s,.0046);
      }
    }
    return {root,expression,iris};
  }
  function wrap(parent,i){
    // Bias-cut white head covering. U runs around the face, V along the folds over the back.
    const scarf=cloth('shawl'+i,i===0?0xeee5d8:i===1?0xdec39e:0xe2dfeb,`
      vec2 repeatUV=seam*vec2(17.,21.);
      repeatUV.x+=floor(repeatUV.y)*.5;
      float thread=sprig(fract(repeatUV)-.5);
      float hem=min(min(seam.x,1.-seam.x),min(seam.y,1.-seam.y));
      float edge=1.-smoothstep(.001,.0025,abs(hem-.012));
      diffuseColor.rgb*=.94+.05*cos(90.*seam.x+1.3*sin(11.*seam.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.525,.226),clamp(edge+.74*thread,0.,1.));
    `);
    const g=reuse('shawlGeo',()=>strip(74,49,(u,v)=>{
      const a=(2*u-1)*2.13,k=abs(a),t=sin(v*PI*.5),drop=ease(.04,.84,v);
      const side=ease(1.54,2.13,k);
      const wave=.005*cos(11*a+5*t)+.002*sin(22*a-t*7)+.002*cos(31*a+t*9);
      const w=.112+wave+t*.016+drop*.086;
      const x=.067-.044*ease(.16,1.52,k)-.216*sin(v*PI*.77)-.039*drop+.035*side;
      const y=.015+.117*cos(a)+wave*.69-.216*side-.638*v**3.18+.035*sin(PI*v);
      const z=w*sin(a)*(1+.39*side)+.043*side*Math.sign(a)*drop;
      return [x-.024*t*t+drop*.029*cos(8*a+v*4),y+.024*drop*cos(a*7),z];
    },true));
    return put(parent,g,scarf);
  }
  const trousers=()=>cloth('trousers',0x292b34,'diffuseColor.rgb*=.95+.055*sin(q.x*330.);');
  function outfit(parent,i,w){
    const hue=colors[i],base=cloth('weave'+i,hue,`
      diffuseColor.rgb*=1.+.016*sin(285.*q.y+6.*sin(24.*q.x))+ .015*sin(260.*q.x-9.*q.y);
    `);
    const jacket=cloth('tailored'+i,hue,w?`
      float line=abs(q.z);float v=abs(q.y-.16);
      float filigree=sprig(fract(vec2(line*15.-.05,q.y*14.))-.5);
      float edge=1.-smoothstep(.001,.0026,abs(line-.024));
      float trim=(1.-smoothstep(.002,.005,abs(line-.015)))*.7;
      float front=smoothstep(.061,.089,q.x)*(1.-smoothstep(.055,.061,line));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.624,.298),min(1.,(filigree+edge+trim)*front));
    `:`
      float placket=1.-smoothstep(.0007,.0028,abs(abs(q.z)-.0135));
      diffuseColor.rgb*=1.-placket*.2*smoothstep(.053,.1,q.x);
    `);
    const torso=loft('tailor'+w,w?[
      [-.103,.102,.149],[-.051,.109,.16],[.014,.112,.161],[.082,.105,.145],[.125,.093,.121],[.154,.09,.118],
      [.194,.093,.122],[.241,.103,.134],[.274,.111,.144,.009],[.298,.114,.147,.009],[.34,.106,.154,.005],
      [.372,.092,.158],[.397,.081,.184],[.414,.072,.173],[.431,.062,.149],[.458,.06,.091],[.463,.052,.055],[.463,.002,.002]
    ]:[
      [.031,.112,.14],[.049,.12,.154],[.086,.124,.155],[.111,.113,.154],[.136,.117,.161],[.169,.121,.152],[.202,.121,.153],[.263,.124,.163],[.314,.125,.185],[.354,.121,.195],[.399,.095,.211],[.418,.083,.199],[.433,.074,.168],[.45,.068,.135],[.463,.061,.083],[.46,.002,.002]
    ],.0032,50);
    put(parent,torso,jacket);
    const neck=put(parent,loft('neck'+w,[[.408,.067,.061],[.456,.057,.054],[.505,.049,.046],[.545,.046,.044,-.008],[.566,.044,.042,-.011],[.602,.037,.034]],0),exposed(i));
    neck.scale.z=w?.94:1.1;
    let gown;
    if(w){
      put(parent,loft('neckline',[[.419,.084,.128],[.452,.077,.098],[.464,.066,.063],[.481,.065,.059],[.484,.058,.054]],.0006),base);
      put(parent,loft('chain',[[.477,.066,.06],[.48,.066,.06]]),gold);
      pearl(parent,gold,.08,.448,0,.009,.015,.012);
      // Waistband, buckle and fine gathered skirt.
      const fabric=cloth('skirt'+i,hue,`
        float y=q.y+.716;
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
      put(parent,loft('waist',[[.114,.105,.139],[.119,.107,.137],[.158,.1,.13],[.164,.097,.126]],.0009),color(0x403537));
      for(const y of [.119,.157])put(parent,loft('gold'+y,[[y,.107,.139],[y+.004,.108,.139]]),gold);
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
      put(parent,loft('collar',[[.407,.103,.111],[.45,.086,.094],[.492,.071,.067]],0),base);
      for(let j=0;j<6;j++)pearl(parent,color(0xeee5d8),.129,.347-.052*j,.002,.005,.006,.006);
      for(const side of [-1,1]){
        const tab=put(parent,reuse('lapel'+side,()=>strip(5,8,(u,v)=>[
          .085+.045*v-.05*u,.482-.086*v-.031*u+.09*u*v,(.006+.062*u+.039*v-.011*v*u)*side
        ],side<0)),base);
        tab.renderOrder=2;
      }
    }
    return {gown,base};
  }
  function person(i=0){
    i=clamp(i|0,0,5);
    const w=[0,1,3].includes(i),root=new T.Group(),body=newGroup(root);
    root.scale.setScalar(w?.987:1.058);
    const {gown,base}=outfit(body,i,w),face=head(body,i),skull=face.root;
    skull.position.set(.018,.621,0);skull.scale.setScalar(w?.966:1.015);
    const scarf=w?wrap(body,i):null;
    if(scarf)scarf.position.copy(skull.position);
    const pants=trousers();
    const limbs=[-1,1].map(d=>{
      const arm=newGroup(body);arm.position.set(0,.377,(w?.166:.194)*d);
      const hand=newGroup(arm);hand.position.y=-.286;
      const wrist=newGroup(hand);wrist.position.y=-.244;
      // The underarm gusset stays beneath the shoulder as the sleeve rotates.
      pearl(arm,base,0,-.018,-.034*d,.069,.057,.062);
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
      const rowAngles=Array.from({length:28},(_,j)=>{
        const y=rest.getY(j*25);
        return [y,ease(-.216,-.354,y)];
      });
      function tailor(){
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
      const palm=put(wrist,library.get(w?1:2),exposed(i,true));
      palm.scale.set(1,1,d);wrist.rotation.y=d*.52;
      const thigh=newGroup(body);thigh.position.set(0,0,d*(w?.091:.084));
      const shin=newGroup(thigh);shin.position.y=-.406;
      const foot=newGroup(shin);foot.position.y=-.409;
      const leg=put(thigh,loft('leg',[
        [-.442,.039,.039],[-.414,.064,.06],[-.394,.065,.06],[-.34,.064,.061],[-.291,.073,.064],[-.18,.088,.076],[-.11,.103,.083],[-.044,.111,.088],[.002,.101,.081],[.023,.087,.068],[.031,.003,.002]
      ],.002),pants);
      if(w)leg.visible=false;
      const boot=put(shin,loft('trouser',[
        [-.424,.06,.05],[-.405,.064,.054],[-.395,.063,.05],[-.379,.068,.056],[-.37,.061,.056],
        [-.324,.057,.053],[-.225,.061,.055,-.006],[-.154,.073,.061,-.013],[-.109,.07,.064,-.012],[-.068,.065,.06,-.009],[-.039,.07,.065,-.005],[0,.062,.059],[.029,.05,.048],[.052,.001,.001]
      ],.0024),pants);
      if(w){
        boot.scale.set(.73,.505,.72);boot.position.y=-.204;
      }
      const shoe=w?color(0x362628):color(0x372e2c);
      put(foot,loft('sole',[
        [-.086,.116,.044,.052],[-.083,.131,.05,.058],[-.068,.135,.052,.058],[-.063,.134,.05,.058]
      ],.0004),color(0x1a1717));
      put(foot,loft('oxford',[
        [-.065,.132,.05,.058],[-.046,.129,.049,.057],[-.029,.119,.046,.049],[-.018,.09,.045,.028],[.007,.073,.042,.011],[.025,.055,.039,0],[.035,.031,.025,-.007]
      ],.0003),shoe);
      if(!w)for(let j=0;j<4;j++)rope(foot,'lace'+j,[[.063+j*.013,.002-j*.006,-.026],[.075+j*.013,.01-j*.007,0],[.071+j*.013,.002-j*.006,.026]],.0019,color(0x181519));
      else pearl(foot,gold,.112,-.012,0,.007,.004,.018);
      return {d,arm,hand,wrist,palm,thigh,shin,foot,sleeve,tailor};
    });
    let time=i*.87,phase=0,stride=0,pace=0;
    function animate(dt,speed=0,action='',clock=0){
      time+=dt;const jump=action==='jump'?1:0;
      speed=abs(speed);
      stride+=(clamp(speed/.93)-stride)*Math.min(1,dt*13);
      pace+=(ease(1.96,5.95,speed)-pace)*Math.min(1,dt*9);
      // Phase follows travelled distance. Reduce stride before a tight turn.
      phase+=dt*(speed>0?4.63+Math.min(speed,6.4)*1.52:5.4);
      const bob=stride*(.022+pace*.036),swing=sin(phase),turn=cos(phase)*stride;
      const tilt=-.017-.166*pace-.049*jump;
      body.position.set(0,.897+.003*sin(time*2.2)-bob*cos(2*phase)-.003*stride,.016*turn);
      body.rotation.set(.022*swing*stride,.132*turn,tilt);
      skull.rotation.set(.023*sin(time*1.39),-.071*turn+.13*sin(time*.82)*(.99-stride),-.78*tilt+.012*cos(phase*2)*stride);
      const blink=clamp(1-abs((time%3.83)-1.33)/.094);
      face.expression.blink=blink;
      face.expression.smile=[.21,.37,-.12,.12,-.33,-.08][i]+.47*sin(time*(1.19+i*.068))*(1-.6*pace);
      face.iris.position.x=-.006*blink;
      face.iris.visible=blink<.92;
      if(scarf){
        scarf.rotation.set(.021*swing*stride,skull.rotation.y*.49,-.36*tilt+.016*stride*cos(phase));
        scarf.position.x=skull.position.x-.005;
      }
      for(const {d,arm,hand,wrist,palm,thigh,shin,foot,tailor} of limbs){
        palm.geometry=library.get((w?1:2)+(pace>.24?2:0));
        const cycle=d*turn,lift=clamp(-sin(phase)*d)*stride;
        const idle=.038*sin(time*1.77+d);
        arm.position.y=.377+d*.015*turn+.004*cos(2.4*time);
        arm.rotation.set(-d*(.162+.065*pace+.56*jump+idle*.38),.05*d,-.105-.197*pace-cycle*(.316+.214*pace)+idle);
        hand.rotation.set(.06*d,0,.263+pace*.92+stride*.111+.096*cycle);
        wrist.rotation.set(.029*d,(.02+.21*pace)*d+.092*cycle,-.014-.216*pace+idle);
        if(action==='wave'&&d===1){arm.rotation.x=-1.76;hand.rotation.x=-1.24+sin(time*8)*.37}
        tailor();
        // Solve a two-link leg to keep the loaded foot at floor height.
        const ankleX=cycle*(.267+.134*pace)+.026*d*(1-stride)+jump*(d===1?.293:-.127);
        const ankleY=.087+lift*(.083+.187*pace)+jump*(d===1?.223:.105);
        const drop=body.position.y-ankleY;
        const reach=Math.hypot(ankleX,drop);
        const length=clamp(reach,.23,.8147);
        const stretch=clamp(reach/length,1,1.046);
        thigh.scale.setScalar(stretch);foot.scale.setScalar(1/stretch);
        const knee=Math.acos(clamp((length*length-.406*.406-.409*.409)/(2*.406*.409),-1,1));
        thigh.rotation.z=Math.atan2(ankleX,drop)+knee*.502-tilt;
        shin.rotation.z=-knee;
        foot.rotation.set(0,-.09*d,-thigh.rotation.z-shin.rotation.z-tilt-.57*lift+.102*cycle);
      }
      if(gown) drape(phase,stride,pace,jump);
    }
    // At each height wrap the skirt around both thigh and shin segments. One
    // continuous panel spans the knees, so a long step cannot split the dress.
    const drapeMid=new Float32Array(41),drapeWidth=new Float32Array(41),drapeY=new Float32Array(41);
    function drape(phase,stride,pace,jump){
      const a=gown.geometry.attributes.position,v=gown.userData.rest;
      const sections=limbs.map(({thigh,shin})=>{
        const u=thigh.rotation.z,l=u+shin.rotation.z;
        return [.406*sin(u),-.406*cos(u),Math.tan(u),Math.tan(l)];
      });
      for(let row=0;row<=40;row++){
        const yy=-.724+.856*row/40,k=ease(.08,-.72,yy);
        const rise=k*(.014*stride*cos(2*phase)+jump*.127+.086*pace);
        const y=yy+rise;
        let left=0,right=0;
        for(const [kx,ky,above,below] of sections){
          const reach=y>=ky?-y*above:kx+(ky-y)*below;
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
        drapeMid[row]=(left+right)*(.49-.063*pace)*blend;
        drapeWidth[row]=Math.max(0,(right-left)*.5-.033)*blend;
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
      for(let row=0;row<=40;row++){
        const mid=drapeMid[row],width=drapeWidth[row],rise=drapeY[row];
        const k=ease(.08,-.72,-.724+.856*row/40);
        for(let p=0;p<=80;p++){
          const j=(row*81+p)*3,x=v[j],z=v[j+2];
          const flare=width*Math.tanh((x+.018*k)*12);
          a.array[j]=x+mid+flare-.009*k*sin(phase+z*9)*stride;
          a.array[j+2]=z*(1+k*stride*.103);
          a.array[j+1]=v[j+1]+rise+.018*k*stride*cos(phase+z*8)+k*pace*(mid+flare)*.139;
        }
      }
      a.needsUpdate=true;
    }
    // Festival.inl encodes each bone as an absolute orientation with local
    // -Y pointing down its length. Preserve this avatar's limbs and costume.
    const inv=new T.Quaternion(),shift=new T.Vector3();
    function dance(joints,first=0,stay=false,time=0){
      const rootBone=joints[first];
      const place=(node,index,parent=0)=>node.quaternion.copy(inv.copy(joints[first+parent].quaternion).invert()).multiply(joints[first+index].quaternion);
      const s=root.scale.x;
      body.position.copy(rootBone.position).multiplyScalar(1/s);
      if(stay)body.position.x=body.position.z=0;
      // Footwork in 128 BPM phrases, synced to the same music clock on both clients.
      const beat=time*tau*128/60,step=sin(.5*beat+(w?PI:0)),turn=sin(.25*beat);
      const stamp=sin(beat+(w?PI:0));
      body.position.y=.871+(w?.016:.029)*abs(stamp)+.21*(rootBone.position.y-.847);
      body.quaternion.copy(rootBone.quaternion);
      body.rotateY((w?.234:.168)*turn);body.rotateX(.042*step);
      body.position.addScaledVector(shift.set(.031*stamp,0,.068*step).applyQuaternion(body.quaternion),1);
      place(skull,1);
      face.expression.blink=0;face.iris.visible=true;face.iris.position.x=0;face.expression.smile=.88;
      if(scarf)scarf.quaternion.identity().slerp(skull.quaternion,.5);
      for(let side=0;side<2;side++){
        const {arm,hand,wrist,thigh,shin,foot}=limbs[side];
        limbs[side].palm.geometry=library.get(w?1:2);
        arm.position.y=.377+.019*stamp*(side?1:-1)+.009*abs(step);
        place(arm,2+side);place(hand,4+side,2+side);place(wrist,6+side,4+side);limbs[side].tailor();
        thigh.scale.setScalar(1);foot.scale.setScalar(1);
        const sign=side?1:-1,up=clamp(-step*sign),planted=1-up;
        const toe=cos(.5*beat+(w?PI:0))*sign;
        const kick=(w?.122:.181)*toe+.043*up;
        const height=.09+(w?.072:.134)*up**1.5;
        const depth=body.position.y-height;
        const knee=Math.acos(clamp((kick*kick+depth*depth-.406*.406-.409*.409)/(.812*.409),-1,1));
        const balance=.06*step-.022*sign*up;
        thigh.rotation.set(balance,-.08*turn,Math.atan2(kick,depth)+.503*knee);
        shin.rotation.set(0,0,-knee);
        foot.rotation.set(-balance-.042*step,-.094*sign-.073*turn*planted,-thigh.rotation.z+knee-.46*up);
        wrist.rotation.y+=sign*.097*stamp;
      }
      if(gown)drape(.5*beat,.76,0,0);
    }
    animate(0);
    return {root,body,head:skull,limbs,animate,dance,dispose(){gown?.geometry.dispose();for(const l of limbs)l.sleeve.geometry.dispose()},rig:{anim:{update:(dt,o)=>animate(dt,o.speed)}}};
  }
  // Only the head rotates. Keep the bottom of the veil anchored to the
  // shoulders of the instanced guests, with different timing in each seat.
  const audience=soft(0xffffff,0x080605,12);
  const musicTime={value:0};
  audience.vertexColors=true;
  audience.onBeforeCompile=s=>{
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
    const rim=new T.DirectionalLight(0xffe1b4,.565);
    const key=new T.DirectionalLight(0xfff6e9,.35);
    rim.position.set(-1,1,.72);key.position.set(1,.64,-.65);scene.add(sky,rim,key);
    const bg=document.createElement('canvas');bg.width=384;bg.height=512;
    const brush=bg.getContext('2d'),light=brush.createRadialGradient(174,189,27,176,160,324);
    light.addColorStop(0,'#937962');light.addColorStop(.47,'#514940');light.addColorStop(1,'#151e24');
    brush.fillStyle=light;brush.fillRect(0,0,384,512);
    scene.background=new T.CanvasTexture(bg);
    let current,model,time=0;
    const release=()=>{if(model){model.root.removeFromParent();model.dispose();model=null;current=null}};
    function show(index,full,rotation,dt){
      if(current!==index){
        release();current=index;model=person(index);scene.add(model.root);
      }
      time+=dt;model.animate(dt);
      model.root.rotation.y=rotation+.074*sin(time*.62);
      const tall=[0,1,3].includes(index)?.987:1.058;
      const landscape=innerWidth>innerHeight*1.24;
      const y=tall*(full?.88:landscape?1.46:1.375);
      camera.aspect=innerWidth/innerHeight;
      const offset=landscape?0:Math.min(.17,56/innerHeight);
      const distance=full?(landscape?3.78:Math.max(4.77,1.88/camera.aspect)):Math.max(1.16,.797/camera.aspect);
      camera.position.set(distance*tall,y+(full?.136:.069),0);
      camera.lookAt(0,y,0);camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[9]=-offset*(full?1.95:1.45);
      camera.projectionMatrix.elements[8]=landscape?.31:0;
      daylight.value=1;renderer.render(scene,camera);
    }
    return {show,release};
  }
  return {person,head,wrap,skin,put,cloth,daylight,fittingRoom,colors,audience,musicTime};
};
