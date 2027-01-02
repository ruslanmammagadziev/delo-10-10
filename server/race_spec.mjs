// Pure rules shared with the Telegram client. Inputs are metre / millisecond units.
export const RaceSpec={
  maxTracks:24,
  // Keep a small rolling trace while a sync is in flight. A long reply can
  // leave the next send just milliseconds after it, even on a hairpin.
  driveTrace(){
    const points=[];
    return {
      record(t,p){
        if(points.length&&t-points.at(-1)[0]<240)return;
        points.push([t,p.x,p.z]);
        if(points.length>25)points.shift();
      },
      packet(t){
        if(!points.length||t-points[0][0]<100)return;
        const rows=[];
        for(const [stamp,x,z] of points){
          const age=Math.round(t-stamp);
          if(age>=100&&age<=6200)rows.push([age,x,z]);
        }
        return rows.length?rows:undefined;
      },
      ack(t){while(points.length&&points[0][0]<=t)points.shift()},
      clear(){points.length=0}
    };
  },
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
  // A riding heat is simulated in identical 50 ms steps on both peers and
  // the server. Inputs contain direction and gait, never a claimed position.
  rideBuffer:600, // 30 seconds, including the input still in flight
  rideGrace:35000, // allow time for the last batch to arrive
  bridle(base){
    const grass=this.trophy(base).points.slice(7);
    return [grass.slice(0,128),grass.slice().reverse()].map((points,i)=>{
      const path=base.make(points),flags=[];
      for(let m=47;m<path.length-25;m+=i?55:57)
        flags.push({m,side:[-2.08,2.08,-1.35,1.55,0,2.08,-2.08][flags.length%7]*(i?-1:1)});
      return {...path,horse:true,name:i?'По хребту':'Быстрый луг',flags,limit:Math.ceil(path.length*200)+20000};
    });
  },
  saddle(slot){
    return {tick:0,m:0,side:(slot%2?1:-1)*(.61+1.23*Math.floor(slot/2)),lean:0,
      speed:0,energy:100,tired:false,hits:0,passed:0,burst:0,time:0};
  },
  stride(path,s,k){
    if(s.time)return;
    const {min,max}=Math;
    const gallop=k>=3&&k<6&&!s.tired;
    s.lean+=((k%3-1)*4.3-s.lean)*.32;
    s.side=min(3.2,max(-3.2,s.side+s.lean*.05));
    s.energy=min(100,max(0,s.energy+(gallop?-.47:k>=6?.62:.32)));
    const pace=(k>=6?4.6:gallop?13.5:8.1)+(s.burst?1.9:0);
    s.speed+=min(.33,max(-.42,pace-s.speed));
    s.m+=s.speed*.05;s.tick++;
    if(s.burst)s.burst--;
    const gate=path.flags[s.passed];
    if(gate&&s.m>=gate.m){
      s.passed++;
      if(Math.abs(s.side-gate.side)<=1.2){
        s.hits++;s.energy=min(100,s.energy+18);s.burst=25;
      }
    }
    s.tired=s.energy<=0||s.tired&&s.energy<22;
    if(s.m>=path.length){
      s.time=Math.round(50*s.tick-(s.m-path.length)*1000/s.speed);
      s.speed=0;s.m=path.length;
    }
  },
  jockey(path,index,slot){
    const s=this.saddle(slot),frames=[];
    while(!s.time){
      frames.push({m:s.m,side:s.side,speed:s.speed});
      const g=path.flags[s.passed];
      const aim=g&&(s.passed+index)%[3,2,2][index]!==0?g.side:[.3,-.25,2.4][index];
      const steer=Math.abs(aim-s.side)<.32?0:Math.sign(aim-s.side);
      const gallop=s.energy>6&&(s.tick+index*33)%200<[133,113,88][index];
      this.stride(path,s,1+steer+(gallop?3:0));
    }
    return {finish:s.time,sample:ms=>ms>=s.time?s:frames[Math.max(0,Math.floor(ms/50))]};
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
  // A common clock and a distance/time curve keep traffic independent of
  // the host's frame rate. Build one curve per line, only for selected rivals.
  pacer(path,index,slot){
    const start=3+Math.floor(slot/2)*7.2,side=slot%2?1.48:-1.48;
    const cache=path.paceCurves??=new Map(),key=index*12+slot;
    if(cache.has(key))return cache.get(key);
    if(path.horse){cache.set(key,this.jockey(path,index,slot));return cache.get(key)}
    const {abs,min,max,sqrt,sin,cos,atan2}=Math;
    const end=path.length,n=Math.ceil((end-start)/2),ds=(end-start)/n;
    const v=new Float64Array(n+1),t=new Float64Array(n+1);
    const cruise=[17.6,16.3,15.2][index];
    for(let i=n;i>0;i--){
      const m=start+i*ds,a=path.at(min(end,m+7))[2]-path.at(max(0,m-7))[2];
      const bend=abs(atan2(sin(a),cos(a)));
      v[i]=min(cruise+.8*sin(m*.038+index),sqrt(82/(bend+.074)),i<n?sqrt(v[i+1]**2+12*ds):cruise);
    }
    t[0]=index*145+190;
    for(let i=1;i<=n;i++){
      v[i]=min(v[i],sqrt(v[i-1]**2+(9.2-index*.6)*ds));
      t[i]=t[i-1]+2000*ds/(v[i]+v[i-1]);
    }
    const finish=Math.ceil(t[n]);
    const sample=ms=>{
      if(ms<=t[0])return {m:start,side,speed:0};
      if(ms>=finish)return {m:end,side,speed:0};
      let lo=0,hi=n;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(t[mid]<=ms)lo=mid;else hi=mid}
      const f=min(1,(ms-t[lo])/(t[hi]-t[lo])),speed=v[lo]+f*(v[hi]-v[lo]);
      const m=start+ds*lo+(v[lo]+speed)*.0005*min(ms-t[lo],t[hi]-t[lo]);
      return {m,side:side+.31*sin(.046*(m-start)),speed};
    };
    cache.set(key,{sample,finish});return cache.get(key);
  },
  patrol(ms){return -26+Math.max(0,ms)*.0108},
  blocks(n){
    const result=[];
    for(let m=205;m<n-105;m+=318)result.push([m,result.length%2===0?-2.25:2.25]);
    return result;
  },
  bill(quality,ms){return Math.max(1,Math.round(quality*4+Math.max(0,360-ms/1000)))}
};
