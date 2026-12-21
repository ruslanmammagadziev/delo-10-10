// Authoring source: tools/build_street.py. Self-contained to support offline play.
window.KubachiStreet=function(T,M,scene){
  const raw=atob('KUBACHI_STREET_DATA');
  if(raw.slice(0,4)!=='KBC1')throw Error('Invalid street bundle');
  const data=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  const kit={},groups=new Map(),{sin,cos,hypot,PI}=Math;
  let p=4;
  while(p<raw.length){
    const name=raw.slice(p,p+12).split('\0')[0];p+=12;
    const n=data.getUint16(p,true),count=data.getUint32(p+2,true);p+=6;
    const v=new Float32Array(n*6),tints=new Uint32Array(n);
    for(let i=0;i<n;i++,p+=12){
      for(let j=0;j<3;j++){
        v[i*6+j]=data.getInt16(p+j*2,true)*.0005;
        v[i*6+j+3]=data.getInt8(p+6+j)/127;
      }
      tints[i]=data.getUint32(p+8)&0xffffff;
    }
    const index=new Uint16Array(data.buffer,p,count);p+=count*2;
    kit[name]={v,tints,index};
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function place(area,name,x,z,a,y=M.ground(x,z),paint,scale=1,grade=0){
    if(!groups.has(area))groups.set(area,{P:[],N:[],C:[],I:[]});
    const {P,N,C,I}=groups.get(area),offset=P.length/3;
    const {v,tints,index}=kit[name],c=cos(a),s=sin(a);
    for(let i=0,j=0;i<v.length;i+=6,j++){
      const u=v[i]*scale,r=v[i+2]*scale;
      P.push(x+u*c-r*s,y+v[i+1]*scale+u*grade,z+u*s+r*c);
      N.push(v[i+3]*c-v[i+5]*s,v[i+4],v[i+3]*s+v[i+5]*c);
      const t=tints[j],col=paint?paint(t):t;
      const ao=(.76+.24*Math.min(1,Math.max(0,v[i+1]*1.65)))/255;
      C.push((col>>16)*ao,((col>>8)&255)*ao,(col&255)*ao);
    }
    for(const id of index)I.push(id+offset);
  }
  function frame(x,z,a){
    return (u,d)=>[x+u*cos(a)-d*sin(a),z+u*sin(a)+d*cos(a)];
  }
  function booth(x,z,a,tint,j){
    const y=M.ground(x,z),at=frame(x,z,a);
    place('market','Bazaar',x,z,a,y,c=>c===0x287b78?tint:c);
    const hues=[0xec9328,0xc83818,0xb5be46,0x7d2947,0xefc23f];
    for(let i=0;i<4;i++){
      const [X,Z]=at((i-1.5)*.90,.41),fruit=hues[(j+i)%hues.length];
      place('harvest','Fruit',X,Z,a+(i%2)*PI/2,y+1.09,c=>{
        if(((c>>16)&255)<185)return c;
        return c===0xd53c1e?fruit-0x090909:c===0xc0331b?fruit-0x171713:fruit;
      });
    }
    M.obstacle(M.rect(x,z,4,1.99,a),y+2.78);
  }
  booth(-13,5,.43,0x287e72,0);
  booth(-18,3,.43,0xb24a31,2);
  booth(4,13,.43,0x416c89,1);
  // Preserve access to the original door between the tables and bench.
  const angle=.264-PI,cafe=frame(53.65,33.92,angle),floor=M.ground(53.65,33.92);
  place('cafe','Canopy',...cafe(-1.1,3.33),angle,floor,c=>c===0x287b78?0x17645e:c);
  for(const [name,u,r,w,d,a] of [['Bistro',-2,4.82,2.05,.93,-.12],['Bistro',-4.39,4.44,2.04,.90,.09],
    ['Bench',2.75,3.91,1.73,.57,0],['Geranium',1.49,3.88,.56,.56,0],['Geranium',-3.26,3.84,.56,.56,0],
    ['Geranium',-5.34,5.38,.55,.55,0],['Geranium',3.98,3.94,.55,.55,0]]){
    const [x,z]=cafe(u,r),y=M.ground(x,z);
    place('cafe',name,x,z,angle+a,y);
    M.obstacle(M.rect(x,z,w,d,angle+a),y+1.04);
  }
  const lamps=[[98,105],[95,98],[83,86],[-288,-897],[-275,-893],[-196,-13],[-165,-5]];
  for(const [x,z] of lamps){
    place(x>0?'tower':x<-230?'mosque':'school','Lantern',x,z,0);
    M.obstacle(M.rect(x,z,.26,.26),M.ground(x,z)+4.05);
  }
  // Follow both the wall tangent and the gradient at the edge of the lane.
  function wall(x,z,X,Z){
    const len=hypot(X-x,Z-z),n=Math.ceil(len/3.24),a=Math.atan2(Z-z,X-x);
    for(let i=0;i<n;i++){
      const at=t=>[x+(X-x)*t/n,z+(Z-z)*t/n];
      const [u,v]=at(i+.5),y=M.ground(u,v);
      const s=len/(3.2*n),grade=(M.ground(...at(i+1))-M.ground(...at(i)))/(len/n);
      if(M.hit(u,v,.4))continue;
      place('tower','Terrace',u,v,a,y,c=>i%2?c-0x0b0b0b:c,s,grade);
      M.obstacle(M.rect(u,v,len/n,.47*s,a),y+1.05*s);
    }
  }
  wall(79.4,85.1,89.8,97.75);
  wall(96.1,91.75,103.4,100.15);
  wall(107.4,100.2,114.15,96.4);
  // One special side elevation, exactly aligned to the west wall above the bend.
  const corner=M.buildings.find(o=>o.id===410769404);
  if(corner){
    const [x0,z0,,,,,x1,z1]=corner.p,a=Math.atan2(z1-z0,x1-x0);
    const along=frame(x1,z1,a),[x,z]=along(-4.14,.06);
    place('tower','Gallery',x,z,a,corner.top-3.38);
    const [X,Z]=along(-3.32,.07),elev=M.ground(X,Z);
    place('tower','Courtyard',X,Z,a,elev);
    M.obstacle(M.rect(X,Z,2.18,.68,a),elev+2.64);
  }
  // Planters on the masoned facades next to the terrace, above the doorway.
  for(const [id,i] of [[410776658,0],[410772302,0],[750667337,2],[750667359,0]]){
    const house=M.buildings.find(o=>o.id===id);
    if(!house)continue;
    const p=id===410776658?[31.3,24.7,48.9,29.46]:house.p;
    const x=p[i],z=p[i+1],dx=p[i+2]-x,dz=p[i+3]-z;
    const n=Math.max(1,Math.floor(hypot(dx,dz)/3.45));
    for(let j=0;j<n;j+=2){
      const t=(j+.5)/n;
      place(id>700000000?'tower':'cafe','Sill',x+dx*t,z+dz*t,Math.atan2(dz,dx)+PI,house.top-2.41);
    }
  }
  // Small clumps and scree sit in the unpaved margin, away from doors.
  // Their distribution comes from the local road tangent, not a full-screen effect.
  let state=9206;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const patches=new Map();
  for(const road of M.roads){
    const {p,w}=road;
    if(w<3)continue;
    for(let i=2;i<p.length;i+=2){
      const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=hypot(dx,dz);
      if(Math.min(p[i],p[i-2])>144||Math.max(p[i],p[i-2])<-42||
        Math.min(p[i+1],p[i-1])>139||Math.max(p[i+1],p[i-1])<-16)continue;
      for(const side of [-1,1])for(let t=.2;t<len;t+=.22+rand()*.59){
        const off=side*(w*.5+.46+rand()**2*2.42);
        const x=p[i-2]+(dx*t-dz*off)/len,z=p[i-1]+(dz*t+dx*off)/len;
        if(x< -42||x>144||z< -16||z>139||M.hit(x,z,.24))continue;
        const lane=M.near(x,z);
        if(!lane||lane.d<lane.s.road.w*.5+.32)continue;
        const slot=Math.floor(x/48)+','+Math.floor(z/48);
        if(!patches.has(slot))patches.set(slot,{P:[],N:[],C:[],I:[]});
        const {P,N,C,I}=patches.get(slot);
        const y=M.ground(x,z);
        function vertex(X,Y,Z,color,k){
          P.push(X,Y,Z);N.push(0,1,0);
          C.push(k*(color>>16),k*(color>>8&255),k*(color&255));
        }
        if(rand()<.39){
          const r=.027+.119*rand()**2,c=rand()<.6?0xad9880:0x806e57,ix=P.length/3;
          vertex(x,y+r*.67,z,c,1.1/255);
          for(let j=0;j<5;j++){
            const a=j*1.2566,r0=r*(1+rand()*.43);
            vertex(x+r0*sin(a),y-.024,z+.7*r0*cos(a),c,(.55+rand()*.22)/255);
            I.push(ix,ix+j+1,ix+(j+1)%5+1);
          }
        }
        if((x>-31&&x<24&&z>2&&z<25)||(x>39&&x<62&&z>24&&z<33)||
            (x>92&&x<118&&z>97&&z<121)||rand()<.31)continue;
        const c=[0x888631,0xb39a43,0x82863a,0x798244,0xd0b867][Math.floor(rand()*5)];
        const h=.081+.24*rand()**1.63;
        for(let k=0;k<14;k++){
          const a=k*2.4,ax=sin(a),az=cos(a),r=rand()*.32,b=.012+.023*rand();
          const X=x+ax*r,Z=z+az*r,Y=M.ground(X,Z),ix=P.length/3;
          vertex(X-az*b,Y-.029,Z+ax*b,c,.45/255);
          vertex(X+az*b,Y-.029,Z-ax*b,c,.55/255);
          vertex(X+ax*.105+.022,Y+h*(.39+rand()*.92),Z+az*.094,c,1.36/255);
          I.push(ix,ix+1,ix+2);
        }
      }
    }
  }
  for(const [slot,buf] of patches)groups.set('edge:'+slot,buf);
  const batches=[];
  for(const [area,{P,N,C,I}] of groups){
    const g=new T.BufferGeometry();
    for(const [attr,v] of [['position',P],['normal',N],['color',C]])
      g.setAttribute(attr,new T.Float32BufferAttribute(v,3));
    g.setIndex(I);g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    mesh.receiveShadow=true;mesh.castShadow=!area.startsWith('edge:');mesh.name='street:'+area;
    scene.add(mesh);batches.push(mesh);
  }
  return (x,z)=>{
    for(const mesh of batches){
      const {center,radius}=mesh.geometry.boundingSphere;
      mesh.visible=hypot(x-center.x,z-center.z)<radius+(mesh.name==='street:harvest'?34:mesh.name.startsWith('street:edge:')?42:126);
    }
  };
};


// Ground contact follows the same two-metre triangles as the controller.
// One patch for walking and driving. Airborne height softens the footprint.
window.KubachiContact=function(T,M,scene){
  const geo=new T.PlaneGeometry(1,1,8,8),uv=geo.attributes.uv,p=geo.attributes.position;
  const shadow=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,
    uniforms:{fade:{value:1},shape:{value:1}},
    vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 u;uniform float fade;uniform float shape;
    void main(){vec2 v=abs(2.*u-1.);float r=mix(dot(v,v),max(v.x*v.x,v.y*v.y),shape);
      gl_FragColor=vec4(.084,.047,.056,fade*(1.-smoothstep(.02,1.,r))*exp(-r*.93));}`
  }));
  shadow.frustumCulled=false;shadow.name='ground contact';scene.add(shadow);
  const N=32,dustGeo=new T.BufferGeometry(),ages=new T.BufferAttribute(new Float32Array(N).fill(2),1);
  const pos=new T.BufferAttribute(new Float32Array(N*3),3);
  dustGeo.setAttribute('position',pos);dustGeo.setAttribute('age',ages);
  const plume=new T.Points(dustGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`attribute float age;varying float life;
    void main(){life=age;vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;gl_PointSize=clamp((255.+age*610.)/max(1.,-eye.z),2.,182.);}`,
    fragmentShader:`varying float life;
    void main(){vec2 q=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(q,q));
      gl_FragColor=vec4(.87,.734,.565,.21*a*a*max(0.,1.-life));}`
  }));
  plume.frustumCulled=false;plume.name='wheel dust';scene.add(plume);
  let next=0,travel=0,lastX,lastZ;
  return (x,y,z,yaw,car,fly,speed,dt,roof)=>{
    const co=Math.cos(yaw),si=Math.sin(yaw);
    shadow.material.uniforms.fade.value=car?.66:.58/(1+2.1*fly);
    shadow.material.uniforms.shape.value=car?1:0;
    for(let i=0;i<p.count;i++){
      const dx=(uv.getX(i)-.5)*(car?2.56:1.08+fly*.52),dz=(.5-uv.getY(i))*(car?5.08:.83+fly*.51);
      const X=x+dx*co+dz*si,Z=z-dx*si+dz*co;
      p.setXYZ(i,X,(roof?y:M.ground(X,Z))+.023,Z);
    }
    p.needsUpdate=true;
    const jump=Math.hypot(x-lastX,z-lastZ)>6;
    lastX=x;lastZ=z;
    let live=false;
    for(let i=0;i<N;i++){
      const t=ages.getX(i);
      if(t>=1)continue;
      ages.setX(i,jump?2:t+dt*1.24);pos.setY(i,pos.getY(i)+dt*.41);
      live=true;
    }
    if(car&&Math.abs(speed)>3&&!jump){
      const lane=M.near(x,z);
      if(lane&&lane.d<lane.s.road.w*.5+.7&&lane.s.road.kind!=='tertiary'){
        travel+=Math.abs(speed)*dt;
        if(travel>.73){
          travel%=.73;
          for(const side of [-1,1]){
            const k=next++%N,L=(1.46+Math.random()*.34)*Math.sign(speed);
            const X=x+side*.75*co-L*si,Z=z-side*.75*si-L*co;
            pos.setXYZ(k,X,M.ground(X,Z)+.19,Z);ages.setX(k,Math.max(0,.64-speed*.041));live=true;
          }
        }
      }
    }
    if(live)pos.needsUpdate=ages.needsUpdate=true;
    plume.visible=live;
  };
};
