// Site registration of the hillside house. X runs along the façade, +Z into the yard.
// The original parcel spans two wall batches and one 2 m terrain grid.
window.KubachiPlot=(()=>{
  const x=-386,y=31.65,z=58.7,a=.246,c=Math.cos(a),s=Math.sin(a);
  const world=(u,v,angle)=>[x+c*u-s*v,z+s*u+c*v,a+angle];
  const local=(X,Z)=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s];
  function clear(X,Z){
    if(Math.abs(X-x)>31||Math.abs(Z-z)>24)return false;
    const [u,v]=local(X,Z),{garage:g}=layout;
    if(u> -7.5&&u<g.u+g.depth+.47&&Math.abs(v-g.v)<g.half+.72)return true;
    return u>10&&u<27&&v> -10&&v<9-.22*Math.max(0,u-12)||u>-9.86&&u<11.31&&v> -12.08&&v<10.81||u> -9.86&&u<10.27&&v>=10.81&&v<16.42;
  }
  // Easting in the parcel frame, elevation and their derivatives along +v.
  // The old atlas chord hit the southwest corner of the enclosure. Use this
  // same bend for the survey mesh, the mini map, patrols and both traffic lanes.
  const bend=[
    // v,     u,   du/dv,    h,    dh/dv
    [-9.13,-11.26,-.065, -.55, .032],
    [   .2,-11.87,-.065, -.24,-.012],
    [  6.4,-12.61,-.134, -.68,-.114],
    [ 10.3,-12.96, .032,-1.14,-.124],
    // Leave room for the second lane and the overhang of a turning van.
    [ 12.8,-12.72, .154,-1.47,-.136],
    [ 16.1,-12.06, .300,-2.00,-.149],
    [ 20.1,-10.235,.668,-2.60,-.158],
    [ 25.8, -4.463,.990,-3.51,-.140],
    [31.58,  -.30, .451,-4.19,-.119]
  ];
  const smooth=(lo,hi,n)=>{const t=Math.max(0,Math.min(1,(n-lo)/(hi-lo)));return t*t*(3-2*t)};
  function alignment(v){
    let i=1;
    while(i<bend.length-1&&v>bend[i][0])i++;
    const p=bend[i-1],q=bend[i],l=q[0]-p[0],t=(v-p[0])/l;
    function cubic(k){
      const a=p[k+1]*l,b=q[k+1]*l,d=q[k]-p[k],f=3*d-2*a-b,g=a+b-2*d;
      return [p[k]+t*(a+t*(f+t*g)),(a+t*(2*f+t*3*g))/l];
    }
    return [...cubic(1),...cubic(3)];
  }
  function registerRoad(atlas){
    const same=(p,x,z)=>Math.abs(p[0]-x)<.01&&Math.abs(p[1]-z)<.01;
    const k=atlas.roads.findIndex(p=>same(p,-399.1,60.8));
    if(k<1)return;
    const curve=bend.slice(0,-1).flatMap(([v],i)=>{
      const dv=bend[i+1][0]-v,n=Math.ceil(dv/2);
      return Array.from({length:n},(_,j)=>{
        const w=v+j*dv/n;
        return world(alignment(w)[0],w,0).slice(0,2);
      });
    });
    curve.push([-393.98,89.26]);curve[0]=[-394.7,47.1];
    const path=[atlas.roads[k-1].slice(0,2),...curve,atlas.roads[k].slice(2)];
    atlas.roads.splice(k-1,2,...path.slice(1).map((pt,i)=>path[i].concat(pt)));
    atlas.gateLanes=[];
    for(const [id,points] of atlas.routes.entries()){
      const i=points.findIndex(pt=>same(pt,...curve[0])),j=points.findIndex(pt=>same(pt,...curve.at(-1)));
      if(i<0||j<0)continue;
      points.splice(Math.min(i,j),Math.abs(i-j)+1,...(i<j?curve:[...curve].reverse()));
      atlas.gateLanes.push({id,first:Math.min(i,j)-1,last:Math.min(i,j)+curve.length});
    }
  }
  function approach(u,v,old,tint,i){
    if(v<=-6||v>=30||u<-21||u>8)return old;
    const [centre,dx,h,slope]=alignment(v),w=Math.sqrt(1+dx*dx);
    // Rotate the gradient through the bend so opposite tyres stay level.
    const cross=(u-centre)/w,d=Math.abs(cross);
    const edge=Math.max(1-smooth(-9.75,-8.93,u),smooth(12.23,12.65,v));
    const shared=smooth(-6,1,v)*(1-smooth(25.4,30,v))*edge;
    const noise=Math.sin(u*2.17+v*.83)*Math.sin(v*3.1-u);
    const rock=.37*Math.sin(.58*v)+.35*Math.cos(.74*u)+.13*noise;
    if(u>1.86&&v>12.2){
      const bluff=smooth(12.21,13.96,v)*(1-smooth(19.9,24.3,v))*
        smooth(1.86,3.18,u)*(1-smooth(5.86,8,u));
      const mix=smooth(2.35,7.8,u+rock*.41);
      const height=-1.69-.177*(v-12.34)+.081*rock;
      old+=((height-old)*(1-mix))*bluff;
      const tufts=bluff*smooth(2.07,3.87,u+.23*rock);
      for(let j=0;j<3;j++)tint[i+j]=Math.round(tint[i+j]+([92,113,66][j]-tint[i+j])*tufts);
    }
    const trunk=shared*(1-smooth(3.08,cross<0?6.98:5.25,d+.27*rock));
    // Merge the short access to the gate without carrying a flat landing over
    // the descending road. Preserve the stair opening and the grey threshold.
    const apron=smooth(12.28,13.53,v)*(1-smooth(22.5,25.88,v))*
      smooth(-11,-8.85,u)*(1-smooth(-.5,3.9,u));
    // Feather the spur toward the threshold while leaving the through road
    // and the existing walking entrance at their surveyed elevations.
    const g=layout.garage,dv=Math.abs(v-g.v);
    const tail=1-smooth(1.75,3.54,u);
    const pad=smooth(-5.6,g.u-.76,u)*(1-smooth(g.u,g.u+1.64,u))*
      (v>g.v?1-smooth(g.half+.09-1.06*tail,g.half+1.67+5.32*tail,dv)
            :1-smooth(g.half+.09,g.half+1.67,dv));
    if(!trunk&&!apron&&!pad)return old;
    const axis=h+(slope*dx*cross/w-.005*d*d)*(1-smooth(1.58,5.24,cross));
    const side=-1.53-.132*(v-12.31)-.019*(u+4.25)-.227*smooth(13.9,19.2,v);
    const deck=old+(side-old)*apron;
    const y=deck+(axis-deck)*trunk+.004*noise*Math.max(trunk,apron);
    const verge=smooth(2.27,3.37,d+.24*noise+.15*Math.sin(.8*v));
    const wheel=1-smooth(.088,.29,Math.abs(Math.abs(d-1.32)-.76+.05*noise));
    const spur=Math.hypot(u+4.37-.34*(v-18),.61*(v-18.2));
    const grass=verge*(1-apron)*(1-smooth(-12,-9,u))+
      apron*(.805+.115*rock)*(1-smooth(.28,2.51,spur+.31*noise+.25*rock));
    const k=1-.296*wheel+.092*noise;
    const f=Math.max(trunk,apron*.96,pad);
    for(let j=0;j<3;j++){
      const t=[169,140,104][j]*(1-grass)+[81,111,54][j]*grass;
      tint[i+j]=Math.round(tint[i+j]+(t*k-tint[i+j])*f);
    }
    return y+(g.sill-y)*pad;
  }
  function grade(T,g,ox,oz){
    const source=g.attributes.position.array,colors=g.attributes.color.array,I=g.index.array;
    const p=Array.from(source),tint=Array.from(colors),idx=[],mid=new Map(),seams=[];
    const key=(i,j)=>Math.min(i,j)*1048576+Math.max(i,j);
    function half(i,j){
      const code=key(i,j);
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
    // Stitch the fine tiles at a change of subdivision. Otherwise an
    // unmatched midpoint is a crack as soon as the hillside is graded.
    function stitch(i,j,k){
      const a=mid.get(key(i,j)),b=mid.get(key(j,k)),c=mid.get(key(k,i));
      if(a){stitch(i,a,k);stitch(a,j,k)}
      else if(b){stitch(j,b,i);stitch(b,k,i)}
      else if(c){stitch(k,c,j);stitch(c,i,j)}
      else idx.push(i,j,k);
    }
    for(let j=0;j<I.length;j+=3){
      const i=3*I[j];
      const dx=p[i]+ox-x,dz=p[i+2]+oz-z;
      const close=dx>-27&&dx<36&&dz>-24&&dz<35;
      if(!close){idx.push(I[j],I[j+1],I[j+2]);continue}
      const fine=dx>-11.4&&dx<16&&dz>-18&&dz<15;
      const offset=idx.length;
      refine(I[j],I[j+1],I[j+2],fine?3:2);
      if(!fine){
        for(let m=offset;m<idx.length;m++)seams.push(idx[m]);
        idx.length=offset;
      }
    }
    for(let j=0;j<seams.length;j+=3)stitch(seams[j],seams[j+1],seams[j+2]);
    for(let j=0;j<p.length;j+=3){
      const X=p[j]+ox,Z=p[j+2]+oz;
      if(X-x>33||X-x< -24||Math.abs(Z-z)>32)continue;
      const [u,v]=local(X,Z);
      const surface=KubachiEstate.grade(u,v,p[j+1]-y);
      KubachiEstate.tintGround(tint,j,u,v);
      p[j+1]=y+approach(u,v,surface,tint,j);
    }
    if(ox===-250){
      // Grass directly over the excavated parts of the stair and well.
      // Append to the ground batch so grass colour, lighting and shadows join.
      for(const [l,t,r,b] of KubachiEstate.turf){
        const nx=Math.ceil((r-l)*3),nz=Math.ceil((b-t)*3),pitch=nx+1;
        for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
          const id=p.length/3,lip=i===0&&l< -4?.21:0;
          const u=l+i*(r-l)/nx-lip,v=t+j*(b-t)/nz;
          const [X,Z]=world(u,v,0);
          p.push(X-ox,y+KubachiEstate.lawn(u,v)-lip*.28,Z-oz);tint.push(74,113,52);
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
    }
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
        // X=-400 crosses the carriageway. Share the same mesh resolution and
        // height function on both sides or a seam becomes a launch ramp.
        grade(T,geometry,ox,oz);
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
    porch:world(-4.25,2.237,-Math.PI/2),terrace:world(9.705,-.945,-1.856),
    beds:world(6.27,5.64,-.58),byre:world(5.5,4.45,-2.75),
    orchard:orchardArrivals[0],well:world(wx+1.67,wz,-Math.PI),gate:world(gx,gz+1.19,-Math.PI/2)
  };
  return {x,y,z,a,layout,points,orchardArrivals,local,world,clear,prepare,registerRoad};
})();
