// Shared low-draw-call patrol props. Vehicles face +X, +Z is the driver's right.
// Batch rigid details into a single indexed mesh per moving piece.
window.KubachiPatrolArt=function(T,scene){
  const {PI,sin,cos}=Math,cache=new Map(),sides=[-1,1];
  const ink=0x162035,blue=0x1657a2,silver=0xb9c5cb,white=0xe8eced,black=0x151a20,brass=0xe1b467;
  const steel=0x3c4850,glass=0x31566e,green=0x566345,olive=0x677255,shadow=0x373e30;
  const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:28,specular:0x24272a,side:T.DoubleSide});
  const cube=new T.BoxGeometry(),round=new T.SphereGeometry(1,18,12),pipe=new T.CylinderGeometry(1,1,1,14);
  function place(root,m,x,y,z){m.position.set(x,y,z);root.add(m);return m}
  const group=(root,x=0,y=0,z=0)=>place(root,new T.Group(),x,y,z);
  function batch(parent,key,build){
    if(!cache.has(key)){
      const pos=[],norm=[],tint=[],ind=[],v=new T.Vector3(),c=new T.Color();
      const obj=new T.Object3D(),mat=new T.Matrix3();
      function add(shape,col,x,y,z,w,h,d,a=0,b=0,r=0){
        obj.position.set(x,y,z);obj.rotation.set(a,b,r);obj.scale.set(w,h,d);obj.updateMatrix();
        const offset=pos.length/3,{position,normal}=shape.attributes;
        mat.getNormalMatrix(obj.matrix);c.setHex(col);
        for(let j=0;j<position.count;j++){
          v.fromBufferAttribute(position,j).applyMatrix4(obj.matrix);
          pos.push(v.x,v.y,v.z);
          v.fromBufferAttribute(normal,j).applyNormalMatrix(mat);
          norm.push(v.x,v.y,v.z);tint.push(c.r,c.g,c.b);
        }
        for(const j of shape.index.array)ind.push(offset+j);
      }
      const box=(...p)=>add(cube,...p),ball=(...p)=>add(round,...p),cyl=(...p)=>add(pipe,...p);
      function rod(col,x,y,z,X,Y,Z,r){
        const dx=X-x,dy=Y-y,dz=Z-z;
        const length=Math.hypot(dx,dy,dz),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy,dz).normalize());
        const a=new T.Euler().setFromQuaternion(q);
        cyl(col,(x+X)/2,(y+Y)/2,(z+Z)/2,r,length,r,a.x,a.y,a.z);
      }
      build(box,ball,cyl,rod);
      const g=new T.BufferGeometry();
      for(const [name,a] of [['position',pos],['normal',norm],['color',tint]])g.setAttribute(name,new T.Float32BufferAttribute(a,3));
      g.setIndex(ind);cache.set(key,g);
    }
    const mesh=new T.Mesh(cache.get(key),enamel);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  let plaque;
  function insignia(){
    if(!plaque){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=84;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#0d499e';ctx.fillRect(0,0,512,84);
      ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 68px Arial';ctx.fillText('П О Л',111,67,189);ctx.fillText('И Ц И Я',365,67,252);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      plaque=new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6});
    }
    return plaque;
  }
  const panel=new T.PlaneGeometry(1,1);
  function sign(root,x,y,z,width,angle){
    const m=place(root,new T.Mesh(panel,insignia()),x,y,z);
    m.scale.set(width,width*.17,1);m.rotation.y=angle;
  }
  const blink=[0x1683ff,0xfe2638].map(color=>new T.MeshBasicMaterial({color,toneMapped:false}));
  let halo;
  function lights(root,x,y,span){
    if(!halo){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
      const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
      grad.addColorStop(0,'#fff');grad.addColorStop(.15,'#fff9');
      grad.addColorStop(.41,'#fff3');grad.addColorStop(1,'#fff0');
      ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
      const map=new T.CanvasTexture(canvas);
      halo=[0x3283ff,0xff232a].map(color=>new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    }
    for(const [i,material] of blink.entries()){
      const b=place(root,new T.Mesh(cube,material),x,y,(i-.5)*span);
      b.scale.set(.218,.106,span*.94);
      const lens=place(root,new T.Mesh(round,material),x,y,(i-.5)*span*1.88);
      lens.scale.set(.11,.053,.076);
      for(const s of sides)place(root,new T.Sprite(halo[i]),x+s*.12,y+.018,(i-.5)*span*1.46).scale.set(.88,.61,1);
    }
  }
  function patrol469(model){
    const shell=model.root.children[0],body=shell.children[0].material[0];
    const original=body.onBeforeCompile;
    body.customProgramCacheKey=()=> 'patrol-469-1';
    body.onBeforeCompile=shader=>{
      original(shader);
      shader.uniforms.paintColor.value.setHex(0xecefe9);shader.uniforms.repaint.value=1;
      shader.uniforms.badge= {value:insignia().map};
      // Put the decal directly on the enamel, preserving window cutouts,
      // pressed panel seams, door handles, arches and the factory lighting.
      shader.fragmentShader='uniform sampler2D badge;\n'+shader.fragmentShader.replace('float cobalt=',`
        float flank=abs(local.z)>.732&&local.x<1.843?1.:0.;
        float back=local.x<-1.87?1.:0.;
        if(trim>.25&&(flank+back)>.5){
          float h=abs(local.y-.992);
          float feather=clamp(fwidth(h)*.85,.003,.065);
          tint=mix(tint,vec3(.019,.16,.53),1.-smoothstep(.111-feather,.111+feather,h));
          tint=mix(tint,vec3(.006,.064,.36),1.-smoothstep(.093-feather,.093+feather,h));
          float u=(local.x+.16)*sign(local.z)-.086;
          vec2 uvLabel=vec2(u,local.y-.998)/vec2(1.215,.154)+.5;
          if(back<.5&&all(greaterThan(uvLabel,vec2(0.)))&&all(lessThan(uvLabel,vec2(1.))))
            tint=texture2D(badge,uvLabel).rgb;
        }
        float cobalt=`);
    };
    batch(shell,'patrol-rack',(box,ball,cyl,rod)=>{
      for(const s of sides){
        box(steel,.056,2.017,.62*s,.138,.119,.052);
        box(black,.056,1.968,.62*s,.18,.024,.128);
        rod(black,.056,2.052,.63*s,.055,1.932,.773*s,.013);
      }
      box(black,.056,2.078,0,.238,.044,1.278);
      box(silver,.056,2.105,0,.231,.016,1.25);
      box(white,.056,2.164,0,.23,.112,.175);
      for(let i=-2;i<=2;i++)box(black,.173,2.162+i*.014,0,.01,.008,.137);
      rod(black,-1.436,1.99,.514,-1.604,2.689,.515,.006);
    });
    lights(shell,.056,2.17,.613);
  }
  function uniform(model){
    // Use dedicated fabric on this instance, leaving cached villagers unchanged.
    const jacket=model.body.children[0]?.material,sleeve=model.limbs[0].sleeve.material;
    const navy=new T.MeshPhongMaterial({color:0x34455c,shininess:7,specular:0x101415,side:T.DoubleSide});
    model.body.traverse(o=>{if(o.material===sleeve||o.material===jacket)o.material=navy});
    if(model.gown)model.gown.material=navy;
    const cleanup=()=>{};
    cleanup.dispose=()=>navy.dispose();
    batch(model.head,'peak',(box,ball,cyl)=>{
      cyl(ink,0,.075,0,.115,.042,.102);
      cyl(0x982e33,0,.098,0,.121,.007,.106);
      ball(ink,.008,.116,0,.137,.044,.119,0,0,.095);
      ball(0x131821,.102,.054,0,.081,.008,.097,0,0,-.086);
      ball(brass,.119,.093,0,.009,.021,.016);
      ball(0x974134,.126,.093,0,.005,.012,.009);
    });
    batch(model.body,'vest',(box,ball,cyl,rod)=>{
      cyl(ink,0,.217,0,.139,.247,.174);
      cyl(ink,0,.329,0,.135,.105,.189);
      ball(ink,0,.362,0,.127,.079,.209);
      for(const s of sides){
        box(ink,.014,.408,.112*s,.139,.063,.063);
        box(0x953430,.014,.442,.112*s,.1,.006,.056);
        for(let i=0;i<2;i++)box(brass,.045-.036*i,.446,.112*s,.015,.008,.015);
        box(steel,.128,.205,.055*s,.037,.091,.074);
        box(black,.147,.229,.055*s,.009,.029,.076);
        box(black,.016,.078,.157*s,.073,.096,.035);
        box(brass,.137,.351,.067*s,.007,.024,.039);
      }
      cyl(black,0,.094,0,.144,.054,.178);
      box(brass,.143,.094,0,.008,.039,.061);
      box(black,.129,.317,-.079,.031,.079,.048);
      rod(ink,.142,.35,-.078,.108,.465,-.078,.006);
      cyl(0xa7b9be,0,.27,0,.14,.013,.18);
    });
    sign(model.body,-.139,.339,0,.245,-PI/2);
    sign(model.body,.142,.302,.02,.147,PI/2);
    return cleanup;
  }
  let target;
  function armor(o,model){
    model.root.visible=false;
    batch(o,'tracked',(box,ball,cyl,rod)=>{
      box(shadow,0,.606,0,3.77,.56,1.66);
      box(green,-.1,.943,0,3.77,.257,1.91);
      box(olive,1.731,.96,0,.797,.103,1.74,0,0,-.335);
      box(green,1.93,.614,0,.455,.115,1.49,0,0,.66);
      for(const s of sides){
        const z=s*1.014;
        box(black,0,.457,z,3.27,.697,.377);
        box(black,0,.038,z,3.218,.062,.363);
        for(const d of sides)cyl(black,d*1.633,.441,z,.399,.383,.399,PI/2);
        box(olive,0,.927,z,4.122,.082,.432);
        for(let i=-17;i<=17;i++){
          const x=i*.11;
          box(steel,x,.049+.44*Math.max(0,Math.abs(x)-1.606),z,.077,.096,.404);
        }
        for(let i=-2;i<=2;i++){
          const x=i*.744;
          box(green,x,.781,z*1.197,.738,.252,.08);
          box(i%2?olive:shadow,x,.792,z*1.242,.664,.163,.045);
          for(const d of sides)box(silver,x+.248*d,.818,z*1.266,.022,.022,.011);
        }
        for(const i of [0,1,2]){
          const x=-.86-.406*i;
          box(olive,x,1.086,z*.803,.379,.236,.379);
          box(shadow,x,1.209,z*.803,.383,.033,.399);
          box(brass,x,1.108,z*1.001,.084,.05,.014);
        }
        box(steel,1.737,1.055,.775*s,.249,.181,.313);
        cyl(0xffedbc,1.867,1.059,.77*s,.066,.017,.066,0,0,PI/2);
        rod(steel,2,.754,.551*s,2.148,.722,.551*s,.039);
        box(0x98222b,-2,.994,s*.793,.051,.058,.129);
      }
      for(let i=0;i<8;i++)box(shadow,-1.89+i*.088,1.091,0,.054,.032,.955);
      cyl(shadow,.05,1.119,0,.792,.138,.792);
    });
    const wheels=batch(o,'running-gear',(box,ball,cyl)=>{
      // All running gear spins around local +Z, with identical pitch on each side.
      cyl(0x24292a,0,0,0,.295,.117,.295,PI/2);
      cyl(green,0,0,0,.243,.143,.243,PI/2);
      cyl(shadow,0,0,0,.179,.159,.179,PI/2);
      cyl(olive,0,0,0,.101,.178,.101,PI/2);
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        cyl(0x8c8a71,.139*cos(a),.139*sin(a),0,.018,.185,.018,PI/2);
      }
    });
    o.remove(wheels);
    const rolling=new T.InstancedMesh(wheels.geometry,enamel,12);o.add(rolling);
    rolling.instanceMatrix.setUsage(T.DynamicDrawUsage);rolling.frustumCulled=false;
    const dome=group(o,.09,1.192,0);
    batch(dome,'turret',(box,ball,cyl,rod)=>{
      ball(green,-.13,.177,0,1.144,.396,.881);
      cyl(olive,-.07,.342,0,.794,.273,.694);
      for(const s of sides){
        for(let i=0;i<7;i++){
          const a=i*.418+.24;
          box(i%2?olive:green,cos(a)*1.076-.134,.245,sin(a)*.832*s,.135,.281,.34,0,-a*s,-.176);
        }
        for(let i=0;i<3;i++)cyl(steel,.37-i*.139,.489,.59*s,.057,.224,.057,0,0,-.58);
      }
      cyl(shadow,-.328,.556,.267,.301,.136,.301);
      cyl(green,-.328,.649,.267,.282,.063,.282);
      box(steel,.172,.55,-.358,.223,.153,.227);
      box(black,.287,.577,-.358,.016,.081,.137);
      rod(black,-.868,.389,-.247,-.989,1.667,-.247,.014);
      box(shadow,-1.086,.409,0,.424,.369,1.348);
      for(const z of [-.5,0,.5])box(steel,-1.308,.409,z,.034,.368,.037);
      cyl(shadow,.923,.281,0,.216,.428,.216,0,0,PI/2);
      rod(green,1,.28,0,2.712,.406,0,.082);
      rod(olive,1.31,.305,0,1.717,.336,0,.115);
      rod(steel,2.465,.389,0,2.806,.412,0,.101);
      rod(black,2.802,.412,0,2.813,.413,0,.075);
    });
    let phase=0;
    const dummy=new T.Object3D();
    const animate=(dt,p)=>{
      model.root.visible=false;
      phase-=dt*p.speed/.29;
      for(let j=0;j<12;j++){
        dummy.position.set(((j%6)-2.5)*.617,.356,j<6?-1.172:1.172);
        dummy.rotation.z=phase;dummy.updateMatrix();rolling.setMatrixAt(j,dummy.matrix);
      }
      rolling.instanceMatrix.needsUpdate=true;
      if(!target)return;
      const diff=p.a-Math.atan2(target.z-p.z,target.x-p.x)-dome.rotation.y;
      dome.rotation.y+=Math.atan2(sin(diff),cos(diff))*Math.min(dt*1.98,1);
    };
    animate.dispose=()=>rolling.dispose?.();
    return animate;
  }
  function helicopter(){
    const craft=group(scene);
    batch(craft,'rotorcraft',(box,ball,cyl,rod)=>{
      ball(white,0,0,0,2.385,.988,1.001);
      ball(blue,.035,-.346,0,2.163,.729,1.022);
      ball(0x2d5269,1.14,.115,0,1.51,.84,.943);
      ball(white,1.066,-.587,0,1.416,.407,.739);
      ball(white,0,1,0,1.616,.454,.716);
      for(const s of sides){
        ball(glass,-.58,.223,.889*s,.666,.396,.204);
        // Reinforce the windscreen and the side panel along their curvature.
        for(let i=0;i<8;i++){
          const a=i*.142-.435,b=a+.142;
          rod(white,1.97,.115+.712*sin(a),s*.799*cos(a),1.97,.115+.712*sin(b),s*.799*cos(b),.034);
          rod(steel,1.14+1.292*sin(a),.571,s*.804*cos(a),1.14+1.292*sin(b),.571,s*.804*cos(b),.027);
        }
        box(blue,-.349,-.332,1.046*s,1.648,.373,.113);
        box(steel,-.349,-.551,1.043*s,1.638,.032,.023);
        box(steel,-.476,.033,1.081*s,.218,.032,.018);
        for(let j=0;j<6;j++)box(silver,-1.301+j*.29,-.595,s*.937,.035,.036,.081);
        box(steel,-.63,.219,s*1.09,.066,.742,.024);
        rod(white,.41,.814,.629*s,.709,-.525,.94*s,.048);
        rod(steel,1.57,.944,.074*s,2.376,.574,.429*s,.026);
        rod(black,-1.5,.943,.398*s,-2.146,1.14,.493*s,.187);
        rod(steel,-1,-.674,.523*s,-1,-1.513,1.19*s,.071);
        rod(steel,1.09,-.674,.466*s,1.09,-1.513,1.19*s,.071);
        rod(black,-2,-1.526,1.19*s,1.975,-1.526,1.19*s,.074);
        rod(black,1.975,-1.526,1.19*s,2.46,-1.317,1.19*s,.074);
        for(let i=0;i<6;i++)box(steel,-1.22+i*.12,1.12,.613*s,.046,.297,.051,0,0,-.137);
      }
      for(let i=0;i<9;i++){
        const a=i*.23-.741,b=a+.23;
        rod(steel,1.14+1.474*cos(a),-.124,.935*sin(a),1.14+1.474*cos(b),-.124,.935*sin(b),.038);
        rod(white,1.141+1.515*cos(a),.116+.843*sin(a),0,1.141+1.515*cos(b),.116+.843*sin(b),0,.041);
      }
      rod(blue,-1.572,.042,0,-4.279,.586,0,.339);
      rod(white,-3.75,.49,0,-6.689,.961,0,.252);
      box(blue,-6.439,1.359,0,.747,2.717,.216,0,0,.336);
      box(white,-6.818,2.547,0,.75,.204,.227,0,0,.336);
      box(white,-5.125,.797,0,.664,.103,2.852);
      cyl(steel,0,1.422,0,.124,.995,.124);
      cyl(steel,0,1.737,0,.288,.14,.288);
      ball(black,1.026,-1.044,0,.239,.243,.236);
    });
    for(const s of sides)sign(craft,-.349,-.332,1.119*s,1.458,s>0?0:PI);
    const rotor=group(craft,0,1.884,0),tail=group(craft,-6.585,1.619,.246);
    batch(rotor,'rotor',box=>{
      for(const s of sides){
        box(black,2.827*s,0,0,5.709,.046,.217);
        box(black,0,0,2.827*s,.217,.046,5.709);
        box(brass,5.655*s,0,0,.314,.048,.217);
        box(brass,0,0,5.655*s,.217,.048,.314);
      }
    });
    batch(tail,'tail',box=>{
      box(black,0,0,0,2.239,.131,.052);
      box(black,0,0,0,.131,2.239,.052);
    });
    const cone=new T.CylinderGeometry(.181,3.33,1,22,1,true);
    cone.translate(0,-.5,0);
    const beam=place(craft,new T.Mesh(cone,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
      vertexShader:'varying float y;void main(){ y=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:'varying float y;void main(){ gl_FragColor=vec4(1.,.94,.79,.072+.36*pow(y,5.)); }'
    })),1.026,-1.104,0);
    place(craft,new T.Mesh(round,new T.MeshBasicMaterial({color:0xfff7cf})),1.026,-1.204,0).scale.set(.179,.116,.179);
    const dir=new T.Vector3(),down=new T.Vector3(0,-1,0),q=new T.Quaternion();
    return (p,dt,t)=>{
      const c=p.chopper||p.convoyHeli;
      craft.visible=!!c&&!p.inside;
      if(!craft.visible)return;
      craft.position.set(c.x,c.y+.136*sin(t*2.3),c.z);
      craft.rotation.set(.052*sin(t),-c.a,-.062,'YXZ');
      rotor.rotation.y+=dt*31;tail.rotation.z+=dt*48;
      dir.set(c.tx??p.x,c.ty??p.airY??p.roadY??p.footY??c.y-15,c.tz??p.z).sub(craft.position);
      dir.applyQuaternion(q.copy(craft.quaternion).invert()).sub(beam.position);
      beam.scale.y=Math.max(.1,dir.length());
      beam.quaternion.setFromUnitVectors(down,dir.normalize());
    };
  }
  let fly,clock=0;
  let ribbon;
  function barrier(s,ground){
    if(!s||s[3]>9){if(ribbon)ribbon.visible=false;return}
    if(!ribbon){
      ribbon=group(scene);
      for(let i=0;i<20;i++){
        batch(ribbon,'barrier',(box,ball,cyl)=>{
          for(const d of [-1,1])box(black,0,.026,0,.045,.036,.381,0,d*.8);
          box(0xffa80d,0,.056,0,.16,.038,.108);
          for(const j of [-1,0,1])cyl(silver,.076*j,.102,0,.014,.132,.014,0,0,j*.28);
        });
      }
    }
    ribbon.visible=true;
    const [x,z,a,t,length=5.06]=s,travel=Math.min(1,Math.max(0,(t-.21)/.83));
    const y=ground(x,z)??0;
    for(const [i,m] of ribbon.children.entries()){
      const d=(i+.5)*(length/20)*travel,X=x-sin(a)*d,Z=z+cos(a)*d;
      const floor=ground(X,Z)??y;
      m.position.set(X,floor+(1-travel)*1.16+.37*sin(PI*travel)*(i/19),Z);
      m.rotation.set(0,-a,PI*2*(1-travel));
      m.scale.z=Math.max(.07,travel*length/5.06);
    }
  }
  function update(p,dt,ground){
    barrier(p.inside?null:p.roadTrap,ground);
    target=p;clock+=dt;
    if((p.chopper||p.convoyHeli)&&!fly)fly=helicopter();
    fly?.(p,dt,clock);
    const frame=p.wanted||p.patrolRide?Math.floor(clock*11)%8:7;
    if(halo){
      halo[0].opacity=frame===0||frame===2 ? .99:.06;
      halo[1].opacity=frame===4||frame===6 ? .99:.06;
    }
    blink[0].color.setHex(frame===0||frame===2?0x7fcaff:0x1749af);
    blink[1].color.setHex(frame===4||frame===6?0xffb2ac:0xbe121c);
  }
  function decorate(o,model,p){
    if(p.police==='officer')return uniform(model);
    if(p.police==='uaz')patrol469(model);
    if(p.police==='tank')return armor(o,model);
  }
  // Shared geometry, attached to the palm only while a service order is active.
  function wrench(wrist){
    return batch(wrist,'spanner',(box,ball,cyl,rod)=>{
      rod(silver,-.06,-.079,0,.185,-.092,0,.014);
      rod(ink,-.04,-.08,0,.077,-.086,0,.017);
      for(const s of sides){
        rod(silver,.17,-.092,0,.19,-.092,s*.029,.012);
        rod(silver,.19,-.092,s*.029,.23,-.092,s*.029,.012);
      }
      cyl(steel,-.061,-.079,0,.024,.018,.024);
    });
  }
  return {decorate,update,wrench};
};
