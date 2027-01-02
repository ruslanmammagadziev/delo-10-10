import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const window={};
vm.runInNewContext(readFileSync(new URL('../js/village/mobile.js',import.meta.url),'utf8'),{window});
const {KubachiMobile,KubachiGroundCover}=window;
function client(){
  const saved=new Map();
  return {matchMedia:()=>({matches:true}),localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}};
}
test('Phone profiles stay local, desktop defaults remain intact',()=>{
  const env=client(),device=KubachiMobile(env);
  assert(!device.shadows);device.shadows=true;
  device.choose('eco');
  const next=KubachiMobile(env);assert(next.shadows);assert.equal(next.mode,'eco');
  assert.equal(KubachiMobile(client()).mode,'auto');
  assert(next.scale(390,844,3)<=1.04);
  const pc=KubachiMobile({});
  assert(!pc.phone&&pc.shadows&&pc.frame(0)&&!pc.frame(1)&&pc.frame(17));
  assert.equal(pc.scale(1280,720,2),Math.sqrt(2180000/(1280*720)));
  assert.doesNotThrow(()=>KubachiMobile({get localStorage(){throw Error()}}).choose('eco'));
});
test('Frame caps on 60/90/120Hz displays, no catch-up after Telegram pause',()=>{
  for(const hz of [60,90,120])for(const [name,rate] of [['eco',24],['auto',30],['fast',60]]){
    const d=KubachiMobile(client());
    d.choose(name);
    for(const menu of [false,true]){
      let n=0;
      for(let i=0;i<hz*8;i++)n+=Number(d.frame(1000+i*1000/hz,menu));
      assert(Math.abs(n-8*(menu?15:rate))<=1,[hz,name,menu,n]);
      assert(d.frame(40000,menu));assert(!d.frame(40001,menu));d.clear();
    }
  }
});
test('Sustained slow frames ease resolution gradually, recovery waits for stability',()=>{
  const d=KubachiMobile(client()),scale=()=>d.scale(844,390,3),first=scale();
  for(let t=100;t<4000;t+=60)d.frame(t,false);
  const middle=scale();assert(middle<first);
  for(let t=4000;t<8600;t+=60)d.frame(t,false);
  assert(scale()<middle);
  for(let t=8600;t<15000;t+=1000/60)d.frame(t,false);
  assert(scale()<middle);
  for(let t=15000;t<47000;t+=1000/60)d.frame(t,false);
  assert.equal(scale(),first);
});
test('Distant shrub batches shrink and return without moving nearby plants or losing original transforms',()=>{
  const m={count:3,instanceMatrix:{array:new Float32Array(48)}},a=m.instanceMatrix.array;
  [0,80,210].forEach((x,i)=>{a[16*i]=a[16*i+5]=a[16*i+10]=a[16*i+15]=1;a[16*i+12]=x});
  const update=KubachiGroundCover(m,50,350);
  update(0,0);assert.equal(m.count,0);
  update(50,350);assert.equal(m.count,2);assert(a[16]>0&&a[16]<1);assert.equal(a[28],80);
  update(260,350);assert.equal(m.count,1);assert.equal(a[12],210);
  update(130,350);assert.equal(m.count,2);assert.equal(a[16],1);assert.equal(a[12],0);
});
test('PC and phone budgets, quiet night, immediate input and desktop recovery',()=>{
  for(const [name,fps] of [['eco',30],['auto',60],['balanced',60],['fast',90],['max',120]]){
    const pc=KubachiMobile({});
    pc.choose(name);let n=0;
    for(let i=0;i<120*5;i++)n+=+pc.frame(i*1000/120);
    assert(Math.abs(n-fps*5)<=1,[name,n]);
  }
  const pc=KubachiMobile({}),cost=()=>pc.scale(1920,1080,2),first=cost();
  for(let i=0;i<150;i++)pc.frame(33*i);
  assert(cost()<first);
  const d=KubachiMobile(client());
  d.choose('max');d.frame(1,false,true,true);d.frame(6000,false,true,true);
  assert(!d.frame(6020,false,true,true));
  assert(d.frame(6021,false,false,true));
  assert.equal(d.rate(false),60);
});
