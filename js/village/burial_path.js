// Walking from the little bazaar bridge to the road below the school.
// +z is south. Both fenced boundaries and the lane share the same centre line.
window.KubachiBurialPath=(()=>{
  const {sin,cos,hypot,abs,max,min,PI}=Math;
  const path=[[-5.41,27.245],[-20.63,19.82],[-21.81,21.48],[-24.32,26.26],[-26.44,30.34],[-27.67,32.04],[-30.8,34.78],[-37,35.65],[-49,38.7],[-58.5,42.4],[-67,47.9],[-70,54.2],[-73.6,58.8],[-76.9,62.5],[-80.3,70],[-84,83],[-87,91],[-93,101],[-99,111],[-104,119],[-111.4,125.3],[-118.7,129.5]];
  const direction=(a,b)=>{
    const x=b[0]-a[0],z=b[1]-a[1],d=hypot(x,z);
    return [x/d,z/d,d];
  };
  const sides=path.map(([x,z],i)=>{
    const [u,v]=direction(path[max(0,i-1)],path[min(path.length-1,i+1)]);
    return d=>[x+d*v,z-d*u];
  });
  // West of the footpath there is only a thin strip before the road.
  const west=[...sides.slice(13,18).map(p=>p(-1.38)),[-97.2,99],[-98.1,83],[-96,72],[-92,65],[-86,62.1]];
  const east=[...sides.slice(13,19).map(p=>p(1.38)),[-93,113.8],[-82,112.2],[-72,107],[-67,97],[-61.4,84],[-61.8,77],[-66,69],[-72,65.3]];
  const plots=[west,east];
  const posts=[13,18].flatMap(i=>[-.768,.768].map(k=>sides[i](k)));
  function inPlot(points,x,z,r=0){
    let hit=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const [a,b]=points[j],[c,d]=points[i],u=c-a,v=d-b;
      if((b>z)!==(d>z)&&x<a+(z-b)*u/v)hit=!hit;
      if(r){
        const t=min(1,max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));
        if((x-a-t*u)**2+(z-b-t*v)**2<r*r)return true;
      }
    }
    return hit;
  }
  function along(x,z,r,start,end){
    for(let i=start;i<end;i++){
      const [a,b]=path[i],[c,d]=path[i+1],u=c-a,v=d-b;
      const t=min(1,max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));
      if((x-a-t*u)**2+(z-b-t*v)**2<r*r)return true;
    }
    return false;
  }
  function clear(x,z){
    if(x< -122||x> -24||z<29||z>133)return false;
    return along(x,z,1.89,5,21)||plots.some(p=>inPlot(p,x,z,.42));
  }
  function blocked(x,z,r,vehicle){
    if(x< -103||x> -58||z<56||z>117)return false;
    for(const [a,b] of posts)if((x-a)**2+(z-b)**2<(r+.138)**2)return true;
    return plots.some(p=>inPlot(p,x,z,r+.13))||vehicle&&along(x,z,r+1.28,13,18);
  }
  function build(key,g,soil,{face,stick,polygon,shade},plant){
    if(key!=='6_7'&&key!=='7_7')return;
    const bed=window.KubachiOldQuarter.terrainSampler(g,soil,-128,-19,23,138);
    if(!bed)return;
    const eastTile=key==='7_7',ground=(x,z)=>bed(eastTile?max(-99.999,x):min(-100.001,x),z);
    // A level cut across the hillside. In particular at the southern end
    // the ungraded verge falls by more than a metre across two footsteps.
    // Both terrain tiles use the same survey stations and edge elevations.
    const grade={12:5.54,13:5.79,14:5.58,15:4.19,16:2.97,17:1.923,18:1.647,19:.84};
    const deck=(i,t)=>grade[i]+(grade[i+1]-grade[i])*t;
    const grass=[];
    let seed=592;
    const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const sprig=(x,z,r,h)=>{
      const y=ground(x,z);
      if(y!=null)grass.push([x-g.position.x,y-.054,z-g.position.z,r,h]);
    };
    // A worn strip of earth and embedded slabs. The old public steps and
    // vehicle road retain their original driving and walking surfaces.
    for(let i=5;i<path.length-1;i++){
      const [x,z]=path[i],[u,v,len]=direction(path[i],path[i+1]);
      const n=Math.ceil(len/.78);
      const p=(t,d,h)=>{
        const [a,b]=sides[i](d),[c,e]=sides[i+1](d),X=a+(c-a)*t,Z=b+(e-b)*t;
        const y=ground(X,Z);
        if(i<11||i>19)return [X,y+h,Z];
        const rise=i===11?y+t*(grade[12]-y):i===19?y+(1-t)*(grade[19]-y):deck(i,t);
        return [X,rise+h,Z];
      };
      const span=(j,k)=>k*((i<10?.702:.879)+.068*sin(i*13.5+j*3.65+k));
      for(let j=0;j<n;j++){
        seed=(i*1059+j)*341;
        const t=j/n,t1=(j+1)/n;
        if((x+u*len*(t+t1)/2>=-100)!==eastTile)continue;
        const l=span(j,-1),r=span(j,1),L=span(j+1,-1),R=span(j+1,1);
        const colour=shade(0xaf987a,.958+.072*roll());
        if(i>=11&&i<=19){
          const width=t=>1.274-.437*(i===11?1-t:i===19?t:0);
          const corners=[p(t,-width(t),.021),p(t1,-width(t1),.021),p(t1,width(t1),.021),p(t,width(t),.021)];
          polygon(3,0x86765d,corners,null,true);
          for(const j of [0,2]){
            const a=corners[j],b=corners[j+1];
            polygon(13,0x776553,[a,b,[b[0],b[1]-1.77,b[2]],[a[0],a[1]-1.77,a[2]]]);
          }
        }
        for(const [a,b,c,e] of [[l,0,L,0],[0,r,0,R]]){
          polygon(13,colour,[p(t,a,.034),p(t1,c,.034),p(t1,e,.034),p(t,b,.034)],null,true);
        }
        for(const k of [-1,1]){
          const q=roll(),w=k*(.39+.38*q),s=.12+.23*roll();
          if(q>.23){
            const m=(t+t1)/2,h=.045+.017*roll(),a=.365/n;
            polygon(13,shade(0xb3a891,.79+.31*roll()),[p(m-a,w-s*.84,h),p(m-a*.86,w+s*.59,h),p(m,w+s,h),p(m+a,w+s*.611,h),p(m+a*.79,w-s,h)],null,true);
          }
          if(q<.45)sprig(x+u*t1*len+v*k*.963,z+v*t1*len-u*k*.963,.15+q*.36,.13+q*.38);
        }
      }
    }
    if(!eastTile){plant?.(g,2,grass);return}
    // A visible pair of stone posts at either mouth explains why only
    // pedestrians fit. The opening is the same in both directions.
    for(const [index,[x,z]] of posts.entries()){
      const h=grade[index<2?13:18];
      stick([x,h-1.6,z],[x,h+.52,z],.243,0x927c65,13);
      stick([x,h+.52,z],[x,h+.621,z],.272,0xbbab92,13);
    }
    // Low coursed dry stone with slender ironwork on the path side only.
    seed=56946;
    for(const pts of plots)for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i],[u,v,L]=direction(pts[i],pts[(i+1)%pts.length]);
      const rail=i<(pts===west?4:5),n=Math.ceil(L/(rail?1.92:1.57));
      const p=(t,h)=>{
        const a=x+u*t*L/n,b=z+v*t*L/n;
        return [a,(rail?deck(i+13,t/n):ground(a,b))+h,b];
      };
      for(let j=0;j<n;j++){
        const h=rail?.29:.53,colour=shade(0x897767,.85+.25*roll());
        const base=rail?-.812:-.05;
        stick(p(j,base),p(j+1,base),.28,colour,13,2*(h-base)-.075);
        for(let k=0;k<3;k++){
          const a=j+k/3,b=a+.327;
          stick(p(a,h),p(b,h),.327,shade(0xb4aa94,.87+.15*roll()),13,.093);
        }
        if(rail){
          stick(p(j,h),p(j,.865),.051,0x504a3e);
          stick(p(j,.829),p(j+1,.829),.037,0x554e41);
          stick(p(j,.452),p(j+1,.452),.02,0x494235);
          for(let k=1;k<5;k++)stick(p(j+k/5,.455),p(j+k/5,.83),.016,0x50483e);
          if(j===n-1)stick(p(n,h),p(n,.865),.051,0x504a3e);
        }
        if(roll()<.6){
          const [a,,b]=p(j+.54,0);sprig(a+v*.235,b-u*.235,.45,.36);
        }
      }
    }
    // Clumps on the exposed upper slope blend the retaining courses into the bank.
    for(const s of [-1,1])for(let i=13;i<(s<0?17:18);i++){
      const [x,z]=sides[i](s*1.065),[u,v]=sides[i+1](s*1.065);
      for(let j=0;j<14;j++){
        const t=roll();
        grass.push([x+(u-x)*t-g.position.x,deck(i,t)-.03,z+(v-z)*t-g.position.z,.157+roll()*.218,.129+roll()*.31]);
      }
    }
    // Stepped or lobed headstones, old dressed slabs and a double carving
    // of the same rosette, lit rim above a dark cut. No invented inscriptions.
    const stones=[0xa29680,0x89877d,0x5c5d54,0xb7ab90,0x746956,0x666862,0x9e9485];
    function marker(x,z,angle,tall,style,base){
      const u=cos(angle),v=sin(angle),w=.31+.185*roll(),s=roll()*.12-.059;
      const pad=base?.21:0,y=ground(x,z),c=stones[Math.floor(stones.length*roll())];
      const at=(a,b,d=0)=>[x+u*(a+s*b)-v*d,y+pad+b,z+v*(a+s*b)+u*d];
      if(base){
        const q=roll()*1.04+.571;
        stick(at(0,-.269,-.25),at(0,-.269,q),.746,shade(c,.81),13,.485);
        stick(at(0,-.04,-.27),at(0,-.04,q+.04),.797,shade(c,1.04),13,.097);
      }
      const levels=[[-.212,w*.43],[tall*.68,w*.5],[tall*.78,w*.49]];
      if(style===0)levels.push([tall*.871,w*.405],[tall*.97,w*.182],[tall,w*.076]);
      if(style===1)levels.push([tall*.843,w*.42],[tall*.863,w*.281],[tall*.921,w*.22],[tall,w*.051]);
      if(style===2)levels.push([tall*.845,w*.404],[tall*.887,w*.246],[tall*.946,w*.239]);
      if(style===3)levels.push([tall*.959,w*.43],[tall,w*.299]);
      for(let j=1;j<levels.length;j++){
        const [a,r]=levels[j-1],[b,R]=levels[j];
        for(const k of [-1,1]){
          polygon(13,c,[at(-k*r,a,k*.078),at(k*r,a,k*.078),at(k*R,b,k*.078),at(-k*R,b,k*.078)]);
          polygon(13,shade(c,.74),[at(k*r,a,k*.078),at(k*r,a,-k*.078),at(k*R,b,-k*.078),at(k*R,b,k*.078)]);
        }
      }
      if(style===2)stick(at(-w*.74,tall),at(w*.74,tall),.364,shade(c,.92),13,.099);
      else stick(at(-.104,tall-.023),at(.104,tall-.023),.171,c,13,.05);
      if(tall<.81)return;
      const dark=shade(c,.54),light=shade(c,1.46);
      function cut(a,b,d,e){
        const dx=d-a,dy=e-b,f=.007/hypot(dx,dy);
        for(const k of [-1,1])polygon(10,k<0?dark:light,[at(a,b,.082),at(d,e,.082),at(d-f*dy*k,e+f*dx*k,.082),at(a-f*dy*k,b+f*dx*k,.082)]);
      }
      const radius=w*.302,yc=tall*.66;
      for(const k of [-1,1]){
        cut(k*w*.329,.093,k*w*.36,yc+.014);
        cut(k*w*.36,yc+.014,k*w*.281,yc+radius*.941);
        cut(k*w*.281,yc+radius*.941,0,yc+radius*1.53);
        cut(k*w*.26,.126,k*w*.26,yc-radius*1.49);
        cut(k*w*.26,yc-radius*1.49,0,yc-radius*1.03);
      }
      for(let j=0;j<16;j++){
        const a=PI*j/8,b=a+PI/8;
        cut(radius*cos(a),yc+radius*sin(a),radius*cos(b),yc+radius*sin(b));
        const f=radius*(j%2?[.258,.43,.59,.2][style]:.83),g=radius*(j%2?.83:[.258,.43,.59,.2][style]);
        cut(f*cos(a),yc+f*sin(a),g*cos(b),yc+g*sin(b));
      }
      cut(-w*.329,.086,w*.329,.086);
      // Vertical vines on the taller markers, with a carved central boss.
      const top=yc-radius*1.5;
      if(top>.377){
        const n=style+2;
        const point=(j,k)=>[.166*w*sin(2*PI*j/20)*k,.149+(top-.174)*j/20];
        for(let j=0;j<20;j++){
          for(const k of [-1,1])cut(...point(j,k),...point(j+1,k));
        }
        for(let j=0;j<n;j++){
          const h=.163+(top-.17)*(j+.5)/n;
          for(const k of [-1,1])cut(0,h-.031,k*w*.129,h);
        }
      }
    }
    const tx=-74.32,tz=88.735;
    for(const pts of plots){
      for(let j=0;j<18;j++)for(let i=0;i<14;i++){
        const x=-96+i*2.61+roll()*1.47,z=63+j*2.877+roll()*1.33;
        if(!inPlot(pts,x,z)||hypot(x-tx,z-tz)<2.82||roll()<.11)continue;
        const a=(pts===east?1.243:-1.828)+.54*(roll()-.5);
        const ok=[-.75,1.87].every(t=>inPlot(pts,x-sin(a)*t,z+cos(a)*t));
        if(!ok)continue;
        marker(x,z,a,.64+1.27*roll(),Math.floor(roll()*4),roll()>.35);
        for(let k=0;k<3;k++)sprig(x+roll()*1.35-.69,z+roll()*1.46-.78,.21+roll()*.76,.21+roll()*.58);
      }
    }
    // Small whitewashed vault on the eastern slope with a recessed arch.
    const base=ground(tx,tz),a=1.263;
    const p=(j,r,h)=>[tx+r*cos(a+PI*j/8),base+h,tz+r*sin(a+PI*j/8)];
    for(let i=0;i<16;i++){
      for(const [y,r,Y,R,col] of [[-.85,1.29,1.72,1.29,0xf5fbff],[1.72,1.36,1.824,1.36,0xd0dddf],[1.824,1.28,2.79,.29,0xe1ebf2],[2.79,.29,2.949,.035,0xe0e3de]]){
        polygon(y>1.81?10:13,shade(col,.95+.07*roll()),[p(i,r,y),p(i,R,Y),p(i+1,R,Y),p(i+1,r,y)]);
      }
    }
    const f=face([tx-1.281*sin(a),tz+1.281*cos(a)],[tx-1.281*sin(a)+cos(a),tz+1.281*cos(a)+sin(a)]);
    f.panel(0,base+.55,.618,.48,.031,0x231f21);
    for(let i=0;i<12;i++){
      const pt=(j,r)=>f.at(cos(j*PI/12)*r,base+1.03+sin(j*PI/12)*r,.037);
      polygon(10,0x272326,[pt(0,0),pt(i,.311),pt(i+1,.311)]);
      polygon(13,0xc5c5bb,[pt(i,.311),pt(i,.434),pt(i+1,.434),pt(i+1,.311)]);
    }
    f.ledge(0,base+.56,.79,.095,.24,0xe1e3dc,13);
    plant?.(g,2,grass);
  }
  return {path,plots,build,blocked,clear};
})();