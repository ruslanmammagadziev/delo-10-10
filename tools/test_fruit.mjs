import assert from 'node:assert/strict';
import fruit from '../js/village/fruit.js';

// Drive the real local rules through a saved game. Use a deterministic clock
// to exercise regrowth and the two independent sides of the grill.
let now=1770000000000,doc={cash:0};
const me={car:-1,x:-372.424,z:64.253};
const bazaar={...me,x:-8.72,z:13.44};
const act=(op,i=0,kind=0,actor=me,allowed=true)=>{
  if(actor===me&&op==='water'){
    const [u,v]=fruit.sites[i],c=Math.cos(.246),s=Math.sin(.246);
    me.x=-386+u*c-v*s+.72;me.z=58.7+u*s+v*c;
  }
  const before=JSON.stringify(doc);
  const err=fruit.apply(doc,actor,{op,i,kind},now);
  if(allowed)assert(!err,op+' '+err);
  else{assert(err,op);assert.equal(JSON.stringify(doc),before)}
};
act('plant',0,1,me,false);
act('plant',0,0);
act('water',0,0,me,false);
doc.pails={solo:3};
act('water',0,0,{car:-1,x:-372.424,z:64.253},false);
act('water');assert.equal(doc.pails.solo,2);
act('water',0,0,me,false);assert.equal(doc.pails.solo,2);
act('old');
act('old',0,0,me,false);
now+=30000;
act('pick');
act('pick',0,0,me,false);
act('sell',0,0,me,false);
act('sell',0,0,bazaar);
assert.equal(doc.cash,108);
act('plant',1,1);
act('water',1);
act('water',0);
now+=48000;
act('pick',0);
act('pick',1);
act('sell',0,0,bazaar);
assert.equal(doc.cash,183);
act('plant',2,2);
assert.equal(doc.pails.solo,0);
act('water',2,0,me,false);
doc.pails.solo=3;
act('water',2);
now+=59995;
doc=JSON.parse(JSON.stringify(doc));
act('pick',2,0,me,false);
now+=5;
act('pick',2);
assert.deepEqual(fruit.basket(doc.grove),[0,0,4]);
act('sell',0,0,bazaar);
act('install');
act('install',0,0,me,false);
for(const over of [true,false]){
  act('fire');
  now+=over?fruit.burn:fruit.side;
  if(over){act('turn',0,0,me,false);act('clear')}
  else{act('turn');now+=fruit.burn;act('serve',0,0,me,false);act('clear')}
  assert(!doc.grove.fire);
  assert.equal(doc.grove.portions,0);
}
assert.equal(doc.cash,22);
now+=180000;
act('old');
act('sell',0,0,bazaar);
act('fire');now+=fruit.side;act('turn');now+=fruit.side;act('serve');
const seated={...me,orchardSeat:1};
for(let i=4;i>0;i--){assert.equal(doc.grove.portions,i);act('eat',0,0,seated)}
act('eat',0,0,seated,false);
console.log('Fruit · free start, three harvests, regrowth, market, save, overcooking and four portions OK');
