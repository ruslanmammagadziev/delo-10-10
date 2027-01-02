
// Parametric coachwork in metres. The same surfaces are used by the offline
// fleet packer and the two runtime sports cars. X forward, Y up, Z right.
window.KubachiSkin=function(id,spec,style,api){
  const {grid,edge,add,T}=api,{min,max,sqrt,sin,cos,abs,PI,pow,hypot}=Math;
  const [,L,W,H,B,F,R,O,D]=spec.slice(0,9).map(v=>v/1000);
  const half=L/2,w=W/2,f=half-O,r=f-B,ends=[-1,1];
  const mix=(a,b,t)=>a+(b-a)*t,sat=t=>max(0,min(1,t)),ease=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
  const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const blend=(a,b,t)=>a.map((x,j)=>mix(x,b[j],t));
  const {paint,sill,arch,corner,waist,cap,roof,post,topWidth,threshold,apron}=style;
  const pri=id===2,rx=id===6,van=id===8,alfa=id===10,ev=id===11;
  const black=0x101318,coal=0x272c32,steel=0x8c959c,chrome=0xd7dcde,ice=0xf3f7ff,red=0xad1018,amber=0xf68b13;
  const sheet=(a,b,fn,c=paint,k=0)=>grid(a,b,fn,c,k);
  const wire=(fn,n=24,d=.003,c=black,k=1)=>edge(seq(n,fn),d,c,k,5);
  const box=(x,y,z,l,h,t,c=black,k=1,rot=0)=>add(new T.BoxGeometry(l,h,t).rotateZ(rot).translate(x,y,z),c,k);
  const bulge=(x,y,z,l,h,t,c=black,k=1)=>add(new T.SphereGeometry(1,16,8).scale(l,h,t).translate(x,y,z),c,k);
  const interp=(p,x,j=1)=>{
    let i=1;while(i<p.length-1&&x>p[i][0])i++;
    const a=p[i-1],b=p[i],u=sat((x-a[0])/(b[0]-a[0]));
    return mix(a[j],b[j],u);
  };
  const line=(map,pts,d=.009,w=.004,c=black,k=1)=>{
    const a=[];
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[X,Y]=pts[i],n=max(1,Math.ceil(hypot(X-x,Y-y)/.035));
      for(let j=0;j<n;j++)a.push(map(mix(x,X,j/n),mix(y,Y,j/n),d));
    }
    edge([...a,map(...pts.at(-1),d)],w,c,k,5);
  };
  // Each station is [transverse coordinate, lower cut, upper cut].
  function pad(map,p,c,k=1,d=.009,rim=.003,outline=black,finish=1,bulb=.003){
    const path=[];
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],n=max(1,Math.ceil((b[0]-a[0])/.026));
      for(let j=0;j<n;j++)path.push(blend(a,b,j/n));
    }
    path.push(p.at(-1));
    const at=(u,v,h=d)=>{
      const [x,y,Y]=path[Math.round(u*(path.length-1))];
      return map(x,mix(y,Y,v),h+bulb*sin(PI*v)*sin(PI*u));
    };
    sheet(path.length-1,5,at,c,k);
    for(const v of [0,1]){
      sheet(path.length-1,1,(u,t)=>at(u,v,mix(-.003,d,t)),c,k);
      sheet(3,1,(u,t)=>at(v,u,mix(-.003,d,t)),c,k);
    }
    if(rim)edge([...path.map(([x,y])=>map(x,y,d)),...path.slice().reverse().map(([x,y,h])=>map(x,h,d)),at(0,0)],rim,outline,finish,5);
  }
  const rect=(m,a,b,y,Y,...args)=>pad(m,[[a,y,Y],[b,y,Y]],...args);
  function ring(m,q,y,a,b,d,c,k=1,border=0){
    const xy=(t,r)=>m(q+a*r*cos(t*2*PI),y+b*r*sin(t*2*PI),d+.003*(1-r));
    if(border)wire(t=>xy(t,1),24,border,c,k);
    else sheet(24,2,xy,c,k);
  }
  const span=(s,t)=>s*(half-corner[+(s>0)]*t);
  const cut=s=>span(s,1);
  const belt=x=>.25*interp(waist,x-.124)+.5*interp(waist,x)+.25*interp(waist,x+.124);
  const wheel=x=>min(abs(x-f),abs(x-r));
  const lift=x=>.032*ease(half-.94,half-.28,abs(x));
  const low=x=>wheel(x)<=arch?D+.018+sqrt(max(0,arch*arch-wheel(x)**2)):sill+lift(x);
  const crest=x=>{
    const h=belt(x),a=D+arch+.045-.38*wheel(x)**2;
    return (h+a+sqrt((h-a)**2+.0021))*.5;
  };
  const rib=(x,y)=>{
    const h=crest(x)-y;
    const archDistance=hypot(wheel(x),max(0,y-D-.018))-arch;
    return .009*ease(.097,.026,archDistance)
      -.013*ease(.0,.04,h)+.012*ease(.088,.21,h)
      -.038*ease(sill+.235,sill,y)-.009*ease(.108,.006,abs(y-sill-.094))
      +.004*ease(.04,.0,abs(h-.031));
  };
  const width=(x,y)=>{
    const h=crest(x)-y;
    const front=ease(post[1],cut(1)-.158,x),back=ease(post[0],cut(-1),x);
    const shoulder=((ev?.072:van?.038:alfa?.056:.049)*front+(van?.008:.028)*back);
    const rounded=.104,turn=shoulder*max(0,1-max(0,h)/rounded)**2.2;
    return w+rib(x,y)-style.waistIn*ease(.4,1,1-abs(x-.06)/1.64)-turn;
  };
  const side=t=>(x,y,d=0)=>[x,y,t*(width(x,y)+d)];
  const face=s=>(z,y,d=0)=>{
    const c=+(s>0),q=abs(z)/width(cut(s),y),h=apron[c];
    const roll=(1-ease(.7,1,q))*(.035*ease(h+.035,h+.247,y)+.093*ease(h-.05,sill,y));
    // Round the corners into the wings. Ease the last few mm so lamp offsets
    // are still well-defined at the outer edge of the stamped panel.
    const sweep=.47*q*q+.53*(1-sqrt(max(0,1-min(1,q)**(van?8:4))+.0025)+.05*min(1,q)**6);
    const rear=ev&&s<0?-.061*ease(.173,.041,abs(y-.675))*ease(.217,.63,q)
      + .034*ease(.116,.012,abs(y-.433))*ease(.22,.486,q)+.026*ease(.061,0,abs(y-.794)):0;
    const nose=(s>0?ev?.034:van?.038:.028:.016)*ease(cap[c]-.084,cap[c]+.043,y)*(1-ease(.7,1,q));
    return [s*(half-corner[c]*sweep-roll+d+rear*(1-ease(.824,1,q))-nose),y,z];
  };
  const front=face(1),tail=face(-1);
  // Headlamp and reflector layers sit just above the painted panel. Map their
  // local depth into the return, so the far lamp stays flush from the side.
  const end=(m,t)=>(q,y,d=0)=>{
    const depth=m===front&&((pri&&y>.534)||(van&&y>.743&&q>.501)||(alfa&&y>.55))?
      .0026+d*(van?.29:alfa?.329:.446):d;
    return m(q*t,y,d<0?d:depth);
  };
  const edgeAt=x=>width(x,crest(x));
  for(const t of ends){
    const sidePt=side(t);
    const stations=[cut(-1),cut(1),... [f,r].flatMap(a=>[a-arch-.001,...seq(38,u=>a-arch*cos(u*PI)),a+arch+.001])].sort((a,b)=>a-b);
    // One connected strip across both arches. Independent pieces here
    // produced a comb of specular seams, especially on curved metallic paint.
    const columns=[stations[0]];
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i],n=max(1,Math.ceil((b-a)/.041));
      for(let k=1;k<=n;k++)columns.push(mix(a,b,k/n));
    }
    sheet(columns.length-1,17,(u,v)=>{
      const x=columns[Math.round(u*(columns.length-1))],hi=crest(x),lo=low(x);
      const span=hi-lo;
      const a=lo+min(.225,span*.32),b=hi-min(.19,span*.36);
      const j=Math.round(v*17);
      const y=j<7?mix(lo,a,[0,.113,.22,.333,.433,.54,.76][j]):
        j<12?mix(a,b,(j-7)/5):mix(b,hi,[0,.35,.62,.829,.951,1][j-12]);
      return sidePt(x,j===17?hi:y);
    });
    for(const a of [f,r]){
      const curve=(u,R,d)=>sidePt(a-R*cos(PI*u),D+.018+R*sin(PI*u),d);
      const profile=[[0,-.006],[.002,.004],[.01,.008],[.029,.005],[.043,.001],[.064,-.002]];
      sheet(38,1,(u,v)=>curve(u,arch,-.006-.209*v),black,1);
      sheet(38,5,(u,v)=>{const [h,d]=profile[Math.round(v*5)];return curve(u,arch+h,d)},rx?coal:paint,rx?1:0);
      sheet(38,1,(u,v)=>[a-arch*cos(PI*u),mix(sill+.029,D+.018+arch*sin(PI*u),v),t*(w-.266)],black,1);
      for(const k of ends){
        const x=a+k*arch;
        sheet(4,3,(u,v)=>sidePt(x+k*u*.052,mix(sill,D+.02,v),.009*(1-u)),rx?coal:paint,rx?1:0);
        sheet(1,1,(u,v)=>sidePt(x,mix(sill,D+.02,v),-.252*u),black,1);
      }
    }
    sheet(36,4,(u,v)=>{
      const x=mix(r+arch+.006,f-arch-.006,u);
      return sidePt(x,sill-.016+.045*v,-.076*(1-v)**3);
    },rx||van||ev||alfa?black:paint,pri?0:1);
  }
  box(0,sill+.031,0,L-.86,.041,W-.67,black);
  // Separate die lines for the bonnet, deck lid, shoulders and front apron.
  const decks={};
  for(const s of ends){
    const m=face(s),c=+(s>0),l=cut(s),y=crest(l);
    const height=q=>mix(y,cap[c],1-abs(q)**3)+.014*ease(.66,.9,abs(q))*(1-abs(q)**15);
    sheet(80,22,(u,v)=>{
      const z=sin(PI*(u-.5)),Y=mix(sill+lift(l),height(z),v);
      return m(z*width(l,Y),Y);
    });
    // Fold the bottom hem into the undertray.
    sheet(48,1,(u,v)=>{
      const y=sill+lift(l),z=(u*2-1)*width(l,y);
      return [mix(m(z,y)[0],l-s*.115,v),y+.004*v,z];
    },black,1);
    // Close the tangent where the end panel and side have different row spacing.
    for(const t of ends)sheet(2,28,(u,v)=>{
      const Y=mix(sill+lift(l),y,v);
      return [l+s*.016*(1-2*u),Y,t*(width(l,Y)-.004-.007*(1-u))];
    });
    const A=post[c];
    const deck=(v,q)=>{
      const X=mix(A,l,v),Y=crest(X),z=q*mix(edgeAt(X),width(l,height(q)),v**3);
      const centre=mix(threshold[c],cap[c],v*(.52+.48*v));
      const h=mix(centre,Y,abs(q)**3)+.014*v*ease(.66,.9,abs(q))*(1-abs(q)**15)+(.014+.013*c)*sin(PI*v)*(1-q*q)
        +sin(PI*v)*style.crown*ease(.33,.785,abs(q))*ease(1,.723,abs(q))*(s<0?.31:1);
      const x=mix(A,m(q*width(l,height(q)),height(q))[0],v);
      return [x,h,z];
    };
    decks[s]=deck;
    const seam=u=>c?mix(style.lid[0],style.lid[1],u):.79;
    sheet(32,36,(u,v)=>deck(u,(2*v-1)*seam(u)),paint,c?30:0);
    for(const t of ends){
      sheet(32,8,(u,v)=>deck(u,t*mix(seam(u),1,v)));
      if(!ev&&(c||pri||alfa))wire(u=>deck(u,t*seam(u)),32,.0031,black,c?36:1);
    }
    if(!ev&&(c||pri||alfa))for(const u of [0,1])wire(v=>deck(u,(2*v-1)*seam(u)),42,.0036);
  }

  const roofPoint=(x,t)=>{
    const u=sat((x-post[2])/(post[3]-post[2])),k=2*u-1;
    const height=H-roof[0]*k*k-roof[1]*t*t-.019*t**8;
    return [x,height,t*topWidth*(1-.043*k*k)];
  };
  sheet(34,36,(u,v)=>roofPoint(mix(post[2],post[3],u),v*2-1),ev?black:paint,ev?1:0);
  sheet(10,10,(u,v)=>{const [x,y,z]=roofPoint(mix(post[2],post[3],u),1.92*v-.96);return [x,y-.029,z]},coal,1);
  const screens={};
  for(const s of ends){
    const c=+(s>0);
    const screen=(q,v,d=0)=>{
      const [x,y,z]=blend(decks[s](0,q),roofPoint(post[c+2],q),v);
      const a=sin(PI*v);
      return [x+s*(d+.036*a*(1-.7*q*q)),y+.65*d+.036*a,z];
    };
    screens[s]=screen;
    const low=s<0&&van?.062:.028,high=van?.78:.981;
    const win=(u,v,d=0)=>{
      const q=(2*u-1)*((s>0?.92:van?.87:rx?.86:.847)-.055*ease(.105,0,min(v,1-v)));
      return screen(q,mix(low,high,v),d);
    };
    sheet(32,16,win,van&&s<0?paint:0x162738,van&&s<0?0:5);
    for(const t of [0,1]){
      sheet(32,3,(u,v)=>screen(u*2-1,mix(t?high:low,t,v)));
      sheet(6,16,(u,v)=>blend(win(t,v),screen(t?1:-1,mix(low,high,v)),u));
    }
    if(!van||s>0)edge([...seq(18,u=>win(.49+.51*u,0)),...seq(16,v=>win(1,v)),...seq(32,u=>win(1-u,1)),...seq(16,v=>win(0,1-v)),...seq(18,u=>win(.51*u,0))],s<0&&van?.009:.015,s<0&&van?steel:black);
    if(ev)wire(u=>screen(2*u-1,1,.001),42,.011);
    if(s>0)for(const t of ends){
      const wipe=(u,h=.091)=>screen(.404*t+u,h,.019);
      edge([wipe(.104,.009),wipe(-.064,.116),wipe(-.18,.137)],.0075,coal);
      wire(u=>wipe(mix(-.446,.21,u),.164-.085*u),13,.011);
    }
    if(!c&&!van)for(let j=1;j<10;j++)wire(u=>win(.056+.888*u,.086*j+.065,-.004),16,.0011,0x543a36);
  }
  function flank(t){
    const m=side(t),g=(x,v,d=0)=>{
      const a=screens[-1](t,v),b=screens[1](t,v),p=sat((x-a[0])/(b[0]-a[0]));
      const lo=crest(x),e=roofPoint(x,t),u=blend(a,b,p);
      const k=mix(1,sin(PI*p)**.54,sin(PI*v));
      return [x,mix(u[1],mix(lo,e[1],v)+.022*sin(PI*v),k),
        mix(u[2],mix(t*edgeAt(x),e[2],v)+.018*t*sin(PI*v),k)+d*t];
    };
    const X=(s,v)=>screens[s](t,v)[0];
    const [left,right]=style.window;
    const corner=v=>.046*ease(.14,0,min(v,1-v));
    const rear=v=>mix(left[0],left[1],v)+corner(v)+(pri?.036*v*v:0);
    const fore=v=>mix(right[0],right[1],v)-corner(v);
    const low=x=>style.windowBase+(rx?.125:alfa?.119:ev?.175:pri?.085:0)*ease(-.82,-1.59,x);
    const top=x=>style.windowTop-.075*ease(post[2]+.38,post[2],x);
    const win=(u,v,d=0)=>{
      const x=mix(rear(v),fore(v),u);
      return g(x,mix(low(x),top(x),v),d);
    };
    sheet(42,16,win,0x1d2b36,5);
    for(const k of [0,1]){
      sheet(42,4,(u,v)=>{
        const x=win(u,k)[0];return g(x,mix(k?top(x):low(x),k,v));
      });
      const col=(u,v,d=0)=>{
        const x=win(k,v)[0],z=mix(low(x),top(x),v);
        const q=g(mix(x,X(k?1:-1,z),u),z);
        q[2]+=d*t;return q;
      };
      sheet(van?36:10,16,col);
      for(const j of [0,1]){
        const x=win(k,j)[0],z=j?top(x):low(x);
        sheet(van?32:10,5,(u,v)=>{
          const h=mix(z,j,v);
          return g(mix(x,X(k?1:-1,h),u),h);
        });
      }
      if(!k&&rx){
        const band=(u,v,d=.01)=>col(u,.012+.036*u+v*(.633-.547*u**.63),d);
        sheet(24,7,band,black,1);
        wire(u=>band(u,0,.014),24,.009,chrome,2);
        wire(u=>band(u,1,.011),24,.006);
      }
    }
    const lip=[...seq(21,u=>win(.49+.51*u,0)),...seq(16,v=>win(1,v)),...seq(42,u=>win(1-u,1)),...seq(16,v=>win(0,1-v)),...seq(21,u=>win(.51*u,0))];
    edge(lip,.015,black);
    if(rx||alfa)edge(lip.map(([x,y,z])=>[x,y,z+.014*t]),rx?.009:.0055,rx?chrome:steel,2);
    for(const [a,b,h] of style.bars)sheet(3,14,(u,v)=>{
      const x=mix(a,b,v)+(u-.5)*h;
      return g(x,mix(low(x),top(x),v),.009);
    },black,1);
    if(pri){
      for(const [a,b,h] of style.bars){
        const p=(u,v)=>{
          const x=mix(a,b,v)+u*h;
          return g(x,mix(low(x),top(x),v),.022);
        };
        sheet(4,16,(u,v)=>p(u*.8-.4,v));
        wire(v=>p(0,v),18,.0037);
      }
    }
    for(const x of style.doors){
      const start=crest(x),end=van&&x>1?D+arch+.042:sill+.064;
      wire(u=>g(x,u*low(x),.005),6,.0033);
      wire(u=>{
        const y=mix(start,end,u),X=x+(x<-.7?.245:x<.05?.026:.014)*u*u;
        if(ev&&x<0)return m(X,mix(start,.157,u),.027*ease(.433,.19,y)+.004);
        const q=x<-.7&&y<D+arch+.044?max(X,r+sqrt(max(0,(arch+.05)**2-max(0,y-D-.018)**2))):X;
        return m(q,y,.004);
      },30,.0035);
    }
    if(!ev)wire(u=>m(mix(r+arch+.053,f-arch-.105,u),sill+.064,.004),38,.0032);
    for(const x of style.handles){
      const y=crest(x)-(van?.045:.084);
      const z=width(x,y);
      bulge(x,y,z*t,.099,.027,.011,coal);
      if(ev)rect(m,x-.091,x+.091,y-.014,y+.014,black,1,.011);
      else{
        bulge(x,y+.009,t*(z+.017),.105,.019,.024,van?black:paint,van?1:0);
        wire(u=>m(x-.081+.162*u,y+.024,.027),9,.0044,van?coal:chrome,van?1:2);
      }
    }
    if(!ev)wire(u=>roofPoint(mix(post[2],post[3],u),t*.935),28,.006,ev?black:coal);
    const [mx,my]=style.mirror,sz=van?.139:ev?.091:.124,mz=w+sz*.59;
    const h=van?.158:.071;
    if(!ev){
    edge([[mx-.017,my-.072,t*(w-.071)],[mx-.029,my-.046,t*(w+.042)],[mx,my,t*mz]],van?.029:.024,black);
    const mir=(q,y,d=0)=>[mx-.054-.31*q-d,my+y,t*(mz+q)];
    sheet(24,9,(u,v)=>{
      const p=2*PI*u,a=v*1.864,curve=z=>abs(z)<1e-6?0:Math.sign(z)*abs(z)**(van?.48:.79);
      return [mx-.011+.1*cos(a)-.31*sz*curve(cos(p))*sin(a),my+h*curve(sin(p))*sin(a),t*(mz+sz*curve(cos(p))*sin(a))];
    },van||ev?black:paint,van||ev?1:0);
    sheet(24,2,(u,v)=>{
      const p=2*PI*u,curve=z=>abs(z)<1e-6?0:Math.sign(z)*abs(z)**(van?.48:.79);
      return mir(sz*mix(curve(cos(p))*.957,cos(p)*.932,v),h*mix(curve(sin(p))*.957,sin(p)*.924,v),mix(-.015,.009,v));
    },black,1);
    ring(mir,0,0,sz*.96,h*.95,.007,black);
    ring(mir,0,0,sz*.904,h*.84,.012,0x718089,3);
    if(van)wire(u=>[mx+.091-.052*u,my-.06,t*(mz+sz*(-.05+.836*u))],10,.009,0xe1dace,9);
    if(rx||alfa)wire(u=>[mx+.082-.032*u,my-.021,t*(mz+sz*(-.56+1.34*u))],12,.006,ice,8);
    }
    return {m,g,win};
  }
  const sides=ends.map(t=>({t,...flank(t),a:end(front,t),b:end(tail,t)}));
  return {sheet,wire,box,bulge,line,pad,rect,ring,front,tail,side,sides,face,decks,screens,roofPoint,low,crest,width,cut,
    black,coal,steel,chrome,ice,red,amber,paint,half,w,r,f,D,ends,mix,ease,seq,blend,interp};
};
// Two purpose-built silhouettes. Same metre / axle convention as the survey
// cars, with separate rolling wheels and a tilting sprung shell.
window.KubachiSport=function(T,n,paint=0,driver,fitDriver,scene,ground){
  const ev=n===11,{PI,sin,cos,sqrt,abs,max,min}=Math;
  const V=(...a)=>new T.Vector3(...a),root=new T.Group(),shell=new T.Group();root.add(shell);
  const [,L,W,H,B,F,R,O,D]=KubachiSport.specs[n-10].slice(0,9).map(k=>k/1000);
  const panels=KubachiPanels(T,L,W),crash=KubachiCrash(T,n,L,W,H);
  const f=L/2-O,r=f-B,half=L*.5;
  const mat=(color,shine=12,light=0)=>new T.MeshPhongMaterial({color,side:T.DoubleSide,
    specular:shine>100?0x9299aa:shine>30?0x464950:0x171717,shininess:shine,emissive:light});
  const body=mat([ev?0xd1d2d4:0xa61121,0x9b3130,0x415f7b,0x566747,0xbb9b61,0x303338,0x673451][paint],136);
  const black=mat(0x0c1015),rubber=mat(0x16171a),trim=mat(0x31333a,89),silver=mat(0xbfc1c6,89);
  const glass=mat(0x182331,155),pearl=mat(0xcbdfee,73,0x6b87a6),led=mat(0xffedcf,90,0xe7f1ff);
  const lens=mat(0x9a050b,101,0x420000),stop=mat(0xd50b12,84,0xdd0509),gold=mat(0xc6933f,55);
  glass.transparent=true;glass.opacity=.465;glass.specular.setHex(0x080b10);glass.depthWrite=false;
  const service=window.KubachiWorkCar?.equip(T,shell,n,L,W);
  const livery={value:0},inSeat={value:0};
  // Clearcoat sky band and a softer reflection of the mountain horizon.
  for(const [m,k] of [[body,.23],[glass,.144],[trim,.13],[silver,.41]]){
    m.customProgramCacheKey=()=> 'kubachi-finish-'+k;
    m.onBeforeCompile=s=>{
      if(m===body){
        if(service)s.uniforms.workCar=service.uniform;
        s.uniforms.livery=livery;s.uniforms.inSeat=inSeat;
        if(mods)Object.assign(s.uniforms,{tuning:mods.tuning,accent:mods.accent});
        s.vertexShader='varying vec3 coachPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoachPoint=position;');
        s.fragmentShader=(window.KubachiWorkCar?.glsl||'')+(window.KubachiTrim?.glsl||'')+'varying vec3 coachPoint;uniform float livery,inSeat;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          if(inSeat>.5&&coachPoint.x<1.06&&abs(coachPoint.z)<.935)discard;
          if(livery>.5&&coachPoint.y>.42){
            float w=abs(abs(coachPoint.z)-.125);
            float mask=1.-min(smoothstep(.079,.086,w),smoothstep(.004,.009,abs(w-.101)));
            diffuseColor.rgb=mix(diffuseColor.rgb,livery<1.5?vec3(.93,.86,.69):livery<2.5?vec3(.023,.027,.035):vec3(.72,.265,.068),mask);
          }
          ${mods?'diffuseColor.rgb=raceArt(diffuseColor.rgb,coachPoint,1.);':''}
          ${service?'diffuseColor.rgb=dutyPaint(diffuseColor.rgb,coachPoint,1.);':''}`);
      }
      if(m===body)panels.apply(s,'true');
      s.fragmentShader=s.fragmentShader.replace('#include <output_fragment>',`
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float ridge=.09*sin(ray.x*13.)+.055*cos(ray.z*21.)+.035*sin(ray.x*36.);
      float sky=smoothstep(ridge-.134,ridge+.091,ray.y);
      vec3 gloss=mix(vec3(.044,.051,.041),mix(vec3(.92,.95,1.),vec3(.12,.26,.45),smoothstep(0.,.78,ray.y)),sky);
      outgoingLight=mix(outgoingLight,gloss,${m===body&&mods?'(tuning.w==1.?.045:tuning.w==3.?.44:.23)':k}*(.30+.70*pow(1.-abs(dot(normalize(vViewPosition),normal)),1.9)));
      #include <output_fragment>`);};
  }
  const batches=new Map(),shutLines=new T.Group();shell.add(shutLines);
  function part(g,m,parent=shell,kind=0){
    if(!batches.has(parent))batches.set(parent,new Map());
    const b=batches.get(parent);if(!b.has(m))b.set(m,{p:[],n:[],i:[],k:[]});
    const a=b.get(m),off=a.p.length/3;
    for(let j=0;j<g.attributes.position.count;j++)a.k.push(kind);
    a.p.push(...g.attributes.position.array);a.n.push(...g.attributes.normal.array);
    for(const j of g.index.array)a.i.push(j+off);g.dispose();
  }
  const box=(m,x,y,z,l,h,w,a=0,o)=>part(new T.BoxGeometry(l,h,w).rotateZ(a).translate(x,y,z),m,o);
  const ell=(m,x,y,z,l,h,w,o)=>part(new T.SphereGeometry(1,20,12).scale(l,h,w).translate(x,y,z),m,o);
  const disc=(m,x,y,z,rad,h,o,ax=false)=>part(new T.CylinderGeometry(rad,rad,h,40).rotateZ(ax?PI/2:0).rotateX(ax?0:PI/2).translate(x,y,z),m,o);
  const torus=(m,x,y,z,rad,w,o,ax=false)=>part(new T.TorusGeometry(rad,w,9,48).rotateY(ax?PI/2:0).translate(x,y,z),m,o);
  // Seats, pillars and instrument binnacle are visible through the glass.
  const leather=mat(ev?0xe9e6de:0x4f1417,12);
  const seatPattern={value:0};
  leather.onBeforeCompile=shader=>{
    shader.uniforms.seatPattern=seatPattern;
    shader.vertexShader='varying vec3 chair;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchair=position;');
    shader.fragmentShader='uniform float seatPattern;varying vec3 chair;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(seatPattern>.5){
        vec2 a=vec2(chair.z,chair.y+.75*chair.x)*12.;
        float q=seatPattern<1.5?min(abs(fract(a.x+a.y)-.5),abs(fract(a.x-a.y)-.5)):
          seatPattern<2.5?abs(fract(a.x)-.5):abs(fract(a.y)-.5);
        diffuseColor.rgb*=.54+.46*smoothstep(.01,.085,q);
      }`);
  };
  const seatPad=new T.Group();shell.add(seatPad);
  box(black,-.207,ev?.432:.512,0,1.88,.032,1.63);
  box(black,-.77,ev?.625:.688,0,.085,.39,1.645);
  for(const d of [-1,1])box(black,.31,ev?.536:.621,d*.726,.744,.41,.132);
  box(black,.552,ev?.519:.639,0,.076,.267,1.485);
  if(ev)box(black,.149,.451,0,.953,.02,1.532);
  for(const d of [-1,1]){
    const y=ev?.964:1.086;
    ell(leather,-.43,y-.104,d*.341,.109,.258,.235);
    box(leather,-.2,y-.513,d*.341,.42,.103,.42,-.08,ev&&d<0?seatPad:shell);
    for(const s of [-1,1])ell(leather,-.39,y-.083,d*.341+s*.182,.106,.226,.062);
    ell(ev?leather:black,-.494,y+.112,.341*d,.102,.104,.144);
    if(!ev)ell(trim,-1.093,.996,.38*d,.091,.094,.128);
  }
  // Wrap the fascia behind the vents into both doors and bury its lower edge.
  if(!fitDriver?.casting){
  const baseDash=ev?.86:.984;
  box(black,.623,baseDash-.235,0,.529,.471,1.574);
  box(trim,.605,baseDash+.008,0,.502,.055,1.576);
  box(ev?leather:black,.351,baseDash-.042,0,.031,.074,1.59);
  box(ev?trim:silver,.333,baseDash-.081,0,.016,.007,1.59);
  for(const side of [-1,1]){
    const z=side*.697;
    box(black,-.027,baseDash-.214,side*.802,.75,.4,.066);
    box(ev?leather:trim,-.038,baseDash-.101,side*.77,.658,.108,.042);
    box(silver,-.01,baseDash-.16,side*.74,.402,.014,.019);
    if(!ev){
      disc(black,.257,baseDash-.04,z,.068,.05,shell,true);
      torus(trim,.226,baseDash-.04,z,.062,.008,shell,true);
      for(let j=-2;j<=2;j++)box(trim,.226,baseDash-.04+j*.018,z,.012,.004,.094);
    }
  }
  box(black,.14,baseDash-.333,0,.59,.244,.289);
  box(trim,.126,baseDash-.204,0,.39,.02,.236);
  if(!ev){
    box(black,.03,.794,0,.046,.174,.053,-.12);
    ell(trim,.006,.85,0,.045,.049,.035);
  }
  }
  const column=new T.Group();shell.add(column);
  // Keep the dashboard and the eye fixed when adjusting reach to the wheel.
  const dashX=-.146,dashY=ev?1.087:1.223;
  column.position.set(dashX+(ev?.348:.322),dashY-(ev?.236:.222),-.35);
  column.rotation.z=-.314;
  const bracket=new T.Group();shell.add(bracket);if(ev)bracket.position.set(-.137,-.074,0);
  box(black,.365,H-.149,0,.045,.072,.239,0,bracket);
  const sideLenses=[];
  const rearView=fitDriver?.mirror?.(root,L,W,ev?1.08:1.22,{sideX:.49,sideY:ev?.864:.979},sideLenses);
  const rearGlass=new T.Mesh(new T.PlaneGeometry(.224,.061),new T.MeshBasicMaterial({color:0xc2c8cd}));
  rearGlass.geometry.scale(-1,1,1);rearGlass.material.side=T.DoubleSide;rearGlass.rotation.y=-PI/2;
  rearGlass.position.set(.34,H-.149,0);rearGlass.visible=false;bracket.add(rearGlass);
  box(trim,.357,H-.122,0,.017,.044,.035,0,bracket);
  const inside=mat(0x16191e);


  // Keep one material batch per finish, including the moving service panel.
  const tones=new Map([[0x101318,black],[0x272c32,trim],[0xd7dcde,silver],[0xf3f7ff,pearl],[0xad1018,lens]]);
  function emit(g,c,k=1){
    if(!tones.has(c))tones.set(c,mat(c,k===2?89:24));
    const finish=k===30||!k?body:k===5?glass:k===8?led:k===12?stop:tones.get(c);
    part(g,finish,k===36?shutLines:shell,k);
  }
  const draw={
    T,add:emit,
    grid(nx,ny,fn,c,k){
      const g=new T.PlaneGeometry(1,1,nx,ny),pos=g.attributes.position;
      for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++)pos.setXYZ(i*(nx+1)+j,...fn(j/nx,i/ny));
      g.computeVertexNormals();emit(g,c,k);
    },
    edge(pts,r,c,k=1,count=5){
      if(pts.length<2||!pts.flat().every(Number.isFinite))throw Error('invalid path '+new Error().stack.split('\n').slice(1,4).join()+' '+JSON.stringify(pts.slice(0,2)));
      const path=new T.CatmullRomCurve3(pts.map(a=>V(...a)),false,'catmullrom',.32);
      emit(new T.TubeGeometry(path,max(4,pts.length-1),r,count),c,k);
    }
  };
  const config=ev?{
    paint:0xe4e6eb,sill:.139,arch:.392,corner:[.364,.381],waistIn:.066,apron:[.438,.248],
    waist:[[-1.9,.887],[-1.38,.944],[-.83,.816],[.395,.764],[1.41,.828],[1.68,.739]],
    cap:[.909,.523],threshold:[.94,.805],post:[-1.85,1.138,-.898,.049],
    roof:[.076,.048],topWidth:.695,crown:.112,lid:[.762,.452],window:[[-1.354,-.875],[.999,-.042]],
    windowBase:.04,windowTop:.913,bars:[],doors:[-.646,.923],handles:[],mirror:[.538,.855]
  }:{
    paint:0xac1022,sill:.164,arch:.373,corner:[.38,.343],waistIn:.021,apron:[.562,.394],
    waist:[[-1.928,.955],[-1.32,.994],[-.59,.904],[.965,.863],[1.526,.886],[1.83,.793]],
    cap:[.981,.704],threshold:[1.003,.937],post:[-1.752,1.012,-.931,.24],
    roof:[.078,.041],topWidth:.707,crown:.065,lid:[.866,.55],window:[[-1.335,-.949],[.843,.15]],
    windowBase:.041,windowTop:.891,bars:[[-.314,-.451,.085],[-1.134,-.953,.039]],
    doors:[-1.241,-.31,.827],handles:[-1.047,-.102],mirror:[.611,.99]
  };
  const coach=window.KubachiSkin(n,KubachiSport.specs[n-10],config,draw);
  for(const d of [-1,1]){
    const lensGeo=new T.CircleGeometry(1,26).scale(-.081,.043,1);
    const lens=new T.Mesh(lensGeo,new T.MeshBasicMaterial({color:0xb0bcc6,side:T.DoubleSide}));
    lens.rotation.y=-PI/2-d*.36;
    lens.position.set(config.mirror[0]-.078,config.mirror[1],d*(W/2+.066));lens.visible=false;shell.add(lens);sideLenses.push(lens);
  }
  {
    const {sheet,wire,line,pad,rect,ring,front,tail,sides,decks,screens,roofPoint,crest,mix,ease,seq}=coach;
    const dark=0x101318,grey=0x272c32,alloy=0xd7dcde,white=0xf3f7ff,rosso=0xad1018;
    const strip=(m,x,X,y,Y,d,w,c,k=1)=>line(m,[[x,y],[X,Y]],d,w,c,k);
    if(!ev){
      const breadth=y=>.018+.186*(1-max(0,1-(y-.191)/.49)**1.8);
      sheet(18,26,(u,v)=>front((2*u-1)*breadth(.191+v*.49),.191+v*.49,.018),dark,1);
      for(const d of [-1,1]){
        wire(v=>front(d*breadth(.191+.49*v),.191+.49*v,.038),25,.012,alloy,2);
        for(let j=-10;j<9;j++){
          const pts=[];
          for(let i=0;i<=28;i++){
            const y=.193+.485*i/28,q=.05*j+d*(y-.396);
            if(abs(q)<breadth(y)-.005)pts.push(front(q,y,.024));
          }
          if(pts.length>1)draw.edge(pts,.0037,grey);
        }
      }
      strip(front,-.202,.202,.68,.68,.039,.012,alloy,2);
      strip(front,-.02,.02,.191,.191,.038,.012,alloy,2);
      for(const [m,y,d] of [[front,.669,.051],[tail,.793,.023]]){
        ring(m,0,y,.054,.054,d,dark);
        ring(m,0,y,.051,.051,d+.003,alloy,2,.004);
        ring(m,0,y,.037,.037,d+.007,0xa3b2b8,2);
        strip(m,m===front?.016:-.016,m===front?.016:-.016,y-.03,y+.03,d+.014,.005,rosso);
        strip(m,m===front?.036:-.036,0,y+.005,y+.005,d+.014,.005,rosso);
        line(m,[[.011,y+.029],[.017,y+.014],[.005,y],[.027,y-.011],[.01,y-.025]].map(([z,Y])=>[m===front?-z:z,Y]),d+.014,.007,0x21634a);
      }
      for(const t of [-1,1]){
        sheet(12,8,(u,v)=>{const [x,y,z]=decks[1](.163+.344*u,t*(.338+.132*v+.026*u));return [x,y+.003,z]},dark,36);
        for(let j=0;j<4;j++)wire(u=>{const [x,y,z]=decks[1](.18+.084*j,t*(.351+.108*u+.002*j));return [x,y+.006,z]},7,.005,grey,36);
      }
      strip(tail,-.053,.053,.486,.486,.011,.003,dark);
      // A thin carbon lip follows the trunk radius.
      sheet(38,5,(u,v)=>{
        const q=1.54*(u-.5),[x,y,z]=decks[-1](.865+.135*v,q);
        return [x-.048*v,y+.002+.022*v*v,z];
      },grey,1);
      wire(u=>{const [x,y,z]=decks[-1](1,1.54*(u-.5));return [x-.045,y+.024,z]},41,.01,dark);
    }else{
      // Flush T on the nose, above the single inset air channel.
      const mark=(q,h)=>decks[1](.81+h,q);
      for(const d of [-1,1]){
        wire(u=>mark(.058*u*d,-.011+.019*u*u).map((x,i)=>i===1?x+.004:x),7,.004,alloy,2);
        wire(u=>mark(.046*u*d,.004+.014*u*u).map((x,i)=>i===1?x+.005:x),7,.006,alloy,2);
      }
      wire(u=>mark(0,.007+.064*u).map((x,i)=>i===1?x+.005:x),6,.007,alloy,2);
      pad(front,[[-.657,.149,.156],[-.506,.138,.303],[-.425,.137,.316],[0,.142,.318],[.425,.137,.316],[.506,.138,.303],[.657,.149,.156]],dark,1,.015,.007,grey);

      const logo=[[[0,0,4,0],[2,0,2,6]],[[4,0,0,0,0,6,4,6],[0,3,3,3]],[[4,0,0,0,0,3,4,3,4,6,0,6]],[[0,0,0,6,4,6]],[[0,6,2,0,4,6],[1,4,3,4]]];
      logo.forEach((letter,i)=>letter.forEach(stroke=>{
        const pts=[];for(let j=0;j<stroke.length;j+=2)pts.push([.116*(i-2)+(.008*stroke[j]-.016),.752-.006*stroke[j+1]]);
        line(tail,pts,.008,.0037,alloy,2);
      }));
    }
    for(const {t,a,b,m,g} of sides){
      if(ev){
        const profile=[[.428,.478,.481],[.503,.476,.52],[.617,.495,.562],[.771,.53,.61],[.886,.578,.65],[.929,.643,.663]];
        pad(a,profile,dark,1,.018,.006,dark);
        line(a,[[.484,.49],[.657,.521],[.784,.559],[.896,.638]],.033,.006,white,8);
        strip(a,.759,.893,.584,.647,.029,.006,grey);
        pad(a,[[.701,.314,.319],[.803,.335,.389],[.884,.571,.589]],0x96969c,2,.005,.003,0xa3a3a3);
        pad(m,[[.693,.739,.741],[.891,.701,.755],[1.012,.683,.758],[1.068,.742,.754]],dark,1,.008,.003,grey);
        line(m,[[.762,.737],[.995,.706],[1.049,.744]],.015,.006,grey);
        sheet(38,6,(u,v)=>m(mix(-.993,.971,u),.191+.182*(1-u*u)*v,.003+.017*sin(PI*v)*sin(PI*u)),config.paint,0);
        wire(u=>m(mix(-.994,.964,u),.151+.009*u,.017),42,.014,dark);
        wire(u=>b(.912*u,.817+.062*u**3,.049),44,.009,rosso,12);
        wire(u=>b(.914*u,.819+.062*u**3,.031),44,.019,dark);
        pad(b,[[.669,.78,.789],[.851,.761,.845],[.911,.851,.879]],grey,1,.008,.004);
        pad(b,[[.636,.155,.213],[.812,.183,.295],[.891,.212,.399],[.938,.313,.502],[.958,.444,.476]],dark,1,.021,.005);
        wire(u=>b(.739+.205*sin(PI*.5*u),.213+.27*u*u,.043),21,.022,dark);
        wire(u=>b(.414+.263*u,.329-.04*u*u,.044),21,.012,grey);
        sheet(22,7,(u,v)=>b(u*.853,.421+.141*u**4+.086*v,.023*sin(PI*v)*(1-u**5)),config.paint,0);
        pad(b,[[.587,.349,.352],[.718,.369,.391],[.804,.399,.438]],rosso,12,.009,.003);
      }else{
        pad(a,[[.257,.624,.634],[.339,.594,.663],[.473,.601,.687],[.617,.566,.718],[.703,.578,.734],[.817,.675,.744],[.874,.734,.741]],grey,1,.023,.004,dark);
        line(a,[[.294,.628],[.503,.669],[.585,.696],[.692,.712],[.82,.719]],.039,.009,white,8);
        line(a,[[.317,.61],[.478,.614],[.62,.582],[.701,.602],[.798,.674]],.04,.006,alloy,2);
        ring(a,.624,.649,.063,.061,.044,alloy,2);
        ring(a,.624,.649,.048,.049,.049,dark);
        ring(a,.624,.649,.032,.035,.055,0x748698,2);
        ring(a,.615,.665,.015,.013,.061,white,8);
        strip(a,.701,.799,.665,.703,.042,.018,alloy,2);
        const vent=[[.102,.217,.223],[.187,.183,.393],[.546,.184,.414],[.684,.206,.377],[.783,.248,.32],[.814,.275,.278]];
        pad(a,vent,dark,1,.017,.011,dark);
        for(let j=0;j<11;j++)for(const d of [-1,1]){
          const z=.2+j*.046;
          strip(a,z-.033*d,z+.039*d,.231,.354,.027,.003,grey);
        }
        strip(a,.571,.615,.187,.391,.04,.015,grey);
        line(a,[[.556,.446],[.668,.473],[.753,.472],[.845,.426]],.009,.01,dark);
        line(a,[[.05,.153],[.305,.129],[.644,.141],[.819,.184]],.029,.022,dark);
        if(t>0)ring(m,-1.505,.899,.074,.074,.005,dark,1,.003);
        pad(m,[[.928,.583,.604],[1.012,.534,.656],[1.054,.574,.697]],dark,1,.011);
        strip(m,.949,1.045,.601,.628,.021,.006,grey);
        strip(m,.987,1.048,.577,.591,.021,.005,grey);
        pad(m,[[.893,.747,.75],[.966,.738,.86],[1.037,.74,.742]],white,2,.016,.002,grey);
        for(const [x,y] of [[.949,.768],[.982,.767],[.967,.801],[.966,.78]])ring(m,x,y,.016,.016,.024,0x167e40);
        line(m,[[-.872,.247],[-.736,.281],[.434,.242],[1.082,.235]],.012,.011,config.paint,0);
        pad(b,[[.275,.775,.783],[.363,.735,.819],[.593,.677,.845],[.736,.716,.87],[.838,.767,.87],[.906,.84,.85]],0x690c15,1,.017,.008,dark);
        pad(b,[[.442,.746,.779],[.573,.729,.787],[.628,.731,.767]],alloy,2,.026);
        line(b,[[.382,.792],[.576,.813],[.781,.842],[.843,.849]],.033,.01,rosso,12);
        line(b,[[.371,.779],[.584,.8],[.829,.836]],.039,.005,rosso,12);
        line(b,[[.382,.792],[.398,.754],[.58,.697],[.737,.733],[.816,.78],[.843,.849]],.032,.009,rosso,12);
        strip(b,.65,.679,.723,.844,.037,.005,dark);
        if(t>0){
          const word=[[[6,0],[3,0],[0,2],[0,5],[3,6],[6,5],[6,3],[4,3]],[[8,2],[8,6]],[[11,2],[11,5],[13,6],[15,5],[15,2]],[[18,0],[18,6]],[[21,2],[21,6]],[[28,3],[25,2],[23,5],[25,6],[28,4],[29,6]]];
          for(const p of word)line(b,p.map(([x,y])=>[.364+x*.006-.002*y,.69-.005*y]),.015,.0037,alloy,2);
        }
        line(b,[[.053,.486],[.388,.491],[.532,.524],[.615,.678],[.657,.871],[.637,.97]],.01,.0036,dark);
        wire(u=>decks[-1](1-.145*u,t*.684).map((p,i)=>i===1?p+.004:p),8,.0034,dark);
        strip(b,.517,.81,.426,.443,.021,.011,rosso);
        for(const j of [0,1]){
          const z=t*(.517+.139*j),x=b(abs(z),.253,.041)[0];
          disc(trim,x+.045,.253,z,.065,.189,shell,true);
          torus(silver,x-.048,.253,z,.061,.0055,shell,true);
          disc(black,x-.052,.253,z,.055,.006,shell,true);
        }
      }
      sheet(38,9,(u,v)=>{
        const z=u*(ev?.927:.848);
        const floor=ev?.132+.113*u**3:.135+.049*u*u;
        const top=ev?.321+.011*ease(.503,.424,z)+.074*u**4:.313+.06*ease(.31,.606,z)-.106*ease(.714,.84,z);
        return b(z,mix(floor,top,v),.015+.049*(1-v)**2);
      },dark,1);
      if(ev){
        sheet(32,5,(u,v)=>b(.677+.232*u,mix(.178+.074*u,.286+.093*u*u,v),.039+.017*(1-v)),dark,1);
        wire(u=>b(.731*u,.298+.015*u**6,.033),28,.007,grey);
        wire(u=>b(.712*u,.132+.053*u**3,.068),23,.016,dark);
      }
      for(const z of (ev?[.407,.689]:[.082,.214,.349])){
        for(const j of [-1,1])sheet(9,3,(u,v)=>{
          const [x]=b(z,.195);
          const y0=ev?.133:.119;
          return [x+.179-.231*u,y0+.145*v+.047*(1-u)**2,t*(z+.026*v+.007*j)];
        },grey,1);
        wire(u=>b(z+.027*u,(ev?.137:.117)+.143*u,.063-.038*u),8,.009,grey);
      }
      if(ev)sheet(38,5,(u,v)=>{
        const q=.964*u,y=.169+.018*(1-u*u);
        return a(q,mix(y-.034,y+.022,v),.025*(1-v));
      },dark,1);
      else wire(u=>a(.824*u,.145,.045),35,.012,dark);
    }
  }
  box(black,-half+.007,ev?.552:.606,0,.031,.142,.568);
  const wheels=[],jets=[],contact=V(),tyreNormal=V(),localQ=new T.Quaternion();
  for(const d of [-1,1])for(const x of [f,r]){
    const hub=new T.Group(),spin=new T.Group();hub.add(spin);root.add(hub);
    hub.position.set(x,D,d*(x===f?F:R)/2);
    wheels.push({hub,spin,front:x===f});
    const t=ev?.128:.114;
    torus(rubber,0,0,0,D-.052,.053,spin);
    disc(rubber,0,0,0,D-.012,2*t,spin);
    torus(black,0,0,d*(t-.027),D-.053,.036,spin);
    const originalRim=new T.Group();spin.add(originalRim);wheels.at(-1).originalRim=originalRim;
    const radius=ev?.282:.249;
    disc(trim,0,0,d*t,radius,.009,originalRim);
    disc(silver,0,0,d*(t+.004),radius*.769,.004,originalRim);
    box(lens,-.141,0,d*(t+.011),.077,.201,.021,0,hub);
    torus(trim,0,0,d*(t+.023),radius-.006,.012,originalRim);
    disc(black,0,0,d*(t+.027),.048,.034,originalRim);
    disc(ev?silver:gold,0,0,d*(t+.044),.022,.008,originalRim);
    for(let j=0;j<5;j++){
      const a=PI*2*j/5,z=d*(t+.023);
      if(!ev){
        const X=.141*cos(a),Y=.141*sin(a);
        part(new T.TorusGeometry(.083,.021,8,28).translate(X,Y,z),trim,originalRim);
        box(trim,.17*cos(a+.628),.17*sin(a+.628),z,.159,.031,.032,a+.628,originalRim);
      }else for(const k of [-1,1]){
        const q=a+.197*k;
        box(trim,.151*cos(q),.151*sin(q),z,.255,.031,.036,q+.086*k,originalRim);
        box(silver,.151*cos(q),.151*sin(q),z+d*.018,.254,.006,.003,q+.086*k,originalRim);
      }
      disc(black,.037*cos(a),.037*sin(a),d*(t+.044),.007,.008,originalRim);
    }
    if(ev){
      const geo=new T.CylinderGeometry(.106,.179,.141,24).translate(x,.099,d*.647);
      part(geo,trim);
      const flare=new T.Mesh(new T.CylinderGeometry(.135,.236,1,24,1,true).translate(0,-.5,0),
        new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
          vertexShader:'varying vec2 co;void main(){co=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:'varying vec2 co;void main(){float u=co.y;float v=.73+.21*cos(co.x*62.83);gl_FragColor=vec4(mix(vec3(.04,.44,1.),vec3(.89,.97,1.),u*u),u*u*v*.79);}' }));
      flare.position.set(x,.072,d*.647);shell.add(flare);jets.push(flare);
      const glow=new T.Mesh(new T.SphereGeometry(.116,16,8),new T.MeshBasicMaterial({color:0xd3f4ff}));
      glow.position.set(x,.069,d*.647);glow.scale.y=.62;shell.add(glow);flare.userData.core=glow;
    }
  }
  for(const [owner,set] of batches)for(const [m,{p,n,i,k}] of set){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(i);if(m===body)g.setAttribute("coach",new T.Float32BufferAttribute(k,1));
    const mesh=new T.Mesh(g,m);mesh.receiveShadow=m!==glass&&m!==body;mesh.castShadow=m===body||m===glass||m===rubber;owner.add(mesh);
  }
  if(ev){
    const pool=new T.PointLight(0x82c3ff,0,4);
    pool.position.y=.082;root.add(pool);root.userData.pool=pool;
  }
  const parts=shell.children.filter(m=>m.isMesh&&m.material?.isMeshPhongMaterial&&m.material!==glass&&!m.position.lengthSq());
  for(const mat of new Set([glass,...parts.map(m=>m.material)])){
    const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-crash-'+(mat===glass?'glass':'metal');
    mat.onBeforeCompile=(s,r)=>{before.call(mat,s,r);crash.shader(s,mat===glass)};
  }
  const hood=window.KubachiHood?.(T,shell,n,paint,L,W,H,parts.filter(m=>m.material===body));
  const bumpers=window.KubachiBumpers?.(T,shell,n,paint,L,W,H,parts,scene,ground);
  const plate=document.createElement('canvas');plate.width=384;plate.height=86;
  const ctx=plate.getContext('2d');ctx.fillStyle='#f6f6ed';ctx.fillRect(0,0,384,86);
  ctx.fillStyle='#17191d';ctx.font='bold 66px Arial';ctx.fillText(ev?'Т 011 ЕА':'А 505 РА',11,67);
  ctx.fillRect(288,0,4,86);ctx.font='bold 50px Arial';ctx.fillText('05',307,46);ctx.font='bold 22px Arial';ctx.fillText('RUS',298,74);
  ctx.fillStyle='#1a5cbd';ctx.fillRect(348,62,29,6);ctx.fillStyle='#c91517';ctx.fillRect(348,68,29,6);
  const tag=new T.Mesh(new T.PlaneGeometry(.553,.124),new T.MeshBasicMaterial({map:new T.CanvasTexture(plate)}));
  tag.rotation.y=-PI/2;tag.position.set(-half-.012,ev?.552:.606,0);shell.add(tag);
  if(!ev){const frontTag=tag.clone();frontTag.geometry=new T.PlaneGeometry(.494,.106,20,3);
    const p=frontTag.geometry.attributes.position;
    for(let i=0;i<p.count;i++)p.setXYZ(i,...coach.front(-.521-p.getX(i),.498+p.getY(i),.037));
    frontTag.rotation.y=0;frontTag.position.set(0,0,0);shell.add(frontTag)}
  const fit=fitDriver?.casting?.(n,shell,column,dashX,dashY,.163,.02);
  // Seat height leaves room under the curved headliner, including the papakha.
  const seatDrop=hero=>hero===4?.066:hero===2?.018:0;
  let steerHands,instruments,speedBefore=0,step=.016;const hidden=[];
  if(driver){
    const {body,limbs}=driver;
    driver.root.position.set(-.132,ev?.501:.621,-.35);
    driver.root.scale.multiplyScalar(ev?.88:.948);shell.add(driver.root);
    if(fitDriver?.seated)fitDriver.seated(driver,-1,.075,true);
    else {
      body.position.set(0,0,0);body.rotation.set(0,0,.075);
      for(const o of body.children)if(o.isMesh){
        o.geometry.computeBoundingBox();if(o.geometry.boundingBox.min.y<-.22)o.visible=false;
      }
    }
    for(const {arm,hand,thigh,shin,foot,d} of limbs){
      thigh.visible=shin.visible=foot.visible=false;
      arm.rotation.set(-d*.04,0,.995);hand.rotation.set(0,0,.977);
    }
    hidden.push(...body.children.filter(o=>o.visible&&!limbs.some(l=>l.arm===o)));
  }
  // The compact Roadster only exposes the front passenger seat. Giulia
  // also uses the two rear head restraints, in the room's stable seat order.
  const guests=Array(ev?1:3).fill(null);
  function seatGuests(roster,turn,t){
    if(!driver||!fitDriver?.passenger)return;
    for(let i=0;i<guests.length;i++){
      const u=roster?.[i],key=u&&[u.look,u.hero].join(':');
      let item=guests[i];
      if(item&&item.key!==key){
        item.root.removeFromParent();item.dispose?.();guests[i]=item=null;
      }
      if(!u)continue;
      if(!item){
        const side=i===1?-1:1;
        item=fitDriver.passenger(u,side,i?.118:.075,i===0);
        if(!item)continue;
        item.key=key;guests[i]=item;
        item.root.name='occupant-'+(i+1);
        item.root.position.set(i?-.898:-.132,(i?.562:ev?.501:.621)-seatDrop(u.hero),side*(i?.368:.35));
        item.root.scale.multiplyScalar(ev?.88:i?.92:.948);
        shell.add(item.root);
      }
      fitDriver.restore?.(item);item.root.visible=true;
      const head=item.head?.root||item.head;
      if(head?.rotation)head.rotation.set(.018*sin(t*1.73+i),.093*sin(t*.86+i)-turn*.15,-.04);
    }
  }
  const mods=window.KubachiTrim?.setup(T,n,shell,root,wheels,L,W,H,B,F,R,O,D,ev?.285:.245);
  const originalColor=body.color.getHex();
  function animate(dt,speed,act,t,p){
    if(mods){
      mods.update(p.kit);
      const {get,fabrics}=window.KubachiTrim;
      leather.color.setHex(fabrics[get(p.kit,'seat')]||(ev?0xe9e6de:0x4f1417));
      seatPattern.value=get(p.kit,'quilt');
      body.color.setHex(window.KubachiTrim.paint(paint,p.kit)?window.KubachiTrim.hex(paint,p.kit):originalColor);
      body.shininess=mods.tuning.value.w===1?12:136;
    }
    for(const lens of sideLenses)lens.visible=false;
    seatPad.visible=true;bracket.position.z=0;rearGlass.visible=false;inSeat.value=0;instruments?.hide();speedBefore=speed;step=dt;for(const item of hidden)item.visible=true;glass.opacity=ev?.56:.515;
    shutLines.visible=!p.hood;
    crash.update(p);hood?.update(p,dt);bumpers?.update(p,dt);
    if(driver){
      fitDriver?.restore?.(driver);driver.root.visible=!p.parked;
      if(!steerHands){
        driver.root.position.y=(ev?.501:.621)-seatDrop(p.hero);
        steerHands=fitDriver?.(driver,column,.163,.02);
      }
    }
    seatGuests(p.parked?null:p.passengers,p.turn||0,t);
    panels.update(p.scars);
    service?.update(p);
    livery.value=p.livery||0;
    fit?.update((p.turn||0)*.91,min(1,max(0,1.6*sin(((p.hour??12)-6)*PI/13))),true,p.kit);
    steerHands?.((p.turn||0)*.91,p.turn||0,t);
    if(driver?.head)driver.head.rotation.y=-(p.turn||0)*.21;
    if(p.chassis&&ground){
      root.updateWorldMatrix(true,false);
      root.getWorldQuaternion(localQ).invert();
    }
    for(const {hub,spin,front} of wheels){
      hub.rotation.y=front?-(p.wheelAngle??(p.turn||0)*.41):0;
      hub.position.y=D;
      if(p.chassis&&ground){
        contact.set(hub.position.x,0,hub.position.z).applyMatrix4(root.matrixWorld);
        const {x,y,z}=contact,h=ground(x,z)??y,reach=p.chassis.travel??(ev?.099:.091);
        // A wide, low-profile tyre touches a bank at its shoulder. Solve
        // for the necessary translation along the local suspension axis.
        tyreNormal.set((ground(x-.13,z)??h)-(ground(x+.13,z)??h),.26,
          (ground(x,z-.13)??h)-(ground(x,z+.13)??h)).normalize();
        const gap=(h-y)*tyreNormal.y;
        tyreNormal.applyQuaternion(localQ);
        const alignment=max(.48,tyreNormal.y),angle=hub.rotation.y;
        const lateral=abs(tyreNormal.z*cos(angle)+tyreNormal.x*sin(angle));
        const travel=p.onStone?(h-y)/max(.5,root.matrixWorld.elements[5]):
          (gap+D*(1-alignment)+(ev?.0896:.0798)*lateral)/alignment;
        // A bank sampled above the wheel arch is a wall, not additional
        // suspension stroke. Bound compression as well as rebound.
        hub.position.y+=min(reach,max(p.lift?-.058:-reach-.063,travel));
      }
      spin.rotation.z-=speed*dt/D;
    }
    shell.position.y=(p.dip||0)+(p.instrument?.stance===1?-.064:p.instrument?.stance===2?.088:0);
    led.emissiveIntensity=p.instrument?.switches&4?2.1:1;
    if(p.instrument?.switches&8)glass.opacity=.17;shell.rotation.x=(p.bank||0)-(p.chassis?.lean||0);
    shell.rotation.z=(p.pitchKick||0)+(p.chassis?.nod||0);
    if(ev)root.userData.pool.intensity=p.lift>.08?1.3*max(0,1-p.lift/3.9):0;
    for(const j of jets){
      j.visible=j.userData.core.visible=p.lift>.08;
      j.scale.y=min(p.lift||0,1.29+.14*cos(45*t+2*j.position.x)+.35*min(1,abs(p.vy||0)/6));
    }
    stop.emissive.setHex(speed<-.4||p.braking?0xff2121:0xcb0710);
  }
  function cockpit(camera,p,guest){
    if(!guest)for(const item of hidden)item.visible=false;
    seatPad.visible=!!guest;inSeat.value=1;glass.opacity=.065;
    const y=dashY,x=dashX;
    instruments??=fitDriver?.cabin?.(n,shell,column,x,y,.163,.02,fit);
    instruments?.refresh(speedBefore,p.hour??12,step,(p.turn||0)*.91,p);
    shell.updateWorldMatrix(true,false);
    if(guest){
      const {i}=guest;
      driver?.atWheel?.(step,p.turn||0,speedBefore,max(0,-(guest.s.ax||0)*.1));
      fitDriver?.interior?.(driver);
      for(let j=0;j<guests.length;j++)fitDriver?.interior?.(guests[j],j===i,max(0,-(guest.s.ax||0)*.1));
      KubachiRideCabin.view(camera,p,shell,i?-.526:x-.015,y-(i?.13:ev?.05:.036),i?(i===1?-.033:.033):.379,guest,step);
    }else{
      const tall=camera.aspect<1,tallEV=ev&&tall;
      camera.position.set(x-(tallEV?.136:tall?.122:.105),y+(tallEV?-.002:.024),tallEV?-.277:tall?-.35:-.332).applyMatrix4(shell.matrixWorld);
      camera.lookAt(V(x+3.6,y-(tallEV?.83:tall?.6:.829),(tallEV?.108:tall?-.35:-.03)+(tall&&!ev?.08:.16)*(p.turn||0)).applyMatrix4(shell.matrixWorld));
      camera.fov=tallEV?89:tall?91:76;camera.updateProjectionMatrix();
      bracket.position.z=camera.aspect<1?-.148:0;
    }
    if(rearView&&!p.preview){
      rearGlass.material.map=rearView(camera,abs(speedBefore)>.21);rearGlass.visible=true;
      for(const lens of sideLenses)lens.visible=true;
    }
  }
  return {root,animate,cockpit,dispose(){
    service?.dispose();rearGlass.material.map=null;
    for(const lens of sideLenses)lens.material.map=null;
    mods?.dispose();fit?.dispose();instruments?.dispose();hood?.dispose();bumpers?.dispose();
    seatGuests(null,0,0);
    if(driver){driver.root.removeFromParent();driver.dispose?.()}
    const mats=new Set();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}});
    for(const m of mats){m.map?.dispose();m.dispose()}
  }};
};
window.KubachiSport.specs=[
  ['Giulia',4639,1873,1426,2820,1555,1607,795,337,245,0xba1021,730,835,99,1150],
  ['Roadster',4580,2058,1263,2840,1680,1710,870,354,285,0xe4e6eb,615,710,56,1020]
];
