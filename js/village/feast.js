// Tableware for the outdoor wedding. World units are metres. The two tables
// occupy the authored frame, including the fourteen seated guests' settings.
window.KubachiFeast=function(T,group,room,meta){
  if(!room?.index||meta.heads?.length!==133||group.userData.feast)return;
  // Select only part 56 (legs, linen, dishes and their original contents).
  // Validate the bounds and face count before touching the shared courtyard.
  const shades=new Set(('d4a732 8ea59e 708d35 f57f24 5c3e20 b02a1c fff4dd e7cea8 d3c175 e5d6c6 be3a20 '+
    '673a2a 40643e 8b9588 6c2017 40322a 8d6a40 8d572d a56d42 c0914d e2c78b').split(' ').map(a=>parseInt(a,16)));
  const {position:p,color}=room.attributes,c=color.array,tables=new Uint8Array(p.count);
  for(let i=0;i<tables.length;i++){
    if(!shades.has(c[3*i]*65536+c[3*i+1]*256+c[3*i+2]))continue;
    const x=p.getX(i),z=p.getZ(i);
    const across=Math.abs(.898794*x+.438371*z),along=Math.abs(-.438371*x+.898794*z);
    if(across>4.47&&across<5.63&&along<3.42)tables[i]=1;
  }
  const old=room.index.array,remaining=new old.constructor(old.length);
  let n=0;
  for(let i=0;i<old.length;i+=3){
    const a=old[i],b=old[i+1],d=old[i+2],hits=tables[a]+tables[b]+tables[d];
    if(hits===3)continue;
    if(hits)return;
    remaining[n++]=a;remaining[n++]=b;remaining[n++]=d;
  }
  if(old.length-n!==19501*3)return;

  const {sin,cos,PI}=Math,tau=2*PI,H=.814;
  const ceramic=0xf5eee0,gold=0xb4874d,blue=0x335767,steel=0xaaa9a2;
  let seed=33107;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stock=()=>({xyz:[],rgb:[],uv:[],kind:[],indices:[],far:[]});
  const service=stock(),crystal=stock();
  let draw=service;
  // One opaque and one transparent pass for the entire 6.66 m table. UVs
  // follow the clay, pastry or cloth surface, rather than the world axes.
  function sheet(m,w,loop,k,fn){
    const {xyz,rgb,uv,kind,indices}=draw,start=xyz.length/3;
    for(let row=0;row<m;row++)for(let j=0;j<w;j++){
      const s=j/(loop?w:w-1),v=row/(m-1);
      const [x,y,z,col,b=1,u=s,t=v]=fn(s,v,row,j);
      xyz.push(x,y,z);uv.push(u,t);kind.push(k);
      rgb.push(((col>>16)&255)*b/255,((col>>8)&255)*b/255,(col&255)*b/255);
      if(row&&(loop||j+1<w)){
        const a=start+(row-1)*w+j,l=start+(row-1)*w+(j+1)%w;
        indices.push(a,a+w,l,l,a+w,l+w);
        // Preserve the profile, lip and every cloth edge at distance.
        // Only skip alternate longitudes of small round items.
        if(loop&&w>=7){
          if(!(j&1)){
            const next=start+(row-1)*w+(j+2>=w?0:j+2);
            draw.far.push(a,a+w,next,next,a+w,next+w);
          }
        }else draw.far.push(a,a+w,l,l,a+w,l+w);
      }
    }
  }
  function spin(x,y,z,rows,segments,k,base,sx=1,sz=1,lobes=0){
    sheet(rows.length,segments,true,k,(u,v,j)=>{
      const [h,r,b=1,col=base]=rows[j],a=tau*u,w=r*(1+lobes*cos(a*5));
      return [x+w*sx*cos(a),y+h,z+w*sz*sin(a),col,b,a,h];
    });
  }
  function box(x,y,z,dx,dy,dz,col,k=0,turn=0){
    const ax=cos(turn),az=sin(turn);
    const {xyz,rgb,uv,kind,indices}=draw;
    const offsets=[];
    for(let i=0;i<8;i++){
      const X=(i&1?.5:-.5)*dx,Z=(i&4?.5:-.5)*dz;
      offsets.push([x+ax*X-az*Z,y+(i&2?.5:-.5)*dy,z+az*X+ax*Z]);
    }
    for(const q of [[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5]]){
      const start=xyz.length/3;
      for(let i=0;i<4;i++){
        xyz.push(...offsets[q[i]]);uv.push(i===1||i===2?1:0,i>=2?1:0);kind.push(k);
        rgb.push(((col>>16)&255)/255,((col>>8)&255)/255,(col&255)/255);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
      draw.far.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const W=.549,D=3.344;
  // Linen with a stitched hem and irregular box pleats over a timber trestle.
  sheet(4,4,false,1,(u,v)=>[(u-.5)*W*2,H,(v-.5)*D*2,0xe7d5b5,1,u*W*2,v*D*2]);
  for(const side of [-1,1]){
    for(const end of [false,true]){
      const extent=end?W:D;
      sheet(8,end?32:155,false,2,(u,v)=>{
        const s=(u-.5)*extent*2;
        const ripple=(.013*sin(s*27.52)+.007*cos(s*49.8+.4*v)+.004*cos(s*9.954-v))*v;
        const w=(end?D:W)+.036*Math.sin(v*1.34)+ripple;
        const h=H-v*(.302+.006*sin(s*19.12)+.006*cos(s*11.2));
        const t=s*(1+.035*v/extent);
        return [end?t:w*side,h,end?w*side:t,0xe4d3b5,1-.14*v+ripple*2.3,s,v*.302];
      });
    }
    for(const z of [-3,-1,1,3]){
      box(.407*side,.401,z,.082,.802,.077,0x583e30);
      box(.407*side,.139,z,.095,.067,.09,0x493126);
    }
    box(.405*side,.217,0,.044,.069,6.05,0x634934);
  }
  // Profile proceeds from the foot over the glaze and in to the well.
  function plate(x,z,r,c,flute=0){
    const profile=[[0,.41,.53],[.004,.54,.64],[.023,.975,.88],[.029,1,.97],
      [.032,.993,1],[.033,.958,1],[.031,.907,1],[.026,.851,.98],[.009,.657,.82],[.008,.001,.91]];
    spin(x,H,z,profile.map(([h,a,b])=>[h,a*r,b]),r>.15?38:26,3,c,1,1,flute);
  }
  function tea(x,z){
    // Narrow-waisted tea glass, gilded lip and foot on a small saucer.
    spin(x,H,z,[[0,.027,.57],[.006,.064],[.009,.066],[.01,.060],[.005,.042],[.004,.001]],18,3,ceramic);
    const y=H+.006;
    spin(x,y,z,[[0,.028,.59],[.006,.032,.86],[.011,.032]],17,4,gold);
    spin(x,y,z,[[.008,.029,.78],[.023,.034,.83],[.045,.028,.96],
      [.063,.025,1.21],[.079,.029,1.04],[.082,.029,.85],[.082,.001,.79]],18,7,0x9c4415);
    draw=crystal;
    spin(x,y,z,[[.002,.031],[.008,.034],[.024,.037],[.047,.03],
      [.063,.027],[.083,.032],[.101,.035],[.105,.034],[.106,.032]],20,8,0xb8cccd);
    draw=service;
    spin(x,y,z,[[.101,.0354],[.103,.0357],[.105,.034]],19,4,gold);
  }
  function place(side,z){
    const x=side*.318;
    plate(x,z,.122,ceramic);
    // Knife and fork kept clear of the fingertips resting on the table.
    box(x*.927,H+.002,z-side*.168,.158,.004,.076,0x943733,9,.04);
    box(x*.912,H+.006,z-side*.168,.148,.003,.068,0xae4839,9,-.011);
    const u=side*.314,q=z-side*.168;
    box(u,H+.011,q,.102,.006,.011,steel,4);
    box(u-side*.058,H+.012,q,.022,.004,.018,steel,4);
    for(let j=0;j<4;j++)box(u-side*.081,H+.013,q+.005*(j-1.5),.028,.003,.0024,steel,4);
    box(u,H+.006,z+side*.162,.096,.009,.015,0x665042,4);
    box(u-side*.08,H+.006,z+side*.162,.078,.004,.014,steel,4);
    tea(side*.234,z+side*.271);
  }
  function fruit(x,y,z,r,col,kind){
    const shape=[[-.89,.14,.57],[-.74,.639,.78],[-.327,.923,.94],[.16,1,1.013],
      [.673,.86,1.076],[.906,.501,1.1],[.823,.151,.87],[.782,.008,.67]];
    spin(x,y,z,shape.map(([h,w,b])=>[h*r,w*r,b]),12,5,col,1,kind?.953:1.049,.035);
    if(kind){
      box(x,y+r*.966,z,.004,r*.34,.004,0x503723);
      const a=random()*tau;
      sheet(5,3,false,5,(u,v)=>{
        const side=sin(v*PI)*r*.68*(u-.5),w=v*r*1.04;
        return [x+w*cos(a)-side*sin(a),y+r*(1.06+.143*sin(v*PI)+.1*v)-.007*Math.abs(u-.5),
          z+w*sin(a)+side*cos(a),0x4f772f,.86+.35*u];
      });
    }
  }
  function fruitBowl(z){
    plate(0,z,.157,0xe8dfcd,.021);
    const a=tau*random(),palette=[0xb5332a,0xd18318,0x96ae42,0xd35021,0x859431,0xe19e29,0xb0241f];
    for(let i=0;i<7;i++){
      const t=a+i*tau/7;
      fruit(.094*cos(t),H+.061,z+.094*sin(t),.04+random()*.004,palette[i],i%3!==1);
    }
    fruit(0,H+.061,z,.046,0x8eab42,1);
    fruit(.025,H+.129,z-.043,.042,0xb32e1c,1);
    fruit(.025,H+.135,z+.037,.042,0xe98222,0);
    // Small bunch of grapes filling the opposite side of the dish.
    for(let j=0;j<18;j++){
      const t=j*2.4,r=.035+.005*sin(4.11*j);
      spin(-.057+r*cos(t),H+.104+j*.004,z+r*sin(t),
        [[-.016,.003,.49],[-.008,.015,.8],[.006,.016],[.016,.004,1.21]],7,5,0x653f50);
    }
  }
  function pastry(z,variant){
    plate(0,z,.157,0xf0e6d1,.012);
    for(let i=0;i<9;i++){
      const a=i*tau/8+.32,b=i===8?0:.1;
      const x=cos(a)*b,Z=z+sin(a)*b,h=H+.016+(i===8?.002:0);
      // Hand-cut honey diamonds topped with a ridged walnut half.
      spin(x,h,Z,[[0,.034,.69],[.005,.038,.86],[.022,.036,1.05],[.025,.034,.89],[.027,.001,1.12]],
        4,6,variant?0xc88335:0xe1a057,.978,1.283);
      spin(x,h+.029,Z,[[-.005,.008,.75],[.001,.011,.98],[.007,.008,1.17],[.008,.001]],10,6,0x895632,.787,1.19,.16);
    }
  }
  function carafe(x,z,col){
    const rings=[[0,.031,.61],[.008,.042,.79],[.019,.044],[.094,.044],[.163,.043],
      [.18,.042],[.19,.038],[.208,.024],[.216,.017],[.264,.017],[.267,.019],[.274,.019]];
    spin(x,H,z,rings,22,7,col);
    spin(x,H,z,[[.046,.0444],[.05,.0446],[.121,.0446],[.126,.0444]],22,10,0xeee4c4);
    spin(x,H,z,[[.228,.0179],[.237,.0179]],19,4,gold);
    spin(x,H,z,[[.261,.019,.7],[.275,.02],[.282,.019],[.282,.0001]],17,4,col===0x33675c?0x568d80:0xb95736);
  }
  for(let j=-3;j<=3;j++){
    const z=j*.941;
    place(1,z);place(-1,z);
    if(j%2)pastry(z,j>0);else fruitBowl(z);
    if(j<3){
      const q=z+.468;
      carafe(.057,q-.066,j%2?0x33675c:0x8b3022);
      carafe(-.077,q+.072,j%2?0x74271c:0x356355);
      for(const side of [-1,1]){
        const x=side*.298;
        plate(x,q,.113,0xe8ebda);
        for(let k=0;k<3;k++){
          spin(x,H+.016+k*.022,q,[[0,.063,.74],[.008,.089],[.017,.086,1.06],[.022,.061,1.09],[.023,.002,.97]],
            18,6,0xd4a263,.916,1.015,.024);
        }
      }
    }
  }
  function glaze(clear){
    const mat=new T.MeshPhongMaterial({
      vertexColors:true,side:T.DoubleSide,transparent:clear,depthWrite:!clear,
      shininess:72,specular:0x222222
    });
    mat.customProgramCacheKey=()=>clear?'banquet-crystal':'banquet-clay';
    mat.forceSinglePass=true;
    mat.onBeforeCompile=s=>{
      const data='varying vec3 place; varying vec3 pottery;\n';
      s.vertexShader='attribute float recipe; '+data+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nplace=position;pottery=vec3(uv,recipe);');
      s.fragmentShader=data+`
        float freckle(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00583))));}
        float motif(vec2 p,float scale){
          vec2 a=abs(fract(p*scale)-.5);
          return abs(a.x+a.y-.341);
        }
      `+s.fragmentShader.replace('#include <lights_phong_fragment>',`
        #include <lights_phong_fragment>
        float id=floor(pottery.z+.5);
        vec2 st=pottery.xy;
        vec3 eye=normalize(vViewPosition);
        float fres=pow(1.-clamp(abs(dot(eye,normal)),.0,1.),3.);
        float spec=.044;
        vec2 local=place.xz+vec2(-.714,.309)*place.y;
        float pixel=max(length(dFdx(local)),length(dFdy(local)));
        float fine=1.-smoothstep(.0012,.011,pixel);
        float grain=freckle(floor(local*467.));
        vec3 body=material.diffuseColor;
        vec3 rust=vec3(.553,.202,.113);
        vec3 gilt=vec3(.806,.603,.313);
        vec3 lacquer=vec3(.123,.317,.374);
        if(id==1.||id==2.){
          // Repeating medallions and vine borders, draped around the edge.
          float distanceToEdge=id==1.?min(.549-abs(place.x),3.344-abs(place.z)):.302-st.y;
          float fringe=id==1.?1.-smoothstep(.04,.087,distanceToEdge):1.;
          float narrow=abs(distanceToEdge-.023);
          float thick=abs(distanceToEdge-.053);
          float line=1.-smoothstep(.001,.003,abs(narrow-.005));
          vec2 sew=st*vec2(.874,1.);
          float ornament=motif(sew,11.7);
          float heart=length(fract(sew*11.7)-.5);
          float pattern=(1.-smoothstep(.016,.052,ornament))*.67;
          float inset=1.-smoothstep(.094,.136,heart);
          body=mix(body,gilt,pattern*.41+.43*line);
          body=mix(body,rust,clamp((inset*.81+pattern*.8)*(.29+.71*fringe)+line*.46,.0,.88));
          body*=.954+.057*grain*fine+.025*sin(st.y*542.)*fine;
          if(id==1.){
            // Soft occlusion beneath each foot, saucer, plate and bottle.
            float z=mod(place.z+.4705,.941)-.4705;
            float e=.4705-abs(z);
            float x=abs(place.x);
            float r=min(length(vec2(x-.318,z))-.126,length(vec2(x-.298,e))-.119);
            r=min(r,length(vec2(x,z))-.161);
            r=min(r,length(vec2(x-.234,z-sign(place.x)*.271))-.066);
            r=min(r,length(vec2(x-.067,e-.070))-.049);
            float shade=1.-smoothstep(-.057,.038,r);
            body*=1.-shade*.47;
          }else{
            body*=.917+.05*cos(st.x*22.);
          }
        }else if(id==3.){
          float h=pottery.y;
          float rim=smoothstep(.029,.032,h);
          float dots=1.-smoothstep(.27,.65,abs(sin(st.x*17.)));
          body=mix(body,lacquer,rim*(.84-.58*dots));
          body=mix(body,gilt,1.-smoothstep(.0005,.0016,abs(h-.025)));
          body*=.921+.101*rim;
          spec=.276;
        }else if(id==4.){
          // Table silver reflects the linen and blue daylight.
          vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          vec3 ambient=mix(vec3(.227,.161,.095),vec3(.702,.844,.913),smoothstep(-.13,.45,reflected.y));
          body=body*(.37+.731*ambient);
          spec=.483;
        }else if(id==5.){
          float bloom=sin(local.x*114.+sin(local.y*83.))*sin(local.y*67.);
          body*=.917+.097*grain*fine+.093*bloom;
          body.r+=.022*(bloom+.71);
          spec=.108;
        }else if(id==6.){
          float blister=sin(local.y*156.+sin(local.x*141.))*cos(local.x*188.+sin(local.y*173.));
          float brown=smoothstep(.37,.86,blister+grain*.169);
          float crumbs=.94+.084*(grain-.42)*fine;
          body*=mix(vec3(crumbs),vec3(.672,.446,.252),brown*.94);
          body*=.907+.082*sin(place.y*1101.)*fine;
          spec=.077;
        }else if(id==7.){
          body*=.788+.486*fres+.127*sin(st.x*5.);
          spec=.325;
        }else if(id==8.){
          body=mix(vec3(.316,.49,.537),vec3(.941,.968,.979),fres);
          diffuseColor.a=.21+.75*fres;
          spec=.82;
        }else if(id==9.){
          float seam=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
          body=mix(body,gilt,1.-smoothstep(.011,.032,abs(seam-.072)));
        }else if(id==10.){
          float edge=min(abs(st.y-.053),abs(st.y-.119));
          float ink=1.-smoothstep(.001,.002,edge);
          float medallion=length(vec2((fract(st.x*.31831+.5)-.5)*.057,st.y-.087));
          body=mix(body,lacquer,ink+1.-smoothstep(.014,.016,medallion));
          body=mix(body,gilt,1.-smoothstep(.0006,.00175,abs(medallion-.013)));
          vec2 peak=vec2((fract(st.x*.31831+.5)-.5)*.057,st.y-.087);
          float mountain=min(abs(peak.x-.003)*1.46,abs(peak.x+.004)+.003)+peak.y;
          if(medallion<.012&&mountain<.006&&peak.y>-.006)body=mix(gilt,vec3(.958,.937,.819),smoothstep(.001,.003,mountain));
          float line=abs(abs(peak.y)-.022);
          if(line<.005&&abs(peak.x)<.015)body*=.57+.36*abs(sin(line*1906.));
          body*=.81+.167*abs(cos(st.x*2.));
        }
        material.diffuseColor=body;
        material.specularColor=vec3(spec);
        `).replace('#include <output_fragment>',`
        if(id==4.||id==7.||id==8.)outgoingLight+=vec3(.165,.179,.186)*fres;
        #include <output_fragment>`);
    };
    return mat;
  }
  const additions=[];
  for(const [data,clear] of [[service,false],[crystal,true]]){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(data.xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(data.rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
    geo.setAttribute('recipe',new T.Float32BufferAttribute(data.kind,1));
    geo.setIndex(data.indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const finish=glaze(clear),far=new T.BufferGeometry();
    for(const key in geo.attributes)far.setAttribute(key,geo.attributes[key]);
    far.setIndex(data.far);far.boundingSphere=geo.boundingSphere;
    for(const side of [-1,1]){
      const table=new T.LOD();
      const near=new T.Mesh(geo,finish),distant=new T.Mesh(far,finish);
      near.receiveShadow=!clear;
      table.addLevel(near,0);table.addLevel(distant,14);
      distant.visible=false;
      table.name=clear?'Tea glasses':'Wedding table';
      table.position.set(-.898794*side*5.046,0,-.438371*side*5.046);
      table.rotation.y=(side===1?154:-26)*PI/180;
      table.receiveShadow=!clear;
      additions.push(table);
    }
  }
  room.setIndex(new T.BufferAttribute(remaining.slice(0,n),1));
  // Place a soft contact directly under each resting hand. Clip the fan
  // against the edge of the table. Hands on knees have no linen shadow.
  if(group.userData.tableHands?.length){
    const pt=[],rgba=[],triangles=[];
    const rings=[[.004,.402],[.527,.318],[.817,.102],[1,0]];
    for(const {guest,arm} of group.userData.tableHands){
      const start=pt.length/3,N=18,cs=cos(arm.turn),sn=sin(arm.turn);
      for(let j=0;j<rings.length;j++){
        const [r,opacity]=rings[j];
        for(let i=0;i<N;i++){
          const t=-tau*i/N,s=.088+.113*r*cos(t),d=.067*r*sin(t);
          const x=Math.max(.447,arm.x+s*cs+d*sn),z=arm.z-s*sn+d*cs;
          pt.push(guest.x+x*guest.u-z*guest.v,H+.00017,guest.z+x*guest.v+z*guest.u);
          rgba.push(.174,.106,.057,opacity);
          if(j){
            const u=start+N*(j-1)+i,v=start+N*(j-1)+(i+1)%N;
            triangles.push(u,u+N,v,v,u+N,v+N);
          }
        }
      }
    }
    const shadow=new T.BufferGeometry();
    shadow.setAttribute('position',new T.Float32BufferAttribute(pt,3));
    shadow.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
    shadow.setIndex(triangles);
    const contact=new T.Mesh(shadow,new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true}));
    contact.name='Hands on linen';additions.push(contact);
  }
  group.add(...additions);
  group.userData.feast=true;
};
