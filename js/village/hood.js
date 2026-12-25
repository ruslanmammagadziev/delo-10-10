// Hinged front service panel. Cut the actual coachwork once, never the shared atlas.
window.KubachiHood=function(T,shell,n,paint,L,W,H,bodyMeshes){
  const ev=n===11,half=L*.5;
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
      // Battery with isolator, relay bank & expansion reservoir.
      box(dark,.613,-.144,-.344,.307,.17,.21);
      box(steel2,.61,-.059,-.344,.321,.029,.216);
      box(black,.61,-.047,-.344,.296,.021,.202);
      box(0xc9c5ad,.584,-.036,-.369,.137,.003,.076);
      for(let i=0;i<5;i++)box(dark,.55+i*.014,-.033,-.37,.007,.004,.054);
      for(const s of [-1,1]){
        const x=.61+s*.103;
        cyl(steel,x,-.035,-.283,.02,.023,.02);
        rod(s===1?red:black,x,-.035,-.283,x+s*.09,-.12,-.204,.016);
      }
      box(red,.714,-.033,-.286,.072,.023,.06);
      box(0xffd3ae,.714,-.019,-.286,.032,.004,.007);box(0xffd3ae,.714,-.019,-.286,.008,.004,.031);
      box(dark,.396,-.124,-.374,.096,.15,.143);
      for(let i=0;i<5;i++)box([red,amber,0x528ce1,0x427554,red][i],.396,-.052,-.423+i*.025,.049,.017,.015);
      ball(0xb9ac87,.662,-.133,.36,.131,.084,.089);
      box(0xd9d6bd,.662,-.105,.36,.203,.078,.152);
      cyl(0x244183,.671,-.055,.36,.044,.03,.043);
      for(let i=-2;i<=2;i++)box(0x5579b0,.671+i*.012,-.038,.36,.006,.006,.05);
      rod(dark,.585,-.076,.361,.348,-.115,.287,.013);
      // The Roadster has an inverter lid and twin insulated HV leads.
      box(steel2,.43,-.19,0,.622,.218,.41);
      if(ev){
        box(steel,.43,-.11,0,.553,.091,.423);
        for(let i=-10;i<=10;i++)box(0xc4c9cc,.416,-.059,i*.017,.473,.019,.008);
        box(dark,.442,-.047,0,.313,.022,.193);
        for(const s of [-1,1]){
          const z=s*.113;
          rod(0xff6507,.611,-.085,z,.77,-.045,z,.023);
          rod(0xff6507,.77,-.045,z,.803,-.13,z*1.7,.022);
          cyl(black,.638,-.064,z,.033,.023,.033);
          rod(amber,.386,-.032,s*.05,.502,-.032,0,.006);
        }
        rod(amber,.386,-.032,-.05,.386,-.032,.05,.006);
        box(amber,.437,-.033,0,.048,.005,.009);
      }else{
        // Raised valve cover, inlet runners, individual ignition coils and distributor wires.
        box(dark,.44,-.107,-.04,.60,.102,.24);
        box(n<4?steel2:0x32363a,.435,-.061,-.04,.549,.048,.197);
        box(black,.434,-.034,-.04,.466,.009,.111);
        for(const s of [-1,1]){
          box(steel,.435,-.028,-.04+s*.067,.485,.009,.01);
          for(let i=0;i<4;i++)cyl(steel,.226+i*.139,-.035,-.04+s*.085,.009,.009,.009);
        }
        const count=[4,4,4,4,4,8,6,4,4,6,6][n];
        for(let i=0;i<count;i++){
          const x=.215+i*.43/(count-1);
          cyl(black,x,-.04,-.037,.024,.017,.023);
          rod(n<4?0x863024:dark,x,-.033,-.037,x+.042,-.107,-.216,.009);
          rod(steel,x,-.093,.05,x+.011,-.065,.148,.024);
          rod(steel,x+.011,-.065,.148,x+.034,-.139,.214,.024);
        }
        cyl(dark,.222,-.031,-.044,.047,.022,.047);
        box(amber,.222,-.019,-.044,.054,.007,.014);
        rod(dark,.369,-.109,.242,.77,-.102,.242,.054);
        for(let i=0;i<16;i++)rod(i%5?black:steel2,.406+i*.02,-.11,.242,.412+i*.02,-.11,.242,.058);
        box(black,.316,-.155,.255,.202,.16,.212);
        for(let i=0;i<7;i++)box(steel2,.244+i*.024,-.071,.252,.011,.012,.177);
        rod(dark,.765,-.09,.24,.846,-.098,.071,.042);
        cyl(amber,.805,-.079,-.129,.023,.023,.023);
      }
    });
    mount(engine,x0,y0,0);
    const ribs=batch(pivot,(box,ball,cyl,rod)=>{
      for(const d of [-1,1]){
        box(dark,.5,-.043,d*.429,.92,.032,.039);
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
    pivot.rotation.z=t*1.17+(d>.15?.015:0);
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
