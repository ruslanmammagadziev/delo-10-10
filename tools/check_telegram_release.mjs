// Run from the actual release directory after npm ci. No credentials required.
import assert from 'node:assert/strict';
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
