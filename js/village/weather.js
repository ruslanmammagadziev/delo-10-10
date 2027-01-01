// The whole village samples one UTC timeline. Mission time, room changes,
// camera cuts and sleeping in the house never advance the weather.
window.KubachiWeather=(()=>{
  const step=900000,hour=3600000,cacheKey='kubachi.moscow.1';
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const hash=n=>{let k=Math.imul(n^(n>>>16),0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b);return ((k^(k>>>16))>>>0)/4294967296};
  const names={0:'Ясно',1:'Малооблачно',2:'Облачно',3:'Пасмурно',45:'Туман',48:'Изморозь',
    51:'Морось',53:'Морось',55:'Сильная морось',56:'Ледяная морось',57:'Ледяная морось',
    61:'Небольшой дождь',63:'Дождь',65:'Ливень',66:'Ледяной дождь',67:'Ледяной дождь',
    71:'Небольшой снег',73:'Снег',75:'Снегопад',77:'Снежная крупа',80:'Краткий дождь',81:'Ливень',
    82:'Сильный ливень',85:'Снежный заряд',86:'Метель',95:'Гроза',96:'Гроза с градом',97:'Сильная гроза',99:'Гроза с градом'};
  function profile(q){
    const c=q.code,storm=c>=95,hail=c===96||c===99,fog=c===45||c===48;
    const snow=c>=71&&c<=77||c===85||c===86;
    const wet=storm||c>=51&&c<=67||c>=80&&c<=82;
    const mixed=wet&&q.flakes>0&&!hail||snow&&q.temp>.7&&q.temp<3;
    const rate=({51:.13,53:.21,55:.32,56:.2,57:.34,61:.32,63:.57,65:.9,66:.39,67:.75,
      71:.31,73:.62,75:.98,77:.43,80:.45,81:.75,82:1,85:.59,86:1,95:.75,96:.79,97:1,99:1})[c]||0;
    const rain=wet?Math.max(rate,clamp(q.mm*.34))*(mixed?.61:1):mixed?.27:0;
    const flakes=hail?.53:snow?rate*(mixed?.73:1):mixed?.37:0;
    const visibility=clamp((5200-q.visibility)/5100);
    const cloud=Math.max([0,.17,.48,.89][c]??(storm?.95:.76),q.cloud==null?0:q.cloud/100);
    const angle=(q.direction+180)*Math.PI/180;
    return {code:c,name:mixed?'Мокрый снег':names[c],temp:q.temp,cloud,storm:+storm,hail:+hail,rain,flakes,
      fog:Math.max(fog?.79:0,visibility,.29*rain,.49*flakes),wind:q.wind,dx:Math.sin(angle)*q.wind,dz:-Math.cos(angle)*q.wind,
      cover:clamp(Math.sqrt(q.depth*11)+(snow?.24*rate:0)),wet:clamp(rain*1.6+(mixed?.3:0)+(!snow&&q.mm>0?.25:0))};
  }
  // Last resort for an offline installation without an observation or forecast.
  function offline(at){
    const date=new Date(at+3*hour),month=date.getUTCMonth();
    const cold=month<3||month===11,summer=month>3&&month<9;
    const seed=Math.floor((at+3*hour)/(12*hour)),options=cold?[1,2,3,45,71,73,75,3]:[0,1,1,2,3,61,63,summer?95:45];
    return {code:options[Math.floor(hash(seed)*options.length)],temp:null,cloud:null,at,
      visibility:17000,mm:0,flakes:0,depth:cold?.025:0,wind:2+4*hash(seed+23),direction:hash(seed-5)*360};
  }
  function valid(p){
    return p&&Number.isInteger(p.code)&&Object.hasOwn(names,p.code)&&
      ['at','temp','wind','direction','visibility','mm','flakes','depth'].every(k=>Number.isFinite(p[k]))&&
      (p.cloud===null||Number.isFinite(p.cloud));
  }
  function timeline(data,now){
    let current=data?.current,from=data?.from,start=data?.slot,source=data?.source;
    if(current&&start<=now+step){
      for(const row of data.forecast){
        if(row.at>now)break;
        if(row.at>start){from=current;current=row;start=row.at;source='forecast'}
      }
      if(now-current.at>hour*1.5)source='saved';
    }
    if(!current||now-current.at>hour*6||start>now+step){
      start=Math.floor((now+3*hour)/(12*hour))*12*hour-3*hour;
      current=offline(start);from=offline(start-hour);source='local';
    }
    return {a:profile(from||current),b:profile(current),start:start+45000,source,at:current.at};
  }
  function sample(line,now){
    const {a,b,start}=line,t=ease((now-start)/105000),out={...(t<.5?a:b)};
    for(const k of ['cloud','rain','flakes','fog','cover','wet','storm','hail','wind','dx','dz'])out[k]=a[k]+(b[k]-a[k])*t;
    const stormCycle=Math.floor(now/37000),strike=stormCycle*37000+3200+Math.floor(hash(stormCycle)*23500);
    const elapsed=(now-strike)*.001;
    out.azimuth=hash(stormCycle+521)*Math.PI*2;
    out.flash=out.storm*ease(elapsed/.09)*ease((.71-elapsed)/.61);
    out.thunder=out.storm>.28&&elapsed>=2.2&&elapsed<3.2?strike:0;
    out.source=line.source;out.at=line.at;
    return out;
  }
  // Keep the observed precipitation and temperature. Let cloud banks and
  // wind move gently within that weather on the same UTC clock for everyone.
  function atmosphere(w,now,mist){
    const k=now/660000,n=Math.floor(k);
    const swell=hash(n)+(hash(n+1)-hash(n))*ease(k-n);
    const cloud=clamp(w.cloud+(swell-.45)*(.09+.38*w.cloud*(1-w.cloud)));
    const veil=mist*(.22+.42*cloud+.13*w.rain+.08*w.flakes);
    const gust=.90+.2*swell;
    return {...w,cloud,dx:w.dx*gust,dz:w.dz*gust,fog:clamp(w.fog+(1-w.fog)*veil),veil};
  }
  function network(){
    let data,offset=0,active=false,timer,failed=0,line,recheck=0;
    const now=()=>Date.now()+offset;
    function accept(d){
      if(!Number.isFinite(d?.slot)||!Number.isFinite(d.now)||d.slot%step||Math.abs(d.now-d.slot)>step+10000||
        !['current','forecast','saved'].includes(d.source)||!valid(d.current)||d.from&&!valid(d.from)||
        !Array.isArray(d.forecast)||!d.forecast.every(valid))return false;
      data=d;line=null;
      return true;
    }
    try{accept(JSON.parse(localStorage.getItem(cacheKey)))}catch{}
    async function refresh(){
      if(active||document.hidden)return;
      active=true;clearTimeout(timer);
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
      const before=performance.now();
      try{
        const res=await fetch('/api/weather',{cache:'no-store',credentials:'omit',signal:controller.signal});
        if(!res.ok)throw Error();
        const d=await res.json(),rtt=performance.now()-before;
        if(!accept(d))throw Error();
        offset=d.now-Date.now()+Math.min(800,rtt/2);
        failed=0;
        try{localStorage.setItem(cacheKey,JSON.stringify(d))}catch{}
      }catch{failed++}
      finally{
        clearTimeout(timeout);active=false;
        const wait=failed?Math.min(120000,10000*2**Math.min(4,failed-1)):Math.max(1500,data.slot+step+2500-now());
        timer=setTimeout(refresh,wait);
      }
    }
    addEventListener('online',refresh);
    addEventListener('pageshow',e=>{if(e.persisted)refresh()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
    refresh();
    return {now,get(){
      const n=now();
      if(!line||n>=recheck||n<recheck-step){
        line=timeline(data,n);recheck=(Math.floor(n/step)+1)*step;
      }
      return sample(line,n);
    }};
  }
  return {profile,timeline,sample,network,atmosphere};
})();
