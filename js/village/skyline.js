// A single low-detail packet covers the whole village. Hide only the exact
// sectors whose full geometry has reached the scene, never pending requests.
window.KubachiSkyline=function(T,scene,tiles,ridge,windTime={value:0},climate={value:new T.Vector4(0,0,0,0)}){
  const sectors=[],root=new T.Group();root.name='Kubachi · дальний план';
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.customProgramCacheKey=()=>'kubachi-skyline-1';
  material.onBeforeCompile=s=>{
    s.uniforms.villageClimate=climate;
    s.fragmentShader='uniform vec4 villageClimate;\n'+s.fragmentShader;
    if(s.vertexShader.includes('offsetTree')===false&&s.uniforms.map?.value==null){
      s.vertexShader='varying vec3 housePos; varying vec3 houseNorm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n housePos=position; houseNorm=normal;');
      s.fragmentShader='varying vec3 housePos; varying vec3 houseNorm;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 q=housePos.xz;
        vec3 normalHouse=abs(houseNorm);
        float rough=fract(sin(dot(floor(q*.68),vec2(.173,.452)))*173.57);
        if(normalHouse.y>.64){
          float panel=abs(fract(dot(q,vec2(.374,.315)))-.5);
          diffuseColor.rgb*=.95+.135*rough-.08*smoothstep(.37,.51,panel);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.85,.9),villageClimate.y*.83);
        }else if(diffuseColor.g>.32&&normalHouse.y<.05){
          float u=dot(q,normalize(vec2(-houseNorm.z,houseNorm.x)));
          vec2 bay=abs(fract(vec2(u/2.83,housePos.y/3.15))-.5);
          float opening=(1.-smoothstep(.136,.221,bay.x))*(1.-smoothstep(.181,.256,bay.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.127,.18,.199),opening*.75);
        }
      `);
    }
    s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
      #ifdef USE_FOG
        float haze=1.-exp(-vFogDepth*(.00034+.00061*villageClimate.w+.024*villageClimate.z*villageClimate.z));
        gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor*vec3(.71,.85,.985),haze);
      #endif`);
  };
  function sector(key,positions,colors,x,z){
    if(window.KubachiLantern?.lots[key]){
      [positions,colors]=window.KubachiLantern.distant(key,positions,colors,x,z);
      const district=new T.Group();district.position.set(x,0,z);
      window.KubachiLantern.mount(T,district,key,material,true);
      root.add(district);sectors.push({key,m:district});
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setAttribute('color',new T.BufferAttribute(colors,3,true));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const m=new T.Mesh(geo,material);m.position.set(x,0,z);
    root.add(m);sectors.push({key,m});
  }
  // Match the packet's decimetre coordinates to full-size trees. A
  // billboard stays visible until *its own* detailed tree is in a batch.
  const cards=new Map(),extras=new Map(),active=new Set();
  const keyOf=(x,z)=>Math.round(x*10)*65536+Math.round(z*10);
  const cell=(x,z)=>Math.floor(x/100)*4096+Math.floor(z/100);
  function refresh(tree,mode,X,Y,Z){
    const {mesh,index}=tree,p=mesh.attributes.position,o=mesh.attributes.offsetTree;
    if(X!=null&&(!tree.aligned||tree.y!==Y)){
      tree.aligned=true;tree.y=Y;
      for(let j=index;j<index+6;j++)p.setXYZ(j,X,Y,Z);
      p.needsUpdate=true;
    }
    if(mode===tree.mode)return;
    for(let j=index;j<index+6;j++)o.setZ(j,mode);
    o.needsUpdate=true;tree.mode=mode;
  }
  function nearby(x,z,ground,plant,blocked){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const rows=extras.get(cell(x,z)+4096*i+j);
      if(!rows)continue;
      for(const row of rows){
        const [,X,,Z]=row;
        if((x-X)**2+(z-Z)**2>10000)continue;
        const Y=ground(X,Z);if(Y==null)continue;
        const tree=cards.get(keyOf(X,Z));
        if(blocked(X,Z)){
          refresh(tree,-1);continue;
        }
        row[2]=Y-.09;
        if(tree.mode<0)refresh(tree,0);
        plant(row);
      }
    }
  }
  function match(batch){
    if(!batch)return;
    const pair=batch.geometry.attributes.lodPair;if(!pair)return;
    const a=batch.instanceMatrix.array,next=new Set();
    for(let i=0;i<batch.count;i++){
      const x=a[16*i+12],y=a[16*i+13],z=a[16*i+14];
      let tree=cards.get(keyOf(x,z));
      // Exporters round .05 differently. Accept only the adjacent tenth.
      if(!tree){
        for(const dx of [-.006,0,.006])for(const dz of [-.006,0,.006])
          tree??=cards.get(keyOf(x+dx,z+dz));
      }
      pair.setX(i,tree?1:0);
      if(tree){refresh(tree,1,x,y,z);next.add(tree)}
    }
    pair.needsUpdate=true;
    for(const tree of active)if(!next.has(tree)&&tree.mode===1)refresh(tree,0);
    active.clear();for(const tree of next)active.add(tree);
  }
  function build(bytes,atlas,clear){
    const d=new DataView(bytes),b=new Uint8Array(bytes);
    if(d.getUint32(0)!==0x4b534c32)throw Error('Bad skyline packet');
    // The mountain backdrop is lowered under the high-detail streets by
    // about 22 m. Keep a lighter copy of the actual terrain in those gaps.
    const ground=ridge.clone();
    ground.customProgramCacheKey=()=>'terrace-slope';
    ground.onBeforeCompile=s=>{
      ridge.onBeforeCompile(s);
      s.fragmentShader=s.fragmentShader.replace('if(rangeM<376.)discard;','');
    };
    const heights=new Int16Array(bytes,4,241*241);
    let p=4+heights.byteLength;
    const indices=[];
    for(let i=0;i<20;i++)for(let j=0;j<20;j++){
      const k=i*21+j;
      indices.push(k,k+1,k+21,k+1,k+22,k+21);
    }
    const tris=new T.Uint16BufferAttribute(indices,1);
    for(let a=0;a<12;a++)for(let b=0;b<12;b++){
      const geo=new T.BufferGeometry(),v=[];
      for(let x=a*20;x<=a*20+20;x++)for(let z=b*20;z<=b*20+20;z++){
        const X=x*15-2200,Z=z*15-2200,Y=heights[x*241+z]/16-.22;
        v.push(X,window.KubachiResort?.valley(X,Z,Y)??Y,Z);
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
      geo.setIndex(tris);geo.computeVertexNormals();geo.computeBoundingSphere();
      const m=new T.Mesh(geo,ground);root.add(m);
      sectors.push({key:a+'_'+b,m});
    }
    const missing=new Set(window.KubachiResort?.keys);
    for(;;){
      const k=d.getUint32(p,true),n=d.getUint32(p+4,true);p+=8;
      if(!n)break;
      if(k>=144||n*21>bytes.byteLength-p)throw Error('Bad skyline sector');
      const X=Math.floor(k/12),Z=k%12;
      const pos=new Float32Array(n*9),colors=new Uint8Array(n*9);
      for(let i=0;i<n;i++){
        for(let j=0;j<9;j++){
          const h=p+2*j*n+i;
          const a=(b[h]|b[h+n]<<8)<<16>>16;
          pos[i*9+j]=a*.04+(j<3?0:pos[i*9+j%3]);
        }
        const r=b[p+18*n+i],g=b[p+19*n+i],blue=b[p+20*n+i];
        const ix=i*9,roof=Math.abs(pos[ix+1]-pos[ix+4])<2.6&&Math.abs(pos[ix+1]-pos[ix+7])<2.6;
        for(let j=0;j<9;j+=3){
          colors[ix+j]=roof&&g<r+36?r*.77+46:r;
          colors[ix+j+1]=roof?g*.79+48:g;
          colors[ix+j+2]=roof&&g<r+36?blue*.81+48:blue;
        }
      }
      p+=21*n;
      missing.delete(X+'_'+Z);
      sector(X+'_'+Z,pos,colors,X*300-2050,Z*300-2050);
    }
    // Some slopes previously contained no houses and no building packet.
    for(const key of missing){
      const [x,z]=key.split('_').map(Number),m=new T.Group();
      m.position.set(x*300-2050,0,z*300-2050);
      window.KubachiLantern.mount(T,m,key,material,true);
      if(m.children.length){root.add(m);sectors.push({key,m})}
    }
    // Low-poly orchard crowns keep the slopes alive between loaded streets.
    const woods=new Map(),roads=new Map(),walls=new Map(),occupied=new Map(),seen=new Set();
    const plot=(x,z)=>Math.floor(x/8)*4096+Math.floor(z/8);
    function reserve(grid,x,z,X,Z,pad,entry){
      for(let i=Math.floor((x-pad)/8);i<=Math.floor((X+pad)/8);i++)
      for(let j=Math.floor((z-pad)/8);j<=Math.floor((Z+pad)/8);j++){
        const key=i*4096+j;
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(entry);
      }
    }
    // Old distant-only trees were sprinkled around houses, sometimes in
    // the middle of a road. Promote only clear sites to solid orchard trees.
    for(const [x,z,X,Z] of atlas?.roads||[])
      reserve(roads,Math.min(x,X),Math.min(z,Z),Math.max(x,X),Math.max(z,Z),5.2,[x,z,X-x,Z-z]);
    for(const ring of atlas?.buildings||[]){
      const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
      const bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
      reserve(walls,...bounds,2.7,bounds);
    }
    function free(x,z){
      const key=plot(x,z);
      for(const [a,b,c,d] of roads.get(key)||[]){
        const t=Math.max(0,Math.min(1,((x-a)*c+(z-b)*d)/(c*c+d*d||1)));
        if((x-a-t*c)**2+(z-b-t*d)**2<27)return false;
      }
      for(const [a,b,c,d] of walls.get(key)||[])
        if(x>a-2.7&&z>b-2.7&&x<c+2.7&&z<d+2.7)return false;
      return !occupied.get(key)?.some(([a,b])=>(x-a)**2+(z-b)**2<21);
    }
    function plant(x,y,z,r,far=false){
      if(clear?.(x,z,far)||far&&!free(x,z)||seen.has(keyOf(x,z)))return;
      seen.add(keyOf(x,z));
      reserve(occupied,x,z,x,z,4.6,[x,z]);
      if(far){
        const id=cell(x,z);
        if(!extras.has(id))extras.set(id,[]);
        extras.get(id).push([1,x,y,z,91*x+17*z,r,r,r]);
      }
      const id=Math.floor(x/550)*32+Math.floor(z/550);
      if(!woods.has(id))woods.set(id,{pos:[],col:[],uv:[],anchor:[]});
      const {pos,col,uv,anchor}=woods.get(id);
      const t=.84+.19*Math.sin(121*x+z),s=Math.sin(3.9*x+9*z);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        pos.push(x,y,z);uv.push(((t>.84?1:0)+(s<0?1-u:u))*.5,v);
        anchor.push((u-.5)*r*(5.36+.84*s),r*(6.21*v-.09),0);
        col.push((.19+.23*v)*t,(.22+.29*v)*t,(.157+.12*v)*t);
      }
    }
    for(;p+8<=bytes.byteLength;p+=8){
      plant(d.getInt16(p,true)/10,d.getInt16(p+2,true)/10,d.getInt16(p+4,true)/10,(d.getUint16(p+6,true)&32767)/100,d.getUint16(p+6,true)>=32768);
    }
    for(const {pos,col,uv,anchor} of woods.values()){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('offsetTree',new T.Float32BufferAttribute(anchor,3));
      for(let i=0;i<pos.length;i+=18)cards.set(keyOf(pos[i],pos[i+2]),{mesh:geo,index:i/3,mode:0});
      geo.computeBoundingSphere();geo.boundingSphere.radius+=21;
      root.add(new T.Mesh(geo,leaves));
    }
    scene.add(root);
  }
  // Irregular, daylight-filtered crowns. The card is seen from the front
  // at every azimuth and fades out where full 3D foliage takes over.
  const bark=document.createElement('canvas');bark.width=384;bark.height=192;
  const g=bark.getContext('2d');
  let seed=18;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Mirror the trunk, elbow and twig arrangement of the full pear. Gaps
  // between the lower limbs matter more at distance than individual leaves.
  function limb(x,y,u,v,r){
    g.strokeStyle='#4b4438';g.lineCap='round';g.lineWidth=r;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  for(const centre of [96,288]){
    const crown=[];
    let a=centre,b=192;
    for(let i=0;i<9;i++){
      const x=centre+4*Math.sin(i*1.38)+i*.42,y=185-i*15;
      limb(a,b,x,y,10-i);a=x;b=y;
      if(i<2)continue;
      for(const side of [-1,1]){
        const spread=(43+random()*26)*(1-.57*((i-2)/6)**2);
        const ex=x+.52*spread*side,ey=y-11-random()*12;
        limb(x,y,ex,ey,4);limb(ex,ey,x+spread*side,y-37,2);
        for(let j=0;j<6;j++){
          const t=.25+.145*j,u=x+t*spread*side,v=y-t*34-random()*7;
          const p=u+(random()-.34)*side*18,q=v-6-random()*12;
          limb(u,v,p,q,1.3);
          crown.push([p,q]);
        }
      }
    }
    for(const [x,y] of crown)for(let j=0;j<39;j++){
      const dx=random()*2-1,dy=random()*2-1;
      if(dx*dx+dy*dy>1)continue;
      const c=Math.floor(177-y*.56+random()*103-35*dy);
      g.fillStyle='rgb('+c+','+c+','+c+')';
      g.beginPath();g.arc(x+dx*14,y+dy*12,.91+random()*2.9,0,6.29);g.fill();
    }
  }
  const leaves=new T.MeshBasicMaterial({map:new T.CanvasTexture(bark),vertexColors:true,alphaTest:.29,transparent:true,depthWrite:false,side:T.FrontSide});
  leaves.onBeforeCompile=s=>{
    s.uniforms.windTime=windTime;
    s.vertexShader='uniform float windTime; attribute vec3 offsetTree; varying float treeCoverage;\n'+s.vertexShader;
    material.onBeforeCompile(s);
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float d=length((modelViewMatrix*vec4(position,1.)).xyz);
      treeCoverage=offsetTree.z<-.5?0.:offsetTree.z>.5?smoothstep(47.,72.,d):1.;
      vec3 across=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
      transformed+=across*offsetTree.x+vec3(0.,offsetTree.y,0.);
      float phase=dot(position.xz,vec2(.387,-.563));
      float gust=.82*sin(windTime*1.172+phase)+.44*sin(windTime*2.368+.69*phase+.979*offsetTree.y);
      transformed.xz+=.073*vec2(.71,.391)*gust*smoothstep(.12,5.,offsetTree.y);
    `);
    s.fragmentShader='varying float treeCoverage;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      if(treeCoverage<=0.)discard;
      #include <color_fragment>
    `).replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      diffuseColor.a*=treeCoverage;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.659,.72),.58*villageClimate.y);
    `);
  };
  function reject(x,z){
    const tree=cards.get(keyOf(x,z));if(tree)refresh(tree,-1);
  }
  return {build,nearby,match,reject,show(outside){
    root.visible=outside;
    if(outside)for(const {m,key} of sectors)m.visible=!key||!tiles.has(key);
  }};
};
