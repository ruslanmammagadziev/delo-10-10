// Outdoor celebration in the forecourt of the Kubachi art works. Local u is
// along the front elevation, v points down the yard. The entrance aisle stays
// open from the road to the two columns flanking the main door.
window.KubachiFestivalYard=(()=>{
  const {sin,cos,PI,atan2}=Math,X=-453.955,Z=-945.965,Y=-61.33,U=.96271,V=.27046;
  const P=(u,v)=>[X+U*u+V*v,Z-V*u+U*v];
  const near=(x,z)=>(x-X-1.8)**2+(z-Z-9)**2<73*73;
  function clear(x,z){
    x-=X;z-=Z;
    if(Math.abs(x)>25||z<-25||z>26)return false;
    const v=V*x+U*z;
    return Math.abs(U*x-V*z)<16.36&&v>-19&&v<22.79;
  }
  function onFloor(p){
    if(!near(p.x,p.z)||p.ride||p.car>=0||p.hit||p.lift||p.inside||p.carriedHandle||p.action&&p.action!=='dance')return false;
    const x=p.x-X,z=p.z-Z,u=U*x-V*z,v=V*x+U*z;
    return u>-6.7&&u<4.1&&v>3.5&&v<11.6;
  }
  const people=[],chairs=[],cast=[2,0,1,4,5].map((look,i)=>{
    const [x,z]=P(-3,1.47);
    return {pid:'artwork-stage-'+i,x,z,look,profile:i+1,festivalPhase:[0,.09375,3.825,3.75,0][i],car:-1,speed:0,inside:0,
      a:1.29,action:i===4?'':'dance',supportY:Y+(i===4?.478:.026)};
  });
  function visitor(h,k,seated=false,merchant=false){
    const index=people.length,[x,z]=P(h,k),female=sin(index*8.1+1.7)>.002;
    const seed=sin(9.43*h-15.35*k+index*.329)*56891.6721;
    const dye=seed-Math.floor(seed),turn=cos(index*5.61+2*h);
    const browse=!merchant&&!seated&&Math.abs(h)>8.62&&dye>.7;
    const a=(seated?-PI/2+.214*turn:browse?(h<0?PI:0)+turn*.56:atan2(7.8-k,-1.3-h)+(merchant?.31:.431)*turn)-.27387;
    const s=(seated?.958:.919)+(seated?.087:.169)*(.5+.5*sin(index*4.75));
    const clap=!merchant&&!browse&&dye<(seated?.29:.404);
    // Both hands can meet, rest together, or support the opposite arm.
    // A vendor always has free hands at the counter.
    const plan=clap?3:seated?(dye>.65?4:3):!merchant&&dye>.739?5:3;
    const casual=female&&!seated&&Math.abs(turn)>.833&&!merchant;
    people.push({x,y:Y+.026+(seated?1.105:1.481)*s,z,a,u:cos(a),v:sin(a),s,female:female&&!casual,casual,browse,look:female?1:0,festival:true,
      index,plan,seated,clap,gap:seated?.158:clap?.063:.242,f:clap?.341:seated?.477:.083,dyeId:dye,
      h:clap?-.254:seated?-.265:-.712,phase:2.96*sin(index*2.176+1.3*h)+.23*cos(index*4.36)});
  }
  for(let j=0;j<5;j++)for(let i=0;i<14;i++){
    const u=-6.19+i*.648+(i>=7?1.327:0),v=11.86+j*.956;
    chairs.push([u,v,(i+2*j)%5<2]);
    if((11*i+7*j+8)%14>=4&&!(j===4&&i>=7&&i<=9))visitor(u,v,true);
  }
  for(let r=0;r<2;r++)for(let i=0;i<13;i++){
    if(i!==8||!r)visitor(-7.66-r*.89+.132*cos(i*3),3.02+.94*i+.33*r,false);
    if(i<11&&i!==5)visitor(7.84+r*.91+.141*cos(i*4),5.2+.972*i+.301*r,false);
  }
  // Clusters rather than ranks on the sidelines. Keep the aisle on the right
  // and the centre aisle through the seats clear for visitors.
  for(const [u,v] of [[-6.91,4.3],[-6.64,5.01],[-6.97,5.88],[-6.8,8.9],[-6.63,9.86],
    [-7.12,12.91],[-7,14.4],[-9.52,6.78],[-9.54,7.66],[-9.38,10.97],[-9.5,13.07],
    [3.54,4.82],[3.71,5.61],[4.57,6.95],[4.51,7.76],[4.62,10.12],[4.45,11.03],[4.57,11.87],
    [4.62,14.98],[7.11,6.82],[7,7.65],[6.96,9.12],[7.21,11.34],[6.98,13.79],
    [9.71,5.13],[9.54,7.64],[9.72,8.29],[9.79,11.12],[9.58,13.32],[9.49,14.36]])visitor(u,v);
  for(const u of [-13.05,12.68])for(const v of [5.62,9.49,10.66,13.97])visitor(u,v,false,true);
  // Fill the low-density pockets next to the craft stalls. Greedy spacing
  // avoids a grid while preserving the standing-room sight lines.
  for(let i=0;i<270;i++){
    const u=i%2?-6.65-3.31*(.5+.5*cos(i*7.618)):6.68+3.09*(.5+.5*sin(i*8.789));
    const v=(u<0?2.48:4.83)+(u<0?13.27:11.05)*((i*.6180339)%1);
    const [x,z]=P(u,v);
    if(!people.some(g=>(g.x-x)**2+(g.z-z)**2<.676**2)&&!chairs.some(([h,k])=>(h-u)**2+(k-v)**2<.72**2))visitor(u,v);
  }
  for(const [u,v] of [[-5.71,1.58],[-5.65,2.4],[-6.3,1.24],[-6.12,3.12],
    [-5.47,3.98],[-6.12,10.43],[4.58,8.71],[4.1,9.39],[4.7,12.69],[4.48,13.61],
    [4.7,14.31],[4.42,15.77]])visitor(u,v);
  for(let i=0;i<18;i++){
    const u=i<9?-8.76+.857*i:-.14+.869*(i-9);
    if(Math.abs(5.75-u)<.91)continue;
    if(i===8)visitor(-2.39,17.55);
    else visitor(u,16.58+.128*sin(i*1.72));
    if(i<7||i>10)visitor(u+.223,17.492+.105*cos(i*2.7));
  }
  // Friends meeting on the approach gather in pairs and small groups.
  // Each pair faces its companion, with the two arrival lanes kept clear.
  for(const [u,v,a] of [[-8.42,19.03,.22],[-7.38,19.32,3.54],[-7.6,18.31,2.38],
    [-4.6,19.47,.74],[-3.72,20.36,3.96],[-3.69,19.24,2.71],
    [.95,18.61,-1.69],[1.84,18.96,-2.61],[.64,20.23,.29],[1.766,20.54,3.55],
    [6.82,18.45,.82],[7.54,19.24,3.94],[8.49,18.73,2.6],[9.4,17.42,-1.91],
    [12.5,17.43,-1.77],[12.68,18.37,-1.52],[13.61,18.12,-2.61]]){
    visitor(u,v,false,true);
    const g=people.at(-1);
    g.a=a-.27387;g.u=cos(g.a);g.v=sin(g.a);g.browse=true;
    if(g.index%2)g.plan=5;
  }
  for(const [j,look] of [5,3,2].entries())cast.push({pid:'artisan-walk-'+j,look,profile:2+j,
    car:-1,speed:0,inside:0,a:0,action:'',supportY:Y+.026});
  const contacts=[...cast,...people.map((g,i)=>({pid:'artwork-guest-'+i,x:g.x,z:g.z,spectator:g,supportY:Y+.026,radius:.45}))];
  let group,animate;
  function crowd(T,scene,studio,avatar){
    group=new T.Group();group.name='Art works • spectators';scene.add(group);
    const skin=studio.hands.spectators(group,people,84),dummy=new T.Object3D();
    const rows=Array.from({length:6},()=>[]),front=[];
    const budget=matchMedia('(pointer:coarse)').matches?5:8;
    const quiet=[0x697880,0x645449,0xa3957f,0x845455,0x4c616d,0x4d4652,0xded7c7,0x39464d];
    for(const g of people){
      rows[(g.look?[0,1,3]:[2,4,5])[g.index%3]].push(g);
      if(g.casual)g.worldMatrix.scale(new T.Vector3(.954,1,.912));
      g.dye.lerp(new T.Color(quiet[(g.index*5+Math.floor(g.phase+4))%quiet.length]),g.casual?.79:.27);
    }
    rows.forEach((row,i)=>{
      const geo=avatar.get(130+i),mesh=new T.InstancedMesh(geo,studio.audience(i,geo),row.length);
      mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(mesh);row.mesh=mesh;row.heads=[];row.look=i;
    });
    group.updateMatrixWorld(true);
    return (t,camera)=>{
      studio.musicTime.value=t;
      skin(t,camera,.08+.65*Math.pow(.5+.5*cos(t*PI*128/480),4));
      front.length=0;
      for(const g of people)if(g.visible&&g.distance<32)front.push(g);
      front.sort((a,b)=>a.distance-b.distance);if(front.length>budget)front.length=budget;
      for(const row of rows){
        const m=row.mesh;m.count=0;let count=0;
        for(const g of row)if(g.visible){
          dummy.position.set(g.x+g.u*g.lean*g.s,g.y-.44*g.lean*g.s,g.z+g.v*g.lean*g.s);
          const actor=cast[g.index%4],delta=atan2(actor.z-g.z,actor.x-g.x)-g.a;
          const gaze=g.browse?.289*sin(t*.891+g.phase):Math.max(-.4,Math.min(.4,atan2(sin(delta),cos(delta))));
          const rhythm=g.phase*9+t*(1.2+.65*g.dyeId);
          const chat=Math.sin(rhythm*.48+g.phase);
          dummy.rotation.set(.053*sin(rhythm*.73),-g.a-.8*gaze+.065*sin(rhythm)+.43*Math.pow(chat,7),
            .034*sin(2.6*rhythm)-g.lean+(g.browse?-.196:g.seated?.019:-.022),'YXZ');
          dummy.scale.setScalar(g.s);
          if(!front.includes(g)){dummy.updateMatrix();m.setMatrixAt(m.count++,dummy.matrix);continue}
          const head=row.heads[count]??=studio.head(group,row.look);count++;
          const {root,expression,iris}=head;
          head.identify((Math.floor(g.index/3)+row.look)%6);
          root.visible=true;root.position.copy(dummy.position);root.rotation.copy(dummy.rotation);root.scale.copy(dummy.scale);
          expression.blink=Math.max(0,1-Math.abs((t+g.index*1.68)%4.12-.117)*10);
          iris.visible=expression.blink<.85;expression.gx=.12*gaze;expression.gy=-.031;
          expression.smile=.56+.31*cos(rhythm);
        }
        for(let i=count;i<row.heads.length;i++)row.heads[i].root.visible=false;
        m.visible=!!m.count;if(m.visible)m.instanceMatrix.needsUpdate=true;
      }
    };
  }
  function step(T,scene,studio,avatar,t,active){
    if(group)group.visible=!!active;
    if(!active)return;
    animate??=crowd(T,scene,studio,avatar);
    // Two couples exchange sides on their own oval, leaving a dancing lane
    // between them. Motion follows the same clock for each visiting player.
    const phase=t*2*PI*128/60;
    for(let i=0;i<4;i++){
      const c=cast[i],side=i<2?-1:1;
      const a=side*phase/32+(side>0?2.63:-1.27)+.26*sin(phase/8+side)+(i%2)*PI;
      const u=-1.32+side*2.83,v=7.53+.29*sin(phase/8+side);
      const [x,z]=P(u+(1.32+.19*sin(phase/4))*cos(a),v+1.75*sin(a));
      const [tx,tz]=P(u,v);
      c.x=x;c.z=z;c.a=atan2(tz-z,tx-x);c.spin=.12*cos(phase/4+i);
      c.accent=Math.pow(.5+.5*cos(phase/8+i*PI*.5),5);
    }
    cast[4].action=sin(phase/16)>.839?'wave':'';
    cast[4].a=1.287+.37*cos(phase/13);
    // Visitors cross behind the stalls, pausing to browse. The paths stay
    // clear of the festival circle, rear seats and two approach lanes.
    for(let i=0;i<3;i++){
      const actor=cast[i+5],speed=[.383,.328,.174][i],s=t*speed+i*1.57;
      const distance=[2.92,2.52,6.52][i],offset=distance*sin(s);
      const dir=cos(s),side=sin(s);
      const u=i===0?-10.58+offset:i===1?12.17+offset:15.13;
      const v=i===2?9.13+offset:(i===0?1.19:2.08)+.196*cos(s*2);
      [actor.x,actor.z]=P(u,v);
      actor.a=(i===2?PI*.5:0)+atan2(side*.22,dir)-.27387;
      actor.speed=Math.abs(dir)*distance*speed;actor.action=actor.speed<.14?'wave':'';
    }
    return cast;
  }
  function watch(t,camera){animate?.(t,camera)}

  // One repeatable print for both the paving and adjoining woven kilims.
  // Drawing at 64 texels/m preserves the thin ivory bindings in oblique views.
  let floorMat;
  function paving(T){
    const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
    const c=canvas.getContext('2d');c.scale(1,16/18.09);
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    let seed=778;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    rect(0,0,2048,1160,'#938370');
    for(let j=0;j<53;j++)for(let i=0;i<47;i++){
      const x=i*46-(j%2)*23,y=j*22;
      rect(x,y,45,21,'hsl('+(32+rnd()*6)+',22%,'+(60+rnd()*8)+'%)');
      rect(x,y,45,1,'rgba(240,227,202,.52)');
    }
    const cream='#c8ad88',blue='#454750',red='#8f3838',gold='#ab7956',wine='#71343a';
    function diamond(x,y,w,h,col){
      c.fillStyle=col;c.beginPath();c.moveTo(x-w,y);c.lineTo(x,y-h);
      c.lineTo(x+w,y);c.lineTo(x,y+h);c.fill();
    }
    function blossom(x,y,s,body,accent){
      diamond(x,y,s,s,body);rect(x-s*.67,y-s*.67,s*1.34,s*1.34,body);
      diamond(x,y,s*.65,s*.65,accent);diamond(x,y,s*.33,s*.33,body);
    }
    function carpet(u,v,w,h,ground,edge,main,frame,pattern=0){
      c.save();c.translate((u+16)*64,(v-.36)*64);
      const W=w*64,H=h*64;
      for(const [k,color] of [[0,wine],[2,cream],[4,ground],[9,blue],[10,edge],[21,blue],[22,gold],[23,ground],[26,frame],[28,ground]])rect(k,k,W-2*k,H-2*k,color);
      for(let x=16;x<W-10;x+=14)for(const y of [15,H-15])blossom(x,y,5,frame,edge);
      for(let y=29;y<H-17;y+=14)for(const x of [15,W-15])blossom(x,y,5,frame,edge);
      const n=Math.round((H-68)/29),m=Math.round((W-75)/29);
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
        const x=37+j*(W-74)/m,y=36+i*(H-72)/n;
        diamond(x,y,10,6,i%2?main:edge);blossom(x,y,4,frame,ground);
      }
      if(pattern===0){
        for(let i=1;i<=3;i++){
          const x=W*.5,y=34+(H-68)*(i-.5)/3,s=Math.min((H-68)/6,W*.27);
          for(const [f,col] of [[1,edge],[.91,cream],[.86,main],[.7,gold],[.65,edge]])diamond(x,y,f*s*1.24,f*s,col);
          blossom(x,y,s*.5,frame,ground);blossom(x,y,s*.25,main,cream);
          for(const dx of [-1,1])for(const dy of [-1,1])blossom(x+dx*W*.28,y+dy*s*.54,9,frame,edge);
        }
      }else if(pattern===1){
        for(const [f,col] of [[1,edge],[.956,cream],[.93,ground],[.88,main],[.84,ground]]){
          c.fillStyle=col;c.beginPath();c.ellipse(W/2,H/2,.342*W*f,.262*H*f,0,0,2*PI);c.fill();
        }
        for(let j=0;j<20;j++){
          const a=j*PI/10;
          blossom(W/2+.24*W*cos(a),H/2+.19*H*sin(a),8,frame,main);
        }
        blossom(W/2,H/2,W*.151,edge,cream);blossom(W/2,H/2,W*.093,main,frame);
      }else if(pattern===2){
        for(let y=51;y<H-40;y+=57){
          rect(32,y-.87,W-64,1.74,frame);
          for(let x=45;x<W-38;x+=17)diamond(x,y,7,9,edge);
        }
      }
      rect(0,0,W,H,'rgba(165,132,107,'+(.136+rnd()*.205)+')');
      for(let x=3;x<W;x+=3){rect(x,-rnd()*3,1,4,cream);rect(x,H,1,rnd()*4,cream)}
      c.restore();
    }
    for(let j=0;j<3;j++){
      const start=-6.67+j*3.62;
      if(j===1)carpet(start,3.71,3.59,7.64,red,wine,blue,cream,1);
      else carpet(start,3.71,3.59,7.64,j?gold:'#ab8a6c',wine,red,cream,j+2);
    }
    carpet(-2.48,11.4,2.49,6.82,wine,blue,red,cream);
    carpet(-6.64,11.42,4.09,6.77,'#946747',wine,gold,cream,2);
    carpet(.08,11.42,4.06,6.77,'#8e4d48',red,blue,cream,1);
    for(const u of [-14.96,10.06])carpet(u,4.3,4.9,10.94,red,blue,wine,cream);
    carpet(-10.25,2.92,3.5,8,blue,wine,red,cream);
    carpet(-10.25,10.99,3.5,7.18,wine,'#c8925d',blue,cream);
    carpet(6.7,4.83,3.26,6.04,wine,'#a86d42',red,cream);
    carpet(6.7,10.94,3.26,7.16,'#a98060',blue,red,cream,2);
    carpet(4.23,5.05,2.38,7.75,'#bd6038',wine,blue,cream);
    carpet(4.23,12.86,2.38,5.31,blue,wine,red,cream);
    for(let y=1;y<1160;y+=2)rect(0,y,2048,1,'rgba(55,25,12,.067)');
    for(let i=0;i<80000;i++)rect(rnd()*2048,rnd()*1160,1+rnd()*2,1,i%2?'rgba(246,236,192,.11)':'rgba(20,9,4,.101)');
    // Bake short, soft occlusion into the floor texture, including at the
    // tripod feet and beneath rows of chairs. No extra per-frame draw calls.
    function shade(u,v,w,d,opacity){
      c.save();c.translate((u+16)*64,(v-.36)*64);c.scale(64*w,64*d);
      const soft=c.createRadialGradient(0,0,0,0,0,1);
      soft.addColorStop(0,'rgba(23,14,9,'+opacity+')');soft.addColorStop(1,'rgba(23,14,9,0)');
      rect(-1,-1,2,2,soft);c.restore();
    }
    for(const [u,v] of chairs)shade(u,v,.69,.65,.59);
    for(const u of [-12.58,12.19])for(const v of [5.87,10.12,14.37])shade(u,v,3,3.31,.37);
    for(const p of people){
      const x=p.x-X,z=p.z-Z,u=x*U-z*V,v=x*V+z*U;
      shade(u,v-(p.seated?.35:0),.64,.52,.52);
      const a=p.a+.27387;
      for(const sign of [-1,1]){
        const w=p.seated?.406:.03,d=(p.seated?.14:.099)*sign;
        shade(u+w*cos(a)-d*sin(a),v+w*sin(a)+d*cos(a),.209,.151,.68);
      }
    }
    const texture=new T.CanvasTexture(canvas);texture.flipY=false;texture.anisotropy=4;
    return new T.MeshLambertMaterial({map:texture,side:T.DoubleSide});
  }

  function mount(T,g,mats,key){
    if(key!=='5_4')return;
    const local=(u,y,v)=>[X-g.position.x+U*u+V*v,Y+y,Z-g.position.z+U*v-V*u];
    const ground=new T.BufferGeometry();
    ground.setAttribute('position',new T.Float32BufferAttribute([local(-16,.025,.36),local(-16,.025,18.45),local(16,.025,18.45),local(16,.025,.36)].flat(),3));
    ground.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,1,1,0],2));
    ground.setIndex([0,1,2,2,3,0]);ground.computeVertexNormals();
    const yard=new T.Mesh(ground,floorMat??=paving(T));
    yard.name='Art works • carpets';yard.receiveShadow=true;g.add(yard);
    const p=[],rgb=[],ix=[];
    function panel(col,...vertices){
      const k=p.length/3;
      for(const point of vertices){
        p.push(...local(...point));rgb.push(col>>16,(col>>8)&255,col&255);
      }
      ix.push(k,k+1,k+2);if(vertices.length===4)ix.push(k,k+2,k+3);
    }
    function box(x,y,z,w,h,d,col){
      const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,t=y+h;
      panel(col,[l,y,b],[r,y,b],[r,t,b],[l,t,b]);panel(col,[r,y,a],[l,y,a],[l,t,a],[r,t,a]);
      panel(col,[l,y,a],[l,y,b],[l,t,b],[l,t,a]);panel(col,[r,y,b],[r,y,a],[r,t,a],[r,t,b]);
      panel(col,[l,t,b],[r,t,b],[r,t,a],[l,t,a]);panel(col,[l,y,a],[r,y,a],[r,y,b],[l,y,b]);
    }
    const brass=0xb79a68,iron=0x302b2c,ruby=0xb02730,cream=0xf5ebda;
    function mountBatch(label,visualOnly=false){
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geom.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
      geom.setIndex(ix);geom.computeVertexNormals();geom.computeBoundingSphere();
      const mesh=new T.Mesh(geom,mats[0]);mesh.name='Art works • '+label;
      mesh.castShadow=mesh.receiveShadow=true;mesh.userData.visualOnly=visualOnly;g.add(mesh);
      p.length=rgb.length=ix.length=0;
    }
    // Sandstone apron along the road. Taper both ends into staggered
    // flagstones and leave an open strip for the trader below the steps.
    for(let j=0;j<7;j++)for(let i=-16;i<=17;i++){
      const x=i*.983+.48*(j%2),z=18.451+j*.611;
      if(x< -15.79+j*.89+.64*sin(j*3.1)||x>17.31||j>=4&&Math.abs(x+1.48)>7.8-.374*j+sin(i*4.76))continue;
      if(j===6&&i%3===0)continue;
      const col=[0xb8a28b,0xc0ad96,0xb7a58d,0xc7b39d,0xb9a68e][Math.abs(i*11+j*7)%5];
      panel(col,[x,.025,z],[x,.025,z+.591],[x+.971,.025,z+.591],[x+.971,.025,z]);
    }
    // Slender frames and upholstered seat backs with a brass top edge.
    for(const [u,v,light] of chairs){
      for(const dir of [-1,1]){
        box(u+dir*.218,.023,v-.19,.029,.415,.031,brass);
        box(u+dir*.218,.023,v+.228,.029,.865,.031,brass);
      }
      const cloth=light?cream:ruby;
      box(u,.39,v,.49,.082,.48,cloth);
      box(u,.528,v+.228,.473,.489,.053,cloth);
      box(u,1.017,v+.228,.478,.022,.06,brass);
      box(u,1.039,v+.228,.381,.023,.048,brass);
    }
    // Festival stage, step risers and a lectern beneath the printed programme.
    box(-1.4,.02,1.67,6.91,.414,2.69,0x66292c);box(-1.4,.434,1.67,6.94,.043,2.73,ruby);
    for(let j=0;j<2;j++){
      box(-1.23,.024,3.19+j*.316,2.71,.296-.146*j,.326,ruby);
      box(-1.23,.303-.146*j,3.349+j*.316,2.71,.021,.018,brass);
    }
    box(-3,.474,1.938,.725,.097,.51,0x542f21);box(-3,.568,1.933,.54,.833,.355,0x815031);
    box(-3,1.39,1.933,.84,.08,.54,0x4e3026);box(-3,1.439,1.93,.55,.046,.33,cream);
    box(-2.87,1.47,1.856,.019,.246,.021,iron);box(-2.87,1.704,1.805,.053,.062,.125,iron);
    for(const u of [-4.59,1.693]){
      box(u,.471,2.23,.582,.505,.602,iron);box(u,1.001,2.23,.051,.424,.051,iron);
      box(u,1.419,2.23,.483,.721,.465,0x17191d);box(u-.003,1.465,2.468,.436,.637,.024,0x2a2a2b);
      box(u,1.46,2.49,.064,.04,.013,brass);
    }
    // Scalloped white exhibition tents and long tables on both sides.
    for(const u of [-12.58,12.19])for(const v of [5.87,10.12,14.37]){
      const kiosk=u>0&&v===10.12;
      const points=[[u-2.09,v-2.09],[u-2.09,v+2.09],[u+2.09,v+2.09],[u+2.09,v-2.09]];
      for(let j=0;j<4;j++){
        const [x,z]=points[j],[qx,qz]=points[(j+1)%4];
        box(x,.025,z,.051,2.38,.051,0xa6977e);
        if(kiosk){
          panel(0x4d3025,[x,2.78,z],[qx,2.78,qz],[u,3.416,v]);
          box(x,.026,z,.123,2.752,.123,0x684532);
          panel(0x75513b,[x,2.78,z],[x,2.382,z],[qx,2.382,qz],[qx,2.78,qz]);
          continue;
        }
        panel(0xeee7d9,[x,2.41,z],[qx,2.41,qz],[u,3.469,v]);
        panel(0xe4dbcc,[x,2.41,z],[x,2.18,z],[qx,2.18,qz],[qx,2.41,qz]);
        for(let i=0;i<9;i++){
          const point=(t,y)=>[x+(qx-x)*t/9,y,z+(qz-z)*t/9];
          panel(0xe4dbcc,point(i,2.18),point(i+.5,2.095),point(i+1,2.18));
        }
      }
      if(kiosk){
        box(u+1.969,.025,v,.088,2.71,4.071,0x603c2b);
        for(let i=0;i<5;i++){
          box(u+1.77,.525+i*.414,v,.33,.041,3.98,0xb58457);
          for(let j=0;j<6;j++)box(u+1.74,.579+i*.414,v-1.6+j*.629,.132,.231,.218,j%2?0xc0ad89:0x8c542d);
        }
        for(let j=0;j<7;j++){
          const z=v-1.843+j*.617;
          box(u-2.099,2.398,z,.037,.348,.555,0x39271f);
          box(u-2.124,2.448,z,.022,.243,.449,0xa78362);
        }
      }
      const sign=Math.sign(u);
      box(u-.69*sign,.04,v,.759,.768,3.522,0x7e3833);
      box(u-.69*sign,.805,v,.877,.052,3.539,cream);
    }
    mountBatch('assembly');
    // Hammered ewers, chased trays and small bowls on the exhibition tables.
    // Keep the fine metalwork out of the walk and vehicle triangle grids.
    function vessel(u,v,s,profile,body){
      const point=(i,[r,h])=>[u+s*r*cos(i*PI/6),.863+h*s,v+s*r*sin(i*PI/6)];
      for(let j=1;j<profile.length;j++)for(let i=0;i<12;i++){
        const a=profile[j-1],b=profile[j];
        panel(b[2]||body,point(i,a),point(i,b),point(i+1,b),point(i+1,a));
      }
    }
    const ewer=[[.093,0],[.091,.036,brass],[.069,.051],[.13,.125],[.125,.176],[.086,.232,brass],
      [.037,.27],[.033,.39],[.057,.422,brass],[.04,.422,iron],[.031,.38,iron]];
    const bowl=[[.06,0],[.12,.046],[.143,.088],[.137,.088,brass],[.08,.042],[0,.041]];
    const tray=[[.126,0],[.18,.037],[.17,.04,brass],[.124,.016],[0,.016]];
    for(const u of [-12.58,12.19])for(const v of [5.87,10.12,14.37]){
      const sign=Math.sign(u);
      for(let j=0;j<6;j++){
        const k=v-1.47+j*.565;
        const metal=j%3===0?0x9a6139:0xc0c7c3;
        vessel(u-.864*sign,k,1+.09*cos(j),j%2?tray:bowl,metal);
        vessel(u-.458*sign,k+.09,.84+.2*cos(3*j),j===2?bowl:ewer,metal);
      }
    }
    mountBatch('silversmiths',true);
  }
  return {mount,step,near,contacts,watch,onFloor,clear};
})();
