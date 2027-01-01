// The satellite pins are points on the buildings, not their centroids.
// Coordinates are metres E/S. Keep both strips of lane beside the orange
// balcony, and never replace the family estate (544).
window.KubachiNeighbours=(()=>{
  // parcel, centre, spans, rotation, local ground floor, floors, sheet metal,
  // stone, optional projecting cross wing [left,back,right,front].
  const homes=[
    [537,-417,-12,19.2,11.25,-.795,39.86,3,0xbb3930,0xdec79d,[-1.42,-7.74,10.07,2.1]],
    [535,-434.1,7.1,13.7,10,-.042,43.04,1,0xc0c6c6,0xc8ad85],
    [533,-441.2,37.3,14.4,12,.061,43.56,1,0x67433b,0xcca47c,[-1,2.8,6,6.85]],
    [536,-410.94,33.78,14.48,19.56,-.107,36.73,2,0x493f42,0xc7a779,[-6.3,-13.6,-.46,-5.7]],
    [531,-470.1,42.5,17.4,12,.278,51.57,2,0xa0b1bd,0xceb894],
    [538,-411.9,-49.6,14.2,10.84,-.518,36.02,1,0xb6b8bf,0xad8a60],
    [540,-383.1,-30.33,10.6,12.76,.006,30.29,1,0x9caab1,0xc6aa79],
    [541,-360.48,-27.35,15.2,11.29,-.702,26.38,1,0xb4bdc4,0xcda871,[-6.4,-7.56,-1,.27]],
    [542,-369.54,-9.6,12.1,11.58,-.071,26,2,0xd7d8d5,0xd3b78a],
    [543,-363.9,30.9,13,12.56,-.106,19.1,2,0xb1babc,0xd6c19a,[-5,1.66,1.2,8.85]],
    [501,-398.6,-66.3,15.36,10.68,-.168,32.13,1,0xa3b1b8,0xbb9a72],
    [503,-429.3,-63.7,14.83,13.8,-.091,37.53,1,0xd4d8db,0xd6bb91],
    [504,-454.6,-61.8,20.87,14.8,-.339,41.08,2,0xa4a8a9,0xc6ae8f],
    [539,-371.5,-68.9,16.62,13,.0,27.04,1,0xa2a7ad,0xb59672],
    [486,-351.1,-52.5,13.49,12.49,-.263,25.17,1,0x9ba5ac,0xd8bc94],
    [1105,830.23,-314.88,13.02,12.33,-.218,-102.84,2,0xb3bab5,0xead6ac]
  ];
  // Include eaves in the removal mask. Cornices often live in another tile.
  const bounds=[
    [537,-426,-404.9,-24.72,-.34],[535,-441.1,-427,1.8,12.6],[533,-449.14,-433.32,30.43,43.42],
    [536,-419,-402.26,23.28,44.29],[531,-481.34,-459.08,34.51,51.15],[538,-421.2,-403,-57.83,-41.48],
    [540,-389.69,-375.19,-36.52,-23.1],[541,-369.77,-349.86,-36.52,-18.29],[542,-376.71,-362,-15.6,-3.67],
    [543,-371.74,-355.94,23.5,39.42],[501,-407.13,-390.15,-72.62,-59.49],[503,-436.71,-421.48,-70.58,-55.7],
    [504,-467.16,-443.15,-71.45,-50.45],[539,-380.75,-362.3,-76.79,-60.74],[486,-359.07,-343.09,-60.09,-43.73],
    [1105,822.77,837.71,-322.6,-307.13]
  ].map(([id,l,r,b,t])=>[id,l-1.08,r+1.08,b-1.08,t+1.08]);
  const streets=bounds.slice(0,-1),shore=bounds.slice(-1);
  const packets={'5_7':streets,'6_7':streets,'10_6':shore,'9_6':[]};
  const hall=(x,z)=>[.9063*(x+123)+.4226*(z+10),-.4226*(x+123)+.9063*(z+10)];
  function clear(x,z){
    if(x>-171&&x<-118&&z>-39&&z<5){
      const [u,v]=hall(x,z);
      return u>=-42&&u<2&&Math.abs(v)<(u<-15?9:13.6);
    }
    if(x<-485||x>-339&&x<818||x>841||z>56||z< -325)return false;
    return (x>0?shore:streets).some(([,l,r,b,t])=>x>l-.9&&x<r+.9&&z>b-.9&&z<t+.9);
  }
  function grade(geo,ox,oz,key){
    if(key!=='5_7'&&key!=='6_7')return;
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)+ox,z=pos.getZ(i)+oz;
      if(x< -428||x> -397||Math.abs(z+7)>16)continue;
      const u=.7003*(x+417)-.7139*(z+12),v=.7139*(x+417)+.7003*(z+12);
      if(v<4.2||v>13.6||Math.abs(u)>12)continue;
      const apron=39.68-Math.max(0,v-9.37)*.435;
      const k=Math.min(1,(v-4.2)/2,(13.6-v)/2.75,(12-Math.abs(u))/2.7);
      pos.setY(i,pos.getY(i)+(apron-pos.getY(i))*k*k*(3-2*k));
    }
  }
  function build(key,far,{face,shell,hip,stick,bank,fence,poles,stack,shade,rise}){
    const sheet=0x5b4741;
    function axes(x,z,a){
      const C=Math.cos(a),S=Math.sin(a);
      const project=(u,v)=>[x+u*C-v*S,z+u*S+v*C];
      const warp=([u,y,v])=>[x+u*C-v*S,y,z+u*S+v*C];
      const rect=(l,b,r,t)=>[[l,b],[l,t],[r,t],[r,b]].map(([u,v])=>project(u,v));
      return {project,warp,rect};
    }
    for(const [id,x,z,w,d,a,y,n,tin,lime,wing] of homes){
      if((x>0?'10_6':x< -400?'5_7':'6_7')!==key)continue;
      const {project,warp,rect}=axes(x,z,a),grand=id===537,waterside=id===1105;
      const h=grand?3.72:3.15,H=y+h*n,L=grand?-9:-w/2,R=grand?10.07:w/2;
      const t=grand?7.54:d/2,b=grand?-3.53:-d/2;
      const sides=shell(grand?[[L,b],[L,t],[R,t],[R,wing[1]],[wing[0],wing[1]],[wing[0],b]].map(p=>project(...p)):rect(L,b,R,t),y-6,y-.24,H,lime);
      const front=grand?1:waterside?0:id===540||id===531||id===535||id===533?2:id===536?3:id%4;
      for(const [k,f] of sides.entries()){
        const W=f.L,M=W*.5,nw=grand&&k===1?5:Math.max(1,Math.floor(W/(grand?3.42:3.26)));
        if(grand){
          f.ledge(M,H-.165,W+.32,.37,.242,0xdbbd8d,3);
          f.ledge(M,H-.46,W+.18,.105,.148,0x86614a);
          for(let j=1;j<3;j++)f.ledge(M,y+j*h-.08,W+.22,.15,.19,0xc1996c,3);
          for(const s of [.34,W-.34]){
            f.ledge(s,y+h*1.5,.65,h*3,.134,0xead6aa,3);
            for(let u=y+.28;u<H-.4;u+=.48)f.panel(s,u,.66,.032,.144,0x917455);
          }
        }
        if(far)continue;
        f.pipe(.112,y-2.85,H);
        for(let i=0;i<nw;i++){
          const s=(i+.5)*W/nw;
          if(!grand&&wing&&((k===1&&wing[3]>t)||(k===3&&wing[1]<b))&&(k===1?s+L:R-s)>wing[0]-1&&(k===1?s+L:R-s)<wing[2]+1)continue;
          for(let j=0;j<n;j++){
            const main=k===front&&i===Math.floor(nw/2),base=y+j*h;
            if(main&&!j)f.door(s,y+.04,grand?2.16:1.28,grand?2.91:2.31,id===535?0x537172:0x58382a);
            else if(grand&&main&&j===1)f.door(s,base+.04,1.74,2.76);
            else f.opening(s,base+(grand?.76:.805),grand?1.57:1.32,grand?2.45:1.8,grand?0x553525:waterside?0x725440:0xc8c6b5,grand||waterside?3:2,2,grand&&j===2);
          }
          if(!grand&&n===2)f.panel(s,y-1.22,.62,.36,.065,0x241e1b);
        }
        if(grand&&k===front){
          // Recessed portico with cut stone piers and a wrought-iron balcony.
          f.ledge(M,y+h-.12,6.32,.29,1.86,0xd0b384,3);
          f.ledge(M,y-1.84,6.37,3.68,1.96,0x91755a,3);
          for(let j=0;j<7;j++)f.ledge(M,y-.19*j-.11,5.67,.205,2.32+j*.354,0xa9977f,3);
          for(let j=0;j<5;j++)f.panel((j+.5)*W/5,y+2*h+.84,1.34,1.42,.124,0x8eabbc,15);
          for(const dx of [-2.71,2.71]){
            const p=f.at(M+dx,y,1.46);
            stick(p,rise(p,h-.1),.447,0xc4a477,3);
            for(const q of [.12,h-.45])stick(rise(p,q),rise(p,q+.24),.605,0xeecca2,3);
          }
          for(const v of [.15,1.03])stick(f.at(M-3.08,y+h+v,1.81),f.at(M+3.08,y+h+v,1.81),.07,0x35291f);
          for(let i=-16;i<=16;i++)stick(f.at(M+i*.192,y+h,1.81),f.at(M+i*.192,y+h+1,1.81),.034,0x382c29);
          for(const j of [-3.08,3.08])stick(f.at(M+j,y+h+1.03,1.81),f.at(M+j,y+h+1.03),.07,0x35291f);
        }
      }
      const lift=grand?2.72:Math.min(2.16,.145*Math.min(w,d));
      hip(L-.41,b-.38,R+.39,t+.41,H,lift,tin,d>w,.29,warp);
      if(wing){
        const [l,v,r,V]=wing;
        if(!grand){
          const wingWalls=shell(rect(l,v,r,V),y-4,y-.24,H-.38,lime);
          wingWalls[V>t?1:3].opening((r-l)/2,H-2.63,1.22,1.66,0xe5d6bd);
        }
        hip(l-.38,v-.35,r+.38,V+.4,H-(grand?.017:.38),grand?2.5:lift*.81,shade(tin,.96),false,.12,warp);
      }
      if(!far){
        const [u,v]=project(R-2.44,b+2.54);stack(u,v,H-.69,H+lift+.14);
      }
    }
    if(key==='10_6'){
      // Open iron bays on a low masonry fence, grey double gate on the right.
      const a=[820.81,-102.61,-322.8],b=[822.95,-102.44,-312.5],c=[823.88,-102.1,-308];
      bank(a,b,.72);
      for(let j=0;j<=5;j++){
        const p=a.map((v,i)=>v+(b[i]-v)*j/5);stick(rise(p,-.75),rise(p,1.92),.45,0xcdbb95,3);
        stick(rise(p,1.92),rise(p,2.01),.55,0x837669,3);
      }
      for(const y of [.84,1.7])stick(rise(a,y),rise(b,y),.06,0x27201f);
      if(!far)for(let j=1;j<60;j++){
        const p=a.map((v,i)=>v+(b[i]-v)*j/60);stick(rise(p,.74),rise(p,1.76),.027,0x302a25);
      }
      for(let j=0;j<2;j++){
        const P=t=>b.map((v,i)=>v+(c[i]-v)*t);
        stick(rise(P(j/2),.84),rise(P(j/2+.496),.84),.13,0x66696d,3,2.36);
      }
      poles([[821,-95.6,-305],[825.3,-95.2,-295]]);
    }
    if(key!=='6_7')return;
    // 42.086894, 47.600416. The small projection at the fork is the
    // vestibule. The long hall runs WNW along the road above the school.
    const {rect,warp}=axes(-123,-10,.43633),roof=0xb03839;
    const H=20.04;
    const walls=shell(rect(-39.25,-6.86,-13.45,6.86),4.4,10.68,H,0xffffff,0x9c998b);
    const head=shell(rect(-13.54,-11.85,-2,11.85),4.21,9.33,H+.27,0xffffff,0x847b71);
    const front=shell(rect(-2.2,-4.41,.4,4.41),5.08,8.67,14.23,0xffffff);
    hip(-39.68,-7.26,-9.1,7.26,H,2.51,roof,false,.73,warp);
    hip(-13.99,-12.24,-1.62,12.24,H+.27,2.69,0xb53639,true,.56,warp);
    hip(-2.96,-4.78,.74,4.78,14.23,.85,roof,true,.65,warp);
    for(const f of [walls[1],walls[3],head[2],head[1],head[3]]){
      const W=f.L,N=W>18?7:3;
      for(const dy of [13.76,19.6])f.ledge(W/2,dy,W+.12,.2,.17,0xf7f8f7,3);
      for(let j=0;j<N;j++){
        const s=(j+.5)*W/N;
        f.opening(s,14.67,1.86,3.73,0xdeebe9,3,3);
        if(f===head[2]&&Math.abs(s-W/2)>5)for(const y of [10.33])f.opening(s,y,1.91,2.34,0xd5dad7,3,2);
        else if(f===walls[3]||f===head[3])f.opening(s,11.38,1.64,1.98,0xe5e2d6);
        // Ledges use centre height. Keep the pilasters between the two bands.
        f.ledge(j*W/N+.1,16.68,.23,5.84,.124,0xf7f8f7,3);
      }
    }
    const f=front[2],m=f.L/2;
    f.ledge(m,12.14,8.8,.22,1.19,0x9f3535,3);
    f.ledge(m,8.57,8.8,.28,1.34,0xb3a99b,3);
    for(const i of [-1,0,1])f.door(m+i*2.35,8.72,1.9,2.9,0x5d3630);
    for(const i of [-3.66,3.66])stick(f.at(m+i,8.7,.95),f.at(m+i,12.08,.95),.27,0xe8dfce,3);
    for(let i=0;i<6;i++)f.ledge(m,8.44-i*.165,8.92,.17,1.49+i*.295,0xb3a99b,3);
    f.panel(m,12.51,8.32,1.38,.05,0x842729,0);
    for(const f of [walls[0],head[1],head[3]])f.pipe(.19,8.18,H);
  }
  let sign;
  function lettering(T,g,key){
    if(key!=='6_7')return;
    if(!sign){
      const c=document.createElement('canvas');c.width=1024;c.height=160;
      const pen=c.getContext('2d');pen.fillStyle='#882924';pen.fillRect(0,0,1024,160);
      pen.strokeStyle='#e3b467';pen.lineWidth=4;pen.strokeRect(8,8,1008,144);
      pen.textAlign='center';pen.fillStyle='#fff5cd';pen.font='bold 92px Georgia, serif';pen.fillText('ДОМ КУЛЬТУРЫ',512,112);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      sign=new T.MeshBasicMaterial({map:tex});
    }
    const plaque=new T.Mesh(new T.PlaneGeometry(8.27,1.34),sign);
    plaque.rotation.y=Math.PI/2-.43633;
    plaque.position.set(-123+.49*.9063-g.position.x,13.2,-10+.49*.4226-g.position.z);
    plaque.userData.lanternTrim=true;g.add(plaque);
  }
  return {packets,clear,build,grade,lettering};
})();
