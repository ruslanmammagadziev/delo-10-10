// Rebuild the exterior skins from the original, unmodified export.
// Run node tools/facelift.cjs from the repo root, then rebuild Telegram.
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const {gunzipSync,gzipSync}=require('node:zlib'),vm=require('node:vm'),T=require('../js/vendor/three.min.js');
const base=f=>execFileSync('git',['show','bfb6ef91089c7c2e87616555a23bba4902328e4a:'+f],{maxBuffer:1e7});
const path='js/village/coachwork.js',span=/const spans=(\[.*\]);/;
const original=JSON.parse(span.exec(base(path))[1]),src=fs.readFileSync(path,'utf8'),spans=JSON.parse(span.exec(src)[1]);
// Share axle centres with suspension, contact points, skid marks and traffic.
// Retain the rest of the atlas byte for byte after decompression.
const atlas='site/highland/atlas.kz';
const metrics=gunzipSync(fs.readFileSync(atlas)).toString();
const corrected=metrics
  .replace('"Hatch",4122,1650,1402,2460,1400,1370,810,','"Hatch",4122,1650,1402,2460,1400,1370,860,')
  .replace('"Gazelle",5475,2075,2200,2900,1700,1560,1020,','"Gazelle",5475,2075,2285,2900,1700,1560,1020,')
  .replace('"Priora",4350,1680,1420,2492,1410,1380,830,','"Priora",4350,1680,1420,2492,1410,1380,860,')
  .replace('"Classic",4145,1620,1446,2424,1365,1321,760,','"Classic",4145,1620,1435,2424,1365,1321,664,')
  .replace('"Taiga",3740,1680,1640,2200,1440,1420,735,','"Taiga",3740,1680,1640,2200,1440,1420,705,');
if(metrics!==corrected)fs.writeFileSync(atlas,gzipSync(corrected,{level:9}));
const {garage}=JSON.parse(corrected);
const w={};
vm.compileFunction(fs.readFileSync('js/village/circle_scene.js','utf8'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'])(w,{},null);
const C=w.KubachiCircleScene;
const {abs,max,min,PI,sin,cos,hypot,exp,round}=Math;
const both=[-1,1],clamp=t=>max(0,min(t,1)),ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
for(const n of [0,1,2,3,4,5,6,8,9]){
 const file='site/highland/auto'+n+'.kz',data=gunzipSync(base(file));
 const geo=C.parse(T,C.unpack(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))).geometries;
 const g=geo.get(1),P=g.attributes.position.array,N=g.attributes.normal.array,D=g.attributes.color.array,F=g.index.array;
 const M=[],layout=original[n][0];
 for(let i=0;i<layout.length;i+=3)for(let j=0;j<layout[i+1];j++)M.push(layout[i]);
 const rebuild=[2,6,8].includes(n)?require('./touring.cjs')(n,garage[n]):n===1?require('./samara.cjs'):n===0||n===3?require('./classic_vaz.cjs')(n,garage[n]):null;
 const isP=n===2,isC=n===4,isL=n===5,isM=n===9;
 const spec=(p,c,l,m)=>isP?p:isC?c:isL?l:m;
 const L=garage[n][1]/2000,W=garage[n][2]/2000;

 // Re-form the greenhouse, cowl and belt in one field, including window seals
 // and door handles. Preserve dash, occupants and hinge centres.
 let parts=new Map();const ref=new Map();
 function group(k){
   if(!parts.has(k))parts.set(k,{p:[],i:[]});
   return parts.get(k);
 }
 const mid=spec(.91,1.01,1.22,.96);
 function form(x,y,z,k){
   const a=abs(x),u=abs(z),side=Math.sign(z),f=x>0,w=u/W;
   const waist=ease(.42,.94,w),h=ease(.54,mid,y)*ease(mid+.46,mid+.04,y);
   let X=x,Y=y,Z=u;
   const cab=ease(L-.16,L-.87,a),exterior=k!==7&&k!==6||w>.78;
   if(exterior||y>mid+.115){
     const taper=ease(.21,1,waist);
     Y-=spec(.095,.117,.035,.085)*h*cab*(.52+.48*taper);
     const top=ease(mid+.10,mid+.35,y);
     Y+=top*spec(.023,.024,.003,.034)*(taper-.48);
     X+=top*ease(.11,.54,x)*spec(.052,-.038,.021,-.053);
     if(!f){
       const back=ease(-.38,-1.18,x)*ease(-L+.22,-L+.74,x);
       X+=back*ease(mid-.21,mid+.04,y)*spec(.055,.13,.12,.062);
       X+=top*ease(-.42,-.98,x)*spec(.158,.136,.06,.092);
       Y-=spec(.008,.012,0,.019)*h*ease(-.38,-1.6,x);
     }
     // Fold the front and rear roof header into the upper window reveal.
     const crown=spec(1.40,1.423,1.885,1.393);
     const edge=ease(.48,.79,w)*ease(crown-.104,crown-.018,y);
     Y-=edge*spec(.024,.027,.005,.016);
     Z+=spec(.02,.032,.009,.02)*ease(.48,.7,w)*ease(.83,1.26,y);
   }
   if(exterior){
     const crease=mid-spec(.13,.126,.112,.125)-spec(.027,.049,.016,.017)*x;
     const flank=ease(.69,.93,w)*ease(L-.074,L-.37,a);
     const arch=min(abs(x-spec(1.345,1.4675,1.53,1.51)),abs(x+spec(1.147,1.3575,1.32,1.29)));
     const flare=exp(-((hypot(arch,y-spec(.295,.334,.399,.317))-spec(.383,.442,.508,.397))**2)*108);
     Z+=flank*(spec(.011,.026,.018,.011)*flare+
       spec(.015,.028,.017,.012)*exp(-((y-crease)**2)*161)
       -spec(.011,.025,.006,.01)*exp(-((y-.52+.014*x)**2)*48));
     const end=ease(L-.62,L-.09,a),bump=spec(.429,.443,.68,.417);
     // Set back the trunk panel, pull the sill forward and turn out the lower lip.
     X+=Math.sign(x)*end*((f?0:-spec(.035,.056,.036,.035))*ease(bump,bump+.2,y)*ease(mid+.27,mid+.03,y)+
       (f?spec(.02,.026,.052,.03):spec(.033,.035,.057,.03))*exp(-((y-bump)**2)*52)
       -.022*ease(bump-.06,bump-.18,y));
     if(f){
       const bonnet=spec(.81,.80,1.12,.832);
       const rib=spec(.48,.493,.414,.38)-.23*(x-L+.29);
       Y+=ease(bonnet-.12,bonnet+.045,y)*ease(L-1.36,L-.82,x)*(
        spec(.015,.032,.05,.019)*exp(-((u-rib)**2)*135)
        -.012*ease(.56,.94,w)+(isL?.052*ease(.33,.57,u):0));
       X+=end*(isL?.061*ease(.82,1.083,y):0);
       if(isC)X+=end*(.035*ease(.56,.74,u)-.016*ease(.18,.41,u))*exp(-((y-.44)**2)*35);
       if(isM)X+=end*.068*ease(.50,.69,y);
     }else{
       const lip=spec(.965,1.016,1.17,.928);
       Y+=end*ease(lip-.081,lip+.022,y)*spec(.004,.027,0,.005);
     }
   }
   if(isM&&x<-.32)Y+=.012*ease(-.32,-1.045,x)*ease(.62,.927,y)*ease(1.27,1.02,y)-.05*ease(-1.48,-2.31,x)*ease(.79,.997,y);
   if(isM&&x<-.52&&y>.91&&y<1.38)X-=.093*ease(.91,1.046,y)*ease(-.52,-1.23,x)*ease(1.38,1.21,y);
   if(isM&&x>.28&&y>1)X+=.045*ease(.28,.82,x)*ease(1.42,1.17,y);
   if(isC&&x<-.52&&x>-1.9&&y>.93)X+=.058*ease(-.52,-1.29,x)*ease(.93,1.1,y);
   // Preserve a straight B pillar and tie the roof into the windscreen brow.
   X+=spec(.019,.026,.01,.021)*exp(-((x+.127)**2)*26)*exp(-((y-(mid+.076))**2)*37);
   if(!isL&&y>1.291&&k===0){
     const lip=ease(1.292,1.38,y);
     X+=lip*(ease(.003,.388,x)*spec(.086,.102,0,.072)-ease(-.33,-.68,x)*spec(.068,.144,0,.046));
     Y-=lip*(.018*ease(.05,.55,x)+.039*ease(-.43,-.94,x));
   }
   if(isM&&x< -1.5&&y<1.115)Y-=.015*ease(-1.5,-2,x)*ease(.65,1,y);
   if(isP&&x<-.4&&y>1.12)X-=.046*ease(-.4,-.85,x)*ease(1.12,1.25,y);
   if(isP&&x< -1.3&&y<1.085)Y-=.025*ease(-1.3,-2,x)*ease(.53,.96,y);
   if(isL&&x>.78&&y>1.04)Y+=.078*ease(1.04,1.18,y)*ease(.78,1.5,x);
   if(u>W+.017&&y>mid-.035&&x>.29){
     const rim=W+.135;
     const amt=ease(W+.017,W+.065,u);
     const stretch=(t)=>Math.sign(t)*Math.pow(abs(t),.56);
     const yy=spec(.995,1.058,1.289,1.070);
     if(abs(y-yy)<.15){
       Z+=((stretch((u-rim)/.113)*.113+rim)-u)*amt;
       Y+=((stretch((y-yy)/.082)*.082+yy)-y)*amt;
       if(!isM)Y+=.018*amt; if(isP)Y=yy+(Y-yy)*.826;
     }
   }
   if(isL&&x<-.51&&y>1.1){
     const pillar=ease(.817,.849,u)*ease(1.12,1.242,y)*ease(1.928,1.837,y);
     X+=pillar*(.147*ease(-.52,-1.135,x)+(.25-.087*ease(1.25,1.798,y))*ease(-1.33,-2.2,x))
       *ease(-2.367,-2.239,x);
     if(x< -1.942&&x>=-2.239&&y>=1.25&&y<1.84&&u>.835){
       X=-1.835-.053*ease(1.247,1.825,y)+(x+2.229)*.577;
     }
     if(u<.855&&x< -2.26&&y>1.222&&y<1.847){
       X=-2.404+.149*ease(1.24,1.83,y)+.034*(u/.86)**4;
     }
   }
   if(isL&&x>0)X-=.103*ease(.31,.64,x)*ease(1.28,1.753,y);
   if(isM&&x<-.4&&u>.561){
     X+=.16*ease(-.42,-1.2,x)*ease(.895,1.012,y)*ease(-1.64,-1.368,x);
   }
   if(isC||isP){
     if(isC){
       X+=.161*ease(-.88,-1.562,x)*ease(.91,1.09,y)*ease(.52,.735,u)*ease(-1.85,-1.61,x)
          -.094*exp(-((x+.1)**2)*18)*ease(.87,1.018,y);
       Y+=.029*ease(1.1,1.346,y)*exp(-((x+.27)**2)*4.8);
     }else{
       X-=.109*ease(1.03,1.32,y)*ease(-1.55,-.72,x)*ease(1.1,.22,x)*ease(.04,.452,abs(x));
       Y-=.039*ease(-.72,-1.355,x)*ease(.674,.993,y);
     }
     if(x>1)Y-=spec(.032,.049,0,0)*ease(1.352,L-.027,x)*ease(.58,.874,y);
   }
   if(isP&&x<-.76&&y>.91&&y<1.386&&u>.48)X-=.113*ease(-.76,-1.26,x)*ease(.91,1.02,y)*ease(1.351,1.15,y);
   if(!isL){
     const crown=spec(1.308,1.331,1.84,1.335);
     if(y>crown)Y-=(y-crown)*.385;
     if(y<.313&&u>.50)Y+=.021*ease(.313,.21,y);
   }
   if(isL&&k===1&&x< -2.22&&u<.872&&y>1.16&&y<1.838)X+=.029;
   if(isP&&a>.98&&a<1.46&&y>.735&&y<1.5&&x<0){
     Y+=spec(.034,.015,0,0)*ease(1.42,1.19,y)*ease(.8,.987,y)*ease(.98,1.235,a);
   }
   if(isP&&a<.536&&u>.621&&y>.91)X-=.021*exp(-((x+.125)**2)*25)*ease(.985,1.234,y);
   if(isC&&x< -1.32&&x> -1.938&&y>1.01&&y<1.313&&u>.612&&k===1){
     Z-=(.013+.055*ease(.863,.75,u))*ease(1.015,1.125,y);
   }
   if(isL&&x< -2.31&&y>1.25&&y<1.837&&k===1&&u<.86){X+=.012;Z-=.037*ease(.62,.832,u)}
   if(isM&&x<-.54&&y>1.18&&u<.722)Y-=.021*ease(-.62,-.935,x)*ease(1.188,1.313,y);
   if(isC&&x< -1.34&&x>-1.76&&y>.985&&y<1.224&&u>.659){
     const t=ease(-1.343,-1.54,x)*ease(-1.76,-1.592,x)*ease(.985,1.126,y);
     Y-=.024*t;
   }
   if(isL&&x< -1.94&&y>1.2&&u>.81)Z-=.01*ease(-2.03,-2.343,x)*ease(1.274,1.808,y);
   if(k===1&&x>0&&a<1.28&&u>W+.023&&y>mid-.05)Y-=.005;
   if(isC&&x< -1.91&&y>.879&&y<1.04&&u>.786&&k===0){
     const a=ease(-1.91,-2.087,x)*ease(.879,.96,y)*ease(1.04,.994,y);
     Z-=a*.008;
   }
   if(isC&&k===0&&x< -1.62&&y>1.014&&u<.814)Y+=.021*ease(-1.72,-2.24,x)*ease(1.045,1.086,y);
   if(isL&&x< -2.147&&y>1.16&&u>.794){
     // Roll the lower D-pillar into the radiused rear wing.
     const t=ease(-2.155,-2.337,x)*ease(1.163,1.201,y)*ease(1.78,1.219,y);
     Z-=t*.055*ease(.799,.89,u);
     X+=t*.044*ease(.796,.896,u);
   }
   if(isP&&y>.724&&x>-.98&&x<1.66)Z+=.012*ease(.64,.8,u)*exp(-((y-.855+.024*x)**2)*420);
   return [X,Y,Z*side];
 }
 const coords=M.map((k,i)=>rebuild?rebuild.cabin(...P.subarray(3*i,3*i+3),k):form(...P.subarray(3*i,3*i+3),k));
 const shells=[[],[]];
 const center=L-W;
 for(let i=0;i<F.length;i+=3){
   const ids=[F[i],F[i+1],F[i+2]],j=ids[0],k=M[j];
   let x=0,y=0,z=0;
   for(const a of ids){x+=P[a*3]/3;y+=P[a*3+1]/3;z+=P[a*3+2]/3}
   if(rebuild&&!rebuild.retain(x,y,z,k))continue;
   const a=abs(x),u=abs(z),f=x>0,top=f?spec(.985,1.014,1.228,1.025):spec(1.043,1.175,1.253,1.072);
   // Retire original optics, grille, number-plate backing, exhaust and centre mouldings.
   if((k===4||k===8||k===9)&&!(k===4&&D[3*j]===192&&x>0&&x<1.3))continue;
   if(k===6&&(x>L-.31||isM&&x< -2.22&&y<.94))continue;
   if(isM&&x<-.805&&y>1.284&&u<.717&&k!==0&&k!==5)continue;
   if(isC&&a>L-.46&&u>.68&&y<1.045&&k!==0)continue;
   if(isC&&x< -1.89&&u>.74&&y>.741&&y<1.081&&k===0&&D[3*j]<114)continue;
   if(isC&&x< -1.401&&x> -1.906&&y>1.062&&u>.686&&u<.799&&k===1&&D[3*j]===71)continue;
   if(isC&&x< -1.37&&x> -1.985&&y>1.029&&u>.69&&k===1&&D[3*j]===31)continue;
   if((isM||isC)&&k===1&&D[j*3]===34&&D[j*3+1]===31&&u>W-.055&&y>.7&&y<1.007)continue;
   if(isM&&k===2&&x> -1.23&&x<.168&&u>.836&&y>.842&&y<.914)continue;
   if(isP&&k===1&&D[j*3]===34&&D[j*3+1]===31&&u>.788&&y>.725&&y<.968)continue;
   if(isC&&x< -1.89&&y>.855&&y<1.045&&u>.795&&k===1)continue;
   if(k===1&&D[j*3]===12&&a>L-.655&&y<(f?spec(.87,.839,1.16,.847):spec(.968,1.02,1.21,.968))&&u>.23&&u<W-.032)continue;
   if(isL&&a<1.2&&y>.759&&y<.825&&u>.968&&(k===1||k===2))continue;
   if(isM&&x< -2.1&&y>.751&&u<.637&&k!==0&&k!==6)continue;
   if(isM&&k===2&&x>2.18&&u<.09&&y>.85)continue;
   if((isM||isL)&&a<1.12&&u>W*.85&&y>.568&&y<.634&&(k===1||k===2||D[3*j]===49))continue;
   if(isM&&k===1&&x>1.8&&y>.549&&u>.65)continue;
   if(k===1&&D[j*3]===31&&D[j*3+1]===29&&u>.65&&y<mid+.11&&a<1.45)continue;
   if(a>L-.28&&k===0&&u<.28&&y<mid-.04&&D[j*3]>232&&D[j*3+2]>224&&(!isC||D[3*j]===237))continue;
   if(isP&&k===0&&((x> -1.07&&x<-.91&&y>.867&&y<.892)||(x>-.11&&x<.045&&y>.829&&y<.856))&&u>.863)continue;
   if(isL&&x< -2.226&&y>1.214&&y<1.275&&u<.814&&k===1)continue;
   if(a>L-.12&&u<.301&&y<top&&a>L-.024)continue;
   if((k===1||k===2)&&a>L-spec(.53,.61,.55,.48)&&y<top&&!(y<.23&&u<.4))continue;
   if((k===0||k===1||k===2)&&u>W*.8&&abs(y-spec(.54,.54,.592,.54))<(isL?.03:.013)&&D[3*j]===49)continue;
   if((isM||isL)&&k===1&&a<1.04&&u>W*.94&&abs(y-(isL?.59:.52))<.04)continue;
   if(k===0&&a>center-.12&&y<top+.15&&!(D[3*j]===49&&D[j*3+1]===49)){
     const tri=ids.map(id=>coords[id].map((q,b)=>b===1?q:abs(q)));
     const pool=shells[+f];
     for(let l=Math.floor(100*min(...tri.map(t=>t[1])));l<=Math.floor(100*max(...tri.map(t=>t[1])));l++)(pool[l]??=[]).push(tri);
   }
   const b=group(k);
   for(const id of ids){
     if(!ref.has(id)){
       ref.set(id,b.p.length);
       b.p.push([...coords[id],...Array.from(N.subarray(3*id,3*id+3),q=>q/127),...D.subarray(3*id,3*id+3)]);
     }
     b.i.push(ref.get(id));
   }
 }
 // Inverse projection onto each sculpted skin. The angular parameter continues
 // around onto the wing so the lamp lens is continuous at the corner.
 function face(f){
   const cache=new Map(),pool=shells[+(f>0)];
   return (q,y,d=0)=>{
     const angle=q/W,u=cos(angle),v=abs(sin(angle)),side=Math.sign(q);
     const key=round(abs(q)*10000)*30000+round(y*10000);
     let best=cache.get(key);
     if(best===undefined){
       best=0;
       for(const tri of pool[Math.floor(y*100)]||[]){
         let a,b;
         for(let j=0;j<3;j++){
           const A=tri[j],B=tri[(j+1)%3];
           if((A[1]>y)===(B[1]>y))continue;
           const t=(y-A[1])/(B[1]-A[1]),p=[A[0]-center+t*(B[0]-A[0]),A[2]+t*(B[2]-A[2])];
           if(a)b=p;else a=p;
         }
         if(!b)continue;
         const e=a[1]*u-a[0]*v,h=b[1]*u-b[0]*v;
         if(e*h>.000000001||abs(e-h)<1e-9)continue;
         const t=clamp(e/(e-h));
         best=max(best,(a[0]*(1-t)+b[0]*t)*u+(a[1]*(1-t)+b[1]*t)*v);
       }
       if(best<W*.81)best=W-.052;
       if(isM&&f>0&&abs(q)<.322&&y>.515)best=(W+.046-.018*(q/.322)**2)/u;
       if(isM&&f<0&&y>.56&&y<.866&&abs(q)<.659)best=(W-.031-.027*(q/.66)**2)/u;
       if(isL&&f>0&&y>.71&&abs(q)<.672){
         const planar=(W+.034-.03*(q/.672)**2)/u;
         best=mix(planar,best,ease(.53,.672,abs(q)));
       }
       cache.set(key,best);
     }
     const radius=best+d*(1-.24*ease(.11,.46,abs(q)));
     return [f*(center+radius*u),y,side*radius*v];
   };
 }
 const fm=face(1),rm=face(-1);
 const front=(q,y,d)=>fm(isL?q*(1-.109*ease(.65,.725,y)*ease(1.059,.54,abs(q))):q,y+(isL?.08*ease(.7,.85,y):isP||isC?-(isP?.025:.038)*ease(.53,.79,y):0),d);
 const rear=(q,y,d)=>rm(q,y-(isP?.045*ease(.54,.913,y):0),d);
 const metal=0xbac0bf,ice=0xeef4f4,black=0x080a0d,rim=0x1a1c21,slate=0x373d43,carbon=0x16171a,
  ruby=0x830314,red=0xd20d10,bright=0xff2020,orange=0xff8117,smoke=0x424954,clear=0xb8c5cc;
 const paint=spec(0xaeadA2,0xefede7,0x181d23,0x32383e);
 function add(g,col,mat=1){
   const b=group(mat),{position:p,normal:n}=g.attributes,ix=g.index?.array,start=b.p.length;
   for(let j=0;j<p.count;j++)b.p.push([p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),n.getZ(j),col>>16,col>>8&255,col&255]);
   for(let j=0;j<(ix?.length||p.count);j++)b.i.push(start+(ix?ix[j]:j));
 }
 function grid(nx,ny,fn,col,mat){
   const p=[],ix=[];
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
     const k=p.length/3;
     p.push(...fn(i/nx,j/ny));
     if(i&&j)ix.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();add(g,col,mat);
 }
 const V=a=>new T.Vector3(...a);
 function edge(pts,r,c,k=1,count=5){
   const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V),false,'catmullrom',.32),max(4,pts.length-1),r,count,false);
   add(g,c,k);
 }
 const mix=(a,b,t)=>a+(b-a)*t;
 // q, bottom edge, upper edge. Sample the lamp and bumper profiles in angular space.
 function shape(map,st,col,kind=1,d=.013,r=0,border=black,bk=1,bow=.002){
   const path=[];
   for(let i=1;i<st.length;i++){
     const a=st[i-1],b=st[i],steps=max(1,Math.ceil(abs(a[0]-b[0])/.034));
     for(let j=0;j<steps;j++)path.push(a.map((v,h)=>mix(v,b[h],j/steps)));
   }
   path.push(st.at(-1));
   const h=(i,t)=>{const [q,a,b]=path[i];return map(q,mix(a,b,t),d+4*bow*t*(1-t))};
   const ny=min(12,Math.ceil(max(...st.map(v=>abs(v[2]-v[1])))/.032));
   grid(path.length-1,ny,(s,t)=>h(round(s*(path.length-1)),t),col,kind);
   for(const t of [0,1])grid(path.length-1,1,(x,z)=>{
     const [q,a,b]=path[round(x*(path.length-1))];return map(q,t?b:a,mix(-.006,d,z));
   },border,bk);
   for(const idx of [0,path.length-1]){
     const [q,a,b]=path[idx];
     grid(1,ny,(x,z)=>map(q,mix(a,b,z),mix(-.005,d+bow*4*z*(1-z),x)),border,bk);
   }
   if(r){
     const pts=path.map((_,i)=>h(i,0)).concat(path.map((_,i)=>h(path.length-1-i,1)));
     edge([...pts,pts[0]],r,border,bk);
   }
 }
 function bar(m,a,b,y,Y,w,col,k=2,d=.025){
   const pts=Array.from({length:max(3,Math.ceil(abs(a-b)*31))},(_,j,arr)=>j);
   edge(pts.map(j=>m(mix(a,b,j/(pts.length-1)),mix(y,Y,j/(pts.length-1)),d)),w,col,k,6)
 }
 function oval(m,q,y,w,h,d,c,k,r=0){
   const p=t=>m(q+w*cos(t*2*PI),y+h*sin(t*2*PI),d);
   if(r)edge(Array.from({length:29},(_,i)=>p(i/28)),r,c,k,6);
   else grid(24,4,(a,b)=>m(q+w*b*cos(a*2*PI),y+h*b*sin(a*2*PI),d+.006*(1-b*b)),c,k);
 }
 function optic(m,x,y,w,h,d){
   if(isL){w*=.875;h*=.895}
   oval(m,x,y,w,h,d,black,1);
   oval(m,x,y,w*.88,h*.88,d+.004,metal,2);
   oval(m,x,y,w*.72,h*.74,d+.009,smoke,8);
   oval(m,x,y,w*.57,h*.59,d+.014,clear,9);
   oval(m,x,y+.005,w*.43,h*.39,d+.018,ice,4);
   oval(m,x,y,w*.93,h*.93,d+.005,metal,2,.0035);
 }
 function grille(m,t,b,y,Y,count,r,chrome=0){
   shape(m,[[-b,y,y+.002],[-t,y,Y],[t,y,Y],[b,y,y+.002]],black,1,.009,.008,carbon);
   for(let i=1;i<=count;i++){
     const u=i/(count+1),x=mix(b,t,u)-.008;
     bar(m,-x,x,mix(y,Y,u),mix(y,Y,u),r,chrome?metal:slate,chrome?2:1,.018);
   }
 }

 function badge(m,h,d,s){
   const mark=(pts,r=.004)=>edge(pts.map(([x,y])=>m(x*s,h+y*s,d+.011)),r,ice,2,7);
   if(isM){
     oval(m,0,h,.048,.048,d+.011,ice,2,.004);
     for(let i=0;i<3;i++)mark([[0,0],[.047*sin(i*2.0944),.047*cos(i*2.0944)]]);
     return;
   }
   oval(m,0,h,.083*s,.055*s,d-.001,black,1);
   oval(m,0,h,.083*s,.055*s,d+.008,ice,2,.006*s);
   if(isP){
     mark([[.03,.037],[-.014,.015],[-.026,-.002],[.012,-.006],[.041,-.011],[.032,-.026],[-.037,-.031],[-.052,-.015]]);
     mark([[.02,.039],[.02,.006],[-.004,-.002]]);
   }else{
     oval(m,0,h,.022*s,.049*s,d+.011,ice,2,.005*s);
     oval(m,0,h+.027*s,.063*s,.021*s,d+.012,ice,2,.004*s);
   }
 }
 const glyphs={
   A:'06 20 46|14 34',B:'06 00 30 41 42 33 03|33 44 45 36 06',D:'00 30 41 45 36 06 00',
   C:'41 30 10 01 05 16 36 45',E:'40 00 06 46|03 33',I:'20 26',L:'00 06 46',M:'06 00 23 40 46',N:'06 00 46 40',
   P:'06 00 30 41 42 33 03',O:'10 30 41 45 36 16 05 01 10',R:'06 00 30 41 42 33 03|23 46',
   S:'41 30 10 01 02 13 33 44 45 36 16 05',U:'00 05 16 36 45 40',Y:'00 23 40|23 26',
   V:'00 26 40',X:'00 46|06 40',8:'13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33',3:'00 30 41 42 33 13 33 44 45 36 06',0:'10 30 41 45 36 16 05 01 10'
 };
 function title(word,q,y,size,spacing,d,c=metal,k=2){
   [...word].forEach((ch,i)=>{
     if(!glyphs[ch])return;
     for(const stroke of glyphs[ch].split('|')){
       edge(stroke.split(' ').map(([u,v])=>{
         const x=q+(i-(word.length-1)/2)*spacing+(u-2)*size/6,h=y+(3-v)*size/6;
         return isM?[-L+.021+.05*x*x,h,x]:isL||isC?[rear(x,y,d)[0],h,x]:rear(x,h,d);
       }),size*.064,c,k);
     }
   });
 }
 if(rebuild) rebuild.build({T,add,edge,grid,shape,bar,oval,mix,ease,black,ice,metal,rim,carbon,glyphs});
 else buildSaloons();
 function buildSaloons(){
 for(const s of both){
   const mirror=m=>(q,y,d)=>m(s*q,y,d),f=mirror(front),b=mirror(rear);
   // Recessed bumper corners, optical elements and split lens returns.
   if(isP){
     shape(f,[[.329,.597,.611],[.37,.591,.695],[.402,.585,.718],[.464,.58,.752],[.568,.585,.791],[.656,.601,.812],[.72,.635,.823],[.763,.695,.81],[.789,.743,.797],[.794,.767,.778]],smoke,8,.014,.0074);
     shape(f,[[.349,.604,.627],[.387,.599,.687],[.445,.598,.728],[.56,.603,.763],[.668,.626,.798],[.774,.711,.801]],clear,4,.021,.003,metal,2);
     optic(f,.431,.658,.067,.058,.029);optic(f,.577,.682,.076,.071,.027);
     shape(f,[[.649,.684,.775],[.70,.66,.804],[.757,.696,.805],[.781,.753,.786]],clear,4,.026,.002,metal,2);
     oval(f,.711,.737,.035,.032,.033,0xf68c23,9);
     for(let i=0;i<8;i++){
       const x=.66+i*.016;
       bar(f,x,x+.008,.67+.06*abs(i-3)/4,.775+.028*sin(i*.34),.0027,0xf7f8ee,4,.042);
     }
     bar(f,.35,.641,.597,.615,.005,ice,4,.029);
     shape(f,[[.46,.297,.338],[.49,.293,.392],[.573,.296,.412],[.649,.31,.411],[.674,.336,.389]],rim,1,.019,.006);
     optic(f,.563,.351,.041,.039,.029);
     shape(b,[[.446,.625,.921],[.484,.625,.923],[.546,.625,.921],[.64,.625,.89],[.726,.625,.84],[.808,.626,.758],[.856,.626,.648]],ruby,8,.013,.005);
     shape(b,[[.456,.813,.916],[.552,.811,.912],[.663,.812,.869],[.746,.808,.812]],red,9,.021);
     shape(b,[[.45,.697,.801],[.729,.699,.8],[.781,.702,.737]],clear,4,.022);
     for(const x of [.523,.664]){
       oval(b,x,.751,.056,.045,.027,metal,2,.0045);
       oval(b,x,.751,.034,.032,.03,x>.6?orange:ice,x>.6?9:4);
     }
     for(let j=0;j<3;j++)bar(b,.46,.794,.635+j*.021,.636+j*.021,.0075,red,9,.021);
     bar(b,.49,.76,.319,.318,.019,ruby,4,.023);
   }
   if(isC){
     shape(f,[[.286,.682,.706],[.372,.643,.724],[.518,.638,.751],[.64,.655,.777],[.763,.687,.799],[.875,.729,.812],[.964,.791,.824],[.971,.82,.825]],rim,8,.014,.008);
     shape(f,[[.36,.672,.709],[.46,.643,.715],[.56,.657,.741],[.718,.696,.763],[.888,.76,.792]],smoke,8,.018);
     optic(f,.605,.709,.047,.044,.028);
     for(const j of [0,1,2]){
       const t=.394+.043*j;
       bar(f,t,t+.026,.651,.683+.006*j,.01,ice,9,.032);
     }
     shape(f,[[.327,.663,.672],[.446,.651,.662],[.542,.65,.665],[.642,.668,.684],[.775,.704,.711],[.958,.792,.798]],ice,9,.031);
     bar(f,.35,.87,.718,.81,.0065,metal,2,.023);
     shape(f,[[.703,.691,.771],[.823,.72,.783],[.936,.783,.799]],clear,4,.021);bar(f,.716,.856,.742,.781,.0045,orange,9,.032);
     shape(f,[[.482,.252,.505],[.582,.244,.511],[.673,.247,.491],[.741,.249,.435],[.791,.262,.324]],black,1,.027,.008);
     for(let j=0;j<5;j++)bar(f,.61-j*.026,.747-j*.022,.277+.043*j,.29+.043*j,.009,slate,1,.039);
     shape(f,[[.55,.51,.522],[.677,.475,.517],[.755,.389,.467],[.801,.308,.359],[.812,.259,.298]],metal,2,.052,.004,metal,2);
     bar(f,.615,.709,.299,.316,.014,clear,9,.049);
     shape(b,[[.229,.802,.817],[.286,.795,.861],[.41,.798,.92],[.502,.794,.966],[.653,.796,.985],[.81,.811,.98],[.933,.862,.966],[1.029,.92,.953],[1.065,.941,.948]],ruby,8,.016,.007);
     shape(b,[[.265,.823,.825],[.438,.875,.905],[.534,.915,.945],[.72,.936,.964],[.889,.933,.956],[1.014,.939,.946]],red,9,.025);
     shape(b,[[.31,.823,.833],[.441,.846,.873],[.598,.854,.89],[.742,.869,.918]],clear,4,.025,.003,ruby);
     shape(b,[[.683,.857,.923],[.825,.874,.929],[1.034,.94,.944]],clear,4,.029,.003,metal,2);
     shape(b,[[.25,.815,.824],[.325,.81,.834],[.55,.817,.846],[.687,.828,.855],[.708,.849,.857]],bright,9,.034);
     bar(b,.273,.384,.835,.904,.012,red,9,.034);
     bar(b,.503,.651,.849,.862,.006,orange,9,.033);
     bar(b,.276,.487,.808,.806,.011,red,9,.028);
     bar(b,.279,.362,.812,.861,.01,red,9,.03);
     bar(b,.53,.83,.911,.928,.006,bright,9,.03);
     bar(b,.488,.49,.795,.956,.005,black,1,.032);
     shape(b,[[.501,.8,.81],[.67,.803,.82],[.813,.809,.852],[.931,.856,.898],[1.035,.921,.94]],red,9,.026);
     bar(b,.589,.81,.371,.38,.015,ruby,4,.021);
   }
   if(isL){
     shape(f,[[.557,.929,1.117],[.582,.926,1.134],[.76,.912,1.142],[.899,.929,1.164],[1.016,.958,1.168],[1.06,1.042,1.155]],clear,4,.023,.006);
     shape(f,[[.511,.972,1.078],[.818,.957,1.096],[.957,.978,1.102]],smoke,8,.029);
     optic(f,.665,1.035,.059,.057,.034);optic(f,.794,1.038,.06,.061,.034);
     bar(f,.541,.96,1.11,1.132,.009,metal,2,.03);
     bar(f,.555,.944,.934,.941,.011,ice,9,.031);
     shape(f,[[.846,.945,1.13],[.925,.949,1.133],[1.005,.963,1.132]],clear,4,.054,.003,smoke,8);
     bar(f,.871,.931,.98,.984,.0055,orange,9,.055);
     bar(f,.865,.859,.971,1.133,.006,metal,2,.063);
     shape(f,[[.546,.554,.638],[.65,.552,.686],[.77,.557,.705],[.799,.578,.706]],rim,1,.023,.007);
     shape(f,[[.548,.559,.57],[.628,.558,.675],[.648,.559,.682],[.681,.559,.68]],metal,2,.033,.003,metal,2);
     optic(f,.731,.626,.052,.048,.034);
     bar(f,.575,.654,.569,.683,.0085,metal,2,.044);
     shape(b,[[.32,.945,.966],[.37,.942,1.184],[.613,.934,1.19],[.851,.925,1.18],[.975,.914,1.164],[1.047,.926,1.072]],red,8,.012,.005);
     shape(b,[[.647,1.151,1.181],[.76,1.146,1.18],[.883,1.144,1.17],[.956,1.133,1.16]],red,8,.031,.002,ruby);
     shape(b,[[.327,.947,.988],[.603,.935,.991],[.972,.922,.984],[1.045,.936,.982]],clear,4,.019,.003,rim);
     bar(b,.668,.989,.967,.959,.005,orange,9,.024);
     shape(b,[[.421,1.108,1.141],[.632,1.04,1.148],[.95,1.052,1.133],[.99,1.069,1.1]],ruby,8,.022);
     for(let j=0;j<2;j++)bar(b,.492+j*.04,.96,1.11-j*.03,1.103-j*.029,.008,bright,9,.029);
     bar(b,.6,.614,.93,1.188,.005,black,1,.032);
     shape(b,[[.634,.566,.675],[.916,.571,.68],[.942,.677,.68]],ruby,4,.014,.004);
     bar(b,.606,.621,.566,.926,.004,black,1,.014);
   }
   if(isM){
     shape(f,[[.295,.591,.801],[.639,.589,.803],[.749,.598,.795],[.788,.621,.765]],smoke,8,.016,.008);
     shape(f,[[.308,.606,.787],[.652,.604,.789]],clear,4,.022,.005,metal,2);
     shape(f,[[.315,.618,.722],[.426,.615,.721]],0x858380,4,.027);
     shape(f,[[.435,.618,.722],[.653,.614,.721]],0xd1d9d9,9,.028);
     bar(f,.427,.425,.61,.793,.004,smoke,4,.03);
     bar(f,.479,.657,.624,.624,.007,rim,1,.046);
     bar(f,.498,.51,.575,.64,.009,rim,1,.044);
     for(let j=0;j<19;j++){
       const t=.318+j*.0178;
       bar(f,t,t,.608,.786,.0014,0x828986,4,.037);
     }
     shape(f,[[.659,.6,.797],[.72,.604,.783],[.772,.626,.767],[.793,.708,.747]],orange,9,.019,.004,rim);
     for(let j=0;j<5;j++)bar(f,.668,.774,.622+j*.032,.638+j*.026,.003,0xba5211,4,.029);
     shape(b,[[.296,.604,.798],[.339,.593,.809],[.73,.603,.823],[.848,.627,.812],[.942,.693,.801]],ruby,8,.012,.007);
     for(let j=0;j<8;j++){
       const y=.61+j*.026;
       const t=j<2?.472:.312;
       if(j<2)bar(b,.311,.469,y,y,.011,clear,4,.023);
       bar(b,t,.844,y,y+.011,.012,j>=6?orange:red,9,.023);
       bar(b,t,.842,y+.01,y+.02,.0033,j>=6?0x87330c:ruby,1,.035);
     }
   }
 }

 if(isP){
   shape(front,[[-.301,.742,.76],[-.227,.562,.771],[0,.554,.782],[.227,.562,.771],[.301,.742,.76]],black,1,.012,.012,metal,2);
   for(let j=-10;j<=10;j++){
     const x=j*.0205;
     for(const t of both)bar(front,x,x+.043*t,.584,.751,.0026,slate,1,.024);
   }
   bar(rear,-.295,.295,.838,.838,.013,metal,2,.021);
   badge(front,.657,.036,.81);
   grille(front,.372,.447,.246,.39,3,.008);
   shape(rear,[[-.739,.25,.294],[-.61,.234,.307],[.61,.234,.307],[.739,.25,.294]],rim,1,.013,.004);
   badge(rear,.886,.024,.6);
   title('PRIORA',.36,.825,.028,.0225,.032,slate,1);
   title('LADA',-.36,.825,.028,.024,.033,slate,1);
 }
 if(isC){
   grille(front,.457,.619,.266,.563,7,.009);
   for(const s of both)bar(front,s*.458,s*.61,.551,.268,.015,slate,1,.031);
   shape(front,[[-.778,.258,.285],[-.69,.252,.457],[-.488,.247,.518],[.488,.247,.518],[.69,.252,.457],[.778,.258,.285]],black,1,.013);
   shape(front,[[-.348,.636,.705],[-.196,.582,.652],[0,.554,.654],[.196,.582,.652],[.348,.636,.705]],black,1,.013,.006);
   for(const s of both){
     bar(front,0,s*.362,.661,.728,.012,metal,2,.025);
     bar(front,s*.102,s*.355,.6,.682,.005,metal,2,.023);
     bar(front,0,s*.472,.562,.552,.006,metal,2,.022);
     bar(front,s*.472,s*.623,.555,.261,.01,carbon,1,.037);
     bar(front,0,s*.742,.261,.267,.012,slate,1,.045);
   }
   badge(front,.628,.042,1.1);
   shape(rear,[[-.841,.195,.245],[-.601,.182,.31],[-.42,.181,.33],[.42,.181,.33],[.601,.182,.31],[.841,.195,.245]],rim,1,.021,.006,black);
   bar(rear,-.755,.755,.306,.306,.007,metal,2,.034);
   badge((q,y,d)=>[-L+.047-d,y,q],.942,.022,.789);
   bar(rear,-.318,.318,.827,.827,.024,metal,2,.027);title('CAMRY',0,.827,.029,.058,.058,black,1);
 }
 if(isL){
   shape(front,[[-.57,1.07,1.14],[-.451,.747,1.16],[-.386,.719,1.165],[.386,.719,1.165],[.451,.747,1.16],[.57,1.07,1.14]],black,1,.014,.021,metal,2);
   for(let j=0;j<3;j++){
     const y=.783+j*.126,x=.416+.055*j;
     shape(front,[[-x,y,y+.047],[0,y+.008,y+.062],[x,y,y+.047]],metal,2,.05,.006,metal,2,.012);
   }
   for(const s of both){
     bar(front,s*.421,s*.549,.742,1.148,.027,metal,2,.055);
     bar(front,s*.518,s*.601,.979,.979,.013,metal,2,.052);

   }
   badge(front,.947,.079,1.38);
   shape(front,[[-.587,.551,.659],[.587,.551,.659]],black,1,.021,.006);bar(front,-.536,.536,.606,.605,.008,rim,1,.033);
   bar(front,-.623,.623,.407,.407,.019,metal,2,.01);
   shape(rear,[[-.603,.544,.596],[.603,.544,.596]],black,1,.027,.004);
   shape(rear,[[-.606,.52,.539],[.606,.52,.539]],metal,2,.025,.004,metal,2);
   title('VX',-.504,.846,.04,.046,.015);
   title('V8',.499,.846,.04,.046,.015);
   shape(rear,[[-.601,.912,.934],[-.355,.914,.984],[.355,.914,.984],[.601,.912,.934]],metal,2,.026,.005,metal,2);
   title('LAND CRUISER',0,.95,.035,.053,.048,0x222428,1);
   badge((q,y,d)=>[-L+.05-d,y,q],1.105,.025,.932);
 }
 if(isM){
   shape(front,[[-.308,.55,.843],[-.28,.527,.869],[0,.518,.882],[.28,.527,.869],[.308,.55,.843]],rim,1,.033,.017,metal,2);
   for(let i=-11;i<=11;i++)bar(front,i*.023,i*.023,.543,.84,.0016,smoke,1,.041);
   for(let j=0;j<4;j++)bar(front,-.289,.289,.58+j*.071,.58+j*.071,.004,metal,2,.05);
   bar(front,0,0,.532,.864,.006,metal,2,.051);
   const ornament=(q,y,d)=>[L+.06+d,y,q];
   badge(ornament,.932,.001,1);
   edge([[L+.07,.839,0],[L+.07,.894,0]],.009,metal,2);
   badge((q,y,d)=>[-L+.017-d,y,q],.844,.01,1);
   title('300 E',-.512,.84,.034,.04,.017);
   for(const m of [front,rear]){
     shape(m,[[-.988,.255,.458],[-.816,.243,.482],[0,.256,.501],[.816,.243,.482],[.988,.235,.458]],0x252a30,1,.021,.007,slate);
     bar(m,-.934,.934,.464,.464,.009,metal,2,.043);
     bar(m,-.93,.93,.419,.419,.036,black,1,.036);
   }
   shape(front,[[-.631,.281,.336],[.631,.281,.336]],black,1,.043,.004);
   for(let i=0;i<3;i++)bar(front,-.605,.605,.29+i*.019,.29+i*.019,.005,0x45474a,1,.054);
 }
 // Recessed number plate surround and correctly sided exhaust outlets.
 for(const s of both){
   const y=s>0?spec(.464,.456,.603,.431):spec(.685,.711,.797,.703),m=s>0?front:rear;
   const end=s*m(0,y)[0],lip=L+(s>0?spec(.025,.038,.043,.064):spec(-.035,-.055,-.005,-.012));
   const d=max(.02,lip-end+.027);
   add(new T.BoxGeometry(d,.126,.535).translate(s*(lip-d/2),y,0),black);
 }
 if(!isP&&!isL)for(const z of isM?[-.535,-.468]:[-.558]){
   const r=isM?.03:.046,y=isM?.244:.24;
   add(new T.CylinderGeometry(r,r,.144,20).rotateZ(PI/2).translate(-L+.081,y,z),metal,2);
   add(new T.CylinderGeometry(r*.86,r*.86,.015,20).rotateZ(PI/2).translate(-L+.009,y,z),black);
 }

 // Deck aperture, wraparound bumper parting line and reflector returns.
 const gap=spec(.613,.548,.534,.506);
 bar(rear,-1.106,1.106,gap,gap,.0028,carbon,1,.004);
 for(const s of both){
   const b=(q,y,d)=>rear(s*q,y,d);
   if(!isL){
     const cut=isP?[[.46,.912],[.438,.908],[.436,.675],[.43,.629],[.41,.613]]:
       isM?[[.429,.813],[.403,.801],[.321,.601],[.18,.593]]:[[.543,.993],[.5,.95],[.476,.792],[.392,.641],[.323,.588]];
     edge(cut.map(([q,y])=>b(q,y,.009)),.004,black);
     const [q,y]=cut.at(-1);bar(b,0,q,y,y,.004,black,1,.008);
   }
   if(isM)bar(b,0,.44,.807,.807,.012,carbon,1,.019);
   if(isC||isL){
     const h=isC?.706:.814,w=isC?.315:.34;
     const pts=[[0,h-.092],[w-.046,h-.092],[w-.02,h-.082],[w,h+.061],[w+.014,h+.097]];
     edge(pts.map(([q,y])=>b(q,y,.009)),.003,slate);
     for(let i=0;i<2;i++)oval(b,i?.801:.346,isC?.462:.486,.015,.014,.013,rim,1,.002);
   }
 }
 // Probe broad side panels, using a lateral ray in the local door plane.
 const rows=new Map();
 for(let i=0;i<F.length;i+=3){
   if(M[F[i]]!==0)continue;
   const a=[coords[F[i]],coords[F[i+1]],coords[F[i+2]]];
   if(a.some(v=>abs(v[2])<.59))continue;
   for(let j=Math.floor(min(...a.map(v=>v[0]))*40);j<=Math.floor(max(...a.map(v=>v[0]))*40);j++){
     if(!rows.has(j))rows.set(j,[]);
     rows.get(j).push(a);
   }
 }
 for(const s of both){
   const side=(x,y,d=0)=>{
     let best=0;
     for(const [a,b,c] of rows.get(Math.floor(x*40))||[]){
       const u=b[0]-a[0],v=b[1]-a[1],r=c[0]-a[0],t=c[1]-a[1],dx=x-a[0],dy=y-a[1],det=u*t-r*v;
       if(abs(det)<1e-8)continue;
       const l=(dx*t-dy*r)/det,h=(u*dy-v*dx)/det;
       if(l>=-1e-5&&h>=-1e-5&&l+h<=1.00001)best=max(best,abs(a[2]*(1-l-h)+l*b[2]+h*c[2]));
     }
     return [x,y,s*((best||W*.974)+d)];
   };
   if(isP){
     oval(side,1.111,.744,.052,.021,.009,carbon,1);
     oval(side,1.111,.744,.048,.018,.014,metal,2);
     oval(side,1.111,.744,.037,.014,.023,orange,9);
     bar(side,-.892,.949,.849,.794,.0045,paint,0,.008);
   }
   if(isC){
     // Weld the return of the outer C-pillar to the quarter window surround.
     const a=[[-1.288,1.074,.856],[-1.203,1.104,.854],[-1.128,1.164,.848],[-1.056,1.197,.840]];
     const b=[[-1.375,1.052,.855],[-1.253,1.084,.855],[-1.158,1.15,.851],[-1.069,1.191,.841]];
     grid(3,2,(u,t)=>{
       const j=round(u*3);
       return a[j].map((q,i)=>(mix(q,b[j][i],t*1.6-.3)+(i===2?-.002:0))*(i===2?s:1));
     },paint,0);
     for(const [h,c] of [[.357,0xa29f96],[.376,paint],[.492,paint]]){
       const pts=Array.from({length:45},(_,i)=>{
         const t=i/44;
         return side(mix(-.87,.969,t),h+.09*(1-t)**3+.016*t,.009*sin(PI*t)**.55-.005);
       });
       edge(pts,h>.4?.003:.004,c,h===.357?1:0);
     }
   }
   const sill=spec(.303,.318,.445,.302);
   const seams=spec([.955,-.168,-1.13],[1.04,-.19,-1.438],[1.07,-.132,-1.384],[1.064,-.156,-1.221]);
   for(let j=0;j<3;j++){
     const x=seams[j],height=mid+spec(-.038,-.07,.023,-.032)-.042*x;
     const end=j===2?spec(.711,.806,.937,.756):sill;
     const line=Array.from({length:24},(_,k)=>{
       const a=k/23,y=mix(height,end,a),q=x+((j===2?.044:j===0?.037:.018)*a*a);
       return side(q,y,.0045);
     });
     edge(line,.0033,rim);
     if(j===2){
       const x0=spec(-1.147,-1.3575,-1.32,-1.29),y0=spec(.295,.334,.399,.317);
       const r=spec(.402,.469,.542,.44);
       const trace=[];
       for(let l=0;l<=24;l++){
         const t=PI*.5*(1-l/24),y=y0+(end-y0)*sin(t);
         if(y<sill)continue;
         trace.push(side(x+.044+(x0+r-x-.044)*cos(t),y,.004));
       }
       edge(trace,.0035,carbon);
     }
   }
   if(!isL){
     for(const [x,y] of (isP?[[-.019,.771],[-.93,.773]]:isC?[[.024,.807],[-1.135,.858]]:[[.037,.811],[-.976,.81]])){
       const z=side(x,y,.019)[2];
       const piece=new T.BoxGeometry(isP?.132:.162,isP?.036:.031,.023).translate(x,y,z);
       add(piece,isM?black:paint,isM?1:0);
       if(isP)edge([[x-.067,y-.02,z],[x+.064,y-.02,z]],.005,carbon);
       if(isM){
         add(new T.BoxGeometry(.164,.009,.007).translate(x,y+.011,z+s*.014),metal,2);
         add(new T.BoxGeometry(.032,.041,.034).translate(x-.09,y,z),black);
       }else edge([[x-.078,y,z],[x-.047,y+.005,z+s*.015],[x+.043,y+.005,z+s*.015],[x+.079,y,z]],.012,isP?paint:metal,isP?0:2,8);
     }
   }
   // A flush filler flap set in the rear quarter.
   if(s===(isM?1:-1)){
     const x=spec(-1.495,-1.632,-1.777,-1.529),y=spec(.791,.864,1.061,.817);
     const pts=Array.from({length:29},(_,j)=>{
       const a=j/28*2*PI,pow=t=>Math.sign(t)*abs(t)**.51;
       return side(x+.103*pow(cos(a)),y+.069*pow(sin(a)),.004);
     });
     edge(pts,.002,slate);
   }
   const a=spec(-.76,-.907,-.784,-.867),b=spec(.939,1.013,.955,1.094);
   if(isL||isM){
     const h=isL?.512:.583;
     if(isM){
       for(const [l,r] of [[a,-.167],[-.155,b]]){
         shape(side,[[l,sill-.017,h],[r,sill-.017,h]],0x34393f,1,.026,.005);
       }
     }
     bar(side,a,b,h,h,isL?.022:.015,isL?metal:rim,isL?2:1,.023);
     bar(side,a,b,h+.019,h+.019,.005,metal,2,.023);
   }
   if(isP||isM){
     const x=isP?-1.103:-.79;
     if(isP){
       edge([[x,.925,s*.825],[x+.048,.982,s*.799],[x+.128,1.112,s*.767],[x+.213,1.24,s*.712]],.023,paint,0,9);
     }else edge([[x,.935,s*.863],[x,1.031,s*.841],[x,1.177,s*.801],[x,1.222,s*.779]],.012,rim);
   }
 }

 if(isC){
   // The antenna foot follows the fall of the roof at the rear header.
   add(new T.SphereGeometry(1,20,9).scale(.131,.03,.045).rotateZ(.143).translate(-.572,1.402,0),paint,0);
   grid(16,7,(u,t)=>{
     const a=2*PI*u,w=1-t*.85;
     return [-.562-.1*t+.096*cos(a)*w,1.419+.074*t+.014*cos(a)*w,.031*sin(a)*w];
   },paint,0);
   add(new T.SphereGeometry(1,12,6).scale(.016,.005,.005).translate(-.662,1.493,0),paint,0);
 }
 if(isL){
   for(const s of both){
     // Bridge the two stamped shells immediately above the light cluster.
     grid(28,7,(u,v)=>{
       const t=PI*.5*u;
       return [-1.997-(.35+.015*v)*cos(t),1.181+.079*v,s*(.736+.19*sin(t))];
     },paint,0);
   }
   add(new T.BoxGeometry(.035,.029,.442).translate(-2.394,1.837,0),red,9);
   grid(24,5,(u,v)=>{
     const t=2*u-1;
     return [1.289+.139*v-.032*t*t,1.329+.01*v-.042*t*t,.753*t];
   },carbon,1);
   edge([[-2.438,1.271,-.041],[-2.434,1.329,-.126],[-2.431,1.337,-.424]],.013,rim);
   edge([[-2.427,1.332,-.18],[-2.42,1.337,-.55],[-2.415,1.341,-.731]],.011,carbon);
 }

 }
 if(rebuild)rebuild.finish?.({parts,ease});
 const built=pack(parts,1);
 // W124 15-hole alloys. Lathed dished face, shoulder openings and individual bolts.
 const tyre=geo.get(2),p0=tyre.attributes.position.array,ni=tyre.attributes.normal.array,cc=tyre.attributes.color.array;
 const old=original[n][1],orig=tyre.index.array;
 let first=0,head=0;
 parts=new Map();
 for(let j=0;j<old.length;j+=3){
   if(rebuild&&old[j]!==10){first+=old[j+1];head+=old[j+2];continue;}
   const q=group(old[j]),base=q.p.length;
   for(let i=first;i<first+old[j+1];i++){
     const h=i*3;
     q.p.push([...p0.subarray(h,h+3),...Array.from(ni.subarray(h,h+3),x=>x/127),...cc.subarray(h,h+3)]);
   }
   for(let i=head;i<head+old[j+2];i++)q.i.push(orig[i]-first+base);
   first+=old[j+1];head+=old[j+2];
 }
 function cap(x,y,z,r,h,c,k=2){
   const g=new T.CylinderGeometry(r,r,.002+(h||0),r>.11?60:10).rotateX(PI/2).translate(x,y,z);add(g,c,k);
 }
 if(rebuild)rebuild.wheel({T,add,grid,edge,cap,mix});
 for(const s of both){
   if(isM){
     cap(0,0,s*.107,.19,.004,0xbec2c3);
     cap(0,0,s*.111,.114,.003,0xbabfbf);
     cap(0,0,s*.115,.037,.001,0x8d9294);
     for(let j=0;j<15;j++){
       const a=j*2*PI/15;
       add(new T.CylinderGeometry(.018,.018,.003,10).rotateX(PI/2).scale(.831,1.43,1).translate(.157,0,s*.111).rotateZ(a),0x111213,1);
       if(j%3===1)cap(.067*cos(a),.067*sin(a),s*.114,.01,.003,slate,1);
     }
     for(let j=0;j<3;j++)edge([[0,0,s*.118],[.029*sin(j*2.094),.029*cos(j*2.094),s*.118]],.0027,ice,2);
   }else if(isL||isC){
     const R=isC?.202:.228,z=s*(isC?.12:.159);
     cap(0,0,z*.98,R,.001,0x111317,1);
     for(let j=0;j<10;j++){
       const a=j*2*PI/10;
       grid(5,5,(p,t)=>{
         const r=R*mix(.22,1,t),b=a+(p-.5)*mix(isL?.48:.255,isL?.21:.137,t)+.102*t*(j%2?1:-1);
         return [r*cos(b),r*sin(b),z+s*(.003+.008*sin(PI*p)+.003*sin(t*PI))];
       },metal,2);
     }
     cap(0,0,z+s*.007,.059,.005,metal);
     for(let j=0;j<5;j++)cap(.041*cos(j*PI*.4),.041*sin(j*PI*.4),z+s*.011,.007,.003,black,1);
     cap(0,0,z+s*.013,.026,.003,0x242628,1);
   }
 }
 const rolled=pack(parts,2);
 fs.writeFileSync(file,gzipSync(Buffer.concat([built.buf,rolled.buf,Buffer.alloc(16)]),{level:9}));
 spans[n]=[built.spans,rolled.spans];
}
fs.writeFileSync(path,src.replace(span,'const spans='+JSON.stringify(spans)+';'));
function pack(parts,id){
  const vertices=[],indices=[],spans=[];
  for(const [kind,{p,i}] of [...parts].sort(([a],[b])=>a-b)){
    spans.push(kind,p.length,i.length);
    for(const k of i)indices.push(k+vertices.length);
    for(const row of p)vertices.push(row);
  }
  const n=vertices.length,t=indices.length,w=n>65535?4:2;
  const buf=Buffer.alloc(16+n*12+t*w);
  [id,n,t,10000].forEach((x,j)=>buf.writeUInt32LE(x,4*j));
  let last=[0,0,0];
  vertices.forEach((row,j)=>{
    if(!row.every(Number.isFinite))throw Error('invalid vertex '+j);
    for(let k=0;k<3;k++){
      const x=Math.round(row[k]*10000),d=x-last[k];last[k]=x;
      buf[16+2*k*n+j]=d;buf[16+(2*k+1)*n+j]=d>>8;
      buf[16+(6+k)*n+j]=Math.round(row[k+3]*127);
      buf[16+(9+k)*n+j]=row[k+6];
    }
  });
  for(let j=0;j<t;j++)for(let k=0;k<w;k++)buf[16+n*12+k*t+j]=(indices[j]-(indices[j-1]||0))>>(k*8);
  console.log({id,n,triangles:t/3});return {buf,spans};
}
