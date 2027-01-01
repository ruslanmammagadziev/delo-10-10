// Preserve the two-storey main school and its entrance. Distances below
// share the axes of that mesh, with the courtyard on the negative v side.
// Parcel 26 is the long, old school beside the narrow stone pitch.
window.KubachiSchool=(()=>{
  const {min,max,abs}=Math,C=.87462,S=.48481,H=16.291;
  const local=(x,z)=>[(x+185.87)*C+(z-28.535)*S,(z-28.535)*C-(x+185.87)*S];
  const at=(u,v)=>[-185.87+C*u-S*v,28.535+S*u+C*v];
  function clear(x,z){
    if(x<-234||z< -35||x>-88||z>142)return false;
    if(z>6&&z<116&&abs(x-roadX(z))<4.2)return true;
    if(z>102&&x< -102&&x> -182&&abs(z-roadZ(x))<4.5)return true;
    const [u,v]=local(x,z);
    return u> -30&&u<86&&v> -39.6&&v<(u<26?-.93:u<53?19.9:36.4);
  }
  function replace(x,z){
    if(x<-229||z< -32||x>-90||z>110)return false;
    const [u,v]=local(x,z);
    return u> -29&&u<46&&v< -4.7&&v> -40.4||
      u>22.4&&u<45&&v>=-4.7&&v<17.5||
      u>66&&u<89&&v> -22.2&&v<36.79||
      u>38&&u<66&&v> -18&&v<17.6;
  }
  const fade=x=>(x=max(0,min(1,x)),x*x*(3-2*x));
  // The school is one bench on the mountain. The old survey graded the
  // buildings but missed the road running beside the east wing.
  const roadX=z=>z<26.4?-117+12.5*(z-7)/19.4:z<52.5?-104.5+8*(z-26.4)/26.1:
    z<80.8?-96.5-8*(z-52.5)/28.3:-104.5-.5*(z-80.8)/34.9;
  const roadZ=x=>x> -118.7?115.7-(x+105)*13.8/13.7:
    x> -152.9?129.5+(x+118.7)*9.8/34.2:119.7+(x+152.9)*12/25.9;
  // Carry the houses beyond the bend on their original foundations. Their
  // walls, glazing and roofs are split between neighbouring stream packets.
  const plots=[
    [-129,-115,104.7,115.5,12.4],[-155,-133.7,96.5,114.3,8.35],[-159.4,-139.5,122.4,144.1,5.75]
  ];
  function lift(pos,ox,oz,key){
    if(key!=='6_7'&&key!=='7_7')return;
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i]+ox,z=pos[i+2]+oz;
      if(x<-160||x>-115||z<96||z>145)continue;
      for(const [l,r,b,t,h] of plots)if(x>=l&&x<=r&&z>=b&&z<=t){pos[i+1]+=h;break}
    }
  }
  function roadHeight(x,z){
    const climb=min(1,max(0,(z-7)/32));
    const rise=9.38+(H-9.38)*climb*(.85+1.3*climb-1.15*climb*climb);
    // Begin the descent only past the school's south corner.
    const curve=fade((z-110)/9),turning=z-112+curve*((z-x-220.7)*.7071+3.7-(z-112));
    const turn=turning+fade((-x-109)/10)*(-x-95.5-turning);
    const t=max(0,min(1,turn/84));
    const fall=18.3*t*(.26+2.48*t-1.74*t*t)*fade((z-97)/20+fade((-x-146)/22));
    return rise-fall;
  }
  function bench(x,z,y,c,i,target){
    if(z<3||z>155||x< -192||x> -64)return y;
    // At the fork keep the lower culture-centre apron. Round off the climb
    // before reaching the old school. Both lanes are level across the crest.
    const side=x-roadX(z),width=abs(side),entry=fade((z-3)/9);
    const bank=side>0?min(15,4+max(0,z-50)*.45):10;
    let w=entry*fade((4.7+bank-width)/bank)*fade((138-z)/21);
    // Fill the sliver between original ground and the long school wing.
    if(side<0&&z>23&&z<128){
      const [u,v]=local(x,z);
      w=max(w,fade((u-55)/15)*fade((v+32)/11)*fade((128-z)/24)*fade((z-23)/14));
    }
    const cross=abs(z-roadZ(x));
    const west=fade((-x-96)/9)*fade((x+192)/15)*fade((24-cross)/19);
    const lane=max(w,west);
    let height=y+(target-y)*lane;
    if(z>88&&x< -107){
      const pad=(l,r,b,t,m)=>fade((x-l+m)/m)*fade((r+m-x)/m)*fade((z-b+m)/m)*fade((t+m-z)/m);
      const weight=fade((width-4)/5)*fade((cross-4)/6);
      height+=(10.75+(106-z)*.23-height)*pad(-154,-137,99,113,10)*weight;
      height+=(15.45+(110-z)*.17-height)*pad(-128,-116,105,114,9)*weight;
      height+=(y+5.75-height)*pad(-158,-140,125,143,10)*fade((cross-3)/3);
    }
    if(c){
      const road=max(fade((4.23-width)/1.52)*entry*fade((121-z)/4),
        fade((4.23-cross)/1.52)*fade((-x-102)/3)*fade((x+176)/12));
      const grassy=side>2&&z>35&&z<113&&x< -81?fade((side-2)/2.5)*fade((-x-81)/7):0;
      if(road||grassy)for(let k=0;k<3;k++){
        const j=i*3+k,a=c.array[j],b=a+([93,120,67][k]-a)*grassy;
        c.array[j]=Math.round(b+([154,135,108][k]-b)*road);
      }
    }
    return height;
  }
  // Legacy scenery stores the elevation before the school terrace and
  // culture centre apron were graded. The loaded terrain is authoritative.
  function plantY(x,z,baked,terrain){
    if(x< -250||x> -48||z< -62||z>155)return baked;
    const floor=terrain(x,z);
    return floor==null?null:floor-.045;
  }
  function grade(geo,ox,oz,key){
    if(key!=='6_7'&&key!=='7_7')return;
    const p=geo.attributes.position,c=geo.attributes.color;
    for(let i=0;i<p.count;i++){
      const x=ox+p.getX(i),z=oz+p.getZ(i);
      if(x<-247||x>-48||z<-59||z>155)continue;
      const [u,v]=local(x,z);
      let y=p.getY(i);
      // The culture centre has its own lower apron. Leave the fork and
      // the road up to the school untouched outside the narrow falloff.
      if(u> -21&&u<43&&v< -34&&v> -81){
        const w=fade((u+21)/12)*fade((43-u)/12)*fade((v+81)/11)*fade((-v-34)/15);
        y+=w*(10.15-.039*u-y);
      }
      if(u> -34&&u<86&&v> -43&&v<32){
        const right=fade((86-u)/12);
        const w=min(right,fade((u+34)/6),fade((v+43)/10),fade((32-v)/11));
        y+=(H-y)*w;
        if(c&&u> -28&&u<77&&v> -36&&v<(u>44?18:-.1)){
          const tint=v< -30||u>41?[145,130,110]:[157,141,120];
          const weight=.88*w;
          for(let k=0;k<3;k++){
            const j=i*3+k;c.array[j]=Math.round(c.array[j]+weight*(tint[k]-c.array[j]));
          }
        }
      }
      const target=roadHeight(x,z);
      y=bench(x,z,y,c,i,target);
      if(z>33&&x> -146&&window.KubachiBurialPath){
        // Measure to the actual bend. Projecting an infinite diagonal
        // past the corner would pinch the bank into a vertical wall.
        const side=Math.hypot(x-roadX(min(z,115.7)),max(0,z-115.7));
        const t=max(0,min(1,((z-115.7)*13.8-(x+105)*13.7)/(13.8**2+13.7**2)));
        const turn=Math.hypot(x+105+13.7*t,z-115.7-13.8*t);
        const exit=Math.hypot(max(0,x+118.7),z-roadZ(min(x,-118.7)))*.96;
        const outside=z<115.7?x-roadX(z):z-roadZ(min(x,-105));
        y=window.KubachiBurialPath.terrace(x,z,y,min(side,turn,exit),outside>0?target:null);
      }
      p.setY(i,y);
    }
    geo.computeBoundingSphere();
  }
  function build(key,far,{face,shell,hip,stick,polygon,shade,stack}){
    if(key!=='6_7')return;
    const warp=([u,y,v])=>[C*u-S*v-185.87,y,28.535+S*u+C*v];
    const p=(u,v,y)=>warp([u,y,v]);
    const rect=(l,b,r,t)=>[at(l,b),at(l,t),at(r,t),at(r,b)];
    const slate=0x774b4b,iron=0x444642;
    function block(l,b,r,t,mask,old=false){
      const base=H-.07,eave=old?22.67:23.67;
      const sides=shell(rect(l,b,r,t),8.45,base,eave,old?0xa29379:0xd9cbb9,old?0x756047:0x73695d);
      for(const j of mask){
        const f=sides[j],L=f.L,n=Math.max(2,Math.round(L/(old?3.29:3.1)));
        f.ledge(L/2,eave-.12,L+.14,.29,.17,old?0x655341:0x8e8176,3);
        if(far)continue;
        f.ledge(L/2,old?19.46:19.97,L,.153,.127,old?0x746049:0xc2b09a);
        f.pipe(.13,H-.42,eave);
        for(let i=0;i<n;i++){
          const s=(i+.5)*L/n;
          const entrance=i===Math.floor(n/2)&&(old?j===0:j===1&&r-l>14);
          if(entrance){
            f.door(s,H+.48,old?1.84:2.12,2.52,old?0x445752:0x592f28);
            f.ledge(s,H+3.12,3,.214,1.31,old?0x595c5e:slate,3);
            for(const sign of [-1,1])stick(f.at(s+1.29*sign,H,.99),f.at(s+1.29*sign,H+3.12,.99),.106,iron,3);
          }else f.opening(s,H+.94,old?1.22:1.75,old?1.69:1.98,old?0xa6a998:0xe6e1d8,old?2:3);
          f.opening(s,old?20.11:20.81,old?1.18:1.77,old?1.68:1.91,old?0x99a99f:0xe6e1d8,old?2:3);
          if(old&&i%3===0)f.panel(s,H-.74,.77,.31,.053,0x372f2b);
        }
      }
    }
    // Unbroken rear facade facing the bank. Doors face into the courtyard.
    block(-27.3,-29.3,8,-15,[0,1,2,3]);
    hip(-27.74,-29.76,8.38,-14.5,23.69,2.07,slate,false,.71,warp);
    block(8,-29.14,31.32,-16.29,[0,1,3]);
    block(31.3,-29.14,43.33,17.95,[1,2,3]);
    blockSide();
    function blockSide(){
      const f=face(at(31.3,-16.29),at(31.3,17.95));
      f.panel(f.L*.5,9,f.L,H-9,0,0x807666,3);
      f.panel(f.L*.5,H,f.L,23.67-H,.016,0xd7c8b7,1);
      if(!far)for(let j=0;j<10;j++)for(const y of [H+.94,20.81])f.opening((j+.5)*f.L/10,y,1.69,1.9,0xe6dfcd,3);
    }
    hip(7.58,-29.56,36.73,-15.86,23.68,1.89,0x74484a,false,.63,warp);
    hip(30.89,-29.58,43.76,18.36,23.71,2.03,0x714446,true,.77,warp);
    block(69.71,-20.56,84.31,35.04,[0,1,2,3],true);
    hip(69.35,-20.97,84.69,35.46,22.72,1.43,0x97918c,true,.79,warp);
    if(!far)for(let j=0;j<4;j++){
      const [x,z]=at(78.34,-15+13.81*j);stack(x,z,22.9,24.51);
    }
    // Court between wings. Shallow joints, worn lime paint and two
    // iron goal frames. No turf, no invisible volume in the goal mouths.
    function slab(l,b,r,t,y,col,kind=10){
      polygon(kind,col,[p(l,b,y),p(l,t,y),p(r,t,y),p(r,b,y)],null,true);
    }
    slab(-24,-14.93,30.99,-1.84,H+.064,0xbfb098,0);
    slab(48.15,-13.6,64.64,15.51,H+.059,0xb8a58d,0);
    if(far)return;
    for(let i=0;i<11;i++)for(let j=0;j<20;j++){
      const u=48.15+1.499*i,v=-13.6+j*1.455;
      slab(u+.018,v+.015,u+1.487,v+1.439,H+.067,shade(0xb7aa93,.88+.09*Math.sin(242*i+56*j)));
    }
    const ink=0xe6decb,cx=56.4,cz=.96;
    const stripe=(u,v,U,V)=>stick(p(u,v,H+.081),p(U,V,H+.081),.095,ink,10,.019);
    for(const i of [-1,1]){
      const z=cz+i*12.81;
      stripe(cx+7.13*i,cz-12.81,cx+7.13*i,cz+12.81);
      stripe(cx-7.13,z,cx+7.13,z);
      stripe(cx-4,z-i*3.94,cx+4,z-i*3.94);
      const pt=(s,d,h)=>p(cx+s,z+d*i,H+.074+h);
      for(const j of [-1,1]){
        stripe(cx+j*4,z,cx+j*4,z-i*3.94);
        stick(pt(j*2.15,0,0),pt(j*2.15,0,2.16),.097,0xeee7d7,3);
        stick(pt(j*2.15,1.14,0),pt(j*2.15,0,2.16),.066,iron,3);
      }
      stick(pt(-2.2,0,2.15),pt(2.2,0,2.15),.103,0xf2eee6,3);
      for(let j=-12;j<=12;j++)stick(pt(j*.179,1.14,0),pt(j*.179,0,2.12),.016,0x847562);
      for(let j=0;j<12;j++)stick(pt(-2.15,1.14-j*.095,j*.179),pt(2.15,1.14-j*.095,j*.179),.016,0xa69881);
    }
    stripe(cx-7.13,cz,cx+7.13,cz);
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20,b=(i+1)*Math.PI/20;
      stripe(cx+2.55*Math.cos(a),cz+2.55*Math.sin(a),cx+2.55*Math.cos(b),cz+2.55*Math.sin(b));
    }
  }
  return {build,grade,clear,replace,at,plantY,lift};
})();
