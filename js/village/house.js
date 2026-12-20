// Гостиная над селом. Комната и предметы строятся один раз на посещение.
window.KubachiHouse = function({T,renderer:r,S,data,el}){
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-5,5,5,-5,.1,70);
  scene.background=new T.Color('#233e51');
  const lamp=new T.DirectionalLight(0xffd8a2,1.08);
  lamp.position.set(4,9,3);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(1024,1024);
  Object.assign(lamp.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:24});
  lamp.shadow.camera.updateProjectionMatrix();
  lamp.shadow.normalBias=.012;
  scene.add(lamp,lamp.target,new T.HemisphereLight(0xe4f4ff,0xe7b396,.65));
  const materials=new Map(),cube=new T.BoxGeometry(),round=new T.SphereGeometry(1,14,10);
  function add(g,c,x,y,z,a=1,b=1,d=1){
    if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.82}));
    const m=new T.Mesh(g,materials.get(c));
    m.position.set(x,y,z);m.scale.set(a,b,d);
    m.castShadow=m.receiveShadow=true;
    scene.add(m);return m;
  }
  const box=(...args)=>add(cube,...args), ball=(...args)=>add(round,...args);
  const cyl=(c,x,y,z,r,h,top=r)=>add(new T.CylinderGeometry(top,r,h,24),c,x,y,z);
  const wood=0x834c34,gold=0xf2ae51,ink=0x17374d,cream=0xffe9ba;
  box(0x51312b,0,-.24,0,6.4,.42,5.5);
  for(let i=0;i<18;i++)box([0xbb7747,0xcb8752,0xc6824c][i%3],0,-.02,-2.55+i*.3,6.3,.09,.292);
  box(0xe7c59f,0,1.48,-2.57,6.35,3,.2);
  for(let j=0;j<10;j++)for(let i=0;i<7;i++){
    const z=-2.48+i*.79+(j%2)*.18;
    box([0xd0a883,0xd9b695,0xb38b69,0xe6c4a2][(i+j*j*3)%4],-3.11,j*.3+.15,z,.22,.293,.785);
  }
  box(wood,-3.08,3,.02,.32,.17,5.78);
  box(wood,0,3,-2.57,6.47,.17,.32);
  for(const x of [-3.04,3.08])box(wood,x,1.47,-2.4,.17,3,.2);
  for(const x of [-1.76,-.48,.8,2.08]){
    box(ink,x,1.84,-2.42,1.23,1.78,.11);
    box(0x90cce2,x,1.84,-2.34,1.09,1.62,.05);
    box(0x7ba7a7,x,1.35,-2.30,1.08,.63,.035);
    box(0x31536a,x,1.84,-2.25,.052,1.66,.055);
    box(0x31536a,x,2.12,-2.25,1.12,.066,.055);
  }
  box(wood,.15,.96,-2.19,5.38,.14,.46);
  box(0x194257,-2.29,.32,-.05,1.28,.51,3.64);
  box(0x215969,-2.8,.77,-.05,.32,.98,3.68);
  for(const z of [-1.24,-.06,1.12]){
    box(0x41818a,-2.14,.61,z,1,.24,1.15);
    box(z<0?0xd75d43:gold,-2.49,.99,z,.3,.63,.65).rotation.z=.22;
  }
  for(const z of [-1.94,1.82])box(0x235764,-2.3,.56,z,1.3,.82,.2);
  box(wood,2.25,.53,-1.41,1.34,1,.94);
  for(const y of [.37,.81]){
    box(0xab6443,2.25,y,-.92,1.23,.39,.08);ball(gold,2.25,y,-.86,.06,.06,.06);
  }
  box(0x66392c,2.25,1.09,-1.41,1.49,.15,1.03);
  cyl(wood,.03,.4,.05,.75,.12);
  cyl(0x593527,.03,.24,.05,.29,.34,.18);
  const silver=0xc8dde6;
  cyl(silver,.08,.49,.05,.48,.05);
  for(const x of [-.2,.28])cyl(cream,x,.61,.14,.095,.21,.13);
  const has=i=>data.bought.includes(i);
  if(has(0)){
    for(const x of [-1.7,.79]){
      cyl(0xad4e31,x,1.23,-2.12,.14,.41,.23);
      for(let n=0;n<8;n++){
        const a=n*2.4;ball(0x477941,x+.2*Math.sin(a),1.55,-2.12+.15*Math.cos(a),.13,.16,.13);
        ball(n%2?0xc82e42:0xf77460,x+.19*Math.sin(a),1.73+.09*Math.sin(a*3),-2.12+.15*Math.cos(a),.095,.11,.09);
      }
    }
  }
  if(has(1)){
    box(0xa03439,.4,.047,.33,3.83,.039,3.54);
    for(const k of [1,-1]){
      box(0xf1c674,.4+k*1.79,.072,.33,.036,.012,3.38);
      box(0xf1c674,.4,.072,.33+k*1.65,3.62,.012,.04);
      for(let i=-7;i<=7;i++)box(cream,.4+i*.244,.066,.33+k*1.81,.12,.012,.13);
    }
    for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
      box(gold,.4+x*1.1,.078,.33+z, .64,.013,.64).rotation.y=Math.PI/4;
      box(ink,.4+x*1.1,.091,.33+z,.47,.013,.47).rotation.y=Math.PI/4;
      box(cream,.4+x*1.1,.103,.33+z,.19,.013,.19).rotation.y=Math.PI/4;
    }
  }
  if(has(2))for(const x of [-2.41,2.48]){
    cyl(wood,x,2.6,-1.71,.022,.92);cyl(ink,x,2.12,-1.71,.28,.19,.09);
    const light=ball(0xffc157,x,1.9,-1.71,.18,.26,.18);
    light.material.emissive.set(0xff982c);
    const l=new T.PointLight(0xffb950,.65,3.1);l.position.set(x,1.75,-1.6);scene.add(l);
  }
  if(has(3))for(let j=0;j<19;j++){
    const x=j*.33-2.97,y=2.62+.045*x*x;
    box(wood,x,y,-1.97,.35,.022,.026).rotation.z=x*.09;
    ball(j%3?0xffcb61:0xff8866,x,y-.07,-1.97,.07,.095,.07).material.emissive.set(0xff8a16);
  }
  if(has(4)){
    ball(silver,2.24,1.48,-1.4,.3,.37,.3);cyl(silver,2.24,1.88,-1.4,.14,.38,.19);
    for(const y of [1.4,1.55,2.09])cyl(ink,2.24,y,-1.4,y>2?.202:.305,.046);
    add(new T.TorusGeometry(.22,.04,8,24),silver,2.51,1.7,-1.4);
    cyl(silver,1.98,1.78,-1.4,.11,.52,.063).rotation.z=.53;
  }
  if(has(5)){
    box(ink,1.4,.28,1.53,1.13,.52,.88);
    box(wood,1.4,.6,1.53,1.22,.18,.96);
    for(const x of [1.05,1.75])box(gold,x,.39,1.53,.085,.66,.982);
  }
  if(has(6)){
    box(wood,-2.94,2.07,.04,.12,1.48,2.06);
    box(0x27516a,-2.86,2.07,.04,.07,1.3,1.86);
    ball(gold,-2.82,2.18,.45,.07,.28,.28);
    for(const [z,h,w,c] of [[-.39,.82,.48,0x628498],[.21,.63,.52,0x467781],[-.12,.41,.62,0x204855]]){
      const peak=add(new T.ConeGeometry(w,h,4),c,-2.79,1.46+h/2,z,.07,1,1);
      peak.rotation.y=0;
    }
  }
  if(has(7)){
    box(wood,2.72,.61,.48,.65,1.21,1.46);
    box(0x663c30,2.64,1.26,.48,.96,.11,1.58);
    for(let j=0;j<4;j++)cyl(silver,2.5,1.39,j*.26,.088,.17);
    box(ink,2.63,1.37,.98,.23,.1,.53);
  }
  if(data.pattern){
    for(let j=0;j<8;j++)box(0xc9e4f9,-2.84,2.1,-1.53,.12,.61,.21).rotation.x=j*Math.PI/8;
    ball(gold,-2.76,2.1,-1.53,.09,.14,.14);
  }
  const trust=data.town?.trust||[];
  if(trust[0]>=2){
    cyl(0x386176,.04,.61,-.28,.11,.16,.25);
    for(let j=0;j<8;j++){
      const a=j*2.4;
      ball([0xad2827,0x84a235,0xfa9613][j%3],.04+.15*Math.cos(a),.71+.052*Math.sin(3*a),-.28+.15*Math.sin(a),.09,.09,.09);
    }
  }
  if(trust[1]>=2){
    const x=-.43,z=-2.11;
    cyl(wood,x,1.13,z,.18,.16);
    ball(gold,x,1.43,z,.24,.32,.22);
    cyl(ink,x,1.72,z,.21,.05);
    cyl(gold,x,1.83,z,.07,.21);
    for(const s of [-1,1])add(new T.TorusGeometry(.12,.03,6,14),gold,x+s*.23,1.46,z);
    cyl(gold,x,1.34,z+.28,.04,.22).rotation.x=Math.PI/2;
  }
  if(trust[2]>=2){
    box(wood,-2.94,1.76,1.78,.28,.09,.95);
    box(ink,-2.83,1.98,1.78,.28,.37,.59);
    box(silver,-2.83,2.16,1.78,.30,.08,.61);
    box(ink,-2.83,2.24,1.78,.22,.10,.23);
    for(const [x,r,c] of [[-2.63,.16,silver],[-2.55,.117,ink]])cyl(c,x,1.96,1.79,r,.12).rotation.z=Math.PI/2;
  }
  if(data.days>=7){
    box(ink,1.65,1.21,-1.54,.36,.17,.36);
    cyl(gold,1.65,1.48,-1.54,.06,.4);
    cyl(gold,1.65,1.81,-1.54,.10,.36,.24);
    for(const x of [1.46,1.84])add(new T.TorusGeometry(.115,.025,6,16),gold,x,1.85,-1.54);
  }
  let angle=.63;
  function render(){
    const rect=el.querySelector('.room-window').getBoundingClientRect();
    const aspect=innerWidth/innerHeight, scale=Math.min(rect.width/9.35,rect.height/7.8);
    const h=innerHeight/scale,w=h*aspect,shift=(rect.y+rect.height/2-innerHeight/2)/scale;
    const offset=(innerWidth/2-rect.x-rect.width/2)/scale;
    cam.left=-w/2+offset;cam.right=w/2+offset;cam.bottom=-h/2+shift;cam.top=h/2+shift;
    cam.position.set(14*Math.sin(angle),11,14*Math.cos(angle));
    cam.lookAt(0,1.1,0);cam.updateProjectionMatrix();r.render(scene,cam);
  }
  const view=el.querySelector('.room-window');
  let start=null;
  view.onpointerdown=e=>{start=e.clientX;view.setPointerCapture(e.pointerId);};
  view.onpointermove=e=>{if(start===null)return;angle=Math.max(.1,Math.min(1.42,angle+(e.clientX-start)*.009));start=e.clientX;render();};
  view.onpointerup=view.onpointercancel=()=>{start=null;};
  S.paused=true;
  const loop=()=>{if(scene.parent===null)render();};
  render();
  window.addEventListener('resize',loop);
  return Object.assign(()=>{
    window.removeEventListener('resize',loop);S.paused=false;
    new Set(scene.children.filter(o=>o.geometry).map(o=>o.geometry)).forEach(g=>g.dispose());
    materials.forEach(m=>m.dispose());lamp.shadow.dispose();
  },{render});
};
