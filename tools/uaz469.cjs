// Build the Telegram UAZ-469 in metres, +X forward, +Z right.
// node tools/uaz469.cjs. The same stamped body is used for the patrol.
const T=require('../js/vendor/three.min.js'),fs=require('node:fs'),{gzipSync,gunzipSync}=require('node:zlib');
const {sin,cos,PI,abs,sqrt,min,max,pow}=Math,TAU=PI*2;
const V=(...p)=>new T.Vector3(...p),q=new T.Quaternion(),Y=V(0,1,0);
const body=new Map(),wheel=new Map(),cap=new Map(),patrol=new Map(),both=[-1,1];
let target=body;
const paint=[0,0x78865b],hood=[30,0x78865b],black=[1,0x161a19],rim=[1,0x303430],
  dark=[1,0x080a09],steel=[2,0x92999a],silver=[2,0xe5e7e8],chrome=[2,0xc0c1ba],
  pane=[5,0x546975],mirror=[3,0x788b94],bulb=[9,0xdbe3dc],amber=[9,0xff9317],
  red=[9,0xcf1712],seat=[6,0x282924],cloth=[35,0x716e54],hem=[35,0x5a5945],
  rubber=[1,0x232322],edge=[1,0x4a4b43],axle=[1,0x242420];
const tint=(c,f)=>[c[0],c[1],f];
function add(m,g){
  if(!target.has(m[0]))target.set(m[0],{p:[],i:[]});
  const {p,i}=target.get(m[0]),base=p.length;
  const {position:a,normal:b}=g.attributes,col=new T.Color(m[1]);
  for(let j=0;j<a.count;j++){
    const x=a.getX(j),y=a.getY(j),z=a.getZ(j);
    const f=(m[2]??1)*(target===body&&m[0]===0?(.83+.17*min(1,max(0,(y-.45)*2))):1);
    const c=v=>Math.round(min(1,v*f)*255);
    p.push([x,y,z,b.getX(j),b.getY(j),b.getZ(j),c(col.r),c(col.g),c(col.b)]);
  }
  for(const k of g.index.array)i.push(k+base);
}
function grid(m,n,l,fn,rev=false){
  const g=new T.BufferGeometry(),p=[],ix=[];
  for(let i=0;i<=l;i++)for(let j=0;j<=n;j++){
    p.push(...fn(j/n,i/l,j,i));
    const a=i*(n+1)+j,b=a+n+1;
    if(j<n&&i<l)ix.push(...(rev?[a,b,a+1,b,b+1,a+1]:[a,a+1,b,b,a+1,b+1]));
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();add(m,g);
}
function box(m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  add(m,new T.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z));
}
function tube(m,a,b,r,n=8,R=r){
  const u=V(...a),v=V(...b).sub(u),g=new T.CylinderGeometry(R,r,v.length(),n);
  u.addScaledVector(v,.5);g.applyQuaternion(q.setFromUnitVectors(Y,v.normalize())).translate(...u.toArray());add(m,g);
}
function line(m,pts,r,n=7){for(let i=1;i<pts.length;i++)tube(m,pts[i-1],pts[i],r,n)}
function disc(m,x,y,z,r,d,n=24){tube(m,[x-d/2,y,z],[x+d/2,y,z],r,n)}
function ring(m,x,y,z,r,t,n=32){add(m,new T.TorusGeometry(r,t,6,n).rotateY(PI/2).translate(x,y,z))}
function ball(m,x,y,z,w,h,d,n=18){add(m,new T.SphereGeometry(1,n,10).scale(w,h,d).translate(x,y,z))}
// Round-corner die in local XY. Returning a mapping allows a sloping
// windscreen or a radiused door stamping to share the same tool.
function die(m,fn,w,h,r,d,bevel=.003,n=4){
  const bound=(j,k)=>{
    const corner=Math.floor((j%(4*(n+1)))/(n+1)),a=corner*PI/2+j%(n+1)*PI/2/n;
    return [Math.sign(cos(corner*PI/2+.5))*(w/2-r)+(r-k)*cos(a),Math.sign(sin(corner*PI/2+.5))*(h/2-r)+(r-k)*sin(a)];
  };
  const steps=4*(n+1),b=min(bevel,d*.44,r*.95);
  const path=[[b,-d/2],[0,-d/2+b],[0,d/2-b],[.29*b,d/2-.29*b],[b,d/2]];
  grid(m,steps,4,(u,v,j,i)=>fn(...bound(j,path[i][0]),path[i][1]));
  for(const s of both)grid(m,steps,1,(u,v,j)=>{const [x,y]=bound(j,b);return fn(x*(1-v),y*(1-v),s*d/2)},s<0);
}
function side(m,s,x,y,z,w,h,r,d,b){die(m,(a,c,k)=>[x-s*a,y+c,s*(z+k)],w,h,r,d,b)}
function face(m,s,x,y,z,w,h,r,d,b){die(m,(a,c,k)=>[x+s*k,y+c,z-s*a],w,h,r,d,b)}
// Axles, differential housings, spring packs and chassis rails.
for(const s of both){
  box(axle,0,.433,s*.386,3.68,.142,.073);
  for(const x of [-1.12,1.26]){
    box(axle,x,.324,s*.418,.83,.053,.074);
    tube(black,[x,.375,s*.58],[x-.108,.68,s*.55],.038);
  }
}
for(const x of [-1.12,1.26]){
  tube(axle,[x,.35,-.76],[x,.35,.76],.062,12);ball(rim,x,.343,.143,.138,.129,.156);
  disc(rim,x+.116,.343,.143,.087,.03);
  for(const s of both)box(black,x,.694,s*.56,1.112,.492,.044);
}
tube(rim,[1.39,.327,-.618],[1.39,.327,.618],.016);
box(black,0,.512,0,3.57,.107,1.15);
box(black,-.23,.59,0,1.38,.14,1.56);
box(paint,-1.15,.99,0,1.4,.285,1.54);
box(paint,-1.782,.728,0,.174,.404,1.54);
box(rim,1.24,.75,0,1.065,.325,1.1);
// Rear quarters, door sills and flat-topped trapezoid wheel openings.
// Each section carries a rolled inner lip, shoulder radius and return.
const stations=[[-1.871,.535],[-1.84,.526],[-1.7,.524],[-1.658,.558],[-1.534,.846],[-1.497,.889],[-1.45,.903],[-.818,.903],[-.746,.884],[-.704,.82],[-.551,.476],[-.51,.455],[-.36,.455],[-.25,.455],[-.125,.455],[0,.455],[.14,.455],[.28,.455],[.43,.455],[.595,.455],[.639,.476],[.808,.832],[.85,.883],[.916,.903],[1.563,.903],[1.627,.887],[1.664,.844],[1.778,.623],[1.842,.623]];
for(const s of both){
  const shape=stations.map(([x,y])=>{
    const roof=1.116-.047*max(0,x-.72)-.03*max(0,-x-1.6);
    const z=.883-.08*max(0,x-1.66)-.45*max(0,-x-1.79);
    return [[y+.005,z-.108],[y,z-.016],[y+.009,z-.005],[y+.021,z],[y+.032,z-.001],[y+.041,z-.006],
      [y+.052,z-.013],[roof-.109,z-.012],[roof-.063,z-.017],[roof-.029,z-.034],[roof-.011,z-.061],[roof,z-.093],[roof,z-.274]];
  });
  grid(paint,12,stations.length-1,(u,v,j,i)=>[stations[i][0],shape[i][j][0],s*shape[i][j][1]],s===1);
  // Roll the corner of the stamping back into the radiator and the tail.
  for(const [i,sign] of [[0,-1],[stations.length-1,1]]){
    const start=stations[i][0],slice=shape[i].slice(1),rev=sign*s>0,r=sign>0?.044:.031;
    function corner(j,a,inner=false){
      const [y,z]=slice[j],t=1-cos(a);
      return [start+sign*r*sin(a),y-(y-slice[0][0])*.03*t,s*(inner?.599:z-.044*t)];
    }
    grid(paint,11,6,(u,v,j)=>corner(j,v*PI/2),rev);
    grid(paint,11,1,(u,v,j)=>corner(j,PI/2,v),rev);
    grid(paint,1,6,(u,v)=>corner(0,v*PI/2,u),!rev);
    box(paint,start-sign*.015,.822,s*.645,.065,.407,.086);
  }
  for(const x of [-1.12,1.26]){
    box(rubber,x-.513,.416,s*.724,.036,.297,.295,0,0,-.18);
    box(edge,x-.503,.526,s*.724,.044,.028,.311);
  }
  // Two exposed door sections, hinge barrels and pressed side fuel door.
  side(paint,s,-.566,1.181,.744,2.54,.235,.048,.108);
  const seam=(x,y)=>[x,y,s*(y>1.108?.801:y>1.08?.845:.874)];
  for(const path of [[[.584,.488],[.584,1.08],[.582,1.12],[.56,1.29]],
    [[-.089,1.29],[-.089,1.11],[-.097,1.076],[-.12,.985],[-.295,.496],[.583,.49]],
    [[-.932,1.287],[-.932,1.113],[-.928,1.074],[-.86,.948],[-.724,.914],[-.535,.494],[-.368,.494],[-.252,.935],[-.147,1.079],[-.14,1.108],[-.14,1.29]]])
    line(black,path.map(q=>seam(...q)),.006);
  for(const [x,y] of [[.58,.625],[.579,1.147],[-.143,1.149],[-.323,.622]]){
    const z=y>1?.814:.888;
    side(rim,s,x,y,z,.052,.087,.007,.015);side(paint,s,x,y,z+.007,.047,.082,.006,.014);
    tube(black,[x,y-.04,s*(z+.019)],[x,y+.04,s*(z+.019)],.011);
    for(const v of [-.029,.029])side(chrome,s,x+.012,y+v,z+.015,.007,.007,.003,.005);
  }
  for(const x of [-.008,-.829]){
    side(black,s,x,1.179,.813,.137,.03,.014,.019);
    line(steel,[[x-.054,1.18,s*.817],[x-.043,1.187,s*.85],[x+.046,1.19,s*.85],[x+.057,1.18,s*.819]],.009);
  }
  side(black,s,-.477,.805,.873,.178,.188,.035,.006);
  side(paint,s,-.477,.805,.878,.165,.176,.031,.007);
  side(edge,s,-.426,.805,.885,.022,.021,.01,.008);
  for(const x of [-1.733,-.79,-.26,.468])side(steel,s,x,1.24,.805,.011,.011,.005,.006);
}
// Nose. The lower intake flares out towards the three cooling slots.
face(paint,1,1.802,.847,0,1.314,.548,.07,.09,.018);
face(paint,1,1.823,.606,0,1.728,.052,.019,.049);
for(const [y,w,h] of [[1.014,.676,.139],[.835,.742,.141]]){
  const flare=(a,b,c)=>[1.856+c,y+b,-a*(y<.9?1-b*.7:1)];
  die(edge,flare,w+.03,h+.027,.062,.017,.006);
  die(dark,(a,b,c)=>flare(a,b,c+.009),w,h,.052,.012);
  for(const d of both)for(let i=-22;i<=22;i++){
    const a=.018*i;
    const end=sign=>{
      let t=sign*(h*.5-.004);
      for(let j=0;j<22;j++){
        if(abs(a+d*t*.77)<w/2-.048+sqrt(max(0,.048**2-max(0,abs(t)-h/2+.048)**2)))break;
        t*=.86;
      }
      return flare(a+d*t*.77,t,.016);
    };
    if(abs(a)<w/2)tube([1,0x494c44],end(-1),end(1),.0019,4);
  }
}
for(let j=-1;j<=1;j++){
  face(edge,1,1.854,.714,j*.241,.229,.055,.023,.016);
  face(dark,1,1.865,.714,j*.241,.214,.044,.018,.011);
}
// Winged medallion and crowned, fluted headlamp lenses.
ring(silver,1.881,1.016,0,.03,.004,20);
for(const s of both){
  line(silver,[[1.885,1.003,0],[1.885,1.03,s*.054],[1.885,1.032,s*.092]],.005);
  line(steel,[[1.884,1.004,0],[1.884,1.013,s*.049]],.004);
  const z=.514*s,y=.923;
  disc(black,1.862,y,z,.135,.057,40);
  ring(edge,1.883,y,z,.12,.012);
  ring(black,1.903,y,z,.111,.012);
  ring(silver,1.912,y,z,.102,.0065);
  ball(chrome,1.911,y,z,.022,.1,.1,32);
  ball(bulb,1.92,y,z,.021,.091,.091,30);
  for(let j=-10;j<=10;j++){
    const u=j*.008,h=sqrt(.09**2-u*u);
    for(let k=0;k<4;k++){
      const pt=t=>[1.921+.021*sqrt(max(0,1-(t*t+u*u)/.091**2)),y+t,z+u];
      tube([4,0x91968d],pt(h*(k/2-1)),pt(h*((k+1)/2-1)),.0012,4);
    }
  }
  disc(black,1.874,.696,.581*s,.061,.06);
  ring(steel,1.904,.696,.581*s,.052,.0034,22);
  ball(amber,1.906,.696,.581*s,.037,.048,.048);
  for(const r of [.017,.033])ring([4,0xd3630f],1.943-r*.26,.696,s*.581,r,.0018,20);
  side(black,s,.851,1.095,.823,.112,.047,.021,.024);
  side(amber,s,.851,1.099,.839,.093,.034,.014,.012);
}
// Bonnet and fixed scuttle. Material 30 marks the whole moving stamping.
function crown(m,a,b){
  const rows=[[0,.027,.039],[.013,.004,.013],[.032,0,0],...Array.from({length:m===hood?17:0},(_,j)=>[.032+(b-a-.087)*(j+1)/18,0,0]),[b-a-.055,0,0],[b-a-.014,.003,.012],[b-a,.017,.034]];
  const roof=(x,z)=>1.307-(x-.65)*.077-.049*z*z;
  const rib=[[-.665,1],[-.664,.58],[-.655,.31],[-.638,.158],[-.614,.055],[-.582,.016],[-.51,0],[-.445,0],[-.38,0],[-.295,0],[-.21,0],[-.14,0],[-.07,0],[0,0]];
  rib.push(...rib.slice(0,-1).reverse().map(([z,h])=>[-z,h]));
  const point=(i,j)=>{
    const [u,d,t]=rows[i],x=a+u,[z,f]=rib[j],w=z*(1.07-.073*(x-.62)-d);
    return [x,roof(x,w)-t-f*(.162-.018*(x-.64)-t),w];
  };
  grid(m,rib.length-1,rows.length-1,(u,v,j,i)=>point(i,j));
  for(const i of [0,rows.length-1])grid(m,rib.length-1,1,(u,v,j)=>{
    const [x,y,z]=point(i,j);return [x,y+(point(i,0)[1]-y)*v,z];
  },i===0);
  for(const j of [0,rib.length-1])line(black,[0,2,rows.length-3,rows.length-1].map(i=>point(i,j)),.006);
}
crown(paint,.475,.811);crown(hood,.82,1.863);
for(const s of both){
  for(let j=0;j<10;j++){
    const x=.914+j*.021;
    const z=.665*(1.07-.073*(x-.62));
    line([36,0x383931],[[x,1.158,s*z],[x+.011,1.203,s*(z-.004)],[x+.014,1.233,s*(z-.013)]],.0045);
  }
  box(black,.815,1.292,s*.388,.087,.016,.086,0,0,-.077);
  box(paint,.814,1.299,s*.388,.083,.016,.08,0,0,-.077);
  line([36,0x444641],[[1.625,1.229,.393*s],[1.625,1.259,.393*s],[1.657,1.255,.393*s],[1.657,1.222,.393*s]],.0045);
  box(hood,1.201,1.266,.261*s,.203,.015,.07,0,0,-.077);
}
box(black,1.936,.512,0,.153,.108,1.818);
for(const h of [.465,.559])box(rim,2.008,h,0,.012,.014,1.817);
for(const s of both){
  box(black,1.886,.556,s*.432,.093,.102,.047);
  line(rim,[[1.891,.546,s*.432],[1.905,.618,s*.432],[1.939,.638,s*.432],[1.979,.636,s*.432],[1.995,.606,s*.432]],.019,10);
  for(const j of [.39,.457,.797])disc(steel,2.016,.521,s*j,.012,.009,6);
}
// Partitioned windscreen in a folding frame with top-mounted wipers.
const screen=(y)=>.628-(y-1.27)*.345;
function glassFrame(w,h,r,map,outer=paint){
  const strip=(b,k,m)=>{
    const contour=(j,D)=>{
      const n=6,i=Math.floor(j/7)%4,a=i*PI/2+j%7*PI/12;
      return [Math.sign(cos(i*PI/2+.5))*(w*.5-r)+(r+D)*cos(a),Math.sign(sin(i*PI/2+.5))*(h*.5-r)+(r+D)*sin(a)];
    };
    for(const [a,c,y,z] of [[b,b,-.021,.007],[b,k,.007,.01],[k,k,.01,-.021],[k,b,-.021,-.021]])
      grid(m,28,1,(u,v,j)=>map(...contour(j,v?c:a),v?z:y));
  };
  strip(.015,.055,outer);strip(0,.016,black);
  grid(pane,28,1,(u,v,j)=>{
    const i=Math.floor(j/7)%4,a=i*PI/2+j%7*PI/12;
    const x=Math.sign(cos(i*PI/2+.5))*(w/2-r)+r*cos(a),y=Math.sign(sin(i*PI/2+.5))*(h/2-r)+r*sin(a);
    return map(x*(1-v),y*(1-v),-.007);
  });
}
glassFrame(1.396,.518,.072,(x,y,d)=>[screen(1.612+y)+d,1.612+y,-x]);
box(paint,.402,1.926,0,.081,.063,1.506,0,0,.32);
box(black,.399,1.952,0,.099,.024,1.522);
box(paint,.614,1.292,0,.074,.065,1.515,0,0,.32);
line(edge,[[screen(1.344),1.344,0],[screen(1.882),1.882,0]],.012);
for(const s of both){
  const point=(y,z,d=.024)=>[screen(y)+d,y,s*z];
  line(paint,[point(1.266,.731,-.01),point(1.884,.731,-.01)],.032);
  tube(black,point(1.9,.359),point(1.9,.359,.069),.024);
  line(black,[point(1.9,.359,.051),point(1.784,.359+s*.137,.042)],.008);
  line(black,[point(1.837,.359+s*.308),point(1.731,.359-s*.034)],.012);
  // Side glass with vent windows, stalks and exposed hinges.
  for(const [x,len,d] of [[.16,.592,1],[-.555,.696,-1]]){
    const map=(a,b,k)=>[x-a*s-.29*(b+.264)*d*(.5-a*s/len),1.605+b,s*(.774-.069*b+k)];
    glassFrame(len,.512,.053,map);
    if(d===1)line(black,[map(-s*.16,-.262,.002),map(-s*.16,.261,.002)],.009);
  }
  side(paint,s,-.212,1.911,.746,1.294,.078,.017,.056);
  side(paint,s,-.214,1.294,.765,1.62,.056,.01,.054);
  for(let j=0;j<3;j++)tube(paint,[.497+j*.05,1.282,s*.76],[.347+j*.034,1.915,s*.743],.039);
  tube(paint,[-.188,1.293,s*.77],[-.191,1.921,s*.766],.029);
  side(black,s,.553,1.327,.797,.077,.057,.008,.017);
  line(black,[[.54,1.304,s*.791],[.55,1.378,s*.931],[.588,1.546,s*.963]],.012,10);
  side(black,s,.561,1.536,.969,.057,.181,.021,.027);
  face(black,-1,.57,1.555,.975*s,.156,.202,.038,.048);
  face(mirror,-1,.544,1.555,.975*s,.141,.184,.032,.006);
}
face(black,-1,.369,1.837,0,.216,.073,.022,.025);
face(mirror,-1,.355,1.837,0,.2,.062,.017,.004);
// Deep dash shelf, instruments, gear levers and front and rear seats.
box(seat,.589,1.17,0,.18,.288,1.49);
box(black,.57,1.305,0,.196,.052,1.54);
for(const z of [-.55,-.385,-.235,-.094,.02]){
  disc(steel,.493,1.224,z,.052,.024);disc(dark,.478,1.224,z,.046,.011);
  line(chrome,[[.469,1.221,z],[.469,1.254,z+.013]],.0018);
}
for(const z of [-.064,.069,.127]){
  tube(steel,[.239,.666,z],[.136,z<0?1.06:.94,z],.011);
  ball(black,.136,z<0?1.06:.94,z,.029,.028,.027,10);
}
for(const s of both){
  side(seat,s,-.074,.904,.78,1.168,.34,.055,.066);
  for(const x of [.035,-.821]){
    side(seat,s,x,.744,.391,.475,.145,.068,.456);
    side(seat,s,x-.246,1.027,.391,.126,.568,.057,.466);
    for(let i=-3;i<=3;i++)box([6,0x383936],x-.183,1.043,.391*s+i*.049,.011,.38,.005);
  }
}
for(const s of both){
  side(paint,s,-1.34,1.169,.747,.988,.125,.034,.117);
  line(paint,[[-.943,1.284,s*.771],[-.789,1.924,s*.745]],.042);
}
target=cap;
// Fabric tilt, visible bows, lacing and sewn rear window.
const roofX=[-1.873,-1.835,-1.734,-1.252,-1.05,-.927,-.66,-.16,.134,.384,.451];
const top=(x,z)=>2.016-.061*z*z-.012*sin(PI*(x+.17)*1.21)**2-.023*(x< -1.83||x>.43?1:0);
grid(cloth,18,roofX.length-1,(u,v,j,i)=>{
  const x=roofX[i],z=(2*u-1)*.783;return [x,top(x,z)-.034*abs(2*u-1)**12,z];
});
for(const s of both){
  const p=(x,y)=>[x,y,s*(.795-.064*(y-1.22)+.011*sin(x*31-y*5)+.008*sin(x*12+y*3))];
  grid(cloth,28,8,(u,v)=>p(-1.866+u*(.925+.172*v),1.203+v*.733),s<0);
  line(hem,[p(-.94,1.208),p(-.767,1.928)],.017);
  const rail=roofX.map(x=>[x,1.932,s*.765]);
  line(hem,rail,.022);line(cloth,rail.map(([x,y,z])=>[x,y+.015,z]),.018);
  line(hem,[p(-1.869,1.212),p(-.929,1.212)],.013);
  for(let j=0;j<=4;j++){
    const x=-1.821+j*.211;
    line(hem,[[x,1.319,s*.805],[x,1.174,s*.816]],.009);
    side(chrome,s,x,1.208,.822,.036,.018,.007,.013);
    side(rim,s,x,1.164,.812,.022,.038,.009,.015);
  }
  line(hem,[[.439,1.906,.757*s],[.443,1.94,.755*s],[-1.863,1.951,.755*s],[-1.881,1.23,.78*s]],.013);
}
const back=(a,b,d)=>[-1.87-d,1.578+b,a];
glassFrame(.787,.329,.067,back,hem);
for(const s of both){
  face(cloth,-1,-1.852,1.567,s*.599,.334,.72,.035,.039);
  face(cloth,-1,-1.854,1.578+s*.286,0,1.16,s>0?.227:.185,.026,.037);
  line(hem,[[-1.885,1.936,s*.674],[-1.89,1.198,s*.73]],.023);
  for(let i=0;i<5;i++)disc(steel,-1.912,1.289+i*.14,s*(.721-i*.013),.009,.007,8);
  box(cloth,-1.856,1.93,0,.038,.074,1.493);
}
// The service car has a welded roof, rain gutters and glazed rear quarters.
target=patrol;
grid(paint,24,roofX.length-1,(u,v,j,i)=>{
  const x=roofX[i],z=2*u-1;
  return [x,2.017-.043*z*z-.05*z**12-.026*(x< -1.83||x>.43?1:0),z*.778];
});
for(let i=-3;i<=3;i++)tube(paint,[-1.723,2.016-.043*(i*.21)**2,i*.164],[.279,2.016-.043*(i*.21)**2,i*.164],.009);
for(const s of both){
  side(paint,s,-.709,1.913,.752,2.33,.076,.027,.042);
  side(rim,s,-.709,1.932,.78,2.33,.012,.006,.025);
  side(paint,s,-1.371,1.302,.748,1.027,.153,.032,.081);
  side(black,s,-1.397,1.245,.787,.936,.018,.008,.014);
  side(paint,s,-1.807,1.595,.747,.167,.667,.027,.06);
  grid(paint,1,1,(u,v)=>[-1.013+u*(.088+.169*v),1.273+v*.641,s*(.776-.029*v)],s<0);
  glassFrame(.65,.455,.054,(a,b,d)=>[-1.353-s*a,1.602+b,s*(.762-.054*b+d)]);
  face(paint,-1,-1.85,1.594,.705*s,.143,.695,.032,.077);
  face(paint,-1,-1.851,1.591+.304*s,0,1.435,.151,.026,.065);
  for(let i=0;i<3;i++)side(rim,s,-1.808,1.777+i*.032,.779,.094,.012,.006,.008);
}
glassFrame(1.235,.447,.056,(a,b,d)=>[-1.884-d,1.591+b,a]);
target=body;
face(paint,-1,-1.857,.925,0,1.673,.635,.055,.081);
face(black,-1,-1.904,.916,0,1.246,.539,.026,.02);
face(paint,-1,-1.917,.915,0,1.226,.52,.019,.011);
for(const s of both){
  face(black,-1,-1.928,.815,s*.739,.129,.245,.027,.038);
  face(red,-1,-1.954,.778,s*.739,.109,.145,.021,.031);
  face(amber,-1,-1.953,.891,s*.739,.108,.061,.012,.032);
  for(const h of [.724,.805])face([4,0x931a10],-1,-1.972,h,s*.739,.104,.004,.002,.003);
  box(black,-1.932,.51,s*.518,.141,.104,.668);
  box(edge,-1.997,.556,s*.518,.021,.017,.668);
  face(steel,-1,-1.939,.684,.447*s,.136,.055,.014,.028);
  tube(black,[-1.936,.685,s*.372],[-1.936,.685,s*.519],.019);
  box(black,-1.861,.487,s*.299,.16,.123,.11);
}
face(black,-1,-1.934,.986,-.488,.128,.129,.016,.044);
face([4,0xcecfaf],-1,-1.964,1.003,-.488,.089,.064,.009,.021);
box(edge,-1.93,1.073,.412,.119,.325,.287);
// Spare tyre and rolling wheels share a section and a five-stud dished hub.
function makeWheel(spare){
  const rubber=spare?[1,0x272724]:[10,0x242527];
  const center=(x,y,z)=>spare?[-2.056-z,1.157+y,.421+x]:[x,y,z];
  const cyl=(m,x,y,r,a,b,n=24)=>tube(m,center(x,y,a),center(x,y,b),r,n);
  function spin(mat,rows,n=52){
    grid(mat,n,rows.length-1,(u,v,j,i)=>center(rows[i][0]*cos(TAU*u),rows[i][0]*sin(TAU*u),rows[i][1]));
  }
  const profile=[[.202,-.083],[.217,-.102],[.262,-.114],[.304,-.117],[.343,-.113],[.361,-.087],[.365,-.069],[.365,.069],[.361,.087],[.343,.113],[.304,.117],[.262,.114],[.217,.102],[.202,.083]];
  spin(rubber,profile);
  for(const s of both){
    if(spare&&s<0)continue;
    for(const a of [.231,.323,.336])spin(rubber,[[a-.003,.112*s],[a,.118*s],[a+.003,.112*s]]);
    spin([1,0x79796d],[[.004,.064*s],[.07,.064*s],[.122,.087*s],[.154,.059*s],[.187,.052*s],[.195,.098*s],[.208,.102*s],[.216,.103*s],[.219,.098*s],[.212,0]]);
    spin([1,0xaaaa9c],[[.201,.104*s],[.209,.108*s],[.214,.103*s]]);
    for(let i=0;i<5;i++){
      const a=TAU*i/5;
      cyl(black,.075*cos(a),.075*sin(a),.018,s*.069,s*.085,12);
      cyl([1,0x989689],.075*cos(a),.075*sin(a),.012,s*.085,s*.098,6);
      for(const j of [-.13,0,.13]){
        const b=a+.62+j;
        cyl(dark,.146*cos(b),.146*sin(b),.017,s*.058,s*.075,10);
      }
    }
    cyl(edge,0,0,.056,s*.056,s*.114);
    cyl(rim,0,0,.045,s*.114,s*.13);
    cyl(edge,0,0,.022,s*.13,s*.136);
  }
  for(let i=0;i<48;i++)for(const d of both){
    const a=(i+d*.217)*TAU/48;
    const x=.371*cos(a),y=.371*sin(a);
    const g=new T.BoxGeometry(.017,.029,.114).rotateX(d*.32).rotateZ(a).translate(x,y,d*.053);
    if(spare)g.rotateY(-PI/2).translate(-2.056,1.157,.421);
    add(rubber,g);
  }
}
makeWheel(true);target=wheel;makeWheel(false);

// Two spoke steering wheel, enamel centre cap and stamped horn button.
const steering=new Map();target=steering;
ring(black,0,0,0,.18,.0156,60);
for(const s of both){
  line(black,[[0,0,s*.034],[0,.014,s*.1],[0,.045,s*.171]],.015,12);
  line(rim,[[-.008,0,s*.034],[-.008,.014,s*.1],[-.008,.045,s*.171]],.009,10);
  line(silver,[[-.027,-.006,0],[-.027,.005,s*.019],[-.027,.005,s*.031]],.0022);
}
disc(black,.056,0,0,.031,.141,24);
disc(rim,0,0,0,.047,.04,32);
disc(black,-.022,0,0,.042,.007,32);
ring(steel,-.026,0,0,.039,.0017,32);
ring(silver,-.027,0,0,.012,.002,20);
// The client decodes delta-coded millimetre-scale vertices and planar bytes.
function pack(parts,id){
  const vertices=[],indices=[],spans=[];
  for(const [kind,{p,i}] of [...parts].sort(([a],[b])=>a-b)){
    spans.push(kind,p.length,i.length);
    for(const k of i)indices.push(k+vertices.length);
    for(const row of p)vertices.push(row);
  }
  const n=vertices.length,t=indices.length,w=n>65535?4:2;
  const buf=Buffer.alloc(16+n*12+t*w);
  [id,n,t,10000].forEach((x,j)=>buf.writeUInt32LE(x,4*j));
  let last=[0,0,0];
  vertices.forEach((row,j)=>{
    if(!row.every(Number.isFinite))throw Error('invalid vertex '+j);
    for(let k=0;k<3;k++){
      const x=Math.round(row[k]*10000),d=x-last[k];last[k]=x;
      buf[16+2*k*n+j]=d;buf[16+(2*k+1)*n+j]=d>>8;
      buf[16+(6+k)*n+j]=Math.round(row[k+3]*127);
      buf[16+(9+k)*n+j]=row[k+6];
    }
  });
  for(let j=0;j<t;j++)for(let k=0;k<w;k++)buf[16+n*12+k*t+j]=(indices[j]-(indices[j-1]||0))>>(k*8);
  console.log({id,n,triangles:t/3});return {buf,spans};
}
function combine(extra){
  const result=new Map(body);
  for(const [kind,{p,i}] of extra){
    const b=body.get(kind)||{p:[],i:[]};
    result.set(kind,{p:b.p.concat(p),i:b.i.concat(i.map(k=>k+b.p.length))});
  }
  return result;
}
const car=pack(combine(cap),1),tyre=pack(wheel,2),police=pack(combine(patrol),3),column=pack(steering,4);
const save=(f,data)=>fs.writeFileSync('site/highland/'+f+'.kz',gzipSync(data,{level:9}));
save('auto7',Buffer.concat([car.buf,tyre.buf,police.buf,column.buf,Buffer.alloc(16)]));
const spec=JSON.parse(gunzipSync(fs.readFileSync('site/highland/atlas.kz')));
spec.garage[7]=['UAZ-469',4025,1785,2015,2380,1445,1445,753,380,228,0x78865b,790,740,35,1605];
save('atlas',JSON.stringify(spec));
const f='js/village/coachwork.js',source=fs.readFileSync(f,'utf8');
fs.writeFileSync(f,source.replace(/const spans=(\[.*\]);/,(_,list)=>{
  const a=JSON.parse(list);a[7]=[car.spans,tyre.spans,police.spans,column.spans];return 'const spans='+JSON.stringify(a)+';';
}));
