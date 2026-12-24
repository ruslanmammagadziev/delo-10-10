import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../js/village/cloud.js',import.meta.url),'utf8');
const key='kubachi.first-day.v1',storage=new Map([[key,JSON.stringify({silver:120})]]);
const localStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null};
const profiles=new Map();
async function boot(profile){
  const window={addEventListener(){},Telegram:{WebApp:{initData:profile}}};
  const document={addEventListener(){},querySelectorAll(){return []}};
  async function fetch(_,req){
    const {init,rev,op,state}=JSON.parse(req.body);
    const data=profiles.get(init)||{rev:0,state:null,profile:init};
    if(op==='save'){
      if(rev!==data.rev)return {ok:false,json:()=>({error:'conflict'})};
      data.rev++;data.state=state;profiles.set(init,data);
    }
    return {ok:true,json:()=>structuredClone(data)};
  }
  vm.runInNewContext(code,{window,URLSearchParams,location:{hash:'',search:''},document,localStorage,fetch,AbortController,setTimeout,clearTimeout});
  const c=window.KubachiCloud;
  c.initial=await c.boot;
  return c;
}
// Even when launched inside Telegram, a test drive must never open a real save.
const telegram=readFileSync(new URL('../js/village/telegram.js',import.meta.url),'utf8');
for(const [search,hash] of [
  ['?tgWebAppStartParam=tesla','#tgWebAppData=test-a'],
  ['?tgWebAppStartParam=chase','#tgWebAppData=test-b'],
  ['','#tgWebAppData=start_param%3Dtesla']
]){
  const window={};
  const ctx=vm.createContext({window,location:{search,hash},URLSearchParams});
  vm.runInContext(telegram,ctx);
  assert.equal(window.KubachiTG.testDrive,true);
  vm.runInContext(code,ctx);
  const c=window.KubachiCloud;
  assert.equal(await c.boot,null);
  assert.equal(c.active,false);
  assert.equal(c.ready,false);
  c.flush();
}
const a=await boot('a');
assert.equal(a.initial.silver,120);await a.flush();
const b=await boot('b');
assert.equal(b.initial.silver,undefined);
const fresh=await boot('a');
assert.equal(fresh.initial.silver,120);
fresh.queue({silver:350});await fresh.flush();
a.queue({silver:50});await a.flush();
assert.equal(a.conflict,true);
assert.equal(profiles.get('a').state.silver,350);
assert.equal((await boot('a')).conflict,true);
console.log('OK · импорт старой игры, разделение аккаунтов, загрузка и защита от перезаписи');
