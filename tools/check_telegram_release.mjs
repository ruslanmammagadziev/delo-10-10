// Run from the actual release directory after npm ci. No credentials required.
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const live=process.argv.includes('--live');
const url=file=>pathToFileURL(resolve(file)).href;
const {root,cover,brand}=await import(url('server/telegram_bot.mjs'));
const html=await readFile('site/index.html','utf8');
assert(html.includes(brand)&&html.includes('content="'+cover+'"'));
for(const path of ['brand/icon.jpg','brand/kubachi-rp.jpg']){
  const bytes=await readFile('site/'+path);
  assert(bytes.length>1000&&bytes.readUInt16BE()===0xffd8,path);
  if(live){
    const r=await fetch(root+path,{signal:AbortSignal.timeout(12000)});
    assert.equal(r.status,200,path);
    assert.equal(r.headers.get('content-type')?.split(';')[0],'image/jpeg',path);
    assert(bytes.equals(Buffer.from(await r.arrayBuffer())),path+' differs from release');
  }
}
// A staging copy can accidentally combine an old bundle and a new server.
assert(html.includes('window.KubachiProfessions=')&&html.includes('window.KubachiPatrolDraw='),'RP bundle missing');
// Parse the exact inline game scripts without running any client code.
for(const [i,match] of [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].entries()){
  new Script(match[1],{filename:'site/index.html#script-'+i});
}
for(const module of ['VillageMap','VillageClub','WorkCar','Horses','VillageDays','ShuttleJob']){
  assert(html.includes('window.Kubachi'+module+'='),module+' missing from game');
}
const titles=[...html.matchAll(/"(rp-cop-[0-9a-f]{12})",\d+,\d+\]/g)].map(m=>m[1]);
const files=[...new Set(titles)];
assert(titles.length>=317&&files.length>=66,'incomplete police dialogue');
for(let i=0;i<4;i++)files.push('rider-'+i);
if(live){
  const r=await fetch(root,{cache:'no-store',signal:AbortSignal.timeout(20000)});
  assert.equal(r.status,200);
  assert((await r.text())===html,'wrong live game bundle');
}
for(let i=0;i<files.length;i+=4)await Promise.all(files.slice(i,i+4).map(async file=>{
  const path='audio/'+file+'.mp3';
  const bytes=await readFile('site/'+path);
  assert(bytes.length>1000,path);
  if(live){
    const r=await fetch(root+path,{signal:AbortSignal.timeout(16000)});
    assert.equal(r.status,200,path);
    assert(bytes.equals(Buffer.from(await r.arrayBuffer())),path+' differs from release');
  }
}));
console.log('Police and passenger audio OK:',titles.length,'police lines, 4 passenger lines in',files.length,'files');
// A working landing page alone doesn't prove the profile service can start.
// Import each handler with its dependencies. Invalid requests must stop before any writes.
for(const [name,expected] of [['kubachi',401],['telegram',403],['weather',405]]){
  const {default:handler}=await import(url('api/'+name+'.mjs'));
  const headers={'content-type':'application/json'};
  let status;
  await handler({method:'POST',headers,body:{}},{
    setHeader(){},status(n){status=n;return this},json(){},end(){}
  });
  assert.equal(status,expected,name+' local');
  if(live){
    const r=await fetch(root+'api/'+name,{method:'POST',headers,body:'{}',redirect:'error',signal:AbortSignal.timeout(12000)});
    assert.equal(r.status,expected,name+' live');
    if(name==='kubachi')assert.equal((await r.json()).error,'telegram');
  }
}
console.log('OK: Telegram release, artwork, profile, bot and weather handlers'+(live?' (including live checks)':''));
