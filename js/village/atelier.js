// Shared visual recipe for the player's car, park, grid, friends and showroom.
// Small integers travel in the existing pose packet. No client meshes or URLs.
window.KubachiTrim=(()=>{
  const paints=['','9b3130','415f7b','566747','bb9b61','303338','673451','e6e0d4','0a5954','f07a26','2545c6','771633','9fbd2f','4b338d','2d9bae','101219'];
  const colors=['#b3b4ad','#b93d3d','#6387ad','#6e8750','#dbb273','#373842','#92486a','#f5eee4','#167e77','#ff8127','#3751d7','#a01a48','#bbdd42','#6142ad','#38b8d1','#101219'];
  const names=['Заводской','Вишня','Байкал','Олива','Шампань','Графит','Слива','Слоновая кость','Малахит','Мандарин','Ультрамарин','Гранат','Лайм','Аметист','Лазурь','Обсидиан'];
  const ink=[0xffedce,0x10151d,0xd28954,0x34e2c9,0xf43438,0xffca21,0x3d73ff,0xf272ce];
  const glow=[0,0x79e7ff,0x41ffc9,0xff3636,0x455eff,0xffa239,0xd158ff,0xffedcf];
  const fabrics=[0,0x241e22,0x773b27,0xb12231,0xe6cda1,0x124d49,0x1f3b62,0xd5d9dd];
  const decor=[0,0x181920,0x744427,0xba823c,0xba2736,0x19786d,0xa9afb9,0xf6ede2];
  // Keep the original low 24 bits. JSON and int8 can carry all 48 bits,
  // JS bitwise operators only work on a single field at a time.
  const fields={coat:[0,3],wrap:[2,7],ink:[5,7],rim:[8,3],alloy:[10,3],wing:[12,3],sill:[14,3],glow:[16,7],roof:[19,1],tone:[20,15],
    seat:[24,7],fascia:[27,7],wheel:[30,7],seam:[33,7],light:[36,7],quilt:[39,3],vinyl:[41,1],edge:[42,3],panel:[44,3],pipe:[46,3]};
  const get=(code,part)=>Math.floor((code||0)/2**fields[part][0])&fields[part][1];
  const put=(code,part,v)=>(code||0)+((v&fields[part][1])-get(code,part))*2**fields[part][0];
  const paint=(base,code)=>get(code,'tone')>=7?get(code,'tone'):base;
  const hex=(base,code)=>parseInt(paints[paint(base,code)]||'ffffff',16);
  const glsl=`
    uniform vec4 tuning;
    uniform vec3 accent;
    uniform vec4 seatTone;
    float inlay(float q,float w){return 1.-smoothstep(w-.004,w+.004,abs(q));}
    vec3 raceArt(vec3 c,vec3 q,float strength){
      if(tuning.y>0. && q.y>tuning.y)c=mix(c,vec3(.012,.015,.019),strength);
      if(tuning.w>1.5){
        float f=sin(dot(q,vec3(.94,1.95,1.24)));
        c=mix(c,c*(vec3(1.)+.36*vec3(f,-f*.45,-f)),strength*.85);
      }
      if(tuning.x<.5||strength<.01)return c;
      float x=q.x,y=q.y,z=abs(q.z),h=y-.59+.056*x;
      float sides=smoothstep(tuning.z*.66,tuning.z*.89,z);
      float mask=0.;
      if(tuning.x<1.5){
        mask=max(inlay(q.z-.21,.136),inlay(q.z-.394,.015))*step(.42,y);
      }else if(tuning.x<2.5){
        mask=max(inlay(h,.075),inlay(h-.117,.011))*sides;
      }else if(tuning.x<3.5){
        float v=x-y*.77;
        mask=max(inlay(v+.79,.069),max(inlay(v+.52,.069),inlay(v+1.06,.069)))*sides*step(.27,y);
      }else if(tuning.x<4.5){
        mask=max(inlay(h-.19*sin(x*2.7),.10),inlay(h-.19*sin(x*2.7)-.15,.014))*sides;
      }else if(tuning.x<5.5){
        vec2 tile=vec2(x-.36*y,h)*9.;
        mask=mod(floor(tile.x)+floor(tile.y),2.)*inlay(h,.18)*sides;
      }else if(tuning.x<6.5){
        float v=abs(fract(x*3.)-.5)*.35;
        mask=max(inlay(abs(h)-v,.016),max(inlay(h,.033),inlay(abs(h)-.205,.011)))*sides;
      }else if(tuning.x<7.5){
        mask=max(inlay(abs(q.z)-.49,.05),inlay(abs(q.z)-.59,.011))*step(.45,y);
        mask=max(mask,step(.38,y)*sides*smoothstep(-.76,-.71,x+y*.83)*smoothstep(-.24,-.19,-x-y*.83));
      }else if(tuning.x<8.5){
        mask=inlay(h+.13-.17*abs(x+.28),.083)*sides;
      }else if(tuning.x<9.5){
        float k=abs(fract(x*1.36+.16)-.5);
        mask=inlay(h+.26-.74*k,.052)*sides;
      }else if(tuning.x<10.5){
        mask=max(inlay(abs(q.z)-.29,.017),inlay(q.z,.203))*step(.38,y);
      }else if(tuning.x<11.5){
        mask=inlay(h,.218)*sides*step(.56,fract(x*4.-h*3.3));
      }else if(tuning.x<12.5){
        mask=(1.-smoothstep(.245,.252,length(vec2(x-.24,h))))*sides;
      }else if(tuning.x<13.5){
        mask=inlay(abs(h-.07*cos(x*5.))-.096,.038)*sides;
      }else if(tuning.x<14.5){
        mask=inlay(h,.26)*sides*step(.38,fract(x*2.2-abs(h)*2.6));
      }else{
        float f=abs(fract(4.*(x+h))-.5)+abs(fract(4.*(x-h))-.5);
        mask=inlay(f-.54,.12)*sides*inlay(h,.24);
      }
      return mix(c,accent,mask*strength);
    }`;
  function setup(T,n,shell,root,wheels,L,W,H,B,F,R,O,r,width){
    const tuning={value:new T.Vector4()},accent={value:new T.Color()},seatTone={value:new T.Vector4(0,0,0,-1)},parts=[];
    let code=-1;
    function clear(){
      for(const m of parts){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
      parts.length=0;
    }
    // Merge all coloured components of each rigid assembly into one draw.
    function assembly(parent){
      const pos=[],normal=[],rgb=[];
      function add(g,color,x,y,z,rx=0,ry=0,rz=0){
        const c=new T.Color(color);
        g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
        const a=g.attributes;
        for(let i=0;i<(g.index?.count||a.position.count);i++){
          const k=g.index?g.index.getX(i):i;
          pos.push(a.position.getX(k),a.position.getY(k),a.position.getZ(k));
          normal.push(a.normal.getX(k),a.normal.getY(k),a.normal.getZ(k));
          rgb.push(c.r,c.g,c.b);
        }
        g.dispose();
      }
      return {add,box:(color,x,y,z,l,h,w,angle=0)=>add(new T.BoxGeometry(l,h,w),color,x,y,z,0,0,angle),
        finish(){
          if(!pos.length)return;
          const g=new T.BufferGeometry();
          for(const [k,arr] of [['position',pos],['normal',normal],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(arr,3));
          const m=new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:55,specular:0x464747}));
          m.receiveShadow=true;parent.add(m);parts.push(m);return m;
        }};
    }
    function update(value=0){
      if(code===value)return;
      code=value;clear();
      const cfg=Object.fromEntries(Object.keys(fields).map(k=>[k,get(code,k)]));
      const seat=new T.Color(fabrics[cfg.seat]);
      seatTone.value.set(seat.r,seat.g,seat.b,cfg.quilt+(cfg.seat?4:0));
      tuning.value.set(cfg.wrap+8*cfg.vinyl,cfg.roof?H*.877:0,W/2,cfg.coat);
      const trim=ink[cfg.ink],dark=0x181d22;
      accent.value.setHex(trim);
      for(const w of wheels)if(w.originalRim)w.originalRim.visible=!cfg.rim;
      if(!code)return;
      const {add,box,finish}=assembly(shell);
      if(cfg.wing){
        // Liftbacks mount above the rear glass. Saloons sit on the boot lid.
        const heights=[.886,1.337,.922,1.602,1.108,1.893,1.598,2.012,2.201,.932,1.010,.958];
        const x=-L*.5+[.25,.80,.25,.55,.25,.35,.70,.30,.35,.25,.25,.25][n];
        const y=heights[n],span=W*(cfg.wing===3?.92:.81),h=cfg.wing===1?.048:cfg.wing===2?.158:.256;
        for(const s of [-1,1]){
          box(dark,x,y+h*.5-.04,s*span*.32,.064,h+.122,.039,-.29);
          if(cfg.wing>1)box(trim,x-.048,y+h,s*span*.5,.25,.117,.019,.08);
        }
        box(dark,x-.046,y+h,0,cfg.wing===1?.134:.226,.043,span,.08);
        box(trim,x-(cfg.wing===1?.11:.156),y+h-.004,0,.009,.02,span,.08);
      }
      if(cfg.sill){
        const level=[.22,.195,.196,.309,.174,.31,.245,.355,.305,.187,.152,.152][n];
        const x=L*.5-O-B*.5,length=B-2*r-.11;
        for(const s of [-1,1]){
          box(dark,x,level+.018,s*(W*.5-.057),length,.145,.174);
          box(trim,x,level-.035,s*(W*.5+.029),length,.022,.019);
          if(cfg.sill>1){
            // Wrap a shallow lip around the rounded bumper corners.
            const lip=(h,depth,y,u,color)=>{
              const g=new T.BoxGeometry(depth,h,W*.812,1,1,16),a=g.attributes.position;
              for(let i=0;i<a.count;i++){
                const v=Math.abs(a.getZ(i))/(W*.406);
                a.setX(i,a.getX(i)-s*(.014+.096*v*v+.058*v**6));
                a.setY(i,a.getY(i)+.034*v**4);
              }
              g.computeVertexNormals();
              add(g,color,s*(L*.5-u),y,0);
            };
            lip(.047,.215,level+.012,.087,dark);
            lip(.121,.146,level+.082,.136,0x202429);
            lip(.014,.016,level-.004,-.018,trim);
          }
          if(cfg.sill===3)for(let i=0;i<3;i++)box(dark,x-length*.5+.135+i*.11,level+.067,s*(W*.5+.008),.048,.158,.028,-.47);
        }
        if(cfg.sill===3)for(let i=-2;i<3;i++)box(dark,-L/2+.102,level-.018,i*.135,.168,.082,.024,-.13);
      }
      finish();
      if(cfg.rim){
        // A dished wheel face underneath the lip, attached to the spinning
        // element of the axle. Steering, suspension and punctures remain intact.
        const rad=n>=10?(n===11?.27:.24):r*(cfg.rim===3?.616:.705),tint=[0xd3d5d8,0x414049,0xba843c,trim][cfg.alloy];
        const mesh=assembly(new T.Group()),ring=(color,R,t,z)=>mesh.add(new T.TorusGeometry(R,t,5,36),color,0,0,z);
        const face=(color,R,z)=>mesh.add(new T.CylinderGeometry(R,R,.012,32),color,0,0,z,Math.PI/2);
        face(0x101318,rad,.006);
        ring([tint,trim,0xf7f3df,0x111318][cfg.edge],rad,.013,.017);ring(0x686a6d,rad*.77,.006,.014);
        const spokes=[0,5,10,8][cfg.rim];
        for(let i=0;i<spokes;i++){
          const a=2*Math.PI*i/spokes,dx=Math.cos(a),dy=Math.sin(a);
          mesh.box(tint,rad*dx*.55,rad*dy*.55,.02,rad*.89,rad*(cfg.rim===1?.21:cfg.rim===2?.089:.254),.017,a+(cfg.rim===2?.13:0));
          if(cfg.rim===3)mesh.box(0x17191a,rad*dx*.63,rad*dy*.63,.03,rad*.4,.013,.004,a);
        }
        face(tint,rad*.264,.029);face(dark,rad*.123,.039);
        if(cfg.rim===3)ring(trim,rad*.925,.006,.031);
        const unit=mesh.finish();
        for(const [i,w] of wheels.entries()){
          const target=w.tyre||w.spin,side=w.side||Math.sign(w.hub.position.z);
          const o=i?unit.clone():unit;
          if(i)parts.push(o);
          o.scale.z=side;o.position.z=side*(n===11?.135:n===10?.124:width*.5+([2,4,5,6,8].includes(n)?.035:.013));
          target.add(o);
        }
      }
      if(cfg.glow){
        const shader=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
          uniforms:{lightTint:{value:new T.Color(glow[cfg.glow])}},
          vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:'varying vec2 v;uniform vec3 lightTint;void main(){vec2 q=max(abs(v)-vec2(.5,.27),vec2(0.))*vec2(2.,1.4);gl_FragColor=vec4(lightTint,.59*pow(1.-smoothstep(0.,1.,length(q)),2.));}'});
        const o=new T.Mesh(new T.PlaneGeometry(L*1.39,W*2.14),shader);
        o.rotation.x=-Math.PI/2;o.position.y=.054;root.add(o);parts.push(o);
      }
    }
    return {tuning,accent,seatTone,update,dispose:clear};
  }
  return {setup,glsl,fabrics,decor,paint,hex,get,put,ink,glow,names,colors};
})();
