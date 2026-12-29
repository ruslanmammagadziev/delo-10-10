// node tools/test_weather.mjs — no internet, no production database.
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {interval,weatherService,moscow} from '../server/weather.mjs';

const script=readFileSync(new URL('../js/village/weather.js',import.meta.url),'utf8');
const env={window:{}};
runInNewContext(script,env);
const {profile,timeline,sample}=env.window.KubachiWeather;
const base=Date.UTC(2026,1,14,9);
const row=(code,at)=>({time:at/1000,temperature_2m:code===75?-9:9,cloud_cover:code?83:0,wind_speed_10m:6,
  wind_direction_10m:80,weather_code:code,snow_depth:code===75?.13:0,visibility:code===45?280:9000,precipitation:0,snowfall:0});
const forecast=at=>[row(3,at-3600000),row(75,at+3600000),row(0,at+7200000)];
const read=(at,code=63)=>moscow(at,async url=>{
  assert.equal(url.searchParams.get('latitude'),'55.7558');
  assert.equal(url.searchParams.get('longitude'),'37.6173');
  const current=row(code,at);
  const hourly=Object.fromEntries(Object.keys(current).map(k=>[k,forecast(at).map(v=>v[k])]));
  return {ok:true,json:async()=>({current,hourly})};
});
await assert.rejects(read(base,25));
await assert.rejects(moscow(base,async()=>({ok:true,json:async()=>({current:row(63,base-86400000)})})));
const codes=[0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,97,99];
for(const code of codes){
  const current=(await read(base,code)).current,w=profile(current);
  assert(w.name&&w.code===code);
  for(const key of ['rain','flakes','cloud','wet','fog','cover','storm','hail'])assert(w[key]>=0&&w[key]<=1,key);
  if(code===0)assert(!w.rain&&!w.flakes&&!w.cloud);
  if(code>=95)assert(w.storm&&w.rain);
  if(code===45)assert(w.fog>.74);
  if(code===75)assert(w.flakes>.9&&w.cover>.85&&!w.rain);
}
const wetSnow=profile({...((await read(base,73)).current),temp:1.8});
assert(wetSnow.flakes&&wetSnow.rain);
const db=new PGlite();
const sql=async(parts,...args)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),args)).rows;
let when=base+1234,calls=0;
const clock=()=>when;
let attempts=0;
const cold=weatherService({sql,clock,read:async at=>{
  if(++attempts===1)throw Error('offline');
  return read(at,0);
}});
await assert.rejects(cold());
await assert.rejects(cold());
assert.equal(attempts,1);
assert.equal((await sql`SELECT * FROM village_weather`).length,0);
when+=31000;
assert.equal((await cold()).source,'current');
assert.equal(attempts,2);
await sql`DELETE FROM village_weather`;
when=base+1234;
const worker=weatherService({sql,clock,read:async at=>{calls++;return read(at,0)}});
const joins=await Promise.all(Array.from({length:50},()=>worker()));
assert.equal(calls,1);
for(const v of joins)assert.deepEqual(v,joins[0]);
assert.equal(joins[0].forecast.length,2);
const second=weatherService({sql,clock,read:at=>read(at,97)});
assert.deepEqual(await second(),joins[0]);
when+=interval;
const storm=await second();
assert.equal(storm.current.code,97);
assert.equal(storm.from.code,0);
assert.deepEqual(await worker(),storm);
const t=timeline(storm,when);
assert.equal(sample(t,when).rain,0);
assert.equal(sample(t,storm.slot+97500).rain,.5);
assert.equal(sample(t,when+160000).rain,1);
let flash=0,thunder=0;
for(let i=170000;i<240000;i+=50){
  const w=sample(t,when+i);
  if(w.flash>.24)flash++;if(w.thunder)thunder++;
}
assert(flash&&thunder);
when+=interval;
const simultaneous=await Promise.all([worker(),second()]);
assert.deepEqual(...simultaneous);
const offline=weatherService({sql,clock,read:async()=>{throw Error('offline')}});
when+=interval;
assert.deepEqual((await offline()).current,simultaneous[0].current);
when=simultaneous[0].slot+3600000+190000;
const later=await offline();
assert.equal(later.source,'forecast');
assert.equal(later.current.code,75);
assert.equal(sample(timeline(storm,storm.slot+3820000),storm.slot+3820000).code,75);
const future=base+3*86400000;
assert.deepEqual(sample(timeline(later,future),future),sample(timeline(null,future),future));
assert.equal(sample(timeline(null,future),future).source,'local');
await db.close();

// Two players with different device clocks, different join times, a lost
// refresh, then a foreground event. No domain state or room is shared.
let serverTime=storm.slot+97500,connected=true;
async function join(skew){
  const hooks={},storage=new Map(),listener=(key,f)=>hooks[key]=f;
  const simulated={window:{},document:{hidden:false,addEventListener:listener},performance:{now:()=>0},
    Date:class extends Date{static now(){return serverTime+skew}},AbortController,
    addEventListener:listener,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(){},clearTimeout(){},fetch:async()=>{
      if(!connected)throw Error('offline');
      return {ok:true,json:async()=>({...storm,now:serverTime})};
    }};
  runInNewContext(script,simulated);
  const client=simulated.window.KubachiWeather.network();
  await new Promise(resolve=>setImmediate(resolve));
  return {client,hooks};
}
const alice=await join(3600000),bob=await join(-4200000);
assert.equal(alice.client.get().rain,.5);
assert.equal(JSON.stringify(alice.client.get()),JSON.stringify(bob.client.get()));
connected=false;await alice.hooks.online();
serverTime+=110000;
assert.equal(alice.client.get().rain,1);
connected=true;await bob.hooks.visibilitychange();
assert.equal(JSON.stringify(alice.client.get()),JSON.stringify(bob.client.get()));
console.log('Moscow weather OK: 29 WMO codes, sleet, flash/thunder, 50 joins, concurrent servers, offline forecast, 2 clocks, resume');
