// One indexed mesh per eagle. Wings pivot at the shoulder, with a delayed
// stroke at the wrists and visibly separated primaries during the glide.
window.KubachiEagles=(T,scene)=>{
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const pos=[],col=[],ix=[];
  function patch(tone,...points){
    const start=pos.length/3,c=new T.Color(tone);
    for(const v of points){pos.push(...v);col.push(c.r,c.g,c.b)}
    for(let i=2;i<points.length;i++)ix.push(start,start+i-1,start+i);
  }
  for(const s of [-1,1]){
    patch(0x36281e,[.31,0,0],[.05,-.09,.123*s],[-.33,0,0],[.01,.07,0]);
    patch(0x674830,[.42,0,0],[.27,-.07,.084*s],[.08,-.02,0],[.24,.08,0]);
    patch(0x33251b,[-.22,0,0],[-.57,.013,.16*s],[-.61,0,0]);
    patch(0x493525,[.17,0,0],[.19,.052,.38*s],[.13,.073,.73*s],[-.23,.015,.72*s],[-.3,0,.3*s],[-.18,0,0]);
    patch(0x35271d,[.13,.073,.73*s],[.17,.09,.86*s],[-.15,.09,.95*s],[-.23,.015,.72*s]);
    for(let i=0;i<7;i++){
      const a=.14-i*.052,b=1.05+.14*Math.sin(i*.54);
      patch(i%2?0x2c211a:0x392b23,[a+.035,.066,.73*s],[a+.07-i*.032,.12,b*s],
        [a+.02-i*.032,.12,(b-.02)*s],[a-.068,.04,.74*s]);
    }
  }
  let t=0;
  const birds=[0,1].map(i=>{
    const geo=new T.BufferGeometry();
    geo.setIndex(ix);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    const mesh=new T.Mesh(geo,mat);scene.add(mesh);
    return {mesh,points:geo.attributes.position,base:null};
  });
  return (p,dt,cam,y,day)=>{
    t+=dt;
    birds.forEach((bird,i)=>{
      const {mesh,points}=bird;
      mesh.visible=!p.inside&&day>.32;
      if(!mesh.visible)return;
      if(!bird.base||Math.hypot(p.x-bird.base.x,p.z-bird.base.z)>165){
        bird.base={x:p.x,z:p.z,y,angle:cam.yaw-.14+i*1.85,time:t};
      }
      const base=bird.base,u=t-base.time,angle=base.angle+u*(i?-.138:.182),r=i?52:29+7*Math.sin(.26*u);
      const x=base.x+Math.cos(angle)*r,z=base.z+Math.sin(angle)*r;
      const h=base.y+(i?18:7.3)+Math.sin(.46*u+2*i)*2.8;
      mesh.position.set(x,h,z);mesh.rotation.order='YXZ';
      mesh.rotation.set((i?-.23:.19)+.14*Math.cos(u*.58),-angle+(i?1:-1)*Math.PI/2,.07*Math.cos(u*.31));
      const beat=15*t+i,weight=Math.max(0,Math.sin(t*.86+i*2.7)-.55)*2;
      for(let j=0;j<pos.length;j+=3){
        const d=Math.abs(pos[j+2]);if(d<.2)continue;
        const flap=weight*(.48*Math.sin(beat)+.22*Math.max(0,d-.48)*Math.sin(beat-1.6));
        points.array[j+1]=pos[j+1]+flap*d;
        points.array[j+2]=pos[j+2]*Math.cos(flap);
      }
      points.needsUpdate=true;
      if(h-y>3&&h-y<54)window.EngineSound?.birds?.(x-p.x,z-p.z,cam.yaw);
    });
  };
};