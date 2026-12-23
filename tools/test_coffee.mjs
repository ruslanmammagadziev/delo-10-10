// node tools/test_coffee.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window={};
let t=0;
runInNewContext(readFileSync('js/village/markharai.js','utf8'),{window});
runInNewContext(readFileSync('js/village/coffee.js','utf8'),{window,...window,performance:{now:()=>t}});
const {game,arrange}=window.KubachiCoffee;
// Seat order must be identical for every permutation of four friends.
const ids=['z','a','y','b'];
for(const table of [1,2]){
  const seats=new Map();
  for(const me of ids){
    const guest=pid=>({pid,inside:10,cafe:{table}});
    const p=guest(me),others=ids.filter(k=>k!==me).reverse().map(guest);
    arrange(p,others,me);
    for(const u of [p,...others]){
      const place=[u.ix,u.iz,u.a].join('/');
      if(seats.has(u.pid))assert.equal(place,seats.get(u.pid));
      seats.set(u.pid,place);
    }
  }
  assert.equal(new Set(seats.values()).size,4);
}
const p={inside:10,ix:0,iz:0},h={day:1,rep:0},data={silver:0};
const noop=()=>{},residents=Array.from({length:9},(_,n)=>({name:'Guest '+n}));
const calls=[];
const trip={send:noop,songTime:()=>t/1000};
const club=game({p,h,data,trip,residents,cam:{yaw:0},friend:(...args)=>calls.push(args),
  b:noop,html:String,row:noop,list:noop,para:noop,sheet:noop,close:noop,toast:noop,save:noop,ping:noop});
const {act,frame,enter,leave,visitors}=club;
enter();act('cafeBuy',3);act('cafeBuy',2);
frame(t=2100,[]);assert(!p.cafe.drink);
frame(t=2450,[]);assert.equal(p.cafe.drink,3);assert.equal(data.silver,0);
act('cafeSit',1);act('cafeSip');frame(t=3750,[]);
assert(p.sitting&&p.sip>.99);
frame(t=5350,[]);assert.equal(p.cafe.drink,0);
act('cafeBuy',2);assert(!club.brewing,'no overdraft');
act('cafeTale');assert.equal(p.cafe.round,1);
assert(visitors().some(u=>u.hero===5),'masked visitor');
for(let i=1;i<=6;i++){
  act('cafePick',10*i+1);act('cafePick',10*i+2);
  assert.equal(p.cafe.reply,1);
  act('cafeNext');
}
act('cafePick',71);assert.equal(calls.length,6);
assert.equal(data.silver,90);
act('cafeBuy',2);frame(t=8100,[]);frame(t=8500,[]);
assert.equal(data.silver,65);
act('cafeStand');assert(!p.sitting);
leave();enter();act('cafeBuy',2);leave();p.inside=0;frame(t=11500,[]);
assert.equal(data.silver,65,'no charge on cancelled order');
const arrivals=new Set();
p.x=23;p.z=53;
for(t=0;t<80000;t+=1000)for(const v of visitors())arrivals.add(v.pid);
assert.equal(arrivals.size,4);
p.inside=10;enter();act('cafeSit',2);
trip.state={me:'b',peers:[{pid:'a',inside:10,cafe:{table:2,round:17,reply:1}}]};
act('cafePick',172);assert.equal(p.cafe.round,17);assert.equal(p.cafe.reply,2);
assert.equal(h.cups,1);
act('cafeNext');assert.equal(p.cafe.round,17,'wait for second receipt');
trip.state.peers[0].cafe.seen=17;
act('cafeNext');assert.equal(p.cafe.round,18);
for(const [i,values] of [[1,2],[2,1],[2,2],[1,2],[2,1],[1,1]].entries()){
  const r=19+i;
  Object.assign(trip.state.peers[0].cafe,{round:r,reply:values[0]});
  act('cafePick',r*10+values[1]);act('cafeTale');
}
assert.equal(h.cups,6,'one pair reward per story and day');
act('cafeBuy',3);frame(t=87000,[]);
assert.equal(h.cups,5);assert.equal(data.silver,65);
console.log('Coffee OK · seats, table story, visitors, three drinks, payment, daily limit');
