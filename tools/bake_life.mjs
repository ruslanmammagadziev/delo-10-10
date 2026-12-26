// Run after updating the district meshes. Only store destinations, never
// private addresses or resident data. Coordinates are local game metres.
import {readFileSync as read,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compileFunction} from 'node:vm';
import T from '../js/vendor/three.min.js';
const {hypot,cos,sin,abs,min,max,round,floor}=Math;
const src=f=>read('js/village/'+f+'.js','utf8');
for(const id of ['circle_scene','fruit','family_estate','estate_site','markharai','solids'])compileFunction(src(id),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'])(globalThis,{},null);
const atlas=JSON.parse(gunzipSync(read('site/highland/atlas.kz')));
KubachiPlot.registerRoad(atlas);
const high=src('highland'),mats=Array.from({length:64},()=>new T.MeshBasicMaterial());
const {index,ground,tiles,keyAt}=compileFunction(`const {floor,abs,hypot}=Math,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),tiles=new Map();
${high.slice(high.indexOf('  function index('),high.indexOf('  const focus='))}
return {index,ground,tiles,keyAt}`,['mats'])(mats);
const C=KubachiCircleScene;
function tile(x,z){
  const key=keyAt(x,z);
  if(!tiles.has(key)){
    const [i,j]=key.split('_').map(Number),g=new T.Group();
    g.position.set(i*300-2050,0,j*300-2050);
    const raw=gunzipSync(read('site/highland/d'+key+'.kz'));
    const geo=C.parse(T,C.unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))).geometries;
    for(const [id,shape] of geo)g.add(new T.Mesh(shape,mats[id]));
    KubachiPlot.prepare(T,g,mats);
    tiles.set(key,{g,grid:index(g,true,true)});
  }
  return tiles.get(key);
}
const homes=atlas.buildings.map(b=>b.reduce(([x,z],[u,v])=>[x+u/b.length,z+v/b.length],[0,0]));
const spots=atlas.spots.map(([x,z])=>[x,z]);
spots[0]=[-8.72,13.44];spots[1]=KubachiCafe.approach;spots[3]=KubachiPlot.points.home;spots[2]=[101.25,92.3];spots.push([54.73,44.56],spots[0],[-12,20],[-500,850],[-571,-293]);
const sq=(a,b)=>a*a+b*b;
function closest(x,z,points){
  let best=Infinity,j=-1;
  for(let i=0;i<points.length;i++){
    const pt=points[i],d=sq(x-pt[0],z-pt[1]);
    if(d<best){best=d;j=i}
  }
  return [j,Math.sqrt(best)];
}
const roads=atlas.roads.map(([x,z,X,Z])=>{
  const l=hypot(X-x,Z-z)||1;
  return [x,z,(X-x)/l,(Z-z)/l,l];
});
function road(x,z){
  let best=Infinity,dir;
  for(const [a,b,u,v,len] of roads){
    const t=min(len,max(0,(x-a)*u+(z-b)*v)),dx=a+t*u-x,dz=b+t*v-z;
    const d=sq(dx,dz);
    if(d<best){best=d;dir=Math.atan2(dz,dx)}
  }
  return [dir,Math.sqrt(best)];
}
function open(x,z,r=.31){
  if(abs(x+6)<24&&abs(z+1)<29||abs(x+386)<28&&abs(z-59)<21||hypot(x-101,z-92)<13)return;
  const row=tile(x,z),y=ground(x,z);
  if(y==null)return;
  const bounds=[row];
  for(const d of [-r,r])for(const e of [-r,r]){
    const t=tile(x+d,z+e);
    if(!bounds.includes(t))bounds.push(t);
  }
  if(KubachiSolids.check(bounds,x,z,y+.17,y+1.94,0,r,r,y+.36))return;
  return y;
}
const sites=[];
const decimal=v=>round(v*100)/100;
function trySite(x,z,spacing){
  if(closest(x,z,sites)[1]<spacing)return;
  const [face,rd]=road(x,z);
  if(rd<4.3||hypot(x-26,z-54)<8)return;
  const y=open(x,z,.58);if(y==null)return;
  const [spot,near]=closest(x,z,spots);
  const district=near>115&&closest(x,z,homes)[1]>50?20:spot;
  for(const rot of [0,.6,-.6,1.35,-1.35,Math.PI]){
    const a=decimal(face+rot),u=cos(a),v=sin(a),dx=x+u*1.65,dz=z+v*1.65;
    const ty=open(x+u*.52,z+v*.52,.88),base=open(dx,dz,.64);
    if(ty==null||base==null||abs(ty-y)>.11||abs(base-y)>.58)continue;
    const side=d=>{
      for(const sh of [0,-.42,.42,-.85,.85]){
        const ux=-sin(a+sh)*d,uz=cos(a+sh)*d;
        let last=base,end;
        for(let t=.4;t<14;t+=.4){
          const X=decimal(dx+ux*t),Z=decimal(dz+uz*t),Y=open(X,Z);
          if(Y==null||abs(last-Y)>.18)break;
          last=Y;
          if(t>=3.15&&open(X,Z,.45)!=null)end=[X,Z];
        }
        if(end&&road(...end)[1]>=2.45)return end;
      }
    };
    const B=side(1),D=B&&side(-1);
    if(!D)continue;
    const line=[decimal(x),decimal(z),a,district,...B,...D];
    sites.push(line);return true;
  }
}
const street=[];
for(const [x,z,u,v,len] of roads){
  for(let i=.5;i<Math.ceil(len/12);i++){
    const t=min(len*.95,i*len/Math.ceil(len/12)),X=x+u*t,Z=z+v*t;
    street.push([X,Z,u,v,closest(X,Z,homes)[1]]);
  }
}
function near(x,z,spacing,range){
  if(closest(x,z,sites)[1]<spacing)return;
  for(let r=3;r<=range;r+=3)for(let j=0;j<12;j++){
    const a=j*2.4+r;
    if(trySite(decimal(x+r*cos(a)),decimal(z+r*sin(a)),spacing*.67))return;
  }
}
for(const [x,z] of spots)near(x,z,19,33);
for(const [x,z,u,v,d] of street){
  if(closest(x,z,sites)[1]<(d<40?41:86))continue;
  for(const r of [5.6,-5.6,8,-8,12,-12,18,-18])if(trySite(decimal(x-v*r),decimal(z+u*r),d<40?32:65))break;
}
for(const [x,z] of homes)near(x,z,38,32);
for(const [x,z] of street)near(x,z,59,24);
// The live scene contains landmark props and vegetation outside the terrain tiles.
const corrections=JSON.parse(read('art/kubachi/life_corrections.json','utf8'));
for(const [i,route] of Object.entries(corrections)){
  if(!sites[i]||route.length!==8||hypot(route[0]-sites[i][0],route[1]-sites[i][1])>32)throw Error('Check changed lane '+i);
  sites[i]=route;
}
const field=[];
const footprints=atlas.buildings.map(poly=>({poly,
  left:min(...poly.map(p=>p[0])),right:max(...poly.map(p=>p[0])),
  top:min(...poly.map(p=>p[1])),bottom:max(...poly.map(p=>p[1]))}));
function inHouse(x,z){
  for(const {left,right,top,bottom,poly} of footprints){
    if(x<left||z<top||x>right||z>bottom)continue;
    let inside=false;
    for(let j=0,k=poly.length-1;j<poly.length;k=j++){
      const [X,Z]=poly[j],[u,v]=poly[k];
      if((Z>z)!==(v>z)&&x<(u-X)*(z-Z)/(v-Z)+X)inside=!inside;
    }
    if(inside)return true;
  }
  return false;
}
const bad=[];
sites.forEach(([x,z,a,d,b,B,c,C],i)=>{
  const X=x+cos(a)*1.65,Z=z+sin(a)*1.65;
  if(i>=18&&closest(x,z,homes)[1]>25)field.push(i);
  for(const [u,v] of [[x,z],[b,B],[c,C]]){
    const n=Math.ceil(hypot(X-u,Z-v)/.35);
    for(let k=0;k<=n;k++)if(inHouse(X+(u-X)*k/n,Z+(v-Z)*k/n)){bad.push(i);return}
  }
});
if(bad.length)throw Error('Paths inside buildings: '+bad.join(','));
const summary=points=>[25,35,45,65,90].map(q=>points.filter(([x,z])=>closest(x,z,sites)[1]<=q).length+'/'+points.length);
console.log('Sites',sites.length,tiles.size,'buildings',summary(homes),'roads',summary(street),'places',spots.map(([x,z])=>round(closest(x,z,sites)[1])));
writeFileSync('js/village/life_lanes.js','// Generated by tools/bake_life.mjs • map attribution in the in-game map.\nwindow.KubachiLanes=[\n'+sites.map(s=>'  '+JSON.stringify(s)).join(',\n')+'\n];\nwindow.KubachiLaneFields=new Set('+JSON.stringify(field)+');\n');
