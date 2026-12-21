// Both worlds use the same authored models. Only their placement changes.
// Source anchors are local metres and a yaw measured from +z.
window.KubachiLandmarks=function(T,M,scene){
  const {vkit,regions}=window.VILLAGE;
  const kit=vkit.makeKit(T,{hi:true,grad:true,aniso:4,baked:false,rim:['#FFE8D0',.2]});
  const opts={THREE:T,scene,landmarkKit:kit,named:true,quality:'high'};
  const parts=regions.kubachi.build(opts);
  parts.hotel=regions.hotel.build(opts);
  const {sin,cos,PI,hypot}=Math;
  const anchors=[];
  function put(id,x,z,yaw,size=1){
    const part=parts[id], [a,b,c,forward]=part.userData.anchor;
    const y=M.ground(x,z),angle=yaw-forward;
    const holder=new T.Group();
    holder.name='map:'+id;
    holder.position.set(x,y,z);holder.rotation.y=angle;holder.scale.setScalar(size);
    part.position.set(-a,-b,-c);holder.add(part);scene.add(holder);
    anchors.push(holder);
    for(const wall of part.userData.walls){
      if(!['fence','bench','schoolPorch','schoolColumn','schoolAnnex','yardGoal','kmbFence','kmbLamp','kmbPylon','kmbStand','fountain','pergola','lamp','hedge','planter','festoonPole','fir','sapling','thuja'].includes(wall.id))continue;
      const dx=(wall.x-a)*size,dz=(wall.z-c)*size;
      const u=x+dx*cos(angle)+dz*sin(angle),v=z-dx*sin(angle)+dz*cos(angle);
      const w=wall.w||2*wall.r,d=wall.d||2*wall.r;
      M.obstacle(M.rect(u,v,w*size,d*size,-angle-(wall.ry||0)),y+(wall.y1-b)*size);
    }
    return holder;
  }
  // Match the surveyed height while keeping the original taper and crenellations.
  put('tower',108,111.6,.73-PI,15.8/11.9);
  put('school',-190,36,PI-.506);
  put('hotel',-1571,175,PI);
  put('works',-456.5,-955,.274,1.28);
  put('cafe',53.65,33.92,PI-.264);
  put('spring',-611,-512,.57-PI);
  function shell(o){
    if(['tower','hotel','school'].includes(o.special))return null;
    // The cafe shares a long building. Keep its western neighbour. The
    // historic factory takes the front wing, leaving the other wings intact.
    if(o.id===410776658)return {...o,p:[31.3,24.7,48.9,29.46,47.25,35.87,38.5,33.9,29,29.7]};
    if(o.special==='works')return {...o,p:o.p.slice(0,24).concat(-475.3,-959.5),special:null};
    return o;
  }
  // Pick the edge facing the closest street. Keep irregular buildings in
  // the polygon renderer, including all concave courtyards and garages.
  function home(o){
    const {p,id,lo,top,floors}=o;
    if(o.special||o.garage||p.length!==8||id<=0)return;
    const edges=[];
    let front=0,best=Infinity,area=0;
    for(let i=0;i<4;i++){
      const a=p[2*i],b=p[2*i+1],c=p[(2*i+2)%8],d=p[(2*i+3)%8];
      const x=c-a,z=d-b,len=hypot(x,z);
      if(len<4.2||len>27)return;
      area+=a*d-b*c;
      edges.push({x:x/len,z:z/len,len});
      const score=(M.near((a+c)/2,(b+d)/2)?.d??40)-len*.12;
      if(score<best){best=score;front=i}
    }
    for(const [i,e] of edges.entries()){
      const t=edges[(i+1)%4];
      if(Math.abs(e.x*t.x+e.z*t.z)>.27||Math.sign(e.x*t.z-e.z*t.x)!==Math.sign(area))return;
    }
    const at=j=>((front+j+4)%4)*2;
    const [l,r,bL,bR]=(area>0?[1,0,2,3]:[0,1,3,2]).map(at);
    const w=edges[front].len,d=(edges[(front+1)%4].len+edges[(front+3)%4].len)/2;
    const y0=M.ground((p[l]+p[r])/2,(p[l+1]+p[r+1])/2);
    const cx=(p[r]-p[l])/w,cz=(p[r+1]-p[l+1])/w;
    // A bilinear map places the four corners exactly on the collision walls.
    function fit(P,N,start,end){
      for(let i=3*start;i<3*end;i+=3){
        const u=P[i]/w+.5,v=P[i+2]/d+.5;
        for(const j of [0,1]){
          const back=p[bL+j]*(1-u)+p[bR+j]*u,front=p[l+j]*(1-u)+p[r+j]*u;
          P[i+2*j]=back+(front-back)*v;
        }
        const nx=N[i],nz=N[i+2];
        N[i]=cx*nx-cz*nz;N[i+2]=cz*nx+cx*nz;
      }
    }
    const style=Math.imul(id,2654435761)>>>0;
    return {x:0,z:0,ry:0,fit,w,d,y0,top,lo,floors,id:(best<11&&style%3===0?'lq':'map')+id,
      row:-1,nbL:-999,nbR:-999,type:'K2',blueBand:style%9===0,
      wall:['rubbleY','ochre','cream','white','rubbleY','grey','ochre','grey','pink','blueFull','cream'][style%11],
      roof:id%4===1?'flat':style%5===0?'hip':'gable',roofMat:['slate','rust','red','silverRust','slate'][style%5],
      gallery:floors>1&&w>5&&style%3===1?{bays:Math.min(9,Math.floor(w/1.2)),proj:.4,frame:'frameBlue'}:null};
  }
  function update(x,z){
    for(const holder of anchors){
      const d=hypot(x-holder.position.x,z-holder.position.z);
      holder.visible=d<850;
      if(holder.name==='map:works')for(const m of parts.works.children){
        if(m.name==='kombinatInside')m.visible=d<45;
      }
    }
  }
  return {home,shell,update,parts,kit};
};
