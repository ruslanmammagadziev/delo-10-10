// Streaming mesh batches for the real-scale village. Coordinates in metres.
window.KubachiLandscape=function(T,M,people){
  const {ground,altitude}=M,scene=new T.Scene(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const {sin,cos,PI}=Math,TAU=2*PI,V=(...p)=>new T.Vector3(...p);
  let seed=7739;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  scene.background=new T.Color(0xd6e7ef);
  scene.fog=new T.FogExp2(0x91a4bb,.00092);
  const hemi=new T.HemisphereLight(0xf3f4ff,0xe0cec1,.66);
  const sun=new T.DirectionalLight(0xffe4c8,.64);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:2,far:250});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00061;sun.shadow.normalBias=.08;
  scene.add(hemi,sun,sun.target);
  const sky=new T.Mesh(new T.SphereGeometry(10300,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    uniforms:{pano:{value:window.KubachiHighlands?.panorama||null},ready:{value:0}},
    fragmentShader:`varying vec3 ray;
    uniform sampler2D pano;uniform float ready;
    void main(){
      vec3 d=normalize(ray);
      float s=max(0.,dot(d,normalize(vec3(.31,.74,-.62))));
      vec3 c=mix(vec3(1.,.856,.71),vec3(.39,.62,.82),smoothstep(-.03,.46,d.y));
      if(ready>0.){
        float h=asin(clamp(d.y,-1.,1.));
        float v=.157+h*.94;
        vec3 mountain=texture2D(pano,vec2(atan(d.x,d.z)*.318309886+.016,clamp(v,.005,.995)),-.4).rgb;
        mountain=mix(mountain,vec3(.16,.435,.714),smoothstep(.67,1.,v));
        c=mix(vec3(.67,.746,.80),mountain,smoothstep(-.33,.01,h));
      }
      c+=vec3(1.,.75,.38)*(.22*pow(s,12.)+.6*pow(s,360.));
      gl_FragColor=vec4(c,1.);
    }`}));
  sky.onBeforeRender=()=>{
    const u=sky.material.uniforms;
    if(u.pano.value?.image?.width){u.ready.value=1;sky.onBeforeRender=()=>{}}
  };
  sky.renderOrder=-5;scene.add(sky);
  const original=window.KubachiLandmarks?.(T,M,scene);
  const sheet=(n,draw)=>{
    const cv=document.createElement('canvas');cv.width=cv.height=n;
    draw(cv.getContext('2d'),n);
    const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    return t;
  };
  function grit(c,n,amount){
    const a=c.getImageData(0,0,n,n);
    for(let k=0;k<a.data.length;k+=4){
      const u=(rnd()+rnd()-1)*amount;
      for(let j=0;j<3;j++)a.data[k+j]+=u;
    }
    c.putImageData(a,0,0);
  }
  const wall=sheet(512,(c,n)=>{
    c.fillStyle='#8b8277';c.fillRect(0,0,n,n);
    for(let j=0;j<16;j++){
      for(let x=-70*rnd();x<n;){
        const w=33+Math.floor(rnd()*92),y=j*32,v=175+rnd()*64;
        c.fillStyle='rgb('+v+','+(v-3)+','+(v-7)+')';
        c.beginPath();c.roundRect(x,y,w-1.6,30,1+rnd()*4);c.fill();
        c.fillStyle='#fff8dd83';c.fillRect(x+2,y+1,w-6,1.6);
        c.fillStyle='#46352351';c.fillRect(x+3,y+28,w-7,2);
        for(let i=0;i<8;i++){c.fillStyle=rnd()<.5?'#423b2d13':'#ffffff30';c.fillRect(x+4+rnd()*(w-12),y+3+22*rnd(),rnd()*9,rnd()*3)}
        x+=w;
      }
    }
    grit(c,n,37);
  });
  const roof=sheet(256,(c,n)=>{
    c.fillStyle='#dadde0';c.fillRect(0,0,n,n);
    for(let i=0;i<n;i+=16){
      c.fillStyle='#828998';c.fillRect(i,0,3,n);c.fillStyle='#fff';c.fillRect(i+3,0,2,n);
    }grit(c,n,13);
  });
  const pane=sheet(256,(c,n)=>{
    c.fillStyle='#473931';c.fillRect(0,0,n,n);c.fillStyle='#d8ccb4';c.fillRect(6,6,244,244);
    let gr=c.createLinearGradient(0,0,95,244);gr.addColorStop(0,'#273647');gr.addColorStop(.45,'#7492a6');gr.addColorStop(.48,'#45546a');gr.addColorStop(1,'#233140');
    c.fillStyle=gr;c.fillRect(15,15,226,226);
    c.fillStyle='#e9eef057';
    c.beginPath();c.moveTo(15,16);c.lineTo(80,16);c.lineTo(41,166);c.lineTo(59,239);c.lineTo(15,239);c.fill();
    c.fillStyle='#dfd3b6';c.fillRect(124,12,8,230);c.fillRect(14,72,225,8);
    c.fillStyle='#181c2855';c.fillRect(16,16,224,14);grit(c,n,8);
  });
  const mats=[null,wall,roof,pane].map(map=>new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide}));
  const colors=new Map();
  function batch(){
    const buf=mats.map(()=>({p:[],c:[],uv:[],ix:[]}));
    function poly(v,col,m=0,w=1,h=1){
      const o=buf[m],i=o.p.length/3;
      if(!colors.has(col))colors.set(col,new T.Color(col));
      const c=colors.get(col);
      for(const a of v){o.p.push(...a);o.c.push(c.r,c.g,c.b)}
      o.uv.push(0,0,w,0,v.length===4?w:w/2,h);
      o.ix.push(i,i+1,i+2);
      if(v.length===4){o.uv.push(0,h);o.ix.push(i,i+2,i+3)}
    }
    function facade(a,b,c,d,y,Y,color,m=0,w=1,h=1){poly([[a,y,b],[c,y,d],[c,Y,d],[a,Y,b]],color,m,w,h)}
    function box(x,y,z,w,h,d,col,ang=0,m=0){
      const p=M.rect(x,z,w,d,ang),up=[];
      for(let i=0;i<8;i+=2){
        const j=(i+2)%8;
        facade(p[i],p[i+1],p[j],p[j+1],y-h*.5,y+h*.5,col,m,(i%4?d:w)/4,h/4);
        up.push([p[i],y+h*.5,p[i+1]]);
      }
      poly(up,col);
    }
    function make(){
      const group=new T.Group();
      buf.forEach(({p,c,uv,ix},i)=>{
        if(!p.length)return;
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
        const mesh=new T.Mesh(g,mats[i]);mesh.castShadow=i!==3;mesh.receiveShadow=true;group.add(mesh);
      });
      return group;
    }
    return {poly,facade,box,make};
  }
  const tiles=new Map();
  function tile(x,z){
    const i=Math.floor(x/100),j=Math.floor(z/100),k=i*1000+j;
    if(!tiles.has(k))tiles.set(k,{x:i*100+50,z:j*100+50,objects:[]});
    return tiles.get(k);
  }
  function house(B,o,detail){
    const {facade,box,poly}=B,{id,p,x,z,top,lo,hi,historic,special,floors}=o;
    const hotel=id===-1,mosque=special==='juma'||special==='upper',tower=special==='tower';
    const stone=id>0&&(!special||special==='juma'||tower||special==='club');
    const color=tower?0xe4bf93:hotel?0xffedd7:id<0?0xfff4de:mosque?0xf3dcbe:
      (stone?[0xe4ccb1,0xd2bd9f,0xb79982,0xcfb59f,0xe1d5c3,0xc8ab8e]:[0xead5be,0xf3e1cb])[id%(stone?6:2)];
    const paint=[0x4d706f,0x694436,0x4e6a87,0x806250,0x494347][Math.abs(id)%5];
    const cover=special==='upper'?0x39684d:hotel?0xb84e38:mosque?0x797c7e:[0x697886,0x83939e,0x9a5341,0x616875,0x96a0ab,0x83574e][Math.abs(id)%6];
    const area=T.ShapeUtils.area(Array.from({length:p.length/2},(_,i)=>new T.Vector2(p[2*i],p[2*i+1])));
    const pts=[],outline=[];
    let longest=0;
    for(let i=0;i<p.length;i+=2)longest=Math.max(longest,Math.hypot(p[(i+2)%p.length]-p[i],p[(i+3)%p.length]-p[i+1]));
    for(let i=0;i<p.length;i+=2){
      const a=p[i],b=p[i+1],c=p[(i+2)%p.length],d=p[(i+3)%p.length],len=Math.hypot(c-a,d-b);
      const ux=(c-a)/len,uz=(d-b)/len,fx=uz*Math.sign(area),fz=-ux*Math.sign(area),ang=Math.atan2(uz,ux);
      pts.push([a,top,b]);outline.push(new T.Vector2(a,b));if(!len)continue;
      if(special==='juma'&&i===4)continue; // Open southern arcade, built below.
      if(!detail){
        facade(a,b,c,d,lo,top,color,stone?1:0,len/4,(top-lo)/4);
        if(!tower)facade(a+.09*fx,b+.09*fz,c+.09*fx,d+.09*fz,top-.20,top,0x564b46);
        continue;
      }
      const at=(s,h,r=0)=>[a+ux*s+fx*r,h,b+uz*s+fz*r];
      const cross=(s,h,r,w,H,D,C)=>box(...at(s,h,r),w,H,D,C,ang);
      const flat=(s,y,r,w,h,col,m=0)=>poly([at(s+w/2,y,r),at(s-w/2,y,r),at(s-w/2,y+h,r),at(s+w/2,y+h,r)],col,m);
      if(tower){
        cross(len/2,top-.18,0,len+.06,.56,.52,0xaf9076);
        cross(len/2,top+.49,0,len*.54,1.05,.6,0xc5a785);
        if(i%6===0)flat(len/2,top-4.2,.04,.24,1.13,0x28212a);
        if(i%10===0)flat(len/2,top-9,.05,.28,1,0x342a28);
        if(i===12){
          flat(len/2,hi,.11,1.72,2.51,0x351f18);
          for(let j=-4;j<=4;j++)cross(len/2+j*.18,hi+1.24,.135,.16,2.41,.034,0x64412b);
          for(const k of [-1,1])cross(len/2+k*.93,hi+1.12,.13,.29,2.26,.23,0xc7a686);
          for(let j=0;j<3;j++)cross(len/2,hi+.13+j*.78,.17,1.56,.085,.065,0x392f2a);
          for(let j=0;j<9;j++){
            const t=(j+.5)*PI/9;
            cross(len/2+Math.cos(t)*.93,hi+2.2+Math.sin(t)*.96,.1,.36,.35,.27,0xead6b6);
          }
        }
        continue;
      }
      if(len<2)continue;
      cross(len/2,top+.04,.025,len+.09,.15,.36,mosque?cover:0x584b40);
      if(len>5&&special!=='upper'){
        cross(.42,(top+hi)*.5,.07,.085,top-hi,.10,0x66584c);
        if(historic||special==='juma')cross(len/2,top-3.1,.06,len,.135,.19,0x6b5440);
      }
      const count=hotel&&len>25?9:Math.max(1,Math.floor(len/(hotel?5.6:3.45)));
      const levels=Math.min(6,Math.max(floors,Math.floor((top-lo-1.7)/3)));
      const balcony=len>5&&(hotel&&len>25||!mosque&&historic&&fz>.35&&id%3!==0);
      if(special==='juma'&&len>17){
        for(let s=2.2;s<len;s+=4.5){
          cross(s,top-.49,.19,.75,.51,.22,0xa78c62);
          flat(s,top-.58,.315,.4,.18,0x5e4c37);
        }
      }
      if(hotel&&len>25){
        const y=top-2.55;
        for(let s=len*2.5/9;s<len*.78;s+=len/9){
          cross(s,y,.45,2.77,.12,1.05,0x443d3a);
          cross(s,y+.97,.91,2.77,.07,.09,0x383538);
          for(let j=-5;j<=5;j++)cross(s+j*.25,y+.51,.91,.04,.93,.055,0x353336);
        }
      }
      if(balcony&&!hotel){
        const y=top-3.1;
        cross(len/2,y,.41,len*.87,.25,.98,paint);
        cross(len/2,y+.98,.83,len*.87,.085,.095,paint);
        for(let v=.08*len;v<.93*len;v+=.42)cross(v,y+.5,.83,.044,1,.055,paint);
        for(let v=1;v<len;v+=2.4)cross(v,y+1.45,.79,.14,2.97,.15,paint);
      }
      for(let j=0;j<count;j++){
        const s=len*(j+.5)/count,[X,,Z]=at(s,0,.28),floor=ground(X,Z);
        const door=j===Math.floor(count/2)&&(special==='juma'?i===6:len>=longest*.94||special==='upper'&&i===12||special==='works'&&i===24)&&floor<top-2.8;
        for(let k=0;k<levels;k++){
          const y=top-2.42-k*3.04;
          if(door&&y<floor+2.72)continue;
          if(y<floor+.15||o.garage)continue;
          const w=Math.min(len/count*.72,hotel?(j===0||j===count-1?1.56:2.53):1.48);
          if(special==='upper'){
            if(k||len<8||i===0||i===14)continue;
            const Y=hi+2.1;
            flat(s,Y,.04,1.26,2.51,0xffe9bc,3);
            for(let l=0;l<12;l++){
              const t=l*PI/12,u=(l+1)*PI/12;
              const arc=(q,r)=>at(s+.63*r*cos(q),Y+2.51+.68*r*sin(q),.045);
              poly([arc(t,1),arc(u,1),at(s,Y+2.51,.045)],0x31424a);
              poly([arc(t,1),arc(u,1),arc(u,1.32),arc(t,1.32)],0xa8875e);
            }
            cross(s,Y-.09,.1,1.53,.15,.27,0xa5845d);
          }else if(mosque){
            const width=Math.min(w,1.14);
            flat(s,y,.045,width,1.37,0x28242a);
            for(let l=0;l<12;l++){
              const t=l*PI/12,u=(l+1)*PI/12;
              const arc=(q,r)=>at(s+width*.5*r*cos(q),y+1.37+.52*r*sin(q),.05);
              poly([arc(t,1),arc(u,1),at(s,y+1.37,.05)],0x28242a);
              poly([arc(t,1),arc(u,1),arc(u,1.32),arc(t,1.32)],0xc1a383);
            }
          }else{
            if(hotel&&k===3&&len>25&&j!==2&&j!==6)continue;
            if(!hotel&&!special&&Math.abs(X)<250&&Math.abs(Z)<220){
              const rim=id%3?0x6e5041:0x3b5b62;
              cross(s,y+.8,.028,w+.22,1.81,.041,0x423534);
              for(const edge of [-1,1])cross(s+edge*(w+.058)*.5,y+.8,.088,.082,1.69,.16,rim);
              cross(s,y+1.65,.097,w+.27,.115,.22,rim);
              cross(s,y-.04,.137,w+.31,.109,.32,0xad9882);
            }
            flat(s,y,.051,w,hotel?2.02:1.59,paint===0x4e6a87?0xdbeaff:0xffffff,3);
            if(k===0||special)cross(s,y,.092,w+.21,.096,.26,paint);
          }
        }
        if(door){
          flat(s,floor,.10,1.64,2.53,0x3d3028);
          flat(s,floor+.05,.115,1.46,2.33,paint);
          cross(s,floor+2.51,.19,1.98,.145,.52,0x7c644e);
          cross(s,floor+1.08,.15,.06,2.08,.04,0x30241c);
          cross(s+.21,floor+1.1,.19,.1,.16,.08,0xe8bd73);
        }
      }
    }
    if(detail)return;
    const gable=(hotel||special==='school'||special==='juma'||(id>0&&!mosque&&!tower&&id%4!==1))&&p.length===8;
    if(gable){
      if(hotel!==(Math.hypot(p[2]-p[0],p[3]-p[1])<Math.hypot(p[4]-p[2],p[5]-p[3])))pts.push(pts.shift());
      const [a,b,c,d]=pts,rise=hotel?4:Math.min(2.7,longest*.115);
      const ridge=(s,t)=>[(s[0]+t[0])/2,top+rise,(s[2]+t[2])/2];
      const e=ridge(a,d),f=ridge(b,c);
      poly([a,b,f,e],cover,2,longest/3,1);poly([c,d,e,f],cover,2,longest/3,1);poly([a,d,e],color);poly([c,b,f],color);
    }else{
      for(const t of T.ShapeUtils.triangulateShape(outline,[]))poly(t.map(i=>pts[i]),tower?0xc0ae91:cover);
    }
  }
  for(const source of M.buildings){
    const o=original?original.shell(source):source;
    if(o)tile(o.x,o.z).objects.push(o);
  }
  for(const t of tiles.values()){
    const B=batch();t.objects.forEach(o=>house(B,o,false));t.outer=B.make();scene.add(t.outer);
  }
  // Each nearby square uses a local road raster, avoiding a village-sized texture.
  const dust=sheet(512,(c,n)=>{
    c.fillStyle='#e1ded9';c.fillRect(0,0,n,n);grit(c,n,41);
    for(let i=0;i<4300;i++){
      const x=rnd()*n,y=rnd()*n,w=.55+4*rnd()**4,h=w*(.42+.49*rnd());
      c.fillStyle='#4a37284b';c.fillRect(x+.64,y+.88,w,h);
      c.fillStyle=rnd()<.4?'#ad967b88':'#fffaf1b0';c.fillRect(x,y,w,h);
    }
  });
  function atlas(x,z){
    const texture=sheet(512,(c,n)=>{
      c.scale(n/100,n/100);c.translate(-x,-z);
      c.fillStyle='#798252';c.fillRect(x,z,100,100);
      for(let i=0;i<135;i++){
        const X=x+rnd()*100,Z=z+rnd()*100,R=1+rnd()*8;
        const fade=c.createRadialGradient(X,Z,0,X,Z,R);
        fade.addColorStop(0,rnd()<.55?'#3b5c3591':'#baa26a71');fade.addColorStop(1,'#88835000');
        c.fillStyle=fade;c.fillRect(X-R,Z-R,R*2,R*2);
      }
      const paths=[];
      function trace(p){
        let s=new Path2D();s.moveTo(p[0],p[1]);
        for(let i=2;i<p.length;i+=2)s.lineTo(p[i],p[i+1]);return s;
      }
      for(const road of M.roads){
        const {p}=road;
        for(let i=2;i<p.length;i+=2){
          if(Math.min(p[i-2],p[i])>x+106||Math.max(p[i-2],p[i])<x-6||Math.min(p[i-1],p[i+1])>z+106||Math.max(p[i-1],p[i+1])<z-6)continue;
          paths.push([trace(p.slice(i-2,i+2)),road,i]);
        }
      }
      c.lineCap=c.lineJoin='round';
      for(const [s,r] of paths){
        c.lineWidth=r.w+2.9;c.strokeStyle='#735b404a';c.stroke(s);
        c.lineWidth=r.w+1.9;c.strokeStyle='#927541a2';c.stroke(s);
        c.lineWidth=r.w+1;c.strokeStyle='#baa078c2';c.stroke(s);
      }
      c.fillStyle='#b5a190';c.fillRect(-31,3,55,22);c.fillRect(-1604,125,60,66);c.fillRect(92,97,26,24);
      c.fillStyle='#c4b099';
      c.save();c.translate(-190,36);c.rotate(.506);c.fillRect(-22,-46,47,52);c.restore();
      c.save();c.translate(-456.5,-955);c.rotate(-.274);c.fillRect(-16,-8,32,31);c.restore();
      c.fillRect(40,21,22,11);
      for(const [s,r] of paths){
        c.lineWidth=r.w;c.strokeStyle=r.kind==='tertiary'?'#858589':r.w<2?'#d3bc9e':'#b4a393';c.stroke(s);
        if(r.w>2&&r.kind!=='tertiary'){c.lineWidth=r.w*.63;c.strokeStyle='#eed7b424';c.stroke(s)}
      }
      // Twin worn tracks with shared endpoints. Use the bisector at a bend.
      for(const [,r,i] of paths){
        if(r.w<3||r.kind==='tertiary')continue;
        const p=r.p;
        function track(k,side){
          const j=Math.max(0,k-2),l=Math.min(p.length-2,k+2);
          const u=p[l]-p[j],v=p[l+1]-p[j+1],s=side*(.79+.05*sin(.52*p[k]+p[k+1]*.27))/(Math.hypot(u,v)||1);
          return [p[k]-v*s,p[k+1]+u*s];
        }
        for(const side of [-1,1]){
          const [a,b]=track(i-2,side),[A,B]=track(i,side);
          const l=Math.hypot(a-A,b-B),n=Math.max(1,Math.ceil(l/1.5)),q=new Path2D();
          q.moveTo(a,b);
          for(let j=1;j<=n;j++){
            const t=j/n,k=sin(t*PI)*.16*sin(a*.6+t*l*.35+b*.3)/(l||1);
            q.lineTo(a+t*(A-a)+k*(B-b),b+t*(B-b)-k*(A-a));
          }
          c.strokeStyle='#70543f20';c.lineWidth=.85;c.stroke(q);
          c.strokeStyle='#71553b49';c.lineWidth=.53;c.stroke(q);
          c.strokeStyle='#efcf9955';c.lineWidth=.27;c.stroke(q);
        }
      }
      for(const o of M.buildings){
        if(o.l>x+105||o.r<x-5||o.t>z+105||o.bottom<z-5)continue;
        const path=trace(o.p);path.closePath();c.fillStyle='#a9937e';c.fill(path);
        c.strokeStyle='#4835221e';c.lineWidth=1.95;c.stroke(path);
        c.strokeStyle='#36281d38';c.lineWidth=.81;c.stroke(path);
        c.strokeStyle='#21101236';c.lineWidth=.29;c.stroke(path);
      }
    });
    texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
    return texture;
  }
  const farMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const landscape=new Map();
  function grid(x,z,size,n,close,outside=false,mask=0){
    const p=[],colors=[],uv=[],uv2=[],ix=[],h=size/n;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const a=x+i*h,b=z+j*h,y=outside?altitude(a,b)-1640:M.sample(a,b);
      const f=.71+.058*sin(a*.014+b*.018)+.042*cos(b*.075-a*.037);
      p.push(a,y,b);uv.push(a/4,b/4);uv2.push(i/n,1-j/n);
      if(close)colors.push(f*.95+.16,f*.91+.16,f*.91+.16);
      else colors.push(f*.265,f*.295,f*.135);
      if(i<n&&j<n){
        const k=j*(n+1)+i;
        if((j===0&&(mask&1))||(i===0&&(mask&2))||(j===n-1&&(mask&4))||(i===n-1&&(mask&8)))continue;
        ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
      }
    }
    // Stitch each transition from 20 m cells to 2 m cells with a triangle fan.
    if(mask){
      const add=(a,b)=>{
        const i=p.length/3;
        p.push(a,M.sample(a,b),b);uv.push(0,0);uv2.push(0,0);colors.push(.19,.21,.1);
        return i;
      };
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const fine=[i===0&&(mask&2),j===n-1&&(mask&4),i===n-1&&(mask&8),j===0&&(mask&1)];
        if(!fine.some(Boolean))continue;
        const k=j*(n+1)+i,ring=[k,k+n+1,k+n+2,k+1,k];
        const mid=add(x+h*(i+.5),z+h*(j+.5));
        for(let side=0;side<4;side++){
          const a=ring[side],b=ring[side+1];let prev=a;
          if(fine[side])for(let m=2;m<h;m+=2){
            const between=d=>p[3*a+d]+(p[3*b+d]-p[3*a+d])*m/h;
            const next=add(between(0),between(2));ix.push(mid,prev,next);prev=next;
          }
          ix.push(mid,prev,b);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('uv2',new T.Float32BufferAttribute(uv2,2));
    geo.setIndex(ix);geo.computeVertexNormals();
    let mat=farMat;
    if(close){
      mat=new T.MeshLambertMaterial({map:dust,vertexColors:true});
      mat.onBeforeCompile=s=>{
        s.uniforms.surface={value:mat.userData.surface};
        s.vertexShader='attribute vec2 uv2;varying vec2 roadUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n roadUV=uv2;');
        s.fragmentShader='uniform sampler2D surface;varying vec2 roadUV;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n vec2 km=roadUV*100.;vec2 grit=texture2D(map,km*.054).rg; float large=sin(.76*km.x+2.*sin(km.y*.51))*sin(km.y*.81);vec2 scatter=.0025*vec2(large,sin(.9*km.y+.68*km.x))+.018*(grit-vec2(.87));vec3 base=texture2D(surface,clamp(roadUV+scatter*smoothstep(0.,.007,min(min(roadUV.x,1.-roadUV.x),min(roadUV.y,1.-roadUV.y))),.001,.999)).rgb; diffuseColor.rgb*=base*(1.045+.055*large);');
      };
      mat.userData.surface=atlas(x,z);
    }
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=close;scene.add(mesh);return mesh;
  }
  for(let z=-2200;z<1200;z+=100)for(let x=-2200;x<1400;x+=100){
    const key=x*10000+z;landscape.set(key,{x,z,low:null});
  }
  // Continuous outer ring, sampled from the same elevation tile.
  for(const [x,z,w,d] of [[-6500,-6500,13000,4300],[-6500,1200,13000,5300],[-6500,-2200,4300,3400],[1400,-2200,5100,3400]]){
    const mesh=grid(x,z,w,100,false,true),p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const b=z+Math.floor(i/101)*d/100;
      p.setZ(i,b);p.setY(i,altitude(p.getX(i),b)-1640);
    }
    mesh.geometry.computeVertexNormals();
  }
  const details=batch();
  const {box,poly}=details;
  // A stone arch across the descending Caucasus Trail, with a clear opening.
  function bridge(){
    const x=-13.5,z=23.3,ang=.77,y=ground(x,z);
    const point=(s,h,r)=>[x+s*cos(ang)-r*sin(ang),y+h,z+s*sin(ang)+r*cos(ang)];
    for(const k of [-1,1]){
      const [X,,Z]=point(3.4*k,0,0);
      box(X,y-1,Z,2.4,6.4,2.95,0xc0aa8c,ang,1);
      M.obstacle(M.rect(X,Z,2.4,2.95,ang),y+5);
    }
    const ring=(a,r,b)=>point(cos(a)*r,2.18+sin(a)*r,b);
    for(let i=0;i<24;i++){
      const a=i*PI/24,b=(i+1)*PI/24;
      for(const k of [-1.48,1.48]){
        const edge=t=>point(2.18*cos(t),4.9,k);
        poly([ring(a,2.18,k),ring(b,2.18,k),edge(b),edge(a)],0xd7bf9e,1,.08,.54);
        poly([ring(a,2.18,k*1.01),ring(b,2.18,k*1.01),ring(b,2.64,k*1.01),ring(a,2.64,k*1.01)],i%3?0xc1a88b:0xa98d76);
      }
      poly([ring(a,2.18,-1.48),ring(b,2.18,-1.48),ring(b,2.18,1.48),ring(a,2.18,1.48)],0xb69778,1,.09,.78);
    }
    for(const k of [-1,1])box(...point(3.39*k,3.4,0),2.5,3,2.95,0xd7bf9e,ang,1);
    box(x,y+4.96,z,9.6,.34,3.3,0xab9177,ang);
    for(const k of [-1,1])box(...point(0,5.43,k*1.46),9.6,.85,.33,0xc6b29a,ang,1);
  }
  bridge();
  const street=window.KubachiStreet(T,M,scene);
  // Steps cut into the steeper portions of the old trail.
  for(const r of M.roads.filter(r=>r.kind==='steps'||r.id===1245843098)){
    const p=r.p;
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],a=p[i]-x,b=p[i+1]-z,len=Math.hypot(a,b),n=Math.ceil(len/.43);
      if(Math.abs(ground(x,z)-ground(x+a,z+b))<len*.16)continue;
      for(let j=0;j<n;j++){
        const X=x+a*(j+.5)/n,Z=z+b*(j+.5)/n;
        box(X,ground(X,Z)-.104,Z,1.55,.32,len/n+.012,j%2?0xb69f85:0xc4af97,Math.atan2(-a,b));
      }
    }
  }
  // The upper mosque: green ribbed dome and a pale, octagonal lookout.
  function upperMosque(){
    const o=M.buildings.find(a=>a.special==='upper'),Y=o.hi;
    const green=0x366c50,cream=0xe9d6ae;
    const layers=(x,z,n,profile,offset=.29)=>{
      for(let j=1;j<profile.length;j++){
        const [y,r]=profile[j-1],[h,w,color]=profile[j];
        for(let i=0;i<n;i++){
          const a=offset+i*TAU/n,b=offset+(i+1)*TAU/n;
          const p=(t,k,l)=>[x+cos(t)*k,Y+l,z+sin(t)*k];
          poly([p(a,r,y),p(b,r,y),p(b,w,h),p(a,w,h)],color);
          if(n===40)poly([p(a,r+.018,y),p(a+.014,r+.018,y),p(a+.014,w+.018,h),p(a,w+.018,h)],0x294b36);
        }
      }
    };
    const x=-283.3,z=-907.5;
    layers(-281,-915,40,[[8,4.3],[8.8,4.3,green],[9.6,4,green],[10.45,3.25,green],[11.1,2.15,green],[11.85,.9,green],[12.45,.42,green],[13.6,.01,green]]);
    const corners=[[-291.3,-927.4],[-265.8,-919.6],[-270.5,-904.2],[-295.8,-912.7]];
    corners.forEach(([a,b],i)=>{
      const [c,d]=corners[(i+1)%4];
      poly([[a,Y+8,b],[c,Y+8,d],[-281,Y+10.1,-915]],green);
    });
    layers(x,z,8,[[0,3.15],[12.8,3.15,cream],[13.4,2.68,cream],[26.7,2.68,cream],[27,2.94,0xece7da],[27.26,2.96,cream],[27.27,.01,cream]],.68);
    for(let i=0;i<8;i++){
      const a=.68+PI/8+i*PI/4;
      for(const [y,w,h] of [[4.8,.27,5.2],[25.45,.5,1.05]])box(x+cos(a)*2.49,Y+y,z+sin(a)*2.49,w,h,.08,0x37383e,a-PI/2);
      box(x+cos(a)*2.76,Y+28.35,z+sin(a)*2.76,.14,2.43,.14,0xfff8e7);
      box(x+cos(a)*2.76,Y+28.35,z+sin(a)*2.76,2.28,.095,.1,0xfff8e7,a-PI/2);
      for(let j=0;j<5;j++){
        const t=a+(j-2)*.155;
        box(x+cos(t)*2.74,Y+27.77,z+sin(t)*2.74,.082,1.16,.082,0xf9f2de);
      }
    }
    layers(x,z,8,[[29.48,3.27],[29.81,3.27,green],[30.64,.01,green]],.68);
    for(const [X,Z] of [[-292.45,-904.2],[-287.95,-902.82]]){
      const y=ground(X,Z);
      box(X,y+.97,Z,.83,2.63,.8,0xb19775,.294,1);
      box(X,y+2.32,Z,.92,.18,.92,0x665343,.294);
      M.obstacle(M.rect(X,Z,.83,.8,.294),y+2.4);
    }
    for(let j=0;j<21;j++){
      const X=-295+j*1.21,Z=-905+j*.372,y=ground(X,Z);
      if(j===3||j===4||j===5)continue;
      box(X,y+.23,Z,1.28,.78,.36,0xcab698,.294,1);
      box(X,y+1.42,Z,1.29,.067,.07,0x393c37,.294);
      for(const k of [-.4,0,.4])box(X+k,y+1,Z+k*.31,.05,.89,.06,0x303633);
      if(j%6===0)box(X,y+.87,Z,.61,2,.58,cream,.29,1);
      M.obstacle(M.rect(X,Z,1.27,.34,.29),y+1.5);
    }
  }
  upperMosque();
  // The south wall has fallen away. Keep the mapped footprint as the
  // retaining wall, with the surviving arcade set back from the lip.
  const juma=M.buildings.find(o=>o.special==='juma');
  function oldArcade(){
    const {p,top,lo}=juma;
    const x=p[6],z=p[7],u=p[4]-x,v=p[5]-z,len=Math.hypot(u,v);
    const a=Math.atan2(v,u),h=top-5.12;
    const pt=(s,y,d)=>[x+s*cos(a)+d*sin(a),y,z+s*sin(a)-d*cos(a)];
    const block=(s,y,d,w,H,D,t,m=1)=>box(...pt(s,y,d),w,H,D,t,a,m);
    block(len/2,(h+lo)/2,.25,len,h-lo,.53,0xb9a489);
    block(len/2,h,.28,len,.22,.75,0xb8a58b,0);
    poly([pt(0,h,0),pt(len,h,0),pt(len,h,6),pt(0,h,6)],0x877264);
    poly([pt(0,top,0),pt(len,top,0),pt(len,top,6),pt(0,top,6)],0x563e30);
    for(let k=0;k<8;k++)block(.5+k*3.05,top-.13,2.17,.19,.3,4.6,0x573e2d,0);
    block(len/2,top-.14,0,len,.35,.21,0x694936,0);
    const n=6,span=(len-1.4)/n,r=(span-.75)/2,base=h+2.26;
    for(let j=0;j<=n;j++){
      const s=.7+span*j;
      block(s,h+1.12,1.5,.77,2.27,.89,0xd4bb92);
      block(s,h+.18,1.5,.93,.36,.97,0x988068);
      block(s,base,1.5,1.04,.25,1,0xb09775);
      block(s,(base+top)/2,1.5,.77,top-base,.89,0xbba07f);
      if(j===n)continue;
      const arc=(t,c,d)=>pt(s+span/2+r*cos(t)*c,base+1.48*sin(t)*c,d);
      for(let i=0;i<16;i++){
        const l=i*PI/16,b=(i+1)*PI/16;
        const edge=t=>pt(s+span/2+r*cos(t),top,1.05);
        poly([arc(l,1,1.05),arc(b,1,1.05),edge(b),edge(l)],0xc2ad90,1,.064,.69);
        poly([arc(l,1,1),arc(b,1,1),arc(b,1.23,1),arc(l,1.23,1)],i%2?0xd6bf98:0xb89978);
        poly([arc(l,1,1),arc(b,1,1),arc(b,1,1.95),arc(l,1,1.95)],0x89735e);
      }
    }
  }
  oldArcade();
  function atan(y,x){return Math.atan2(y,x)}
  // Signage is drawn on the wall plane; no HTML labels floating over the landscape.
  function sign(text,x,y,z,w,h,a,bg='#24344a',ink='#fff2cb'){
    const cv=document.createElement('canvas');cv.width=1024;cv.height=160;
    const c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,1024,160);
    c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(8,8,1008,144);
    c.fillStyle=ink;c.textAlign='center';c.font='bold 80px Georgia';c.fillText(text,512,106,949);
    const map=new T.CanvasTexture(cv);
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    panel.rotation.y=a;panel.position.set(x,y,z);scene.add(panel);
  }
  const works=M.buildings.find(o=>o.special==='works'),hotel=M.buildings.find(o=>o.special==='hotel');
  for(const o of M.buildings.filter(o=>(!original||!['works','hotel','school'].includes(o.special))&&['works','hotel','school','clinic','town','club','garden'].includes(o.special))){
    const p=o.p,name=({works:'КУБАЧИНСКИЙ ХУДОЖЕСТВЕННЫЙ КОМБИНАТ',school:'КУБАЧИНСКАЯ ШКОЛА',hotel:'K U B A C H I    •    H O T E L',clinic:'БОЛЬНИЦА',town:'КУБАЧИ',club:'КЛУБ',garden:'ДЕТСКИЙ САД'})[o.special];
    for(let i=0;i<p.length;i+=2){
      const j=(i+2)%p.length,a=p[i],b=p[i+1],u=p[j]-a,v=p[j+1]-b,L=Math.hypot(u,v),ang=atan(v,u);
      if(L<13)continue;
      const winding=Math.sign(T.ShapeUtils.area(Array.from({length:p.length/2},(_,k)=>new T.Vector2(p[2*k],p[2*k+1]))));
      const f=v/L*winding,g=-u/L*winding;
      const X=a+u/2,Z=b+v/2;
      const width=Math.min(L*.62,o===works?22:11);
      const y=o===hotel&&L>25?o.top+1:o.top-3.05;
      if(L>22||o.special==='town')sign(name,X+f*.3,y,Z+g*.3,width,o===works?1.32:1.04,atan(f,g),'#e1d1b0','#2e4854');
      if(L>22){
        const floor=ground(X+f,Z+g);
        box(X+f*1.55,floor+3.18,Z+g*1.55,5.65,.24,3.2,0x4e5254,ang);
        for(const k of [-1,1])box(X+f*2.8+cos(ang)*k*2.5,floor+1.45,Z+g*2.8+sin(ang)*k*2.5,.19,3.54,.19,0x3c3f48,ang);
        for(let k=0;k<3;k++)box(X+f*(3-k*.7),floor-.08+k*.1,Z+g*(3-k*.7),5.55,.22,.85,0x998a79,ang);
      }
    }
  }
  // Red metal verge, rainwater pipes and the two chimneys of the hotel.
  if(!original)for(const s of [-1,1]){
    const x=hotel.x+s*17.5;
    box(x,hotel.top-6.4,hotel.z-9.13,.13,13.5,.13,0xa6402c);
    for(const v of [-1,1]){
      const edge=(t,y)=>[hotel.x+s*t,hotel.top+4.16-.229*t+y,hotel.z+v*9.49];
      poly([edge(0,0),edge(18.25,0),edge(18.25,-.48),edge(0,-.48)],0xb33821);
    }
    const point=(t,v)=>[hotel.x+s*t,hotel.top+4.16-.229*t,hotel.z+v*9.5];
    poly([point(0,-1),point(0,1),point(18.25,1),point(18.25,-1)],0xb5402d,2,8,1);
    box(hotel.x+s*7,hotel.top+2.62,hotel.z+3,.87,2.2,.82,0xe8d1b6);
    box(hotel.x+s*7,hotel.top+3.76,hotel.z+3,1.17,.15,1,0x873428);
  }
  // Ground-floor shops on an existing surveyed facade. The street stays clear.
  const shops=['ПРОДУКТЫ','СЕРЕБРО','ЛАВКА'],angle=Math.atan2(6.6,13.1);
  for(let i=0;i<3;i++){
    const x=-14.5+13.1*(i+.5)/3,z=1.8+6.6*(i+.5)/3;
    sign(shops[i],x-.23,ground(x,z)+3.05,z+.43,3.36,.65,-angle,'#233736','#fae7c5');
  }
  // Small details at eye level: lamp posts, utility lines and the market.
  function pole(x,z){
    const y=ground(x,z);
    M.obstacle(M.rect(x,z,.12,.12),y+5.92);
    box(x,y+2.84,z,.117,6,.117,0x53473d);
    box(x,y+5.44,z,1.47,.089,.11,0x40382e);
    for(const s of [-.51,0,.51])box(x+s,y+5.58,z,.092,.21,.095,0x576367);
    return [x,y+5.65,z];
  }
  function wires(line){
    let prev;
    for(const [x,z] of line){
      const p=pole(x,z);
      if(prev)for(const offset of [-.52,.52]){
        const [a,b,c]=prev;
        let from=[a+offset,b,c];
        for(let i=1;i<=9;i++){
          const t=i/9,next=[a+(x-a)*t+offset,b+(p[1]-b)*t-.9*sin(t*PI),c+(z-c)*t];
          poly([from,next,[next[0],next[1]+.033,next[2]],[from[0],from[1]+.033,from[2]]],0x362b26);
          from=next;
        }
      }
      prev=p;
    }
  }
  wires([[-55,11],[-32,14],[-6,21],[13,26],[38,29],[66,26]]);
  wires([[-383,-886],[-352,-889],[-315,-896],[-288,-890],[-249,-879]]);
  const special=details.make();scene.add(special);
  // Low-cost trees in the valleys. No trees on building footprints or streets.
  const leafGeo=new T.IcosahedronGeometry(1,0),bark=new T.CylinderGeometry(.12,.26,4,5);
  const leaves=new T.InstancedMesh(leafGeo,farMat.clone(),5600),trunks=new T.InstancedMesh(bark,new T.MeshLambertMaterial({color:0x62523b}),2800);
  leaves.material.vertexColors=false;
  const obj=new T.Object3D();let count=0;
  for(let i=0;i<9500&&count<2800;i++){
    const x=rnd()*3280-2050,z=rnd()*3090-2060;
    if(.55*sin(x*.025)+.64*cos(z*.015+x*.017)<rnd()*.85||M.near(x,z)?.d<9||M.hit(x,z,4)||Math.hypot(x+1570,z-180)<110||Math.hypot(x,z)<140)continue;
    const y=ground(x,z),h=3+rnd()*4;
    M.obstacle(M.rect(x,z,.37,.37),y+h*.65);
    obj.position.set(x,y+1,z);obj.scale.set(1,h*.19,1);obj.updateMatrix();trunks.setMatrixAt(count,obj.matrix);
    for(let k=0;k<2;k++){
      obj.position.set(x+k*.95,y+h*(k?.56:.8),z);obj.scale.set(h*.39,h*.52,h*.44);
      obj.updateMatrix();leaves.setMatrixAt(count*2+k,obj.matrix);
      leaves.setColorAt(count*2+k,new T.Color([0x526837,0x7d823f,0xb77d28,0x596934,0x657735][Math.floor(rnd()*5)]));
    }
    count++;
  }
  leaves.count=count*2;trunks.count=count;scene.add(leaves,trunks);
  // Use the same leafy canopies as the story, with trunks outside the roads.
  const breeze={value:0},beds={grove:[],poplars:[],pots:[],garden:[]};
  function plant(x,z,h,narrow=false){
    const near=M.near(x,z);
    if(M.hit(x,z,.95)||(near&&near.d<near.s.road.w/2+1.35))return;
    const list=narrow?beds.poplars:beds.grove;
    list.push([x,z,h,[0xd59537,0x829344,0xbb6328,0xe6ad41,0x6c8434][list.length%5]]);
    M.obstacle(M.rect(x,z,.34,.34),ground(x,z)+h);
  }
  for(const p of [[-30,3,4],[-5,1,5],[4,4,3],[19,25,3.9],[35,16,4],[62,17,4],[73,27,4],
    [82,95,4],[87,93,3.2],[97,99,5],[108,95,3.7],[125,120,4.6],[-217,19,6],[-206,9,4.2],
    [-171,40,6],[-164,35,4],[-204,15,4.8],[-158,20,5],[-190,3,3.8],[-433,-933,4],[-466,-949,4]])plant(...p);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++)plant(-1571+side*(23+i%2),134+9*i,6+i%4,true);
    for(let i=0;i<4;i++)plant(-1571+side*28,131+i*12,3.6+i*.28);
  }
  for(const p of [[90,100,7],[89,102,5],[59,16,6],[-162,25,6],[-164,28,7],[-166,32,6],[-212,17,7],[-213,20,7]])plant(...p,true);
  const garden=window.KubachiView?.foliage(T,{region:{root:scene,ground},liveWind:breeze},scene,beds);
  const release=g=>{scene.remove(g);g.traverse(o=>o.geometry?.dispose())};
  const walkers=[];
  if(people)for(const [i,[x,z,a]] of [[-17,5,.3],[-12,7,2.75],[-9,8,-1.2],[-5,18,-.45],[3,16,2.7],[7,18,-2.1],[18,20,1.35],[67,58,2.3],[97,102,.5],[-305,-896,.4],[-166,6,1.6],[-1564,153,-1.5],[-421,-935,.3],[124,339,1.9],[-386,-895,-1.2]].entries()){
    if(M.hit(x,z,.3))continue;
    M.obstacle(M.rect(x,z,.39,.36),ground(x,z)+1.68);
    const person=people.neighbor([8,6,9,3,7,14,0,4,3,2,17,9,6,7,8][i]);
    person.root.position.set(x,ground(x,z),z);person.root.rotation.y=a;scene.add(person.root);
    walkers.push(person);
  }
  let prevX,prevZ;
  function update(x,y,z,dt){
    for(const person of walkers){const p=person.root.position;person.root.visible=Math.hypot(p.x-x,p.z-z)<87;if(person.root.visible)person.anim.update(dt,{idle:true,speed:0})}
    original?.update(x,z);street(x,z);
    breeze.value+=dt;
    if(garden)for(const o of garden.children){
      const center=o.userData.center;
      if(center)o.visible=Math.hypot(center[0]-x,center[1]-z)<185;
    }
    sky.position.set(x,y,z);sun.position.set(x+57,y+68,z-39);sun.target.position.set(x,y,z);
    if(Math.hypot(x-prevX,z-prevZ)<18)return;
    prevX=x;prevZ=z;
    for(const t of tiles.values()){
      const d=Math.hypot(x-t.x,z-t.z);
      if(d<145&&!t.detail){
        const B=batch(),homes=[];
        for(const o of t.objects){
          const h=original?.home(o);
          if(h)homes.push(h);
          else {house(B,o,false);house(B,o,true)}
        }
        t.detail=B.make();original?.parts.neighbourhood(t.detail,homes);scene.add(t.detail);
      }else if(d>209&&t.detail){release(t.detail);t.detail=null}
      t.outer.visible=!t.detail&&d<1670;
    }
    for(const t of landscape.values()){
      const d=Math.hypot(x-t.x-50,z-t.z-50);
      if(d<176&&!t.high)t.high=grid(t.x,t.z,100,50,true);
      if(d>220&&t.high){
        t.high.material.userData.surface.dispose();t.high.material.dispose();release(t.high);t.high=null;
      }
    }
    for(const [key,t] of landscape){
      const d=Math.hypot(x-t.x-50,z-t.z-50);
      if(t.high||d>2400){if(t.low)t.low.visible=false;continue}
      const mask=d>330?0:[-100,-1000000,100,1000000].reduce((m,k,i)=>landscape.get(key+k)?.high?m|(1<<i):m,0);
      if(!t.low||t.mask!==mask){
        if(t.low)release(t.low);
        t.mask=mask;t.low=grid(t.x,t.z,100,5,false,false,mask);
      }
      t.low.visible=true;
    }
  }
  return {scene,update,sun,hemi,contact:window.KubachiContact(T,M,scene)};
};
