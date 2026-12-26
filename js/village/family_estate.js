// Kubachi family house. Local +z faces the camera, y=0 is the upper doorstep.
// The two visible residential levels share one steeply terraced foundation.
window.KubachiEstate=(()=>{
  const {sin,cos,abs,min,max,hypot,PI}=Math,tau=2*PI;
  const ramp=(lo,hi,t)=>{const v=max(0,min(1,(t-lo)/(hi-lo)));return v*v*(3-2*v)};
  function grade(x,z,base){
    const mask=(1-ramp(0,3.25,max(x-10.34,-9.2-z,z-9.717)))*ramp(-10,-8.17,x);
    if(mask<=0)return base;
    const upper=-1.53,lower=-5.10;
    const path=upper+(lower-upper)*ramp(-.499,.247,x);
    const backCut=ramp(-5.75,-8.12,z)*ramp(-8.14,-6.18,x)*ramp(.15,-.77,x);
    const court=path-1.71*backCut-1.02*ramp(8.01,8.611,z)*ramp(-.52,1.37,x)+.032*sin(z*2.43+x)*sin(x*3.8-z);
    return base+(court-base)*mask;
  }
  function build(T,scene,{x:X,y:Y,z:Z,a=0,rooms,terrain,loader}){
    const root=new T.Group(),cc=cos(a),ss=sin(a);
    const point=(x,z,y=0)=>new T.Vector3(X+x*cc-z*ss,Y+y,Z+x*ss+z*cc);
    const local=(x,z)=>[(x-X)*cc+(z-Z)*ss,(z-Z)*cc-(x-X)*ss];
    root.name='Семейный дом';root.position.set(X,Y,Z);root.rotation.y=-a;scene.add(root);
    const short=new T.Group(),long=new T.Group();root.add(short,long);
    // Surface channels: positive values control weathering, negative values are glazing.
    const stoneMap={value:new T.DataTexture(new Uint8Array([149,142,136,255]),1,1)},gritMap={value:stoneMap.value};
    stoneMap.value.needsUpdate=true;
    if(loader||typeof document!=='undefined'){
      loader=loader||new T.TextureLoader();
      for(const [name,uniform] of [['limestone',stoneMap],['grit',gritMap]]){
        loader.load('highland/scape/'+name+'.webp?v=15',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;uniform.value=t});
      }
    }
    const night={value:.1};
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.customProgramCacheKey=()=>'estate-weathered-v2';
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{estateStone:stoneMap,estateGrain:gritMap,estateDusk:night});
      const common='varying vec3 ePos; varying vec2 eUV; varying float eWear;\n';
      s.vertexShader=common+'attribute float wear;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        eWear=wear;ePos=position;
        vec3 n=abs(normal);
        eUV=n.y>max(n.x,n.z)?position.xz:n.x>n.z?position.zy:position.xy;
      `);
      s.fragmentShader=common+'uniform sampler2D estateStone,estateGrain;uniform float estateDusk;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 q=eUV;
        vec3 m=texture2D(estateStone,q*.371+vec2(.2,.6)).rgb;
        vec3 g=texture2D(estateGrain,q*1.31).rgb;
        float wear=max(0.,eWear);
        vec3 p=ePos;
        if(eWear>0.){
          float fine=dot(g-vec3(.46),vec3(.326,.643,.257));
          float grit=dot(m-vec3(.46),vec3(.326,.643,.257));
          float drip=texture2D(estateStone,vec2(1.47*q.x,.146*q.y)).g-.49;
          float damp=1.-smoothstep(-5.77,-4.11,p.y+grit*.53);
          diffuseColor.rgb*=1.+wear*clamp(.64*grit+.59*fine+.237*drip,-.48,.39);
          diffuseColor.rgb*=1.-.213*damp*wear;
          float wet=smoothstep(.067,.221,m.g-g.b)*wear;
          float stain=smoothstep(.03,.231,drip)*smoothstep(.025,.237,grit);
          diffuseColor.rgb*=1.-.121*stain-.104*wet;
          if(p.z>8.55&&p.z<8.66&&p.x>3.24&&p.x<5.21&&p.y>-5.12&&p.y<-3.19){
            float scale=grit*.137+fine*.169+drip*.123;
            float bottom=1.-smoothstep(-5.086,-4.763,p.y-scale);
            float oxidised=1.-smoothstep(-5.025,-4.912,p.y-scale*1.31);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.887,.82),bottom*.85);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.505,.236,.116),oxidised*.935);
          }
          if(p.x>6.03&&p.x<9.46&&p.y>-.12&&p.y<.03){
            float pool=smoothstep(.053,.143,grit+.317*fine);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.413,.324,.285),pool*.43);
            totalEmissiveRadiance+=vec3(.053,.081,.11)*pool;
          }
          vec3 left=p-vec3(-6.31,1.79,.204);
          vec3 right=p-vec3(4.776,1.94,.175);
          float halo=1.53/(1.+dot(left,left)*1.59)+.39/(1.+dot(right,right)*2.18);
          totalEmissiveRadiance+=vec3(1.,.423,.079)*halo*estateDusk;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.963,1.,.879),smoothstep(.78,.96,g.g)*wear);
        }else if(eWear<-.15){
          float curtain=.46+.31*sin(63.*(q.x+.009*sin(q.y*4.)))+.127*sin(112.*q.x+1.1*q.y);
          float sky=.5+.5*sin(5.*q.y);
          vec3 pane=diffuseColor.rgb*(.68+curtain*.376+.13*sky);
          pane+=vec3(.057,.084,.139)*smoothstep(.25,.9,sky);
          float powered=max(0.,-eWear-1.);
          vec3 lamp=vec3(1.,.519,.096)*(.92+.36*curtain)*min(1.,1.35*powered*estateDusk);
          diffuseColor.rgb=pane;
          totalEmissiveRadiance=pane*.125+lamp;
        }
      `);
    };
    // Batched, indexed submeshes. Individual stones and casements add no draw calls.
    const sets=new Map();let layer='shell';
    function batch(){
      let v=sets.get(layer);
      if(!v){v={p:[],n:[],i:[],c:[],w:[]};sets.set(layer,v)}
      return v;
    }
    let seed=91731;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const pick=values=>values[Math.floor(random()*values.length)];
    const tint=(col,m)=>min(255,max(0,Math.round((col>>16)*m)))*65536+min(255,max(0,Math.round((col>>8&255)*m)))*256+min(255,max(0,Math.round((col&255)*m)));
    let ox=0,oz=0,C=1,S=0;
    const frame=(x=0,z=0,ang=0)=>{ox=x;oz=z;C=cos(ang);S=sin(ang)};
    const sub=(p,q)=>p.map((n,i)=>n-q[i]),cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
    function unit(p){const len=hypot(...p)||1;return p.map(v=>v/len)}
    function face(vertices,col,w=.27){
      const b=batch(),idx=b.p.length/3;
      const [u,v,l]=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
      for(const [x,y,z] of vertices){
        b.p.push(ox+C*x-S*z,y,oz+S*x+C*z);
        b.n.push(C*u-S*l,v,S*u+C*l);b.c.push(col>>16,col>>8&255,col&255);b.w.push(w);
      }
      for(let j=2;j<vertices.length;j++)b.i.push(idx,idx+j-1,idx+j);
    }
    function box(x,y,z,w,h,d,c,wear=.27){
      const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5,k=z-d*.5;
      const A=[l,b,f],B=[r,b,f],D=[l,t,f],E=[r,t,f],F=[l,b,k],G=[r,b,k],H=[r,t,k],I=[l,t,k];
      face([A,B,E,D],c,wear);face([G,F,I,H],c,wear);
      face([F,A,D,I],c,wear);face([B,G,H,E],c,wear);
      face([D,E,H,I],tint(c,1.055),wear);face([F,G,B,A],tint(c,.751),wear);
    }
    function rod(p,q,r,c,n=7,end=r,w=.27){
      const v=unit(sub(q,p)),h=unit(cross(v,abs(v[1])<.92?[0,1,0]:[1,0,0])),s=cross(v,h);
      const lo=[],hi=[];
      for(let j=0;j<n;j++){
        const ang=tau*j/n,dx=h.map((e,i)=>e*cos(ang)+s[i]*sin(ang));
        lo.push(p.map((e,i)=>e+dx[i]*r));hi.push(q.map((e,i)=>e+dx[i]*end));
      }
      for(let j=0;j<n;j++){const k=(j+1)%n;face([lo[j],lo[k],hi[k],hi[j]],c,w)}
      face(lo.reverse(),c,w);face(hi,c,w);
    }
    function link(points,r,col,n=6){for(let k=1;k<points.length;k++)rod(points[k-1],points[k],r,col,n)}
    // Unequal beds and chipped corners. Mortar stays behind the bevelled blocks.
    const cream=[0xd6bc8c,0xc2aa83,0xdac398,0xc3b08f,0xbda989,0xc8b08b,0xd6bd9b,0xd9c596,0xcbb183];
    const rubble=[0x847665,0x8f8170,0x766f62,0xa59887,0x9b8e75,0x7d776c,0x998773,0xb1a894,0x997a5c];
    function ashlar(l,r,b,t,z,col,rough=false){
      const h=t-b,w=r-l,chip=min(w*.2,h*.18,(rough?.055:.029)*(.6+random())),ch=()=>chip*(.33+.97*random());
      const proj=(rough?.045:.029)+random()*(rough?.046:.025);
      const ring=[[l+ch(),b],[r-ch(),b],[r,b+ch()],[r,t-ch()],[r-ch(),t],[l+ch(),t],[l,t-ch()],[l,b+ch()]];
      if(rough)for(const corner of ring)corner[1]+=(random()-.5)*chip*.57;
      const corners=ring.map(([u,v])=>[u,v,z-.014]);
      const front=ring.map(([u,v])=>[u+((l+r)/2-u)*min(.19,chip*.68/w),v+((b+t)/2-v)*min(.16,chip*.54/h),z+proj]);
      face(front,col,1);
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        face([corners[j],corners[k],front[k],front[j]],tint(col,.73+.14*random()),1);
      }
    }
    function wall(l,r,b,t,z=0,holes=[],rough=false){
      const rows=Math.max(1,Math.round((t-b)/(rough?.247:.29))),h=(t-b)/rows;
      box((l+r)*.5,(b+t)*.5,z-.061,r-l,t-b,.12,rough?0x564c43:0x695b50,.98);
      for(let j=0;j<rows;j++){
        const bottom=b+j*h,top=bottom+h;
        for(let a=l;a<r-.026;){
          let width=(rough?.30+random()*.433:.493+random()*.224);
          if(a===l&&j%2)width*=.55;
          const edge=r-a<width+.198?r:a+width;
          const pad=.006+random()*(rough?.012:.005);
          const dark=rough?.813+.341*random():.921+.135*random();
          const shade=(1-.165*ramp(t-.387,t,top))*(j===0?.88:1);
          const inset=holes.some(([x,y,w,h])=>a>x-w/2&&edge<x+w/2&&bottom>y-h/2&&top<y+h/2);
          if(!inset){
            const col=tint(pick(rough?rubble:cream),dark*shade);
            if(top< -5.323&&z<8||top< -6.445||C<-.5||S>.5&&top< -1.53||S<-.5&&top<-.2&&ox>5){
              // Flat coursing on secondary elevations keeps the below-grade
              // retaining walls cheap without losing mortar in distant views.
              const x=a+pad,u=edge-pad,y=bottom+pad,v=top-pad;
              face([[x,y,z+.022],[u,y,z+.022],[u,v,z+.022],[x,v,z+.022]],col,1);
            }else ashlar(a+pad,edge-pad,bottom+pad,top-pad,z,col,rough);
          }
          a=edge;
        }
      }
    }
    const rust=0x70412e,iron=0x463832,shadow=0x2d2728,slate=0x43494f,edge=0x38383b;
    function win(x,y,z=0,width=1.39,h=1.72,powered=false,casement=0xbcb6a6){
      const k=width/2,l=x-k,r=x+k,b=y-h/2,t=y+h/2;
      box(x,y,z+.067,width+.116,h+.097,.052,0x52453b,.8);
      box(x,y,z+.101,width+.013,h+.018,.023,0x26272a,.22);
      const rail=(xs,ys,w,u,color=casement,d=.075)=>box(xs,ys,z+.154,w,u,d,color,.52);
      for(let i=0;i<2;i++){
        const mid=x+(i-.5)*k;
        for(let j=0;j<2;j++){
          const low=b+(j?.716:0)*h+.04,high=b+(j?1:.716)*h-.037;
          const hue=powered?0x917452:pick([0x686467,0x555862,0x726d69,0x686870]);
          box(mid,(low+high)/2,z+.117,k-.067,high-low,.016,hue,powered?-2.24:-.95);
          if(!j){
            rail(mid,y-.141*h,.021,.665*h,tint(casement,.74),.04);
            rail(mid,y+.057*h,k-.06,.026,tint(casement,.74),.04);
          }
        }
      }
      for(const a of [l,x,r])rail(a,y,a===x?.078:.069,h+.01);
      for(const a of [b,y+.216*h,t])rail(x,a,width+.046,.075);
      for(const a of [l+.032,r-.032])for(const q of [b+.238,y+.021])box(a,q,z+.199,.038,.096,.029,0x4d443a);
      box(x,b-.109,z+.082,width+.212,.136,.065,0x5b5045,.88);
      box(x,b-.058,z+.143,width+.217,.078,.21,0x989082,.88);
      box(x,b-.032,z+.203,width+.287,.028,.17,0x4e4743,.4);
      box(x,t+.192,z+.065,width+.208,.304,.035,0x675743,.667);
      for(let j=0;j<13;j++){
        const u=(j-6)/6,kh=(width+.14)/13;
        const X=x+u*(k+.029-kh*.5),low=t+.047+.057*(1-u*u);
        const half=kh*.449,dx=.026*u;
        const verts=[[X-half,low,z+.095],[X+half,low,z+.095],[X+half+dx,t+.329,z+.095],[X-half+dx,t+.329,z+.095]];
        face(verts,tint(pick(cream),1.023),1);
        face([verts[0],[X+half,low,z+.019],verts[1]],0x8e7654);
      }
      if(powered){
        box(x,y,z+.109,width-.081,h-.072,.009,0xffdf81,-2.5);
      }
      for(const s of [-1,1]){
        const dr=.12+random()*.179;
        box(x+k*s,b-.109-dr*.5,z+.059,.035,dr,.009,0x8a7860,1);
      }
    }
    function door(x,y,z,w,h,c,sz=1){
      box(x,y+h*.5,z+.064,w+.18,h+.087,.082,shadow);
      box(x,y+h*.5,z+.113,w+.054,h+.017,.041,0x332b28);
      for(let j=0;j<sz;j++)box(x+((j+.5)/sz-.5)*w,y+h*.5,z+.154,w/sz-.019,h-.02,.083,tint(c,.941+random()*.086),.762);
      for(const u of [-1,1]){
        box(x+u*(w/2+.045),y+h/2,z+.177,.071,h+.061,.059,tint(c,.647));
        for(const v of [.2,.81])rod([x+u*w*.495,y+h*v,z+.213],[x+u*w*.495,y+h*v+.126,z+.213],.019,0x413734);
      }
      const knob=x+(sz>1?.091:-.367*w);
      box(knob,y+1.05,z+.199,.06,.207,.024,iron);
      rod([knob,y+1.109,z+.219],[knob+.13,y+1.109,z+.245],.016,0xb39d7c);
      box(x,y+h+.047,z+.179,w+.17,.066,.12,tint(c,.627));
      box(x,y+.013,z+.154,w+.196,.046,.327,0x736759,.8);
    }
    // Main street façade, three upper windows directly above three smaller ones.
    const bays=[.936,2.86,4.773],doorX=-4.25;
    wall(-7,6,-2.73,3.51,0,[...bays.flatMap(q=>[[q,2,1.37,1.72],[q,-1.34,1.31,1.36]]),[doorX,1.41,1.86,2.81]]);
    for(const u of bays){
      win(u,2,0,1.378,1.728,u===bays[2]);
      win(u,-1.339,0,1.32,1.342,false,0xaca792);
    }
    win(-6.32,1.96,0,1.08,1.72,true);
    door(doorX,.008,0,1.79,2.76,0x6b6864,2);
    for(const y of [-.133,-2.63,3.42]){
      box(-.5,y,0,13.154,.113,.189,y>0?0x484139:0x6a5a4d,.672);
      box(-.5,y-.091,.051,13.058,.084,.161,0x403734,.521);
      if(y<-.4)box(-.5,y+.107,.007,13.044,.061,.248,0xb29c7b,.922);
    }
    // The lower looking wall ends in two bays under the living floors.
    wall(-7,.794,-6.53,-2.71,0,[],true);
    wall(5.043,6,-6.53,-2.71,0,[],true);
    wall(.751,1.276,-5.55,-2.71,0);
    wall(2.871,3.416,-5.55,-2.71,0);
    for(const x of [2.069,4.238]){
      box(x,-3.86,-1.316,1.72,2.69,.111,0x1d1918);
      for(const side of [-1,1])box(x+side*.852,-3.95,-.591,.085,2.61,1.34,0x494034,.98);
      box(x,-2.781,-.554,1.8,.178,1.41,0x443732,.87);
      box(x,-5.065,-.518,1.78,.101,1.67,0x77644e,.99);
      for(let j=0;j<7;j++)box(x-.72+j*.24,-3.881,-.99,.222,2.33,.073,0x2b2120,.85);
    }
    for(const side of [-1,1]){
      frame(side===1?6:-7,side===1?0:-8.4,side===1?-PI/2:PI/2);
      wall(0,8.4,-5.72,-2.73,0,[],true);
      wall(0,8.4,-2.73,3.51);
      if(side===1){
        door(.991,.02,0,1.22,2.45,0x7a5442);
        for(const u of [2.925,4.975,7.038])win(u,1.897,0,1.248,1.7,u===4.975);
      }else{
        for(const u of [1.44,4.11,6.82])win(u,1.925,0,1.28,1.7,u===1.44);
      }
      box(4.2,3.413,0,8.442,.155,.211,0x635543);
      box(4.2,-.087,0,8.421,.164,.2,0x716551);
    }
    frame(6,-8.4,PI);wall(0,13,-5.65,-2.73,0,[],true);wall(0,13,-2.73,3.51);
    for(const u of [1.374,3.79,6.45,9.153,11.72]){
      win(u,1.937,0,1.324,1.704,u===6.45);
      win(u,-1.273,0,1.21,1.293);
    }
    frame();
    // Zinc hip roof with folded seams, ridge and low vents.
    const roofEdge=3.637,roofTop=4.708;
    const eaves=[[-7.284,roofEdge,.317],[6.302,roofEdge,.317],[6.302,roofEdge,-8.684],[-7.284,roofEdge,-8.684]];
    const ridge=[[-2.83,roofTop,-4.174],[1.802,roofTop,-4.174]];
    box(-.49,3.506,-4.181,13.474,.195,8.875,0x3d3431,.6);
    for(let j=0;j<4;j++){
      const A=eaves[j],B=eaves[(j+1)%4],ci=[0,1,1,0][j],D=ridge[ci],E=ridge[[1,1,0,0][j]];
      const blend=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
      face([A,B,E,...(D===E?[]:[D])],j%2?0x62656b:0x67696c,.562);
      const U=sub(B,A),len=hypot(...U),axis=unit(U),k=axis.reduce((acc,e,i)=>acc+e*(D[i]-A[i]),0);
      const back=axis.reduce((acc,e,i)=>acc+e*(B[i]-E[i]),0);
      for(let i=1;i<=Math.floor(len/.654);i++){
        const t=.65*i;
        if(t>len-.071)continue;
        const s=blend(A,B,t/len);let h;
        if(t<=k)h=blend(A,D,t/k);else if(t>=len-back)h=blend(B,E,(len-t)/back);else h=blend(D,E,(t-k)/(len-back-k));
        rod(s,h,.018,0x414447,5);
      }
      rod(A,D,.052,slate,6);rod(A,B,.061,0x383634,7);
    }
    rod(...ridge,.059,0x545557,8);
    for(const x of [-4.314,1.242]){
      const y=4.802;
      box(x,4.262,-2.45,.306,.928,.46,0x514e4b,.6);
      for(const u of [-.123,.123])box(x+u,y-.111,-2.45,.036,.243,.475,slate);
      box(x,y,-2.45,.439,.064,.581,0x353531);
      rod([x-.145,y,-2.699],[x+.145,y,-2.699],.071,slate,8);
    }
    for(const side of [-1,1]){
      const x=side>0?6.08:-7.05;
      link([[x-.14*side,3.616,.309],[x,3.59,.247],[x,3.309,.102],[x,.331,.101],[x,.167,.187]],.046,0x4b4742,9);
      for(const h of [.43,2.73])rod([x,h,.042],[x,h,.169],.062,0x43362c);
    }
    // The taller steel canopy folds down over the entry lane and rests on two posts.
    box(-3.698,3.42,1.053,7.306,.106,2.721,edge,.327);
    box(-3.698,3.482,1.086,7.43,.056,2.928,0x6e737a,.653);
    for(let j=0;j<11;j++)box(-7.36+j*.72,3.534,1.064,.023,.047,2.943,0x454641);
    box(-3.698,3.304,2.377,7.232,.178,.155,0x403831);
    for(const u of [-6.399,-1.801]){
      rod([u,-1.643,2.271],[u,3.42,2.271],.103,0x8a857e,11);
      rod([u,3.251,2.271],[u,3.385,2.271],.122,iron,11);
      rod([u,-1.583,2.271],[u,-1.336,2.271],.129,0x605850,11);
    }
    box(-4.113,-.085,1.107,7.796,.166,2.061,0x796854,.704);
    box(-4.113,-.209,1.973,7.642,.117,.131,iron);
    for(const u of [-6.826,-3.249,-.471])rod([u,-1.582,1.948],[u,-.143,1.948],.074,0x554334);
    for(let i=0;i<9;i++){
      const t=-(i+1)*.17;
      box(doorX,(-1.656+t)*.5,2.11+(i+.5)*.288,1.924,1.656+t,.29,tint(0x776b5b,.92+random()*.18),.95);
      box(doorX,t-.018,2.11+(i+1)*.288,1.965,.034,.052,0x8e8070,.941);
    }
    function rail(x,z,ex,ez,y=0,ey=y,curve=false){
      const len=hypot(x-ex,z-ez),count=Math.ceil(len/.172),ux=(ex-x)/len,uz=(ez-z)/len;
      const P=(t,h,b=0)=>[x+t*(ex-x)-b*uz,y+(ey-y)*t+h,z+t*(ez-z)+b*ux];
      for(const v of [.123,.952])rod(P(0,v),P(1,v),v>.5?.028:.014,rust,6);
      for(let i=0;i<=count;i++){
        const t=i/count;
        if(!i||i===count||i%10===0)rod(P(t,-.054),P(t,.97),.026,rust,6);
        else if(curve)link([P(t,.123),P(t,.333,.088),P(t,.63),P(t,.952)],.0095,tint(rust,.83+random()*.32),4);
        else rod(P(t,.123),P(t,.952),.011,tint(rust,.83+random()*.31),4);
      }
    }
    rail(-7.857,2,-5.204,2);rail(-3.294,2,-.25,2);rail(-.25,2,-.25,.16);
    for(const x of [-5.196,-3.304])rail(x,2,x,4.663,0,-1.531);
    rail(-7.828,2,-7.828,.071);
    // Sun deck over the masonry annex, looking across the valley.
    frame();
    wall(6,9.32,-5.56,-.08,-.136,[],true);
    wall(6,9.32,-11.7,-5.53,-.136,[],true);
    door(6.739,-5.105,-.136,.864,2.018,0x764536);
    win(6.885,-1.811,-.136,.951,.528,false,0xb9b5ac);
    frame(9.341,-.13,-PI/2);wall(0,8.245,-5.68,-.073);wall(0,8.245,-11.7,-5.68,0,[],true);
    for(const x of [2.46,5.576])win(x,-1.583,0,1.13,1.373);
    frame(9.344,-8.379,PI);wall(0,3.39,-5.85,-.07);wall(0,3.39,-11.7,-5.85,0,[],true);
    frame();box(7.696,-.108,-4.18,3.38,.19,8.566,0x5c3c30,.665);
    const deck=[0xb67445,0xad6b42,0xa46846,0x9e6143,0xa5724f,0xa56d4c];
    for(let i=0;i<3;i++)for(let j=0;j<6;j++){
      const x=6.59+i*1.109,z=-.621-j*1.414;
      box(x,-.022,z,1.106,.044,1.411,pick(deck),.884);
      for(const f of [-1,1])rod([x+f*.499,.002,z-.651],[x+f*.499,.009,z-.651],.013,0x613827,6);
    }
    for(let j=0;j<13;j++){
      const x=6.08+j*.254;
      box(x,.505,.088,.254,1.113,.034,tint(0x754531,.9+.094*random()),.93);
    }
    rail(6.03,.076,9.323,.076,0,0,true);
    rail(9.302,.076,9.302,-8.397,0,0,true);
    rail(9.302,-8.397,6.022,-8.397,0,0,true);
    for(const x of [6.174,9.188])for(const z of [-.066,-8.228])rod([x,-.092,z],[x,1.61,z],.038,iron,7);
    rod([9.104,.026,-.561],[9.104,2.46,-.561],.041,0x805230,7);
    rod([9.124,1.265,-.56],[9.028,1.284,-.959],.047,slate,7);
    rod([8.831,0,-3.075],[8.918,2.423,-3.027],.038,0x86572e,8,.031);
    link([[9.104,2.46,-.56],[8.869,2.208,-4.371],[9.186,1.57,-8.221]],.007,0x221e1b,4);
    link([[-7.03,3.474,-.036],[-2.106,3.083,.136],[5.79,3.414,.166],[9.128,2.463,-.561]],.009,0x2b2319,4);
    // Pressed parabolic reflector, rim, LNB and its cable.
    {
      const center=[8.926,1.531,-.944],n=unit([-.761,.217,.747]),u=unit(cross(n,[0,1,0])),v=cross(u,n);
      function ring(t,r=1,h=r*r*.117){
        return center.map((q,k)=>q+h*n[k]+r*(.412*cos(t)*u[k]+.488*sin(t)*v[k]));
      }
      for(let i=0;i<26;i++){
        const a=i*tau/26,b=(i+1)*tau/26;
        for(let j=0;j<4;j++){
          const r=j/4,k=r+.25;
          face(j?[ring(a,r),ring(a,k),ring(b,k),ring(b,r)]:[center,ring(a,k),ring(b,k)],tint(0xd3cfbc,.947+random()*.036),.517);
        }
        rod(ring(a),ring(b),.012,0x776759,4);
      }
      rod(ring(-PI/2),ring(-PI/2,.38,.491),.016,rust,5);
      rod(ring(-PI/2,.38,.491),ring(-PI/2,.34,.42),.047,0x797d80,9);
      link([ring(-PI/2,.38,.491),[8.579,.217,-.615],[9.112,.142,-1.037],[9.101,1.297,-.559]],.009,iron,4);
    }
    layer='detail';
    // Broom, enamel bowls and a chair left on the terrace.
    rod([6.319,.212,-1.814],[6.16,1.13,-1.919],.016,0x996a37,7);
    for(let j=0;j<19;j++)rod([6.317,.296,-1.824],[6.303+random()*.132,.014,-1.816+(random()-.5)*.246],.008,pick([0x865c32,0xb4884e,0x63421d]),4,.011);
    for(const [x,z,r,c] of [[6.461,-2.239,.192,0x81495b],[6.433,-2.821,.146,0xadb2a6],[6.834,-2.751,.134,0x616754]]){
      rod([x,.017,z],[x,.113,z],.089,c,14,r);
      rod([x,.112,z],[x,.117,z],r*.891,0xc3b48d,14);
    }
    rod([6.326,.019,-2.411],[6.326,.259,-2.411],.039,0xe4e3d9,7,.033);
    rod([6.326,.259,-2.411],[6.326,.289,-2.411],.022,0x225c8a,7);
    rod([6.459,.119,-2.228],[6.527,.206,-3.311],.013,0x448ca4,6);
    const chair=(x,y,z)=>{
      for(const d of [-1,1])for(const f of [-1,1])rod([x+d*.212,y,z+f*.204],[x+d*.176,y+(d<0?.899:.422),z+f*.163],.02,0x4f3727,5);
      box(x,y+.424,z,.424,.047,.429,0x846044,.641);box(x-.192,y+.809,z,.056,.168,.421,0x815330,.514);
    };
    chair(6.588,0,-7.136);
    // Hung laundry on the line visible from below the house.
    link([[6.239,1.958,-8.19],[7.659,1.881,-8.256],[9.154,1.784,-8.311]],.009,iron,4);
    for(let j=0;j<4;j++){
      const x=6.247+j*.727,h=1.943-j*.043,len=[1,.697,.83,.512][j];
      const cloth=[0xe5ded2,0xc8a8ae,0xe6dbbb,0x88a9af][j];
      const panel=(a,b)=>[x+a*.61,h-b*len,-8.199-.092*b+.026*sin(a*24+1.7*b)+.028*cos(9*a-j)];
      for(let k=0;k<12;k++){
        const t=k/12,u=(k+1)/12;
        for(const b of [0,.5])face([panel(t,b),panel(u,b),panel(u,b+.5),panel(t,b+.5)],tint(cloth,.959+.058*sin(24*t)),.214);
      }
      for(const a of [.061,.92])box(...panel(a,0),.023,.079,.033,0xad7852);
    }
    layer='shell';
    // Terraced yard. The upper stair and the diagonal retaining wall meet the
    // landing at the same elevation and do not float on a sloping host tile.
    frame(-.501,6.322,-PI/2);
    wall(0,6.305,-6.63,-1.526,0,[],true);
    for(let i=0;i<9;i++){
      const u=.365+i*.699;
      box(u,-1.457,0,.683,.138,.464,0x8c8378,.946);
      if(i%2===0){
        wall(u-.178,u+.178,-1.41,-.673,0,[],true);
        box(u,-.649,-.011,.477,.127,.493,0x958a77,.994);
      }
    }
    frame();
    for(const h of [-.937,-1.236])rod([-.573,h,.24],[-.573,h,6.36],.028,rust,6);
    const lower=-5.10;
    for(let j=0;j<21;j++){
      const t=-1.53-(j+1)*.17;
      box(-.465+(j+.5)*.257,(lower+t-.177)*.5,7.26,.258,t-lower+.177,1.751,tint(0x8f8271,.93+random()*.086),1);
      box(-.465+(j+1)*.257,t-.026,7.26,.068,.053,1.795,0xbfac88,.846);
    }
    for(const z of [6.39,8.143])rail(-.511,z,4.922,z,-1.53,lower);
    // Grey double sheet-metal gate, side stair, iron handrail and a high gas service.
    // Dry-stacked fragments with wavy beds, split faces and brick repairs.
    function fieldstone(l,r,b,t,z){
      const base=max(b,-6.55);
      box((l+r)/2,(b+t)/2,z-.102,r-l,t-b,.21,0x897963,1);
      const course=(x,y)=>y+.044*sin(4*x+.51*y)+.028*cos(8*x+y)+.021*sin(2.73*x+2*y);
      function fragment(x,u,y,v,col){
        const w=u-x,h=v-y,d=.048+.065*random();
        const rock=(a,b,p=0)=>[x+w*a,course(x+w*a,y+h*b),z+p];
        const outline=[rock(.087,0),rock(.587,.042*random()),rock(.936,.039),rock(.992,.495*random()+.19),rock(.839+.145*random(),.944),rock(.318+.404*random(),1),rock(.179*random(),.86+.127*random()),rock(.011,.351+.383*random())];
        const front=outline.map(([a,b])=>[a+.05*(x+u-2*a),b+.057*(v+y-2*b),z+d+.033*random()]);
        const center=rock(.429+.268*random(),.4+.32*random(),d+.036);
        for(let j=0;j<8;j++){
          const next=(j+1)%8;
          face([outline[j],outline[next],front[next],front[j]],tint(col,.84+.113*random()),1);
          face([front[j],front[next],center],tint(col,.974+.055*random()),1);
        }
      }
      for(let y=base;y<t-.013;){
        const h=.179+.189*random(),v=y+h+.15>t?t:y+h;
        for(let x=l;x<r-.03;){
          const w=.306+.51*random(),u=x+w+.206>r?r:x+w;
          const split=y< -4.68&&random()<.591||random()<.207;
          if(split){
            const h=y+(.29+.458*random())*(v-y);
            fragment(x,u,y,h,tint(pick(rubble),1.235));
            fragment(x,u,h,v,tint(pick(rubble),1.18));
          }else fragment(x,u,y,v,tint(pick(rubble),1.035+.33*random()));
          x=u;
        }
        y=v;
      }
    }
    fieldstone(-.53,3.161,-9.86,-3.364,8.498);
    fieldstone(5.29,10.274,-9.86,-3.364,8.498);
    for(const [x,y,num] of [[6.327,-4.841,6],[7.644,-5.26,3],[5.634,-5.341,3],[8.759,-3.91,3]]){
      for(let j=0;j<num;j++)ashlar(x+j*.244,x+(j+1)*.244-.009,y,y+.123,8.628,pick([0xb06845,0xc18552,0xd39563,0x9a5032]));
    }
    for(const x of [3.179,5.288]){
      box(x,-4.169,8.546,.157,1.986,.37,0x968571,.974);
      box(x,-3.169,8.536,.318,.158,.486,0xaa9780,.947);
    }
    for(const s of [-1,1]){
      const x=4.226+s*.493;
      box(x,-4.155,8.554,.973,1.881,.108,s<0?0xbdcad3:0xbcccdb,.725);
      for(const h of [-5.062,-3.239])box(x,h,8.626,.975,.044,.052,0x69777f,.736);
      for(const t of [-.441,0,.441])box(x+t,-4.155,8.618,.043,1.88,.043,0x747c7e,.676);
    }
    box(4.229,-4.154,8.665,.199,.042,.06,0x4a4441);
    fieldstone(3.074,5.409,-7.64,-5.13,9.681);
    ashlar(4.72,5.173,-5.65,-5.517,9.811,0xc69446);
    box(4.241,-5.143,9.096,2.356,.086,1.309,0x918071,.916);
    for(let k=0;k<6;k++){
      const y=-5.10-.17*(k+1);
      box(5.418+k*.316+.158,(y-6.488)*.5,9.106,.323,y+6.488,1.207,0x8c8171,.956);
    }
    rail(3.091,9.684,5.39,9.684,lower);
    rail(5.39,9.684,7.28,9.684,lower,-6.12);
    rail(3.091,8.627,3.091,9.684,lower);
    link([[-.78,-2.446,8.483],[2.639,-2.446,8.483],[2.639,-1.88,8.483],[2.718,-1.819,8.483],[6.119,-1.819,8.483],[6.204,-1.897,8.483],[6.204,-2.677,8.483],[10.46,-2.677,8.483]],.039,0xafa15c,7);
    for(const x of [1.068,7.489,9.774])rod([x,-3.539,8.521],[x,-2.438-(x>4?.243:0),8.521],.029,iron,6);
    frame(10.099,8.493,-PI/2);
    wall(0,17.413,-12.536,-5.135,0,[],true);
    for(let j=0;j<17;j++)box(j+.5,-5.097,0,.983,.167,.334,0x958473,.891);
    frame();rail(10.073,8.404,10.073,.011,lower);
    // The original well belongs to the property. The upgrade restores the
    // hoist and adds the pump, leaving the stone ring in place in every save.
    const wx=6.874,wz=4.431;
    layer='wellBase';
    for(let j=0;j<5;j++){
      const y=lower+j*.184;
      for(let i=0;i<15;i++){
        const a=tau*(i+j*.5)/15,b=a+tau/15-.018,h=.173,r=.769+random()*.028;
        const W=(k,t,s)=>[wx+cos(k)*t,y+s,wz+sin(k)*t];
        const col=tint(pick(j===4?cream:rubble),.894+random()*.142);
        const A=W(a,r,0),B=W(a,r,h),C=W(b,r,h),D=W(b,r,0),E=W(a,.547,0),F=W(a,.547,h),G=W(b,.547,h),H=W(b,.547,0);
        face([A,B,C,D],col,1);face([B,F,G,C],tint(col,1.092),.86);
        face([H,G,F,E],tint(col,.563),.85);face([A,E,F,B],col);face([D,C,G,H],col);
      }
    }
    rod([wx,lower+.043,wz],[wx,lower+.319,wz],.559,0x2c5250,24,.559,-.52);
    for(const side of [-1,1])box(wx+side*.683,lower+1.51,wz,.089,1.773,.109,0x6c543b,.784);
    rod([wx-.846,lower+1.697,wz],[wx+.944,lower+1.697,wz],.066,0x86644b,12);
    link([[wx+.952,lower+1.697,wz],[wx+.952,lower+1.422,wz],[wx+1.13,lower+1.422,wz]],.029,rust);
    rod([wx-.105,lower+1.697,wz],[wx+.102,lower+1.697,wz],.099,0xc2a87d,9);
    rod([wx,lower+.449,wz+.05],[wx,lower+1.722,wz+.09],.012,0x97764e,5);
    rod([wx,lower+.381,wz],[wx,lower+.69,wz],.11,0x737777,12,.157);
    rod([wx,lower+.676,wz],[wx,lower+.697,wz],.157,0x353734,12);
    layer='well';
    for(const side of [-1,1]){
      const quad=[[wx-.942,lower+2.588,wz],[wx+.942,lower+2.588,wz],[wx+.942,lower+2.208,wz+side*.924],[wx-.942,lower+2.208,wz+side*.924]];
      face(quad,0x685e54,.913);
      rod(quad[2],quad[3],.046,0x614b39,6);
      for(let i=0;i<10;i++)rod([wx-.941+i*.211,lower+2.598,wz],[wx-.941+i*.211,lower+2.207,wz+side*.926],.016,0x413c34,5);
    }
    box(wx,lower+2.413,wz,1.882,.177,.125,0x533923);
    link([[wx-.88,lower,wz+.315],[wx-.88,lower+1.165,wz+.315],[wx-.902,lower+1.165,wz+.817],[wx-.901,lower+.995,wz+.817]],.032,0x697575,8);
    box(wx-.88,lower+.167,wz+.769,.566,.306,.649,0x786755,.816);
    box(wx-.88,lower+.325,wz+.769,.431,.019,.527,0x557371,-.723);
    layer='flooring';
    box(-4.27,.015,1.096,6.573,.029,1.589,0xab8e6a,.959);
    for(let i=0;i<11;i++)box(-7.247+.586*i,.037,1.083,.577,.023,1.568,tint(0xb58e6f,.873+.227*random()),.826);
    for(const u of [-5.648,-2.857]){
      box(u,2.299,.204,.204,.317,.141,0xffca7f,-2.76);
      for(const v of [2.123,2.478])box(u,v,.204,.322,.057,.225,iron);
    }
    layer='upper';
    // Reclaimed attic lights and a restored window sill, no fictitious fourth storey.
    for(const u of [.936,2.86,4.773]){
      box(u,1.07,.233,1.138,.207,.234,0x8f4931,.749);
      for(let j=0;j<11;j++){
        const x=u+.937*(random()-.5),h=1.23+.259*random();
        rod([x,1.143,.284],[x+.028,h,.228],.019,0x486126,4,.037);
        rod([x,h,.234],[x,h+.07,.245],.059,pick([0xa93630,0xe3c478,0xd6ccc4]),6,.024);
      }
    }
    layer='balcony';
    chair(8.47,0,-6.84);
    rod([7.794,0,-6.56],[7.794,.684,-6.56],.058,0x523c2d,6);
    rod([7.794,.672,-6.56],[7.794,.723,-6.56],.491,0x8c6a43,16);
    for(const u of [7.522,8.046])rod([u,.733,-6.56],[u,.852,-6.56],.04,0xd4d8cd,9,.054);
    for(let j=0;j<15;j++)box(7.804,.019,-5.516+j*.169,1.76,.018,.17,[0x7e3733,0x4d3942,0xb18454,0x4d3942,0x7e3733][j%5]);
    // Lower garden and cattle are optional, using the bake from the same game.
    frame();layer='garden';
    for(let i=0;i<2;i++){
      box(8.858,lower+.073,2.256+i*3.09,1.292,.167,2.606,0x54412d,.976);
      for(const s of [-1,1])box(8.858+s*.637,lower+.134,2.256+i*3.09,.062,.286,2.718,0x76543b,.782);
      for(let k=0;k<16;k++){
        const x=8.572+.598*(k%2),z=1.167+3.09*i+.302*Math.floor(k/2);
        for(let f=0;f<5;f++){
          const alpha=tau*f/5,t=.121+.078*random();
          const leaf=[x+t*cos(alpha),lower+.297+random()*.142,z+t*sin(alpha)];
          const left=[leaf[0]-.086*sin(alpha),leaf[1]-.069,leaf[2]+.086*cos(alpha)];
          const right=[leaf[0]+.086*sin(alpha),leaf[1]-.069,leaf[2]-.086*cos(alpha)];
          face([[x,lower+.143,z],left,leaf,right],pick([0x566e2c,0x476423,0x70813d]),.597);
        }
        rod([x,lower+.177,z],[x,lower+.29,z],.067,i?0x9e4728:0x9fac4a,7,.044);
      }
    }
    layer='cow';
    box(1.913,lower+.198,4.674,1.765,.39,.349,0x715a43,.954);
    box(1.913,lower+.385,4.674,1.626,.036,.278,0xb8984b,.78);
    const toggled=[];
    const cow=rooms?.get(12);
    if(cow){
      const o=new T.Mesh(cow,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
      o.position.set(2.52,lower,3.209);o.rotation.y=-.55;o.name='cow';o.castShadow=o.receiveShadow=true;
      toggled.push(o);long.add(o);
    }
    // Young trees take root behind the lower wall. Keep the crowns high
    // enough for the stair approach and leave the view through the gate open.
    const crowns=[],saplings=[[.571,5.59,4.798,1.03],[7.272,7.563,4.676,1.649],[9.278,7.464,5.891,1.227],[2.154,9.018,1.798,.694]];
    layer='detail';
    for(const [x,z,h,w] of saplings){
      const base=z>8.5?-6.12:lower,trunk=[x-.081,base+h*.37,z-.061];
      const top=[x+.217,base+h*.93,z+.116];
      rod([x,base-.164,z],trunk,.082,0x554534,6,.053);
      rod(trunk,top,.054,0x504334,6,.021);
      for(let j=0;j<16;j++){
        const a=2.39*j,p=j/15;
        const spread=w*(.85+.37*random())*(1-.73*p);
        const pos=[x+spread*cos(a),base+h*(.528+p*.432)+random()*.382,z+spread*sin(a)];
        const start=trunk.map((s,k)=>s+p*.92*(top[k]-s));
        const bend=[pos[0]*.591+start[0]*.409,pos[1]-.154-.124*w,pos[2]*.522+start[2]*.478];
        rod(start,bend,.023,0x63523e,4,.017);
        rod(bend,pos,.017,0x534332,4,.006);
        crowns.push([...pos,w*.637+.195]);
      }
    }
    // Each optional layer can be changed without rebuilding the house.
    for(const [name,b] of sets){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      geo.setAttribute('color',new T.Uint8BufferAttribute(b.c,3,true));
      geo.setAttribute('wear',new T.Float32BufferAttribute(b.w,1));geo.setIndex(b.i);
      geo.computeBoundingSphere();
      const item=new T.Mesh(geo,mat);item.name=name;item.castShadow=item.receiveShadow=true;
      if(name==='detail')short.add(item);
      else if(name==='shell'||name==='wellBase')long.add(item);
      else{long.add(item);toggled.push(item)}
    }
    // Low native ground cover, crooked shoots and taller scrub at the foot of
    // the rough gate wall, all from the same atlas as the village hillsides.
    if(loader){
      const a=[],n=[],uv=[],rgb=[],idx=[];
      function spray(x,y,z,angle,width,h,plant,tone){
        const first=a.length/3,c=cos(angle),s=sin(angle);
        for(const t of [0,.56,1])for(const sign of [-1,1]){
          const lateral=width*sign*(.34+.16*t),bend=.24*h*t*t;
          a.push(x+c*lateral-s*bend,y+h*(t-.11),z+s*lateral+c*bend);
          n.push(c*.46*sign,.89,s*.46*sign);
          const l=tone*(.77+.44*t);
          if(plant>=8)rgb.push(.773*l,.718*l,.861*l);
          else rgb.push(.869*l,.881*l,.887*l);
          uv.push((plant%4+.5+.488*sign)*.25,(Math.floor(plant/4)+.988-.977*t)*.25);
        }
        for(const i of [first,first+2])idx.push(i,i+2,i+1,i+1,i+2,i+3);
      }
      function patch(x,z,h,w,bush=false){
        const pt=point(x,z);
        const y=terrain?.(pt.x,pt.z)??Y+grade(x,z,-5.6-.453*x);
        const count=bush?19:4;
        for(let j=0;j<count;j++){
          const k=j*2.401+random()*.214;
          const u=bush?w*random()*.368:.036;
          const kind=bush?8+Math.floor(random()*8):random()<.054?4+Math.floor(random()*4):Math.floor(random()*4);
          spray(x+u*cos(k),y-Y+.014,z+u*sin(k),k,w*(.517+.542*random()),h*(.672+.417*random()),kind,.633+.259*random());
        }
      }
      for(const [x,y,z,w] of crowns){
        for(let j=0;j<15;j++){
          const k=2.39*j,u=w*random()*.465;
          const plant=8+Math.floor(random()*8);
          spray(x+u*cos(k),y-w*random()*.588,z+u*sin(k),k,w*(.519+.315*random()),w*(.499+.437*random()),plant,.794+random()*.425);
        }
      }
      for(let j=0;j<324;j++){
        let x=-7.84+random()*17.73,z=.137+random()*7.81;
        if(x<-.56){
          if(x> -5.44&&x< -2.981||z>5.597&&x< -1.119)continue;
        }else if(x<.061||z>6.21&&x<5.55||hypot(wx-x,wz-z)<.851||x>8.117||z<1.74)continue;
        patch(x,z,.082+.271*random(),.278+.393*random());
      }
      for(let j=0;j<357;j++){
        const x=.674+random()*8.97,z=8.792+random()*1.794;
        if(x>2.84&&x<7.513&&z<9.94)continue;
        const scale=(x>4.6&&x<7.418)?.487:1;
        patch(x,z,scale*(.228+.641*random()),scale*(.352+.317*random()));
        if(j%2===0){
          const g=point(x,z),b=(terrain?.(g.x,g.z)??Y+grade(x,z,-5.6-.453*x))-Y;
          spray(x,b,z,random()*tau,.373+random()*.416,.355+random()*.461,pick([1,2,2,7]),1.021);
        }
      }
      for(const [x,z,h,w] of [[.29,1.89,1.1,.88],[9.13,7.033,1.465,1.277],[2.172,9.38,1.232,1.414],[1.056,9.339,1.271,1.229],[7.887,8.991,.712,.663],[9.146,9.177,.936,.652],[2.285,6.024,1.366,1.126],[8.962,7.827,1.177,.863],[.217,5.879,1.337,.983],[-6.223,1.322,.615,.71],[-1.016,2.319,.541,.558],[-.999,4.739,.344,.346]])patch(x,z,h,w,true);
      const leaves=new T.BufferGeometry();
      for(const [name,data,d] of [['position',a,3],['normal',n,3],['color',rgb,3],['uv',uv,2]])leaves.setAttribute(name,new T.Float32BufferAttribute(data,d));
      leaves.setIndex(idx);
      const turf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.212,alphaToCoverage:true});
      turf.customProgramCacheKey=()=>'estate-foliage-v3';
      turf.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader
          .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
          .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb/=max(.876,diffuseColor.a);totalEmissiveRadiance=diffuseColor.rgb*.142;');
      };
      const plants=new T.Mesh(leaves,turf);plants.visible=false;plants.receiveShadow=true;plants.name='Нижний двор';short.add(plants);
      loader.load('highland/scape/herbarium.webp?v=15',t=>{
        t.flipY=false;t.anisotropy=4;turf.map=t;turf.needsUpdate=true;plants.visible=true;
      });
    }
    sets.clear();
    let farm={};
    function update(p){
      farm=p.yardFarm||p.farm||{};
      const range=hypot(p.x-X,p.z-Z);
      root.visible=!p.inside&&range<163;
      short.visible=range<41;
      night.value=1-max(0,min(1,1.62*sin(((p.hour??12)-6)*PI/13)));
      for(const o of toggled)o.visible=!!farm[o.name];
    }
    function walk(x,z){
      if(x>=6&&x<=9.37&&z>=-8.432&&z<=.071)return 0;
      if(x>=-8.023&&x<=-.208&&z>=-.03&&z<=2.114)return 0;
      if(abs(x-doorX)<1.022&&z>=2.114&&z<=4.706)return -.17*min(9,1+Math.floor((z-2.114)/.288));
      if(x>=-.465&&x<=4.932&&abs(z-7.26)<.89)return -1.53-.17*min(21,1+Math.floor((x+.465)/.257));
      if(z>=8.532&&z<=9.7&&x>=3.069&&x<7.313)return x<=5.42?lower:lower-.17*min(6,1+Math.floor((x-5.42)/.316));
      if(x>=3.109&&x<5.396&&z>=8.09&&z<8.55)return lower;
      return null;
    }
    function surface(x,z){
      if(abs(x-X)>18||abs(z-Z)>18)return null;
      const h=walk(...local(x,z));return h===null?null:Y+h;
    }
    function barrier(X0,Z0,r=.2,h){
      if(abs(X0-X)>18||abs(Z0-Z)>18)return false;
      const [x,z]=local(X0,Z0);
      const rect=(l,t,k,b)=>{const dx=max(0,l-x,x-k),dz=max(0,t-z,z-b);return dx*dx+dz*dz<=r*r};
      const dot=(u,v,q)=>hypot(u-x,v-z)<=q+r;
      const y=h==null?-Infinity:h-Y,walkHeight=walk(x,z);
      if(y>4.91)return false;
      if(rect(-7.087,-8.467,6.096,.203)){
        const ridge=3.638+1.073*ramp(0,4.45,max(0,min(x+7.27,6.31-x,z+8.67,.317-z)+r));
        if(y<ridge+.187)return true;
      }
      if(y>0&&y<=3.529&&rect(-7.417,-.165,-.032,2.483)&&y+1.75>3.304)return true;
      if(y<3.42&&(dot(-6.399,2.271,.123)||dot(-1.801,2.271,.123)))return true;
      if(y>2.593)return false;
      if(rect(6,-8.43,9.372,.084)){
        if(y<-.092)return true;
        if((y<1.036&&(x>9.303-r||z<-8.356+r||z>.049-r))||dot(9.031,-.751,.18))return true;
        if(farm.balcony&&y<.866&&dot(7.79,-6.55,.387))return true;
      }
      if(y<-.655&&rect(-.667,.005,-.336,6.331))return true;
      if(y<.989){
        if(rect(-7.91,.061,-7.731,2.02)||rect(-7.856,1.946,-5.207,2.112)||rect(-3.299,1.946,-.17,2.112))return true;
        if(y<-.144&&rect(-7.957,.056,-.211,2.122)&&walkHeight!==0&&abs(x-doorX)>1.001)return true;
        if(y<1-ramp(2,4.68,z)*1.53&&(rect(-5.224,2.014,-5.155,4.685)||rect(-3.328,2.014,-3.252,4.685)))return true;
      }
      if(y<-.51-3.57*max(0,min(1,(x+.533)/5.477))&&
        (rect(-.539,6.318,4.923,6.43)||rect(-.539,8.1,4.923,8.181)))return true;
      if(y< -1.763&&rect(-.534,8.372,10.272,8.702))return true;
      if(y< -4.09&&(rect(3.033,9.648,7.31,9.729)||rect(3.049,8.61,3.15,9.719)))return true;
      if(y< -4.076&&rect(10.011,-8.889,10.28,8.542))return true;
      if(y< -2.86&&saplings.some(([u,v])=>dot(u,v,.101)))return true;
      if(y<(farm.well?-2.52:-2.71)&&dot(wx,wz,.81))return true;
      if(farm.shared&&y< -4.644&&(rect(8.12,.86,9.56,farm.secondBed?6.82:3.64)||farm.sheep&&dot(4.69,2.48,.49)||farm.hen&&dot(4.97,4.05,.21)))return true;
      if(farm.garden&&y< -4.644&&rect(8.18,.926,9.543,6.79))return true;
      if(farm.cow&&y< -3.423&&(dot(2.514,3.21,1.027)||rect(1.027,4.495,2.82,4.891)))return true;
      return false;
    }
    update({x:X,z:Z,hour:12});
    return {root,point,local,update,surface,barrier};
  }
  build.grade=grade;return build;
})();
