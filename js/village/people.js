// Общая сетка на штатном скелете. Отдельные цвета, крой, причёска и аксессуары.
window.KubachiPeople=function(T,hero){
  const bones=window.HERO3D?.rig?.bones;
  if(!hero.rig||!bones)return null;
  const cache=new Map();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
  const clock={value:0};
  KubachiAtlas.paint(T,mat,clock);
  const styles=[
    ['#233950','#ead7ac','#273248','#251715','#d8926a'],
    ['#266c68','#ffdfa7','#3e4144','#382219','#e6a57d'],
    ['#a04630','#f1b955','#322c39','#53352d','#c78661'],
    ['#355564','#a8d4c0','#303649','#bdb4a7','#d19673'],
    ['#6b3851','#efc178','#283a45','#2f201f','#e1a37c'],
    ['#a73952','#f6b778','#453036','#462621','#efb188'],
    ['#24597a','#e2e9cc','#232740','#362124','#da976e'],
    ['#de9241','#963e32','#37465b','#25191c','#e49d71'],
    ['#435443','#d59354','#40363e','#6c4634','#d59771'],
    ['#7e5182','#ffcf98','#402843','#422a23','#e8a681'],
    ['#293747','#d0c2b7','#272a35','#22191b','#ca8965'],
    ['#fcf1d5','#d1993b','#d9c695','#291c19','#ebb18b'],
    ['#334744','#bed4cb','#303346','#251e1f','#ebb28c'],
    ['#644539','#c9a681','#39404c','#a49c96','#cb8e69'],
    ['#772f46','#deaf55','#4d3136','#afaaa0','#cf9471'],
    ['#2c3b4e','#faf2d9','#232431','#201c1e','#de9a71'],
    ['#326480','#dad9ce','#202639','#30201e','#d3916c'],
    ['#c5ad8c','#825741','#283444','#35231f','#edb997'],
    ['#455140','#abb4a1','#252c30','#2f2323','#cc8767'],
    ['#37415e','#ddbf77','#392230','#38241e','#e4a27b'],
    ['#527e79','#cfb588','#272a35','#292427','#c78861']
  ];
  function model(k,small=false,id=KubachiAtlas.ids[k],indoors=false){
    const key=small?'npc'+k+'-'+id+(indoors?'-tea':''):k;
    if(cache.has(key))return cache.get(key);
    const [coat,trim,leg,hair,skin]=styles[k],scarf=[5,9,11,14,19].includes(k),woman=scarf||[6,12,17].includes(k);
    const hat=[7,10,18].includes(k),beard=[0,2,3,8,13,15,18].includes(k),glasses=[3,4,14,17].includes(k);
    const old=[3,13,14].includes(k),formal=k===0||k===15,shirt=k===7||k===16||k===10;
    const sheen=new T.Color(hair).multiplyScalar(1.08);
    const pos=[],norm=[],color=[],ids=[],weights=[],indices=[],mask=[];
    const sphere=new T.SphereGeometry(1,small?14:18,small?10:14),dot=new T.SphereGeometry(1,small?8:10,small?6:7),box=new T.BoxGeometry();
    const V=T.Vector3,m=new T.Matrix4(),n=new T.Matrix3(),v=new V(),q=new T.Quaternion(),up=new V(0,1,0);
    const add=(g,name,c,x,y,z,w,h,d,rot=0)=>{
      const b=bones.findIndex(b=>b[0]===name),C=new T.Color(c),off=pos.length/3;
      m.compose(new V(x,y,z),typeof rot==='number'?q.setFromAxisAngle(new V(0,0,1),rot):rot,new V(w,h,d));
      n.getNormalMatrix(m);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m).toArray(pos,pos.length);
        if(mask.length<pos.length/3*4){
          const u=v.x+.28*v.z,t=v.y+.12*v.z;
          if(c===hair||c===sheen)mask.push((woman?.25:.75)+u*1.02,.745+(t-1.45)*.72,-1,0);
          else if(c===coat||c===leg)mask.push(.25+u*.69,.24+(t-.71)*.31,-2,0);
          else if(c===0xfff8ea||c===0xfff4e4||c===0xe7e2d6)mask.push(.75+u*.88,.25+(t-1.39)*.55,-3,0);
          else mask.push(0,0,0,0);
        }
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n).toArray(norm,norm.length);
        color.push(C.r,C.g,C.b);ids.push(b,0,0,0);weights.push(1,0,0,0);
      }
      for(const i of g.index.array)indices.push(off+i);
    };
    // Сечения строятся по контуру одежды. Складки привязаны к швам, а не к камере.
    function cut(rows,fold=.02,count=20){
      const points=[],index=[];
      for(const [j,[y,w,d,cz=0]] of rows.entries()){
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count,l=1+fold*(Math.cos(7*a+y*3)+.38*Math.sin(4*a+y*6));
          const v=j*count+i,t=j*count+(i+1)%count;
          points.push(w*l*Math.sin(a),y,cz+d*l*Math.cos(a));
          if(j)index.push(v-count,t-count,v,v,t-count,t);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(index);g.computeVertexNormals();
      return g;
    }
    function tailor(bone,c,rows,fold){
      const g=cut(rows,fold,32);add(g,bone,c,0,0,0,1,1,1);g.dispose();
    }
    function limb(name,to,col,r,r2){
      const a=new V(...bones.find(b=>b[0]===name)[2]),b=new V(...bones.find(b=>b[0]===to)[2]);
      const h=a.distanceTo(b)/2,calf=name.startsWith('shin'),sleeve=name.startsWith('forearm');
      const g=cut([[-h-.015,r*.85,r*.86],[-h+.014,r,r],[-h*.48,r*1.035,r*1.06],
        [0,(r+r2)*.5,(r+r2)*.49],[h*.51,r2*(calf?1.12:1.02),r2*(calf?1.18:1.02)],
        [h*.72,r2*(sleeve?1.1:1.02),r2*1.035],[h,r2,r2],[h+.014,r2*.84,r2*.84]],.022,16);
      const mid=a.clone().lerp(b,.5);
      add(g,name,col,mid.x,mid.y,mid.z,1,1,1,new T.Quaternion().setFromUnitVectors(up,b.sub(a).normalize()));
      g.dispose();
    }
    function band(name,c,y,w,h,d,top=1){
      const g=new T.CylinderGeometry(top,1,1,24);add(g,name,c,0,y,0,w,h,d);g.dispose();
    }
    const oval=(c,x,y,z,w,h,d,r)=>add(w<.09?dot:sphere,'head',c,x,y,z,w,h,d,r);
    // Куртка с воротником, застёжкой и кантом.
    band('hips',leg,.844,.143,.12,.108);
    const jacket=k%3===1||formal,cutW=woman?.144:shirt?.15:.16;
    const lining=new T.Color(coat).lerp(new T.Color(leg),.38);
    tailor('spine',coat,[[.827,.153,.115],[.843,.166,.13],[.872,.165,.128],[.918,cutW,.118],
      [.948,cutW-.003,.119],[.981,cutW+.004,.124],[1.026,.162,.127],[1.069,.164,.125]]);
    tailor('chest',coat,[[1.034,.161,.125],[1.066,.166,.13],[1.115,.177,.136],[1.167,.185,.14],
      [1.201,.193,.134],[1.222,.183,.123],[1.24,.132,.106],[1.253,.087,.075],[1.252,.062,.057]],.012);
    tailor('spine',lining,[[.836,.164,.132],[.854,.168,.132]]);
    if(!formal&&!woman){
      for(let j=0;j<5;j++)add(dot,j<2?'spine':'chest',jacket?trim:leg,0,.9+j*.073,j===0?.127:j===1?.13:.14,.007,.007,.005);
      if(!shirt){
        add(box,'chest',lining,-.095,1.109,.118,.074,.058,.012,new T.Quaternion().setFromAxisAngle(up,-.45));
        add(box,'chest',jacket?trim:leg,-.096,1.14,.124,.078,.01,.008,new T.Quaternion().setFromAxisAngle(up,-.45));
      }
    }
    if(formal||scarf){
    band('spine','#412b24',.916,.17,.044,.13);
    add(box,'spine',trim,0,.916,.13,.075,.037,.012);
    if(formal){
      // Чернёная пряжка, вставка и серебряные накладки.
      add(box,'spine','#292a35',0,.916,.139,.058,.027,.007);
      add(box,'spine','#f2e7ca',0,.916,.144,.018,.018,.006,Math.PI/4);
      for(const sign of [-1,1])for(let i=1;i<=4;i++){
        const a=sign*i*.29;
        add(dot,'spine',trim,.17*Math.sin(a),.916,.131*Math.cos(a),.012,.014,.012);
      }
    }
    }else if(!shirt){
      add(box,'spine',leg,0,.957,.124,.009,.21,.007);
      add(box,'chest',leg,0,1.138,.126,.009,.185,.009);
    }
    band('neck',new T.Color(skin).multiplyScalar(.59),1.305,.074,.176,.063,.91);
    tailor('chest',shirt?lining:coat,[[1.226,.102,.107],[1.272,.087,.08],[1.282,.077,.072],[1.276,.057,.05]]);
    tailor('chest',formal||woman?trim:lining,[[1.269,.091,.085],[1.278,.086,.079]]);
    if(formal||woman)for(let j=0;j<5;j++)add(dot,j<2?'spine':'chest',trim,0,.98+j*.057,.133,.011,.011,.006);
    for(const s of [-1,1]){
      const side=s>0?'_L':'_R';
      if(!shirt){
        const lapel=formal?trim:lining;
        add(box,'chest',lapel,s*.041,1.204,.134,.038,.112,.013,-s*.58);
        add(box,'chest',formal?leg:coat,s*.054,1.215,.141,.028,.092,.01,-s*.55);
        if(woman)for(let j=0;j<4;j++)add(dot,'chest',trim,s*(.022+.011*j),1.17+j*.018,.148,.005,.006,.006);
      }
      if(formal)for(let j=0;j<4;j++){
        add(box,'chest','#c5b098',s*(.078+j*.021),1.121,.112-j*.009,.013,.058,.02,-s*.16);
      }
      limb('thigh'+side,'shin'+side,leg,.078,.057);
      limb('shin'+side,'foot'+side,leg,.058,.044);
      add(dot,'shin'+side,leg,s*.058,.426,0,.06,.065,.06);
      add(sphere,'foot'+side,'#422920',s*.052,.068,.045,.067,.069,.131);
      add(dot,'foot'+side,'#211c1d',s*.052,.023,.05,.068,.024,.135);
      add(sphere,'upperarm'+side,coat,s*.139,1.159,-.012,.07,.075,.07);
      limb('upperarm'+side,'forearm'+side,coat,.067,.055);
      limb('forearm'+side,'hand'+side,coat,.055,.042);
      add(dot,'forearm'+side,coat,s*.155,1,-.012,.059,.062,.059);
      add(dot,'forearm'+side,lining,s*.209,.796,-.012,.048,.024,.049,s*.25);
      add(dot,'hand'+side,skin,s*.222,.748,0,.038,.055,.048);
      for(let f=0;f<4;f++)add(dot,'hand'+side,skin,s*.225,.705+.003*Math.abs(f-1),.028-f*.019,.016,.037-.003*Math.abs(f-1),.012,s*-.1);
      add(dot,'hand'+side,skin,s*.202,.745,.042,.024,.04,.025);
    }
    if(woman||[7,8,18].includes(k)){
      if(woman){
        tailor('hips',coat,[[.507,.218,.159],[.54,.219,.161],[.655,.193,.15],[.768,.178,.135],[.862,.158,.119]],.052);
        tailor('hips',trim,[[.521,.221,.163],[.537,.222,.164]],.052);
        if(scarf)add(sphere,'chest',0xfff4e4,0,1.173,-.054,.187,.132,.121);
        if(k!==11&&!indoors){
          add(box,'spine',woodColor(),.169,.883,.016,.119,.148,.207);
          add(box,'spine',0x6c3928,.23,.914,.016,.012,.065,.201);
          add(dot,'spine',0xf4c27b,.243,.882,.016,.009,.014,.022);
        }
        if(k!==11&&!indoors)add(box,'chest',woodColor(),.01,1.123,.131,.025,.382,.024,-.71);
      }else if(!indoors){
        add(sphere,'chest',k===8?0x713826:0x293b4c,0,1.068,-.169,.161,.195,.091);
        for(const s of [-1,1])add(box,'chest',0x57352c,s*.099,1.146,.108,.034,.214,.031);
      }
    }
    function woodColor(){return 0x82422b;}
    // Профиль от подбородка до темени. Отдельные линии скул, челюсти, висков и затылка.
    const width=.96+.035*(k%4),faceW=width*(woman?.94:1);
    const head=KubachiAtlas.head(T,id,faceW,woman,beard,mask);
    add(head,'head',skin,0,0,0,1,1,1);head.dispose();
    const shade=new T.Color(skin).multiplyScalar(.79);
    oval(hair,0,1.522,-.073,.134*faceW,.15,.103);
    oval(hair,0,1.597,-.017,.132*faceW,.071,.139);
    for(const s of [-1,1]){
      oval(skin,.123*s*faceW,1.434,-.009,.022,.038,.024,-s*.15);
      oval(shade,.127*s*faceW,1.434,.009,.011,.023,.008);
      if(woman)oval(0xffc166,.132*s*faceW,1.391,.01,.008,.013,.008);
      oval(hair,.118*s*faceW,1.52,-.008,.017,.069,.059,s*.08);
      if(glasses){
        const g=new T.TorusGeometry(.036,.0026,5,26);
        add(g,'head',0x433637,s*.052,1.467,.144,1,.81,1,new T.Quaternion().setFromAxisAngle(up,s*.22));g.dispose();
        add(box,'head',0x433637,s*.109,1.47,.069,.006,.006,.149,new T.Quaternion().setFromAxisAngle(up,-s*.32));
      }
    }
    if(glasses)add(box,'head',0x433637,0,1.47,.153,.042,.005,.006);
    if(scarf){
      const silk=k===9?0xe7e2d6:0xfff8ea;
      oval(silk,0,1.493,-.106,.178,.218,.128);
      oval(silk,0,1.622,-.022,.157,.087,.167);
      for(const s of [-1,1]){
        oval(silk,s*.143,1.442,-.017,.038,.2,.127,s*.12);
        oval(silk,s*.124,1.289,.007,.079,.068,.132,s*-.3);
        for(let i=0;i<7;i++)add(box,'head',0xd4a142,s*(.128+.003*i),1.577-i*.043,.082+.026*Math.sin(i*.45),.013,.013,.009,.78);
      }
      oval(silk,0,1.262,-.109,.203,.153,.08);
      oval(0xdba44a,-.128,1.271,.135,.022,.024,.01);
      oval(0x255561,-.128,1.271,.144,.012,.014,.006);
    }else if(k===0){
      band('head',0x25222a,1.666,.157,.158,.161,1.09);
      oval(0x33313a,0,1.745,0,.171,.025,.174);
      for(let j=0;j<30;j++)oval(j%2?0x292731:0x35313a,.158*Math.sin(j*2.4),1.667,.162*Math.cos(j*2.4),.021,.086,.02);
    }else if(hat){
      oval(coat,0,1.608,-.016,.151,.094,.166);
      oval(leg,0,1.591,.12,.149,.013,.126);
      oval(trim,0,1.701,-.014,.015,.009,.015);
    }else{
      if(woman){
        oval(hair,0,1.411,-.113,.147,.249,.096);
        for(const s of [-1,1])oval(hair,s*.125,1.435,.004,.034,.177,.077,-s*.05);
      }
      if(woman){
        for(const s of [-1,1]){
          oval(hair,.068*s,1.615,.063,.087,.052,.074,-s*.55);
          for(let j=0;j<4;j++)oval(j%2?sheen:hair,s*(.105+j*.01),1.493-j*.018,.074-j*.012,.019,.12+j*.006,.022,s*-.06);
        }
        if(k===12)oval(hair,0,1.546,-.199,.092,.087,.103);
      }else if(old||k%3===1){
        oval(hair,0,1.611,.035,.126,.055,.076);
        for(let j=0;j<7;j++)oval(j%2?sheen:hair,-.071+.022*j,1.605+.006*Math.sin(j),.090-.003*(j-3)**2,.054,.026,.032,.19);
      }else if(k%3===0){
        oval(hair,0,1.607,.078,.118,.052,.061);
        oval(sheen,-.046,1.614,.099,.09,.029,.05,.21);
      }else for(let j=-4;j<=4;j++)oval(hair,j*.024,1.594+.012*Math.cos(j*.52+k),.094-.004*j*j,.042,.036+.007*(k%3),.038,.35);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('portrait',new T.Float32BufferAttribute(mask,4));
    for(const [key,a,n] of [['position',pos,3],['normal',norm,3],['color',color,3],['skinWeight',weights,4]])g.setAttribute(key,new T.Float32BufferAttribute(a,n));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));g.setIndex(indices);
    sphere.dispose();dot.dispose();box.dispose();if(small)g.boundingSphere=new T.Sphere(new V(0,1,0),1.65);cache.set(key,g);return g;
  }
  let suit;
  function choose(k){
    const R=hero.rig, active=k>=0;
    if(active&&!suit){
      suit=new T.SkinnedMesh(model(k),mat);suit.frustumCulled=false;suit.name='kubachi:player';
      hero.body.add(suit);suit.bind(R.skeleton,R.mesh.bindMatrix);suit.raycast=()=>{};
    }
    if(suit){suit.visible=active;if(active)suit.geometry=model(k);}
    R.mesh.material.visible=!active;
    if(R.outline)R.outline.material.visible=!active;
    if(hero._outfit)hero._outfit.mesh.visible=!active;
    hero.male=active;
  }
  function neighbor(k,id,indoors=false){
    const root=new T.SkinnedMesh(model(k,true,id,indoors),mat),joints=bones.map(([name])=>{const b=new T.Bone();b.name=name;return b;});
    bones.forEach(([,p,a],i)=>{
      const b=joints[i];b.position.fromArray(a);
      if(p>=0)b.position.sub(new T.Vector3(...bones[p][2]));
      (p<0?root:joints[p]).add(b);
    });
    root.castShadow=true;root.frustumCulled=true;root.updateMatrixWorld(true);root.bind(new T.Skeleton(joints));
    const anim=HeroAnim.create(root);
    return {root,anim};
  }
  return {choose,neighbor,tick:t=>clock.value=t};
};
