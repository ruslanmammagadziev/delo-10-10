// Kubachi family house. Local +z faces the camera, y=0 is the upper doorstep.
// The two visible residential levels share one steeply terraced foundation.
window.KubachiEstate=(()=>{
  const {sin,cos,abs,min,max,hypot,PI}=Math,tau=2*PI;
  const ramp=(lo,hi,t)=>{const v=max(0,min(1,(t-lo)/(hi-lo)));return v*v*(3-2*v)};
  // A + 1, local metres. The porch and the walkable leaf share an axis.
  const garage=Object.freeze({u:3.74,v:18.06,half:2.61,depth:5.36,sill:-1.985,top:2.54});
  const layout=Object.freeze({garage,depth:12,gx:-4.25,gz:12.12,cx:-.36,cz:12.215,
    hingeX:1.956,hingeZ:8.52,gateWidth:1.127,wx:-.501,wz:1.78,
    hutX:4.23,hutZ:10.61,wallX:-8.77,cowX:3.87,cowZ:5.39,teaX:14.52,teaZ:2.08,teaY:-5.32});
  const {depth,gx,gz,cx,cz,hingeX,hingeZ,gateWidth,wx,wz,hutX,hutZ,wallX,cowX,cowZ,teaX,teaZ,teaY}=layout;
  const passage=hingeX+gateWidth/2,upper=-1.53;
  // Separate access below the recessed west window. All coordinates are
  // relative to the upper doorstep, including the cut in the terrain tile.
  const sideEntry={l:-7.85,r:-6.32,mouth:-1.16,apron:3.08,sill:-1.428,head:.647,
    back:-4.78,near:-3.068,inner:-6.024,end:-2.27,far:-8.326,base:-2.47,ceiling:-.18};
  const descent=6,run=(sideEntry.mouth-sideEntry.near)/descent;
  // Down the stairs (-Z), right along the passage (+X), left into the
  // house (-Z). The swinging leaf is on the room side of the reveal.
  const firstX=-4.43,doorL=firstX-.679,doorR=firstX+.679;
  const pivotX=doorL+.051,pivotZ=sideEntry.back-.236,leafSpan=doorR-pivotX-.048;
  const lobbyZ=(pivotZ+sideEntry.far)/2,hallZ=(sideEntry.back+sideEntry.near)/2;
  function sideSole(z){
    const f=min(descent,max(0,Math.ceil((sideEntry.mouth-z)/run)));
    return sideEntry.sill+(sideEntry.base-sideEntry.sill)*f/descent;
  }
  function soffit(z){
    const {head,mouth,ceiling}=sideEntry;
    return head+(ceiling-head)*min(1,max(0,(mouth-z)/(run*descent)));
  }
  // One continuous bend. The grass on the uphill side ends at the outer string.
  const turns=18,radius=2.36,inner=radius-.70,outer=radius+.70,angle=PI/(2*turns);
  const arc=(r,j,y)=>[cx-r*cos(j*angle),y,cz-r*sin(j*angle)];
  const shoulder=Array.from({length:turns+1},(_,j)=>arc(outer,j,upper));
  const turf=[[-4.91,5.245,.525,8.52],[-4.91,8.52,.525,cz-outer],
    [-4.91,cz-outer,cx-outer,12.05],[-2.17,.078,wx,5.245]];
  // Tangent from the existing dirt road, round the shoulder of the hill,
  // and descend into the lane below the house. Signed lateral offset in metres.
  function lane(x,z){
    const dx=x+1.96,dz=z-17.59;
    if(dz>0)return [x-1.59+.142*dz,upper-.697-.207*dz];
    if(dx<0)return [14.04-z,upper-.039*(x-gx)];
    const bend=Math.atan2(dx,-dz);
    return [hypot(dx,dz)-3.55,upper-.039*(-1.96-gx)-.387*bend];
  }
  // Keep both ends of the hillside in their original grade, especially
  // the neighbour below the orchard. A walkable shelf runs along the beds.
  function orchard(x,z){
    const edge=8.07-.254*max(0,x-12);
    return (1-ramp(-5.9,-11.9,z))*(1-ramp(edge,edge+4.29,z))*(1-ramp(18.2,30,x));
  }
  function orchardY(x,z){
    const bench=1-ramp(2.05,3.21,max(abs(x-teaX),abs(z-teaZ)));
    const bank=teaY-.242*max(0,x-15.9)-.112*max(0,x-17.1)-.131*max(0,-z-1.5);
    const h=bank+(teaY-bank)*bench+.057*sin(.96*x)*cos(1.54*z)*(1-bench);
    // Level two small patches without flattening the slope below the garden.
    const grill=1-ramp(1.34,2.1,hypot(x-17.79,z-1.04));
    const bed=1-ramp(.95,1.42,hypot(x-18.66,z-4.17));
    return h+(-5.73-h)*grill+(-6.1-h)*bed;
  }
  // Street-level landing, then a short descent along the INSIDE face
  // of the gate. The lawn slopes up gently towards the porch. The open
  // curved flight alongside the gate is a separate route to the orchard.
  const gateDrop=1.032,stepsX=-5.66,stepsZ=10.612;
  function lawn(x,z){
    const towardHouse=(1-ramp(4.79,7.36,z))*ramp(-7.23,-5.51,x)*(1-ramp(-3.17,-1.27,x));
    const depression=ramp(6.41,10.36,z)*(1-ramp(-4.22,-3.42,x));
    return upper+.468*towardHouse-gateDrop*depression;
  }
  function entryFloor(x,z){
    if(x>=-7.644&&x<=-3.63&&z>=stepsZ&&z<=12.228)
      return upper-.172*min(6,max(0,Math.ceil((stepsX-x)/.304)));
    if(x> -8.513&&x<=-3.424&&z>=4.766&&z<=12.04)return lawn(x,z);
  }
  function grade(x,z,base){
    const main=(1-ramp(0,3.25,max(x-10.34,-depth-.69-z,z-10.51)))*ramp(-10,-8.17,x);
    const wing=ramp(7.96,9.1,z)*ramp(-10.65,-9.53,x)*(1-ramp(0,2.13,max(x-9.75,z-13.74)));
    const mask=max(main,wing);
    const garden=x>9.6?orchard(x,z)*ramp(9.6,10.4,x):0;
    if(!garden&&!mask&&(z<10.8||z>24.6||x>7.8))return base;
    const lower=-5.10;
    const pit=ramp(6.76,7.21,z)*ramp(-4.097,-3.776,x);
    const underWell=ramp(-1.98,-1.52,x)*(1-ramp(.768,1.165,abs(z-wz)));
    const drop=max(pit,underWell,ramp(-.952,-.526,x));
    const backCut=ramp(-depth+2.65,-depth+.28,z)*ramp(-8.14,-6.18,x)*ramp(.15,-.77,x);
    const soil=lawn(x,z)+(lower-upper)*drop-1.71*backCut+.026*sin(z*2.43+x)*sin(x*3.8-z);
    let support=soil;
    // Feather the grass under the sod instead of cutting a channel along it.
    for(const [l,t,r,b] of turf){
      const d=min(x-l-(l< -4?.37:0),r-x,z-t,b-z);
      if(d>-.15)support=min(lawn(x,z)+.011-.058*ramp(-.15,.19,d),support);
    }
    if(x< -1.7&&x> -8.51&&z<3.91&&z>sideEntry.far-.62){
      // Sink the coarse soil just under the paving, including a margin for
      // oblique triangles crossing a riser. Blend back inside solid walls.
      const {l,r,mouth,back,near,inner,end,apron,sill,base:floor,far}=sideEntry;
      const cut=min(x-l,r+.565-x,z-back,apron-.28-z);
      const hall=min(x-l,end-x+.12,z-back+.12,near+.14-z);
      const room=min(x-inner+.12,end-x+.12,z-far+.12,back+.12-z);
      const inset=max(cut,hall,room);
      const bed=sill+(floor-sill)*max(ramp(mouth+.54,mouth-.48,z),ramp(r-.22,r+.25,x)*ramp(mouth+.12,mouth-.34,z));
      support+=(bed-.105-support)*ramp(-.46,-.08,inset);
    }
    const y=base+(support-base)*mask;
    if(garden){
      const soil=base+(orchardY(x,z)-base)*orchard(x,z);
      return y+(soil-y)*ramp(9.6,10.4,x);
    }
    if(z<10.8||x>7.8||z>=24.6)return y;
    const [d,h]=lane(x,z);
    const across=ramp(-11.73,-9.66,x)*(1-ramp(21.7,24.6,z));
    const verge=1-ramp(1.93,d<0?4.36:4.13,abs(d));
    // Keep the cut behind the masonry, including interpolated soil on
    // oblique grid edges. The last cap overlaps the street by a palm.
    const cut=ramp(12.111,12.203,z);
    // Carry the earth up to the base of the fence at the inside of the turn.
    const bank=(1-ramp(1.33,3.85,x))*ramp(-4.26,-3.82,x)*(1-ramp(12.41,13.72,z));
    const strength=across*max(cut,1-ramp(-4.02,-3.69,x))*max(bank,verge)*ramp(11.46,11.98,z);
    const road=h-.018*(z-12.19)-.011*abs(d)+.013*sin(2.41*x+z)*sin(z*2.38);
    const hollow=ramp(15.82,17.09,z)*(1-ramp(17.22,19.35,z))*ramp(-10.24,-8.25,x)*(1-ramp(-3,.51,x));
    const margin=y+(min(y,upper-.018)-y)*hollow;
    return margin+(road-margin)*strength;
  }
  // Write the same clays and greens as the surrounding road into the tile,
  // including two shallow wheel tracks and an irregular, feathered shoulder.
  const track=z=>1.108+(passage-1.108)*ramp(1.52,8.3,z)+.118*sin((z-wz)*1.56)*ramp(8.25,6.34,z);
  function tintGround(rgb,i,x,z){
    let f=0,col;
    if(z>10.91&&z<24.6&&x<6.9){
      const [d]=lane(x,z),noise=.091*sin(3*x+.67*z)+.069*sin(z*5+x*1.32);
      f=(1-ramp(1.54,2.245,abs(d)+noise))*ramp(11.97,12.27,z)*ramp(-11.6,-9.48,x)*(1-ramp(21,24.6,z));
      const wheel=1-ramp(.09,.247,abs(abs(d+noise*.42)-.796));
      const k=1-.154*wheel+noise*.24;
      col=[168*k,137*k,102*k];
    }else if(x>wallX&&x<.63&&z>3.22&&z<=10.91){
      f=ramp(3.22,5.35,z)*ramp(wallX,wallX+.33,x);
      col=[74,113,52];
    }
    if(x>wallX&&x< -5.55&&z>2.86&&z<6.78){
      const worn=abs(x+7.03-.32*(z-3.24)+.08*sin(z*5))+.084*sin(x*9+z*7);
      const foot=(1-ramp(.29,.91,worn))*(1-ramp(3.21,6.65,z));
      f=max(f,foot);col=[83+69*foot,110+17*foot,54+41*foot];
    }
    if(x>-.12&&x<4.5&&z>.39&&z<11.38){
      const a=hypot(x-track(z),max(0,1.32-z,z-10.46));
      const b=hypot(z-10.47-.056*sin(x*1.62),max(0,.48-x,x-4.28));
      const c=hypot(z-wz,max(0,.056-x,x-1.15));
      const wobble=.046*sin(x*6.93+z*3.8)+.064*sin(z*6.81-x);
      const path=1-ramp(.191,.611,min(a,b,c)+wobble);
      if(path>0){f=path;col=[152,119,87]}
    }
    if(x>6.41&&x<27&&z>-10&&z<8.5){
      const path=hypot(z-(7.44-3.85*ramp(9.92,15.32,x)+.146*sin(x*1.79)),max(0,7.68-x,x-14.91));
      const loop=hypot(x-teaX,z-teaZ);
      const slope=hypot(z-(3.79-.47*(x-15)+.58*sin(x*1.06)),max(0,15-x,x-22));
      const g=orchard(x,z)*ramp(9.34,11.86,x);
      const k=1+.065*sin(x*3.8+z*4.1)+.029*sin(x*9.1+z);
      const dust=(1-ramp(.243,.718,min(path,loop-1.351,slope)+(k-1)*1.27))*ramp(6.41,7.98,x);
      f=max(dust,.92*g);
      col=[85+(145-85)*dust,116+2*dust,53+31*dust].map(v=>v*k);
    }
    if(f>0)for(let j=0;j<3;j++)rgb[i+j]=Math.round(rgb[i+j]+(col[j]-rgb[i+j])*f);
  }
  function build(T,scene,{x:X,y:Y,z:Z,a=0,rooms,terrain,loader,climate}){
    const root=new T.Group(),cc=cos(a),ss=sin(a);
    const point=(x,z,y=0)=>new T.Vector3(X+x*cc-z*ss,Y+y,Z+x*ss+z*cc);
    const local=(x,z)=>[(x-X)*cc+(z-Z)*ss,(z-Z)*cc-(x-X)*ss];
    root.name='Семейный дом';root.position.set(X,Y,Z);root.rotation.y=-a;scene.add(root);
    const short=new T.Group(),long=new T.Group();root.add(short,long);
    // Surface channels: positive values control weathering, negative values are glazing.
    const stoneMap={value:new T.DataTexture(new Uint8Array([149,142,136,255]),1,1)},gritMap={value:stoneMap.value};
    stoneMap.value.needsUpdate=true;
    if(loader||typeof document!=='undefined'){
      loader=loader||new T.TextureLoader();
      for(const [name,uniform] of [['limestone',stoneMap],['grit',gritMap]]){
        loader.load('highland/scape/'+name+'.webp?v=15',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;uniform.value=t});
      }
    }
    const night={value:.1},lamps={value:new T.Vector2(1,1)};
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.customProgramCacheKey=()=>'estate-weathered-v3';
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{estateStone:stoneMap,estateGrain:gritMap,estateDusk:night,estateLamps:lamps});
      s.uniforms.estateClimate=climate||{value:new T.Vector4(0,0,0,0)};
      const common='varying vec3 ePos; varying vec2 eUV; varying float eWear,eUp;uniform vec4 estateClimate;\n';
      s.vertexShader=common+'attribute float wear;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        eWear=wear;ePos=position;eUp=abs(normal.y);
        vec3 n=abs(normal);
        eUV=n.y>max(n.x,n.z)?position.xz:n.x>n.z?position.zy:position.xy;
      `);
      s.fragmentShader=common+'uniform sampler2D estateStone,estateGrain;uniform float estateDusk;uniform vec2 estateLamps;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        // Keep a continuous course across bevels on the dry wall.
        vec2 q=eUV;
        if(ePos.x>-.524&&ePos.x<-.325&&ePos.y< -1.53&&ePos.z>2.385&&ePos.z<5.35)
          q=ePos.zy;
        vec3 m=texture2D(estateStone,q*.371+vec2(.2,.6)).rgb;
        vec3 g=texture2D(estateGrain,q*1.31).rgb;
        float wear=max(0.,eWear);
        vec3 p=ePos;
        if(eWear>0.){
          float fine=dot(g-vec3(.46),vec3(.326,.643,.257));
          float grit=dot(m-vec3(.46),vec3(.326,.643,.257));
          float drip=texture2D(estateStone,vec2(1.47*q.x,.146*q.y)).g-.49;
          float damp=1.-smoothstep(-5.77,-4.11,p.y+grit*.53);
          diffuseColor.rgb*=1.+wear*clamp(.64*grit+.59*fine+.237*drip,-.48,.39);
          diffuseColor.rgb*=1.-.213*damp*wear;
          float wet=smoothstep(.067,.221,m.g-g.b)*wear;
          float stain=smoothstep(.03,.231,drip)*smoothstep(.025,.237,grit);
          diffuseColor.rgb*=1.-.121*stain-.104*wet;
          if(p.z>12.03&&p.z<12.29&&p.x>-5.9&&p.x<-3.69&&p.y> -1.54&&p.y<.416){
            float scale=grit*.137+fine*.169+drip*.123;
            float bottom=1.-smoothstep(-1.522,-1.172,p.y-scale);
            float oxidised=1.-smoothstep(-1.509,-1.404,p.y-scale*1.31);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.887,.82),bottom*.85);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.505,.236,.116),oxidised*.935);
          }
          if(p.x>6.03&&p.x<11.09&&p.y>-.12&&p.y<.03){
            // The deck is a patchwork of welded sheets. Suppress masonry
            // sampling here. Broad worn-through patches follow the seams.
            vec2 tile=fract((p.xz-vec2(6.005,.09))/vec2(1.694,1.99));
            float joint=min(min(tile.x,1.-tile.x),min(tile.y,1.-tile.y));
            float age=texture2D(estateGrain,p.xz*.137).g-.45;
            float patina=texture2D(estateGrain,p.zx*.351).r-.43;
            float noise=dot(texture2D(estateGrain,p.xz*2.85).rgb-vec3(.47),vec3(.45,.49,.21));
            vec2 worn=(p.xz-vec2(8.92,-7.763))*vec2(1.43,.93);
            float peeled=1.-smoothstep(.32,.54,length(worn)+.85*patina+.42*noise+.144*sin(p.z*11.51));
            float scuffs=smoothstep(.052,.19,.51*age+.19*patina+.041*noise+.067*(1.-smoothstep(.0,.14,joint)));
            vec3 paint=mix(vColor.rgb,vec3(.217,.144,.105),scuffs*.46);
            paint=mix(paint,vec3(.166,.152,.135),peeled*.765);
            float seam=1.-smoothstep(.001,.006+fwidth(joint),joint);
            diffuseColor.rgb=paint*(1.+.32*fine+.27*noise-.39*seam);
          }
          if(p.x<-.14&&p.x> -5.68&&p.z>1.31&&p.y>0.&&p.y<3.1)
            diffuseColor.rgb*=.72+.24*smoothstep(.0,1.65,p.z-1.3);
          vec3 left=p-vec3(-6.84,1.79,-.972);
          vec3 right=p-vec3(4.776,1.94,.175);
          float halo=estateLamps.x*1.53/(1.+dot(left,left)*1.59)+estateLamps.y*.39/(1.+dot(right,right)*2.18);
          totalEmissiveRadiance+=vec3(1.,.423,.079)*halo*estateDusk;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.963,1.,.879),smoothstep(.78,.96,g.g)*wear);
          if(eWear>2.9){
            float rim=min(min(p.z,1.127-p.z),min(p.y-.03,1.72-p.y));
            float tone=clamp(.48+grit*1.22+.88*fine+.36*drip,0.,1.);
            float chips=smoothstep(.77,.925,tone+.51*(1.-smoothstep(.0,.057,rim))+.29*(1.-smoothstep(.0,.26,p.y)));
            diffuseColor.rgb=mix(vColor.rgb*(.83+.29*tone),mix(vec3(.089,.031,.018),vec3(.334,.124,.047),tone),chips);
          }
          // The tall retaining wall and the timber canopy shade the passage
          // even on mobile when cascaded shadows are disabled.
          if(p.x< -5.72&&p.x> -8.68&&p.y<3.26&&p.z<3.55&&p.z>-5.){
            float shelter=smoothstep(0.,1.6,3.5-p.z)*smoothstep(-8.68,-8.39,p.x);
            diffuseColor.rgb*=1.-shelter*(.29+.31*smoothstep(-2.2,1.22,1.-p.z))*smoothstep(0.,.26,-5.72-p.x);
            if(p.x> -7.87&&p.x< -6.31&&p.z< -1.14&&p.y< -1.36){
              float side=1.-smoothstep(.48,.78,abs(p.x+7.085));
              // Horizontal flags use the XZ projection. Projected risers
              // stay in shadow so the edges remain visible looking down.
              float tread=1.-smoothstep(.001,.008,length(eUV-p.xz));
              float flight=smoothstep(-3.33,-3.04,p.z);
              totalEmissiveRadiance+=diffuseColor.rgb*vec3(.39,.34,.28)*(.32+.68*side)*tread*(1.+.82*flight);
              totalEmissiveRadiance+=diffuseColor.rgb*vec3(.17,.16,.15)*flight;
            }
          }
          if(p.z< -1.33&&p.z> -8.45&&p.x> -7.97&&p.x< -2.12&&p.y<.38){
            vec3 lamp=p-vec3(-4.21,-.52,${lobbyZ.toFixed(3)});
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.45)*.85/(1.+dot(lamp,lamp)*.84);
            vec3 hallLight=p-vec3(${firstX.toFixed(3)},-.29,${hallZ.toFixed(3)});
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.88,.64,.41)*.8/(1.+dot(hallLight,hallLight));
            if(p.x< -6.24){
              vec2 edge=vec2(p.x+7.08,p.z+3.74);
              totalEmissiveRadiance+=vec3(.16,.087,.039)*smoothstep(-7.91,-6.4,p.x)/(1.+1.7*dot(edge,edge));
            }
          }
        }else if(eWear< -3.1){
          totalEmissiveRadiance=vec3(1.,.766,.421);
        }else if(eWear<-.15){
          float curtain=.46+.31*sin(63.*(q.x+.009*sin(q.y*4.)))+.127*sin(112.*q.x+1.1*q.y);
          float sky=.5+.5*sin(5.*q.y);
          vec3 pane=diffuseColor.rgb*(.68+curtain*.376+.13*sky);
          pane+=vec3(.057,.084,.139)*smoothstep(.25,.9,sky);
          float powered=max(0.,-eWear-1.);
          vec3 lamp=vec3(1.,.519,.096)*(.92+.36*curtain)*min(1.,1.35*powered*estateDusk);
          diffuseColor.rgb=pane;
          totalEmissiveRadiance=pane*.125+lamp;
        }
        if(eWear>=0.&&eUp>.76&&p.y>2.42){
          float drift=estateClimate.y*smoothstep(.76,.97,eUp);
          diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.19*estateClimate.x),vec3(.76,.816,.868)+.117*g,drift*.93);
        }
      `);
    };
    // Batched, indexed submeshes. Individual stones and casements add no draw calls.
    const sets=new Map();let layer='shell';
    function batch(){
      let v=sets.get(layer);
      if(!v){v={p:[],n:[],i:[],c:[],w:[]};sets.set(layer,v)}
      return v;
    }
    let seed=91731;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const pick=values=>values[Math.floor(random()*values.length)];
    const tint=(col,m)=>min(255,max(0,Math.round((col>>16)*m)))*65536+min(255,max(0,Math.round((col>>8&255)*m)))*256+min(255,max(0,Math.round((col&255)*m)));
    let ox=0,oz=0,C=1,S=0;
    const frame=(x=0,z=0,ang=0)=>{ox=x;oz=z;C=cos(ang);S=sin(ang)};
    const sub=(p,q)=>p.map((n,i)=>n-q[i]),cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
    function unit(p){const len=hypot(...p)||1;return p.map(v=>v/len)}
    function face(vertices,col,w=.27){
      const b=batch(),idx=b.p.length/3;
      const [u,v,l]=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
      for(const [x,y,z] of vertices){
        b.p.push(ox+C*x-S*z,y,oz+S*x+C*z);
        b.n.push(C*u-S*l,v,S*u+C*l);b.c.push(col>>16,col>>8&255,col&255);b.w.push(w);
      }
      for(let j=2;j<vertices.length;j++)b.i.push(idx,idx+j-1,idx+j);
    }
    function box(x,y,z,w,h,d,c,wear=.27){
      const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5,k=z-d*.5;
      const A=[l,b,f],B=[r,b,f],D=[l,t,f],E=[r,t,f],F=[l,b,k],G=[r,b,k],H=[r,t,k],I=[l,t,k];
      face([A,B,E,D],c,wear);face([G,F,I,H],c,wear);
      face([F,A,D,I],c,wear);face([B,G,H,E],c,wear);
      face([D,E,H,I],tint(c,1.055),wear);face([F,G,B,A],tint(c,.751),wear);
    }
    function rod(p,q,r,c,n=7,end=r,w=.27){
      const v=unit(sub(q,p)),h=unit(cross(v,abs(v[1])<.92?[0,1,0]:[1,0,0])),s=cross(v,h);
      const lo=[],hi=[];
      for(let j=0;j<n;j++){
        const ang=tau*j/n,dx=h.map((e,i)=>e*cos(ang)+s[i]*sin(ang));
        lo.push(p.map((e,i)=>e+dx[i]*r));hi.push(q.map((e,i)=>e+dx[i]*end));
      }
      for(let j=0;j<n;j++){const k=(j+1)%n;face([lo[j],lo[k],hi[k],hi[j]],c,w)}
      if(r>.045||end>.045||w<0){face(lo.reverse(),c,w);face(hi,c,w)}
    }
    function link(points,r,col,n=6){for(let k=1;k<points.length;k++)rod(points[k-1],points[k],r,col,n)}
    // Unequal beds and chipped corners. Mortar stays behind the bevelled blocks.
    const cream=[0xd6bc8c,0xc2aa83,0xdac398,0xc3b08f,0xbda989,0xc8b08b,0xd6bd9b,0xd9c596,0xcbb183];
    const rubble=[0x847665,0x8f8170,0x766f62,0xa59887,0x9b8e75,0x7d776c,0x998773,0xb1a894,0x997a5c];
    function ashlar(l,r,b,t,z,col,rough=false){
      const h=t-b,w=r-l,chip=min(w*.2,h*.18,(rough?.055:.029)*(.6+random())),ch=()=>chip*(.33+.97*random());
      const proj=(rough?.045:.029)+random()*(rough?.046:.025);
      const ring=[[l+ch(),b],[r-ch(),b],[r,b+ch()],[r,t-ch()],[r-ch(),t],[l+ch(),t],[l,t-ch()],[l,b+ch()]];
      if(rough)for(const corner of ring)corner[1]+=(random()-.5)*chip*.57;
      const corners=ring.map(([u,v])=>[u,v,z-.014]);
      const front=ring.map(([u,v])=>[u+((l+r)/2-u)*min(.19,chip*.68/w),v+((b+t)/2-v)*min(.16,chip*.54/h),z+proj]);
      face(front,col,1);
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        face([corners[j],corners[k],front[k],front[j]],tint(col,.73+.14*random()),1);
      }
    }
    function wall(l,r,b,t,z=0,holes=[],rough=false){
      const rows=Math.max(1,Math.round((t-b)/(rough?.247:.29))),h=(t-b)/rows;
      box((l+r)*.5,(b+t)*.5,z-.061,r-l,t-b,.12,rough?0x564c43:0x695b50,.98);
      for(let j=0;j<rows;j++){
        const bottom=b+j*h,top=bottom+h;
        // The terrace base hides the whole east foundation. Keep its solid
        // backing, without building hundreds of invisible blocks inside it.
        if(ox===6&&S<-.99&&top<-.14)continue;
        for(let a=l;a<r-.026;){
          let width=(rough?.30+random()*.433:.493+random()*.224);
          if(a===l&&j%2)width*=.55;
          const edge=r-a<width+.198?r:a+width;
          const pad=.006+random()*(rough?.012:.005);
          const dark=rough?.813+.341*random():.921+.135*random();
          const shade=(1-.165*ramp(t-.387,t,top))*(j===0?.88:1);
          const inset=holes.some(([x,y,w,h])=>a>x-w/2&&edge<x+w/2&&bottom>y-h/2&&top<y+h/2);
          if(!inset){
            const col=tint(pick(rough?rubble:cream),dark*shade);
            // Only the backing is needed under the road cut and under the porch.
            if((ox===west&&S>.99&&top< -3.94)||(C===1&&z===projection&&top< -1.42)){a=edge;continue}
            if(top< -5.323||ox< -5.6&&oz>16||rough&&top< -2.35&&z<8||C<-.5||S>.5||S<-.5&&top<-.2&&ox>5||S<-.5&&ox===6&&top<.71||z>8||rough&&z<.1&&b< -5){
              // Flat coursing on secondary elevations keeps the below-grade
              // retaining walls cheap without losing mortar in distant views.
              const x=a+pad,u=edge-pad,y=bottom+pad,v=top-pad;
              face([[x,y,z+.022],[u,y,z+.022],[u,v,z+.022],[x,v,z+.022]],col,1);
            }else ashlar(a+pad,edge-pad,bottom+pad,top-pad,z,col,rough);
          }
          a=edge;
        }
      }
    }
    const rust=0x70412e,iron=0x463832,shadow=0x2d2728,slate=0x43494f,edge=0x38383b;
    // Register the upstairs casements while their wall transform is live.
    // The stone shell and the working glass then share the exact same axes.
    const windows=[];
    function win(x,y,z=0,width=1.39,h=1.72,powered=false,casement=0xbcb6a6,inside){
      if(inside){
        const [room,ix,iz,cut=.176]=inside,glass=z+.131;
        windows.push({x:ox+C*x-S*glass,y,z:oz+S*x+C*glass,w:width-.046,h:h-.046,
          angle:Math.atan2(-S,C),room,ix,iz,cut});
      }
      const k=width/2,l=x-k,r=x+k,b=y-h/2,t=y+h/2;
      box(x,y,z+.067,width+.116,h+.097,.052,0x52453b,.8);
      box(x,y,z+.101,width+.013,h+.018,.023,0x26272a,.22);
      const rail=(xs,ys,w,u,color=casement,d=.075)=>box(xs,ys,z+.154,w,u,d,color,.52);
      for(let i=0;i<2;i++){
        const mid=x+(i-.5)*k;
        for(let j=0;j<2;j++){
          const low=b+(j?.716:0)*h+.04,high=b+(j?1:.716)*h-.037;
          const hue=powered?0x917452:pick([0x868481,0x82858a,0x9e988e,0x848682]);
          box(mid,(low+high)/2,z+.117,k-.067,high-low,.016,hue,powered?-2.24:-.95);
          if(!j){
            rail(mid,y-.141*h,.021,.665*h,tint(casement,.74),.04);
            rail(mid,y+.057*h,k-.06,.026,tint(casement,.74),.04);
          }
        }
      }
      if(y>0&&(S<-.9&&ox===6||C>.9&&z===0&&x>0)){
        for(let i=1;i<8;i++)if(i!==4){
          const xx=l+i*width/8;
          rail(xx,y,.014,h-.044,0xb7b9b3,.024);
        }
        rail(x,y-.054,width,.018,0x645d52,.032);
        // Chipped blue repair paint on the middle sash.
        if(x===2.86&&C===1){
          box(x-.295,b+.489,z+.197,.587,.061,.021,0x48a1b3);
          for(const d of [-.535,-.046])box(x+d,b+.26,z+.196,.038,.459,.018,0x559cac);
          box(x+.337,b+.887,z+.143,.49,.266,.009,0x396f87);
        }
      }
      for(const a of [l,x,r])rail(a,y,a===x?.078:.069,h+.01);
      for(const a of [b,y+.216*h,t])rail(x,a,width+.046,.075);
      for(const a of [l+.032,r-.032])for(const q of [b+.238,y+.021])box(a,q,z+.199,.038,.096,.029,0x4d443a);
      box(x,b-.109,z+.082,width+.212,.136,.065,0x5b5045,.88);
      box(x,b-.058,z+.143,width+.217,.078,.21,0x989082,.88);
      box(x,b-.032,z+.203,width+.287,.028,.17,0x4e4743,.4);
      if(y>0){
        box(x,t+.18,z+.056,width+.248,.28,.035,0x7f6a52,.667);
        for(let j=0;j<11;j++){
          const u=j/11,v=(j+1)/11;
          const arch=(f,top)=>[x+(f-.5)*(width+(top?.345:.179)),t+(top?.32:.041+.081*sin(f*PI)),z+.083];
          face([arch(u+.008,0),arch(v-.008,0),arch(v-.008,1),arch(u+.008,1)],tint(pick(cream),.968),1);
        }
      }
      if(powered){
        box(x,y,z+.109,width-.081,h-.072,.009,0xffdf81,-2.5);
      }
      for(const s of [-1,1]){
        const dr=.12+random()*.179;
        box(x+k*s,b-.109-dr*.5,z+.059,.035,dr,.009,0x8a7860,1);
      }
    }
    function door(x,y,z,w,h,c,sz=1){
      box(x,y+h*.5,z+.064,w+.18,h+.087,.082,shadow);
      box(x,y+h*.5,z+.113,w+.054,h+.017,.041,0x332b28);
      for(let j=0;j<sz;j++)box(x+((j+.5)/sz-.5)*w,y+h*.5,z+.154,w/sz-.019,h-.02,.083,tint(c,.941+random()*.086),.762);
      for(const u of [-1,1]){
        box(x+u*(w/2+.045),y+h/2,z+.177,.071,h+.061,.059,tint(c,.647));
        for(const v of [.2,.81])rod([x+u*w*.495,y+h*v,z+.213],[x+u*w*.495,y+h*v+.126,z+.213],.019,0x413734);
      }
      const knob=x+(sz>1?-.144:-.367*w);
      box(knob,y+1.05,z+.199,.06,.207,.024,iron);
      rod([knob,y+1.109,z+.219],[knob+.13,y+1.109,z+.245],.016,0xb39d7c);
      box(x,y+h+.047,z+.179,w+.17,.066,.12,tint(c,.627));
      box(x,y+.013,z+.154,w+.196,.046,.327,0x736759,.8);
    }
    // Main street façade, three upper windows directly above three smaller ones.
    const bays=[.936,2.86,4.773],doorX=gx;
    // The doorway projects into the yard. The window belongs to the
    // recessed west room and has its own wall, reveal and stone stringers.
    const west=-7.98,jamb=-5.695,recess=-sideEntry.mouth,bay=(west+jamb)/2;
    const projection=1.53,cheek=-.208,landing=3.074,foot=4.802;
    // Split the actual backing as well as the courses. The window is upstairs,
    // with a clear opening in the load-bearing wall underneath its lintel.
    wall(west,jamb,sideEntry.head,3.51,-recess,[[bay,1.96,1.318,1.72]]);
    wall(sideEntry.r,jamb,-1.83,sideEntry.head,-recess);
    frame(jamb,-recess,PI/2);wall(0,recess+projection,-2.73,3.308);frame();
    wall(jamb,cheek,-1.89,3.308,projection,[[doorX,1.272,1.463,2.52]]);
    frame(cheek,projection,-PI/2);
    wall(0,projection,-2.69,3.308,0,[[.772,1.91,1.324,1.687]]);
    win(.772,1.91,0,1.324,1.687,false,0xe5e2d9,[0,2.43,-1.106]);
    frame();
    wall(cheek,6,-2.73,3.51,0,bays.flatMap(q=>[[q,2,1.37,1.72],[q,-1.34,1.31,1.36]]));
    for(const u of bays){
      win(u,2,0,1.378,1.728,u===bays[2],0xdddcd2,
        u===bays[2]?[7,7.69,0]:[3,u===bays[0]?3.36:4.72,0]);
      win(u,-1.339,0,1.32,1.342,false,0xd4d3c9);
    }
    win(bay,1.96,-recess,1.318,1.72,true,undefined,[2,-5.24,-1,.59]);
    door(doorX,.008,projection,1.457,2.521,0x858f97,2);
    box(doorX-.14,1.05,projection+.201,.103,.293,.051,0x494647);
    rod([doorX-.152,1.09,projection+.251],[doorX+.034,1.09,projection+.256],.022,0xc0bbae);
    box(doorX-.132,1.344,projection+.218,.051,.072,.054,0x352d23);
    for(const y of [-.133,-2.63,3.42]){
      const band=(l,r,z)=>{
        const u=(l+r)/2;
        box(u,y,z,r-l+.154,.113,.189,y>0?0x484139:0x6a5a4d,.672);
        box(u,y-.091,z+.051,r-l+.058,.084,.161,0x403734,.521);
        if(y<-.4)box(u,y+.107,z+.007,r-l+.044,.061,.248,0xb29c7b,.922);
      };
      band(cheek,6,0);
      if(y>0)band(west,jamb,-recess);
      frame(jamb,-recess,PI/2);band(0,recess,0);frame();
    }
    // Three recessed bays, narrow stone piers and a steel lintel in front
    // of the dark lower storey. The undercroft is closed behind the posts.
    wall(jamb,cheek,-6.53,-1.815,0,[],true);
    wall(5.142,6,-6.53,-2.71,0,[],true);
    box(2.518,-2.611,.139,5.622,.126,.112,0x372521,.714);
    for(const x of [1.223,3.183])wall(x-.188,x+.188,-5.64,-2.71,0);
    for(const [x,w] of [[.402,1.269],[2.204,1.587],[4.255,1.774]]){
      box(x,-4.133,-2.128,w+.11,2.85,.115,0x100f10);
      for(const side of [-1,1])box(x+side*w*.5,-4.04,-1.041,.039,2.69,2.09,0x4d4438,.98);
      box(x,-2.781,-1.055,w,.172,2.198,0x33281e,.87);
      box(x,-5.227,-1.11,w,.11,2.27,0x302b1e,.99);
      rod([x,-5.25,-1.58],[x+.22,-2.704,-1.578],.034,0x251e15,4);
    }
    for(const side of [-1,1]){
      const span=side===1?depth:depth-recess;
      frame(side===1?6:west,side===1?0:-depth,side===1?-PI/2:PI/2);
      wall(0,span,-5.72,-2.73,0,[],true);
      wall(0,span,-2.73,3.51);
      if(side===1){
        door(.991,.02,0,.98,2.392,0xb1766d);
        for(const u of [3.36,6.79,10.22])win(u,1.897,0,1.43,1.87,u===6.79,0xdbdcd6,
          u===3.36?[7,10.7,-3.23]:[4,10.7,-u-.85,.81]);
      }else{
        for(const u of [1.96,5.96,9.96])win(u,1.925,0,1.28,1.7,u===1.96,undefined,
          u===1.96?[6,-7.8,-10.73,.805]:[2,-7.8,u-12,.84]);
      }
      box(span/2,3.413,0,span+.042,.155,.211,0x635543);
      box(span/2,-.087,0,span+.021,.164,.2,0x716551);
    }
    frame(6,-depth,PI);wall(0,6-west,-5.65,-2.73,0,[],true);wall(0,6-west,-2.73,3.51);
    for(const u of [1.374,3.79,6.45,9.153,11.72]){
      const i=u<5?4:u>8?6:5;
      const ix=u===1.374?8.44:u===3.79?5.39:u===6.45?.04:u===9.153?-3.07:-5.29;
      win(u,1.937,0,1.324,1.704,u===6.45,undefined,[i,ix,-13.28]);
      win(u,-1.273,0,1.21,1.293);
    }
    frame();
    // Zinc hip roof with folded seams, ridge and low vents.
    const roofEdge=3.637,roofTop=4.708;
    const eaves=[[west-.284,roofEdge,.317],[6.302,roofEdge,.317],[6.302,roofEdge,-depth-.284],[west-.284,roofEdge,-depth-.284]];
    const ridge=[[-2.27,roofTop,-5.984],[.31,roofTop,-5.984]];
    box((6+west)*.5,3.506,-5.981,6-west+.474,.195,depth+.475,0x3d3431,.6);
    for(let j=0;j<4;j++){
      const A=eaves[j],B=eaves[(j+1)%4],ci=[0,1,1,0][j],D=ridge[ci],E=ridge[[1,1,0,0][j]];
      const blend=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
      face([A,B,E,...(D===E?[]:[D])],j%2?0x62656b:0x67696c,.562);
      const U=sub(B,A),len=hypot(...U),axis=unit(U),k=axis.reduce((acc,e,i)=>acc+e*(D[i]-A[i]),0);
      const back=axis.reduce((acc,e,i)=>acc+e*(B[i]-E[i]),0);
      for(let i=1;i<=Math.floor(len/.654);i++){
        const t=.65*i;
        if(t>len-.071)continue;
        const s=blend(A,B,t/len);let h;
        if(t<=k)h=blend(A,D,t/k);else if(t>=len-back)h=blend(B,E,(len-t)/back);else h=blend(D,E,(t-k)/(len-back-k));
        rod(s,h,.018,0x414447,5);
      }
      rod(A,D,.052,slate,6);rod(A,B,.061,0x383634,7);
    }
    rod(...ridge,.059,0x545557,8);
    for(const x of [-4.314,1.242]){
      const y=4.802;
      box(x,4.262,-2.45,.306,.928,.46,0x514e4b,.6);
      for(const u of [-.123,.123])box(x+u,y-.111,-2.45,.036,.243,.475,slate);
      box(x,y,-2.45,.439,.064,.581,0x353531);
      rod([x-.145,y,-2.699],[x+.145,y,-2.699],.071,slate,8);
    }
    for(const side of [-1,1]){
      const x=side>0?6.08:west-.054,z=side>0?0:-recess;
      link([[x-.14*side,3.616,.309],[x,3.59,.247],[x,3.31,z+.102],[x,.331,z+.101],[x,.167,z+.187]],.046,0x4b4742,9);
      for(const h of [.43,2.73])rod([x,h,z+.042],[x,h,z+.169],.062,0x43362c);
    }
    // Two galvanised posts, rafters and the shallow fold over the west
    // recess. Only the door bay projects out to the top of the stairs.
    box(-4.307,3.311,1.188,8.672,.086,4.594,0x59402d,.917);
    box(-4.319,3.371,1.193,8.812,.055,4.712,0x777e81,.71);
    for(let j=0;j<14;j++){
      const u=-8.55+j*.643;
      box(u,3.228,1.206,.089,.123,4.617,0x4b372a);
      box(u,3.418,1.202,.024,.044,4.71,0x55595a);
    }
    for(let j=0;j<10;j++)box(-8.579+j*.874+.408,3.33+.017*sin(j*4),3.552,.886,.193,.038,0x73797b,.842);
    box(-4.259,3.169,3.206,8.565,.147,.147,0x49332b);
    link([[-8.37,3.167,3.29],[-6.014,2.89,3.115],[-4.905,3.142,2.938],[-2.15,2.967,3.099],[-.27,3.188,3.281]],.009,0x30271e,4);
    for(const u of [-5.574,-1.801]){
      rod([u,-1.76,3.176],[u,3.24,3.176],.106,0xbab9b2,10,.11,.91);
      rod([u,3.102,3.176],[u,3.203,3.176],.125,iron,9);
      rod([u,-1.566,3.176],[u,-1.331,3.176],.129,0x73695d,9);
    }
    box(-2.955,-.085,2.239,5.48,.166,1.671,0x916244,.704);
    box(-2.955,-.192,2.979,5.464,.109,.131,iron);
    for(const u of [-5.478,-3.249,-.471])rod([u,-1.55,1.646],[u,-.163,2.972],.054,0x554334);
    for(let i=0;i<6;i++){
      const t=-(i+1)*.177;
      box(doorX,(-1.716+t)*.5,landing+(i+.5)*.288,1.924,1.716+t,.29,tint(0xa58f72,.915+random()*.18),.98);
      box(doorX,t-.022,landing+(i+1)*.288,1.953,.043,.052,0xab9e88,.941);
      for(const s of [-1,1])box(doorX+.91*s,t-.116,landing+(i+.5)*.288,.097,.171,.282,pick(cream),.99);
    }
    function rail(x,z,ex,ez,y=0,ey=y,curve=false){
      const len=hypot(x-ex,z-ez),count=Math.ceil(len/.172),ux=(ex-x)/len,uz=(ez-z)/len;
      const P=(t,h,b=0)=>[x+t*(ex-x)-b*uz,y+(ey-y)*t+h,z+t*(ez-z)+b*ux];
      for(const v of [.123,.952])rod(P(0,v),P(1,v),v>.5?.028:.014,rust,6);
      for(let i=0;i<=count;i++){
        const t=i/count;
        if(!i||i===count||i%10===0)rod(P(t,-.054),P(t,.97),.026,rust,6);
        else if(curve)link([P(t,.123),P(t,.333,.088),P(t,.63),P(t,.952)],.0095,tint(rust,.83+random()*.32),4);
        else rod(P(t,.123),P(t,.952),.011,tint(rust,.83+random()*.31),4);
      }
    }
    rail(-3.294,3.016,-.25,3.016,0,0,true);rail(-.25,3.016,-.25,1.588,0,0,true);
    for(const x of [-5.196,-3.304])rail(x,3.016,x,foot,0,-1.063,true);
    // Full 5.10 x 12 m terrace. Keep the existing façade and all three annex windows.
    frame();
    wall(6,11.062,-5.56,-.08,-.136,[],true);
    wall(6,11.062,-11.7,-5.53,-.136,[],true);
    door(6.921,-5.105,-.136,.984,2.018,0xa55745);
    box(7.856,-1.548,-.028,1.24,.568,.091,0xd3d1c2);
    box(7.856,-1.548,.031,1.103,.393,.038,0x282e2f);
    frame(11.062,-.13,-PI/2);wall(0,11.76,-5.68,-.073);wall(0,11.76,-11.7,-5.68,0,[],true);
    for(const x of [3.42,8.21])win(x,-1.583,0,1.42,1.62);
    frame(11.063,-11.89,PI);wall(0,5.08,-5.85,-.07);wall(0,5.08,-11.7,-5.85,0,[],true);
    frame();box(8.55,-.108,-5.9,5.10,.19,12,0x5c3c30,.665);
    const deck=[0xbb7d4d,0xbc8050,0xbe8053,0xba7a4c,0xba7c50,0xbc7c51];
    for(let i=0;i<3;i++)for(let j=0;j<6;j++){
      const x=6.853+i*1.694,z=-.905-j*1.99;
      box(x,-.022,z,1.692,.044,1.988,pick(deck),.884);
    }
    box(8.544,-.176,.062,5.126,.336,.074,0x8c4c2b,.94);
    // Two low steel storage boxes stand at the short end; the long
    // railing is open to the slope.
    for(const [x,w,h] of [[8.241,1.51,1.54],[9.438,.823,.866]]){
      box(x,h/2,-.257,w,h,.49,0x965321,.853);
      box(x,h,-.259,w+.029,.034,.535,0x713619,.818);
      box(x,.082,-.263,w+.014,.102,.524,0x5a321b);
      box(x+.293,.592,-.516,.114,.046,.039,0x452817);
    }
    for(const y of [1.173,1.828])rod([6.084,y,-4.919],[6.211,y,-4.919],.037,0xe0d5bd,7);
    rod([10.79,.019,-.382],[10.78,5.726,-.319],.019,iron,6,.01);
    for(let j=0;j<6;j++){
      const y=4.674+.154*j,d=.283-j*.028;
      rod([10.79-d,y,-.248],[10.79+d,y,-.402],.009,slate,4);
    }
    link([[10.783,5.183,-.312],[10.829,3.007,-.191],[10.931,1.169,-.174],[10.356,.132,-.028],[8.65,.079,-.097]],.009,0x362b21,4);
    for(const [x,z,r] of [[10.486,-3.882,.19],[10.521,-3.411,.12],[10.237,-3.813,.136]]){
      rod([x,.004,z],[x,.063,z],r*.63,0xe7d9c0,10,r);
      rod([x,.065,z],[x,.071,z],r*.914,0xbdb9b2,10);
    }
    rail(6.03,.076,11.04,.076,0,0,true);
    rail(11.04,.076,11.04,-11.845,0,0,true);
    rail(11.04,-11.845,6.022,-11.845,0,0,true);
    for(const x of [6.174,10.937])for(const z of [-.066,-11.708])rod([x,-.092,z],[x,1.61,z],.038,iron,7);
    rod([10.864,.026,-.561],[10.864,2.46,-.561],.041,0x805230,7);
    rod([10.884,1.265,-.56],[10.788,1.284,-.959],.047,slate,7);
    rod([10.691,0,-4.472],[10.697,2.423,-4.41],.038,0x86572e,8,.031);
    link([[10.864,2.46,-.56],[10.697,2.423,-4.41],[10.927,1.919,-8.71],[10.937,1.57,-11.71]],.004,0x221e1b,4);
    link([[-7.03,3.474,-.036],[-2.106,3.083,.136],[5.79,3.414,.166],[10.888,2.463,-.561]],.009,0x2b2319,4);
    // Pressed parabolic reflector, rim, LNB and its cable.
    {
      const center=[10.686,1.531,-.944],n=unit([-.761,.217,.747]),u=unit(cross(n,[0,1,0])),v=cross(u,n);
      function ring(t,r=1,h=r*r*.117){
        return center.map((q,k)=>q+h*n[k]+r*(.412*cos(t)*u[k]+.488*sin(t)*v[k]));
      }
      for(let i=0;i<26;i++){
        const a=i*tau/26,b=(i+1)*tau/26;
        for(let j=0;j<4;j++){
          const r=j/4,k=r+.25;
          face(j?[ring(a,r),ring(a,k),ring(b,k),ring(b,r)]:[center,ring(a,k),ring(b,k)],tint(0xd3cfbc,.947+random()*.036),.517);
        }
        rod(ring(a),ring(b),.012,0x776759,4);
      }
      rod(ring(-PI/2),ring(-PI/2,.38,.491),.016,rust,5);
      rod(ring(-PI/2,.38,.491),ring(-PI/2,.34,.42),.047,0x797d80,9);
      link([ring(-PI/2,.38,.491),[10.339,.217,-.615],[10.872,.142,-1.037],[10.861,1.297,-.559]],.009,iron,4);
    }
    layer='detail';
    // Broom, enamel bowls and a chair left on the terrace.
    rod([6.319,.212,-1.814],[6.16,1.13,-1.919],.016,0x996a37,7);
    for(let j=0;j<19;j++)rod([6.317,.296,-1.824],[6.303+random()*.132,.014,-1.816+(random()-.5)*.246],.008,pick([0x865c32,0xb4884e,0x63421d]),4,.011);
    for(const [x,z,r,c] of [[6.461,-2.239,.192,0x81495b],[6.433,-2.821,.146,0xadb2a6],[6.834,-2.751,.134,0x616754]]){
      rod([x,.017,z],[x,.113,z],.089,c,14,r);
      rod([x,.112,z],[x,.117,z],r*.891,0xc3b48d,14);
    }
    rod([6.326,.019,-2.411],[6.326,.259,-2.411],.039,0xe4e3d9,7,.033);
    rod([6.326,.259,-2.411],[6.326,.289,-2.411],.022,0x225c8a,7);
    rod([6.459,.119,-2.228],[6.527,.206,-3.311],.013,0x448ca4,6);
    const chair=(x,y,z)=>{
      for(const d of [-1,1])for(const f of [-1,1])rod([x+d*.212,y,z+f*.204],[x+d*.176,y+(d<0?.899:.422),z+f*.163],.02,0x4f3727,5);
      box(x,y+.424,z,.424,.047,.429,0x846044,.641);box(x-.192,y+.809,z,.056,.168,.421,0x815330,.514);
    };
    chair(6.588,0,-10.54);
    // Hung laundry on the line visible from below the house.
    link([[6.239,1.958,-11.61],[8.37,1.858,-11.705],[10.914,1.784,-11.74]],.009,iron,4);
    for(let j=0;j<4;j++){
      const x=6.84+j*1.047,h=1.943-j*.043,len=[1,.697,.83,.512][j];
      const cloth=[0xe5ded2,0xc8a8ae,0xe6dbbb,0x88a9af][j];
      const panel=(a,b)=>[x+a*.61,h-b*len,-11.611-.092*b+.026*sin(a*24+1.7*b)+.028*cos(9*a-j)];
      for(let k=0;k<12;k++){
        const t=k/12,u=(k+1)/12;
        for(const b of [0,.5])face([panel(t,b),panel(u,b),panel(u,b+.5),panel(t,b+.5)],tint(cloth,.959+.058*sin(24*t)),.214);
      }
      for(const a of [.061,.92])box(...panel(a,0),.023,.079,.033,0xad7852);
    }
    layer='shell';
    // End the porch-side garden wall before the turn to the spiral.
    const lower=-5.10;
    frame(-.501,5.34,-PI/2);
    // Masonry below is built around the well opening.
    for(let i=0;i<8;i++){
      const u=.334+i*.666;
      box(u,-1.457,0,.653,.138,.464,0x8c8378,.946);
      if(i%2===0||i===7){
        wall(u-.158,u+.158,-1.41,-.673,0,[],true);
        const rim=[[-.189,-.212],[.189,-.212],[.189,.212],[-.189,.212]];
        for(let j=0;j<4;j++)face([j,(j+1)%4].map(k=>[u+rim[k][0],-.675,rim[k][1]]).concat([[u,-.489,0]]),0x928578,.993);
      }
    }
    frame();
    for(const h of [-.719,-1.364])rod([-.573,h,.24],[-.573,h,5.063],.021,rust,5);
    for(let i=0;i<29;i++)rod([-.573,-1.364,.277+i*.166],[-.573,-.703,.277+i*.166],.009,rust,4);
    // Dry-stacked fragments with wavy beds, split faces and brick repairs.
    function fieldstone(l,r,b,t,z){
      const base=max(b,-6.55);
      box((l+r)/2,(b+t)/2,z-.102,r-l,t-b,.21,0x897963,1);
      const course=(x,y)=>y+.044*sin(4*x+.51*y)+.028*cos(8*x+y)+.021*sin(2.73*x+2*y);
      function fragment(x,u,y,v,col){
        const w=u-x,h=v-y,d=.035+.051*random();
        if(layer==='wellBase')col=tint(col,1.173);
        const rock=(a,b,p=0)=>[x+w*a,course(x+w*a,y+h*b),z+p];
        const outline=[rock(.087,0),rock(.587,.042*random()),rock(.936,.039),rock(.992,.495*random()+.19),rock(.839+.145*random(),.944),rock(.318+.404*random(),1),rock(.179*random(),.86+.127*random()),rock(.011,.351+.383*random())];
        const front=outline.map(([a,b])=>[a+.029*(x+u-2*a),b+.034*(v+y-2*b),z+d+.029*random()]);
        const center=rock(.429+.268*random(),.4+.32*random(),d+.036);
        // Close every exposed stone back to the mortar, including the end
        // courses visible edge-on when turning through the garden passage.
        const relief=layer==='wellBase'&&center[1]<-2.77;
        for(let j=0;j<8;j++){
          const next=(j+1)%8;
          face([outline[j],outline[next],front[next],front[j]],tint(col,.88+.054*sin(j*3.4+x)),1);
          if(relief)face([front[j],front[next],center],tint(col,.992+.018*cos(j+y)),1);
        }
        if(!relief)face(front,col,1);
      }
      for(let y=base;y<t-.013;){
        const h=.179+.189*random(),v=y+h+.15>t?t:y+h;
        for(let x=l;x<r-.03;){
          const w=.306+.51*random(),u=x+w+.206>r?r:x+w;
          const split=y< -4.68&&random()<.591||random()<.207;
          if(split){
            const h=y+(.29+.458*random())*(v-y);
            fragment(x,u,y,h,tint(pick(rubble),1.235));
            fragment(x,u,h,v,tint(pick(rubble),1.18));
          }else fragment(x,u,y,v,tint(pick(rubble),1.035+.33*random()));
          x=u;
        }
        y=v;
      }
    }
    // The upper gate meets the road at grade.
    const street=upper,entryL=cx-outer,entryR=cx-inner,endWall=6.35;
    const tread=j=>street+(lower-street)*j/turns;
    const cap=(x,y,z,w,d)=>box(x,y-.066,z,w,.132,d,0xa19985,.935);
    // The retaining wall ends at the blue gate's garden wall. Across
    // the beds the soil continues directly into the fruit trees.
    fieldstone(9.963,10.18,-8.91,-3.84,8.49);
    cap(10.07,-3.73,8.49,.266,.39);
    // The west boundary follows the lane from the back of the house to
    // the entrance corner. Two coursed faces, uneven caps, no metalwork.
    const westStart=-7.92;
    for(let j=0;j<12;j++){
      const length=(gz-westStart)/12,z=westStart+j*length;
      const height=.638-.69*ramp(4,gz,z)+.039*sin(j*3.34);
      const bottom=-1.87-1.11*ramp(6.371,9.791,z+length);
      // One solid core with shared, double-faced rough blocks. Bury the
      // mortar under the shoulder and keep the chipped faces above it.
      frame(wallX,z,PI/2);
      box(length*.5,(height+bottom)*.5,0,length,height-bottom,.244,0x645747,1);
      const rows=Math.round((height-bottom)/.254),dh=(height-bottom)/rows;
      for(let row=0;row<rows;row++){
        const lo=height-(row+1)*dh+.008,hi=lo+dh-.017;
        for(let start=0;start<length-.07;){
          const run=start===0&&row%2?.293:.43+.28*random();
          const end=start+run+.211>=length?length:start+run;
          const l=start+.009,r=end-.009,col=tint(pick(rubble),1.06+.276*random());
          for(const side of [-1,1]){
            const d=side*(.145+.032*random());
            const rim=[[l,lo+.027,d],[r-.05,lo,d],[r,lo+.036,d],[r-.009,hi-.016,d],[l+.042,hi,d],[l,hi-.04,d]];
            if(side===-1||lo< -.02){
              const corners=[rim[0],rim[1],rim[3],rim[4]];
              face(side===1?corners:corners.reverse(),col,1);continue;
            }
            face(rim,col,1);
            face([rim[3],rim[4],[l+.042,hi,.117*side],[r-.009,hi-.016,.117*side]],tint(col,1.12),1);
          }
          start=end;
        }
      }
      frame();
      for(let k=0;k<3;k++)cap(wallX,height+.096,z+(k+.5)*length/3,.443,length/3-.012);
    }
    // A covered way to the first floor, left of the main flight. The rear
    // lintel carries the recessed casement. The approach is open to the yard.
    {
      const {l,r,mouth,apron,sill,head,back,near,inner,end,far,base,ceiling}=sideEntry;
      const mid=(l+r)/2,w=r-l,oldSeed=seed;
      // Inside face of the high rubble wall, including its return into the door.
      const stones=(u,v,b,t,shade)=>{
        const n=Math.ceil((t-b)/.237);
        for(let j=0;j<n;j++){
          const y=b+(t-b)*j/n,h=(t-b)/n;
          for(let a=u;a<v-.06;){
            const c=min(v,a+(a===u&&j%2?.31:.38+random()*.46)),d=.011+.038*random();
            face([[a+.008,y+.013,d],[c-.018,y+.006,d],[c-.008,y+h-.009,d+.012],
              [a+.021,y+h-.016,d]],tint(pick(rubble),shade*(.82+.22*random())),1);
            a=c;
          }
        }
      };
      box(-8.485,.795,1.147,.254,4.96,4.706,0x463c36,1);
      frame(-8.357,0,-PI/2);stones(-3.484,1.185,-1.371,3.218,1);frame();
      box(-8.135,.724,mouth-.068,.57,5.133,.164,0x504738,.98);
      box(-8.116,3.26,mouth+.072,.89,.121,.22,0x473428,.82);
      frame(0,mouth);stones(-8.397,l,-1.57,3.21,.82);frame();
      const edgeZ=mouth+.035;
      box(mid,head+.097,edgeZ,w+.271,.194,.238,0x4b3830,.887);
      box(mid,head+.009,edgeZ+.132,w+.35,.055,.034,0x342821);
      // The step along the left wall stops before the opening. Slabs carry
      // through the shade and a low irregular lip meets the grass.
      box(-8.112,sill-.052,1.002,.536,.51,4.154,0x786b58,.993);
      for(let i=0;i<6;i++){
        const z=apron-(i+.5)*.692;
        box(-8.118,sill+.214,z,.526,.069,.685,tint(0x9f927f,.81+.213*random()),1);
      }
      for(let j=0;j<5;j++){
        const dz=(apron-mouth)/5,z=mouth+(j+.5)*dz;
        const a=mid+.377*sin(5.1*j);
        for(const [start,stop] of [[l,a],[a,r+.59]]){
          box((start+stop)/2,sill-.133,z,stop-start-.006,.266,dz-.007,tint(0x998c79,.91+.132*random()),1);
        }
      }
      // An unbroken floor under the stone joints. No visible turf over the steps.
      box(mid+.292,sill-.188,(apron+mouth)/2,w+.59,.34,apron-mouth,0x574a39);
      for(let i=0;i<descent;i++){
        const z=mouth-run*(i+.5),h=sideSole(z);
        box(mid,(h+base-.18)/2,z,w+.018,h-base+.18,run+.004,tint(0xb7a388,.91+.11*random()),1);
        box(mid,h-.018,z-run*.5,w,.047,.046,0xd1c1a8,.94);
      }
      const plaster=0xc9cbc0;
      const slab=(x,z,x2,z2,b,t,c)=>box((x+x2)/2,(b+t)/2,(z+z2)/2,x2-x,t-b,z2-z,c,c===plaster?.362:.96);
      slab(l-.116,back,l,mouth,base,head,0x514536);
      slab(r,near,r+.18,mouth,base,head,0x524438);
      frame(l,0,-PI/2);stones(-mouth,-back,base,head,.933);frame();
      frame(r,0,PI/2);stones(near,mouth,base,head,.93);frame();
      face([[l,head,mouth],[r,head,mouth],[r,ceiling,near],[l,ceiling,near]],0x514131,.899);
      // Level corridor. The landing continues straight into it, with
      // uninterrupted floor and headroom past the foot of the stairs.
      slab(l,back,end,near,base-.178,base,0x897660);
      slab(l,back,end,near,ceiling,ceiling+.087,0x564733);
      slab(r,near,end,near+.15,base,ceiling,0x524438);
      slab(end,back,end+.101,near,base,ceiling,0x504537);
      frame(0,near,PI);stones(-end,-r,base,ceiling,.97);frame();
      frame(end,0,PI/2);stones(back,near,base,ceiling,.92);frame();
      for(const [a,b] of [[l,doorL],[doorR,end]]){
        slab(a,pivotZ,b,back,base,ceiling,0x514435);
        frame(0,back);stones(a,b,base,ceiling,.97);frame();
        slab(max(a,inner),pivotZ-.029,b,pivotZ,base,ceiling,plaster);
      }
      slab(doorL,pivotZ,doorR,back,base-.131,base,0x826b52);
      slab(doorL,pivotZ,doorR,back,base+2.046,ceiling,0x644938);
      for(const x of [doorL,doorR])slab(x-.042,pivotZ-.042,x+.042,back+.058,base,base+2.064,0x714f39);
      slab(doorL-.06,pivotZ-.032,doorR+.06,back+.079,base+2.046,base+2.137,0x714f39);
      box(firstX,ceiling-.04,hallZ,.261,.079,.261,0x3e3028);
      box(firstX,ceiling-.097,hallZ,.207,.04,.207,0xffedcb,-3.4);
      // The threshold, the leaf and the first-floor lobby all face the corridor.
      slab(inner,far,end,pivotZ,base-.138,base,0xad6d50);
      slab(inner,far,end,pivotZ,ceiling,ceiling+.082,0xd3cbb9);
      slab(inner,far-.096,end,far,base,ceiling,plaster);
      slab(inner-.101,far,inner,pivotZ,base,ceiling,plaster);
      slab(end,far,end+.101,pivotZ,base,ceiling,plaster);
      layer='firstDoor';
      box(0,1.03,leafSpan/2,.055,2.025,leafSpan,0x875741,.62);
      for(const s of [-1,1]){
        for(const h of [.135,.914,1.914])box(.031*s,h,leafSpan/2,.028,.112,leafSpan-.096,0x764934,.53);
        for(const z of [.089,leafSpan-.089])box(.031*s,1.029,z,.028,1.971,.118,0x754533,.54);
        for(const z of [.358,.902])for(const [h,len] of [[.493,.49],[1.401,.777]]){
          box(s*.031,h,z,.019,len,.365,0x633f32,.441);
          box(s*.04,h,z,.018,len-.072,.288,0x8e6043,.506);
        }
        box(s*.054,1.009,leafSpan-.105,.021,.22,.077,0x432e21);
        rod([s*.059,1.04,leafSpan-.105],[s*.12,1.04,leafSpan-.105],.019,0x967555,6);
        rod([s*.12,1.04,leafSpan-.105],[s*.12,1.04,leafSpan-.258],.021,0xc0a37c,6);
      }
      layer='shell';
      box((inner+end)/2,base+.07,far+.024,end-inner,.137,.048,0x764a38);
      for(const x of [inner+.026,end-.026])box(x,base+.073,(pivotZ+far)/2,.05,.139,pivotZ-far,0x764a38);
      box(-4.13,base+.007,lobbyZ,2.45,.014,1.48,0xbd923a,.93);
      for(const s of [-1,1])for(const i of [0,1])
        box(-4.13,base+.015,lobbyZ+s*(.654-.041*i),2.45,.003,.019,0x704124,.81);
      rod([-4.21,ceiling,lobbyZ],[-4.21,-.467,lobbyZ],.01,0x302923,4);
      rod([-4.21,-.467,lobbyZ],[-4.21,-.52,lobbyZ],.038,0x29231f,6);
      rod([-4.21,-.51,lobbyZ],[-4.21,-.601,lobbyZ],.035,0xffedcb,7,.064,-3.4);
      rod([-4.21,-.601,lobbyZ],[-4.21,-.656,lobbyZ],.064,0xffedcb,7,.018,-3.4);
      seed=oldSeed;
    }
    const gateBays=[[wallX-.107,gx-1.647],[gx+.572,entryL],[entryR,endWall]];
    for(const [l,r] of gateBays){
      fieldstone(l,r,-1.88,-.19,gz);
      // Bury the foot of the wall across the cut for the lower street.
      if(l>gx){
        frame(0,gz+.096);wall(l,r,lower-.35,-1.76,0,[],true);frame();
      }
      cap((l+r)/2,-.082,gz,r-l+.04,.389);
      frame(0,gz-.215,PI);
      if(r<gx){
        fieldstone(-r,-l,-2.682,-.171,0);
        for(let i=0;i<5;i++){
          const a=-l-1.42+.227*i;
          box(a,-1.23+.143*(i%2),.097,.203,.093,.05,i%2?0xa16445:0x9e573d,.9);
        }
      }
      else wall(-r,-l,-1.69,-.18,0,[],true);
      frame();
    }
    // Two small sheets. The left one is fixed. On approach the right
    // one slides behind it, keeping the passage aligned with the porch.
    for(const fixed of [true,false]){
      const u=fixed?gx-1.088:gx,z=gz+(fixed?.065:-.034);
      box(u+(fixed?-.548:.548),street+.953,gz,.057,1.953,.153,0x76828b,.887);
      layer=fixed?'gateL':'gateR';
      box(u,street+.956,z,1.078,1.917,.057,fixed?0xaab5be:0xabb6bf,.756);
      for(const s of [-1,1]){
        for(const h of [street+.065,street+1.885])box(u,h,z+s*.04,1.074,.048,.02,0x697480,.726);
        for(const t of [-.512,0,.512])box(u+t,street+.96,z+s*.04,.041,1.869,.02,0x747e85,.723);
      }
      if(!fixed)for(const sign of [-1,1])box(u+.367,street+.925,z+sign*.083,.144,.049,.111,iron);
      layer='shell';
    }
    // Behind the metal panels a landing turns left on entry. Only this
    // short descent has handrails. The adjacent stone bend stays bare.
    box(-4.645,-2.096,11.346,2.035,1.12,1.468,0x736958,.977);
    box(-4.645,street-.041,11.346,2.059,.082,1.475,0x9c8b73,.973);
    for(let i=0;i<6;i++){
      const x=stepsX-(i+.5)*.304,y=street-.172*(i+1);
      box(x,(y-2.827)/2,11.346,.305,y+2.827,1.468,0x817462,.973);
      box(x,y-.031,11.324,.313,.062,1.51,0xa79a83,.981);
      for(let j=0;j<5-i;j++)box(x,y-.16-.171*j,10.604,.29,.154,.086,tint(pick(rubble),1.19),.939);
    }
    for(let i=0;i<7;i++)for(let j=0;j<5;j++)
      box(-3.78-i*.29,-1.695-.193*j,10.608,.279,.174,.059,tint(pick(rubble),1.13),.947);
    rail(-3.703,11.972,-3.703,stepsZ,street);
    rail(-3.703,stepsZ,stepsX,stepsZ,street);
    rail(stepsX,stepsZ,-7.484,stepsZ,street,street-gateDrop);
    // Yellow service line clears the street opening. Brackets terminate
    // on the stones, not on the moving gate.
    const pipe=0xc49b51;
    link([[6.35,1.147,12.338],[-3.319,.882,12.338],[-3.394,1.714,12.338],
          [-6.221,1.714,12.338],[-6.431,1.349,12.338],[-7.123,.704,12.338],[-8.697,.783,12.338],[-8.7,1.12,4.23]],.027,pipe,6);
    for(const x of [-7.124,-3.563,.243,4.716]){
      const height=x< -6?.721:x< -3.4?1.714:.882+.265*(x+3.319)/9.669;
      rod([x,-.52,12.28],[x,height,12.338],.024,pipe,5);
      rod([x,-.357,12.291],[x,-.357,12.04],.037,iron,5);
    }
    rod([-8.7,.26,4.23],[-8.7,1.12,4.23],.024,pipe,5);
    // The shutter looks up the spur (-u). Its back is over the steep drop.
    const {u:gu,v:gv,half:gh,depth:gd,sill:gs,top:gt}=garage;
    const poleU=gu+.13,poleV=gv+gh+.22,canU=gu-.416,canV=gv+gh-.39;
    frame(gu,gv,PI/2);
    wall(-gh,gh,-3.28,gt,0,[[0,gs+1.895,3.925,3.79]]);
    // Irregular stone plinth supports all three downhill elevations.
    for(const k of [-1,1]){
      frame(gu+(k<0?gd:0),gv+k*gh,k<0?PI:0);
      wall(0,gd,-10.94,-2.76,0,[],true);
      wall(0,gd,-2.76,gt);
    }
    frame(gu+gd,gv,-PI/2);
    wall(-gh,gh,-10.94,-2.76,0,[],true);
    wall(-gh,gh,-2.76,gt);
    frame(gu,gv,PI/2);
    box(0,gt+.08,-gd/2,2*gh+.31,.16,gd+.38,0x797976,.886);
    for(let i=0;i<52;i++){
      const x=(i-25.5)*.106;
      for(const d of [-.027,.027])
        face([[x,gt+.193,.17],[x+d,gt+.155,.17],[x+d,gt+.155,-gd-.16],[x,gt+.193,-gd-.16]],0x434440,.72);
    }
    box(0,gs+1.92,.097,4.112,3.95,.151,0x311f1b);
    for(const sign of [-1,1])box(sign*2.011,gs+1.927,.197,.113,3.962,.129,0x49302a,.811);
    for(let i=0;i<45;i++){
      const h=gs+.027+i*.085;
      face([[-1.957,h-.039,.223],[1.957,h-.039,.223],[1.957,h+.04,.182],[-1.957,h+.04,.182]],i%3?0x542f27:0x513029,.863);
    }
    box(0,gs+4.012,.182,4.279,.408,.322,0x422922,.81);
    box(.087,gs+4.015,.348,.174,.166,.012,0xf3da91);
    box(.083,gs+4.06,.356,.082,.016,.009,0x322718);
    rod([.12,gs+4.06,.356],[.062,gs+3.968,.356],.009,0x322718,4);
    rod([gh-.39,gs-.15,.416],[gh-.39,gs+1.08,.416],.26,0x724539,12);
    for(const d of [0,.32,.71,1.08])rod([gh-.39,gs+d,.416],[gh-.39,gs+d+.044,.416],.271,0x49332b,12);
    frame();
    rod([poleU,-4.152,poleV],[poleU,5.128,poleV],.081,0x6a5842,7);
    rod([-8.53,-1.71,1.34],[-8.53,5.136,1.34],.083,0x71614a,6);
    for(let j=0;j<3;j++){
      const h=4.902-.246*j;
      link([[-8.53,5.1-.246*j,1.34],[(poleU-8.53)*.5,h-.569,(poleV+1.34)*.5],[poleU,h,poleV]],.009,0x282625,4);
    }
    const returnCap=i=>-.084-3.28*(1-(1-i/5)**3);
    // Wrap the street boundary behind the privy. The open stair itself
    // has neither rails nor a central post. No second flight overhead.
    for(let i=0;i<6;i++){
      const z=gz-i*.61,top=returnCap(i);
      frame(endWall,z,-PI/2);
      wall(0,.612,lower-.27,top-.083,.114,[],true);
      frame(endWall,z,PI/2);
      wall(-.612,0,lower-.23,top-.083,.113,[],true);frame();
      cap(endWall,top,z-.305,.39,.626);
    }
    // Wedges are solid down to the soil. The outside follows the same
    // polygon as the grass above it, including the exposed stone courses.
    for(let j=0;j<turns;j++){
      const h=tread(j+1);
      const top=[arc(inner,j,h),arc(inner,j+1,h),arc(outer,j+1,h),arc(outer,j,h)];
      face(top,tint(0xad9e88,.918+random()*.138),1);
      face([top[1],arc(inner,j+1,tread(min(turns,j+2))-.04),arc(outer,j+1,tread(min(turns,j+2))-.04),top[2]],0x756655,1);
      const joint=inner+.31+.79*random();
      for(const [a,b] of [[inner,joint-.026],[joint+.028,outer]]){
        rod(arc(a,j+1,h),arc(b,j+1,h),.009+.011*random(),pick(rubble),5);
      }
      if(j%3!==0)rod(arc(joint-.024,j,h),arc(joint,j+1,h),.006,0x574939,4);
      for(const [d,front,back,start,end] of [[inner,j,j+1,lower-.1,h],[outer,j+1,j,h-.02,street]]){
        face([arc(d,front,start),arc(d,back,start),arc(d,back,end),arc(d,front,end)],0x504940,1);
        const count=Math.round((end-start)/.217)||1;
        for(let k=0;k<count;k++){
          const step=(end-start)/count,b=start+step*k+.008,t=b+step-.015;
          const p=d+(d===inner?.016:-.016),a=front+Math.sign(back-front)*.021,c=front+back-a;
          face([arc(p,a,b),arc(p,c,b),arc(p,c,t),arc(p,a,t)],pick(rubble),.983);
        }
      }
    }
    // Close the small transition between the street mesh and first riser.
    box(-2.72,street-.185,cz+.203,1.406,.157,.412,0x927b60,1);
    // Stepped dry stone lining masks the almost vertical cut under the street.
    // Individual courses wrap around the landing and end at the garden door.
    function lining(l,r,t){
      box((l+r)/2,(lower+t)/2,-.106,r-l,t-lower,.189,0x554d43,1);
      for(let j=0;j<15;j++){
        const base=lower+j*.314;
        if(base>=t-.02)break;
        for(let a=l;a<r-.05;){
          const b=min(a+(a===l&&j%2?.293:.419+random()*.276),r);
          const lo=base+.009,hi=min(t,base+.3);
          const x=a+.007,u=b-.007,d=.016+random()*.039;
          const c=tint(pick(rubble),.967+.35*random());
          const corners=[[x,lo+.023,d],[x+.03,lo,d],[u-.038,lo,d],[u,lo+.027,d],
            [u,hi-.03,d],[u-.024,hi,d],[x+.027,hi,d],[x,hi-.022,d]];
          face([corners[0],corners[2],corners[4],corners[6]],c,1);
          if(j===0)face([[x,lo,-.016],[u,lo,-.016],corners[2],corners[1]],tint(c,.69),.947);
          face([corners[5],corners[6],[x,hi,-.014],[u,hi,-.014]],tint(c,.86),1);
          a=b;
        }
      }
    }
    frame(0,cz-outer);lining(cx,.523,street);
    frame(.523,8.52,-PI/2);lining(-.635,3.21,street);
    frame(0,11.936,PI);lining(-endWall,2.042,street-.071);
    // A short right turn off the final tread faces the wooden door.
    // The open landing in front of it leads left through the garden gate.
    frame(hutX,hutZ,PI/2);
    for(const side of [-1,1]){
      wall(side*.69-.19,side*.69+.19,lower-.2,lower+2.294,0,[],true);
      box(side*.479,lower+1.018,.015,.077,2.041,.124,0x37271f,.647);
    }
    wall(-.514,.514,lower+2.025,lower+2.298,0,[],true);
    box(0,lower+1.009,-.032,.918,2.012,.051,shadow);
    for(let j=0;j<8;j++){
      const u=-.396+j*.113;
      box(u,lower+1.008,.014,.107,1.967,.067,tint(0x543522,.81+.334*random()),.992);
      for(const h of [.237,1.747])rod([u,lower+h,.044],[u,lower+h,.058],.013,0x29221c,5);
    }
    for(const h of [.221,1.744])box(-.304,lower+h,.065,.386,.058,.034,iron,.755);
    box(.348,lower+1.062,.098,.057,.219,.094,0x241e1a);
    for(let k=0;k<4;k++)box(-.117+.078*k,lower+1.793,.063,.043,.136,.033,0x241b15);
    for(const side of [-1,1]){
      frame(hutX+.831,hutZ-side*.88,(-1-side)*PI/2);
      wall(-.857,.857,lower-.19,lower+2.201,0,[],true);
    }
    frame(hutX,hutZ,-PI/2);box(0,lower+1,1.61,1.747,2.197,.125,0x918470,.962);
    // Three courses of lapped, corrugated fibre cement.
    for(let k=0;k<3;k++)for(let i=0;i<65;i++){
      const wave=(j,t)=>[-1.058+j*.0326,lower+2.424-.126*t+.043*cos(j*tau/6)+.019*k,-.212+t];
      const a=1.321-k*.697,b=a+.832;
      face([wave(i,a),wave(i,b),wave(i+1,b),wave(i+1,a)],tint(0x706e65,.89+.17*random()),.949);
      face([wave(i,a),wave(i+1,a),wave(i+1,a).map((v,j)=>j===1?v-.028:v),wave(i,a).map((v,j)=>j===1?v-.028:v)],0x47433d,.78);
    }
    for(const [x,z,r] of [[-.829,.11,.182],[.849,.07,.159],[.763,1.285,.213],[-.424,.854,.135]]){
      const h=lower+2.482-.126*z;
      rod([x,h-.074,z],[x+.059,h+.091,z],r,0x998e7e,6,r*.78,.971);
    }
    frame(hutX,hutZ,PI/2);
    box(.397,lower+1.052,.168,.083,.093,.039,0xb7af97);
    // Matching welded sheet-metal leaves. Only the one next to the
    // retaining wall has a handle and hinges back towards the landing.
    const seam=hingeX+gateWidth,farPost=seam+.014+gateWidth;
    frame();
    for(const [l,r] of [[.473,hingeX-.034],[farPost+.034,9.998]]){
      fieldstone(l,r,lower-.28,lower+1.632,hingeZ);
      cap((l+r)*.5,lower+1.71,hingeZ-.058,r-l+.018,.412);
      frame(0,hingeZ-.21,PI);wall(-r,-l,lower-.243,lower+1.612,0,[],true);frame();
    }
    for(const x of [hingeX-.024,farPost+.022]){
      box(x,lower+.851,hingeZ,.046,1.761,.057,0x544840,.817);
      box(x,lower+.851,hingeZ+.028,.056,1.761,.022,0x697b7a,.746);
    }
    for(const fixed of [true,false]){
      layer=fixed?'gardenFixed':'gardenGate';
      box(0,.872,gateWidth*.5,.036,1.69,gateWidth,fixed?0x79b2cd:0x76b5d7,3);
      for(const y of [.059,1.67])box(0,y,.562,.056,.041,gateWidth,0x5989a2,3);
      for(const z of [.023,1.103])box(0,.857,z,.049,1.695,.036,0x6897ab,3);
      if(fixed)for(const y of [.164,1.528])box(-.033,y,.076,.022,.116,.055,0x725e50,.96);
    }
    for(const y of [.248,1.414]){
      rod([0,y,-.002],[0,y+.139,-.002],.039,0x734532,8);
      box(-.033,y+.07,.084,.018,.051,.176,0x93513b,.914);
    }
    for(const side of [-1,1]){
      box(side*.027,.923,.978,.036,.179,.083,0x574d43,.856);
      rod([side*.026,.951,.978],[side*.101,.951,.978],.026,0x393c3d,8);
    }
    layer='gardenHandle';
    for(const side of [-1,1])rod([side*.101,0,.011],[side*.101,0,-.136],.021,0x35312c,8);
    layer='shell';
    // A shallow red steel hatch inset into the masonry, not a freestanding shaft.
    layer='wellBase';
    // Local positive Z is now the outward normal of the porch retaining wall.
    // Keep the niche clear down to the bucket and the low stone sill.
    frame(wx,wz,-PI/2);
    // Two small uneven drainage recesses. Leave the well hatch unobstructed.
    const drain=(l,r,x,y,w,h)=>{
      const a=x-w*.5,b=x+w*.5;
      fieldstone(l,r,lower-.28,y,0);
      fieldstone(l,a,y,y+h,0);fieldstone(b,r,y,y+h,0);
      fieldstone(l,r,y+h,street,0);
      box(x,y+h/2,-.005,w+.03,h+.077,.038,0x211d19);
      for(const u of [a,b])box(u,y+h/2,-.071,.032,h+.029,.236,0x685946,1);
      box(x,y+.012,-.064,w,.047,.259,0x776a57,1);
      box(x,y+h-.01,-.031,w+.098,.047,.277,0x6e5f4e,1);
    };
    drain(wz-5.34,-2.337,-2.821,-3.283,.36,.404);
    drain(-2.337,-.604,-1.826,-4.531,.33,.365);
    for(const [l,r,b,t] of [[.604,wz,lower-.28,street],
      [-.604,.604,lower-.28,lower+.306],[-.604,.604,lower+1.442,street]]){
      fieldstone(l,r,b,t,0);
    }
    box(0,lower+.863,-.772,1.248,1.189,.131,0x211e19);
    for(const side of [-1,1]){
      box(.574*side,lower+.888,-.257,.073,1.169,.961,0x50463c,.98);
      box(.592*side,lower+.888,.146,.082,1.283,.098,0x78342b,.698);
      box(0,lower+.888+.579*side,.149,1.224,.07,.109,0x773329,.621);
      box(0,lower+.888+.579*side,-.208,1.114,.086,.933,0x635449,.946);
    }
    cap(0,lower+.358,.18,1.407,.437);
    // Dark water below the lip of the wall reservoir.
    box(0,lower+.381,-.278,1.072,.027,.611,0x326968,-.62);
    box(0,lower+.403,.017,1.098,.082,.055,0x796a59,.92);
    box(0,lower+1.849,.163,1.096,.327,.097,0x403b30,.793);
    // Enamel plaque, legible without a font request or a canvas texture.
    box(0,lower+1.85,.218,1.053,.284,.025,0x344945);
    const letters=['0006 0320 0326','0020 2026 2606 0600','1020 1006 2026','0020 2026 2606 0600','1020 2025 2505 0510 0506 2526','0020 0006 0626 0323','0005 0525 2520 2526'];
    letters.forEach((glyph,j)=>{
      for(const seg of glyph.split(' ')){
        const P=i=>[(j-3)*.137+(+seg[i]-1)*.048,lower+1.933-.027*(+seg[i+1]),.237];
        rod(P(0),P(2),.01,0xffe9b2,5);
      }
    });
    frame();
    // Open galvanised pail. Pivot at the centre of the base, bail at .556.
    layer='pail';
    const rimPoint=(i,h,r)=>[cos(tau*i/20)*r,h,sin(tau*i/20)*r];
    for(let i=0;i<20;i++){
      const a=rimPoint(i,0,.108),b=rimPoint(i+1,0,.108),c=rimPoint(i+1,.297,.146),d=rimPoint(i,.297,.146);
      face([a,d,c,b],i%5?0x849196:0x97a2a5,.542);
      face([a,b,c,d],0x4f595c,.62);
      rod(c,d,.008,0xd3d6cc,5);
    }
    rod([0,0,0],[0,.016,0],.113,0x556265,16);
    for(const s of [-1,1]){
      rod([s*.141,.265,0],[s*.16,.265,0],.021,0x3e4549,8);
      link([[s*.155,.265,0],[s*.145,.483,0],[s*.097,.544,0],[0,.556,0]],.009,0xb1b4af,6);
    }
    rod([-.067,.556,0],[.067,.556,0],.017,0x52351f,8);
    layer='waterLine';
    rod([0,0,0],[0,.005,0],.132,0x5d9ba1,16,.132,-.69);
    layer='ring';
    for(let i=0;i<20;i++)rod(rimPoint(i,0,1),rimPoint(i+1,0,1),.024,0xb1e1df,4);
    layer='wellHatch';
    // Hinge-local coordinates, animated as a single leaf.
    frame();
    box(.577,0,0,1.124,1.079,.056,0x9c3023,.87);
    for(const side of [-1,1]){
      box(.574,.496*side,.039,1.104,.042,.041,0x6c2319,.828);
      box(.574+side*.526,0,.041,.04,.977,.047,0x7a271e,.74);
      box(.038,side*.345,.051,.134,.084,.073,iron);
      rod([1,side*.101,.047],[1,side*.101,.128],.02,iron);
    }
    rod([1,-.101,.128],[1,.101,.128],.021,0xb79c7d,7);
    layer='well';
    frame(wx,wz,-PI/2);
    for(const x of [-.722,.722])box(x,lower+.897,.148,.097,1.512,.146,0x705039,.866);
    box(0,lower+.29,.364,1.49,.106,.128,0x68422e,.83);
    box(0,lower+1.544,.204,1.586,.089,.286,0x69452f,.791);
    frame();layer='detail';
    // Compacted earth runs from the foot of the stair to the hut, then
    // through the hinged leaf and along the left-hand retaining wall.
    // Scattered gravel sits on the painted path, with no hard-edged plane.
    for(let j=0;j<106;j++){
      const t=random(),p=.92+t*9.16,s=(random()<.5?-1:1)*(.42+.27*random());
      const x=j<77?track(p)+s:.61+t*3.48,z=j<77?p:10.47+s;
      if(z>9.69&&x>1.628&&x<3.27||z<2.51&&x<1.52)continue;
      const w=.014+random()*.04;
      const q=point(x,z),y=(terrain?.(q.x,q.z)??Y+lower)-Y;
      rod([x,y-.01,z],[x+.01,y+w*.39,z-.006],w,pick(rubble),4,w*.625,.94);
    }
    for(let i=0;i<8;i++){
      const x=5.844+i*.538,z=13.56;
      rod([x,lower-.132,z],[x,lower+.737,z],.045,0x6b5039,5);
      if(i<7)for(const h of [.268,.582])rod([x,lower+h,z],[x+.538,lower+h,z],.044,0x70573f,5);
    }
    layer='flooring';
    box(-3.043,.015,2.305,5.182,.029,1.502,0xab8e6a,.959);
    for(let i=0;i<9;i++)box(-5.34+.574*i,.037,2.305,.565,.023,1.498,tint(0xb58e6f,.873+.227*random()),.826);
    for(const u of [-5.482,-2.857]){
      box(u,2.299,1.734,.204,.317,.141,0xffca7f,-2.76);
      for(const v of [2.123,2.478])box(u,v,1.734,.322,.057,.225,iron);
    }
    layer='upper';
    // Reclaimed attic lights and a restored window sill, no fictitious fourth storey.
    for(const u of [.936,2.86,4.773]){
      box(u,1.07,.233,1.138,.207,.234,0x8f4931,.749);
      for(let j=0;j<11;j++){
        const x=u+.937*(random()-.5),h=1.23+.259*random();
        rod([x,1.143,.284],[x+.028,h,.228],.019,0x486126,4,.037);
        rod([x,h,.234],[x,h+.07,.245],.059,pick([0xa93630,0xe3c478,0xd6ccc4]),6,.024);
      }
    }
    layer='balcony';
    chair(8.47,0,-6.84);
    rod([7.794,0,-6.56],[7.794,.684,-6.56],.058,0x523c2d,6);
    rod([7.794,.672,-6.56],[7.794,.723,-6.56],.491,0x8c6a43,16);
    for(const u of [7.522,8.046])rod([u,.733,-6.56],[u,.852,-6.56],.04,0xd4d8cd,9,.054);
    for(let j=0;j<15;j++)box(7.804,.019,-5.516+j*.169,1.76,.018,.17,[0x7e3733,0x4d3942,0xb18454,0x4d3942,0x7e3733][j%5]);
    // Lower garden and cattle are optional, using the bake from the same game.
    frame();layer='garden';
    for(let i=0;i<2;i++){
      box(8.858,lower+.073,2.256+i*3.09,1.292,.167,2.606,0x54412d,.976);
      for(const s of [-1,1])box(8.858+s*.637,lower+.134,2.256+i*3.09,.062,.286,2.718,0x76543b,.782);
      for(let k=0;k<16;k++){
        const x=8.572+.598*(k%2),z=1.167+3.09*i+.302*Math.floor(k/2);
        for(let f=0;f<5;f++){
          const alpha=tau*f/5,t=.121+.078*random();
          const leaf=[x+t*cos(alpha),lower+.297+random()*.142,z+t*sin(alpha)];
          const left=[leaf[0]-.086*sin(alpha),leaf[1]-.069,leaf[2]+.086*cos(alpha)];
          const right=[leaf[0]+.086*sin(alpha),leaf[1]-.069,leaf[2]-.086*cos(alpha)];
          face([[x,lower+.143,z],left,leaf,right],pick([0x566e2c,0x476423,0x70813d]),.597);
        }
        rod([x,lower+.177,z],[x,lower+.29,z],.067,i?0x9e4728:0x9fac4a,7,.044);
      }
    }
    layer='trough';
    frame(cowX-1.913,cowZ-3.33);
    box(1.913,lower+.198,4.674,1.765,.39,.349,0x715a43,.954);
    box(1.913,lower+.385,4.674,1.626,.036,.278,0xb8984b,.78);
    frame();
    const leaves={};
    let unlatched=0;
    function handle(p,yaw){
      if(p.car>=0||p.inside||p.ride||p.action||abs(p.x-X)>18||abs(p.z-Z)>18)return;
      const [u,v]=local(p.x,p.z);
      if(p.footY>Y-4.39||abs(u-passage)>.864||abs(v-hingeZ)>(v>hingeZ?2.195:1.66))return;
      if(unlatched>0||garden>=.05)return;
      if(v<=hingeZ)return 'Открыть калитку';
      if(yaw!=null&&cos(yaw-a)>.68)return 'Калитка слева';
      return 'Потянуть ручку';
    }
    function pull(p){
      if(!handle(p))return false;
      unlatched=3.2;p.gardenPull=1.34;return true;
    }
    let lid=0,gate=0,garden=0,open=false,visiting=false,drawn=false,fill=0,firstSwing=0,firstHold=0;
    let owner=null;
    function doors(p,delta,peers){
      const [u,v]=local(p.x,p.z);
      let doorNear=false,gateOpen=false,gardenOpen=false,firstNear=false;
      // Share the door motion from the same interpolated poses as the avatars.
      // A friend below the bridge must not open the upper gate.
      function approach(q,x,z){
        if(q.inside||q.ride||q.car>=0)return;
        const h=(q.footY??Y+street)-Y;
        if(h< -1.32&&abs(x-firstX)<1.31&&z>pivotZ-2.25&&z<sideEntry.near){
          firstHold=1.16;
          firstNear||=z<pivotZ+.39&&z>pivotZ-1.56;
        }
        // Both viewpoints follow the same pair of hands, even when the
        // visitor watches from the garden and never touches the hatch.
        if(q!==p&&q.wellLid===1&&h< -4.38&&x>wx&&hypot(x-wx,z-wz)<2.73)visiting=true;
        if(abs(x-gx)<1.071&&abs(z-gz)<1.085&&h<.95&&h> -2.16){
          gateOpen=true;doorNear||=abs(x-gx)<1.218&&abs(z-gz)<.524;
        }
        if(abs(x-passage)<1.2&&abs(z-hingeZ)<2.227&&h< -3.1){
          if(q.gardenPull>0)unlatched=max(unlatched,1.86);
          if(garden>.15||unlatched>0)gardenOpen=true;
        }
      }
      visiting=false;
      approach(p,u,v);
      for(const q of peers)if(q.remote&&!q.stale&&abs(q.x-X)<19&&abs(q.z-Z)<19)approach(q,...local(q.x,q.z));
      const d=hypot(u-wx,v-wz);
      if(d>2.65||u<wx||p.inside||p.car>=0||p.ride||p.footY>Y-4.39||!p.wellLid){
        open=false;drawn=false;p.bucketFull=p.wellLid=p.drawAt=0;p.drawStep=null;
      }
      const dt=min(.09,max(.001,delta));
      const slide=(val,on,fast)=>fast?1:val+((on?1:0)-val)*(1-Math.exp(-dt*14));
      gate=slide(gate,gateOpen,doorNear);
      firstHold=max(0,firstHold-dt);
      firstSwing=firstNear?1:min(1,max(0,firstSwing+dt*(firstHold?2.45:-1.67)));
      leaves.firstDoor.rotation.y=PI/2*(1+ramp(0,1,firstSwing));
      if(p.gardenPull>0)p.gardenPull=max(0,p.gardenPull-dt);
      unlatched=max(0,unlatched-dt);
      garden=min(1,max(0,garden+dt*((gardenOpen||unlatched>0)?1.23:-1.11)));
      // Keep the metal panel away from the worker and the full pail.
      const withdrawing=q=>q.pail&&!q.inside&&q.car<0&&!q.stale&&hypot(...local(q.x,q.z).map((v,i)=>v-(i?wz:wx)))<1.71;
      lid=slide(lid,open||visiting||lid>.55&&(withdrawing(p)||peers.some(withdrawing)),false);
      leaves.gateR.position.x=-1.088*gate;
      const angle=PI/2-1.544*ramp(.193,1,garden);
      leaves.gardenGate.position.set(hingeX,lower,hingeZ);leaves.gardenGate.rotation.y=angle;
      leaves.gardenHandle.position.set(hingeX+.978*sin(angle),lower+.951,hingeZ+.978*cos(angle));
      leaves.gardenHandle.rotation.set(-.54*(ramp(0,.16,garden)-ramp(.16,.37,garden)),angle,0,'YXZ');
      leaves.wellHatch.position.set(-.569,lower+.888,.241);
      leaves.wellHatch.rotation.y=-1.921*lid;
      const drawing=q=>!q.stale&&q.drawAt&&q.wellLid&&!q.inside&&q.car<0&&!q.ride&&
        hypot(...local(q.x,q.z).map((v,i)=>v-(i?wz:wx)))<1.168;
      owner=drawing(p)?p:null;
      for(const q of peers)if(drawing(q)&&(!owner||q.drawAt<owner.drawAt))owner=q;
      if(!open||!drawn)fill=0;
      else if(!p.drawStep)fill=min(1,p.drawAt?(p.drawTime??fill):fill+dt/4.5);
      const full=visiting&&peers.some(q=>!q.stale&&q.wellLid&&q.bucketFull);
      const f=owner&&owner!==p?(owner.drawTime??0):full&&!owner?1:fill;
      const dip=ramp(.29,.443,f)-ramp(.464,.623,f);
      const lift=ramp(.19,.264,f)-ramp(.27,.375,f);
      const carry=ramp(.467,.641,f)-ramp(.735,.867,f);
      const out=ramp(.184,.296,f)-ramp(.559,.698,f);
      const take=ramp(.623,.749,f);
      // At the end of the lift, draw the handle out of the niche towards
      // the right hip. No second bucket is left on the sill.
      const takeAway=ramp(.736,.994,f);
      const bucket=leaves.pail;
      bucket.visible=!!(open||visiting);
      bucket.position.set(.016,lower+.448+.114*lift-.231*dip+.26*carry-.086*ramp(.72,.867,f),.027-.201*out+.167*take);
      bucket.position.lerp(new T.Vector3(.258,lower+.194,.605),takeAway);
      bucket.rotation.x=-.094*dip+.055*sin(f*PI*9)*carry;
      const water=leaves.waterLine;
      water.visible=bucket.visible&&f>.397;
      water.position.copy(bucket.position);water.position.y+=.024+.215*ramp(.397,.545,f);
      const wave=leaves.ring;
      wave.visible=f>.368&&f<.668;
      wave.scale.setScalar(.161+.092*ramp(.368,.668,f));wave.position.set(0,lower+.398,-.205);
    }
    function drawPose(q){
      if(work.has(q))return work.get(q);
      if(!owner||q!==owner&&(!owner.pid||owner.pid!==q.pid))return;
      const f=q.drawTime??fill;
      const reach=ramp(.006,.18,f);
      const dip=ramp(.228,.398,f)-ramp(.488,.65,f);
      const raise=ramp(.59,.709,f)-ramp(.737,.851,f);
      const relax=ramp(.731,1,f);
      const bend=.693*(reach-relax)+.362*dip-.344*raise;
      return {reach,bend,crouch:.128*(reach-relax)+.112*dip-.092*raise,
        handle:leaves.pail.localToWorld(new T.Vector3(0,.556,0))};
    }
    const canDraw=p=>{
      if(p.pail>=3&&!p.drawAt||p.car>=0||p.inside||p.ride||p.action||abs(p.x-X)>18||abs(p.z-Z)>18)return false;
      const [u,v]=local(p.x,p.z);
      return u>wx+.17&&p.footY<=Y-4.39&&hypot(u-wx,v-wz)<2.17;
    };
    function prompt(p){
      if(!canDraw(p))return;
      if(owner&&owner!==p)return 'У колодца занято';
      return open?(drawn?(fill<1?'Набираем воду…':'Берём ведро…'):'Набрать воды'):visiting?'Набрать воды':'Открыть колодец';
    }
    function water(p){
      if(!canDraw(p)||owner&&owner!==p)return;
      if(!open){p.wellLid=1;open=true;if(!visiting)return ''}
      if(!drawn){drawn=true;fill=0;return 'draw'}
      if(fill<1)return;
      p.bucketFull=p.wellLid=p.drawAt=0;open=false;drawn=false;return '';
    }
    const toggled=[];
    const cow=rooms?.get(12);
    if(cow){
      const o=new T.Mesh(cow,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
      o.position.set(cowX,lower,cowZ);o.rotation.y=-.55;o.name='cow';o.castShadow=o.receiveShadow=true;
      toggled.push(o);long.add(o);
    }
    // Young trees take root behind the lower wall. Keep the crowns high
    // enough for the stair approach and leave the view through the gate open.
    const crowns=[],saplings=[[6.84,10.61,4.62,.872],[8.91,10.32,4.67,1.064],[4.666,13.717,2.816,1.253]];
    layer='detail';
    for(const [x,z,h,w] of saplings){
      const base=lower,trunk=[x-.081,base+h*.37,z-.061];
      const top=[x+.217,base+h*.93,z+.116];
      rod([x,base-.164,z],trunk,.082,0x554534,6,.053);
      rod(trunk,top,.054,0x504334,6,.021);
      for(let j=0;j<16;j++){
        const a=2.39*j,p=j/15;
        const spread=w*(.85+.37*random())*(1-.73*p);
        const pos=[x+spread*cos(a),base+h*((x>6?.7:.528)+p*(x>6?.26:.432))+random()*.382,z+spread*sin(a)];
        const start=trunk.map((s,k)=>s+p*.92*(top[k]-s));
        const bend=[pos[0]*.591+start[0]*.409,pos[1]-.154-.124*w,pos[2]*.522+start[2]*.478];
        rod(start,bend,.023,0x63523e,4,.017);
        rod(bend,pos,.017,0x534332,4,.006);
        crowns.push([...pos,w*.637+.195]);
      }
    }
    // The long table and both benches are permanent, so every visitor
    // can use the same four places even before buying any decorations.
    const woods=[0xa87142,0x966035,0x915b34,0xb37e49,0xa66a38];
    layer='detail';
    frame(teaX,teaZ);
    for(let j=0;j<5;j++)box((j-2)*.19,teaY+.769,0,.186,.062,2.356,woods[j],.6);
    for(const d of [-1,1]){
      for(const s of [-1,1]){
        box(.348*d,teaY+.35,s*.864,.096,.775,.111,0x56351f,.82);
        box(d*.99,teaY+.191,s*.904,.213,.476,.088,0x643f25,.86);
        box(d*s*.348,teaY+.675,d*.873,.11,.125,.159,0x583b25,.684);
        box(d*1.157,teaY+.41,s*.89,.068,.946,.063,0x744728,.81);
      }
      box(.99*d,teaY+.446,0,.411,.069,2.337,woods[3],.76);
      box(1.158*d,teaY+.822,0,.067,.197,2.357,woods[1],.84);
      box(.358*d,teaY+.687,0,.056,.104,1.857,woods[2],.86);
    }
    // Kilim runner with borders woven into the corners.
    layer='runner';
    box(0,teaY+.806,0,.716,.01,2.387,0x932e27,.81);
    for(const side of [-1,1]){
      box(side*.306,teaY+.814,0,.037,.007,2.397,0xe9c28c);
      box(0,teaY+.693,1.191*side,.716,.235,.016,0x9d392e);
      for(const h of [.602,.647])box(0,teaY+h,1.201*side,.716,.017,.011,0xe3c391);
    }
    for(let j=-3;j<=3;j++){
      const diamond=(y,s,c)=>face([[s,y,j*.32],[0,y,j*.32-s*.738],[-s,y,j*.32],[0,y,j*.32+s*.738]],c,.344);
      diamond(teaY+.818,.193,0xf2d6a1);diamond(teaY+.82,.136,0x194548);diamond(teaY+.821,.061,0xe0aa61);
    }
    // Brass samovar, curved handles and glasses on saucers.
    layer='samovar';
    for(const [z,r1,t,r2,c] of [[.825,.138,.884,.097,0x835021],[.884,.107,.934,.149,0xc18a40],[.934,.149,1.114,.153,0xe4ad60],[1.114,.157,1.166,.117,0x8f5a26],[1.166,.168,1.193,.139,0xeaaf58],[1.193,.078,1.263,.073,0x543820],[1.268,.082,1.351,.069,0xa97a4b],[1.351,.044,1.382,.032,0x462d17]])
      rod([0,teaY+z,0],[0,teaY+t,0],r1,c,12,r2);
    const glasses=[];
    for(const s of [-1,1]){
      link([[.13*s,teaY+.967,0],[.221*s,teaY+.999,0],[.21*s,teaY+1.096,0],[.127*s,teaY+1.09,0]],.013,0x64381c,5);
      for(const d of [-1,1]){
        const index=(d>0?0:2)+(s>0?1:0);
        const x=s*.383,z=d*.562-s*.131;
        rod([x,teaY+.819,z],[x,teaY+.835,z],.073,0xf1e3c7,8,.095);
        frame();layer='teaGlass'+index;
        rod([0,0,0],[0,.084,0],.043,0x863b1c,8,.036);
        rod([0,.084,0],[0,.134,0],.036,0xc65c1b,8,.046);
        rod([0,.134,0],[0,.142,0],.046,0xe0b466,8);
        glasses[index]={x:teaX+x,z:teaZ+z,s};frame(teaX,teaZ);
        layer='samovar';
      }
    }
    link([[0,teaY+.96,.122],[0,teaY+.963,.216],[0,teaY+.916,.225]],.015,0xb08245,6);
    frame();
    // Small lamps draped between branches. Keep them in a single draw.
    layer='garland';
    let prev;
    for(let j=0;j<=22;j++){
      const u=j/22,x=12.08+4.94*u,y=teaY+2.98-.531*sin(PI*u),z=4.82-.129*u;
      const cur=[x,y,z];
      if(j)rod(prev,cur,.009,0x3c3729,4);
      if(j%2){
        rod(cur,[x,y-.079,z],.018,0x3a3229,5);
        rod([x,y-.078,z],[x,y-.187,z],.042,0xffdf9a,6,.052,-2.9);
      }
      prev=cur;
    }
    const fruitTrees=[
      [12.08,4.82,4.09,1.195],[17.02,4.69,4.294,1.557],
      [11.99,-1.43,4.663,1.294],[16.52,-1.306,4.16,1.328],
      [14.55,-4.19,4.43,1.43],[19.71,-3.81,4.71,1.593],
      [20.022,.12,3.92,1.137],[22.14,4.23,4.938,1.554],
      [14.774,7.11,3.94,1.123]
    ];
    // Instance the leafy, fruit-bearing part of the trees. A handful of
    // crooked limbs defines the outline and a lime wash covers the trunk.
    const placements=[];
    layer='detail';
    for(const [x,z,h,w] of fruitTrees){
      const p=point(x,z),y=terrain?.(p.x,p.z)-Y,base=Number.isFinite(y)?y:orchardY(x,z);
      const fork=[x+.059,base+1.35,z+.085];
      rod([x,base-.307,z],[x+.042,base+.789,z+.05],.123,0xcebe9d,7,.084,.921);
      rod([x+.042,base+.789,z+.05],fork,.089,0x62513a,6,.077,.988);
      for(let i=0;i<8;i++){
        const a=i*2.399+x,span=w*(1-i*.096)*(.871+.29*random());
        const shoulder=[x+.43*span*cos(a),base+h*(.413+i*.029),z+.43*span*sin(a)];
        const end=[x+span*cos(a),base+h*(.614+i*.05)+.231*random(),z+span*sin(a)];
        rod(fork,shoulder,.052,0x5a462e,4,.039);
        rod(shoulder,end,.039,0x52432d,4,.012);
        placements.push([...end,.84*w+random()*.227,a]);
      }
    }
    // Small orchard above the valley. Batch the ironwork, food and grill
    // separately so the skewers can actually turn on their longitudinal axes.
    const fruit=window.KubachiFruit;
    const soilAt=([x,z])=>{
      const p=point(x,z),h=terrain?.(p.x,p.z)-Y;
      return Number.isFinite(h)?h:orchardY(x,z);
    };
    const sites=fruit.sites.map(([x,z])=>[x,z,soilAt([x,z])]);
    const [gxFire,gzFire]=fruit.grill,fireY=soilAt(fruit.grill);
    frame(gxFire,gzFire);layer='ironwork';
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)
      box(i*.466,fireY-.049,j*.445,.458,.147,.437,tint(0x97836c,.81+random()*.25),1);
    for(const d of [-1,1]){
      box(0,fireY+.771,.229*d,1.056,.253,.027,0x393432,.83);
      box(.518*d,fireY+.778,0,.029,.256,.46,0x332e29,.865);
      box(0,fireY+.903,.229*d,1.1,.021,.036,0x6d6253,.73);
      box(.603*d,fireY+.851,0,.216,.029,.422,0x835b37,.79);
      box(.468*d,fireY+.243,0,.032,.038,.437,iron);
      for(let j=-5;j<=5;j++)box(j*.085,fireY+.724,.244*d,.034,.031,.005,0x151614);
      for(const s of [-1,1])box(.47*s,fireY+.274,.191*d,.046,.865,.043,0x2d2a27,.783);
    }
    box(0,fireY+.694,0,1.014,.057,.444,0x22201f);
    for(let i=-2;i<3;i++)box(0,fireY+.269,i*.075,.918,.029,.062,woods[2+(i%2)]);
    for(let i=-5;i<=5;i++){
      for(let j=-2;j<=2;j++){
        layer=(j+i)%2?'embers':'ironwork';
        const x=i*.089,y=fireY+.814+.016*sin(i+3*j),z=j*.077;
        const c=pick([0x25211f,0x3a322d,0x271e1c]);
        face([[x-.039,y,z+.035],[x+.039,y-.009,z+.035],[x+.039,y,z-.035],[x-.039,y+.016,z-.035]],c,.74);
      }
    }
    frame();layer='skewer';
    rod([0,0,-.278],[0,0,.375],.008,0xd4cfc2,5);
    rod([0,0,.281],[0,0,.432],.019,0x73412a,7,.024);
    for(let j=-2;j<=2;j++){
      layer='meat';
      const z=j*.075;
      const s=.042+.014*cos(j*7),x=.009*sin(j*13);
      box(x,.009*sin(j*5),z,s*1.93,s*1.74,.061,tint(0xffffff,.793+.192*cos(j*2)),.7);
      rod([x,.008*cos(j*5),z-.03],[.012*sin(j*3),-.006,z+.029],s*1.119,0xeec996,7,s*.92);
      for(const a of [-1,1])box(x,a*s*.977,z+.013*cos(j*6),.054,.006,.011,0x533529);
      layer='skewer';
      if(j<2)rod([0,0,z+.032],[0,0,z+.04],.048,j%2?0x739036:0xd7c7a5,6);
    }
    // Each plate comes off the table as its portion is taken.
    layer='dish';
    rod([0,0,0],[0,.024,0],.092,0xe6d2a2,13,.132);
    rod([0,.024,0],[0,.029,0],.119,0x366b6b,13);
    for(let j=0;j<5;j++){
      const x=.067*cos(j*1.55),z=.067*sin(j*1.55);
      rod([x,.029,z],[x+.006,.084+.013*(j%2),z+.014],.042,j===4?0xa62317:0x7c3921,6,.032);
    }
    // One tapered trunk with crooked limbs is reused at three growth scales.
    layer='fruitWood';
    rod([0,-.177,0],[.046,1.115,.049],.098,0x9d825d,7,.052);
    const shoots=[];
    for(let i=0;i<7;i++){
      const t=i===0?-1.57:i===1?-2.62:i*2.399+1.12;
      const x=(.81-.094*i)*cos(t),z=(.81-.094*i)*sin(t),y=1.673+i*.207;
      rod([.046,.868+.054*i,.046],[x,y,z],.031,0x62442f,5,.011);
      for(let n=0;n<3;n++){
        const end=[x+.168*cos(t+n*2.09),y+.029*cos(n*4),z+.168*sin(t+n*2.09)];
        rod([x,y,z],end,.013,0x523627,4,.008);
        rod(end,[end[0],end[1]-.136,end[2]],.009,0x61432b,4,.007);
      }
      shoots.push([x,y,z,t]);
    }
    // Low spurs face the four working positions. Solve towards the exact
    // fruit centre, then hand that fruit to the wrist during the pull.
    const spurs=Array.from({length:4},(_,i)=>{
      const t=i*PI/2,dx=.416*cos(t)+.132*sin(t),dz=.416*sin(t)-.132*cos(t);
      const height=1.427+.021*cos(t*3);
      rod([.046,1.046,.046],[dx,height+.119,dz],.024,0x61432b,5,.009);
      rod([dx,height+.119,dz],[dx,height,dz],.009,0x53371f,4,.006);
      return [dx,height,dz];
    });
    layer='treeSoil';
    rod([0,-.073,0],[0,.056,0],.423,0x624330,11,.353,.965);
    layer='fallingWater';
    for(const dx of [-.013,.011,.002])rod([dx,0,0],[dx*3,-1,dx],.006,0x87cddd,4,.003,-.278);
    layer='bite';
    rod([0,0,0],[.015,.057,.008],.037,0x843718,5,.032);
    rod([0,-.059,0],[0,.004,0],.005,0xc3b297,4);
    let orchardLeaves,oldApples;
    const canopyCut={value:1.73};
    const wellRig=new T.Group();
    wellRig.position.set(wx,0,wz);wellRig.rotation.y=PI/2;long.add(wellRig);
    // Each optional layer can be changed without rebuilding the house.
    for(const [name,b] of sets){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      geo.setAttribute('color',new T.Uint8BufferAttribute(b.c,3,true));
      geo.setAttribute('wear',new T.Float32BufferAttribute(b.w,1));geo.setIndex(b.i);
      geo.computeBoundingSphere();
      const glass=mat;
      const item=new T.Mesh(geo,glass);item.name=name;item.castShadow=item.receiveShadow=true;
      if(name==='firstDoor'){
        leaves[name]=item;item.position.set(pivotX,sideEntry.base,pivotZ);short.add(item);
      }
      else if(['gateL','gateR','gardenFixed','gardenGate','gardenHandle'].includes(name)){leaves[name]=item;long.add(item)}
      else if(['wellHatch','pail','waterLine','ring'].includes(name)){leaves[name]=item;wellRig.add(item)}
      else if(name.startsWith('teaGlass')){glasses[Number(name.slice(-1))].mesh=item;short.add(item)}
      else if(['bite','fallingWater','ironwork','embers','skewer','meat','dish','fruitWood','treeSoil'].includes(name)){leaves[name]=item;short.add(item)}
      else if(name==='detail')short.add(item);
      else if(name==='shell'||name==='wellBase')long.add(item);
      else{long.add(item);toggled.push(item)}
    }
    // Low native ground cover, crooked shoots and taller scrub at the foot of
    // the rough gate wall, all from the same atlas as the village hillsides.
    if(loader){
      const a=[],n=[],uv=[],rgb=[],idx=[];
      function spray(x,y,z,angle,width,h,plant,tone){
        if(x< -5.59&&x> -8.34&&z<sideEntry.apron+.13&&z>sideEntry.mouth)return;
        const first=a.length/3,c=cos(angle),s=sin(angle);
        for(const t of [0,.56,1])for(const sign of [-1,1]){
          const lateral=width*sign*(.34+.16*t),bend=.24*h*t*t;
          a.push(x+c*lateral-s*bend,y+h*(t-.11),z+s*lateral+c*bend);
          n.push(c*.46*sign,.89,s*.46*sign);
          const l=tone*(.77+.44*t);
          if(plant>=8)rgb.push(.773*l,.718*l,.861*l);
          else rgb.push(.869*l,.881*l,.887*l);
          uv.push((plant%4+.5+.488*sign)*.25,(Math.floor(plant/4)+.988-.977*t)*.25);
        }
        for(const i of [first,first+2])idx.push(i,i+2,i+1,i+1,i+2,i+3);
      }
      function patch(x,z,h,w,bush=false){
        const pt=point(x,z);
        const y=terrain?.(pt.x,pt.z)??Y+grade(x,z,-5.6-.453*x);
        const count=bush?13:3;
        for(let j=0;j<count;j++){
          const k=j*2.401+random()*.214;
          const u=bush?w*random()*.368:.036;
          const kind=bush?8+Math.floor(random()*8):random()<.054?4+Math.floor(random()*4):Math.floor(random()*4);
          spray(x+u*cos(k),y-Y+.014,z+u*sin(k),k,w*(.517+.542*random()),h*(.672+.417*random()),kind,.633+.259*random());
        }
      }
      for(const [x,y,z,w] of crowns){
        for(let j=0;j<9;j++){
          const k=2.39*j,u=w*random()*.465;
          const plant=8+Math.floor(random()*8);
          spray(x+u*cos(k),y-w*random()*.588,z+u*sin(k),k,w*(.519+.315*random()),w*(.499+.437*random()),plant,.794+random()*.425);
        }
      }
      for(let j=0;j<324;j++){
        let x=-7.84+random()*17.73,z=.137+random()*7.81;
        if(abs(z-wz)<1.1&&x> -2.32&&x<.46)continue;
        if(x<-.56){
          if(x> -5.44&&x< -2.981||z>5.003||x> -2.23&&z<3.02)continue;
        }else if(x<.061||z>6.21&&x<5.55||abs(x-track(z))<.786||hypot(wx-x,wz-z)<1.45||x>8.117||z<1.74)continue;
        patch(x,z,.082+.271*random(),.278+.393*random());
      }
      for(let j=0;j<85;j++){
        const x=1.673+random()*8.116,z=8.95+random()*4.976;
        if(x<6.32&&z<11.86||z>12.03&&x<5.73)continue;
        if(x>7.96&&x<9.87&&z<10.76)continue;
        const scale=(x>4.6&&x<7.418)?.487:1;
        patch(x,z,scale*(.228+.641*random()),scale*(.352+.317*random()));
        if(j%2===0){
          const g=point(x,z),b=(terrain?.(g.x,g.z)??Y+grade(x,z,-5.6-.453*x))-Y;
          spray(x,b,z,random()*tau,.373+random()*.416,.355+random()*.461,pick([1,2,2,7]),1.021);
        }
      }
      for(const [x,z,h,w] of [[.15,3.71,.513,.407],[3.12,1.105,.965,.877],[6.9,12.623,.924,1.13],[7.45,12.07,1.101,1.228],[7.338,8.991,.542,.513],[9.78,11.977,.936,.652],[5.835,6.024,.766,.626],[6.972,8.118,.338,.385],[.217,5.879,1.337,.983],[-6.223,1.322,.615,.71],[-1.016,3.276,.541,.558],[-.999,4.739,.344,.346]])patch(x,z,h,w,true);
      // Leave both approaches readable. Low rushes cross the beaten path
      // while tall weeds grow in the retaining wall and around the shed.
      // Climbing shoots at the bottom of the lane follow the retaining
      // wall. Tuck each root into a joint and group the leaves on stems.
      for(let i=0;i<14;i++){
        const start=-.318+random()*4.772,h=.823+random()*2.589;
        for(let j=0;j<12;j++){
          const x=start+.116*sin(i+j*.51),y=lower+j*h/12;
          spray(x,y,11.91-.109*sin(j*.26),PI+.34*sin(i+j*3.1),.491+random()*.363,
            .436+random()*.57,8+Math.floor(random()*8),.572+.285*random());
        }
      }
      for(let i=0;i<turns;i++){
        for(const u of [inner+.084,outer-.066]){
          const [x,y,z]=arc(u,i+.41,tread(i+1));
          if(random()>.42)spray(x,y,z,i*2.39,.225,.14+.245*random(),i%4,.837);
        }
      }
      for(let j=0;j<415;j++){
        const x=-8.54+random()*8.96,z=4.83+random()*6.97;
        if(x> -3.49&&z>=8.33||x< -3.53&&z>10.51||z>11.57)continue;
        const y=lawn(x,z),k=abs(x-gx)<.724||x< -7.52?.35:1;
        const size=(.311+random()*.31)*Math.sqrt(k),height=k*(.124+random()*.343);
        for(const a of [0,1.56])spray(x,y-.01,z,j*2.399+a,size,height,j%4,.89);
      }
      for(let j=0;j<425;j++){
        const x=-.211+random()*8.44,z=.118+random()*7.854;
        if(x<.916&&z<2.58)continue;
        const u=point(x,z),y=(terrain?.(u.x,u.z)??Y+grade(x,z,lower))-Y;
        if(abs(x-track(z))<.343)continue;
        const k=abs(x-track(z))<.567?.49:x>3&&z>2?.76:1;
        const size=(.32+random()*.459)*Math.sqrt(k),height=k*(.301+random()*.457);
        for(const a of [0,1.57])spray(x,y-.017,z,2.4*j+a,size,height,j%4,.853);
      }
      for(const [x,y,z,w] of [[-5.8,-2.548,10.36,.71],[-4.17,-2.538,10.29,.87],[-3.701,-2.386,10.22,.92],
        [-7.61,-2.389,10.39,.548],[-8.26,-2.465,10.721,.665],[-6.9,-2.436,10.21,.593],
        [3.986,-5.117,11.312,1.076],[3.911,-5.075,9.854,.91],[2.12,-5.112,11.552,.796],
        [1.207,-5.074,8.941,.712],[.31,-5.097,11.281,.916],[3.169,-5.115,11.557,1.139],
        [-8.31,-2.57,9.58,1.117],[-7.91,-2.37,8.98,1.02],[-3.29,-1.536,9.8,.873],
        [3.91,-5.118,10.15,.85],[3.57,-5.127,9.229,1.246],[2.01,-5.104,9.353,.98],
        [2.41,-5.155,11.316,1.22],[2.61,-5.125,9.071,.921],[3.21,-5.117,10.733,.611],
        [.072,-5.17,4.515,.777],[.317,-5.111,3.98,.674],[1.87,-5.16,.33,.79],[4.315,-5.071,.39,.883],[5.117,-5.12,.191,.65]]){
        for(let i=0;i<8;i++)spray(x+.213*cos(i*2.4),y,z+.147*sin(i*2.4),i*2.4,w*.91,w*(.48+.841*random()),i%4,.762);
      }
      // Low grass outside the beaten path leading to the benches.
      for(let i=0;i<184;i++){
        const x=10.85+random()*10.82,z=-5.12+random()*12.42;
        if(hypot(x-gxFire,z-gzFire)<1.33||hypot(x-teaX,z-teaZ)<2.362||abs(z-7.44+3.85*ramp(9.92,15.32,x))<.66||
           x>15&&abs(z-3.79+.47*(x-15)-.58*sin(x*1.06))<.73)continue;
        const p=point(x,z),y=(terrain?.(p.x,p.z)??Y+orchardY(x,z))-Y;
        for(let k=0;k<2;k++)spray(x,y,z,k*2.38+x,.193+.301*random(),.114+.24*random(),pick([0,1,1,2,3,5]),.89);
      }
      const leaves=new T.BufferGeometry();
      for(const [name,data,d] of [['position',a,3],['normal',n,3],['color',rgb,3],['uv',uv,2]])leaves.setAttribute(name,new T.Float32BufferAttribute(data,d));
      leaves.setIndex(idx);
      const turf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.212,alphaToCoverage:true});
      turf.customProgramCacheKey=()=>'estate-foliage-v5';
      turf.onBeforeCompile=s=>{
        s.uniforms.canopyCut=canopyCut;
        // Keep foreground leaves away from the near plane while looking
        // back through the orchard. Ground cover uses the same atlas.
        s.vertexShader='varying float gardenDepth;\n'+s.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n #ifdef USE_INSTANCING\n gardenDepth=-mvPosition.z;\n#else\n gardenDepth=10.;\n#endif\n');
        s.fragmentShader='uniform float canopyCut; varying float gardenDepth;\n'+s.fragmentShader.replace('void main() {',
          'void main() {\nif(gardenDepth<canopyCut)discard;\n');
        s.fragmentShader=s.fragmentShader
          .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
          .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb/=max(.876,diffuseColor.a);totalEmissiveRadiance=diffuseColor.rgb*.142;');
      };
      const plants=new T.Mesh(leaves,turf);plants.visible=false;plants.receiveShadow=true;plants.name='Нижний двор';short.add(plants);
      a.length=n.length=uv.length=rgb.length=idx.length=0;
      for(let i=0;i<24;i++){
        const t=2.4*i,r=.63*Math.sqrt(random());
        spray(r*cos(t),-.52+.386*random(),r*sin(t),t,.643+random()*.62,.75+.481*random(),8+Math.floor(8*random()),1.005+random()*.35);
      }
      const crown=new T.BufferGeometry();
      for(const [name,data,d] of [['position',a,3],['normal',n,3],['uv',uv,2],['color',rgb,3]])crown.setAttribute(name,new T.Float32BufferAttribute(data,d));
      crown.setIndex(idx);
      const leafs=new T.InstancedMesh(crown,turf,placements.length);
      const apple=new T.SphereGeometry(.053,8,5);
      apple.setAttribute("color",new T.Float32BufferAttribute(new Float32Array(apple.attributes.position.count*3).fill(1),3));
      const apples=new T.InstancedMesh(apple,new T.MeshLambertMaterial({vertexColors:true}),placements.length*3);
      const matrix=new T.Matrix4();
      placements.forEach(([x,y,z,w,a],i)=>{
        leafs.setMatrixAt(i,matrix.makeRotationY(a).scale(new T.Vector3(w,w*.922,w)).setPosition(x,y,z));
        leafs.setColorAt(i,new T.Color([0xf1d476,0xadcb92,0xd3d984,0xe2de99][Math.floor(i/8)%4]));
        for(let j=0;j<3;j++){
          apples.setMatrixAt(3*i+j,matrix.makeTranslation(x+w*.421*cos(a+j*2),y-w*(.236+.134*random()),z+w*.421*sin(a+j*2)));
          apples.setColorAt(3*i+j,new T.Color(pick([0xc84c24,0xe59535,0xf7ab43,0xb33722])));
        }
      });
      leafs.receiveShadow=leafs.castShadow=true;
      oldApples=apples;
      orchardLeaves=sites.map(()=>{
        const bush=new T.InstancedMesh(crown,turf,shoots.length);
        const crop=new T.InstancedMesh(apple,new T.MeshLambertMaterial(),shoots.length*3+spurs.length);
        for(const [j,[x,y,z]] of spurs.entries())crop.setMatrixAt(j+shoots.length*3,
          matrix.makeScale(.896,.847,.896).setPosition(x,y,z));
        const picked=new T.Mesh(apple,crop.material);picked.name='В руке';picked.visible=false;
        shoots.forEach(([x,y,z,a],i)=>{
          bush.setMatrixAt(i,matrix.makeRotationY(a).scale(new T.Vector3(.714,.778,.728)).setPosition(x,y+.178,z));
          bush.setColorAt(i,new T.Color(0xd0db8f));
          for(let n=0;n<3;n++)crop.setMatrixAt(i*3+n,matrix.makeScale(.712,.701,.712)
            .setPosition(x+.168*cos(a+n*2.09),y-.134+.029*cos(n*4),z+.168*sin(a+n*2.09)));
        });
        bush.castShadow=bush.receiveShadow=true;
        short.add(bush,crop,picked);return [bush,crop,picked];
      });
      apples.visible=leafs.visible=false;short.add(leafs,apples);
      loader.load('highland/scape/herbarium.webp?v=15',t=>{
        t.flipY=false;t.anisotropy=4;turf.map=t;turf.needsUpdate=true;plants.visible=leafs.visible=apples.visible=true;
      });
    }
    const copies=(key,n)=>{
      const all=[leaves[key]];
      while(all.length<n){const mesh=all[0].clone();short.add(mesh);all.push(mesh)}
      return all;
    };
    const trunks=copies('fruitWood',3),mulch=copies('treeSoil',3),plates=copies('dish',4);
    for(const patch of mulch){
      patch.material=mat.clone();
      patch.material.customProgramCacheKey=mat.customProgramCacheKey;
      patch.material.onBeforeCompile=mat.onBeforeCompile;
    }
    const spits=copies('skewer',6),meat=copies('meat',6);
    const browning=new T.MeshLambertMaterial(),coals=new T.MeshLambertMaterial();
    leaves.embers.material=coals;
    // Camera-facing puffs, one tiny alpha mask shared by the six plumes.
    const pixels=new Uint8Array(32*32*4).fill(255);
    for(let i=0;i<1024;i++){
      const d=hypot((i%32)-15.5,Math.floor(i/32)-15.5);
      pixels[4*i+3]=Math.round(255*(1-ramp(0,15.5,d)));
    }
    const mist=new T.DataTexture(pixels,32,32);mist.needsUpdate=true;mist.magFilter=T.LinearFilter;
    const wisps=spits.map(()=>{
      const w=new T.Sprite(new T.SpriteMaterial({map:mist,color:0xe7e5d8,transparent:true,depthWrite:false}));
      short.add(w);return w;
    });
    // The work pose is driven by a short server-timed cue. A late spectator
    // sees the current phase instead of replaying the whole gesture.
    const work=new Map(),bites=copies('bite',4);
    leaves.fallingWater.visible=false;
    // Reuse the well mesh and material for every player. The bail stays
    // pinned to the animated palm. Gravity sets the stream direction.
    function handPail(o){
      const bucket=leaves.pail.clone(),water=leaves.waterLine.clone(),stream=leaves.fallingWater.clone();
      const pivot=new T.Group();o.add(pivot,stream);pivot.add(bucket);bucket.add(water);
      bucket.name='carriedPail';bucket.position.set(0,-.556,0);bucket.rotation.set(0,0,0);
      water.position.set(0,.23,0);bucket.visible=true;
      stream.castShadow=false;
      return {pivot,water,stream};
    }
    function tend(p,peers,now){
      work.clear();for(const bite of bites)bite.visible=false;

      for(const cue of farm.grove?.motion||[]){
        const {by,at,i,op}=cue;
        const f=(now-at)/2200;
        if(f<0||f>=1)continue;
        const actor=by===(p.gardener||'solo')?p:peers.find(v=>v.pid===by&&!v.stale);
        if(!actor||actor.car>=0||actor.inside||actor.lift||actor.speed>.3)continue;
        if(op==='eat'&&actor.orchardSeat){
          const bite=bites[actor.orchardSeat-1];
          work.set(actor,{eat:ramp(.006,.417,f)-ramp(.591,.99,f),bite,show:f<.508});
          continue;
        }
        if(actor.orchardSeat)continue;
        const [x,z]=local(actor.x,actor.z),y=(actor.supportY??actor.footY??Y+soilAt([x,z]))-Y;
        const grill=i===3,[u,v]=grill?fruit.grill:fruit.sites[i];
        const angle=actor.a-a,c=cos(angle),s=sin(angle);
        if(hypot(x-u,z-v)>1.44||c*(u-x)+s*(v-z)<.31)continue;
        const atHand=(d,l,h)=>[x+c*d-s*l,y+h,z+s*d+c*l];
        const reach=ramp(.012,.295,f)-ramp(.72,.998,f);
        const swing=sin(f*PI*4),water=op==='water',plant=op==='plant';
        const bend=reach*(plant?1.03+.045*swing:water?.47+.065*swing:grill?.47:-.117);
        const crouch=reach*(plant?.267:water?.083:grill?.068:.013);
        let handle;
        if(op==='pick'&&orchardLeaves){
          const [du,h,dv]=spurs[(Math.round(Math.atan2(z-v,x-u)*2/PI)+4)%4];
          const [cx,cy,cz]=atHand(.237,.172,.884);
          const release=ramp(.422,.865,f);
          handle=point(u+du,v+dv,sites[i][2]+1.12*h).lerp(point(cx,cz,cy),release);
          const picked=orchardLeaves[i][2];
          picked.scale.setScalar(.917*(1-ramp(.846,.982,f)));
          work.set(actor,{reach,bend:.045*reach,crouch:0,handle,picked:f>=.421?picked:null});
          continue;
        }
        if(water){
          const [X,H,Z]=atHand(.104+.566*reach,.42-.289*reach,.751+.344*reach);
          handle=point(X,Z,H);
          work.set(actor,{reach,bend,crouch,handle,pour:f,floor:Y+sites[i][2]+.056});
          continue;
        }else if(grill){
          const side=Math.sign(x-gxFire);
          const atEnd=abs(x-gxFire)>.67;
          handle=point(gxFire+(atEnd?side*(.38-.067*sin(PI*f)):.098),gzFire+(atEnd?.362:Math.sign(z-gzFire)*.236),fireY+.945+.058*sin(PI*f));
        }else{
          const [X,H,Z]=atHand(plant?.693:.49+.114*swing,.112,plant?.385+.083*cos(f*4*PI):1.704+.11*swing);
          handle=point(X,Z,H);
        }
        work.set(actor,{reach,bend,crouch,handle});
      }
    }
    function cultivate(g,now){
      const {state}=fruit.barbecue(g,now),hot=!!g?.fire;
      leaves.ironwork.visible=leaves.embers.visible=!!g?.grill;
      const time=hot?(now-g.fire.start)/1000:0;
      const flip=g?.fire?.turn?ramp(.46,1.45,(now-g.fire.turn)/1000):0;
      if(hot){
        coals.color.setHex(state==='burnt'?0x58230e:0xff580d).multiplyScalar(.83+.116*sin(time*7));
        coals.emissive.setHex(0xe54005).multiplyScalar(.57+.192*sin(time*4.3));
        browning.color.setHex(0xe08868).lerp(new T.Color(0xc97842),ramp(0,7,time))
          .lerp(new T.Color(0x69341e),flip*.705+ramp(8,40,time)*.295);
        if(state==='burnt')browning.color.setHex(0x291910);
      }else{coals.color.setHex(0x241d1a);coals.emissive.setHex(0)}
      for(let i=0;i<6;i++){
        const a=spits[i],b=meat[i],w=wisps[i];
        a.visible=b.visible=w.visible=hot;
        if(!hot)continue;
        b.material=browning;
        a.position.set(gxFire+(i-2.5)*.151,fireY+.933+.055*sin(flip*PI),gzFire);
        a.rotation.z=flip*PI+i*.613+.09*cos(i*7);
        b.position.copy(a.position);b.rotation.copy(a.rotation);
        const k=(time*.558+i*.382)%1;
        w.position.set(gxFire+(i-2.5)*.126+.147*sin(5*k+i),fireY+.934+k*.824,gzFire+k*.236);
        w.scale.set(.13+k*.42,.27+k*.488,1);
        w.material.opacity=.176*sin(k*PI);
      }
      plates.forEach((o,i)=>{
        o.visible=i<(g?.portions||0);
        if(o.visible)o.position.set(teaX+(i%2?.192:-.192),teaY+.825,teaZ+(i<2?.873:-.873));
      });
      if(oldApples)oldApples.visible=canopyCut.value<2&&!(g?.next>now);
      for(let i=0;i<3;i++){
        const [x,z,y]=sites[i],tree=g?.trees?.[i],stem=trunks[i];
        const k=!tree?0:tree.mature?1:.29+.71*(tree.ready?ramp(tree.watered,tree.ready,now):0);
        const wet=tree?.watered?ramp(660,1450,now-tree.watered)*(1-ramp(tree.watered+4800,tree.ready,now)):0;
        mulch[i].material.color.setRGB(1-.627*wet,1-.59*wet,1-.47*wet);
        mulch[i].position.set(x,y,z);
        stem.visible=k>0;
        const planting=tree&&!tree.mature?ramp(tree.placed,tree.placed+1180,now):1;
        const size=k*planting;
        stem.position.set(x,y,z);stem.scale.set(size,size*1.12,size);
        if(orchardLeaves){
          const [leaves,fruiting,picked]=orchardLeaves[i];
          picked.visible=false;
          const cue=g?.motion?.find(m=>m.i===i&&m.op==='pick');
          const pulling=cue&&(now-cue.at)<926;
          leaves.visible=k>0;
          fruiting.visible=!!pulling||!!tree?.ready&&now>=tree.ready;
          leaves.position.copy(stem.position);leaves.scale.copy(stem.scale);
          fruiting.position.copy(stem.position);fruiting.scale.copy(stem.scale);
          if(fruiting.visible)fruiting.material.color.setHex(fruit.varieties[tree.kind].tone);
        }
      }
    }
    leaves.gardenFixed.position.set(seam+.014,lower,hingeZ);
    leaves.gardenFixed.rotation.y=PI/2;
    sets.clear();
    let farm={};
    function update(p,dt=1/60,peers=[]){
      farm=p.yardFarm||p.farm||{};
      // Overhead carrying view: cut away only foliage between the lens
      // and the playground. Keep the low cover, collision and shadows.
      const lens=p.errandView;
      canopyCut.value=lens?.eye&&lens.aim?Math.min(8.7,lens.eye.distanceTo(lens.aim)+.38):1.73;
      const range=hypot(p.x-X,p.z-Z);
      root.visible=(!p.inside||p.inside===21)&&range<163;
      short.visible=range<41;
      if(short.visible){
        if(!p.inside)doors(p,dt,peers);
        const now=Date.now()+(p.shared?p.courtClock||0:0);
        cultivate(farm.grove,now);tend(p,peers,now);
        for(let i=0;i<glasses.length;i++){
          const {mesh,x,z,s}=glasses[i];
          if(!(mesh.visible=!!farm.orchard?.samovar))continue;
          const guest=p.orchardSeat===i+1?p:peers.find(q=>!q.stale&&q.orchardSeat===i+1);
          const f=guest?.teaLift||0;
          mesh.position.set(x+s*.369*f,teaY+.835+.234*f+.055*sin(f*PI),z+s*.074*f);
          mesh.rotation.z=-s*.364*f*f;
        }
      }
      else {p.bucketFull=p.wellLid=p.drawAt=0;owner=null;open=visiting=drawn=false;lid=fill=0}
      const spill=i=>p.roomSettings?.[i]?.dark?0:(p.roomSettings?.[i]?.closed?.2:1);
      lamps.value.set(spill(2),spill(7));
      night.value=1-max(0,min(1,1.62*sin(((p.hour??12)-6)*PI/13)));
      for(const o of toggled)o.visible=o.name==='trough'?!!farm.cow&&!farm.shared:!!(farm.orchard?.[o.name]??farm[o.name]);
    }
    // Sector boundaries are chords, just as in the mesh. A tread has
    // one height for every trajectory, including jumping across the turn.
    function radiusAt(x,z){
      const t=Math.atan2(cz-z,cx-x);
      return hypot(x-cx,z-cz)*cos((t%angle)-angle*.5)/cos(angle*.5);
    }
    function spiral(x,z){
      if(z>cz||x>cx)return;
      const d=radiusAt(x,z);
      if(d<inner||d>outer)return;
      return tread(min(turns,1+Math.floor(Math.atan2(cz-z,cx-x)/angle)));
    }
    function streetTop(x,z){
      const path=entryFloor(x,z);
      if(path!=null)return path;
      if(x>=entryL&&x<=entryR&&z>cz&&z<cz+.409)return street-.106;
      if(x>=entryL&&x<=cx&&z>=cz-outer&&z<=cz&&radiusAt(x,z)>outer)return street;
      for(const [l,t,r,b] of turf)if(x>=l&&x<=r&&z>=t&&z<=b)return lawn(x,z);
    }
    function passageFloor(x,z){
      const {l,r,mouth,apron,sill,back,near,inner,end,far,base}=sideEntry;
      if(z>apron||z<far||x>end)return null;
      if(x<l)return x>=-8.37&&z>mouth?sill+.249:null;
      if(z>=mouth&&x<jamb)return sill;
      if(z<back)return (z<=pivotZ?x>=inner:x>=doorL&&x<=doorR)?base:null;
      if(x<=r)return sideSole(z);
      return z<=near?base:null;
    }
    function passageTop(x,z){
      const {r,mouth,back,base,ceiling}=sideEntry;
      // Include the projecting beam as a jumper approaches the first riser.
      if(z>mouth+.205)return 3.11;
      return x<=r?soffit(z):z>=pivotZ-.035&&z<=back+.08?base+2.046:ceiling;
    }
    function passageView(x,z){
      const {inner,mouth,apron,far,end}=sideEntry;
      if(x< -8.38||x>end||z<far||z>apron)return 0;
      if(z<mouth)return 1;
      return ramp(apron,.52,z)*ramp(jamb+.14,inner,x);
    }
    function walk(x,z){
      const first=passageFloor(x,z);
      if(first!=null)return first;
      if(x>=6&&x<=11.1&&z>=-11.9&&z<=.096)return 0;
      if(x>=jamb&&x<=cheek&&z>=projection&&z<=landing)return 0;
      if(abs(x-doorX)<1.022&&z>=landing&&z<=foot)return -.177*min(6,1+Math.floor((z-landing)/.288));
      const top=streetTop(x,z);
      if(top!=null)return top;
      const step=spiral(x,z);
      if(step!=null)return step;
      if(z>8.54&&z<11.94&&x> -3.45&&x<endWall)return lower;
      return null;
    }
    // Hold straight ahead through the turn. Any sideways input or camera
    // drag releases this assist, so a player can still stop and turn around.
    function guide(p,dt){
      if(p.inside||p.footY==null||p.lift||p.hit||p.speed<=0||abs(p.x-X)>15||abs(p.z-Z)>17)return;
      const [x,z]=local(p.x,p.z),r=hypot(x-cx,z-cz);
      if(r<inner||r>outer||x>cx||z>cz)return;
      const phase=Math.atan2(z-cz,x-cx),dot=sin(p.a-a-phase);
      if(abs(dot)<.801||abs(p.footY-Y-(spiral(x,z)??Infinity))>.226)return;
      const speed=min(1.93,p.speed),drift=max(-.311,min(.311,(r-radius)*1.64));
      return {speed,angle:a+phase+Math.sign(dot)*(PI/2+min(.098,speed*dt/(2*r))+drift)};
    }
    function level(X0,Z0,limit,overhead){
      if(abs(X0-X)>18||abs(Z0-Z)>18)return null;
      const [x,z]=local(X0,Z0);
      const first=passageFloor(x,z);
      if(first!=null)return Y+(overhead?passageTop(x,z):first);
      if(x< -8.52||x>1||z<4.766||z>cz+.41)return null;
      const h=streetTop(x,z)??spiral(x,z);
      return h==null?null:overhead?Infinity:Y+h;
    }
    function surface(x,z){
      if(abs(x-X)>18||abs(z-Z)>18)return null;
      const h=walk(...local(x,z));return h===null?null:Y+h;
    }
    function inBranches(X0,Z0){
      const [x,z]=local(X0,Z0);
      return fruitTrees.some(([u,v,h,w])=>hypot(x-u,z-v)<1.48*w);
    }
    function barrier(X0,Z0,r=.2,h){
      if(abs(X0-X)>27||abs(Z0-Z)>24)return false;
      const [x,z]=local(X0,Z0);
      const rect=(l,t,k,b)=>{const dx=max(0,l-x,x-k),dz=max(0,t-z,z-b);return dx*dx+dz*dz<=r*r};
      const dot=(u,v,q)=>hypot(u-x,v-z)<=q+r;
      const y=h==null?-Infinity:h-Y,walkHeight=walk(x,z);
      if(y>4.91)return false;
      if(y<gt+.193&&(rect(gu-.062,gv-gh-.057,gu+gd+.07,gv+gh+.057)||
          rect(gu-.227,gv-2.065,gu,gv+2.065))||y<gs+1.13&&dot(canU,canV,.271)||
          dot(poleU,poleV,.082)||dot(-8.53,1.34,.083))return true;
      if(y<3.51&&rect(jamb,-.121,cheek+.068,projection+.213))return true;
      if(y<street+.968&&(rect(-5.693,stepsZ-.034,-3.673,stepsZ+.034)||rect(-3.736,stepsZ,-3.671,11.94)))return true;
      if(y<street+.959-.566*min(1.824,max(0,stepsX-x))&&rect(-7.5,stepsZ-.028,stepsX,stepsZ+.028))return true;
      // Leave the door and turn open only below their ceiling. Use the same
      // jambs for a player's shoulders and the camera's near plane.
      let tunnel=false;
      if(x< -1.8&&x>wallX-.6&&z<3.99&&z>sideEntry.far-.55){
        const {l:left,r:right,mouth,back,near,inner,end,far}=sideEntry;
        if(y<3.28&&(rect(wallX,mouth-.2,left,mouth+.03)||rect(wallX,mouth,-8.338,3.51)))return true;
        if(z<mouth+.22&&rect(right,mouth-.16,jamb,mouth+.044)&&y<3.41)return true;
        if(z<=mouth+.205+r&&passageFloor(x,z)!=null){
          tunnel=y<passageTop(x,z);
          if(tunnel&&(rect(left-.14,back,left,mouth)||rect(right,near,end,mouth)||
            rect(left,pivotZ-.042,doorL+.042,back+.058)||rect(doorR-.042,pivotZ-.042,end,back+.058)||
            rect(inner-.105,far,inner,pivotZ)||rect(inner,far-.11,end,far)||rect(end,far,end+.12,near)))return true;
          if(tunnel){
            const angle=leaves.firstDoor.rotation.y,dx=sin(angle),dz=cos(angle);
            const t=max(0,min(leafSpan,dx*(x-pivotX)+dz*(z-pivotZ)));
            if(dot(pivotX+t*dx,pivotZ+t*dz,.045))return true;
          }
        }
      }
      if(!tunnel&&(rect(jamb-.07,-depth-.067,6.096,.203)||rect(west-.087,-depth-.067,jamb,.203-recess))){
        const ridge=3.638+1.073*ramp(0,6.28,max(0,min(x-west+.27,6.31-x,z+depth+.27,.317-z)+r));
        if(y<ridge+.187)return true;
      }
      if(y>0&&y<=3.529&&rect(-8.71,-.165,-.032,3.564)&&y+1.75>3.11)return true;
      if(y<3.42&&(dot(-5.574,3.176,.123)||dot(-1.801,3.176,.123)))return true;
      if(y>2.593)return false;
      if(rect(6,-11.91,11.1,.092)){
        if(y<-.092)return true;
        if((y<1.036&&(x>11.011-r||z<-11.832+r||z>.049-r))||dot(10.791,-.751,.18)||dot(10.7,-4.41,.055))return true;
        if(y<1.55&&rect(7.46,-.521,9.856,.027))return true;
        if(farm.balcony&&y<.866&&dot(7.79,-6.55,.387))return true;
      }
      if(y<-.655&&rect(-.667,.005,-.336,5.341))return true;
      if(y<.824&&rect(wallX-.208,westStart,wallX+.208,gz+.044))return true;
      if(y<.989){
        if(rect(-3.299,2.969,-.17,3.116)||rect(-.292,1.58,-.16,3.066))return true;
        if(y<-.144&&rect(jamb,projection,-.211,landing)&&walkHeight!==0&&abs(x-doorX)>1.001)return true;
        if(y<1-ramp(3,foot,z)*1.062&&(rect(-5.224,3,-5.155,foot)||rect(-3.328,3,-3.252,foot)))return true;
      }
      if(y< -3.73&&rect(9.938,8.254,10.219,8.631))return true;
      if(y<lower+1.728&&(rect(.473,hingeZ-.306,hingeX,hingeZ+.138)||
        rect(farPost,hingeZ-.306,10.049,hingeZ+.138)))return true;
      if(y<-.063){
        if(gateBays.some(([l,k])=>rect(l,gz-.237,k,gz+.144)))return true;
        if(rect(gx-1.65,gz-.036,gx-.54,gz+.117))return true;
        for(let i=0;i<6;i++)if(y<returnCap(i)&&rect(endWall-.17,gz-(i+1)*.61,endWall+.17,gz-i*.61))return true;
      }
      if(y<street-.056){
        if(rect(cx,cz-outer-.19,.53,cz-outer)||rect(.322,5.27,.56,9.154))return true;
        if(x<=cx&&z<=cz&&z>8.54&&x>entryL-.24){
          const h=spiral(x,z)??streetTop(x,z);
          if(h!=null&&y<h-.257)return true;
        }
      }
      if(y<lower+2.442&&rect(hutX-.108,hutZ-.925,hutX+1.691,hutZ+.925))return true;
      if(y<lower+1.764){
        if(rect(seam,hingeZ-.042,farPost+.059,hingeZ+.042))return true;
        // Retain a closed threshold during the first half of the swing so
        // a moving panel never traps the visitor between the leaf and the landing.
        if(garden<.66&&rect(hingeX,hingeZ-.027,seam,hingeZ+.027))return true;
        if(garden>=.66){
          const a=leaves.gardenGate.rotation.y,t=min(gateWidth,max(0,(x-hingeX)*sin(a)+(z-hingeZ)*cos(a)));
          if(dot(hingeX+t*sin(a),hingeZ+t*cos(a),.029))return true;
        }
      }
      if(y<lower+.825&&rect(5.793,13.493,9.66,13.61))return true;
      if(y<lower+1.427&&rect(wx,wz-.793,wx+.381,wz+.793))return true;
      if(x>10&&y<teaY+1.98){
        if(farm.grove?.grill&&rect(gxFire-.65,gzFire-.232,gxFire+.65,gzFire+.273))return true;
        if(sites.some(([u,v],i)=>farm.grove?.trees?.[i]&&dot(u,v,.096)))return true;
        if(fruitTrees.some(([u,v])=>dot(u,v,.132)))return true;
        if(y<teaY+.864&&abs(z-teaZ)<1.183+r){
          const dx=abs(x-teaX);
          if(dx<.486+r||abs(dx-.99)<.22+r)return true;
        }
      }
      if(y< -2.86&&saplings.some(([u,v])=>dot(u,v,.101)))return true;
      if(farm.shared&&y< -4.644&&(rect(8.12,.86,9.56,farm.secondBed?6.82:3.64)||farm.sheep&&dot(4.69,2.48,.49)||farm.hen&&dot(4.97,4.05,.21)))return true;
      if(farm.garden&&y< -4.644&&rect(8.18,.926,9.543,6.79))return true;
      if(farm.cow&&y< -3.423&&(dot(cowX,cowZ,1.027)||(farm.shared?rect(4.21,6.151,4.835,6.513):rect(cowX-.891,cowZ+1.165,cowX+.891,cowZ+1.561))))return true;
      return false;
    }
    update({x:X,z:Z,hour:12});
    return {root,windows,point,local,update,handPail,soilAt,surface,level,passageView,guide,inBranches,handle,pull,grip:leaves.gardenHandle,barrier,prompt,water,get isOpen(){return open},get lid(){return lid},drawPose};
  }
  build.lawn=lawn;build.layout=layout;build.grade=grade;build.tintGround=tintGround;build.turf=turf;build.shoulder=shoulder;return build;
})();
