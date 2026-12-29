// A single indexed skin per hand. Morph between poses solved on the anatomical
// finger chains in hand_studio.py; all residents of a given build share buffers.
window.KubachiHands=function(T,library,exposed){
  const clamp=x=>Math.max(0,Math.min(1,x));
  const high=(lo,hi,x)=>{const y=clamp((x-lo)/(hi-lo));return y*y*(3-2*y)};
  const {sin,cos,exp,PI}=Math,geometries=new Map(),skin=new Map();
  function geometry(id){
    if(geometries.has(id))return geometries.get(id);
    const rest=library.get(id);
    if(!rest)throw Error('The resident library is missing wrist '+id);
    // Older cached packs contain only rest and running shapes. Use their
    // matching topology until the new pack arrives, without swapping meshes.
    const poses=[2,4,6].map(offset=>{
      const g=library.get(id+offset);
      return g?.attributes.position.count===rest.attributes.position.count?g:rest;
    });
    rest.setAttribute('handChart',rest.attributes.position);
    rest.morphTargetsRelative=false;
    for(const name of ['position','normal'])rest.morphAttributes[name]=poses.map(g=>g.attributes[name]);
    rest.computeBoundingBox();rest.computeBoundingSphere();
    geometries.set(id,rest);return rest;
  }
  function skinSurface(i){
    if(skin.has(i))return skin.get(i);
    const m=exposed(i,true),compile=m.onBeforeCompile.bind(m);
    const previous=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>previous+'-articulated-hands';
    m.onBeforeCompile=s=>{
      compile(s);
      s.uniforms.weathered={value:[.13,.60,.34,.06,.88,.51][i]};
      s.vertexShader='attribute vec3 handChart;\nvarying vec3 anatomy;\n'+s.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nanatomy=handChart*vec3(1000.,-1000.,1000.);');
      s.fragmentShader='varying vec3 anatomy;\nuniform float weathered;\n'+s.fragmentShader;
      s.fragmentShader=s.fragmentShader.replace('#include <output_fragment>',
        `
        vec3 direction=normalize(vViewPosition);
        float grazing=1.-clamp(abs(dot(direction,normal)),.0,1.);
        float horn=smoothstep(.041,.085,vColor.b-vColor.g)*smoothstep(.75,.91,vColor.r);
        float sheen=pow(clamp(dot(normal,normalize(direction+vec3(-.17,.5,.8))),.0,1.),37.);
        // Rest coordinates let submillimetre detail follow a bending knuckle.
        float x=anatomy.x,u=anatomy.y,z=anatomy.z;
        vec2 chart=vec2(x+.59*z,u-.37*z);
        float pixel=max(length(dFdx(chart)),length(dFdy(chart)));
        float nearSkin=1.-smoothstep(.86,2.14,pixel);
        float pores=fract(52.982*fract(dot(floor(chart*1.48),vec2(.06711,.00583))));
        float mottle=sin(x*.65+u*.36+cos(z*1.34))*cos(u*.71+.57*z);
        float dorsal=smoothstep(4.,14.,z)*smoothstep(7.,27.,u)*(1.-smoothstep(66.,95.,u));
        float path=x-.119*u-2.6*sin(.082*u+.4+weathered);
        float vein=min(abs(path),abs(path-18.+.33*u+1.77*sin(u*.167)));
        float ripple=cos(x*.18+.48*sin(z*.28))*.32+sin(x*.65+u*.1)*.18;
        float crease=abs(u-15.4-.105*x-ripple*2.5);
        float fold=(1.-smoothstep(.04,1.05,crease))*(1.-smoothstep(-6.,2.,z));
        float horizon=clamp(dot(normal,normalize(vec3(-.46,.68,.51))),-.62,1.);
        float rim=grazing*grazing;
        outgoingLight*=.93+.138*horizon+.034*nearSkin*(pores-.5)+(.007+.009*weathered)*mottle;
        outgoingLight*=1.-dorsal*(1.-smoothstep(.36,1.66,vein))*vec3(.047,.022,.017)*(.51+weathered);
        outgoingLight*=1.-.069*fold*nearSkin;
        outgoingLight*=1.-.17*(1.-smoothstep(-.1,16.,u));
        outgoingLight+=vec3(.047,.021,.016)*rim;
        outgoingLight+=vec3(.017,.013,.009)*sheen*(.65+.35*pores);
        outgoingLight+=vec3(.134,.128,.116)*sheen*(.048+.88*horn);
        #include <output_fragment>`);
    };
    skin.set(i,m);return m;
  }
  function create(wrist,i,d){
    const female=i===0||i===1||i===3,id=female?1:2;
    const palm=new T.Mesh(geometry(id),skinSurface(i));
    palm.name=d>0?'Right hand':'Left hand';palm.scale.z=d;
    palm.castShadow=palm.receiveShadow=true;
    palm.userData={female,side:d,phase:.331*i+1.79*d,lastDance:-1};
    // Dedicated grip keeps the nail surfaces and thumb pad intact. Its rim
    // dimensions are adjusted to the selected wheel in coachwork.js.
    palm.steeringGrip=library.get(id+8);
    wrist.add(palm);
    return palm;
  }
  function pose(palm,dt,time,phase,pace,stride,action){
    const state=palm.userData,{side:d,phase:offset,female}=state;
    const values=palm.morphTargetInfluences,wrist=palm.parent;
    const oscillation=sin(1.54*time+offset),swing=d*sin(phase-.31)*stride;
    let angle=.077+.047*oscillation+.08*stride+.048*swing;
    let flex=.013*oscillation+.079*swing,roll=.033*d*cos(1.52*time+offset);
    const beat=time*2*PI*128/60;
    if(action==='dance'){
      const accent=sin(.5*beat+offset*.23),shake=sin(beat+.53*d);
      // Keep the leading fingers extended; on a strong beat one wrist
      // flexes as the opposite hand opens in the wedding dance.
      angle=female?-.5-.24*accent-.12*shake:-.24-.44*accent-.08*shake;
      flex=(female?.187:.104)*accent+.037*shake;
      roll=d*(.147+.123*shake);
      dt=state.lastDance<0?1/30:Math.min(.09,Math.abs(time-state.lastDance));
      state.lastDance=time;
    }else{
      state.lastDance=-1;
      if(action==='wave'&&d===1){
        angle=-.93+.07*sin(time*6);flex=.139*cos(time*8);roll=-.46+.20*sin(time*8);
      }else if(action==='jump'){
        angle=-.64-.13*oscillation;flex=.138*swing;roll+=d*.16;
      }else{
        const effort=high(.035,.91,pace);
        angle+=(.86+.034*sin(phase+offset)-angle)*effort;
        flex-=.063*pace;
      }
    }
    // Piecewise transition through the intermediate curl, rather than
    // collapsing the fingertip through the palm during a single linear blend.
    if(state.angle==null)state.angle=angle;
    const blend=1-exp(-Math.min(.14,Math.max(0,dt))*17);
    state.angle+=(angle-state.angle)*blend;
    const a=state.angle;
    values[0]=high(.44,.973,a);
    values[1]=high(.00,1,-a);
    values[2]=high(.0,.44,a)*(1-values[0]);
    if(action!=='dance'&&action!=='wave')wrist.rotateX(-d*(female?.112:.047)*(1-.71*pace));
    wrist.rotateZ(flex);wrist.rotateY(roll);
  }
  // Festival.kb includes simplified spectator mannequins in the same draw
  // as the stone court, the furniture and the food. These are the original
  // fabric, embroidery, hair and complexion swatches in part 57 after the
  // exporter's gamma quantisation. Require an exact match before replacing.
  function removeMannequins(geo){
    const colors=new Set((
      'f5eddc ebd7b3 ecece8 4d2d47 e2ba97 fff9f1 e6e1d9 f6f0dd e4d2a4 7f3a4e 2d493e 272a35 6f3e3e 5e303a '+
      '201c24 20516a 373c42 4e4e5c fff9e9 b35751 987450 dbe2e7 9baec2 445770 2a2424 62718d ad937f 1c1c24 '+
      '89202a 402d24 372a2a 9e3230 f7f5e9 fff9eb dcdcd7 402727 f4edda 171710 201717 271c17 8e3a3a 5c5c7a '+
      '702d1c 354251 9b9069 4b202a 20475c 352724 24202d be8462 27201c c99c57 b4833a dddbd4 2d241c 402a2a '+
      'bba270 171720 616a70').split(' ').map(a=>parseInt(a,16)));
    const C=geo.attributes.color.array,mask=new Uint8Array(C.length/3);
    for(let i=0;i<mask.length;i++)mask[i]=colors.has(C[3*i]*65536+C[3*i+1]*256+C[3*i+2]);
    const old=geo.index.array,ix=new old.constructor(old.length);
    let cnt=0;
    for(let i=0;i<old.length;i+=3){
      const n=mask[old[i]]+mask[old[i+1]]+mask[old[i+2]];
      if(n===3)continue;
      if(n)return false;
      ix[cnt++]=old[i];ix[cnt++]=old[i+1];ix[cnt++]=old[i+2];
    }
    if(old.length-cnt!==191765*3)return false;
    geo.setIndex(new T.BufferAttribute(ix.slice(0,cnt),1));
    return true;
  }

  // Cloth pattern in the guest's head frame, +X forward. Near and distant
  // patterns share wrist, neckline and foot stations and lighting normals.
  // Coordinates are relative to the head, in metres. Each sleeve and
  // wrist use the same shoulder roll, elbow and hand target. A low target
  // follows the upper thigh instead of projecting a shadow onto the linen.
  function seating(x,y,z,turn,bend,level,spread,forward,lift){
    return {x,y,z,turn,elbow:[bend,level,spread,.064],forward,lift,lap:y<-.35};
  }
  const places=[
    [seating(.435,-.272,-.224,-.367,.221,-.368,-.251,.028,.009),
     seating(.157,-.445, .181, .249,.014,-.461, .241,-.021,-.026)],
    [seating(.418,-.272,-.113,-1.058,.209,-.353,-.232,.039,.015),
     seating(.431,-.272, .249, .321,.204,-.382, .268,.005,-.009)],
    [seating(.183,-.447,-.161,-.241,.022,-.457,-.253,-.017,-.018),
     seating(.431,-.272, .137, .972,.201,-.341, .209,.036,.019)],
    [seating(.134,-.443,-.183,-.119,-.006,-.463,-.236,-.027,-.033),
     seating(.204,-.451, .158, .271,.059,-.471, .245,.002,-.019)],
    [seating(.179,-.449,-.137,-.908,-.005,-.469,-.237,-.019,-.026),
     seating(.173,-.383, .049,1.169,.018,-.429,.228,.003,-.018)],
    [seating(.195,-.479,-.062,-.789,.049,-.46,-.208,.013,-.009),
     seating(.139,-.407, .106,1.247,.018,-.454,.223,.007,-.021)]
  ];
  const seatingOrder=[3,2,1,0,2,1,0, 3,0,2,1,2,0,1];
  function costume(female,clap,seated,close,plan,festival){
    const pos=[],cols=[],st=[],tailor=[],indices=[];
    const tau=PI*2,V=(x,y,z)=>new T.Vector3(x,y,z);
    const skin=[.815,.557,.427],ivory=[.947,.931,.889],gold=[.75,.531,.263];
    const shirt=[1,1,1],pants=[.123,.119,.132],shoes=[.096,.076,.071];
    const N=close?22:11,F=close?13:8;
    const skirt=female&&!seated;
    const level=seated?-1.111:-1.486;
    function sheet(rows,n,loop,fn){
      const off=pos.length/3;
      for(let k=0;k<rows;k++)for(let j=0;j<n;j++){
        const u=j/(loop?n:n-1);
        const [x,y,z,c,b=1,kind=0,pulse=0,uv=u,h=y]=fn(u,k,j);
        pos.push(x,y,z);cols.push(c[0]*b,c[1]*b,c[2]*b);
        st.push(uv,h);tailor.push(c===shirt?1:0,kind,pulse);
        if(k>0&&(loop||j+1<n)){
          const a=off+(k-1)*n+j,adj=off+(k-1)*n+(j+1)%n;
          indices.push(a,a+n,adj,adj,a+n,adj+n);
        }
      }
    }
    function lathe(rows,n,c,kind=0,folds=0){
      sheet(rows.length,n,true,(u,j)=>{
        const [y,dx,dz,shift=0,center=0,light=1]=rows[j];
        const t=u*tau;
        const f=folds*(.65*sin(8*t+.33*cos(y*9))+.45*cos(6*t+y*5));
        const b=(kind===1?.92+.054*cos(6*t+y*5):1)*light;
        return [shift+(dx+f)*cos(t),y,center+(dz+f)*sin(t),c,b,kind];
      });
    }
    // Orthogonal cross sections through each elbow and cuff. Bending only
    // the last half of a sleeve retains the shape of the shoulder.
    function pipe(rows,n,c,side=0){
      const points=rows.map(([x,y,z])=>V(x,y,z));
      const axes=points.map((p,i)=>{
        const axis=points[Math.min(i+1,rows.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize();
        const a=V(0,0,1).cross(axis).normalize();
        return [a,axis.clone().cross(a)];
      });
      sheet(rows.length,n,true,(u,j)=>{
        const [x,y,z,r,w=0,b=1]=rows[j],t=u*tau;
        const [a,d]=axes[j],l=r*(1+.042*cos(5*t+j*1.44));
        const v=points[j].clone().addScaledVector(a,l*cos(t)).addScaledVector(d,l*sin(t));
        return [v.x,v.y,v.z,c,b,3,side*w,u,j/(rows.length-1)];
      });
    }
    // Neck inside a raised stand or turn-down collar, continuous front and
    // back torso. Ease from a narrow waist into the rounded shoulder.
    lathe([[-.216,.067,.064,-.012,0,.71],[-.136,.062,.057,-.012,0,.82],
      [-.104,.052,.049,-.008],[-.064,.059,.06,-.017,0,.86],[-.026,.059,.055,-.017,0,.81]],N,skin);
    const belt=skirt?-.475:seated?-.536:-.589;
    const width=female?.162:.188;
    lathe([[belt-.024,.118,width-.016,-.009],[belt-.015,.12,width-.016,-.008],
      [belt,.116,width-.022,-.004,0,.73],[belt+.05,.12,width-.016,-.002],
      [-.373,.13,width-.002,.003],[-.305,.136,width+.012,.007],
      [-.245,.138,width+.018],[-.204,.124,width+.014,-.003],
      [-.176,.111,width-.001,-.008],[-.144,.095,width-.048,-.012],[-.119,.071,.076,-.012]],N,shirt,1,.0031);
    lathe([[-.168,.107,.134,-.008,0,.76],[-.142,.094,.106,-.009],[-.117,.079,.074,-.009],
      [-.109,.074,.069,-.008],[-.107,.056,.054,-.008]],N,shirt,1);
    lathe([[belt-.029,.131,width-.007,-.005],[belt-.018,.132,width-.009,-.005],
      [belt+.015,.13,width-.012,-.005],[belt+.021,.128,width-.013,-.005]],N,female?[.234,.175,.157]:shoes);
    if(female)for(const y of [belt-.022,belt+.012])lathe([[y,.134,width-.007,-.005],[y+.005,.134,width-.007,-.005]],N,gold);
    if(!female&&close){
      for(const d of [-1,1])sheet(4,5,false,(u,j)=>{
        const v=j/3;
        return [.076+.062*v-.038*u+.017*v*u,-.121-.086*v-.029*u+.074*u*v,
          d*(.006+.07*u+.041*v-.017*u*v),shirt,1.04-.137*u,1];
      });
    }
    if(close)for(let i=0;i<(skirt?4:6);i++){
      const y=-.205-i*.056,r=.006,x=.146-.021*high(.302,.47,-y);
      lathe([[y-r,.001,.001,x],[y,.005,.006,x],[y+r,.001,.001,x]],6,female?gold:ivory);
    }
    if(skirt){
      lathe([[-1.395,.223,.271,-.013],[-1.363,.224,.268,-.015],[-1.284,.207,.249,-.014],
        [-1.131,.189,.229,-.015],[-.954,.162,.207,-.013],[-.777,.155,.191,-.012],
        [-.682,.149,.183,-.011],[-.562,.136,.169,-.009],[-.49,.121,.145,-.004]],close?38:18,shirt,2,.012);
    }else if(seated&&festival&&female){
      // At the festival knees are visible from the front. Carry the fabric
      // over the lap and down to the ankle, clear of both hands.
      lathe([[-1.044,.164,.249,.378],[-.976,.16,.252,.376],[-.825,.15,.245,.37],
        [-.684,.174,.238,.336],[-.614,.287,.228,.21],[-.565,.31,.219,.167],
        [-.512,.286,.201,.159],[-.478,.206,.181,.115],[-.483,.127,.166,.002]],
        close?38:18,shirt,0,.009);
    }else if(seated){
      lathe([[-.699,.106,.135,-.023,0,.72],[-.679,.13,.178,-.011],[-.609,.143,.181],
        [-.539,.136,.166],[-.517,.107,.139]],N,pants);
    }else{
      lathe([[-.787,.094,.158],[-.711,.131,.184,-.012],[-.608,.129,.171,-.012],[-.579,.114,.154,-.007]],N,pants);
    }
    for(const d of [-1,1]){
      const a=d*(female?.15:.164);
      const support=!clap&&(seated||plan===5)&&places[plan][d>0?1:0];
      const elbow=clap?[.092,-.456,d*.222,.065]:support?support.elbow:[.027,-.431,d*.222,.062];
      const wrist=clap?[.341+.017*d,-.268+.013*d,d*.063]:support?[support.x,support.y,support.z]:[.083,-.696,d*.242];
      const rows=[[-.009,-.173,a*.752,.022],[-.008,-.188,a*.864,.049],[-.008,-.217,a*.958,.068],
        [-.004,-.251,a*1.078,.073],[elbow[0]*.45,-.309,d*.189,.068],
        [elbow[0]*.82,elbow[1]+.051,elbow[2]*.969,.063],elbow];
      if(support){
        for(let j=0;j<4;j++){
          rows[j][0]+=support.forward*(.22+j*.266);
          rows[j][1]+=support.lift*(.35+j*.218);
        }
        rows[4][0]=support.forward*.67+elbow[0]*.37;
        rows[4][1]=-.313+support.lift*.63;
        rows[4][2]=elbow[2]*.54+d*.094;
        rows[5][1]=elbow[1]+.034;
        rows[5][0]=elbow[0]*.776;
      }
      for(const [t,r,b] of [[.118,.065,.82],[.236,.064,1],[.424,.061,.956],[.62,.053,.94],
          [.772,.048,.981],[.8,.045,.709],[.83,.043,.94],[.986,.041,.919],[1,.032,.74]]){
        const pt=wrist.map((k,i)=>elbow[i]+(k-elbow[i])*t);
        if(support){
          // Turn the cuff towards the hand and ease the fabric off the
          // outside of the elbow instead of ending in an abrupt cone.
          pt[1]+=(support.lap?.017:.013)*sin(t*PI);
          pt[2]+=d*.008*sin(t*PI);
        }
        rows.push([...pt,support&&t>.795?r*.906:r,clap?t:0,b]);
      }
      let arms=close?rows:rows.filter((_,i)=>[0,2,4,5,6,7,9,11,14,15].includes(i));
      if(support&&close){
        // Two eased sections per change of direction stop the dropped arm
        // forming a sharp ridge at the shoulder cap. Keep the exact cuff.
        arms=[rows[0]];
        for(let j=1;j<9;j++)for(const blend of [.25,.75]){
          const q=rows[j].map((v,i)=>i<4?v*(1-blend)+rows[j+1][i]*blend:v);
          arms.push(q);
        }
        arms.push(...rows.slice(9));
      }
      pipe(arms,F,shirt,clap?d:0);
      if(!skirt&&!(seated&&festival&&female)){
        const z=d*(seated?.141:.093);
        pipe(seated?[[-.03,-.48,z,.099],[.026,-.55,z,.101],[.25,-.578,z,.097],[.383,-.62,z,.093],
          [.394,-.671,z,.087],[.38,-.816,z,.073],[.368,-1.032,z,.062]]:
          [[-.013,-.606,z,.086],[0,-.679,z,.095],[.002,-.821,z,.089],[.011,-.983,z,.076],
            [.02,-1.039,z,.075],[.009,-1.11,z,.079],[0,-1.201,z,.072],[-.01,-1.36,z,.062],[-.005,-1.419,z,.068]],F,pants);
      }
      const x=seated?.406:d>0?.033:.022,z=d*(seated?.142:.096);
      lathe([[level-.004,.126,.051,x,z+d*.006, .53],[level+.008,.142,.058,x,z+d*.009,.55],
        [level+.019,.143,.059,x,z+d*.009,.91],[level+.027,.142,.057,x,z+d*.009],
        [level+.054,.131,.055,x-.004,z+d*.009],[level+.077,.086,.054,x-.022,z],
        [level+.105,.063,.053,x-.035,z],[level+.121,.036,.034,x-.032,z]],F,shoes);
    }
    // Fold the veil over the crown and shoulder line. Leave an opening
    // forward of the arm seam and stagger the edge over the upper arm.
    if(female){
      const cuts=[
        [-.786,.264,.211,.054,1.568],[-.765,.267,.209,.053,1.57],[-.678,.263,.189,.047,1.565],
        [-.55,.271,.171,.048,1.76],[-.453,.302,.176,.045,1.755],
        [-.363,.304,.176,.036,1.531],[-.293,.294,.171,.024,1.248],
        [-.232,.284,.168,.008,1.015],[-.195,.265,.156,.006,.894],
        [-.166,.214,.146,.008,.792],[-.138,.18,.134,.014,.723],
        [-.11,.143,.129,.015,.795],[-.061,.12,.137,.015,.821],
        [-.014,.112,.132,.014,.903],[.021,.111,.135,.016,.874],
        [.061,.108,.132,.014,.745],[.092,.094,.118,.011,.547],
        [.118,.078,.093,.014,.245],[.134,.052,.068,.016,.077],
        [.145,.029,.037,.017,.022],[.149,.002,.003,.017,0]];
      const rows=close?cuts:cuts.filter((_,i)=>[0,1,3,5,7,9,11,13,15,17,19,20].includes(i));
      sheet(rows.length,close?44:24,false,(u,j)=>{
        const [y,dz,dx,offset,start]=rows[j],a=start+u*(tau-start*2);
        const k=high(.104,-.186,y);
        const w=1+(.028*k+.009)*cos(13*a+y*.523)+(.025*k+.005)*sin(7*a-y*1.75);
        const trim=1-.069*high(-.14,-.39,y);
        const b=trim*(.934+.046*cos(13*a+y*.523)-.05*sin(7*a-y*1.75));
        return [cos(a)*dx*w-offset,y+.007*sin(a*7)*k,sin(a)*dz*w,ivory,b,4,0,u,y];
      });
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
    geo.setAttribute('cut',new T.Float32BufferAttribute(tailor,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    return geo;
  }

  function festivalCloth(clock,festival){
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    if(festival)mat.defines={ART_WORKS:1};
    mat.customProgramCacheKey=()=>festival?'arts-festival-tailor':'festival-tailor-reaction';
    mat.onBeforeCompile=s=>{
      s.uniforms.celebration=clock;
      s.vertexShader=`
        attribute vec3 cut;
        attribute vec4 beat;
        attribute float rush;
        uniform float celebration;
        varying vec3 stitch;
        varying vec3 panel;
        varying float mill;
      `+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        stitch=vec3(uv,cut.y);
        panel=position;
        mill=beat.y;
        vColor=mix(color,vColor,cut.x);
        // Breathing is confined to the chest. Keep wrists, hands, neckline,
        // head attachments, seated legs and shoes on their original marks.
        float lift=.5+.5*sin(celebration*.142+beat.x*16.);
        float band=smoothstep(-.55,-.3,position.y)*(1.-smoothstep(-.24,-.1,position.y));
        float ribs=band*(1.-smoothstep(.074,.166,abs(position.z)));
        transformed.x+=.0054*lift*ribs*smoothstep(.02,.125,position.x);
        transformed.y+=.0039*lift*ribs;
        #ifdef ART_WORKS
        if(cut.y==4.){
          float trail=1.-smoothstep(-.77,-.21,position.y);
          float fold=cos(beat.y*21.31);
          transformed.y+=trail*(.126*fold+.113*position.z*fold);
          transformed.z+=trail*(.055*fold+.011*sin(celebration*.092+beat.x));
          transformed.x-=trail*(.024+.023*fold);
        }
        #endif
        if(abs(cut.z)>.0){
          float moment=.5-.5*cos(celebration+beat.x);
          transformed.z+=cut.z*(.031+(.064+.042*beat.w)*moment-.063);
          transformed.y+=.165*beat.w*abs(cut.z);
          transformed.x-=.077*beat.w*abs(cut.z);
        }
        // Bend from the hips, leaving the soles planted.
        float lean=beat.z*smoothstep(-1.05,-.35,position.y);
        transformed.xy+=vec2(lean,-.44*lean);
        if(rush>.001){
          float stride=sin(celebration*.92+beat.x*14.);
          float foot=1.-smoothstep(-1.42,-.80,position.y);
          float lead=clamp(position.z*9.,-1.,1.)*stride;
          transformed.x+=.17*lead*foot*rush;
          transformed.y+=.092*max(0.,lead)*foot*rush;
          transformed.z+=.059*stride*(1.-foot)*rush;
        }`);
      s.fragmentShader='varying vec3 stitch; varying vec3 panel; varying float mill;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`
        #include <color_fragment>
        float kind=floor(stitch.z+.5);
        vec2 thread=stitch.xy;
        float closeup=1.-smoothstep(.004,.024,max(length(dFdx(thread)),length(dFdy(thread))));
        if(kind>.5){
          float line=cos(dot(thread,vec2(99.31,213.4)));
          float grain=fract(52.982*fract(dot(floor(thread*vec2(271.,312.)),vec2(.06711,.00583))));
          diffuseColor.rgb*=.985+closeup*(.033*(grain-.5)+.018*line);
        }
        if(kind==4.){
          // Golden leaves, a narrow scalloped hem and a double selvedge.
          float u=thread.x,v=thread.y;
          float edge=min(u,1.-u);
          vec2 q=fract(vec2(u*20.+.5*floor(v*10.),v*10.))-.5;
          float leaf=length(vec2(q.x+.25*q.y,q.y*.82));
          float ring=1.-smoothstep(.075,.13,abs(leaf-.15));
          float foliage=1.-smoothstep(.11,.18,length(vec2(q.x*1.65+.33*q.y,q.y*.8)));
          float border=min(edge,abs(v+.783));
          float seam=min(abs(border-.005),abs(border-.012));
          float braid=(1.-smoothstep(.0007,.0024,seam))*closeup;
          float gold=max(braid,max(.67*ring,foliage)*closeup*(1.-smoothstep(-.016,.089,v)));
          diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.04,.995,.947),vec3(.91,.963,.997),mill),
            vec3(.685,.508,.277),gold);
          #ifdef ART_WORKS
          vec3 silk=mill<.21?vec3(.79,.76,.835):mill<.5?vec3(.992,.932,.857):mill<.81?vec3(.94,.985,1.):vec3(.83,.891,.909);
          float fine=1.-smoothstep(.032,.118,length(fract(vec2(u*44.,v*29.))-.5));
          vec3 tint=mill<.21?vec3(.352,.246,.374):mill<.5?vec3(.582,.382,.154):vec3(.527,.444,.353);
          float embroidery=mill<.5?gold:mill<.81?max(fine*closeup,braid):max(braid,.38*gold);
          diffuseColor.rgb=mix(silk*(.89+.084*cos(13.*u+.9*v)+.023*cos(99.*u+213.*v)*closeup),tint,embroidery);
          #endif
        }else if(kind==3.){
          float cuff=1.-smoothstep(.012,.019,abs(thread.y-.901));
          diffuseColor.rgb*=.995-.131*cuff;
        }else if(kind==2.){
          float pleats=cos(95.*thread.x+.5*cos(11.*thread.y));
          float hem=1.-smoothstep(.002,.006,abs(thread.y+1.364));
          diffuseColor.rgb*=.954+.057*pleats;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.731,.552,.261),hem*.67);
        }else if(kind==1.&&panel.x>.055){
          float placket=1.-smoothstep(.001,.003,abs(abs(panel.z)-.013));
          diffuseColor.rgb*=.996-.29*placket*closeup;
        }`);
    };
    return mat;
  }

  function outfitRows(group,people,clock){
    const byKind=new Map(),batches=[],dummy=new T.Object3D(),color=new T.Color();
    const ladies=[0x882e3b,0x375871,0x754044,0x995e4f,0x493649,0x314749,0x84545e,0x274f43,0x334253];
    const men=[0xe6dfcc,0xc6ccd3,0x485771,0x343236,0x873639,0x40596a,0x6a6e70];
    const festival=!!people[0]?.festival,finish=festivalCloth(clock,festival);
    // Each actor is local to its own patch of court, including those standing
    // on the raised terrace behind the tables. Contact follows the feet.
    const shadowMat=new T.MeshBasicMaterial({color:0x201915,depthWrite:false,transparent:true});
    shadowMat.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 footprint;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfootprint=vec2(position.x,-position.z);');
      s.fragmentShader='varying vec2 footprint;\n'+s.fragmentShader.replace('#include <output_fragment>',`
        vec2 feet=vec2(footprint.x*3.58,(abs(footprint.y)-.1)*6.08);
        vec2 contact=footprint*vec2(1.92,2.03);
        diffuseColor.a=.27*max(0.,1.-dot(contact,contact))+.495*max(0.,1.-dot(feet,feet));
        #include <output_fragment>`);
    };
    const shadows=new T.InstancedMesh(new T.PlaneGeometry(1.1,1.06).rotateX(-PI/2),shadowMat,people.length);
    shadows.name='Wedding contact';shadows.frustumCulled=false;
    group.add(shadows);
    const shift=new T.Matrix4();
    for(let j=0;j<people.length;j++){
      const g=people[j];
      dummy.position.set(g.x,g.y,g.z);dummy.rotation.set(0,-g.a,0);dummy.scale.setScalar(g.s);dummy.updateMatrix();
      shift.makeTranslation(g.seated?.405:.029,g.seated?-1.095:-1.471,0);
      shadows.setMatrixAt(j,dummy.matrix.multiply(shift));
      g.contactIndex=j;
    }
    for(const g of people){
      const key=(g.female?1:0)+(g.clap?2:0)+(g.seated?4+4*g.plan:g.plan===5?32:0);
      let set=byKind.get(key);if(!set){set=[];byKind.set(key,set)}
      set.push(g);
    }
    for(const set of byKind.values()){
      const {female,clap,seated}=set[0],wardrobe=female?ladies:men;
      const pair=[true,false].map(near=>{
        const shape=costume(female,clap,seated,near,set[0].plan,set[0].festival);
        const pulse=new T.InstancedBufferAttribute(new Float32Array(set.length*4),4);
        pulse.setUsage(T.DynamicDrawUsage);shape.setAttribute('beat',pulse);
        shape.setAttribute('rush',new T.InstancedBufferAttribute(new Float32Array(set.length),1).setUsage(T.DynamicDrawUsage));
        const mesh=new T.InstancedMesh(shape,finish,set.length);
        mesh.name='Wedding tailoring';mesh.visible=false;mesh.frustumCulled=false;
        mesh.castShadow=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        group.add(mesh);return mesh;
      });
      for(let j=0;j<set.length;j++){
        const g=set[j],swatch=wardrobe[(g.seated?g.index*5+1+(g.index>=7?2:0):j*5+Math.floor(j*.77)+set.length)%wardrobe.length];
        dummy.position.set(g.x,g.y,g.z);dummy.rotation.set(0,-g.a,0);dummy.scale.setScalar(g.s);dummy.updateMatrix();
        g.worldMatrix=dummy.matrix.clone();
        g.dye=color.setHex(swatch).clone();
        if(festival){
          if(!female&&g.index%7===4)g.dye.setHex(0xf1eddf);
          if(female&&g.index%9===1)g.dye.setHex(0xb76660);
          g.dye.multiplyScalar(.83+.53*Math.abs(cos(g.phase*13)));
        }
      }
      batches.push({set,pair});
    }
    return ()=>{
      let changed=false;
      for(const g of people)if(g.shock||g.evacuated||g.shifted){
        shift.makeTranslation(g.seated?.405:.029,g.seated?-1.095:-1.471,0);
        if(g.evacuated)shift.makeScale(0,0,0);
        shadows.setMatrixAt(g.contactIndex,dummy.matrix.copy(g.worldMatrix).multiply(shift));
        changed=true;g.shifted=!!(g.shock||g.evacuated);
      }
      if(changed)shadows.instanceMatrix.needsUpdate=true;
      for(const {set,pair} of batches){
        for(const mesh of pair)mesh.count=0;
        for(const g of set)if(g.visible){
          const mesh=pair[g.distance<5.1*5.1?0:1],idx=mesh.count++;
          mesh.geometry.attributes.beat.setXYZW(idx,g.cue??g.phase,.5+.5*sin(g.phase*19.114),g.lean,g.cheer);
          mesh.geometry.attributes.rush.setX(idx,g.rush||0);
          mesh.setMatrixAt(idx,g.worldMatrix);mesh.setColorAt(idx,g.dye);
        }
        for(const mesh of pair){
          mesh.visible=mesh.count>0;
          if(mesh.visible)mesh.geometry.attributes.rush.needsUpdate=mesh.geometry.attributes.beat.needsUpdate=mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
        }
      }
    };
  }

  // The reception was baked as a single indexed room. Estimate each
  // original guest's pose before replacing the old fixed sleeves and mitts.
  function audience(group,geo,meta){
    const owner=group.children.find(o=>o.geometry===geo);
    if(!owner||!geo?.index||!meta?.heads?.length)return;
    const [ox,oz,oy]=meta.frames.circle,{position:p,color:c}=geo.attributes;
    const skin=new Uint8Array(p.count);
    const grid=new Map(),people=[];
    for(let i=0;i<p.count;i++){
      const key=64*Math.floor(p.getX(i))+Math.floor(p.getZ(i));
      let ids=grid.get(key);if(!ids){ids=[];grid.set(key,ids)}
      ids.push(i);
      skin[i]=c.array[3*i]===190&&c.array[3*i+1]===132&&c.array[3*i+2]===98?1:0;
    }
    for(let j=0;j<meta.heads.length;j++){
      const [X,Z,Y,yaw,s,look]=meta.heads[j];
      const x=X-ox,y=Y-oy,z=Z-oz,a=yaw*PI/180,u=cos(a),v=sin(a);
      const seated=j>=meta.heads.length-15&&j<meta.heads.length-1;
      let hits=0;
      let low=0;
      for(let ix=Math.floor(x)-1;ix<=Math.floor(x)+1;ix++)
      for(let iz=Math.floor(z)-1;iz<=Math.floor(z)+1;iz++){
        const entries=grid.get(ix*64+iz);if(!entries)continue;
        for(const i of entries){
          const dx=(p.getX(i)-x)/s,dz=(p.getZ(i)-z)/s,h=(p.getY(i)-y)/s;
          if(h<-.84||h>-.12)continue;
          const f=dx*u+dz*v,q=dz*u-dx*v;
          if(Math.abs(q)>.34||f<-.018||f>.61)continue;
          if(!skin[i])continue;
          if(Math.abs(f-.345)<.063&&Math.abs(h+.243)<.111&&Math.abs(q)<.197)++hits;
          if(Math.abs(f-.085)<.07&&Math.abs(h+.717)<.11&&Math.abs(Math.abs(q)-.242)<.055)++low;
        }
      }
      const clap=!seated&&hits>low&&hits>30;
      if(!seated&&!clap&&low<27)continue;
      const gap=seated?.158:clap?.063:.242;
      const f=clap?.341:seated?.477:.083,h=clap?-.254:seated?-.265:-.712;
      const phase=.63*sin(j*12.763)+.14*cos(j*2.93);
      const guest={x,y,z,a,s,u,v,clap,seated,f,h,gap,phase,look,female:look%2===1};
      if(seated){
        guest.index=j-(meta.heads.length-15);
        guest.plan=seatingOrder[guest.index];
      }
      people.push(guest);
    }
    if(people.length!==meta.heads.length||!removeMannequins(geo))return;
    // Apply the aisle offsets only after matching the baked hand positions.
    if(group.userData.aisle)people.forEach((guest,i)=>{
      const shift=group.userData.aisle[i];
      if(shift){guest.x+=shift[0];guest.z+=shift[1]}
    });
    return spectators(group,people);
  }
  function spectators(group,people,range=30){
    group.userData.audience=people;
    const festival=!!people[0]?.festival;
    const clock={value:0},outfits=outfitRows(group,people,clock);
    group.userData.tableHands=[];
    for(const guest of people)if(guest.seated){
      for(const arm of places[guest.plan])if(!arm.lap)group.userData.tableHands.push({guest,arm});
    }
    const frustum=new T.Frustum(),matrix=new T.Matrix4(),center=new T.Vector3();
    const batches=[],dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
    const finish=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x1c110b});
    function simplified(source,side,cell,seated){
      // Keep the original anatomical topology in the foreground. In the
      // distance retain silhouettes, no duplicate nail surfaces.
      const g=new T.BufferGeometry(),ix=source.index.array;
      const pts=source.attributes.position,cols=source.attributes.color;
      const remap=new Int32Array(pts.count).fill(-1),bins=new Map(),dst=[],rgb=[],out=[];
      // Open the fingers partway and settle the pads on the same cloth plane
      // at all three detail levels. The heel keeps the wrist inside the cuff.
      const rest=seated?library.get(5)?.attributes.position:null;
      const frame=new T.Quaternion().setFromEuler(new T.Euler(0,1.248,1.466,'ZYX'));
      const palm=new T.Vector3(),pad=new T.Vector3();
      const triangle=(a,b,c)=>{
        const keys=[a,b,c];
        for(const key of keys){
          if(remap[key]>=0)continue;
          let x=pts.getX(key),y=pts.getY(key),z=pts.getZ(key);
          if(seated){
            palm.set(x,y,z);
            if(rest?.count===pts.count)palm.lerp(pad.fromBufferAttribute(rest,key),side>0?.783:.746);
            palm.applyQuaternion(frame);
            x=palm.x;
            // Narrow only the fan beyond the knuckles. Keep the original
            // palm width where the hand joins the sleeve.
            z=palm.z*(1-(festival?.174:.279)*high(.053,.154,x));
            // Extend the proximal joints over the linen and lower the
            // metacarpal pads. The thumb and small finger have independent
            // heights. Preserve the round dorsal outline and nail beds.
            if(festival){
              // Preserve the full finger section when resting on a curved
              // knee. No table-contact compression in the festival rows.
              const knuckle=high(.067,.17,x);
              x-=.009*knuckle;
              y=palm.y-.002+.004*knuckle;
            }else{
              const padDrop=high(.069,.121,x)*Math.max(.004,Math.min(.023,.011-.31*palm.z));
              y=palm.y-.0042-padDrop-.0045*high(.118,.166,x);
              if(y<-.016)y=-.016-.0087*(1-exp((y+.016)*257));
            }
          }else if(festival&&source===library.get(5)){
            x*=1-.217*high(.06,.158,-y);
            y+=.009*high(.067,.173,-y);
          }
          const hash=Math.round(x/cell)*65536+Math.round(y/cell)*256+Math.round(z/cell);
          if(!bins.has(hash)){
            bins.set(hash,dst.length/3);
            dst.push(x,y,z*side);rgb.push(cols.getX(key),cols.getY(key),cols.getZ(key));
          }
          remap[key]=bins.get(hash);
        }
        const u=remap[a],v=remap[b],w=remap[c];
        if(u!==v&&u!==w&&v!==w)out.push(u,side>0?v:w,side>0?w:v);
      };
      // hand_studio.subdivide stores all first, then all second, third
      // and interior subtriangles. emit reverses each face after the Y flip.
      const stride=(ix.length-3600)/4;
      if(festival&&cell<.005){
        // Keep the subdivided pad contours near the camera. The coarse
        // fan alone collapses the tips to a point on the hands in laps.
        for(let n=0;n<4*stride;n+=3)triangle(ix[n],ix[n+1],ix[n+2]);
      }else for(let n=0;n<stride;n+=3)triangle(ix[n+2*stride],ix[n+stride+1],ix[n+2]);
      g.setAttribute('position',new T.Float32BufferAttribute(dst,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setIndex(out);g.computeVertexNormals();
      return g;
    }
    for(const side of [-1,1]){
      for(const [active,source,seated] of [[true,5,false],[false,1,false],[false,1,true]]){
        const pose=library.get(source)||library.get(1);
        const set=people.filter(g=>g.clap===active&&(active||!!(g.seated||g.plan===5)===seated));
        const meshes=[];
        for(const cell of festival?[.0036,.0098,.033]:[.0054,.0145,.033]){
          const m=new T.InstancedMesh(simplified(pose,side,cell,seated),finish,set.length);
          m.name='Wedding hands';m.visible=false;m.frustumCulled=false;m.castShadow=false;
          m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);meshes.push(m);
        }
        batches.push({side,set,meshes});
      }
    }
    const tint=new T.Color();
    return (t,camera,cheer=0)=>{
      const theta=clock.value=t*2*PI*128/60;
      if(camera.isPerspectiveCamera){
        camera.updateMatrixWorld(true);
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      }
      for(const g of people){
        center.set(g.x,g.y-.619*g.s,g.z).applyMatrix4(group.matrixWorld);
        const dx=center.x-camera.position.x,dz=center.z-camera.position.z;
        g.distance=dx*dx+dz*dz;
        const wave=.5+.5*cos(theta*.5-g.phase*2.9);
        g.cheer=g.seated?0:g.shock>.01?g.shock*(.93+.31*wave):cheer*(.26+.74*wave);
        g.lean=g.seated?0:.011*(1+sin(theta*.25+g.phase*3))+.138*g.cheer-(g.flinch||0);
        if(g.festival){
          // Use one timed cue for sleeve and wrist. Individual audience
          // members clap on the beat or its offbeat, then pause and resume.
          const accent=.5+.5*cos(.081*theta+g.phase*4);
          g.cue=g.phase+.43*sin(theta*.139+g.phase);
          if(g.clap){
            const still=high(.76,.985,accent);
            const cue=theta+g.cue;
            g.cue-=still*Math.atan2(sin(cue),cos(cue));
            g.cheer=(.165+.834*g.dyeId+.237*sin(.159*theta+3*g.phase)+.29*cheer)*(1-.9*still);
            g.lean=.019+.032*g.cheer+.019*sin(theta*.131+g.phase)-(g.flinch||0);
          }
        }
        if(g.flinch)g.flinch*=.914;
        g.visible=!g.evacuated&&g.distance<range*range&&(!camera.isPerspectiveCamera||frustum.planes.every(p=>p.distanceToPoint(center)>-.993*g.s));
      }
      outfits();
      for(const {side,set,meshes} of batches){
        for(const m of meshes)m.count=0;
        for(const g of set){
          if(!g.visible)continue;
          const r=g.distance;
          const mesh=meshes[r<3.3*3.3?0:r<7.2*7.2?1:2];
          const moment=.5-.5*cos(theta+(g.cue??g.phase));
          const gap=g.clap?.031+(.064+.042*g.cheer)*moment:g.gap;
          const support=!g.clap&&(g.seated||g.plan===5)&&places[g.plan][side>0?1:0];
          const f=support?support.x+g.lean:g.f+g.lean*(g.clap?1:.5)+(g.clap?.017*side-.077*g.cheer:0);
          const h=support?support.y-.44*g.lean:g.h-g.lean*(g.clap?.44:.22)+(g.clap?-.014+.013*side+.165*g.cheer:.016);
          const q=support?support.z:side*gap;
          dummy.position.set(g.x+(f*g.u-q*g.v)*g.s,g.y+h*g.s,g.z+(f*g.v+q*g.u)*g.s);
          dummy.quaternion.setFromAxisAngle(up,-g.a);
          if(support){
            dummy.rotateY(support.turn);
            if(support.lap)dummy.rotateZ(-.109);
          }else dummy.rotateZ(g.clap?PI-.34-.08*side-.06*moment:.053);
          if(g.clap){dummy.rotateX(side*(.145+.036*moment));dummy.rotateY(-side*.249)}
          const female=g.look%2===1;
          dummy.scale.setScalar(g.s*(g.seated?1:female?.965:1.036));dummy.updateMatrix();
          tint.setHex(female?0xe9b699:0xdba486);
          mesh.setColorAt(mesh.count,tint);mesh.setMatrixAt(mesh.count++,dummy.matrix);
        }
        for(const m of meshes){
          m.visible=m.count>0;
          if(m.visible)m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
        }
      }
    };
  }
  return {create,pose,audience,spectators};
};
