// Local coordinates on the original surveyed plot. Static details sharing
// a primitive are batched per animated part, not per leaf / plate / joint.
window.KubachiYardArt=function(T,estate,plot,land,shadow,flat){
  const {sin,cos,PI}=Math,V=(...a)=>new T.Vector3(...a);
  const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g};
  const root=group(estate.root),lower=-5.1,oak=0x724125,ivory=0xeee2c4,gold=0xd8a95b,dark=0x251e1c;
  const boxG=new T.BoxGeometry(),eggG=new T.SphereGeometry(1,12,9),cupG=new T.CylinderGeometry(1,.82,1,16);
  const surface=new T.MeshLambertMaterial(),batches=new Map();
  function add(o,shape,x,y,z,w,h,d,c,rz=0,rx=0,ry=0){
    let set=batches.get(o);if(!set)batches.set(o,set=new Map());
    let list=set.get(shape);if(!list)set.set(shape,list=[]);
    const rot=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
    list.push([new T.Matrix4().compose(V(x,y,z),rot,V(w,h,d)),new T.Color(c)]);
  }
  const box=(g,...v)=>add(g,boxG,...v),egg=(g,...v)=>add(g,eggG,...v);
  const cup=(g,x,y,z,r,h,c)=>add(g,cupG,x,y,z,r,h,r,c);
  function bake(){
    for(const [parent,shapes] of batches)for(const [geo,items] of shapes){
      const m=new T.InstancedMesh(geo,surface,items.length);
      items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
      m.castShadow=m.receiveShadow=true;parent.add(m);
    }
    batches.clear();
  }
  // Each new project has a visible material delivery and assembly phase.
  const {wx,wz,cowX,cowZ}=plot.layout;
  const anchors={porch:[-3.1,0,1.24],well:[wx+.767,lower,wz+1.277],garden:[8.78,lower,5.09],loft:[1.46,0,.58],terrace:[7.46,0,-4.98],lodge:[-4.73,0,1.13]};
  const supplies=group(root),frame=group(supplies);
  for(let i=0;i<9;i++)box(supplies,0,.045+.085*(i%3),-.21+.21*Math.floor(i/3),1.51,.083,.196,[0xa87043,0x83552e,0xc28a52][i%3]);
  for(const x of [-.54,.54]){
    box(supplies,x,.14,0,.043,.288,.661,dark);
    box(frame,x,.96,0,.096,1.92,.087,oak);
  }
  for(let i=0;i<4;i++)box(frame,0,.5+i*.42,0,1.32,.068,.12,0xb58b57);
  box(frame,0,1.13,.087,1.77,.067,.06,0xba945f,-.85);
  const features={};
  for(const k of Object.keys(anchors)){
    const g=features[k]=group(root),c=0xffffff;
    if(k==='porch'){
      for(const x of [-5.574,-1.801]){box(g,x,1.549,2.271,.248,2.98,.246,c);for(const h of [.13,2.84])box(g,x,h,2.27,.29,.15,.29,0xe0b774)}
      box(g,-2.94,3.14,2.26,5.77,.195,.18,c);
    }else if(k==='well'){
      for(const z of [wz-.734,wz+.734])box(g,wx+.196,lower+.905,z,.148,1.49,.097,c);
      box(g,wx+.262,lower+1.579,wz,.209,.098,1.566,c);
    }else if(k==='garden'){
      box(g,8.84,lower+.18,6.68,1.46,.26,.07,c);
    }else if(k==='loft'){
      for(const x of [.936,2.86,4.773])for(const s of [-1,1]){
        box(g,x+s*.81,2.06,.144,.304,1.59,.074,c);
        for(let i=0;i<11;i++)box(g,x+s*.81,1.398+i*.13,.198,.29,.049,.04,c,-.06);
      }
    }else if(k==='terrace'){
      for(let i=0;i<20;i++)box(g,6.142+i*.25,.54,.119,.242,.98,.037,c);
    }else{
      box(g,-4.34,2.69,.27,2.54,.53,.057,c);
    }
  }
  const lodge=features.lodge;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#233933';ctx.fillRect(0,0,512,96);
  ctx.strokeStyle=ctx.fillStyle='#fff1c4';ctx.lineWidth=3;ctx.strokeRect(6,6,500,84);
  ctx.font='bold 39px Georgia,serif';ctx.textAlign='center';ctx.fillText('ГОСТЕВОЙ ДОМ',256,62);
  const sign=new T.Mesh(new T.PlaneGeometry(2.4,.45),new T.MeshLambertMaterial({map:new T.CanvasTexture(canvas)}));
  sign.position.set(-4.34,2.69,.304);lodge.add(sign);
  const boxes=[],leaves=[],fruit=[],soils=[];
  for(let j=0;j<2;j++){
    const g=group(root,8.84,lower,2.23+3.09*j),plant=group(g,0,.155),berries=group(plant),soil=group(g);
    boxes.push(g);leaves.push(plant);fruit.push(berries);soils.push(soil);
    box(soil,0,.104,0,1.26,.172,2.54,0x70482e);
    for(const s of [-1,1]){
      box(g,s*.68,.14,0,.082,.275,2.73,0x895435);
      box(g,0,.14,1.32*s,1.39,.29,.073,0x9b6640);
      for(const f of [-1,1])box(g,s*.648,.195,1.23*f,.106,.38,.109,0x68412c);
    }
    for(let i=0;i<12;i++){
      const x=i%2?.31:-.31,z=-1.06+.407*Math.floor(i/2);
      box(plant,x,.227,z,.018,.46,.019,0x567c28);
      for(let f=0;f<9;f++){
        const a=f*2.39+i,h=.13+f*.032;
        egg(plant,x+.093*cos(a),h,z+.093*sin(a),.148,.029,.062,[0x38582c,0x789342,0x528339][f%3],.35,0,-a);
      }
      for(let m=0;m<3;m++)egg(berries,x+.085*cos(i+m*2),.23+m*.063,z+.09*sin(i+m*2),.078,.072,.078,[0xdb5522,0xdd7632,0xb33324][m]);
    }
  }
  // A woolly ewe and a russet hen. Heads nod independently of the body.
  const ewe=group(root,4.69,lower,2.48),beak=group(root,4.97,lower,4.05);
  ewe.rotation.y=-1.08;beak.rotation.y=-.95;
  const neck=group(ewe,.54,.89,0),head=group(beak,.19,.333,0);
  for(const x of [-.35,.34])for(const z of [-.17,.17]){
    egg(ewe,x,.324,z,.081,.36,.077,0xb99368);egg(ewe,x+.025,.052,z,.088,.077,.08,0x423933);
  }
  egg(ewe,0,.698,0,.619,.397,.366,0xd6c4a2);
  const fleece=group(ewe,0,.71,0);
  for(let i=0;i<85;i++){
    const h=2*(i+.4)/85-1,q=Math.sqrt(1-h*h);
    egg(fleece,.56*h,.35*q*sin(i*2.399),.316*q*cos(i*2.399),.132,.107,.105,[0xe4dac6,0xcfc2a6,0xe7ddca,0xdad0b7][i%4]);
  }
  egg(neck,.102,.026,0,.25,.214,.183,0x755440,-.45);
  egg(neck,.31,-.085,0,.129,.103,.123,0x4b382f,-.4);
  egg(neck,.035,.189,0,.181,.114,.18,ivory);
  box(neck,-.08,-.147,0,.115,.082,.417,0x9f3426);
  cup(neck,.037,-.246,0,.057,.086,gold);
  for(const s of [-1,1]){
    egg(neck,-.022,.086,s*.212,.118,.048,.125,0x6b4a36,0,s*.451);
    egg(neck,.181,.092,s*.148,.037,.035,.025,dark);
    egg(neck,.193,.102,s*.167,.009,.009,.009,ivory);
    box(beak,0,.119,.058*s,.022,.236,.021,0xd08429);
    for(let j=-1;j<=1;j++)box(beak,.027,.011,s*.058+.017*j,.121,.02,.013,0xb6792c,0,0,.36*j);
    egg(beak,-.039,.293,.116*s,.167,.105,.065,0x873e16,.23);
    for(let j=0;j<5;j++)egg(beak,-.216,.367+.016*j,.04*s,.15,.031,.051,j%2?0x303324:0x4b2a19,-.35-j*.18);
    egg(head,.041,.149,s*.068,.014,.014,.012,0x201810);
  }
  egg(beak,0,.297,0,.214,.173,.136,0xb0581c);
  egg(head,0,.103,0,.091,.164,.085,0xdca252);
  egg(head,.1,.121,0,.074,.031,.039,0xe8a633);
  for(let i=0;i<4;i++)egg(head,-.059+i*.031,.239+.01*sin(i),0,.029,.051,.022,0xb41e15);
  egg(head,.073,.067,0,.026,.047,.042,0xb42c15);
  const hay=[group(root,4.36,lower+.276,6.24),group(root,5.05,lower+.03,3.15),group(root,5.23,lower+.031,4.47)];
  for(let j=0;j<3;j++)for(let i=0;i<40;i++){
    const a=i*2.4,d=.038*Math.sqrt(i);
    egg(hay[j],d*cos(a),.03*(i%3),.56*d*sin(a),j===2?.018:.092,.014,.021,j===2?gold:0x94a340,0,0,a);
  }
  // Tapered sections follow the rib cage and long bridge of the muzzle.
  const cattle=group(root,cowX,lower,cowZ),muzzle=group(cattle,.743,1.177,0),tail=group(cattle,-.84,1.19,0);
  cattle.rotation.y=-1.04;
  function sections(g,path,patches){
    const pos=[],colors=[],idx=[],n=32;
    path.forEach(([x,y,r,w],k)=>{
      for(let i=0;i<n;i++){
        const a=i*2*PI/n,z=sin(a),h=cos(a);
        const v=y+r*h;
        pos.push(x,v,w*z);
        const coat=patches?x<-.25+.14*sin(a*4)&&x>-.63+.12*cos(5*a)||h<-.68&&x<.36:
          h>.03&&Math.abs(z)<.24+.14*sin(x*16);
        const tone=new T.Color(coat?0xf1dfc1:0x8a4628).multiplyScalar(.86+.14*h+.064*sin(i*5+k*17));
        colors.push(tone.r,tone.g,tone.b);
        if(k>0){
          const l=(k-1)*n+i,j=(k-1)*n+(i+1)%n;
          idx.push(l,j,l+n,j,j+n,l+n);
        }
      }
    });
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    const o=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));o.castShadow=o.receiveShadow=true;g.add(o);
  }
  sections(cattle,[[-.92,1,.03,.03],[-.879,1,.24,.244],[-.769,.947,.339,.336],[-.61,.898,.37,.372],[-.43,.87,.409,.382],[-.29,.856,.42,.388],[-.08,.86,.425,.396],[.16,.873,.397,.362],[.33,.895,.388,.324],[.5,.986,.332,.288],[.64,1.064,.232,.209],[.8,1.116,.193,.17],[.91,1.15,.01,.01]],true);
  sections(muzzle,[[-.152,.007,.02,.04],[-.122,.026,.162,.124],[.01,.033,.208,.167],[.16,.014,.187,.149],[.242,-.02,.146,.112],[.34,-.052,.125,.113],[.469,-.063,.115,.114],[.502,-.059,.02,.031]],false);
  egg(muzzle,.443,-.147,0,.126,.057,.112,0x783d32);
  egg(muzzle,.473,-.076,0,.117,.079,.141,0xc78771);
  for(const s of [-1,1]){
    egg(muzzle,.56,-.057,s*.066,.026,.017,.025,0x412423);
    egg(muzzle,.142,.051,s*.147,.053,.034,.018,0x42241a,-.24);
    egg(muzzle,.157,.052,s*.156,.033,.022,.017,0x120f0d);
    egg(muzzle,.169,.06,s*.173,.008,.008,.006,ivory);
    egg(muzzle,-.043,.09,s*.219,.093,.044,.145,0x744029,.07,-s*.375,-s*.37);
    egg(muzzle,-.019,.097,s*.258,.072,.032,.086,0xb87863,.05,-s*.375,-s*.41);
    for(let j=0;j<5;j++)egg(muzzle,.013-j*.014,.181+j*.023,s*(.118+.021*j),.041-.006*j,.053-.004*j,.042-.006*j,0xe4d8b2,0,.55*s);
    for(const l of [-1,1]){
      const x=l<0?-.659:.44,z=s*.216,leg=x+.042*s;
      egg(cattle,x,.727,z,.176,.388,.123,0x854326,.04*l);
      egg(cattle,leg,.398,z,.08,.208,.071,0x985533,-.183);
      egg(cattle,leg-.018,.212,z,.062,.164,.059,0xcbb69c,.177);
      egg(cattle,leg+.007,.078,z,.097,.071,.076,0x3a2a22,.09);
      egg(cattle,leg+.094,.076,z,.009,.043,.007,0x180f0e);
    }
  }
  // Udder, short pail, rolled steel rim, swinging grip and two separate
  // jets. The milk surface follows the shared level, not the camera.
  egg(cattle,-.357,.524,.097,.192,.177,.19,0xc58974);
  const dairy=group(cattle,-.328,0,.245),milk=group(dairy),jets=[];
  const steel=0x9ba7ac,rim=0xd8dfdc;
  for(const s of [-1,1]){
    for(const z of [.021,.201])
      egg(cattle,-.344+s*.069,.368,z,.027,.066,.028,0xba7966);
    const jet=group(dairy,s*.064-.015,0,-.052);
    cup(jet,0,.5,0,.005,1,0xfffce7);jets.push(jet);
    egg(dairy,s*.137,.194,0,.017,.021,.014,0x515656);
    box(dairy,s*.138,.135,.061,.009,.168,.008,steel,0,-.79);
  }
  box(dairy,0,.075,.119,.278,.014,.016,0x3b2920);
  for(let j=0;j<24;j++){
    const a=j*PI/12;
    box(dairy,.12*cos(a),.134,.12*sin(a),.012,.223,.034,steel,-.118,0,-a);
    for(const y of [.032,.238]){
      const d=y<.1?.108:.134;
      box(dairy,d*cos(a),y,d*sin(a),.016,.012,.037,rim,0,0,-a);
    }
  }
  cup(dairy,0,.027,0,.108,.014,0x474746);
  cup(milk,0,0,0,.12,.009,0xfffae3);
  const bowls=[],liquid=[],tools=[],clippings=[],shears=[];
  const manger=group(root,4.523,lower,6.327);
  for(const s of [-1,1]){
    box(manger,.296*s,.128,0,.033,.243,.352,oak);
    box(manger,0,.128,.15*s,.574,.225,.03,0x7f4c29);
    box(manger,0,.236,.15*s,.587,.03,.039,0xaf7946);
  }
  box(manger,0,.082,0,.56,.048,.284,0x41251b);
  hay[0].position.set(4.519,lower+.228,6.335);
  for(const [i,[x,z]] of [[3.981,6.365],[4.96,3.21],[5.08,4.47]].entries()){
    const basin=group(root,x,lower,z),wet=group(basin);
    const size=[1,.79,.565][i];basin.scale.setScalar(size);
    cup(basin,0,.072,0,.221,.145,0x515960);
    cup(basin,0,.144,0,.226,.015,0xb1b7b1);
    cup(basin,0,.155,0,.211,.008,0x333a32);
    cup(wet,0,.162,0,.202,.012,0x5ba8b7);
    bowls.push(basin);liquid.push(wet);
    const gift=group(root);tools.push(gift);
    if(i===0)for(let j=0;j<17;j++)box(gift,.07*cos(j),.018*sin(j),.006*j,.013,.024,.32,0xb9a353,0,.06*j,.07*sin(j));
    if(i===1){
      for(const s of [-1,1]){
        const blade=group(gift,.056,0,0);shears.push(blade);
        egg(blade,-.067,s*.014,0,.048,.024,.02,0x993424);
        box(blade,.017,0,0,.202,.016,.014,0xf0f2f1);
        box(blade,.102,0,0,.074,.011,.011,0xdbe9f2);
        egg(blade,0,0,.013,.016,.016,.01,gold);
      }
      for(let j=0;j<8;j++){
        const tuft=group(root);egg(tuft,0,0,0,.055,.04,.063,ivory);clippings.push(tuft);
      }
    }
    if(i===2){
      cup(gift,0,-.057,0,.129,.085,0xc9944a);
      for(let j=0;j<4;j++){
        cup(gift,0,-.029-.019*j,0,.134-.006*j,.009,j%2?0xa46726:0xf5c87c);
        egg(gift,.062*cos(j*1.57),-.005,.057*sin(j*1.57),.032,.042,.032,0xfff7d9);
      }
      for(let j=0;j<13;j++)egg(gift,0,.112*sin(PI*j/12)-.027,.113*cos(PI*j/12),.009,.018,.018,0xe6bd73);
    }
  }
  egg(tail,-.065,-.35,0,.027,.38,.027,0x7e4326,-.157);
  egg(tail,-.114,-.737,0,.045,.147,.044,0x312019);
  egg(cattle,.655,1.05,0,.039,.255,.228,0x992a21,.46);
  cup(cattle,.67,.818,0,.057,.081,gold);
  for(let j=0;j<2;j++)egg(cattle,.668,.868+j*.035,0,.014,.032,.014,dark);
  // Break up the crest, flight feathers and the face instead of a single flat wing.
  for(const s of [-1,1]){
    for(let i=0;i<7;i++)egg(beak,-.142+i*.029,.26+.014*i,s*.157,.089,.026,.021,[0xb2672e,0x743115,0xa75523][i%3],.486);
    egg(head,.047,.158,s*.078,.005,.005,.005,ivory);
    for(let i=0;i<6;i++)egg(head,-.038+.017*i,.051,s*.062,.023,.057,.021,i%2?0xe0a550:0xb77127,-.146*i);
    egg(neck,.404,-.066,s*.054,.031,.02,.026,0x221b19);
    egg(neck,-.006,.083,s*.238,.093,.034,.089,0xaf8071,0,s*.491);
  }
  for(let j=0;j<40;j++){
    const a=j*2.4,t=j/40;
    egg(neck,.063+.126*cos(a)*t,.275-t*.048,.142*sin(a)*t,.05,.033,.044,j%2?0xefe3cd:0xdac6aa);
  }
  const feast=group(root,7.6,0,-3.54),wine=0x81352c;
  const cloth=group(feast),meal=group(feast),samovar=group(feast,0,.8,-.69),tray=group(feast,0,.804,.38);
  const seats=[],glasses=[];
  for(let j=0;j<4;j++){
    const x=j%2?1:-1,z=j>1?.48:-.47;
    seats.push([7.6+x*.871,z-3.54,x===1?PI:0]);
    box(feast,x*.884,.471,z,.491,.076,.463,oak);
    box(feast,x*.884,.523,z,.464,.051,.455,wine);
    for(const side of [-1,1]){
      box(feast,x*1.09,.47,z+side*.196,.044,.951,.048,oak);
      box(feast,x*.686,.24,z+side*.182,.044,.495,.043,oak);
      box(feast,x*1.08,.905,z,.073,.099,.416,oak);
    }
    box(feast,x*.396,.377,z*1.56,.083,.75,.085,oak);
    cup(meal,x*.367,.81,z,.151,.018,ivory);cup(meal,x*.367,.822,z,.131,.006,0x828ca0);
    cup(meal,x*.367,.826,z,.121,.006,ivory);
    const glass=group(meal,x*.359,.856,z-.238*x);
    glasses.push(glass);cup(glass,0,0,0,.054,.103,0xd5b08a);
    cup(glass,0,.052,0,.047,.003,0x713413);cup(glass,0,-.046,0,.048,.012,gold);
    box(meal,x*.23,.823,z-.13,.175,.012,.024,gold);
  }
  box(feast,0,.747,0,1.14,.08,1.944,oak);
  box(cloth,0,.791,0,1.177,.013,1.971,0xd0b28e);
  for(const s of [-1,1]){
    box(cloth,0,.664,s*.974,1.154,.259,.017,wine);
    for(let j=0;j<15;j++)box(cloth,-.53+j*.075,.647,s*.987,.044,.044,.014,j%2?ivory:gold,.79);
    box(cloth,s*.529,.802,0,.062,.007,1.946,wine);
  }
  for(const [dy,r,h] of [[.065,.091,.13],[.249,.133,.242],[.392,.145,.047],[.443,.039,.05]])cup(samovar,0,dy,0,r,h,gold);
  egg(samovar,0,.265,0,.156,.145,.156,0xb77838);
  cup(samovar,0,.024,0,.157,.054,oak);
  for(const s of [-1,1])box(samovar,s*.174,.312,0,.082,.042,.067,dark);
  box(samovar,0,.169,.175,.034,.046,.131,gold);
  cup(meal,0,.841,0,.237,.06,0xe8e4d1);
  const dishes=Array.from({length:3},()=>group(meal));
  for(let j=0;j<17;j++){
    const a=j*2.4,x=.045*Math.sqrt(j)*cos(a),z=.045*Math.sqrt(j)*sin(a);
    egg(dishes[0],x,.912,z,.047,.041,.047,[wine,0xa64524,0x718228][j%3]);
    if(j<5)cup(dishes[1],0,.876+j*.022,0,.198,.023,j%2?0xbe7b3c:0xecba67);
    box(dishes[2],x,.904+.019*(j%3),z,.064,.054,.087,j%3?0xffdfa6:0x753c22,0,.3,a);
  }
  cup(tray,0,.02,0,.19,.03,0xc2ced6);
  for(let i=0;i<18;i++)egg(tray,.143*cos(i*.349),.047,.143*sin(i*.349),.017,.017,.017,0x697d8a);
  // Domino layout uses the actual public chain only. The bone backs wait
  // by the player who owns them; private pips never leave that client.
  const board=group(feast,0,.806,.08);
  const tiles=Array.from({length:28},(_,i)=>{
    const col=i%6,row=Math.floor(i/6);
    const bone=group(board,((row%2?5-col:col)-2.5)*.148,0,row*.094-.156);
    if(row%2)bone.rotation.y=PI;
    box(bone,0,.014,0,.139,.024,.076,ivory);
    box(bone,0,.027,0,.003,.003,.067,oak);
    return bone;
  });
  const pipSets=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const ink=new T.InstancedMesh(eggG,surface,336);board.add(ink);
  ink.material=new T.MeshBasicMaterial({color:dark});ink.frustumCulled=false;
  const cover=group(feast);
  for(let j=0;j<14;j++){
    const x=(j%7-3)*.084,z=j<7?-.438:.599;
    box(cover,x,.821,z,.075,.03,.136,0x25382e);
    box(cover,x,.839,z,.04,.009,.043,gold,0,0,.77);
  }
  function layout(g){
    ink.count=0;
    tiles.forEach((o,i)=>{
      const bone=g.board[i];o.visible=!!bone;
      if(!bone)return;
      for(let j=0;j<2;j++)for(const k of pipSets[bone[j]]){
        const sign=i%12>=6?-1:1;
        const x=o.position.x+sign*((j-.5)*.068+(k%3-1)*.019);
        ink.setMatrixAt(ink.count++,new T.Matrix4().makeScale(.006,.003,.006).setPosition(x,.027,o.position.z+(Math.floor(k/3)-1)*.019));
      }
    });
    ink.instanceMatrix.needsUpdate=true;
  }
  // The same chest opens in the street at each clue. It is attached to the
  // world rather than to the terrace, which streams out over the hill.
  const chest=group(estate.root.parent),lid=group(chest,0,.59,-.32),loot=group(chest,0,.55,0);
  chest.visible=false;
  box(chest,0,.287,0,1.178,.488,.633,0x673928);
  for(let i=0;i<5;i++)box(chest,0,.116+i*.092,.318,1.137,.088,.025,[0x955530,0x7d4321,0xa06439][i%3]);
  box(lid,0,0,.331,1.21,.14,.694,0x78391c);
  box(lid,0,-.075,.336,1.068,.015,.563,0x81412f);
  for(const s of [-1,1]){
    for(const x of [.374,.544]){
      box(chest,x*s,.302,0,.056,.529,.681,x>.45?0x423d31:gold);
      box(lid,x*s,.011,.33,.061,.17,.696,gold);
      for(let j=0;j<5;j++)egg(chest,x*s,.083+j*.094,.346,.011,.011,.011,dark);
    }
    for(const y of [.072,.524])box(chest,0,y,s*.345,1.211,.036,.038,gold);
  }
  box(chest,0,.502,.369,.128,.152,.041,gold);
  box(chest,0,.487,.394,.023,.052,.01,dark);
  cup(loot,0,.018,0,.272,.039,0xc1d5df);
  for(let i=0;i<24;i++)egg(loot,.227*cos(i*.262),.042,.227*sin(i*.262),.019,.01,.019,0x475568);
  for(let j=0;j<8;j++)egg(loot,.095*cos(j*PI/4),.04,.095*sin(j*PI/4),.067,.009,.023,0x71909e,0,0,-j*PI/4);
  const pouch=group(chest,0,.56,0);
  egg(pouch,0,.037,0,.217,.048,.17,0xa62f1c);
  let cacheCam=null,opening=0,lastStage;
  function checkChest(p){
    const task=p.yardCase,g=p.shared?.game;
    chest.visible=!!(task&&p.courtArea&&g?.phase==='play'&&g.kind==='silver'&&!p.inside);
    cacheCam=null;
    if(!chest.visible)return;
    const [x,z,a,step]=task;
    const u=cos(a),v=sin(a),cx=x+u*1.43,cz=z+v*1.43;
    const y=land(cx,cz);
    if(y==null){chest.visible=false;return}
    chest.position.set(cx,y,cz);chest.rotation.y=Math.atan2(-u,-v);
    const unlocked=g.step>step;
    if(!unlocked||lastStage!==step)opening=0;
    if(unlocked&&!opening)opening=performance.now();
    lastStage=step;
    const t=unlocked?Math.min(1,(performance.now()-opening)/540):0;
    lid.rotation.x=-1.82*t*t*(3-2*t);
    loot.visible=t>.32&&g.step===3;pouch.visible=t>.32&&g.step<3;
    loot.position.y=pouch.position.y=.544+.06*t;
    cacheCam=[V(cx-u*4.02,y+2.54,cz-v*4.02),V(cx-u*.57,y+.794,cz-v*.57)];
  }

  for(const [obj,w,d] of [[cattle,2.51,1.26],[ewe,1.91,1.05],[beak,.75,.59]]){
    const contact=new T.Mesh(flat,shadow);
    contact.scale.set(w,1,d);contact.position.y=.056;obj.add(contact);
  }
  bake();
  for(const g of Object.values(features))for(const m of g.children)if(m.isInstancedMesh){
    // Tint only the trim, leaving brass and timber hardware unchanged.
    m.material=m.material.clone();
  }
  let version=-1;
  const cow=estate.root.getObjectByName('cow');
  const positions=new Map();
  const smooth=f=>{const u=Math.max(0,Math.min(1,f));return u*u*(3-2*u)};
  function chores(p,peers,age){
    const y=p.shared;
    const level=y.pets[0]?.milk||0;
    const shorn=y.pets[1]?.shorn;
    const growth=shorn?1-smooth((age-shorn-4900)/14800):0;
    fleece.scale.setScalar(1-.15*growth*smooth((age-shorn-410)/1220||0));
    manger.visible=!!y.pets[0];
    dairy.visible=!!level;milk.position.y=.048+.056*level;
    milk.visible=!!level;
    for(const tool of [...jets,...tools,...clippings])tool.visible=false;
    for(const [i,a] of y.pets.entries()){
      liquid[i].visible=!!a?.drink;
      bowls[i].visible=!!a?.drink;
    }
    p.milking=false;
    for(const {by,i,at,op,n} of y.chore||[]){
      const f=(age-at)/1950;
      if(f<0||f>1)continue;
      const worker=by===p.gardener?p:peers.find(q=>q.pid===by&&!q.stale);
      if(!worker||worker.court!==3||!KubachiFruit.beside(worker,KubachiFruit.animals[i],2.76))continue;
      const k=smooth((f-.084)/.18)*smooth((.953-f)/.16);
      const swing=sin(PI*5*f),squeeze=sin(PI*8*f);
      const drawing={reach:k,bend:k*.51,crouch:k*.119};
      const here=(u,v,h)=>estate.point(u,v,lower+h);
      let stance;
      if(op==='milk'){
        const pulse=smooth((f-.192)/.577);
        const level=n-1+pulse;
        dairy.visible=true;milk.visible=level>.03;
        milk.position.y=.048+.056*level;
        const hand=s=>{
          const d=cattle.localToWorld(V(-.344+s*.069,.354+.024*squeeze*s,.244));
          const jet=jets[s>0?1:0];
          jet.visible=f>.2&&f<.807&&squeeze*s<.34;
          jet.position.y=milk.position.y;jet.scale.y=.319-milk.position.y;
          return d;
        };
        drawing.handle=hand(1);drawing.left=hand(-1);
        drawing.bend=k*(.773+.035*swing);drawing.crouch=k*.431;
        stance=[2.845,5.623,-.533];
        p.milking=true;
      }else{
        const pouring=op==='drink',pet=op==='stroke',collect=op==='collect';
        const side=pet?[[3.44,6.06],[4.22,3.14],[4.39,4.33]]:
          collect?[[0,0],[3.817,3.227],[4.275,4.613]]:[[3.354,6.249],[4.28,3.227],[4.36,4.58]];
        const [u,v]=side[i];
        let [x,z,h]=pet?[[4.156+.115*swing,6.04,1.319],[4.869+.136*swing,2.917,1.035],[5.017+.057*swing,4.114,.493]][i]:
          collect?[[0,0,0],[4.225+.054*squeeze,2.913+.088*swing,.739+.107*swing],[4.783,4.418,.298+.456*smooth((f-.276)*2.569)]][i]:
          [[4.12,6.36,.392],[4.96,3.21,.239],[5.08,4.47,.238]][i];
        const a=Math.atan2(z-v,x-u);stance=[u,v,a];
        drawing.bend=k*(pet?[.314,.492,.874][i]:collect&&i===1?.723:1.02);
        drawing.crouch=k*(pet?[.011,.034,.236][i]:collect&&i===1?.183:.26);
        if(pouring){
          drawing.pour=f;drawing.floor=plot.y+lower+.149;
          drawing.bend=k*.466;drawing.crouch=k*.083;
          x=u+.776*cos(a);z=v+.776*sin(a);h=1.047;
          liquid[i].visible=f>.414;bowls[i].visible=true;
        }
        drawing.handle=here(x,z,h);
        if(collect&&i===2){
          const lift=smooth((f-.276)*2.569);
          drawing.bend-=k*.369*lift;drawing.crouch-=k*.137*lift;
        }
        if(collect&&i===1){
          for(const [j,blade] of shears.entries())blade.rotation.z=(j?1:-1)*(.252+.196*squeeze);
        }
        if(collect||i===0&&op==='feed'){
          const tool=tools[i];tool.visible=true;
          tool.position.set(x,lower+h-.028,z);tool.scale.setScalar(k);
          drawing.tool=tool;
          if(i===1)for(const [j,t] of clippings.entries()){
            const f0=(f-.202-j*.061)*3.04;
            t.visible=f0>0;t.position.set(4.331-f0*.091,lower+Math.max(.033,h-.75*f0*f0),2.892+j*.029);
            t.scale.setScalar(k);
          }
        }
      }
      const [x,z,a]=plot.world(...stance);
      const step=smooth(f/.221)*smooth((1-f)/.172);
      const yaw=worker.a+Math.atan2(sin(a-worker.a),cos(a-worker.a))*step;
      const speed=step<1?Math.min(2.76,Math.hypot(x-worker.x,z-worker.z)*2.78)*sin(step*PI):0;
      positions.set(worker,{...worker,x:worker.x+(x-worker.x)*step,z:worker.z+(z-worker.z)*step,a:yaw,run:false,speed,supportY:plot.y+lower,lift:0,chorePose:drawing});
    }
  }
  function update(p,peers,tm){
    const y=p.shared;
    checkChest(p);
    root.visible=!!y&&(!p.inside||p.inside===21)&&estate.root.visible;
    if(!root.visible)return;
    if(cow)cow.visible=false;
    cattle.visible=!!y.pets[0];
    const age=Date.now()+(p.courtClock||0);
    const job=y.project;
    supplies.visible=!!job;
    if(job){supplies.position.set(...anchors[job.key]);frame.visible=job.step===2}
    if(y!==version){
      version=y;
      if(y.game?.kind==='bones'&&y.game.board)layout(y.game);
      for(const [k,g] of Object.entries(features)){
        g.visible=!!y.works[k];
        for(const m of g.children)if(m.isInstancedMesh)m.material.color.setHex(y.works[k]===2?0x458a80:0x985331);
      }
    }
    for(let i=0;i<2;i++){
      const b=y.beds[i],v=b?.ready?Math.max(0,Math.min(1,(age-b.at)/(b.ready-b.at))):0;
      boxes[i].visible=!i||!!y.works.garden;
      leaves[i].visible=!!b;leaves[i].scale.setScalar(.32+.68*v);
      fruit[i].visible=v>.63&&b?.crop==='tomato';
      fruit[i].scale.setScalar(.67+.33*v);
      soils[i].scale.y=b?.ready?1.1:1;
    }
    ewe.visible=!!y.pets[1];beak.visible=!!y.pets[2];
    for(const [i,a] of y.pets.entries()){
      hay[i].visible=!!(a?.at&&age<a.ready&&(!a.drink||age-a.drink>4600));
      if(!a)continue;
      const joy=a.stroke&&age-a.stroke<3200?Math.sin((age-a.stroke)/3200*PI):0;
      const drinking=a.drink&&age-a.drink<4600&&age-a.drink>1160;
      const feeding=(hay[i].visible||drinking)&&!joy;
      if(i===0){
        muzzle.rotation.z=-.34+.043*sin(tm*2)-(feeding?.742+.04*sin(tm*8):0)+joy*.39;
        muzzle.rotation.y=joy*.41*sin(5*tm)+.112*sin(tm*1.44);
        muzzle.position.y=1.148-(feeding?.282:0);
        cattle.scale.y=1+.006*sin(3*tm);tail.rotation.x=.39*sin(2.53*tm);
      }else if(i===1){
        neck.rotation.z=.06*sin(1.7*tm)+(feeding?-.71+.18*sin(tm*3):0)+joy*.54;
        neck.rotation.y=.18*sin(tm*2)+joy*.58*sin(tm*4);
        ewe.scale.y=1+.012*sin(tm*3);
      }else if(i===2){
        head.rotation.z=feeding?-.32-1.63*Math.pow(Math.max(0,sin(tm*6)),2):.13*sin(tm*4);
        beak.position.y=lower+joy*.086*Math.abs(sin(tm*7));beak.rotation.y=-1.23+.31*sin(1.4*tm);
      }
    }
    const occupants=[p,...peers].filter(q=>q.court===4&&Math.hypot(q.x-plot.x,q.z-plot.z)<18)
      .sort((a,b)=>(a.pid||p.yardId).localeCompare(b.pid||p.yardId)).slice(0,4);
    feast.visible=occupants.length>0;
    board.visible=cover.visible=y.game?.phase==='play'&&y.game.kind==='bones';
    meal.visible=!!y.table&&!board.visible;tray.visible=!!y.relic&&!board.visible;
    dishes.forEach((o,j)=>o.visible=j===y.table?.dish);
    positions.clear();chores(p,peers,age);
    for(const [j,g] of glasses.entries()){
      g.position.x=j%2?.359:-.359;g.position.y=.856;g.rotation.z=0;
    }
    occupants.forEach((q,j)=>{
      const [x,z,a]=plot.world(...seats[j]),s=y.table;
      const stamp=s?.cheers||((q.pid||p.yardId)===s?.by?s?.raised:0);
      const sip=stamp&&age>=stamp&&age<3300+stamp?sin((age-stamp)*PI/3300):0;
      if(sip){
        glasses[j].position.x=(j%2?1:-1)*(.359+.252*sip);
        glasses[j].position.y=.856+.345*sip;glasses[j].rotation.z=(j%2?1:-1)*.443*sip;
      }
      positions.set(q,{...q,x,z,a,footY:plot.y,supportY:plot.y,run:false,speed:0,sitting:true,sip,lift:0});
    });
  }
  function camera(c,p){
    if(!p.courtArea||!p.shared||p.inside||(!p.court&&!cacheCam))return;
    const key=p.courtView,[x,y,w,h]=p.courtArea;
    const setups={
      home:[[-6.98,5.28,8.422],[-1.88,.167,1.634],12.72],porch:[[-3,1.4,8],[-4.18,1.06,1.2],8.1],
      loft:[[1,3.68,7.98],[2.74,1.94,0],7.2],lodge:[[-3,1.86,8],[-4.1,1.85,1],7.26],
      well:[[wx+3.66,-3.18,wz+.697],[wx+.163,-4.04,wz-.17],3.84],
      garden:[[5.68,-2.48,7.02],[8.63,-4.64,5.18],4.6],
      farm:[[6.58,1.62,1.06],[8.36,-4.83,3.42],6.32],
      store:[[5.03,-.48,6.72],[8.2,-4.26,3.72],6.65],
      pet0:p.milking?[[4.13,-4.212,8.196],[3.693,-4.414,5.417],3.155]:
        [[3.258,-3.31,8.477],[3.519,-4.363,5.621],3.68],
      pet1:[[4.245,-3.776,4.86],[4.422,-4.339,2.811],2.82],
      pet2:[[5.053,-3.81,5.798],[4.815,-4.419,4.172],2.554],
      terrace:[[8.03,2.11,-.85],[7.87,.56,-5.76],4.24],
      table:[[7.74,2.16,-.32],[7.61,.858,-3.68],3.53]
    };
    const [eye,target,width]=setups[key]||setups[p.court===4?'table':'home'];
    const world=([u,h,w])=>{const [a,b]=plot.world(u,w,0);return V(a,plot.y+h,b)};
    const [a,b]=cacheCam||[world(eye),world(target)];
    const span=(cacheCam?3.97:width)*Math.max(innerWidth/w,innerWidth/Math.max(88,h)*(key==='pet0'?.745:key==='pet1'?.883:key==='pet2'?.66:.59));
    c.position.copy(a);c.lookAt(b);
    c.fov=Math.min(113,360/PI*Math.atan(span/(2*c.aspect*a.distanceTo(b))));
    c.updateProjectionMatrix();c.projectionMatrix.elements[8]=1-2*x/innerWidth;c.projectionMatrix.elements[9]=2*y/innerHeight-1;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  return {camera,update,pose:q=>root.visible&&positions.get(q)||q};
};