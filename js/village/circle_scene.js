// Reuse the running game's Three renderer. Only the current district retains GPU buffers.
window.KubachiCircleScene=(()=>{
  const meta=KUBACHI_SQUARE_META,inline=KUBACHI_SQUARE_INLINE;
  const {sin,cos,PI}=Math,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const zone=i=>i===8?'shop0':i===17?'shop1':i===18?'shop2':[2,22,23,24].includes(i)?'road':[3,5,7].includes(i)?'tower':i>=9&&i<=21?'circle':'square';
  function parse(T,bytes){
    const geometries=new Map(),v=new DataView(bytes);let p=0;
    while(true){
      const id=v.getUint32(p,true),n=v.getUint32(p+4,true),t=v.getUint32(p+8,true),scale=v.getUint32(p+12,true);p+=16;
      if(!n)break;
      if(!scale||n>600000||t>2000000||p+12*n>bytes.byteLength)throw Error('Bad district');
      const geometry=new T.BufferGeometry(),pos=new Float32Array(n*3),norm=new Int8Array(n*3),color=new Uint8Array(n*3);
      for(let a=0;a<n*3;a+=3,p+=12){
        for(let q=0;q<3;q++){
          pos[a+q]=v.getInt16(p+q*2,true)/scale;norm[a+q]=v.getInt8(p+6+q);color[a+q]=v.getUint8(p+9+q);
        }
      }
      const idx=n>65535?new Uint32Array(bytes.slice(p,p+t*4)):new Uint16Array(bytes,p,t);
      p+=idx.byteLength;
      geometry.setAttribute('position',new T.BufferAttribute(pos,3));
      geometry.setAttribute('normal',new T.BufferAttribute(norm,3,true));
      geometry.setAttribute('color',new T.BufferAttribute(color,3,true));
      geometry.setIndex(new T.BufferAttribute(idx,1));geometries.set(id,geometry);
    }
    return {geometries,animation:new Int16Array(bytes,p)};
  }
  function unpack(bytes){
    const src=new Uint8Array(bytes),out=src.slice(),data=new DataView(out.buffer);let p=0;
    for(;;){
      const n=data.getUint32(p+4,true),t=data.getUint32(p+8,true);p+=16;
      if(!n)break;
      const width=n>65535?4:2;
      if(p+n*12+t*width>out.length)throw Error('Incomplete 3D file');
      for(let j=0;j<12;j++)for(let i=0;i<n;i++)out[p+12*i+j]=src[p+n*j+i];
      for(let i=1;i<n;i++){
        const pos=p+i*12;
        for(let j=0;j<6;j+=2)data.setUint16(pos+j,data.getUint16(pos+j,true)+data.getUint16(pos+j-12,true),true);
      }
      p+=12*n;
      let prev=0;
      for(let i=0;i<t;i++){
        let delta=0;
        for(let j=0;j<width;j++)delta|=src[p+t*j+i]<<(8*j);
        prev=(prev+delta)&(width===2?65535:0xffffffff);
        if(width===2)data.setUint16(p+i*2,prev,true);
        else data.setUint32(p+i*4,prev,true);
      }
      p+=t*width;
    }
    return out.buffer;
  }
  async function load(T,key,signal,progress){
    const resp=await fetch(inline?.[key]||'circle/'+key+'.kz?v=13',{signal});
    if(!resp.ok)throw Error('District '+resp.status);
    let packed;
    if(!inline&&resp.body?.getReader){
      const reader=resp.body.getReader(),chunks=[];let size=0,last=-1;
      for(;;){
        const {value,done}=await reader.read();if(done)break;
        chunks.push(value);size+=value.byteLength;
        const percent=Math.min(99,Math.floor(100*size/meta.packed[key]));
        if(!signal.aborted&&percent!==last)progress('loading',last=percent);
      }
      packed=await new Blob(chunks).arrayBuffer();
    }else packed=await resp.arrayBuffer();
    let bytes=packed;
    if(new Uint8Array(packed)[0]===31){
      if(typeof DecompressionStream==='function'&&Blob.prototype.stream){
        bytes=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      }else{
        const unpacked=fflate.gunzipSync(new Uint8Array(packed));
        bytes=unpacked.buffer.slice(unpacked.byteOffset,unpacked.byteOffset+unpacked.byteLength);
      }
    }
    if(!signal.aborted)return parse(T,unpack(bytes));
  }
  function open(ctx,people,report){
    const {T,renderer}=ctx;
    const camera=new T.PerspectiveCamera(55,1,.025,480);
    let pending,world,key,shot,age=0,time=0,lock=false,pan=0,tilt=0,disposed=false;
    let drag,zoom=1,walk;
    function build(k,{geometries,animation}){
      const scene=new T.Scene(),inside=k.startsWith('shop'),dancing=k==='circle';
      const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
      // Exported normals are outward. Thin cloth is intentionally visible from both sides.
      mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;')};
      const mesh=id=>new T.Mesh(geometries.get(id),mat);
      const base=mesh(100);scene.add(base);
      // Two scales of gravel and masonry grain, generated once per scene without network textures.
      const noise=new Uint8Array(256*256*4);
      let seed=5511;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
      for(let p=0;p<noise.length;p+=4){
        const value=rand()*100+148;
        noise[p]=noise[p+1]=noise[p+2]=value;noise[p+3]=255;
      }
      const stone=new T.DataTexture(noise,256,256,T.RGBAFormat);
      stone.wrapS=stone.wrapT=T.RepeatWrapping;stone.magFilter=T.LinearFilter;stone.minFilter=T.LinearMipMapLinearFilter;stone.generateMipmaps=true;stone.needsUpdate=true;
      function texture(material,soil){
        const prior=material.onBeforeCompile;
        material.customProgramCacheKey=()=>soil?'court-soil':'court-rock';
        material.onBeforeCompile=shader=>{
          prior.call(material,shader);
          shader.uniforms.grit={value:stone};
          shader.vertexShader='varying vec3 fieldPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfieldPos=position;');
          shader.fragmentShader='varying vec3 fieldPos;uniform sampler2D grit;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 grid=fieldPos.xz+vec2(.67,.94)*fieldPos.y;
            vec3 fleck=texture2D(grit,grid*.22).rgb*.58+texture2D(grit,grid*.056).rgb*.25+texture2D(grit,grid*.008).rgb*.17;
            diffuseColor.rgb*=mix(vec3(1.),fleck*1.256,${soil?'1.4':'.65'});
          `);
        };
      }
      base.material=mat.clone();base.material.onBeforeCompile=mat.onBeforeCompile;texture(base.material,false);
      base.castShadow=base.receiveShadow=!inside;
      const warm=new T.DirectionalLight(0xffe1b3,1.8),sky=new T.HemisphereLight(0xfff8f0,0xc7b7ad,1.75);
      scene.add(warm,sky);warm.position.set(-12,23,-14);
      warm.castShadow=!inside&&renderer.shadowMap.enabled;
      warm.shadow.mapSize.set(1024,1024);warm.shadow.bias=-.00055;warm.shadow.normalBias=.035;
      const span=dancing?12:22;
      Object.assign(warm.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.5,far:90});
      warm.shadow.camera.updateProjectionMatrix();warm.shadow.autoUpdate=false;warm.shadow.needsUpdate=true;
      const leads=[],extra=[],peopleParts=[],shades=[],instances=[];
      const shared=!inside&&ctx.scenery;
      if(shared){
        base.material.dispose();
        base.material=dancing?shared.party:shared.mats[6];
      }
      if(k==='square')shared?.market?.showInStory(scene,base.geometry);
      const backdrop=shared&&window.KubachiSky?.(T,320);
      if(backdrop)scene.add(backdrop);
      const [ox,oy,oz]=meta.frames[k];
      const local=([x,y,z])=>new T.Vector3(x-ox,z-oz,y-oy);
      const item=(geo,material)=>{const obj=new T.Mesh(geo,material);scene.add(obj);extra.push(obj);return obj};
      if(!inside){
        const [dx,dz,bed]=meta.grids[k],g=new T.PlaneGeometry(88,88,88,88);
        const c=[],attr=g.attributes.position;
        for(let j=0;j<89;j++)for(let i=0;i<89;i++){
          const x=i-44+dx,z=j-44+dz,h=bed[i*89+j]*.01;
          attr.setXYZ(j*89+i,x,h-.016,z);
          const s=Math.sin(i*.75+j*.2)*.025+Math.sin(j*142+i*13.12)*.039;
          c.push(.68+s,.57+s,.435+s);
        }
        g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();
        const ground=item(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
        ground.receiveShadow=true;texture(ground.material,true);
        ground.material.polygonOffset=true;ground.material.polygonOffsetFactor=1;
        const pano=window.KubachiHighlands?.panorama;
        if(pano){
          const dome=item(new T.SphereGeometry(210,56,28),new T.MeshBasicMaterial({map:pano,side:T.BackSide,fog:false}));
          const uv=dome.geometry.attributes.uv;
          for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,clamp((uv.getY(i)-.5)*PI*.7+.157,0,1));
        }
        scene.fog=new T.FogExp2(0xdedbc8,.011);scene.background=new T.Color(0xbbd2dc);
      }
      let vendor;
      if(inside&&people){
        vendor=people.neighbor([0,1,3][+k.slice(-1)],undefined,true);
        vendor.root.position.set(2.1,0,.9);vendor.root.rotation.y=-1.7;scene.add(vendor.root);
      }
      if(dancing){
        const groups=new Map();
        for(const [x,y,z,a,s,face] of meta.heads){
          const o=new T.Object3D();o.position.copy(local([x,y,z]));o.scale.setScalar(s);o.rotation.y=-a*PI/180;o.updateMatrix();
          if(!groups.has(face))groups.set(face,[]);groups.get(face).push(o.matrix);
        }
        for(const [face,data] of groups){
          const group=new T.InstancedMesh(geometries.get(120+face),ctx.studio?.audience||mat,data.length);
          data.forEach((m,i)=>group.setMatrixAt(i,m));group.frustumCulled=false;scene.add(group);instances.push(group);
        }
        for(let i=0;i<56;i++){
          if(ctx.studio&&i>=28){
            if(i%14===0){
              const performer=ctx.studio.person(i===28?2:1);
              scene.add(performer.root);leads.push(performer);
            }
            peopleParts.push(new T.Object3D());
            continue;
          }
          const a=geometries.has(i)?mesh(i):new T.Group();
          if(i===29||i===43)a.add(mesh(i===29?208:209));
          scene.add(a);peopleParts.push(a);
        }
        const cv=document.createElement('canvas');cv.width=cv.height=64;
        const gc=cv.getContext('2d'),r=gc.createRadialGradient(32,32,0,32,32,32);
        r.addColorStop(0,'#1c1010aa');r.addColorStop(1,'#22190900');gc.fillStyle=r;gc.fillRect(0,0,64,64);
        const map=new T.CanvasTexture(cv);
        for(let i=0;i<4;i++){
          const s=item(new T.PlaneGeometry(1.75,1.3),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
          s.rotation.x=-PI/2;shades.push(s);
        }
      }
      const q=new T.Quaternion();
      function pose(t){
        if(!dancing)return;
        const frame=(t%30)*12,l=Math.floor(frame),a=frame-l;
        const setQ=(out,j)=>out.set(animation[j+3],animation[j+4],animation[j+5],animation[j+6]).normalize();
        peopleParts.forEach((o,i)=>{
          const j=(l*56+i)*7,h=((l+1)%360*56+i)*7;
          const pos=k=>(animation[j+k]*(1-a)+animation[h+k]*a)*.0005;
          o.position.set(pos(0),pos(1),pos(2));
          setQ(o.quaternion,j).slerp(setQ(q,h),a);
          if(i%14===0)shades[i/14].position.set(o.position.x,.018,o.position.z);
        });
        if(ctx.studio)ctx.studio.musicTime.value=t;
        leads.forEach((performer,j)=>performer.dance(peopleParts,28+14*j,false,t));
      }
      return {scene,local,pose,vendor,warm,sky,backdrop,parts:peopleParts,dispose(){
        leads.forEach(m=>m.dispose());
        if(backdrop){backdrop.geometry.dispose();backdrop.material.dispose()}
        for(const g of geometries.values())g.dispose();
        for(const o of extra){o.geometry.dispose();o.material.dispose()}
        for(const o of instances)o.dispose?.();
        shades[0]?.material.map.dispose();warm.shadow.dispose?.();stone.dispose();if(!shared)base.material.dispose();mat.dispose();vendor?.dispose?.();vendor?.root.skeleton?.dispose();
      }};
    }
    let talking=false;
    function frame(dt){
      if(!world||disposed)return;
      const manual=lock;
      if(!manual)time=(time+dt)%30;
      age+=dt;
      const i=shot==='live'?(time<2.4?13:time<6?10:time<10?11:time<14.6?14:time<17?21:time<20.4?19:time<24?11:time<27?10:20):shot;
      const s=meta.shots[i],eye=world.local(s),at=world.local(s.slice(3));
      const aspect=innerWidth/innerHeight,night=i===20;
      if(i===14&&aspect<1)eye.sub(at).multiplyScalar(1.42).add(at);
      if(i===13&&aspect<1)eye.sub(at).multiplyScalar(shot==='live'?2.1:1.65).add(at);
      if(i===23&&aspect<.85){at.x+=1.85;at.z-=3.3}
      if(i===3&&aspect<.85){at.x-=1.36;at.z+=.41;at.y-=.47}
      if(i===11&&aspect<1)eye.sub(at).multiplyScalar(1.31).add(at);
      if(aspect<.95&&[1,4,0,3].includes(i)){
        if(i===1){at.copy(world.local(meta.shots[0].slice(3)));at.y+=.14;}
        if(i===4){eye.sub(at).multiplyScalar(1.28).add(at);at.copy(world.local(s.slice(3)))}
      }
      const counter=talking&&world.vendor&&!walk;
      if(world.vendor){
        const root=world.vendor.root;
        const v=eye.clone().sub(root.position);v.y=0;v.normalize();
        root.rotation.y=-Math.atan2(v.z,v.x);
        if(counter){
          eye.copy(root.position).addScaledVector(v,aspect<.85?1.81:2.08);eye.y=1.54;
          at.copy(root.position);at.y=1.32;
        }
      }
      const dir=at.clone().sub(eye);
      dir.applyAxisAngle(new T.Vector3(0,1,0),pan+.011*sin(age*.45));
      dir.y+=tilt*dir.length();
      if(counter)dir.copy(at).sub(eye);
      camera.position.copy(eye);camera.lookAt(eye.clone().add(dir));
      camera.aspect=aspect;camera.fov=counter?(aspect<.85?50:36):clamp(s[6]*(aspect<.95?([3,23,4,10].includes(i)?1.32:1.14):.74)*zoom,34,101);camera.updateProjectionMatrix();
      if(ctx.studio)ctx.studio.daylight.value=night?0:1;
      if(world.backdrop)world.backdrop.material.uniforms.daylight.value=night?0:1;
      // The gesture challenge uses its authored cues. Free dancing and
      // the rhythm game follow the music without changing camera shot times.
      world.pose(ctx.yardMusic&&(shot==='live'||shot===11)?ctx.yardMusic.choreography(time):time);
      if(walk)walk.frame(dt);
      world.vendor?.anim.update(dt,{speed:0,idle:true});world.vendor?.speak?.(dt);
      world.warm.color.setHex(night?0xffb266:0xffe3c0);world.warm.intensity=night?.76:key.startsWith('shop')?.34:.54;
      world.sky.color.setHex(night?0x7393c7:0xfffaff);world.sky.intensity=night?.51:key.startsWith('shop')?.83:.69;
      ctx.weather?.chapter(world,camera,meta.frames[key],night);
      renderer.info.reset();const prev=renderer.shadowMap.autoUpdate;
      try{renderer.shadowMap.autoUpdate=true;renderer.setRenderTarget(null);renderer.render(world.scene,camera)}
      finally{renderer.shadowMap.autoUpdate=prev}
    }
    // Walk in the same local frame as the source meshes. The campaign avatar
    // is borrowed until we leave the scene, without altering its world save.
    function stop(){
      if(!walk)return;walk.restore();walk=null;drag=null;pan=tilt=0;
    }
    function stroll(onAction){
      if(!world||walk)return;
      const hero=ctx.hero.root,old={parent:hero.parent,pos:hero.position.clone(),q:hero.quaternion.clone(),visible:hero.visible};
      const shop=key.startsWith('shop'),square=key==='square',yard=key==='circle';
      const a=(shop?0:key==='tower'?73:key==='road'?-151:116)*PI/180,U=cos(a),V=sin(a);
      const [ox,oy,bed]=meta.grids[key]||[];
      function coords(x,y,h){
        return new T.Vector3(y*U-x*V,h,y*V+x*U);
      }
      function height(x,y){
        if(shop)return .018;
        if(yard)return .014;
        const p=coords(x,y,0),u=p.x-ox+44,v=p.z-oy+44,i=Math.floor(u)*89+Math.floor(v);
        const du=u%1,dv=v%1;
        const h=((1-du)*((1-dv)*bed[i]+dv*bed[i+1])+du*((1-dv)*bed[i+89]+dv*bed[i+90]))*.01;
        return h+(key==='road'?.064:.026);
      }
      const starting=shop?[-.46,-1.81,.092]:square?(shot===4?[3,-11,PI]:[0,-9,0]):yard?[-1.88,-1.38,.65]:key==='tower'?[1,-16,0]:[0,-2,0];
      let [x,y,yaw]=starting,angle=yaw,previous='',stickX=0,stickY=0;
      const obstacle=(x,y)=>{
        if(shop)return Math.abs(x)>3.88||y< -4.63||y>.26;
        if(square)return x< -2.02&&y< -17.48||x< -3.14||x>9.25||y< -18.33||y>1.22||(y> -1.89&&Math.abs(x)>.82)||
          y> -3.28&&x>2.6||y> -4.9&&x>6.1;
        if(yard){
          if(Math.hypot(x,y)>3.81)return true;
          const pos=coords(x,y,0);
          return [0,14,28,42].some(j=>Math.hypot(world.parts[j].position.x-pos.x,world.parts[j].position.z-pos.z)<.64);
        }
        if(key==='tower')return x< -4||x>3.88||y< -20||y> -6.95||(y> -8.58&&(x< -1.05||x>2.8));
        return x< -1.7||x>1.63||y< -4.1||y>21;
      };
      function prompt(){
        if(square){
          if(y< -15.4&&x> -2.85){
            const i=clamp(Math.round((8.31-x)/4.52),0,2);
            return [['food','В продукты'],['silver','В серебряную лавку'],['gifts','Кафе «В горах»']][i];
          }
          if(y> -3.8)return ['arch','Под мост'];
          return yaw&&cos(yaw)<0?['doors','К магазинам']:['arch','Осмотреть арку'];
        }
        if(yard)return ['yard','В танцевальный круг'];
        if(shop)return y< -4.13?['doors','На улицу']:['closewalk','К прилавку'];
        if(key==='tower')return ['tower','Осмотреть вход'];
        return ['road','К хранительнице'];
      }
      const held=new Set();
      const keypress=e=>{
        if(!['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.code))return;
        e.preventDefault();e.stopImmediatePropagation();
        if(e.type==='keydown')held.add(e.code);else held.delete(e.code);
      };
      function reset(){held.clear();stickX=stickY=0}
      const down=(a,b)=>Number(held.has(a)||held.has(b));
      world.scene.add(hero);hero.visible=true;
      window.addEventListener('keydown',keypress,true);window.addEventListener('keyup',keypress,true);window.addEventListener('blur',reset);
      const shadow=new T.Mesh(new T.CircleGeometry(.365,28),new T.MeshBasicMaterial({transparent:true,opacity:.32,color:0x251e13,depthWrite:false}));
      shadow.rotation.x=-PI/2;world.scene.add(shadow);
      walk={
        restore(){
          window.removeEventListener('keydown',keypress,true);window.removeEventListener('keyup',keypress,true);window.removeEventListener('blur',reset);
          shadow.removeFromParent();shadow.material.dispose();shadow.geometry.dispose();
          hero.removeFromParent();old.parent?.add(hero);hero.position.copy(old.pos);hero.quaternion.copy(old.q);hero.visible=old.visible;
        },
        stick(u,v){stickX=u;stickY=v},
        turn(t){yaw+=t},
        frame(dt){
          yaw+=dt*1.88*(down('KeyE')-down('KeyQ'));
          const u=stickX+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),v=stickY+down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
          const mag=Math.hypot(u,v),velocity=mag>.085?(shop||yard?2.46:4.2)*Math.min(1,mag):0;
          const dx=cos(yaw)*u+sin(yaw)*v,dy=cos(yaw)*v-sin(yaw)*u;
          const px=x,py=y;
          if(velocity){
            const f=dt*velocity/Math.max(mag,.01),nx=x+dx*f,ny=y+dy*f;
            if(!obstacle(nx,y))x=nx;
            if(!obstacle(x,ny))y=ny;
            angle=Math.atan2(dx,dy);
          }
          const moved=Math.hypot(x-px,y-py)>.0001;
          ctx.hero.rig?.anim.update(dt,{speed:moved?velocity:0,idle:!moved,run:velocity>3.5});
          const h=height(x,y);hero.position.copy(coords(x,y,h));hero.rotation.set(0,PI/2-a-angle,0);
          shadow.position.copy(hero.position);shadow.position.y+=.029;
          const size=shop?2.95:yard?3.28:3.99,dx1=sin(yaw),dy1=cos(yaw);
          let d=.23;
          for(;d<size;d+=.09){
            const X=x-dx1*d,Y=y-dy1*d;
            if(shop&&(Math.abs(X)>4.05||Y< -4.85||Y>3.1)||yard&&Math.hypot(X,Y)>5.23||
              square&&(Y< -18.52||Y> -1.42&&Math.abs(X)>1.01)||key==='tower'&&Y> -8.54)break;
          }
          hero.visible=d>.87;
          camera.position.copy(coords(x-dx1*d,y-dy1*d,Math.max(h,height(x-dx1*d,y-dy1*d))+1.53+d*.193));
          camera.lookAt(coords(x+dx1*1.25,y+dy1*1.25,h+1.16+tilt*(d+1.25)));camera.fov=innerWidth<innerHeight?73:62;camera.updateProjectionMatrix();
          const action=prompt();
          if(previous!==action[0]){previous=action[0];onAction(...action)}
        }
      };
    }
    function show(i,moment,fixed=false){
      stop();
      shot=i;age=pan=tilt=0;zoom=1;lock=fixed;
      time=moment??Math.max(0,meta.shots[i]?.[12]||0);
      const k=zone(i==='live'?10:i);
      if(k===key&&world){report('ready');return}
      pending?.abort();world?.dispose();world=null;key=k;
      const req=pending=new AbortController();
      report('loading');
      load(T,k,req.signal,report).then(bundle=>{
        if(req.signal.aborted||disposed||!bundle)return;
        world=build(k,bundle);frame(0);report('ready');
      }).catch(e=>{if(!req.signal.aborted){console.error(e);report('error')}});
    }
    return {frame,show,stroll,stop,set talking(on){talking=on},stick:(x,y)=>walk?.stick(x,y),get walking(){return !!walk},get ready(){return !!world},set clock(v){time=v;lock=true},
      drag(e){
        if(e.type==='pointerdown')drag={x:e.clientX,y:e.clientY,pan,tilt};
        if(e.type==='pointermove'&&drag){if(walk){walk.turn((drag.x-e.clientX)*.007);drag.x=e.clientX}pan=clamp(drag.pan+(e.clientX-drag.x)*.003,-.7,.7);tilt=clamp(drag.tilt+(e.clientY-drag.y)*.002,-.46,.46)}
        if(e.type==='pointercancel'||e.type==='pointerup')drag=null;
      },
      zoom(){zoom=zoom===1?.69:1},
      dispose(){stop();disposed=true;pending?.abort();world?.dispose();world=null}
    };
  }
  return {open,unpack,parse,load,meta};
})();
