// Run from the actual release directory after npm ci. No credentials required.
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const live=process.argv.includes('--live');
const url=file=>pathToFileURL(resolve(file)).href;
const {root,cover,brand,inviteRoot}=await import(url('server/telegram_bot.mjs'));
const html=await readFile('site/index.html','utf8');
assert(html.includes(brand)&&html.includes('content="'+cover+'"'));
assert.equal(inviteRoot,'https://kubachi-rp.vercel.app/');
assert(html.includes(inviteRoot+'i/')&&html.includes('https://t.me/kubachi_rp_bot?startapp')&&!html.includes('t.me/delo1010_bot'));
const landing=await readFile('site/kubachi/index.html','utf8');
const appLink='https://t.me/kubachi_rp_bot?startapp';
assert(landing.includes('href="'+appLink+'"'));
assert(landing.includes('href="https://t.me/share/url?url='+encodeURIComponent(appLink)+'&amp;'));
if(live){
  // Only test routing with synthetic codes. Never open a private invitation.
  const checkLink=async(path,destination)=>{
    const r=await fetch(inviteRoot+path,{redirect:'manual',signal:AbortSignal.timeout(12000)});
    await r.body?.cancel();
    assert.equal(r.status,307,path);
    assert.equal(r.headers.get('location'),destination);
  };
  await checkLink('','https://t.me/kubachi_rp_bot?startapp');
  for(const code of ['dance_15',...['pal','trip','yard','home','clan'].map(k=>k+'_'+'Ab0_-z'.repeat(4))])
    await checkLink('i/'+code,'https://t.me/kubachi_rp_bot?startapp='+code);
}
assert(html.includes('highland/tour-v2-')&&!html.includes('kubachi-start-v2.mp4'),'Stale intro film');
for(const cut of ['journey','teaser'])for(const ratio of ['9x16','16x9'])for(const size of ['','-1080']){
  const path='highland/tour-v2-'+cut+'-'+ratio+size;
  const film=await readFile('site/'+path+'.mp4'),poster=await readFile('site/'+path+'.webp');
  assert(poster.toString('ascii',8,12)==='WEBP'&&poster.length>1000,path+' poster');
  assert(film.toString('ascii',4,8)==='ftyp'&&film.indexOf('moov')>0&&film.indexOf('moov')<film.indexOf('mdat'),path+' streaming');
  if(live){
    for(const host of size?[root,inviteRoot]:[root]){
      const r=await fetch(host+path+'.mp4',{headers:{Range:'bytes=0-1023'},signal:AbortSignal.timeout(18000)});
      assert.equal(r.status,206,path+' range');
      assert.equal(r.headers.get('content-range'),'bytes 0-1023/'+film.length,path+' length');
      assert.equal(r.headers.get('content-type')?.split(';')[0],'video/mp4');
      assert(film.subarray(0,1024).equals(Buffer.from(await r.arrayBuffer())),path+' wrong video');
    }
    const still=await fetch(root+path+'.webp',{signal:AbortSignal.timeout(12000)});
    assert(still.ok&&poster.equals(Buffer.from(await still.arrayBuffer())),path+' wrong poster');
  }
}
for(const path of ['brand/icon.jpg','brand/kubachi-rp.jpg',new URL(cover).pathname.slice(1)]){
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
for(const module of ['VillageMap','VillageClub','WorkCar','Horses','VillageDays','ShuttleJob','LiveRun','Porch']){
  assert(html.includes('window.Kubachi'+module+'='),module+' missing from game');
}
assert(html.includes('window.KubachiHotel=')&&html.includes('window.KubachiHotelArt=')&&html.includes('pond-view'),'Hotel missing from game');
const reliefPath='highland/scape/hotel-relief.png';
const relief=await readFile('site/'+reliefPath);
assert(relief.readUInt32BE()===0x89504e47&&relief.length>10000,'Missing restaurant relief');
if(live){
  const r=await fetch(root+reliefPath,{signal:AbortSignal.timeout(16000)});
  assert(r.ok&&relief.equals(Buffer.from(await r.arrayBuffer())),'Restaurant relief differs from release');
}
const titles=[...html.matchAll(/"(rp-cop-[0-9a-f]{12})",\d+,\d+\]/g)].map(m=>m[1]);
const files=[...new Set(titles)];
assert(titles.length>=317&&files.length>=66,'incomplete police dialogue');
const scenes=Array.from(html.matchAll(/"(say-[a-z0-9]+-[0-9a-f]{10})",\d+,\d+\]/g),m=>m[1]);
assert(scenes.length>=388&&!html.includes('SpeechSynthesisUtterance'),'Missing local cast recordings');
files.push(...new Set(scenes));
const villageClips=[...html.matchAll(/"(selo-r\d-02|bench-\d{3}-[0-9a-f]{10})",\s*\d+,\s*\d+\]/g)];
assert.equal(villageClips.length,241,'Incomplete village recordings');
const villageFiles=new Set(villageClips.map(m=>m[1]));
assert.equal(villageClips.filter(m=>m[1].startsWith('bench-')).length,168);
assert(villageFiles.size>=17);
files.push(...villageFiles);
for(let i=1;i<=6;i++){
  const path='highland/horse-'+i+'.webp',bytes=await readFile('site/'+path);
  assert(bytes.length>1000&&bytes.toString('ascii',8,12)==='WEBP',path);
  if(live){
    const r=await fetch(root+path,{signal:AbortSignal.timeout(16000)});
    assert.equal(r.status,200,path);
    assert(bytes.equals(Buffer.from(await r.arrayBuffer())),path+' differs from release');
  }
}
assert(html.includes('lf:quick:')&&html.includes('lf:race')&&!html.includes('listenBench'),'Unexpected public game controls');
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
console.log('Audio OK:',titles.length,'police,',scenes.length,'situational and',villageClips.length,'street lines in',files.length,'files');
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
await import(url('api/survey.mjs'));
for(const file of ['kubachi/','otzyv/','mesto/','ankety/','kubachi/style.css','kubachi/form.js','kubachi/map.js','kubachi/api.js','kubachi/owner.js','kubachi/plan.json',
  'kubachi/start.css','kubachi/start.js','kubachi/tamga.svg','kubachi/twilight.webp','kubachi/sofia-xc-cyrillic.woff2','kubachi/sofia-xc-latin.woff2',
  ...['homes','mosque','villagebus','launch','gallop','arc','wedding'].map(scene=>'kubachi/scene-'+scene+'.webp')]){
  const bytes=await readFile('site/'+file+(file.endsWith('/')?'index.html':''));
  if(file.endsWith('/'))assert(bytes.toString().includes('content="'+cover+'"'),file+' wrong link preview');
  if(live){
    const r=await fetch(root+file,{signal:AbortSignal.timeout(15000)});
    assert.equal(r.status,200,file);
    assert(bytes.equals(Buffer.from(await r.arrayBuffer())),file+' differs from release');
  }
}
if(live){
  for(const [op,expected] of [['ready',200],['list',401],['send',400]]){
    const r=await fetch(root+'api/survey',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({op}),signal:AbortSignal.timeout(18000)});
    assert.equal(r.status,expected,op+' live');
    if(op==='ready')assert((await r.json()).ready);
  }
}
console.log('OK: Telegram release, artwork, profile, surveys, bot and weather handlers'+(live?' (including live checks)':''));
