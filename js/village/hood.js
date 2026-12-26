// Front view, driver's side on the right of the drawing (negative local Z).
// One coordinate system for the model, touch targets and inspection close-ups.
// The Roadster's service bay is an original design for the flight concept.
window.KubachiEngineLayout=function(n,paint=0){
  const [name,amp,angle,fuse,battery,belt,coolant]=[
    ['2106 · 1.6',55,1.67,[135,224,.48],[132,668,.65],[358,710,.47],[596,373,.51]],
    ['2111 · 8V',55,1.17,[591,174,.43],[598,676,.59],[129,578,.48],[600,437,.50]],
    ['21126 · 16V',60,1.18,[587,530,.36],[592,716,.62],[106,561,.45],[601,268,.48]],
    ['21214 · 1.7i',55,1.71,[225,169,.34],[116,238,.56],[343,735,.43],[103,755,.45]],
    ['A25A-FKS',60,1.21,[629,286,.38],[539,468,.53],[100,594,.43],[112,774,.47]],
    ['1UR-FE · V8',95,1.20,[607,480,.47],[598,709,.67],[358,735,.42],[194,766,.40]],
    ['2GR-FKS · V6',70,1.18,[630,315,.36],[550,540,.56],[98,565,.42],[105,690,.33]],
    ['УМЗ-451М',60,1.46,[614,195,.38],[613,346,.49],[354,710,.5],[583,648,.48]],
    ['УМЗ-4216',66,1.91,[145,247,.38],[592,577,.61],[359,657,.49],[593,294,.59]],
    ['M103 · 3.0',74,1.49,[573,204,.49],[146,219,.64],[360,770,.44],[118,495,.47]],
    ['690T · V6 2.9',0,1.17,[114,655,.36],[109,477,.34],[368,760,.39],[607,542,.49]],
    ['Электро · концепт',45,1.15,[234,175,.43],[494,182,.48],null,[608,480,.40]]
  ][n];
  const skin=[0xa03134,0x376674,0xc2b9a7,0x67704f,0xe6e3d9,0x24292e,0x363942,0x767451,0xd9d0b7,0x424952,0xaf1c24,0xd8d9dc][n];
  const body=(n>=10?[0,0x181d24,0xeeeae1,0x315773,0x9d1829,0x717e70,0x93816b]:[0,0x9b3130,0x415f7b,0x566747,0xbb9b61,0x303338,0x673451])[paint]||skin;
  return {name,amp,angle,body,front:n===0||n===3,points:{fuse,battery,belt,coolant}};
};

window.KubachiEngineParts=function(n,layout,draw){
  const {points,body}=layout,{fuse:f,battery:b,coolant:c,belt:t}=points;
  const ink=0x111519,rubber=0x24282b,graphite=0x373c3f,steel=0x65696a,metal=0x999f9f,alloy=0xbec1b9,
    ivory=0xe2dbbf,cap=0xe4a624,red=0xbd372b,blue=0x28639b;
  const {sin,cos,PI}=Math,queue=[];
  // The same depth order is also used by the canvas painter. Distances in
  // millimetres below the skin. Small castings overlap to hide mould seams.
  const part=(type,i)=>(...args)=>queue.push([args[i],type,args]);
  const block=part('block',4),disc=part('disc',3),line=part('tube',2),shape=part('shape',1),mark=part('mark',4);
  function tube(p,w,z,col){
    if(p.length<3||w<7||p.length>11)return line(p,w,z,col);
    // Trim each bend back from the fitting and round the corner. Narrow
    // ignition leads use one chamfer, coolant/intake elbows use three.
    const path=[p[0]];
    for(let j=1;j<p.length-1;j++){
      const [a,b]=p[j-1],[x,y]=p[j],[u,v]=p[j+1];
      const d=Math.min(29,w+8),f=Math.min(.48,d/Math.hypot(a-x,b-y)),g=Math.min(.48,d/Math.hypot(u-x,v-y));
      const steps=w>=16?3:1;
      for(let k=0;k<=steps;k++){
        const l=k/steps,A=(1-l)**2*f,B=l*l*g;
        path.push([x+(a-x)*A+(u-x)*B,y+(b-y)*A+(v-y)*B]);
      }
    }
    path.push(p[p.length-1]);line(path,w,z,col);
  }
  const bolt=(x,y,z)=>disc(x,y,5,z,metal);
  const plate=(x,y,w,h,z,color,fasteners=false)=>{
    block(x,y,w,h,z,color);
    if(fasteners)for(const a of [-1,1])for(const b of [-1,1])bolt(x+a*(w/2-11),y+b*(h/2-11),z-5);
  };
  function ribs(x,y,w,h,z,col,count,across=false,width=5){
    for(let i=0;i<count;i++){
      const d=(i+.5)/count-.5;
      if(across)block(x,y+d*h,w,width,z,col);
      else block(x+d*w,y,width,h,z,col);
    }
  }
  function duct(path,w,z=91,col=rubber,pleats=0){
    tube(path,w,z,col);
    const [a,b]=path,len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len;
    const band=(t,r,m)=>{
      const x=a[0]+u*t*len,y=a[1]+v*t*len;
      tube([[x-u*r,y-v*r],[x+u*r,y+v*r]],w+4,z-2,m);
    };
    band(.08,4,metal);band(.92,4,metal);
    for(let i=1;i<=pleats;i++)band(.13+.74*i/(pleats+1),1.8,0x16191a);
  }
  function air(x,y,w,h,z=74){
    plate(x,y,w+8,h+9,z+12,ink);plate(x,y,w,h,z,rubber);
    for(const s of [-1,1]){
      block(x+s*w*.48,y-21,10,20,z-8,metal);
      block(x+s*w*.48,y+32,10,20,z-8,metal);
    }
    ribs(x,y,w*.6,h*.65,z-6,graphite,7,h>w,4);
  }
  function oil(x,y,z=38,color=ink){
    disc(x,y,26,z+6,ink);disc(x,y,20,z,color);
    block(x,y,36,9,z-6,color===cap?0xf6c858:steel);
    block(x+5,y,9,4,z-8,cap);
  }
  function emblem(x,y,z){
    for(const [a,b,dy] of [[22,16,0],[7,16,0],[18,7,-6]]){
      const p=[];
      for(let j=0;j<=12;j++)p.push([x+a*cos(j*PI/6),y+dy+b*sin(j*PI/6)]);
      tube(p,4,z,alloy);
    }
  }
  function can(x,y,w,h,z,color,lid=ink,r=16){
    shape([[x-w*.33,y-h/2],[x+w*.31,y-h/2],[x+w/2,y-h*.26],[x+w/2,y+h*.36],
      [x+w*.35,y+h/2],[x-w*.37,y+h/2],[x-w/2,y+h*.25],[x-w/2,y-h*.34]],z,color,6);
    disc(x-3,y-h*.17,r+3,z-4,steel);disc(x-3,y-h*.17,r,z-10,lid);
  }
  function circular(x,y,r,col){
    disc(x,y,r+6,65,ink);disc(x,y,r,51,col);disc(x,y,r-8,45,steel);disc(x,y,r-11,40,col);
    disc(x,y,r*.67,36,ink);disc(x,y,r*.64,32,col);
    for(let i=0;i<3;i++)bolt(x+sin(i*2.094)*r*.53,y+cos(i*2.094)*r*.53,25);
    disc(x,y,12,29,metal);disc(x,y,7,25,rubber);
  }

  const vintage=[0,3,7,8].includes(n),lux=[4,5,6,10,11].includes(n),front=layout.front;
  // The inner wings, rain gutter, radiator rail and latch frame the units.
  block(370,508,740,956,231,ink);
  for(const d of [-1,1]){
    const s=x=>370+d*x;
    shape([[41,95],[235,95],[201,234],[177,485],[186,662],[239,922],[41,922]]
      .map(([x,y])=>[s(370-x),y])[d===1?'reverse':'slice'](),184,vintage?body:graphite,10);
    block(s(323),510,62,876,134,lux?rubber:body);
    block(s(340),510,14,876,59,lux?ink:body);
    tube([[s(288),121],[s(298),270],[s(296),593],[s(305),826],[s(254),880]],18,107,ink);
    for(const y of [144,351,633,862])bolt(s(337),y,51);
    if([1,2,4,6,9,10].includes(n)){
      const x=s(n===9?247:260),y=n===9?406:n===1?301:n===2?193:201;
      disc(x,y,65,130,body);disc(x,y,50,112,steel);disc(x,y,42,105,ink);
      disc(x,y,24,94,graphite);disc(x,y,11,83,metal);
      for(let i=0;i<3;i++)bolt(x+36*cos(2.094*i),y+36*sin(2.094*i),89);
    }
    if(n===11)continue;
    // Hydraulic lines on the inner wing. The return follows the radiator.
    for(let j=0;j<(d<0?3:2);j++){
      const x=s(279-j*14),y=246+(n*47+j*19)%102,r=(n%4)*20;
      tube([[s(137),173],[x,y],[x-d*12,y+120],[x-d*(28+r),y+164],[x-d*(28+r),623],[x,745],[s(193),842],[s(69),854]],8,152-4*j,j===1?metal:rubber);
    }
    block(s(157),550,141,303,183,0x3e4244);
    ribs(s(151),536,105,263,169,steel,11,true,7);
  }
  block(370,112,661,76,109,vintage?body:ink);
  block(370,111,589,34,89,ink);ribs(370,111,579,26,85,graphite,54);
  tube([[54,125],[305,149],[438,149],[688,125]],16,71,rubber);
  if(n!==11){
    block(350,513,250,417,174,steel);
    const u=n===0?496:n===7?467:n===8?515:464;
    disc(u,244,65,133,ink);disc(u,244,53,120,rubber);
    can(u,238,54,85,86,ivory,ink,15);
    if(n===0||n===7)can(u+55,220,44,64,98,0xbab99a,graphite,13);
    block(363,834,490,93,152,ink);ribs(364,838,462,84,130,steel,41);
    tube([[125,826],[198,792],[231,703],[279,657],[319,621]],31,112,rubber);
    tube([[578,827],[499,797],[460,678],[399,639]],32,94,rubber);
    block(370,903,680,85,82,lux?rubber:body);
    if(lux)ribs(370,887,419,32,74,ink,34);
    if(!lux){plate(483,898,103,32,65,ivory);mark('⚠   13%',483,898,13,60,'#222426');}
    if(!vintage||n===3){
      disc(418,824,19,68,alloy);disc(418,824,13,61,cap);
    }
  }
  const latch=front?135:900;
  plate(370,latch,82,47,54,graphite,true);block(370,latch,43,28,45,ink);
  block(370,latch+7,28,7,38,alloy);
  // Only the connection points are exposed in the Giulia. Its battery is aft.
  const [bx,by,bs]=b,[fx,fy,fs]=f,[cx,cy,cs]=c;

  if(n!==11)tube([[cx,cy],[cx,cy+69],[cx<370?183:557,834],[418,824]],17,108,rubber);
  if(layout.amp){
    const tint=[0x255387,0x282c31,0xd8d3c5,0x2c5290,ink,ink,ink,0x302d27,ink,ink,ink,graphite][n];
    plate(bx,by,248*bs,228*bs,80,ink);plate(bx,by,239*bs,218*bs,71,tint);
    for(let i=0;i<6;i++)disc(bx+(i-2.5)*33*bs,by,12*bs,63,graphite);
    block(bx,by+58*bs,183*bs,60*bs,59,n===8?0x6d7375:ivory);
    mark('12 V  '+layout.amp+' Ah',bx,by+58*bs,23*bs,53,n===8?'#ebeddf':'#181e25');
    block(bx,by+14*bs,262*bs,11*bs,48,steel);
  }
  for(const d of [-1,1]){
    const x=bx+d*78*bs,y=by-(layout.amp?69:0)*bs;
    disc(x,y,bs*33,47,steel);
    block(x,y,bs*49,bs*51,39,d<0?red:rubber);
    block(x,y,bs*31,bs*6,33,alloy);
    if(d<0)block(x,y,bs*6,bs*31,33,alloy);
    const p=bx<370?68:662,u=x+d*27*bs,v=Math.max(135,y-32);
    if(d<0){
      const route=n===7?[[x,y],[x-12,y-19],[x-12,226],[fx,fy]]:
        n===8?[[x,y],[u,v],[p,v],[p,182],[559,161],[281,157],[146,168],[fx,fy]]:
        n===9?[[x,y],[u,v],[201,134],[323,134],[447,126],[508,148],[fx,fy]]:
        n===11?[[x,y],[429,154],[401,158],[365,170],[318,170],[fx,fy]]:
        [[x,y],[u,v],[p-9,v],[p,v-12],[p,fy+16],[fx,fy]];
      tube(route,10,64,0x84271e);
      if(n!==7&&n!==9&&n!==11){
        disc(p-8,v,9,58,ink);bolt(p-8,v,52);
      }
    }else{
      const gnd=[Math.min(675,u),v];
      tube([[x,y],[u,y-8],gnd],10,58,ink);
      disc(...gnd,10,51,steel);bolt(...gnd,45);
    }
  }
  plate(fx,fy,245*fs,196*fs,69,ink,true);
  for(let i=0;i<4;i++){
    block(fx+(i-1.5)*48*fs,fy+23*fs,34*fs,75*fs,46,layout.fuses?.[i]??[red,cap,blue,red][i]);
    block(fx+(i-1.5)*48*fs,fy-44*fs,30*fs,38*fs,50,steel);
  }
  if(n!==10){
    block(fx,fy-57*fs,213*fs,72*fs,36,rubber);mark('FUSE',fx,fy-54*fs,28*fs,29,'#bcbeb8');
  }
  const lid=n===11?cap:n===5||n===9?graphite:ink;
  const coolant=n===0||n===9?0xb3a77c:n===3||lux?0xd0a59a:0xb8bdac;
  if(n===1||n===5||n===7||n===11){
    disc(cx,cy,107*cs,74,coolant);disc(cx,cy,96*cs,65,ivory);
    disc(cx-3,cy-41*cs,38*cs,59,lid);
  }else can(cx,cy,(n===9?234:201)*cs,(n===3?263:243)*cs,71,coolant,lid,39*cs);
  block(cx,cy+59*cs,174*cs,44*cs,61,n===0?0x63835c:n===3||lux?0xb36c70:0x699795);
  block(cx-3,cy-41*cs,49*cs,8*cs,53,cap);
  if(t){
    const [x,y,s]=t,lateral=[1,2,4,6].includes(n);
    const a=lateral?[[0,-86,46],[8,76,57]]:n===10||n===5?[[-98,-12,42],[1,29,53],[98,-19,41]]:[[-87,-38,44],[81,-45,37],[13,63,57]];
    for(let i=0;i<a.length;i++){
      const [u,v,r]=a[i],X=x+u*s,Y=y+v*s;
      disc(X,Y,r*s,63,ink);disc(X,Y,(r-8)*s,57,steel);disc(X,Y,r*.64*s,52,rubber);disc(X,Y,11*s,45,metal);
      const [U,V]=a[(i+1)%a.length],q=Math.atan2(V-v,U-u)-PI/2+(lateral?0:PI);
      tube([[X+cos(q)*r*s,Y+sin(q)*r*s],[x+(U+cos(q)*r)*s,y+(V+sin(q)*r)*s]],8,58,ink);
    }
  }
  units();
  queue.sort((a,b)=>b[0]-a[0]);
  for(const [,type,args] of queue)draw[type](...args);
  function units(){
    // Vehicle-specific service runs above the chassis plumbing.
    if(n===0){
      can(292,195,52,70,91,metal,steel,14);
      tube([[296,205],[309,240],[344,257],[360,312]],12,70,ink);
      disc(360,312,11,60,ink);bolt(360,312,48);
      block(358,266,55,13,63,metal);
      tube([[337,190],[350,180],[523,175],[546,189],[551,218]],8,76,rubber);
      block(338,192,25,18,69,graphite);bolt(338,192,61);
      tube([[503,236],[517,285],[496,315],[454,445],[468,477]],8,56,0x73583d);
      block(473,478,23,22,53,ink);
      tube([[584,387],[528,366],[498,348],[437,346],[407,371]],11,51,0x706a56);
      disc(408,368,9,43,steel);
      plate(125,460,72,49,94,0x34383a,true);
      tube([[125,483],[154,506],[174,545],[168,592]],14,77,ink);
      duct([[329,670],[238,656],[221,759],[220,819]],27,72,rubber,7);
    }
    if(n===1||n===2){
      const x=n===1?126:108;
      tube([[185,415],[170,466],[x,481],[x,651],[149,704],[223,751],[353,769],[424,714]],19,93,ink);
      tube([[484,260],[512,296],[533,365],[536,441],[499,493],[490,579]],15,87,0x28292b);
      tube([[464,240],[502,277],[509,323],[514,501],[474,569]],7,81,metal);
      tube([[493,328],[473,383],[471,423],[491,469],[546,476],[599,446]],11,72,0x403f41);
      disc(490,321,26,73,ink);disc(490,321,19,68,graphite);
      tube([[155,650],[156,691],[194,730],[238,771],[291,774],[433,752]],16,80,rubber);
      block(167,708,45,70,91,metal);ribs(167,708,39,57,84,steel,6,true);
      tube([[125,761],[163,738],[187,684],[192,630],[213,591]],17,65,graphite);
      tube([[168,708],[206,716],[260,769],[314,783],[408,775],[419,824]],12,69,steel);
      if(n===1){block(192,635,28,32,54,ink);bolt(192,635,48)}
      tube([[425,271],[451,329],[490,371],[527,386],[577,387]],9,69,ink);
      block(576,382,28,35,63,graphite);
      tube([[576,380],[609,371],[634,339],[644,274],[621,191]],8,74,red);
      if(n===2){
        tube([[192,300],[185,266],[148,260],[127,298],[120,354]],16,84,ink);
        tube([[340,298],[388,323],[403,359],[403,498],[427,575]],11,77,steel);
      }
    }
    if(n===3){
      tube([[178,267],[198,288],[208,353],[217,394]],15,73,graphite);
      tube([[252,211],[197,216],[185,256],[193,302],[222,330]],12,64,rubber);
      tube([[145,317],[207,311],[252,332],[274,358]],9,59,0x705437);
      tube([[170,706],[201,683],[226,682],[288,667],[319,647],[377,642],[412,664],[473,721],[610,732]],15,46,steel);
      tube([[471,805],[427,787],[405,748],[390,676],[377,646]],19,66,rubber);
      tube([[83,527],[162,540],[192,570],[228,610]],11,37,rubber);
      block(180,678,24,33,31,ink);block(180,678,8,36,26,metal);
      block(450,610,64,39,111,steel);ribs(450,610,51,28,101,alloy,4);
    }
    if(n===4||n===6){
      tube([[492,246],[484,312],[494,397],[534,433],[583,441]],16,82,graphite);
      tube([[126,239],[93,264],[73,384],[79,508],[100,577]],11,79,steel);
      tube([[581,670],[636,623],[655,536],[650,443],[625,376]],16,84,rubber);
      tube([[638,593],[607,623],[591,725],[545,757],[491,763],[467,745]],14,71,steel);
      tube([[436,227],[378,244],[279,242],[170,270]],13,76,graphite);
      for(const x of [103,447]){
        plate(x,504,38,72,96,ink,true);ribs(x,504,23,50,88,steel,5,true);
      }
      if(n===4){
        plate(329,467,177,36,75,steel,true);
        tube([[182,447],[217,443],[245,481],[326,505],[378,484],[402,439],[448,443]],14,56,rubber);
        tube([[212,556],[187,589],[178,604],[163,603],[146,576],[141,513],[173,481]],16,54,rubber);
        tube([[251,560],[266,534],[299,544],[347,538],[388,554],[413,600],[451,612]],14,41,ink);
        tube([[293,568],[264,595],[219,609],[199,643],[200,689]],8,42,steel);
        tube([[397,516],[451,528],[468,572],[467,600],[486,633],[534,634]],18,44,steel);
        plate(393,546,51,72,51,metal,true);ribs(393,542,33,49,46,steel,5,true);
        tube([[423,452],[438,423],[466,393],[478,383],[488,335],[528,320]],10,56,ink);
        block(449,596,47,60,38,graphite);ribs(449,596,35,42,34,steel,4,true);
      }else{
        tube([[74,372],[96,384],[131,421],[123,446],[101,458],[74,465]],16,68,alloy);
        tube([[172,650],[217,697],[281,721],[407,713],[488,686]],18,62,rubber);
        tube([[577,381],[599,395],[601,517],[579,615],[547,656]],13,69,ink);
        shape([[39,678],[102,744],[174,762],[257,756],[373,741],[454,716],[596,707],[699,604],[699,905],[39,905]],57,0x34373a,9);
        for(const x of [224,535])ribs(x,824,134,47,49,ink,13,false,6);
        plate(509,762,101,39,48,ink);mark('A/C   134a',509,762,14,41);
        for(const x of [77,158,593,662])bolt(x,870,43);
      }
    }
    if(n===5){
      shape([[41,733],[134,796],[501,803],[628,791],[705,730],[703,927],[41,927]],57,0x303338,9);
      tube([[70,771],[151,821],[395,831],[595,816],[684,758]],11,49,graphite);
      for(const x of [85,240,525,651])bolt(x,869,37);
      tube([[94,654],[89,600],[112,569],[147,568],[168,597],[198,689],[247,731],[410,731]],23,69,ink);
      tube([[489,643],[521,683],[553,680],[639,577],[653,532],[648,438],[620,348],[592,309]],22,73,ink);
      plate(592,343,84,86,83,graphite,true);ribs(595,345,63,61,76,steel,6);
      block(181,356,92,25,77,rubber);
      tube([[153,342],[196,328],[222,300],[258,302]],11,53,steel);
      tube([[192,732],[252,754],[306,794],[383,807],[401,775]],13,58,steel);
      disc(405,776,23,53,alloy);disc(405,776,17,39,cap);
    }
    if(n===7){
      tube([[160,379],[138,372],[93,323],[100,256],[136,220],[217,188],[293,211],[335,279]],13,74,graphite);
      tube([[489,226],[514,292],[521,437],[581,516],[633,522],[659,481]],13,79,ink);
      tube([[655,486],[664,676],[636,729],[503,774],[399,803]],15,77,rubber);
      plate(585,379,83,71,104,graphite,true);ribs(585,380,66,57,89,metal,6,true);
      tube([[466,562],[524,559],[571,599],[584,625]],14,87,steel);
      disc(508,333,33,84,0x655139);disc(508,333,17,76,graphite);
    }
    if(n===8){
      tube([[122,336],[206,316],[239,239],[304,201],[351,218]],14,68,ink);
      tube([[566,304],[614,357],[605,421],[535,461],[484,438],[463,379]],18,67,steel);
      tube([[272,524],[255,582],[199,655],[121,678],[99,639],[108,578]],15,61,ink);
      plate(111,663,72,58,58,graphite,true);ribs(112,661,38,38,53,steel,5);
      tube([[435,543],[408,494],[443,435],[479,429],[511,480],[509,620]],12,48,rubber);
      tube([[104,563],[91,653],[131,713],[244,734],[347,726],[424,756],[515,711],[546,672],[556,619]],9,76,steel);
    }
    if(n===9){
      tube([[245,452],[269,282],[263,241],[216,230],[180,268],[173,409]],13,68,ink);
      tube([[395,432],[405,479],[458,501],[504,475],[506,393],[490,363],[436,343],[405,352]],9,45,steel);
      tube([[352,696],[386,713],[424,771],[478,789],[499,815]],25,71,rubber);
      tube([[575,429],[594,474],[595,524],[562,575],[519,607]],17,79,ink);
      tube([[603,426],[628,459],[633,512],[588,566],[588,736],[557,761]],12,81,metal);
      for(const x of [421,483])for(const y of [393,549])disc(x,y,11,43,ink);
      disc(452,421,18,35,graphite);bolt(452,421,26);
      disc(355,630,10,32,red);disc(355,630,5,28,ink);
    }
    if(n===10){
      tube([[465,444],[523,437],[564,336],[592,326],[625,358],[612,414],[550,459]],13,52,metal);
      tube([[581,559],[536,496],[570,403],[614,396],[661,336]],12,45,alloy);
      tube([[638,622],[659,657],[628,738],[579,781],[509,803]],21,48,ink);
      tube([[143,419],[162,384],[151,349],[112,343],[84,391],[124,449]],15,54,steel);
      for(const d of [-1,1]){
        tube([[370+55*d,547],[370+54*d,613],[370+84*d,689],[370+118*d,723]],17,59,steel);
        const center=370+56*d;
        duct([[center,534],[center+d*2,611],[center+8*d,658],[center+32*d,693],[center+67*d,719]],53,44,rubber);
        plate(370+159*d,657,68,65,62,rubber);ribs(370+159*d,657,61,52,50,graphite,5,true,8);
      }
      tube([[365,537],[365,610],[372,661],[366,720]],19,47,alloy);
      block(365,598,31,13,36,graphite);
      disc(202,550,14,41,cap);disc(202,550,8,33,ink);
    }
    if(n===0||n===3||n===7||n===8||n===9){
      const six=n===9,niva=n===3,uaz=n===7,van=n===8;
      const x=six?303:niva?342:uaz?356:van?326:366,y=six?504:niva?475:van?381:459;
      const h=van?409:six?441:398,color=van?0x818587:six?0x44484a:niva?0x292d30:uaz?0x292e30:0x404749;
      plate(x,y,169,h+28,134,steel);
      plate(x,y,117,h+14,94,ink);
      shape([[x-46,y-h/2],[x+32,y-h/2],[x+54,y-h/2+38],[x+54,y+h/2-39],
        [x+38,y+h/2],[x-35,y+h/2],[x-54,y+h/2-18],[x-54,y-h/2+44]],72,color,10);
      for(const s of [-1,1]){
        block(x+42*s,y,4,h-76,66,six?alloy:steel);
        for(let i=-1;i<=1;i++)bolt(x+53*s,y+i*(h*.5-33),61);
      }
      oil(x,y+(niva?-116:van?-97:120),51,van?cap:uaz||niva?metal:ink);
      if(!niva){
        const dir=six?-1:1,cx=x+dir*(six?43:111),cy=y+(six?189:uaz?-73:103);
        disc(cx,cy,40,85,graphite);disc(cx,cy,34,73,ink);
        for(let i=0;i<(six?6:4);i++){
          const u=y-(six?149:117)+i*(six?56:78);
          if(uaz){
            // Four separate bends to the distributor, below the brake lines.
            const lead=[];
            for(let j=0;j<=12;j++){
              const t=j/12,q=1-t;
              lead.push([q*q*q*(x+64)+3*q*q*t*(x+131+i*7)+3*q*t*t*(cx+70+i*8)+t*t*t*(cx+i*5),
                q*q*q*u+3*q*q*t*(u-13)+3*q*t*t*(cy-33+i*21)+t*t*t*(cy-i*5)]);
            }
            line(lead,9,55-i,0xa03635);
          }else tube([[x+dir*64,u],[x+dir*95,u],[x+dir*(139+i*11),u+22],[x+dir*(153+i*10),cy+23],[cx+i*5,cy-i*4]],9,55-i,six?rubber:van?0x435d75:0xbc8b45);
          disc(x+dir*64,u,10,45,ink);disc(x+dir*64,u,6,40,steel);
          if(six)tube([[x-67,u],[x-95,u+20],[x-112,u+60],[x-102,683]],28,118,0x9c8977);
        }
      }
      if(n===0){
        tube([[222,323],[309,240],[393,264],[472,329]],18,61,ink);
        tube([[219,405],[330,377],[445,430],[508,512]],13,63,graphite);
        shape([[181,416],[264,429],[191,596],[136,577]],59,rubber);
        circular(248,392,127,0x303438);
        mark('△',367,552,21,65,'#fbcd54');
        can(586,679,110,132,79,ivory,0x376380,21);
        tube([[212,800],[221,749],[292,663],[382,674],[468,647],[504,692]],34,62,graphite);
        tube([[408,686],[484,686],[595,456],[592,408]],13,59,steel);
        block(385,671,59,29,53,ivory);block(385,670,31,30,48,0xb7aca0);
        tube([[287,223],[341,214],[415,211],[543,167],[549,221]],11,88,metal);
      }else if(niva){
        air(125,443,126,157,72);
        block(322,218,174,112,87,rubber);block(322,217,147,93,79,ink);
        for(let i=0;i<4;i++){
          const u=360+i*59;
          tube([[318,u+15],[279,u],[257,u+1],[209,u+20]],41,69,metal);
          tube([[284,u],[259,u+1],[238,u+10]],31,63,alloy);
        }
        block(228,468,47,239,81,metal);plate(250,600,87,63,71,steel,true);
        duct([[122,515],[128,636],[165,688],[218,686],[248,644],[247,589]],54,52,rubber,7);
        duct([[405,515],[359,594],[304,639],[287,725]],33,49);
        tube([[247,343],[279,303],[337,311],[394,460],[397,611],[416,656]],14,43,ink);
        tube([[271,598],[344,566],[392,517],[418,449]],11,40,0x998d6d);
        can(602,755,108,104,99,ivory,metal);
        const a=527,v=396,r=165;
        disc(a,v,r,55,ink);disc(a,v,r-6,49,rubber);disc(a,v,133,43,ink);
        disc(a,v,112,38,alloy);disc(a,v,103,36,metal);disc(a,v,76,33,alloy);
        disc(a,v,44,31,steel);disc(a,v,30,28,ink);
        for(let i=0;i<16;i++){
          const p=i*PI/8;
          disc(a+77*sin(p),v+77*cos(p),9,28,ink);
        }
        for(let i=0;i<5;i++){
          const p=i*2*PI/5+.252;
          bolt(a+40*sin(p),v+40*cos(p),24);
        }
        tube([[a,v],[430,539],[403,603]],21,17,graphite);
        tube([[a,v],[613,492],[644,586]],21,17,graphite);
        disc(a,v,19,15,steel);bolt(a,v,10);
      }else if(uaz){
        // Oil-bath air cleaner and the oval rocker breather on the 451.
        for(let j=0;j<4;j++)tube([[341,326+j*84],[284,337+j*80],[250,450]],31,105,metal);
        duct([[205,349],[272,283],[333,320],[349,346]],24,55);
        shape([[170,294],[219,302],[259,396],[257,521],[224,560],[163,555],[136,520],[147,371]],77,0x313b40);
        shape([[150,347],[182,306],[230,314],[265,440],[265,498],[241,540],[208,557],[153,545],[124,500]],58,0x252b30,9);
        disc(196,485,72,54,0x2a3239);disc(196,485,14,39,steel);
        for(let j=0;j<5;j++){
          const a=j*PI*2/5;
          tube([[196,485],[196+62*cos(a),485+62*sin(a)]],7,37,0x41494b);
        }
        bolt(196,485,28);
        for(const dir of [-1,1])tube([[193,490],[198+dir*33,421],[192+dir*22,347]],7,34,steel);
        tube([[194,333],[109,301],[78,248]],20,72,ink);disc(80,248,21,53,steel);disc(80,248,14,46,rubber);
        duct([[283,633],[208,652],[190,774],[269,822]],36,68,0x465052);
        block(367,818,405,86,73,0x323635);
        plate(367,810,395,59,59,0x525853,true);
        for(const x of [184,235,328,464,510,551])bolt(x,815,41);
        block(367,809,86,11,49,0x30362b);
        tube([[109,408],[93,453],[97,502],[118,583],[114,652],[169,694],[192,744]],7,62,0x91816b);
        for(const y of [453,544,605])block(104,y,17,11,48,steel);
        tube([[273,293],[279,232],[314,220],[365,237],[418,297],[428,345]],14,67,rubber);disc(279,807,25,45,steel);disc(279,807,19,42,metal);
        tube([[169,758],[163,648],[96,562],[101,379]],9,89,metal);
      }else if(van){
        disc(133,447,69,80,ink);disc(133,447,63,74,rubber);
        ribs(133,436,109,104,69,graphite,8,true);
        duct([[134,471],[133,608],[156,645],[213,623],[250,571],[260,464]],57,56,rubber,8);
        for(let j=0;j<4;j++)tube([[331,278+j*58],[293,275+j*58],[253,288+j*58]],31,68,alloy);
        plate(254,377,99,267,57,0x777f83);
        block(259,383,72,221,52,0x777f82);ribs(262,410,46,74,45,steel,5,true);
        tube([[198,342],[196,281],[220,244],[295,212],[373,216],[401,268],[399,434],[424,509],[462,585],[507,644]],15,50,graphite);
        tube([[190,496],[194,562],[213,604],[295,613],[359,599],[418,651],[485,697]],13,69,rubber);
        tube([[503,279],[485,322],[485,477],[453,598],[410,694],[371,718],[230,705],[208,680],[199,610]],11,39,0x3a6562);
        for(const [x,y] of [[503,279],[199,610],[453,598]]){
          disc(x,y,12,28,metal);bolt(x,y,22);
        }
        plate(370,778,502,79,76,graphite,true);ribs(370,776,423,54,64,steel,28);
        tube([[83,209],[109,166],[344,170],[503,188],[549,247]],19,56,ink);
      }else if(six){
        ribs(x,y,55,371,63,steel,5,false,4);
        tube([[289,294],[351,309],[389,368],[412,431]],20,58,rubber);
        shape([[383,306],[487,304],[527,363],[546,560],[501,671],[406,689],[356,620],[342,415]],79,rubber);
        for(const v of [405,542]){
          disc(449,v,99,67,graphite);disc(449,v,93,62,rubber);disc(449,v,58,60,0x303536);
        }
        block(447,476,177,136,59,rubber);
        for(const v of [374,468,574]){
          block(360,v,9,25,48,alloy);block(540,v,9,25,48,alloy);
        }
        tube([[342,494],[408,494],[457,528],[456,583]],16,39,rubber);
        block(462,591,68,48,38,0xc68e39);mark('M 103',462,590,14,32,'#27211f');
        block(310,673,125,85,46,ink);ribs(315,677,78,52,38,rubber,5);
        duct([[453,638],[520,709],[562,769],[559,864]],78,49,rubber,7);
        can(112,693,93,145,88,ivory,0x736655);
        for(const s of [-1,1]){
          tube([[48,364+9*s],[154,339+9*s],[261,235+9*s],[478,235+9*s],[577,347+9*s],[683,363+9*s]],14,52+s,s>0?graphite:ink);
        }
      }
      return;
    }

    if(n===1||n===2){
      can(101,417,84,142,91,0xd3d7b7,0x586851);
      air(448,652,119,184);
      duct([[449,556],[440,396],[418,333],[354,309]],52,61,rubber,10);
      plate(262,542,220,296,117,metal,true);
      if(n===1){
        for(let i=0;i<4;i++){
          const u=207+i*43;
          tube([[u,482],[u-4,395],[u+5,336]],32,85,0x888d8a);
          const a=i%2*12;
          const lead=i<2?[[u,579],[u+4,609],[222+a,660],[227+a,696],[259,753-a],[320,777-a],[355,760-a]]:
            [[u,579],[u,612],[319+a,639],[328+a,672],[350+a,709]];
          tube(lead,11,51,0x38332e);
          if(i===0)block(232,681,29,9,43,metal);
          if(i===2)block(329,658,29,9,43,metal);
          disc(u,579,13,44,ink);
        }
        plate(268,337,161,104,68,0x727779,true);ribs(267,337,129,80,60,0x505659,7);
        block(268,317,143,15,53,metal);block(269,351,144,15,53,metal);
        plate(265,509,197,111,65,0x8a867b,true);ribs(255,509,145,63,60,metal,3,true);
        oil(336,512,42);
        block(369,723,74,103,78,rubber);ribs(359,728,45,85,42,graphite,4,true);
        tube([[441,254],[371,238],[294,238],[237,260],[212,342]],16,44,graphite);
        disc(212,342,14,35,steel);bolt(212,342,29);
        for(let j=0;j<4;j++){
          block(207+43*j,407,33,12,59,rubber);
          block(207+43*j,409,24,5,54,metal);
        }
        plate(245,214,113,33,86,ink,true);mark('ВАЗ  2111',245,214,13,77);
        tube([[454,262],[391,253],[363,287],[330,350],[350,436],[381,546]],9,37,0x716657);
        disc(381,546,9,28,graphite);bolt(381,546,21);
      }else{
        shape([[160,296],[366,299],[385,317],[392,693],[375,727],[298,727],[282,669],[253,669],[236,727],[143,727],[129,695],[142,329]],56,0x3b4142,12);
        shape([[171,315],[363,317],[370,446],[267,450],[210,395],[170,396]],45,0x343939);
        for(const u of [208,323])disc(u,608,10,43,ink);
        oil(351,507,37,steel);
        mark('16 VALVE',238,519,24,47,'#697172','900');
        mark('16 VALVE',238,516,24,42,'#101215','900');
        disc(281,369,26,34,ink);disc(281,369,23,30,graphite);
        tube([[277,354],[265,380],[287,380],[294,364],[277,354]],5,25,steel);
        tube([[190,267],[248,226],[315,249],[389,212],[459,257]],14,72,graphite);
      }
      return;
    }
    if(n===4||n===6){
      const rx=n===6;
      tube([[462,215],[413,286],[367,453],[404,650],[488,745]],23,123,graphite);
      can(585,201,65,83,96,ivory);can(102,334,53,65,85,ivory,blue);
      if(rx){
        air(530,349,121,143,87);
        shape([[198,295],[344,255],[407,277],[423,331],[421,660],[392,697],[188,698],[152,607],[147,413]],61,0x383b41,15);
        shape([[228,285],[285,267],[263,470],[265,686],[205,681],[195,461]],42,0xbebfbd,7);
        shape([[354,273],[399,285],[423,419],[421,656],[375,692],[373,442]],43,0xbebfbd,7);
        shape([[282,269],[355,269],[372,454],[373,686],[266,686],[265,462]],47,0x282b2e);
        ribs(319,318,56,55,37,metal,5,true);
        disc(320,520,34,39,alloy);disc(320,520,30,34,ink);
        tube([[331,501],[307,533],[336,533]],7,27,alloy);
        duct([[451,330],[455,467],[445,628],[484,717]],56,94);
        shape([[452,608],[510,609],[542,652],[538,720],[513,741],[444,735],[427,672]],56,graphite);
        oil(173,634,46);
        tube([[142,226],[86,411],[82,583],[153,685],[263,744],[377,795]],16,59,steel);
      }else{
        plate(281,514,310,318,109,0x777e80,true);
        shape([[125,269],[159,264],[414,264],[446,267],[460,275],[467,293],[476,368],[473,400],
          [454,406],[415,409],[393,416],[377,430],[342,434],[332,425],[325,407],[306,397],[279,396],[260,405],
          [251,426],[241,436],[213,437],[206,428],[165,425],[152,434],[115,432],[102,420],[102,391],[112,287]],58,0x47494b,8);
        shape([[219,268],[366,268],[359,316],[341,363],[315,387],[285,391],[260,379],[231,341]],47,0x36383a);
        disc(166,372,33,46,graphite);oil(166,379,33);
        disc(292,310,26,40,metal);disc(292,310,23,36,rubber);emblem(292,310,28);
        air(555,710,144,159,78);
        duct([[503,683],[433,671],[413,576],[405,491]],49,65,rubber,6);
        for(let j=0;j<4;j++){
          const x=185+55*j;
          tube([[x,562],[x+12,623],[x+22,698],[x+28,767]],36,94,graphite);
          block(x,539,29,61,77,ink);bolt(x,565,66);
        }
        plate(282,629,220,49,67,ink,true);ribs(282,629,158,32,58,graphite,2,true);
        tube([[138,491],[215,528],[320,553],[381,491],[468,506],[462,585]],15,46,graphite);
        tube([[112,329],[110,475],[147,661],[257,736],[434,729]],13,57,metal);
        for(const [x,y] of [[534,634],[434,729],[467,745],[638,593],[182,447],[448,443]]){
          disc(x,y,12,39,graphite);bolt(x,y,32);
        }
      }
      const x=rx?238:287,y=rx?716:497;
      disc(x,y,14,42,cap);disc(x,y,7,36,ink);
      shape([[35,759],[112,808],[309,805],[380,849],[452,848],[547,805],[624,805],[702,742],[704,894],[42,895]],64,rubber,7);
      for(const u of [210,528])ribs(u,853,111,36,57,ink,12);
      return;
    }
    if(n===5){
      can(149,240,77,96,81,ivory);can(104,700,68,80,93,0xb2ae8d);
      air(125,466,140,241,77);
      duct([[183,479],[260,522],[271,582]],62,55,rubber,8);
      plate(196,596,114,89,48,rubber);
      shape([[265,190],[475,190],[516,251],[523,616],[484,659],[286,659],[238,592],[243,260]],55,0xb7b8b4,14);
      shape([[305,207],[437,207],[428,449],[399,502],[332,502],[311,448]],41,0xa7a9a8,10);
      for(const d of [-1,1]){
        for(let j=0;j<4;j++){
          const x=370+87*d,y=255+56*j;
          tube([[x-17*d,y],[x+30*d,y+5]],30,35,0xa0a2a1);
          tube([[x-18*d,y-8],[x+30*d,y-3]],5,28,0xd8d9d7);
        }
        tube([[369+54*d,251],[369+50*d,433],[369+39*d,486]],15,32,alloy);
      }
      mark('V8',370,445,34,34,'#1e2224','900');
      disc(370,550,26,42,rubber);emblem(370,550,28);
      block(373,846,582,49,61,rubber);
      plate(463,848,83,39,51,0x34765d);mark('A/C',463,848,16,42);
      return;
    }
    if(n===10){
      can(150,246,143,97,79,0xc69d8d);
      for(const d of [-1,1]){
        const ax=370+d*139;
        tube([[370,148],[ax,206],[370+d*290,326]],23,49,ink);
        tube([[370,146],[ax,204],[370+d*290,324]],5,39,steel);
        duct([[ax,599],[ax,736],[ax,783],[370+d*62,804]],67,67,rubber,8);
        duct([[ax,604],[ax,452],[ax-53*d,330]],58,74,ink);
        duct([[ax+93*d,736],[ax+76*d,616],[ax+75*d,409],[ax+28*d,303]],38,91,ink);
        const x=370+d*56;
        disc(x,557,42,82,metal);
        duct([[x,559],[x,684],[ax,735]],55,63,ink);
        for(let j=0;j<3;j++){
          const u=370+d*90,y=259+65*j;
          tube([[u,y],[u+43*d,y+33],[u+50*d,y+58]],25,34,alloy);
          tube([[u,y-5],[u+43*d,y+28]],6,25,0xe2e3dc);
        }
      }
      shape([[244,190],[494,190],[531,242],[483,447],[447,541],[291,541],[256,459],[209,253]],58,rubber,13);
      shape([[298,200],[443,200],[423,349],[402,394],[336,395],[317,344]],49,graphite,10);
      shape([[310,351],[433,351],[414,389],[327,389]],40,0xb81d25,2);
      mark('V6  BI-TURBO',370,368,12,31);
      shape([[369,421],[405,487],[334,487]],41,alloy,3);
      for(const [x,y] of [[370,449],[359,465],[380,465]])disc(x,y,12,32,0x1d795f);
      tube([[368,461],[370,475],[382,483]],5,27,0x1d795f);
      block(372,823,332,95,61,rubber);oil(210,490,42);
      return;
    }
    // Low-voltage service shelf and luggage well for the fictional EV.
    shape([[133,269],[591,269],[665,381],[668,800],[595,912],[157,912],[77,801],[77,388]],112,rubber,14);
    plate(337,372,377,143,85,graphite,true);ribs(337,358,306,74,73,steel,24);
    for(const x of [194,462]){
      const dir=x<300?-1:1,side=dir<0?110:618;
      const y=dir>0?219:207;
      tube([[x,291],[x,265],[x+dir*26,253],[side-dir*14,253],[side,236],[side,y]],16,55,0xe96b16);
      tube([[x-17*dir,291],[x-17*dir,252],[x+dir*14,231],[side-dir*24,231],[side-dir*24,y]],11,55,0xf88323);
      plate(side-dir*11,y,65,54,63,rubber,true);
      for(const u of [side,side-dir*23]){
        block(u,y+9,17,29,47,ink);block(u,y+11,12,8,40,0xef721b);
      }
      block(side-dir*47,243,13,37,44,graphite);bolt(side-dir*47,242,37);
      block(x,297,55,41,59,ink);block(x,299,41,12,49,0xef6c16);
    }
    block(337,377,179,80,63,ink);mark('⚡   HV',337,378,26,52,'#edbd48');
    shape([[173,472],[501,472],[578,548],[598,797],[550,852],[162,852],[128,791],[127,563]],87,graphite,10);
    shape([[182,490],[492,490],[558,569],[579,785],[534,835],[175,835],[145,782],[146,571]],79,ink,11);
    ribs(354,677,320,229,70,0x24272b,10,false,10);
    for(let j=0;j<3;j++){
      const path=[];
      for(let i=0;i<=22;i++){
        const a=i*PI/11;
        path.push([271+78*cos(a)+7*j,675+111*sin(a)-12*j]);
      }
      tube(path,13,66-6*j,j===0?0x965e21:0xe6a42b);
    }
    tube([[326,576],[382,564],[406,594],[401,707]],17,44,0xe6a42b);
    block(402,738,45,103,35,0xc1c7ca);block(402,784,47,47,29,rubber);
    block(402,721,24,46,28,graphite);block(403,712,14,9,23,0x4aaba3);
    // Insulated charge leads terminate at separate bulkhead plugs. The
    // 12 V shelf remains isolated, with a loom and strain relief of its own.
    tube([[425,198],[386,223],[321,224],[276,203]],11,68,ink);
    for(const u of [308,377])block(u,223,10,19,62,steel);
    plate(599,344,107,114,83,ink,true);
    ribs(596,336,76,65,77,steel,9,true);
    for(const u of [568,619]){
      block(u,391,28,34,68,graphite);
      tube([[u,391],[u,420],[u+7,441],[u+7,491]],14,60,rubber);
    }
    tube([[514,340],[532,350],[543,369],[553,380],[580,380]],17,72,steel);
    tube([[605,521],[622,542],[654,537],[662,493],[660,319],[635,294]],15,75,rubber);
    block(658,444,23,10,67,metal);block(658,359,23,10,67,metal);
    plate(608,482,129,76,87,graphite,true);
    block(608,513,103,12,54,steel);bolt(556,513,41);bolt(660,513,41);
    // Hold-downs on the recessed luggage tray. The charging pistol docks
    // against two clips, with its pins kept behind the protective cap.
    for(const d of [-1,1]){
      const x=370+d*281;
      block(x,663,17,318,71,steel);
      for(const y of [578,806]){
        plate(x,y,37,49,63,ink,true);
        block(x,y,27,10,50,alloy);
      }
    }
    plate(407,708,93,203,65,graphite,true);
    block(408,710,68,185,60,ink);
    for(const y of [718,767]){
      block(401,y,77,12,20,0x565b5d);
      for(const u of [368,435])bolt(u,y,12);
    }
    block(403,712,14,9,13,0x4aaba3);
    for(const x of [196,346]){
      plate(x,663,58,47,38,rubber,true);
      block(x,663,37,29,31,steel);block(x,663,18,22,29,ink);
      block(x,663,10,14,25,0xc67726);
    }
    plate(496,684,66,213,64,0x32383b,true);
    for(const y of [631,736]){
      disc(495,y,28,54,ink);disc(495,y,22,45,steel);
      for(const x of [487,502])for(const v of [y-7,y+7])disc(x,v,4,33,ink);
    }
    block(496,684,52,29,43,ink);mark('AC',496,684,14,37);
    for(const d of [-1,1]){
      const x=370+167*d;
      tube([[x,814],[x+23*d,855],[x+49*d,855],[x+58*d,821]],11,42,steel);
      for(const u of [x,x+58*d])disc(u,815,11,36,ink);
      block(x+34*d,849,42,20,33,graphite);
    }
  }
};
// Hinged front service panel. Cut the actual coachwork once, never the shared atlas.
window.KubachiHood=function(T,shell,n,paint,L,W,H,bodyMeshes){
  const ev=n===11,half=L*.5,layout=window.KubachiEngineLayout(n,paint);
  const x0=half-[1.072,1.154,1.225,1.052,1.06,.99,1.39,1.198,.828,1.01,1.3075,1.152][n];
  const y0=[.945,.911,.953,1.084,.999,1.205,1.11,1.278,1.274,.978,.93,.763][n];
  const endY=[.849,.741,.76,.975,.87,1.14,.926,1.174,1.047,.858,.704,.523][n];
  const D=half-(n===0?.218:n===3?.168:n===1?.214:n===9?.176:ev?.174:.135)-x0,B=n===7?.71:n===0||n===3?.596:n===1?.561:W*(n>=10?.268:.32);
  const planes=[[0,x0,1],[0,x0+D,-1],[1,endY-.145,1]];
  planes.push([2,-B,1],[2,B,-1]);
  const cuts=[],owned=[],clamp=x=>Math.max(0,Math.min(1,x));
  let pivot,engine,links,stiffener,phase=0,last=-1,strike=.5;
  function make(parent,g,m){
    const mesh=new T.Mesh(g,m);mesh.receiveShadow=mesh.castShadow=true;parent.add(mesh);owned.push(g);return mesh;
  }
  function cut(mesh){
    const orig=mesh.geometry,attrs=orig.attributes,xyz=attrs.position.array,idx=orig.index.array;
    const N=attrs.position.count,extra=[],moving=[],rest=[],base=new T.BufferGeometry();
    function coord(i,k){return i<N?xyz[3*i+k]:extra[i-N].position[k]}
    function mix(i,j,t){
      const v={};
      for(const [key,a] of Object.entries(attrs)){
        const size=a.itemSize,u=v[key]=[];
        for(let k=0;k<size;k++){
          const s=i<N?a.array[size*i+k]:extra[i-N][key][k],e=j<N?a.array[size*j+k]:extra[j-N][key][k];
          u[k]=s+(e-s)*t;
        }
      }
      return extra.push(v)+N-1;
    }
    // Split long triangles so even a low-poly bonnet takes a folded crease.
    function tri(i,j,k,depth=0){
      if(depth<5){
        const far=(i,j)=>Math.abs(coord(i,2)-coord(j,2))>.093||Math.abs(coord(i,0)-coord(j,0))>.067;
        if(far(i,j)||far(j,k)||far(k,i)){
          const a=mix(i,j,.5),b=mix(j,k,.5),c=mix(k,i,.5);
          tri(i,a,c,depth+1);tri(a,j,b,depth+1);tri(c,b,k,depth+1);tri(a,b,c,depth+1);return;
        }
      }
      moving.push(i,j,k);
    }
    const groups=orig.groups.length?orig.groups:[{start:0,count:idx.length,materialIndex:0}];
    for(const group of groups){
      const start=rest.length;
      outer:for(let it=group.start;it<group.start+group.count;it+=3){
        const i=idx[it],j=idx[it+1],k=idx[it+2];
        // The older VAZ models and the 469 have separate lids above fixed wings and radiators.
        if([0,1,2,3,6,7,8,10,11].includes(n)){
          (attrs.coach.array[i]===30||attrs.coach.array[i]===36?moving:rest).push(i,j,k);continue;
        }
        if(group.materialIndex===1||attrs.coach?.array[i]>=6){rest.push(i,j,k);continue}
        for(let a=0;a<planes.length;a++){
          const f=planes[a],c=f[0],v=f[1],s=f[2];
          if((xyz[3*i+c]-v)*s<0&&(xyz[3*j+c]-v)*s<0&&(xyz[3*k+c]-v)*s<0){
            rest.push(i,j,k);continue outer;
          }
        }
        let poly=[i,j,k];
        for(const [c,v,s] of planes){
          const keep=[],outside=[];
          let prev=poly[poly.length-1],d=(coord(prev,c)-v)*s;
          for(const u of poly){
            const e=(coord(u,c)-v)*s;
            if(d*e<0){
              const b=mix(prev,u,d/(d-e));keep.push(b);outside.push(b);
            }
            if(e>=0)keep.push(u);
            if(e<=0)outside.push(u);
            d=e;prev=u;
          }
          if(outside.length>=3&&outside.some(id=>(coord(id,c)-v)*s<0))
            for(let b=2;b<outside.length;b++)rest.push(outside[0],outside[b-1],outside[b]);
          if(keep.length<3)continue outer;
          poly=keep;
        }
        for(let a=2;a<poly.length;a++)tri(poly[0],poly[a-1],poly[a]);
      }
      if(orig.groups.length)base.addGroup(start,rest.length-start,group.materialIndex);
    }
    if(!moving.length)return;
    const panel=new T.BufferGeometry(),unique=Array.from(new Set(moving)),map=new Map(unique.map((v,i)=>[v,i]));
    for(const [key,a] of Object.entries(attrs)){
      const s=a.itemSize,C=a.array.constructor,b=new C((N+extra.length)*s),v=new C(unique.length*s);
      b.set(a.array);
      for(let j=0;j<extra.length;j++)b.set(extra[j][key],(N+j)*s);
      unique.forEach((id,k)=>{for(let j=0;j<s;j++)v[k*s+j]=b[id*s+j]});
      base.setAttribute(key,new T.BufferAttribute(b,s,a.normalized));
      panel.setAttribute(key,new T.BufferAttribute(v,s,a.normalized));
    }
    base.setIndex(rest);panel.setIndex(moving.map(v=>map.get(v)));
    owned.push(base);
    const surface=make(pivot,panel,Array.isArray(mesh.material)?mesh.material[0]:mesh.material);
    surface.position.set(-x0,-y0,0);
    const underside=new T.BufferGeometry();
    underside.setAttribute('position',panel.attributes.position);
    underside.setIndex(panel.index);underside.setAttribute('normal',panel.attributes.normal);
    const inner=new T.MeshPhongMaterial({color:0x282b2e,side:T.DoubleSide,shininess:12});owned.push(inner);
    const liner=make(pivot,underside,inner);
    liner.position.set(-x0,-y0-.012,0);
    cuts.push({mesh,orig,base,panel,underside,points:panel.attributes.position.array.slice()});
  }
  function warp(d,t,w){
    t=clamp(t);
    const off=w-(strike-.5)*2;
    const line=t-.63+.16*w+.062*Math.sin(w*7),ridge=Math.exp(-line*line*75);
    const force=d*t*(n===7?.18+.82*Math.exp(-3*off*off):1-.32*Math.min(1,off*off));
    const dent=force*(.189*ridge+.062*t+.039*Math.sin(9*w+t*12))*(1-.3*w*w);
    const fold=.128*force*t*(1-.25*w*w);
    return [fold,dent,-.025*w*force*t];
  }
  function deform(d){
    for(const {panel,underside,points:q} of [...cuts,stiffener]){
      const attr=panel.attributes.position;
      for(let i=0;i<q.length;i+=3){
        const x=q[i],y=q[i+1],z=q[i+2];
        if(!underside){
          const [fold,dent,skew]=warp(d,x,2*z);
          attr.setXYZ(i/3,x-fold/D,y+dent+(endY-y0)*fold/D,z+skew/(2*B));
        }else{
          const [fold,dent,skew]=warp(d,(x-x0)/D,z/B);
          attr.setXYZ(i/3,x-fold,y+dent,z+skew);
        }
      }
      attr.needsUpdate=true;
      if(panel.attributes.normal.normalized)panel.deleteAttribute('normal');
      panel.computeVertexNormals();
      underside?.setAttribute('normal',panel.attributes.normal);
      panel.computeBoundingSphere();underside?.computeBoundingSphere();
    }
  }

  function batch(parent,build){
    const cube=new T.BoxGeometry(),small=new T.CylinderGeometry(1,1,1,7),pipe=new T.CylinderGeometry(1,1,1,12),rim=new T.CylinderGeometry(1,1,1,38);
    const pos=[],norm=[],tint=[],ind=[],v=new T.Vector3(),c=new T.Color(),labels=[];
    const obj=new T.Object3D(),mat=new T.Matrix3();
    function add(shape,col,x,y,z,w,h,d,a=0,b=0,r=0){
      obj.position.set(x,y,z);obj.rotation.set(a,b,r);obj.scale.set(w,h,d);obj.updateMatrix();
      const offset=pos.length/3,{position,normal}=shape.attributes;
      mat.getNormalMatrix(obj.matrix);c.setHex(col);
      for(let j=0;j<position.count;j++){
        v.fromBufferAttribute(position,j).applyMatrix4(obj.matrix);
        pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(normal,j).applyNormalMatrix(mat);
        norm.push(v.x,v.y,v.z);
        // Baked contact darkening at the foot of castings.
        const ao=shape===cube?.68+.32*(position.getY(j)+.5):1;
        tint.push(c.r*ao,c.g*ao,c.b*ao);
      }
      for(const j of shape.index.array)ind.push(offset+j);
    }
    const box=(...p)=>add(cube,...p);
    function cyl(col,x,y,z,r,h,d,...rot){add(r<.017?small:r>.052?rim:pipe,col,x,y,z,r,h,d,...rot)}
    function rod(col,x,y,z,X,Y,Z,r){
      const dx=X-x,dy=Y-y,dz=Z-z;
      const length=Math.hypot(dx,dy,dz),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy,dz).normalize());
      const a=new T.Euler().setFromQuaternion(q);
      cyl(col,(x+X)/2,(y+Y)/2,(z+Z)/2,r,length,r,a.x,a.y,a.z);
    }
    // The short van nose slopes steeply. Allocate the centre two thirds
    // to the castings and shorten the edges above the rad and the cowl.
    const X=y=>n!==8?(y-82)/882:
      y<205?(y-82)*.00063:y>735?.837+(y-735)*.00071:.07749+(y-205)*.001433;
    const Z=x=>.5-x/740;
    function shape(points,z,col,b=6,h=49){
      // Pressed cover, sloping shoulder and shaded skirt. Segment normals
      // retain the mould line across the irregular cast aluminium housings.
      const N=points.length,base=pos.length/3;
      if(points.reduce((a,p,i)=>{const q=points[(i+1)%N];return a+p[0]*q[1]-p[1]*q[0]},0)<0)
        points=points.slice().reverse();
      const u=points.reduce((s,p)=>s+p[0]/N,0),w=points.reduce((s,p)=>s+p[1]/N,0);
      const inner=points.map(([x,y])=>{
        const len=Math.hypot(x-u,y-w)||1;
        return [x+(u-x)*b/len,y+(w-y)*b/len];
      });
      c.setHex(col);
      function put([x,y],d,nx,ny,nz,k){
        pos.push(X(y),-d*.001,Z(x));norm.push(nx,ny,nz);tint.push(c.r*k,c.g*k,c.b*k);
      }
      for(const p of inner)put(p,z,0,1,0,1);
      const contour=inner.map(([x,y])=>new T.Vector2(x,y));
      for(const [i,j,k] of T.ShapeUtils.triangulateShape(contour,[]))ind.push(base+i,base+k,base+j);
      for(let j=0;j<N;j++){
        const i=(j+1)%N,a=points[j],d=points[i],dx=d[0]-a[0],dy=d[1]-a[1],k=Math.max(.01,Math.hypot(dx,dy));
        const nx=-dx/k,nz=-dy/k;
        for(let t=0;t<2;t++){
          const s=pos.length/3,A=t?points:inner,dp=t?z+b:z,db=t?z+h:z+b;
          const vert=(p,depth,ao)=>put(p,depth,nx*(t?1:.707),t?0:.707,nz*(t?1:.707),ao);
          vert(A[j],dp,1);vert(A[i],dp,1);vert(d,db,t?.39:.95);vert(a,db,t?.39:.95);
          ind.push(s,s+1,s+2,s,s+2,s+3);
        }
      }
    }
    function mark(words,x,y,size,z=28,color='#dfdfda',style=''){
      const w=words.length*size*.64,h=size*1.22,id=pos.length/3;
      if(labels.length>=7)return;
      labels.push({words,id,color,style});
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        pos.push(X(y+h*j/2),-z*.001,Z(x+w*i/2));norm.push(0,1,0);tint.push(1,1,1);
      }
      ind.push(id,id+2,id+1,id,id+3,id+2);
    }
    build(box,shape,cyl,rod,mark,X,Z);
    const g=new T.BufferGeometry();
    for(const [name,a] of [['position',pos],['normal',norm],['color',tint]])g.setAttribute(name,new T.Float32BufferAttribute(a,3));
    g.setIndex(ind);
    const m=new T.MeshPhongMaterial({vertexColors:true,shininess:29,specular:0x353636});
    if(labels.length){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
      const ctx=canvas.getContext('2d'),uv=new Float32Array(pos.length*2/3);
      ctx.fillStyle='#ffffff';ctx.fillRect(0,222,256,34);uv.fill(.025);
      ctx.textAlign='center';ctx.textBaseline='middle';
      labels.forEach(({words,id,color,style},i)=>{
        ctx.font=(style||'bold')+' 27px Arial';ctx.fillStyle=color;
        const w=Math.min(248,Math.max(30,words.length*17));
        ctx.fillText(words,128,16+i*31,w);
        let u=id*2;
        for(const [s,t] of [[-1,0],[1,0],[1,1],[-1,1]]){
          uv[u++]=.5+s*w/512;uv[u++]=1-(1+i*31+30*t)/256;
        }
      });
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
      m.map=new T.CanvasTexture(canvas);m.alphaTest=.4;owned.push(m.map);
    }
    owned.push(m);return make(parent,g,m);
  }
  function init(){
    pivot=new T.Group();pivot.position.set(x0,y0,0);shell.add(pivot);
    for(const mesh of bodyMeshes)cut(mesh);

    const steel=0xa5abb0,steel2=0x575d61,dark=0x191d21,black=0x0b0d10;
    function mount(group,x,y,z){
      group.position.set(x,y,z);group.updateMatrix();
      // The inset engine bay stops behind the upright 469 grille and lamp cups.
      const inset=n===7&&group===engine;
      const depth=group===engine&&n===3?D-.095:D;
      group.matrix.multiply(new T.Matrix4().set(inset?.927:depth,0,0,0,endY-y0,1,0,0,0,0,inset?1.216:2*B,0,0,0,0,1));
      group.matrixAutoUpdate=false;
    }
    engine=batch(shell,(box,shape,cyl,rod,mark,X,Z)=>{
      box(black,.5,-.276,0,1.02,.119,1.04);
      for(const d of [-1,1])box(0x21252a,.5,-.17,d*.491,1.04,.278,.071);
      for(const t of [0,1])box(0x191d20,t,-.166,0,.071,.256,1.025);
      function block(x,y,w,h,z,c){
        if(Math.min(w,h)>46){
          const u=x-w/2,v=y-h/2,a=Math.min(10,w*.12,h*.12);
          shape([[u+a,v],[u+w-a,v],[u+w,v+a],[u+w,v+h-a],[u+w-a,v+h],[u+a,v+h],[u,v+h-a],[u,v+a]],z,c,3);
        }else box(c,X(y),-z*.001-.018,Z(x),X(y+h/2)-X(y-h/2),.036,w/740);
      }
      function disc(x,y,r,z,c){
        const tyre=n===3&&Math.hypot(x-527,y-396)<115&&z<=55;
        const extent=tyre?1.58:n===8?r>55?2.28:1.83:1.14;
        if(tyre)y=411+(y-396)*1.58;
        cyl(c,X(y),-z*.001-.022,Z(x),r*extent/882,.044,r/740);
      }
      function tube(path,w,z,c){
        const r=w/1540,depth=-z*.001-r;
        if(n===3&&z===17)path=path.map(([x,y])=>[x,411+(y-396)*1.47]);
        for(let i=1;i<path.length;i++){
          const [x,y]=path[i-1],[u,v]=path[i];
          rod(c,X(y),depth,Z(x),X(v),depth,Z(u),r);
          if(i<path.length-1&&w>17)cyl(c,X(v),depth,Z(u),r,r*1.25,r);
        }
      }
      window.KubachiEngineParts(n,layout,{block,disc,tube,shape,mark});
    });
    mount(engine,x0,y0,0);
    const ribs=batch(pivot,(box,ball,cyl,rod)=>{
      for(const d of [-1,1]){
        box(dark,.5,-.043,d*.429,.92,.032,.039);
        if(n===7||n===8||n===0||n===3){
          box(steel2,.49,-.05,.255*d,.872,.033,.023);
          box(dark,.51,-.064,.2*d,.04,.026,.4);
          continue;
        }
        rod(steel2,.101,-.065,.4*d,.775,-.062,.088*d,.023);
        rod(dark,.089,-.063,.025*d,.707,-.058,.374*d,.02);
        box(steel2,.069,-.062,.388*d,.114,.031,.046);
        box(dark,.775,-.046,.213*d,.046,.041,.399);
        cyl(steel,.077,-.081,.388*d,.013,.008,.013);
        rod(steel,.91,-.038,.036*d,.91,-.084,.036*d,.008);
      }
      rod(steel,.91,-.084,-.036,.91,-.084,.036,.008);
      box(0xb7b39e,.625,-.061,.348,.112,.011,.05);
    });
    mount(ribs,0,n===7?-.033:0,0);
    stiffener={panel:ribs.geometry,points:ribs.geometry.attributes.position.array.slice()};
    const cylinder=new T.CylinderGeometry(.008,.008,1,8),metal=new T.MeshPhongMaterial({color:0x94999f});
    owned.push(metal);
    links=[-1,1].map(d=>({rod:make(shell,cylinder,metal),a:new T.Vector3(layout.front?.82:.23,-.071,d*.444).applyMatrix4(engine.matrix),
      b:new T.Vector3(layout.front?.37:.553,-.051,d*.428).applyMatrix4(ribs.matrix)}));
  }
  const up=new T.Vector3(0,1,0),tip=new T.Vector3();
  function update(p,dt){
    const d=clamp(p.damage?.front||0);
    if(!pivot){
      if(!d&&!p.hood)return;
      init();
    }
    for(const c of cuts)c.mesh.geometry=c.base;
    const fx=p.damage?.fx??.5;
    if(last!==d||strike!==fx){
      strike=fx;
      if(last>0||d>0)deform(d);
      last=d;
    }
    const next=clamp(phase+(p.hood?1:-1)*(dt||0)*1.31);
    if(!next&&!d){dispose();return}
    if(next===phase&&phase===1)return;
    phase=next;
    const t=phase*phase*(3-2*phase);
    pivot.rotation.z=(layout.front?-1:1)*(t*layout.angle+(d>.15?.015:0));
    if(layout.front){
      // On the two original Lada shells the service lid pivots at the grille.
      tip.set(D,endY-y0,0).applyQuaternion(pivot.quaternion);
      pivot.position.set(x0+D-tip.x,endY-tip.y,0);
    }
    engine.visible=phase>0||d>.1;
    for(const {rod,a,b} of links){
      rod.visible=phase>.06;
      if(!rod.visible)continue;
      tip.copy(b).applyQuaternion(pivot.quaternion).add(pivot.position);
      rod.position.lerpVectors(a,tip,.5);
      rod.scale.y=tip.distanceTo(a);
      rod.quaternion.setFromUnitVectors(up,tip.sub(a).normalize());
    }
  }
  function dispose(){
    if(!pivot)return;
    for(const c of cuts)if(c.mesh.geometry===c.base)c.mesh.geometry=c.orig;
    shell.remove(pivot,engine,...links.map(x=>x.rod));
    for(const g of new Set(owned))g.dispose();
    cuts.length=owned.length=0;pivot=engine=links=stiffener=null;last=-1;phase=0;
  }
  return {update,dispose};
};
