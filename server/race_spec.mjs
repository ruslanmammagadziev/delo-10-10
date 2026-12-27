// Pure rules shared with the Telegram client. Inputs are metre / millisecond units.
export const RaceSpec={
  modes:{
    Grand:['Кубок Кубачи','5 трасс · общий зачёт'],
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