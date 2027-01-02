// The five houses on the slope west of the school. Coordinates are metres east /
// south of the bazaar. The pin at 42.085688, 47.593961 = (-656.67, 125.03)
// lies on parcel 517. The exported batches don't always share the terrain tile.
window.KubachiLantern=(()=>{
  const lots={
    '4_7':[[518,-725,-706,111,130],[517,-666,-648,120,140]],
    '5_7':[[515,-612,-592,104,122],[516,-594,-573,123,148]],
    '5_8':[[528,-599,-576,158,178]]
  };
  const bounds=Object.values(lots).flat();
  // Both slopes use the same wall, glass and standing-seam batches. Some
  // buildings have their ornaments in a different packet from their walls.
  const slope=window.KubachiShamova;
  const resort=window.KubachiResort;
  const old=window.KubachiOldQuarter;
  for(const key of resort?.keys||[])lots[key]??=[];
  for(const [key,rows] of Object.entries(slope?.packets||{}))lots[key]=[...lots[key]||[],...rows];
  const nearby=window.KubachiNeighbours,school=window.KubachiSchool;
  for(const [key,rows] of Object.entries(nearby?.packets||{}))lots[key]=[...lots[key]||[],...rows];
  // Remnants of the old scree batch crossing the new steps. A boulder can
  // span a tile edge, so remove both halves before rebuilding the index.
  const rubbleSites=[[120,160.8],[148.61,222.26],[96.1,325.93],[82.08,200.08],[87.9,201.1],[214.33,433.7]];
  for(const key of Object.keys(old?.packets||{}))for(const [x,z] of rubbleSites)
    (lots[key]??=[]).push([-1,x-1.6,x+1.6,z-1.65,z+1.65]);
  const lookup=new Map();
  for(const [key,rows] of Object.entries(old?.packets||{})){
    const bins=new Map(),list=lots[key]=[...lots[key]||[],...rows];
    for(const row of list){
      const [,l,r,b,t]=row;
      for(let x=Math.floor(l/12);x<=Math.floor(r/12);x++)for(let z=Math.floor(b/12);z<=Math.floor(t/12);z++){
        const k=x*512+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(row);
      }
    }
    lookup.set(list,bins);
  }
  const inLot=(x,z,rows,pad)=>{
    if(!pad&&lookup.has(rows))rows=lookup.get(rows).get(Math.floor(x/12)*512+Math.floor(z/12));
    return rows?.some(([,l,r,b,t])=>x>l-pad&&x<r+pad&&z>b-pad&&z<t+pad);
  };
  function clear(x,z){
    if(window.KubachiBurialPath?.clear(x,z)||school?.clear(x,z)||nearby?.clear(x,z)||window.KubachiMarsh?.clear(x,z)||slope?.clear(x,z)||resort?.clear(x,z)||old?.clear(x,z))return true;
    if(x< -760||x> -570||z<99||z>186)return false;
    if((x+757.3)**2+(z-150.7)**2<2.25)return true;
    if(x> -638&&x< -599&&z>151&&z<182)return true;
    return inLot(x,z,bounds,2.4)||x> -682&&x< -654&&z>119&&z<146||
      x> -609&&x< -586&&z>152&&z<181||x> -668&&x< -619&&z>145&&z<168;
  }
  // Grade the aprons against the two-metre ground grid before grass,
  // tyre interpolation and the collision grid are baked.
  function terrace(geo,ox,oz){
    const p=geo.attributes.position,c=geo.attributes.color;
    const fade=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+ox,z=p.getZ(i)+oz;
      if(z<103||z>187||x< -731||x> -570)continue;
      let y=p.getY(i),dry=0;
      function apron(X,Z,w,d,edge,floor,maxDry){
        const distance=Math.hypot(Math.max(0,Math.abs(x-X)-w),Math.max(0,Math.abs(z-Z)-d));
        const t=fade(1-distance/edge);
        dry=Math.max(dry,t*maxDry);
        y+=(floor-y)*t;
      }
      apron(-662,140,3,3.4,6,90.12,.88);
      apron(-668,128,2,6,5,91.58,.84);
      apron(-716,129,3.7,1.8,6,97.92,.84);
      apron(-610,112,2,6,5,83.07,.89);
      apron(-596,143,4,5,6,80.15,.89);
      apron(-596,166,2,5,5,79.85,.84);
      const yard=fade((x+690)/6)*fade((-663-x)/5)*fade((z-117)/4)*fade((145-z)/4);
      dry=Math.max(dry,yard*.79);
      if(!dry)continue;
      p.setY(i,y);
      for(let j=0;j<3;j++){
        const a=c.array[i*3+j];
        c.array[i*3+j]=Math.round(a+([133,106,77][j]-a)*dry);
      }
    }
    geo.computeBoundingSphere();
  }
  // Contiguous index spans remove the superseded exported buildings. The
  // production build computes them once, keyed by tile and material.
  function spans(p,I,x0,z0,rows){
    const ranges=[];
    let first=0;
    for(let j=0;j<I.length;j+=3){
      const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
      const x=x0+(p[a]+p[b]+p[c])/3,z=z0+(p[a+2]+p[b+2]+p[c+2])/3;
      if(!inLot(x,z,rows,0)&&!school?.replace(x,z))continue;
      if(first<j)ranges.push(first,j);
      first=j+3;
    }
    if(first===0)return null;
    if(first<I.length)ranges.push(first,I.length);
    return ranges;
  }
  function strip(g,key,soil,compiled){
    const rows=lots[key];if(!rows)return;
    for(const mesh of g.children){
      if(mesh.material===soil){
        if(key==='4_7'||key==='5_7')terrace(mesh.geometry,g.position.x,g.position.z);
        slope?.grade(mesh.geometry,g.position.x,g.position.z);
        resort?.grade(mesh.geometry,g.position.x,g.position.z,key);
        school?.grade(mesh.geometry,g.position.x,g.position.z,key);
        nearby?.grade(mesh.geometry,g.position.x,g.position.z,key);
        window.KubachiMarsh?.grade(mesh.geometry,g.position.x,g.position.z,key);
        old?.grade(mesh.geometry,g.position.x,g.position.z,key);
        if(resort?.keys.includes(key)||school&&(key==='6_7'||key==='7_7')){
          // Rebuild slope lighting after grading. Accumulate in float space
          // before repacking into the exporter's signed, normalised bytes.
          const geo=mesh.geometry,packed=geo.attributes.normal;
          geo.deleteAttribute('normal');geo.computeVertexNormals();
          const normals=geo.attributes.normal.array;
          for(let i=0;i<normals.length;i++)packed.array[i]=Math.round(127*normals[i]);
          geo.setAttribute('normal',packed);
        }
        continue;
      }
      if(school?.lift&&(key==='6_7'||key==='7_7')){
        school.lift(mesh.geometry.attributes.position.array,g.position.x,g.position.z,key);
        mesh.geometry.computeBoundingSphere();
      }
      if(!rows.length)continue;
      const geo=mesh.geometry,I=geo.index.array,p=geo.attributes.position.array;
      const prior=compiled?.[mesh.material];
      const runs=prior?.[0]===I.length?prior[1]:spans(p,I,g.position.x,g.position.z,rows);
      if(!runs)continue;
      let n=0;
      for(let j=0;j<runs.length;j+=2)n+=runs[j+1]-runs[j];
      const keep=new I.constructor(n);
      for(let j=0,k=0;j<runs.length;j+=2){
        keep.set(I.subarray(runs[j],runs[j+1]),k);k+=runs[j+1]-runs[j];
      }
      geo.setIndex(new geo.index.constructor(keep,1));
    }
  }
  // Distant packets are unindexed, one colour and three unique vertices per face.
  function distant(key,pos,col,x,z){
    const rows=lots[key];if(!rows?.length)return [pos,col];
    school?.lift?.(pos,x,z,key);
    let n=0;
    for(let j=0;j<pos.length;j+=9){
      const X=x+(pos[j]+pos[j+3]+pos[j+6])/3,Z=z+(pos[j+2]+pos[j+5]+pos[j+8])/3;
      if(inLot(X,Z,rows,0)||school?.replace(X,Z))continue;
      if(j!==n){pos.copyWithin(n,j,j+9);col.copyWithin(n,j,j+9)}
      n+=9;
    }
    return [pos.subarray(0,n),col.subarray(0,n)];
  }

  // Local honey limestone. Use the landscape's stone, detail normal and weather
  // maps. The joints stay aligned with the corners and the window lintels.
  function limestone(wall){
    const m=wall.clone();
    m.customProgramCacheKey=()=>'lantern-ashlar-2';
    m.onBeforeCompile=s=>{
      wall.onBeforeCompile(s);
      s.fragmentShader=s.fragmentShader.replace('diffuseColor.rgb=clamp(tone',`
        float smoothCut=1.-step(-700.,P.x);
        float timber=1.-step(.43,srcTone.r);
        vec2 brick=vec2(uv.x*1.71,-uv.y*3.81)*mix(1.,1.18,smoothCut);
        float row=floor(brick.y);
        brick.x+=.46*mod(row,2.)+jitter(vec2(row,4.))*.21;
        vec2 part=fract(brick);
        vec2 joint=min(part,1.-part)*vec2(1.,.48);
        float chipped=min(joint.x,joint.y)+.027*(limeN.r+limeN.g-1.)+.046*patchB.r;
        float filterWidth=min(.13,.36*max(fwidth(brick.x),fwidth(brick.y)*.48));
        float line=1.-smoothstep(.012-filterWidth,.031+filterWidth,chipped);
        float bevel=smoothstep(.009,.047,chipped)*(1.-smoothstep(.045,.073,chipped));
        float chip=jitter(floor(brick)),grain=texture2D(stoneA,uv*.927).r;
        vec3 honey=srcTone*(.88+.19*chip+.28*(lime.r-.5)+.21*(grain-.5));
        honey+=vec3(.066,.037,-.015)*(chip-.5);
        float shade=.97-.23*(1.-smoothstep(.02,.68,baySpan.w))-.17*(1.-smoothstep(.0,.59,baySpan.z));
        tone=mix(tone*.85,honey*shade,.87)*(.97+.12*patchB.g);
        tone*=1.-mix(.365,.162,smoothCut)*line+.06*bevel*sign(.5-part.y);
        tone=mix(tone,srcTone*(.8+.29*lime.r+.093*grain-.13*line)*shade,timber);
        tone*=1.-.18*(1.-smoothstep(.08,.47,baySpan.w));
        // Pure white brick on the culture centre, with pale grey mortar.
        // Keep the frame shadows and the scene's day/night lighting.
        bool whiteBrick=min(min(srcTone.r,srcTone.g),srcTone.b)>.995 && abs(P.x+142.)<24. && abs(P.z+18.)<23.;
        if(whiteBrick){
          float white=.976+.041*(chip-.5)+.055*(grain-.5)+.046*(lime.r-.5);
          tone=vec3(white)*(1.-.22*line+.026*bevel)*(.74+.26*shade);
        }
        bumpXY=(limeN.xy-.5)*1.01+vec2(step(joint.x,joint.y),step(joint.y,joint.x))*sign(.5-part)*bevel*.269;
        diffuseColor.rgb=clamp(tone`).replace('totalEmissiveRadiance+=lamp;',`
          if(whiteBrick)diffuseColor.rgb*=1.27;
          totalEmissiveRadiance+=lamp;`);
    };
    return m;
  }
  // The general matte shader uses dense distance fog for characters. Sheet
  // metal shares the gentler aerial perspective of the surrounding houses.
  function metal(matte,climate){
    const m=matte.clone();
    m.customProgramCacheKey=()=>'lantern-zinc-2';
    m.onBeforeCompile=shader=>{
      matte.onBeforeCompile(shader);
      shader.uniforms.outdoor=climate;
      const vary='varying vec3 zincWorld; varying float roofSlope;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n zincWorld=(modelMatrix*vec4(position,1.)).xyz;roofSlope=abs(normal.y);');
      shader.fragmentShader=vary+'uniform vec4 outdoor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=zincWorld.xz;
        vec2 sheet=floor(p*vec2(1.76,1.64));
        float fleck=fract(52.982*fract(dot(sheet,vec2(.06711,.00583))));
        float weather=.029*sin(dot(p,vec2(3.652,.346))+sin(p.y*3.1))+.021*cos(p.y*9.3+sin(p.x*1.41));
        diffuseColor.rgb*=.969+weather+.073*(fleck-.5);
        float exposed=smoothstep(.62,.95,roofSlope);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-outdoor.x*.17*exposed),vec3(.84,.9,.946)+weather,exposed*outdoor.y*(.8+.16*fleck));
      `).replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          float haze=.817*(1.-exp(-.00118*vFogDepth));
          haze=1.-(1.-haze)*exp(-vFogDepth*(.00068*outdoor.w+.024*outdoor.z*outdoor.z));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.823,.907,.994),haze);
        #endif`);
    };
    return m;
  }
  const cache=new WeakMap();
  const dark=0x241c18, trim=0x716358, tin=0x8fa9b6, jade=0x064d37, claret=0x481f17, red=0xb4452c;
  const shade=(c,f)=>Math.min(255,(c>>16)*f)<<16|Math.min(255,((c>>8)&255)*f)<<8|Math.min(255,(c&255)*f);
  const mix=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t);
  const length=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  const rise=(a,y)=>[a[0],a[1]+y,a[2]];
  function mount(T,parent,key,mats,far=false,plant=null,bake=null){
    if(!lots[key])return;
    const batches=new Map(),ox=parent.position.x,oz=parent.position.z;
    if(!far&&!bake&&!cache.has(mats))cache.set(mats,{stone:limestone(mats[1]),metal:metal(mats[0],mats.weatherSurface||{value:new T.Vector4(0,0,0,0)})});
    // Each material is batched once per district. Collision uses the continuous
    // structural shell, never thin ornamental trim or individual seam folds.
    function polygon(kind,c,points,span=null,up=false){
      if(far&&kind>=10)return;
      const id=far?0:kind;
      if(!batches.has(id))batches.set(id,{p:[],c:[],n:[],i:[],s:[]});
      const b=batches.get(id),k=b.p.length/3,[a,d,e]=points;
      const u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2],x=e[0]-a[0],y=e[1]-a[1],z=e[2]-a[2];
      const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x,l=Math.hypot(nx,ny,nz);
      if(l<.0000001)return;
      const flip=up&&ny<0,inv=(flip?-1:1)/l;
      for(let j=0;j<points.length;j++){
        const p=points[j];b.p.push(p[0]-ox,p[1],p[2]-oz);
        b.c.push(c>>16,(c>>8)&255,c&255);b.n.push(nx*inv,ny*inv,nz*inv);
        if(id%10===1||id%10===5){
          if(span){
            const s=j===1||j===2?span[0]:0,h=j>1?span[1]:0;
            b.s.push(s,span[0]-s,h,span[1]-h);
          }else b.s.push(0,0,0,0);
        }
        if(j>=2)b.i.push(k,k+j-(flip?0:1),k+j-(flip?1:0));
      }
    }
    function stick(a,b,w,c,kind=10,h=w){
      if(far&&kind>=10)return;
      const u=b[0]-a[0],v=b[2]-a[2],dy=b[1]-a[1],d=Math.hypot(u,v);
      if(!d&&!dy)return;
      const X=d?u/d:1,Z=d?v/d:0;
      const p=(o,i,j)=>[o[0]+Z*w*i+(d?0:X*h*j),o[1]+(d?h*j:0),o[2]-X*w*i+(d?0:Z*h*j)];
      const ends=[a,b].map(o=>[p(o,-.5,-.5),p(o,.5,-.5),p(o,.5,.5),p(o,-.5,.5)]);
      const [l,r]=ends;
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        polygon(kind,shade(c,[.67,.93,1.08,.86][j]),[l[j],l[k],r[k],r[j]],null,d>0&&j===2);
      }
      polygon(kind,c,l,null,true);polygon(kind,c,r.reverse(),null,true);
    }
    function face(a,b){
      const L=length(a,b),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
      const at=(s,y,o=0)=>[a[0]+dx*s-dz*o,y,a[1]+dz*s+dx*o];
      function panel(s,y,w,h,o,c,kind=10){
        polygon(kind,c,[at(s-w/2,y,o),at(s+w/2,y,o),at(s+w/2,y+h,o),at(s-w/2,y+h,o)],[w,h]);
      }
      function ledge(s,y,w,h,o,c,kind=10){
        stick(at(s-w/2,y,o*.5),at(s+w/2,y,o*.5),o,c,kind,h);
      }
      function opening(s,y,w=1.26,h=1.72,frame=trim,cols=2,rows=2,arch=false){
        if(far)return;
        // Staggered layers of lintel, shadowed reveal, sash and outside grille.
        const side=w/2,cap=arch?w*.5:0,base=h-cap;
        // A real opening in the frame avoids drawing a full pale rectangle
        // behind the glass, which flickers through it at telephoto distances.
        panel(s,y-.056,w+.12,.142,.076,dark);
        panel(s,y,w,.093,.103,frame);
        panel(s,y+base-.091,w,.091,.103,frame);
        for(const sign of [-1,1])panel(s+sign*(side-.047),y+.093,.094,base-.184,.103,frame);
        panel(s,y+.093,w-.188,base-.184,.106,arch?0x151716:0xb6c8ce,arch?10:15);
        for(const sign of [-1,1]){
          const edge=s+sign*(side+.074);
          stick(at(edge,y-.055,.052),at(edge,y+base+.033,.052),.124,0x805f42);
          panel(edge,y,.091,base,.123,0xb59975);
          panel(s+sign*(side-.083),y+.05,.038,base-.096,.131,shade(frame,1.24));
        }
        for(let i=1;i<cols;i++)panel(s+w*(i/cols-.5),y,.052,base,.163,frame);
        for(let i=1;i<rows;i++)panel(s,y+base*(rows===2?.734:i/rows),w,.066,.163,frame);
        if(arch){
          for(let i=0;i<14;i++){
            const q=(j,r,o)=>at(s+Math.cos(Math.PI*j/14)*r,y+base+Math.sin(Math.PI*j/14)*r,o);
            polygon(10,0x151716,[q(0,0,.082),q(i,side,.082),q(i+1,side,.082)]);
            polygon(10,i===7?0xd3aa71:i%2?0xb99055:0xc39960,[q(i+.031,side,.09),q(i+.031,side+.205,.09),q(i+.97,side+.205,.09),q(i+.97,side,.09)]);
          }
        }else{
          ledge(s,y+h+.076,w+.37,.154,.16,0x957458);
          ledge(s,y+h+.164,w+.42,.045,.179,0xc2a17b);
        }
        ledge(s,y-.092,w+.35,.137,.229,0x6c5948);
        ledge(s,y-.015,w+.39,.055,.248,0xb69a78);
      }
      function door(s,y,w=1.3,h=2.42,paint=0x4d3120){
        if(far)return;
        panel(s,y,w+.21,h+.13,.123,0x211c19);
        for(let j=0;j<8;j++)panel(s+w*(j-3.5)/8,y,w/8-.012,h,.183,shade(paint,.91+.026*(j%4)),12);
        for(const a of [.28,h-.25])panel(s,y+a,w-.16,.084,.224,0x211e1b);
        panel(s+.31*w,y+1.05,.155,.043,.245,0xa27d40);
        ledge(s,y+h+.19,w+.49,.19,.23,trim);
        for(let j=0;j<3;j++)ledge(s,y-.116-.166*j,w+.28+j*.18,.19,.34+.313*j,0x736352,3);
      }
      const pipe=(s,y,Y)=>{
        stick(at(s,y,.104),at(s,Y,.104),.11,0x665444);
        for(let h=y+.38;h<Y;h+=1.75)panel(s,h,.183,.058,.17,0x372a21);
      };
      return {L,at,panel,ledge,opening,door,pipe};
    }
    function shell(path,base,course,top,col,plinth=0x6f6051){
      return path.map((p,j)=>{
        const f=face(p,path[(j+1)%path.length]),w=f.L;
        f.panel(w/2,base,w,course-base,0,plinth,3);
        f.panel(w/2,course,w,top-course,0,col,1);
        if(!far){
          f.ledge(w/2,course+.013,w,.13,.087,shade(col,.72));
          f.ledge(w/2,top-.094,w,.187,.119,0x49392b);
          f.panel(w/2,top-.318,w,.069,.014,shade(col,.64));
        }
        return f;
      });
    }
    const rect=(x,z,X,Z)=>[[x,z],[x,Z],[X,Z],[X,z]];
    // Hip roof. Sloping standing seams are clipped at each hip; the lamp and
    // stairwell use the same real folded edge and ridge flashing at smaller scale.
    function hip(x,z,X,Z,y,h,color,alongZ=true,run=.26,warp=p=>p){
      const corners=rect(x,z,X,Z).map(([u,v])=>warp([u,y,v]));
      const cx=(x+X)*.5,cz=(z+Z)*.5;
      const ends=[-1,1].map(s=>[cx+(alongZ?0:s*(X-x)*run*.5),y+h,cz+(alongZ?s*(Z-z)*run*.5:0)]).map(warp);
      const ridge=(alongZ?[0,1,1,0]:[0,0,1,1]).map(i=>ends[i]);
      for(let j=0;j<4;j++){
        const k=(j+1)%4,a=corners[j],b=corners[k],c=ridge[k],d=ridge[j];
        const tint=shade(color,[1,.88,.92,1.02][j]);
        polygon(0,tint,c===d?[a,b,c]:[a,b,c,d],null,true);
        if(far)continue;
        stick(rise(a,-.075),rise(b,-.075),.11,shade(tint,.55),10,.168);
        stick(rise(a,.007),rise(b,.007),.084,shade(tint,1.1),10,.039);
        stick(rise(a,.027),rise(d,.027),.117,shade(tint,.87),10,.063);
        // Underside of the eaves, clear of the visible top skin.
        polygon(10,0x4a3729,[rise(a,-.148),rise(b,-.148),warp([cx,y-.148,cz])]);
        const L=length(a,b),n=Math.round(L/.577);
        const offset=p=>((p[0]-a[0])*(b[0]-a[0])+(p[2]-a[2])*(b[2]-a[2]))/(L*L);
        const l=offset(d),r=offset(c);
        for(let i=1;i<n;i++){
          const t=i/n,tip=t<l?mix(a,d,t/l):t>r?mix(b,c,(1-t)/(1-r)):mix(d,c,(t-l)/(r-l||1));
          const low=mix(a,b,t);
          // One dark fold with a narrow silver edge. No additional colliders.
          const side=mix(a,b,t+.036/L),end=[tip[0]+side[0]-low[0],tip[1],tip[2]+side[2]-low[2]];
          polygon(10,shade(tint,.51),[rise(low,.008),rise(side,.037),rise(end,.037),rise(tip,.008)],null,true);
          polygon(10,shade(tint,1.17),[rise(side,.037),rise(side,.006),rise(end,.006),rise(end,.037)]);
        }
      }
      stick(...ends,.172,shade(color,.76),10,.129);
    }
    function stack(x,z,y,top){
      const a=[x,y,z],b=[x,top,z];
      stick(a,b,.536,0xe4c794,3,.51);
      stick(b,rise(b,.109),.65,dark,10,.61);
      for(const u of [-.18,.18])stick([x+u,top,z],[x+u,top+.307,z],.046,dark);
      stick(rise(b,.294),rise(b,.368),.663,0x151415,10,.691);
    }

    function rubble(f,y,h,count){
      if(far)return;
      const dh=(h-y)/count;
      for(let j=0;j<count;j++){
        let start=0;
        for(let i=0;start<f.L-.04;i++){
          const l=Math.min(f.L-start,.321+.328*(.5+.5*Math.sin(i*141.57+j*39.73)));
          const d=.045+.018*Math.sin(i*47+j*7),b=y+dh*j;
          const tint=[0x574d44,0x736249,0x695a4b,0x82745b,0x635447][Math.floor(2.5+2.47*Math.sin(i*18.46+j*5.87+i*j))];
          polygon(13,tint,[f.at(start+.026,b+.027,d),f.at(start+l-.009,b+.011,d),f.at(start+l-.031,b+dh-.035,d+.013),f.at(start+.014,b+dh-.014,d)]);
          start+=l;
        }
      }
    }
    // 517. Two west windows, a generous blind end, then a splayed stair bay.
    function lantern(){
      const honey=0xd4b782, iron=0x433a32;
      const [front,side,east,north]=shell(rect(-664.48,121.44,-649.48,136.83),88.41,92.61,96.6,honey,0x665242);
      for(const s of [2.76,6.94]){
        front.opening(s,93.84,1.28,1.784,iron,3);
        front.ledge(s,95.711,1.58,.155,.185,0x513823);
        for(let j=-2;j<=2;j++)front.panel(s+j*.205,93.878,.018,1.65,.188,0x302b28);
        front.panel(s,94.554,1.247,.024,.192,0x312727);
      }
      front.pipe(.18,91.81,96.56);front.pipe(14.97,91.64,96.53);
      front.ledge(7.7,92.887,15.38,.047,.079,0x735332);
      rubble(front,91.52,92.553,4);
      for(const s of [1.17,3.19,7.96,11.21,14.55]){
        front.panel(s,92.04,.758,.241,.097,0x352f27);
        front.panel(s+.015,92.056,.629,.166,.119,0x18171a);
      }
      for(const s of [2.03,5.6,9.17])north.opening(s,93.82,1.24,1.827,iron);
      for(const s of [1.84,5.39,12.98]){
        east.opening(s,93.81,1.34,1.82,0x967963);
        east.opening(s,91.19,1.173,1.269,iron);
      }
      east.door(9.34,90.51,1.83,2.59);
      for(const s of [11.8,14.02])side.opening(s,93.73,1.12,1.87,0x957455);
      const bay=shell([[-663.55,136.81],[-661.28,141.1],[-654.52,141.15],[-653.75,136.81]],88.38,89.87,96.34,0xd0a46e);
      for(const y of [90.672,93.863]){
        bay[0].opening(2.576,y,1.25,1.883,0xd0c6b2);
        for(const s of [1.66,5.11])bay[1].opening(s,y,1.36,1.83,0xd4c3a9);
      }
      // The lower hip is tucked under the big roof. Short folds follow the
      // chamfer, rather than projecting a rectangular slab over its corner.
      hip(-663.92,137.131,-653.237,141.632,96.391,1.374,tin,false,.167,
        ([x,y,z])=>[x+(z-137.131)*(.449-.056*(x+663.92)),y,z]);
      hip(-664.93,121.02,-649.04,137.26,96.65,2.52,tin,true,.215);
      const crown=shell(rect(-659.99,126.22,-654.05,132.46),98.15,98.38,99.096,0x47392c);
      for(const f of crown){
        f.panel(f.L/2,98.732,f.L,.332,.044,0x182126);
        for(let s=.16;s<f.L;s+=.715)f.panel(s,98.734,.064,.338,.063,0x857869);
        for(let h=98.848;h<99.09;h+=.121)f.panel(f.L/2,h,f.L,.025,.068,0x484440);
      }
      hip(-660.48,125.79,-653.58,132.93,99.135,1.324,0xa8bdc8,true,.073);
    }
    function stairHouse(){
      const [front,right,back,left]=shell(rect(-723.04,113.06,-708.38,125.48),94.5,99.975,104.481,0xc2915a);
      for(const s of [1.85,5.17])front.opening(s,100.92,1.63,1.965,0xaf9982);
      front.pipe(11.98,99.92,104.459);
      for(const s of [1.153,3.013,4.865,12.71])right.opening(s,101.435,1.055,2.075,0xf5e8d4);
      for(const s of [1.65,5.98,10.56]){
        back.opening(s,100.92,1.37,1.96,0xcec1ae);
        back.opening(s,97.88,1.16,1.58,0x776553);
      }
      back.door(8.24,96.31,1.43);
      for(const s of [3.7,7.5,11.36])left.opening(s,100.86,1.29,2.07);
      const [tower,facing,returnWall]=shell(rect(-717.16,125.36,-713.26,128.166),95.24,97.49,104.296,0xb78147);
      tower.opening(1.594,98.467,.889,5.2,0x574437,2,8);
      facing.opening(1.94,98.88,1.33,4.14,0x634a32,2,6);
      returnWall.door(1.35,98.333,1.478);
      hip(-723.5,112.61,-708,125.88,104.516,3.332,tin,false,.31);
      hip(-719,116.31,-708.25,126.02,104.661,3.281,0x90aebf,true,.13);
      hip(-717.46,124.22,-712.93,128.47,104.339,.891,jade,false,.216);
      stick([-720.67,106.03,119.54],[-720.67,109.121,119.54],.051,0x332922);
      stick([-720.69,109.1,119.48],[-720.685,109.23,119.55],.124,dark);
    }
    function archHouse(){
      const [front,south,east,north]=shell(rect(-610.21,103.918,-594.36,120.22),80.29,83.81,91.43,0xc5934e);
      for(const s of [1.261,4.961,12.379]){
        front.opening(s,86.441,1.292,2.308,0x362a23,2,2,true);
        front.panel(s,83.919,.985,.458,.057,0x352c24);
        front.ledge(s,84.424,1.169,.082,.125,0x82623e);
        for(const off of [-.288,-.099,.099,.288])front.panel(s+off,83.931,.044,.44,.113,0x594836);
      }
      for(const s of [4.723,6.899])front.opening(s,89.379,.671,1.262,0x422e20,1,1,true);
      front.pipe(.4,83.46,91.32);
      front.ledge(8.15,84.827,16.31,.11,.15,0xa47b42);
      for(const side of [south,north,east]){
        for(const s of [2.45,6.156,10.06]){
          side.opening(s,87.27,1.32,2.183,0x533e2b,2,2,true);
          side.opening(s,84.06,1.25,1.672,0x59422c);
        }
        side.pipe(.22,82.17,91.41);
      }
      north.door(12.979,83.27,1.57);
      hip(-610.6,103.55,-594.02,120.598,91.49,2.286,jade,false,.42);
      hip(-610.98,103.434,-603.417,109.864,91.609,1.756,0x085841,true,.375);
      hip(-610.78,107.57,-599.74,120.831,91.71,3.16,0x044b30,true,.03);
      hip(-611.71,113.96,-607.74,120.5,89.046,.81,0x084c32);
      for(const s of [10.68,15.491]){
        stick(front.at(s,86.67,.03),front.at(s,88.918,1.241),.102,0x55371e);
        stick(front.at(s,88.918,.01),front.at(s,88.918,1.46),.118,0x472c16);
      }
    }
    function walnut(){
      const [west,south,east,north]=shell(rect(-591.381,128.14,-576.6,150.24),76.465,82.317,86.84,0x4f3424);
      // The porch takes the rest of the west elevation after the ninth metre.
      for(const s of [1.792,4.46,7.12])west.opening(s,83.337,1.105,1.77,0xe4d5bb);
      for(const s of [1.8,5.3,8.42,11.65,15.5,19.26])east.opening(s,83.53,1.24,1.66,0xc3ae8b);
      for(const side of [south,north]){
        side.pipe(.268,80.29,86.77);
        side.door(8.78,side===north?80.6:79.728,1.388);
        for(const s of [2.18,5.34,12.56])side.opening(s,83.431,1.305,1.834,0xb5a895);
      }
      const wing=shell(rect(-594.22,137.13,-590.943,147.25),77.43,82.426,86.657,0x503121);
      for(const s of [1.85,4.94,8.14])wing[0].opening(s,83.331,.984,1.915,0xf0e3cb);
      wing[0].door(1.86,80.55,1.57,1.825);
      for(const s of [.668,3.05]){
        stick(wing[0].at(s,79.754,.258),wing[0].at(s,82.778,.258),.536,0xc3a785,3);
        wing[0].ledge(s,82.81,.695,.148,.611,0xd9c6ad);
      }
      wing[0].ledge(5.06,82.57,10.14,.193,.224,0x453026);
      hip(-591.85,127.73,-576.2,150.66,86.942,3.928,0x40272a,false,.198);
      hip(-594.69,136.72,-581.36,147.669,86.689,2.816,claret,false,.292);
      hip(-590.231,142.48,-576.08,150.953,87.103,2.32,0x4a2018,false,.706);
      for(const z of [131.968,142.553])stack(-585.71,z,86.39,90.53);
    }
    function coral(){
      const turn=([x,y,z])=>[-593.02+x*.935-z*.355,y,162.164+x*.355+z*.935];
      const path=rect(0,0,16.52,9.27).map(([u,v])=>{const [x,,z]=turn([u,0,v]);return [x,z]});
      const [west,south,east,north]=shell(path,75.38,80.632,89.07,0xcc9254);
      west.opening(2.487,86.277,2.308,1.598,0x312724,3);
      west.pipe(.195,79.56,89.084);west.pipe(west.L-.28,79.49,89.066);
      south.pipe(6.987,78.276,89.037);
      south.ledge(8.26,84.115,16.53,.136,.08,0x965e33);
      for(const s of [1.666,5.26,9.13,12.68]){
        south.opening(s,85.944,1.046,1.947,0xceb799);
        south.opening(s,81.562,1.127,1.605,0x604533);
        north.opening(s,86.007,1.405,1.913,0xbca389);
      }
      east.door(2.46,77.881,1.67);
      east.opening(6.53,85.969,1.366,1.815);
      hip(-.421,-.452,12.198,9.771,89.111,3.283,red,false,.095,turn);
      hip(8.779,-.506,16.924,9.925,89.141,2.375,0xb8321c,false,.265,turn);
    }
    // Terrace walls use sloped courses: their collision tops match the stone
    // caps, and the openings in the front fences stay usable on foot.
    function bank(a,b,h){
      const w=.346,n=Math.ceil(length(a,b)/.72);
      stick(rise(a,h/2-.176),rise(b,h/2-.176),w,0x736352,3,h+.352);
      if(far)return;
      for(let j=0;j<n;j++){
        const p=mix(a,b,j/n),q=mix(a,b,(j+.99)/n);
        stick(rise(p,h+.021),rise(q,h+.021),w+.061,j%3?0x8e775d:0xa0957d,13,.108);
      }
    }
    function fence(a,b,h,space){
      if(far)return;
      const n=Math.ceil(length(a,b)/space);
      for(let i=0;i<=n;i++){
        const p=mix(a,b,i/n);
        stick(rise(p,-.117),rise(p,h+.064*Math.sin(i*5)),.068,0x39291e,2);
      }
      for(const k of [.18,.58,.93])stick(rise(a,h*k),rise(b,h*k),.019,0x3b3229,0);
    }
    function poles(points){
      for(const [i,p] of points.entries()){
        const base=rise(p,-12.217);
        stick(base,p,.153,0x584333,2);
        if(far)continue;
        stick([p[0]-.8,p[1]-.105,p[2]],[p[0]+.8,p[1]-.105,p[2]],.07,dark);
        for(const dx of [-.64,.64]){
          stick([p[0]+dx,p[1],p[2]],[p[0]+dx,p[1]+.147,p[2]],.079,0x393e3e);
          if(!i)continue;
          let prev;
          for(let k=0;k<=9;k++){
            const t=k/9,[x,y,z]=mix(points[i-1],p,t);
            const pt=[x+dx,y+.1-3.94*t*(1-t),z];
            if(prev)stick(prev,pt,.023,0x2e2928);
            prev=pt;
          }
        }
      }
    }
    function courts(){
      if(key==='4_7'){
        bank([-669,91.62,119.16],[-669,91.58,133.89],.462);
        bank([-669,91.58,133.89],[-668,91.25,136.41],.462);
        bank([-669,91.62,119.16],[-663,91.76,116.95],.526);
        fence([-676.3,92.84,120.51],[-676.3,92.8,133.66],1.05,2.32);
        fence([-676.3,92.84,120.51],[-670.4,91.86,119.33],1.05,2.19);
        fence([-676.3,92.8,133.66],[-671.49,92.05,134.67],1.05,2.51);
      }
      if(key!=='5_7')return;
      bank([-657,90.42,146],[-646,88.976,145.41],.81);
      bank([-646,88.976,145.41],[-637,86.693,154.4],.81);
      bank([-637,86.693,154.4],[-627,84.65,155.73],.787);
      fence([-657,91.27,146],[-646,89.8,145.41],.871,2.14);
      poles([[-643,98.85,154.18],[-636.56,96.516,158.94],[-613.67,92.113,154.73]]);
      const outbuilding=shell(rect(-611.33,155.93,-604.53,162.65),79.41,81.69,84.62,0xbe9258);
      outbuilding[1].door(3.33,81.716,1.45,2.131);
      hip(-611.74,155.54,-604.15,163.062,84.68,1.116,tin,true,.12);
      const shed=shell(rect(-631.75,161.91,-622.34,175.53),81.04,84.737,87.358,0xab8859);
      shed[0].door(8.449,84.845,1.814,2.067);
      shed[1].opening(5.38,84.689,1.239,1.305);
      hip(-632.078,161.58,-621.983,175.833,87.446,1.762,tin,true,.196);
      bank([-635,85.84,164.49],[-635,83.75,175.96],1.216);
      bank([-635,83.75,175.96],[-623,81.685,178.127],1.11);
      if(!far){
        for(let j=0;j<10;j++){
          const z=166.33+.891*j;
          stick([-635.36,86.84-j*.16,z],[-634.52,86.775-j*.159,z-.426],.283,j%3?0x6a5843:0x927653,12,.105);
        }
      }
      bank([-611,81.13,169.341],[-599,80.094,169.73],.94);
      fence([-611,82.102,169.341],[-599,81.065,169.73],.92,1.787);
    }
    courts();
    const homes={517:lantern,518:stairHouse,515:archHouse,516:walnut,528:coral};
    for(const [id] of lots[key])homes[id]?.();
    if(nearby?.packets[key]){
      nearby.build(key,far,{face,shell,hip,stick,bank,fence,poles,stack,shade,rise});
      if(!far&&!bake)nearby.lettering(T,parent,key);
      window.KubachiMarsh?.build(T,parent,key,far,{polygon,stick,shade});
    }
    if(!far)window.KubachiBurialPath?.build(key,parent,mats[4],{face,stick,polygon,shade},plant);
    school?.build(key,far,{face,shell,hip,stick,polygon,shade,stack});
    slope?.build(key,far,{face,polygon,shell,hip,stick,bank,fence,poles,stack,shade,mix,rise});
    if(old?.packets[key]){
      old.build(key,far,{face,polygon,stick,shade,mix,rise});
      if(!far){
        if(!bake)cache.get(mats).old??=old.stone(mats[1]);
        old.lanes(parent,mats[4],key,{polygon,shade,stick},plant);
      }
    }
    if(resort?.keys.includes(key)){
      resort.build(key,far,{face,polygon,stick,shade});
      if(!far&&!bake)resort.pave(T,parent,mats[4],key);
    }
    for(const [id,b] of batches){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      geo.setAttribute('color',new T.Uint8BufferAttribute(b.c,3,true));
      if(b.s.length)geo.setAttribute('casing',new T.Float32BufferAttribute(b.s.map(x=>x*12.5),4));
      geo.setIndex(b.i);geo.computeBoundingSphere();
      if(id===17){
        const uv=new Float32Array(b.p.length/3*2);
        for(let i=0;i<uv.length;i+=8)uv.set([0,1,1,1,1,0,0,0],i);
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      if(bake)bake.push([id,geo]);
      else attach(T,parent,key,mats,far,id,geo);
    }
  }
  function restore(T,parent,key,mats,plant,groups,plants){
    if(!lots[key])return;
    if(!cache.has(mats))cache.set(mats,{stone:limestone(mats[1]),metal:metal(mats[0],mats.weatherSurface||{value:new T.Vector4(0,0,0,0)})});
    if(old?.packets[key])cache.get(mats).old??=old.stone(mats[1]);
    if(nearby?.packets[key])nearby.lettering(T,parent,key);
    for(const [id,points] of plants)plant?.(parent,id,points);
    if(resort?.keys.includes(key))resort.pave(T,parent,mats[4],key);
    for(const [id,geo] of groups)attach(T,parent,key,mats,false,id,geo);
  }
  function attach(T,parent,key,mats,far,id,geo){
      const obj=new T.Mesh(geo,far?mats:id===27?mats[27]:id===1?cache.get(mats).stone:id%10===0?cache.get(mats).metal:mats[id%10]);
      if(id===1&&old?.packets[key])obj.material=cache.get(mats).old;
      obj.name=(resort?.keys.includes(key)?'Kubachi Hotel':slope?.packets[key]?'Шамова':'Фонарь')+' · '+key+' / '+id;
      obj.userData.lanternTrim=id>=10;obj.receiveShadow=!far;obj.castShadow=!far&&id<10;
      if(old?.packets[key])obj.name='Старое село · '+key+' / '+id;
      if(id===8||id===9)obj.castShadow=false;
      parent.add(obj);
  }
  return {strip,mount,distant,clear,lots,restore,spans};
})();
