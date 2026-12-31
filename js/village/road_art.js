// Rigid details share a geometry per moving part, including across districts.
window.KubachiRoadArt=(()=>{
  const geometries=new Map(),finishes=new Map();
  let shapes,board;
  function batch(T,parent,key,draw){
    if(!shapes)shapes=[new T.BoxGeometry(),new T.SphereGeometry(1,11,8),new T.CylinderGeometry(1,1,1,8),new T.CylinderGeometry(.06,1,1,8)];
    if(!geometries.has(key)){
      const pos=[],norm=[],col=[],idx=[],obj=new T.Object3D(),v=new T.Vector3(),normal=new T.Matrix3(),color=new T.Color();
      function add(id,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
        const g=shapes[id],base=pos.length/3;
        color.setHex(c);obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz);
        obj.updateMatrix();normal.getNormalMatrix(obj.matrix);
        for(let i=0;i<g.attributes.position.count;i++){
          v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(obj.matrix).toArray(pos,pos.length);
          v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal).toArray(norm,norm.length);
          col.push(color.r,color.g,color.b);
        }
        for(const i of g.index.array)idx.push(i+base);
      }
      function rod(c,x,y,z,X,Y,Z,r,taper=false){
        const axis=new T.Vector3(X-x,Y-y,Z-z),len=axis.length();
        const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
        const a=new T.Euler().setFromQuaternion(q);
        add(taper?3:2,c,(x+X)/2,(y+Y)/2,(z+Z)/2,r,len,r,a.x,a.y,a.z);
      }
      draw((...v)=>add(0,...v),(...v)=>add(1,...v),rod);
      const geo=new T.BufferGeometry();
      for(const [name,v] of [['position',pos],['normal',norm],['color',col]])geo.setAttribute(name,new T.Float32BufferAttribute(v,3));
      geo.setIndex(idx);geometries.set(key,geo);
    }
    const finish=key.startsWith('bus')?'metal':'fur';
    if(!finishes.has(finish))finishes.set(finish,new T.MeshLambertMaterial({vertexColors:true}));
    const m=new T.Mesh(geometries.get(key),finishes.get(finish));parent.add(m);m.castShadow=m.receiveShadow=true;return m;
  }
  // Clip matching apertures in both skins of the 2705. Keep the donor van
  // intact in the garage. Local coordinates keep rust fixed as it moves.
  const holes=`
    if(hardpoint.z>.82&&hardpoint.x>-.68&&hardpoint.x<.36&&hardpoint.y>.42&&hardpoint.y<2.054)discard;
    if(hardpoint.y>1.29&&hardpoint.y<2.08&&hardpoint.x<.42){
      vec2 p=hardpoint.xy;
      float w=p.x< -1.83?.283:p.x< -.695?.522:.482;
      float centre=p.x< -1.83?-2.159:p.x< -.695?-1.265:-.162;
      vec2 d=abs(p-vec2(centre,1.677))-vec2(w,.293);
      if(hardpoint.x< -2.47)d=abs(vec2(abs(hardpoint.z)-.412,p.y-1.686))-vec2(.341,.295);
      float rim=length(max(d+.056,0.))-.056;
      if(rim<0.)discard;
      if(rim<.032){kind=1.;material.diffuseColor=vec3(.009,.008,.007);}
    }
  `;
  const patina=`
    vec2 uvS=vec2(local.x+.76*local.z,local.y);
    float scallop=sin(uvS.x*18.+sin(uvS.y*19.))*.024+sin(uvS.x*7.)*.036;
    float rust=1.-smoothstep(.31,.385,local.y+scallop-.072*grit-.045*spray);
    rust+=smoothstep(.71,.95,grit)*(1.-smoothstep(.0,.017,abs(local.y-.625+.004*sin(uvS.x*15.))))*step(.5,sin(uvS.x*7.));
    rust+=.93*(1.-smoothstep(.004,.024,abs(wheel-.431)+(local.y-.37)*.14))*step(local.y,.69)*grit;
    tint=mix(tint,vec3(.19,.064,.022)*(.68+.54*grit),clamp(rust,0.,.94));
    tint*=.972+.056*grit+.016*sin(uvS.x*6.+local.y*4.);
  `;
  const moulding=`{
    vec3 c=hardpoint;
    float depth=abs(c.z);
    float scuff=dust(floor((c.xy+vec2(c.z*.84,-c.z*.32))*134.));
    if(kind==0.){gloss*=.56;highlight=.056;}
    if(kind>=31.){
      material.diffuseColor*=vec3(.89,.816,.74)*(.78+.29*scuff);gloss*=.42;
      if(length(c.xy)<.104)material.diffuseColor=mix(material.diffuseColor,vec3(.207,.092,.032),.42);
    }
    float arch=length(vec2(c.x-arches.x,max(.0,c.y-arches.z)));
    bool liner=depth>.899&&arch>.371&&arch<.469&&c.y<.843;
    bool front=c.x>2.19&&c.y<.762;
    bool rear=c.x< -2.453&&c.y<.485;
    if((front||rear||liner)&&kind<8.){
      bool intake=c.x>2.58&&c.y<.569&&c.y>.42&&(depth<.308||(depth>.561&&depth<.862));
      float soot=mix(.66,1.,smoothstep(.31,.77,c.y))*(.86+.25*scuff);
      material.diffuseColor=intake?vec3(.022):vec3(.461,.46,.452)*soot;
      if(c.y<.416)material.diffuseColor*=.64;
      gloss=.052;highlight=.042;
    }
    if(c.x>2.55&&c.y>.754&&c.y<1.047&&depth<.525&&kind<8.){
      float span=.344+(c.y-.768)*.363;
      bool edge=depth>span-.018||c.y<.792||c.y>1.003;
      float slat=fract(c.z*21.+.5);
      if(depth>span+.008||c.y>1.021){
        material.diffuseColor=vec3(.85,.376,.018);gloss=.097;
      }else if(depth>.069||c.y<.844||c.y>.969){
        material.diffuseColor=edge||slat<.38?vec3(.54,.55,.57):vec3(.019);
        gloss=edge||slat<.38?.34:.017;
        highlight=.117;
      }
    }
  }`;
  function salon(T,shell){
    if(!board){
      const canvas=document.createElement('canvas');canvas.width=768;canvas.height=144;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#ffefc6';ctx.fillRect(0,0,768,144);
      ctx.strokeStyle='#7d2214';ctx.lineWidth=7;ctx.strokeRect(6,6,756,132);
      ctx.fillStyle='#251810';ctx.textAlign='center';ctx.font='900 83px Arial';ctx.fillText('КУБАЧИ — МАХАЧКАЛА',384,102,710);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      board=new T.Mesh(new T.PlaneGeometry(1.05,.198),new T.MeshBasicMaterial({map}));
      board.rotation.set(0,Math.PI/2,.67,'ZYX');
      board.position.set(1.554,1.921,.14);
    }
    shell.add(board.clone());
    batch(T,shell,'bus-trim',(box,ball,rod)=>{
      box(0x282624,-1.056,.631,0,2.88,.085,1.89);
      box(0x6d6458,-1.056,2.113,0,2.86,.043,1.76);
      for(const s of [-1,1]){
        box(0x353330,s>0?-1.585:-1.02,.985,s*.936,s>0?1.81:2.94,.694,.074);
        rod(0xe4ac40,-2.36,1.994,s*.74,.33,1.994,s*.74,.018);
        for(const x of [-1.794,-.692,.376])rod(0x171718,x,1.35,s*1.028,x,1.98,s*.935,.018);
        for(const [x,w] of [[-2.159,.568],[-1.265,1.04],[-.162,.965]]){
          if(s>0&&x===-.162)continue;
          rod(0x1d1b19,x-w/2,1.73,s*1.022,x+w/2,1.73,s*1.022,.012);
          rod(0x222020,x+.041,1.737,s*1.022,x+.041,1.954,s*.968,.012);
        }
        for(const x of [-2.19,-1.33,-.46]){
          box(0x26292a,x,.86,s*.57,.53,.105,.51);
          box(0x3f4544,x-.21,1.192,s*.57,.118,.63,.508,0,0,.108);
          ball(0x252729,x-.25,1.49,s*.57,.085,.089,.238);
          rod(0x262628,x,.62,s*.57,x,.84,s*.57,.041);
        }
        for(const x of [-1.1825,1.7175]){
          const z=s*(x>0?.947:1.063);
          rod(0x845d40,x,.341,z-s*.012,x,.341,z,.056);
        }
      }
      // Rear folding tread with two brackets and a rubbed steel edge.
      for(const s of [-1,1])box(0x413b32,-2.729,.252,s*.295,.356,.049,.043);
      box(0x6a6862,-2.824,.28,0,.207,.04,.77);
      for(let j=0;j<5;j++)box(0x403c37,-2.756-.035*j,.304,0,.016,.009,.738);
      box(0xb2aba1,-2.93,.285,0,.012,.02,.749);
      box(0x76432d,.048,.259,1.109,1.275,.038,.127);
      box(0xb67844,.15,.289,1.174,.33,.017,.007);
      for(const [x,y,z] of [[-.53,.58,1.036],[-.94,.912,-1.041],[-2.25,.62,1.043],[-.29,.732,1.042]]){
        if(z>0&&x>-.68)continue;
        const s=Math.sign(z),size=.52+.36*Math.cos(x*7);
        for(let i=0;i<6;i++){
          const a=x+(i-3)*.06*size,b=y+.007*Math.sin(5.3*i)-.023*i*size;
          rod(i%2?0x94552b:0x9c5e33,a,b,z,a+.07*size,b-.013,z,.003+.004*size);
          if(i%2)rod(0xe4b974,a,b+.017,z+s*.003,a+.06,b+.001,z+s*.003,.003);
        }
      }
    });
    if(!geometries.has('bus-panes')){
      const points=[],indices=[];
      for(const s of [-1,1])for(const [x,w] of [[-2.159,.568],[-1.265,1.048],[-.162,.966],[0,.692]]){
        if(s>0&&x===-.162)continue;
        const i=points.length/3;
        for(const y of [1.357,2.009])for(const k of [-1,1]){
          if(x)points.push(x+k*w*.5,y,s*(1.025-.14*(y-1.357)));
          else points.push(-2.526,y,s*.412+k*w*.5);
        }
        indices.push(i,i+1,i+2,i+1,i+3,i+2);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();
      geometries.set('bus-panes',g);
      finishes.set('panes',new T.MeshPhongMaterial({color:0x344c55,shininess:54,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide}));
    }
    shell.add(new T.Mesh(geometries.get('bus-panes'),finishes.get('panes')));
    // The panel clears the sill first, then rolls aft on the outside of the van.
    const door=new T.Group();shell.add(door);
    batch(T,door,'bus-slider',(box,ball,rod)=>{
      const ochre=0xf99b14,rubber=0x211e1b;
      box(0x49382d,-.16,.896,.995,1.054,.967,.052);
      box(ochre,-.16,.897,1.034,1.052,.968,.032);
      box(0xe38b14,-.16,.494,1.048,1.047,.136,.021);
      box(0xf6a621,-.16,.737,1.052,1.033,.016,.018);
      box(0xe48a12,-.16,1.129,1.052,1.039,.028,.021);
      box(ochre,-.16,2.017,.945,1.053,.104,.047,-.14);
      for(const x of [-.657,.337]){
        box(ochre,x,1.674,.991,.062,.61,.051,-.14);
        box(rubber,x+(x<0?.035:-.035),1.675,.997,.022,.595,.052,-.14);
      }
      for(const y of [1.38,1.961])box(rubber,-.16,y,1.003-.14*(y-1.67),.958,.026,.046,-.14);
      rod(rubber,-.636,1.73,1.019,.31,1.73,1.019,.012);
      rod(rubber,-.121,1.73,1.019,-.121,1.954,.984,.012);
      box(rubber,.259,1.171,1.064,.058,.176,.027);
      rod(0x544e42,.26,1.109,1.089,.26,1.234,1.089,.018);
      for(let j=0;j<12;j++){
        const x=-.63+j*.075;
        rod(j%3?0xb2682f:0x824927,x,.448+Math.sin(j)*.009,1.062,x+.103,.449,1.062,.003+(j%4)*.003);
      }
      rod(0xa3673c,-.397,.729,1.065,-.074,.688,1.065,.005);
    });
    if(!geometries.has('bus-slider-pane'))geometries.set('bus-slider-pane',new T.PlaneGeometry(.947,.602));
    const glass=new T.Mesh(geometries.get('bus-slider-pane'),finishes.get('panes'));
    glass.position.set(-.16,1.673,.987);glass.rotation.x=-.14;door.add(glass);
    let slide=0;
    return (open,dt)=>{
      slide=Math.min(1,Math.max(0,slide+(open?1:-1)*dt*1.52));
      const t=Math.max(0,(slide-.16)/.84);
      door.position.set(-1.107*t*t*(3-2*t),0,.111*Math.min(1,slide/.16));
    };
  }
  return {batch,salon,holes,patina,moulding};
})();
