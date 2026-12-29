// Kubachi art works, Central Street. The baked mesh has a blank stone
// rectangle above an oversized glass vestibule. Keep its room and the
// sill coordinates. The lower workshop wing and trees stop short of the road.
window.KubachiCombine=(()=>{
  const {sin,cos,PI}=Math,blue='#344c6e',ink='#15253a',paper='#e0e5eb';
  let boards;
  // Vector print shared by both signs. Keep the narrow double keylines,
  // scrolling foliage, rosette and stepped cartouche readable in oblique views.
  function print(T){
    const c=document.createElement('canvas');c.width=2048;c.height=1536;
    const ctx=c.getContext('2d');
    const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
    const line=(path,color,w)=>{
      ctx.beginPath();ctx.moveTo(...path[0]);
      for(const v of path.slice(1))v.length===2?ctx.lineTo(...v):ctx.bezierCurveTo(...v);
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
    };
    function leaf(x,y,r,a,col){
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();
      ctx.moveTo(0,0);ctx.bezierCurveTo(.95*r,-.58*r,.81*r,-1.33*r,0,-2*r);
      ctx.bezierCurveTo(-.82*r,-1.32*r,-.84*r,-.66*r,0,0);
      ctx.fillStyle=col;ctx.fill();ctx.restore();
    }
    function dot(x,y,r,col){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill()}
    function rosette(x,y,r,col,base,n=8){
      for(let i=0;i<n;i++)leaf(x,y,r*.51,2*PI*i/n,col);
      dot(x,y,r*.54,base);dot(x,y,r*.34,col);dot(x,y,r*.125,base);
    }
    function lettering(s,x,y,w,font,col){
      ctx.save();ctx.font=font;ctx.fillStyle=col;ctx.textAlign='center';
      const width=ctx.measureText(s).width||w;ctx.translate(x,y);ctx.scale(w/width,1);
      ctx.fillText(s,0,0);ctx.restore();
    }
    ctx.lineCap='round';
    rect(0,0,2048,940,paper);
    for(const [i,w] of [[13,5],[25,2.5],[33,7],[46,2]]){
      ctx.lineWidth=w;ctx.strokeStyle=blue;ctx.strokeRect(i,i,2048-2*i,920-2*i);
    }
    ctx.save();ctx.beginPath();ctx.rect(47,47,1954,826);ctx.clip();ctx.scale(.71,.71);
    for(let j=0;j<20;j++)for(let i=-1;i<35;i++){
      if(j>6&&j<14&&i>2&&i<30)continue;
      const x=68+84*i+(j%2?42:0),y=52+64*j;
      rosette(x,y,16,blue,paper,7);
      for(const s of [-1,1]){
        const f=(a,b)=>[x+a,y+s*b];
        line([f(15,0),[...f(33,42),...f(71,32),...f(54,12)],[...f(45,2),...f(35,14),...f(48,18)]],blue,4.7);
        line([f(11,10),[...f(21,38),...f(3,34),...f(-10,52)]],blue,3.2);
        leaf(x+23,y+s*13,11,s===1?2.28:.87,blue);
        leaf(x+4,y+s*24,9,-.42+(s===1?PI:0),blue);
        dot(x+65,y+s*14,4.6,blue);
        leaf(x+49,y+s*27,8,.28+s*PI*.5,blue);leaf(x+14,y+s*44,8,-.4+s*PI*.36,blue);
        line([[x-19,y],[x-13,y+s*32,x-27,y+s*38,x-39,y+s*38]],blue,2.8);
      }
    }
    ctx.restore();
    function label(size,weight,col){
      ctx.save();ctx.translate(1024,460);ctx.scale(size,size);ctx.beginPath();ctx.moveTo(-954,-93);
      for(const s of [1,-1]){
        const L=(x,y)=>ctx.lineTo(x*s,y*s);
        const C=(a,b,c,d,e,f)=>ctx.bezierCurveTo(a*s,b*s,c*s,d*s,e*s,f*s);
        L(-954,-193);L(-864,-193);C(-814,-193,-804,-213,-804,-254);
        L(-319,-254);C(-269,-254,-277,-311,-220,-322);C(-177,-332,-155,-309,-127,-328);
        C(-101,-342,-98,-400,0,-400);C(98,-400,101,-342,127,-328);
        C(155,-309,177,-332,220,-322);C(277,-311,269,-254,319,-254);
        L(804,-254);C(804,-213,814,-193,864,-193);L(954,-193);L(954,-93);
        C(954,-55,984,-47,984,0);C(984,47,954,55,954,93);
      }
      ctx.closePath();
      ctx.fillStyle=paper;ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=weight;ctx.stroke();ctx.restore();
    }
    label(.998,13,paper);label(.995,6,blue);label(.974,2.5,blue);label(.95,1.9,blue);
    for(const i of [-1,1]){
      ctx.save();ctx.translate(1024,381);ctx.scale(i*1.07,.72);
      line([[0,-206],[3,-152,133,-147,121,-74],[117,-29,48,-21,0,-4]],ink,12);
      line([[0,-184],[23,-145,114,-133,109,-82],[100,-33,41,-24,0,-19]],ink,5);
      line([[92,-12],[204,-33,200,-149,275,-69],[338,-6,351,-13,377,-42]],ink,6);
      line([[49,-10],[169,-46,167,-150,248,-64],[312,5,356,-4,366,-26]],ink,12);
      line([[49,-9],[148,-23,161,-80,204,-61],[249,-42,222,-11,198,-23]],ink,11);
      line([[178,-14],[264,-18,255,16,348,-10]],ink,8);
      rosette(135,-111,22,ink,paper);rosette(199,-94,20,ink,paper);
      leaf(101,-65,24,.97,ink);leaf(84,-128,19,.74,ink);
      leaf(261,-54,17,.36,ink);leaf(289,-4,15,-2.23,ink);
      dot(151,-24,11,ink);dot(362,-23,10,ink);ctx.restore();
    }
    ctx.save();ctx.translate(1024,381);ctx.scale(1.07,.72);ctx.translate(-1024,-381);
    rosette(1024,299,54,ink,paper,10);leaf(1024,207,22,0,ink);
    for(const s of [-1,1]){
      line([[1024+s*41,362],[1024+s*92,306,1024+s*65,293,1024,251]],ink,9);
      leaf(1024+s*89,285,13,-s*1.35,ink);leaf(1024+s*27,341,16,s*.35,ink);
      leaf(1024+s*16,272,18,s*2.71,ink);
    }
    ctx.restore();
    lettering('КУБАЧИНСКИЙ ХУДОЖЕСТВЕННЫЙ КОМБИНАТ',1024,416,706,'bold 26px Georgia',ink);
    for(const j of [-1,1]){
      line([[1024+j*67,451],[1024+j*269,451]],ink,2.7);
      leaf(1024+j*27,451,12,PI*.33*j,ink);
      leaf(1024+j*10,445,10,PI*.72*j,ink);
    }
    rosette(1024,447,14,ink,paper);
    lettering('100',875,611,232,'600 144px Arial',ink);
    lettering('ЛЕТ',1127,610,219,'bold 111px Arial',ink);

    // The festival placard, on the ground floor to the left of the door.
    ctx.save();ctx.translate(0,952);rect(0,-5,1024,592,'#f4f4ef');
    const path=(points,color)=>{
      ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    };
    path([[472,394],[526,270],[661,189],[799,201],[823,149],[1019,214],[1019,552],[472,561]],'#729993');
    path([[472,382],[505,343],[667,289],[808,272],[1019,290],[1019,572],[472,572]],'#83a142');
    for(let i=0;i<17;i++){
      const x=542+i*28,y=244+28*sin(i*.76);
      rect(x,y,29,28,'#cab594');
      rect(x+6,y+5,6,11,ink);rect(x+18,y+5,5,11,ink);
      path([[x-3,y],[x+13,y-14],[x+31,y]],i%2?'#868285':'#88624c');
    }
    for(let j=0;j<18;j++){
      const x=531+j*26,y=304+14*sin(j*.7)-j*1.6;
      const col=['#bc5461','#8d3127','#31292c','#ece1db','#aa4162','#294c57'][j%6];
      path([[x-8,y],[x+9,y],[x+18,y+91],[x-15,y+91]],col);dot(x,y-6,8,'#ab7050');
      line([[x-21,y+9],[x,y+24],[x+25,y+7]],col,8);
      if(j%2)leaf(x+1,y-4,8,.1,'#eee4dc');
      else {rect(x-8,y-16,16,8,ink);rect(x-10,y+30,20,5,'#dccbbc')}
      line([[x-9,y+65],[x+11,y+65]],'#e4dfba',3);
      line([[x-8,y+25],[x+10,y+25]],'#e2ceb7',2);
    }
    // Dancer in a white shawl, skirt and embroidered apron.
    ctx.save();ctx.translate(63,5);
    path([[510,340],[554,340],[569,413],[625,516],[451,510],[493,402]],'#923359');
    path([[516,367],[546,368],[563,499],[486,493]],'#663353');
    line([[481,371],[427,329]],'#a22640',19);line([[550,364],[606,330]],'#a22640',17);
    dot(532,328,16,'#9d6548');
    path([[509,310],[540,301],[557,324],[566,378],[524,351],[482,371]],'#f3ebe1');
    for(let i=0;i<20;i++)dot(485+7*i,497+4*sin(i*2),3,'#deba80');
    ctx.restore();
    for(const [i,t] of ['ВСЕРОССИЙСКИЙ','ФЕСТИВАЛЬ','НАРОДНОГО','ТВОРЧЕСТВА'].entries()){
      const w=[428,342,385,414][i];
      lettering(t,w/2+27,96+i*83,w,'900 74px Arial',i===0?'#9c382c':'#276767');
    }
    lettering('«КУБАЧИ»',243,508,428,'900 113px Arial','#933628');
    lettering('Кубачи',728,105,279,'italic bold 96px Georgia','#196e68');
    lettering('народное творчество',736,146,265,'italic 26px Georgia','#597432');
    for(let i=0;i<3;i++){
      const x=556+i*197;
      line([[x,33],[x+38,5,x+101,34,x+127,20]],'#4f9684',4);
      rosette(x+21,28,12,'#24756b','#f4f4ef',6);
      leaf(x+60,22,11,1.05,'#85a659');
    }
    rosette(917,86,42,'#276e72','#f4f4ef',9);rosette(917,86,20,'#7f963c','#f4f4ef',8);
    for(let j=0;j<16;j++){
      const x=631+j*21,y=430+20*sin(j*.97);
      line([[x,y],[x+2,y-15]],'#466833',1.5);
      dot(x+1,y-12,3.4,j%3?'#e3dec9':'#b05636');
    }
    for(let i=0;i<27;i++){
      const x=11+i*38;
      path([[x,570],[x+14,553],[x+28,570],[x+14,579]],i%2?'#865d48':'#898b84');
      dot(x+14,568,6,'#ebddd1');
    }
    ctx.restore();
    rect(1038,960,1000,360,'#352c27');
    for(const inset of [14,27]){ctx.strokeStyle='#a08a62';ctx.lineWidth=3;ctx.strokeRect(1038+inset,960+inset,1000-2*inset,360-2*inset)}
    lettering('КУБАЧИНСКИЙ',1538,1088,604,'bold 83px Georgia','#ceb68a');
    lettering('ХУДОЖЕСТВЕННЫЙ',1538,1167,863,'bold 78px Georgia','#ceb68a');
    lettering('КОМБИНАТ',1538,1252,473,'bold 78px Georgia','#ceb68a');
    const map=new T.CanvasTexture(c);map.anisotropy=8;
    return new T.MeshLambertMaterial({map,emissiveMap:map,emissive:new T.Color(.24,.271,.31),side:T.DoubleSide});
  }
  const U=.96271,V=.27046,X=-453.955,Z=-945.965,Y=-61.747;
  function clearCourt(g,mats){
    for(const o of g.children){
      const id=mats.indexOf(o.material),geo=o.geometry;
      if(id<0||!geo?.index||o.isInstancedMesh)continue;
      const pos=geo.attributes.position,ox=g.position.x-X,oz=g.position.z-Z;
      if(id===4){
        for(let j=0;j<pos.count;j++){
          const x=pos.getX(j)+ox,z=pos.getZ(j)+oz;
          if(Math.abs(x)>34||Math.abs(z)>34)continue;
          const u=x*U-z*V,v=x*V+z*U;
          const r=Math.max(0,Math.min(1,1-Math.max(-18.1-u,u-19.3,-2-v,v-22.9)/5));
          const y=pos.getY(j);pos.setY(j,y+(-61.33-y)*r*r*(3-2*r));
        }
        geo.computeBoundingSphere(); continue;
      }
      // Lower the old return (one window wide) behind the workshop eaves.
      // The ground floor and the collision surfaces of the hall stay intact.
      if(id===1||id===3||id===5){
        for(let j=0;j<pos.count;j++){
          if(pos.getY(j)<Y+9.34)continue;
          const x=pos.getX(j)+ox,z=pos.getZ(j)+oz,u=x*U-z*V,v=x*V+z*U;
          if(u>13.88&&u<16.86&&v>-18.53&&v<.04)pos.setY(j,Y+9.34);
          if(u>-13.5&&u<-10.8&&v>-.54&&v<.1&&pos.getY(j)>Y+12.42)pos.setY(j,Y+12.42);
        }
      }
      const I=geo.index.array,p=pos.array,keep=[];
      for(let i=0;i<I.length;i+=3){
        const a=3*I[i],b=3*I[i+1],c=3*I[i+2],x=ox+(p[a]+p[b]+p[c])/3,z=oz+(p[a+2]+p[b+2]+p[c+2])/3;
        const u=U*x-V*z,v=V*x+U*z,h=(p[a+1]+p[b+1]+p[c+1])/3-Y;
        // The neighbouring wing ends at u=-16.89 and must remain intact.
        const oldGarden=v>.32&&v<12.7&&u>-19.4&&u<19.4&&h<5.25&&
          (u>-16.8||v>9.19||id===1&&h<.37);
        const hoarding=v>-.35&&v<.11&&Math.abs(u)<13.52&&h>=5.61&&h<13.39;
        const oldEntry=v>-.434&&v<=.33&&u>1.89&&u<9.56&&h<5.35;
        if(!oldGarden&&!hoarding&&!oldEntry)keep.push(I[i],I[i+1],I[i+2]);
      }
      if(keep.length!==I.length)geo.setIndex(keep);
      // The scanned front stretched into an extra four bays on the left.
      // Return the west wall to the corner of the printed panel. Carry the
      // floor and inner jambs with it, leaving the central doorway fixed.
      let moved=false;
      for(let j=0;j<pos.count;j++){
        const x=pos.getX(j)+ox,z=pos.getZ(j)+oz,u=x*U-z*V,v=x*V+z*U;
        const h=pos.getY(j)-Y;
        if(u>=2.64||v< -18.52||v>.038)continue;
        // The small basement canopy belongs to the west wall, whereas the
        // blue window sills at the next building stay where they were.
        const service=(id===3||id===5)&&v>-9.59&&v<-7.19&&(h>3.32&&h<3.69||id===5&&h<.49);
        const oldPaving=id===5&&Math.abs(h-.346)<.004;
        if(u<(service?-17.56:-16.774)||id===3&&u<-16.59&&h>8.22&&h<8.51||oldPaving)continue;
        const du=(2.64-u)*.605;
        pos.setX(j,pos.getX(j)+du*U);pos.setZ(j,pos.getZ(j)-du*V);moved=true;
      }
      if(moved){geo.computeBoundingSphere();if(geo.boundingBox)geo.computeBoundingBox()}
    }
  }
  return function(T,g,mats,key,localGrove){
    if(key!=='5_4')return;
    clearCourt(g,mats);
    const pos=(u,h,v)=>[X-g.position.x+U*u+V*v,Y+h,Z-g.position.z+U*v-V*u];
    const batches=new Map(),steel=0x353534,trim=0x68635c,ashlar=0xf1d3a6;
    function panel(id,col,points,uv){
      if(!batches.has(id))batches.set(id,{p:[],i:[],c:[],uv:[]});
      const b=batches.get(id),k=b.p.length/3;
      for(const point of points){
        b.p.push(...pos(...point));b.c.push(col>>16,(col>>8)&255,col&255);
      }
      if(uv)b.uv.push(...uv);
      b.i.push(k,k+1,k+2);if(points.length===4)b.i.push(k,k+2,k+3);
    }
    function front(x,h,v,w,H,col,id=0,uv){
      panel(id,col,[[x,h,v],[x+w,h,v],[x+w,h+H,v],[x,h+H,v]],uv);
    }
    function box(x,h,z,w,H,d,col,id=0){
      const r=x+w,t=h+H,f=z+d;
      front(x,h,f,w,H,col,id);
      panel(id,col,[[r,h,z],[x,h,z],[x,t,z],[r,t,z]]);
      panel(id,col,[[r,h,f],[r,h,z],[r,t,z],[r,t,f]]);
      panel(id,col,[[x,h,z],[x,h,f],[x,t,f],[x,t,z]]);
      panel(id,col,[[x,t,f],[r,t,f],[r,t,z],[x,t,z]]);
      panel(id,col,[[r,h,f],[x,h,f],[x,h,z],[r,h,z]]);
    }
    function windowBay(x,h,w,H,z){
      front(x,h,z,w,H,0x514840,10);
      front(x+.056,h+.06,z+.027,w-.112,H-.12,0xadc0ca,15);
      for(let j=0;j<3;j++)front(x+.027+j*(w-.108)*.5,h,z+.051,.067,H,0xb2ab9a,10);
      for(const hh of [h,h+H*.74,h+H-.07])front(x,hh,z+.052,w,.071,0xb2ab9a,10);
      box(x-.07,h-.094,z-.03,w+.14,.092,.162,0xa19a88,10);
    }
    // Recessed service door in the actual opening. Side returns continue
    // into the existing interior. Keep both the head clearance and threshold.
    const left=-5.09,right=13.92,cap=15.82;
    for(const [u,w] of [[left,4.86-left],[6.64,right-6.64]]){
      box(u,.416,-.368,w,4.032,.383,ashlar,1);
      box(u,.416,-.392,w,.373,.446,0x97816b,3);
    }
    box(4.86,3.96,-.374,1.78,.49,.39,ashlar,1);
    box(left,4.446,-.382,right-left,cap-4.446,.4,ashlar,1);
    box(left,12.02,-18.04,right-left,cap-12.02,17.69,ashlar,1);
    for(const u of [4.863,6.64]){
      box(u-.048,.41,-.89,.096,3.59,.962,steel);
      box(u+(u>5?.044:-.205),.42,.04,.157,3.66,.132,0x786653,3);
    }
    box(4.84,3.963,-.89,1.835,.124,1.039,steel);
    box(4.914,.388,-.916,1.674,.045,1.235,0x615c56);
    // Both leaves stand open under the porch. The grille has a separate
    // shadow line and a pale metal lattice over the dark upper glazing.
    for(const side of [-1,1]){
      const a=5.75+side*.865,b=a+side*.699;
      const edge=(hh,r,offset=0)=>[a+(b-a)*r+side*offset,hh,.142+.193*r];
      const leaf=(h,H,l,r,d,col)=>{
        const corner=(y,w)=>{const a=edge(y,w);a[2]+=d;return a};
        panel(10,col,[corner(h,l),corner(h,r),corner(h+H,r),corner(h+H,l)]);
      };
      leaf(.431,3.546,0,1,0,0x758890);leaf(.517,1.093,.1,.91,.016,0x324d5f);
      leaf(1.71,2.184,.079,.931,.019,0x293d49);
      for(let i=0;i<5;i++)leaf(1.71,2.19,.087+i*.2,.125+i*.2,.033,0xdee0d7);
      for(let i=0;i<6;i++)leaf(1.68+.439*i,.044,.035,.97,.036,0xe5e2d3);
      box(b-.04,1.64,.371,.092,.29,.068,steel,10);
      box(5.75+side*2.925-.027,.425,-6.35,.054,3.72,5.26,0x665d4d,10);
    }
    front(.99,.42,-9.875,5.48,3.86,0x302d28,10);
    box(3.14,4.17,-5.76,5.21,.04,4.89,0x463a33,10);
    for(let j=0;j<13;j++)front(1.15+.397*j,.448,-9.85,.034,3.74,0x463f38,10);
    // Fine block courses on the original masonry, with the darker coping
    // above the plinth and the narrow band immediately under the banner.
    for(let i=0;i<13;i++){
      const h=.835+i*.439;
      for(const [u,w] of h<4.13?[[left,4.86-left],[6.64,right-6.64]]:[[left,right-left]]){
        front(u,h,.026,w,.014,0xa18b71,10);
        for(let x=u+.4+.54*(i%2);x<u+w-.02;x+=1.113)
          front(x,h+.015,.027,.014,.421,0xab957a,10);
      }
    }
    for(const h of [5.96,6.32]){
      box(left-.05,h,-.03,right-left+.1,.128,.182,0xb79970,10);
      front(left,h-.053,.032,right-left,.058,0x70604d,10);
    }
    for(const x of [left-.1,right-.14])box(x,4.53,.013,.101,11.46,.088,0xb89c75,10);
    // Four-sided sheet roof above the taller front bay, with folded seams.
    const l=left-.26,r=right+.28,b=-18.36,f=.28,m=(l+r)/2,H=16.13;
    box(l,cap-.036,b,r-l,.32,f-b,0x5c5550);
    for(const [a,z,A,Z] of [[l,f,r,f],[r,f,r,b],[r,b,l,b],[l,b,l,f]]){
      const peak=[m,H+2.09,-9.03];
      panel(5,0xb4a8a1,[[a,H,z],[A,H,Z],peak]);
    }
    box(l,H-.136,.2,r-l,.11,.18,0xaea596,10);
    // Slim folded canopy extending out over two square piers.
    box(2.55,4.45,-.44,6.42,.33,4.44,0x56443d);
    box(2.54,4.492,-.45,6.44,.23,4.47,0x9b9b90);
    box(2.55,4.758,-.44,6.42,.055,4.44,0x853d37);
    box(2.52,4.549,4.029,6.48,.146,.065,0xe7d8c1,10);
    for(let i=0;i<31;i++){
      const x=2.61+.21*i;
      panel(10,0x75695e,[[x-.072,4.62,4.099],[x,4.557,4.099],[x+.072,4.62,4.099],[x,4.681,4.099]]);
    }
    for(const [x,h,z,r] of [[5.75,4.512,4.1,.146]]){
      for(let i=0;i<18;i++){
        const a=i*PI/9,b=a+PI/9;
        panel(10,0xf5ebd6,[[x,h,z],[x+r*cos(a),h+r*sin(a),z],[x+r*cos(b),h+r*sin(b),z]]);
      }
      box(x-.038,h+r*.8,z-.03,.076,.157,.052,0x4d4840,10);
    }
    for(let j=0;j<13;j++)box(2.59+j*.526,4.812,-.42,.031,.035,4.43,0x692f28,10);
    for(const x of [2.647,8.423]){
      box(x,.418,3.315,.452,4.04,.56,0xc1a073,1);
      box(x-.066,.42,3.27,.585,.207,.65,0x7d6855,3);
      box(x-.08,4.22,3.24,.62,.23,.702,0x9c7d57,1);
      for(let i=0;i<9;i++)front(x,.78+.41*i,3.886,.453,.027,0x806447,10);
    }
    windowBay(4.02,4.923,1.65,.781,.042);
    windowBay(8.09,1.85,1.6,2.163,.066);
    for(let i=0;i<7;i++)front(8.214+.222*i,1.86,.135,.036,2.1,0xdbd2c3,10);
    box(7.89,5.016,.042,.25,.31,.19,steel,10);
    box(7.922,5.04,.237,.175,.207,.03,0xe5d8ab,10);
    // Two storeys of smaller workshop windows. The photo shows a continuous
    // cornice stepping down on the right, and a shallow folded metal roof.
    const wing=24.28,back=-18.51;
    box(16.55,-.35,back,wing-16.55,9.79,18.16,ashlar,1);
    box(right,.41,-.49,wing-right,9.03,.236,ashlar,1);
    box(right,-.35,-.546,wing-right+.048,1.41,.349,0x927c66,3);
    box(wing-.091,-.35,back,.135,1.41,18.19,0x927c66,3);
    for(const [h,H,col] of [[4.83,.13,0xb4966d],[8.93,.11,0x8e765d],[9.18,.27,0xd1ae7c]]){
      box(right,h,-.397,wing-right+.081,H,.278,col,10);
      box(wing-.082,h,back,.154,H,18.22,col,10);
    }
    const glass=[0xadc2c9,0xacbabc,0x92acb6,0xb4c5cc,0x9fafb8];
    for(let i=0;i<5;i++){
      const x=14.57+i*2.004;
      for(const h of [1.927,6.307]){
        windowBay(x,h,1.092,1.873,-.202);
        box(x-.095,h+1.891,-.27,1.271,.114,.231,0xc0ad8e,10);
        front(x+.08,h+.114,-.16,.401,1.19,glass[(i+(h>5?1:0))%5],15);
        if(h<5)for(let k=0;k<5;k++)front(x+.126+.208*k,h,-.124,.027,1.85,steel,10);
      }
    }
    // Return along the downhill elevation and rear of the workshop.
    for(const h of [1.764,6.17]){
      for(let j=0;j<7;j++){
        const z=back+1.013+j*2.46;
        const side=(d,y,v,w,H,col,id)=>panel(id,col,[
          [wing+d,y,v+w],[wing+d,y,v],[wing+d,y+H,v],[wing+d,y+H,v+w]]);
        side(.013,h,z,1.59,2.08,0x56493a,10);
        side(.032,h+.096,z+.097,1.41,1.9,glass[(j+(h>5?3:0))%5],15);
        for(const y of [h+.038,h+1.5,h+1.977])side(.044,y,z,1.59,.07,0xbab4a1,10);
        for(const v of [z+.02,z+.759,z+1.493])side(.046,h,v,.076,2.06,0xbab4a1,10);
        box(wing-.026,h-.106,z-.096,.197,.114,1.782,0x9f907c,10);
      }
      for(let j=0;j<3;j++){
        const x=17.33+j*2.43;
        box(x,h,back-.045,1.54,2.06,.051,0x65594d,10);
        box(x+.078,h+.074,back-.072,1.388,1.903,.031,0x778893,15);
        box(x+.734,h,back-.092,.071,2.06,.026,0xb2ab9a,10);
        box(x,h+1.49,back-.091,1.54,.069,.025,0xb2ab9a,10);
      }
    }
    for(const x of [right+.037,wing-.216]){
      box(x,.934,-.162,.097,8.52,.092,0x695a4c,10);
      for(let j=0;j<5;j++)box(x-.022,1.46+j*1.758,-.127,.14,.059,.089,0x53463b,10);
    }
    const eave=wing+.319,far=back-.234,top=9.575,ridge=11.423;
    box(right-.06,9.415,far,eave-right+.06,.16,.031-far,0x64584d);
    // Short ridge parallel to the street, panel seams converge at the hips.
    function workshopRoof(x0,x1,y,crest,xc){
      const a=[x0,y,.03],b=[x1,y,.03],c=[x1,y,far],d=[x0,y,far];
      const south=[xc,crest,-6.02],north=[xc,crest,-12.732];
      for(const face of [[a,b,south],[b,c,north,south],[c,d,north],[d,a,south,north]])
        panel(5,0xb4a8a1,face);
    }
    workshopRoof(right,eave,top,ridge,18.43);
    for(const x of [15.21,21.06]){
      box(x,10.05,-4.88,.41,1.221,.447,0x443e37,10);
      box(x-.09,11.284,-4.963,.593,.098,.617,0x343130,10);
    }
    // Long western elevation receding from the left-hand corner of the sign.
    // Its narrow workshop windows sit between vertical stone piers.
    box(left-.023,3.54,-18.41,.2,12.257,18.41,ashlar,1);
    for(const [z,d] of [[-18.41,9.36],[-7.62,7.62]]){
      box(left-.023,-.54,z,.2,4.08,d,ashlar,1);
      box(left-.094,-.434,z-.025,.17,1.79,d+.047,0x978573,3);
    }
    // At the rear a raised gallery joins the second range. Leave the
    // service lane and the doors below it passable on foot and by car.
    box(left-.02,4.48,-28.22,17.886,11.32,9.966,ashlar,1);
    box(left-.02,10.622,-44.12,17.887,5.189,15.91,ashlar,1);
    box(left-.02,.27,-44.11,.938,10.38,15.975,ashlar,1);
    box(left-.29,15.807,-44.214,18.429,.269,26.055,0x5c5550);
    for(const xx of [left-.29,13.052]){
      panel(5,0xb4a8a1,[[xx,16.076,-44.214],[xx,16.076,-17.98],[4.35,17.652,-17.98],[4.35,17.652,-44.214]]);
    }
    for(const z of [-44.214,-17.98])
      panel(1,ashlar,[[left-.29,16.076,z],[13.052,16.076,z],[4.35,17.652,z]]);
    box(left-.19,15.46,-44.135,.406,.276,44.321,0xc0ad8e,10);
    for(let j=0;j<18;j++){
      const z=-.21-j*2.554;
      const base=j===3?3.7:j>7&&j<11?4.49:1.294;
      box(left-.36,base,z-.234,.352,15.524-base,.421,0xe5c69c,1);
      box(left-.421,14.87,z-.287,.406,.37,.535,0xc1aa87,10);
      if(j===17)break;
      const k=z-1.782;
      box(left-.064,6.13,k-.113,.072,8.448,1.218,0xc7ae8c,10);
      for(const h of [2.14,6.32,10.53]){
        if((j===3||j>=7&&j<=10)&&h<4)continue;
        const height=h<4?1.871:3.819;
        box(left-.073,h,k,.038,height,.973,0x776b5d,10);
        box(left-.083,h+.08,k+.071,.03,height-.16,.829,0x9ca9b9,15);
        for(const y of [h+.076,h+height*.764,h+height-.08])box(left-.095,y,k,.026,.063,.969,0xb4a893,10);
        box(left-.101,h+.05,k+.469,.047,height-.087,.048,0xc6bca8,10);
        box(left-.164,h-.117,k-.068,.163,.119,1.102,0xb7a182,10);
      }
    }
    // Raised exhaust stack by the service bay and its black metal flue.
    box(left-.891,.314,-13.937,1.51,17.058,1.613,ashlar,1);
    box(left-.975,17.33,-14.041,1.694,.283,1.826,0x65594c,10);
    box(left-.782,17.602,-13.882,1.334,.24,1.521,0x443e37,10);
    box(left+.553,16.083,-2.962,.363,1.662,.422,0x39362f,10);
    box(left+.503,17.693,-3.016,.466,.125,.545,0x262727,10);
    for(let i=0;i<2;i++){
      const h=5.478+i*.204;
      box(left-.491,h,-43.719,.105,.093,43.462,0x5e4d3e,10);
    }
    for(const z of [-.25,-10.41,-18.084]){
      box(left-.481,.61,z-.031,.106,15.17,.094,0x625448,10);
      for(let i=0;i<7;i++)box(left-.512,.82+i*2.116,z-.077,.144,.071,.168,0x4d483e,10);
    }
    for(let i=0;i<23;i++){
      const point=(j,h)=>[left-.532,14.97-.74*sin(PI*j/23)+h,-.21-17.86*j/23];
      panel(10,0x3e382f,[point(i,0),point(i+1,0),point(i+1,.046),point(i,.046)]);
    }
    // Keep an open approach from the road behind the tents. Use the same
    // wind, contact radii and seasonal lighting as the rest of the village.
    if(localGrove){
      const positions=[[17.47,3.55,1.83,1.31],[18.89,8.73,2.38,1.96],
        [17.71,13.63,2.16,1.98],[-17.18,12.41,1.18,1.24],[-17.08,17.4,1.384,1.36],
        [21.54,2.81,1.75,1.48],[22.19,6.67,1.892,2.03],[20.86,14.81,1.88,1.83],
        [-14.14,-11.72,1.524,1.432],[-12.89,-17.45,1.961,1.94],[-14.3,-24.29,1.8,1.57]];
      localGrove(g,1,positions.map(([x,z,w,h])=>[...pos(x,.281,z),w,h]));
      const bushes=[];
      for(const [x,z] of positions)for(let j=0;j<5;j++)
        bushes.push([...pos(x+.462*sin(j*4),.396,z+.719*(j-2)),.87+.16*cos(j*2.8),.9+.201*sin(z+j)]);
      localGrove(g,2,bushes);
    }
    function board(x,h,w,H,v,s,t,W,L){
      box(x-.034,h-.039,v-.101,w+.068,H+.078,.096,trim,10);
      const u0=s/2048,u1=(s+W)/2048,v0=1-(t+L)/1536,v1=1-t/1536;
      front(x,h,v,w,H,0xffffff,20,[u0,v0,u1,v0,u1,v1,u0,v1]);
      for(const j of [0,1]){
        box(x-.055,h-.043+j*H,v-.03,w+.11,.052,.065,0x5b5c5d,10);
        box(x-.04+w*j,h,v-.03,.043,H,.065,0x69655c,10);
      }
    }
    board(-4.801,7.014,18.404,8.336,.165,1,1,2046,918);
    board(-4.837,1.787,7.124,4.17,.17,1,953,1022,582);
    board(2.356,2.932,1.571,.576,.169,1040,962,996,356);
    // Exposed conduit sags between the junctions over the entrance.
    for(let j=0;j<2;j++)for(let k=0;k<30;k++){
      const pt=(i,h)=>[1.57+i*.293,5.83+.077*j-.203*sin(PI*i/30)+.053*sin(i*.652+.74*j)+h,.12];
      panel(10,0x41332c,[pt(k,0),pt(k+1,0),pt(k+1,.034),pt(k,.034)]);
    }
    for(const x of [1.67,4.95,6.73,10.05])box(x,5.72,.039,.079,.205,.173,0x4c4641,10);
    box(7.86,5.15,.049,.32,.167,.27,steel,10);
    for(const [id,m] of batches){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(m.p,3));
      geo.setAttribute('color',new T.Uint8BufferAttribute(m.c,3,true));
      if(id===20)geo.setAttribute('uv',new T.Float32BufferAttribute(m.uv,2));
      if(id===1||id===5||id===15)geo.setAttribute('casing',new T.Float32BufferAttribute(new Float32Array(m.p.length/3*4),4));
      geo.setIndex(m.i);geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,id===20?(boards??=print(T)):mats[id%10]);
      mesh.name=id===20?'Комбинат · 100 лет и фестиваль':'Комбинат · фасад '+id;
      mesh.userData.visualOnly=id>=10;mesh.castShadow=id<10;mesh.receiveShadow=true;g.add(mesh);
    }
  };
})();
