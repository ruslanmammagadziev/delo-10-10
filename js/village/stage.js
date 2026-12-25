// In-world conversations. The cast uses the same costume, skeleton and lighting as play.
// A shot never writes to the real player pose, collision state or network snapshot.
window.KubachiStage=function(T,scene){
  const {sin,cos,PI,abs}=Math,vec=(...a)=>new T.Vector3(...a);
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{const x=clamp(t);return x*x*(3-2*x)};
  let prop,last;
  function object(kind){
    const g=new T.Group();
    function part(shape,color,x,y,z,metalness=.15){
      const mesh=new T.Mesh(shape,new T.MeshStandardMaterial({color,metalness,roughness:.42}));
      mesh.position.set(x,y,z);mesh.castShadow=true;g.add(mesh);return mesh;
    }
    const loop=(r,w,x,y,z,c=0xffc366)=>part(new T.TorusGeometry(r,w,8,26),c,x,y,z,.55);
    const box=(x,y,z,c,a=0,b=0,d=0)=>part(new T.BoxGeometry(x,y,z),c,a,b,d);
    if(kind==='key'){
      loop(.042,.011,0,.083,0);box(.019,.151,.015,0xc79048,0,-.035);
      for(let i=0;i<3;i++)box(.037-i*.006,.013,.016,0xe8b068,.016,-.1+i*.023);
    }else if(kind==='bread'){
      box(.31,.09,.195,0xc7a073);
      box(.313,.021,.2,0xf1dfbb,0,.04);
      box(.018,.118,.201,0x8f4234);
    }else if(kind==='camera'){
      box(.208,.139,.075,0x272527);box(.056,.031,.04,0x444444,-.043,.079);
      part(new T.CylinderGeometry(.055,.061,.084,24),0x191d27,0,0,.062).rotation.x=PI/2;
      loop(.047,.004,0,0,.108);box(.032,.017,.004,0xffefdd,.078,.04,.039);
    }else if(kind==='brooch'){
      loop(.079,.008,0,0,0,0xe6ebec);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        const petal=loop(.023,.005,.044*cos(a),.044*sin(a),.002);
        petal.rotation.z=a;petal.scale.y=.6;
      }
      part(new T.SphereGeometry(.026,18,12),0x10a896,0,0,.01);
    }else{
      const parcel=kind==='box';
      box(.259,parcel?.157:.126,.156,parcel?0x98643a:0x862b37);
      if(parcel){
        for(let j=0;j<6;j++)part(new T.SphereGeometry(.04,10,8),0xff9231,j%3*.077-.077,.077,j<3?-.035:.035);
      }else{
        box(.263,.014,.16,0xedc788);box(.015,.13,.16,0xedc788);
        for(const s of [-1,1])loop(.028,.007,s*.024,.085,0).rotation.z=s*.5;
        for(let i=0;i<5;i++)box(.008,.068,.007,0x231c21,.089+i*.006,.033,.084).rotation.z=-.32;
      }
    }
    return g;
  }
  const props=new Map();
  // A two-link reach to the same contact point for differently sized actors.
  function reach(model,goal,weight,side,up){
    const {body,limbs}=model;
    const {arm,hand,wrist,tailor}=limbs.find(l=>l.d===side);
    const delta=body.worldToLocal(goal.clone()).sub(arm.position);
    const axis=delta.clone().normalize(),pole=vec(0,-1,side*.52);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const a=-hand.position.y,b=-wrist.position.y+.085,c=Math.min(a+b-.001,Math.max(.16,delta.length()));
    const along=(a*a-b*b+c*c)/(2*c);
    const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    const down=vec(0,-1,0),q=d=>new T.Quaternion().setFromUnitVectors(down,d.normalize());
    const upper=q(elbow.clone()),lower=q(axis.multiplyScalar(c).sub(elbow));
    arm.quaternion.slerp(upper,weight);
    hand.quaternion.slerp(upper.invert().multiply(lower),weight);
    wrist.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(0,side*.43,up?.09:-.28)),weight);
    tailor();
  }
  function frame(s,actors,camera,dt){
    if(prop)prop.visible=false;
    if(!s){last=null;return}
    const me=actors.get('me'),npc=actors.get('speaker');
    if(!me?.model.body||!npc?.model.body)return;
    const {angle,t,mood,who,kind}=s,A=me.o.position,B=npc.o.position;
    const X=vec(cos(angle),0,sin(angle)),Z=vec(-X.z,0,X.x),mid=A.clone().lerp(B,.5);
    const at=(x,y,z)=>mid.clone().addScaledVector(X,x).addScaledVector(Z,z).add(vec(0,y,0));
    const seconds=s.age, high=mood==='five',struggle=mood==='snatch',throwing=mood==='catch';
    const exchange=high||struggle||throwing||mood==='give'||mood==='take';
    const near=exchange?0:who===0?-.145:.145;
    if(last!==s){s.pan=0;s.zoom=0;last=s}
    s.pan+=(near-s.pan)*(1-Math.exp(-dt*4));
    s.zoom+=((exchange?0:.25)-s.zoom)*(1-Math.exp(-dt*4));
    const u=seconds*.46,wide=clamp(.8/camera.aspect);
    const distance=(camera.aspect<1?2.36:2.15)-s.zoom+.105*cos(u);
    camera.position.copy(at(s.pan*.74+.19*sin(u),1.49+.025*cos(u),distance));
    camera.lookAt(at(s.pan,1.08+.16*s.zoom-.04*wide,0));
    camera.fov=2*Math.atan(Math.max(.83,(A.distanceTo(B)*.5+.43)/camera.aspect)/distance)*180/PI;
    // Reverse over the same side of the axis. Keep both sets of hands
    // in frame during a transfer, then cut on the line, not on syllables.
    const line=s.speech,emphasis=line?.stress||0;
    if((!exchange||t>2.18)&&mood!=='hold'&&!s.stunt&&seconds>.64){
      const sign=who?1:-1,talent=who?npc:me;
      const eye=talent.model.head.getWorldPosition(vec());
      const lens=eye.clone().addScaledVector(X,-sign*.91).addScaledVector(Z,.748+.021*sin(u));
      lens.y+=.037;
      camera.position.copy(lens);
      eye.y-=.161;
      camera.lookAt(eye.addScaledVector(X,-sign*.054));
      camera.fov=2*Math.atan(Math.max(.815,.525/camera.aspect)/2.39)*180/PI;
    }
    camera.updateProjectionMatrix();
    const tap=ease(t/.48)*(1-ease((t-1.04)/.47)),shake=sin(t*14);
    const height=Math.min(me.model.head.getWorldPosition(vec()).y,npc.model.head.getWorldPosition(vec()).y)-mid.y;
    const target=at(0,high?height-.05+.08*ease(t/.53):1.19+.055*sin(t*4),.14);
    if(struggle)target.addScaledVector(X,.106*shake*tap);
    for(const [index,actor] of [me,npc].entries()){
      const sign=index?-1:1,model=actor.model,speak=who===index;
      actor.o.visible=true;
      model.head.rotateZ((speak?.012:.021)*sin(t*3.6+index)+(speak?0:.042*sin(3*t)*emphasis)-.087*(exchange&&!high?tap:0));
      model.head.rotateY(sign*(.17+.033*sin(t*4)));
      if(mood==='hold'){
        reach(model,target,1,sign,false);
      }else if(!exchange){
        const k=ease(t/.35)*(.52*(1-ease((t-1.64)/.5))+.55*emphasis+.22*(line?.rise||0)+.175*(line?1:0));
        if(speak){
          const goal=at(-sign*(.29+.057*sin(t*5)),1.18+.105*sin(t*3.17)+.12*emphasis,.29);
          if(mood==='argue')goal.y+=.23;
          if(mood==='point'){goal.addScaledVector(X,sign*.18);goal.y+=.24}
          reach(model,goal,k,sign,false);
        }
        if(mood==='argue')model.body.rotateZ(-.065*sin(3*t)*k);
      }else{
        if(speak&&!high&&!struggle&&t>1.45){
          const rise=line?.rise||0;
          const lift=ease((t-1.45)/.57)*(.71+.24*emphasis+.12*rise)*(line?1:0);
          const hand=at(-sign*(.191+.041*cos(t*3)),height-.168+.087*rise+.072*emphasis,.187);
          reach(model,hand,clamp(lift),sign,true);
          model.body.rotateZ(-.08*emphasis+.029*rise);
        }
        const lag=throwing?(index?1-ease((t-.53)/.28):ease((t-.5)/.42)):1;
        if(high)model.body.rotateZ(-.045*tap);
        reach(model,target,tap*lag,sign,high);
      }
    }
    const prank=actors.get('stunt');
    if(prank){
      prank.o.visible=true;
      const k=s.rush||0;
      prank.model.body.rotateZ(-.27*k);
      prank.model.head.rotateZ(.16*k);
      reach(prank.model,target,k,1,false);
    }
    if(kind&&!high){
      if(!props.has(kind)){const g=object(kind);props.set(kind,g);scene.add(g)}
      prop=props.get(kind);prop.visible=true;
      const hand=(a,side)=>a.model.limbs.find(l=>l.d===side).wrist.localToWorld(vec(0,-.076,0));
      const give=mood!=='give',transfer=ease((t-.44)/.56);
      const f=mood==='hold'?.5:throwing?ease((t-.47)/.55):struggle?ease((t-.85)/.27):exchange?(give?transfer:1-transfer):who===0?1:0;
      prop.position.copy(hand(npc,-1)).lerp(hand(me,1),f);
      prop.position.y+=kind==='box'?.087:.036;
      if(throwing)prop.position.y+=1.9*f*(1-f);
      prop.rotation.set(.12, -angle+.23*sin(t*2),throwing?2*PI*f:.12*sin(t*3));
    }
    // Keep unrelated passers-by out of the foreground, including wedding extras.
    for(const a of actors.values()){
      if(a===me||a===npc||a===prank)continue;
      const v=a.o.position.clone().sub(mid),depth=v.dot(Z);
      if(depth>-.34&&depth<distance+.6&&abs(v.dot(X))<(a.model.body?1.15:3.2))a.o.visible=false;
    }
  }
  return frame;
};
