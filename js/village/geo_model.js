// East is +X, north is -Z. One unit is a metre. OSM ways and terrain are kept separate.
window.KubachiSurvey=function(D){
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
  const ll=(x,z)=>[D.lat-z/D.dz,D.lon+x/D.dx];
  const cell=(x,z)=>Math.floor(x/32)*1024+Math.floor(z/32);
  function field(a,n,u,v){
    const x=clamp(u,0,n-1.001),z=clamp(v,0,n-1.001),i=x|0,j=z|0,k=i+j*n;
    return mix(mix(a[k],a[k+1],x-i),mix(a[k+n],a[k+n+1],x-i),z-j);
  }
  const u0=3600*(D.lon-47)-D.col,v0=3600*(43-D.lat)-D.row;
  const altitude=(x,z,far=false)=>{
    const u=u0+x*3600/D.dx,v=v0+z*3600/D.dz;
    if(far||Math.max(Math.abs(u),Math.abs(v))>109)return field(D.horizon,121,60+u/5,60+v/5);
    return field(D.dem,221,110+u,110+v);
  };
  // Supplementary shapes use a separate ID range and are never counted as survey data.
  const rect=(x,z,w,d,a=0)=>[-1,-1,1,-1,1,1,-1,1].map((s,i,p)=>i%2?
    z+p[i-1]*w*.5*Math.sin(a)+s*d*.5*Math.cos(a):x+s*w*.5*Math.cos(a)-p[i+1]*d*.5*Math.sin(a));
  const extra=[
    [-1,4,false,rect(-1571,175,39.7,21)],[-2,2,false,rect(-190,36,39.4,12,.506)],
    [-3,2,false,rect(-325,-997,27,15,.34)]
  ];
  for(let i=0;i<6;i++)extra.push([-10-i,2,false,rect(-1615+i*17,214+Math.abs(2-i)*3,11,9)]);
  const buildings=[],blocks=new Map(),lanes=new Map(),graph=new Map();
  const bounds=p=>{
    let l=Infinity,t=l,r=-l,b=r;
    for(let i=0;i<p.length;i+=2){l=Math.min(l,p[i]);t=Math.min(t,p[i+1]);r=Math.max(r,p[i]);b=Math.max(b,p[i+1]);}
    return {l,t,r,bottom:b,x:(l+r)/2,z:(t+b)/2};
  };
  function index(map,o,m){
    for(let i=Math.floor((o.l-m)/32);i<=Math.floor((o.r+m)/32);i++)
    for(let j=Math.floor((o.t-m)/32);j<=Math.floor((o.bottom+m)/32);j++){
      const id=i*1024+j;if(!map.has(id))map.set(id,[]);map.get(id).push(o);
    }
  }
  const roads=D.roads.map(([id,kind,name,p])=>({id,kind,name,p,w:({tertiary:7,unclassified:5.4,track:3.25,path:1.65,steps:1.65,service:3.25})[kind]||4.9}));
  // The raw polyline runs through seven house corners. Only the playable
  // trail detours around them. Preserve the source ways and every footprint.
  const trail=roads.find(r=>r.id===1245843098);
  if(trail?.p.length===138&&trail.p[0]===92.3){
    trail.p=trail.p.slice();
    const bypass=[
      [15,16,158.6,285.5],
      [29,34,161.9,182.1,162.4,181.6,164.4,180.6,168.9,168.35,163.9,163.1],
      [34,42,157.35,151.9,148.6,160.65,151.35,167.15,144.1,173.4,143.35,172.9,136.6,164.9,129.6,169.15],
      [43,44,114.7,175.55],
      [50,51,59.95,149.35],
      [51,52,56.6,147.15],
      [61,62,-9.2,93]
    ];
    for(const [s,e,...xy] of bypass.reverse())trail.p.splice(2*s+2,2*(e-s-1),...xy);
  }
  const nearestVertex=(x,z)=>roads.flatMap(e=>e.p.flatMap((v,i,p)=>i%2?[]:[[v,p[i+1]]])).sort((a,b)=>
    Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0];
  roads.push({id:-1,kind:'service',name:'Подъезд к отелю ≈',w:4.8,p:[...nearestVertex(-1570,22),-1540,66,-1539,105,-1545,119,-1598,119,-1607,129,-1607,184,-1599,194,-1540,194]},
    {id:-2,kind:'path',name:'Подход к школе ≈',w:2,p:[...nearestVertex(-190,-51),-201,-40,-202,-34,-194,-26,-193,-6,-186.15,-2.44,-179,1.5,-174,7]});
  function vertex(x,z){
    const k=x+','+z;if(!graph.has(k))graph.set(k,{x,z,edges:[]});
    return graph.get(k);
  }
  for(const road of roads){
    const p=road.p;
    for(let i=2;i<p.length;i+=2){
      const a=vertex(p[i-2],p[i-1]),b=vertex(p[i],p[i+1]),u=b.x-a.x,v=b.z-a.z,len=Math.hypot(u,v);
      if(!len)continue;
      a.edges.push([b,len,road]);b.edges.push([a,len,road]);
      index(lanes,{...bounds([a.x,a.z,b.x,b.z]),a,b,u,v,l2:len*len,road},14);
    }
  }
  function near(x,z){
    let best=null,d=Infinity,f=0;
    for(const s of lanes.get(cell(x,z))||[]){
      const u=x-s.a.x,v=z-s.a.z,k=clamp((u*s.u+v*s.v)/s.l2,0,1),q=(u-s.u*k)**2+(v-s.v*k)**2;
      if(q<d){best=s;d=q;f=k;}
    }
    if(!best)return null;
    return {s:best,d:Math.sqrt(d),x:best.a.x+best.u*f,z:best.a.z+best.v*f,f};
  }
  function base(x,z){
    let y=altitude(x,z);
    const q=near(x,z);
    if(q){
      const k=clamp(1-(q.d-q.s.road.w*.5)/4,0,1);
      y=mix(y,altitude(q.x,q.z),.89*k*k*(3-2*k));
    }
    for(const [u,v,w,d,blend] of pads){
      if(Math.abs(x-u)>w+blend||Math.abs(z-v)>d+blend)continue;
      const k=clamp((Math.max(Math.abs(x-u)-w,Math.abs(z-v)-d))/blend,0,1);
      y=mix(altitude(u,v),y,k*k*(3-2*k));
    }
    return y-1640;
  }
  const pads=[[-6,13,15,8,30],[108,111,10,9,26],[-1571,157,40,41,32],[-180,20,38,38,18],[53,31,8,10,7],[-281,-915,17,14,22],[-471,-974,39,44,32],[142,341,9,7,20]];
  // Height at the very same grid triangles as the road mesh, including its diagonal.
  const cache=new Map();
  function sample(x,z){
    const key=x*32768+z;
    let y=cache.get(key);if(y===undefined){y=base(x,z);cache.set(key,y)}return y;
  }
  function ground(x,z){
    const a=Math.floor(x/2)*2,b=Math.floor(z/2)*2,u=(x-a)/2,v=(z-b)/2;
    return u+v<=1?sample(a,b)*(1-u-v)+sample(a+2,b)*u+sample(a,b+2)*v:
      sample(a+2,b+2)*(u+v-1)+sample(a+2,b)*(1-v)+sample(a,b+2)*(1-u);
  }
  for(const [id,n,garage,p] of [...D.houses,...extra]){
    const o=bounds(p),historic=o.z>0&&o.x>-60&&o.x<225;
    let lo=Infinity,hi=-lo;
    for(let j=0;j<p.length;j+=2){let h=ground(p[j],p[j+1]);lo=Math.min(lo,h);hi=Math.max(hi,h)}
    const special=({410769397:'tower',410769381:'upper',751244692:'juma',410769382:'works',410769379:'clinic',410769384:'town',478815920:'club','-1':'hotel','-2':'school','-3':'garden'})[id];
    const floors=n||(garage?1:special?2:(id%4===1?3:id%6===0?1:2));
    const top=hi+({tower:15.8,upper:8,juma:6.2,works:10.4,school:9.5,hotel:19.22}[special]||floors*3);
    const obj={...o,id,p,n,floors,garage,special,historic,lo:lo-2,hi,top};
    buildings.push(obj);index(blocks,obj,6);
  }
  function obstacle(p,top){
    const b={...bounds(p),p,top};index(blocks,b,6);return b;
  }
  // Horizontal tests use real wall edges, including re-entrant corners.
  function hit(x,z,r=0,y=-Infinity){
    for(const o of blocks.get(cell(x,z))||[]){
      if(o.top<y||x<o.l-r||z<o.t-r||x>o.r+r||z>o.bottom+r)continue;
      let inside=false;
      const p=o.p;
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        const a=p[i],b=p[i+1],u=p[j]-a,v=p[j+1]-b;
        if((b>z)!==(p[j+1]>z)&&x<a+u*(z-b)/v)inside=!inside;
        const f=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);
        if((a+u*f-x)**2+(b+v*f-z)**2<=r*r)return o;
      }
      if(inside)return o;
    }
    return null;
  }
  const sites=[
    ['Базарная площадь',0,0,-24,6,1.36,'Магазины с продуктами, серебром и гостинцами. Здесь начинается история о пропавшей застёжке.'],
    ['Арочный мост',-14,24,-6,14,-.78,'Реконструкция у начала тропы в старые кварталы. Положение арки приблизительное.'],
    ['Башня Акайла-кала',108,111,84,84,.73,'Круглая башня. Контур по карте, высота около 16 м.'],
    ['Старая Джума-мечеть',142,341,132,350,2.34,'Предварительная привязка к контуру мечети на тропе. Исторические размеры расходятся с картой.'],
    ['Школа',-190,36,-174,7,-.506,'Школа и футбольный двор из сюжета. Расположение внутри участка приблизительное.'],
    ['Отель «Кубачи»',-1571,175,-1567,132,-.093,'Метка отеля с его сайта. Коттеджи, корпус и последний отрезок подъезда условны.'],
    ['Художественный комбинат',-471,-974,-445,-926,-2.78,'Контур музейного комплекса на Центральной улице.'],
    ['Верхняя мечеть',-281,-915,-317,-898,2.01,'Улица Ахмедхана Абакарова, 3. Контур по карте, внешний вид приблизительный.'],
    ['Администрация',-388,-911,-385,-890,-3,'Улица Ахмедхана Абакарова, 1.'],
    ['Больница',-234,-855,-239,-879,.2,'Улица Ахмедхана Абакарова, 4.'],
    ['Смотровая площадка',-17,748,-17,748,2.83,'Панорама старого села с юга.'],
    ['Родник',-611,-512,-614,-517,.57,'Источник воды, отмеченный на карте.'],
    ['Мархарай',53.68,31.39,55,20,-.135,'Кофейня у базара. Вывеска и зал из сюжетной версии.'],
    ['Свадебный двор',-62,34,-51.55,16.01,-.53,'Лезгинка и шутки пальтаров. Двор расположен у семейного дома по сюжету игры.']
  ].map(([name,x,z,u,v,yaw,desc])=>({name,x,z,u,v,yaw,desc}));
  // Shortest road path between the projections of the player and the selected entrance.
  function route(x,z,site,drive){
    function snap(x,z){
      let best,dist=Infinity;
      for(const a of graph.values())for(const [b,len,r] of a.edges){
        if(drive&&r.w<2.6)continue;
        const f=clamp(((x-a.x)*(b.x-a.x)+(z-a.z)*(b.z-a.z))/(len*len),0,1);
        const X=mix(a.x,b.x,f),Z=mix(a.z,b.z,f),d=(x-X)**2+(z-Z)**2;
        if(d<dist){dist=d;best={a,b,x:X,z:Z,len,f}}
      }
      return best;
    }
    const from=snap(x,z),to=snap(site.u,site.v);
    if(!to||!from)return null;
    if(from.a===to.a&&from.b===to.b||from.a===to.b&&from.b===to.a)return [from,to];
    const end=n=>n===to.a?to.f*to.len:n===to.b?(1-to.f)*to.len:Infinity;
    const visited=new Map(),prev=new Map(),queue=[];
    function put(b,a,d){
      if(d>=(visited.get(b)??Infinity))return;
      visited.set(b,d);prev.set(b,a);queue.push({b,d});
    }
    put(from.a,null,from.f*from.len);put(from.b,null,(1-from.f)*from.len);
    let last=null,best=Infinity;
    while(queue.length){
      queue.sort((a,b)=>b.d-a.d);
      const {b,d}=queue.pop();
      if(d>=best)break;
      if(d!==visited.get(b))continue;
      if(d+end(b)<best){last=b;best=d+end(b)}
      for(const [v,len,r] of b.edges)if(!drive||r.w>=2.6)put(v,b,d+len);
    }
    if(!last)return null;
    const points=[to];for(let i=last;i;i=prev.get(i))points.unshift(i);
    points.unshift(from);return points;
  }
  return {D,ll,route,ground,sample,altitude,near,hit,graph,sites,obstacle,rect,roads,buildings};
};
