// Общая сетка на штатном скелете. Отдельные цвета, крой, причёска и аксессуары.
window.KubachiPeople=function(T,hero){
  const bones=window.HERO3D?.rig?.bones;
  if(!hero.rig||!bones)return null;
  const cache=new Map();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>','outgoingLight+=diffuseColor.rgb*.27;\n#include <output_fragment>');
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
    ['#527e79','#cfb588','#272a35','#292427','#c78861']
  ];
  function model(k,small=false){
    const key=small?'npc'+k:k;
    if(cache.has(key))return cache.get(key);
    const [coat,trim,leg,hair,skin]=styles[k],scarf=[5,6,9].includes(k),hat=[1,2,7,10].includes(k),beard=[0,2,3,8].includes(k);
    const pos=[],norm=[],color=[],ids=[],weights=[],indices=[];
    const sphere=new T.SphereGeometry(1,small?9:16,small?7:12),dot=new T.SphereGeometry(1,small?6:10,small?4:7),box=new T.BoxGeometry();
    const V=T.Vector3,m=new T.Matrix4(),n=new T.Matrix3(),v=new V(),q=new T.Quaternion(),up=new V(0,1,0);
    const add=(g,name,c,x,y,z,w,h,d,rot=0)=>{
      const b=bones.findIndex(b=>b[0]===name),C=new T.Color(c),off=pos.length/3;
      m.compose(new V(x,y,z),typeof rot==='number'?q.setFromAxisAngle(new V(0,0,1),rot):rot,new V(w,h,d));
      n.getNormalMatrix(m);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m).toArray(pos,pos.length);
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n).toArray(norm,norm.length);
        color.push(C.r,C.g,C.b);ids.push(b,0,0,0);weights.push(1,0,0,0);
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
    band('spine','#412b24',.916,.17,.044,.13);
    add(box,'spine',trim,0,.916,.13,.075,.037,.012);
    if(k===0||k===3){
      // Чернёная пряжка, вставка и серебряные накладки.
      add(box,'spine','#292a35',0,.916,.139,.058,.027,.007);
      add(box,'spine','#f2e7ca',0,.916,.144,.018,.018,.006,Math.PI/4);
      for(const sign of [-1,1])for(let i=1;i<=4;i++){
        const a=sign*i*.29;
        add(dot,'spine',trim,.17*Math.sin(a),.916,.131*Math.cos(a),.012,.014,.012);
      }
    }
    band('neck',skin,1.292,.067,.19,.062);
    band('chest',trim,1.245,.10,.042,.096,.93);
    for(let j=0;j<5;j++)add(dot,j<2?'spine':'chest',trim,0,.98+j*.057,.133,.011,.011,.006);
    for(const s of [-1,1]){
      const side=s>0?'_L':'_R';
      add(box,'chest',trim,s*.048,1.192,.128,.022,.135,.012,-s*.56);
      if(k===0||k===3)for(let j=0;j<4;j++){
        add(box,'chest','#c5b098',s*(.078+j*.021),1.121,.112-j*.009,.013,.058,.02,-s*.16);
      }
      limb('thigh'+side,'shin'+side,leg,.081,.06);
      limb('shin'+side,'foot'+side,leg,.061,.047);
      add(dot,'shin'+side,leg,s*.058,.426,0,.06,.065,.06);
      add(sphere,'foot'+side,'#422920',s*.052,.068,.045,.067,.069,.131);
      add(dot,'foot'+side,'#211c1d',s*.052,.023,.05,.068,.024,.135);
      add(dot,'upperarm'+side,coat,s*.139,1.178,-.012,.072,.084,.079);
      limb('upperarm'+side,'forearm'+side,coat,.077,.058);
      limb('forearm'+side,'hand'+side,coat,.061,.049);
      add(dot,'forearm'+side,coat,s*.155,1,-.012,.059,.062,.059);
      add(dot,'forearm'+side,trim,s*.209,.796,-.012,.053,.022,.052,s*.25);
      add(dot,'hand'+side,skin,s*.222,.736,0,.046,.072,.054);
      add(dot,'hand'+side,skin,s*.202,.745,.042,.024,.04,.025);
    }
    if(k>=5){
      if(scarf){
        band('hips',coat,.715,.205,.314,.151,.77);
        band('hips',trim,.572,.208,.029,.154);
        add(sphere,'chest',trim,0,1.173,-.054,.187,.132,.121);
        add(box,'spine',woodColor(),.169,.883,.016,.135,.171,.213);
        add(box,'chest',woodColor(),.01,1.123,.131,.025,.382,.024,-.71);
      }else{
        add(sphere,'chest',k===8?0x713826:0x293b4c,0,1.068,-.169,.161,.195,.091);
        for(const s of [-1,1])add(box,'chest',0x57352c,s*.099,1.146,.108,.034,.214,.031);
      }
    }
    function woodColor(){return 0x82422b;}
    oval(skin,0,1.511,0,.222,.246,.211);
    oval(hair,0,1.598,-.042,.24,.212,.213);
    if(beard)oval(hair,0,1.398,.035,.195,.173,.172);
    oval(skin,0,1.485,.04,.212,.166,.191);
    for(const s of [-1,1]){
      oval(skin,.219*s,1.485,0,.041,.062,.04);
      oval(hair,s*.195,1.56,.051,.032,.103,.081,s*.12);
      oval('#fff4db',s*.083,1.521,.208,.044,.049,.017);
      oval('#382321',s*.08,1.52,.22,.03,.041,.012);
      oval('#191419',s*.08,1.522,.228,.02,.031,.008);
      oval('#ffffef',s*.073,1.54,.236,.009,.01,.005);
      oval(hair,s*.088,1.588,.19,.058,.015,.018,s*.13);
      if(!scarf&&k!==4&&k!==7)oval(hair,s*.036,1.414,.225,.052,.019,.014,-s*.18);
    }
    oval('#ca815d',0,1.465,.225,.03,.037,.034);
    oval('#6e382a',0,k===4?1.411:1.39,.206,.046,.01,.013);
    if(scarf){
      oval(trim,0,1.6,-.079,.251,.263,.219);
      oval(trim,0,1.733,.024,.234,.115,.181);
      for(const s of [-1,1])oval(trim,s*.216,1.502,-.03,.058,.216,.162,.09*s);
      oval(trim,0,1.299,-.073,.221,.12,.178);
      oval(coat,0,1.402,.218,.034,.009,.01);
      for(let j=-6;j<=6;j++){
        const a=j*.212;
        oval(j%2?coat:'#fff7d1',.23*Math.sin(a),1.599+.167*Math.cos(a),.135+.026*Math.cos(a),.012,.013,.009);
      }
      oval('#dbb26c',-.144,1.35,.099,.029,.035,.019);
      oval('#326e7d',-.144,1.35,.115,.017,.024,.01);
    }else if(k===0||k===3){
      const wool=k===0?'#322f33':'#d7c1a1';
      band('head',wool,1.795,.248,.265,.243,1.09);
      oval(wool,0,1.924,0,.27,.04,.266);
      for(let j=0;j<42;j++){
        const a=j*2.4;
        oval(j%3?wool:hair,.246*Math.sin(a),1.787+.014*Math.sin(3*a),.241*Math.cos(a),.032,.132,.033,-.09*Math.sin(a));
      }
      for(let j=0;j<27;j++){
        const a=j*2.4;
        oval(wool,.239*Math.sin(a),1.912+.009*Math.sin(3*a),.232*Math.cos(a),.045,.043,.041);
      }
    }else if(hat){
      oval(coat,0,1.721,-.025,.261,.133,.257);
      oval(leg,0,1.671,.09,.245,.031,.234);
      oval(trim,0,1.85,-.024,.028,.015,.028);
    }else{
      for(let j=0;j<13;j++){
        const a=(j/12-.5)*2.95;
        oval(hair,.181*Math.sin(a),1.685+.023*Math.sin(j*4),.14*Math.cos(a),.079,.079,.079);
      }
    }
    const g=new T.BufferGeometry();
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
  return {choose,neighbor};
};
