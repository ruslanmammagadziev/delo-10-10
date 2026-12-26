// Kubachi family house. Local +z faces the camera, y=0 is the upper doorstep.
// The two visible residential levels share one steeply terraced foundation.
window.KubachiEstate=(()=>{
  const {sin,cos,abs,min,max,hypot,PI}=Math,tau=2*PI;
  const ramp=(lo,hi,t)=>{const v=max(0,min(1,(t-lo)/(hi-lo)));return v*v*(3-2*v)};
  function grade(x,z,base){
    const main=(1-ramp(0,3.25,max(x-10.34,-9.2-z,z-9.717)))*ramp(-10,-8.17,x);
    const wing=ramp(7.96,9.1,z)*ramp(-10.65,-9.53,x)*(1-ramp(0,2.13,max(x-6.91,z-14.66)));
    const mask=max(main,wing);
    if(mask<=0)return base;
    const upper=-1.53,lower=-5.10;
    const path=upper+(lower-upper)*ramp(-.499,.247,x);
    const backCut=ramp(-5.75,-8.12,z)*ramp(-8.14,-6.18,x)*ramp(.15,-.77,x);
    const ledge=ramp(10.18,10.64,z);
    const original=path-1.71*backCut+.032*sin(z*2.43+x)*sin(x*3.8-z);
    // Cut into the hillside under the upper street; all treads are separate solid geometry.
    const strip=ramp(8.12,8.39,z)*ramp(-.56,.41,x);
    const soil=original+(lower-original)*max(ledge,strip);
    const apron=ramp(8.548,8.882,z)*ramp(-10.14,-9.13,x)*ramp(-.32,-1.33,x)*(1-ramp(10.21,10.672,z));
    const court=soil+(-1.574-soil)*apron;
    const cut=ramp(9.49,9.915,z)*ramp(-9.95,-9.482,x)*ramp(-5.28,-5.721,x);
    const lane=ramp(-11.56,-10.17,x)*ramp(-9.44,-9.72,x)*ramp(8.2,8.7,z)*(1-ramp(10.72,10.95,z));
    const y=base+(court+(lower-court)*cut-base)*mask;
    return y+lane*(-.95-.58*ramp(-10.32,-9.91,x)-y);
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
          if(p.z>8.75&&p.z<8.9&&p.x>-3.1&&p.x<-1.05&&p.y> -1.54&&p.y<.416){
            float scale=grit*.137+fine*.169+drip*.123;
            float bottom=1.-smoothstep(-1.522,-1.172,p.y-scale);
            float oxidised=1.-smoothstep(-1.509,-1.404,p.y-scale*1.31);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.887,.82),bottom*.85);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.505,.236,.116),oxidised*.935);
          }
          if(p.x>6.03&&p.x<11.09&&p.y>-.12&&p.y<.03){
            float pool=smoothstep(.053,.143,grit+.317*fine);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.413,.324,.285),pool*.43);
            totalEmissiveRadiance+=vec3(.053,.081,.11)*pool;
          }
          vec3 left=p-vec3(-6.31,1.79,.204);
          vec3 right=p-vec3(4.776,1.94,.175);
          float halo=1.53/(1.+dot(left,left)*1.59)+.39/(1.+dot(right,right)*2.18);
          totalEmissiveRadiance+=vec3(1.,.423,.079)*halo*estateDusk;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.963,1.,.879),smoothstep(.78,.96,g.g)*wear);
          if(eWear>2.9){
            float rim=min(min(p.z,1.127-p.z),min(p.y-.03,1.72-p.y));
            float tone=clamp(.48+grit*1.22+.88*fine+.36*drip,0.,1.);
            float chips=smoothstep(.77,.925,tone+.51*(1.-smoothstep(.0,.057,rim))+.29*(1.-smoothstep(.0,.26,p.y)));
            diffuseColor.rgb=mix(vColor.rgb*(.83+.29*tone),mix(vec3(.089,.031,.018),vec3(.334,.124,.047),tone),chips);
          }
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
      if(r>.045||end>.045||w<0){face(lo.reverse(),c,w);face(hi,c,w)}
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
            if(top< -5.323||rough&&top< -2.35&&z<8||C<-.5||S>.5&&top< -1.53||S<-.5&&top<-.2&&ox>5){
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
        for(const u of [2.925,4.975,7.038])win(u,1.897,0,1.43,1.87,u===4.975);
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
    // Full 5.10 x 12 m terrace. Keep the existing façade and all three annex windows.
    frame();
    wall(6,11.062,-5.56,-.08,-.136,[],true);
    wall(6,11.062,-11.7,-5.53,-.136,[],true);
    door(6.739,-5.105,-.136,.864,2.018,0x764536);
    win(8.825,-1.811,-.136,1.255,.635,false,0xb9b5ac);
    frame(11.062,-.13,-PI/2);wall(0,11.76,-5.68,-.073);wall(0,11.76,-11.7,-5.68,0,[],true);
    for(const x of [3.42,8.21])win(x,-1.583,0,1.42,1.62);
    frame(11.063,-11.89,PI);wall(0,5.08,-5.85,-.07);wall(0,5.08,-11.7,-5.85,0,[],true);
    frame(6,-11.89,PI/2);wall(0,3.57,-11.62,-.065,0,[],true);
    frame();box(8.55,-.108,-5.9,5.10,.19,12,0x5c3c30,.665);
    const deck=[0xb67445,0xad6b42,0xa46846,0x9e6143,0xa5724f,0xa56d4c];
    for(let i=0;i<5;i++)for(let j=0;j<8;j++){
      const x=6.513+i*1.016,z=-.659-j*1.493;
      box(x,-.022,z,1.013,.044,1.49,pick(deck),.884);
      for(const f of [-1,1])rod([x+f*.467,.002,z-.68],[x+f*.467,.009,z-.68],.013,0x613827,6);
    }
    for(let j=0;j<20;j++){
      const x=6.142+j*.25;
      box(x,.505,.088,.25,1.113,.034,tint(0x754531,.9+.094*random()),.93);
    }
    rail(6.03,.076,11.04,.076,0,0,true);
    rail(11.04,.076,11.04,-11.845,0,0,true);
    rail(11.04,-11.845,6.022,-11.845,0,0,true);
    rail(6.022,-11.845,6.022,-8.366,0,0,true);
    for(const x of [6.174,10.937])for(const z of [-.066,-11.708])rod([x,-.092,z],[x,1.61,z],.038,iron,7);
    rod([10.864,.026,-.561],[10.864,2.46,-.561],.041,0x805230,7);
    rod([10.884,1.265,-.56],[10.788,1.284,-.959],.047,slate,7);
    rod([10.691,0,-4.472],[10.697,2.423,-4.41],.038,0x86572e,8,.031);
    link([[10.864,2.46,-.56],[10.697,2.423,-4.41],[10.772,2.042,-8.71],[10.937,1.57,-11.71]],.007,0x221e1b,4);
    link([[-7.03,3.474,-.036],[-2.106,3.083,.136],[5.79,3.414,.166],[10.888,2.463,-.561]],.009,0x2b2319,4);
    // Pressed parabolic reflector, rim, LNB and its cable.
    {
      const center=[10.686,1.531,-.944],n=unit([-.761,.217,.747]),u=unit(cross(n,[0,1,0])),v=cross(u,n);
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
      link([ring(-PI/2,.38,.491),[10.339,.217,-.615],[10.872,.142,-1.037],[10.861,1.297,-.559]],.009,iron,4);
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
    chair(6.588,0,-10.54);
    // Hung laundry on the line visible from below the house.
    link([[6.239,1.958,-11.61],[8.37,1.858,-11.705],[10.914,1.784,-11.74]],.009,iron,4);
    for(let j=0;j<4;j++){
      const x=6.84+j*1.047,h=1.943-j*.043,len=[1,.697,.83,.512][j];
      const cloth=[0xe5ded2,0xc8a8ae,0xe6dbbb,0x88a9af][j];
      const panel=(a,b)=>[x+a*.61,h-b*len,-11.611-.092*b+.026*sin(a*24+1.7*b)+.028*cos(9*a-j)];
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
        if(abs(center[0]-1.38)>1.59||center[1]>-2.77){
          // Coplanar backing on the tall retaining runs, relief around the hatch.
          face(front,col,1);return;
        }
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
    // The upper gate and the grassy courtyard share a single grade.
    const wx=1.38,wz=10.72,street=-1.53,gx=-2.1,gz=8.77;
    const cx=-7.65,cz=11.83,turns=27,inner=.59,outer=1.96,rise=(street-lower)/turns;
    const cap=(x,y,z,w,d)=>box(x,y-.066,z,w,.132,d,0xa19985,.935);
    const slab=(x,y,z,w,d)=>box(x,y-.128,z,w,.256,d,0x897e6d,.86);
    // Retaining masonry, including a clear opening from the lower path to the beds.
    fieldstone(-.58,4.29,-5.45,-2.38,8.49);
    fieldstone(7.31,10.18,-8.91,-3.48,8.49);
    cap(8.75,-3.37,8.49,2.99,.39);
    frame(10.099,8.493,-PI/2);
    wall(0,8.523,-12.536,-5.135,0,[],true);
    for(let j=0;j<9;j++)cap(j+.47,-5.014,0,.952,.334);
    frame();rail(10.073,8.404,10.073,.011,lower);
    // The cut above the lower garden is capped at grade. Keep the old
    // street-side footpath to the porch open, including the left approach.
    slab(-2.854,street,9.71,14.182,2.02);
    slab(-6.38,street,11.241,1.37,1.193);
    for(const [l,r] of [[-5.421,-3.122],[-1.078,-.48]]){
      fieldstone(l,r,-1.88,-.34,gz);
      cap((l+r)/2,-.24,gz,r-l+.04,.373);
      frame(0,gz-.215,PI);wall(-r,-l,-1.69,-.323,0,[],true);frame();
    }
    for(const side of [-1,1]){
      const x=gx+side*1.039;
      box(x,street+.953,gz,.099,1.953,.149,0x76828b,.887);
      layer=side<0?'gateL':'gateR';
      const u=gx+.475*side;
      box(u,street+.956,gz+.015,.94,1.917,.073,side<0?0xaab5be:0xabb6bf,.756);
      for(const h of [street+.065,street+1.885])box(u,h,gz+.064,.934,.048,.045,0x697480,.726);
      for(const t of [-.437,0,.437])box(u+t,street+.96,gz+.071,.041,1.869,.047,0x747e85,.723);
      for(const h of [street+.35,street+1.646])box(gx+side*.912,h,gz+.123,.103,.158,.061,iron);
      box(gx+side*.113,street+.925,gz+.117,.137,.049,.099,iron);
      layer='shell';
    }
    // A single continuous clockwise flight. There is headroom under the entry
    // bridge so both the first and last steps occupy the same plan position.
    const helix=(r,t,h)=>[cx+r*cos(t),h,cz+r*sin(t)];
    rod([cx,lower-.23,cz],[cx,street,cz],.565,0x897660,20,.548,.932);
    for(let j=0;j<turns;j++){
      const a=tau*j/turns,b=tau*(j+1)/turns,h=street-rise*(j+1);
      const pts=y=>[helix(inner-.049,a,y),helix(inner-.049,b,y),helix(outer,b,y),helix(outer,a,y)];
      const top=pts(h),bottom=pts(h-.214);
      face(top,tint(0xad9e88,.918+random()*.138),1);face(bottom.slice().reverse(),0x594f43,.951);
      for(let k=0;k<4;k++)face([top[k],bottom[k],bottom[(k+1)%4],top[(k+1)%4]],0x847461,1);
      rod(top[1],top[2],.021,0xcebd9f,5);
      if(j%3===0)rod([cx,h-.089,cz],[cx,h-.047,cz],.579,0xb9aa93,18);
    }
    // Stepped dry stone lining masks the almost vertical cut under the street.
    // Individual courses wrap around the landing and end at the timber gate.
    function lining(l,r,t){
      box((l+r)/2,(lower+t)/2,-.106,r-l,t-lower,.189,0x554d43,1);
      for(let j=0;j<18;j++){
        const base=lower+j*.266;
        if(base>=t-.02)break;
        for(let a=l;a<r-.05;){
          const b=min(a+(a===l&&j%2?.293:.419+random()*.276),r);
          const lo=base+.009,hi=min(t,base+.254);
          const x=a+.007,u=b-.007,d=.016+random()*.039;
          const c=tint(pick(rubble),.967+.35*random());
          const corners=[[x,lo+.023,d],[x+.03,lo,d],[u-.038,lo,d],[u,lo+.027,d],
            [u,hi-.03,d],[u-.024,hi,d],[x+.027,hi,d],[x,hi-.022,d]];
          face(corners,c,1);
          face([[x,lo,-.016],[u,lo,-.016],corners[2],corners[1]],tint(c,.69),.947);
          face([corners[5],corners[6],[x,hi,-.014],[u,hi,-.014]],tint(c,.86),1);
          a=b;
        }
      }
    }
    frame(-9.574,10.35,-PI/2);lining(-5.06,.633,street-.14);
    frame(0,9.775);lining(-9.645,-5.791,street-.207);
    frame(-5.74,10,PI/2);lining(-.322,.734,street-.192);
    frame();
    // Face the outhouse on the last tread. A timber garden gate on the left
    // separates this small landing from the path along the retaining wall.
    const shed=-6.38,doorZ=14.58;
    frame(shed,doorZ,PI);
    for(const side of [-1,1]){
      wall(side*.69-.19,side*.69+.19,lower-.2,lower+2.294,0,[],true);
      box(side*.479,lower+1.018,.015,.077,2.041,.124,0x37271f,.647);
    }
    wall(-.514,.514,lower+2.025,lower+2.298,0,[],true);
    box(0,lower+1.009,-.032,.918,2.012,.051,shadow);
    for(let j=0;j<8;j++){
      const u=-.396+j*.113;
      box(u,lower+1.008,.014,.107,1.967,.067,tint(0x543522,.81+.334*random()),.992);
      for(const h of [.237,1.747])rod([u,lower+h,.044],[u,lower+h,.058],.013,0x29221c,5);
    }
    for(const h of [.221,1.744])box(-.304,lower+h,.065,.386,.058,.034,iron,.755);
    box(.348,lower+1.062,.098,.057,.219,.094,0x241e1a);
    for(let k=0;k<4;k++)box(-.117+.078*k,lower+1.793,.063,.043,.136,.033,0x241b15);
    for(const side of [-1,1]){
      frame(shed+side*.88,doorZ+.831,-side*PI/2);
      wall(-.857,.857,lower-.19,lower+2.201,0,[],true);
    }
    frame();box(shed,lower+1,doorZ+1.61,1.747,2.197,.125,0x918470,.962);
    // Three courses of lapped, corrugated fibre cement.
    for(let k=0;k<3;k++)for(let i=0;i<65;i++){
      const wave=(j,t)=>[shed-1.058+j*.0326,lower+2.424-.126*t+.043*cos(j*tau/6)+.019*k,doorZ-.212+t];
      const a=1.321-k*.697,b=a+.832;
      face([wave(i,a),wave(i,b),wave(i+1,b),wave(i+1,a)],tint(0x706e65,.89+.17*random()),.949);
      face([wave(i,a),wave(i+1,a),wave(i+1,a).map((v,j)=>j===1?v-.028:v),wave(i,a).map((v,j)=>j===1?v-.028:v)],0x47433d,.78);
    }
    // A single thin sheet hung from welded angles. Local +Z runs from
    // the hinge to the latch. Its opening arc lies on the stair side.
    const hingeX=-4.93,hingeZ=12.105,gateWidth=1.127;
    frame(hingeX,12.67,PI/2);
    wall(-1.966,-.598,lower-.18,lower+1.623,0,[],true);
    wall(.598,2.653,lower-.18,lower+1.623,0,[],true);
    for(const side of [-1,1]){
      box(side*.59,lower+.851,0,.046,1.761,.057,0x544840,.817);
      box(side*.59,lower+.851,.028,.056,1.761,.022,0x697b7a,.746);
    }
    frame();layer='gardenGate';
    box(0,.872,gateWidth*.5,.036,1.69,gateWidth,0x76b5d7,3);
    for(const y of [.059,1.67])box(0,y,.562,.056,.041,gateWidth,0x5989a2,3);
    for(const z of [.023,1.103])box(0,.857,z,.049,1.695,.036,0x6897ab,3);
    for(const y of [.248,1.414]){
      rod([0,y,-.002],[0,y+.139,-.002],.039,0x734532,8);
      box(-.033,y+.07,.084,.018,.051,.176,0x93513b,.914);
    }
    for(const side of [-1,1]){
      box(side*.027,.923,.978,.036,.179,.083,0x574d43,.856);
      rod([side*.026,.951,.978],[side*.101,.951,.978],.026,0x393c3d,8);
    }
    layer='gardenHandle';
    for(const side of [-1,1])rod([side*.101,0,.011],[side*.101,0,-.136],.021,0x35312c,8);
    layer='shell';
    // A shallow red steel hatch inset into the masonry, not a freestanding shaft.
    layer='wellBase';
    const top=street+.022;
    for(const [l,r,b,t] of [[-5.694,wx-.604,lower-.26,top],[wx+.604,4.247,lower-.26,top],
      [wx-.604,wx+.604,lower-.26,lower+.306],[wx-.604,wx+.604,lower+1.442,top]]){
      fieldstone(l,r,b,t,wz);
    }
    // Side and back of the elevated lane.
    frame(4.219,10.71,-PI/2);wall(0,2.321,lower-.264,street,0,[],true);
    frame(0,8.294,PI);wall(-4.231,.39,lower-.2,street,0,[],true);frame();
    frame(wx,wz);
    box(0,lower+.863,-.772,1.248,1.189,.131,0x211e19);
    for(const side of [-1,1]){
      box(.574*side,lower+.888,-.257,.073,1.169,.961,0x50463c,.98);
      box(.592*side,lower+.888,.146,.082,1.283,.098,0x78342b,.698);
      box(0,lower+.888+.579*side,.149,1.224,.07,.109,0x773329,.621);
      box(0,lower+.888+.579*side,-.208,1.114,.086,.933,0x635449,.946);
    }
    cap(0,lower+.358,.18,1.407,.437);
    rod([0,lower+.359,-.115],[0,lower+.793,-.115],.186,0x646c6d,20,.248,.515);
    rod([0,lower+.781,-.115],[0,lower+.801,-.115],.256,0xa7aaa0,20);
    rod([0,lower+.8,-.115],[0,lower+.806,-.115],.228,0x356b6b,24,.231,-.68);
    for(let i=0;i<12;i++){
      const H=t=>[.247*cos(t*PI/12),lower+.742+.285*sin(t*PI/12),-.115];
      rod(H(i),H(i+1),.011,0xb2ada0,5);
    }
    box(0,lower+1.849,.163,1.096,.327,.097,0x403b30,.793);
    // Enamel plaque, legible without a font request or a canvas texture.
    box(0,lower+1.85,.218,1.053,.284,.025,0x344945);
    const letters=['0006 0320 0326','0020 2026 2606 0600','1020 1006 2026','0020 2026 2606 0600','1020 2025 2505 0510 0506 2526','0020 0006 0626 0323','0005 0525 2520 2526'];
    letters.forEach((glyph,j)=>{
      for(const seg of glyph.split(' ')){
        const P=i=>[(j-3)*.137+(+seg[i]-1)*.048,lower+1.933-.027*(+seg[i+1]),.237];
        rod(P(0),P(2),.01,0xffe9b2,5);
      }
    });
    frame();
    // Keep the neck, water level and rim separate so the dip is readable at phone scale.
    layer='flask';
    rod([0,0,0],[0,.241,0],.076,0x72999a,16,.079,-.37);
    rod([0,.241,0],[0,.297,0],.079,0x8aacaa,16,.032,-.43);
    rod([0,.297,0],[0,.345,0],.032,0x97bec4,16,.032,-.43);
    rod([0,.339,0],[0,.351,0],.04,0xadc9c6,16,.04,-.46);
    for(const y of [.012,.207,.232])rod([0,y,0],[0,y+.006,0],.081,0xb1c8c8,16);
    layer='waterLine';
    rod([0,.007,0],[0,.245,0],.073,0x4899a8,16,.075,-.71);
    rod([0,.244,0],[0,.249,0],.074,0xa3e2e4,16,.074,-.76);
    layer='ring';
    for(let j=0;j<24;j++){
      const edge=k=>[cos(tau*k/24),0,sin(tau*k/24)];
      rod(edge(j),edge(j+1),.032,0x95dadd,4);
    }
    // A first-person grip. The thumb crosses the near face of the flask,
    // four bent fingers pass behind it. Move the wrist as the bottle tips.
    layer='drawHand';
    const flesh=0xf0ba97;
    rod([.064,.103,.008],[.135,.085,.069],.054,flesh,11,.039,.44);
    rod([.107,.089,.051],[.154,.086,.086],.039,flesh,10,.038);
    for(let j=0;j<4;j++){
      const y=.146-.024*j,u=j===3?.013:0;
      const pts=[[.095,y,.014],[.076,y,-.044],[.033,y,-.079],[-.018+u,y+.003,-.079],[-.052+u,y+.002,-.051],[-.068+u,y,-.025]];
      for(let k=0;k<5;k++)rod(pts[k],pts[k+1],.014-.00048*k,flesh,7,.014-.00054*(k+1),.366);
    }
    rod([.09,.126,.042],[.051,.15,.082],.022,flesh,9,.018);
    rod([.057,.148,.079],[-.011,.16,.087],.018,flesh,10,.014);
    rod([-.011,.16,.087],[-.019,.161,.087],.014,flesh,9,.008);
    rod([.019,.161,.102],[-.005,.163,.102],.008,0xf3c1a5,8,.007);
    layer='drawSleeve';
    const cuff=t=>[t*.659,-.319*t,t*.737];
    rod(cuff(-.01),cuff(.082),.04,0xfaf7eb,12,.051,.472);
    rod(cuff(.071),cuff(.085),.053,0xffe6b1,13,.053,.312);
    rod(cuff(.082),cuff(.233),.052,0xeae8da,12,.067,.674);
    rod(cuff(.184),cuff(.228),.067,0x968873,14,.071,.23);
    rod(cuff(.223),cuff(.346),.068,0xddd9c8,14,.082,.496);
    rod(cuff(.345),cuff(.454),.082,0xe8e5dc,14,.097,.496);
    rod(cuff(.452),cuff(.497),.097,0xc1beb0,14,.09,.532);
    rod(cuff(.492),cuff(2.644),.091,0xdcdacd,14,.184,.561);
    layer='wellHatch';
    // Hinge-local coordinates, animated as a single leaf.
    frame();
    box(.577,0,0,1.124,1.079,.056,0x9c3023,.87);
    for(const side of [-1,1]){
      box(.574,.496*side,.039,1.104,.042,.041,0x6c2319,.828);
      box(.574+side*.526,0,.041,.04,.977,.047,0x7a271e,.74);
      box(.038,side*.345,.051,.134,.084,.073,iron);
      rod([1,side*.101,.047],[1,side*.101,.128],.02,iron);
    }
    rod([1,-.101,.128],[1,.101,.128],.021,0xb79c7d,7);
    layer='well';
    frame(wx,wz);
    for(const x of [-.722,.722])box(x,lower+.897,.148,.097,1.512,.146,0x705039,.866);
    box(0,lower+.29,.364,1.49,.106,.128,0x68422e,.83);
    box(0,lower+1.544,.204,1.586,.089,.286,0x69452f,.791);
    frame();layer='detail';
    // A compacted path with a gentle bend and irregular gravel margins.
    const track=x=>12.392-.312*sin(x*.911)+.12*cos(1.75*x);
    for(let j=0;j<58;j++){
      const x=-5.21+j*.203;
      const path=(t,b)=>[t,lower+.031+b*.009,track(t)+b*(.711+.061*sin(4.87*t))];
      for(const [v,k] of [[-1,0],[0,1]]){
        face([path(x,v),path(x,k),path(x+.204,k),path(x+.204,v)],tint(0x987f62,.953+random()*.073),1);
      }
      for(let i=0;i<7;i++){
        const z=track(x)+(random()<.5?-1:1)*(.53+.469*random()),w=.018+random()*.081;
        box(x,lower+.027,z,w*1.3,w*.628,w,pick(rubble),.986);
      }
    }
    for(let i=0;i<8;i++){
      const x=-4.75+i*1.416,z=14.07;
      rod([x,lower-.132,z],[x,lower+.737,z],.045,0x6b5039,5);
      if(i<7)for(const h of [.268,.582])rod([x,lower+h,z],[x+1.416,lower+h,z],.044,0x70573f,5);
    }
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
    const leaves={};
    let unlatched=0;
    function handle(p){
      if(p.car>=0||p.inside||p.ride||p.action||abs(p.x-X)>18||abs(p.z-Z)>18)return;
      const [u,v]=local(p.x,p.z);
      if(p.footY>Y-4.39||abs(v-12.67)>.864||abs(u-hingeX)>1.66)return;
      if(unlatched<=0&&garden<.05)return u<hingeX?'Потянуть ручку':'Открыть калитку';
    }
    function pull(p){
      if(!handle(p))return false;
      unlatched=3.2;p.gardenPull=1.34;return true;
    }
    let lid=0,gate=0,garden=0,open=false,drawn=false,fill=0;
    function doors(p,delta,peers){
      const [u,v]=local(p.x,p.z);
      let doorNear=false,gateOpen=false,gardenOpen=false;
      // Share the door motion from the same interpolated poses as the avatars.
      // A friend below the bridge must not open the upper gate.
      function approach(q,x,z){
        if(q.inside||q.ride||q.car>=0)return;
        const h=(q.footY??Y+street)-Y;
        if(abs(x-gx)<1.46&&z>6.28&&z<gz+1.063&&h<.95&&h> -2.16){
          gateOpen=true;doorNear||=abs(x-gx)<1.218&&abs(z-gz)<.524;
        }
        if(abs(z-12.67)<1.2&&x> -6.76&&x< -3.065&&h< -3.1){
          if(q.gardenPull>0)unlatched=max(unlatched,1.86);
          if(garden>.15||unlatched>0)gardenOpen=true;
        }
      }
      approach(p,u,v);
      for(const q of peers)if(q.remote&&!q.stale&&abs(q.x-X)<19&&abs(q.z-Z)<19)approach(q,...local(q.x,q.z));
      const d=hypot(u-wx,v-wz);
      if(d>2.65||v<wz||p.inside){open=false;drawn=false}
      const dt=min(.09,max(.001,delta));
      const slide=(val,on,fast)=>fast?1:val+((on?1:0)-val)*(1-Math.exp(-dt*14));
      gate=slide(gate,gateOpen,doorNear);
      if(p.gardenPull>0)p.gardenPull=max(0,p.gardenPull-dt);
      unlatched=max(0,unlatched-dt);
      garden=min(1,max(0,garden+dt*((gardenOpen||unlatched>0)?1.23:-1.11)));
      lid=slide(lid,open,false);
      leaves.gateL.position.x=-1.039*gate;leaves.gateR.position.x=1.039*gate;
      const angle=-1.544*ramp(.193,1,garden);
      leaves.gardenGate.position.set(hingeX,lower,hingeZ);leaves.gardenGate.rotation.y=angle;
      leaves.gardenHandle.position.set(hingeX+.978*sin(angle),lower+.951,hingeZ+.978*cos(angle));
      leaves.gardenHandle.rotation.set(-.54*(ramp(0,.16,garden)-ramp(.16,.37,garden)),angle,0,'YXZ');
      leaves.wellHatch.position.set(wx-.569,lower+.888,wz+.241);
      leaves.wellHatch.rotation.y=-1.921*lid;
      if(!open)fill=0;
      else if(drawn)fill=min(1,fill+dt*.555);
      const reach=ramp(.133,.373,fill)-ramp(.627,.867,fill);
      const dip=ramp(.27,.48,fill)-ramp(.52,.74,fill);
      const flask=leaves.flask,waterLine=leaves.waterLine;
      flask.visible=open&&lid>.32;waterLine.visible=flask.visible&&fill>.38;
      flask.position.set(wx+.375-.254*reach,lower+.361+.539*reach+.065*sin(PI*dip)+.107*dip,wz+.183-.299*reach+.021*dip);
      flask.rotation.z=2.28*dip+.167*reach;
      const hand=leaves.drawHand,sleeve=leaves.drawSleeve;
      const grip=ramp(0,.14,fill)-ramp(.86,1,fill);
      hand.visible=sleeve.visible=grip>.015&&hypot(u-wx,v-wz-1.634)<.85;
      if(hand.visible){
        const tilt=flask.rotation.z,twist=tilt*.19;
        // Let the flask roll between the fingers instead of turning the wrist over.
        hand.position.copy(flask.position);
        hand.position.x+=.092*(sin(twist)-sin(tilt));
        hand.position.y+=.092*(cos(tilt)-cos(twist));
        hand.rotation.z=twist;
        hand.position.x+=.742*(1-grip);
        hand.position.y+=.082*(1-grip);
        sleeve.position.set(hand.position.x+.134*cos(twist)-.085*sin(twist),hand.position.y+.134*sin(twist)+.085*cos(twist),hand.position.z+.074);
        sleeve.material.color.setHex([0x104341,0x76414b,0x303541,0x43524e,0x564e42,0xe9ddc1][p.look||0]||0x374242);
        hand.material.color.setHex(p.hero===5?0xf9ba4f:0xffffff);
      }

      waterLine.position.copy(flask.position);waterLine.rotation.copy(flask.rotation);
      waterLine.scale.y=max(.007,ramp(.38,.651,fill));
      leaves.ring.visible=fill>.405&&fill<.706;
      leaves.ring.scale.setScalar(.055+.152*ramp(.405,.706,fill));
      leaves.ring.position.set(wx,lower+.812,wz-.115);
    }
    const canDraw=p=>{
      if(p.car>=0||p.inside||p.ride||p.action||abs(p.x-X)>18||abs(p.z-Z)>18)return false;
      const [u,v]=local(p.x,p.z);
      return v>wz+.17&&hypot(u-wx,v-wz)<2.17;
    };
    function prompt(p){
      if(canDraw(p))return open?(drawn?(fill<1?'Набираем воду…':'Закрыть створку'):'Набрать воды'):'Открыть колодец';
    }
    function water(p){
      if(!canDraw(p))return;
      if(!open){open=true;return ''}
      if(!drawn){drawn=true;return ''}
      if(fill<1)return;
      open=false;drawn=false;
    }
    const toggled=[];
    const cow=rooms?.get(12);
    if(cow){
      const o=new T.Mesh(cow,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
      o.position.set(2.52,lower,3.209);o.rotation.y=-.55;o.name='cow';o.castShadow=o.receiveShadow=true;
      toggled.push(o);long.add(o);
    }
    // Young trees take root behind the lower wall. Keep the crowns high
    // enough for the stair approach and leave the view through the gate open.
    const crowns=[],saplings=[[.571,5.59,4.798,1.03],[7.272,7.563,4.676,1.649],[9.278,7.464,5.891,1.227],[4.666,13.717,2.816,1.253]];
    layer='detail';
    for(const [x,z,h,w] of saplings){
      const base=lower,trunk=[x-.081,base+h*.37,z-.061];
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
      const glass=name==='drawHand'||name==='drawSleeve'?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):name==='flask'?new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.49,depthWrite:false,side:T.DoubleSide}):mat;
      const item=new T.Mesh(geo,glass);item.name=name;item.castShadow=item.receiveShadow=true;
      if(['gateL','gateR','gardenGate','gardenHandle','wellHatch','flask','waterLine','ring','drawHand','drawSleeve'].includes(name)){leaves[name]=item;long.add(item)}
      else if(name==='detail')short.add(item);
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
        for(let j=0;j<11;j++){
          const k=2.39*j,u=w*random()*.465;
          const plant=8+Math.floor(random()*8);
          spray(x+u*cos(k),y-w*random()*.588,z+u*sin(k),k,w*(.519+.315*random()),w*(.499+.437*random()),plant,.794+random()*.425);
        }
      }
      for(let j=0;j<324;j++){
        let x=-7.84+random()*17.73,z=.137+random()*7.81;
        if(x<-.56){
          if(x> -5.44&&x< -2.981||z>5.597)continue;
        }else if(x<.061||z>6.21&&x<5.55||hypot(wx-x,wz-z)<.851||x>8.117||z<1.74)continue;
        patch(x,z,.082+.271*random(),.278+.393*random());
      }
      for(let j=0;j<184;j++){
        const x=-4.78+random()*11.761,z=10.99+random()*3.01;
        if(abs(z-track(x))<.853||abs(x-wx)<1.042)continue;
        if(x>2.84&&x<7.513&&z<9.94)continue;
        const scale=(x>4.6&&x<7.418)?.487:1;
        patch(x,z,scale*(.228+.641*random()),scale*(.352+.317*random()));
        if(j%2===0){
          const g=point(x,z),b=(terrain?.(g.x,g.z)??Y+grade(x,z,-5.6-.453*x))-Y;
          spray(x,b,z,random()*tau,.373+random()*.416,.355+random()*.461,pick([1,2,2,7]),1.021);
        }
      }
      for(const [x,z,h,w] of [[.29,1.89,1.1,.88],[9.13,7.033,1.465,1.277],[-3.64,11.223,.924,1.13],[3.45,11.07,1.101,1.228],[7.887,8.991,.712,.663],[9.146,9.177,.936,.652],[2.285,6.024,1.366,1.126],[8.962,7.827,1.177,.863],[.217,5.879,1.337,.983],[-6.223,1.322,.615,.71],[-1.016,2.319,.541,.558],[-.999,4.739,.344,.346]])patch(x,z,h,w,true);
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
    function update(p,dt=1/60,peers=[]){
      farm=p.yardFarm||p.farm||{};
      const range=hypot(p.x-X,p.z-Z);
      root.visible=!p.inside&&range<163;
      short.visible=range<41;
      if(short.visible)doors(p,dt,peers);
      night.value=1-max(0,min(1,1.62*sin(((p.hour??12)-6)*PI/13)));
      for(const o of toggled)o.visible=!!farm[o.name];
    }
    function spiral(x,z){
      const r=hypot(x-cx,z-cz);
      if(r<inner-.04||r>outer+.02)return;
      const phase=(Math.atan2(z-cz,x-cx)+tau)%tau;
      return street-rise*(1+Math.floor(phase*turns/tau));
    }
    function streetTop(x,z){
      if(x>=-9.945&&x<=4.237&&z>=8.7&&z<=10.72)return street;
      if(abs(x+6.38)<=.691&&z>=10.703&&z<cz)return street;
    }
    function walk(x,z){
      if(x>=6&&x<=11.1&&z>=-11.9&&z<=.096)return 0;
      if(x>=-8.023&&x<=-.208&&z>=-.03&&z<=2.114)return 0;
      if(abs(x-doorX)<1.022&&z>=2.114&&z<=4.706)return -.17*min(9,1+Math.floor((z-2.114)/.288));
      if(x>=-.465&&x<=4.932&&abs(z-7.26)<.89)return -1.53-.17*min(21,1+Math.floor((x+.465)/.257));
      const top=streetTop(x,z);
      if(top!=null)return top;
      const step=spiral(x,z);
      if(step!=null)return step;
      if(z>10.74&&z<14.33&&x> -7.582&&x<7)return lower+.027;
      return null;
    }
    // Hold straight ahead through the turn. Any sideways input or camera
    // drag releases this assist, so a player can still stop and turn around.
    function guide(p,dt){
      if(p.inside||p.footY==null||p.lift||p.hit||p.speed<=0||abs(p.x-X)>15||abs(p.z-Z)>17)return;
      const [x,z]=local(p.x,p.z),r=hypot(x-cx,z-cz);
      if(r<inner||r>outer)return;
      const h=p.footY-Y,phase=Math.atan2(z-cz,x-cx);
      const dot=sin(p.a-a-phase);
      if(abs(dot)<.801)return;
      const dir=Math.sign(dot);
      if(x>cx){
        if(h>street-.09&&(dir<0||z<cz-.035))return;
        if(h<lower+.09&&(dir>0&&z>=cz||z>cz+.023))return;
      }
      if(abs(h-spiral(x,z))>.27&&!(x>cx&&abs(z-cz)<.071))return;
      const speed=min(2.02,p.speed),drift=max(-.336,min(.336,(r-1.27)*1.67));
      return {speed,angle:a+phase+dir*(PI/2+min(.098,speed*dt/(2*r))+drift)};
    }
    // The entry and exit overlap. Choose the tread under the feet and the
    // underside overhead independently, including when ascending in reverse.
    function level(X0,Z0,limit,overhead){
      if(abs(X0-X)>18||abs(Z0-Z)>18)return null;
      const [x,z]=local(X0,Z0);
      if(x<cx-2.027||x>cx+2.036||z<cz-2.1||z>cz+2.028)return null;
      const a=streetTop(x,z),b=spiral(x,z);
      if(a==null&&b==null)return null;
      let h=overhead?Infinity:lower;
      for(const y of [a,b])if(y!=null){
        if(overhead){if(Y+y-.203>limit)h=min(h,y-.203)}
        else if(Y+y<=limit)h=max(h,y);
      }
      return h+Y;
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
      if(rect(6,-11.91,11.1,.092)){
        if(y<-.092)return true;
        if((y<1.036&&(x>11.011-r||z<-11.832+r||z>.049-r||x<6.072+r&&z<-8.32))||dot(10.791,-.751,.18)||dot(10.7,-4.41,.055))return true;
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
      if(y< -3.385&&rect(7.307,8.254,10.219,8.631))return true;
      if(y< -1.32&&rect(-.58,8.208,4.288,8.639))return true;
      if(y<.446&&(rect(-5.43,8.535,-3.033,8.908)||rect(-1.137,8.535,-.48,8.91)))return true;
      // Solid stone only. The exposed side of the steps has no invisible guard.
      if(y<street-.056){
        if(dot(cx,cz,.55))return true;
        if(rect(-9.747,9.731,-9.541,15.386)||rect(-9.56,9.572,-5.767,9.804))return true;
        if(rect(-5.71,10.47,4.246,10.791)||rect(4.137,8.397,4.287,10.705))return true;
      }
      if(y<lower+2.442&&rect(-7.305,14.472,-5.475,16.271))return true;
      if(y<lower+1.764){
        if(rect(-5.055,10.658,-4.818,12.098)||rect(-5.055,13.244,-4.818,15.341))return true;
        // Retain a closed threshold during the first half of the swing so
        // a moving panel never traps the visitor against the stair spindle.
        if(garden<.66&&rect(hingeX-.027,hingeZ,hingeX+.027,hingeZ+gateWidth))return true;
        if(garden>=.66){
          const a=leaves.gardenGate.rotation.y,t=min(gateWidth,max(0,(x-hingeX)*sin(a)+(z-hingeZ)*cos(a)));
          if(dot(hingeX+t*sin(a),hingeZ+t*cos(a),.029))return true;
        }
      }
      if(y<lower+.825&&rect(-4.82,13.999,5.231,14.127))return true;
      if(y<lower+1.427&&rect(wx-.793,wz,wx+.793,wz+.381))return true;
      if(y< -4.076&&rect(10.011,-.09,10.28,8.542))return true;
      if(y< -2.86&&saplings.some(([u,v])=>dot(u,v,.101)))return true;
      if(farm.shared&&y< -4.644&&(rect(8.12,.86,9.56,farm.secondBed?6.82:3.64)||farm.sheep&&dot(4.69,2.48,.49)||farm.hen&&dot(4.97,4.05,.21)))return true;
      if(farm.garden&&y< -4.644&&rect(8.18,.926,9.543,6.79))return true;
      if(farm.cow&&y< -3.423&&(dot(2.514,3.21,1.027)||rect(1.027,4.495,2.82,4.891)))return true;
      return false;
    }
    update({x:X,z:Z,hour:12});
    return {root,point,local,update,surface,level,guide,handle,pull,grip:leaves.gardenHandle,barrier,prompt,water,get isOpen(){return open},get bend(){return sin(fill*PI)}};
  }
  build.grade=grade;return build;
})();
