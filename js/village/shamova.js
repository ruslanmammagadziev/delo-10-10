// The hillside above Yusupa Shamova Street. All plan coordinates are metres
// east/south of the bazaar, from atlas.kz (© OpenStreetMap contributors).
// 460 contains the supplied pin 42.083571, 47.596505. The other assignments
// are sight-line matches from the ridge. Hidden elevations are estimates.
window.KubachiShamova=(()=>{
  const plans={
    54:[[-119.565,246.509],[-120.591,259.06],[-91.806,262.837],[-91.07,250.885]],
    57:[[-178.176,198.013],[-184.34,207.155],[-167.172,217.985],[-161.141,208.976]],
    61:[[-338.548,293.238],[-332.615,303.501],[-322.108,296.093],[-327.072,285.307]],
    430:[[-349.287,268.946],[-343.231,275.655],[-356.014,286.04],[-362.401,279.342]],
    431:[[-397.159,303.857],[-390.946,316.686],[-406.922,321.984],[-409.14,310.488]],
    432:[[-325.252,314.909],[-314.603,324.639],[-323.919,335.258],[-336.347,325.972]],
    433:[[-370.526,343.211],[-360.316,355.151],[-370.526,362.227],[-380.736,350.73]],
    435:[[-383.4,357.806],[-374.961,371.957],[-383.838,378.155],[-392.278,366.214]],
    454:[[-338.142,209.276],[-329.761,219.395],[-346.341,227.082],[-352.489,219.784]],
    455:[[-364.205,251.296],[-359.513,259.749],[-373.868,266.469],[-378.841,257.127]],
    456:[[-420.425,252.174],[-407.245,246.631],[-402.272,259.46],[-414.278,265.003]],
    457:[[-405.193,286.884],[-401.975,297.97],[-415.444,303.512],[-419.25,291.261]],
    458:[[-430.966,253.34],[-430.089,260.926],[-444.146,261.504],[-444.436,252.751]],
    460:[[-464.301,341.678],[-446.455,337.368],[-430.652,375.211],[-452.321,381.554]],
    552:[[-368.168,191.738],[-367.944,205.444],[-384.591,205.889],[-383.259,192.182]],
    554:[[-395.463,208.765],[-391.69,218.051],[-408.337,228.004],[-413.657,216.285]],
    590:[[-137.171,224.616],[-140.87,230.98],[-144.907,228.97],[-148.945,235.001],[-157.351,225.949],[-148.945,215.896]],
  };
  // Body, window and skyline packets have different sector boundaries.
  // Remove only the original buildings, not terrain or any adjoining parcel.
  const packets={},boxes=[];
  const homeKey=id=>id===590?'7_8':id===57?'6_7':'6_8';
  for(const [code,plan] of Object.entries(plans)){
    const id=+code,x=plan.map(p=>p[0]),z=plan.map(p=>p[1]);
    const box=[id,Math.min(...x)-1.21,Math.max(...x)+1.21,Math.min(...z)-1.21,Math.max(...z)+1.21];
    boxes.push(box);
    for(const key of new Set([homeKey(id),'6_8',...(box[1]<-300?['5_8']:[]),...(box[3]<209?['6_7']:[])]))
      (packets[key]??=[]).push(box);
  }
  const {min,max,abs,hypot,sin,cos,PI}=Math;
  const X=-448.43,Z=358.95,c=cos(.336),s=sin(.336),lawn=14.85;
  const plot=(u,v)=>[X+c*u+s*v,Z-s*u+c*v];
  const lane=[[-461.61,321.18,14.85],[-462,314,14.87],[-455,302,16.38],[-445,289,17.1],[-433,278,15.915]];
  function clear(x,z){
    if(x< -495||x> -87||z<180||z>411)return false;
    const u=(x-X)*c-(z-Z)*s,v=(x-X)*s+(z-Z)*c;
    return abs(u)<17&&v> -46&&v<31||
      (z>275&&z<323&&abs(x+463+.76*(z-318))<5.4)||
      x> -425&&x< -398&&z>255&&z<273||
      boxes.some(([,l,r,b,t])=>x>l-1.6&&x<r+1.6&&z>b-1.6&&z<t+1.6);
  }
  function fade(t){t=min(1,max(0,t));return t*t*(3-2*t)}
  // The original height field drops twelve metres across the width of the
  // house. Cut the uphill side and build up the garden behind a stone wall.
  function grade(geo,ox,oz){
    if((ox!==-550&&ox!==-250)||oz!==350)return;
    const p=geo.attributes.position,col=geo.attributes.color;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+ox,z=p.getZ(i)+oz;
      if(x< -495||x> -390||z<236||z>404)continue;
      let y=p.getY(i),dry=0;
      const u=(x-X)*c-(z-Z)*s,v=(x-X)*s+(z-Z)*c;
      const apron=fade(1-hypot(max(0,abs(u)-16),max(0,-42-v,v-27))/(u<0?12:9));
      y+=(lawn-y)*apron;
      if(z<330&&v< -37){
        let best=99,at=0;
        for(let n=1;n<lane.length;n++){
          const [a,b,h]=lane[n-1],[e,f,H]=lane[n],dx=e-a,dz=f-b;
          const t=min(1,max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
          const d=hypot(x-a-dx*t,z-b-dz*t);
          if(d<best){best=d;at=h+(H-h)*t}
        }
        dry=fade((4.3-best)/1.9);
        y+=(at-y)*fade((10-best)/6.7)*fade((-v-38)/6);
      }
      const green=fade((274-z)/8)*fade((z-240)/10)*fade((x+431)/8)*fade((-397-x)/13);
      y+=(12.86+max(0,259-z)*.256-y)*green;
      const park=fade((17-abs(u))/3)*fade((v+44)/3)*fade((29-v)/3);
      if(z>259&&z<272&&x> -426)dry=max(dry,fade((272-z)/5)*fade((x+426)/5)*fade((-390-x)/10));
      p.setY(i,y);
      if(!dry&&!park)continue;
      for(let j=0;j<3;j++){
        const a=col.array[i*3+j],b=a+([63,96,39][j]-a)*park;
        col.array[i*3+j]=Math.round(b+([148,125,94][j]-b)*dry);
      }
    }
    geo.computeBoundingSphere();
  }
  function build(key,far,G){
    if(!packets[key])return;
    const {face,polygon,shell,hip,stick,bank,fence,poles,stack,shade,mix,rise}=G;
    const ivory=0xe1dfd4,stone=0xb39c79,tin=0x94a9b5,iron=0x342b27;
    // Keep the precise quadrilateral rather than substituting an axis-aligned box.
    function outline(id){
      let q=plans[id].slice();
      if(q.length>4)q=q.filter((_,i)=>i!==2&&i!==3);
      if(q.reduce((s,[x,z],i)=>s+x*q[(i+1)%q.length][1]-z*q[(i+1)%q.length][0],0)>0)q.reverse();
      return q;
    }
    function cap(q,y,h,colour,lip=.37){
      const warp=([u,H,v])=>{
        const a=mix(q[0],q[1],v),b=mix(q[3],q[2],v),[x,z]=mix(a,b,u);
        return [x,H,z];
      };
      const w=hypot(q[0][0]-q[3][0],q[0][1]-q[3][1]),d=hypot(q[0][0]-q[1][0],q[0][1]-q[1][1]);
      hip(-lip/w,-lip/d,1+lip/w,1+lip/d,y,h,colour,d>w,1-min(d,w)/max(d,w)+.046,warp);
    }
    function windowBay(w,x,y,b,h,light=false){
      const post=light?ivory:0x493832;
      w.panel(x,y-.05,b+.18,h+.14,.042,0x443832,0);
      if(far)return;
      w.panel(x,y,b,h,.07,post);
      w.panel(x,y+.075,b-.13,h-.142,.081,0x74838b,15);
      for(const d of [-1,1])w.panel(x+d*b*.163,y,.044,h,.112,post);
      w.panel(x,y+h*.7,b,.05,.141,post);
      w.ledge(x,y-.093,b+.31,.09,.181,0x615448);
      w.ledge(x,y+h+.036,b+.29,.095,.152,stone);
    }
    function row(f,n,y,b=1.36,h=1.69,light=false){
      for(let i=0;i<n;i++)windowBay(f,(i+.5)*f.L/n,y,b,h,light);
    }
    function gallery(f,start,end,y,depth,paint){
      const step=(end-start)/Math.round((end-start)/.155);
      const strut=(l,h,a,b,w,col,m=10)=>stick(f.at(l,y+a,depth),f.at(h,y+b,depth),w,col,m);
      stick(f.at(start,y-.09,depth/2),f.at(end,y-.09,depth/2),depth,paint,3,.18);
      if(far)return;
      for(const h of [.09,.79,.96])strut(start,end,h,h,.044,paint);
      for(let x=start;x<end+.02;x+=step)strut(x,x,0,.98,.024,iron);
      for(const x of [start,end]){
        stick(f.at(x,y+.96,0),f.at(x,y+.96,depth),.047,paint);
        stick(f.at(x,y,.04),f.at(x,y,depth),.046,paint);
        for(let i=0;i<depth;i+=.17)stick(f.at(x,y,i),f.at(x,y+.96,i),.026,iron);
      }
    }
    // The corner on the road has two open vaults under a white fanlight.
    function arch(f,y,b,h,glazed=false){
      const x=f.L/2,r=b/2,j=y+h-r,col=glazed?ivory:0xcfbb96;
      f.panel(x,y,b,h-r,.097,0x151514,0);
      if(!far){
        if(!glazed){
          const colour=y<14?0x251e19:0x44332a;
          for(let k=0;k<12;k++){
            const t=b*((k+.5)/12-.5);
            f.panel(x+t,y,b/12-.014,h-r+Math.sqrt(r*r-t*t)-.055,.111,shade(colour,.75+.29*sin(k*7)),12);
          }
          for(const d of [-1,1]){
            f.ledge(x+d*.042,y,.062,h-.032,.155,iron);
            for(const h of [.275,1.37])f.ledge(x+d*r*.497,y+h,r-.135,.054,.144,0x4f4130);
          }
          f.panel(x+.153,y+.841,.065,.177,.172,0xa48454);
        }
        if(glazed){
          f.panel(x,y+.035,b-.067,h-r,.139,0x72828c,15);
          for(let k=-1;k<=1;k++)f.panel(x+k*b*.24,y,.053,h-r,.164,ivory);
          f.panel(x,y+(h-r)*.48,b,.057,.168,ivory);
        }
        f.ledge(x,y-.05,b+.35,.1,.2,0xa6937e);
        for(const k of [-1,1])f.ledge(x+k*(r+.069),y,.135,h-r,.155,col);
      }
      const at=(i,t,v)=>f.at(x+t*cos(i*PI/16),j+t*sin(i*PI/16),v);
      for(let i=0;i<16;i++){
        polygon(0,glazed?0x344247:0x151514,[at(0,0,.098),at(i,r,.098),at(i+1,r,.098)]);
        if(far)continue;
        polygon(10,shade(col,.94+.08*cos(i*3)),[at(i,r,.149),at(i,r+.145,.148),at(i+.983,r+.145,.148),at(i+.983,r,.149)]);
        if(glazed&&i%4===0)stick(at(0,0,.163),at(i,r,.163),.05,ivory);
      }
      if(glazed)f.ledge(x,j,b,.07,.187,ivory);
    }
    function greenHouse(){
      const q=outline(456),a=mix(q[0],q[1],.18),b=mix(q[0],q[3],.153);
      const [front,east,back,west,corner]=shell([a,q[1],q[2],q[3],b],8.4,15.954,22.28,0x887663,0x6a584a);
      const roof=q.map((v,i)=>i===0?mix(q[0],q[2],.062):v);
      cap(roof,22.36,2.01,0x28633a,.445);
      arch(corner,12.83,2.54,2.81);
      arch(corner,16.18,1.98,2.46);
      arch(corner,19.37,1.74,2.613,true);
      for(const f of [front,west,east,back,corner]){
        for(const h of [15.99,19.065,22.183])f.ledge(f.L/2,h,f.L,.137,.174,0xb6a284);
        if(f!==corner)for(const k of [.145,f.L-.145]){
          for(let j=0;j<26;j++)f.panel(k,13.07+j*.344,j%2?.365:.294,.327,.098,0xc0ad8e);
        }
      }
      for(const x of [1.71,4.52,7.23]){
        west.opening(x,19.92,1.256,1.68,ivory,3);
        west.opening(x,16.791,1.18,1.624,ivory,2);
      }
      west.door(west.L-1.43,16.06,1.32,2.54,0x302620);
      // Steps join the balcony at the uphill end with no isolated landing.
      if(!far)for(let k=0;k<14;k++){
        const start=west.L-3.74-k*.278,h=15.884-.156*k;
        stick(west.at(start-.143,(11.32+h)*.5,.51),west.at(start+.143,(11.32+h)*.5,.51),1.01,0x776a57,3,h-11.32);
        west.ledge(start,h,.295,.06,1.025,0x958579);
        if(k%2===0)stick(west.at(start,h,.991),west.at(start,h+.873,.991),.036,iron);
      }
      stick(west.at(west.L-3.66,16.804,.989),west.at(west.L-7.5,14.697,.989),.055,iron);
      gallery(west,west.L-3.63,west.L-.095,16.041,.949,iron);
      for(let i=0;i<6;i++)windowBay(front,front.L*(i+.5)/6,19.55,front.L/6-.124,2.27,true);
      for(let i=0;i<3;i++){
        const x=front.L*(i+.5)/3;
        front.panel(x,16.19,front.L/3-.416,2.632,.071,0x302720,0);
        if(!far)for(const d of [-.62,0,.62])front.panel(x+d,16.2,.063,2.61,.083,0x77655b);
        front.panel(x,13.041,front.L/3-.47,2.636,.067,0x211c1b,0);
        front.ledge(x,16.16,front.L/3-.4,.096,.21,stone);
      }
      gallery(front,.125,front.L-.125,16.12,.376,0x50331e);
      for(const w of [east,back]){
        row(w,4,19.786,1.42,1.815,true);row(w,3,16.695,1.292,1.806,true);w.pipe(.36,12.21,22.31);
      }
      if(!far){
        for(let i=0;i<2;i++)stick(front.at(.44+i*(front.L-.83),12.36,.19),front.at(.44+i*(front.L-.83),22.43,.19),.111,0x43332a);
        const point=[-410.99,24.38,255.98];
        stick(point,rise(point,1.13),.04,iron);
        stick(rise(point,1.01),rise(point,1.157),.118,0xad8752);
      }
    }
    function burgundy(){
      const q=outline(458),[west,south,east,north]=shell(q,16.89,22.43,26.077,0x978573,0x665848);
      cap(q,26.157,1.886,0x61252a);
      for(let i=0;i<3;i++)windowBay(south,2.35+4.49*i,23.08,4.14,2.404,true);
      row(east,3,22.94,1.94,2.114,true);row(west,2,23.1);row(north,4,23.1);
      gallery(south,7.126,south.L-.18,22.497,1.22,0x572d25);
      for(const s of [1.9,5.1,10.07])windowBay(south,s,20.56,1.46,1.34);
      south.pipe(.328,20.21,26.12);
      if(!far)for(let k=0;k<8;k++)south.panel(8.33,22.59+.109*k,2.29,.108,1.252,0x562a27,12);
    }
    function silver(){
      const q=outline(457),[west,south,east,north]=shell(q,-3,1.847,6.604,0xaf925f,0x82736a);
      cap(q,6.631,1.745,0xadc2c8,.298);
      west.panel(5.86,1.31,1.54,2.31,.061,0x37271c,0);
      west.door(5.86,3.643,1.442,2.072,0x4d3021);
      west.panel(7.96,2.037,.813,.395,.097,0x291e1a);
      for(const w of [east,north,south])row(w,3,3.86,1.27,1.594,true);
      gallery(east,1.4,east.L-.31,3.504,.86,0x42382e);
      stack(-410.87,7.6,293.44,8.928);
      if(!far){
        // Narrow outside steps down the bare gable.
        for(let i=0;i<14;i++){
          const x=3.36+i*.224;
          west.ledge(x,6.27-i*.193,.238,.202,.988,0x6d6055);
        }
        stick(west.at(3.21,6.987,.947),west.at(6.428,4.389,.947),.045,iron);
      }
    }
    // Top of plinth, eaves, hip rise, masonry, metal, bays. Keep at most
    // two inhabited rows even where the downhill footing is very tall.
    const neighbours={
      455:[-.62,6.51,1.22,0xc29d69,tin,5],
      431:[-4.25,1.138,1.49,0x9a8161,0x98aeb7,4],
      430:[-13.59,-7.285,1.535,0xbda176,0x8c9fa7,4],
      454:[-.11,5.71,1.466,0x947d61,0x683836,4],
      554:[27.92,34.389,1.544,0xb09872,0x77342f,5],
      552:[21.1,25.08,1.323,0xaa8768,0x6e3b2c,4],
      432:[-28.68,-22.08,1.93,0xd1ae76,0xa2b4c0,4],
      433:[-16.39,-11.64,1.757,0xb5976c,0x332c2c,4],
      435:[-12.47,-8.7,1.89,0xb29876,0xbac2bf,3],
      61:[-24.65,-19.84,1.446,0xb19567,0x9babb0,4],
      54:[-42.04,-38.57,1.991,0x8e816e,0x78797a,8],
      57:[-39.64,-34.074,1.284,0xcaaa74,tin,5],
      590:[-40.43,-34.881,1.35,0xc7ab77,tin,4]
    };
    function neighbour(id){
      const [y,top,r,col,roof,n]=neighbours[id],q=outline(id);
      const walls=shell(q,y-8.22,y,top,col,0x736554);
      cap(q,top+.033,r,roof,.31);
      const door=walls.reduce((a,b)=>a.L>b.L?a:b);
      for(let j=0;j<4;j++){
        const w=walls[j],bays=w.L<10?2:w.L<13?3:n;
        if(w===door&&id===54){
          w.panel(w.L*.47,top-2.95,1.96,2.797,.063,0x631c15,0);
          for(const k of [.08,.213,.34,.61,.765,.906])windowBay(w,w.L*k,top-2.23,1.17,1.433);
        }else row(w,bays,top-2.37,Math.min(w.L/bays*.682,1.454),1.52,id%3!==1);
        if(top-y>5&&id!==54)row(w,bays,y+.862,1.18,1.415,id%2===1);
        if(!far&&j%2)w.pipe(.245,y-2.25,top);
      }
      if(id===54){
        for(const w of walls){
          for(let i=0;i<5;i++)w.panel(w.L/2,y-.51-i*.598,w.L,.107,.04,0x504537);
          w.ledge(w.L/2,y-.14,w.L,.194,.217,0x7d6858);
        }
      }
      if(id===432||id===554||id===455){
        const [x,z]=mix(q[0],q[2],.457);
        stack(x,top+.23,z,top+r+.63);
        if(id===432)stack(x+2,top+.395,z-3,top+r+.527);
      }
      if(id===554||id===455||id===431)gallery(door,1.016,door.L*.52,top-2.906,.84,0x503c39);
    }
    // The pinned house is a timber pavilion with two intersecting hipped
    // roofs. The remaining land to its south is the open garden in photo 2.
    const at=(u,v,h=0)=>{const [x,z]=plot(u,v);return [x,lawn+h,z]};
    function tile(u,v,U,V,h,col,m=10){
      polygon(m===3?13:m,col,[at(u,v,h),at(u,V,h),at(U,V,h),at(U,v,h)],null,true);
    }
    function wing(u,v,U,V,H,h,n,extension=false){
      const q=[plot(u,v),plot(u,V),plot(U,V),plot(U,v)];
      const walls=shell(q,lawn-2.95,lawn+.212,lawn+H,0x714127,0x887667);
      const roof=q.map(p=>p.slice());cap(roof,lawn+H+.06,h,0x472925,.622);
      for(const [j,w] of walls.entries()){
        const col=0x291e1b;
        if(!far){
          for(let k=.243;k<H-.1;k+=.194)
            w.panel(w.L/2,lawn+k,w.L,.188,.046,shade(0x814429,.98+.134*sin(76*k+j)),12);
          for(const d of [.101,w.L-.116])w.ledge(d,lawn,.146,H,.118,0x40271f);
          w.ledge(w.L/2,lawn+H-.202,w.L,.161,.225,col);
        }
        if((!extension&&j===0)||extension&&j===2)continue;
        const bays=j%2?n:5;
        for(let i=0;i<bays;i++){
          const x=w.L*(i+.5)/bays;
          if(!extension&&j===1&&i===1){
            w.door(x,lawn+.356,1.485,2.624,0x3e2317);continue;
          }
          if(extension&&j===0&&i!==1&&i!==3)continue;
          if(!extension&&j===1&&i===0)continue;
          windowBay(w,x,lawn+.655,min(1.19,w.L/bays*.49),2.091,false);
          w.panel(x,lawn+.842,min(1.02,w.L/bays*.41),1.81,.169,0x291e1d);
          w.panel(x,lawn+.842,.051,1.81,.173,0x795141);
        }
        if(!far)w.pipe(w.L-.237,lawn,lawn+H);
      }
    }
    function gate(){
      // Arch across the driveway. Square stone pillars carry a rolled
      // dark metal canopy, raised high enough for a car to pass under it.
      for(const x of [-3.14,3.14,5.08]){
        stick(at(x,-40,-.48),at(x,-40,3.097),.614,0x958579,3,.71);
        stick(at(x,-40,3.02),at(x,-40,3.175),.745,0x6d605b,3,.86);
      }
      const curve=(i,v,y=0)=>at(3.21*cos(i*PI/24),v,2.478+1.584*sin(i*PI/24)+y);
      for(let j=0;j<24;j++){
        const a=curve(j,-40.64),b=curve(j+1,-40.64),d=curve(j,-39.36),e=curve(j+1,-39.36);
        polygon(0,0x242931,[a,b,e,d],null,true);
        stick(a,b,.206,0x272324,0,.233);stick(d,e,.193,0x282728,0,.231);
        if(!far)stick(a,d,.049,0x434047);
      }
      stick(at(3.11,-40,3.259),at(5.42,-40,3.259),1.25,0x322c2e,0,.226);
      // A recessed pedestrian gate next to the central span.
      for(let i=0;i<10;i++)stick(at(3.51+i*.121,-40),at(3.51+i*.121,-40,2.41),.119,0x48251e,2,.091);
      for(const u of [-1,1])for(let i=0;i<2;i++){
        const a=at(u*3.149,-40.61),b=at(u*(3.149+2.35),-39.24);
        stick(rise(a,2.52-i*.179),rise(b,.54-i*.128),.203,0x2d2726,0,.181);
      }
    }
    function boundary(u,v,U,V){
      const n=Math.ceil(hypot(u-U,v-V)/3.48),a=at(u,v),b=at(U,V);
      stick(a,b,.386,0x806f60,3,.34);
      for(let j=0;j<=n;j++){
        const p=mix(a,b,j/n);
        stick(rise(p,-.13),rise(p,1.435),.341,0xaa9880,3,.325);
        if(far)continue;
        stick(rise(p,1.414),rise(p,1.517),.424,0xb6a997,10,.416);
        if(j===0)continue;
        const q=mix(a,b,(j-1)/n);
        for(let h of [.214,1.219])stick(rise(p,h),rise(q,h),.066,iron,0);
        for(let k=1;k<16;k++){
          const f=mix(p,q,k/16);
          polygon(10,iron,[rise(f,.13),rise(mix(p,q,(k+.196)/16),.13),rise(mix(p,q,(k+.196)/16),1.321),rise(f,1.321)]);
        }
      }
    }
    function garden(){
      const brown=0x402b25;
      // Retaining courses at the downhill edge and a continuous iron fence.
      stick(at(13.974,-40,-6.11),at(13.974,25,-6.11),.651,0x8c7c70,3,12.345);
      boundary(14,-40,14,25);boundary(14,25,-14,25);
      boundary(-14,-40,-3.141,-40);boundary(5.07,-40,14,-40);
      boundary(-14,-40,-14,-13);boundary(-14,4,-14,25);
      tile(-2.885,-40.86,2.885,-19.33,.034,0xb7af97,3);
      tile(-11.62,-22.25,10,-18.95,.039,0xb4a995,3);
      tile(7.85,-19.06,10,10.18,.043,0xc0b29d,3);
      tile(-12.2,2.15,10.05,4.997,.035,0xbdb6a4,3);
      tile(-3.3,-1.8,-1.94,15,.041,0xc4bda8,3);
      for(let j=0;j<20;j++){
        const a=t=>at(2.9+5.22*Math.cos(t*PI/40),10.02+5.111*Math.sin(t*PI/40),.048);
        const b=t=>at(2.9+7.13*Math.cos(t*PI/40),10.02+7.46*Math.sin(t*PI/40),.048);
        polygon(13,0xc3bba5,[a(j),a(j+1),b(j+1),b(j)],null,true);
      }
      tile(-12.4,14.9,3.1,17.598,.047,0xcebfac,3);
      if(!far){
        tile(-12.5,5.077,7.77,14.821,.014,0x294914);
        tile(3.03,-38.99,13.43,-22.49,.018,0x354c1b);
        for(let i=0;i<25;i++){
          const n=-40.987+i*.729;
          tile(-2.88,n,2.882,n+.023,.039,0x756e63);
        }
        for(const x of [-2.338,-1.265,.23,1.476,2.488])tile(x,-40,x+.024,-22.29,.047,0x877b68);
        // Air conditioner, service cable tray and downpipe.
        stick(at(-5.84,-1.62,.167),at(-5.84,-1.62,1.06),1.099,0xb0a897,10,.459);
        for(let k=0;k<8;k++)stick(at(-6.19,-1.42,.293+.08*k),at(-5.6,-1.42,.293+.08*k),.031,0x574e45);
        for(const [u,v] of [[-12,7],[-12,11],[11.27,7.39],[11.71,12.6],[4.57,6.21],[-6.71,13.78]]){
          const a=at(u,v),b=at(u+1.18,v);
          stick(a,b,1.32,0x443323,10,.321);
        }
        // Low flowering shrubs, each cluster is part of the detail batch.
        for(let i=0;i<62;i++){
          const v=i<22?-38+2.76*i:5.86+7.86*(i%2)+.15*sin(i),u=i<22?11.955:-11.35+(i-22)*.473;
          for(let j=0;j<16;j++){
            const angle=2.4*j+4.1*i,r=.521*Math.sqrt(j/16),x=u+r*cos(angle),z=v+r*sin(angle);
            const h=.491+.21*sin(j*77+i)*.5+.13*(1-r);
            const p=at(x,z,h),d=j%3===0?i%3===1?0xb75257:0xfff0d7:0x427021;
            polygon(10,shade(0x2b5315,1.2+.235*cos(j)),[at(u,v,.02),at(x-.103,z+.106,h-.021),at(x+.11,z-.072,h-.045)]);
            polygon(10,d,[rise(p,.093),at(x-.104,z-.07,h),at(x+.093,z-.09,h),at(x+.078,z+.102,h)]);
          }
        }
      }
      // A small open garden shelter behind the curving walk.
      for(const u of [7.03,11.06])for(const v of [18.2,22.17])stick(at(u,v),at(u,v,2.42),.246,stone,3,.245);
      cap([plot(6.91,18),plot(6.91,22.27),plot(11.18,22.27),plot(11.18,18)],lawn+2.392,1.153,brown);
      wing(-7,-19.35,6.8,-1.72,4.22,2.28,4);
      wing(-11.44,-17.65,-4.42,-3.816,3.662,1.52,3,true);
      gate();
      poles([[-475.1,29.3,338.21],[-471.49,26.97,373.96],[-459.84,25.39,397]]);
    }
    function drive(){
      // The short upper branch connects the arched gate to the bend below
      // the green roof. Keep the low parapet out of the traffic lane.
      const edging=[[-456.396,14.85,319.33],[-457.88,14.81,314.82],[-451.22,16.228,304.145],[-441.45,17.021,291.31],[-429.74,15.51,281.556]];
      for(let j=1;j<edging.length;j++){
        const a=edging[j-1],b=edging[j];
        bank(a,b,.407);fence(rise(a,.42),rise(b,.42),.677,2.489);
      }
      const bankline=[[-430.55,14.64,282.32],[-414,10.1,279.61],[-398.32,7.92,271.27]];
      for(let j=1;j<bankline.length;j++){
        const a=bankline[j-1],b=bankline[j];
        bank(a,b,.72);
        stick(rise(a,-2.61),rise(b,-2.61),.451,0x70695e,3,5.39);
      }
    }
    if(key==='6_8'){
      greenHouse();burgundy();silver();garden();drive();
    }
    for(const id of Object.keys(neighbours).map(Number))if(homeKey(id)===key)neighbour(id);
  }
  function grove(g,soil,plant){
    const {x:ox,z:oz}=g.position;
    if((ox!==-550&&ox!==-250)||oz!==350)return;
    const pos=g.children.find(m=>m.material===soil)?.geometry.attributes.position;
    if(!pos)return;
    const trees=[],bushes=[];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)+ox,z=pos.getZ(i)+oz,y=pos.getY(i);
      if(z<200||z>392||x< -488||x> -300)continue;
      const u=(x-X)*c-(z-Z)*s,v=(x-X)*s+(z-Z)*c;
      const h=abs(sin(x*36.12+z*13.97)*13374.77)%1;
      if(u> -13&&u<13&&v> -39&&v<24){
        if(abs(v-12)<7&&abs(u+10)<1.9||abs(u-12)<1.76&&h<.19||u< -5&&v< -25&&h<.15)
          bushes.push([x-ox,lawn-.085,z-oz,.886+h*.6,.68+.58*h]);
        continue;
      }
      if(clear(x,z)||z<284&&z>260||x> -398&&z<282||x> -395&&z>291&&z<323)continue;
      if((x< -425&&x> -469&&z<260||x> -434&&z>286&&z<312||x> -389&&x< -344&&z>288)&&h<.065)
        trees.push([x-ox,y-.34,z-oz,.84+h*6,.83+h*5]);
      else if(h<.046&&x< -383&&x> -483)bushes.push([x-ox,y-.26,z-oz,1.35+h*14,1.05+h*12]);
    }
    plant(g,1,trees);plant(g,2,bushes);
  }
  // Two banks beyond the near roads. Depth testing keeps buildings in
  // front of the cloud visible. Both dissolve when the afternoon clears.
  function vista(T,root,clock){
    const strength={value:0},fog=new T.ShaderMaterial({
      uniforms:{time:clock,strength},transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`varying vec3 site;
        void main(){site=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float time,strength;varying vec3 site;
        float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
        float n(vec2 p){
          vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h(k),h(k+vec2(1.,0.)),f.x),mix(h(k+vec2(0.,1.)),h(k+1.),f.x),f.y);
        }
        void main(){
          vec2 p=vec2(dot(site.xz,vec2(.484,.89))+.54*time,site.y*1.52)*.0064;
          float cloud=n(p)*.49+n(p*2.34)*.263+n(p*5.15)*.164+n(p*12.7)*.09;
          float floorBank=1.-smoothstep(-146.,15.,site.y+cloud*102.);
          float rim=smoothstep(.04,.82,cloud)*.48+.38;
          float k=smoothstep(358.,967.,distance(cameraPosition,site));
          gl_FragColor=vec4(vec3(.79,.824,.84)+cloud*.124,strength*(k*rim+.25*floorBank));
        }`
    });
    const bill=new T.BufferGeometry();
    const p=[];
    for(const d of [559,794,1050]){
      const a=(l,h)=>[-500+d*.843+l*.538,h,366-d*.538+l*.843];
      p.push(...a(-1500,-1200),...a(1500,-1200),...a(-1500,1400),...a(-1500,1400),...a(1500,-1200),...a(1500,1400));
    }
    bill.setAttribute('position',new T.Float32BufferAttribute(p,3));
    const bank=new T.Mesh(bill,fog);bank.renderOrder=610;root.add(bank);
    return (x,z,hour,day)=>{
      const w=fade((230-hypot(x+499,z-370))/163)*fade((4.25-abs(hour-10.75))/2.86)*day;
      strength.value=w;bank.visible=w>.018;return w;
    };
  }
  return {plans,packets,grade,clear,build,grove,vista};
})();
