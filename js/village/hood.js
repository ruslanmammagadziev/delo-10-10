// Front view, driver on the right of the diagram (negative local Z).
// One set of service anchors drives the mesh, inspection view and pick targets.
// The Roadster is the fictional flight variant. Its layout is speculative.
window.KubachiEngineLayout=function(n){
  const [name,amp,angle,fuse,battery,belt,coolant]=[
    ['2106 · 1.6',55,1.15,[161,245,.56],[141,698,.60],[372,764,.60],[593,707,.55]],
    ['2111 · 8V',55,1.09,[577,197,.41],[597,702,.57],[139,523,.48],[598,399,.46]],
    ['21126 · 16V',60,1.12,[599,442,.41],[591,699,.61],[144,533,.47],[569,217,.52]],
    ['21214 · 1.7i',55,1.18,[149,229,.45],[151,735,.63],[376,772,.57],[587,717,.55]],
    ['A25A-FKS',60,1.08,[613,404,.39],[584,661,.61],[140,503,.48],[331,787,.45]],
    ['1UR-FE · V8',95,1.12,[602,232,.46],[586,714,.63],[367,722,.49],[145,747,.47]],
    ['2GR-FKS · V6',70,1.06,[604,299,.46],[558,716,.58],[130,498,.44],[189,737,.55]],
    ['УМЗ-451М',60,1.36,[592,276,.44],[148,657,.56],[366,754,.61],[587,689,.56]],
    ['УМЗ-4216',66,1.54,[141,281,.51],[587,543,.55],[349,606,.67],[588,258,.57]],
    ['M103 · 3.0',74,1.30,[575,201,.50],[161,210,.58],[348,781,.52],[595,485,.54]],
    ['690T · V6 2.9',0,1.08,[128,493,.43],[598,266,.43],[366,755,.57],[144,249,.51]],
    ['Электро · концепт',45,1.02,[184,234,.45],[539,236,.54],null,[580,750,.51]]
  ][n];
  return {name,amp,angle,points:{fuse,battery,belt,coolant}};
};

// Coordinates in the workbench drawing, millimetres below the closed lid.
// Hoses are routed in segments; the adapters draw round couplers at their ends.
window.KubachiEngineParts=function(n,layout,{block,disc,tube,mark}){
  const ink=0x111519,rubber=0x24282b,graphite=0x373c3f,metal=0x999f9f,alloy=0xbec1b9,cap=0xe4a624,red=0xbd372b;
  const bolt=(x,y,z)=>disc(x,y,5,z,metal);
  const plate=(x,y,w,h,z,color,fasteners=false)=>{
    block(x,y,w,h,z,color);
    if(fasteners)for(const a of [-1,1])for(const b of [-1,1])bolt(x+a*(w/2-11),y+b*(h/2-11),z-5);
  };
  function ribs(x,y,w,h,z,c,count,across=false){
    for(let i=0;i<count;i++){
      const d=(i+.5)/count-.5;
      if(across)block(x,y+d*h,w,5,z,c);
      else block(x+d*w,y,5,h,z,c);
    }
  }
  function duct(points,width,z=91,col=rubber){
    tube(points,width,z,col);
    const [a,b]=points;
    for(const p of [.12,.88]){
      const x=a[0]+p*(b[0]-a[0]),y=a[1]+p*(b[1]-a[1]);
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const u=(b[0]-a[0])*4/len,v=(b[1]-a[1])*4/len;
      tube([[x-u,y-v],[x+u,y+v]],width+4,z-1,metal);
    }
  }
  function boxFilter(x,y,w,h){
    plate(x,y,w,h,86,rubber,true);
    ribs(x,y,w-19,h-19,77,graphite,8,h>w);
    for(const s of [-1,1])block(x+s*w*.48,y,10,30,77,alloy);
  }
  function oil(x,y,z=38){
    disc(x,y,29,z+6,ink);disc(x,y,24,z,graphite);
    block(x,y,39,8,z-6,cap);
  }
  function circular(x,y,r,col){
    disc(x,y,r+6,63,ink);disc(x,y,r,51,col);
    disc(x,y,r-11,45,graphite);disc(x,y,r-16,40,col);
    for(let i=0;i<3;i++)bolt(x+Math.sin(i*2.094)*r*.53,y+Math.cos(i*2.094)*r*.53,32);
    disc(x,y,14,35,metal);disc(x,y,9,30,rubber);
  }
  function runners(x,y,count,d,spread=33){
    for(let i=0;i<count;i++){
      const a=(i-(count-1)/2)*spread;
      tube([[x+a,y],[x+a*1.07,y+43*d],[x+a*1.29,y+56*d],[x+a*1.29,y+91*d]],25,87,alloy);
    }
  }
  // The wiring loom and pipe unions sit on the inner arches, below the
  // removable covers. Keep the power unit on its mounts even on the van.
  block(368,472,332,365,198,0x464845);
  ribs(370,465,295,341,185,0x535854,11,true);
  for(const d of [-1,1]){
    const ax=370+d*212;
    plate(ax,498,114,404,192,0x292d2c,true);
    for(let i=0;i<3;i++){
      const x=ax+d*i*15;
      tube([[x,302],[x-31*d,350],[x-31*d,474],[x,523],[x,666],[x-42*d,753]],9,165-i*6,i===1?0x81837c:0x575953);
    }
    for(const y of [418,619])block(ax,y,73,13,143,0x676b68);
    plate(ax,784,94,90,192,0x454d4f,true);
    ribs(ax,784,73,60,178,0x787d7b,6,true);
    tube([[ax,805],[ax+31*d,840],[375,848]],18,153,ink);
    for(let i=0;i<3;i++)block(ax-27+i*26,739,16,34,135,i===1?0x6f5232:rubber);
  }
  const ecu=n===11?364:n===1||n===2||n===4||n===6?148:536;
  plate(ecu,330,122,96,145,0x545854,true);
  ribs(ecu,330,94,66,136,0x898e8e,7);
  for(let i=0;i<3;i++)block(ecu-37+37*i,382,29,22,116,0x212225);
  // Fixed bulkhead hardware, ground straps and coolant hoses.
  plate(368,178,289,59,141,graphite,true);
  disc(480,211,56,118,ink);disc(480,211,47,111,rubber);
  block(484,232,57,76,92,0xd6ceae);disc(484,226,20,83,ink);
  for(const s of [-1,1]){
    const x=370+253*s;
    tube([[x,237],[x+20*s,334],[x,612],[x-65*s,804],[365,851]],21,154,ink);
    tube([[x-34*s,292],[x-14*s,345],[x-24*s,686],[370,747]],9,136,n===7?0x959058:0x59443e);
  }
  const {battery:b,coolant:c,fuse:f,belt:t}=layout.points;
  tube([[b[0],b[1]],[b[0],b[1]-81],[f[0],f[1]]],13,135,0x9d3f30);
  tube([[c[0],c[1]],[c[0]-42,c[1]+61],[454,837],[377,847]],19,131,rubber);
  if(n!==11)duct([[287,862],[267,754],[230,668],[269,643]],34,108);
  if(t)tube([[370,481],[t[0],t[1]]],75,159,graphite);
  if(n===11){
    // Sealed traction electronics, no crankshaft or oil filler.
    plate(370,509,512,314,112,ink);
    plate(370,773,274,81,80,graphite,true);
    ribs(370,782,146,44,69,metal,13);
    plate(370,509,440,281,84,graphite,true);
    plate(370,509,391,237,71,metal);
    ribs(370,509,357,205,62,alloy,30);
    for(const s of [-1,1]){
      tube([[370+s*72,549],[370+s*105,671],[370+s*94,746],[370+s*87,772]],22,51,0xf76311);
      for(const [x,y] of [[370+s*72,566],[370+s*87,770]]){
        plate(x,y,41,55,35,ink);
        plate(x,y,28,37,27,graphite);
        block(x,y,21,9,24,0xf07013);
      }
    }
    plate(370,486,240,80,48,rubber);mark('DUAL  •  HV',370,486,20);
    tube([[391,641],[362,690],[383,690],[355,744]],12,28,cap);
    return;
  }
  if([0,3,7,8,9].includes(n)){
    // Narrow longitudinal pushrod / SOHC covers with separate ignition leads.
    const six=n===9,cx=[382,0,0,332,0,0,0,388,315,386][n],y=n===8?351:six?463:458;
    const count=six?6:4,len=n===8?276:six?443:364;
    const color=n===7?0x627764:six?0x272b2e:n===8?0x717b82:metal;
    plate(cx,y,206,len+25,125,graphite);
    plate(cx,y,118,len+15,98,ink);
    plate(cx,y,103,len,73,color,true);
    ribs(cx,y,72,len-44,67,six?alloy:0x686e70,six?3:2);
    oil(cx,y+len*.29,52);
    disc(cx+98,y+len*.33,33,83,0x642a23);
    disc(cx+98,y+len*.33,21,71,0x381f18);
    for(let i=0;i<count;i++){
      const u=y+len*((i+.5)/count-.5);
      tube([[cx-58,u],[cx-94,u+8],[cx-128,u+25],[cx-128,y+len*.39]],22,109,0x827c6f);
    }
    block(cx+148,y+54,14,140,132,metal);
    for(let i=0;i<count;i++){
      const u=y+len*((i+.5)/count-.5);
      tube([[cx+95,y+len*.33],[cx+129+i*4,u+45],[cx+79,u],[cx+60,u]],10,62,n===7||six?rubber:n===8?0x4b6980:0x923429);
      disc(cx+63,u,8,53,ink);
    }
    if(n===0){
      duct([[258,438],[171,479],[112,571]],59,81);
      circular(261,411,106,0x45494c);
      disc(132,381,35,91,0xddd2b5);disc(132,381,22,80,0x427eb7);
    }else if(n===3){
      boxFilter(150,482,130,202);duct([[206,460],[238,387],[290,379]],51,75);
      // Inboard steel spare on the driver's side of the 21214.
      disc(539,395,155,62,ink);disc(539,395,148,52,rubber);
      disc(539,395,125,47,ink);disc(539,395,105,43,metal);
      disc(539,395,95,40,0x666f70);disc(539,395,56,37,alloy);disc(539,395,25,30,ink);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5;
        disc(539+76*Math.sin(a),395+76*Math.cos(a),13,31,ink);
        if(i%2===0)bolt(539+40*Math.sin(a),395+40*Math.cos(a),28);
      }
    }else if(n===7){
      duct([[147,397],[226,385],[304,427]],49,68,0x465047);
      circular(165,396,82,0x405246);
      circular(282,421,48,0x334637);
      plate(374,654,329,42,89,0x465248,true);
    }else if(n===8){
      disc(149,541,78,85,ink);disc(149,541,70,68,0x414548);
      ribs(149,541,93,79,60,rubber,7,true);
      duct([[153,465],[202,410],[211,312],[262,284]],55,71);
      boxFilter(481,346,87,129);
      plate(365,747,391,98,104,rubber,true);
      ribs(365,747,350,75,90,graphite,20);
    }else{
      plate(224,473,198,283,72,ink);plate(224,473,180,264,52,rubber,true);
      ribs(224,473,130,214,46,graphite,7,true);
      duct([[220,592],[179,669],[180,806]],76,84);
      mark('M 103',224,476,17);
      disc(382,331,32,45,metal);disc(382,331,25,41,graphite);
      for(const dx of [-1,1])tube([[382,331],[382+dx*21,344]],5,31,alloy);
      tube([[382,331],[382,305]],5,31,alloy);
    }
    return;
  }
  if(n===1||n===2){
    const twin=n===2;
    runners(337,536,4,1,46);
    boxFilter(453,702,101,136);
    duct([[458,650],[476,581],[476,531],[454,491]],46);
    plate(342,463,283,178,111,ink);
    plate(342,463,267,159,86,twin?rubber:metal,true);
    if(twin){
      plate(345,473,245,203,68,graphite,true);
      ribs(344,485,184,118,56,rubber,5);
      plate(348,473,194,45,45,ink);mark('1.6   16V',345,474,18);
    }else{
      plate(333,464,213,93,70,0x939895,true);
      ribs(324,466,165,41,61,alloy,3,true);
      for(let j=0;j<4;j++){
        const x=249+52*j;
        tube([[x,512],[x+19,548],[420,571+j*6]],10,43,0x615147);
        disc(x,512,13,36,ink);
      }
      plate(342,354,202,68,69,graphite);mark('1.5   8V',342,356,17);
    }
    oil(twin?259:410,423,41);
    return;
  }
  if(n===4||n===6){
    const rx=n===6;
    boxFilter(528,421,91,145);
    duct([[522,466],[492,545],[444,531]],39,80);
    runners(333,579,rx?6:4,1,rx?33:43);
    plate(337,468,290,279,109,ink);
    plate(337,472,rx?301:256,235,76,rx?0x424548:rubber,true);
    if(rx){
      plate(337,472,135,214,66,metal);
      ribs(337,481,108,190,55,alloy,8);
      for(const s of [-1,1])ribs(337+s*105,482,35,127,54,ink,4,true);
    }else{
      ribs(337,478,183,181,68,graphite,12,true);
      plate(336,471,91,180,60,rubber);
    }
    disc(337,444,28,45,ink);disc(337,444,24,38,metal);disc(337,444,20,32,graphite);
    oil(251,401,45);mark(rx?'V6   3.5':'2.5',337,510,18);
    return;
  }
  const sport=n===10;
  for(const s of [-1,1]){
    const bx=366+s*(sport?92:85),y=sport?444:450;
    plate(bx,y,sport?126:144,sport?371:335,87,ink,true);
    plate(bx,y,107,sport?345:316,62,sport?0xb72b28:graphite,true);
    ribs(bx,y,71,254,53,sport?0x88211d:metal,sport?3:4,true);
    duct([[bx,614],[366+s*151,677],[366+s*194,639]],49,63);
    if(sport)boxFilter(366+s*220,723,113,155);
    else if(s<0)boxFilter(128,459,108,194);
  }
  plate(366,466,sport?125:166,305,50,sport?rubber:0x808486,true);
  plate(366,467,sport?101:128,272,43,sport?graphite:rubber);
  ribs(366,450,86,183,37,sport?ink:graphite,7,true);
  mark(sport?'V6':'V8',366,470,28);oil(sport?457:276,343,36);
};
// Hinged front service panel. Cut the actual coachwork once, never the shared atlas.
window.KubachiHood=function(T,shell,n,paint,L,W,H,bodyMeshes){
  const ev=n===11,half=L*.5,layout=window.KubachiEngineLayout(n);
  const x0=half-[.96,.88,1.01,.84,1.06,.99,1.02,1.198,.52,1.01,1.27,1.08][n];
  const y0=[.976,.94,.953,1.093,.999,1.205,1.11,1.278,1.267,.978,.93,.763][n];
  const endY=[.927,.84,.86,1.034,.87,1.14,.95,1.174,1.095,.858,.751,.54][n];
  const D=half-(n===9?.176:ev?.174:.135)-x0,B=n===7?.71:W*(n>=10?.268:.32);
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
        // The 469 has a separate rolled lid above fixed wings and radiator.
        if(n===7){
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
    const cube=new T.BoxGeometry(),round=new T.SphereGeometry(1,18,12),pipe=new T.CylinderGeometry(1,1,1,14);
      const pos=[],norm=[],tint=[],ind=[],v=new T.Vector3(),c=new T.Color();
      const obj=new T.Object3D(),mat=new T.Matrix3();
      function add(shape,col,x,y,z,w,h,d,a=0,b=0,r=0){
        obj.position.set(x,y,z);obj.rotation.set(a,b,r);obj.scale.set(w,h,d);obj.updateMatrix();
        const offset=pos.length/3,{position,normal}=shape.attributes;
        mat.getNormalMatrix(obj.matrix);c.setHex(col);
        for(let j=0;j<position.count;j++){
          v.fromBufferAttribute(position,j).applyMatrix4(obj.matrix);
          pos.push(v.x,v.y,v.z);
          v.fromBufferAttribute(normal,j).applyNormalMatrix(mat);
          norm.push(v.x,v.y,v.z);tint.push(c.r,c.g,c.b);
        }
        for(const j of shape.index.array)ind.push(offset+j);
      }
      const box=(...p)=>add(cube,...p),ball=(...p)=>add(round,...p),cyl=(...p)=>add(pipe,...p);
      function rod(col,x,y,z,X,Y,Z,r){
        const dx=X-x,dy=Y-y,dz=Z-z;
        const length=Math.hypot(dx,dy,dz),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy,dz).normalize());
        const a=new T.Euler().setFromQuaternion(q);
        cyl(col,(x+X)/2,(y+Y)/2,(z+Z)/2,r,length,r,a.x,a.y,a.z);
      }
      build(box,ball,cyl,rod);
      const g=new T.BufferGeometry();
      for(const [name,a] of [['position',pos],['normal',norm],['color',tint]])g.setAttribute(name,new T.Float32BufferAttribute(a,3));
      g.setIndex(ind);
      const m=new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x414142});
      owned.push(m);return make(parent,g,m);
  }
  function init(){
    pivot=new T.Group();pivot.position.set(x0,y0,0);shell.add(pivot);
    for(const mesh of bodyMeshes)cut(mesh);
    const depth=.055;
    const steel=0xa5abb0,steel2=0x575d61,dark=0x191d21,black=0x0b0d10,red=0xd22d22,amber=0xffb213;
    function mount(group,x,y,z){
      group.position.set(x,y,z);group.updateMatrix();
      // The inset engine bay stops behind the upright 469 grille and lamp cups.
      const inset=n===7&&group===engine;
      group.matrix.multiply(new T.Matrix4().set(inset?.927:D,0,0,0,endY-y0,1,0,0,0,0,inset?1.216:2*B,0,0,0,0,1));
      group.matrixAutoUpdate=false;
    }
    engine=batch(shell,(box,ball,cyl,rod)=>{
      // Scuttle, radiator surround, strut towers and bolted rubber seals.
      box(black,.5,-.285,0,1.03,.13,1.03);
      for(const d of [-1,1]){
        box(0x25272b,.5,-.17,d*.494,1.04,.285,.065);
        box(steel2,.5,-depth,d*.48,1,.039,.031);
        rod(black,0,-depth+.015,d*.481,1,-depth+.015,d*.481,.012);
        for(let i=1;i<6;i++)cyl(steel,i*.16,-depth+.028,d*.483,.009,.008,.009);
        cyl(steel2,.18,-.154,d*.36,.099,.19,.089);
        cyl(dark,.18,-.063,d*.36,.067,.02,.06);
        cyl(steel,.18,-.048,d*.36,.028,.022,.026);
        for(const x of [.12,.24])cyl(steel,x,-.052,d*.36,.009,.018,.009);
      }
      for(const x of [0,1]){
        box(dark,x,-.155,0,.09,.257,1.03);
        box(steel2,x,-.05,0,.065,.033,.99);
        rod(black,x,-.033,-.5,x,-.033,.5,.012);
      }
      box(black,.892,-.122,0,.146,.17,.87);
      for(let i=-24;i<=24;i++)box(steel2,.887,-.039,i*.017,.084,.01,.006);
      box(dark,.957,-.043,0,.075,.022,.127);box(steel,.964,-.03,0,.043,.009,.053);
      box(black,.965,-.024,0,.016,.004,.041);
      const X=y=>(y-94)/882,Z=x=>.5-x/740;
      const block=(x,y,w,h,z,c)=>box(c,X(y),-z/1000-.03,Z(x),h/882,.060,w/740);
      const disc=(x,y,r,z,c)=>cyl(c,X(y),-z/1000-.023,Z(x),r/882,.046,r/740);
      function tube(path,w,z,c){
        for(let i=1;i<path.length;i++){
          const [x,y]=path[i-1],[u,v]=path[i];
          rod(c,X(y),-(z+w*.5)/1000,Z(x),X(v),-(z+w*.5)/1000,Z(u),w/1680);
        }
      }
      // Deep castings keep the gasket and cylinder heads physically seated.
      box(0x33383c,.443,-.196,0,.61,.116,.535);
      for(const sign of [-1,1]){
        box(steel2,.442,-.174,.219*sign,.301,.084,.19);
        rod(dark,.201,-.09,.409*sign,.716,-.09,.407*sign,.018);
        for(let j=0;j<4;j++)box(steel2,.256+j*.122,-.094,.41*sign,.014,.041,.058);
      }
      window.KubachiEngineParts(n,layout,{block,disc,tube,mark:()=>{}});
      const {battery:[bx,by,bs],coolant:[cx,cy,cs],fuse:[fx,fy,fs],belt}=layout.points;
      if(layout.amp){
        block(bx,by,280*bs,247*bs,66,dark);
        block(bx,by,248*bs,211*bs,54,black);
        block(bx,by+41*bs,178*bs,59*bs,48,0xcdc5a3);
        for(let i=0;i<4;i++)block(bx+bs*(i*27-23),by+41*bs,12*bs,45*bs,44,black);
      }
      for(const d of [-1,1]){
        const x=bx+d*74*bs,y=by-(layout.amp?71:0)*bs;
        disc(x,y,bs*31,44,steel);
        block(x,y,bs*51,bs*52,34,d<0?red:dark);
        block(x,y,bs*31,bs*6,29,steel);
        if(d<0)block(x,y,bs*6,bs*31,29,steel);
        tube([[x,y],[x+d*54*bs,y-24],[x+d*54*bs,y-48]],11,57,d<0?red:dark);
      }
      block(fx,fy,250*fs,206*fs,55,black);
      block(fx,fy-92*fs,208*fs,13*fs,42,steel2);
      for(const d of [-1,1]){
        block(fx+d*111*fs,fy,10*fs,180*fs,39,steel2);
        disc(cx+64*d*cs,cy-35*cs,18*cs,54,steel);
      }
      for(let i=0;i<5;i++){
        block(fx+(i-2)*41*fs,fy+23*fs,26*fs,80*fs,43,[red,amber,0x528ce1,0x427554,red][i]);
        block(fx+(i-2)*41*fs,fy-44*fs,24*fs,38*fs,49,steel2);
      }
      block(cx,cy,193*cs,211*cs,89,0xb7aba1);
      block(cx,cy+42*cs,201*cs,101*cs,76,n>=4?0xa56b68:0x6e9395);
      block(cx,cy-29*cs,194*cs,141*cs,66,0xdad3b8);
      disc(cx,cy-41*cs,52*cs,44,n===10?red:0x28406b);
      block(cx,cy-41*cs,71*cs,9*cs,37,amber);
      if(belt){
        const [x,y,s]=belt;
        block(x,y,237*s,232*s,114,dark);
        block(x,y,221*s,215*s,108,black);
        for(const dir of [-1,1])tube([[x+dir*116*s,y-45*s],[x+dir*28*s,y+76*s]],11,78,dark);
        for(const a of [-1,0,1]){
          const u=x+a*75*s,v=y+(a?-42:48)*s;
          disc(u,v,44*s,87,black);disc(u,v,34*s,79,steel2);disc(u,v,13*s,72,steel);
        }
        tube([[x-74*s,y-82*s],[x+74*s,y-82*s]],10,77,black);
      }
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
    links=[-1,1].map(d=>({rod:make(shell,cylinder,metal),a:new T.Vector3(.23,-.071,d*.444).applyMatrix4(engine.matrix),
      b:new T.Vector3(.553,-.051,d*.428).applyMatrix4(ribs.matrix)}));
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
    pivot.rotation.z=t*layout.angle+(d>.15?.015:0);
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