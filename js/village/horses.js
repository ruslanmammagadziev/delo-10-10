// A riding horse shares the walker's collision, map and network coordinates.
// All distances are metres, +X is forward, and the root remains at the feet.
window.KubachiHorses=(()=>{
  const {cos,sin,hypot,atan2,min,max,PI}=Math,clamp=(n,a,b)=>min(b,max(a,n));
  function game({p,world,cam,toast,trip,close}){
    let speed=0,coat=0,recover=0;
    const clear=(x,z,y)=>!window.KubachiMarsh?.wet(x,z)&&world.ready(x,z)&&world.pass(p,x,z,y)&&world.walkCeiling(x,z,y)>y+2.68;
    function path(a,advance){
      const dx=cos(a),dz=sin(a),x=p.x+dx*advance,z=p.z+dz*advance;
      const y=p.supportY??world.ground(p.x,p.z);
      for(const side of [-1,1]){
        const X=x+dx*.99-dz*.28*side,Z=z+dz*.99+dx*.28*side;
        const floor=world.ground(X,Z);
        if(floor==null||Math.abs(floor-y)>1.2||!clear(X,Z,floor))return false;
      }
      return true;
    }
    function toggle(choice){
      close();
      if(p.horse){p.horse=0;p.speed=speed=recover=p.horseJolt=0;p.sweepFrom=null;trip.send();toast('Спешились');return}
      if(p.car>=0||p.ride||p.inside||p.sitting||p.action||p.hit||p.lift||p.climb||p.carriedHandle||
          p.pull||window.KubachiMarsh?.wet(p.x,p.z)||p.detained||p.duelling||hypot(p.x+6,p.z+1)<7||
          !clear(p.x,p.z,p.supportY??world.ground(p.x,p.z))||!path(p.a,0)||!path(p.a+PI,0)){
        toast('Чтобы сесть верхом, выйдите на открытое место');return;
      }
      p.horse=coat=Number.isInteger(choice)&&coats[choice]?choice:coat%(coats.length-1)+1;
      p.speed=speed=recover=p.horseJolt=0;p.sweepFrom=null;
      cam.yaw=p.a;cam.show=false;trip.send();
      toast(coats[coat][0],1500,true);
    }
    function recoil(power,stop=false){
      if(!p.horse)return;
      p.horseJolt=min(1,power/8);
      speed=stop?0:speed*.68;
      p.speed=speed;
      recover=stop?.28:.12;
    }
    function step(dt,u,f,walking,boost,vehicles){
      if(p.inside||p.car>=0||p.ride||p.hit||p.climb||p.action||window.KubachiMarsh?.wet(p.x,p.z)||p.detained||p.sitting||p.pull){
        p.horse=0;speed=0;return;
      }
      p.sweepFrom={x:p.x,z:p.z,a:p.a,y:p.supportY,dt};
      p.horseJolt=max(0,(p.horseJolt||0)-dt*2.7);
      recover=max(0,recover-dt);
      // Filter the small lateral error of a thumb pushed straight up.
      if(f>0&&Math.abs(u)<Math.max(.09,.12*f))u=0;
      const m=hypot(u,f);
      let target=0;
      if(m>.09){
        // Left and right pull the reins. Keep the new heading when the
        // player centres the stick instead of veering back to the old yaw.
        const steer=f>=0&&Math.abs(u)>.09;
        const a=steer?0:cam.yaw+atan2(u,f)-p.a;
        const delta=atan2(sin(a),cos(a)),turn=dt*(4.5-.206*speed);
        if(steer){
          p.a+=clamp(u,-1,1)*min(turn,dt*2.35);
          cam.yaw=p.a;
        }else p.a+=clamp(delta,-turn,turn);
        target=(walking?2.55:boost>1?12.75:6.7)*min(1,m*(walking?1.8:1))*max(0,cos(delta));
        if(hypot(p.x+6,p.z+1)<8)target=min(2.2,target);
      }
      speed+=clamp(target-speed,-dt*22,dt*(recover?0:9));
      p.speed=speed;
      // Test the whole horse before the terrain probe can stop its nose
      // at a parked car or the walker can slide along the bumper.
      if(vehicles)speed=vehicles(speed);
      if(speed>0&&!path(p.a,dt*speed))speed=0;
      p.speed=speed;
    }
    return {toggle,step,recoil};
  }
  // Ring lofts in the sagittal plane. Bake the saddle, embroidery and tack
  // into the same vertex-colour batch as the part of the skeleton they follow.
  let nap;
  function fur(T){
    if(nap)return nap;
    const n=256,pixels=new Uint8Array(n*n*4);
    let state=191;
    const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
    for(let y=0;y<n;y++){
      let grain=.5;
      for(let x=0;x<n;x++){
        grain=.51*grain+.49*random();
          const flow=cos((x+2*y)*.073631+1.27*cos(y*.073631))*.004;
        const shade=clamp(191+53*grain+31*(random()-.5)+256*flow,0,255);
        const i=4*(x+y*n);pixels[i]=pixels[i+1]=pixels[i+2]=shade;pixels[i+3]=255;
      }
    }
    nap=new T.DataTexture(pixels,n,n);
    nap.wrapS=nap.wrapT=T.RepeatWrapping;
    nap.magFilter=T.LinearFilter;nap.minFilter=T.LinearMipmapLinearFilter;
    nap.generateMipmaps=nap.needsUpdate=true;
    return nap;
  }
  const coats=[
    null,
    ['Гнедая',0x8e4122,0x391b12,0x181313,0x742235],
    ['Белая',0xf3efe6,0x747376,0xe2dbcb,0x234859],
    ['Вороная',0x2d2e33,0x1d1b20,0x111016,0x702231],
    ['Серая в яблоках',0x9d9c9b,0x454349,0x44404a,0x293d54],
    ['Буланая',0xd39b57,0x482b1b,0x201613,0x763a24],
    ['Караковая',0x291e1a,0x120f12,0x171315,0x205249]
  ];
  const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)};
  let surface;
  function geometry(T){
    if(surface)return surface;
    const bytes=fflate.gunzipSync(Uint8Array.from(atob('HORSE_SURFACE'),x=>x.charCodeAt(0)));
    const n=new DataView(bytes.buffer,bytes.byteOffset).getUint16(0,true);
    const g=new T.BufferGeometry(),pts=new Int16Array(bytes.buffer,bytes.byteOffset+2,n*3);
    g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(pts,x=>x*.0001),3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset+2+n*6),1));
    g.computeVertexNormals();
    const bones=[],weights=[],uv=[];
    for(let i=0;i<pts.length;i+=3){
      const x=pts[i]*.0001,y=pts[i+1]*.0001,z=pts[i+2]*.0001,side=Math.abs(z);
      const front=x>0;
      const leg=3+(front?6:0)+(z>0?3:0);
      // The flank stays on the barrel. A larger area of skin follows each
      // shoulder blade on the outside than it does on the line of the breast.
      const ax=front?x:-x;
      const hinge=front?.741:.802;
      const origin=front?.415:.462;
      const limb=smooth(front?1.012:1.074,hinge,y)*smooth(origin-.135,origin,ax)*smooth(.099,.19,side);
      const inner=smooth(front?.816:.933,front?.69:.748,y)*smooth(front?.306:.31,origin,ax)*smooth(.01,.109,side);
      const glute=smooth(1.152,.684,y+.175*smooth(.638,.911,ax));
      const w=front?max(limb,inner)*(1-.84*smooth(.603,.74,y)*smooth(.579,.736,x)):
        max(smooth(.68,.595,y),glute*smooth(.281,.509,ax)*smooth(.01,.157,side),inner*smooth(.97,.697,y));
      const knee=smooth(front?.55:.59,front?.416:.44,y),foot=smooth(.212,.114,y);
      const neck=smooth(1.68,2.38,x*.86+y),head=smooth(.81,1.02,x+.32*(1.9-y))*smooth(1.44,1.64,y);
      if(w>0){
        bones.push(0,leg,leg+1,leg+2);weights.push(1-w,w*(1-knee),w*(knee-foot),w*foot);
      }else{
        bones.push(0,1,2,0);weights.push((1-neck)*(1-head),neck*(1-head),head,0);
      }
      uv.push(x+.6*z+.19*sin(4*y),.36*x+y*1.4+.68*z+.18*sin(6*x+y));
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    return surface=g;
  }
  function paint(T,g,id){
    const [,base,shade]=coats[id],colors=[],white=new T.Color(0xfffaf0),c=new T.Color();
    const deep=new T.Color(shade),black=new T.Color(0x161419),soft=new T.Color(id===6?0xb85e26:0x603727);
    const nose=new T.Color(id===2?0x514b4c:0x322929);
    const pos=g.attributes.position.array,norm=g.attributes.normal.array;
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],y=pos[i+1],z=pos[i+2],s=Math.abs(z);
      const spot=(u,v,l,h)=>Math.exp(-(((x-u)/l)**2+((y-v)/h)**2));
      const dapple=sin(x*49+2*sin(39*y)+34*z)*sin(32*y-23*x+cos(55*z))+cos(x*79+41*y)*sin(77*y-53*z);
      c.setHex(base);
      const shadeY=smooth(1.2,.72,y),front=x>0;
      const nape=spot(.81,1.93,.44,.23),face=x>1;
      c.lerp(deep,.16*shadeY+.16*nape+.19*spot(-.46,1.12,.13,.245));
      if(id===4){
        c.lerp(white,clamp(.162+dapple*(.044+.207*spot(-.72,1.19,.48,.39))+.13*spot(-.72,1.19,.31,.32),0,.68));
        c.lerp(deep,.4*nape+.25*shadeY);
      }
      if(id===6)c.lerp(soft,.78*spot(-.43,.93,.21,.158)+.5*spot(.53,.87,.2,.125));
      if(face){
        const eye=spot(1.147,1.886,.086,.055),mouth=spot(1.34,1.515,.16,.135);
        c.lerp(soft,(id===1||id===6||id===5)?(id===6?.79:.54)*eye+.84*mouth:0);
        c.lerp(black,(id===2?.8:.49)*eye);
        c.lerp(nose,(id===2||id===4)?.98*mouth:(id===6?.28:.7)*mouth);
        c.lerp(black,.87*spot(1.357,1.577,.04,.034)+.44*spot(1.28,1.47,.075,.028));
        const blaze=smooth(1.984,1.996,x*.815+y*.58)*smooth(1.49,1.6,y);
        const mark=.016+.028*spot(1.213,1.937,.09,.062)+.004*dapple;
        if(id===1||id===3)c.lerp(white,blaze*smooth(mark+.009,mark-.003,s)*(id===3?spot(1.214,1.925,.063,.051):1));
      }
      if(y<.87){
        const boots=smooth(.83+.024*dapple,.432,y);
        if(id!==2)c.lerp(deep,boots).lerp(black,boots*(id===4?.23:.67));
        const sock=(id===1&&((z<0&&!front)||(z>0&&front)))||(id===6&&z>0&&!front);
        if(sock)c.lerp(white,smooth((front?.228:.295)+.026*dapple,(front?.19:.25)+.028*dapple,y));
      }
      // Broad highlights over the large muscles and ambient occlusion below the pad.
      const sheen=1+.088*norm[i+1]+.09*spot(.48,1.23,.2,.28)+.08*spot(-.76,1.3,.27,.25);
      const ao=1-.41*smooth(.976,1.151,y)*smooth(.56,.408,Math.abs(x+.078))-.32*smooth(.16,.024,s)*smooth(1.2,.62,y)
        -.19*spot(.322,1.018,.046,.273)-.25*spot(-.874,1.29,.135,.18);
      c.multiplyScalar(sheen*ao*(1+.022*dapple));
      colors.push(c.r,c.g,c.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  function build(T,o,model,coat){
    if(!coats[coat])coat=1;
    const [,skin,deep,hair,blanket]=coats[coat],leather=coat===3?0x553826:0x311a13,ivory=0xffeed1,metal=0xd4ac70;
    const material=new T.MeshPhongMaterial({vertexColors:true,map:fur(T),shininess:13,specular:0x141211});
    const parts=[],g=geometry(T).clone();
    paint(T,g,coat);parts.push(g);
    const satin=new T.MeshPhongMaterial({vertexColors:true,map:fur(T),shininess:24,specular:coat===3?0x24242a:0x211c19});
    // Grazing reflections of the sky on dark, short hair. Basing them on
    // incident light keeps the rim dark during a village blackout.
    if(coat===3||coat===6){
      satin.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
          float glancing = 1.0 - abs(dot(normal,normalize(vViewPosition)));
          float bounced = length(reflectedLight.indirectDiffuse);
          outgoingLight += vec3(.54,.65,.82)*min(.23,bounced)*(.11+glancing*glancing*.97);
          #include <output_fragment>
        `);
      };
    }
    const body=new T.SkinnedMesh(g,satin);
    body.castShadow=body.receiveShadow=true;body.frustumCulled=false;o.add(body);
    const bones=[],legs=[];
    function bone(parent,x,y,z=0){
      const node=new T.Bone();parent.add(node);node.position.set(x,y,z);bones.push(node);return node;
    }
    const root=bone(body,0,0),neck=bone(root,.39,1.415),poll=bone(neck,.551,.492);
    for(const front of [false,true])for(const d of [-1,1]){
      const x=front?.493:-.622,y=front?.936:1.021,z=d*(front?.171:.175);
      const kx=front?.475:-.753,ky=front?.48:.52,fx=front?.462:-.73;
      const upper=bone(root,x,y,z),knee=bone(upper,kx-x,ky-y),foot=bone(knee,fx-kx,.16-ky);
      const contact=o.children[0].clone();o.add(contact);
      legs.push({front,d,x,y,z,fx,upper,knee,foot,contact,base:new T.Vector3(),
        a:knee.position.length(),b:foot.position.length(),A:atan2(kx-x,y-ky),B:atan2(fx-kx,ky-.16)});
    }
    body.bind(new T.Skeleton(bones));
    function part(parent,x=0,y=0,z=0,mat=material){
      const mesh=new T.Mesh(new T.BufferGeometry(),mat);
      mesh.position.set(x,y,z);parent.add(mesh);mesh.castShadow=mesh.receiveShadow=true;
      const pos=[],rgb=[],idx=[],uv=[];
      function sweep(color,rings,n=12){
        let offset=pos.length/3;
        for(let i=0;i<rings.length;i++){
          const [x,y,r,w=r,z=0,c=color]=rings[i];
          const a=rings[max(0,i-1)],b=rings[min(i+1,rings.length-1)];
          const angle=rings[i][6]??atan2(b[1]-a[1],b[0]-a[0]),U=cos(angle),V=sin(angle);
          const col=new T.Color(c);
          for(let j=0;j<n;j++){
            const t=j*2*PI/n,C=cos(t),S=sin(t),light=.897+.119*U*C+.075*S*S;
            const X=x-r*V*C,Y=y+r*U*C,Z=z+w*S;
            pos.push(X,Y,Z);
            uv.push(X*1.06+.57*Z,Y*1.88+.41*Z-.47*X);
            rgb.push(col.r*light,col.g*light,col.b*light);
            if(i){
              const a=offset+j,b=offset+(j+1)%n;
              idx.push(a-n,b-n,a,b-n,b,a);
            }
          }
          offset+=n;
        }
      }
      function oval(c,x,y,z,l,h,w,n=10){
        const rings=[];
        for(let k=0;k<=8;k++){
          const a=PI*k/8;
          rings.push([x-l*cos(a),y,h*sin(a),w*sin(a),z]);
        }
        sweep(c,rings,n);
      }
      function strap(c,pts,r=.011,n=6){
        const prev=new T.Vector3(),v=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3();
        const col=new T.Color(c);
        for(let i=0;i<pts.length;i++){
          const [x,y,z,w=r]=pts[i],offset=pos.length/3;
          v.fromArray(pts[min(i+1,pts.length-1)]).sub(prev.fromArray(pts[max(0,i-1)])).normalize();
          if(!i)up.set(0,0,1);
          if(Math.abs(up.dot(v))>.96)up.set(0,1,0);
          side.crossVectors(up,v).normalize();up.crossVectors(v,side);
          for(let j=0;j<n;j++){
            const t=j*2*PI/n,C=cos(t)*w,S=sin(t)*w;
            pos.push(x+C*side.x+S*up.x,y+C*side.y+S*up.y,z+C*side.z+S*up.z);
            uv.push(i*.1,j/n);rgb.push(col.r,col.g,col.b);
            if(i){const a=offset+j,b=offset+(j+1)%n;idx.push(a-n,b-n,a,b-n,b,a)}
          }
        }
      }
      // A woven rectangular pad wraps around the spine, with a bound edge.
      function patch(color,point,cols,rows,flip){
        const c=new T.Color(color);
        for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
          const a=pos.length/3,b=a-rows-1;
          pos.push(...point(i/cols,j/rows));
          const f=1-.23*(1-j/rows)**2+.03*sin(i*3.1);
          rgb.push(c.r*f,c.g*f,c.b*f);uv.push(i*.21,j*.35);
          if(i&&j)idx.push(...(flip?[a,b,b-1,a,b-1,a-1]:[a,b-1,b,a,a-1,b-1]));
        }
      }
      function finish(){
        const geo=mesh.geometry;
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geo.setIndex(idx);geo.computeVertexNormals();
        parts.push(geo);return mesh;
      }
      return {mesh,patch,sweep,oval,strap,finish,index:()=>pos.length/3};
    }
    // Head ornaments are modelled in bind-space. They follow the poll even
    // when the head turns independently from the crest.
    const head=part(poll,-.941,-1.907),eyes=[],ears=[],reins=[],stirrups=[];
    const dark=0x1c1513,thread=0xab7551,brass=0xb88a4d,steel=0xcdc0a2;
    const ring=(piece,c,x,y,z,r,w=.004)=>piece.strap(c,Array.from({length:17},(_,j)=>[x+r*cos(j*PI/8),y+r*sin(j*PI/8),z]),w);
    const top=part(root);
    for(const d of [-1,1]){
      const ear=part(poll,.045,.127,.067*d);
      ear.sweep(coat===2?0xccc6be:skin,[[0,-.041,.014,.026],[0,-.006,.035,.034],[.008,.033,.036,.034,.014*d],
        [.016,.084,.031,.026,.025*d,deep],[.033,.135,.015,.013,.028*d,hair],[.046,.164,.001,.002,.023*d,hair]]);
      ear.sweep(coat===2?0x766363:dark,[[.031,.003,0,0,.005*d],[.035,.028,.01,.024,.017*d],[.042,.076,.008,.021,.027*d],
        [.048,.118,.004,.012,.029*d],[.048,.147,0,0,.026*d]],9);
      ears.push(ear.finish());
      const eye=part(poll,.188,-.03,.104*d);
      eye.mesh.rotation.y=.35*d;
      eye.oval(0x22181a,0,0,0,.037,.023,.015,14);
      eye.oval(0x4e2a13,.003,-.002,.01*d,.024,.014,.009,14);
      eye.oval(0x070b0e,.006,.003,.016*d,.02,.009,.006,12);
      eye.oval(0xd0e7e8,.012,.007,.022*d,.005,.003,.0015,7);
      eye.oval(0x8c9696,.003,.01,.022*d,.002,.001,.001,5);
      for(const up of [1,-1]){
        const lid=[];
        for(let i=0;i<10;i++){
          const t=i/9,q=sin(t*PI);
          lid.push([.078*t-.042,up*(.018*q+.002)-.009*t+.004,(.003+q*.012)*d,.0012+q*(up>0?.004:.0014)]);
        }
        eye.strap(up>0?0x211918:deep,lid);
      }
      eyes.push(eye.finish());
      head.sweep(0x140e0f,[[1.331,1.606,.002,.003,.08*d],[1.339,1.594,.013,.008,.082*d],
        [1.357,1.572,.016,.009,.076*d],[1.365,1.553,.007,.005,.075*d],[1.365,1.55,0,0,.071*d]],12);
      head.strap(coat===2?0x817370:0x492c24,[[1.326,1.579,.089*d,.002],[1.332,1.6,.084*d,.005],
        [1.343,1.608,.078*d],[1.359,1.602,.072*d],[1.368,1.584,.069*d,.001]],.004);
      head.strap(dark,[[1.249,1.521,.062*d,.001],[1.27,1.51,.061*d],[1.29,1.502,.058*d],[1.31,1.496,.063*d],
        [1.332,1.489,.067*d],[1.35,1.483,.059*d],[1.36,1.483,.042*d],[1.365,1.482,.02*d],[1.365,1.481,0,.001]],.0022);
      const strap=(pts,r=.012)=>{
        head.strap(leather,pts.map(([x,y,z])=>[x,y,z*d]),r,8);
        head.strap(thread,pts.map(([x,y,z])=>[x+.002,y+.002,(z+r*.94)*d]),.0017,4);
      };
      strap([[.969,2.079,0],[.954,2.052,.065],[.963,1.997,.113],[.992,1.923,.122],[1.015,1.849,.137],
        [1.054,1.783,.151],[1.124,1.696,.117],[1.19,1.605,.083],[1.24,1.54,.09]]);
      strap([[1.014,1.851,.139],[.947,1.78,.13],[.938,1.716,.105],[.961,1.689,.089],[.993,1.665,.062],[1.021,1.662,.038],[1.029,1.674,0]],.009);
      strap([[.99,1.927,.127],[1.059,1.962,.098],[1.092,1.971,.064],[1.11,1.979,.026],[1.111,1.982,0]],.014);
      strap([[1.185,1.56,0],[1.198,1.585,.067],[1.242,1.621,.082],[1.289,1.656,.068],[1.306,1.67,.04],[1.307,1.685,0]],.015);
      for(const [x,y,z,r] of [[.992,1.925,.137,.018],[1.049,1.784,.16,.012],[1.192,1.606,.094,.011],[1.245,1.625,.096,.008]]){
        head.oval(brass,x,y,z*d,r,r,.006,10);
        head.oval(metal,x,y,(z+.005)*d,.55*r,.55*r,.005,7);
      }
      for(let j=0;j<7;j++)head.oval(metal,1.107+.014*j,1.719-.019*j,(.143-.0083*j)*d,.003,.003,.002,5);
      ring(head,steel,1.235,1.534,.094*d,.032,.004);
      head.strap(steel,[[1.244,1.531,0],[1.24,1.532,.1*d]],.005);
      head.strap(brass,[[1.042,1.809,.162*d],[1.065,1.793,.162*d],[1.06,1.783,.162*d],[1.036,1.798,.162*d],[1.042,1.809,.162*d]],.003);
    }
    head.finish();
    for(const leg of legs){
      const shoe=part(leg.foot);
      const horn=(coat===1&&leg.front===(leg.d>0))?0x6a5942:0x383330;
      shoe.sweep(horn,[[.045,-.069,.036,.038],[.05,-.076,.054,.052,0,0x423930],[.053,-.082,.054,.053],[.06,-.096,.056,.055],
        [.07,-.139,.072,.062],[.073,-.152,.073,.064,0,0x231f1e],[.073,-.158,.071,.061,0,0x231f1e],[.073,-.158,0]],16);
      shoe.finish();
    }
    // Tapered layered locks. Each layer has a distinct arc, parting and
    // delayed tip movement. A single dynamic buffer per region, no hair cards.
    const mane=part(neck,-.39,-1.415),forelock=part(poll,-.941,-1.907),tail=part(root,-.822,1.362);
    let seed=80+coat*57;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    const lockColor=()=>new T.Color(hair).multiplyScalar((coat===2?.63:.72)+random()*(coat===2?.6:1.04));
    function lock(piece,n,w,fn){
      const curve=[];
      for(let j=0;j<=n;j++){
        const t=j/n;
        curve.push([...fn(t),w*(1-.94*t**3.4)]);
      }
      piece.strap(lockColor(),curve,w,4);
    }
    const crest=x=>min(2.072,1.339+.946*x)+.008*sin(14*x);
    mane.sweep(hair,lineOfCrest(),10);
    mane.anchor=mane.index()*3;
    function lineOfCrest(){
      return Array.from({length:24},(_,j)=>{
        const x=.35+j*.029,w=.071*min(1,j/3,(23-j)/2);
        return [x,crest(x)-.022,w*.65,w*1.14];
      });
    }
    for(const d of [1,-1]){
      const count=d>0?142:108;
      for(let i=0;i<count;i++){
        const u=(i+random())/count,x=.367+u*.631;
        const drift=.074+random()*.116+.056*sin(u*11);
        const length=(.164+.126*random()+.033*sin(23*u))*(d>0?1:.76);
        const w=i%4?.01+random()*.013:.0036;
        const dist=.169+.116*(1-u),root=.027*sin(u*23)+.049*(random()-.5);
        const part=random()*.035-.042;
        lock(mane,9,w,t=>{
          const fan=sin(PI*.58*t);
          const xx=x-drift*t**1.14+.025*sin(5*t+u*26)*t;
          return [xx,crest(x)+part+.068*sin(PI*t*1.35)-length*t**1.42-.023*t,
            d*(dist*fan**.84+.015*sin(8*t+u*32)*t+root*(1-t))];
        });
      }
    }
    // Crossing flyaways soften the spine of the mane from the rider's view.
    for(let j=0;j<43;j++){
      const u=random(),x=.418+u*.602,offset=.081*random()-.041;
      lock(mane,9,.008+random()*.009,t=>{
        const xx=x-(.146+.042*sin(34*u))*t;
        return [xx,crest(xx)-.021+.075*sin(PI*t)-.052*t,offset+.154*t*(j%3?-1:1)];
      });
    }
    for(let j=0;j<20;j++){
      const h=.115+.092*random(),z=.078*(random()-.56);
      lock(forelock,8,.004+random()*.009,t=>[1.017+.166*t**.85,2.061+.009*sin(PI*t*1.36)-h*t**1.7,z+.023*sin(7*t)+.005*t]);
    }
    // All lengths follow one flexible dock. A lock ending halfway down
    // receives the same displacement as its longer neighbours at that point.
    const lengths=[];
    for(let j=0;j<102;j++){
      const phi=j*2.39996,r=.107*Math.sqrt((j+.5)/102);
      const h=j%4===0?.42+random()*.41:.827+.165*random()+.035*sin(3*phi);
      lengths.push(h);
      const k=sin(phi)*r,b=cos(phi)*r,w=j<52?.026+random()*.012:.007+random()*.016;
      const loose=j<74?.025:.154,depth=.044*random();
      lock(tail,12,w,s=>{
        const t=s*h,swirl=.014*sin(11*t+phi);
        return [-.292*(1-Math.exp(-7*t))-.025*sin(t*5.56)-.117*t*t+b*(.71+.27*t)+t*swirl+depth*(1-t)**5+loose*t**3*sin(phi*4+5*t),
          .039+.038*t-1.304*t**1.39+.05*cos(phi)*(1-t),
          k*(.69+.45*t)+t*(.03*sin(8*t+phi)+.039*sin(6.6*t))+loose*t**3*cos(phi*3+4*t)+.021*sin(phi*6)*sin(t*PI)];
      });
    }
    for(const piece of [mane,tail,forelock]){
      piece.finish();piece.attr=piece.mesh.geometry.attributes.position;
      piece.rest=piece.attr.array.slice();piece.attr.setUsage(T.DynamicDrawUsage);
    }
    function comb(piece,n,theta,strength,gallop){
      const a=piece.attr.array;
      const bend=(i,x,y,z)=>{
        for(let k=i;k<i+12;k+=3){
          a[k]=piece.rest[k]+x;a[k+1]=piece.rest[k+1]+y;a[k+2]=piece.rest[k+2]+z;
        }
      };
      if(piece===tail){
        for(let lock=0;lock<lengths.length;lock++)for(let j=0;j<=n;j++){
          const u=j/n*lengths[lock],w=u*u,v=theta-2.6*u;
          bend(12*(lock*(n+1)+j),-(.42*gallop+.077*strength*sin(v))*u,
            w*(.16*gallop+.068*strength*cos(v)),.068*w*sin(v));
        }
      }else for(let j=0;j<=n;j++){
        const u=j/n,w=u*u,v=theta-2.6*u;
        const x=-(.133*gallop+.025*strength*sin(v))*w,y=w*(.044*gallop+.019*strength*cos(v)),z=.031*w*sin(v)*strength;
        for(let i=(piece.anchor||0)+j*12;i<a.length;i+=12*(n+1))bend(i,x,y,z);
      }
      piece.attr.needsUpdate=true;
    }
    // Raised fore and aft bows, quilted felt, leather guards and metal trim.
    top.oval(0x331d17,-.424,1.483,0,.063,.078,.164,18);
    top.sweep(0x291716,[[-.462,1.468,.006,.055],[-.395,1.462,.061,.161],[-.285,1.435,.079,.218],[-.084,1.411,.093,.239],[.151,1.427,.092,.163],[.222,1.46,.009,.099]],16);
    top.sweep(leather,[[-.39,1.536,.01,.093],[-.35,1.562,.089,.196],[-.283,1.534,.076,.193],[-.178,1.511,.051,.172],[.047,1.505,.047,.153],[.145,1.533,.074,.124],[.19,1.554,.078,.115],[.219,1.54,.025,.078]],20);
    const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
    for(const d of [-1,1]){
      const pad=(u,v,h=0)=>{
        const t=v*1.67;
        const x=-.474+.732*u+.073*v**9*(1-2*u);
        const brim=.35+.007*cos(6.6*u)+.078*(1-u)**4*sin(v*PI)+.028*u**5*sin(v*PI);
        const y=1.145+(.358+.077*(2*u-1)**2)*cos(t);
        return [x,y,(brim*sin(t)+h)*d];
      };
      top.patch(blanket,pad,16,12,d<0);
      // Return the felt edge to the back, closing the space under the cantle.
      top.patch(0x371e18,(u,v)=>{
        const [x,y,z]=pad(.004,v*.445);
        return [x+.009*u,y-.106*u,z*(1-.38*u)];
      },2,14,d>0);
      for(const [w,c,r] of [[.005,leather,.012],[.035,metal,.005],[.095,brass,.004]]){
        const path=[...line(9,t=>pad(w,t*(1-w),.006)),...line(14,t=>pad(w+t*(1-2*w),1-w,.006)),...line(9,t=>pad(1-w,(1-t)*(1-w),.006))];
        top.strap(c,path,r,5);
      }
      for(let j=0;j<10;j++){
        const u=.12+j*.084;
        top.strap(ivory,[[u-.042,.934],[u,.902],[u+.042,.934],[u,.966],[u-.042,.934]].map(([a,b])=>pad(a,b,.006)),.0036,4);
      }
      const flap=(u,v,h=0)=>[u*(.54-.25*v*v)-.371+.21*v*v-(model?.gown ? .062*u:0),
        1.518-.317*v+.025*(2*u-1)**2,(.218+.166*sin(v*1.8)+h-(model?.gown ? .082*u:0))*d];
      top.patch(leather,flap,12,10,d<0);
      top.strap(thread,[...line(11,t=>flap(.012,t)),...line(8,t=>flap(t,.99)),...line(11,t=>flap(.99,1-t))],.006);
      top.strap(leather,[[.25,1.44,.244*d],[.279,1.284,.315*d],[.286,1.07,.338*d],[.298,.944,.297*d],[.304,.818,.22*d],[.31,.751,.12*d],[.311,.729,0]],.04,8);
      for(let j=0;j<5;j++)top.oval(brass,-.31+.041*j,1.416,(.337-.002*j)*d,.007,.007,.004,6);
      top.strap(thread,[[-.378,1.55,.14*d],[-.336,1.628,.12*d],[-.332,1.646,.064*d],[-.332,1.652,0]],.008);
      if(!model)continue;
      stirrups.push(top.index());
      top.strap(leather,[[-.017,1.336,.374*d],[.039,1.13,.377*d],[.047,.932,.379*d]],.017);
      top.strap(steel,[[.044,.942,.377*d],[.121,.875,.39*d],[.121,.789,.39*d],[-.014,.789,.39*d],[-.014,.876,.39*d],[.044,.942,.377*d]],.013);
      reins.push(top.index());
      top.strap(leather,line(12,t=>[.201+1.009*t,1.748-.217*t,(.166-.064*t)*d]),.009);
    }
    top.finish();
    const tack=top.mesh.geometry.attributes.position,restTack=tack.array.slice();
    function pull(index,n,x,y,z){
      for(let j=index;j<index+n*6;j++)tack.setXYZ(j,restTack[3*j]+x,restTack[3*j+1]+y,restTack[3*j+2]+z);
    }
    let phase=0,tilt=0,roll=0,first=true;
    const point=new T.Vector3(),bit=new T.Vector3(),inverse=new T.Matrix4();
    function step(dt,t,p,ground,reach,listener,yaw){
      const v=min(13,Math.abs(p.speed||0)),moving=smooth(0,1.05,v);
      const gallop=smooth(6.7,10.5,v),trot=smooth(2.6,4.7,v);
      const U=cos(p.a),V=sin(p.a),base=o.position.y;
      const groundAt=(l,w)=>(ground(p.x+U*l-V*w,p.z+V*l+U*w)??base)-base;
      const gradient=atan2(groundAt(.64,0)-groundAt(-.64,0),1.28);
      const cross=atan2(groundAt(0,-.23)-groundAt(0,.23),.46);
      const k=first?1:1-Math.exp(-dt*13);first=false;
      tilt+=k*(clamp(gradient,-.55,.55)-tilt);
      roll+=k*(clamp(cross,-.21,.21)-roll);
      o.rotation.z=tilt;o.rotation.x=roll;
      const hz=min(2.45,.888+.173*v)*moving;
      phase=(phase+dt*hz)%1;
      const theta=phase*2*PI,harmonic=-(1-gallop)*sin(2*theta)+gallop*cos(theta+.8);
      const bob=.004*sin(2*t)+moving*((.012+.027*trot+.016*gallop)*harmonic-.015*trot);
      const pitch=moving*(.012+.042*gallop)*sin(theta+.1);
      const jolt=p.horseJolt||0;
      body.position.y=bob-.048*jolt;body.rotation.z=pitch+.064*jolt;
      const nod=sin(theta-.84)*moving;
      neck.rotation.z=.019*sin(1.34*t+coat)-.048*nod-.107*gallop+.14*jolt;
      poll.rotation.z=.031*sin(1.7*t)-.038*nod+.066*gallop;
      poll.rotation.y=.107*(1-moving)*sin(.79*t+.53*coat);
      const blink=1-.965*Math.max(0,1-Math.abs((t+coat*.734)%4.71-2)*9);
      for(let j=0;j<2;j++){
        ears[j].rotation.y=(j?1:-1)*(.416+.17*sin(2*t+j)+.75*Math.max(0,cos(1.73*t+j*4))**12);
        ears[j].rotation.z=.085*sin(2.3*t+j)+.26*gallop;
        eyes[j].scale.y=blink;
      }
      tail.mesh.rotation.x=.11*sin(2*t)+.087*sin(4*t);
      tail.mesh.rotation.z=-.064*max(0,sin(2.15*t))-.164*gallop-.072*moving*cos(theta);
      comb(tail,12,theta+1.9*t,.29+.71*moving,gallop);
      comb(mane,9,theta+1.3*t,.24+.76*moving,gallop);
      comb(forelock,8,theta,.23*moving,0);
      // Time of footfall in each gait. Lateral sequence at a walk, paired
      // diagonals at trot, rear pair then lead fore and suspension at gallop.
      const support=.596-.248*trot-.17*gallop;
      const stride=.5*v*support/max(.75,hz);
      o.updateWorldMatrix(true,false);
      inverse.copy(o.matrixWorld).invert();
      const incline=sin(tilt),bank=sin(roll),C=cos(tilt),R=cos(roll);
      const grounded=!v&&legs.some(l=>l.anchor);
      for(const leg of legs){
        const {front,d,x,y,z,fx,a,b,upper,knee,foot}=leg;
        const land=(d<0?0:.5-.329*gallop)+(front?.25+.25*trot-.156*gallop:0);
        const target=(phase+1-land)%1,advance=dt*hz;
        const rest=d*(front?.062:-.068)+(front?-.012:.063);
        // Keep a planted hoof fixed to the village, including in turns and
        // during gait changes. Only retime the free limb, never rewind a step.
        let pinned=leg.anchor;
        if(pinned&&hypot(pinned.x-p.x,pinned.z-p.z)>2.35){pinned=null;leg.active=false}
        if(pinned)point.copy(pinned).applyMatrix4(inverse);
        let travel=rest,lateral=z,swing=0,plant=false;
        if(!leg.active){
          leg.stance=target;
          swing=v&&!pinned?max(0,(target-support)/(1-support)):0;
          travel=pinned?point.x-.073-fx:stride*(1-2*target/support)+(1-moving)*rest;
          if(pinned)lateral=point.z;
          leg.leave=-stride+(1-moving)*rest;leg.side=z;
          leg.active=v>.01;
          plant=!swing;
        }else if(!v&&(pinned||leg.stopY<.011)){
          travel=pinned?point.x-.073-fx:leg.stopX;lateral=pinned?point.z:leg.stopZ;
          leg.active=false;plant=true;
        }else if(!v){
          // Keep the weight on the last planted feet. When stopping straight
          // from suspension, touch down with the lowest hoof first.
          const firstDown=!grounded&&legs.every(l=>leg.stopY<=l.stopY);
          leg.settle=firstDown?1:min(1,(leg.settle||0)+dt*(d>0?3.5:4.7));
          const f=smooth(0,1,leg.settle);
          travel=leg.stopX+(rest-leg.stopX)*f;
          lateral=z+(leg.stopZ-z)*(1-f);
          leg.active=f<1;
          plant=!leg.active;
        }else if(pinned){
          leg.stance+=advance;
          travel=point.x-.073-fx;
          lateral=clamp(point.z,z-.123,z+.123);
          plant=leg.stance<support&&travel>-.559&&Math.abs(z-point.z)<.119;
          if(!plant){
            swing=clamp((leg.stance-support)/(1-support),.001,advance/(1-support));
            leg.leave=clamp(travel+v*swing*(1-support)/hz,-.59,.55);
            leg.side=lateral;
          }
        }else{
          const now=support+(1-support)*leg.flight;
          const error=target-now-Math.round(target-now);
          const correction=clamp(error,-advance*.41,advance*.66);
          swing=leg.flight+(advance+correction)/(1-support);
          if(swing>=1){
            leg.stance=(swing-1)*(1-support);
            swing=0;plant=true;
            travel=stride*(1-2*leg.stance/support)+(1-moving)*rest;
            if(moving>.15&&listener&&hypot(listener.x-p.x,listener.z-p.z)<16)
              window.EngineSound?.hoof?.(p.x-listener.x,p.z-listener.z,yaw,!front,false);
          }
        }
        leg.flight=swing;
        const arc=sin(PI*swing);
        if(swing>0){
          // Blend from the actual point of toe-off to the new stride length.
          // The boundary derivatives match the ground speed on both ends.
          const f=.5-.5*cos(PI*swing),transfer=v*(1-support)/max(.75,hz);
          travel=leg.leave*(1-f)+(stride+(1-moving)*rest)*f+
            transfer*((1-swing)*swing**16-swing*(1-swing)**16);
          lateral=z+(leg.side-z)*(1-f);
        }
        const lift=v?arc**1.45*(.104+trot*.096+gallop*.064)*moving:
          leg.active?leg.stopY*(1-smooth(0,.82,leg.settle))+.068*sin(PI*leg.settle):0;
        const toe=v?arc**1.6*(-.417-.54*cos(PI*swing))*(.58+.74*trot)*moving:
          leg.active?leg.stopToe*(1-smooth(0,.75,leg.settle)):0;
        if(v){leg.settle=0;leg.stopX=travel;leg.stopY=lift;leg.stopZ=lateral;leg.stopToe=toe}
        const fxNow=fx+travel,l=fxNow+.073;
        const height=groundAt(l*C,l*incline*bank+lateral*R);
        const terrain=plant&&pinned?point.y:clamp((height+lateral*bank-l*incline*R)/(C*R),-.128,.128);
        if(!plant)leg.anchor=null;
        else if(!pinned)leg.anchor=leg.base.set(l,terrain,lateral).applyMatrix4(o.matrixWorld);
        leg.contact.position.set(l,terrain+.015,lateral);
        const shade=.39-.9*lift;leg.contact.scale.set(shade,1,.76*shade);
        const ty=.16+terrain+lift-bob;
        const goalX=fxNow*cos(pitch)+ty*sin(pitch),goalY=ty*cos(pitch)-fxNow*sin(pitch);
        const ride=travel*(front?.224:.174),dx=goalX-x-ride;
        const reachY=Math.sqrt(max(.02,(a+b-.001)**2-dx*dx));
        const locked=front?smooth(.8,.19,arc)*moving:0;
        const desired=front?y-goalY:max(y-goalY,reachY-.094);
        const drop=min(reachY,desired)+(reachY-min(reachY,desired))*locked;
        const bend=(front?-1:1)*Math.acos(clamp((dx*dx+drop*drop-a*a-b*b)/(2*a*b),-1,1));
        const angle=atan2(dx,drop)-atan2(b*sin(bend),a+b*cos(bend));
        upper.position.set(x+ride,drop+goalY,lateral);
        upper.rotation.z=angle-leg.A;
        knee.rotation.z=bend+leg.A-leg.B;
        foot.rotation.z=toe-pitch-upper.rotation.z-knee.rotation.z;
      }
      if(!model)return;
      const {body:pelvis,limbs,gown}=model,scale=pelvis.parent.scale.x;
      const lean=.057+.236*gallop+.039*moving*((1-gallop)*cos(2*theta-.43)+gallop*sin(theta-.21));
      const rise=trot*(.024+.021*harmonic)+gallop*(.025-.034*cos(theta+.35));
      pelvis.position.set((-.089+.042*gallop)/scale,(1.584+bob+rise)/scale,0);
      pelvis.rotation.set(-.88*roll,0,-lean-.72*tilt);
      for(const l of limbs){
        const {d,thigh,shin,foot}=l;
        thigh.rotation.set(-.86*d+.78*roll,0,.67+lean+tilt*.69-rise*.74);
        shin.rotation.set(.8*d,0,-.84+rise*.54);
        foot.rotation.set(.09*d,-.09*d,.502+rise*.2);
        reach(model,l,o.localToWorld(point.set(.203+(.092+.038*nod)*gallop,1.794+bob-.023*nod,.164*d)),d,1);
        const grip=l.palm?.morphTargetInfluences;
        if(grip){grip[0]=.89;grip[1]=0;grip[2]=.11}
        const i=d>0?1:0;
        body.worldToLocal(foot.localToWorld(point.set(.074,-.083,.053*d)));
        const x=point.x-.044,y=point.y-.787,z=point.z-.39*d;
        pull(stirrups[i]+6,1,.41*x,.41*y,.41*z);pull(stirrups[i]+12,7,x,y,z);
        body.worldToLocal(l.wrist.localToWorld(point.set(0,-.096,0)));
        body.worldToLocal(head.mesh.localToWorld(bit.set(1.207,1.53,.095*d)));
        for(let j=0;j<=12;j++){
          const u=j/12,fall=sin(u*PI);
          pull(reins[i]+6*j,1,point.x*(1-u)+bit.x*u-(.201+1.009*u),
            point.y*(1-u)+bit.y*u-(1.748-.217*u)-(.151-.077*gallop)*fall,
            point.z*(1-u)+bit.z*u+d*(.142*fall-.166+.064*u));
        }
      }
      tack.needsUpdate=true;
      if(gown){
        const pos=gown.geometry.attributes.position,rest=gown.userData.rest;
        for(let j=0;j<pos.count;j++){
          const x=rest[j*3],y=rest[j*3+1],z=rest[j*3+2];
          const fold=smooth(.107,-.216,y),knee=smooth(.028,-.22,y)*smooth(-.71,-.32,y);
          const front=smooth(-.17,.094,x),weight=smooth(.112,-.147,y);
          const floor=max(-.644,y*.87)+fold*max(0,.181-Math.abs(z))*(.92-.34*front)+.013*knee*front;
          // The rider stays upright across a hillside but the skirt follows
          // the saddle. Compensate for the lean at both hems, in seat space.
          const overPommel=front*smooth(.112,-.087,y)*smooth(-.359,-.192,y);
          const X=x+fold*(.058+.29*lean+.58*tilt)+knee*front*.057+.095*overPommel;
          const Y=y+(floor-y)*weight;
          const side=Math.tanh(21*z),cover=smooth(.054,-.168,y);
          const drape=z+side*(.205+.037*knee)*fold;
          const hem=Math.sign(z)*max(Math.abs(drape),(.421+.025*knee+.033*(Math.abs(z)-.176))*cover*Math.abs(side));
          pos.setXYZ(j,X,Y,hem+.093*overPommel*side-cover*(Y-X*(lean+.72*tilt))*sin(pelvis.rotation.x));
        }
        pos.needsUpdate=true;
      }
    }
    return {step,dispose(){for(const g of parts)g.dispose();body.skeleton.dispose();satin.dispose();material.dispose()}};
  }
  return {game,build,coats};
})();
