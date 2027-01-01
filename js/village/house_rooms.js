// Local metres. Looking in from the yard is -Z. Partitions are shared by
// rendering, the shoulder camera, sight lines, footsteps and arrival checks.
const KubachiRooms=(()=>{
  const {PI,cos,sin,abs,min,max,hypot}=Math,clamp=(v,l,h)=>max(l,min(v,h));
  const areas=[
    ['Прихожая',-1.75,-2.24,2.43,0],['Зал',-1.75,-8.5,1.75,-2.24],
    ['Музейная',-7.8,-8.5,-1.75,-1],['Гостиная',1.75,-5.95,10.7,0],
    ['Гостевая',1.75,-13.28,10.7,-5.95],['Проходная',-1.75,-13.28,1.75,-8.5],
    ['Спальня',-7.8,-13.28,-1.75,-8.5]];
  function roomAt(x,z){
    if(x>6.2&&z>=-4)return 7;
    const i=areas.findIndex(([,a,b,c,d])=>x>=a&&z>=b&&x<=c&&z<=d);
    return i<0?1:i;
  }
  const name=(x,z)=>areas[roomAt(x,z)]?.[0]||'Кухня';
  // Fixed coordinate, from / to, openings. End caps of adjacent rooms meet.
  const partitions=[
    [1,-7.8,-13.28,-1],[0,-13.28,-7.8,10.7],[0,-1,-7.8,-1.75],
    [0,0,-1.75,10.7],[1,10.7,-13.28,0],[0,-5.95,1.75,10.7],
    [1,-1.75,-13.28,0,[-11.61,-9.83],[-6.98,-4.9]],
    [1,2.43,-2.24,0],[1,1.75,-13.28,-2.24,[-8.14,-6.29],[-4.6,-2.29]],
    [0,-8.5,-7.8,1.75,[-.95,.95]],[0,-2.24,-1.75,2.43,[-.76,.76]]];
  const walls=[],openings=[];
  for(const [v,t,start,end,...gaps] of partitions){
    let a=start;
    for(const [l,r] of gaps.concat([[end,end]])){
      walls.push(v?[t-.075,a,t+.075,l]:[a,t-.075,l,t+.075]);
      if(l!==r)openings.push([v,t,l,r]);
      a=r;
    }
  }
  // Inside the house the rooms are wider than the exterior model. Each
  // opening is registered to its own upstairs bay in the estate's coordinates.
  const windows=[
    {x:-5.29,w:2.14,bay:-5.72,reach:3},{x:.04,w:1.73,bay:-.45},{x:8.44,w:2.08,bay:4.626},
    {x:4.04,w:2.72,bay:.936,yard:true},{x:7.69,w:1.64,bay:4.773,yard:true,kitchen:true}
  ].map(o=>({...o,wall:o.yard?0:-13.28,side:o.yard?-1:1,bottom:o.kitchen?.99:.85,top:2.59}));
  const vestibule={x:2.43,z:-1.106,wall:2.43,w:1.324,side:-1,cross:true};
  function nearWindow(p,yaw){
    if(p.ix<2.43&&p.ix>.71&&p.iz> -2.14&&p.iz<-.12&&cos(yaw)>.5)return vestibule;
    return windows.find(o=>o.side*(p.iz-o.wall)>0&&o.side*(p.iz-o.wall)<(o.reach||2.1)
      &&abs(p.ix-o.x)<o.w*.5+.28&&-o.side*sin(yaw)>.46);
  }
  // Fit furniture, skirting and the fireplace to their physical footprints.
  const fixed=[
    [-1.73,-.84,-1.47,-.1],[1.82,-1.78,2.43,-.72],
    [-7.76,-8.4,-7.34,-1.04],[-7.51,-4.5,-6.91,-2.42],[-7.7,-8.45,-1.83,-7.96],
    [-7.7,-1.48,-1.86,-1.05],[9.96,-13.2,10.61,-6.05],
    [1.82,-13.13,3.05,-8.29],[3.97,-12.64,6.74,-8.32],
    [2.66,-5.9,6.01,-4.87],[3.48,-4.44,5.29,-3.77],
    [6.11,-.83,10.61,-.08],[7.43,-4.87,9.45,-3.05],
    [-6.78,-13.2,-4.04,-10.85],[-7.74,-13.2,-7.08,-9.03],
    [-3.98,-13.18,-2.06,-12.63],[.97,-12.89,1.68,-10.56],
    [-1.7,-4.68,-1.32,-2.45]];
  const innerLeaf=[-.813,-2.16,-.75,-1.047];
  const tall=walls.concat([innerLeaf,fixed[3],fixed[4],fixed[6],fixed[14],[9.5,-.84,10.62,-.09]]);
  const solids=walls.concat([innerLeaf],fixed.filter((_,i)=>i!==15&&i!==16));
  const arrivalObstacles=walls.concat([innerLeaf],fixed);
  function furnishingAt(x,z,p){
    return p.furnish?.[5]&&blocked(x,z,.205,[fixed[15]])||p.furnish?.[7]&&blocked(x,z,.205,[fixed[16]]);
  }
  function blocked(x,z,r=.205,bb=solids){
    return bb.some(([a,b,c,d])=>x>a-r&&x<c+r&&z>b-r&&z<d+r);
  }
  function move(p,dx,dz){
    // A friend can add a workbench while someone is standing there.
    // Always let the occupant walk out first.
    const pass=(x,z)=>!blocked(x,z)&&(!furnishingAt(x,z,p)||furnishingAt(p.ix,p.iz,p));
    const n=max(1,Math.ceil(hypot(dx,dz)/.11));let ok=false;
    for(let i=0;i<n;i++){
      if(dx&&pass(p.ix+dx/n,p.iz)){p.ix+=dx/n;ok=true}
      if(dz&&pass(p.ix,p.iz+dz/n)){p.iz+=dz/n;ok=true}
    }
    return ok;
  }
  function arrival(x,z,peers){
    if(!Number.isFinite(x)||!Number.isFinite(z)||x< -7.8||x>10.7||z< -13.28||z>0||blocked(x,z,.19)){
      x=0;z=-.876;
    }
    for(let r=0;r<3;r+=.68)for(let j=0;j<12;j++){
      const u=x+r*cos(PI*j/6),v=z+r*sin(PI*j/6);
      if(!blocked(u,v,.26,arrivalObstacles)&&ray(x,z,(u-x)/(r||1),(v-z)/(r||1),r)===r&&
        !peers.some(q=>q.inside===21&&hypot(u-(q.roomPos?.[0]??q.ix),v-(q.roomPos?.[1]??q.iz))<.66))return [u,v];
    }
    return [0,-.876];
  }
  function door(p){
    return p.iz>-1.42&&abs(p.ix)<1.2?'porch':p.ix>9.22&&abs(p.iz+1.82)<.99?'deck':'';
  }
  function ray(x,z,dx,dz,reach){
    for(let r=.06;r<reach;r+=.06)if(blocked(x+r*dx,z+r*dz,.105,tall))return r-.06;
    return reach;
  }
  const places=['Гостиная','Гостиная','Зал','Кухня','Музейная','Спальня','Гостевая','Проходная'];
  const finishes=['Охра','Бирюза','Гранат'];
  function build(T,scenery,loader){
    const root=new T.Group();root.position.y=-500;
    const lights=Array.from({length:8},()=>new T.Vector2(1,0)),sun={value:1};
    const drapes=[];
    let updatedAt,owner;
    // The plaster, floor and furnishings are batched across rooms. Evaluate
    // the room per fragment so toggling a lamp stops precisely at a doorway.
    // Kitchen and living room share an open ceiling: blend the two pools
    // of light instead of painting a sharp rectangle over the ceiling.
    const lookup=areas.map(([,x,z,r,b],i)=>{
      const level=i===3?'mix(settings[3],settings[7],smoothstep(5.2,7.3,q.x)*smoothstep(-5.3,-2.9,q.y))':'settings['+i+']';
      return 'if(q.x>='+x.toFixed(3)+'&&q.x<='+r.toFixed(3)+'&&q.y>='+z.toFixed(3)+'&&q.y<='+b.toFixed(3)+')return '+level+';';
    }).join('\n');
    function shadeRoom(shader){
      shader.uniforms.settings={value:lights};shader.uniforms.roomDay=sun;
      shader.vertexShader='varying vec3 roomPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nroomPos=position;');
      shader.fragmentShader='varying vec3 roomPos; uniform vec2 settings[8]; uniform float roomDay;\n'+
        'vec2 roomLevel(vec2 q){'+lookup+'return settings[1];}\n'+shader.fragmentShader.replace('#include <output_fragment>',`
          vec2 control=roomLevel(clamp(roomPos.xz,vec2(-7.79,-13.27),vec2(10.69,-.01)));
          float daylight=roomDay*(1.-control.y*.84);
          vec3 shade=vec3(.049,.064,.108)+vec3(.46,.51,.55)*daylight;
          vec3 warm=vec3(.96,.866,.724)+daylight*vec3(.04,.134,.276);
          outgoingLight*=mix(shade,warm,control.x);
          if(roomPos.x> -1.75&&roomPos.x<2.43&&roomPos.z> -2.24&&roomPos.z<0.){
            vec3 e=roomPos;
            float side=min(2.43-e.x,e.x+1.75),end=min(-e.z,e.z+2.24);
            float floorGap=min(e.y,2.96-e.y);
            float inset=min(max(side,end),max(floorGap,min(side,end)));
            float falloff=smoothstep(.03,1.,inset);
            float light=smoothstep(-1.78,2.49,e.x)*daylight;
            float fibres=fract(52.982*fract(dot(floor((e.xz+e.y)*478.),vec2(.06711,.00583))));
            outgoingLight*=vec3(.767,.821,.881)*(.63+.27*falloff+.15*light+.034*fibres);
            outgoingLight+=vec3(.054,.064,.071)*light;
          }
          #include <output_fragment>
        `);
    }
    function switches(p){
      const now=Date.now(),first=updatedAt==null||owner!==p.gardener||now-updatedAt>650;
      const dt=first?1:clamp((now-updatedAt)/1000,0,.1);
      updatedAt=now;owner=p.gardener;
      sun.value=clamp(1.6*sin(((p.hour??12)-6)*PI/13),0,1);
      for(const [i,state] of lights.entries()){
        const cfg=p.roomSettings?.[i];
        const move=(v,goal,k)=>v+clamp(goal-v,-dt*k,dt*k);
        state.x=move(state.x,cfg?.dark?0:1-(p.powerLoss??(p.blackout?1:0)),6);
        state.y=move(state.y,cfg?.closed?1:0,1.53);
      }
      for(const curtain of drapes)curtain();
    }
    const mats=new Map(),batches=new Map(),vec=new T.Vector3(),color=new T.Color();
    function canvas(w,h,paint){
      const el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h);
      const tex=new T.CanvasTexture(el);tex.anisotropy=4;
      if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;else tex.encoding=T.sRGBEncoding;
      return tex;
    }
    function material(key,tex,shine=0,trans=false){
      const opts={map:tex||null,vertexColors:true,side:T.DoubleSide,transparent:trans,depthWrite:!trans};
      mats.set(key,shine<0?new T.MeshBasicMaterial(opts):shine?
        new T.MeshPhongMaterial({...opts,shininess:shine,specular:0x837358}):new T.MeshLambertMaterial(opts));
    }
    material('base');material('brass',null,40);material('glass',null,74,true);
    mats.get('glass').opacity=.19;
    const oak=loader.load('highland/Oak.webp');
    if(T.SRGBColorSpace)oak.colorSpace=T.SRGBColorSpace;else oak.encoding=T.sRGBEncoding;
    material('wood',oak);material('rug',scenery.woven());material('light',null,-1);
    material('shadow',canvas(96,96,g=>{
      const grad=g.createRadialGradient(48,48,0,48,48,48);
      grad.addColorStop(0,'#190b06ea');grad.addColorStop(.67,'#1e101474');grad.addColorStop(1,'#210a0700');
      g.fillStyle=grad;g.fillRect(0,0,96,96);
    }),-1,true);
    // Atlas, one circular face per pattern. Painted scallops, vine bands and petals.
    const china=canvas(1024,1024,c=>{
      const dyes=['#152969','#1b5765','#852e30','#35604e','#ab7922','#253454','#447487'];
      for(let i=0;i<16;i++){
        c.save();c.translate(128+i%4*256,128+Math.floor(i/4)*256);
        const a=dyes[i%7],b=i%3?'#fbefcf':dyes[(i+2)%7],f=i%3?a:'#faf0d7',k=i%4*2+6;
        const dot=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()};
        [126,122,117,113,108,88,83,79,75,49,46].forEach((r,j)=>dot(0,0,r,[a,'#ca9655',f,b,f,b,a,b,'#f4ecd9',a,b][j]));
        for(let j=0;j<k*3;j++){
          c.rotate(PI*2/(3*k));dot(0,98,9,b);dot(0,98,5,a);dot(0,98,2,'#d2a54e');
          if(j%3===0){
            c.fillStyle=a;c.beginPath();c.moveTo(0,8);c.bezierCurveTo(-36,45,-5,51,0,74);
            c.bezierCurveTo(5,51,36,45,0,8);c.fill();dot(0,43,6,'#d8ad71');dot(0,43,4,'#f9eadb');
          }
          dot(0,79,2.7,'#d8ab5c');
        }
        dot(0,0,20,'#bd8b40');dot(0,0,17,a);dot(0,0,8,'#ece1cb');c.restore();
      }
    });
    material('china',china,32);
    mats.get('china').specular.setHex(0x414657);
    material('silver',canvas(256,256,c=>{
      c.translate(128,128);c.fillStyle='#dedad6';c.fillRect(-128,-128,256,256);
      let seed=5;
      const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
      for(let j=0;j<3500;j++){
        c.fillStyle=j%2?'#392a1621':'#f5ead844';
        c.beginPath();c.arc(rnd()*256-128,rnd()*256-128,rnd()**3*8+.5,0,PI*2);c.fill();
      }
      c.lineWidth=1.6;c.strokeStyle='#665848b8';
      for(const r of [26,30,33,89,91,99,116,120,124]){
        c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke();
      }
      for(let i=0;i<32;i++){
        c.rotate(PI/16);c.beginPath();c.ellipse(0,107,8,5,PI/6,0,PI*2);c.stroke();
        c.beginPath();c.moveTo(0,28);c.quadraticCurveTo(10,61,0,89);c.quadraticCurveTo(-10,61,0,28);c.stroke();
      }
    }),21);
    mats.get('silver').specular.setHex(0x504c46);
    material('arch',canvas(512,576,c=>{
      c.fillStyle='#1c181b';c.fillRect(0,0,512,576);
      c.lineWidth=5;c.strokeStyle='#f4ecdd';c.strokeRect(9,9,494,558);
      for(let side of [1,-1]){
        c.save();c.translate(256,0);c.scale(side,1);
        for(let [x,y,r] of [[46,52,36],[119,71,58],[193,159,41],[209,242,29],[214,318,26],[214,395,26],[214,470,26],[214,540,26],[210,50,30]]){
          c.save();c.translate(x,y);c.lineWidth=2.6;c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke();
          for(let k=0;k<8;k++){c.rotate(PI/4);c.beginPath();c.ellipse(0,r*.57,r*.155,r*.36,0,0,PI*2);c.stroke()}
          c.restore();
        }
        c.lineWidth=2.3;
        for(const [x,y,r] of [[7,106,17],[92,132,19],[150,132,14],[171,93,18],[189,103,13],[106,30,16],[234,94,17],[68,89,14],[19,23,14],
          ...Array.from({length:10},(_,i)=>[i%2?193:226,201+i*36,15])]){
          c.beginPath();
          for(let j=0;j<50;j++){
            const a=j*.237,t=r*(1-j*.018);
            c.lineTo(x+t*cos(a),y+t*sin(a));
          }
          c.stroke();
        }
        c.beginPath();c.arc(0,289,168,-PI/2,0);c.lineTo(168,576);c.stroke();c.restore();
      }
      const g=c.createLinearGradient(0,121,0,560);g.addColorStop(0,'#272326');g.addColorStop(.69,'#666267');g.addColorStop(1,'#b7b1a4');
      c.fillStyle=g;c.beginPath();c.arc(256,289,158,PI,PI*2);c.lineTo(414,576);c.lineTo(98,576);c.fill();
      for(const s of [1,-1]){
        c.save();c.translate(256,0);c.scale(s,1);
        c.fillStyle='#d6d5cd';c.beginPath();c.moveTo(157,302);c.lineTo(157,575);c.lineTo(98,575);c.lineTo(98,495);c.lineTo(139,477);c.fill();c.restore();
      }
      c.fillStyle='#443932';c.fillRect(73,493,366,12);
    }));
    material('valley',canvas(768,512,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#82b8d6');g.addColorStop(.58,'#fff6dc');g.addColorStop(1,'#b2c291');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      ['#afc6d2','#9fb2b2','#6e8c86','#627351'].forEach((t,j)=>{
        c.fillStyle=t;c.beginPath();c.moveTo(0,h);
        for(let i=0;i<=w;i+=4)c.lineTo(i,232+j*76+48*cos(i/117+j)+10*sin(i/39-j)+5*cos(i*.08)+sin(i)*4);
        c.lineTo(w,h);c.fill();
      });
      for(let i=0;i<84;i++){
        const x=385+380*sin(i*1.54),y=386+60*cos(i*2.45)+i*.97;
        c.fillStyle='#dad3b1';c.fillRect(x,y,23,16);c.fillStyle='#455960';c.fillRect(x+3,y+3,5,7);c.fillRect(x+14,y+3,5,7);
        c.fillStyle=i%7?'#d7dfdb':'#8f5851';c.fillRect(x-2,y-5,27,6);
      }
    }),-1);
    const unit=new T.BoxGeometry(1,1,1),square=new T.PlaneGeometry(1,1);
    function bucket(k){
      if(!batches.has(k))batches.set(k,{p:[],n:[],u:[],c:[],i:[]});
      return batches.get(k);
    }
    // Bake static geometry by material, not by plate, shelf, hinge or bottle.
    const e=new T.Euler(),q=new T.Quaternion(),m=new T.Matrix4(),normal=new T.Matrix3(),dim=new T.Vector3();
    function stamp(geo,x,y,z,w,h,d,c,k='base',yaw=0,tilt=0,roll=0){
      const b=bucket(k),a=geo.attributes,base=b.p.length/3;
      q.setFromEuler(e.set(tilt,yaw,roll,'YXZ'));m.compose(vec.set(x,y,z),q,dim.set(w,h,d));normal.getNormalMatrix(m);
      color.set(c);
      for(let i=0;i<a.position.count;i++){
        vec.fromBufferAttribute(a.position,i).applyMatrix4(m);b.p.push(vec.x,vec.y,vec.z);
        vec.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);b.n.push(vec.x,vec.y,vec.z);
        b.u.push(a.uv.getX(i),a.uv.getY(i));b.c.push(color.r,color.g,color.b);
      }
      for(let i of geo.index.array)b.i.push(i+base);
    }
    const box=(...s)=>stamp(unit,...s),art=(x,y,z,w,h,k,yaw=0,c=0xffffff)=>stamp(square,x,y,z,w,h,1,c,k,yaw);
    const flat=(x,y,z,w,d,k,c=0xffffff,rot=0)=>stamp(square,x,y,z,w,d,1,c,k,rot,-PI/2);
    const shade=(x,z,w,d,y=.008)=>flat(x,y,z,w,d,'shadow');
    function flush(){
      const group=new T.Group();root.add(group);
      for(const [k,b] of batches){
        const geo=new T.BufferGeometry();
        for(const [name,list,n] of [['position',b.p,3],['normal',b.n,3],['uv',b.u,2],['color',b.c,3]])
          geo.setAttribute(name,new T.Float32BufferAttribute(list,n));
        geo.setIndex(b.i);group.add(new T.Mesh(geo,mats.get(k)));
      }
      batches.clear();return group;
    }
    // Revolve a profile. Direction ±1 turns the axis towards the viewer for wall dishes.
    function turned(x,y,z,r,h,profile,c,k='brass',dir=0,pattern=-1,count=16){
      const b=bucket(k);color.set(c);
      for(let j=0;j<profile.length;j++){
        const [s,t,f=1]=profile[j],base=b.p.length/3;
        const [s1,t1]=profile[max(0,j-1)],[s2,t2]=profile[min(profile.length-1,j+1)];
        const nr=(t2-t1)*h,ny=(s1-s2)*r,l=hypot(nr,ny)||1;
        for(let i=0;i<=count;i++){
          const a=2*PI*i/count,u=cos(a),v=sin(a);
          if(dir===2){
            b.p.push(x-s*r*v,y+s*r*u,z-t*h);b.n.push(-v*nr/l,u*nr/l,-ny/l);
          }else if(dir){
            b.p.push(x+dir*t*h,y+s*r*u,z-dir*s*r*v);b.n.push(dir*ny/l,u*nr/l,-dir*v*nr/l);
          }else{
            b.p.push(x+s*r*u,y+t*h,z+s*r*v);b.n.push(u*nr/l,ny/l,v*nr/l);
          }
          const glint=k==='brass'?(.8+.2*sin(a*4+.3)+.24*max(0,cos(a*3))**8)*f:f;
          b.c.push(color.r*glint,color.g*glint,color.b*glint);
          if(k==='silver')b.u.push(.5+.494*s*v,.5-.494*s*u);
          else b.u.push(((pattern%4)+.5+.49*s*v)*.25,1-(Math.floor(pattern/4)+.5-.49*s*u)*.25);
          if(i&&j){const n=base+i;b.i.push(n-count-2,n-1,n,n-count-2,n,n-count-1)}
        }
      }
    }
    const dish=[[0,0],[.55,.12],[.82,.57],[.99,.75],[1,1],[.9,.92],[.68,.36],[0,.29]];
    const tray=[[0,0],[.83,0],[1,.7],[1,1,1.4],[.96,.89,.56],[.91,.92],[.87,.32,.51],[.84,.26],[.81,.26,.57],[.76,.22,1.22],[.31,.22],[.26,.29,.69],[.24,.38],[0,.33]];
    function plate(x,y,z,r,i,dir=1){
      turned(x,y,z,r,.069,dish,0xffffff,'china',dir,i%16,28);
    }
    const brass=0xd29943,walnut=0x693b22,pine=0xba834b,ink=0x382422,trim=0xf2dcb5;
    function jug(x,y,z,h,i){
      const c=[0xbc7234,0xe2b65c,0xa6582b,0xd5a560,0x8f6145][i%5],r=h*(.23+i%3*.021);
      turned(x,y,z,r,h,[[0,0],[.72,0],[.68,.06],[.47,.105,.63],[1,.32],[.99,.38,1.24],[.91,.43],[.42,.63],[.26,.71,.72],[.28,.8],[.49,.86],[.46,.91,1.31],[.33,.93],[.1,.96],[.12,1],[0,1]],c);
      for(let j=0;j<=8;j++){
        const a=PI*j/8;
        box(x,y+h*(.552+.235*cos(a)),z+r*(.62+.81*sin(a)-.24*cos(a)),h*.04,h*.038,h*.096,c,'brass',0,a*.92);
      }
      for(let j=0;j<6;j++)box(x,y+h*(.425+j*.073),z-r*(.76+j*.177),h*(.12-.011*j),h*.12,h*(.126-j*.013),c,'brass',0,-.55);
    }
    function pot(x,y,z,r,c){
      turned(x,y,z,r,r*1.18,[[0,0],[.58,0],[.98,.37],[1,.55],[.72,.83],[.48,.86],[.53,.92],[.2,.95],[.18,1.08],[0,1.08]],c);
    }
    const plaster=0xf2ddbf;
    for(const [label,a,b,c,d] of areas){
      const x=(a+c)/2,z=(b+d)/2,w=c-a,h=d-b;
      if(label==='Прихожая'){
        box(x,3.024,z,w,.136,h,0xeee9e0);
        box(x,-.032,z,w,.096,h,0xb96b55);
        continue;
      }
      box(x,3.22,z,w+.08,.12,h+.08,0xfff2dd);
      box(x,0-.06,z,w,.12,h,0x74452b);
      for(let l=b;l<d-.02;l+=.28){
        const width=min(.28,d-l);
        box(x,-.044,l+width*.5,w,.09,width-.006,0xeac597,'wood');
      }
      const hy=label==='Зал'?2.96:2.77;
      box(x,(hy+3.16)/2,z,.031,3.16-hy,.031,brass,'brass');
      turned(x,hy,z,.24,.24,[[0,0],[.81,.02],[1,.35],[.88,.72],[.42,.97],[0,1]],0xffe8b2,'light');
      for(const v of [.06,.17])turned(x,hy+v,z,.245,.02,[[.96,0],[.96,1],[.9,1]],brass);
    }
    for(const [a,b,c,d] of walls){
      const w=c-a,h=d-b,x=(a+c)/2,z=(b+d)/2;
      // The jamb of the projecting entrance has one exterior light and a
      // second, clear opening into the hall. Keep both solid to movement.
      if(x===2.43||z===-2.24&&a>0){
        const end=x===2.43,mid=end?vestibule.z:1.56,span=end?vestibule.w:1.304;
        const lo=end?b:a,hi=end?d:c,edge=mid-span/2,last=mid+span/2;
        const patch=(u,v,l,r)=>orient(end,end?x:z,(u+v)/2,(l+r)/2,v-u,r-l,.15,0xd1dfd4);
        patch(lo,edge,0,3.16);patch(last,hi,0,3.16);patch(edge,last,0,.91);patch(edge,last,2.451,3.16);
        continue;
      }
      // Split only the plaster. Feet and the shoulder camera still collide
      // with the entire wall, including the glass.
      const bays=windows.filter(win=>win.wall===z&&win.x>a&&win.x<c);
      let last=a;
      for(const {x:cx,w:span,bottom,top} of bays){
        const edge=cx-span/2;
        box((last+edge)/2,1.58,z,edge-last,3.16,h,plaster);
        box(cx,bottom/2,z,span,bottom,h,plaster);
        box(cx,(3.16+top)/2,z,span,3.16-top,h,plaster);
        last=cx+span/2;
      }
      box((last+c)/2,1.58,z,c-last,3.16,h,plaster);
      if(z===-2.24)continue;
      if(x===-1.75&&d===0||z===0){
        for(const [y,h] of [[.096,.18],[3.075,.13]]){
          if(z===0)box(6.553,y,z,8.207,h,.192,y<1?walnut:trim);
          else box(x,y,-3.562,.19,h,2.619,y<1?walnut:trim);
        }
        continue;
      }
      for(const [y,hh,col] of [[.096,.19,walnut],[.203,.026,pine],[3.03,.086,trim],[3.111,.094,0xf6e4c9]])
        box(x,y,z,w+.048,hh,h+.048,col);
    }
    function orient(v,t,a,y,w,h,depth,c){
      box(v?t:a,y,v?a:t,v?depth:w,h,v?w:depth,c);
    }
    for(const [v,t,a,b] of openings){
      orient(v,t,(a+b)/2,2.795,b-a,.73,.15,plaster);
      for(const l of [a,b]){
        orient(v,t,l,1.216,.114,2.432,.233,walnut);
        orient(v,t,l,1.216,.038,2.432,.245,pine);
      }
      orient(v,t,(a+b)/2,2.43,b-a+.21,.137,.254,walnut);
      orient(v,t,(a+b)/2,2.526,b-a+.24,.045,.27,pine);
    }
    const glazing=KubachiWindows(T,root,walls);
    // Both panes in the kitchen door share a single view across the deck.
    {
      const v=1,t=10.59,a=-1.82;
      glazing.add(t-.115,1.62,a,1.18,.84,6,1.62,-.991,-PI/2);
      orient(v,t,a,1.193,1.56,2.39,.119,ink);
      for(const side of [-1,1]){
        const col=side<0?0x865134:0x905939,u=a+side*.339;
        orient(v,t-.065,u,1.142,.661,2.27,.034,col);
        for(const y of [.54,1.62]){
          if(y>1){
            for(const s of [-1,1]){
              orient(v,t-.118,u+s*.242,y,.034,.897,.052,pine);
              orient(v,t-.118,u,y+s*.433,.476,.034,.052,pine);
            }
          }else{
            orient(v,t-.098,u,y,.515,.897,.037,pine);
            orient(v,t-.12,u,y,.452,.835,.045,walnut);
          }
        }
      }
      orient(v,t-.116,a,1.62,.197,.84,.036,walnut);
      orient(v,t-.196,a+.144,1.057,.199,.05,.124,brass);
    }
    // Fixed outer edges, moving leading edges and shallow folds when stretched.
    function linen(x,z,side,dir,bottom,width,span,state,end=false){
      const sheet=new T.PlaneGeometry(1,1,48,16),pos=sheet.attributes.position;
      const {uv}=sheet.attributes;
      const mesh=new T.Mesh(sheet,new T.MeshLambertMaterial({color:0xf3dfc5,side:T.DoubleSide}));
      root.add(mesh);
      let previous;
      const pull=()=>{
        if(state.y===previous)return;
        previous=state.y;
        const f=state.y*state.y*(3-2*state.y);
        for(let i=0;i<pos.count;i++){
          const u=uv.getX(i),t=1-uv.getY(i),fold=u*PI*10+.42*sin(t*5+u*4);
          const rim=(u*(.84+t*.21)-.45+.081*sin(PI*t))*width;
          const extent=rim*(1-f)+f*((span*.5+.065)*(u-1)+u*.172);
          const offset=side*(.19+(.042-.023*f)*cos(fold)+.013*sin(PI*t)+dir*.013);
          const height=(end?2.54:2.793)*(1-t)+t*(bottom-.012*sin(fold));
          if(end)pos.setXYZ(i,x+offset,height,z+dir*extent);
          else pos.setXYZ(i,x+dir*extent,height,z+offset);
        }
        pos.needsUpdate=true;sheet.computeVertexNormals();sheet.computeBoundingSphere();
      };
      pull();drapes.push(pull);
    }
    for(const {x,wall:z,w,side,bottom,top,yard,bay,kitchen} of windows){
      const h=top-bottom,y=(top+bottom)/2,mid=bottom+h*.716;
      const state=lights[roomAt(x,z+side*.15)];
      glazing.add(x,y,z-side*.049,w,h,bay,yard?2:1.937,yard?0:-12,yard?PI:0,state);
      // Back the recess when the fabric is fully drawn and its view goes idle.
      box(x,y,z-side*.08,w,h,.014,0x453e38);
      const rail=(cx,cy,span,ht,offset,depth,c=0xf6efdb)=>box(cx,cy,z+side*offset,span,ht,depth,c);
      for(const s of [-1,1]){
        rail(x+s*w/2,y,.086,h+.098,.016,.156);
        rail(x+s*(w/2+.042),y,.061,h+.17,.099,.055,trim);
        rail(x+s*(w/2-.055),y,.023,h,-.008,.072,0xb4aca0);
        rail(x+s*w*.25,(mid+bottom)/2,.03,mid-bottom,.005,.076);
        rail(x+s*.022,1.58,.024,.112,.092,.038,0x80786b);
        rail(x+s*.022,1.602,.017,.022,.124,.051,0xbcb5a4);
        rail(x+s*.022,1.548,.019,.123,.154,.024,0xe7ddc7);
        for(const q of [bottom+.221,mid-.145])rail(x+s*(w/2-.019),q,.023,.112,.103,.03,0xb69c79);
      }
      rail(x,y,.082,h,.014,.13);
      for(const q of [bottom,mid,top])rail(x,q,w+.08,.068,.016,.127);
      rail(x,top+.066,w+.155,.061,.096,.052,trim);
      rail(x,bottom-.046,w+.28,.083,.141,.399,0xf2e0bb);
      rail(x,bottom-.098,w+.183,.035,.113,.255,pine);
      box(x,2.825,z+side*.191,w+(kitchen?.5:yard?.398:.805),.031,.033,brass,'brass');
      for(const s of [-1,1]){
        const width=kitchen?.242:.438,cx=x+s*w*.5;
        linen(cx,z,side,s,kitchen?.966:.456,width,w,state);
        for(let k=-2;k<=2;k++)rail(cx+k*width*.166,2.795,.027,.081,.191,.043,brass);
      }
    }

    // Blue plaster, hearth and family collection. Looking west, the shelves
    // are on the right, brass salvers below five rows of hand-painted dishes.
    box(-7.706,1.568,-4.75,.045,3.124,7.29,0x92b2d9);
    box(-4.785,1.56,-8.405,5.88,3.1,.046,0x9a724e);
    box(-4.785,1.56,-1.09,5.88,3.1,.046,0x98bce4);
    box(-7.519,.107,-4.76,.39,.212,7.1,pine,'wood');
    for(let i=0;i<5;i++)for(let j=0;j<21;j++){
      const z=-1.351-j*.328+(i%2)*.036;
      if(abs(z+3.46)<.94||z< -7.78)continue;
      plate(-7.678,1.503+i*.328,z,.146+.013*sin(i*5+j),(j*11+i*9+i*j)%16);
    }
    for(let j=0;j<11;j++){
      const z=-1.495-.578*j;
      if(abs(z+3.46)<1.1)continue;
      turned(-7.676,1.009,z,.283,.082,tray,[0xb2a17a,0x817c6c,0xdcd5bf,0x61645b,0xbca364][j%5],'silver',1,-1,32);
      if(j%2===0)turned(-7.419,.467,z,.305,.093,tray,j%4?0x918270:0x625d52,'silver',1,-1,32);
      else pot(-7.464,.217,z,.17,0x886039);
    }
    for(let i=0;i<13;i++)for(let j=0;j<4;j++){
      const x=-7.284+i*.419;
      turned(x,1.298+j*.403,-1.128,.18,.079,dish,0xffffff,'china',2,(i+j*9)%16,24);
    }
    box(-4.74,.179,-1.284,5.744,.355,.332,pine,'wood');
    for(let j=0;j<11;j++)pot(-7.149+j*.469,.367,-1.306,.128+.048*sin(j),j%2?0xd6ac67:0x795338);
    box(-7.458,2.273,-3.46,.488,1.764,1.273,0xd3e1f4);
    box(-7.337,.851,-3.46,.612,1.698,1.622,0xf6eddb);
    box(-7.277,1.727,-3.46,.758,.088,1.81,0xffffef);
    art(-7.027,.943,-3.46,1.394,1.419,'arch',PI/2);
    box(-7.241,.092,-3.46,.868,.184,1.81,0xffefd5);
    for(let s of [-1,1])box(-7.123,.226,-3.46+s*.73,.573,.452,.277,0xffefd5);
    for(let i=0;i<5;i++)pot(-7.085,1.773,-2.831-i*.316,.084,i===2?0xad692f:0x403433);
    turned(-6.954,.188,-3.46,.214,.398,[[.75,0],[.78,.13],[.64,.21],[.84,.65],[1,.8],[1,.93],[.51,.98],[.14,1]],0x423c32);
    for(let y of [.216,.427,.51])turned(-6.954,y,-3.46,.195,.027,[[.82,0],[1,.4],[.94,1]],0xa99865);
    for(let i=0;i<6;i++){
      const h=.19+i%3*.136;
      pot(-7.016,.014,-1.665-i*.115,h*.664,[0x7c4833,0x855a33,0x343835][i%3]);
    }
    for(let i=0;i<=6;i++){
      const y=.118+.478*i;
      box(-4.765,y,-8.189,5.897,.071,.499,0xcd8d47,'wood');
      box(-4.765,y-.013,-7.944,5.9,.06,.03,0xaf713d);
      if(i===6)break;
      const n=[13,13,12,16,19,23][i];
      for(let j=0;j<n;j++){
        const x=-7.672+(j+.5)*5.819/n;
        if(i===1||i===2)jug(x,y+.036,-8.19,.335+.076*sin(i*6+j*7),j+4*i);
        else if(i===0||i===3)pot(x,y+.04,-8.164,.121+.042*cos(j*3),i?0xe3c18c:0x624128);
        else turned(x,y+.038,-8.16,.11,.126,[[0,0],[.55,0],[.95,.64],[1,1],[.91,1],[.8,.52],[0,.19]],j%4?0xf5ece1:0x71959d,'brass');
      }
    }
    for(let i=0;i<2;i++)for(let j=0;j<2;j++)
      flat(-5.937+2.721*j,.014,-6.254+i*3.081,3.055,2.695,'rug',i===j?0xb56355:0xb67a62,PI/2);
    shade(-7.04,-3.46,1.56,2.48,.022);shade(-4.797,-7.959,7.02,.769,.022);
    // The glass-fronted walnut wall unit, from one end of the far wall to the other.
    const whole=6.94,start=-13.087;
    box(10.55,1.256,-9.617,.094,2.512,whole,ink);
    for(const y of [.094,.765,2.363,2.459,2.51])box(10.291,y,-9.617,.646,.083,whole+.082,y===2.459?pine:walnut);
    for(let j=0;j<10;j++){
      const z=start+(j+.5)*whole/10;
      box(10.29,.41,z,.56,.668,.69,walnut,'wood');
      box(9.996,.44,z,.054,.54,.581,0xb07742,'wood');
      box(9.959,.44,z,.031,.464,.515,0x784626);
      box(9.93,.569,z+(j%2?-.214:.214),.074,.088,.03,brass,'brass');
      for(let i=0;i<3;i++){
        const y=.812+i*.5;
        box(10.289,y,z,.497,.031,.688,0xb99361);
        if((i*3+j)%3===0)jug(10.29,y+.018,z,.366,j);
        else{
          plate(10.43,y+.235,z,.207,j*4+i,-1);
          for(let s of [-1,1]){
            const xx=10.193,zz=z+.144*s;
            for(let l=0;l<3;l++)turned(xx,y+.025+l*.026,zz,.114,.044,dish,0xf7ebdc,'base',0,-1,12);
          }
        }
      }
      box(10.017,1.568,z,.014,1.479,.623,0xb4d2db,'glass');
      for(let s of [-1,1])box(9.997,1.563,z+s*.323,.082,1.558,.041,walnut);
      box(9.952,1.49,z+(j%2?-.254:.254),.055,.177,.021,brass,'brass');
    }
    shade(10.02,-9.6,1.46,8.98);
    function seat(x,z,len,col,rotate=false){
      const part=(u,y,v,d,h,w,c,k)=>rotate?box(x+v,y,z-u,w,h,d,c,k):box(x+u,y,z+v,d,h,w,c,k);
      if(rotate)shade(x,z,len+.61,1.79,.023);else shade(x,z,1.75,len+.5,.023);
      part(0,.196,0,.912,.24,len,walnut,'wood');
      part(-.367,.706,0,.2,.756,len-.143,col);
      part(-.42,1.081,0,.161,.065,len-.101,pine);
      const n=Math.max(1,Math.round((len-.29)/.687)),unit=(len-.292)/n;
      for(let i=0;i<n;i++){
        const v=unit*(i-(n-1)/2);
        part(.07,.374,v,.803,.182,unit-.012,col);
        part(-.198,.731,v,.212,.505,unit-.014,col);
        part(-.081,.754,v,.026,.034,.033,brass);
        part(.477,.347,v,.023,.021,unit-.024,trim);
      }
      for(let s of [-1,1]){
        const v=s*(len/2-.073);
        part(.022,.43,v,.966,.515,.144,col);part(.029,.702,v,.966,.071,.158,walnut);
        part(.459,.464,v,.116,.46,.144,walnut);
      }
    }
    seat(2.374,-10.73,2.256,0x426265);
    for(let z of [-12.486,-8.944])seat(2.374,z,1.109,0x51716a);
    seat(4.38,-5.345,3.154,0x44696c,true);
    function table(x,z,w,d,h,c=walnut){
      shade(x,z,w*1.66,d*1.43,.021);
      for(let s of [-1,1])for(let u of [-1,1])
        turned(x+s*(w*.5-.106),.01,z+u*(d*.5-.094),.078,h,[[.56,0],[.89,.08],[.57,.13],[.48,.59],[.98,.74],[1,.76],[.72,.81],[.94,1]],c,'base',0,-1,10);
      box(x,h-.068,z,w-.13,.112,d-.12,c);box(x,h,z,w,.081,d,c,'wood');
    }
    flat(5.077,.012,-10.559,4.62,4.016,'rug',0x976657,PI/2);
    table(5.398,-10.517,1.51,3.78,.791,0x95603b);
    box(5.398,.842,-10.517,1.543,.026,3.806,0xe7d8ba);
    flat(5.398,.859,-10.517,3.794,.502,'rug',0x915648,PI/2);
    for(let s of [-1,1])for(let j=0;j<4;j++){
      const x=5.398+s*1.024,z=-11.903+j*.916;
      table(x,z,.465,.47,.438);
      box(x+s*.196,.731,z,.065,.532,.435,walnut);box(x+s*.189,.824,z,.113,.264,.352,0x6a3b33);
      turned(5.398+s*.501,.86,z,.179,.041,dish,0xffffff,'china',0,j*3,24);
      box(5.398+s*.491,.866,z+.225,.198,.016,.032,0xc9c1ad,'brass');
      turned(5.398+s*.312,.864,z-.203,.062,.113,[[.72,0],[1,.98],[.86,1],[.76,.78],[0,.79]],0xf9ebd2);
    }
    jug(5.398,.865,-10.108,.536,1);pot(5.398,.865,-11.341,.205,0xbf7b41);
    table(4.385,-4.106,1.723,.67,.441);pot(4.25,.49,-4.11,.141,0xb87946);
    // Working wall on the right when entering the kitchen, clear line to the balcony.
    for(let i=0;i<5;i++){
      const x=6.479+i*.661;
      box(x,.44,-.423,.647,.844,.659,0x5b766d);
      box(x,.469,-.766,.555,.696,.037,0x78958b);
      box(x,.754,-.796,.226,.033,.039,brass);
      if(!i||i>3)box(x,2.135,-.301,.64,.783,.473,0x788c7b);
    }
    box(7.797,.913,-.453,3.32,.095,.751,0xf3e6cd);
    box(10.048,1.031,-.458,.966,2.061,.741,0xc3c4bd);
    box(10.048,.801,-.838,.95,.028,.024,0x625b52);
    box(9.706,1.215,-.871,.038,.534,.076,0x886c54);
    box(7.693,.976,-.451,.804,.036,.457,0x7a8a8a,'brass');
    box(7.693,1.165,-.238,.042,.397,.042,0xb1abc2,'brass');
    box(7.693,1.356,-.344,.04,.04,.22,0xb1abc2,'brass');
    box(8.94,.977,-.456,.752,.044,.564,0x201f1e);pot(8.967,1.004,-.477,.194,0xbb6735);
    table(8.411,-3.991,1.882,1.044,.745,pine);
    for(let s of [-1,1]){table(8.417,-3.991+s*.733,1.573,.289,.439);jug(8.417+.33*s,.789,-4,.317,s+1)}
    // The veranda faces along the façade. The white frame opposite the
    // hall door is interior glazing, so visitors behind it remain visible.
    {
      const cold=0xd4e1da,sash=0xf2f1e9,rose=0xb17d66,edge=0x875843;
      const stripe=(x,y,z,w,h,d,c,rot=0)=>box(x,y,z,w,h,d,c,'base',rot);
      for(const [x,z,w,d] of [[.34,-.082,4.03,.026],[-1.661,-1.12,.032,2.079],[-1.208,-2.154,.871,.026]]){
        stripe(x,1.485,z,w,2.943,d,cold);
      }
      for(const [x,z,w,d] of [[.34,-.104,4.035,.035],[-1.644,-1.12,.043,2.025],[2.329,-1.12,.046,2.06],[-1.234,-2.13,.887,.046],[1.566,-2.13,1.58,.046]]){
        stripe(x,.048,z,w,.071,d,0x944c39);
        stripe(x,2.921,z,w,.056,d,0xe2dfd8);
      }
      // Pink pressed metal on the room side, narrower fixed leaf, steel latch.
      stripe(0,1.171,-.105,1.326,2.333,.046,0x744d40);
      for(const [x,w] of [[-.392,.455],[.238,.762]])stripe(x,1.148,-.142,w,2.243,.046,rose);
      for(const u of [-.621,-.385,-.147,.091,.368,.621])stripe(u,1.15,-.184,.028,2.25,.046,0xc18d71);
      for(const h of [.052,2.258])stripe(0,h,-.188,1.258,.033,.047,0xbb876b);
      for(const s of [-1,1])stripe(.655*s,1.176,-.157,.054,2.35,.107,0xc09982);
      stripe(-.102,1.038,-.197,.076,.241,.077,0x483a33);
      stripe(-.097,1.266,-.194,.126,.112,.066,0x473e39);
      stripe(-.091,1.083,-.248,.04,.05,.077,0x8b8883);
      stripe(-.038,1.085,-.284,.132,.029,.03,0xafa79c);
      stripe(-.162,2.208,-.201,.049,.142,.048,0x634637);
      const wire=(a,b,r,col)=>{
        const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        stamp(unit,a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,r,r,hypot(dx,dy,dz)+.002,col,'base',Math.atan2(dx,dz),-Math.atan2(dy,hypot(dx,dz)));
      };
      stripe(-1.178,1.921,-.118,.202,.308,.038,0x25231e);
      stripe(-1.178,1.918,-.173,.154,.218,.088,0x332e2b);
      stripe(-1.178,1.929,-.225,.101,.064,.043,0xa49981);
      stripe(-1.178,1.929,-.25,.086,.029,.014,0x47443c);
      stripe(-1.157,1.041,-.131,.176,.082,.054,0xf6e3c2);
      stripe(-1.114,1.041,-.16,.031,.047,.015,0x4b4534);
      wire([-1.176,2.039,-.126],[-1.208,2.37,-.119],.008,0x292a21);
      wire([-1.208,2.37,-.119],[-1.113,2.92,-.118],.008,0x292a21);
      const coil=t=>[.262+.023*sin(35*t),2.953-.523*t,-.968+.023*cos(35*t)];
      for(let i=0;i<57;i++)wire(coil(i/57),coil((i+1)/57),.009,0x181816);
      turned(.251,2.336,-.989,.033,.106,[[0,0],[1,.08],[.79,.71],[.29,1],[0,1]],0x26221f,'base');
      turned(.251,2.222,-.989,.052,.122,[[0,0],[.71,.082],[1,.36],[.91,.56],[.54,.8],[.44,1],[0,1]],0xfff0cc,'light');
      // Recessed indoor leaf, pulled to the left of the window.
      stripe(-.781,1.173,-1.593,.054,2.296,1.092,0x965e48);
      for(const u of [-1.093,-1.604,-2.082])stripe(-.745,1.163,u,.025,2.254,.063,edge);
      stripe(-.734,1.08,-1.149,.066,.22,.047,0x29211f);
      stripe(-.682,1.093,-1.213,.034,.033,.166,0x47302c);
      // One real side window. It projects the village from the cheek
      // of the porch, including the front wall, balcony and the aerial.
      glazing.add(2.455,1.68,vestibule.z,vestibule.w,1.54,-.208,1.91,.758,-PI/2,lights[0]);
      stripe(2.489,1.68,vestibule.z,.014,1.55,vestibule.w,0x413b32);
      for(const s of [-1,1])linen(2.43,vestibule.z+s*vestibule.w*.5,-1,s,.891,.081,vestibule.w,lights[0],true);
      for(const v of [0,1]){
        const a=v?vestibule.z:1.56,t=v?2.395:-2.224,w=v?vestibule.w:1.304;
        const frame=(u,y,l,h,c=sash,depth=.121)=>orient(v,t,a+u,y,l,h,depth,c);
        for(const y of [.907,1.978,2.45])frame(0,y,w+.066,.067);
        for(const u of [-w/2,-.228,.235,w/2])frame(u,1.68,.041,1.55);
        frame(0,.866,w+.13,.066,0xe9e3d4,.347);
        if(!v){
          box(a,1.68,t,1.3,1.54,.012,0x99acb3,'glass');
          frame(0,1.602,w,.049);frame(0,1.528,w,.036);
          for(let j=0;j<10;j++)frame(-.57+.127*j,1.681,.011,1.52,0xa6a7a4,.03);
        }
      }
      const form=new T.SphereGeometry(1,10,7);
      const oval=(x,y,z,w,h,d,c,yaw=0)=>stamp(form,x,y,z,w,h,d,c,'base',yaw);
      // Cloth over the low cabinet and a loose loop of cord.
      stripe(2.097,.43,-1.338,.482,.832,.802,0xd4cabe);
      stripe(2.063,.868,-1.338,.579,.055,.896,0xe6e4dc);
      for(let i=0;i<25;i++){
        const d=.053+.017*sin(i*.8),h=.304+.05*sin(i*.43);
        stripe(1.746+d,.867-h*.5,-1.773+.036*i,.052,h,.043,0xe4e2d6);
      }
      for(let i=0;i<23;i++){
        const loop=t=>[1.748,.869-.179*abs(sin(t*PI*3)),-1.682+.727*t];
        wire(loop(i/23),loop((i+1)/23),.009,0x382f2f);
      }
      oval(2.015,.919,-1.248,.232,.054,.299,0x90aeba);
      // A runner folded once across the centre, with a bare strip at the door.
      stripe(.319,.023,-1.462,3.231,.012,1.286,0xb19038);
      for(let j=0;j<8;j++)stripe(.117+j*.006,.031+.002*sin(j*.46),-1.465,.007,.006,1.27,0xa28335);

      for(const [x,z,col,yaw,type] of [[.174,-.431,0x262224,.55,2],[-.424,-.601,0xdbd1bd,-.813,2],[-.14,-.877,0x1c3455,.711,1],[-.536,-1.061,0x947968,.287,1],[1.204,-1.014,0xd67588,-.955,0]]){
        for(const d of [-1,1]){
          const a=yaw+.132*d,X=x+sin(a)*.078*d,Z=z+cos(a)*.079*d;
          const part=(u,y,w,h,b,c)=>oval(X+u*cos(a),y,Z-u*sin(a),w,h,b,c,a);
          shade(X,Z,.352,.203,.033);
          part(0,.044,.142,.019,.058,type===2?col:0x493730);
          part(-.007,.056,.139,.012,.059,col);
          if(type===2){
            part(-.057,.091,.077,.041,.056,col);
            part(-.068,.126,.041,.008,.031,0x322c25);
            part(.018,.09,.071,.036,.055,col);
            part(.085,.074,.059,.025,.054,col);
          }
          if(type===1){
            part(.049,.082,.05,.023,.058,col);
            part(.056,.068,.04,.019,.061,0x2a2425);
          }
          if(type===2&&col!==0x262224){
            for(let j=0;j<4;j++){
              const u=.008+j*.018,l=X+u*cos(a),r=Z-u*sin(a);
              wire([l-.043*sin(a),.13-j*.005,r-.043*cos(a)],[l+.043*sin(a),.13-j*.005,r+.043*cos(a)],.008,0xb4a58c);
            }
          }
          if(!type)for(const s of [-1,1])wire([X+.069*cos(a),.101,Z-.069*sin(a)],[X-.037*cos(a)+s*.049*sin(a),.078,Z+.037*sin(a)+s*.049*cos(a)],.015,0xe99d9d);
        }
      }
      for(const [x,z,h] of [[1.114,-.294,.405],[1.405,-.263,.377]]){
        shade(x,z,.31,.294,.022);
        turned(x,.017,z,.097,h,[[0,0],[.81,0],[1,.063],[1,.19],[.94,.214],[1,.25],[1,.66],[.92,.68],[1,.71],[.965,.74],[.72,.843],[.31,.91],[.31,1]],0x9cadbd,'glass');
        for(const v of [.047,.117,.201,.287])
          turned(x,v,z,.098,.012,[[.98,0],[1,.54],[.98,1]],0xc5c9ca,'glass',0,-1,12);
        wire([x+.027,h+.031,z],[x+.056,h+.029,z+.056],.009,0xc93232);
        wire([x+.056,h+.029,z+.056],[x,h-.014,z+.017],.009,0xc93232);
        turned(x,h-.014,z,.031,.039,[[1,0],[1,1],[0,1]],0xa62735,'base');
        wire([x,h-.012,z],[x+.057,h+.031,z],.011,0xb52236);
        wire([x+.057,h+.031,z],[x+.073,h-.024,z],.01,0xb52236);
      }
      for(let i=0;i<22;i++)wire([-1.52,.04,-.91],[-1.36-.012*i,.046+.012*sin(i*2),-.431+.025*cos(i)],.012,i%2?0x9b6834:0xad8041);
      wire([-1.52,.04,-.91],[-1.53,.042,-1.183],.037,0x967243);
      stripe(-1.556,.056,-.316,.206,.029,.236,0x493930);
      wire([-1.574,.069,-.331],[-1.635,.387,-.295],.025,0x352e26);
      form.dispose();
    }
    for(let i=0;i<3;i++)flat(0,.011,-3.119-i*2.101,2.075,1.877,'rug',0x927a60,PI/2);
    box(-1.521,.394,-3.578,.305,.788,1.961,walnut);box(-1.521,.813,-3.578,.369,.068,2.042,pine);
    // Reading nook and bedroom.
    flat(0,.011,-10.96,3.49,2.29,'rug',0x80a69e,PI/2);
    table(-5.43,-12.033,2.484,2.125,.367);
    box(-5.43,.519,-12,2.413,.293,2.054,trim);
    flat(-5.43,.671,-11.749,2.401,1.514,'rug',0x746d70);
    for(let s of [-1,1])box(-5.43+s*.549,.735,-12.728,.974,.151,.434,0xece7da);
    for(let j=0;j<5;j++){
      const z=-12.672+j*.783;
      box(-7.438,1.144,z,.562,2.278,.769,walnut,'wood');
      box(-7.143,1.18,z,.056,1.996,.68,0x9f6d47,'wood');
      box(-7.088,1.127,z+.28,.076,.176,.034,brass);
    }
    flat(-5.106,.011,-9.729,2.964,1.822,'rug',0x796d58);
    flush();
    // Optional pieces are independent of the permanent collection. Keep one
    // copy per item; a preview changes only the local colour and visibility.
    const layers=[],views=[
      [3.57,-2.72,4.368,-.36],[3.2,-1.38,4.29,-3.61],
      [.67,-2.38,-1.39,-3.58],[7.33,-3.02,7.638,-.49],
      [-5.02,-4.251,-7.34,-5.47],[-2.811,-10.04,-3.051,-12.894],
      [4.218,-7.94,4.627,-6.09],[-.794,-9.741,1.238,-11.776]];
    function layer(){
      const part=flush();
      for(const mesh of part.children)mesh.material=mesh.material.clone();
      layers.push(part);
    }
    pot(4.386,.813,-.251,.136,0xffe7c9);
    for(let j=0;j<17;j++){
      const x=4.386+.157*cos(j*5),z=-.264+.089*sin(j*5);
      box(x,1.073,z,.014,.317,.013,0x627138);
      pot(x,1.084+sin(j)*.068,z,.062,0x5e853f);pot(x,1.241+.078*cos(j),z,.048,0xff7994);
    }
    layer();
    flat(4.16,.016,-3.46,4.08,3.112,'rug',0x9e8373);layer();
    for(let s of [-1,1]){
      const z=-3.575+s*.563;
      box(-1.455,1.126,z,.172,.422,.171,0xfff2d3,'light');
      for(let i of [.916,1.361])box(-1.455,i,z,.239,.056,.239,brass);
      for(let i of [-1,1])box(-1.361,1.142,z+.081*i,.022,.458,.021,walnut);
    }
    layer();
    for(let i=0;i<30;i++){
      const x=5.939+i*.123,y=2.924-.285*abs(sin(i*PI/15));
      box(x,y,-.597,.13,.014,.013,walnut);
      pot(x,y-.081,-.597,.048,0xffefe2);
    }
    layer();
    jug(-7.334,.218,-5.537,.698,1);layer();
    box(-3.058,.308,-12.924,1.64,.598,.478,0xa47449,'wood');
    for(let x of [-3.602,-2.52])box(x,.318,-12.924,.058,.631,.499,brass);
    box(-3.058,.464,-12.664,.082,.128,.06,brass);layer();
    box(4.627,1.682,-6.065,2.15,1.369,.089,0xe8b661);
    art(4.627,1.682,-6.112,1.966,1.199,'valley',PI);layer();
    table(1.32,-11.721,.544,1.867,.774,0xbd8853);
    box(1.33,.854,-11.727,.412,.074,.593,0x50444a);
    for(let i=0;i<6;i++)box(1.18,.853,-11.087+i*.05,.249,.049,.031,brass);
    layer();
    unit.dispose();square.dispose();
    root.traverse(o=>{if(o.isMesh&&!o.material.map?.isRenderTargetTexture)o.material.onBeforeCompile=shadeRoom});
    function update(p){
      switches(p);
      for(let i=0;i<layers.length;i++){
        const obj=layers[i],value=p.preview?.i===i?p.preview.value:p.furnish?.[i]||0;
        obj.visible=value>0;
        if(value>0&&obj.userData.value!==value){
          for(const child of obj.children)child.material.color.setHex([0,0xffdb91,0x71f5ed,0xff7181][value]);
          obj.userData.value=value;
        }
      }
    }
    let eyeX,eyeZ;
    function view(camera,p,cam,actors){
      const portrait=camera.aspect<1,look=p.surveyRoom;
      const yaw=cam.yaw,dx=cos(yaw),dz=sin(yaw),r=ray(p.ix,p.iz,-dx,-dz,2.14);
      const me=actors.get('me')?.o;
      if(me)me.visible=!look&&!p.preview&&r>.89;
      const off=r>.89?r:0;
      let x=p.ix-dx*off,z=p.iz-dz*off,y=1.604+off*.203;
      let tx=x+dx*3,tz=z+dz*3,ty=y-clamp(cam.pitch*2.6,-1.91,2.37)-(off?.838:.34);
      let fov=portrait?88:66;
      if(p.preview){
        [x,z,tx,tz]=views[p.preview.i];y=2.124;ty=[1.28,.029,1.056,2.449,.649,.487,1.69,.89][p.preview.i];
      }else if(look===3){
        // Lean towards the glass, preserving the player's position along it.
        const win=nearWindow(p,yaw);
        if(win){
          // Centre the gaze in the nearest light, clear of the catch and bars.
          const u=(win.cross?p.iz-win.z:p.ix-win.x)/win.w;
          const side=abs(u)<.055?-win.side:Math.sign(u);
          x=win.x+side*win.w*(abs(u)>.25?.354:.136);
          z=win.wall+win.side*(win.kitchen?1.04:.81);
          if(win.cross){x=win.wall-.945;z=win.z+side*win.w*.203}
          y=1.62;tx=x+cos(cam.windowYaw);tz=z+sin(cam.windowYaw);
          ty=y-Math.tan(cam.windowPitch);fov=portrait?83:69;
        }
      }else if(look){
        const viewsByRoom={
          'Музейная':portrait?[-2.018,-3.67,-7.31,-5.198]:[-2.753,-3.747,-7.31,-5.014],
          'Гостевая':[[8.789,-6.661,4.231,-11.55],[3.379,-9.634,10.331,-9.634]][look-1],
          'Гостиная':[2.147,-2.393,8.303,-3.101],'Кухня':[5.314,-4.656,8.57,-.707],
          'Спальня':[-2.347,-9.107,-5.706,-11.794],'Проходная':[0,-8.981,.251,-12.022],
          'Зал':[.045,-2.091,0,-7.17],'Прихожая':[-1.491,-.599,2.41,-1.221]};
        [x,z,tx,tz]=viewsByRoom[name(p.ix,p.iz)];y=1.43;ty=1.284;fov=portrait?97:65;
        if(name(p.ix,p.iz)==='Прихожая'){y=1.526;ty=1.244;fov=portrait?87:69}
        if(name(p.ix,p.iz)==='Музейная'){
          y=1.185;ty=1.273;fov=clamp(Math.atan(.708/camera.aspect)*360/PI,52,115);
        }
      }
      y=clamp(y,.9,2.8);eyeX=x;eyeZ=z;
      camera.position.set(x,y-500,z);camera.lookAt(tx,ty-500,tz);camera.fov=fov;camera.updateProjectionMatrix();
      // A horizontal phone keeps the swatches to the right of the lens.
      // Shift the principal point without turning the camera into a wall.
      if(p.preview&&camera.aspect>1){
        camera.projectionMatrix.elements[8]=min(.497,304/innerWidth);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
    }
    function occluded(p){
      const x=p.ix-eyeX,z=p.iz-eyeZ,d=hypot(x,z);
      return d<.37||ray(eyeX,eyeZ,x/d,z/d,d)<d-.15;
    }
    const centres=areas.map(([,x,z,r,b])=>[(x+r)*.5,(z+b)*.5]);
    centres[3]=[4.2,-2.8];centres.push([8.2,-2.3]);
    return {root,update,view,occluded,glazing,lights,centres};
  }
  return {build,move,name,roomAt,arrival,door,blocked,places,finishes,nearWindow};
})();
window.KubachiRooms=KubachiRooms;
