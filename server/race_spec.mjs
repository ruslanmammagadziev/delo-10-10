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
  modes:{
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