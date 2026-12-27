// Private living rooms share their geometry, not the owner's save or a room ID.
// X runs along the table. The entrance is on the south wall (+Z).
window.KubachiVisitRoom=(()=>{
  const {min,max,hypot,sin,cos,PI}=Math;
  const seats=[[.38,-.68,-PI/2],[-.62,-.68,-PI/2],[1.38,-.68,-PI/2],[2.47,-1.68,PI],
    [.38,-2.68,PI/2],[-.62,-2.68,PI/2],[1.38,-2.68,PI/2],[-1.72,-1.68,0]];
  const furniture=[[-1.285,-2.29,2.045,-1.07],[-4.36,-4.8,-3.65,-1.29],[3.48,-4.8,4.35,-1.26],
    [-4.36,-.87,-3.36,1.78],[3.32,-.53,4.36,2.07],[-1.84,-4.8,1.88,-4.22],[-3.11,2.16,-1.34,2.7]];
  const clear=(x,z,r=.218)=>x>=-4.35+r&&x<=4.35-r&&z>=-4.8+r&&z<=2.7-r&&
    !furniture.some(([a,b,c,d])=>x>a-r&&x<c+r&&z>b-r&&z<d+r)&&
    !seats.some(([a,b])=>hypot(x-a,z-b)<.29+r);
  function move(p,dx,dz){
    if(p.guestSeat)return false;
    const n=max(1,Math.ceil(hypot(dx,dz)/.11));let ok=false;
    for(let i=0;i<n;i++){
      if(dx&&clear(p.ix+dx/n,p.iz)){p.ix+=dx/n;ok=true}
      if(dz&&clear(p.ix,p.iz+dz/n)){p.iz+=dz/n;ok=true}
    }
    return ok;
  }
  function spawn(others,from){
    const available=(x,z)=>clear(x,z,.25)&&!others.some(q=>hypot(x-(q.roomPos?.[0]??q.ix),z-(q.roomPos?.[1]??q.iz))<.73);
    // In pairs, enter shoulder to shoulder, with a clear view of both faces at the table.
    if(!from){
      for(const pt of [[-.33,1.02],[.63,1.16],[1.42,.88],[-1.15,.81]])if(available(...pt))return pt;
      from=[.1,1.77];
    }
    for(let r=0;r<4;r+=.68)for(let k=0;k<12;k++){
      const u=from[0]+r*cos(k*PI/6),v=from[1]+r*sin(k*PI/6);
      if(available(u,v))return [u,v];
    }
    return [.1,1.8];
  }
  function build(T,scenery,loader){
    const root=new T.Group();root.position.y=-500;
    const cream=0xffedc4,ink=0x302a26,brass=0xd29643,tea=0x953f0f,glaze=0xf1ead9;
    const mats={},palettes=[
      [0x964133,0xefe0c2,0x713c24,0xf3c77a],[0x246160,0xe7ddd0,0x543c30,0xffdbc1],
      [0x315079,0xefe2c9,0x956640,0xf5cc7c],[0x773b59,0xf1dac6,0x63422b,0xffc084]];
    const rgb=t=>{if(T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;else t.encoding=T.sRGBEncoding;return t};
    const material=(name,map,light=false,gloss=0)=>mats[name]=new (light?T.MeshBasicMaterial:gloss?T.MeshPhongMaterial:T.MeshLambertMaterial)({
      map:map||null,side:T.DoubleSide,vertexColors:true,...(gloss?{shininess:gloss,specular:0x89714f}:{})});
    const oak=rgb(loader.load('highland/Oak.webp'));
    material('wood',oak);material('plain');material('gold',null,false,33);material('bulb',null,true);
    material('weave',scenery.woven());material('trim');material('wall');material('dark',oak);
    // The view from each address is drawn once per time band, with terraces and houses
    // occluding one another. The same small backing canvas is re-used across visits.
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=420;
    const g=canvas.getContext('2d');
    material('sky',rgb(new T.CanvasTexture(canvas)),true);
    function hillView(seed,sun){
      let r=13017+seed*437;
      const rand=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
      const poly=(color,...a)=>{
        g.fillStyle=color;g.beginPath();g.moveTo(a[0],a[1]);
        for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1]);
        g.closePath();g.fill();
      };
      const sky=g.createLinearGradient(0,0,0,235);
      sky.addColorStop(0,['#6898c1','#66729b','#13223d'][sun]);
      sky.addColorStop(.8,['#f3ead8','#ffba8b','#71829a'][sun]);g.fillStyle=sky;g.fillRect(0,0,768,420);
      for(let i=0;i<60;i++){
        const x=rand()*780,y=rand()*145;
        g.fillStyle=sun===2?'#fff7cd88':'#fff6dd22';
        if(sun===2)g.fillRect(x,y,1.7,1.7);
        else{g.beginPath();g.ellipse(x,y,rand()*62+19,rand()*6+1,-.06,0,2*PI);g.fill()}
      }
      function ridge(x,n){
        const a=seed*.75+n*4.1;
        return 86+n*39+29*sin(a+x*.0091)+16*sin(x*.015+a*.8)+6*sin(x*.041+a)+3*sin(x*.107+a)+1.6*sin(x*.41);
      }
      for(let k=0;k<5;k++){
        const colors=[['#c4d3d7','#99b3c5','#809fa9','#627d78','#6b8258'],['#d99780','#aa7e82','#71697c','#46546a','#494944'],['#586a83','#46536b','#374660','#2c3c50','#233143']][sun];
        g.fillStyle=colors[k];g.beginPath();g.moveTo(0,420);
        for(let x=0;x<=770;x+=2)g.lineTo(x,ridge(x,k)+rand()*3);
        g.lineTo(770,420);g.fill();
        for(let n=0;n<230;n++){
          const x=rand()*768,y=ridge(x,k)+rand()*38,t=rand();
          poly(t<.5?'#12253a0d':'#ffffff0a',x,y,x+4+t*10,y-1,x-48+t*43,y+50);
        }
      }
      const tiles=['#bac4c9','#9e5140','#7c8687','#b7aa96','#aeb9b0','#7c8d9c'];
      const trees=(x,y,size)=>{
        for(let k=0;k<6;k++){
          const a=x+size*(rand()-.5),b=y+size*(rand()-.5),d=size*(.3+rand()*.36);
          g.fillStyle=sun===2?'#1a2534':k%3?'#3a553b':'#51683c';
          g.beginPath();g.ellipse(a,b,d*.78,d,0,0,PI*2);g.fill();
        }
      };
      for(let row=0;row<7;row++){
        for(let x=rand()*34-40;x<798;x+=23+row*5+35*rand()){
          const w=(18+row*5)*(rand()*.45+.85),h=w*(.41+rand()*.21),y=202+row*39+sin(seed+x*.008+row*.57)*30+rand()*22;
          if(rand()<.23){trees(x,y,w*.69);continue}
          if(row===1&&x>204&&x<277){
            g.fillStyle='#b0a082';g.fillRect(x,y-59,13,59);g.fillStyle='#5b5751';g.fillRect(x-2,y-62,17,5);
            poly('#476457',x-1,y-62,x+6,y-73,x+14,y-62);
          }
          g.fillStyle='#403d3e90';g.fillRect(x-4,y+1,w*1.38,4);
          g.fillStyle=['#b7ae95','#d4c6a9','#cab79b','#e0d3b8'][Math.floor(rand()*4)];g.fillRect(x,y-h,w,h);
          poly('#837867',x+w,y-h,x+1.28*w,y-h-4,x+1.28*w,y-4,x+w,y);
          poly(tiles[Math.floor(rand()*tiles.length)],x-3,y-h,x+w,y-h,x+w*1.3+2,y-h-4,x+.94*w,y-h-w*.22-3,x+w*.22,y-h-w*.22);
          for(let k=0;k<4;k++)for(let t=0;t<(h>16?2:1);t++){
            g.fillStyle='#4a5256';g.fillRect(x+(.1+k*.225)*w,y-h*.88+h*.4*t,w*.106,h*.235);
          }
          if(rand()<.34)trees(x+w*.92,y+5,w*.35);
        }
      }
      g.fillStyle=['#ccdcea30','#cb77674a','#0d1b37c9'][sun];g.fillRect(0,170,768,250);
      if(sun)for(let j=0;j<70;j++){
        const x=40+rand()*690,y=227+rand()*192;
        g.fillStyle='#ffc4769b';g.fillRect(x,y,3.4,4.2);
      }
      mats.sky.map.needsUpdate=true;
    }
    // Variation in wool is independent of the fixed UV layout of window, cutlery and plates.
    const carpet=document.createElement('canvas');carpet.width=768;carpet.height=512;
    material('rug',rgb(new T.CanvasTexture(carpet))).map.anisotropy=4;
    function weave(next){
      const ctx=carpet.getContext('2d'),wool=scenery.woven().image;
      const colors=[['#66251f','#2d4554'],['#1c4547','#853d28'],['#243d5b','#863637'],['#682e40','#896248']][next];
      ctx.drawImage(wool,0,0,768,512);
      ctx.globalCompositeOperation='source-atop';ctx.fillStyle=colors[0]+'54';ctx.fillRect(0,0,768,512);
      ctx.globalCompositeOperation='source-over';
      for(const d of [37,45]){
        ctx.strokeStyle=d===37?'#dfb576':colors[1];ctx.lineWidth=d===37?4:7;
        ctx.strokeRect(d,d,768-d*2,512-d*2);
      }
      for(let y=0;y<512;y+=2){ctx.fillStyle=y%6?'#140b131a':'#fff1e516';ctx.fillRect(0,y,768,1)}
      mats.rug.map.needsUpdate=true;
    }
    const fill=new T.PointLight(0xffdeb9,.18,5.5,1.1);
    fill.position.set(-.55,2.42,-2.37);root.add(fill);
    // Feathered contact patches are batched once. No shadow pass on mobile.
    const shade=document.createElement('canvas');shade.width=shade.height=96;
    const pen=shade.getContext('2d'),fade=pen.createRadialGradient(48,48,0,48,48,48);
    for(const [stop,alpha] of [[0,.8],[.37,.58],[.68,.23],[1,0]])fade.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
    pen.fillStyle=fade;pen.fillRect(0,0,96,96);
    const shadow=new T.CanvasTexture(shade);
    function darkness(key,opacity){
      mats[key]=new T.MeshBasicMaterial({color:0x1c110c,map:shadow,transparent:true,opacity,depthWrite:false});
    }
    darkness('contact',.72);darkness('soft',.49);
    function batch(draw){
      const group=new T.Group(),parts=new Map();
      function put(shape,color,x,y,z,mat='plain',rx=0,ry=0,rz=0){
        let data=parts.get(mat);
        if(!data)parts.set(mat,data={pos:[],nor:[],uv:[],col:[],idx:[]});
        const c=new T.Color(color);
        shape.rotateX(rx);shape.rotateY(ry);shape.rotateZ(rz);shape.translate(x,y,z);
        const k=data.pos.length/3;
        data.pos.push(...shape.attributes.position.array);data.nor.push(...shape.attributes.normal.array);
        data.uv.push(...shape.attributes.uv.array);
        for(let j=0;j<shape.attributes.position.count;j++)data.col.push(c.r,c.g,c.b);
        for(const j of shape.index.array)data.idx.push(k+j);
        shape.dispose();
      }
      const box=(c,x,y,z,w,h,d,...rest)=>put(new T.BoxGeometry(w,h,d),c,x,y,z,...rest);
      const cyl=(c,x,y,z,r,h,b=r,...rest)=>put(new T.CylinderGeometry(r,b,h,20),c,x,y,z,...rest);
      const orb=(c,x,y,z,r,h=r,d=r,...rest)=>put(new T.SphereGeometry(1,12,7).scale(r,h,d),c,x,y,z,...rest);
      const ring=(c,x,y,z,r,t=.008,ax=PI/2,ay=0)=>put(new T.TorusGeometry(r,t,5,22),c,x,y,z,'gold',ax,ay);
      function cup(x,y,z){
        cyl(glaze,x,y+.011,z,.088,.014,.064);ring(brass,x,y+.02,z,.082,.004);
        cyl(0xe5c08c,x,y+.062,z,.04,.094,.033,'gold');
        cyl(tea,x,y+.066,z,.038,.071,.041);ring(brass,x,y+.107,z,.039,.003);
      }
      draw({box,cyl,orb,ring,cup});
      for(const [mat,row] of parts){
        const geo=new T.BufferGeometry();
        for(const [name,a,size] of [['position',row.pos,3],['normal',row.nor,3],['color',row.col,3],['uv',row.uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(a,size));
        geo.setIndex(row.idx);group.add(new T.Mesh(geo,mats[mat]));
      }
      root.add(group);return group;
    }
    // The upper surface of the carpet sits 17 mm above the timber.
    batch(({box})=>{
      const pool=(x,z,w,d,hard=false,y=.021)=>box(0xffffff,x,y,z,w,.0006,d,hard?'contact':'soft');
      pool(.38,-1.68,4.9,3.09);
      pool(.38,-1.68,4.16,2.29);
      for(const [x,z] of seats){
        pool(x,z,.98,.96);
        for(const u of [-1,1])for(const v of [-1,1])pool(x+.188*u,z+.188*v,.238,.238,true);
      }
      for(const x of [-1.055,1.815])for(const z of [-2.066,-1.294])pool(x,z,.53,.53,true);
      for(const s of [-1,1]){
        pool(3.7*s,-3.05,1.37,4.11,false,.004);
        pool(3.68*s,.6,1.68,2.97,false,.004);
      }
      for(const [x,z,a] of seats)pool(x+.6*cos(a),z+.6*sin(a),.383,.36,false,.832);
      pool(1.483,-1.702,.683,.36,true,.845);
      pool(-.64,-1.68,.713,.354,true,.845);
    });
    const footprints=Array.from({length:4},()=>{
      const patch=new T.Mesh(new T.PlaneGeometry(.93,.63),mats.contact);
      patch.rotation.x=-PI/2;root.add(patch);return patch;
    });
    // Move the removable door wall out of the sight line only when the camera
    // tracks behind it, so a second player is still in frame at the entrance.
    const south=batch(({box,cyl,orb,ring})=>{
      box(0xffffff,0,1.61,2.76,8.82,3.26,.12,'wall');
      for(const [y,h,c] of [[.094,.18,ink],[.462,.6,0xffffff],[.812,.102,brass],[3.112,.167,0xffffff]])
        box(c,0,y,2.661,8.6,h,.062,'dark');
      for(let i=0;i<21;i++)box(0xb99973,-4+i*.4,.479,2.62,.027,.56,.04,'dark');
      box(0xffffff,.1,1.084,2.591,1.493,2.265,.191,'dark');
      for(const y of [.55,1.54]){
        box(0xaf906e,.1,y,2.483,1.217,.877,.056,'wood');
        for(const h of [-.35,.35])box(0xb99a72,.1,y+h,2.447,1.133,.028,.024,'wood');
      }
      orb(brass,-.42,1.05,2.401,.056);
      box(0xffffff,-2.19,.234,2.439,1.749,.456,.439,'wood');
      box(0xffffff,-2.19,.469,2.439,1.82,.093,.466,'trim');
      box(0x805538,-2.18,1.74,2.642,1.577,1.1,.098,'wood');
      box(0xdfbc79,-2.18,1.74,2.581,1.496,1.022,.032);
      box(0xffffff,-2.18,1.74,2.555,1.408,.943,.024,'sky');
      for(let k=0;k<3;k++){
        const x=1.65+.75*k,y=1.74+.1*(k%2);
        box(0xdabc8d,x,y,2.607,.596,.784,.067,'wood');
        box(cream,x,y,2.565,.508,.689,.036);
        box(k%2?0xbb954d:0x3a5b74,x,y,2.537,.427,.593,.019,'weave');
      }
      for(const x of [-.74,.94])box(0xd5c8b2,x,1.11,2.506,.089,2.28,.07,'wood');
      box(0xd5c8b2,.1,2.263,2.506,1.776,.112,.07,'wood');
    });
    batch(({box,cyl,orb,ring,cup})=>{
      const M=0xffffff;
      // Panelling, inlaid patterned floor and two secondary seating areas.
      box(M,0,1.61,-4.86,8.82,3.26,.12,'wall');
      box(0xf8edd9,0,3.27,-1.05,8.86,.1,7.7);
      box(0x3a261c,0,-.076,-1.05,8.76,.046,7.57);
      for(let i=0;i<29;i++)box(i%3===0?0xe2b687:0xf1c798,-4.2+i*.30,-.028,-1.05,.299,.056,7.55,'wood');
      box(M,.33,.009,-1.28,5.79,.016,4.912,'rug');
      for(const s of [-1,1]){
        box(M,4.41*s,1.61,-1.05,.12,3.26,7.55,'wall');
        for(const [y,h,c] of [[.094,.18,ink],[.462,.6,M],[.812,.102,brass],[3.112,.167,M]]){
          box(c,4.303*s,y,-1.05,.082,h,7.5,'dark');
          if(s<0)box(c,0,y,-1.05+3.711*s,8.6,h,.062,'dark');
        }
        if(s<0)for(let i=0;i<21;i++)box(0xb99973,-4+i*.4,.479,-1.05+s*3.67,.027,.56,.04,'dark');
        box(M,3.863*s,.277,.61,.76,.45,2.21,'dark');
        box(M,3.793*s,.524,.61,.85,.164,2.235,'trim');
        box(M,4.139*s,.833,.61,.184,.748,2.207,'trim');
        for(const k of [-1,0,1]){
          box(k?0xe2dbc7:0xc3b098,3.968*s,.799,.61+k*.676,.242,.44,.58,'weave',0,0,s*-.29);
        }
        box(M,3.982*s,1.08,-3.05,.541,2.16,3.41,'dark');
        for(let j=0;j<3;j++){
          const z=-4.173+j*1.123;
          box(0x272024,3.691*s,1.377,z,.056,1.313,1.052);
          box(M,3.677*s,.368,z,.062,.554,.982,'wood');
          orb(brass,3.617*s,.53,z,.04);
          for(let k=0;k<3;k++){
            const y=.713+.433*k;box(M,3.615*s,y,z,.227,.019,1.03,'wood');
            const x=3.595*s,motif=(j*5+k+(s>0?2:0))%6;
            if(motif===0){
              for(let b=0;b<7;b++){
                const h=.19+((3*b+j)%5)*.032;
                box([0x732b25,0x314b3b,0x385268,0x9e723a][(b+j)%4],x,y+.014+h*.5,z+(b-3)*.106,.158,h,.096);
                for(const dy of [.05,h-.024])box(brass,x-s*.082,y+dy,z+(b-3)*.106,.004,.014,.083);
              }
            }else if(motif===1){
              for(let b=-1;b<=1;b++)for(let l=0;l<2+(b+1)%2;l++){
                cyl((b+l)%2?0xcab393:0x8f4f34,x,y+.061+l*.059,z+b*.281,.124,.089,.066);
                ring(brass,x,y+.104+l*.059,z+b*.281,.117,.006);
              }
            }else if(motif===2){
              for(const b of [-1,1]){
                cyl(glaze,x,y+.215,z+b*.225,.19,.038,.12,'gold',0,0,s*PI/2);
                ring(0x165373,x-.021*s,y+.215,z+b*.225,.144,.012,0,PI/2);
                ring(brass,x-.021*s,y+.215,z+b*.225,.084,.013,0,PI/2);
              }
            }else if(motif===3){
              for(let n=0;n<4;n++)box(n%2?0xb9cdc9:cream,x,y+.052+n*.074,z+.031*(n%2),.156,.069,.712,'weave');
            }else for(let n=-1;n<=1;n++){
              const color=motif===4?[0xaf7347,brass,0xbaa178][n+1]:[0x53665a,0xd9bf87,0x914d36][n+1],d=z+n*.298;
              const a=n?.82:1;
              cyl(color,x,y+.039,d,.069,.057,.088,'gold');
              orb(color,x,y+.146*a,d,.098,.111*a,.098,'gold');
              cyl(color,x,y+.265*a,d,.042,.126*a,.061,'gold');
              ring(brass,x,y+.328*a,d,.044);
              ring(color,x,y+.218*a,d+.082,.058,.009,0,PI/2);
            }
          }
        }
        box(0xa27845,3.78*s,2.21,-3.05,.77,.109,3.48,'wood');
        box(ink,s*2.724,1.902,-4.711,1.732,2.051,.097,'dark');
        for(const j of [-1,0,1])for(const k of [-1,0,1]){
          const x=s*2.724+j*.532,y=1.911+k*.59;
          const c=[glaze,brass,0xd5ad82,0xe4ded2,0xc6d2d0,0xcfb26a][(6+j*2+k*3+s+6)%6];
          cyl(c,x,y,-4.63,.24,.068,.172,'gold',PI/2);ring(ink,x,y,-4.588,.177,.012,0);
          ring(brass,x,y,-4.59,.226,.009,0);
          ring(0x875033,x,y,-4.589,.057,.009,0);
          const petals=6+(k+1)*2;
          for(let u=0;u<petals;u++){
            const t=2*PI*u/petals;
            orb([0x2a5279,0x376754,0x823327][j+1],x+.115*cos(t),y+.115*sin(t),-4.586,.036,.017,.009,'plain',0,0,t);
          }
        }
      }
      box(M,0,1.946,-4.686,3.373,1.988,.145,'dark');
      box(M,0,1.956,-4.591,3.266,1.785,.069,'sky');
      for(const x of [-1.6,-.55,.55,1.6])box(cream,x,1.947,-4.547,.053,1.864,.056);
      box(cream,0,2.427,-4.548,3.281,.064,.04);
      box(0x79502f,0,2.96,-4.419,3.665,.059,.074,'wood');
      for(const s of [-1,1])for(let i=0;i<7;i++){
        const x=s*(1.26+i*.069);
        cyl(i%2?0xf0ddbd:0xd8c09e,x,1.991,-4.419,.064,1.925,.052,'plain',0,0,s*.033);
        for(const y of [1.1,1.15,2.79])cyl(brass,x+s*.033*(1.991-y),y,-4.419,.066,.019,.064,'gold');
      }
      box(M,0,.963,-4.498,3.61,.093,.534,'wood');
      for(const x of [-1.14,1.14]){
        cyl(0xa45232,x,1.102,-4.397,.138,.181,.097);
        for(let i=0;i<11;i++)orb(i%3?0x496335:0x7b9035,x+.148*cos(i*2.4),1.28+i*.017,-4.362+.084*sin(i*2.4),.083,.133,.053,'plain',0,0,-.69*cos(i*2.4));
      }
      // Joinery, plates, tea glasses and the samovar.
      for(const [x,z,a] of seats){
        for(const u of [-1,1])for(const v of [-1,1])box(M,x+.188*u,.242,z+.188*v,.047,.48,.047,'dark');
        box(M,x,.481,z,.49,.098,.49,'trim');
        const X=x-.245*cos(a),Z=z-.245*sin(a);
        for(const v of [-1,1])box(M,X-.22*v*sin(a),.716,Z+.22*v*cos(a),.044,.567,.044,'dark');
        box(M,X,.847,Z,.066,.244,.465,'dark',0,-a);
      }
      for(const x of [-1.055,1.815])for(const z of [-2.066,-1.294])cyl(0xc18a4c,x,.38,z,.067,.75,.089,'wood');
      box(M,.38,.756,-1.68,3.296,.104,1.143,'wood');
      box(0xe5d4b8,.38,.819,-1.68,3.308,.022,1.169,'plain');
      box(M,.38,.835,-1.68,3.34,.012,.414,'weave');
      for(const [x,z,a] of seats){
        const u=cos(a),v=sin(a);
        cyl(glaze,x+.6*u,.843,z+.6*v,.135,.022,.093,'gold');
        ring(brass,x+.6*u,.857,z+.6*v,.123,.005);
        box(0xd0a46a,x+.61*u-.185*v,.842,z+.61*v+.185*u,.164,.012,.021,'gold',0,-a);
      }
      for(const y of [.882,1.226])cyl(brass,1.483,y,-1.702,.129,.081,.151,'gold');
      orb(0xefad55,1.483,1.065,-1.702,.175,.181,.175,'gold');
      cyl(brass,1.483,1.297,-1.702,.047,.105,.097,'gold');
      for(const s of [-1,1])box(ink,1.483+s*.18,1.091,-1.702,.126,.044,.067);
      for(const y of [.903,1.185,1.259])ring(0xb67831,1.483,y,-1.702,.137,.009);
      cyl(brass,1.483,1.018,-1.473,.025,.153,.021,'gold',PI/2);
      cyl(brass,1.483,1.003,-1.413,.027,.091,.021,'gold');
      box(0x4d3425,1.483,1.067,-1.413,.087,.022,.021);
      ring(0x714027,1.483,1.34,-1.702,.061,.013,0);
      cyl(brass,.38,2.948,-1.68,.014,.55);
      cyl(M,.38,2.617,-1.68,.17,.226,.39,'trim');ring(brass,.38,2.504,-1.68,.386,.018);
      orb(0xffe1a2,.38,2.482,-1.68,.109,.078,.109,'bulb');
    });
    // A family collection lives on its own console beside the door. Rebuild just
    // this small item when the household changes, not the shared room or its textures.
    function collection(subject){
      return batch(({box,cyl,orb,ring})=>{
        const z=2.426;
        if(subject===0){
          for(let n=-1;n<=1;n++){
            const x=-2.2+n*.469,r=n?.186:.235;
            cyl(0xc7cbd1,x,.536+r,z,r,.041,r*.71,'gold',-PI/2);
            for(const d of [.36,.69,.9])ring(0x55566a,x,.536+r,z-.023,r*d,.007,0);
          }
        }else if(subject===1||subject===7){
          for(let i=-3;i<=3;i++){
            const x=-2.13+i*.179;
            box(i%2?0x70412d:0x375464,x,.561,z,.154,.081,.185,'wood');
            if(i%2===0){
              box(0x714f36,x,.802,z,.286,.372,.035,'wood');
              box(cream,x,.802,z-.024,.244,.325,.02);
              box(0xf1d097,x,.811,z-.036,.196,.257,.006,'sky');
            }
          }
        }else if(subject===2){
          for(let k=0;k<3;k++)box(k===1?0x326072:cream,-2.235+.033*k,.58+.101*k,z,1.064,.101,.301,'weave');
          for(let k=0;k<3;k++)orb(k===0?0x6e2a30:0xc29958,-2.35+.158*k,.9,z,.079);
        }else if(subject===3||subject===6){
          for(const x of [-2.519,-1.851]){
            cyl(0x82532b,x,.553,z,.205,.083,.147,'wood');
            if(subject===3)for(let i=0;i<15;i++)orb([0xcc5225,0xe4b93e,0x709141][i%3],x+.136*cos(2.4*i)*(1-i*.038),.614+i*.009,z+.136*sin(2.4*i)*(1-i*.038),.051);
            else for(let n=-1;n<=1;n++)orb(0xb16e36,x+n*.104,.636,z,.067,.118,.081,'plain',0,0,n*.41);
          }
        }else if(subject===4){
          box(0x723b28,-2.2,.592,z,.961,.161,.297,'wood');
          box(0x713327,-2.2,.798,z+.106,.941,.421,.041);
          for(let k=0;k<7;k++)for(let j=0;j<2;j++)cyl(j?brass:0xb0a79b,-2.54+k*.113,.754+j*.109,z+.06,.044,.016,.044,'gold',-PI/2);
        }else{
          box(0x79332a,-2.2,.66,z,.714,.16,.286);
          box(0x425365,-2.25,.79,z,.354,.106,.262);
          box(0x79332a,-2.25,.855,z,.361,.028,.264);
          for(const i of [-1,1])for(const j of [-1,1]){
            cyl(ink,-2.2+.213*i,.602,z+.134*j,.092,.051,.092,'plain',PI/2);
            cyl(brass,-2.2+.213*i,.602,z+.134*j,.052,.055,.052,'gold',PI/2);
          }
        }
      });
    }
    const treats=[0,1,2,3].map(index=>batch(({box,orb,cyl,ring})=>{
      const x=[-.64,-.02,.523,.99][index];
      cyl(glaze,x,.865,-1.68,.205,.045,.131,'gold');
      if(!index)for(let k=0;k<5;k++)cyl(k%2?0xc67731:0xe5a852,x,.902+k*.026,-1.68,.17,.026);
      else for(let k=0;k<19;k++){
        const u=x+.139*cos(k*2.4)*(1-k*.038),v=-1.68+.142*sin(k*2.4)*(1-k*.038),y=.927+k*.005;
        if(index===2)box(0xd8a864,u,y,v,.082,.036,.071,'plain',0,k);
        else orb(index===3?0x622735:k%2?0xeb9c35:0xffb947,u,y,v,.042);
      }
    }));
    const cups=seats.map(()=>batch(({cup})=>cup(0,0,0)));
    let variant=-1,lastHouse=-1,display,band=-1;
    function update(p,others,subject=p.visit%8){
      const next=(p.visit*7+Math.floor(p.visit/5)+subject)%4;
      const sun=p.hour>=20||p.hour<7?2:p.hour>17?1:0;
      if(lastHouse!==p.visit||band!==sun){
        hillView(p.visit,sun);band=sun;fill.intensity=sun===2?.32:.14;
      }
      if(lastHouse!==p.visit){
        if(display){
          display.removeFromParent();
          for(const piece of display.children)piece.geometry.dispose();
        }
        display=collection(subject);lastHouse=p.visit;
      }
      if(next!==variant){
        variant=next;weave(next);
        const [color,wall,wood]=palettes[next];
        mats.trim.color.setHex(color);mats.wall.color.setHex(wall);mats.dark.color.setHex(wood);
      }
      const guests=[p,...others];
      let standing=0;
      for(const q of guests)if(!q.guestSeat&&q.ix!=null&&q.iz!=null&&standing<footprints.length){
        const patch=footprints[standing++];
        patch.visible=true;patch.position.set(q.ix,.026,q.iz);
      }
      for(let j=standing;j<footprints.length;j++)footprints[j].visible=false;
      treats.forEach((o,i)=>o.visible=!i||guests.some(q=>q.guestTray===i&&q.visit===p.visit));
      return palettes[next][3];
    }
    const clamp=(n,a,b)=>max(a,min(n,b));
    function view(camera,p,cam,actors,peers){
      const all=[p,...peers],portrait=camera.aspect<1;
      const u=cos(cam.yaw),v=sin(cam.yaw),at=!!p.guestSeat;
      // The camera backs through the entrance on approaches and at the table.
      // At the side walls it can still get close without looking through furniture.
      const facing=clamp((-v-.81)/.19,0,1);
      const aperture=clamp((3.13-abs(p.ix))/1.05,0,1)*facing;
      const back=2.3+aperture*2.54;
      let arm=0;
      for(let k=.08;k<2.78;k+=.08){
        const x=p.ix-u*k,z=p.iz-v*k;
        if(x< -3.25||x>3.23||z< -4.07||z>back)break;
        arm=k;
      }
      let x=p.ix,z=p.iz,y=1.59;
      const me=actors.get('me')?.o;
      if(me)me.visible=at||arm>1;
      if(at){
        const a=.48*sin(cam.yaw+.49);
        x=.38+3.53*sin(a);z=2.793-.53*abs(a);y=2.288+.33*cam.pitch;
        camera.position.set(x,y-500,z);camera.lookAt(.38,-499.08,-1.72);camera.fov=portrait?86:56;
      }else{
        if(arm>1){
          x-=arm*u;z-=arm*v;y+=.253*arm;
          const nearDoor=clamp(p.iz+.1,0,1)*aperture*clamp((arm-1.16)/1.24,0,1);
          x+=(.14-p.ix)*nearDoor;
        }
        camera.position.set(x,y-500,z);
        camera.lookAt(x+u*3,y-500-(arm>1?.933:.275)-clamp(2.05*cam.pitch,-.82,1.6),z+v*3);
        camera.fov=portrait?86:66;
      }
      south.visible=z<=2.352;
      camera.updateProjectionMatrix();
      for(const q of peers){
        const o=actors.get(q.pid)?.o;
        if(o&&hypot(q.ix-x,q.iz-z)<.58)o.visible=false;
      }
      for(const [i,[a,b,theta]] of seats.entries()){
        const guest=all.find(q=>q.guestSeat===i+1),cup=cups[i];
        const wrist=guest?.sip&&actors.get(guest===p?'me':guest.pid)?.model?.limbs?.[1]?.wrist;
        if(wrist){
          const grip=root.worldToLocal(wrist.localToWorld(new T.Vector3(0,-.096,.01)));
          cup.position.set(grip.x,grip.y-.058,grip.z);
        }else cup.position.set(a+.706*cos(theta)+.24*sin(theta),.848,b+.706*sin(theta)-.24*cos(theta));
      }
    }
    return {root,update,view};
  }
  const abs=Math.abs;
  return {spawn,seats,clear,move,build};
})();
