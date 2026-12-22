// A single low-detail packet covers the whole village. Hide only the exact
// sectors whose full geometry has reached the scene, never pending requests.
window.KubachiSkyline=function(T,scene,tiles,ridge){
  const sectors=[],root=new T.Group();root.name='Kubachi · дальний план';
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.customProgramCacheKey=()=>'kubachi-skyline-1';
  material.onBeforeCompile=s=>{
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
        float haze=1.-exp(-vFogDepth*.00034);
        gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor*vec3(.71,.85,.985),haze);
      #endif`);
  };
  function sector(key,positions,colors,x,z){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setAttribute('color',new T.BufferAttribute(colors,3,true));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const m=new T.Mesh(geo,material);m.position.set(x,0,z);
    root.add(m);sectors.push({key,m});
  }
  function build(bytes){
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
      for(let x=a*20;x<=a*20+20;x++)for(let z=b*20;z<=b*20+20;z++)
        v.push(x*15-2200,heights[x*241+z]/16-.22,z*15-2200);
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
      geo.setIndex(tris);geo.computeVertexNormals();geo.computeBoundingSphere();
      const m=new T.Mesh(geo,ground);root.add(m);
      sectors.push({key:a+'_'+b,m});
    }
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
      sector(X+'_'+Z,pos,colors,X*300-2050,Z*300-2050);
    }
    // Low-poly orchard crowns keep the slopes alive between loaded streets.
    const woods=new Map();
    function plant(x,y,z,r,far=false){
      const id=Math.floor(x/550)*32+Math.floor(z/550);
      if(!woods.has(id))woods.set(id,{pos:[],col:[],uv:[],anchor:[]});
      const {pos,col,uv,anchor}=woods.get(id);
      const t=.84+.19*Math.sin(121*x+z),s=Math.sin(3.9*x+9*z);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        pos.push(x,y,z);uv.push(u,v);
        anchor.push((u-.5)*r*(4.79+1.07*s),r*(5.75*v-1.08),far?1:0);
        col.push((.28+.14*v)*t,(.37+.18*v)*t,(.272+.091*v)*t);
      }
    }
    for(;p+8<=bytes.byteLength;p+=8){
      plant(d.getInt16(p,true)/10,d.getInt16(p+2,true)/10,d.getInt16(p+4,true)/10,(d.getUint16(p+6,true)&32767)/100,d.getUint16(p+6,true)>=32768);
    }
    // Small fruit groves on the downhill side of outer plots. These are
    // distant dressing only, never obstacles in the playable streets.
    for(const {pos,col,uv,anchor} of woods.values()){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('offsetTree',new T.Float32BufferAttribute(anchor,3));
      geo.computeBoundingSphere();geo.boundingSphere.radius+=21;
      root.add(new T.Mesh(geo,leaves));
    }
    scene.add(root);
  }
  // Irregular, daylight-filtered crowns. The card is seen from the front
  // at every azimuth and fades out where full 3D foliage takes over.
  const bark=document.createElement('canvas');bark.width=bark.height=192;
  const g=bark.getContext('2d');g.fillStyle='#4e4737';g.fillRect(91,101,9,100);
  let seed=18;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<92;i++){
    const a=2*Math.PI*random(),r=67*Math.sqrt(random()),x=96+r*Math.cos(a),y=83+.91*r*Math.sin(a);
    for(let j=0;j<84;j++){
      const dx=random()*2-1,dy=random()*2-1,c=Math.floor(181-y*.49+random()*77-45*dy);
      if(dx*dx+dy*dy>1)continue;
      g.fillStyle='rgb('+c+','+c+','+c+')';
      g.beginPath();g.arc(x+dx*23,y+dy*22,1+random()*4,0,6.29);g.fill();
    }
  }
  const leaves=new T.MeshBasicMaterial({map:new T.CanvasTexture(bark),vertexColors:true,alphaTest:.41,side:T.DoubleSide});
  leaves.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 offsetTree;\n'+s.vertexShader;
    material.onBeforeCompile(s);
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float d=length((modelViewMatrix*vec4(position,1.)).xyz);
      float a=mix(smoothstep(81.,131.,d),smoothstep(237.,335.,d),offsetTree.z);
      vec3 across=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
      transformed+=a*(across*offsetTree.x+vec3(0.,offsetTree.y,0.));
    `);
  };
  return {build,show(outside){
    root.visible=outside;
    if(outside)for(const {m,key} of sectors)m.visible=!key||!tiles.has(key);
  }};
};