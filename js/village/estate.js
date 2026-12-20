// Архитектура площади и гостевого дома. Повторяющиеся детали объединены в партии.
window.KubachiEstate=function(T,scene){
  const root=new T.Group(),cube=new T.BoxGeometry(),leaf=new T.SphereGeometry(1,8,6);
  root.name='kubachi:estate';scene.add(root);
  const stone=new T.MeshStandardMaterial({roughness:.89});
  stone.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>','outgoingLight+=diffuseColor.rgb*.29;\n#include <output_fragment>');
  };
  const glow=new T.MeshBasicMaterial(), wood=0x713e2d, gold=0xe9ac4e, cream=0xffe6ae, blue=0x245968;
  let batch,origin;
  const groups=[];
  function start(x,z,ry,show){
    batch=[[],[],[]];origin=new T.Group();origin.position.set(x,0,z);origin.rotation.y=ry;
    groups.push([origin,show]);root.add(origin);
  }
  const obj=new T.Object3D();
  function box(c,x,y,z,w,h,d,r=0,t=0,b=0){
    obj.position.set(x,y,z);obj.rotation.set(t,0,r);obj.scale.set(w,h,d);obj.updateMatrix();
    batch[b].push([obj.matrix.clone(),new T.Color(c)]);
  }
  function end(){
    batch.forEach((a,i)=>{
      if(!a.length)return;
      const m=new T.InstancedMesh(i===1?leaf:cube,i===2?glow:stone,a.length);
      a.forEach(([mat,c],j)=>{m.setMatrixAt(j,mat);m.setColorAt(j,c);});
      m.castShadow=i!==2;m.receiveShadow=true;origin.add(m);
    });
  }
  function pot(x,y,z){
    box(wood,x,y+.15,z,.63,.3,.46);
    box(gold,x,y+.28,z,.69,.06,.49);
    for(let i=0;i<8;i++){
      const dx=x+.23*Math.sin(4*i),dz=z+.17*Math.cos(4*i);
      box(0x497332,dx,y+.39,dz,.17,.21,.17,0,0,1);
      box(i%2?0xd53b44:cream,dx,y+.55+.07*Math.sin(i),dz,.09,.095,.09,0,0,1);
    }
  }
  function light(x,y,z){
    box(wood,x,y,z,.23,.45,.23);
    box(0xffce68,x,y,z,.26,.29,.26,0,0,2);
    box(wood,x,y+.22,z,.31,.09,.31);
  }
  function shade(x,y,z,w,c){
    for(let i=0;i<11;i++){
      const a=x+(i-5)*w/11;
      box(i%2?cream:c,a,y,z,w/11+.004,.073,1.38,0,.28);
      box(i%2?cream:c,a,y-.27,z+.65,w/11,.22,.055);
    }
  }
  // Гостевой дом. На всех уровнях габариты совпадают с коллизией.
  start(85,-3,Math.PI,()=>true);
  box(0xb28a66,0,2.65,0,7.6,5.3,5.6);
  for(let j=0;j<19;j++)for(let i=0;i<10;i++){
    const x=-3.42+.76*i;
    box([0xc69c71,0xb88d69,0xd3ab80,0xd4a777][(i*31+j*7+i*j)%4],x,.15+j*.275,2.81,.748,.264,.052);
  }
  box(0x93734f,0,.02,3.9,8.15,.046,2.38);
  for(let i=-4;i<=4;i++)for(let j=0;j<3;j++)box((j+i)%2?0xbca280:0xb09776,i*.89,.052,3.1+j*.78,.87,.04,.755);
  box(wood,0,5.32,0,8,.19,6);
  for(const s of [-1,1]){
    box(0x455866,s*2,5.92,0,4.36,.14,6.28,-s*.27);
    for(let i=0;i<=16;i++)box(0x354458,s*2,6.01,-3.1+i*.385,4.36,.045,.038,-s*.27);
    for(let j=0;j<10;j++)box(0x995e40,s*3.69,.26+j*.53,2.86,.25,.50,.14);
  }
  for(let i=0;i<15;i++)box(0x975637,0,5.37+i*.07,2.84,7.6-i*.49,.071,.1);
  box(0xd6ad7e,-2.45,5.98,-1.7,.65,1.9,.75);box(wood,-2.45,6.95,-1.7,.81,.16,.89);
  for(const y of [1.42,4.01])for(const x of [-2.38,0,2.38]){
    if(!x&&y<2)continue;
    box(wood,x,y,2.88,1.49,1.79,.12);
    box(0x6d9aa8,x,y,2.956,1.27,1.59,.05);
    for(const s of [-1,1])box(cream,x+s*.32,y,2.99,.04,1.65,.04);
    box(cream,x,y+.19,3,1.38,.06,.06);
    box(wood,x,y-.92,2.99,1.67,.11,.28);
  }
  box(wood,0,1.14,2.86,1.54,2.28,.23);
  for(let j=-3;j<=3;j++)box(0x984e31,j*.19,1.13,3,.18,2.11,.07);
  box(gold,-.47,1.15,3.07,.12,.12,.1);
  box(wood,0,2.8,3.27,7.7,.23,1.39);
  for(let j=-3;j<=3;j++)box(wood,j*1.22,2.66,3.32,.14,.25,1.46);
  for(let i=-16;i<=16;i++)box(wood,i*.218,3.31,3.85,.07,.96,.075);
  box(wood,0,3.79,3.85,7.38,.13,.14);
  for(const x of [-3.56,3.56])box(wood,x,3.99,3.85,.19,2.35,.19);
  box(0x566270,0,5.26,3.52,7.98,.13,1.71,0,.17);end();
  start(85,-3,Math.PI,d=>d.level[2]>0);
  for(const s of [-1,1]){pot(s*1.25,0,3.27);light(s*1.21,2.07,3.13);pot(s*2.5,3.43,3.97);}
  box(blue,0,.09,3.77,1.76,.06,1.55);
  for(const s of [-1,1])box(gold,s*.72,.131,3.77,.05,.01,1.52);end();
  start(85,-3,Math.PI,d=>d.level[2]>1);
  for(let i=-6;i<=6;i++)box(0xffd579,i*.55,4.6+.013*i*i,4.04,.12,.15,.12,0,0,2);
  for(const s of [-1,1])shade(2.38*s,2.45,3.53,2.15,blue);end();
  for(let i=0;i<2;i++){
    const x=i?7.83:23.12,z=i?-13.98:-11.83,c=i?0x146a76:0xb24430;
    start(x,z,-.14,d=>d.level[i]>0);
    shade(0,5.05,3.10,4.95,c);
    for(const s of [-1,1])light(2.15*s,2.13,2.81);end();
    start(x,z,-.14,d=>d.level[i]>1);
    for(let j=-3;j<=3;j++)pot(j*.67,3.01,2.8);
    for(let j=-4;j<=4;j++)box(0xffd679,j*.52,4.24+.012*j*j,3.82,.09,.13,.09,0,0,2);end();
  }
  // Цветы и праздничная подсветка музея за помощь соседям.
  start(15.35,-12.92,-.14,d=>d.count>=1);
  for(const s of [-1,1])for(let j=0;j<4;j++){
    if(s>0&&(j===1||j===2))continue;
    pot(s*(1.56+j*.68),.48,2.96);
  }end();
  start(15.35,-12.92,-.14,d=>d.count>=3);
  for(let j=-7;j<=7;j++){
    box(wood,j*.66,4.51+.01*j*j,3.92,.68,.03,.03,.03*j);
    box(0xffc15c,j*.66,4.4+.01*j*j,3.92,.103,.16,.12,0,0,2);
  }
  for(const s of [-1,1])light(1.05*s,2.06,2.83);end();
  start(15.35,-12.92,-.14,d=>d.count>=6);
  for(const x of [-3,0,3]){
    box(0x962d38,x,3.03,3.91,1.66,1.61,.065);
    for(const c of [-.73,.73])box(gold,x+c,3.03,3.96,.06,1.54,.035);
    for(const [i,c] of [cream,blue,gold].entries())box(c,x,3.03,3.97+i*.02,.8-.24*i,.8-.24*i,.027,.785);
    for(let j=-6;j<=6;j++)box(cream,x+j*.123,2.17,3.92,.05,.135,.03);
  }
  end();
  return {root,refresh(d){for(const [g,show] of groups)g.visible=show(d);}};
};
