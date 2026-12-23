// On the grass between the two houses overlooking the bazaar road.
// Local +z faces the road. The shopfront is at d=3.30.
window.KubachiCafe=(()=>{
  const yaw=-1.94,c=Math.cos(yaw),s=Math.sin(yaw),floor=.56;
  const point=(u,d)=>[26.29+u*c+(d-3.3)*s,54.37-u*s+(d-3.3)*c];
  const door=point(.32,3.3);
  const approach=[...point(.32,7.42),-yaw-Math.PI/2];
  const parking=[19.75,55.1,.85];
  function near(x,z){
    const dx=x-door[0],dz=z-door[1],forward=dx*s+dz*c;
    const lateral=dx*c-dz*s;
    return forward>0&&forward<5.1&&lateral>-3.61&&lateral<1.35;
  }
  function clear(x,z){
    const dx=x-26.29,dz=z-54.37,d=dx*s+dz*c;
    return Math.abs(dx*c-dz*s)<4.36&&d>-4.34&&d<3.94;
  }
  // Keep only the tables and bench from the original baked street mesh.
  // Filter the triangle index before building both the visual and collision grids.
  function moveTerrace(g,mat){
    const geo=g.children.find(o=>o.material===mat).geometry;
    const {position:p,normal:n}=geo.attributes,old=Math.PI-.264;
    const co=Math.cos(old),so=Math.sin(old),ct=Math.cos(yaw-old),st=Math.sin(yaw-old);
    // Vertex counts follow the original Canopy, Bistro x2, Bench, Geranium x4.
    // Offsets keep the path between the pots clear on the narrower terrace.
    const parts=[[1550,0,0],[2452,0,0],[2452,2.37,1.62],[736,-.2,0],
      [1020,0,0],[1020,0,0],[1020,1.96,.68],[1020,-.27,0]];
    const omit=new Uint8Array(p.count);
    let k=0;
    for(let i=0;i<p.count;i++){
      const dx=p.getX(i)+g.position.x-53.65,dz=p.getZ(i)+g.position.z-33.92;
      if(Math.abs(dx)>7.5||Math.abs(dz)>7.5)continue;
      const u=dx*co-dz*so,d=dx*so+dz*co,h=p.getY(i)+5.63;
      if(Math.abs(u)>5.9||d<3.22||d>6||h<-.2||h>3.1)continue;
      const part=parts[k];
      if(!part)break;
      // Both table vases are centred above the tabletop. Preserve the cups.
      if(k===0||k>=4||k<=2&&h>.765&&Math.abs(u+(k===1?2:4.39))<.184)omit[i]=1;
      const [x,z]=point(u+part[1],d+part[2]);
      p.setXYZ(i,x-g.position.x,floor+h+(k ? .061 : 0),z-g.position.z);
      const nx=n.getX(i),nz=n.getZ(i);
      n.setXYZ(i,nx*ct+nz*st,n.getY(i),nz*ct-nx*st);
      if(!--part[0])k++;
    }
    const indices=geo.index.array,keep=[];
    for(let i=0;i<indices.length;i+=3){
      if(!omit[indices[i]]&&!omit[indices[i+1]]&&!omit[indices[i+2]])keep.push(indices[i],indices[i+1],indices[i+2]);
    }
    geo.setIndex(keep);geo.computeBoundingSphere();
    if(k!==parts.length)console.warn('Markharai terrace geometry changed');
  }
  function create(T,mats){
    // Materials survive tile eviction, geometry is owned by each streamed tile.
    const glass=new T.MeshPhongMaterial({color:0x7699aa,transparent:true,opacity:.31,
      specular:0xc9dded,shininess:54,depthWrite:false});
    let sign;
    return function mount(g){
      if(g.position.x!==50||g.position.z!==50)return;
      moveTerrace(g,mats[3]);
      if(!sign){
        const map=new T.CanvasTexture(window.markharaiSignCanvas({width:1536}));
        map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
        sign=new T.MeshBasicMaterial({map});
      }
      // Bake vertices into tile coordinates so the same faces are used for
      // camera occlusion, walking, vehicle collisions and rooftop support.
      const batches=new Map(),unit=new T.BoxGeometry(1,1,1);
      const tint=new T.Color(),v=new T.Vector3();
      const [ox,oz]=point(0,0);
      const origin=new T.Vector3(ox-g.position.x,floor,oz-g.position.z);
      const up=new T.Vector3(0,1,0);
      function add(geo,mat,x,y,z,w,h,d,col){
        if(!batches.has(mat))batches.set(mat,{pos:[],norm:[],uv:[],rgb:[],indices:[]});
        const b=batches.get(mat),off=b.pos.length/3,{position,normal,uv}=geo.attributes;
        const center=new T.Vector3(x,y,z).applyAxisAngle(up,yaw).add(origin);
        tint.setHex(col);
        for(let i=0;i<position.count;i++){
          v.fromBufferAttribute(position,i);v.set(v.x*w,v.y*h,v.z*d).applyAxisAngle(up,yaw).add(center);
          b.pos.push(v.x,v.y,v.z);
          v.fromBufferAttribute(normal,i).applyAxisAngle(up,yaw);
          b.norm.push(v.x,v.y,v.z);b.rgb.push(tint.r,tint.g,tint.b);
          b.uv.push(uv.getX(i),uv.getY(i));
        }
        for(const i of geo.index.array)b.indices.push(off+i);
      }
      const box=(x,y,z,w,h,d,color,mat=mats[0])=>add(unit,mat,x,y,z,w,h,d,color);
      const plane=new T.PlaneGeometry(1,1);
      const iron=0x333338,trim=0x545357,brass=0xc79954,oak=0x965431;
      // Masonry shell, parapet and the neighbouring shutter and garage.
      box(.12,-.49,1.17,8.36,1.06,4.26,0x897b68,mats[3]);
      box(.12,3.79,1.17,8.43,.24,4.38,0x938c80,mats[5]);
      box(.12,3.92,1.17,8.48,.09,4.4,0x716f68);
      for(let i=-6;i<=6;i++)box(.12+i*.646,3.978,1.17,.034,.036,4.4,trim);
      for(const x of [-3.95,4.19])box(x,1.86,1.17,.22,3.72,4.26,0xb29771,mats[1]);
      box(.12,1.84,-.85,8.36,3.7,.22,0xc3a884,mats[1]);
      box(-3.68,1.83,3.18,.76,3.72,.24,0xe2b05e,mats[1]);
      box(2.7,1.83,3.18,3.2,3.72,.24,0xb6b1a6,mats[3]);
      box(-1.1,3.1,3.17,4.4,1.2,.24,iron);
      box(-3.68,1.41,3.34,.61,1.68,.09,iron);
      for(let i=0;i<19;i++)box(-3.68,.65+i*.084,3.39,.55,.08,.04,0xb33a2e);
      box(2.7,1.13,3.32,2.87,2.25,.06,trim);
      for(let i=0;i<20;i++)box(2.7,.094+i*.11,3.36,2.78,.105,.045,0xa5a5a0);
      box(3.15,1.13,3.4,.041,2.2,.035,trim);
      box(3.8,1,3.43,.18,.036,.065,iron);
      // Full-height panes and glazed entrance between the bench and bistro.
      for(const x of [-3.27,-1.86,-.45,1.065])box(x,1.29,3.22,.07,2.6,.11,iron);
      for(const y of [.095,2.51])box(-1.1,y,3.22,4.4,.11,.11,iron);
      for(const [x,w] of [[-2.565,1.35],[-1.155,1.35],[.307,1.44]])
        add(plane,glass,x,1.3,3.22,w,2.37,1,0xffffff);
      box(.32,.98,3.24,1.46,.07,.12,iron);
      box(.87,1.17,3.36,.04,.92,.05,0xd2bfa0);
      for(const h of [.79,1.55])box(.87,h,3.29,.04,.045,.14,iron);
      box(-1.1,2.72,3.27,4.47,.24,.23,trim);
      // Counter, display shelves and hanging lights visible from the street.
      box(-1.14,1.7,-.66,4.9,3.4,.16,0x553328);
      for(const x of [-3.39,1.19])box(x,1.69,1.29,.18,3.4,3.66,0x996546);
      box(-1.8,.51,1.41,2.91,.98,.62,oak);
      box(-1.8,1.03,1.41,3,.1,.73,0x3d2822);
      for(let i=0;i<23;i++)box(-3.18+i*.126,.55,1.735,.068,.86,.052,0xc38c5e);
      for(const y of [1.05,1.52,1.99]){
        box(-1.25,y,-.34,3.68,.065,.42,oak);
        for(let i=0;i<12;i++)box(-2.84+i*.28,y+.14,-.28,.15,.204,.16,[0xeed9ac,0x758e83,brass][i%3]);
      }
      for(const x of [-2.59,-1.18,.28]){
        box(x,2.73,1.62,.018,1.3,.018,iron);
        box(x,2.11,1.62,.36,.19,.36,brass);
        box(x,2,1.62,.3,.04,.3,0xffe2a7);
      }
      // Stone apron extends to the gravel without raising the road surface.
      for(let i=0;i<8;i++)for(let j=0;j<5;j++)
        box(-3.56+i*1.05,-.246,3.66+j*.72,1.047,.614,.714,(i+j)%3?0xb8aa95:0xad9d89,mats[3]);
      box(-1.1,3.39,3.37,4.61,1.02,.21,iron);
      add(plane,sign,-1.1,3.39,3.481,4.56,.98,1,0xffffff);
      // At the door the paving is 40 cm above the sloping ground. Feed its
      // continuous surface to the terrain index first so respawns and room
      // exits use the visible floor, including the joints between stones.
      plane.rotateX(-Math.PI/2);
      add(plane,mats[4],.115,.061,5.1,8.39,1,3.6,0xffffff);
      unit.dispose();plane.dispose();
      for(const [mat,b] of batches){
        const geo=new T.BufferGeometry();
        for(const [id,attr,n] of [['position',b.pos,3],['normal',b.norm,3],['uv',b.uv,2],['color',b.rgb,3]])
          geo.setAttribute(id,new T.Float32BufferAttribute(attr,n));
        geo.setIndex(b.indices);
        const part=new T.Mesh(geo,mat);part.name=mat===sign?'MarkharaiSign':'Markharai';
        if(mat===mats[4]){
          part.visible=false;g.add(part);g.children.unshift(g.children.pop());
        }else{
          part.castShadow=part.receiveShadow=mat!==glass&&mat!==sign;g.add(part);
        }
      }
    };
  }
  return {approach,parking,door,near,clear,create};
})();
