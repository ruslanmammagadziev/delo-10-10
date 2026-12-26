// VAZ-2114, early five-door with the wide factory rub strips. All dimensions
// in metres. Body stations based on Lada Samara handbook, fig. 53, p. 66.
// X points forward, Y up. Preserve the interior and the working mirror mount.
const {abs,min,max,sqrt,sin,cos,PI,exp,round}=Math;
const ends=[-1,1],axles=[-1.259,1.201];
exports.retain=(x,y,z,k)=>k===3?abs(z)<.13:(k===6||k===7)&&x> -1.83&&x<1.14&&!(abs(z)>.535&&y>.961)&&!(x>0&&y>1.147&&abs(z)>.119);
exports.cabin=(x,y,z)=>abs(z)<.128&&y>1.16?[x,y,z]:[x,y-.084*min(1,max(0,(y-.7)/.22))*min(1,max(0,(1.26-y)/.18)),z*.97];

exports.build=({T,add,edge,grid,shape,bar,oval,mix,ease,black,ice,metal,rim,carbon,glyphs})=>{
  const paint=0x446e6c,strip=0x5d5f64,seal=0x151619,shadow=0x28272a,amber=0xf68311;
  const box=(x,y,z,l,h,w,c,k=1)=>add(new T.BoxGeometry(l,h,w).translate(x,y,z),c,k);
  const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const sample=(table,x)=>{
    for(let i=1;i<table.length;i++){
      const [a,b]=table[i-1],[c,d]=table[i];
      if(x<=c)return mix(b,d,max(0,(x-a)/(c-a)));
    }
    return table.at(-1)[1];
  };
  const arch=(x,y)=>Math.hypot(min(...axles.map(a=>abs(x-a))),max(0,y-.296));
  const archFade=(x,y)=>ease(.406,.34,arch(x,y));
  const waist=x=>.892-.015*x;
  const width=(x,y)=>{
    const h=y+.014*x;
    return sample([[.191,.767],[.227,.794],[.266,.795],[.299,.769],[.404,.786],
      [.509,.802],[.692,.808],[.744,.809],[.752,.816],[.76,.811],[.896,.783],[1.33,.642],[1.4,.608]],h)
      +.015*archFade(x,y)-.013*ease(1.48,2,abs(x))-.031*ease(1.47,1.98,x);
  };
  const side=s=>(x,y,d=0)=>[x,y,s*(width(x,y)+d)];
  const span=(m,a,b,y,Y,col,k,d,r=0,border=seal,bk=1,bow=0)=>
    shape(m,[[a,y,Y],[b,y,Y]],col,k,d,r,border,bk,bow);
  const shell=(nx,ny,fn,c=paint,k=0)=>grid(nx,ny,fn,c,k);
  const band=(fn,n,st,c=paint,k=0)=>{
    for(let i=1;i<st.length;i++)shell(n,1,(u,v)=>fn(u,...st[i].map((x,j)=>mix(st[i-1][j],x,v))),c,k);
  };
  // Compound curvature at the front. The rear lamp faces are nearly flat.
  const nose=(z,y)=>sample([[.21,2],[.245,2.039],[.26,2.048],[.277,2.026],[.325,2.014],[.402,2.037],[.521,2.031],
    [.555,2.024],[.572,1.999],[.601,1.986],[.661,1.957],[.728,1.914],[.77,1.86]],y)
    -.093*z*z-.092*ease(.513,.806,abs(z))-.038*ease(.682,.773,abs(z));
  const tail=(z,y)=>sample([[.217,-2.015],[.265,-2.026],[.308,-2.002],[.386,-2.049],
    [.482,-2.049],[.531,-2.033],[.554,-2.007],[.565,-1.964],[.773,-1.957],
    [.777,-1.971],[.947,-1.933]],y)+.022*z*z+.033*ease(.626,.825,abs(z));
  const face=s=>(z,y,d=0)=>[(s>0?nose:tail)(z,y)+s*d,y,z];
  const front=face(1),rear=face(-1);
  // The hood tumbles down over the narrow grille. Its two raised seams
  // splay out towards the screen and finish under the windscreen seal.
  const frontTop=(z,t)=>{
    const a=abs(z),y=.753-.021*a*a-.012*ease(.675,.753,a),x=nose(z,y);
    const rib=.58+.075*t;
    return [mix(x,.911-.119*a*a,t),mix(y,.918-.041*a*a,t)+.026*sin(t*PI)
      +.008*exp(-((a-rib)**2)*770)-.006*exp(-((a-rib+.027)**2)*2100),z];
  };
  const hoodZ=t=>.732+.046*t;
  const top=x=>x>.834?frontTop(hoodZ((1.795-x)/.96),(1.795-x)/.96)[1]-.019*ease(.834,1.44,x)-.018*ease(1.4,1.65,x):waist(x);
  const lidWidth=t=>.58+.075*t;
  // Part 30 gets its own rig at the cowl. The lamps, fenders and grille stay put.
  shell(60,24,(u,t)=>frontTop((2*u-1)*lidWidth(t),t),paint,30);
  const cheek=(s,t,v)=>{
    const a=frontTop(s*hoodZ(t),t),x=mix(1.652,.834,(t-.136)/.864);
    return side(s)(x,top(x)).map((p,i)=>mix(p,a[i],i===2?v*v:1-(1-v)**2));
  };
  // Give metal that continues around a corner a shared normal field.
  // Retain the hard crease under the door release and the bumper parting line.
  const levels=[.159,.214,.227,.253,.266,.299,.351,.404,.51,.592,.651,.692,.723128,.744,.752,.76,.819,.895,.941];
  for(const s of ends){
    shell(12,24,(u,t)=>frontTop(s*mix(lidWidth(t),hoodZ(t),u),t));
    edge(points(24,t=>frontTop(s*lidWidth(t),t)),.0032,shadow);
    const end=s>0?nose:tail;
    // Front and rear skins run continuously through the bumper corners.
    // Both patches use the very same section samples where the corner turns
    // into the fender. This keeps the stamped crease closed at grazing angles.
    const startX=s>0?1.652:-1.692;
    const stations=s>0?[.245,.251,.26,.266,.277,.31,.365,.402,.48,.521,.551,.56,.572,.601,.661,.70]:
      [.265,.275,.292,.309,.35,.386,.482,.511,.531,.554,.565,.64,.733,.773,.777,.864,.928];
    for(const h of levels){
      const y=h-.014*startX;
      if(y>stations[0]&&y<(s>0?.70:.928))stations.push(y);
    }
    stations.sort((a,b)=>a-b);
    const widthEnd=y=>width(s*1.915,y)-(s>0?.025:.01)-.015*ease(.38,.21,y);
    const panel=(q,y)=>[end(q*widthEnd(y),y),y,q*widthEnd(y)];
    const loft=(n,fn)=>shell(n,stations.length-1,(u,v)=>fn(u,stations[round(v*(stations.length-1))]));
    loft(64,(u,y)=>panel(2*u-1,y));
    if(s>0){
      const leading=(u,v)=>panel(u,.70).map((x,i)=>mix(x,frontTop(u*hoodZ(0),0)[i],v));
      const inner=.58/hoodZ(0);
      shell(60,3,(u,v)=>leading((2*u-1)*inner,v),paint,30);
      for(const t of ends)shell(12,3,(u,v)=>leading(t*mix(inner,1,u),v));
    }
    for(const t of ends){
      const a=startX,m=side(t);
      const roundEnd=(y,p)=>{
        const start=panel(t,y),stop=m(a,y),radius=s>0?.55:.23;
        return [mix(start[0],stop[0],p),y,mix(start[2],stop[2],1-(1-p)**(2+radius))];
      };
      loft(10,(p,y)=>roundEnd(y,p));
      if(s>0){
        shell(10,16,(u,v)=>{
          const p=roundEnd(.7,u),q=frontTop(t*hoodZ(.136*u),.136*u);
          const a=roundEnd(.7,1),b=cheek(t,.136,0),c=cheek(t,.136,1);
          const to=v<.5?m(1.652,mix(a[1],b[1],2*v)):cheek(t,.136,2*v-1);
          return p.map((x,i)=>mix(x,q[i],v)+(to[i]-mix(a[i],c[i],v))*u);
        });
      }
    }
  }
  box(0,.244,0,3.745,.059,1.103,0x141618);
  box(-1.746,.249,0,.46,.055,1.43,0x1f2021);
  box(-1.745,.241,0,.358,.044,1.376,0x111214);
  for(const s of ends){
    const m=side(s);
    // Offset lower and upper edges of the sheet around the two wheel wells.
    const low=x=>.206+.059*ease(1.2,1.56,-x)+.039*ease(1.1,1.59,x);
    const base=x=>{
      const d=min(...axles.map(p=>abs(p-x)));
      return d>=.338?low(x):.296+sqrt(max(0,.338**2-d*d));
    };
    const contour=[-1.692,...axles.flatMap(a=>[a-.339,...points(40,t=>a-.338*cos(PI*t)),a+.339]),1.652];
    for(let i=1;i<contour.length;i++){
      const l=contour[i-1],r=contour[i],n=max(1,Math.ceil((r-l)/.031));
      // Keep longitudinal creases straight over the changing height of each arch.
      const row=(x,h)=>m(x,max(base(x),min(top(x),h-.014*x)));
      for(let j=1;j<levels.length;j++)shell(n,1,(u,v)=>row(mix(l,r,u),mix(levels[j-1],levels[j],v)));
    }
    shell(24,8,(u,v)=>cheek(s,mix(.136,1,u),v));
    for(const a of axles){
      const arc=(u,r)=>[a-r*cos(u*PI),.296+r*sin(u*PI)];
      const lip=(u,r,d)=>m(...arc(u,r),d);
      band((u,r,d)=>lip(u,r,d),48,[[.335,-.064],[.336,.003],[.34,.011],[.349,.012],[.378,.004],[.396,-.002]]);
      edge(points(40,u=>lip(u,.336,.001)),.004,seal);
      shell(40,1,(u,v)=>lip(u,.336,-.021-.231*v),black,1);
      for(const t of ends){
        const x=a+t*.337;
        shell(3,1,(u,v)=>m(x+t*.045*u,mix(low(x),.298,v),.008*(1-u)));
        shell(1,1,(u,v)=>m(x,mix(.207,.297,v),-.23*u),seal,1);
      }
      shell(40,1,(u,v)=>{
        const [x,y]=arc(u,.338);
        return [x,mix(.236,y,v),.536*s];
      },seal,1);
      const rearWheel=a<0;
      box(a-.337,.177,s*.685,.016,.22,.209,0x1b1b1c);
      if(rearWheel){
        for(let j=-2;j<=2;j++)box(a-.35,.215,s*.685+.03*j,.013,.099,.008,0x232426);
        box(a-.348,.102,s*.685,.013,.043,.17,0x313134);
      }
    }
    // Body-side protective cladding, rising a little towards the back.
    const stops=[[-1.706,-1.599],[-.918,-.293],[-.286,.698],[.705,.86],[1.539,1.687]];
    for(const [l,r] of stops){
      const rub=(u,h,d)=>{
        const bend=sqrt(max(0,.356**2-(h-.296)**2))||.001;
        const x=mix(l===-.918?axles[0]+bend:l===1.539?axles[1]+bend:l,
          r===.86?axles[1]-bend:r===-1.599?axles[0]-bend:r,u);
        return m(x,h-.011*x,d);
      };
      band(rub,18,[[.37,-.002],[.381,.012],[.394,.019],[.494,.021],[.509,.02],[.513,.017]],strip,1);
      band(rub,18,[[.509,.018],[.516,.021],[.532,.018],[.549,.003],[.554,-.003]]);
    }
    band((t,h,d)=>m(mix(-.918,.859,t),h-.011*mix(-.918,.859,t),d),38,
      [[.191,-.014],[.208,.009],[.251,.019],[.277,.014],[.307,-.002]]);
    edge(points(55,t=>m(mix(-1.87,1.599,t),.752-.014*mix(-1.87,1.599,t),.001)),.002,paint,0);
  }

  // Straight A/B/C posts and a short fixed rear quarter light. The screen,
  // hatch and painted pillars all share the same four roof seams.
  const roofFront=.188,roofRear=-1.167;
  const roofY=(x,z)=>1.402-.014*((x+.485)/.68)**2-.025*(z/.633)**4;
  const roof=(t,q)=>{
    const x=mix(roofRear,roofFront,t),z=q*(.627+.009*sin(t*PI));
    return [x,roofY(x,z),z];
  };
  shell(26,24,(u,v)=>roof(u,v*2-1));
  shell(16,12,(u,v)=>roof(u,v*1.966-.983).map((x,i)=>i===1?x-.027:x),0x514c49,1);
  const screen=(f,q,t,d=0)=>{
    const p=f>0?frontTop(q*hoodZ(1),1):rear(q*(width(-1.915,.928)-.005),.928,0);
    const r=roof(f>0?1:0,q);
    return [mix(p[0],r[0],t)+f*(d+.019*sin(PI*t)*(1-q*q)),mix(p[1],r[1],t)+d,
      mix(p[2],r[2],t)];
  };
  for(const f of ends){
    const w=f>0?.932:.903,lo=f>0?.036:.073,hi=.904;
    const patch=(a,b,l,r,c,k)=>shell(20,9,(u,v)=>screen(f,mix(a,b,u),mix(l,r,v)),c,k);
    patch(-w,w,lo,hi,0x1d303b,5);
    patch(-1,-w,lo,hi,paint,0);patch(w,1,lo,hi,paint,0);
    patch(-1,1,0,lo,paint,0);patch(-1,1,hi,1,paint,0);
    for(const t of [lo,hi])edge(points(32,v=>screen(f,w*(2*v-1),t)),.012,seal);
    for(const s of ends)edge(points(15,v=>screen(f,s*w,mix(lo,hi,v))),.012,seal);
    if(f>0)shell(28,4,(u,v)=>screen(f,(2*u-1)*.993,.915+.085*v,-.015),0x333234,1);
    if(f<0){
      for(let j=1;j<=10;j++)edge(points(18,v=>screen(f,.892*(2*v-1),.102+.067*j,-.003)),.0014,0x593922);
    }else{
      for(const s of ends){
        edge([[.956,.931,.29*s],[.896,.97,.29*s-.137],[.895,.968,.29*s-.2]],.009,seal);
        edge(points(14,u=>screen(1,.378*s-.125+.345*(2*u-1),.087+.022*u,.004)),.011,black);
      }
    }
  }
  for(const s of ends){
    const m=side(s);
    const pane=(x,y,d=0)=>[x,y,s*(.783-.328*(y-.893)+.01*sin((y-.89)*6.8)+d)];
    const window=(corners)=>{
      const left=corners[0],right=corners.at(-1);
      const strip=(t,v)=>{
        const h=(corners.length-1)*t,j=min(corners.length-2,Math.floor(h));
        const q=corners[j].map((x,i)=>mix(x,corners[j+1][i],h-j));
        return pane(mix(mix(left[0],right[0],t),q[0],v),mix(mix(left[1],right[1],t),q[1],v));
      };
      shell(30,10,strip,0x1b2c38,5);
      edge([...points(30,u=>strip(u,1)),...points(9,u=>strip(1-u,0))],.0115,seal);
    };
    const corner=pane(-1.609,.958),noseCorner=pane(.726,.904);
    const trim=(a,b,c,d)=>shell(10,3,(u,v)=>a.map((x,i)=>mix(mix(x,b[i],u),mix(c[i],d[i],u),v)));
    const A=[.726,.904],B=[.161,1.278],C=[.099,1.306],D=[-.3,1.306],E=[-.256,.913];
    const F=[-.31,.914],G=[-.361,1.306],H=[-.873,1.305],I=[-1.067,.924];
    const J=[-1.127,.926],K=[-.926,1.303],L=[-1.149,1.301],P=[-1.578,1.052],Q=[-1.609,1.021],R=[-1.609,.958];
    window([E,D,C,B,A]);window([I,H,G,F]);window([R,Q,P,L,K,J]);
    const pt=a=>pane(...a);
    trim(pt(D),pt(G),pt(E),pt(F));trim(pt(H),pt(K),pt(I),pt(J));
    const outer=f=>screen(f,s,0);
    for(const [f,v] of [[1,[A,B,C]],[-1,[R,Q,P,L]]]){
      for(let j=1;j<v.length;j++){
        const a=v[j-1],b=v[j];
        const t=x=>(x[1]-v[0][1])/(v.at(-1)[1]-v[0][1]);
        trim(pt(a),pt(b),screen(f,s,t(a)),screen(f,s,t(b)));
      }
    }
    shell(48,4,(u,v)=>pt([mix(L[0],C[0],u),mix(L[1],C[1],u)]).map((x,i)=>mix(x,roof(u,s)[i],v)));
    const belt=x=>pt([x,.904-.014*x+.031*ease(-1.12,-1.61,x)]);
    shell(50,3,(u,v)=>{
      const x=mix(R[0],A[0],u);
      return m(x,waist(x)-.015).map((a,i)=>mix(a,belt(x)[i],v));
    });
    trim(corner,outer(-1),m(R[0],waist(R[0])-.015),m(-1.692,.912));
    trim(noseCorner,outer(1),m(A[0],waist(A[0])-.015),m(.834,.877));
    trim(outer(1),m(.834,.877),m(.834,.861),m(.816,.861));
    trim(outer(-1),m(-1.692,.928),m(-1.692,.906),m(-1.684,.921));
    edge(points(20,u=>roof(u,s)),.009,carbon);
    shell(5,16,(u,v)=>{
      const p=screen(1,s*.936,v),b=pt([mix(A[0],C[0],v),mix(A[1],C[1],v)]);
      return [mix(p[0],b[0],u)-.027,mix(p[1],b[1],u)-.014,mix(p[2],b[2],u)-.021*s];
    },0x343236,1);
    edge([pt(E),pt(D),roof(.653,s)],.003,seal);
    edge([pt(I),pt(H),roof(.227,s)],.004,seal);
    edge(points(26,u=>belt(mix(-1.11,.694,u))),.005,carbon);
    edge([[.637,.891,s*.76],[.58,.959,s*.748],[.508,1.016,s*.721]],.035,0x25252a);
    // Recessed pressed door handles, catches and shut lines.
    const joint=(x,h,d=0)=>m(x,h,d+.002+.022*ease(.55,.523,h)*ease(.373,.411,h)+.014*ease(.311,.268,h));
    for(const a of [.71,-.286,-1.084]){
      const bottom=a< -1?.564:.302-.011*a;
      const seam=points(42,u=>{
        const h=mix(bottom,waist(a)+.019,u);
        return joint(a+(a< -1?.116*ease(.706,.564,h):a>0?.015*ease(.64,.33,h):.011*u),h);
      });
      edge(seam,.0036,seal);
    }
    for(const x of [-.923,-.139]){
      const y=.808-.014*x;
      span(m,x-.03,x+.037,y-.042,y+.038,shadow,1,.01,.004);
      span(m,x-.094,x+.086,y-.016,y+.005,seal,1,.029,.005,black,1,.005);
      bar(m,x-.081,x+.07,y+.008,y+.008,.005,0x444346,1,.032);
      oval(m,x-.064,y-.008,.008,.008,.036,metal,2);
    }
    span(m,.786,.856,.653,.691,amber,9,.012,.005,shadow);
    // Flat rectangular door mirror, lip, corner gusset and angled glass.
    shape(pane,[[.466,.91,.916],[.541,.91,1.003],[.715,.901,.915]],seal,1,.015,.006);
    edge([pane(.562,.932),[.571,.928,.818*s],[.593,.962,.861*s]],.027,seal);
    const mirror=(z,h,d)=>[.563-.17*(z-.893)-d,h,s*z];
    const outline=[[.805,.932,.966],[.814,.917,1.025],[.829,.914,1.034],[.963,.914,1.033],[.979,.927,1.021],[.981,.941,.993]];
    shape(mirror,outline,0x1a1b20,1,.032,.006,seal,1,.008);
    shape(mirror,outline.map(([z,l,h])=>[.894+(z-.894)*.865,.973+(l-.973)*.77,.973+(h-.973)*.77]),0x899399,3,.045,.004,black);
    shape((z,y,d)=>mirror(z,y,-d),outline,0x191a1f,1,.027,.003,seal,1,.023);
    if(s>0)span(m,-1.813,-1.651,.62,.769,paint,0,.004,.003);
  }

  // Wrap the textured bumper belt around both corners, into the side strips.
  for(const s of ends){
    const f=face(s),end=s===1?nose:tail;
    const y0=s>0?.393:.389,y1=s>0?.492:.491;
    const bumper=(u,y,d)=>{
      const q=abs(2*u-1),t=Math.sign(2*u-1),w=width(s*1.915,y)-(s>0?.025:.01)-.028*ease(.38,.21,y);
      if(q<=.73)return f(t*w*q/.73,y,d);
      const r=(q-.73)/.27,theta=min(1,r*3)*PI/2;
      return [mix(end(w,y),s*1.654,r)+s*d*cos(theta),y-.011*s*r,
        t*(mix(w,width(s*1.654,y),1-(1-r)**2.5)+d*sin(theta)+.004*sin(PI*r))];
    };
    band(bumper,120,[[y0,.002],[y0+.008,.012],[y1-.005,.012],[y1,.009]],strip,1);
    band(bumper,120,[[y1-.002,.008],[y1+.006,.014],[y1+.027,.011],[y1+.038,-.003]]);
    for(const h of [y0,y1])edge(points(96,u=>bumper(u,h,.009)),.003,shadow);
    const seam=u=>bumper(u,s>0?.573:.557,.003);
    edge(points(100,seam),.0032,seal);
    for(const sign of ends){
      const start=seam(sign>0?1:0),y=start[1],m=side(sign);
      const x=axles[+(s>0)]+s*sqrt(.372**2-(y-.296)**2);
      edge([start,...points(8,t=>m(mix(start[0],x,t),y,.003-.002*t))],.0028,shadow);
    }
  }
  // Upper intake is recessed under the nose, split lower intake below the plate.
  shape(front,[[-.358,.612,.676],[-.325,.606,.678],[.325,.606,.678],[.358,.612,.676]],black,1,.009,.006);
  bar(front,-.326,.326,.654,.654,.006,0x343436,1,.02);
  for(const q of [-.278,-.225,.225,.278])span(front,q-.005,q+.005,.616,.671,rim,1,.013);
  const emblem=(q,h,d)=>front(q,h,d+.013);
  oval(emblem,0,.723,.046,.02,.001,0x243d59,36);
  oval(emblem,0,.723,.046,.02,.005,ice,36,.0032);
  edge([[.014,.734],[-.012,.717],[.022,.712],[.012,.705],[-.023,.707]].map(([z,y])=>emblem(z,y+.005,.009)),.0027,ice,36);
  edge([emblem(.009,.736,.008),emblem(.009,.721,.009)],.0023,ice,36);
  for(const s of ends){
    const f=(z,h,d)=>front(s*z,h,d),b=(z,h,d)=>rear(s*z,h,d);
    shape(f,[[.012,.284,.362],[.302,.285,.364],[.328,.293,.363],[.348,.354,.36]],black,1,.013,.009,shadow);
    bar(f,.029,.319,.324,.324,.008,0x393f42,1,.021);
    // Single wide fluted reflector. Nested lens bands follow the arch of the inner corner.
    const lens=[[.304,.628,.641],[.31,.613,.661],[.326,.609,.691],[.36,.608,.719],
      [.395,.606,.735],[.44,.606,.741],[.632,.605,.735]];
    const lamp=(q,t,d)=>{
      const v=q*6,i=min(5,Math.floor(v)),[z,l,h]=lens[i].map((x,j)=>mix(x,lens[i+1][j],v-i));
      return f(z-.037*ease(.508,.631,z)*(1-t),mix(l,h,t),d+.009*sin(t*PI));
    };
    for(const [a,c,d,k] of [[0,.089,0x687072,8],[.089,.155,0xb4b9b8,8],[.155,.33,0xe0dfca,9],[.33,.61,0xbac5ca,9],
      [.61,.74,0xe3e6dd,8],[.74,.89,0xb0b7b9,8],[.89,1,0x666769,8]])
      shell(24,2,(u,v)=>lamp(u,mix(a,c,v),.014),d,k);
    const lensPath=[...points(30,u=>lamp(u,0,.012)),...points(30,u=>lamp(1-u,1,.012)),lamp(0,0,.012)];
    edge(lensPath,.008,black);
    for(let j=0;j<23;j++)edge(points(4,v=>lamp(.602+.39*j/22,v,.014)),.0018,j%3?0x929b9b:0xe0e2e3,8);
    shape(f,[[.598,.605,.609],[.634,.606,.733],[.706,.606,.725],[.735,.623,.711],[.751,.649,.692],[.754,.667,.68]],
      amber,9,.017,.005,0x673f27,1,.009);
    bar(f,.623,.737,.62,.634,.004,0xbb5508,8,.024);
    bar(f,.635,.721,.718,.704,.004,0xffc673,8,.025);
    for(let j=0;j<9;j++){
      const z=.63+.011*j;
      edge(points(6,t=>f(z+.015*t,.625+.081*t-.011*j/9,.024+.004*sin(PI*t))),.0017,0xc46b1d,8);
    }
    // Rear quarter stop/tail, reverse and turn cells under one common gasket.
    span(b,.352,.775,.57,.761,0x240c10,4,.012,.008,seal);
    for(const [l,r,bot,top,c,k] of [
      [.361,.461,.579,.751,0x950b18,9],[.468,.595,.662,.751,0xbb101a,9],
      [.468,.595,.579,.653,0xbac0c1,8],[.602,.684,.579,.751,0x960915,9],[.691,.769,.579,.751,0xf37b13,9]
    ]){
      span(b,l,r,bot,top,c,k,.023,.003,0x482228,4,.005);
      bar(b,l+.004,r-.004,top-.008,top-.008,.002,0xc49a8b,4,.026);
    }
    const x=side(s);
    span(x,-1.937,-1.874,.576,.745,0xec7111,9,-.002,.003,shadow);
    edge([b(.68,.77,.008),b(.68,.856,.005),b(.677,.93,.004)],.0048,black);
  }
  box(2.043,.473,0,.034,.126,.545,0x28282a);
  box(-1.974,.666,0,.028,.132,.549,0x202025);
  box(-1.967,.745,0,.026,.014,.575,black);
  box(-1.975,.756,.199,.024,.005,.056,metal,4);
  box(-1.975,.756,-.199,.024,.005,.056,metal,4);
  bar(rear,-.765,.765,.771,.771,.005,black,1,.008);
  oval(rear,0,.852,.018,.018,.01,metal,2);
  oval(rear,0,.852,.009,.01,.019,seal,1);
  const letters={...glyphs,'Л':'06 10 40 46','Д':'05 15 20 40 45 05 06|45 46','А':glyphs.A,'С':glyphs.C,
    'П':'06 00 40 46','У':'00 12 32 40|32 16','Т':'00 40|20 26','Н':'00 06|03 43|40 46','И':'00 06 40 46',
    'К':'00 06|40 03 46','1':'11 20 26','5':'40 00 03 43 46 06','i':'21 20|22 26'};
  function tag(str,q,h,size,spacing){
    const w=(str.length+.7)*spacing;
    span(rear,q-w/2,q+w/2,h-size*.75,h+size*.75,0x242225,1,.007);
    [...str].forEach((c,i)=>{
      for(const path of letters[c].split('|'))edge(path.split(' ').map(([x,y])=>rear(
        q+(i-(str.length-1)*.5)*spacing+(x-2)*size/5,h+(3-y)*size/6,.011)),.0016,ice,2);
    });
  }
  tag('ЛАДА',-.536,.845,.019,.032);
  tag('СПУТНИК',.521,.845,.015,.021);
  tag('1500i',.55,.82,.013,.019);
  // Thin arch spoiler with four feet and a real air gap, centre stop and washer.
  const wing=(z,p,h)=>[-1.983+.074*p+.048*(z/.738)**4,1.004+h-.068*(z/.738)**14,z];
  shell(54,18,(u,v)=>wing(1.465*u-.732,cos(PI*2*v),.022*sin(PI*2*v)));
  for(const s of ends)for(const i of [0,1]){
    const z=s*(i?.669:.318);
    shell(16,8,(u,v)=>wing(z+(.028+.025*v*v)*cos(2*PI*u),.22+.68*sin(2*PI*u)+.42*(1-v),mix(-.088,.004,v)));
  }
  box(-2.057,1.003,0,.008,.023,.305,0x8f0712,9);
  const glass=(z,u,d)=>screen(-1,z,u,d);
  edge([rear(0,.929,.019),glass(.18,.177,.019),glass(.565,.434,.016)],.009,black);
  edge(points(13,t=>glass(.261+.52*t,.246+.328*t,.009)),.009,carbon);
  box(-1.791,.24,-.581,.316,.073,.215,0x343033);
  add(new T.CylinderGeometry(.027,.027,.157,16).rotateZ(PI/2).translate(-1.948,.225,-.608),0x77726b,1);
  add(new T.CylinderGeometry(.022,.022,.003,16).rotateZ(PI/2).translate(-2.027,.225,-.608),black,1);
};

// Deep-drawn 13-inch factory steel rim. Keep the original tyre and sidewall.
exports.wheel=({T,add,grid,edge,cap,mix})=>{
  for(const s of ends){
    const rings=[[.002,.062],[.041,.061],[.064,.071],[.079,.072],[.093,.067],[.112,.054],
      [.13,.056],[.143,.079],[.15,.093],[.158,.094],[.165,.096],[.173,.091],[.177,.082]];
    const polar=(a,r,d)=>[r*cos(a),r*sin(a),s*d];
    const steel=0xc9c8bf;
    grid(64,rings.length-1,(u,v)=>{
      const [r,d]=rings[round(v*(rings.length-1))];return polar(u*2*PI,r,d);
    },steel,2);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      grid(16,3,(u,v)=>{
        const t=u*PI*2;
        return polar(a+.217*cos(t)*v,.121+.012*sin(t)*v,.058+.002*sin(t)*v+.005*v*v);
      },0x17181b,1);
    }
    cap(0,0,s*.073,.032,.015,0x666563);
    for(let i=0;i<4;i++){
      const a=PI*i/2+.393,x=.049*cos(a),y=.049*sin(a);
      cap(x,y,s*.069,.015,.005,0x282728,1);
      add(new T.CylinderGeometry(.01,.01,.014,6).rotateX(PI/2).translate(x,y,s*.074),0x93958f,2);
    }
    edge(Array.from({length:61},(_,i)=>polar(i*PI/30,.1655,.096)),.003,steel,2);
  }
};

// Weld identical stamped panel vertices, cull the collapsed rows at the arches
// and blend normals where separately lofted corners meet the side sheet.
exports.finish=({parts,ease})=>{
  const skin=parts.get(0),p=skin.p,flat=[],lookup=new Map(),indices=[];
  const relocate=p.map(row=>{
    const [x,y,z]=row;
    if(abs(x)>1.59&&abs(z)>.687&&y<.796){
      const side=Math.sign(z),end=Math.sign(x);
      const turn=ease(x>0?1.63:1.735,x>0?1.873:1.971,abs(x));
      const reach=ease(.685,.735,abs(z))*ease(.793,.745,y)*ease(1.596,1.652,abs(x));
      const valley=.31*ease(.32,.239,y)+.16*ease(.62,.742,y);
      const a=[turn*end,valley,side*(1-.63*turn)];
      const sign=a[0]*row[3]+a[1]*row[4]+a[2]*row[5]<0?-1:1;
      const v=a.map((q,j)=>sign*q*reach+(1-reach)*row[j+3]);
      const norm=Math.hypot(...v)||1;
      for(let i=0;i<3;i++)row[3+i]=v[i]/norm;
    }
    const key=row.map((x,j)=>round(x*(j<3?10000:j<6?127:1))).join(',');
    if(!lookup.has(key)){lookup.set(key,flat.length);flat.push(row)}
    return lookup.get(key);
  });
  for(let j=0;j<skin.i.length;j+=3){
    const a=relocate[skin.i[j]],b=relocate[skin.i[j+1]],c=relocate[skin.i[j+2]];
    if(a!==b&&b!==c&&a!==c)indices.push(a,b,c);
  }
  skin.i=indices;skin.p=flat;
};
