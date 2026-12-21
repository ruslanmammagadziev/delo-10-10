// Собственный участок. Начало координат на улице у гостевого дома, фасад смотрит на -Z.
window.KubachiHomesteadModel=function(T,scene){
  const root=new T.Group();root.name='kubachi:homestead';root.position.x=98;scene.add(root);
  const cube=new T.BoxGeometry(),oval=new T.SphereGeometry(1,8,5),tube=new T.CylinderGeometry(1,1,1,10);
  const cone=new T.ConeGeometry(1,1,12),mat=new T.MeshStandardMaterial({roughness:.77});
  // Рисунок волокон вдоль каждой доски. Крупные пятна и мелкие поры не повторяются на соседних камнях.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vBoard;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBoard=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))
        +instanceMatrix[3].xyz*1.71;`);
    shader.fragmentShader=`
      varying vec3 vBoard;
      float grainHash(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float grainNoise(vec3 q){
        vec3 i=floor(q),f=fract(q);
        f=f*f*(3.-2.*f);
        vec3 a=vec3(1.,0.,0.),b=a.yxz,c=a.yzx;
        return mix(mix(mix(grainHash(i),grainHash(i+a),f.x),mix(grainHash(i+b),grainHash(i+a+b),f.x),f.y),
          mix(mix(grainHash(i+c),grainHash(i+a+c),f.x),mix(grainHash(i+b+c),grainHash(i+a+b+c),f.x),f.y),f.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float warm=smoothstep(.05,.24,diffuseColor.r-diffuseColor.b);
      float veins=grainNoise(vBoard*vec3(2.3,27.,32.)+.73*sin(vBoard.zxy*3.5));
      float flecks=grainNoise(vBoard*11.);
      diffuseColor.rgb*=.92+.16*flecks+warm*.135*(veins-.5);
    `);
  };
  const lit=new T.MeshBasicMaterial(),glazing=new T.MeshStandardMaterial({roughness:.2,metalness:.16});
  const wood=0x603522,cedar=0x985632,honey=0xd19761,ivory=0xffedc8,slate=0x314b55,ink=0x173443,gold=0xf4bc55;
  let parent,items,seed,exterior,top,indoors,bedroom,front,cow,head,tail,legs,light,terrace,plants,smoke,feed;
  const panorama=window.KubachiHighlands?.panorama;
  const picture=panorama?{geometry:new T.PlaneGeometry(1,1),material:new T.MeshBasicMaterial({map:panorama})}:null;
  // Общая линия горизонта в трёх окнах. Рамам соответствует разный участок панорамы.
  const outlook=picture&&[0,1,2].map(i=>{
    const g=new T.PlaneGeometry(1,1),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,.13+(2-i)*.29+uv.getX(j)*.157,.24+uv.getY(j)*.52);
    return {geometry:g,material:picture.material};
  });
  const matFeed=new T.MeshLambertMaterial({color:0x98a043});
  const vapor=new T.MeshBasicMaterial({color:0xfaf3e2,transparent:true,depthWrite:false,opacity:.125});
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const o=new T.Object3D();
  function group(name,host=root){
    const g=new T.Group();g.name=name;host.add(g);return g;
  }
  function batch(g,fn){
    const prev=parent,old=items;parent=g;items=new Map();fn();
    for(const [geometry,list] of items){
      const m=new T.InstancedMesh(geometry.geometry||geometry,geometry.material||mat,list.length);
      list.forEach(([mx,col],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,col);});
      m.receiveShadow=true;m.castShadow=m.material!==lit;
      if(m.computeBoundingSphere)m.computeBoundingSphere();
      g.add(m);
    }
    parent=prev;items=old;
  }
  const bulb={geometry:oval,material:lit},glass={geometry:cube,material:glazing};
  function put(geo,c,x,y,z,w,h,d,ry=0,rx=0,rz=0){
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz,'YXZ');o.updateMatrix();
    if(!items.has(geo))items.set(geo,[]);
    items.get(geo).push([o.matrix.clone(),new T.Color(c)]);
  }
  const box=(...a)=>put(cube,...a),ball=(...a)=>put(oval,...a),cyl=(c,x,y,z,r,h)=>put(tube,c,x,y,z,r,h,r);
  function flower(x,y,z,s=1){
    cyl(0xba5a38,x,y+.165*s,z,.212*s,.33*s);cyl(0xe59965,x,y+.31*s,z,.242*s,.077*s);
    for(let j=0;j<11;j++){
      const a=j*2.4,xx=x+.19*s*Math.cos(a),zz=z+.19*s*Math.sin(a);
      ball(j%2?0x537d35:0x7c973d,xx,y+.45*s,zz,.13*s,.15*s,.12*s);
      ball([0xffd37c,0xef5349,0xffede0][j%3],xx,y+(.58+.1*random())*s,zz,.08*s,.079*s,.08*s);
    }
  }
  function lantern(x,y,z){
    box(wood,x,y,z,.29,.51,.23);
    put(bulb,0xffc978,x,y,z-.06,.136,.196,.12);
    put(cone,ink,x,y+.33,z,.235,.22,.235);
    for(const s of [-1,1])box(gold,x+s*.153,y,z-.11,.024,.43,.025);
  }
  function wall(cx,z,w,y){
    box(0x917761,cx,y+1.53,z,w,3.06,.2);
    const palette=[0xc6aa8a,0xb69877,0xd9c1a3,0xbc9b77,0xd3b599,0xd0af8c];
    for(let j=0;j<11;j++){
      let k=0;
      while(k<w-.015){
        let b=.39+random()*.53;if(w-k-b<.32)b=w-k;
        box(palette[Math.floor(random()*6)],cx-w/2+k+b/2,y+.14+j*.276,z-.105,b-.014,.258,.068+random()*.056);
        k+=b;
      }
    }
    for(const s of [-1,1])for(let j=0;j<8;j++)box(j%2?0xdab994:0xe7cdab,cx+s*(w/2-.145),y+.19+.382*j,z-.065,.31,.367,.27);
  }
  function windowAt(x,y,z,trim){
    box(wood,x,y,z,1.44,1.73,.16);
    put(glass,0x577d92,x,y,z-.092,1.26,1.57,.06);
    put(glass,0x96b9c6,x,y+.43,z-.127,1.23,.58,.026);
    for(const s of [-1,1]){
      box(trim,x+s*.84,y,z,.28,1.64,.094);
      for(let j=0;j<12;j++)box(trim,x+s*.84,y-.715+j*.13,z-.07,.26,.062,.086,0,.2);
      box(ivory,x+s*.63,y,z-.15,.054,1.62,.04);
    }
    box(ivory,x,y,z-.14,.052,1.59,.05);
    box(ivory,x,y+.18,z-.15,1.3,.055,.04);
    box(cedar,x,y-.9,z-.045,1.73,.13,.43);
    box(wood,x,y+.93,z,1.75,.13,.37);
  }
  function door(x,y,z,trim){
    box(wood,x,y+1.17,z,1.67,2.34,.24);
    for(let j=-3;j<=3;j++)box(trim,x+j*.197,y+1.09,z-.14,.188,2.14,.08);
    for(const t of [.24,1.14,1.98])box(wood,x,y+t,z-.19,1.38,.085,.062);
    for(const s of [-1,1])for(let j=0;j<3;j++)box(honey,x+s*.34,y+.64+j*.49,z-.2,.2,.2,.044,0,0,.785);
    ball(gold,x-.54,y+1,z-.25,.077,.077,.077);
  }
  function roof(x,y,z,w,d){
    const angle=.31,r=w/4+.14;
    for(const s of [-1,1]){
      const xx=x+s*r,yy=y+.16+r*Math.tan(angle);
      box(wood,xx,yy-.095,z,r*2.11,.18,d+1,0,0,-s*angle);
      box(slate,xx,yy+.03,z,r*2.11,.12,d+1.06,0,0,-s*angle);
      for(let k=-d/2-.48;k<d/2+.55;k+=.33)box(0x536672,xx,yy+.118,z+k,r*2.1,.037,.034,0,0,-s*angle);
    }
    for(let k=0;k<10;k++)box(k%2?cedar:0x8c4f31,x,y+.064+k*w*.0077,z-d/2,w*(1-k*.1),w*.0087,.14);
    box(wood,x,y+.2+w*.151,z,.16,.16,d+1.13);
  }
  function railing(x,y,z,w){
    for(const h of [.13,.98])box(wood,x,y+h,z,w,.11,.13);
    for(let j=0;j<=Math.ceil(w/.19);j++){
      const xx=x-w/2+w*j/Math.ceil(w/.19);
      box(cedar,xx,y+.55,z,.068,.85,.068);
      box(honey,xx,y+.56,z,.119,.119,.095,0,0,.78);
    }
  }
  function rug(x,y,z,c,w=3.35,d=2.7){
    box(c,x,y,z,w,.036,d);
    for(const s of [-1,1]){
      box(gold,x+s*(w/2-.15),y+.026,z,.055,.014,d-.2);
      box(gold,x,y+.026,z+s*(d/2-.15),w-.24,.014,.055);
      for(let j=-9;j<=9;j++)box(ivory,x+j*w/20,y,z+s*(d/2+.046),.071,.024,.13);
    }
    for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){
      const xx=x+i*w*.264,zz=z+k*d*.254;
      for(const [a,t,col] of [[.39,.039,gold],[.29,.054,ink],[.142,.068,ivory]])box(col,xx,y+t,zz,a,.014,a,.785);
    }
  }
  const hoop=new T.TorusGeometry(1,.105,6,20),saucer=new T.CylinderGeometry(1,.86,1,32);
  const round=(c,x,y,z,r,h)=>put(saucer,c,x,y,z,r,h,r);
  function table(x,y,z){
    round(wood,x,y+.54,z,.69,.105);
    round(honey,x,y+.585,z,.693,.026);round(cedar,x,y+.605,z,.683,.021);
    cyl(wood,x,y+.3,z,.127,.57);round(wood,x,y+.047,z,.39,.083);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      box(i%2?ivory:gold,x+.632*Math.sin(a),y+.619,z+.632*Math.cos(a),.04,.006,.04,a+.78);
    }
    round(ink,x,y+.635,z,.47,.032);round(gold,x,y+.654,z,.456,.012);round(0x5a938c,x,y+.663,z,.43,.013);
    for(const s of [-1,1]){
      const u=x+.268*s;
      round(ivory,u,y+.68,z-.105,.135,.018);
      round(blueCup,u,y+.765,z-.105,.085,.147);
      for(const t of [.715,.833])round(gold,u,y+t,z-.105,.086,.009);
      round(0x652712,u,y+.84,z-.105,.078,.009);
      put(hoop,gold,u+s*.085,y+.765,z-.105,.043,.052,.048);
    }
    // Молотый медный чайник, ручка и изогнутый носик.
    ball(0xa45933,x,y+.812,z+.16,.18,.144,.18);
    for(const t of [.7,.906])round(gold,x,y+t,z+.16,.139,.019);
    ball(wood,x,y+.982,z+.16,.046,.041,.046);
    put(hoop,wood,x-.143,y+.855,z+.16,.105,.121,.091);
    put(tube,gold,x+.203,y+.853,z+.16,.034,.188,.044,0,0,-.84);
    put(tube,0xae5a2e,x+.271,y+.945,z+.16,.031,.085,.033,0,0,-.27);
    for(let i=0;i<5;i++)ball(i%2?0xc24529:gold,x+(i-2)*.089,y+.716,z-.296,.052,.043,.048);
  }
  const blueCup=0x164a5e;
  function bench(x,y,z,c){
    box(wood,x,y+.25,z,2.18,.46,.97);box(c,x,y+.71,z+.39,2.19,.89,.26);
    for(const s of [-1,1]){
      box(c,x+s*.514,y+.54,z-.12,1,.19,.76);box(c,x+s*1.08,y+.54,z,.18,.49,1.01);
      box(s>0?0xe29246:ivory,x+s*.74,y+.845,z+.13,.46,.44,.16,0,-.19,s*.19);
    }
  }
  function makeCow(){
    cow=group('Бурёнка');head=group('Голова',cow);tail=group('Хвост',cow);legs=[];
    const brown=0x773e29,white=0xffead1;
    batch(cow,()=>{
      ball(white,0,1,0,.53,.53,.91);
      for(const s of [-1,1]){
        ball(brown,s*.345,1.13,.25,.209,.39,.39);ball(0x512920,s*.31,1,-.51,.213,.37,.287);
      }
      ball(0xecab91,0,.62,-.42,.29,.22,.26);ball(brown,0,1.25,.62,.41,.48,.45);
      box(0xcf3928,0,1.136,.84,.77,.12,.35);cyl(gold,0,1.01,.97,.086,.16);
    });
    head.position.set(0,1.42,1);
    batch(head,()=>{
      ball(brown,0,0,0,.36,.37,.36);ball(white,0,0,.26,.162,.309,.147);
      ball(0xd99177,0,-.18,.358,.31,.184,.182);
      for(const s of [-1,1]){
        ball(brown,s*.45,.14,.008,.196,.079,.089,0,0,s*.28);
        put(cone,ivory,s*.235,.364,0,.072,.31,.075,0,0,-s*.44);
        ball(0x271c16,s*.22,.059,.264,.05,.059,.052);
        ball(white,s*.219,.079,.31,.017,.015,.013);
        ball(0x4a2f25,s*.129,-.17,.512,.052,.037,.022);
      }
    });
    tail.position.set(0,1.24,-.82);
    batch(tail,()=>{cyl(brown,0,-.36,0,.034,.77);ball(0x291e1c,0,-.78,0,.079,.158,.075);});
    for(const s of [-1,1])for(const k of [-1,1]){
      const leg=group('Нога',cow);legs.push(leg);leg.position.set(s*.27,.79,k*.51);
      batch(leg,()=>{cyl(white,0,-.34,0,.106,.72);cyl(0x302728,0,-.719,0,.117,.145);});
    }
  }
  function rebuild(f,owned,data){
    root.traverse(m=>{if(m.isInstancedMesh)m.dispose?.();});root.clear();seed=117;
    cow=null;plants=[];exterior=group('Фасад');front=group('Крыша');indoors=group('Гостиная');
    bedroom=group('Спальня');terrace=group('Балкон');top=group('Второй этаж');
    const style=f.host??-1;
    const accent=[0xb65134,0x306782,0xb48844,0x43684a,0x852c41,0x33676a][style%6]||0xaf6231;
    const trim=[0x246064,0x883740,0x3b5675][f.paint],cloth=[0x277576,0xa23a42,0x425480][f.paint];
    const wallTone=style<0?[0xf6d5a2,0xf3b99f,0xc8dce0][f.paint]:[0xffd89e,0x9fb6aa,0xe8b4a1,0xc0ccce,0xf4ce95][style%5],deck=f.flooring?0x835137:0xc3915e;
    const height=f.upper?6.24:3.12;
    batch(group('Участок'),()=>{
      box(0x7b8a43,0,-.127,-.14,16.92,.31,14.69);
      for(let i=0;i<30;i++)for(let j=0;j<5;j++){
        const x=(i-14.5)*.55,z=-7.24+j*.57;
        if(i<13||i>16)continue;
        box([0xd4b98d,0xb29b7b,0xc2aa86][(i+j)%3],x,.046,z,.54,.07,.554);
      }
      for(let i=0;i<9;i++)for(let s of [-1,1])box(0xc9b494,s*.49,.05,-4.53+i*.5,.97,.075,.488);
      for(const s of [-1,1]){
        for(let j=0;j<6;j++)box(j%2?0xae9473:0xbaa081,1.34*s,.125+j*.226,-7.42,.47,.217,.47);
        box(wood,s*1.34,1.43,-7.42,.58,.111,.61);put(bulb,0xffde92,s*1.34,1.59,-7.42,.14,.14,.14);
        for(let i=0;i<30;i++)box(i%3===0?wood:cedar,s*(1.72+i*.228),.54,-7.41,.183,.99+.072*Math.sin(i*.6),.093);
        for(const y of [.25,.79]){
          box(wood,s*5,y,-7.45,6.79,.097,.12);box(wood,s*8.37,y,-.18,.12,.1,14.49);
        }
        for(let i=0;i<13;i++)box(cedar,s*8.37,.55,-7.39+1.2*i,.14,1.1,.146);
        flower(s*1.77,.045,-6.8,1.32);
        for(let i=0;i<14;i++)ball(i%2?0x4c672c:0x758640,s*(2.25+i*.433),.34,-7.11,.31,.33+random()*.28,.37);
      }
      for(let j=0;j<38;j++)ball(j%2?0x66793a:0x465e2f,-8+j*.43,.55,6.63,.61,.64+random()*.4,.55);
      for(const x of [-7.6,7.08]){
        cyl(wood,x,1.39,6.29,.17,2.78);
        for(let j=0;j<32;j++){
          const a=j*2.4,b=1.24*random();
          ball([0xc37931,0xea9935,0xbb5629,0xeeb047][j%4],x+b*Math.sin(a),2.72+random()*1.37,6.29+b*Math.cos(a),.62,.65,.65);
        }
      }
      // Луговые травы и полевые цветы у ограды.
      for(let i=0;i<214;i++){
        const x=(i%2?1:-1)*(7.44+random()*.79),z=-6.68+random()*12.72;
        if(f.cow&&x>0&&z<-.78)continue;
        const h=.078+random()*.17;
        put(cone,i%3?0x94a64a:0x637f33,x,h*.5+.04,z,.066,h,.058,random(),.25,.28);
        if(i%7===0)ball(i%2?0xffcf60:ivory,x,h,z,.069,.04,.068);
      }
      if(f.well){
        for(let j=0;j<5;j++)for(let i=0;i<14;i++){
          const t=(i+j*.5)*Math.PI/7;
          box([0xb69e87,0xdac3a0,0x998673][(i+j)%3],3.42+.77*Math.sin(t),.142+j*.18,-4.68+.77*Math.cos(t),.335,.17,.235,t);
        }
        cyl(0x396878,3.42,.62,-4.68,.71,.05);
        for(const s of [-1,1]){box(wood,3.42+s*.8,1.39,-4.68,.11,2.13,.123);box(0x9a4933,3.42+s*.545,2.49,-4.68,1.31,.13,2.23,0,0,-s*.41);}
        put(tube,cedar,3.42,1.69,-4.68,.11,1.95,.11,0,0,Math.PI/2);cyl(honey,3.42,1.37,-4.68,.02,.65);cyl(slate,3.42,1.03,-4.68,.193,.273);
      }
      if(f.cow){
        for(const x of [5.44,8.18])for(const z of [-6.6,-1.13])box(wood,x,.68,z,.15,1.31,.15);
        for(const y of [.5,.97])for(const z of [-6.6,-1.13])box(honey,6.8,y,z,2.88,.116,.09);
        for(let i=0;i<4;i++)box(0xe8b951,6+i*.48,.35,-1.62,.48,.6,.69);
        box(wood,5.69,.33,-4.1,.62,.56,1.28);feed=new T.Mesh(cube,matFeed);feed.position.set(5.69,.655,-4.1);feed.scale.set(.53,.16,1.21);root.add(feed);
      }
    });
    if(f.cow)makeCow();
    for(let j=0;j<(f.garden?2:1);j++){
      const x=-3.49-2.53*j;
      batch(group('Грядка'),()=>{
        box(0x633d26,x,.098,-4.16,1.93,.22,3.63);
        for(const s of [-1,1]){
          box(cedar,x+s*.99,.21,-4.16,.11,.33,3.8);
          box(honey,x,.21,-4.16+s*1.83,2.05,.31,.112);
        }
        for(let i=-1;i<=1;i++)box(0x81502d,x+i*.59,.19,-4.16,.46,.139,3.49);
      });
      const g=group('Урожай');g.position.set(x,.23,-4.16);plants.push(g);
      batch(g,()=>{
        for(let i=0;i<15;i++){
          const u=(i%3-1)*.59,v=(Math.floor(i/3)-2)*.657;
          cyl(0x668136,u,.32,v,.018,.65);
          for(let k=0;k<7;k++){
            const a=k*2.4;
            ball(k%2?0x739643:0x486d2c,u+.12*Math.cos(a),.167+k*.069,v+.12*Math.sin(a),.18,.049,.09,-a,0,.35);
          }
          for(const s of [-1,1])ball(j?0xf5be42:0xdf4729,u+.105*s,.41+.142*s,v-.11,.11,.12,.11);
        }
      });
    }
    for(const g of [exterior,front,top,indoors,bedroom,terrace])g.position.y=.22;
    batch(group('Цоколь'),()=>{
      box(0x8c7564,f.wing?-1.43:0,.13,2.71,f.wing?11.46:8.58,.34,6.04);
      for(let j=0;j<3;j++)box(0xcab099,0,.075+j*.094,-1.044+.239*j,1.97,.113,.36);
    });
    batch(exterior,()=>{
      wall(0,-.24,8.54,.06);door(0,.07,-.44,trim);
      for(const s of [-1,1]){windowAt(s*2.56,1.67,-.455,trim);lantern(s*1.19,1.92,-.48);flower(s*1.34,.07,-1.16,1.27);}
      if(!f.balcony)box(wood,0,2.79,-.91,3.18,.138,1.57,0,-.16);
      if(f.wing){wall(-5.68,-.16,2.93,.06);windowAt(-5.63,1.64,-.38,trim);roof(-5.65,3.12,2.63,3.03,5.73);}
    });
    batch(front,()=>{
      roof(0,height,2.69,8.71,6.16);
      box(0x967461,2.65,height+1.53,3.71,.67,2.12,.67);
      box(slate,2.65,height+2.58,3.71,.91,.16,.91);
    });
    smoke=new T.InstancedMesh(oval,vapor,7);smoke.frustumCulled=false;front.add(smoke);
    batch(top,()=>{
      wall(0,-.24,8.54,3.15);
      for(const x of [-2.57,2.57])windowAt(x,4.72,-.455,trim);
      if(f.balcony)door(0,3.18,-.44,trim);else windowAt(0,4.72,-.455,trim);
    });
    batch(terrace,()=>{
      box(wood,0,3.03,-1.22,8.76,.22,2.38);
      for(let i=0;i<37;i++)box(i%2?cedar:honey,(i-18)*.23,3.16,-1.21,.224,.056,2.31);
      railing(0,3.22,-2.34,8.48);
      for(const s of [-1,1]){
        box(wood,s*4.17,3.11,-2.29,.177,6.15,.179);
        box(wood,s*4.17,3.68,-1.37,.14,.83,1.9);
        if(f.pots)for(let j=0;j<3;j++)flower(s*(3.7-j*.46),4.22,-2.33,.88);
      }
      if(f.tea){bench(-2.57,3.18,-1.08,cloth);table(1.96,3.18,-1.46);}
    });
    function shell(y,w){
      const x=4.25-w/2;
      for(let j=0;j<23;j++)box(j%3===0?deck:f.flooring?0x95694a:0xd2a072,x,y+.044,-.143+j*.26,w,.1,.254);
      for(const s of [-1,1])box(wallTone,x+s*(w/2-.091),y+1.57,2.71,.19,3.06,5.96);
      box(wallTone,x,y+1.57,5.65,w,3.06,.19);
      for(let j=0;j<6;j++)box(wood,x-w/2+.22+(w-.44)*j/5,y+1.59,5.49,.145,3,.14);
      for(const t of [.19,3.01])box(wood,x,y+t,5.45,w,.17,.17);
      for(const xx of [-2.57,0,2.57]){
        windowAt(xx,y+1.88,5.36,trim);
        if(outlook)put(outlook[1+Math.sign(xx)],0xd9d4c8,xx,y+1.88,5.228,1.23,1.53,1,Math.PI);
        for(const s of [-1,1]){
          box(wood,xx+s*.638,y+1.88,5.153,.054,1.61,.065);
          for(let j=0;j<5;j++){
            const u=xx+s*(.79-j*.05);
            box(j%2?0xf6dbb1:0xd9ad86,u,y+1.86,5.103-.032*(j%2),.062,1.77,.092);
            box(accent,u,y+1.34,5.024,.059,.081,.04);
          }
        }
        box(wood,xx,y+1.88,5.15,.049,1.61,.04);
        box(wood,xx,y+2.15,5.15,1.3,.055,.04);
        box(wood,xx,y+2.79,5.09,1.94,.09,.105);
        box(honey,xx,y+.99,5.11,1.87,.098,.37);
        if(style>=0&&xx===2.57)flower(xx+.35,y+1.05,5.07,.55);
      }
      for(let k=0;k<33;k++)box(k%2?wood:cedar,x-w*.5+(k+.5)*w/33,y+.47,5.45,w/33-.009,.75,.145);
      box(honey,x,y+.842,5.34,w,.074,.13);
      for(const xx of [-1.285,1.285]){
        box(wood,xx,y+1.94,5.34,.51,1.75,.07);
        box(accent,xx,y+1.94,5.288,.455,1.62,.056);
        for(let j=-2;j<=2;j++){
          const height=y+1.94+j*.318;
          box(ivory,xx,height,5.25,.207,.207,.02,0,0,.785);
          box(j%2?gold:ink,xx,height,5.23,.134,.134,.02,0,0,.785);
        }
      }
      for(const s of [-1,1])box(wood,x+s*(w/2-.08),y+1.55,-.22,.24,3.11,.24);
    }
    batch(indoors,()=>{
      shell(.04,f.wing?11.42:8.54);
      const shift=f.layout?.94:0;
      bench(1.21-shift,.14,4.56,style<0?cloth:accent);
      for(const s of [-1,1]){
        const u=1.21-shift+s*.74;
        for(let j=-1;j<=1;j++)box(s>0?0x833220:ink,u+j*.113,1.006,4.59,.074,.074,.022,0,-.19,.785);
        if(style>=0&&((style%3)!==1||s===1)){
          const a=1.21-shift+1.49*s;
          box(wood,a,.5,4.71,.53,.735,.47);
          box(honey,a,.88,4.71,.57,.063,.53);
          if((s===1)!==!!(style%2))flower(a,.91,4.71,.88);else lantern(a,1.21,4.7);
        }
      }
      table(1.08-shift,.17,3.18);
      if(owned(1))rug(1.09-shift,.16,3.3,0x9d3544);
      if(owned(0))for(let i=0;i<3;i++)flower(-1.35-(f.layout?.39:0)-i*.43,.15,4.59,1);
      if(owned(2))for(const x of [-1.27,3.54])lantern(x,2.32,5.23);
      if(owned(3))for(let i=0;i<25;i++)put(bulb,i%3?0xffd475:0xff6754,(i-12)*.315,2.67+.0022*(i-12)**2,4.87,.074,.096,.074);
      box(wood,3.52,.58,2.29,.88,.85,2.08);
      for(const z of [1.69,2.29,2.89]){box(cedar,3.05,.59,z,.09,.71,.54);ball(gold,2.98,.64,z,.041,.041,.041);}
      if(data.cases?.solved[0]&&!f.souvenir0){
        // Серебряная миниатюра с бойницами на отдельной подставке.
        const x=3.41,z=1.56;
        cyl(wood,x,1.06,z,.275,.075);
        cyl(0xa8b8c4,x,1.40,z,.191,.64);
        for(const y of [1.11,1.63,1.71])cyl(gold,x,y,z,.207,.026);
        for(let i=0;i<9;i++){
          const a=i*2*Math.PI/9;
          box(0xdde8ec,x+.167*Math.sin(a),1.762,z+.167*Math.cos(a),.081,.098,.082,a);
          if(i%2)box(ink,x+.193*Math.sin(a),1.48,z+.193*Math.cos(a),.033,.096,.017,a);
        }
      }
      if(picture&&data.cases?.solved[1]&&!f.souvenir1){
        box(wood,3.98,1.97,4.31,.112,1.08,1.93);
        box(gold,3.91,1.97,4.31,.046,.952,1.81);
        box(ivory,3.87,1.97,4.31,.044,.872,1.73);
        put(picture,0xffffff,3.84,1.97,4.31,1.57,.72,1,-Math.PI/2);
      }
      if(owned(4)){ball(0xb8d1d8,3.41,1.34,2.11,.245,.319,.245);cyl(0xc3dae2,3.41,1.67,2.11,.137,.29);}
      if(owned(5)){const x=f.upper?-1.65:-2.93;const z=f.layout?3.1:1.05;box(cloth,x,.43,z,1.16,.59,.87);box(wood,x,.78,z,1.24,.134,.93);}
      if(owned(6)){box(wood,4.01,2,2.33,.11,1.65,2.06);box(ink,3.94,2,2.33,.068,1.44,1.85);ball(gold,3.89,2.15,2.57,.044,.32,.32);}
      if(owned(7)){
        const x=f.upper?-1.65:-3.32,z=f.layout?1.05:3.1;
        box(wood,x,.55,z,1.33,1,1.23);box(honey,x,1.12,z,1.43,.1,1.36);
        for(const s of [-1,1])cyl(0xb2bebe,x+s*.27,1.27,z+.07,.16,.22);
      }
      if(f.paltar){
        box(wood,.38,2.14,5.25,.69,1.09,.075);
        ball(0x242024,.38,2.23,5.14,.258,.353,.12);
        for(const s of [-1,1]){
          for(let j=0;j<16;j++){
            const a=j*Math.PI/8;
            ball(0xeaddb9,.38+s*.105+.09*Math.sin(a),2.29+.114*Math.cos(a),5.012,.023,.023,.024);
          }
          box(0xeaddb9,.38+s*.081,2.08,5.018,.199,.04,.035,0,0,s*.5);
          box(0xeaddb9,.38+s*.095,1.91,5.09,.239,.045,.034,0,0,s*.49);
        }
      }
      if(f.familyMark){
        box(cedar,-2.24,1.82,5.25,1.48,.98,.075);
        box(0x4d706d,-2.24,1.82,5.19,1.31,.8,.06);
        for(const side of [-1,1])for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          box(side<0?gold:0xd5dfe0,-2.24+side*.268+Math.sin(a)*.22,1.82+Math.cos(a)*.22,5.13,.1,.1,.06,0,0,a);
        }
      }
      if(f.weddingBands){
        box(0x8b2431,3.46,1.08,2.31,.48,.11,.33);
        for(const side of [-1,1])for(let i=0;i<16;i++){
          const a=i*Math.PI/8;
          ball(gold,3.45+side*.104+Math.cos(a)*.083,1.17,2.31+Math.sin(a)*.083,.025,.03,.025);
        }
      }
      const gifts=data.town.trust;
      if(gifts[0]>=2)for(let k=0;k<5;k++)ball(k%2?0xe9502c:gold,1-shift+.19*Math.cos(k*2),.89,3.18+.19*Math.sin(k*2),.087,.09,.087);
      if(gifts[1]>=2){ball(gold,3.5,1.39,1.53,.21,.29,.21);cyl(gold,3.5,1.71,1.53,.14,.21);}
      if(gifts[2]>=2){box(ink,3.41,1.23,2.82,.3,.4,.54);ball(0xbdd2dc,3.22,1.23,2.82,.105,.142,.142);}
      if(data.days>=7){cyl(wood,3.49,1.1,3.16,.182,.15);cyl(gold,3.49,1.29,3.16,.05,.31);ball(gold,3.49,1.52,3.16,.179,.176,.179);}
      if(style<0){
        // По одному звену за каждый круг интересов, с которым подружился игрок.
        const seals=data.town.memory?.seals||[];
        for(const [j,k] of seals.entries()){
          const x=1.21-shift+(j-3.5)*.186;
          const c=[0x9c2342,0x4f8741,0x325974,0x75a29d,0xc9743b,0x364d8f,0x6a3879,0xd1b478][k];
          box(gold,x,.73,3.96,.121,.121,.04,0,0,.785);
          box(c,x,.73,3.93,.093,.093,.035,0,0,.785);
        }
      }
      if(data.pattern)for(let j=0;j<7;j++)box(0xd7e4ed,1.64,2.12,5.28,.14,.75,.15,0,0,j*Math.PI/7);
      if(f.wing){
        box(wood,-6.29,.62,3.46,1.42,1.03,3.68);box(ivory,-6.29,1.17,3.46,1.48,.097,3.71);
        for(let i=0;i<4;i++){cyl(ink,-6.11,1.25,2.18+i*.6,.25,.073);cyl(i%2?cedar:gold,-6.11,1.41,2.18+i*.6,.179,.274);}
        box(cedar,-5.69,2.18,5.24,2.27,.83,.52);
        for(let j=0;j<3;j++){
          const x=-6.43+j*.74;
          box(wood,x,2.18,4.945,.688,.77,.096);
          box(honey,x,2.18,4.886,.548,.594,.048);
          ball(gold,x+.184,1.958,4.842,.043,.043,.043);
          const z=2.2+j*1.27;
          box(cedar,-5.559,.648,z,.066,.867,1.126);
          box(gold,-5.512,.886,z,.051,.042,.35);
        }
      }
      if(f.upper)for(let j=0;j<11;j++)box(cedar,-3.35,.24+j*.262,.48+j*.34,1.25,.22,.368);
    });
    batch(bedroom,()=>{
      shell(3.13,8.54);
      box(wood,1.76,3.56,3.37,2.73,.56,3.56);box(ivory,1.76,3.91,3.37,2.59,.22,3.49);
      box(cloth,1.76,4.03,2.87,2.63,.18,2.46);
      box(ivory,1.76,4.117,4.01,2.644,.064,.192);
      for(const z of [1.83,2.33])box(honey,1.76,4.133,z,2.64,.024,.036);
      for(let j=-4;j<=4;j++){
        box(ivory,1.76+j*.28,4.138,2.08,.157,.024,.157,.785);
        box(cedar,1.76+j*.28,4.154,2.08,.086,.018,.086,.785);
      }
      box(wood,1.76,4.05,5.061,2.92,1.28,.17);
      for(let j=0;j<11;j++)box(cedar,.46+.26*j,4.41,4.958,.21,.42,.075);
      for(const x of [.32,3.2]){cyl(wood,x,4.1,5.06,.091,1.41);ball(gold,x,4.81,5.06,.108,.104,.108);}
      for(const x of [1.14,2.38])ball(ivory,x,4.16,4.46,.55,.167,.39);
      rug(-1.97,3.27,2.77,cloth,2.56,3.51);
      box(wood,-3.33,4.37,4.68,1.32,2.32,1.05);
      for(const s of [-1,1]){
        box(cedar,-3.33+s*.307,4.37,4.13,.574,2.16,.094);
        box(wood,-3.33+s*.307,4.6,4.07,.45,1.45,.055);
        ball(gold,-3.33+s*.089,4.27,4.012,.048,.048,.048);
      }
      box(honey,-3.33,5.56,4.65,1.43,.13,1.21);
      lantern(3.47,5,5.23);
    });
    // Keep the light count stable as the plot leaves the camera frustum.
    if(!light){ light=new T.PointLight(0xffcf8b,1.45,8);scene.add(light); }
    light.position.set(98,2.65,2.7);
  }
  function update(f,inside,t){
    exterior.visible=inside!==1;front.visible=!inside;top.visible=!!f.upper&&!inside;
    indoors.visible=true;bedroom.visible=!!f.upper&&inside!==1;
    terrace.visible=!!f.balcony&&inside!==1;

    light.visible=true;light.position.set(98,inside===2?5.88:inside?2.82:4.4,inside?2.7:-4);
    light.intensity=inside?.92:1.29;light.distance=inside?8:11;
    plants.forEach((g,i)=>{g.visible=!!f.beds[i];g.scale.y=.19+.81*Math.max(0,Math.min(1,1-(f.beds[i]-Date.now())/(f.well?20000:45000)));});
    if(!inside){
      for(let i=0;i<smoke.count;i++){
        const u=(i/smoke.count+t*.235)%1,a=.12+.35*Math.sin(Math.PI*u);
        o.position.set(2.65-u*u*1.66+.14*Math.sin(t*2+u*4), (f.upper?9.14:6.02)+u*2.94,3.71+.21*Math.cos(t+u));
        o.rotation.set(0,0,0);o.scale.setScalar(a*(1-u*u));o.updateMatrix();smoke.setMatrixAt(i,o.matrix);
      }
      smoke.instanceMatrix.needsUpdate=true;
    }
    if(cow){
      feed.visible=f.dairy>Date.now();
      cow.position.set(6.88,.053,-3.95+.64*Math.sin(t*.61));cow.rotation.y=-1.77+.35*Math.sin(t*.61);
      head.rotation.set(.28+.44*Math.sin(t*1.27),.17*Math.sin(t*.8),.055*Math.sin(t*1.5));
      tail.rotation.z=.51*Math.sin(t*3.5);
      legs.forEach((l,k)=>l.rotation.x=.095*Math.sin(t*4)*(k===1||k===2?1:-1));
    }
  }
  return {root,rebuild,update};
};
