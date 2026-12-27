// Shared, vertex-coloured batches. One draw per work station, with a
// separate moving piece where the activity needs a tool or a kettle.
window.KubachiLaneArt=function(T,world){
  const {cos,sin,PI,max,min,abs}=Math,v=(...x)=>new T.Vector3(...x);
  const live=new Map(),cache=new Map(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide});
  function batch(key,fn){
    if(!cache.has(key)){
      const pos=[],norm=[],col=[],idx=[];
      function put(shape,c,x,y,z,rx=0,ry=0,rz=0){
        const tint=new T.Color(c);
        shape.rotateX(rx);shape.rotateY(ry);shape.rotateZ(rz);shape.translate(x,y,z);
        const k=pos.length/3;
        pos.push(...shape.attributes.position.array);norm.push(...shape.attributes.normal.array);
        for(let i=0;i<shape.attributes.position.count;i++)col.push(tint.r,tint.g,tint.b);
        for(const n of shape.index.array)idx.push(n+k);
        shape.dispose();
      }
      const box=(c,x,y,z,w,h,d,...a)=>put(new T.BoxGeometry(w,h,d),c,x,y,z,...a);
      const round=(c,x,y,z,r,h,b=r,...a)=>put(new T.CylinderGeometry(r,b,h,14),c,x,y,z,...a);
      const orb=(c,x,y,z,w,h=w,d=w,...a)=>put(new T.SphereGeometry(1,10,7).scale(w,h,d),c,x,y,z,...a);
      const ring=(c,x,y,z,r,b,ax=PI/2,ay=0)=>put(new T.TorusGeometry(r,b,5,16),c,x,y,z,ax,ay);
      fn({box,orb,round,ring});
      const geo=new T.BufferGeometry();
      for(const [name,values] of [['position',pos],['normal',norm],['color',col]])geo.setAttribute(name,new T.Float32BufferAttribute(values,3));
      geo.setIndex(idx);cache.set(key,geo);
    }
    const mesh=new T.Mesh(cache.get(key),material);
    mesh.receiveShadow=true;return mesh;
  }
  const wood=0x805139,oak=0xac7549,trim=0xd6aa64,iron=0x363430,china=0xe9e2c7,copper=0xc2763f;
  const rug=[0x862f27,0x2e625d,0x273f58,0x653142];
  function sceneFor(job,i){
    const group=new T.Group(),fabric=rug[i%4],seed=i%3;
    const low=job===7||job===5;
    const desk=batch('desk'+job+'-'+i%4,({box,orb,round,ring})=>{
      function pot(x,y,z,R,c){
        round(c,x,y+R*.77,z,R,R*1.45,R*.66);
        ring(c,x,y+1.47*R,z,R,.012);
        round(0x372a1c,x,y+1.47*R,z,R*.92,.007);
        for(let j=0;j<13;j++){
          const a=j*2.399;
          orb([0x46733f,0x79964b,0x5d8838][j%3],x+R*.59*cos(a),y+R*(2+.36*sin(j)),z+R*.63*sin(a),.034,R*.88,.044,.76*sin(a),0,-.76*cos(a));
        }
      }
      if(job===6||job===11)return;
      if(low){
        box(0x70573b,.62,-.047,0,.55,.434,1.32);
        for(let n=0;n<8;n++)box(n%2?oak:wood,.62,.185,n*.16-.56,.58,.043,.151);
        if(job===7){
          for(let n=0;n<5;n++)pot(.54+.13*(n%2),.21,n*.245-.49,.105+.018*(n%2),n%2?copper:0x82472d);
          round(wood,.72,.96,-.51,.009,1.31,.018);
          for(let j=0;j<9;j++){
            const a=j*2.4,y=.91+j*.073;
            round(wood,.72+.071*cos(a),y,-.51+.071*sin(a),.004,.235,.008,.75*sin(a),0,-.75*cos(a));
            for(let k=-1;k<=1;k++){
              const q=a+.48*k;
              orb([0x5e8538,0x49672b,0x84a744][(k+j+4)%3],.72+.16*cos(q),y+.081+.045*k,-.51+.16*sin(q),.042,.09,.036,.7*sin(q),0,-.7*cos(q));
            }
          }
        }else{
          for(const d of [-1,1]){
            const z=d*.35;
            round(0x8a9ba2,.63,.42,z,.194,.4,.143);ring(0xdce3d8,.63,.625,z,.194,.013);
            round(0x39575e,.63,.61,z,.177,.018);
            ring(iron,.63,.63,z,.2,.011);
            ring(iron,.63,.63,z,.191,.01,0);
          }
          round(0x7096a8,.53,.391,0,.067,.36);
          round(0x38659a,.53,.59,0,.037,.055,.063);round(china,.53,.63,0,.038,.027);
        }
        return;
      }
      for(const side of [-1,1]){
        for(const x of [.405,.855])box(wood,x,.246,.59*side,.068,1.04,.069);
        box(wood,.63,.30,.59*side,.52,.055,.05);
        box(wood,.63,.73,.6*side,.57,.104,.052);
      }
      box(wood,.62,.35,0,.055,.06,1.24);
      for(let j=0;j<5;j++)box(j%2?oak:wood,.377+j*.126,.785,0,.123,.046,1.44);
      if([0,3,4,9].includes(job)){
        box(fabric,.634,.814,0,.638,.014,1.405);
        box(fabric,.947,.65,0,.014,.33,1.4);
        for(const z of [-.62,-.545,.545,.62])box(trim,.635,.824,z,.64,.006,.019);
        for(let d=-8;d<=8;d++){
          box(trim,.96,.657,d*.077,.008,.076,.076,PI/4);
          box(iron,.968,.657,d*.077,.009,.04,.04,PI/4);
          box(china,.95,.46,d*.079,.01,.084,.01);
        }
        for(const y of [.524,.55,.74])box(trim,.959,y,0,.012,.014,1.398);
      }
      if(job===3){
        box(iron,.626,.84,-.32,.552,.036,.579);
        for(const d of [-1,1]){
          box(iron,.626+d*.277,.871,-.32,.015,.06,.58);
          box(iron,.626,.871,-.32+d*.29,.56,.06,.015);
          for(const side of [-1,1]){
            const x=.626+d*.135,z=-.32+side*.138;
            orb(0xe6a155,x,.889,z,.124,.039,.117);
            for(let j=-1;j<=1;j++)box(0x984b20,x,.926,z+.035*j,.101,.004,.011,0,.16);
          }
        }
        round(china,.48,.83,.23,.169,.018);
        round(oak,.425,.883,.244,.046,.281,.046,PI/2);
        round(wood,.425,.883,.244,.021,.459,.021,PI/2);
        round(0x8ab4b9,.818,.921,.487,.116,.183,.079);
        orb(china,.818,1.012,.487,.114,.061,.114);
      }else if(job===0){
        const brass=0xdaa953;
        round(brass,.66,.884,-.452,.095,.108,.147);
        orb(brass,.66,1.078,-.452,.16,.207,.16);
        for(const y of [.957,1.21,1.25])ring(0x935426,.66,y,-.452,.138,.017);
        round(brass,.66,1.28,-.452,.05,.118,.124);
        round(iron,.66,1.359,-.452,.041,.079);
        for(const z of [-.642,-.26])box(iron,.66,1.094,z,.056,.04,.129);
        round(brass,.498,1.017,-.452,.018,.16,.018,0,0,1.44);
        for(const x of [.445,.82]){
          round(china,x,.838,-.035,.086,.017,.07);
          round(0xaa4b1a,x,.903,-.035,.046,.113,.031);
          ring(0xeacfb1,x,.96,-.035,.047,.005);
        }
        round(china,.626,.85,.377,.217,.036,.157);
        for(let n=0;n<3;n++){
          const y=.874+n*.022;
          round(n%2?0xd49b54:0xf1c47e,.626,y,.377,.183,.021,.182);
          for(let j=0;j<7;j++)orb(0xb97134,.626+.118*sin(j),y+.011,.377+.126*cos(j),.022,.003,.016);
        }
      }else if(job===2){
        for(const z of [-.32,.32]){
          box(wood,.619,.838,z,.439,.047,.545);
          for(const s of [-1,1])for(let n=0;n<3;n++){
            box(oak,.62,.88+n*.061,z+.266*s,.46,.053,.021);
            box(n%2?oak:wood,.62+s*.218,.88+n*.061,z,.021,.053,.526);
          }
          for(let j=0;j<38;j++){
            const a=2.4*j,r=.182*Math.sqrt(j/38);
            orb([0xed9338,0xf7be49,0xc75428,0xd07622][j%4],.62+cos(a)*r,.975+.139*(1-r/.22),z+sin(a)*r*1.23,.044,.046,.045);
          }
        }
      }else if(job===4||job===9){
        for(let j=0;j<4;j++){
          box(rug[(j+1)%4],.67,.85+.06*j,-.36,.4,.063,.52);
          for(const z of [-.55,-.17])box(trim,.67,.884+.06*j,z,.404,.005,.03);
        }
        for(let i=0;i<4;i++)orb([china,trim,fabric,0xbd623a][i],.73+.09*(i%2),.904,.113+.13*i,.08);
        if(job===4){
          for(const z of [-.69,.69])round(wood,.94,.96,z,.023,.847);
          round(oak,1.01,1.31,0,.025,1.5,.025,PI/2);
          round(fabric,1.01,1.31,0,.071,1.26,.071,PI/2);
          box(fabric,1.009,.916,0,.022,.79,1.22);
          for(const z of [-.57,-.51,.51,.57])box(trim,1.009,.916,z,.036,.79,.025);
          for(const y of [.566,.643,1.142,1.203])box(trim,1.009,y,0,.04,.019,1.16);
          for(const z of [-.31,0,.31])for(const y of [.779,1.006]){
            box(iron,1.009,y,z,.037,.148,.148,PI/4);
            box(trim,1.009,y,z,.044,.113,.113,PI/4);box(fabric,1.009,y,z,.049,.066,.066,PI/4);
          }
        }
      }else if(job===10){
        for(let i=0;i<6;i++)box(i%2?china:fabric,.64,.824+i*.029,-.391,.34,.029,.44);
        box(china,.584,.82,.22,.428,.012,.49);
        for(const side of [-1,1]){
          box(0x476074,.573,.83,.212+.102*side,.227,.004,.006,0,.066*side);
          for(let i=0;i<6;i++)box(0x727176,.456+i*.039,.831,.212+.062*side,.004,.004,.074);
        }
        for(let j=-3;j<=3;j++)box(0x476074,.692,.83,.212+.028*j,.016,.004,.02);
        for(const z of [.169,.256])box(iron,.598,.831,z,.027,.003,.009);
        round(fabric,.846,.898,.493,.057,.175);
        for(let j=-2;j<=2;j++)box(j%2?trim:copper,.843+.016*j,1.02,.494,.011,.228,.011,0,0,-j*.112);
      }else if(job===1){
        for(const z of [-.355,.208]){
          round(0x65442c,.602,.843,z,.241,.068);
          round(0xd1cec0,.602,.89,z,.225,.024);
          for(let j=1;j<6;j++)ring(j%2?0x736e63:trim,.602,.902,z,j*.043,.005);
          for(let n=0;n<10;n++)ring(iron,.602+.153*cos(n*.628),.904,z+.153*sin(n*.628),.027,.003);
        }
        for(let j=0;j<4;j++)box(iron,.776,.826,.496+.037*j,.27,.018,.015);
      }else{
        round(iron,.68,.901,.402,.237,.164);
        round(0x989e9c,.68,.993,.402,.14,.029);
        round(iron,.68,1.013,.402,.042,.018);
        box(0x81312b,.642,.882,-.443,.455,.143,.334);
        box(0x5f2825,.642,1.114,-.617,.455,.34,.018);
        for(let j=0;j<5;j++)box(0xa8b6bb,.455+.086*j,.952,-.442,.025,.031,.246);
      }
    });
    if(job!==6&&job!==11)group.add(desk);
    return group;
  }
  function update(rows){
    for(const [i,node] of live)if(!rows.some(r=>r.i===i&&node.job===r.job)){
      node.g.removeFromParent();live.delete(i);
    }
    for(const r of rows){
      if(r.job===11||r.job===6||live.has(r.i))continue;
      const g=sceneFor(r.job,r.i);
      g.position.set(r.x,world.ground(r.x,r.z)??0,r.z);
      g.rotation.y=-r.a;world.scene.add(g);live.set(r.i,{job:r.job,g});
    }
  }
  function pose(model,o,p,dt,reach){
    if(model.tool)model.tool.visible=false;
    if(!model.limbs||!p.busy)return;
    const job=p.activity,t=p.clock+p.localId*3.67,atWork=!p.speed&&!p.greet&&!p.visiting&&!p.chatting;
    const cycle=.5+.5*sin(t*2.2),smile=.5+.5*cos(t*1.74);
    model.head.rotateY(.18*sin(t*1.25));
    if(p.greet||(job===11||p.chatting)&&!p.speed){
      const l=model.limbs[p.localId%2];
      const speaking=p.greet?1:max(0,sin(p.clock*1.31+p.lane)*(p.localId%2?1:-1));
      l.arm.rotation.z+=speaking*(.46+.34*smile);l.hand.rotation.z+=speaking*(.88+.31*sin(t*4.31));
      l.hand.rotation.x+=l.d*.34*speaking;l.tailor();model.react?.(cycle*speaking,p.greet===1);
    }else if(atWork){
      const low=job===7||job===5,photo=job===6;
      model.head.rotateZ(photo?.035:-.12);
      for(const limb of model.limbs){
        const s=limb.d;
        let x=photo?.24:low?.379+.115*cycle:.385+.045*sin(2.3*t+s);
        let y=photo?1.47+.06*cycle:low?.67-.088*cycle+.065*sin(t*2+s):.935+.047*cycle;
        let z=s*(photo?.075:.172)+.057*sin(t*1.8);
        if(job===1&&s>0){x=.467;z=.198;y=1.031+.074*(1+sin(t*6))}
        if(job===3&&s>0){x=.422+.024*smile;z=.34;y=.866+.039*cycle}
        if(job===5){x=.514+.02*cycle;z=.35*s;y=.747+.106*(1-cycle)}
        if(job===9){x=.378;y=.992+.031*smile;z=.12*s}
        if(job===10&&s>0){x=.424+.053*cycle;y=.913;z=.133+.05*smile}
        reach(model,limb,o.localToWorld(v(x,y,z)),s,1);
      }
    }
    const right=model.limbs[1],tool=atWork?[1,6,8,9,10].includes(job)?job:-1:p.speed&&p.returning?2:-1;
    if((model.tool?.key??-1)!==tool){
      model.tool?.removeFromParent();
      const mesh=tool<0?null:batch('tool'+tool,({box,round,orb,ring})=>{
        if(tool===6){box(iron,0,0,0,.064,.119,.178);round(iron,.055,0,0,.049,.084,.055,0,0,PI/2);orb(0x406283,.098,0,0,.009,.033,.033)}
        else if(tool===9){
          ring(oak,0,0,-.12,.131,.012);
          round(china,0,0,-.12,.128,.009);
          for(let i=0;i<8;i++)orb(rug[i%4],.061*cos(i*PI/4),.006,-.12+.061*sin(i*PI/4),.026,.005,.019);
          round(iron,-.032,.029,-.08,.003,.126,.003,.44);
        }else if(tool===2){
          box(0x96582b,0,-.225,0,.267,.269,.131);
          for(const d of [-1,1])box(0xb18752,d*.063,-.035,0,.014,.135,.018,0,0,-d*.72);
        }else{
          round(tool===10?0xcd882d:wood,0,0,0,tool===10?.008:.017,tool===10?.188:.26);
          if(tool!==10)box(iron,0,-.122,0,.144,.054,.053);
        }
      });
      if(mesh){mesh.key=tool;o.add(mesh)}
      model.tool=mesh;
    }
    if(model.tool){
      model.tool.visible=true;
      model.tool.position.copy(o.worldToLocal(right.wrist.localToWorld(v(0,-.093,0))));
      if(tool===6)model.tool.position.z-=.056;
      if(tool===10){model.tool.rotation.z=-.24;model.tool.position.y=.925;model.tool.position.x+=.018}
    }
  }
  // One batched draw at distance, with the same wardrobe and stature.
  function distant(p){
    const look=p.look,female=[0,1,3].includes(look);
    const c=[0,0x642941,0x224644,0x344667,0x594131][p.knitter]||[0x155052,0x77293b,0xd1d4d0,0x363c66,0x475667,0xb6c7cd][look];
    const scarf=[0,0xfff1d1,0xcec4b0,0xb07d76,0xadb7cf][p.knitter]||china;
    const root=batch('walker'+look+'-'+c,({round,orb,box})=>{
      round(0xb78260,0,1.418,0,.073,.174);
      orb(c,0,1.195,0,.135,.266,.192);
      if(female){
        round(c,0,.584,0,.143,.873,.264);round(trim,0,.22,0,.246,.023);
        round(0x603228,0,.972,0,.158,.053);orb(scarf,-.046,1.514,0,.12,.216,.138);
        orb(scarf,-.147,1.353,0,.072,.218,.194);
      }else{
        round(c,0,1.038,0,.166,.248,.157);
        round(0x272731,0,.855,0,.161,.156,.151);
        round(0x382a22,0,.935,0,.164,.042);
        box(0xbda480,.165,.935,0,.018,.025,.036);
        box(0x736960,.142,1.205,0,.009,.28,.009);
      }
      orb(0xbc8965,.031,1.545,0,.105,.143,.096);
      if(!female)orb(0x281f1b,0,1.624,0,.119,.086,.108);
      orb(0xc0865e,.131,1.532,0,.021,.032,.019);
      for(const z of [-1,1]){
        orb(0x3a2927,.118,1.567,z*.042,.012,.01,.019);
        orb(c,-.012,1.225,z*.198,.071,.184,.061,0,0,-.112);
        round(c,.007,.997,z*.208,.056,.256,.042,0,0,.283);
        orb(0xbb8661,.056,.837,z*.207,.047,.078,.037,0,0,.21);
        round(0x25252b,0,.472,z*.094,.085,.783,.058);
        box(0x251b17,.052,.05,z*.094,.235,.102,.12);
      }
    });
    root.castShadow=false;
    root.scale.setScalar(p.hero===3?.945:female?1:1.042);
    const mat=material.clone(),stride={value:0};
    mat.onBeforeCompile=s=>{
      s.uniforms.stride=stride;
      s.vertexShader='uniform float stride;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x+=sign(position.z)*stride*(max(0.,.88-position.y)*.245-smoothstep(.16,.20,abs(position.z))*smoothstep(.67,.83,position.y)*max(0.,1.29-position.y)*.38);');
    };
    root.material=mat;
    return {root,animate(dt,speed,action,t,actor){
      stride.value=sin(actor.clock*6.58)*min(1,speed);
      root.position.y=.026*abs(stride.value);root.rotation.z=-.034*abs(stride.value);
      root.rotation.y=.052*sin(actor.clock*1.1+actor.localId);
    },dispose(){mat.dispose()}};
  }
  // Keep one reference to the walking shader when the last pedestrian
  // disappears from view. Reuse the normal geometry cache for both variants.
  let prototypes;
  function streetModels(){
    if(!prototypes){
      const walker=distant({look:0}).root;
      prototypes=[walker,new T.Mesh(walker.geometry,material)];
    }
    return prototypes;
  }
  return {update,pose,distant,streetModels,clear:()=>update([]),live};
};
