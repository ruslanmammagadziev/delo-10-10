// Rebuild the current Telegram fleet from the original interior and tyre exports.
const fs=require('node:fs'),vm=require('node:vm');
const shared={};
vm.compileFunction(fs.readFileSync('js/village/special_cars.js','utf8'),['window'])(shared);
module.exports=(id,spec)=>{
 const pri=id===2,rx=id===6,van=id===8;
 const config=pri?{
    paint:0xe3dfd5,sill:.195,arch:.335,corner:[.298,.443],waistIn:.004,apron:[.566,.447],
    waist:[[-1.933,.85],[-1.32,.916],[.96,.848],[1.75,.795]],cap:[.887,.76],threshold:[.948,.94],post:[-1.515,.95,-.884,.262],
    roof:[.056,.037],topWidth:.643,crown:.026,lid:[.90,.511],window:[[-1.292,-.876],[.855,.217]],
    windowBase:.051,windowTop:.872,bars:[[-.16,-.182,.095],[-1.063,-.959,.062]],doors:[-1.07,-.15,.874],
    handles:[-.894,.026],mirror:[.717,1.001]
 }:rx?{
    paint:0x444e5e,sill:.245,arch:.437,corner:[.224,.49],waistIn:.018,apron:[.587,.468],
    waist:[[-2.128,1.086],[-1.37,1.054],[-.78,1.014],[.49,1.022],[1.02,1.016],[1.46,1.009],[1.948,.925]],cap:[1.071,.926],threshold:[1.105,1.108],post:[-2.173,1.055,-1.601,.136],
    roof:[.065,.054],topWidth:.767,crown:.054,lid:[.867,.516],window:[[-1.855,-1.535],[.896,.071]],
    windowBase:.079,windowTop:.871,bars:[[-.195,-.367,.093],[-1.312,-1.144,.081]],doors:[-1.344,-.198,.875],
    handles:[-1.106,-.012],mirror:[.582,1.14]
 }:{
    paint:0xebe9dc,sill:.314,arch:.421,corner:[.185,.36],waistIn:0,apron:[.469,.619],
    waist:[[-2.55,1.259],[1.741,1.259],[2.383,1.114]],cap:[1.266,1.047],threshold:[1.269,1.366],post:[-2.52,1.91,-2.484,1.191],
    roof:[.036,.166],topWidth:.912,crown:.026,lid:[.827,.57],window:[[.51,.525],[1.757,1.155]],
    windowBase:.09,windowTop:.769,bars:[[1.287,1.13,.044]],doors:[.46,1.816],handles:[.677],mirror:[1.593,1.506]
 };
 function retain(x,y,z,k){
   if(k===3)return Math.abs(z)<.13;
   if(k!==6&&k!==7)return false;
   if(van&&y>1.78&&x>1.06)return false;
   if(Math.abs(z)<.13&&Math.abs(x-.55)<.88)return true;
   return x>config.post[0]+.12&&x<config.post[1]+.033&&y<config.threshold[1]+.204&&Math.abs(z)<spec[2]*.000433;
 }
 function cabin(x,y,z){
   if(Math.abs(z)<.13&&y>config.threshold[1]+.125)return [x,y,z];
   return [x,y-(y>config.threshold[1]-.18?.072:0),z*.962];
 }
 function build(api){
   const {sheet,wire,box,bulge,line,pad,rect,ring,front,tail,sides,face,decks,screens,roofPoint,low,crest,width,cut,
     black,coal,steel,chrome,ice,red,amber,paint,half,w,r,f,D,ends,mix,ease,seq,blend,interp}=shared.KubachiSkin(id,spec,config,api);
   const {edge,glyphs}=api;
   const {sin,cos,PI,abs,min,max,sqrt}=Math;
   const badge=(m,x,y,s,d)=>{
     ring(m,x,y,.062*s,.032*s,d,0x17212e);
     ring(m,x,y,.062*s,.032*s,d+.004,chrome,2,.005);
     const logo=rx?[[-.015,.031],[.032,-.012],[.029,-.02],[-.049,-.02]]:[[.001,.024],[-.02,.004],[.019,-.015],[.014,-.022],[-.029,-.018],[.002,-.003],[.002,.024]];
     line(m,logo.map(([u,v])=>[x+(rx&&m===tail?-1:1)*s*u,y+s*v]),d+.009,.0055*s,chrome,2);
   };
   const label=(word,x,y,height,pitch,d)=>{
     for(const [i,ch] of [...word].entries()){
       for(const path of (ch==='5'?'40 00 03 33 44 45 36 06':glyphs[ch]||'00 40 46 06 00').split('|')){
         const pts=path.split(' ').map(([u,v])=>tail(x+(i-(word.length-1)/2)*pitch+(+u-2)*height*.16,y+(3-v)*height/6,d));
         edge(pts,.0036,chrome,2,4);
       }
     }
   };
   const light=(m,x,y,r,d=.035)=>{
     ring(m,x,y,r,r,d,steel,2);
     ring(m,x,y,r*.91,r*.94,d+.004,chrome,2,.005);
     ring(m,x,y,r*.73,r*.76,d+.006,0x667281,2);
     ring(m,x,y,r*.62,r*.68,d+.008,0xcbd6e0,9);
     ring(m,x,y,r*.27,r*.31,d+.011,ice,8);
   };
   // A stepped reflector and pressed ribs remain visible with the lamps off.
   const reflector=(m,x,y,s,d,ratio=1)=>{
     const point=(u,v,h=0)=>{
       const a=2*PI*u,rad=s*(.195+.794*v);
       return m(x+rad*cos(a),y+rad*ratio*sin(a),d+.005*v*v+h);
     };
     sheet(32,5,point,0xa0abb4,2);
     for(let i=0;i<28;i++){
       const c=i%2?0x959fa6:0xc1c6c5;
       sheet(1,3,(u,v)=>point((i+u*.93)/28,v,.0017),c,2);
     }
     wire(u=>point(u,1,.001),28,.0035,steel,2);
     wire(u=>point(u,.86,.003),28,.002,chrome,2);
     ring(m,x,y,s*.377,s*ratio*.377,d+.006,0x586575,2);
     ring(m,x,y,s*.272,s*ratio*.272,d+.008,0xd3d5d2,9);
     ring(m,x-s*.076,y+s*.083,s*.125,s*.084,d+.01,ice,8);
   };
   const strip=(m,x,X,y,Y,d,w,c,k=1)=>line(m,[[x,y],[X,Y]],d,w,c,k);
   const registration=(m,z,y,d)=>{
     box(m(z,y,d)[0],y,z,.022,.143,.566,black);
   };
   // Upper panels and optical units are separate from the lamp reflectors.
   if(pri){
     pad(front,[[-.353,.686,.742],[-.29,.619,.749],[0,.589,.751],[.29,.619,.749],[.353,.686,.742]],black,1,.014,.009,chrome,2);
     for(let i=0;i<4;i++){
       const z=.254+.022*i;line(front,[[-z,.636+.026*i],[0,.611+.031*i],[z,.636+.026*i]],.022,.005,coal);
     }
     badge(front,0,.673,.9,.029);
     pad(front,[[-.432,.296,.379],[-.393,.259,.38],[.393,.259,.38],[.432,.296,.379]],black,1,.009);
     for(let i=0;i<3;i++)strip(front,-.396,.396,.279+i*.035,.279+i*.035,.019,.005,coal);
     registration(front,0,.464,.012);
     registration(tail,0,.65,.001);
     strip(tail,-.417,.417,.522,.522,.007,.004);
     strip(tail,-.695,.695,.244,.244,.008,.018,black);
     const base=roofPoint(.182,0);
     bulge(.182,base[1],0,.034,.025,.019,black);
     edge([base,[.16,base[1]+.033,0],[.022,base[1]+.142,0]],.004,coal);
     badge(tail,0,.824,.78,.01);
     strip(tail,-.405,.405,.757,.757,.012,.011,chrome,2);
     label('LADA',-.327,.804,.028,.027,.016);label('PRIORA',.337,.804,.029,.028,.017);
     for(const {a,b,m,t,g} of sides){
       pad(a,[[.367,.593,.603],[.431,.569,.662],[.57,.559,.748],[.687,.572,.786],[.748,.586,.772],[.797,.627,.74],[.822,.683,.707]],0xbabec2,9,.013,.0039,coal,1,.002);
       reflector(a,.51,.629,.051,.018);reflector(a,.664,.654,.067,.018);
       ring(a,.718,.743,.042,.018,.019,chrome,2);ring(a,.733,.748,.019,.008,.024,amber,9);
       line(a,[[.536,.693],[.615,.735],[.695,.762]],.021,.005,ice,8);
       pad(a,[[.523,.288,.36],[.686,.301,.375],[.744,.338,.38]],black,1,.011);
       light(a,.626,.339,.025,.018);
       rect(m,1.02,1.083,.712,.735,0xd1c8ac,9,.008);
       line(m,[[r+.32,.375],[.877,.359]],.006,.005,steel);
       const tailShape=[[.436,.524,.789],[.536,.51,.789],[.626,.507,.777],[.671,.506,.759],[.691,.506,.751],[.729,.508,.712],[.766,.514,.67],[.794,.521,.625],[.81,.536,.591],[.814,.55,.568]];
       pad(b,tailShape,red,9,.008,.005,coal);
       pad(b,[[.448,.609,.674],[.603,.605,.678],[.696,.616,.67],[.749,.627,.657]],chrome,8,.012,.002,steel);
       reflector(b,.519,.642,.045,.016,.554);
       reflector(b,.658,.641,.044,.016,.479);ring(b,.665,.647,.017,.007,.026,amber,9);
       for(let j=0;j<4;j++)strip(b,.469,.694,.708+j*.016,.709+j*.012,.015,.002,0xd22c2c,9);
       line(b,[[.394,.521],[.396,.539],[.406,.611],[.411,.773],[.467,.881]],.004,.003);
       strip(b,.484,.735,.32,.337,.007,.012,red,9);
       if(t===1)line(m,[[-1.592,.706],[-1.442,.706],[-1.436,.72],[-1.436,.842],[-1.452,.854],[-1.59,.854],[-1.605,.842],[-1.605,.72],[-1.592,.706]],.004,.003);
     }
   }

   if(van){
     // 2705 Business: one wraparound moulding, upper and lower radiator slots.
     rect(front,-.948,.948,.349,.755,coal,1,.014,.008,coal);
     // The grille mask necks in at the two inner headlamp reflectors.
     pad(front,[[-.624,.505,.742],[-.535,.434,.752],[-.512,.41,1.035],[-.418,.341,1.049],
       [.418,.341,1.049],[.512,.41,1.035],[.535,.434,.752],[.624,.505,.742]],coal,1,.023,.006,coal);
     pad(front,[[-.437,.981,1.01],[-.362,.772,1.012],[.362,.772,1.012],[.437,.981,1.01]],black,1,.035,.012,black);
     pad(front,[[-.315,.519,.568],[-.28,.421,.57],[.28,.421,.57],[.315,.519,.568]],black,1,.04,.008);
     for(let j=0;j<8;j++){
       const q=j<5?.36+.014*j:.28,y=j<5?.792+j*.047:.448+.043*(j-5);
       strip(front,-q,q,y,y,.051,.009,0x35373c);
     }
     for(let i=-3;i<=3;i++)strip(front,i*.104,i*.104,.8,.993,.047,.004,coal);
     pad(front,[[-.064,.91,.958],[-.042,.846,.964],[0,.84,.971],[.042,.846,.964],[.064,.91,.958]],0x294456,1,.068,.005,chrome,2);
     line(front,[[-.037,.879],[-.023,.909],[.025,.902],[.047,.93],[.016,.922]],.078,.005,chrome,2);
     strip(front,-.026,.017,.916,.875,.078,.004,chrome,2);
     registration(front,0,.658,.032);registration(tail,-.389,.761,.016);
     rect(tail,-.922,.922,.348,.472,paint,0,.014);
     strip(tail,-.846,.846,.465,.465,.021,.009,black);
     strip(tail,-.867,.867,.359,.359,.018,.012,coal);
     strip(tail,-.692,-.083,.668,.668,.036,.007,steel,2);
     const screen=screens[-1];
     wire(v=>screen(0,v,.007),32,.007);
     strip(tail,0,0,.451,1.269,.009,.006);
     for(const {a,b,m,t,g} of sides){
       pad(a,[[.522,.786,.811],[.557,.771,.893],[.68,.763,1.017],[.794,.768,1.092],[.866,.788,1.111],[.911,.844,1.068],[.91,.903,.995]],chrome,9,.032,.005,black);
       reflector(a,.641,.852,.067,.045);reflector(a,.805,.887,.092,.048,1.097);
       pad(a,[[.687,.976,.995],[.808,1.004,1.083],[.872,1.022,1.091],[.891,1.049,1.071]],0xb6bac0,8,.044);
       strip(a,.722,.876,1.004,1.065,.054,.013,ice,8);
       for(let i=0;i<6;i++)strip(a,.773+.018*i,.79+.018*i,1.014+.006*i,1.041+.007*i,.059,.003,chrome,2);
       ring(a,.836,1.053,.018,.011,.064,amber,9);
       rect(a,.552,.863,.396,.558,black,1,.026,.008);
       light(a,.718,.476,.065,.038);
       strip(a,.823,.986,.695,.692,.031,.007,steel);
       for(const s of ends){
         const Y=s>0?.755:.472,pt=s>0?a:b;
         sheet(24,8,(u,v)=>{
           const y=mix(.349,Y,v);
           return blend(pt(mix(.933,width(cut(s),y),u),y,.015),m(cut(s),y,.013),ease(.918,1,u));
         },coal,1);
         sheet(6,9,(u,v)=>m(cut(s)+s*mix(.002,s>0?-.181:-.146,u),mix(.347,Y,v),.012),coal,1);
       }
       rect(m,1.93,2.029,1.086,1.128,amber,9,.009);
       wire(u=>m(mix(-2.552,2.22,u),1.161,.011),74,.009,steel);
       wire(u=>m(mix(-2.556,2.302,u),1.149,.01),74,.005,coal);
       // Blind side lights: pressed outline, recessed return, sliding rail.
       for(const [x,X] of [[-2.441,-1.877],[-1.785,-.744],[-.642,.317]]){
         const border=(u,v,d)=>g(mix(x,X,u),mix(.165,.853,v),d);
         const loop=[[0,.075],[.038,0],[.965,0],[1,.064],[1,.926],[.961,1],[.04,1],[0,.94],[0,.075]];
         const pts=[];
         for(let j=1;j<loop.length;j++)for(let k=0;k<7;k++)pts.push(blend(loop[j-1],loop[j],k/7));
         edge(pts.map(([u,v])=>border(u,v,.012)),.011,0x918d86);
         edge(pts.map(([u,v])=>border(u,v,.018)),.005,paint,0);
       }
       wire(u=>g(mix(-2.51,1.161,u),.929,.008),62,.009,black);
       if(t>0){
         for(const x of [-.703,.388]){
           wire(v=>g(x,v*.925,.012),28,.005);
           wire(v=>m(x,mix(.362,crest(x),v),.008),16,.004);
         }
         for(const x of [-.617,.294])rect(m,x-.032,x+.032,1.203,1.317,black,1,.019);
         box(-1.298,1.098,t*1.057,1.21,.053,.038,steel,2);
         box(-1.298,1.1,t*1.078,1.197,.021,.008,black);
         box(.048,.277,1.062,1.28,.067,.17,coal);
         for(let j=0;j<4;j++)box(.048,.311,1.008+j*.04,1.27,.004,.017,steel,2);
       }
       if(t<0)line(m,[[-.263,.799],[-.259,.939],[-.243,.952],[-.082,.952],[-.067,.932],[-.067,.799],[-.082,.781],[-.243,.781],[-.263,.799]],.007,.004);
       line(g,[[1.286,.097],[1.208,.41],[1.133,.762]],.019,.015);
       wire(u=>m(mix(-.716,1.215,u),.626,.003),32,.011,paint,0);
       // Rear split doors and hinges.
       ring(b,.206,.396,.084,.045,.026,black);
       line(b,[[.812,.469],[.817,.97],[.809,1.272]],.01,.005);
       wire(u=>screen(t*.824,u,.014),26,.005);
       const inset=(u,v,d)=>{
         const k=.063*ease(.115,0,min(v,1-v));
         return screen(t*mix(.072+k,.751-k,u),mix(.121,.754,v),d);
       };
       const rim=[...seq(18,u=>inset(u,0,.014)),...seq(18,v=>inset(1,v,.014)),...seq(18,u=>inset(1-u,1,.014)),...seq(18,v=>inset(0,1-v,.014))];
       edge(rim,.011,0x92918a);
       edge(rim.map(([x,y,z])=>[x-.007,y+.001,z]),.005,paint,0);
       rect(b,.095,.696,.534,.544,steel,2,.017);
       rect(b,.779,.882,.472,.519,black,1,.021);
       for(const y of [.568,1.194])rect(b,.772,.864,y,y+.043,coal,1,.008);
       rect(b,.864,.987,.621,1.044,coal,1,.017,0);
       rect(b,.827,.977,.351,.481,black,1,.023,.004);
       strip(b,.868,.982,1.03,1.03,.03,.009,coal);
       for(const [y,Y,c] of [[.633,.714,red],[.721,.89,0xc1c5c4],[.897,1.028,red]])rect(b,.873,.982,y,Y,c,c===red?9:8,.027,.003);
       for(let j=0;j<4;j++)strip(b,.878,.975,.745+.033*j,.746+.033*j,.033,.005,0xe7edf1,8);
       wire(u=>screen(t*(.497+.263*u),.911,.012),16,.012,red,9);
       if(t>0)rect(b,.035,.108,.982,1.17,black,1,.026);
     }
   }
   if(rx){

     // Split upper rake and flared base of the Lexus spindle.
     const contour=y=>interp([[.286,.465],[.331,.535],[.711,.344],[.932,.471]],y);
     sheet(38,28,(u,v)=>{const y=.287+.645*v;return front((2*u-1)*contour(y),y,.017)},black,1);
     for(let i=0;i<14;i++){
       const y=.32+i*.045,z=contour(y)-.007;
       line(front,[[-z,y],[0,y-.006],[z,y]],.03,i>8?.012:.007,i>8?steel:coal,i>8?2:1);
     }
     for(const t of ends)wire(u=>front(t*contour(.287+.644*u),.287+.644*u,.042),32,.018,chrome,2);
     strip(front,-.461,.461,.287,.287,.044,.015,chrome,2);
     strip(front,-.471,.471,.93,.93,.043,.017,chrome,2);
     badge(front,0,.767,1.83,.063);
     registration(front,0,.512,.041);registration(tail,0,.798,-.005);
     badge(tail,0,.982,1.046,.004);
     label('RX350',.387,.711,.032,.031,.006);
     strip(tail,-.424,.424,.936,.936,.047,.009,chrome,2);
     strip(tail,-.443,.443,.639,.639,.009,.004);
     const screen=screens[-1];
     wire(u=>screen(.048+.638*u,.126+.029*u,.044),21,.013);
     for(const {a,b,m,t} of sides){
       pad(a,[[.402,.738,.749],[.464,.737,.901],[.661,.752,.922],[.818,.839,.928],[.885,.914,.927]],0x242933,2,.017,.005);
       for(let j=0;j<3;j++){
         const q=.52+.093*j,y=.834+.01*j;
         rect(a,q-.04,q+.04,y-.034,y+.037,steel,2,.034,.004);
         light(a,q,y,.034,.043);
       }
       line(a,[[.464,.887],[.72,.91],[.862,.921]],.032,.006,chrome,2);
       pad(a,[[.358,.727,.73],[.527,.715,.742],[.654,.723,.752],[.762,.781,.807],[.855,.881,.884]],ice,8,.042,.001,chrome,2);
       strip(a,.78,.864,.895,.919,.036,.006,amber,9);
       pad(a,[[.593,.469,.478],[.741,.392,.558],[.851,.352,.585]],black,1,.013,.004);
       line(a,[[.836,.565],[.62,.478],[.831,.391]],.028,.013,chrome,2);
       ring(a,.777,.48,.046,.032,.036,chrome,8);
       strip(a,.514,.837,.302,.327,.013,.022,black);
       line(m,[[-.789,.519],[-.34,.414],[.641,.365],[.944,.329]],.011,.014,paint,0);
       wire(u=>m(mix(-.77,.915,u),.292,.01),32,.016,chrome,2);
       pad(b,[[.267,.896,.914],[.501,.829,.986],[.751,.844,1.017],[.862,.911,1.044],[.934,.963,1.047]],0x7c0e19,9,.017,.006,coal);
       line(b,[[.319,.912],[.678,.939],[.821,.977],[.892,1.012]],.031,.011,red,9);
       pad(m,[[cut(-1)-.002,.961,1.049],[-2.11,.977,1.051],[-1.893,1.015,1.042],[-1.834,1.037,1.038]],0x7c0e19,9,.006,.004,coal);
       strip(m,cut(-1),-1.907,.991,1.03,.011,.008,red,9);
       line(b,[[.381,.897],[.689,.881],[.866,.952]],.047,.01,0xff2d2f,9);
       pad(b,[[.321,.924,.929],[.504,.932,.965],[.65,.947,.983],[.682,.97,.978]],chrome,2,.053,.003,steel,2);
       for(let i=0;i<13;i++){
         const q=.412+i*.018;
         strip(b,q,q+.003,.904+.003*i,.915+.003*i,.049,.004,i%2?red:0x6b0e1a,9);
       }
       for(let i=0;i<9;i++)strip(b,.447+i*.021,.459+i*.021,.934+.002*i,.952+.002*i,.058,.004,ice,8);
       pad(b,[[.687,.489,.515],[.733,.518,.628],[.787,.596,.632]],red,9,.017);
       if(t<0)line(m,[[-1.623,.912],[-1.484,.912],[-1.464,.93],[-1.464,1.014],[-1.481,1.029],[-1.624,1.029],[-1.643,1.01],[-1.643,.928],[-1.623,.912]],.005,.0036);
       line(b,[[.443,.639],[.537,.693],[.588,.826],[.592,1.079]],.01,.004);
       wire(u=>screen(t*(.622-.06*u),u,.014),24,.004);
       wire(u=>decks[-1](u,t*.622).map((e,i)=>i===1?e+.004:e),13,.004);
       wire(u=>roofPoint(mix(-1.507,.038,u),.821*t).map((q,j)=>j===1?q+.043*sin(Math.PI*u):q),36,.016,steel,2);
       pad(b,[[.411,.31,.317],[.474,.283,.388],[.683,.298,.412],[.786,.387,.417]],black,1,.028,.012,chrome,2);
     }
     rect(tail,-.838,.838,.288,.483,coal,1,.012);
     sheet(24,4,(u,v)=>screen((2*u-1)*.922,.823+.174*v,.014),black,1);
     for(const j of [0,1])sheet(38,6,(u,v)=>{
       const [x,y,z]=roofPoint(-1.601,1.96*u-.98);
       return [x-.269*v,y-.022*v-.037*j,z*(1+.029*v)];
     },j?black:paint,j?1:0);
     sheet(38,2,(u,v)=>{
       const [x,y,z]=roofPoint(-1.601,1.96*u-.98);
       return [x-.269,y-.022-.037*v,z*1.029];
     });
     box(-1.877,1.582,0,.023,.022,.514,red,9);
   }
  }

 function wheel({T,add,grid,edge,cap}){
   const {sin,cos,PI}=Math,rad=pri?.179:rx?.244:.214,off=spec[9]/2000,di=0x202126;
   for(const s of [-1,1]){
     const pt=(a,v,h)=>[rad*v*cos(a),rad*v*sin(a),s*(off+h)];
     cap(0,0,s*off,rad,.004,di,1);
     const hoop=(q,d,c)=>edge(Array.from({length:37},(_,i)=>pt(PI*i/18,q,d)),.006,c,32,5);
     hoop(.994,.009,0xcaced3);
     if(van){
       cap(0,0,s*(off+.008),rad*.94,.003,0xb1b4b2,2);
       hoop(.844,.012,0x929498);
       for(let j=0;j<6;j++){
         const a=PI*j/3;cap(...pt(a,.681,.014),.026,.004,di,1);cap(...pt(a+.36,.381,.021),.014,.015,0x555456);
       }
       cap(...pt(0,0,.021),.059,.034,0x909495);
     }else{
       const n=rx?10:12;
       for(let i=0;i<n;i++){
         const spoke=(v,u)=>{
           const a=i*2*PI/n+(v-.5)*(rx?.436-.268*u:.209-.091*u)+(rx?(i%2?-1:1)*(.18-.06*u):.025*u);
           return pt(a,.167+.815*u,.006+.009*sin(v*PI)+.016*sin(u*PI));
         };
         grid(4,6,spoke,rx?0x74797e:0xc9cbcd,31);
         edge(Array.from({length:8},(_,i)=>spoke(rx?.17:.27,i/7)),rx?.007:.004,0xd9dbdd,31,4);
       }
       cap(...pt(0,0,.022),.056,.014,0xc1c3c5);
       const nLugs=pri?4:5;
       for(let j=0;j<nLugs;j++)cap(...pt(PI*2*j/nLugs,.206,.031),.008,.003,di,1);
       cap(...pt(0,0,.032),.024,.004,0x474b4e);
     }
   }
 }
 return {retain,cabin,build,wheel};
};