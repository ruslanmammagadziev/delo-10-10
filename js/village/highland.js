// GPU buffers baked from the KubachiSquare build. East = +x, south = +z, yaw points east.
window.KubachiHighland=async function(canvas){
  const T=THREE,C=KubachiCircleScene, {sin,cos,abs,hypot,floor,PI}=Math;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),v=(...a)=>new T.Vector3(...a);
  const device=KubachiMobile();
  const meter=device.meter=KubachiPerformance(device);
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,antialias:!device.phone,alpha:false,powerPreference:device.phone?'default':'high-performance'});
  const camera=new T.PerspectiveCamera(61,1,.055,25000);
  let pixel=0;
  function resize(){
    if(!innerWidth||!innerHeight)return;
    pixel=device.scale(innerWidth,innerHeight,devicePixelRatio);
    renderer.setDrawingBufferSize(innerWidth,innerHeight,pixel);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    // Resizing clears the WebGL buffer even when simulation is suspended.
    if(document.getElementById('pause-menu')?.open)renderer.render(scene,camera);
  }
  resize();addEventListener('resize',resize);renderer.shadowMap.enabled=device.shadows;
  renderer.shadowMap.type=device.phone?T.PCFShadowMap:T.PCFSoftShadowMap;
  scene.background=new T.Color(0xcddde5);scene.fog=new T.FogExp2(0xd9e2e2,.0038);
  const warm=new T.DirectionalLight(0xffe3bf,.73),sky=new T.HemisphereLight(0xfffafe,0xc4b7ae,.67);
  scene.add(warm,sky,warm.target);warm.castShadow=true;
  warm.shadow.mapSize.setScalar(device.phone?1024:2048);warm.shadow.bias=-.00015;warm.shadow.normalBias=.012;
  Object.assign(warm.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:2,far:145});
  warm.shadow.camera.updateProjectionMatrix();
  const dome=KubachiSky(T,22600);scene.add(dome);
  const lighting=device.phone?null:KubachiLight(T,renderer);
  // Reuse one shadow-free moving beam on all night circuits. Work in the
  // road pitch so the pool of light follows a descent and reveals crests.
  const beam=new T.SpotLight(0xffefcf,1.12,29,.617,1,1.35);
  const rearGlow=new T.PointLight(0xff3322,.42,4,1.4);
  beam.visible=rearGlow.visible=false;
  scene.add(beam,beam.target,rearGlow);
  async function fetchData(key,json=false){
    const res=await fetch('highland/'+key+'.kz?v='+(key==='atlas'||/^auto[268]$/.test(key)?'garage3':key==='auto0'||key==='auto3'?'classic1':key==='auto1'?'samara1':/^auto[2459]$/.test(key)?'skin1':key==='auto7'?'469a':'15'));
    if(!res.ok)throw Error('Не загрузился участок '+key);
    let bytes=await res.arrayBuffer();
    if(new Uint8Array(bytes)[0]===31){
      if(typeof DecompressionStream==='function'&&Blob.prototype.stream)
        bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      else{const a=fflate.gunzipSync(new Uint8Array(bytes));bytes=a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)}
    }
    if(json==='bytes')return bytes;
    return json?JSON.parse(new TextDecoder().decode(bytes)):C.parse(T,C.unpack(bytes)).geometries;
  }
  const matte=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  function normals(shader){
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  }
  matte.onBeforeCompile=normals;
  const loader=new T.TextureLoader();
  const scenery=KubachiLandscape(T,scene,matte,loader,device),{mats}=scenery;
  const weather=KubachiWeatherView(T,scene,dome,scenery.weatherSurface,warm,sky,walkCeiling);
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
  function index(parent,terrain,wall,site){
    const buckets=new Map();buckets.tops=new Map();
    // Extra ground polygons (e.g. the café entrance) precede the main
    // surface and must keep priority at points where they overlap it.
    let lastGround;
    if(terrain&&!site)for(const m of parent.children)if(m.material===mats[4]&&m.geometry?.index)lastGround=m;
    parent.updateMatrixWorld(true);
    for(const child of parent.children){
      if(!child.isMesh||child.isInstancedMesh||child.userData.lanternTrim||child.userData.visualOnly||!child.geometry.index)continue;
      if(site==='circle')continue;
      const pos=child.geometry.attributes.position.array,I=child.geometry.index.array;
      const soil=child.material===mats[4],ox=parent.position.x+child.position.x,
        oy=parent.position.y+child.position.y,oz=parent.position.z+child.position.z;
      if(soil&&!terrain||!soil&&!wall)continue;
      // Regular districts have up to 180,000 ground triangles. Keep one
      // offset per square into the actual mesh instead of duplicating every
      // face in the collision buckets. Irregular meshes use the original path.
      if(soil&&child===lastGround){
        const surface=regularSurface(pos,I,ox,oy,oz);
        if(surface){buckets.surface=surface;continue}
      }
      for(let j=0;j<I.length;j+=3){
        const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
        const x=pos[a]+ox,z=pos[a+2]+oz,y=pos[a+1]+oy;
        const u=pos[b]-pos[a],w=pos[b+2]-pos[a+2],r=pos[c]-pos[a],s=pos[c+2]-pos[a+2];
        const h=pos[b+1]-pos[a+1],k=pos[c+1]-pos[a+1],det=u*s-r*w;
        // The tower road includes individual paving stones. A stone at the
        // uphill bumper can be higher than the axle centre on a slope.
        // Only omit the decorative skin where all three corners follow the
        // actual ground. Walls, pipes and overhanging structures stay solid.
        if(site==='road'&&abs(y-ground(x,z))<.09&&
          abs(y+h-ground(x+u,z+w))<.09&&abs(y+k-ground(x+r,z+s))<.09)continue;
        const rise=Math.max(0,h,k)-Math.min(0,h,k);
        // Keep the seam between a sloping roof and a wall watertight.
        // A face too steep to stand on must still block the hull.
        const top=!soil&&abs(det)>.003&&det*det>=1.12*((h*s-k*w)**2+(u*k-r*h)**2);
        if(!top&&(soil?abs(det)<.00001:rise<.06||Math.max(abs(u),abs(w),abs(r),abs(s))<.009))continue;
        const cells=top?buckets.tops:buckets;
        const face=[x,z,y,u,w,r,s,h,k,det,soil?0:1];
        for(let i=floor((x+Math.min(0,u,r))/4);i<=floor((x+Math.max(0,u,r))/4);i++)
        for(let j=floor((z+Math.min(0,w,s))/4);j<=floor((z+Math.max(0,w,s))/4);j++){
          const key=i*4096+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(face);
        }
      }
    }
    return buckets;
  }
  function regularSurface(pos,I,ox,oy,oz){
    const n=Math.sqrt(I.length/6);
    if(n!==150&&n!==300)return null;
    const step=300/n,offsets=new Uint32Array(n*n);
    for(let j=0;j<I.length;j+=6){
      const a=3*I[j],b=3*I[j+1],c=3*I[j+2],d=3*I[j+4];
      const x=pos[a],z=pos[a+2],i=(x+150)/step,k=(z+150)/step;
      if(!Number.isInteger(i)||!Number.isInteger(k)||i<0||k<0||i>=n||k>=n||offsets[i*n+k]||
        I[j+1]!==I[j+3]||I[j+2]!==I[j+5]||pos[b]!==x||pos[b+2]!==z+step||
        pos[c]!==x+step||pos[c+2]!==z||pos[d]!==x+step||pos[d+2]!==z+step)return null;
      offsets[i*n+k]=j+1;
    }
    return {pos,I,ox,oy,oz,n,step,offsets};
  }
  function surfaceHeight(surface,x,z){
    const {pos,I,ox,oy,oz,n,step,offsets}=surface;
    const col=(x-ox+150)/step,row=(z-oz+150)/step;
    // At a seam, preserve the original bucket, triangle order and tolerance.
    // The common case visits just the one cell under the wheel.
    const lastX=Math.min(n-1,floor(col+.00021)),lastZ=Math.min(n-1,floor(row+.00021));
    let best=Infinity,height=null;
    for(let i=Math.max(0,floor(col-.00021));i<=lastX;i++)
    for(let k=Math.max(0,floor(row-.00021));k<=lastZ;k++){
      const j=offsets[i*n+k]-1;
      if(j>=best)continue;
      const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
      const X=pos[a]+ox,Z=pos[a+2]+oz;
      if(floor(X/4)>floor(x/4)||floor(Z/4)>floor(z/4)||
        floor((X+step)/4)<floor(x/4)||floor((Z+step)/4)<floor(z/4))continue;
      const u=(z-Z)/step,v=(x-X)/step;
      if(u>=-.0001&&v>=-.0001&&u+v<1.0001){
        height=pos[a+1]+oy+(pos[b+1]-pos[a+1])*u+(pos[c+1]-pos[a+1])*v;
      }else{
        const right=(Z+step-z)/step,left=v-right;
        if(left<-.0001||right<-.0001||left+right>=1.0001)continue;
        height=pos[b+1]+oy+(pos[3*I[j+4]+1]-pos[b+1])*left+(pos[c+1]-pos[b+1])*right;
      }
      best=j;
    }
    return height;
  }
  // Use the same side of an exact seam as bucket(). Adding 2200 first can
  // round e.g. 199.99999999999994 across the tile edge and drop the floor.
  const cell=x=>clamp(floor((floor(x)+2200)/300),0,11);
  const keyAt=(x,z)=>cell(x)+'_'+cell(z),bucket=(x,z)=>floor(x/4)*4096+floor(z/4);
  const plot=KubachiPlot;
  let estate,household;
  function ground(x,z){
    if(abs(x+6)<13&&abs(z+1)<13){
      const u=.898794*(x+6)+.438371*(z+1),v=.438371*(x+6)-.898794*(z+1);
      if(abs(u)<=9.04&&abs(v)<=8.33)return .454;
    }
    if(estate&&Math.abs(x-plot.x)<20&&Math.abs(z-plot.z)<20){
      const floor=estate.surface(x,z);if(floor!=null)return floor;
    }
    return terrain(x,z);
  }
  function tyreGround(x,z){
    const y=ground(x,z);
    return y==null?null:y+scenery.tyreRise(x,z,ground,true);
  }
  function terrain(x,z){
    const grid=tiles.get(keyAt(x,z))?.grid;
    const list=grid?.get(bucket(x,z));
    if(list)for(const f of list){
      if(f[10]||!f[9])continue;
      const u=((x-f[0])*f[6]-(z-f[1])*f[5])/f[9],v=((z-f[1])*f[3]-(x-f[0])*f[4])/f[9];
      if(u>=-.0001&&v>=-.0001&&u+v<1.0001)return f[2]+f[7]*u+f[8]*v;
    }
    return grid?.surface?surfaceHeight(grid.surface,x,z):null;
  }
  const focus=[],decor=new Map();
  const mountCafe=KubachiCafe.create(T,mats);
  const pipeline=KubachiStreaming.create(T,C,device,joinBazaarEdges,index,regularSurface);
  // The bazaar uses a one-metre terrain grid. Adjacent tiles share its
  // even edge vertices but omit the midpoints. Match their linear edges
  // before both rendering and road-height lookup so no sky leaks through.
  function joinBazaarEdges(geo){
    const p=geo?.attributes.position;
    if(!p||p.count!==301*301)return;
    const ring=new Map();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      if(abs(x)===150||abs(z)===150)ring.set(x*1024+z,i);
    }
    for(const [key,i] of ring){
      const step=abs(p.getX(i))===150?1:1024;
      if((step===1?p.getZ(i):p.getX(i))%2===0)continue;
      const a=ring.get(key-step),b=ring.get(key+step);
      if(a!=null&&b!=null)p.setY(i,(p.getY(a)+p.getY(b))*.5);
    }
  }
  async function request(key){
    if(tiles.has(key)||waiting.has(key)||errors.get(key)>Date.now())return;
    waiting.add(key);
    try{
      const [x,z]=key.split('_').map(Number),g=new T.Group();
      const packet=await pipeline.district(key,()=>fetchData('d'+key,'bytes'));
      const {shapes,bake,plants}=packet;
      const stage=atlas?pipeline.stage:fn=>fn();
      g.position.set(x*300-2050,0,z*300-2050);
      for(const [i,geo] of shapes)mesh(geo,mats[i],g);
      if(!packet.prepared){
        await stage(()=>KubachiLantern.strip(g,key,mats[4]));
        if(key==='7_7')joinBazaarEdges(shapes.get(4));
      }
      await stage(()=>{
        window.KubachiCombine?.(T,g,mats,key,scenery.localGrove);
        window.KubachiFestivalYard?.mount(T,g,mats,key);
        plot.prepare(T,g,mats);
      });
      await stage(()=>scenery.prepareTile?.(g,g.position.x,g.position.z));
      await stage(()=>scenery.decorate(g,g.position.x,g.position.z));
      await stage(()=>{
        if(bake)KubachiLantern.restore(T,g,key,mats,scenery.localGrove,bake,plants);
        else KubachiLantern.mount(T,g,key,mats,false,scenery.localGrove);
      });
      await stage(()=>mountCafe(g));
      const grid=await pipeline.collisions(g,mats[4]);
      const entry={g,grid,trim:g.children.filter(o=>o.userData.lanternTrim)};
      scene.add(g);tiles.set(key,entry);lastDecorX=1e5;
      if(atlas?.props.some(([a,b])=>a===x&&b===z))loadDecor(key,entry);
    }catch(e){errors.set(key,Date.now()+3000);console.warn(e.message)}
    finally{waiting.delete(key)}
  }
  let atlas,decorMeshes,avatar,rooms;
  async function loadDecor(key,entry){
    if(entry.loadingDecor||decor.has(key)||entry.retryDecor>Date.now())return;
    entry.loadingDecor=true;
    try{
      const rows=await fetchData('p'+key,true);
      if(tiles.get(key)===entry){
        decor.set(key,rows);entry.retryDecor=0;lastDecorX=1e5;
      }
    }catch{entry.retryDecor=Date.now()+3200}
    finally{entry.loadingDecor=false}
  }
  let lastDecorX=1e5,lastDecorZ=1e5;
  const batches=new Map(),plantBins=new WeakMap();
  function skipPlant(X,Z,extra){
    return plot.clear(X,Z)||KubachiMarketRow.clear(X,Z)||KubachiLantern.clear(X,Z)||extra&&scenery.paved(X,Z)||
      Math.abs(.898794*(X+6)+.438371*(Z+1))<9.5&&Math.abs(.438371*(X+6)-.898794*(Z+1))<9;
  }
  function dress(x,z){
    if(!decorMeshes||hypot(x-lastDecorX,z-lastDecorZ)<6)return;
    lastDecorX=x;lastDecorZ=z;
    const o=new T.Object3D();
    for(const [id,geo] of decorMeshes){
      if(!batches.has(id)){
        const m=new T.InstancedMesh(geo,scenery.plantMaterial(id,geo),160);m.frustumCulled=false;m.castShadow=id===1;m.receiveShadow=true;scene.add(m);batches.set(id,m);
      }
      batches.get(id).count=0;
    }
    // Never let network arrival order allocate the instance budget.
    // Nearest props win even on the first frame across a tile boundary.
    const lists=new Map();
    function consider(row){
      const [i,X,,Z]=row,d=(x-X)**2+(z-Z)**2;
      if(d>(i===1?25600:i===2?12100:i<5?4225:25600)||!batches.has(i)||skipPlant(X,Z))return;
      if(i===1&&scenery.underRoof(X,Z,2.49)){skyline.reject(X,Z);return}
      if(!lists.has(i))lists.set(i,[]);
      lists.get(i).push({row,d});
    }
    const X=Math.floor(x/80),Z=Math.floor(z/80);
    for(const rows of decor.values()){
      let cells=plantBins.get(rows);
      if(!cells){
        cells=new Map();plantBins.set(rows,cells);
        for(const row of rows){
          const cell=Math.floor(row[1]/80)*256+Math.floor(row[3]/80);
          if(!cells.has(cell))cells.set(cell,[]);
          cells.get(cell).push(row);
        }
      }
      for(let i=X-2;i<=X+2;i++)for(let j=Z-2;j<=Z+2;j++){
        const entries=cells.get(i*256+j);if(entries)for(const row of entries)consider(row);
      }
    }
    skyline.nearby(x,z,ground,consider,(u,v)=>scenery.underRoof(u,v,2.49));
    for(const [i,rows] of lists){
      const m=batches.get(i);
      rows.sort((a,b)=>a.d-b.d||a.row[1]-b.row[1]||a.row[3]-b.row[3]);
      for(const {row:[,X,Y,Z,a,s=1,t=1,h=1]} of rows){
        if(m.count>=(i===1?92:160))break;
        let rootY=Y;
        if(i<=4){
          if(X> -1780&&X< -1260&&Z> -95&&Z<299)rootY=terrain(X,Z);
          else if(window.KubachiSchool)rootY=window.KubachiSchool.plantY(X,Z,Y,terrain);
        }
        if(rootY==null)continue;
        o.position.set(X,rootY,Z);o.rotation.y=-a*PI/180;o.scale.set(s,h,t);o.updateMatrix();m.setMatrixAt(m.count++,o.matrix);
      }
    }
    for(const m of batches.values())m.instanceMatrix.needsUpdate=true;
    scenery.dressed?.(batches,x,z);
    skyline.match(batches.get(1));
  }
  const crowdContacts=[];
  let wedding,showDance,watchGuests,performanceFrame,performanceBeat=0;
  function paltars(parent){
    // The masked costumes are rigid pieces baked in yard coordinates.
    // Pivot the entire suit about the waist, keeping the mask on the head.
    const masks=[0,1].map(i=>{
      const root=group(parent),waist=group(root),parts=group(waist),legs=group(root);
      const shadow=mesh(plane,blob,parent);shadow.scale.set(1.19,1,.91);
      shadow.castShadow=shadow.receiveShadow=false;
      const contact={pid:'paltar'+i,mask:true,supportY:.454,radius:.49};
      crowdContacts.push(contact);
      const play=dancer(parts,i);
      for(const leg of parts.children.slice(8))legs.add(leg);
      return {root,waist,parts,legs,shadow,play,contact};
    });
    const hat=group(parent),wool=new T.MeshStandardMaterial({color:0x392c26,roughness:1,flatShading:true});
    const fur=new T.CylinderGeometry(.198,.167,.212,32,8);
    const pos=fur.attributes.position;
    for(let i=0;i<pos.count;i++){
      const k=1+.077*sin(i*46.22);
      pos.setXYZ(i,pos.getX(i)*k,pos.getY(i)+.01*cos(i),pos.getZ(i)*k);
    }
    fur.computeVertexNormals();mesh(fur,wool,hat);
    mesh(new T.CylinderGeometry(.15,.184,.065,32),new T.MeshStandardMaterial({color:0x823926}),hat).position.y=.105;
    const props=KubachiProps(T,parent,hat);
    // A paper stop sign and a papakha relayed over the roof.
    const sign=group(parent),paper=document.createElement('canvas');
    paper.width=paper.height=128;
    const ink=paper.getContext('2d');
    ink.fillStyle='#b5231c';ink.fillRect(0,0,128,128);
    ink.font='bold 37px Arial';ink.fillStyle='white';ink.textAlign='center';
    ink.fillText('СТОП',64,76);
    const sheet=new T.CanvasTexture(paper);sheet.colorSpace=T.SRGBColorSpace;
    mesh(new T.CircleGeometry(.323,8,PI/8),new T.MeshBasicMaterial({map:sheet}),sign);
    mesh(new T.CircleGeometry(.348,8,PI/8),new T.MeshLambertMaterial({color:0xffeedb,side:T.DoubleSide}),sign).position.z=-.005;
    mesh(new T.CylinderGeometry(.018,.018,.67,6),wool,sign).position.set(0,-.48,-.026);
    sign.visible=false;
    const smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
    return (t,f,floor)=>{
      const {gag,bar,occupied,joke}=f;
      const clash=!joke&&gag===1;
      const stage=joke?smooth((joke.age+1)/3)*smooth((19-joke.age)/2):smooth((bar-15.5)/3.65)*(1-smooth((bar-21.5)/2.5));
      // Never run across a player's duet. Play to them from the back row.
      const depth=stage*(occupied||f.active||f.viewer?.[1]>-.57?.37:1),impact=bar-19.7;
      const bonk=smooth((impact+.7)/.65)*(1-smooth(impact/1.18));
      const hop=Math.max(0,1-((impact-.33)/.67)**2);
      const heads=[];
      masks.forEach(({root,waist,parts,legs,play,shadow,contact},i)=>{
        const sign=i?1:-1;
        const u=sign*((1.49+(joke?-.17:-.56)*stage)-(clash?.58*bonk-.23*hop:0));
        const v=3.81-3.61*depth+(clash?sign*.14*stage:0);
        const rescue=f.incident?.state.get(contact.pid);
        const loc=rescue||floor.coords(u,v);contact.x=loc.x;contact.z=loc.z;
        // Sample the upright, high-stepping passage (the seated passage is
        // for the separate rhythm challenge).
        const joints=play(3.75-abs(t%7.5-3.75));
        const pelvis=joints[0],dir=new T.Vector3(1,0,0).applyQuaternion(pelvis.quaternion);
        const yaw=floor.face(-sign*(.25+stage*(joke?.14:1)),-1+(joke?0:.65)*stage);
        root.rotation.set(0,PI-yaw,0,'YXZ');
        const stumble=joke?joke.age-15:bar-20.55;
        const collapse=smooth(stumble/.7)*smooth((2.51-stumble)/1.07);
        const duck=joke?(i?-.45*smooth((joke.age-8)/.8)*smooth((11-joke.age)/1.3):-.53*smooth(joke.age)*smooth((3-joke.age)/1.4)):
          clash?-.61*bonk+.39*hop:
          -.81*smooth((bar-18.36-i*1.64)/.57)*(1-smooth((bar-19-i*1.64)/.71));
        const fall=joke?.recipient??1;
        waist.rotation.z=duck+(clash?0:i===fall?-.63*collapse:.26*collapse);
        waist.rotation.x=(joke?.15*sin(PI*joke.age)*stage:0)+(i===fall&&!clash?.38*collapse:0);
        const bounce=clash?.26*hop:0;
        root.position.set(-loc.x-6,pelvis.position.y+bounce,-loc.z-1);
        if(rescue){
          const hit=rescue.hit,age=hit?.age||0;
          const fall=hit?.fall?smooth(age/.46)*(1-smooth((age-2.06)/1.1)):0;
          const car=f.eyes[0];
          root.rotation.y=PI-(hit?rescue.a:Math.atan2(car.z-loc.z,car.x-loc.x));
          root.rotation.z=(hit?.forward?1:-1)*1.39*fall;
          root.position.y=pelvis.position.y*(1-.74*fall)+(rescue.lift||0);
          waist.rotation.x=sign*.16*sin(t*9);
          waist.rotation.z=hit?-.23:.12+.21*sin(6*t+i*2);
        }
        parts.rotation.y=atanFront(dir);
        parts.position.copy(pelvis.position).multiplyScalar(-1).applyQuaternion(parts.quaternion);
        legs.position.copy(parts.position);legs.quaternion.copy(parts.quaternion);
        shadow.position.set(root.position.x,.027,root.position.z);
        if(!f.incident&&!clash&&(joke||stage>0)){
          const head=joints[1].position.clone().applyQuaternion(parts.quaternion).add(parts.position);
          head.add(new T.Vector3(0,.245,0)).applyQuaternion(waist.quaternion).applyQuaternion(root.quaternion);
          heads.push(head.add(root.position));
        }
      });
      props(heads,actors,f,stage);
      const trick=f.incident?.arrival??-1;
      sign.visible=false;
      if(trick>=0){
        const car=f.eyes[0],guard=f.incident.state.get('paltar1');
        const [left,right]=masks.map(m=>m.root.position);
        if(guard&&!guard.hit){
          sign.visible=true;sign.position.copy(right);
          sign.position.y+=1.11+.072*sin(6*t);
          sign.quaternion.copy(parent.quaternion).invert().multiply(camera.quaternion);
          sign.rotateZ(.11*sin(5*t));sign.scale.setScalar(smooth(trick*3));
        }
        if(trick>.56&&trick<4.8&&car?.car>=0){
          const target=new T.Vector3(-car.x-6,(atlas.garage[car.car][3]/1000)+.121,-car.z-1);
          const age=trick-.56,back=age>3.43;
          const k=clamp((back?age-3.43:age)/.81,0,1);
          const edge=(back?right:left).clone();edge.y+=.51;
          hat.visible=true;hat.position.copy(back?target:edge).lerp(back?edge:target,k);
          hat.position.y+=3.69*k*(1-k);hat.rotation.set(0,k*PI*2,.42*sin(k*PI));
          hat.scale.setScalar(smooth(age*6)*smooth((4.8-trick)*6));
        }
      }
    };
  }
  const atanFront=dir=>Math.atan2(dir.z,dir.x);
  // Select cast members from the camera frustum. The nearest audience and
  // the player now share facial geometry, lids, gaze and expressions.
  function crowd(g){
    const rows=new Map(),people=[],near=[],view=new T.Frustum(),m=new T.Matrix4();
    const pool=Array.from({length:6},()=>[]);
    for(const [X,Z,Y,a,s,i] of C.meta.heads){
      const female=i%2===1,index=(female?[0,1,3]:[2,4,5])[(Math.floor(i*.5)+people.length)%3];
      const o=new T.Object3D(),world=v(X+62,Y-6.44,Z-34);
      const offset=g.userData.aisle?.[people.length];
      if(offset){world.x+=offset[0];world.z+=offset[1]}
      o.position.copy(world);world.applyMatrix4(g.matrixWorld);o.rotation.y=-a*PI/180;o.scale.setScalar(s);o.updateMatrix();
      if(!rows.has(index))rows.set(index,[]);
      const item={world,o,index,num:people.length,range:0,detailed:false};
      rows.get(index).push(item);people.push(item);
      const spectator=g.userData.audience?.[item.num];
      crowdContacts.push({pid:'crowd'+item.num,spectator,x:world.x,z:world.z,supportY:.454,radius:.505});
    }
    for(const [index,items] of rows){
      const template=avatar.get(130+index);
      const batch=new T.InstancedMesh(template,studio.audience(index,template),items.length);
      batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);items.batch=batch;g.add(batch);
    }
    const cap=matchMedia('(pointer:coarse)').matches?5:9,used=new Uint8Array(6);
    return (t,f)=>{
      camera.updateMatrixWorld(true);
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      near.length=0;used.fill(0);
      for(const row of rows.values())row.batch.count=0;
      for(const a of people){
        const person=g.userData.audience?.[a.num];
        if(person?.evacuated)continue;
        if(person){a.world.x=-6-person.x;a.world.z=-1-person.z}
        const d=camera.position.distanceToSquared(a.world);
        if(d>900||view.planes.some(p=>p.distanceToPoint(a.world)<-.19))continue;
        a.range=d*(a.detailed?.88:1);near.push(a);
      }
      near.sort((a,b)=>a.range-b.range);
      for(let j=0;j<near.length;j++){
        const a=near[j],{num,o,index}=a;
        if(f){
          const {x,z}=a.world;
          const gaze=f.eyes[num%f.eyes.length],guest=g.userData.audience?.[num];
          if(guest){
            const d=guest.lean*guest.s;
            o.position.set(guest.x+guest.u*d,guest.y-.44*d,guest.z+guest.v*d);
          }
          const target=PI-Math.atan2((gaze?.z??-1)-z,(gaze?.x??-6)-x);
          const base=a.base??=o.rotation.y;
          const turn=clamp(Math.atan2(sin(target-base),cos(target-base)),-.39,.39);
          const laugh=f.reaction*(.6+.38*cos(num*9))*sin(2*PI*t*128/60+num*.14);
          a.turn=(a.turn||0)+.26*(turn-(a.turn||0));
          o.rotation.set(0,base+.87*a.turn,.134*laugh-(guest?.lean||0),'YXZ');o.updateMatrix();
        }
        a.detailed=j<cap&&a.range<45;
        if(!a.detailed){
          const batch=rows.get(index).batch;
          batch.setMatrixAt(batch.count++,o.matrix);
          continue;
        }
        const slot=used[index]++,head=pool[index][slot]??=studio.head(g,index);
        const {root,expression,iris}=head;head.identify((num*5+index)%6);
        const beat=num*2.48+t*(1.09+.026*(num%7)),blink=(t+num*1.68)%4.12;
        root.visible=true;root.position.copy(o.position);root.scale.copy(o.scale);
        root.rotation.set(.02*sin(beat*.93),o.rotation.y+.094*sin(beat),.026*cos(beat*2.32)+o.rotation.z,'YXZ');
        expression.blink=clamp(1-Math.abs(blink-.117)*10,0,1);
        iris.visible=expression.blink<.85;
        expression.gx=.061*sin(beat*.85);expression.gy=-.035;expression.smile=f?.incident?0:clamp(.65+.3*cos(beat)+.34*(f?.reaction||0),0,1);
      }
      for(let i=0;i<pool.length;i++)for(let j=used[i];j<pool[i].length;j++)pool[i][j].root.visible=false;
      for(const row of rows.values()){
        row.batch.visible=row.batch.count>0;
        if(row.batch.visible)row.batch.instanceMatrix.needsUpdate=true;
      }
    };
  }
  async function landmark(key){
    const {geometries,animation}=await special(key);
    // The tower road index compares the mesh with terrain. A quick trip
    // across the map may unload that tile while road.kz is in flight.
    if(key==='road'&&!tiles.has('7_7')){
      await request('7_7');
      while(waiting.has('7_7'))await new Promise(resolve=>setTimeout(resolve,25));
      if(!tiles.has('7_7'))throw Error('Road terrain unavailable');
    }
    const g=group(),[x,z,y]=C.meta.frames[key];g.position.set(x,y,z);
    mesh(geometries.get(100),key==='circle'?scenery.party:mats[6],g);
    scenery.landmark?.(key,g,ground);
    if(key==='tower')towerRig=KubachiTower.install(T,g);
    if(key==='square')squareSteps(g);
    if(key==='circle'){
      g.updateMatrixWorld(true);
      wedding={geometries,animation};
      const clap=studio.hands.audience?.(g,geometries.get(100),C.meta);
      window.KubachiFeast?.(T,g,geometries.get(100),C.meta);
      // The audience, hands and tables have been retargeted. The old
      // baked ramp, walls and background houses are no longer part of the site.
      g.children[0].visible=false;
      const pavilion=window.KubachiPavilion?.(T,g,studio,avatar,camera);
      const heads=crowd(g);
      watchGuests=(t,f)=>{
        // Both passes must cull against the FINAL camera, including zoom.
        clap?.(t,camera,f?.reaction||0);
        heads(t,f);pavilion?.update(t,performanceBeat,!!f);
      };
      const prank=paltars(g);
      showDance=(t,f,floor)=>{
        studio.musicTime.value=t;
        prank(t,f,floor);
      };
    }
    focus.push({g,key,x:g.position.x,z:g.position.z,grid:index(g,false,true,key)});
  }
  // Play the 56 baked joints. A player borrows the dance, keeping their own
  // head and the translation of their avatar instead of the performer's route.
  function dancer(parent,i,model=null){
    const {geometries:G,animation:A}=wedding,off=i*14,tmp=new T.Quaternion();
    const parts=Array.from({length:14},(_,k)=>model?new T.Object3D():G.has(k+off)?mesh(G.get(k+off),matte,parent):group(parent));
    function read(o,j,h,a){
      o.position.set(A[j],A[j+1],A[j+2]).lerp(tmpPos.set(A[h],A[h+1],A[h+2]),a).multiplyScalar(.0005);
      const quat=(q,r)=>q.set(A[r+3],A[r+4],A[r+5],A[r+6]).normalize();
      quat(o.quaternion,j).slerp(quat(tmp,h),a);
    }
    const tmpPos=v();
    return (t,pose)=>{
      const f=(t%30)*12,l=floor(f);
      parts.forEach((o,k)=>{
        read(o,(l*56+off+k)*7,(((l+1)%360)*56+off+k)*7,f-l);
      });
      if(model)model.dance(parts,0,true,t,pose);
      return parts;
    };
  }
  function person(look=0,family=0,hero=0,knitter=0,swim=false){
    const model=studio.person(look,family,hero,knitter,swim),root=new T.Group();
    root.add(model.root);
    let play;
    return {...model,root,animate(dt,speed,action,t,p){
      const dance=action==='dance'&&!!wedding;
      if(dance){
        play??=dancer(root,[0,1,3].includes(look)?3:2,model);
        return play(t,p);
      }
      model.animate(dt,speed,action,t,p);
    }};
  }
  const cars=new Map(),loading=new Set();
  function orderCar(n){
    if(n===10||n===11){cars.set(n,true);return true}
    if(cars.has(n))return true;
    if(!loading.has(n)){
      loading.add(n);fetchData('auto'+n).then(g=>cars.set(n,g)).catch(()=>setTimeout(()=>loading.delete(n),3500));
    }
    return false;
  }
  const contact=document.createElement('canvas');contact.width=contact.height=96;
  const painter=contact.getContext('2d'),fade=painter.createRadialGradient(48,48,0,48,48,48);
  fade.addColorStop(0,'#1b1311ce');fade.addColorStop(.52,'#1b131186');fade.addColorStop(1,'#1b131100');
  painter.fillStyle=fade;painter.fillRect(0,0,96,96);
  const blob=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const plane=new T.PlaneGeometry(1,1);plane.rotateX(-PI/2);
  // Single draw call for drifting gravel. Emit at the rear contact patches,
  // leave particles in world space and let each plume expand and fade.
  const trailCount=48,trailGeo=new T.BufferGeometry();
  const centers=new T.BufferAttribute(new Float32Array(trailCount*3),3);
  const ages=new T.BufferAttribute(new Float32Array(trailCount).fill(1),1);
  trailGeo.setAttribute('position',centers);trailGeo.setAttribute('age',ages);
  const dustCloud=new T.Points(trailGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float age;varying float life;
      void main(){
        life=age;
        vec4 q=modelViewMatrix*vec4(position+vec3(.35, .98, -.2)*age,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp((250.+age*850.)/max(.25,-q.z),1.,160.);
      }`,
    fragmentShader:`
      varying float life;
      void main(){
        vec2 v=gl_PointCoord-.5;
        float edge=1.-smoothstep(.03,.49,length(v));
        gl_FragColor=vec4(.77,.67,.51,edge*(1.-life)*.54);
      }`
  }));
  dustCloud.frustumCulled=false;dustCloud.visible=false;scene.add(dustCloud);
  let particle=0,emitIn=0;
  function driftTrail(p,dt){
    if(!p.drifting&&!dustCloud.visible)return;
    let live=false;
    for(let i=0;i<trailCount;i++){
      const age=Math.min(1,ages.getX(i)+dt*1.32);
      ages.setX(i,age);live||=age<1;
    }
    if(p.drifting&&p.car>=0&&!p.inside&&p.lift<.1&&(emitIn-=dt)<=0){
      emitIn=.039;
      const [,L,,,,,W,O]=atlas.garage[p.car],rear=(L*.5-O-atlas.garage[p.car][4])*.001;
      for(const side of [-1,1]){
        const w=side*W*.0005+.08*sin(particle*13);
        centers.setXYZ(particle,p.x+rear*cos(p.a)-w*sin(p.a),p.roadY+.13,p.z+rear*sin(p.a)+w*cos(p.a));
        ages.setX(particle,0);particle=(particle+1)%trailCount;
      }
      live=true;centers.needsUpdate=true;
    }
    ages.needsUpdate=true;dustCloud.visible=live&&!p.inside;
  }
  const actors=new Map(),patrolArt=KubachiPatrolArt(T,scene);
  function remove(id){
    const actor=actors.get(id);
    if(actor){actor.horse?.dispose();actor.gateDoor?.remove();actor.extras?.dispose();actor.patrol?.dispose?.();actor.o.removeFromParent();actor.model.dispose?.();actors.delete(id)}
  }
  function floorY(x,z){
    if(hypot(x+6,z+1)<6.75)return .454;
    return ground(x,z)??0;
  }
  let arrest;
  function actor(p,dt,t,inside,listener=p,yaw=p.a){
    const id=p.pid||'me',car=p.car>=0;
    if(p.ride||p.inside!==inside||p.storyOnly){remove(id);return}
    if(car)orderCar(p.car);
    if(car&&!cars.has(p.car)&&(p.remote||p.peer||p.police||p.patrolRide||p.pid?.startsWith('lane'))){remove(id);return}
    const badge=p.police||(!car&&p.rpPatrol?'officer':'')||(p.car===7&&(p.rpPatrol||p.stolen&&p.patrolRide)?'uaz':'');
    const simple=p.laneArt&&!p.portrait;
    const mounted=!car&&!inside&&!p.hit&&!p.action&&p.horse&&window.KubachiHorses;
    const swim=inside===8&&KubachiHotel.wet(p);
    const ready=car&&cars.has(p.car),style=(swim?'spa':'')+(mounted?'horse'+p.horse:'')+badge+(p.minibus||p.lineVan?'bus':'')+(ready?'c'+p.car+'-'+p.paint:simple?'dist':'p')+':'+p.look+'-'+(p.profile||0)+'-'+(p.hero||0);
    let item=actors.get(id);
    if(item?.style!==style){
      remove(id);
      const model=ready?(p.car>=10?KubachiSport(T,p.car,p.paint,studio.person(p.look||0,0,p.hero),coach.fitDriver,scene,tyreGround):coach(p.car,p.paint,badge==='uaz',!!(p.minibus||p.lineVan))):simple?p.laneArt.distant(p):person(p.look,p.profile,p.hero,p.knitter,swim),o=group();
      const shadow=new T.Mesh(plane,blob);o.add(shadow);shadow.scale.set(ready?5.35:1.16,1,ready?2.63:.86);
      shadow.position.y=ready?.042:.022;o.add(model.root);item={model,o,style};
      if(mounted){
        shadow.scale.set(2.84,1,1.06);
        item.horse=KubachiHorses.build(T,o,model,p.horse);
      }
      if(badge)item.patrol=patrolArt.decorate(o,model,{...p,police:badge});
      actors.set(id,item);
    }
    const {model,o}=item;
    o.visible=true;
    const {x,z,a}=p,y=inside?-500:car?floorY(x,z):p.supportY??scenery.rockSurface(x,z,floorY(x,z));
    o.position.set(inside?p.ix||0:x,y,inside?p.iz||0:z);o.rotation.set(0,-a,0,'YXZ');
    // Always track world position. Only the expensive articulation of
    // distant rigs is sampled more sparsely. Local physics still runs every tick.
    const range=!inside&&listener!==p&&!listener.inside&&!listener.ride&&!p.hit&&!p.action&&!p.drawing&&!p.police&&!p.emote?
      (listener.x-x)**2+(listener.z-z)**2:0;
    if(!car&&range>625){
      const interval=range>22500?.125:range>4900?.083:.041;
      item.poseDt=(item.poseDt||0)+dt;
      if(item.rig&&item.poseDt<interval){
        o.rotation.x=item.rig.roll;o.rotation.z=item.rig.pitch;o.position.y+=item.rig.rise;
        return;
      }
      dt=Math.min(item.poseDt,.15);item.poseDt=0;
    }else item.poseDt=0;
    if(ready){
      const U=cos(a),V=sin(a),h=(u,w)=>tyreGround(x+u*U-w*V,z+u*V+w*U)??y;
      const flying=p.lift>0;
      const pose=p.chassis;
      if(pose&&pose.car===p.car){
        o.rotation.z=pose.pitch;o.rotation.x=pose.roll;
        o.position.y=pose.y+.009;
      }else if(p.roadY!=null){
        o.rotation.z=p.roadPitch;o.rotation.x=p.roadRoll;
        o.position.y=p.roadY+.009;
      }else{
        const front=h(1.21,0),back=h(-1.21,0);
        o.rotation.z=Math.atan2(front-back,2.42);o.rotation.x=Math.atan2(h(0,-.7)-h(0,.7),1.4);
        o.position.y=(front+back)*.5+.009;
      }
      if(flying&&!pose){
        o.position.y+=p.lift;
        o.rotation.z=p.flightPitch??o.rotation.z;o.rotation.x=p.flightRoll??o.rotation.x;
      }
      // Short suspension response, also for parked cars without a running chassis.
      if(p.hoofRock){
        const {until,pitch,roll}=p.hoofRock,age=.56-(until-performance.now())*.001;
        if(age>=0&&age<.56){
          const spring=Math.sin(age*20)*Math.exp(-age*6);
          o.rotation.x+=roll*spring;o.rotation.z+=pitch*spring;
        }
      }
      // The soft contact patch must not hang under a flying chassis.
      // The sun still casts the real silhouette on the terrain.
      o.children[0].visible=!(p.lift>.025);
    }
    const pose=p.carriedHandle||p.chorePose||estate?.drawPose(p),drawing=pose?.bite?null:pose;
    if(drawing)p={...p,drawing};
    if(!car&&p.emote==='bonnet')p={...p,sitting:true,lift:.49};
    if(!car&&p.emote==='dance')p={...p,action:'dance'};
    // Cosmetic seat for a local fare. Never reserve a network seat or replace a real passenger.
    if(ready&&p.rpHood)p={...p,hood:true};
    if(ready&&p.rpRider&&!p.passengers?.some(Boolean))p={...p,passengers:p.rpRider};
    if(ready&&(p.instrument?.switches&16)&&!p.door&&!p.police)p={...p,door:-.94,kin:true};
    model.root.position.y=ready?0:p.lift||0;
    if(mounted)model.animate(dt,0,'',t,{...p,sitting:true});
    else model.animate(dt,p.speed||(p.run?4:0),p.liveWave?'wave':p.action,t,p.orchardSeat?{...p,sitting:true,sip:pose?.eat||p.teaLift}:p);
    if(!car){
      o.children[0].visible=true;
      window.KubachiMarsh?.pose(model,p,t,o);
      if(inside===8)hotelRoom.pose(model,p,t,o);
      if(p.pull)window.KubachiMarsh?.strain(model,p);
      if(item.tool)item.tool.visible=!!p.rpWrench;
      if(p.rpWrench&&model.limbs&&model.body){
        item.tool??=patrolArt.wrench(model.limbs.find(l=>l.d>0).wrist);
        const target=p.rpWrench;
        o.rotation.y=-Math.atan2(target.z-z,target.x-x);
        for(const l of model.limbs){
          const stroke=l.d>0?sin(8*t):0;
          l.arm.rotation.set(-.19*l.d,0,1.56+.24*stroke);
          l.hand.rotation.z=.47-.22*stroke;
          l.wrist.rotation.z=-.2+.31*stroke;l.tailor();
        }
      }
    }
    if(pose?.bite&&model.limbs&&pose.show){
      const arm=model.limbs.find(l=>l.d===1),piece=pose.bite;
      piece.visible=true;
      piece.position.copy(piece.parent.worldToLocal(arm.wrist.localToWorld(v(0,-.119,0))));
      const curl=arm.palm?.morphTargetInfluences;
      if(curl){curl[0]=.74;curl[1]=0;curl[2]=.26}
    }
    item.patrol?.(dt,p);
    if(ready&&(p.fest||p.instrument?.switches&(p.car>=10?167:164)))item.extras??=window.KubachiVehicleExtras(T,model.root,p.car,atlas.garage[p.car]);
    item.extras?.step(dt,t,p);
    if(item.gateDoor&&(!p.door||Math.sign(p.door)!==item.hingeSide)){
      // Restore the paint, but leave the driver hidden when the car is empty.
      if(p.parked)item.gateDoor.move(0,true);
      item.gateDoor.remove(!!p.parked);item.gateDoor=null;
    }
    if(p.door&&(p.police==='uaz'||p.kin)&&arrest){
      item.hingeSide=Math.sign(p.door);
      const spec=atlas.garage[p.car];
      item.gateDoor??=arrest.hingedDoor(model.root,p.kin?spec[13]/1000:0,spec[2]/2000,p.kin?spec[3]/1000:2,item.hingeSide,!p.kin);
      item.gateDoor?.move(abs(p.door),!!p.parked);
    }
    if(!car&&p.police==='officer'&&model.limbs&&!p.hit){
      const lean=1-(p.exit??1);
      model.body.rotation.z-=lean*.38;
      o.position.y+=lean*.23;
      if(p.signal&&!p.throwing){
        const l=model.limbs[1];
        l.arm.rotation.z+=p.signal*(1.97+.18*sin(t*6));
        l.hand.rotation.z+=p.signal*.38;l.tailor();
      }
    }
    if(drawing&&model.limbs){
      const left=model.limbs.find(l=>l.d===-1);
      left.arm.rotation.z+=.94*drawing.bend;
      left.arm.rotation.x+=.13*drawing.reach;
      left.hand.rotation.z+=.23*drawing.reach;left.tailor();
      const right=model.limbs.find(l=>l.d===1);
      if(drawing.left){
        reachTo(model,left,drawing.left.clone(),-1,drawing.reach);
        if(left.palm?.morphTargetInfluences)left.palm.morphTargetInfluences[0]=.837*drawing.reach;
      }
      reachTo(model,right,drawing.handle.clone(),1,drawing.reach);
      if(drawing.tool){
        const grip=right.wrist.localToWorld(v(0,-.113,.007));
        drawing.tool.position.copy(drawing.tool.parent.worldToLocal(grip));
      }
      if(drawing.picked){
        const item=drawing.picked;item.visible=true;
        item.position.copy(item.parent.worldToLocal(right.wrist.localToWorld(v(.008,-.112,-.018))));
      }
      const curl=right.palm?.morphTargetInfluences;
      if(curl)for(let i=0;i<3;i++)curl[i]+=((i===0?.938:0)-curl[i])*drawing.reach;
    }
    if(item.pail)item.pail.pivot.visible=item.pail.stream.visible=false;
    const pouring=drawing?.pour!=null;
    if(estate&&model.limbs&&(pouring||p.pail&&!p.drawAt&&!p.drawStep&&!p.wellLid&&!p.hit&&!p.sitting&&!inside&&!car&&!p.action&&!p.orchardSeat&&!p.gardenPull&&
        !pose&&!p.court&&Math.abs(x-plot.x)<29&&Math.abs(z-plot.z)<24)){
      const ease=(a,b,f)=>{const k=clamp((f-a)/(b-a),0,1);return k*k*(3-2*k)};
      const right=model.limbs.find(l=>l.d===1);
      const phase=t*6.23,weight=clamp(abs(p.speed||0)/3,0,1);
      const f=drawing?.pour||0,tilt=ease(.211,.472,f)-ease(.645,.849,f);
      const handle=v(.108+.078*weight*sin(phase),.735+.033*weight*cos(phase*2),.442);
      if(!pouring||drawing.reach<1){
        const goal=o.localToWorld(handle);
        if(pouring)goal.lerp(drawing.handle,drawing.reach);
        reachTo(model,right,goal,1,1);
      }
      const curl=right.palm?.morphTargetInfluences;
      if(curl){curl[0]=.94;curl[1]=0;curl[2]=.06}
      const {pivot,water,stream}=item.pail??=estate.handPail(o);
      pivot.visible=true;
      pivot.position.copy(o.worldToLocal(right.wrist.localToWorld(v(0,-.108,0))));
      const flow=ease(.343,.727,f);
      const n=(p.pail||0)+(pouring?1-flow:0);
      pivot.rotation.set(-.04*weight*sin(phase),0,.103*weight*cos(phase)-tilt*(.675+.212*(3-n)));
      water.visible=n>.05;
      water.position.y=.031+.069*n;
      water.rotation.z=-pivot.rotation.z*.51;
      water.scale.x=1-.45*tilt;
      stream.visible=tilt>.51&&n>0;
      if(stream.visible){
        const lip=pivot.localToWorld(v(.145,-.259,0)),drop=lip.y-drawing.floor;
        stream.position.copy(o.worldToLocal(lip));
        stream.scale.set(1.31+.22*cos(f*46),Math.max(.015,drop),1.09);
      }
    }
    if(p.gardenPull>0&&model.limbs&&!inside&&!car&&estate?.grip){
      const side=estate.local(p.x,p.z)[1]>plot.layout.hingeZ?1:-1;
      const reach=p.remote?.92:clamp((1.34-p.gardenPull)*8,0,1)*clamp((p.gardenPull-.766)*5,0,1);
      const grip=estate.grip.localToWorld(v(-side*.101,0,-.063));
      model.body.rotation.z-=.217*reach;
      model.head.rotateZ(-.153*reach);
      reachTo(model,model.limbs.find(l=>l.d===side),grip,side,reach);
    }
    if(p.throwing&&model.limbs){
      const l=model.limbs[1];l.arm.rotation.z+=p.throwing*1.52;l.tailor();
      model.body.rotation.z-=p.throwing*.22;
    }
    if(!car){
      if(p.acknowledge){
        model.head.rotateY(-.76*p.acknowledge);model.head.rotateZ(-.132*abs(p.acknowledge));
        const limb=model.limbs.find(l=>l.d===Math.sign(p.acknowledge));
        limb.arm.quaternion.slerp(new T.Quaternion(),.81*abs(p.acknowledge));
        limb.tailor();
      }
      if(p.bump&&!p.hit)KubachiContactPose(model,p.bump);
      KubachiImpactPose(model,p.hit);
      const down=p.hit?.fall&&p.hit.age>.31&&p.hit.age<2.64;
      o.children[0].scale.x=down?2.36:1.16;
      o.children[0].visible=!(p.lift>.1);
    }
    if(p.action==='dance'&&model.body){
      // Strip only the world-space orbit baked into the motion capture.
      const dir=v(1,0,0).applyQuaternion(model.body.quaternion);
      o.rotation.y=atanFront(dir)-a-.138*sin(t*PI*128/60)+(p.spin||0);
    }
    if(!car){
      const loud=p.voiceLevel||0;
      const speech=loud>.04?{jaw:loud,round:loud*.38,rise:loud*.54,brow:.11,warm:true,stress:loud,time:t}:acting?.read(id);
      model.perform?.(speech,dt,p);
      if(p.knit)p.knit.pose(model,o,dt,speech);
      if(p.laneArt)p.laneArt.pose(model,o,p,dt,reachTo);
    }
    if(!car&&model.limbs&&p.emote&&!p.hit&&!p.action){
      const high=p.emote==='five',hug=p.emote==='hug',hand=p.emote==='hand',photo=p.emote==='photo';
      if(high||hug||hand||photo)for(const l of model.limbs)if(l.d===1||hug){
        l.arm.rotation.z=high?2.42:hug?1.52:hand?1.14+.12*sin(t*6):2.03;
        l.arm.rotation.x=l.d*(hug?.19:photo?.41:.03);
        l.hand.rotation.z=high?.57:hug?.23:hand?.38:.13;l.tailor();
      }
    }
    if(arrest?.active)arrest.pose(p,model,o,dt);
    p.stopPose?.(model,o);
    item.horse?.step(dt,t,p,ground,reachTo,listener,yaw);
    if(!car){
      const rig=item.rig??={};rig.roll=o.rotation.x;rig.pitch=o.rotation.z;rig.rise=o.position.y-y;
    }
  }
  // Reach the actual moving shoulder of a particular partner. Solve in
  // upper-body space so different avatar scales, headings and breathing
  // move the fingertip target as well. The elbow bends down and out.
  function shoulderTap(from,to,{side,amount}){
    const giver=actors.get(from)?.model,other=actors.get(to)?.model;
    const limb=giver?.limbs?.find(l=>l.d===side);
    const shoulder=other?.limbs?.find(l=>l.d===side)?.arm;
    if(!limb||!shoulder)return;
    reachTo(giver,limb,other.body.localToWorld(shoulder.position.clone().add(v(-.054,.02,side*.007))),side,amount);
  }
  function reachTo(giver,limb,point,side,amount){
    if(!limb)return;
    const {arm,hand,wrist,tailor}=limb,torso=giver.body;
    const target=torso.worldToLocal(point);
    const axis=target.sub(arm.position),length=axis.length();
    if(length<.12||length>.91)return;
    axis.normalize();
    const down=v(0,-1,0),bend=v(0,-1,side*.36);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const a=-hand.position.y,b=-wrist.position.y+.108,c=Math.min(a+b-.001,length);
    const along=(a*a-b*b+c*c)/(2*c);
    const elbow=axis.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    const upper=new T.Quaternion().setFromUnitVectors(down,elbow.clone().normalize());
    const fore=new T.Quaternion().setFromUnitVectors(down,axis.multiplyScalar(c).sub(elbow).normalize());
    arm.quaternion.slerp(upper,amount);
    hand.quaternion.slerp(upper.invert().multiply(fore),amount);
    wrist.quaternion.slerp(new T.Quaternion().setFromAxisAngle(down,-side*.35),amount);
    tailor();
  }
  let room,roomKey='',clearInterior,familyRooms,facade;
  const indoorGlow=new T.PointLight(0xffd99a,1.45,9);indoorGlow.position.set(1.45,-497.5,.55);scene.add(indoorGlow);
  function home(p,dt,peers){
    const near=hypot(p.x-plot.x,p.z-plot.z)<198;
    if(!estate&&near&&rooms&&tiles.has('6_7')){
      estate=KubachiEstate(T,scene,{...plot,rooms,terrain,loader,climate:scenery.weatherSurface});
      // The first frame following fast travel can land on the raw hillside.
      // Transfer stationary feet to the new support once its sector arrives.
      if(p.car<0&&!p.inside&&!p.ride&&p.footY!=null&&!p.lift){
        const height=estate.surface(p.x,p.z);
        if(height!=null&&!estate.barrier(p.x,p.z,.18,height))p.footY=p.supportY=height;
      }
    }
    if(estate){
      estate.root.visible=near&&!p.inside;
      if(estate.root.visible)estate.update(p,dt,peers);
    }
  }
  let coffeeRoom,guestRoom,hotelRoom;
  function insideScene(p){
    const key=p.inside+'-'+(p.home||'');
    if(key===roomKey)return;
    if(room&&room===familyRooms?.root)familyRooms.glazing.release();
    if(room&&room===hotelRoom?.root)hotelRoom.glazing.release();
    coffeeRoom?.dispose();coffeeRoom=null;
    clearInterior?.();clearInterior=null;room?.removeFromParent();room=null;roomKey=key;
    if(!p.inside)return;
    if(p.inside===21){
      familyRooms??=KubachiRooms.build(T,scenery,loader);
      room=familyRooms.root;scene.add(room);return;
    }
    if(p.inside===22){
      guestRoom??=KubachiVisitRoom.build(T,scenery,loader);
      room=guestRoom.root;scene.add(room);return;
    }
    if(p.inside===8){
      hotelRoom??=KubachiHotelArt(T,device.phone);
      room=hotelRoom.root;scene.add(room);return;
    }
    const geo=rooms.get(p.inside);
    room=group();room.position.set(0,-500,0);mesh(geo,matte,room);
    clearInterior=scenery.interior?.(T,room,p.inside,geo);
    if(p.inside===10)coffeeRoom=KubachiCoffee.furniture(T,room);
  }
  const weddingNear=(x,z)=>hypot(x+6,z+1)<5;
  let clanGround;
  function barrier(x,z,r,y){
    if(typeof clanGround!=='undefined'&&clanGround?.barrier(x,z,0,r,r,y,y+.26))return true;
    return (estate&&Math.abs(x-plot.x)<27&&Math.abs(z-plot.z)<24&&estate.barrier(x,z,r,y))||
      KubachiSolids.check(tiles.values(),x,z,y+.05,y+.42,0,r,r)||
      KubachiSolids.check(focus,x,z,y+.05,y+.42,0,r,r);
  }
  // A landing on the far side of the square used to end three metres
  // above the alley. Build the return flight in the same frame as square.kz.
  function squareSteps(g){
    const positions=[],normals=[],colors=[],indices=[],angle=116*PI/180;
    const U=cos(angle),V=sin(angle);
    function block(u,v,top,w,d,h,tint){
      const color=new T.Color(tint),offset=positions.length/3;
      const b=new T.BoxGeometry(w,h,d).rotateY(-angle-PI/2);
      b.translate(v*U-u*V,top-g.position.y-h/2,v*V+u*U);
      positions.push(...b.attributes.position.array);normals.push(...b.attributes.normal.array);
      for(let i=0;i<b.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
      for(const i of b.index.array)indices.push(i+offset);
      b.dispose();
    }
    const stone=[0xafa28d,0xb0a796,0xa69d8f,0xb2a48f];
    for(let j=0;j<16;j++){
      const v=6.55+.35*(j+.5),y=3.619-.162*(j+1);
      block(8.36,v,y-.068,1.57,.352,y-.42,0x796e60);
      block(8.36,v,y,1.59,.369,.071,stone[j%4]);
    }
    // Solid stone sitting edge and a timber bench at the margins of the square.
    for(let j=0;j<3;j++){
      const u=-8.8+j*.81;
      for(let row=0;row<3;row++){
        const split=.36+.061*((j+row)%3);
        block(u-.405+split/2,-3.88,.638+row*.201,split-.009,.805,.195,stone[(j+row)%4]);
        block(u+split/2,-3.88,.638+row*.201,.8-split,.815,.195,stone[(j+row+2)%4]);
      }
      block(u,-3.88,1.14,.81,.89,.105,stone[j]);
    }
    for(const u of [4.13,5.89])block(u,-4.84,.834,.245,.57,.515,0x736a61);
    for(let i=-1;i<=1;i++)block(5.01,-4.84+.222*i,.927,2.39,.214,.095,i?0x865638:0x946445);
    const geo=new T.BufferGeometry();
    for(const [k,r] of Object.entries({position:positions,normal:normals,color:colors}))
      geo.setAttribute(k,new T.Float32BufferAttribute(r,3));
    geo.setIndex(indices);
    const m=new T.Mesh(geo,mats[6]);
    m.castShadow=m.receiveShadow=true;g.add(m);
  }
  // One x,z can have a road, a vault and a deck. Select by the current
  // foot/head height, never by the highest ray hit from the sky.
  function surfaceAt(x,z,limit,overhead){
    if(estate&&abs(x-plot.x)<18&&abs(z-plot.z)<18){
      const step=estate.level(x,z,limit,overhead);
      if(step!=null)return step;
    }
    const base=ground(x,z);
    if(base==null)return overhead?Infinity:null;
    if(abs(x+6)<13&&abs(z+1)<13){
      const u=abs(.898794*(x+6)+.438371*(z+1)),v=.438371*(x+6)-.898794*(z+1);
      if(u<9.04&&abs(v)<8.33){
        const roof=6.28-u*.164;
        if(overhead)return roof>limit?roof:Infinity;
        return limit>=roof?roof:.454;
      }
    }
    let y=overhead?Infinity:scenery.rockSurface(x,z,base);
    const key=bucket(x,z);
    function scan(rows){
      if(!rows)return;
      for(const f of rows){
        const u=((x-f[0])*f[6]-(z-f[1])*f[5])/f[9];
        if(u<-.0001||u>1.0001)continue;
        const v=((z-f[1])*f[3]-(x-f[0])*f[4])/f[9];
        if(v<-.0001||u+v>1.0001)continue;
        const h=f[2]+f[7]*u+f[8]*v;
        if(overhead?h>=limit&&h<y:h<=limit&&h>y)y=h;
      }
    }
    for(const row of tiles.values())scan(row.grid.tops?.get(key));
    for(const row of focus)scan(row.grid?.tops?.get(key));
    return y;
  }
  function walkFloor(x,z,ceiling){
    const y=surfaceAt(x,z,ceiling,false);
    return y==null?null:window.KubachiMarsh?.level(x,z,y)??y;
  }
  function walkCeiling(x,z,feet){return surfaceAt(x,z,feet+.25,true)}
  let parkedCars=[];
  function unpark(c){parkedCars=parkedCars.filter(q=>q!==c&&(!c.pid||q.pid!==c.pid))}
  let pastureBlocked;
  function footPass(p,x,z,y){
    return pass(p,x,z,y)&&walkCeiling(x,z,y)>y+1.68;
  }
  function pass(p,x,z,feet,ignorePid){
    if(x< -2199||x>1399||z< -2199||z>1199||p.inside)return false;
    const traffic=p.car>=0&&(p.police||p.lane||p.kin);
    if(traffic&&window.KubachiResort?.garden(x,z))return false;
    if(x< -1479&&x> -1523&&z>46&&z<90&&window.KubachiResort?.inPond(x,z)&&!KubachiResort.inPond(p.x,p.z))return false;
    // Guests already occupy those rows, so the visitor's aisle constraint
    // must not trap them when stepping aside or falling. Keep the same
    // physical tables, stage and columns that stop a vehicle.
    if(p.weddingGuest){
      return abs(.898794*(x+6)+.438371*(z+1))<=8.74&&abs(.438371*(x+6)-.898794*(z+1))<=8.27&&
        !KubachiWeddingIncident.wall(x,z,0,.148,.148,.454,2.11);
    }

    const base=ground(x,z);if(base==null)return false;
    if(feet==null&&estate&&abs(x-plot.x)<20&&abs(z-plot.z)<20&&hypot(x-p.x,z-p.z)<1.5){
      const origin=ground(p.x,p.z);
      if(origin!=null&&p.airY==null&&(base-origin>.49||p.car<0&&base-origin<-.71))return false;
    }
    if(feet==null&&p.car<0&&!p.lift&&hypot(p.x-x,p.z-z)<.45&&
        scenery.rockSurface(x,z,base)-scenery.rockSurface(p.x,p.z,ground(p.x,p.z)??base)>.49)return false;
    if(p.car<0&&p.cattle)for(const cow of p.cattle){
      const dx=x-cow.x,dz=z-cow.z,u=cos(cow.a),v=sin(cow.a);
      const dist=(a,b)=>((a*u+b*v)/1.17)**2+((b*u-a*v)/.59)**2;
      if(dist(dx,dz)<1&&dist(dx,dz)<=dist(p.x-cow.x,p.z-cow.z))return false;
    }
    const car=p.car>=0,dim=car?atlas.garage[p.car]:null;
    const radius=feet==null?.233:.18;
    const l=dim?dim[1]/2000:radius,w=p.police==='tank'?1.23:dim?dim[2]/2000:radius;
    const h=car?p.airY??base:feet??(base+(p.lift||0));
    const low=h+(car?.215:.31),high=h+(car?dim[3]/1000:1.7);
    if(typeof clanGround!=='undefined'&&clanGround?.barrier(x,z,p.a||0,l,w,low,high,ignorePid))return false;
    if(benches?.blocked(x,z,p.a,l,w,low,high))return false;
    if(x>134&&x<143&&z>348&&z<353&&pastureBlocked?.(p,x,z))return false;
    for(const q of parkedCars){
      if(ignorePid&&q.pid===ignorePid||p===q||p.pid===q.pid&&p.parked||Math.abs(x-q.x)>7||Math.abs(z-q.z)>7)continue;
      const dims=atlas.garage[q.car],dx=x-q.x,dz=z-q.z;
      const u=dx*cos(q.a)+dz*sin(q.a),v=dz*cos(q.a)-dx*sin(q.a);
      const deck=q.roadY+Math.tan(q.roadPitch)*u-Math.tan(q.roadRoll)*v;
      if(low>deck+dims[3]/1000||high<deck+.15)continue;
      const a=(p.a||0)-q.a;
      if(abs(u)<dims[1]/2000+(car?abs(cos(a))*l+abs(sin(a))*w:radius)&&
         abs(v)<dims[2]/2000+(car?abs(sin(a))*l+abs(cos(a))*w:radius))return false;
    }
    if(abs(x+6)<16&&abs(z+1)<16){
      const u=abs(.898794*(x+6)+.438371*(z+1)),v=.438371*(x+6)-.898794*(z+1);
      if(car){
        if(KubachiWeddingIncident.wall(x,z,p.a,l,w,h,high))return false;
      }else if(u<9.04+radius&&abs(v)<8.33+radius&&h<6.09-u*.164){
        // Tables and the seated audience frame a broad, level entrance.
        if(hypot(u,v)>4.27&&(v> -3.78||u>1.38+clamp((-v-6.3)*.63,0,1.29)))return false;
      }
    }
    const c=cos(p.a),s=sin(p.a);
    // Sample along the car for trunks and the hand-modelled house. Triangle
    // tests below cover the actual bumper corners, including long vans.
    const n=car?Math.ceil(l/w)*2:0;
    const avoidTrail=!!traffic||p.pid==='@bus';
    for(let j=0;j<=n;j++){
      const d=n?(l-w*.54)*(2*j/n-1):0,X=x+c*d,Z=z+s*d;
      if(typeof window!=='undefined'&&window.KubachiBurialPath?.blocked(X,Z,w,avoidTrail))return false;
      if(scenery.blocksTree?.(X,Z,w)&&h<base+4.3)return false;
      if(p.fairBlock?.(X,Z,w))return false;
      if(typeof laneLife!=='undefined'&&laneLife?.blocked(p,X,Z,w,h))return false;
      if(estate&&abs(X-plot.x)<27&&abs(Z-plot.z)<24&&estate.barrier(X,Z,w,h))return false;
    }
    // The feet straddle adjacent treads. Keep shins free on the descent
    // while checking the torso against the full width of an overhang.
    // The bazaar flagstones sit a few centimetres above the terrain.
    // A hovering car keeps its tyre clearance while leaving that surface.
    const roofLow=car?(p.airY!=null?(p.hover?Math.max(h+.012,base+.145):h+.012):low):h+.46;
    return !KubachiSolids.check(tiles.values(),x,z,low,high,p.a,l,w,roofLow)&&
           !KubachiSolids.check(focus,x,z,low,high,p.a,l,w,roofLow);
  }
  // A meeting can preload one distant tile while the camera is still in the old district.
  let meetingTile,keepUntil=0;
  function preloadMeeting(x,z){
    meetingTile=keyAt(x,z);keepUntil=performance.now()+12000;
    return request(meetingTile);
  }
  let lastCheck=0;
  function stream(x,z,subject){
    const cx=cell(x),cz=cell(z),ahead=clamp((subject.speed||0)*4,-150,150);
    const u=x+ahead*cos(subject.a),v=z+ahead*sin(subject.a);
    const distance=(a,b,i,j)=>hypot(Math.max(0,abs(a-i*300+2050)-150),Math.max(0,abs(b-j*300+2050)-150));
    const wanted=new Set(),near=[];
    for(let i=Math.max(0,cx-2);i<=Math.min(11,cx+2);i++)
    for(let j=Math.max(0,cz-2);j<=Math.min(11,cz+2);j++){
      const here=distance(x,z,i,j),forward=distance(u,v,i,j),key=i+'_'+j;
      if(here>=248&&forward>=216)continue;
      wanted.add(key);
      if(!tiles.has(key)&&!waiting.has(key))near.push([key,Math.min(here,forward+32)]);
    }
    near.sort((a,b)=>a[1]-b[1]);
    for(const [key,d] of near)if(d<75||waiting.size<(device.phone?2:3))request(key);
    for(const [key,entry] of tiles){
      const {g}=entry;
      const edge=hypot(Math.max(0,abs(x-g.position.x)-150),Math.max(0,abs(z-g.position.z)-150));
      for(const piece of entry.trim)piece.visible=edge<(piece.visible?194:170);
      if(!wanted.has(key)&&hypot(x-g.position.x,z-g.position.z)>577&&!(key===meetingTile&&performance.now()<keepUntil)){
        g.removeFromParent();for(const o of g.children){if(o.isInstancedMesh)o.dispose?.();o.geometry?.dispose()}tiles.delete(key);decor.delete(key);
        lastDecorX=1e5;
      }else if(entry.retryDecor&&Date.now()>=entry.retryDecor){
        loadDecor(key,entry);
      }
    }
    dress(x,z);
  }
  let danceRequest,retryAfter=0;
  function loadWedding(){
    return danceRequest??=landmark('circle').catch(e=>{danceRequest=null;retryAfter=Date.now()+3200;throw e});
  }
  const frameStage=KubachiStage(T,scene);
  const eagles=window.KubachiEagles?.(T,scene);
  // Integrate a critically damped spring from the instant its target changed.
  // A late frame must not spend the entire preceding interval on a NEW car
  // behind us. A passenger can replay an edge at its estimated capture time
  // without speeding up the other axes or repeatedly adding network latency.
  function boomAxis(axis,goal,now,age,rate){
    if(axis.goal!==goal){
      const edge=Math.max(axis.at,now-age),t=edge-axis.at;
      const d=axis.level-axis.goal,k=axis.speed+rate*d,e=Math.exp(-rate*t);
      axis.level=axis.goal+(d+k*t)*e;
      axis.speed=(axis.speed-rate*k*t)*e;
      axis.at=edge;axis.goal=goal;
    }
    const t=Math.max(0,now-axis.at),d=axis.level-goal,k=axis.speed+rate*d;
    return clamp(goal+(d+k*t)*Math.exp(-rate*t),0,1);
  }
  function boomOrigin(goal,at){
    return {goal,at,level:goal,speed:0};
  }
  function showWorld(visible,x,z){
    skyline.show(visible);
    for(const {g} of tiles.values())g.visible=visible;
    for(const g of batches.values())g.visible=visible;
    for(const {g,x:X,z:Z,key} of focus)g.visible=visible&&hypot(x-X,z-Z)<(key==='circle'?48:178);
  }
  function windowViews(p,peers,dt,clock,day){
    const hotel=p.inside===8,windows=hotel?hotelRoom.glazing:familyRooms.glazing,now=performance.now();
    const site=hotel?windows.site:plot;
    const passing=peers.some(q=>!q.inside&&!q.stale&&(q.speed||q.action)&&hypot(q.x-site.x,q.z-site.z)<55);
    if(!windows.prepare(camera,now,day,passing?32:hotel?240:100))return;
    const prev=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled;
    const sun=warm.intensity,ambient=sky.intensity,groundColor=sky.groundColor.getHex();
    try{
      // One outdoor setup for every opening visible this frame. Keep the
      // interior out of the pass so a pane never samples its own framebuffer.
      room.visible=indoorGlow.visible=false;
      showWorld(true,site.x,site.z);
      if(!hotel&&estate){
        estate.update(p,dt,peers);
        if(p.shared)household??=KubachiYardArt(T,estate,plot,ground,blob,plane);
        household?.update(p,peers,clock);
      }
      renderer.shadowMap.enabled=false;
      warm.intensity=.145+.659*day;sky.intensity=.47+.164*day;
      sky.groundColor.setHex(0xc4b6a9);
      windows.draw(site,now,day,(view,target)=>{
        renderer.setRenderTarget(target);
        dome.position.copy(view.position);
        weather.windows(view,()=>renderer.render(scene,view));
      });
    }finally{
      renderer.setRenderTarget(prev);renderer.shadowMap.enabled=shadows;
      warm.intensity=sun;sky.intensity=ambient;sky.groundColor.setHex(groundColor);
      if(estate)estate.root.visible=false;
      showWorld(false);room.visible=true;indoorGlow.visible=!p.blackout;
    }
  }
  function draw(p,peers,dt,clock,cam,danceClock=clock,beat=danceClock*64/30){
    if(pixel!==device.scale(innerWidth,innerHeight,devicePixelRatio))resize();
    parkedCars=[];
    if((!p.inside||p.inside===21)&&!p.detained){
      if(p.park&&p.car<0&&hypot(p.park.x-p.x,p.park.z-p.z)<150){p.park.rpService=p.rpService;parkedCars.push(p.park)}
      for(const q of peers)if(q.park&&q.car<0&&hypot(q.park.x-p.x,q.park.z-p.z)<150){
        const c=q.park,y=ground(c.x,c.z);
        if(y!=null)parkedCars.push({...c,rpService:q.rpService,instrument:q.instrument,pid:'park-'+q.pid,parked:true,inside:0,speed:0,roadY:y,roadPitch:c.roadPitch||0,roadRoll:c.roadRoll||0});
      }
    }
    if(parkedCars.length)peers=peers.concat(parkedCars);
    // A work order places the car directly in the bay, without a second
    // parked copy. Use the same body bounds as the player's parked car.
    for(const c of peers)if(c.pid==='service-bay'||c.pid?.startsWith('market-car-'))parkedCars.push({...c,roadY:ground(c.x,c.z),roadPitch:0,roadRoll:0});
    // Preserve the live vehicle and its loose parts when ownership of the
    // camera moves between the driver and a pedestrian.
    if(p.park&&p.car<0&&actors.get('me')?.style?.startsWith('c')&&!actors.has('parked')){
      actors.set('parked',actors.get('me'));actors.delete('me');
    }else if(p.car>=0&&actors.has('parked')){
      remove('me');actors.set('me',actors.get('parked'));actors.delete('parked');
    }
    const interior=p.inside,stage=weddingNear(p.x,p.z),parked=!!p.ride,car=p.car>=0||parked;
    const subject=parked?peers.find(q=>q.pid===p.ride&&q.car>=0)||p:p;
    const yaw=cam.yaw,dx=cos(yaw),dz=sin(yaw);
    const x=interior?p.ix||0:p.x,z=interior?p.iz||0:p.z;
    if((!interior||interior===21||interior===8)&&(performance.now()-lastCheck>320||!tiles.has(keyAt(p.x,p.z)))){
      lastCheck=performance.now();stream(p.x,p.z,subject);
    }
    if(interior===22)peers=peers.filter(q=>q.inside===22&&q.visit===p.visit);
    const loss=p.powerLoss||0,mistLevel=p.valleyMist||0;
    // The next game day starts at 07:30. Ease into dawn over the end of
    // the night. An outage affects the lamps, never the sun or the clock.
    const dawn=clamp((p.hour-23.55)/.45,0,1);
    const day=clamp(1.6*sin((p.hour-6)*PI/13),0,1)+dawn*dawn*(3-2*dawn)*1.6*sin(1.5*PI/13),amber=1-day;
    const midnight=!!(p.nightRound&&car&&!interior);
    const lamp=midnight?1:Math.max(loss,interior?0:mistLevel*.65)*(1-day*.83);
    scenery.update(p,dt,clock,atlas.garage[subject.car],day,lamp);insideScene(p);home(p,dt,peers);
    if(estate&&p.shared&&estate.root.visible)household??=KubachiYardArt(T,estate,plot,ground,blob,plane);
    household?.update(p,peers,clock);
    indoorGlow.visible=!!p.inside&&loss<1;
    if(interior===8){
      hotelRoom.update(p,peers,clock,day,dt);
      indoorGlow.position.set(p.ix,-497.42+KubachiHotel.height(p),p.iz+.5);
      indoorGlow.color.setHex(p.lower?0xbadfff:0xffe6c6);
      indoorGlow.intensity=p.lower?.63:.36*clamp((KubachiHotel.balcony.z-p.iz)/3,0,1);
    }else if(interior===22){
      indoorGlow.position.set(.38,-497.39,-1.68);indoorGlow.intensity=.61;
      indoorGlow.color.setHex(guestRoom.update(p,peers,p.familyArt));
    }else if(interior===21){
      familyRooms.update(p);indoorGlow.position.set(p.ix+.61,-497.58,p.iz+.461);
      indoorGlow.intensity=.901*familyRooms.lights[KubachiRooms.roomAt(p.ix,p.iz)].x;
      indoorGlow.color.setHex(0xffefe4);
    }else{indoorGlow.position.set(1.45,-497.5,.55);indoorGlow.intensity=1.45;indoorGlow.color.setHex(0xffd99a)}
    if(interior!==21)indoorGlow.intensity*=1-loss;
    coffeeRoom?.show(p,peers);
    showWorld(!interior,x,z);
    const fair=!interior&&window.KubachiFestivalYard?.near(x,z);
    if(!interior&&(fair||hypot(x+6,z+1)<58)&&!wedding&&Date.now()>=retryAfter)loadWedding().catch(()=>{});
    const troupe=window.KubachiFestivalYard?.step(T,scene,studio,avatar,clock,fair);
    const closeYard=!interior&&wedding&&hypot(x+6,z+1)<18;
    performanceBeat=beat;
    performanceFrame=closeYard&&p.floor?p.floor.frame(beat,p,peers,dt):null;
    const f=performanceFrame;
    if(f)p.incident?.direct(f);
    const y=interior?-500:car?(subject.chassis?.y??subject.airY??((subject.roadY??floorY(x,z))+(subject.lift||0))):p.footY??floorY(x,z);
    if(!car&&!interior){
      const aim=y-Math.min(.43,(p.lift||0)*.55);
      cam.walkY=cam.walkY==null||!dt||abs(cam.walkY-aim)>1?aim:cam.walkY+(aim-cam.walkY)*(1-Math.exp(-16*dt));
    }else cam.walkY=null;
    const lookingIn=estate?.root.visible&&!interior&&hypot(p.x-plot.x,p.z-plot.z)<55;
    const residents=[];
    const renderActor=q=>{
      let shown=f?.poses.get(q)||household?.pose(q)||q;
      const grip=shown.carriedHandle;
      if(Number.isFinite(grip?.x))shown={...shown,a:grip.a,x:grip.x,z:grip.z,supportY:grip.y};
      const outside=interior===21&&shown.inside===0&&hypot(shown.x-plot.x,shown.z-plot.z)<85;
      const homeGuest=lookingIn&&shown.inside===21&&!shown.stale;
      actor(shown,dt,shown.action==='dance'&&!fair?danceClock:clock+(shown.festivalPhase||0),homeGuest?21:outside?0:interior,p,yaw);
      if(homeGuest){
        const person=actors.get(shown.pid)?.o;
        if(person)residents.push(person);
      }
    };
    if(cam.shot&&!cam.shot.waiting){
      actor(cam.shot.hero,dt,clock,interior);
      actor(cam.shot.speaker,dt,clock,interior);
      if(cam.shot.stunt)actor(cam.shot.stunt,dt,clock,interior);
    }else renderActor(p);
    for(const u of peers)renderActor(u);
    if(troupe)for(const guest of troupe)renderActor(guest);
    patrolArt.update(p,dt,ground);driftTrail(subject,dt);
    if(f){
      for(const guest of f.cast)renderActor(guest);
      if(f.change)for(const q of f.cast)if(q.tap)shoulderTap(q.pid,q.tap.to,q.tap);
    }
    for(const id of actors.keys())if(id!=='me'&&!(cam.shot&&id==='speaker'||cam.shot?.stunt&&id==='stunt')&&!peers.some(u=>u.pid===id)&&!f?.cast.some(u=>u.pid===id)&&!troupe?.some(u=>u.pid===id))remove(id);
    if(f)showDance(danceClock,f,p.floor);
    const sx=Math.round(x*.5)*2,sz=Math.round(z*.5)*2;
    // Morning light reaches under the market awning. The sky and the
    // shadow camera must both follow the shared village clock.
    const noon=clamp((13.4-p.hour)/2.9,0,1),arc=noon*noon*(3-2*noon);
    const sunDir=dome.material.uniforms.sunDir.value.set(-42+arc*8,48,-32+arc*54);
    warm.target.position.set(sx,y,sz);warm.position.copy(warm.target.position).add(sunDir);
    scenery.market?.update(p,peers,dt);
    window.KubachiMarsh?.draw(T,scene,p,clock,day,actors);
    warm.color.setRGB(1,.902-.32*amber,.786-.39*amber);
    warm.intensity=interior?.22:.145+.659*day;sky.intensity=interior?.76:.47+.164*day;
    sky.groundColor.setHex(interior?0xcebbac:0xc4b6a9);
    sky.color.setRGB(.55+.35*day,.69+.265*day,1);
    studio.daylight.value=dome.material.uniforms.daylight.value=day;
    const mist=overlook?.(x,z,interior||p.nightRound?0:p.hour,day)||0;
    if(mist){warm.intensity*=1-.47*mist;sky.intensity*=1+.152*mist}
    scene.fog.color.setRGB(.37+.47*day,.44+.443*day,.6+.308*day);
    weather.update(day,midnight,mistLevel);
    if(interior)weather.hide();
    dome.material.uniforms.midnight.value=midnight?1:0;
    beam.visible=lamp>.001;
    rearGlow.visible=beam.visible&&car;
    beam.angle=car?.617:.46;
    beam.intensity=lamp*(!car?2.13:midnight?1.12:1.72);
    if(midnight){
      scene.fog.color.setRGB(.077,.102,.178);
      sky.intensity=.27;sky.groundColor.setHex(0x81798c);
      warm.color.setRGB(.48,.68,1);warm.intensity=.23;
    }
    if(beam.visible){
      const U=cos(p.a),V=sin(p.a),slope=Math.tan(p.roadPitch||0),nose=p.car===10?2.36:2.13;
      beam.position.set(x+U*nose,y+.74+nose*slope,z+V*nose);
      beam.target.position.set(x+U*14,y+14*slope-.55,z+V*14);
      rearGlow.position.set(x-U*nose,y+.48-nose*slope,z-V*nose);
      rearGlow.intensity=lamp*(p.handbrake?.48:.14);
      if(!interior)sky.intensity*=1-.36*loss*(1-day);
      if(!car){
        // A warm hand light follows the direction of the view. Keep its cone
        // on the path ahead even on the steep ribbons of the old village.
        const reach=interior?3:7.4,base=interior?-500:y;
        const groundY=interior?base:ground(x+dx*reach,z+dz*reach)??base;
        beam.position.set(x+dx*.26-dz*.22,base+(p.horse?1.79:1.22),z+dz*.26+dx*.22);
        beam.target.position.set(x+dx*reach,base+clamp(groundY-base,-3.4,3.4)-.34,z+dz*reach);
      }
    }
    weather.scatter(!interior&&day<.25?mistLevel*(1-day*4):0,car,beam,p.a);
    // Open up the view smoothly as the square and the tower come into frame.
    const approach=(cx,cz,heading)=>{
      if(interior||stage||car||p.horse)return 0;
      const w=clamp(1-hypot(x-cx,z-cz)/8,0,1)*clamp((cos(yaw-heading)-.55)*2.6,0,1);
      return w*w*(3-2*w);
    };
    const tower=approach(101.25,92.3,1.25),plaza=approach(-8.72,13.44,2.13);
    const upper=atlas.spots[7],old=atlas.spots[8];
    const shrine=approach(upper[0],upper[1],-.335);
    const arcade=approach(old[0],old[1],old[3]*PI/180);
    const cafe=approach(...KubachiCafe.approach);
    const scenic=tower+plaza+cafe,portrait=clamp(1.32-camera.aspect,0,1);
    // Raise the boom before a following van can obscure the player's car.
    const chase=car&&(subject.chaseView??subject.wanted??p.wanted)&&!cam.driver&&!subject.hover;
    // Only a car actually moving into the view ray needs extra height.
    // Fade along both edges so rounding one bumper cannot lift the camera
    // three metres. Replay the same automatic lift for the passenger.
    let tail=0,van=0;
    if(car)for(const c of peers){
      if(c===subject||c.car<0||c.ride)continue;
      const along=(x-c.x)*dx+(z-c.z)*dz;
      if(along<=0||along>11)continue;
      const side=abs((c.z-z)*dx-(c.x-x)*dz);
      const overlap=clamp((along-.7)/1.7,0,1)*clamp((11-along)/3,0,1)*
        clamp((2.86-side)/1.6,0,1);
      tail=Math.max(tail,overlap);
      if(chase&&c.police)van=Math.max(van,overlap);
    }
    const shared=parked&&subject.cabin?.length===20&&!subject.stale;
    // Two normalized camera targets in a single word. Always clear it
    // on exit and only use it for live frames of the confirmed driver.
    p.cabView=!parked&&car&&p.passengers?.length?
      (Math.round(255*tail)<<8)|Math.round(255*van):undefined;
    const view=parked&&subject.quick&&!subject.stale?subject.directView:null;
    cam.tailGoal=view!=null?(view>>8)/255:shared?subject.cabin[18]:tail;
    cam.vanGoal=view!=null?(view&255)/255:shared?subject.cabin[19]:van;
    if(cam.publishDrive){cam.publishDrive();cam.publishDrive=null}
    if(car){
      const stamp=performance.now(),now=stamp*.001;
      const age=view==null&&!shared?0:clamp(subject.sceneAge??(
        subject.captureAge!=null&&subject.time!=null?
          subject.captureAge+(stamp-subject.time+(subject.frameLag||0))*.001:subject.sampleAge||0),0,view==null?.105:.065);
      const owner=parked?p.ride:'me';
      if(cam.boom?.owner!==owner){
        cam.boom={owner,tail:boomOrigin(cam.tailGoal,now),van:boomOrigin(cam.vanGoal,now),
          chase:boomOrigin(chase?1:0,now)};
      }
      cam.liftTail=boomAxis(cam.boom.tail,cam.tailGoal,now,age,11);
      cam.tailVan=boomAxis(cam.boom.van,cam.vanGoal,now,age,13);
      cam.pursuit=boomAxis(cam.boom.chase,chase?1:0,now,age,13);
    }else{
      cam.boom=null;cam.liftTail=cam.tailVan=cam.pursuit=0;
    }
    // Leave room above the pedals for a long van's rear doors in portrait.
    // The full extension goes through the same obstruction sweep as the boom.
    const extraArm=car&&!cam.driver?clamp((atlas.garage[subject.car]?.[1]||0)*.001-4.45,0,1.1)*1.62*portrait:0;
    const lens=car&&!parked&&!cam.driver?cam.driveLens:null;
    const raised=lens?.rise>0;
    const galloping=p.horse&&p.duelling;
    const dist=galloping?6.8:car?6.29+(lens?.extend||0)+extraArm+cam.pursuit*1.3+cam.liftTail*.8-cam.tailVan*3.4:interior?2.56:p.horse?6.48:stage?3.72:3.97+scenic*(1.21+portrait*1.52);
    let arm=dist,roofSlope=Infinity;
    const underpass=!car&&!interior&&hypot(x+13.5,z-23.3)<7&&y<1.61;
    if(!interior&&!stage){
      for(let q=.36;q<dist;q+=.28){
        const X=x-q*dx,Z=z-q*dz;
        if(raised){
          // Limit the raised boom along the whole ray under bridges and eaves.
          const ceiling=walkCeiling(X,Z,y+1.25);
          if(Number.isFinite(ceiling))roofSlope=Math.min(roofSlope,(ceiling-y-1.6)/q);
        }
        if(underpass){
          // Keep the complete view ray below the arch when emerging from it.
          const roof=walkCeiling(X,Z,y+.61);
          if(roof<y+1.64){arm=Math.max(.6,q-.25);break}
          roofSlope=Math.min(roofSlope,(roof-.15-y-1.51)/q);
        }
        if(barrier(X,Z,.14,y+.87+q*.2)||(ground(X,Z)??y)>y+1.48+q*.22){arm=q;break}
        // Stay ahead of the trunk and the spreading lower boughs. Don't
        // retract inside a vehicle or interfere with the driver's view.
        if(!car&&estate&&q>.82&&abs(X-plot.x)<27&&abs(Z-plot.z)<18&&estate.inBranches(X,Z)){
          arm=Math.max(.83,q-.14);break;
        }
        if(q>(car?3.36:1.16)&&scenery.blocksTree(X,Z,.94)){
          arm=Math.max(car?3.21:1.16,q-.27);break;
        }
      }
    }
    if(wedding&&!interior&&!car&&hypot(x+6,z+1)<13){
      // Do not pull the camera through the player on crossing the ring.
      // Behind the hero the entrance remains open for a normal chase view.
      for(let q=.96;q<=arm;q+=.15){
        const X=-(x-q*dx+6),Z=-(z-q*dz+1),side=abs(.898794*X+.438371*Z),fwd=-.438371*X+.898794*Z;
        if(hypot(X,Z)>4.88&&hypot(X,Z)<8.38&&(fwd> -4.1||side>1.32)){arm=q;break}
      }
    }
    // Between the well and the beds the normal boom can stop inside
    // the end stone. Pull the near plane clear before orbiting the avatar.
    if(!car&&!interior&&estate&&y<plot.y-3.9&&hypot(x-plot.x,z-plot.z)<18){
      const [u,w]=plot.local(x,z);
      if(u>5.6&&u<10.48&&w>2.32&&w<11.8){
        arm=Math.min(arm,2.38);
        for(let q=.18;q<=arm+.12;q+=.09){
          if(estate.barrier(x-dx*q,z-dz*q,.16,y+1.03)){
            arm=Math.max(.12,q-.23);break;
          }
        }
      }
    }
    // Retract for solids immediately but ease back out past a row of trees.
    if(car&&!cam.driver){
      if(cam.carArm!=null&&dt)arm=Math.min(arm,cam.carArm+(dist-cam.carArm)*(1-Math.exp(-dt*5)));
      cam.carArm=arm;
    }else cam.carArm=null;
    if(actors.get('me'))actors.get('me').o.visible=arm>.82;
    if(parked&&actors.get(p.ride))actors.get(p.ride).o.visible=arm>.82;
    const backX=x-dx*arm,backZ=z-dz*arm;
    const follow=cam.walkY??y,behind=interior||stage?follow:ground(backX,backZ)??follow;
    // The ground under the end of the boom can be a completely different
    // verge. Follow the car, filter only the extra clearance behind it.
    let high=Math.max(follow,behind);
    if(car&&!cam.driver&&!interior){
      const target=high-follow;
      if(cam.extraY==null||!dt||abs(cam.extraY-target)>2.6)cam.extraY=target;
      cam.extraY+=(target-cam.extraY)*(1-Math.exp(-dt*6));
      high=Math.max(behind-.86,follow+cam.extraY);
    }else cam.extraY=null;
    camera.position.set(backX,high+(car?1.24:p.horse?1.94:1.49)+arm*(interior?.1:car?.16:.225)+cam.pitch*arm+(stage?.43:0),backZ);
    if(galloping)camera.position.y+=Math.min(1,arm/5)*1.1;
    if(raised)camera.position.y+=lens.rise*Math.min(1,arm/4);
    if(car&&p.duelling&&!cam.driver)camera.position.y+=(p.patrolRide?2.85:1.19)*Math.min(1,arm/5);
    if(car)camera.position.y+=cam.pursuit*.65+cam.liftTail*3.2+cam.tailVan*3.1;
    // A wall behind the bumper can collapse the boom into the back seat.
    // Look over the roof while there is clear headroom above the car.
    if(car&&!cam.driver&&!interior&&arm<3.2){
      const raise=clamp((3.2-arm)*.63,0,1)*2.22;
      const roof=walkCeiling(backX,backZ,follow+1.53);
      camera.position.y+=clamp(roof-camera.position.y-.23,0,raise);
    }
    if(car&&wedding&&!interior&&follow<2.4){
      // The chase boom must pass below the garlands, even with a UAZ behind it.
      const proximity=clamp((17-hypot(x+6,z+1))/5,0,1);
      camera.position.y-=proximity*Math.max(0,camera.position.y-3.68);
    }
    if(Number.isFinite(roofSlope))camera.position.y=Math.min(camera.position.y,y+1.51+roofSlope*arm);
    if(car&&!cam.driver&&arm<=.82&&camera.position.y>follow+3.2){
      const vehicle=actors.get(parked?p.ride:'me');
      if(vehicle)vehicle.o.visible=true;
    }
    // Keep the sign in frame on the angled approach from the bazaar road.
    const cafePan=sin(KubachiCafe.approach[2]-yaw);
    // Frame a pair side by side at the coffeehouse entrance on narrow phones.
    // Ease out of the wider shot as soon as either player walks to a table.
    if(interior===10&&!p.sitting&&camera.aspect<.8){
      let left=0,right=0;
      for(const u of peers)if(u.publicGuest&&u.inside===10&&!u.sitting){
        const offset=(u.iz-z)*dx-(u.ix-x)*dz;
        const side=offset*clamp((1.65-hypot(u.ix-x,u.iz-z))/.72,0,1);
        left=Math.min(left,side);right=Math.max(right,side);
      }
      const frame=clamp((.8-camera.aspect)/.3,0,1),ease=1-Math.exp(-dt*6);
      cam.cafeShift=(cam.cafeShift||0)+(frame*(right+left)*.55-(cam.cafeShift||0))*ease;
      cam.cafeWide=(cam.cafeWide||0)+(frame*clamp(right-left,0,1)*14-(cam.cafeWide||0))*ease;
    }else cam.cafeShift=cam.cafeWide=0;
    const pan=tower*.77-plaza*.36+cafe*(cafePan*3.7-1.02)+cam.cafeShift;
    const ahead=1.42+(raised?lens.lead*Math.min(1,arm/4):0);
    camera.lookAt(x+dx*ahead-dz*pan,follow+(car?1.02:p.horse?1.32:1.16)+tower*2.72+plaza*.6+cafe*.54+shrine*1.54+arcade*.53-cam.pitch*ahead,z+dz*ahead+dx*pan);
    const rush=car&&!cam.driver&&!chase?clamp((abs(p.speed||0)-5)/19,0,1):0;
    cam.rush=car?(cam.rush||0)+(rush-(cam.rush||0))*(1-Math.exp(-dt*2.4)):0;
    if(car&&p.duelling&&!cam.driver&&cam.packRoll)camera.rotateZ(cam.packRoll);
    camera.fov=cam.cafeWide+(p.duelling&&!cam.driver?(cam.packRush||0)*3:0)+(camera.aspect<1?(stage?76:69):58)+(chase?12:0)+cam.rush*5+scenic*(9+portrait*7)+shrine*16+arcade*9;camera.updateProjectionMatrix();
    if(!car&&!interior&&estate&&hypot(x-plot.x,z-plot.z)<19){
      const proximity=([u,v])=>clamp(1-hypot(x-u,z-v)/1.75,0,1);
      const deck=proximity(plot.points.terrace);
      if(deck>0){
        // Shoulder camera would be outside the screen at the end of the deck.
        // Walk out onto the terrace in first person, then ease back behind.
        const blend=deck*deck*(3-2*deck);
        camera.position.lerp(v(x,y+1.58,z),blend);
        camera.lookAt(x+dx*3.4,y+1.06-cam.pitch*3.4,z+dz*3.4);
        actors.get('me').o.visible=blend<.81&&arm>.82;
      }
      const [u,w]=plot.local(x,z),level=y-plot.y;
      const {cx:coreX,cz:coreZ,hingeX,hingeZ,gz}=plot.layout;
      const atGate=proximity(plot.points.gate);
      if(atGate&&level> -1.95&&w>gz-.05){
        const pull=atGate*atGate*(3-2*atGate);
        camera.position.lerp(v(x-dx*2.07,y+1.98+cam.pitch*2,z-dz*2.07),pull);
        camera.lookAt(x+dx*1.27,y+1.062-cam.pitch*1.27,z+dz*1.27);
        if(pull>.4)actors.get('me').o.visible=true;
      }
      const well=level< -4.39?proximity(plot.points.well):0;
      // The quarter turn is open to the sky. Stay above the actor on the
      // way down, and pull the boom in at the street corner on the way up.
      const spiral=clamp((4.14-hypot(u-coreX,w-coreZ))*1.24,0,1)*clamp((w-8.37)*2,0,1)*
        clamp((u+3.92)*2,0,1)*clamp((13.49-w)*1.25,0,1);
      const alley=clamp((w-6.54)*1.13,0,1)*clamp((-level-2.9)*1.25,0,1)*clamp((-u+6.17)*.71,0,1);
      const low=Math.max(spiral,alley);
      const entry=w>5.14&&w<gz+.39&&u> -6.26&&u< -3.44&&level> -1.94;
      if(entry&&arm<1.33){
        const close=Math.max(1.14,arm);
        camera.position.set(x-dx*close,follow+2.163+cam.pitch*close,z-dz*close);
        camera.lookAt(x+dx*1.54,follow+.965-cam.pitch*1.54,z+dz*1.54);
        actors.get('me').o.visible=true;
        camera.fov+=13;
      }
      if(low){
        let back=1.84;
        for(let k=.12;k<=back;k+=.08){
          const X=x-k*dx,Z=z-k*dz;
          if(estate.barrier(X,Z,.138,follow+1.24)||estate.surface(X,Z)>follow+1.45){
            back=Math.max(.24,k-.191);break;
          }
        }
        const lift=spiral*clamp(cos(yaw-plot.a)*(coreZ-w)-sin(yaw-plot.a)*(coreX-u),0,1);
        const lens=follow+1.966+back*(.141+cam.pitch*.77)+lift*.461;
        camera.position.lerp(v(x-dx*back,lens,z-dz*back),low);
        camera.lookAt(x+dx*1.37,follow+.947-cam.pitch*1.37-lift*.397,z+dz*1.37);
        if(low>.58)actors.get('me').o.visible=back>.52;
      }
      if(p.pail&&level< -4.3&&u>9.61&&w<8.02&&arm<1.87&&!p.orchardSeat){
        // Orbits under the canopy can lose the pail and the whole torso.
        // Move the lens beside the closest branch, still checking trunks.
        for(const shift of [0,.46,-.46,.84,-.84]){
          const sx=cos(yaw+shift),sz=sin(yaw+shift);
          let clear=true;
          for(let d=.18;d<1.98;d+=.13){
            if(estate.barrier(x-sx*d,z-sz*d,.205,follow+1.34)){clear=false;break}
          }
          if(!clear)continue;
          camera.position.set(x-1.98*sx,follow+1.883+cam.pitch*1.73,z-1.98*sz);
          camera.lookAt(x+dx*.508,follow+.996-cam.pitch*.664,z+dz*.508);
          actors.get('me').o.visible=true;
          break;
        }
      }
      if(well>0||estate.isOpen){
        const {wx,wz}=plot.layout;
        const focus=estate.isOpen?estate.lid:0;
        const target=v(x+dx*1.56,y+1.193-cam.pitch*1.32,z+dz*1.56);
        if(well){
          const back=Math.min(arm,1.63);
          camera.position.lerp(v(x-dx*back-dz*.46,y+1.93+cam.pitch*back,z-dz*back+dx*.46),well);
        }
        if(focus){
          const f=p.drawTime||0,dip=.5-.5*cos(2*PI*f);
          const away=clamp(u-wx-.704,0,1.39);
          camera.position.lerp(estate.point(wx+1.783-.234*dip+away*.385,wz-1.56+.141*dip,-3.684-.167*dip),focus);
          target.lerp(estate.point(wx+.549-.133*dip+away*.54,wz+.059,-4.24-.212*dip),focus);
          actors.get('me').o.visible=true;
          camera.fov+=(camera.aspect<1?76+away*13:64)*focus-(camera.fov+well*12)*focus;
        }
        camera.lookAt(target);
      }
      camera.fov+=deck*16+well*12+proximity(plot.points.home)*10+proximity(plot.points.gate)*17+low*16;
      // Walk beneath the west window in first person. The chase arm would
      // cross the lintel or the return wall when looking back into the yard.
      const sideView=level<.25?estate.passageView(u,w):0;
      if(sideView){
        const eye=Math.min(follow+1.568,walkCeiling(x,z,y)-.192);
        const aim=v();camera.getWorldDirection(aim);
        const slope=clamp(2.94-Math.abs(w+1.36),0,1)*clamp(-u-5.67,0,1);
        const tilt=clamp(cam.pitch*1.38+.121-.264*slope*sin(yaw-plot.a),-.89,1.17);
        aim.lerp(v(dx,-Math.tan(tilt),dz).normalize(),sideView);
        camera.position.lerp(v(x,eye,z),sideView);
        camera.lookAt(aim.add(camera.position));
        camera.fov+=((camera.aspect<1?91:72)-camera.fov)*sideView;
        if(arm*(1-sideView)<.82)actors.get('me').o.visible=false;
      }
      if(p.gateStep||p.gardenPull>.27){
        const step=p.gateStep,side=step?.side??(w>hingeZ?1:-1);
        const blend=step?clamp(step.time*4.4,0,1):clamp((p.gardenPull-.27)*2.56,0,1);
        const [cx,cz]=plot.world(hingeX+1.937,hingeZ+side*1.63,0);
        const [ax,az]=plot.world(hingeX+.861,hingeZ+side*.39,0);
        const tgt=v();camera.getWorldDirection(tgt);
        tgt.multiplyScalar(1.78).add(camera.position).lerp(v(ax,y+1.094,az),blend);
        camera.position.lerp(v(cx,y+1.51,cz),blend);
        camera.lookAt(tgt);camera.fov+=(67-camera.fov)*blend;
        if(blend>.25)actors.get('me').o.visible=true;
      }
      camera.updateProjectionMatrix();
    }
    // From the aisle the whole circle fits between the two rows of
    // spectators, even on a narrow phone. Dragging or walking releases it.
    if(stage&&f&&!car&&cam.show){
      const inDuo=p.action==='dance',me=f.poses.get(p);
      const mate=f.poses.get(f.partner),both=me&&mate;
      const mix=inDuo&&me?clamp(1-hypot(me.u,me.v)/3.4,0,1):0;
      const h=both?(me.u+mate.u)*.5:0,k=both?(me.v+mate.v)*.5:0;
      const crowd=f.joke,entrance=f.entrance;
      const wide=!f.occupied&&f.running?clamp(Math.max((3.75-entrance)/2.4,f.wide*.47),0,1):0;
      const pan=crowd?.host===p?.13:0;
      const follow=(name,target,rate)=>{
        const k=cam[name];return cam[name]=k==null||!dt?target:k+(target-k)*(1-Math.exp(-dt*rate));
      };
      const focus=p.floor.coords(follow('pan',h*mix+pan,3),follow('depth',k*mix+(crowd?.62:0),3));
      const back=p.floor.coords(follow('orbit',.39*sin(beat*PI/12)*(1-wide),2.1),-4.91);
      camera.position.set(back.x,.454+follow('elevation',2.31+.76*wide,3),back.z);
      camera.lookAt(focus.x,.454+follow('eye',crowd?1.24:1.05,3),focus.z);
      const width=crowd?2.24:2.17+.27*(1-mix)+2.09*wide;
      const aim=Math.max(51,Math.min(113,360/PI*Math.atan(width/(4.91*camera.aspect))));
      camera.fov=follow('fov',aim,aim>cam.fov?5:2.85);camera.updateProjectionMatrix();
      if(actors.get('me'))actors.get('me').o.visible=true;
    }else cam.fov=cam.elevation=cam.eye=cam.depth=cam.pan=cam.orbit=null;
    if(car&&subject.car===11&&subject.hover&&!cam.driver){
      const k=clamp(p.lift/9,0,1);
      const flightArm=6.2+1.4*k+(lens?.extend||0);
      camera.position.set(x-dx*flightArm,y+2.45+2.05*k+cam.pitch*5+(lens?.rise||0),z-dz*flightArm);
      camera.lookAt(x+dx*2,y+.55-.64*k-cam.pitch*2,z+dz*2);
    }
    if(!interior&&p.orchardSeat&&estate){
      const {teaX,teaY,teaZ}=plot.layout;
      const angle=cam.yaw-plot.a;
      camera.position.copy(estate.point(teaX-3.41*cos(angle),teaZ-3.41*sin(angle),teaY+1.953+cam.pitch*1.21));
      camera.lookAt(estate.point(teaX,teaZ,teaY+.876));
      camera.fov=58+clamp((.924-camera.aspect)*46,0,24);camera.updateProjectionMatrix();actors.get('me').o.visible=true;
    }
    if(estate&&Number.isInteger(p.gardenView)){
      const fire=p.gardenView===3;
      const spot=fire?KubachiFruit.grill:KubachiFruit.sites[p.gardenView];
      const [u,v]=spot,y=estate.soilAt(spot);
      const tall=camera.aspect<1,axis=1;
      const depth=fire?2.84:p.gardenView===0?2.41:2.88;
      camera.position.copy(estate.point(u+(fire?.131:p.gardenView===0?.048:.232),v+axis*depth,y+(fire?2.35:1.55)));
      camera.lookAt(estate.point(u,v,y+(fire?.869:1.15)-(tall?.478:.051)));
      camera.fov=fire?(tall?83:53):(tall?86:66);
      if(!tall)camera.setViewOffset(innerWidth,innerHeight,innerWidth*.192,0,innerWidth,innerHeight);
      camera.updateProjectionMatrix();actors.get('me').o.visible=true;
    }else if(camera.view?.enabled)camera.clearViewOffset();
    if(interior===10&&p.sitting){
      const zc=KubachiCoffee.center(p.cafe.table),side=Math.sign(zc);
      const angle=.38+.47*sin(cam.yaw),arm=camera.aspect<1?3.06:2.44;
      camera.position.set(-.1-arm*sin(angle),-498.31+cam.pitch*.64,zc-side*arm*cos(angle));
      camera.lookAt(-.1,-499.06,zc);camera.fov=camera.aspect<1?74:53;camera.updateProjectionMatrix();
      // The camera sits in the aisle. Cull passers only when they cross the
      // foreground, keeping the entire table and the guests beyond it visible.
      for(const u of peers){
        if(u.inside!==10||u.sitting)continue;
        const actor=actors.get(u.pid);
        if(!actor)continue;
        const dx=u.ix+.1,dz=(u.iz-zc)*side;
        const depth=arm+dx*sin(angle)+dz*cos(angle);
        const lateral=dx*cos(angle)-dz*sin(angle);
        if(depth<arm-1.04&&abs(lateral)<1.36)actor.o.visible=false;
      }
    }
    if(car&&cam.driver&&parked&&subject!==p){
      const guest=KubachiRideCabin.seat(cam,subject),vehicle=actors.get(p.ride);
      if(guest&&vehicle?.model.cockpit){
        vehicle.o.visible=true;vehicle.model.cockpit(camera,subject,guest);
      }
    }
    const mounted=car&&!parked&&(cam.rear||lens?.id==='hood')&&actors.get('me');
    if(mounted)KubachiDriveView.mounted(camera,cam,p,mounted.o,atlas.garage[p.car],dt);
    else cam.mountKey=null;
    if(car&&cam.driver&&!p.ride&&!cam.rear){
      actors.get('me')?.model.cockpit?.(camera,p);
      // Let the driver's gaze absorb quick pitch changes without adding
      // steering lag or moving the eye through the headrest/dashboard.
      const angle=Math.asin(clamp(camera.getWorldDirection(v()).y,-1,1));
      if(!dt||cam.cabinCar!==p.car||cam.gaze==null)cam.gaze=angle;
      cam.cabinCar=p.car;
      const delta=angle-cam.gaze;
      const rate=11+Math.max(0,abs(delta)-.05)*70;
      cam.gaze+=delta*(1-Math.exp(-dt*rate));
      camera.rotateX(cam.gaze-angle);
      if(cam.eyeYaw)camera.rotateY(-cam.eyeYaw);
      if(cam.eyePitch)camera.rotateX(-cam.eyePitch);
    }else cam.gaze=null;
    if(!car&&!interior)KubachiTower.view(p,cam,camera,actors.get('me')?.o);
    scenery.stairOpen.value=p.climb?1:0;
    towerRig?.(p);
    if(!interior&&(!car||p.errandView?.tow)&&!p.ride&&!cam.shot&&!cam.survey&&!p.hit&&p.errandView){
      const q=p.errandView;
      camera.position.copy(q.eye);camera.lookAt(q.aim);
      if(q.fov){camera.fov=q.fov;camera.updateProjectionMatrix()}
      if(actors.get('me'))actors.get('me').o.visible=!q.closeup;
    }
    if(cam.festivalArch&&!car&&!interior){
      const blend=Math.min(1,cam.festivalArch*1.65),old=camera.quaternion.clone();
      camera.position.lerp(v(-9.24,3.04,14.57),blend);camera.lookAt(-13.5,1.53,23.3);
      camera.quaternion.slerp(old,1-blend);
    }
    // Show both rows after checking in at the hotel. A camera drag or the
    // first pedal returns control to the normal driving rig.
    if(cam.meetView&&car&&!interior&&!cam.driver&&!mounted&&!p.ride&&!p.duelling){
      const blend=cam.meetView*cam.meetView*(3-2*cam.meetView);
      const old=camera.quaternion.clone();
      const base=ground(-1588,119)??y;
      const back=clamp(7.5/camera.aspect,11,18);
      camera.position.lerp(v(-1588-back,base+9.65,119),blend);
      camera.lookAt(-1583,base+.46,119);
      camera.quaternion.slerp(old,1-blend);
    }
    frameStage(cam.shot?.waiting?null:cam.shot,actors,camera,dt);
    const serviceCar=cam.service?.showroom?cam.service.car:p.park;
    if(cam.service&&serviceCar&&!interior&&!arrest?.active)KubachiServiceView(camera,cam,serviceCar,dt,actors,atlas,ground);
    // Both actors frame the same front wing. Leave the view alone in first
    // person, in narrow lanes and as soon as either participant moves.
    const bay=p.rpWrench||p.rpHood;
    if(bay&&!cam.driver&&!mounted&&!interior&&!cam.service&&!cam.shot&&!arrest?.active&&Math.abs(p.speed||0)<.7){
      const {x:bx,z:bz,a,side,width}=bay;
      const u=cos(a),v1=sin(a),height=floorY(bx,bz);
      const aim=v(bx-v1*side*width*.9,height+1.13,bz+u*side*width*.9);
      const over=camera.aspect<1?3.05:2.38,out=side*(camera.aspect<1?2.03:1.68);
      const eye=v(aim.x+u*over-v1*out,height+2.32,aim.z+v1*over+u*out);
      let clear=true;
      for(let k=.18;k<=1;k+=.16){
        const m=aim.clone().lerp(eye,k);
        if(barrier(m.x,m.z,.18,m.y)||(ground(m.x,m.z)??height)>m.y-.28){clear=false;break}
      }
      if(clear){
        const start=camera.quaternion.clone(),alpha=cam.serviceBlend=Math.min(1,(cam.serviceBlend||0)+dt*2.8);
        camera.position.lerp(eye,alpha);camera.lookAt(aim);camera.quaternion.slerp(start,1-alpha);
      }
    }else cam.serviceBlend=0;
    if(arrest?.active)arrest.view(camera);
    else if(cam.bench)cam.bench(camera,dt,actors);
    if(p.court||p.yardCase){
      household?.camera(camera,p);
      if(p.court===3)actors.get('me').o.visible=true;
    }
    if(interior===21){
      familyRooms.view(camera,p,cam,actors);
      windowViews(p,peers,dt,clock,day);
      for(const u of peers){
        const a=actors.get(u.pid);
        if(u.inside===21&&a&&familyRooms.occluded(u))a.o.visible=false;
      }
    }
    if(lookingIn){
      facade??=KubachiFacade(T,estate);
      if(facade.frame(camera,dt,p.speed<.1&&p.car<0&&!p.ride&&!p.court&&!p.drawAt&&!cam.shot&&!cam.survey)&&actors.has('me'))
        actors.get('me').o.visible=false;
      const now=performance.now();
      if(facade.prepare(camera,p.roomSettings,day,now,residents.length>0,!!p.gardener&&!p.shared,!!p.blackout)){
        familyRooms??=KubachiRooms.build(T,scenery,loader);
        familyRooms.update(p);
        facade.draw(renderer,familyRooms,residents,day,now);
      }
      for(const o of residents)o.visible=false;
    }else facade?.hide();
    if(cam.fish){
      if(interior||car||abs(p.speed)>.22||p.hit||p.horse||!KubachiResort.fishView(p.x,p.z))cam.fish=null;
      else{
        const [u,v,X,Z]=cam.fish;
        camera.position.set((u+X)*.5,110.17,(v+Z)*.5);
        camera.lookAt(X,106.58,Z);
      }
    }
    if(interior===8){
      hotelRoom.view(camera,p,cam,actors);
      windowViews(p,peers,dt,clock,day);
    }
    if(interior===22)guestRoom.view(camera,p,cam,actors,peers);
    eagles?.(p,dt,cam,camera.position.y,day);
    dome.position.copy(camera.position);
    if(!interior)weather.outside(camera,!!(car&&cam.driver&&!cam.rear));
    if(!interior&&hypot(x+6,z+1)<48)watchGuests?.(danceClock,f);
    if(fair)window.KubachiFestivalYard.watch(clock,camera);
    // The hotel has its own soft contact shadows. Wide screen-space taps
    // project several copies of the crockery and rails onto the walls.
    if(!lighting?.(scene,camera,day,dt,interior!==8))renderer.render(scene,camera);
  }
  function label(p){
    if((p.inside===10||p.inside===21)&&actors.get(p.pid)?.o.visible===false)return null;
    const a=v(p.inside?p.ix:p.x,(p.inside===8?-500+KubachiHotel.height(p)-(KubachiHotel.swimming(p)?1.21:0):p.inside?-500:p.footY??floorY(p.x,p.z))+(p.inside===22&&p.guestSeat?.76:p.orchardSeat?1.49:p.sitting?1.62:p.horse?2.78:2.03),p.inside?p.iz:p.z);
    const pose=performanceFrame?.poses.get(p);
    if(pose){a.x=pose.x;a.z=pose.z}
    a.project(camera);
    return a.z>1||a.z<0?null:[(a.x+1)*innerWidth*.5,(1-a.y)*innerHeight*.5];
  }
  // Distant terrain retains its own aerial perspective beyond the street fog.
  (scenery.relief?scenery.relief().catch(()=>fetchData('ridge')):fetchData('ridge')).then(geo=>{
    scenery.prepareRidge?.(geo.get(1));
    const mountains=mesh(geo.get(1),scenery.ridge);mountains.castShadow=mountains.receiveShadow=false;
  }).catch(()=>{});
  const skyline=KubachiSkyline(T,scene,tiles,scenery.ridge,scenery.windTime,scenery.weatherSurface);
  const overlook=window.KubachiShamova?.vista(T,scene,scenery.windTime);
  const atlasData=fetchData('atlas',true);
  Promise.all([fetchData('skyline','bytes'),atlasData]).then(([bytes,data])=>{
    skyline.build(bytes,data,skipPlant);lastDecorX=1e5;
  }).catch(e=>console.warn(e.message));
  const start=await Promise.all([atlasData,fetchData('people'),fetchData('rooms'),request('7_7'),landmark('square')]);
  [atlas,avatar,rooms]=start;
  plot.registerRoad(atlas);
  KubachiMarketRow.registerFootprint(atlas);
  window.KubachiResort?.registerRoads(atlas);
  atlas.garage.push(...KubachiSport.specs);
  const studio=KubachiPortraits(T,avatar,loader);
  const coach=window.KubachiCoachwork(T,atlas,cars,{ground:tyreGround,renderer,scene,camera,person:studio.person});
  // One small, on-demand studio shot of the actual chassis, sharing the game
  // renderer and streamed meshes. Dispose the temporary trim after each shot.
  let showroom,releasePreview;
  function freePreview(){
    if(showroom){showroom.model.dispose();showroom.rt.dispose();showroom=null}
  }
  function previewTrim(target,car,paint,livery,kit=0,angle=.76,inside=0){
    if(!orderCar(car))return false;
    const [,L,W,H]=atlas.garage[car],width=target.width,height=target.height;
    const key=car+'-'+paint+'-'+width+'-'+height+'-'+inside;
    if(showroom?.key!==key){
      freePreview();
      const studioScene=new T.Scene(),view=new T.PerspectiveCamera(23,width/height,.018,50);
      const sun=new T.DirectionalLight(0xffefd8,.83),rim=new T.DirectionalLight(0xb2d7ff,.96);
      sun.position.set(3,6,4);rim.position.set(-4,3,-4);
      studioScene.add(new T.HemisphereLight(0xfffaf0,0x978675,.99),sun,rim);
      const model=car>=10?KubachiSport(T,car,paint,null,coach.fitDriver,scene,ground):coach(car,paint,false);
      studioScene.add(model.root);
      const shadow=new T.Mesh(plane,blob);
      shadow.scale.set(L*.00138,1,W*.00185);studioScene.add(shadow);
      const spec=atlas.garage[car],front=L*.5-spec[7];
      for(const side of [-1,1])for(let j=0;j<2;j++){
        const footprint=new T.Mesh(plane,blob);
        footprint.position.set((front-j*spec[4])/1000,.005,side*spec[5+j]*.0005);
        footprint.scale.set(.95,1,.56);studioScene.add(footprint);
      }
      const rt=new T.WebGLRenderTarget(width,height,{samples:2});
      if(T.SRGBColorSpace)rt.texture.colorSpace=T.SRGBColorSpace;
      showroom={key,studioScene,view,model,rt,pixels:new Uint8Array(width*height*4)};
    }
    clearTimeout(releasePreview);releasePreview=setTimeout(freePreview,16000);
    const {studioScene,view,model,rt,pixels}=showroom;
    const shot=livery+'-'+kit+'-'+angle.toFixed(3);
    if(showroom.shot!==shot){
      const pose={pid:'display',preview:true,car,x:camera.position.x,z:camera.position.z,paint,livery,kit,parked:true,hour:13};
      if(inside===3)pose.hood=true;
      model.animate(inside===3?1:.016,0,'',0,pose);
      if(inside===2){studioScene.children[0].intensity=.56;studioScene.children[1].intensity=.52}
      const a=Math.cos(angle),b=Math.sin(angle),y=.414*H/1000+(KubachiTrim.get(kit,'wing')&&[1,3,5,6,7,8].includes(car)?(KubachiTrim.get(kit,'wing')===3?.16:.087):0);
      const d=Math.max(2.71*H+1.01*(L*Math.abs(a)+W*Math.abs(b)),1.32*L+.4*W,
        (L*Math.abs(b)+W*Math.abs(a))*2.84/view.aspect)/1000;
      view.position.set(d*a,y+d*.345,d*b);view.lookAt(0,y,0);
      if(inside===3){
        const cx=L*.0005-.69,cy=H*.00055;
        view.position.set(cx+1.43,cy+1.32,.19);
        view.lookAt(cx+.04,cy-.12,0);
        view.fov=39;view.updateProjectionMatrix();
      }else if(inside===1){
        model.cockpit(view,pose);
        view.rotateX(-.205);view.rotateY(Math.min(.55,Math.max(-.75,angle)));
      }else if(inside===2){
        // Look back from the centre of the windscreen at the upholstery.
        view.position.set(car===8?.34:.21,H*.000728,.025);
        view.lookAt(-.55,H*.000526,Math.min(.5,Math.max(-.5,angle)));
        view.fov=68;view.updateProjectionMatrix();
      }
      const old=renderer.getRenderTarget(),bg=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
      try{
        renderer.setRenderTarget(rt);renderer.setClearColor(inside?0x849eaa:0,inside?1:0);
        renderer.clear();renderer.render(studioScene,view);
        renderer.readRenderTargetPixels(rt,0,0,width,height,pixels);
      }finally{
        renderer.setRenderTarget(old);renderer.setClearColor(bg,alpha);
      }
      const data=new ImageData(width,height);
      for(let i=0;i<height;i++)data.data.set(pixels.subarray(i*width*4,(i+1)*width*4),(height-i-1)*width*4);
      showroom.shot=shot;showroom.data=data;
    }
    target.getContext('2d').putImageData(showroom.data,0,0);
    return true;
  }
  if(!tiles.has('7_7'))throw Error('Участок площади не загрузился');
  loadDecor('7_7',tiles.get('7_7'));orderCar(0);for(const n of [1,3,7])orderCar(n);
  function loadProps(){
    fetchData('detail').then(g=>{decorMeshes=g;lastDecorX=1e5}).catch(()=>setTimeout(loadProps,4500));
  }
  loadProps();
  let towerRig,towerRequest;
  function loadTower(){
    return towerRequest??=landmark('tower').catch(e=>{towerRequest=null;throw e});
  }
  loadTower().catch(()=>setTimeout(()=>loadTower().catch(()=>{}),5000));
  landmark('road').catch(()=>setTimeout(()=>landmark('road'),5000));
  let acting,benches,laneLife;
  // Link these programs under the loading screen. The first passing
  // pedestrian and the first skid otherwise stall the passenger's next frame.
  function prepareStreet(value){
    if(value===laneLife)return;
    laneLife=value;
    if(!value?.art?.streetModels||!renderer.compile)return;
    const stage=new T.Scene();
    stage.fog=scene.fog;
    scene.traverseVisible(o=>{if(o.isLight&&o!==indoorGlow)stage.add(o.clone(false))});
    stage.add(...value.art.streetModels(),dustCloud.clone(false));
    studio.head(stage,0); // Skin and cornea of the first nearby resident.
    renderer.compile(stage,camera);
    // The Roadster adds a point light even in daylight.
    stage.add(new T.PointLight(0x82c3ff,0,4));
    renderer.compile(stage,camera);
    stage.clear();
  }
  function focusWindow(x,y){
    if(!facade)return;
    if(x==null)return facade.cancel();
    const r=canvas.getBoundingClientRect();
    return facade.tap(camera,2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
  }
  return {device,focusWindow,previewTrim,weather,set clanGround(v){clanGround=v},set laneLife(value){prepareStreet(value)},set benches(value){benches=value},set acting(value){acting=value},set arrest(value){arrest=value},scene,renderer,draw,atlas,set pastureBlocked(fn){pastureBlocked=fn},get pastureCow(){return rooms?.get(12)},get estate(){return estate},scenery,studio,pass,unpark,footPass,walkFloor,walkCeiling,ground,person,orderCar,loadWedding,label,
    loadTower,crowdContacts,preloadMeeting,get floorFrame(){return performanceFrame},get party(){return !!wedding},get backgroundMap(){return pipeline.background},get tileCount(){return tiles.size},get pendingTiles(){return waiting.size},get progress(){return progress},ready:(x,z)=>tiles.has(keyAt(x,z)),request:(x,z)=>request(keyAt(x,z))};
};
