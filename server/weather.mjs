// One Moscow timeline for the whole game, independent of rooms and game time.
export const interval=900000;
const fields='temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,snow_depth,precipitation,visibility,snowfall';
const codes=new Set([0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,97,99]);
const bounded=(x,lo,hi,d=0)=>Number.isFinite(x)?Math.max(lo,Math.min(x,hi)):d;
function parse(row){
  if(!row||!codes.has(row.weather_code)||!Number.isFinite(row.time)||!Number.isFinite(row.temperature_2m))return null;
  return {at:row.time*1000,code:row.weather_code,temp:bounded(row.temperature_2m,-80,60),
    cloud:bounded(row.cloud_cover,0,100,null),wind:bounded(row.wind_speed_10m,0,75),
    direction:bounded(row.wind_direction_10m,0,360),depth:bounded(row.snow_depth,0,5),
    mm:bounded(row.precipitation,0,100),visibility:bounded(row.visibility,0,100000,30000),
    flakes:bounded(row.snowfall,0,80)};
}
export async function moscow(slot,request=fetch){
  const key=process.env.OPEN_METEO_API_KEY;
  const url=new URL('https://'+(key?'customer-':'')+'api.open-meteo.com/v1/forecast');
  url.search=new URLSearchParams({latitude:'55.7558',longitude:'37.6173',timeformat:'unixtime',
    wind_speed_unit:'ms',current:fields,hourly:fields,forecast_hours:'36',past_hours:'1',...(key?{apikey:key}:{})});
  const response=await request(url,{signal:AbortSignal.timeout(4900)});
  if(!response.ok)throw Error('Weather source unavailable');
  const {current,hourly}=await response.json(),now=parse(current);
  if(!now||now.at<slot-interval||now.at>slot+interval)throw Error('Invalid weather time');
  const forecast=[];
  for(const [i,t] of (hourly?.time||[]).entries()){
    if(t*1000<=slot||t*1000>slot+36*3600000)continue;
    const point=parse(Object.fromEntries(Object.keys(hourly).map(k=>[k,hourly[k]?.[i]])));
    if(point)forecast.push(point);
  }
  return {current:now,forecast};
}
export function weatherService({sql,clock=Date.now,read=moscow}={}){
  let ready,cache,pending,retryAt=0;
  async function snapshot(slot){
    let last=cache;
    if(sql){
      ready??=sql`CREATE TABLE IF NOT EXISTS village_weather (
        id int PRIMARY KEY CHECK(id=1), stamp bigint NOT NULL, state jsonb NOT NULL)`.catch(e=>{ready=null;throw e});
      const rows=await ready.then(()=>sql`SELECT state FROM village_weather WHERE id=1`);
      last=rows[0]?.state||last;
      if(last?.slot>=slot)return last;
    }
    let live=null;
    if(clock()<retryAt)throw Error('Weather source on cooldown');
    try{live=await read(slot)}catch{}
    const forecast=live?.forecast||last?.forecast||[];
    const predicted=forecast.filter(p=>p.at<=slot).at(-1);
    const current=live?.current||predicted||last?.current||null;
    // Never lock a cold start outage into the shared row for a full quarter.
    // Another worker may already have a valid observation for this slot.
    if(!current){
      retryAt=clock()+30000;
      throw Error('No Moscow observation available yet');
    }
    retryAt=0;
    const source=live?'current':predicted&&slot-predicted.at<3600000?'forecast':'saved';
    const state={slot,current,from:last?.slot===slot-interval?last.current:current,forecast,source};
    // Concurrent cold workers may finish out of order. Always return the
    // canonical winner, including when a worker had to use cached data.
    if(!sql)return state;
    const rows=await sql`INSERT INTO village_weather AS v(id,stamp,state)
      VALUES(1,${slot},${JSON.stringify(state)}::jsonb)
      ON CONFLICT(id) DO UPDATE SET stamp=EXCLUDED.stamp,state=EXCLUDED.state
      WHERE v.stamp<EXCLUDED.stamp RETURNING state`;
    return rows[0]?.state||(await sql`SELECT state FROM village_weather WHERE id=1`)[0].state;
  }
  return async()=>{
    const slot=Math.floor(clock()/interval)*interval;
    while(!cache||cache.slot<slot){
      pending??=snapshot(slot).then(s=>{cache=s}).finally(()=>{pending=null});
      await pending;
    }
    return {...cache,now:clock()};
  };
}
