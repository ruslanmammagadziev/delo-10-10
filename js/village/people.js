// Общая сетка на штатном скелете. Отдельные цвета, крой, причёска и аксессуары.
window.KubachiPeople=function(T,hero){
  const bones=window.HERO3D?.rig?.bones;
  if(!hero.rig||!bones)return null;
  const cache=new Map();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
  const clock={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.villageTime=clock;
    shader.vertexShader='attribute float lidShift; uniform float villageTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=mod(villageTime+modelMatrix[3].x*.137+modelMatrix[3].z*.09,4.3);
      transformed.y+=lidShift*(1.-smoothstep(.018,.096,abs(phase-2.1)));
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>','outgoingLight+=diffuseColor.rgb*.19;\n#include <output_fragment>');
  };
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
  function model(k,small=false){
    const key=small?'npc'+k:k;
    if(cache.has(key))return cache.get(key);
    const [coat,trim,leg,hair,skin]=styles[k],scarf=[5,9,11,14,19].includes(k),woman=scarf||[6,12,17].includes(k);
    const hat=[7,10,18].includes(k),beard=[0,2,3,8,13,15,18].includes(k),glasses=[3,4,14,17].includes(k);
    const old=[3,13,14].includes(k),formal=k===0||k===15,shirt=k===7||k===16||k===10;
    const pos=[],norm=[],color=[],ids=[],weights=[],indices=[],blink=[];let lid=0;
    const sphere=new T.SphereGeometry(1,small?9:16,small?7:12),dot=new T.SphereGeometry(1,small?6:10,small?4:7),box=new T.BoxGeometry();
    const V=T.Vector3,m=new T.Matrix4(),n=new T.Matrix3(),v=new V(),q=new T.Quaternion(),up=new V(0,1,0);
    const add=(g,name,c,x,y,z,w,h,d,rot=0)=>{
      const b=bones.findIndex(b=>b[0]===name),C=new T.Color(c),off=pos.length/3;
      m.compose(new V(x,y,z),typeof rot==='number'?q.setFromAxisAngle(new V(0,0,1),rot):rot,new V(w,h,d));
      n.getNormalMatrix(m);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m).toArray(pos,pos.length);
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n).toArray(norm,norm.length);
        blink.push(lid?(lid-pos[pos.length-2])*.94:0);color.push(C.r,C.g,C.b);ids.push(b,0,0,0);weights.push(1,0,0,0);
      }
      for(const i of g.index.array)indices.push(off+i);
    };
    function limb(name,to,col,r,r2){
      const a=new V(...bones.find(b=>b[0]===name)[2]),b=new V(...bones.find(b=>b[0]===to)[2]);
      const g=new T.CylinderGeometry(r2,r,a.distanceTo(b)+.025,14);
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
    band('spine',coat,.953,.162,.235,.123,1.03);
    band('chest',coat,1.13,.16,.18,.122,1.12);
    add(sphere,'chest',coat,0,1.205,0,.182,.064,.133);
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
    band('neck',skin,1.305,.062,.176,.059);
    band('chest',trim,1.245,.10,.042,.096,.93);
    if(formal||woman)for(let j=0;j<5;j++)add(dot,j<2?'spine':'chest',trim,0,.98+j*.057,.133,.011,.011,.006);
    for(const s of [-1,1]){
      const side=s>0?'_L':'_R';
      if(!shirt)add(box,'chest',trim,s*.048,1.192,.128,.022,.135,.012,-s*.56);
      if(formal)for(let j=0;j<4;j++){
        add(box,'chest','#c5b098',s*(.078+j*.021),1.121,.112-j*.009,.013,.058,.02,-s*.16);
      }
      limb('thigh'+side,'shin'+side,leg,.081,.06);
      limb('shin'+side,'foot'+side,leg,.061,.047);
      add(dot,'shin'+side,leg,s*.058,.426,0,.06,.065,.06);
      add(sphere,'foot'+side,'#422920',s*.052,.068,.045,.067,.069,.131);
      add(dot,'foot'+side,'#211c1d',s*.052,.023,.05,.068,.024,.135);
      add(sphere,'upperarm'+side,coat,s*.139,1.178,-.012,.073,.078,.074);
      limb('upperarm'+side,'forearm'+side,coat,.077,.058);
      limb('forearm'+side,'hand'+side,coat,.061,.049);
      add(dot,'forearm'+side,coat,s*.155,1,-.012,.059,.062,.059);
      add(dot,'forearm'+side,trim,s*.209,.796,-.012,.053,.022,.052,s*.25);
      add(dot,'hand'+side,skin,s*.222,.748,0,.038,.055,.048);
      for(let f=0;f<4;f++)add(dot,'hand'+side,skin,s*.225,.705+.003*Math.abs(f-1),.028-f*.019,.016,.037-.003*Math.abs(f-1),.012,s*-.1);
      add(dot,'hand'+side,skin,s*.202,.745,.042,.024,.04,.025);
    }
    if(woman||[7,8,18].includes(k)){
      if(woman){
        band('hips',coat,.715,.205,.314,.151,.77);
        band('hips',trim,.572,.208,.029,.154);
        if(scarf)add(sphere,'chest',0xfff4e4,0,1.173,-.054,.187,.132,.121);
        if(k!==11){
          add(box,'spine',woodColor(),.169,.883,.016,.119,.148,.207);
          add(box,'spine',0x6c3928,.23,.914,.016,.012,.065,.201);
          add(dot,'spine',0xf4c27b,.243,.882,.016,.009,.014,.022);
        }
        if(k!==11)add(box,'chest',woodColor(),.01,1.123,.131,.025,.382,.024,-.71);
      }else{
        add(sphere,'chest',k===8?0x713826:0x293b4c,0,1.068,-.169,.161,.195,.091);
        for(const s of [-1,1])add(box,'chest',0x57352c,s*.099,1.146,.108,.034,.214,.031);
      }
    }
    function woodColor(){return 0x82422b;}
    // Профиль от подбородка до темени. Отдельные линии скул, челюсти, висков и затылка.
    const width=.96+.035*(k%4),faceW=width*(woman?.94:1);
    const ring=(c,rows)=>{
      const p=[],ix=[],count=28;
      rows.forEach(([y,rx,rz,cz],j)=>{
        for(let i=0;i<count;i++){
          const u=i*2*Math.PI/count,v=j*count+i,w=j*count+(i+1)%count;
          p.push(rx*Math.sin(u)*faceW,y,cz+rz*Math.cos(u));
          if(j)ix.push(v-count,w-count,v,v,w-count,w);
        }
      });
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
      const first=color.length;
      add(g,'head',c,0,0,0,1,1,1);g.dispose();
      if(c===skin)for(let j=first;j<color.length;j+=3){
        const x=Math.abs(pos[j]),y=pos[j+1],z=pos[j+2];
        const blush=Math.max(0,1-Math.hypot((x-.076)*21,(y-1.434)*29));
        const eye=Math.max(0,1-Math.hypot((x-.053)*23,(y-1.477)*45));
        const k=z<0?.9:1-.17*eye-Math.max(0,1.4-y)*1.8;
        color[j]*=k;color[j+1]*=k-.26*blush;color[j+2]*=k-.19*blush;
      }
    };
    const chin=(woman?.064:.082)+.004*(k%4);
    ring(skin,[[1.307,.004,.008,.062],[1.32,.047,.056,.063],[1.346,chin,.094,.033],
      [1.405,.111,.12,.009],[1.452,.125,.133,0],[1.499,.124,.134,-.006],[1.548,.129,.142,-.011],
      [1.602,.115,.123,-.014],[1.64,.067,.078,-.02],[1.65,.004,.004,-.02]]);
    const shade=new T.Color(skin).multiplyScalar(.79),lip=woman?0x9c4342:0x8b4940,iris=[0x533121,0x452722,0x6d5236,0x484638][k%4];
    const line=(c,x,y,z,w,r,tilt=0,turn=0)=>oval(c,x,y,z,w,r,r,new T.Quaternion().setFromEuler(new T.Euler(0,turn,tilt)));
    oval(hair,0,1.522,-.073,.134*faceW,.15,.103);
    oval(hair,0,1.597,-.017,.136*faceW,.081,.144);
    // Нос, надбровные дуги, веки и радужка.
    oval(skin,0,1.455,.128,.016,.046,.018);
    oval(skin,0,1.427,.143,.021,.017,.019+.003*(k%3));
    if(beard)ring(hair,[[1.293,.004,.006,.068],[1.309,.056,.061,.063],[1.341,.096,.1,.028],[1.37,.108,.112,.012],[1.401,.117,.12,.005]]);
    for(const s of [-1,1]){
      oval(skin,.123*s*faceW,1.434,-.009,.022,.038,.024,-s*.15);
      oval(shade,.127*s*faceW,1.434,.009,.011,.023,.008);
      if(woman)oval(0xffc166,.132*s*faceW,1.391,.01,.008,.013,.008);
      oval(hair,.118*s*faceW,1.52,-.008,.017,.069,.059,s*.08);
      const x=s*(.049+.002*(k%3))*faceW,y=1.468+.002*(k%3),angle=s*.42;
      lid=y;
      oval(0xf9e8d5,x,y,.12,.028,woman?.014:.011,.008,new T.Quaternion().setFromAxisAngle(up,angle));
      oval(iris,x,y,.128,.011,.012,.005);
      oval(0x20191a,x,y,.132,.0065,.008,.003);
      oval(0xfff9e3,x-.0035,y+.004,.135,.0026,.0026,.002);
      line(0x422727,x,y+.01,.122,.029,.0028,.045*s,angle);
      lid=0;
      line(old?0x62504b:hair,x-s*.003,y+.032,.123,.032,woman?.005:.008,.105*s,angle);
      line(old?0x62504b:hair,x+s*.032,y+.03,.103,.016,.004,-s*.41,s*.64);
      oval(skin,s*.017,1.421,.133,.011,.01,.012);
      oval(0x884935,s*.012,1.416,.149,.005,.0025,.0025);
      if(beard){
        oval(hair,s*.105*faceW,1.406,.032,.016,.067,.043,s*-.22);
        line(hair,s*.02,1.396,.136,.027,.008,-s*.2,s*.23);
      }
      line(lip,s*.016,1.382,.13,.02,.004,s*.135,s*.17);
      if(glasses){
        const g=new T.TorusGeometry(.037,.0033,4,18);
        add(g,'head',0x433637,s*.052,1.464,.142,1,.81,1);g.dispose();
        add(box,'head',0x433637,s*.111,1.47,.074,.006,.006,.15,new T.Quaternion().setFromAxisAngle(up,-s*.32));
      }
      if(old)line(shade,s*.068,1.447,.113,.023,.002,.16*s,s*.57);
    }
    if(glasses)add(box,'head',0x433637,0,1.47,.143,.038,.005,.006);
    oval(woman?0xce6d63:0xb26b58,0,1.375,.128,.026,.005,.005);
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
      const sheen=new T.Color(hair).multiplyScalar(1.34);
      if(woman){
        for(const s of [-1,1]){
          oval(hair,.068*s,1.612,.071,.089,.056,.076,-s*.55);
          for(let j=0;j<4;j++)oval(j%2?sheen:hair,s*(.105+j*.01),1.493-j*.018,.074-j*.012,.019,.12+j*.006,.022,s*-.06);
        }
        if(k===12)oval(hair,0,1.546,-.199,.092,.087,.103);
      }else if(old||k%3===1){
        oval(hair,0,1.609,.045,.128,.061,.083);
        for(let j=0;j<6;j++)oval(j%2?sheen:hair,-.048+.018*j,1.615+.005*j,.105,.083,.018,.034,.34);
      }else if(k%3===0){
        oval(hair,0,1.607,.078,.118,.052,.061);
        oval(sheen,-.046,1.614,.099,.09,.029,.05,.21);
      }else for(let j=-4;j<=4;j++)oval(hair,j*.024,1.594+.012*Math.cos(j*.52+k),.094-.004*j*j,.042,.036+.007*(k%3),.038,.35);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('lidShift',new T.Float32BufferAttribute(blink,1));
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
  function neighbor(k){
    const root=new T.SkinnedMesh(model(k,true),mat),joints=bones.map(([name])=>{const b=new T.Bone();b.name=name;return b;});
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
