// Site registration of the hillside house. X runs along the façade, +Z into the yard.
// The original parcel spans two wall batches and one 2 m terrain grid.
window.KubachiPlot=(()=>{
  const x=-386,y=31.65,z=58.7,a=.246,c=Math.cos(a),s=Math.sin(a);
  const world=(u,v,angle)=>[x+c*u-s*v,z+s*u+c*v,a+angle];
  const local=(X,Z)=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s];
  function clear(X,Z){
    if(Math.abs(X-x)>31||Math.abs(Z-z)>19)return false;
    const [u,v]=local(X,Z);return u>10&&u<27&&v> -10&&v<9-.22*Math.max(0,u-12)||u>-9.86&&u<11.31&&v> -12.08&&v<10.81||u> -9.86&&u<10.27&&v>=10.81&&v<16.42;
  }
  function grade(T,g,ox,oz){
    const source=g.attributes.position.array,colors=g.attributes.color.array,I=g.index.array;
    const p=Array.from(source),tint=Array.from(colors),idx=[],mid=new Map();
    function half(i,j){
      const code=Math.min(i,j)*65536+Math.max(i,j);
      if(mid.has(code))return mid.get(code);
      const id=p.length/3;
      for(let k=0;k<3;k++){
        p.push((p[i*3+k]+p[j*3+k])*.5);
        tint.push(Math.round((tint[i*3+k]+tint[j*3+k])*.5));
      }
      mid.set(code,id);return id;
    }
    function refine(i,j,k,n){
      if(!n){idx.push(i,j,k);return}
      const a=half(i,j),b=half(j,k),d=half(k,i);
      refine(i,a,d,n-1);refine(j,b,a,n-1);refine(k,d,b,n-1);refine(a,b,d,n-1);
    }
    for(let j=0;j<I.length;j+=3){
      const i=3*I[j];
      const dx=p[i]+ox-x,dz=p[i+2]+oz-z;
      const close=Math.abs(dx)<22&&Math.abs(dz)<29||dx>=19&&dx<35&&Math.abs(dz)<17;
      refine(I[j],I[j+1],I[j+2],close?3:0);
    }
    for(let j=0;j<p.length;j+=3){
      const X=p[j]+ox,Z=p[j+2]+oz;
      if(X-x>33||X-x< -19||Math.abs(Z-z)>27)continue;
      const [u,v]=local(X,Z);
      // The west side of the new approach touches the neighbouring tile.
      // Leave all shared edge vertices at the original road elevation.
      const blend=Math.min(1,Math.max(0,(X+400)/.76));
      const surface=y+KubachiEstate.grade(u,v,p[j+1]-y);
      p[j+1]+=(surface-p[j+1])*blend;
      if(blend>.25)KubachiEstate.tintGround(tint,j,u,v);
    }
    // Grass directly over the excavated parts of the stair and well.
    // Append to the ground batch so grass colour, lighting and shadows join.
    for(const [l,t,r,b] of KubachiEstate.turf){
      const nx=Math.ceil((r-l)*3),nz=Math.ceil((b-t)*3),pitch=nx+1;
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
        const id=p.length/3,lip=i===0&&l< -4?.21:0;
        const u=l+i*(r-l)/nx-lip,v=t+j*(b-t)/nz;
        const [X,Z]=world(u,v,0);
        p.push(X-ox,y-1.53-lip*.28,Z-oz);tint.push(74,113,52);
        if(i&&j)idx.push(id-pitch-1,id-1,id,id-pitch-1,id,id-pitch);
      }
    }
    const arc=KubachiEstate.shoulder;
    const vertex=p.length/3;
    for(const [u,h,v] of [[arc[0][0],arc[0][1],arc.at(-1)[2]],...arc]){
      const [X,Z]=world(u,v,0);
      p.push(X-ox,y+h,Z-oz);tint.push(74,113,52);
    }
    for(let j=1;j<arc.length;j++)idx.push(vertex,vertex+j,vertex+j+1);
    g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(tint,3,true));g.deleteAttribute('normal');g.computeVertexNormals();
    g.computeBoundingBox();g.computeBoundingSphere();
  }
  function prepare(T,g,mats){
    const ox=g.position.x,oz=g.position.z;
    if(oz!==50||ox!==-250&&ox!==-550)return;
    for(const o of g.children){
      const geometry=o.geometry;
      if(o.material===mats[4]){
        // The boundary at X=-400 runs through the public road, outside the new yard.
        if(ox===-250)grade(T,geometry,ox,oz);
        continue;
      }
      const p=geometry.attributes.position.array,I=geometry.index.array;
      const keep=[];
      for(let j=0;j<I.length;j+=3){
        const i=3*I[j],k=3*I[j+1],l=3*I[j+2];
        const X=ox+(p[i]+p[k]+p[l])/3,Z=oz+(p[i+2]+p[k+2]+p[l+2])/3;
        if(X>-396.1&&X<-371.4&&Z>44.7&&Z<64.4)continue;
        keep.push(I[j],I[j+1],I[j+2]);
      }
      if(keep.length!==I.length)geometry.setIndex(keep);
    }
  }
  const layout=window.KubachiEstate.layout;
  const {gx,gz,wx,wz}=layout;
  // Four independent approaches prevent the shoulder solver from pushing
  // a friend out of interaction range when the group travels together.
  const orchardArrivals=[[13.18,5.881],[16.35,6.412],[12.115,6.18],[13.337,6.906]]
    .map(([u,v])=>world(u,v,Math.atan2(layout.teaZ-v,layout.teaX-u)));
  const points={
    home:world(-3.86,5.867,-1.288),parking:world(-11.25,5,Math.PI/2-.3),
    porch:world(-4.25,.87,-Math.PI/2),terrace:world(9.705,-.945,-1.856),
    beds:world(6.27,5.64,-.58),byre:world(5.5,4.45,-2.75),
    orchard:orchardArrivals[0],well:world(wx+1.67,wz,-Math.PI),gate:world(gx,gz+1.19,-Math.PI/2)
  };
  return {x,y,z,a,layout,points,orchardArrivals,local,world,clear,prepare};
})();