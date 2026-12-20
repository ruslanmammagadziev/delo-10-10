window.KubachiMotors=function(T){  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.08});
  KubachiView.lacquer(mat);
  // Общая эмаль и стекло в одном проходе. Скользящий блик следует за камерой.
  const lacquer=mat.onBeforeCompile;
  mat.onBeforeCompile=function(shader,renderer){
    lacquer.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
      if(distance(diffuseColor.rgb,vec3(37.,68.,88.)/255.)<.004){
        float horizon=smoothstep(-.17,.46,reflected.y);
        float streak=smoothstep(.84,.99,abs(dot(reflected,normalize(vec3(.48,.52,.74)))));
        vec3 reflection=mix(vec3(.052,.101,.124),vec3(.34,.52,.62),horizon);
        outgoingLight=mix(outgoingLight,lit*tint*(reflection*(.8+.55*fres)+.13*streak),.78);
      }
      #include <output_fragment>`);
  };
  const rubber=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
  const round=new T.SphereGeometry(1,9,7);
  const dark=0x182632,chrome=0xbecad0,glass=0x254458,ivory=0xf9ead6;
  const batch=KubachiBatch(T);
  const tyre=new T.TorusGeometry(.235,.071,8,26);
  const circle=new T.CylinderGeometry(1,1,1,20);
  function wheels(){
    const b=batch();
    for(const s of [-1,1]){
      const tire=new T.CylinderGeometry(.29,.29,.17,28);
      const disk=new T.CylinderGeometry(.198,.198,.2,16);
      for(const z of [0]){
        b.add(tire,0x181c21,s*.73,0,z,1,1,1,0,0,Math.PI/2);
        b.add(tyre,0x181c21,s*.767,0,z,1,1,1,0,Math.PI/2);
        b.add(disk,chrome,s*.737,0,z,1,1,1,0,0,Math.PI/2);
      }
      tire.dispose();disk.dispose();
    }
    return b.finish();
  }
  const wheelGeo=wheels(),atlas=KubachiAtlas.garage(T);
  function body(color,type){
    const b=batch(),box=b.box,van=type===1,truck=type===2,wedding=type===3,classic=type===4,niva=type===5,bus=type===6,hatch=type===7;
    const boxy=bus||niva,old=classic||boxy;
    // Скруглённые углы и сужение к крыше.
    function hull(col,levels){
      const points=[],faces=[];
      for(const [y,x,z1,z2] of levels){
        const edge=Math.min(.13,(z2-z1)*.15);
        points.push(-x+edge,y,z1,x-edge,y,z1,x,y,z1+edge,x,y,z2-edge,x-edge,y,z2,-x+edge,y,z2,-x,y,z2-edge,-x,y,z1+edge);
      }
      for(let i=0;i<levels.length-1;i++)for(let j=0;j<8;j++){
        const a=8*i+j,k=i*8+(j+1)%8;
        faces.push(a,a+8,k,k,a+8,k+8);
      }
      const t=8*(levels.length-1);
      for(let j=1;j<7;j++)faces.push(t,t+j+1,t+j,0,j,j+1);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(faces);g.computeVertexNormals();
      b.add(g,col,0,0,0,1,1,1);g.dispose();
    }
    const base=bus?.99:niva?.946:classic?.829:hatch?.811:.868;
    const end=truck?-.22:van||boxy?-1.74:classic?-1.09:hatch?-1.66:-1.36;
    const top=bus?1.935:van?1.69:niva?1.58:classic?1.33:hatch?1.29:1.36;
    const front=bus?1.755:van?1.47:niva?.97:classic?.99:hatch?1.18:1.06;
    const back=end+(truck||van||boxy?.065:classic?.257:hatch?.417:.39);
    const rake=bus?.112:classic?.292:hatch?.543:.385,roof=front-rake;
    hull(color,[[.238,.728,-1.72,1.7],[.424,.81,-1.812,1.82],[base-.099,.819,-1.817,1.78],[base,.761,-1.754,old?1.75:1.61]]);
    hull(glass,[[base-.012,.759,end,front],[top,.667,back,roof]]);
    hull(van||bus?ivory:color,[[top-.02,.703,back-.056,roof+.047],[top+.047,.687,back-.02,roof],[top+.072,.599,back+.047,roof-.04]]);
    if(bus){
      hull(color,[[1.65,.715,-1.729,1.705],[1.84,.706,-1.725,1.695],[1.946,.678,-1.7,1.658]]);
      hull(color,[[.986,.786,-1.769,1.775],[1.154,.763,-1.756,1.764]]);
      for(const s of [-1,1]){
        box(dark,s*.81,1.197,1.545,.156,.027,.023);
        box(chrome,s*.909,1.284,1.545,.119,.19,.057);
        box(glass,s*.909,1.284,1.515,.107,.175,.008);
        box(color,s*.327,1.784,1.706,.604,.083,.024,-.07);
        box(dark,s*.362,1.18,1.764,.508,.017,.016,.02,0,s*.085);
      }
      box(color,0,1.041,1.739,1.49,.196,.085);
      box(color,0,1.5,1.695,.05,.83,.065,-.115);
      box(color,0,1.432,-1.719,.099,.923,.096,.06);
      for(const s of [-1,1]){
        box(color,s*.731,1.44,.84,.093,.927,.373,0,0,s*.087);
        box(color,s*.722,1.41,-1.29,.102,.899,.47,0,0,s*.09);
        for(let j=0;j<4;j++)box(dark,s*.77,1.32+.042*j,-1.323,.015,.016,.25);
      }
    }
    if(!niva)for(const s of [-1,1]){
      const arch=new T.TorusGeometry(.324,.019,5,22,Math.PI);
      for(const z of [-1.14,1.14])b.add(arch,old?chrome:dark,s*.823,.304,z,1,1,1,0,Math.PI/2);
      arch.dispose();
    }
    if(niva){
      for(const s of [-1,1]){
        box(dark,s*.814,.396,0,.055,.119,2);
        box(color,s*.703,1.256,-1.553,.137,.662,.24,0,0,s*.13);
        box(dark,s*.543,1.699,-.32,.044,.069,1.97);
        for(const z of [-1.14,1.14]){
          const arch=new T.TorusGeometry(.338,.038,5,16,Math.PI);
          b.add(arch,dark,s*.801,.31,z,1,1,1,0,Math.PI/2);arch.dispose();
        }
      }
      for(const z of [-1.02,.37])box(chrome,0,1.737,z,1.22,.046,.067);
      box(dark,0,.96,-1.772,1.42,.069,.046);
    }
    if(hatch)box(color,0,top+.052,back-.09,1.368,.057,.167);
    if(classic){
      box(dark,0,.619,1.791,1.463,.228,.065);
      for(const y of [.514,.731])box(chrome,0,y,1.823,1.472,.018,.033);
    }
    if(old)for(const s of [-1,1]){
      for(const x of classic?[.46,.646]:[.558]){
        b.add(circle,chrome,s*x,.619,1.837,.101,.038,.101,Math.PI/2);
        b.add(circle,ivory,s*x,.619,1.862,.078,.026,.078,Math.PI/2);
      }
      if(niva||bus)box(0xffa339,s*.592,.797,1.801,.231,.056,.033);
    }
    // Кромки капота, облицовка радиатора и ребра рассеивателей.
    if(!bus){
      for(const s of [-1,1]){
        box(color,s*.508,base+.004,(front+1.64)*.5,.038,.016,Math.max(.085,1.64-front));
        box(dark,s*.647,base+.001,(front+1.594)*.5,.007,.004,Math.max(.08,1.594-front));
      }
    }
    if(old){
      const center=classic?.62:.55;
      box(chrome,0,center,1.843,.108,.131,.024);
      box(classic?0x9f1f21:0x23426a,0,center,1.859,.085,.105,.016);
      box(ivory,0,center,1.871,.048,.046,.009,0,0,Math.PI/4);
      for(const s of [-1,1])for(const x of classic?[.46,.646]:[.558]){
        for(let j=-2;j<=2;j++)box(chrome,s*x+.021*j,.619,1.878,.004,.102,.005);
      }
    }
    // Передняя решётка, дворники, задние фонари и уплотнители.
    for(const s of [-1,1]){
      const y=base+.063;
      box(dark,s*.286,y,front-rake*.078,.56,.014,.027,0,.02,.126);
      box(chrome,s*.809,base-.113,-.232,.014,.017,2.76);
      box(0xffa12b,s*.475,.704,-1.838,.123,.049,.015);
      const lock=bus?.912:truck?.12:-.03;
      for(const z of [lock,...(classic||wedding||type===0?[-.83]:[])]){
        box(dark,s*.813,.719,z,.027,.039,.151);
        box(chrome,s*.831,.723,z,.016,.022,.133);
        b.add(round,chrome,s*.833,.68,z-.025,.005,.011,.011);
      }
      for(const z of [lock-.117,front-.178])box(0x38414a,s*.815,.625,z,.012,.284,.009);
      if(classic||niva||hatch)box(dark,s*.812,.417,0,.036,.043,1.68);
      if(niva||bus)box(dark,s*.79,.272,-1.449,.132,.194,.033);
      if(bus){
        box(chrome,s*.323,.85,1.788,.327,.038,.034);
        box(dark,s*.817,.492,-.517,.066,.08,1.88);
        box(chrome,s*.827,.877,-.45,.044,.032,.293);
      }
    }
    box(dark,0,.55,1.794,.79,.18,.044);
    for(let j=0;j<3;j++)box(chrome,0,.507+j*.043,1.82,.72,.014,.015);
    for(const s of [-1,1]){
      box(old?chrome:dark,0,.369,s*1.786,1.5,.099,.108);
      box(ivory,0,s>0?.36:.573,s*1.851,.402,.113,.02);
      box(dark,s*.81,.495,0,.022,.073,2.97);
      box(chrome,s*.794,.779,-.13,.018,.032,2.84);
      for(const z of (bus?[-1.5,-.608,.275,1.024]:van?[-1.38,-.59,.22,.9]:truck?[-.14]:niva?[-1.37,-.32]:[back+.061,-.145])){
        box(van?ivory:color,s*.716,(top+base)/2,z,.075,top-base+.036,.074,0,0,s*Math.atan(.09/(top-base)));
      }
      if(!bus){
      box(dark,s*.774,.915,front-.225,.142,.038,.062);
      b.add(round,old?chrome:color,s*.854,.961,front-.22,.112,.067,.076);
      b.add(round,glass,s*.856,.961,front-.274,.095,.054,.019);
      }
      box(0xff9d38,s*.715,.655,1.806,.057,.089,.026);
      box(ivory,s*.59,.66,-1.829,.131,.043,.013);
      box(chrome,s*.51,.29,-1.83,.102,.075,.156);
      box(dark,s*.51,.29,-1.913,.079,.051,.014);
      box(dark,s*.803,.636,front-.68,.026,.25,.013);
      for(let j=0;j<5;j++)box(dark,s*(.028+j*.032),.57,-1.866,.016,.06,.008);

      box(dark,s*.57,.61,1.76,.35,.205,.076);
      box(0xbc3422,s*.58,.653,-1.8,.332,.19,.043);
      box(color,s*.631,(top+base)/2,front-rake/2,.083,Math.hypot(top-base,rake),.068,-Math.atan2(rake,top-base));
      box(color,s*.635,(top+base)/2,(back+end)*.5,.107,Math.hypot(top-base,back-end),.069,Math.atan2(back-end,top-base));
      if(van)box(dark,s*.512,top+.117,-.23,.047,.097,2.17);
      if(truck)box(color,s*.716,.925,-.996,.108,.192,1.45);
      if(wedding){
        box(0xffd5b2,s*.33,.893,1.32,.064,.025,.86,0,-s*.83);
        for(let j=0;j<3;j++)b.add(round,j===1?ivory:0xd93042,s*.819,.884,.18*j-.3,.086,.084,.088);
      }
    }
    if(van){
      for(const z of [-1.12,.4])box(chrome,0,top+.18,z,1.22,.055,.085);
      box(0xb86031,-.24,top+.357,-.34,.57,.307,1.33);
      box(0x287874,.319,top+.31,-.31,.49,.255,1.15);
      for(const z of [-.77,.065])box(0x453532,0,top+.506,z,1.014,.029,.068);
    }
    if(truck){
      box(0x723f2b,0,.881,-1,.98,.053,1.3);
      for(let i=0;i<3;i++)for(let j=0;j<4;j++)b.add(round,(i+j)%2?0xf4a333:0xb0c841,(i-1)*.358,1.014,-.51-j*.331,.179,.179,.171);
      box(color,0,.96,-1.673,1.516,.221,.109);
    }
    if(wedding)for(let j=-1;j<=1;j++)b.add(round,j===0?0xe33559:ivory,j*.107,.94,1.58,.104,.098,.114);
    return {geometry:b.finish(),trim:atlas.details(type)};
  }
  const lamps=new T.MeshBasicMaterial({color:0xffebae,transparent:true,opacity:.66}),brakes=new T.MeshBasicMaterial({color:0xff3420,transparent:true,opacity:.74});
  function pair(z,y,w,h){
    const b=batch();for(const side of [-1,1])b.box(ivory,.57*side,y,z,w,h,.035);
    return b.finish();
  }
  const head=pair(1.806,.616,.277,.136),tail=pair(-1.835,.653,.304,.139);
  function makeCar(color,type,root=new T.Group()){
    const group=new T.Group();root.add(group);
    const {geometry,trim}=body(color,type);
    const shell=new T.Mesh(geometry,mat),tires=new T.Mesh(wheelGeo,rubber);
    shell.add(trim);tires.add(atlas.wheels(type));
    shell.castShadow=shell.receiveShadow=true;const rear=tires.clone();tires.position.set(0,.302,1.14);rear.position.set(0,.302,-1.14);
    const beam=new T.Mesh(head,lamps),stop=new T.Mesh(tail,brakes);stop.visible=false;
    if(type>=4&&type<=6){
      const lights=batch();
      for(const s of [-1,1])for(const x of type===4?[.46,.646]:[.558])
        lights.add(circle,ivory,s*x,.619,1.888,.075,.013,.075,Math.PI/2);
      beam.geometry=lights.finish();
    }
    group.add(shell,tires,rear,beam,stop);
    return {group,shell,stop,beam,tires,rear,type,speed:3,wait:0,box:{type:'box',w:1.66,d:3.66,off:true}};
  }



  function player(id,kit){
    const spec=KubachiGarage.find(s=>s[0]===id),S={spin:0,steer:0,v:0},color=spec[2];
    if(id==='bike'||id==='trail'){
      const bike=WORLD.Bike.create({THREE:T,kit,color,sport:id==='trail'}),D=bike.D;
      bike.outline.visible=false;
      bike.shadowProxy.visible=false;
      bike.mesh.castShadow=true;
      bike.mesh.frustumCulled=false;
      const pace=id==='trail'?8.7:6.3;
      return {S,root:bike.group,kind:id,body:bike.lean,cycle:true,heroSeat:new T.Vector3(...D.heroRoot),
        doorL:new T.Vector3(.82,0,0),doorR:new T.Vector3(-.82,0,0),
        driveCfg:{halfW:.31,halfL:.83,wb:D.WB,wf:D.zF,wr:D.zR,track:.052,wheelR:D.WR,vmax:pace,vCap:pace,vrev:1.5,acc:3.7,brake:7.2,steerMax:.61,wMax:2.18,exitV:1.75},
        setColor:bike.setColor,rideInput:bike.rideInput,ring:bike.ring,
        place(){
          const b=bike.S;
          b.stand=S.riding?0:1;
          b.lean=Math.max(-.32,Math.min(.32,S.steer*S.v*.14));
          b.spin=S.spin;b.crank=S.spin/D.GEAR;b.v=S.v;b.pedaling=S.v>.1;b.steer=S.steer;
          if(b.bellT>=0)b.bellT+=.028;
          bike.place();
        }};
    }
    const type=spec[3],{group,shell,tires,rear,beam,stop}=makeCar(new T.Color(color).getHex(),type);
    const a=shell.geometry.attributes.color,col=new T.Color(color),indices=[];
    for(let i=0;i<a.count;i++)if(Math.abs(a.getX(i)-col.r)+Math.abs(a.getY(i)-col.g)+Math.abs(a.getZ(i)-col.b)<.00001)indices.push(i);
    const cv=document.createElement('canvas');cv.width=256;cv.height=58;
    const c=cv.getContext('2d');c.fillStyle='#faf9ed';c.fillRect(0,0,256,58);c.strokeStyle=c.fillStyle='#1c2330';c.lineWidth=4;c.strokeRect(2,2,252,54);
    c.fillRect(189,1,3,56);c.font='bold 46px Arial';c.fillText(['К 705 МА','А 012 РК','Е 505 УА','М 908 ХТ','С 107 КА'][type-4]||'Р 904 АМ',8,46,175);
    c.font='bold 32px Arial';c.fillText('05',201,33);c.font='bold 13px Arial';c.fillText('RUS',197,48);
    c.fillStyle='#305ea2';c.fillRect(227,42,19,3);c.fillStyle='#ce3b33';c.fillRect(227,45,19,3);
    const pm=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv)});
    const plate=new T.PlaneGeometry(.47,.115);
    for(const s of [-1,1]){
      const p=new T.Mesh(plate,pm);p.position.set(0,s>0?.36:.573,1.876*s);p.rotation.y=s<0?Math.PI:0;group.add(p);
    }
    beam.visible=false;
    return {kind:id,S,root:group,body:group,heroSeat:new T.Vector3(.313,-.435,.019),
      driveCfg:{halfL:1.895,halfW:.855,wb:2.28,track:.73,wf:1.14,wr:-1.14,wheelR:.302,
        acc:type===6?6.9:type===7?12:9.6,steerMax:type===6?.52:.615},
      setColor(hex){
        col.set(hex);
        for(const i of indices)a.setXYZ(i,col.r,col.g,col.b);
        a.needsUpdate=true;
      },
      setNight(k){beam.visible=!!k;},
      place(){
        stop.visible=!!S.braking;tires.rotation.x=rear.rotation.x=S.spin;
        shell.rotation.x=-S.pitch*.55;shell.rotation.z=S.roll*.65;
      }};
  }
  return {makeCar,player};
};
window.KubachiGarage=[
  ['coupe','Кабриолет','#ffca24'],['sedan','Седан','#df3830'],
  ['six','Шестёрка','#942d32',4],['taiga','4×4','#5e704a',5],
  ['loaf','Буханка','#499993',6],['eight','Восьмёрка','#c8cfd3',7],
  ['pickup','Пикап','#347692',2],['bike','Велосипед','#52bcae'],['trail','Горный','#dc6427']
];
