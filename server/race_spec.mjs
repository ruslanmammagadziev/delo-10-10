// Pure rules shared with the Telegram client. Inputs are metre / millisecond units.
export const RaceSpec={
  maxTracks:24,
  trackName(s){
    if(typeof s!=='string'||s.length>180)return '';
    return s.normalize('NFC').replace(/[\p{Cc}\p{Cf}<>]/gu,' ').trim().replace(/\s+/g,' ');
  },
  customFactory(graph,base){
    const recent=new Map();
    return anchors=>{
      const key=JSON.stringify(anchors);
      if(recent.has(key))return recent.get(key);
      const plan=graph.build(anchors);
      if(plan.error||!plan.points?.length||plan.points.some(([x,z],i,list)=>i&&Math.hypot(x-list[i-1][0],z-list[i-1][1])<.001))return;
      const course=base.make(plan.points);
      const via=plan.via.slice(1,-1);
      course.via=via;
      course.gates=[...course.gates.filter(s=>s===course.length||!via.some(m=>Math.abs(m-s)<30)),...via].sort((a,b)=>a-b);
      course.limit=Math.max(course.limit,Math.ceil(course.length*110));
      if(recent.size>=16)recent.delete(recent.keys().next().value);
      recent.set(key,course);
      return course;
    };
  },
  fourByFour:[3,7],
  onTrophy(x,z){
    // Restrict thinning to trees whose trunks would obstruct the narrow race line.
    if(x< -1890||x> -1680||z< -16||z>343)return false;
    // One-metre samples, binned for the ambient tree generator.
    const key=(x,z)=>Math.floor(x/12)*100+Math.floor(z/12);
    if(!this._verge){
      const path=this.trophy(globalThis.MayakTrack),cells=this._verge=new Map();
      for(let m=-12;m<=path.length+10;m++){
        const [u,v]=path.at(m),k=key(u,v);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push([u,v]);
      }
    }
    const k=key(x,z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const row=this._verge.get(k+i*100+j);
      if(row?.some(([u,v])=>(x-u)**2+(z-v)**2<43))return true;
    }
    return false;
  },
  trophy(base){
    // Surveyed grass slope west of the hotel. Interpolate once in metres:
    // the server, the car and the dashboard all use precisely the same bends.
    const knots=[[-1710,129],[-1754,118],[-1763,87],[-1730,65],[-1700,36],[-1711,9],[-1750,3],
      [-1793,27],[-1838,20],[-1865,50],[-1845,93],[-1803,118],[-1804,161],[-1755,188],
      [-1747,228],[-1768,263],[-1766,304],[-1787,322],[-1812,307],[-1816,255],[-1850,222],[-1851,158]];
    const points=[knots[0]];
    for(let i=0;i<knots.length-1;i++){
      const a=knots[i-1]||knots[i],b=knots[i],c=knots[i+1],d=knots[i+2]||c;
      const n=Math.ceil(Math.hypot(b[0]-c[0],b[1]-c[1])/3);
      for(let step=1;step<=n;step++){
        const t=step/n,h=t*t*(3-2*t);
        points.push(b.map((x,k)=>x+h*(c[k]-x)+.5*t*(1-t)*((1-t)*(c[k]-a[k])-t*(d[k]-x))));
      }
    }
    return {...base.make(points),name:'За перевалом',note:'Западный склон за отелем. Спуск в ложбину, траверс по траве и затяжной подъём.',offroad:true};
  },
  modes:{
    Trophy:['Горный трофи','Бездорожье · Нива и УАЗ'],
    Custom:['Своя трасса','По дорогам Кубачи'],
    Outlaw:['Ночной заезд','Встречка, засады и гонка за ключи'],
    Grand:['Кубок Кубачи','4 трассы · общий зачёт'],
    Match:['Дуэль на серебро','Одна трасса · общий банк'],
    Knock:['На выбывание','Каждые 45 с уходит последний'],
    Breakout:['Побег от патруля','Три звезды и засады'],
    Khinkal:['Доставка хинкала','Довези обед без потерь']
  },
  stakes:[0,25,100,250],
  awards:[10,7,5,3],
  tracks(routes,base){return routes.map(r=>({...r,...(r.points?base.make(r.points):base)}))},
  patrol(ms){return -26+Math.max(0,ms)*.0108},
  blocks(n){
    const result=[];
    for(let m=205;m<n-105;m+=318)result.push([m,result.length%2===0?-2.25:2.25]);
    return result;
  },
  bill(quality,ms){return Math.max(1,Math.round(quality*4+Math.max(0,360-ms/1000)))}
};