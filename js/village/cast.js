window.KubachiBatch=function(T){const unit=new T.BoxGeometry();  function batch(){
    const p=[],n=[],c=[],idx=[],obj=new T.Object3D(),v=new T.Vector3(),normal=new T.Matrix3();
    function add(g,col,x,y,z,a,b,d,rx=0,ry=0,rz=0){
      const color=new T.Color(col),off=p.length/3;
      obj.position.set(x,y,z);obj.scale.set(a,b,d);obj.rotation.set(rx,ry,rz);
      obj.updateMatrix();normal.getNormalMatrix(obj.matrix);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(obj.matrix).toArray(p,p.length);
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal).toArray(n,n.length);
        c.push(color.r,color.g,color.b);
      }
      for(const j of g.index.array)idx.push(off+j);
    }
    function finish(){
      const g=new T.BufferGeometry();
      for(const [k,a] of [['position',p],['normal',n],['color',c]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
      g.setIndex(idx);g.computeBoundingSphere();return g;
    }
    return {add,finish,box:(...a)=>add(unit,...a)};
  }
return batch;};

// Роли остаются ключами заданий. Внешность и имя выбираются отдельно.
window.KubachiCast=function(T,people){
  const roles={
    barista_fox:['Саида · бариста',12],cafe_hedgehog:['Ислам',4,1],cafe_hare:['Лейла',17,1],
    badger:['Муса · гравёр',13,1],baker_bunny:['Амин · пекарь',10],spring_hedgehog:['Даниял',7],
    mouse:['Хадижат · вышивальщица',9,1],granny_hedgehog:['Бабушка Патимат',14,1],
    teacher_fox:['Залина · учительница',17],pupil_bunny:['Мурад',16,0,.78],pupil_kitten:['Сабина',6,1,.76],
    herald_rooster:['Осман · краевед',0],bear_craft:['Ибрагим · медник',8],
    goat_grocer:['Асия · лавочница',5],lamb_cloth:['Зайнаб · ткани',6],squirrel_nuts:['Мадина · орехи',19],
    owl_keeper:['Раисат · хранительница',14],kmb_raccoon:['Гасан · гравёр',3,1],kmb_ram:['Магомед · чеканщик',2,1],
    hotel_goat:['Саид · администратор',15],hotel_raccoon:['Арсен · тренер',16],hotel_otter:['Зарина',12],
    hotel_bear:['Рашид · гитарист',13,1],hotel_marmot:['Камиль · инструктор',18],
    wed_bride:['Невеста · Амина',11],wed_groom:['Жених · Али',15],wed_zurna:['Ризван · зурна',0],
    wed_drum:['Иса · барабан',2],wed_aunt:['Тётя Мадина',5],wed_kid:['Марат',16]
  };
  const weddingNames=['Меседу','Курбан','Амина','Заур','Патина','Тимур','Наида','Магомедали','Хава','Мурад','Самира','Давуд','Идрис'];
  weddingNames.forEach((name,i)=>{
    const key=i<8?'dancer'+i:i<12?'guest'+(i-8):'kid2';
    roles[key]=[name,i===12?16:[5,0,19,4,6,15,9,2,6,15,9,4][i],0,i===12?.76:1];
  });
  for(const [i,name] of ['Аслан','Рамазан','Шамиль','Султан'].entries())roles['mask'+i]=[name,[7,2,10,8][i]];
  roles.pool_swimmer=['Лейла',6];
  const batch=KubachiBatch(T),ball=new T.SphereGeometry(1,10,7),cone=new T.ConeGeometry(1,1,9);
  const hide=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
  // Отдельные шарниры для шеи, хвоста и четырёх ног. Локальная ось +z направлена к морде.
  function animal(id,dark=false){
    const root=new T.Group(),legs=[],cat=id==='roof_cat',cow=id==='cow',horse=id==='pony',ibex=id==='tur';
    const fur=cat?0xbb6437:cow?0xfaead1:horse?0x854025:ibex?0x886342:dark?0x29232a:0xeee1c8;
    const face=cow?0x472a24:cat||horse||ibex?fur:dark?0x382822:0x845337,ink=0x211c1c;
    let b=batch();
    const o=(...a)=>b.add(ball,...a);
    function joint(x,y,z){
      const m=new T.Mesh(b.finish(),hide);m.castShadow=true;root.add(m);m.position.set(x,y,z);b=batch();return m;
    }
    const Y=horse?.92:.75,L=cat?.72:.64;
    o(fur,0,Y,0,.307,cat?.245:.34,L);
    for(const s of [-1,1]){
      o(fur,0,Y,s*.38,.295,.32,.32);
      if(cow)for(let j=0;j<3;j++)o(face,s*.222,Y+.1*Math.cos(j*3),.39*(j-1),.09,.215,.15);
      if(cat)for(let j=0;j<4;j++)o(0x824329,s*.208,Y+.135,.21*j-.38,.053,.105,.039);
      if(!horse&&!cat&&!cow&&!ibex)for(let j=0;j<10;j++)o(fur,s*(j%2?.185:.063),Y+(j%2?.145:.23),j*.107-.48,.146,.148,.14);
    }
    o(fur,0,Y+(horse?.29:.156),.482,.21,horse?.48:.269,.21,.46);
    if(horse)o(ink,0,1.28,.405,.121,.422,.125,.45);
    const body=joint(0,0,0);
    const sn=cat?.137:horse?.337:.257;
    o(face,0,0,0,.207,.219,.224);
    o(face,0,-.061,.136,.147,.158,sn*.72,.56);
    o(cow?0xe4a493:cat?0xffe6ba:0x573c34,0,-.122,sn,.139,.091,.105);
    for(const s of [-1,1]){
      o(ink,s*.061,-.124,sn+.095,.02,.014,.01);
      o(cat?0xaac65b:ink,s*(cat?.09:.145),.028,cat?.198:.149,.032,.029,.026);
      if(cat)o(ink,s*.09,.028,.222,.009,.022,.007);
      o(0xffffff,s*(cat?.083:.15),.04,cat?.226:.169,.006,.007,.007);
      if(cat||horse)b.add(cone,fur,.132*s,.205,-.03,.085,.21,.079,0,0,-s*.23);
      else o(face,s*.235,.113,-.025,.142,.044,.063,0,0,s*.2);
      if(cow||ibex)b.add(cone,0xd8c39e,s*.141,.223,-.052,.046,ibex?.44:.165,.05,-.51,0,-s*.46);
    }
    if(cat)o(0xb85e5d,0,-.078,.238,.037,.026,.022);
    const head=joint(0,Y+(horse?.628:.272),horse?.708:.628);
    o(horse?ink:fur,0,cat?.27:-.225,cat?-.26:-.057,.051,cat?.418:.28,.047,cat?-.76:.2);
    if(cow||horse)o(ink,0,-.45,-.118,.067,.177,.062,.21);
    const tail=joint(0,Y+.143,-L+.05);
    for(const s of [-1,1])for(const k of [-1,1]){
      const h=Y-.07;
      o(fur,0,-h*.245,0,.102,h*.34,.125);
      o(cat?fur:face,0,-h*.66,0,.053,h*.31,.06);
      o(cat?0xffe7c2:ink,0,-h+.046,.026,.069,.052,.088);
      legs.push(joint(s*.166,h,k*.42));
    }
    root.scale.setScalar(cat?.34:cow?1.16:horse?1.09:ibex?.9:.69);
    return {root,head,legs,tail,body};
  }
  function bird(n){
    const eagle=n.speaker==='eagle',root=new T.Group(),plumage=eagle?0x543927:0x7d8898;
    const wings=[],tip=eagle?0x261f1c:0x354455,legs=eagle?0xe49928:0xb6534e;
    let b=batch();
    const o=(...args)=>b.add(ball,...args);
    function joint(x,y,z){
      const m=new T.Mesh(b.finish(),hide);m.castShadow=eagle;
      m.position.set(x,y,z);root.add(m);b=batch();return m;
    }
    n.body.visible=false;n.outlines=[];n.root.add(root);
    root.scale.setScalar(eagle?1:.46);
    o(plumage,0,.314,0,.159,.199,.286,-.57);
    o(tip,0,.184,-.265,.099,.044,.186,-.36);
    for(const s of [-1,1]){
      o(legs,s*.056,.093,.039,.019,.108,.018);
      for(const k of [-1,0,1])o(legs,s*.056+.02*k,.019,.081,.009,.012,.067,0,.3*k);
    }
    joint(0,0,0);
    o(eagle?0x8e6038:0x425365,0,0,0,.097,.111,.123);
    o(eagle?0x845532:0x246354,0,-.094,-.034,.108,.105,.092,-.26);
    o(eagle?0xdf9b32:tip,0,-.014,.139,.046,.034,.073,.23);
    for(const s of [-1,1]){
      o(0xe59b3f,s*.082,.014,.062,.018,.017,.018);
      o(0x171716,s*.093,.014,.067,.011,.011,.011);
    }
    const head=joint(0,.548,.176);
    for(const s of [-1,1]){
      o(plumage,s*.024,-.119,-.096,.065,.218,.145,.74);
      for(let i=0;i<8;i++)o(i<4?tip:plumage,s*.032,-.298,-.233+i*.035,.031,.324-i*.022,.038,.89-i*.049);
      wings.push(joint(s*.117,.422,.052));
    }
    n.anim=t=>{
      const flight=eagle&&n.flyT>0?Math.min(1,n.flyT,16-n.flyT):0;
      head.rotation.y=Math.sin(t*2+n.ph)*.47;
      root.rotation.x=flight*1.03;root.position.y=.136*flight;
      for(const [i,w] of wings.entries())w.rotation.z=(i?1:-1)*flight*(1.35+.31*Math.sin(t*7));
    };
  }
  function wildlife(n){
    const {root,head,legs,tail}=animal(n.speaker);
    n.root.add(root);n.body.visible=false;n.silent=true;n.lines=[];n.outlines=[];
    const p=n.root.position;let x=p.x,z=p.z,phase=0;
    n.anim=(t,dt)=>{
      const v=Math.min(1,Math.hypot(p.x-x,p.z-z)/Math.max(.001,dt));x=p.x;z=p.z;
      if(!n.root.visible)return;
      phase+=v*dt*7;root.position.y=.018*v*Math.abs(Math.sin(phase));
      tail.rotation.z=Math.sin(t*2.6+n.ph)*.32;
      head.rotation.x=v<.1&&n.speaker!=='roof_cat'?.58+.57*Math.sin(t*1.17+n.ph):.11;
      head.rotation.y=.24*Math.sin(t*1.56+n.ph);
      legs.forEach((l,i)=>l.rotation.x=v*.49*Math.sin(phase)*(i===0||i===3?1:-1));
    };
  }
  function guest(a){
    const {role,B,spec}=a,sit=role==='sit',kid=role==='kid',dance=role==='dance';
    const k=roles[a.id]?.[1]??(spec.outfit==='dress'?[5,19,6,9][(a.idx>>1)%4]:[2,0,15,4][(a.idx>>1)%4]);
    const {root,anim}=people.neighbor(k,KubachiAtlas.face(k,a.id,kid));
    root.name='wedding:'+a.id;B.root.add(root);
    root.scale.setScalar((kid?.73:.98)/a.scale);
    root.position.y=sit?-.225/a.scale:0;
    if(role==='drum'||role==='zurna'){
      const drum=role==='drum';
      const m=new T.Mesh(new T.CylinderGeometry(drum?.203:.014,drum?.203:.078,drum?.276:.462,16),
        new T.MeshStandardMaterial({color:drum?0x973f2c:0x995526}));
      m.rotation.x=drum?Math.PI/2:-1.12;m.position.set(0,drum?.98:1.28,.322);root.add(m);
      if(drum){
        const face=new T.Mesh(new T.CylinderGeometry(.21,.21,.024,16),new T.MeshStandardMaterial({color:0xffdead}));
        m.add(face);face.position.y=.14;
      }
    }
    const bones=anim.bones;
    a.perform=dt=>{
      anim.update(dt,{speed:kid?2:0,sitting:sit,idle:!dance});
      if(dance){
        B.root.position.y=0;
        KubachiLezginka.pose(bones,a.danceBeat||0,spec.outfit==='vest',a.clapping);
        return;
      }
      bones.head.rotation.copy(B.head.rotation);
      bones.spine.rotation.z+=B.body.rotation.z;
      for(const s of ['L','R']){
        const u=bones['upperarm_'+s];
        if(!kid)u.rotation.copy(B['arm'+s].rotation);
      }
    };
    for(let i=0;i<(sit?11:1);i++)a.perform(.05);
  }
  function install(h){
    for(const n of h.npcs||[]){
      const id=n.speaker;
      n.contact=n.id==='pool_swimmer'?n.id:id==='paltar'?'mask'+(Number(n.id.slice(-1))||0):id;
      if(id==='paltar')continue;
      const r=roles[n.contact];
      if(!r){
        if(['cow','pony','mtn_sheep','roof_cat','tur'].includes(id)&&n.body)wildlife(n);
        if(['eagle','pigeon'].includes(id)){n.silent=true;n.lines=[];bird(n);}
        continue;
      }
      const [name,k,sit,scale=1]=r;n.name=name;n.icon='';n.headY=(sit?1.05:1.85)*scale;
      if(n.wedding){
        const speaker=h.wedding.speakers[id];
        if(speaker){speaker.name=name;speaker.icon='';}
        continue;
      }
      if(!n.body)continue;
      const {root,anim}=people.neighbor(k,KubachiAtlas.face(k,n.contact,scale<.8));
      n.body.visible=false;n.outlines=[];n.root.add(root);n.body=root;root.name='resident:'+name;
      root.scale.setScalar(scale);root.position.y=sit?-.79*scale:0;
      const pose={speed:0,sitting:!!sit,idle:true};
      const swim=n.id==='pool_swimmer';
      if(swim){root.rotation.x=1.37;root.position.set(0,.128,-.94);}
      for(let i=0;i<(sit?12:1);i++)anim.update(.05,pose);
      n.anim=(t,dt,hx,hz)=>{
        if(!n.root.visible)return;
        const p=n.root.position,d=Math.hypot(p.x-hx,p.z-hz);
        root.castShadow=d<22;
        if(d>30)return;
        pose.waving=!sit&&n.faceHero>1.7;anim.update(dt,pose);
        if(swim){
          anim.head.rotation.x=-1;
          for(const s of ['L','R'])anim.bones['upperarm_'+s].rotation.x=-t*3+(s==='L'?Math.PI:0);
          return;
        }
        const yaw=Math.atan2(hx-p.x,hz-p.z)-n.root.rotation.y;
        anim.bones.head.rotation.y+=d<4?Math.max(-.55,Math.min(.55,Math.atan2(Math.sin(yaw),Math.cos(yaw)))):0;
        if(n.faceHero>0)anim.bones.head.rotation.x+=Math.sin(t*6)*.055;
      };
    }
    for(const a of h.wedding?.cast||[])if(a.role!=='paltar')guest(a);
  }
  return {install,animal,roles,neighbor:people.neighbor};
};
