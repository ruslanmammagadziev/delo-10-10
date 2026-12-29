// The old quarter. Houses share walls, not a level platform. Entrances
// follow the uphill corners, timber galleries look down across the ravine.
window.KubachiOldQuarter=(()=>{
  const {min,max,abs,hypot,sin,cos,floor,PI}=Math;
  const {lots,paths}=window.KubachiOldSurvey;
  const packets={},houses=[],trailCells=new Map(),lotsByCell=new Map(),polyById=new Map();
  const tile=(x,z)=>floor((x+2200)/300)+'_'+floor((z+2200)/300);
  const cell=(x,z)=>floor(x/5)*1024+floor(z/5);
  const rand=i=>abs(sin(i*42.526+11.417)*9157.336)%1;
  function cells(map,l,r,b,t,item){
    for(let i=floor(l/5);i<=floor(r/5);i++)for(let j=floor(b/5);j<=floor(t/5);j++){
      const k=i*1024+j;if(!map.has(k))map.set(k,[]);map.get(k).push(item);
    }
  }
  for(const [id,L,B,R,T,...raw] of lots){
    const l=L*.1,r=R*.1,b=B*.1,t=T*.1;
    const poly=[],height=[];
    for(let i=0;i<raw.length;i+=3){
      poly.push([raw[i]*.1,raw[i+1]*.1]);height.push(raw[i+2]*.1);
    }
    const box=[id,l-1.08,r+1.08,b-1.08,t+1.08];
    const x=(l+r)/2,z=(t+b)/2;
    const entry={id,x,z,poly,height,key:tile(x,z)};
    houses.push(entry);polyById.set(id,poly);cells(lotsByCell,l-2,r+2,b-2,t+2,box);
    // Large details and wall batches can be in adjacent export packets.
    for(const key of ['7_7','8_7','7_8','8_8'])(packets[key]??=[]).push(box);
  }
  for(const points of paths)for(let i=1;i<points.length;i++){
    const [x,z,y]=points[i-1],[X,Z,Y]=points[i],u=X-x,v=Z-z;
    cells(trailCells,min(x,X)-3,max(x,X)+3,min(z,Z)-3,max(z,Z)+3,{x,z,u,v,y,dy:Y-y,l:u*u+v*v});
  }
  function trail(x,z){
    let best=10;
    for(const p of trailCells.get(cell(x,z))||[]){
      const dx=x-p.x,dz=z-p.z,t=min(1,max(0,(dx*p.u+dz*p.v)/p.l));
      best=min(best,hypot(dx-t*p.u,dz-t*p.v));
    }
    return best;
  }
  function clear(x,z){
    if(x<33||x>372||z<112||z>476)return false;
    return trail(x,z)<1.02||lotsByCell.get(cell(x,z))?.some(([,l,r,b,t])=>x>l&&x<r&&z>b&&z<t);
  }
  function grade(geo,ox,oz,key){
    if(!packets[key])return;
    const p=geo.attributes.position,c=geo.attributes.color;
    for(let i=0;i<p.count;i++){
      const x=ox+p.getX(i),z=oz+p.getZ(i),d=trail(x,z);if(d>2.42)continue;
      const t=min(1,(2.42-d)*.75);
      for(let j=0;j<3;j++){
        const a=c.array[i*3+j];c.array[i*3+j]=Math.round(a+([138,116,94][j]-a)*t);
      }
    }
  }
  // Old dry-stone walls use mismatched, bedded pieces of limestone,
  // sheltered dark joints, a damp foot and missing patches of blue limewash.
  function stone(wall){
    const mat=wall.clone();mat.customProgramCacheKey=()=>'kubachi-old-rubble-7';
    mat.onBeforeCompile=s=>{
      wall.onBeforeCompile(s);
      s.fragmentShader=s.fragmentShader.replace('diffuseColor.rgb=clamp(tone',`
        vec2 faceUV=uv*.67+vec2(.121,-.21);
        vec3 chips=texture2D(finishA,faceUV).rgb;
        vec2 roughN=texture2D(finishN,faceUV).rg-.5;
        float paint=step(.16,srcTone.b-srcTone.r);
        // Thin bands of slate, occasional long foundation blocks and
        // smaller stones packed into the gaps. Break up both bed joints
        // and vertical edges so the wall does not look machine-cut.
        // Negative extents flag the damp masonry along the slope and
        // the soffit below a bay. Feather both into the original stone.
        float dampBase=step(.02,-baySpan.x-baySpan.y);
        float soffit=step(.02,-baySpan.z-baySpan.w);
        float footShade=dampBase*smoothstep(.03,1.42,baySpan.w+roughN.x*.41);
        float bayShade=soffit*(1.-smoothstep(.12,1.,baySpan.w/min(-.01,baySpan.z+baySpan.w)));
        float baseRock=max(1.-smoothstep(.325,.387,srcTone.r),dampBase*.791);
        vec2 block=uv*vec2(2.21,5.98)*(1.-baseRock*.375);
        block.y+=.13*sin(uv.x*2.85+uv.y)+.066*sin(uv.x*6.8)+.47*(chips.g-.5)+.37*sin(uv.y*4.4);
        float band=floor(block.y);
        block.x=block.x*(.56+.88*jitter(vec2(band,3.)))+.73*band+.18*roughN.x+.11*sin(uv.x*5.+uv.y*8.);
        float kind=jitter(floor(block)+.73);
        block.y=mix(block.y,block.y*2.,step(.79,kind));
        vec2 d=abs(fract(block)-.5);
        float gap=max(max(d.x*.957,d.y),.72*(d.x+d.y)-.107);
        float crevice=smoothstep(.422,.518,gap+.12*roughN.y);
        float tint=jitter(floor(block)+.31);
        float ao=.63+.37*smoothstep(.0,1.21,baySpan.w);
        ao*=.78+.22*smoothstep(.0,1.59,baySpan.z);
        ao*=.89+.11*smoothstep(.0,.451,min(baySpan.x,baySpan.y));
        ao=mix(ao,.97-.565*footShade-.692*bayShade,max(dampBase,soffit));
        float grain=.44+1.04*chips.r+.47*stone.g+(.27*patchB.g+.176*patchA.r);
        vec3 rubble=srcTone*grain*(.796+.46*tint);
        rubble+=vec3(.077,.047,-.053)*(kind-.53);
        float contrast=1.-smoothstep(8.,39.,level);
        tone=mix(tone,rubble*(1.-crevice*(.104+.492*contrast)),.91)*ao;
        float wear=smoothstep(.34,.61,chips.r*.46+patchA.g*.6+.22*stone.g+.147*sin(uv.y*1.34));
        tone=mix(tone,srcTone*grain*(1.-.56*wear)+vec3(.37,.28,.19)*wear,paint);
        bumpXY=roughN*1.23+slateN.xy*.55-.275+(.5-fract(block))*1.41*crevice*contrast;
        if(paint>.5&&srcTone.r>.204){
          tone=srcTone*(.92+.19*roughN.x+.23*(chips.g-.42)+.146*patchA.y);
          bumpXY=roughN*.751;
        }
        if(srcTone.b-srcTone.r>.089&&srcTone.b-srcTone.r<.145&&srcTone.g>.58){
          float pitting=texture2D(finishA,uv*2.9).g;
          tone=srcTone*(.74+.265*pitting+.233*patchA.r+.15*stone.g);
          bumpXY=roughN*.316;
        }
        diffuseColor.rgb=clamp(tone`);
    };
    return mat;
  }
  const crossings=[
    // route, segment end, direction along lane, spans left/right, design
    [0,8,.99,1.56,1.67,1],[0,14,1.5,2.44,2.88,2],[0,24,1.41,3.18,1.92,0],
    [0,34,.97,2.04,4.76,3],[5,17,-.12,1.84,2.02,0],[1,12,-2.93,4.04,1.9,1]
  ];
  const azure=[1288,1261,1358,1371,1475,1510,1478];
  function build(key,far,G){
    if(!packets[key])return;
    const {polygon,face,stick,shade,mix,rise}=G;
    const ash=0xb3a282,oak=0x59412e,dark=0x302722,iron=0x673d2a,blue=0x239fe9;
    const boards=[0xe8e4d7,0xb9cacc,0xc7d5d6,0x917463,0xe5e8e4,0xa9d5e0,0xd7d5c9,0x9ca49a];
    const pebbles=[0x8e816b,0x63584b,0x948169,0x95816e,0x786656,0xafa08b];
    const panel=(f,s,y,w,h,o,c,id=10)=>f.panel(s,y,w,h,o,c,id);
    function wire(a,b,slack,col,thick=.018){
      let last=a;
      for(let j=1;j<=6;j++){
        const t=j/6,q=rise(mix(a,b,t),-4*t*(1-t)*slack);
        stick(last,q,thick,col,10);last=q;
      }
    }
    function sash(f,s,y,w,h,o,paint,n,fan=false){
      const size=w/n;
      panel(f,s,y-.047,w+.106,h+.1,o,0x241d19,0);
      if(far)return;
      panel(f,s,y,w,h,o+.029,paint);
      for(let k=0;k<n;k++){
        const p=s-w/2+(k+.5)*size;
        const tint=[0xa9bbc0,0x8f9da3,0x879a9e,0xb6c4ca,0x495b60,0xabc4d5][floor(rand(s*11+k+y)*6)];
        panel(f,p,y+.066,size-.069,h-.134,o+.053,tint,15);
        for(const v of (fan?[.27,.53,.78]:[.65+.13*rand(s+y)]))panel(f,p,y+h*v,size,.049,o+.076,paint);
        if(k%3===0)panel(f,p+size*.43,y,.063,h,o+.083,shade(paint,.76));
      }
    }
    function gallery(f,s,y,w,o,paint,depth,style,link=false,wall=0x8e816b){
      const a=s-w/2,b=s+w/2,O=o+depth;
      const toe=(t,h,r=0)=>f.at(t,h,o+r);
      const limewashed=[1323,1324,1337,1341,1354,1358,1363,1366,1369,1373,1380,1464,1545,1547,1548].includes(style)&&paint!==blue;
      const light=limewashed||[1472,1463,1546,1542,1360,1474,1368,1376].includes(style);
      if(light)paint=limewashed?0xfff8e4:0xefe9dc;
      const skin=light?0xdddcd3:style%7===1?0xa2543a:style%5===2?0x899397:shade(paint,.943);
      // A framed bay projects over the wall below it. The joists are
      // visible when climbing underneath, not just a line on the facade.
      polygon(0,oak,[toe(a,y),toe(b,y),toe(b,y,depth),toe(a,y,depth)],null,true);
      for(const i of [a,b])polygon(0,skin,[toe(i,y),toe(i,y,depth),toe(i,y+2.42,depth),toe(i,y+2.52)]);
      panel(f,s,y,w,2.45,O,skin,0);
      panel(f,s,y+2.317,w,.193,O+.074,shade(paint,.61),0);
      sash(f,s,y+.786,w-.23,1.424,O+.065,paint,max(3,Math.round(w/(limewashed?.436:.59))),limewashed||style%2===0);
      if(limewashed&&!far)for(let t=a+.15;t<b-.07;t+=.312)panel(f,t,y+.095,.031,.55,O+.038,0xb2b1a4);
      polygon(5,0x88969c,[toe(a-.14,y+2.65),toe(b+.14,y+2.65),toe(b+.14,y+2.48,depth+.26),toe(a-.14,y+2.48,depth+.26)],null,true);
      if(far)return;
      if(!link){
        const shadow=depth*1.891;
        polygon(1,wall,[toe(a+.298,y-shadow-.187,.042),toe(b-.199,y-shadow,.042),
          toe(b-.096,y,.042),toe(a+.09,y,.042)],[w,-shadow]);
      }
      for(const h of [y+.065,y+.697,y+2.425])stick(f.at(a-.14,h,O+.045),f.at(b+.14,h,O+.045),.129,h===y+.065?dark:paint,12,.098);
      const n=Math.ceil(w/.64);
      for(let j=0;j<=n;j++){
        const t=a+j*w/n;
        stick(toe(t,y-.069),toe(t,y-.078,depth+.16),.117,shade(oak,.83+.4*rand(t)),12,.163);
        if(!link&&j%3===0){
          const bottom=y-1.39-(light||style%4===0?1.39:.41)*rand(style+3.1*j);
          stick(toe(t,y-.143,depth-.08),toe(t,bottom),.125,oak,12);
          stick(toe(t,bottom-.125,.078),toe(t,bottom+.127,.078),.155,0x473527,12);
        }
        panel(f,t,y+.147,.03,.508,O+.023,shade(skin,.67));
      }
      for(const i of [a+.118,b-.118])stick(toe(i,y+.06,depth),toe(i,y+2.44,depth),.101,paint,12);
    }
    // On the uphill side an open gallery faces an enclosed white one.
    // Laths under the deck and the rough split-wood balustrade are fully
    // visible from below, including the long, weathered timber outriggers.
    function loggia(f,s,y,w,d){
      const L=s-w*.5,R=s+w*.5;
      const pt=(t,k,p)=>f.at(t,y+k,p);
      polygon(0,0x76513b,[pt(L,0,0),pt(R,0,0),pt(R,0,d),pt(L,0,d)],null,true);
      polygon(5,0x869397,[pt(L-.106,2.52,0),pt(R+.106,2.52,0),pt(R+.106,2.36,d+.219),pt(L-.106,2.36,d+.219)],null,true);
      if(far)return;
      for(const h of [-.01,2.35]){
        stick(pt(L-.078,h,d),pt(R+.065,h,d),.156,0x695343,12,.182);
        for(let k=0;k<23;k++){
          const a=L+w*k/22;
          stick(pt(a,h+.028,-.07),pt(a,h-.046,d+.113+.12*rand(k)),.098,shade(oak,.92+.43*rand(k+5)),12,.091);
        }
      }
      for(const t of [L+.02,s,R-.01]){
        stick(pt(t,0,d-.07),pt(t+.048,2.38,d-.07),.13,0x866649,12);
        stick(pt(t,-.129,d),pt(t+.061,-1.23,.023),.11,0x624730,12);
      }
      for(let k=0;k<5;k++){
        const low=.151+k*.175;
        for(let j=0;j<7;j++){
          const a=L+w*j/7;
          stick(pt(a,low+.046*sin(k+j),d),pt(a+w/7,low+.046*sin(k+j+1),d),k===4?.071:.041,0x805a44,12);
        }
      }
      for(let j=1;j<7;j++)stick(pt(L+w*j/7,0,d),pt(L+w*j/7+.091,1,d),.051,0x826550,12);
      sash(f,s,y+.548,w*.784,1.482,.146,0x95816b,5);
    }
    // Long, pale arcade in the middle tier of the slope. Reveal and
    // spandrels are drawn separately, so the five arches read in profile.
    function arcade(f,w,y,H){
      const run=w*.813,gap=2.078,step=(run-gap)/5,rad=step*.401,base=H-3.98,Y=H-2.31;
      const back=.021,front=.534;
      const lime=0xb9a382;
      panel(f,w*.5,y,w,base-y,0,0x92816d,1);
      panel(f,w*.5,base,w,H-base,back,lime,1);
      panel(f,run*.5,base,run,.231,front,0xb7a381,1);
      panel(f,run*.5,H-.648,run,.648,front,lime,1);
      for(let j=0;j<5;j++){
        const mid=step*(j+.5)+(j===4?gap:0);
        const point=(k,r,d)=>f.at(mid-r*cos(k*PI/16),Y+r*sin(k*PI/16),d);
        const ink=j%2?0x423930:0x3c352b;
        panel(f,mid,base+.231,rad*2,Y-base-.22,back+.147,ink,0);
        if(!far){
          panel(f,mid,base+.219,rad*2,.115,back+.175,0x6a5948,13);
          panel(f,mid-.064,base+.304,.91,1.78,back+.181,0x261e1b,12);
          for(let k=0;k<8;k++)panel(f,mid-.416+k*.105,base+.332,.077,1.722,back+.192,shade(0x463626,.75+rand(k+j)*.31),12);
        }
        for(const sign of [-1,1]){
          const edge=mid+sign*rad,end=mid+sign*step/2;
          panel(f,(edge+end)/2,base+.17,abs(end-edge),H-base-.732,front,lime,1);
          polygon(1,0x786052,[f.at(edge,base+.164,back),f.at(edge,Y,back),f.at(edge,Y,front),f.at(edge,base+.164,front)]);
        }
        for(let k=0;k<16;k++){
          const a=point(k,rad,front),b=point(k+1,rad,front);
          polygon(0,ink,[point(k,rad,back+.147),point(k+1,rad,back+.147),f.at(mid,Y,back+.147)]);
          polygon(1,lime,[a,b,[b[0],H-.64,b[2]],[a[0],H-.64,a[2]]]);
          polygon(1,0x715946,[a,b,point(k+1,rad,back),point(k,rad,back)]);
          if(!far)polygon(13,shade(lime,.83+rand(j+k)*.248),[point(k,rad,front+.029),point(k+1,rad,front+.029),point(k+1,rad+.175,front+.029),point(k,rad+.175,front+.029)]);
        }
      }
      const gate=4*step+gap*.5;
      panel(f,gate,base+.172,gap,H-base-.767,front,lime,1);
      panel(f,gate,base+.21,1.076,2.638,front+.027,0x35291f,0);
      stick(f.at(-.15,H-.06,front+.18),f.at(run+.04,H-.06,front+.18),.813,0x989d9a,5,.157);
      if(far)return;
      panel(f,gate,base+2.28,1.223,.184,front+.077,0x908272,13);
      panel(f,gate,base+2.826,1.31,.189,front+.081,0x786756,13);
      panel(f,gate+.36,base+1.109,.054,.21,front+.092,0x876f4b);
      panel(f,run+.226,base+.229,.193,3.713,.086,0x493d35,12);
      sash(f,run+2.29,base+1.078,1.497,1.541,.093,0x798684,3);
    }
    function entry(f,s,y,c,blueHouse){
      const col=blueHouse?blue:c;
      panel(f,s,y-.22,1.53,2.48,.064,dark);
      for(const i of [-1,1]){
        const mid=s+i*.334;
        panel(f,mid,y,.65,2.084,.097,col,12);
        for(const [h,H] of [[.102,.74],[.944,.281],[1.33,.68]]){
          panel(f,mid,y+h,.552,H,.137,shade(col,.59));
          panel(f,mid,y+h+.044,.465,H-.092,.148,blueHouse?shade(col,1.1):0xb29560,12);
        }
      }
      panel(f,s+.106,y+1.041,.078,.092,.203,0x877557);
      stick(f.at(s-.9,y+2.249,.108),f.at(s+.9,y+2.249,.108),.263,oak,12,.157);
      if(blueHouse){
        panel(f,s,y+2.348,2.75,.57,.046,blue,1);
        sash(f,s,y+2.38,2.66,.47,.128,0x389cce,5);
        for(let j=0;j<5;j++){
          const a=s+.8-j*.351,h=y-.176*(j+1);
          stick(f.at(a-.21,h-.12,.658),f.at(a+.211,h-.12,.658),1.284,blue,3,.235);
          stick(f.at(a-.187,h,.617),f.at(a+.184,h,.617),.83,0x827362,10,.019);
        }
        for(const i of [0,4])stick(f.at(s+.8-i*.351,y-.18*i,1.267),f.at(s+.8-i*.351,y+.92-.18*i,1.267),.041,blue);
        stick(f.at(s+.8,y+.92,1.267),f.at(s-.618,y+.2,1.267),.046,blue);
        const meter=s-1.47;
        panel(f,meter,y+1.79,.29,.396,.118,0xad814b);
        panel(f,meter,y+1.949,.197,.133,.137,0x3f332d);
        panel(f,meter,y+1.97,.162,.061,.151,0xcebb95);
        stick(f.at(meter,y+2.07,.124),f.at(meter,y+2.07,.224),.055,steel);
        stick(f.at(meter,y+2.07,.224),f.at(meter,y+2.966,.224),.026,steel);
        stick(f.at(meter,y+2.96,0),f.at(meter,y+2.96,.237),.067,steel);
        stick(f.at(s+.74,y+3.1,0),f.at(s+.74,y+3.1,.284),.066,steel);
        wire(f.at(meter,y+2.96,.224),f.at(s+.74,y+3.1,.268),.31,steel);
      }
    }
    // The lower levels have been extended piecemeal. Add a low stone
    // yard or a narrow shed only where there is room on the downhill side.
    // Check the whole apron against surveyed footpaths and adjoining lots.
    function tooClose(id,x,z){
      if(trail(x,z)<1.487)return true;
      for(const [n,l,r,B,T] of lotsByCell.get(cell(x,z))||[]){
        if(n===id||x<l||x>r||z<B||z>T)continue;
        const loop=polyById.get(n);let inside=false;
        for(let i=0,j=loop.length-1;i<loop.length;j=i++){
          const [a,b]=loop[i],[A,B]=loop[j],u=A-a,v=B-b;
          if((b>z)!==(B>z)&&x<a+u*(z-b)/v)inside=!inside;
          const t=max(0,min(1,((x-a)*u+(z-b)*v)/max(.001,u*u+v*v)));
          if((x-a-t*u)**2+(z-b-t*v)**2<.276)return true;
        }
        if(inside)return true;
      }
      return false;
    }
    function footHouse(f,base,footY,top,id){
      const w=f.L;
      if(w<4.2||top-base<4.96)return;
      const wide=top-base>7.72,shed=wide||id%3===0;
      const width=min(8.167,w*(.43+.42*rand(id+1.23)));
      const a=.06+(w-width-.12)*rand(id+2.32),b=a+width;
      let depth=(shed?2.36:1.923)+rand(id+4.12)*1.668;
      for(let k=0;k<=Math.ceil(width);k++)for(let d=.42;d<depth+1;d+=.694){
        const [x,,z]=f.at(min(b,a+k),base,min(depth,d));
        if(tooClose(id,x,z)){
          depth=min(d,depth)-.698;
          if(depth<1.239)return;
          break;
        }
      }
      const footAt=t=>footY[0]+(footY[1]-footY[0])*t/w;
      const y=min(footAt(a),footAt(b))-4.171;
      const H=min(top-2.906,max(footAt(a),footAt(b))+(shed?1.948+.532*rand(id):.504)+max(0,top-base-10)*.326);
      const point=(t,h,r)=>f.at(t,h,r);
      const color=pebbles[(id+3)%6];
      panel(f,(a+b)*.5,y,width,H-y,depth,color,1);
      for(const sign of [-1,1]){
        const t=sign===1?a:b;
        polygon(1,shade(color,.875),[point(t,y,-.021),point(t,y,depth),point(t,H,depth),point(t,H,-.021)],[depth,H-y]);
      }
      const roof=shed?0x99978c:0x807056,back=H+(shed?.223:.014);
      polygon(shed?5:3,roof,[point(a-.051,back,-.042),point(b+.051,back,-.042),point(b+.051,H,depth+.106),point(a-.051,H,depth+.106)],null,true);
      if(far)return;
      if(shed){
        const mid=(a+b)*.5;
        stick(point(a-.07,H-.028,depth+.086),point(b+.067,H-.028,depth+.086),.127,0x51412e,12,.138);
        for(let t=a;t<b;t+=.681)stick(point(t,back,.034),point(t,H,depth+.105),.049,0x7d736a,10,.047);
        const shutter=.941+.37*rand(id);
        panel(f,mid,H-.502-shutter,1.076,shutter,depth+.062,0x231e19,12);
        for(let j=0;j<5;j++)panel(f,mid-.377+j*.188,H-.469-shutter,.168,shutter-.077,depth+.09,shade(oak,.692+.26*rand(j+id)),12);
        stick(point(mid-.636,H-.438,depth+.094),point(mid+.636,H-.438,depth+.094),.174,oak,12,.123);
        stick(point(mid-.61,H-.501-shutter,depth+.089),point(mid+.604,H-.501-shutter,depth+.086),.217,0x897463,13,.131);
        if(H-base>2.7){
          const low=H-3.142;
          panel(f,mid,low,.57,.6,depth+.078,0x251d16,12);
          panel(f,mid,low+.56,.821,.161,depth+.104,0x736344,13);
        }
        if(width>4.119)sash(f,a+.923,H-1.583,.656,.847,depth+.067,0x897462,2);
      }else{
        for(let t=a;t<b;t+=.664)stick(point(t,H+.065,depth-.069),point(min(t+.638,b),H+.067,depth-.08),.367,pebbles[floor(rand(t)*6)],13,.162);
        stick(point(a,H+.086,0),point(a,H+.066,depth-.129),.247,0x86785b,13,.129);
      }
    }
    // On the steepest drop the downhill facade spans several natural
    // terraces. A low service level sits below the original timber gallery.
    function washing(f,left,right,y){
      const slack=.37+.13*rand(y),line=t=>y-4*slack*t*(1-t);
      for(const s of [left,right])stick(f.at(s,y,.027),f.at(s,y,.983),.068,steel);
      wire(f.at(left,y,.946),f.at(right,y,.946),slack,steel,.025);
      const cloth=[0xc9d9e3,0xae4b40,0x344964,0xe3c190,0xf2eee6,0x578890,0x913b49];
      for(let j=0;j<7;j++){
        const x=.091+.137*j+.016*rand(left+j),length=.525+rand(x+y)*.687;
        const w=.063+.05*rand(x),c=cloth[(j+floor(rand(y)*7))%7];
        const point=(v,k)=>{
          const t=x+(v-.5)*w,H=line(t);
          return f.at(left+(right-left)*t+.081*k*sin(j),H-k*(length+.043*sin(v*9)),.946+k*(.115+.068*cos(13*v)));
        };
        for(let l=0;l<4;l++){
          const a=l*.25,b=a+.25;
          polygon(10,shade(c,.779+.236*rand(l+x)),[point(a,0),point(b,0),point(b,1),point(a,1)]);
          if(j%2===0)stick(point(a,.879),point(b,.879),.037,shade(c,.677),10,.045);
        }
        for(const v of [.064,.93])stick(rise(point(v,0),.043),rise(point(v,0),-.063),.041,0xc8ad85,12);
      }
    }
    function lowerTier(f,w,base,footY,id){
      const start=.077,end=w-.086;
      const Y=base+2.754;
      const edge=shade(pebbles[id%6],.79);
      panel(f,.5*w,Y-1.42,w-.144,1.42,.176,edge,1);
      panel(f,.5*w,Y-6,w-.144,4.59,.094,shade(edge,.93),1);
      stick(f.at(start,Y,.169),f.at(end,Y,.169),.412,0x86755b,3,.181);
      if(far)return;
      const count=max(1,floor(w/3.2));
      for(let j=0;j<count;j++){
        const mid=w*(j+.5)/count;
        const bottom=footY[0]+(footY[1]-footY[0])*mid/w;
        panel(f,mid,Y-1.013,.616,.616,.234,0x201e18,12);
        panel(f,mid,Y-.438,.899,.177,.257,0x746750,13);
        if(bottom<Y-1.91){
          panel(f,mid,bottom-.431,1.168,Y-1.042-bottom,.145,0x2e251e,12);
          for(let k=0;k<6;k++)panel(f,mid-.463+.185*k,bottom-.392,.17,Y-1.136-bottom,.167,shade(oak,.76+.18*rand(mid+k)),12);
          stick(f.at(mid-.75,Y-1.449,.246),f.at(mid+.75,Y-1.449,.246),.177,0x5b412e,12,.165);
        }
      }
      if(w>6.36&&id%2===1)washing(f,w*.11,w*.83,Y+1.79);
    }
    // The long six-corner plot crosses a 15.4 m drop. Split the shell
    // along the hill contours, without moving a single outside corner or
    // building over a lane. The lower roof becomes the upper wing's apron.
    function wings(house){
      if(house.id!==1475||house.poly.length!==6)return [house];
      const p=house.poly.map(([x,z],i)=>[x,z,house.height[i]]);
      const a=mix(p[1],p[2],.631),b=mix(p[0],p[5],.364);
      const c=mix(p[3],p[4],.493),d=mix(p[0],p[5],.786);
      return [[p[0],p[1],a,b],[b,a,p[2],p[3],c,d],[d,c,p[4],p[5]]].map((points,tier)=>{
        const centre=k=>points.reduce((sum,q)=>sum+q[k],0)/points.length;
        return {id:house.id,tier,x:centre(0),z:centre(1),height:points.map(q=>q[2]),poly:points.map(([x,z])=>[x,z])};
      });
    }
    const steel=0x2d2925;
    // Lower service courts below the arcade. The two stairways diverge
    // here, leaving a wedge of rock between their surveyed centre lines.
    if(key===tile(120,347)){
      function outbuilding(x,z,w,d,H,tin,paint){
        const front=face([x,z],[x+w,z]),side=face([x,z-d],[x,z]);
        const walls=[front,side,face([x+w,z],[x+w,z-d]),face([x+w,z-d],[x,z-d])];
        const fall=.31,base=H-8.8;
        for(const f of walls){
          const pts=[f.at(0,base),f.at(f.L,base),f.at(f.L,H),f.at(0,H)];
          for(const p of pts.slice(2))p[1]+=fall*(z-p[2])/d;
          polygon(1,f===front?0x887965:0x756654,pts,[f.L,H-base]);
        }
        const eave=(s,t)=>front.at(s,H-t*fall/d,t);
        polygon(5,tin,[eave(-.17,-d-.08),eave(w+.16,-d-.08),eave(w+.16,.24),eave(-.17,.24)],null,true);
        if(far)return;
        for(let s=0;s<w;s+=.58)stick(eave(s,-d),eave(s,.22),.037,shade(tin,.76),10,.044);
        for(const f of [front,side]){
          const a=f===front?0:fall;
          stick(f.at(-.14,H+a-.09,.129),f.at(f.L+.15,H-.09,.129),.186,0x493b30,12,.182);
          sash(f,f.L*.31,H-1.74,1.08,1.18,.055,paint,2);
          panel(f,f.L*.32,H-4.1,.417,.61,.051,0x261f19);
          panel(f,f.L*.32,H-3.49,.678,.124,.092,0x675542,13);
        }
        if(z>359){
          gallery(front,w*.64,H-2.735,w*.618,.071,paint,.71,z>370?1472:1464,false,0x645444);
        }else{
          const mid=w-1.182;
          entry(front,mid,H-2.85,0x47372c,false);
          stick(front.at(mid-1.06,H-2.96,.42),front.at(w,H-2.96,.42),.911,0x786651,3,.231);
          for(const s of [mid-.847,mid+.822])stick(front.at(s,H-3.061,.789),front.at(s,H-4.368,0),.136,oak,12);
        }
        if(d>4.12)sash(side,d*.73,H-1.71,.964,1.11,.056,paint,2);
      }
      outbuilding(116.1,351.55,5.75,6.16,-100.9,0x82847f,0xb2bfb8);
      outbuilding(119.15,345.43,5.83,6.78,-97.49,0x927267,0x999585);
      outbuilding(110.23,359.24,5.25,5.16,-105.67,0x757573,0x819d9e);
      outbuilding(139.4,367.09,7.1,5.81,-99.06,0x837f72,0xa7b5af);
      outbuilding(134.3,372.02,6.91,4.98,-103.18,0x8e8981,0x888673);
      const spine=[[115.2,-107.86,357.7],[117.6,-105.77,356.25],[120.8,-103.62,355.26],
        [122.65,-101.63,354.37],[124.2,-100.64,353.23],[125.95,-98.42,352.09],[127,-97.68,351.69]];
      for(let i=1;i<spine.length;i++){
        const a=spine[i-1],b=spine[i];
        const e=([x,y,z],s)=>[x,y,z+s];
        for(const s of [-.24,.24]){
          const p=e(a,s),q=e(b,s);
          polygon(1,0x685a46,[rise(p,-3.8),rise(q,-3.8),q,p],[b[0]-a[0],3.8]);
        }
        polygon(3,0x908068,[e(a,-.24),e(a,.24),e(b,.24),e(b,-.24)],null,true);
        if(!far)for(let j=0;j<4;j++)
          stick(mix(a,b,j/4),mix(a,b,(j+.98)/4),.56,pebbles[(i+j)%6],13,.12+rand(i+j)*.1);
      }
    }
    for(const lot of houses)if(lot.key===key)for(const {id,x,z,poly,height,tier} of wings(lot)){
      const n=poly.length,low=min(...height)-1.8,high=max(...height),tall=high-min(...height);
      const H=high+(id===1268?6.69:id===1269?7.04:tall<3&&id%3!==0?5.67:3.64)+.86*rand(id);
      const faded=boards[(id+(tier||0))%boards.length],blueHouse=azure.includes(id)&&!tier;
      const tin=id===1484?0xa9afb0:tier===1?0x929da2:tier===2?0xaab3b7:[0xa9aeb1,0x89969b,0x92999b,0xadb4b5,0x934734,0x81827b,0x7d888d,0x9a9991][id%8];
      const faces=poly.map((a,i)=>face(a,poly[(i+1)%n]));
      const foot=i=>(height[i]+height[(i+1)%n])/2;
      const pick=selector=>faces.reduce((best,f,i)=>selector(f,i)>selector(faces[best],best)?i:best,0);
      const view=tier!=null?0:pick((f,i)=>min(f.L,12)*.71+(high-foot(i)));
      const door=pick((f,i)=>min(f.L,6)*1.12-(high-foot(i)));
      const hasBay=tier!=null?tier!==1:(blueHouse||rand(id+.651)>.397||[1463,1472,1546,1360,1376].includes(id))&&faces[view].L>3.1;
      // Replaced galvanised sheets are lighter than the older iron roofs.
      const fresh=tier===1||id===1484||id===1472||rand(id*2.7+.51)<.275;
      const cascade=z>315&&z<383&&x>89&&x<172&&id!==1484;
      const ridge=H+(id%4===0?.97:id%3===2?.76:.365),peak=cascade?
        [x+rand(id)*.8-.4,ridge-.25+.54*rand(id+7),z+rand(id+3)-.5]:[x,ridge,z];
      for(let j=0;j<n;j++){
        const f=faces[j],w=f.L,k=(j+1)%n,base=foot(j);
        if(w<.03)continue;
        const tint=shade(pebbles[id%6],(cascade?.785+.303*rand(id+31):.99)+.17*rand(id+j));
        if(id===1484&&j===1)arcade(f,w,low,H);
        else panel(f,w/2,low,w,H-low,0,tint,1);
        const lip=([u,v])=>[u+(u-x)*.044,H,v+(v-z)*.044];
        const a=lip(poly[j]),b=lip(poly[k]);
        polygon(fresh?0:5,shade(fresh?0xb2bbbf:tin,.91+.16*rand(id-j)),[a,b,peak],null,true);
        panel(f,w/2,H-.188,w,.189,.026,0x43332a,0);
        if(cascade&&!far){
          // Deep soffits shade a tapering strip below each roof.
          polygon(11,shade(tint,.64),[f.at(0,H-.39,.022),f.at(w,H-.27-.21*rand(id),.022),
            f.at(w,H-.18,.022),f.at(0,H-.18,.022)],[w,.24]);
        }
        if(!far){
          stick(a,b,.137,shade(tin,.8),10,.154);
          stick(a,peak,.067,shade(tin,1.08),10,.065);
          if(w>2.9&&(fresh||trail(...poly[j])<6.56)){
            const m=Math.ceil(w/(fresh?.52:.677));
            for(let k=1;k<m;k++){
              const s=mix(a,b,k/m);
              if(fresh){
                // Parallel folded seams terminate on the two hips.
                const q=k/m,t=min(q,1-q)*2,tip=mix(q<.5?a:b,peak,t);
                stick(s,tip,.029,shade(tin,.697+.19*rand(k)),10,.036);
              }else stick(s,mix(s,peak,.691),.023,shade(tin,.77),10,.029);
            }
          }
          polygon(12,dark,[a,b,[x,H-.046,z]],null,true);
        }
        if(!far&&w>2.066){
          const foot=(s,end,dy)=>f.at(s,height[end]+dy,.019);
          const close=z>272&&z<372&&x>91&&x<198&&id!==1484;
          const h=(close?1.68:.911)+.694*rand(id+j*7.1);
          polygon(1,tint,[foot(0,j,-2.671),foot(w,k,-2.671),foot(w,k,h),foot(0,j,h+.261)],[-w,h+2.671]);
          if(id===1268&&j===3||id===1269&&j===1){
            for(let s=.185;s<w-.142;s+=.884){
              const y=H-2.967+.029*rand(s);
              stick(f.at(s,y,-.021),f.at(s,y-.094,.429+.181*rand(s)),.134,shade(0x5b4835,.771+.48*rand(-s)),12,.189);
            }
          }
        }
        if(id===1484&&j===1||tier===0&&j===2||tier===1&&j===4)continue;
        if(id===1268&&j===3){
          loggia(f,8.398,H-2.75,5.26,.663);
          if(!far){
            entry(f,6.81,-34.811,0x71624e,false);
            stick(f.at(5.96,-34.884,.194),f.at(7.613,-34.884,.194),.434,0x867864,13,.303);
            stick(f.at(5.96,-35.113,.194),f.at(7.613,-35.113,.194),.41,0x715f49,13,.221);
          }
          continue;
        }
        if(id===1269&&j===1){
          gallery(f,1.695,H-2.79,3.349,.012,0xddd8c9,.827,7);
          continue;
        }
        if(tier===1&&j===0){
          const middleY=H-2.565;
          if(!far){
            for(let k=0;k<3;k++)sash(f,w*(k+.5)/3,middleY,1.128,1.469,.081,0xcdc6b7,2);
            washing(f,.491,w-.491,middleY-.253);
            stick(f.at(0,middleY-.15,.088),f.at(w,middleY-.15,.088),.251,0x644533,12,.157);
          }
          continue;
        }
        if(z>285&&j!==door&&H-base>12.1&&w>4.21){
          lowerTier(f,w,base,[height[j],height[k]],id);
        }else if(!tier&&z>285&&j!==door&&id!==1484&&(j===view||base<high-5.3||(base<high-2.51&&rand(id+j)>.56))){
          footHouse(f,base,[height[j],height[k]],H,id);
        }
        if(j===view&&hasBay){
          const width=min(w-.23,max(2.897,w*(.421+.472*rand(id+.972))));
          const mid=width*.5+.114+(w-width-.228)*rand(id+.478);
          gallery(f,mid,H-2.754,width,.025,blueHouse?blue:faded,.638+rand(id)*.74,id,false,tint);
          if(!far&&mid-width*.5>1.82)sash(f,(mid-width*.5)*.51,H-2.205,.981,1.35,.078,faded,2);
          if(!far&&w-mid-width*.5>1.82)sash(f,(mid+width*.5+w)*.5,H-2.205,.986,1.36,.078,faded,2);
        }else if(!far&&w>2.12&&j!==door){
          const count=1+(w>4.96)+(w>8.59&&id%2)+(w>11);
          const width=min(w/count-.49,.752+rand(id*3+j)*.971),height=1.124+rand(id-j)*.612;
          for(let l=0;l<count;l++)sash(f,w*(l+.5)/count,H-height-.703,width,height,.089,id%6?faded:0x5087a4,width>1.3?3:2,id%5===1);
        }
        if(far)continue;
        if(j===door&&w>1.82){
          const offset=blueHouse?.78:.072;
          if(blueHouse)panel(f,w/2,base-1.42,w*.91,min(H-base+1.24,5.25),.037,0x237fbf,1);
          entry(f,w*.5,base+offset,id%4?0x56493a:0x23505c,blueHouse);
          if(w>5.47&&view!==j)sash(f,w*.214,base+.92,.881,1.12,.109,faded,2);
        }
        if(j!==door&&w>3.8&&H-base>5.54){
          const openings=w>7.5?2:1;
          for(let l=0;l<openings;l++){
            const t=w*(l+.39+.24*rand(id-l))/openings;
            const y=H-4.84+.23*rand(id+l);
            panel(f,t,y,.319,.536,.065,0x241e18);
            panel(f,t,y+.49,.568,.135,.083,0x82775f,13);
            panel(f,t,y-.061,.475,.071,.085,0x766749,13);
          }
          // On tall downhill elevations there is an older lower storey.
          if(H-base>8.38){
            const slots=1+(w>6.36);
            for(let l=0;l<slots;l++){
              const t=w*(l+.468)/slots,level=H-7.716+.161*rand(id+l);
              if(id%3===1)sash(f,t,level,.901,1.406,.066,0x87949d,2);
              else{
                panel(f,t,level,.412,1.159,.062,0x2d251e);
                panel(f,t,level+1.111,.664,.153,.081,0x795b49,13);
              }
            }
            if(id%2===0)stick(f.at(.052,H-5.415,.057),f.at(w-.096,H-5.431,.057),.194,0x493726,12,.132);
          }
        }
        if(w>3&&j!==view&&j!==door&&id!==604&&hypot(x-152,z-206)>=7.8&&rand(id*2+j)<.42){
          const y=H-2.86;
          stick(f.at(.257,y,.206),f.at(w-.21,y+.055,.227),.053,0xc49331);
          for(const [s,h,sign] of [[.257,0,1],[w-.21,.055,-1]]){
            const Y=min(y+h-.28,height[j]+(height[k]-height[j])*s/w+.37);
            const elbow=s+sign*.689;
            stick(f.at(s,y+h,.211),f.at(s,Y,.211),.056,0xba8d37);
            stick(f.at(s,y+h-.1,.21),f.at(s,y+h-.1,0),.09,0x514433);
            stick(f.at(s,Y,.211),f.at(elbow,Y,.211),.057,0xb38a31);
            stick(f.at(elbow,Y,.213),f.at(elbow,Y,-.065),.062,0xaf812a);
            stick(f.at(elbow,Y,.047),f.at(elbow,Y,-.042),.138,0x423e31);
            stick(f.at(s,Y+.124,.215),f.at(s,Y+.124,.006),.079,0x574a3b);
          }
        }
        if(w>2.88&&trail(...poly[j])<4.2){
          // Individually projecting quoins, drain holes and beam pockets.
          for(let h=max(base-2,low+.2);h<H-.33;h+=.411){
            const l=.18+rand(h)*.32;
            panel(f,l/2,h,l,.23+rand(-h)*.132,.033+rand(h)*.079,pebbles[floor(rand(id+h)*6)],13);
          }
          stick(f.at(.12,H-.269,.2),f.at(.12,H-.269,0),.073,0x554536);
          stick(f.at(w-.109,H-.294,.226),f.at(w-.109,H-.294,0),.075,0x554536);
          wire(f.at(.12,H-.269,.169),f.at(w-.109,H-.294,.216),.33,steel);
        }
      }
      if(!far&&(!tier||tier===2)&&(id%3===0||id%7===1)){
        const chimney=ridge+.726+rand(id+.62)*1.083;
        const p=mix([x,ridge,z],[poly[0][0],H,poly[0][1]],.261);
        stick(rise(p,-.244),[p[0],chimney,p[2]],.347,0x675c52,13);
        stick([p[0],chimney-.069,p[2]],[p[0],chimney+.069,p[2]],.47,0x8c8173,13);
        stick([p[0],chimney+.069,p[2]],[p[0],chimney+.31,p[2]],.194,0x383531);
        if(id%7===1){
          const mast=[x+.687,ridge-.508,z+.227];
          stick(mast,rise(mast,4.27),.052,steel);
          for(let k=0;k<4;k++)stick([mast[0]-.508,ridge+2.953+k*.186,mast[2]],[mast[0]+.508,ridge+2.953+k*.186,mast[2]],.035,steel);
        }
      }
    }

    // A real ceiling above the path, with a masonry link or a glazed bay
    // above. Collision uses the same underside seen by the player.
    for(const [route,i,a,left,right,style] of crossings){
      const [x,z,h]=paths[route][i];if(tile(x,z)!==key)continue;
      const u=cos(a),v=sin(a),at=(b,d,t)=>[x+u*d-v*b,h+t,z+v*d+u*b];
      const span=left+right,depth=style===2?1.7:2.33;
      const b=style===2?3.14:3.67,H=b+(style===2?0:2.91);
      const wood=style===1?0x713925:0x443329;
      const plane=(s,d,S,D)=>{
        const q=at(s,d,0),p=at(S,D,0);
        return face([q[0],q[2]],[p[0],p[2]]);
      };
      function block(l,r,back,front,bottom,top,c,kind=1,roof=5){
        const edges=[[l,back,r,back],[r,back,r,front],[r,front,l,front],[l,front,l,back]];
        for(const e of edges){
          const f=plane(...e);
          panel(f,f.L*.5,h+bottom,f.L,top-bottom,0,c,kind);
        }
        if(bottom>2||bottom>0&&back>2)polygon(0,0x3a291d,[at(l,back,bottom),at(r,back,bottom),at(r,front,bottom),at(l,front,bottom)],null,true);
        polygon(roof,0x939597,[at(l,back,top),at(r,back,top),at(r,front,top),at(l,front,top)],null,true);
      }
      polygon(0,0x37291b,[at(-left,-depth,b),at(right,-depth,b),at(right,depth,b),at(-left,depth,b)],null,true);
      for(const side of [-1,1]){
        const v=at(side===1?right:-left,depth*side,b),r=at(side===1?-left:right,depth*side,b);
        const f=face([v[0],v[2]],[r[0],r[2]]);
        panel(f,span/2,h+b-.19,span,.238,0,style===2?blue:wood,0);
        if(style===2){
          if(side===1)continue;
          const width=span-(left-.54);
          const start=span-width,n=Math.ceil(width/.223);
          for(let j=0;j<=n;j++)panel(f,start+width*j/n,h+b,.032,.998,.046,blue);
          panel(f,start+width*.5,h+b+.974,width,.057,.086,blue,0);
        }else{
          panel(f,span*.5,h+b,span,H-b,0,ash,1);
          if(style===1||style===3)gallery(f,span*.5,h+b+.174,span-.09,.019,style===1?0xc2dcdf:0x7294a5,.57,style,true);
          else sash(f,span*.5,h+b+.703,1.07,1.632,.052,0xc0c0b5,2);
        }
      }
      polygon(5,style===2?0x796354:0xa0a4a4,[at(-left,-depth,H+.019),at(right,-depth,H+.019),at(right,depth,H+.019),at(-left,depth,H+.019)],null,true);
      if(style!==2){
        for(const s of [-left,right]){
          const end=plane(s,-depth,s,depth);
          panel(end,depth,h+b-.091,2*depth,H-b+.091,0,ash,1);
        }
      }
      if(i===8&&route===0){
        // The small red veranda is tucked below a second white one.
        // The upper coping is offset from the old gable, on timber props.
        block(-1.749,1.804,-1.919,1.27,H+.021,H+2.764,0xb09d86);
        const f=plane(1.804,1.27,-1.749,1.27);
        gallery(f,1.781,h+H+.12,3.512,.017,0xebe1ce,.697,7,true);
        if(!far){
          for(const s of [-.926,.981]){
            stick(at(s,2.949,H-.032),at(s,2.92,H-2.664),.057,0x8e6e52,12);
            stick(at(s,2.901,H-.827),at(s,2.481,H),.073,0x8e6e52,12);
          }
          wire(at(1.992,6.51,H+1.91),at(-1.25,4.246,H+1.494),.342,steel,.016);
          wire(at(-.968,7.639,H+1.411),at(.98,2.601,H+1.65),.378,steel,.014);
        }
      }
      if(style===2){
        // The blue limewashed entrance belongs to house 604. It wraps a
        // masonry foundation and meets a rust-red metal enclosure above
        // the passage. The stairs sit on the same staggered stone base.
        block(-3.52,-1.68,-3.96,2.4,-1.82,7.04,0x95816d);
        block(-1.945,2.91,1.445,2.368,b+.033,7.5,0x602e29,0);
        block(.241,2.909,-.619,1.447,b+.033,7.49,0x572c2d,0);
        block(1.36,3.98,-1.765,3.374,-2.61,b-.032,0x6d5f4b);
        block(-1.781,-.532,-1.745,3.448,-2.47,b-.041,0x5d503e);
        block(1.94,3.72,5.074,8.48,-4.65,.855,0x786952,1,3);
        block(1.63,3.95,-3.04,-1.767,-.15,3.27,0x705d4c,1,3);
        block(1.82,3.93,-4.41,-3.04,.21,3.141,0x827056,1,3);
        block(1.937,3.891,-6.894,-4.418,1.141,3.641,0x715f49,1,3);
        // A stepped covered lane continues beyond the bridge and across
        // the lower transverse footpath. Both portals stay clear to walk.
        block(-2.162,3.196,1.735,3.189,2.481,b-.019,0x514535,0,3);
        block(-2.147,3.211,3.177,4.632,1.882,2.842,0x675341,0,3);
        block(-1.982,3.076,4.621,6.302,1.262,2.578,0x66573f,1,3);
        block(-1.641,3.199,6.291,7.931,.754,1.731,0x3f342d,0,3);
        block(-1.362,3.413,7.927,9.689,.133,1.474,0x49382d,1,3);
        block(-1.781,-.491,5.954,8.066,-4.571,1.268,0x594a3a,1,3);
        block(-1.473,-.162,8.028,9.699,-5.151,.365,0x5b4835,1,3);
        block(2.121,3.728,8.476,10.846,-5.497,.334,0x68543d,1,3);
        const f=plane(-1.68,-2.16,-1.68,2.4);
        panel(f,1.788,h+1.611,3.586,5.32,.029,0x259cde,1);
        const start=-3.741,end=-1.882,n=6;
        for(let l=0;l<=n;l++){
          const d=start+(end-start)*l/n,Y=b-.17*(n-l);
          block(-1.692,-.517,d-.161,d+.161,.673,Y-.038,0x8c785f,1,3);
          stick(at(-1.699,d,Y-.116),at(-.509,d,Y-.116),.337,shade(blue,.89+rand(l)*.17),0,.233);
          stick(at(-1.56-.075*rand(l),d+.01,Y),at(-.633-.048*rand(l+2),d+.01,Y),.264,pebbles[(l+3)%6],3,.031);
        }
        // A broad worn threshold and two triangular winders join the
        // two flights. Only the exposed edges are painted blue.
        block(-1.691,-.527,-5.691,-3.899,.733,1.869,0x826d54,1,3);
        const threshold=(y,corners,stone,slope=0)=>{
          const plane=(s,d,offset)=>at(s,d,y+offset+slope*(-d-4.293+.29*(s+.512)));
          const pts=corners.map(([s,d])=>plane(s,d,0));
          polygon(0,blue,pts,null,true);
          for(let l=0;l<pts.length;l++){
            const a=pts[l],b=pts[(l+1)%pts.length];
            polygon(0,shade(blue,.778),[a,b,rise(b,-.412),rise(a,-.412)]);
          }
          polygon(13,0x837668,stone.map(([s,d])=>plane(s,d,.012)),null,true);
        };
        threshold(1.983,[[-1.701,-5.708],[-.512,-5.708],[-.512,-4.293],[-1.701,-4.638]],
          [[-1.621,-5.65],[-.564,-5.622],[-.601,-4.389],[-1.639,-4.691]],.248);
        threshold(2.065,[[-1.701,-4.638],[-.512,-4.293],[-.512,-3.901],[-1.701,-3.901]],
          [[-1.608,-4.543],[-.621,-4.259],[-.635,-4.203],[-1.595,-4.122]]);
        if(far)continue;
        for(const [back,sign] of [[-.619,-1],[2.368,1]]){
          for(let k=sign===1?0:23;k<51;k++){
            const s=-1.926+k*.096,t=back+sign*.023;
            stick(at(s,t,b+.03),at(s,t,7.5),.037,k%4===0?0x4f2524:0x7a4439);
          }
          stick(at(sign===1?-1.99:.234,back,7.42),at(3.043,back,7.42),.15,0x97452d,12);
        }
        for(let k=0;k<21;k++)stick(at(.225,-.579+k*.098,b+.032),at(.225,-.579+k*.098,7.478),.041,0x6a3d32);
        for(let k=0;k<20;k++)stick(at(-1.669+k*.097,1.424,b+.032),at(-1.669+k*.097,1.424,7.486),.038,0x744338);
        // Flecks of paint beyond the plaster line and a small old meter.
        for(let l=0;l<21;l++){
          const w=.08+.27*rand(l+4);
          panel(f,-w/2+.037,h+2.06+l*.22,w,.236,.034,0x2a9ede,11);
        }
        // Old panes have different tints and replaced sections, set into
        // a single blue transom with a hand-cut scalloped top rail.
        const sill=h+b+1.938,blueTrim=0x3799d4;
        panel(f,1.799,sill,3.523,1.895,.12,blueTrim,12);
        panel(f,1.798,sill+.026,3.471,1.631,.151,0x48b4e5);
        const glass=[0x384750,0x36454b,0x324453,0x546372,0x47535c,0x3e4c54,0x24343b];
        for(let col=0;col<9;col++)for(let row=0;row<4;row++){
          const seed=col*19+3*row,mid=.253+col*.382,base=sill+.064+row*.399;
          const tint=col===8||col===7&&row>2?0x080d12:glass[floor(rand(seed)*glass.length)];
          panel(f,mid,base,.329,.344,.17,shade(tint,row===3?1.18:.91));
          panel(f,mid,base+.008,.294,.31,.183,shade(tint,.798+row*.118));
          panel(f,mid,base-.009,.346,.019,.19,0x1c719e);
          if(rand(seed+.13)>.53)panel(f,mid-.158,base,.013,.342,.185,0x93aaad);
        }
        panel(f,1.136,h+b-.402,1.842,1.129,.061,0x439dd3,1);
        for(let j=0;j<20;j++){
          const dx=.08+.154*rand(j),y=h+b-.402+j*.056;
          polygon(1,shade(0x439dd3,.981+rand(j+1)*.063),[
            f.at(.225,y,.062),f.at(.221-dx,y+.01,.062),
            f.at(.147-dx*.623,y+.059,.062),f.at(.227,y+.057,.062)]);
        }
        panel(f,1.02,h+b+.714,1.921,1.232,.066,0x99a9b5,1);
        for(let l=0;l<4;l++){
          panel(f,1.02,h+b+.714+l*.303,1.921,.299,.073,shade(0x9caeb9,.914+rand(l)*.097),1);
          panel(f,1.02,h+b+.714+l*.303,1.921,.011,.081,0x738486);
          for(const s of [.126,1.919])panel(f,s,h+b+.751+l*.303,.019,.016,.083,0x644d43);
        }
        stick(f.at(-.087,h+7.008,.16),f.at(3.76,h+7.008,.16),.34,0x8e482f,12,.124);
        stick(f.at(.047,h+b+.701,.093),f.at(2.048,h+b+.691,.093),.104,0x73999e,10,.066);
        for(let j=0;j<7;j++){
          const start=.063+j*.494;
          for(let k=0;k<7;k++){
            const crest=t=>f.at(start+t*.453,h+6.781+.127*sin(t*PI),.168);
            stick(crest(k/7),crest((k+1)/7),.031,0x175c88);
          }
        }
        panel(f,2.779,h+b,1.422,1.938,.155,0x4ab4e4,12);
        for(let l=0;l<2;l++)for(let m=0;m<2;m++){
          const mid=2.431+l*.694,base=h+b+.118+m*.881;
          panel(f,mid,base,.586,.779,.179,0x136b97,12);
          panel(f,mid,base+.051,.507,.712,.191,0x42aff2,12);
          panel(f,mid,base+.034,.531,.022,.196,0x75bde6);
          for(let k=0;k<8;k++){
            const dx=(k%2?-.271:.267),y=base+.072+rand(mid+k)*.641;
            panel(f,mid+dx,y,.011,.017+.069*rand(y),.197,rand(k)>.5?0x81b3c9:0x735b42);
          }
        }
        panel(f,2.03,h+b+1.754,.188,.239,.216,0xb19c58);
        panel(f,2.031,h+b+1.793,.147,.089,.224,0x615439);
        panel(f,2.026,h+b+1.809,.114,.05,.235,0xb9b295);
        panel(f,2.091,h+b+2.061,.071,.743,.213,0x2384ba);
        panel(f,2.745,h+b+.759,.047,.142,.257,0x152637);
        stick(f.at(2.772,h+b+.039,.066),f.at(2.772,h+b+.039,.403),1.497,0x873519,12,.055);
        wire(f.at(2.03,h+b+1.966,.242),f.at(.726,h+6.985,.321),.493,steel);
        wire(f.at(2.03,h+b+1.91,.233),f.at(2.209,h+6.993,.261),.552,steel);
        wire(f.at(2.03,h+b+1.976,.219),f.at(1.524,h+6.976,.263),.741,steel,.01);
        for(let l=0;l<=n;l+=2){
          const d=start+(end-start)*l/n,Y=b-.17*(n-l);
          stick(at(-.54,d,Y),at(-.54,d,Y+.9),.041,blue);
        }
        stick(at(-.54,start,b+.9-.17*n),at(-.54,end,b+.9),.052,blue);
        stick(at(-.54,-1.882,b+.9),at(-.54,-depth-.086,b+1.003),.049,blue);
        for(let k=0;k<10;k++){
          const d=-4.244-.249*k,Y=2.047+.217*k;
          stick(at(-1.641,d,Y),at(-1.641,d,Y+1.091),.035,0x933d29);
          stick(at(-2.817,d,Y-.142),at(-1.632,d,Y-.142),.256,pebbles[k%6],13,.246);
          if(k<4)stick(at(-1.735,d,1.546+(Y-1.534)*.5),at(-1.631,d,1.546+(Y-1.534)*.5),.256,pebbles[(k+3)%6],13,Y-1.534);
        }
        stick(at(-1.641,-4.244,3.138),at(-1.641,-6.485,5.091),.063,0xa44a35);
        stick(at(-1.641,-4.244,2.047),at(-1.641,-6.485,4),.061,0x973821);
        // A low storeroom behind the return flight, with a timber
        // soffit and the diagonal gutter under the outside handrail.
        const recess=plane(-2.128,-7.497,-2.128,-4.821);
        polygon(12,0x130f0a,[at(-2.128,-7.497,1.221),at(-2.128,-4.821,1.221),
          at(-2.128,-4.821,2.747),at(-2.128,-7.497,3.951)]);
        for(let k=0;k<14;k++)panel(recess,.137+.173*k,h+1.726,.171,2.126-.083*k,.034,shade(0x1d1611,.66+.256*rand(k)),12);
        stick(at(-1.622,-5.098,1.921),at(-2.834,-5.098,1.921),.217,0x1e1814,13,1.773);
        stick(at(-1.618,-5.286,1.623),at(-1.618,-5.286,2.958),.152,0x291e18,12);
        stick(at(-1.563,-5.24,2.736),at(-1.563,-6.197,3.291),.188,0x392b24,12,.169);
        stick(at(-1.622,-7.314,2.663),at(-2.834,-7.314,2.663),.251,0x5e4936,13,2.61);
        for(const s of [-1.527,-2.278,-2.751]){
          stick(at(s,-7.527,3.999),at(s,-4.968,2.758),.167,0x37291b,12,.162);
        }
        polygon(12,0x453123,[at(-1.357,-7.51,4.061),at(-1.357,-4.981,2.797),at(-2.841,-4.981,2.797),at(-2.841,-7.51,4.061)],null,true);
        stick(at(-1.336,-7.494,4.069),at(-1.336,-4.95,2.801),.126,0x636e71);
        stick(at(-1.336,-4.954,2.799),at(-1.336,-4.954,2.662),.119,0x4c585e);
        stick(at(-1.336,-4.954,2.663),at(-1.129,-4.739,2.551),.118,0x455158);
        for(let j=0;j<7;j++){
          const d=-5.204-j*.31;
          stick(at(-1.661,d,2.98+j*.166),at(-1.33,d,2.896+j*.155),.037,0x3f4544);
        }
        const side=plane(-1.68,-3.96,-1.68,-2.16);
        sash(side,.951,h+4.87,1.186,1.61,.083,0xede8e4,2);
        stick(at(-3.12,-4.01,3.548),at(-1.671,-4.01,3.548),.126,0x5c676b);
        stick(at(-1.691,-4.015,3.548),at(-1.691,-4.015,2.146),.125,0x586365);
        stick(at(-1.691,-4.015,2.146),at(-1.691,-4.178,2.077),.127,0x545e62);
        // Thick, projecting slate courses at the cut in the alley wall.
        for(let k=0;k<14;k++){
          const y=.54+k*.208;
          for(const [s,d,t] of [[1.63,-3.02,1.27],[1.82,-4.4,1.35]]){
            stick(at(s,d,y),at(s-.024,d+t,y+.029),.156+rand(k+1)*.093,pebbles[(k+3)%6],13,.196);
            stick(at(s,d,y),at(s+1.909,d,y-.012),.166+rand(k+4)*.078,pebbles[(k+3)%6],13,.18);
          }
        }
        for(const [s,d,t] of [[1.63,-3.04,3.31],[1.82,-4.4,3.18]]){
          stick(at(s-.091,d,t),at(s-.08,d+1.37,t),.398,0x948671,13,.125);
        }
        // Away from the pink corrugated screen the reveal is rough shale.
        for(let l=0;l<20;l++){
          const y=-.861+.197*l;
          const col=pebbles[floor(rand(l)*6)];
          stick(at(1.363,-1.751,y),at(1.363,.31+rand(l),y),.137+rand(l+19)*.125,shade(col,.66),13,.157);
        }
        for(const sign of [-1,1]){
          stick(at(-.438,sign*1.479,b-.081),at(-.38,sign*1.273,-.93),.119,0x483227,12);
          stick(at(1.196,sign*1.479,b-.081),at(1.172,sign*1.273,-.93),.129,0x4a3728,12);
        }
        for(const [d,H] of [[1.764,2.48],[3.233,1.884],[4.721,1.26],[6.38,.75],[8.014,.133]]){
          for(let k=0;k<4;k++)stick(at(-1.981,d+k*.367,H-.056),at(2.94,d+k*.367,H-.05),.161,0x382a20,12,.136);
        }
        for(const [s,d,y] of [[-.439,3.144,2.362],[-.394,6.212,1.224],[1.804,5.483,1.22],[1.839,7.734,.699]]){
          stick(at(s,d,y),at(s,d,-3.84),.137,0x35271f,12);
          stick(at(s,d,y-.774),at(s+.374,d,y),.098,0x473326,12);
        }
        wire(at(-2.,-3.1,4.415),at(2.94,-1.64,4.791),.361,steel,.017);
      }
      if(far)continue;
      for(let j=-depth;j<depth;j+=.365)stick(at(-left,j,b-.069),at(right,j,b-.086),.172,wood,12,.162);
      for(const j of [-.79,.79])stick(at(j,-depth,b-.154),at(j,depth,b-.157),.151,dark,12,.098);
    }
  }
  function terrainSampler(g,soil,left,right,near,far){
    // Neighbouring lots may contribute a second, tiny patch with the same material.
    const geo=g.children.filter(o=>o.material===soil).sort((a,b)=>b.geometry.index.count-a.geometry.index.count)[0]?.geometry;
    if(!geo)return;
    const p=geo.attributes.position,I=geo.index.array,ox=g.position.x,oz=g.position.z;
    const triangles=new Map();
    for(let i=0;i<I.length;i+=3){
      const a=I[i],b=I[i+1],c=I[i+2];
      const x=ox+p.getX(a),z=oz+p.getZ(a);
      if(x<left||x>right||z<near||z>far)continue;
      const X=ox+p.getX(b),Z=oz+p.getZ(b),u=ox+p.getX(c),v=oz+p.getZ(c);
      cells(triangles,min(x,X,u),max(x,X,u),min(z,Z,v),max(z,Z,v),[x,z,p.getY(a),X-x,Z-z,p.getY(b),u-x,v-z,p.getY(c)]);
    }
    return (x,z)=>{
      for(const [a,b,y,u,v,Y,r,s,H] of triangles.get(cell(x,z))||[]){
        const d=u*s-v*r,k=((x-a)*s-(z-b)*r)/d,j=((z-b)*u-(x-a)*v)/d;
        if(k>=-.0001&&j>=-.0001&&k+j<1.0001)return y+k*(Y-y)+j*(H-y);
      }
    };
  }
  // Lay broken flagstones directly onto the surveyed triangles. There are
  // no floating ribbons. The same tops serve the walker's step solver.
  function lanes(g,soil,key,{polygon,shade,stick},plant){
    if(!packets[key])return;
    const ox=g.position.x,oz=g.position.z;
    const bed=terrainSampler(g,soil,55,265,120,452);if(!bed)return;
    let seed=5;
    const random=()=>rand(++seed),bushes=[];
    function green(x,z,w,h){
      if(tile(x,z)!==key||trail(x,z)<.779)return;
      if(x>149.73&&x<152.81&&z>203.5&&z<206.7)return;
      const y=bed(x,z);
      if(y!=null)bushes.push([x-ox,y-.089,z-oz,w,h]);
    }
    // Narrow retaining walls between the two independent climbs below
    // the arcade, stepped into the surveyed hillside, clear of the lanes.
    const terraces=[
      [[115.5,345.6],[119.3,348.6],[122.4,350.9],[124.9,349.4]],
      [[117.9,342.5],[121.8,344.6],[124.6,348.4],[126.9,346.7]],
      [[120.8,336.4],[123.9,339.4],[126.1,342.8],[127.9,344.1]],
      [[112.2,348.1],[116.9,351.3],[119.4,351.8]],
      [[101.3,337.8],[103.2,341.9],[109.7,346.4]],
      [[108.6,358.3],[112.1,359.4],[114.3,360.5],[117.6,357.7]],
      [[92.1,338.7],[95.7,342.8],[100.7,345.6],[103.9,346.3]],
      [[98.2,319.2],[104.2,320.8],[108.4,324.8],[111.5,325.7]],
      [[111.8,334.8],[116.1,334.1],[121.7,335.1],[124.9,337.9]],
      [[113.4,327],[116.2,326.6],[117.4,324.5],[121.9,325.6]]
    ];
    if(key===tile(120,347))for(const wall of terraces)for(let k=1;k<wall.length;k++){
      const [x,z]=wall[k-1],[X,Z]=wall[k],L=hypot(X-x,Z-z),u=(X-x)/L,v=(Z-z)/L;
      const n=Math.ceil(L/1.125);
      for(let j=0;j<n;j++){
        const t=L*(j+.5)/n,a=x+u*t,b=z+v*t;
        if(trail(a,b)<1.879)continue;
        const A=bed(a,b);if(A==null)continue;
        const step=L/n*.526,top=A+1.145+.421*rand(x+t);
        const pt=(s,d,y)=>[a+u*s-v*d,y,b+v*s+u*d];
        stick(pt(-step,0,top-1.446),pt(step,0,top-1.446),.569,shade(0x8e7c63,.856+rand(t+x)*.282),1,2.904);
        stick(pt(-step,.02,top),pt(step,.02,top),.632,0x867862,13,.131);
        for(let l=0;l<4;l++){
          const [sx,,sz]=pt(3*rand(a+l)-1.5,rand(a+l+.17)*3.31-1.527,0);
          green(sx,sz,.857+1.866*rand(sx),.61+1.699*rand(sz));
        }
      }
    }
    // Weeds grow at the base of each wall, not through the footpath.
    for(const house of houses)if(house.key===key){
      const poly=house.poly;
      for(let j=0;j<poly.length;j++){
        const [x,z]=poly[j],[X,Z]=poly[(j+1)%poly.length],L=hypot(X-x,Z-z);
        if(!L)continue;
        for(let s=.38;s<L;s+=1.392){
          const t=.148+.368*rand(x+s),a=x+((X-x)*s-(Z-z)*t)/L,b=z+((Z-z)*s+(X-x)*t)/L;
          if(rand(a+b)<.293)continue;
          green(a,b,.513+1.31*rand(b),.277+.914*rand(a));
        }
      }
    }
    // Worn earth below the tree links the lower landings of routes 4 and 8.
    if(key===tile(102,350)){
      const track=[[103.6,350.4],[101.3,350.1],[100.15,352.7],[100.68,356.9],[102.47,360.8],[105.4,363.4],[107.92,365.33]];
      let prev;
      for(let i=1;i<track.length;i++){
        const [x,z]=track[i-1],[X,Z]=track[i],n=Math.ceil(hypot(X-x,Z-z)*2);
        for(let j=0;j<n+(i===track.length-1);j++){
          const u=x+(X-x)*j/n,v=z+(Z-z)*j/n;
          const section=[-1,0,1].map(s=>{
            const w=s*(.71+.288*rand(u+s)),a=u+w*(Z-z)*2/n,b=v-w*(X-x)*2/n;
            return [a,bed(a,b)+.037,b];
          });
          if(prev)for(let k=0;k<2;k++)polygon(13,shade(0x796348,.895+.17*rand(u+k)),
            [prev[k],section[k],section[k+1],prev[k+1]],null,true);
          prev=section;
        }
      }
    }
    for(const route of paths)for(let k=1;k<route.length;k++){
      const [x,z,y]=route[k-1],[X,Z,Y]=route[k],dx=X-x,dz=Z-z,L=hypot(dx,dz);
      if(!L)continue;
      const U=dx/L,V=dz/L;
      const count=Math.ceil(max(L/.62,abs(Y-y)/.167));
      for(let j=0;j<count;j++){
        const span=L/count,along=(j+.5)*span,ax=x+along*U,az=z+along*V;
        seed=100000*paths.indexOf(route)+1000*k+23*j;
        const split=random()>.26,offset=random()*.59-.295;
        if(tile(ax,az)!==key)continue;
        const mid=bed(ax,az);if(mid==null)continue;
        const position=(t,w)=>[ax+U*t-V*w,az+V*t+U*w];
        const steep=abs(Y-y)/L>.23;
        const borders=[-.69-random()*.26,...split?[offset]:[],.75+random()*.24];
        // Recess the darker bedding between slabs. Overlap the next course
        // and close the downhill edges where the ground breaks away.
        const under=(d,w)=>{
          const [a,b]=position(d*span,w);
          return [a,(bed(a,b)??mid)+.024,b];
        };
        const rim=[under(-.509,-.863),under(-.509,.851),under(.509,.851),under(.509,-.863)];
        polygon(13,0x726450,rim,null,true);
        for(const i of [0,1,2,3]){
          const a=rim[i],b=rim[(i+1)%4];
          polygon(13,0x695941,[a,b,[b[0],b[1]-.47,b[2]],[a[0],a[1]-.47,a[2]]]);
        }
        if(az>301&&abs(Y-y)/L>.264){
          // A continuous stone apron catches the outside edges of each
          // course on the transverse slope, even at the turn of a lane.
          for(const side of [-1,1]){
            const [sx,sz]=position(0,side*1.432);
            if((bed(sx,sz)??mid)>mid+.071||trail(sx,sz)<1.07)continue;
            const edge=side*.987;
            const q=(s,w)=>{const [x,z]=position(s*span,w);return [x,mid+.171+s*(Y-y)/count,z]};
            const a=q(-.547,edge),b=q(.547,edge);
            polygon(1,0x554735,[a,b,[b[0],b[1]-1.561,b[2]],[a[0],a[1]-1.561,a[2]]],[span,1.561]);
            polygon(13,0x776853,[a,b,q(.547,side*.769),q(-.547,side*.769)],null,true);
          }
        }
        for(let l=1;l<borders.length;l++){
          if(random()<.109&&!steep)continue;
          const left=borders[l-1]+.015,right=borders[l]-.014;
          const tunnel=az>209&&az<221.5&&abs(ax-149)<1.531?min(1,(az-209)*.49,(221.5-az)*.36):0;
          const stair=steep&&az>350&&az<362&&ax>114&&ax<128;
          const shadow=stair?.57+.24*rand(floor(ax*.8)+l)+.09*sin(az*2):1;
          const tint=shade([0x957f63,0xb7aa95,0x867365,0xaa9883][floor(random()*4)],(.92+.19*random())*(1-.45*tunnel)*shadow);
          const mark=.052+.041*random();
          function pt(t,s){
            const [a,b]=position(t,s),Y=bed(a,b)??mid;
            return [a,Y+mark+min(.055,max(-.055,(mid-Y)*(steep?.64:.23))),b];
          }
          const r=span*(.461+random()*.037);
          const c=min(.12,(right-left)*.29,r*.48),e=.25+.7*random();
          const face=[pt(-r,left+c*e),pt(-r+c*.21,right-c),pt(-r+c*e,right),pt(r-c,right-c*.11),
            pt(r,right-c*.72),pt(r-c*.26,left+c),pt(r-c*.99,left),pt(-r+c*e,left+.015)];
          // Keep the original fan and collision heights. Clipped corners
          // may otherwise give the whole tread a near-vertical normal.
          const kind=abs(Y-y)/L>.68?13:3;
          polygon(kind,tint,[face[0],face[1],face[2]],null,true);
          polygon(kind,tint,[face[0],face[2],face[3],face[4],face[5]],null,true);
          polygon(kind,tint,[face[0],face[5],face[6],face[7]],null,true);
          for(let l=0;l<face.length;l++){
            const a=face[l],b=face[(l+1)%face.length];
            polygon(13,shade(tint,.596),[a,b,[b[0],b[1]-.326,b[2]],[a[0],a[1]-.326,a[2]]]);
          }
        }
        const side=random()>.5?1:-1;
        if(random()<.474){
          const [a,b]=position(0,side*(.91+.46*random()));
          green(a,b,.298+random()*.893,.224+random()*.642);
        }
        if(random()<.52){
          const s=.68+.45*random(),l=.09+.115*random();
          const [a,b]=position(0,s*side),y=bed(a,b);
          if(y!=null){
            const light=shade(0x8c7c65,.83+.28*random());
            const vertex=(t,w,h)=>{const [x,z]=position(t*l,s*side+w*l);return [x,y+h*l,z]};
            const p=[vertex(-.68,.37,-.31),vertex(-.39,-1,-.28),vertex(.51,-.82,-.26),vertex(.48,.81,-.28)];
            const tip=vertex(.011,.026,.64);
            for(let k=0;k<4;k++)polygon(13,light,[p[k],p[(k+1)%4],tip],null,true);
          }
        }
      }
    }
    plant?.(g,2,bushes);
  }
  return {packets,clear,houses,grade,stone,build,lanes,paths,crossings,terrainSampler};
})();
