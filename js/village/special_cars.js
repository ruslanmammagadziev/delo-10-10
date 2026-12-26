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
  const body=mat([ev?0xe4e6eb:0xba1021,0x181d24,0xeeeae1,0x315773,0x9d1829,0x717e70,0x93816b][paint],136);
  const black=mat(0x0c1015),rubber=mat(0x16171a),trim=mat(0x31333a,89),silver=mat(0xbfc1c6,89);
  const glass=mat(0x182331,155),pearl=mat(0xcbdfee,73,0x6b87a6),led=mat(0xffedcf,90,0xe7f1ff);
  const lens=mat(0x9a050b,101,0x420000),stop=mat(0xd50b12,84,0xdd0509),gold=mat(0xc6933f,55);
  glass.transparent=true;glass.opacity=.465;glass.specular.setHex(0x505866);glass.depthWrite=false;
  const livery={value:0},inSeat={value:0};
  // Clearcoat sky band and a softer reflection of the mountain horizon.
  for(const [m,k] of [[body,.23],[glass,.144],[trim,.13],[silver,.41]]){
    m.customProgramCacheKey=()=> 'kubachi-finish-'+k;
    m.onBeforeCompile=s=>{
      if(m===body){
        s.uniforms.livery=livery;s.uniforms.inSeat=inSeat;
        s.vertexShader='varying vec3 coachPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoachPoint=position;');
        s.fragmentShader='varying vec3 coachPoint;uniform float livery,inSeat;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          if(coachPoint.x<.735&&coachPoint.x> -1.06&&abs(coachPoint.z)<.809&&coachPoint.y>.672&&coachPoint.y<1.028)discard;
          if(inSeat>.5&&coachPoint.x<1.06&&abs(coachPoint.z)<.935)discard;
          if(livery>.5&&coachPoint.y>.42){
            float w=abs(abs(coachPoint.z)-.125);
            float mask=1.-min(smoothstep(.079,.086,w),smoothstep(.004,.009,abs(w-.101)));
            diffuseColor.rgb=mix(diffuseColor.rgb,livery<1.5?vec3(.93,.86,.69):livery<2.5?vec3(.023,.027,.035):vec3(.72,.265,.068),mask);
          }`);
      }
      if(m===body)panels.apply(s,'true');
      s.fragmentShader=s.fragmentShader.replace('#include <output_fragment>',`
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float ridge=.09*sin(ray.x*13.)+.055*cos(ray.z*21.)+.035*sin(ray.x*36.);
      float sky=smoothstep(ridge-.134,ridge+.091,ray.y);
      vec3 gloss=mix(vec3(.044,.051,.041),mix(vec3(.92,.95,1.),vec3(.12,.26,.45),smoothstep(0.,.78,ray.y)),sky);
      outgoingLight=mix(outgoingLight,gloss,${k}*(.30+.70*pow(1.-abs(dot(normalize(vViewPosition),normal)),1.9)));
      #include <output_fragment>`);};
  }
  const batches=new Map(),shutLines=new T.Group();shell.add(shutLines);
  function part(g,m,parent=shell){
    if(!batches.has(parent))batches.set(parent,new Map());
    const b=batches.get(parent);if(!b.has(m))b.set(m,{p:[],n:[],i:[]});
    const a=b.get(m),off=a.p.length/3;
    a.p.push(...g.attributes.position.array);a.n.push(...g.attributes.normal.array);
    for(const j of g.index.array)a.i.push(j+off);g.dispose();
  }
  const box=(m,x,y,z,l,h,w,a=0,o)=>part(new T.BoxGeometry(l,h,w).rotateZ(a).translate(x,y,z),m,o);
  const ell=(m,x,y,z,l,h,w,o)=>part(new T.SphereGeometry(1,20,12).scale(l,h,w).translate(x,y,z),m,o);
  const disc=(m,x,y,z,rad,h,o,ax=false)=>part(new T.CylinderGeometry(rad,rad,h,40).rotateZ(ax?PI/2:0).rotateX(ax?0:PI/2).translate(x,y,z),m,o);
  const torus=(m,x,y,z,rad,w,o,ax=false)=>part(new T.TorusGeometry(rad,w,9,48).rotateY(ax?PI/2:0).translate(x,y,z),m,o);
  function line(m,pts,radius,owner=shell){
    const path=new T.CatmullRomCurve3(pts.map(a=>V(...a)));
    part(new T.TubeGeometry(path,Math.max(6,pts.length*3),radius,6,false),m,owner);
  }
  function patch(m,rows,flip=false){
    const q=rows[0].length,idx=[];
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<q-1;j++){
      const a=i*q+j;
      if(flip)idx.push(a,a+1,a+q,a+q,a+1,a+q+1);
      else idx.push(a,a+q,a+1,a+q,a+q+1,a+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3));g.setIndex(idx);
    // Central tangents avoid specular stair-steps where an arch meets a
    // long door panel. Weld mirror normals along the centre of each panel.
    const normals=[];
    for(let i=0;i<rows.length;i++)for(let j=0;j<q;j++){
      const a=V(...rows[min(i+1,rows.length-1)][j]).sub(V(...rows[max(i-1,0)][j]));
      const b=V(...rows[i][min(j+1,q-1)]).sub(V(...rows[i][max(0,j-1)]));
      const normal=a.cross(b);
      if(rows[i][j][2]===0)normal.z=0;
      if(flip)normal.negate();
      normals.push(...normal.normalize().toArray());
    }
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));part(g,m);
  }
  const sample=(a,x,j)=>{
    let k=0;while(k<a.length-2&&x>a[k+1][0])k++;
    const A=a[max(0,k-1)][j],B=a[k][j],C=a[k+1][j],D=a[min(a.length-1,k+2)][j];
    const t=min(1,max(0,(x-a[k][0])/(a[k+1][0]-a[k][0])));
    return B+.5*t*(C-A+t*(2*A-5*B+4*C-D+t*(3*(B-C)+D-A)));
  };
  const seq=(a,b,n,fn)=>Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n,i));
  // Longitudinal stations: centreline height, shoulder and half-width.
  const shape=ev?
    [[-half,.945,.815,.775],[-2.18,.951,.831,.907],[-1.81,.946,.895,1.001],[r,.956,.917,1.029],[-.82,.881,.801,.987],[0,.794,.718,.937],[.79,.77,.771,.945],[1.38,.761,.837,.994],[1.83,.651,.739,.966],[2.12,.541,.569,.873],[half,.485,.439,.714]]:
    [[-half,1.014,.921,.712],[-2.277,1.048,.943,.788],[-2.08,1.042,.991,.891],[r,1.012,.979,.938],[-.72,.946,.897,.92],[0,.91,.851,.912],[.88,.933,.852,.913],[1.5,.902,.846,.928],[1.93,.816,.782,.896],[2.19,.751,.707,.791],[half,.699,.662,.631]];
  const edge=x=>sample(shape,x,3),top=x=>sample(shape,x,1),belt=x=>sample(shape,x,2);
  const arch=x=>{const d=min(abs(x-f),abs(x-r)),a=D+.045;return d<a?D+sqrt(a*a-d*d):.151};
  const skin=(x,d)=>{
    const w=edge(x),a=top(x),b=belt(x),y=arch(x),k=max(b-.11,y+.026);
    return [[x,a,0],[x,a-.008,d*w*.32],[x,.42*a+.58*b+.016,d*w*.69],
     [x,b+.034,d*w*.87],[x,b+.017,d*w*.952],[x,b-.015,d*w*.987],
     [x,k,d*w],[x,(k+y)*.5,d*(w-.008)],[x,y,d*(w-.044)],[x,y-.016,d*(w-.177)],[x,.17,d*(w-.187)]];
  };
  for(const d of [-1,1]){
    // Subdivide broad highlights across the bonnet, doors and haunches.
    const panels=seq(-half,half,148,x=>{
      const pts=skin(x,d),row=[pts[0]];
      for(let i=0;i<pts.length-1;i++){
        const n=[7,7,5,3,2,3,6,5,2,2][i];
        const a=pts[i],b=pts[i+1];
        for(let j=1;j<=n;j++){
          const t=j/n;
          row.push([x,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t]);
        }
      }
      return row;
    });
    patch(body,panels,d>0);
    for(const x of [-half,half]){
      const p=skin(x,d);
      patch(body,[p.slice(0,9),p.slice(0,9).map(([x,y,z])=>[x,.159,z])],x*d<0);
    }
    for(const x of [r,f]){
      const arc=seq(0,PI,27,a=>{const X=x+(D+.045)*cos(a);return [X,D+(D+.045)*sin(a),d*(edge(X)-.035)]});
      line(body,arc,.027);
      line(black,arc.map(([x,y,z])=>[x,y-.018,z-d*.032]),.023);
    }
    box(black,(r+f)/2,.14,.862*d,B-.71,.087,.121);
    line(trim,[[r+.44,.226,d*.894],[0,.198,d*.895],[f-.44,.172,d*.877]],.024);
    line(black,seq(.93,half-.12,9,x=>[x,top(x)*.66+belt(x)*.34+.014,d*edge(x)*.578]),.006,shutLines);
  }
  box(black,0,.136,0,L-.28,.086,1.42);
  // Seats, pillars and instrument binnacle are visible through the glass.
  const leather=mat(ev?0xe9e6de:0x4f1417,12);
  const seatPad=new T.Group();shell.add(seatPad);
  box(black,-.207,ev?.432:.512,0,1.88,.032,1.63);
  box(black,-.77,ev?.625:.688,0,.085,.39,1.645);
  for(const d of [-1,1])box(black,.31,ev?.536:.621,d*.726,.744,.41,.132);
  box(black,.552,ev?.519:.639,0,.076,.267,1.485);
  if(ev)box(black,.149,.451,0,.953,.02,1.532);
  for(const d of [-1,1]){
    const y=ev?.964:1.086;
    ell(leather,-.43,y-.104,d*.341,.109,.258,.235);
    box(leather,-.2,y-.31,d*.341,.42,.103,.42,-.08,ev&&d<0?seatPad:shell);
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
  column.position.set(.267,ev?.851:.987,-.35);
  column.rotation.z=-.314;
  const bracket=new T.Group();shell.add(bracket);
  box(black,.365,H-.105,0,.045,.072,.239,0,bracket);
  const sideLenses=[];
  const rearView=fitDriver?.mirror?.(root,L,W,ev?1.08:1.22,{sideX:.49,sideY:ev?.864:.979},sideLenses);
  const rearGlass=new T.Mesh(new T.PlaneGeometry(.224,.061),new T.MeshBasicMaterial({color:0xc2c8cd}));
  rearGlass.geometry.scale(-1,1,1);rearGlass.material.side=T.DoubleSide;rearGlass.rotation.y=-PI/2;
  rearGlass.position.set(.34,H-.105,0);rearGlass.visible=false;bracket.add(rearGlass);
  box(trim,.357,H-.059,0,.017,.169,.035,0,bracket);
  const inside=mat(0x16191e);
  box(inside,-.362,H-.022,0,.587,.033,.963);
  // A curved greenhouse with separate glass, weather strips and pillars.
  const cabin=ev?
    [[-1.83,.944,.91,.77],[-1.49,1.014,.872,.802],[-.835,1.198,.836,.798],[-.36,1.24,.791,.79],[.01,1.217,.77,.799],[.56,1.067,.781,.822],[1.12,.783,.762,.737]]:
    [[-1.71,1.027,.982,.789],[-1.46,1.185,.947,.824],[-.92,1.376,.93,.827],[-.55,1.426,.9,.819],[.12,1.409,.888,.814],[.39,1.326,.89,.827],[.966,.932,.902,.79]];
  const rear=cabin[0][0],nose=cabin.at(-1)[0];
  const pane=(x,d,t)=>{
    const b=sample(cabin,x,2),a=sample(cabin,x,1),h=a-b,w=sample(cabin,x,3);
    return [x,b+h*t,d*(w-h*(.206*t+.162*t*t))];
  };
  for(const d of [-1,1]){
    patch(glass,seq(rear,nose,53,x=>seq(0,1,5,h=>pane(x,d,h))),d<0);
    const roof=x=>{
      const [,y,z]=pane(x,d,1);return seq(0,1,19,t=>[x,y+.035*(1-t*t),z*t]);
    };
    patch(glass,seq(rear,nose,72,roof),d>0);
    if(!ev)patch(body,seq(-.962,.271,22,x=>roof(x).map(([x,y,z])=>[x,y+.012,z])),d>0);
    patch(inside,seq(-.92,ev?.182:.279,15,x=>roof(x).map(([x,y,z])=>[x,y-.015,z])),d>0);
    line(ev?trim:body,seq(rear,nose,28,x=>pane(x,d,1)),ev?.021:.034);
    line(trim,seq(rear,nose,28,x=>pane(x,d,.008)),.019);
    const a=ev?-.96:-1.02,b=ev?.045:.25;
    line(inside,[pane(nose,d,0),pane(.68,d,.45),pane(b,d,.99)],.046);
    if(!ev)line(inside,[pane(nose,d,0),pane(.708,d,.61),pane(b,d,.99)],.041);
    patch(body,seq(rear,a,18,x=>seq(0,1,5,t=>{
      const [X,Y,Z]=pane(x,d,t);
      return [X,Y,Z+d*(.006+.018*t)];
    })),d<0);
    line(ev?trim:body,seq(rear,a,18,x=>pane(x,d,1)),.022);
    if(!ev){
      line(black,seq(0,1,8,t=>pane(-.395-.079*t,d,t)),.045);
      line(black,seq(0,1,8,t=>pane(-1.21+.19*t,d,t)),.018);
    }
    for(const x of (ev?[-.87]:[-.95,-.321])){
      const z=d*(edge(x)-.004);
      box(black,x,.8+(ev?-.11:0),z,.186,.025,.043);
      if(!ev)ell(body,x,.796,z+d*.027,.099,.021,.024);
      if(!ev)line(black,seq(.219,belt(x)-.076,12,y=>{
        const u=x-.084+.148*(1-y)**2;
        return [u,y,d*(edge(u)-.018+.021*(y-.21))];
      }),.007);
    }
    const y=ev?.864:.979;
    line(trim,[[.62,y-.11,d*.78],[.604,y-.015,d*.935],[.573,y,d*1.001]],.033);
    ell(trim,.585,y,d*.994,.098,.065,.141);
    const lensGeo=new T.CircleGeometry(1,30).scale(-.091,.042,1);
    const lens=new T.Mesh(lensGeo,new T.MeshBasicMaterial({color:0xb0bcc6,side:T.DoubleSide}));
    lens.rotation.y=-PI/2-d*.46;
    lens.position.set(.481,y+.028,d*.915);lens.visible=false;shell.add(lens);sideLenses.push(lens);
  }
  // The sealed canopy has a dark inner liner. In driver view the outer
  // shell is hidden so the road remains visible above the instrument cowl.
  for(const d of [-1,1]){
    for(const side of [-1,1]){
      const x=side<0?-half:half;
      line(black,[[x+side*.006,.152,0],[x,.152,d*.581],[x-side*.069,.152,d*.801],[x-side*.31,.151,d*.881]],.049);
    }
    const light=(x,y,z)=>[x,y,d*z];
    if(ev){
      const rearLED=[light(-half-.018,.833,0),light(-half-.018,.833,.61),light(-half+.008,.831,.728),light(-2.192,.803,.894),light(-1.99,.795,.979)];
      line(black,rearLED,.052);
      line(stop,rearLED.map(([x,y,z])=>[x-.036,y+.009,z*1.029]),.019);
      const lamp=[light(2.291,.474,.384),light(2.236,.531,.637),light(2.102,.61,.842),light(1.898,.692,.927)];
      line(black,lamp,.035);line(led,lamp.map(([x,y,z])=>[x+.027,y+.009,z*1.04]),.012);
    }else{
      const tail=t=>{
        const z=.313+.643*t-.054*t*t;
        return [-half-.021+.044*t+.323*t**5,.832+.095*t*t-.032*sin(PI*t),d*z];
      };
      const housing=(fn,tall)=>seq(0,1,38,t=>{
        const [x,y,z]=fn(t),h=tall*(.23+.8*sin(PI*t)**.58)*(1-.54*t*t);
        return [[x,y+h,z],[x,y-h,z]];
      });
      patch(lens,housing(tail,.098));
      line(stop,seq(.01,.967,20,t=>{const [x,y,z]=tail(t);return [x-.018,y+.031*sin(PI*t),z*1.022]}),.019);
      line(stop,seq(.045,.772,20,t=>{const [x,y,z]=tail(t);return [x-.018,y-.066*sin(PI*t),z*1.019]}),.011);
      line(pearl,seq(.272,.608,8,t=>{const [x,y,z]=tail(t);return [x-.023,y-.021,z*1.024]}),.013);
      line(trim,[light(-2.31,1.037,0),light(-2.31,1.044,.61),light(-2.239,1.023,.807)],.02);
      const lamp=t=>[half+.022-.014*t-.115*t**3-.156*t**8,.674+.086*t*t,d*(.268+.601*t)];
      patch(black,housing(lamp,.101));
      line(pearl,seq(.031,.943,27,t=>{const [x,y,z]=lamp(t);return [x+.007,y+.065*sin(PI*t)**.5,z]}),.009);
      for(const center of [.212,.427,.641]){
        const [x,y,z]=lamp(center);
        ell(trim,x+.013,y,z,.023,.045,.048);
        ell(glass,x+.027,y,z,.02,.031,.033);
        line(led,seq(-1.49,1.49,14,a=>{
          const [x,y,z]=lamp(center+.086*sin(a));return [x+.044,y+.013-.043*cos(a),z*1.014];
        }),.0098);
      }
      line(black,[light(1.179,.94,.326),light(1.347,.93,.342),light(1.54,.912,.357)],.016);
    }
    line(black,[[half+.002,.293,.328*d],[half-.012,.299,.535*d],[half-.079,.331,.716*d]],.093);
    for(let j=0;j<3;j++)line(trim,[[half+.091,.25+.042*j,.32*d],[half+.077,.265+.042*j,.535*d],[half+.009,.30+.042*j,.73*d]],.008);
    if(ev)line(black,[[half+.017,.27,0],[half+.012,.269,.366*d]],.067);
    // A single diffuser sweeps around the lower corner, with separate fins.
    patch(black,seq(0,1,32,t=>{
      const x=-half-.048+.217*t**9,z=d*.815*t;
      return [[x,.414-.047*t*t,z],[x-.013,.241,z],[x+.016,.144,z]];
    }));
    box(black,-half+.05,.255,d*.357,.182,.199,.735);
    for(let j=0;j<(ev?5:3);j++)box(trim,-half-.036,.216,d*(.083+j*.121),.094,.133,.014);
    if(!ev)for(const j of [0,1]){
      const z=d*(.533+.151*j);
      disc(trim,-half-.043,.273,z,.067,.08,shell,true);
      torus(silver,-half-.082,.273,z,.061,.006,shell,true);
      disc(black,-half-.085,.273,z,.053,.006,shell,true);
    }
  }
  if(!ev){
    // The Italian scudetto sits proud of a recessed grille.
    const shield=h=>[half+.027,.674-.469*h,.218*(1-h*h)*(.99-.32*h)];
    const rim=seq(0,1,11,shield);
    patch(black,rim.map(([x,y,w])=>[[x,y,-w],[x,y,w]]));
    line(silver,[...rim].reverse().map(([x,y,w])=>[x,y,-w]).concat(rim),.015);
    for(let i=1;i<9;i++){
      const [x,y,w]=shield(i/10);box(trim,x+.007,y,0,.02,.009,w*1.93);
    }
    for(const [x,y,d] of [[half+.057,.691,1],[-half-.015,.856,-1]]){
      disc(silver,x,y,0,.059,.027,shell,true);disc(black,x+.017*d,y,0,.051,.011,shell,true);
      disc(gold,x+.024*d,y,0,.034,.008,shell,true);box(lens,x+.032*d,y,-.012,.01,.061,.01);
    }
  }else{
    for(const d of [-1,1]){
      line(silver,[[-half-.024,.651,0],[-half-.024,.664,d*.082]],.012);
      line(silver,[[half+.016,.44,0],[half+.012,.454,d*.058]],.008);
    }
    box(silver,-half-.022,.616,0,.018,.085,.019);
    box(silver,half+.014,.42,0,.011,.061,.014);
  }
  box(black,-half-.012,ev?.552:.606,0,.043,.158,.59);
  if(ev)box(trim,-half,.721,0,.042,.087,1.274);
  const wheels=[],jets=[];
  for(const d of [-1,1])for(const x of [f,r]){
    const hub=new T.Group(),spin=new T.Group();hub.add(spin);root.add(hub);
    hub.position.set(x,D,d*(x===f?F:R)/2);
    wheels.push({hub,spin,front:x===f});
    const t=ev?.143:.123;
    torus(rubber,0,0,0,D-.058,.062,spin);
    disc(rubber,0,0,0,D-.009,2*t,spin);
    torus(black,0,0,d*t,D-.052,.046,spin);
    disc(trim,0,0,d*t,D-.074,.026,spin);
    disc(silver,0,0,d*(t+.012),D-.102,.02,spin);
    box(lens,-.131,0,d*(t+.024),.069,.204,.055,0,hub);
    torus(trim,0,0,d*(t+.033),D-.096,.014,spin);
    disc(black,0,0,d*(t+.039),.063,.034,spin);
    disc(ev?silver:gold,0,0,d*(t+.059),.027,.008,spin);
    for(let j=0;j<(ev?14:5);j++){
      const a=PI*2*j/(ev?14:5),z=d*(t+.038);
      if(!ev){
        const X=.147*cos(a),Y=.147*sin(a);
        torus(trim,X,Y,z,.092,.023,spin);
        disc(black,.044*cos(a),.044*sin(a),d*(t+.061),.009,.011,spin);
      }else box(trim,.142*cos(a),.142*sin(a),z,.219,.022,.033,a+.105,spin);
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
  for(const [owner,set] of batches)for(const [m,{p,n,i}] of set){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(i);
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
  tag.rotation.y=-PI/2;tag.position.set(-half-.036,ev?.552:.606,0);shell.add(tag);
  const fit=fitDriver?.casting?.(n,shell,column,column.position.x-.413,column.position.y+.236,.163,.02);
  let steerHands,instruments,speedBefore=0,step=.016;const hidden=[];
  if(driver){
    const {body,limbs}=driver;
    body.position.set(0,0,0);body.rotation.set(0,0,.075);
    driver.root.position.set(-.132,ev?.501:.621,-.35);
    driver.root.scale.multiplyScalar(ev?.88:.948);shell.add(driver.root);
    for(const o of body.children)if(o.isMesh){
      o.geometry.computeBoundingBox();if(o.geometry.boundingBox.min.y<-.22)o.visible=false;
    }
    for(const {arm,hand,thigh,shin,foot,d} of limbs){
      thigh.visible=shin.visible=foot.visible=false;
      arm.rotation.set(-d*.04,0,.995);hand.rotation.set(0,0,.977);
    }
    hidden.push(...body.children.filter(o=>o.visible&&!limbs.some(l=>l.arm===o)));
    steerHands=fitDriver?.(driver,column,.163,.02);
  }
  function animate(dt,speed,act,t,p){
    for(const lens of sideLenses)lens.visible=false;
    seatPad.visible=true;bracket.position.z=0;rearGlass.visible=false;inSeat.value=0;instruments?.hide();speedBefore=speed;step=dt;for(const item of hidden)item.visible=true;glass.opacity=.38;
    shutLines.visible=!p.hood;
    crash.update(p);hood?.update(p,dt);bumpers?.update(p,dt);
    if(driver)driver.root.visible=!p.parked;
    panels.update(p.scars);
    livery.value=p.livery||0;
    fit?.update((p.turn||0)*.91,min(1,max(0,1.6*sin(((p.hour??12)-6)*PI/13))),true);
    steerHands?.((p.turn||0)*.91,p.turn||0,t);
    if(driver?.head)driver.head.rotation.y=-(p.turn||0)*.21;
    for(const {hub,spin,front} of wheels){
      hub.rotation.y=front?-(p.turn||0)*.41:0;
      spin.rotation.z-=speed*dt/D;
    }
    shell.position.y=p.dip||0;shell.rotation.x=p.bank||0;shell.rotation.z=p.pitchKick||0;
    if(ev)root.userData.pool.intensity=p.lift>.08?1.3*max(0,1-p.lift/3.9):0;
    for(const j of jets){
      j.visible=j.userData.core.visible=p.lift>.08;
      j.scale.y=min(p.lift||0,1.29+.14*cos(45*t+2*j.position.x)+.35*min(1,abs(p.vy||0)/6));
    }
    stop.emissive.setHex(speed<-.4||p.braking?0xff2121:0xcb0710);
  }
  function cockpit(camera,p){

    for(const item of hidden)item.visible=false;
    seatPad.visible=false;inSeat.value=1;glass.opacity=.065;
    const y=column.position.y+.236,x=column.position.x-.413;
    instruments??=fitDriver?.cabin?.(n,shell,column,x,y,.163,.02,fit);
    instruments?.refresh(speedBefore,p.hour??12,step,(p.turn||0)*.91,p);
    shell.updateWorldMatrix(true,false);
    const tallEV=ev&&camera.aspect<1;
    camera.position.set(x-(tallEV?.136:.091),y+(tallEV?-.002:.024),tallEV?-.277:-.332).applyMatrix4(shell.matrixWorld);
    camera.lookAt(V(x+3.6,y-(tallEV?.83:camera.aspect<1?.6:.829),(tallEV?.108:-.03)+.16*(p.turn||0)).applyMatrix4(shell.matrixWorld));
    camera.fov=tallEV?89:camera.aspect<1?85:74;camera.updateProjectionMatrix();
    bracket.position.z=camera.aspect<1?-.148:0;
    if(rearView){
      rearGlass.material.map=rearView(camera,abs(speedBefore)>.21);rearGlass.visible=true;
      for(const lens of sideLenses)lens.visible=true;
    }
  }
  return {root,animate,cockpit,dispose(){
    rearGlass.material.map=null;
    for(const lens of sideLenses)lens.material.map=null;
    fit?.dispose();instruments?.dispose();hood?.dispose();bumpers?.dispose();
    if(driver){driver.root.removeFromParent();driver.dispose?.()}
    const mats=new Set();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}});
    for(const m of mats){m.map?.dispose();m.dispose()}
  }};
};
window.KubachiSport.specs=[
  ['Giulia',4639,1873,1426,2820,1555,1607,795,337,245,0xba1021,730,835,99,1150],
  ['Roadster',4580,2058,1263,2840,1680,1710,870,354,285,0xe4e6eb,615,710,56,1020]
];
