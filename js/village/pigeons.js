// Стаи на обочинах. Тела и крылья всех птиц рисуются двумя сетками.
window.KubachiPigeons=function({T,S,scene,quality},traffic){
  const root=new T.Group();root.name='street:pigeons';scene.add(root);
  const spots=[[80.4,-12.9],[16.4,-7.7],[31.5,-48.3],[-38,6.4]];
  const n=quality==='low'?4:7,count=n*spots.length;
  const part=new T.Object3D(),v=new T.Vector3(),normal=new T.Matrix3();
  const pos=[],norm=[],colors=[],idx=[],oval=new T.SphereGeometry(1,6,4);
  function add(color,x,y,z,w,h,d,rx=0){
    const c=new T.Color(color),start=pos.length/3;
    part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.x=rx;
    part.updateMatrix();normal.getNormalMatrix(part.matrix);
    for(let i=0;i<oval.attributes.position.count;i++){
      v.fromBufferAttribute(oval.attributes.position,i).applyMatrix4(part.matrix).toArray(pos,pos.length);
      v.fromBufferAttribute(oval.attributes.normal,i).applyNormalMatrix(normal).toArray(norm,norm.length);
      colors.push(c.r,c.g,c.b);
    }
    for(const i of oval.index.array)idx.push(start+i);
  }
  add(0xa8afbd,0,0,0,.101,.105,.182,-.25);
  add(0x356964,0,.091,.101,.077,.096,.072);
  add(0x435165,0,.154,.13,.073,.073,.08);
  add(0xe5a95d,0,.14,.209,.028,.019,.048);
  add(0x374154,0,-.008,-.182,.085,.026,.119);
  for(const s of [-1,1]){
    add(0x171f24,s*.058,.17,.165,.013,.014,.015);
    add(0xc15b34,s*.044,-.12,0,.011,.039,.012);
  }
  const geometry=new T.BufferGeometry();
  for(const [key,src] of [['position',pos],['normal',norm],['color',colors]])geometry.setAttribute(key,new T.Float32BufferAttribute(src,3));
  geometry.setIndex(idx);
  const bodies=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({vertexColors:true}),count);
  const wings=new T.InstancedMesh(oval,new T.MeshStandardMaterial({color:0x71839a}),count*2);
  for(const mesh of [bodies,wings]){
    mesh.castShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
  }
  const bird=new T.Object3D(),wing=new T.Object3D(),m=new T.Matrix4();
  const flocks=spots.map(([x,z])=>({x,z,age:0,flying:false,dir:0,homes:Array.from({length:n},(_,i)=>{
    const a=x+.35*Math.sqrt(i)*Math.sin(i*2.4),b=z+.33*Math.sqrt(i)*Math.cos(i*2.4);
    return [a,S.region.ground(a,b),b];
  })}));
  let clock=0;
  function step(dt){
    clock+=dt;
    let j=0;
    for(const f of flocks){
      let source=null;
      if(Math.hypot(S.px-f.x,S.pz-f.z)<(S.mode==='drive'?5:3.1))source={x:S.px,z:S.pz};
      else source=traffic.fleet.find(c=>Math.hypot(c.box.x-f.x,c.box.z-f.z)<3.4)?.box;
      if(!f.flying&&source){
        f.flying=true;f.age=0;f.dir=Math.atan2(f.x-source.x,f.z-source.z);
      }
      if(f.flying){
        f.age+=dt;
        if(f.age>9.7){f.flying=false;f.age=0;}
      }
      for(let i=0;i<n;i++,j++){
        const [x,y,z]=f.homes[i],a=i*2.39+clock*.77;
        const u=Math.min(1,Math.max(0,(f.age-i*.062)/9.2)),flight=u>0&&u<1;
        const phase=u*Math.PI*2,dir=f.dir+.12*(i-3),lift=Math.sin(u*Math.PI);
        const r=(2.7+.19*i)*lift,dx=r*Math.sin(dir+phase),dz=r*Math.cos(dir+phase);
        const height=flight?(5.3+.42*i)*Math.pow(lift,.7)+.16*Math.sin(phase*5)*lift:0;
        bird.position.set(x+dx,y+.16+height,z+dz);
        bird.rotation.set(flight?-.28*Math.cos(phase):.43*Math.pow(Math.max(0,Math.sin(a*4)),6),
          flight?dir+phase+Math.atan2(2*lift,Math.cos(u*Math.PI)):i*2.4+.45*Math.sin(a),flight?-.22:0,'YXZ');
        bird.updateMatrix();bodies.setMatrixAt(j,bird.matrix);
        const flap=flight?.95*Math.sin(43*clock+i):0;
        for(let k=0;k<2;k++){
          const s=k?1:-1;
          wing.position.set(s*(flight?.08+.174*Math.cos(flap):.082),flight?.037+.174*Math.sin(flap):.012,flight?0:-.057);
          wing.rotation.set(0,0,s*flap);
          if(flight)wing.scale.set(.214,.027,.104);else wing.scale.set(.039,.074,.16);
          wing.updateMatrix();wings.setMatrixAt(j*2+k,m.multiplyMatrices(bird.matrix,wing.matrix));
        }
      }
    }
    bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
  }
  return {root,step};
};
