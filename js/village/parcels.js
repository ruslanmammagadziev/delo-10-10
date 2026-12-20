// Предмет стоит между ладонями. В машине, за столом и во время других действий его убираем.
window.KubachiParcels=function({T,scene,hero}){
  const root=new T.Group(),items=[],materials=new Map();
  scene.add(root);root.visible=false;root.name='kubachi:parcel';
  const ball=new T.SphereGeometry(1,12,9),box=new T.BoxGeometry();
  function part(i,g,color,x,y,z,w,h,d){
    if(!items[i]){items[i]=new T.Group();root.add(items[i]);}
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.63}));
    const m=new T.Mesh(g,materials.get(color));
    m.position.set(x,y,z);m.scale.set(w,h,d);items[i].add(m);return m;
  }
  const metal=0xb5d0d3,brass=0xffc960,wood=0x915730;
  for(let i=0;i<2;i++){
    part(i,new T.CylinderGeometry(.184,.136,.149,16),wood,0,.022,0,1,1,1);
    for(const y of [-.024,.085])part(i,new T.TorusGeometry(y>0?.18:.148,.014,6,18),0xe49941,0,y,0,1,1,1).rotation.x=Math.PI/2;
    for(let j=0;j<7;j++){
      const x=.113*Math.cos(2.4*j),z=.113*Math.sin(2.4*j),y=.117+.02*Math.cos(4*j);
      part(i,ball,i?0xc6cd38:0xe63925,x,y,z,.049,i?.071:.051,.049);
      part(i,ball,0x659934,x+.012,y+.056,z,.025,.009,.016);
    }
  }
  part(2,ball,metal,0,.083,0,.132,.144,.13);
  part(2,new T.CylinderGeometry(.082,.054,.118,16),metal,0,.25,0,1,1,1);
  for(const y of [.04,.1,.31])part(2,new T.TorusGeometry(y>.2?.079:.13,.009,6,18),brass,0,y,0,1,1,1).rotation.x=Math.PI/2;
  part(2,new T.TorusGeometry(.085,.014,6,18),metal,.121,.15,0,1,1,1);
  part(2,new T.CylinderGeometry(.03,.049,.194,12),metal,-.131,.171,0,1,1,1).rotation.z=.68;
  part(3,box,wood,0,.004,0,.39,.072,.21);
  part(3,box,brass,0,.179,0,.027,.303,.03);
  part(3,box,brass,0,.31,0,.315,.024,.024);
  for(const s of [-1,1]){
    part(3,box,brass,s*.15,.238,0,.012,.146,.012);
    part(3,ball,metal,s*.15,.161,0,.084,.021,.084);
  }
  for(let i=4;i<6;i++){
    part(i,box,0xfff6e4,0,.065,0,.39,.267,.025);
    part(i,box,i===4?0x397055:0xa73046,0,.07,.016,.34,.206,.01);
    part(i,ball,brass,.07,.116,.025,.042,.041,.009);
    for(const s of [-1,1])part(i,box,i===4?0x78aa62:0xffe4a2,s*.066,.04,.025,.085,.085,.012).rotation.z=.78;
  }
  const L=new T.Vector3(),R=L.clone();
  return id=>{
    const B=hero.rig?.anim.bones;
    root.visible=id>=0&&!!B&&hero.root.visible;
    if(!root.visible)return;
    items.forEach((m,i)=>{m.visible=i===id;});
    B.hand_L.getWorldPosition(L);B.hand_R.getWorldPosition(R);
    root.position.lerpVectors(L,R,.5);
    const ry=hero.root.rotation.y;
    root.position.x+=Math.sin(ry)*.065;root.position.z+=Math.cos(ry)*.065;
    root.position.y-=.035;root.rotation.y=ry;
  };
};
