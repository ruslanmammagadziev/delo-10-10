import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
globalThis.window=globalThis;
runInThisContext(readFileSync(new URL('../js/village/memory.js',import.meta.url),'utf8'));
const fresh=()=>({town:{trust:[0,0,0]},silver:0});
for(let i=0;i<3;i++)for(const a of [0,1])for(const b of [0,1]){
  let data=fresh(),m=KubachiMemory(data);
  const first=m.pending(i);
  const {next}=m.choose(i,first.id,a);
  assert.equal(m.choose(i,first.id,a),undefined);
  assert.equal(data.silver,first.options[a][1]);
  data=JSON.parse(JSON.stringify(data));m=KubachiMemory(data);
  const second=m.pending(next);
  assert.equal(second.id,first.next);
  m.choose(next,second.id,b);
  if(a===1&&b===0)assert.equal(m.angry(i===0?2:1),false);
  assert.equal(m.count,2);
  assert.equal(data.silver,first.options[a][1]+second.options[b][1]);
  assert.equal(m.pending(i),null);
  assert.ok(m.people[next].log.length);
}
for(const id of [5,6,9]){
  const data=fresh(),m=KubachiMemory(data),i=({5:0,6:2,9:1})[id];
  assert.ok(m.street(id));assert.equal(m.street(id),'');
  const t=m.pending(i);
  assert.equal(t.id,({5:'cat',6:'film',9:'parcel'})[id]);
  m.choose(i,t.id,0);
  assert.ok(m.friend(i));
  const offer=m.call();
  assert.equal(offer.i,i);
  m.deliverCall(i,1);
  assert.ok(!m.friend(i));
  assert.equal(m.deliverCall(i,1),undefined);
  assert.equal(m.call(),undefined);
  assert.equal(data.silver,offer.options[1][2]);
}
const older={silver:0,town:{trust:[1,8,0]}};
const m=KubachiMemory(older);
assert.ok(m.friend(1));
m.choose(2,'photo',1);
assert.ok(m.angry(1));
m.street(7);assert.ok(m.angry(1));
m.choose(1,'dance',0);assert.ok(!m.angry(1));
assert.deepEqual(older.town.trust,[1,8,0]);
for(let i=0;i<9;i++)m.remember(1,1,String(i));
assert.deepEqual(m.people[1].log,['8','7','6','5','4','3']);
for(const [x,y] of [[0,1],[2,4],[5,7],[8,11],[12,14],[3,9],[6,13],[10,15]]){
  for(const [a,b] of [[x,y],[y,x]]){
    const data=fresh(),memory=KubachiMemory(data),lines=['hi','bye'];
    assert.equal(memory.talk(a,lines),'hi');
    memory.talk(a,lines);
    const names={[a]:'a',[b]:'b'};
    assert.deepEqual(memory.messages(names),['a → b']);
    const saved=JSON.parse(JSON.stringify(data)),resumed=KubachiMemory(saved);
    resumed.talk(b,lines);resumed.talk(b,lines);
    assert.equal(saved.silver,25);
    assert.deepEqual(resumed.messages(names),[]);
  }
}
console.log('OK · 8 пар прохожих, 12 развязок, 3 дорожных продолжения, память, примирение, миграция и защита от повторной выплаты');
