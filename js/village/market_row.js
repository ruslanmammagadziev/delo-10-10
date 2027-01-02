// «В горах» and the open pharmacy, looking at the wedding stage.
// x runs along the brick frontage, z out into the square, y up.
// Origin = the corner between the high building and the one-storey wing.
// A slight setback tracks roads 113/114. Keep both lanes clear at the bend.
window.KubachiMarketRow=(()=>{
  const a=Math.cos(26*Math.PI/180),b=Math.sin(26*Math.PI/180);
  const tilt=.154,c=Math.cos(tilt),s=Math.sin(tilt);
  const X=-6+27.52*a-5.253*b,Z=-1+27.52*b+5.253*a,Y=.464;
  const C=c*a+s*b,S=c*b-s*a;
  // Metres away from the downhill lane, perpendicular to parcel 18.
  // Local -z points to the driver's left when leaving the bazaar.
  const setback=1.6;
  function registerFootprint(atlas){
    for(const point of atlas.buildings[18]){
      point[0]+=S*setback;point[1]-=C*setback;
    }
  }
  const world=(x,y,z)=>[X+C*x-S*z,Y+y,Z+S*x+C*z];
  const local=(x,z)=>[C*(x-X)+S*(z-Z),C*(z-Z)-S*(x-X)];
  const left=-7.42,right=7.55,landing=2.37,entry=-1.372;
  const within=(x,z)=>x> -9&&x<44&&z> -6&&z<35;
  function clear(x,z){
    if(!within(x,z))return false;
    const [u,d]=local(x,z);
    return u>7.7&&u<24.8&&d> -1.08-setback&&d<3.1||
      u>left-.36&&u<right+.32&&d> -10.38&&d<(u<1?1.86:1.04)||
      u> -14.6&&u<10&&d>1.47&&d<14.74;
  }
  function place(p){
    if(p.inside||p.car>=0||p.ride||!within(p.x,p.z))return;
    const [x,z]=local(p.x,p.z),y=p.footY-Y;
    if(z<.13&&z> -4.92){
      if(x>left&&x<0&&y>=landing-.09&&y<landing+1.54)return 'cafe';
      if(x>4.33&&x<7.16&&y>-.2&&y<1.46)return 'pharmacy';
    }
  }
  // The bridge and all three shops originally shared a single indexed
  // packet. Crop the end bay, including the lettering, sill and roof. The
  // retained continuous wall and ridge end *inside* the new party wall.
  function crop(geo,shift=0){
    const p=geo.attributes.position,I=geo.index.array,cut=new Uint8Array(p.count),keep=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)-7.5,z=p.getZ(i)+24.3;
      if(b*x-a*z< -10)continue;
      const excess=a*x+b*z+shift-20.27;
      if(excess>0){
        cut[i]=1;
        p.setX(i,p.getX(i)-a*excess);p.setZ(i,p.getZ(i)-b*excess);
      }
    }
    for(let j=0;j<I.length;j+=3){
      if(cut[I[j]]&&cut[I[j+1]]&&cut[I[j+2]])continue;
      keep.push(I[j],I[j+1],I[j+2]);
    }
    geo.setIndex(keep);p.needsUpdate=true;geo.computeBoundingSphere();
  }
  function prepare(g,ground){
    const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
    for(const o of g.children){
      const geo=o.geometry,p=geo.attributes.position;
      if(o.material===ground){
        const color=geo.attributes.color;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i)+g.position.x,z=p.getZ(i)+g.position.z;
          if(!within(x,z))continue;
          const [u,d]=local(x,z);
          const f=ease((u-left+2.7)/2.7)*ease((11.6-u)/3.7)*ease((d+5.8)/4.3)*ease((6.83-d)/4.99);
          const yard=ease((u+17)/3)*ease((13-u)/4)*ease((d+1)/2)*ease((17.4-d)/3);
          if(!f&&!yard)continue;
          const y=p.getY(i);
          p.setY(i,y+(.355-.01*Math.max(0,u)-y)*f);
          for(let k=0;k<3;k++){
            const l=i*3+k;
            color.array[l]+=([159,129,93][k]-color.array[l])*Math.max(f,yard);
          }
        }
        geo.computeBoundingSphere();continue;
      }
      // Parcel 18's cellar, garage doors and pipes are baked into d7_7.
      // Move their complete footprint before the shared collision grid is
      // built. Leave the ground, adjoining pharmacy and opposite steps alone.
      let moved=false;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)+g.position.x,z=p.getZ(i)+g.position.z;
        if(!within(x,z))continue;
        const [u,v]=local(x,z);
        if(u>7.6&&u<24.94&&v> -10.16&&v<-.6){
          p.setX(i,p.getX(i)+S*setback);
          p.setZ(i,p.getZ(i)-C*setback);
          moved=true;
        }
      }
      if(moved){p.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere()}
      // Remove the old downpipe and orphaned window behind the counter.
      const I=geo.index.array,keep=[];
      for(let j=0;j<I.length;j+=3){
        const x=p.getX(I[j])+g.position.x,z=p.getZ(I[j])+g.position.z;
        if(within(x,z)){
          const u=a*(x+6)+b*(z+1),d=a*(z+1)-b*(x+6)-6.233;
          if(u>27&&u<31&&d> -5.3&&d<.45)continue;
        }
        keep.push(I[j],I[j+1],I[j+2]);
      }
      if(keep.length!==I.length)geo.setIndex(keep);
    }
  }

  // A painted miniature of the stepped village on the left. The in-game
  // board carries no real phone numbers or scannable booking code.
  function board(T,menu){
    const el=document.createElement('canvas');el.width=1024;el.height=464;
    const ctx=el.getContext('2d');
    const fill=(x,y,w,h,t)=>{ctx.fillStyle=t;ctx.fillRect(x,y,w,h)};
    const grad=ctx.createLinearGradient(0,0,900,400);
    grad.addColorStop(0,'#91d5f8');grad.addColorStop(.33,'#2294b5');
    grad.addColorStop(.63,'#008974');grad.addColorStop(1,'#026755');
    fill(0,0,1024,464,grad);
    let r=712;
    const rand=()=>((r=Math.imul(r,1664525)+1013904223>>>0)/4294967296);
    for(let j=0;j<90;j++){
      const x=rand()*396,y=50+x*.59+rand()*233;
      fill(x-18,y,57,164,['#363b37','#395043','#193835','#445354'][j%4]);
    }
    for(let j=0;j<10;j++)for(let i=0;i<6;i++){
      const x=(j-1)*31+rand()*24,y=43+j*20+i*41+rand()*22,w=39+rand()*41,h=27+rand()*28;
      fill(x,y,w,h,['#9e9c8d','#ebebe8','#717977','#c7b28e','#8d9496'][(j+i)%5]);
      fill(x+1,y+3,w*.31,h-2,'#44505a');fill(x-3,y-3,w+5,7,'#e1e4dc');
      for(let k=0;k<3;k++)fill(x+w*(.38+.2*k),y+9,6,12,'#233342');
    }
    for(let i=0;i<8900;i++){
      const x=rand()*1024,y=rand()*464;
      fill(x,y,rand()*8,rand()*3,i%2?'#ffffff1d':'#13120d14');
    }
    for(let i=0;i<210;i++){
      const x=rand()*311,y=65+x*.61+rand()*251;
      fill(x,y,21,11,'#232a2e65');fill(x-2,y-2,24,3,'#ecddcd9c');
      for(let j=0;j<3;j++)fill(x+j*7+1,y+1,4,8,'#1c2435a0');
    }
    ctx.lineWidth=3;ctx.strokeStyle='#99e7cf';
    for(let j=0;j<8;j++){
      ctx.beginPath();
      for(let t=0;t<10;t+=.11)ctx.lineTo(1001+Math.cos(t)*(25-2.28*t),34+56*j+Math.sin(t)*(25-2.28*t));
      ctx.stroke();
      ctx.beginPath();ctx.arc(994,28+56*j,4.7,0,Math.PI*2);ctx.stroke();
      for(const k of [-1,1]){
        ctx.beginPath();ctx.moveTo(1018,56*j+6);ctx.quadraticCurveTo(992,56*j-2,969,56*j+(k>0?22:-16));ctx.stroke();
      }
    }
    // A small woven rosette takes the place of the booking code.
    fill(121,322,90,90,'#fff9eede');
    for(let i=-6;i<7;i++)for(let j=-6;j<7;j++){
      if((Math.abs(i)+Math.abs(j))%3===0)fill(164+6*i,365+6*j,4,4,'#9b615b');
    }
    function text(t,x,y,size,color,stroke,w,serif=false){
      ctx.font='900 '+size+'px '+(serif?'Georgia, serif':'Arial, sans-serif');
      ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=stroke;
      ctx.strokeStyle=stroke>=7?'#12150e':'#fffcf4';ctx.strokeText(t,x,y,w);
      ctx.fillStyle=color;ctx.fillText(t,x,y,w);
    }
    fill(4,232,302,78,'#fdfaf2db');
    text('ОРГАНИЗАТОР ТУРОВ',155,264,24,'#7c1828',2,283);
    text('ПО КУБАЧИ',155,296,27,'#151826',2,270);
    text('КАФЕ',655,138,150,'#fffdf3',12,427,true);
    text('“В ГОРАХ”',642,287,145,'#ffde04',11,665,true);
    text('ЕДА В ЗАВЕДЕНИИ / ЕДА НА ВЫНОС',660,355,36,'#aa0f28',6,643);
    text('КУБАЧИ   •   БАЗАРНАЯ ПЛОЩАДЬ',650,425,42,'#fffefd',7,560);
    if(menu){
      fill(0,0,1024,464,'#1a302c');
      ctx.strokeStyle='#dac59d';ctx.lineWidth=3;ctx.strokeRect(14,14,996,436);
      ctx.font='italic bold 75px Georgia';ctx.fillStyle='#ffdda6';ctx.fillText('В горах',512,108);
      ctx.font='53px Georgia';ctx.textAlign='left';ctx.fillStyle='#fff4db';
      for(const [i,t] of ['Горный чай','Курага','Мёд'].entries()){
        ctx.fillText(t,112,208+82*i);
        ctx.fillText(['65','90','125'][i],771,208+82*i);
        ctx.fillText('· · · · · ·',526,208+82*i);
      }
    }
    const map=new T.CanvasTexture(el);map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map});
  }
  // Local coordinates keep the joints aligned above openings. Band-limit
  // mortar and weathering before they become subpixel on a phone.
  function finish(T,grain,dusk){
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    m.customProgramCacheKey=()=>'bazaar-row-1';
    m.onBeforeCompile=shader=>{
      shader.uniforms.sand=grain;shader.uniforms.dusk=dusk;
      const vars='varying vec3 rowP; varying float coating;\n';
      shader.vertexShader=vars+'attribute vec3 rowPoint; attribute float finish;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n rowP=rowPoint;coating=finish;');
      shader.fragmentShader=vars+'uniform sampler2D sand; uniform float dusk;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=rowP;
        vec2 st=vec2(p.x+p.z,p.y);
        if(coating<.5)st.y+=.738*p.z-.473*p.x;
        vec3 a=texture2D(sand,st*.34).rgb-.5;
        vec3 b=texture2D(sand,st*1.783).rgb-.5;
        if(coating>.5&&coating<2.5){
          bool brick=coating<1.5;
          vec2 uv=st+(a.rb+b.gb)*.004;
          vec2 size=brick?vec2(.26,.1):vec2(.415,.192);
          vec2 id=uv/size;
          vec2 fw=max(fwidth(uv),vec2(.0001));
          id.x+=.5*mod(floor(id.y),2.);
          vec2 cell=floor(id);
          float seed=fract(52.982*fract(dot(cell,vec2(.06711,.00583))));
          vec2 gap=(.5-abs(fract(id)-.5))*size;
          float width=brick?.0037:.005;
          vec2 mask=smoothstep(width-.54*fw,width+.54*fw,gap);
          float face=mix(.925,mask.x*mask.y,1.-smoothstep(.017,.073,max(fw.x,fw.y)));
          float chalk=max(.0,b.g+a.r-.171)*.209;
          float tone=.884+.216*seed+.24*b.r+.26*a.b;
          float edge=(1.-smoothstep(.003,.008+fw.y,gap.y))*(.5-fract(id.y));
          vec3 tile=diffuseColor.rgb*(tone-.4*edge)+vec3(chalk);
          float foot=1.-smoothstep(.04,.77,p.y+.5*a.g);
          if(brick)tile=mix(tile,vec3(.385,.283,.174)*tone,.65*foot);
          diffuseColor.rgb=mix(tile*vec3(.31,.38,.43),tile,face);
          if(p.x<0.&&p.z>=-.05&&p.y>3.){
            diffuseColor.rgb*=1.-.23*smoothstep(3.,4.18,p.y)*(1.-smoothstep(5.88,6.12,p.y));
          }
        }else if(coating>2.5&&coating<3.5){
          float curtain=.5+.46*sin(st.x*40.+a.g*.36);
          vec3 glass=diffuseColor.rgb*(.85+.22*curtain+.15*a.r);
          vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          vec2 uv=vec2(p.x-1.6*dot(eye.xz,vec2(.9554,.2953)),p.y-1.8*eye.y);
          float drift=.012*sin(6.7*uv.x)+.008*cos(9.*uv.y);
          float roof=1.-smoothstep(-.018,.018,uv.y-4.483+.24*(uv.x+4.)+drift);
          float mast=1.-smoothstep(.021,.055,abs(uv.x+3.546+.048*(uv.y-4.)+drift));
          float loopWire=uv.y-4.852-.159*pow(abs(uv.x+3.7),2.)+drift;
          float cable=1.-smoothstep(.001,.009+fwidth(uv.y),min(abs(loopWire),abs(loopWire+.04)));
          float cloth=1.-smoothstep(.174,.236,abs(p.x+4.083));
          glass+=vec3(.039,.071,.104)*(1.-roof);
          glass*=1.-.56*max(max(cable,cloth),mast);
          glass+=.015*curtain;
          diffuseColor.rgb=glass;
          totalEmissiveRadiance+=vec3(.54,.312,.126)*dusk*(.65+.28*curtain);
        }else if(coating>3.5&&coating<4.5){
          totalEmissiveRadiance+=diffuseColor.rgb*(.35+1.05*dusk);
        }else{
          diffuseColor.rgb*=.978+.24*a.g+.18*b.r;
        }
      `).replace('#include <output_fragment>',`
        if(coating<2.5&&p.z>=-.05&&p.y<6.485&&p.x<7.7){
          float lit=clamp(dot(reflectedLight.directDiffuse,vec3(1.7))/max(.05,dot(diffuseColor.rgb,vec3(1.))),0.,1.);
          outgoingLight*=mix(.61,1.16,smoothstep(.015,.47,lit));
        }
        #include <output_fragment>
      `);
    };
    return m;
  }

  function install(T,parent,grain,dusk,herbarium){
    crop(parent.children[0].geometry);
    const brick=0xd46639,cream=0xffebc7,chalk=0xfffdfa,black=0x221f1c,rust=0x755141,
      iron=0x56473f,glass=0x293d4a,ash=0x544e49,tin=0x9badaf;
    const batches=new Map(),paint=finish(T,grain,dusk);
    const hinge=[entry+.523,landing,-.043];
    let seed=74511;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const shade=(col,k)=>Math.min(255,(col>>16)*k)<<16|Math.min(255,(col>>8&255)*k)<<8|Math.min(255,(col&255)*k);
    // Structure is indexed together with the original square. The decorative
    // batch cannot obstruct a step, catch a player on a knob or cut a camera.
    let recess=0;
    function face(q,col,coat=0,kind='trim'){
      if(!batches.has(kind))batches.set(kind,{p:[],uv:[],rgb:[],local:[],coats:[],i:[]});
      const m=batches.get(kind),off=m.p.length/3;
      for(let j=0;j<q.length;j++){
        const [x,y,z]=q[j],[u,h,d]=world(x,y,z-recess);
        if(kind==='leaf')m.p.push(x-hinge[0],y-hinge[1],z-hinge[2]);
        else m.p.push(u-parent.position.x,h-parent.position.y,d-parent.position.z);
        m.local.push(x,y,z);m.rgb.push(col>>16,col>>8&255,col&255);m.coats.push(coat);
        if(kind==='sign'||kind==='menu')m.uv.push(j===0||j===3?0:1,j<2?0:1);
        if(j>=2)m.i.push(off,off+j-1,off+j);
      }
    }
    function beam(p,q,w,h,col,kind='trim',coat=0){
      const vx=q[0]-p[0],vz=q[2]-p[2],len=Math.hypot(vx,vz);
      const x=len?vx/len:1,z=len?vz/len:0;
      const end=o=>[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]].map(([i,j])=>
        [o[0]-z*w*i+(len?0:h*j),o[1]+(len?h*j:0),o[2]+x*w*i]);
      const l=end(p),r=end(q);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([l[i],l[j],r[j],r[i]],shade(col,[.78,1.05,1,.62][i]),coat,kind);
      }
      face(l.reverse(),shade(col,.85),coat,kind);face(r,col,coat,kind);
    }
    const box=(x,y,z,w,h,d,col,kind,coat)=>beam([x-w/2,y,z],[x+w/2,y,z],d,h,col,kind,coat);
    const slab=(x0,x1,y0,y1,z0,z1,col,coat=0,kind='shell')=>
      box((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,col,kind,coat);
    const rod=(a,b,w,col,kind,h=w)=>beam(a,b,w,h,col,kind);
    // The foundation steps down into the lane. The counter, balcony floor
    // and shop vestibule are physical floors, not teleports to another scene.
    slab(left,0,-6,landing,-10.65,0,brick,1);
    slab(left,left+.22,landing,7.74,-10.65,0,brick,1);
    slab(-.22,0,landing,7.74,-10.65,0,brick,1);
    slab(left+.22,-.22,landing,7.74,-10.65,-4.88,brick,1);
    slab(left+.22,-.22,5.84,7.74,-4.88,0,brick,1);
    slab(left+.22,entry-.57,landing,5.84,-.23,0,brick,1);
    slab(entry+.57,-.22,landing,5.84,-.23,0,brick,1);
    slab(entry-.57,entry+.57,4.63,5.84,-.23,0,brick,1);
    slab(left-.12,.13,7.74,7.82,-10.73,.11,black);
    for(let i=0;i<22;i++)box(left+.07+.35*i,7.845,-5.3,.024,.05,10.83,iron);
    // Cream reveal, sash, transom and projecting sill.
    function pane(x,base,w,h,z,n=3,top=.76,tint=glass,frame=chalk){
      const mid=base+h/2;
      box(x,mid,z+.008,w+.084,h+.085,.042,0x502d22);
      box(x,mid,z+.043,w+.035,h+.026,.081,frame);
      box(x,mid,z+.084,w-.096,h-.093,.009,tint,'trim',3);
      for(let i=1;i<n;i++)box(x-w/2+i*w/n,base+top*h*.5,z+.095,.06,top*h,.029,frame);
      if(top<1)box(x,base+top*h,z+.095,w-.071,.062,.029,frame);
      box(x,base-.024,z+.074,w+.087,.055,.23,0xead8bd);
    }
    for(const x of [-6.43,-4.066])pane(x,3.376,1.62,1.94,.0);
    for(const x of [-5.59,-2.16])pane(x,6.525,1.94,.936,0,3,1,0x162632);
    pane(-5.752,.824,2.185,1.308,0,2,.81,0x101b22);
    for(const y of [.807,1.41,2.147])box(-5.75,y,.193,2.311,.026,.027,black);
    for(let i=0;i<=15;i++){
      const x=-6.88+.151*i;
      box(x,1.481,.19,.021,1.39,.024,black);
      if(i%3===0)box(x,1.483,.192,.019,1.33,.038,0x292621);
    }
    for(let i=0;i<5;i++)box(-6.59+i*.397,.91,.142,.162,.09+rand()*.096,.061,[0x485651,0x7d695b,0x2d3f32][i%3]);
    // Raised courses around the lower opening and under the sign.
    for(const [x0,x1,y] of [[left,-.38,2.65],[left,-4.45,2.25],[left,-4.45,.65]]){
      for(let x=x0+.072;x<x1-.04;x+=.26)if(Math.abs(x-entry)>.735)box(x,y,.031,.127,.097,.097,shade(brick,.82+.24*rand()));
    }
    for(const x of [-7.04,-4.39])box(x,1.45,.023,.131,1.682,.072,brick,'trim',1);
    for(const x of [-6.43,-4.066]){
      for(const f of [-1,1])box(x+f*.947,4.362,.046,.258,2.632,.111,brick,'trim',1);
      box(x,3.165,.047,2.149,.128,.116,brick,'trim',1);
    }
    box(-4.063,2.934,.13,1.71,.78,.077,0x412e25);
    face([[-4.91,2.553,.17],[-3.215,2.553,.17],[-3.215,3.32,.17],[-4.91,3.32,.17]],0xffffff,0,'sign');
    // White glazed door, guide rails and a partially raised roller shutter.
    for(const x of [entry-.594,entry+.594])box(x,3.62,.02,.094,2.49,.156,cream);
    box(entry,4.912,.068,1.393,.206,.28,0xe6dabe);
    for(let i=0;i<7;i++)box(entry,4.821-i*.049,.055,1.19,.047,.056,i===6?ash:0xd9d3be);
    const leaf=(x,y,z,w,h,d,col)=>box(entry+x,landing+y,z,w,h,d,col,'leaf');
    leaf(0,1.063,-.043,1.07,2.12,.071,0xf6f2e8);
    for(const x of [-.235,.235])leaf(x,1.323,.002,.398,1.408,.024,0x192631);
    leaf(-.231,1.761,.022,.216,.135,.018,0x475a7d);
    leaf(-.224,1.54,.022,.177,.167,.018,0x2d2726);
    leaf(-.446,1.04,.061,.041,.32,.115,iron);
    for(let i=0;i<22;i++)leaf(-.477+.045*i,.311,.006,.014,.457,.019,0xccc6be);
    box(entry,1.132,.032,1.44,2.26,.104,0x241e1b);
    box(entry,1.103,.09,1.284,2.177,.038,0x171719);
    // The soffit runs behind the little lamps. Sloping standing seams are
    // separate, so the shade line stays crisp even in the look up the stairs.
    slab(left-.05,.14,5.598,5.667,-.04,1.39,0xd4c4a4);
    face([[left-.07,6.537,0],[.18,6.537,0],[.18,5.682,1.431],[left-.07,5.682,1.431]],tin,0,'shell');
    for(let x=left-.03;x<.18;x+=.083)rod([x,6.554,.002],[x,5.699,1.432],.026,0xd3dbda);
    box(-3.65,5.665,1.411,7.7,.056,.067,ash);
    for(const x of [-6.42,-4.27,-1.03]){
      box(x,5.581,.99,.126,.038,.126,iron);
      box(x,5.556,.99,.082,.016,.082,0xffdb9c,'trim',4);
    }

    // Ten open treads and the eleventh rise to the landing. The metal stringers
    // have a genuine void below the flight. Index the treads and the guard.
    const bottom=-4.44,run=.252,rise=landing/11,top=bottom+10*run;
    for(let i=0;i<10;i++){
      const x=bottom+run*(i+.5),y=rise*(i+1);
      box(x,y-.024,.663,run+.009,.045,1.143,0x665342,'shell');
      for(let j=0;j<5;j++)box(x,y-.004,.22+j*.222,run+.014,.019,.216,
        shade(0xcbbdad,.68+.31*rand()));
      for(const d of [.176,1.152]){
        box(x-.006,y-.063,d,.252,.038,.061,iron);
        rod([x-.092,y-.216,d],[x-.092,y-.043,d],.037,rust);
      }
    }
    slab(top,-.394,landing-.107,landing,-.05,1.26,0xbca484);
    for(let i=0;i<8;i++)box(top+.086+.19*i,landing+.003,.73,.011,.007,1.047,ash);
    for(const d of [.176,1.152]){
      rod([bottom+.098,-.041,d],[top+.097,landing-.257,d],.071,0x6a5347,'shell',.189);
      rod([top-.024,landing-.175,d],[-.388,landing-.175,d],.086,iron,'shell',.141);
    }
    for(const x of [top+.04,-.46])rod([x,1.34,.04],[x,landing-.141,1.216],.059,iron);
    for(const i of [0,10]){
      const x=bottom+run*i,y=i*rise;
      rod([x,y+.012,1.214],[x,y+1.166,1.214],.033,ash,'shell');
    }
    for(const h of [.482,.827,1.166]){
      rod([bottom,h,1.214],[top,h+10*rise,1.214],.033,iron,'shell',h===1.166?.037:.032);
      box((top-.417)/2,h+10*rise,1.214,-.417-top,.035,.034,iron,'shell');
      box(-.417,h+10*rise,.628,.034,.035,1.183,iron,'shell');
    }
    box(-.417,landing+.479,1.214,.037,1.135,.038,ash,'shell');
    box(-.417,landing+.5,.102,.037,1.077,.038,ash,'shell');
    // Short, paved apron. Ground traffic stays on graded gravel outside.
    slab(left,right,-.335,0,0,.808,0x8c8272);
    slab(left,.27,-.32,0,.804,1.416,0x978c79);
    for(let i=0;i<47;i++){
      const x=left+.16+.317*i;
      for(let j=0;j<(x<.14?7:4);j++)box(x,.002,.107+j*.2,.311,.008,.194,shade(0xa39883,.82+rand()*.173));
    }

    // The last opening, not the narrow closed door, is the pharmacy.
    slab(0,right,-5.7,-.036,-7.76,.033,brick,1);
    slab(0,4.421,-.036,2.95,-7.76,0,brick,1);
    slab(4.421,right,-.036,2.95,-7.76,-4.72,brick,1);
    slab(right-.212,right,-.036,2.95,-4.72,0,brick,1);
    slab(4.421,5.04,-.036,2.95,-.22,0,brick,1);
    slab(6.56,right-.212,-.036,2.95,-.22,0,brick,1);
    slab(5.04,6.56,2.21,2.95,-.22,0,brick,1);
    slab(4.49,right-.218,2.79,2.937,-4.8,-.211,0xd7d0bc);
    for(const [x,w,h,y] of [[1.398,1.314,1.587,1.421],[3.33,.876,2.081,1.045]]){
      box(x,y,.031,w+.127,h+.12,.102,black);
      box(x,y,.092,w,h,.051,0x44332f);
      rod([x-w*.44,y-h*.42,.125],[x+w*.44,y+h*.42,.125],.015,0x392824);
      box(x-w*.391,y-.136,.132,.047,.157,.068,0x9a8673);
    }
    for(const x of [5.017,6.573])box(x,1.117,.009,.085,2.236,.165,black);
    box(5.8,2.182,.035,1.64,.102,.124,black);
    // Folded steel leaf beside a pale jamb. A clear metre to the counter.
    beam([6.522,1.078,.005],[6.8,1.078,-.743],.079,2.153,0x281f1b,'shell');
    beam([5.068,1.078,.023],[4.604,1.078,-.617],.078,2.153,0x332b29,'shell');
    box(4.732,1.061,-.577,.108,.103,.154,0x8c7c62);
    box(6.934,1.28,-1.89,.087,2.54,2.69,0xf4e8d1,'trim',4);
    box(6.78,1.17,.029,.153,.104,.033,cream);
    // Sheet-metal hip, folded ribs, dark fascia.
    function roof(x0,x1,z0,z1,y,h,pad){
      const p=[x0,y,z1],q=[x1,y,z1],r=[x1,y,z0],t=[x0,y,z0];
      const A=[x0+pad,y+h,(z0+z1)/2],B=[x1-pad,y+h,(z0+z1)/2];
      const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
      for(const row of [[p,q,B,A],[q,r,B],[r,t,A,B],[t,p,A]])face(row,tin,0,'shell');
      for(const [v,w] of [[p,A],[t,A],[r,B],[q,B],[A,B]])rod(v,w,.062,ash);
      for(const [l,end] of [[p,q],[t,r]]){
        rod(l,end,.075,ash,'shell',.11);
        for(let x=x0+.15;x<x1;x+=.342){
          const m=mix([x,y,l[2]],[x,y+h,A[2]],Math.min(1,(x-x0)/pad,(x1-x)/pad));
          rod([x,y+.01,l[2]],[x,m[1]+.01,m[2]],.025,0x939698);
        }
      }
    }
    roof(-.02,right+.162,-7.92,.17,3.019,1.135,1.97);
    // Long neighbouring stone house above the lower lane, on parcel 18.
    // The lower garage and its doors remain in the streamed tile.
    recess=setback;
    const wingX=8.05,wingZ=-.986;
    slab(wingX,23.91,-1.62,2.322,wingZ-8.6,wingZ,0xd3ad75,2);
    for(let i=0;i<6;i++)pane(wingX+.79+1.247*i,.432,.709,1.315,wingZ,2,.81,0x52636c);
    box(15.96,.104,wingZ+.032,15.95,.104,.144,0xb99864);
    box(15.96,2.306,wingZ+.051,16,.129,.15,0x735e4d);
    roof(wingX-.154,16.05,wingZ-8.84,wingZ+.168,2.382,.862,2.18);
    // Timber gallery at the kink in the lane, and the gable on the
    // opposite corner of road.kz. Do not square off the diagonal road.
    slab(15.91,23.91,2.30,3.466,-8.71,-1.724,0xbcab8d,2);
    roof(15.762,24.03,-8.845,-1.536,3.481,.763,2.28);
    for(let i=0;i<4;i++)pane(16.87+i*1.766,2.515,.85,.804,-1.724,2,.75);
    box(17.569,.23,-.81,3.31,1.854,.362,0x6a6255,'shell');
    for(let i=0;i<6;i++)pane(16.214+i*.537,-.138,.44,1.199,-.62,1,.765,0x777e81,0xbab4a2);
    for(let i=0;i<26;i++)box(15.998+i*.126,-.447,-.592,.118,.518,.064,shade(0x95816d,.84+.29*rand()));
    beam([15.782,1.388,-.769],[19.344,1.388,-.769],.875,.155,0x978f87,'shell');
    for(const x of [15.98,17.58,19.12])box(x,-2.62,-.706,.104,3.973,.141,iron,'shell');
    for(let i=0;i<12;i++){
      const x=8.12+i*.306;
      box(x,-.45+rand()*.094,-.489,.186,1.579,.052,shade(0x584b3a,.85+.25*rand()));
    }
    recess=0;
    // A projecting upper storey stands over the blue basement door.
    // The approach on the downhill side is open below its outer sill.
    slab(17.79,22.64,-5.22,3.486,3.267,8.243,0xe3cc9c,2);
    slab(16.596,18.43,-.322,3.487,3.117,8.26,0xe7d2a4,2);
    slab(16.81,18.13,-5.33,-.322,3.485,8.136,0x9b896f,2);
    slab(16.45,22.76,3.486,3.556,2.946,8.417,iron);
    const endWall=(z,y,w,h,x,d,t,k=0)=>box(x,y,z,d,h,w,t,'trim',k);
    endWall(4.44,-2.214,1.394,2.194,16.756,.127,0x35414a);
    endWall(4.44,-2.214,1.273,2.043,16.682,.041,0x348eae);
    endWall(4.44,-2.214,.029,2.043,16.661,.017,0x1d515e);
    box(16.617,-3.212,4.44,.39,.166,1.45,0xa59b8b,'shell');
    endWall(4.06,.169,.644,.196,16.542,.061,0x2d669d);
    endWall(6.968,1.019,2.518,2.619,16.544,.124,0x692a20);
    for(let j=0;j<24;j++)endWall(5.788+j*.104,1.026,.018,2.596,16.473,.02,0x51221d);
    endWall(6.97,1.024,.039,2.619,16.452,.061,iron);
    endWall(6.927,1.006,.193,.047,16.404,.06,0x817467);
    for(const z of [4.1,5.19]){
      endWall(z,1.462,.858,1.646,16.54,.12,chalk);
      endWall(z,1.462,.745,1.528,16.473,.02,glass,3);
      endWall(z,1.462,.041,1.523,16.452,.03,chalk);
      endWall(z,1.854,.79,.05,16.452,.032,chalk);
    }
    roof(16.272,22.92,2.807,8.567,3.637,.879,1.252);
    for(const x of [16.38,22.88]){
      face([[x,3.53,2.91],[x,3.53,8.46],[x,4.502,5.71]],0xbcbeb6);
    }
    endWall(5.734,3.143,2.103,.106,16.291,.602,iron);
    endWall(5.734,3.869,1.295,1.31,16.318,.181,0xe0ded4);
    endWall(5.734,3.853,.92,1.237,16.21,.061,glass,3);
    endWall(5.734,4.208,.92,.043,16.16,.031,cream);
    for(let i=0;i<13;i++)endWall(4.754+i*.154,3.46,.019,.647,16.08,.023,iron);
    endWall(5.684,3.809,2.023,.041,16.08,.034,iron);
    // The high door opens onto a stone turnout, while the cellar below
    // remains accessible down the lane. The turnout stops short of its path.
    slab(15.23,16.78,-4.94,-.329,5.68,8.36,0x92745b,2);
    slab(15.16,16.71,-.418,-.287,5.61,8.43,0xae9473);
    for(let i=0;i<6;i++)slab(14.86-.28*i,15.17-.28*i,-4.7,-.46-.153*i,5.795,8.382,0x998365,2);
    // Low hedgerow. The blades are visual only and never intercept a car.
    recess=setback;
    slab(8.02,23.71,-5.95,-.494,-1.08,-.159,0x645845,2);
    if(herbarium){
      // Soft clumps of elder leaves from the same cutout atlas as the hills.
      for(const [x,y,z,w] of [[8.38,-.048,-.18,.44],[9.16,.038,-.27,.62],[10.61,-.18,-.21,.47],[12.09,-.23,-.26,.59],[14.67,-.173,-.42,.97],[16.4,-.23,-.361,1.21],[18.6,-.317,-.411,.87],[19.65,.32,-.395,1.182],[21.21,.398,-.46,1.67],[22.892,.031,-.66,1.32]]){
        for(let i=0;i<48;i++){
          const a=rand()*6.28,theta=rand()*6.28,r=w*Math.sqrt(rand());
          const u=x+r*Math.cos(a),v=z+r*Math.sin(a)*.4;
          const h=y+w*(.273+.69*rand())-r*.595,k=w*(.382+rand()*.194);
          const dx=k*Math.cos(theta),dz=k*Math.sin(theta);
          face([[u-dx,h-1.82*w,v-dz],[u+dx,h-1.82*w,v+dz],[u+dx,h,v+dz],[u-dx,h,v-dz]],shade(0xd0c8b3,.58+.48*rand()),0,'hedge');
          const ix=8+Math.floor(rand()*8),b=batches.get('hedge');
          for(const [du,dv] of [[.01,.99],[.99,.99],[.99,.01],[.01,.01]])
            b.uv.push((ix%4+du)*.25,(Math.floor(ix/4)+dv)*.25);
        }
      }
    }
    recess=0;
    // Telephone service and power lines across the sky.
    const pole=(x,y,z,base)=>{
      box(x,(y+base)/2,z,.074,y-base,.082,iron,'shell');
      box(x,y,z,.974,.055,.063,ash);
      for(const t of [-1,1])box(x+t*.42,y+.059,z,.064,.11,.061,0xdad7c3);
    };
    pole(.748,5.448,.231,-.015);pole(16.26,4.358,wingZ+.34-setback,-4);
    pole(17.42,10.43,10.74,-4.47);
    function wire(p,q,sag){
      let prev=p;
      for(let i=1;i<=13;i++){
        const t=i/13,next=p.map((v,k)=>v*(1-t)+q[k]*t-(k===1?sag*4*t*(1-t):0));
        rod(prev,next,.014,0x2a2927);prev=next;
      }
    }
    for(let j=0;j<3;j++){
      const v=.329+j*.413;
      wire([v,5.527,.236],[17+j*.42,10.49,10.74],.427+j*.254);
      wire([v,5.52,.236],[15.85+j*.414,4.43,wingZ+.34-setback],.51+j*.17);
    }
    wire([.343,5.52,.244],[13.84,12.33,15.21],.47);
    wire([.74,5.54,.244],[14.12,12.3,15.21],.82);
    wire([-7.35,7.65,0],[17,10.47,10.74],.824);
    wire([-5.34,6.33,0],[17.84,10.47,10.74],1.81);
    wire([0,5.18,0],[.76,5.48,.212],.36);
    box(.72,2.653,.188,.18,.27,.15,0x665241);

    // Interiors can be visited directly from the square. No separate scene,
    // so the other players are still visible inside the real openings.
    slab(left+.23,-.226,landing,landing+.022,-4.87,-.25,0x91694c);
    slab(4.44,6.985,-.036,.01,-4.7,-.2,0xa69682);
    const lining=(x0,x1,y,h,d)=>{
      box((x0+x1)/2,y+h/2,d,x1-x0,h,.04,0xcbbba1,'trim',4);
      for(const x of [x0,x1])box(x,y+h/2,(d-.227)/2,.022,h,-d-.228,0xa69883,'trim',4);
      box((x0+x1)/2,y+h-.023,(d-.21)/2,x1-x0+.03,.07,-d-.17,0xcac0ad,'trim',4);
      box((x0+x1)/2,y+h-.17,d*.58,1.2,.063,.272,0xffeca7,'trim',4);
    };
    lining(left+.238,-.233,landing,3.45,-4.837);
    lining(4.44,6.981,.015,2.76,-4.697);
    function round(x,y,z,r,R,h,color){
      const edge=(t,w,H)=>[x+w*Math.cos(t*Math.PI/6),y+H,z+w*Math.sin(t*Math.PI/6)];
      const lid=[];
      for(let j=0;j<12;j++){
        const a=edge(j,R,h/2),b=edge(j+1,R,h/2);
        lid.push(a);
        face([edge(j,r,-h/2),a,b,edge(j+1,r,-h/2)],color);
      }
      face(lid.reverse(),color);
    }
    function cup(x,y,z){
      round(x,y+.012,z,.076,.094,.024,cream);
      round(x,y+.078,z,.044,.061,.118,chalk);
      round(x,y+.137,z,.052,.054,.003,0x472015);
      rod([x+.043,y+.112,z],[x+.094,y+.106,z],.016,chalk);
      rod([x+.094,y+.106,z],[x+.078,y+.055,z],.016,chalk);
      rod([x+.078,y+.055,z],[x+.043,y+.048,z],.016,chalk);
    }
    for(const [l,r,y,z,t] of [[4.49,6.958,0,-3.744,true],[-6.93,-3.84,landing,-4.052,false]]){
      const x=(l+r)/2,w=r-l;
      box(x,y+.473,z+.867,w,.945,.587,t?0x77a29f:0x66371f,'shell');
      box(x,y+.96,z+.867,w+.072,.082,.658,t?0xd4e7df:0xd9b088,'shell');
      box(x,y+1.42,z-.16,w,2.43,.123,t?0xb7cdc5:0x3e2318,'trim',4);
      for(let k=0;k<4;k++){
        box(x,y+1.185+k*.328,z,w,.049,.374,t?0xe7d9bb:0x9d6433);
        for(let j=0;j<15;j++){
          const h=.116+rand()*.094;
          const X=l+.134+j*(w-.2)/15,Y=y+1.22+k*.328;
          if(t){
            box(X,Y+h/2,z+.02,.113,h,.135,0xe7e6dc,'trim',4);
            box(X,Y+.049,z+.091,.112,.032,.006,[0x1f9f8c,0xa0ccdd,0x286681,0xa4352b][(j+2*k)%4],'trim',4);
            box(X,Y+h-.023,z+.091,.062,.007,.006,0x272b35);
          }else if(j%5<3){
            for(let f=0;f<3;f++)round(X,Y+.01+.029*f,z+.019,.088,.109,.029,0xe4ddca);
          }else round(X,Y+.072,z+.01,.047,.061,.148,0xc0ad8e);

        }
      }
    }
    for(const x of [-5.981,-3.657]){
      box(x,landing+.363,-1.438,.137,.72,.137,iron,'shell');
      box(x,landing+.763,-1.438,1.0,.085,.8,0xcf975d,'shell');
      for(const j of [-1,1]){
        box(x+j*.732,landing+.222,-1.42,.39,.45,.48,0x633825,'shell');
        box(x+j*.912,landing+.645,-1.42,.073,.513,.48,0x734227,'shell');
        cup(x+j*.254,landing+.81,-1.437);
      }
    }
    const bar=landing+1.006;
    box(-4.417,bar+.263,-3.22,.783,.51,.388,0x1d2526);
    box(-4.417,bar+.418,-3.021,.802,.234,.236,0xbeb9ad);
    for(const x of [-4.592,-4.244]){
      round(x,bar+.279,-2.967,.046,.069,.092,iron);
      box(x,bar+.398,-2.889,.123,.062,.042,0x112023);
      cup(x,bar,-3.03);
    }
    round(-6.421,bar+.158,-3.181,.144,.171,.282,0xb68049);
    round(-6.421,bar+.325,-3.181,.201,.043,.059,0x78542e);
    box(-2.324,landing+1.85,-4.79,1.744,1.142,.125,0x94613a);
    box(-2.324,landing+1.85,-4.716,1.639,1.047,.042,0x1f3430);
    face([[-3.14,3.7,-4.689],[-1.51,3.7,-4.689],[-1.51,4.743,-4.689],[-3.14,4.743,-4.689]],chalk,0,'menu');
    box(5.729,.493,-2.564,.375,.104,.022,0xd3fada,'trim',4);
    box(5.729,.493,-2.561,.104,.375,.022,0xd3fada,'trim',4);
    box(-3.718,landing+3.374,-2.496,6.917,.057,4.55,0xded1b9);
    const parts=[];
    for(const [key,batch] of batches){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(batch.p,3));
      geo.setAttribute('color',new T.Uint8BufferAttribute(batch.rgb,3,true));
      const decal=key==='sign'||key==='menu';
      if(decal||key==='hedge')geo.setAttribute('uv',new T.Float32BufferAttribute(batch.uv,2));
      else{
        geo.setAttribute('rowPoint',new T.Float32BufferAttribute(batch.local,3));
        geo.setAttribute('finish',new T.Float32BufferAttribute(batch.coats,1));
      }
      geo.setIndex(batch.i);geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,decal?board(T,key==='menu'):paint);
      if(key==='hedge'){
        mesh.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:herbarium.value,alphaTest:.39});
        mesh.material.onBeforeCompile=s=>{s.uniforms.map=herbarium};
        mesh.onBeforeRender=()=>{mesh.material.map=herbarium.value};
        mesh.castShadow=false;
      }
      mesh.name='Базар · В горах · '+key;
      mesh.castShadow=!decal&&key!=='hedge';mesh.receiveShadow=true;
      mesh.userData.visualOnly=key!=='shell';
      if(key==='leaf'){
        mesh.position.set(...world(...hinge)).sub(parent.position);
        mesh.rotation.y=-Math.atan2(S,C);
      }
      parent.add(mesh);parts.push(mesh);
    }
    const door=parts.find(o=>o.name.endsWith('leaf'));
    let swing=0;
    function update(p,peers,dt){
      if(!swing&&!within(p.x,p.z)&&Math.hypot(p.x-X,p.z-Z)>65)return;
      const atDoor=q=>{
        if(q.inside||q.car>=0||!within(q.x,q.z))return false;
        const [u,v]=local(q.x,q.z);
        return u>entry-1.6&&u<entry+1.23&&v> -2.05&&v<1.53&&
          (q.footY??q.supportY??q.y??0)>Y+1.38;
      };
      const target=atDoor(p)||peers.some(atDoor)?1:0;
      swing+=Math.sign(target-swing)*Math.min(Math.abs(target-swing),dt*(target?5:1.75));
      door.rotation.y=-Math.atan2(S,C)-1.57*swing*swing*(3-2*swing);
    }
    // The short story uses the same square in its unshifted frame. Share
    // buffers and materials rather than loading a second, obsolete shop row.
    function showInStory(scene,geo){
      crop(geo,17);
      const group=new T.Group();group.position.set(-17*a,0,-17*b);
      for(const mesh of parts){
        const copy=mesh.clone();
        if(mesh===door)copy.rotation.y=-Math.atan2(S,C);
        group.add(copy);
      }
      scene.add(group);
    }
    return {update,showInStory};
  }
  return {install,prepare,clear,crop,world,local,place,registerFootprint};
})();
