// Kubachi Hotel. Survey points in the supplied 1053 x 865 overhead view.
// The existing 40 m gable is the datum. Match its centre and roof axis,
// keeping the shipped plaza, entrance, race grid and through-road intact.
window.KubachiResort=(()=>{
  const {cos,sin,PI,hypot,abs,min,max,floor}=Math;
  const scale=hypot(.378,.193),theta=Math.atan2(-.193,.378);
  const world=(u,v)=>[-1571+(u-406)*.378+(v-426)*.193,175-(u-406)*.193+(v-426)*.378];
  const pixel=(x,z)=>[406+(.378*(x+1571)-.193*(z-175))/(scale*scale),426+(.193*(x+1571)+.378*(z-175))/(scale*scale)];
  const sector=(x,z)=>floor((x+2200)/300)+'_'+floor((z+2200)/300);
  const keys=['1_7','1_8','2_7','2_8','3_7','3_8'];
  const parts=[];
  function plot(type,u,v,y,degrees,w,d,pad=2.1){
    const [x,z]=world(u,v),a=theta+degrees*PI/180,c=cos(a),s=sin(a);
    const p=(i,j)=>[x+i*c-j*s,z+i*s+j*c];
    const site={type,u,v,x,z,y,p,w,d,c,s,key:sector(x,z),pad};
    parts.push(site);return site;
  }
  // Facing the common lawns. The three western plots follow the descent.
  // The door is on the uphill side. Set thresholds from the adjoining
  // drive instead of the original hillside, which the road cut away.
  for(const a of [[201,381,108.67,-20],[154,445,101.61,-19],[145,535,93.4,9],
    [677,122,128.15,-7],[721,120,127.43,-4],[767,118,126.5,-1],[811,119,125.38,3],[852,121,124.29,11],
    [835,353,125.1,90],[835,422,125.15,90],[836,468,125.91,90],[838,515,127.35,90],
    [842,564,128.88,89],[845,612,130.44,89],[847,659,131.85,91]])plot('villa',...a,11.8,14.4,1.35);
  const villas=parts.filter(q=>q.type==='villa');
  plot('field',300,138,117.7,20,24,15);
  plot('padel',447,131,123.8,45,20,10);
  plot('club',387,153,120.5,33,23,17);
  const lake=plot('pond',667,277,106.5,0,34,38,1.1);
  const top=117.69;
  // Both flights terminate on the path outside the coping. Geometry and
  // terrain share a single survey, including the flat rest landings.
  function stairway(crest,toe,y,runs){
    const length=hypot(toe[0]-crest[0],toe[1]-crest[1]);
    const dx=(toe[0]-crest[0])/length,dz=(toe[1]-crest[1])/length;
    const point=(t,w,h)=>[crest[0]+dx*t-dz*w,h,crest[1]+dz*t+dx*w];
    const span=length/runs,step=(span-1.19)/16,drop=y-lake.y;
    return {crest,toe,top:y,dx,dz,length,point,runs,span,step,drop};
  }
  const hotelStairs=stairway(world(545,337),world(600,291),top,4);
  const ridgeStairs=stairway([-1547,30.5],[-1512.65,50.55],127.62,7);
  const {crest,toe,dx,dz}=hotelStairs;
  function ease(t){t=max(0,min(1,t));return t*t*(3-2*t)}
  // The original survey cut across the new meadow in two places. Keep
  // dispatch, the minimap and both directions of everyday traffic on the
  // upper forecourt. MayakTrack follows the same drive out of the start grid.
  const approach=[[-1551,21.8],[-1556,43],[-1559,66],[-1559,101],[-1560,110],[-1564,116],[-1570,119]];
  const west=[[-1642.7,114.2],[-1623,119],[-1607,129]];
  function registerRoads(atlas){
    const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
    const edges=path=>path.slice(1).map((q,i)=>[...path[i],...q]);
    const diagonal=atlas.roads.findIndex(q=>same(q,west[0])&&q[2]===-1516.6);
    if(diagonal<0)return;
    atlas.roads.splice(diagonal,2,...edges(west));
    const turn=atlas.roads.findIndex(q=>same(q,approach[0])&&q[2]===-1540);
    if(turn<0)return;
    atlas.roads.splice(turn,4,...edges([...approach,[-1598,119]]));
    const samples=[];
    for(const [x,z,X,Z] of edges(approach)){
      const n=Math.ceil(hypot(X-x,Z-z)/4.8);
      for(let j=0;j<n;j++)samples.push([x+(X-x)*j/n,z+(Z-z)*j/n]);
    }
    for(const line of atlas.routes){
      if(!line.some(([x,z])=>abs(x+1539)<1&&abs(z-95)<6))continue;
      const forward=line[0][1]<100;
      if(!forward)line.reverse();
      const end=line.findIndex(([x,z])=>x<-1570&&z===119);
      if(end>0)line.splice(0,end,...samples,approach.at(-1));
      if(!forward)line.reverse();
    }
  }
  function garden(x,z){
    return x> -1548&&x< -1450&&z>32&&z<115;
  }
  function upperRoad(x,z,y){
    // A continuous crest above the footpath. The former vertical shortcut
    // appeared because grading the bowl also pulled the road into the lake.
    const d=abs(z-(23.75+.044*(x+1507)));
    const reach=26-10*ease((x+1540)/28)*ease((-1454-x)/28);
    const rim=ease((reach-d)/(reach-5))*ease((x+1590)/33)*ease((-1419-x)/37);
    const h=127.65+1.6*ease((x+1551)/88);
    y+=(h-y)*rim;
    const edge=-1551-8*ease((z-22)/44);
    const width=ease((x-edge+15)/9)*ease((-1526-x)/22);
    const w=width*ease((z-5)/15)*ease((128-z)/12);
    return y+(top+(127.65-top)*(1-ease((z-28)/80))-y)*w;
  }
  function stairGrade(stairs,x,z,y){
    const {crest,dx,dz,length,top,drop,span,runs}=stairs;
    const offX=x-crest[0],offZ=z-crest[1],along=offX*dx+offZ*dz,across=abs(offX*dz-offZ*dx);
    if(along<=-6||along>=length+10||across>=12)return y;
    const reach=ease((along+6)/5)*ease((length+10-along)/7)*ease((12-across)/7);
    const t=max(0,min(along,length)),i=floor(t/span);
    const rise=(i+min(1,(t-i*span)/(span-1.19)))/runs;
    const aim=top-drop*rise-.27*ease((length+1-along)/2)*ease((along-.32)/2);
    return y+(aim-y)*reach;
  }
  function valley(x,z,base){
    if(abs(x-lake.x)>76||abs(z-lake.z)>65)return upperRoad(x,z,base);
    // Keep the bases on the level lawn and the ridge landing off the road.
    const radius=min(hypot(x-lake.x,z-lake.z),hypot(x-toe[0],z-toe[1])+18);
    let y=base+(lake.y-base)*ease((58-radius)/29)*ease((116-z)/17)*ease((x+1551)/22);
    y=upperRoad(x,z,y);
    if(z>70)return stairGrade(hotelStairs,x,z,y);
    return y+(stairGrade(ridgeStairs,x,z,y)-y)*ease((z-26)/3);
  }
  const knots=[[620,271],[655,244],[687,231],[701,239],[704,265],[693,305],[681,321],[647,309],[621,289]];
  const shore=[];
  for(let i=0;i<knots.length;i++){
    const a=knots[i],b=knots[(i+1)%knots.length],c=knots[(i+2)%knots.length];
    for(let j=0;j<5;j++){
      const t=j/5;
      shore.push(world(...a.map((e,k)=>.5*(1-t)**2*e+(.5+t-t*t)*b[k]+.5*t*t*c[k])));
    }
  }
  function inPond(x,z){
    if(abs(x-lake.x)>21||abs(z-lake.z)>21)return false;
    const u=(x-lake.x)*lake.c+(z-lake.z)*lake.s,v=(z-lake.z)*lake.c-(x-lake.x)*lake.s;
    if(u>=12.28&&u<=22&&v>=-10.68&&v<=-7.34)return false;
    let inside=false;
    for(let j=0,k=shore.length-1;j<shore.length;k=j++){
      const [a,b]=shore[j],[c,d]=shore[k];
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  const tower=plot('bath',923,785,132.6,-45,27,9,2.4);
  plot('keep',923-12.2/.6,785-12.2/.6,132.6,-45,19,21,1.25);
  plot('reception',163,307,111.1,5,12,8);
  plot('reception',209,310,112.3,5,12,8);
  // These uses are inferred from the hotel description. Leave space clear
  // around the race line, south-east of the low ancillary building.
  plot('annex',429,271,118.4,27,29,8);
  plot('terrace',406,426,117.69,27,0,0,0);
  plot('parking',150,208,112.3,0,34,34,0);
  const greens=[[296,98,115.9],[341,85,118.3],[385,99,121],[405,72,122.2],[447,78,123.9],[463,104,124.4],[490,89,125],[498,135,125.4]];
  for(const [u,v,y] of greens)plot('golf',u,v,y,(u*3)%120-60,9,5.3,1.25);
  const lanes=[
    [14, [64,244],[99,259],[175,265],[206,272],[216,117],[234,83],[344,38],[509,47],[785,45],[864,50],[904,69],[915,112],[913,229],[921,344],[889,494],[902,686],[924,742],[953,773]],
    [13,[903,75],[941,48],[1002,46]],
    [12,[115,546],[109,464],[119,344],[122,304],[144,280],[206,272],[286,289],[341,308],[383,326],[413,345],[493,340]],
    [10,[347,37],[239,34],[154,28],[116,51],[54,158],[26,182]],
    [10,[578,47],[580,96],[657,98],[866,92],[913,111]],
    [7,[914,340],[885,342],[878,426],[880,645],[898,666]],
    [5,[195,280],[241,241],[331,201],[368,180],[411,186],[480,156],[535,101],[586,96]],
    [5,[325,302],[341,214],[365,183],[332,154],[346,107],[361,91],[364,54],[426,51],[504,77],[527,100]],
    [5,[217,118],[275,84],[365,55],[445,137],[477,164]],
    [4,[258,150],[275,101],[344,124],[337,158],[366,185],[424,181],[469,155],[510,110],[476,71],[431,91],[382,118],[344,124]],
    [5,[322,310],[279,324],[209,344],[168,361],[115,401]],
    [5,[122,422],[147,418],[162,427]], [5,[111,474],[155,479],[147,518]],
    [5,[466,392],[493,368],[527,351],[545,337]],
    [4,[594,152],[632,96]],
    [5,[899,697],[875,722],[899,776],[928,797]],
    [4,[223,279],[224,352]], [4,[677,160],[676,137]],[4,[723,161],[722,154],[721,142]],
    [4,[767,163],[767,136]],[4,[811,209],[811,141]],[4,[845,265],[853,142]]
  ];
  const drives=villas.filter(p=>p.u>825&&p.v>290);
  for(const p of drives)lanes.push([4,[p.u+15,p.v],[881,p.v]]);
  lanes.push([12,...approach.map(q=>pixel(...q)),pixel(-1598,119),pixel(-1607,129)],
    [12,...west.map(q=>pixel(...q))]);
  const asphalt=lanes.filter(([width])=>width>=8);
  const paved=lanes.filter(([width])=>width<8);
  // Control heights follow the same quadratic curves as paint(). Smooth the
  // crossfall across both tyre tracks and blend back into the hillside.
  const grades=[
    [110,111.4,113,113.8,114.7,115.2,119,125,126,122,121,122,126,126,127,132.6,132.6,132.6],
    [121.4,117.7,111.6],[91.6,99,108.5,110.5,112,113.8,115.8,117.6,top,top,top],
    [119,113.4,108,105.8,105.4,105],[125.6,126.6,129,124,122],
    // Brick promenades and links to the lodge entrances. Each height
    // corresponds to a control point of the same curve as the path texture.
    [126,125.45,124.78,131.5,131.98],
    [113.55,115.76,119.35,120.5,121.6,124.6,126.4,127.55],
    [117.02,119.09,120.25,118.6,119.05,119.37,119.8,121.95,125,126.15],
    [114.77,116.5,119.8,123.8,124.6],
    [116.18,116.83,118.8,118.82,120.3,122.25,124.54,126,124.28,122.84,120.51,118.8],
    [117.06,114.56,109.64,107.17,104.12],
    [102.35,101.75,101.4],[98,96.06,93.4],[top,top,top,top],
    [127.65,128.02],[132.53,132.6,132.6,132.6],[114.18,110.88],
    [128.15,128.15],[128,128,127.43],[128.8,126.5],[129.23,125.38],[128.7,124.29],
    ...drives.map(q=>[q.y,q.y])
  ];
  // Limit subdivision and lot checks to the occupied neighbourhoods.
  const grid=new Map(),lots=new Map(),empty=[];
  const cell=(x,z)=>floor(x/16)*512+floor(z/16);
  for(const q of villas){
    for(let i=floor((q.x-18)/16);i<=floor((q.x+18)/16);i++)
    for(let j=floor((q.z-18)/16);j<=floor((q.z+18)/16);j++){
      const id=i*512+j;
      if(!lots.has(id))lots.set(id,[]);
      lots.get(id).push(q);
    }
  }
  function profile(points,width,asphalt=true){
    let a=points[0];
    for(let i=1;i<points.length;i++){
      const b=points[i],next=points[i+1]||b;
      const c=b.map((v,k)=>(v+next[k])*.5);
      const n=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])+hypot(c[0]-b[0],c[1]-b[1]));
      let prev=a;
      for(let j=1;j<=n;j++){
        const t=j/n,q=b.map((v,k)=>a[k]*(1-t)**2+v*2*t*(1-t)+c[k]*t*t);
        const [x,z,y]=prev,u=q[0]-x,v=q[1]-z,len=hypot(u,v);
        const seg={x:x+u/2,z:z+v/2,y:(y+q[2])/2,u:u/len,v:v/len,r:(q[2]-y)/len,len,width,asphalt};
        for(let l=floor((x-19)/16);l<=floor((x+19)/16);l++)
        for(let k=floor((z-19)/16);k<=floor((z+19)/16);k++){
          const id=l*512+k;
          if(!grid.has(id))grid.set(id,[]);
          grid.get(id).push(seg);
        }
        prev=q;
      }
      a=c;
    }
  }
  grades.forEach((ys,i)=>profile(ys.map((y,j)=>[...world(...lanes[i][j+1]),y]),lanes[i][0]*scale/2+2.35,lanes[i][0]>=8));
  profile([[-1719.5,133.7,111.5],[-1688,125.7,114],[-1672,121.6,116.8],[-1642.7,114.2,118.6],[-1623,119,118],[-1607,129,top]],5);
  profile([[-1607,129,top],[-1598,119,top],[-1570,119,top]],5);
  function level(x,z,h){
    const list=grid.get(cell(x,z));
    if(!list)return h;
    let total=0,weight=0,path=0,walk=0,foot=0,rim=-3.3;
    for(const q of list){
      const dx=x-q.x,dz=z-q.z,d2=dx*dx+dz*dz;
      if(d2>=16*16)continue;
      // Smooth the tangent planes, not clamped endpoints. On a straight
      // ascent every sample predicts exactly the same road height.
      const along=dx*q.u+dz*q.v,side=dx*q.v-dz*q.u;
      const k=q.len*Math.exp(-along*along/47-side*side/24)*(1-d2/256)**2;
      const y=q.y+along*q.r,edge=q.width+7-Math.sqrt(d2);
      if(q.asphalt){rim=max(rim,edge);total+=y*k;weight+=k}
      else{foot=max(foot,edge);path+=y*k;walk+=k}
    }
    let influence=ease(rim/7);
    if(walk&&foot){
      foot=ease(foot/7);
      h+=(path/walk-h)*foot;
      // Ease into the verge before a crossing instead of following the
      // abrupt boundary of the road cut across a narrow walking path.
      influence+=foot*(ease((rim+3.3)/10.3)-influence);
    }
    return weight?h+(total/weight-h)*influence:h;
  }
  // The exported hillside has triangles up to 7 m across. Split long edges
  // only near the drive, before grading and indexing the shared tyre mesh.
  function refine(geo,ox,oz){
    const {position:p,color:c,normal}=geo.attributes;
    const pos=Array.from(p.array),colors=Array.from(c.array),edges=new Map();
    function midpoint(a,b){
      const i=3*a,j=3*b;
      const span=(pos[i]-pos[j])**2+(pos[i+2]-pos[j+2])**2;
      if(span<=.95)return -1;
      const x=(pos[i]+pos[j])/2+ox,z=(pos[i+2]+pos[j+2])/2+oz,id=cell(x,z);
      const near=lots.get(id),paths=span>4.51&&grid.get(id);
      if(!near&&!paths)return -1;
      const key=min(a,b)*1048576+max(a,b);
      if(edges.has(key))return edges.get(key);
      const road=paths&&paths.some(q=>(q.x-x)**2+(q.z-z)**2<100)||
        near?.some(q=>dist(q,x,z)<(span>4.51?8:3.05));
      const m=road?pos.length/3:-1;
      if(road)for(let k=0;k<3;k++){
        pos.push((pos[i+k]+pos[j+k])/2);colors.push((colors[i+k]+colors[j+k]+1)>>1);
      }
      edges.set(key,m);return m;
    }
    // Split all edges of a generation together, including the two-edge
    // case at the border. Every adjacent triangle sees the same midpoints.
    let out=geo.index.array;
    for(let pass=0;pass<3;pass++){
      const idx=out,count=pos.length;
      out=[];
      for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],c=idx[i+2];
        const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);
        if(ab>=0&&bc>=0&&ca>=0)out.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
        else if(ab>=0&&bc>=0)out.push(ab,b,bc,a,ab,bc,a,bc,c);
        else if(bc>=0&&ca>=0)out.push(bc,c,ca,b,bc,ca,b,ca,a);
        else if(ca>=0&&ab>=0)out.push(ca,a,ab,c,ca,ab,c,ab,b);
        else if(ab>=0)out.push(a,ab,c,ab,b,c);
        else if(bc>=0)out.push(b,bc,a,bc,c,a);
        else if(ca>=0)out.push(c,ca,b,ca,a,b);
        else out.push(a,b,c);
      }
      if(pos.length===count)break;
    }
    if(pos.length===p.array.length)return;
    for(const [name,attr,values] of [['position',p,pos],['color',c,colors],['normal',normal,pos.length]])
      geo.setAttribute(name,new attr.constructor(new attr.array.constructor(values),3,attr.normalized));
    geo.setIndex(out);
  }
  // Index plant exclusion by 2.1 m cells, never scan paths per grass blade.
  const pathCells=new Set();
  for(const [width,...pts] of lanes)for(let k=1;k<pts.length;k++){
    const [x,y]=pts[k-1],dx=pts[k][0]-x,dy=pts[k][1]-y,n=Math.ceil(hypot(dx,dy)/2);
    for(let i=0;i<=n;i++){
      const u=x+dx*i/n,v=y+dy*i/n,r=width*.5+1;
      for(let j=floor((u-r)/5);j<=floor((u+r)/5);j++)
        for(let l=floor((v-r)/5);l<=floor((v+r)/5);l++)pathCells.add(j*512+l);
    }
  }
  const dist=(q,x,z)=>{
    const a=x-q.x,b=z-q.z;
    return max(abs(q.c*a+q.s*b)-q.w/2,abs(q.c*b-q.s*a)-q.d/2);
  };
  // Two viewing spots on solid ground, at the near bank and on the little pier.
  const shores=[[-20.7,3,-13,2.98],[15.9,-9,10,-7]].map(([x,z,u,v])=>[...lake.p(x,z),...lake.p(u,v)]);
  function fishView(x,z){
    if(abs(x-lake.x)>30||abs(z-lake.z)>30)return null;
    return shores.find(([u,v])=>hypot(x-u,z-v)<6.5);
  }
  function clear(x,z){
    if(x< -1780||x> -1260||z< -89||z>299)return false;
    const [u,v]=pixel(x,z);
    if(hypot(x-lake.x,z-lake.z)<54||abs(x-crest[0])<21&&z>79&&z<116||
       abs(x-ridgeStairs.crest[0])<13&&z>24&&z<40)return true;
    return pathCells.has(floor(u/5)*512+floor(v/5))||parts.some(q=>abs(q.x-x)<31&&abs(q.z-z)<31&&dist(q,x,z)<2.2);
  }
  function grade(geo,ox,oz,key){
    if(!keys.includes(key))return;
    refine(geo,ox,oz);
    const p=geo.attributes.position,c=geo.attributes.color;
    const sites=parts.filter(q=>q.type!=='terrace'&&q.type!=='parking'&&abs(q.x-ox)<190&&abs(q.z-oz)<190);
    for(let i=0;i<p.count;i++){
      const x=ox+p.getX(i),z=oz+p.getZ(i);
      if(x> -1601&&x< -1536&&z>115&&z<197)continue;
      let blend=0,target=0;
      for(const q of sites){
        if(abs(x-q.x)>30||abs(z-q.z)>30)continue;
        const t=min(1,1-(dist(q,x,z)-q.pad)/(q.type==='golf'?3:7));
        if(t>blend){target=q.y;blend=t}
      }
      const base=p.getY(i);
      const h=level(x,z,base+(target-base)*ease(blend));
      let y=valley(x,z,h);
      // Keep the landing flush with the far edge of the pavers.
      if(abs(x-crest[0])<7&&abs(z-crest[1])<7){
        const along=(x-crest[0])*dx+(z-crest[1])*dz;
        y+=(top-y)*ease((2-along)/2)*ease((7-hypot(x-crest[0],z-crest[1]))/3);
      }
      // Terrace the very edge of each plot, especially the western plots
      // between the switchbacks. Keep the centre of the asphalt untouched.
      for(const q of lots.get(cell(x,z))||empty){
        const side=abs(q.c*(x-q.x)+q.s*(z-q.z))-q.w/2;
        const front=q.c*(z-q.z)-q.s*(x-q.x);
        const d=max(side,abs(front)-q.d/2);
        if(d>=5)continue;
        // Front gardens on the downhill side need a level apron, while
        // thresholds must follow the adjoining pavement on the uphill side.
        const patio=ease((front+4)/4);
        const reach=q.v<150?.85:3.5;
        const k=ease((reach-d)/reach);
        const terrace=ease((3.45-d)/1.69);
        const cut=y-q.y;
        const slope=q.v<150?.36:.12;
        y+=(1-patio)*(max(-.65,min(.12,cut))-cut)*k+
          patio*(max(-slope,min(slope,cut))-cut)*terrace;
      }
      p.setY(i,y);
      // Remove the old gravel stripe under the grass, including its diagonal approach.
      if(c&&(garden(x,z)||x> -1638&&x< -1547&&abs(z-114.2+(x+1642.7)*.55)<6))
        c.array.set([96,121,69],3*i);
    }
    // The survey stores signed, normalized byte normals. Summing raw
    // triangle normals into that attribute overflows on the coarser cells.
    geo.computeBoundingSphere();
  }
  // Paint just the paving onto a second pass of the actual terrain triangles.
  // This retains the irregular crest of each drive without floating road slabs.
  let paving,signage;
  function paint(T){
    const c=document.createElement('canvas');c.width=c.height=2048;
    const g=c.getContext('2d');g.scale(2,2);
    g.lineJoin=g.lineCap='round';
    const line=(list,w,col)=>{
      g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.moveTo(...list[0]);
      for(let j=1;j<list.length-1;j++){
        const [u,v]=list[j],[s,t]=list[j+1];g.quadraticCurveTo(u,v,(s+u)/2,(t+v)/2);
      }
      g.lineTo(...list[list.length-1]);g.stroke();
    };
    // Narrow gravel walk from the foot of the stairs, following the actual waterline.
    const rim=shore.map(([x,z])=>pixel(lake.x+1.23*(x-lake.x),lake.z+1.23*(z-lake.z)));
    line([...rim,rim[0],rim[1]],3.2,'#ac9f85');
    line([[600,291],[607,288],rim.at(-2)],3.2,'#ac9f85');
    line([pixel(...ridgeStairs.toe),pixel(-1510.94,51.86)],3.2,'#ac9f85');
    line([pixel(...ridgeStairs.crest),pixel(-1551,28.2),pixel(-1552.4,28)],5,'#b1aa9b');
    for(const [w,...pts] of lanes)line(pts,w+2,'#d3c7b1');
    for(const [w,...pts] of lanes)if(w<8)line(pts,w,'#b1aa9b');
    for(const [w,...pts] of asphalt)line(pts,w,'#57565a');
    for(const p of parts){
      if(p.type!=='villa'&&p.type!=='parking')continue;
      g.save();g.translate(p.u,p.v);g.rotate(Math.atan2(p.s,p.c)-theta);
      const car=p.type==='parking';
      g.fillStyle=car?'#777270':'#c8bda8';
      const w=car?42:16.5,d=car?42:20;
      g.fillRect(-w,-d,2*w,2*d);
      if(car){
        for(const x of [-39,-6,25])for(let i=-38;i<=38;i+=6)g.fillStyle='#efe4cf',g.fillRect(x,i,13,.44);
      }else{
        g.fillStyle='#716c65';g.fillRect(-16,-19,1.3,38);g.fillRect(14.7,-19,1.3,38);
      }
      g.restore();
    }
    for(const q of parts)if(['field','padel','club','golf'].includes(q.type)){
      g.save();g.translate(q.u,q.v);g.rotate(Math.atan2(q.s,q.c)-theta);
      g.clearRect(-q.w/scale/2,-q.d/scale/2,q.w/scale,q.d/scale);g.restore();
    }
    const tex=new T.CanvasTexture(c);tex.flipY=false;tex.anisotropy=4;
    const mat=new T.MeshLambertMaterial({map:tex,alphaTest:.4,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide});
    mat.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p=vUv*1024.;
        vec3 h=fract(floor(p.xyx*19.)*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        float grain=(fract((h.x+h.y)*h.z)-.5)*(1.-smoothstep(.025,.16,length(fwidth(p))));
        vec2 cell=p*vec2(.86,1.71);
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 edge=min(fract(cell),1.-fract(cell));
        float joint=(1.-smoothstep(.007,.065,min(edge.x,edge.y)))*(1.-smoothstep(.035,.46,fwidth(cell.y)));
        diffuseColor.rgb*=.86+.16*grain+.016*sin(p.x*.32+cos(p.y*.28))-.23*joint*step(.49,diffuseColor.r);
      `).replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.74*(1.-exp(-.00087*vFogDepth)));
        #endif`);
    };
    return mat;
  }
  function pave(T,g,soil,key){
    if(!keys.includes(key))return;
    const geo=g.children.find(o=>o.material===soil)?.geometry;if(!geo)return;
    const p=geo.attributes.position,uv=new Float32Array(p.count*2),idx=geo.index.array,I=[];
    for(let i=0;i<p.count;i++){
      const [u,v]=pixel(p.getX(i)+g.position.x,p.getZ(i)+g.position.z);
      uv[2*i]=u/1024;uv[2*i+1]=v/1024;
    }
    for(let j=0;j<idx.length;j+=3){
      const i=idx[j]*2,u=uv[i],v=uv[i+1];
      if(u>0&&u<1&&v>0&&v<.87)I.push(idx[j],idx[j+1],idx[j+2]);
    }
    if(!I.length)return;
    const road=new T.BufferGeometry();
    road.setAttribute('position',p);road.setAttribute('normal',geo.attributes.normal);
    road.setAttribute('uv',new T.BufferAttribute(uv,2));road.setIndex(I);
    const mesh=new T.Mesh(road,paving??=paint(T));mesh.userData.visualOnly=true;
    mesh.name='Kubachi Hotel · аллеи';mesh.receiveShadow=true;g.add(mesh);
    const club=parts.find(p=>p.type==='club');
    if(key===club.key){
      if(!signage){
        const c=document.createElement('canvas');c.width=1024;c.height=256;
        const ctx=c.getContext('2d');ctx.textAlign='center';ctx.fillStyle='#203244';
        ctx.font='bold 54px Arial';ctx.fillText('K U B A C H I',512,70);
        ctx.font='italic 117px Georgia';ctx.fillText('Sport     Club',512,205);
        ctx.beginPath();ctx.arc(513,165,47,0,PI*2);ctx.lineWidth=4;ctx.strokeStyle='#203244';ctx.stroke();
        ctx.beginPath();ctx.moveTo(476,177);ctx.lineTo(503,140);ctx.lineTo(522,165);ctx.lineTo(537,149);ctx.lineTo(550,177);ctx.stroke();
        signage=new T.MeshLambertMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide,alphaTest:.29});
      }
      for(const sign of [-1,1]){
        const [x,z]=club.p(11.53*sign,0);
        const board=new T.Mesh(new T.PlaneGeometry(10.2,2.55),signage);
        board.position.set(x-g.position.x,club.y+3.1,z-g.position.z);
        board.rotation.y=sign*PI/2-Math.atan2(club.s,club.c);
        board.userData.visualOnly=true;g.add(board);
      }
    }
  }

  function build(key,far,{face,polygon,stick,shade,mix,rise}){
    if(!keys.includes(key))return;
    const steel=0x26262a,white=0xe5ddd1,stone=0xb9a892,bronze=0x684831;
    for(const q of parts){
      if(q.key!==key)continue;
      const {p,w,d,y,type}=q;
      const at=(x,h,z)=>{const [X,Z]=p(x,z);return [X,y+h,Z]};
      const run=(a,b,t,col,id=10,h=t)=>stick(at(...a),at(...b),t,col,id,h);
      const path=(x,z,W,D)=>[p(x,z),p(x,z+D),p(x+W,z+D),p(x+W,z)];
      function quad(x,z,W,D,h,col,id=10){
        polygon(id,col,[at(x,h,z),at(x,h,z+D),at(x+W,h,z+D),at(x+W,h,z)],null,true);
      }
      const walls=(x,z,W,D,b,h,col,id=0)=>{
        const list=path(x,z,W,D);
        return list.map((a,j)=>{
          const f=face(a,list[(j+1)%4]);
          f.panel(f.L/2,y+b,f.L,h-b,0,shade(col,[.9,1,.95,.89][j]),id);return f;
        });
      };
      const box=(x,z,W,D,b,h,col,id=0,cap=col)=>{
        const f=walls(x,z,W,D,b,h,col,id);quad(x,z,W,D,h,cap,id);return f;
      };
      const strip=(f,s,b,W,H,col,o=.046,id=10)=>f.panel(s,y+b,W,H,o,col,id);
      function pane(f,s,b,W,H,n=2){
        strip(f,s,b,W,H,steel,.052,0);
        if(far)return;
        strip(f,s,b+.093,W-.184,H-.18,0xadc2c9,.098,15);
        for(let j=1;j<n;j++)strip(f,s+(j/n-.5)*W,b,.069,H,steel,.13);
        f.ledge(s,y+b-.014,W+.07,.064,.186,0x4c4942);
      }
      function light(f,s,b){
        if(far)return;
        f.ledge(s,y+b,.137,.29,.136,steel);
        for(const side of [-1,1])strip(f,s,b+side*.151-.032,.127,.065,0xffe0a1,.147,12);
        // Grazing light in both directions. The shader follows village dusk.
        for(let j=0;j<2;j++)strip(f,s,b-.85+j*.985,.55,.72,0xffe0a1,.022,17);
      }
      const ring=(x,z,r,h,c,id=10,count=20)=>{
        const a=i=>at(x+cos(i*2*PI/count)*r,h,z+sin(i*2*PI/count)*r);
        for(let j=0;j<count;j++)polygon(id,c,[at(x,h,z),a(j),a(j+1)],null,true);
      };
      function drum(x,z,r,b,h,col,top,id=0,n=20){
        for(let i=0;i<n;i++){
          const a=j=>p(x+r*cos(2*PI*j/n),z-r*sin(2*PI*j/n));
          const f=face(a(i),a(i+1));
          f.panel(f.L/2,y+b,f.L,h-b,0,col,id);
        }
        ring(x,z,r,h,top,id,n);
      }
      function roof(W,D,h,H,col){
        const peak=(j,k)=>at(j*W/2,h+H,0);
        for(const j of [-1,1]){
          polygon(5,col,[at(-W/2,h,j*D/2),at(W/2,h,j*D/2),peak(1),peak(-1)],null,true);
          polygon(0,white,[at(j*W/2,h,-D/2),at(j*W/2,h,D/2),peak(j)]);
          run([-W/2,h,j*D/2],[W/2,h,j*D/2],.155,steel,10,.23);
        }
      }
      if(type==='villa'){
        const half=w*.5,edge=d*.5;
        box(-half,-edge,w,d,-2.1,.145,0x95836f,3,stone);
        for(let k=0;k<2;k++){
          const b=.145+k*3.35,D=d-(k?3.16:0),h=b+3.35;
          const [left,f,right,back]=walls(-half,-edge,w,D,b,h,0xd7c9b0);
          box(-half-.064,-edge-.068,w+.128,D+.128,h-.113,h+.075,0xe4ddca,0,0xafa38f);
          for(const j of [-1,1])pane(f,w/2+j*2.85,b+.135,3.8,2.57,2);
          for(const s of [.51,half,w-.51])light(f,s,b+1.52);
          for(const f of [left,right]){
            pane(f,D*.47,b+.91,2.26,1.53);
            if(!k)pane(f,f===right?2.45:D-2.45,b+.125,1.33,2.53,1);
          }
          pane(back,2.73,b+1.26,1.86,1.08);pane(back,w-2.66,b+.82,2.23,1.59);
          if(!k){
            strip(back,half,.15,1.67,2.62,bronze,.09,0);light(back,half+1.11,1.83);
            strip(back,half-.67,1,.047,.61,white,.138);
            for(const s of [0,w]){
              run([s-half,3.55,edge],[s-half,4.52,edge],.068,steel);
              run([s-half,4.52,edge],[s-half,4.52,edge-3.24],.057,steel);
              run([s-half,3.69,edge],[s-half,3.69,edge-3.24],.063,steel);
            }
            strip(f,half,3.64,w,.84,0x687d80,.033,0);
            for(let j=0;j<=6;j++)strip(f,w*j/6,3.56,.04,.981,steel,.075);
            f.ledge(half,y+4.519,w,.062,.1,steel);
          }
        }
        // Raised white coping around a recessed roof, two separate terrace suites.
        walls(-half,-edge,w,d-3.16,6.88,7.23,0xded6c4);
        for(const j of [-1,1]){
          run([j*half,7.22,-edge],[j*half,7.22,edge-3.16],.24,white,0,.07);
          if(!far){
            box(2.84*j-.54,edge-1.92,1.08,.73,3.59,3.72,bronze,10);
            for(const side of [-1,1])box(2.84*j+side-.26,edge-1.86,.52,.56,3.59,4.059,0x846444,10);
          }
        }
        for(const z of [-edge,edge-3.16])run([-half,7.22,z],[half,7.22,z],.26,white,0,.07);
      }
      if(type==='field'||type==='padel'){
        const small=type==='padel',W=w*.5,D=d*.5,H=small?3.6:5.6;
        box(-W-.45,-D-.46,w+.9,d+.92,-.55,.046,0x927c62,0,small?0xb43c22:0x274938);
        const line=(x,z,X,Z,c=white,t=.078,h=.066)=>{
          const dx=X-x,dz=Z-z,r=t*.5/(hypot(dx,dz)||1),a=dz*r,b=dx*r;
          polygon(10,c,[at(x+a,h,z-b),at(X+a,h,Z-b),at(X-a,h,Z+b),at(x-a,h,z+b)],null,true);
        };
        function loop(x,z,r,c,start=0,end=2*PI){
          for(let j=0;j<28;j++){
            const a=start+(end-start)*j/28,b=start+(end-start)*(j+1)/28;
            line(x+r*cos(a),z+r*sin(a),x+r*cos(b),z+r*sin(b),c);
          }
        }
        // Open gates beside the centre line. A cut-out grid shares one draw call.
        function net(a,b,h,solid=true){
          const f=face(p(...a),p(...b)),n=Math.ceil(f.L/2.63);
          if(!far){
            if(solid)polygon(8,steel,[f.at(0,y+.04),f.at(f.L,y+.04),f.at(f.L,y+h),f.at(0,y+h)]);
          }
          for(let j=0;j<=n;j++)stick(f.at(f.L*j/n,y+.04),f.at(f.L*j/n,y+h),.081,steel,0);
          for(const k of [.1,h*.49,h])stick(f.at(0,y+k),f.at(f.L,y+k),.052,steel,10);
        }
        for(const j of [-1,1]){
          line(j*W,-D,j*W,D);line(-W,j*D,W,j*D);
          net([j*(W+.21),-D-.21],[j*(W+.21),D+.21],H);
          for(const i of [-1,1]){
            net([.87*i,j*(D+.21)],[(W+.21)*i,j*(D+.21)],H);
            const x=i*(W-2.6),z=j*(D+.33);
            run([x,0,z],[x,H+1.26,z],.126,steel,0);
            run([x,H+1.25,z],[x,H+1.25,z-j*.62],.106,steel);
            run([x-.45,H+1.17,z-j*.63],[x+.45,H+1.17,z-j*.63],.43,steel,10,.12);
            run([x-.41,H+1.09,z-j*.63],[x+.41,H+1.09,z-j*.63],.37,0xffe0a1,12,.06);
          }
          if(small)line(j*6.95,-D,j*6.95,D);
          else{
            line(j*(W-3.1),-4,j*(W-3.1),4);
            for(const i of [-1,1]){
              line(j*W,i*4,j*(W-3.1),i*4);
              run([j*W,.07,i*1.52],[j*W,2.1,i*1.52],.093,white,0);
            }
            run([j*W,2.1,-1.52],[j*W,2.1,1.52],.104,white,0);
            run([j*(W-.53),3.12,-.91],[j*(W-.53),3.12,.91],.082,white,10,1.06);
            run([j*(W-.6),2.88,0],[j*(W-1.08),2.88,0],.49,0xa54221,10,.058);
            loop(j*W,0,5.63,0xe3b041,PI/2*j,PI/2*j+PI);
          }
        }
        if(small){line(-7,0,7,0);net([0,-D],[0,D],.91);run([0,.963,-D],[0,.963,D],.06,white)}
        else{line(0,-D,0,D);loop(0,0,2.44,white)}
      }
      if(type==='club'){
        // Linked white fabric arches with a smaller side hall.
        function arch(offset,L,r,H){
          const steps=far?10:28;
          const pt=(s,k)=>at(s*L/2,.32+H*sin(PI*k/steps),offset+r*cos(PI*k/steps));
          for(let j=0;j<steps;j++){
            const col=j%3===0?0xd4d8d6:0xe9ebe5;
            polygon(0,col,[pt(-1,j),pt(-1,j+1),pt(1,j+1),pt(1,j)],null,true);
            for(const s of [-1,1]){
              polygon(0,0xd3dadb,[pt(s,j),pt(s,j+1),at(s*L/2,.31,offset)]);
              stick(pt(s,j),pt(s,j+1),.115,0x9ca6a8);
            }
          }
          walls(-L/2,offset-r,L,r*2,-.77,.33,0x878a88);
        }
        arch(-4.2,17,5.6,4.9);arch(2.1,23,7.14,6.12);
        for(const j of [-1,1]){
          const f=face(p(11.5*j,4.52*j+2.1),p(11.5*j,-4.52*j+2.1));
          strip(f,4.52,.23,9.04,.144,0x4e636f);
        }
      }
      if(type==='golf'){
        const N=28;
        const arc=(j,t)=>{
          const a=j*PI*2/N,r=1+.09*sin(a*3+q.u)+.12*cos(a*2+q.v);
          return at(cos(a)*r*(4.59-t),t?.059:.074,sin(a)*r*(2.27-t));
        };
        for(let l=0;l<2;l++)for(let j=0;j<N;j++){
          const a=arc(j,l*.36),b=arc(j+1,l*.36);
          if(!l)polygon(0,0x3c6830,[at(0,.077,0),a,b],null,true);
          else polygon(10,0x78984c,[a,b,arc(j+1,0),arc(j,0)],null,true);
        }
        ring(2.52,0,.129,.091,steel);
        run([2.52,.064,0],[2.52,1.52,0],.035,steel);
        for(let i=0;i<4;i++)for(let j=0;j<3;j++){
          const f=(i,j)=>at(2.52+.126*i,1.54-.118*j-.02*i,.063*sin(i*1.46));
          polygon(10,(i+j)%2?white:0xb12c22,[f(i,j),f(i+1,j),f(i+1,j+1),f(i,j+1)]);
        }
        quad(-3.97,-.74,1.59,1.3,.085,0x758542);
      }
      if(type==='pond'){
        // Rounded triangular basin, with a lowered reflecting surface, a lip
        // following its entire shoreline and an open view from the deck.
        function lamp(pt){
          const v=h=>[pt[0],pt[1]+h,pt[2]];
          stick(v(-.82),v(.72),.123,steel);
          stick(v(.72),v(.91),.148,0xffdf8a,27);
          stick(v(.91),v(.95),.157,steel);
          const flat=(u,w)=>[pt[0]+u,pt[1]+.017,pt[2]+w];
          polygon(17,white,[flat(-1.72,-1.72),flat(-1.72,1.72),flat(1.72,1.72),flat(1.72,-1.72)],null,true);
          for(let j=0;j<2;j++){
            const s=(d,h)=>[pt[0]+(j?0:d),pt[1]+h,pt[2]+(j?d:0)];
            polygon(17,white,[s(-.74,-.23),s(.74,-.23),s(.74,1.86),s(-.74,1.86)]);
          }
        }
        for(const {point,length,span,runs,step,top,drop} of [hotelStairs,ridgeStairs]){
          const runDrop=drop/runs;
          // Carry the landing back over the rounded break in the hillside.
          // Otherwise the first step can sit above the walker's step limit.
          stick(point(-1.65,0,top-.245),point(.003,0,top-.245),3.08,0xb3a08a,0,.594);
          for(const d of [-1,1]){
            for(const h of [.19,.94])stick(point(-1.46,d*1.49,top+h),point(0,d*1.49,top+h),.049,steel);
            stick(point(-1.46,d*1.49,top),point(-1.46,d*1.49,top+.94),.046,steel);
          }
          // The solid treads are used by the regular walking solver.
          for(let i=0;i<runs;i++){
            for(let j=0;j<=16;j++){
              const a=i*span+j*step,b=a+(j===16?1.19:step),h=top-runDrop*(i+j/16)+.052;
              stick(point(a,0,h-.41),point(b+.007,0,h-.41),3.08,j%2?0x98887b:0xb3a08a,0,.82);
              stick(point(b-.041,-1.51,h+.006),point(b-.041,1.51,h+.006),.074,0xe1cbb0,10,.015);
              if(j%4===0)stick(point(b,-1.25,h-.063),point(b,1.25,h-.063),.031,0xffdc91,27,.043);
              if(j===0||j===8)lamp(point(a,1.65,h));
            }
            for(const d of [-1,1]){
              const start=i*span,end=(i+1)*span-1.19,y0=top-runDrop*i,y1=y0-runDrop;
              for(const h of [.19,.94]){
                stick(point(start,d*1.49,y0+h),point(end,d*1.49,y1+h),.049,steel);
                stick(point(end,d*1.49,y1+h),point(end+1.19,d*1.49,y1+h),.049,steel);
              }
              for(let k=0;k<=4;k++){
                const t=start+4*k*step,h=y0-runDrop*k/4;
                stick(point(t,d*1.49,h),point(t,d*1.49,h+.94),.046,steel);
              }
            }
          }
          lamp(point(length+.21,1.67,y));
        }
        for(let i=0;i<=4;i++){
          const [x,z]=world(596+4.2*i,286-7*i);
          lamp([x,y,z]);
        }
        // Benches overlook the shoal, leaving the observation path open.
        for(const k of [-1,1]){
          const z=k*2.88+3.24;
          for(const h of [-.95,.95])run([-22.65,-.23,z+h],[-22.65,.47,z+h],.106,steel);
          for(let j=0;j<4;j++){
            run([-22.89+j*.153,.49,z-1.38],[-22.89+j*.153,.49,z+1.38],.143,0x90562f,0,.064);
            run([-22.93-j*.02,.59+j*.107,z-1.38],[-22.93-j*.02,.59+j*.107,z+1.38],.055,0x90562f,10,.09);
          }
          for(const h of [-1.13,1.13])run([-22.89,.47,z+h],[-22.99,.97,z+h],.044,steel);
        }
        const mid=at(0,.108,0);
        const corner=(j,s,h)=>{const [x,z]=shore[j%shore.length];return [q.x+(x-q.x)*s,y+h,q.z+(z-q.z)*s]};
        for(let j=0;j<shore.length;j++){
          const a=corner(j,1,.1),b=corner(j+1,1,.1);
          polygon(far?0:9,0x254652,[mid,a,b],null,true);
          polygon(0,stone,[a,b,corner(j+1,1,.24),corner(j,1,.24)]);
          polygon(0,0xe2cbae,[corner(j,1,.24),corner(j+1,1,.24),corner(j+1,1.092,.24),corner(j,1.092,.24)],null,true);
          polygon(0,0x897865,[corner(j,1.092,.24),corner(j+1,1.092,.24),corner(j+1,1.092,-2),corner(j,1.092,-2)]);
          if(j%5===0)lamp(corner(j,1.071,.24));
          polygon(10,0xc6af90,[corner(j,1.09,.063),corner(j+1,1.09,.063),corner(j+1,1.22,.063),corner(j,1.22,.063)],null,true);
          if(!far)stick(corner(j,1,.242),corner(j,1.09,.242),.032,0x887968,10,.018);
        }
        box(12,-10.9,10,3.8,.09,.25,bronze);
        for(const x of [12.26,16.9,21.8])for(const z of [-10.7,-7.3])run([x,-4,z],[x,.25,z],.22,bronze,0);
        for(let j=0;j<35;j++)run([12.1+j*.286,.259,-10.8],[12.1+j*.286,.259,-7.2],.013,steel,10,.013);
      }
      if(type==='reception'||type==='annex'){
        const inn=type==='annex',h=inn?5.93:3.47;
        const sides=walls(-w/2,-d/2,w,d,-.86,h,inn?0xbfac91:0xd9c7a6);
        for(const f of [sides[1],sides[3]]){
          const n=inn?9:3;
          for(let j=0;j<n;j++){
            const s=w*(j+.5)/n;
            if(j===floor(n/2)){
              strip(f,s,0,1.98,2.52,steel,.06,0);
              pane(f,s,.09,1.76,2.29);light(f,s+1.26,1.88);
            }else pane(f,s,.59,inn?1.95:2.79,1.72);
            if(inn)pane(f,s,3.55,1.91,1.75);
          }
          f.ledge(w/2,y+2.7,w+.12,.22,.52,bronze);
        }
        for(const i of [0,2])pane(sides[i],d/2,.84,2.65,1.62);
        roof(w+.74,d+.67,h,1.53,inn?0x47474b:0xaf4637);
      }
      if(type==='terrace'){
        // The street gable has a stepped luminous crown and corner strips.
        for(const side of [-1,1]){
          for(const x of [19.34,10.97]){
            run([x*side,.45,-10.72],[x*side,11.61,-10.72],.19,0xffe6b4,27);
            for(let i=0;i<5;i++){
              const y0=i*2.28;
              polygon(17,white,[at(x*side-.77,y0,-10.81),at(x*side+.77,y0,-10.81),at(x*side+.77,y0+3.3,-10.81),at(x*side-.77,y0+3.3,-10.81)]);
            }
          }
          const edge=[[0,18.57],[1.1,17.99],[1.1,17.08],[3.31,15.84],[3.31,14.53]];
          for(let i=1;i<edge.length;i++){
            const a=([x,h])=>[side*x,h,-10.86];
            run(a(edge[i-1]),a(edge[i]),.275,0xffe8bb,27,.28);
          }
          for(let j=0;j<6;j++){
            const x=side*3.91,z=-14.08-3.33*j;
            run([x,-.14,z],[x,.59,z],.113,steel);
            run([x,.59,z],[x,.77,z],.131,white,27);
            polygon(17,white,[at(x-.72,-.17,z),at(x+.72,-.17,z),at(x+.72,1.67,z),at(x-.72,1.67,z)]);
          }
        }
        // Garden side under the gable. Stay inside the bend of the south road.
        const f=box(-19.1,10.36,38.2,3.63,-1,3.86,0xb8ab94,0,0xa89b83)[1];
        for(let j=0;j<12;j++)pane(f,(j+.5)*38.2/12,.47,3.11,2.98);
        f.ledge(19.1,y+3.77,38.62,.24,.63,white,0);
        for(let i=0;i<20;i++)strip(f,(i+.5)*1.91,3.86,.053,1,steel);
        for(const h of [3.99,4.81])f.ledge(19.1,y+h,38.2,.059,.074,steel);
      }
      if(type==='bath'){
        // The keep crowns the long, single-storey glass pavilion east of the hotel.
        const sides=box(-13.5,-4.5,27,9,-1.7,3.41,0xeee8dd,0,0xe1dbd1);
        box(-14,-5,28,10,3.34,3.62,white);
        for(const f of [sides[1],sides[3]]){
          for(let j=0;j<6;j++){
            if(j!==2&&j!==3)pane(f,2.56+j*4.39,.21,4.16,2.81,3);
            light(f,.34+j*4.39,1.8);
          }
          f.ledge(13.5,y+3.43,27.7,.118,.54,steel);
        }
        for(const f of [sides[0],sides[2]])pane(f,4.5,.38,6.8,2.76,4);
        box(-8,-15.4,16,11,-1.45,.39,0x908677,0,0xb2a799);
        const Z=-7.65,N=48;
        const stonePoint=(a,h,o=0)=>{
          const r=4.26-h*.042+o;
          return at(r*sin(a),h,Z-r*cos(a));
        };
        const wedge=(a,b,h,H,c,o=0,id=1)=>polygon(id,c,[stonePoint(b,h,o),stonePoint(a,h,o),stonePoint(a,H,o),stonePoint(b,H,o)],[(b-a)*4,H-h]);
        for(let j=0;j<N;j++){
          const a=j*2*PI/N,b=(j+1)*2*PI/N;
          wedge(a,b,.36,9.99,0x968675);
          wedge(a,b,9.71,9.89,0x75624e,.068,0);
          if(j%2===0){
            const A=a-.025,B=b+.025;
            wedge(A,B,9.98,10.81,0xa69580);
            const v=(k,h)=>stonePoint(k,h,-.49);
            polygon(0,0xbaa289,[stonePoint(A,10.81),stonePoint(B,10.81),v(B,10.81),v(A,10.81)],null,true);
            for(const k of [A,B])polygon(0,0x867665,[v(k,9.98),v(k,10.81),stonePoint(k,10.81),stonePoint(k,9.98)]);
          }
        }
        ring(0,Z,3.85,9.986,0x665849,0,48);
        function arch(angle,b,r,h){
          const pt=(x,H,d=.086)=>stonePoint(angle+x/4,H,d+.055);
          polygon(0,0x211b1a,[pt(r,b),pt(-r,b),pt(-r,h),pt(r,h)]);
          for(let j=0;j<14;j++){
            const arc=(i,R,D)=>pt(cos(PI*i/14)*R,h+sin(PI*i/14)*R,D);
            polygon(0,0x211b1a,[pt(0,h),arc(j,r,.052),arc(j+1,r,.052)]);
            polygon(0,j%2?0xb69c7f:0xc3a98e,[arc(j,r,.072),arc(j,r+.167,.072),arc(j+1,r+.167,.072),arc(j+1,r,.072)]);
          }
          for(const s of [-1,1])stick(pt(s*(r+.07),b,.066),pt(s*(r+.07),h,.066),.144,0xb59e88);
          if(b>2)for(const s of [-1,0,1])stick(pt(s*.18,b,.099),pt(s*.18,h,.099),.035,steel);
        }
        arch(0,.39,.741,2.22);
        for(const a of [0,PI/2,PI,-PI/2]){arch(a,7.42,.378,8.05);arch(a+.74,4.11,.14,4.79)}
        for(const x of [-3.6,-1.7,1.7,3.6]){
          const a=Math.asin(x/4.29);
          stick(stonePoint(a-.072,.49,.145),stonePoint(a+.072,.49,.145),.139,0xffdb8c,27);
          polygon(17,white,[stonePoint(a+.146,.42,.16),stonePoint(a-.146,.42,.16),stonePoint(a-.146,3.35,.16),stonePoint(a+.146,3.35,.16)]);
        }
        // Stone approach, low lamps and an oak bench beside the arch.
        for(let j=0;j<3;j++)box(-2.85,-16.75+j*.45,5.7,.46,-.67,(j+1)*.13,0xa39381,0,0xb6a692);
        for(const d of [-1,1]){
          run([d*2.26,.03,-16.22],[d*2.26,.86,-16.22],.14,steel);
          run([d*2.26,.86,-16.22],[d*2.26,.97,-16.22],.144,0xffe5af,27);
        }
        for(const x of [1.39,3.05])run([x,.4,-12.56],[x,1.34,-12.2],.071,steel);
        for(let j=0;j<5;j++){
          run([1.19,.86,-12.77+.107*j],[3.24,.86,-12.77+.107*j],.097,0x9d5830,0,.058);
          run([1.19,.934+j*.093,-12.29+.024*j],[3.24,.934+j*.093,-12.29+.024*j],.057,0xa35f32,10,.074);
        }
      }
    }
  }

  // Special surfaces use batched geometry and the same clock as the village.
  const surfaces=new WeakMap();
  function finish(T,mats,dusk,time){
    if(surfaces.has(mats))return surfaces.get(mats);
    const shader=(body,blend=false)=>new T.ShaderMaterial({
      uniforms:{time,dusk},side:T.DoubleSide,transparent:blend,depthWrite:!blend,
      blending:blend?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`varying vec3 P;varying vec2 V;
        void main(){P=(modelMatrix*vec4(position,1.)).xyz;V=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:`varying vec3 P;varying vec2 V;uniform float dusk,time;
        void main(){float dist=distance(cameraPosition,P); `+body+`}`
    });
    const grid=shader(`
      vec2 p=vec2(dot(P.xz,vec2(.913,.653)),P.y)*7.5;
      vec2 r=abs(fract(p)-.5)/max(fwidth(p),vec2(.002));
      float a=1.-smoothstep(.15,.83,min(r.x,r.y));
      gl_FragColor=vec4(vec3(.087,.113,.121),mix(a*.77,.12,smoothstep(6.,31.,dist)));`);
    grid.transparent=true;grid.depthWrite=false;
    const glow=shader(`
      vec2 v=abs(V-.5)*2.;
      float edge=1.-smoothstep(.12,1.,v.x/(.25+v.y*.87));
      float halo=pow(max(0.,1.-length(v)*.81),2.);
      gl_FragColor=vec4(1.,.657,.286,dusk*(edge*(1.-v.y)*.82+halo*.83));`,true);
    const water=shader(`
      vec2 uv=P.xz;
      float sway=sin(uv.x*3.1-uv.y*.41+time*.65)+sin(uv.y*4.57+time*.53);
      float ripple=.022*sin(uv.x*8.+uv.y*16.+sway*4.+time)+.023*sin(uv.y*21.-uv.x*6.+sway*2.-time*1.8)+.028*sway;
      float f=1.-abs(normalize(cameraPosition-P).y);
      vec3 c=mix(vec3(.055,.185,.217),vec3(.397,.572,.635),clamp(f*f+ripple,0.,1.));
      // Carp shoals at the deck and beside the near bank. Bend each tail independently.
      vec2 p=uv-vec2(-1501.099,68.305);
      vec2 local=vec2(dot(p,vec2(.89064,-.45475)),dot(p,vec2(.45475,.89064)));
      if(dist<37.){
        for(int j=0;j<12;j++){
          float i=float(j),s=time*(.23+.009*i)+i*2.36;
          vec2 centre=j<6?vec2(-13.,.25+i*1.11):vec2(10.,-9.+(i-6.)*.86);
          vec2 v=local-centre-vec2(1.54*cos(s),1.67*sin(s));
          if(dot(v,v)>.8)continue;
          vec2 f=vec2(-sin(s),cos(s));
          vec2 q=vec2(dot(v,f),dot(v,vec2(-f.y,f.x)))+.045*ripple;
          q.y+=.084*sin(s*19.+q.x*5.)*smoothstep(.0,.35,-q.x);
          float fish=length(q/vec2(.343,.131+.056*q.x));
          float tail=max(abs(q.x+.353)/.099,abs(q.y)/max(.003,-.23-.86*q.x));
          fish=min(fish,tail);
          vec2 fin=vec2(q.x+.5*abs(q.y)-.106,abs(q.y)-.117);
          fish=min(fish,length(fin/vec2(.049,.079)));
          vec3 tone=mix(vec3(.95,.33,.063),vec3(.97,.87,.62),step(.71,fract(i*.31+q.x*2.4)));
          tone*=.73+.27*smoothstep(-.113,.08,q.y);
          tone*=.21+.79*smoothstep(.012,.02,length(vec2(q.x-.237,abs(q.y)-.061)));
          c=mix(c,tone,.86*(1.-smoothstep(.82,1.,fish))*(1.-smoothstep(22.,36.,dist)));
        }
      }
      float band=abs(length(local*vec2(1.,.82))-14.7);
      c+=dusk*vec3(1.,.72,.27)*exp(-band*.79)*pow(max(0.,cos(atan(p.y,p.x)*9.+ripple)),24.);
      gl_FragColor=vec4(c*(1.-.57*dusk),1.);`);
    const lamp=shader('gl_FragColor=vec4(mix(vec3(.62,.55,.46),vec3(1.,.903,.612),min(1.,dusk*1.35)),1.);');
    const result={8:grid,9:water,7:glow,27:lamp};surfaces.set(mats,result);return result;
  }
  const walks={pond:[...world(603,289),Math.atan2(lake.z-toe[1],lake.x-toe[0])],stairs:[...crest,Math.atan2(dz,dx)],tower:[...tower.p(0,-25),Math.atan2(tower.c,-tower.s)]};
  return {keys,world,parts,walks,asphalt,paved,hotelStairs,ridgeStairs,grade,clear,pave,build,finish,valley,inPond,fishView,registerRoads,garden};
})();
