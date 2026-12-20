// Проверка экономики без WebGL и ожидания урожая. node tools/test_homestead.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

let now=Date.UTC(2026,0,20,12),saved;
const noop=()=>{};
const api={};
runInNewContext(readFileSync(new URL('../js/village/homestead.js',import.meta.url),'utf8'),{
  window:api,document:{createElement:()=>({}),body:{append:noop}},
  Date:class extends Date{constructor(){super(now);}static now(){return now;}},
  KubachiHomesteadModel:()=>({rebuild:noop})
});
function load(data,town){
  const farm=api.KubachiHomestead({
    ctx:{S:{town},T:{OrthographicCamera:class{}},keys:{},placeHero:noop,toast:noop,live:{weather:{morning:noop}}},
    data,items:[['Герань',60]],el:{querySelector:noop},ping:noop,save:()=>{saved=JSON.stringify(data);}
  });
  return {act:farm.action,f:data.farm,earn:farm.earn};
}
let data={bought:[0],silver:0,town:{seconds:54}};
let {act,f,earn}=load(data);
act('setwell');assert.ok(!f.well);
act('bed0');now+=44999;act('bed0');assert.equal(f.veg,0);
// Сохранение с растущей грядкой можно открыть после паузы.
data=JSON.parse(saved);
({act,f,earn}=load(data));
now+=1;act('bed0');assert.equal(f.veg,3);
for(let i=0;i<4;i++)act('sellveg');
assert.equal(data.silver,66);assert.equal(f.veg,0);
act('item0');assert.equal(f.hidden[0],0);
act('item0');assert.equal(f.hidden.length,0);assert.equal(data.silver,66);

data.silver=2000;
act('setbalcony');assert.ok(!f.balcony);
act('setgarden');act('setgarden');act('bed0');act('setwell');act('bed1');act('setcow');
assert.equal(data.silver,1470);
now+=20000;act('bed0');act('bed1');assert.equal(f.veg,6);
act('milk');act('milk');assert.equal(f.veg,5);
now+=35000;act('milk');assert.equal(f.milk,2);
act('sellorder');assert.equal(f.milk,2);
act('setwing');act('sellorder');assert.equal(f.veg,1);assert.equal(f.milk,0);assert.equal(data.silver,1470);
f.veg=4;f.milk=2;act('sellorder');assert.equal(f.veg,4);
act('sellpie');act('sellmilk');assert.equal(data.silver,1646);
earn();assert.equal(f.cash,0);
act('setupper');earn();assert.equal(f.cash,40);
act('setbalcony');act('settea');earn();assert.equal(f.cash,100);
const start=data.silver;act('rent');act('rent');assert.equal(data.silver,start+100);
act('rest');act('rest');assert.equal(f.veg,4);
now+=86400000;act('rest');assert.equal(f.veg,6);
assert.equal(JSON.parse(saved).farm.cash,0);
const harvest=load(data,{memory:{friend:i=>i===0}});
const stock=harvest.f.veg;
harvest.act('bed0');now+=45000;harvest.act('bed0');
assert.equal(harvest.f.veg,stock+4);
data.together={tea:true,dance:true};
const balance=data.silver;
harvest.act('setpots');harvest.act('setpots');harvest.act('setflooring');
assert.equal(data.silver,balance-(65-60)-95);
assert.equal(JSON.parse(saved).farm.usedGrant,true);
console.log('OK · грядки, корова, стройка, мебель, базар, заказы, касса и разовая скидка друзей');
