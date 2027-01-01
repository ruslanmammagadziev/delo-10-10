// Walking from the little bazaar bridge to the road below the school.
// +z is south. Walking from the bazaar, the school is on the right (west).
window.KubachiBurialPath=(()=>{
  const {sin,cos,hypot,abs,max,min,PI}=Math;
  const path=[[-5.41,27.245],[-20.63,19.82],[-21.81,21.48],[-24.32,26.26],[-26.44,30.34],[-27.67,32.04],[-30.8,34.78],[-37,35.65],[-49,38.7],[-58.5,42.4],[-67,47.9],[-70,54.2],[-73.6,58.8],
    [-76.9,62.5],[-80.3,70],[-84,83],[-86.55,91],[-89.45,101],[-91.68,111],[-93,117],
    [-95.1,122.5],[-98.4,128],[-105,134],[-114,138],[-123,138],[-130,135.5],[-135,132.5],[-138.7,128.8],[-141.5,125.9],[-141.5,123]];
  const direction=(a,b)=>{
    const x=b[0]-a[0],z=b[1]-a[1],d=hypot(x,z);
    return [x/d,z/d,d];
  };
  // Keep the fence on its surveyed line independently of the footpath.
  const east=[[-73.167,64.733],[-75.84,71.545],[-80.075,84.252],[-82.769,92.41],[-86.061,102.103],[-88.586,112.235],
    [-87,113.8],[-82,112.2],[-72,107],[-67,97],[-61.4,84],[-61.8,77],[-66,69],[-72,65.3]];
  const plots=[east];
  const meadow=[[-96.9,99],[-98.1,83],[-96,72],[-92,65],[-86,62.1],...path.slice(13,18)];
  // A distance mask on the actual hillside. The tread fades into the grass
  // on both sides, with no curb or raised walking surface.
  function paint(bytes,w,h){
    for(let i=5;i<path.length-1;i++){
      const [a,b]=path[i],[x,z]=path[i+1],[u,v,len]=direction(path[i],path[i+1]);
      const px=w/124,pz=h/116;
      for(let j=max(0,Math.floor((min(b,z)-32)*pz));j<min(h,(max(b,z)-28)*pz);j++)
      for(let k=max(0,Math.floor((min(a,x)+146)*px));k<min(w,(max(a,x)+150)*px);k++){
        const X=(k+.5)/px-148-a,Z=(j+.5)/pz+30-b,t=min(len,max(0,X*u+Z*v));
        const q=hypot(X-t*u,Z-t*v),radius=.64+.076*sin((b+v*t)*.79)+.057*sin((a+u*t)*1.52);
        const at=(j*w+k)*2+1;
        bytes[at]=max(bytes[at],min(255,128+202*(radius-q)));
      }
    }
  }
  // Follow the contour past the end of the school until the lower road
  // reaches the same elevation. The painted trail, grass and walk solver
  // share this centreline, including where it crosses the tile boundary.
  const steps=path.slice(9,-1).map(([x,z],i)=>[x,z,...direction([x,z],path[i+10])]);
  // A long, nearly uniform grade with a rounded foot and crown. Blending
  // two independent terraces used to concentrate the rise in the middle.
  function hillside(t){
    const foot=.41,crest=.055,run=1-(foot+crest)/2;
    if(t<foot)return t*t/(2*foot*run);
    if(t>1-crest)return 1-(1-t)**2/(2*crest*run);
    return (t-foot/2)/run;
  }
  function terrace(x,z,y,roadGap,roadY){
    if(x< -146||x> -48||z<33||z>155)return y;
    let d2=900,schoolSide=false;
    for(const [a,b,u,v,len] of steps){
      const X=x-a,Z=z-b;
      if(abs(X)>42||abs(Z)>42)continue;
      const t=max(0,min(len,X*u+Z*v));
      const q=(X-t*u)**2+(Z-t*v)**2;
      if(q<d2){d2=q;schoolSide=X*v-Z*u<0}
    }
    if(d2>=900)return y;
    const smooth=t=>(t=max(0,min(1,t)),t*t*(3-2*t));
    const d=Math.sqrt(d2),bank=max(0,roadGap-3.85);
    const weight=smooth((15-d)/12.6)*smooth((-x-48)/9)*smooth((146+x)/5)*
      smooth((z-33)/8)*smooth((155-z)/9);
    const edge=max(0,d-2.4);
    const blend=smooth(bank/(bank+edge||1));
    const junction=smooth((-x-126)/8)*smooth((z-124)/4)*smooth((5.5-d)/3);
    const base=y+(5.3-y)*weight*max(blend,junction);
    if(!schoolSide||roadY==null||roadGap<=3)return base;
    const ramp=smooth((z-48)/14)*smooth((136-z)/11)*smooth((x+122)/11)*smooth((30-d)/5);
    const verge=max(0,d-1.35);
    const h=5.3+(roadY-5.3)*hillside(verge/(verge+roadGap-3));
    return base+(h-base)*ramp;
  }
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
    if(x< -145||x> -24||z<29||z>142)return false;
    return along(x,z,1.65,5,path.length-1)||inPlot(east,x,z,.42)||inPlot(meadow,x,z);
  }
  // The fence is solid for everyone. Only automatic traffic avoids the
  // dirt trail. A player can drive across it from the grassy school bank.
  function blocked(x,z,r,traffic){
    if(x< -139||x> -58||z<56||z>142)return false;
    return inPlot(east,x,z,r+.13)||traffic&&along(x,z,r+1.28,13,path.length-3);
  }
  function build(key,g,soil,{face,stick,polygon,shade},plant){
    if(key!=='7_7')return;
    const ground=window.KubachiOldQuarter.terrainSampler(g,soil,-102,-56,54,121);
    if(!ground)return;
    const grass=[];
    let seed=592;
    const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const sprig=(x,z,r,h)=>{
      const y=ground(x,z);
      if(y!=null)grass.push([x-g.position.x,y-.054,z-g.position.z,r,h]);
    };
    // Leave the west slope uninterrupted except for low groups of grass.
    for(let j=0;j<230;j++){
      const x=-98+roll()*22,z=62+roll()*40;
      if(!inPlot(meadow,x,z)||along(x,z,1,12,18))continue;
      sprig(x,z,.15+roll()*.31,.11+roll()*.22);
    }
    // Set the enclosure on the natural ground independently of the trail.
    seed=56946;
    for(const pts of plots)for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i],[u,v,L]=direction(pts[i],pts[(i+1)%pts.length]);
      const rail=i<5,n=Math.ceil(L/(rail?1.92:1.57));
      const p=(t,h)=>{
        const a=x+u*t*L/n,b=z+v*t*L/n;
        return [a,ground(a,b)+h,b];
      };
      for(let j=0;j<n;j++){
        const h=rail?.29:.53,colour=shade(0x897767,.85+.25*roll());
        const base=-.16;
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
        const a=1.243+.54*(roll()-.5);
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
  return {path,plots,build,blocked,clear,paint,terrace};
})();
