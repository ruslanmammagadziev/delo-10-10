// Kubachi Hotel · lazy, local two-storey scene. Shared batches keep the dining room inexpensive on phones.
window.KubachiHotelArt=function(T,phone=false){
  const H=KubachiHotel,{sin,cos,abs,min,max,PI,hypot}=Math;
  const root=new T.Group();root.name='Отель Кубачи';root.position.y=-500;
  const group=(parent=root)=>{const a=new T.Group();parent.add(a);return a};
  const hall=group(),spa=group(),shaft=group(),vista=group();
  spa.position.y=-4;
  const swimmer={value:new T.Vector2(99,99)},clock={value:0},sun={value:1},clamp=x=>max(0,min(1,x));
  let seed=347;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const lit=new T.MeshLambertMaterial({side:T.DoubleSide});
  const light=new T.MeshBasicMaterial({side:T.DoubleSide});
  const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,24),
    sphere=new T.SphereGeometry(.5,12,8),leaf=new T.SphereGeometry(.5,6,4);
  // Rounded upholstered edges, with a flatter face than an ellipsoid.
  const pad=new T.BoxGeometry(1,1,1,6,6,6),vec=new T.Vector3(),a=pad.attributes.position;
  for(let i=0;i<a.count;i++){
    vec.fromBufferAttribute(a,i);const t=vec.clone().clampScalar(-.34,.34);
    vec.sub(t).setLength(.16).add(t);a.setXYZ(i,vec.x,vec.y,vec.z);
  }
  pad.computeVertexNormals();
  const batches=new Map(),tmp=new T.Object3D();
  let scene=hall;
  function piece(geo,c,x,y,z,w,h,d,ry=0,rz=0,rx=0,mat=lit){
    const key=scene.id+'-'+geo.id+'-'+mat.id;
    if(!batches.has(key))batches.set(key,{geo,mat,scene,rows:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();
    batches.get(key).rows.push([tmp.matrix.clone(),new T.Color(c)]);
  }
  const box=(...u)=>piece(cube,...u),round=(...u)=>piece(pad,...u),ball=(...u)=>piece(sphere,...u);
  const drum=(c,x,y,z,w,h,d=w,ry=0,rz=0,rx=0,m=lit)=>piece(cylinder,c,x,y,z,w,h,d,ry,rz,rx,m);
  const warm=0xffe6ae,white=0xfff6df,cream=0xefd8b5,black=0x272327,oak=0xd49a5e,brass=0xc08c4b;
  function beam(c,x,y,z,X,Y,Z,r){
    const u=X-x,v=Y-y,w=Z-z;
    drum(c,(x+X)/2,(y+Y)/2,(z+Z)/2,r,hypot(u,v,w),r,-Math.atan2(w,u),Math.atan2(-hypot(u,w),v));
  }
  const mesh=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
  function cloth(w,h,paint){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');paint(c,w,h);
    const tex=new T.CanvasTexture(canvas);tex.anisotropy=4;return tex;
  }
  function panel(map,x,y,z,w,h,ang=0,base=false){
    const o=mesh(new T.PlaneGeometry(w,h),new (base?T.MeshBasicMaterial:T.MeshLambertMaterial)({map,side:T.DoubleSide}),x,y,z);
    o.rotation.y=ang;return o;
  }
  function sign(title,x,y,z,w,ang=0){
    panel(cloth(768,128,c=>{
      c.fillStyle='#213535';c.fillRect(0,0,768,128);c.strokeStyle='#c9a770';c.lineWidth=3;c.strokeRect(6,6,756,116);
      c.fillStyle='#ffe6bc';c.textAlign='center';c.font='bold 54px Arial';c.fillText(title,384,84,710);
    }),x,y,z,w,w/6,ang,true);
  }
  // Procedural planks, warm window bands, reflected highlights and separate submerged mosaics.
  function surface(x,y,z,w,d,kind){
    const map=new T.ShaderMaterial({side:T.DoubleSide,transparent:kind===3,depthWrite:kind!==3,uniforms:{day:sun,t:clock,swimmer},
      vertexShader:`varying vec3 P;void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:`varying vec3 P;uniform float day,t;uniform vec2 swimmer;
        float hash(vec2 p){return fract(sin(dot(mod(p,400.),vec2(61.27,13.43)))*7643.42);}
        void main(){
          vec2 uv=P.xz;
          vec3 a=normalize(cameraPosition-P);
          float strength=1.-abs(a.y);
          vec3 col;float alpha=1.;
          ${kind===0?`
            vec2 g=uv/vec2(1.86,.19);g.x+=hash(vec2(floor(g.y),.52));
            vec2 u=fract(g);float s=hash(floor(g));
            float grain=sin(u.y*91.+sin(u.x*4.+s*21.)*2.+6.*sin(u.y*16.+s));
            float j=min(min(u.x,1.-u.x)*9.,min(u.y,1.-u.y));
            col=vec3(.62,.425,.26)*(.87+s*.16+.029*grain+.047*hash(floor(uv*230.))-.19*(1.-smoothstep(0.,.023,j)));
            float sh=uv.x+uv.y*.39;
            float ray=smoothstep(.04,.1,abs(fract(sh*.4)-.5))*smoothstep(1.,9.,uv.y);
            col*=.67+day*(.33+.63*ray);col+=vec3(.28,.225,.15)*pow(strength,4.)*max(.18,day);
          `:kind===1?`
            vec2 edge=abs(fract(uv*1.25)-.5);
            col=vec3(.57,.60,.61)*(.93+.05*hash(floor(uv*120.))-.16*smoothstep(.487,.5,max(edge.x,edge.y)));
            col*=.62+.31*day+.24*strength;
          `:kind===2?`
            vec2 g=uv*17.;vec2 edge=abs(fract(g)-.5);
            float joint=smoothstep(.425,.49,max(edge.x,edge.y))*(1.-smoothstep(.15,.55,fwidth(g.y)));
            col=mix(vec3(.015,.23,.47),vec3(.075,.52,.71),hash(floor(g)))+joint*.18;
            float rip=sin(uv.x*6.+t*1.3+cos(uv.y*8.-t*.63))+cos(uv.y*7.+t*.88+sin(uv.x*5.-t));
            col+=vec3(.17,.37,.45)*pow(max(0.,rip*.5),5.);
          `:`
            float ripple=.018*(sin(uv.x*11.+uv.y*7.+t*2.)+sin(uv.y*25.+t+sin(uv.x*5.)));
            float l=exp(-abs(uv.y+2.2)*1.6)*pow(max(0.,cos(uv.x*1.64)),5.);
            vec2 r=vec2(uv.x-a.x*(9.64-uv.y)/max(.01,-a.z),(a.y+ripple)*(9.64-uv.y)/max(.01,-a.z));
            float win=(1.-smoothstep(3.,3.8,r.y))*smoothstep(.012,.034,abs(fract(r.x/2.5)-.5))*step(a.z,0.);
            col=vec3(.018,.28,.46)+vec3(.46,.79,.96)*l+vec3(.26,.32,.35)*win*day+vec3(.016,.03,.044)*sin(uv.x*3.+t);
            float d=length(uv-swimmer);
            float wave=sin(24.*d-t*5.+ripple*12.)*(1.-smoothstep(.2,1.6,d));
            col+=.24*max(0.,wave);
            alpha=clamp(.47+pow(strength,3.)*.47+win*.18+l*.32+.16*wave,.42,.94);
          `}
          gl_FragColor=vec4(col,alpha);
        }`});
    const o=mesh(new T.PlaneGeometry(w,d),map,x,y,z);o.rotation.x=-PI/2;
  }
  const shade=cloth(96,96,c=>{
    const g=c.createRadialGradient(48,48,3,48,48,48);g.addColorStop(0,'rgba(24,12,9,.83)');g.addColorStop(1,'rgba(26,12,7,0)');c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  const soft=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,side:T.DoubleSide}),plane=new T.PlaneGeometry();
  function shadow(x,z,w,d){piece(plane,0xffffff,x,.018,z,w,d,1,0,0,-PI/2,soft)}
  const mosaic=cloth(128,1024,(c,w,h)=>{
    c.fillStyle='#73858d';c.fillRect(0,0,w,h);
    for(let i=0;i<12;i++)for(let j=0;j<88;j++){
      c.fillStyle=['#2a5068','#496275','#203c56','#384a57','#395777','#4d7390'][(31*j+Math.floor(6*random()))%6];
      c.fillRect(i*w/12,j*h/88,w/12-.95,h/88-.92);
    }
  });
  const windows=new T.MeshBasicMaterial({transparent:true,opacity:.055,side:T.DoubleSide,depthWrite:false,fog:false});
  const safety=new T.MeshBasicMaterial({transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false,fog:false});
  const glass=(x,y,z,w,h,angle=0,mat=windows)=>piece(plane,0x9bd5ea,x,y,z,w,h,1,angle,0,0,mat);
  const door=H.balcony,leaves=[];
  function builtIn(floor){
    scene=floor?spa:hall;
    const wall=floor?0xbbbfc6:cream;
    box(wall,0,1.96,-9.76,38,3.92,.22);
    for(const i of [-1,1])box(wall,i*19.12,1.96,0,.24,3.92,19.65);
    const slab=(x,z,w,d)=>{
      // Leave 6 cm between the timber surface and the top of the spa ceiling.
      if(floor)box(0xdce3ec,x,3.82,z,w,.24,d);
      else surface(x,0,z,w,d,0);
    };
    slab(-5.5,0,27,19.3);slab(17.5,0,3,19.3);slab(12,-9.1,8,1.1);slab(12,2.14,8,15.04);
    if(!floor)box(0xffefd7,0,3.95,0,38,.19,19.45);
    for(let i=-18.75;i<=18.75;i+=2.5)box(black,i,1.83,9.61,.081,3.67,.113);
    for(let i=-17.5;i<19;i+=2.5)if(floor||i!==door.x)glass(i,1.8,door.z,2.44,3.47);
    box(black,0,3.57,9.61,38,.13,.15);
    if(floor)box(black,0,.072,9.61,38,.13,.15);
    else{
      for(const d of [-1,1]){
        const edge=door.x+d*door.half;
        box(black,(edge+d*19)/2,.072,door.z,19-abs(edge),.13,.15);
        scene=group(hall);leaves.push({d,node:scene});
        for(const y of [.05,3.47])box(black,0,y,0,1.25,.085,.052);
        for(const s of [-1,1])box(black,.6*s,1.76,0,.046,3.44,.06);
        for(const s of [-1,1]){
          box(brass,-d*.51,1.19,.084*s,.031,.47,.03);
          for(const y of [.99,1.39])box(brass,-d*.51,y,.053*s,.035,.025,.081);
        }
        glass(0,1.76,0,1.18,3.36);scene=hall;
      }
      box(0x9b9c9b,door.x,.009,door.z,2.5,.018,.23);
      box(cream,0,3.83,11.44,38,.21,3.75);
    }
    box(wall,0,3.74,9.62,38,.4,.39);
    box(floor?0x737f85:0xc2bdb2,0,-.099,11.44,38,.19,3.6);
    for(const y of [.065,1.05])box(0xa6b8bf,0,y,13.1,38,.04,.05);
    for(let i=-19;i<=19;i+=2)box(0x9ca5aa,i,.54,door.rail,.024,1.07,.028);
    for(let i=-18;i<19;i+=2)glass(i,.56,door.rail,1.98,.97,0,safety);
    for(const d of [-1,1]){
      glass(d*18.98,.56,11.37,3.44,.97,PI/2,safety);
      for(const y of [.065,1.05])box(0xa6b8bf,d*18.98,y,11.37,.05,.04,3.46);
      box(0x9ca5aa,d*18.98,.54,11.37,.024,1.07,.028);
      if(!floor)box(cream,d*18.83,1.89,9.85,.32,3.8,.42);
    }
    for(let i=-18;i<=18;i+=1.5)box(0x9da1a1,i,-.003,11.47,.012,.007,3.54);
    for(const z of [10.78,11.93])box(0x9da1a1,0,-.003,z,38,.007,.012);
    for(const z of [-3.37,4.27]){
      if(!floor||z<0)box(wall,0,3.62,z,38,.53,.74);
      for(let x=-16;x<=16;x+=4)drum(white,x,3.68,z+1,.15,.035,.15,0,0,0,light);
    }
    for(const x of H.cols){
      const z=floor?-2.94:4.25;
      box(floor?0x435769:0xf2deb7,x,1.85,z,.5,3.7,.54);
      box(0x756453,x,.06,z,.55,.12,.58);
      if(floor){
        for(const d of [-1,1]){
          panel(mosaic,x+.251*d,1.84,z,.541,3.67,d*PI/2);
          panel(mosaic,x,1.84,z+.271*d,.5,3.67,d<0?PI:0);
        }
      }
      shadow(x,z,1.64,1.47);
      if(!floor)for(const d of [-1,1]){
        drum(0x8e5f36,x,2.04,z+.282*d,.38,.04,.38,0,0,PI/2);
        drum(0xddbb87,x,2.04,z+.307*d,.31,.023,.31,0,0,PI/2);
      }
    }
  }
  builtIn(0);
  for(const z of [-8.61,-5.32]){
    scene=shaft;
    box(cream,12,-2,z,8,4,.14);
    box(0x967e61,12,-.24,z,8,.066,.152);
    scene=hall;
    box(0x9d713e,12,.51,z,8,.071,.074);
    box(0x9d713e,12,1,z,8,.078,.074);
    for(let i=0;i<=10;i++)box(black,8+.8*i,.5,z,.042,1,.042);
  }
  box(cream,16.08,1.82,-6.96,.16,3.8,3.36);
  sign('СПА   /   −1',15.985,2.37,-6.96,2.15,-PI/2);
  sign('БАССЕЙН   ↓',9.43,.68,-5.25,2.5);
  sign('ВЫХОД',0,2.86,-9.61,1.93);
  for(const x of [-.67,.67]){
    box(black,x,1.32,-9.6,1.34,2.64,.065);box(0x665549,x,1.33,-9.54,1.23,2.44,.075);
    box(brass,x*.21,1.23,-9.47,.045,.53,.05);
  }
  scene=shaft;
  for(let i=0;i<25;i++){
    const x=8.16+i*.32,y=-(i+1)*.16;
    box(0xba9d7c,x,y-.102,-6.96,.322,.205,3.18);
    box(0xf3dbb2,x+.145,y+.002,-6.96,.024,.016,3.18);
    if(i%3===0)box(warm,x-.16,y+.079,-6.96,.013,.028,2.35,0,0,0,light);
  }
  for(const z of [-8.45,-5.47])beam(brass,8,1,z,16,-3,z,.064);
  box(cream,7.93,-2,-6.96,.14,4,3.38);
  scene=hall;
  // Dining room. All dining positions use the same facing and clearance as the seating interaction.
  for(const [x,z,r] of H.tables){
    shadow(x,z,4.55,2.93);
    shadow(x,z,2.04,1.7);
    if(r)drum(oak,x,.787,z,1.94,.085);
    else box(oak,x,.787,z,1.72,.085,1.18);
    drum(black,x,.39,z,.107,.78);drum(black,x,.041,z,.78,.062);
    box(white,x,.913,z,.136,.16,.069);box(0xccbda2,x,.85,z,.29,.036,.16);
    for(const d of [-1,1])drum(white,x+.107*d,.902,z,.057,.097);
    if(z>5){
      drum(black,x,3.32,z,.014,1.06);
      drum(brass,x,2.76,z,.095,.102);
      drum(0x706459,x,2.51,z,.25,.42);drum(warm,x,2.294,z,.199,.025,.199,0,0,0,light);
    }
  }
  for(const [x,z,r] of H.chairs){
    const c=[0xb6702e,0x535953,0x874c32,0xc08643,0x504d43][Math.floor(random()*5)];
    const chair=(fn,u,v,y,w,h,d,col)=>fn(col,x+u*cos(r)-v*sin(r),y,z+u*sin(r)+v*cos(r),w,h,d,-r);
    chair(round,-.273,0,.79,.131,.59,.56,c);
    chair(round,0,0,.474,.564,.128,.541,c);
    for(const v of [-.235,.235]){
      for(const u of [-.22,.2])chair(box,u,v,.233,.038,.46,.038,0x60422d);
      chair(box,-.05,v,.665,.425,.036,.038,0xab7747);chair(box,.14,v,.568,.03,.19,.035,0x614330);
    }
    shadow(x,z,1.26,1.21);
  }
  for(const [x,z] of H.plants){
    drum(0xc69b72,x,.288,z,.539,.574);drum(0x433622,x,.582,z,.522,.023);
    for(let i=0;i<20;i++){
      const r=random()*PI*2,h=.7+random()*.8;
      piece(leaf,i%2?0x39512b:0x567439,x+.239*cos(r),.49+h*.495,z+.239*sin(r),.134,h,.052,-r,-.15-random()*.67);
    }
  }
  // Southwest end. The relief photograph supplies the small carved arches and balcony detail.
  const relief=new T.TextureLoader().load('highland/scape/hotel-relief.png');
  relief.repeat.set(.89,.54);relief.offset.set(.094,.337);relief.anisotropy=4;
  const reliefPanel=panel(relief,-18.844,2.345,4.31,8.52,2.8,PI/2,true);
  const reliefGeo=new T.PlaneGeometry(8.52,2.8,136,59),rp=reliefGeo.attributes.position;
  for(let i=0;i<rp.count;i++){
    const x=rp.getX(i),y=rp.getY(i),f=1.14-.175*abs(2-x)-max(0,x-2)*.57;
    const c=Math.floor(3*y),s=Math.floor(2.3*x+.5*(c%2));
    if(y<f&&y> -1.29)rp.setZ(i,.065+.08*(.5+.5*sin(14*c+s*41))+(y*3-c>.78?.068:0));
  }
  reliefPanel.geometry.dispose();reliefPanel.geometry=reliefGeo;
  for(const [z,c] of [[2.3,0xac692e],[6.24,0x455052]]){
    round(c,-18.22,.34,z,1.14,.47,3.63);round(c,-18.6,.813,z,.35,.84,3.6);
    for(let i=-1;i<=1;i++)round(c,-18.37,.96,z+i*1.14,.36,.83,1.139);
    for(const d of [-1,1])round(c,-18.05,.534,z+d*1.76,1.219,.78,.19);
    shadow(-17.69,z,3.1,4.2);
    box(oak,-16.97,.78,z,1,.088,2.55);
    box(white,-16.99,.91,z,.094,.167,.188);box(0xccbda2,-16.99,.85,z,.167,.033,.32);
    for(const d of [-1,1])drum(white,-16.99,.895,z+.124*d,.062,.11);
    for(const d of [-1,1])drum(black,-16.97,.385,z+.8*d,.081,.78);
  }
  // Geometric ochre mural, brass chandelier, service counter and open pottery.
  const mural=cloth(1024,512,(c,w,h)=>{
    const poly=(k,...pts)=>{c.fillStyle=k;c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath();c.fill()};
    c.fillStyle='#be7136';c.fillRect(0,0,w,h);
    ['#774626','#99532b','#e6a333','#855536','#c4712b','#bf5221','#dab44d','#5e4727','#efaa5a','#a34c29'].forEach((col,i)=>poly(col,i*103,0,i*103+130,0,i*103+91,512,i*103-18,512,i*103-34,311));
    poly('#dfbb72',635,466,664,203,690,149,742,151,783,219,800,467);
    poly('#70462b',670,203,751,187,702,239,678,444,653,449);
    poly('#fff1bd',671,193,711,149,782,214,758,242,731,189,689,232);
    poly('#694432',682,120,694,89,720,82,747,107,740,151,694,154);
    poly('#ffda93',682,111,717,116,713,138,700,151,695,132,675,129);
    poly('#975424',767,97,791,96,742,255,718,246);c.beginPath();c.arc(721,241,46,0,PI*2);c.fill();
    c.fillStyle='#f9b851';c.beginPath();c.arc(721,241,33,0,PI*2);c.fill();
  });
  panel(mural,-12,1.91,-9.62,13,3.81);
  box(0x465141,-9.6,.59,-7.4,6.21,1.18,1.46);
  box(0x453526,-9.6,1.21,-7.4,6.33,.092,1.53);
  for(let i=0;i<6;i++)box(0x5c6650,-12.1+i,.6,-6.66,.899,.91,.072);
  for(let i=0;i<3;i++){
    const y=1+i*.82;
    box(oak,4.4,y,-9.35,5,.075,.53);
    for(let j=0;j<6;j++){
      const x=2.53+j*.72,c=[0x87523b,0xc48749,brass,0x5c422c][(i+j)%4];
      if((j+i)%2){drum(c,x,y+.35,-9.35,.61,.09,.61,0,0,1.42);drum(0x67452e,x,y+.36,-9.297,.458,.028,.458,0,0,1.42)}
      else{ball(c,x,y+.226,-9.32,.37,.398,.37);drum(c,x,y+.43,-9.32,.183,.17);drum(c,x,y+.52,-9.32,.24,.055)}
    }
  }
  drum(black,-8.9,3.33,-4.41,.054,1.1);
  for(let i=0;i<10;i++){
    const x=-8.9+.66*cos(i*.628),z=-4.41+.66*sin(i*.628);
    beam(black,-8.9,2.791,-4.41,x,2.796,z,.033);drum(brass,x,2.89,z,.06,.19);ball(warm,x,3.04,z,.08,.19,.08,0,0,0,light);
  }
  const rug=cloth(768,512,(c,w,h)=>{
    c.fillStyle='#e6c499';c.fillRect(0,0,w,h);
    for(let j=0;j<2;j++){
      c.save();c.translate(0,256*j);
      for(const [y,t,k] of [[4,15,'#875236'],[28,9,'#514333'],[41,18,'#c58244'],[83,92,'#939372'],[169,9,'#855537'],[213,14,'#583934'],[231,11,'#bc7c55']]){c.fillStyle=k;c.fillRect(0,y,w,t)}
      for(let x=0;x<=768;x+=96){
        c.save();c.translate(x,123);c.scale(1,.63);c.rotate(PI/4);c.lineWidth=4;c.strokeStyle='#ffe2ad';c.strokeRect(-29,-29,58,58);c.fillStyle=x%192?'#934125':'#55452f';c.fillRect(-18,-18,36,36);c.restore();
      }c.restore()
    }
  });
  panel(rug,18.96,1.83,1.47,6.3,3.65,-PI/2);
  panel(rug,17.92,.025,1.24,4.58,2,-PI/2).rotation.set(-PI/2,0,PI/2);
  for(const z of [.33,2.22]){
    drum(black,17.45,.79,z,.029,1.58);drum(black,17.45,1.577,z,.078,.28,.078,0,1.15);
    for(let i=0;i<3;i++)beam(black,17.45,.31,z,17.45+cos(2.094*i)*.42,.034,z+sin(i*2.094)*.42,.028);
  }
  box(black,18.23,.54,-.54,.6,1.08,.7);
  for(const y of [.29,.82])drum(0x13181b,17.92,y,-.54,.409,.037,.409,0,PI/2);
  builtIn(1);
  const waves=cloth(1024,256,(c,w,h)=>{
    c.fillStyle='#142938';c.fillRect(0,0,w,h);
    for(let i=0;i<39;i++){
      c.fillStyle=['#204045','#32575a','#1c343b','#455757','#234854'][i%5];
      c.beginPath();
      for(let j=0;j<2;j++)for(let k=0;k<=80;k++){
        const t=j?1-k/80:k/80;
        c.lineTo(i*28+17*sin(5*t+i*.83)+j*(10+9*cos(7*t+i*.48)),h*t);
      }
      c.fill();
    }
  });
  for(const d of [-1,1]){
    panel(waves,d*18.98,1.84,1.75,14.17,3.68,-d*PI/2);
    box(0x12232c,d*18.91,.109,1.75,.15,.219,14.25);
    box(0xabceda,d*18.9,3.55,1.75,.16,.036,14.25,0,0,0,light);
  }
  for(const [x,z,w,d] of [[-16.5,0,5,19.3],[15,0,8,19.3],[-1.5,-5.975,25,7.35],[-1.5,7.575,25,4.15]])surface(x,0,z,w,d,1);
  surface(-1.5,-1.62,1.6,25,7.8,2);surface(-1.5,-.076,1.6,25,7.8,3);
  for(const i of [-1,1]){
    const z=1.6+i*3.9,x=-1.5+i*12.5;
    box(0x235274,-1.5,-.82,z,25,1.64,.081);box(0x275877,x,-.82,1.6,.082,1.64,7.8);
    box(0xc4cccc,-1.5,.008,z+.08*i,25.32,.04,.16);
    box(0xb9c9cf,x+.079*i,.008,1.6,.16,.04,7.8);
    for(let j=0;j<8;j++)ball(0xa6eaff,-12.5+3.26*j,-.37,z-.056*i,.159,.159,.081,0,0,0,light);
    for(const x of [-10.54,-9.97,7.46,8.03]){
      const zz=z+.4*i;
      for(let k=0;k<12;k++){
        const point=k=>[x,.56+.39*sin(k*PI/12),zz-.4*i*(1-cos(k*PI/12))];
        beam(0xbcced4,...point(k),...point(k+1),.048);
      }
      drum(0xabbec3,x,.26,zz,.049,.52);drum(0xabbec3,x,-.35,zz-.8*i,.049,1.84);
    }
    for(const x of [-10.256,7.743])for(let n=1;n<5;n++)box(0xc1cccd,x,-.32*n,z-.4*i,.59,.055,.107);
  }
  for(const x of H.lounges){
    shadow(x,7.64,1.38,2.79);
    for(const s of [-1,1])for(const j of [-1,1])beam(black,x+.37*j,.04,7.65+.85*s,x+.36*j,.46,7.65+.63*s,.045);
    round(0x484848,x,.43,7.83,.8,.076,1.4);
    round(0x393e3d,x,.82,6.89,.8,.075,.99,0,0,1.04);
    box(black,x+1.33,.49,7.64,.56,.05,.48);drum(black,x+1.33,.23,7.64,.048,.46);
  }
  for(const [x,name] of H.baths){
    const sauna=x>-10,col=sauna?0xb37c4a:0xc2d5ce;
    for(const d of [-1,1]){
      box(col,x+2.83*d,1.84,-4.54,3.34,3.68,.183);box(0x212324,x+1.13*d,1.35,-4.53,.1,2.7,.24);
      box(col,x+4.49*d,1.82,-7.05,.16,3.64,5.25);
    }
    box(col,x,3.15,-4.54,2.39,1.1,.18);
    box(col,x,.29,-8.8,8.85,.58,1.27);
    sign(name.toUpperCase(),x,3.07,-4.432,2.24);
    for(let j=0;j<20;j++){
      box(j%2?(sauna?0x9d6133:0x87acae):col,x,.093+.18*j,-9.55,8.85,.173,.1);
      if(sauna)box(0x885534,x,.583,-8.22-.06*j,8.82,.017,.013);
    }
    box(warm,x,1.092,-9.45,8.61,.043,.066,0,0,0,light);
    if(sauna){
      for(const d of [-1,1])for(let k=0;k<22;k++)box(k%2?0x975932:0xb67d47,x+4.39*d,1.78,-9.48+k*.23,.055,3.56,.22);
      for(let k=0;k<5;k++)box(0x774426,x,.054+k*.105,-8.157,8.8,.021,.041);
      for(let k=0;k<4;k++)box(0x5e321c,x+3.34,.22+.18*k,-5.717,1.26,.121,.06);
      box(black,x+3.36,.44,-6.2,1.14,.91,.92);
      for(let j=0;j<22;j++)ball(j%3?0x5a4a42:0x383430,x+2.87+random()*.92,.97,-6.48+random()*.66,.23,.26,.23);
    }else{
      for(const d of [-1,1]){
        for(let j=0;j<8;j++)panel(mosaic,x+.54*d+j*d,1.81,-9.48,.114,3.6);
        box(0xa2c5c6,x+2.98*d,.77,-9.414,1.32,.83,.098);
        drum(brass,x+3*d,.962,-6.44,.88,.049);
      }
      for(const d of [-1,1]){drum(0xe9e2d4,x+d*3,.417,-6.42,.417,.83);drum(0xfaf1e4,x+d*3,.86,-6.42,.824,.23);drum(0x739fa5,x+d*3,.993,-6.42,.731,.012);
        beam(brass,x+d*3,.995,-6.79,x+d*3,1.28,-6.79,.042);
        beam(brass,x+d*3,1.28,-6.79,x+d*3,1.28,-6.54,.042);
        drum(0xbddbec,x+d*3,1.13,-6.54,.018,.28)}
    }
  }
  sign('↑  РЕСТОРАН',12.22,2.22,-5.22,3.17);
  for(const i of [1,2,3,4,5,6]){
    box(0x8e643e,i,.0+1.35,-9.33,.98,2.7,.49);box(0x463b2d,i+.34,1.26,-9.07,.052,.25,.053);
  }
  // The actual streamed landscape is the background of the entire room.
  // One camera for the full facade, independent of how many panes are visible.
  scene=vista;
  const site=KubachiResort.parts.find(q=>q.type==='terrace');
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false});
  const outdoor=new T.PerspectiveCamera(),eye=new T.Vector3(),facing=new T.Vector3();
  const back=new T.ShaderMaterial({
    uniforms:{land:{value:target.texture}},
    // At 110 m the view sits beyond the room but in front of the underside
    // of the village, which shares this scene several hundred metres above.
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999,1.);}`,
    fragmentShader:`uniform sampler2D land;varying vec2 v;void main(){gl_FragColor=texture2D(land,v);}`
  });
  const image=mesh(new T.PlaneGeometry(2,2),back,0,0,0);
  image.frustumCulled=false;image.renderOrder=10;
  let frame=-Infinity,lastDay=-1;
  const glazing={site,
    prepare(cam,now,day,refresh){
      cam.getWorldDirection(facing);
      const here=cam.position;
      const spread=Math.tan(cam.fov*PI/360)*hypot(cam.aspect,1);
      const visible=here.z>9.2||facing.z> -spread/hypot(1,spread);
      if(!visible){image.visible=false;return false}
      const moved=eye.distanceToSquared(here)>.0001||1-abs(cam.quaternion.dot(outdoor.quaternion))>.00000008;
      if(image.visible&&!moved&&now-frame<refresh&&abs(day-lastDay)<.01&&cam.aspect===outdoor.aspect&&cam.fov===outdoor.fov)return false;
      const edge=phone?960:1536;
      target.setSize(Math.round(edge*min(1,cam.aspect)),Math.round(edge*min(1,1/cam.aspect)));
      eye.copy(here);outdoor.copy(cam);
      // The outside model ends at the glass rail, 14 m from the hotel axis.
      // Keep the eye on this side of the shell even when looking from a table.
      outdoor.position.set(site.x+here.x,site.y+3.86+here.y-root.position.y,site.z+14.28+max(0,here.z-door.z));
      outdoor.updateMatrixWorld();return true;
    },
    draw(site,now,day,render){
      render(outdoor,target);frame=now;lastDay=day;image.visible=true;
    },
    release(){target.dispose();frame=-Infinity;image.visible=false}
  };
  for(const {geo,mat,scene:s,rows} of batches.values()){
    const m=new T.InstancedMesh(geo,mat,rows.length);
    rows.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});
    m.castShadow=mat===lit&&s!==vista;m.receiveShadow=mat===lit;m.frustumCulled=false;s.add(m);
  }
  batches.clear();
  // Steam in the marble room, coals in the dry room.
  const mist=new T.SpriteMaterial({map:cloth(64,64,c=>{
    const f=c.createRadialGradient(32,32,1,32,32,32);f.addColorStop(0,'#e1faff');f.addColorStop(1,'rgba(215,233,240,0)');c.fillStyle=f;c.fillRect(0,0,64,64);
  }),transparent:true,opacity:.36,depthWrite:false});
  const clouds=Array.from({length:14},()=>{const o=new T.Sprite(mist);spa.add(o);return o});
  const lantern=new T.PointLight(0xff9a4c,1.63,5);lantern.position.set(-1.85,1.4,-6.2);spa.add(lantern);
  const meals=[];
  function meal(id){
    const g=group(hall);
    const plate=(x,y,z,c,w,h,d=w,shape=cylinder)=>{
      const m=new T.Mesh(shape,new T.MeshLambertMaterial({color:c}));m.scale.set(w,h,d);m.position.set(x,y,z);g.add(m);return m;
    };
    plate(0,.847,0,white,.375,.029);
    if(id===1||id===3){
      for(let j=0;j<10;j++){
        const a=j*2.7;
        plate(.115*sin(a),.887+(j%3)*.008,.109*cos(a),id===3?0xffdda1:0xe9cc8c,.089,.059,.054,pad).rotation.y=a;
      }
      plate(0,.901,0,id===1?0x824529:white,.151,.099,.136,sphere);
      plate(.04,.968,-.037,0x44633b,.082,.026,.076,sphere);
    }else if(id===5){
      plate(0,.901,0,white,.12,.099);plate(0,.954,0,0x8c3817,.107,.005);
      plate(.025,.882,.12,0xd18c3c,.087,.033,.076,pad);
    }else{
      for(let j=0;j<3;j++)plate(0,.867+j*.021,j*.016,0xe6a751,.28,.021);
      for(let j=0;j<14;j++)plate(random()*.16-.08,.921,random()*.16-.05,0xa95628,.02,.004,.014);
    }
    return g;
  }
  function update(p,peers,t,day,dt){
    if(H.swimming(p))swimmer.value.set(p.ix,p.iz);else swimmer.value.set(99,99);
    clock.value=t;sun.value=day;
    const travel=H.slide(p,peers,dt);
    for(const {node,d} of leaves)node.position.set(door.x+d*door.half*(.5+travel),0,door.z-.106);
    const between=H.stairs(p.ix,p.iz);
    hall.visible=!p.lower||between;spa.visible=p.lower||between||p.ix>1.8&&p.iz< -3.5;
    const near=p.lower&&p.ix< -8&&p.iz< -3;
    for(const [j,o] of clouds.entries()){
      o.visible=near;if(!near)continue;
      const h=(t*.21+j*.13)%1;
      o.position.set(-14+3.03*(j%2?1:-1)+sin(t+j)*.58,.86+h*2.2,-6.74+cos(j*3.1+t*.39));
      o.scale.setScalar(1.6+2.8*h);
    }
    lantern.intensity=1.6+.1*sin(t*12);
    for(const m of meals)m.visible=false;
    for(const q of [p,...peers]){
      if(q.inside!==8||q.lower||!q.sitting||!q.dish)continue;
      let m=meals.find(m=>m.userData.id===q.dish&&!m.visible);
      if(!m){m=meal(q.dish);m.userData.id=q.dish;meals.push(m)}
      m.visible=true;m.rotation.y=-q.a;m.position.set(q.ix+.674*cos(q.a),0,q.iz+.674*sin(q.a));
    }
  }
  function view(camera,p,cam,actors){
    const x=p.ix,z=p.iz,walk=H.stairs(x,z),swim=H.swimming(p),seat=p.sitting;
    const y=-500+H.height(p),yaw=cam.yaw,dx=cos(yaw),dz=sin(yaw);
    const origin=y+(swim?.41:seat?1.13:1.55);
    let arm=swim?2.54:seat?(p.lower&&z<0?3.48:2):walk?1.27:2.24;
    for(let i=.1;i<=arm;i+=.085){
      const X=x-dx*i,Z=z-dz*i;
      if((abs(Z-(p.lower?-2.94:4.25))<.46&&H.cols.some(c=>abs(X-c)<.45))||
        (!p.lower&&H.plants.some(([u,v])=>abs(X-u)<.55&&abs(Z-v)<.55))||
        abs(X)>18.68||Z< -9.31||Z>(p.lower?9.31:door.rail-.18)||
        !p.lower&&abs(Z-door.z)<.17&&!H.doorway(X,.15,p.balconyOpen)||
        p.lower&&Z< -4.43&&z>=-4.43||p.lower&&z< -4.43&&Z>=-4.43&&x<0||
        walk&&(Z> -5.69||Z< -8.24)||!walk&&Z< -5.27&&X>8&&X<16&&z> -5.24||
        p.lower&&Z< -4.5&&x<0&&(X+9.5)*(x+9.5)<0){
        arm=max(.02,i-.14);break;
      }
    }
    const head=arm<.8;
    if(actors.has('me'))actors.get('me').o.visible=!head;
    if(head)arm=0;
    const pitch=max(-.51,min(.68,cam.pitch||0));
    const rise=(walk?.46*dx:swim?.24:seat&&!p.lower?.51:seat?.21:.193)+pitch;
    const eye=min(walk?-.28+max(y+3.42,-500.3):y+3.37,origin+arm*rise);
    camera.position.set(x-arm*dx,max(y+.28,eye),z-arm*dz);
    const focus=seat&&!p.lower?.59:0;
    camera.lookAt(x+dx*2.3+focus*cos(p.a),origin-2.3*(pitch+(walk?.37*dx:seat&&!p.lower?.21:swim?.013:.064)),z+dz*2.3+focus*sin(p.a));
  }
  function pose(model,q,t,o){
    if(q.inside!==8)return;
    o.position.y+=H.height(q);
    if(q.lower&&q.sitting&&model.limbs){
      for(const l of model.limbs){
        l.arm.rotation.set(-.064*l.d,0,.21);
        l.hand.rotation.set(.04*l.d,.08*l.d,1.39);
        l.wrist.rotation.set(.03*l.d,0,-.24);
        l.tailor();
      }
    }
    if(!H.swimming(q)||!model.limbs)return;
    o.children[0].visible=false;
    const w=abs(q.speed)>.12?1:0,phase=t*(w?3.9:2.1);
    const dip=w?1.02:.32;
    o.position.y-=1.38;
    model.body.position.set(0,(1.39-.57*cos(dip)+.032*sin(phase))/model.root.scale.x,0);
    model.body.rotation.set(0,0,-dip);model.head.rotation.z=dip*.87;
    for(const l of model.limbs){
      l.arm.rotation.set(-l.d*(.89+.65*sin(phase)),.28*l.d,1.75+.82*cos(phase));
      l.hand.rotation.z=.69+.52*sin(phase-.85);l.wrist.rotation.z=-.1;
      l.thigh.rotation.set(-l.d*.16,0,-.17*w+.21*sin(2*phase+l.d*1.57));
      l.shin.rotation.z=-.23-.197*sin(phase+l.d*1.57);l.tailor();
    }
  }
  return {root,update,view,pose,glazing};
};
