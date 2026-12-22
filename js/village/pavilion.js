// Open-sided Kubachi wedding canopy. Same local u, height, v axes as
// wedding_floor.js. Everything attaches to the existing circle origin.
window.KubachiPavilion=function(T,group,studio,avatar,camera){
  const {PI,sin,cos,abs,sqrt,hypot,min,max}=Math,tau=2*PI;
  const root=new T.Group(),close=new T.Group();
  root.name='Свадебная площадка';group.add(root);root.add(close);
  root.rotation.y=PI/2-116*PI/180;root.scale.x=-1;
  const tune={value:0},lamp={value:.5};
  const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  cloth.customProgramCacheKey=()=>'pavilion-v1';
  cloth.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{songPulse:tune,lightLevel:lamp});
    const vars='varying vec3 roomP; varying float finishP;\n';
    s.vertexShader=vars+'attribute float finish;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      roomP=position;finishP=finish;
    `);
    s.fragmentShader=vars+'uniform float songPulse,lightLevel;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=roomP;
      vec2 q=p.xy+vec2(.754,.391)*p.z;
      float k=finishP;
      float grain=fract(sin(dot(floor(q*551.),vec2(75.94,23.23)))*29181.);
      diffuseColor.rgb*=.969+.058*grain;
      if(k>.5&&k<1.5){
        totalEmissiveRadiance+=diffuseColor.rgb*(1.1+lightLevel*1.35);
      }else if(k>1.5&&k<2.5){
        diffuseColor.rgb*=.802+.171*cos(136.*p.y+12.*sin(19.*p.x));
        totalEmissiveRadiance+=vec3(.133,.097,.044);
      }else if(k>2.5&&k<3.5){
        float weave=.034*sin(q.x*996.)*cos(q.y*781.);
        diffuseColor.rgb*=.964+weave+.052*sin(97.*q.x+q.y*6.);
        totalEmissiveRadiance+=diffuseColor.rgb*.062;
      }else if(k>3.5&&k<4.5){
        vec2 cell=fract(vec2(p.x*95.,p.y*98.))-.5;
        float fade=1.-smoothstep(.16,.76,fwidth(p.x)*95.);
        diffuseColor.rgb*=1.-.49*fade*(1.-smoothstep(.219,.413,length(cell)));
      }else if(k>4.5&&k<5.5){
        diffuseColor.rgb*=.9+.06*sin(163.*p.z+.6*cos(12.*p.x))+.075*grain;
      }else if(k>5.5&&k<6.5){
        totalEmissiveRadiance+=diffuseColor.rgb*(.27+1.79*songPulse);
      }else if(k>6.5&&k<7.5){
        vec2 f=vec2(p.x*27.,p.y*28.);f.x+=floor(f.y)*.5;
        vec2 d=fract(f)-.5;
        float petal=.144+.061*cos(atan(d.y,d.x)*6.);
        float lace=1.-smoothstep(.016,.06,abs(length(d)-petal));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.722,.485),lace*.58);
        totalEmissiveRadiance+=diffuseColor.rgb*.047;
      }
      float spot=clamp((p.z-3.2)*.65,0.,1.)*clamp(1.32-.164*abs(p.x),0.,1.);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.788,.59)*(.033+.115*spot)*(.68+lightLevel);
    `);
  };
  let seed=438014;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tint=(c,k)=>min(255,(c>>16)*k|0)*65536+min(255,(c>>8&255)*k|0)*256+min(255,(c&255)*k|0);
  const add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
  const diff=(a,b)=>add(a,b,-1);
  const unit=a=>a.map(v=>v/(hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const meshes=[],actors=[],distantFaces=[];
  let p=[],rgb=[],index=[],finish=[];
  const vertex=(a,c,k)=>{
    p.push(...a);rgb.push(c>>16,c>>8&255,c&255);finish.push(k);
  };
  function face(vertices,c,k=0){
    const a=p.length/3;
    for(const v of vertices)vertex(v,c,k);
    for(let j=2;j<vertices.length;j++)index.push(a,a+j-1,a+j);
  }
  function skin(m,n,fn,c,k=0,closed=true){
    const start=p.length/3,size=closed?m:m+1;
    for(let j=0;j<=n;j++)for(let i=0;i<size;i++){
      const a=start+j*size+i,b=start+j*size+(i+1)%size;
      const pos=fn(i/m,j/n,i,j);
      vertex(pos,c,k);
      if(j<n&&(closed||i<m))index.push(a,a+size,b,b,a+size,b+size);
    }
  }
  function flush(name,parent=root,shadow=true){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
    geo.setAttribute('finish',new T.Uint8BufferAttribute(finish,1));
    geo.setIndex(index);geo.computeVertexNormals();geo.computeBoundingSphere();
    const obj=new T.Mesh(geo,cloth);obj.name=name;obj.castShadow=shadow;obj.receiveShadow=true;
    meshes.push(obj);parent.add(obj);p=[];rgb=[];index=[];finish=[];return obj;
  }
  function box(x,y,z,w,h,d,c,k=0){
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2,t=z-d/2,u=z+d/2;
    const A=[l,a,t],B=[r,a,t],C=[r,b,t],D=[l,b,t],E=[l,a,u],F=[r,a,u],G=[r,b,u],H=[l,b,u];
    face([A,D,C,B],c,k);face([E,F,G,H],c,k);face([A,E,H,D],c,k);face([B,C,G,F],c,k);
    face([D,H,G,C],tint(c,1.057),k);face([A,B,F,E],tint(c,.73),k);
  }
  function ball(x,y,z,w,h,d,c,k=0,n=10){
    skin(n,max(4,n>>1),(u,v)=>{
      const r=sin(PI*v);
      return [x+w*cos(tau*u)*r,y-h*cos(PI*v),z+d*sin(tau*u)*r];
    },c,k);
  }
  function rod(a,b,r,c,k=0,n=7,end=r){
    const dir=unit(diff(b,a)),u=unit(cross(dir,abs(dir[1])>.9?[0,0,1]:[0,1,0])),v=cross(dir,u);
    const ring=(point,r,i)=>add(add(point,u,r*cos(tau*i/n)),v,r*sin(tau*i/n));
    const A=[],B=[];
    for(let i=0;i<n;i++){A.push(ring(a,r,i));B.push(ring(b,end,i))}
    skin(n,1,(_u,_v,i,j)=>j?B[i]:A[i],c,k);
    face(A.reverse(),c,k);face(B,c,k);
  }
  const line=(vs,r,c,k=0,n=6)=>{for(let j=1;j<vs.length;j++)rod(vs[j-1],vs[j],r,c,k,n)};
  function loft(x,z,rings,c,k=0,n=18,fold=0){
    skin(n,rings.length-1,(u,v,i,j)=>{
      const [y,a,b,ox=0,oz=0]=rings[j],t=tau*u;
      const f=fold*(.71*sin(13*t+y*2)+.29*cos(18*t-v*5));
      return [x+ox+(a+f)*cos(t),y,z+oz+(b+f)*sin(t)];
    },c,k);
  }
  const plum=0x621d2d,wine=0x752535,beam=0x4b3536,bronze=0x9b7246,gold=0xd8a869;
  const silk=0xf3e6d0,white=0xf9f5eb,walnut=0x54382b,metal=0x2e3034,black=0x131519;
  const H=.65,R=5.84,E=4.35,W=9.06,L=8.25,roof=x=>R-(R-E)*abs(x)/W;
  // Folded burgundy standing seams follow the two roof planes. Leave
  // every elevation open to the stone houses and the mountain skyline.
  for(const s of [-1,1]){
    for(let j=0;j<38;j++){
      const a=-L+2*L*j/38,b=-L+2*L*(j+1)/38;
      face([[0,R,a],[s*W,E,a],[s*W,E,b],[0,R,b]],tint(wine,.758+.09*rand()));
      rod([0,R+.009,a],[s*W,E+.009,a],.019,plum,0,5);
    }
    box(s*W,E-.077,0,.11,.164,L*2+.097,plum);
    box(s*W,E-.142,0,.142,.022,L*2+.097,bronze);
    for(const end of [-L,L]){
      rod([0,R-.054,end],[s*W,E-.054,end],.118,plum,0,8);
      rod([0,R-.154,end],[s*W,E-.154,end],.021,bronze);
    }
    for(const v of [-7.95,-3.85,3.85,7.95]){
      const x=8.75*s;
      box(x,2.152,v,.17,4.329,.17,beam);
      box(x,.22,v,.315,.44,.315,0x756a5c);
      for(const y of [.426,.49,3.519,4.023])box(x,y,v,.231,.048,.231,bronze);
      for(const q of [-1,1]){
        if(abs(v+q)>8.1)continue;
        rod([x,3.322,v],[x,4.168,v+q*.966],.054,beam,0,6);
      }
    }
    box(s*8.75,4.23,0,.176,.175,16.36,beam);
    for(let j=1;j<6;j++)box(s*j*1.44,roof(j*1.44)-.061,0,.078,.112,16.42,0x683e3c);
  }
  rod([0,R,-L-.11],[0,R,L+.11],.108,plum,0,10);
  for(const z of [-7.95,-3.85,0,3.85,7.95]){
    rod([-8.765,4.184,z],[8.765,4.184,z],.064,beam,0,6);
    for(const s of [-1,1]){
      rod([0,R-.108,z],[s*8.78,4.241,z],.064,beam,0,6);
      for(let j=0;j<6;j++){
        const a=8.75*j/6,b=8.75*(j+.5)/6,d=8.75*(j+1)/6;
        line([[s*a,4.187,z],[s*b,roof(b)-.112,z],[s*d,4.187,z]],.024,0x735147,0,5);
      }
    }
  }
  flush('Бордовая фальцевая крыша');
  // Festoon lights and broad fabric swags tied to the roof trusses.
  for(const z of [-6.41,-2.27,2.36,6.08]){
    let prev;
    for(let j=0;j<=24;j++){
      const x=(j-12)*.716,y=4.19-.485*abs(sin(PI*j/12));
      const cur=[x,y,z];
      if(prev)rod(prev,cur,.009,0x362729,0,4);
      prev=cur;
      rod(cur,[x,y-.105,z],.024,bronze,0,5);
      ball(x,y-.147,z,.043,.062,.043,0xffd78c,1,7);
    }
  }
  for(const s of [-1,1])for(const z of [-7.897,-3.85,0,3.85,7.897]){
    skin(34,6,(u,v)=>{
      const x=u*8.67,heave=sin(PI*u);
      return [s*x,4.087-(.423+.159*v)*heave+.036*cos(v*PI*6)*heave,z+(v-.5)*(.147+.274*heave)];
    },silk,3,false);
  }
  flush('Праздничные гирлянды',root,false);
  // Timber dais, tasseled perimeter, front carpet and curtain behind the pair.
  box(0,H/2-.031,6.05,5.328,H-.042,2.777,walnut);
  for(let i=0;i<17;i++)box(0,H-.033,4.724+i*.166,5.362,.066,.165,tint(0x9a7254,.91+.124*rand()),5);
  box(0,.576,4.659,5.37,.12,.058,0x55392c);
  box(0,.598,4.625,5.34,.019,.014,gold,2);
  skin(225,5,(u,v)=>[(u-.5)*5.347,.025+v*.518,4.689-.038*cos(u*PI*108+.31*v)-.018*sin(u*PI*54-v)],wine,3,false);
  for(let j=0;j<9;j++){
    const x=-2.664+j*.592;
    skin(24,4,(u,v)=>[x+u*.592,.517-(.165+.074*v)*sin(u*PI)-.018*v,4.622-.047*sin(PI*u)*cos(v*PI*3)],silk,3,false);
    rod([x,.51,4.609],[x,.356,4.611],.016,gold,2,5,.034);
  }
  box(0,H+.007,5.972,4.641,.014,2.185,0x8a3036);
  for(const s of [-1,1]){
    for(const t of [0,.085]){
      box(0,H+.018,5.972+s*(1.061-t),4.605,.012,.023,gold,2);
      box(s*(2.291-t),H+.018,5.972,.022,.012,2.141,gold,2);
    }
  }
  for(let j=-11;j<=11;j++){
    const x=.186*j;
    face([[x-.072,H+.019,5.032],[x,H+.019,4.995],[x+.072,H+.019,5.032],[x,H+.019,5.069]],j%2?silk:gold,2);
  }
  rod([-2.623,3.618,7.183],[2.623,3.618,7.183],.046,bronze,2);
  for(const x of [-2.54,0,2.54])rod([x,3.597,7.178],[x,4.211,7.95],.021,bronze,2);
  skin(188,9,(u,v)=>[(u-.5)*5.221,.651+v*2.949,7.231+.076*sin(78*PI*u+v*.7)+.022*sin(163*PI*u)],silk,3,false);
  for(const s of [-1,1]){
    skin(26,20,(u,v)=>{
      const waist=sin(PI*v),x=2.51-(1-waist*.785)*(.12+.807*u);
      return [s*x,.663+2.947*v,7.025+.063*cos(10*PI*u)+.07*waist-.114*sin(v*PI*2)];
    },plum,3,false);
    rod([s*2.004,2.151,6.993],[s*2.599,2.103,7.109],.038,gold,2,8);
    skin(44,9,(u,v)=>[s*2.568*u,3.606-(.371+.191*v)*sin(PI*u)-.114*v,6.919+.066*cos(PI*v*5)*sin(PI*u)],silk,3,false);
    const ring=[];
    for(let j=0;j<=40;j++)ring.push([s*.196+.329*cos(tau*j/40),2.86+.329*sin(tau*j/40),6.957+s*.021]);
    line(ring,.024,gold,2,8);
  }
  flush('Сцена и свадебные кольца');
  // A subwoofer and a full-range cabinet per side. The grille follows
  // the recessed driver and the back panel carries a coiled lead.
  for(const side of [-1,1]){
    const x=side*2.305,z=5.213;
    box(x,H+.405,z,.662,.771,.681,black);
    box(x,H+1.358,z+.024,.554,1.112,.505,0x181b20);
    for(const [y,r,v] of [[H+.401,.273,4.865],[H+1.104,.212,4.974],[H+1.556,.154,4.974]]){
      rod([x,y,v+.018],[x,y,v-.025],r,0x34373a,4,28);
      rod([x,y,v-.027],[x,y,v-.069],r*.96,0x101318,4,28,.925*r);
      rod([x,y,v-.069],[x,y,v-.034],r*.879,0x30353a,4,26,.414*r);
      ball(x,y,v-.048,r*.379,r*.379,.031,0x161a20,4,18);
      for(let j=0;j<10;j++)ball(x+cos(j*tau/10)*r*.975,y+sin(j*tau/10)*r*.975,v-.031,.006,.006,.004,0x575757,0,5);
    }
    for(const sign of [-1,1]){
      for(const h of [H+.051,H+.73]){
        box(x+sign*.293,h,4.867,.083,.086,.055,metal);
        box(x+sign*.304,h,z+.307,.068,.074,.073,metal);
      }
      box(x+sign*.276,H+1.493,z,.02,.195,.253,black);
    }
    box(x,H+1.788,4.972,.373,.096,.038,0x090b0f);
    box(x,H+1.782,4.949,.231,.041,.016,0x353a40);
    box(x,H+.861,4.964,.104,.044,.033,0x99948a);
    ball(x+.18,H+.856,4.943,.009,.009,.006,0x44c982,6,6);
    line([[x,H+1.362,5.511],[x-.083,H+.226,5.592],[x-.175,H+.032,5.781],[side*1.922,H+.029,6.377],[1.883,H+.028,6.227]],.017,black);
  }
  const K=1.471,B=5.531;
  // Portable 61-key arranger on a folding X stand. Moving key tops are
  // separate vertices in this batch, not a stack of individual draw calls.
  for(const s of [-1,1]){
    const x=K+s*.292;
    rod([x,H+.044,B],[K-s*.292,H+.684,B],.022,metal,0,7);
    rod([x,H+.043,B-.235],[x,H+.043,B+.233],.025,black);
    rod([x,H+.671,B-.161],[x,H+.671,B+.154],.019,black);
  }
  rod([K,H+.365,B-.042],[K,H+.365,B+.055],.043,0x4c4843);
  box(K,H+.707,B,1.043,.073,.321,metal);
  box(K,H+.739,B-.069,1.038,.049,.179,0x2a2f36);
  box(K,H+.763,B-.054,.123,.014,.063,0x171d23);
  box(K,H+.773,B-.054,.097,.008,.048,0x61a7bd,1);
  // Louvres, recessed connections and the small octave emblem on the
  // audience side of the moulded plastic case.
  for(const sign of [-1,1]){
    for(let j=0;j<19;j++)box(K+sign*(.274+j*.011),H+.717,B-.163,.005,.048,.008,0x090a0d);
    for(let j=0;j<3;j++)rod([K+sign*(.184+j*.024),H+.722,B-.154],[K+sign*(.184+j*.024),H+.722,B-.172],.007,0x111218);
  }
  box(K,H+.719,B-.163,.238,.048,.009,0x16181a);
  for(let j=0;j<14;j++){
    box(K+(j-6.5)*.014,H+.719,B-.17,.012,.032,.003,0xd3d1c4);
    if([0,1,3,4,5].includes(j%7))box(K+(j-6)*.014,H+.726,B-.173,.007,.021,.004,black);
  }
  for(const sign of [-1,1]){
    box(K+sign*.392,H+.767,B-.068,.199,.013,.139,0x12161a,4);
    for(let j=0;j<11;j++){
      box(K+sign*(.087+j*.019),H+.768,B-.032,.013,.012,.023,j===0?0xa54239:0x85868a);
      box(K+sign*(.087+j*.019),H+.768,B-.081,.013,.012,.023,0x13151a);
    }
  }
  const keys=[],keyX=j=>K+(j-17.5)*.0238;
  for(let j=0;j<36;j++){
    const x=keyX(j);keys.push(p.length/3);
    box(x,H+.751,B+.092,.0228,.024,.159,0xe7e4dc);
    if(j<35&&[0,1,3,4,5].includes(j%7))box(x+.0119,H+.773,B+.059,.0136,.023,.097,0x0a0f16);
  }
  for(const s of [-1,1])box(K+s*.476,H+.756,B+.098,.084,.044,.155,black);
  line([[K+.328,H+.7,B-.16],[K+.331,H+.483,B-.212],[K+.25,H+.115,B-.241],[K+.146,H+.03,B-.176],[K+.223,H+.03,B+.085]],.008,black);
  box(K+.223,H+.048,B+.103,.073,.039,.159,black);
  box(K+.223,H+.066,B+.109,.054,.019,.11,0x646364);
  // Microphone and a compact cable loop.
  rod([.926,H+.032,5.432],[.926,H+1.076,5.432],.012,metal);
  rod([.926,H+.037,5.432],[.926,H+.055,5.432],.116,black,0,16);
  rod([.884,H+1.054,5.412],[1.285,H+1.082,5.754],.009,metal);
  rod([1.218,H+1.08,5.698],[1.338,H+1.088,5.776],.016,black,0,8,.024);
  ball(1.355,H+1.089,5.792,.03,.028,.03,0x5c5a59,4);
  line([[1.228,H+1.082,5.714],[1.161,H+.913,5.568],[.953,H+.733,5.423],[.914,H+.124,5.414],[1.414,H+.026,5.309]],.006,black);
  const audio=flush('Клавиши, микрофон и две акустические системы');
  const keyGeometry=audio.geometry.attributes.position;
  const press=new Float32Array(36);
  // Carved timber chairs and soft upholstery behind the bride and groom.
  const bx=-.335,gx=.365,A=5.982;
  for(const x of [bx,gx,K]){
    const side=x===K;
    for(const s of [-1,1])for(const d of [-1,1]){
      const z=A+d*.193;
      rod([x+s*.219,H+.013,z],[x+s*.184,H+.469,z],.033,side?metal:walnut,0,7,.025);
      if(!side&&d>0){
        rod([x+s*.205,H+.446,z],[x+s*.259,H+1.191,z+.059],.029,bronze,2);
        ball(x+s*.259,H+1.188,z+.059,.042,.045,.042,gold,2);
      }
    }
    box(x,H+.446,A,.462,.066,.483,side?black:walnut);
    ball(x,H+.477,A,.279,.06,.291,side?0x25252a:silk,3,18);
    if(!side){
      ball(x,H+.946,A+.194,.261,.365,.068,bronze,2,18);
      ball(x,H+.953,A+.152,.244,.341,.061,silk,3,18);
    }
  }
  flush('Кресла молодожёнов');
  // Fresh sprays of garden roses. Cup-shaped petals rise out of the
  // calyx; leaves have a folded midrib and a pointed end.
  function sprig(x,y,z,r,shade){
    const h=rand()*PI;
    for(let j=0;j<4;j++){
      const a=h+j*1.82,dx=cos(a)*r,dy=sin(a)*r,s=[x,y,z];
      const left=[x+.76*dx-.37*dy,y+.76*dy+.37*dx,z-.17*r];
      const right=[x+.69*dx+.36*dy,y+.69*dy-.36*dx,z-.19*r];
      const tip=[x+1.89*dx,y+1.89*dy,z-.3*r];
      const mid=[x+dx,y+dy,z-.45*r];
      face([s,left,tip,mid],0x475a36);face([s,mid,tip,right],0x758351);
    }
    for(let j=0;j<8;j++){
      const a=h+j*2.398,b=j<5?.93:.55,x0=x+cos(a)*b*r*.489,y0=y+sin(a)*b*r*.489;
      const pt=(u,v,d)=>[x0+r*(u*cos(a)-v*sin(a)),y0+r*(u*sin(a)+v*cos(a)),z-r*d];
      face([pt(-.452,0,.27),pt(.104,.427,.681),pt(.37,.214,.834),pt(.414,-.11,.828),pt(.23,-.424,.63)],tint(shade,.887+.151*rand()),3);
    }
    ball(x,y,z-.752*r,r*.232,r*.231,r*.243,0xe2b989,0,6);
  }
  const rose=()=>[0xf6e8d6,0xeebeb0,0xc06758,0xecdbb8,0xfdf5ec][Math.floor(rand()*5)];
  for(const side of [-1,1]){
    for(let j=0;j<35;j++){
      const t=j/34;
      sprig(side*(.91+1.36*t+.095*rand()),3.426-.419*sin(PI*t)-.162*rand(),6.743-.138*rand(),.063+.057*rand(),rose());
    }
    for(let j=0;j<18;j++)sprig(side*(2.24+.266*rand()),3.482-.069*j,6.845,.064+.054*rand(),rose());
    for(let j=0;j<19;j++){
      const x=side*(.102+j*.129);
      sprig(x,.602-.061*rand(),4.578,.049+.032*rand(),rose());
    }
  }
  for(const [x,y,z,w] of [[-1.46,1.517,5.617,.295],[-1.135,1.098,5.132,.179]]){
    loft(x,z,[[H+.022,.155,.13],[H+.101,.113,.116],[y-.156,.052,.049],[y-.126,.145,.131],[y-.081,.158,.14]],gold,2,14);
    for(let j=0;j<46;j++){
      const a=2.399*j,d=sqrt(j/46)*w;
      sprig(x+d*cos(a),y+.337*w+d*sin(a)*.748,z-.051*rand()-.231*(w-d),.044+.051*rand(),rose());
    }
  }
  flush('Розы и зелень',close);
  // Tailored seated figures. Curves are in metres; each ring is normal
  // to the changing limb direction through the elbow, knee and cuff.
  function sleeve(path,radii,c,k=3,n=12){
    const tangents=path.map((p,j)=>unit(diff(path[min(path.length-1,j+1)],path[max(0,j-1)])));
    const axes=tangents.map(a=>unit(cross(a,[1,0,0])));
    const normals=tangents.map((a,j)=>cross(a,axes[j]));
    skin(n,path.length-1,(u,v,i,j)=>{
      const a=u*tau,r=radii[j]*(1+.031*cos(7*a+j*.67));
      return add(add(path[j],axes[j],r*cos(a)),normals[j],r*sin(a));
    },c,k);
  }
  const arms=[],seats=[
    {x:bx,id:0,bride:true,coat:0xf8f2e6,skin:0xe5b399,name:'Невеста'},
    {x:gx,id:2,coat:0x1f222a,skin:0xc68f74,name:'Жених'},
    {x:K,id:4,player:true,coat:0x41465a,skin:0xb27e61,name:'Музыкант'}
  ];
  for(const {x,id,coat,skin:skinTone,bride,player,name} of seats){
    const z=player?A-.032:A;
    const shoulder=bride?.166:.189,hip=bride?.144:.152;
    if(bride){
      // Full white skirt falls across both knees; the gathered hem pools
      // slightly on the carpet and narrows at the embroidered waist.
      loft(x,z,[[H+.028,.344,.368,0,-.317],[H+.039,.345,.378,0,-.321],[H+.064,.331,.366,0,-.326],
        [H+.189,.291,.342,0,-.331],[H+.311,.262,.342,0,-.289],[H+.418,.241,.346,0,-.242],
        [H+.505,.223,.343,0,-.199],[H+.556,.195,.325,0,-.196],[H+.591,.188,.252,0,-.131],
        [H+.624,.17,.168,0,-.053],[H+.693,.122,.109,0,-.005]],white,3,56,.012);
      loft(x,z,[[H+.031,.347,.38,0,-.323],[H+.079,.335,.372,0,-.322]],silk,7,56,.012);
    }else{
      for(const side of [-1,1]){
        const d=side*.115,toe=z-.464;
        sleeve([[x+d*.687,H+.54,z+.042],[x+d,H+.546,z-.105],[x+d*1.23,H+.538,z-.302],
          [x+d*1.27,H+.518,z-.393],[x+d*1.26,H+.476,z-.428],[x+d*1.208,H+.415,z-.436],
          [x+d*1.133,H+.337,z-.44],[x+d*1.017,H+.167,z-.451],[x+d,H+.132,z-.454],
          [x+d,H+.113,z-.445]],[.095,.1,.081,.078,.073,.071,.072,.063,.068,.061],0x252634,3,16);
        loft(x+d,toe,[[H+.027,.055,.129,0,-.047],[H+.04,.061,.141,0,-.052],
          [H+.062,.059,.139,0,-.046],[H+.086,.057,.12,0,-.038],[H+.132,.052,.064,0,.002],
          [H+.157,.035,.036]],0x251e1c,0,16);
      }
    }
    const style=bride?7:3;
    loft(x,z,[[H+.475,.136,.105],[H+.551,hip,.114],[H+.63,hip,.107],
      [H+.691,bride?.124:.142,.106],[H+.758,bride?.134:.147,.111],[H+.849,bride?.153:.173,.121,0,-.009],
      [H+.899,bride?.157:.182,.116,0,-.011],[H+.957,shoulder,.09],
      [H+.985,shoulder*.945,.078],[H+1.001,.129,.067],[H+1.031,.068,.053],[H+1.035,.003,.003]],coat,style,30,.0017);
    loft(x,z,[[H+.986,.061,.062],[H+1.058,.047,.049],[H+1.11,.047,.05,0,-.012],[H+1.16,.052,.052,0,-.022]],skinTone,0,16);
    if(bride){
      loft(x,z,[[H+.651,.146,.116,0,-.003],[H+.691,.135,.115,0,-.003]],silk,3);
      loft(x,z,[[H+.676,.142,.117,0,-.003],[H+.683,.143,.116,0,-.003]],gold,2);
      for(let j=-10;j<=10;j++){
        const a=j*.118;
        ball(x+.085*sin(a),H+.988-.049*cos(a),z-.105*cos(a),.006,.006,.006,white,2,6);
      }
      ball(x,H+.924,z-.121,.01,.016,.009,gold,2);
    }else{
      const suit=player?0x2e3442:0x14171d;
      const shirt=player?0x555c70:0xf8f2e8;
      // The shirt follows the chest profile, so the lapels and bow tie
      // remain distinct as the viewer moves from the aisle to the stage.
      const bands=[[.706,.126,.003],[.758,.128,.023],[.849,.143,.044],
        [.899,.14,.057],[.957,.122,.068],[.986,.101,.054],[1.011,.076,.042],[1.037,.071,.037]];
      skin(8,bands.length-1,(u,v,i,j)=>{
        const [y,depth,w]=bands[j],t=u*2-1;
        return [x+w*t,H+y,z-depth+.009*t*t];
      },shirt,3,false);
      for(const sign of [-1,1]){
        if(!player)skin(4,5,(u,v,i,j)=>{
          const [y,depth,w]=bands[j];
          const outer=[.005,.05,.112,.137,.098,.073][j];
          return [x+sign*(w+u*(outer-w)),H+y,z-depth+.008+.014*u];
        },suit,3,false);
        face([[x+sign*.004,H+.993,z-.117],[x+sign*.036,H+1.037,z-.07],
          [x+sign*.071,H+1.003,z-.088],[x+sign*.047,H+.938,z-.13]],shirt);
        if(!player)face([[x,H+.965,z-.149],[x+sign*.055,H+.988,z-.134],[x+sign*.05,H+.941,z-.136]],black);
      }
      if(!player){
        ball(x,H+.965,z-.147,.017,.014,.011,0x151419);
        rod([x+.119,H+.815,z-.125],[x+.127,H+.884,z-.139],.004,0x516b3d);
        sprig(x+.123,H+.887,z-.134,.025,white);
      }
      for(const [y,d] of [[.79,.137],[.849,.146],[.899,.143]])
        ball(x,H+y,z-d,.005,.005,.004,player?0xc5c6c8:0x494953);
      for(let j=0;j<3;j++)ball(x,H+.683-j*.041,z-.112,.007,.007,.006,0x73695a,2,6);
    }
    // Custom arms stay in the same indexed batch as the lap and torso.
    for(const side of [-1,1]){
      const elbowX=x+side*(player?.225:.237),elbowZ=z-.061,elbowY=H+(player?.762:.716);
      const elbow=[elbowX,elbowY,elbowZ];
      const wx=player?x+side*.191:x+side*(bride?.098:.143);
      const wy=H+(player?.832:bride?.688:.639),wz=player?B+.174:z-.304;
      const wrist=[wx,wy,wz],upper=[x+(shoulder-.014)*side,H+.931,z];
      ball(...upper,.068,.061,.07,coat,style,12);
      sleeve([upper,[x+(shoulder+.012)*side,H+.899,z-.018],
        [elbowX-side*.007,elbowY+.103,elbowZ+.028],[elbowX,elbowY+.032,elbowZ+.013],elbow,
        add(elbow,diff(wrist,elbow),.124)],[.061,.073,.064,.055,.056,.052],coat,style,14);
      const start=p.length/3;
      sleeve([elbow,add(elbow,diff(wrist,elbow),.272),add(elbow,diff(wrist,elbow),.643),
        add(elbow,diff(wrist,elbow),.846),wrist],[.054,.056,.047,.049,.038],coat,style,14);
      rod(add(wrist,diff(elbow,wrist),.102),add(wrist,diff(wrist,elbow),.041),.039,bride?silk:white,3,12,.037);
      const handY=wy-(player?.014:.017),handZ=wz-.029;
      ball(wx,handY,handZ,.044,.025,.065,skinTone,0,14);
      const digits=[];
      for(let finger=0;finger<5;finger++){
        const thumb=finger===0,f=thumb?-2.41:finger-2.5;
        const kx=wx+side*(thumb?-.036:.018*f);
        const knuckle=[kx,handY-.005,handZ-(thumb?.008:.035)];
        const reach=thumb?.053:.089-.018*abs(f);
        const joint=[kx+side*f*.002,handY-(player?.006:.011),knuckle[2]-reach*.507];
        const tip=[joint[0]+side*f*.001,player?H+.77:handY-.034,knuckle[2]-reach];
        const first=p.length/3;
        const nail=add(joint,diff(tip,joint),.778);
        sleeve([knuckle,joint,nail,tip],[thumb?.014:.0103,.0094,.0074,.0063],skinTone,0,8);
        ball(...tip,.007,.007,.007,skinTone,0,6);
        ball(nail[0],nail[1]+.005,nail[2]-.005,.005,.0035,.006,tint(skinTone,1.16),0,6);
        digits.push([first,p.length/3,tip[0],tip[2]]);
      }
      if(player)arms.push({start,end:p.length/3,elbowZ,side,digits});
    }
    if(bride){
      for(let j=0;j<25;j++){
        const a=2.399*j,d=.107*sqrt(j/25);
        sprig(x+d*cos(a),H+.73+d*sin(a),z-.391+.041*d,.033+.023*rand(),j%6?white:0xd7a38d);
      }
      for(const t of [-1,1])line([[x,H+.676,z-.388],[x+t*.065,H+.611,z-.471],[x+t*.096,H+.527,z-.568]],.009,silk,3);
    }
    const body=flush(name,close);
    const portrait=studio.head(close,id,player?2:bride?1:0);
    portrait.root.position.set(x,H+(bride?1.152:1.165),z-(player?.063:.022));
    portrait.root.rotation.y=PI/2;
    let small;
    if(camera&&avatar?.has(130+id)){
      const shape=avatar.get(130+id),base=studio.audience(id,shape);
      const material=new T.MeshLambertMaterial({map:base.map});
      small=new T.Mesh(shape,material);
      small.position.copy(portrait.root.position);small.visible=false;
      close.add(small);distantFaces.push(material);
    }
    if(player)for(const arm of arms)arm.body=body;
    let veil,anchor;
    if(bride){
      // Ivory lace veil anchored to the coiffure and carried down behind
      // the shoulders. Its upper edge is fitted to the same avatar's scalp.
      anchor=new T.Object3D();anchor.position.copy(portrait.root.position);
      veil=studio.wrap(close,id,anchor);
      veil.name='Свадебный платок';veil.rotation.y=PI/2;
      const rim=[];
      for(let j=0;j<=18;j++){
        const a=(j-9)*.13,y=portrait.root.position.y+.126-.048*(1-cos(a));
        const pos=[x+.095*sin(a),y,z-.025-.067*cos(a)];
        rim.push(pos);ball(...pos,.009,.009,.009,j%2?gold:white,2,6);
      }
      line(rim,.004,gold,2,5);
      skin(32,11,(u,v)=>{
        const a=u*2-1,r=.113+.165*v;
        return [x+r*a,H+1.208-.917*v+.076*a*a*v,z+.09+(.12+.02*cos(PI*13*u))*v-.077*a*a];
      },white,7,false);
      flush('Фата и венец',close);
    }
    actors.push({portrait,bride,player,x,small,veil,anchor});
  }
  const keyboardRest=keyGeometry.array.slice();
  const pianist=arms[0].body.geometry.attributes.position;
  const seatedRest=pianist.array.slice();
  pianist.setUsage(T.DynamicDrawUsage);keyGeometry.setUsage(T.DynamicDrawUsage);
  const phrase=[0,1,2,1,-1,0,1,-2,0,2,1,0,-1,1,-2,-1];
  const positive=(n,d)=>(n%d+d)%d;
  const clamp=x=>max(0,min(1,x));
  const headWorld=new T.Vector3();
  const shelter={inside:true};
  function update(t,beat=t*64/30,near=true){
    close.visible=near;
    lamp.value=1-clamp(studio.daylight?.value??1);
    tune.value=(.5+.5*cos(tau*beat))**3;
    if(!near)return;
    for(let j=0;j<actors.length;j++){
      const {portrait:{root:head,expression:e,iris},bride,player,small,veil,anchor}=actors[j];
      const clock=t+.781*j,blink=positive(clock,3.73)-.227;
      e.blink=clamp(1-abs(blink)*12);iris.visible=e.blink<.92;
      e.smile=player?.41:.669+.188*sin(1.05*clock);
      e.gx=.063*sin(t*1.3+j);e.gy=player?-.064:.017*sin(t*.85);
      const exchange=(.5+.5*cos(.713*t))**5;
      const look=player?.081*sin(t*.933):.098*sin(.786*t+j)+(bride?-1:1)*(.072+.167*exchange);
      head.rotation.set(.016*sin(clock),PI/2+look,player?-.196+.052*sin(tau*beat):-.076+.035*cos(clock*2),'YXZ');
      if(veil){
        anchor.quaternion.copy(veil.quaternion).invert().multiply(head.quaternion);
        veil.userData.wind(0,t,0,0,0,shelter);
      }
      if(small){
        const distance=head.getWorldPosition(headWorld).distanceTo(camera.position);
        const cutoff=(player?7.2:9.45)+(small.visible?-.225:.225);
        small.visible=distance>cutoff;head.visible=!small.visible;
        if(small.visible)small.quaternion.copy(head.quaternion);
      }
    }
    press.fill(0);
    for(const {start,end,elbowZ,side,digits} of arms){
      const at=beat*(side<0?2:1)+.061,word=Math.floor(at),phase=at-word;
      const index=positive(word,phrase.length),signal=phase*phase*(3-2*phase);
      const shift=.0238*(phrase[index]*(1-signal)+phrase[(index+1)%phrase.length]*signal);
      const touch=sin(PI*phase)**2;
      const lift=.009*(1-touch);
      for(let i=start*3;i<end*3;i+=3){
        const follow=clamp((elbowZ-seatedRest[i+2])/.206);
        pianist.array[i]=seatedRest[i]+follow*shift;
        pianist.array[i+1]=seatedRest[i+1]+follow*lift;
      }
      for(let j=0;j<digits.length;j++){
        const [first,last,x,z]=digits[j];
        const active=side<0?j===positive(word,4)+1:j===1||j===3;
        const key=Math.round((x+shift-K)/.0238+17.5);
        if(active)press[key]=touch;
        for(let i=first*3;i<last*3;i+=3){
          const weight=clamp((B+.115-seatedRest[i+2])/max(.019,B+.115-z));
          pianist.array[i+1]+=weight*(active?-.009*touch:.01+.003*cos(tau*phase+j));
        }
      }
    }
    for(let j=0;j<keys.length;j++){
      const push=.008*press[j];
      for(let i=keys[j]*3+1;i<keys[j]*3+72;i+=3)keyGeometry.array[i]=keyboardRest[i]-push;
    }
    keyGeometry.needsUpdate=pianist.needsUpdate=true;
  }
  function dispose(){
    root.removeFromParent();
    for(const m of meshes)m.geometry.dispose();
    for(const material of distantFaces)material.dispose();
    const veil=root.getObjectByName('Свадебный платок');veil?.geometry.dispose();
    cloth.dispose();
  }
  update(0);
  return {root,update,dispose};
};
