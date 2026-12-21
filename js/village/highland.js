// GPU buffers baked from the KubachiSquare build. East = +x, south = +z, yaw points east.
window.KubachiHighland=async function(canvas){
  const T=THREE,C=KubachiCircleScene, {sin,cos,abs,hypot,floor,PI}=Math;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),v=(...a)=>new T.Vector3(...a);
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const camera=new T.PerspectiveCamera(61,1,.055,25000);
  let pixel=Math.min(devicePixelRatio,1.65,Math.sqrt(2100000/(innerWidth*innerHeight)));
  function resize(){
    renderer.setPixelRatio(pixel);renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  resize();addEventListener('resize',resize);renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.background=new T.Color(0xcddde5);scene.fog=new T.FogExp2(0xd9e2e2,.0038);
  const warm=new T.DirectionalLight(0xffe3bf,.73),sky=new T.HemisphereLight(0xfffafe,0xc4b7ae,.67);
  scene.add(warm,sky,warm.target);warm.castShadow=true;
  warm.shadow.mapSize.set(1536,1536);warm.shadow.bias=-.00039;warm.shadow.normalBias=.026;
  Object.assign(warm.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:2,far:145});
  warm.shadow.camera.updateProjectionMatrix();
  const dome=new T.Mesh(new T.SphereGeometry(22600,36,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{daylight:{value:1}},
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float daylight;varying vec3 ray;void main(){vec3 d=normalize(ray);
    float sun=max(0.,dot(d,normalize(vec3(-.52,.74,-.6))));
    vec3 blue=mix(vec3(.88,.91,.91),vec3(.19,.46,.81),pow(max(d.y,0.),.52));
    blue=mix(vec3(.38,.44,.59)-max(d.y,0.)*.32,blue,daylight);gl_FragColor=vec4(blue+vec3(1.,.75,.5)*(.48*pow(sun,50.)+.6*pow(sun,600.)),1.);}`
  }));scene.add(dome);
  async function fetchData(key,json=false){
    const res=await fetch('highland/'+key+'.kz?v=13');
    if(!res.ok)throw Error('Не загрузился участок '+key);
    let bytes=await res.arrayBuffer();
    if(new Uint8Array(bytes)[0]===31){
      if(typeof DecompressionStream==='function'&&Blob.prototype.stream)
        bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      else{const a=fflate.gunzipSync(new Uint8Array(bytes));bytes=a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)}
    }
    return json?JSON.parse(new TextDecoder().decode(bytes)):C.parse(T,C.unpack(bytes)).geometries;
  }
  const matte=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  function normals(shader){
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  }
  matte.onBeforeCompile=normals;
  const loader=new T.TextureLoader();
  const maps=['DryStone','Blocks','Oak','Moss','Gravel'].map(name=>{
    const tex=loader.load('highland/'+name+'.webp?v=13');tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
  });
  function surface(i){
    const m=matte.clone();
    m.customProgramCacheKey=()=>'land'+i;
    m.onBeforeCompile=s=>{
      normals(s);s.uniforms.rock={value:maps[i===2?2:i===4?4:i===3?0:1]};
      s.uniforms.grass={value:maps[3]};
      s.vertexShader='varying vec3 uvw;varying vec3 localN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nuvw=(modelMatrix*vec4(position,1.)).xyz;localN=normal;');
      s.fragmentShader='varying vec3 uvw;varying vec3 localN;uniform sampler2D rock;uniform sampler2D grass;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 n=abs(normalize(localN));
        vec2 uv=n.y>.67?uvw.xz:vec2((n.x>n.z?uvw.z:uvw.x),-uvw.y);
        vec3 t=texture2D(rock,uv*${i===4?'.36':i===2?'1.1':'.32'}).rgb;
        ${i===4?`float vegetation=smoothstep(-.034,.04,diffuseColor.g-diffuseColor.r);
          t=mix(t,texture2D(grass,uv*.16).rgb,vegetation);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.4+t*1.2),.91);`:
          `float neutral=dot(t,vec3(.32,.56,.12));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.29)+1.48*t,${i===6?'smoothstep(.25,.56,diffuseColor.r)*.6':'.82'});`}
      `);
    };
    return m;
  }
  const mats=[matte,surface(1),surface(2),surface(3),surface(4),matte,surface(6)];
  const mesh=(geo,mat=matte,parent=scene)=>{
    const o=new T.Mesh(geo,mat);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
  };
  const group=(parent=scene)=>{const g=new T.Group();parent.add(g);return g};
  const signal=new AbortController().signal;
  let progress=0;
  const special=k=>C.load(T,k,signal,(s,n)=>{if(k==='circle')progress=n||0});
  const tiles=new Map(),waiting=new Set(),errors=new Map();
  // Sparse four-metre buckets hold exact projected faces. Terrain interpolation
  // uses the triangle actually rendered beneath each wheel, including irregular LOD cells.
  function index(parent,terrain,wall){
    const buckets=new Map();
    parent.updateMatrixWorld(true);
    for(const child of parent.children){
      if(!child.isMesh||child.isInstancedMesh)continue;
      const pos=child.geometry.attributes.position.array,I=child.geometry.index.array;
      const soil=child.material===mats[4],ox=parent.position.x,oy=parent.position.y,oz=parent.position.z;
      if(soil&&!terrain||!soil&&!wall)continue;
      for(let j=0;j<I.length;j+=3){
        const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
        const x=pos[a]+ox,z=pos[a+2]+oz,y=pos[a+1]+oy;
        const u=pos[b]-pos[a],w=pos[b+2]-pos[a+2],r=pos[c]-pos[a],s=pos[c+2]-pos[a+2];
        const h=pos[b+1]-pos[a+1],k=pos[c+1]-pos[a+1],det=u*s-r*w;
        if(soil?abs(det)<.00001:abs(det)>.04||Math.max(abs(h),abs(k))<.66||Math.max(abs(u),abs(w),abs(r),abs(s))<.23)continue;
        const face=[x,z,y,u,w,r,s,h,k,det];
        for(let i=floor((x+Math.min(0,u,r))/4);i<=floor((x+Math.max(0,u,r))/4);i++)
        for(let j=floor((z+Math.min(0,w,s))/4);j<=floor((z+Math.max(0,w,s))/4);j++){
          const key=i*4096+j;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(face);
        }
      }
    }
    return buckets;
  }
  const cell=x=>clamp(floor((x+2200)/300),0,11);
  const keyAt=(x,z)=>cell(x)+'_'+cell(z),bucket=(x,z)=>floor(x/4)*4096+floor(z/4);
  function ground(x,z){
    const list=tiles.get(keyAt(x,z))?.grid.get(bucket(x,z));
    if(list)for(const f of list){
      if(!f[9])continue;
      const u=((x-f[0])*f[6]-(z-f[1])*f[5])/f[9],v=((z-f[1])*f[3]-(x-f[0])*f[4])/f[9];
      if(u>=-.0001&&v>=-.0001&&u+v<1.0001)return f[2]+f[7]*u+f[8]*v;
    }
    return null;
  }
  const focus=[],decor=new Map();
  async function request(key){
    if(tiles.has(key)||waiting.has(key)||errors.get(key)>Date.now())return;
    waiting.add(key);
    try{
      const [x,z]=key.split('_').map(Number),g=group();
      const shapes=await fetchData('d'+key);
      g.position.set(x*300-2050,0,z*300-2050);
      for(const [i,geo] of shapes)mesh(geo,mats[i],g);
      const entry={g,grid:index(g,true,true)};
      tiles.set(key,entry);
      if(atlas?.props.some(([a,b])=>a===x&&b===z))loadDecor(key,entry);
    }catch(e){errors.set(key,Date.now()+3000);console.warn(e.message)}
    finally{waiting.delete(key)}
  }
  let atlas,decorMeshes,avatar,rooms;
  async function loadDecor(key,entry){
    try{
      const rows=await fetchData('p'+key,true);
      if(tiles.get(key)===entry)decor.set(key,rows);
    }catch{}
  }
  let lastDecorX=1e5,lastDecorZ=1e5;
  const batches=new Map();
  function dress(x,z){
    if(!decorMeshes||hypot(x-lastDecorX,z-lastDecorZ)<6)return;
    lastDecorX=x;lastDecorZ=z;
    const o=new T.Object3D();
    for(const [id,geo] of decorMeshes){
      if(!batches.has(id)){
        const m=new T.InstancedMesh(geo,matte,160);m.frustumCulled=false;m.castShadow=id===1;m.receiveShadow=true;scene.add(m);batches.set(id,m);
      }
      batches.get(id).count=0;
    }
    for(const entries of decor.values())for(const [i,X,Y,Z,a,s=1,t=1,h=1] of entries){
      const m=batches.get(i);
      if(!m||m.count>=160||hypot(x-X,z-Z)>(i===1?102:i<5?25:58))continue;
      o.position.set(X,Y,Z);o.rotation.y=-a*PI/180;o.scale.set(s,h,t);o.updateMatrix();m.setMatrixAt(m.count++,o.matrix);
    }
    for(const m of batches.values())m.instanceMatrix.needsUpdate=true;
  }
  let wedding,showDance;
  async function landmark(key){
    const {geometries,animation}=await special(key);
    const g=group(),[x,z,y]=C.meta.frames[key];g.position.set(x,y,z);
    mesh(geometries.get(100),key==='circle'?matte:mats[6],g);
    if(key==='circle'){
      wedding={geometries,animation};
      const heads=new Map();
      for(const [X,Z,Y,a,s,i] of C.meta.heads){
        const o=new T.Object3D();o.position.set(X-x,Y-y,Z-z);o.rotation.y=-a*PI/180;o.scale.setScalar(s);o.updateMatrix();
        if(!heads.has(i))heads.set(i,[]);heads.get(i).push(o.matrix);
      }
      for(const [i,ms] of heads){
        const batch=new T.InstancedMesh(geometries.get(120+i),matte,ms.length);
        ms.forEach((m,j)=>batch.setMatrixAt(j,m));batch.frustumCulled=false;g.add(batch);
      }
      const actors=[0,1,2,3].map(i=>dancer(g,i));
      showDance=(t,paired)=>actors.forEach((fn,i)=>fn(t,paired&&i>=2));
    }
    focus.push({g,key,x,z,grid:key==='circle'?null:index(g,false,true)});
  }
  // Play the 56 baked joints. A player borrows the dance, keeping their own
  // head and the translation of their avatar instead of the performer's route.
  function dancer(parent,i,face){
    const {geometries:G,animation:A}=wedding,off=i*14,tmp=new T.Quaternion();
    const parts=Array.from({length:14},(_,k)=>{
      const o=G.has(k+off)?mesh(G.get(k+off),matte,parent):group(parent);
      if(k===1&&i>=2)mesh(face||G.get(206+i),matte,o);
      return o;
    });
    function read(o,j,h,a){
      o.position.set(A[j],A[j+1],A[j+2]).lerp(tmpPos.set(A[h],A[h+1],A[h+2]),a).multiplyScalar(.0005);
      const quat=(q,r)=>q.set(A[r+3],A[r+4],A[r+5],A[r+6]).normalize();
      quat(o.quaternion,j).slerp(quat(tmp,h),a);
    }
    const tmpPos=v(),offset=v();
    return (t,hide=false)=>{
      for(const part of parts)part.visible=!hide;
      if(hide)return;
      const f=(t%30)*12,l=floor(f);
      parts.forEach((o,k)=>{
        read(o,(l*56+off+k)*7,(((l+1)%360)*56+off+k)*7,f-l);
        if(face){
          if(!k)offset.set(o.position.x,0,o.position.z);
          o.position.sub(offset);
        }
      });
    };
  }
  const faceId=[16,9,8,1,12,0],suits=[5,1,4,1,0,4];
  function person(look=0){
    const root=new T.Group(),pose=group(root),s=suits[look],part=(k,parent,x=0,y=0,z=0)=>{
      const o=mesh(avatar.get(k),matte,parent);o.position.set(x,y,z);return o;
    };
    const body=part(20+s,pose),head=part(60+faceId[look],body,0,.62);
    const limbs=[-1,1].map(d=>{
      const arm=part(30+s,body,0,.392,.196*d),thigh=part(1,body,0,0,.091*d),shin=part(2,thigh,0,-.388);
      return {d,arm,hand:part(40+s,arm,0,-.265),thigh,shin,foot:part(3,shin,0,-.4)};
    });
    const troupe=group(root);
    let time=0,phase=0,play;
    function animate(dt,speed=0,action='',clock=0){
      const dance=action==='dance'&&wedding;
      pose.visible=!dance;troupe.visible=!!dance;
      if(dance){
        play??=dancer(troupe,s%2?3:2,avatar.get(60+faceId[look]));
        return play(clock);
      }
      const f=Math.min(1,speed*.48),r=clamp((speed-2)/4,0,1),jump=action==='jump'?1:0;
      time+=dt;phase+=dt*(6+1.46*speed);
      body.position.y=.879+sin(time*2.7)*.004-f*(.025+cos(phase*2)*(.017+r*.036));
      body.rotation.z=-.015-r*.17;body.rotation.y=sin(phase)*.087*f;
      head.rotation.z=-body.rotation.z*.7;head.rotation.y=.092*sin(time*1.7);
      for(const {d,arm,hand,thigh,shin,foot} of limbs){
        const swing=cos(phase)*d*f;
        arm.rotation.set(-d*(.134+jump*.7),0,-.13-.26*r-swing*(.36+r*.52));
        hand.rotation.z=.22+r*.82+.18*f;
        if(action==='wave'&&d===1){arm.rotation.x=-1.73;hand.rotation.x=-1.15+sin(time*8)*.4}
        const bend=.069+f*(.14+Math.max(0,-sin(phase)*d)*(.54+.64*r));
        thigh.rotation.z=swing*(.38+r*.34)+bend*.52+r*.12+jump*(d>0?.71:.05);
        shin.rotation.z=-bend-jump*.56;
        foot.rotation.z=-thigh.rotation.z-shin.rotation.z-body.rotation.z-.32*Math.max(0,-swing);
      }
    }
    animate(0);return {root,animate,rig:{anim:{update:(dt,o)=>animate(dt,o.speed)}}};
  }
  const cars=new Map(),loading=new Set(),colors=[0xffffff,0xd48976,0x95b7e3,0xb3d4a1,0xffdd99,0x81878d,0xcf97d0];
  function orderCar(n){
    if(loading.has(n)||cars.has(n))return;
    loading.add(n);fetchData('auto'+n).then(g=>cars.set(n,g)).catch(()=>setTimeout(()=>loading.delete(n),3500));
  }
  function vehicle(n,paint){
    const model=cars.get(n),root=new T.Group(),[key,L,W,H,B,F,R,O,r]=atlas.garage[n];
    const gloss=new T.MeshPhongMaterial({vertexColors:true,color:colors[paint]||colors[0],side:T.DoubleSide,specular:0x333438,shininess:43});
    gloss.onBeforeCompile=normals;
    mesh(model.get(1),gloss,root);
    const wheels=[];
    for(let j=0;j<2;j++)for(const d of [-1,1]){
      const axle=group(root);axle.position.set((L/2-O-j*B)/1000,r/1000,d*(j?R:F)/2000);
      const wheel=mesh(model.get(2),matte,axle);wheel.rotation.y=d<0?PI:0;wheels.push({axle,wheel,j,d});
    }
    let roll=0;
    return {root,dispose:()=>gloss.dispose(),animate(dt,speed,act,t,p){
      roll+=speed*dt*1000/r;
      for(const {axle,wheel,j,d} of wheels){axle.rotation.y=j?0:-(p.turn||0)*.35;wheel.rotation.z=-d*roll}
    }};
  }
  const contact=document.createElement('canvas');contact.width=contact.height=96;
  const painter=contact.getContext('2d'),fade=painter.createRadialGradient(48,48,0,48,48,48);
  fade.addColorStop(0,'#1b1311ce');fade.addColorStop(.52,'#1b131186');fade.addColorStop(1,'#1b131100');
  painter.fillStyle=fade;painter.fillRect(0,0,96,96);
  const blob=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const plane=new T.PlaneGeometry(1,1);plane.rotateX(-PI/2);
  const actors=new Map();
  function remove(id){
    const actor=actors.get(id);
    if(actor){actor.o.removeFromParent();actor.model.dispose?.();actors.delete(id)}
  }
  function floorY(x,z){
    if(hypot(x+62,z-34)<6.75)return 6.454;
    return ground(x,z)??0;
  }
  function actor(p,dt,t,inside){
    const id=p.pid||'me',car=p.car>=0;
    if(p.ride||p.inside!==inside||p.storyOnly){remove(id);return}
    if(car)orderCar(p.car);
    if(car&&!cars.has(p.car)&&p.pid?.startsWith('lane'))return;
    const ready=car&&cars.has(p.car),style=ready?'c'+p.car+'-'+p.paint:'p'+p.look;
    let item=actors.get(id);
    if(item?.style!==style){
      remove(id);
      const model=ready?vehicle(p.car,p.paint):person(p.look),o=group();
      const shadow=new T.Mesh(plane,blob);o.add(shadow);shadow.scale.set(ready?5.35:1.16,1,ready?2.63:.86);
      shadow.position.y=.048;o.add(model.root);item={model,o,style};actors.set(id,item);
    }
    const {model,o}=item;
    const {x,z,a}=p,y=inside?-500:floorY(x,z);
    o.position.set(inside?p.ix||0:x,y,inside?p.iz||0:z);o.rotation.set(0,-a,0,'YXZ');
    if(ready){
      const U=cos(a),V=sin(a),h=(u,w)=>ground(x+u*U-w*V,z+u*V+w*U)??y;
      const front=h(1.21,0),back=h(-1.21,0);
      o.rotation.z=Math.atan2(front-back,2.42);o.rotation.x=Math.atan2(h(0,-.7)-h(0,.7),1.4);
      o.position.y=(front+back)*.5+.009;
    }
    model.root.position.y=p.lift||0;model.animate(dt,p.speed||(p.run?4:0),p.action,t,p);
  }
  // Same garden anchor points and upgrade flags as AHighlandLife::UpdateHome.
  let room,roomKey='',garden;
  const indoorGlow=new T.PointLight(0xffd99a,1.45,9);indoorGlow.position.set(1.45,-497.5,.55);scene.add(indoorGlow);
  function home(p){
    if(!garden&&decorMeshes&&tiles.has('7_7')){
      garden=group();
      for(const [flag,geo,x,z,y,a] of [
        ['upper',rooms.get(20),-32.25,24.85,5.31,26.5],['balcony',decorMeshes.get(5),-29.02,18.41,5.4,-63.5],
        ['garden',rooms.get(13),-35.3,14.54,null,-64],['cow',rooms.get(12),-38.2,12.95,null,27],
        ['well',rooms.get(21),-26.2,15.9,null,32],['flooring',decorMeshes.get(7),-29.29,19.02,2.94,-63.5]
      ]){
        const o=mesh(geo,matte,garden);o.position.set(x,y??floorY(x,z),z);o.rotation.y=-a*PI/180;
        if(flag==='balcony')o.scale.z=1.58;
        o.name=flag;
      }
    }
    if(!garden)return;
    garden.visible=!p.inside&&hypot(p.x+32,p.z-21)<160;
    for(const o of garden.children)if(o.name){
      o.visible=!!p.farm[o.name]||o.name==='balcony'&&!!p.farm.upper;
      if(o.name==='balcony')o.position.y=p.farm.upper?5.4:2.95;
    }
  }
  function insideScene(p){
    const key=p.inside+'-'+(p.home||'');
    if(key===roomKey)return;
    room?.removeFromParent();room=null;roomKey=key;
    if(!p.inside)return;
    room=group();room.position.set(0,-500,0);mesh(rooms.get(p.inside),matte,room);

  }
  const weddingNear=(x,z)=>hypot(x+62,z-34)<5;
  function barrier(x,z,r,y){
    for(const g of [...tiles.values(),...focus]){
      if(!g.grid||!g.g.visible)continue;
      for(let i=floor((x-r)/4);i<=floor((x+r)/4);i++)
      for(let j=floor((z-r)/4);j<=floor((z+r)/4);j++){
        const faces=g.grid.get(i*4096+j);if(!faces)continue;
        for(const f of faces){
          if(abs(f[9])>.04||f[2]+Math.max(f[7],f[8],0)<y+.46||f[2]+Math.min(f[7],f[8],0)>y+1.65)continue;
          let dx=f[3],dz=f[4];if(dx*dx+dz*dz<f[5]*f[5]+f[6]*f[6]){dx=f[5];dz=f[6]}
          const u=x-f[0],v=z-f[1],w=clamp((u*dx+v*dz)/(dx*dx+dz*dz||1),0,1);
          if((u-dx*w)**2+(v-dz*w)**2<r*r)return true;
        }
      }
    }
    return false;
  }
  function pass(p,x,z){
    if(x< -2099||x>1299||z< -2099||z>1099)return false;
    if(p.inside)return false;
    if(weddingNear(p.x,p.z))return hypot(x+62,z-34)<3.79;
    const h=ground(x,z);if(h==null)return false;
    if(hypot(x+62,z-34)<9)return false;
    if(p.car<0)return !barrier(x,z,.22,h);
    const dx=cos(p.a)*1.12,dz=sin(p.a)*1.12;
    return !barrier(x,z,.78,h)&&!barrier(x+dx,z+dz,.72,h)&&!barrier(x-dx,z-dz,.72,h);
  }
  let lastCheck=0;
  function stream(x,z){
    const cx=cell(x),cz=cell(z);
    for(let i=Math.max(0,cx-1);i<=Math.min(11,cx+1);i++)
    for(let j=Math.max(0,cz-1);j<=Math.min(11,cz+1);j++){
      if(hypot(Math.max(0,abs(x-i*300+2050)-150),Math.max(0,abs(z-j*300+2050)-150))<193)request(i+'_'+j);
    }
    for(const [key,{g}] of tiles){
      if(hypot(x-g.position.x,z-g.position.z)>577){
        g.removeFromParent();for(const o of g.children)o.geometry.dispose();tiles.delete(key);decor.delete(key);
      }
    }
    dress(x,z);
  }
  let danceRequest,retryAfter=0;
  function loadWedding(){
    return danceRequest??=landmark('circle').catch(e=>{danceRequest=null;retryAfter=Date.now()+3200;throw e});
  }
  function draw(p,peers,dt,clock,cam){
    const interior=p.inside,stage=weddingNear(p.x,p.z),parked=!!p.ride,car=p.car>=0||parked;
    const yaw=cam.yaw,dx=cos(yaw),dz=sin(yaw);
    const x=interior?p.ix||0:p.x,z=interior?p.iz||0:p.z;
    if(!interior&&(performance.now()-lastCheck>320||!tiles.has(keyAt(x,z)))){lastCheck=performance.now();stream(x,z)}
    insideScene(p);home(p);indoorGlow.visible=!!p.inside;
    for(const {g} of tiles.values())g.visible=!interior;
    for(const g of batches.values())g.visible=!interior;
    for(const {g,x:X,z:Z,key} of focus)g.visible=!interior&&hypot(x-X,z-Z)<(key==='circle'?48:178);
    if(!interior&&hypot(x+62,z-34)<39&&!wedding&&Date.now()>=retryAfter)loadWedding().catch(()=>{});
    if(!interior&&hypot(x+62,z-34)<48)showDance?.(clock,p.action==='dance'&&peers.some(u=>u.action==='dance'&&weddingNear(u.x,u.z)));
    const y=interior?-500:floorY(x,z);
    actor(p,dt,clock,interior);
    for(const u of peers)actor(u,dt,clock,interior);
    for(const id of actors.keys())if(id!=='me'&&!peers.some(u=>u.pid===id))remove(id);
    const sx=Math.round(x*.5)*2,sz=Math.round(z*.5)*2;
    warm.target.position.set(sx,y,sz);warm.position.set(sx-35,y+56,sz-27);
    const day=clamp(1.6*sin((p.hour-6)*PI/13),0,1),amber=1-day;
    warm.color.setRGB(1,.89-.32*amber,.75-.39*amber);
    warm.intensity=interior?.22:.15+.57*day;sky.intensity=interior?.76:.56+.09*day;
    sky.color.setRGB(.67+.33*day,.76+.22*day,1);
    dome.material.uniforms.daylight.value=day;
    scene.fog.color.setRGB(.37+.48*day,.44+.45*day,.6+.28*day);
    const dist=car?6.75:interior?2.42:stage?3.43:3.82;
    let arm=dist;
    if(!interior&&!stage){
      for(let q=.36;q<dist;q+=.28){
        const X=x-q*dx,Z=z-q*dz;
        if(barrier(X,Z,.14,y+.87+q*.2)||(ground(X,Z)??y)>y+1.48+q*.22){arm=q;break}
      }
    }
    if(stage){
      for(let q=.3;q<=dist;q+=.15)if(hypot(x-q*dx+62,z-q*dz-34)>5.18){arm=q;break}
    }
    if(actors.get('me'))actors.get('me').o.visible=arm>.82;
    const backX=x-dx*arm,backZ=z-dz*arm;
    const high=interior||stage?y:Math.max(y,ground(backX,backZ)??y);
    camera.position.set(backX,high+(car?1.58:1.49)+arm*(interior?.1:car?.32:.225)+cam.pitch*arm+(stage?.43:0),backZ);
    camera.lookAt(x+dx*1.42,y+(car?1.03:1.12)-cam.pitch*1.42,z+dz*1.42);
    camera.fov=camera.aspect<1?(stage?79:72):59;camera.updateProjectionMatrix();dome.position.copy(camera.position);
    renderer.render(scene,camera);
  }
  function label(p){
    const a=v(p.inside?p.ix:p.x,(p.inside?-500:floorY(p.x,p.z))+2.03,p.inside?p.iz:p.z).project(camera);
    return a.z>1||a.z<0?null:[(a.x+1)*innerWidth*.5,(1-a.y)*innerHeight*.5];
  }
  // Distant terrain retains its own aerial perspective beyond the street fog.
  fetchData('ridge').then(geo=>{
    const m=matte.clone();m.fog=false;
    m.onBeforeCompile=s=>{
      normals(s);
      s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',`
        #include <dithering_fragment>
        float d=length(vViewPosition);
        if(d<450.)discard;
        gl_FragColor.rgb=mix(gl_FragColor.rgb*vec3(.72,.88,1.),vec3(.79,.86,.92),.34+.62*smoothstep(720.,14500.,d));
      `);
    };
    const mountains=mesh(geo.get(1),m);mountains.castShadow=mountains.receiveShadow=false;
  }).catch(()=>{});
  const start=await Promise.all([fetchData('atlas',true),fetchData('walk'),fetchData('rooms'),request('7_7'),landmark('square')]);
  [atlas,avatar,rooms]=start;
  if(!tiles.has('7_7'))throw Error('Участок площади не загрузился');
  loadDecor('7_7',tiles.get('7_7'));orderCar(0);
  fetchData('detail').then(g=>{decorMeshes=g;lastDecorX=1e5}).catch(()=>{});
  for(const k of ['road','tower'])landmark(k).catch(()=>setTimeout(()=>landmark(k),5000));
  return {scene,renderer,draw,atlas,pass,ground,person,orderCar,loadWedding,label,
    get party(){return !!wedding},get progress(){return progress},ready:(x,z)=>tiles.has(keyAt(x,z)),request:(x,z)=>request(keyAt(x,z))};
};
